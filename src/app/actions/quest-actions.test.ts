import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  acceptQuestAction,
  completeQuestAction,
  deliverCrystalToOrinAction,
  reportQuestProgressAction,
} from "@/app/actions/quest-actions";
import { ForbiddenError, UnauthorizedError } from "@/lib/dal";
import { SEED_QUESTS } from "@/lib/game/seed-catalog";

const requireUserMock = vi.fn();
const requireOwnedSaveSlotMock = vi.fn();
const revalidatePathMock = vi.fn();
const transactionMock = vi.fn();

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
  },
}));

const BASE_SAVE = {
  id: "save-1",
  userId: "user-1",
  slotNumber: 1,
  characterName: "Kael",
  pathway: "FLAMUS" as const,
  level: 1,
  exp: 0,
  hp: 100,
  maxHp: 100,
  mana: 60,
  maxMana: 60,
  baseAtk: 10,
  baseDef: 5,
  coin: 0,
  currentMap: "shivering_candle",
  posX: 240,
  posY: 192,
  hasCompletedIntro: true,
  isWorldPurified: false,
  title: null,
  playTimeSeconds: 120,
};

function makeSaveQuestRows(
  overrides: Partial<Record<string, { status: string; progress: number }>> = {},
) {
  return SEED_QUESTS.map((q) => ({
    id: `sq-${q.code}`,
    status: overrides[q.code]?.status ?? (q.code === "MQ1" ? "AVAILABLE" : "LOCKED"),
    progress: overrides[q.code]?.progress ?? 0,
    quest: {
      id: `q-${q.code}`,
      ...q,
    },
  }));
}

