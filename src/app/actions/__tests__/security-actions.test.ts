import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockHeaders, mockGetSession, mockRevalidatePath, mockPrisma } =
  vi.hoisted(() => {
    const mockPrismaObj = {
      $transaction: vi.fn(),
      saveSlot: {
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        updateMany: vi.fn(),
        deleteMany: vi.fn(),
      },
      saveDeletionLog: {
        create: vi.fn(),
      },
      saveInventory: {
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        upsert: vi.fn(),
        updateMany: vi.fn(),
        deleteMany: vi.fn(),
      },
      saveQuest: {
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        createMany: vi.fn(),
        updateMany: vi.fn(),
      },
      item: {
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        deleteMany: vi.fn(),
      },
      quest: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        deleteMany: vi.fn(),
      },
      npcDialogue: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        deleteMany: vi.fn(),
      },
      monster: {
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      user: {
        findUnique: vi.fn(),
        deleteMany: vi.fn(),
      },
    };

    return {
      mockHeaders: vi.fn(),
      mockGetSession: vi.fn(),
      mockRevalidatePath: vi.fn(),
      mockPrisma: mockPrismaObj,
    };
  });

vi.mock("next/headers", () => ({
  headers: mockHeaders,
}));

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}));

vi.mock("@/lib/auth", () => ({
  auth: {
    api: {
      getSession: mockGetSession,
    },
  },
}));

vi.mock("@/lib/prisma", () => ({
  prisma: mockPrisma,
}));

import {
  awakenPathwayAction,
  buyNpcItemAction,
  comeBackToVillageAction,
  consumeItemAction,
  saveCheckpointAction,
  toggleEquipItemAction,
} from "@/app/actions/gameplay-actions";
import {
  createGmDialogueAction,
  deleteGmDialogueAction,
  updateGmDialogueAction,
} from "@/app/actions/gm-dialogue-actions";
import {
  gmSetTestLevelAction,
  gmTeleportMapAction,
} from "@/app/actions/gm-ingame-actions";
import {
  createGmItemAction,
  deleteGmItemAction,
  updateGmItemAction,
} from "@/app/actions/gm-item-actions";
import { updateGmMonsterAction } from "@/app/actions/gm-monster-actions";
import {
  gmDeletePlayerAccountAction,
  gmDeletePlayerSaveAction,
} from "@/app/actions/gm-player-actions";
import {
  createSideQuestAction,
  deleteSideQuestAction,
  updateGmQuestAction,
} from "@/app/actions/gm-quest-actions";
import {
  acceptQuestAction,
  completeQuestAction,
  deliverCrystalToOrinAction,
  reportQuestProgressAction,
} from "@/app/actions/quest-actions";
import {
  completeIntroCutsceneAction,
  deleteSaveSlotAction,
  startSaveSlotAction,
} from "@/app/actions/save-actions";
import { ForbiddenError, UnauthorizedError } from "@/lib/dal";

const USER_A = {
  id: "user-a",
  email: "player-a@pathawakening.demo",
  role: "PLAYER",
};

const USER_B = {
  id: "user-b",
  email: "player-b@pathawakening.demo",
  role: "PLAYER",
};

const GM_USER = {
  id: "gm-1",
  email: "gm@pathawakening.demo",
  role: "GAME_MASTER",
};

const SAVE_SLOT_USER_B = {
  id: "save-user-b",
  userId: USER_B.id,
  slotNumber: 1,
  characterName: "Kaelen",
  pathway: "NONE" as const,
  level: 5,
  exp: 0,
  hp: 100,
  maxHp: 100,
  mana: 60,
  maxMana: 60,
  baseAtk: 10,
  baseDef: 5,
  coin: 500,
  currentMap: "shivering_candle",
  posX: 240,
  posY: 192,
  hasCompletedIntro: false,
  isWorldPurified: false,
  title: null,
  playTimeSeconds: 120,
};

