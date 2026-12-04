"use client";

import * as React from "react";
import { FlameIcon, DropletsIcon, LeafIcon, SparklesIcon } from "lucide-react";
import { awakenPathwayAction } from "@/app/actions/gameplay-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getSpriteSrc } from "@/lib/game/assets/sprite-loader";
import { type ActivePathway, PATHWAY_SKILLS } from "@/lib/game/mechanics";
import { cn } from "@/lib/utils";

export interface PathwayMetadata {
  pathway: ActivePathway;
  title: string;
  subtitle: string;
  lore: string;
  effectSummary: string;
  accentTextClass: string;
  accentBorderClass: string;
  accentBgClass: string;
  badgeClass: string;
}

export const PATHWAY_SPARK_INFO: Readonly<Record<ActivePathway, PathwayMetadata>> = {
  FLAMUS: {
    pathway: "FLAMUS",
    title: "Flamus",
    subtitle: "Ngọn Lửa Khởi Nguyên",
    lore: "Tia lửa của Thần Lửa Flamus — ngọn đuốc vĩnh hằng từng giữ ấm cho nhân loại giữa đêm trường. Người thức tỉnh Flamus phóng cầu lửa phát nổ diện rộng để thiêu rụi bầy quái.",
    effectSummary: "Nổ diện rộng (bán kính 44px)",
    accentTextClass: "text-[var(--color-flamus)]",
    accentBorderClass: "border-[var(--color-flamus)]",
    accentBgClass: "bg-[var(--color-flamus)]/15",
    badgeClass:
      "border-[var(--color-flamus)]/50 bg-[var(--color-flamus)]/15 text-[var(--color-flamus)]",
  },
  AQUAMUS: {
    pathway: "AQUAMUS",
    title: "Aquamus",
    subtitle: "Dòng Chảy Thẳm Sâu",
    lore: "Tia lửa của Thần Nước Aquamus — dòng suối thiêng thanh tẩy mọi ô uế tà thần. Người thức tỉnh Aquamus điều khiển luồng nước xuyên thấu nhiều mục tiêu và đẩy lùi kẻ địch.",
    effectSummary: "Xuyên thấu & đẩy lùi (42px)",
    accentTextClass: "text-[var(--color-aquamus)]",
    accentBorderClass: "border-[var(--color-aquamus)]",
    accentBgClass: "bg-[var(--color-aquamus)]/15",
    badgeClass:
      "border-[var(--color-aquamus)]/50 bg-[var(--color-aquamus)]/15 text-[var(--color-aquamus)]",
  },
  BLOOMUS: {
    pathway: "BLOOMUS",
    title: "Bloomus",
    subtitle: "Mầm Sống Vĩnh Hằng",
    lore: "Tia lửa của Thần Sinh Trưởng Bloomus — sức sống bền bỉ nảy mầm giữa khu rừng Late-Night. Người thức tỉnh Bloomus triệu hồi rễ cây đâm xuyên mặt đất, gây sát thương và làm chậm.",
    effectSummary: "Trói rễ & làm chậm 55% (2.8s)",
    accentTextClass: "text-[var(--color-bloomus)]",
    accentBorderClass: "border-[var(--color-bloomus)]",
    accentBgClass: "bg-[var(--color-bloomus)]/15",
    badgeClass:
      "border-[var(--color-bloomus)]/50 bg-[var(--color-bloomus)]/15 text-[var(--color-bloomus)]",
  },
};

const PATHWAY_ORDER: readonly ActivePathway[] = ["FLAMUS", "AQUAMUS", "BLOOMUS"];

function PathwayEmblemIcon({
  pathway,
  className,
}: {
  pathway: ActivePathway;
  className?: string;
}) {
  if (pathway === "FLAMUS") {
    return <FlameIcon aria-hidden="true" className={className} />;
  }
  if (pathway === "AQUAMUS") {
    return <DropletsIcon aria-hidden="true" className={className} />;
  }
  return <LeafIcon aria-hidden="true" className={className} />;
}

export interface PathwaySelectorModalProps {
  open: boolean;
  saveSlotId: string;
  onAwakened: (pathway: ActivePathway) => void;
  onClose?: () => void;
}

