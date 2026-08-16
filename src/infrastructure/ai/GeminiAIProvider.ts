import { GoogleGenAI } from "@google/genai";
import type { Logger } from "pino";
import type { AIProvider, AICompletionRequest, AICompletionResult } from "./AIProvider.js";
import { AIProviderError, AITimeoutError } from "./AIProvider.js";

/**
 * Minimal structural shape of what this provider needs from the SDK client.
 * A real GoogleGenAI instance satisfies this; tests inject a fake client
 * instead so no network call happens in the unit test suite.
 */
interface GeminiClientLike {
  models: {
    generateContent(args: { model: string; contents: string }): Promise<{ text?: string }>;
  };
}

export interface GeminiAIProviderOptions {
  apiKey: string;
  model: string;
  timeoutMs: number;
  /** Injectable for tests; defaults to a real @google/genai client. */
  client?: GeminiClientLike;
}

export class GeminiAIProvider implements AIProvider {
  readonly name = "gemini";
  private readonly client: GeminiClientLike;
  private readonly model: string;
  private readonly timeoutMs: number;

  constructor(options: GeminiAIProviderOptions) {
    if (!options.apiKey) {
      throw new AIProviderError("Gemini API key is missing", "gemini");
    }
    this.client = options.client ?? new GoogleGenAI({ apiKey: options.apiKey });
    this.model = options.model;
    this.timeoutMs = options.timeoutMs;
  }

  async complete(request: AICompletionRequest, log?: Logger): Promise<AICompletionResult> {
    const start = Date.now();
    try {
      const response = await this.withTimeout(
        this.client.models.generateContent({ model: this.model, contents: request.prompt }),
        this.timeoutMs,
      );
      const text = response.text ?? "";
      const result: AICompletionResult = {
        text,
        provider: this.name,
        model: this.model,
        durationMs: Date.now() - start,
        promptChars: request.prompt.length,
        responseChars: text.length,
      };
      log?.info(
        {
          stage: "ai-provider",
          durationMs: result.durationMs,
          meta: {
            provider: result.provider,
            model: result.model,
            promptChars: result.promptChars,
            responseChars: result.responseChars,
          },
        },
        "AI completion succeeded",
      );
      return result;
    } catch (err) {
      const durationMs = Date.now() - start;
      const wrapped =
        err instanceof AITimeoutError
          ? err
          : new AIProviderError(
              err instanceof Error ? err.message : "Unknown Gemini provider error",
              this.name,
              err,
            );
      log?.error(
        { stage: "ai-provider", durationMs, meta: { provider: this.name, model: this.model } },
        wrapped.message,
      );
      throw wrapped;
    }
  }

  private async withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
    let timer: NodeJS.Timeout;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new AITimeoutError(`Gemini call timed out after ${timeoutMs}ms`, this.name)),
        timeoutMs,
      );
    });
    try {
      return await Promise.race([promise, timeout]);
    } finally {
      clearTimeout(timer!);
    }
  }
}
