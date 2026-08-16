import type { StudyPack } from "../../domain/export/types.js";

/**
 * Replaceable seam: PdfExportGenerator/DocxExportGenerator are the only
 * modules aware of pdf-lib/docx respectively. Both consume StudyPack only.
 */
export interface ExportGenerator {
  readonly format: "pdf" | "docx";
  generate(studyPack: StudyPack): Promise<Buffer>;
}
