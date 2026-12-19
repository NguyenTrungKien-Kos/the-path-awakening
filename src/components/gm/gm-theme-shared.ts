export type GmTheme = "light" | "dark";

export const GM_THEME_STORAGE_KEY = "tpa-gm-theme";
export const DEFAULT_GM_THEME: GmTheme = "light";

/** Normalizes a raw cookie or storage theme string into a valid `GmTheme`. */
export function parseGmTheme(raw: string | null | undefined): GmTheme {
  return raw === "dark" ? "dark" : DEFAULT_GM_THEME;
}
