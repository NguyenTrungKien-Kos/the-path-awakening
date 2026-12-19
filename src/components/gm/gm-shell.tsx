"use client";

import * as React from "react";
import Link from "next/link";
import { SwordsIcon } from "lucide-react";
import { GmNav } from "@/components/gm/gm-nav";
import { useGmTheme } from "@/components/gm/gm-theme";
import { GmActionButton } from "@/components/gm/gm-ui";
import { GamePanel } from "@/components/ui/tiny-swords";
import {
  tryLockLandscape,
  tryUnlockOrientation,
} from "@/lib/mobile/orientation";
import { cn } from "@/lib/utils";

/** Full-viewport backdrop container scoped to `/gm` Light/Dark mode. */
export function GmThemeViewport({ children }: { children: React.ReactNode }) {
  const { isLight, theme } = useGmTheme();

  React.useEffect(() => {
    void tryUnlockOrientation();
  }, []);

  return (
    <div
      data-gm-theme={theme}
      className={cn(
        "ts-cursor-default relative flex min-h-dvh w-full flex-col transition-colors lg:h-dvh lg:w-screen lg:overflow-hidden",
        isLight
          ? "bg-[radial-gradient(ellipse_at_top,rgba(255,248,225,0.96),rgba(232,208,158,0.92)_58%,rgba(199,169,112,0.95)_100%)] text-[#2d1b0e]"
          : "bg-[radial-gradient(ellipse_at_top,rgba(148,96,46,0.28),transparent_58%),linear-gradient(180deg,#1a120d_0%,#110c09_60%,#0b0806_100%)] text-[#fff8ea]",
      )}
    >
      {children}
    </div>
  );
}

/** Top Game Master console bar + navigation tabs floating over scrollable GM content in both Light and Dark modes. */
export function GmConsoleBanner() {
  return (
    <div className="pointer-events-none z-30 mx-auto w-full max-w-6xl md:sticky md:top-0">
      <GamePanel
        variant="wood-table"
        scale="sm"
        className="ts-mobile-frame pointer-events-auto w-full drop-shadow-[0_10px_24px_rgba(0,0,0,0.45)]"
        style={{
          borderImageWidth: "10px 12px 14px 12px",
          borderWidth: "10px 12px 14px 12px",
        }}
      >
        <div className="flex flex-col gap-2 px-1 py-0.5 md:flex-row md:flex-wrap md:items-center md:justify-between md:px-1.5">
          <GmNav />

          <GmActionButton
            asChild
            variant="blue"
            size="sm"
            className="w-full shrink-0 justify-center md:ml-auto md:w-auto"
          >
            <Link
              href="/saves"
              onClick={() => {
                void tryLockLandscape();
              }}
            >
              <SwordsIcon aria-hidden="true" className="size-3.5" />
              <span>Open Save Slots</span>
            </Link>
          </GmActionButton>
        </div>
      </GamePanel>
    </div>
  );
}
