import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  completeIntroCutsceneAction,
  deleteSaveSlotAction,
  startSaveSlotAction,
} from "@/app/actions/save-actions";
import { UnauthorizedError } from "@/lib/dal";

const requireUserMock = vi.fn();
const revalidatePathMock = vi.fn();
const transactionMock = vi.fn();
const updateManyMock = vi.fn();
const findFirstMock = vi.fn();

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}));

vi.mock("@/lib/dal", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/dal")>();
  return {
    ...actual,
    requireUser: (...args: unknown[]) => requireUserMock(...args),
  };
});

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: (...args: unknown[]) => transactionMock(...args),
    saveSlot: {
      updateMany: (...args: unknown[]) => updateManyMock(...args),
      findFirst: (...args: unknown[]) => findFirstMock(...args),
    },
  },
}));

describe("save-actions", () => {
  beforeEach(() => {
    requireUserMock.mockReset();
    revalidatePathMock.mockReset();
    transactionMock.mockReset();
    updateManyMock.mockReset();
    findFirstMock.mockReset();
  });

  it("rejects unauthenticated callers via requireUser()", async () => {
    requireUserMock.mockRejectedValue(new UnauthorizedError());

    await expect(startSaveSlotAction({ slotNumber: 1 })).rejects.toThrow(
      UnauthorizedError,
    );
    await expect(
      completeIntroCutsceneAction({
        saveSlotId: "save-1",
        characterName: "Lyra",
      }),
    ).rejects.toThrow(UnauthorizedError);
    await expect(deleteSaveSlotAction({ saveSlotId: "save-1" })).rejects.toThrow(
      UnauthorizedError,
    );
  });

  it("creates save slot, equips starter rusty-sword, and seeds save quests", async () => {
    requireUserMock.mockResolvedValue({ id: "user-1", role: "PLAYER" });

    const tx = {
      saveSlot: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({ id: "save-new" }),
      },
      item: {
        findUnique: vi.fn().mockResolvedValue({ id: "item-rusty" }),
      },
      saveInventory: {
        create: vi.fn().mockResolvedValue({ id: "inv-1" }),
      },
      quest: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "q-mq1",
            type: "MAIN",
            minLevel: 1,
            prerequisiteQuestCode: null,
          },
          {
            id: "q-sq1",
            type: "SIDE",
            minLevel: 1,
            prerequisiteQuestCode: null,
          },
        ]),
      },
      saveQuest: {
        createMany: vi.fn().mockResolvedValue({ count: 2 }),
      },
    };
    transactionMock.mockImplementation(
      async (callback: (client: typeof tx) => unknown) => callback(tx),
    );

    const result = await startSaveSlotAction({ slotNumber: 1 });

    expect(result).toEqual({
      ok: true,
      saveSlotId: "save-new",
      alreadyExists: false,
    });
    expect(tx.saveSlot.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: "user-1",
          slotNumber: 1,
          hasCompletedIntro: false,
          currentMap: "shivering_candle",
        }),
      }),
    );
    expect(tx.saveInventory.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          saveSlotId: "save-new",
          itemId: "item-rusty",
          isEquipped: true,
        }),
      }),
    );
    expect(tx.saveQuest.createMany).toHaveBeenCalledWith({
      data: [
        { saveSlotId: "save-new", questId: "q-mq1", status: "LOCKED", progress: 0 },
        { saveSlotId: "save-new", questId: "q-sq1", status: "AVAILABLE", progress: 0 },
      ],
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/saves");
  });

  it("locks characterName via updateMany(count === 1) and rejects renaming afterward", async () => {
    requireUserMock.mockResolvedValue({ id: "user-1", role: "PLAYER" });
    updateManyMock.mockResolvedValueOnce({ count: 1 });

    const okResult = await completeIntroCutsceneAction({
      saveSlotId: "save-1",
      characterName: "Kael",
    });

    expect(okResult).toEqual({
      ok: true,
      saveSlotId: "save-1",
      characterName: "Kael",
    });
    expect(updateManyMock).toHaveBeenCalledWith({
      where: {
        id: "save-1",
        userId: "user-1",
        hasCompletedIntro: false,
      },
      data: {
        characterName: "Kael",
        hasCompletedIntro: true,
      },
    });

    updateManyMock.mockResolvedValueOnce({ count: 0 });
    findFirstMock.mockResolvedValueOnce({ hasCompletedIntro: true });

    const lockedResult = await completeIntroCutsceneAction({
      saveSlotId: "save-1",
      characterName: "OtherName",
    });

    expect(lockedResult).toEqual({
      ok: false,
      error: "This character has already completed the Intro Cutscene and cannot be renamed.",
    });
  });

  it("logs full SaveDeletionLog snapshot before deleting SaveSlot in a transaction", async () => {
    requireUserMock.mockResolvedValue({ id: "user-1", role: "PLAYER" });

    const tx = {
      saveSlot: {
        findFirst: vi.fn().mockResolvedValue({
          id: "save-2",
          userId: "user-1",
          slotNumber: 2,
          characterName: "Lyra",
          pathway: "AQUAMUS",
          level: 4,
          exp: 50,
          hp: 120,
          maxHp: 120,
          mana: 70,
          maxMana: 70,
          baseAtk: 14,
          baseDef: 7,
          coin: 85,
          currentMap: "shivering_candle",
          posX: 10,
          posY: 20,
          hasCompletedIntro: true,
          isWorldPurified: false,
          title: null,
          playTimeSeconds: 320,
          inventories: [],
          quests: [],
        }),
        deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      saveDeletionLog: {
        create: vi.fn().mockResolvedValue({ id: "log-1" }),
      },
    };
    transactionMock.mockImplementation(
      async (callback: (client: typeof tx) => unknown) => callback(tx),
    );

    const result = await deleteSaveSlotAction({ saveSlotId: "save-2" });

    expect(result).toEqual({ ok: true, deletedSlotNumber: 2 });
    expect(tx.saveDeletionLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: "user-1",
          slotNumber: 2,
          characterName: "Lyra",
          pathway: "AQUAMUS",
          level: 4,
          coin: 85,
        }),
      }),
    );
    expect(tx.saveSlot.deleteMany).toHaveBeenCalledWith({
      where: {
        id: "save-2",
        userId: "user-1",
      },
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/saves");
    expect(revalidatePathMock).toHaveBeenCalledWith("/gm");
  });
});
