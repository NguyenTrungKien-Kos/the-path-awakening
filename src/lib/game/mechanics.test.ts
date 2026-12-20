import { describe, expect, it } from "vitest";
import {
  applyExpGain,
  BASIC_ATTACK_MANA_COST,
  calculateDamage,
  canAccessFinalQuestMQ7,
  computeEffectiveStats,
  DASH_MANA_COST,
  DEFAULT_PATHWAY_CATALOG,
  expRequired,
  getElementalSynergyMultiplier,
  getPathwaySkill,
  getPathwaySkills,
  isNewRegionUnlocked,
  LEVEL_STAT_GROWTH,
  PASSIVE_MANA_REGEN_PER_SECOND,
  PATHWAY_SKILLS,
  performBasicSwordAttack,
  regenerateMana,
  rollCoinDrop,
  rollMonsterLoot,
  tryCastPathwaySkill,
  tryDash,
} from "@/lib/game/mechanics";
import { clonePathwayCatalog } from "@/lib/game/pathway-catalog";

describe("pure game mechanics", () => {
  it("keeps basic sword slash (J) at 0 Mana even when Mana is depleted", () => {
    expect(BASIC_ATTACK_MANA_COST).toBe(0);
    const result = performBasicSwordAttack(0);
    expect(result).toEqual({
      ok: true,
      manaCost: 0,
      nextMana: 0,
    });
  });

  it("consumes 12 Mana on dash (Space) and blocks dash when Mana is below 12", () => {
    expect(DASH_MANA_COST).toBe(12);
    expect(tryDash(20)).toEqual({
      ok: true,
      manaCost: 12,
      nextMana: 8,
    });
    expect(tryDash(11)).toEqual({
      ok: false,
      manaCost: 12,
      nextMana: 11,
    });
  });

  it("configures Slot 1 [K] as ranged piercing energy slash with launch for all 3 pathways", () => {
    for (const pathway of ["FLAMUS", "AQUAMUS", "BLOOMUS"] as const) {
      const skill = PATHWAY_SKILLS[pathway];
      expect(skill.slotNumber).toBe(1);
      expect(skill.effectType).toBe("ENERGY_SLASH");
      expect(skill.piercing).toBe(true);
      expect(skill.rangePx).toBeGreaterThanOrEqual(190);
      expect(skill.launchDurationSeconds).toBeGreaterThan(0);
      expect(skill.knockbackPx).toBeGreaterThan(40);
    }

    const cast = tryCastPathwaySkill("FLAMUS", 35, 1);
    expect(cast.ok).toBe(true);
    expect(cast.nextMana).toBe(35 - PATHWAY_SKILLS.FLAMUS.manaCost);
    expect(cast.skill?.name).toBe("Crimson Energy Slash");
  });

  it("configures all 3 skills for Flamus, Aquamus, and Bloomus (K, U, I)", () => {
    const flamus = getPathwaySkills("FLAMUS");
    expect(flamus?.map((s) => s.effectType)).toEqual([
      "ENERGY_SLASH",
      "FIREBALL_AOE",
      "FLAME_CLOAK",
    ]);
    expect(flamus?.[1].explosionRadiusPx).toBeGreaterThan(40);
    expect(flamus?.[2].durationSeconds).toBe(7);
    expect(flamus?.[2].skillDamageBoostMultiplier).toBeGreaterThan(1);
    expect(flamus?.[2].burnDamageMultiplier).toBeGreaterThan(0);

    const aquamus = getPathwaySkills("AQUAMUS");
    expect(aquamus?.map((s) => s.effectType)).toEqual([
      "ENERGY_SLASH",
      "WHIRLPOOL_AURA",
      "WATER_GLIDE",
    ]);
    expect(aquamus?.[1].durationSeconds).toBe(5);
    expect(aquamus?.[1].pullStrength).toBeGreaterThan(0);
    expect(aquamus?.[2].durationSeconds).toBe(7);
    expect(aquamus?.[2].damageMultiplier).toBe(0);
    expect(aquamus?.[2].speedMultiplier).toBeGreaterThan(1.5);

    const bloomus = getPathwaySkills("BLOOMUS");
    expect(bloomus?.map((s) => s.effectType)).toEqual([
      "ENERGY_SLASH",
      "REGEN_AURA",
      "THORN_BARRAGE",
    ]);
    expect(bloomus?.[1].durationSeconds).toBe(5);
    expect(bloomus?.[1].hpRestorePerTick).toBeGreaterThan(0);
    expect(bloomus?.[1].manaRestorePerTick).toBeGreaterThan(0);
    expect(bloomus?.[2].durationSeconds).toBe(7);
    expect(bloomus?.[2].projectileCount).toBeGreaterThanOrEqual(8);
  });

  it("supports custom GM pathway catalog overrides when casting skills", () => {
    const customCatalog = clonePathwayCatalog(DEFAULT_PATHWAY_CATALOG);
    customCatalog.AQUAMUS.skills[1].manaCost = 40;
    customCatalog.AQUAMUS.skills[1].name = "Maelstrom Surge";

    const denied = tryCastPathwaySkill("AQUAMUS", 30, 2, customCatalog);
    expect(denied.ok).toBe(false);
    expect(denied.reason).toBe("NOT_ENOUGH_MANA");

    const allowed = tryCastPathwaySkill("AQUAMUS", 50, 2, customCatalog);
    expect(allowed.ok).toBe(true);
    expect(allowed.nextMana).toBe(10);
    expect(allowed.skill?.name).toBe("Maelstrom Surge");
  });

  it("rejects Pathway skill casting when Pathway is NONE or Mana is insufficient", () => {
    expect(getPathwaySkill("NONE")).toBeNull();
    expect(getPathwaySkills("NONE")).toBeNull();

    const noPathway = tryCastPathwaySkill("NONE", 60, 1);
    expect(noPathway).toEqual({
      ok: false,
      nextMana: 60,
      skill: null,
      reason: "NO_PATHWAY",
    });

    const lowMana = tryCastPathwaySkill(
      "FLAMUS",
      PATHWAY_SKILLS.FLAMUS.manaCost - 1,
      1,
    );
    expect(lowMana.ok).toBe(false);
    expect(lowMana.reason).toBe("NOT_ENOUGH_MANA");
    expect(lowMana.nextMana).toBe(PATHWAY_SKILLS.FLAMUS.manaCost - 1);
  });

  it("regenerates Mana passively over time at 9/s (2x faster regen) and clamps to [0, maxMana]", () => {
    expect(PASSIVE_MANA_REGEN_PER_SECOND).toBe(9);
    expect(regenerateMana(10, 60, 4)).toBe(46);
    expect(regenerateMana(10, 60, 2, 5)).toBe(20);
    expect(regenerateMana(55, 60, 3, 5)).toBe(60);
    expect(regenerateMana(15, 60, 0, 5)).toBe(15);
    expect(regenerateMana(-5, 60, 1, 5)).toBe(5);
  });

  it("computes effective stats with equipped weapon, armor, and Pathway-infused sword bonus", () => {
    const matchingStats = computeEffectiveStats({
      baseAtk: 15,
      baseDef: 8,
      maxHp: 136,
      maxMana: 76,
      weaponAtkBonus: 38,
      weaponDefBonus: 4,
      armorDefBonus: 18,
      weaponInfusedPathway: "FLAMUS",
      playerPathway: "FLAMUS",
    });
    expect(matchingStats.infusionAtkBonus).toBe(10);
    expect(matchingStats.totalAtk).toBe(63);
    expect(matchingStats.totalDef).toBe(30);

    const offPathwayStats = computeEffectiveStats({
      baseAtk: 15,
      baseDef: 8,
      maxHp: 136,
      maxMana: 76,
      weaponAtkBonus: 38,
      weaponInfusedPathway: "AQUAMUS",
      playerPathway: "FLAMUS",
    });
    expect(offPathwayStats.infusionAtkBonus).toBe(5);
    expect(offPathwayStats.totalAtk).toBe(58);
  });

  it("applies elemental synergy multiplier for infused blades against Goblins and Bosses", () => {
    expect(getElementalSynergyMultiplier("FLAMUS", "NONE", "BOSS")).toBe(1);
    expect(getElementalSynergyMultiplier("FLAMUS", "FLAMUS", "WILD_BEAST")).toBe(1.2);
    expect(getElementalSynergyMultiplier("FLAMUS", "FLAMUS", "GOBLIN")).toBe(1.35);
    expect(getElementalSynergyMultiplier("AQUAMUS", "AQUAMUS", "BOSS")).toBe(1.35);
  });

  it("calculates combat damage with defense mitigation and enforces minimum 1 damage", () => {
    expect(
      calculateDamage({
        rawAtk: 24,
        targetDef: 8,
        skillMultiplier: 1.5,
        elementalMultiplier: 1.2,
      }),
    ).toBe(38);

    expect(
      calculateDamage({
        rawAtk: 4,
        targetDef: 40,
      }),
    ).toBe(1);
  });

  it("follows expRequired(level) = 80 * level across progression", () => {
    expect(expRequired(1)).toBe(80);
    expect(expRequired(5)).toBe(400);
    expect(expRequired(15)).toBe(1200);
    expect(expRequired(20)).toBe(1600);
  });

  it("handles single and multi-level EXP gains, growing stats and restoring HP/Mana", () => {
    const base = {
      level: 1,
      exp: 20,
      hp: 40,
      maxHp: 100,
      mana: 12,
      maxMana: 60,
      baseAtk: 10,
      baseDef: 5,
    };

    // Lv1 requires 80, Lv2 requires 160 -> 20 + 230 = 250 -> reaches Lv3 with 10 leftover EXP
    const result = applyExpGain(base, 230);
    expect(result.level).toBe(3);
    expect(result.levelsGained).toBe(2);
    expect(result.exp).toBe(10);
    expect(result.expToNextLevel).toBe(240);
    expect(result.maxHp).toBe(100 + 2 * LEVEL_STAT_GROWTH.maxHpPerLevel);
    expect(result.maxMana).toBe(60 + 2 * LEVEL_STAT_GROWTH.maxManaPerLevel);
    expect(result.baseAtk).toBe(10 + 2 * LEVEL_STAT_GROWTH.baseAtkPerLevel);
    expect(result.baseDef).toBe(5 + 2 * LEVEL_STAT_GROWTH.baseDefPerLevel);
    expect(result.hp).toBe(result.maxHp);
    expect(result.mana).toBe(result.maxMana);
  });

  it("rolls Goblin coin rewards within bounds and evaluates item drop probability", () => {
    expect(rollCoinDrop(10, 18, () => 0)).toBe(10);
    expect(rollCoinDrop(10, 18, () => 0.999)).toBe(18);

    const goblinDropHit = rollMonsterLoot(
      {
        category: "GOBLIN",
        coinMin: 15,
        coinMax: 26,
        dropItemSlug: "phantomite-crystal",
        dropChance: 0.4,
      },
      () => 0.5,
      () => 0.25,
    );
    expect(goblinDropHit.coins).toBe(21);
    expect(goblinDropHit.droppedItemSlug).toBe("phantomite-crystal");

    const goblinDropMiss = rollMonsterLoot(
      {
        category: "GOBLIN",
        coinMin: 15,
        coinMax: 26,
        dropItemSlug: "phantomite-crystal",
        dropChance: 0.4,
      },
      () => 0,
      () => 0.85,
    );
    expect(goblinDropMiss.coins).toBe(15);
    expect(goblinDropMiss.droppedItemSlug).toBeNull();
  });

  it("enforces Level >= 15 for MQ7 and Level >= 20 + Warlordz defeat for new region unlock", () => {
    expect(canAccessFinalQuestMQ7(14, true).allowed).toBe(false);
    expect(canAccessFinalQuestMQ7(15, false).allowed).toBe(false);
    expect(canAccessFinalQuestMQ7(15, true).allowed).toBe(true);

    expect(isNewRegionUnlocked(19, true)).toBe(false);
    expect(isNewRegionUnlocked(20, false)).toBe(false);
    expect(isNewRegionUnlocked(20, true)).toBe(true);
  });
});
