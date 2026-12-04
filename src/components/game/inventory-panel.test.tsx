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
    name: "Kiếm Rỉ Sét",
    type: "WEAPON",
    lore: "Thanh kiếm thép cũ kỹ của lính canh Shivering Candle.",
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
    name: "Trường Kiếm Sắt",
    type: "WEAPON",
    lore: "Được thợ rèn Orin tôi luyện lại từ quặng sắt phương Bắc.",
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
    name: "Thuốc Hồi Máu",
    type: "POTION",
    lore: "Dung dịch sắc đỏ lập tức khép miệng vết thương khi uống.",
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

    // Adjacent inspector panel starts empty
    expect(
      screen.getByText(/Chọn một vật phẩm trong lưới túi đồ để phóng lớn/i),
    ).toBeInTheDocument();

    // Click unequipped weapon -> enlarges image, displays Lore + stats, equips
    fireEvent.click(
      screen.getByRole("button", { name: "Chọn Trường Kiếm Sắt" }),
    );
    expect(
      screen.getByAltText("Phóng lớn Trường Kiếm Sắt"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Được thợ rèn Orin tôi luyện lại từ quặng sắt phương Bắc."),
    ).toBeInTheDocument();
    expect(screen.getByText("+14 ATK")).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Trang bị" }));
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
      screen.getByRole("button", { name: "Chọn Thuốc Hồi Máu" }),
    );
    expect(screen.getByAltText("Phóng lớn Thuốc Hồi Máu")).toBeInTheDocument();
    expect(screen.getByText("+50 HP")).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Sử dụng" }));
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
});
