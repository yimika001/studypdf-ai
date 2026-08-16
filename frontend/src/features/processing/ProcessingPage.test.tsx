import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import ProcessingPage from "./ProcessingPage";
import * as sessionsApi from "../../api/sessions";
import type { SessionDetail } from "../../types/api";

const navigateMock = vi.fn();
vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return { ...actual, useNavigate: () => navigateMock };
});

function renderAt(sessionId: string) {
  return render(
    <MemoryRouter initialEntries={[`/process/${sessionId}`]}>
      <Routes>
        <Route path="/process/:sessionId" element={<ProcessingPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("ProcessingPage", () => {
  beforeEach(() => {
    navigateMock.mockReset();
    vi.restoreAllMocks();
  });

  it("redirects to the workspace when status becomes ready", async () => {
    vi.spyOn(sessionsApi, "getSession").mockResolvedValue({
      sessionId: "abc123",
      status: "ready",
      progress: 100,
    } as SessionDetail);

    renderAt("abc123");

    await waitFor(() =>
      expect(navigateMock).toHaveBeenCalledWith("/workspace/abc123", { replace: true }),
    );
  });

  it("shows an inline error with a try again link when the session failed", async () => {
    vi.spyOn(sessionsApi, "getSession").mockResolvedValue({
      sessionId: "abc123",
      status: "failed",
      progress: 40,
      error: "Could not parse the PDF.",
    } as SessionDetail);

    renderAt("abc123");

    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Could not parse the PDF."));
    expect(screen.getByRole("link", { name: "Try again" })).toHaveAttribute("href", "/");
  });

  it("shows a back link to the landing page immediately, before processing finishes", async () => {
    vi.spyOn(sessionsApi, "getSession").mockResolvedValue({
      sessionId: "abc123",
      status: "created",
      progress: 10,
    } as SessionDetail);

    renderAt("abc123");

    const backLink = await screen.findByRole("link", { name: "Back to home page" });
    expect(backLink).toHaveAttribute("href", "/");
  });
});