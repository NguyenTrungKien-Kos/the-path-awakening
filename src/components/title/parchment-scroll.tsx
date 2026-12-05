import type * as React from "react";
import {
  GamePanel,
  type GamePanelScale,
} from "@/components/ui/tiny-swords";
import { cn } from "@/lib/utils";

export interface ParchmentScrollProps {
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  scale?: GamePanelScale;
}

/**
 * Pixel-fantasy parchment scroll container backed by the 9-slice
 * Tiny Swords `Banner.png` asset.
 */
export function ParchmentScroll({
  children,
  className,
  bodyClassName,
  scale = "sm",
}: ParchmentScrollProps) {
  return (
    <GamePanel
      variant="banner"
      scale={scale}
      className={cn(
        "w-full drop-shadow-[0_14px_28px_rgba(0,0,0,0.78)]",
        className,
      )}
    >
      <div className={cn("relative z-10", bodyClassName)}>{children}</div>
    </GamePanel>
  );
}
