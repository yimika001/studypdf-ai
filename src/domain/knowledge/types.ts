import type { DocumentMetadata } from "../processing/types.js";
import type { Chapter } from "../processing/chapter-detection/chapterDetector.js";
import type { Section } from "../processing/section-detection/sectionDetector.js";
import type { Table } from "../processing/tables/table-extraction.service.js";

/**
 * Trimmed page representation for the Knowledge Model boundary. Deliberately
 * excludes ProcessedPage.textItems (raw pdfjs positional/layout data) —
 * later AI/feature stages consume page text, not glyph coordinates. This is
 * the seam that stops raw pdfjs-dist output from leaking past processing.
 */
export interface KnowledgePage {
  pageNumber: number;
  text: string;
  ocrUsed: boolean;
}

/**
 * A chapter with its sections nested, per the target Document shape.
 * Chapter/Section themselves are untouched (still flat, chapterId-linked)
 * — nesting happens only at this assembly boundary.
 */
export interface KnowledgeChapter extends Chapter {
  sections: Section[];
}

export interface KnowledgeDocument {
  metadata: DocumentMetadata;
  pages: KnowledgePage[];
  chapters: KnowledgeChapter[];
  tables: Table[];
}
