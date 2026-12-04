import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TitleAuthScreen } from "@/components/title/title-auth-screen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

describe("TitleAuthScreen", () => {
  it("renders THE PATH AWAKENING and login form without Codex link or bottom corner taglines", () => {
    render(<TitleAuthScreen mode="login" />);

    expect(
      screen.getByRole("heading", { name: "THE PATH AWAKENING" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("EMAIL")).toBeInTheDocument();
    expect(screen.getByLabelText("PASSWORD")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "LOGIN" })).toBeInTheDocument();

    expect(screen.queryByRole("link", { name: /Codex/i })).not.toBeInTheDocument();
    expect(
      screen.queryByText("The Path Awakening · Shivering Candle"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText("2D Pixel Dark Fantasy RPG"),
    ).not.toBeInTheDocument();
  });
});
