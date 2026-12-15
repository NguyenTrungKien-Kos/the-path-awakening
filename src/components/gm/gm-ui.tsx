import * as React from "react";
import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon, XIcon } from "lucide-react";
import {
  DialogClose,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  GameButton,
  GamePanel,
  GameRibbonTitle,
  type GameButtonProps,
  type GameRibbonColor,
} from "@/components/ui/tiny-swords";
import { cn } from "@/lib/utils";

/** Compact 9-slice border overrides so Tiny Swords buttons fit dense tables, headers, and forms. */
const COMPACT_BUTTON_STYLE: Readonly<
  Record<"xs" | "sm" | "md", React.CSSProperties>
> = {
  xs: {
    borderImageWidth: "7px 8px 9px 8px",
    borderWidth: "7px 8px 9px 8px",
  },
  sm: {
    borderImageWidth: "9px 10px 11px 10px",
    borderWidth: "9px 10px 11px 10px",
  },
  md: {
    borderImageWidth: "11px 12px 13px 12px",
    borderWidth: "11px 12px 13px 12px",
  },
};

const COMPACT_BUTTON_CLASS: Readonly<Record<"xs" | "sm" | "md", string>> = {
  xs: "min-h-7 gap-1 px-1.5 text-[11px] leading-none",
  sm: "min-h-9 gap-1.5 px-2 text-xs leading-tight",
  md: "min-h-10 gap-2 px-3 text-sm leading-tight",
};

export interface GmActionButtonProps extends Omit<GameButtonProps, "size"> {
  size?: "xs" | "sm" | "md";
}

/**
 * Compact Tiny Swords 9-slice tactile button tailored for headers, toolbars,
 * pagination bars, modals, and data tables across `/gm` and `SiteHeader`.
 */
export function GmActionButton({
  size = "sm",
  variant = "blue",
  className,
  style,
  ...props
}: GmActionButtonProps) {
  return (
    <GameButton
      variant={variant}
      size="big"
      className={cn(COMPACT_BUTTON_CLASS[size], className)}
      style={{ ...COMPACT_BUTTON_STYLE[size], ...style }}
      {...props}
    />
  );
}

/** Shared high-contrast styles for Method C (wood-table/special-paper outer, banner/regular-paper modals & KPIs). */
export const GM_WOOD_INPUT_CLASS =
  "border-2 border-[#c8a156]/50 bg-[#23150e]/92 text-[#fff8ea] placeholder:text-[#d8c4a0]/75 focus-visible:border-[#f0c766] focus-visible:ring-2 focus-visible:ring-[#f0c766]/35 disabled:opacity-60";

export const GM_WOOD_SELECT_TRIGGER_CLASS =
  "w-full border-2 border-[#c8a156]/50 bg-[#23150e]/92 text-[#fff8ea] focus-visible:border-[#f0c766] focus-visible:ring-2 focus-visible:ring-[#f0c766]/35 data-[placeholder]:text-[#d8c4a0]/75 [&_svg]:text-[#f0d28b]";

export const GM_WOOD_SELECT_CONTENT_CLASS =
  "border-2 border-[#a87c3d] bg-[#24160e] text-[#fff8ea] shadow-[0_12px_28px_rgba(0,0,0,0.8)]";

export const GM_WOOD_SELECT_ITEM_CLASS =
  "text-[#f6ecd7] focus:bg-[#49301e] focus:text-[#fff8ea]";

export const GM_WOOD_LABEL_CLASS =
  "text-xs font-semibold tracking-wide text-[#fff8ea] ts-text-shadow";

export const GM_PARCHMENT_INPUT_CLASS =
  "border-2 border-[#8a6030] bg-[#fff9eb] text-[#2d1b0e] placeholder:text-[#7c5c36] focus-visible:border-[#1f568d] focus-visible:ring-2 focus-visible:ring-[#1f568d]/30 disabled:border-[#9e855c] disabled:bg-[#dfd0ab] disabled:text-[#664b29]";

export const GM_PARCHMENT_TEXTAREA_CLASS =
  "border-2 border-[#8a6030] bg-[#fff9eb] text-[#2d1b0e] placeholder:text-[#7c5c36] focus-visible:border-[#1f568d] focus-visible:ring-2 focus-visible:ring-[#1f568d]/30";

export const GM_PARCHMENT_SELECT_TRIGGER_CLASS =
  "w-full border-2 border-[#8a6030] bg-[#fff9eb] text-[#2d1b0e] focus-visible:border-[#1f568d] focus-visible:ring-2 focus-visible:ring-[#1f568d]/30 disabled:bg-[#dfd0ab] disabled:text-[#664b29] [&_svg]:text-[#5c3d1c]";

export const GM_PARCHMENT_SELECT_CONTENT_CLASS =
  "border-2 border-[#8a6030] bg-[#f7ead0] text-[#2d1b0e] shadow-[0_12px_28px_rgba(0,0,0,0.65)]";

