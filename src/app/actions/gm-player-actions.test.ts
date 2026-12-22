import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  gmDeletePlayerAccountAction,
  gmDeletePlayerSaveAction,
} from "@/app/actions/gm-player-actions";
import { ForbiddenError } from "@/lib/dal";

const requireGameMasterMock = vi.fn();
const revalidatePathMock = vi.fn();
const transactionMock = vi.fn();
const userFindUniqueMock = vi.fn();
const userDeleteManyMock = vi.fn();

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
    user: {
      findUnique: (...args: unknown[]) => userFindUniqueMock(...args),
      deleteMany: (...args: unknown[]) => userDeleteManyMock(...args),
    },
  },
}));

describe("GM player & save deletion Server Actions", () => {
  beforeEach(() => {
    requireGameMasterMock.mockReset();
    revalidatePathMock.mockReset();
    transactionMock.mockReset();
    userFindUniqueMock.mockReset();
    userDeleteManyMock.mockReset();

    requireGameMasterMock.mockResolvedValue({
      id: "gm-1",
      email: "gm@pathawakening.demo",
      role: "GAME_MASTER",
    });
  });

  it("blocks non-GM callers via requireGameMaster()", async () => {
    requireGameMasterMock.mockRejectedValue(
      new ForbiddenError("Game Master access required"),
    );

    await expect(
      gmDeletePlayerSaveAction({ saveSlotId: "save-1" }),
    ).rejects.toThrow(ForbiddenError);
    await expect(
      gmDeletePlayerAccountAction({
        userId: "user-1",
        confirmEmail: "player@example.com",
      }),
    ).rejects.toThrow(ForbiddenError);
  });

  it("validates Zod input before touching the database", async () => {
    const badSave = await gmDeletePlayerSaveAction({ saveSlotId: "   " });
    expect(badSave).toEqual({
      ok: false,
      error: "Missing Save Slot ID.",
    });
    expect(transactionMock).not.toHaveBeenCalled();

    const badAccount = await gmDeletePlayerAccountAction({
      userId: "user-1",
      confirmEmail: "not-an-email",
    });
    expect(badAccount).toEqual({
      ok: false,
      error: "Please enter a valid confirmation email.",
    });
    expect(userFindUniqueMock).not.toHaveBeenCalled();
  });

  it("records SaveDeletionLog snapshot and deletes the targeted save slot with deleteMany", async () => {
    const txSaveSlotFindUnique = vi.fn().mockResolvedValue({
      id: "save-1",
      userId: "user-1",
      slotNumber: 2,
      characterName: "Kael",
      pathway: "FLAMUS",
      level: 12,
      exp: 140,
      hp: 250,
      maxHp: 250,
      mana: 120,
      maxMana: 120,
      baseAtk: 40,
      baseDef: 22,
      coin: 350,
      currentMap: "east_late_night",
      posX: 500,
      posY: 320,
      hasCompletedIntro: true,
      isWorldPurified: false,
      title: null,
      playTimeSeconds: 1800,
      user: {
        id: "user-1",
        email: "player@example.com",
      },
      inventories: [
        {
          quantity: 1,
          isEquipped: true,
          slotIndex: 0,
          infusedPathway: "FLAMUS",
          item: {
            slug: "pathway-blade",
            name: "Pathway Blade",
            type: "WEAPON",
          },
        },
      ],
      quests: [
        {
          status: "COMPLETED",
          progress: 1,
          completedAt: new Date("2026-12-20T00:00:00.000Z"),
          quest: {
            code: "MQ1",
            title: "Where is Luna's Cat?",
            type: "MAIN",
          },
        },
      ],
    });
    const txLogCreate = vi.fn().mockResolvedValue({ id: "log-1" });
    const txSaveSlotDeleteMany = vi.fn().mockResolvedValue({ count: 1 });

    transactionMock.mockImplementationOnce(
      async (callback: (tx: unknown) => Promise<unknown>) =>
        callback({
          saveSlot: {
            findUnique: txSaveSlotFindUnique,
            deleteMany: txSaveSlotDeleteMany,
          },
          saveDeletionLog: {
            create: txLogCreate,
          },
        }),
    );

    const result = await gmDeletePlayerSaveAction({ saveSlotId: "save-1" });

    expect(result).toEqual({
      ok: true,
      saveSlotId: "save-1",
      message: expect.stringContaining("Save II (Kael)"),
    });
    expect(txLogCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: "user-1",
        slotNumber: 2,
        characterName: "Kael",
        pathway: "FLAMUS",
        level: 12,
        coin: 350,
      }),
    });
    expect(txSaveSlotDeleteMany).toHaveBeenCalledWith({
      where: {
        id: "save-1",
        userId: "user-1",
      },
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/gm/players");
    expect(revalidatePathMock).toHaveBeenCalledWith("/gm");
    expect(revalidatePathMock).toHaveBeenCalledWith("/saves");
  });

  it("returns an error if the target save slot does not exist", async () => {
    transactionMock.mockImplementationOnce(
      async (callback: (tx: unknown) => Promise<unknown>) =>
        callback({
          saveSlot: {
            findUnique: vi.fn().mockResolvedValue(null),
            deleteMany: vi.fn(),
          },
          saveDeletionLog: {
            create: vi.fn(),
          },
        }),
    );

    const result = await gmDeletePlayerSaveAction({ saveSlotId: "missing" });
    expect(result).toEqual({
      ok: false,
      error: "Save Slot not found.",
    });
  });

  it("blocks self-deletion, GAME_MASTER deletion, and mismatched confirmation email", async () => {
    const selfRes = await gmDeletePlayerAccountAction({
      userId: "gm-1",
      confirmEmail: "gm@pathawakening.demo",
    });
    expect(selfRes).toEqual({
      ok: false,
      error: "You cannot delete your own Game Master account.",
    });
    expect(userFindUniqueMock).not.toHaveBeenCalled();

    userFindUniqueMock.mockResolvedValueOnce({
      id: "gm-2",
      email: "gm2@pathawakening.demo",
      name: "Other GM",
      role: "GAME_MASTER",
    });
    const otherGmRes = await gmDeletePlayerAccountAction({
      userId: "gm-2",
      confirmEmail: "gm2@pathawakening.demo",
    });
    expect(otherGmRes).toEqual({
      ok: false,
      error: "Game Master accounts cannot be deleted.",
    });
    expect(userDeleteManyMock).not.toHaveBeenCalled();

    userFindUniqueMock.mockResolvedValueOnce({
      id: "user-1",
      email: "player@example.com",
      name: "Player",
      role: "PLAYER",
    });
    const mismatchRes = await gmDeletePlayerAccountAction({
      userId: "user-1",
      confirmEmail: "wrong@example.com",
    });
    expect(mismatchRes).toEqual({
      ok: false,
      error: "Confirmation email does not match the selected account.",
    });
    expect(userDeleteManyMock).not.toHaveBeenCalled();
  });

  it("deletes a PLAYER account when confirmation email matches", async () => {
    userFindUniqueMock.mockResolvedValueOnce({
      id: "user-1",
      email: "player@example.com",
      name: "E2E Adventurer",
      role: "PLAYER",
    });
    userDeleteManyMock.mockResolvedValueOnce({ count: 1 });

    const result = await gmDeletePlayerAccountAction({
      userId: "user-1",
      confirmEmail: "  PLAYER@example.com ",
    });

    expect(result).toEqual({
      ok: true,
      userId: "user-1",
      message: "Deleted player account player@example.com.",
    });
    expect(userDeleteManyMock).toHaveBeenCalledWith({
      where: {
        id: "user-1",
        role: { not: "GAME_MASTER" },
      },
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/gm/players");
    expect(revalidatePathMock).toHaveBeenCalledWith("/gm");
  });
});
