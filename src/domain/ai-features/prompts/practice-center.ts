import { z } from "zod";
import type { FeatureDefinition, FeatureContext, FeatureParams } from "../types.js";
import { AIResponseValidationError } from "../types.js";
import { safeParseJson } from "../json-utils.js";
import { contextText } from "../context-text.js";

const PracticeCenterResponseSchema = z.object({
  questions: z
    .array(
      z.object({
        question: z.string().min(1),
        options: z.array(z.string()).min(2).optional(),
        answer: z.string().min(1),
        explanation: z.string().optional(),
        chapterTitle: z.string().optional(),
      }),
    )
    .min(1),
});

export type PracticeCenterResult = z.infer<typeof PracticeCenterResponseSchema>;

// Defaults to whole-document context (contextText falls back to all pages
// when no chapter is passed) - the "broader controlled context" hook.
function buildPrompt(context: FeatureContext, params: FeatureParams): string {
  const material = contextText(context);
  const chapterMatches = material.match(/## Chapter:/g) ?? [];
  const chapterCount = chapterMatches.length;

  // If the caller requested a specific count (validated 1-200 upstream by the
  // route schema), honor it directly. Otherwise fall back to auto-scaling
  // from the document's own size/structure.
  const requestedCount =
    typeof params.questionCount === "number" && Number.isFinite(params.questionCount)
      ? Math.min(200, Math.max(1, Math.round(params.questionCount)))
      : undefined;
  const questionCount =
    requestedCount ??
    (chapterCount > 0
      ? Math.min(60, Math.max(15, chapterCount * 6))
      : Math.min(40, Math.max(10, Math.round(material.length / 700))));

  return [
    `You are an experienced examiner writing ${questionCount} exam-quality practice questions for a student, based directly on the MATERIAL below. Adapt your approach entirely to the actual subject, discipline, terminology, and structure of the MATERIAL - do not assume any particular field (e.g. biology, law, mathematics, history, engineering, business). Write these like a real instructor's question bank for that specific subject, not a generic AI template.`,
    `Before writing any questions, internally identify the MATERIAL's actual subject/domain, academic level (where inferable), major topics, subtopics, key concepts and terminology, and what kinds of content it actually contains - processes/procedures, formulas/equations, datasets/tables, worked examples, case studies, arguments/theories, source documents, classifications, comparisons, definitions, and practical applications. Let this actual content - not a subject label - determine which question types you use.`,
    `Use a genuine MIX of question formats appropriate to the subject: primarily theory/short-answer questions (define, state, list, name, describe, explain, differentiate, compare, discuss, outline, why, how, calculate, apply), and include multiple-choice questions where they genuinely suit the content - but do not force every question into multiple-choice, and do not make MCQ the default format unless the subject/content clearly calls for it. Only include an "options" array on a question when it is genuinely multiple-choice.`,
    `The MATERIAL below is the sole source for every question. Do not draw content, phrasing, or structure from any summary, simplified explanation, glossary, or flashcard set - only from the full document text provided. Base every question strictly on actual information, concepts, mechanisms, procedures, formulas, examples, arguments, cases, events, or data found in the MATERIAL. Do not fabricate facts, statistics, datasets, formulas, case studies, quotations, or events not supported by the material. Do not fill gaps with unrelated general knowledge.`,
    `Select question types based on what the MATERIAL actually contains - do not force a question type into a document that doesn't support it, and never generate a question type merely to satisfy a quota or to hit a variety target. As a guide: formulas or numerical data -> calculation/application questions; processes or procedures -> sequence/process questions; definitions and terminology -> concept/definition questions; comparisons -> comparison questions; historical events -> chronology, causation, significance, evidence, and interpretation questions where supported; case studies -> scenario/application questions; arguments or theories -> explanation, evaluation, and comparison questions; tables or datasets -> data interpretation questions only when the data is genuinely meaningful, not just because a table exists; source documents -> source-analysis questions. Also draw on recall, explanation/comprehension, application/problem-solving, analysis, and synoptic/cross-section question types wherever the material genuinely supports them. The goal is not the largest number of question types or the largest number of questions - it is the most educationally useful set of questions for THIS specific document.`,
    `Vary DIFFICULTY with a reasonable progression across the set: aim roughly for 25% foundational/recall, 45% intermediate/application-understanding, and 30% advanced analysis/evaluation/integration. Treat this as a guideline, not a rigid quota - adapt to what the material actually supports. Do not make every question extremely difficult, and do not make the whole set simple definitions either.`,
    `Cover the actual topics present in the material broadly, giving greater weight to sections with greater content density rather than treating every section as equally important. Only include a topic if it is actually present in the material. Do not let the question bank be dominated by percentage-change or data-interpretation questions unless the material is genuinely data-heavy - keep calculation and data-interpretation questions as a smaller minority of the total unless the subject warrants otherwise.`,
    `If the MATERIAL contains an experimental dataset, table, set of figures, case facts, or similar concrete data, use the ACTUAL values/facts from the MATERIAL - never invent replacement values. If the MATERIAL contains more than one distinct dataset or case, draw calculation and interpretation questions from across those different sources rather than repeatedly reusing just one. Do not generate a long near-identical sequence of calculation questions on the same dataset - that reads as algorithmically generated. Instead select a small number of representative calculations per dataset and combine them with interpretation, reasoning, and content questions. For any calculation, show the formula, the substituted values, the full working, and the final answer. Every number in a calculation must come from the MATERIAL.`,
    `Build a genuine question bank spanning the ENTIRE document: target the full ${questionCount} questions requested and do not stop early just because the document is long. If the MATERIAL is divided into sections marked with "## Chapter: <title> (p.X-Y)" headers, distribute the ${questionCount} questions broadly and roughly evenly across ALL of those chapters/units - do not front-load questions into the first chapter or first few pages while leaving later chapters thin. Do not invent chapters that are not present. Set each question's "chapterTitle" field to the exact title of the chapter it was drawn from; if that chapter header states a page range in the MATERIAL, fold it into "chapterTitle" exactly as given, e.g. "Unit 3: Enzymes - Temperature (p.15)" - never invent a page number that is not present in the MATERIAL's own chapter headers. If no chapter headers are present, omit "chapterTitle".`,
    `If the MATERIAL contains repeated self-check prompts, numbered challenge sections, or similar recurring exercise blocks (e.g. "Check yourself", "Review Questions", "Challenge 1" through "Challenge 7"), treat each one as source material for at least one separate, distinct question - do not merge several such prompts/challenges into a single question, and do not skip any of them.`,
    `Provide a correct, document-supported answer immediately for every question, and make sure the answer actually and directly answers the question with a proper explanation grounded in the subject matter - never a description of how the document covers the topic. Do not open an answer with phrases like "Based on the core ideas...", "Based on Unit 3...", "The document emphasizes...", or "According to the material..." unless the question specifically asks about the document itself; give the real substantive answer instead.`,
    `Do not force generic template phrases into answers that aren't specifically true of that answer (e.g. vague filler about concepts being "closely linked" or "requiring attention to mechanisms, evidence, and conditions"). Only use such wording when it is genuinely and specifically part of the correct answer to that exact question - otherwise state the actual substantive content (the real principles, steps, rule, or facts).`,
    `Questions must test the SUBJECT CONTENT itself, never the document's own instructional or study language. Do NOT ask about how to approach questions, what to pay attention to, or why certain things are "emphasized" - those test the document's writing, not the subject. Example - BAD: "How should one approach unfamiliar questions in this section?" GOOD: a direct, specific question about the actual concept, rule, process, or fact. Write like a real instructor's question bank for this specific subject.`,
    `When generating a multiple-choice question, provide one clearly correct answer plus plausible distractors that reflect realistic misconceptions where possible; do not make the correct option obviously longer or more detailed than the others; avoid "All of the above" unless genuinely appropriate; avoid ambiguous options; ensure the correct answer is fully supported by the MATERIAL.`,
    `Eliminate near-duplicate questions: before finalizing, check whether any two questions test the same underlying fact or concept via merely reworded phrasing (e.g. two separate questions both just asking for the definition of the same term). Where this happens, keep only one and replace the other with a question on a different concept from the MATERIAL.`,
    `Before finalizing, check internally: does every question test a real concept from the material; does every answer directly and correctly answer its question; are the facts accurate; are the question types genuinely justified by what the material contains rather than forced for variety; is coverage spread across the full document rather than concentrated early on; are any near-duplicate questions removed; are any data/calculation questions based on real material values with correct working; does the question style genuinely match the document's actual subject/discipline; and have repetitive filler phrases been removed? If any check fails, rewrite that item before returning the result.`,
    `Where the schema allows an explanation, keep it concise and grounded in the material. If the material does not support a detail needed to fully answer a question, do not fabricate it - adjust the question to what the material can actually support.`,
    `Respond ONLY with strict JSON, no markdown fences, no commentary before or after the JSON, matching this shape:`,
    `{"questions": [{"question": string, "options"?: string[], "answer": string, "explanation"?: string, "chapterTitle"?: string}]}`,
    ``,
    `MATERIAL:`,
    material,
  ].join("\n");
}

function parseResponse(raw: string): PracticeCenterResult {
  const parsed = PracticeCenterResponseSchema.safeParse(safeParseJson(raw));
  if (!parsed.success) {
    throw new AIResponseValidationError("practice-center", parsed.error.message);
  }
  return parsed.data;
}

export const practiceCenterFeature: FeatureDefinition<PracticeCenterResult> = {
  id: "practice-center",
  buildPrompt,
  responseSchema: PracticeCenterResponseSchema,
  parseResponse,
};