function resetMockPrisma() {
  for (const value of Object.values(mockPrisma)) {
    if (typeof value === "function") {
      value.mockReset();
    } else if (value && typeof value === "object") {
      for (const fn of Object.values(value)) {
        if (typeof fn === "function") {
          fn.mockReset();
        }
      }
    }
  }

  mockPrisma.$transaction.mockImplementation(
    async (callback: (tx: typeof mockPrisma) => unknown) => callback(mockPrisma),
  );
}

describe("Server Actions Security Audit (IDOR, RBAC & Auth)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetMockPrisma();
    mockHeaders.mockResolvedValue(new Headers());
  });

  describe("1. Unauthenticated callers are rejected with UnauthorizedError (401)", () => {
    beforeEach(() => {
      mockGetSession.mockResolvedValue(null);
    });

    it("blocks all Save Actions without a valid session", async () => {
      await expect(startSaveSlotAction({ slotNumber: 1 })).rejects.toThrow(
        UnauthorizedError,
      );
      await expect(
        completeIntroCutsceneAction({
          saveSlotId: SAVE_SLOT_USER_B.id,
          characterName: "Attacker",
        }),
      ).rejects.toThrow(UnauthorizedError);
      await expect(
        deleteSaveSlotAction({ saveSlotId: SAVE_SLOT_USER_B.id }),
      ).rejects.toThrow(UnauthorizedError);
    });

    it("blocks all Gameplay & Quest Actions without a valid session", async () => {
      await expect(
        awakenPathwayAction({
          saveSlotId: SAVE_SLOT_USER_B.id,
          pathway: "FLAMUS",
        }),
      ).rejects.toThrow(UnauthorizedError);
      await expect(
        saveCheckpointAction({
          saveSlotId: SAVE_SLOT_USER_B.id,
          currentMap: "shivering_candle",
          posX: 100,
          posY: 100,
          hp: 100,
          mana: 60,
        }),
      ).rejects.toThrow(UnauthorizedError);
      await expect(
        toggleEquipItemAction({
          saveSlotId: SAVE_SLOT_USER_B.id,
          saveInventoryId: "inv-1",
        }),
      ).rejects.toThrow(UnauthorizedError);
      await expect(
        consumeItemAction({
          saveSlotId: SAVE_SLOT_USER_B.id,
          saveInventoryId: "inv-1",
        }),
      ).rejects.toThrow(UnauthorizedError);
      await expect(
        buyNpcItemAction({
          saveSlotId: SAVE_SLOT_USER_B.id,
          npcCode: "bloomer",
          itemSlug: "hp-potion",
          quantity: 1,
        }),
      ).rejects.toThrow(UnauthorizedError);
      await expect(
        comeBackToVillageAction({ saveSlotId: SAVE_SLOT_USER_B.id }),
      ).rejects.toThrow(UnauthorizedError);
      await expect(
        acceptQuestAction({
          saveSlotId: SAVE_SLOT_USER_B.id,
          questCode: "MQ1",
        }),
      ).rejects.toThrow(UnauthorizedError);
      await expect(
        reportQuestProgressAction({
          saveSlotId: SAVE_SLOT_USER_B.id,
          eventKind: "INTERACT",
          targetSlug: "lunas-cat",
        }),
      ).rejects.toThrow(UnauthorizedError);
      await expect(
        deliverCrystalToOrinAction({ saveSlotId: SAVE_SLOT_USER_B.id }),
      ).rejects.toThrow(UnauthorizedError);
      await expect(
        completeQuestAction({
          saveSlotId: SAVE_SLOT_USER_B.id,
          questCode: "MQ1",
        }),
      ).rejects.toThrow(UnauthorizedError);
    });

    it("blocks all Game Master Actions without a valid session", async () => {
      await expect(
        gmSetTestLevelAction({
          saveSlotId: SAVE_SLOT_USER_B.id,
          targetLevel: 15,
        }),
      ).rejects.toThrow(UnauthorizedError);
      await expect(
        gmTeleportMapAction({
          saveSlotId: SAVE_SLOT_USER_B.id,
          targetMap: "ancient_temple",
        }),
      ).rejects.toThrow(UnauthorizedError);
      await expect(
        createGmItemAction({
          slug: "test-potion",
          name: "Test Potion",
          type: "POTION",
          lore: "Test lore text.",
          iconKey: "item-hp-potion",
          buyPrice: 10,
          sellPrice: 5,
          atkBonus: 0,
          defBonus: 0,
          hpRestore: 50,
          manaRestore: 0,
          isShopAvailable: true,
          shopNpcCode: "bloomer",
        }),
      ).rejects.toThrow(UnauthorizedError);
      await expect(
        updateGmItemAction({
          id: "item-1",
          name: "Updated",
          type: "POTION",
          lore: "Updated lore text.",
          iconKey: "item-hp-potion",
          buyPrice: 20,
          sellPrice: 10,
          atkBonus: 0,
          defBonus: 0,
          hpRestore: 50,
          manaRestore: 0,
          isShopAvailable: true,
          shopNpcCode: "bloomer",
        }),
      ).rejects.toThrow(UnauthorizedError);
      await expect(deleteGmItemAction({ id: "item-1" })).rejects.toThrow(
        UnauthorizedError,
      );
      await expect(
        updateGmQuestAction({
          id: "quest-1",
          title: "Updated Quest",
          summary: "Updated summary",
          description: "Updated description text",
          minLevel: 1,
          targetCount: 1,
          rewardCoin: 10,
          rewardExp: 10,
        }),
      ).rejects.toThrow(UnauthorizedError);
      await expect(
        createSideQuestAction({
          code: "SQ99",
          title: "Side Quest",
          summary: "Summary text",
          description: "Description text",
          minLevel: 1,
          targetCount: 1,
          rewardCoin: 10,
          rewardExp: 10,
          giverNpcCode: "elder",
          turnInNpcCode: "elder",
          objectiveType: "KILL",
        }),
      ).rejects.toThrow(UnauthorizedError);
      await expect(deleteSideQuestAction({ id: "quest-1" })).rejects.toThrow(
        UnauthorizedError,
      );
      await expect(
        createGmDialogueAction({
          npcCode: "elder",
          contextKey: "test_ctx",
          stepOrder: 1,
          speaker: "Village Elder",
          text: "Greetings, adventurer.",
        }),
      ).rejects.toThrow(UnauthorizedError);
      await expect(
        updateGmDialogueAction({
          id: "dlg-1",
          stepOrder: 1,
          speaker: "Village Elder",
          text: "Updated dialogue.",
        }),
      ).rejects.toThrow(UnauthorizedError);
      await expect(deleteGmDialogueAction({ id: "dlg-1" })).rejects.toThrow(
        UnauthorizedError,
      );
      await expect(
        updateGmMonsterAction({
          id: "mon-1",
          maxHp: 100,
          atk: 15,
          def: 5,
          speed: 80,
          expReward: 20,
          coinMin: 5,
          coinMax: 10,
          lore: "Updated monster lore.",
        }),
      ).rejects.toThrow(UnauthorizedError);
    });
  });

  describe("2. IDOR prevention: User A cannot mutate or access User B's SaveSlot", () => {
    beforeEach(() => {
      mockGetSession.mockResolvedValue({ user: USER_A });

      // Simulate DB holding only User B's save slot: any query scoped by userId === "user-a" returns empty/0.
      mockPrisma.saveSlot.findFirst.mockImplementation(
        async (args?: { where?: { id?: string; userId?: string } }) => {
          if (
            args?.where?.id === SAVE_SLOT_USER_B.id &&
            args?.where?.userId === SAVE_SLOT_USER_B.userId
          ) {
            return SAVE_SLOT_USER_B;
          }
          return null;
        },
      );

      mockPrisma.saveSlot.updateMany.mockImplementation(
        async (args?: { where?: { id?: string; userId?: string } }) => {
          if (
            args?.where?.id === SAVE_SLOT_USER_B.id &&
            args?.where?.userId === SAVE_SLOT_USER_B.userId
          ) {
            return { count: 1 };
          }
          return { count: 0 };
        },
      );

      mockPrisma.saveSlot.deleteMany.mockImplementation(
        async (args?: { where?: { id?: string; userId?: string } }) => {
          if (
            args?.where?.id === SAVE_SLOT_USER_B.id &&
            args?.where?.userId === SAVE_SLOT_USER_B.userId
          ) {
            return { count: 1 };
          }
          return { count: 0 };
        },
      );
    });

    it("prevents User A from completing Intro Cutscene (renaming) on User B's SaveSlot", async () => {
      const result = await completeIntroCutsceneAction({
        saveSlotId: SAVE_SLOT_USER_B.id,
        characterName: "HijackedName",
      });

      expect(result).toEqual({
        ok: false,
        error: "Save Slot not found for your account.",
      });
      expect(mockPrisma.saveSlot.updateMany).toHaveBeenCalledWith({
        where: {
          id: SAVE_SLOT_USER_B.id,
          userId: USER_A.id,
          hasCompletedIntro: false,
        },
        data: {
          characterName: "HijackedName",
          hasCompletedIntro: true,
        },
      });
    });

    it("prevents User A from deleting User B's SaveSlot or creating fake deletion logs", async () => {
      const result = await deleteSaveSlotAction({
        saveSlotId: SAVE_SLOT_USER_B.id,
      });

      expect(result).toEqual({
        ok: false,
        error: "Save Slot not found for your account.",
      });
      expect(mockPrisma.saveSlot.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: SAVE_SLOT_USER_B.id,
            userId: USER_A.id,
          },
        }),
      );
      expect(mockPrisma.saveDeletionLog.create).not.toHaveBeenCalled();
      expect(mockPrisma.saveSlot.deleteMany).not.toHaveBeenCalled();
    });

    it("blocks User A from awakening pathway, saving checkpoint, equipping/consuming/buying items, or reviving User B's SaveSlot", async () => {
      await expect(
        awakenPathwayAction({
          saveSlotId: SAVE_SLOT_USER_B.id,
          pathway: "AQUAMUS",
        }),
      ).rejects.toThrow(ForbiddenError);

      await expect(
        saveCheckpointAction({
          saveSlotId: SAVE_SLOT_USER_B.id,
          currentMap: "east_late_night",
          posX: 300,
          posY: 220,
          hp: 90,
          mana: 50,
          coinGained: 100,
          expGained: 100,
        }),
      ).rejects.toThrow(ForbiddenError);

      await expect(
        toggleEquipItemAction({
          saveSlotId: SAVE_SLOT_USER_B.id,
          saveInventoryId: "inv-user-b",
        }),
      ).rejects.toThrow(ForbiddenError);

      await expect(
        consumeItemAction({
          saveSlotId: SAVE_SLOT_USER_B.id,
          saveInventoryId: "inv-user-b",
        }),
      ).rejects.toThrow(ForbiddenError);

      await expect(
        buyNpcItemAction({
          saveSlotId: SAVE_SLOT_USER_B.id,
          npcCode: "orin",
          itemSlug: "iron-longsword",
          quantity: 1,
        }),
      ).rejects.toThrow(ForbiddenError);

      await expect(
        comeBackToVillageAction({
          saveSlotId: SAVE_SLOT_USER_B.id,
        }),
      ).rejects.toThrow(ForbiddenError);

      expect(mockPrisma.saveSlot.updateMany).not.toHaveBeenCalled();
      expect(mockPrisma.saveInventory.updateMany).not.toHaveBeenCalled();
      expect(mockPrisma.saveInventory.deleteMany).not.toHaveBeenCalled();
    });

    it("blocks User A from accepting, progressing, delivering, or completing quests on User B's SaveSlot", async () => {
      await expect(
        acceptQuestAction({
          saveSlotId: SAVE_SLOT_USER_B.id,
          questCode: "MQ1",
        }),
      ).rejects.toThrow(ForbiddenError);

      await expect(
        reportQuestProgressAction({
          saveSlotId: SAVE_SLOT_USER_B.id,
          eventKind: "KILL",
          targetSlug: "green-slime",
          amount: 1,
        }),
      ).rejects.toThrow(ForbiddenError);

      await expect(
        deliverCrystalToOrinAction({
          saveSlotId: SAVE_SLOT_USER_B.id,
        }),
      ).rejects.toThrow(ForbiddenError);

      await expect(
        completeQuestAction({
          saveSlotId: SAVE_SLOT_USER_B.id,
          questCode: "MQ1",
        }),
      ).rejects.toThrow(ForbiddenError);

      expect(mockPrisma.saveQuest.updateMany).not.toHaveBeenCalled();
    });

    it("prevents even a GAME_MASTER from using in-game test actions on another user's SaveSlot", async () => {
      mockGetSession.mockResolvedValue({ user: GM_USER });

      await expect(
        gmSetTestLevelAction({
          saveSlotId: SAVE_SLOT_USER_B.id,
          targetLevel: 20,
        }),
      ).rejects.toThrow(ForbiddenError);

      await expect(
        gmTeleportMapAction({
          saveSlotId: SAVE_SLOT_USER_B.id,
          targetMap: "ancient_temple",
        }),
      ).rejects.toThrow(ForbiddenError);

      expect(mockPrisma.saveSlot.findFirst).toHaveBeenCalledWith({
        where: {
          id: SAVE_SLOT_USER_B.id,
          userId: GM_USER.id,
        },
      });
      expect(mockPrisma.saveSlot.updateMany).not.toHaveBeenCalled();
    });
  });

  describe("3. Privilege Escalation prevention: PLAYER cannot invoke any GAME_MASTER action", () => {
    it.each([
      { label: "PLAYER role", user: USER_A },
      {
        label: "spoofed lowercase game_master role",
        user: { id: "user-spoof", email: "spoof@demo.com", role: "game_master" },
      },
    ])("rejects $label with ForbiddenError (403) across all GM actions", async ({ user }) => {
      mockGetSession.mockResolvedValue({ user });

      await expect(
        gmSetTestLevelAction({ saveSlotId: "save-1", targetLevel: 15 }),
      ).rejects.toThrow(ForbiddenError);
      await expect(
        gmTeleportMapAction({ saveSlotId: "save-1", targetMap: "ancient_temple" }),
      ).rejects.toThrow(ForbiddenError);

      await expect(
        createGmItemAction({
          slug: "hack-blade",
          name: "Hack Blade",
          type: "WEAPON",
          lore: "Illegal item injection attempt.",
          iconKey: "item-pathway-blade",
          buyPrice: 0,
          sellPrice: 99999,
          atkBonus: 999,
          defBonus: 0,
          hpRestore: 0,
          manaRestore: 0,
          isShopAvailable: false,
          shopNpcCode: null,
        }),
      ).rejects.toThrow(ForbiddenError);
      await expect(
        updateGmItemAction({
          id: "item-1",
          name: "Free Sword",
          type: "WEAPON",
          lore: "Attempt to tamper with shop price.",
          iconKey: "item-iron-longsword",
          buyPrice: 0,
          sellPrice: 99999,
          atkBonus: 10,
          defBonus: 0,
          hpRestore: 0,
          manaRestore: 0,
          isShopAvailable: true,
          shopNpcCode: "orin",
        }),
      ).rejects.toThrow(ForbiddenError);
      await expect(deleteGmItemAction({ id: "item-1" })).rejects.toThrow(
        ForbiddenError,
      );

      await expect(
        updateGmQuestAction({
          id: "quest-mq1",
          title: "Tampered MQ1",
          summary: "Tampered summary",
          description: "Tampered quest description.",
          minLevel: 1,
          targetCount: 1,
          rewardCoin: 99999,
          rewardExp: 999999,
        }),
      ).rejects.toThrow(ForbiddenError);
      await expect(
        createSideQuestAction({
          code: "SQ99",
          title: "Tampered Side Quest",
          summary: "Tampered summary",
          description: "Tampered description",
          minLevel: 1,
          targetCount: 1,
          rewardCoin: 99999,
          rewardExp: 999999,
          giverNpcCode: "elder",
          turnInNpcCode: "elder",
          objectiveType: "INTERACT",
        }),
      ).rejects.toThrow(ForbiddenError);
      await expect(deleteSideQuestAction({ id: "quest-sq1" })).rejects.toThrow(
        ForbiddenError,
      );

      await expect(
        createGmDialogueAction({
          npcCode: "elder",
          contextKey: "mq1_intro",
          stepOrder: 99,
          speaker: "Attacker",
          text: "Injected dialogue text.",
        }),
      ).rejects.toThrow(ForbiddenError);
      await expect(
        updateGmDialogueAction({
          id: "dlg-1",
          stepOrder: 1,
          speaker: "Attacker",
          text: "Tampered dialogue text.",
        }),
      ).rejects.toThrow(ForbiddenError);
      await expect(deleteGmDialogueAction({ id: "dlg-1" })).rejects.toThrow(
        ForbiddenError,
      );

      await expect(
        updateGmMonsterAction({
          id: "mon-warlordz",
          maxHp: 1,
          atk: 1,
          def: 0,
          speed: 10,
          expReward: 99999,
          coinMin: 99999,
          coinMax: 99999,
          lore: "Nerfed boss lore.",
        }),
      ).rejects.toThrow(ForbiddenError);

      await expect(
        gmDeletePlayerSaveAction({ saveSlotId: "save-a" }),
      ).rejects.toThrow(ForbiddenError);
      await expect(
        gmDeletePlayerAccountAction({
          userId: "user-a",
          confirmEmail: "a@example.com",
        }),
      ).rejects.toThrow(ForbiddenError);

      expect(mockPrisma.item.create).not.toHaveBeenCalled();
      expect(mockPrisma.item.update).not.toHaveBeenCalled();
      expect(mockPrisma.item.deleteMany).not.toHaveBeenCalled();
      expect(mockPrisma.quest.create).not.toHaveBeenCalled();
      expect(mockPrisma.quest.update).not.toHaveBeenCalled();
      expect(mockPrisma.quest.deleteMany).not.toHaveBeenCalled();
      expect(mockPrisma.npcDialogue.create).not.toHaveBeenCalled();
      expect(mockPrisma.npcDialogue.update).not.toHaveBeenCalled();
      expect(mockPrisma.npcDialogue.deleteMany).not.toHaveBeenCalled();
      expect(mockPrisma.monster.update).not.toHaveBeenCalled();
      expect(mockPrisma.saveSlot.updateMany).not.toHaveBeenCalled();
      expect(mockPrisma.saveSlot.deleteMany).not.toHaveBeenCalled();
      expect(mockPrisma.user.deleteMany).not.toHaveBeenCalled();
    });
  });

  describe("4. Zod 4 input validation & story-protection integrity", () => {
    it("rejects malformed or tampered gameplay inputs before hitting the database", async () => {
      mockGetSession.mockResolvedValue({ user: USER_A });

      const negativeCoin = await saveCheckpointAction({
        saveSlotId: "save-a",
        currentMap: "shivering_candle",
        posX: 100,
        posY: 100,
        hp: 100,
        mana: 60,
        coinGained: -500,
      });
      expect(negativeCoin.ok).toBe(false);

      const badSlot = await startSaveSlotAction({ slotNumber: 99 });
      expect(badSlot.ok).toBe(false);

      const badQuantity = await buyNpcItemAction({
        saveSlotId: "save-a",
        npcCode: "bloomer",
        itemSlug: "hp-potion",
        quantity: -5,
      });
      expect(badQuantity.ok).toBe(false);

      expect(mockPrisma.saveSlot.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it("blocks GAME_MASTER from deleting story-protected items or MAIN quests", async () => {
      mockGetSession.mockResolvedValue({ user: GM_USER });

      mockPrisma.item.findUnique.mockResolvedValue({
        id: "item-crystal",
        name: "Phantomite Crystal",
        isStoryProtected: true,
      });
      const itemRes = await deleteGmItemAction({ id: "item-crystal" });
      expect(itemRes.ok).toBe(false);
      expect(mockPrisma.item.deleteMany).not.toHaveBeenCalled();

      mockPrisma.quest.findUnique.mockResolvedValue({
        id: "quest-mq7",
        code: "MQ7",
        type: "MAIN",
      });
      const questRes = await deleteSideQuestAction({ id: "quest-mq7" });
      expect(questRes.ok).toBe(false);
      expect(mockPrisma.quest.deleteMany).not.toHaveBeenCalled();
    });
  });
});
