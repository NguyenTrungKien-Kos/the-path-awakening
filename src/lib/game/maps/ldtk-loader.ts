import { z } from "zod";
import { isValidSpriteKey, type SpriteKey } from "@/lib/game/assets/manifest";
import type {
  CollisionCell,
  LdtkEntityInstance,
  LdtkFieldInstance,
  LdtkLayerInstance,
  LdtkLevel,
  LdtkWorldJson,
  ParsedEternalTorch,
  ParsedGameMap,
  ParsedMapPortal,
  ParsedMonsterZone,
  ParsedNpcSpawn,
  ParsedPlayerSpawn,
  ParsedQuestObject,
  ParsedTile,
  ParsedWorldMaps,
} from "@/lib/game/maps/ldtk-types";
import { MAP_IDS } from "@/lib/game/seed-catalog";

const ldtkFieldSchema = z.object({
  __identifier: z.string(),
  __type: z.string(),
  __value: z.union([z.string(), z.number(), z.boolean(), z.null()]),
});

const ldtkEntitySchema = z.object({
  __identifier: z.string(),
  __grid: z.tuple([z.number(), z.number()]),
  px: z.tuple([z.number(), z.number()]),
  width: z.number().positive(),
  height: z.number().positive(),
  fieldInstances: z.array(ldtkFieldSchema),
});

const ldtkTileSchema = z.object({
  px: z.tuple([z.number(), z.number()]),
  src: z.tuple([z.number(), z.number()]),
  f: z.number(),
  t: z.number(),
});

const ldtkLayerSchema = z.object({
  __identifier: z.string(),
  __type: z.enum(["IntGrid", "Tiles", "Entities", "AutoLayer"]),
  __cWid: z.number().int().positive(),
  __cHei: z.number().int().positive(),
  __gridSize: z.number().int().positive(),
  __tilesetDefUid: z.number().nullable(),
  intGridCsv: z.array(z.number().int()),
  gridTiles: z.array(ldtkTileSchema),
  entityInstances: z.array(ldtkEntitySchema),
});

const ldtkLevelSchema = z.object({
  identifier: z.string().min(1),
  uid: z.number().int(),
  worldX: z.number(),
  worldY: z.number(),
  pxWid: z.number().int().positive(),
  pxHei: z.number().int().positive(),
  bgColor: z.string(),
  layerInstances: z.array(ldtkLayerSchema),
});

const ldtkWorldSchema = z.object({
  __header__: z
    .object({
      fileType: z.string(),
      app: z.string(),
      schema: z.string(),
    })
    .optional(),
  jsonVersion: z.string().min(1),
  defaultGridSize: z.number().int().positive(),
  defs: z.object({
    tilesets: z.array(
      z.object({
        uid: z.number().int(),
        identifier: z.string(),
        tileGridSize: z.number().int().positive(),
        customData: z.array(
          z.object({
            tileId: z.number().int(),
            data: z.string(),
          }),
        ),
      }),
    ),
  }),
  levels: z.array(ldtkLevelSchema).min(1),
});

function buildFieldMap(
  fields: readonly LdtkFieldInstance[],
): Map<string, string | number | boolean | null> {
  const map = new Map<string, string | number | boolean | null>();
  for (const field of fields) {
    map.set(field.__identifier, field.__value);
  }
  return map;
}

function getStringField(
  fields: Map<string, string | number | boolean | null>,
  key: string,
  fallback = "",
): string {
  const val = fields.get(key);
  return typeof val === "string" ? val : fallback;
}

function getNumberField(
  fields: Map<string, string | number | boolean | null>,
  key: string,
  fallback = 0,
): number {
  const val = fields.get(key);
  return typeof val === "number" ? val : fallback;
}

function getBooleanField(
  fields: Map<string, string | number | boolean | null>,
  key: string,
  fallback = false,
): boolean {
  const val = fields.get(key);
  return typeof val === "boolean" ? val : fallback;
}

function buildTilesetSpriteLookup(
  world: LdtkWorldJson,
): Map<number, SpriteKey> {
  const lookup = new Map<number, SpriteKey>();
  for (const tileset of world.defs.tilesets) {
    for (const entry of tileset.customData) {
      if (isValidSpriteKey(entry.data)) {
        lookup.set(entry.tileId, entry.data);
      }
    }
  }
  return lookup;
}

function toCollisionCell(raw: number): CollisionCell {
  if (raw === 1) return 1;
  if (raw === 2) return 2;
  return 0;
}

