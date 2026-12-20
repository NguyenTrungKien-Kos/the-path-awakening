"use client";

import * as React from "react";
import { ArrowRightIcon, CheckIcon, ShoppingBagIcon, XIcon } from "lucide-react";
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
import { isValidSpriteKey, type SpriteKey } from "@/lib/game/assets/manifest";
import type { UiSoundKey } from "@/lib/game/audio/sound-engine";

export interface VnDialogueStep {
  id?: string;
  npcCode: string;
  npcName: string;
  contextKey: string;
  stepOrder: number;
  speaker: string;
  portraitKey: string;
  text: string;
}

export interface VnDialogueModalProps {
  open: boolean;
  npcCode: string;
  npcName: string;
  steps: readonly VnDialogueStep[];
  hasShop?: boolean;
  shopLabel?: string;
  completeLabel?: string;
  typingIntervalMs?: number;
  onOpenShop?: () => void;
  onComplete: () => void;
  onClose: () => void;
  onUiSound?: (key: UiSoundKey) => void;
}

const PORTRAIT_TO_SPRITE: Readonly<Record<string, SpriteKey>> = {
  "portrait-elder": "npc-elder",
  "portrait-luna": "npc-luna",
  "portrait-bloomer": "npc-bloomer",
  "portrait-gareth": "npc-gareth",
  "portrait-orin": "npc-orin",
  "portrait-player": "player-down",
};

const NPC_CODE_TO_SPRITE: Readonly<Record<string, SpriteKey>> = {
  elder: "npc-elder",
  luna: "npc-luna",
  bloomer: "npc-bloomer",
  gareth: "npc-gareth",
  orin: "npc-orin",
};

export function resolveDialoguePortraitSprite(
  portraitKey: string,
  npcCode: string,
): SpriteKey {
  const fromPortrait = PORTRAIT_TO_SPRITE[portraitKey];
  if (fromPortrait) return fromPortrait;
  if (isValidSpriteKey(portraitKey)) return portraitKey;
  return NPC_CODE_TO_SPRITE[npcCode] ?? "npc-elder";
}

