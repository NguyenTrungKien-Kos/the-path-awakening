import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GmDialoguesManager } from "@/components/gm/gm-dialogues-manager";
import { GmItemsManager, type GmItemRow } from "@/components/gm/gm-items-manager";
import { GmMonstersManager } from "@/components/gm/gm-monsters-manager";
import {
  GmQuestsManager,
  type GmQuestRow,
} from "@/components/gm/gm-quests-manager";
import { GmConfirmDialog } from "@/components/gm/gm-ui";

const routerRefreshMock = vi.fn();
const routerPushMock = vi.fn();
const deleteGmItemMock = vi.fn();
const deleteSideQuestMock = vi.fn();
const deleteGmDialogueMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: routerRefreshMock,
    push: routerPushMock,
  }),
}));

vi.mock("@/app/actions/gm-item-actions", () => ({
  createGmItemAction: vi.fn(),
  updateGmItemAction: vi.fn(),
  deleteGmItemAction: (...args: unknown[]) => deleteGmItemMock(...args),
}));

vi.mock("@/app/actions/gm-quest-actions", () => ({
  createSideQuestAction: vi.fn(),
  updateGmQuestAction: vi.fn(),
  deleteSideQuestAction: (...args: unknown[]) => deleteSideQuestMock(...args),
}));

vi.mock("@/app/actions/gm-dialogue-actions", () => ({
  createGmDialogueAction: vi.fn(),
  updateGmDialogueAction: vi.fn(),
  deleteGmDialogueAction: (...args: unknown[]) => deleteGmDialogueMock(...args),
}));

vi.mock("@/app/actions/gm-monster-actions", () => ({
  updateGmMonsterAction: vi.fn(),
}));

const SAMPLE_ITEMS: GmItemRow[] = [
  {
    id: "item-sword-1",
    slug: "iron-longsword",
    name: "Iron Longsword",
    type: "WEAPON",
    lore: "A sturdy blade forged in Shivering Candle.",
    iconKey: "item-iron-sword",
    buyPrice: 150,
    sellPrice: 75,
    atkBonus: 14,
    defBonus: 0,
    hpRestore: 0,
    manaRestore: 0,
    isShopAvailable: true,
    shopNpcCode: "orin",
    isStoryProtected: false,
  },
];

const SAMPLE_QUESTS: GmQuestRow[] = [
  {
    id: "quest-sq5",
    code: "SQ5",
    sortOrder: 20,
    type: "SIDE",
    title: "Southern Woods Patrol",
    summary: "Clear spiders along the southern road.",
    description: "Patrol the southern road and defeat 4 spiders.",
    giverNpcCode: "orin",
    turnInNpcCode: "orin",
    minLevel: 5,
    prerequisiteQuestCode: null,
    objectiveType: "KILL_MONSTER",
    targetSlug: "spider",
    targetCount: 4,
    targetMap: "south_late_night",
    rewardCoin: 120,
    rewardExp: 180,
    rewardTitle: null,
  },
];

