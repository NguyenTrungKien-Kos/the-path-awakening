import { z } from "zod";
import type { ItemType, QuestType } from "@/generated/prisma/enums";
import { ASSET_MANIFEST, isValidSpriteKey, type SpriteKey } from "@/lib/game/assets/manifest";
import { SHOP_NPC_CODES, VALID_MAP_IDS } from "@/lib/validations/gameplay";
import {
  clampPage,
  getFirstSearchParam,
  ITEM_TYPES,
  MAX_SEARCH_QUERY_LENGTH,
  MONSTER_CATEGORIES,
  pageNumberSchema,
  type RawSearchParams,
  searchQuerySchema,
} from "@/lib/validations/search-params";
import type { MonsterCategory } from "@/generated/prisma/enums";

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

export type GmNpcCode = (typeof GM_NPC_CODES)[number];

export const createGmDialogueSchema = z.object({
  npcCode: z.enum(GM_NPC_CODES, {
    error: "NPC không hợp lệ.",
  }),
  contextKey: z
    .string()
    .trim()
    .min(2, { error: "Ngữ cảnh thoại phải có ít nhất 2 ký tự." })
    .max(64, { error: "Ngữ cảnh thoại tối đa 64 ký tự." })
    .regex(/^[a-z0-9_:-]+$/, {
      error: "Ngữ cảnh thoại chỉ gồm chữ thường, số, '_', ':' hoặc '-'.",
    }),
  stepOrder: z.coerce
    .number({ error: "Thứ tự bước thoại phải là số nguyên." })
    .int({ error: "Thứ tự bước thoại phải là số nguyên." })
    .min(1, { error: "Thứ tự bước thoại tối thiểu là 1." })
    .max(99, { error: "Thứ tự bước thoại tối đa là 99." }),
  speaker: z
    .string()
    .trim()
    .min(2, { error: "Tên người nói phải có ít nhất 2 ký tự." })
    .max(64, { error: "Tên người nói tối đa 64 ký tự." }),
  text: z
    .string()
    .trim()
    .min(2, { error: "Nội dung hội thoại phải có ít nhất 2 ký tự." })
    .max(600, { error: "Nội dung hội thoại tối đa 600 ký tự." }),
});

export const updateGmDialogueSchema = z.object({
  id: z.string().trim().min(1, { error: "Thiếu mã dòng thoại." }),
  stepOrder: z.coerce
    .number({ error: "Thứ tự bước thoại phải là số nguyên." })
    .int({ error: "Thứ tự bước thoại phải là số nguyên." })
    .min(1, { error: "Thứ tự bước thoại tối thiểu là 1." })
    .max(99, { error: "Thứ tự bước thoại tối đa là 99." }),
  speaker: z
    .string()
    .trim()
    .min(2, { error: "Tên người nói phải có ít nhất 2 ký tự." })
    .max(64, { error: "Tên người nói tối đa 64 ký tự." }),
  text: z
    .string()
    .trim()
    .min(2, { error: "Nội dung hội thoại phải có ít nhất 2 ký tự." })
    .max(600, { error: "Nội dung hội thoại tối đa 600 ký tự." }),
});

export const deleteGmDialogueSchema = z.object({
  id: z.string().trim().min(1, { error: "Thiếu mã dòng thoại cần xóa." }),
});

