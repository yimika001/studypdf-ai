# 1. Heuristic Table Extraction

## Status
Accepted

## Context
StudyPDF AI's document processing pipeline needs to detect simple grid-style tables inside lecture-note PDFs as part of building the Knowledge Model (`src/domain/processing/tables/`). PDFs have no semantic table markup — pdfjs-dist exposes only positioned text items per page, so any table must be reconstructed from layout signals alone.

Two paths were available for the MVP: implement a heuristic, layout-signal-based extractor in-house, or integrate a heavier third-party table-extraction library/service (e.g. a dedicated ML-based table detector or a paid document-intelligence API). The MVP scope is a free, privacy-first, no-login tool with no persistent storage and a frozen no-DB/no-external-service architecture, so adding a heavy extraction dependency or an external API call was inconsistent with those constraints and with the project's stage.

## Decision
Implement table detection as a heuristic service (`HeuristicTableExtractionService`) using only the structural/layout signals already available from text extraction:
- Rows are grouped by Y-axis proximity of text items on a page.
- Columns are discovered per run via X-axis proximity clustering (not a fixed column count).
- A candidate run qualifies as a table only when it has at least the minimum row count AND at least 50% column-signature consistency across its rows (the exact set of populated column indices must match across rows, not just the column count).
- A header row is flagged only when every cell in that row is non-numeric AND at least one numeric cell exists elsewhere in the run (distinguishing a label row from a coincidentally short table).

This sits behind the same `TableExtractionService`/pipeline-stage boundary as the rest of the processing pipeline (chapter detection, section detection, OCR), so it is one interchangeable stage among several, not a special case.

## Consequences
**Accepted for the MVP:**
- No new runtime dependency, no external API, no network call, no added latency or cost per document.
- Fully deterministic and testable against synthetic fixtures (table-heavy, short-table, headerless-table samples).
- Works entirely offline, matching the privacy-first, no-persistence architecture.

**Known limitations (accepted, not fixed):**
- Only detects simple, regularly-gridded tables. Merged cells, multi-line cell wrapping, rotated/rasterized tables, and irregular/nested tables are not reliably detected.
- Column boundaries are inferred from proximity clustering, not from real cell/border geometry — dense or unusually spaced text can produce false positives or missed columns.
- No visual/graphical table-border detection; detection is text-position-only, so tables represented as images (e.g. scanned pages) are not extracted directly (OCR'd text on such pages, if any, is fed through the same heuristic, with correspondingly lower reliability).
- Accuracy has been validated against synthetic fixtures, not a broad corpus of real-world lecture-note table layouts.

**Replaceability:**
This service is intentionally isolated behind the `TableExtractionService` interface precisely so it can be swapped for a stronger extractor (e.g. a ML-based table detector, a layout-analysis library, or an external document-intelligence API) later without touching the rest of the processing pipeline, if future requirements demand higher table-extraction accuracy than the heuristic can provide.