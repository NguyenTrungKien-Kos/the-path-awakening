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
  GameSlotFrame,
  resolveTinySwordsAvatar,
} from "@/components/ui/tiny-swords";
import { isValidSpriteKey, type SpriteKey } from "@/lib/game/assets/manifest";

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
  onClose,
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
  onClose: () => void;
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

  const portraitSrc = React.useMemo(
    () => resolveTinySwordsAvatar(currentStep.portraitKey, currentStep.npcCode),
    [currentStep.npcCode, currentStep.portraitKey],
  );

  function handleRevealAll() {
    setVisibleChars(fullText.length);
  }

  function handleAdvance() {
    if (isTyping) {
      handleRevealAll();
      return;
    }
    if (!isLastStep) {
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
      className="border-0 bg-transparent p-0 shadow-none sm:max-w-2xl"
    >
      <GamePanel
        variant="banner"
        scale="md"
        className="w-full drop-shadow-[0_24px_48px_rgba(0,0,0,0.88)]"
      >
        <div className="space-y-4">
          <DialogHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <DialogTitle asChild>
                  <GameRibbonTitle color="red" size="small" as="h2">
                    {currentStep.speaker || npcName}
                  </GameRibbonTitle>
                </DialogTitle>
                <GameRibbonTitle color="black" size="tag" as="span">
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
                  icon={<XIcon aria-hidden="true" className="size-3.5" />}
                />
              </DialogClose>
            </div>
            <DialogDescription className="sr-only">
              Dialogue with {npcName}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-stretch">
            <div className="flex shrink-0 flex-col items-center justify-center gap-1.5 sm:w-32">
              <GameSlotFrame
                variant="banner"
                size="lg"
                className="size-24 sm:size-28"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={portraitSrc}
                  alt={currentStep.speaker || npcName}
                  width={80}
                  height={80}
                  className="pixel-art size-20 object-contain"
                />
              </GameSlotFrame>
              <span className="text-center text-xs font-bold text-[#3a2310]">
                {currentStep.speaker || npcName}
              </span>
            </div>

            <GamePanel
              variant="regular-paper"
              scale="sm"
              onClick={isTyping ? handleRevealAll : undefined}
              aria-live="polite"
              className="flex min-h-28 flex-1 flex-col justify-between text-sm leading-relaxed font-medium text-[#221409] sm:text-base"
            >
              <p>
                {displayedText}
                {isTyping && (
                  <span
                    aria-hidden="true"
                    className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-[#4a2e14] align-middle"
                  />
                )}
              </p>
            </GamePanel>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#6e4a1e]/30 pt-3">
            <div className="flex flex-wrap items-center gap-2">
              {hasShop && onOpenShop && (
                <GameButton
                  type="button"
                  variant="red"
                  size="big"
                  onClick={onOpenShop}
                  icon={<ShoppingBagIcon aria-hidden="true" className="size-4" />}
                  className="min-h-10 text-xs"
                >
                  <span>{shopLabel}</span>
                </GameButton>
              )}
              {isTyping && (
                <GameButton
                  type="button"
                  variant="blue"
                  size="big"
                  onClick={handleRevealAll}
                  className="min-h-10 text-xs"
                >
                  Reveal All
                </GameButton>
              )}
            </div>

            <div className="flex items-center gap-2">
              <GameButton
                type="button"
                variant="red"
                size="big"
                onClick={onClose}
                className="min-h-10 text-xs"
              >
                Close
              </GameButton>
              <GameButton
                type="button"
                variant="blue"
                size="big"
                onClick={handleAdvance}
                className="min-h-10 text-xs"
              >
                {isTyping ? (
                  <>
                    <span>Skip Typing</span>
                    <ArrowRightIcon aria-hidden="true" className="size-4" />
                  </>
                ) : isLastStep ? (
                  <>
                    <CheckIcon aria-hidden="true" className="size-4" />
                    <span>{completeLabel}</span>
                  </>
                ) : (
                  <>
                    <span>Next</span>
                    <ArrowRightIcon aria-hidden="true" className="size-4" />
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
 * in a Tiny Swords Banner frame with Human Avatars portraits.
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
          onClose={onClose}
        />
      )}
    </Dialog>
  );
}