function parseEntity(
  entity: LdtkEntityInstance,
  buckets: {
    playerSpawns: ParsedPlayerSpawn[];
    portals: ParsedMapPortal[];
    npcs: ParsedNpcSpawn[];
    monsterZones: ParsedMonsterZone[];
    questObjects: ParsedQuestObject[];
    eternalTorches: ParsedEternalTorch[];
  },
): void {
  const fields = buildFieldMap(entity.fieldInstances);
  const [x, y] = entity.px;

  switch (entity.__identifier) {
    case "PlayerSpawn": {
      buckets.playerSpawns.push({ x, y });
      break;
    }
    case "MapPortal": {
      buckets.portals.push({
        portalId: getStringField(fields, "portalId"),
        targetMap: getStringField(fields, "targetMap"),
        targetPortalId: getStringField(fields, "targetPortalId"),
        label: getStringField(fields, "label"),
        x,
        y,
        width: entity.width,
        height: entity.height,
        landingX: getNumberField(fields, "landingX", x),
        landingY: getNumberField(fields, "landingY", y),
      });
      break;
    }
    case "NpcSpawn": {
      const rawSprite = getStringField(fields, "spriteKey", "npc-elder");
      const spriteKey: SpriteKey = isValidSpriteKey(rawSprite)
        ? rawSprite
        : "npc-elder";
      buckets.npcs.push({
        npcCode: getStringField(fields, "npcCode"),
        displayName: getStringField(fields, "displayName"),
        spriteKey,
        x,
        y,
      });
      break;
    }
    case "MonsterZone": {
      buckets.monsterZones.push({
        monsterSlug: getStringField(fields, "monsterSlug"),
        count: getNumberField(fields, "count", 1),
        radiusPx: getNumberField(fields, "radiusPx", 48),
        isBoss: getBooleanField(fields, "isBoss", false),
        x,
        y,
      });
      break;
    }
    case "QuestObject": {
      const rawSprite = getStringField(fields, "spriteKey", "object-herb-node");
      const spriteKey: SpriteKey = isValidSpriteKey(rawSprite)
        ? rawSprite
        : "object-herb-node";
      buckets.questObjects.push({
        objectCode: getStringField(fields, "objectCode"),
        questCode: getStringField(fields, "questCode"),
        spriteKey,
        label: getStringField(fields, "label"),
        x,
        y,
        width: entity.width,
        height: entity.height,
      });
      break;
    }
    case "EternalTorch": {
      const rawColor = getStringField(fields, "defaultColor", "purple");
      buckets.eternalTorches.push({
        torchId: getStringField(fields, "torchId"),
        purifiedByQuest: getStringField(fields, "purifiedByQuest", "MQ7"),
        defaultColor: rawColor === "red" ? "red" : "purple",
        x,
        y,
      });
      break;
    }
    default:
      break;
  }
}

function parseLevel(
  level: LdtkLevel,
  defaultGridSize: number,
  tileLookup: Map<number, SpriteKey>,
): ParsedGameMap {
  const intGridLayer: LdtkLayerInstance | undefined = level.layerInstances.find(
    (layer) => layer.__type === "IntGrid",
  );
  const tilesLayer: LdtkLayerInstance | undefined = level.layerInstances.find(
    (layer) => layer.__type === "Tiles",
  );
  const entitiesLayer: LdtkLayerInstance | undefined = level.layerInstances.find(
    (layer) => layer.__type === "Entities",
  );

  const gridSize =
    intGridLayer?.__gridSize ?? tilesLayer?.__gridSize ?? defaultGridSize;
  const cols =
    intGridLayer?.__cWid ?? Math.max(1, Math.floor(level.pxWid / gridSize));
  const rows =
    intGridLayer?.__cHei ?? Math.max(1, Math.floor(level.pxHei / gridSize));

  const totalCells = cols * rows;
  const collisionGrid: CollisionCell[] = new Array<CollisionCell>(totalCells).fill(0);
  if (intGridLayer) {
    for (let i = 0; i < totalCells && i < intGridLayer.intGridCsv.length; i += 1) {
      collisionGrid[i] = toCollisionCell(intGridLayer.intGridCsv[i] ?? 0);
    }
  }

  const tiles: ParsedTile[] = [];
  if (tilesLayer) {
    for (const tile of tilesLayer.gridTiles) {
      const spriteKey = tileLookup.get(tile.t);
      if (!spriteKey) continue;
      tiles.push({
        x: tile.px[0],
        y: tile.px[1],
        tileId: tile.t,
        spriteKey,
      });
    }
  }

  const buckets = {
    playerSpawns: [] as ParsedPlayerSpawn[],
    portals: [] as ParsedMapPortal[],
    npcs: [] as ParsedNpcSpawn[],
    monsterZones: [] as ParsedMonsterZone[],
    questObjects: [] as ParsedQuestObject[],
    eternalTorches: [] as ParsedEternalTorch[],
  };

  if (entitiesLayer) {
    for (const entity of entitiesLayer.entityInstances) {
      parseEntity(entity, buckets);
    }
  }

  const fallbackSpawn: ParsedPlayerSpawn = {
    x: Math.floor(level.pxWid / 2),
    y: Math.floor(level.pxHei / 2),
  };

  return {
    id: level.identifier,
    uid: level.uid,
    gridSize,
    cols,
    rows,
    widthPx: level.pxWid,
    heightPx: level.pxHei,
    bgColor: level.bgColor,
    collisionGrid,
    tiles,
    playerSpawn: buckets.playerSpawns[0] ?? fallbackSpawn,
    portals: buckets.portals,
    npcs: buckets.npcs,
    monsterZones: buckets.monsterZones,
    questObjects: buckets.questObjects,
    eternalTorches: buckets.eternalTorches,
  };
}

