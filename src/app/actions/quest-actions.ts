"use server";

import { revalidatePath } from "next/cache";
import type { PathwayType, QuestStatus } from "@/generated/prisma/enums";
import { requireOwnedSaveSlot, requireUser } from "@/lib/dal";
import type { ActivePathway } from "@/lib/game/mechanics";
import {
  type AcceptQuestInput,
  acceptQuestSchema,
  applyQuestProgressEvent,
  type CompleteQuestInput,
  completeQuestSchema,
  type DeliverCrystalToOrinInput,
  deliverCrystalToOrinSchema,
  formatFirstQuestValidationError,
  getGrantedItemFromQuestEvent,
  parseRewardItemsJson,
  type QuestStateSnapshot,
  type ReportQuestProgressInput,
  reportQuestProgressSchema,
  resolveQuestTurnIn,
  validateAcceptQuest,
} from "@/lib/game/quest-engine";
import type { QuestRewardItemEntry } from "@/lib/game/seed-catalog";
import { prisma } from "@/lib/prisma";

type PrismaTx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export type AcceptQuestResult =
  | {
      ok: true;
      saveSlotId: string;
      questCode: string;
      status: QuestStatus;
      grantedItemSlug: string | null;
    }
  | { ok: false; error: string };

export type ReportQuestProgressResult =
  | {
      ok: true;
      saveSlotId: string;
      updatedQuests: Array<{
        code: string;
        progress: number;
        status: QuestStatus;
      }>;
      grantedItem: { itemSlug: string; quantity: number } | null;
    }
  | { ok: false; error: string };

export type DeliverCrystalToOrinResult =
  | {
      ok: true;
      saveSlotId: string;
      alreadyDelivered: boolean;
      message: string;
    }
  | { ok: false; error: string };

export type CompleteQuestResult =
  | {
      ok: true;
      saveSlotId: string;
      questCode: string;
      level: number;
      exp: number;
      hp: number;
      maxHp: number;
      mana: number;
      maxMana: number;
      baseAtk: number;
      baseDef: number;
      coin: number;
      title: string | null;
      isWorldPurified: boolean;
      levelsGained: number;
      unlockedQuestCodes: string[];
      rewardItems: QuestRewardItemEntry[];
      forgedWeapon: {
        slug: "pathway-blade";
        infusedPathway: ActivePathway;
        purifiedCrystalSlug: "blank-crystal";
      } | null;
      newRegionUnlocked: boolean;
      newRegionMessage: string | null;
    }
  | { ok: false; error: string };

interface SaveQuestRowWithQuest {
  id: string;
  status: QuestStatus;
  progress: number;
  quest: {
    id: string;
    code: string;
    type: "MAIN" | "SIDE";
    title: string;
    giverNpcCode: string;
    turnInNpcCode: string;
    minLevel: number;
    prerequisiteQuestCode: string | null;
    objectiveType: string;
    targetSlug: string | null;
    targetCount: number;
    targetMap: string | null;
    rewardCoin: number;
    rewardExp: number;
    rewardTitle: string | null;
    rewardItemsJson: unknown;
  };
}

function toQuestSnapshot(row: SaveQuestRowWithQuest): QuestStateSnapshot {
  return {
    code: row.quest.code,
    type: row.quest.type,
    title: row.quest.title,
    giverNpcCode: row.quest.giverNpcCode,
    turnInNpcCode: row.quest.turnInNpcCode,
    minLevel: row.quest.minLevel,
    prerequisiteQuestCode: row.quest.prerequisiteQuestCode,
    objectiveType: row.quest.objectiveType,
    targetSlug: row.quest.targetSlug,
    targetCount: row.quest.targetCount,
    targetMap: row.quest.targetMap,
    rewardCoin: row.quest.rewardCoin,
    rewardExp: row.quest.rewardExp,
    rewardTitle: row.quest.rewardTitle,
    rewardItems: parseRewardItemsJson(row.quest.rewardItemsJson),
    status: row.status,
    progress: row.progress,
  };
}

