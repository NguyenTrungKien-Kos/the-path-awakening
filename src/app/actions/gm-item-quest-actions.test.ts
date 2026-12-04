import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createGmItemAction,
  deleteGmItemAction,
  updateGmItemAction,
} from "@/app/actions/gm-item-actions";
import {
  createSideQuestAction,
  deleteSideQuestAction,
  updateGmQuestAction,
} from "@/app/actions/gm-quest-actions";
import { ForbiddenError } from "@/lib/dal";

const requireGameMasterMock = vi.fn();
const revalidatePathMock = vi.fn();
const itemFindUniqueMock = vi.fn();
const itemCreateMock = vi.fn();
const itemUpdateMock = vi.fn();
const itemDeleteManyMock = vi.fn();
const questFindUniqueMock = vi.fn();
const questUpdateMock = vi.fn();
const questDeleteManyMock = vi.fn();
const transactionMock = vi.fn();

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}));

vi.mock("@/lib/dal", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/dal")>();
  return {
    ...actual,
    requireGameMaster: (...args: unknown[]) => requireGameMasterMock(...args),
  };
});

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: (...args: unknown[]) => transactionMock(...args),
    item: {
      findUnique: (...args: unknown[]) => itemFindUniqueMock(...args),
      create: (...args: unknown[]) => itemCreateMock(...args),
      update: (...args: unknown[]) => itemUpdateMock(...args),
      deleteMany: (...args: unknown[]) => itemDeleteManyMock(...args),
    },
    quest: {
      findUnique: (...args: unknown[]) => questFindUniqueMock(...args),
      update: (...args: unknown[]) => questUpdateMock(...args),
      deleteMany: (...args: unknown[]) => questDeleteManyMock(...args),
    },
  },
}));