describe("Tiny Swords GM Confirm Dialog", () => {
  beforeEach(() => {
    routerRefreshMock.mockReset();
    routerPushMock.mockReset();
    deleteGmItemMock.mockReset();
    deleteSideQuestMock.mockReset();
    deleteGmDialogueMock.mockReset();
  });

  it("renders Tiny Swords banner panel, ribbon title, and locks close while pending", async () => {
    const onOpenChange = vi.fn();
    const onConfirm = vi.fn();

    const { rerender } = render(
      <GmConfirmDialog
        open={true}
        onOpenChange={onOpenChange}
        title="Delete Item"
        description='Confirm deleting item "Iron Longsword"?'
        confirmLabel="Delete Item"
        pendingLabel="Deleting..."
        isPending={false}
        onConfirm={onConfirm}
      />,
    );

    const dialogClasses = screen.getByRole("dialog").className.split(/\s+/);
    expect(dialogClasses).toEqual(
      expect.arrayContaining([
        "max-h-[90dvh]",
        "w-[calc(100vw-1rem)]",
        "overflow-y-auto",
        "overscroll-contain",
        "sm:max-w-md",
      ]),
    );
    expect(dialogClasses).not.toContain("max-h-[92vh]");

    const dialogPanel = document.querySelector(
      "[data-slot='dialog-content'] [data-slot='game-panel']",
    );
    expect(dialogPanel).toHaveAttribute("data-variant", "banner");
    expect(dialogPanel).toHaveClass("ts-mobile-frame");
    expect(
      document.querySelector("[data-slot='game-ribbon-title']"),
    ).toHaveTextContent("Delete Item");

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /^Cancel$/i }));
    expect(onOpenChange).toHaveBeenCalledWith(false);

    rerender(
      <GmConfirmDialog
        open={true}
        onOpenChange={onOpenChange}
        title="Delete Item"
        description='Confirm deleting item "Iron Longsword"?'
        confirmLabel="Delete Item"
        pendingLabel="Deleting..."
        isPending={true}
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByRole("button", { name: /^Cancel$/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /^Deleting\.\.\.$/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /^Close dialog$/i })).toBeDisabled();
  });

  it("opens Tiny Swords confirm dialog when deleting an item in GmItemsManager instead of window.confirm", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, "confirm");
    deleteGmItemMock.mockResolvedValueOnce({
      ok: true,
      message: 'Deleted item "Iron Longsword" (iron-longsword).',
    });

    render(
      <GmItemsManager
        items={SAMPLE_ITEMS}
        q=""
        type="ALL"
        shop="ALL"
        page={1}
        totalPages={1}
        totalCount={1}
      />,
    );

    await user.click(screen.getByRole("button", { name: /^Delete$/i }));
    expect(confirmSpy).not.toHaveBeenCalled();

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("Delete Item");
    expect(dialog).toHaveTextContent("Iron Longsword");
    expect(dialog).toHaveTextContent("iron-longsword");

    await user.click(screen.getByRole("button", { name: /^Cancel$/i }));
    expect(deleteGmItemMock).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^Delete$/i }));
    await user.click(screen.getByRole("button", { name: /^Delete Item$/i }));

    await waitFor(() => {
      expect(deleteGmItemMock).toHaveBeenCalledWith({ id: "item-sword-1" });
    });
    expect(screen.getByRole("status")).toHaveTextContent(
      'Deleted item "Iron Longsword" (iron-longsword).',
    );
    expect(routerRefreshMock).toHaveBeenCalledTimes(1);

    confirmSpy.mockRestore();
  });

  it("opens Tiny Swords confirm dialog when deleting a side quest in GmQuestsManager", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, "confirm");
    deleteSideQuestMock.mockResolvedValueOnce({
      ok: true,
      message: "Deleted side quest SQ5.",
    });

    render(<GmQuestsManager quests={SAMPLE_QUESTS} q="" type="ALL" />);

    expect(screen.getByText("KILL_MONSTER ×4")).toBeInTheDocument();
    expect(screen.getByText(/spider · South Late-Night Woods/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^Delete$/i }));
    expect(confirmSpy).not.toHaveBeenCalled();

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("Delete Side Quest");
    expect(dialog).toHaveTextContent("SQ5");

    await user.click(screen.getByRole("button", { name: /^Delete Quest$/i }));
    await waitFor(() => {
      expect(deleteSideQuestMock).toHaveBeenCalledWith({ id: "quest-sq5" });
    });
    expect(screen.getByRole("status")).toHaveTextContent(
      "Deleted side quest SQ5.",
    );

    confirmSpy.mockRestore();
  });

  it("opens Tiny Swords confirm dialog when deleting a dialogue in GmDialoguesManager", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, "confirm");
    deleteGmDialogueMock.mockResolvedValueOnce({
      ok: true,
      message: "Deleted dialogue #1.",
    });

    render(
      <GmDialoguesManager
        dialogues={[
          {
            id: "dlg-1",
            npcCode: "orin",
            npcName: "Blacksmith Orin",
            contextKey: "intro_greeting",
            stepOrder: 1,
            speaker: "Orin",
            portraitKey: "npc-orin",
            text: "The forge burns bright today.",
          },
        ]}
        npc="ALL"
        q=""
      />,
    );

    await user.click(screen.getByRole("button", { name: /^Delete$/i }));
    expect(confirmSpy).not.toHaveBeenCalled();

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("Delete Dialogue");
    expect(dialog).toHaveTextContent("intro_greeting");

    await user.click(screen.getByRole("button", { name: /^Delete Dialogue$/i }));
    await waitFor(() => {
      expect(deleteGmDialogueMock).toHaveBeenCalledWith({ id: "dlg-1" });
    });
    expect(screen.getByRole("status")).toHaveTextContent("Deleted dialogue #1.");

    confirmSpy.mockRestore();
  });
});

