import type { AIProvider } from "../../infrastructure/ai/AIProvider.js";
import { AIProviderError } from "../../infrastructure/ai/AIProvider.js";
import type { KnowledgeDocument, KnowledgeChapter } from "../../domain/knowledge/types.js";
import type { AIFeatureId, FeatureParams, FeatureContext } from "../../domain/ai-features/types.js";
import { AIResponseValidationError } from "../../domain/ai-features/types.js";
import { getFeatureDefinition } from "../../domain/ai-features/registry.js";

export interface RunFeatureOptions {
  chapterId?: string;
}

export interface AILoggerLike {
  info(obj: Record<string, unknown>, msg?: string): void;
}

const MAX_ATTEMPTS = 2;

export class AIOrchestrationService {
  constructor(
    private readonly provider: AIProvider,
    private readonly logger: AILoggerLike,
  ) {}

  async run<TResult = unknown>(
    featureId: AIFeatureId,
    knowledgeDoc: KnowledgeDocument,
    params: FeatureParams = {},
    options: RunFeatureOptions = {},
  ): Promise<TResult> {
    const feature = getFeatureDefinition(featureId);
    const chapter: KnowledgeChapter | undefined = options.chapterId
      ? knowledgeDoc.chapters.find((c) => c.id === options.chapterId)
      : undefined;
    const context: FeatureContext = { knowledgeDoc, chapter };
    const prompt = feature.buildPrompt(context, params);

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      let completion: { text: string; provider: string; model: string; durationMs: number; promptChars: number; responseChars: number };
      try {
        completion = await this.provider.complete({ prompt });
      } catch (err) {
        if (err instanceof AIProviderError) {
          this.logRun(featureId, err.provider, "unknown", 0, prompt.length, 0, false);
          throw err;
        }
        this.logRun(featureId, this.provider.name, "unknown", 0, prompt.length, 0, false);
        throw new AIProviderError(`AI provider call failed for feature "${featureId}"`, this.provider.name, err);
      }

      try {
        const result = feature.parseResponse(completion.text) as TResult;
        this.logRun(
          featureId,
          completion.provider,
          completion.model,
          completion.durationMs,
          completion.promptChars,
          completion.responseChars,
          true,
        );
        return result;
      } catch (err) {
        this.logRun(
          featureId,
          completion.provider,
          completion.model,
          completion.durationMs,
          completion.promptChars,
          completion.responseChars,
          false,
        );
        if (attempt < MAX_ATTEMPTS) {
          continue;
        }
        if (err instanceof AIResponseValidationError) {
          throw err;
        }
        throw new AIResponseValidationError(featureId, "Failed to parse AI response");
      }
    }

    throw new AIResponseValidationError(featureId, "Failed to parse AI response");
  }

  private logRun(
    feature: AIFeatureId,
    provider: string,
    model: string,
    durationMs: number,
    promptChars: number,
    responseChars: number,
    valid: boolean,
  ): void {
    this.logger.info(
      { feature, provider, model, durationMs, promptChars, responseChars, valid },
      "AI feature run completed",
    );
  }
}
