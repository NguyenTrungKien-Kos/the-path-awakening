"use client";

import * as React from "react";
import { MoonIcon, SunIcon } from "lucide-react";
import {
  DEFAULT_GM_THEME,
  GM_THEME_STORAGE_KEY,
  parseGmTheme,
  type GmTheme,
} from "@/components/gm/gm-theme-shared";
import { cn } from "@/lib/utils";

export { DEFAULT_GM_THEME, GM_THEME_STORAGE_KEY, type GmTheme };

const GM_THEME_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;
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
      const nextTheme = readGmThemeStorage() ?? DEFAULT_GM_THEME;
      writeGmThemeCookie(nextTheme);
      listener();
    }
  };
  window.addEventListener("storage", handleStorage);

  return () => {
    gmThemeListeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function readGmThemeCookie(): GmTheme | null {
  if (typeof document === "undefined") {
    return null;
  }
  const cookies = document.cookie ? document.cookie.split(";") : [];
  for (const entry of cookies) {
    const trimmed = entry.trim();
    if (trimmed.startsWith(`${GM_THEME_STORAGE_KEY}=`)) {
      const value = trimmed.slice(GM_THEME_STORAGE_KEY.length + 1);
      return parseGmTheme(decodeURIComponent(value));
    }
  }
  return null;
}

function readGmThemeStorage(): GmTheme | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(GM_THEME_STORAGE_KEY);
    return raw === null ? null : parseGmTheme(raw);
  } catch {
    return null;
  }
}

function writeGmThemeStorage(nextTheme: GmTheme) {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(GM_THEME_STORAGE_KEY, nextTheme);
  } catch {
    // Ignore storage quota / private-browsing errors.
  }
}

function writeGmThemeCookie(nextTheme: GmTheme) {
  if (typeof document === "undefined") {
    return;
  }
  document.cookie = `${GM_THEME_STORAGE_KEY}=${encodeURIComponent(nextTheme)}; Path=/; Max-Age=${GM_THEME_COOKIE_MAX_AGE_SECONDS}; SameSite=Lax`;
}

function persistGmTheme(nextTheme: GmTheme) {
  writeGmThemeStorage(nextTheme);
  writeGmThemeCookie(nextTheme);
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
 * Hydrates cleanly from `serverTheme` (cookie-backed) so SSR and client match,
 * then syncs `tpa-gm-theme` across cookie and `localStorage` without affecting public routes.
 */
export function GmThemeProvider({
  initialTheme,
  serverTheme,
  children,
}: {
  initialTheme?: GmTheme;
  serverTheme?: GmTheme;
  children: React.ReactNode;
}) {
  const getSnapshot = React.useCallback((): GmTheme => {
    if (serverTheme !== undefined) {
      return readGmThemeCookie() ?? serverTheme;
    }
    return readGmThemeCookie() ?? readGmThemeStorage() ?? DEFAULT_GM_THEME;
  }, [serverTheme]);

  const getServerSnapshot = React.useCallback((): GmTheme => {
    return serverTheme ?? DEFAULT_GM_THEME;
  }, [serverTheme]);

  const storedTheme = React.useSyncExternalStore(
    subscribeGmTheme,
    getSnapshot,
    getServerSnapshot,
  );
  const [overrideTheme, setOverrideTheme] = React.useState<GmTheme | null>(
    initialTheme ?? null,
  );

  React.useEffect(() => {
    if (initialTheme !== undefined || serverTheme === undefined) {
      return;
    }

    const cookieTheme = readGmThemeCookie();
    const storageTheme = readGmThemeStorage();

    if (cookieTheme === null && storageTheme === "dark") {
      // Migrate pre-existing localStorage preference into the cookie after hydration.
      persistGmTheme("dark");
    } else if (cookieTheme !== null && storageTheme !== cookieTheme) {
      writeGmThemeStorage(cookieTheme);
    }
  }, [initialTheme, serverTheme]);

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
