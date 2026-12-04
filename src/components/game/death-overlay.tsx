"use client";

import * as React from "react";
import { RotateCcwIcon, SkullIcon } from "lucide-react";
import { comeBackToVillageAction } from "@/app/actions/gameplay-actions";
import { Button } from "@/components/ui/button";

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
 * and a "Come Back" action that revives the player in Shivering Candle.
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
      setErrorMessage("Unable to revive in the village right now. Please try again.");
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
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/80 px-4 backdrop-blur-xs backdrop-grayscale"
    >
      <div className="w-full max-w-md space-y-5 rounded-2xl border border-zinc-700 bg-zinc-950/95 p-8 text-center shadow-2xl">
        <div className="mx-auto flex size-14 items-center justify-center rounded-full border border-red-500/40 bg-red-950/40">
          <SkullIcon aria-hidden="true" className="size-7 text-red-500" />
        </div>

        <div className="space-y-2">
          <h2
            id="death-overlay-title"
            className="font-serif text-3xl font-bold tracking-wide text-red-500 sm:text-4xl"
          >
            You Have Fallen
          </h2>
          <p id="death-overlay-desc" className="text-sm text-zinc-300">
            Your flame of life was extinguished in the dark woods. Revive in
            Shivering Candle with full HP and Mana.
          </p>
        </div>

        {errorMessage && (
          <p
            role="alert"
            className="rounded-lg border border-red-500/40 bg-red-950/50 px-3 py-2 text-sm text-red-300"
          >
            {errorMessage}
          </p>
        )}

        <Button
          type="button"
          size="lg"
          disabled={isReviving}
          onClick={handleComeBack}
          className="w-full bg-red-600 text-white hover:bg-red-500"
        >
          <RotateCcwIcon aria-hidden="true" className="size-4" />
          <span>{isReviving ? "Returning to village..." : "Come Back"}</span>
        </Button>
      </div>
    </div>
  );
}
