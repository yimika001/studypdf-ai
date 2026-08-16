export interface StudyPackSection {
  heading: string;
  body: string[];
}

export interface StudyPack {
  title: string;
  sections: StudyPackSection[];
}

export type ExportFormat = "pdf" | "docx";
