import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_PATHWAY_CATALOG } from "@/lib/game/pathway-catalog";

const profileUpsertMock = vi.fn();
const skillUpsertMock = vi.fn();
const profileFindManyMock = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    pathwayProfile: {
      upsert: (...args: unknown[]) => profileUpsertMock(...args),
      findMany: (...args: unknown[]) => profileFindManyMock(...args),
    },
    pathwaySkill: {
      upsert: (...args: unknown[]) => skillUpsertMock(...args),
    },
  },
}));

import {
  getOrSeedGmPathwayProfiles,
  getPathwayCatalog,
} from "@/lib/queries/pathway-queries";

describe("pathway-queries fallback & seeding", () => {
  beforeEach(() => {
    profileUpsertMock.mockReset();
    skillUpsertMock.mockReset();
    profileFindManyMock.mockReset();
  });

  it("returns default catalog when getPathwayCatalog hits empty DB or missing table error", async () => {
    profileFindManyMock.mockResolvedValueOnce([]);
    const emptyCatalog = await getPathwayCatalog();
    expect(emptyCatalog.FLAMUS.skills[0].name).toBe(
      DEFAULT_PATHWAY_CATALOG.FLAMUS.skills[0].name,
    );

    profileFindManyMock.mockRejectedValueOnce(
      Object.assign(new Error("The table pathway_profile does not exist"), {
        code: "P2021",
      }),
    );
    const errorCatalog = await getPathwayCatalog();
    expect(errorCatalog.AQUAMUS.skills[1].name).toBe(
      DEFAULT_PATHWAY_CATALOG.AQUAMUS.skills[1].name,
    );
  });

  it("falls back gracefully with dbReady=false when getOrSeedGmPathwayProfiles fails (e.g. unmigrated DB)", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    profileUpsertMock.mockRejectedValueOnce(
      Object.assign(new Error("The table pathway_profile does not exist"), {
        code: "P2021",
      }),
    );

    const res = await getOrSeedGmPathwayProfiles();
    expect(res.dbReady).toBe(false);
    expect(res.profiles).toHaveLength(3);
    expect(res.profiles[0]?.skills).toHaveLength(3);
    expect(consoleSpy).toHaveBeenCalled();
    consoleSpy.mockRestore();
  });

  it("returns dbReady=true and seeded profiles when DB operations succeed", async () => {
    profileUpsertMock.mockResolvedValue({ id: "prof-1" });
    skillUpsertMock.mockResolvedValue({});
    profileFindManyMock.mockResolvedValueOnce([
      {
        id: "prof-flamus",
        pathway: "FLAMUS",
        title: "Flamus",
        subtitle: "The Primordial Flame",
        lore: "Fire pathway lore.",
        skills: [
          {
            ...DEFAULT_PATHWAY_CATALOG.FLAMUS.skills[0],
            id: "db-flamus-1",
            name: "Custom Crimson Slash",
          },
          { ...DEFAULT_PATHWAY_CATALOG.FLAMUS.skills[1], id: "db-flamus-2" },
          { ...DEFAULT_PATHWAY_CATALOG.FLAMUS.skills[2], id: "db-flamus-3" },
        ],
      },
    ]);

    const res = await getOrSeedGmPathwayProfiles();
    expect(res.dbReady).toBe(true);
    expect(res.profiles[0]?.skills[0]?.name).toBe("Custom Crimson Slash");
    expect(profileUpsertMock).toHaveBeenCalledTimes(3);
    expect(skillUpsertMock).toHaveBeenCalledTimes(9);
  });
});
