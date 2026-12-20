import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CodexFilterBar } from "@/components/codex/codex-filter-bar";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
  }),
}));

describe("CodexFilterBar", () => {
  beforeEach(() => {
    pushMock.mockReset();
  });

  it("renders accessible labels, tab links, and submits search query to URL", async () => {
    const user = userEvent.setup();

    render(
      <CodexFilterBar
        tab="monsters"
        q=""
        category="ALL"
        tabCounts={{ monsters: 7, items: 16 }}
      />,
    );

    const monstersTab = screen.getByRole("link", { name: /^Monsters\b/i });
    const itemsTab = screen.getByRole("link", { name: /^Items\b/i });
    expect(monstersTab).toHaveAttribute("aria-current", "page");
    expect(monstersTab).not.toHaveTextContent(/Bestiary/i);
    expect(itemsTab).toHaveAttribute("href", "/codex?tab=items");
    expect(screen.queryByText(/matching entries/i)).not.toBeInTheDocument();

    const searchInput = screen.getByLabelText("Search by name or Lore");
    expect(screen.getByLabelText("Monster Category")).toBeInTheDocument();

    await user.type(searchInput, "Goblin");
    await user.click(screen.getByRole("button", { name: "Search" }));

    expect(pushMock).toHaveBeenCalledWith("/codex?q=Goblin", {
      scroll: false,
    });
  });

  it("shows reset filter link when query or category filter is active", () => {
    render(
      <CodexFilterBar
        tab="items"
        q="Flamus"
        category="CRYSTAL"
        tabCounts={{ monsters: 7, items: 16 }}
      />,
    );

    expect(screen.getByLabelText("Item Type")).toBeInTheDocument();
    expect(screen.queryByText(/matching entries/i)).not.toBeInTheDocument();

    const resetLink = screen.getByRole("link", { name: /Clear Filters/i });
    expect(resetLink).toHaveAttribute("href", "/codex?tab=items");
  });

  it("keeps filter fields on a single horizontally scrollable row on mobile and avoids overflowing tabs", () => {
    const { container } = render(
      <CodexFilterBar
        tab="monsters"
        q="Slime"
        category="SLIME"
        tabCounts={{ monsters: 7, items: 16 }}
      />,
    );

    const bannerPanel = container.querySelector("[data-slot='game-panel']");
    expect(bannerPanel).toHaveClass("ts-mobile-frame");

    const tabNav = screen.getByRole("navigation", {
      name: "Select Codex category",
    });
    expect(tabNav.className).toContain("grid-cols-2");
    expect(tabNav.className).toContain("sm:inline-flex");

    const monstersTab = screen.getByRole("link", { name: /^Monsters\b/i });
    const itemsTab = screen.getByRole("link", { name: /^Items\b/i });
    expect(monstersTab.className).toContain("min-w-0");
    expect(itemsTab.className).toContain("min-w-0");

    const form = container.querySelector("form");
    expect(form?.className).toContain("no-scrollbar");
    expect(form?.className).toContain("flex-nowrap");
    expect(form?.className).toContain("overflow-x-auto");
    expect(form?.className).toContain("md:grid");
    expect(form?.className).toContain("md:grid-cols-[1fr_220px_auto]");
  });
});
