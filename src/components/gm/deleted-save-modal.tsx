"use client";

import { ArchiveIcon, PackageIcon, ScrollTextIcon } from "lucide-react";
import type { PathwayType } from "@/generated/prisma/enums";
import {
  GM_BANNER_MODAL_STYLE,
  GM_DIALOG_CONTENT_CLASS,
  GM_MOBILE_FRAME_CLASS,
  GM_PARCHMENT_INSET_CLASS,
  GmModalHeader,
  GmTag,
  type GmTagTone,
} from "@/components/gm/gm-ui";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { GamePanel } from "@/components/ui/tiny-swords";
import { cn } from "@/lib/utils";
import { parseDeletionSnapshot } from "@/lib/validations/gm";
import {
  formatMapDisplayName,
  formatPlayTime,
  formatSaveRomanLabel,
} from "@/lib/validations/save";

export interface DeletedSaveLogEntry {
  id: string;
  slotNumber: number;
  characterName: string;
  pathway: PathwayType;
  level: number;
  coin: number;
  title: string | null;
  deletedAt: string;
  ownerName: string;
  ownerEmail: string;
  snapshotJson: unknown;
}

export interface DeletedSaveModalProps {
  open: boolean;
  log: DeletedSaveLogEntry | null;
  onOpenChange: (open: boolean) => void;
}

const PATHWAY_BADGE_MAP: Record<string, { label: string; tone: GmTagTone }> = {
  NONE: { label: "Unawakened", tone: "neutral" },
  FLAMUS: { label: "Flamus", tone: "red" },
  AQUAMUS: { label: "Aquamus", tone: "blue" },
  BLOOMUS: { label: "Bloomus", tone: "green" },
};

const QUEST_STATUS_LABELS: Record<string, string> = {
  LOCKED: "Locked",
  AVAILABLE: "Available",
  IN_PROGRESS: "In Progress",
  READY_TO_TURN_IN: "Ready",
  COMPLETED: "Completed",
};

