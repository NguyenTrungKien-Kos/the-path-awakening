"use server";

import { revalidatePath } from "next/cache";
import type { ItemType, PathwayType } from "@/generated/prisma/enums";
import { requireOwnedSaveSlot, requireUser } from "@/lib/dal";
import { applyExpGain, MQ7_MIN_LEVEL } from "@/lib/game/mechanics";
import { prisma } from "@/lib/prisma";
import {
  type AwakenPathwayInput,
  awakenPathwaySchema,
  type BuyNpcItemInput,
  buyNpcItemSchema,
  type ComeBackToVillageInput,
  comeBackToVillageSchema,
  type ConsumeItemInput,
  consumeItemSchema,
  formatFirstGameplayValidationError,
  type SaveCheckpointInput,
  saveCheckpointSchema,
  type ToggleEquipItemInput,
  toggleEquipItemSchema,
  VILLAGE_SPAWN,
} from "@/lib/validations/gameplay";

export type AwakenPathwayResult =
  | {
      ok: true;
      saveSlotId: string;
      pathway: Exclude<PathwayType, "NONE">;
      unlockedQuestCode: string;
    }
  | { ok: false; error: string };

export type SaveCheckpointResult =
  | {
      ok: true;
      saveSlotId: string;
      currentMap: string;
      posX: number;
      posY: number;
      level: number;
      exp: number;
      hp: number;
      maxHp: number;
      mana: number;
      maxMana: number;
      baseAtk: number;
      baseDef: number;
      coin: number;
      playTimeSeconds: number;
      levelsGained: number;
    }
  | { ok: false; error: string };

export type ToggleEquipItemResult =
  | {
      ok: true;
      saveSlotId: string;
      saveInventoryId: string;
      itemSlug: string;
      itemType: ItemType;
      isEquipped: boolean;
    }
  | { ok: false; error: string };

export type ConsumeItemResult =
  | {
      ok: true;
      saveSlotId: string;
      saveInventoryId: string;
      remainingQuantity: number;
      hp: number;
      mana: number;
      hpRestored: number;
      manaRestored: number;
    }
  | { ok: false; error: string };

export type BuyNpcItemResult =
  | {
      ok: true;
      saveSlotId: string;
      saveInventoryId: string;
      itemSlug: string;
      itemName: string;
      quantity: number;
      unitPrice: number;
      totalCost: number;
      remainingCoin: number;
    }
  | { ok: false; error: string };

export type ComeBackToVillageResult =
  | {
      ok: true;
      saveSlotId: string;
      hp: number;
      mana: number;
      currentMap: string;
      posX: number;
      posY: number;
    }
  | { ok: false; error: string };

const FIRST_MAIN_QUEST_CODE = "MQ1";

/**
 * Awakens one of the three Pathway Sparks (`FLAMUS | AQUAMUS | BLOOMUS`) once per Save Slot
 * and unlocks `MQ1` for the player.
 */
export async function awakenPathwayAction(
  input: AwakenPathwayInput,
): Promise<AwakenPathwayResult> {
  const user = await requireUser();

  const parsed = awakenPathwaySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: formatFirstGameplayValidationError(parsed.error) };
  }

  const { saveSlotId, pathway } = parsed.data;
  const ownedSave = await requireOwnedSaveSlot(saveSlotId, user.id);

  if (!ownedSave.hasCompletedIntro) {
    return {
      ok: false,
      error: "Cần hoàn tất Intro Cutscene trước khi thức tỉnh Pathway.",
    };
  }

  if (ownedSave.pathway !== "NONE") {
    return {
      ok: false,
      error: "Nhân vật đã thức tỉnh Pathway và không thể chọn lại.",
    };
  }

  const txResult = await prisma.$transaction(async (tx) => {
    const updated = await tx.saveSlot.updateMany({
      where: {
        id: saveSlotId,
        userId: user.id,
        pathway: "NONE",
        hasCompletedIntro: true,
      },
      data: { pathway },
    });

    if (updated.count !== 1) {
      return {
        ok: false as const,
        error: "Nhân vật đã thức tỉnh Pathway trước đó.",
      };
    }

    const mq1 = await tx.quest.findUnique({
      where: { code: FIRST_MAIN_QUEST_CODE },
      select: { id: true },
    });

    if (mq1) {
      const unlocked = await tx.saveQuest.updateMany({
        where: {
          saveSlotId,
          questId: mq1.id,
          status: "LOCKED",
        },
        data: { status: "AVAILABLE" },
      });

      if (unlocked.count === 0) {
        const existingSaveQuest = await tx.saveQuest.findUnique({
          where: {
            saveSlotId_questId: {
              saveSlotId,
              questId: mq1.id,
            },
          },
          select: { id: true },
        });

        if (!existingSaveQuest) {
          await tx.saveQuest.create({
            data: {
              saveSlotId,
              questId: mq1.id,
              status: "AVAILABLE",
              progress: 0,
            },
          });
        }
      }
    }

    return { ok: true as const };
  });

  if (!txResult.ok) {
    return txResult;
  }

  revalidatePath("/saves");
  revalidatePath(`/play/${saveSlotId}`);

  return {
    ok: true,
    saveSlotId,
    pathway,
    unlockedQuestCode: FIRST_MAIN_QUEST_CODE,
  };
}

