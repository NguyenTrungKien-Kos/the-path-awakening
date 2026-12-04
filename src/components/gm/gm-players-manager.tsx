"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArchiveIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
    <div className="space-y-8">
      {/* Search & Role Filter */}
      <Card>
        <CardContent className="pt-1">
          <form
            action="/gm/players"
            method="get"
            onSubmit={handleFilterSubmit}
            className="grid gap-3 md:grid-cols-[1fr_200px_auto] md:items-end"
          >
            <div className="space-y-1.5">
              <Label htmlFor="gm-players-search">
                Search player or character name
              </Label>
              <div className="relative">
                <SearchIcon
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  id="gm-players-search"
                  name="q"
                  type="search"
                  maxLength={MAX_SEARCH_QUERY_LENGTH}
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Email, account name, or character name..."
                  className="pl-9"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gm-players-role">Role</Label>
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
                <SelectTrigger id="gm-players-role" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Roles</SelectItem>
                  <SelectItem value="PLAYER">Player</SelectItem>
                  <SelectItem value="GAME_MASTER">Game Master</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="submit">Search</Button>
              {hasFilters && (
                <Button asChild variant="outline">
                  <Link href="/gm/players">
                    <RotateCcwIcon aria-hidden="true" />
                    <span>Reset</span>
                  </Link>
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Active Players & Save Slots */}
      <section aria-labelledby="gm-players-list-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="gm-players-list-heading"
            className="flex items-center gap-2 text-lg font-semibold text-foreground"
          >
            <UsersIcon aria-hidden="true" className="size-5 text-primary" />
            <span>Accounts &amp; Save Slots Status</span>
          </h2>
          <p className="font-mono text-xs text-muted-foreground">
            {totalPlayerCount} accounts (Page {page} / {totalPlayerPages})
          </p>
        </div>

        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Player</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Active Save Slots</TableHead>
                  <TableHead className="text-right">Deleted</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {players.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="py-10 text-center text-muted-foreground"
                    >
                      No matching accounts found.
                    </TableCell>
                  </TableRow>
                ) : (
                  players.map((player) => (
                    <TableRow key={player.id}>
                      <TableCell>
                        <div className="space-y-0.5">
                          <p className="font-semibold text-foreground">
                            {player.name || "(Unnamed)"}
                          </p>
                          <p className="font-mono text-xs text-muted-foreground">
                            {player.email}
                          </p>
                        </div>
                      </TableCell>

                      <TableCell>
                        <Badge
                          variant={
                            player.role === "GAME_MASTER"
                              ? "phantomite"
                              : "secondary"
                          }
                        >
                          {player.role === "GAME_MASTER"
                            ? "Game Master"
                            : "Player"}
                        </Badge>
                      </TableCell>

                      <TableCell className="whitespace-normal">
                        {player.saveSlots.length === 0 ? (
                          <span className="text-xs text-muted-foreground">
                            No saves created yet
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {player.saveSlots.map((slot) => (
                              <Badge
                                key={slot.id}
                                variant={
                                  slot.isWorldPurified ? "bloomus" : "outline"
                                }
                                className="gap-1.5 font-mono text-[11px]"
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
                              </Badge>
                            ))}
                          </div>
                        )}
                      </TableCell>

                      <TableCell className="text-right font-mono text-xs">
                        {player.deletionCount} log
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {totalPlayerPages > 1 && (
          <nav
            aria-label="Player list pagination"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card/70 px-4 py-3"
          >
            <p className="font-mono text-xs text-muted-foreground">
              Page {page} / {totalPlayerPages}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              {page > 1 ? (
                <Button asChild variant="outline" size="sm">
                  <Link
                    href={buildGmPlayersHref({
                      q,
                      role,
                      page: page - 1,
                      logPage,
                    })}
                  >
                    <ChevronLeftIcon aria-hidden="true" />
                    <span>Prev</span>
                  </Link>
                </Button>
              ) : (
                <Button variant="outline" size="sm" disabled>
                  <ChevronLeftIcon aria-hidden="true" />
                  <span>Prev</span>
                </Button>
              )}

              {playerPages.map((p) => (
                <Button
                  key={p}
                  asChild
                  variant={p === page ? "default" : "ghost"}
                  size="sm"
                  className="min-w-9 font-mono"
                >
                  <Link
                    href={buildGmPlayersHref({ q, role, page: p, logPage })}
                    aria-current={p === page ? "page" : undefined}
                  >
                    {p}
                  </Link>
                </Button>
              ))}

              {page < totalPlayerPages ? (
                <Button asChild variant="outline" size="sm">
                  <Link
                    href={buildGmPlayersHref({
                      q,
                      role,
                      page: page + 1,
                      logPage,
                    })}
                  >
                    <span>Next</span>
                    <ChevronRightIcon aria-hidden="true" />
                  </Link>
                </Button>
              ) : (
                <Button variant="outline" size="sm" disabled>
                  <span>Next</span>
                  <ChevronRightIcon aria-hidden="true" />
                </Button>
              )}
            </div>
          </nav>
        )}
      </section>

      {/* SaveDeletionLog Audit Table */}
      <section aria-labelledby="gm-deletion-logs-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="gm-deletion-logs-heading"
            className="flex items-center gap-2 text-lg font-semibold text-foreground"
          >
            <ArchiveIcon
              aria-hidden="true"
              className="size-5 text-destructive"
            />
            <span>Deleted Save Logs (SaveDeletionLog)</span>
          </h2>
          <p className="font-mono text-xs text-muted-foreground">
            {totalLogCount} records (Page {logPage} / {totalLogPages})
          </p>
        </div>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Click &ldquo;View Snapshot&rdquo; to inspect full gear, Coin,
              Pathway, and quest progress before deletion.
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Character</TableHead>
                  <TableHead>Account</TableHead>
                  <TableHead>Slot &amp; Level</TableHead>
                  <TableHead>Pathway &amp; Coin</TableHead>
                  <TableHead>Deleted At</TableHead>
                  <TableHead className="text-right">Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {deletionLogs.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="py-10 text-center text-muted-foreground"
                    >
                      No deleted save logs match the current filter.
                    </TableCell>
                  </TableRow>
                ) : (
                  deletionLogs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell>
                        <div className="space-y-0.5">
                          <p className="font-semibold text-foreground">
                            {log.characterName || "(Unnamed)"}
                          </p>
                          {log.title && (
                            <p className="text-xs text-primary">{log.title}</p>
                          )}
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="space-y-0.5">
                          <p className="text-xs font-medium text-foreground">
                            {log.ownerName}
                          </p>
                          <p className="font-mono text-xs text-muted-foreground">
                            {log.ownerEmail}
                          </p>
                        </div>
                      </TableCell>

                      <TableCell className="font-mono text-xs">
                        {formatSaveRomanLabel(log.slotNumber)} · Lv.{log.level}
                      </TableCell>

                      <TableCell className="font-mono text-xs">
                        {PATHWAY_SHORT_LABELS[log.pathway]} ·{" "}
                        <span className="text-primary">{log.coin} Coin</span>
                      </TableCell>

                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(log.deletedAt).toLocaleString("en-US")}
                      </TableCell>

                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedLog(log)}
                        >
                          <EyeIcon aria-hidden="true" />
                          <span>View Snapshot</span>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {totalLogPages > 1 && (
          <nav
            aria-label="Deleted save log pagination"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card/70 px-4 py-3"
          >
            <p className="font-mono text-xs text-muted-foreground">
              Page {logPage} / {totalLogPages}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              {logPage > 1 ? (
                <Button asChild variant="outline" size="sm">
                  <Link
                    href={buildGmPlayersHref({
                      q,
                      role,
                      page,
                      logPage: logPage - 1,
                    })}
                  >
                    <ChevronLeftIcon aria-hidden="true" />
                    <span>Prev</span>
                  </Link>
                </Button>
              ) : (
                <Button variant="outline" size="sm" disabled>
                  <ChevronLeftIcon aria-hidden="true" />
                  <span>Prev</span>
                </Button>
              )}

              {logPages.map((p) => (
                <Button
                  key={p}
                  asChild
                  variant={p === logPage ? "default" : "ghost"}
                  size="sm"
                  className="min-w-9 font-mono"
                >
                  <Link
                    href={buildGmPlayersHref({ q, role, page, logPage: p })}
                    aria-current={p === logPage ? "page" : undefined}
                  >
                    {p}
                  </Link>
                </Button>
              ))}

              {logPage < totalLogPages ? (
                <Button asChild variant="outline" size="sm">
                  <Link
                    href={buildGmPlayersHref({
                      q,
                      role,
                      page,
                      logPage: logPage + 1,
                    })}
                  >
                    <span>Next</span>
                    <ChevronRightIcon aria-hidden="true" />
                  </Link>
                </Button>
              ) : (
                <Button variant="outline" size="sm" disabled>
                  <span>Next</span>
                  <ChevronRightIcon aria-hidden="true" />
                </Button>
              )}
            </div>
          </nav>
        )}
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