async function grantInventoryItemBySlugTx(
  tx: PrismaTx,
  saveSlotId: string,
  itemSlug: string,
  quantity: number,
  infusedPathway: PathwayType = "NONE",
  isEquipped = false,
): Promise<boolean> {
  if (quantity <= 0) return false;
  const item = await tx.item.findUnique({
    where: { slug: itemSlug },
    select: { id: true },
  });
  if (!item) return false;

  await tx.saveInventory.upsert({
    where: {
      saveSlotId_itemId_infusedPathway: {
        saveSlotId,
        itemId: item.id,
        infusedPathway,
      },
    },
    update: {
      quantity: { increment: quantity },
      ...(isEquipped ? { isEquipped: true } : {}),
    },
    create: {
      saveSlotId,
      itemId: item.id,
      quantity,
      isEquipped,
      infusedPathway,
    },
  });

  return true;
}

async function consumeInventoryItemBySlugTx(
  tx: PrismaTx,
  saveSlotId: string,
  itemSlug: string,
  quantity: number,
): Promise<boolean> {
  if (quantity <= 0) return true;
  const entry = await tx.saveInventory.findFirst({
    where: {
      saveSlotId,
      item: { slug: itemSlug },
    },
    select: { id: true, quantity: true },
  });

  if (!entry || entry.quantity <= 0) {
    return false;
  }

  if (entry.quantity <= quantity) {
    await tx.saveInventory.deleteMany({
      where: { id: entry.id, saveSlotId },
    });
  } else {
    await tx.saveInventory.updateMany({
      where: { id: entry.id, saveSlotId },
      data: { quantity: { decrement: quantity } },
    });
  }

  return true;
}

/**
 * Accepts an unlocked quest (`MQ1`–`MQ7` or `SQ1`–`SQ4`) from its giver NPC.
 */
export async function acceptQuestAction(
  input: AcceptQuestInput,
): Promise<AcceptQuestResult> {
  const user = await requireUser();

  const parsed = acceptQuestSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: formatFirstQuestValidationError(parsed.error) };
  }

  const { saveSlotId, questCode, npcCode } = parsed.data;
  await requireOwnedSaveSlot(saveSlotId, user.id);

  const txResult = await prisma.$transaction(async (tx) => {
    const save = await tx.saveSlot.findFirst({
      where: { id: saveSlotId, userId: user.id },
      select: { id: true, level: true, pathway: true },
    });
    if (!save) {
      return {
        ok: false as const,
        error: "Không tìm thấy Save Slot thuộc tài khoản của bạn.",
      };
    }

    const saveQuests = (await tx.saveQuest.findMany({
      where: { saveSlotId },
      include: { quest: true },
    })) as SaveQuestRowWithQuest[];

    const targetRow = saveQuests.find((r) => r.quest.code === questCode);
    if (!targetRow) {
      return {
        ok: false as const,
        error: `Không tìm thấy nhiệm vụ ${questCode} trong Save Slot này.`,
      };
    }

    const snapshots = saveQuests.map(toQuestSnapshot);
    const targetSnapshot = toQuestSnapshot(targetRow);
    const check = validateAcceptQuest(
      targetSnapshot,
      snapshots,
      save.level,
      save.pathway,
      npcCode,
    );
    if (!check.ok) {
      return check;
    }

    const updated = await tx.saveQuest.updateMany({
      where: {
        id: targetRow.id,
        saveSlotId,
      },
      data: { status: "IN_PROGRESS" },
    });

    if (updated.count !== 1) {
      return {
        ok: false as const,
        error: `Không thể nhận nhiệm vụ ${questCode}.`,
      };
    }

    // MQ6 preparation: Orin hands over an Empty Flask to collect Sacred Water
    let grantedItemSlug: string | null = null;
    if (questCode === "MQ6") {
      const granted = await grantInventoryItemBySlugTx(
        tx,
        saveSlotId,
        "empty-flask",
        1,
      );
      if (granted) {
        grantedItemSlug = "empty-flask";
      }
    }

    return {
      ok: true as const,
      saveSlotId,
      questCode,
      status: "IN_PROGRESS" as QuestStatus,
      grantedItemSlug,
    };
  });

  if (!txResult.ok) {
    return txResult;
  }

  revalidatePath(`/play/${saveSlotId}`);
  return txResult;
}

