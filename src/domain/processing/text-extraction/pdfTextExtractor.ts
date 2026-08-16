// src/domain/processing/text-extraction/pdfTextExtractor.ts
import { resolve } from "node:path";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import type { ProcessedPage, TextItem } from "../types.js";

const STANDARD_FONT_DATA_URL = resolve(
  "node_modules/pdfjs-dist/standard_fonts/"
).replace(/\\/g, "/") + "/";

export interface RawExtractionResult {
  pageCount: number;
  pages: ProcessedPage[];
  pdfFormatVersion: string | null;
  title: string | null;
  author: string | null;
}

/**
 * Minimum non-whitespace characters for a page to be considered
 * to have a usable text layer. Below this, OCR fallback is triggered.
 * Derived from Milestone 4 Part A spike: area-density was rejected as
 * a signal (false-positived on legitimate sparse/table text); absolute
 * character count is the reliable floor.
 */
export const MIN_USABLE_TEXT_CHARS = 10;

function isBlankItem(str: string): boolean {
  return str.trim().length === 0;
}

function toTextItem(raw: any): TextItem {
  return {
    text: raw.str,
    fontName: raw.fontName,
    fontSize: Math.hypot(raw.transform[2], raw.transform[3]),
    x: raw.transform[4],
    y: raw.transform[5],
    width: raw.width,
    height: raw.height,
  };
}

export async function extractDocument(fileBuffer: Buffer): Promise<RawExtractionResult> {
  const data = new Uint8Array(fileBuffer);
  const loadingTask = pdfjsLib.getDocument({
    data,
    standardFontDataUrl: STANDARD_FONT_DATA_URL,
  });
  const doc = await loadingTask.promise;

  const meta = await doc.getMetadata().catch(() => null);
  const info: any = meta?.info ?? {};

  const pages: ProcessedPage[] = [];
  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
    const page = await doc.getPage(pageNumber);
    const viewport = page.getViewport({ scale: 1 });
    const textContent = await page.getTextContent();

    const textItems: TextItem[] = textContent.items
      .filter((it: any) => typeof it.str === "string" && !isBlankItem(it.str))
      .map(toTextItem);

    const text = textItems.map((i) => i.text).join(" ");

    pages.push({
      pageNumber,
      width: viewport.width,
      height: viewport.height,
      text,
      textItems,
      ocrUsed: false, // set by the OCR stage, not here
    });

    page.cleanup();
  }

  if (typeof (doc as any).destroy === "function") {
    await (doc as any).destroy();
  } else if (typeof (loadingTask as any).destroy === "function") {
    await (loadingTask as any).destroy();
  }

  return {
    pageCount: doc.numPages,
    pages,
    pdfFormatVersion: info.PDFFormatVersion ?? null,
    title: info.Title ?? null,
    author: info.Author ?? null,
  };
}

/** Non-whitespace character count for a page — used by the OCR-trigger stage. */
export function nonWhitespaceCharCount(page: ProcessedPage): number {
  return page.text.replace(/\s/g, "").length;
}


