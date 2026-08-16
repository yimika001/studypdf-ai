import { useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { usePollStatus } from "../../hooks/usePollStatus";
import { POLL_INTERVAL_MS } from "../../lib/constants";
import { StatusStepper } from "./StatusStepper";

function BackLink() {
  return (
    <Link
      to="/"
      aria-label="Back to home page"
      className="inline-flex items-center gap-1.5 rounded-lg px-2 py-2 text-sm font-medium text-[var(--color-muted)] transition-colors hover:text-[var(--color-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2"
    >
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
      </svg>
      Back
    </Link>
  );
}

export default function ProcessingPage() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const { session, error } = usePollStatus(sessionId, POLL_INTERVAL_MS);

  useEffect(() => {
    if (session?.status === "ready") {
      navigate(`/workspace/${sessionId}`, { replace: true });
    }
  }, [session?.status, sessionId, navigate]);

  const isTerminalError = session?.status === "failed" || session?.status === "expired";

  if (error || isTerminalError) {
    const message =
      error ??
      (session?.status === "expired"
        ? "This session has expired."
        : session?.error ?? "Something went wrong while processing your document.");

    return (
      <div className="flex min-h-screen flex-col">
        <div className="px-4 pt-4 sm:px-8 sm:pt-6">
          <BackLink />
        </div>
        <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 pb-8 text-center sm:pb-8">
          <div role="alert" className="max-w-md rounded-xl border border-red-200 bg-red-50 p-4">
            <p className="text-sm text-red-700">{message}</p>
          </div>
          <Link
            to="/"
            className="rounded-xl bg-[var(--color-accent)] px-4 py-2 font-medium text-[var(--color-accent-ink)] shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2"
          >
            Try again
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <div className="px-4 pt-4 sm:px-8 sm:pt-6">
        <BackLink />
      </div>
      <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 pb-8 sm:px-8 sm:pb-8">
        <div className="text-center">
          <h1 className="text-2xl font-semibold text-[var(--color-ink)]">Processing your document</h1>
          <p className="mt-2 text-[var(--color-muted)]">
            This usually takes a minute or two. Feel free to leave this open.
          </p>
        </div>
        <StatusStepper status={session?.status ?? "created"} />
      </main>
    </div>
  );
}