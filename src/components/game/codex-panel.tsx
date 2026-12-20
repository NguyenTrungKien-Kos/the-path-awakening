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
import { GameButton } from "@/components/ui/tiny-swords";
import type { UiSoundKey } from "@/lib/game/audio/sound-engine";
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
  onUiSound?: (key: UiSoundKey) => void;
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
  onUiSound,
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
      className="border-0 bg-transparent p-0 shadow-none sm:max-w-5xl [@media(max-height:500px)]:w-[min(38rem,82vw)] [@media(max-height:500px)]:max-w-[82vw] [@media(max-height:500px)]:max-h-[78dvh]"
    >
      <div className="w-full">
        <CodexBoard
          result={result}
          mode="local"
          onNavigate={handleNavigate}
          onUiSound={onUiSound}
          header={
            <DialogHeader>
              <div className="flex flex-wrap items-center justify-between gap-2 [@media(max-height:500px)]:flex-nowrap">
                <DialogTitle asChild>
                  <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight text-[#fff8ea] [text-shadow:0_2px_0_rgba(16,12,22,0.85)] sm:text-2xl [@media(max-height:500px)]:text-base">
                    <BookOpenIcon
                      aria-hidden="true"
                      className="size-5 text-amber-300 [@media(max-height:500px)]:size-4"
                    />
                    <span>World Codex</span>
                  </h2>
                </DialogTitle>

                <DialogClose asChild>
                  <GameButton
                    type="button"
                    variant="red"
                    size="tiny"
                    shape="square"
                    aria-label="Close dialog"
                    className="shrink-0 [@media(max-height:500px)]:size-7"
                    icon={<XIcon aria-hidden="true" className="size-3.5" />}
                  />
                </DialogClose>
              </div>
              <DialogDescription className="sr-only">
                World Codex
              </DialogDescription>
            </DialogHeader>
          }
        />
      </div>
    </DialogContent>
  );
}

/**
 * In-game World Codex modal sharing the Tiny Swords `CodexBoard` UI with `/codex`.
 */
export function CodexPanel({
  open,
  monsters,
  items,
  onClose,
  onUiSound,
}: CodexPanelProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose();
        }
      }}
    >
      {open && (
        <CodexPanelBody
          monsters={monsters}
          items={items}
          onUiSound={onUiSound}
        />
      )}
    </Dialog>
  );
}
