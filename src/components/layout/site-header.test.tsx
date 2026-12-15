import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SiteHeader } from "@/components/layout/site-header";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

vi.mock("@/lib/dal", () => ({
  getSession: vi.fn(() => new Promise(() => {})),
}));

describe("SiteHeader", () => {
  it("renders brand link and Codex navigation without redundant Home link", () => {
    render(<SiteHeader />);

    const brandLink = screen.getByRole("link", {
      name: /The Path Awakening/i,
    });
    expect(brandLink).toHaveAttribute("href", "/");

    const codexLink = screen.getByRole("link", { name: /^Codex$/i });
    expect(codexLink).toHaveAttribute("href", "/codex");

    expect(
      screen.queryByRole("link", { name: /^Home$/i }),
    ).not.toBeInTheDocument();
  });
});
