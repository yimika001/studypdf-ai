import type { FeatureContext } from "./types.js";

/**
 * Section has no body text of its own (it is a heading locator: id/title/
 * startPage/endPage/confidence). Chapter-scoped or whole-doc context text
 * is derived from KnowledgePage.text using the chapter's own page range.
 */
export function contextText(context: FeatureContext): string {
  if (context.chapter) {
    const { startPage, endPage } = context.chapter;
    return context.knowledgeDoc.pages
      .filter((p) => p.pageNumber >= startPage && p.pageNumber <= endPage)
      .map((p) => p.text)
      .join("\n\n");
  }

  const { chapters, pages } = context.knowledgeDoc;

  // Whole-document mode: when chapters were detected, delineate each
  // chapter's text with a "## Chapter: <title> (p.X-Y)" marker so prompts
  // can distribute coverage and attribute questions per chapter. Falls
  // back to the prior undifferentiated concatenation when no chapters
  // were detected, to keep that path byte-for-byte unchanged.
  if (chapters.length === 0) {
    return pages.map((p) => p.text).join("\n\n");
  }

  return chapters
    .map((chapter) => {
      const chapterText = pages
        .filter((p) => p.pageNumber >= chapter.startPage && p.pageNumber <= chapter.endPage)
        .map((p) => p.text)
        .join("\n\n");
      return `## Chapter: ${chapter.title} (p.${chapter.startPage}-${chapter.endPage})\n\n${chapterText}`;
    })
    .join("\n\n");
}
