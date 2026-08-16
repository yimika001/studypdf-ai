// src/domain/processing/tables/table-extraction.service.ts
import type { ProcessedPage } from "../types.js";

export interface Table {
  id: string;
  page: number;
  headers: string[];
  rows: string[][];
  confidence: number; // normalized 0 (weak) to 1 (strong)
}

/**
 * Extracts simple, regular grid-style tables from a processed page using
 * only the positional/layout text data already produced by the
 * text-extraction stage. This is the replaceable seam: future
 * implementations (ML-based, external table parser) implement this same
 * interface without touching controllers, application services, or the
 * Knowledge Model mapping stage.
 */
export interface TableExtractionService {
  extractTables(page: ProcessedPage): Table[];
}
