import { apiRequestBlob } from "./client";
import type { AIFeature } from "../types/ai";

export type ExportFormat = "pdf" | "docx";

export async function exportResult(
  sessionId: string,
  format: ExportFormat,
  feature: AIFeature,
  result: unknown,
): Promise<{ blob: Blob; filename?: string }> {
  return apiRequestBlob(`/v1/sessions/${sessionId}/export/${format}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ feature, result }),
  });
}