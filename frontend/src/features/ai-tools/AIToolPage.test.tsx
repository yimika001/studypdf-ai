import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import AIToolPage from "./AIToolPage";
import * as aiApi from "../../api/ai";
import * as exportApi from "../../api/export";
import * as sessionsApi from "../../api/sessions";
import type { SessionDetail } from "../../types/api";

vi.mock("../../api/ai", () => ({
  runAIFeature: vi.fn(),
}));

vi.mock("../../api/export", () => ({
  exportResult: vi.fn(),
}));

vi.mock("../../api/sessions", () => ({
  getSession: vi.fn(),
}));

function renderWithRoute(sessionId: string, feature: string) {
  return render(
    <MemoryRouter initialEntries={[`/ai/${sessionId}/${feature}`]}>
      <Routes>
        <Route path="/ai/:sessionId/:feature" element={<AIToolPage />} />
      </Routes>
    </MemoryRouter>
  );
}

const NO_CHAPTERS_SESSION: SessionDetail = {
  sessionId: "session-1",
  status: "ready",
  progress: 100,
};

function chapterSession(sessionId: string): SessionDetail {
  return {
    sessionId,
    status: "ready",
    progress: 100,
    knowledgeDocument: {
      metadata: {
        pageCount: 10,
        processedAt: "2026-01-01T00:00:00.000Z",
        ocrPageCount: 0,
      },
      pages: [],
      chapters: [
        {
          id: "ch-1",
          title: "Chapter One",
          startPage: 1,
          endPage: 5,
          confidence: "high",
          sections: [],
        },
        {
          id: "ch-2",
          title: "Chapter Two",
          startPage: 6,
          endPage: 10,
          confidence: "high",
          sections: [],
        },
      ],
      tables: [],
    },
  };
}

