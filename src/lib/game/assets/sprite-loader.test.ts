import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  ASSET_MANIFEST,
  isValidSpriteKey,
  SPRITE_KEYS,
} from "@/lib/game/assets/manifest";
import {
  createSpriteLoader,
  getSpriteMatrix,
  getSpriteSrc,
  pixelMatrixToDataUrl,
  pixelMatrixToSvg,
  resolveItemSpriteSrc,
  SPRITE_MATRICES,
} from "@/lib/game/assets/sprite-loader";
import { SEED_ITEMS, SEED_MONSTERS } from "@/lib/game/seed-catalog";

describe("game asset manifest and procedural pixel sprites", () => {
  it("registers all required sprites and matches every matrix to manifest dimensions and palette", () => {
    expect(SPRITE_KEYS.length).toBe(57);

    const externalKeys = new Set<string>([
      "npc-elder",
      "npc-luna",
      "npc-bloomer",
      "npc-gareth",
      "npc-orin",
      "monster-spider",
      "monster-snake",
      "monster-green-slime",
      "monster-corrupted-goblin",
      "monster-goblin-stalker",
      "boss-warlordz",
    ]);

    for (const key of SPRITE_KEYS) {
      const entry = ASSET_MANIFEST[key];
      const matrix = SPRITE_MATRICES[key];

      expect(entry.externalPath).toBe(`/assets/sprites/${key}.png`);
      expect(entry.externalOverride).toBe(externalKeys.has(key));
      if (entry.externalOverride) {
        const publicFile = path.resolve(
          process.cwd(),
          "public",
          entry.externalPath.replace(/^\//, ""),
        );
        expect(fs.existsSync(publicFile)).toBe(true);
      }
      expect(matrix).toBeDefined();
      expect(matrix.width).toBe(entry.width);
      expect(matrix.height).toBe(entry.height);
      expect(matrix.rows).toHaveLength(entry.height);

      for (const row of matrix.rows) {
        expect(row).toHaveLength(entry.width);
        for (const ch of row) {
          if (ch === ".") continue;
          expect(matrix.palette[ch]).toMatch(/^#[0-9a-f]{6}$/i);
        }
      }
    }
  });

  it("covers all 16 seed item iconKeys and all 7 monster/boss spriteKeys", () => {
    for (const item of SEED_ITEMS) {
      expect(isValidSpriteKey(item.iconKey)).toBe(true);
    }

    for (const monster of SEED_MONSTERS) {
      expect(isValidSpriteKey(monster.spriteKey)).toBe(true);
      const entry = ASSET_MANIFEST[monster.spriteKey as keyof typeof ASSET_MANIFEST];
      if (monster.isBoss) {
        expect(entry.width).toBe(48);
        expect(entry.height).toBe(48);
      } else {
        expect(entry.width).toBe(24);
        expect(entry.height).toBe(24);
      }
    }
  });

  it("includes all 5 NPCs, 8 player frames, 3 Pathway skills, and Luna's cat with slime stain", () => {
    const requiredKeys = [
      "player-down",
      "player-up",
      "player-left",
      "player-right",
      "player-swing-down",
      "player-swing-up",
      "player-swing-left",
      "player-swing-right",
      "skill-first-flame",
      "skill-high-flow",
      "skill-seed-grow",
      "npc-elder",
      "npc-luna",
      "npc-bloomer",
      "npc-gareth",
      "npc-orin",
      "object-luna-cat",
      "object-torch-red",
      "object-torch-purple",
      "object-sacred-spring",
    ];

    for (const key of requiredKeys) {
      expect(isValidSpriteKey(key)).toBe(true);
    }

    const cat = getSpriteMatrix("object-luna-cat");
    expect(cat.palette.s).toBe("#22c55e");
    expect(cat.rows.some((row) => row.includes("s"))).toBe(true);
  });

  it("renders crisp SVG data URLs by default and switches to external PNG path when externalOverride is enabled", () => {
    const matrix = getSpriteMatrix("item-hp-potion");
    const svg = pixelMatrixToSvg(matrix);
    expect(svg).toContain('shape-rendering="crispEdges"');
    expect(svg).toContain('viewBox="0 0 16 16"');

    const dataUrl = pixelMatrixToDataUrl(matrix);
    expect(dataUrl.startsWith("data:image/svg+xml;utf8,")).toBe(true);

    expect(getSpriteSrc("item-hp-potion")).toBe(dataUrl);
    expect(
      getSpriteSrc("item-hp-potion", {
        "item-hp-potion": { externalOverride: true },
      }),
    ).toBe("/assets/sprites/item-hp-potion.png");

    const customSquarePng =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    expect(resolveItemSpriteSrc("item-hp-potion")).toBe(dataUrl);
    expect(resolveItemSpriteSrc(customSquarePng)).toBe(customSquarePng);
    expect(resolveItemSpriteSrc("/assets/sprites/custom-item.png")).toBe(
      "/assets/sprites/custom-item.png",
    );
    expect(resolveItemSpriteSrc("invalid-sprite-value", "item-hp-potion")).toBe(
      dataUrl,
    );
  });

  it("draws sprites with imageSmoothingEnabled = false and falls back cleanly on external image error", async () => {
    const originalImage = globalThis.Image;
    class FailingImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        queueMicrotask(() => {
          this.onerror?.();
        });
      }
    }
    globalThis.Image = FailingImage as unknown as typeof Image;

    try {
      const loader = createSpriteLoader({
        "object-coin": { externalOverride: true },
      });

      await loader.loadSprite("object-coin");

      const fillRect = vi.fn();
      const fakeCtx = {
        imageSmoothingEnabled: true,
        fillStyle: "",
        fillRect,
        drawImage: vi.fn(),
      } as unknown as CanvasRenderingContext2D;

      loader.drawSprite(fakeCtx, "object-coin", 10, 20, 32, 32);
      expect(fakeCtx.imageSmoothingEnabled).toBe(false);
      expect(fillRect).toHaveBeenCalled();
    } finally {
      globalThis.Image = originalImage;
    }
  });
});
