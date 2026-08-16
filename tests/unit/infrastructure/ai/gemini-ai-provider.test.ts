import { describe, it, expect } from "vitest";
import { Writable } from "node:stream";
import pino from "pino";
import { GeminiAIProvider } from "../../../../src/infrastructure/ai/GeminiAIProvider.js";
import { AIProviderError, AITimeoutError } from "../../../../src/infrastructure/ai/AIProvider.js";

function makeCapturingLogger() {
  const lines: Record<string, unknown>[] = [];
  const stream = new Writable({
    write(chunk, _enc, callback) {
      lines.push(JSON.parse(chunk.toString()));
      callback();
    },
  });
  const log = pino({ messageKey: "message" }, stream);
  return { log, lines };
}

describe("GeminiAIProvider", () => {
  it("throws AIProviderError if constructed without an API key", () => {
    expect(() => new GeminiAIProvider({ apiKey: "", model: "gemini-2.5-flash", timeoutMs: 1000 })).toThrow(
      AIProviderError,
    );
  });

  it("returns provider metadata on success and logs no prompt/response/key content", async () => {
    const fakeClient = {
      models: {
        generateContent: async () => ({ text: "a fake gemini response" }),
      },
    };
    const provider = new GeminiAIProvider({
      apiKey: "fake-key",
      model: "gemini-2.5-flash",
      timeoutMs: 1000,
      client: fakeClient,
    });

    const { log, lines } = makeCapturingLogger();
    const secretPrompt = "SECRET_TOKEN_abc123 please summarize this study section";
    const result = await provider.complete({ prompt: secretPrompt }, log);

    expect(result.provider).toBe("gemini");
    expect(result.model).toBe("gemini-2.5-flash");
    expect(result.responseChars).toBe("a fake gemini response".length);
    expect(typeof result.durationMs).toBe("number");

    const serialized = JSON.stringify(lines);
    expect(serialized).not.toContain("SECRET_TOKEN_abc123");
    expect(serialized).not.toContain("a fake gemini response");
    expect(serialized).not.toContain("fake-key");
  });

  it("maps a provider error to AIProviderError without leaking the prompt", async () => {
    const fakeClient = {
      models: {
        generateContent: async () => {
          throw new Error("upstream Gemini failure");
        },
      },
    };
    const provider = new GeminiAIProvider({
      apiKey: "fake-key",
      model: "gemini-2.5-flash",
      timeoutMs: 1000,
      client: fakeClient,
    });

    const { log, lines } = makeCapturingLogger();
    await expect(provider.complete({ prompt: "SECRET_PROMPT_CONTENT" }, log)).rejects.toThrow(AIProviderError);

    const serialized = JSON.stringify(lines);
    expect(serialized).not.toContain("SECRET_PROMPT_CONTENT");
    expect(lines.some((l) => l.stage === "ai-provider" && l.level === 50)).toBe(true);
  });

  it("times out and throws AITimeoutError when the provider hangs past timeoutMs", async () => {
    const fakeClient = {
      models: {
        generateContent: () =>
          new Promise<{ text: string }>((resolve) => setTimeout(() => resolve({ text: "too late" }), 200)),
      },
    };
    const provider = new GeminiAIProvider({
      apiKey: "fake-key",
      model: "gemini-2.5-flash",
      timeoutMs: 20,
      client: fakeClient,
    });

    await expect(provider.complete({ prompt: "hello" })).rejects.toThrow(AITimeoutError);
  });
});
