import { describe, it, expect } from "vitest";
import { AIOrchestrationService } from "../../../../src/application/ai/ai-orchestration.service.js";
import { AIResponseValidationError } from "../../../../src/domain/ai-features/types.js";
import { AIProviderError } from "../../../../src/infrastructure/ai/AIProvider.js";
import type { KnowledgeDocument } from "../../../../src/domain/knowledge/types.js";
import type { AICompletionResult } from "../../../../src/infrastructure/ai/AIProvider.js";

const knowledgeDoc: KnowledgeDocument = {
  metadata: { pageCount: 1, processedAt: new Date().toISOString(), ocrPageCount: 0 } as any,
  pages: [{ pageNumber: 1, text: "Sample chapter text.", ocrUsed: false }],
  chapters: [
    {
      id: "ch-1",
      title: "Chapter One",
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

function completionOf(text: string): AICompletionResult {
  return { text, provider: "mock", model: "mock-model", durationMs: 1, promptChars: 10, responseChars: text.length };
}

function fakeProvider(outcome: AICompletionResult | Error) {
  return {
    name: "mock",
    complete: async () => {
      if (outcome instanceof Error) throw outcome;
      return outcome;
    },
  } as any;
}

function fakeLogger() {
  const calls: Array<Record<string, unknown>> = [];
  return { logger: { info: (obj: Record<string, unknown>) => calls.push(obj) }, calls };
}

describe("AIOrchestrationService", () => {
  it("runs a feature end to end and returns the validated result", async () => {
    const provider = fakeProvider(completionOf(JSON.stringify({ summary: "S", bulletPoints: ["a"] })));
    const { logger, calls } = fakeLogger();
    const service = new AIOrchestrationService(provider, logger);

    const result = await service.run("quick-summary", knowledgeDoc, {}, { chapterId: "ch-1" });

    expect(result).toEqual({ summary: "S", bulletPoints: ["a"] });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ feature: "quick-summary", provider: "mock", model: "mock-model", valid: true });
  });

  it("throws for an unknown feature id before calling the provider", async () => {
    let called = false;
    const provider = { name: "mock", complete: async () => { called = true; return completionOf("{}"); } } as any;
    const { logger } = fakeLogger();
    const service = new AIOrchestrationService(provider, logger);

    await expect(service.run("nope" as any, knowledgeDoc)).rejects.toThrow(/Unknown AI feature id/);
    expect(called).toBe(false);
  });

  it("wraps provider failures and logs safe metadata only", async () => {
    const provider = fakeProvider(new AIProviderError("boom", "gemini"));
    const { logger, calls } = fakeLogger();
    const service = new AIOrchestrationService(provider, logger);

    await expect(service.run("flashcards", knowledgeDoc, {}, { chapterId: "ch-1" })).rejects.toThrow(AIProviderError);
    expect(calls[0]).toMatchObject({ valid: false });
    expect(JSON.stringify(calls[0])).not.toMatch(/Sample chapter text/);
  });

  it("throws AIResponseValidationError on malformed AI output without leaking content", async () => {
    const provider = fakeProvider(completionOf("not valid json"));
    const { logger, calls } = fakeLogger();
    const service = new AIOrchestrationService(provider, logger);

    await expect(service.run("glossary-builder", knowledgeDoc, {}, { chapterId: "ch-1" })).rejects.toThrow(
      AIResponseValidationError,
    );
    expect(calls[0]).toMatchObject({ valid: false });
    expect(Object.keys(calls[0]).sort()).toEqual(
      ["durationMs", "feature", "model", "promptChars", "provider", "responseChars", "valid"].sort(),
    );
  });
});
