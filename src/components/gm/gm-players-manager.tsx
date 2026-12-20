"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArchiveIcon,
  EyeIcon,
  RotateCcwIcon,
  SearchIcon,
  UsersIcon,
} from "lucide-react";
import type { PathwayType } from "@/generated/prisma/enums";
import {
  DeletedSaveModal,
  type DeletedSaveLogEntry,
} from "@/components/gm/deleted-save-modal";
import { useGmTheme } from "@/components/gm/gm-theme";
import {
  getGmThemeClasses,
  GM_RESPONSIVE_TABLE_ACTIONS_CELL_CLASS,
  GM_RESPONSIVE_TABLE_BODY_CLASS,
  GM_RESPONSIVE_TABLE_CELL_CLASS,
  GM_RESPONSIVE_TABLE_CLASS,
  GM_RESPONSIVE_TABLE_HEAD_CLASS,
  GM_RESPONSIVE_TABLE_HEADER_CELL_CLASS,
  GM_RESPONSIVE_TABLE_ROW_CLASS,
  GM_RESPONSIVE_TABLE_STACK_CELL_CLASS,
  GmActionButton,
  GmPaginationBar,
  GmTag,
} from "@/components/gm/gm-ui";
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
  if (q !== prevQ) {
    setPrevQ(q);
    setSearchInput(q);
  }

  const [selectedLog, setSelectedLog] =
    React.useState<DeletedSaveLogEntry | null>(null);

  const handleFilterSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    router.push(
      buildGmPlayersHref({ q: searchInput, role, page: 1, logPage: 1 }),
    );
  };

  const hasFilters = q.trim().length > 0 || role !== "ALL";
  const playerPages = buildPaginationWindow(page, totalPlayerPages);
  const logPages = buildPaginationWindow(logPage, totalLogPages);

  return (
    <div className="space-y-6">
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
          className="no-scrollbar flex flex-nowrap items-end gap-2 overflow-x-auto px-1 pb-0.5 md:grid md:grid-cols-[1fr_200px_auto] md:items-end md:gap-3 md:overflow-visible md:pb-0"
        >
          <div className="flex min-w-44 shrink-0 flex-1 flex-col gap-1.5 md:min-w-0 md:flex-none">
            <Label
              htmlFor="gm-players-search"
              className={cn(t.labelClass, "whitespace-nowrap")}
            >
              Search player or character name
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
                id="gm-players-search"
                name="q"
                type="search"
                maxLength={MAX_SEARCH_QUERY_LENGTH}
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Email, account name, or character name..."
                className={cn(t.inputClass, "h-9 pl-9")}
              />
            </div>
          </div>

          <div className="flex w-36 shrink-0 flex-col gap-1.5 md:w-auto md:min-w-0">
            <Label
              htmlFor="gm-players-role"
              className={cn(t.labelClass, "whitespace-nowrap")}
            >
              Role
            </Label>
            <div>
              <Select
                value={role}
                onValueChange={(nextRole) =>
                  router.push(
                    buildGmPlayersHref({
                      q: searchInput,
                      role: nextRole as GmRoleFilter,
                      page: 1,
                      logPage: 1,
                    }),
                  )
                }
              >
                <SelectTrigger
                  id="gm-players-role"
                  className={cn(
                    t.selectTriggerClass,
                    "data-[size=default]:h-9",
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
                <Link href="/gm/players">
                  <RotateCcwIcon aria-hidden="true" className="size-3.5" />
                  <span>Reset</span>
                </Link>
              </GmActionButton>
            )}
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
                </TableRow>
              </TableHeader>
              <TableBody className={GM_RESPONSIVE_TABLE_BODY_CLASS}>
                {players.length === 0 ? (
                  <TableRow className="block border-b-0 hover:bg-transparent md:table-row">
                    <TableCell
                      colSpan={4}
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
                                className="gap-1.5 font-mono text-[11px] whitespace-normal"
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
    </div>
  );
}