describe("quest-actions (MQ1 - MQ4 Server Actions)", () => {
  beforeEach(() => {
    requireUserMock.mockReset();
    requireOwnedSaveSlotMock.mockReset();
    revalidatePathMock.mockReset();
    transactionMock.mockReset();
  });

  it("enforces requireUser() and save ownership across all quest actions", async () => {
    requireUserMock.mockRejectedValue(new UnauthorizedError());

    await expect(
      acceptQuestAction({ saveSlotId: "save-1", questCode: "MQ1" }),
    ).rejects.toThrow(UnauthorizedError);
    await expect(
      reportQuestProgressAction({
        saveSlotId: "save-1",
        eventKind: "INTERACT",
        targetSlug: "luna-cat",
      }),
    ).rejects.toThrow(UnauthorizedError);
    await expect(
      deliverCrystalToOrinAction({ saveSlotId: "save-1" }),
    ).rejects.toThrow(UnauthorizedError);
    await expect(
      completeQuestAction({ saveSlotId: "save-1", questCode: "MQ1" }),
    ).rejects.toThrow(UnauthorizedError);

    requireUserMock.mockResolvedValue({ id: "attacker", role: "PLAYER" });
    requireOwnedSaveSlotMock.mockRejectedValue(new ForbiddenError());

    await expect(
      completeQuestAction({ saveSlotId: "victim-save", questCode: "MQ1" }),
    ).rejects.toThrow(ForbiddenError);
  });

  it("accepts MQ1, reports luna-cat rescue, and completes MQ1 for Coin + EXP + MQ2 unlock", async () => {
    requireUserMock.mockResolvedValue({ id: "user-1", role: "PLAYER" });
    requireOwnedSaveSlotMock.mockResolvedValue({ ...BASE_SAVE });

    const txAccept = {
      saveSlot: {
        findFirst: vi.fn().mockResolvedValue({
          id: "save-1",
          level: 1,
          pathway: "FLAMUS",
        }),
      },
      saveQuest: {
        findMany: vi.fn().mockResolvedValue(makeSaveQuestRows()),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    };
    transactionMock.mockImplementationOnce(
      async (cb: (client: typeof txAccept) => unknown) => cb(txAccept),
    );

    const acceptRes = await acceptQuestAction({
      saveSlotId: "save-1",
      questCode: "MQ1",
      npcCode: "luna",
    });
    expect(acceptRes).toEqual({
      ok: true,
      saveSlotId: "save-1",
      questCode: "MQ1",
      status: "IN_PROGRESS",
      grantedItemSlug: null,
    });

    const txProgress = {
      saveQuest: {
        findMany: vi.fn().mockResolvedValue(
          makeSaveQuestRows({ MQ1: { status: "IN_PROGRESS", progress: 0 } }),
        ),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    };
    transactionMock.mockImplementationOnce(
      async (cb: (client: typeof txProgress) => unknown) => cb(txProgress),
    );

    const progressRes = await reportQuestProgressAction({
      saveSlotId: "save-1",
      eventKind: "INTERACT",
      targetSlug: "luna-cat",
      mapId: "east_late_night",
    });
    expect(progressRes).toEqual({
      ok: true,
      saveSlotId: "save-1",
      updatedQuests: [
        { code: "MQ1", progress: 1, status: "READY_TO_TURN_IN" },
      ],
      grantedItem: null,
    });

    const txComplete = {
      saveSlot: {
        findFirst: vi.fn().mockResolvedValue({ ...BASE_SAVE }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      saveQuest: {
        findMany: vi.fn().mockResolvedValue(
          makeSaveQuestRows({
            MQ1: { status: "READY_TO_TURN_IN", progress: 1 },
          }),
        ),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    };
    transactionMock.mockImplementationOnce(
      async (cb: (client: typeof txComplete) => unknown) => cb(txComplete),
    );

    const completeRes = await completeQuestAction({
      saveSlotId: "save-1",
      questCode: "MQ1",
      npcCode: "luna",
    });
    expect(completeRes.ok).toBe(true);
    if (!completeRes.ok) return;
    expect(completeRes.coin).toBe(25);
    expect(completeRes.level).toBe(2);
    expect(completeRes.unlockedQuestCodes).toContain("MQ2");
  });

  it("completes MQ2 by consuming 4 forest-herbs and granting Bloomer potions", async () => {
    requireUserMock.mockResolvedValue({ id: "user-1", role: "PLAYER" });
    requireOwnedSaveSlotMock.mockResolvedValue({ ...BASE_SAVE, level: 2 });

    const txComplete = {
      saveSlot: {
        findFirst: vi.fn().mockResolvedValue({ ...BASE_SAVE, level: 2, coin: 25 }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      saveQuest: {
        findMany: vi.fn().mockResolvedValue(
          makeSaveQuestRows({
            MQ1: { status: "COMPLETED", progress: 1 },
            MQ2: { status: "READY_TO_TURN_IN", progress: 4 },
          }),
        ),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      saveInventory: {
        findFirst: vi.fn().mockResolvedValue({ id: "inv-herb", quantity: 4 }),
        deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
        upsert: vi.fn().mockResolvedValue({ id: "inv-potion" }),
      },
      item: {
        findUnique: vi
          .fn()
          .mockResolvedValueOnce({ id: "item-hp" })
          .mockResolvedValueOnce({ id: "item-mn" })
          .mockResolvedValueOnce({ id: "item-antidote" }),
      },
    };
    transactionMock.mockImplementationOnce(
      async (cb: (client: typeof txComplete) => unknown) => cb(txComplete),
    );

    const res = await completeQuestAction({
      saveSlotId: "save-1",
      questCode: "MQ2",
      npcCode: "bloomer",
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(txComplete.saveInventory.deleteMany).toHaveBeenCalledWith({
      where: { id: "inv-herb", saveSlotId: "save-1" },
    });
    expect(txComplete.saveInventory.upsert).toHaveBeenCalledTimes(3);
    expect(res.coin).toBe(65);
    expect(res.unlockedQuestCodes).toContain("MQ3");
  });

  it("grants phantomite-crystal on MQ3 progress and lets Orin inspect it in MQ4", async () => {
    requireUserMock.mockResolvedValue({ id: "user-1", role: "PLAYER" });
    requireOwnedSaveSlotMock.mockResolvedValue({ ...BASE_SAVE, level: 4 });

    const txCollectCrystal = {
      saveQuest: {
        findMany: vi.fn().mockResolvedValue(
          makeSaveQuestRows({
            MQ1: { status: "COMPLETED", progress: 1 },
            MQ2: { status: "COMPLETED", progress: 4 },
            MQ3: { status: "IN_PROGRESS", progress: 0 },
          }),
        ),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      item: {
        findUnique: vi.fn().mockResolvedValue({ id: "item-crystal" }),
      },
      saveInventory: {
        upsert: vi.fn().mockResolvedValue({ id: "inv-crystal" }),
      },
    };
    transactionMock.mockImplementationOnce(
      async (cb: (client: typeof txCollectCrystal) => unknown) =>
        cb(txCollectCrystal),
    );

    const progressRes = await reportQuestProgressAction({
      saveSlotId: "save-1",
      eventKind: "COLLECT",
      targetSlug: "phantomite-crystal",
      mapId: "west_late_night",
    });
    expect(progressRes).toEqual({
      ok: true,
      saveSlotId: "save-1",
      updatedQuests: [
        { code: "MQ3", progress: 1, status: "READY_TO_TURN_IN" },
      ],
      grantedItem: { itemSlug: "phantomite-crystal", quantity: 1 },
    });

    // Deliver crystal to Orin during MQ4
    const txDeliver = {
      saveQuest: {
        findMany: vi.fn().mockResolvedValue(
          makeSaveQuestRows({
            MQ1: { status: "COMPLETED", progress: 1 },
            MQ2: { status: "COMPLETED", progress: 4 },
            MQ3: { status: "COMPLETED", progress: 1 },
            MQ4: { status: "IN_PROGRESS", progress: 0 },
          }),
        ),
      },
      saveInventory: {
        findFirst: vi.fn().mockResolvedValue({ id: "inv-crystal", quantity: 1 }),
        deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    };
    transactionMock.mockImplementationOnce(
      async (cb: (client: typeof txDeliver) => unknown) => cb(txDeliver),
    );

    const deliverRes = await deliverCrystalToOrinAction({
      saveSlotId: "save-1",
    });
    expect(deliverRes).toEqual({
      ok: true,
      saveSlotId: "save-1",
      alreadyDelivered: false,
      message: "Orin đã tiếp nhận Tinh Thể Phantomite để nghiên cứu thanh tẩy.",
    });
  });
});
