import { z } from "zod";
import type { FeatureDefinition, FeatureContext, FeatureParams } from "../types.js";
import { AIResponseValidationError } from "../types.js";
import { safeParseJson } from "../json-utils.js";
import { contextText } from "../context-text.js";
const QuickSummaryResponseSchema = z.object({
  summary: z.string().min(1),
  bulletPoints: z.array(z.string()).min(1),
});
export type QuickSummaryResult = z.infer<typeof QuickSummaryResponseSchema>;
function buildPrompt(context: FeatureContext, _params: FeatureParams): string {
  const title = context.chapter?.title ?? "the provided material";
  return [
    `You are an academic study assistant creating an exam-revision summary of "${title}" for a senior secondary/undergraduate student.`,
    `Base the summary strictly on the MATERIAL below. Do not invent facts, examples, terminology, experimental results, calculations, or conclusions not supported by the material. General background knowledge may only be used to clarify a term already present in the material, and must never contradict or replace the material's content.`,
    `Do not merely describe what the document is about (for example, do not write "This document discusses enzymes, respiration and membrane transport"). Extract and explain the actual concepts, mechanisms, relationships, experimental findings, and numerical results present in the material.`,
    `Prioritize definitions, mechanisms, processes, cause and effect, comparisons, experimental findings, calculations, equations, numerical results, tables/data, and exam-relevant concepts over generic filler statements.`,
    `If the MATERIAL is divided into sections marked with "## Chapter: <title> (p.X-Y)" headers, produce exactly ONE bulletPoint per chapter/unit - never combine two or more chapters into a single bulletPoint, and never split one chapter's content across multiple bulletPoints. Each such bulletPoint must begin with that chapter's exact title text from the header (preserving whatever label and numbering the source document itself uses - Unit, Chapter, Module, Lesson, Section, Topic, etc. - exactly as written, do not invent or renumber), followed by " - " and a concise 1-2 sentence description of what that chapter/unit actually covers. Keep the chapters in their original source order. Do not invent numbering or section labels that are not present in the MATERIAL's own headers. Maintain this same one-bullet-per-chapter pattern consistently even for documents with many chapters, so a student can quickly scan and locate any specific unit.`,
    `If the MATERIAL has no chapter/unit headers, write bulletPoints as a set of clear, distinct key-concept points instead (still one concept per bulletPoint, not a wall of text).`,
    `Preserve specific terminology and names from the material; do not replace them with vague wording such as "biological processes" or "important mechanisms" unless the material itself is genuinely that general. If the material does not support a detail, omit it rather than inventing it.`,
    `The "summary" field should be a brief overview (a few sentences), while "bulletPoints" carries the structured, scannable breakdown described above. The summary should be useful for revision even if the student never reopens the original document.`,
    `Respond ONLY with strict JSON, no markdown fences, no commentary before or after the JSON, matching this shape:`,
    `{"summary": string, "bulletPoints": string[]}`,
    ``,
    `MATERIAL:`,
    contextText(context),
  ].join("\n");
}
function parseResponse(raw: string): QuickSummaryResult {
  const parsed = QuickSummaryResponseSchema.safeParse(safeParseJson(raw));
  if (!parsed.success) {
    throw new AIResponseValidationError("quick-summary", parsed.error.message);
  }
  return parsed.data;
}
export const quickSummaryFeature: FeatureDefinition<QuickSummaryResult> = {
  id: "quick-summary",
  buildPrompt,
  responseSchema: QuickSummaryResponseSchema,
  parseResponse,
};