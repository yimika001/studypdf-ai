import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { config } from "../../config/index.js";

export interface StoredFile {
  filePath: string;
  storedFilename: string;
}

export interface TempStorage {
  save(buffer: Buffer): Promise<StoredFile>;
  remove(filePath: string): Promise<void>;
  read(filePath: string): Promise<Buffer>;
}

export class FsTempStorage implements TempStorage {
  constructor(private readonly baseDir: string = config.UPLOAD_TEMP_DIR) {}

  async save(buffer: Buffer): Promise<StoredFile> {
    await fs.mkdir(this.baseDir, { recursive: true });
    const storedFilename = `${randomUUID()}.pdf`;
    const filePath = path.join(this.baseDir, storedFilename);
    await fs.writeFile(filePath, buffer);
    return { filePath, storedFilename };
  }

  async remove(filePath: string): Promise<void> {
    try {
      await fs.unlink(filePath);
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return;
      throw err;
    }
  }

  async read(filePath: string): Promise<Buffer> {
    return fs.readFile(filePath);
  }
}

export const tempStorage: TempStorage = new FsTempStorage();
