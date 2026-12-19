export interface OrientationLockResult {
  locked: boolean;
  fullscreen: boolean;
}

export interface PortraitBlockSnapshot {
  isPortraitMedia: boolean;
  isCoarsePointer: boolean;
  isHoverNone: boolean;
  isNarrowViewport: boolean;
  innerWidth: number;
  innerHeight: number;
}

interface LockableScreenOrientation {
  lock?: (orientation: "landscape" | "portrait") => Promise<void>;
  unlock?: () => void;
}

let appRequestedFullscreen = false;

function matchesMedia(query: string): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }

  try {
    return window.matchMedia(query).matches;
  } catch {
    return false;
  }
}

function readPortraitBlockSnapshot(): PortraitBlockSnapshot {
  if (typeof window === "undefined") {
    return {
      isPortraitMedia: false,
      isCoarsePointer: false,
      isHoverNone: false,
      isNarrowViewport: false,
      innerWidth: 0,
      innerHeight: 0,
    };
  }

  const innerWidth = typeof window.innerWidth === "number" ? window.innerWidth : 0;
  const innerHeight = typeof window.innerHeight === "number" ? window.innerHeight : 0;

  return {
    isPortraitMedia: matchesMedia("(orientation: portrait)"),
    isCoarsePointer: matchesMedia("(pointer: coarse)"),
    isHoverNone: matchesMedia("(hover: none)"),
    isNarrowViewport:
      matchesMedia("(max-width: 1023px)") || (innerWidth > 0 && innerWidth <= 1023),
    innerWidth,
    innerHeight,
  };
}

/**
 * Pure check for whether portrait orientation should be blocked.
 * Blocks only when the viewport is portrait AND the device is a touch/mobile
 * environment (`pointer: coarse`, or `hover: none` within `max-width: 1023px`)
 * so narrow desktop browser windows are never blocked by mistake.
 */
export function shouldBlockPortrait(
  snapshot?: Partial<PortraitBlockSnapshot>,
): boolean {
  if (typeof window === "undefined" && !snapshot) {
    return false;
  }

  const base = readPortraitBlockSnapshot();
  const innerWidth = snapshot?.innerWidth ?? base.innerWidth;
  const innerHeight = snapshot?.innerHeight ?? base.innerHeight;
  const isPortraitMedia = snapshot?.isPortraitMedia ?? base.isPortraitMedia;
  const isCoarsePointer = snapshot?.isCoarsePointer ?? base.isCoarsePointer;
  const isHoverNone = snapshot?.isHoverNone ?? base.isHoverNone;
  const isNarrowViewport =
    snapshot?.isNarrowViewport ??
    (snapshot?.innerWidth !== undefined
      ? innerWidth > 0 && innerWidth <= 1023
      : base.isNarrowViewport);

  const isPortrait = isPortraitMedia || innerHeight > innerWidth;
  if (!isPortrait) {
    return false;
  }

  return isCoarsePointer || (isHoverNone && isNarrowViewport);
}

/**
 * Detects whether the current device primarily uses touch / supports touch
 * controls for gameplay UI decisions.
 */
export function isTouchGameDevice(): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  if (matchesMedia("(pointer: coarse)")) {
    return true;
  }

  return typeof navigator !== "undefined" && navigator.maxTouchPoints > 0;
}

/**
 * Best-effort request to enter fullscreen (if not already fullscreen) and lock
 * screen orientation to landscape. Never throws on unsupported browsers such
 * as iOS Safari or desktop browsers.
 */
export async function tryLockLandscape(): Promise<OrientationLockResult> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return { locked: false, fullscreen: false };
  }

  let fullscreen = Boolean(document.fullscreenElement);

  if (!fullscreen) {
    const root = document.documentElement;
    if (root && typeof root.requestFullscreen === "function") {
      try {
        await root.requestFullscreen();
        fullscreen = true;
        appRequestedFullscreen = true;
      } catch {
        fullscreen = Boolean(document.fullscreenElement);
      }
    }
  }

  let locked = false;
  const orientation = (
    typeof screen !== "undefined" ? screen.orientation : undefined
  ) as LockableScreenOrientation | undefined;

  if (orientation && typeof orientation.lock === "function") {
    try {
      await orientation.lock("landscape");
      locked = true;
    } catch {
      locked = false;
    }
  }

  return { locked, fullscreen };
}

/**
 * Best-effort release of orientation lock and exit fullscreen only if this
 * app previously entered fullscreen via `tryLockLandscape`. Never throws.
 */
export async function tryUnlockOrientation(): Promise<void> {
  if (typeof window === "undefined") {
    return;
  }

  try {
    const orientation = (
      typeof screen !== "undefined" ? screen.orientation : undefined
    ) as LockableScreenOrientation | undefined;
    orientation?.unlock?.();
  } catch {
    // Ignore unsupported or rejected orientation unlock calls.
  }

  if (appRequestedFullscreen) {
    appRequestedFullscreen = false;
    try {
      if (
        typeof document !== "undefined" &&
        document.fullscreenElement &&
        typeof document.exitFullscreen === "function"
      ) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen exit errors.
    }
  }
}
