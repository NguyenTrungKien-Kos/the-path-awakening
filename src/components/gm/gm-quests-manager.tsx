"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CoinsIcon,
  LockIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
      targetSlug: "shadow-wolf",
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
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {editingQuest
              ? `Chỉnh sửa nhiệm vụ ${editingQuest.code}`
              : "Tạo nhiệm vụ phụ mới (SIDE)"}
          </DialogTitle>
          <DialogDescription>
            {editingQuest
              ? "Cập nhật mô tả, cấp độ yêu cầu, số lượng mục tiêu và phần thưởng Coin / EXP."
              : "Nhiệm vụ phụ mới sẽ tự động đồng bộ vào bảng Quest của các Save đang chơi."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/40 bg-destructive/15 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="gm-quest-code">Mã nhiệm vụ</Label>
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
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gm-quest-title">Tiêu đề nhiệm vụ</Label>
              <Input
                id="gm-quest-title"
                value={form.title}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, title: e.target.value }))
                }
                placeholder="Tuần Tra Rừng Nam"
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="gm-quest-summary">Tóm tắt ngắn</Label>
            <Input
              id="gm-quest-summary"
              value={form.summary}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, summary: e.target.value }))
              }
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="gm-quest-description">Mô tả chi tiết</Label>
            <Textarea
              id="gm-quest-description"
              rows={3}
              value={form.description}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, description: e.target.value }))
              }
              required
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="gm-quest-min-level">Cấp yêu cầu</Label>
              <Input
                id="gm-quest-min-level"
                type="number"
                min={1}
                max={99}
                value={form.minLevel}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, minLevel: e.target.value }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gm-quest-target-count">Số lượng mục tiêu</Label>
              <Input
                id="gm-quest-target-count"
                type="number"
                min={1}
                max={999}
                value={form.targetCount}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, targetCount: e.target.value }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gm-quest-coin">Coin thưởng</Label>
              <Input
                id="gm-quest-coin"
                type="number"
                min={0}
                value={form.rewardCoin}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, rewardCoin: e.target.value }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gm-quest-exp">EXP thưởng</Label>
              <Input
                id="gm-quest-exp"
                type="number"
                min={0}
                value={form.rewardExp}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, rewardExp: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="gm-quest-reward-title">
              Danh hiệu thưởng (tùy chọn)
            </Label>
            <Input
              id="gm-quest-reward-title"
              value={form.rewardTitle}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, rewardTitle: e.target.value }))
              }
              placeholder="Ví dụ: Thợ Săn Bóng Đêm"
            />
          </div>

          {!editingQuest && (
            <div className="grid gap-3 rounded-lg border border-border bg-muted/40 p-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="gm-quest-giver">NPC giao nhiệm vụ</Label>
                <Select
                  value={form.giverNpcCode}
                  onValueChange={(value) =>
                    setForm((prev) => ({
                      ...prev,
                      giverNpcCode: value as (typeof GM_NPC_CODES)[number],
                    }))
                  }
                >
                  <SelectTrigger id="gm-quest-giver" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {GM_NPC_CODES.map((code) => (
                      <SelectItem key={code} value={code}>
                        {GM_NPC_LABELS[code]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="gm-quest-turnin">NPC trả nhiệm vụ</Label>
                <Select
                  value={form.turnInNpcCode}
                  onValueChange={(value) =>
                    setForm((prev) => ({
                      ...prev,
                      turnInNpcCode: value as (typeof GM_NPC_CODES)[number],
                    }))
                  }
                >
                  <SelectTrigger id="gm-quest-turnin" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {GM_NPC_CODES.map((code) => (
                      <SelectItem key={code} value={code}>
                        {GM_NPC_LABELS[code]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="gm-quest-objective">Loại mục tiêu</Label>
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
                  <SelectTrigger id="gm-quest-objective" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {GM_QUEST_OBJECTIVE_TYPES.map((objType) => (
                      <SelectItem key={objType} value={objType}>
                        {objType}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="gm-quest-map">Khu vực mục tiêu</Label>
                <Select
                  value={form.targetMap}
                  onValueChange={(value) =>
                    setForm((prev) => ({
                      ...prev,
                      targetMap: value as (typeof VALID_MAP_IDS)[number],
                    }))
                  }
                >
                  <SelectTrigger id="gm-quest-map" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {VALID_MAP_IDS.map((mapId) => (
                      <SelectItem key={mapId} value={mapId}>
                        {formatMapDisplayName(mapId)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="gm-quest-target-slug">
                  Slug mục tiêu (quái vật / vật phẩm)
                </Label>
                <Input
                  id="gm-quest-target-slug"
                  value={form.targetSlug}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, targetSlug: e.target.value }))
                  }
                  placeholder="shadow-wolf, green-slime, forest-herb..."
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Hủy
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? "Đang lưu..."
                : editingQuest
                  ? "Lưu thay đổi"
                  : "Tạo nhiệm vụ phụ"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function GmQuestsManager({ quests, q, type }: GmQuestsManagerProps) {
  const router = useRouter();
  const [searchInput, setSearchInput] = React.useState(q);
  const [prevQ, setPrevQ] = React.useState(q);
  if (q !== prevQ) {
    setPrevQ(q);
    setSearchInput(q);
  }

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingQuest, setEditingQuest] = React.useState<GmQuestRow | null>(
    null,
  );
  const [feedback, setFeedback] = React.useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  const handleFilterSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    router.push(buildGmQuestsHref({ q: searchInput, type }));
  };

  const handleSaved = (message: string) => {
    setFeedback({ kind: "success", text: message });
    router.refresh();
  };

  const handleDeleteSideQuest = async (quest: GmQuestRow) => {
    if (quest.type !== "SIDE") {
      setFeedback({
        kind: "error",
        text: `Không thể xóa nhiệm vụ chính tuyến ${quest.code} (MAIN).`,
      });
      return;
    }

    if (
      typeof window !== "undefined" &&
      !window.confirm(`Xác nhận xóa nhiệm vụ phụ ${quest.code} — "${quest.title}"?`)
    ) {
      return;
    }

    setDeletingId(quest.id);
    setFeedback(null);
    try {
      const res = await deleteSideQuestAction({ id: quest.id });
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      setFeedback({ kind: "success", text: res.message });
      router.refresh();
    } finally {
      setDeletingId(null);
    }
  };

  const hasFilters = q.trim().length > 0 || type !== "ALL";

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          className={
            feedback.kind === "error"
              ? "rounded-xl border border-destructive/40 bg-destructive/15 px-4 py-3 text-sm text-destructive"
              : "rounded-xl border border-bloomus/40 bg-bloomus/15 px-4 py-3 text-sm text-bloomus"
          }
        >
          {feedback.text}
        </div>
      )}

      <Card>
        <CardContent className="flex flex-col gap-4 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-mono text-xs text-muted-foreground">
              Hiển thị {quests.length} nhiệm vụ
            </p>

            <Button
              type="button"
              onClick={() => {
                setEditingQuest(null);
                setDialogOpen(true);
              }}
            >
              <PlusIcon aria-hidden="true" />
              <span>Tạo nhiệm vụ phụ (SIDE)</span>
            </Button>
          </div>

          <form
            action="/gm/quests"
            method="get"
            onSubmit={handleFilterSubmit}
            className="grid gap-3 md:grid-cols-[1fr_200px_auto] md:items-end"
          >
            <div className="space-y-1.5">
              <Label htmlFor="gm-quests-search">Tìm kiếm nhiệm vụ</Label>
              <div className="relative">
                <SearchIcon
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  id="gm-quests-search"
                  name="q"
                  type="search"
                  maxLength={MAX_SEARCH_QUERY_LENGTH}
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Mã MQ/SQ, tiêu đề hoặc mô tả..."
                  className="pl-9"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gm-quests-type">Loại nhiệm vụ</Label>
              <Select
                value={type}
                onValueChange={(nextType) =>
                  router.push(
                    buildGmQuestsHref({
                      q: searchInput,
                      type: nextType as GmQuestTypeFilter,
                    }),
                  )
                }
              >
                <SelectTrigger id="gm-quests-type" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Tất cả (Chính &amp; Phụ)</SelectItem>
                  <SelectItem value="MAIN">Chính tuyến (MAIN)</SelectItem>
                  <SelectItem value="SIDE">Nhiệm vụ phụ (SIDE)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="submit">Lọc</Button>
              {hasFilters && (
                <Button asChild variant="outline">
                  <Link href="/gm/quests">
                    <RotateCcwIcon aria-hidden="true" />
                    <span>Đặt lại</span>
                  </Link>
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      {quests.length === 0 ? (
        <Card className="border-dashed bg-card/60">
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Không tìm thấy nhiệm vụ nào khớp bộ lọc.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {quests.map((quest) => (
            <Card key={quest.id} className="flex flex-col justify-between">
              <CardHeader className="gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={quest.type === "MAIN" ? "flamus" : "aquamus"}
                      className="font-mono"
                    >
                      {quest.code}
                    </Badge>
                    <Badge variant="outline">
                      {quest.type === "MAIN" ? "Chính tuyến" : "Nhiệm vụ phụ"}
                    </Badge>
                    <Badge variant="secondary" className="font-mono">
                      Lv.{quest.minLevel}+
                    </Badge>
                  </div>

                  {quest.type === "MAIN" && (
                    <Badge variant="phantomite" className="gap-1 text-[11px]">
                      <LockIcon aria-hidden="true" className="size-3" />
                      Cốt truyện
                    </Badge>
                  )}
                </div>

                <CardTitle className="text-base">{quest.title}</CardTitle>
                <CardDescription className="text-foreground/90">
                  {quest.summary}
                </CardDescription>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {quest.description}
                </p>
              </CardHeader>

              <CardContent className="space-y-4 border-t border-border/70 pt-4">
                <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                  <div className="rounded-lg border border-border/80 bg-muted/40 px-2.5 py-2">
                    <dt className="text-muted-foreground">Mục tiêu</dt>
                    <dd className="mt-0.5 font-mono font-semibold text-foreground">
                      {quest.objectiveType} ×{quest.targetCount}
                    </dd>
                  </div>

                  <div className="rounded-lg border border-border/80 bg-muted/40 px-2.5 py-2">
                    <dt className="flex items-center gap-1 text-muted-foreground">
                      <CoinsIcon
                        aria-hidden="true"
                        className="size-3 text-primary"
                      />
                      <span>Coin thưởng</span>
                    </dt>
                    <dd className="mt-0.5 font-mono font-semibold text-primary">
                      +{quest.rewardCoin}
                    </dd>
                  </div>

                  <div className="rounded-lg border border-border/80 bg-muted/40 px-2.5 py-2">
                    <dt className="flex items-center gap-1 text-muted-foreground">
                      <SparklesIcon
                        aria-hidden="true"
                        className="size-3 text-bloomus"
                      />
                      <span>EXP thưởng</span>
                    </dt>
                    <dd className="mt-0.5 font-mono font-semibold text-bloomus">
                      +{quest.rewardExp}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>
                    NPC:{" "}
                    <strong className="text-foreground">
                      {GM_NPC_LABELS[
                        quest.giverNpcCode as keyof typeof GM_NPC_LABELS
                      ] ?? quest.giverNpcCode}
                    </strong>
                    {quest.rewardTitle ? ` · Danh hiệu: "${quest.rewardTitle}"` : ""}
                  </span>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditingQuest(quest);
                        setDialogOpen(true);
                      }}
                    >
                      <PencilIcon aria-hidden="true" />
                      <span>Sửa</span>
                    </Button>

                    {quest.type === "SIDE" && (
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={deletingId === quest.id}
                        onClick={() => handleDeleteSideQuest(quest)}
                      >
                        <Trash2Icon aria-hidden="true" />
                        <span>Xóa</span>
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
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
    </div>
  );
}
