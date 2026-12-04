"use client";

import * as React from "react";
import { ArrowRightIcon, CheckIcon, ShoppingBagIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { isValidSpriteKey, type SpriteKey } from "@/lib/game/assets/manifest";
import { getSpriteSrc } from "@/lib/game/assets/sprite-loader";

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

  const portraitSprite = resolveDialoguePortraitSprite(
    currentStep.portraitKey,
    currentStep.npcCode,
  );
  const portraitSrc = React.useMemo(
    () => getSpriteSrc(portraitSprite),
    [portraitSprite],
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
    <DialogContent className="border-primary/30 bg-card/95 sm:max-w-2xl">
      <DialogHeader>
        <div className="flex flex-wrap items-center gap-2 pr-8">
          <DialogTitle className="text-lg text-primary">
            {currentStep.speaker || npcName}
          </DialogTitle>
          <Badge variant="outline" className="font-mono text-xs">
            {stepIndex + 1} / {totalSteps}
          </Badge>
        </div>
        <DialogDescription className="sr-only">
          Hội thoại với {npcName}
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-stretch">
        <div className="flex shrink-0 flex-col items-center justify-center rounded-xl border border-border bg-muted/60 p-3 sm:w-28">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={portraitSrc}
            alt={currentStep.speaker || npcName}
            width={64}
            height={64}
            className="pixel-art size-16 object-contain"
          />
          <span className="mt-2 text-center text-xs font-medium text-muted-foreground">
            {currentStep.speaker || npcName}
          </span>
        </div>

        <div
          onClick={isTyping ? handleRevealAll : undefined}
          aria-live="polite"
          className="flex min-h-28 flex-1 flex-col justify-between rounded-xl border border-border bg-background/70 p-4 text-sm leading-relaxed text-foreground sm:text-base"
        >
          <p>
            {displayedText}
            {isTyping && (
              <span
                aria-hidden="true"
                className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-primary align-middle"
              />
            )}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <div className="flex flex-wrap items-center gap-2">
          {hasShop && onOpenShop && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onOpenShop}
            >
              <ShoppingBagIcon aria-hidden="true" className="size-4" />
              <span>{shopLabel}</span>
            </Button>
          )}
          {isTyping && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleRevealAll}
            >
              Hiện nhanh
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Đóng
          </Button>
          <Button type="button" size="sm" onClick={handleAdvance}>
            {isTyping ? (
              <>
                <span>Hiện hết</span>
                <ArrowRightIcon aria-hidden="true" className="size-4" />
              </>
            ) : isLastStep ? (
              <>
                <CheckIcon aria-hidden="true" className="size-4" />
                <span>{completeLabel}</span>
              </>
            ) : (
              <>
                <span>Tiếp theo</span>
                <ArrowRightIcon aria-hidden="true" className="size-4" />
              </>
            )}
          </Button>
        </div>
      </div>
    </DialogContent>
  );
}

/**
 * Visual Novel dialogue modal displaying `NpcDialogue` steps directly from PostgreSQL
 * so Game Master edits take effect immediately in-game.
 */
export function VnDialogueModal({
  open,
  npcCode,
  npcName,
  steps,
  hasShop = false,
  shopLabel = "Mở Cửa Hàng",
  completeLabel = "Tiếp tục",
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
