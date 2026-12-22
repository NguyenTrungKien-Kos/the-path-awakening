import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  createWorldSimulation,
  type InitialSimulationPlayer,
  isMapMonstersSuppressed,
  isMapUnlockedForSimulation,
  MONSTER_RESPAWN_SECONDS,
  respawnMonstersForCurrentMap,
  setEastMonstersSuppressed,
  setUnlockedMapIds,
  type SimulationInput,
  spawnCoinDrop,
  stepWorldSimulation,
} from "@/lib/game/engine/world-simulation";
import { parseLdtkWorld } from "@/lib/game/maps/ldtk-loader";
import {
  clonePathwayCatalog,
  DEFAULT_PATHWAY_CATALOG,
} from "@/lib/game/pathway-catalog";

function loadWorld() {
  const filePath = path.resolve(
    process.cwd(),
    "public/assets/maps/world.ldtk.json",
  );
  return parseLdtkWorld(JSON.parse(fs.readFileSync(filePath, "utf8")) as unknown);
}

const IDLE_INPUT: SimulationInput = {
  up: false,
  down: false,
  left: false,
  right: false,
  dashPressed: false,
  attackPressed: false,
  skillPressed: false,
  skill2Pressed: false,
  skill3Pressed: false,
};

function makeBasePlayer(
  overrides: Partial<InitialSimulationPlayer> = {},
): InitialSimulationPlayer {
  return {
    characterName: "Kaelen",
    pathway: "FLAMUS",
    level: 1,
    exp: 0,
    hp: 100,
    maxHp: 100,
    mana: 60,
    maxMana: 60,
    baseAtk: 10,
    baseDef: 5,
    coin: 0,
    isWorldPurified: false,
    currentMap: "shivering_candle",
    posX: 0,
    posY: 0,
    ...overrides,
  };
}

