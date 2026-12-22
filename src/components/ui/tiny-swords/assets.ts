export type GamePanelVariant =
  | "banner"
  | "regular-paper"
  | "special-paper"
  | "wood-table";

export type GameSlotVariant = "banner" | "wood-table";

export type GameButtonVariant = "blue" | "red";
export type GameSmallSquareColor = "blue" | "red" | "green";
export type GameButtonSize = "big" | "small" | "tiny";
export type GameButtonShape = "square" | "round";

export type GameRibbonColor = "blue" | "red" | "yellow" | "purple" | "black";
export type GameRibbonSize = "big" | "small" | "tag";

export type GameBarColor = "red" | "blue" | "purple" | "green";
export type GameBarSize = "big" | "small";

export interface NineSliceAssetSpec {
  readonly src: string;
  readonly width: number;
  readonly height: number;
  readonly slice: {
    readonly top: number;
    readonly right: number;
    readonly bottom: number;
    readonly left: number;
  };
}

export interface ThreeSliceAssetSpec {
  readonly src: string;
  readonly width: number;
  readonly height: number;
  readonly slice: {
    readonly left: number;
    readonly right: number;
  };
}

const ASSET_BASE = "/assets/ui/tiny-swords";

export const TINY_SWORDS_PANELS: Readonly<
  Record<GamePanelVariant, NineSliceAssetSpec>
> = {
  banner: {
    src: `${ASSET_BASE}/panels/banner.png`,
    width: 248,
    height: 243,
    slice: { top: 68, right: 84, bottom: 111, left: 100 },
  },
  "regular-paper": {
    src: `${ASSET_BASE}/panels/regular-paper.png`,
    width: 168,
    height: 153,
    slice: { top: 44, right: 52, bottom: 45, left: 52 },
  },
  "special-paper": {
    src: `${ASSET_BASE}/panels/special-paper.png`,
    width: 174,
    height: 151,
    slice: { top: 44, right: 55, bottom: 43, left: 55 },
  },
  "wood-table": {
    src: `${ASSET_BASE}/panels/wood-table.png`,
    width: 232,
    height: 252,
    slice: { top: 40, right: 40, bottom: 58, left: 40 },
  },
};

export const TINY_SWORDS_SLOTS: Readonly<
  Record<GameSlotVariant, NineSliceAssetSpec>
> = {
  banner: {
    src: `${ASSET_BASE}/slots/banner-slot.png`,
    width: 185,
    height: 183,
    slice: { top: 59, right: 62, bottom: 60, left: 59 },
  },
  "wood-table": {
    src: `${ASSET_BASE}/slots/wood-table-slot.png`,
    width: 168,
    height: 170,
    slice: { top: 53, right: 52, bottom: 53, left: 52 },
  },
};

export const TINY_SWORDS_BIG_BUTTONS: Readonly<
  Record<
    GameButtonVariant,
    {
      readonly regular: NineSliceAssetSpec;
      readonly pressed: NineSliceAssetSpec;
    }
  >
> = {
  blue: {
    regular: {
      src: `${ASSET_BASE}/buttons/big-blue-regular.png`,
      width: 154,
      height: 158,
      slice: { top: 47, right: 45, bottom: 47, left: 45 },
    },
    pressed: {
      src: `${ASSET_BASE}/buttons/big-blue-pressed.png`,
      width: 164,
      height: 149,
      slice: { top: 36, right: 50, bottom: 49, left: 50 },
    },
  },
  red: {
    regular: {
      src: `${ASSET_BASE}/buttons/big-red-regular.png`,
      width: 154,
      height: 158,
      slice: { top: 47, right: 45, bottom: 47, left: 45 },
    },
    pressed: {
      src: `${ASSET_BASE}/buttons/big-red-pressed.png`,
      width: 164,
      height: 149,
      slice: { top: 36, right: 50, bottom: 49, left: 50 },
    },
  },
};

export function getSmallButtonSprite(
  variant: GameButtonVariant,
  shape: GameButtonShape,
  pressed: boolean,
): string {
  const state = pressed ? "pressed" : "regular";
  return `${ASSET_BASE}/buttons/small-${variant}-${shape}-${state}.png`;
}

export function getSmallSquareButtonSprite(
  color: GameSmallSquareColor,
  pressed: boolean,
): string {
  const state = pressed ? "pressed" : "regular";
  return `${ASSET_BASE}/buttons/small-${color}-square-${state}.png`;
}

export function getTinyButtonSprite(
  variant: GameButtonVariant,
  shape: GameButtonShape,
): string {
  return `${ASSET_BASE}/buttons/tiny-${variant}-${shape}.png`;
}

export const TINY_SWORDS_BAR_BASES: Readonly<
  Record<GameBarSize, ThreeSliceAssetSpec>
