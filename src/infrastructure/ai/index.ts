export * from "./AIProvider.js";
export * from "./GeminiAIProvider.js";
export * from "./MockAIProvider.js";

import { config } from "../../config/index.js";
import type { AIProvider } from "./AIProvider.js";
import { GeminiAIProvider } from "./GeminiAIProvider.js";
import { MockAIProvider } from "./MockAIProvider.js";

export function createAIProvider(): AIProvider {
  if (config.AI_PROVIDER === "gemini") {
    if (!config.GEMINI_API_KEY) {
      throw new Error("AI_PROVIDER=gemini requires GEMINI_API_KEY to be set");
    }
    return new GeminiAIProvider({
      apiKey: config.GEMINI_API_KEY,
      model: config.GEMINI_MODEL,
      timeoutMs: config.AI_TIMEOUT_MS,
    });
  }
  return new MockAIProvider();
}

export const aiProvider = createAIProvider();
