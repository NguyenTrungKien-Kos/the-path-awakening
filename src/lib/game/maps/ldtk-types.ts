import type { SpriteKey } from "@/lib/game/assets/manifest";

export type LdtkLayerType = "IntGrid" | "Tiles" | "Entities" | "AutoLayer";

export interface LdtkFieldInstance {
  __identifier: string;
  __type: string;
  __value: string | number | boolean | null;
}

export interface LdtkEntityInstance {
  __identifier: string;
  __grid: [number, number];
  px: [number, number];
  width: number;
  height: number;
  fieldInstances: LdtkFieldInstance[];
}

export interface LdtkTileInstance {
  px: [number, number];
  src: [number, number];
  f: number;
  t: number;
}

export interface LdtkLayerInstance {
  __identifier: string;
  __type: LdtkLayerType;
  __cWid: number;
  __cHei: number;
  __gridSize: number;
  __tilesetDefUid: number | null;
  intGridCsv: number[];
  gridTiles: LdtkTileInstance[];
  entityInstances: LdtkEntityInstance[];
}

export interface LdtkLevel {
  identifier: string;
  uid: number;
  worldX: number;
  worldY: number;
  pxWid: number;
  pxHei: number;
  bgColor: string;
  layerInstances: LdtkLayerInstance[];
}

export interface LdtkTilesetCustomData {
  tileId: number;
  data: string;
}

export interface LdtkTilesetDefinition {
  uid: number;
  identifier: string;
  tileGridSize: number;
  relPath?: string | null;
  pxWid?: number;
  pxHei?: number;
  customData: LdtkTilesetCustomData[];
}

export interface LdtkWorldJson {
  __header__?: {
    fileType: string;
    app: string;
    schema: string;
  };
  jsonVersion: string;
  defaultGridSize: number;
  defs: {
    tilesets: LdtkTilesetDefinition[];
  };
  levels: LdtkLevel[];
}

export type CollisionCell = 0 | 1 | 2;

export interface ParsedTile {
  x: number;
  y: number;
  tileId: number;
  spriteKey?: SpriteKey;
  tilesetPath?: string;
  srcX?: number;
  srcY?: number;
  flip?: number;
}

export interface ParsedAmbientLight {
  kind: "candelabra" | "candle";
  x: number;
  y: number;
}

export interface ParsedPlayerSpawn {
  x: number;
  y: number;
}

export interface ParsedMapPortal {
  portalId: string;
  targetMap: string;
  targetPortalId: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  landingX: number;
  landingY: number;
}

export interface ParsedNpcSpawn {
  npcCode: string;
  displayName: string;
  spriteKey: SpriteKey;
  x: number;
  y: number;
}

export interface ParsedMonsterZone {
  monsterSlug: string;
  count: number;
  radiusPx: number;
  isBoss: boolean;
  x: number;
  y: number;
}

export interface ParsedQuestObject {
  objectCode: string;
  questCode: string;
  spriteKey: SpriteKey;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ParsedEternalTorch {
  torchId: string;
  purifiedByQuest: string;
  defaultColor: "purple" | "red";
  x: number;
  y: number;
}

export interface ParsedGameMap {
  id: string;
  uid: number;
  gridSize: number;
  cols: number;
  rows: number;
  widthPx: number;
  heightPx: number;
  bgColor: string;
  /** Row-major collision grid: 0 = walkable, 1 = solid wall, 2 = water */
  collisionGrid: CollisionCell[];
  tiles: ParsedTile[];
  overheadTiles: ParsedTile[];
  playerSpawn: ParsedPlayerSpawn;
  portals: ParsedMapPortal[];
  npcs: ParsedNpcSpawn[];
  monsterZones: ParsedMonsterZone[];
  questObjects: ParsedQuestObject[];
  eternalTorches: ParsedEternalTorch[];
  ambientLights: ParsedAmbientLight[];
}

export interface ParsedWorldMaps {
  jsonVersion: string;
  gridSize: number;
  mapsById: Readonly<Record<string, ParsedGameMap>>;
  mapIds: readonly string[];
}
