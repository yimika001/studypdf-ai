import { useEffect, useRef, useState } from "react";
import type { DragEvent, ChangeEvent } from "react";
import { useSession } from "../../hooks/useSession";

const MAX_SIZE_BYTES = 25 * 1024 * 1024;

const FEATURES = [
  {
    name: "Quick Summary",
    description: "Get the main ideas from your document quickly.",
  },
  {
    name: "Explain Simply",
    description: "Make difficult topics easier to understand.",
  },
  {
    name: "Key Terms",
    description: "Find important terms and understand what they mean.",
  },
  {
    name: "Study Cards",
    description: "Review important concepts with interactive question and answer cards.",
  },
  {
    name: "Practice Questions",
    description: "Test yourself with questions based on your material.",
  },
];

const HOW_IT_WORKS = [
  {
    icon: "upload",
    title: "Upload your PDF",
    description: "Drop in your lecture notes or course material.",
  },
  {
    icon: "process",
    title: "Let StudyPDF understand it",
    description: "We read through your document and pull out what matters.",
  },
  {
    icon: "study",
    title: "Study with confidence",
    description: "Use summaries, explanations, terms, cards, and questions built from your own material.",
  },
];

const REASSURANCES = [
  "No account required",
  "Works directly with your PDF",
  "Download your study materials",
];

function StepIcon({ kind }: { kind: string }) {
  if (kind === "upload") {
    return (
      <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 16V4m0 0L7 9m5-5l5 5M5 16v2a2 2 0 002 2h10a2 2 0 002-2v-2" />
      </svg>
    );
  }
  if (kind === "process") {
    return (
      <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v2m0 14v2m9-9h-2M5 12H3m14.95-6.36l-1.41 1.41M6.46 17.54l-1.41 1.41m0-13.9l1.41 1.41M17.54 17.54l1.41 1.41M12 8a4 4 0 100 8 4 4 0 000-8z" />
      </svg>
    );
  }
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" />
    </svg>
  );
}

function HamburgerIcon({ open }: { open: boolean }) {
  if (open) {
    return (
      <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
      </svg>
    );
  }
  return (
    <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5M3.75 17.25h16.5" />
    </svg>
  );
}

