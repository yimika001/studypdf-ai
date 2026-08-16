import { describe, it, expect } from "vitest";
import { assembleKnowledgeDocument } from "../../../../src/domain/knowledge/document-assembler.js";
import type { AssembleKnowledgeDocumentInput } from "../../../../src/domain/knowledge/document-assembler.js";
import type { ProcessedPage } from "../../../../src/domain/processing/types.js";
import type { Chapter } from "../../../../src/domain/processing/chapter-detection/chapterDetector.js";
import type { Section } from "../../../../src/domain/processing/section-detection/sectionDetector.js";
import type { Table } from "../../../../src/domain/processing/tables/table-extraction.service.js";
import type { DocumentMetadata } from "../../../../src/domain/processing/types.js";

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

function chapter(overrides: Partial<Chapter> = {}): Chapter {
  return {
    id: "chapter-1",
    title: "Introduction",
    startPage: 1,
    endPage: 2,
    confidence: "high",
    ...overrides,
  };
}

function section(overrides: Partial<Section> = {}): Section {
  return {
    id: "section-1",
    chapterId: "chapter-1",
    title: "1.1 Background",
    startPage: 1,
    endPage: 1,
    confidence: "high",
    ...overrides,
  };
}

function table(overrides: Partial<Table> = {}): Table {
  return {
    id: "table-1-1",
    page: 1,
    headers: ["Name", "Score"],
    rows: [["Alice", "90"]],
    confidence: 0.9,
    ...overrides,
  };
}

function metadata(overrides: Partial<DocumentMetadata> = {}): DocumentMetadata {
  return {
    pageCount: 1,
    title: "Sample",
    author: "Author",
    pdfFormatVersion: "1.7",
    processedAt: new Date().toISOString(),
    ocrPageCount: 0,
    ...overrides,
  };
}

function baseInput(overrides: Partial<AssembleKnowledgeDocumentInput> = {}): AssembleKnowledgeDocumentInput {
  return {
    pages: [page()],
    chapters: [chapter()],
    sections: [section()],
    tables: [table()],
    metadata: metadata(),
    ...overrides,
  };
}

describe("assembleKnowledgeDocument", () => {
  it("maps a complete processing output into a valid Knowledge Model", () => {
    const result = assembleKnowledgeDocument(baseInput());
    expect(result.metadata.title).toBe("Sample");
    expect(result.pages).toHaveLength(1);
    expect(result.chapters).toHaveLength(1);
    expect(result.tables).toHaveLength(1);
  });

  it("preserves multiple pages correctly", () => {
    const result = assembleKnowledgeDocument(
      baseInput({ pages: [page({ pageNumber: 1 }), page({ pageNumber: 2, text: "p2" })] })
    );
    expect(result.pages.map((p) => p.pageNumber)).toEqual([1, 2]);
    expect(result.pages[1].text).toBe("p2");
  });

  it("nests sections under their correct parent chapter only", () => {
    const chapters = [chapter({ id: "chapter-1" }), chapter({ id: "chapter-2", startPage: 3, endPage: 4 })];
    const sections = [
      section({ id: "section-1", chapterId: "chapter-1" }),
      section({ id: "section-2", chapterId: "chapter-2", startPage: 3, endPage: 3 }),
    ];
    const result = assembleKnowledgeDocument(baseInput({ chapters, sections }));

    const ch1 = result.chapters.find((c) => c.id === "chapter-1")!;
    const ch2 = result.chapters.find((c) => c.id === "chapter-2")!;
    expect(ch1.sections.map((s) => s.id)).toEqual(["section-1"]);
    expect(ch2.sections.map((s) => s.id)).toEqual(["section-2"]);
  });

  it("preserves table page references", () => {
    const tables = [table({ id: "table-2-1", page: 2 })];
    const result = assembleKnowledgeDocument(baseInput({ tables }));
    expect(result.tables[0].page).toBe(2);
  });

  it("preserves OCR page information", () => {
    const pages = [page({ pageNumber: 1, ocrUsed: true }), page({ pageNumber: 2, ocrUsed: false })];
    const result = assembleKnowledgeDocument(baseInput({ pages }));
    expect(result.pages[0].ocrUsed).toBe(true);
    expect(result.pages[1].ocrUsed).toBe(false);
  });

  it("keeps missing optional metadata null", () => {
    const result = assembleKnowledgeDocument(
      baseInput({ metadata: metadata({ title: null, author: null, pdfFormatVersion: null }) })
    );
    expect(result.metadata.title).toBeNull();
    expect(result.metadata.author).toBeNull();
    expect(result.metadata.pdfFormatVersion).toBeNull();
  });

  it("handles empty processing results safely", () => {
    const result = assembleKnowledgeDocument(
      baseInput({ pages: [], chapters: [], sections: [], tables: [], metadata: metadata({ pageCount: 0 }) })
    );
    expect(result.pages).toEqual([]);
    expect(result.chapters).toEqual([]);
    expect(result.tables).toEqual([]);
  });
});
