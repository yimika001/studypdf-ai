// src/domain/processing/section-detection/sectionDetector.ts
import type { ProcessedPage, TextItem } from "../types.js";
import type { Chapter } from "../chapter-detection/chapterDetector.js";

export interface Section {
  id: string;
  chapterId: string;
  title: string;
  startPage: number;
  endPage: number;
  confidence: "high" | "medium" | "low";
}

interface FontSizeStats {
  sectionTierSize: number | null;
  sortedDistinctSizes: number[];
}

/**
 * Section numbering patterns. Unlike chapter detection, section headings are
 * not reliably ALL-CAPS, so we require an explicit numbering match rather
 * than falling back to a caps check — avoids repeating the table-header
 * false-positive class of bug from chapterDetector.
 */
const SECTION_NUMBERING_PATTERNS: { re: RegExp; confidence: "high" | "medium" }[] = [
  { re: /^\d+\.\d+\s+[A-Z]/, confidence: "high" },   // "1.1 Background"
  { re: /^section\s+\d+/i, confidence: "medium" },   // "Section 1"
];

function computeFontSizeStats(pages: ProcessedPage[]): FontSizeStats {
  const allSizes = pages.flatMap((p) => p.textItems.map((i) => Math.round(i.fontSize)));
  const sortedDistinctSizes = Array.from(new Set(allSizes)).sort((a, b) => b - a);
  return {
    // Section headings are the third-largest tier document-wide
    // (chapter title > subtitle > section). Requires at least 3 distinct
    // sizes to exist at all.
    sectionTierSize: sortedDistinctSizes.length >= 3 ? sortedDistinctSizes[2] : null,
    sortedDistinctSizes,
  };
}

function matchSectionPattern(text: string): { matched: boolean; confidence: "high" | "medium" } {
  for (const { re, confidence } of SECTION_NUMBERING_PATTERNS) {
    if (re.test(text)) return { matched: true, confidence };
  }
  return { matched: false, confidence: "medium" };
}

function looksLikeSectionHeading(item: TextItem, sectionTierSize: number): { matched: boolean; confidence: "high" | "medium" } {
  const rounded = Math.round(item.fontSize);
  if (rounded !== sectionTierSize) return { matched: false, confidence: "medium" };
  const trimmed = item.text.trim();
  const wordCount = trimmed.split(/\s+/).length;
  const isShortLine = wordCount <= 8;
  const isSubstantial = wordCount > 1 || trimmed.length > 3;
  if (!isShortLine || !isSubstantial) return { matched: false, confidence: "medium" };
  return matchSectionPattern(trimmed);
}

function chapterForPage(chapters: Chapter[], pageNumber: number): Chapter | undefined {
  return chapters.find((c) => pageNumber >= c.startPage && pageNumber <= c.endPage);
}

/**
 * Detects section-level headings and assigns each to its parent chapter by
 * page range. Deterministic heuristic, same philosophy as chapterDetector:
 * explainable, documented limitations, not ML-based.
 *
 * Known limitations:
 * - Requires exactly 3+ distinct font-size tiers in the document (chapter,
 *   subtitle, section at minimum). Documents without a subtitle tier will
 *   have no sections detected even if section-like text exists, since the
 *   "third tier" assumption won't hold.
 * - Requires an explicit numbering-pattern match (e.g. "1.1 Background");
 *   unnumbered section headings are not detected.
 * - A page with no matching parent chapter range is skipped entirely.
 */
export function detectSections(pages: ProcessedPage[], chapters: Chapter[]): Section[] {
  if (chapters.length === 0) return [];
  const stats = computeFontSizeStats(pages);
  if (stats.sectionTierSize === null) return [];

  const sections: Section[] = [];
  for (const page of pages) {
    const chapter = chapterForPage(chapters, page.pageNumber);
    if (!chapter) continue;
    for (const item of page.textItems) {
      const { matched, confidence } = looksLikeSectionHeading(item, stats.sectionTierSize);
      if (matched) {
        sections.push({
          id: `section-${sections.length + 1}`,
          chapterId: chapter.id,
          title: item.text.trim(),
          startPage: page.pageNumber,
          endPage: page.pageNumber, // resolved below
          confidence,
        });
      }
    }
  }

  // Resolve endPage within each chapter's own section run: a section runs
  // until the next section in the SAME chapter starts, or the chapter's
  // own endPage for the last section in that chapter.
  for (let i = 0; i < sections.length; i++) {
    const current = sections[i];
    const next = sections[i + 1];
    const parentChapter = chapters.find((c) => c.id === current.chapterId)!;
    if (next && next.chapterId === current.chapterId) {
      current.endPage = next.startPage - 1 >= current.startPage ? next.startPage - 1 : current.startPage;
    } else {
      current.endPage = parentChapter.endPage;
    }
  }

  return sections;
}
