export type AIFeature =
  | 'quick-summary'
  | 'explain-simply'
  | 'glossary-builder'
  | 'flashcards'
  | 'practice-center';

export interface AIFeatureRequestBase {
  chapterId?: string;
}

export interface QuickSummaryRequest extends AIFeatureRequestBase {}

export interface QuickSummaryResult {
  summary: string;
  bulletPoints: string[];
}

export interface ExplainSimplyRequest extends AIFeatureRequestBase {}

export interface ExplainSimplyResult {
  explanation: string;
  keyTakeaways: string[];
}

export interface GlossaryBuilderRequest extends AIFeatureRequestBase {}

export interface GlossaryTerm {
  term: string;
  definition: string;
}

export interface GlossaryBuilderResult {
  terms: GlossaryTerm[];
}

export interface FlashcardsRequest extends AIFeatureRequestBase {
  count?: number;
}

export interface Flashcard {
  question: string;
  answer: string;
}

export interface FlashcardsResult {
  flashcards: Flashcard[];
}

export interface PracticeCenterRequest extends AIFeatureRequestBase {
  questionCount?: number;
}

export interface PracticeQuestion {
  question: string;
  options?: string[];
  answer: string;
  explanation?: string;
  chapterTitle?: string;
}

export interface PracticeCenterResult {
  questions: PracticeQuestion[];
}

export type AIFeatureResult =
  | QuickSummaryResult
  | ExplainSimplyResult
  | GlossaryBuilderResult
  | FlashcardsResult
  | PracticeCenterResult;
