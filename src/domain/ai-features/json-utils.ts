import { logger } from "../../config/logger.js";

export function extractJsonPayload(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
}

export function safeParseJson(raw: string): unknown {
  const payload = extractJsonPayload(raw);
  try {
    return JSON.parse(payload);
  } catch (err) {
    logger.error(
      {
        stage: "ai-json-parse",
        meta: {
          errorMessage: err instanceof Error ? err.message : String(err),
          length: payload.length,
          startsWithBrace: payload.startsWith("{"),
          endsWithBrace: payload.endsWith("}"),
          hadCodeFence: /```/.test(raw),
        },
      },
      "Failed to parse AI response as JSON",
    );
    return undefined;
  }
}
