import { promises as fs } from "node:fs";
import path from "node:path";
import http from "node:http";
import { randomUUID } from "node:crypto";
import { extractDocument } from "../domain/processing/text-extraction/pdfTextExtractor.js";
import { detectChapters } from "../domain/processing/chapter-detection/chapterDetector.js";
import { detectSections } from "../domain/processing/section-detection/sectionDetector.js";
import { HeuristicTableExtractionService } from "../domain/processing/tables/heuristic-table-extraction.service.js";
import { extractMetadata } from "../domain/processing/metadata/metadata-extractor.js";
import { assembleKnowledgeDocument } from "../domain/knowledge/document-assembler.js";
import { createApp } from "../app.js";
import { sessionRepository } from "../application/session/sessionRepository.js";
import type { DocumentSession } from "../application/session/session.js";
import { config } from "../config/index.js";

const FIXTURE_PATH = path.resolve(process.cwd(), "tests/fixtures/sample-pdfs/text-based/academic-sample.pdf");

async function main() {
  if (config.AI_PROVIDER !== "gemini" || !config.GEMINI_API_KEY) {
    console.log("BLOCKED: requires AI_PROVIDER=gemini and GEMINI_API_KEY.");
    console.log('  $env:AI_PROVIDER = "gemini"');
    console.log('  $env:GEMINI_API_KEY = "your-key"');
    console.log("  npx tsx src/scripts/smoke-quick-summary.ts");
    process.exitCode = 1;
    return;
  }

  const buffer = await fs.readFile(FIXTURE_PATH);
  const raw = await extractDocument(buffer);
  const chapters = detectChapters(raw.pages);
  const sections = detectSections(raw.pages, chapters);
  const tableService = new HeuristicTableExtractionService();
  const tables = raw.pages.flatMap((p) => tableService.extractTables(p));
  const metadata = extractMetadata(raw);
  const knowledgeDocument = assembleKnowledgeDocument({ pages: raw.pages, chapters, sections, tables, metadata });

  const session: DocumentSession = {
    sessionId: randomUUID(),
    status: "ready",
    progress: 1,
    createdAt: new Date(),
    lastActivityAt: new Date(),
    expiresAt: new Date(Date.now() + 5 * 60_000),
    filePath: "unused",
    knowledgeDocument,
  };
  sessionRepository.save(session);

  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  const baseUrl = `http://127.0.0.1:${port}`;

  const chapterId = chapters[0]?.id;
  const body = chapterId ? { chapterId } : {};

  console.log(`Calling POST /v1/sessions/${session.sessionId}/ai/quick-summary (provider=gemini, model=${config.GEMINI_MODEL})...`);
  const res = await fetch(`${baseUrl}/v1/sessions/${session.sessionId}/ai/quick-summary`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json();

  console.log("STATUS:", res.status);
  if (res.status === 200) {
    console.log("summary (first 120 chars):", String(json.data.summary).slice(0, 120));
    console.log("bulletPoints count:", json.data.bulletPoints.length);
  } else {
    console.log("error:", json.error?.code);
  }

  server.close();
  process.exitCode = res.status === 200 ? 0 : 1;
}

main();
