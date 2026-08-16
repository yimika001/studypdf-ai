import type { Logger } from "pino";

export interface AICompletionRequest {
  prompt: string;
  maxOutputTokens?: number;
}

export interface AICompletionResult {
  text: string;
  provider: string;
  model: string;
  durationMs: number;
  promptChars: number;
  responseChars: number;
}

export class AIProviderError extends Error {
  constructor(
    message: string,
    public readonly provider: string,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = "AIProviderError";
  }
}

export class AITimeoutError extends AIProviderError {
  constructor(message: string, provider: string) {
    super(message, provider);
    this.name = "AITimeoutError";
  }
}

/**
 * Hides the concrete AI SDK from business/application code. Business logic
 * depends only on this interface; GeminiAIProvider/MockAIProvider are the
 * only modules aware of @google/genai or mock behavior respectively.
 */
export interface AIProvider {
  readonly name: string;
  complete(request: AICompletionRequest, log?: Logger): Promise<AICompletionResult>;
}
