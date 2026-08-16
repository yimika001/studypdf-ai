import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

const ORIGINAL_ENV = { ...process.env };

describe("env config validation", () => {
  beforeEach(() => {
    vi.resetModules();
    process.env = { ...ORIGINAL_ENV };
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it("throws when AI_PROVIDER=gemini and GEMINI_API_KEY is missing", async () => {
    process.env.AI_PROVIDER = "gemini";
    delete process.env.GEMINI_API_KEY;
    await expect(import("../../src/config/index.js")).rejects.toThrow();
  });

  it("does not throw when AI_PROVIDER=gemini and GEMINI_API_KEY is set", async () => {
    process.env.AI_PROVIDER = "gemini";
    process.env.GEMINI_API_KEY = "test-key";
    await expect(import("../../src/config/index.js")).resolves.toBeDefined();
  });

  it("does not throw when AI_PROVIDER=mock and GEMINI_API_KEY is missing", async () => {
    process.env.AI_PROVIDER = "mock";
    delete process.env.GEMINI_API_KEY;
    await expect(import("../../src/config/index.js")).resolves.toBeDefined();
  });
});