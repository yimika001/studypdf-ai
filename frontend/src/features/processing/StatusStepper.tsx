import type { SessionStatus } from "../../types/api";

const STEPS: { status: SessionStatus; label: string }[] = [
  { status: "created", label: "Uploaded" },
  { status: "processing", label: "Processing" },
  { status: "extracting", label: "Extracting" },
  { status: "ocr", label: "OCR" },
  { status: "detecting-structure", label: "Detecting structure" },
  { status: "assembling", label: "Assembling" },
  { status: "ready", label: "Ready" },
];

export function StatusStepper({ status }: { status: SessionStatus }) {
  const currentIndex = STEPS.findIndex((s) => s.status === status);
  const currentLabel = STEPS[currentIndex]?.label ?? STEPS[0].label;

  return (
    <div className="w-full max-w-lg rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-sm">
      <p className="sr-only" role="status" aria-live="polite">
        {`Current step: ${currentLabel}`}
      </p>
      <ol className="flex flex-col">
        {STEPS.map((step, i) => {
          const isDone = currentIndex >= 0 && i < currentIndex;
          const isCurrent = i === currentIndex;
          const isLast = i === STEPS.length - 1;
          return (
            <li key={step.status} className="flex gap-3">
              <div className="flex flex-col items-center">
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] ${
                    isDone
                      ? "bg-[var(--color-accent)] text-[var(--color-accent-ink)]"
                      : isCurrent
                        ? "bg-[var(--color-accent)] text-[var(--color-accent-ink)] animate-pulse"
                        : "bg-[var(--color-border)]"
                  }`}
                >
                  {isDone ? "✓" : ""}
                </span>
                {!isLast && (
                  <span
                    className={`w-px flex-1 ${
                      isDone ? "bg-[var(--color-accent)]" : "bg-[var(--color-border)]"
                    }`}
                    style={{ minHeight: "1.25rem" }}
                  />
                )}
              </div>
              <span
                className={`pb-4 ${
                  isCurrent
                    ? "font-medium text-[var(--color-ink)]"
                    : isDone
                      ? "text-[var(--color-ink)]"
                      : "text-[var(--color-muted)]"
                }`}
              >
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}