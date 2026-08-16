// src/scripts/spike-processing.ts
//
// Performance spike: 300+ page document processing timing, memory/CPU
// profile, and correctness verification. Standalone script — not part of
// the vitest suite, run via `npm run spike`. Exercises the REAL pipeline
// singletons (documentProcessingService, sessionRepository, tempStorage,
// SessionService) with zero changes to pipeline/domain source. Writes no
// fixture files to disk — the 300+ page PDF is generated in memory each run.

import pino from "pino";
import type { Logger, DestinationStream } from "pino";
import { PDFDocument, StandardFonts } from "pdf-lib";

import { SessionService } from "../application/session/sessionService.js";
import { sessionRepository } from "../application/session/sessionRepository.js";
import { documentProcessingService } from "../application/session/document-processing.service.js";
import { tempStorage } from "../infrastructure/storage/tempStorage.js";
import { CleanupService } from "../infrastructure/cleanup/cleanupService.js";

const PAGE_COUNT = 320;
const CHAPTER_COUNT = 10;
const BLANK_EVERY = 20; // -> 16 blank (no-text-layer) pages, forces OCR only on these
const TABLE_PAGES = [150, 250];

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

interface CapturedLogEntry {
  time: number;
  stage?: string;
  status?: string;
  progress?: number;
  pageNumber?: number;
  msg?: string;
}

async function generateLargeDocument(): Promise<{
  bytes: Uint8Array;
  blankPages: number[];
  tablePages: number[];
}> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const pagesPerChapter = Math.floor(PAGE_COUNT / CHAPTER_COUNT);
  const blankPages: number[] = [];
  let pageNumber = 0;

  for (let ch = 1; ch <= CHAPTER_COUNT; ch++) {
    for (let p = 0; p < pagesPerChapter; p++) {
      pageNumber++;
      const page = doc.addPage([612, 792]);

      const isTablePage = TABLE_PAGES.includes(pageNumber);
      const isBlank = !isTablePage && pageNumber % BLANK_EVERY === 0;

      if (isBlank) {
        blankPages.push(pageNumber);
        continue; // no text drawn at all -> needsOCR() true
      }

      if (isTablePage) {
        const headers = ["ID", "Name", "Score", "Grade"];
        const rows = [
          ["1", "Alice", "88", "A"],
          ["2", "Bob", "74", "B"],
          ["3", "Carol", "91", "A"],
          ["4", "Dan", "65", "C"],
        ];
        const colX = [72, 150, 280, 380];
        let y = 700;
        headers.forEach((h, i) => page.drawText(h, { x: colX[i], y, size: 12, font }));
        y -= 25;
        for (const row of rows) {
          row.forEach((cell, i) => page.drawText(cell, { x: colX[i], y, size: 11, font }));
          y -= 20;
        }
        continue;
      }

      let y = 720;
      if (p === 0) {
        page.drawText(`CHAPTER ${ch}`, { x: 72, y, size: 20, font: bold });
        y -= 30;
        page.drawText(`Section overview for chapter ${ch}`, { x: 72, y, size: 16, font: bold });
        y -= 40;
        page.drawText(`${ch}.1 Background`, { x: 72, y, size: 13, font: bold });
        y -= 20;
      }

      const body =
        "This is representative body text simulating a typical academic paragraph discussing the section topic in reasonable depth across a large multi-page document.";
      page.drawText(body, { x: 72, y, size: 11, font, maxWidth: 460 });
    }
  }

  const bytes = await doc.save();
  return { bytes, blankPages, tablePages: TABLE_PAGES };
}

