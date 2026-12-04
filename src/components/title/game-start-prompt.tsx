"use client";

import * as React from "react";
import { ArrowLeftIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface GameStartPromptProps {
  slotLabel: string;
  characterName?: string;
  hasCompletedIntro?: boolean;
  isEmpty?: boolean;
  isStarting?: boolean;
  errorMessage?: string | null;
  onStart: () => void;
  onBack: () => void;
}

/**
 * Centered `< GAME START >` confirmation action displayed after selecting
 * one of the 5 Save Scrolls.
 */
export function GameStartPrompt({
  slotLabel,
  characterName,
  hasCompletedIntro = false,
  isEmpty = false,
  isStarting = false,
  errorMessage,
  onStart,
  onBack,
}: GameStartPromptProps) {
  const subtitle = isEmpty
    ? `${slotLabel} · Hành trình mới (Intro Cutscene)`
    : hasCompletedIntro
      ? `${slotLabel} · ${characterName?.trim() || "Lữ khách"} — Vào làng Shivering Candle`
      : `${slotLabel} · ${characterName?.trim() || "Lữ khách"} — Tiếp tục Intro Cutscene`;

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 text-center">
      <div className="flex flex-col items-center gap-5">
        <button
          type="button"
          onClick={onStart}
          disabled={isStarting}
          autoFocus
          className={cn(
            "group font-pixel-fantasy relative inline-flex cursor-pointer items-center gap-3 rounded-lg border border-transparent px-7 py-3 text-2xl font-bold tracking-[0.18em] text-white uppercase transition-all duration-200 sm:text-4xl",
            "drop-shadow-[0_0_16px_rgba(255,255,255,0.45)] hover:scale-105 hover:text-[#ffe39c] hover:drop-shadow-[0_0_24px_rgba(229,169,60,0.85)]",
            "focus-visible:border-[#e5a93c]/70 focus-visible:bg-black/45 focus-visible:ring-3 focus-visible:ring-[#e5a93c]/50 focus-visible:outline-none",
            "disabled:cursor-wait disabled:opacity-65",
          )}
        >
          <span
            aria-hidden="true"
            className="animate-bracket-left text-[#e5a93c] transition-colors group-hover:text-white"
          >
            &lt;
          </span>
          <span>{isStarting ? "LOADING..." : "GAME START"}</span>
          <span
            aria-hidden="true"
            className="animate-bracket-right text-[#e5a93c] transition-colors group-hover:text-white"
          >
            &gt;
          </span>
        </button>

        <p className="rounded-md bg-black/55 px-3.5 py-1 text-xs font-medium text-[#e5d5b5] backdrop-blur-xs sm:text-sm">
          {subtitle}
        </p>

        {errorMessage && (
          <p
            role="alert"
            className="rounded-md border border-destructive/50 bg-black/75 px-3.5 py-1.5 text-xs text-destructive"
          >
            {errorMessage}
          </p>
        )}

        <button
          type="button"
          onClick={onBack}
          disabled={isStarting}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#e5d5b5]/25 bg-black/50 px-3 py-1.5 text-xs text-[#e5d5b5]/85 transition-colors hover:border-[#e5a93c]/60 hover:text-white focus-visible:ring-2 focus-visible:ring-[#e5a93c]/60 focus-visible:outline-none disabled:opacity-50"
        >
          <ArrowLeftIcon aria-hidden="true" className="size-3.5" />
          <span>Quay lại chọn Save</span>
        </button>
      </div>
    </div>
  );
}