/**
 * Syncs player map, coordinates, HP/Mana, collected Coin/EXP, and playtime to PostgreSQL.
 * Level-ups and stat growth are computed deterministically on the server.
 */
export async function saveCheckpointAction(
  input: SaveCheckpointInput,
): Promise<SaveCheckpointResult> {
  const user = await requireUser();

  const parsed = saveCheckpointSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: formatFirstGameplayValidationError(parsed.error) };
  }

  const {
    saveSlotId,
    currentMap,
    posX,
    posY,
    hp,
    mana,
    coinGained,
    expGained,
    playTimeDeltaSeconds,
  } = parsed.data;

  await requireOwnedSaveSlot(saveSlotId, user.id);

  const txResult = await prisma.$transaction(async (tx) => {
    const latest = await tx.saveSlot.findFirst({
      where: { id: saveSlotId, userId: user.id },
    });

    if (!latest) {
      return {
        ok: false as const,
        error: "Không tìm thấy Save Slot thuộc tài khoản của bạn.",
      };
    }

    const leveled = applyExpGain(
      {
        level: latest.level,
        exp: latest.exp,
        hp: latest.hp,
        maxHp: latest.maxHp,
        mana: latest.mana,
        maxMana: latest.maxMana,
        baseAtk: latest.baseAtk,
        baseDef: latest.baseDef,
      },
      expGained,
    );

    const clampedHp =
      leveled.levelsGained > 0 && hp > 0
        ? leveled.maxHp
        : Math.min(leveled.maxHp, Math.max(0, hp));
    const clampedMana =
      leveled.levelsGained > 0 && hp > 0
        ? leveled.maxMana
        : Math.min(leveled.maxMana, Math.max(0, mana));
    const nextCoin = latest.coin + coinGained;
    const nextPlayTime = latest.playTimeSeconds + playTimeDeltaSeconds;

    const updated = await tx.saveSlot.updateMany({
      where: {
        id: saveSlotId,
        userId: user.id,
      },
      data: {
        currentMap,
        posX,
        posY,
        level: leveled.level,
        exp: leveled.exp,
        hp: clampedHp,
        maxHp: leveled.maxHp,
        mana: clampedMana,
        maxMana: leveled.maxMana,
        baseAtk: leveled.baseAtk,
        baseDef: leveled.baseDef,
        coin: nextCoin,
        playTimeSeconds: nextPlayTime,
      },
    });

    if (updated.count !== 1) {
      return {
        ok: false as const,
        error: "Không thể đồng bộ checkpoint cho Save Slot này.",
      };
    }

    if (leveled.levelsGained > 0) {
      const eligibleSideQuests = await tx.quest.findMany({
        where: {
          type: "SIDE",
          prerequisiteQuestCode: null,
          minLevel: { lte: leveled.level },
        },
        select: { id: true },
      });

      if (eligibleSideQuests.length > 0) {
        await tx.saveQuest.updateMany({
          where: {
            saveSlotId,
            questId: { in: eligibleSideQuests.map((quest) => quest.id) },
            status: "LOCKED",
          },
          data: { status: "AVAILABLE" },
        });
      }

      if (leveled.level >= MQ7_MIN_LEVEL) {
        const mq6Completed = await tx.saveQuest.findFirst({
          where: {
            saveSlotId,
            status: "COMPLETED",
            quest: { code: "MQ6" },
          },
          select: { id: true },
        });
        if (mq6Completed) {
          await tx.saveQuest.updateMany({
            where: {
              saveSlotId,
              status: "LOCKED",
              quest: { code: "MQ7" },
            },
            data: { status: "AVAILABLE" },
          });
        }
      }
    }

    return {
      ok: true as const,
      saveSlotId,
      currentMap,
      posX,
      posY,
      level: leveled.level,
      exp: leveled.exp,
      hp: clampedHp,
      maxHp: leveled.maxHp,
      mana: clampedMana,
      maxMana: leveled.maxMana,
      baseAtk: leveled.baseAtk,
      baseDef: leveled.baseDef,
      coin: nextCoin,
      playTimeSeconds: nextPlayTime,
      levelsGained: leveled.levelsGained,
    };
  });

  if (!txResult.ok) {
    return txResult;
  }

  revalidatePath("/saves");

  return txResult;
}

