import type { ProcessedPage } from "../processing/types.js";
import type { Chapter } from "../processing/chapter-detection/chapterDetector.js";
import type { Section } from "../processing/section-detection/sectionDetector.js";
import type { Table } from "../processing/tables/table-extraction.service.js";
import type { DocumentMetadata } from "../processing/types.js";
import type { KnowledgeChapter, KnowledgeDocument, KnowledgePage } from "./types.js";

export interface AssembleKnowledgeDocumentInput {
  pages: ProcessedPage[];
  chapters: Chapter[];
  sections: Section[];
  tables: Table[];
  metadata: DocumentMetadata;
}

/**
 * Assembles the stable Knowledge Model from already-computed processing
 * stage outputs. Pure mapping only — does not run text extraction, OCR,
 * chapter/section detection, or table extraction itself.
 */
export function assembleKnowledgeDocument(input: AssembleKnowledgeDocumentInput): KnowledgeDocument {
  const pages: KnowledgePage[] = input.pages.map((page) => ({
    pageNumber: page.pageNumber,
    text: page.text,
    ocrUsed: page.ocrUsed,
  }));

  const chapters: KnowledgeChapter[] = input.chapters.map((chapter) => ({
    ...chapter,
    sections: input.sections.filter((section) => section.chapterId === chapter.id),
  }));

  return {
    metadata: input.metadata,
    pages,
    chapters,
    tables: input.tables,
  };
}
