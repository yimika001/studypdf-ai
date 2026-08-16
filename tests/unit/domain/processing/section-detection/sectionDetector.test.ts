import { describe, it, expect } from "vitest";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { detectChapters } from "../../../../../src/domain/processing/chapter-detection/chapterDetector.js";
import { detectSections } from "../../../../../src/domain/processing/section-detection/sectionDetector.js";
import { extractDocument } from "../../../../../src/domain/processing/text-extraction/pdfTextExtractor.js";
import type { ProcessedPage } from "../../../../../src/domain/processing/types.js";
import type { Chapter } from "../../../../../src/domain/processing/chapter-detection/chapterDetector.js";

const fixture = (p: string) => resolve("tests/fixtures/sample-pdfs", p);

describe("detectSections", () => {
  it("detects sections within each chapter in the academic sample", async () => {
    const buf = await readFile(fixture("text-based/academic-sample.pdf"));
    const result = await extractDocument(buf);

    const chapters = detectChapters(result.pages);
    const sections = detectSections(result.pages, chapters);

    expect(sections).toHaveLength(5);

    const chapter1Sections = sections.filter((s) => s.chapterId === chapters[0].id);
    expect(chapter1Sections.map((s) => s.title)).toEqual([
      "1.1 Background",
      "1.2 Problem Statement",
      "1.3 Objectives",
    ]);
    expect(chapter1Sections.every((s) => s.startPage === 1 && s.endPage === 1)).toBe(true);
    expect(chapter1Sections[0].confidence).toBe("high");

    const chapter2Sections = sections.filter((s) => s.chapterId === chapters[1].id);
    expect(chapter2Sections.map((s) => s.title)).toEqual([
      "2.1 Previous Studies",
      "2.2 Theoretical Framework",
    ]);
    expect(chapter2Sections.every((s) => s.startPage === 2 && s.endPage === 2)).toBe(true);
  });

  it("returns an empty array for a document with no text", async () => {
    const buf = await readFile(fixture("scanned/scanned-sample.pdf"));
    const result = await extractDocument(buf);

    const chapters = detectChapters(result.pages);
    expect(detectSections(result.pages, chapters)).toEqual([]);
  });

  it("does not misclassify table headers as sections", async () => {
    const buf = await readFile(fixture("table-heavy/table-sample.pdf"));
    const result = await extractDocument(buf);

    // Table-heavy fixture only has 2 distinct font sizes (12/11) and no
    // top-tier chapter heading, so chapters will be empty and/or the
    // section-tier assumption (3+ sizes) won't hold either way.
    const chapters = detectChapters(result.pages);
    expect(detectSections(result.pages, chapters)).toEqual([]);
  });

  it("returns an empty array when given no pages or no chapters", () => {
    const pages: ProcessedPage[] = [];
    const chapters: Chapter[] = [];
    expect(detectSections(pages, chapters)).toEqual([]);
  });
});
