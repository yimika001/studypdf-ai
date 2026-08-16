import { describe, it, expect } from "vitest";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { HeuristicTableExtractionService } from "../../../../../src/domain/processing/tables/heuristic-table-extraction.service.js";
import { extractDocument } from "../../../../../src/domain/processing/text-extraction/pdfTextExtractor.js";
import type { ProcessedPage, TextItem } from "../../../../../src/domain/processing/types.js";

const fixture = (p: string) => resolve("tests/fixtures/sample-pdfs", p);
const service = new HeuristicTableExtractionService();

function makeItem(overrides: Partial<TextItem>): TextItem {
  return {
    text: "",
    fontName: "Helvetica",
    fontSize: 11,
    x: 0,
    y: 0,
    width: 20,
    height: 12,
    ...overrides,
  };
}

function makePage(textItems: TextItem[], pageNumber = 1): ProcessedPage {
  return {
    pageNumber,
    width: 612,
    height: 792,
    text: textItems.map((i) => i.text).join(" "),
    textItems,
    ocrUsed: false,
  };
}

describe("HeuristicTableExtractionService", () => {
  it("1. extracts a valid 4-column table with header detected", async () => {
    const buf = await readFile(fixture("table-heavy/table-sample.pdf"));
    const result = await extractDocument(buf);

    const tables = service.extractTables(result.pages[0]);

    expect(tables).toHaveLength(1);
    const table = tables[0];
    expect(table.page).toBe(1);
    expect(table.headers).toEqual(["ID", "Name", "Score", "Grade"]);
    expect(table.rows).toEqual([
      ["1", "Alice", "88", "A"],
      ["2", "Bob", "74", "B"],
      ["3", "Carol", "91", "A"],
      ["4", "Dan", "65", "C"],
    ]);
    expect(table.confidence).toBeGreaterThan(0.5);
  });

  it("2. does not misclassify a pure prose page as a table", async () => {
    const buf = await readFile(fixture("prose/prose-sample.pdf"));
    const result = await extractDocument(buf);

    const tables = service.extractTables(result.pages[0]);
    expect(tables).toEqual([]);
  });

  it("3. returns no table for fewer than 3 structured rows", async () => {
    const buf = await readFile(fixture("short-table/short-table-sample.pdf"));
    const result = await extractDocument(buf);

    const tables = service.extractTables(result.pages[0]);
    expect(tables).toEqual([]);
  });

  it("4. rejects irregular column positions rather than emitting a garbled table", () => {
    // Column X positions vary well beyond the clustering tolerance on every
    // row, so no consistent grid structure exists across >=3 rows.
    const items = [
      makeItem({ text: "Alpha", x: 72, y: 700 }),
      makeItem({ text: "One", x: 150, y: 700 }),
      makeItem({ text: "Beta", x: 95, y: 680 }),
      makeItem({ text: "Two", x: 260, y: 680 }),
      makeItem({ text: "Gamma", x: 130, y: 660 }),
      makeItem({ text: "Three", x: 340, y: 660 }),
    ];
    const tables = service.extractTables(makePage(items));
    expect(tables).toEqual([]);
  });

  it("5. filters empty/whitespace-only text items before row/column detection", () => {
    const items = [
      makeItem({ text: "ID", x: 72, y: 700 }),
      makeItem({ text: "  ", x: 150, y: 700 }), // whitespace-only, must be ignored
      makeItem({ text: "Name", x: 280, y: 700 }),
      makeItem({ text: "1", x: 72, y: 680 }),
      makeItem({ text: "Alice", x: 280, y: 680 }),
      makeItem({ text: "2", x: 72, y: 660 }),
      makeItem({ text: "Bob", x: 280, y: 660 }),
      makeItem({ text: "3", x: 72, y: 640 }),
      makeItem({ text: "Carol", x: 280, y: 640 }),
    ];
    const tables = service.extractTables(makePage(items));

    expect(tables).toHaveLength(1);
    expect(tables[0].headers).toEqual(["ID", "Name"]);
    expect(tables[0].rows).toEqual([
      ["1", "Alice"],
      ["2", "Bob"],
      ["3", "Carol"],
    ]);
  });

  it("6. combines multiple text fragments belonging to the same cell", () => {
    // "New York" split into two adjacent text items in the same column.
    const items = [
      makeItem({ text: "ID", x: 72, y: 700 }),
      makeItem({ text: "City", x: 280, y: 700 }),
      makeItem({ text: "1", x: 72, y: 680 }),
      makeItem({ text: "New", x: 280, y: 680 }),
      makeItem({ text: "York", x: 295, y: 680 }),
      makeItem({ text: "2", x: 72, y: 660 }),
      makeItem({ text: "Boston", x: 280, y: 660 }),
      makeItem({ text: "3", x: 72, y: 640 }),
      makeItem({ text: "Chicago", x: 280, y: 640 }),
    ];
    const tables = service.extractTables(makePage(items));

    expect(tables).toHaveLength(1);
    expect(tables[0].rows).toEqual([
      ["1", "New York"],
      ["2", "Boston"],
      ["3", "Chicago"],
    ]);
  });

  it("7. returns no header for a table with no distinguishable header row", async () => {
    const buf = await readFile(fixture("headerless-table/headerless-table-sample.pdf"));
    const result = await extractDocument(buf);

    const tables = service.extractTables(result.pages[0]);

    expect(tables).toHaveLength(1);
    expect(tables[0].headers).toEqual([]);
    expect(tables[0].rows).toHaveLength(4);
    expect(tables[0].rows[0]).toEqual(["101", "202", "303"]);
  });

  it("8. confidence is always normalized between 0 and 1", async () => {
    const buf = await readFile(fixture("table-heavy/table-sample.pdf"));
    const result = await extractDocument(buf);

    const tables = service.extractTables(result.pages[0]);
    for (const table of tables) {
      expect(table.confidence).toBeGreaterThanOrEqual(0);
      expect(table.confidence).toBeLessThanOrEqual(1);
    }
  });

  it("returns an empty array for a page with no text items", () => {
    const tables = service.extractTables(makePage([]));
    expect(tables).toEqual([]);
  });
});
