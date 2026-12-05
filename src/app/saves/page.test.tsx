import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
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
});
