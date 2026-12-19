import { act, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  useIsShortLandscape,
  useIsTouchDevice,
  useLandscapeEnforcement,
} from "@/components/layout/use-landscape-enforcement";

type MediaMatchMap = Record<string, boolean>;

function createMatchMediaController(initialMatches: MediaMatchMap) {
  let matchesMap: MediaMatchMap = { ...initialMatches };
  const listenersByQuery = new Map<string, Set<() => void>>();

  const matchMediaMock = vi.fn((query: string) => {
    let listeners = listenersByQuery.get(query);
    if (!listeners) {
      listeners = new Set();
      listenersByQuery.set(query, listeners);
    }

    return {
      get matches() {
        return Boolean(matchesMap[query]);
      },
      media: query,
      onchange: null,
      addListener: vi.fn((cb: () => void) => {
        listeners.add(cb);
      }),
      removeListener: vi.fn((cb: () => void) => {
        listeners.delete(cb);
      }),
      addEventListener: vi.fn((_event: string, cb: () => void) => {
        listeners.add(cb);
      }),
      removeEventListener: vi.fn((_event: string, cb: () => void) => {
        listeners.delete(cb);
      }),
      dispatchEvent: vi.fn(),
    };
  });

  return {
    matchMediaMock,
    setMatches(next: MediaMatchMap) {
      matchesMap = { ...next };
      for (const listeners of listenersByQuery.values()) {
        for (const cb of listeners) {
          cb();
        }
      }
    },
    getListenerCount(query: string) {
      return listenersByQuery.get(query)?.size ?? 0;
    },
  };
}

function setViewportSize(innerWidth: number, innerHeight: number) {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    writable: true,
    value: innerWidth,
  });
  Object.defineProperty(window, "innerHeight", {
    configurable: true,
    writable: true,
    value: innerHeight,
  });
}

function HookProbe() {
  const isPortraitBlocked = useLandscapeEnforcement();
  const isTouch = useIsTouchDevice();
  const isShortLandscape = useIsShortLandscape();

  return (
    <div>
      <span data-testid="portrait-blocked">{String(isPortraitBlocked)}</span>
      <span data-testid="touch-device">{String(isTouch)}</span>
      <span data-testid="short-landscape">{String(isShortLandscape)}</span>
    </div>
  );
}

describe("useLandscapeEnforcement & useIsTouchDevice", () => {
  const originalMatchMedia = window.matchMedia;
  const originalInnerWidth = window.innerWidth;
  const originalInnerHeight = window.innerHeight;
  const originalMaxTouchPoints = navigator.maxTouchPoints;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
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
  });

  it("returns false for both hooks on server rendering (getServerSnapshot)", () => {
    const controller = createMatchMediaController({
      "(orientation: portrait)": true,
      "(pointer: coarse)": true,
      "(hover: none)": true,
      "(max-width: 1023px)": true,
    });
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: controller.matchMediaMock,
    });
    setViewportSize(390, 844);
    Object.defineProperty(navigator, "maxTouchPoints", {
      configurable: true,
      value: 5,
    });

    const html = renderToString(<HookProbe />);

    expect(html).toContain(">false<");
    expect(html).not.toContain(">true<");
  });

  it("enforces landscape in mobile portrait and clears immediately on rotation to landscape", () => {
    const controller = createMatchMediaController({
      "(orientation: portrait)": true,
      "(pointer: coarse)": true,
      "(hover: none)": true,
      "(max-width: 1023px)": true,
    });
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: controller.matchMediaMock,
    });
    setViewportSize(390, 844);
    Object.defineProperty(navigator, "maxTouchPoints", {
      configurable: true,
      value: 5,
    });

    const { unmount } = render(<HookProbe />);

    expect(screen.getByTestId("portrait-blocked")).toHaveTextContent("true");
    expect(screen.getByTestId("touch-device")).toHaveTextContent("true");

    act(() => {
      setViewportSize(844, 390);
      controller.setMatches({
        "(orientation: portrait)": false,
        "(pointer: coarse)": true,
        "(hover: none)": true,
        "(max-width: 1023px)": true,
      });
      window.dispatchEvent(new Event("orientationchange"));
    });

    expect(screen.getByTestId("portrait-blocked")).toHaveTextContent("false");
    expect(screen.getByTestId("touch-device")).toHaveTextContent("true");

    unmount();

    expect(controller.getListenerCount("(orientation: portrait)")).toBe(0);
    expect(controller.getListenerCount("(pointer: coarse)")).toBe(0);
  });

  it("updates on window resize and media pointer changes, while keeping narrow desktop unblocked", () => {
    const controller = createMatchMediaController({
      "(orientation: portrait)": true,
      "(pointer: coarse)": false,
      "(hover: none)": false,
      "(max-width: 1023px)": true,
    });
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: controller.matchMediaMock,
    });
    setViewportSize(390, 844);
    Object.defineProperty(navigator, "maxTouchPoints", {
      configurable: true,
      value: 0,
    });

    render(<HookProbe />);

    expect(screen.getByTestId("portrait-blocked")).toHaveTextContent("false");
    expect(screen.getByTestId("touch-device")).toHaveTextContent("false");

    act(() => {
      controller.setMatches({
        "(orientation: portrait)": true,
        "(pointer: coarse)": true,
        "(hover: none)": true,
        "(max-width: 1023px)": true,
      });
    });

    expect(screen.getByTestId("portrait-blocked")).toHaveTextContent("true");
    expect(screen.getByTestId("touch-device")).toHaveTextContent("true");

    act(() => {
      setViewportSize(844, 390);
      controller.setMatches({
        "(orientation: portrait)": false,
        "(pointer: coarse)": true,
        "(hover: none)": true,
        "(max-width: 1023px)": true,
      });
      window.dispatchEvent(new Event("resize"));
    });

    expect(screen.getByTestId("portrait-blocked")).toHaveTextContent("false");
  });

  it("supports legacy MediaQueryList addListener/removeListener fallback", () => {
    const legacyListeners = new Set<() => void>();
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: vi.fn((query: string) => ({
        matches: query === "(pointer: coarse)" || query === "(orientation: portrait)",
        media: query,
        onchange: null,
        addListener: vi.fn((cb: () => void) => {
          legacyListeners.add(cb);
        }),
        removeListener: vi.fn((cb: () => void) => {
          legacyListeners.delete(cb);
        }),
        dispatchEvent: vi.fn(),
      })),
    });
    setViewportSize(390, 844);

    const { unmount } = render(<HookProbe />);
    expect(screen.getByTestId("portrait-blocked")).toHaveTextContent("true");
    expect(legacyListeners.size).toBeGreaterThan(0);

    unmount();
    expect(legacyListeners.size).toBe(0);
  });

  it("tracks useIsShortLandscape reactivity across height <= 500px", () => {
    const controller = createMatchMediaController({
      "(max-height: 500px)": false,
    });
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: controller.matchMediaMock,
    });

    render(<HookProbe />);
    expect(screen.getByTestId("short-landscape")).toHaveTextContent("false");

    act(() => {
      controller.setMatches({ "(max-height: 500px)": true });
    });
    expect(screen.getByTestId("short-landscape")).toHaveTextContent("true");
  });
});
