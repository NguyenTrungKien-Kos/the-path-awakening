"use client";

import { useSyncExternalStore } from "react";
import {
  isTouchGameDevice,
  shouldBlockPortrait,
} from "@/lib/mobile/orientation";

const LANDSCAPE_MEDIA_QUERIES = [
  "(orientation: portrait)",
  "(pointer: coarse)",
  "(hover: none)",
  "(max-width: 1023px)",
] as const;

const TOUCH_MEDIA_QUERIES = ["(pointer: coarse)"] as const;
const SHORT_LANDSCAPE_MEDIA_QUERIES = ["(max-height: 500px)"] as const;

function getServerSnapshot(): boolean {
  return false;
}

function subscribeMediaAndWindow(
  queries: readonly string[],
  onStoreChange: () => void,
): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  window.addEventListener("resize", onStoreChange);
  window.addEventListener("orientationchange", onStoreChange);

  const screenOrientation =
    typeof screen !== "undefined" ? screen.orientation : undefined;
  if (
    screenOrientation &&
    typeof screenOrientation.addEventListener === "function"
  ) {
    screenOrientation.addEventListener("change", onStoreChange);
  }

  const cleanups: Array<() => void> = [];

  if (typeof window.matchMedia === "function") {
    for (const query of queries) {
      try {
        const mql = window.matchMedia(query);
        if (typeof mql.addEventListener === "function") {
          mql.addEventListener("change", onStoreChange);
          cleanups.push(() => mql.removeEventListener("change", onStoreChange));
        } else if (typeof mql.addListener === "function") {
          mql.addListener(onStoreChange);
          cleanups.push(() => mql.removeListener(onStoreChange));
        }
      } catch {
        // Ignore matchMedia errors in constrained environments.
      }
    }
  }

  return () => {
    window.removeEventListener("resize", onStoreChange);
    window.removeEventListener("orientationchange", onStoreChange);

    if (
      screenOrientation &&
      typeof screenOrientation.removeEventListener === "function"
    ) {
      screenOrientation.removeEventListener("change", onStoreChange);
    }

    for (const cleanup of cleanups) {
      cleanup();
    }
  };
}

function subscribeLandscapeEnforcement(onStoreChange: () => void): () => void {
  return subscribeMediaAndWindow(LANDSCAPE_MEDIA_QUERIES, onStoreChange);
}

function subscribeTouchDevice(onStoreChange: () => void): () => void {
  return subscribeMediaAndWindow(TOUCH_MEDIA_QUERIES, onStoreChange);
}

function subscribeShortLandscape(onStoreChange: () => void): () => void {
  return subscribeMediaAndWindow(SHORT_LANDSCAPE_MEDIA_QUERIES, onStoreChange);
}

function getLandscapeEnforcementSnapshot(): boolean {
  return shouldBlockPortrait();
}

function getTouchDeviceSnapshot(): boolean {
  return isTouchGameDevice();
}

function getShortLandscapeSnapshot(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  try {
    return window.matchMedia("(max-height: 500px)").matches;
  } catch {
    return false;
  }
}

/**
 * Returns `true` when the current viewport is a touch/mobile device in
 * portrait orientation and landscape mode should be enforced.
 * Returns `false` on the server to prevent hydration mismatches.
 */
export function useLandscapeEnforcement(): boolean {
  return useSyncExternalStore(
    subscribeLandscapeEnforcement,
    getLandscapeEnforcementSnapshot,
    getServerSnapshot,
  );
}

/**
 * Returns `true` when the current device supports or primarily uses touch
 * controls. Returns `false` on the server to prevent hydration mismatches.
 */
export function useIsTouchDevice(): boolean {
  return useSyncExternalStore(
    subscribeTouchDevice,
    getTouchDeviceSnapshot,
    getServerSnapshot,
  );
}

/**
 * Returns `true` when the viewport height is at or below 500px (mobile landscape).
 * Returns `false` on the server to prevent hydration mismatches.
 */
export function useIsShortLandscape(): boolean {
  return useSyncExternalStore(
    subscribeShortLandscape,
    getShortLandscapeSnapshot,
    getServerSnapshot,
  );
}
