export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000";

export const POLL_INTERVAL_MS = 1500;

export const AI_FEATURES = [
  { id: "quick-summary", label: "Quick Summary" },
  { id: "explain-simply", label: "Explain Simply" },
  { id: "glossary-builder", label: "Key Terms" },
  { id: "flashcards", label: "Study Cards" },
  { id: "practice-center", label: "Practice Questions" },
] as const;