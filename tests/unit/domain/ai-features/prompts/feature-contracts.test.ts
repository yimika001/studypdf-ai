import { describe, it, expect } from "vitest";
import { explainSimplyFeature } from "../../../../../src/domain/ai-features/prompts/explain-simply.js";
import { quickSummaryFeature } from "../../../../../src/domain/ai-features/prompts/quick-summary.js";
import { glossaryBuilderFeature } from "../../../../../src/domain/ai-features/prompts/glossary-builder.js";
import { flashcardsFeature } from "../../../../../src/domain/ai-features/prompts/flashcards.js";
import { practiceCenterFeature } from "../../../../../src/domain/ai-features/prompts/practice-center.js";
import { AIResponseValidationError } from "../../../../../src/domain/ai-features/types.js";
import type { FeatureContext } from "../../../../../src/domain/ai-features/types.js";
import type { KnowledgeDocument } from "../../../../../src/domain/knowledge/types.js";

const knowledgeDoc: KnowledgeDocument = {
  metadata: { pageCount: 1, processedAt: new Date().toISOString(), ocrPageCount: 0 } as any,
  pages: [{ pageNumber: 1, text: "Plants convert light to energy.", ocrUsed: false }],
  chapters: [
    {
      id: "ch-1",
      title: "Photosynthesis",
      startPage: 1,
      endPage: 1,
      confidence: "high",
      sections: [
        { id: "sec-1", chapterId: "ch-1", title: "Overview", startPage: 1, endPage: 1, confidence: "high" },
      ],
    } as any,
  ],
  tables: [],
};

const context: FeatureContext = { knowledgeDoc, chapter: knowledgeDoc.chapters[0] };

const cases = [
  {
    feature: explainSimplyFeature,
    goodResponse: JSON.stringify({ explanation: "It is simple.", keyTakeaways: ["Point 1"] }),
    badResponse: JSON.stringify({ explanation: "It is simple." }),
  },
  {
    feature: quickSummaryFeature,
    goodResponse: JSON.stringify({ summary: "Short summary.", bulletPoints: ["Point 1"] }),
    badResponse: JSON.stringify({ summary: "Short summary." }),
  },
  {
    feature: glossaryBuilderFeature,
    goodResponse: JSON.stringify({ terms: [{ term: "Photosynthesis", definition: "Energy conversion." }] }),
    badResponse: JSON.stringify({ terms: [] }),
  },
  {
    feature: flashcardsFeature,
    goodResponse: JSON.stringify({ flashcards: [{ question: "What is X?", answer: "Y" }] }),
    badResponse: JSON.stringify({ flashcards: [{ question: "What is X?" }] }),
  },
  {
    feature: practiceCenterFeature,
    goodResponse: JSON.stringify({ questions: [{ question: "What is X?", answer: "Y" }] }),
    badResponse: "not json at all",
  },
];

describe.each(cases)("$feature.id contract", ({ feature, goodResponse, badResponse }) => {
  it("builds a non-empty prompt containing the material", () => {
    const prompt = feature.buildPrompt(context, {});
    expect(prompt.length).toBeGreaterThan(0);
    expect(prompt).toContain("Plants convert light to energy.");
  });

  it("parses a valid response", () => {
    expect(() => feature.parseResponse(goodResponse)).not.toThrow();
  });

  it("throws AIResponseValidationError on a malformed response", () => {
    expect(() => feature.parseResponse(badResponse)).toThrow(AIResponseValidationError);
  });
});
