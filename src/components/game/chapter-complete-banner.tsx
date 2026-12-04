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
              <span>HOÀN THÀNH CHƯƠNG I — SHIVERING CANDLE</span>
            </Badge>
          </div>
          <DialogTitle className="flex items-center gap-2 pt-2 text-2xl font-bold text-primary">
            <CrownIcon aria-hidden="true" className="size-6 shrink-0" />
            <span>
              Chúc mừng {characterName}!
            </span>
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
            Bạn đã hoàn tất toàn bộ 7 nhiệm vụ chính tại Shivering Candle và đạt mốc
            thức tỉnh sức mạnh Cấp {level}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-xl border border-primary/40 bg-background/80 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <FlameIcon aria-hidden="true" className="size-4 text-[var(--color-flamus)]" />
              <span className="text-sm font-semibold text-foreground">
                Ngọn Đuốc Vĩnh Hằng đã rực cháy sắc lửa Flamus!
              </span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
              Warlordz Lv.20 đã bị đánh bại nơi Đền Thờ Cổ. Dân làng tôn vinh bạn với danh
              hiệu <strong className="text-primary">{title ?? "Người Bảo Hộ Shivering Candle"}</strong>.
              Cánh cổng dẫn sang vùng đất mới ngoài Shivering Candle đã sẵn sàng mở khóa
              (tạm dừng tại chương hiện tại).
            </p>
          </div>

          <dl className="grid grid-cols-3 gap-2 rounded-xl border border-border bg-muted/40 p-3 text-center">
            <div>
              <dt className="text-[11px] text-muted-foreground uppercase">Pathway</dt>
              <dd className="font-mono text-sm font-bold text-foreground">{pathway}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted-foreground uppercase">Cấp độ</dt>
              <dd className="font-mono text-sm font-bold text-primary">Lv.{level}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted-foreground uppercase">Kho báu</dt>
              <dd className="font-mono text-sm font-bold text-foreground">{coin} Coin</dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
            <Button asChild variant="outline" size="sm">
              <Link href="/codex">Xem Bách Khoa (/codex)</Link>
            </Button>
            <Button type="button" size="sm" onClick={onDismiss}>
              Tiếp tục khám phá Shivering Candle
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
