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
import {
  GM_TABLE_HEAD_CLASS,
  GM_TABLE_ROW_CLASS,
  GM_TABLE_WRAPPER_CLASS,
  GM_WOOD_INPUT_CLASS,
  GM_WOOD_LABEL_CLASS,
  GM_WOOD_SELECT_CONTENT_CLASS,
  GM_WOOD_SELECT_ITEM_CLASS,
  GM_WOOD_SELECT_TRIGGER_CLASS,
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
        variant="wood-table"
        scale="sm"
        className="drop-shadow-[0_10px_22px_rgba(0,0,0,0.48)]"
        style={{
          borderImageWidth: "12px 12px 15px 12px",
          borderWidth: "12px 12px 15px 12px",
        }}
      >
        <form
          action="/gm/players"
          method="get"
          onSubmit={handleFilterSubmit}
          className="grid gap-3 px-1 md:grid-cols-[1fr_200px_auto] md:items-end"
        >
          <div className="space-y-1.5">
            <Label htmlFor="gm-players-search" className={GM_WOOD_LABEL_CLASS}>
              Search player or character name
            </Label>
            <div className="relative">
              <SearchIcon
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#f0d28b]"
              />
              <Input
                id="gm-players-search"
                name="q"
                type="search"
                maxLength={MAX_SEARCH_QUERY_LENGTH}
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Email, account name, or character name..."
                className={cn(GM_WOOD_INPUT_CLASS, "pl-9")}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="gm-players-role" className={GM_WOOD_LABEL_CLASS}>
              Role
            </Label>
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
                className={GM_WOOD_SELECT_TRIGGER_CLASS}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent className={GM_WOOD_SELECT_CONTENT_CLASS}>
                <SelectItem value="ALL" className={GM_WOOD_SELECT_ITEM_CLASS}>
                  All Roles
                </SelectItem>
                <SelectItem
                  value="PLAYER"
                  className={GM_WOOD_SELECT_ITEM_CLASS}
                >
                  Player
                </SelectItem>
                <SelectItem
                  value="GAME_MASTER"
                  className={GM_WOOD_SELECT_ITEM_CLASS}
                >
                  Game Master
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-wrap gap-2">
            <GmActionButton type="submit" variant="blue" size="sm">
              Search
            </GmActionButton>
            {hasFilters && (
              <GmActionButton asChild variant="red" size="sm">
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
          <p className="font-mono text-xs text-[#e9ddc3]">
            {totalPlayerCount} accounts (Page {page} / {totalPlayerPages})
          </p>
        </div>

        <GamePanel
          variant="special-paper"
          scale="sm"
          className="drop-shadow-[0_10px_22px_rgba(0,0,0,0.48)]"
          style={{
            borderImageWidth: "14px 16px 14px 16px",
            borderWidth: "14px 16px 14px 16px",
          }}
        >
          <div className={GM_TABLE_WRAPPER_CLASS}>
            <Table>
              <TableHeader>
                <TableRow className={GM_TABLE_HEAD_CLASS}>
                  <TableHead className="text-[#f9dea4]">Player</TableHead>
                  <TableHead className="text-[#f9dea4]">Role</TableHead>
                  <TableHead className="text-[#f9dea4]">
                    Active Save Slots
                  </TableHead>
                  <TableHead className="text-right text-[#f9dea4]">
                    Deleted
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {players.length === 0 ? (
                  <TableRow className="border-b-0 hover:bg-transparent">
                    <TableCell
                      colSpan={4}
                      className="py-10 text-center text-sm text-[#e6dec9]"
                    >
                      No matching accounts found.
                    </TableCell>
                  </TableRow>
                ) : (
                  players.map((player) => (
                    <TableRow key={player.id} className={GM_TABLE_ROW_CLASS}>
                      <TableCell>
                        <div className="space-y-0.5">
                          <p className="font-semibold text-[#fff8ea]">
                            {player.name || "(Unnamed)"}
                          </p>
                          <p className="font-mono text-xs text-[#dfd5bc]">
                            {player.email}
                          </p>
                        </div>
                      </TableCell>

                      <TableCell>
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

                      <TableCell className="whitespace-normal">
                        {player.saveSlots.length === 0 ? (
                          <span className="text-xs text-[#dfd5bc]">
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

                      <TableCell className="text-right font-mono text-xs text-[#f9e7be]">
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
          <p className="font-mono text-xs text-[#e9ddc3]">
            {totalLogCount} records (Page {logPage} / {totalLogPages})
          </p>
        </div>

        <GamePanel
          variant="special-paper"
          scale="sm"
          className="space-y-2.5 drop-shadow-[0_10px_22px_rgba(0,0,0,0.48)]"
          style={{
            borderImageWidth: "14px 16px 14px 16px",
            borderWidth: "14px 16px 14px 16px",
          }}
        >
          <p className="text-xs font-medium text-[#e8dec6]">
            Click &ldquo;View Snapshot&rdquo; to inspect full gear, Coin,
            Pathway, and quest progress before deletion.
          </p>

          <div className={GM_TABLE_WRAPPER_CLASS}>
            <Table>
              <TableHeader>
                <TableRow className={GM_TABLE_HEAD_CLASS}>
                  <TableHead className="text-[#f9dea4]">Character</TableHead>
                  <TableHead className="text-[#f9dea4]">Account</TableHead>
                  <TableHead className="text-[#f9dea4]">
                    Slot &amp; Level
                  </TableHead>
                  <TableHead className="text-[#f9dea4]">
                    Pathway &amp; Coin
                  </TableHead>
                  <TableHead className="text-[#f9dea4]">Deleted At</TableHead>
                  <TableHead className="text-right text-[#f9dea4]">
                    Details
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {deletionLogs.length === 0 ? (
                  <TableRow className="border-b-0 hover:bg-transparent">
                    <TableCell
                      colSpan={6}
                      className="py-10 text-center text-sm text-[#e6dec9]"
                    >
                      No deleted save logs match the current filter.
                    </TableCell>
                  </TableRow>
                ) : (
                  deletionLogs.map((log) => (
                    <TableRow key={log.id} className={GM_TABLE_ROW_CLASS}>
                      <TableCell>
                        <div className="space-y-0.5">
                          <p className="font-semibold text-[#fff8ea]">
                            {log.characterName || "(Unnamed)"}
                          </p>
                          {log.title && (
                            <p className="text-xs text-[#ffe399]">{log.title}</p>
                          )}
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="space-y-0.5">
                          <p className="text-xs font-semibold text-[#fff8ea]">
                            {log.ownerName}
                          </p>
                          <p className="font-mono text-xs text-[#dfd5bc]">
                            {log.ownerEmail}
                          </p>
                        </div>
                      </TableCell>

                      <TableCell className="font-mono text-xs text-[#f6ecd7]">
                        {formatSaveRomanLabel(log.slotNumber)} · Lv.{log.level}
                      </TableCell>

                      <TableCell className="font-mono text-xs text-[#f6ecd7]">
                        {PATHWAY_SHORT_LABELS[log.pathway]} ·{" "}
                        <span className="font-semibold text-[#ffe399]">
                          {log.coin} Coin
                        </span>
                      </TableCell>

                      <TableCell className="text-xs text-[#e0d6be]">
                        {new Date(log.deletedAt).toLocaleString("en-US")}
                      </TableCell>

                      <TableCell className="text-right">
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
