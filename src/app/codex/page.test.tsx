import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import CodexPage from "@/app/codex/page";

vi.mock("@/components/layout/site-header", () => ({
  SiteHeader: ({ exitMode }: { exitMode?: string }) => (
    <header data-testid="codex-site-header" data-exit-mode={exitMode}>
      SiteHeader
    </header>
  ),
}));

vi.mock("@/lib/queries/codex-queries", () => ({
  queryCodexEntries: vi.fn(() => new Promise(() => {})),
}));

describe("CodexPage responsive shell", () => {
  it("renders without GameViewportStage and uses responsive full-height scroll shell", () => {
    const { container } = render(
      <CodexPage searchParams={Promise.resolve({})} />,
    );

    expect(
      screen.queryByTestId("game-viewport-stage"),
    ).not.toBeInTheDocument();

    const header = screen.getByTestId("codex-site-header");
    expect(header).toHaveAttribute("data-exit-mode", "codex-exit");

    const shell = container.firstElementChild;
    expect(shell?.className).toContain("h-dvh");
    expect(shell?.className).toContain("w-full");
    expect(shell?.className).toContain("flex-col");
    expect(shell?.className).toContain("overflow-hidden");
    expect(shell?.className).not.toContain("min-h-dvh");

    expect(
      screen.queryByRole("link", { name: /Go to Save Slots/i }),
    ).not.toBeInTheDocument();

    const main = screen.getByRole("main");
    expect(main.className).toContain("overflow-y-auto");
    expect(main.className).toContain("overscroll-y-contain");
    expect(main.className).toContain("px-3");
    expect(main.className).toContain("sm:px-6");
  });
});
