import { z } from "zod";
import type { ItemType, QuestType } from "@/generated/prisma/enums";
import { ASSET_MANIFEST, isValidSpriteKey, type SpriteKey } from "@/lib/game/assets/manifest";
import { SHOP_NPC_CODES, VALID_MAP_IDS } from "@/lib/validations/gameplay";
import {
  clampPage,
  getFirstSearchParam,
  ITEM_TYPES,
  MAX_SEARCH_QUERY_LENGTH,
  pageNumberSchema,
  type RawSearchParams,
  searchQuerySchema,
} from "@/lib/validations/search-params";

export const GM_ITEMS_PAGE_SIZE = 8;

export const GM_QUEST_OBJECTIVE_TYPES = [
  "KILL",
  "COLLECT",
  "INTERACT",
  "DEFEAT_BOSS",
] as const;

export const GM_NPC_CODES = [
  "elder",
  "luna",
  "bloomer",
  "gareth",
  "orin",
] as const;

export const GM_NPC_LABELS: Readonly<
  Record<(typeof GM_NPC_CODES)[number], string>
> = {
  elder: "Già Làng",
  luna: "Luna",
  bloomer: "Thầy thuốc Bloomer",
  gareth: "Lính gác Gareth",
  orin: "Thợ rèn Orin",
};

export const GM_ITEM_SPRITE_OPTIONS = (
  Object.keys(ASSET_MANIFEST) as SpriteKey[]
)
  .filter((key) => ASSET_MANIFEST[key].category === "item")
  .map((key) => ({
    key,
    label: ASSET_MANIFEST[key].label,
  }));

export const gmShopFilterSchema = z.enum(["ALL", "SHOP", "NON_SHOP"]);
export type GmShopFilter = z.infer<typeof gmShopFilterSchema>;

export const gmQuestTypeFilterSchema = z.enum(["ALL", "MAIN", "SIDE"]);
export type GmQuestTypeFilter = z.infer<typeof gmQuestTypeFilterSchema>;

const itemBaseFields = {
  name: z
    .string()
    .trim()
    .min(2, { error: "Tên vật phẩm phải có ít nhất 2 ký tự." })
    .max(64, { error: "Tên vật phẩm tối đa 64 ký tự." }),
  type: z.enum(ITEM_TYPES, {
    error: "Loại vật phẩm không hợp lệ.",
  }),
  lore: z
    .string()
    .trim()
    .min(4, { error: "Mô tả Lore phải có ít nhất 4 ký tự." })
    .max(500, { error: "Mô tả Lore tối đa 500 ký tự." }),
  iconKey: z
    .string()
    .trim()
    .refine((value) => isValidSpriteKey(value), {
      error: "Biểu tượng sprite của vật phẩm không hợp lệ.",
    }),
  buyPrice: z.coerce
    .number({ error: "Giá mua phải là số nguyên." })
    .int({ error: "Giá mua phải là số nguyên." })
    .min(0, { error: "Giá mua không được âm." })
    .max(99999, { error: "Giá mua tối đa 99.999 Coin." }),
  sellPrice: z.coerce
    .number({ error: "Giá bán phải là số nguyên." })
    .int({ error: "Giá bán phải là số nguyên." })
    .min(0, { error: "Giá bán không được âm." })
    .max(99999, { error: "Giá bán tối đa 99.999 Coin." }),
  atkBonus: z.coerce
    .number({ error: "Chỉ số ATK phải là số nguyên." })
    .int({ error: "Chỉ số ATK phải là số nguyên." })
    .min(0, { error: "Chỉ số ATK không được âm." })
    .max(999, { error: "Chỉ số ATK tối đa 999." }),
  defBonus: z.coerce
    .number({ error: "Chỉ số DEF phải là số nguyên." })
    .int({ error: "Chỉ số DEF phải là số nguyên." })
    .min(0, { error: "Chỉ số DEF không được âm." })
    .max(999, { error: "Chỉ số DEF tối đa 999." }),
  hpRestore: z.coerce
    .number({ error: "Hồi HP phải là số nguyên." })
    .int({ error: "Hồi HP phải là số nguyên." })
    .min(0, { error: "Hồi HP không được âm." })
    .max(9999, { error: "Hồi HP tối đa 9.999." }),
  manaRestore: z.coerce
    .number({ error: "Hồi Mana phải là số nguyên." })
    .int({ error: "Hồi Mana phải là số nguyên." })
    .min(0, { error: "Hồi Mana không được âm." })
    .max(9999, { error: "Hồi Mana tối đa 9.999." }),
  isShopAvailable: z.boolean(),
  shopNpcCode: z
    .enum(SHOP_NPC_CODES, {
      error: "NPC cửa hàng chỉ có thể là bloomer hoặc orin.",
    })
    .nullable(),
};

