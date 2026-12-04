import { describe, expect, it } from "vitest";
import {
  buildCodexHref,
  buildPaginationWindow,
  clampPage,
  codexSearchParamsSchema,
  formatSearchParamValidationError,
  getFirstSearchParam,
  normalizeCodexCategory,
  parseCodexSearchParams,
} from "@/lib/validations/search-params";

describe("codex searchParams validations and helpers", () => {
  it("accepts valid monster and item codex params via Zod 4 schema", () => {
    const monsterParsed = codexSearchParamsSchema.safeParse({
      tab: "monsters",
      q: "  Goblin  ",
      category: "GOBLIN",
      page: "2",
    });

    expect(monsterParsed.success).toBe(true);
    if (monsterParsed.success) {
      expect(monsterParsed.data).toEqual({
        tab: "monsters",
        q: "Goblin",
        category: "GOBLIN",
        page: 2,
      });
    }

    const itemParsed = codexSearchParamsSchema.safeParse({
      tab: "items",
      q: "Sword",
      category: "WEAPON",
      page: 1,
    });

    expect(itemParsed.success).toBe(true);
  });

  it("rejects mismatched tab/category, invalid page, and oversized search query", () => {
    const wrongCategory = codexSearchParamsSchema.safeParse({
      tab: "monsters",
      category: "WEAPON",
    });
    expect(wrongCategory.success).toBe(false);
    if (!wrongCategory.success) {
      expect(formatSearchParamValidationError(wrongCategory.error)).toContain(
        "monster category",
      );
    }

    const invalidPage = codexSearchParamsSchema.safeParse({
      tab: "items",
      page: "0",
    });
    expect(invalidPage.success).toBe(false);

    const tooLongQuery = codexSearchParamsSchema.safeParse({
      q: "a".repeat(81),
    });
    expect(tooLongQuery.success).toBe(false);
  });

  it("gracefully normalizes untrusted URL searchParams in parseCodexSearchParams", () => {
    expect(parseCodexSearchParams({})).toEqual({
      tab: "monsters",
      q: "",
      category: "ALL",
      page: 1,
    });

    expect(
      parseCodexSearchParams({
        tab: ["items", "monsters"],
        q: "  Flamus  ",
        category: "CRYSTAL",
        page: "3",
      }),
    ).toEqual({
      tab: "items",
      q: "Flamus",
      category: "CRYSTAL",
      page: 3,
    });

    // Invalid tab, mismatched category, and negative page fall back safely
    expect(
      parseCodexSearchParams({
        tab: "quests",
        q: "slime",
        category: "WEAPON",
        page: "-4",
      }),
    ).toEqual({
      tab: "monsters",
      q: "slime",
      category: "ALL",
      page: 1,
    });
  });

  it("normalizes categories per tab and extracts first array param", () => {
    expect(getFirstSearchParam(["first", "second"])).toBe("first");
    expect(getFirstSearchParam(undefined)).toBeUndefined();

    expect(normalizeCodexCategory("monsters", "BOSS")).toBe("BOSS");
    expect(normalizeCodexCategory("monsters", "POTION")).toBe("ALL");
    expect(normalizeCodexCategory("items", "POTION")).toBe("POTION");
    expect(normalizeCodexCategory("items", "SLIME")).toBe("ALL");
  });

  it("builds canonical /codex URLs omitting default values", () => {
    expect(buildCodexHref({})).toBe("/codex");
    expect(
      buildCodexHref({ tab: "monsters", q: "", category: "ALL", page: 1 }),
    ).toBe("/codex");

    expect(
      buildCodexHref({
        tab: "items",
        q: "  potion ",
        category: "POTION",
        page: 2,
      }),
    ).toBe("/codex?tab=items&q=potion&category=POTION&page=2");

    // Cross-tab category gets stripped safely
    expect(
      buildCodexHref({
        tab: "items",
        category: "GOBLIN",
        page: 1,
      }),
    ).toBe("/codex?tab=items");
  });

  it("clamps page numbers and builds bounded pagination windows", () => {
    expect(clampPage(0, 5)).toBe(1);
    expect(clampPage(9, 5)).toBe(5);
    expect(clampPage(3, 0)).toBe(1);

    expect(buildPaginationWindow(1, 3)).toEqual([1, 2, 3]);
    expect(buildPaginationWindow(1, 8, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(buildPaginationWindow(5, 8, 5)).toEqual([3, 4, 5, 6, 7]);
    expect(buildPaginationWindow(8, 8, 5)).toEqual([4, 5, 6, 7, 8]);
  });
});
