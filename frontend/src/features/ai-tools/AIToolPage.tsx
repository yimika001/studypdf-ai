import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useAIFeature } from "../../hooks/useAIFeature";
import { useWorkspaceSession } from "../../hooks/useWorkspaceSession";
import { AI_FEATURES } from "../../lib/constants";
import { AI_RESULT_RENDERERS } from "./renderers";
import { exportResult, type ExportFormat } from "../../api/export";
import { ApiRequestError } from "../../api/client";
import { friendlyErrorMessage } from "../../lib/errors";
import type { ApiErrorCode } from "../../types/api";
import type { AIFeature } from "../../types/ai";

function buildExportFilename(sessionId: string, tool: string, format: ExportFormat): string | null {
  const original = sessionStorage.getItem(`studypdf:filename:${sessionId}`);
  if (!original) return null;
  const stripped = original.replace(/\.[^./\\]+$/, "");
  return `${stripped} ${tool}.${format}`;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

const MIN_COUNT = 1;
const MAX_COUNT = 50;

export default function AIToolPage() {
  const { sessionId, feature } = useParams<{ sessionId: string; feature: string }>();

  const featureMeta = AI_FEATURES.find((f) => f.id === feature);
  const isValidFeature = Boolean(featureMeta) && Boolean(sessionId);

  const { data, loading, error, run } = useAIFeature<Record<string, unknown>, any>(
    sessionId ?? "",
    (feature as AIFeature) ?? "quick-summary"
  );

  // Reuses the same session-loading hook WorkspacePage already uses, purely to read
  // chapter list for optional scoping. No new API layer.
  const { session: workspaceSession } = useWorkspaceSession(sessionId);
  const chapters = workspaceSession?.knowledgeDocument?.chapters ?? [];

  const [selectedChapterId, setSelectedChapterId] = useState("");
  const [countInput, setCountInput] = useState("");
  const [questionCountInput, setQuestionCountInput] = useState("");
  const [scopeError, setScopeError] = useState<string | null>(null);

  const [exportingFormat, setExportingFormat] = useState<ExportFormat | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  function buildRequestBody(): Record<string, unknown> | null {
    const body: Record<string, unknown> = {};
    if (selectedChapterId) {
      body.chapterId = selectedChapterId;
    }
    if (featureMeta?.id === "flashcards" && countInput.trim() !== "") {
      const parsed = Number(countInput);
      if (!Number.isInteger(parsed) || parsed < MIN_COUNT || parsed > MAX_COUNT) {
        setScopeError(`Count must be a whole number between ${MIN_COUNT} and ${MAX_COUNT}.`);
        return null;
      }
      body.count = parsed;
    }
    if (featureMeta?.id === "practice-center" && questionCountInput.trim() !== "") {
      const parsed = Number(questionCountInput);
      if (!Number.isInteger(parsed) || parsed < MIN_COUNT || parsed > MAX_COUNT) {
        setScopeError(`Question count must be a whole number between ${MIN_COUNT} and ${MAX_COUNT}.`);
        return null;
      }
      body.questionCount = parsed;
    }
    setScopeError(null);
    return body;
  }

  useEffect(() => {
    if (isValidFeature) {
      setSelectedChapterId("");
      setCountInput("");
      setQuestionCountInput("");
      setScopeError(null);
      run({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isValidFeature, sessionId, feature]);

  function handleGenerate() {
    const body = buildRequestBody();
    if (body === null) return;
    run(body);
  }

  async function handleExport(format: ExportFormat) {
    if (!sessionId || !featureMeta || !data) return;
    setExportingFormat(format);
    setExportError(null);
    try {
      const { blob, filename } = await exportResult(
        sessionId,
        format,
        featureMeta.id as AIFeature,
        data
      );
      const derivedName = buildExportFilename(sessionId, featureMeta.label.toLowerCase(), format);
      downloadBlob(blob, derivedName ?? filename ?? `${featureMeta.id}.${format}`);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setExportError(friendlyErrorMessage(err.code as ApiErrorCode, err.message));
      } else {
        setExportError(friendlyErrorMessage(undefined, "Export failed. Please try again."));
      }
    } finally {
      setExportingFormat(null);
    }
  }

  if (!sessionId || !featureMeta) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 py-8 sm:p-8">
        <h1 className="text-2xl font-semibold text-[var(--color-ink)]">Unknown AI tool</h1>
        <Link to="/" className="font-medium text-[var(--color-accent)] hover:underline">
          Back to home
        </Link>
      </main>
    );
  }

  const Renderer = AI_RESULT_RENDERERS[featureMeta.id as AIFeature];
  const supportsCount = featureMeta.id === "flashcards";
  const supportsQuestionCount = featureMeta.id === "practice-center";
  const scopeLabel = selectedChapterId
    ? chapters.find((c) => c.id === selectedChapterId)?.title ?? "Selected chapter"
    : "Entire document";

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:p-8">
      <div className="mb-4">
        <Link
          to={`/workspace/${sessionId}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-accent)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to workspace
        </Link>
      </div>

      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-[var(--color-ink)]">{featureMeta.label}</h1>
      </div>

      {chapters.length > 0 && (
        <div className="mb-6 flex flex-wrap items-end gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm">
          <div className="flex flex-col gap-1">
            <label htmlFor="scope-select" className="text-sm font-medium text-[var(--color-ink)]">
              Scope
            </label>
            <select
              id="scope-select"
              value={selectedChapterId}
              onChange={(e) => setSelectedChapterId(e.target.value)}
              disabled={loading}
              className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1.5 text-sm"
            >
              <option value="">Entire document</option>
              {chapters.map((chapter) => (
                <option key={chapter.id} value={chapter.id}>
                  {chapter.title}
                </option>
              ))}
            </select>
          </div>

          {supportsCount && (
            <div className="flex flex-col gap-1">
              <label htmlFor="count-input" className="text-sm font-medium text-[var(--color-ink)]">
                Number of flashcards
              </label>
              <input
                id="count-input"
                type="number"
                min={MIN_COUNT}
                max={MAX_COUNT}
                placeholder="Default"
                value={countInput}
                onChange={(e) => setCountInput(e.target.value)}
                disabled={loading}
                className="w-28 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1.5 text-sm"
              />
            </div>
          )}

          {supportsQuestionCount && (
            <div className="flex flex-col gap-1">
              <label htmlFor="question-count-input" className="text-sm font-medium text-[var(--color-ink)]">
                Number of questions
              </label>
              <input
                id="question-count-input"
                type="number"
                min={MIN_COUNT}
                max={MAX_COUNT}
                placeholder="Default"
                value={questionCountInput}
                onChange={(e) => setQuestionCountInput(e.target.value)}
                disabled={loading}
                className="w-28 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1.5 text-sm"
              />
            </div>
          )}

          <button
            type="button"
            onClick={handleGenerate}
            disabled={loading}
            className="rounded-md bg-[var(--color-accent)] px-3 py-1.5 text-sm font-medium text-[var(--color-accent-ink)] shadow-sm disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2"
          >
            {loading ? "Generating..." : "Generate"}
          </button>

          <p className="w-full text-xs text-[var(--color-muted)]">
            Generating from: <span className="font-medium">{scopeLabel}</span>
          </p>
        </div>
      )}

      {scopeError && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {scopeError}
        </div>
      )}

      {loading && (
        <p role="status" aria-live="polite" className="text-[var(--color-muted)]">
          Loading...
        </p>
      )}

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {exportError && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {exportError}
        </div>
      )}

     {!loading && !error && data && <Renderer result={data} />}

      {data && !loading && !error && (
        <div className="mt-8 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleExport("pdf")}
            disabled={exportingFormat !== null}
            className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm font-medium text-[var(--color-ink)] shadow-sm disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2"
          >
            {exportingFormat === "pdf" ? "Exporting..." : "Download PDF"}
          </button>
          <button
            type="button"
            onClick={() => handleExport("docx")}
            disabled={exportingFormat !== null}
            className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm font-medium text-[var(--color-ink)] shadow-sm disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2"
          >
            {exportingFormat === "docx" ? "Exporting..." : "Download DOCX"}
          </button>
        </div>
      )}
    </main>
  );
}