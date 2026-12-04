import type * as React from "react";
import { cn } from "@/lib/utils";

export interface ParchmentScrollProps {
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}

/**
 * Pixel-fantasy aged yellow parchment scroll container with rolled wooden
 * top and bottom spindles and dark ink borders.
 */
export function ParchmentScroll({
  children,
  className,
  bodyClassName,
}: ParchmentScrollProps) {
  return (
    <div className={cn("relative flex flex-col items-center", className)}>
      {/* Top rolled scroll rod */}
      <div
        aria-hidden="true"
        className="relative z-10 flex w-[108%] items-center justify-between"
      >
        <div className="h-4 w-3 border-2 border-[#1b1109] bg-gradient-to-b from-[#a87c4b] via-[#7c532e] to-[#4a2f18] shadow-[1px_2px_0_#1b1109]" />
        <div className="h-3.5 flex-1 border-y-2 border-[#1b1109] bg-gradient-to-b from-[#f0dda8] via-[#d7b774] to-[#a98242] shadow-[0_3px_0_rgba(27,17,9,0.55)]" />
        <div className="h-4 w-3 border-2 border-[#1b1109] bg-gradient-to-b from-[#a87c4b] via-[#7c532e] to-[#4a2f18] shadow-[1px_2px_0_#1b1109]" />
      </div>

      {/* Aged parchment body */}
      <div
        className={cn(
          "relative w-full border-x-[3px] border-[#1b1109] bg-gradient-to-b from-[#ebd7a4] via-[#dfc282] to-[#cfa861] text-[#22160c] shadow-[0_14px_30px_rgba(0,0,0,0.75),inset_0_8px_14px_rgba(122,82,34,0.22),inset_0_-8px_14px_rgba(104,67,26,0.28)]",
          bodyClassName,
        )}
      >
        {/* Inner pixel ink frame */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-1.5 border border-[#7c592d]/45"
        />
        <div className="relative z-10">{children}</div>
      </div>

      {/* Bottom rolled scroll rod */}
      <div
        aria-hidden="true"
        className="relative z-10 flex w-[108%] items-center justify-between"
      >
        <div className="h-4 w-3 border-2 border-[#1b1109] bg-gradient-to-b from-[#a87c4b] via-[#7c532e] to-[#4a2f18] shadow-[1px_2px_0_#1b1109]" />
        <div className="h-3.5 flex-1 border-y-2 border-[#1b1109] bg-gradient-to-b from-[#e4cb8e] via-[#c7a15a] to-[#8f672e] shadow-[0_4px_0_rgba(0,0,0,0.65)]" />
        <div className="h-4 w-3 border-2 border-[#1b1109] bg-gradient-to-b from-[#a87c4b] via-[#7c532e] to-[#4a2f18] shadow-[1px_2px_0_#1b1109]" />
      </div>
    </div>
  );
}
