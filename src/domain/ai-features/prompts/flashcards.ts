import { z } from "zod";
import type { FeatureDefinition, FeatureContext, FeatureParams } from "../types.js";
import { AIResponseValidationError } from "../types.js";
import { safeParseJson } from "../json-utils.js";
import { contextText } from "../context-text.js";
const FlashcardsResponseSchema = z.object({
  flashcards: z
    .array(
      z.object({
        question: z.string().min(1),
        answer: z.string().min(1),
      }),
    )
    .min(1),
});
export type FlashcardsResult = z.infer<typeof FlashcardsResponseSchema>;
function buildPrompt(context: FeatureContext, params: FeatureParams): string {
  const title = context.chapter?.title ?? "the provided material";
  const count = typeof params.count === "number" ? params.count : 8;
  return [
    `You are an academic study assistant creating ${count} flashcards (question/answer pairs) from "${title}" for a senior secondary/undergraduate student preparing for an exam.`,
    `Base every flashcard strictly on the MATERIAL below. Do not invent facts, terms, examples, or conclusions not supported by the material.`,
    `Each flashcard must test actual understanding of the material, not generic knowledge of the subject area. Use a mixture of question types where the material supports them: definitions, mechanisms, comparisons, cause and effect, applications, experimental reasoning, calculations, and important facts from tables or data. Avoid repetitive or near-duplicate questions.`,
    `Every question must be answerable directly from the MATERIAL below. If the material does not support a detail, omit it rather than inventing it.`,
    `Test actual subject-matter content -- definitions, facts, processes, functions, mechanisms, comparisons, data, and calculations from the material. Do NOT create flashcards about how the document is structured, how to study it, or generic study methodology (e.g. do not ask "what steps should you follow when studying X"). Before finalizing each flashcard, check internally: "Does this test real biology content from the material, or just the document's own study instructions?" If the latter, replace it.`,
    `Respond ONLY with strict JSON, no markdown fences, no commentary before or after the JSON, matching this shape:`,
    `{"flashcards": [{"question": string, "answer": string}]}`,
    ``,
    `MATERIAL:`,
    contextText(context),
  ].join("\n");
}
function parseResponse(raw: string): FlashcardsResult {
  const parsed = FlashcardsResponseSchema.safeParse(safeParseJson(raw));
  if (!parsed.success) {
    throw new AIResponseValidationError("flashcards", parsed.error.message);
  }
  return parsed.data;
}
export const flashcardsFeature: FeatureDefinition<FlashcardsResult> = {
  id: "flashcards",
  buildPrompt,
  responseSchema: FlashcardsResponseSchema,
  parseResponse,
};