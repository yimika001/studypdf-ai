import { describe, it, expect } from "vitest";
import { extractMetadata } from "../../../../../src/domain/processing/metadata/metadata-extractor.js";
import type { ProcessedPage } from "../../../../../src/domain/processing/types.js";
import type { RawExtractionResult } from "../../../../../src/domain/processing/text-extraction/pdfTextExtractor.js";

function page(overrides: Partial<ProcessedPage> = {}): ProcessedPage {
  return {
    pageNumber: 1,
    width: 612,
    height: 792,
    text: "some text",
    textItems: [],
    ocrUsed: false,
    ...overrides,
  };
}

function raw(overrides: Partial<RawExtractionResult> = {}): RawExtractionResult {
  return {
    pageCount: 1,
    pages: [page()],
    pdfFormatVersion: "1.7",
    title: "Sample Title",
    author: "Sample Author",
    ...overrides,
  };
}

describe("extractMetadata", () => {
  it("assembles complete metadata correctly", () => {
    const result = extractMetadata(raw());
    expect(result.pageCount).toBe(1);
    expect(result.title).toBe("Sample Title");
    expect(result.author).toBe("Sample Author");
    expect(result.pdfFormatVersion).toBe("1.7");
    expect(result.ocrPageCount).toBe(0);
    expect(() => new Date(result.processedAt).toISOString()).not.toThrow();
  });

  it("handles missing optional PDF metadata (title/author null)", () => {
    const result = extractMetadata(raw({ title: null, author: null, pdfFormatVersion: null }));
    expect(result.title).toBeNull();
    expect(result.author).toBeNull();
    expect(result.pdfFormatVersion).toBeNull();
  });

  it("preserves page count", () => {
    const result = extractMetadata(
      raw({ pageCount: 3, pages: [page(), page({ pageNumber: 2 }), page({ pageNumber: 3 })] })
    );
    expect(result.pageCount).toBe(3);
  });

  it("calculates ocrPageCount from pages marked ocrUsed", () => {
    const result = extractMetadata(
      raw({
        pageCount: 3,
        pages: [
          page({ pageNumber: 1, ocrUsed: true }),
          page({ pageNumber: 2, ocrUsed: false }),
          page({ pageNumber: 3, ocrUsed: true }),
        ],
      })
    );
    expect(result.ocrPageCount).toBe(2);
  });

  it("does not fabricate values when source metadata is unavailable", () => {
    const result = extractMetadata(raw({ title: null, author: null }));
    expect(result.title).toBeNull();
    expect(result.author).toBeNull();
  });

  it("handles empty/minimal extraction results safely", () => {
    const result = extractMetadata(raw({ pageCount: 0, pages: [], title: null, author: null, pdfFormatVersion: null }));
    expect(result.pageCount).toBe(0);
    expect(result.ocrPageCount).toBe(0);
    expect(result.title).toBeNull();
  });
});


