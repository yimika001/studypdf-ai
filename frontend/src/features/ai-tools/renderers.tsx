import { useEffect, useRef, useState, type ReactElement } from "react";
import type {
  QuickSummaryResult,
  ExplainSimplyResult,
  GlossaryBuilderResult,
  FlashcardsResult,
  Flashcard,
  PracticeCenterResult,
  PracticeQuestion,
  AIFeature,
} from "../../types/ai";

function EmptyState({ message }: { message: string }) {
  return <p className="text-sm italic text-[var(--color-muted)]">{message}</p>;
}

const CARD = "rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-sm";
const REVEAL_BUTTON =
  "mt-2 text-sm font-medium text-[var(--color-accent)] hover:underline";
const REVEALED_FOCUS =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2 rounded";

export function QuickSummaryRenderer({ result }: { result: QuickSummaryResult }) {
  const hasSummary = Boolean(result.summary && result.summary.trim().length > 0);
  const hasPoints = result.bulletPoints && result.bulletPoints.length > 0;

  if (!hasSummary && !hasPoints) {
    return <EmptyState message="No summary available yet." />;
  }

  return (
    <div className={`${CARD} space-y-4`}>
      {hasSummary && (
        <p className="text-base leading-relaxed text-[var(--color-ink)]">{result.summary}</p>
      )}
      {hasPoints && (
        <ul className="list-disc space-y-1 pl-5 text-[var(--color-ink)]">
          {result.bulletPoints.map((point, i) => (
            <li key={i}>{point}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function splitExplainSimplySections(text: string): { title: string | null; content: string }[] {
  const lines = text.split("\n");
  const rawSections: { title: string | null; content: string[] }[] = [];
  let current: { title: string | null; content: string[] } = { title: null, content: [] };
  for (const line of lines) {
    const headingMatch = line.match(/^#{1,6}\s+(.*)/);
    if (headingMatch) {
      if (current.title !== null || current.content.some((l) => l.trim().length > 0)) {
        rawSections.push(current);
      }
      current = { title: headingMatch[1].trim(), content: [] };
    } else {
      current.content.push(line);
    }
  }
  rawSections.push(current);
  return rawSections
    .map((s) => ({ title: s.title, content: s.content.join("\n").trim() }))
    .filter((s) => s.title !== null || s.content.length > 0);
}

export function ExplainSimplyRenderer({ result }: { result: ExplainSimplyResult }) {
  const hasExplanation = Boolean(result.explanation && result.explanation.trim().length > 0);
  const hasTakeaways = result.keyTakeaways && result.keyTakeaways.length > 0;

  if (!hasExplanation && !hasTakeaways) {
    return <EmptyState message="No explanation available yet." />;
  }

  const sections = hasExplanation ? splitExplainSimplySections(result.explanation) : [];
  const hasHeadings = sections.some((s) => s.title !== null);

  return (
    <div className={`${CARD} space-y-4`}>
      {hasExplanation && !hasHeadings && (
        <p className="text-base leading-relaxed text-[var(--color-ink)]">{result.explanation}</p>
      )}
      {hasExplanation && hasHeadings && (
        <div className="space-y-4">
          {sections.map((s, i) =>
            s.title ? (
              <div key={i}>
                <p className="text-base leading-relaxed text-[var(--color-ink)]">
                  {"\u2022 "}
                  <span className="font-semibold">{s.title}</span>
                </p>
                {s.content && (
                  <p className="mt-1 pl-4 text-base leading-relaxed text-[var(--color-ink)]">{s.content}</p>
                )}
              </div>
            ) : (
              s.content && (
                <p key={i} className="text-base leading-relaxed text-[var(--color-ink)]">
                  {s.content}
                </p>
              )
            )
          )}
        </div>
      )}
      {hasTakeaways && (
        <div>
          <h3 className="mb-2 font-semibold text-[var(--color-ink)]">Key Takeaways</h3>
          <ul className="list-disc space-y-1 pl-5 text-[var(--color-ink)]">
            {result.keyTakeaways.map((point, i) => (
              <li key={i}>{point}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function GlossaryBuilderRenderer({ result }: { result: GlossaryBuilderResult }) {
  if (!result.terms || result.terms.length === 0) {
    return <EmptyState message="No glossary terms found." />;
  }

  return (
    <dl className={`${CARD} space-y-3`}>
      {result.terms.map((t, i) => (
        <div
          key={i}
          className={i < result.terms.length - 1 ? "border-b border-[var(--color-border)] pb-3" : ""}
        >
          <dt className="font-semibold text-[var(--color-ink)]">{t.term}</dt>
          <dd className="text-sm text-[var(--color-muted)]">{t.definition}</dd>
        </div>
      ))}
    </dl>
  );
}

function FlashcardItem({ card }: { card: Flashcard }) {
  const [revealed, setRevealed] = useState(false);
  const answerRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (revealed) {
      answerRef.current?.focus();
    }
  }, [revealed]);

  return (
    <div className={CARD}>
      <p className="font-semibold text-[var(--color-ink)]">{card.question}</p>
      {revealed ? (
        <p ref={answerRef} tabIndex={-1} className={`mt-2 text-sm text-[var(--color-muted)] ${REVEALED_FOCUS}`}>
          {card.answer}
        </p>
      ) : (
        <button
          type="button"
          onClick={() => setRevealed(true)}
          aria-expanded={revealed}
          className={REVEAL_BUTTON}
        >
          Show answer
        </button>
      )}
    </div>
  );
}

export function FlashcardsRenderer({ result }: { result: FlashcardsResult }) {
  if (!result.flashcards || result.flashcards.length === 0) {
    return <EmptyState message="No flashcards generated." />;
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {result.flashcards.map((card, i) => (
        <FlashcardItem key={i} card={card} />
      ))}
    </div>
  );
}

function PracticeQuestionItem({
  question,
  index,
}: {
  question: PracticeQuestion;
  index: number;
}) {
  const [revealed, setRevealed] = useState(false);
  const answerRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (revealed) {
      answerRef.current?.focus();
    }
  }, [revealed]);

  return (
    <li className={CARD}>
     <p className="font-semibold text-[var(--color-ink)]">
        {index + 1}. {question.question}
      </p>
      {question.chapterTitle && (
        <p className="mt-1 text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">
          {question.chapterTitle}
        </p>
      )}
      {question.options && question.options.length > 0 && (
        <ul className="mt-2 list-disc pl-5 text-sm text-[var(--color-ink)]">
          {question.options.map((opt, j) => (
            <li key={j}>{opt}</li>
          ))}
        </ul>
      )}
      {revealed ? (
        <>
          <p ref={answerRef} tabIndex={-1} className={`mt-2 text-sm text-green-700 ${REVEALED_FOCUS}`}>
            Answer: {question.answer}
          </p>
          {question.explanation && (
            <p className="mt-1 text-sm text-[var(--color-muted)]">{question.explanation}</p>
          )}
        </>
      ) : (
        <button
          type="button"
          onClick={() => setRevealed(true)}
          aria-expanded={revealed}
          className={REVEAL_BUTTON}
        >
          Show answer
        </button>
      )}
    </li>
  );
}

export function PracticeCenterRenderer({ result }: { result: PracticeCenterResult }) {
  if (!result.questions || result.questions.length === 0) {
    return <EmptyState message="No practice questions generated." />;
  }

  return (
    <ol className="space-y-4">
      {result.questions.map((q, i) => (
        <PracticeQuestionItem key={i} question={q} index={i} />
      ))}
    </ol>
  );
}

type RendererMap = {
  [K in AIFeature]: (props: { result: any }) => ReactElement;
};

export const AI_RESULT_RENDERERS: RendererMap = {
  "quick-summary": QuickSummaryRenderer,
  "explain-simply": ExplainSimplyRenderer,
  "glossary-builder": GlossaryBuilderRenderer,
  "flashcards": FlashcardsRenderer,
  "practice-center": PracticeCenterRenderer,
};
