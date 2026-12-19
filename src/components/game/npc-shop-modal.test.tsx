import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  NpcShopModal,
  type ShopItemData,
} from "@/components/game/npc-shop-modal";

const buyNpcItemActionMock = vi.fn();

vi.mock("@/app/actions/gameplay-actions", () => ({
  buyNpcItemAction: (...args: unknown[]) => buyNpcItemActionMock(...args),
}));

const SHOP_ITEMS: readonly ShopItemData[] = [
  {
    id: "item-hp",
    slug: "hp-potion",
    name: "HP Potion",
    type: "POTION",
    lore: "Seals wounds swiftly.",
    iconKey: "item-hp-potion",
    buyPrice: 15,
    atkBonus: 0,
    defBonus: 0,
    hpRestore: 50,
    manaRestore: 0,
  },
  {
    id: "item-antidote",
    slug: "plague-antidote",
    name: "Plague Antidote",
    type: "POTION",
    lore: "Neutralizes Slime venom.",
    iconKey: "item-plague-antidote",
    buyPrice: 25,
    atkBonus: 0,
    defBonus: 0,
    hpRestore: 30,
    manaRestore: 15,
  },
];

describe("NpcShopModal", () => {
  beforeEach(() => {
    buyNpcItemActionMock.mockReset();
  });

  it("adjusts quantity, prevents unaffordable purchase, and calls buyNpcItemAction", async () => {
    const onPurchasedMock = vi.fn();
    buyNpcItemActionMock.mockResolvedValueOnce({
      ok: true,
      saveSlotId: "save-1",
      saveInventoryId: "inv-hp",
      itemSlug: "hp-potion",
      itemName: "HP Potion",
      quantity: 2,
      unitPrice: 15,
      totalCost: 30,
      remainingCoin: 10,
    });

    render(
      <NpcShopModal
        open={true}
        saveSlotId="save-1"
        npcCode="bloomer"
        npcName="Bloomer"
        playerCoin={40}
        items={SHOP_ITEMS}
        ownedQuantities={{ "hp-potion": 1 }}
        onPurchased={onPurchasedMock}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText("40 Coin")).toBeInTheDocument();
    expect(screen.getByText(/Owned: 1/i)).toBeInTheDocument();
    expect(
      screen.getByRole("dialog").querySelector("[data-slot='game-panel']"),
    ).toHaveAttribute("data-variant", "wood-table");
    expect(screen.queryByRole("img", { name: "Bloomer" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Leave Shop" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close dialog" })).toBeInTheDocument();

    const incBtn = screen.getByRole("button", {
      name: "Increase quantity for HP Potion",
    });
    const decBtn = screen.getByRole("button", {
      name: "Decrease quantity for HP Potion",
    });
    expect(incBtn).toHaveClass(
      "h-9",
      "w-9",
      "[@media(pointer:coarse)]:h-10",
      "[@media(pointer:coarse)]:w-10",
    );
    expect(decBtn).toHaveClass(
      "h-9",
      "w-9",
      "[@media(pointer:coarse)]:h-10",
      "[@media(pointer:coarse)]:w-10",
    );
    expect(incBtn.closest("ul")).toHaveClass("max-h-[48dvh]");

    fireEvent.click(incBtn);
    expect(screen.getByRole("button", { name: "Buy (30)" })).toBeEnabled();

    fireEvent.click(
      screen.getByRole("button", { name: "Increase quantity for Plague Antidote" }),
    );
    expect(screen.getByRole("button", { name: "Not Enough Coin (50)" })).toBeDisabled();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Buy (30)" }));
    });

    expect(buyNpcItemActionMock).toHaveBeenCalledWith({
      saveSlotId: "save-1",
      npcCode: "bloomer",
      itemSlug: "hp-potion",
      quantity: 2,
    });
    expect(onPurchasedMock).toHaveBeenCalledWith(
      expect.objectContaining({
        itemSlug: "hp-potion",
        quantity: 2,
        remainingCoin: 10,
      }),
    );
    expect(screen.getByRole("status")).toHaveTextContent("Purchased 2× HP Potion");
  });
});
