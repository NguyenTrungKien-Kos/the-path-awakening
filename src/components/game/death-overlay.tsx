"use client";

import * as React from "react";
import { RotateCcwIcon, SkullIcon } from "lucide-react";
import { comeBackToVillageAction } from "@/app/actions/gameplay-actions";
import {
  GameButton,
  GamePanel,
  GameRibbonTitle,
} from "@/components/ui/tiny-swords";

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
}

/**
 * Monochrome death overlay presenting the crimson "You Have Fallen" message
 * in a Tiny Swords `SpecialPaper` frame with a `BigRedButton` "Come Back" action.
 */
export function DeathOverlay({
  open,
  saveSlotId,
  onRevived,
}: DeathOverlayProps) {
  const [isReviving, setIsReviving] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  if (!open) {
    return null;
  }

  async function handleComeBack() {
    if (isReviving) return;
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
      aria-describedby="death-overlay-desc"
      className="ts-cursor-default fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/80 px-4 backdrop-blur-xs backdrop-grayscale"
    >
      <GamePanel
        variant="special-paper"
        scale="md"
        className="w-full max-w-md text-center drop-shadow-[0_24px_48px_rgba(0,0,0,0.95)]"
      >
        <div className="flex flex-col items-center gap-4">
          <div className="flex size-14 items-center justify-center rounded-full border-2 border-red-400/50 bg-red-950/60">
            <SkullIcon aria-hidden="true" className="size-7 text-red-400" />
          </div>

          <div className="space-y-2">
            <GameRibbonTitle
              id="death-overlay-title"
              color="red"
              size="big"
              as="h2"
              className="w-full"
            >
              You Have Fallen
            </GameRibbonTitle>
            <p id="death-overlay-desc" className="text-sm text-[#d9ceb8]">
              Your flame of life was extinguished in the dark woods. Revive in
              Shivering Candle with full HP and Mana.
            </p>
          </div>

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
