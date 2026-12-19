import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GmDialoguesManager } from "@/components/gm/gm-dialogues-manager";
import { GmItemsManager, type GmItemRow } from "@/components/gm/gm-items-manager";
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

    const dialogPanel = document.querySelector(
      "[data-slot='dialog-content'] [data-slot='game-panel']",
    );
    expect(dialogPanel).toHaveAttribute("data-variant", "banner");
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
