# 2. AI Provider Pattern

## Status
Accepted

## Context
StudyPDF AI's five AI features (Quick Summary, Explain Simply, Glossary Builder, Flashcards, Practice Center) all need to call a large language model to turn a Knowledge Model chapter/document into structured study content. The MVP uses Google Gemini as the live provider, but the roadmap already anticipates adding other providers (OpenAI, Claude, Azure OpenAI) later. The test suite also needs to exercise all AI feature routes deterministically, without real network calls, real API keys, or non-deterministic model output, and the live Gemini API itself has had rollout-related instability (model availability changes, an auth-key transition) unrelated to StudyPDF AI's own code.

## Decision
Define a narrow `AIProvider` interface (`src/infrastructure/ai/AIProvider.ts`) with a single `complete({ prompt })` method returning `{ text, provider, model, durationMs, promptChars, responseChars }`. Two implementations exist behind this interface:
- `GeminiAIProvider` — wraps the `@google/genai` SDK, adds a request timeout, and maps provider errors to typed `AIProviderError`/`AITimeoutError`.
- `MockAIProvider` — returns deterministic, schema-valid fixture text with no network call, used by the entire test suite and available as a runtime provider via `AI_PROVIDER=mock` (the default).

`createAIProvider()` (`src/infrastructure/ai/index.ts`) selects the implementation from `config.AI_PROVIDER` at startup and constructs a single provider instance (`aiProvider`).

`AIOrchestrationService` (`src/application/ai/ai-orchestration.service.ts`) — the component every feature route actually calls — depends only on the `AIProvider` interface, not on Gemini or any concrete SDK. It builds the feature-specific prompt from the Knowledge Model, calls `provider.complete()`, parses/validates the response against the feature's Zod schema, and logs a fixed, content-free shape (`feature, provider, model, durationMs, promptChars, responseChars, valid`). Feature/controller code never imports `GeminiAIProvider` or `@google/genai` directly.

## Consequences
**Benefits realized:**
- **Provider replacement**: swapping or adding a provider (e.g. OpenAI) means writing one new class implementing `AIProvider` and changing `createAIProvider()` — no changes to orchestration, controllers, routes, or feature prompt/response logic.
- **Testing**: the full integration test suite (all 5 AI feature routes, contract tests) runs against `MockAIProvider` or a stubbed `complete()`, with no live API calls, no API key requirement, and fully deterministic results — this is what kept the M8/M9 test suite green throughout the Gemini auth-key rollout issue encountered during development.
- **Isolation / reduced vendor coupling**: when Gemini's own API had an external rollout problem (auth-key format change) that blocked live calls, the rest of the application (routes, orchestration, session/export flow) needed zero changes to keep working against `MockAIProvider`; only the provider selection differed.

**Why this level of abstraction fits the MVP:**
The interface is intentionally minimal — one method, one request shape, one result shape — matching the MVP's actual need (single-turn prompt-in/text-out calls) rather than speculatively supporting streaming, multi-turn chat, or tool use that no current feature uses. This keeps the abstraction cheap to maintain while still delivering the swappability and testability benefits above.

**Accepted trade-off:**
Provider-specific capabilities (e.g. Gemini-specific parameters or features beyond a single prompt/response) are not exposed through the interface; adding them later would require extending `AIProvider` deliberately rather than reaching around it, which is the intended discipline.