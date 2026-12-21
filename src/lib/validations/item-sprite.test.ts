import { afterEach, describe, expect, it, vi } from "vitest";
import {
  inspectItemSpriteDataUrl,
  isAcceptedItemSpriteFile,
  isValidItemIconValue,
  isValidItemSpriteImageSource,
  validateItemSpriteImagePixels,
} from "@/lib/validations/item-sprite";

function buildPngDataUrl(options: {
  width: number;
  height: number;
  colorType: 0 | 2 | 3 | 4 | 6;
  includeTrns?: boolean;
}): string {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  const chunks: number[] = [...sig];

  const pushChunk = (type: string, data: number[]) => {
    const len = data.length;
    chunks.push(
      (len >>> 24) & 0xff,
      (len >>> 16) & 0xff,
      (len >>> 8) & 0xff,
      len & 0xff,
    );
    for (let i = 0; i < 4; i += 1) {
      chunks.push(type.charCodeAt(i));
    }
    chunks.push(...data);
    chunks.push(0, 0, 0, 0); // dummy CRC
  };

  const ihdr = [
    (options.width >>> 24) & 0xff,
    (options.width >>> 16) & 0xff,
    (options.width >>> 8) & 0xff,
    options.width & 0xff,
    (options.height >>> 24) & 0xff,
    (options.height >>> 16) & 0xff,
    (options.height >>> 8) & 0xff,
    options.height & 0xff,
    8, // bit depth
    options.colorType,
    0, // compression
    0, // filter
    0, // interlace
  ];
  pushChunk("IHDR", ihdr);
  if (options.includeTrns) {
    pushChunk("tRNS", [0]);
  }
  pushChunk("IDAT", [0x78, 0x9c, 0x03, 0x00, 0x00, 0x00, 0x00, 0x01]);
  pushChunk("IEND", []);

  const base64 = Buffer.from(chunks).toString("base64");
  return `data:image/png;base64,${base64}`;
}

function buildWebpVp8xDataUrl(options: {
  width: number;
  height: number;
  hasAlpha: boolean;
}): string {
  const bytes = new Uint8Array(30);
  bytes.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
  bytes.set([0x57, 0x45, 0x42, 0x50], 8); // WEBP
  bytes.set([0x56, 0x50, 0x38, 0x58], 12); // VP8X
  bytes[20] = options.hasAlpha ? 0x10 : 0x00;
  const w = options.width - 1;
  const h = options.height - 1;
  bytes[24] = w & 0xff;
  bytes[25] = (w >> 8) & 0xff;
  bytes[26] = (w >> 16) & 0xff;
  bytes[27] = h & 0xff;
  bytes[28] = (h >> 8) & 0xff;
  bytes[29] = (h >> 16) & 0xff;
  return `data:image/webp;base64,${Buffer.from(bytes).toString("base64")}`;
}

function buildWebpVp8lDataUrl(options: {
  width: number;
  height: number;
  hasAlpha: boolean;
}): string {
  const bytes = new Uint8Array(25);
  bytes.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
  bytes.set([0x57, 0x45, 0x42, 0x50], 8); // WEBP
  bytes.set([0x56, 0x50, 0x38, 0x4c], 12); // VP8L
  bytes[20] = 0x2f;
  const bits =
    ((options.width - 1) & 0x3fff) |
    (((options.height - 1) & 0x3fff) << 14) |
    ((options.hasAlpha ? 1 : 0) << 28);
  bytes[21] = bits & 0xff;
  bytes[22] = (bits >>> 8) & 0xff;
  bytes[23] = (bits >>> 16) & 0xff;
  bytes[24] = (bits >>> 24) & 0xff;
  return `data:image/webp;base64,${Buffer.from(bytes).toString("base64")}`;
}