/**
 * Equips or unequips a `WEAPON` or `ARMOR` item in the player's `SaveInventory`.
 * Automatically unequips any other equipped item of the same `ItemType`.
 */
export async function toggleEquipItemAction(
  input: ToggleEquipItemInput,
): Promise<ToggleEquipItemResult> {
  const user = await requireUser();

  const parsed = toggleEquipItemSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: formatFirstGameplayValidationError(parsed.error) };
  }

  const { saveSlotId, saveInventoryId } = parsed.data;
  await requireOwnedSaveSlot(saveSlotId, user.id);

  const txResult = await prisma.$transaction(async (tx) => {
    const targetInv = await tx.saveInventory.findFirst({
      where: {
        id: saveInventoryId,
        saveSlotId,
      },
      include: {
        item: {
          select: {
            slug: true,
            type: true,
          },
        },
      },
    });

    if (!targetInv || targetInv.quantity <= 0) {
      return {
        ok: false as const,
        error: "Không tìm thấy vật phẩm trong túi đồ.",
      };
    }

    if (targetInv.item.type !== "WEAPON" && targetInv.item.type !== "ARMOR") {
      return {
        ok: false as const,
        error: "Chỉ có thể trang bị vũ khí hoặc áo giáp.",
      };
    }

    const nextEquipped = !targetInv.isEquipped;

    if (nextEquipped) {
      const currentlyEquipped = await tx.saveInventory.findMany({
        where: {
          saveSlotId,
          isEquipped: true,
        },
        include: {
          item: {
            select: { type: true },
          },
        },
      });

      const sameTypeIds = currentlyEquipped
        .filter((entry) => entry.item.type === targetInv.item.type)
        .map((entry) => entry.id);

      if (sameTypeIds.length > 0) {
        await tx.saveInventory.updateMany({
          where: {
            id: { in: sameTypeIds },
            saveSlotId,
          },
          data: { isEquipped: false },
        });
      }
    }

    const updated = await tx.saveInventory.updateMany({
      where: {
        id: targetInv.id,
        saveSlotId,
      },
      data: { isEquipped: nextEquipped },
    });

    if (updated.count !== 1) {
      return {
        ok: false as const,
        error: "Không thể cập nhật trạng thái trang bị.",
      };
    }

    return {
      ok: true as const,
      saveSlotId,
      saveInventoryId: targetInv.id,
      itemSlug: targetInv.item.slug,
      itemType: targetInv.item.type,
      isEquipped: nextEquipped,
    };
  });

  if (!txResult.ok) {
    return txResult;
  }

  revalidatePath("/saves");
  revalidatePath(`/play/${saveSlotId}`);

  return txResult;
}

/**
 * Consumes a `POTION` from `SaveInventory`, restores HP/Mana up to max caps,
 * and decrements or removes the inventory row inside a transaction.
 */
