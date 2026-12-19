import type * as React from "react";
import Image from "next/image";
import { GameViewportStage } from "@/components/layout/game-viewport-stage";
import { cn } from "@/lib/utils";

export interface TitleScreenBackdropProps {
  children: React.ReactNode;
  topActions?: React.ReactNode;
  bottomMeta?: React.ReactNode;
  allowPortraitScroll?: boolean;
  className?: string;
}

/**
 * Full-bleed 16:9 pixel dark fantasy title backdrop using the warrior artwork
 * (`public/images/title-bg.jpg`), keeping the warrior visible on the right.
 * When `allowPortraitScroll` is true, mobile portrait and short landscape viewports
 * expand and scroll vertically instead of locking inside a 16:9 box.
 */
export function TitleScreenBackdrop({
  children,
  topActions,
  bottomMeta,
  allowPortraitScroll = false,
  className,
}: TitleScreenBackdropProps) {
  const backdropContent = (
    <div
      className={cn(
        "ts-cursor-default relative flex flex-1 flex-col bg-[#120e16]",
        allowPortraitScroll
          ? "min-h-dvh md:min-h-0 md:overflow-hidden [@media(max-height:500px)]:min-h-dvh [@media(max-height:500px)]:overflow-visible"
          : "min-h-0 overflow-hidden",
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
        <div className="relative z-20 flex shrink-0 items-center justify-end gap-2 px-4 pt-3 sm:px-6 [@media(max-height:500px)]:pt-1.5">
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
  );

  if (!allowPortraitScroll) {
    return <GameViewportStage>{backdropContent}</GameViewportStage>;
  }

  return (
    <div className="flex min-h-dvh w-full flex-col bg-[#05060a] md:h-dvh md:w-screen md:items-center md:justify-center md:overflow-hidden [@media(max-height:500px)]:h-auto [@media(max-height:500px)]:min-h-dvh [@media(max-height:500px)]:w-full [@media(max-height:500px)]:items-stretch [@media(max-height:500px)]:justify-start [@media(max-height:500px)]:overflow-y-auto">
      <div
        data-testid="game-viewport-stage"
        data-aspect-ratio="16:9"
        className="relative flex min-h-dvh w-full flex-1 flex-col bg-background text-foreground md:h-[min(100dvh,calc(100vw*9/16))] md:min-h-0 md:w-[min(100vw,calc(100dvh*16/9))] md:flex-none md:overflow-hidden md:shadow-[0_0_80px_rgba(0,0,0,0.9)] [@media(max-height:500px)]:h-auto [@media(max-height:500px)]:min-h-dvh [@media(max-height:500px)]:w-full [@media(max-height:500px)]:flex-1 [@media(max-height:500px)]:overflow-visible [@media(max-height:500px)]:shadow-none"
      >
        {backdropContent}
      </div>
    </div>
  );
}