describe("2D world simulation engine", () => {
  it("moves player with WASD and slides along walls without getting stuck", () => {
    const world = loadWorld();
    const sim = createWorldSimulation(world, makeBasePlayer());
    const startX = sim.player.x;
    const startY = sim.player.y;

    stepWorldSimulation(sim, { ...IDLE_INPUT, right: true }, 0.05);
    expect(sim.player.x).toBeGreaterThan(startX);
    expect(sim.player.y).toBe(startY);
    expect(sim.player.facing).toBe("right");
    expect(sim.player.facingX).toBe(1);
    expect(sim.player.isMoving).toBe(true);

    stepWorldSimulation(sim, IDLE_INPUT, 0.05);
    expect(sim.player.isMoving).toBe(false);

    // Push diagonally against Tier 2 cliff wall (row 17 is solid cliff, row 18 is walkable at y=288)
    sim.player.x = 22 * 16;
    sim.player.y = 18 * 16;
    const beforeSlideX = sim.player.x;
    stepWorldSimulation(sim, { ...IDLE_INPUT, up: true, right: true }, 0.05);
    expect(sim.player.y).toBe(18 * 16);
    expect(sim.player.x).toBeGreaterThan(beforeSlideX);
  });

  it("handles J sword slash (0 Mana), Space dash (12 Mana), and K Pathway skill", () => {
    const world = loadWorld();
    const sim = createWorldSimulation(world, makeBasePlayer({ mana: 60 }));

    // Sword slash (J) -> 0 Mana cost & toggles combo step
    const initialCombo = sim.player.attackComboStep;
    const slashStep = stepWorldSimulation(
      sim,
      { ...IDLE_INPUT, attackPressed: true },
      0.016,
    );
    expect(slashStep.sounds).toContain("slash-1");
    expect(sim.player.swingTimer).toBeGreaterThan(0);
    expect(sim.player.attackComboStep).not.toBe(initialCombo);
    expect(sim.player.mana).toBeGreaterThanOrEqual(60);

    // Consecutive sword slashes rotate through slash-2, slash-3, then back to slash-1
    sim.player.swingCooldown = 0;
    const secondSlashStep = stepWorldSimulation(
      sim,
      { ...IDLE_INPUT, attackPressed: true },
      0.016,
    );
    expect(secondSlashStep.sounds).toContain("slash-2");

    sim.player.swingCooldown = 0;
    const thirdSlashStep = stepWorldSimulation(
      sim,
      { ...IDLE_INPUT, attackPressed: true },
      0.016,
    );
    expect(thirdSlashStep.sounds).toContain("slash-3");

    sim.player.swingCooldown = 0;
    const fourthSlashStep = stepWorldSimulation(
      sim,
      { ...IDLE_INPUT, attackPressed: true },
      0.016,
    );
    expect(fourthSlashStep.sounds).toContain("slash-1");

    // Dash (Space) -> 12 Mana cost (60 -> ~48) and rotates dash-1 -> dash-2 -> dash-3 -> dash-4 -> dash-1
    const dashStep = stepWorldSimulation(
      sim,
      { ...IDLE_INPUT, right: true, dashPressed: true },
      0.016,
    );
    expect(dashStep.sounds).toContain("dash-1");
    expect(sim.player.mana).toBeLessThan(50);

    sim.player.mana = 100;
    sim.player.dashCooldown = 0;
    sim.player.dashTimer = 0;
    expect(
      stepWorldSimulation(sim, { ...IDLE_INPUT, right: true, dashPressed: true }, 0.016).sounds,
    ).toContain("dash-2");

    sim.player.dashCooldown = 0;
    sim.player.dashTimer = 0;
    expect(
      stepWorldSimulation(sim, { ...IDLE_INPUT, right: true, dashPressed: true }, 0.016).sounds,
    ).toContain("dash-3");

    sim.player.dashCooldown = 0;
    sim.player.dashTimer = 0;
    expect(
      stepWorldSimulation(sim, { ...IDLE_INPUT, right: true, dashPressed: true }, 0.016).sounds,
    ).toContain("dash-4");

    sim.player.dashCooldown = 0;
    sim.player.dashTimer = 0;
    expect(
      stepWorldSimulation(sim, { ...IDLE_INPUT, right: true, dashPressed: true }, 0.016).sounds,
    ).toContain("dash-1");

    // Pathway skill 1 (K) -> spawns piercing energy slash projectile & emits skill sound
    sim.player.mana = 60;
    const manaBeforeSkill = sim.player.mana;
    const skillStep = stepWorldSimulation(
      sim,
      { ...IDLE_INPUT, skillPressed: true },
      0.016,
    );
    expect(skillStep.sounds).toContain("skill-flamus-1");
    expect(sim.projectiles).toHaveLength(1);
    expect(sim.projectiles[0]?.kind).toBe("energy-slash");
    expect(sim.player.mana).toBeLessThan(manaBeforeSkill);
  });

  it("collects dropped gold coins and transitions maps via portals", () => {
    const world = loadWorld();
    const sim = createWorldSimulation(world, makeBasePlayer());

    spawnCoinDrop(sim, sim.player.x, sim.player.y, 12);
    const coinStep = stepWorldSimulation(sim, IDLE_INPUT, 0.016);
    expect(coinStep.pickedCoins).toBe(12);
    expect(coinStep.sounds).toContain("coin");
    expect(sim.player.coin).toBe(12);
    expect(sim.coins).toHaveLength(0);

    // Walk into East gate portal of shivering_candle
    const eastPortal = world.mapsById.shivering_candle.portals.find(
      (p) => p.targetMap === "east_late_night",
    );
    expect(eastPortal).toBeDefined();
    if (!eastPortal) return;
    sim.player.x = eastPortal.x;
    sim.player.y = eastPortal.y;
    const portalStep = stepWorldSimulation(sim, IDLE_INPUT, 0.016);
    expect(portalStep.mapChangedTo).toBe("east_late_night");
    expect(sim.currentMapId).toBe("east_late_night");
  });

  it("freezes movement and combat inputs when hp <= 0", () => {
    const world = loadWorld();
    const sim = createWorldSimulation(world, makeBasePlayer({ hp: 0 }));
    const startX = sim.player.x;

    const step = stepWorldSimulation(
      sim,
      {
        ...IDLE_INPUT,
        right: true,
        attackPressed: true,
        dashPressed: true,
        skillPressed: true,
      },
      0.05,
    );

    expect(sim.player.x).toBe(startX);
    expect(step.sounds).toEqual([]);
    expect(sim.projectiles).toHaveLength(0);
  });

  it("kills monsters with sword/skills, grants EXP & coins, and respawns monsters on map transition", () => {
    const world = loadWorld();
    const sim = createWorldSimulation(
      world,
      makeBasePlayer({
        pathway: "BLOOMUS",
        currentMap: "east_late_night",
        baseAtk: 120,
        mana: 100,
        maxMana: 100,
      }),
    );

    const spider = sim.monsters.find((m) => m.slug === "spider");
    expect(spider).toBeDefined();
    if (!spider) return;

    // Position player to the left of the spider facing right (within sword reach, outside instant coin pickup radius)
    sim.player.x = spider.x - 20;
    sim.player.y = spider.y;
    sim.player.facing = "right";

    const killStep = stepWorldSimulation(
      sim,
      { ...IDLE_INPUT, right: true, attackPressed: true },
      0.016,
    );

    expect(killStep.defeatedMonsters).toHaveLength(1);
    expect(killStep.defeatedMonsters[0]?.slug).toBe("spider");
    expect(killStep.expEarned).toBeGreaterThan(0);
    expect(sim.coins.length).toBeGreaterThanOrEqual(1);

    // Walk back through West gate of east_late_night -> shivering_candle, then re-enter east_late_night
    const totalEastBeforeReturn = sim.monsters.filter((m) => m.hp > 0).length;
    const toVillagePortal = world.mapsById.east_late_night.portals.find(
      (p) => p.targetMap === "shivering_candle",
    );
    expect(toVillagePortal).toBeDefined();
    if (!toVillagePortal) return;

    sim.player.x = toVillagePortal.x;
    sim.player.y = toVillagePortal.y;
    const toVillage = stepWorldSimulation(sim, IDLE_INPUT, 0.016);
    expect(toVillage.mapChangedTo).toBe("shivering_candle");
    expect(sim.monsters).toHaveLength(0);

    const toEastPortal = world.mapsById.shivering_candle.portals.find(
      (p) => p.targetMap === "east_late_night",
    );
    expect(toEastPortal).toBeDefined();
    if (!toEastPortal) return;

    sim.player.portalCooldown = 0;
    sim.player.x = toEastPortal.x;
    sim.player.y = toEastPortal.y;
    const backEast = stepWorldSimulation(sim, IDLE_INPUT, 0.016);
    expect(backEast.mapChangedTo).toBe("east_late_night");
    expect(sim.monsters.length).toBeGreaterThan(totalEastBeforeReturn);
  });

  it("applies Bloomus Skill 1 energy slash launch & slow on monsters hit by skill K", () => {
    const world = loadWorld();
    const sim = createWorldSimulation(
      world,
      makeBasePlayer({
        pathway: "BLOOMUS",
        currentMap: "east_late_night",
        baseAtk: 8,
        mana: 100,
        maxMana: 100,
      }),
    );

    const target = sim.monsters.find((m) => m.slug === "green-slime");
    expect(target).toBeDefined();
    if (!target) return;

    sim.player.x = target.x - 28;
    sim.player.y = target.y;
    sim.player.facing = "right";

    const skill1Step = stepWorldSimulation(
      sim,
      { ...IDLE_INPUT, right: true, skillPressed: true },
      0.016,
    );
    expect(skill1Step.sounds).toContain("skill-bloomus-1");
    for (let i = 0; i < 12; i += 1) {
      stepWorldSimulation(sim, IDLE_INPUT, 0.02);
    }

    expect(target.hp).toBeLessThan(target.maxHp);
    expect(target.launchTimer).toBeGreaterThan(0);
    expect(target.slowTimer).toBeGreaterThan(0);
    expect(target.slowFactor).toBeLessThan(1);
  });

  it("executes Flamus Skill 2 large fireball AoE explosion at max range and Skill 3 Inferno Shroud", () => {
    const world = loadWorld();
    const sim = createWorldSimulation(
      world,
      makeBasePlayer({
        pathway: "FLAMUS",
        currentMap: "east_late_night",
        baseAtk: 14,
        mana: 120,
        maxMana: 120,
      }),
    );
    const slime = sim.monsters.find((m) => m.slug === "green-slime");
    expect(slime).toBeDefined();
    if (!slime) return;
    sim.monsters = [slime];
    slime.maxHp = 500;
    slime.hp = 500;

    // Place player on the open spawn lane and position slime so the fireball
    // travels cleanly to maxRange (185px) and hits it only via circular AoE blast
    sim.player.x = world.mapsById.east_late_night.playerSpawn.x;
    sim.player.y = world.mapsById.east_late_night.playerSpawn.y;
    sim.player.facing = "right";
    slime.x = sim.player.x + 190;
    slime.y = sim.player.y + 26;
    slime.homeX = slime.x;
    slime.homeY = slime.y;

    // Cast Skill 2 (U) and advance through cast time + travel distance to detonation
    const skill2Sounds: string[] = [];
    skill2Sounds.push(
      ...stepWorldSimulation(sim, { ...IDLE_INPUT, skill2Pressed: true }, 0.02).sounds,
    );
    expect(sim.player.activeCast).not.toBeNull();
    let sawFireballExplosion = false;
    for (let i = 0; i < 60; i += 1) {
      const step = stepWorldSimulation(sim, IDLE_INPUT, 0.03);
      skill2Sounds.push(...step.sounds);
      if (sim.effects.some((e) => e.kind === "fireball-explosion")) {
        sawFireballExplosion = true;
        break;
      }
    }
    expect(sawFireballExplosion).toBe(true);
    expect(skill2Sounds).toContain("skill-flamus-2");
    expect(skill2Sounds).not.toContain("skill-flamus-1");
    expect(slime.hp).toBeLessThan(500);

    // Cast Skill 3 (I): Inferno Shroud for 7s, aura tick + sword burn + skill damage boost
    const hpBeforeCloak = slime.hp;
    sim.player.x = slime.x - 16;
    sim.player.y = slime.y;
    sim.player.facing = "right";
    sim.player.mana = 120;
    sim.player.skillCooldowns = [0, 0, 0];

    const skill3Sounds: string[] = [];
    skill3Sounds.push(
      ...stepWorldSimulation(sim, { ...IDLE_INPUT, skill3Pressed: true }, 0.02).sounds,
    );
    for (let i = 0; i < 30; i += 1) {
      skill3Sounds.push(...stepWorldSimulation(sim, IDLE_INPUT, 0.03).sounds);
    }
    expect(skill3Sounds).toContain("skill-flamus-3");
    expect(skill3Sounds).not.toContain("skill-flamus-1");
    expect(skill3Sounds).not.toContain("skill-flamus-2");
    expect(sim.player.activeBuffs.flameCloak).not.toBeNull();
    expect(slime.hp).toBeLessThan(hpBeforeCloak);
    expect(slime.burnTimer).toBeGreaterThan(0);

    // Basic sword attack while Flame Cloak is active applies/refreshes burn DoT
    slime.burnTimer = 0;
    slime.burnDamagePerTick = 0;
    sim.player.x = slime.x - 16;
    sim.player.y = slime.y;
    sim.player.facing = "right";
    sim.player.swingCooldown = 0;
    stepWorldSimulation(sim, { ...IDLE_INPUT, attackPressed: true }, 0.016);
    expect(slime.burnTimer).toBeGreaterThan(0);

    // Skill 1 cast during Flame Cloak receives boosted damage multiplier
    sim.player.skillCooldowns = [0, 0, 0];
    stepWorldSimulation(sim, { ...IDLE_INPUT, skillPressed: true }, 0.016);
    const boostedSlash = sim.projectiles.find((p) => p.kind === "energy-slash");
    expect(boostedSlash?.damageMultiplier).toBeCloseTo(
      DEFAULT_PATHWAY_CATALOG.FLAMUS.skills[0].damageMultiplier *
        DEFAULT_PATHWAY_CATALOG.FLAMUS.skills[2].skillDamageBoostMultiplier,
      3,
    );
  });

  it("executes Aquamus Skill 2 whirlpool (pull + tick dmg) and Skill 3 water glide (speed, no dmg)", () => {
    const world = loadWorld();
    const sim = createWorldSimulation(
      world,
      makeBasePlayer({
        pathway: "AQUAMUS",
        currentMap: "east_late_night",
        baseAtk: 14,
        mana: 120,
        maxMana: 120,
      }),
    );
    const slime = sim.monsters.find((m) => m.slug === "green-slime");
    expect(slime).toBeDefined();
    if (!slime) return;
    sim.monsters = [slime];
    slime.maxHp = 500;
    slime.hp = 500;
    sim.player.x = slime.x - 50;
    sim.player.y = slime.y;

    const initialDist = Math.hypot(slime.x - sim.player.x, slime.y - sim.player.y);
    const skill1Step = stepWorldSimulation(
      sim,
      { ...IDLE_INPUT, skillPressed: true },
      0.016,
    );
    expect(skill1Step.sounds).toContain("skill-aquamus-1");

    sim.player.skillCooldowns = [0, 0, 0];
    sim.player.mana = 120;
    const skill2Sounds: string[] = [];
    skill2Sounds.push(
      ...stepWorldSimulation(sim, { ...IDLE_INPUT, skill2Pressed: true }, 0.02).sounds,
    );
    for (let i = 0; i < 35; i += 1) {
      skill2Sounds.push(...stepWorldSimulation(sim, IDLE_INPUT, 0.03).sounds);
    }
    expect(skill2Sounds).toContain("skill-aquamus-2");
    expect(skill2Sounds).not.toContain("skill-aquamus-1");
    expect(skill2Sounds).not.toContain("skill-aquamus");
    const afterDist = Math.hypot(slime.x - sim.player.x, slime.y - sim.player.y);
    expect(sim.player.activeBuffs.whirlpool).not.toBeNull();
    expect(afterDist).toBeLessThan(initialDist);
    expect(slime.hp).toBeLessThan(500);

    // Clear whirlpool and test Water Glide (Skill 3): faster movement & zero damage
    sim.player.activeBuffs.whirlpool = null;
    sim.player.skillCooldowns = [0, 0, 0];
    sim.player.mana = 120;
    const baselineSim = createWorldSimulation(
      world,
      makeBasePlayer({
        pathway: "AQUAMUS",
        currentMap: "shivering_candle",
      }),
    );
    const glideSim = createWorldSimulation(
      world,
      makeBasePlayer({
        pathway: "AQUAMUS",
        currentMap: "shivering_candle",
        mana: 120,
      }),
    );

    const skill3Sounds: string[] = [];
    skill3Sounds.push(
      ...stepWorldSimulation(glideSim, { ...IDLE_INPUT, skill3Pressed: true }, 0.02)
        .sounds,
    );
    for (let i = 0; i < 8; i += 1) {
      skill3Sounds.push(...stepWorldSimulation(glideSim, IDLE_INPUT, 0.02).sounds);
    }
    expect(skill3Sounds).toContain("skill-aquamus-3");
    expect(skill3Sounds).not.toContain("skill-aquamus-1");
    expect(skill3Sounds).not.toContain("skill-aquamus-2");
    expect(glideSim.player.activeBuffs.waterGlide).not.toBeNull();

    const startX = glideSim.player.x;
    const baseStartX = baselineSim.player.x;
    stepWorldSimulation(glideSim, { ...IDLE_INPUT, right: true }, 0.05);
    stepWorldSimulation(baselineSim, { ...IDLE_INPUT, right: true }, 0.05);
    expect(glideSim.player.x - startX).toBeGreaterThan(
      baselineSim.player.x - baseStartX,
    );
    expect(glideSim.projectiles).toHaveLength(0);
  });

  it("executes Bloomus Skill 2 continuous HP/Mana regen and Skill 3 360° radial thorn barrage", () => {
    const world = loadWorld();
    const sim = createWorldSimulation(
      world,
      makeBasePlayer({
        pathway: "BLOOMUS",
        currentMap: "shivering_candle",
        hp: 40,
        maxHp: 200,
        mana: 20,
        maxMana: 150,
      }),
    );

    const skill2Sounds: string[] = [];
    skill2Sounds.push(
      ...stepWorldSimulation(sim, { ...IDLE_INPUT, skill2Pressed: true }, 0.02).sounds,
    );
    const manaAfterCast = sim.player.mana;
    for (let i = 0; i < 35; i += 1) {
      skill2Sounds.push(...stepWorldSimulation(sim, IDLE_INPUT, 0.03).sounds);
    }
    expect(skill2Sounds).toContain("skill-bloomus-2");
    expect(skill2Sounds).not.toContain("skill-bloomus-1");
    expect(skill2Sounds).not.toContain("skill-bloomus");
    expect(sim.player.activeBuffs.regen).not.toBeNull();
    expect(sim.player.hp).toBeGreaterThan(40);
    // Passive regen alone over ~1.05s is ~9.45; regen aura ticks add extra Mana restoration
    expect(sim.player.mana).toBeGreaterThan(manaAfterCast + 14);

    // Skill 3: Thorn Tempest emits radial ring of 8 thorns
    sim.player.skillCooldowns = [0, 0, 0];
    sim.player.mana = 120;
    const custom = clonePathwayCatalog(DEFAULT_PATHWAY_CATALOG);
    custom.BLOOMUS.skills[2].castTimeSeconds = 0;
    sim.pathwayCatalog = custom;

    const skill3Step = stepWorldSimulation(sim, { ...IDLE_INPUT, skill3Pressed: true }, 0.02);
    expect(skill3Step.sounds).toContain("skill-bloomus-3");
    expect(skill3Step.sounds).not.toContain("skill-bloomus-1");
    expect(skill3Step.sounds).not.toContain("skill-bloomus-2");
    stepWorldSimulation(sim, IDLE_INPUT, 0.02);
    expect(sim.player.activeBuffs.thornBarrage).not.toBeNull();
    const thorns = sim.projectiles.filter((p) => p.kind === "thorn");
    expect(thorns).toHaveLength(8);
  });

  it("spawns cosmetic boss-explosion effect without dealing damage when a boss is defeated", () => {
    const world = loadWorld();
    const sim = createWorldSimulation(
      world,
      makeBasePlayer({
        pathway: "FLAMUS",
        currentMap: "ancient_temple",
        baseAtk: 9999,
        hp: 200,
        maxHp: 200,
      }),
    );

    const warlordz = sim.monsters.find((m) => m.slug === "warlordz");
    expect(warlordz).toBeDefined();
    if (!warlordz) return;

    // Clear other monsters and place player adjacent to Warlordz
    sim.monsters = [warlordz];
    sim.player.x = warlordz.x - 16;
    sim.player.y = warlordz.y;
    sim.player.facing = "right";

    const step = stepWorldSimulation(
      sim,
      { ...IDLE_INPUT, right: true, attackPressed: true },
      0.016,
    );

    expect(step.defeatedMonsters).toHaveLength(1);
    expect(step.defeatedMonsters[0]?.slug).toBe("warlordz");
    expect(sim.effects.some((e) => e.kind === "boss-explosion")).toBe(true);
    expect(sim.player.hp).toBe(sim.player.maxHp);

    const hpAfterKill = sim.player.hp;
    for (let i = 0; i < 5; i += 1) {
      stepWorldSimulation(sim, IDLE_INPUT, 0.05);
    }
    expect(sim.player.hp).toBe(hpAfterKill);
  });

  it("emits enemy-attack sound for snake, spider, and slime strikes and rotating slash-1..3 for goblins", () => {
    const world = loadWorld();

    const beastCases: Array<{ mapId: string; slug: string }> = [
      { mapId: "east_late_night", slug: "spider" },
      { mapId: "east_late_night", slug: "green-slime" },
      { mapId: "south_late_night", slug: "snake" },
    ];

    for (const { mapId, slug } of beastCases) {
      const sim = createWorldSimulation(
        world,
        makeBasePlayer({ currentMap: mapId, baseDef: 1 }),
      );
      const enemy = sim.monsters.find((m) => m.slug === slug);
      expect(enemy).toBeDefined();
      if (!enemy) return;

      sim.monsters = [enemy];
      enemy.attackCooldown = 0;
      sim.player.x = enemy.x + enemy.width / 2;
      sim.player.y = enemy.y + enemy.height / 2;

      const step = stepWorldSimulation(sim, IDLE_INPUT, 0.016);
      expect(step.sounds).toContain("enemy-attack");
      expect(step.sounds).not.toContain("hit");
    }

    const goblinSim = createWorldSimulation(
      world,
      makeBasePlayer({ currentMap: "west_late_night", baseDef: 1 }),
    );
    const goblin = goblinSim.monsters.find((m) => m.slug === "corrupted-goblin");
    expect(goblin).toBeDefined();
    if (!goblin) return;

    goblinSim.monsters = [goblin];
    goblin.attackCooldown = 0;
    goblinSim.player.x = goblin.x + goblin.width / 2;
    goblinSim.player.y = goblin.y + goblin.height / 2;

    const goblinStep1 = stepWorldSimulation(goblinSim, IDLE_INPUT, 0.016);
    expect(goblinStep1.sounds).toContain("slash-1");
    expect(goblinStep1.sounds).not.toContain("enemy-attack");
    expect(goblinStep1.sounds).not.toContain("hit");

    goblin.attackCooldown = 0;
    goblinSim.player.x = goblin.x + goblin.width / 2;
    goblinSim.player.y = goblin.y + goblin.height / 2;
    const goblinStep2 = stepWorldSimulation(goblinSim, IDLE_INPUT, 0.016);
    expect(goblinStep2.sounds).toContain("slash-2");

    goblin.attackCooldown = 0;
    goblinSim.player.x = goblin.x + goblin.width / 2;
    goblinSim.player.y = goblin.y + goblin.height / 2;
    const goblinStep3 = stepWorldSimulation(goblinSim, IDLE_INPUT, 0.016);
    expect(goblinStep3.sounds).toContain("slash-3");

    // Big Wrecker emits enemy-attack on melee and slime-slam-explosion on circular slam without movement SFX
    const wreckerSim = createWorldSimulation(
      world,
      makeBasePlayer({ currentMap: "east_late_night", baseDef: 1 }),
    );
    const wrecker = wreckerSim.monsters.find((m) => m.slug === "the-big-wrecker");
    expect(wrecker).toBeDefined();
    if (!wrecker) return;

    wreckerSim.monsters = [wrecker];
    wrecker.specialCooldown = 10;
    wrecker.attackCooldown = 0;
    wreckerSim.player.x = wrecker.x + wrecker.width / 2 - 80;
    wreckerSim.player.y = wrecker.y + wrecker.height / 2;

    const wreckerMoveStep = stepWorldSimulation(wreckerSim, IDLE_INPUT, 0.05);
    expect(wreckerMoveStep.sounds).toEqual([]);

    wrecker.attackCooldown = 0;
    wreckerSim.player.x = wrecker.x + wrecker.width / 2 + 8;
    wreckerSim.player.y = wrecker.y + wrecker.height / 2;
    const wreckerMeleeStep = stepWorldSimulation(wreckerSim, IDLE_INPUT, 0.016);
    expect(wreckerMeleeStep.sounds).toContain("enemy-attack");

    wrecker.specialCooldown = 0;
    wreckerSim.player.x = wrecker.x + wrecker.width / 2 + 40;
    wreckerSim.player.y = wrecker.y + wrecker.height / 2;
    let sawSlimeSlamExplosion = false;
    for (let i = 0; i < 30; i += 1) {
      const step = stepWorldSimulation(wreckerSim, IDLE_INPUT, 0.05);
      if (wreckerSim.effects.some((e) => e.kind === "slime-slam-explosion")) {
        sawSlimeSlamExplosion = true;
        expect(step.sounds).toContain("hit");
        break;
      }
    }
    expect(sawSlimeSlamExplosion).toBe(true);
  });

  it("spawns west_late_night monsters away from East entry and supports seamless Village <-> West <-> Ancient Temple portal travel", () => {
    const world = loadWorld();
    const sim = createWorldSimulation(
      world,
      makeBasePlayer({ currentMap: "west_late_night" }),
    );

    expect(sim.monsters.length).toBeGreaterThanOrEqual(12);
    for (const monster of sim.monsters) {
      const distFromSpawn = Math.hypot(
        monster.x - sim.player.x,
        monster.y - sim.player.y,
      );
      expect(distFromSpawn).toBeGreaterThanOrEqual(600);
    }

    const toTemple = world.mapsById.west_late_night.portals.find(
      (p) => p.portalId === "to_temple",
    );
    expect(toTemple).toBeDefined();
    if (!toTemple) return;

    sim.player.x = toTemple.x;
    sim.player.y = toTemple.y;
    const enterTemple = stepWorldSimulation(sim, IDLE_INPUT, 0.016);
    expect(enterTemple.mapChangedTo).toBe("ancient_temple");

    const backWestPortal = world.mapsById.ancient_temple.portals.find(
      (p) => p.portalId === "to_west",
    );
    expect(backWestPortal).toBeDefined();
    if (!backWestPortal) return;

    sim.player.portalCooldown = 0;
    sim.player.x = backWestPortal.x;
    sim.player.y = backWestPortal.y;
    const returnWest = stepWorldSimulation(sim, IDLE_INPUT, 0.016);
    expect(returnWest.mapChangedTo).toBe("west_late_night");
    expect(sim.player.x).toBe(toTemple.landingX);
    expect(sim.player.y).toBe(toTemple.landingY);
  });

  it("restores player HP and Mana to full whenever entering shivering_candle via portal, but not other maps", () => {
    const world = loadWorld();
    const sim = createWorldSimulation(
      world,
      makeBasePlayer({
        currentMap: "east_late_night",
        hp: 34,
        maxHp: 136,
        mana: 12,
        maxMana: 76,
      }),
    );

    const toVillagePortal = world.mapsById.east_late_night.portals.find(
      (p) => p.targetMap === "shivering_candle",
    );
    expect(toVillagePortal).toBeDefined();
    if (!toVillagePortal) return;

    sim.player.x = toVillagePortal.x;
    sim.player.y = toVillagePortal.y;
    const enterVillage = stepWorldSimulation(sim, IDLE_INPUT, 0.016);

    expect(enterVillage.mapChangedTo).toBe("shivering_candle");
    expect(sim.player.hp).toBe(136);
    expect(sim.player.mana).toBe(76);

    // Leaving village for a combat map with partial HP/Mana does not auto-heal
    sim.player.hp = 80;
    sim.player.mana = 20;
    sim.player.portalCooldown = 0;
    const toEastPortal = world.mapsById.shivering_candle.portals.find(
      (p) => p.targetMap === "east_late_night",
    );
    expect(toEastPortal).toBeDefined();
    if (!toEastPortal) return;

    sim.player.x = toEastPortal.x;
    sim.player.y = toEastPortal.y;
    const enterEast = stepWorldSimulation(sim, IDLE_INPUT, 0.016);
    expect(enterEast.mapChangedTo).toBe("east_late_night");
    expect(sim.player.hp).toBe(80);
    expect(sim.player.mana).toBeLessThan(21);
  });

  it("respawns defeated regular monsters in-map at their original home position after 25s without respawning bosses or minions", () => {
    const world = loadWorld();
    const sim = createWorldSimulation(
      world,
      makeBasePlayer({
        pathway: "FLAMUS",
        currentMap: "east_late_night",
        baseAtk: 9999,
        hp: 200,
        maxHp: 200,
      }),
    );

    const spider = sim.monsters.find((m) => m.slug === "spider");
    expect(spider).toBeDefined();
    if (!spider) return;

    // Move spider away from its home position before killing it to verify it respawns at homeX/homeY
    const originalHomeX = spider.homeX;
    const originalHomeY = spider.homeY;
    const originalPatrolRadius = spider.patrolRadiusPx;
    spider.x = originalHomeX + 36;
    spider.y = originalHomeY + 18;

    // Isolate spider, boss, and boss minion so only our target deaths occur
    const boss = sim.monsters.find((m) => m.slug === "the-big-wrecker");
    const minion = sim.monsters.find((m) => m.isBossMinion);
    expect(boss).toBeDefined();
    expect(minion).toBeDefined();
    if (!boss || !minion) return;

    sim.monsters = [spider, boss, minion];
    sim.player.x = spider.x - 16;
    sim.player.y = spider.y;
    sim.player.facing = "right";

    const killSpider = stepWorldSimulation(
      sim,
      { ...IDLE_INPUT, right: true, attackPressed: true },
      0.016,
    );
    expect(killSpider.defeatedMonsters.some((m) => m.slug === "spider")).toBe(true);
    expect(sim.pendingMonsterRespawns).toHaveLength(1);
    expect(sim.monsters.some((m) => m.slug === "spider")).toBe(false);

    // Defeat the boss and boss minion too — neither should queue a 25s in-map respawn
    sim.player.swingCooldown = 0;
    sim.player.x = boss.x - 16;
    sim.player.y = boss.y;
    sim.player.facing = "right";
    stepWorldSimulation(sim, { ...IDLE_INPUT, right: true, attackPressed: true }, 0.016);

    sim.player.swingCooldown = 0;
    sim.player.x = minion.x - 16;
    sim.player.y = minion.y;
    sim.player.facing = "right";
    stepWorldSimulation(sim, { ...IDLE_INPUT, right: true, attackPressed: true }, 0.016);

    expect(sim.pendingMonsterRespawns).toHaveLength(1);

    // Keep player far away from spider's home so it stays in patrol state when respawning
    sim.player.x = world.mapsById.east_late_night.playerSpawn.x;
    sim.player.y = world.mapsById.east_late_night.playerSpawn.y;

    // Advance 24.9s (498 * 0.05s) -> still not respawned yet
    for (let i = 0; i < 498; i += 1) {
      stepWorldSimulation(sim, IDLE_INPUT, 0.05);
    }
    expect(sim.monsters.some((m) => m.slug === "spider")).toBe(false);
    expect(sim.pendingMonsterRespawns).toHaveLength(1);

    // Advance remaining 0.1s to hit MONSTER_RESPAWN_SECONDS (25s) -> spider respawns at (homeX, homeY)
    expect(MONSTER_RESPAWN_SECONDS).toBe(25);
    stepWorldSimulation(sim, IDLE_INPUT, 0.05);
    stepWorldSimulation(sim, IDLE_INPUT, 0.05);

    expect(sim.pendingMonsterRespawns).toHaveLength(0);
    const respawnedSpider = sim.monsters.find((m) => m.slug === "spider");
    expect(respawnedSpider).toBeDefined();
    expect(respawnedSpider?.homeX).toBe(originalHomeX);
    expect(respawnedSpider?.homeY).toBe(originalHomeY);
    expect(respawnedSpider?.patrolRadiusPx).toBe(originalPatrolRadius);
    expect(respawnedSpider?.hp).toBe(respawnedSpider?.maxHp);
    expect(Math.hypot((respawnedSpider?.x ?? 0) - originalHomeX, (respawnedSpider?.y ?? 0) - originalHomeY)).toBeLessThanOrEqual(8);
    expect(sim.monsters.some((m) => m.isBoss)).toBe(false);
    expect(sim.monsters.some((m) => m.isBossMinion)).toBe(false);
  });

  it("clears pending in-map respawns when transitioning maps via portal", () => {
    const world = loadWorld();
    const sim = createWorldSimulation(
      world,
      makeBasePlayer({
        pathway: "FLAMUS",
        currentMap: "east_late_night",
        baseAtk: 9999,
      }),
    );

    const spider = sim.monsters.find((m) => m.slug === "spider");
    expect(spider).toBeDefined();
    if (!spider) return;

    sim.monsters = [spider];
    sim.player.x = spider.x - 16;
    sim.player.y = spider.y;
    sim.player.facing = "right";
    stepWorldSimulation(sim, { ...IDLE_INPUT, right: true, attackPressed: true }, 0.016);
    expect(sim.pendingMonsterRespawns).toHaveLength(1);

    const toVillagePortal = world.mapsById.east_late_night.portals.find(
      (p) => p.targetMap === "shivering_candle",
    );
    expect(toVillagePortal).toBeDefined();
    if (!toVillagePortal) return;

    sim.player.x = toVillagePortal.x;
    sim.player.y = toVillagePortal.y;
    stepWorldSimulation(sim, IDLE_INPUT, 0.016);

    expect(sim.currentMapId).toBe("shivering_candle");
    expect(sim.pendingMonsterRespawns).toHaveLength(0);
  });

  it("completely removes east_late_night monsters and boss while suppressed (MQ1 incomplete) without affecting other maps, and restores them after MQ1 turn-in", () => {
    const world = loadWorld();
    const sim = createWorldSimulation(
      world,
      makeBasePlayer({
        currentMap: "east_late_night",
        hp: 100,
        maxHp: 100,
        baseDef: 1,
      }),
      undefined,
      DEFAULT_PATHWAY_CATALOG,
      { suppressEastMonsters: true },
    );

    expect(isMapMonstersSuppressed(sim, "east_late_night")).toBe(true);
    expect(isMapMonstersSuppressed(sim, "west_late_night")).toBe(false);
    expect(sim.monsters).toHaveLength(0);
    expect(sim.pendingMonsterRespawns).toHaveLength(0);
    expect(sim.enemyProjectiles).toHaveLength(0);
    expect(sim.telegraphs).toHaveLength(0);

    // Standing right on top of a monster zone and The Big Wrecker's boss arena deals 0 damage and spawns nothing
    const eastBossZone = world.mapsById.east_late_night.monsterZones.find(
      (z) => z.isBoss,
    )!;
    sim.player.x = eastBossZone.x;
    sim.player.y = eastBossZone.y;
    for (let i = 0; i < 10; i += 1) {
      const step = stepWorldSimulation(sim, { ...IDLE_INPUT, attackPressed: true }, 0.05);
      expect(step.defeatedMonsters).toHaveLength(0);
      expect(step.expEarned).toBe(0);
    }
    expect(sim.player.hp).toBe(100);
    expect(sim.monsters).toHaveLength(0);

    // Even explicit respawn while suppressed keeps east_late_night empty
    respawnMonstersForCurrentMap(sim);
    expect(sim.monsters).toHaveLength(0);

    // Portal into east_late_night from shivering_candle keeps it empty while suppressed
    const villageSim = createWorldSimulation(
      world,
      makeBasePlayer({ currentMap: "shivering_candle" }),
      undefined,
      DEFAULT_PATHWAY_CATALOG,
      { suppressEastMonsters: true },
    );
    const toEastPortal = world.mapsById.shivering_candle.portals.find(
      (p) => p.targetMap === "east_late_night",
    )!;
    villageSim.player.x = toEastPortal.x;
    villageSim.player.y = toEastPortal.y;
    stepWorldSimulation(villageSim, IDLE_INPUT, 0.016);
    expect(villageSim.currentMapId).toBe("east_late_night");
    expect(villageSim.monsters).toHaveLength(0);

    // Other combat maps still spawn all their monsters normally while MQ1 is incomplete
    const toWestSim = createWorldSimulation(
      world,
      makeBasePlayer({ currentMap: "west_late_night" }),
      undefined,
      DEFAULT_PATHWAY_CATALOG,
      { suppressEastMonsters: true },
    );
    expect(toWestSim.monsters.length).toBe(84);

    // Completing MQ1 restores all 80 regular monsters + The Big Wrecker + 2 Slime escorts
    setEastMonstersSuppressed(sim, false);
    expect(sim.monsters.some((m) => m.slug === "the-big-wrecker" && m.isBoss)).toBe(true);
    expect(sim.monsters.filter((m) => !m.isBoss && !m.isBossMinion)).toHaveLength(80);
    expect(sim.monsters.filter((m) => m.isBossMinion)).toHaveLength(2);

    // Re-suppressing clears active entities, pending respawns, projectiles, and telegraphs immediately
    sim.pendingMonsterRespawns.push({
      slug: "spider",
      homeX: 800,
      homeY: 192,
      patrolRadiusPx: 48,
      patrolAngle: 0,
      remainingSeconds: 1,
    });
    sim.enemyProjectiles.push({
      id: 99999,
      kind: "phantomite-beam",
      x: 800,
      y: 192,
      vx: 10,
      vy: 0,
      radius: 6,
      damage: 10,
      distanceTraveled: 0,
      maxRange: 100,
      color: "#a855f7",
    });
    sim.telegraphs.push({
      id: 99998,
      kind: "slam-warning",
      x: 800,
      y: 192,
      radius: 40,
      remaining: 0.5,
      duration: 0.9,
      damage: 20,
      sourceMonsterId: 1,
    });
    setEastMonstersSuppressed(sim, true);
    expect(sim.monsters).toHaveLength(0);
    expect(sim.pendingMonsterRespawns).toHaveLength(0);
    expect(sim.enemyProjectiles).toHaveLength(0);
    expect(sim.telegraphs).toHaveLength(0);
  });

  it("blocks portal traversal silently for locked maps until unlocked by quests, while always allowing return to shivering_candle", () => {
    const world = loadWorld();
    const sim = createWorldSimulation(
      world,
      makeBasePlayer({ currentMap: "shivering_candle" }),
      undefined,
      DEFAULT_PATHWAY_CATALOG,
      { unlockedMapIds: ["shivering_candle"] },
    );

    expect(isMapUnlockedForSimulation(sim, "shivering_candle")).toBe(true);
    expect(isMapUnlockedForSimulation(sim, "east_late_night")).toBe(false);

    // Stepping into East, West, and South portals while locked does not teleport and shows no notification/effects
    for (const targetMap of ["east_late_night", "west_late_night", "south_late_night"] as const) {
      const portal = world.mapsById.shivering_candle.portals.find(
        (p) => p.targetMap === targetMap,
      );
      expect(portal).toBeDefined();
      if (!portal) continue;

      sim.player.x = portal.x;
      sim.player.y = portal.y;
      const step = stepWorldSimulation(sim, IDLE_INPUT, 0.016);
      expect(step.mapChangedTo).toBeNull();
      expect(step.sounds).toEqual([]);
      expect(sim.effects).toHaveLength(0);
      expect(sim.currentMapId).toBe("shivering_candle");
      expect(sim.player.portalCooldown).toBe(0);
    }

    // Unlocking east_late_night allows east portal and returning to shivering_candle, while west stays blocked
    setUnlockedMapIds(sim, ["shivering_candle", "east_late_night"]);
    const eastPortal = world.mapsById.shivering_candle.portals.find(
      (p) => p.targetMap === "east_late_night",
    )!;
    sim.player.x = eastPortal.x;
    sim.player.y = eastPortal.y;
    const enterEast = stepWorldSimulation(sim, IDLE_INPUT, 0.016);
    expect(enterEast.mapChangedTo).toBe("east_late_night");
    expect(sim.currentMapId).toBe("east_late_night");

    const backVillagePortal = world.mapsById.east_late_night.portals.find(
      (p) => p.targetMap === "shivering_candle",
    )!;
    sim.player.portalCooldown = 0;
    sim.player.x = backVillagePortal.x;
    sim.player.y = backVillagePortal.y;
    const backVillage = stepWorldSimulation(sim, IDLE_INPUT, 0.016);
    expect(backVillage.mapChangedTo).toBe("shivering_candle");

    // In west_late_night (unlocked), ancient_temple portal stays blocked until ancient_temple is unlocked
    setUnlockedMapIds(sim, ["shivering_candle", "west_late_night"]);
    const westPortal = world.mapsById.shivering_candle.portals.find(
      (p) => p.targetMap === "west_late_night",
    )!;
    sim.player.portalCooldown = 0;
    sim.player.x = westPortal.x;
    sim.player.y = westPortal.y;
    expect(stepWorldSimulation(sim, IDLE_INPUT, 0.016).mapChangedTo).toBe("west_late_night");

    const templePortal = world.mapsById.west_late_night.portals.find(
      (p) => p.targetMap === "ancient_temple",
    )!;
    sim.player.portalCooldown = 0;
    sim.player.x = templePortal.x;
    sim.player.y = templePortal.y;
    expect(stepWorldSimulation(sim, IDLE_INPUT, 0.016).mapChangedTo).toBeNull();
    expect(sim.currentMapId).toBe("west_late_night");

    setUnlockedMapIds(sim, ["shivering_candle", "west_late_night", "ancient_temple"]);
    expect(stepWorldSimulation(sim, IDLE_INPUT, 0.016).mapChangedTo).toBe("ancient_temple");
    expect(sim.currentMapId).toBe("ancient_temple");
  });
});