export const updateGmMonsterSchema = z
  .object({
    id: z.string().trim().min(1, { error: "Thiếu mã quái vật." }),
    maxHp: z.coerce
      .number({ error: "HP phải là số nguyên." })
      .int({ error: "HP phải là số nguyên." })
      .min(1, { error: "HP tối thiểu là 1." })
      .max(99999, { error: "HP tối đa 99.999." }),
    atk: z.coerce
      .number({ error: "ATK phải là số nguyên." })
      .int({ error: "ATK phải là số nguyên." })
      .min(1, { error: "ATK tối thiểu là 1." })
      .max(9999, { error: "ATK tối đa 9.999." }),
    def: z.coerce
      .number({ error: "DEF phải là số nguyên." })
      .int({ error: "DEF phải là số nguyên." })
      .min(0, { error: "DEF không được âm." })
      .max(9999, { error: "DEF tối đa 9.999." }),
    speed: z.coerce
      .number({ error: "Tốc độ phải là số hợp lệ." })
      .finite({ error: "Tốc độ phải là số hữu hạn." })
      .min(10, { error: "Tốc độ tối thiểu là 10." })
      .max(300, { error: "Tốc độ tối đa là 300." }),
    expReward: z.coerce
      .number({ error: "EXP thưởng phải là số nguyên." })
      .int({ error: "EXP thưởng phải là số nguyên." })
      .min(0, { error: "EXP thưởng không được âm." })
      .max(99999, { error: "EXP thưởng tối đa 99.999." }),
    coinMin: z.coerce
      .number({ error: "Coin tối thiểu phải là số nguyên." })
      .int({ error: "Coin tối thiểu phải là số nguyên." })
      .min(0, { error: "Coin tối thiểu không được âm." })
      .max(99999, { error: "Coin tối thiểu tối đa 99.999." }),
    coinMax: z.coerce
      .number({ error: "Coin tối đa phải là số nguyên." })
      .int({ error: "Coin tối đa phải là số nguyên." })
      .min(0, { error: "Coin tối đa không được âm." })
      .max(99999, { error: "Coin tối đa không vượt quá 99.999." }),
    lore: z
      .string()
      .trim()
      .min(4, { error: "Mô tả Lore phải có ít nhất 4 ký tự." })
      .max(500, { error: "Mô tả Lore tối đa 500 ký tự." }),
  })
  .superRefine((data, ctx) => {
    if (data.coinMax < data.coinMin) {
      ctx.addIssue({
        code: "custom",
        path: ["coinMax"],
        message: "Coin tối đa phải lớn hơn hoặc bằng Coin tối thiểu.",
      });
    }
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
export type CreateGmDialogueInput = z.input<typeof createGmDialogueSchema>;
export type UpdateGmDialogueInput = z.input<typeof updateGmDialogueSchema>;
export type DeleteGmDialogueInput = z.input<typeof deleteGmDialogueSchema>;
export type UpdateGmMonsterInput = z.input<typeof updateGmMonsterSchema>;

export interface ParsedGmDialoguesSearchParams {
  npc: "ALL" | GmNpcCode;
  q: string;
}

export function parseGmDialoguesSearchParams(
  rawSearchParams: RawSearchParams,
): ParsedGmDialoguesSearchParams {
  const rawNpc = getFirstSearchParam(rawSearchParams.npc);
  const rawQ = getFirstSearchParam(rawSearchParams.q);

  const npcResult = z.enum(GM_NPC_CODES).safeParse(rawNpc?.trim());
  const npc = npcResult.success ? npcResult.data : "ALL";

  const qResult = searchQuerySchema.safeParse(rawQ ?? "");
  const q = qResult.success
    ? qResult.data
    : (rawQ ?? "").trim().slice(0, MAX_SEARCH_QUERY_LENGTH);

  return { npc, q };
}

export function buildGmDialoguesHref(params: {
  npc?: "ALL" | GmNpcCode;
  q?: string;
}): string {
  const search = new URLSearchParams();
  if (params.npc && params.npc !== "ALL") {
    search.set("npc", params.npc);
  }
  const trimmedQ = params.q?.trim();
  if (trimmedQ) {
    search.set("q", trimmedQ.slice(0, MAX_SEARCH_QUERY_LENGTH));
  }
  const query = search.toString();
  return query ? `/gm/dialogues?${query}` : "/gm/dialogues";
}

export interface ParsedGmMonstersSearchParams {
  q: string;
  category: "ALL" | MonsterCategory;
}

export function parseGmMonstersSearchParams(
  rawSearchParams: RawSearchParams,
): ParsedGmMonstersSearchParams {
  const rawQ = getFirstSearchParam(rawSearchParams.q);
  const rawCategory = getFirstSearchParam(rawSearchParams.category);

  const qResult = searchQuerySchema.safeParse(rawQ ?? "");
  const q = qResult.success
    ? qResult.data
    : (rawQ ?? "").trim().slice(0, MAX_SEARCH_QUERY_LENGTH);

  const categoryResult = z
    .enum(MONSTER_CATEGORIES)
    .safeParse(rawCategory?.trim());
  const category = categoryResult.success ? categoryResult.data : "ALL";

  return { q, category };
}

export const GM_PLAYERS_PAGE_SIZE = 8;
export const GM_LOGS_PAGE_SIZE = 8;

export const gmRoleFilterSchema = z.enum(["ALL", "PLAYER", "GAME_MASTER"]);
export type GmRoleFilter = z.infer<typeof gmRoleFilterSchema>;

export const gmTestLevelSchema = z.object({
  saveSlotId: z.string().trim().min(1, { error: "Thiếu mã Save Slot." }),
  targetLevel: z.coerce
    .number({ error: "Cấp độ test phải là số nguyên." })
    .int({ error: "Cấp độ test phải là số nguyên." })
    .min(1, { error: "Cấp độ test tối thiểu là 1." })
    .max(30, { error: "Cấp độ test tối đa là 30." }),
});

export const gmTeleportMapSchema = z.object({
  saveSlotId: z.string().trim().min(1, { error: "Thiếu mã Save Slot." }),
  targetMap: z.enum(VALID_MAP_IDS, {
    error: "Bản đồ đích không hợp lệ.",
  }),
});

export interface ParsedGmPlayersSearchParams {
  q: string;
  role: GmRoleFilter;
  page: number;
  logPage: number;
}

export function parseGmPlayersSearchParams(
  rawSearchParams: RawSearchParams,
): ParsedGmPlayersSearchParams {
  const rawQ = getFirstSearchParam(rawSearchParams.q);
  const rawRole = getFirstSearchParam(rawSearchParams.role);
  const rawPage = getFirstSearchParam(rawSearchParams.page);
  const rawLogPage = getFirstSearchParam(rawSearchParams.logPage);

  const qResult = searchQuerySchema.safeParse(rawQ ?? "");
  const q = qResult.success
    ? qResult.data
    : (rawQ ?? "").trim().slice(0, MAX_SEARCH_QUERY_LENGTH);

  const roleResult = gmRoleFilterSchema.safeParse(rawRole?.trim());
  const role = roleResult.success ? roleResult.data : "ALL";

  const pageResult = pageNumberSchema.safeParse(rawPage ?? 1);
  const page = pageResult.success ? clampPage(pageResult.data, 9999) : 1;

  const logPageResult = pageNumberSchema.safeParse(rawLogPage ?? 1);
  const logPage = logPageResult.success
    ? clampPage(logPageResult.data, 9999)
    : 1;

  return { q, role, page, logPage };
}

export function buildGmPlayersHref(params: {
  q?: string;
  role?: GmRoleFilter;
  page?: number;
  logPage?: number;
}): string {
  const search = new URLSearchParams();
  const trimmedQ = params.q?.trim();
  if (trimmedQ) {
    search.set("q", trimmedQ.slice(0, MAX_SEARCH_QUERY_LENGTH));
  }
  if (params.role && params.role !== "ALL") {
    search.set("role", params.role);
  }
  if (params.page && params.page > 1) {
    search.set("page", String(Math.floor(params.page)));
  }
  if (params.logPage && params.logPage > 1) {
    search.set("logPage", String(Math.floor(params.logPage)));
  }

  const query = search.toString();
  return query ? `/gm/players?${query}` : "/gm/players";
}

export interface ParsedDeletionSnapshot {
  characterName: string;
  slotNumber: number;
  pathway: string;
  level: number;
  exp: number;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  baseAtk: number;
  baseDef: number;
  coin: number;
  currentMap: string;
  isWorldPurified: boolean;
  title: string | null;
  playTimeSeconds: number;
  inventories: Array<{
    itemSlug: string;
    itemName: string;
    itemType: string;
    quantity: number;
    isEquipped: boolean;
    infusedPathway: string;
  }>;
  quests: Array<{
    questCode: string;
    questTitle: string;
    questType: string;
    status: string;
    progress: number;
    completedAt: string | null;
  }>;
}

const deletionSnapshotSchema = z.object({
  characterName: z.string().default(""),
  slotNumber: z.number().int().default(1),
  pathway: z.string().default("NONE"),
  level: z.number().int().default(1),
  exp: z.number().int().default(0),
  hp: z.number().int().default(100),
  maxHp: z.number().int().default(100),
  mana: z.number().int().default(60),
  maxMana: z.number().int().default(60),
  baseAtk: z.number().int().default(10),
  baseDef: z.number().int().default(5),
  coin: z.number().int().default(0),
  currentMap: z.string().default("shivering_candle"),
  isWorldPurified: z.boolean().default(false),
  title: z.string().nullable().default(null),
  playTimeSeconds: z.number().int().default(0),
  inventories: z
    .array(
      z.object({
        itemSlug: z.string().default(""),
        itemName: z.string().default(""),
        itemType: z.string().default(""),
        quantity: z.number().int().default(1),
        isEquipped: z.boolean().default(false),
        infusedPathway: z.string().default("NONE"),
      }),
    )
    .default([]),
  quests: z
    .array(
      z.object({
        questCode: z.string().default(""),
        questTitle: z.string().default(""),
        questType: z.string().default("MAIN"),
        status: z.string().default("LOCKED"),
        progress: z.number().int().default(0),
        completedAt: z.string().nullable().default(null),
      }),
    )
    .default([]),
});

/** Safely parses `SaveDeletionLog.snapshotJson` for display in `<DeletedSaveModal />`. */
export function parseDeletionSnapshot(raw: unknown): ParsedDeletionSnapshot | null {
  const parsed = deletionSnapshotSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  return parsed.data;
}

export type GmSetTestLevelInput = z.input<typeof gmTestLevelSchema>;
export type GmTeleportMapInput = z.input<typeof gmTeleportMapSchema>;

export function buildGmMonstersHref(params: {
  q?: string;
  category?: "ALL" | MonsterCategory;
}): string {
  const search = new URLSearchParams();
  const trimmedQ = params.q?.trim();
  if (trimmedQ) {
    search.set("q", trimmedQ.slice(0, MAX_SEARCH_QUERY_LENGTH));
  }
  if (params.category && params.category !== "ALL") {
    search.set("category", params.category);
  }
  const query = search.toString();
  return query ? `/gm/monsters?${query}` : "/gm/monsters";
}
