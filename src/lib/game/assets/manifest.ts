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
  | "monster-shadow-wolf"
  | "monster-moss-boar"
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
  "player-down": defineEntry("player-down", "player", "Nhân vật (Xuống)", 24),
  "player-up": defineEntry("player-up", "player", "Nhân vật (Lên)", 24),
  "player-left": defineEntry("player-left", "player", "Nhân vật (Trái)", 24),
  "player-right": defineEntry("player-right", "player", "Nhân vật (Phải)", 24),
  "player-swing-down": defineEntry("player-swing-down", "player", "Vung kiếm (Xuống)", 24),
  "player-swing-up": defineEntry("player-swing-up", "player", "Vung kiếm (Lên)", 24),
  "player-swing-left": defineEntry("player-swing-left", "player", "Vung kiếm (Trái)", 24),
  "player-swing-right": defineEntry("player-swing-right", "player", "Vung kiếm (Phải)", 24),

  // 3 Pathway Skills (16x16)
  "skill-first-flame": defineEntry("skill-first-flame", "skill", "First Flame (Flamus)", 16),
  "skill-high-flow": defineEntry("skill-high-flow", "skill", "High Flow (Aquamus)", 16),
  "skill-seed-grow": defineEntry("skill-seed-grow", "skill", "Seed Grow (Bloomus)", 16),

  // 5 NPCs (24x24)
  "npc-elder": defineEntry("npc-elder", "npc", "Già Làng", 24),
  "npc-luna": defineEntry("npc-luna", "npc", "Luna", 24),
  "npc-bloomer": defineEntry("npc-bloomer", "npc", "Thầy thuốc Bloomer", 24),
  "npc-gareth": defineEntry("npc-gareth", "npc", "Lính gác Gareth", 24),
  "npc-orin": defineEntry("npc-orin", "npc", "Thợ rèn Orin", 24),

  // 5 Monsters (24x24) & 2 Bosses (48x48)
  "monster-shadow-wolf": defineEntry("monster-shadow-wolf", "monster", "Sói Bóng Đêm", 24),
  "monster-moss-boar": defineEntry("monster-moss-boar", "monster", "Lợn Rừng Rêu", 24),
  "monster-green-slime": defineEntry("monster-green-slime", "monster", "Slime Lục Nhầy", 24),
  "monster-corrupted-goblin": defineEntry("monster-corrupted-goblin", "monster", "Goblin Tha Hóa", 24),
  "monster-goblin-stalker": defineEntry("monster-goblin-stalker", "monster", "Goblin Rình Rập", 24),
  "boss-the-big-wrecker": defineEntry("boss-the-big-wrecker", "boss", "The Big Wrecker", 48),
  "boss-warlordz": defineEntry("boss-warlordz", "boss", "Warlordz Lv.20", 48),

  // 16 Item Icons (16x16)
  "item-rusty-sword": defineEntry("item-rusty-sword", "item", "Kiếm Rỉ Sét", 16),
  "item-iron-longsword": defineEntry("item-iron-longsword", "item", "Trường Kiếm Sắt", 16),
  "item-knights-blade": defineEntry("item-knights-blade", "item", "Kiếm Hiệp Sĩ", 16),
  "item-pathway-blade": defineEntry("item-pathway-blade", "item", "Thánh Kiếm Pathway", 16),
  "item-traveler-tunic": defineEntry("item-traveler-tunic", "item", "Áo Choàng Lữ Khách", 16),
  "item-leather-armor": defineEntry("item-leather-armor", "item", "Giáp Da Rừng Đêm", 16),
  "item-guardian-plate": defineEntry("item-guardian-plate", "item", "Chiến Giáp Hộ Vệ", 16),
  "item-hp-potion": defineEntry("item-hp-potion", "item", "Thuốc Hồi Máu", 16),
  "item-mana-potion": defineEntry("item-mana-potion", "item", "Thuốc Hồi Mana", 16),
  "item-plague-antidote": defineEntry("item-plague-antidote", "item", "Thuốc Giải Độc Dịch", 16),
  "item-forest-herb": defineEntry("item-forest-herb", "item", "Thảo Dược Rừng Đêm", 16),
  "item-phantomite-crystal": defineEntry("item-phantomite-crystal", "item", "Tinh Thể Phantomite", 16),
  "item-iron-wood": defineEntry("item-iron-wood", "item", "Gỗ Thiết Mộc", 16),
  "item-empty-flask": defineEntry("item-empty-flask", "item", "Bình Thủy Tinh Rỗng", 16),
  "item-sacred-water-flask": defineEntry("item-sacred-water-flask", "item", "Bình Nước Suối Thiêng", 16),
  "item-blank-crystal": defineEntry("item-blank-crystal", "item", "Tinh Thể Thanh Tẩy", 16),

  // World Tileset (16x16)
  "tile-village-ground": defineEntry("tile-village-ground", "tile", "Đất Làng Shivering Candle", 16),
  "tile-village-cobble": defineEntry("tile-village-cobble", "tile", "Đá Lát Quảng Trường", 16),
  "tile-village-wall": defineEntry("tile-village-wall", "tile", "Hàng Rào Làng", 16),
  "tile-village-house": defineEntry("tile-village-house", "tile", "Mái Nhà Làng", 16),
  "tile-forest-ground": defineEntry("tile-forest-ground", "tile", "Thảm Cỏ Rừng Đêm", 16),
  "tile-forest-tree": defineEntry("tile-forest-tree", "tile", "Cây Rừng Late-Night", 16),
  "tile-water-stream": defineEntry("tile-water-stream", "tile", "Nước Suối Thiêng", 16),
  "tile-temple-floor": defineEntry("tile-temple-floor", "tile", "Sàn Đá Đền Cổ", 16),
  "tile-temple-wall": defineEntry("tile-temple-wall", "tile", "Tường Đá Đền Cổ", 16),

  // Interactive Objects & Pickups
  "object-luna-cat": defineEntry("object-luna-cat", "object", "Bé Mèo Của Luna", 16),
  "object-torch-red": defineEntry("object-torch-red", "object", "Ngọn Đuốc Đỏ (Flamus)", 16),
  "object-torch-purple": defineEntry("object-torch-purple", "object", "Ngọn Đuốc Tím (Phantomite)", 16),
  "object-sacred-spring": defineEntry("object-sacred-spring", "object", "Suối Thiêng Aquamus", 24),
  "object-herb-node": defineEntry("object-herb-node", "object", "Bụi Thảo Dược", 16),
  "object-ironwood-node": defineEntry("object-ironwood-node", "object", "Gỗ Thiết Mộc", 16),
  "object-guard-post-ruin": defineEntry("object-guard-post-ruin", "object", "Trạm Gác Bị Phá", 24),
  "object-portal": defineEntry("object-portal", "object", "Cổng Chuyển Khu Vực", 16),
  "object-coin": defineEntry("object-coin", "object", "Đồng Coin Vàng", 16),
};

export const SPRITE_KEYS = Object.keys(ASSET_MANIFEST) as SpriteKey[];

export function isValidSpriteKey(key: string): key is SpriteKey {
  return Object.prototype.hasOwnProperty.call(ASSET_MANIFEST, key);
}
