import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SavesPage from "@/app/saves/page";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

vi.mock("@/lib/auth-client", () => ({
  signOut: vi.fn(),
}));

vi.mock("@/lib/dal", () => ({
  requireUser: vi.fn(() => new Promise(() => {})),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    saveSlot: {
      findMany: vi.fn(() => new Promise(() => {})),
    },
  },
}));

describe("SavesPage", () => {
  const originalMatchMedia = window.matchMedia;
  const originalInnerWidth = window.innerWidth;
  const originalInnerHeight = window.innerHeight;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: originalMatchMedia,
    });
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      writable: true,
      value: originalInnerWidth,
    });
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      writable: true,
      value: originalInnerHeight,
    });
  });

  it("renders title and Sign Out without Codex link or bottom corner text", () => {
    render(<SavesPage />);

    expect(
      screen.getByRole("heading", { name: "THE PATH AWAKENING" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Sign out of account" }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("link", { name: /Codex/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText("The Path Awakening · Save I – Save V"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText("Select a Save Scroll to begin"),
    ).not.toBeInTheDocument();
  });

  it("blocks portrait mobile skeleton via unified LandscapeGate with Back to login button", () => {
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      writable: true,
      value: 390,
    });
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      writable: true,
      value: 844,
    });
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: vi.fn((query: string) => ({
        matches:
          query === "(orientation: portrait)" ||
          query === "(pointer: coarse)" ||
          query === "(hover: none)" ||
          query === "(max-width: 1023px)",
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    render(<SavesPage />);

    expect(
      screen.getByRole("dialog", { name: "Rotate Your Device to Landscape" }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("landscape-gate-content")).toHaveAttribute("inert");
    expect(
      screen.getByRole("button", { name: "Back to login" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Switch to Landscape" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Portrait mode is locked/i),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Back to GM Console" }),
    ).not.toBeInTheDocument();
  });
});
