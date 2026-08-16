import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import WorkspacePage from "./WorkspacePage";
import * as sessionsApi from "../../api/sessions";
import type { SessionDetail } from "../../types/api";

function renderAt(sessionId: string) {
  return render(
    <MemoryRouter initialEntries={[`/workspace/${sessionId}`]}>
      <Routes>
        <Route path="/workspace/:sessionId" element={<WorkspacePage />} />
      </Routes>
    </MemoryRouter>,
  );
}

const readyDetail: SessionDetail = {
  sessionId: "abc123",
  status: "ready",
  progress: 100,
  knowledgeDocument: {
    metadata: {
      pageCount: 42,
      title: "Intro to Botany",
      author: "J. Doe",
      processedAt: "2026-01-01T00:00:00.000Z",
      ocrPageCount: 0,
    },
    pages: [],
    chapters: [
      {
        id: "ch1",
        title: "Cell Structure",
        startPage: 1,
        endPage: 10,
        confidence: "high",
        sections: [
          { id: "s1", chapterId: "ch1", title: "Organelles", startPage: 1, endPage: 5, confidence: "high" },
        ],
      },
    ],
    tables: [{ id: "t1", page: 3, headers: ["A", "B"], rows: [["1", "2"]], confidence: 0.9 }],
  },
};

describe("WorkspacePage", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders the document overview, chapters, and AI feature links once loaded", async () => {
    vi.spyOn(sessionsApi, "getSession").mockResolvedValue(readyDetail);

    renderAt("abc123");

    await waitFor(() => expect(screen.getByText("Intro to Botany")).toBeInTheDocument());
    expect(screen.getByText("Cell Structure", { exact: false })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Quick Summary" })).toHaveAttribute(
      "href",
      "/workspace/abc123/tools/quick-summary",
    );
  });

  it("shows an error state when the document cannot be loaded", async () => {
    vi.spyOn(sessionsApi, "getSession").mockResolvedValue({
      sessionId: "abc123",
      status: "expired",
      progress: 0,
    } as SessionDetail);

    renderAt("abc123");

    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(screen.getByRole("link", { name: "Upload another PDF" })).toHaveAttribute("href", "/");
  });
});