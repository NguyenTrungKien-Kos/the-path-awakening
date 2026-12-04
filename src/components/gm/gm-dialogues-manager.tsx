"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
  Trash2Icon,
} from "lucide-react";
import {
  createGmDialogueAction,
  deleteGmDialogueAction,
  updateGmDialogueAction,
} from "@/app/actions/gm-dialogue-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  buildGmDialoguesHref,
  GM_NPC_CODES,
  GM_NPC_LABELS,
  type GmNpcCode,
} from "@/lib/validations/gm";
import { MAX_SEARCH_QUERY_LENGTH } from "@/lib/validations/search-params";

export interface GmDialogueRow {
  id: string;
  npcCode: string;
  npcName: string;
  contextKey: string;
  stepOrder: number;
  speaker: string;
  portraitKey: string;
  text: string;
}

export interface GmDialoguesManagerProps {
  dialogues: readonly GmDialogueRow[];
  npc: "ALL" | GmNpcCode;
  q: string;
}

interface DialogueFormState {
  npcCode: GmNpcCode;
  contextKey: string;
  stepOrder: string;
  speaker: string;
  text: string;
}

function createInitialDialogueForm(
  editingRow: GmDialogueRow | null,
  activeNpcFilter: "ALL" | GmNpcCode,
): DialogueFormState {
  if (editingRow) {
    const validNpc = GM_NPC_CODES.includes(editingRow.npcCode as GmNpcCode)
      ? (editingRow.npcCode as GmNpcCode)
      : "elder";
    return {
      npcCode: validNpc,
      contextKey: editingRow.contextKey,
      stepOrder: String(editingRow.stepOrder),
      speaker: editingRow.speaker,
      text: editingRow.text,
    };
  }

  const defaultNpc = activeNpcFilter === "ALL" ? "elder" : activeNpcFilter;
  return {
    npcCode: defaultNpc,
    contextKey: "idle",
    stepOrder: "1",
    speaker: GM_NPC_LABELS[defaultNpc],
    text: "",
  };
}