function validateShopConsistency(
  data: { isShopAvailable: boolean; shopNpcCode: string | null },
  ctx: z.RefinementCtx,
) {
  if (data.isShopAvailable && !data.shopNpcCode) {
    ctx.addIssue({
      code: "custom",
      path: ["shopNpcCode"],
      message: "Vui lòng chọn NPC bán hàng (Bloomer hoặc Orin) khi bật Shop.",
    });
  }
}

export const createGmItemSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .min(2, { error: "Slug vật phẩm phải có ít nhất 2 ký tự." })
      .max(48, { error: "Slug vật phẩm tối đa 48 ký tự." })
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
        error: "Slug chỉ được gồm chữ thường, số và dấu gạch ngang '-'.",
      }),
    ...itemBaseFields,
  })
  .superRefine(validateShopConsistency);

export const updateGmItemSchema = z
  .object({
    id: z.string().trim().min(1, { error: "Thiếu mã vật phẩm." }),
    ...itemBaseFields,
  })
  .superRefine(validateShopConsistency);

export const deleteGmItemSchema = z.object({
  id: z.string().trim().min(1, { error: "Thiếu mã vật phẩm cần xóa." }),
});

const questMutableFields = {
  title: z
    .string()
    .trim()
    .min(2, { error: "Tiêu đề nhiệm vụ phải có ít nhất 2 ký tự." })
    .max(80, { error: "Tiêu đề nhiệm vụ tối đa 80 ký tự." }),
  summary: z
    .string()
    .trim()
    .min(4, { error: "Tóm tắt nhiệm vụ phải có ít nhất 4 ký tự." })
    .max(180, { error: "Tóm tắt nhiệm vụ tối đa 180 ký tự." }),
  description: z
    .string()
    .trim()
    .min(8, { error: "Mô tả chi tiết phải có ít nhất 8 ký tự." })
    .max(800, { error: "Mô tả chi tiết tối đa 800 ký tự." }),
  minLevel: z.coerce
    .number({ error: "Cấp độ yêu cầu phải là số nguyên." })
    .int({ error: "Cấp độ yêu cầu phải là số nguyên." })
    .min(1, { error: "Cấp độ yêu cầu tối thiểu là 1." })
    .max(99, { error: "Cấp độ yêu cầu tối đa là 99." }),
  targetCount: z.coerce
    .number({ error: "Số lượng mục tiêu phải là số nguyên." })
    .int({ error: "Số lượng mục tiêu phải là số nguyên." })
    .min(1, { error: "Số lượng mục tiêu tối thiểu là 1." })
    .max(999, { error: "Số lượng mục tiêu tối đa là 999." }),
  rewardCoin: z.coerce
    .number({ error: "Coin thưởng phải là số nguyên." })
    .int({ error: "Coin thưởng phải là số nguyên." })
    .min(0, { error: "Coin thưởng không được âm." })
    .max(99999, { error: "Coin thưởng tối đa 99.999." }),
  rewardExp: z.coerce
    .number({ error: "EXP thưởng phải là số nguyên." })
    .int({ error: "EXP thưởng phải là số nguyên." })
    .min(0, { error: "EXP thưởng không được âm." })
    .max(999999, { error: "EXP thưởng tối đa 999.999." }),
  rewardTitle: z
    .string()
    .trim()
    .max(64, { error: "Danh hiệu thưởng tối đa 64 ký tự." })
    .nullable()
    .optional(),
};

export const updateGmQuestSchema = z.object({
  id: z.string().trim().min(1, { error: "Thiếu mã nhiệm vụ." }),
  ...questMutableFields,
});

export const createSideQuestSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, { error: "Mã nhiệm vụ phải có ít nhất 2 ký tự." })
    .max(16, { error: "Mã nhiệm vụ tối đa 16 ký tự." })
    .regex(/^[A-Z][A-Z0-9_-]*$/, {
      error: "Mã nhiệm vụ phải bắt đầu bằng chữ in hoa và chỉ gồm A-Z, 0-9, '-' hoặc '_'.",
    })
    .refine((value) => !value.startsWith("MQ"), {
      error: "Mã nhiệm vụ phụ không được trùng tiền tố nhiệm vụ chính (MQ).",
    }),
  ...questMutableFields,
  giverNpcCode: z.enum(GM_NPC_CODES, {
    error: "NPC giao nhiệm vụ không hợp lệ.",
  }),
  turnInNpcCode: z.enum(GM_NPC_CODES, {
    error: "NPC trả nhiệm vụ không hợp lệ.",
  }),
  objectiveType: z.enum(GM_QUEST_OBJECTIVE_TYPES, {
    error: "Loại mục tiêu nhiệm vụ không hợp lệ.",
  }),
  targetSlug: z
    .string()
    .trim()
    .max(64, { error: "Slug mục tiêu tối đa 64 ký tự." })
    .nullable()
    .optional(),
  targetMap: z
    .enum(VALID_MAP_IDS, {
      error: "Bản đồ mục tiêu không hợp lệ.",
    })
    .nullable()
    .optional(),
});

