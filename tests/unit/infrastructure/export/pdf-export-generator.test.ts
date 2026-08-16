import { describe, it, expect } from "vitest";
import { PdfExportGenerator } from "../../../../src/infrastructure/export/PdfExportGenerator.js";
import type { StudyPack } from "../../../../src/domain/export/types.js";

describe("PdfExportGenerator", () => {
  it("produces a non-empty buffer with a valid PDF signature", async () => {
    const studyPack: StudyPack = {
      title: "Quick Summary",
      sections: [{ heading: "Summary", body: ["A summary line."] }],
    };
    const generator = new PdfExportGenerator();
    const buffer = await generator.generate(studyPack);

    expect(buffer.length).toBeGreaterThan(0);
    expect(buffer.subarray(0, 5).toString("utf8")).toBe("%PDF-");
  });

  it("handles long body text and multiple sections without throwing", async () => {
    const studyPack: StudyPack = {
      title: "Practice Questions",
      sections: Array.from({ length: 20 }, (_, i) => ({
        heading: `Question ${i + 1}`,
        body: [
          "Q: " + "This is a long practice question that should wrap across multiple lines. ".repeat(3),
          "A: Answer.",
        ],
      })),
    };
    const generator = new PdfExportGenerator();
    const buffer = await generator.generate(studyPack);
    expect(buffer.length).toBeGreaterThan(0);
  });
});
