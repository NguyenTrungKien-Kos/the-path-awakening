import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  type InventoryItemEntry,
  InventoryPanel,
} from "@/components/game/inventory-panel";

const toggleEquipItemActionMock = vi.fn();
const consumeItemActionMock = vi.fn();

vi.mock("@/app/actions/gameplay-actions", () => ({
  toggleEquipItemAction: (...args: unknown[]) =>
    toggleEquipItemActionMock(...args),
  consumeItemAction: (...args: unknown[]) => consumeItemActionMock(...args),
}));

const SAMPLE_ITEMS: readonly InventoryItemEntry[] = [
  {
    saveInventoryId: "inv-rusty",
    itemId: "item-rusty",
    slug: "rusty-sword",
    name: "Rusty Sword",
    type: "WEAPON",
    lore: "An old steel blade carried by the guards of Shivering Candle.",
    iconKey: "item-rusty-sword",
    quantity: 1,
    isEquipped: true,
    infusedPathway: "NONE",
    atkBonus: 6,
    defBonus: 0,
    hpRestore: 0,
    manaRestore: 0,
  },
  {
    saveInventoryId: "inv-longsword",
    itemId: "item-longsword",
    slug: "iron-longsword",
    name: "Iron Longsword",
    type: "WEAPON",
    lore: "Re-forged by blacksmith Orin from northern iron ore.",
    iconKey: "item-iron-longsword",
    quantity: 1,
    isEquipped: false,
    infusedPathway: "NONE",
    atkBonus: 14,
    defBonus: 0,
    hpRestore: 0,
    manaRestore: 0,
  },
  {
    saveInventoryId: "inv-hp",
    itemId: "item-hp",
    slug: "hp-potion",
    name: "HP Potion",
    type: "POTION",
    lore: "A crimson draught that seals wounds the moment it is drunk.",
    iconKey: "item-hp-potion",
    quantity: 3,
    isEquipped: false,
    infusedPathway: "NONE",
    atkBonus: 0,
    defBonus: 0,
    hpRestore: 50,
    manaRestore: 0,
  },
];

