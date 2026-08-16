import type { Logger } from "pino";
import { buildStudyPack } from "../../domain/export/study-pack-builder.js";
import { createExportGenerator } from "../../infrastructure/export/index.js";
import type { AIFeatureId } from "../../domain/ai-features/types.js";
import type { ExportFormat } from "../../domain/export/types.js";

export interface ExportResult {
  buffer: Buffer;
  filename: string;
  contentType: string;
}

const CONTENT_TYPES: Record<ExportFormat, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

/**
 * Never calls AIProvider/AIOrchestrationService. Formats a client-supplied,
 * already-generated feature result only.
 */
export class ExportService {
  async export(
    sessionId: string,
    featureId: AIFeatureId,
    result: unknown,
    format: ExportFormat,
    log?: Logger,
  ): Promise<ExportResult> {
    const start = Date.now();
    const studyPack = buildStudyPack(featureId, result);
    const generator = createExportGenerator(format);
    const buffer = await generator.generate(studyPack);

    log?.info(
      { feature: featureId, format, durationMs: Date.now() - start, byteSize: buffer.length },
      "Export generated",
    );

    return {
      buffer,
      filename: `${sessionId}-${featureId}.${format}`,
      contentType: CONTENT_TYPES[format],
    };
  }
}

export const exportService = new ExportService();
