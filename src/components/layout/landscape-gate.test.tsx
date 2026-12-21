import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LandscapeGate } from "@/components/layout/landscape-gate";
import * as orientationModule from "@/lib/mobile/orientation";

const pushMock = vi.fn();
const refreshMock = vi.fn();
const signOutMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
    refresh: refreshMock,
  }),
}));

vi.mock("@/lib/auth-client", () => ({
  signOut: (...args: unknown[]) => signOutMock(...args),
}));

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
      addListener: vi.fn((cb: () => void) => listeners.add(cb)),
      removeListener: vi.fn((cb: () => void) => listeners.delete(cb)),
      addEventListener: vi.fn((_event: string, cb: () => void) =>
        listeners.add(cb),
      ),
      removeEventListener: vi.fn((_event: string, cb: () => void) =>
        listeners.delete(cb),
      ),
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

describe("LandscapeGate", () => {
  const originalMatchMedia = window.matchMedia;
  const originalInnerWidth = window.innerWidth;
  const originalInnerHeight = window.innerHeight;
  const originalMaxTouchPoints = navigator.maxTouchPoints;

  beforeEach(() => {
    vi.restoreAllMocks();
    pushMock.mockReset();
    refreshMock.mockReset();
    signOutMock.mockReset();
    signOutMock.mockResolvedValue(undefined);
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

  it("blocks portrait touch devices with a single unified prompt and Back to login button", () => {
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

    const onBlockedChange = vi.fn();

    render(
      <LandscapeGate onBlockedChange={onBlockedChange}>
        <button type="button">Select Save I</button>
      </LandscapeGate>,
    );

    expect(
      screen.getByRole("dialog", { name: "Rotate Your Device to Landscape" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Switch to Landscape" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Portrait mode is locked/i),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Back to GM Console/i }),
    ).not.toBeInTheDocument();

    const backToLoginButton = screen.getByRole("button", {
      name: "Back to login",
    });
    expect(backToLoginButton).toHaveAttribute("data-variant", "red");

    const content = screen.getByTestId("landscape-gate-content");
    expect(content).toHaveAttribute("inert");
    expect(content).toHaveAttribute("aria-hidden", "true");
    expect(onBlockedChange).toHaveBeenCalledWith(true);
  });

  it("unblocks immediately when device rotates to landscape and updates onBlockedChange", () => {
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

    const onBlockedChange = vi.fn();

    render(
      <LandscapeGate onBlockedChange={onBlockedChange}>
        <button type="button">Select Save I</button>
      </LandscapeGate>,
    );

    expect(screen.getByTestId("landscape-gate-overlay")).toBeInTheDocument();
    expect(onBlockedChange).toHaveBeenLastCalledWith(true);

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

    expect(
      screen.queryByTestId("landscape-gate-overlay"),
    ).not.toBeInTheDocument();
    const content = screen.getByTestId("landscape-gate-content");
    expect(content).not.toHaveAttribute("inert");
    expect(content).not.toHaveAttribute("aria-hidden");
    expect(
      screen.getByRole("button", { name: "Select Save I" }),
    ).toBeInTheDocument();
    expect(onBlockedChange).toHaveBeenLastCalledWith(false);
  });

  it("does not block narrow desktop windows with fine pointer", () => {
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

    const onBlockedChange = vi.fn();

    render(
      <LandscapeGate onBlockedChange={onBlockedChange}>
        <button type="button">Select Save I</button>
      </LandscapeGate>,
    );

    expect(
      screen.queryByTestId("landscape-gate-overlay"),
    ).not.toBeInTheDocument();
    const content = screen.getByTestId("landscape-gate-content");
    expect(content).not.toHaveAttribute("inert");
    expect(content).not.toHaveAttribute("aria-hidden");
    expect(onBlockedChange).toHaveBeenCalledWith(false);
  });

  it("signs out, unlocks orientation, and redirects to /login when Back to login is clicked", async () => {
    const user = userEvent.setup();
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

    const unlockSpy = vi
      .spyOn(orientationModule, "tryUnlockOrientation")
      .mockResolvedValueOnce(undefined);

    render(
      <LandscapeGate>
        <div>Gameplay</div>
      </LandscapeGate>,
    );

    await user.click(screen.getByRole("button", { name: "Back to login" }));

    await waitFor(() => {
      expect(signOutMock).toHaveBeenCalledTimes(1);
      expect(unlockSpy).toHaveBeenCalledTimes(1);
      expect(pushMock).toHaveBeenCalledWith("/login");
      expect(refreshMock).toHaveBeenCalledTimes(1);
    });
  });
});
