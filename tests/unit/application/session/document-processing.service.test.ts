import { describe, it, expect } from "vitest";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import pino from "pino";
import { DocumentProcessingService } from "../../../../src/application/session/document-processing.service.js";
import { InMemorySessionRepository } from "../../../../src/application/session/sessionRepository.js";
import { MockOCRService } from "../../../../src/domain/processing/ocr/MockOCRService.js";
import type { TempStorage, StoredFile } from "../../../../src/infrastructure/storage/tempStorage.js";
import type { DocumentSession, SessionStatus } from "../../../../src/application/session/session.js";

const silentLogger = pino({ level: "silent" });
const FIXTURES_DIR = path.resolve(process.cwd(), "tests/fixtures/sample-pdfs");

class FixtureTempStorage implements TempStorage {
  async save(_buffer: Buffer): Promise<StoredFile> {
    throw new Error("not used in these tests");
  }
  async remove(_filePath: string): Promise<void> {
    // no-op
  }
  async read(filePath: string): Promise<Buffer> {
    return fs.readFile(filePath);
  }
}

/**
 * Wraps InMemorySessionRepository to record every status/progress pair
 * passed to save(), in order, so tests can assert on the full transition
 * sequence rather than only the final state.
 */
class SpyingSessionRepository extends InMemorySessionRepository {
  readonly history: { status: SessionStatus; progress: number }[] = [];