function VnDialogueContent({
  npcCode,
  npcName,
  orderedSteps,
  hasShop,
  shopLabel,
  completeLabel,
  typingIntervalMs,
  onOpenShop,
  onComplete,
  onUiSound,
}: {
  npcCode: string;
  npcName: string;
  orderedSteps: readonly VnDialogueStep[];
  hasShop: boolean;
  shopLabel: string;
  completeLabel: string;
  typingIntervalMs: number;
  onOpenShop?: () => void;
  onComplete: () => void;
  onUiSound?: (key: UiSoundKey) => void;
}) {
  const [stepIndex, setStepIndex] = React.useState(0);
  const firstStepTextLength = orderedSteps[0]?.text.length ?? 3;
  const [visibleChars, setVisibleChars] = React.useState(() =>
    typingIntervalMs <= 0 ? firstStepTextLength : 0,
  );

  const currentStep = orderedSteps[stepIndex] ?? {
    npcCode,
    npcName,
    contextKey: "idle",
    stepOrder: 1,
    speaker: npcName,
    portraitKey: `portrait-${npcCode}`,
    text: "...",
  };

  const totalSteps = Math.max(1, orderedSteps.length);
  const isLastStep = stepIndex >= totalSteps - 1;
  const fullText = currentStep.text;
  const isTyping = visibleChars < fullText.length;
  const displayedText = fullText.slice(0, visibleChars);

  React.useEffect(() => {
    if (typingIntervalMs <= 0) return;

    const timer = window.setInterval(() => {
      setVisibleChars((prev) => {
        if (prev >= fullText.length) {
          window.clearInterval(timer);
          return prev;
        }
        return prev + 1;
      });
    }, typingIntervalMs);

    return () => window.clearInterval(timer);
  }, [fullText.length, stepIndex, typingIntervalMs]);

  function handleRevealAll() {
    onUiSound?.("ui-interact");
    setVisibleChars(fullText.length);
  }

  function handleAdvance() {
    if (isTyping) {
      handleRevealAll();
      return;
    }
    if (!isLastStep) {
      onUiSound?.("ui-interact");
      const nextIndex = Math.min(stepIndex + 1, totalSteps - 1);
      const nextStepTextLength = orderedSteps[nextIndex]?.text.length ?? 0;
      setVisibleChars(typingIntervalMs <= 0 ? nextStepTextLength : 0);
      setStepIndex(nextIndex);
      return;
    }
    onComplete();
  }

  return (
    <DialogContent
      showCloseButton={false}
      className="border-0 bg-transparent p-0 shadow-none sm:max-w-2xl [@media(max-height:500px)]:top-auto [@media(max-height:500px)]:bottom-[max(0.5rem,env(safe-area-inset-bottom,0px))] [@media(max-height:500px)]:w-[min(32rem,76vw)] [@media(max-height:500px)]:max-w-[76vw] [@media(max-height:500px)]:max-h-[44dvh] [@media(max-height:500px)]:translate-y-0"
    >
      <GamePanel
        variant="banner"
        scale="md"
        className="ts-mobile-frame w-full drop-shadow-[0_24px_48px_rgba(0,0,0,0.88)]"
      >
        <div className="space-y-4 [@media(max-height:500px)]:space-y-1.5">
          <DialogHeader>
            <div className="flex flex-wrap items-center justify-between gap-2 [@media(max-height:500px)]:flex-nowrap [@media(max-height:500px)]:gap-1.5">
              <div className="flex flex-wrap items-center gap-2 [@media(max-height:500px)]:min-w-0 [@media(max-height:500px)]:flex-nowrap [@media(max-height:500px)]:gap-1.5">
                <DialogTitle asChild>
                  <GameRibbonTitle
                    color="red"
                    size="small"
                    as="h2"
                    className="[@media(max-height:500px)]:min-h-6 [@media(max-height:500px)]:text-[11px]"
                  >
                    {currentStep.speaker || npcName}
                  </GameRibbonTitle>
                </DialogTitle>
                <GameRibbonTitle
                  color="black"
                  size="tag"
                  as="span"
                  className="[@media(max-height:500px)]:min-h-5 [@media(max-height:500px)]:text-[10px]"
                >
                  {stepIndex + 1} / {totalSteps}
                </GameRibbonTitle>
              </div>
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
            <DialogDescription className="sr-only">
              Dialogue with {npcName}
            </DialogDescription>
          </DialogHeader>

          <GamePanel
            variant="regular-paper"
            scale="sm"
            onClick={isTyping ? handleRevealAll : undefined}
            aria-live="polite"
            className="flex min-h-28 w-full flex-col justify-between text-sm leading-relaxed font-medium text-[#221409] sm:text-base [@media(max-height:500px)]:min-h-10 [@media(max-height:500px)]:border-[6px]! [@media(max-height:500px)]:text-xs [@media(max-height:500px)]:leading-snug"
          >
            <p>
              {displayedText}
              {isTyping && (
                <span
                  aria-hidden="true"
                  className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-[#4a2e14] align-middle [@media(max-height:500px)]:h-3"
                />
              )}
            </p>
          </GamePanel>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#6e4a1e]/30 pt-3 [@media(max-height:500px)]:gap-1.5 [@media(max-height:500px)]:pt-1">
            <div className="flex flex-wrap items-center gap-2 [@media(max-height:500px)]:gap-1.5">
              {hasShop && onOpenShop && (
                <GameButton
                  type="button"
                  variant="red"
                  size="big"
                  onClick={onOpenShop}
                  icon={<ShoppingBagIcon aria-hidden="true" className="size-4 [@media(max-height:500px)]:size-3.5" />}
                  className="min-h-10 text-xs [@media(max-height:500px)]:min-h-8 [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:text-[11px]"
                >
                  <span>{shopLabel}</span>
                </GameButton>
              )}
            </div>

            <div className="flex items-center gap-2 [@media(max-height:500px)]:gap-1.5">
              <GameButton
                type="button"
                variant="blue"
                size="big"
                onClick={handleAdvance}
                className="min-h-10 text-xs [@media(max-height:500px)]:min-h-8 [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:text-[11px]"
              >
                {isTyping ? (
                  <>
                    <span>Skip Typing</span>
                    <ArrowRightIcon aria-hidden="true" className="size-4 [@media(max-height:500px)]:size-3.5" />
                  </>
                ) : isLastStep ? (
                  <>
                    <CheckIcon aria-hidden="true" className="size-4 [@media(max-height:500px)]:size-3.5" />
                    <span>{completeLabel}</span>
                  </>
                ) : (
                  <>
                    <span>Next</span>
                    <ArrowRightIcon aria-hidden="true" className="size-4 [@media(max-height:500px)]:size-3.5" />
                  </>
                )}
              </GameButton>
            </div>
          </div>
        </div>
      </GamePanel>
    </DialogContent>
  );
}

/**
 * Visual Novel dialogue modal displaying `NpcDialogue` steps directly from PostgreSQL
 * in a Tiny Swords Banner frame.
 */
export function VnDialogueModal({
  open,
  npcCode,
  npcName,
  steps,
  hasShop = false,
  shopLabel = "Open Shop",
  completeLabel = "Continue",
  typingIntervalMs = 16,
  onOpenShop,
  onComplete,
  onClose,
  onUiSound,
}: VnDialogueModalProps) {
  const orderedSteps = React.useMemo(
    () => [...steps].sort((a, b) => a.stepOrder - b.stepOrder),
    [steps],
  );

  const resetKey = `${npcCode}:${orderedSteps.map((s) => `${s.contextKey}:${s.stepOrder}:${s.text.length}`).join("|")}`;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose();
        }
      }}
    >
      {open && (
        <VnDialogueContent
          key={resetKey}
          npcCode={npcCode}
          npcName={npcName}
          orderedSteps={orderedSteps}
          hasShop={hasShop}
          shopLabel={shopLabel}
          completeLabel={completeLabel}
          typingIntervalMs={typingIntervalMs}
          onOpenShop={onOpenShop}
          onComplete={onComplete}
          onUiSound={onUiSound}
        />
      )}
    </Dialog>
  );
}
