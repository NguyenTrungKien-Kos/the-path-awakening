"use client";

import type * as React from "react";
import Link from "next/link";
import { ShieldIcon, SwordsIcon } from "lucide-react";
import { GmNav } from "@/components/gm/gm-nav";
import { useGmTheme } from "@/components/gm/gm-theme";
import { GM_REGULAR_PAPER_STYLE, GmActionButton } from "@/components/gm/gm-ui";
import { GameViewportStage } from "@/components/layout/game-viewport-stage";
import { GamePanel, GameRibbonTitle } from "@/components/ui/tiny-swords";
import { cn } from "@/lib/utils";

/** Full-viewport backdrop container scoped to `/gm` Light/Dark mode. */
export function GmThemeViewport({ children }: { children: React.ReactNode }) {
  const { isLight, theme } = useGmTheme();

  return (
    <GameViewportStage
      data-gm-theme={theme}
      className={cn(
        "ts-cursor-default transition-colors",
        isLight
          ? "bg-[radial-gradient(ellipse_at_top,rgba(255,248,225,0.96),rgba(232,208,158,0.92)_58%,rgba(199,169,112,0.95)_100%)] text-[#2d1b0e]"
          : "bg-[radial-gradient(ellipse_at_top,rgba(148,96,46,0.28),transparent_58%),linear-gradient(180deg,#1a120d_0%,#110c09_60%,#0b0806_100%)] text-[#fff8ea]",
      )}
    >
      {children}
    </GameViewportStage>
  );
}

/** Top Game Master console bar + navigation tabs adapting to Light/Dark GM mode. */
export function GmConsoleBanner({ managerLabel }: { managerLabel: string }) {
  const { isLight } = useGmTheme();

  return (
    <div className="mx-auto w-full max-w-6xl shrink-0 px-4 pt-3 pb-2 sm:px-6">
      <GamePanel
        variant={isLight ? "regular-paper" : "wood-table"}
        scale="sm"
        className="w-full drop-shadow-[0_10px_24px_rgba(0,0,0,0.45)]"
        style={
          isLight
            ? GM_REGULAR_PAPER_STYLE
            : {
                borderImageWidth: "10px 12px 14px 12px",
                borderWidth: "10px 12px 14px 12px",
              }
        }
      >
        <div className="flex flex-col gap-2 px-1.5 py-0.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <GameRibbonTitle
              color="purple"
              size="tag"
              as="span"
              className="min-h-7 gap-1.5 text-[11px] uppercase"
            >
              <ShieldIcon aria-hidden="true" className="size-3.5" />
              <span>Game Master Console</span>
            </GameRibbonTitle>
            <span
              className={cn(
                "text-xs",
                isLight
                  ? "text-[#4a3118]"
                  : "ts-text-shadow text-[#f2e2c0]",
              )}
            >
              Managing as{" "}
              <strong
                className={isLight ? "text-[#241409]" : "text-[#fff8ea]"}
              >
                {managerLabel}
              </strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <GmNav />

            <GmActionButton
              asChild
              variant="blue"
              size="sm"
              className="ml-auto shrink-0"
            >
              <Link href="/saves">
                <SwordsIcon aria-hidden="true" className="size-3.5" />
                <span>Open Save Slots to Test Game</span>
              </Link>
            </GmActionButton>
          </div>
        </div>
      </GamePanel>
    </div>
  );
}
