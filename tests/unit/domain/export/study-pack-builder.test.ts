import { describe, it, expect } from "vitest";
import { buildStudyPack } from "../../../../src/domain/export/study-pack-builder.js";

describe("buildStudyPack", () => {
  it("maps quick-summary", () => {
    const sp = buildStudyPack("quick-summary", { summary: "S", bulletPoints: ["a", "b"] });
    expect(sp.title).toBe("Quick Summary");
    expect(sp.sections).toEqual([
      { heading: "Summary", body: ["S"] },
      { heading: "Key Points", body: ["a", "b"] },
    ]);
  });

  it("maps explain-simply", () => {
    const sp = buildStudyPack("explain-simply", { explanation: "E", keyTakeaways: ["x"] });
    expect(sp.title).toBe("Explain Simply");
    expect(sp.sections).toEqual([
      { heading: "Explanation", body: ["E"] },
      { heading: "Key Takeaways", body: ["x"] },
    ]);
  });

  it("maps glossary-builder", () => {
    const sp = buildStudyPack("glossary-builder", {
      terms: [{ term: "Photosynthesis", definition: "Energy conversion." }],
    });
    expect(sp.title).toBe("Glossary");
    expect(sp.sections).toEqual([{ heading: "Photosynthesis", body: ["Energy conversion."] }]);
  });

  it("maps flashcards", () => {
    const sp = buildStudyPack("flashcards", { flashcards: [{ question: "Q1", answer: "A1" }] });
    expect(sp.title).toBe("Flashcards");
    expect(sp.sections).toEqual([{ heading: "Card 1", body: ["Q: Q1", "A: A1"] }]);
  });

  it("maps practice-center including optional fields", () => {
    const sp = buildStudyPack("practice-center", {
      questions: [
        { question: "Q1", options: ["A", "B"], answer: "A", explanation: "Because." },
        { question: "Q2", answer: "B" },
      ],
    });
    expect(sp.title).toBe("Practice Questions");
    expect(sp.sections[0]).toEqual({
      heading: "Question 1",
      body: ["Q: Q1", "Options: A, B", "A: A", "Explanation: Because."],
    });
    expect(sp.sections[1]).toEqual({ heading: "Question 2", body: ["Q: Q2", "A: B"] });
  });
});
