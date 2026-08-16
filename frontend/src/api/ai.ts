import { apiRequest } from "./client";
import type { AIFeature } from "../types/ai";

export async function runAIFeature<TRequest extends object, TResult>(
  sessionId: string,
  feature: AIFeature,
  body: TRequest,
): Promise<TResult> {
  return apiRequest<TResult>(`/v1/sessions/${sessionId}/ai/${feature}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}