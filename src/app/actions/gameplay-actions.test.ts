import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  awakenPathwayAction,
  buyNpcItemAction,
  comeBackToVillageAction,
  consumeItemAction,
  saveCheckpointAction,
  toggleEquipItemAction,
} from "@/app/actions/gameplay-actions";
import { ForbiddenError, UnauthorizedError } from "@/lib/dal";
import { VILLAGE_SPAWN } from "@/lib/validations/gameplay";

const requireUserMock = vi.fn();
const requireOwnedSaveSlotMock = vi.fn();
const revalidatePathMock = vi.fn();
const transactionMock = vi.fn();
const saveSlotUpdateManyMock = vi.fn();

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}));

vi.mock("@/lib/dal", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/dal")>();
  return {
    ...actual,
    requireUser: (...args: unknown[]) => requireUserMock(...args),
    requireOwnedSaveSlot: (...args: unknown[]) =>
      requireOwnedSaveSlotMock(...args),
  };
});

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: (...args: unknown[]) => transactionMock(...args),
    saveSlot: {
      updateMany: (...args: unknown[]) => saveSlotUpdateManyMock(...args),
    },
  },
}));

const BASE_SAVE = {
  id: "save-1",
  userId: "user-1",
  slotNumber: 1,
  characterName: "Kael",
  pathway: "NONE" as const,
  level: 1,
  exp: 0,
  hp: 100,
  maxHp: 100,
  mana: 60,
  maxMana: 60,
  baseAtk: 10,
  baseDef: 5,
  coin: 100,
  currentMap: "shivering_candle",
  posX: 240,
  posY: 192,
  hasCompletedIntro: true,
  isWorldPurified: false,
  title: null,
  playTimeSeconds: 60,
};

