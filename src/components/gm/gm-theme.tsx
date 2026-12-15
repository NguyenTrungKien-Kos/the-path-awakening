"use client";

import * as React from "react";
import { MoonIcon, SunIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type GmTheme = "light" | "dark";

export const GM_THEME_STORAGE_KEY = "tpa-gm-theme";
export const DEFAULT_GM_THEME: GmTheme = "light";

const gmThemeListeners = new Set<() => void>();

function notifyGmThemeListeners() {
  for (const listener of gmThemeListeners) {
    listener();
  }
}

function subscribeGmTheme(listener: () => void) {
  gmThemeListeners.add(listener);

  if (typeof window === "undefined") {
    return () => {
      gmThemeListeners.delete(listener);
    };
  }

  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === GM_THEME_STORAGE_KEY) {
      listener();
    }
  };
  window.addEventListener("storage", handleStorage);

  return () => {
    gmThemeListeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function getGmThemeSnapshot(): GmTheme {
  if (typeof window === "undefined") {
    return DEFAULT_GM_THEME;
  }
  try {
    return window.localStorage.getItem(GM_THEME_STORAGE_KEY) === "dark"
      ? "dark"
      : "light";
  } catch {
    return DEFAULT_GM_THEME;
  }
}

function getGmThemeServerSnapshot(): GmTheme {
  return DEFAULT_GM_THEME;
}

function persistGmTheme(nextTheme: GmTheme) {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(GM_THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Ignore storage quota / private-browsing errors.
    }
  }
  notifyGmThemeListeners();
}

export interface GmThemeContextValue {
  theme: GmTheme;
  isLight: boolean;
  setTheme: (theme: GmTheme) => void;
  toggleTheme: () => void;
}

const GmThemeContext = React.createContext<GmThemeContextValue | null>(null);

/**
 * Scoped Light/Dark theme provider exclusively for `/gm` pages.
 * Defaults to `"light"` on first entry and persists choice under `tpa-gm-theme`
 * without affecting player gameplay or public routes.
 */
export function GmThemeProvider({
  initialTheme,
  children,
}: {
  initialTheme?: GmTheme;
  children: React.ReactNode;
}) {
  const storedTheme = React.useSyncExternalStore(
    subscribeGmTheme,
    getGmThemeSnapshot,
    getGmThemeServerSnapshot,
  );
  const [overrideTheme, setOverrideTheme] = React.useState<GmTheme | null>(
    initialTheme ?? null,
  );

  const theme: GmTheme = overrideTheme ?? storedTheme;

  const setTheme = React.useCallback(
    (nextTheme: GmTheme) => {
      if (initialTheme !== undefined) {
        setOverrideTheme(nextTheme);
        return;
      }
      persistGmTheme(nextTheme);
    },
    [initialTheme],
  );

  const toggleTheme = React.useCallback(() => {
    setTheme(theme === "light" ? "dark" : "light");
  }, [setTheme, theme]);

  const value = React.useMemo<GmThemeContextValue>(
    () => ({
      theme,
      isLight: theme === "light",
      setTheme,
      toggleTheme,
    }),
    [theme, setTheme, toggleTheme],
  );

  return (
    <GmThemeContext.Provider value={value}>{children}</GmThemeContext.Provider>
  );
}

/** Returns GM theme context when inside `GmThemeProvider`, or `null` on non-GM routes (e.g. `/codex`). */
export function useGmThemeOptional(): GmThemeContextValue | null {
  return React.useContext(GmThemeContext);
}

/** Returns GM theme context, falling back to Light default when rendered standalone in unit tests. */
export function useGmTheme(): GmThemeContextValue {
  const ctx = React.useContext(GmThemeContext);
  return (
    ctx ?? {
      theme: DEFAULT_GM_THEME,
      isLight: true,
      setTheme: persistGmTheme,
      toggleTheme: () => persistGmTheme("dark"),
    }
  );
}

/**
 * Tiny Swords Light/Dark segmented toggle rendered in the header exclusively on `/gm` routes.
 */
export function GmThemeToggle({ className }: { className?: string }) {
  const ctx = useGmThemeOptional();
  if (!ctx) {
    return null;
  }

  const { isLight, setTheme } = ctx;

  return (
    <div
      role="group"
      aria-label="Game Master theme mode"
      data-slot="gm-theme-toggle"
      data-theme={ctx.theme}
      className={cn(
        "inline-flex items-center gap-1 rounded-md border-2 p-0.5 shadow-inner",
        isLight
          ? "border-[#8a6030]/75 bg-[#e6d1a4]/90"
          : "border-[#c8a156]/55 bg-[#1e130c]/90",
        className,
      )}
    >
      <button
        type="button"
        aria-pressed={isLight}
        onClick={() => setTheme("light")}
        className={cn(
          "ts-cursor-pointer inline-flex min-h-7 items-center gap-1 rounded px-2 py-1 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-amber-400",
          isLight
            ? "bg-[#fff8e6] text-[#2d1b0e] shadow-[0_1px_0_rgba(45,27,14,0.35)] ring-1 ring-[#8a6030]/70"
            : "text-[#e5d5b3] hover:bg-[#362216] hover:text-[#fff8ea]",
        )}
      >
        <SunIcon
          aria-hidden="true"
          className={cn(
            "size-3.5",
            isLight ? "text-[#b86e0c]" : "text-[#f5cc66]",
          )}
        />
        <span>Light</span>
      </button>

      <button
        type="button"
        aria-pressed={!isLight}
        onClick={() => setTheme("dark")}
        className={cn(
          "ts-cursor-pointer inline-flex min-h-7 items-center gap-1 rounded px-2 py-1 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-amber-400",
          !isLight
            ? "ts-text-shadow bg-[#2e5d93] text-[#fff8ea] shadow-[0_1px_0_rgba(11,16,28,0.65)] ring-1 ring-[#9bc9ff]/70"
            : "text-[#5a3b18] hover:bg-[#d7bc83] hover:text-[#2d1b0e]",
        )}
      >
        <MoonIcon
          aria-hidden="true"
          className={cn(
            "size-3.5",
            !isLight ? "text-[#cfe6ff]" : "text-[#3f2910]",
          )}
        />
        <span>Dark</span>
      </button>
    </div>
  );
}
