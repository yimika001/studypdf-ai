import { Document, Packer, Paragraph, HeadingLevel, TextRun } from "docx";
import type { StudyPack } from "../../domain/export/types.js";
import type { ExportGenerator } from "./ExportGenerator.js";

export class DocxExportGenerator implements ExportGenerator {
  readonly format = "docx" as const;

  async generate(studyPack: StudyPack): Promise<Buffer> {
    const children: Paragraph[] = [
      new Paragraph({ text: studyPack.title, heading: HeadingLevel.TITLE }),
    ];

    for (const section of studyPack.sections) {
      children.push(
        new Paragraph({
          text: section.heading,
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 200, after: 100 },
        }),
      );
      for (const line of section.body) {
        children.push(new Paragraph({ children: [new TextRun(line)], spacing: { after: 80 } }));
      }
    }

    const doc = new Document({ sections: [{ children }] });
    return Packer.toBuffer(doc);
  }
}
