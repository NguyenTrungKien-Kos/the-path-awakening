export type SpriteCategory =
  | "player"
  | "skill"
  | "npc"
  | "monster"
  | "boss"
  | "item"
  | "tile"
  | "object";

export type SpriteKey =
  // Player 4 directions & sword swing frames (24x24)
  | "player-down"
  | "player-up"
  | "player-left"
  | "player-right"
  | "player-swing-down"
  | "player-swing-up"
  | "player-swing-left"
  | "player-swing-right"
  // 3 Pathway skills (16x16)
  | "skill-first-flame"
  | "skill-high-flow"
  | "skill-seed-grow"
  // 5 Village NPCs (24x24)
  | "npc-elder"
  | "npc-luna"
  | "npc-bloomer"
  | "npc-gareth"
  | "npc-orin"
  // 5 Regular Monsters (24x24) & 2 Bosses (48x48)
  | "monster-spider"
  | "monster-snake"
  | "monster-green-slime"
  | "monster-corrupted-goblin"
  | "monster-goblin-stalker"
  | "boss-the-big-wrecker"
  | "boss-warlordz"
  // 16 Item icons matching seed-catalog iconKey (16x16)
  | "item-rusty-sword"
  | "item-iron-longsword"
  | "item-knights-blade"
  | "item-pathway-blade"
  | "item-traveler-tunic"
  | "item-leather-armor"
  | "item-guardian-plate"
  | "item-hp-potion"
  | "item-mana-potion"
  | "item-plague-antidote"
  | "item-forest-herb"
  | "item-phantomite-crystal"
  | "item-iron-wood"
  | "item-empty-flask"
  | "item-sacred-water-flask"
  | "item-blank-crystal"
  // World Tileset (16x16)
  | "tile-village-ground"
  | "tile-village-cobble"
  | "tile-village-wall"
  | "tile-village-house"
  | "tile-forest-ground"
  | "tile-forest-tree"
  | "tile-water-stream"
  | "tile-temple-floor"
  | "tile-temple-wall"
  // Interactive World Objects & Pickups
  | "object-luna-cat"
  | "object-torch-red"
  | "object-torch-purple"
  | "object-sacred-spring"
  | "object-herb-node"
  | "object-ironwood-node"
  | "object-guard-post-ruin"
  | "object-portal"
  | "object-coin";

export interface SpriteManifestEntry {
  key: SpriteKey;
  category: SpriteCategory;
  label: string;
  width: 16 | 24 | 48;
  height: 16 | 24 | 48;
  externalPath: `/assets/sprites/${string}.png`;
  /** Flip to true after dropping a matching PNG into public/assets/sprites/ */
  externalOverride: boolean;
}

export interface PixelSpriteMatrix {
  width: 16 | 24 | 48;
  height: 16 | 24 | 48;
  palette: Readonly<Record<string, string>>;
  /** Each string must have length === width; rows.length === height. '.' is transparent. */
  rows: readonly string[];
}

function defineEntry(
  key: SpriteKey,
  category: SpriteCategory,
  label: string,
  size: 16 | 24 | 48,
  externalOverride = false,
): SpriteManifestEntry {
  return {
    key,
    category,
    label,
    width: size,
    height: size,
    externalPath: `/assets/sprites/${key}.png`,
    externalOverride,
  };
}

/**
 * Central asset registry for swappable pixel art.
 * To replace any temporary procedural sprite with custom art, save the PNG at
 * `public/assets/sprites/<key>.png` and change `externalOverride` to `true`.
 */
