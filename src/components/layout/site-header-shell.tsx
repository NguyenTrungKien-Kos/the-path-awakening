"use client";

import type * as React from "react";
import { useGmThemeOptional } from "@/components/gm/gm-theme";
import { cn } from "@/lib/utils";

/**
 * Client header frame that adapts `SiteHeader` to Light/Dark mode on `/gm` routes
 * while preserving the default dark timber Tiny Swords look on `/codex` and public pages.
 */
export function SiteHeaderShell({ children }: { children: React.ReactNode }) {
  const gmThemeCtx = useGmThemeOptional();
  const resolvedTheme = gmThemeCtx?.theme ?? "dark";
  const isGmLight = resolvedTheme === "light";

  return (
    <header
      data-gm-theme={resolvedTheme}
      className={cn(
        "group/header ts-cursor-default z-40 shrink-0 border-b-[3px] transition-colors",
        isGmLight
          ? "border-[#8b5e2b] bg-[linear-gradient(180deg,#f6e7c5_0%,#e4cb94_60%,#d4b678_100%)] text-[#2d1b0e] shadow-[inset_0_1px_0_rgba(255,252,240,0.75),inset_0_-2px_0_rgba(166,120,58,0.45),0_6px_18px_rgba(61,39,16,0.22)]"
          : "border-[#120b06] bg-[linear-gradient(180deg,#523626_0%,#332218_58%,#251810_100%)] text-[#fff8ea] shadow-[inset_0_1px_0_rgba(249,226,175,0.35),inset_0_-2px_0_rgba(143,98,55,0.5),0_8px_24px_rgba(0,0,0,0.72)]",
      )}
    >
      {children}
    </header>
  );
}
