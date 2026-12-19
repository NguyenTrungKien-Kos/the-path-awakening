import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CodexBoard } from "@/components/codex/codex-board";
import type { CodexQueryResult } from "@/lib/queries/codex-queries";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
  }),
}));

const MONSTERS_RESULT: CodexQueryResult = {
  tab: "monsters",
  q: "",
  category: "ALL",
  page: 1,
  pageSize: 6,
  totalCount: 8,
  totalPages: 2,
  tabCounts: { monsters: 8, items: 16 },
  monsters: [
    {
      id: "m-1",
      slug: "spider",
      name: "Spider",
      category: "WILD_BEAST",
      lore: "A venomous spider lurking in the eastern woods.",
      spriteKey: "monster-spider",
      habitatMap: "east_late_night",
      level: 2,
      maxHp: 45,
      atk: 9,
      def: 2,
      speed: 1.4,
      expReward: 25,
      coinMin: 2,
      coinMax: 5,
      dropItemSlug: null,
      dropChance: 0,
      isBoss: false,
    },
    {
      id: "m-2",
      slug: "warlordz",
      name: "Warlordz",
      category: "BOSS",
      lore: "Overlord of the Ancient Temple.",
      spriteKey: "boss-warlordz",
      habitatMap: "ancient_temple",
      level: 20,
      maxHp: 900,
      atk: 42,
      def: 18,
      speed: 1.2,
      expReward: 1200,
      coinMin: 250,
      coinMax: 350,
      dropItemSlug: "phantomite-shard",
      dropChance: 1,
      isBoss: true,
    },
  ],
  items: [],
};

describe("CodexBoard", () => {
  it("renders Tiny Swords wood-table frame, Master-Detail list, and URL pagination in url mode", () => {
    const { container } = render(<CodexBoard result={MONSTERS_RESULT} mode="url" />);

    expect(
      container.querySelector("[data-slot='game-panel'][data-variant='wood-table']"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("A venomous spider lurking in the eastern woods."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Warlordz/i }));
    expect(
      screen.getByText("Overlord of the Ancient Temple."),
    ).toBeInTheDocument();

    expect(screen.getByRole("link", { name: "Page 2" })).toHaveAttribute(
      "href",
      "/codex?page=2",
    );
  });

  it("triggers local navigation callback for tabs and pagination in local mode", () => {
    const onNavigate = vi.fn();
    render(
      <CodexBoard result={MONSTERS_RESULT} mode="local" onNavigate={onNavigate} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Page 2" }));
    expect(onNavigate).toHaveBeenCalledWith({
      tab: "monsters",
      q: "",
      category: "ALL",
      page: 2,
    });

    fireEvent.click(screen.getByRole("button", { name: /^Items\b/i }));
    expect(onNavigate).toHaveBeenCalledWith({
      tab: "items",
      q: "",
      category: "ALL",
      page: 1,
    });
  });

  it("smooth-scrolls to the detail <aside> on mobile (< md) when selecting an entry, without scrolling on desktop", () => {
    const originalMatchMedia = window.matchMedia;
    const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;
    const scrollIntoViewSpy = vi.fn();
    HTMLElement.prototype.scrollIntoView = scrollIntoViewSpy;

    let isMobileViewport = true;
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: vi.fn((query: string) => ({
        matches: query === "(max-width: 767.98px)" ? isMobileViewport : false,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: () => true,
      })),
    });

    try {
      render(<CodexBoard result={MONSTERS_RESULT} mode="url" />);

      const aside = screen.getByRole("complementary", {
        name: "Monster details",
      });
      expect(aside.className).toContain("scroll-mt-4");

      fireEvent.click(screen.getByRole("button", { name: /Warlordz/i }));
      expect(scrollIntoViewSpy).toHaveBeenCalledTimes(1);
      expect(scrollIntoViewSpy).toHaveBeenCalledWith({
        behavior: "smooth",
        block: "start",
      });

      scrollIntoViewSpy.mockClear();
      isMobileViewport = false;
      fireEvent.click(screen.getByRole("button", { name: /Spider/i }));
      expect(scrollIntoViewSpy).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(window, "matchMedia", {
        configurable: true,
        writable: true,
        value: originalMatchMedia,
      });
      HTMLElement.prototype.scrollIntoView = originalScrollIntoView;
    }
  });
});
