// src/domain/processing/tables/heuristic-table-extraction.service.ts
import type { ProcessedPage, TextItem } from "../types.js";
import type { Table, TableExtractionService } from "./table-extraction.service.js";

const ROW_Y_TOLERANCE = 4;
const COLUMN_X_TOLERANCE = 20;
const MIN_TABLE_ROWS = 3;
const MIN_COLUMN_CONSISTENCY = 0.5;

interface Row {
  y: number;
  items: TextItem[];
}

function isNonEmpty(item: TextItem): boolean {
  return item.text.trim().length > 0;
}

/**
 * Groups text items into rows by Y-coordinate proximity. Items are sorted
 * by Y descending first (higher Y = higher on the page in PDF coordinate
 * space), so the returned rows are already in top-to-bottom reading order.
 * A configurable tolerance is used rather than exact equality, since text
 * baselines within the same visual row rarely share an identical Y value.
 */
function groupRows(items: TextItem[]): Row[] {
  const sorted = [...items].sort((a, b) => b.y - a.y);
  const rows: Row[] = [];
  for (const item of sorted) {
    const last = rows[rows.length - 1];
    if (last && Math.abs(last.y - item.y) <= ROW_Y_TOLERANCE) {
      last.items.push(item);
      last.y = (last.y * (last.items.length - 1) + item.y) / last.items.length;
    } else {
      rows.push({ y: item.y, items: [item] });
    }
  }
  for (const row of rows) row.items.sort((a, b) => a.x - b.x);
  return rows;
}

/**
 * Clusters a set of X positions into column centers using proximity
 * tolerance. Discovers structure from the data rather than assuming any
 * fixed coordinates.
 */
function clusterColumns(xs: number[]): number[] {
  const sorted = [...xs].sort((a, b) => a - b);
  const clusters: number[][] = [];
  for (const x of sorted) {
    const last = clusters[clusters.length - 1];
    if (last && x - last[last.length - 1] <= COLUMN_X_TOLERANCE) {
      last.push(x);
    } else {
      clusters.push([x]);
    }
  }
  return clusters.map((c) => c.reduce((a, b) => a + b, 0) / c.length);
}

function nearestColumnIndex(x: number, columns: number[]): number {
  let bestIndex = 0;
  let bestDist = Math.abs(x - columns[0]);
  for (let i = 1; i < columns.length; i++) {
    const dist = Math.abs(x - columns[i]);
    if (dist < bestDist) {
      bestDist = dist;
      bestIndex = i;
    }
  }
  return bestIndex;
}

function isNumericToken(s: string): boolean {
  return /^-?\d+(\.\d+)?$/.test(s.trim());
}

/**
 * A run of consecutive rows (each with >=2 items) is a table candidate.
 * Consecutive prose lines never qualify here because a wrapped paragraph
 * line is emitted as a single wide text item by the text-extraction stage
 * — it never has >=2 items in its row — so ordinary body text is excluded
 * by construction, not by a separate "is this a table" classifier.
 */
function findCandidateRuns(rows: Row[]): Row[][] {
  const runs: Row[][] = [];
  let current: Row[] = [];
  for (const row of rows) {
    if (row.items.length >= 2) {
      current.push(row);
    } else if (current.length > 0) {
      runs.push(current);
      current = [];
    }
  }
  if (current.length > 0) runs.push(current);
  return runs;
}

function buildTableFromRun(run: Row[], page: number, tableIndex: number): Table | null {
  if (run.length < MIN_TABLE_ROWS) return null;

  const allXs = run.flatMap((row) => row.items.map((i) => i.x));
  const columns = clusterColumns(allXs);
  if (columns.length < 2) return null;

  // Assign each item to its nearest column, per row.
  const assigned = run.map((row) => {
    const cells: string[] = new Array(columns.length).fill("");
    const rawByColumn: string[][] = Array.from({ length: columns.length }, () => []);
    for (const item of row.items) {
      const col = nearestColumnIndex(item.x, columns);
      rawByColumn[col].push(item.text.trim());
    }
    for (let c = 0; c < columns.length; c++) {
      cells[c] = rawByColumn[c].join(" ").trim();
    }
    return cells;
  });

  // Column consistency: fraction of rows whose populated-column SIGNATURE
  // (the exact set of column indices used, not just the count) matches the
  // run's most common signature. Comparing counts alone was insufficient —
  // three rows that each populate 2 columns but different columns each time
  // (e.g. {0,2}, {1,3}, {2,4}) would score as perfectly consistent under a
  // count-only check despite having no real shared grid structure.
  const populatedCounts = assigned.map((cells) => cells.filter((c) => c.length > 0).length);
  const signatures = assigned.map((cells) =>
    cells
      .map((c, i) => (c.length > 0 ? i : -1))
      .filter((i) => i >= 0)
      .join(","),
  );
  const signatureFrequency = new Map<string, number>();
  for (const sig of signatures) signatureFrequency.set(sig, (signatureFrequency.get(sig) ?? 0) + 1);
  const modeSignatureCount = [...signatureFrequency.values()].sort((a, b) => b - a)[0];
  const consistency = modeSignatureCount / run.length;

  if (consistency < MIN_COLUMN_CONSISTENCY) {
    // Column positions are too irregular across rows to trust this as a
    // real grid — better to report no table than a garbled one.
    return null;
  }

  // Header detection: the first row counts as a header only if every one
  // of its cells is non-numeric AND at least one body cell elsewhere in
  // the run is numeric. This avoids assuming "first row = header" while
  // still correctly identifying the common case (e.g. "ID"/"Name"/"Score"
  // header over numeric ID/Score data), and correctly returning [] for an
  // all-numeric table with no distinguishable header row.
  const [firstRow, ...bodyRows] = assigned;
  const firstRowAllNonNumeric = firstRow.every((cell) => cell.length === 0 || !isNumericToken(cell));
  const bodyHasNumeric = bodyRows.some((row) => row.some((cell) => isNumericToken(cell)));
  const hasHeader = firstRowAllNonNumeric && bodyHasNumeric;

  const headers = hasHeader ? firstRow : [];
  const dataRows = hasHeader ? bodyRows : assigned;

  const totalCells = columns.length * run.length;
  const filledCells = populatedCounts.reduce((a, b) => a + b, 0);
  const rowCountScore = Math.min(run.length / 6, 1);
  const populatedCellScore = filledCells / totalCells;
  const columnBonus = columns.length >= 2 ? 1 : 0;
  const confidence = Math.max(
    0,
    Math.min(1, 0.4 * rowCountScore + 0.3 * consistency + 0.2 * populatedCellScore + 0.1 * columnBonus),
  );

  return {
    id: `table-${page}-${tableIndex + 1}`,
    page,
    headers,
    rows: dataRows,
    confidence,
  };
}

/**
 * Best-effort extraction of simple, regular grid-style tables from PDF
 * positional text data.
 *
 * Explicit MVP limitations (not attempted): merged cells, nested tables,
 * rotated tables, complex multi-column page layouts, irregular tables,
 * tables spanning complex page structures, ML-based recognition, external
 * table extraction services.
 */
export class HeuristicTableExtractionService implements TableExtractionService {
  extractTables(page: ProcessedPage): Table[] {
    const nonEmptyItems = page.textItems.filter(isNonEmpty);
    if (nonEmptyItems.length === 0) return [];

    const rows = groupRows(nonEmptyItems);
    const runs = findCandidateRuns(rows);

    const tables: Table[] = [];
    for (const run of runs) {
      const table = buildTableFromRun(run, page.pageNumber, tables.length);
      if (table) tables.push(table);
    }
    return tables;
  }
}