function PathwaySelectorBody({
  saveSlotId,
  onAwakened,
  onClose,
}: {
  saveSlotId: string;
  onAwakened: (pathway: ActivePathway) => void;
  onClose?: () => void;
}) {
  const [selectedPathway, setSelectedPathway] =
    React.useState<ActivePathway | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const selectedMeta = selectedPathway
    ? PATHWAY_SPARK_INFO[selectedPathway]
    : null;
  const selectedSkill = selectedPathway
    ? PATHWAY_SKILLS[selectedPathway]
    : null;

  async function handleConfirm() {
    if (!selectedPathway || isSubmitting) return;
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const result = await awakenPathwayAction({
        saveSlotId,
        pathway: selectedPathway,
      });

      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      onAwakened(result.pathway);
    } catch {
      setErrorMessage("Không thể thức tỉnh Pathway lúc này. Vui lòng thử lại.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <DialogContent
      showCloseButton={Boolean(onClose)}
      className="border-primary/40 bg-card/95 sm:max-w-3xl"
    >
      <DialogHeader>
        <div className="flex items-center gap-2">
          <SparklesIcon aria-hidden="true" className="size-5 text-primary" />
          <DialogTitle className="text-xl text-foreground">
            Thức Tỉnh Pathway Spark
          </DialogTitle>
        </div>
        <DialogDescription>
          Chọn 1 trong 3 tia lửa nguyên tố cổ đại. Lựa chọn này chỉ thực hiện một
          lần duy nhất và mở khóa chiêu thức [K] cùng nhiệm vụ đầu tiên.
        </DialogDescription>
      </DialogHeader>

      <div
        role="radiogroup"
        aria-label="Chọn biểu tượng Pathway Spark"
        className="grid gap-3 sm:grid-cols-3"
      >
        {PATHWAY_ORDER.map((pathway) => {
          const meta = PATHWAY_SPARK_INFO[pathway];
          const skill = PATHWAY_SKILLS[pathway];
          const isSelected = selectedPathway === pathway;
          const spriteSrc = getSpriteSrc(skill.spriteKey);

          return (
            <button
              key={pathway}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => {
                setSelectedPathway(pathway);
                setErrorMessage(null);
              }}
              className={cn(
                "group flex flex-col items-center gap-2.5 rounded-xl border p-4 text-center transition-all focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                isSelected
                  ? cn(meta.accentBorderClass, meta.accentBgClass, "shadow-lg")
                  : "border-border bg-muted/40 hover:border-primary/40 hover:bg-muted/70",
              )}
            >
              <div
                className={cn(
                  "flex size-16 items-center justify-center rounded-xl border bg-background/80 p-2",
                  isSelected ? meta.accentBorderClass : "border-border",
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={spriteSrc}
                  alt={`Biểu tượng ${meta.title}`}
                  width={48}
                  height={48}
                  className="pixel-art size-12 object-contain"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-center gap-1.5">
                  <PathwayEmblemIcon
                    pathway={pathway}
                    className={cn("size-4", meta.accentTextClass)}
                  />
                  <span className={cn("text-base font-bold", meta.accentTextClass)}>
                    {meta.title}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">{meta.subtitle}</p>
                <Badge variant="outline" className={cn("text-xs", meta.badgeClass)}>
                  {skill.name}
                </Badge>
              </div>
            </button>
          );
        })}
      </div>

      <section
        aria-live="polite"
        className={cn(
          "rounded-xl border p-4 transition-colors",
          selectedMeta
            ? cn(selectedMeta.accentBorderClass, selectedMeta.accentBgClass)
            : "border-border bg-muted/30",
        )}
      >
        {selectedMeta && selectedSkill ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className={cn("text-base font-bold", selectedMeta.accentTextClass)}>
                {selectedMeta.title} — {selectedSkill.name}
              </h3>
              <Badge variant="outline" className="font-mono text-xs">
                Phím [K] • {selectedSkill.manaCost} Mana
              </Badge>
            </div>

            <p className="text-sm leading-relaxed text-foreground">
              {selectedMeta.lore}
            </p>

            <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
              <div className="rounded-lg border border-border/80 bg-background/60 px-3 py-2">
                <span className="block text-muted-foreground">Chiêu thức</span>
                <span className="font-semibold text-foreground">
                  {selectedSkill.name}
                </span>
              </div>
              <div className="rounded-lg border border-border/80 bg-background/60 px-3 py-2">
                <span className="block text-muted-foreground">Sát thương</span>
                <span className="font-semibold text-foreground">
                  {selectedSkill.damageMultiplier}x ATK
                </span>
              </div>
              <div className="rounded-lg border border-border/80 bg-background/60 px-3 py-2">
                <span className="block text-muted-foreground">Hồi chiêu</span>
                <span className="font-semibold text-foreground">
                  {selectedSkill.cooldownSeconds}s
                </span>
              </div>
              <div className="rounded-lg border border-border/80 bg-background/60 px-3 py-2">
                <span className="block text-muted-foreground">Hiệu ứng</span>
                <span className="font-semibold text-foreground">
                  {selectedMeta.effectSummary}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-center text-sm text-muted-foreground">
            Hãy nhấp vào một trong ba biểu tượng Pathway Spark phía trên để xem lore
            và thông tin chiêu thức chi tiết.
          </p>
        )}
      </section>

      {errorMessage && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {errorMessage}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
        {onClose && (
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Để sau
          </Button>
        )}
        <Button
          type="button"
          onClick={handleConfirm}
          disabled={!selectedPathway || isSubmitting}
        >
          <SparklesIcon aria-hidden="true" className="size-4" />
          <span>
            {isSubmitting ? "Đang thức tỉnh..." : "Xác nhận Thức Tỉnh"}
          </span>
        </Button>
      </div>
    </DialogContent>
  );
}

/**
 * Modal displaying the 3 Pathway Sparks (`Flamus`, `Aquamus`, `Bloomus`) with
 * lore and skill breakdown, wired to `awakenPathwayAction`.
 */
export function PathwaySelectorModal({
  open,
  saveSlotId,
  onAwakened,
  onClose,
}: PathwaySelectorModalProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && onClose) {
          onClose();
        }
      }}
    >
      {open && (
        <PathwaySelectorBody
          key={saveSlotId}
          saveSlotId={saveSlotId}
          onAwakened={onAwakened}
          onClose={onClose}
        />
      )}
    </Dialog>
  );
}
