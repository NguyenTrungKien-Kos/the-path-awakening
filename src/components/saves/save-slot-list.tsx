"use client";

import * as React from "react";
import { ShieldIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  deleteSaveSlotAction,
  startSaveSlotAction,
} from "@/app/actions/save-actions";
import { GameStartPrompt } from "@/components/title/game-start-prompt";
import {
  SaveScrollButton,
  type SaveScrollSlotData,
} from "@/components/title/save-scroll-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  formatSaveRomanLabel,
  SAVE_SLOT_NUMBERS,
} from "@/lib/validations/save";

export type SaveSlotSummary = SaveScrollSlotData;

export interface SaveSlotListProps {
  slots: SaveSlotSummary[];
  userRole: string;
}

/**
 * Interactive 2-step Save Slot Selection (`SAVE I` – `SAVE V` scrolls) ->
 * `< GAME START >` confirmation flow on the Pixel Dark Fantasy Title Screen.
 */
export function SaveSlotList({ slots, userRole }: SaveSlotListProps) {
  const router = useRouter();
  const [selectedSlotNumber, setSelectedSlotNumber] = React.useState<
    number | null
  >(null);
  const [isStarting, setIsStarting] = React.useState(false);
  const [deleteTarget, setDeleteTarget] =
    React.useState<SaveSlotSummary | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const slotByNumber = React.useMemo(() => {
    const map = new Map<number, SaveSlotSummary>();
    for (const slot of slots) {
      map.set(slot.slotNumber, slot);
    }
    return map;
  }, [slots]);

  const selectedSlot =
    selectedSlotNumber !== null
      ? slotByNumber.get(selectedSlotNumber)
      : undefined;

  async function handleConfirmGameStart() {
    if (selectedSlotNumber === null) return;
    setErrorMessage(null);

    if (selectedSlot) {
      router.push(`/play/${selectedSlot.id}`);
      return;
    }

    setIsStarting(true);
    try {
      const result = await startSaveSlotAction({
        slotNumber: selectedSlotNumber,
      });
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }
      router.push(`/play/${result.saveSlotId}`);
      router.refresh();
    } catch {
      setErrorMessage("Unable to initialize Save Slot. Please try again.");
    } finally {
      setIsStarting(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setErrorMessage(null);
    setIsDeleting(true);
    try {
      const result = await deleteSaveSlotAction({
        saveSlotId: deleteTarget.id,
      });
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }
      if (selectedSlotNumber === deleteTarget.slotNumber) {
        setSelectedSlotNumber(null);
      }
      setDeleteTarget(null);
      router.refresh();
    } catch {
      setErrorMessage("Unable to delete Save Slot right now. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  }

  if (selectedSlotNumber !== null) {
    return (
      <GameStartPrompt
        slotLabel={formatSaveRomanLabel(selectedSlotNumber).toUpperCase()}
        characterName={selectedSlot?.characterName}
        hasCompletedIntro={selectedSlot?.hasCompletedIntro ?? false}
        isEmpty={!selectedSlot}
        isStarting={isStarting}
        errorMessage={errorMessage}
        onStart={handleConfirmGameStart}
        onBack={() => {
          setErrorMessage(null);
          setSelectedSlotNumber(null);
        }}
      />
    );
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 pb-6 sm:px-8">
      {userRole === "GAME_MASTER" && (
        <div className="mb-4 flex items-center gap-3 rounded-lg border border-phantomite/45 bg-black/70 px-3.5 py-2 text-xs text-[#f3efe6] backdrop-blur-xs">
          <ShieldIcon
            aria-hidden="true"
            className="size-4 shrink-0 text-phantomite"
          />
          <span>Signed in as Game Master (Save Slots test mode).</span>
          <Button asChild variant="secondary" size="xs">
            <Link href="/gm">GM Console</Link>
          </Button>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-destructive/60 bg-black/80 px-4 py-2 text-xs text-destructive"
        >
          {errorMessage}
        </div>
      )}

      <div
        aria-label="Choose 1 of 5 Save Slots"
        className="mx-auto grid w-full max-w-5xl grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5 md:gap-5"
      >
        {SAVE_SLOT_NUMBERS.map((slotNumber) => (
          <SaveScrollButton
            key={slotNumber}
            slotNumber={slotNumber}
            slot={slotByNumber.get(slotNumber)}
            onSelect={(num) => {
              setErrorMessage(null);
              setSelectedSlotNumber(num);
            }}
            onRequestDelete={(slot) => setDeleteTarget(slot)}
          />
        ))}
      </div>

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !isDeleting) {
            setDeleteTarget(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Delete{" "}
              {deleteTarget
                ? formatSaveRomanLabel(deleteTarget.slotNumber)
                : "Save Slot"}
              ?
            </DialogTitle>
            <DialogDescription>
              The save slot for{" "}
              <strong className="text-foreground">
                {deleteTarget?.characterName.trim() || "(Unnamed)"}
              </strong>{" "}
              (Lv.{deleteTarget?.level ?? 1}) will be removed from your active
              list. All character logs, inventory, and quests will be safely
              archived in{" "}
              <strong className="text-foreground">SaveDeletionLog</strong> for
              Game Master inspection.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isDeleting}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
            >
              {isDeleting ? "Deleting..." : "Confirm Delete Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
