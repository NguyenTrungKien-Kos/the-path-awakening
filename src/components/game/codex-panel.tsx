"use client";

import * as React from "react";
import { BookOpenIcon, XIcon } from "lucide-react";
import { CodexBoard } from "@/components/codex/codex-board";
import type { CodexNavigationParams } from "@/components/codex/codex-filter-bar";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { GameButton, GameRibbonTitle } from "@/components/ui/tiny-swords";
import {
  queryLocalCodexEntries,
  type LocalCodexQueryParams,
} from "@/lib/queries/codex-local";
import type {
  CodexItemRecord,
  CodexMonsterRecord,
} from "@/lib/queries/codex-queries";

export interface CodexPanelProps {
  open: boolean;
  monsters: readonly CodexMonsterRecord[];
  items: readonly CodexItemRecord[];
  onClose: () => void;
}

const DEFAULT_CODEX_QUERY: LocalCodexQueryParams = {
  tab: "monsters",
  q: "",
  category: "ALL",
  page: 1,
};

function CodexPanelBody({
  monsters,
  items,
}: Omit<CodexPanelProps, "open" | "onClose">) {
  const [query, setQuery] =
    React.useState<LocalCodexQueryParams>(DEFAULT_CODEX_QUERY);

  const result = React.useMemo(
    () => queryLocalCodexEntries(monsters, items, query),
    [monsters, items, query],
  );

  const handleNavigate = React.useCallback((next: CodexNavigationParams) => {
    setQuery((prev) => ({
      tab: next.tab ?? prev.tab,
      q: next.q ?? prev.q,
      category: next.category ?? prev.category,
      page: next.page ?? 1,
    }));
  }, []);

  return (
    <DialogContent
      showCloseButton={false}
      className="max-h-[92vh] overflow-y-auto border-0 bg-transparent p-0 shadow-none sm:max-w-5xl"
    >
      <CodexBoard
        result={result}
        mode="local"
        onNavigate={handleNavigate}
        header={
          <DialogHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <DialogTitle asChild>
                <GameRibbonTitle color="purple" size="small" as="h2">
                  <BookOpenIcon aria-hidden="true" className="mr-1.5 size-4" />
                  <span>World Codex</span>
                </GameRibbonTitle>
              </DialogTitle>

              <div className="flex items-center gap-2">
                <GameRibbonTitle color="black" size="tag" as="span">
                  {monsters.length} monsters · {items.length} items
                </GameRibbonTitle>
                <DialogClose asChild>
                  <GameButton
                    type="button"
                    variant="red"
                    size="tiny"
                    shape="square"
                    aria-label="Close dialog"
                    icon={<XIcon aria-hidden="true" className="size-3.5" />}
                  />
                </DialogClose>
              </div>
            </div>
            <DialogDescription className="text-sm text-[#e5d5b5]">
              Browse monsters, Bosses, weapons, potions, and crystals across
              Shivering Candle without leaving your adventure.
            </DialogDescription>
          </DialogHeader>
        }
      />
    </DialogContent>
  );
}

/**
 * In-game World Codex modal sharing the Tiny Swords `CodexBoard` UI with `/codex`.
 */
export function CodexPanel({ open, monsters, items, onClose }: CodexPanelProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose();
        }
      }}
    >
      {open && <CodexPanelBody monsters={monsters} items={items} />}
    </Dialog>
  );
}