export default function LandingPage() {
  const { uploadFile, isUploading, error } = useSession();
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const featuresRef = useRef<HTMLElement>(null);
  const howItWorksRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!isMenuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isMenuOpen]);

  useEffect(() => {
    if (!isMenuOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setIsMenuOpen(false);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMenuOpen]);

  function validateAndUpload(file: File) {
    setLocalError(null);
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setLocalError("Please upload a PDF file.");
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      setLocalError("That file is too large. Please upload a PDF under 25MB.");
      return;
    }
    void uploadFile(file);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    if (isUploading) return;
    const file = e.dataTransfer.files?.[0];
    if (file) validateAndUpload(file);
  }

  function handleDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    if (isUploading) return;
    setIsDragging(true);
  }

  function handleDragLeave() {
    setIsDragging(false);
  }

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) validateAndUpload(file);
  }

  function handleClick() {
    if (isUploading) return;
    inputRef.current?.click();
  }

  function scrollToFeatures(e: React.MouseEvent<HTMLAnchorElement>) {
    e.preventDefault();
    setIsMenuOpen(false);
    featuresRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

 function scrollToHowItWorks(e: React.MouseEvent<HTMLAnchorElement>) {
    e.preventDefault();
    setIsMenuOpen(false);
    howItWorksRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function handleMobileUploadClick() {
    setIsMenuOpen(false);
    handleClick();
  }

  const displayError = localError ?? error;

  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-bg)]">
      <nav
        aria-label="Main"
        className="sticky top-0 z-20 border-b border-[var(--color-border)] bg-[var(--color-bg)]/90 backdrop-blur"
      >
        <div className="grid grid-cols-2 items-center px-4 py-4 sm:grid-cols-3 sm:px-8">
          <span className="justify-self-start text-lg font-semibold text-[var(--color-ink)]">
            StudyPDF
          </span>

          <div className="hidden justify-self-center sm:flex sm:items-center sm:gap-6">
            <a href="#how-it-works"
              onClick={scrollToHowItWorks}
              className="text-sm font-medium text-[var(--color-muted)] hover:text-[var(--color-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2"
            >
              How it works
            </a>
            <a href="#features"
              onClick={scrollToFeatures}
              className="text-sm font-medium text-[var(--color-muted)] hover:text-[var(--color-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2"
            >
              Features
            </a>
          </div>

          <div className="flex items-center justify-self-end gap-3">
            <button
              type="button"
              onClick={handleClick}
              disabled={isUploading}
              className="hidden items-center justify-center rounded-lg bg-[var(--color-accent)] px-4 py-2 text-sm font-medium text-[var(--color-accent-ink)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2 sm:inline-flex"
            >
              Upload PDF
            </button>
            <button
              type="button"
              onClick={() => setIsMenuOpen((v) => !v)}
              aria-label={isMenuOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={isMenuOpen}
              className="inline-flex items-center justify-center rounded-lg p-2 text-[var(--color-ink)] hover:bg-[var(--color-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2 sm:hidden"
            >
              <HamburgerIcon open={isMenuOpen} />
            </button>
          </div>
        </div>
      </nav>

      {isMenuOpen && (
        <div className="fixed inset-0 z-30 sm:hidden">
          <div
            data-testid="nav-backdrop"
            aria-hidden="true"
            className="absolute inset-0 bg-[var(--color-ink)]/30 backdrop-blur-sm"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            className="absolute inset-x-4 top-20 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 shadow-lg"
          >
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => setIsMenuOpen(false)}
                aria-label="Dismiss navigation menu"
                className="inline-flex items-center justify-center rounded-lg p-2 text-[var(--color-ink)] hover:bg-[var(--color-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2"
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <nav className="flex flex-col gap-1" aria-label="Mobile">
<a href="#how-it-works"
                onClick={scrollToHowItWorks}
                className="rounded-lg px-3 py-3 text-center text-base font-medium text-[var(--color-ink)] hover:bg-[var(--color-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2"
              >
                How it works
              </a>
              <a href="#features"
                onClick={scrollToFeatures}
                className="rounded-lg px-3 py-3 text-center text-base font-medium text-[var(--color-ink)] hover:bg-[var(--color-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2"
              >
                Features
              </a>
              <button
                type="button"
                onClick={handleMobileUploadClick}
                disabled={isUploading}
                className="mt-1 rounded-lg bg-[var(--color-accent)] px-3 py-3 text-base font-medium text-[var(--color-accent-ink)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2"
              >
                Upload PDF
              </button>
            </nav>
          </div>
        </div>
      )}

      <main className="flex flex-1 flex-col items-center gap-20 px-4 py-12 sm:px-8">
        <section className="flex flex-col items-center gap-6 text-center">
          <p className="text-sm font-medium uppercase tracking-wide text-[var(--color-accent)]">
            Study smarter
          </p>
          <h1 className="max-w-2xl text-3xl font-semibold text-[var(--color-ink)] sm:text-4xl">
            Turn your lecture notes into a study guide in seconds.
          </h1>
          <p className="max-w-xl text-[var(--color-muted)]">
            Upload a PDF and get summaries, explanations, key terms, study cards, and practice
            questions built directly from your material.
          </p>

          <div
            role="button"
            tabIndex={isUploading ? -1 : 0}
            aria-label="Upload a PDF"
            aria-disabled={isUploading}
            onClick={handleClick}
            onKeyDown={(e) => {
              if (isUploading) return;
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            className={`mt-4 flex w-full max-w-lg flex-col items-center gap-3 rounded-xl border-2 border-dashed p-8 text-center shadow-sm transition-colors sm:p-12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2 ${
              isUploading
                ? "cursor-not-allowed border-[var(--color-border)] bg-[var(--color-surface)] opacity-70"
                : isDragging
                ? "cursor-pointer border-[var(--color-accent)] bg-[var(--color-surface)]"
                : "cursor-pointer border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-accent)]"
            }`}
          >
            <p className="sr-only" role="status" aria-live="polite">
              {isUploading ? "Uploading your document, please wait." : ""}
            </p>
            {isUploading ? (
              <svg className="h-8 w-8 animate-spin text-[var(--color-accent)]" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
              </svg>
            ) : (
              <svg className="h-8 w-8 text-[var(--color-muted)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 16V4m0 0L7 9m5-5l5 5M5 16v2a2 2 0 002 2h10a2 2 0 002-2v-2" />
              </svg>
            )}
            <p className="font-medium text-[var(--color-ink)]">
              {isUploading ? "Uploading..." : "Drag & drop your PDF here"}
            </p>
            <p className="text-sm text-[var(--color-muted)]">
              {isUploading ? "This will only take a moment." : "or click to browse"}
            </p>
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              data-testid="pdf-upload-input"
              onChange={handleChange}
              disabled={isUploading}
            />
          </div>

          {displayError && (
            <div
              role="alert"
              className="w-full max-w-lg rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              {displayError}
            </div>
          )}
        </section>

        <section
          id="features"
          ref={featuresRef}
          className="flex w-full max-w-5xl scroll-mt-20 flex-col items-center gap-3 text-center"
        >
          <h2 className="text-2xl font-semibold text-[var(--color-ink)]">What you'll get</h2>
          <p className="max-w-xl text-[var(--color-muted)]">
            Turn your PDF into practical study material that helps you understand, remember, and
            prepare.
          </p>
          <div className="mt-6 grid w-full grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {FEATURES.map((feature) => (
              <div
                key={feature.name}
                className="flex flex-col gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 text-left shadow-sm"
              >
                <h3 className="text-sm font-semibold text-[var(--color-ink)]">{feature.name}</h3>
                <p className="text-sm text-[var(--color-muted)]">{feature.description}</p>
              </div>
            ))}
          </div>
        </section>

        <section
          id="how-it-works"
          ref={howItWorksRef}
          className="flex w-full max-w-4xl scroll-mt-20 flex-col items-center gap-3 text-center"
        >
          <h2 className="text-2xl font-semibold text-[var(--color-ink)]">How it works</h2>
          <div className="mt-6 grid w-full grid-cols-1 gap-4 sm:grid-cols-3">
            {HOW_IT_WORKS.map((item) => (
              <div
                key={item.title}
                className="flex flex-col items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 text-center shadow-sm"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--color-accent)]/10 text-[var(--color-accent)]">
                  <StepIcon kind={item.icon} />
                </span>
                <h3 className="text-sm font-semibold text-[var(--color-ink)]">{item.title}</h3>
                <p className="text-sm text-[var(--color-muted)]">{item.description}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="flex flex-col items-center gap-3 text-sm text-[var(--color-muted)] sm:flex-row sm:gap-8">
          {REASSURANCES.map((item) => (
            <span key={item} className="flex items-center gap-2">
              <svg className="h-4 w-4 text-[var(--color-accent)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
              {item}
            </span>
          ))}
        </section>
      </main>

    </div>
  );
}