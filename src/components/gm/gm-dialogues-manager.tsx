"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  MessageSquareTextIcon,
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
import { useGmTheme } from "@/components/gm/gm-theme";
import {
  getGmThemeClasses,
  GM_BANNER_MODAL_STYLE,
  GM_DIALOG_CONTENT_CLASS,
  GM_MODAL_ERROR_CLASS,
  GM_PARCHMENT_INPUT_CLASS,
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { GamePanel } from "@/components/ui/tiny-swords";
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
      <DialogContent
        showCloseButton={false}
        className={cn(GM_DIALOG_CONTENT_CLASS, "sm:max-w-xl")}
      >
        <GamePanel
          variant="banner"
          scale="sm"
          className="w-full drop-shadow-[0_24px_48px_rgba(0,0,0,0.9)]"
          style={GM_BANNER_MODAL_STYLE}
        >
          <div className="space-y-4">
            <GmModalHeader
              ribbonColor="purple"
              icon={<MessageSquareTextIcon className="size-4" />}
              title={
                editingRow
                  ? `Edit Dialogue #${editingRow.stepOrder} — ${editingRow.npcName}`
                  : "Add Visual Novel Dialogue Line"
              }
              description="Any dialogue edits apply directly to the Visual Novel modal when players speak with NPCs."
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
                    htmlFor="gm-dlg-npc"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    NPC
                  </Label>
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
                    <SelectTrigger
                      id="gm-dlg-npc"
                      className={GM_PARCHMENT_SELECT_TRIGGER_CLASS}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className={GM_PARCHMENT_SELECT_CONTENT_CLASS}>
                      {GM_NPC_CODES.map((code) => (
                        <SelectItem
                          key={code}
                          value={code}
                          className={GM_PARCHMENT_SELECT_ITEM_CLASS}
                        >
                          {GM_NPC_LABELS[code]} ({code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="gm-dlg-context"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    Context Key
                  </Label>
                  <Input
                    id="gm-dlg-context"
                    value={form.contextKey}
                    disabled={Boolean(editingRow)}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        contextKey: e.target.value,
                      }))
                    }
                    placeholder="intro_greeting, mq1_available..."
                    required
                    className={GM_PARCHMENT_INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="gm-dlg-step"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    Step Order
                  </Label>
                  <Input
                    id="gm-dlg-step"
                    type="number"
                    min={1}
                    max={99}
                    value={form.stepOrder}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        stepOrder: e.target.value,
                      }))
                    }
                    required
                    className={GM_PARCHMENT_INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="gm-dlg-speaker"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    Speaker Display Name
                  </Label>
                  <Input
                    id="gm-dlg-speaker"
                    value={form.speaker}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, speaker: e.target.value }))
                    }
                    required
                    className={GM_PARCHMENT_INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="gm-dlg-text"
                  className={GM_PARCHMENT_LABEL_CLASS}
                >
                  Dialogue Text
                </Label>
                <Textarea
                  id="gm-dlg-text"
                  rows={4}
                  value={form.text}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, text: e.target.value }))
                  }
                  required
                  className={GM_PARCHMENT_TEXTAREA_CLASS}
                />
              </div>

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
                    : editingRow
                      ? "Save Dialogue"
                      : "Add Dialogue"}
                </GmActionButton>
              </div>
            </form>
          </div>
        </GamePanel>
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
  const { isLight } = useGmTheme();
  const t = getGmThemeClasses(isLight);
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
  const [confirmDeleteRow, setConfirmDeleteRow] =
    React.useState<GmDialogueRow | null>(null);

  const handleFilterSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    router.push(buildGmDialoguesHref({ npc, q: searchInput }));
  };

  const handleSaved = (message: string) => {
    setFeedback({ kind: "success", text: message });
    router.refresh();
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteRow) {
      return;
    }
    const targetRow = confirmDeleteRow;
    setDeletingId(targetRow.id);
    setFeedback(null);
    try {
      const res = await deleteGmDialogueAction({ id: targetRow.id });
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      setFeedback({ kind: "success", text: res.message });
      router.refresh();
    } finally {
      setDeletingId(null);
      setConfirmDeleteRow(null);
    }
  };

  const hasFilters = npc !== "ALL" || q.trim().length > 0;

  return (
    <div className="space-y-4">
      {feedback && (
        <GmFeedbackBanner kind={feedback.kind} text={feedback.text} />
      )}

      <GamePanel
        variant={t.toolbarVariant}
        scale="sm"
        className="drop-shadow-[0_10px_22px_rgba(0,0,0,0.32)]"
        style={t.toolbarStyle}
      >
        <div className="flex flex-col gap-3.5 px-1">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav aria-label="Filter by NPC" className="flex flex-wrap gap-1.5">
              {(["ALL", ...GM_NPC_CODES] as const).map((code) => {
                const isActive = npc === code;
                const label = code === "ALL" ? "All NPCs" : GM_NPC_LABELS[code];
                if (isActive) {
                  return (
                    <GmActionButton
                      key={code}
                      asChild
                      variant="blue"
                      size="xs"
                      pressed
                      className="ring-1 ring-[#ffe299]/80"
                    >
                      <Link
                        href={buildGmDialoguesHref({ npc: code, q: searchInput })}
                        aria-current="page"
                      >
                        {label}
                      </Link>
                    </GmActionButton>
                  );
                }
                return (
                  <Link
                    key={code}
                    href={buildGmDialoguesHref({ npc: code, q: searchInput })}
                    className={cn(
                      "ts-cursor-pointer inline-flex min-h-7 items-center rounded-md border-2 px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-amber-300/80 focus-visible:outline-none",
                      isLight
                        ? "border-[#8a6030]/60 bg-[#fff8e6]/88 text-[#3a230c] hover:border-[#5e3a16] hover:bg-[#f6e6c2] hover:text-[#241409]"
                        : "ts-text-shadow border-[#d4aa5d]/45 bg-[#26170f]/82 text-[#f3e4c5] hover:border-[#f0c766] hover:bg-[#3a2417] hover:text-[#fff8ea]",
                    )}
                  >
                    {label}
                  </Link>
                );
              })}
            </nav>

            <GmActionButton
              type="button"
              variant="blue"
              size="sm"
              icon={<PlusIcon aria-hidden="true" className="size-3.5" />}
              onClick={() => {
                setEditingRow(null);
                setDialogOpen(true);
              }}
            >
              Add Dialogue Line
            </GmActionButton>
          </div>

          <form
            action="/gm/dialogues"
            method="get"
            onSubmit={handleFilterSubmit}
            className="grid gap-3 md:grid-cols-[1fr_auto] md:items-end"
          >
            {npc !== "ALL" && <input type="hidden" name="npc" value={npc} />}

            <div className="space-y-1.5">
              <Label htmlFor="gm-dialogues-search" className={t.labelClass}>
                Search by context or dialogue text
              </Label>
              <div className="relative">
                <SearchIcon
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2",
                    t.searchIconClass,
                  )}
                />
                <Input
                  id="gm-dialogues-search"
                  name="q"
                  type="search"
                  maxLength={MAX_SEARCH_QUERY_LENGTH}
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="e.g. intro_greeting, mq1, Phantomite..."
                  className={cn(t.inputClass, "pl-9")}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <GmActionButton type="submit" variant="blue" size="sm">
                Search
              </GmActionButton>
              {hasFilters && (
                <GmActionButton asChild variant="red" size="sm">
                  <Link href="/gm/dialogues">
                    <RotateCcwIcon aria-hidden="true" className="size-3.5" />
                    <span>Reset</span>
                  </Link>
                </GmActionButton>
              )}
              <span className={t.metaMonoClass}>{dialogues.length} lines</span>
            </div>
          </form>
        </div>
      </GamePanel>

      <GamePanel
        variant={t.surfaceVariant}
        scale="sm"
        className="drop-shadow-[0_10px_22px_rgba(0,0,0,0.32)]"
        style={t.surfaceStyle}
      >
        <div className={t.tableWrapperClass}>
          <Table>
            <TableHeader>
              <TableRow className={t.tableHeadRowClass}>
                <TableHead className={t.tableHeadCellClass}>NPC</TableHead>
                <TableHead className={t.tableHeadCellClass}>Context</TableHead>
                <TableHead className={t.tableHeadCellClass}>Step</TableHead>
                <TableHead className={t.tableHeadCellClass}>
                  Dialogue Text
                </TableHead>
                <TableHead className={cn("text-right", t.tableHeadCellClass)}>
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {dialogues.length === 0 ? (
                <TableRow className="border-b-0 hover:bg-transparent">
                  <TableCell colSpan={5} className={t.emptyCellClass}>
                    No dialogue lines match the current filter.
                  </TableCell>
                </TableRow>
              ) : (
                dialogues.map((row) => (
                  <TableRow key={row.id} className={t.tableRowClass}>
                    <TableCell>
                      <div className="space-y-0.5">
                        <p
                          className={cn(
                            "font-semibold",
                            isLight ? "text-[#241409]" : "text-[#fff8ea]",
                          )}
                        >
                          {row.npcName}
                        </p>
                        <p className={cn("text-xs", t.mutedTextClass)}>
                          {row.speaker}
                        </p>
                      </div>
                    </TableCell>

                    <TableCell>
                      <GmTag tone="gold" className="font-mono">
                        {row.contextKey}
                      </GmTag>
                    </TableCell>

                    <TableCell className={cn("font-mono", t.accentTextClass)}>
                      #{row.stepOrder}
                    </TableCell>

                    <TableCell
                      className={cn(
                        "max-w-md whitespace-normal text-sm leading-relaxed",
                        t.bodyTextClass,
                      )}
                    >
                      {row.text}
                    </TableCell>

                    <TableCell className="text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <GmActionButton
                          type="button"
                          variant="blue"
                          size="xs"
                          icon={
                            <PencilIcon aria-hidden="true" className="size-3" />
                          }
                          onClick={() => {
                            setEditingRow(row);
                            setDialogOpen(true);
                          }}
                        >
                          Edit
                        </GmActionButton>

                        <GmActionButton
                          type="button"
                          variant="red"
                          size="xs"
                          disabled={deletingId === row.id}
                          icon={
                            <Trash2Icon aria-hidden="true" className="size-3" />
                          }
                          onClick={() => setConfirmDeleteRow(row)}
                        >
                          Delete
                        </GmActionButton>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </GamePanel>

      <DialogueEditorDialog
        key={`${editingRow?.id ?? "new"}-${npc}-${dialogOpen ? "open" : "closed"}`}
        open={dialogOpen}
        editingRow={editingRow}
        activeNpcFilter={npc}
        onOpenChange={setDialogOpen}
        onSaved={handleSaved}
      />

      <GmConfirmDialog
        open={Boolean(confirmDeleteRow)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && deletingId === null) {
            setConfirmDeleteRow(null);
          }
        }}
        title="Delete Dialogue"
        ribbonColor="red"
        icon={<Trash2Icon aria-hidden="true" className="size-4" />}
        description={
          confirmDeleteRow ? (
            <>
              Confirm deleting dialogue{" "}
              <strong className="font-mono text-[#2d1b0e]">
                #{confirmDeleteRow.stepOrder}
              </strong>{" "}
              (<span className="font-mono">{confirmDeleteRow.contextKey}</span>)
              for{" "}
              <strong className="text-[#2d1b0e]">
                {confirmDeleteRow.npcName}
              </strong>
              ?
            </>
          ) : null
        }
        details={
          confirmDeleteRow ? (
            <div className="space-y-1.5">
              <p className="line-clamp-3 text-[#3a230c] italic">
                &ldquo;{confirmDeleteRow.text}&rdquo;
              </p>
              <p className="font-medium text-[#691616]">
                This dialogue step will be permanently removed. This action
                cannot be undone.
              </p>
            </div>
          ) : null
        }
        confirmLabel="Delete Dialogue"
        pendingLabel="Deleting..."
        isPending={deletingId !== null}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