> = {
  big: {
    src: `${ASSET_BASE}/bars/big-bar-base.png`,
    width: 112,
    height: 51,
    slice: { left: 24, right: 24 },
  },
  small: {
    src: `${ASSET_BASE}/bars/small-bar-base.png`,
    width: 94,
    height: 19,
    slice: { left: 15, right: 15 },
  },
};

export function getBarFillSprite(size: GameBarSize, color: GameBarColor): string {
  return `${ASSET_BASE}/bars/${size}-bar-fill-${color}.png`;
}

export const TINY_SWORDS_RIBBON_SPECS: Readonly<
  Record<GameRibbonSize, { readonly height: number; readonly left: number; readonly right: number }>
> = {
  big: { height: 103, left: 98, right: 97 },
  small: { height: 60, left: 62, right: 62 },
  tag: { height: 54, left: 62, right: 62 },
};

export function getRibbonSprite(
  size: GameRibbonSize,
  color: GameRibbonColor,
): string {
  if (size === "big") {
    return `${ASSET_BASE}/ribbons/big-ribbon-${color}.png`;
  }
  if (size === "tag") {
    return `${ASSET_BASE}/ribbons/small-ribbon-tag-${color}.png`;
  }
  return `${ASSET_BASE}/ribbons/small-ribbon-${color}.png`;
}

export const TINY_SWORDS_CURSORS = {
  default: `${ASSET_BASE}/cursors/cursor-default.png`,
  pointer: `${ASSET_BASE}/cursors/cursor-pointer.png`,
  notAllowed: `${ASSET_BASE}/cursors/cursor-not-allowed.png`,
  reticle: `${ASSET_BASE}/cursors/cursor-reticle.png`,
} as const;

export const TINY_SWORDS_ICONS = {
  woodChop: `${ASSET_BASE}/icons/icon-01.png`,
  woodLog: `${ASSET_BASE}/icons/icon-02.png`,
  coin: `${ASSET_BASE}/icons/icon-03.png`,
  food: `${ASSET_BASE}/icons/icon-04.png`,
  sword: `${ASSET_BASE}/icons/icon-05.png`,
  shield: `${ASSET_BASE}/icons/icon-06.png`,
  play: `${ASSET_BASE}/icons/icon-07.png`,
  back: `${ASSET_BASE}/icons/icon-08.png`,
  exit: `${ASSET_BASE}/icons/icon-09.png`,
  settings: `${ASSET_BASE}/icons/icon-10.png`,
  info: `${ASSET_BASE}/icons/icon-11.png`,
  audio: `${ASSET_BASE}/icons/icon-12.png`,
} as const;

export const TINY_SWORDS_AVATARS: readonly string[] = Array.from(
  { length: 25 },
  (_, index) =>
    `${ASSET_BASE}/avatars/avatar-${String(index + 1).padStart(2, "0")}.png`,
);

export function getAvatarByIndex(index: number): string {
  const clamped = Math.min(25, Math.max(1, Math.trunc(index)));
  return TINY_SWORDS_AVATARS[clamped - 1] ?? TINY_SWORDS_AVATARS[0];
}

/**
 * Semantic mapping from Shivering Candle NPCs & player portraits
 * to extracted Tiny Swords human avatars (`Avatars_01..25.png`).
 */
export const NPC_AVATAR_MAP: Readonly<Record<string, string>> = {
  elder: getAvatarByIndex(14),
  "npc-elder": getAvatarByIndex(14),
  "portrait-elder": getAvatarByIndex(14),

  luna: getAvatarByIndex(5),
  "npc-luna": getAvatarByIndex(5),
  "portrait-luna": getAvatarByIndex(5),

  bloomer: getAvatarByIndex(20),
  "npc-bloomer": getAvatarByIndex(20),
  "portrait-bloomer": getAvatarByIndex(20),

  gareth: getAvatarByIndex(7),
  "npc-gareth": getAvatarByIndex(7),
  "portrait-gareth": getAvatarByIndex(7),

  orin: getAvatarByIndex(24),
  "npc-orin": getAvatarByIndex(24),
  "portrait-orin": getAvatarByIndex(24),

  player: getAvatarByIndex(1),
  "portrait-player": getAvatarByIndex(1),
};

export function resolveTinySwordsAvatar(
  portraitOrNpcKey: string,
  fallbackNpcCode?: string,
): string {
  const direct = NPC_AVATAR_MAP[portraitOrNpcKey];
  if (direct) return direct;
  if (fallbackNpcCode && NPC_AVATAR_MAP[fallbackNpcCode]) {
    return NPC_AVATAR_MAP[fallbackNpcCode];
  }
  return getAvatarByIndex(1);
}
