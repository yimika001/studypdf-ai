import { describe, it, expect } from "vitest";
import { MockAIProvider } from "../../../../src/infrastructure/ai/MockAIProvider.js";

describe("MockAIProvider", () => {
  it("returns a deterministic completion without requiring any configuration", async () => {
    const provider = new MockAIProvider();
    const result = await provider.complete({ prompt: "Summarize this." });

    expect(result.provider).toBe("mock");
    expect(result.text.length).toBeGreaterThan(0);
    expect(result.promptChars).toBe("Summarize this.".length);
    expect(result.responseChars).toBe(result.text.length);
    expect(typeof result.durationMs).toBe("number");
  });

  it("satisfies the AIProvider contract shape", () => {
    const provider = new MockAIProvider();
    expect(provider.name).toBe("mock");
    expect(typeof provider.complete).toBe("function");
  });
});