export const deleteSideQuestSchema = z.object({
  id: z.string().trim().min(1, { error: "Thiếu mã nhiệm vụ cần xóa." }),
});

export interface ParsedGmItemsSearchParams {
  q: string;
  type: "ALL" | ItemType;
  shop: GmShopFilter;
  page: number;
}

export function parseGmItemsSearchParams(
  rawSearchParams: RawSearchParams,
): ParsedGmItemsSearchParams {
  const rawQ = getFirstSearchParam(rawSearchParams.q);
  const rawType = getFirstSearchParam(rawSearchParams.type);
  const rawShop = getFirstSearchParam(rawSearchParams.shop);
  const rawPage = getFirstSearchParam(rawSearchParams.page);

  const qResult = searchQuerySchema.safeParse(rawQ ?? "");
  const q = qResult.success
    ? qResult.data
    : (rawQ ?? "").trim().slice(0, MAX_SEARCH_QUERY_LENGTH);

  const typeResult = z.enum(ITEM_TYPES).safeParse(rawType?.trim());
  const type = typeResult.success ? typeResult.data : "ALL";

  const shopResult = gmShopFilterSchema.safeParse(rawShop?.trim());
  const shop = shopResult.success ? shopResult.data : "ALL";

  const pageResult = pageNumberSchema.safeParse(rawPage ?? 1);
  const page = pageResult.success ? clampPage(pageResult.data, 9999) : 1;

  return { q, type, shop, page };
}

export function buildGmItemsHref(params: {
  q?: string;
  type?: string;
  shop?: GmShopFilter;
  page?: number;
}): string {
  const search = new URLSearchParams();
  const trimmedQ = params.q?.trim();
  if (trimmedQ) {
    search.set("q", trimmedQ.slice(0, MAX_SEARCH_QUERY_LENGTH));
  }
  if (params.type && params.type !== "ALL") {
    search.set("type", params.type);
  }
  if (params.shop && params.shop !== "ALL") {
    search.set("shop", params.shop);
  }
  if (params.page && params.page > 1) {
    search.set("page", String(Math.floor(params.page)));
  }

  const query = search.toString();
  return query ? `/gm/items?${query}` : "/gm/items";
}

export interface ParsedGmQuestsSearchParams {
  q: string;
  type: "ALL" | QuestType;
}

export function parseGmQuestsSearchParams(
  rawSearchParams: RawSearchParams,
): ParsedGmQuestsSearchParams {
  const rawQ = getFirstSearchParam(rawSearchParams.q);
  const rawType = getFirstSearchParam(rawSearchParams.type);

  const qResult = searchQuerySchema.safeParse(rawQ ?? "");
  const q = qResult.success
    ? qResult.data
    : (rawQ ?? "").trim().slice(0, MAX_SEARCH_QUERY_LENGTH);

  const typeResult = gmQuestTypeFilterSchema.safeParse(rawType?.trim());
  const type = typeResult.success ? typeResult.data : "ALL";

  return { q, type };
}

export function buildGmQuestsHref(params: {
  q?: string;
  type?: GmQuestTypeFilter;
}): string {
  const search = new URLSearchParams();
  const trimmedQ = params.q?.trim();
  if (trimmedQ) {
    search.set("q", trimmedQ.slice(0, MAX_SEARCH_QUERY_LENGTH));
  }
  if (params.type && params.type !== "ALL") {
    search.set("type", params.type);
  }
  const query = search.toString();
  return query ? `/gm/quests?${query}` : "/gm/quests";
}

export function formatFirstGmValidationError(error: z.ZodError): string {
  const flattened = z.flattenError(error);
  if (flattened.formErrors[0]) {
    return flattened.formErrors[0];
  }
  const fieldErrors = flattened.fieldErrors as Record<
    string,
    string[] | undefined
  >;
  for (const messages of Object.values(fieldErrors)) {
    if (Array.isArray(messages) && messages.length > 0 && messages[0]) {
      return messages[0];
    }
  }
  return "Dữ liệu Game Master không hợp lệ.";
}

export type CreateGmItemInput = z.input<typeof createGmItemSchema>;
export type UpdateGmItemInput = z.input<typeof updateGmItemSchema>;
export type DeleteGmItemInput = z.input<typeof deleteGmItemSchema>;
export type UpdateGmQuestInput = z.input<typeof updateGmQuestSchema>;
export type CreateSideQuestInput = z.input<typeof createSideQuestSchema>;
export type DeleteSideQuestInput = z.input<typeof deleteSideQuestSchema>;
