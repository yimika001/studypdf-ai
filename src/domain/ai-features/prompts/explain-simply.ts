import { z } from "zod";
import type { FeatureDefinition, FeatureContext, FeatureParams } from "../types.js";
import { AIResponseValidationError } from "../types.js";
import { safeParseJson } from "../json-utils.js";
import { contextText } from "../context-text.js";
const ExplainSimplyResponseSchema = z.object({
  explanation: z.string().min(1),
  keyTakeaways: z.array(z.string()).min(1),
});
export type ExplainSimplyResult = z.infer<typeof ExplainSimplyResponseSchema>;
function buildPrompt(context: FeatureContext, _params: FeatureParams): string {
  const title = context.chapter?.title ?? "the provided material";
  return [
    `You are teaching a student what "${title}" actually contains, in plain, simple language appropriate to the material's actual subject. Do not assume any particular field (e.g. biology, mathematics, history, law, business, engineering) - adapt entirely to what the MATERIAL actually is.`,
    `The MATERIAL below is the ONLY source of facts. Do not invent information, examples, or conclusions not supported by it. If a topic is mentioned but the material does not explain it enough, say only what the material supports - do not fill gaps with outside/general knowledge.`,
    `GOAL: explain what this specific document is teaching, not how to study or answer exam questions. Never give study advice, exam strategy, or generic tips (e.g. "identify what is being measured", "connect evidence to a conclusion"). This is not a study guide - it is a plain-language walkthrough of the actual content.`,
    `STRUCTURE: If the material contains chapter/section markers (e.g. "## Chapter: <title>") or otherwise falls into distinct topics, organize the explanation around those same divisions, in the same order, preserving the material's own heading labels and numbering EXACTLY as given (Chapter 1, Unit 2, Part I, Section A, 1.1, etc. - never renumber, relabel, or convert numbering style, e.g. never turn "Chapter 1" into "Chapter One"). For EVERY such heading, emit it as its own markdown heading line in the format "### <exact heading text>" on a line by itself, followed by a blank line, then that section's explanation as normal paragraph text. NEVER put the heading text and its explanation in the same paragraph or the same line - "### Chapter 1: Algebra and Functions" must always be followed by a line break before the explanation begins, never "Chapter 1: Algebra and Functions A quadratic equation is...". If the material contains nested subsections (e.g. 1.1, 1.2 under 1.), preserve that nesting using a deeper heading level (e.g. "#### 1.1 Background").`,
    `If the material has no discernible chapter/unit/section structure, do not force artificial headings onto it - write a flowing, well-organized explanation without markdown headings.`,
    `Do not merely list chapter or topic names - for every major topic with enough information, explain the actual concepts, processes, relationships, and mechanisms the material presents. Example - WEAK: "Unit 4 covers glycolysis, the Krebs cycle and electron transport." STRONG: "Cellular respiration releases usable energy from glucose. Glycolysis happens first, followed by the link reaction and Krebs cycle, while electron transport and chemiosmosis produce ATP." Only include such detail when the material actually supports it, and only as an example of the level of specificity expected - apply the same standard to whatever subject the material actually covers.`,
    `PRESERVE the material's own terminology, organization, and specific content - named concepts, processes, examples, numbers, formulas, experiments, case facts, arguments. Rephrase for simplicity, don't strip out the substance.`,
    `LENGTH: match the depth of the material. A long or multi-chapter document needs a proportionally thorough, multi-section explanation - do not compress it into a few generic paragraphs.`,
    `AVOID GENERIC FILLER: do not repeatedly use stock phrases like "structure and function are closely linked" or "attention to mechanisms, evidence, and conditions" unless that exact idea is genuinely and specifically what the material is teaching at that point.`,
    `keyTakeaways must each be a specific, source-supported fact or point from the material (e.g. an equivalent concrete fact from whatever subject the material covers), never generic study advice or vague statements.`,
    `Before finalizing, check internally: "Does this actually teach the material's content, or am I merely describing the document?" If it is only describing, rewrite it to teach the actual content. Also check: does every heading appear on its own line, separate from its explanation, using the material's own labels and numbering unchanged?`,
    `Respond ONLY with strict JSON, no markdown fences, no commentary before or after the JSON, matching this shape:`,
    `{"explanation": string, "keyTakeaways": string[]}`,
    ``,
    `MATERIAL:`,
    contextText(context),
  ].join("\n");
}
function parseResponse(raw: string): ExplainSimplyResult {
  const parsed = ExplainSimplyResponseSchema.safeParse(safeParseJson(raw));
  if (!parsed.success) {
    throw new AIResponseValidationError("explain-simply", parsed.error.message);
  }
  return parsed.data;
}
export const explainSimplyFeature: FeatureDefinition<ExplainSimplyResult> = {
  id: "explain-simply",
  buildPrompt,
  responseSchema: ExplainSimplyResponseSchema,
  parseResponse,
};