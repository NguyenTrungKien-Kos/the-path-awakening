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
        totalCount={7}
        tabCounts={{ monsters: 7, items: 16 }}
      />,
    );

    const monstersTab = screen.getByRole("link", { name: /Monsters/i });
    const itemsTab = screen.getByRole("link", { name: /Items/i });
    expect(monstersTab).toHaveAttribute("aria-current", "page");
    expect(itemsTab).toHaveAttribute("href", "/codex?tab=items");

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
        totalCount={1}
        tabCounts={{ monsters: 7, items: 16 }}
      />,
    );

    expect(screen.getByLabelText("Item Type")).toBeInTheDocument();
    expect(screen.getByText("1 matching entries")).toBeInTheDocument();

    const resetLink = screen.getByRole("link", { name: /Clear Filters/i });
    expect(resetLink).toHaveAttribute("href", "/codex?tab=items");
  });
});
