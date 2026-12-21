import {
  ASSET_MANIFEST,
  isValidSpriteKey,
  type PixelSpriteMatrix,
  SPRITE_KEYS,
  type SpriteKey,
  type SpriteManifestEntry,
} from "@/lib/game/assets/manifest";
import { PLAYER_AND_ITEM_SPRITES } from "@/lib/game/assets/sprites-player-and-items";
import { WORLD_AND_ENEMY_SPRITES } from "@/lib/game/assets/sprites-world-and-enemies";
import { isValidItemSpriteImageSource } from "@/lib/validations/item-sprite";

export type SpriteDrawable = HTMLCanvasElement | HTMLImageElement;

export type SpriteManifestOverrides = Partial<
  Record<
    SpriteKey,
    Partial<Pick<SpriteManifestEntry, "externalOverride" | "externalPath">>
  >
>;

export const SPRITE_MATRICES: Readonly<Record<SpriteKey, PixelSpriteMatrix>> = {
  ...PLAYER_AND_ITEM_SPRITES,
  ...WORLD_AND_ENEMY_SPRITES,
};

const svgDataUrlCache = new Map<SpriteKey, string>();

/**
 * Returns the manifest entry for a given sprite key.
 */
export function getSpriteManifestEntry(key: SpriteKey): SpriteManifestEntry {
  return ASSET_MANIFEST[key];
}

/**
 * Returns the procedural pixel matrix definition for a given sprite key.
 */
export function getSpriteMatrix(key: SpriteKey): PixelSpriteMatrix {
  return SPRITE_MATRICES[key];
}

/**
 * Renders a PixelSpriteMatrix into a crisp SVG markup string (shape-rendering="crispEdges").
 */
