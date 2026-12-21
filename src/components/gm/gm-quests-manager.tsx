"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CoinsIcon,
  LockIcon,
  PencilIcon,
  PlusIcon,
  ScrollTextIcon,
  SearchIcon,
  SparklesIcon,
  Trash2Icon,
} from "lucide-react";
import {
  createSideQuestAction,
  deleteSideQuestAction,
  updateGmQuestAction,
} from "@/app/actions/gm-quest-actions";
import type { QuestType } from "@/generated/prisma/enums";
import { useGmTheme } from "@/components/gm/gm-theme";
import {
  getGmThemeClasses,
  GM_BANNER_MODAL_STYLE,
  GM_DIALOG_CONTENT_CLASS,
  GM_MODAL_ERROR_CLASS,
  GM_PARCHMENT_INPUT_CLASS,
  GM_PARCHMENT_INSET_CLASS,
  GM_PARCHMENT_LABEL_CLASS,
  GM_PARCHMENT_SELECT_CONTENT_CLASS,
  GM_PARCHMENT_SELECT_ITEM_CLASS,
  GM_PARCHMENT_SELECT_TRIGGER_CLASS,
  GM_PARCHMENT_TEXTAREA_CLASS,
  GmActionButton,
  GmConfirmDialog,
  GmFeedbackBanner,
  GmModalHeader,
  GmTag,
} from "@/components/gm/gm-ui";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { GamePanel } from "@/components/ui/tiny-swords";
import { cn } from "@/lib/utils";
import { VALID_MAP_IDS } from "@/lib/validations/gameplay";
import {
  buildGmQuestsHref,
  GM_NPC_CODES,
  GM_NPC_LABELS,
  GM_QUEST_OBJECTIVE_TYPES,
  type GmQuestTypeFilter,
} from "@/lib/validations/gm";
import { formatMapDisplayName } from "@/lib/validations/save";
import { MAX_SEARCH_QUERY_LENGTH } from "@/lib/validations/search-params";

export interface GmQuestRow {
  id: string;
  code: string;
  sortOrder: number;
  type: QuestType;
  title: string;
  summary: string;
  description: string;
  giverNpcCode: string;
  turnInNpcCode: string;
  minLevel: number;
  prerequisiteQuestCode: string | null;
  objectiveType: string;
  targetSlug: string | null;
  targetCount: number;
  targetMap: string | null;
  rewardCoin: number;
  rewardExp: number;
  rewardTitle: string | null;
}

export interface GmQuestsManagerProps {
  quests: readonly GmQuestRow[];
  q: string;
  type: GmQuestTypeFilter;
}

interface QuestFormState {
  code: string;
  title: string;
  summary: string;
  description: string;
  minLevel: string;
  targetCount: string;
  rewardCoin: string;
  rewardExp: string;
  rewardTitle: string;
  giverNpcCode: (typeof GM_NPC_CODES)[number];
  turnInNpcCode: (typeof GM_NPC_CODES)[number];
  objectiveType: (typeof GM_QUEST_OBJECTIVE_TYPES)[number];
  targetSlug: string;
  targetMap: (typeof VALID_MAP_IDS)[number];
}

