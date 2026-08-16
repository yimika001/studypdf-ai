// src/domain/processing/types.ts

export interface TextItem {
  text: string;
  fontName: string;
  fontSize: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ProcessedPage {
  pageNumber: number;
  width: number;
  height: number;
  text: string;
  textItems: TextItem[];
  ocrUsed: boolean;
}

export interface DocumentMetadata {
  pageCount: number;
  title: string | null;
  author: string | null;
  pdfFormatVersion: string | null;
  processedAt: string; // ISO timestamp
  ocrPageCount: number;
}