export async function consumeItemAction(
  input: ConsumeItemInput,
): Promise<ConsumeItemResult> {
  const user = await requireUser();

  const parsed = consumeItemSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: formatFirstGameplayValidationError(parsed.error) };
  }

  const { saveSlotId, saveInventoryId } = parsed.data;
  await requireOwnedSaveSlot(saveSlotId, user.id);

  const txResult = await prisma.$transaction(async (tx) => {
    const latestSave = await tx.saveSlot.findFirst({
      where: { id: saveSlotId, userId: user.id },
      select: {
        hp: true,
        maxHp: true,
        mana: true,
        maxMana: true,
      },
    });

    if (!latestSave) {
      return {
        ok: false as const,
        error: "Không tìm thấy Save Slot thuộc tài khoản của bạn.",
      };
    }

    if (latestSave.hp <= 0) {
      return {
        ok: false as const,
        error: "Nhân vật đã gục ngã, hãy chọn Come Back để hồi sinh tại làng.",
      };
    }

    const inv = await tx.saveInventory.findFirst({
      where: {
        id: saveInventoryId,
        saveSlotId,
      },
      include: {
        item: {
          select: {
            type: true,
            hpRestore: true,
            manaRestore: true,
          },
        },
      },
    });

    if (!inv || inv.quantity <= 0) {
      return {
        ok: false as const,
        error: "Không tìm thấy vật phẩm trong túi đồ.",
      };
    }

    const { type, hpRestore, manaRestore } = inv.item;
    if (type !== "POTION" || (hpRestore <= 0 && manaRestore <= 0)) {
      return {
        ok: false as const,
        error: "Vật phẩm này không thể sử dụng trực tiếp.",
      };
    }

    const canRestoreHp = hpRestore > 0 && latestSave.hp < latestSave.maxHp;
    const canRestoreMana = manaRestore > 0 && latestSave.mana < latestSave.maxMana;
    if (!canRestoreHp && !canRestoreMana) {
      return {
        ok: false as const,
        error:
          hpRestore > 0 && manaRestore === 0
            ? "HP đã đầy, không cần sử dụng thuốc."
            : manaRestore > 0 && hpRestore === 0
              ? "Mana đã đầy, không cần sử dụng thuốc."
              : "HP và Mana đều đã đầy.",
      };
    }

    const nextHp = Math.min(latestSave.maxHp, latestSave.hp + hpRestore);
    const nextMana = Math.min(latestSave.maxMana, latestSave.mana + manaRestore);

    const saveUpdated = await tx.saveSlot.updateMany({
      where: {
        id: saveSlotId,
        userId: user.id,
      },
      data: {
        hp: nextHp,
        mana: nextMana,
      },
    });

    if (saveUpdated.count !== 1) {
      return {
        ok: false as const,
        error: "Không thể cập nhật chỉ số HP/Mana.",
      };
    }

    if (inv.quantity > 1) {
      const invUpdated = await tx.saveInventory.updateMany({
        where: {
          id: inv.id,
          saveSlotId,
          quantity: { gte: 1 },
        },
        data: {
          quantity: { decrement: 1 },
        },
      });
      if (invUpdated.count !== 1) {
        throw new Error("Failed to decrement consumed item quantity");
      }
    } else {
      const invDeleted = await tx.saveInventory.deleteMany({
        where: {
          id: inv.id,
          saveSlotId,
        },
      });
      if (invDeleted.count !== 1) {
        throw new Error("Failed to remove empty consumed item row");
      }
    }

    return {
      ok: true as const,
      saveSlotId,
      saveInventoryId: inv.id,
      remainingQuantity: inv.quantity - 1,
      hp: nextHp,
      mana: nextMana,
      hpRestored: nextHp - latestSave.hp,
      manaRestored: nextMana - latestSave.mana,
    };
  });

  if (!txResult.ok) {
    return txResult;
  }

  revalidatePath("/saves");
  revalidatePath(`/play/${saveSlotId}`);

  return txResult;
}

/**
 * Purchases an item from an NPC shop (`bloomer` or `orin`) using the latest `buyPrice`
 * from PostgreSQL, deducting Coin and adding the item atomically in one transaction.
 */
