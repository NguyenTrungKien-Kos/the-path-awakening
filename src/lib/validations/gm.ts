import { z } from "zod";
import type { ItemType, QuestType } from "@/generated/prisma/enums";
import { CUTSCENE_ARTWORK_KEYS } from "@/lib/game/cutscene-slides";
import { PATHWAY_ORDER } from "@/lib/game/pathway-catalog";
import {
  inspectItemSpriteDataUrl,
  isValidItemIconValue,
  MAX_ITEM_SPRITE_DATA_URL_LENGTH,
} from "@/lib/validations/item-sprite";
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
  elder: "Village Elder",
  luna: "Luna",
  bloomer: "Healer Bloomer",
  gareth: "Guard Gareth",
  orin: "Blacksmith Orin",
};

export const gmShopFilterSchema = z.enum(["ALL", "SHOP", "NON_SHOP"]);
export type GmShopFilter = z.infer<typeof gmShopFilterSchema>;

export const gmQuestTypeFilterSchema = z.enum(["ALL", "MAIN", "SIDE"]);
export type GmQuestTypeFilter = z.infer<typeof gmQuestTypeFilterSchema>;

const itemBaseFields = {
  name: z
    .string()
    .trim()
    .min(2, { error: "Item name must be at least 2 characters." })
    .max(64, { error: "Item name must be at most 64 characters." }),
  type: z.enum(ITEM_TYPES, {
    error: "Invalid item type.",
  }),
  lore: z
    .string()
    .trim()
    .min(4, { error: "Lore description must be at least 4 characters." })
    .max(500, { error: "Lore description must be at most 500 characters." }),
  iconKey: z
    .string()
    .trim()
    .min(1, {
      error: "Please upload a square, transparent-background sprite image.",
    })
    .max(MAX_ITEM_SPRITE_DATA_URL_LENGTH, {
      error: "Uploaded sprite image exceeds the 2 MB storage limit.",
    })
    .superRefine((value, ctx) => {
      if (isValidItemIconValue(value)) {
        return;
      }
      if (value.startsWith("data:image/")) {
        const inspection = inspectItemSpriteDataUrl(value);
        if (!inspection.ok) {
          ctx.addIssue({
            code: "custom",
            message: inspection.error,
          });
          return;
        }
      }
      ctx.addIssue({
        code: "custom",
        message:
          "Invalid item sprite. Please upload a square PNG or WebP with a transparent background.",
      });
    }),
  buyPrice: z.coerce
    .number({ error: "Buy price must be an integer." })
    .int({ error: "Buy price must be an integer." })
    .min(0, { error: "Buy price cannot be negative." })
    .max(99999, { error: "Buy price cannot exceed 99,999 Coin." }),
  sellPrice: z.coerce
    .number({ error: "Sell price must be an integer." })
    .int({ error: "Sell price must be an integer." })
    .min(0, { error: "Sell price cannot be negative." })
    .max(99999, { error: "Sell price cannot exceed 99,999 Coin." }),
  atkBonus: z.coerce
    .number({ error: "ATK bonus must be an integer." })
    .int({ error: "ATK bonus must be an integer." })
    .min(0, { error: "ATK bonus cannot be negative." })
    .max(999, { error: "ATK bonus cannot exceed 999." }),
  defBonus: z.coerce
    .number({ error: "DEF bonus must be an integer." })
    .int({ error: "DEF bonus must be an integer." })
    .min(0, { error: "DEF bonus cannot be negative." })
    .max(999, { error: "DEF bonus cannot exceed 999." }),
  hpRestore: z.coerce
    .number({ error: "HP restore must be an integer." })
    .int({ error: "HP restore must be an integer." })
    .min(0, { error: "HP restore cannot be negative." })
    .max(9999, { error: "HP restore cannot exceed 9,999." }),
  manaRestore: z.coerce
    .number({ error: "Mana restore must be an integer." })
    .int({ error: "Mana restore must be an integer." })
    .min(0, { error: "Mana restore cannot be negative." })
    .max(9999, { error: "Mana restore cannot exceed 9,999." }),
  isShopAvailable: z.boolean(),
  shopNpcCode: z
    .enum(SHOP_NPC_CODES, {
      error: "Shop NPC can only be bloomer or orin.",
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
      message: "Please select a Shop NPC (Bloomer or Orin) when Shop is enabled.",
    });
  }
}

