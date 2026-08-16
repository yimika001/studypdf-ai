// src/domain/processing/ocr/OCRService.ts
import type { ProcessedPage } from "../types.js";
import { MIN_USABLE_TEXT_CHARS } from "../text-extraction/pdfTextExtractor.js";

export interface OCRInput {
  pageNumber: number;
  imageBuffer: Buffer;
}

export interface OCRResult {
  pageNumber: number;
  text: string;
}

export interface OCRService {
  extractText(input: OCRInput): Promise<OCRResult>;
}

/**
 * Decides whether a page needs OCR fallback.
 * Rule confirmed by M4 Part A spike: absolute non-whitespace character
 * count is the reliable signal. Area-density was rejected — it false-
 * positived on legitimately sparse text (e.g. table pages).
 */
export function needsOCR(page: ProcessedPage): boolean {
  const nonWhitespace = page.text.replace(/\s/g, "").length;
  return page.textItems.length === 0 || nonWhitespace < MIN_USABLE_TEXT_CHARS;
}
