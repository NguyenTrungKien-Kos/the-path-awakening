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

    await user.type(searchInput, "Goblin{Enter}");

    expect(pushMock).toHaveBeenCalledWith("/codex?q=Goblin", {
      scroll: false,
    });
  });

  it("omits Search and Clear Filters buttons even when query or category filter is active", () => {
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
    expect(
      screen.queryByRole("button", { name: /^Search$/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Clear Filters/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Clear Filters/i }),
    ).not.toBeInTheDocument();
  });

  it("fits search and category filter fields on one non-scrolling row on mobile and avoids overflowing tabs", () => {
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
    expect(form?.className).toContain("grid-cols-[minmax(0,1fr)_124px]");
    expect(form?.className).toContain("md:grid-cols-[1fr_220px]");
    expect(form?.className).not.toContain("overflow-x-auto");
  });
});