export const createGmItemSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .min(2, { error: "Item slug must be at least 2 characters." })
      .max(48, { error: "Item slug must be at most 48 characters." })
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
        error: "Slug may only contain lowercase letters, numbers, and hyphens '-'.",
      }),
    ...itemBaseFields,
  })
  .superRefine(validateShopConsistency);

export const updateGmItemSchema = z
  .object({
    id: z.string().trim().min(1, { error: "Missing item ID." }),
    ...itemBaseFields,
  })
  .superRefine(validateShopConsistency);

export const deleteGmItemSchema = z.object({
  id: z.string().trim().min(1, { error: "Missing item ID to delete." }),
});

const questMutableFields = {
  title: z
    .string()
    .trim()
    .min(2, { error: "Quest title must be at least 2 characters." })
    .max(80, { error: "Quest title must be at most 80 characters." }),
  summary: z
    .string()
    .trim()
    .min(4, { error: "Quest summary must be at least 4 characters." })
    .max(180, { error: "Quest summary must be at most 180 characters." }),
  description: z
    .string()
    .trim()
    .min(8, { error: "Quest description must be at least 8 characters." })
    .max(800, { error: "Quest description must be at most 800 characters." }),
  minLevel: z.coerce
    .number({ error: "Required level must be an integer." })
    .int({ error: "Required level must be an integer." })
    .min(1, { error: "Minimum required level is 1." })
    .max(99, { error: "Maximum required level is 99." }),
  targetCount: z.coerce
    .number({ error: "Target count must be an integer." })
    .int({ error: "Target count must be an integer." })
    .min(1, { error: "Minimum target count is 1." })
    .max(999, { error: "Maximum target count is 999." }),
  rewardCoin: z.coerce
    .number({ error: "Reward Coin must be an integer." })
    .int({ error: "Reward Coin must be an integer." })
    .min(0, { error: "Reward Coin cannot be negative." })
    .max(99999, { error: "Maximum reward Coin is 99,999." }),
  rewardExp: z.coerce
    .number({ error: "Reward EXP must be an integer." })
    .int({ error: "Reward EXP must be an integer." })
    .min(0, { error: "Reward EXP cannot be negative." })
    .max(999999, { error: "Maximum reward EXP is 999,999." }),
  rewardTitle: z
    .string()
    .trim()
    .max(64, { error: "Reward title must be at most 64 characters." })
    .nullable()
    .optional(),
};

export const updateGmQuestSchema = z.object({
  id: z.string().trim().min(1, { error: "Missing quest ID." }),
  ...questMutableFields,
});

export const createSideQuestSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, { error: "Quest code must be at least 2 characters." })
    .max(16, { error: "Quest code must be at most 16 characters." })
    .regex(/^[A-Z][A-Z0-9_-]*$/, {
      error: "Quest code must start with an uppercase letter and use only A-Z, 0-9, '-' or '_'.",
    })
    .refine((value) => !value.startsWith("MQ"), {
      error: "Side quest code cannot use the main quest prefix (MQ).",
    }),
  ...questMutableFields,
  giverNpcCode: z.enum(GM_NPC_CODES, {
    error: "Invalid giver NPC.",
  }),
  turnInNpcCode: z.enum(GM_NPC_CODES, {
    error: "Invalid turn-in NPC.",
  }),
  objectiveType: z.enum(GM_QUEST_OBJECTIVE_TYPES, {
    error: "Invalid quest objective type.",
  }),
  targetSlug: z
    .string()
    .trim()
    .max(64, { error: "Target slug must be at most 64 characters." })
    .nullable()
    .optional(),
  targetMap: z
    .enum(VALID_MAP_IDS, {
      error: "Invalid target map.",
    })
    .nullable()
    .optional(),
});

export const deleteSideQuestSchema = z.object({
  id: z.string().trim().min(1, { error: "Missing quest ID to delete." }),
});