export async function buyNpcItemAction(
  input: BuyNpcItemInput,
): Promise<BuyNpcItemResult> {
  const user = await requireUser();

  const parsed = buyNpcItemSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: formatFirstGameplayValidationError(parsed.error) };
  }

  const { saveSlotId, npcCode, itemSlug, quantity } = parsed.data;
  await requireOwnedSaveSlot(saveSlotId, user.id);

  const txResult = await prisma.$transaction(async (tx) => {
    const item = await tx.item.findUnique({
      where: { slug: itemSlug },
      select: {
        id: true,
        slug: true,
        name: true,
        buyPrice: true,
        isShopAvailable: true,
        shopNpcCode: true,
      },
    });

    if (
      !item ||
      !item.isShopAvailable ||
      item.shopNpcCode !== npcCode ||
      item.buyPrice <= 0
    ) {
      return {
        ok: false as const,
        error: "Vật phẩm này hiện không được bán tại cửa hàng này.",
      };
    }

    const latestSave = await tx.saveSlot.findFirst({
      where: { id: saveSlotId, userId: user.id },
      select: { coin: true },
    });

    if (!latestSave) {
      return {
        ok: false as const,
        error: "Không tìm thấy Save Slot thuộc tài khoản của bạn.",
      };
    }

    const totalCost = item.buyPrice * quantity;
    if (latestSave.coin < totalCost) {
      return {
        ok: false as const,
        error: `Không đủ Coin (cần ${totalCost} Coin, hiện có ${latestSave.coin} Coin).`,
      };
    }

    const coinUpdated = await tx.saveSlot.updateMany({
      where: {
        id: saveSlotId,
        userId: user.id,
        coin: { gte: totalCost },
      },
      data: {
        coin: { decrement: totalCost },
      },
    });

    if (coinUpdated.count !== 1) {
      return {
        ok: false as const,
        error: "Số dư Coin không đủ để thực hiện giao dịch.",
      };
    }

    const existingInv = await tx.saveInventory.findUnique({
      where: {
        saveSlotId_itemId_infusedPathway: {
          saveSlotId,
          itemId: item.id,
          infusedPathway: "NONE",
        },
      },
      select: { id: true },
    });

    let saveInventoryId: string;
    if (existingInv) {
      const invUpdated = await tx.saveInventory.updateMany({
        where: {
          id: existingInv.id,
          saveSlotId,
        },
        data: {
          quantity: { increment: quantity },
        },
      });
      if (invUpdated.count !== 1) {
        throw new Error("Failed to increment purchased item quantity");
      }
      saveInventoryId = existingInv.id;
    } else {
      const createdInv = await tx.saveInventory.create({
        data: {
          saveSlotId,
          itemId: item.id,
          quantity,
          isEquipped: false,
          infusedPathway: "NONE",
        },
        select: { id: true },
      });
      saveInventoryId = createdInv.id;
    }

    return {
      ok: true as const,
      saveSlotId,
      saveInventoryId,
      itemSlug: item.slug,
      itemName: item.name,
      quantity,
      unitPrice: item.buyPrice,
      totalCost,
      remainingCoin: latestSave.coin - totalCost,
    };
  });

  if (!txResult.ok) {
    return txResult;
  }

  revalidatePath("/saves");
  revalidatePath(`/play/${saveSlotId}`);

  return txResult;
}

/**
 * Revives a fallen player upon clicking **Come Back**, restoring 100% HP/Mana
 * and returning them to `shivering_candle`.
 */
export async function comeBackToVillageAction(
  input: ComeBackToVillageInput,
): Promise<ComeBackToVillageResult> {
  const user = await requireUser();

  const parsed = comeBackToVillageSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: formatFirstGameplayValidationError(parsed.error) };
  }

  const { saveSlotId } = parsed.data;
  await requireOwnedSaveSlot(saveSlotId, user.id);

  const txResult = await prisma.$transaction(async (tx) => {
    const latestSave = await tx.saveSlot.findFirst({
      where: { id: saveSlotId, userId: user.id },
      select: {
        maxHp: true,
        maxMana: true,
      },
    });

    if (!latestSave) {
      return {
        ok: false as const,
        error: "Không tìm thấy Save Slot thuộc tài khoản của bạn.",
      };
    }

    const updated = await tx.saveSlot.updateMany({
      where: {
        id: saveSlotId,
        userId: user.id,
      },
      data: {
        hp: latestSave.maxHp,
        mana: latestSave.maxMana,
        currentMap: VILLAGE_SPAWN.mapId,
        posX: VILLAGE_SPAWN.x,
        posY: VILLAGE_SPAWN.y,
      },
    });

    if (updated.count !== 1) {
      return {
        ok: false as const,
        error: "Không thể hồi sinh nhân vật về làng.",
      };
    }

    return {
      ok: true as const,
      saveSlotId,
      hp: latestSave.maxHp,
      mana: latestSave.maxMana,
      currentMap: VILLAGE_SPAWN.mapId,
      posX: VILLAGE_SPAWN.x,
      posY: VILLAGE_SPAWN.y,
    };
  });

  if (!txResult.ok) {
    return txResult;
  }

  revalidatePath("/saves");
  revalidatePath(`/play/${saveSlotId}`);

  return txResult;
}
