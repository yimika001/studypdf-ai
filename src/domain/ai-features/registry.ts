import type { AIFeatureId, FeatureDefinition } from "./types.js";
import { explainSimplyFeature } from "./prompts/explain-simply.js";
import { quickSummaryFeature } from "./prompts/quick-summary.js";
import { glossaryBuilderFeature } from "./prompts/glossary-builder.js";
import { flashcardsFeature } from "./prompts/flashcards.js";
import { practiceCenterFeature } from "./prompts/practice-center.js";

export const FEATURE_REGISTRY: Record<AIFeatureId, FeatureDefinition<any>> = {
  "explain-simply": explainSimplyFeature,
  "quick-summary": quickSummaryFeature,
  "glossary-builder": glossaryBuilderFeature,
  flashcards: flashcardsFeature,
  "practice-center": practiceCenterFeature,
};

export function getFeatureDefinition(featureId: AIFeatureId): FeatureDefinition<any> {
  const definition = FEATURE_REGISTRY[featureId as AIFeatureId];
  if (!definition) {
    throw new Error(`Unknown AI feature id: ${String(featureId)}`);
  }
  return definition;
}
