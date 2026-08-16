import type { Logger } from "pino";
import { extractDocument } from "../../domain/processing/text-extraction/pdfTextExtractor.js";
import { needsOCR } from "../../domain/processing/ocr/OCRService.js";
import type { OCRService } from "../../domain/processing/ocr/OCRService.js";
import { MockOCRService } from "../../domain/processing/ocr/MockOCRService.js";
import { detectChapters } from "../../domain/processing/chapter-detection/chapterDetector.js";
import { detectSections } from "../../domain/processing/section-detection/sectionDetector.js";
import { HeuristicTableExtractionService } from "../../domain/processing/tables/heuristic-table-extraction.service.js";
import { extractMetadata } from "../../domain/processing/metadata/metadata-extractor.js";
import { assembleKnowledgeDocument } from "../../domain/knowledge/document-assembler.js";
import type { ProcessedPage } from "../../domain/processing/types.js";
import type { DocumentSession, SessionStatus } from "./session.js";
import type { SessionRepository } from "./sessionRepository.js";
import { sessionRepository } from "./sessionRepository.js";
import type { TempStorage } from "../../infrastructure/storage/tempStorage.js";
import { tempStorage } from "../../infrastructure/storage/tempStorage.js";

const tableExtractionService = new HeuristicTableExtractionService();

/**
 * Applies OCR fallback to pages that need it. NOTE: no PDF-page
 * rasterization exists yet anywhere in the codebase, so there is no real
 * page image to feed OCR. imageBuffer is a placeholder — MockOCRService
 * ignores it. This is a known, intentional gap (per M4 integration
 * decision): swap in a real rasterizer + TesseractOCRService here once
 * that capability exists; the OCRService interface boundary doesn't change.
 *
 * Per-page OCR logs are debug-level (can be noisy on large scanned docs);
 * the caller emits one info-level summary for the whole batch.
 */
async function applyOcrFallback(
  pages: ProcessedPage[],
  ocr: OCRService,
  log: Logger,
): Promise<ProcessedPage[]> {
  const results: ProcessedPage[] = [];
  for (const page of pages) {
    if (!needsOCR(page)) {
      results.push(page);
      continue;
    }
    const ocrResult = await ocr.extractText({ pageNumber: page.pageNumber, imageBuffer: Buffer.alloc(0) });
    log.debug({ stage: "ocr", meta: { pageNumber: page.pageNumber } }, "OCR fallback applied");
    results.push({ ...page, text: ocrResult.text, ocrUsed: true });
  }
  return results;
}

/**
 * Orchestrates the full document processing pipeline for a session:
 * storage -> text extraction -> OCR fallback -> chapter/section detection
 * -> table extraction -> metadata -> Knowledge Model assembly -> session
 * update. Contains no parsing/detection algorithms itself — each stage's
 * own module owns that logic; this only coordinates, logs, and updates
 * coarse session status/progress for external observability.
 *
 * Status/progress is application state for a frontend to poll — it is
 * deliberately coarser than structured logging (which retains per-substage
 * detail like "chapter-detection" vs "section-detection" vs "tables").
 * "ocr" status is only emitted when at least one page actually needs OCR;
 * otherwise the session moves straight from "extracting" to
 * "detecting-structure".
 */
export class DocumentProcessingService {
  constructor(
    private readonly storage: TempStorage,
    private readonly sessions: SessionRepository,
    private readonly ocr: OCRService,
  ) {}

  private updateStatus(sessionId: string, status: SessionStatus, progress: number): void {
    const current = this.sessions.get(sessionId);
    if (!current) return;
    const updated: DocumentSession = {
      ...current,
      status,
      progress,
      lastActivityAt: new Date(),
    };
    this.sessions.save(updated);
  }

  async process(sessionId: string, log: Logger): Promise<void> {
    const start = Date.now();
    const stageLog = log.child({ sessionId });
    const session = this.sessions.get(sessionId);
    if (!session) {
      stageLog.warn({ stage: "process" }, "Session not found for processing");
      return;
    }

    try {
      this.updateStatus(sessionId, "processing", 0);

      const buffer = await this.storage.read(session.filePath);

      this.updateStatus(sessionId, "extracting", 0.2);
      const extractStart = Date.now();
      const raw = await extractDocument(buffer);
      stageLog.info(
        { stage: "extracting", durationMs: Date.now() - extractStart, meta: { pageCount: raw.pages.length } },
        "Text extraction completed",
      );

      let pages = raw.pages;
      const anyNeedsOcr = raw.pages.some(needsOCR);
      if (anyNeedsOcr) {
        this.updateStatus(sessionId, "ocr", 0.4);
        const ocrStart = Date.now();
        pages = await applyOcrFallback(raw.pages, this.ocr, stageLog);
        stageLog.info(
          {
            stage: "ocr",
            durationMs: Date.now() - ocrStart,
            meta: { pageCount: pages.filter((p) => p.ocrUsed).length },
          },
          "OCR fallback completed",
        );
      }

      this.updateStatus(sessionId, "detecting-structure", 0.6);
      const chapterStart = Date.now();
      const chapters = detectChapters(pages);
      stageLog.info(
        { stage: "chapter-detection", durationMs: Date.now() - chapterStart, meta: { count: chapters.length } },
        "Chapter detection completed",
      );

      const sectionStart = Date.now();
      const sections = detectSections(pages, chapters);
      stageLog.info(
        { stage: "section-detection", durationMs: Date.now() - sectionStart, meta: { count: sections.length } },
        "Section detection completed",
      );

      const tableStart = Date.now();
      const tables = pages.flatMap((page) => tableExtractionService.extractTables(page));
      stageLog.info(
        { stage: "tables", durationMs: Date.now() - tableStart, meta: { count: tables.length } },
        "Table extraction completed",
      );

      this.updateStatus(sessionId, "assembling", 0.85);
      const metadataStart = Date.now();
      const metadata = extractMetadata({ ...raw, pages });
      stageLog.info({ stage: "metadata", durationMs: Date.now() - metadataStart }, "Metadata extraction completed");

      const kdStart = Date.now();
      const knowledgeDocument = assembleKnowledgeDocument({ pages, chapters, sections, tables, metadata });
      stageLog.info(
        { stage: "knowledge-model", durationMs: Date.now() - kdStart },
        "Knowledge model assembly completed",
      );

      const readySession: DocumentSession = {
        ...this.sessions.get(sessionId)!,
        status: "ready",
        progress: 1,
        knowledgeDocument,
        lastActivityAt: new Date(),
      };
      this.sessions.save(readySession);
      stageLog.info(
        { stage: "ready", durationMs: Date.now() - start, meta: { pageCount: knowledgeDocument.pages.length } },
        "Processing completed",
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown processing error";
      stageLog.error({ stage: "failed", durationMs: Date.now() - start, err }, "Processing failed");

      const current = this.sessions.get(sessionId);
      if (current) {
        const failedSession: DocumentSession = {
          ...current,
          status: "failed",
          error: message,
          lastActivityAt: new Date(),
        };
        this.sessions.save(failedSession);
      }
      // Temp file is NOT deleted here — cleanup owns all lifecycle deletion
      // (existing architectural decision). The failed session is swept and
      // its file removed by CleanupService on TTL expiry, same as any
      // other session.
    }
  }
}

export const documentProcessingService = new DocumentProcessingService(
  tempStorage,
  sessionRepository,
  new MockOCRService(),
);