describe("gameplay-actions", () => {
  beforeEach(() => {
    requireUserMock.mockReset();
    requireOwnedSaveSlotMock.mockReset();
    revalidatePathMock.mockReset();
    transactionMock.mockReset();
    saveSlotUpdateManyMock.mockReset();
  });

  it("rejects unauthenticated callers via requireUser() across all gameplay actions", async () => {
    requireUserMock.mockRejectedValue(new UnauthorizedError());

    await expect(
      awakenPathwayAction({ saveSlotId: "save-1", pathway: "FLAMUS" }),
    ).rejects.toThrow(UnauthorizedError);
    await expect(
      saveCheckpointAction({
        saveSlotId: "save-1",
        currentMap: "shivering_candle",
        posX: 240,
        posY: 192,
        hp: 100,
        mana: 60,
      }),
    ).rejects.toThrow(UnauthorizedError);
    await expect(
      toggleEquipItemAction({ saveSlotId: "save-1", saveInventoryId: "inv-1" }),
    ).rejects.toThrow(UnauthorizedError);
    await expect(
      consumeItemAction({ saveSlotId: "save-1", saveInventoryId: "inv-1" }),
    ).rejects.toThrow(UnauthorizedError);
    await expect(
      buyNpcItemAction({
        saveSlotId: "save-1",
        npcCode: "bloomer",
        itemSlug: "hp-potion",
        quantity: 1,
      }),
    ).rejects.toThrow(UnauthorizedError);
    await expect(
      comeBackToVillageAction({ saveSlotId: "save-1" }),
    ).rejects.toThrow(UnauthorizedError);
  });

  it("blocks IDOR attempts when save slot does not belong to session user", async () => {
    requireUserMock.mockResolvedValue({ id: "user-attacker", role: "PLAYER" });
    requireOwnedSaveSlotMock.mockRejectedValue(
      new ForbiddenError("Save slot not found or access denied"),
    );

    await expect(
      awakenPathwayAction({ saveSlotId: "save-victim", pathway: "AQUAMUS" }),
    ).rejects.toThrow(ForbiddenError);
    await expect(
      buyNpcItemAction({
        saveSlotId: "save-victim",
        npcCode: "orin",
        itemSlug: "iron-longsword",
        quantity: 1,
      }),
    ).rejects.toThrow(ForbiddenError);
    await expect(
      comeBackToVillageAction({ saveSlotId: "save-victim" }),
    ).rejects.toThrow(ForbiddenError);
  });

  describe("awakenPathwayAction", () => {
    it("awakens a Pathway once and unlocks MQ1", async () => {
      requireUserMock.mockResolvedValue({ id: "user-1", role: "PLAYER" });
      requireOwnedSaveSlotMock.mockResolvedValue({ ...BASE_SAVE });

      const tx = {
        saveSlot: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
        quest: {
          findUnique: vi.fn().mockResolvedValue({ id: "quest-mq1" }),
        },
        saveQuest: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
      };
      transactionMock.mockImplementation(
        async (cb: (client: typeof tx) => unknown) => cb(tx),
      );

      const result = await awakenPathwayAction({
        saveSlotId: "save-1",
        pathway: "FLAMUS",
      });

      expect(result).toEqual({
        ok: true,
        saveSlotId: "save-1",
        pathway: "FLAMUS",
        unlockedQuestCode: "MQ1",
      });
      expect(tx.saveSlot.updateMany).toHaveBeenCalledWith({
        where: {
          id: "save-1",
          userId: "user-1",
          pathway: "NONE",
          hasCompletedIntro: true,
        },
        data: { pathway: "FLAMUS" },
      });
      expect(tx.saveQuest.updateMany).toHaveBeenCalledWith({
        where: {
          saveSlotId: "save-1",
          questId: "quest-mq1",
          status: "LOCKED",
        },
        data: { status: "AVAILABLE" },
      });
    });

    it("rejects awakening a second time once a Pathway is already chosen", async () => {
      requireUserMock.mockResolvedValue({ id: "user-1", role: "PLAYER" });
      requireOwnedSaveSlotMock.mockResolvedValue({
        ...BASE_SAVE,
        pathway: "BLOOMUS",
      });

      const result = await awakenPathwayAction({
        saveSlotId: "save-1",
        pathway: "FLAMUS",
      });

      expect(result).toEqual({
        ok: false,
        error: "This character has already awakened a Pathway and cannot choose again.",
      });
      expect(transactionMock).not.toHaveBeenCalled();
    });
  });

  describe("saveCheckpointAction", () => {
    it("syncs position, HP/Mana, Coin, EXP level-ups, and unlocks eligible SIDE quests", async () => {
      requireUserMock.mockResolvedValue({ id: "user-1", role: "PLAYER" });
      requireOwnedSaveSlotMock.mockResolvedValue({ ...BASE_SAVE });

      const tx = {
        saveSlot: {
          findFirst: vi.fn().mockResolvedValue({
            ...BASE_SAVE,
            level: 1,
            exp: 50,
            hp: 70,
            mana: 30,
            coin: 25,
            playTimeSeconds: 100,
          }),
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
        quest: {
          findMany: vi.fn().mockResolvedValue([{ id: "q-sq2" }]),
        },
        saveQuest: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
      };
      transactionMock.mockImplementation(
        async (cb: (client: typeof tx) => unknown) => cb(tx),
      );

      const result = await saveCheckpointAction({
        saveSlotId: "save-1",
        currentMap: "east_late_night",
        posX: 312,
        posY: 164,
        hp: 70,
        mana: 30,
        coinGained: 15,
        expGained: 40,
        playTimeDeltaSeconds: 30,
      });

      expect(result).toEqual({
        ok: true,
        saveSlotId: "save-1",
        currentMap: "east_late_night",
        posX: 312,
        posY: 164,
        level: 2,
        exp: 10,
        hp: 118,
        maxHp: 118,
        mana: 68,
        maxMana: 68,
        baseAtk: 13,
        baseDef: 7,
        coin: 40,
        playTimeSeconds: 130,
        levelsGained: 1,
      });
      expect(tx.saveQuest.updateMany).toHaveBeenCalledWith({
        where: {
          saveSlotId: "save-1",
          questId: { in: ["q-sq2"] },
          status: "LOCKED",
        },
        data: { status: "AVAILABLE" },
      });
      expect(revalidatePathMock).not.toHaveBeenCalled();
    });

    it("uses fast-path updateMany without $transaction when coinGained and expGained are 0, and only revalidates /saves when requested", async () => {
      requireUserMock.mockResolvedValue({ id: "user-1", role: "PLAYER" });
      requireOwnedSaveSlotMock.mockResolvedValue({ ...BASE_SAVE });
      saveSlotUpdateManyMock.mockResolvedValue({ count: 1 });

      const bgResult = await saveCheckpointAction({
        saveSlotId: "save-1",
        currentMap: "shivering_candle",
        posX: 256,
        posY: 204,
        hp: 95,
        mana: 50,
        playTimeDeltaSeconds: 5,
      });

      expect(transactionMock).not.toHaveBeenCalled();
      expect(saveSlotUpdateManyMock).toHaveBeenCalledWith({
        where: {
          id: "save-1",
          userId: "user-1",
        },
        data: {
          currentMap: "shivering_candle",
          posX: 256,
          posY: 204,
          hp: 95,
          mana: 50,
          playTimeSeconds: { increment: 5 },
        },
      });
      expect(revalidatePathMock).not.toHaveBeenCalled();
      expect(bgResult).toEqual({
        ok: true,
        saveSlotId: "save-1",
        currentMap: "shivering_candle",
        posX: 256,
        posY: 204,
        level: 1,
        exp: 0,
        hp: 95,
        maxHp: 100,
        mana: 50,
        maxMana: 60,
        baseAtk: 10,
        baseDef: 5,
        coin: 100,
        playTimeSeconds: 65,
        levelsGained: 0,
      });

      const exitResult = await saveCheckpointAction({
        saveSlotId: "save-1",
        currentMap: "shivering_candle",
        posX: 260,
        posY: 204,
        hp: 95,
        mana: 50,
        revalidateSaves: true,
      });

      expect(exitResult.ok).toBe(true);
      expect(revalidatePathMock).toHaveBeenCalledWith("/saves");
    });
  });

  describe("toggleEquipItemAction", () => {
    it("equips a WEAPON and unequips previously equipped weapon of the same type", async () => {
      requireUserMock.mockResolvedValue({ id: "user-1", role: "PLAYER" });
      requireOwnedSaveSlotMock.mockResolvedValue({ ...BASE_SAVE });

      const tx = {
        saveInventory: {
          findFirst: vi.fn().mockResolvedValue({
            id: "inv-longsword",
            saveSlotId: "save-1",
            quantity: 1,
            isEquipped: false,
            item: { slug: "iron-longsword", type: "WEAPON" },
          }),
          findMany: vi.fn().mockResolvedValue([
            { id: "inv-rusty", item: { type: "WEAPON" } },
            { id: "inv-tunic", item: { type: "ARMOR" } },
          ]),
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
      };
      transactionMock.mockImplementation(
        async (cb: (client: typeof tx) => unknown) => cb(tx),
      );

      const result = await toggleEquipItemAction({
        saveSlotId: "save-1",
        saveInventoryId: "inv-longsword",
      });

      expect(result).toEqual({
        ok: true,
        saveSlotId: "save-1",
        saveInventoryId: "inv-longsword",
        itemSlug: "iron-longsword",
        itemType: "WEAPON",
        isEquipped: true,
      });
      expect(tx.saveInventory.updateMany).toHaveBeenNthCalledWith(1, {
        where: { id: { in: ["inv-rusty"] }, saveSlotId: "save-1" },
        data: { isEquipped: false },
      });
      expect(tx.saveInventory.updateMany).toHaveBeenNthCalledWith(2, {
        where: { id: "inv-longsword", saveSlotId: "save-1" },
        data: { isEquipped: true },
      });
    });

    it("rejects equipping non-gear items like POTION", async () => {
      requireUserMock.mockResolvedValue({ id: "user-1", role: "PLAYER" });
      requireOwnedSaveSlotMock.mockResolvedValue({ ...BASE_SAVE });

      const tx = {
        saveInventory: {
          findFirst: vi.fn().mockResolvedValue({
            id: "inv-potion",
            saveSlotId: "save-1",
            quantity: 2,
            isEquipped: false,
            item: { slug: "hp-potion", type: "POTION" },
          }),
        },
      };
      transactionMock.mockImplementation(
        async (cb: (client: typeof tx) => unknown) => cb(tx),
      );

      const result = await toggleEquipItemAction({
        saveSlotId: "save-1",
        saveInventoryId: "inv-potion",
      });

      expect(result).toEqual({
        ok: false,
        error: "Only weapons or armor can be equipped.",
      });
    });
  });

  describe("consumeItemAction", () => {
    it("consumes a potion, clamps HP/Mana to max, and deletes row when last bottle is used", async () => {
      requireUserMock.mockResolvedValue({ id: "user-1", role: "PLAYER" });
      requireOwnedSaveSlotMock.mockResolvedValue({ ...BASE_SAVE });

      const tx = {
        saveSlot: {
          findFirst: vi.fn().mockResolvedValue({
            hp: 70,
            maxHp: 100,
            mana: 50,
            maxMana: 60,
          }),
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
        saveInventory: {
          findFirst: vi.fn().mockResolvedValue({
            id: "inv-hp",
            quantity: 1,
            item: { type: "POTION", hpRestore: 50, manaRestore: 0 },
          }),
          deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
      };
      transactionMock.mockImplementation(
        async (cb: (client: typeof tx) => unknown) => cb(tx),
      );

      const result = await consumeItemAction({
        saveSlotId: "save-1",
        saveInventoryId: "inv-hp",
      });

      expect(result).toEqual({
        ok: true,
        saveSlotId: "save-1",
        saveInventoryId: "inv-hp",
        remainingQuantity: 0,
        hp: 100,
        mana: 50,
        hpRestored: 30,
        manaRestored: 0,
      });
      expect(tx.saveInventory.deleteMany).toHaveBeenCalledWith({
        where: { id: "inv-hp", saveSlotId: "save-1" },
      });
    });

    it("rejects consuming potion when player HP is 0 (fallen)", async () => {
      requireUserMock.mockResolvedValue({ id: "user-1", role: "PLAYER" });
      requireOwnedSaveSlotMock.mockResolvedValue({ ...BASE_SAVE, hp: 0 });

      const tx = {
        saveSlot: {
          findFirst: vi.fn().mockResolvedValue({
            hp: 0,
            maxHp: 100,
            mana: 10,
            maxMana: 60,
          }),
        },
      };
      transactionMock.mockImplementation(
        async (cb: (client: typeof tx) => unknown) => cb(tx),
      );

      const result = await consumeItemAction({
        saveSlotId: "save-1",
        saveInventoryId: "inv-hp",
      });

      expect(result).toEqual({
        ok: false,
        error: "You have fallen! Choose Come Back to respawn in the village.",
      });
    });
  });

  describe("buyNpcItemAction", () => {
    it("reads latest DB buyPrice, deducts Coin, and adds item in one transaction", async () => {
      requireUserMock.mockResolvedValue({ id: "user-1", role: "PLAYER" });
      requireOwnedSaveSlotMock.mockResolvedValue({ ...BASE_SAVE });

      const tx = {
        item: {
          findUnique: vi.fn().mockResolvedValue({
            id: "item-hp",
            slug: "hp-potion",
            name: "HP Potion",
            buyPrice: 15,
            isShopAvailable: true,
            shopNpcCode: "bloomer",
          }),
        },
        saveSlot: {
          findFirst: vi.fn().mockResolvedValue({ coin: 50 }),
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
        saveInventory: {
          findUnique: vi.fn().mockResolvedValue(null),
          create: vi.fn().mockResolvedValue({ id: "inv-new-hp" }),
        },
      };
      transactionMock.mockImplementation(
        async (cb: (client: typeof tx) => unknown) => cb(tx),
      );

      const result = await buyNpcItemAction({
        saveSlotId: "save-1",
        npcCode: "bloomer",
        itemSlug: "hp-potion",
        quantity: 2,
      });

      expect(result).toEqual({
        ok: true,
        saveSlotId: "save-1",
        saveInventoryId: "inv-new-hp",
        itemSlug: "hp-potion",
        itemName: "HP Potion",
        quantity: 2,
        unitPrice: 15,
        totalCost: 30,
        remainingCoin: 20,
      });
      expect(tx.saveSlot.updateMany).toHaveBeenCalledWith({
        where: {
          id: "save-1",
          userId: "user-1",
          coin: { gte: 30 },
        },
        data: {
          coin: { decrement: 30 },
        },
      });
    });

    it("rejects purchase when Coin is insufficient", async () => {
      requireUserMock.mockResolvedValue({ id: "user-1", role: "PLAYER" });
      requireOwnedSaveSlotMock.mockResolvedValue({ ...BASE_SAVE, coin: 20 });

      const tx = {
        item: {
          findUnique: vi.fn().mockResolvedValue({
            id: "item-sword",
            slug: "iron-longsword",
            name: "Iron Longsword",
            buyPrice: 45,
            isShopAvailable: true,
            shopNpcCode: "orin",
          }),
        },
        saveSlot: {
          findFirst: vi.fn().mockResolvedValue({ coin: 20 }),
        },
      };
      transactionMock.mockImplementation(
        async (cb: (client: typeof tx) => unknown) => cb(tx),
      );

      const result = await buyNpcItemAction({
        saveSlotId: "save-1",
        npcCode: "orin",
        itemSlug: "iron-longsword",
        quantity: 1,
      });

      expect(result).toEqual({
        ok: false,
        error: "Not enough Coin (need 45 Coin, currently have 20 Coin).",
      });
    });
  });

  describe("comeBackToVillageAction", () => {
    it("restores 100% HP/Mana and returns player to shivering_candle spawn", async () => {
      requireUserMock.mockResolvedValue({ id: "user-1", role: "PLAYER" });
      requireOwnedSaveSlotMock.mockResolvedValue({
        ...BASE_SAVE,
        hp: 0,
        mana: 5,
        maxHp: 136,
        maxMana: 76,
        currentMap: "ancient_temple",
      });

      const tx = {
        saveSlot: {
          findFirst: vi.fn().mockResolvedValue({ maxHp: 136, maxMana: 76 }),
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
      };
      transactionMock.mockImplementation(
        async (cb: (client: typeof tx) => unknown) => cb(tx),
      );

      const result = await comeBackToVillageAction({ saveSlotId: "save-1" });

      expect(result).toEqual({
        ok: true,
        saveSlotId: "save-1",
        hp: 136,
        mana: 76,
        currentMap: VILLAGE_SPAWN.mapId,
        posX: VILLAGE_SPAWN.x,
        posY: VILLAGE_SPAWN.y,
      });
      expect(tx.saveSlot.updateMany).toHaveBeenCalledWith({
        where: { id: "save-1", userId: "user-1" },
        data: {
          hp: 136,
          mana: 76,
          currentMap: VILLAGE_SPAWN.mapId,
          posX: VILLAGE_SPAWN.x,
          posY: VILLAGE_SPAWN.y,
        },
      });
    });
  });
});
