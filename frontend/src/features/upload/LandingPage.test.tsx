import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import LandingPage from "./LandingPage";
import * as sessionsApi from "../../api/sessions";

const navigateMock = vi.fn();
vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return { ...actual, useNavigate: () => navigateMock };
});

describe("LandingPage", () => {
  beforeEach(() => {
    navigateMock.mockReset();
  });

  it("uploads a valid PDF and navigates to the processing page", async () => {
    vi.spyOn(sessionsApi, "createSession").mockResolvedValue({
      sessionId: "abc123",
      status: "created",
    });

    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>,
    );

    const file = new File(["%PDF-1.4"], "notes.pdf", { type: "application/pdf" });
    const fileInput = screen.getByTestId("pdf-upload-input") as HTMLInputElement;

    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith("/process/abc123"));
  });

  it("rejects a non-PDF file with a friendly error", () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>,
    );

    const file = new File(["hello"], "notes.txt", { type: "text/plain" });
    const fileInput = screen.getByTestId("pdf-upload-input") as HTMLInputElement;

    fireEvent.change(fileInput, { target: { files: [file] } });

    expect(screen.getByRole("alert")).toHaveTextContent("Please upload a PDF file.");
  });

  it("opens and closes the mobile navigation menu via the hamburger button", () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>,
    );

    const openButton = screen.getByRole("button", { name: "Open navigation" });
    fireEvent.click(openButton);

    expect(screen.getByRole("dialog", { name: "Navigation" })).toBeInTheDocument();
    expect(document.body.style.overflow).toBe("hidden");

    const closeButton = screen.getByRole("button", { name: "Close navigation" });
    fireEvent.click(closeButton);

    expect(screen.queryByRole("dialog", { name: "Navigation" })).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
  });

  it("closes the mobile navigation menu when a nav link is clicked", () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));
    const featureLinks = screen.getAllByRole("link", { name: "Features" });
    fireEvent.click(featureLinks[featureLinks.length - 1]);

    expect(screen.queryByRole("dialog", { name: "Navigation" })).not.toBeInTheDocument();
  });

 it("does not close the mobile navigation menu when the backdrop is clicked", () => {
    const { container } = render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));
    const backdrop = container.querySelector('[data-testid="nav-backdrop"]');
    expect(backdrop).not.toBeNull();
    fireEvent.click(backdrop as Element);

    expect(screen.getByRole("dialog", { name: "Navigation" })).toBeInTheDocument();
  });

  it("closes the mobile navigation menu on Escape", () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));
    expect(screen.getByRole("dialog", { name: "Navigation" })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });

    expect(screen.queryByRole("dialog", { name: "Navigation" })).not.toBeInTheDocument();
  });
});