describe("item-sprite validation helpers", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("checks accepted PNG/WebP file types including mobile pickers with empty MIME", () => {
    expect(isAcceptedItemSpriteFile({ type: "image/png", name: "sword.png" })).toBe(true);
    expect(isAcceptedItemSpriteFile({ type: "image/webp", name: "potion.webp" })).toBe(true);
    expect(isAcceptedItemSpriteFile({ type: "", name: "mobile-upload.PNG" })).toBe(true);
    expect(isAcceptedItemSpriteFile({ type: "", name: "mobile-upload.webp" })).toBe(true);
    expect(isAcceptedItemSpriteFile({ type: "image/jpeg", name: "photo.jpg" })).toBe(false);
    expect(isAcceptedItemSpriteFile({ type: "image/svg+xml", name: "icon.svg" })).toBe(false);
    expect(isAcceptedItemSpriteFile({ type: "", name: "photo.jpg" })).toBe(false);
  });

  it("accepts square transparent PNGs (RGBA, Grayscale+Alpha, Indexed+tRNS) and rejects non-square or opaque PNGs", () => {
    const validRgba = buildPngDataUrl({ width: 32, height: 32, colorType: 6 });
    expect(inspectItemSpriteDataUrl(validRgba)).toEqual({
      ok: true,
      format: "png",
      width: 32,
      height: 32,
    });

    const validGrayAlpha = buildPngDataUrl({ width: 16, height: 16, colorType: 4 });
    expect(inspectItemSpriteDataUrl(validGrayAlpha).ok).toBe(true);

    const validIndexedTrns = buildPngDataUrl({
      width: 64,
      height: 64,
      colorType: 3,
      includeTrns: true,
    });
    expect(inspectItemSpriteDataUrl(validIndexedTrns).ok).toBe(true);

    const nonSquare = buildPngDataUrl({ width: 64, height: 32, colorType: 6 });
    const nonSquareRes = inspectItemSpriteDataUrl(nonSquare);
    expect(nonSquareRes.ok).toBe(false);
    if (!nonSquareRes.ok) {
      expect(nonSquareRes.error).toContain("square");
    }

    const opaqueRgb = buildPngDataUrl({ width: 32, height: 32, colorType: 2 });
    const opaqueRes = inspectItemSpriteDataUrl(opaqueRgb);
    expect(opaqueRes.ok).toBe(false);
    if (!opaqueRes.ok) {
      expect(opaqueRes.error).toContain("transparent");
    }

    const opaqueIndexed = buildPngDataUrl({ width: 32, height: 32, colorType: 3 });
    expect(inspectItemSpriteDataUrl(opaqueIndexed).ok).toBe(false);
  });

  it("validates square and alpha flags for WebP VP8X and VP8L", () => {
    expect(
      inspectItemSpriteDataUrl(
        buildWebpVp8xDataUrl({ width: 64, height: 64, hasAlpha: true }),
      ),
    ).toEqual({
      ok: true,
      format: "webp",
      width: 64,
      height: 64,
    });

    expect(
      inspectItemSpriteDataUrl(
        buildWebpVp8xDataUrl({ width: 64, height: 64, hasAlpha: false }),
      ).ok,
    ).toBe(false);

    expect(
      inspectItemSpriteDataUrl(
        buildWebpVp8lDataUrl({ width: 48, height: 48, hasAlpha: true }),
      ).ok,
    ).toBe(true);

    expect(
      inspectItemSpriteDataUrl(
        buildWebpVp8lDataUrl({ width: 48, height: 32, hasAlpha: true }),
      ).ok,
    ).toBe(false);

    expect(
      inspectItemSpriteDataUrl(
        buildWebpVp8lDataUrl({ width: 48, height: 48, hasAlpha: false }),
      ).ok,
    ).toBe(false);
  });

  it("validates built-in sprite keys vs uploaded custom sprite sources", () => {
    const validPng = buildPngDataUrl({ width: 32, height: 32, colorType: 6 });
    expect(isValidItemSpriteImageSource(validPng)).toBe(true);
    expect(isValidItemSpriteImageSource("/assets/sprites/custom-gem.png")).toBe(true);
    expect(isValidItemSpriteImageSource("https://evil.example/a.png")).toBe(false);
    expect(isValidItemSpriteImageSource("/assets/../secret.png")).toBe(false);

    expect(isValidItemIconValue("item-hp-potion")).toBe(true);
    expect(isValidItemIconValue(validPng)).toBe(true);
    expect(isValidItemIconValue("unknown-sprite")).toBe(false);
    expect(isValidItemIconValue("")).toBe(false);
  });

  it("checks pixel-level transparency and square dimensions via canvas", async () => {
    const squareRgba = buildPngDataUrl({ width: 4, height: 4, colorType: 6 });
    const originalImage = globalThis.Image;
    const originalCreateElement = document.createElement.bind(document);

    let mockNaturalWidth = 4;
    let mockNaturalHeight = 4;
    let mockPixelAlphaFn = (x: number, y: number) =>
      x === 1 && y === 1 ? 255 : 0;

    class MockImage {
      naturalWidth = 0;
      naturalHeight = 0;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        this.naturalWidth = mockNaturalWidth;
        this.naturalHeight = mockNaturalHeight;
        queueMicrotask(() => {
          this.onload?.();
        });
      }
    }

    vi.stubGlobal("Image", MockImage);
    vi.spyOn(document, "createElement").mockImplementation(((tagName: string) => {
      if (tagName.toLowerCase() !== "canvas") {
        return originalCreateElement(tagName);
      }
      return {
        width: 4,
        height: 4,
        getContext: () => ({
          imageSmoothingEnabled: true,
          clearRect: vi.fn(),
          drawImage: vi.fn(),
          getImageData: (_sx: number, _sy: number, w: number, h: number) => {
            const data = new Uint8ClampedArray(w * h * 4);
            for (let y = 0; y < h; y += 1) {
              for (let x = 0; x < w; x += 1) {
                const idx = (y * w + x) * 4;
                data[idx] = 255;
                data[idx + 1] = 255;
                data[idx + 2] = 255;
                data[idx + 3] = mockPixelAlphaFn(x, y);
              }
            }
            return { data };
          },
        }),
      } as unknown as HTMLCanvasElement;
    }) as typeof document.createElement);

    try {
      // 1. Valid centered sprite with transparent background
      const okRes = await validateItemSpriteImagePixels(squareRgba);
      expect(okRes).toEqual({ ok: true, width: 4, height: 4 });

      // 2. Solid opaque RGBA image (no transparent background) -> rejected
      mockPixelAlphaFn = () => 255;
      const opaqueRes = await validateItemSpriteImagePixels(squareRgba);
      expect(opaqueRes.ok).toBe(false);
      if (!opaqueRes.ok) {
        expect(opaqueRes.error).toContain("empty (transparent) background");
      }

      // 3. Completely empty transparent PNG -> rejected
      mockPixelAlphaFn = () => 0;
      const emptyRes = await validateItemSpriteImagePixels(squareRgba);
      expect(emptyRes.ok).toBe(false);
      if (!emptyRes.ok) {
        expect(emptyRes.error).toContain("completely empty");
      }

      // 4. Non-square decoded image -> rejected
      mockNaturalWidth = 8;
      mockNaturalHeight = 4;
      const nonSquareRes = await validateItemSpriteImagePixels(squareRgba);
      expect(nonSquareRes.ok).toBe(false);
      if (!nonSquareRes.ok) {
        expect(nonSquareRes.error).toContain("8×4px");
      }
    } finally {
      vi.stubGlobal("Image", originalImage);
    }
  });
});
