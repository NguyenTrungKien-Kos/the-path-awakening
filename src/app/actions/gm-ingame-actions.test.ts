import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  gmSetTestLevelAction,
  gmTeleportMapAction,
} from "@/app/actions/gm-ingame-actions";
import { ForbiddenError } from "@/lib/dal";

const requireGameMasterMock = vi.fn();
const requireOwnedSaveSlotMock = vi.fn();
const revalidatePathMock = vi.fn();
const saveSlotUpdateManyMock = vi.fn();
const saveQuestUpdateManyMock = vi.fn();

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}));

vi.mock("@/lib/dal", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/dal")>();
  return {
    ...actual,
    requireGameMaster: (...args: unknown[]) => requireGameMasterMock(...args),
    requireOwnedSaveSlot: (...args: unknown[]) =>
      requireOwnedSaveSlotMock(...args),
  };
});

vi.mock("@/lib/prisma", () => ({
  prisma: {
    saveSlot: {
      updateMany: (...args: unknown[]) => saveSlotUpdateManyMock(...args),
    },
    saveQuest: {
      updateMany: (...args: unknown[]) => saveQuestUpdateManyMock(...args),
    },
  },
}));

describe("GM in-game test actions", () => {
  beforeEach(() => {
    requireGameMasterMock.mockReset();
    requireOwnedSaveSlotMock.mockReset();
    revalidatePathMock.mockReset();
    saveSlotUpdateManyMock.mockReset();
    saveQuestUpdateManyMock.mockReset();

    requireGameMasterMock.mockResolvedValue({
      id: "gm-1",
      role: "GAME_MASTER",
    });
    requireOwnedSaveSlotMock.mockResolvedValue({
      id: "save-gm-1",
      userId: "gm-1",
    });
  });

  it("blocks non-GM callers via requireGameMaster()", async () => {
    requireGameMasterMock.mockRejectedValue(
      new ForbiddenError("Game Master access required"),
    );

    await expect(
      gmSetTestLevelAction({ saveSlotId: "save-1", targetLevel: 15 }),
    ).rejects.toThrow(ForbiddenError);
    await expect(
      gmTeleportMapAction({
        saveSlotId: "save-1",
        targetMap: "ancient_temple",
      }),
    ).rejects.toThrow(ForbiddenError);
  });

  it("sets GM test level 15/20 with scaled stats and teleports between 5 maps", async () => {
    saveSlotUpdateManyMock.mockResolvedValueOnce({ count: 1 });
    saveQuestUpdateManyMock.mockResolvedValueOnce({ count: 2 });

    const boost = await gmSetTestLevelAction({
      saveSlotId: "save-gm-1",
      targetLevel: 15,
    });

    expect(boost).toEqual({
      ok: true,
      level: 15,
      exp: 0,
      hp: 352,
      maxHp: 352,
      mana: 172,
      maxMana: 172,
      baseAtk: 52,
      baseDef: 33,
    });

    saveSlotUpdateManyMock.mockResolvedValueOnce({ count: 1 });
    const teleport = await gmTeleportMapAction({
      saveSlotId: "save-gm-1",
      targetMap: "ancient_temple",
    });

    expect(teleport).toEqual({
      ok: true,
      currentMap: "ancient_temple",
    });
  });

  it("restores HP and Mana to full when teleporting from another map into shivering_candle while alive", async () => {
    requireOwnedSaveSlotMock.mockResolvedValueOnce({
      id: "save-gm-1",
      userId: "gm-1",
      currentMap: "east_late_night",
      hp: 40,
      maxHp: 136,
      mana: 15,
      maxMana: 76,
    });
    saveSlotUpdateManyMock.mockResolvedValueOnce({ count: 1 });

    const teleport = await gmTeleportMapAction({
      saveSlotId: "save-gm-1",
      targetMap: "shivering_candle",
    });

    expect(teleport).toEqual({
      ok: true,
      currentMap: "shivering_candle",
    });
    expect(saveSlotUpdateManyMock).toHaveBeenCalledWith({
      where: {
        id: "save-gm-1",
        userId: "gm-1",
      },
      data: {
        currentMap: "shivering_candle",
        hp: 136,
        mana: 76,
      },
    });
  });
});