/**
 * Reports gameplay quest progress (interacting with Luna's cat / herb / iron-wood / guard post,
 * collecting Phantomite Crystal, defeating monsters or bosses) and updates `SaveQuest` + `SaveInventory`.
 */
export async function reportQuestProgressAction(
  input: ReportQuestProgressInput,
): Promise<ReportQuestProgressResult> {
  const user = await requireUser();

  const parsed = reportQuestProgressSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: formatFirstQuestValidationError(parsed.error) };
  }

  const { saveSlotId, eventKind, targetSlug, mapId, amount } = parsed.data;
  await requireOwnedSaveSlot(saveSlotId, user.id);

  const txResult = await prisma.$transaction(async (tx) => {
    const saveQuests = (await tx.saveQuest.findMany({
      where: { saveSlotId },
      include: { quest: true },
    })) as SaveQuestRowWithQuest[];

    const snapshots = saveQuests.map(toQuestSnapshot);
    const event = {
      kind: eventKind,
      targetSlug,
      mapId,
      amount,
    };

    const { updatedQuests } = applyQuestProgressEvent(snapshots, event);
    const grantedSpec = getGrantedItemFromQuestEvent(snapshots, event);

    // MQ6: scooping Sacred Water at south_late_night consumes Empty Flask first
    if (
      grantedSpec?.itemSlug === "sacred-water-flask" &&
      updatedQuests.some((q) => q.code === "MQ6")
    ) {
      const consumedFlask = await consumeInventoryItemBySlugTx(
        tx,
        saveSlotId,
        "empty-flask",
        1,
      );
      if (!consumedFlask) {
        return {
          ok: false as const,
          error:
            "Bạn cần mang Bình Thủy Tinh Rỗng từ thợ rèn Orin (MQ6) để múc nước Suối Thiêng.",
        };
      }
    }

    let grantedItem: { itemSlug: string; quantity: number } | null = null;
    if (grantedSpec) {
      const ok = await grantInventoryItemBySlugTx(
        tx,
        saveSlotId,
        grantedSpec.itemSlug,
        grantedSpec.quantity,
      );
      if (ok) {
        grantedItem = grantedSpec;
      }
    }

    for (const updated of updatedQuests) {
      const row = saveQuests.find((r) => r.quest.code === updated.code);
      if (!row) continue;

      await tx.saveQuest.updateMany({
        where: { id: row.id, saveSlotId },
        data: {
          progress: updated.progress,
          status: updated.status,
        },
      });
    }

    return {
      ok: true as const,
      saveSlotId,
      updatedQuests: updatedQuests.map((q) => ({
        code: q.code,
        progress: q.progress,
        status: q.status,
      })),
      grantedItem,
    };
  });

  if (!txResult.ok) {
    return txResult;
  }

  revalidatePath(`/play/${saveSlotId}`);
  return txResult;
}

/**
 * Hands over the `phantomite-crystal` from `MQ3` to blacksmith Orin during `MQ4`
 * so he can research how to purify it into a Pathway Crystal.
 */