export const GM_PARCHMENT_SELECT_ITEM_CLASS =
  "text-[#2d1b0e] focus:bg-[#e1c68f] focus:text-[#211309]";

export const GM_PARCHMENT_LABEL_CLASS = "text-xs font-semibold text-[#3a230c]";

export const GM_PARCHMENT_INSET_CLASS =
  "rounded-lg border-2 border-[#8a6030]/45 bg-[#e6d1a4]/75 text-[#2d1b0e]";

export const GM_SLATE_INSET_CLASS =
  "rounded-lg border border-[#d6b36a]/35 bg-[#22282d]/72 text-[#f6ecd7]";

export const GM_TABLE_WRAPPER_CLASS =
  "overflow-x-auto rounded-md border border-[#d6b36a]/35 bg-[#272e34]/82";

export const GM_TABLE_HEAD_CLASS =
  "border-b-2 border-[#c8a156]/55 bg-[#1b2024]/90 text-xs font-semibold tracking-wide text-[#f9dea4] uppercase";

export const GM_TABLE_ROW_CLASS =
  "border-b border-[#d6b36a]/22 text-[#f6ecd7] transition-colors hover:bg-[#fff8ea]/8";

export const GM_HEADER_LINK_CLASS =
  "ts-cursor-pointer ts-text-shadow inline-flex items-center gap-1.5 rounded-md border-2 border-[#7b522a]/85 bg-[#2b1c11]/90 px-3 py-1.5 text-xs font-semibold text-[#f5e7ca] transition-colors hover:border-[#dfb055] hover:bg-[#3a2617] hover:text-[#fff8ea] focus-visible:ring-2 focus-visible:ring-amber-300/80 focus-visible:outline-none";

export const GM_MODAL_ERROR_CLASS =
  "rounded-lg border-2 border-[#9e2c2c]/70 bg-[#f7d4ce] px-3 py-2 text-sm font-medium text-[#691616]";

export const GM_DIALOG_CONTENT_CLASS =
  "max-h-[92vh] overflow-y-auto border-0 bg-transparent p-0 shadow-none";

export const GM_SKELETON_PANEL_CLASS =
  "animate-pulse rounded-lg border-2 border-[#8a6030]/50 bg-[#2a1f16]/75";

export type GmTagTone = "gold" | "blue" | "green" | "red" | "purple" | "neutral";

const DARK_TAG_STYLES: Readonly<Record<GmTagTone, string>> = {
  gold: "border-[#e5b34c]/75 bg-[#523915]/90 text-[#ffe6a3]",
  blue: "border-[#66b8e8]/70 bg-[#193b54]/90 text-[#cceeff]",
  green: "border-[#67c77c]/70 bg-[#1b4227]/90 text-[#cdf9d3]",
  red: "border-[#e27a7a]/75 bg-[#572020]/90 text-[#ffd8d8]",
  purple: "border-[#b794f6]/75 bg-[#3c2661]/90 text-[#eedfff]",
  neutral: "border-[#e2d4b7]/45 bg-[#2d343a]/90 text-[#f3ebd8]",
};

const LIGHT_TAG_STYLES: Readonly<Record<GmTagTone, string>> = {
  gold: "border-[#996818]/75 bg-[#f3dfab] text-[#4c3004]",
  blue: "border-[#1f568d]/70 bg-[#d5e8f8] text-[#14395e]",
  green: "border-[#256b38]/70 bg-[#d4edd8] text-[#164523]",
  red: "border-[#962a2a]/70 bg-[#f7d5d0] text-[#661717]",
  purple: "border-[#63389b]/70 bg-[#e9dcf8] text-[#3d1e69]",
  neutral: "border-[#7d5e37]/60 bg-[#eadbc0] text-[#3a250d]",
};

/** High-contrast medieval pill tag that adapts to dark slate/wood or light parchment surfaces. */
export function GmTag({
  tone = "neutral",
  surface = "dark",
  className,
  children,
  ...props
}: React.ComponentProps<"span"> & {
  tone?: GmTagTone;
  surface?: "dark" | "light";
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-1 rounded border px-2 py-0.5 text-[11px] leading-tight font-semibold whitespace-nowrap",
        surface === "light" ? LIGHT_TAG_STYLES[tone] : DARK_TAG_STYLES[tone],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}

/** Shared status / alert banner styled for the warm dark GM console. */
export function GmFeedbackBanner({
  kind,
  text,
}: {
  kind: "success" | "error";
  text: string;
}) {
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={cn(
        "ts-text-shadow rounded-lg border-2 px-4 py-2.5 text-sm font-medium",
        kind === "error"
          ? "border-[#e27a7a]/85 bg-[#4a1c1c]/92 text-[#ffdcdc]"
          : "border-[#67c77c]/85 bg-[#193b21]/92 text-[#d5fbd8]",
      )}
    >
      {text}
    </div>
  );
}

