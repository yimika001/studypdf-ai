import { describe, it, expect } from "vitest";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { detectChapters } from "../../../../../src/domain/processing/chapter-detection/chapterDetector.js";
import { extractDocument } from "../../../../../src/domain/processing/text-extraction/pdfTextExtractor.js";
import type { ProcessedPage } from "../../../../../src/domain/processing/types.js";

const fixture = (p: string) => resolve("tests/fixtures/sample-pdfs", p);

describe("detectChapters", () => {
  it("detects two chapters across two pages in the academic sample", async () => {
    const buf = await readFile(fixture("text-based/academic-sample.pdf"));
    const result = await extractDocument(buf);

    const chapters = detectChapters(result.pages);

    expect(chapters).toHaveLength(2);
    expect(chapters[0].title).toBe("CHAPTER 1");
    expect(chapters[0].startPage).toBe(1);
    expect(chapters[0].endPage).toBe(1);
    expect(chapters[1].title).toBe("CHAPTER 2");
    expect(chapters[1].startPage).toBe(2);
    expect(chapters[0].confidence).toBe("high"); // all-caps + numbering pattern match
  });

  it("returns an empty array for a document with no text", async () => {
    const buf = await readFile(fixture("scanned/scanned-sample.pdf"));
    const result = await extractDocument(buf);

    expect(detectChapters(result.pages)).toEqual([]);
  });

  it("does not misclassify table headers as chapters", async () => {
    const buf = await readFile(fixture("table-heavy/table-sample.pdf"));
    const result = await extractDocument(buf);

    const chapters = detectChapters(result.pages);
    // Table headers are short single words at uniform font size (12/11),
    // not a dominant top-tier size with pattern/caps signal — should not
    // be classified as chapter headings.
    expect(chapters).toEqual([]);
  });

  it("returns an empty array when given no pages", () => {
    const pages: ProcessedPage[] = [];
    expect(detectChapters(pages)).toEqual([]);
  });
});
