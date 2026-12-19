"use client";

import * as React from "react";
import { ArrowLeftIcon } from "lucide-react";
import { ParchmentScroll } from "@/components/title/parchment-scroll";
import {
  GameButton,
  GameRibbonTitle,
  GameSlotFrame,
  resolveTinySwordsAvatar,
} from "@/components/ui/tiny-swords";
import { unlockWebAudio } from "@/lib/game/audio/sound-engine";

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
 * Centered `< GAME START >` confirmation action displayed on a 9-slice
 * Banner scroll after selecting one of the 5 Save Scrolls.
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
    ? null
    : hasCompletedIntro
      ? `${slotLabel} · ${characterName?.trim() || "Adventurer"} — Enter Shivering Candle`
      : `${slotLabel} · ${characterName?.trim() || "Adventurer"} — Continue Intro Cutscene`;

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 text-center [@media(max-height:500px)]:px-2">
      <ParchmentScroll
        scale="md"
        className="w-full max-w-md [@media(max-height:500px)]:max-w-sm"
        bodyClassName="flex flex-col items-center gap-4 px-2 py-2 sm:px-3 [@media(max-height:500px)]:gap-1.5 [@media(max-height:500px)]:px-1.5 [@media(max-height:500px)]:py-0.5"
      >
        <GameRibbonTitle color="yellow" size="small" as="h2">
          {slotLabel}
        </GameRibbonTitle>

        {!isEmpty && (
          <GameSlotFrame
            variant="banner"
            size="md"
            className="size-16 p-1 [@media(max-height:500px)]:size-11 [@media(max-height:500px)]:p-0.5"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={resolveTinySwordsAvatar("player")}
              alt={`${characterName?.trim() || "Blue Warrior"} portrait`}
              width={52}
              height={52}
              className="ts-pixelated size-13 object-contain [@media(max-height:500px)]:size-9"
            />
          </GameSlotFrame>
        )}

        {subtitle && (
          <p className="text-xs font-semibold text-[#3e2712] sm:text-sm [@media(max-height:500px)]:text-xs [@media(max-height:500px)]:leading-tight">
            {subtitle}
          </p>
        )}

        {errorMessage && (
          <p
            role="alert"
            className="w-full rounded border-2 border-[#7f1d1d] bg-[#f8d7da]/85 px-3 py-1.5 text-xs font-medium text-[#7f1d1d]"
          >
            {errorMessage}
          </p>
        )}

        <div className="flex w-full flex-col items-center gap-2.5 pt-1 [@media(max-height:500px)]:gap-1.5 [@media(max-height:500px)]:pt-0">
          <GameButton
            type="button"
            variant="blue"
            size="big"
            onClick={() => {
              unlockWebAudio();
              onStart();
            }}
            disabled={isStarting}
            autoFocus
            className="group font-pixel-fantasy w-full text-lg font-bold tracking-[0.14em] uppercase sm:text-2xl [@media(max-height:500px)]:min-h-9 [@media(max-height:500px)]:text-base"
          >
            <span
              aria-hidden="true"
              className="animate-bracket-left text-amber-300 transition-colors group-hover:text-white"
            >
              &lt;
            </span>
            <span>{isStarting ? "LOADING..." : "GAME START"}</span>
            <span
              aria-hidden="true"
              className="animate-bracket-right text-amber-300 transition-colors group-hover:text-white"
            >
              &gt;
            </span>
          </GameButton>

          <GameButton
            type="button"
            variant="red"
            size="big"
            onClick={onBack}
            disabled={isStarting}
            icon={<ArrowLeftIcon aria-hidden="true" className="size-4" />}
            className="w-full text-xs tracking-wider uppercase [@media(max-height:500px)]:min-h-9"
          >
            Back to Save Slots
          </GameButton>
        </div>
      </ParchmentScroll>
    </div>
  );
}
