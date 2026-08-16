import { describe, it, expect, beforeEach } from "vitest";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { FsTempStorage } from "../../src/infrastructure/storage/tempStorage.js";
import { InMemorySessionRepository } from "../../src/application/session/sessionRepository.js";
import { SessionService } from "../../src/application/session/sessionService.js";
import { CleanupService } from "../../src/infrastructure/cleanup/cleanupService.js";

describe("CleanupService", () => {
  let dir: string;
  let storage: FsTempStorage;
  let repo: InMemorySessionRepository;
  let sessions: SessionService;
  let cleanup: CleanupService;

  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), "studypdf-cleanup-"));
    storage = new FsTempStorage(dir);
    repo = new InMemorySessionRepository();
    sessions = new SessionService(repo);
    cleanup = new CleanupService(storage, repo);
  });

  it("sweeps and removes expired sessions and their files", async () => {
    const { filePath } = await storage.save(Buffer.from("%PDF-1.4"));
    const session = sessions.create(filePath);
    session.expiresAt = new Date(Date.now() - 1000);
    repo.save(session);

    const removedCount = await cleanup.sweepExpiredSessions();

    expect(removedCount).toBe(1);
    expect(repo.get(session.sessionId)).toBeUndefined();
    const exists = await fs.stat(filePath).then(() => true).catch(() => false);
    expect(exists).toBe(false);
  });

  it("removeFile does not throw when file is already gone", async () => {
    await expect(cleanup.removeFile(path.join(dir, "missing.pdf"))).resolves.toBeUndefined();
  });
});