describe("GM Toolbar alignment and action button rows", () => {
  it("removes Filter/Reset buttons, keeps all fields in one non-scrolling row, and places Add New Item on the header row in GmItemsManager", () => {
    render(
      <GmItemsManager
        items={SAMPLE_ITEMS}
        q="iron"
        type="WEAPON"
        shop="SHOP"
        page={1}
        totalPages={1}
        totalCount={1}
      />,
    );

    expect(
      screen.queryByRole("button", { name: /^Filter$/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /^Reset$/i }),
    ).not.toBeInTheDocument();

    const addBtn = screen.getByRole("button", { name: /Add New Item/i });
    const searchInput = screen.getByLabelText(/Search items/i);
    const typeSelect = screen.getByRole("combobox", { name: /Item Type/i });
    const shopSelect = screen.getByRole("combobox", { name: /Shop/i });
    const form = searchInput.closest("form");

    expect(form).not.toBeNull();
    expect(form).not.toContainElement(addBtn);
    expect(form?.className).toContain("grid-cols-[minmax(0,1fr)_96px_78px]");
    expect(form?.className).toContain("md:grid-cols-[1fr_170px_155px]");
    expect(form?.className).not.toContain("overflow-x-auto");

    expect(searchInput.className).toContain("h-9");
    expect(typeSelect.className).toContain("data-[size=default]:h-9");
    expect(shopSelect.className).toContain("data-[size=default]:h-9");
    expect(addBtn.className).toContain("md:h-9");

    // Ensure Select is wrapped in a container div so flex gap-1.5 applies only between Label and control
    expect(typeSelect.parentElement?.parentElement?.className).toContain(
      "flex-col gap-1.5",
    );
    expect(shopSelect.parentElement?.parentElement?.className).toContain(
      "flex-col gap-1.5",
    );
  });

  it("removes Filter/Reset buttons, keeps quest fields in one non-scrolling row, and places Create Side Quest (SIDE) on the header row", () => {
    render(<GmQuestsManager quests={SAMPLE_QUESTS} q="cat" type="SIDE" />);

    expect(
      screen.queryByRole("button", { name: /^Filter$/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /^Reset$/i }),
    ).not.toBeInTheDocument();

    const createBtn = screen.getByRole("button", {
      name: /Create Side Quest \(SIDE\)/i,
    });
    const searchInput = screen.getByLabelText(/Search quests/i);
    const form = searchInput.closest("form");

    expect(form).not.toBeNull();
    expect(form).not.toContainElement(createBtn);
    expect(form?.className).toContain("grid-cols-[minmax(0,1fr)_120px]");
    expect(form?.className).toContain("md:grid-cols-[1fr_200px]");
    expect(form?.className).not.toContain("overflow-x-auto");

    const typeSelect = screen.getByRole("combobox", { name: /Quest Type/i });
    expect(typeSelect.className).toContain("data-[size=default]:h-9");
    expect(typeSelect.parentElement?.parentElement?.className).toContain(
      "flex-col gap-1.5",
    );
  });

  it("removes Search/Reset buttons, fits dialogue search and Characters dropdown on one non-scrolling row, and debounces search", async () => {
    const user = userEvent.setup();
    render(<GmDialoguesManager dialogues={[]} npc="ALL" q="" />);

    expect(
      screen.queryByRole("navigation", { name: /Filter by NPC/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /^All NPCs$/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^Search$/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /^Reset$/i }),
    ).not.toBeInTheDocument();

    const addBtn = screen.getByRole("button", { name: /Add Dialogue Line/i });
    const searchInput = screen.getByLabelText(
      /Search by context or dialogue text/i,
    );
    const charactersSelect = screen.getByRole("combobox", {
      name: /^Characters$/i,
    });
    const form = searchInput.closest("form");

    expect(form).not.toBeNull();
    expect(form).toContainElement(searchInput);
    expect(form).toContainElement(charactersSelect);
    expect(form).not.toContainElement(addBtn);
    expect(form?.className).toContain("grid-cols-[minmax(0,1fr)_124px]");
    expect(form?.className).toContain("md:grid-cols-[1fr_200px]");
    expect(form?.className).not.toContain("overflow-x-auto");
    expect(searchInput.className).toContain("h-9");
    expect(charactersSelect.className).toContain("data-[size=default]:h-9");
    expect(charactersSelect.parentElement?.parentElement?.className).toContain(
      "flex-col gap-1.5",
    );
    expect(charactersSelect).toHaveTextContent("All Characters");
    expect(addBtn.className).toContain("md:h-9");

    await user.type(searchInput, "forge");
    await user.click(charactersSelect);

    expect(
      screen.getByRole("option", { name: /^All Characters$/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: /^Village Elder$/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /^Luna$/i })).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: /^Healer Bloomer$/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: /^Guard Gareth$/i }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("option", { name: /^Blacksmith Orin$/i }),
    );
    expect(routerPushMock).toHaveBeenCalledWith(
      "/gm/dialogues?npc=orin&q=forge",
    );
  });

  it("transforms Items and Dialogues tables into single-DOM responsive cards on < md via pure CSS", () => {
    const { unmount } = render(
      <GmItemsManager
        items={SAMPLE_ITEMS}
        q=""
        type="ALL"
        shop="ALL"
        page={1}
        totalPages={1}
        totalCount={1}
      />,
    );

    expect(screen.getAllByText("Iron Longsword")).toHaveLength(1);
    const itemsTable = document.querySelector("table");
    expect(itemsTable?.className).toContain("block");
    expect(itemsTable?.className).toContain("md:table");
    expect(itemsTable?.querySelector("thead")?.className).toContain(
      "hidden md:table-header-group",
    );
    expect(itemsTable?.querySelector("tbody")?.className).toContain(
      "md:table-row-group",
    );
    const itemLabels = Array.from(
      itemsTable?.querySelectorAll("tbody td[data-label]") ?? [],
    ).map((cell) => cell.getAttribute("data-label"));
    expect(itemLabels).toEqual(["Type", "Price", "Stats", "Shop NPC"]);
    for (const cell of itemsTable?.querySelectorAll("tbody td[data-label]") ??
      []) {
      expect(cell.className).toContain("before:content-[attr(data-label)]");
      expect(cell.className).toContain("md:before:content-none");
    }

    unmount();

    render(
      <GmDialoguesManager
        dialogues={[
          {
            id: "dlg-1",
            npcCode: "orin",
            npcName: "Blacksmith Orin",
            contextKey: "intro_greeting",
            stepOrder: 1,
            speaker: "Orin",
            portraitKey: "npc-orin",
            text: "The forge burns bright today.",
          },
        ]}
        npc="ALL"
        q=""
      />,
    );

    expect(screen.getAllByText("The forge burns bright today.")).toHaveLength(
      1,
    );
    const dialoguesTable = document.querySelector("table");
    expect(dialoguesTable?.className).toContain("block");
    expect(dialoguesTable?.className).toContain("md:table");
    const dialogueLabels = Array.from(
      dialoguesTable?.querySelectorAll("tbody td[data-label]") ?? [],
    ).map((cell) => cell.getAttribute("data-label"));
    expect(dialogueLabels).toEqual(["Context", "Step", "Dialogue"]);
  });

  it("renders GmMonstersManager 5-stat grid as 2 columns on mobile and 5 columns on sm+", () => {
    render(
      <GmMonstersManager
        monsters={[
          {
            id: "mon-1",
            slug: "green-slime",
            name: "Green Slime",
            category: "SLIME",
            lore: "A viscous slime lurking near Shivering Candle.",
            spriteKey: "monster-green-slime",
            habitatMap: "east_late_night",
            level: 3,
            maxHp: 60,
            atk: 9,
            def: 3,
            speed: 80,
            expReward: 25,
            coinMin: 5,
            coinMax: 10,
            isBoss: false,
          },
        ]}
        q=""
        category="ALL"
      />,
    );

    const statsList = document.querySelector("dl");
    expect(statsList).not.toBeNull();
    expect(statsList?.className).toContain("grid-cols-2");
    expect(statsList?.className).toContain("sm:grid-cols-5");
    expect(statsList?.className).not.toContain("grid-cols-3");

    const coinLabel = screen.getByText("Coin");
    const coinCell = coinLabel.closest("div");
    expect(coinCell?.className).toContain("col-span-2");
    expect(coinCell?.className).toContain("sm:col-span-1");
  });
});
