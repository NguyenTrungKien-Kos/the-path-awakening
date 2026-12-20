"use client";

import {
  CheckCircle2Icon,
  CoinsIcon,
  LockIcon,
  ScrollTextIcon,
  SparklesIcon,
  XIcon,
} from "lucide-react";
import type { PathwayType, QuestStatus } from "@/generated/prisma/enums";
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
  type GameRibbonColor,
} from "@/components/ui/tiny-swords";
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

const STATUS_RIBBON_MAP: Readonly<
  Record<QuestStatus, { label: string; color: GameRibbonColor }>
> = {
  LOCKED: { label: "Locked", color: "black" },
  AVAILABLE: { label: "Available", color: "yellow" },
  IN_PROGRESS: { label: "In Progress", color: "blue" },
  READY_TO_TURN_IN: { label: "Ready to Turn In", color: "purple" },
  COMPLETED: { label: "Completed", color: "red" },
};

function QuestCard({ quest }: { quest: QuestPanelEntry }) {
  const statusInfo = STATUS_RIBBON_MAP[quest.status];
  const isLocked = quest.status === "LOCKED";
  const isCompleted = quest.status === "COMPLETED";

  return (
    <li className={cn(isLocked && "opacity-65")}>
      <GamePanel variant="regular-paper" scale="sm" className="w-full [@media(max-height:500px)]:border-[6px]!">
        <div className="flex flex-wrap items-start justify-between gap-2 [@media(max-height:500px)]:gap-1">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2 [@media(max-height:500px)]:gap-1">
              <span className="font-mono text-xs font-bold text-[#7c3e10] [@media(max-height:500px)]:text-[10px]">
                {quest.code}
              </span>
              <h4 className="font-bold text-[#221409] [@media(max-height:500px)]:text-xs">{quest.title}</h4>
            </div>
            <p className="text-xs text-[#4f3416] [@media(max-height:500px)]:text-[10px] [@media(max-height:500px)]:leading-tight">{quest.summary}</p>
          </div>

          <GameRibbonTitle
            color={statusInfo.color}
            size="tag"
            as="span"
            className="min-h-6 text-[11px] [@media(max-height:500px)]:min-h-5 [@media(max-height:500px)]:text-[10px]"
          >
            {isLocked && <LockIcon aria-hidden="true" className="mr-1 size-3" />}
            {isCompleted && (
              <CheckCircle2Icon aria-hidden="true" className="mr-1 size-3" />
            )}
            <span>{statusInfo.label}</span>
          </GameRibbonTitle>
        </div>

        {!isLocked && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#6e4a1e]/25 pt-1.5 text-xs [@media(max-height:500px)]:mt-1.5 [@media(max-height:500px)]:gap-1.5 [@media(max-height:500px)]:pt-1">
            <div className="flex flex-wrap items-center gap-3 font-mono text-[#5a3b1a]">
              <span>
                Progress:{" "}
                <strong className="text-[#221409]">
                  {Math.min(quest.progress, quest.targetCount)}/{quest.targetCount}
                </strong>
              </span>
              {quest.targetMap && (
                <span>Region: {formatMapDisplayName(quest.targetMap)}</span>
              )}
              <span>Lv.{quest.minLevel}+</span>
            </div>

            <div className="flex flex-wrap items-center gap-2 font-mono">
              {quest.rewardCoin > 0 && (
                <span className="flex items-center gap-1 font-bold text-[#7c3e10]">
                  <CoinsIcon aria-hidden="true" className="size-3" />
                  {quest.rewardCoin}
                </span>
              )}
              {quest.rewardExp > 0 && (
                <span className="font-semibold text-[#1d4ed8]">
                  +{quest.rewardExp} EXP
                </span>
              )}
              {quest.rewardTitle && (
                <GameRibbonTitle color="yellow" size="tag" as="span" className="min-h-5 text-[10px]">
                  {quest.rewardTitle}
                </GameRibbonTitle>
              )}
            </div>
          </div>
        )}
      </GamePanel>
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
      <DialogContent
        showCloseButton={false}
        className="border-0 bg-transparent p-0 shadow-none sm:max-w-3xl [@media(max-height:500px)]:w-[min(34rem,78vw)] [@media(max-height:500px)]:max-w-[78vw] [@media(max-height:500px)]:max-h-[78dvh]"
      >
        <GamePanel
          variant="banner"
          scale="md"
          className="ts-mobile-frame w-full drop-shadow-[0_24px_48px_rgba(0,0,0,0.9)]"
        >
          <div className="space-y-4 [@media(max-height:500px)]:space-y-1.5">
            <DialogHeader>
              <div className="flex items-center justify-between gap-2">
                <DialogTitle asChild>
                  <GameRibbonTitle
                    color="blue"
                    size="small"
                    as="h2"
                    className="[@media(max-height:500px)]:min-h-6 [@media(max-height:500px)]:text-[11px]"
                  >
                    <ScrollTextIcon aria-hidden="true" className="mr-1.5 size-4 [@media(max-height:500px)]:size-3.5" />
                    <span>Quest Log</span>
                  </GameRibbonTitle>
                </DialogTitle>
                <DialogClose asChild>
                  <GameButton
                    type="button"
                    variant="red"
                    size="tiny"
                    shape="square"
                    aria-label="Close dialog"
                    className="shrink-0 [@media(max-height:500px)]:size-7"
                    icon={<XIcon aria-hidden="true" className="size-3.5" />}
                  />
                </DialogClose>
              </div>
              <DialogDescription className="text-sm text-[#4f3416] [@media(max-height:500px)]:hidden">
                Track the Shivering Candle main storyline in the upper section and
                accepted side quests below.
              </DialogDescription>
            </DialogHeader>

            <div className="ts-quest-scroll max-h-[65vh] space-y-5 overflow-y-auto pr-1 [@media(max-height:500px)]:space-y-2">
              {/* Upper half: Main Quests */}
              <section aria-labelledby="main-quests-heading" className="space-y-2.5 [@media(max-height:500px)]:space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <GameRibbonTitle
                    id="main-quests-heading"
                    color="red"
                    size="small"
                    as="h3"
                  >
                    Main Quests
                  </GameRibbonTitle>
                  <GameRibbonTitle color="black" size="tag" as="span">
                    {mainQuests.filter((q) => q.status === "COMPLETED").length}/
                    {mainQuests.length} completed
                  </GameRibbonTitle>
                </div>

                {playerPathway === "NONE" && (
                  <GamePanel variant="special-paper" scale="sm" className="w-full">
                    <div className="flex items-center gap-2 text-xs text-[#f6ecd7]">
                      <SparklesIcon
                        aria-hidden="true"
                        className="size-4 shrink-0 text-amber-300"
                      />
                      <span>
                        Speak with the <strong>Village Elder</strong> (under the red
                        arrow) to awaken your Pathway Spark and unlock{" "}
                        <strong>MQ1</strong>.
                      </span>
                    </div>
                  </GamePanel>
                )}

                {mainQuests.length === 0 ? (
                  <p className="rounded-lg border border-[#6e4a1e]/35 bg-[#f8ebc8]/60 p-4 text-center text-sm text-[#5c3d1c]">
                    No Main Quest entries available.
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
                className="space-y-2.5 border-t border-[#6e4a1e]/30 pt-4 [@media(max-height:500px)]:space-y-2 [@media(max-height:500px)]:pt-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <GameRibbonTitle
                    id="side-quests-heading"
                    color="yellow"
                    size="small"
                    as="h3"
                  >
                    Accepted Side Quests
                  </GameRibbonTitle>
                  {availableSideCount > 0 && (
                    <GameRibbonTitle color="purple" size="tag" as="span">
                      {availableSideCount} new side quest(s) from NPCs
                    </GameRibbonTitle>
                  )}
                </div>

                {acceptedSideQuests.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-[#6e4a1e]/45 bg-[#f8ebc8]/50 p-4 text-center text-sm text-[#5c3d1c]">
                    No side quests accepted yet. Talk to villagers to pick up extra
                    leveling quests.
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
          </div>
        </GamePanel>
      </DialogContent>
    </Dialog>
  );
}
