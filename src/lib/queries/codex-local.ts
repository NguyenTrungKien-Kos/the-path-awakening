import type {
  CodexItemRecord,
  CodexMonsterRecord,
  CodexQueryResult,
} from "@/lib/queries/codex-queries";
import {
  CODEX_PAGE_SIZE,
  clampPage,
  normalizeCodexCategory,
  type CodexTab,
} from "@/lib/validations/search-params";

export interface LocalCodexQueryParams {
  tab: CodexTab;
  q: string;
  category: string;
  page: number;
}

/**
 * Filters and paginates in-memory Codex monster and item catalogs using the
 * exact same matching and page-clamping rules as `queryCodexEntries`.
 */
export function queryLocalCodexEntries(
  monsters: readonly CodexMonsterRecord[],
  items: readonly CodexItemRecord[],
  params: LocalCodexQueryParams,
  pageSize = CODEX_PAGE_SIZE,
): CodexQueryResult {
  const safePageSize = Math.min(Math.max(1, Math.floor(pageSize)), 24);
  const normalizedQuery = params.q.trim().toLowerCase();
  const normalizedCategory = normalizeCodexCategory(params.tab, params.category);

  if (params.tab === "monsters") {
    const filtered = monsters.filter((monster) => {
      if (
        normalizedCategory !== "ALL" &&
        monster.category !== normalizedCategory
      ) {
        return false;
      }
      if (!normalizedQuery) {
        return true;
      }
      return (
        monster.name.toLowerCase().includes(normalizedQuery) ||
        monster.lore.toLowerCase().includes(normalizedQuery) ||
        monster.slug.toLowerCase().includes(normalizedQuery)
      );
    });

    const totalCount = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / safePageSize));
    const safePage = clampPage(params.page, totalPages);
    const start = (safePage - 1) * safePageSize;

    return {
      tab: "monsters",
      q: params.q.trim(),
      category: normalizedCategory,
      page: safePage,
      pageSize: safePageSize,
      totalCount,
      totalPages,
      tabCounts: {
        monsters: monsters.length,
        items: items.length,
      },
      monsters: filtered.slice(start, start + safePageSize),
      items: [],
    };
  }

  const filtered = items.filter((item) => {
    if (normalizedCategory !== "ALL" && item.type !== normalizedCategory) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    return (
      item.name.toLowerCase().includes(normalizedQuery) ||
      item.lore.toLowerCase().includes(normalizedQuery) ||
      item.slug.toLowerCase().includes(normalizedQuery)
    );
  });

  const totalCount = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / safePageSize));
  const safePage = clampPage(params.page, totalPages);
  const start = (safePage - 1) * safePageSize;

  return {
    tab: "items",
    q: params.q.trim(),
    category: normalizedCategory,
    page: safePage,
    pageSize: safePageSize,
    totalCount,
    totalPages,
    tabCounts: {
      monsters: monsters.length,
      items: items.length,
    },
    monsters: [],
    items: filtered.slice(start, start + safePageSize),
  };
}
