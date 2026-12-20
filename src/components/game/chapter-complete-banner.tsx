"use client";

import { CrownIcon, FlameIcon, SparklesIcon, XIcon } from "lucide-react";
import Link from "next/link";
import type { PathwayType } from "@/generated/prisma/enums";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  GameButton,
  GamePanel,
  GameRibbonTitle,
} from "@/components/ui/tiny-swords";
import type { UiSoundKey } from "@/lib/game/audio/sound-engine";

export interface ChapterCompleteBannerProps {
  open: boolean;
  characterName: string;
  title: string | null;
  pathway: PathwayType;
  level: number;
  coin: number;
  onDismiss: () => void;
  onUiSound?: (key: UiSoundKey) => void;
}

/**
 * Celebratory modal/banner shown once the player defeats Warlordz (MQ7),
 * restores the Eternal Torch of Shivering Candle, and reaches Level 20+,
 * framed in Tiny Swords `Banner` + `Ribbon_Yellow`.
 */
export function ChapterCompleteBanner({
  open,
  characterName,
  title,
  pathway,
  level,
  coin,
  onDismiss,
  onUiSound,
}: ChapterCompleteBannerProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onDismiss();
        }
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="border-0 bg-transparent p-0 shadow-none sm:max-w-xl [@media(max-height:500px)]:w-[min(32rem,76vw)] [@media(max-height:500px)]:max-w-[76vw] [@media(max-height:500px)]:max-h-[78dvh]"
      >
        <GamePanel
          variant="banner"
          scale="md"
          className="ts-mobile-frame w-full drop-shadow-[0_24px_48px_rgba(0,0,0,0.92)]"
        >
          <div className="space-y-4 [@media(max-height:500px)]:space-y-1.5">
            <DialogHeader>
              <div className="flex items-start justify-between gap-2">
                <GameRibbonTitle
                  color="yellow"
                  size="small"
                  as="div"
                  className="[@media(max-height:500px)]:min-h-6 [@media(max-height:500px)]:text-[10px]"
                >
                  <SparklesIcon aria-hidden="true" className="mr-1.5 size-3.5" />
                  <span>CHAPTER I COMPLETE — SHIVERING CANDLE</span>
                </GameRibbonTitle>
                <DialogClose asChild>
                  <GameButton
                    type="button"
                    variant="red"
                    size="tiny"
                    shape="square"
                    aria-label="Close dialog"
                    className="shrink-0 [@media(max-height:500px)]:size-7"
                    icon={<XIcon aria-hidden="true" className="size-3.5" />}
                  />
                </DialogClose>
              </div>
              <DialogTitle className="flex items-center gap-2 pt-2 text-2xl font-bold text-[#221409] [@media(max-height:500px)]:pt-1 [@media(max-height:500px)]:text-lg">
                <CrownIcon
                  aria-hidden="true"
                  className="size-6 shrink-0 text-[#9b5b10] [@media(max-height:500px)]:size-5"
                />
                <span>Congratulations, {characterName}!</span>
              </DialogTitle>
              <DialogDescription className="text-sm leading-relaxed text-[#4f3416] [@media(max-height:500px)]:text-xs [@media(max-height:500px)]:leading-snug">
                You have completed all 7 main quests in Shivering Candle and
                awakened your strength at Level {level}.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 [@media(max-height:500px)]:space-y-2">
              <GamePanel variant="regular-paper" scale="sm" className="w-full">
                <div className="space-y-2 [@media(max-height:500px)]:space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <FlameIcon
                      aria-hidden="true"
                      className="size-4 text-[var(--color-flamus)]"
                    />
                    <span className="text-sm font-bold text-[#221409]">
                      The Eternal Torch blazes once more with the fire of Flamus!
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#4f3416] sm:text-sm">
                    Warlordz Lv.20 has fallen within the Ancient Temple. The
                    villagers honor you with the title{" "}
                    <strong className="text-[#7c3e10]">
                      {title ?? "Guardian of Shivering Candle"}
                    </strong>
                    . The gate to the new region beyond Shivering Candle is now
                    ready to open (concluding the current chapter).
                  </p>
                </div>
              </GamePanel>

              <dl className="grid grid-cols-3 gap-2 rounded-lg border border-[#6e4a1e]/35 bg-[#f8ebc8]/70 p-3 text-center [@media(max-height:500px)]:p-2">
                <div>
                  <dt className="text-[11px] font-semibold text-[#5a3b1a] uppercase">
                    Pathway
                  </dt>
                  <dd className="font-mono text-sm font-bold text-[#221409]">
                    {pathway}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold text-[#5a3b1a] uppercase">
                    Level
                  </dt>
                  <dd className="font-mono text-sm font-bold text-[#7c3e10]">
                    Lv.{level}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold text-[#5a3b1a] uppercase">
                    Treasure
                  </dt>
                  <dd className="font-mono text-sm font-bold text-[#221409]">
                    {coin} Coin
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#6e4a1e]/30 pt-3 [@media(max-height:500px)]:pt-2">
                <GameButton
                  asChild
                  variant="red"
                  size="big"
                  className="min-h-10 text-xs"
                >
                  <Link href="/codex" onClick={() => onUiSound?.("ui-interact")}>
                    Open Codex (/codex)
                  </Link>
                </GameButton>
                <GameButton
                  type="button"
                  variant="blue"
                  size="big"
                  onClick={onDismiss}
                  className="min-h-10 text-xs"
                >
                  Continue Exploring Shivering Candle
                </GameButton>
              </div>
            </div>
          </div>
        </GamePanel>
      </DialogContent>
    </Dialog>
  );
}