export function DeletedSaveModal({
  open,
  log,
  onOpenChange,
}: DeletedSaveModalProps) {
  if (!log) {
    return null;
  }

  const snapshot = parseDeletionSnapshot(log.snapshotJson);
  const pathwayInfo =
    PATHWAY_BADGE_MAP[snapshot?.pathway ?? log.pathway] ??
    PATHWAY_BADGE_MAP.NONE;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className={cn(GM_DIALOG_CONTENT_CLASS, "sm:max-w-3xl")}
      >
        <GamePanel
          variant="banner"
          scale="sm"
          className={cn(
            GM_MOBILE_FRAME_CLASS,
            "w-full drop-shadow-[0_24px_48px_rgba(0,0,0,0.9)]",
          )}
          style={GM_BANNER_MODAL_STYLE}
        >
          <div className="space-y-4">
            <GmModalHeader
              ribbonColor="red"
              icon={<ArchiveIcon className="size-4" />}
              title={`Deleted Save Snapshot: ${
                snapshot?.characterName || log.characterName || "(Unnamed)"
              }`}
              extra={
                <>
                  <GmTag surface="light" tone="neutral" className="font-mono">
                    {formatSaveRomanLabel(snapshot?.slotNumber ?? log.slotNumber)}
                  </GmTag>
                  <GmTag surface="light" tone={pathwayInfo.tone}>
                    {pathwayInfo.label}
                  </GmTag>
                </>
              }
              description={
                <>
                  Account: <strong className="text-[#2d1b0e]">{log.ownerName}</strong>{" "}
                  ({log.ownerEmail}) · Deleted at{" "}
                  {new Date(log.deletedAt).toLocaleString("en-US")}
                </>
              }
            />

            {!snapshot ? (
              <div
                className={cn(
                  GM_PARCHMENT_INSET_CLASS,
                  "p-4 text-sm text-[#4f3416]",
                )}
              >
                The snapshotJson payload is incomplete for detailed inspection.
              </div>
            ) : (
              <div className="space-y-4">
                {/* Core Stats */}
                <dl className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
                  <div className={cn(GM_PARCHMENT_INSET_CLASS, "px-3 py-2")}>
                    <dt className="font-medium text-[#5c3d1c]">
                      Level &amp; EXP
                    </dt>
                    <dd className="mt-0.5 font-mono font-bold text-[#2d1b0e]">
                      Lv.{snapshot.level} ({snapshot.exp} EXP)
                    </dd>
                  </div>
                  <div className={cn(GM_PARCHMENT_INSET_CLASS, "px-3 py-2")}>
                    <dt className="font-medium text-[#5c3d1c]">Coin</dt>
                    <dd className="mt-0.5 font-mono font-bold text-[#8a4f0a]">
                      {snapshot.coin} Coin
                    </dd>
                  </div>
                  <div className={cn(GM_PARCHMENT_INSET_CLASS, "px-3 py-2")}>
                    <dt className="font-medium text-[#5c3d1c]">HP / Mana</dt>
                    <dd className="mt-0.5 font-mono font-bold text-[#2d1b0e]">
                      {snapshot.hp}/{snapshot.maxHp} · {snapshot.mana}/
                      {snapshot.maxMana}
                    </dd>
                  </div>
                  <div className={cn(GM_PARCHMENT_INSET_CLASS, "px-3 py-2")}>
                    <dt className="font-medium text-[#5c3d1c]">
                      Base ATK / DEF
                    </dt>
                    <dd className="mt-0.5 font-mono font-bold text-[#2d1b0e]">
                      {snapshot.baseAtk} / {snapshot.baseDef}
                    </dd>
                  </div>
                  <div className={cn(GM_PARCHMENT_INSET_CLASS, "px-3 py-2")}>
                    <dt className="font-medium text-[#5c3d1c]">Last Location</dt>
                    <dd className="mt-0.5 font-bold text-[#2d1b0e]">
                      {formatMapDisplayName(snapshot.currentMap)}
                    </dd>
                  </div>
                  <div className={cn(GM_PARCHMENT_INSET_CLASS, "px-3 py-2")}>
                    <dt className="font-medium text-[#5c3d1c]">Play Time</dt>
                    <dd className="mt-0.5 font-mono font-bold text-[#2d1b0e]">
                      {formatPlayTime(snapshot.playTimeSeconds)}
                    </dd>
                  </div>
                  <div
                    className={cn(
                      GM_PARCHMENT_INSET_CLASS,
                      "col-span-2 px-3 py-2",
                    )}
                  >
                    <dt className="font-medium text-[#5c3d1c]">
                      Title &amp; Purification
                    </dt>
                    <dd className="mt-0.5 font-bold text-[#2d1b0e]">
                      {snapshot.title ? `"${snapshot.title}"` : "No title yet"}{" "}
                      ·{" "}
                      {snapshot.isWorldPurified
                        ? "Ancient Temple Purified"
                        : "Not purified"}
                    </dd>
                  </div>
                </dl>

                {/* Inventory snapshot */}
                <section
                  aria-label="Inventory at deletion"
                  className="space-y-2"
                >
                  <h3 className="flex items-center gap-2 text-sm font-bold text-[#2d1b0e]">
                    <PackageIcon
                      aria-hidden="true"
                      className="size-4 text-[#8a4f0a]"
                    />
                    <span>
                      Equipment &amp; Inventory ({snapshot.inventories.length})
                    </span>
                  </h3>

                  {snapshot.inventories.length === 0 ? (
                    <p className="text-xs text-[#5c3d1c]">
                      Inventory was empty when deleted.
                    </p>
                  ) : (
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {snapshot.inventories.map((inv, index) => (
                        <li
                          key={`${inv.itemSlug}-${inv.infusedPathway}-${index}`}
                          className={cn(
                            GM_PARCHMENT_INSET_CLASS,
                            "flex items-center justify-between gap-2 px-3 py-2 text-xs",
                          )}
                        >
                          <div className="min-w-0">
                            <p className="truncate font-bold text-[#2d1b0e]">
                              {inv.itemName || inv.itemSlug}{" "}
                              <span className="font-mono text-[#5c3d1c]">
                                ×{inv.quantity}
                              </span>
                            </p>
                            <p className="font-mono text-[11px] text-[#5c3d1c]">
                              {inv.itemSlug}
                              {inv.infusedPathway !== "NONE"
                                ? ` · Infused ${inv.infusedPathway}`
                                : ""}
                            </p>
                          </div>
                          {inv.isEquipped && (
                            <GmTag
                              surface="light"
                              tone="green"
                              className="text-[10px]"
                            >
                              Equipped
                            </GmTag>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                {/* Quest snapshot */}
                <section
                  aria-label="Quest progress at deletion"
                  className="space-y-2"
                >
                  <h3 className="flex items-center gap-2 text-sm font-bold text-[#2d1b0e]">
                    <ScrollTextIcon
                      aria-hidden="true"
                      className="size-4 text-[#1f568d]"
                    />
                    <span>Recorded Quests ({snapshot.quests.length})</span>
                  </h3>

                  {snapshot.quests.length === 0 ? (
                    <p className="text-xs text-[#5c3d1c]">
                      No quest progress recorded.
                    </p>
                  ) : (
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {snapshot.quests.map((quest) => (
                        <li
                          key={quest.questCode}
                          className={cn(
                            GM_PARCHMENT_INSET_CLASS,
                            "flex items-center justify-between gap-2 px-3 py-2 text-xs",
                          )}
                        >
                          <div className="min-w-0">
                            <p className="truncate font-bold text-[#2d1b0e]">
                              <span className="font-mono text-[#8a4f0a]">
                                {quest.questCode}
                              </span>{" "}
                              {quest.questTitle}
                            </p>
                            <p className="font-mono text-[11px] text-[#5c3d1c]">
                              Progress: {quest.progress}
                            </p>
                          </div>
                          <GmTag
                            surface="light"
                            tone={
                              quest.status === "COMPLETED" ? "green" : "neutral"
                            }
                            className="text-[10px]"
                          >
                            {QUEST_STATUS_LABELS[quest.status] ?? quest.status}
                          </GmTag>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            )}
          </div>
        </GamePanel>
      </DialogContent>
    </Dialog>
  );
}
