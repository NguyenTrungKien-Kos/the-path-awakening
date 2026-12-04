"use server";

import { revalidatePath } from "next/cache";
import { requireGameMaster } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import {
  type CreateGmItemInput,
  createGmItemSchema,
  type DeleteGmItemInput,
  deleteGmItemSchema,
  formatFirstGmValidationError,
  type UpdateGmItemInput,
  updateGmItemSchema,
} from "@/lib/validations/gm";

export type GmItemActionResult =
  | { ok: true; itemId: string; message: string }
  | { ok: false; error: string };

/** Creates a new non-story item in the world catalog (Game Master only). */
export async function createGmItemAction(
  input: CreateGmItemInput,
): Promise<GmItemActionResult> {
  await requireGameMaster();

  const parsed = createGmItemSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: formatFirstGmValidationError(parsed.error),
    };
  }

  const data = parsed.data;
  const existing = await prisma.item.findUnique({
    where: { slug: data.slug },
    select: { id: true },
  });

  if (existing) {
    return {
      ok: false,
      error: `Slug "${data.slug}" đã tồn tại. Vui lòng chọn slug khác.`,
    };
  }

  const created = await prisma.item.create({
    data: {
      slug: data.slug,
      name: data.name,
      type: data.type,
      lore: data.lore,
      iconKey: data.iconKey,
      buyPrice: data.buyPrice,
      sellPrice: data.sellPrice,
      atkBonus: data.atkBonus,
      defBonus: data.defBonus,
      hpRestore: data.hpRestore,
      manaRestore: data.manaRestore,
      isShopAvailable: data.isShopAvailable,
      shopNpcCode: data.isShopAvailable ? data.shopNpcCode : null,
      isStoryProtected: false,
    },
    select: { id: true, name: true },
  });

  revalidatePath("/gm/items");
  revalidatePath("/codex");
  revalidatePath("/play", "layout");

  return {
    ok: true,
    itemId: created.id,
    message: `Đã tạo vật phẩm "${created.name}".`,
  };
}

/** Updates an existing item's price, stats, Lore, and Shop visibility (Game Master only). */
export async function updateGmItemAction(
  input: UpdateGmItemInput,
): Promise<GmItemActionResult> {
  await requireGameMaster();

  const parsed = updateGmItemSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: formatFirstGmValidationError(parsed.error),
    };
  }

  const data = parsed.data;
  const existing = await prisma.item.findUnique({
    where: { id: data.id },
    select: { id: true },
  });

  if (!existing) {
    return {
      ok: false,
      error: "Không tìm thấy vật phẩm cần cập nhật.",
    };
  }

  const updated = await prisma.item.update({
    where: { id: data.id },
    data: {
      name: data.name,
      type: data.type,
      lore: data.lore,
      iconKey: data.iconKey,
      buyPrice: data.buyPrice,
      sellPrice: data.sellPrice,
      atkBonus: data.atkBonus,
      defBonus: data.defBonus,
      hpRestore: data.hpRestore,
      manaRestore: data.manaRestore,
      isShopAvailable: data.isShopAvailable,
      shopNpcCode: data.isShopAvailable ? data.shopNpcCode : null,
    },
    select: { id: true, name: true },
  });

  revalidatePath("/gm/items");
  revalidatePath("/codex");
  revalidatePath("/play", "layout");

  return {
    ok: true,
    itemId: updated.id,
    message: `Đã cập nhật vật phẩm "${updated.name}".`,
  };
}

/** Deletes a non-story item; blocks deletion if `isStoryProtected` is true. */
export async function deleteGmItemAction(
  input: DeleteGmItemInput,
): Promise<GmItemActionResult> {
  await requireGameMaster();

  const parsed = deleteGmItemSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: formatFirstGmValidationError(parsed.error),
    };
  }

  const existing = await prisma.item.findUnique({
    where: { id: parsed.data.id },
    select: { id: true, name: true, isStoryProtected: true },
  });

  if (!existing) {
    return {
      ok: false,
      error: "Không tìm thấy vật phẩm cần xóa.",
    };
  }

  if (existing.isStoryProtected) {
    return {
      ok: false,
      error: `Không thể xóa "${existing.name}" vì đây là vật phẩm cốt truyện được bảo vệ.`,
    };
  }

  const deleted = await prisma.item.deleteMany({
    where: {
      id: existing.id,
      isStoryProtected: false,
    },
  });

  if (deleted.count !== 1) {
    return {
      ok: false,
      error: "Không thể xóa vật phẩm này ở thời điểm hiện tại.",
    };
  }

  revalidatePath("/gm/items");
  revalidatePath("/codex");
  revalidatePath("/play", "layout");

  return {
    ok: true,
    itemId: existing.id,
    message: `Đã xóa vật phẩm "${existing.name}".`,
  };
}
