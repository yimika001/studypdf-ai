import { describe, it, expect } from "vitest";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { needsOCR } from "../../../../../src/domain/processing/ocr/OCRService.js";
import { MockOCRService } from "../../../../../src/domain/processing/ocr/MockOCRService.js";
import { extractDocument } from "../../../../../src/domain/processing/text-extraction/pdfTextExtractor.js";

const fixture = (p: string) => resolve("tests/fixtures/sample-pdfs", p);

describe("needsOCR", () => {
  it("returns true for a page with no text layer", async () => {
    const buf = await readFile(fixture("scanned/scanned-sample.pdf"));
    const result = await extractDocument(buf);
    expect(needsOCR(result.pages[0])).toBe(true);
  });

  it("returns false for a normal text-based page", async () => {
    const buf = await readFile(fixture("text-based/academic-sample.pdf"));
    const result = await extractDocument(buf);
    expect(needsOCR(result.pages[0])).toBe(false);
  });

  it("returns false for sparse but legitimate table text (regression: area-density false positive)", async () => {
    const buf = await readFile(fixture("table-heavy/table-sample.pdf"));
    const result = await extractDocument(buf);
    expect(needsOCR(result.pages[0])).toBe(false);
  });
});

describe("MockOCRService", () => {
  it("returns fixed text without invoking real OCR", async () => {
    const service = new MockOCRService("hello from mock");
    const result = await service.extractText({ pageNumber: 1, imageBuffer: Buffer.from("") });
    expect(result.text).toBe("hello from mock");
    expect(result.pageNumber).toBe(1);
  });
});
