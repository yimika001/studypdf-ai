import type { AIFeatureId } from "../ai-features/types.js";
import type { QuickSummaryResult } from "../ai-features/prompts/quick-summary.js";
import type { ExplainSimplyResult } from "../ai-features/prompts/explain-simply.js";
import type { GlossaryBuilderResult } from "../ai-features/prompts/glossary-builder.js";
import type { FlashcardsResult } from "../ai-features/prompts/flashcards.js";
import type { PracticeCenterResult } from "../ai-features/prompts/practice-center.js";
import type { StudyPack } from "./types.js";

/**
 * One pure mapping function per existing feature. This is the sole seam
 * that translates feature-specific result shapes into the format-agnostic
 * StudyPack — generators never see feature shapes directly.
 */
export function buildStudyPack(featureId: AIFeatureId, result: unknown): StudyPack {
  switch (featureId) {
    case "quick-summary": {
      const r = result as QuickSummaryResult;
      return {
        title: "Quick Summary",
        sections: [
          { heading: "Summary", body: [r.summary] },
          { heading: "Key Points", body: r.bulletPoints },
        ],
      };
    }
    case "explain-simply": {
      const r = result as ExplainSimplyResult;
      return {
        title: "Explain Simply",
        sections: [
          { heading: "Explanation", body: [r.explanation] },
          { heading: "Key Takeaways", body: r.keyTakeaways },
        ],
      };
    }
    case "glossary-builder": {
      const r = result as GlossaryBuilderResult;
      return {
        title: "Glossary",
        sections: r.terms.map((t) => ({ heading: t.term, body: [t.definition] })),
      };
    }
    case "flashcards": {
      const r = result as FlashcardsResult;
      return {
        title: "Flashcards",
        sections: r.flashcards.map((f, i) => ({
          heading: `Card ${i + 1}`,
          body: [`Q: ${f.question}`, `A: ${f.answer}`],
        })),
      };
    }
    case "practice-center": {
      const r = result as PracticeCenterResult;
      return {
        title: "Practice Questions",
        sections: r.questions.map((q, i) => {
          const body = [`Q: ${q.question}`];
          if (q.options?.length) body.push(`Options: ${q.options.join(", ")}`);
          body.push(`A: ${q.answer}`);
          if (q.explanation) body.push(`Explanation: ${q.explanation}`);
          return { heading: `Question ${i + 1}`, body };
        }),
      };
    }
  }
}
