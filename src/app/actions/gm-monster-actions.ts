"use server";

import { revalidatePath } from "next/cache";
import { requireGameMaster } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import {
  formatFirstGmValidationError,
  type UpdateGmMonsterInput,
  updateGmMonsterSchema,
} from "@/lib/validations/gm";

export type GmMonsterActionResult =
  | { ok: true; monsterId: string; message: string }
  | { ok: false; error: string };

/** Updates a monster or Boss's combat stats, Coin/EXP drops, and Bestiary Lore (Game Master only). */
export async function updateGmMonsterAction(
  input: UpdateGmMonsterInput,
): Promise<GmMonsterActionResult> {
  await requireGameMaster();

  const parsed = updateGmMonsterSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: formatFirstGmValidationError(parsed.error),
    };
  }

  const data = parsed.data;
  const existing = await prisma.monster.findUnique({
    where: { id: data.id },
    select: { id: true, name: true },
  });

  if (!existing) {
    return {
      ok: false,
      error: "Không tìm thấy sinh vật cần cập nhật.",
    };
  }

  const updated = await prisma.monster.update({
    where: { id: existing.id },
    data: {
      maxHp: data.maxHp,
      atk: data.atk,
      def: data.def,
      speed: data.speed,
      expReward: data.expReward,
      coinMin: data.coinMin,
      coinMax: data.coinMax,
      lore: data.lore,
    },
    select: { id: true, name: true },
  });

  revalidatePath("/gm/monsters");
  revalidatePath("/codex");
  revalidatePath("/play", "layout");

  return {
    ok: true,
    monsterId: updated.id,
    message: `Đã cập nhật thông số cho "${updated.name}".`,
  };
}
