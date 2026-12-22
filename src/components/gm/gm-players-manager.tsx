"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArchiveIcon,
  EyeIcon,
  SearchIcon,
  Trash2Icon,
  UsersIcon,
  XIcon,
} from "lucide-react";
import {
  gmDeletePlayerAccountAction,
  gmDeletePlayerSaveAction,
} from "@/app/actions/gm-player-actions";
import type { PathwayType } from "@/generated/prisma/enums";
import {
  DeletedSaveModal,
  type DeletedSaveLogEntry,
} from "@/components/gm/deleted-save-modal";
import { useGmTheme } from "@/components/gm/gm-theme";
import {
  getGmThemeClasses,
  GM_BANNER_MODAL_STYLE,
  GM_DIALOG_CONTENT_CLASS,
  GM_MOBILE_FRAME_CLASS,
  GM_MODAL_ERROR_CLASS,
  GM_PARCHMENT_INPUT_CLASS,
  GM_PARCHMENT_INSET_CLASS,
  GM_PARCHMENT_LABEL_CLASS,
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
  GmPaginationBar,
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
import { GamePanel, GameRibbonTitle } from "@/components/ui/tiny-swords";
import { cn } from "@/lib/utils";
import { buildGmPlayersHref, type GmRoleFilter } from "@/lib/validations/gm";
import {
  formatMapDisplayName,
  formatSaveRomanLabel,
} from "@/lib/validations/save";
import {
  buildPaginationWindow,
  MAX_SEARCH_QUERY_LENGTH,
} from "@/lib/validations/search-params";

export interface GmPlayerSlotSummary {
  id: string;
  slotNumber: number;
  characterName: string;
  pathway: PathwayType;
  level: number;
  coin: number;
  currentMap: string;
  isWorldPurified: boolean;
}

export interface GmPlayerRow {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: string;
  deletionCount: number;
  saveSlots: GmPlayerSlotSummary[];
}

export interface GmPlayersManagerProps {
  players: readonly GmPlayerRow[];
  deletionLogs: readonly DeletedSaveLogEntry[];
  q: string;
  role: GmRoleFilter;
  page: number;
  totalPlayerPages: number;
  totalPlayerCount: number;
  logPage: number;
  totalLogPages: number;
  totalLogCount: number;
}

const PATHWAY_SHORT_LABELS: Record<PathwayType, string> = {
  NONE: "Unawakened",
  FLAMUS: "Flamus",
  AQUAMUS: "Aquamus",
  BLOOMUS: "Bloomus",
};

export function GmPlayersManager({
  players,
  deletionLogs,
  q,
  role,
  page,
  totalPlayerPages,
  totalPlayerCount,
  logPage,
  totalLogPages,
  totalLogCount,
}: GmPlayersManagerProps) {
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

  const [selectedLog, setSelectedLog] =
    React.useState<DeletedSaveLogEntry | null>(null);
  const [feedback, setFeedback] = React.useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [confirmDeleteSave, setConfirmDeleteSave] = React.useState<{
    player: GmPlayerRow;
    slot: GmPlayerSlotSummary;
  } | null>(null);
  const [isDeletingSave, setIsDeletingSave] = React.useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] =
    React.useState<GmPlayerRow | null>(null);
  const [confirmEmailInput, setConfirmEmailInput] = React.useState("");
  const [accountDeleteError, setAccountDeleteError] = React.useState<
    string | null
  >(null);
  const [isDeletingAccount, setIsDeletingAccount] = React.useState(false);

  const handleConfirmDeleteSave = async () => {
    if (!confirmDeleteSave || isDeletingSave) {
      return;
    }

    setIsDeletingSave(true);
    try {
      const result = await gmDeletePlayerSaveAction({
        saveSlotId: confirmDeleteSave.slot.id,
      });

      if (!result.ok) {
        setFeedback({ kind: "error", text: result.error });
        setConfirmDeleteSave(null);
        return;
      }

      setFeedback({ kind: "success", text: result.message });
      setConfirmDeleteSave(null);
      router.refresh();
    } catch {
      setFeedback({
        kind: "error",
        text: "Failed to delete Save Slot. Please try again.",
      });
    } finally {
      setIsDeletingSave(false);
    }
  };

  const handleConfirmDeleteAccount = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (!confirmDeleteAccount || isDeletingAccount) {
      return;
    }

    setAccountDeleteError(null);
    setIsDeletingAccount(true);
    try {
      const result = await gmDeletePlayerAccountAction({
        userId: confirmDeleteAccount.id,
        confirmEmail: confirmEmailInput,
      });

      if (!result.ok) {
        setAccountDeleteError(result.error);
        return;
      }

      setFeedback({ kind: "success", text: result.message });
      setConfirmDeleteAccount(null);
      setConfirmEmailInput("");
      router.refresh();
    } catch {
      setAccountDeleteError(
        "Failed to delete player account. Please try again.",
      );
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const isAccountEmailConfirmed =
    confirmDeleteAccount !== null &&
    confirmEmailInput.trim().toLowerCase() ===
      confirmDeleteAccount.email.toLowerCase();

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
      router.push(
        buildGmPlayersHref({ q: nextValue, role, page: 1, logPage: 1 }),
      );
    }, 320);
  };

  const handleFilterSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearSearchTimer();
    router.push(
      buildGmPlayersHref({ q: searchInput, role, page: 1, logPage: 1 }),
    );
  };

  const playerPages = buildPaginationWindow(page, totalPlayerPages);
  const logPages = buildPaginationWindow(logPage, totalLogPages);

  return (
    <div className="space-y-6">
      {feedback && (
        <GmFeedbackBanner kind={feedback.kind} text={feedback.text} />
      )}

      {/* Search & Role Filter */}
      <GamePanel
        variant={t.toolbarVariant}
        scale="sm"
        className="ts-mobile-frame drop-shadow-[0_10px_22px_rgba(0,0,0,0.32)]"
        style={t.toolbarStyle}
      >
        <form
          action="/gm/players"
          method="get"
          onSubmit={handleFilterSubmit}
          className="grid grid-cols-[minmax(0,1fr)_120px] items-end gap-2 px-1 md:grid-cols-[1fr_200px] md:gap-3"
        >
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label
              htmlFor="gm-players-search"
              className={cn(t.labelClass, "truncate")}
            >
              Search player or character name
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
                id="gm-players-search"
                name="q"
                type="search"
                maxLength={MAX_SEARCH_QUERY_LENGTH}
                value={searchInput}
                onChange={handleSearchChange}
                placeholder="Email, account name, or character name..."
                className={cn(t.inputClass, "h-9 pl-8 md:pl-9")}
              />
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-1.5">
            <Label
              htmlFor="gm-players-role"
              className={cn(t.labelClass, "truncate")}
            >
              Role
            </Label>
            <div>
              <Select
                value={role}
                onValueChange={(nextRole) => {
                  clearSearchTimer();
                  router.push(
                    buildGmPlayersHref({
                      q: searchInput,
                      role: nextRole as GmRoleFilter,
                      page: 1,
                      logPage: 1,
                    }),
                  );
                }}
              >
                <SelectTrigger
                  id="gm-players-role"
                  className={cn(
                    t.selectTriggerClass,
                    "data-[size=default]:h-9 px-2 md:px-3",
                  )}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className={t.selectContentClass}>
                  <SelectItem value="ALL" className={t.selectItemClass}>
                    All Roles
                  </SelectItem>
                  <SelectItem value="PLAYER" className={t.selectItemClass}>
                    Player
                  </SelectItem>
                  <SelectItem value="GAME_MASTER" className={t.selectItemClass}>
                    Game Master
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </form>
      </GamePanel>

      {/* Active Players & Save Slots */}
      <section aria-labelledby="gm-players-list-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <GameRibbonTitle
            color="blue"
            size="small"
            as="h2"
            id="gm-players-list-heading"
            className="gap-1.5"
          >
            <UsersIcon aria-hidden="true" className="size-4" />
            <span>Accounts &amp; Save Slots Status</span>
          </GameRibbonTitle>
          <p className={t.metaMonoClass}>
            {totalPlayerCount} accounts (Page {page} / {totalPlayerPages})
          </p>
        </div>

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
                  <TableHead className={t.tableHeadCellClass}>Player</TableHead>
                  <TableHead className={t.tableHeadCellClass}>Role</TableHead>
                  <TableHead className={t.tableHeadCellClass}>
                    Active Save Slots
                  </TableHead>
                  <TableHead className={cn("text-right", t.tableHeadCellClass)}>
                    Deleted
                  </TableHead>
                  <TableHead className={cn("text-right", t.tableHeadCellClass)}>
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className={GM_RESPONSIVE_TABLE_BODY_CLASS}>
                {players.length === 0 ? (
                  <TableRow className="block border-b-0 hover:bg-transparent md:table-row">
                    <TableCell
                      colSpan={5}
                      className={cn("block w-full md:table-cell", t.emptyCellClass)}
                    >
                      No matching accounts found.
                    </TableCell>
                  </TableRow>
                ) : (
                  players.map((player) => (
                    <TableRow
                      key={player.id}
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
                            {player.name || "(Unnamed)"}
                          </p>
                          <p
                            className={cn(
                              "font-mono text-xs break-all",
                              t.mutedTextClass,
                            )}
                          >
                            {player.email}
                          </p>
                        </div>
                      </TableCell>

                      <TableCell
                        data-label="Role"
                        className={GM_RESPONSIVE_TABLE_CELL_CLASS}
                      >
                        <GmTag
                          tone={
                            player.role === "GAME_MASTER" ? "purple" : "neutral"
                          }
                        >
                          {player.role === "GAME_MASTER"
                            ? "Game Master"
                            : "Player"}
                        </GmTag>
                      </TableCell>

                      <TableCell
                        data-label="Active Save Slots"
                        className={cn(
                          GM_RESPONSIVE_TABLE_STACK_CELL_CLASS,
                          "md:whitespace-normal",
                        )}
                      >
                        {player.saveSlots.length === 0 ? (
                          <span className={cn("text-xs", t.mutedTextClass)}>
                            No saves created yet
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {player.saveSlots.map((slot) => (
                              <GmTag
                                key={slot.id}
                                tone={slot.isWorldPurified ? "green" : "neutral"}
                                className="gap-1.5 pr-1 font-mono text-[11px] whitespace-normal"
                              >
                                <span>
                                  {formatSaveRomanLabel(slot.slotNumber)}:
                                </span>
                                <span>
                                  {slot.characterName || "Intro"} (Lv.
                                  {slot.level} ·{" "}
                                  {PATHWAY_SHORT_LABELS[slot.pathway]} ·{" "}
                                  {slot.coin}c ·{" "}
                                  {formatMapDisplayName(slot.currentMap)})
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Delete ${formatSaveRomanLabel(slot.slotNumber)} (${slot.characterName || "Intro"}) for ${player.email}`}
                                  title={`Delete ${formatSaveRomanLabel(slot.slotNumber)}`}
                                  disabled={isDeletingSave || isDeletingAccount}
                                  onClick={() => {
                                    setFeedback(null);
                                    setConfirmDeleteSave({ player, slot });
                                  }}
                                  className={cn(
                                    "ts-cursor-pointer ml-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-sm transition-colors focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40",
                                    isLight
                                      ? "text-[#7a1e1e] hover:bg-[#9e2c2c]/18 hover:text-[#5c1111]"
                                      : "text-[#ffb0a8] hover:bg-[#9e2c2c]/45 hover:text-white",
                                  )}
                                >
                                  <XIcon aria-hidden="true" className="size-3" />
                                </button>
                              </GmTag>
                            ))}
                          </div>
                        )}
                      </TableCell>

                      <TableCell
                        data-label="Deleted"
                        className={cn(
                          GM_RESPONSIVE_TABLE_CELL_CLASS,
                          "font-mono text-xs md:text-right",
                          t.accentTextClass,
                        )}
                      >
                        {player.deletionCount} log
                      </TableCell>

                      <TableCell
                        className={cn(
                          GM_RESPONSIVE_TABLE_ACTIONS_CELL_CLASS,
                          t.dividerClass,
                        )}
                      >
                        <GmActionButton
                          type="button"
                          variant="red"
                          size="xs"
                          disabled={
                            player.role === "GAME_MASTER" ||
                            isDeletingSave ||
                            isDeletingAccount
                          }
                          title={
                            player.role === "GAME_MASTER"
                              ? "Game Master accounts cannot be deleted"
                              : `Delete account ${player.email}`
                          }
                          aria-label={`Delete account ${player.email}`}
                          icon={
                            <Trash2Icon aria-hidden="true" className="size-3" />
                          }
                          onClick={() => {
                            setFeedback(null);
                            setConfirmEmailInput("");
                            setAccountDeleteError(null);
                            setConfirmDeleteAccount(player);
                          }}
                        >
                          Delete Account
                        </GmActionButton>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </GamePanel>

        <GmPaginationBar
          ariaLabel="Player list pagination"
          page={page}
          totalPages={totalPlayerPages}
          pageNumbers={playerPages}
          hrefForPage={(p) => buildGmPlayersHref({ q, role, page: p, logPage })}
        />
      </section>

      {/* SaveDeletionLog Audit Table */}
      <section aria-labelledby="gm-deletion-logs-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <GameRibbonTitle
            color="red"
            size="small"
            as="h2"
            id="gm-deletion-logs-heading"
            className="gap-1.5"
          >
            <ArchiveIcon aria-hidden="true" className="size-4" />
            <span>Deleted Save Logs (SaveDeletionLog)</span>
          </GameRibbonTitle>
          <p className={t.metaMonoClass}>
            {totalLogCount} records (Page {logPage} / {totalLogPages})
          </p>
        </div>

        <GamePanel
          variant={t.surfaceVariant}
          scale="sm"
          className="ts-mobile-frame space-y-2.5 drop-shadow-[0_10px_22px_rgba(0,0,0,0.32)]"
          style={t.surfaceStyle}
        >
          <p className={cn("text-xs font-medium", t.mutedTextClass)}>
            Click &ldquo;View Snapshot&rdquo; to inspect full gear, Coin,
            Pathway, and quest progress before deletion.
          </p>

          <div className={t.tableWrapperClass}>
            <Table className={GM_RESPONSIVE_TABLE_CLASS}>
              <TableHeader className={GM_RESPONSIVE_TABLE_HEAD_CLASS}>
                <TableRow className={t.tableHeadRowClass}>
                  <TableHead className={t.tableHeadCellClass}>
                    Character
                  </TableHead>
                  <TableHead className={t.tableHeadCellClass}>Account</TableHead>
                  <TableHead className={t.tableHeadCellClass}>
                    Slot &amp; Level
                  </TableHead>
                  <TableHead className={t.tableHeadCellClass}>
                    Pathway &amp; Coin
                  </TableHead>
                  <TableHead className={t.tableHeadCellClass}>
                    Deleted At
                  </TableHead>
                  <TableHead className={cn("text-right", t.tableHeadCellClass)}>
                    Details
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className={GM_RESPONSIVE_TABLE_BODY_CLASS}>
                {deletionLogs.length === 0 ? (
                  <TableRow className="block border-b-0 hover:bg-transparent md:table-row">
                    <TableCell
                      colSpan={6}
                      className={cn("block w-full md:table-cell", t.emptyCellClass)}
                    >
                      No deleted save logs match the current filter.
                    </TableCell>
                  </TableRow>
                ) : (
                  deletionLogs.map((log) => (
                    <TableRow
                      key={log.id}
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
                            {log.characterName || "(Unnamed)"}
                          </p>
                          {log.title && (
                            <p className={cn("text-xs", t.accentTextClass)}>
                              {log.title}
                            </p>
                          )}
                        </div>
                      </TableCell>

                      <TableCell
                        data-label="Account"
                        className={GM_RESPONSIVE_TABLE_CELL_CLASS}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p
                            className={cn(
                              "text-xs font-semibold",
                              isLight ? "text-[#241409]" : "text-[#fff8ea]",
                            )}
                          >
                            {log.ownerName}
                          </p>
                          <p
                            className={cn(
                              "font-mono text-xs break-all",
                              t.mutedTextClass,
                            )}
                          >
                            {log.ownerEmail}
                          </p>
                        </div>
                      </TableCell>

                      <TableCell
                        data-label="Slot & Level"
                        className={cn(
                          GM_RESPONSIVE_TABLE_CELL_CLASS,
                          "font-mono text-xs",
                          t.bodyTextClass,
                        )}
                      >
                        {formatSaveRomanLabel(log.slotNumber)} · Lv.{log.level}
                      </TableCell>

                      <TableCell
                        data-label="Pathway & Coin"
                        className={cn(
                          GM_RESPONSIVE_TABLE_CELL_CLASS,
                          "font-mono text-xs",
                          t.bodyTextClass,
                        )}
                      >
                        <span>
                          {PATHWAY_SHORT_LABELS[log.pathway]} ·{" "}
                          <span className={t.accentTextClass}>
                            {log.coin} Coin
                          </span>
                        </span>
                      </TableCell>

                      <TableCell
                        data-label="Deleted At"
                        className={cn(
                          GM_RESPONSIVE_TABLE_CELL_CLASS,
                          "text-xs",
                          t.mutedTextClass,
                        )}
                      >
                        {new Date(log.deletedAt).toLocaleString("en-US")}
                      </TableCell>

                      <TableCell
                        className={cn(
                          GM_RESPONSIVE_TABLE_ACTIONS_CELL_CLASS,
                          t.dividerClass,
                        )}
                      >
                        <GmActionButton
                          type="button"
                          variant="blue"
                          size="xs"
                          icon={
                            <EyeIcon aria-hidden="true" className="size-3" />
                          }
                          onClick={() => setSelectedLog(log)}
                        >
                          View Snapshot
                        </GmActionButton>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </GamePanel>

        <GmPaginationBar
          ariaLabel="Deleted save log pagination"
          page={logPage}
          totalPages={totalLogPages}
          pageNumbers={logPages}
          hrefForPage={(p) => buildGmPlayersHref({ q, role, page, logPage: p })}
        />
      </section>

      <DeletedSaveModal
        open={selectedLog !== null}
        log={selectedLog}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedLog(null);
          }
        }}
      />

      <GmConfirmDialog
        open={confirmDeleteSave !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && !isDeletingSave) {
            setConfirmDeleteSave(null);
          }
        }}
        title="Delete Player Save Slot"
        ribbonColor="red"
        icon={<Trash2Icon aria-hidden="true" className="size-4" />}
        description={
          confirmDeleteSave ? (
            <>
              Confirm deleting{" "}
              <strong className="text-[#2d1b0e]">
                {formatSaveRomanLabel(confirmDeleteSave.slot.slotNumber)} (
                {confirmDeleteSave.slot.characterName || "Intro"})
              </strong>{" "}
              owned by{" "}
              <span className="font-mono">
                {confirmDeleteSave.player.email}
              </span>
              ?
            </>
          ) : null
        }
        details={
          confirmDeleteSave ? (
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-bold text-[#241409]">
                  {confirmDeleteSave.slot.characterName || "Intro"}
                </span>
                <GmTag surface="light" tone="neutral">
                  {formatSaveRomanLabel(confirmDeleteSave.slot.slotNumber)}
                </GmTag>
                <GmTag surface="light" tone="blue">
                  Lv.{confirmDeleteSave.slot.level} ·{" "}
                  {PATHWAY_SHORT_LABELS[confirmDeleteSave.slot.pathway]}
                </GmTag>
                <GmTag surface="light" tone="gold">
                  {confirmDeleteSave.slot.coin} Coin
                </GmTag>
              </div>
              <p className="text-[#4a3118]">
                Location:{" "}
                <span className="font-semibold">
                  {formatMapDisplayName(confirmDeleteSave.slot.currentMap)}
                </span>
              </p>
              <p className="font-medium text-[#691616]">
                A full character snapshot will be recorded in SaveDeletionLog
                before removing this Save Slot.
              </p>
            </div>
          ) : null
        }
        confirmLabel="Delete Save Slot"
        pendingLabel="Deleting..."
        isPending={isDeletingSave}
        onConfirm={() => {
          void handleConfirmDeleteSave();
        }}
      />

      <Dialog
        open={confirmDeleteAccount !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && !isDeletingAccount) {
            setConfirmDeleteAccount(null);
            setConfirmEmailInput("");
            setAccountDeleteError(null);
          }
        }}
      >
        <DialogContent
          showCloseButton={false}
          className={cn(GM_DIALOG_CONTENT_CLASS, "sm:max-w-md")}
        >
          {confirmDeleteAccount && (
            <GamePanel
              variant="banner"
              scale="sm"
              className={cn(
                GM_MOBILE_FRAME_CLASS,
                "w-full drop-shadow-[0_24px_48px_rgba(0,0,0,0.9)]",
              )}
              style={GM_BANNER_MODAL_STYLE}
            >
              <form
                onSubmit={(event) => {
                  void handleConfirmDeleteAccount(event);
                }}
                className="space-y-4"
              >
                <GmModalHeader
                  ribbonColor="red"
                  icon={<Trash2Icon aria-hidden="true" className="size-4" />}
                  title="Delete Player Account"
                  description={
                    <>
                      Permanently delete account{" "}
                      <strong className="text-[#2d1b0e]">
                        {confirmDeleteAccount.name || "(Unnamed)"}
                      </strong>{" "}
                      (
                      <span className="font-mono break-all">
                        {confirmDeleteAccount.email}
                      </span>
                      )?
                    </>
                  }
                  closeDisabled={isDeletingAccount}
                />

                <div className={cn(GM_PARCHMENT_INSET_CLASS, "space-y-2 p-3 text-xs")}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <GmTag surface="light" tone="neutral">
                      {confirmDeleteAccount.saveSlots.length} active save(s)
                    </GmTag>
                    <GmTag surface="light" tone="gold">
                      {confirmDeleteAccount.deletionCount} deletion log(s)
                    </GmTag>
                  </div>
                  <p className="font-medium text-[#691616]">
                    This permanently deletes the user, active sessions, all Save
                    Slots, and all SaveDeletionLog records. This action cannot
                    be undone.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="gm-delete-account-confirm-email"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    Type{" "}
                    <span className="font-mono font-bold">
                      {confirmDeleteAccount.email}
                    </span>{" "}
                    to confirm
                  </Label>
                  <Input
                    id="gm-delete-account-confirm-email"
                    type="email"
                    autoComplete="off"
                    value={confirmEmailInput}
                    disabled={isDeletingAccount}
                    onChange={(event) => {
                      setConfirmEmailInput(event.target.value);
                      if (accountDeleteError) {
                        setAccountDeleteError(null);
                      }
                    }}
                    placeholder={confirmDeleteAccount.email}
                    className={GM_PARCHMENT_INPUT_CLASS}
                  />
                </div>

                {accountDeleteError && (
                  <p role="alert" className={GM_MODAL_ERROR_CLASS}>
                    {accountDeleteError}
                  </p>
                )}

                <div className="flex flex-wrap justify-end gap-2 border-t-2 border-[#8a6030]/35 pt-3">
                  <GmActionButton
                    type="button"
                    variant="blue"
                    size="sm"
                    disabled={isDeletingAccount}
                    onClick={() => {
                      setConfirmDeleteAccount(null);
                      setConfirmEmailInput("");
                      setAccountDeleteError(null);
                    }}
                  >
                    Cancel
                  </GmActionButton>
                  <GmActionButton
                    type="submit"
                    variant="red"
                    size="sm"
                    disabled={!isAccountEmailConfirmed || isDeletingAccount}
                  >
                    {isDeletingAccount ? "Deleting..." : "Delete Account"}
                  </GmActionButton>
                </div>
              </form>
            </GamePanel>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
