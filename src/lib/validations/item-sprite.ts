import { isValidSpriteKey } from "@/lib/game/assets/manifest";

export const MAX_ITEM_SPRITE_RAW_FILE_BYTES = 2 * 1024 * 1024;
export const MAX_ITEM_SPRITE_DATA_URL_LENGTH = 2_800_000;

export const ACCEPTED_ITEM_SPRITE_MIME_TYPES = new Set([
  "image/png",
  "image/webp",
]);

const ACCEPTED_ITEM_SPRITE_EXT_REGEX = /\.(png|webp)$/i;
const SAFE_ITEM_SPRITE_DATA_URL_REGEX =
  /^data:image\/(png|webp);base64,([A-Za-z0-9+/=]+)$/;
const SAFE_ITEM_SPRITE_LOCAL_PATH_REGEX =
  /^\/assets\/[a-zA-Z0-9/_-]+\.(?:png|webp)$/;

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

export type ItemSpriteInspectionResult =
  | { ok: true; format: "png" | "webp"; width: number; height: number }
  | { ok: false; error: string };

/** Checks whether a selected File matches PNG or WebP (including mobile pickers with empty MIME type). */
export function isAcceptedItemSpriteFile(file: {
  type: string;
  name: string;
}): boolean {
  const mime = file.type.trim().toLowerCase();
  if (mime) {
    return ACCEPTED_ITEM_SPRITE_MIME_TYPES.has(mime);
  }
  return ACCEPTED_ITEM_SPRITE_EXT_REGEX.test(file.name);
}

function decodeBase64Bytes(base64: string): Uint8Array | null {
  try {
    if (typeof atob === "function") {
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      return bytes;
    }
    if (typeof Buffer !== "undefined") {
      return new Uint8Array(Buffer.from(base64, "base64"));
    }
    return null;
  } catch {
    return null;
  }
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset]! << 24) |
      (bytes[offset + 1]! << 16) |
      (bytes[offset + 2]! << 8) |
      bytes[offset + 3]!) >>>
    0
  );
}

function readUint24LE(bytes: Uint8Array, offset: number): number {
  return (
    bytes[offset]! | (bytes[offset + 1]! << 8) | (bytes[offset + 2]! << 16)
  );
}

function readFourCC(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(
    bytes[offset] ?? 0,
    bytes[offset + 1] ?? 0,
    bytes[offset + 2] ?? 0,
    bytes[offset + 3] ?? 0,
  );
}

function inspectPngBytes(bytes: Uint8Array): {
  width: number;
  height: number;
  hasAlpha: boolean;
} | null {
  if (bytes.length < 33) return null;

  for (let i = 0; i < PNG_SIGNATURE.length; i += 1) {
    if (bytes[i] !== PNG_SIGNATURE[i]) {
      return null;
    }
  }

  const ihdrLength = readUint32BE(bytes, 8);
  const ihdrType = readFourCC(bytes, 12);
  if (ihdrType !== "IHDR" || ihdrLength < 13) {
    return null;
  }

  const width = readUint32BE(bytes, 16);
  const height = readUint32BE(bytes, 20);
  const colorType = bytes[25]!;

  let hasTrns = false;
  let offset = 8 + 8 + ihdrLength + 4;
  while (offset + 12 <= bytes.length) {
    const chunkLength = readUint32BE(bytes, offset);
    const chunkType = readFourCC(bytes, offset + 4);
    if (chunkType === "tRNS") {
      hasTrns = true;
      break;
    }
    if (chunkType === "IDAT" || chunkType === "IEND") {
      break;
    }
    const nextOffset = offset + 12 + chunkLength;
    if (nextOffset <= offset) break;
    offset = nextOffset;
  }

  const hasAlpha = colorType === 4 || colorType === 6 || hasTrns;
  return { width, height, hasAlpha };
}

function inspectWebpBytes(bytes: Uint8Array): {
  width: number;
  height: number;
  hasAlpha: boolean;
} | null {
  if (bytes.length < 21) return null;
  if (readFourCC(bytes, 0) !== "RIFF" || readFourCC(bytes, 8) !== "WEBP") {
    return null;
  }

  const chunkType = readFourCC(bytes, 12);
  if (chunkType === "VP8X") {
    if (bytes.length < 30) return null;
    const flags = bytes[20]!;
    const hasAlpha = (flags & 0x10) !== 0;
    const width = 1 + readUint24LE(bytes, 24);
    const height = 1 + readUint24LE(bytes, 27);
    return { width, height, hasAlpha };
  }

  if (chunkType === "VP8L") {
    if (bytes.length < 25 || bytes[20] !== 0x2f) return null;
    const bits =
      (bytes[21]! |
        (bytes[22]! << 8) |
        (bytes[23]! << 16) |
        (bytes[24]! << 24)) >>>
      0;
    const width = (bits & 0x3fff) + 1;
    const height = ((bits >>> 14) & 0x3fff) + 1;
    const hasAlpha = ((bits >>> 28) & 1) === 1;
    return { width, height, hasAlpha };
  }

  if (chunkType === "VP8 ") {
    // Lossy VP8 bitstream without VP8X does not carry an alpha channel.
    if (bytes.length < 30) return null;
    const width = (bytes[26]! | (bytes[27]! << 8)) & 0x3fff;
    const height = (bytes[28]! | (bytes[29]! << 8)) & 0x3fff;
    return { width, height, hasAlpha: false };
  }

  return null;
}

