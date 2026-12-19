import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  isTouchGameDevice,
  shouldBlockPortrait,
  tryLockLandscape,
  tryUnlockOrientation,
} from "@/lib/mobile/orientation";

type MediaMatchMap = Record<string, boolean>;

function mockWindowEnvironment(options: {
  innerWidth: number;
  innerHeight: number;
  media?: MediaMatchMap;
  maxTouchPoints?: number;
}) {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    writable: true,
    value: options.innerWidth,
  });
  Object.defineProperty(window, "innerHeight", {
    configurable: true,
    writable: true,
    value: options.innerHeight,
  });

  const media = options.media ?? {};
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn((query: string) => ({
      matches: Boolean(media[query]),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });

  Object.defineProperty(navigator, "maxTouchPoints", {
    configurable: true,
    value: options.maxTouchPoints ?? 0,
  });
}

describe("orientation utilities", () => {
  const originalMatchMedia = window.matchMedia;
  const originalInnerWidth = window.innerWidth;
  const originalInnerHeight = window.innerHeight;
  const originalMaxTouchPoints = navigator.maxTouchPoints;
  const originalRequestFullscreen = document.documentElement.requestFullscreen;
  const originalExitFullscreen = document.exitFullscreen;
  const originalFullscreenDescriptor = Object.getOwnPropertyDescriptor(
    document,
    "fullscreenElement",
  );
  const originalScreenOrientationDescriptor = Object.getOwnPropertyDescriptor(
    screen,
    "orientation",
  );

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(async () => {
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: originalMatchMedia,
    });
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      writable: true,
      value: originalInnerWidth,
    });
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      writable: true,
      value: originalInnerHeight,
    });
    Object.defineProperty(navigator, "maxTouchPoints", {
      configurable: true,
      value: originalMaxTouchPoints,
    });
    Object.defineProperty(document.documentElement, "requestFullscreen", {
      configurable: true,
      writable: true,
      value: originalRequestFullscreen,
    });
    Object.defineProperty(document, "exitFullscreen", {
      configurable: true,
      writable: true,
      value: originalExitFullscreen,
    });

    if (originalFullscreenDescriptor) {
      Object.defineProperty(
        document,
        "fullscreenElement",
        originalFullscreenDescriptor,
      );
    } else {
      delete (document as { fullscreenElement?: Element | null })
        .fullscreenElement;
    }

    if (originalScreenOrientationDescriptor) {
      Object.defineProperty(
        screen,
        "orientation",
        originalScreenOrientationDescriptor,
      );
    } else {
      delete (screen as { orientation?: ScreenOrientation }).orientation;
    }

    await tryUnlockOrientation();
  });

  describe("shouldBlockPortrait", () => {
    it("blocks mobile touch devices in portrait orientation", () => {
      mockWindowEnvironment({
        innerWidth: 390,
        innerHeight: 844,
        media: {
          "(orientation: portrait)": true,
          "(pointer: coarse)": true,
          "(hover: none)": true,
          "(max-width: 1023px)": true,
        },
        maxTouchPoints: 5,
      });

      expect(shouldBlockPortrait()).toBe(true);
    });

    it("blocks portrait devices reporting hover: none within max-width 1023px", () => {
      mockWindowEnvironment({
        innerWidth: 412,
        innerHeight: 915,
        media: {
          "(orientation: portrait)": false,
          "(pointer: coarse)": false,
          "(hover: none)": true,
          "(max-width: 1023px)": true,
        },
      });

      expect(shouldBlockPortrait()).toBe(true);
    });

    it("does not block mobile touch devices in landscape orientation", () => {
      mockWindowEnvironment({
        innerWidth: 844,
        innerHeight: 390,
        media: {
          "(orientation: portrait)": false,
          "(pointer: coarse)": true,
          "(hover: none)": true,
          "(max-width: 1023px)": true,
        },
        maxTouchPoints: 5,
      });

      expect(shouldBlockPortrait()).toBe(false);
    });

    it("does not block narrow desktop windows with fine pointer and hover", () => {
      mockWindowEnvironment({
        innerWidth: 390,
        innerHeight: 844,
        media: {
          "(orientation: portrait)": true,
          "(pointer: coarse)": false,
          "(hover: none)": false,
          "(max-width: 1023px)": true,
        },
        maxTouchPoints: 0,
      });

      expect(shouldBlockPortrait()).toBe(false);
    });

    it("does not block wide hover: none viewports above 1023px when pointer is not coarse", () => {
      expect(
        shouldBlockPortrait({
          innerWidth: 1200,
          innerHeight: 1400,
          isPortraitMedia: true,
          isCoarsePointer: false,
          isHoverNone: true,
        }),
      ).toBe(false);
    });
  });

  describe("isTouchGameDevice", () => {
    it("returns true when pointer is coarse", () => {
      mockWindowEnvironment({
        innerWidth: 844,
        innerHeight: 390,
        media: { "(pointer: coarse)": true },
        maxTouchPoints: 0,
      });

      expect(isTouchGameDevice()).toBe(true);
    });

    it("returns true when maxTouchPoints > 0", () => {
      mockWindowEnvironment({
        innerWidth: 1024,
        innerHeight: 768,
        media: { "(pointer: coarse)": false },
        maxTouchPoints: 2,
      });

      expect(isTouchGameDevice()).toBe(true);
    });

    it("returns false for mouse-only desktop devices", () => {
      mockWindowEnvironment({
        innerWidth: 1280,
        innerHeight: 720,
        media: { "(pointer: coarse)": false },
        maxTouchPoints: 0,
      });

      expect(isTouchGameDevice()).toBe(false);
    });
  });

  describe("tryLockLandscape & tryUnlockOrientation", () => {
    it("enters fullscreen and locks landscape when both APIs succeed", async () => {
      let fullscreenEl: Element | null = null;
      Object.defineProperty(document, "fullscreenElement", {
        configurable: true,
        get: () => fullscreenEl,
      });

      const requestFullscreen = vi.fn(async () => {
        fullscreenEl = document.documentElement;
      });
      const exitFullscreen = vi.fn(async () => {
        fullscreenEl = null;
      });
      const lock = vi.fn(async () => {});
      const unlock = vi.fn(() => {});

      Object.defineProperty(document.documentElement, "requestFullscreen", {
        configurable: true,
        writable: true,
        value: requestFullscreen,
      });
      Object.defineProperty(document, "exitFullscreen", {
        configurable: true,
        writable: true,
        value: exitFullscreen,
      });
      Object.defineProperty(screen, "orientation", {
        configurable: true,
        value: { lock, unlock },
      });

      const result = await tryLockLandscape();

      expect(result).toEqual({ locked: true, fullscreen: true });
      expect(requestFullscreen).toHaveBeenCalledTimes(1);
      expect(lock).toHaveBeenCalledWith("landscape");

      await tryUnlockOrientation();

      expect(unlock).toHaveBeenCalledTimes(1);
      expect(exitFullscreen).toHaveBeenCalledTimes(1);
      expect(fullscreenEl).toBeNull();
    });

    it("skips requestFullscreen if already fullscreen and does not exit user fullscreen on unlock", async () => {
      Object.defineProperty(document, "fullscreenElement", {
        configurable: true,
        get: () => document.documentElement,
      });

      const requestFullscreen = vi.fn(async () => {});
      const exitFullscreen = vi.fn(async () => {});
      const lock = vi.fn(async () => {});
      const unlock = vi.fn(() => {});

      Object.defineProperty(document.documentElement, "requestFullscreen", {
        configurable: true,
        writable: true,
        value: requestFullscreen,
      });
      Object.defineProperty(document, "exitFullscreen", {
        configurable: true,
        writable: true,
        value: exitFullscreen,
      });
      Object.defineProperty(screen, "orientation", {
        configurable: true,
        value: { lock, unlock },
      });

      const result = await tryLockLandscape();

      expect(result).toEqual({ locked: true, fullscreen: true });
      expect(requestFullscreen).not.toHaveBeenCalled();

      await tryUnlockOrientation();

      expect(unlock).toHaveBeenCalledTimes(1);
      expect(exitFullscreen).not.toHaveBeenCalled();
    });

    it("resolves safely without throwing when APIs reject", async () => {
      Object.defineProperty(document, "fullscreenElement", {
        configurable: true,
        get: () => null,
      });

      const requestFullscreen = vi.fn(async () => {
        throw new Error("Fullscreen disallowed");
      });
      const lock = vi.fn(async () => {
        throw new Error("Orientation lock unsupported");
      });
      const unlock = vi.fn(() => {
        throw new Error("Unlock failed");
      });

      Object.defineProperty(document.documentElement, "requestFullscreen", {
        configurable: true,
        writable: true,
        value: requestFullscreen,
      });
      Object.defineProperty(screen, "orientation", {
        configurable: true,
        value: { lock, unlock },
      });

      await expect(tryLockLandscape()).resolves.toEqual({
        locked: false,
        fullscreen: false,
      });
      await expect(tryUnlockOrientation()).resolves.toBeUndefined();
    });

    it("resolves safely when fullscreen succeeds but orientation.lock rejects", async () => {
      let fullscreenEl: Element | null = null;
      Object.defineProperty(document, "fullscreenElement", {
        configurable: true,
        get: () => fullscreenEl,
      });

      const requestFullscreen = vi.fn(async () => {
        fullscreenEl = document.documentElement;
      });
      const exitFullscreen = vi.fn(async () => {
        fullscreenEl = null;
      });
      const lock = vi.fn(async () => {
        throw new Error("NotSupportedError");
      });

      Object.defineProperty(document.documentElement, "requestFullscreen", {
        configurable: true,
        writable: true,
        value: requestFullscreen,
      });
      Object.defineProperty(document, "exitFullscreen", {
        configurable: true,
        writable: true,
        value: exitFullscreen,
      });
      Object.defineProperty(screen, "orientation", {
        configurable: true,
        value: { lock },
      });

      await expect(tryLockLandscape()).resolves.toEqual({
        locked: false,
        fullscreen: true,
      });

      await tryUnlockOrientation();
      expect(exitFullscreen).toHaveBeenCalledTimes(1);
    });

    it("locks landscape when requestFullscreen fails or is unavailable but orientation.lock succeeds", async () => {
      Object.defineProperty(document, "fullscreenElement", {
        configurable: true,
        get: () => null,
      });

      const requestFullscreen = vi.fn(async () => {
        throw new Error("Fullscreen rejected");
      });
      const exitFullscreen = vi.fn(async () => {});
      const lock = vi.fn(async () => {});
      const unlock = vi.fn(() => {});

      Object.defineProperty(document.documentElement, "requestFullscreen", {
        configurable: true,
        writable: true,
        value: requestFullscreen,
      });
      Object.defineProperty(document, "exitFullscreen", {
        configurable: true,
        writable: true,
        value: exitFullscreen,
      });
      Object.defineProperty(screen, "orientation", {
        configurable: true,
        value: { lock, unlock },
      });

      await expect(tryLockLandscape()).resolves.toEqual({
        locked: true,
        fullscreen: false,
      });
      expect(lock).toHaveBeenCalledWith("landscape");

      await tryUnlockOrientation();
      expect(unlock).toHaveBeenCalledTimes(1);
      expect(exitFullscreen).not.toHaveBeenCalled();
    });

    it("resolves safely when fullscreen and orientation APIs do not exist (e.g. iOS Safari)", async () => {
      Object.defineProperty(document, "fullscreenElement", {
        configurable: true,
        get: () => null,
      });
      Object.defineProperty(document.documentElement, "requestFullscreen", {
        configurable: true,
        writable: true,
        value: undefined,
      });
      Object.defineProperty(document, "exitFullscreen", {
        configurable: true,
        writable: true,
        value: undefined,
      });
      Object.defineProperty(screen, "orientation", {
        configurable: true,
        value: undefined,
      });

      await expect(tryLockLandscape()).resolves.toEqual({
        locked: false,
        fullscreen: false,
      });
      await expect(tryUnlockOrientation()).resolves.toBeUndefined();
    });
  });
});