/**
 * Parses and validates raw LDtk JSON into strongly typed runtime map structures.
 */
export function parseLdtkWorld(rawJson: unknown): ParsedWorldMaps {
  const parsed = ldtkWorldSchema.safeParse(rawJson);
  if (!parsed.success) {
    const flat = z.flattenError(parsed.error);
    throw new Error(
      `Invalid LDtk world JSON: ${JSON.stringify(flat.fieldErrors)}`,
    );
  }

  const world = parsed.data as LdtkWorldJson;
  const tileLookup = buildTilesetSpriteLookup(world);
  const mapsById: Record<string, ParsedGameMap> = {};
  const mapIds: string[] = [];

  for (const level of world.levels) {
    const parsedMap = parseLevel(level, world.defaultGridSize, tileLookup);
    mapsById[parsedMap.id] = parsedMap;
    mapIds.push(parsedMap.id);
  }

  return {
    jsonVersion: world.jsonVersion,
    gridSize: world.defaultGridSize,
    mapsById,
    mapIds,
  };
}

/**
 * Fetches and parses the world LDtk JSON from the public static path in the browser.
 */
export async function fetchWorldMaps(
  url = "/assets/maps/world.ldtk.json",
): Promise<ParsedWorldMaps> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Không thể tải bản đồ LDtk (${response.status}): ${url}`);
  }
  const json: unknown = await response.json();
  return parseLdtkWorld(json);
}

/**
 * Reads the collision cell at grid coordinates (col, row). Out-of-bounds is solid (1).
 */
export function getCollisionAtTile(
  map: ParsedGameMap,
  col: number,
  row: number,
): CollisionCell {
  if (col < 0 || row < 0 || col >= map.cols || row >= map.rows) {
    return 1;
  }
  return map.collisionGrid[row * map.cols + col] ?? 1;
}

/**
 * Checks whether an axis-aligned bounding box in pixel coordinates is completely walkable (cell === 0).
 */
export function isRectWalkable(
  map: ParsedGameMap,
  x: number,
  y: number,
  width: number,
  height: number,
): boolean {
  const minCol = Math.floor(x / map.gridSize);
  const maxCol = Math.floor((x + Math.max(1, width) - 0.01) / map.gridSize);
  const minRow = Math.floor(y / map.gridSize);
  const maxRow = Math.floor((y + Math.max(1, height) - 0.01) / map.gridSize);

  for (let row = minRow; row <= maxRow; row += 1) {
    for (let col = minCol; col <= maxCol; col += 1) {
      if (getCollisionAtTile(map, col, row) !== 0) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Moves an axis-aligned bounding box by `(dx, dy)`, resolving X and Y axes
 * independently for smooth wall sliding against solid/water tiles.
 */
export function moveRectWithWallSlide(
  map: ParsedGameMap,
  x: number,
  y: number,
  width: number,
  height: number,
  dx: number,
  dy: number,
): { x: number; y: number } {
  let nextX = x;
  let nextY = y;

  if (dx !== 0) {
    if (isRectWalkable(map, nextX + dx, nextY, width, height)) {
      nextX += dx;
    } else {
      const step = Math.sign(dx);
      const maxSteps = Math.ceil(Math.abs(dx));
      for (let i = 0; i < maxSteps; i += 1) {
        if (isRectWalkable(map, nextX + step, nextY, width, height)) {
          nextX += step;
        } else {
          break;
        }
      }
    }
  }

  if (dy !== 0) {
    if (isRectWalkable(map, nextX, nextY + dy, width, height)) {
      nextY += dy;
    } else {
      const step = Math.sign(dy);
      const maxSteps = Math.ceil(Math.abs(dy));
      for (let i = 0; i < maxSteps; i += 1) {
        if (isRectWalkable(map, nextX, nextY + step, width, height)) {
          nextY += step;
        } else {
          break;
        }
      }
    }
  }

  return { x: nextX, y: nextY };
}

function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

/**
 * Finds the first MapPortal overlapping the given entity bounding box.
 */
export function findPortalAtRect(
  map: ParsedGameMap,
  x: number,
  y: number,
  width: number,
  height: number,
): ParsedMapPortal | null {
  for (const portal of map.portals) {
    if (
      rectsOverlap(
        x,
        y,
        width,
        height,
        portal.x,
        portal.y,
        portal.width,
        portal.height,
      )
    ) {
      return portal;
    }
  }
  return null;
}

/**
 * Resolves the target map and landing coordinates when stepping through a portal.
 */
export function resolvePortalDestination(
  world: ParsedWorldMaps,
  portal: ParsedMapPortal,
): { targetMap: ParsedGameMap; x: number; y: number } | null {
  const targetMap = world.mapsById[portal.targetMap];
  if (!targetMap) return null;

  const targetPortal = targetMap.portals.find(
    (candidate) => candidate.portalId === portal.targetPortalId,
  );
  if (!targetPortal) return null;

  return {
    targetMap,
    x: targetPortal.landingX,
    y: targetPortal.landingY,
  };
}

/**
 * Validates all 5 required areas, reciprocal portals, and non-blocked entity placements.
 * Returns an empty array when the world map is completely consistent.
 */
export function validateWorldIntegrity(world: ParsedWorldMaps): string[] {
  const errors: string[] = [];

  for (const requiredId of Object.values(MAP_IDS)) {
    if (!world.mapsById[requiredId]) {
      errors.push(`Missing required area: ${requiredId}`);
    }
  }

  for (const mapId of world.mapIds) {
    const map = world.mapsById[mapId];
    const probeSize = map.gridSize - 2;

    if (!isRectWalkable(map, map.playerSpawn.x, map.playerSpawn.y, probeSize, probeSize)) {
      errors.push(`${mapId}: PlayerSpawn at (${map.playerSpawn.x}, ${map.playerSpawn.y}) is blocked`);
    }

    for (const portal of map.portals) {
      if (!isRectWalkable(map, portal.x, portal.y, portal.width, portal.height)) {
        errors.push(`${mapId}: Portal ${portal.portalId} overlaps solid tile`);
      }
      if (!isRectWalkable(map, portal.landingX, portal.landingY, probeSize, probeSize)) {
        errors.push(`${mapId}: Portal ${portal.portalId} landing (${portal.landingX}, ${portal.landingY}) is blocked`);
      }

      const targetMap = world.mapsById[portal.targetMap];
      if (!targetMap) {
        errors.push(`${mapId}: Portal ${portal.portalId} targets missing map ${portal.targetMap}`);
        continue;
      }

      const reciprocal = targetMap.portals.find(
        (candidate) => candidate.portalId === portal.targetPortalId,
      );
      if (!reciprocal) {
        errors.push(
          `${mapId}: Portal ${portal.portalId} missing reciprocal portal ${portal.targetPortalId} in ${portal.targetMap}`,
        );
      } else if (
        reciprocal.targetMap !== mapId ||
        reciprocal.targetPortalId !== portal.portalId
      ) {
        errors.push(
          `${mapId}: Portal ${portal.portalId} <-> ${portal.targetMap}.${reciprocal.portalId} mismatch`,
        );
      }
    }

    for (const npc of map.npcs) {
      if (!isRectWalkable(map, npc.x, npc.y, probeSize, probeSize)) {
        errors.push(`${mapId}: NPC ${npc.npcCode} is blocked at (${npc.x}, ${npc.y})`);
      }
    }

    for (const obj of map.questObjects) {
      if (!isRectWalkable(map, obj.x, obj.y, probeSize, probeSize)) {
        errors.push(`${mapId}: QuestObject ${obj.objectCode} is blocked at (${obj.x}, ${obj.y})`);
      }
    }
  }

  return errors;
}