describe("GM item & quest Server Actions", () => {
  beforeEach(() => {
    requireGameMasterMock.mockReset();
    revalidatePathMock.mockReset();
    itemFindUniqueMock.mockReset();
    itemCreateMock.mockReset();
    itemUpdateMock.mockReset();
    itemDeleteManyMock.mockReset();
    questFindUniqueMock.mockReset();
    questUpdateMock.mockReset();
    questDeleteManyMock.mockReset();
    transactionMock.mockReset();

    requireGameMasterMock.mockResolvedValue({
      id: "gm-1",
      role: "GAME_MASTER",
    });
  });

  it("blocks non-GM users via requireGameMaster()", async () => {
    requireGameMasterMock.mockRejectedValue(
      new ForbiddenError("Game Master access required"),
    );

    await expect(deleteGmItemAction({ id: "item-1" })).rejects.toThrow(
      ForbiddenError,
    );
    await expect(deleteSideQuestAction({ id: "quest-1" })).rejects.toThrow(
      ForbiddenError,
    );
  });

  it("creates and updates items when called by GAME_MASTER", async () => {
    itemFindUniqueMock.mockResolvedValueOnce(null);
    itemCreateMock.mockResolvedValueOnce({
      id: "item-new",
      name: "Moonlight Elixir",
    });

    const created = await createGmItemAction({
      slug: "moonlight-potion",
      name: "Moonlight Elixir",
      type: "POTION",
      lore: "Special healing potion brewed by Bloomer.",
      iconKey: "item-hp-potion",
      buyPrice: 55,
      sellPrice: 25,
      atkBonus: 0,
      defBonus: 0,
      hpRestore: 90,
      manaRestore: 30,
      isShopAvailable: true,
      shopNpcCode: "bloomer",
    });

    expect(created).toEqual({
      ok: true,
      itemId: "item-new",
      message: expect.stringContaining("Moonlight Elixir"),
    });

    itemFindUniqueMock.mockResolvedValueOnce({ id: "item-new" });
    itemUpdateMock.mockResolvedValueOnce({
      id: "item-new",
      name: "Moonlight Elixir+",
    });

    const updated = await updateGmItemAction({
      id: "item-new",
      name: "Moonlight Elixir+",
      type: "POTION",
      lore: "Improved elixir with stronger restoration.",
      iconKey: "item-hp-potion",
      buyPrice: 65,
      sellPrice: 30,
      atkBonus: 0,
      defBonus: 0,
      hpRestore: 110,
      manaRestore: 35,
      isShopAvailable: true,
      shopNpcCode: "bloomer",
    });

    expect(updated.ok).toBe(true);
    expect(revalidatePathMock).toHaveBeenCalledWith("/gm/items");
    expect(revalidatePathMock).toHaveBeenCalledWith("/codex");
  });

  it("prevents deleting story-protected items and MAIN quests", async () => {
    itemFindUniqueMock.mockResolvedValueOnce({
      id: "item-story",
      name: "Phantomite Crystal",
      isStoryProtected: true,
    });

    const itemRes = await deleteGmItemAction({ id: "item-story" });
    expect(itemRes).toEqual({
      ok: false,
      error: expect.stringContaining("story-protected"),
    });
    expect(itemDeleteManyMock).not.toHaveBeenCalled();

    questFindUniqueMock.mockResolvedValueOnce({
      id: "quest-main",
      code: "MQ3",
      type: "MAIN",
    });

    const questRes = await deleteSideQuestAction({ id: "quest-main" });
    expect(questRes).toEqual({
      ok: false,
      error: expect.stringContaining("MAIN"),
    });
    expect(questDeleteManyMock).not.toHaveBeenCalled();
  });

  it("updates quests and creates/deletes SIDE quests", async () => {
    questFindUniqueMock.mockResolvedValueOnce({ id: "q-1", code: "MQ1" });
    questUpdateMock.mockResolvedValueOnce({ id: "q-1", code: "MQ1" });

    const updated = await updateGmQuestAction({
      id: "q-1",
      title: "Luna's Lost Kitten",
      summary: "Find the stray kitten in the East Forest.",
      description: "Luna asks you to find her lost kitten on the edge of the East Forest.",
      minLevel: 1,
      targetCount: 1,
      rewardCoin: 35,
      rewardExp: 180,
      rewardTitle: null,
    });
    expect(updated.ok).toBe(true);

    questFindUniqueMock.mockResolvedValueOnce(null);
    const saveQuestCreateMany = vi.fn();
    transactionMock.mockImplementationOnce(async (cb) =>
      cb({
        quest: {
          findFirst: vi.fn().mockResolvedValue({ sortOrder: 104 }),
          create: vi.fn().mockResolvedValue({
            id: "q-side-5",
            code: "SQ5",
            minLevel: 5,
          }),
        },
        saveSlot: {
          findMany: vi
            .fn()
            .mockResolvedValue([{ id: "save-1", level: 6 }, { id: "save-2", level: 2 }]),
        },
        saveQuest: {
          createMany: saveQuestCreateMany,
        },
      }),
    );

    const createdSide = await createSideQuestAction({
      code: "sq5",
      title: "Clear the South Forest Trail",
      summary: "Defeat 4 Moss Boars in the South Forest.",
      description: "Gareth asks you to investigate wild beasts gathering near the sacred spring.",
      minLevel: 5,
      targetCount: 4,
      rewardCoin: 90,
      rewardExp: 700,
      giverNpcCode: "gareth",
      turnInNpcCode: "gareth",
      objectiveType: "KILL",
      targetSlug: "moss-boar",
      targetMap: "south_late_night",
    });

    expect(createdSide).toEqual({
      ok: true,
      questId: "q-side-5",
      message: expect.stringContaining("SQ5"),
    });
    expect(saveQuestCreateMany).toHaveBeenCalledWith({
      data: [
        {
          saveSlotId: "save-1",
          questId: "q-side-5",
          status: "AVAILABLE",
          progress: 0,
        },
        {
          saveSlotId: "save-2",
          questId: "q-side-5",
          status: "LOCKED",
          progress: 0,
        },
      ],
      skipDuplicates: true,
    });

    questFindUniqueMock.mockResolvedValueOnce({
      id: "q-side-5",
      code: "SQ5",
      type: "SIDE",
    });
    questDeleteManyMock.mockResolvedValueOnce({ count: 1 });

    const deletedSide = await deleteSideQuestAction({ id: "q-side-5" });
    expect(deletedSide.ok).toBe(true);
  });
});
