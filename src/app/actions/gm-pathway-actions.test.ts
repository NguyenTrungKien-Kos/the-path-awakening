import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  resetGmPathwaysAction,
  updateGmPathwayProfileAction,
  updateGmPathwaySkillAction,
} from "@/app/actions/gm-pathway-actions";
import { ForbiddenError } from "@/lib/dal";

const requireGameMasterMock = vi.fn();
const revalidatePathMock = vi.fn();
const transactionMock = vi.fn();
const profileFindUniqueMock = vi.fn();
const profileUpdateMock = vi.fn();
const skillFindUniqueMock = vi.fn();
const skillUpdateMock = vi.fn();

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}));

vi.mock("@/lib/dal", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/dal")>();
  return {
    ...actual,
    requireGameMaster: (...args: unknown[]) => requireGameMasterMock(...args),
  };
});

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: (...args: unknown[]) => transactionMock(...args),
    pathwayProfile: {
      findUnique: (...args: unknown[]) => profileFindUniqueMock(...args),
      update: (...args: unknown[]) => profileUpdateMock(...args),
    },
    pathwaySkill: {
      findUnique: (...args: unknown[]) => skillFindUniqueMock(...args),
      update: (...args: unknown[]) => skillUpdateMock(...args),
    },
  },
}));

describe("GM Pathway Server Actions & validation", () => {
  beforeEach(() => {
    requireGameMasterMock.mockReset();
    revalidatePathMock.mockReset();
    transactionMock.mockReset();
    profileFindUniqueMock.mockReset();
    profileUpdateMock.mockReset();
    skillFindUniqueMock.mockReset();
    skillUpdateMock.mockReset();

    requireGameMasterMock.mockResolvedValue({
      id: "gm-1",
      role: "GAME_MASTER",
    });
  });

  it("blocks non-GM users via requireGameMaster()", async () => {
    requireGameMasterMock.mockRejectedValue(
      new ForbiddenError("Game Master access required"),
    );

    await expect(
      updateGmPathwayProfileAction({
        pathway: "FLAMUS",
        title: "Flamus",
        subtitle: "Fire Spark",
        lore: "Updated lore text for testing authorization.",
      }),
    ).rejects.toThrow(ForbiddenError);

    await expect(
      updateGmPathwaySkillAction({
        id: "skill-1",
        name: "Test Slash",
        description: "Test description.",
        effectSummary: "Slash",
        manaCost: 14,
        damageMultiplier: 1.5,
        castTimeSeconds: 0,
        cooldownSeconds: 1,
        durationSeconds: 0,
        tickIntervalSeconds: 0,
        projectileSpeed: 290,
        rangePx: 190,
        radiusPx: 20,
        knockbackPx: 48,
        launchDurationSeconds: 0.45,
        pullStrength: 0,
        slowFactor: 1,
        slowDurationSeconds: 0,
        hpRestorePerTick: 0,
        manaRestorePerTick: 0,
        speedMultiplier: 1,
        skillDamageBoostMultiplier: 1,
        burnDamageMultiplier: 0,
        burnDurationSeconds: 0,
        projectileCount: 1,
      }),
    ).rejects.toThrow(ForbiddenError);

    await expect(resetGmPathwaysAction()).rejects.toThrow(ForbiddenError);
  });

  it("updates a pathway overview and revalidates /gm/pathways and /play", async () => {
    profileFindUniqueMock.mockResolvedValueOnce({ id: "profile-flamus" });
    profileUpdateMock.mockResolvedValueOnce({ title: "Solar Flamus" });

    const res = await updateGmPathwayProfileAction({
      pathway: "FLAMUS",
      title: "Solar Flamus",
      subtitle: "The Eternal Blaze",
      lore: "The spark of Fire God Flamus, tuned by the Game Master.",
    });

    expect(res).toEqual({
      ok: true,
      message: 'Updated overview for "Solar Flamus".',
    });
    expect(profileUpdateMock).toHaveBeenCalledWith({
      where: { id: "profile-flamus" },
      data: {
        title: "Solar Flamus",
        subtitle: "The Eternal Blaze",
        lore: "The spark of Fire God Flamus, tuned by the Game Master.",
      },
      select: { title: true },
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/gm/pathways");
    expect(revalidatePathMock).toHaveBeenCalledWith("/play", "layout");
  });

  it("rejects invalid skill values with Zod validation errors", async () => {
    const res = await updateGmPathwaySkillAction({
      id: "skill-1",
      name: "X",
      description: "Bad",
      effectSummary: "No",
      manaCost: -5,
      damageMultiplier: 50,
      castTimeSeconds: -1,
      cooldownSeconds: 0,
      durationSeconds: 0,
      tickIntervalSeconds: 0,
      projectileSpeed: 200,
      rangePx: 100,
      radiusPx: 20,
      knockbackPx: 0,
      launchDurationSeconds: 0,
      pullStrength: 0,
      slowFactor: 1,
      slowDurationSeconds: 0,
      hpRestorePerTick: 0,
      manaRestorePerTick: 0,
      speedMultiplier: 1,
      skillDamageBoostMultiplier: 1,
      burnDamageMultiplier: 0,
      burnDurationSeconds: 0,
      projectileCount: 1,
    });

    expect(res.ok).toBe(false);
    expect(skillFindUniqueMock).not.toHaveBeenCalled();
  });

  it("updates a skill's combat & effect parameters and revalidates routes", async () => {
    skillFindUniqueMock.mockResolvedValueOnce({
      id: "skill-flamus-2",
      pathway: "FLAMUS",
      slotNumber: 2,
    });
    skillUpdateMock.mockResolvedValueOnce({
      name: "Cataclysm Fireball",
      slotNumber: 2,
    });

    const res = await updateGmPathwaySkillAction({
      id: "skill-flamus-2",
      name: "Cataclysm Fireball",
      description: "Explodes in a massive blast at target impact or max range.",
      effectSummary: "Massive AoE (72px)",
      manaCost: 28,
      damageMultiplier: 2.6,
      castTimeSeconds: 0.35,
      cooldownSeconds: 3.2,
      durationSeconds: 0,
      tickIntervalSeconds: 0,
      projectileSpeed: 240,
      rangePx: 210,
      radiusPx: 72,
      knockbackPx: 32,
      launchDurationSeconds: 0.3,
      pullStrength: 0,
      slowFactor: 1,
      slowDurationSeconds: 0,
      hpRestorePerTick: 0,
      manaRestorePerTick: 0,
      speedMultiplier: 1,
      skillDamageBoostMultiplier: 1,
      burnDamageMultiplier: 0.4,
      burnDurationSeconds: 2.5,
      projectileCount: 1,
    });

    expect(res).toEqual({
      ok: true,
      message: 'Updated Skill 2: "Cataclysm Fireball".',
    });
    expect(skillUpdateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "skill-flamus-2" },
        data: expect.objectContaining({
          name: "Cataclysm Fireball",
          damageMultiplier: 2.6,
          castTimeSeconds: 0.35,
          radiusPx: 72,
        }),
      }),
    );
    expect(revalidatePathMock).toHaveBeenCalledWith("/gm/pathways");
    expect(revalidatePathMock).toHaveBeenCalledWith("/play", "layout");
  });

  it("resets all 3 pathways and 9 skills inside a transaction", async () => {
    const profileUpsert = vi.fn().mockResolvedValue({ id: "prof-id" });
    const skillUpsert = vi.fn().mockResolvedValue({});

    transactionMock.mockImplementationOnce(
      async (cb: (tx: unknown) => Promise<unknown>) =>
        cb({
          pathwayProfile: { upsert: profileUpsert },
          pathwaySkill: { upsert: skillUpsert },
        }),
    );

    const res = await resetGmPathwaysAction();
    expect(res.ok).toBe(true);
    expect(profileUpsert).toHaveBeenCalledTimes(3);
    expect(skillUpsert).toHaveBeenCalledTimes(9);
    expect(revalidatePathMock).toHaveBeenCalledWith("/gm/pathways");
    expect(revalidatePathMock).toHaveBeenCalledWith("/play", "layout");
  });

  it("returns a clean error instead of throwing when pathway tables are not migrated yet (P2021)", async () => {
    skillFindUniqueMock.mockRejectedValueOnce(
      Object.assign(new Error("Missing table"), { code: "P2021" }),
    );

    const res = await updateGmPathwaySkillAction({
      id: "default-flamus-1",
      name: "Crimson Energy Slash",
      description: "Valid description for testing.",
      effectSummary: "Slash",
      manaCost: 14,
      damageMultiplier: 1.55,
      castTimeSeconds: 0,
      cooldownSeconds: 1,
      durationSeconds: 0,
      tickIntervalSeconds: 0,
      projectileSpeed: 290,
      rangePx: 190,
      radiusPx: 20,
      knockbackPx: 48,
      launchDurationSeconds: 0.45,
      pullStrength: 0,
      slowFactor: 1,
      slowDurationSeconds: 0,
      hpRestorePerTick: 0,
      manaRestorePerTick: 0,
      speedMultiplier: 1,
      skillDamageBoostMultiplier: 1,
      burnDamageMultiplier: 0,
      burnDurationSeconds: 0,
      projectileCount: 1,
    });

    expect(res).toEqual({
      ok: false,
      error:
        "Pathway database tables are not migrated yet. Please run `npx prisma migrate deploy`.",
    });
  });
});