export type GmNpcCode = (typeof GM_NPC_CODES)[number];

export const createGmDialogueSchema = z.object({
  npcCode: z.enum(GM_NPC_CODES, {
    error: "Invalid NPC.",
  }),
  contextKey: z
    .string()
    .trim()
    .min(2, { error: "Context key must be at least 2 characters." })
    .max(64, { error: "Context key must be at most 64 characters." })
    .regex(/^[a-z0-9_:-]+$/, {
      error: "Context key may only contain lowercase letters, numbers, '_', ':' or '-'.",
    }),
  stepOrder: z.coerce
    .number({ error: "Step order must be an integer." })
    .int({ error: "Step order must be an integer." })
    .min(1, { error: "Minimum step order is 1." })
    .max(99, { error: "Maximum step order is 99." }),
  speaker: z
    .string()
    .trim()
    .min(2, { error: "Speaker name must be at least 2 characters." })
    .max(64, { error: "Speaker name must be at most 64 characters." }),
  text: z
    .string()
    .trim()
    .min(2, { error: "Dialogue text must be at least 2 characters." })
    .max(600, { error: "Dialogue text must be at most 600 characters." }),
});

export const updateGmDialogueSchema = z.object({
  id: z.string().trim().min(1, { error: "Missing dialogue line ID." }),
  stepOrder: z.coerce
    .number({ error: "Step order must be an integer." })
    .int({ error: "Step order must be an integer." })
    .min(1, { error: "Minimum step order is 1." })
    .max(99, { error: "Maximum step order is 99." }),
  speaker: z
    .string()
    .trim()
    .min(2, { error: "Speaker name must be at least 2 characters." })
    .max(64, { error: "Speaker name must be at most 64 characters." }),
  text: z
    .string()
    .trim()
    .min(2, { error: "Dialogue text must be at least 2 characters." })
    .max(600, { error: "Dialogue text must be at most 600 characters." }),
});

export const deleteGmDialogueSchema = z.object({
  id: z.string().trim().min(1, { error: "Missing dialogue line ID to delete." }),
});

