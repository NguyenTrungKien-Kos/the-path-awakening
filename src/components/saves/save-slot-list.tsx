"use client";

import * as React from "react";
import { ShieldIcon, XIcon } from "lucide-react";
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
        <GamePanel
          variant="special-paper"
          scale="sm"
          className="mb-4 drop-shadow-[0_10px_20px_rgba(0,0,0,0.7)]"
        >
          <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-[#f6ecd7]">
            <ShieldIcon
              aria-hidden="true"
              className="size-4 shrink-0 text-phantomite"
            />
            <span>Signed in as Game Master (Save Slots test mode).</span>
            <GameButton
              type="button"
              variant="blue"
              size="big"
              onClick={() => router.push("/gm")}
              className="min-h-8 text-xs tracking-wide uppercase"
            >
              GM Console
            </GameButton>
          </div>
        </GamePanel>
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
        <DialogContent
          showCloseButton={false}
          className="border-0 bg-transparent p-0 shadow-none sm:max-w-lg"
        >
          <GamePanel
            variant="special-paper"
            scale="md"
            className="w-full drop-shadow-[0_24px_48px_rgba(0,0,0,0.9)]"
          >
            <div className="flex flex-col gap-4">
              <div className="flex items-start justify-between gap-2">
                <GameRibbonTitle color="red" size="small" as="div">
                  Delete Save Slot
                </GameRibbonTitle>
                <DialogClose asChild>
                  <GameButton
                    type="button"
                    variant="red"
                    size="tiny"
                    shape="square"
                    disabled={isDeleting}
                    aria-label="Close dialog"
                    icon={<XIcon aria-hidden="true" className="size-3.5" />}
                  />
                </DialogClose>
              </div>

              <DialogHeader>
                <DialogTitle className="font-pixel-fantasy text-base tracking-wide text-[#f6ecd7]">
                  Delete{" "}
                  {deleteTarget
                    ? formatSaveRomanLabel(deleteTarget.slotNumber)
                    : "Save Slot"}
                  ?
                </DialogTitle>
                <DialogDescription className="text-sm leading-relaxed text-[#dfd4bf]">
                  The save slot for{" "}
                  <strong className="text-amber-200">
                    {deleteTarget?.characterName.trim() || "(Unnamed)"}
                  </strong>{" "}
                  (Lv.{deleteTarget?.level ?? 1}) will be removed from your
                  active list. All character logs, inventory, and quests will be
                  safely archived in{" "}
                  <strong className="text-amber-200">SaveDeletionLog</strong>{" "}
                  for Game Master inspection.
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                <GameButton
                  type="button"
                  variant="blue"
                  size="big"
                  disabled={isDeleting}
                  onClick={() => setDeleteTarget(null)}
                  className="text-xs tracking-wider uppercase"
                >
                  Cancel
                </GameButton>
                <GameButton
                  type="button"
                  variant="red"
                  size="big"
                  disabled={isDeleting}
                  onClick={handleConfirmDelete}
                  className="text-xs tracking-wider uppercase"
                >
                  {isDeleting ? "Deleting..." : "Confirm Delete Save"}
                </GameButton>
              </div>
            </div>
          </GamePanel>
        </DialogContent>
      </Dialog>
    </div>
  );
}
