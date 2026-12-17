import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  HeaderSessionActions,
  SiteHeader,
} from "@/components/layout/site-header";

const { mockGetSession } = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
}));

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
  getSession: mockGetSession,
}));

describe("SiteHeader", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockReturnValue(new Promise(() => {}));
  });

  it("renders brand link and wood-board Codex navigation without redundant Home link", () => {
    render(<SiteHeader />);

    const brandLink = screen.getByRole("link", {
      name: /The Path Awakening/i,
    });
    expect(brandLink).toHaveAttribute("href", "/");

    const codexLink = screen.getByRole("link", { name: /^Codex$/i });
    expect(codexLink).toHaveAttribute("href", "/codex");
    expect(codexLink.className).toContain("text-[#fff8ea]");
    expect(codexLink.className).toContain("border-[#b5874c]");

    expect(
      screen.queryByRole("link", { name: /^Home$/i }),
    ).not.toBeInTheDocument();
  });

  it("hides Codex navigation link when exitMode is codex-exit", () => {
    render(<SiteHeader exitMode="codex-exit" />);

    expect(
      screen.queryByRole("link", { name: /^Codex$/i }),
    ).not.toBeInTheDocument();
  });

  it("hides GM Console button, Save Slots button, and Game Master ribbon/label for GAME_MASTER in sign-out mode", async () => {
    mockGetSession.mockResolvedValue({
      user: {
        id: "gm-1",
        name: "Game Master",
        email: "gm@pathawakening.demo",
        role: "GAME_MASTER",
      },
    });

    const element = await HeaderSessionActions({ exitMode: "sign-out" });
    render(element);

    expect(
      screen.queryByRole("link", { name: /^GM Console$/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Save Slots/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Game Master/i)).not.toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "Sign out of account" }),
    ).toBeInTheDocument();
  });

  it("renders X exit link to /gm for GAME_MASTER in codex-exit mode without GM Console, Save Slots, or ribbon", async () => {
    mockGetSession.mockResolvedValue({
      user: {
        id: "gm-1",
        name: "Game Master",
        email: "gm@pathawakening.demo",
        role: "GAME_MASTER",
      },
    });

    const element = await HeaderSessionActions({ exitMode: "codex-exit" });
    render(element);

    expect(
      screen.queryByRole("link", { name: /^GM Console$/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /^Save Slots$/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Game Master/i)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Sign out of account" }),
    ).not.toBeInTheDocument();

    const exitLink = screen.getByRole("link", {
      name: "Exit Codex to GM Console",
    });
    expect(exitLink).toHaveAttribute("href", "/gm");
  });

  it("routes X exit link to /saves for PLAYER and / for unauthenticated visitors in codex-exit mode", async () => {
    mockGetSession.mockResolvedValue({
      user: {
        id: "player-1",
        name: "Hero",
        email: "player@pathawakening.demo",
        role: "PLAYER",
      },
    });

    const playerEl = await HeaderSessionActions({ exitMode: "codex-exit" });
    const { unmount } = render(playerEl);
    expect(
      screen.getByRole("link", { name: "Exit Codex to Save Slots" }),
    ).toHaveAttribute("href", "/saves");
    expect(screen.queryByText("Player")).not.toBeInTheDocument();
    unmount();

    mockGetSession.mockResolvedValue(null);
    const guestEl = await HeaderSessionActions({ exitMode: "codex-exit" });
    render(guestEl);
    expect(screen.getByRole("link", { name: "Exit Codex" })).toHaveAttribute(
      "href",
      "/",
    );
  });
});
