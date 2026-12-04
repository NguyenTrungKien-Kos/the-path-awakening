"use client";

import {
  CheckCircle2Icon,
  CoinsIcon,
  LockIcon,
  ScrollTextIcon,
  SparklesIcon,
} from "lucide-react";
import type { PathwayType, QuestStatus } from "@/generated/prisma/enums";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { formatMapDisplayName } from "@/lib/validations/save";

export interface QuestPanelEntry {
  saveQuestId: string;
  code: string;
  sortOrder: number;
  type: "MAIN" | "SIDE";
  title: string;
  summary: string;
  description: string;
  giverNpcCode: string;
  turnInNpcCode: string;
  minLevel: number;
  targetCount: number;
  targetMap: string | null;
  rewardCoin: number;
  rewardExp: number;
  rewardTitle: string | null;
  status: QuestStatus;
  progress: number;
}

export interface QuestPanelProps {
  open: boolean;
  quests: readonly QuestPanelEntry[];
  playerPathway: PathwayType;
  onClose: () => void;
}

const STATUS_BADGE_MAP: Readonly<
  Record<QuestStatus, { label: string; className: string }>
> = {
  LOCKED: {
    label: "Chưa mở khóa",
    className: "border-border bg-muted/40 text-muted-foreground",
  },
  AVAILABLE: {
    label: "Sẵn sàng nhận",
    className: "border-primary/50 bg-primary/15 text-primary",
  },
  IN_PROGRESS: {
    label: "Đang thực hiện",
    className: "border-sky-500/50 bg-sky-500/15 text-sky-300",
  },
  READY_TO_TURN_IN: {
    label: "Sẵn sàng trả",
    className: "border-emerald-500/50 bg-emerald-500/15 text-emerald-300",
  },
  COMPLETED: {
    label: "Hoàn thành",
    className: "border-emerald-500/40 bg-emerald-500/10 text-emerald-400",
  },
};

