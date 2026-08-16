import { describe, it, expect } from "vitest";
import { FEATURE_REGISTRY, getFeatureDefinition } from "../../../../src/domain/ai-features/registry.js";

describe("FEATURE_REGISTRY", () => {
  it("contains all five approved MVP features", () => {
    expect(Object.keys(FEATURE_REGISTRY).sort()).toEqual(
      ["explain-simply", "flashcards", "glossary-builder", "practice-center", "quick-summary"].sort(),
    );
  });

  it("resolves a known feature id", () => {
    expect(getFeatureDefinition("quick-summary").id).toBe("quick-summary");
  });

  it("throws on an unknown feature id", () => {
    expect(() => getFeatureDefinition("does-not-exist" as any)).toThrow(/Unknown AI feature id/);
  });
});
