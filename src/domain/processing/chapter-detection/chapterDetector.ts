// src/domain/processing/chapter-detection/chapterDetector.ts
import type { ProcessedPage, TextItem } from "../types.js";
export interface Chapter {
  id: string;
  title: string;
  startPage: number;
  endPage: number;
  confidence: "high" | "medium" | "low";
}
interface FontSizeStats {
  maxFontSize: number;
  sortedDistinctSizes: number[];
}
/**
 * Common chapter-heading numbering patterns observed in academic PDFs.
 * Kept intentionally permissive — do not assume one format.
 */
const CHAPTER_NUMBERING_PATTERNS: RegExp[] = [
  /^chapter\s+\d+/i,
  /^chapter\s+[ivxlcdm]+/i, // roman numerals
  /^\d+\.\s+[A-Z]/,          // "1. Introduction"
  /^\d+\s+[A-Z]/,            // "1 Introduction"
];
function computeFontSizeStats(pages: ProcessedPage[]): FontSizeStats {
  const allSizes = pages.flatMap((p) => p.textItems.map((i) => Math.round(i.fontSize)));
  const sortedDistinctSizes = Array.from(new Set(allSizes)).sort((a, b) => b - a);
  return {
    maxFontSize: sortedDistinctSizes[0] ?? 0,
    sortedDistinctSizes,
  };
}
function looksLikeChapterHeading(item: TextItem, stats: FontSizeStats): boolean {
  const rounded = Math.round(item.fontSize);
  const isTopTierFont = rounded === stats.maxFontSize;
  const trimmed = item.text.trim();
  const wordCount = trimmed.split(/\s+/).length;
  const isAllCaps = trimmed === trimmed.toUpperCase() && /[A-Z]/.test(trimmed);
  const matchesPattern = CHAPTER_NUMBERING_PATTERNS.some((re) => re.test(trimmed));
  const isShortLine = wordCount <= 6;
  // Guard against short all-caps abbreviations/table-header cells (e.g. "ID")
  // being treated as substantial chapter titles.
  const isSubstantial = wordCount > 1 || trimmed.length > 3;
  // Font-size tier is necessary but not sufficient — an explicit caps or
  // numbering-pattern signal is required. (Previously fell back to "multiple
  // font tiers exist on the page", which is true of nearly any real document
  // and let bare table-header cells like "Name"/"Score"/"Grade" through.)
  return isTopTierFont && isShortLine && isSubstantial && (isAllCaps || matchesPattern);
}
function confidenceFor(item: TextItem): "high" | "medium" {
  const matchesPattern = CHAPTER_NUMBERING_PATTERNS.some((re) => re.test(item.text.trim()));
  const isAllCaps = item.text === item.text.toUpperCase() && /[A-Z]/.test(item.text);
  return matchesPattern && isAllCaps ? "high" : "medium";
}
/**
 * Detects chapter-level headings across a document.
 * Deterministic, explainable heuristic — not ML-based, not guaranteed
 * to be perfect across arbitrary document formats.
 *
 * Known limitations:
 * - Assumes chapter titles use the single largest font size in the document.
 *   Documents with decorative cover-page text larger than actual headings
 *   will produce false positives (mitigated by isShortLine + pattern check).
 * - Requires an explicit ALL-CAPS or numbering-pattern signal on top-tier-font
 *   text; a chapter title that is top-tier font, mixed case, and doesn't match
 *   a numbering pattern (e.g. a stylized title with no "Chapter N" prefix) will
 *   be missed rather than risk false positives on table headers.
 * - Does not handle chapters spanning a title split across two text items
 *   with different styling (e.g. "CHAPTER" bold + "1" non-bold on the same line).
 * - Roman numeral chapters are pattern-matched but not normalized/parsed.
 */
export function detectChapters(pages: ProcessedPage[]): Chapter[] {
  const stats = computeFontSizeStats(pages);
  if (stats.maxFontSize === 0) return [];
  const chapters: Chapter[] = [];
  for (const page of pages) {
    for (const item of page.textItems) {
      if (looksLikeChapterHeading(item, stats)) {
        chapters.push({
          id: `chapter-${chapters.length + 1}`,
          title: item.text.trim(),
          startPage: page.pageNumber,
          endPage: page.pageNumber, // resolved below
          confidence: confidenceFor(item),
        });
      }
    }
  }
  // Resolve endPage: each chapter runs until the page before the next chapter starts
  // (or the document's last page for the final chapter).
  for (let i = 0; i < chapters.length; i++) {
    const next = chapters[i + 1];
    chapters[i].endPage = next ? next.startPage - 1 : pages[pages.length - 1]?.pageNumber ?? chapters[i].startPage;
    if (chapters[i].endPage < chapters[i].startPage) {
      chapters[i].endPage = chapters[i].startPage;
    }
  }
  return chapters;
}
