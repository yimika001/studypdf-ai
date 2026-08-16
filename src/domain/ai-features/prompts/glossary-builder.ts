import { z } from "zod";
import type { FeatureDefinition, FeatureContext, FeatureParams } from "../types.js";
import { AIResponseValidationError } from "../types.js";
import { safeParseJson } from "../json-utils.js";
import { contextText } from "../context-text.js";
import { logger } from "../../../config/logger.js";
const GlossaryBuilderResponseSchema = z.object({
  terms: z
    .array(
      z.object({
        term: z.string().min(1),
        definition: z.string().min(1),
      }),
    )
    .min(1),
});
export type GlossaryBuilderResult = z.infer<typeof GlossaryBuilderResponseSchema>;
function buildPrompt(context: FeatureContext, _params: FeatureParams): string {
  const title = context.chapter?.title ?? "the provided material";
  return [
    `You are an academic study assistant building a glossary of key terms from "${title}" for a senior secondary/undergraduate student preparing for an exam.`,
    `Select important terms that are actually discussed in the MATERIAL. Do not include a term just because it is a common biology term in general - it must genuinely appear and be explained, defined, or used meaningfully in the MATERIAL.`,
    `Prioritize terms a student is likely to be examined on: explicitly defined terms, repeatedly used terms, and terms central to the topics covered. Select at most 35 terms. For a large document, cover important concepts broadly across the whole document rather than stopping after the first few pages or chapters. Avoid duplicate or near-duplicate terms.`,
    `For every term: (1) define what the term actually means, (2) explain its specific biological role, process, or significance if the MATERIAL provides that information, (3) use simple, student-friendly language, (4) keep each definition to 1-2 sentences, (5) use precise biological terminology.`,
    `Do not define a term using generic phrases such as "structure and function are closely linked", "requires attention to mechanisms, evidence, and conditions", "requires consideration of limiting factors", "requires connecting evidence to conclusions", or "studied through experimental conditions" - unless that exact phrase is genuinely and specifically part of the definition of that term. Never use the document's general study instructions or methodological guidance as the definition of a biological term. Vary sentence structure between definitions rather than forcing every one into the same template, and avoid repeating the same wording across different definitions.`,
    `Do not add biological facts that are not supported by the uploaded document. If the MATERIAL only mentions a term without enough information to properly define it, give a short definition based only on the available text rather than inventing additional details - do not invent a definition from the term name alone.`,
    `A definition must answer "what would a student say if a lecturer asked: what is X?" -- it must state what the term actually IS or MEANS in biology, never a description of how the document studies, approaches, or discusses it. Example -- BAD: "Glycolysis: A stage of respiration where structure and function are closely linked." GOOD: "Glycolysis: The first stage of cellular respiration, in which glucose is broken down into pyruvate, producing a small amount of ATP and reduced electron carriers."`,
    `Preserve the meaning and terminology used in the MATERIAL - do not silently replace the document's own explanation with outside knowledge. If a term appears within a specific chapter or section, use that section's context to define it accurately.`,
    `Before returning the terms, check every definition against all of the following: Does this actually explain what the term means? Could a student learn something useful about the term from this definition? Is the definition specific to the biological concept? Is it supported by the uploaded document? Does it avoid generic filler? If a definition fails any of these checks, rewrite it before finalizing.`,
    `Respond ONLY with strict JSON, no markdown fences, no commentary before or after the JSON, matching this shape:`,
    `{"terms": [{"term": string, "definition": string}]}`,
    ``,
    `MATERIAL:`,
    contextText(context),
  ].join("\n");
}
function parseResponse(raw: string): GlossaryBuilderResult {
  const jsonValue = safeParseJson(raw);
  const parsed = GlossaryBuilderResponseSchema.safeParse(jsonValue);
  if (!parsed.success) {
    logger.error(
      {
        stage: "ai-schema-validation",
        meta: {
          feature: "glossary-builder",
          receivedType: Array.isArray(jsonValue) ? "array" : typeof jsonValue,
          topLevelKeys:
            jsonValue && typeof jsonValue === "object" && !Array.isArray(jsonValue)
              ? Object.keys(jsonValue as Record<string, unknown>)
              : undefined,
          issues: parsed.error.issues.map((i) => ({ path: i.path, code: i.code })),
        },
      },
      "AI response failed schema validation",
    );
    throw new AIResponseValidationError("glossary-builder", parsed.error.message);
  }
  return parsed.data;
}
export const glossaryBuilderFeature: FeatureDefinition<GlossaryBuilderResult> = {
  id: "glossary-builder",
  buildPrompt,
  responseSchema: GlossaryBuilderResponseSchema,
  parseResponse,
};