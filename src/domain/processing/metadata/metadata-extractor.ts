import type { DocumentMetadata } from "../types.js";
import type { RawExtractionResult } from "../text-extraction/pdfTextExtractor.js";

/**
 * Assembles DocumentMetadata from an already-completed RawExtractionResult.
 * Pure mapping/derivation only — does not re-parse the PDF, run OCR,
 * or perform any other processing.
 */
export function extractMetadata(raw: RawExtractionResult): DocumentMetadata {
  const ocrPageCount = raw.pages.filter((page) => page.ocrUsed).length;

  return {
    pageCount: raw.pageCount,
    title: raw.title,
    author: raw.author,
    pdfFormatVersion: raw.pdfFormatVersion,
    processedAt: new Date().toISOString(),
    ocrPageCount,
  };
}

