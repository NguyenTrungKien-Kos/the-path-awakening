import type * as React from "react";
import { cn } from "@/lib/utils";

export interface GameViewportStageProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Fixed 16:9 (1920x1080 aspect ratio) full-viewport stage that prevents
 * outer page scrolling and scales cleanly across any browser window size.
 */
export function GameViewportStage({
  children,
  className,
}: GameViewportStageProps) {
  return (
    <div className="flex h-dvh w-screen items-center justify-center overflow-hidden bg-[#05060a]">
      <div
        data-testid="game-viewport-stage"
        data-aspect-ratio="16:9"
        className={cn(
          "relative flex h-[min(100dvh,calc(100vw*9/16))] w-[min(100vw,calc(100dvh*16/9))] flex-col overflow-hidden bg-background text-foreground shadow-[0_0_80px_rgba(0,0,0,0.9)]",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}
