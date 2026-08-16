import { z } from "zod";
import type { KnowledgeDocument, KnowledgeChapter } from "../knowledge/types.js";

export type AIFeatureId =
  | "explain-simply"
  | "quick-summary"
  | "glossary-builder"
  | "flashcards"
  | "practice-center";

export interface FeatureContext {
  knowledgeDoc: KnowledgeDocument;
  chapter?: KnowledgeChapter;
}

export type FeatureParams = Record<string, unknown>;

export interface FeatureDefinition<TResult = unknown> {
  id: AIFeatureId;
  buildPrompt(context: FeatureContext, params: FeatureParams): string;
  responseSchema: z.ZodType<TResult>;
  parseResponse(raw: string): TResult;
}

export class AIResponseValidationError extends Error {
  public readonly featureId: AIFeatureId;

  constructor(featureId: AIFeatureId, message: string) {
    super(message);
    this.name = "AIResponseValidationError";
    this.featureId = featureId;
  }
}