/**
 * Validates a PNG/WebP data URL's binary header to verify square dimensions
 * and alpha/transparency support on both client and server.
 */
export function inspectItemSpriteDataUrl(
  dataUrl: string,
): ItemSpriteInspectionResult {
  const trimmed = dataUrl.trim();
  if (!trimmed || trimmed.length > MAX_ITEM_SPRITE_DATA_URL_LENGTH) {
    return {
      ok: false,
      error: "Sprite image is missing or exceeds the 2 MB storage limit.",
    };
  }

  const match = SAFE_ITEM_SPRITE_DATA_URL_REGEX.exec(trimmed);
  if (!match) {
    return {
      ok: false,
      error: "Please upload a valid PNG or WebP image file.",
    };
  }

  const format = match[1] as "png" | "webp";
  const base64 = match[2]!;
  const bytes = decodeBase64Bytes(base64);
  if (!bytes) {
    return {
      ok: false,
      error: "Could not decode the uploaded sprite image.",
    };
  }

  const meta =
    format === "png" ? inspectPngBytes(bytes) : inspectWebpBytes(bytes);
  if (!meta || meta.width <= 0 || meta.height <= 0) {
    return {
      ok: false,
      error: `Invalid ${format.toUpperCase()} image file.`,
    };
  }

  if (meta.width !== meta.height) {
    return {
      ok: false,
      error: `Sprite image must be square (1:1). Selected image is ${meta.width}×${meta.height}px.`,
    };
  }

  if (!meta.hasAlpha) {
    return {
      ok: false,
      error:
        "Sprite image must have an empty (transparent) background. Opaque RGB/lossy images are not allowed.",
    };
  }

  return {
    ok: true,
    format,
    width: meta.width,
    height: meta.height,
  };
}

/** Validates an uploaded item sprite source (square transparent PNG/WebP data URL or local /assets PNG/WebP). */
export function isValidItemSpriteImageSource(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.includes("..")) {
    return false;
  }
  if (SAFE_ITEM_SPRITE_LOCAL_PATH_REGEX.test(trimmed)) {
    return true;
  }
  return inspectItemSpriteDataUrl(trimmed).ok;
}

/** Accepts either a built-in SpriteKey (seeded items) or a validated custom sprite image source. */
export function isValidItemIconValue(value: string): boolean {
  const trimmed = value.trim();
  return isValidSpriteKey(trimmed) || isValidItemSpriteImageSource(trimmed);
}

/**
 * Browser-side pixel check verifying that a loaded sprite image is square,
 * contains visible artwork, and actually has transparent background pixels
 * around its perimeter (not a solid-filled RGBA image).
 */
export async function validateItemSpriteImagePixels(
  dataUrl: string,
): Promise<{ ok: true; width: number; height: number } | { ok: false; error: string }> {
  const headerCheck = inspectItemSpriteDataUrl(dataUrl);
  if (!headerCheck.ok) {
    return headerCheck;
  }

  if (typeof Image === "undefined" || typeof document === "undefined") {
    return {
      ok: true,
      width: headerCheck.width,
      height: headerCheck.height,
    };
  }

  const img = await new Promise<HTMLImageElement | null>((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = dataUrl;
  });

  if (!img || img.naturalWidth <= 0 || img.naturalHeight <= 0) {
    return {
      ok: false,
      error: "Could not decode the selected image.",
    };
  }

  if (img.naturalWidth !== img.naturalHeight) {
    return {
      ok: false,
      error: `Sprite image must be square (1:1). Selected image is ${img.naturalWidth}×${img.naturalHeight}px.`,
    };
  }

  const sampleSize = Math.min(img.naturalWidth, 256);
  const canvas = document.createElement("canvas");
  canvas.width = sampleSize;
  canvas.height = sampleSize;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return {
      ok: true,
      width: img.naturalWidth,
      height: img.naturalHeight,
    };
  }

  ctx.clearRect(0, 0, sampleSize, sampleSize);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, sampleSize, sampleSize);

  const { data } = ctx.getImageData(0, 0, sampleSize, sampleSize);
  let visiblePixels = 0;
  let transparentPixels = 0;
  let borderPixels = 0;
  let transparentBorderPixels = 0;

  for (let y = 0; y < sampleSize; y += 1) {
    for (let x = 0; x < sampleSize; x += 1) {
      const alpha = data[(y * sampleSize + x) * 4 + 3] ?? 255;
      if (alpha > 16) {
        visiblePixels += 1;
      }
      if (alpha < 128) {
        transparentPixels += 1;
      }
      if (
        x === 0 ||
        x === sampleSize - 1 ||
        y === 0 ||
        y === sampleSize - 1
      ) {
        borderPixels += 1;
        if (alpha < 128) {
          transparentBorderPixels += 1;
        }
      }
    }
  }

  if (visiblePixels === 0) {
    return {
      ok: false,
      error:
        "Sprite image appears completely empty. Please choose an image with visible artwork on a transparent background.",
    };
  }

  const borderTransparentRatio =
    borderPixels > 0 ? transparentBorderPixels / borderPixels : 0;

  if (transparentPixels === 0 || borderTransparentRatio < 0.15) {
    return {
      ok: false,
      error:
        "Sprite image must have an empty (transparent) background around the item.",
    };
  }

  return {
    ok: true,
    width: img.naturalWidth,
    height: img.naturalHeight,
  };
}