function createInitialQuestForm(editingQuest: GmQuestRow | null): QuestFormState {
  if (!editingQuest) {
    return {
      code: "",
      title: "",
      summary: "",
      description: "",
      minLevel: "1",
      targetCount: "5",
      rewardCoin: "60",
      rewardExp: "450",
      rewardTitle: "",
      giverNpcCode: "gareth",
      turnInNpcCode: "gareth",
      objectiveType: "KILL",
      targetSlug: "spider",
      targetMap: "east_late_night",
    };
  }

  return {
    code: editingQuest.code,
    title: editingQuest.title,
    summary: editingQuest.summary,
    description: editingQuest.description,
    minLevel: String(editingQuest.minLevel),
    targetCount: String(editingQuest.targetCount),
    rewardCoin: String(editingQuest.rewardCoin),
    rewardExp: String(editingQuest.rewardExp),
    rewardTitle: editingQuest.rewardTitle ?? "",
    giverNpcCode: (GM_NPC_CODES.includes(
      editingQuest.giverNpcCode as (typeof GM_NPC_CODES)[number],
    )
      ? editingQuest.giverNpcCode
      : "elder") as (typeof GM_NPC_CODES)[number],
    turnInNpcCode: (GM_NPC_CODES.includes(
      editingQuest.turnInNpcCode as (typeof GM_NPC_CODES)[number],
    )
      ? editingQuest.turnInNpcCode
      : "elder") as (typeof GM_NPC_CODES)[number],
    objectiveType: (GM_QUEST_OBJECTIVE_TYPES.includes(
      editingQuest.objectiveType as (typeof GM_QUEST_OBJECTIVE_TYPES)[number],
    )
      ? editingQuest.objectiveType
      : "KILL") as (typeof GM_QUEST_OBJECTIVE_TYPES)[number],
    targetSlug: editingQuest.targetSlug ?? "",
    targetMap: (VALID_MAP_IDS.includes(
      editingQuest.targetMap as (typeof VALID_MAP_IDS)[number],
    )
      ? editingQuest.targetMap
      : "east_late_night") as (typeof VALID_MAP_IDS)[number],
  };
}