export const updateGmMonsterSchema = z
  .object({
    id: z.string().trim().min(1, { error: "Missing monster ID." }),
    maxHp: z.coerce
      .number({ error: "HP must be an integer." })
      .int({ error: "HP must be an integer." })
      .min(1, { error: "Minimum HP is 1." })
      .max(99999, { error: "Maximum HP is 99,999." }),
    atk: z.coerce
      .number({ error: "ATK must be an integer." })
      .int({ error: "ATK must be an integer." })
      .min(1, { error: "Minimum ATK is 1." })
      .max(9999, { error: "Maximum ATK is 9,999." }),
    def: z.coerce
      .number({ error: "DEF must be an integer." })
      .int({ error: "DEF must be an integer." })
      .min(0, { error: "DEF cannot be negative." })
      .max(9999, { error: "Maximum DEF is 9,999." }),
    speed: z.coerce
      .number({ error: "Speed must be a valid number." })
      .finite({ error: "Speed must be a finite number." })
      .min(10, { error: "Minimum speed is 10." })
      .max(300, { error: "Maximum speed is 300." }),
    expReward: z.coerce
      .number({ error: "EXP reward must be an integer." })
      .int({ error: "EXP reward must be an integer." })
      .min(0, { error: "EXP reward cannot be negative." })
      .max(99999, { error: "Maximum EXP reward is 99,999." }),
    coinMin: z.coerce
      .number({ error: "Minimum Coin must be an integer." })
      .int({ error: "Minimum Coin must be an integer." })
      .min(0, { error: "Minimum Coin cannot be negative." })
      .max(99999, { error: "Minimum Coin cannot exceed 99,999." }),
    coinMax: z.coerce
      .number({ error: "Maximum Coin must be an integer." })
      .int({ error: "Maximum Coin must be an integer." })
      .min(0, { error: "Maximum Coin cannot be negative." })
      .max(99999, { error: "Maximum Coin cannot exceed 99,999." }),
    lore: z
      .string()
      .trim()
      .min(4, { error: "Lore description must be at least 4 characters." })
      .max(500, { error: "Lore description must be at most 500 characters." }),
  })
  .superRefine((data, ctx) => {
    if (data.coinMax < data.coinMin) {
      ctx.addIssue({
        code: "custom",
        path: ["coinMax"],
        message: "Maximum Coin must be greater than or equal to Minimum Coin.",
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
  return "Invalid Game Master data.";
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
  saveSlotId: z.string().trim().min(1, { error: "Missing Save Slot ID." }),
  targetLevel: z.coerce
    .number({ error: "Test level must be an integer." })
    .int({ error: "Test level must be an integer." })
    .min(1, { error: "Minimum test level is 1." })
    .max(30, { error: "Maximum test level is 30." }),
});

export const gmTeleportMapSchema = z.object({
  saveSlotId: z.string().trim().min(1, { error: "Missing Save Slot ID." }),
  targetMap: z.enum(VALID_MAP_IDS, {
    error: "Invalid target map.",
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

export const MAX_CUTSCENE_IMAGE_DATA_URL_LENGTH = 2_800_000;

const SAFE_CUTSCENE_IMAGE_DATA_URL_REGEX =
  /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const SAFE_CUTSCENE_LOCAL_PATH_REGEX =
  /^\/assets\/[a-zA-Z0-9/_-]+\.(?:png|jpe?g|webp|gif)$/;

export function isValidCutsceneImageSource(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.includes("..")) {
    return false;
  }
  return (
    SAFE_CUTSCENE_IMAGE_DATA_URL_REGEX.test(trimmed) ||
    SAFE_CUTSCENE_LOCAL_PATH_REGEX.test(trimmed)
  );
}

const cutsceneSlideBaseFields = {
  title: z
    .string()
    .trim()
    .min(2, { error: "Slide title must be at least 2 characters." })
    .max(80, { error: "Slide title must be at most 80 characters." }),
  narration: z
    .string()
    .trim()
    .min(4, { error: "Slide narration must be at least 4 characters." })
    .max(1000, { error: "Slide narration must be at most 1,000 characters." }),
  useExternalImage: z.boolean(),
  artworkKey: z.enum(CUTSCENE_ARTWORK_KEYS, {
    error: "Invalid built-in cutscene artwork key.",
  }),
  externalImagePath: z
    .string()
    .trim()
    .max(MAX_CUTSCENE_IMAGE_DATA_URL_LENGTH, {
      error: "Uploaded image is too large (maximum 2 MB).",
    }),
};

function validateCutsceneImageConsistency(
  data: { useExternalImage: boolean; externalImagePath: string },
  ctx: z.RefinementCtx,
) {
  if (data.useExternalImage && !isValidCutsceneImageSource(data.externalImagePath)) {
    ctx.addIssue({
      code: "custom",
      path: ["externalImagePath"],
      message:
        "Please upload a valid PNG, JPG, WebP, or GIF image from your device.",
    });
  }
}

export const createGmCutsceneSlideSchema = z
  .object(cutsceneSlideBaseFields)
  .superRefine(validateCutsceneImageConsistency);

export const updateGmCutsceneSlideSchema = z
  .object({
    id: z.string().trim().min(1, { error: "Missing slide ID." }),
    ...cutsceneSlideBaseFields,
  })
  .superRefine(validateCutsceneImageConsistency);

export const deleteGmCutsceneSlideSchema = z.object({
  id: z.string().trim().min(1, { error: "Missing slide ID to delete." }),
});

export const moveGmCutsceneSlideSchema = z.object({
  id: z.string().trim().min(1, { error: "Missing slide ID to reorder." }),
  direction: z.enum(["up", "down"], {
    error: "Reorder direction must be up or down.",
  }),
});

export type CreateGmCutsceneSlideInput = z.input<
  typeof createGmCutsceneSlideSchema
>;
export type UpdateGmCutsceneSlideInput = z.input<
  typeof updateGmCutsceneSlideSchema
>;
export type DeleteGmCutsceneSlideInput = z.input<
  typeof deleteGmCutsceneSlideSchema
>;
export type MoveGmCutsceneSlideInput = z.input<
  typeof moveGmCutsceneSlideSchema
>;

export const updateGmPathwayProfileSchema = z.object({
  pathway: z.enum(PATHWAY_ORDER, {
    error: "Invalid pathway type.",
  }),
  title: z
    .string()
    .trim()
    .min(2, { error: "Pathway title must be at least 2 characters." })
    .max(48, { error: "Pathway title must be at most 48 characters." }),
  subtitle: z
    .string()
    .trim()
    .min(2, { error: "Pathway subtitle must be at least 2 characters." })
    .max(80, { error: "Pathway subtitle must be at most 80 characters." }),
  lore: z
    .string()
    .trim()
    .min(8, { error: "Pathway lore must be at least 8 characters." })
    .max(800, { error: "Pathway lore must be at most 800 characters." }),
});

export const updateGmPathwaySkillSchema = z.object({
  id: z.string().trim().min(1, { error: "Missing skill ID." }),
  name: z
    .string()
    .trim()
    .min(2, { error: "Skill name must be at least 2 characters." })
    .max(64, { error: "Skill name must be at most 64 characters." }),
  description: z
    .string()
    .trim()
    .min(4, { error: "Skill description must be at least 4 characters." })
    .max(500, { error: "Skill description must be at most 500 characters." }),
  effectSummary: z
    .string()
    .trim()
    .min(2, { error: "Effect summary must be at least 2 characters." })
    .max(80, { error: "Effect summary must be at most 80 characters." }),
  manaCost: z.coerce
    .number({ error: "Mana cost must be an integer." })
    .int({ error: "Mana cost must be an integer." })
    .min(0, { error: "Mana cost cannot be negative." })
    .max(500, { error: "Mana cost cannot exceed 500." }),
  damageMultiplier: z.coerce
    .number({ error: "Damage multiplier must be a valid number." })
    .finite({ error: "Damage multiplier must be finite." })
    .min(0, { error: "Damage multiplier cannot be negative." })
    .max(20, { error: "Damage multiplier cannot exceed 20x." }),
  castTimeSeconds: z.coerce
    .number({ error: "Cast time must be a valid number." })
    .finite({ error: "Cast time must be finite." })
    .min(0, { error: "Cast time cannot be negative." })
    .max(10, { error: "Cast time cannot exceed 10 seconds." }),
  cooldownSeconds: z.coerce
    .number({ error: "Cooldown must be a valid number." })
    .finite({ error: "Cooldown must be finite." })
    .min(0.1, { error: "Cooldown must be at least 0.1 seconds." })
    .max(120, { error: "Cooldown cannot exceed 120 seconds." }),
  durationSeconds: z.coerce
    .number({ error: "Duration must be a valid number." })
    .finite({ error: "Duration must be finite." })
    .min(0, { error: "Duration cannot be negative." })
    .max(60, { error: "Duration cannot exceed 60 seconds." }),
  tickIntervalSeconds: z.coerce
    .number({ error: "Tick interval must be a valid number." })
    .finite({ error: "Tick interval must be finite." })
    .min(0, { error: "Tick interval cannot be negative." })
    .max(10, { error: "Tick interval cannot exceed 10 seconds." }),
  projectileSpeed: z.coerce
    .number({ error: "Projectile speed must be a valid number." })
    .finite({ error: "Projectile speed must be finite." })
    .min(0, { error: "Projectile speed cannot be negative." })
    .max(900, { error: "Projectile speed cannot exceed 900 px/s." }),
  rangePx: z.coerce
    .number({ error: "Range must be a valid number." })
    .finite({ error: "Range must be finite." })
    .min(0, { error: "Range cannot be negative." })
    .max(640, { error: "Range cannot exceed 640 px." }),
  radiusPx: z.coerce
    .number({ error: "Radius must be a valid number." })
    .finite({ error: "Radius must be finite." })
    .min(0, { error: "Radius cannot be negative." })
    .max(240, { error: "Radius cannot exceed 240 px." }),
  knockbackPx: z.coerce
    .number({ error: "Knockback must be a valid number." })
    .finite({ error: "Knockback must be finite." })
    .min(0, { error: "Knockback cannot be negative." })
    .max(200, { error: "Knockback cannot exceed 200 px." }),
  launchDurationSeconds: z.coerce
    .number({ error: "Launch duration must be a valid number." })
    .finite({ error: "Launch duration must be finite." })
    .min(0, { error: "Launch duration cannot be negative." })
    .max(5, { error: "Launch duration cannot exceed 5 seconds." }),
  pullStrength: z.coerce
    .number({ error: "Pull strength must be a valid number." })
    .finite({ error: "Pull strength must be finite." })
    .min(0, { error: "Pull strength cannot be negative." })
    .max(300, { error: "Pull strength cannot exceed 300 px/s." }),
  slowFactor: z.coerce
    .number({ error: "Slow factor must be a valid number." })
    .finite({ error: "Slow factor must be finite." })
    .min(0.1, { error: "Slow factor must be at least 0.1." })
    .max(1, { error: "Slow factor cannot exceed 1.0." }),
  slowDurationSeconds: z.coerce
    .number({ error: "Slow duration must be a valid number." })
    .finite({ error: "Slow duration must be finite." })
    .min(0, { error: "Slow duration cannot be negative." })
    .max(15, { error: "Slow duration cannot exceed 15 seconds." }),
  hpRestorePerTick: z.coerce
    .number({ error: "HP restore per tick must be an integer." })
    .int({ error: "HP restore per tick must be an integer." })
    .min(0, { error: "HP restore cannot be negative." })
    .max(999, { error: "HP restore cannot exceed 999 per tick." }),
  manaRestorePerTick: z.coerce
    .number({ error: "Mana restore per tick must be an integer." })
    .int({ error: "Mana restore per tick must be an integer." })
    .min(0, { error: "Mana restore cannot be negative." })
    .max(999, { error: "Mana restore cannot exceed 999 per tick." }),
  speedMultiplier: z.coerce
    .number({ error: "Speed multiplier must be a valid number." })
    .finite({ error: "Speed multiplier must be finite." })
    .min(1, { error: "Speed multiplier must be at least 1.0x." })
    .max(4, { error: "Speed multiplier cannot exceed 4.0x." }),
  skillDamageBoostMultiplier: z.coerce
    .number({ error: "Skill damage boost must be a valid number." })
    .finite({ error: "Skill damage boost must be finite." })
    .min(1, { error: "Skill damage boost must be at least 1.0x." })
    .max(5, { error: "Skill damage boost cannot exceed 5.0x." }),
  burnDamageMultiplier: z.coerce
    .number({ error: "Burn damage multiplier must be a valid number." })
    .finite({ error: "Burn damage multiplier must be finite." })
    .min(0, { error: "Burn damage multiplier cannot be negative." })
    .max(5, { error: "Burn damage multiplier cannot exceed 5.0x." }),
  burnDurationSeconds: z.coerce
    .number({ error: "Burn duration must be a valid number." })
    .finite({ error: "Burn duration must be finite." })
    .min(0, { error: "Burn duration cannot be negative." })
    .max(20, { error: "Burn duration cannot exceed 20 seconds." }),
  projectileCount: z.coerce
    .number({ error: "Projectile count must be an integer." })
    .int({ error: "Projectile count must be an integer." })
    .min(0, { error: "Projectile count cannot be negative." })
    .max(24, { error: "Projectile count cannot exceed 24." }),
});

export type UpdateGmPathwayProfileInput = z.input<
  typeof updateGmPathwayProfileSchema
>;
export type UpdateGmPathwaySkillInput = z.input<
  typeof updateGmPathwaySkillSchema
>;

export const gmDeletePlayerSaveSchema = z.object({
  saveSlotId: z.string().trim().min(1, { error: "Missing Save Slot ID." }),
});

export const gmDeletePlayerAccountSchema = z.object({
  userId: z.string().trim().min(1, { error: "Missing player account ID." }),
  confirmEmail: z
    .string()
    .trim()
    .pipe(z.email({ error: "Please enter a valid confirmation email." })),
});

export type GmDeletePlayerSaveInput = z.input<typeof gmDeletePlayerSaveSchema>;
export type GmDeletePlayerAccountInput = z.input<
  typeof gmDeletePlayerAccountSchema
>;