describe("InventoryPanel", () => {
  beforeEach(() => {
    toggleEquipItemActionMock.mockReset();
    consumeItemActionMock.mockReset();
  });

  it("shows empty inspector panel initially, enlarges clicked item with Lore & stats, and handles equip/consume", async () => {
    const onItemToggledMock = vi.fn();
    const onItemConsumedMock = vi.fn();

    toggleEquipItemActionMock.mockResolvedValueOnce({
      ok: true,
      saveSlotId: "save-1",
      saveInventoryId: "inv-longsword",
      itemSlug: "iron-longsword",
      itemType: "WEAPON",
      isEquipped: true,
    });

    consumeItemActionMock.mockResolvedValueOnce({
      ok: true,
      saveSlotId: "save-1",
      saveInventoryId: "inv-hp",
      remainingQuantity: 2,
      hp: 100,
      mana: 60,
      hpRestored: 30,
      manaRestored: 0,
    });

    render(
      <InventoryPanel
        open={true}
        saveSlotId="save-1"
        characterName="Kael"
        pathway="FLAMUS"
        level={3}
        baseAtk={16}
        baseDef={9}
        maxHp={136}
        maxMana={76}
        items={SAMPLE_ITEMS}
        onItemToggled={onItemToggledMock}
        onItemConsumed={onItemConsumedMock}
        onClose={vi.fn()}
      />,
    );

    // Effective stats reflect equipped rusty-sword (16 + 6 = 22 ATK)
    expect(screen.getByText("ATK 22")).toBeInTheDocument();
    expect(screen.getByText("DEF 9")).toBeInTheDocument();
    expect(screen.queryByText("Lv.3")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Equipment & Inventory" })).toBeInTheDocument();
    expect(screen.queryByText(/Kael/)).not.toBeInTheDocument();
    const inventoryPanel = screen
      .getByRole("dialog")
      .querySelector("[data-slot='game-panel']");
    expect(inventoryPanel).toHaveAttribute("data-variant", "wood-table");
    expect(inventoryPanel).toHaveClass("ts-mobile-frame", "min-w-0", "overflow-hidden");
    expect(inventoryPanel).not.toHaveClass("ts-modal-zoom");
    expect(inventoryPanel).not.toHaveClass("[@media(max-height:500px)]:w-[56rem]");
    expect(screen.getByRole("dialog")).toHaveClass(
      "overflow-x-hidden",
      "overflow-y-hidden",
      "[@media(max-height:500px)]:w-[min(38rem,82vw)]",
      "[@media(max-height:500px)]:max-w-[82vw]",
      "[@media(max-height:500px)]:max-h-[90dvh]",
    );
    expect(screen.queryByAltText("Kael avatar")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close dialog" })).toBeInTheDocument();
    expect(screen.queryByTitle("Equipped")).not.toBeInTheDocument();
    const rustySlot = screen.getByRole("button", {
      name: "Select Rusty Sword",
    });
    expect(rustySlot).not.toHaveTextContent("E");
    const longswordSlot = screen.getByRole("button", {
      name: "Select Iron Longsword",
    });
    expect(longswordSlot).toHaveAttribute("data-slot", "game-slot-frame");
    expect(longswordSlot).toHaveAttribute("data-variant", "wood-table");
    expect(longswordSlot).toHaveClass(
      "aspect-square",
      "h-auto",
      "[@media(max-height:500px)]:size-8",
    );
    expect(longswordSlot).not.toHaveClass("[@media(max-height:500px)]:h-8");
    expect(longswordSlot.querySelector("img")).toHaveClass("size-full", "object-contain");

    const bagGrid = screen.getByRole("grid", { name: "Inventory grid" });
    expect(bagGrid).toHaveClass("[@media(max-height:500px)]:w-fit");
    const bagGridScroll = screen.getByTestId("bag-grid-scroll");
    expect(bagGridScroll).toContainElement(bagGrid);
    expect(bagGridScroll).toHaveClass(
      "overflow-x-hidden",
      "overflow-y-auto",
      "overscroll-contain",
    );
    const gridLayout = bagGrid.closest(".grid.gap-4");
    expect(gridLayout).toHaveClass(
      "sm:grid-cols-[1.1fr_0.9fr]",
      "[@media(max-height:500px)]:grid-cols-[auto_minmax(0,1fr)]",
      "overflow-x-hidden",
      "overflow-y-hidden",
    );
    expect(gridLayout).not.toHaveClass("[@media(max-height:500px)]:overflow-y-auto");
    const inspectorAside = screen.getByLabelText("Selected item details");
    expect(inspectorAside).toHaveClass("overflow-hidden");
    expect(inspectorAside).not.toHaveClass("overflow-y-auto");
    expect(
      inspectorAside.querySelector("[data-slot='game-panel']"),
    ).toHaveClass("overflow-hidden");

    // Adjacent inspector panel starts empty
    expect(
      screen.getByText(/Select an item from the bag grid to enlarge its sprite/i),
    ).toBeInTheDocument();

    // Click unequipped weapon -> enlarges image, displays Lore + stats, equips
    fireEvent.click(
      screen.getByRole("button", { name: "Select Iron Longsword" }),
    );
    expect(
      screen
        .getByAltText("Enlarged Iron Longsword")
        .closest("[data-slot='game-slot-frame']"),
    ).toHaveClass("size-20", "[@media(max-height:500px)]:size-10");
    expect(screen.getByAltText("Enlarged Iron Longsword")).toHaveClass(
      "size-full",
      "object-contain",
    );
    expect(
      screen.getByText("Re-forged by blacksmith Orin from northern iron ore."),
    ).toBeInTheDocument();
    expect(screen.getByText("+14 ATK")).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Equip" }));
    });

    expect(toggleEquipItemActionMock).toHaveBeenCalledWith({
      saveSlotId: "save-1",
      saveInventoryId: "inv-longsword",
    });
    expect(onItemToggledMock).toHaveBeenCalledWith({
      saveInventoryId: "inv-longsword",
      itemType: "WEAPON",
      isEquipped: true,
    });

    // Click potion -> displays +50 HP and consumes via consumeItemAction
    fireEvent.click(
      screen.getByRole("button", { name: "Select HP Potion" }),
    );
    expect(screen.getByAltText("Enlarged HP Potion")).toBeInTheDocument();
    expect(screen.getByText("+50 HP")).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Use" }));
    });

    expect(consumeItemActionMock).toHaveBeenCalledWith({
      saveSlotId: "save-1",
      saveInventoryId: "inv-hp",
    });
    expect(onItemConsumedMock).toHaveBeenCalledWith({
      saveInventoryId: "inv-hp",
      remainingQuantity: 2,
      hp: 100,
      mana: 60,
    });
  });

  it("keeps the Equip/Unequip footer shrink-0 and unclipped for stat-rich infused items like Pathway Blade", () => {
    const pathwayBlade: InventoryItemEntry = {
      saveInventoryId: "inv-pathway-blade",
      itemId: "item-pathway-blade",
      slug: "pathway-blade",
      name: "Pathway Blade",
      type: "WEAPON",
      lore: "A Knight's Blade fused with a purified crystal holding a Mythic Spark, glowing with the elemental resonance of its wielder.",
      iconKey: "item-pathway-blade",
      quantity: 1,
      isEquipped: true,
      infusedPathway: "FLAMUS",
      atkBonus: 38,
      defBonus: 4,
      hpRestore: 0,
      manaRestore: 0,
    };

    render(
      <InventoryPanel
        open={true}
        saveSlotId="save-1"
        characterName="Kael"
        pathway="FLAMUS"
        baseAtk={16}
        baseDef={9}
        maxHp={136}
        maxMana={76}
        items={[pathwayBlade]}
        onClose={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Select Pathway Blade" }));

    expect(screen.getByText("+38 ATK")).toBeInTheDocument();
    expect(screen.getByText("+4 DEF")).toBeInTheDocument();
    expect(screen.getByText("Infused Flamus (+Fire)")).toBeInTheDocument();

    const actionFooter = screen.getByTestId("inspector-action-footer");
    expect(actionFooter).toHaveClass("shrink-0");
    const unequipBtn = screen.getByRole("button", { name: "Unequip" });
    expect(actionFooter).toContainElement(unequipBtn);
    expect(unequipBtn).toHaveClass("min-h-9", "[@media(max-height:500px)]:min-h-7");
  });
});