describe("AIToolPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(sessionsApi.getSession).mockResolvedValue(NO_CHAPTERS_SESSION);
  });

  it("shows loading state then renders quick summary result", async () => {
    vi.mocked(aiApi.runAIFeature).mockResolvedValueOnce({
      summary: "A concise summary.",
      bulletPoints: ["Point one", "Point two"],
    });

    renderWithRoute("session-1", "quick-summary");

    expect(screen.getByRole("status")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("A concise summary.")).toBeInTheDocument();
    });
    expect(screen.getByText("Point one")).toBeInTheDocument();
  });

  it("renders flashcards result", async () => {
    vi.mocked(aiApi.runAIFeature).mockResolvedValueOnce({
      flashcards: [{ question: "Q1", answer: "A1" }],
    });

    renderWithRoute("session-2", "flashcards");

    await waitFor(() => {
      expect(screen.getByText("Q1")).toBeInTheDocument();
    });
    expect(screen.queryByText("A1")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show answer" }));
    expect(screen.getByText("A1")).toBeInTheDocument();
  });

  it("shows an error message when the API call fails", async () => {
    vi.mocked(aiApi.runAIFeature).mockRejectedValueOnce(new Error("Network down"));

    renderWithRoute("session-3", "glossary-builder");

    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });
  });

  it("shows an unknown-tool message for an invalid feature id", async () => {
    renderWithRoute("session-4", "not-a-real-feature");

    expect(screen.getByText("Unknown AI tool")).toBeInTheDocument();

    // sessionId is still valid here, so useWorkspaceSession's getSession call
    // resolves after this test's initial assertions. Wait for it inside
    // act() (via waitFor) so the resulting state update isn't flagged.
    await waitFor(() => {
      expect(sessionsApi.getSession).toHaveBeenCalled();
    });
  });

  it("triggers a PDF export download when the export button is clicked", async () => {
    vi.mocked(aiApi.runAIFeature).mockResolvedValueOnce({
      summary: "A concise summary.",
      bulletPoints: ["Point one"],
    });

    const blob = new Blob(["fake pdf"], { type: "application/pdf" });
    vi.mocked(exportApi.exportResult).mockResolvedValueOnce({
      blob,
      filename: "quick-summary.pdf",
    });

    const clickSpy = vi.fn();
    const createObjectURLSpy = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:mock-url");
    const revokeObjectURLSpy = vi
      .spyOn(URL, "revokeObjectURL")
      .mockImplementation(() => {});
    const originalCreateElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tag: string) => {
      const el = originalCreateElement(tag);
      if (tag === "a") {
        (el as HTMLAnchorElement).click = clickSpy;
      }
      return el;
    });

    renderWithRoute("session-1", "quick-summary");

    await waitFor(() => {
      expect(screen.getByText("A concise summary.")).toBeInTheDocument();
    });

    const exportButton = screen.getByRole("button", { name: "Download PDF" });
    fireEvent.click(exportButton);

    await waitFor(() => {
      expect(exportApi.exportResult).toHaveBeenCalledWith(
        "session-1",
        "pdf",
        "quick-summary",
        { summary: "A concise summary.", bulletPoints: ["Point one"] }
      );
    });
    expect(clickSpy).toHaveBeenCalled();
    expect(createObjectURLSpy).toHaveBeenCalledWith(blob);
    expect(revokeObjectURLSpy).toHaveBeenCalled();
  });

  it("shows an export error message when the export call fails", async () => {
    vi.mocked(aiApi.runAIFeature).mockResolvedValueOnce({
      summary: "A concise summary.",
      bulletPoints: ["Point one"],
    });
    vi.mocked(exportApi.exportResult).mockRejectedValueOnce(new Error("boom"));

    renderWithRoute("session-1", "quick-summary");

    await waitFor(() => {
      expect(screen.getByText("A concise summary.")).toBeInTheDocument();
    });

    const exportButton = screen.getByRole("button", { name: "Download PDF" });
    fireEvent.click(exportButton);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });
  });

  it("sends the selected chapterId when a chapter is chosen and Generate is clicked", async () => {
    vi.mocked(sessionsApi.getSession).mockResolvedValue(chapterSession("session-5"));
    vi.mocked(aiApi.runAIFeature).mockResolvedValue({
      summary: "Whole doc summary.",
      bulletPoints: [],
    });

    renderWithRoute("session-5", "quick-summary");

    await waitFor(() => {
      expect(screen.getByLabelText("Scope")).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText("Scope"), { target: { value: "ch-2" } });
    fireEvent.click(screen.getByRole("button", { name: "Generate" }));

    await waitFor(() => {
      expect(aiApi.runAIFeature).toHaveBeenLastCalledWith(
        "session-5",
        "quick-summary",
        { chapterId: "ch-2" }
      );
    });
  });

  it("omits chapterId when Entire document is selected", async () => {
    vi.mocked(sessionsApi.getSession).mockResolvedValue(chapterSession("session-6"));
    vi.mocked(aiApi.runAIFeature).mockResolvedValue({
      summary: "Whole doc summary.",
      bulletPoints: [],
    });

    renderWithRoute("session-6", "quick-summary");

    await waitFor(() => {
      expect(screen.getByLabelText("Scope")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "Generate" }));

    await waitFor(() => {
      expect(aiApi.runAIFeature).toHaveBeenLastCalledWith(
        "session-6",
        "quick-summary",
        {}
      );
    });
  });

  it("sends the flashcards count when provided", async () => {
    vi.mocked(sessionsApi.getSession).mockResolvedValue(chapterSession("session-7"));
    vi.mocked(aiApi.runAIFeature).mockResolvedValue({ flashcards: [] });

    renderWithRoute("session-7", "flashcards");

    await waitFor(() => {
      expect(screen.getByLabelText("Number of flashcards")).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText("Number of flashcards"), {
      target: { value: "15" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Generate" }));

    await waitFor(() => {
      expect(aiApi.runAIFeature).toHaveBeenLastCalledWith(
        "session-7",
        "flashcards",
        { count: 15 }
      );
    });
  });

  it("sends the practice center questionCount when provided", async () => {
    vi.mocked(sessionsApi.getSession).mockResolvedValue(chapterSession("session-8"));
    vi.mocked(aiApi.runAIFeature).mockResolvedValue({ questions: [] });

    renderWithRoute("session-8", "practice-center");

    await waitFor(() => {
      expect(screen.getByLabelText("Number of questions")).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText("Number of questions"), {
      target: { value: "8" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Generate" }));

    await waitFor(() => {
      expect(aiApi.runAIFeature).toHaveBeenLastCalledWith(
        "session-8",
        "practice-center",
        { questionCount: 8 }
      );
    });
  });
});