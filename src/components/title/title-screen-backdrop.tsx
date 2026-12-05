import type * as React from "react";
import Image from "next/image";
import { GameViewportStage } from "@/components/layout/game-viewport-stage";
import { cn } from "@/lib/utils";

export interface TitleScreenBackdropProps {
  children: React.ReactNode;
  topActions?: React.ReactNode;
  bottomMeta?: React.ReactNode;
  className?: string;
}

/**
 * Full-bleed 16:9 pixel dark fantasy title backdrop using the warrior artwork
 * (`public/images/title-bg.jpg`), keeping the warrior visible on the right.
 */
export function TitleScreenBackdrop({
  children,
  topActions,
  bottomMeta,
  className,
}: TitleScreenBackdropProps) {
  return (
    <GameViewportStage>
      <div
        className={cn(
          "ts-cursor-default relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#120e16]",
          className,
        )}
      >
        <Image
          src="/images/title-bg.jpg"
          alt=""
          fill
          priority
          unoptimized
          aria-hidden="true"
          className="pixel-art pointer-events-none object-cover object-right select-none"
        />

        {/* Subtle dark edge vignette so top title and left parchment remain crisp without hiding the warrior */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_68%_50%,transparent_28%,rgba(10,8,14,0.48)_82%,rgba(6,5,9,0.78)_100%)]"
        />

        {topActions && (
          <div className="relative z-20 flex shrink-0 items-center justify-end gap-2 px-4 pt-3 sm:px-6">
            {topActions}
          </div>
        )}

        <div className="relative z-10 flex min-h-0 flex-1 flex-col">
          {children}
        </div>

        {bottomMeta && (
          <div className="relative z-20 flex shrink-0 items-center justify-between px-4 pb-2.5 text-[11px] text-[#d5cbb8]/80 sm:px-6">
            {bottomMeta}
          </div>
        )}
      </div>
    </GameViewportStage>
  );
}
