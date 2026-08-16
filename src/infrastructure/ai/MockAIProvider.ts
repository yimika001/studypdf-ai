import type { Logger } from "pino";
import type { AIProvider, AICompletionRequest, AICompletionResult } from "./AIProvider.js";

/**
 * Deterministic, network-free provider. Default provider unless AI_PROVIDER
 * is explicitly set to "gemini" — keeps CI/tests independent of any API key.
 *
 * Feature-aware: each feature's buildPrompt() emits a unique JSON-shape
 * marker line (e.g. `"bulletPoints"`, `"keyTakeaways"`). We match on that
 * marker to return a schema-valid fixture for that specific feature,
 * instead of one fixed string for every feature. If no marker matches
 * (e.g. an arbitrary prompt, as in the existing unit test), we fall back
 * to the original default (quick-summary-shaped) text, preserving prior
 * behavior exactly.
 */
export class MockAIProvider implements AIProvider {
  readonly name = "mock";

  private static readonly FEATURE_FIXTURES: ReadonlyArray<{ marker: string; text: string }> = [
    {
      marker: '"keyTakeaways"',
      text: JSON.stringify({
        explanation: "This is a simplified mock explanation of the material.",
        keyTakeaways: ["Mock takeaway one", "Mock takeaway two"],
      }),
    },
    {
      marker: '"terms":',
      text: JSON.stringify({
        terms: [{ term: "Mock Term", definition: "Mock definition." }],
      }),
    },
    {
      marker: '"flashcards":',
      text: JSON.stringify({
        flashcards: [{ question: "Mock question?", answer: "Mock answer." }],
      }),
    },
    {
      marker: '"questions":',
      text: JSON.stringify({
        questions: [{ question: "Mock question?", answer: "Mock answer." }],
      }),
    },
  ];

  constructor(private readonly fixedText: string = JSON.stringify({ summary: "Mock summary.", bulletPoints: ["Point one", "Point two"] })) {}

  private selectResponseText(prompt: string): string {
    for (const fixture of MockAIProvider.FEATURE_FIXTURES) {
      if (prompt.includes(fixture.marker)) {
        return fixture.text;
      }
    }
    return this.fixedText;
  }

  async complete(request: AICompletionRequest, log?: Logger): Promise<AICompletionResult> {
    const start = Date.now();
    const text = this.selectResponseText(request.prompt);
    const result: AICompletionResult = {
      text,
      provider: this.name,
      model: "mock-model",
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
  }
}