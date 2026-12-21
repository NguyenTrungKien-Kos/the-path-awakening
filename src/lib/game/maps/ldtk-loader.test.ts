import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  findPortalAtRect,
  getCollisionAtTile,
  isRectWalkable,
  parseLdtkWorld,
  resolvePortalDestination,
  validateWorldIntegrity,
} from "@/lib/game/maps/ldtk-loader";
import type { ParsedGameMap } from "@/lib/game/maps/ldtk-types";
import { MAP_IDS, NPC_CODES, SEED_MONSTERS } from "@/lib/game/seed-catalog";

function loadWorldJsonFromPublic() {
  const filePath = path.resolve(
    process.cwd(),
    "public/assets/maps/world.ldtk.json",
  );
  const raw = fs.readFileSync(filePath, "utf8");
  return JSON.parse(raw) as unknown;
}

function findReachableTiles(map: ParsedGameMap): Set<string> {
  const startCol = Math.floor(map.playerSpawn.x / map.gridSize);
  const startRow = Math.floor(map.playerSpawn.y / map.gridSize);
  const visited = new Set<string>();
  const queue: Array<[number, number]> = [[startCol, startRow]];
  visited.add(`${startCol},${startRow}`);

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const;

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) continue;
    const [col, row] = current;

    for (const [dc, dr] of dirs) {
      const nc = col + dc;
      const nr = row + dr;
      const key = `${nc},${nr}`;
      if (visited.has(key)) continue;
      if (getCollisionAtTile(map, nc, nr) !== 0) continue;
      visited.add(key);
      queue.push([nc, nr]);
    }
  }

  return visited;
}

