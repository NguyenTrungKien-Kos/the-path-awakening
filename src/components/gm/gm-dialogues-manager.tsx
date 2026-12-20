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
  GM_RESPONSIVE_TABLE_ACTIONS_CELL_CLASS,
  GM_RESPONSIVE_TABLE_BODY_CLASS,
  GM_RESPONSIVE_TABLE_CELL_CLASS,
  GM_RESPONSIVE_TABLE_CLASS,
  GM_RESPONSIVE_TABLE_HEAD_CLASS,
  GM_RESPONSIVE_TABLE_HEADER_CELL_CLASS,
  GM_RESPONSIVE_TABLE_ROW_CLASS,
  GM_RESPONSIVE_TABLE_STACK_CELL_CLASS,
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
          className="ts-mobile-frame w-full drop-shadow-[0_24px_48px_rgba(0,0,0,0.9)]"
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
        className="ts-mobile-frame drop-shadow-[0_10px_22px_rgba(0,0,0,0.32)]"
        style={t.toolbarStyle}
      >
        <div className="flex flex-col gap-2 px-1 md:gap-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className={t.toolbarMetaMonoClass}>{dialogues.length} lines</p>
          </div>

          <form
            action="/gm/dialogues"
            method="get"
            onSubmit={handleFilterSubmit}
            className="no-scrollbar flex flex-nowrap items-end gap-2 overflow-x-auto pb-0.5 md:grid md:grid-cols-[1fr_200px_auto] md:items-end md:gap-3 md:overflow-visible md:pb-0"
          >
            {npc !== "ALL" && <input type="hidden" name="npc" value={npc} />}

            <div className="flex min-w-44 shrink-0 flex-1 flex-col gap-1.5 md:min-w-0 md:flex-none">
              <Label
                htmlFor="gm-dialogues-search"
                className={cn(t.labelClass, "whitespace-nowrap")}
              >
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
                  className={cn(t.inputClass, "h-9 pl-9")}
                />
              </div>
            </div>

            <div className="flex w-40 shrink-0 flex-col gap-1.5 md:w-auto md:min-w-0">
              <Label
                htmlFor="gm-dialogues-npc"
                className={cn(t.labelClass, "whitespace-nowrap")}
              >
                Characters
              </Label>
              <div>
                <Select
                  value={npc}
                  onValueChange={(nextNpc) =>
                    router.push(
                      buildGmDialoguesHref({
                        npc: nextNpc as "ALL" | GmNpcCode,
                        q: searchInput,
                      }),
                    )
                  }
                >
                  <SelectTrigger
                    id="gm-dialogues-npc"
                    className={cn(
                      t.selectTriggerClass,
                      "data-[size=default]:h-9",
                    )}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className={t.selectContentClass}>
                    <SelectItem value="ALL" className={t.selectItemClass}>
                      All Characters
                    </SelectItem>
                    {GM_NPC_CODES.map((code) => (
                      <SelectItem
                        key={code}
                        value={code}
                        className={t.selectItemClass}
                      >
                        {GM_NPC_LABELS[code]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex shrink-0 flex-nowrap items-center gap-2">
              <GmActionButton
                type="submit"
                variant="blue"
                size="sm"
                className="h-9 shrink-0 whitespace-nowrap"
              >
                Search
              </GmActionButton>
              {hasFilters && (
                <GmActionButton
                  asChild
                  variant="red"
                  size="sm"
                  className="h-9 shrink-0 whitespace-nowrap"
                >
                  <Link href="/gm/dialogues">
                    <RotateCcwIcon aria-hidden="true" className="size-3.5" />
                    <span>Reset</span>
                  </Link>
                </GmActionButton>
              )}
              <GmActionButton
                type="button"
                variant="blue"
                size="sm"
                className="h-9 shrink-0 whitespace-nowrap"
                icon={<PlusIcon aria-hidden="true" className="size-3.5" />}
                onClick={() => {
                  setEditingRow(null);
                  setDialogOpen(true);
                }}
              >
                Add Dialogue Line
              </GmActionButton>
            </div>
          </form>
        </div>
      </GamePanel>

      <GamePanel
        variant={t.surfaceVariant}
        scale="sm"
        className="ts-mobile-frame drop-shadow-[0_10px_22px_rgba(0,0,0,0.32)]"
        style={t.surfaceStyle}
      >
        <div className={t.tableWrapperClass}>
          <Table className={GM_RESPONSIVE_TABLE_CLASS}>
            <TableHeader className={GM_RESPONSIVE_TABLE_HEAD_CLASS}>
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

            <TableBody className={GM_RESPONSIVE_TABLE_BODY_CLASS}>
              {dialogues.length === 0 ? (
                <TableRow className="block border-b-0 hover:bg-transparent md:table-row">
                  <TableCell
                    colSpan={5}
                    className={cn("block w-full md:table-cell", t.emptyCellClass)}
                  >
                    No dialogue lines match the current filter.
                  </TableCell>
                </TableRow>
              ) : (
                dialogues.map((row) => (
                  <TableRow
                    key={row.id}
                    className={cn(t.tableRowClass, GM_RESPONSIVE_TABLE_ROW_CLASS)}
                  >
                    <TableCell
                      className={cn(
                        GM_RESPONSIVE_TABLE_HEADER_CELL_CLASS,
                        t.dividerClass,
                      )}
                    >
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

                    <TableCell
                      data-label="Context"
                      className={GM_RESPONSIVE_TABLE_CELL_CLASS}
                    >
                      <GmTag tone="gold" className="font-mono">
                        {row.contextKey}
                      </GmTag>
                    </TableCell>

                    <TableCell
                      data-label="Step"
                      className={cn(
                        GM_RESPONSIVE_TABLE_CELL_CLASS,
                        "font-mono",
                        t.accentTextClass,
                      )}
                    >
                      #{row.stepOrder}
                    </TableCell>

                    <TableCell
                      data-label="Dialogue"
                      className={cn(
                        GM_RESPONSIVE_TABLE_STACK_CELL_CLASS,
                        "text-sm leading-relaxed md:max-w-md md:whitespace-normal",
                        t.bodyTextClass,
                      )}
                    >
                      {row.text}
                    </TableCell>

                    <TableCell
                      className={cn(
                        GM_RESPONSIVE_TABLE_ACTIONS_CELL_CLASS,
                        t.dividerClass,
                      )}
                    >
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