async function main(): Promise<void> {
  console.log(`Generating ${PAGE_COUNT}-page fixture in memory...`);
  const { bytes, blankPages, tablePages } = await generateLargeDocument();
  const pdfBuffer = Buffer.from(bytes);
  console.log(`Fixture generated: ${(pdfBuffer.byteLength / 1024 / 1024).toFixed(2)} MB, ${PAGE_COUNT} pages, ${blankPages.length} pages requiring OCR, ${tablePages.length} table pages`);

  const capturedLogs: CapturedLogEntry[] = [];
  const captureStream: DestinationStream = {
    write(msg: string): void {
      try {
        capturedLogs.push(JSON.parse(msg) as CapturedLogEntry);
      } catch {
        // ignore malformed/non-JSON lines
      }
    },
  };
  const spikeLogger: Logger = pino({ level: "info" }, captureStream);

  const sessionService = new SessionService(sessionRepository);
  const stored = await tempStorage.save(pdfBuffer);
  const session = sessionService.create(stored.filePath);

  // --- Main timed run ---
  const memSamples: { t: number; heapUsedMB: number; rssMB: number }[] = [];
  const cpuStart = process.cpuUsage();
  const sampleInterval = setInterval(() => {
    const mem = process.memoryUsage();
    memSamples.push({
      t: Date.now(),
      heapUsedMB: mem.heapUsed / 1024 / 1024,
      rssMB: mem.rss / 1024 / 1024,
    });
  }, 200);

  const wallStart = Date.now();
  await documentProcessingService.process(session.sessionId, spikeLogger);
  const wallEnd = Date.now();
  clearInterval(sampleInterval);
  const cpuUsed = process.cpuUsage(cpuStart);

  const finalSession = sessionRepository.get(session.sessionId);
  assert(!!finalSession, "Session disappeared after processing");
  assert(finalSession!.status === "ready", `Expected final status "ready", got "${finalSession!.status}"`);
  assert(finalSession!.progress === 1, `Expected final progress 1, got ${finalSession!.progress}`);
  assert(!!finalSession!.knowledgeDocument, "No KnowledgeDocument attached to ready session");

  const kd = finalSession!.knowledgeDocument!;
  assert(kd.pages.length === PAGE_COUNT, `Expected ${PAGE_COUNT} pages in KnowledgeDocument, got ${kd.pages.length}`);
  assert(kd.chapters.length === CHAPTER_COUNT, `Expected ${CHAPTER_COUNT} chapters, got ${kd.chapters.length}`);
  assert(kd.tables.length === tablePages.length, `Expected ${tablePages.length} tables, got ${kd.tables.length}`);
  assert(kd.metadata.pageCount === PAGE_COUNT, `Metadata pageCount mismatch: ${kd.metadata.pageCount}`);
  assert(
    kd.metadata.ocrPageCount === blankPages.length,
    `Expected ocrPageCount ${blankPages.length}, got ${kd.metadata.ocrPageCount}`,
  );

  const statusEvents = capturedLogs.filter((e) => e.stage === "status");
  const observedSequence = statusEvents.map((e) => e.status);
  const expectedSequence = ["processing", "extracting", "ocr", "detecting-structure", "assembling"];
  assert(
    JSON.stringify(observedSequence) === JSON.stringify(expectedSequence),
    `Status sequence mismatch.\n  Expected: ${JSON.stringify(expectedSequence)}\n  Observed: ${JSON.stringify(observedSequence)}`,
  );

  const ocrPageEvents = capturedLogs.filter((e) => e.stage === "ocr" && typeof e.pageNumber === "number");
  assert(
    ocrPageEvents.length === blankPages.length,
    `Expected OCR applied to exactly ${blankPages.length} pages, got ${ocrPageEvents.length}`,
  );

  const completionEvent = capturedLogs.find((e) => e.stage === "knowledge-model");
  assert(!!completionEvent, "No completion log event found");

  // Stage durations, derived from captured log timestamps (ms since epoch)
  const timeline = [...statusEvents.map((e) => ({ label: e.status as string, t: e.time })), { label: "ready", t: completionEvent!.time }];
  const stageDurations: { stage: string; durationMs: number }[] = [];
  for (let i = 0; i < timeline.length - 1; i++) {
    stageDurations.push({ stage: timeline[i].label, durationMs: timeline[i + 1].t - timeline[i].t });
  }

  const peakHeapMB = Math.max(...memSamples.map((s) => s.heapUsedMB));
  const peakRssMB = Math.max(...memSamples.map((s) => s.rssMB));
  let maxSampleGapMs = 0;
  for (let i = 1; i < memSamples.length; i++) {
    maxSampleGapMs = Math.max(maxSampleGapMs, memSamples[i].t - memSamples[i - 1].t);
  }

  // --- Cleanup verification ---
  const toExpire = sessionRepository.get(session.sessionId);
  assert(!!toExpire, "Session missing before cleanup verification");
  sessionRepository.save({ ...toExpire!, expiresAt: new Date(0) });
  const cleanup = new CleanupService(tempStorage, sessionRepository);
  const sweptCount = await cleanup.sweepExpiredSessions();
  assert(sweptCount >= 1, "Expected sweepExpiredSessions to remove at least the large-doc session");
  const afterSweep = sessionRepository.get(session.sessionId);
  assert(!afterSweep, "Session still present in repository after cleanup sweep");
  let fileStillExists = true;
  try {
    await tempStorage.read(stored.filePath);
  } catch {
    fileStillExists = false;
  }
  assert(!fileStillExists, "Temp file still exists after cleanup sweep");

  // --- Failure-handling verification: does NOT get stuck in "processing" ---
  const badBuffer = Buffer.from("not a real pdf, deliberately invalid for failure-path testing");
  const badStored = await tempStorage.save(badBuffer);
  const badSession = sessionService.create(badStored.filePath);
  await documentProcessingService.process(badSession.sessionId, spikeLogger);
  const failedSession = sessionRepository.get(badSession.sessionId);
  assert(!!failedSession, "Failed session disappeared");
  assert(failedSession!.status === "failed", `Expected failed session status "failed", got "${failedSession!.status}"`);
  assert(!!failedSession!.error, "Failed session has no error message set");
  assert(failedSession!.status !== "processing", "Failed session is stuck in \"processing\"");
  // clean up the bad-fixture temp file directly (not via TTL sweep, to keep the spike self-contained)
  await tempStorage.remove(badStored.filePath);

  // --- Report ---
  console.log("\n=== PERFORMANCE SPIKE RESULT ===");
  console.log(JSON.stringify(
    {
      pdf: {
        sizeMB: Number((pdfBuffer.byteLength / 1024 / 1024).toFixed(2)),
        pageCount: PAGE_COUNT,
        ocrPages: blankPages.length,
        tablePages: tablePages.length,
      },
      totalProcessingMs: wallEnd - wallStart,
      stageDurationsMs: stageDurations,
      memory: {
        peakHeapUsedMB: Number(peakHeapMB.toFixed(2)),
        peakRssMB: Number(peakRssMB.toFixed(2)),
        sampleCount: memSamples.length,
        maxSampleGapMs,
      },
      cpu: {
        userMs: Number((cpuUsed.user / 1000).toFixed(2)),
        systemMs: Number((cpuUsed.system / 1000).toFixed(2)),
      },
      correctnessChecks: "all passed",
      cleanupVerified: true,
      failureHandlingVerified: true,
    },
    null,
    2,
  ));
  console.log("\nAll assertions passed.");
}

main().catch((err) => {
  console.error("SPIKE FAILED:", err);
  process.exit(1);
});