export function pixelMatrixToSvg(matrix: PixelSpriteMatrix): string {
  const rects: string[] = [];
  for (let y = 0; y < matrix.height; y += 1) {
    const row = matrix.rows[y];
    if (!row) continue;
    for (let x = 0; x < matrix.width; x += 1) {
      const symbol = row[x];
      if (!symbol || symbol === ".") continue;
      const color = matrix.palette[symbol];
      if (!color) continue;
      rects.push(`<rect x="${x}" y="${y}" width="1" height="1" fill="${color}"/>`);
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${matrix.width} ${matrix.height}" shape-rendering="crispEdges">${rects.join("")}</svg>`;
}

/**
 * Converts a PixelSpriteMatrix into an inline SVG data URL for <img> tags and UI previews.
 */
export function pixelMatrixToDataUrl(matrix: PixelSpriteMatrix): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(pixelMatrixToSvg(matrix))}`;
}

/**
 * Returns a cached SVG data URL (or external PNG path if `externalOverride` is enabled) for UI panels.
 */
export function getSpriteSrc(
  key: SpriteKey,
  overrides?: SpriteManifestOverrides,
): string {
  const base = ASSET_MANIFEST[key];
  const override = overrides?.[key];
  const externalOverride = override?.externalOverride ?? base.externalOverride;
  if (externalOverride) {
    return override?.externalPath ?? base.externalPath;
  }

  const cached = svgDataUrlCache.get(key);
  if (cached) return cached;

  const dataUrl = pixelMatrixToDataUrl(SPRITE_MATRICES[key]);
  svgDataUrlCache.set(key, dataUrl);
  return dataUrl;
}

/**
 * Resolves an item's `iconKey` (either a built-in SpriteKey or an uploaded
 * square transparent sprite data URL / local asset path) to a safe `<img>` src.
 */
export function resolveItemSpriteSrc(
  iconKey: string,
  fallback: SpriteKey = "item-rusty-sword",
  overrides?: SpriteManifestOverrides,
): string {
  const trimmed = iconKey.trim();
  if (isValidSpriteKey(trimmed)) {
    return getSpriteSrc(trimmed, overrides);
  }
  if (isValidItemSpriteImageSource(trimmed)) {
    return trimmed;
  }
  return getSpriteSrc(fallback, overrides);
}

/**
 * Draws a PixelSpriteMatrix directly onto a Canvas 2D context at (dx, dy) with size (dw, dh).
 */
export function drawPixelMatrix(
  ctx: CanvasRenderingContext2D,
  matrix: PixelSpriteMatrix,
  dx: number,
  dy: number,
  dw: number = matrix.width,
  dh: number = matrix.height,
): void {
  const scaleX = dw / matrix.width;
  const scaleY = dh / matrix.height;
  ctx.imageSmoothingEnabled = false;

  for (let y = 0; y < matrix.height; y += 1) {
    const row = matrix.rows[y];
    if (!row) continue;
    for (let x = 0; x < matrix.width; x += 1) {
      const symbol = row[x];
      if (!symbol || symbol === ".") continue;
      const color = matrix.palette[symbol];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(
        Math.floor(dx + x * scaleX),
        Math.floor(dy + y * scaleY),
        Math.ceil(scaleX),
        Math.ceil(scaleY),
      );
    }
  }
}

/**
 * Renders a PixelSpriteMatrix onto an offscreen HTMLCanvasElement with smoothing disabled.
 * Returns null in non-DOM/headless environments without 2D canvas support.
 */
export function renderPixelMatrixToCanvas(
  matrix: PixelSpriteMatrix,
): HTMLCanvasElement | null {
  if (typeof document === "undefined") {
    return null;
  }

  const canvas = document.createElement("canvas");
  canvas.width = matrix.width;
  canvas.height = matrix.height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return null;
  }

  drawPixelMatrix(ctx, matrix, 0, 0, matrix.width, matrix.height);
  return canvas;
}

function loadExternalImage(src: string): Promise<HTMLImageElement | null> {
  if (typeof Image === "undefined") {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export interface SpriteLoader {
  loadSprite: (key: SpriteKey) => Promise<SpriteDrawable | null>;
  preloadAll: () => Promise<void>;
  getDrawable: (key: SpriteKey) => SpriteDrawable | null;
  drawSprite: (
    ctx: CanvasRenderingContext2D,
    key: SpriteKey,
    dx: number,
    dy: number,
    dw?: number,
    dh?: number,
  ) => void;
  clearCache: () => void;
}

/**
 * Creates a swappable sprite loader that serves procedural pixel art by default
 * and loads external PNGs automatically when `externalOverride` is enabled.
 */
export function createSpriteLoader(
  overrides?: SpriteManifestOverrides,
): SpriteLoader {
  const cache = new Map<SpriteKey, SpriteDrawable>();
  const pending = new Map<SpriteKey, Promise<SpriteDrawable | null>>();

  function resolveEntry(key: SpriteKey): SpriteManifestEntry {
    const base = ASSET_MANIFEST[key];
    const override = overrides?.[key];
    if (!override) return base;
    return {
      ...base,
      externalOverride: override.externalOverride ?? base.externalOverride,
      externalPath: (override.externalPath ?? base.externalPath) as `/assets/sprites/${string}.png`,
    };
  }

  function buildProceduralFallback(key: SpriteKey): HTMLCanvasElement | null {
    const canvas = renderPixelMatrixToCanvas(SPRITE_MATRICES[key]);
    if (canvas) {
      cache.set(key, canvas);
    }
    return canvas;
  }

  async function loadSprite(key: SpriteKey): Promise<SpriteDrawable | null> {
    const cached = cache.get(key);
    if (cached) return cached;

    const inflight = pending.get(key);
    if (inflight) return inflight;

    const entry = resolveEntry(key);
    const task = (async () => {
      if (entry.externalOverride) {
        const externalImg = await loadExternalImage(entry.externalPath);
        if (externalImg) {
          cache.set(key, externalImg);
          return externalImg;
        }
      }
      return buildProceduralFallback(key);
    })();

    pending.set(key, task);
    try {
      return await task;
    } finally {
      pending.delete(key);
    }
  }

  async function preloadAll(): Promise<void> {
    await Promise.all(SPRITE_KEYS.map((key) => loadSprite(key)));
  }

  function getDrawable(key: SpriteKey): SpriteDrawable | null {
    const cached = cache.get(key);
    if (cached) return cached;

    const entry = resolveEntry(key);
    if (entry.externalOverride) {
      void loadSprite(key);
      return null;
    }
    return buildProceduralFallback(key);
  }

  function drawSprite(
    ctx: CanvasRenderingContext2D,
    key: SpriteKey,
    dx: number,
    dy: number,
    dw?: number,
    dh?: number,
  ): void {
    const matrix = SPRITE_MATRICES[key];
    const targetW = dw ?? matrix.width;
    const targetH = dh ?? matrix.height;
    ctx.imageSmoothingEnabled = false;

    const drawable = getDrawable(key);
    if (drawable) {
      ctx.drawImage(drawable, Math.floor(dx), Math.floor(dy), targetW, targetH);
      return;
    }

    drawPixelMatrix(ctx, matrix, dx, dy, targetW, targetH);
  }

  function clearCache(): void {
    cache.clear();
    pending.clear();
  }

  return {
    loadSprite,
    preloadAll,
    getDrawable,
    drawSprite,
    clearCache,
  };
}
