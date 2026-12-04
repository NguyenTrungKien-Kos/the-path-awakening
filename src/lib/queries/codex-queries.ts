import type { Prisma } from "@/generated/prisma/client";
import type { ItemType, MonsterCategory } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import {
  CODEX_PAGE_SIZE,
  clampPage,
  type ParsedCodexSearchParams,
} from "@/lib/validations/search-params";

export interface CodexMonsterRecord {
  id: string;
  slug: string;
  name: string;
  category: MonsterCategory;
  lore: string;
  spriteKey: string;
  habitatMap: string;
  level: number;
  maxHp: number;
  atk: number;
  def: number;
  speed: number;
  expReward: number;
  coinMin: number;
  coinMax: number;
  dropItemSlug: string | null;
  dropChance: number;
  isBoss: boolean;
}

export interface CodexItemRecord {
  id: string;
  slug: string;
  name: string;
  type: ItemType;
  lore: string;
  iconKey: string;
  buyPrice: number;
  sellPrice: number;
  atkBonus: number;
  defBonus: number;
  hpRestore: number;
  manaRestore: number;
  isShopAvailable: boolean;
  shopNpcCode: string | null;
  isStoryProtected: boolean;
}

export interface CodexQueryResult {
  tab: ParsedCodexSearchParams["tab"];
  q: string;
  category: ParsedCodexSearchParams["category"];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  tabCounts: {
    monsters: number;
    items: number;
  };
  monsters: CodexMonsterRecord[];
  items: CodexItemRecord[];
}

export function buildMonsterWhereInput(
  q: string,
  category: ParsedCodexSearchParams["category"],
): Prisma.MonsterWhereInput {
  const where: Prisma.MonsterWhereInput = {};

  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { lore: { contains: q, mode: "insensitive" } },
      { slug: { contains: q, mode: "insensitive" } },
    ];
  }

  if (category !== "ALL") {
    where.category = category as MonsterCategory;
  }

  return where;
}

export function buildItemWhereInput(
  q: string,
  category: ParsedCodexSearchParams["category"],
): Prisma.ItemWhereInput {
  const where: Prisma.ItemWhereInput = {};

  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { lore: { contains: q, mode: "insensitive" } },
      { slug: { contains: q, mode: "insensitive" } },
    ];
  }

  if (category !== "ALL") {
    where.type = category as ItemType;
  }

  return where;
}

/**
 * Queries paginated monsters or items for `/codex` on the server via Prisma.
 * Uses validated `searchParams` and clamps out-of-range page numbers safely.
 */
export async function queryCodexEntries(
  params: ParsedCodexSearchParams,
  pageSize = CODEX_PAGE_SIZE,
): Promise<CodexQueryResult> {
  const safePageSize = Math.min(Math.max(1, Math.floor(pageSize)), 24);

  if (params.tab === "monsters") {
    const where = buildMonsterWhereInput(params.q, params.category);

    const [totalCount, allMonstersCount, allItemsCount] = await Promise.all([
      prisma.monster.count({ where }),
      prisma.monster.count(),
      prisma.item.count(),
    ]);

    const totalPages = Math.max(1, Math.ceil(totalCount / safePageSize));
    const safePage = clampPage(params.page, totalPages);

    const monsters = await prisma.monster.findMany({
      where,
      orderBy: [{ isBoss: "asc" }, { level: "asc" }, { name: "asc" }],
      skip: (safePage - 1) * safePageSize,
      take: safePageSize,
      select: {
        id: true,
        slug: true,
        name: true,
        category: true,
        lore: true,
        spriteKey: true,
        habitatMap: true,
        level: true,
        maxHp: true,
        atk: true,
        def: true,
        speed: true,
        expReward: true,
        coinMin: true,
        coinMax: true,
        dropItemSlug: true,
        dropChance: true,
        isBoss: true,
      },
    });

    return {
      tab: "monsters",
      q: params.q,
      category: params.category,
      page: safePage,
      pageSize: safePageSize,
      totalCount,
      totalPages,
      tabCounts: {
        monsters: allMonstersCount,
        items: allItemsCount,
      },
      monsters,
      items: [],
    };
  }

  const where = buildItemWhereInput(params.q, params.category);

  const [totalCount, allMonstersCount, allItemsCount] = await Promise.all([
    prisma.item.count({ where }),
    prisma.monster.count(),
    prisma.item.count(),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / safePageSize));
  const safePage = clampPage(params.page, totalPages);

  const items = await prisma.item.findMany({
    where,
    orderBy: [{ type: "asc" }, { buyPrice: "asc" }, { name: "asc" }],
    skip: (safePage - 1) * safePageSize,
    take: safePageSize,
    select: {
      id: true,
      slug: true,
      name: true,
      type: true,
      lore: true,
      iconKey: true,
      buyPrice: true,
      sellPrice: true,
      atkBonus: true,
      defBonus: true,
      hpRestore: true,
      manaRestore: true,
      isShopAvailable: true,
      shopNpcCode: true,
      isStoryProtected: true,
    },
  });

  return {
    tab: "items",
    q: params.q,
    category: params.category,
    page: safePage,
    pageSize: safePageSize,
    totalCount,
    totalPages,
    tabCounts: {
      monsters: allMonstersCount,
      items: allItemsCount,
    },
    monsters: [],
    items,
  };
}