  override save(session: DocumentSession): void {
    this.history.push({ status: session.status, progress: session.progress });
    super.save(session);
  }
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

describe("DocumentProcessingService", () => {
  it("processes a text-based PDF into a ready session with a KnowledgeDocument", async () => {
    const repo = new InMemorySessionRepository();
    const service = makeService(repo);
    const session = makeSession(path.join(FIXTURES_DIR, "text-based", "academic-sample.pdf"));
    repo.save(session);

    await service.process(session.sessionId, silentLogger);

    const result = repo.get(session.sessionId)!;
    expect(result.status).toBe("ready");
    expect(result.progress).toBe(1);
    expect(result.knowledgeDocument).toBeDefined();
    expect(result.knowledgeDocument!.pages.length).toBeGreaterThan(0);
  });

  it("applies OCR fallback to scanned pages", async () => {
    const repo = new InMemorySessionRepository();
    const service = makeService(repo);
    const session = makeSession(path.join(FIXTURES_DIR, "scanned", "scanned-sample.pdf"));
    repo.save(session);

    await service.process(session.sessionId, silentLogger);

    const result = repo.get(session.sessionId)!;
    expect(result.status).toBe("ready");
    const ocrPages = result.knowledgeDocument!.pages.filter((p) => p.ocrUsed);
    expect(ocrPages.length).toBeGreaterThan(0);
    expect(ocrPages[0].text).toBe("mock ocr text");
  });

  it("preserves chapter/section relationships in the assembled KnowledgeDocument", async () => {
    const repo = new InMemorySessionRepository();
    const service = makeService(repo);
    const session = makeSession(path.join(FIXTURES_DIR, "text-based", "academic-sample.pdf"));
    repo.save(session);

    await service.process(session.sessionId, silentLogger);

    const result = repo.get(session.sessionId)!;
    const chapters = result.knowledgeDocument!.chapters;
    expect(chapters.length).toBeGreaterThan(0);
    for (const chapter of chapters) {
      for (const section of chapter.sections) {
        expect(section.chapterId).toBe(chapter.id);
      }
    }
  });

  it("carries extracted tables through the full pipeline with page references", async () => {
    const repo = new InMemorySessionRepository();
    const service = makeService(repo);
    const session = makeSession(path.join(FIXTURES_DIR, "table-heavy", "table-sample.pdf"));
    repo.save(session);

    await service.process(session.sessionId, silentLogger);

    const result = repo.get(session.sessionId)!;
    const tables = result.knowledgeDocument!.tables;
    expect(tables.length).toBeGreaterThan(0);
    for (const table of tables) {
      expect(typeof table.page).toBe("number");
    }
  });

  it("preserves metadata through the full pipeline", async () => {
    const repo = new InMemorySessionRepository();
    const service = makeService(repo);
    const session = makeSession(path.join(FIXTURES_DIR, "text-based", "academic-sample.pdf"));
    repo.save(session);

    await service.process(session.sessionId, silentLogger);

    const result = repo.get(session.sessionId)!;
    const metadata = result.knowledgeDocument!.metadata;
    expect(metadata.pageCount).toBe(result.knowledgeDocument!.pages.length);
    expect(() => new Date(metadata.processedAt).toISOString()).not.toThrow();
  });

  it("moves the session to failed on processing error without throwing", async () => {
    const repo = new InMemorySessionRepository();
    const service = makeService(repo);
    const session = makeSession(path.join(FIXTURES_DIR, "does-not-exist.pdf"));
    repo.save(session);

    await expect(service.process(session.sessionId, silentLogger)).resolves.toBeUndefined();

    const result = repo.get(session.sessionId)!;
    expect(result.status).toBe("failed");
    expect(typeof result.error).toBe("string");
  });

  describe("progressive status", () => {
    it("moves through the expected status sequence for a non-OCR document", async () => {
      const repo = new SpyingSessionRepository();
      const service = makeService(repo);
      const session = makeSession(path.join(FIXTURES_DIR, "text-based", "academic-sample.pdf"));
      repo.save(session);
      repo.history.length = 0; // ignore the initial save() above

      await service.process(session.sessionId, silentLogger);

      const statuses = repo.history.map((h) => h.status);
      expect(statuses).toEqual([
        "processing",
        "extracting",
        "detecting-structure",
        "assembling",
        "ready",
      ]);
    });

    it("enters the ocr stage only when a page actually needs OCR", async () => {
      const repo = new SpyingSessionRepository();
      const service = makeService(repo);
      const session = makeSession(path.join(FIXTURES_DIR, "scanned", "scanned-sample.pdf"));
      repo.save(session);
      repo.history.length = 0;

      await service.process(session.sessionId, silentLogger);

      const statuses = repo.history.map((h) => h.status);
      expect(statuses).toContain("ocr");
      expect(statuses).toEqual([
        "processing",
        "extracting",
        "ocr",
        "detecting-structure",
        "assembling",
        "ready",
      ]);
    });

    it("does not falsely report an ocr stage for a document that needs no OCR", async () => {
      const repo = new SpyingSessionRepository();
      const service = makeService(repo);
      const session = makeSession(path.join(FIXTURES_DIR, "text-based", "academic-sample.pdf"));
      repo.save(session);
      repo.history.length = 0;

      await service.process(session.sessionId, silentLogger);

      const statuses = repo.history.map((h) => h.status);
      expect(statuses).not.toContain("ocr");
    });

    it("keeps progress monotonically non-decreasing and within [0, 1] throughout processing", async () => {
      const repo = new SpyingSessionRepository();
      const service = makeService(repo);
      const session = makeSession(path.join(FIXTURES_DIR, "scanned", "scanned-sample.pdf"));
      repo.save(session);
      repo.history.length = 0;

      await service.process(session.sessionId, silentLogger);

      let previous = -1;
      for (const { progress } of repo.history) {
        expect(progress).toBeGreaterThanOrEqual(0);
        expect(progress).toBeLessThanOrEqual(1);
        expect(progress).toBeGreaterThanOrEqual(previous);
        previous = progress;
      }
      expect(repo.history[repo.history.length - 1].progress).toBe(1);
    });

    it("leaves status/progress at failed without a fabricated 100% progress on failure", async () => {
      const repo = new SpyingSessionRepository();
      const service = makeService(repo);
      const session = makeSession(path.join(FIXTURES_DIR, "does-not-exist.pdf"));
      repo.save(session);
      repo.history.length = 0;

      await service.process(session.sessionId, silentLogger);

      const last = repo.history[repo.history.length - 1];
      expect(last.status).toBe("failed");
      expect(last.progress).toBeLessThan(1);
    });
  });
});
