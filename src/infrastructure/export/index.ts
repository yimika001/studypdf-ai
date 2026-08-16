import type { ExportFormat } from "../../domain/export/types.js";
import type { ExportGenerator } from "./ExportGenerator.js";
import { PdfExportGenerator } from "./PdfExportGenerator.js";
import { DocxExportGenerator } from "./DocxExportGenerator.js";

export function createExportGenerator(format: ExportFormat): ExportGenerator {
  switch (format) {
    case "pdf":
      return new PdfExportGenerator();
    case "docx":
      return new DocxExportGenerator();
  }
}

export type { ExportGenerator } from "./ExportGenerator.js";
export { PdfExportGenerator } from "./PdfExportGenerator.js";
export { DocxExportGenerator } from "./DocxExportGenerator.js";