export async function deliverCrystalToOrinAction(
  input: DeliverCrystalToOrinInput,
): Promise<DeliverCrystalToOrinResult> {
  const user = await requireUser();

  const parsed = deliverCrystalToOrinSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: formatFirstQuestValidationError(parsed.error) };
  }

  const { saveSlotId } = parsed.data;
  await requireOwnedSaveSlot(saveSlotId, user.id);

  const txResult = await prisma.$transaction(async (tx) => {
    const saveQuests = (await tx.saveQuest.findMany({
      where: { saveSlotId },
      include: { quest: true },
    })) as SaveQuestRowWithQuest[];

    const mq3 = saveQuests.find((r) => r.quest.code === "MQ3");
    const mq4 = saveQuests.find((r) => r.quest.code === "MQ4");

    if (!mq3 || mq3.status !== "COMPLETED") {
      return {
        ok: false as const,
        error: "Hãy hoàn thành nhiệm vụ MQ3 trước khi giao Tinh Thể Phantomite cho Orin.",
      };
    }

    if (!mq4 || (mq4.status !== "IN_PROGRESS" && mq4.status !== "READY_TO_TURN_IN")) {
      return {
        ok: false as const,
        error: "Hãy nhận nhiệm vụ MQ4 từ Già Làng trước khi giao tinh thể cho Orin.",
      };
    }

    const consumed = await consumeInventoryItemBySlugTx(
      tx,
      saveSlotId,
      "phantomite-crystal",
      1,
    );

    if (!consumed) {
      return {
        ok: true as const,
        saveSlotId,
        alreadyDelivered: true,
        message: "Orin đã giữ mẫu Tinh Thể Phantomite để nghiên cứu rồi.",
      };
    }

    return {
      ok: true as const,
      saveSlotId,
      alreadyDelivered: false,
      message: "Orin đã tiếp nhận Tinh Thể Phantomite để nghiên cứu thanh tẩy.",
    };
  });

  if (!txResult.ok) {
    return txResult;
  }

  revalidatePath(`/play/${saveSlotId}`);
  return txResult;
}

/**
 * Turns in a `READY_TO_TURN_IN` quest to its NPC, grants Coin, EXP (with level-ups),
 * reward items, optional title, and unlocks subsequent Main/Side quests.
 */