function QuestCard({ quest }: { quest: QuestPanelEntry }) {
  const statusInfo = STATUS_BADGE_MAP[quest.status];
  const isLocked = quest.status === "LOCKED";
  const isCompleted = quest.status === "COMPLETED";

  return (
    <li
      className={cn(
        "rounded-xl border p-3 transition-colors",
        isLocked
          ? "border-border/50 bg-muted/20 opacity-70"
          : isCompleted
            ? "border-emerald-500/30 bg-emerald-500/5"
            : "border-border bg-background/70",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-primary">
              {quest.code}
            </span>
            <h4 className="font-semibold text-foreground">{quest.title}</h4>
          </div>
          <p className="text-xs text-muted-foreground">{quest.summary}</p>
        </div>

        <Badge variant="outline" className={cn("text-xs", statusInfo.className)}>
          {isLocked && <LockIcon aria-hidden="true" className="mr-1 size-3" />}
          {isCompleted && (
            <CheckCircle2Icon aria-hidden="true" className="mr-1 size-3" />
          )}
          <span>{statusInfo.label}</span>
        </Badge>
      </div>

      {!isLocked && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2 text-xs">
          <div className="flex flex-wrap items-center gap-3 font-mono text-muted-foreground">
            <span>
              Tiến độ:{" "}
              <strong className="text-foreground">
                {Math.min(quest.progress, quest.targetCount)}/{quest.targetCount}
              </strong>
            </span>
            {quest.targetMap && (
              <span>Khu vực: {formatMapDisplayName(quest.targetMap)}</span>
            )}
            <span>Lv.{quest.minLevel}+</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono">
            {quest.rewardCoin > 0 && (
              <span className="flex items-center gap-1 text-primary">
                <CoinsIcon aria-hidden="true" className="size-3" />
                {quest.rewardCoin}
              </span>
            )}
            {quest.rewardExp > 0 && (
              <span className="text-sky-400">+{quest.rewardExp} EXP</span>
            )}
            {quest.rewardTitle && (
              <Badge variant="outline" className="text-[10px] text-primary">
                {quest.rewardTitle}
              </Badge>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

/**
 * Quest panel displaying Main Quests (`MQ1`–`MQ7`) in the upper half and
 * accepted Side Quests (`SQ1`–`SQ4`) automatically synced in the lower half.
 */
export function QuestPanel({
  open,
  quests,
  playerPathway,
  onClose,
}: QuestPanelProps) {
  const orderedQuests = [...quests].sort((a, b) => a.sortOrder - b.sortOrder);
  const mainQuests = orderedQuests.filter((quest) => quest.type === "MAIN");
  const acceptedSideQuests = orderedQuests.filter(
    (quest) =>
      quest.type === "SIDE" &&
      (quest.status === "IN_PROGRESS" ||
        quest.status === "READY_TO_TURN_IN" ||
        quest.status === "COMPLETED"),
  );
  const availableSideCount = orderedQuests.filter(
    (quest) => quest.type === "SIDE" && quest.status === "AVAILABLE",
  ).length;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose();
        }
      }}
    >
      <DialogContent className="border-primary/30 bg-card/95 sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg text-foreground">
            <ScrollTextIcon aria-hidden="true" className="size-5 text-primary" />
            <span>Nhật Ký Nhiệm Vụ (Quest)</span>
          </DialogTitle>
          <DialogDescription>
            Theo dõi chuỗi nhiệm vụ cốt truyện Shivering Candle ở nửa trên và các
            nhiệm vụ phụ đã nhận ở nửa dưới.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[70vh] space-y-5 overflow-y-auto pr-1">
          {/* Upper half: Main Quests */}
          <section aria-labelledby="main-quests-heading" className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3
                id="main-quests-heading"
                className="text-sm font-bold tracking-wide text-primary uppercase"
              >
                Nhiệm Vụ Chính (Main Quests)
              </h3>
              <Badge variant="outline" className="font-mono text-xs">
                {mainQuests.filter((q) => q.status === "COMPLETED").length}/
                {mainQuests.length} hoàn thành
              </Badge>
            </div>

            {playerPathway === "NONE" && (
              <div className="flex items-center gap-2 rounded-xl border border-primary/40 bg-primary/10 px-3 py-2.5 text-xs text-foreground">
                <SparklesIcon
                  aria-hidden="true"
                  className="size-4 shrink-0 text-primary"
                />
                <span>
                  Hãy nói chuyện với <strong>Già Làng</strong> (dưới mũi tên đỏ) để
                  thức tỉnh Pathway Spark và mở khóa <strong>MQ1</strong>.
                </span>
              </div>
            )}

            {mainQuests.length === 0 ? (
              <p className="rounded-xl border border-border bg-muted/30 p-4 text-center text-sm text-muted-foreground">
                Chưa có dữ liệu Nhiệm vụ chính.
              </p>
            ) : (
              <ul className="space-y-2">
                {mainQuests.map((quest) => (
                  <QuestCard key={quest.saveQuestId} quest={quest} />
                ))}
              </ul>
            )}
          </section>

          {/* Lower half: Accepted Side Quests */}
          <section
            aria-labelledby="side-quests-heading"
            className="space-y-2.5 border-t border-border pt-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3
                id="side-quests-heading"
                className="text-sm font-bold tracking-wide text-foreground uppercase"
              >
                Nhiệm Vụ Phụ Đã Nhận (Side Quests)
              </h3>
              {availableSideCount > 0 && (
                <Badge variant="secondary" className="text-xs">
                  {availableSideCount} nhiệm vụ phụ mới từ NPC
                </Badge>
              )}
            </div>

            {acceptedSideQuests.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-muted/25 p-4 text-center text-sm text-muted-foreground">
                Chưa nhận nhiệm vụ phụ nào. Trò chuyện với các NPC trong làng để
                nhận thêm nhiệm vụ rèn luyện cấp độ.
              </div>
            ) : (
              <ul className="space-y-2">
                {acceptedSideQuests.map((quest) => (
                  <QuestCard key={quest.saveQuestId} quest={quest} />
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="flex justify-end border-t border-border pt-3">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Đóng
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
