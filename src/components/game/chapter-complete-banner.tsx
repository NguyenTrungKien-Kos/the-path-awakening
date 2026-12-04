"use client";

import { CrownIcon, FlameIcon, SparklesIcon } from "lucide-react";
import Link from "next/link";
import type { PathwayType } from "@/generated/prisma/enums";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface ChapterCompleteBannerProps {
  open: boolean;
  characterName: string;
  title: string | null;
  pathway: PathwayType;
  level: number;
  coin: number;
  onDismiss: () => void;
}

/**
 * Celebratory modal/banner shown once the player defeats Warlordz (MQ7),
 * restores the Eternal Torch of Shivering Candle, and reaches Level 20+.
 */
export function ChapterCompleteBanner({
  open,
  characterName,
  title,
  pathway,
  level,
  coin,
  onDismiss,
}: ChapterCompleteBannerProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onDismiss();
        }
      }}
    >
      <DialogContent className="border-primary/50 bg-card/95 sm:max-w-xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2 pr-8">
            <Badge variant="outline" className="border-primary/60 bg-primary/15 text-primary">
              <SparklesIcon aria-hidden="true" className="mr-1 size-3.5" />
              <span>CHAPTER I COMPLETE — SHIVERING CANDLE</span>
            </Badge>
          </div>
          <DialogTitle className="flex items-center gap-2 pt-2 text-2xl font-bold text-primary">
            <CrownIcon aria-hidden="true" className="size-6 shrink-0" />
            <span>
              Congratulations, {characterName}!
            </span>
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
            You have completed all 7 main quests in Shivering Candle and awakened
            your strength at Level {level}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-xl border border-primary/40 bg-background/80 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <FlameIcon aria-hidden="true" className="size-4 text-[var(--color-flamus)]" />
              <span className="text-sm font-semibold text-foreground">
                The Eternal Torch blazes once more with the fire of Flamus!
              </span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
              Warlordz Lv.20 has fallen within the Ancient Temple. The villagers honor
              you with the title{" "}
              <strong className="text-primary">
                {title ?? "Guardian of Shivering Candle"}
              </strong>
              . The gate to the new region beyond Shivering Candle is now ready to
              open (concluding the current chapter).
            </p>
          </div>

          <dl className="grid grid-cols-3 gap-2 rounded-xl border border-border bg-muted/40 p-3 text-center">
            <div>
              <dt className="text-[11px] text-muted-foreground uppercase">Pathway</dt>
              <dd className="font-mono text-sm font-bold text-foreground">{pathway}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted-foreground uppercase">Level</dt>
              <dd className="font-mono text-sm font-bold text-primary">Lv.{level}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted-foreground uppercase">Treasure</dt>
              <dd className="font-mono text-sm font-bold text-foreground">{coin} Coin</dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
            <Button asChild variant="outline" size="sm">
              <Link href="/codex">Open Codex (/codex)</Link>
            </Button>
            <Button type="button" size="sm" onClick={onDismiss}>
              Continue Exploring Shivering Candle
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
