"use client";

import { ArchiveIcon, PackageIcon, ScrollTextIcon } from "lucide-react";
import type { PathwayType } from "@/generated/prisma/enums";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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

const PATHWAY_BADGE_MAP: Record<
  string,
  {
    label: string;
    variant: "secondary" | "flamus" | "aquamus" | "bloomus";
  }
> = {
  NONE: { label: "Chưa thức tỉnh", variant: "secondary" },
  FLAMUS: { label: "Flamus", variant: "flamus" },
  AQUAMUS: { label: "Aquamus", variant: "aquamus" },
  BLOOMUS: { label: "Bloomus", variant: "bloomus" },
};

const QUEST_STATUS_LABELS: Record<string, string> = {
  LOCKED: "Chưa mở",
  AVAILABLE: "Có thể nhận",
  IN_PROGRESS: "Đang làm",
  READY_TO_TURN_IN: "Chờ trả",
  COMPLETED: "Hoàn thành",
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
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <ArchiveIcon aria-hidden="true" className="size-5 text-destructive" />
            <DialogTitle>
              Snapshot Save Đã Xóa:{" "}
              {snapshot?.characterName || log.characterName || "(Chưa đặt tên)"}
            </DialogTitle>
            <Badge variant="outline" className="font-mono">
              {formatSaveRomanLabel(snapshot?.slotNumber ?? log.slotNumber)}
            </Badge>
            <Badge variant={pathwayInfo.variant}>{pathwayInfo.label}</Badge>
          </div>
          <DialogDescription>
            Tài khoản: <strong className="text-foreground">{log.ownerName}</strong>{" "}
            ({log.ownerEmail}) · Xóa lúc{" "}
            {new Date(log.deletedAt).toLocaleString("vi-VN")}
          </DialogDescription>
        </DialogHeader>

        {!snapshot ? (
          <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
            Dữ liệu snapshotJson không đầy đủ để hiển thị chi tiết.
          </div>
        ) : (
          <div className="space-y-5">
            {/* Core Stats */}
            <dl className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
              <div className="rounded-lg border border-border bg-muted/40 px-3 py-2">
                <dt className="text-muted-foreground">Cấp độ &amp; EXP</dt>
                <dd className="mt-0.5 font-mono font-semibold text-foreground">
                  Lv.{snapshot.level} ({snapshot.exp} EXP)
                </dd>
              </div>
              <div className="rounded-lg border border-border bg-muted/40 px-3 py-2">
                <dt className="text-muted-foreground">Coin</dt>
                <dd className="mt-0.5 font-mono font-semibold text-primary">
                  {snapshot.coin} Coin
                </dd>
              </div>
              <div className="rounded-lg border border-border bg-muted/40 px-3 py-2">
                <dt className="text-muted-foreground">HP / Mana</dt>
                <dd className="mt-0.5 font-mono font-semibold text-foreground">
                  {snapshot.hp}/{snapshot.maxHp} · {snapshot.mana}/
                  {snapshot.maxMana}
                </dd>
              </div>
              <div className="rounded-lg border border-border bg-muted/40 px-3 py-2">
                <dt className="text-muted-foreground">ATK / DEF gốc</dt>
                <dd className="mt-0.5 font-mono font-semibold text-foreground">
                  {snapshot.baseAtk} / {snapshot.baseDef}
                </dd>
              </div>
              <div className="rounded-lg border border-border bg-muted/40 px-3 py-2">
                <dt className="text-muted-foreground">Vị trí cuối</dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  {formatMapDisplayName(snapshot.currentMap)}
                </dd>
              </div>
              <div className="rounded-lg border border-border bg-muted/40 px-3 py-2">
                <dt className="text-muted-foreground">Thời gian chơi</dt>
                <dd className="mt-0.5 font-mono font-semibold text-foreground">
                  {formatPlayTime(snapshot.playTimeSeconds)}
                </dd>
              </div>
              <div className="col-span-2 rounded-lg border border-border bg-muted/40 px-3 py-2">
                <dt className="text-muted-foreground">Danh hiệu &amp; Thanh tẩy</dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  {snapshot.title ? `"${snapshot.title}"` : "Chưa có danh hiệu"}{" "}
                  ·{" "}
                  {snapshot.isWorldPurified
                    ? "Đã thanh tẩy Đền Cổ"
                    : "Chưa thanh tẩy"}
                </dd>
              </div>
            </dl>

            {/* Inventory snapshot */}
            <section aria-label="Trang bị và túi đồ lúc xóa" className="space-y-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <PackageIcon aria-hidden="true" className="size-4 text-primary" />
                <span>Trang bị &amp; Túi đồ ({snapshot.inventories.length})</span>
              </h3>

              {snapshot.inventories.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Túi đồ trống lúc xóa Save.
                </p>
              ) : (
                <ul className="grid gap-2 sm:grid-cols-2">
                  {snapshot.inventories.map((inv, index) => (
                    <li
                      key={`${inv.itemSlug}-${inv.infusedPathway}-${index}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border/80 bg-muted/35 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">
                          {inv.itemName || inv.itemSlug}{" "}
                          <span className="font-mono text-muted-foreground">
                            ×{inv.quantity}
                          </span>
                        </p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          {inv.itemSlug}
                          {inv.infusedPathway !== "NONE"
                            ? ` · Hàn ${inv.infusedPathway}`
                            : ""}
                        </p>
                      </div>
                      {inv.isEquipped && (
                        <Badge variant="bloomus" className="shrink-0 text-[10px]">
                          Đang mặc
                        </Badge>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Quest snapshot */}
            <section aria-label="Tiến độ nhiệm vụ lúc xóa" className="space-y-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <ScrollTextIcon
                  aria-hidden="true"
                  className="size-4 text-aquamus"
                />
                <span>Nhiệm vụ đã ghi nhận ({snapshot.quests.length})</span>
              </h3>

              {snapshot.quests.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Chưa có tiến độ nhiệm vụ.
                </p>
              ) : (
                <ul className="grid gap-2 sm:grid-cols-2">
                  {snapshot.quests.map((quest) => (
                    <li
                      key={quest.questCode}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border/80 bg-muted/35 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">
                          <span className="font-mono text-primary">
                            {quest.questCode}
                          </span>{" "}
                          {quest.questTitle}
                        </p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          Tiến độ: {quest.progress}
                        </p>
                      </div>
                      <Badge
                        variant={
                          quest.status === "COMPLETED" ? "bloomus" : "outline"
                        }
                        className="shrink-0 text-[10px]"
                      >
                        {QUEST_STATUS_LABELS[quest.status] ?? quest.status}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