export async function completeQuestAction(
  input: CompleteQuestInput,
): Promise<CompleteQuestResult> {
  const user = await requireUser();

  const parsed = completeQuestSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: formatFirstQuestValidationError(parsed.error) };
  }

  const { saveSlotId, questCode, npcCode } = parsed.data;
  await requireOwnedSaveSlot(saveSlotId, user.id);

  const txResult = await prisma.$transaction(async (tx) => {
    const latestSave = await tx.saveSlot.findFirst({
      where: { id: saveSlotId, userId: user.id },
    });

    if (!latestSave) {
      return {
        ok: false as const,
        error: "Không tìm thấy Save Slot thuộc tài khoản của bạn.",
      };
    }

    const saveQuests = (await tx.saveQuest.findMany({
      where: { saveSlotId },
      include: { quest: true },
    })) as SaveQuestRowWithQuest[];

    const targetRow = saveQuests.find((r) => r.quest.code === questCode);
    if (!targetRow) {
      return {
        ok: false as const,
        error: `Không tìm thấy nhiệm vụ ${questCode} trong Save Slot này.`,
      };
    }

    const snapshots = saveQuests.map(toQuestSnapshot);
    const targetSnapshot = toQuestSnapshot(targetRow);

    const resolution = resolveQuestTurnIn(
      targetSnapshot,
      snapshots,
      {
        pathway: latestSave.pathway,
        level: latestSave.level,
        exp: latestSave.exp,
        hp: latestSave.hp,
        maxHp: latestSave.maxHp,
        mana: latestSave.mana,
        maxMana: latestSave.maxMana,
        baseAtk: latestSave.baseAtk,
        baseDef: latestSave.baseDef,
        coin: latestSave.coin,
        title: latestSave.title,
        isWorldPurified: latestSave.isWorldPurified,
      },
      npcCode,
    );

    if (!resolution.ok) {
      return resolution;
    }

    let wasKnightsBladeEquipped = false;
    if (questCode === "MQ6") {
      const knightsBladeEntry = await tx.saveInventory.findFirst({
        where: {
          saveSlotId,
          item: { slug: "knights-blade" },
        },
        select: { isEquipped: true },
      });
      wasKnightsBladeEquipped = Boolean(knightsBladeEntry?.isEquipped);
      // Purify any held phantomite-crystal into blank-crystal during MQ6 forging
      await consumeInventoryItemBySlugTx(tx, saveSlotId, "phantomite-crystal", 1);
    }

    // Consume quest turn-in materials if present (MQ2 herbs, MQ4 iron-wood, MQ6 flask & knights-blade)
    for (const consumed of resolution.consumedItems) {
      await consumeInventoryItemBySlugTx(
        tx,
        saveSlotId,
        consumed.itemSlug,
        consumed.quantity,
      );
    }

    // Grant item rewards (MQ2 potions, MQ5 knights-blade + guardian-plate, MQ6 pathway-blade)
    for (const reward of resolution.rewardItems) {
      const isPathwayBlade = reward.itemSlug === "pathway-blade";
      const infused = isPathwayBlade ? latestSave.pathway : "NONE";
      const equipOnGrant = isPathwayBlade ? wasKnightsBladeEquipped : false;
      await grantInventoryItemBySlugTx(
        tx,
        saveSlotId,
        reward.itemSlug,
        reward.quantity,
        infused,
        equipOnGrant,
      );
    }

    const updatedSave = await tx.saveSlot.updateMany({
      where: {
        id: saveSlotId,
        userId: user.id,
      },
      data: {
        level: resolution.nextPlayer.level,
        exp: resolution.nextPlayer.exp,
        hp: resolution.nextPlayer.hp,
        maxHp: resolution.nextPlayer.maxHp,
        mana: resolution.nextPlayer.mana,
        maxMana: resolution.nextPlayer.maxMana,
        baseAtk: resolution.nextPlayer.baseAtk,
        baseDef: resolution.nextPlayer.baseDef,
        coin: resolution.nextPlayer.coin,
        title: resolution.nextPlayer.title,
        isWorldPurified: resolution.nextPlayer.isWorldPurified,
      },
    });

    if (updatedSave.count !== 1) {
      return {
        ok: false as const,
        error: "Không thể cập nhật phần thưởng nhiệm vụ cho Save Slot này.",
      };
    }

    await tx.saveQuest.updateMany({
      where: { id: targetRow.id, saveSlotId },
      data: {
        status: "COMPLETED",
        completedAt: new Date(),
      },
    });

    if (resolution.unlockedQuestCodes.length > 0) {
      const unlockIds = saveQuests
        .filter((r) => resolution.unlockedQuestCodes.includes(r.quest.code))
        .map((r) => r.id);

      if (unlockIds.length > 0) {
        await tx.saveQuest.updateMany({
          where: {
            id: { in: unlockIds },
            saveSlotId,
            status: "LOCKED",
          },
          data: { status: "AVAILABLE" },
        });
      }
    }

    return {
      ok: true as const,
      saveSlotId,
      questCode,
      level: resolution.nextPlayer.level,
      exp: resolution.nextPlayer.exp,
      hp: resolution.nextPlayer.hp,
      maxHp: resolution.nextPlayer.maxHp,
      mana: resolution.nextPlayer.mana,
      maxMana: resolution.nextPlayer.maxMana,
      baseAtk: resolution.nextPlayer.baseAtk,
      baseDef: resolution.nextPlayer.baseDef,
      coin: resolution.nextPlayer.coin,
      title: resolution.nextPlayer.title,
      isWorldPurified: resolution.nextPlayer.isWorldPurified,
      levelsGained: resolution.levelsGained,
      unlockedQuestCodes: resolution.unlockedQuestCodes,
      rewardItems: [...resolution.rewardItems],
      forgedWeapon: resolution.forgedWeapon,
      newRegionUnlocked: resolution.newRegionUnlocked,
      newRegionMessage: resolution.newRegionMessage,
    };
  });

  if (!txResult.ok) {
    return txResult;
  }

  revalidatePath("/saves");
  revalidatePath(`/play/${saveSlotId}`);
  return txResult;
}
