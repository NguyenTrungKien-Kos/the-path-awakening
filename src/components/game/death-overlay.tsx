"use client";

import * as React from "react";
import { RotateCcwIcon, SkullIcon } from "lucide-react";
import { comeBackToVillageAction } from "@/app/actions/gameplay-actions";
import {
  GameButton,
  GamePanel,
  GameRibbonTitle,
} from "@/components/ui/tiny-swords";
import type { UiSoundKey } from "@/lib/game/audio/sound-engine";

export interface DeathOverlayProps {
  open: boolean;
  saveSlotId: string;
  onRevived: (result: {
    hp: number;
    mana: number;
    currentMap: string;
    posX: number;
    posY: number;
  }) => void;
  onUiSound?: (key: UiSoundKey) => void;
}

/**
 * Monochrome death overlay presenting the crimson "You Have Fallen" message
 * in a Tiny Swords `SpecialPaper` frame with a `BigRedButton` "Come Back" action.
 */
export function DeathOverlay({
  open,
  saveSlotId,
  onRevived,
  onUiSound,
}: DeathOverlayProps) {
  const [isReviving, setIsReviving] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  if (!open) {
    return null;
  }

  async function handleComeBack() {
    if (isReviving) return;
    onUiSound?.("ui-confirm");
    setErrorMessage(null);
    setIsReviving(true);

    try {
      const result = await comeBackToVillageAction({ saveSlotId });
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      onRevived({
        hp: result.hp,
        mana: result.mana,
        currentMap: result.currentMap,
        posX: result.posX,
        posY: result.posY,
      });
    } catch {
      setErrorMessage(
        "Unable to revive in the village right now. Please try again.",
      );
    } finally {
      setIsReviving(false);
    }
  }

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="death-overlay-title"
      className="ts-cursor-default fixed inset-0 z-50 flex flex-col items-center justify-center overflow-y-auto bg-black/80 px-4 py-4 backdrop-blur-xs backdrop-grayscale"
    >
      <GamePanel
        variant="special-paper"
        scale="md"
        className="ts-mobile-frame w-full max-w-md text-center drop-shadow-[0_24px_48px_rgba(0,0,0,0.95)] [@media(max-height:500px)]:max-w-xs"
      >
        <div className="flex flex-col items-center gap-4 [@media(max-height:500px)]:gap-2.5">
          <div className="flex size-14 items-center justify-center rounded-full border-2 border-red-400/50 bg-red-950/60 [@media(max-height:500px)]:size-11">
            <SkullIcon
              aria-hidden="true"
              className="size-7 text-red-400 [@media(max-height:500px)]:size-5"
            />
          </div>

          <GameRibbonTitle
            id="death-overlay-title"
            color="red"
            size="big"
            as="h2"
            className="w-full"
          >
            You Have Fallen
          </GameRibbonTitle>

          {errorMessage && (
            <p
              role="alert"
              className="w-full rounded-lg border-2 border-red-400/60 bg-red-950/75 px-3 py-2 text-sm text-red-200"
            >
              {errorMessage}
            </p>
          )}

          <GameButton
            type="button"
            variant="red"
            size="big"
            disabled={isReviving}
            onClick={handleComeBack}
            icon={<RotateCcwIcon aria-hidden="true" className="size-4" />}
            className="w-full tracking-wider uppercase"
          >
            <span>
              {isReviving ? "Returning to village..." : "Come Back"}
            </span>
          </GameButton>
        </div>
      </GamePanel>
    </div>
  );
}