export const ASSET_MANIFEST: Readonly<Record<SpriteKey, SpriteManifestEntry>> = {
  // Player (24x24)
  "player-down": defineEntry("player-down", "player", "Player (Down)", 24),
  "player-up": defineEntry("player-up", "player", "Player (Up)", 24),
  "player-left": defineEntry("player-left", "player", "Player (Left)", 24),
  "player-right": defineEntry("player-right", "player", "Player (Right)", 24),
  "player-swing-down": defineEntry("player-swing-down", "player", "Sword Swing (Down)", 24),
  "player-swing-up": defineEntry("player-swing-up", "player", "Sword Swing (Up)", 24),
  "player-swing-left": defineEntry("player-swing-left", "player", "Sword Swing (Left)", 24),
  "player-swing-right": defineEntry("player-swing-right", "player", "Sword Swing (Right)", 24),

  // 3 Pathway Skills (16x16)
  "skill-first-flame": defineEntry("skill-first-flame", "skill", "First Flame (Flamus)", 16),
  "skill-high-flow": defineEntry("skill-high-flow", "skill", "High Flow (Aquamus)", 16),
  "skill-seed-grow": defineEntry("skill-seed-grow", "skill", "Seed Grow (Bloomus)", 16),

  // 5 NPCs (24x24 fallback matrix; 32x32 external rogue sprites)
  "npc-elder": defineEntry("npc-elder", "npc", "Village Elder", 24, true),
  "npc-luna": defineEntry("npc-luna", "npc", "Luna", 24, true),
  "npc-bloomer": defineEntry("npc-bloomer", "npc", "Healer Bloomer", 24, true),
  "npc-gareth": defineEntry("npc-gareth", "npc", "Guard Gareth", 24, true),
  "npc-orin": defineEntry("npc-orin", "npc", "Blacksmith Orin", 24, true),

  // 5 Monsters (24x24) & 2 Bosses (48x48)
  "monster-spider": defineEntry("monster-spider", "monster", "Spider", 24, true),
  "monster-snake": defineEntry("monster-snake", "monster", "Snake", 24, true),
  "monster-green-slime": defineEntry("monster-green-slime", "monster", "Green Slime", 24, true),
  "monster-corrupted-goblin": defineEntry(
    "monster-corrupted-goblin",
    "monster",
    "Corrupted Goblin",
    24,
    true,
  ),
  "monster-goblin-stalker": defineEntry(
    "monster-goblin-stalker",
    "monster",
    "Goblin Stalker",
    24,
    true,
  ),
  "boss-the-big-wrecker": defineEntry("boss-the-big-wrecker", "boss", "The Big Wrecker", 48),
  "boss-warlordz": defineEntry("boss-warlordz", "boss", "Warlordz Lv.20", 48, true),

  // 16 Item Icons (16x16)
  "item-rusty-sword": defineEntry("item-rusty-sword", "item", "Rusty Sword", 16),
  "item-iron-longsword": defineEntry("item-iron-longsword", "item", "Iron Longsword", 16),
  "item-knights-blade": defineEntry("item-knights-blade", "item", "Knight's Blade", 16),
  "item-pathway-blade": defineEntry("item-pathway-blade", "item", "Pathway Blade", 16),
  "item-traveler-tunic": defineEntry("item-traveler-tunic", "item", "Traveler's Tunic", 16),
  "item-leather-armor": defineEntry("item-leather-armor", "item", "Nightwood Leather Armor", 16),
  "item-guardian-plate": defineEntry("item-guardian-plate", "item", "Guardian Plate", 16),
  "item-hp-potion": defineEntry("item-hp-potion", "item", "HP Potion", 16),
  "item-mana-potion": defineEntry("item-mana-potion", "item", "Mana Potion", 16),
  "item-plague-antidote": defineEntry("item-plague-antidote", "item", "Plague Antidote", 16),
  "item-forest-herb": defineEntry("item-forest-herb", "item", "Nightwood Herb", 16),
  "item-phantomite-crystal": defineEntry("item-phantomite-crystal", "item", "Phantomite Crystal", 16),
  "item-iron-wood": defineEntry("item-iron-wood", "item", "Ironwood", 16),
  "item-empty-flask": defineEntry("item-empty-flask", "item", "Empty Glass Flask", 16),
  "item-sacred-water-flask": defineEntry("item-sacred-water-flask", "item", "Sacred Spring Flask", 16),
  "item-blank-crystal": defineEntry("item-blank-crystal", "item", "Purified Crystal", 16),

  // World Tileset (16x16)
  "tile-village-ground": defineEntry("tile-village-ground", "tile", "Shivering Candle Earth", 16),
  "tile-village-cobble": defineEntry("tile-village-cobble", "tile", "Village Cobblestone", 16),
  "tile-village-wall": defineEntry("tile-village-wall", "tile", "Village Palisade", 16),
  "tile-village-house": defineEntry("tile-village-house", "tile", "Village Roof", 16),
  "tile-forest-ground": defineEntry("tile-forest-ground", "tile", "Nightwood Grass", 16),
  "tile-forest-tree": defineEntry("tile-forest-tree", "tile", "Late-Night Tree", 16),
  "tile-water-stream": defineEntry("tile-water-stream", "tile", "Sacred Spring Water", 16),
  "tile-temple-floor": defineEntry("tile-temple-floor", "tile", "Ancient Temple Stone", 16),
  "tile-temple-wall": defineEntry("tile-temple-wall", "tile", "Ancient Temple Wall", 16),

  // Interactive Objects & Pickups
  "object-luna-cat": defineEntry("object-luna-cat", "object", "Luna's Cat", 16),
  "object-torch-red": defineEntry("object-torch-red", "object", "Crimson Torch (Flamus)", 16),
  "object-torch-purple": defineEntry("object-torch-purple", "object", "Violet Torch (Phantomite)", 16),
  "object-sacred-spring": defineEntry("object-sacred-spring", "object", "Sacred Aquamus Spring", 24),
  "object-herb-node": defineEntry("object-herb-node", "object", "Herb Bush", 16),
  "object-ironwood-node": defineEntry("object-ironwood-node", "object", "Ironwood Log", 16),
  "object-guard-post-ruin": defineEntry("object-guard-post-ruin", "object", "Ruined Watchpost", 24),
  "object-portal": defineEntry("object-portal", "object", "Area Portal", 16),
  "object-coin": defineEntry("object-coin", "object", "Gold Coin", 16),
};

export const SPRITE_KEYS = Object.keys(ASSET_MANIFEST) as SpriteKey[];

export function isValidSpriteKey(key: string): key is SpriteKey {
  return Object.prototype.hasOwnProperty.call(ASSET_MANIFEST, key);
}
