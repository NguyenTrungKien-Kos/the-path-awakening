import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  createWorldSimulation,
  type InitialSimulationPlayer,
  type SimulationInput,
  spawnCoinDrop,
  stepWorldSimulation,
} from "@/lib/game/engine/world-simulation";
import { parseLdtkWorld } from "@/lib/game/maps/ldtk-loader";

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

    // Pathway skill (K) -> spawns projectile & emits skill sound
    sim.player.mana = 60;
    const manaBeforeSkill = sim.player.mana;
    const skillStep = stepWorldSimulation(
      sim,
      { ...IDLE_INPUT, skillPressed: true },
      0.016,
    );
    expect(skillStep.sounds).toContain("skill-flamus");
    expect(sim.projectiles).toHaveLength(1);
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

  it("applies Bloomus Seed Grow slow on monsters hit by skill K", () => {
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

    stepWorldSimulation(
      sim,
      { ...IDLE_INPUT, right: true, skillPressed: true },
      0.016,
    );
    for (let i = 0; i < 12; i += 1) {
      stepWorldSimulation(sim, IDLE_INPUT, 0.02);
    }

    expect(target.hp).toBeLessThan(target.maxHp);
    expect(target.slowTimer).toBeGreaterThan(0);
    expect(target.slowFactor).toBeLessThan(1);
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
});
