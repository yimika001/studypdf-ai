import { describe, it, expect } from "vitest";
import { DocxExportGenerator } from "../../../../src/infrastructure/export/DocxExportGenerator.js";
import type { StudyPack } from "../../../../src/domain/export/types.js";

describe("DocxExportGenerator", () => {
  it("produces a non-empty buffer with a valid DOCX (zip) signature", async () => {
    const studyPack: StudyPack = {
      title: "Flashcards",
      sections: [{ heading: "Card 1", body: ["Q: What is X?", "A: Y"] }],
    };
    const generator = new DocxExportGenerator();
    const buffer = await generator.generate(studyPack);

    expect(buffer.length).toBeGreaterThan(0);
    expect(buffer[0]).toBe(0x50); // "P"
    expect(buffer[1]).toBe(0x4b); // "K"
  });
});
