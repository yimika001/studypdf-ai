// src/scripts/generate-fixtures.ts
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";

async function ensureDir(path: string) {
  await mkdir(dirname(path), { recursive: true });
}

// 1. Multi-page academic text PDF with chapter/section headings at varying font sizes
async function generateTextBased() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const chapters = [
    {
      title: "CHAPTER 1",
      subtitle: "Introduction",
      sections: ["1.1 Background", "1.2 Problem Statement", "1.3 Objectives"],
    },
    {
      title: "CHAPTER 2",
      subtitle: "Literature Review",
      sections: ["2.1 Previous Studies", "2.2 Theoretical Framework"],
    },
  ];

  for (const chapter of chapters) {
    const page = doc.addPage([612, 792]);
    let y = 720;

    page.drawText(chapter.title, { x: 72, y, size: 20, font: bold, color: rgb(0, 0, 0) });
    y -= 30;
    page.drawText(chapter.subtitle, { x: 72, y, size: 16, font: bold });
    y -= 40;

    for (const section of chapter.sections) {
      page.drawText(section, { x: 72, y, size: 13, font: bold });
      y -= 20;
      const body =
        "This is representative body text simulating a typical academic paragraph discussing the section topic in reasonable depth.";
      page.drawText(body, { x: 72, y, size: 11, font, maxWidth: 460 });
      y -= 60;
    }
  }

  const bytes = await doc.save();
  const path = "tests/fixtures/sample-pdfs/text-based/academic-sample.pdf";
  await ensureDir(path);
  await writeFile(path, bytes);
  console.log(`Generated: ${path}`);
}

// 2. Blank-page PDF simulating a scanned document with no text layer
async function generateScanned() {
  const doc = await PDFDocument.create();
  const page = doc.addPage([612, 792]);
  page.drawRectangle({ x: 0, y: 0, width: 612, height: 792, color: rgb(0.95, 0.95, 0.95) });

  const bytes = await doc.save();
  const path = "tests/fixtures/sample-pdfs/scanned/scanned-sample.pdf";
  await ensureDir(path);
  await writeFile(path, bytes);
  console.log(`Generated: ${path}`);
}

// 3. Simple grid table PDF (text positioned in rows/columns)
async function generateTableHeavy() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([612, 792]);

  const headers = ["ID", "Name", "Score", "Grade"];
  const rows = [
    ["1", "Alice", "88", "A"],
    ["2", "Bob", "74", "B"],
    ["3", "Carol", "91", "A"],
    ["4", "Dan", "65", "C"],
  ];
  const colX = [72, 150, 280, 380];
  let y = 700;

  headers.forEach((h, i) => page.drawText(h, { x: colX[i], y, size: 12, font }));
  y -= 25;

  for (const row of rows) {
    row.forEach((cell, i) => page.drawText(cell, { x: colX[i], y, size: 11, font }));
    y -= 20;
  }

  const bytes = await doc.save();
  const path = "tests/fixtures/sample-pdfs/table-heavy/table-sample.pdf";
  await ensureDir(path);
  await writeFile(path, bytes);
  console.log(`Generated: ${path}`);
}

// 4. Pure prose page — no grid structure at all. Used to verify the table
// extractor does not misclassify ordinary aligned body text as a table.
async function generateProse() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([612, 792]);

  let y = 700;
  const paragraphs = [
    "This report summarizes the quarterly findings across all regional offices and outlines the key operational metrics observed during the review period.",
    "Each subsequent section expands on a specific theme, beginning with revenue trends and concluding with a discussion of staffing and logistics considerations.",
    "Readers should note that all figures referenced in this document are provisional and subject to revision following the final audit.",
  ];
  for (const para of paragraphs) {
    page.drawText(para, { x: 72, y, size: 11, font, maxWidth: 460, lineHeight: 14 });
    y -= 80;
  }

  const bytes = await doc.save();
  const path = "tests/fixtures/sample-pdfs/prose/prose-sample.pdf";
  await ensureDir(path);
  await writeFile(path, bytes);
  console.log(`Generated: ${path}`);
}

// 5. Table with only 2 structured rows — below the MIN_TABLE_ROWS(3)
// threshold, so no table should be detected.
async function generateShortTable() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([612, 792]);

  const headers = ["Item", "Qty"];
  const row = ["Widget", "12"];
  const colX = [72, 200];
  let y = 700;

  headers.forEach((h, i) => page.drawText(h, { x: colX[i], y, size: 12, font }));
  y -= 20;
  row.forEach((cell, i) => page.drawText(cell, { x: colX[i], y, size: 11, font }));

  const bytes = await doc.save();
  const path = "tests/fixtures/sample-pdfs/short-table/short-table-sample.pdf";
  await ensureDir(path);
  await writeFile(path, bytes);
  console.log(`Generated: ${path}`);
}

// 6. All-numeric grid with no distinguishable header row.
async function generateHeaderlessTable() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([612, 792]);

  const rows = [
    ["101", "202", "303"],
    ["104", "205", "306"],
    ["107", "208", "309"],
    ["110", "211", "312"],
  ];
  const colX = [72, 200, 330];
  let y = 700;

  for (const row of rows) {
    row.forEach((cell, i) => page.drawText(cell, { x: colX[i], y, size: 11, font }));
    y -= 20;
  }

  const bytes = await doc.save();
  const path = "tests/fixtures/sample-pdfs/headerless-table/headerless-table-sample.pdf";
  await ensureDir(path);
  await writeFile(path, bytes);
  console.log(`Generated: ${path}`);
}

async function main() {
  await generateTextBased();
  await generateScanned();
  await generateTableHeavy();
  await generateProse();
  await generateShortTable();
  await generateHeaderlessTable();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
