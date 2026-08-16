import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { PDFFont } from "pdf-lib";
import type { StudyPack } from "../../domain/export/types.js";
import type { ExportGenerator } from "./ExportGenerator.js";

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const MARGIN = 72;
const MAX_WIDTH = PAGE_WIDTH - MARGIN * 2;

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [""];
}

export class PdfExportGenerator implements ExportGenerator {
  readonly format = "pdf" as const;

  async generate(studyPack: StudyPack): Promise<Buffer> {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);

    let page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    let y = PAGE_HEIGHT - MARGIN;

    const ensureSpace = (needed: number) => {
      if (y - needed < MARGIN) {
        page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
        y = PAGE_HEIGHT - MARGIN;
      }
    };

    ensureSpace(28);
    page.drawText(studyPack.title, { x: MARGIN, y, size: 20, font: bold, color: rgb(0, 0, 0) });
    y -= 40;

    for (const section of studyPack.sections) {
      ensureSpace(24);
      page.drawText(section.heading, { x: MARGIN, y, size: 14, font: bold });
      y -= 22;

      for (const line of section.body) {
        const wrapped = wrapText(line, font, 11, MAX_WIDTH);
        for (const w of wrapped) {
          ensureSpace(16);
          page.drawText(w, { x: MARGIN, y, size: 11, font });
          y -= 16;
        }
      }
      y -= 14;
    }

    const bytes = await doc.save();
    return Buffer.from(bytes);
  }
}
