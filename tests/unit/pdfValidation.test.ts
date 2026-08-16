import { describe, it, expect } from "vitest";
import {
  hasPdfExtension,
  hasPdfMimeType,
  isWithinSizeLimit,
  hasPdfSignature,
  validatePdfUpload,
} from "../../src/domain/processing/upload/pdfValidation.js";
import { readFileSync } from "node:fs";
import path from "node:path";

const fixturesDir = path.join(process.cwd(), "tests/fixtures/sample-pdfs");
const validPdf = readFileSync(path.join(fixturesDir, "valid.pdf"));
const invalidPdf = readFileSync(path.join(fixturesDir, "invalid.pdf"));

describe("pdfValidation", () => {
  it("accepts .pdf extension", () => {
    expect(hasPdfExtension("notes.pdf")).toBe(true);
    expect(hasPdfExtension("notes.txt")).toBe(false);
  });

  it("accepts application/pdf mimetype", () => {
    expect(hasPdfMimeType("application/pdf")).toBe(true);
    expect(hasPdfMimeType("text/plain")).toBe(false);
  });

  it("enforces size limits", () => {
    expect(isWithinSizeLimit(100, 200)).toBe(true);
    expect(isWithinSizeLimit(0, 200)).toBe(false);
    expect(isWithinSizeLimit(300, 200)).toBe(false);
  });

  it("detects valid PDF signature", async () => {
    expect(await hasPdfSignature(validPdf)).toBe(true);
    expect(await hasPdfSignature(invalidPdf)).toBe(false);
  });

  it("validatePdfUpload rejects missing file", async () => {
    await expect(validatePdfUpload(undefined, 1000)).rejects.toThrow("No file was uploaded");
  });

  it("validatePdfUpload rejects spoofed extension with bad signature", async () => {
    const file = {
      originalname: "fake.pdf",
      mimetype: "application/pdf",
      size: invalidPdf.length,
      buffer: invalidPdf,
    } as Express.Multer.File;
    await expect(validatePdfUpload(file, 10_000)).rejects.toThrow("valid PDF signature");
  });

  it("validatePdfUpload accepts a real PDF", async () => {
    const file = {
      originalname: "notes.pdf",
      mimetype: "application/pdf",
      size: validPdf.length,
      buffer: validPdf,
    } as Express.Multer.File;
    await expect(validatePdfUpload(file, 10_000)).resolves.toBeUndefined();
  });
});
