import { describe, it, expect } from "vitest";
import { Writable } from "node:stream";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import pino from "pino";
import { DocumentProcessingService } from "../../../../src/application/session/document-processing.service.js";
import { InMemorySessionRepository } from "../../../../src/application/session/sessionRepository.js";
import { MockOCRService } from "../../../../src/domain/processing/ocr/MockOCRService.js";
import type { TempStorage, StoredFile } from "../../../../src/infrastructure/storage/tempStorage.js";
import type { DocumentSession } from "../../../../src/application/session/session.js";

const FIXTURES_DIR = path.resolve(process.cwd(), "tests/fixtures/sample-pdfs");
const APPROVED_STAGES = new Set([
  "upload",
  "processing",
  "extracting",
  "ocr",
  "chapter-detection",
  "section-detection",
  "tables",
  "metadata",
  "knowledge-model",
  "assembling",
  "process",
  "ready",
  "failed",
]);
const FORBIDDEN_KEYS = ["imageBuffer", "textItems", "knowledgeDocument", "buffer", "apiKey"];

class FixtureTempStorage implements TempStorage {
  async save(_buffer: Buffer): Promise<StoredFile> {
    throw new Error("not used in these tests");
  }
  async remove(_filePath: string): Promise<void> {}
  async read(filePath: string): Promise<Buffer> {
    return fs.readFile(filePath);
  }
}

function makeCapturingLogger(level: "info" | "debug" = "info") {
  const lines: Record<string, unknown>[] = [];
  const stream = new Writable({
    write(chunk, _enc, callback) {
      lines.push(JSON.parse(chunk.toString()));
      callback();
    },
  });
  const log = pino(
    { level, messageKey: "message", timestamp: () => `,"timestamp":"${new Date().toISOString()}"` },
    stream,
  );
  return { log, lines };
}

function makeSession(filePath: string): DocumentSession {
  const now = new Date();
  return {
    sessionId: randomUUID(),
    status: "processing",
    progress: 0,
    createdAt: now,
    lastActivityAt: now,
    expiresAt: new Date(now.getTime() + 30 * 60 * 1000),
    filePath,
  };
}

function makeService(repo: InMemorySessionRepository): DocumentProcessingService {
  return new DocumentProcessingService(new FixtureTempStorage(), repo, new MockOCRService());
}

function containsForbiddenKey(obj: unknown): boolean {
  if (obj === null || typeof obj !== "object") return false;
  for (const [key, value] of Object.entries(obj)) {
    if (FORBIDDEN_KEYS.includes(key)) return true;
    if (containsForbiddenKey(value)) return true;
  }
  return false;
}

describe("DocumentProcessingService logging", () => {
  it("attaches requestId and sessionId to every log line for a successful run", async () => {
    const repo = new InMemorySessionRepository();
    const service = makeService(repo);
    const session = makeSession(path.join(FIXTURES_DIR, "text-based", "academic-sample.pdf"));
    repo.save(session);

    const { log, lines } = makeCapturingLogger();
    const requestScoped = log.child({ requestId: "req-test-123" });

    await service.process(session.sessionId, requestScoped);

    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) {
      expect(line.requestId).toBe("req-test-123");
      expect(line.sessionId).toBe(session.sessionId);
      expect(line.message).toBeDefined();
      expect(line.timestamp).toBeDefined();
    }
  });

  it("uses only approved stage values and attaches durationMs to measurable stages", async () => {
    const repo = new InMemorySessionRepository();
    const service = makeService(repo);
    const session = makeSession(path.join(FIXTURES_DIR, "text-based", "academic-sample.pdf"));
    repo.save(session);

    const { log, lines } = makeCapturingLogger();
    await service.process(session.sessionId, log);

    const measurableStages = [
      "extracting",
      "chapter-detection",
      "section-detection",
      "tables",
      "metadata",
      "knowledge-model",
      "ready",
    ];
    for (const line of lines) {
      expect(APPROVED_STAGES.has(line.stage as string)).toBe(true);
      if (measurableStages.includes(line.stage as string)) {
        expect(typeof line.durationMs).toBe("number");
      }
    }
    const stagesSeen = lines.map((l) => l.stage);
    for (const stage of measurableStages) {
      expect(stagesSeen).toContain(stage);
    }
  });

  it("emits one info-level OCR summary and suppresses per-page OCR logs at default level", async () => {
    const repo = new InMemorySessionRepository();
    const service = makeService(repo);
    const session = makeSession(path.join(FIXTURES_DIR, "scanned", "scanned-sample.pdf"));
    repo.save(session);

    const { log, lines } = makeCapturingLogger("info");
    await service.process(session.sessionId, log);

    const ocrLines = lines.filter((l) => l.stage === "ocr");
    expect(ocrLines.length).toBe(1);
    expect(ocrLines[0].message).toBe("OCR fallback completed");
    expect(typeof ocrLines[0].durationMs).toBe("number");
  });

  it("logs a clear failed stage with sessionId, requestId, and the original error", async () => {
    const repo = new InMemorySessionRepository();
    const service = makeService(repo);
    const session = makeSession(path.join(FIXTURES_DIR, "does-not-exist.pdf"));
    repo.save(session);

    const { log, lines } = makeCapturingLogger();
    const requestScoped = log.child({ requestId: "req-fail-456" });

    await service.process(session.sessionId, requestScoped);

    const failLine = lines.find((l) => l.stage === "failed");
    expect(failLine).toBeDefined();
    expect(failLine!.sessionId).toBe(session.sessionId);
    expect(failLine!.requestId).toBe("req-fail-456");
    expect(failLine!.err).toBeDefined();
    expect(typeof failLine!.durationMs).toBe("number");
  });

  it("never leaks document contents, buffers, or huge raw structures into any log line", async () => {
    const repo = new InMemorySessionRepository();
    const service = makeService(repo);
    const session = makeSession(path.join(FIXTURES_DIR, "table-heavy", "table-sample.pdf"));
    repo.save(session);

    const { log, lines } = makeCapturingLogger("debug");
    await service.process(session.sessionId, log);

    for (const line of lines) {
      expect(containsForbiddenKey(line)).toBe(false);
    }
  });
});
