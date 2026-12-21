import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  BOSS_HUD_VISIBILITY_RANGE_PX,
  buildMonsterTemplateLookup,
  findActiveBoss,
  getMonsterAttackSound,
  spawnMonstersForMap,
  stepMonstersAndBosses,
  THE_BIG_WRECKER_MOVE_SFX_INTERVAL_SECONDS,
  THE_BIG_WRECKER_SLAM_WINDUP_SECONDS,
  WARLORDZ_DASH_DURATION_SECONDS,
  WARLORDZ_DASH_WINDUP_SECONDS,
} from "@/lib/game/engine/monster-ai";
import { isRectWalkable, parseLdtkWorld } from "@/lib/game/maps/ldtk-loader";

function loadWorld() {
  const filePath = path.resolve(
    process.cwd(),
    "public/assets/maps/world.ldtk.json",
  );
  return parseLdtkWorld(JSON.parse(fs.readFileSync(filePath, "utf8")) as unknown);
}

describe("monster AI & 2 Boss combat mechanics", () => {
  it("spawns regular monsters per zone and accompanies The Big Wrecker with Slime escorts", () => {
    const world = loadWorld();
    const templates = buildMonsterTemplateLookup();

    const village = spawnMonstersForMap(
      world.mapsById.shivering_candle,
      templates,
      1,
    );
    expect(village.monsters).toHaveLength(0);

    const east = spawnMonstersForMap(
      world.mapsById.east_late_night,
      templates,
      1,
    );
    const wrecker = east.monsters.find((m) => m.slug === "the-big-wrecker");
    const escorts = east.monsters.filter((m) => m.isBossMinion);
    expect(wrecker).toBeDefined();
    expect(wrecker?.isBoss).toBe(true);
    expect(escorts.length).toBeGreaterThanOrEqual(2);
    expect(escorts.every((m) => m.slug === "green-slime")).toBe(true);

    for (const mapId of [
      "east_late_night",
      "west_late_night",
      "south_late_night",
      "ancient_temple",
    ] as const) {
      const map = world.mapsById[mapId];
      const spawned = spawnMonstersForMap(map, templates, 1);
      expect(spawned.monsters.length).toBeGreaterThanOrEqual(60);
      for (const m of spawned.monsters) {
        expect(isRectWalkable(map, m.x, m.y, m.width, m.height)).toBe(true);
        const distFromSpawn = Math.hypot(
          m.x - map.playerSpawn.x,
          m.y - map.playerSpawn.y,
        );
        expect(distFromSpawn).toBeGreaterThan(32);
      }
    }
  });

  it("patrols when player is far, chases when close, and deals melee damage in reach", () => {
    const world = loadWorld();
    const templates = buildMonsterTemplateLookup();
    const eastMap = world.mapsById.east_late_night;
    const { monsters, nextEntityId } = spawnMonstersForMap(eastMap, templates, 1);

    const spider = monsters.find((m) => m.slug === "spider");
    expect(spider).toBeDefined();
    if (!spider) return;

    spider.patrolWaitTimer = 0;
    const startX = spider.x;
    const startY = spider.y;

    // Far player -> spider stays in patrol state
    const farResult = stepMonstersAndBosses({
      map: eastMap,
      monsters: [spider],
      enemyProjectiles: [],
      telegraphs: [],
      templates,
      playerCenterX: 16,
      playerCenterY: 16,
      playerDef: 5,
      dt: 0.05,
      nextEntityId,
    });
    expect(spider.aiState).toBe("patrol");
    expect(Math.hypot(spider.x - startX, spider.y - startY)).toBeGreaterThan(0);
    expect(farResult.playerDamageTaken).toBe(0);

    // Move player into melee range -> chases & attacks
    spider.attackCooldown = 0;
    const closeResult = stepMonstersAndBosses({
      map: eastMap,
      monsters: [spider],
      enemyProjectiles: [],
      telegraphs: [],
      templates,
      playerCenterX: spider.x + spider.width / 2 + 12,
      playerCenterY: spider.y + spider.height / 2,
      playerDef: 4,
      dt: 0.05,
      nextEntityId: farResult.nextEntityId,
    });
    expect(spider.aiState).toBe("chase");
    expect(spider.attackAnimTimer).toBeGreaterThan(0);
    expect(spider.facingX).toBe(1);
    expect(closeResult.playerHitOccurred).toBe(true);
    expect(closeResult.playerDamageTaken).toBeGreaterThan(0);
    expect(closeResult.playerHitSounds).toEqual(["enemy-attack"]);
  });

  it("assigns enemy-attack SFX to snake, spider, slime, and The Big Wrecker normal melee, rotating slash-1..3 for goblins, and hit for Warlordz", () => {
    expect(getMonsterAttackSound({ slug: "snake", category: "WILD_BEAST" })).toBe(
      "enemy-attack",
    );
    expect(getMonsterAttackSound({ slug: "spider", category: "WILD_BEAST" })).toBe(
      "enemy-attack",
    );
    expect(getMonsterAttackSound({ slug: "green-slime", category: "SLIME" })).toBe(
      "enemy-attack",
    );
    expect(
      getMonsterAttackSound({ slug: "corrupted-goblin", category: "GOBLIN" }, 0),
    ).toBe("slash-1");
    expect(
      getMonsterAttackSound({ slug: "corrupted-goblin", category: "GOBLIN" }, 1),
    ).toBe("slash-2");
    expect(
      getMonsterAttackSound({ slug: "goblin-stalker", category: "GOBLIN" }, 2),
    ).toBe("slash-3");
    expect(
      getMonsterAttackSound({ slug: "the-big-wrecker", category: "BOSS" }),
    ).toBe("enemy-attack");
    expect(
      getMonsterAttackSound({ slug: "warlordz", category: "BOSS" }),
    ).toBe("hit");
  });

  it("emits overlapping big-wrecker-move rumble SFX continuously while The Big Wrecker moves nearby and enemy-attack on its normal melee hit", () => {
    const world = loadWorld();
    const templates = buildMonsterTemplateLookup();
    const eastMap = world.mapsById.east_late_night;
    const { monsters, nextEntityId } = spawnMonstersForMap(eastMap, templates, 1);

    const wrecker = monsters.find((m) => m.slug === "the-big-wrecker");
    expect(wrecker).toBeDefined();
    if (!wrecker) return;

    // Keep special slam on cooldown so normal chase/melee behavior is exercised
    wrecker.specialCooldown = 10;
    wrecker.patrolWaitTimer = 0;

    // Far away (> BOSS_HUD_VISIBILITY_RANGE_PX) -> no offscreen stomp SFX
    const farRes = stepMonstersAndBosses({
      map: eastMap,
      monsters: [wrecker],
      enemyProjectiles: [],
      telegraphs: [],
      templates,
      playerCenterX: 16,
      playerCenterY: 16,
      playerDef: 5,
      dt: 0.05,
      nextEntityId,
    });
    expect(farRes.monsterMoveSounds).toEqual([]);

    // Nearby chase -> immediately emits big-wrecker-move on first step and spams again after interval
    const playerX = wrecker.x + wrecker.width / 2 - 90;
    const playerY = wrecker.y + wrecker.height / 2;
    expect(Math.hypot(90, 0)).toBeLessThanOrEqual(BOSS_HUD_VISIBILITY_RANGE_PX);

    let currNextId = farRes.nextEntityId;
    const emittedMoveSteps: number[] = [];
    const totalSteps = Math.ceil((THE_BIG_WRECKER_MOVE_SFX_INTERVAL_SECONDS * 2.2) / 0.05);
    for (let i = 0; i < totalSteps; i += 1) {
      const res = stepMonstersAndBosses({
        map: eastMap,
        monsters: [wrecker],
        enemyProjectiles: [],
        telegraphs: [],
        templates,
        playerCenterX: playerX,
        playerCenterY: playerY,
        playerDef: 5,
        dt: 0.05,
        nextEntityId: currNextId,
      });
      currNextId = res.nextEntityId;
      if (res.monsterMoveSounds.includes("big-wrecker-move")) {
        emittedMoveSteps.push(i);
      }
    }
    expect(emittedMoveSteps.length).toBeGreaterThanOrEqual(2);
    expect(emittedMoveSteps[0]).toBe(0);

    // Normal melee attack when player is right next to Big Wrecker emits slime's enemy-attack SFX
    wrecker.attackCooldown = 0;
    const meleeRes = stepMonstersAndBosses({
      map: eastMap,
      monsters: [wrecker],
      enemyProjectiles: [],
      telegraphs: [],
      templates,
      playerCenterX: wrecker.x + wrecker.width / 2 + 12,
      playerCenterY: wrecker.y + wrecker.height / 2,
      playerDef: 5,
      dt: 0.05,
      nextEntityId: currNextId,
    });
    expect(meleeRes.playerHitOccurred).toBe(true);
    expect(meleeRes.playerHitSounds).toEqual(["enemy-attack"]);
  });

  it("executes The Big Wrecker leap-slam with red warning telegraph and summons Slime backup below 50% HP", () => {
    const world = loadWorld();
    const templates = buildMonsterTemplateLookup();
    const eastMap = world.mapsById.east_late_night;
    const { monsters, nextEntityId } = spawnMonstersForMap(eastMap, templates, 1);

    const wrecker = monsters.find((m) => m.slug === "the-big-wrecker");
    expect(wrecker).toBeDefined();
    if (!wrecker) return;

    wrecker.specialCooldown = 0;
    wrecker.hp = Math.floor(wrecker.maxHp * 0.45);
    const activeList = [wrecker];
    const telegraphs: Parameters<typeof stepMonstersAndBosses>[0]["telegraphs"] = [];

    const playerX = wrecker.x + wrecker.width / 2 + 24;
    const playerY = wrecker.y + wrecker.height / 2;

    const windupRes = stepMonstersAndBosses({
      map: eastMap,
      monsters: activeList,
      enemyProjectiles: [],
      telegraphs,
      templates,
      playerCenterX: playerX,
      playerCenterY: playerY,
      playerDef: 5,
      dt: 0.05,
      nextEntityId,
    });

    expect(wrecker.aiState).toBe("windup");
    expect(telegraphs).toHaveLength(1);
    expect(telegraphs[0]?.kind).toBe("slam-warning");
    expect(activeList.some((m) => m.slug === "green-slime" && m.isBossMinion)).toBe(
      true,
    );

    // Advance past windup duration so the slam detonates
    let currNextId = windupRes.nextEntityId;
    let totalSlamDamage = 0;
    let detonated = false;
    const steps = Math.ceil((THE_BIG_WRECKER_SLAM_WINDUP_SECONDS + 0.1) / 0.05);
    for (let i = 0; i < steps; i += 1) {
      const res = stepMonstersAndBosses({
        map: eastMap,
        monsters: activeList,
        enemyProjectiles: [],
        telegraphs,
        templates,
        playerCenterX: playerX,
        playerCenterY: playerY,
        playerDef: 5,
        dt: 0.05,
        nextEntityId: currNextId,
      });
      currNextId = res.nextEntityId;
      if (res.slamDetonations.length > 0) {
        detonated = true;
        totalSlamDamage += res.playerDamageTaken;
      }
    }

    expect(detonated).toBe(true);
    expect(totalSlamDamage).toBeGreaterThan(0);
    expect(telegraphs).toHaveLength(0);
  });

  it("telegraphs Warlordz directional dash warning, dashes rapidly swinging club along the path, and exposes active Boss HUD", () => {
    const world = loadWorld();
    const templates = buildMonsterTemplateLookup();
    const templeMap = world.mapsById.ancient_temple;
    const { monsters, nextEntityId } = spawnMonstersForMap(
      templeMap,
      templates,
      1,
    );

    const warlordz = monsters.find((m) => m.slug === "warlordz");
    expect(warlordz).toBeDefined();
    if (!warlordz) return;

    warlordz.specialCooldown = 0;
    const telegraphs: Parameters<typeof stepMonstersAndBosses>[0]["telegraphs"] = [];

    const playerX = warlordz.x + warlordz.width / 2 + 64;
    const playerY = warlordz.y + warlordz.height / 2;

    const activeBoss = findActiveBoss(monsters, playerX, playerY);
    expect(activeBoss?.slug).toBe("warlordz");

    // Step 1: Triggers short warning telegraph & windup state
    const windupRes = stepMonstersAndBosses({
      map: templeMap,
      monsters: [warlordz],
      enemyProjectiles: [],
      telegraphs,
      templates,
      playerCenterX: playerX,
      playerCenterY: playerY,
      playerDef: 10,
      dt: 0.05,
      nextEntityId,
    });

    expect(warlordz.aiState).toBe("windup");
    expect(telegraphs).toHaveLength(1);
    expect(telegraphs[0]?.kind).toBe("dash-warning");
    expect(telegraphs[0]?.endX).toBeGreaterThan(telegraphs[0]?.x ?? 0);

    // Step 2: Advance through windup -> transitions into fast dash with club swing
    let currNextId = windupRes.nextEntityId;
    let dashStarted = false;
    let totalDashDamage = 0;
    let hitCount = 0;
    const startDashX = warlordz.x;

    const totalSteps = Math.ceil(
      (WARLORDZ_DASH_WINDUP_SECONDS + WARLORDZ_DASH_DURATION_SECONDS + 0.1) / 0.05,
    );
    for (let i = 0; i < totalSteps; i += 1) {
      const res = stepMonstersAndBosses({
        map: templeMap,
        monsters: [warlordz],
        enemyProjectiles: [],
        telegraphs,
        templates,
        playerCenterX: playerX,
        playerCenterY: playerY,
        playerDef: 10,
        dt: 0.05,
        nextEntityId: currNextId,
      });
      currNextId = res.nextEntityId;
      if (res.dashCastPositions.length > 0) {
        dashStarted = true;
      }
      if (res.playerHitOccurred && res.playerDamageTaken > 0) {
        totalDashDamage += res.playerDamageTaken;
        hitCount += 1;
      }
    }

    expect(dashStarted).toBe(true);
    expect(warlordz.x).toBeGreaterThan(startDashX + 40);
    expect(totalDashDamage).toBeGreaterThan(0);
    expect(hitCount).toBe(1);
    expect(warlordz.aiState).toBe("chase");
    expect(telegraphs).toHaveLength(0);
  });
});
