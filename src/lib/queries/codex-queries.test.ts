import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildItemWhereInput,
  buildMonsterWhereInput,
  queryCodexEntries,
} from "@/lib/queries/codex-queries";

const monsterCountMock = vi.fn();
const monsterFindManyMock = vi.fn();
const itemCountMock = vi.fn();
const itemFindManyMock = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    monster: {
      count: (...args: unknown[]) => monsterCountMock(...args),
      findMany: (...args: unknown[]) => monsterFindManyMock(...args),
    },
    item: {
      count: (...args: unknown[]) => itemCountMock(...args),
      findMany: (...args: unknown[]) => itemFindManyMock(...args),
    },
  },
}));

describe("codex-queries", () => {
  beforeEach(() => {
    monsterCountMock.mockReset();
    monsterFindManyMock.mockReset();
    itemCountMock.mockReset();
    itemFindManyMock.mockReset();
  });

  it("builds monster and item Prisma where filters cleanly", () => {
    expect(buildMonsterWhereInput("", "ALL")).toEqual({});
    expect(buildMonsterWhereInput("Goblin", "GOBLIN")).toEqual({
      OR: [
        { name: { contains: "Goblin", mode: "insensitive" } },
        { lore: { contains: "Goblin", mode: "insensitive" } },
        { slug: { contains: "Goblin", mode: "insensitive" } },
      ],
      category: "GOBLIN",
    });

    expect(buildItemWhereInput("Flamus", "CRYSTAL")).toEqual({
      OR: [
        { name: { contains: "Flamus", mode: "insensitive" } },
        { lore: { contains: "Flamus", mode: "insensitive" } },
        { slug: { contains: "Flamus", mode: "insensitive" } },
      ],
      type: "CRYSTAL",
    });
  });

  it("queries paginated monsters and clamps out-of-range page numbers", async () => {
    monsterCountMock.mockResolvedValueOnce(7).mockResolvedValueOnce(7);
    itemCountMock.mockResolvedValueOnce(16);
    monsterFindManyMock.mockResolvedValueOnce([]);

    const result = await queryCodexEntries(
      {
        tab: "monsters",
        q: "",
        category: "ALL",
        page: 99,
      },
      6,
    );

    expect(result.page).toBe(2);
    expect(result.totalPages).toBe(2);
    expect(result.totalCount).toBe(7);
    expect(result.tabCounts).toEqual({ monsters: 7, items: 16 });
    expect(monsterFindManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 6,
        take: 6,
      }),
    );
  });

  it("queries paginated items with category and search query filters", async () => {
    itemCountMock.mockResolvedValueOnce(4).mockResolvedValueOnce(16);
    monsterCountMock.mockResolvedValueOnce(7);
    itemFindManyMock.mockResolvedValueOnce([]);

    const result = await queryCodexEntries(
      {
        tab: "items",
        q: "Sword",
        category: "WEAPON",
        page: 1,
      },
      6,
    );

    expect(result.tab).toBe("items");
    expect(result.page).toBe(1);
    expect(result.totalPages).toBe(1);
    expect(result.totalCount).toBe(4);
    expect(itemFindManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [
            { name: { contains: "Sword", mode: "insensitive" } },
            { lore: { contains: "Sword", mode: "insensitive" } },
            { slug: { contains: "Sword", mode: "insensitive" } },
          ],
          type: "WEAPON",
        },
        skip: 0,
        take: 6,
      }),
    );
  });
});
