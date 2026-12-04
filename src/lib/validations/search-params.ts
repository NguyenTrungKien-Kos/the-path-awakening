import { z } from "zod";
import type { ItemType, MonsterCategory } from "@/generated/prisma/enums";

export const CODEX_TABS = ["monsters", "items"] as const;
export type CodexTab = (typeof CODEX_TABS)[number];

export const MONSTER_CATEGORIES = [
  "WILD_BEAST",
  "SLIME",
  "GOBLIN",
  "BOSS",
] as const satisfies readonly MonsterCategory[];

export const ITEM_TYPES = [
  "WEAPON",
  "ARMOR",
  "POTION",
  "MATERIAL",
  "QUEST_ITEM",
  "CRYSTAL",
] as const satisfies readonly ItemType[];

export const CODEX_PAGE_SIZE = 6;
export const MAX_SEARCH_QUERY_LENGTH = 80;

export const MONSTER_CATEGORY_LABELS: Readonly<Record<MonsterCategory, string>> = {
  WILD_BEAST: "Wild Beast",
  SLIME: "Slime",
  GOBLIN: "Goblin",
  BOSS: "Boss",
};

export const ITEM_TYPE_LABELS: Readonly<Record<ItemType, string>> = {
  WEAPON: "Weapon",
  ARMOR: "Armor",
  POTION: "Potion",
  MATERIAL: "Material",
  QUEST_ITEM: "Quest Item",
  CRYSTAL: "Crystal",
};

export const codexTabSchema = z.enum(CODEX_TABS, {
  error: "Codex tab only supports 'monsters' or 'items'.",
});

export const monsterCategorySchema = z.enum(MONSTER_CATEGORIES, {
  error: "Invalid monster category.",
});

export const itemTypeSchema = z.enum(ITEM_TYPES, {
  error: "Invalid item type.",
});

export const searchQuerySchema = z
  .string()
  .trim()
  .max(MAX_SEARCH_QUERY_LENGTH, {
    error: `Search query must be at most ${MAX_SEARCH_QUERY_LENGTH} characters.`,
  });

export const pageNumberSchema = z.coerce
  .number({ error: "Page number must be an integer." })
  .int({ error: "Page number must be an integer." })
  .min(1, { error: "Page number must be at least 1." });

export const codexSearchParamsSchema = z
  .object({
    tab: codexTabSchema.default("monsters"),
    q: searchQuerySchema.default(""),
    category: z.string().trim().default("ALL"),
    page: pageNumberSchema.default(1),
  })
  .superRefine((data, ctx) => {
    if (!data.category || data.category === "ALL") {
      return;
    }

    if (data.tab === "monsters") {
      if (!monsterCategorySchema.safeParse(data.category).success) {
        ctx.addIssue({
          code: "custom",
          path: ["category"],
          message: "Invalid monster category.",
        });
      }
      return;
    }

    if (!itemTypeSchema.safeParse(data.category).success) {
      ctx.addIssue({
        code: "custom",
        path: ["category"],
        message: "Invalid item type.",
      });
    }
  });

export type RawSearchParams = Record<string, string | string[] | undefined>;

export interface ParsedCodexSearchParams {
  tab: CodexTab;
  q: string;
  category: "ALL" | MonsterCategory | ItemType;
  page: number;
}

/** Extracts the first scalar string value from a Next.js searchParams entry. */
export function getFirstSearchParam(
  value: string | string[] | undefined,
): string | undefined {
  if (Array.isArray(value)) {
    return value[0];
  }
  return value;
}

/** Validates a raw category string for the active Codex tab, falling back to "ALL". */
export function normalizeCodexCategory(
  tab: CodexTab,
  rawCategory: string | undefined,
): ParsedCodexSearchParams["category"] {
  const trimmed = rawCategory?.trim();
  if (!trimmed || trimmed === "ALL") {
    return "ALL";
  }

  if (tab === "monsters") {
    const parsed = monsterCategorySchema.safeParse(trimmed);
    return parsed.success ? parsed.data : "ALL";
  }

  const parsed = itemTypeSchema.safeParse(trimmed);
  return parsed.success ? parsed.data : "ALL";
}

/**
 * Safely parses and normalizes URL `searchParams` for `/codex` using Zod 4 schemas.
 * Invalid or out-of-range query parameters fall back gracefully to safe defaults.
 */
export function parseCodexSearchParams(
  rawSearchParams: RawSearchParams,
): ParsedCodexSearchParams {
  const rawTab = getFirstSearchParam(rawSearchParams.tab);
  const rawQ = getFirstSearchParam(rawSearchParams.q);
  const rawCategory = getFirstSearchParam(rawSearchParams.category);
  const rawPage = getFirstSearchParam(rawSearchParams.page);

  const tabResult = codexTabSchema.safeParse(rawTab);
  const tab: CodexTab = tabResult.success ? tabResult.data : "monsters";

  const qResult = searchQuerySchema.safeParse(rawQ ?? "");
  const q = qResult.success
    ? qResult.data
    : (rawQ ?? "").trim().slice(0, MAX_SEARCH_QUERY_LENGTH);

  const category = normalizeCodexCategory(tab, rawCategory);

  const pageResult = pageNumberSchema.safeParse(rawPage ?? 1);
  const page = pageResult.success ? pageResult.data : 1;

  return { tab, q, category, page };
}

/** Builds a canonical `/codex` URL omitting default parameter values. */
export function buildCodexHref(params: {
  tab?: CodexTab;
  q?: string;
  category?: string;
  page?: number;
}): string {
  const search = new URLSearchParams();
  const tab = params.tab ?? "monsters";

  if (tab !== "monsters") {
    search.set("tab", tab);
  }

  const trimmedQ = params.q?.trim();
  if (trimmedQ) {
    search.set("q", trimmedQ.slice(0, MAX_SEARCH_QUERY_LENGTH));
  }

  const normalizedCategory = normalizeCodexCategory(tab, params.category);
  if (normalizedCategory !== "ALL") {
    search.set("category", normalizedCategory);
  }

  if (params.page && params.page > 1) {
    search.set("page", String(Math.floor(params.page)));
  }

  const queryString = search.toString();
  return queryString ? `/codex?${queryString}` : "/codex";
}

/** Clamps a requested page number within [1, totalPages] (at least 1). */
export function clampPage(page: number, totalPages: number): number {
  const safeTotal = Math.max(1, totalPages);
  return Math.min(Math.max(1, Math.floor(page)), safeTotal);
}

/** Computes a compact window of page numbers for pagination controls. */
export function buildPaginationWindow(
  currentPage: number,
  totalPages: number,
  maxVisible = 5,
): number[] {
  if (totalPages <= 0) {
    return [1];
  }
  const safeMax = Math.max(1, maxVisible);
  const safeCurrent = clampPage(currentPage, totalPages);
  const half = Math.floor(safeMax / 2);

  let start = Math.max(1, safeCurrent - half);
  const end = Math.min(totalPages, start + safeMax - 1);
  start = Math.max(1, end - safeMax + 1);

  const pages: number[] = [];
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }
  return pages;
}

export function formatSearchParamValidationError(error: z.ZodError): string {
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
  return "Invalid search parameters.";
}