/** Consistent Tiny Swords ribbon heading + warm cream subtitle for `/gm` pages. */
export function GmPageHeader({
  ribbonColor,
  icon,
  title,
  description,
}: {
  ribbonColor: GameRibbonColor;
  icon: React.ReactNode;
  title: string;
  description: React.ReactNode;
}) {
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-3">
        <GameRibbonTitle color={ribbonColor} size="big" as="h1" className="gap-2">
          <span aria-hidden="true" className="inline-flex shrink-0 items-center">
            {icon}
          </span>
          <span>{title}</span>
        </GameRibbonTitle>
      </div>
      <p className="max-w-3xl text-sm leading-relaxed text-[#e9ddc3]">
        {description}
      </p>
    </div>
  );
}

/** Reusable Tiny Swords parchment dialog header with ribbon title and red square X close button. */
export function GmModalHeader({
  ribbonColor = "blue",
  icon,
  title,
  description,
  extra,
}: {
  ribbonColor?: GameRibbonColor;
  icon?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  extra?: React.ReactNode;
}) {
  return (
    <DialogHeader className="space-y-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <DialogTitle asChild>
            <h2 className="inline-flex">
              <GameRibbonTitle
                color={ribbonColor}
                size="small"
                as="span"
                className="gap-1.5"
              >
                {icon ? (
                  <span
                    aria-hidden="true"
                    className="inline-flex shrink-0 items-center"
                  >
                    {icon}
                  </span>
                ) : null}
                <span>{title}</span>
              </GameRibbonTitle>
            </h2>
          </DialogTitle>
          {extra}
        </div>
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
      {description ? (
        <DialogDescription className="text-sm text-[#4a3118]">
          {description}
        </DialogDescription>
      ) : null}
    </DialogHeader>
  );
}

/** Shared Tiny Swords `wood-table` pagination bar preserving URL `<Link>` semantics. */
export function GmPaginationBar({
  ariaLabel,
  page,
  totalPages,
  pageNumbers,
  hrefForPage,
}: {
  ariaLabel: string;
  page: number;
  totalPages: number;
  pageNumbers: readonly number[];
  hrefForPage: (pageNumber: number) => string;
}) {
  if (totalPages <= 1) {
    return null;
  }

  return (
    <GamePanel
      variant="wood-table"
      scale="sm"
      style={{
        borderImageWidth: "10px 12px 13px 12px",
        borderWidth: "10px 12px 13px 12px",
      }}
    >
      <nav
        aria-label={ariaLabel}
        className="flex flex-wrap items-center justify-between gap-3 px-2 py-0.5"
      >
        <p className="ts-text-shadow font-mono text-xs font-semibold text-[#f9e7be]">
          Page {page} / {totalPages}
        </p>

        <div className="flex flex-wrap items-center gap-1.5">
          {page > 1 ? (
            <GmActionButton asChild variant="blue" size="xs">
              <Link href={hrefForPage(page - 1)}>
                <ChevronLeftIcon aria-hidden="true" className="size-3.5" />
                <span>Prev</span>
              </Link>
            </GmActionButton>
          ) : (
            <GmActionButton variant="blue" size="xs" disabled>
              <ChevronLeftIcon aria-hidden="true" className="size-3.5" />
              <span>Prev</span>
            </GmActionButton>
          )}

          {pageNumbers.map((pageNumber) => {
            const isCurrent = pageNumber === page;
            return isCurrent ? (
              <GmActionButton
                key={pageNumber}
                asChild
                variant="blue"
                size="xs"
                pressed
                className="min-w-8 font-mono"
              >
                <Link href={hrefForPage(pageNumber)} aria-current="page">
                  {pageNumber}
                </Link>
              </GmActionButton>
            ) : (
              <Link
                key={pageNumber}
                href={hrefForPage(pageNumber)}
                className="ts-cursor-pointer ts-text-shadow inline-flex min-h-7 min-w-8 items-center justify-center rounded border-2 border-[#c8a156]/55 bg-[#28180f]/88 px-2 font-mono text-xs font-semibold text-[#f5e7ca] transition-colors hover:border-[#f0c766] hover:text-[#fff8ea] focus-visible:ring-2 focus-visible:ring-amber-300/80 focus-visible:outline-none"
              >
                {pageNumber}
              </Link>
            );
          })}

          {page < totalPages ? (
            <GmActionButton asChild variant="blue" size="xs">
              <Link href={hrefForPage(page + 1)}>
                <span>Next</span>
                <ChevronRightIcon aria-hidden="true" className="size-3.5" />
              </Link>
            </GmActionButton>
          ) : (
            <GmActionButton variant="blue" size="xs" disabled>
              <span>Next</span>
              <ChevronRightIcon aria-hidden="true" className="size-3.5" />
            </GmActionButton>
          )}
        </div>
      </nav>
    </GamePanel>
  );
}
