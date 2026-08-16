import { describe, it, expect } from "vitest";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  extractDocument,
  nonWhitespaceCharCount,
  MIN_USABLE_TEXT_CHARS,
} from "../../../../../src/domain/processing/text-extraction/pdfTextExtractor.js";

const fixture = (p: string) => resolve("tests/fixtures/sample-pdfs", p);

describe("pdfTextExtractor", () => {
  it("extracts text, position, and font-size tiers from a text-based PDF", async () => {
    const buf = await readFile(fixture("text-based/academic-sample.pdf"));
    const result = await extractDocument(buf);

    expect(result.pageCount).toBe(2);
    expect(result.pages[0].text).toContain("CHAPTER 1");
    expect(result.pages[0].text).toContain("1.1 Background");

    const fontSizes = new Set(result.pages[0].textItems.map((i) => Math.round(i.fontSize)));
    expect(fontSizes).toContain(20); // chapter title tier
    expect(fontSizes).toContain(13); // section tier
  });

  it("filters out blank/whitespace-only text items", async () => {
    const buf = await readFile(fixture("text-based/academic-sample.pdf"));
    const result = await extractDocument(buf);

    for (const page of result.pages) {
      for (const item of page.textItems) {
        expect(item.text.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("returns zero text items for a page with no text layer", async () => {
    const buf = await readFile(fixture("scanned/scanned-sample.pdf"));
    const result = await extractDocument(buf);

    expect(result.pages[0].textItems).toHaveLength(0);
    expect(nonWhitespaceCharCount(result.pages[0])).toBeLessThan(MIN_USABLE_TEXT_CHARS);
  });

  it("does not falsely flag sparse but legitimate table text as empty", async () => {
    const buf = await readFile(fixture("table-heavy/table-sample.pdf"));
    const result = await extractDocument(buf);

    expect(result.pages[0].textItems.length).toBeGreaterThan(0);
    expect(nonWhitespaceCharCount(result.pages[0])).toBeGreaterThanOrEqual(MIN_USABLE_TEXT_CHARS);
  });
});
