import { promises as fs } from "node:fs";
import path from "node:path";
import { extractDocument } from "../domain/processing/text-extraction/pdfTextExtractor.js";
import { detectChapters } from "../domain/processing/chapter-detection/chapterDetector.js";
import { detectSections } from "../domain/processing/section-detection/sectionDetector.js";
import { HeuristicTableExtractionService } from "../domain/processing/tables/heuristic-table-extraction.service.js";
import { extractMetadata } from "../domain/processing/metadata/metadata-extractor.js";
import { assembleKnowledgeDocument } from "../domain/knowledge/document-assembler.js";
import { GeminiAIProvider } from "../infrastructure/ai/GeminiAIProvider.js";
import { config } from "../config/index.js";

const FIXTURE_PATH = path.resolve(process.cwd(), "tests/fixtures/sample-pdfs/text-based/academic-sample.pdf");
const MAX_PROMPT_CHARS = 4000;

async function main() {
  if (!config.GEMINI_API_KEY) {
    console.log("BLOCKED: GEMINI_API_KEY is not set. Live Gemini spike cannot run.");
    console.log('Set it for this session with: $env:GEMINI_API_KEY = "your-key"');
    console.log("Then re-run: npm run spike:ai");
    process.exitCode = 1;
    return;
  }

  console.log("Building a Knowledge Model section from the existing academic-sample fixture...");
  const buffer = await fs.readFile(FIXTURE_PATH);
  const raw = await extractDocument(buffer);
  const chapters = detectChapters(raw.pages);
  const sections = detectSections(raw.pages, chapters);
  const tableService = new HeuristicTableExtractionService();
  const tables = raw.pages.flatMap((p) => tableService.extractTables(p));
  const metadata = extractMetadata(raw);
  const knowledgeDocument = assembleKnowledgeDocument({
    pages: raw.pages,
    chapters,
    sections,
    tables,
    metadata,
  });

  const sectionText = knowledgeDocument.pages
    .slice(0, 2)
    .map((p) => p.text)
    .join("\n\n")
    .slice(0, MAX_PROMPT_CHARS);

  const prompt = [
    "Summarize the following study document section in 3 concise bullet points.",
    "Section:",
    sectionText,
  ].join("\n\n");

  const provider = new GeminiAIProvider({
    apiKey: config.GEMINI_API_KEY,
    model: config.GEMINI_MODEL,
    timeoutMs: config.AI_TIMEOUT_MS,
  });

  console.log(`Calling Gemini (${config.GEMINI_MODEL})...`);
  try {
    const result = await provider.complete({ prompt });
    console.log("=== GEMINI SPIKE RESULT (metadata only — no prompt/response content logged) ===");
    console.log(
      JSON.stringify(
        {
          provider: result.provider,
          model: result.model,
          durationMs: result.durationMs,
          promptChars: result.promptChars,
          responseChars: result.responseChars,
        },
        null,
        2,
      ),
    );
  } catch (err) {
    console.error("Gemini spike call failed:", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  }
}

main();
