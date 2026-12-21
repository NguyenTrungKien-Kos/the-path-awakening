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

  it("grants 1 forest-herb per green-slime kill during MQ2 and completes MQ2 by consuming 50 forest-herbs", async () => {
    requireUserMock.mockResolvedValue({ id: "user-1", role: "PLAYER" });
    requireOwnedSaveSlotMock.mockResolvedValue({ ...BASE_SAVE, level: 2 });

    const txSlimeKill = {
      saveQuest: {
        findMany: vi.fn().mockResolvedValue(
          makeSaveQuestRows({
            MQ1: { status: "COMPLETED", progress: 1 },
            MQ2: { status: "IN_PROGRESS", progress: 0 },
          }),
        ),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      item: {
        findUnique: vi.fn().mockResolvedValue({ id: "item-herb" }),
      },
      saveInventory: {
        upsert: vi.fn().mockResolvedValue({ id: "inv-herb" }),
      },
    };
    transactionMock.mockImplementationOnce(
      async (cb: (client: typeof txSlimeKill) => unknown) => cb(txSlimeKill),
    );

    const slimeRes = await reportQuestProgressAction({
      saveSlotId: "save-1",
      eventKind: "KILL",
      targetSlug: "green-slime",
      mapId: "east_late_night",
    });
    expect(slimeRes).toEqual({
      ok: true,
      saveSlotId: "save-1",
      updatedQuests: [{ code: "MQ2", progress: 1, status: "IN_PROGRESS" }],
      grantedItem: { itemSlug: "forest-herb", quantity: 1 },
    });

    const txComplete = {
      saveSlot: {
        findFirst: vi.fn().mockResolvedValue({ ...BASE_SAVE, level: 2, coin: 25 }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      saveQuest: {
        findMany: vi.fn().mockResolvedValue(
          makeSaveQuestRows({
            MQ1: { status: "COMPLETED", progress: 1 },
            MQ2: { status: "READY_TO_TURN_IN", progress: 50 },
          }),
        ),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      saveInventory: {
        findFirst: vi.fn().mockResolvedValue({ id: "inv-herb", quantity: 50 }),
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

  it("grants phantomite-crystal ONLY on the 50th corrupted-goblin kill in MQ3 and lets Orin inspect it in MQ4", async () => {
    requireUserMock.mockResolvedValue({ id: "user-1", role: "PLAYER" });
    requireOwnedSaveSlotMock.mockResolvedValue({ ...BASE_SAVE, level: 4 });

    // 49th kill: no crystal yet
    const txKill49 = {
      saveQuest: {
        findMany: vi.fn().mockResolvedValue(
          makeSaveQuestRows({
            MQ1: { status: "COMPLETED", progress: 1 },
            MQ2: { status: "COMPLETED", progress: 50 },
            MQ3: { status: "IN_PROGRESS", progress: 48 },
          }),
        ),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    };
    transactionMock.mockImplementationOnce(
      async (cb: (client: typeof txKill49) => unknown) => cb(txKill49),
    );

    const kill49Res = await reportQuestProgressAction({
      saveSlotId: "save-1",
      eventKind: "KILL",
      targetSlug: "corrupted-goblin",
      mapId: "west_late_night",
    });
    expect(kill49Res).toEqual({
      ok: true,
      saveSlotId: "save-1",
      updatedQuests: [{ code: "MQ3", progress: 49, status: "IN_PROGRESS" }],
      grantedItem: null,
    });

    // 50th kill: grants phantomite-crystal and becomes READY_TO_TURN_IN
    const txKill50 = {
      saveQuest: {
        findMany: vi.fn().mockResolvedValue(
          makeSaveQuestRows({
            MQ1: { status: "COMPLETED", progress: 1 },
            MQ2: { status: "COMPLETED", progress: 50 },
            MQ3: { status: "IN_PROGRESS", progress: 49 },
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
      async (cb: (client: typeof txKill50) => unknown) => cb(txKill50),
    );

    const progressRes = await reportQuestProgressAction({
      saveSlotId: "save-1",
      eventKind: "KILL",
      targetSlug: "corrupted-goblin",
      mapId: "west_late_night",
    });
    expect(progressRes).toEqual({
      ok: true,
      saveSlotId: "save-1",
      updatedQuests: [
        { code: "MQ3", progress: 50, status: "READY_TO_TURN_IN" },
      ],
      grantedItem: { itemSlug: "phantomite-crystal", quantity: 1 },
    });

    // Deliver crystal to Orin during MQ4
    const txDeliver = {
      saveQuest: {
        findMany: vi.fn().mockResolvedValue(
          makeSaveQuestRows({
            MQ1: { status: "COMPLETED", progress: 1 },
            MQ2: { status: "COMPLETED", progress: 50 },
            MQ3: { status: "COMPLETED", progress: 50 },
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
      message: "Orin received the Phantomite Crystal to study its purification.",
    });
  });

  it("grants 1 iron-wood per green-slime kill during MQ4 and consumes 100 iron-wood on turn-in", async () => {
    requireUserMock.mockResolvedValue({ id: "user-1", role: "PLAYER" });
    requireOwnedSaveSlotMock.mockResolvedValue({ ...BASE_SAVE, level: 6 });

    const txSlimeKill = {
      saveQuest: {
        findMany: vi.fn().mockResolvedValue(
          makeSaveQuestRows({
            MQ1: { status: "COMPLETED", progress: 1 },
            MQ2: { status: "COMPLETED", progress: 50 },
            MQ3: { status: "COMPLETED", progress: 50 },
            MQ4: { status: "IN_PROGRESS", progress: 0 },
          }),
        ),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      item: {
        findUnique: vi.fn().mockResolvedValue({ id: "item-ironwood" }),
      },
      saveInventory: {
        upsert: vi.fn().mockResolvedValue({ id: "inv-ironwood" }),
      },
    };
    transactionMock.mockImplementationOnce(
      async (cb: (client: typeof txSlimeKill) => unknown) => cb(txSlimeKill),
    );

    const slimeRes = await reportQuestProgressAction({
      saveSlotId: "save-1",
      eventKind: "KILL",
      targetSlug: "green-slime",
      mapId: "east_late_night",
    });
    expect(slimeRes).toEqual({
      ok: true,
      saveSlotId: "save-1",
      updatedQuests: [{ code: "MQ4", progress: 1, status: "IN_PROGRESS" }],
      grantedItem: { itemSlug: "iron-wood", quantity: 1 },
    });

    const txComplete = {
      saveSlot: {
        findFirst: vi.fn().mockResolvedValue({ ...BASE_SAVE, level: 6, coin: 130 }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      saveQuest: {
        findMany: vi.fn().mockResolvedValue(
          makeSaveQuestRows({
            MQ1: { status: "COMPLETED", progress: 1 },
            MQ2: { status: "COMPLETED", progress: 50 },
            MQ3: { status: "COMPLETED", progress: 50 },
            MQ4: { status: "READY_TO_TURN_IN", progress: 100 },
          }),
        ),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      saveInventory: {
        findFirst: vi.fn().mockResolvedValue({ id: "inv-ironwood", quantity: 100 }),
        deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    };
    transactionMock.mockImplementationOnce(
      async (cb: (client: typeof txComplete) => unknown) => cb(txComplete),
    );

    const res = await completeQuestAction({
      saveSlotId: "save-1",
      questCode: "MQ4",
      npcCode: "elder",
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(txComplete.saveInventory.deleteMany).toHaveBeenCalledWith({
      where: { id: "inv-ironwood", saveSlotId: "save-1" },
    });
    expect(res.unlockedQuestCodes).toContain("MQ5");
  });

  it("handles MQ6 Sacred Water scooping, Pathway Blade forging with infusedPathway, and MQ7 Lv.15/Lv.20 server checks", async () => {
    requireUserMock.mockResolvedValue({ id: "user-1", role: "PLAYER" });
    requireOwnedSaveSlotMock.mockResolvedValue({
      ...BASE_SAVE,
      pathway: "BLOOMUS",
      level: 12,
    });

    // 1. Scooping water at sacred-spring swaps empty-flask -> sacred-water-flask
    const txWater = {
      saveQuest: {
        findMany: vi.fn().mockResolvedValue(
          makeSaveQuestRows({
            MQ5: { status: "COMPLETED", progress: 1 },
            MQ6: { status: "IN_PROGRESS", progress: 0 },
          }),
        ),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      saveInventory: {
        findFirst: vi.fn().mockResolvedValue({ id: "inv-empty", quantity: 1 }),
        deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
        upsert: vi.fn().mockResolvedValue({ id: "inv-sacred" }),
      },
      item: {
        findUnique: vi.fn().mockResolvedValue({ id: "item-sacred" }),
      },
    };
    transactionMock.mockImplementationOnce(
      async (cb: (client: typeof txWater) => unknown) => cb(txWater),
    );

    const waterRes = await reportQuestProgressAction({
      saveSlotId: "save-1",
      eventKind: "INTERACT",
      targetSlug: "sacred-spring",
      mapId: "south_late_night",
    });
    expect(waterRes.ok).toBe(true);
    if (!waterRes.ok) return;
    expect(waterRes.grantedItem).toEqual({
      itemSlug: "sacred-water-flask",
      quantity: 1,
    });
    expect(waterRes.updatedQuests[0]?.status).toBe("READY_TO_TURN_IN");

    // 2. Completing MQ6 infuses save.pathway into pathway-blade and preserves equip state
    const txForge = {
      saveSlot: {
        findFirst: vi.fn().mockResolvedValue({
          ...BASE_SAVE,
          pathway: "BLOOMUS",
          level: 12,
          coin: 200,
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      saveQuest: {
        findMany: vi.fn().mockResolvedValue(
          makeSaveQuestRows({
            MQ5: { status: "COMPLETED", progress: 1 },
            MQ6: { status: "READY_TO_TURN_IN", progress: 1 },
          }),
        ),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      saveInventory: {
        findFirst: vi
          .fn()
          .mockResolvedValueOnce({ isEquipped: true }) // knights-blade equipped check
          .mockResolvedValueOnce(null) // phantomite-crystal optional cleanup
          .mockResolvedValueOnce({ id: "inv-sacred", quantity: 1 }) // sacred-water-flask
          .mockResolvedValueOnce({ id: "inv-knight", quantity: 1 }), // knights-blade
        deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
        upsert: vi.fn().mockResolvedValue({ id: "inv-pathway-blade" }),
      },
      item: {
        findUnique: vi.fn().mockResolvedValue({ id: "item-pathway-blade" }),
      },
    };
    transactionMock.mockImplementationOnce(
      async (cb: (client: typeof txForge) => unknown) => cb(txForge),
    );

    const forgeRes = await completeQuestAction({
      saveSlotId: "save-1",
      questCode: "MQ6",
      npcCode: "orin",
    });
    expect(forgeRes.ok).toBe(true);
    if (!forgeRes.ok) return;
    expect(forgeRes.forgedWeapon).toEqual({
      slug: "pathway-blade",
      infusedPathway: "BLOOMUS",
      purifiedCrystalSlug: "blank-crystal",
    });
    expect(txForge.saveInventory.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          saveSlotId_itemId_infusedPathway: {
            saveSlotId: "save-1",
            itemId: "item-pathway-blade",
            infusedPathway: "BLOOMUS",
          },
        },
        create: expect.objectContaining({
          isEquipped: true,
          infusedPathway: "BLOOMUS",
        }),
      }),
    );

    // 3. Server rejects MQ7 accept below Level 15
    const txMq7Blocked = {
      saveSlot: {
        findFirst: vi.fn().mockResolvedValue({
          id: "save-1",
          level: 14,
          pathway: "BLOOMUS",
        }),
      },
      saveQuest: {
        findMany: vi.fn().mockResolvedValue(
          makeSaveQuestRows({
            MQ6: { status: "COMPLETED", progress: 1 },
            MQ7: { status: "LOCKED", progress: 0 },
          }),
        ),
      },
    };
    transactionMock.mockImplementationOnce(
      async (cb: (client: typeof txMq7Blocked) => unknown) => cb(txMq7Blocked),
    );

    const mq7Blocked = await acceptQuestAction({
      saveSlotId: "save-1",
      questCode: "MQ7",
      npcCode: "elder",
    });
    expect(mq7Blocked.ok).toBe(false);

    // 4. Completing MQ7 at Level 19->20+ purifies world, grants title, and unlocks new region
    const txMq7Complete = {
      saveSlot: {
        findFirst: vi.fn().mockResolvedValue({
          ...BASE_SAVE,
          pathway: "BLOOMUS",
          level: 19,
          coin: 400,
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      saveQuest: {
        findMany: vi.fn().mockResolvedValue(
          makeSaveQuestRows({
            MQ6: { status: "COMPLETED", progress: 1 },
            MQ7: { status: "READY_TO_TURN_IN", progress: 1 },
          }),
        ),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    };
    transactionMock.mockImplementationOnce(
      async (cb: (client: typeof txMq7Complete) => unknown) =>
        cb(txMq7Complete),
    );

    const mq7Complete = await completeQuestAction({
      saveSlotId: "save-1",
      questCode: "MQ7",
      npcCode: "elder",
    });
    expect(mq7Complete.ok).toBe(true);
    if (!mq7Complete.ok) return;
    expect(mq7Complete.isWorldPurified).toBe(true);
    expect(mq7Complete.title).toBe("Guardian of Shivering Candle");
    expect(mq7Complete.coin).toBe(900);
    expect(mq7Complete.newRegionUnlocked).toBe(true);
  });
});