function DialogueEditorDialog({
  open,
  editingRow,
  activeNpcFilter,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  editingRow: GmDialogueRow | null;
  activeNpcFilter: "ALL" | GmNpcCode;
  onOpenChange: (open: boolean) => void;
  onSaved: (message: string) => void;
}) {
  const [form, setForm] = React.useState<DialogueFormState>(() =>
    createInitialDialogueForm(editingRow, activeNpcFilter),
  );
  const [error, setError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const res = editingRow
        ? await updateGmDialogueAction({
            id: editingRow.id,
            stepOrder: Number(form.stepOrder),
            speaker: form.speaker,
            text: form.text,
          })
        : await createGmDialogueAction({
            npcCode: form.npcCode,
            contextKey: form.contextKey,
            stepOrder: Number(form.stepOrder),
            speaker: form.speaker,
            text: form.text,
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
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {editingRow
              ? `Sửa lời thoại #${editingRow.stepOrder} — ${editingRow.npcName}`
              : "Thêm dòng thoại Visual Novel"}
          </DialogTitle>
          <DialogDescription>
            Mọi chỉnh sửa hội thoại sẽ áp dụng trực tiếp vào hộp thoại Visual
            Novel khi người chơi nói chuyện với NPC.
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
              <Label htmlFor="gm-dlg-npc">NPC</Label>
              <Select
                value={form.npcCode}
                disabled={Boolean(editingRow)}
                onValueChange={(value) => {
                  const nextNpc = value as GmNpcCode;
                  setForm((prev) => ({
                    ...prev,
                    npcCode: nextNpc,
                    speaker: GM_NPC_LABELS[nextNpc],
                  }));
                }}
              >
                <SelectTrigger id="gm-dlg-npc" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {GM_NPC_CODES.map((code) => (
                    <SelectItem key={code} value={code}>
                      {GM_NPC_LABELS[code]} ({code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gm-dlg-context">Ngữ cảnh (contextKey)</Label>
              <Input
                id="gm-dlg-context"
                value={form.contextKey}
                disabled={Boolean(editingRow)}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, contextKey: e.target.value }))
                }
                placeholder="intro_greeting, mq1_available..."
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gm-dlg-step">Thứ tự bước (stepOrder)</Label>
              <Input
                id="gm-dlg-step"
                type="number"
                min={1}
                max={99}
                value={form.stepOrder}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, stepOrder: e.target.value }))
                }
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gm-dlg-speaker">Tên hiển thị người nói</Label>
              <Input
                id="gm-dlg-speaker"
                value={form.speaker}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, speaker: e.target.value }))
                }
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="gm-dlg-text">Nội dung lời thoại</Label>
            <Textarea
              id="gm-dlg-text"
              rows={4}
              value={form.text}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, text: e.target.value }))
              }
              required
            />
          </div>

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
                : editingRow
                  ? "Lưu lời thoại"
                  : "Thêm dòng thoại"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function GmDialoguesManager({
  dialogues,
  npc,
  q,
}: GmDialoguesManagerProps) {
  const router = useRouter();
  const [searchInput, setSearchInput] = React.useState(q);
  const [prevQ, setPrevQ] = React.useState(q);
  if (q !== prevQ) {
    setPrevQ(q);
    setSearchInput(q);
  }

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingRow, setEditingRow] = React.useState<GmDialogueRow | null>(
    null,
  );
  const [feedback, setFeedback] = React.useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  const handleFilterSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    router.push(buildGmDialoguesHref({ npc, q: searchInput }));
  };

  const handleSaved = (message: string) => {
    setFeedback({ kind: "success", text: message });
    router.refresh();
  };

  const handleDelete = async (row: GmDialogueRow) => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        `Xác nhận xóa thoại #${row.stepOrder} (${row.contextKey}) của ${row.npcName}?`,
      )
    ) {
      return;
    }

    setDeletingId(row.id);
    setFeedback(null);
    try {
      const res = await deleteGmDialogueAction({ id: row.id });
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

  const hasFilters = npc !== "ALL" || q.trim().length > 0;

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
            <nav
              aria-label="Lọc theo NPC"
              className="flex flex-wrap gap-1.5"
            >
              <Link
                href={buildGmDialoguesHref({ npc: "ALL", q: searchInput })}
                aria-current={npc === "ALL" ? "page" : undefined}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                  npc === "ALL"
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-border bg-muted/40 text-muted-foreground hover:text-foreground",
                )}
              >
                Tất cả NPC
              </Link>
              {GM_NPC_CODES.map((code) => (
                <Link
                  key={code}
                  href={buildGmDialoguesHref({ npc: code, q: searchInput })}
                  aria-current={npc === code ? "page" : undefined}
                  className={cn(
                    "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                    npc === code
                      ? "border-primary bg-primary/15 text-primary"
                      : "border-border bg-muted/40 text-muted-foreground hover:text-foreground",
                  )}
                >
                  {GM_NPC_LABELS[code]}
                </Link>
              ))}
            </nav>

            <Button
              type="button"
              onClick={() => {
                setEditingRow(null);
                setDialogOpen(true);
              }}
            >
              <PlusIcon aria-hidden="true" />
              <span>Thêm dòng thoại</span>
            </Button>
          </div>

          <form
            action="/gm/dialogues"
            method="get"
            onSubmit={handleFilterSubmit}
            className="grid gap-3 md:grid-cols-[1fr_auto] md:items-end"
          >
            {npc !== "ALL" && <input type="hidden" name="npc" value={npc} />}

            <div className="space-y-1.5">
              <Label htmlFor="gm-dialogues-search">
                Tìm theo ngữ cảnh hoặc nội dung lời thoại
              </Label>
              <div className="relative">
                <SearchIcon
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  id="gm-dialogues-search"
                  name="q"
                  type="search"
                  maxLength={MAX_SEARCH_QUERY_LENGTH}
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Ví dụ: intro_greeting, mq1, Phantomite..."
                  className="pl-9"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit">Tìm kiếm</Button>
              {hasFilters && (
                <Button asChild variant="outline">
                  <Link href="/gm/dialogues">
                    <RotateCcwIcon aria-hidden="true" />
                    <span>Đặt lại</span>
                  </Link>
                </Button>
              )}
              <span className="font-mono text-xs text-muted-foreground">
                {dialogues.length} dòng thoại
              </span>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>NPC</TableHead>
                <TableHead>Ngữ cảnh</TableHead>
                <TableHead>Bước</TableHead>
                <TableHead>Nội dung lời thoại</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {dialogues.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="py-10 text-center text-muted-foreground"
                  >
                    Không có dòng thoại nào khớp bộ lọc.
                  </TableCell>
                </TableRow>
              ) : (
                dialogues.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <div className="space-y-0.5">
                        <p className="font-semibold text-foreground">
                          {row.npcName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {row.speaker}
                        </p>
                      </div>
                    </TableCell>

                    <TableCell>
                      <Badge variant="outline" className="font-mono text-xs">
                        {row.contextKey}
                      </Badge>
                    </TableCell>

                    <TableCell className="font-mono text-xs font-semibold">
                      #{row.stepOrder}
                    </TableCell>

                    <TableCell className="max-w-md whitespace-normal text-sm leading-relaxed text-foreground/95">
                      {row.text}
                    </TableCell>

                    <TableCell className="text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditingRow(row);
                            setDialogOpen(true);
                          }}
                        >
                          <PencilIcon aria-hidden="true" />
                          <span>Sửa</span>
                        </Button>

                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          disabled={deletingId === row.id}
                          onClick={() => handleDelete(row)}
                        >
                          <Trash2Icon aria-hidden="true" />
                          <span>Xóa</span>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <DialogueEditorDialog
        key={`${editingRow?.id ?? "new"}-${npc}-${dialogOpen ? "open" : "closed"}`}
        open={dialogOpen}
        editingRow={editingRow}
        activeNpcFilter={npc}
        onOpenChange={setDialogOpen}
        onSaved={handleSaved}
      />
    </div>
  );
}
