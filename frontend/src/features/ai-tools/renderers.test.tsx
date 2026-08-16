import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import {
  QuickSummaryRenderer,
  ExplainSimplyRenderer,
  GlossaryBuilderRenderer,
  FlashcardsRenderer,
  PracticeCenterRenderer,
} from "./renderers";

describe("AI result renderers", () => {
  it("QuickSummaryRenderer shows content when present", () => {
    render(
      <QuickSummaryRenderer
        result={{ summary: "Hello summary", bulletPoints: ["A point"] }}
      />
    );
    expect(screen.getByText("Hello summary")).toBeInTheDocument();
    expect(screen.getByText("A point")).toBeInTheDocument();
  });

  it("QuickSummaryRenderer shows empty state when nothing present", () => {
    render(<QuickSummaryRenderer result={{ summary: "", bulletPoints: [] }} />);
    expect(screen.getByText("No summary available yet.")).toBeInTheDocument();
  });

  it("ExplainSimplyRenderer shows empty state when nothing present", () => {
    render(<ExplainSimplyRenderer result={{ explanation: "", keyTakeaways: [] }} />);
    expect(screen.getByText("No explanation available yet.")).toBeInTheDocument();
  });

  it("GlossaryBuilderRenderer shows empty state with no terms", () => {
    render(<GlossaryBuilderRenderer result={{ terms: [] }} />);
    expect(screen.getByText("No glossary terms found.")).toBeInTheDocument();
  });

  it("GlossaryBuilderRenderer shows terms when present", () => {
    render(
      <GlossaryBuilderRenderer
        result={{ terms: [{ term: "Osmosis", definition: "A process" }] }}
      />
    );
    expect(screen.getByText("Osmosis")).toBeInTheDocument();
  });

  it("FlashcardsRenderer shows empty state with no cards", () => {
    render(<FlashcardsRenderer result={{ flashcards: [] }} />);
    expect(screen.getByText("No flashcards generated.")).toBeInTheDocument();
  });

  it("FlashcardsRenderer hides answer until Show answer is clicked", () => {
    render(
      <FlashcardsRenderer
        result={{ flashcards: [{ question: "Q1", answer: "A1" }] }}
      />
    );
    expect(screen.getByText("Q1")).toBeInTheDocument();
    expect(screen.queryByText("A1")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show answer" }));
    expect(screen.getByText("A1")).toBeInTheDocument();
  });

  it("PracticeCenterRenderer shows empty state with no questions", () => {
    render(<PracticeCenterRenderer result={{ questions: [] }} />);
    expect(screen.getByText("No practice questions generated.")).toBeInTheDocument();
  });

  it("PracticeCenterRenderer shows questions when present, answer hidden until revealed", () => {
    render(
      <PracticeCenterRenderer
        result={{
          questions: [
            { question: "What is 2+2?", answer: "4", options: ["3", "4"], explanation: "Math" },
          ],
        }}
      />
    );
    expect(screen.getByText("1. What is 2+2?")).toBeInTheDocument();
    expect(screen.queryByText("Answer: 4")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show answer" }));
    expect(screen.getByText("Answer: 4")).toBeInTheDocument();
  });
});