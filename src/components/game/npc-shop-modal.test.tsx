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
    name: "Thuốc Hồi Máu",
    type: "POTION",
    lore: "Khép miệng vết thương nhanh chóng.",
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
    name: "Thuốc Giải Độc Dịch",
    type: "POTION",
    lore: "Trung hòa độc dịch của Slime.",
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
      itemName: "Thuốc Hồi Máu",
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
    expect(screen.getByText(/Đang có: 1/i)).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Tăng số lượng Thuốc Hồi Máu" }),
    );
    expect(screen.getByRole("button", { name: "Mua (30)" })).toBeEnabled();

    fireEvent.click(
      screen.getByRole("button", { name: "Tăng số lượng Thuốc Giải Độc Dịch" }),
    );
    expect(screen.getByRole("button", { name: "Thiếu Coin (50)" })).toBeDisabled();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Mua (30)" }));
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
    expect(screen.getByRole("status")).toHaveTextContent("Đã mua 2× Thuốc Hồi Máu");
  });
});
