import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { FsTempStorage } from "../../src/infrastructure/storage/tempStorage.js";

describe("FsTempStorage", () => {
  let dir: string;
  let storage: FsTempStorage;

  beforeAll(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), "studypdf-test-"));
    storage = new FsTempStorage(dir);
  });

  afterAll(async () => {
    await fs.rm(dir, { recursive: true, force: true });
  });

  it("saves a buffer with a generated filename", async () => {
    const { filePath, storedFilename } = await storage.save(Buffer.from("%PDF-1.4"));
    expect(storedFilename).toMatch(/^[0-9a-f-]+\.pdf$/);
    const exists = await fs.stat(filePath).then(() => true).catch(() => false);
    expect(exists).toBe(true);
  });

  it("removes a file", async () => {
    const { filePath } = await storage.save(Buffer.from("%PDF-1.4"));
    await storage.remove(filePath);
    const exists = await fs.stat(filePath).then(() => true).catch(() => false);
    expect(exists).toBe(false);
  });

  it("remove is idempotent for an already-deleted file", async () => {
    const { filePath } = await storage.save(Buffer.from("%PDF-1.4"));
    await storage.remove(filePath);
    await expect(storage.remove(filePath)).resolves.toBeUndefined();
  });
});