function QuestEditorDialog({
  open,
  editingQuest,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  editingQuest: GmQuestRow | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (message: string) => void;
}) {
  const [form, setForm] = React.useState<QuestFormState>(() =>
    createInitialQuestForm(editingQuest),
  );
  const [error, setError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const res = editingQuest
        ? await updateGmQuestAction({
            id: editingQuest.id,
            title: form.title,
            summary: form.summary,
            description: form.description,
            minLevel: Number(form.minLevel),
            targetCount: Number(form.targetCount),
            rewardCoin: Number(form.rewardCoin),
            rewardExp: Number(form.rewardExp),
            rewardTitle: form.rewardTitle.trim() || null,
          })
        : await createSideQuestAction({
            code: form.code,
            title: form.title,
            summary: form.summary,
            description: form.description,
            minLevel: Number(form.minLevel),
            targetCount: Number(form.targetCount),
            rewardCoin: Number(form.rewardCoin),
            rewardExp: Number(form.rewardExp),
            rewardTitle: form.rewardTitle.trim() || null,
            giverNpcCode: form.giverNpcCode,
            turnInNpcCode: form.turnInNpcCode,
            objectiveType: form.objectiveType,
            targetSlug: form.targetSlug.trim() || null,
            targetMap: form.targetMap,
          });

      if (!res.ok) {
        setError(res.error);
        return;
      }

      onSaved(res.message);
      onOpenChange(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className={cn(GM_DIALOG_CONTENT_CLASS, "sm:max-w-2xl")}
      >
        <GamePanel
          variant="banner"
          scale="sm"
          className="ts-mobile-frame w-full drop-shadow-[0_24px_48px_rgba(0,0,0,0.9)]"
          style={GM_BANNER_MODAL_STYLE}
        >
          <div className="space-y-4">
            <GmModalHeader
              ribbonColor="blue"
              icon={<ScrollTextIcon className="size-4" />}
              title={
                editingQuest
                  ? `Edit Quest ${editingQuest.code}`
                  : "Create New Side Quest (SIDE)"
              }
              description={
                editingQuest
                  ? "Update description, level requirement, target count, and Coin / EXP rewards."
                  : "New side quests automatically sync into the Quest log of active saves."
              }
            />

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div role="alert" className={GM_MODAL_ERROR_CLASS}>
                  {error}
                </div>
              )}

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="gm-quest-code"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    Quest Code
                  </Label>
                  <Input
                    id="gm-quest-code"
                    value={form.code}
                    disabled={Boolean(editingQuest)}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        code: e.target.value.toUpperCase(),
                      }))
                    }
                    placeholder="SQ5"
                    required
                    className={GM_PARCHMENT_INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="gm-quest-title"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    Quest Title
                  </Label>
                  <Input
                    id="gm-quest-title"
                    value={form.title}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, title: e.target.value }))
                    }
                    placeholder="Southern Woods Patrol"
                    required
                    className={GM_PARCHMENT_INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="gm-quest-summary"
                  className={GM_PARCHMENT_LABEL_CLASS}
                >
                  Short Summary
                </Label>
                <Input
                  id="gm-quest-summary"
                  value={form.summary}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, summary: e.target.value }))
                  }
                  required
                  className={GM_PARCHMENT_INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="gm-quest-description"
                  className={GM_PARCHMENT_LABEL_CLASS}
                >
                  Detailed Description
                </Label>
                <Textarea
                  id="gm-quest-description"
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  required
                  className={GM_PARCHMENT_TEXTAREA_CLASS}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="gm-quest-min-level"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    Required Level
                  </Label>
                  <Input
                    id="gm-quest-min-level"
                    type="number"
                    min={1}
                    max={99}
                    value={form.minLevel}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, minLevel: e.target.value }))
                    }
                    className={GM_PARCHMENT_INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="gm-quest-target-count"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    Target Count
                  </Label>
                  <Input
                    id="gm-quest-target-count"
                    type="number"
                    min={1}
                    max={999}
                    value={form.targetCount}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        targetCount: e.target.value,
                      }))
                    }
                    className={GM_PARCHMENT_INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="gm-quest-coin"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    Reward Coin
                  </Label>
                  <Input
                    id="gm-quest-coin"
                    type="number"
                    min={0}
                    value={form.rewardCoin}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        rewardCoin: e.target.value,
                      }))
                    }
                    className={GM_PARCHMENT_INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="gm-quest-exp"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    Reward EXP
                  </Label>
                  <Input
                    id="gm-quest-exp"
                    type="number"
                    min={0}
                    value={form.rewardExp}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        rewardExp: e.target.value,
                      }))
                    }
                    className={GM_PARCHMENT_INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="gm-quest-reward-title"
                  className={GM_PARCHMENT_LABEL_CLASS}
                >
                  Reward Title (optional)
                </Label>
                <Input
                  id="gm-quest-reward-title"
                  value={form.rewardTitle}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      rewardTitle: e.target.value,
                    }))
                  }
                  placeholder="e.g. Nightwood Hunter"
                  className={GM_PARCHMENT_INPUT_CLASS}
                />
              </div>

              {!editingQuest && (
                <div
                  className={cn(
                    GM_PARCHMENT_INSET_CLASS,
                    "grid gap-3 p-3 sm:grid-cols-2",
                  )}
                >
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="gm-quest-giver"
                      className={GM_PARCHMENT_LABEL_CLASS}
                    >
                      Giver NPC
                    </Label>
                    <Select
                      value={form.giverNpcCode}
                      onValueChange={(value) =>
                        setForm((prev) => ({
                          ...prev,
                          giverNpcCode: value as (typeof GM_NPC_CODES)[number],
                        }))
                      }
                    >
                      <SelectTrigger
                        id="gm-quest-giver"
                        className={GM_PARCHMENT_SELECT_TRIGGER_CLASS}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent
                        className={GM_PARCHMENT_SELECT_CONTENT_CLASS}
                      >
                        {GM_NPC_CODES.map((code) => (
                          <SelectItem
                            key={code}
                            value={code}
                            className={GM_PARCHMENT_SELECT_ITEM_CLASS}
                          >
                            {GM_NPC_LABELS[code]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="gm-quest-turnin"
                      className={GM_PARCHMENT_LABEL_CLASS}
                    >
                      Turn-in NPC
                    </Label>
                    <Select
                      value={form.turnInNpcCode}
                      onValueChange={(value) =>
                        setForm((prev) => ({
                          ...prev,
                          turnInNpcCode: value as (typeof GM_NPC_CODES)[number],
                        }))
                      }
                    >
                      <SelectTrigger
                        id="gm-quest-turnin"
                        className={GM_PARCHMENT_SELECT_TRIGGER_CLASS}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent
                        className={GM_PARCHMENT_SELECT_CONTENT_CLASS}
                      >
                        {GM_NPC_CODES.map((code) => (
                          <SelectItem
                            key={code}
                            value={code}
                            className={GM_PARCHMENT_SELECT_ITEM_CLASS}
                          >
                            {GM_NPC_LABELS[code]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="gm-quest-objective"
                      className={GM_PARCHMENT_LABEL_CLASS}
                    >
                      Objective Type
                    </Label>
                    <Select
                      value={form.objectiveType}
                      onValueChange={(value) =>
                        setForm((prev) => ({
                          ...prev,
                          objectiveType:
                            value as (typeof GM_QUEST_OBJECTIVE_TYPES)[number],
                        }))
                      }
                    >
                      <SelectTrigger
                        id="gm-quest-objective"
                        className={GM_PARCHMENT_SELECT_TRIGGER_CLASS}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent
                        className={GM_PARCHMENT_SELECT_CONTENT_CLASS}
                      >
                        {GM_QUEST_OBJECTIVE_TYPES.map((objType) => (
                          <SelectItem
                            key={objType}
                            value={objType}
                            className={GM_PARCHMENT_SELECT_ITEM_CLASS}
                          >
                            {objType}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="gm-quest-map"
                      className={GM_PARCHMENT_LABEL_CLASS}
                    >
                      Target Region
                    </Label>
                    <Select
                      value={form.targetMap}
                      onValueChange={(value) =>
                        setForm((prev) => ({
                          ...prev,
                          targetMap: value as (typeof VALID_MAP_IDS)[number],
                        }))
                      }
                    >
                      <SelectTrigger
                        id="gm-quest-map"
                        className={GM_PARCHMENT_SELECT_TRIGGER_CLASS}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent
                        className={GM_PARCHMENT_SELECT_CONTENT_CLASS}
                      >
                        {VALID_MAP_IDS.map((mapId) => (
                          <SelectItem
                            key={mapId}
                            value={mapId}
                            className={GM_PARCHMENT_SELECT_ITEM_CLASS}
                          >
                            {formatMapDisplayName(mapId)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <Label
                      htmlFor="gm-quest-target-slug"
                      className={GM_PARCHMENT_LABEL_CLASS}
                    >
                      Target Slug (monster / item)
                    </Label>
                    <Input
                      id="gm-quest-target-slug"
                      value={form.targetSlug}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          targetSlug: e.target.value,
                        }))
                      }
                      placeholder="spider, snake, green-slime, forest-herb..."
                      className={GM_PARCHMENT_INPUT_CLASS}
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-2 border-t-2 border-[#8a6030]/35 pt-3">
                <GmActionButton
                  type="button"
                  variant="red"
                  size="sm"
                  onClick={() => onOpenChange(false)}
                >
                  Cancel
                </GmActionButton>
                <GmActionButton
                  type="submit"
                  variant="blue"
                  size="sm"
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? "Saving..."
                    : editingQuest
                      ? "Save Changes"
                      : "Create Side Quest"}
                </GmActionButton>
              </div>
            </form>
          </div>
        </GamePanel>
      </DialogContent>
    </Dialog>
  );
}

export function GmQuestsManager({ quests, q, type }: GmQuestsManagerProps) {
  const router = useRouter();
  const { isLight } = useGmTheme();
  const t = getGmThemeClasses(isLight);
  const [searchInput, setSearchInput] = React.useState(q);
  const [prevQ, setPrevQ] = React.useState(q);
  const searchDebounceRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  if (q !== prevQ) {
    setPrevQ(q);
    setSearchInput(q);
  }

  React.useEffect(
    () => () => {
      if (searchDebounceRef.current) {
        clearTimeout(searchDebounceRef.current);
      }
    },
    [],
  );

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingQuest, setEditingQuest] = React.useState<GmQuestRow | null>(
    null,
  );
  const [feedback, setFeedback] = React.useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [confirmDeleteQuest, setConfirmDeleteQuest] =
    React.useState<GmQuestRow | null>(null);

  const clearSearchTimer = () => {
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
      searchDebounceRef.current = null;
    }
  };

  const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextValue = event.target.value;
    setSearchInput(nextValue);
    clearSearchTimer();
    searchDebounceRef.current = setTimeout(() => {
      router.push(buildGmQuestsHref({ q: nextValue, type }));
    }, 320);
  };

  const handleFilterSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearSearchTimer();
    router.push(buildGmQuestsHref({ q: searchInput, type }));
  };

  const handleSaved = (message: string) => {
    setFeedback({ kind: "success", text: message });
    router.refresh();
  };

  const handleRequestDeleteSideQuest = (quest: GmQuestRow) => {
    if (quest.type !== "SIDE") {
      setFeedback({
        kind: "error",
        text: `Cannot delete main storyline quest ${quest.code} (MAIN).`,
      });
      return;
    }
    setConfirmDeleteQuest(quest);
  };

  const handleConfirmDeleteSideQuest = async () => {
    if (!confirmDeleteQuest) {
      return;
    }
    const targetQuest = confirmDeleteQuest;
    setDeletingId(targetQuest.id);
    setFeedback(null);
    try {
      const res = await deleteSideQuestAction({ id: targetQuest.id });
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      setFeedback({ kind: "success", text: res.message });
      router.refresh();
    } finally {
      setDeletingId(null);
      setConfirmDeleteQuest(null);
    }
  };

  return (
    <div className="space-y-4">
      {feedback && (
        <GmFeedbackBanner kind={feedback.kind} text={feedback.text} />
      )}

      <GamePanel
        variant={t.toolbarVariant}
        scale="sm"
        className="ts-mobile-frame drop-shadow-[0_10px_22px_rgba(0,0,0,0.32)]"
        style={t.toolbarStyle}
      >
        <div className="flex flex-col gap-2 px-1 md:gap-3">
          <div className="flex items-center justify-between gap-2">
            <p className={cn(t.toolbarMetaMonoClass, "min-w-0 truncate")}>
              Showing {quests.length} quests
            </p>
            <GmActionButton
              type="button"
              variant="blue"
              size="sm"
              className="h-8 shrink-0 whitespace-nowrap md:h-9"
              icon={<PlusIcon aria-hidden="true" className="size-3.5" />}
              onClick={() => {
                setEditingQuest(null);
                setDialogOpen(true);
              }}
            >
              Create Side Quest (SIDE)
            </GmActionButton>
          </div>

          <form
            action="/gm/quests"
            method="get"
            onSubmit={handleFilterSubmit}
            className="grid grid-cols-[minmax(0,1fr)_120px] items-end gap-2 md:grid-cols-[1fr_200px] md:gap-3"
          >
            <div className="flex min-w-0 flex-col gap-1.5">
              <Label
                htmlFor="gm-quests-search"
                className={cn(t.labelClass, "truncate")}
              >
                Search quests
              </Label>
              <div className="relative">
                <SearchIcon
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 md:left-3",
                    t.searchIconClass,
                  )}
                />
                <Input
                  id="gm-quests-search"
                  name="q"
                  type="search"
                  maxLength={MAX_SEARCH_QUERY_LENGTH}
                  value={searchInput}
                  onChange={handleSearchChange}
                  placeholder="MQ/SQ code, title, or description..."
                  className={cn(t.inputClass, "h-9 pl-8 md:pl-9")}
                />
              </div>
            </div>

            <div className="flex min-w-0 flex-col gap-1.5">
              <Label
                htmlFor="gm-quests-type"
                className={cn(t.labelClass, "truncate")}
              >
                Quest Type
              </Label>
              <div>
                <Select
                  value={type}
                  onValueChange={(nextType) => {
                    clearSearchTimer();
                    router.push(
                      buildGmQuestsHref({
                        q: searchInput,
                        type: nextType as GmQuestTypeFilter,
                      }),
                    );
                  }}
                >
                  <SelectTrigger
                    id="gm-quests-type"
                    className={cn(
                      t.selectTriggerClass,
                      "data-[size=default]:h-9 px-2 md:px-3",
                    )}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className={t.selectContentClass}>
                    <SelectItem value="ALL" className={t.selectItemClass}>
                      All (Main &amp; Side)
                    </SelectItem>
                    <SelectItem value="MAIN" className={t.selectItemClass}>
                      Main Story (MAIN)
                    </SelectItem>
                    <SelectItem value="SIDE" className={t.selectItemClass}>
                      Side Quest (SIDE)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </form>
        </div>
      </GamePanel>

      {quests.length === 0 ? (
        <GamePanel
          variant={t.surfaceVariant}
          scale="sm"
          className="ts-mobile-frame"
          style={t.surfaceStyle}
        >
          <p className={cn("py-10 text-center text-sm", t.mutedTextClass)}>
            No quests match the current filter.
          </p>
        </GamePanel>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {quests.map((quest) => (
            <GamePanel
              key={quest.id}
              variant={t.surfaceVariant}
              scale="sm"
              className="ts-mobile-frame flex h-full flex-col justify-between gap-3 drop-shadow-[0_10px_22px_rgba(0,0,0,0.32)]"
              style={t.surfaceStyle}
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <GmTag
                      tone={quest.type === "MAIN" ? "gold" : "blue"}
                      className="font-mono"
                    >
                      {quest.code}
                    </GmTag>
                    <GmTag tone="neutral">
                      {quest.type === "MAIN" ? "Main Quest" : "Side Quest"}
                    </GmTag>
                    <GmTag tone="neutral" className="font-mono">
                      Lv.{quest.minLevel}+
                    </GmTag>
                  </div>

                  {quest.type === "MAIN" && (
                    <GmTag tone="purple">
                      <LockIcon aria-hidden="true" className="size-3" />
                      Storyline
                    </GmTag>
                  )}
                </div>

                <h3 className={cn("text-base font-bold", t.headingTextClass)}>
                  {quest.title}
                </h3>
                <p className={cn("text-sm font-medium", t.bodyTextClass)}>
                  {quest.summary}
                </p>
                <p className={cn("text-xs leading-relaxed", t.mutedTextClass)}>
                  {quest.description}
                </p>
              </div>

              <div className={cn("space-y-3 border-t pt-3", t.dividerClass)}>
                <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                  <div className={cn(t.insetClass, "px-2.5 py-2")}>
                    <dt className={t.mutedTextClass}>Objective</dt>
                    <dd
                      className={cn(
                        "mt-0.5 font-mono font-semibold",
                        isLight ? "text-[#241409]" : "text-[#fff8ea]",
                      )}
                    >
                      {quest.objectiveType} ×{quest.targetCount}
                    </dd>
                    {(quest.targetSlug || quest.targetMap) && (
                      <p className={cn("mt-0.5 truncate text-[11px]", t.mutedTextClass)}>
                        {quest.targetSlug
                          ? quest.targetSlug
                              .split(",")
                              .map((s) => s.trim())
                              .filter(Boolean)
                              .join(", ")
                          : "—"}
                        {quest.targetMap ? ` · ${formatMapDisplayName(quest.targetMap)}` : ""}
                      </p>
                    )}
                  </div>

                  <div className={cn(t.insetClass, "px-2.5 py-2")}>
                    <dt
                      className={cn(
                        "flex items-center gap-1",
                        t.mutedTextClass,
                      )}
                    >
                      <CoinsIcon
                        aria-hidden="true"
                        className={cn(
                          "size-3",
                          isLight ? "text-[#8a4f0a]" : "text-[#f5cc66]",
                        )}
                      />
                      <span>Reward Coin</span>
                    </dt>
                    <dd className={cn("mt-0.5 font-mono", t.accentTextClass)}>
                      +{quest.rewardCoin}
                    </dd>
                  </div>

                  <div className={cn(t.insetClass, "px-2.5 py-2")}>
                    <dt
                      className={cn(
                        "flex items-center gap-1",
                        t.mutedTextClass,
                      )}
                    >
                      <SparklesIcon
                        aria-hidden="true"
                        className={cn(
                          "size-3",
                          isLight ? "text-[#1e6b3f]" : "text-[#7de696]",
                        )}
                      />
                      <span>Reward EXP</span>
                    </dt>
                    <dd
                      className={cn(
                        "mt-0.5 font-mono font-semibold",
                        isLight ? "text-[#1e6b3f]" : "text-[#9af2ae]",
                      )}
                    >
                      +{quest.rewardExp}
                    </dd>
                  </div>
                </dl>

                <div
                  className={cn(
                    "flex flex-wrap items-center justify-between gap-2 text-xs",
                    t.mutedTextClass,
                  )}
                >
                  <span>
                    NPC:{" "}
                    <strong
                      className={isLight ? "text-[#241409]" : "text-[#fff8ea]"}
                    >
                      {GM_NPC_LABELS[
                        quest.giverNpcCode as keyof typeof GM_NPC_LABELS
                      ] ?? quest.giverNpcCode}
                    </strong>
                    {quest.rewardTitle ? ` · Title: "${quest.rewardTitle}"` : ""}
                  </span>

                  <div className="flex items-center gap-1.5">
                    <GmActionButton
                      type="button"
                      variant="blue"
                      size="xs"
                      icon={
                        <PencilIcon aria-hidden="true" className="size-3" />
                      }
                      onClick={() => {
                        setEditingQuest(quest);
                        setDialogOpen(true);
                      }}
                    >
                      Edit
                    </GmActionButton>

                    {quest.type === "SIDE" && (
                      <GmActionButton
                        type="button"
                        variant="red"
                        size="xs"
                        disabled={deletingId === quest.id}
                        icon={
                          <Trash2Icon aria-hidden="true" className="size-3" />
                        }
                        onClick={() => handleRequestDeleteSideQuest(quest)}
                      >
                        Delete
                      </GmActionButton>
                    )}
                  </div>
                </div>
              </div>
            </GamePanel>
          ))}
        </div>
      )}

      <QuestEditorDialog
        key={`${editingQuest?.id ?? "new"}-${dialogOpen ? "open" : "closed"}`}
        open={dialogOpen}
        editingQuest={editingQuest}
        onOpenChange={setDialogOpen}
        onSaved={handleSaved}
      />

      <GmConfirmDialog
        open={Boolean(confirmDeleteQuest)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && deletingId === null) {
            setConfirmDeleteQuest(null);
          }
        }}
        title="Delete Side Quest"
        ribbonColor="red"
        icon={<Trash2Icon aria-hidden="true" className="size-4" />}
        description={
          confirmDeleteQuest ? (
            <>
              Confirm deleting side quest{" "}
              <strong className="font-mono text-[#2d1b0e]">
                {confirmDeleteQuest.code}
              </strong>{" "}
              &mdash; &ldquo;{confirmDeleteQuest.title}&rdquo;?
            </>
          ) : null
        }
        details={
          confirmDeleteQuest ? (
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <GmTag surface="light" tone="blue" className="font-mono">
                  {confirmDeleteQuest.code}
                </GmTag>
                <span className="font-bold text-[#241409]">
                  {confirmDeleteQuest.title}
                </span>
              </div>
              <p className="font-medium text-[#691616]">
                This side quest will be permanently removed. This action cannot
                be undone.
              </p>
            </div>
          ) : null
        }
        confirmLabel="Delete Quest"
        pendingLabel="Deleting..."
        isPending={deletingId !== null}
        onConfirm={handleConfirmDeleteSideQuest}
      />
    </div>
  );
}
