# Technical Debt & Known Limitations

This document tracks technical debt and explicitly accepted limitations in the current MVP. It distinguishes between debt accepted for the MVP, known limitations of the current approach, and enhancements deferred to later milestones.

## 1. Heuristic Document Structure Detection

**Accepted MVP debt.**

Chapter/section detection (`src/domain/processing/chapter-detection`, `section-detection`) and table extraction (`src/domain/processing/tables`) are both layout-heuristic based (font-size tiers, position, numbering patterns for chapters/sections; row/column proximity clustering for tables) rather than using a trained document-structure model or a heavier third-party parsing service.

Known limitations, documented in detail in [ADR 001](./adr/001-heuristic-table-extraction.md):
- Table extraction only reliably detects simple, regularly-gridded tables — merged cells, wrapped multi-line cells, and irregular/nested layouts are not reliably handled.
- Chapter/section detection depends on consistent font-size/position signals; documents that don't follow common structural conventions may be detected less accurately.
- Both have been validated against synthetic fixtures and a limited set of real documents, not a broad corpus.

These are accepted MVP limitations by design, not bugs — both are isolated behind their own interfaces (`TableExtractionService`, chapter/section detector modules) specifically so they can be replaced with stronger implementations later without touching the rest of the pipeline.

## 2. OCR

**Known limitation — requires further validation before being called production-ready.**

The OCR abstraction (`OCRService` interface) and integration point in the processing pipeline exist and are wired in (`applyOcrFallback` in `document-processing.service.ts`, triggered by the `needsOCR` rule). However:
- Production OCR currently runs through `MockOCRService`, not `TesseractOCRService`. `TesseractOCRService` exists in the codebase but is not wired into the live pipeline.
- No PDF-page rasterization exists anywhere in the codebase yet, so there is no real page image to feed a real OCR engine — this was a known, intentional gap accepted at Milestone 4.
- Real scanned-document performance with Tesseract has not been benchmarked; the only performance validation done (see below) used mock OCR on a synthetic fixture.

This is not claimed to be production-optimized. Swapping in real OCR requires adding page rasterization and re-validating performance before it can be considered production-ready.

## 3. Processing Performance

**Known limitation — partially validated.**

A 300+ page synthetic, text-heavy PDF benchmark was completed (320-page fixture, 16 pages forcing OCR, 2 table pages, 10 chapters): total processing ~1.5s, with text extraction accounting for ~99% of that time; OCR/structure-detection/assembly stages were negligible (using mock OCR). Peak heap was 270MB and peak RSS was 468MB for that single-document run — memory usage is significant enough to be worth noting for future capacity planning, though it was not a blocker at this scale.

Not validated:
- Real scanned-document performance once Tesseract OCR is wired in (see OCR section above) — mock OCR contributes negligible cost, so this benchmark says nothing about real OCR throughput or memory.
- Concurrent/multi-request load — the benchmark measured a single document processed in isolation.

Formal performance/load testing is explicitly out of scope for the MVP (see below).

## 4. No Persistence

**Accepted MVP scope, by design.**

There is no database. Generated AI feature results (summaries, flashcards, etc.) are not stored server-side — the client holds the result and passes it back in the request body when calling export (`POST /v1/sessions/:id/export/:format`). There is no caching of AI responses and no durable job/export history. Session state itself (`DocumentSession`, including the processed `KnowledgeDocument`) lives only in an in-memory repository and is cleared on TTL expiry or process restart.

## 5. No Queue / Background Job Infrastructure

**Accepted MVP scope, by design.**

Document processing and AI orchestration both run synchronously within the request lifecycle (upload triggers fire-and-forget in-process processing; AI feature calls block on the provider call). There is no job queue, no background worker pool, and no retry/backoff infrastructure beyond what's built into individual service calls (e.g. the Gemini provider's own timeout). This is an intentional deferral, not an oversight — introducing queueing was explicitly out of scope for the MVP roadmap.

## 6. No Authentication

**Accepted MVP scope, by design.**

There are no user accounts, sessions tied to an identity, or authentication/authorization of any kind. Any client with a session ID can call that session's AI/export endpoints. This matches the product's no-login, privacy-first design for the MVP and was never intended to be addressed at this stage.

## 7. Observability Limitations

**Known limitation.**

`TesseractOCRService` (`src/domain/processing/ocr/TesseractOCRService.ts`) logs via the module-level `logger` rather than the request-scoped `req.log`/child logger used by the rest of the processing pipeline. Its `{stage, pageNumber, durationMs}` log lines are therefore not tagged with `requestId`/`sessionId`, making them harder to correlate with the rest of a given request's logs. This is purely an observability/correlation gap — no document content, prompts, or secrets are logged by this service (confirmed during the Milestone 9 security audit).

## 8. Other Noted Items

- **GET /v1/sessions/:id not implemented.** The API contract includes this endpoint conceptually, but it was deliberately deferred out of Milestone 4 scope and has not been added since. Clients currently have no way to poll session status/result directly; they rely on the synchronous upload response and subsequent AI/export calls.
- **No CORS policy configured.** Noted during the Milestone 9 security audit — not a vulnerability (absence of CORS headers is fail-closed for browsers), but worth deciding on explicitly if/when a browser-based frontend on a different origin is built.
- **Live Gemini re-verification pending.** The export engine (Milestone 8) and broader AI flow were verified end-to-end against `MockAIProvider` after Google's API key rollout (Standard → Auth "AQ." keys) broke live Gemini calls with a 401 that was confirmed to be an external, Google-side issue (not a bug in this codebase). Live re-verification against real Gemini is pending Google resolving that rollout issue.

## Explicitly Out of Scope for MVP

The following are intentionally not part of this codebase's current scope and are not tracked as debt to "fix" — they are deferred product/infrastructure decisions:
- Performance and load testing (beyond the single synthetic 300+ page benchmark noted above)
- Message queues / background job workers
- A database or other durable persistence layer
- Authentication and user accounts