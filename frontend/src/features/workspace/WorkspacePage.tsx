import { Link, useNavigate, useParams } from "react-router-dom";
import { useWorkspaceSession } from "../../hooks/useWorkspaceSession";
import { AI_FEATURES } from "../../lib/constants";

const FEATURE_ICON_PATHS: Record<string, string> = {
  "quick-summary": "M4 6h16M4 12h10M4 18h7",
  "explain-simply": "M12 18v-1m0-13a6 6 0 00-3.6 10.8c.4.3.6.8.6 1.3V17h6v-1.9c0-.5.2-1 .6-1.3A6 6 0 0012 4z",
  "glossary-builder": "M4 19.5A2.5 2.5 0 016.5 17H20M4 19.5A2.5 2.5 0 006.5 22H20V4H6.5A2.5 2.5 0 004 6.5v13z",
  flashcards: "M4 7a2 2 0 012-2h8l4 4v10a2 2 0 01-2 2H6a2 2 0 01-2-2V7z",
  "practice-center": "M9 12l2 2 4-4m5-3a9 9 0 11-18 0 9 9 0 0118 0z",
};
const DEFAULT_ICON_PATH = "M13 10V3L4 14h7v7l9-11h-7z";

function BackLink() {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => navigate(-1)}
      aria-label="Go back"
      className="inline-flex items-center gap-1.5 rounded-lg px-2 py-2 text-sm font-medium text-[var(--color-muted)] transition-colors hover:text-[var(--color-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2"
    >
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
      </svg>
      Back
    </button>
  );
}

function HomeLink() {
  return (
    <Link
      to="/"
      aria-label="Go to home page"
      className="inline-flex items-center gap-1.5 rounded-lg px-2 py-2 text-sm font-medium text-[var(--color-muted)] transition-colors hover:text-[var(--color-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2"
    >
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 9.75L12 3l9 6.75M4.5 9.75V20.25a.75.75 0 00.75.75H9.75v-6h4.5v6h4.5a.75.75 0 00.75-.75V9.75" />
      </svg>
      Home
    </Link>
  );
}

export default function WorkspacePage() {
  const { sessionId } = useParams();
  const { session, isLoading, error } = useWorkspaceSession(sessionId);

  if (isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4 py-8 sm:p-8">
        <p role="status" aria-live="polite" className="text-[var(--color-muted)]">
          Loading your document...
        </p>
      </main>
    );
  }

  if (error || !session?.knowledgeDocument) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 py-8 text-center sm:p-8">
        <div role="alert" className="max-w-md rounded-xl border border-red-200 bg-red-50 p-4">
          <p className="text-sm text-red-700">{error ?? "We could not find this document."}</p>
        </div>
        <Link
          to="/"
          className="rounded-xl bg-[var(--color-accent)] px-4 py-2 font-medium text-[var(--color-accent-ink)] shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2"
        >
          Upload another PDF
        </Link>
      </main>
    );
  }

  const { metadata, chapters } = session.knowledgeDocument;
  const storedFilename = sessionId ? sessionStorage.getItem(`studypdf:filename:${sessionId}`) : null;
  const documentTitle = storedFilename ?? metadata.title ?? "Your document";

  return (
    <div className="flex min-h-screen flex-col">
      <div className="flex items-center justify-between px-4 pt-4 sm:px-8 sm:pt-6">
        <BackLink />
        <HomeLink />
      </div>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 pb-8 sm:px-8 sm:pb-8">
      <header className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-sm">
        <h1 className="truncate text-2xl font-semibold text-[var(--color-ink)]" title={documentTitle}>
          {documentTitle}
        </h1>
        <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm text-[var(--color-muted)]">
          {metadata.author && (
            <div>
              <dt className="inline font-medium">Author: </dt>
              <dd className="inline">{metadata.author}</dd>
            </div>
          )}
          <div>
            <dt className="inline font-medium">Pages: </dt>
            <dd className="inline">{metadata.pageCount}</dd>
          </div>
          {metadata.ocrPageCount > 0 && (
            <div>
              <dt className="inline font-medium">OCR pages: </dt>
              <dd className="inline">{metadata.ocrPageCount}</dd>
            </div>
          )}
        </dl>
      </header>

      <section aria-labelledby="ai-tools-heading">
        <h2 id="ai-tools-heading" className="mb-3 text-lg font-semibold text-[var(--color-ink)]">
          Study Tools
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {AI_FEATURES.map((feature) => (
            <Link
              key={feature.id}
              to={`/workspace/${sessionId}/tools/${feature.id}`}
              className="flex items-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 font-medium text-[var(--color-ink)] shadow-sm transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2"
            >
              <svg
                className="h-5 w-5 shrink-0 text-[var(--color-accent)]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d={FEATURE_ICON_PATHS[feature.id] ?? DEFAULT_ICON_PATH}
                />
              </svg>
              {feature.label}
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="chapters-heading">
        <h2 id="chapters-heading" className="mb-3 text-lg font-semibold text-[var(--color-ink)]">
          Chapters
        </h2>
        {chapters.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {chapters.map((chapter) => (
              <li
                key={chapter.id}
                className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm"
              >
                <p className="font-medium text-[var(--color-ink)]">
                  {chapter.title}{" "}
                  <span className="font-normal text-[var(--color-muted)]">
                    (p. {chapter.startPage}-{chapter.endPage})
                  </span>
                </p>
                {chapter.sections.length > 0 && (
                  <ul className="mt-2 flex flex-col gap-1 pl-4">
                    {chapter.sections.map((section) => (
                      <li key={section.id} className="text-sm text-[var(--color-muted)]">
                        {section.title} (p. {section.startPage}-{section.endPage})
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-[var(--color-muted)]">
            No chapter structure was detected in this document. The AI tools above will work on the whole document.
          </p>
        )}
      </section>
      </main>
    </div>
  );
}