describe("LDtk world map parser and 5-area world.ldtk.json", () => {
  it("parses all 5 areas cleanly and passes world integrity checks", () => {
    const world = parseLdtkWorld(loadWorldJsonFromPublic());

    expect(world.mapIds).toHaveLength(5);
    for (const mapId of Object.values(MAP_IDS)) {
      expect(world.mapsById[mapId]).toBeDefined();
      expect(world.mapsById[mapId].tiles.length).toBeGreaterThan(0);
    }

    expect(validateWorldIntegrity(world)).toEqual([]);
  });

  it("places all 5 village NPCs, quest objects, monster zones, and eternal torches correctly", () => {
    const world = parseLdtkWorld(loadWorldJsonFromPublic());

    const village = world.mapsById[MAP_IDS.SHIVERING_CANDLE];
    const villageNpcs = new Set(village.npcs.map((npc) => npc.npcCode));
    for (const code of Object.values(NPC_CODES)) {
      expect(villageNpcs.has(code)).toBe(true);
    }

    const east = world.mapsById[MAP_IDS.EAST_LATE_NIGHT];
    expect(east.questObjects.some((o) => o.objectCode === "luna-cat")).toBe(true);
    expect(east.questObjects.filter((o) => o.objectCode === "forest-herb")).toHaveLength(4);
    expect(east.questObjects.filter((o) => o.objectCode === "iron-wood")).toHaveLength(3);
    expect(east.monsterZones.some((m) => m.monsterSlug === "the-big-wrecker" && m.isBoss)).toBe(true);

    const west = world.mapsById[MAP_IDS.WEST_LATE_NIGHT];
    expect(west.questObjects.some((o) => o.objectCode === "guard-post-ruin")).toBe(true);
    expect(west.eternalTorches.some((t) => t.defaultColor === "purple")).toBe(true);

    const south = world.mapsById[MAP_IDS.SOUTH_LATE_NIGHT];
    expect(south.questObjects.some((o) => o.objectCode === "sacred-spring")).toBe(true);
    expect(south.collisionGrid.includes(2)).toBe(true);

    const temple = world.mapsById[MAP_IDS.ANCIENT_TEMPLE];
    expect(temple.monsterZones.some((m) => m.monsterSlug === "warlordz" && m.isBoss)).toBe(true);
    expect(
      temple.eternalTorches.some(
        (t) => t.defaultColor === "purple" && t.purifiedByQuest === "MQ7",
      ),
    ).toBe(true);

    const validMonsterSlugs = new Set(SEED_MONSTERS.map((m) => m.slug));
    for (const mapId of world.mapIds) {
      for (const zone of world.mapsById[mapId].monsterZones) {
        expect(validMonsterSlugs.has(zone.monsterSlug)).toBe(true);
      }
    }
  });

  it("supports two-way portal traversal without landing on solid walls or triggering portal loops", () => {
    const world = parseLdtkWorld(loadWorldJsonFromPublic());

    for (const mapId of world.mapIds) {
      const map = world.mapsById[mapId];
      for (const portal of map.portals) {
        const hit = findPortalAtRect(map, portal.x + 2, portal.y + 2, 12, 12);
        expect(hit?.portalId).toBe(portal.portalId);

        const destination = resolvePortalDestination(world, portal);
        expect(destination).not.toBeNull();
        if (!destination) continue;

        expect(
          isRectWalkable(
            destination.targetMap,
            destination.x,
            destination.y,
            14,
            14,
          ),
        ).toBe(true);

        const immediateLoopPortal = findPortalAtRect(
          destination.targetMap,
          destination.x,
          destination.y,
          14,
          14,
        );
        expect(immediateLoopPortal).toBeNull();
      }
    }
  });

  it("keeps all portals, NPCs, monster zones, and quest objects reachable from PlayerSpawn without wall trapping", () => {
    const world = parseLdtkWorld(loadWorldJsonFromPublic());

    for (const mapId of world.mapIds) {
      const map = world.mapsById[mapId];
      const reachable = findReachableTiles(map);

      for (const portal of map.portals) {
        const col = Math.floor(portal.x / map.gridSize);
        const row = Math.floor(portal.y / map.gridSize);
        expect(reachable.has(`${col},${row}`)).toBe(true);
      }

      for (const npc of map.npcs) {
        const col = Math.floor(npc.x / map.gridSize);
        const row = Math.floor(npc.y / map.gridSize);
        expect(reachable.has(`${col},${row}`)).toBe(true);
      }

      for (const obj of map.questObjects) {
        const col = Math.floor(obj.x / map.gridSize);
        const row = Math.floor(obj.y / map.gridSize);
        expect(reachable.has(`${col},${row}`)).toBe(true);
      }

      for (const zone of map.monsterZones) {
        const col = Math.floor(zone.x / map.gridSize);
        const row = Math.floor(zone.y / map.gridSize);
        expect(reachable.has(`${col},${row}`)).toBe(true);
      }

      for (const torch of map.eternalTorches) {
        const col = Math.floor(torch.x / map.gridSize);
        const row = Math.floor(torch.y / map.gridSize);
        expect(reachable.has(`${col},${row}`)).toBe(true);
      }
    }
  });

  it("renders ancient_temple as a long RFCastle ruin with scattered monsters and Warlordz at the far end", () => {
    const world = parseLdtkWorld(loadWorldJsonFromPublic());
    const temple = world.mapsById[MAP_IDS.ANCIENT_TEMPLE];

    expect(temple.widthPx).toBeGreaterThanOrEqual(1200);
    expect(temple.widthPx).toBeGreaterThan(temple.heightPx * 2);
    expect(temple.tiles.some((t) => t.tilesetPath === "/assets/RFCastle_1.0/mainlevbuild.png")).toBe(true);
    expect(temple.tiles.some((t) => t.tilesetPath === "/assets/RFCastle_1.0/decorative.png")).toBe(true);
    expect(temple.overheadTiles.length).toBeGreaterThan(0);
    expect(temple.ambientLights.length).toBeGreaterThan(0);

    const totalMonsterCount = temple.monsterZones.reduce((acc, z) => acc + z.count, 0);
    const stalkerCount = temple.monsterZones
      .filter((z) => z.monsterSlug === "goblin-stalker")
      .reduce((acc, z) => acc + z.count, 0);
    expect(temple.monsterZones.length).toBeGreaterThanOrEqual(8);
    expect(totalMonsterCount).toBeGreaterThanOrEqual(20);
    expect(stalkerCount).toBeGreaterThanOrEqual(8);

    const warlordzZone = temple.monsterZones.find((z) => z.monsterSlug === "warlordz" && z.isBoss);
    const altarTorch = temple.eternalTorches.find((t) => t.torchId === "eternal-torch-altar");
    expect(warlordzZone).toBeDefined();
    expect(altarTorch).toBeDefined();
    if (!warlordzZone || !altarTorch) return;

    // Player enters near the eastern end and traverses westward to Warlordz & the Eternal Torch
    expect(temple.playerSpawn.x).toBeGreaterThan(temple.widthPx * 0.8);
    expect(warlordzZone.x).toBeLessThan(temple.widthPx * 0.2);
    expect(altarTorch.x).toBeLessThan(temple.widthPx * 0.2);
  });

  it("blocks movement on solid boundaries and rejects invalid LDtk payloads", () => {
    const world = parseLdtkWorld(loadWorldJsonFromPublic());
    const village = world.mapsById[MAP_IDS.SHIVERING_CANDLE];

    expect(isRectWalkable(village, 0, 0, 14, 14)).toBe(false);
    expect(isRectWalkable(village, -16, 160, 14, 14)).toBe(false);
    expect(
      isRectWalkable(
        village,
        village.playerSpawn.x,
        village.playerSpawn.y,
        14,
        14,
      ),
    ).toBe(true);

    expect(() => parseLdtkWorld({})).toThrow(/Invalid LDtk world JSON/);
  });

  it("enforces collision coverage on all solid ancient_temple walls, pillars, candelabras, and solid props without isolating any floor tile", () => {
    const raw = loadWorldJsonFromPublic() as {
      levels: Array<{
        identifier: string;
        layerInstances: Array<{
          __identifier: string;
          __cWid: number;
          __cHei: number;
          intGridCsv: number[];
          gridTiles: Array<{ px: [number, number]; src: [number, number] }>;
        }>;
      }>;
    };
    const templeLevel = raw.levels.find((l) => l.identifier === MAP_IDS.ANCIENT_TEMPLE);
    expect(templeLevel).toBeDefined();
    if (!templeLevel) return;

    const byName = new Map(
      templeLevel.layerInstances.map((l) => [l.__identifier, l]),
    );
    const colLayer = byName.get("Collisions")!;
    const wallsLayer = byName.get("Walls")!;
    const decorLayer = byName.get("Decor")!;
    const width = colLayer.__cWid;
    const height = colLayer.__cHei;

    const isWalkableWallOpening = (x: number, y: number) =>
      (y === 15 && x >= 89 && x <= 91) ||
      (x >= 63 && x <= 65 && y >= 10 && y <= 16) ||
      ((x === 62 || x === 66) && (y === 10 || y === 11));

    const missingWallCollisions: string[] = [];
    for (const tile of wallsLayer.gridTiles) {
      const x = tile.px[0] / 16;
      const y = tile.px[1] / 16;
      if (!isWalkableWallOpening(x, y) && (colLayer.intGridCsv[y * width + x] ?? 0) === 0) {
        missingWallCollisions.push(`${x},${y}`);
      }
    }
    expect(missingWallCollisions).toEqual([]);

    const missingDecorCollisions: string[] = [];
    for (const tile of decorLayer.gridTiles) {
      const x = tile.px[0] / 16;
      const y = tile.px[1] / 16;
      const isSolidDecor = tile.src[1] >= 128 && tile.src[1] <= 192;
      if (isSolidDecor && (colLayer.intGridCsv[y * width + x] ?? 0) === 0) {
        missingDecorCollisions.push(`${x},${y}`);
      }
    }
    expect(missingDecorCollisions).toEqual([]);

    // Confirm every single walkable tile in ancient_temple is reachable from PlayerSpawn
    const world = parseLdtkWorld(raw);
    const parsedTemple = world.mapsById[MAP_IDS.ANCIENT_TEMPLE];
    const reachable = findReachableTiles(parsedTemple);
    const unreachableWalkable: string[] = [];
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        if (getCollisionAtTile(parsedTemple, x, y) === 0 && !reachable.has(`${x},${y}`)) {
          unreachableWalkable.push(`${x},${y}`);
        }
      }
    }
    expect(unreachableWalkable).toEqual([]);

    for (let y = 20; y <= 24; y += 1) {
      for (let x = 43; x <= 48; x += 1) {
        expect(getCollisionAtTile(parsedTemple, x, y)).toBe(0);
      }
      for (let x = 63; x <= 69; x += 1) {
        expect(getCollisionAtTile(parsedTemple, x, y)).toBe(0);
      }
    }

    const floorLayer = byName.get("Floor")!;
    const benchTiles = floorLayer.gridTiles.filter(
      (t) =>
        t.px[1] / 16 === 19 &&
        t.px[0] / 16 >= 64 &&
        t.px[0] / 16 <= 67 &&
        t.src[1] === 528,
    );
    expect(benchTiles).toHaveLength(0);

    for (let y = 15; y <= 20; y += 1) {
      for (let x = 37; x <= 42; x += 1) {
        expect(getCollisionAtTile(parsedTemple, x, y)).toBe(0);
      }
    }
    expect(getCollisionAtTile(parsedTemple, 34, 17)).toBe(1);
    expect(getCollisionAtTile(parsedTemple, 43, 17)).toBe(1);
    expect(getCollisionAtTile(parsedTemple, 40, 21)).toBe(1);
  });

  it("renders shivering_candle with Tiny Swords 2-tier green terrain, staircases, 4-border trees, and 3 road exits without water", () => {
    const world = parseLdtkWorld(loadWorldJsonFromPublic());
    const village = world.mapsById[MAP_IDS.SHIVERING_CANDLE];

    expect(village.widthPx).toBeGreaterThanOrEqual(800);
    expect(village.heightPx).toBeGreaterThanOrEqual(600);
    expect(village.collisionGrid.includes(2)).toBe(false);
    expect(
      village.tiles.some(
        (t) => t.tilesetPath === "/assets/maps/shivering_candle_terrain.png",
      ),
    ).toBe(true);
    expect(
      village.tiles.some(
        (t) => t.tilesetPath === "/assets/maps/shivering_candle_props.png",
      ),
    ).toBe(true);
    expect(
      village.tiles.some(
        (t) => t.tilesetPath === "/assets/maps/shivering_candle_forest.png",
      ),
    ).toBe(true);
    expect(village.overheadTiles.length).toBeGreaterThan(0);

    // Tier 2 cliff walls are solid while staircases connect Tier 1 and Tier 2 cleanly
    expect(getCollisionAtTile(village, 24, 17)).toBe(1);
    expect(getCollisionAtTile(village, 31, 17)).toBe(1);
    expect(getCollisionAtTile(village, 27, 17)).toBe(0);
    expect(getCollisionAtTile(village, 27, 16)).toBe(0);
    expect(getCollisionAtTile(village, 19, 17)).toBe(0);
    expect(getCollisionAtTile(village, 41, 19)).toBe(0);

    // Every walkable tile in shivering_candle is reachable from PlayerSpawn
    const reachable = findReachableTiles(village);
    const unreachableWalkable: string[] = [];
    for (let r = 0; r < village.rows; r += 1) {
      for (let c = 0; c < village.cols; c += 1) {
        if (getCollisionAtTile(village, c, r) === 0 && !reachable.has(`${c},${r}`)) {
          unreachableWalkable.push(`${c},${r}`);
        }
      }
    }
    expect(unreachableWalkable).toEqual([]);

    // Portals exist on West, East, and South edges
    expect(village.portals.some((p) => p.portalId === "to_west" && p.x === 0)).toBe(true);
    expect(
      village.portals.some(
        (p) => p.portalId === "to_east" && p.x === village.widthPx - 16,
      ),
    ).toBe(true);
    expect(
      village.portals.some(
        (p) => p.portalId === "to_south" && p.y === village.heightPx - 16,
      ),
    ).toBe(true);
  });

  it("renders east_late_night as an expansive Tiny Swords forest longer than ancient_temple with Luna's cat near center, delayed monster spawns, and an open Big Wrecker arena", () => {
    const world = parseLdtkWorld(loadWorldJsonFromPublic());
    const east = world.mapsById[MAP_IDS.EAST_LATE_NIGHT];
    const temple = world.mapsById[MAP_IDS.ANCIENT_TEMPLE];

    // Large long rectangle, several times longer than ancient_temple
    expect(east.widthPx).toBeGreaterThanOrEqual(temple.widthPx * 3);
    expect(east.heightPx).toBeGreaterThanOrEqual(600);
    expect(east.tiles.some((t) => t.tilesetPath === "/assets/maps/east_late_night_terrain.png")).toBe(true);
    expect(east.tiles.some((t) => t.tilesetPath === "/assets/maps/east_late_night_props.png")).toBe(true);
    expect(east.tiles.some((t) => t.tilesetPath === "/assets/maps/east_late_night_forest.png")).toBe(true);
    expect(east.overheadTiles.length).toBeGreaterThan(0);

    // Whispering Brook water tiles exist while both wooden bridges remain walkable
    expect(east.collisionGrid.includes(2)).toBe(true);
    expect(getCollisionAtTile(east, 115, 5)).toBe(2);
    expect(getCollisionAtTile(east, 115, 12)).toBe(0);
    expect(getCollisionAtTile(east, 115, 30)).toBe(0);

    // Luna's Cat sits near the horizontal center of the forest
    const lunaCat = east.questObjects.find((o) => o.objectCode === "luna-cat");
    expect(lunaCat).toBeDefined();
    if (!lunaCat) return;
    expect(Math.abs(lunaCat.x - east.widthPx / 2)).toBeLessThanOrEqual(200);

    // Players explore before encountering enemies (no monsters near spawn or West entry portal)
    const entryPortal = east.portals.find((p) => p.portalId === "to_village");
    expect(entryPortal).toBeDefined();
    if (!entryPortal) return;
    for (const zone of east.monsterZones) {
      const distFromSpawn = Math.hypot(zone.x - east.playerSpawn.x, zone.y - east.playerSpawn.y);
      const distFromLanding = Math.hypot(zone.x - entryPortal.landingX, zone.y - entryPortal.landingY);
      expect(distFromSpawn).toBeGreaterThanOrEqual(600);
      expect(distFromLanding).toBeGreaterThanOrEqual(600);
    }

    // Open Boss Arena at the far eastern end for The Big Wrecker
    const bigWreckerZone = east.monsterZones.find(
      (z) => z.monsterSlug === "the-big-wrecker" && z.isBoss,
    );
    expect(bigWreckerZone).toBeDefined();
    if (!bigWreckerZone) return;
    expect(bigWreckerZone.x).toBeGreaterThanOrEqual(east.widthPx * 0.85);
    expect(isRectWalkable(east, 252 * 16, 12 * 16, 32 * 16, 17 * 16)).toBe(true);

    // Every walkable tile in east_late_night is reachable from PlayerSpawn
    const reachable = findReachableTiles(east);
    const unreachableWalkable: string[] = [];
    for (let r = 0; r < east.rows; r += 1) {
      for (let c = 0; c < east.cols; c += 1) {
        if (getCollisionAtTile(east, c, r) === 0 && !reachable.has(`${c},${r}`)) {
          unreachableWalkable.push(`${c},${r}`);
        }
      }
    }
    expect(unreachableWalkable).toEqual([]);
  });

  it("renders south_late_night as a straight vertical Tiny Swords forest shorter than east_late_night, with delayed monsters and a full-width glowing river at the south end", () => {
    const world = parseLdtkWorld(loadWorldJsonFromPublic());
    const south = world.mapsById[MAP_IDS.SOUTH_LATE_NIGHT];
    const east = world.mapsById[MAP_IDS.EAST_LATE_NIGHT];

    // Straight vertical forest shorter than east_late_night's 4800px length
    expect(south.heightPx).toBeGreaterThan(south.widthPx * 2);
    expect(south.heightPx).toBeLessThan(east.widthPx);
    expect(south.tiles.some((t) => t.tilesetPath === "/assets/maps/south_late_night_terrain.png")).toBe(true);
    expect(south.tiles.some((t) => t.tilesetPath === "/assets/maps/south_late_night_props.png")).toBe(true);
    expect(south.tiles.some((t) => t.tilesetPath === "/assets/maps/south_late_night_forest.png")).toBe(true);
    expect(south.overheadTiles.length).toBeGreaterThan(0);

    // North portal returns to shivering_candle, and monsters spawn far south after exploring
    const entryPortal = south.portals.find((p) => p.portalId === "to_village");
    expect(entryPortal).toBeDefined();
    if (!entryPortal) return;
    expect(entryPortal.y).toBe(0);
    expect(south.monsterZones.length).toBeGreaterThanOrEqual(4);
    for (const zone of south.monsterZones) {
      const distFromSpawn = Math.hypot(zone.x - south.playerSpawn.x, zone.y - south.playerSpawn.y);
      const distFromLanding = Math.hypot(zone.x - entryPortal.landingX, zone.y - entryPortal.landingY);
      expect(distFromSpawn).toBeGreaterThanOrEqual(600);
      expect(distFromLanding).toBeGreaterThanOrEqual(600);
    }

    // Long horizontal river spans every column across the southern end of the map
    const riverStartRow = south.rows - 10;
    for (let r = riverStartRow; r < south.rows; r += 1) {
      for (let c = 0; c < south.cols; c += 1) {
        expect(getCollisionAtTile(south, c, r)).toBe(2);
      }
    }

    // Sacred spring interaction spans the walkable riverbank right above the river
    const sacredSpring = south.questObjects.find((o) => o.objectCode === "sacred-spring");
    expect(sacredSpring).toBeDefined();
    if (!sacredSpring) return;
    expect(sacredSpring.y).toBe((riverStartRow - 1) * south.gridSize);
    expect(sacredSpring.width).toBeGreaterThanOrEqual(300);

    // Every walkable tile in south_late_night is reachable from PlayerSpawn
    const reachable = findReachableTiles(south);
    const unreachableWalkable: string[] = [];
    for (let r = 0; r < south.rows; r += 1) {
      for (let c = 0; c < south.cols; c += 1) {
        if (getCollisionAtTile(south, c, r) === 0 && !reachable.has(`${c},${r}`)) {
          unreachableWalkable.push(`${c},${r}`);
        }
      }
    }
    expect(unreachableWalkable).toEqual([]);
  });

  it("renders west_late_night as an expansive Tiny Swords forest matching east_late_night, with delayed monster spawns, ruined watchpost, and a path into ancient_temple", () => {
    const world = parseLdtkWorld(loadWorldJsonFromPublic());
    const west = world.mapsById[MAP_IDS.WEST_LATE_NIGHT];
    const temple = world.mapsById[MAP_IDS.ANCIENT_TEMPLE];

    // Expansive horizontal forest matching east_late_night (> 3x ancient_temple)
    expect(west.widthPx).toBeGreaterThanOrEqual(temple.widthPx * 3);
    expect(west.heightPx).toBeGreaterThanOrEqual(600);
    expect(west.tiles.some((t) => t.tilesetPath === "/assets/maps/west_late_night_terrain.png")).toBe(true);
    expect(west.tiles.some((t) => t.tilesetPath === "/assets/maps/west_late_night_props.png")).toBe(true);
    expect(west.tiles.some((t) => t.tilesetPath === "/assets/maps/west_late_night_forest.png")).toBe(true);
    expect(west.overheadTiles.length).toBeGreaterThan(0);

    // Shadowbrook water tiles exist while both wooden bridges and Tier-2 staircases remain walkable
    expect(west.collisionGrid.includes(2)).toBe(true);
    expect(getCollisionAtTile(west, 179, 5)).toBe(2);
    expect(getCollisionAtTile(west, 179, 13)).toBe(0);
    expect(getCollisionAtTile(west, 179, 29)).toBe(0);
    expect(getCollisionAtTile(west, 18, 12)).toBe(1);
    expect(getCollisionAtTile(west, 13, 12)).toBe(0);
    expect(getCollisionAtTile(west, 27, 12)).toBe(0);

    // Smashed Western Watchpost (MQ3) sits near the middle, and Violet Eternal Torch sits at the Temple Gate
    const watchpost = west.questObjects.find((o) => o.objectCode === "guard-post-ruin");
    const gateTorch = west.eternalTorches.find((t) => t.torchId === "temple-gate-torch");
    expect(watchpost).toBeDefined();
    expect(gateTorch).toBeDefined();
    if (!watchpost || !gateTorch) return;
    expect(Math.abs(watchpost.x - west.widthPx / 2)).toBeLessThanOrEqual(200);
    expect(gateTorch.defaultColor).toBe("purple");
    expect(gateTorch.x).toBeLessThan(west.widthPx * 0.15);

    // East portal returns to shivering_candle, and West portal leads into ancient_temple
    const villagePortal = west.portals.find((p) => p.portalId === "to_village");
    const templePortal = west.portals.find((p) => p.portalId === "to_temple");
    expect(villagePortal).toBeDefined();
    expect(templePortal).toBeDefined();
    if (!villagePortal || !templePortal) return;
    expect(villagePortal.x).toBe(west.widthPx - 16);
    expect(templePortal.x).toBe(0);
    expect(templePortal.targetMap).toBe(MAP_IDS.ANCIENT_TEMPLE);

    // Players explore before encountering enemies (no monsters near East spawn/landing or Temple Forecourt landing)
    for (const zone of west.monsterZones) {
      const distFromSpawn = Math.hypot(zone.x - west.playerSpawn.x, zone.y - west.playerSpawn.y);
      const distFromVillageLanding = Math.hypot(
        zone.x - villagePortal.landingX,
        zone.y - villagePortal.landingY,
      );
      const distFromTempleLanding = Math.hypot(
        zone.x - templePortal.landingX,
        zone.y - templePortal.landingY,
      );
      expect(distFromSpawn).toBeGreaterThanOrEqual(600);
      expect(distFromVillageLanding).toBeGreaterThanOrEqual(600);
      expect(distFromTempleLanding).toBeGreaterThanOrEqual(600);
    }

    const goblinTotal = west.monsterZones
      .filter((z) => z.monsterSlug === "corrupted-goblin")
      .reduce((sum, z) => sum + z.count, 0);
    expect(goblinTotal).toBeGreaterThanOrEqual(12);

    // Every walkable tile in west_late_night is reachable from PlayerSpawn
    const reachable = findReachableTiles(west);
    const unreachableWalkable: string[] = [];
    for (let r = 0; r < west.rows; r += 1) {
      for (let c = 0; c < west.cols; c += 1) {
        if (getCollisionAtTile(west, c, r) === 0 && !reachable.has(`${c},${r}`)) {
          unreachableWalkable.push(`${c},${r}`);
        }
      }
    }
    expect(unreachableWalkable).toEqual([]);
  });

  it("doubles regular monster counts across all 4 combat maps while preserving existing packs and spreading new zones", () => {
    const world = parseLdtkWorld(loadWorldJsonFromPublic());

    const countRegular = (mapId: string) =>
      world.mapsById[mapId].monsterZones
        .filter((z) => !z.isBoss)
        .reduce((sum, z) => sum + z.count, 0);

    const countBosses = (mapId: string) =>
      world.mapsById[mapId].monsterZones
        .filter((z) => z.isBoss)
        .reduce((sum, z) => sum + z.count, 0);

    expect(world.mapsById[MAP_IDS.SHIVERING_CANDLE].monsterZones).toHaveLength(0);
    expect(countRegular(MAP_IDS.EAST_LATE_NIGHT)).toBe(80);
    expect(countBosses(MAP_IDS.EAST_LATE_NIGHT)).toBe(1);
    expect(countRegular(MAP_IDS.WEST_LATE_NIGHT)).toBe(84);
    expect(countBosses(MAP_IDS.WEST_LATE_NIGHT)).toBe(0);
    expect(countRegular(MAP_IDS.SOUTH_LATE_NIGHT)).toBe(60);
    expect(countBosses(MAP_IDS.SOUTH_LATE_NIGHT)).toBe(0);
    expect(countRegular(MAP_IDS.ANCIENT_TEMPLE)).toBe(92);
    expect(countBosses(MAP_IDS.ANCIENT_TEMPLE)).toBe(1);

    // Ensure new zones are distributed across distinct coordinates rather than stacked on a single tile
    for (const mapId of [
      MAP_IDS.EAST_LATE_NIGHT,
      MAP_IDS.WEST_LATE_NIGHT,
      MAP_IDS.SOUTH_LATE_NIGHT,
      MAP_IDS.ANCIENT_TEMPLE,
    ]) {
      const zones = world.mapsById[mapId].monsterZones;
      const uniqueCoords = new Set(zones.map((z) => `${z.x},${z.y}`));
      expect(uniqueCoords.size).toBe(zones.length);
      expect(zones.length).toBeGreaterThanOrEqual(30);
    }
  });
});
