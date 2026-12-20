"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangleIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  XIcon,
} from "lucide-react";
import { useGmTheme } from "@/components/gm/gm-theme";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  GameButton,
  GamePanel,
  GameRibbonTitle,
  type GameButtonProps,
  type GameButtonVariant,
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
  xs: "min-h-7 max-md:min-h-8 gap-1 px-1.5 text-[11px] leading-none",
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

/** Shared high-contrast surface tokens for Light (default) and Dark (Method C) GM themes. */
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
  "overflow-x-auto rounded-md border border-[#d6b36a]/35 bg-[#272e34]/82 [&_[data-slot=table-container]]:rounded-none [&_[data-slot=table-container]]:border-0 [&_[data-slot=table-container]]:bg-transparent [&_[data-slot=table-header]]:bg-transparent [&_[data-slot=table]]:text-[#f6ecd7]";

export const GM_TABLE_HEAD_CLASS =
  "border-b-2 border-[#c8a156]/55 bg-[#1b2024]/90 text-xs font-semibold tracking-wide text-[#f9dea4] uppercase hover:bg-[#1b2024]/90";

export const GM_TABLE_ROW_CLASS =
  "border-b border-[#d6b36a]/22 text-[#f6ecd7] transition-colors hover:bg-[#fff8ea]/8";

export const GM_LIGHT_TABLE_WRAPPER_CLASS =
  "overflow-x-auto rounded-md border-2 border-[#8a6030]/55 bg-[#fbf2dc] [&_[data-slot=table-container]]:rounded-none [&_[data-slot=table-container]]:border-0 [&_[data-slot=table-container]]:bg-transparent [&_[data-slot=table-header]]:bg-transparent [&_[data-slot=table]]:text-[#2d1b0e]";

export const GM_LIGHT_TABLE_HEAD_CLASS =
  "border-b-2 border-[#8a6030]/55 bg-[#ebd7ab] text-xs font-bold tracking-wide text-[#3a230c] uppercase hover:bg-[#ebd7ab]";

export const GM_LIGHT_TABLE_ROW_CLASS =
  "border-b border-[#8a6030]/22 bg-[#fff9eb] text-[#2d1b0e] transition-colors odd:bg-[#fcf3df] hover:bg-[#f2e2bf]";

export const GM_RESPONSIVE_TABLE_CLASS = "block md:table";

export const GM_RESPONSIVE_TABLE_HEAD_CLASS = "hidden md:table-header-group";

export const GM_RESPONSIVE_TABLE_BODY_CLASS =
  "grid gap-3 p-2 md:table-row-group md:p-0 max-md:[&_tr:last-child]:border";

export const GM_RESPONSIVE_TABLE_ROW_CLASS =
  "flex flex-col gap-2 rounded-lg border p-3 md:table-row md:rounded-none md:border-x-0 md:border-t-0 md:p-0";

export const GM_RESPONSIVE_TABLE_CELL_CLASS =
  "flex items-start justify-between gap-3 p-0 text-right whitespace-normal before:shrink-0 before:text-left before:text-[11px] before:font-semibold before:tracking-wide before:uppercase before:opacity-75 before:content-[attr(data-label)] md:table-cell md:p-3 md:text-left md:whitespace-nowrap md:before:content-none";

export const GM_RESPONSIVE_TABLE_HEADER_CELL_CLASS =
  "block w-full border-b p-0 pb-2 text-left whitespace-normal md:table-cell md:w-auto md:border-b-0 md:p-3 md:whitespace-nowrap";

export const GM_RESPONSIVE_TABLE_STACK_CELL_CLASS =
  "flex flex-col items-stretch gap-1.5 p-0 text-left whitespace-normal before:text-[11px] before:font-semibold before:tracking-wide before:uppercase before:opacity-75 before:content-[attr(data-label)] md:table-cell md:p-3 md:before:content-none";

export const GM_RESPONSIVE_TABLE_ACTIONS_CELL_CLASS =
  "flex items-center justify-end gap-2 border-t p-0 pt-2.5 whitespace-normal md:table-cell md:border-t-0 md:p-3 md:text-right md:whitespace-nowrap";

export const GM_WOOD_BOARD_LINK_CLASS =
  "ts-cursor-pointer inline-flex items-center gap-1.5 rounded-md border-2 border-[#b5874c] bg-[repeating-linear-gradient(0deg,rgba(255,220,165,0.04)_0px,rgba(255,220,165,0.04)_1px,transparent_1px,transparent_4px),linear-gradient(180deg,#6b4426_0%,#4f301a_52%,#3d2413_100%)] px-3 py-1.5 text-xs font-semibold text-[#fff8ea] shadow-[0_0_0_1px_#1b1109,0_2px_0_#1b1109,inset_0_1px_0_rgba(255,232,184,0.32),inset_0_-2px_0_rgba(24,13,6,0.55)] [text-shadow:0_1px_0_rgba(16,12,22,0.9)] transition-colors hover:border-[#e6bd6b] hover:bg-[repeating-linear-gradient(0deg,rgba(255,220,165,0.06)_0px,rgba(255,220,165,0.06)_1px,transparent_1px,transparent_4px),linear-gradient(180deg,#7c502e_0%,#5c3920_52%,#462a16_100%)] hover:text-[#fffdf7] focus-visible:ring-2 focus-visible:ring-amber-300/80 focus-visible:outline-none";

export const GM_WOOD_BOARD_ACTIVE_CLASS =
  "translate-y-[1px] border-[#f3c866] bg-[repeating-linear-gradient(0deg,rgba(255,230,170,0.08)_0px,rgba(255,230,170,0.08)_1px,transparent_1px,transparent_4px),linear-gradient(180deg,#8c5a2e_0%,#6c421f_52%,#533015_100%)] text-[#fffdf7] shadow-[0_0_0_1px_#1b1109,0_1px_0_#1b1109,inset_0_1px_0_rgba(255,240,196,0.5),inset_0_-2px_0_rgba(24,13,6,0.55)] ring-2 ring-[#ffe399]/80 hover:border-[#f8d77f]";

export const GM_HEADER_LINK_CLASS =
  "ts-cursor-pointer [text-shadow:0_2px_0_rgba(16,12,22,0.85)] inline-flex items-center gap-1.5 rounded-md border-2 border-[#7b522a]/85 bg-[#2b1c11]/90 px-3 py-1.5 text-xs font-semibold text-[#f5e7ca] transition-colors hover:border-[#dfb055] hover:bg-[#3a2617] hover:text-[#fff8ea] focus-visible:ring-2 focus-visible:ring-amber-300/80 focus-visible:outline-none group-data-[gm-theme=light]/header:border-[#8b5e2b]/75 group-data-[gm-theme=light]/header:bg-[#fff8e6]/90 group-data-[gm-theme=light]/header:text-[#2d1b0e] group-data-[gm-theme=light]/header:[text-shadow:none] group-data-[gm-theme=light]/header:hover:border-[#5e3a16] group-data-[gm-theme=light]/header:hover:bg-[#f6e6c2]";

export const GM_MODAL_ERROR_CLASS =
  "rounded-lg border-2 border-[#9e2c2c]/70 bg-[#f7d4ce] px-3 py-2 text-sm font-medium text-[#691616]";

export const GM_MOBILE_FRAME_CLASS = "ts-mobile-frame";

export const GM_DIALOG_CONTENT_CLASS =
  "w-[calc(100vw-1rem)] max-h-[90dvh] overflow-y-auto overscroll-contain border-0 bg-transparent p-0 shadow-none";

export const GM_SKELETON_PANEL_CLASS =
  "animate-pulse rounded-lg border-2 border-[#8a6030]/40 bg-[#8a6030]/15";

export const GM_REGULAR_PAPER_STYLE = {
  borderImageWidth: "12px 14px 12px 14px",
  borderWidth: "12px 14px 12px 14px",
} as const;

export const GM_WOOD_PANEL_STYLE = {
  borderImageWidth: "12px 12px 15px 12px",
  borderWidth: "12px 12px 15px 12px",
} as const;

export const GM_SPECIAL_PAPER_STYLE = {
  borderImageWidth: "14px 16px 14px 16px",
  borderWidth: "14px 16px 14px 16px",
} as const;

export const GM_BANNER_MODAL_STYLE = {
  borderImageWidth: "18px 22px 26px 24px",
  borderWidth: "18px 22px 26px 24px",
} as const;

/** Resolves all panel variants, form controls, and table classes for the active GM theme. */
export function getGmThemeClasses(isLight: boolean) {
  return {
    toolbarVariant: "wood-table" as const,
    toolbarStyle: GM_WOOD_PANEL_STYLE,
    surfaceVariant: isLight
      ? ("regular-paper" as const)
      : ("special-paper" as const),
    surfaceStyle: isLight ? GM_REGULAR_PAPER_STYLE : GM_SPECIAL_PAPER_STYLE,
    slotVariant: isLight ? ("banner" as const) : ("wood-table" as const),
    tagSurface: isLight ? ("light" as const) : ("dark" as const),
    inputClass: GM_WOOD_INPUT_CLASS,
    labelClass: GM_WOOD_LABEL_CLASS,
    selectTriggerClass: GM_WOOD_SELECT_TRIGGER_CLASS,
    selectContentClass: GM_WOOD_SELECT_CONTENT_CLASS,
    selectItemClass: GM_WOOD_SELECT_ITEM_CLASS,
    searchIconClass: "text-[#f0d28b]",
    toolbarMetaMonoClass:
      "ts-text-shadow font-mono text-xs font-semibold text-[#f9e7be]",
    insetClass: isLight ? GM_PARCHMENT_INSET_CLASS : GM_SLATE_INSET_CLASS,
    tableWrapperClass: isLight
      ? GM_LIGHT_TABLE_WRAPPER_CLASS
      : GM_TABLE_WRAPPER_CLASS,
    tableHeadRowClass: isLight
      ? GM_LIGHT_TABLE_HEAD_CLASS
      : GM_TABLE_HEAD_CLASS,
    tableHeadCellClass: isLight ? "text-[#3a230c]" : "text-[#f9dea4]",
    tableRowClass: isLight ? GM_LIGHT_TABLE_ROW_CLASS : GM_TABLE_ROW_CLASS,
    headingTextClass: isLight
      ? "text-[#241409]"
      : "ts-text-shadow text-[#fff8ea]",
    bodyTextClass: isLight ? "text-[#3a230c]" : "text-[#ece2cc]",
    mutedTextClass: isLight ? "text-[#5c3d1c]" : "text-[#dfd5bc]",
    accentTextClass: isLight
      ? "font-semibold text-[#8a4f0a]"
      : "font-semibold text-[#ffe399]",
    metaMonoClass: isLight
      ? "font-mono text-xs font-semibold text-[#4a3118]"
      : "ts-text-shadow font-mono text-xs font-semibold text-[#f9e7be]",
    dividerClass: isLight ? "border-[#8a6030]/35" : "border-[#d6b36a]/30",
    emptyCellClass: isLight
      ? "py-10 text-center text-sm text-[#5c3d1c]"
      : "py-10 text-center text-sm text-[#e6dec9]",
  };
}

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

/** High-contrast medieval pill tag that adapts to Light parchment or Dark slate/wood surfaces. */
export function GmTag({
  tone = "neutral",
  surface,
  className,
  children,
  ...props
}: React.ComponentProps<"span"> & {
  tone?: GmTagTone;
  surface?: "dark" | "light";
}) {
  const { isLight } = useGmTheme();
  const resolvedSurface = surface ?? (isLight ? "light" : "dark");

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-1 rounded border px-2 py-0.5 text-[11px] leading-tight font-semibold whitespace-nowrap",
        resolvedSurface === "light"
          ? LIGHT_TAG_STYLES[tone]
          : DARK_TAG_STYLES[tone],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}

/** Shared status / alert banner styled for Light or Dark GM themes. */
export function GmFeedbackBanner({
  kind,
  text,
}: {
  kind: "success" | "error";
  text: string;
}) {
  const { isLight } = useGmTheme();

  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={cn(
        "rounded-lg border-2 px-4 py-2.5 text-sm font-medium",
        isLight
          ? kind === "error"
            ? "border-[#9e2c2c]/75 bg-[#f7d4ce] text-[#691616]"
            : "border-[#256b38]/75 bg-[#d6eed9] text-[#154522]"
          : kind === "error"
            ? "ts-text-shadow border-[#e27a7a]/85 bg-[#4a1c1c]/92 text-[#ffdcdc]"
            : "ts-text-shadow border-[#67c77c]/85 bg-[#193b21]/92 text-[#d5fbd8]",
      )}
    >
      {text}
    </div>
  );
}

/** Consistent Tiny Swords ribbon heading + theme-aware subtitle for `/gm` pages. */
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
  const { isLight } = useGmTheme();

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-3">
        <GameRibbonTitle
          color={ribbonColor}
          size="big"
          as="h1"
          className="max-w-full gap-1.5 max-sm:min-h-[46px] max-sm:text-xs max-sm:tracking-wide sm:gap-2"
        >
          <span aria-hidden="true" className="inline-flex shrink-0 items-center">
            {icon}
          </span>
          <span>{title}</span>
        </GameRibbonTitle>
      </div>
      <p
        className={cn(
          "max-w-none text-sm leading-relaxed",
          isLight
            ? "text-[#4a3118] [&_code]:rounded [&_code]:bg-[#e4d0a3] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs [&_code]:text-[#241409] [&_strong]:text-[#241409]"
            : "text-[#e9ddc3] [&_code]:rounded [&_code]:bg-[#2b1d12] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs [&_code]:text-[#ffe08a] [&_strong]:text-[#fff8ea]",
        )}
      >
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
  closeDisabled = false,
}: {
  ribbonColor?: GameRibbonColor;
  icon?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  extra?: React.ReactNode;
  closeDisabled?: boolean;
}) {
  return (
    <DialogHeader className="min-w-0 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <DialogTitle asChild>
            <h2 className="inline-flex max-w-full min-w-0">
              <GameRibbonTitle
                color={ribbonColor}
                size="small"
                as="span"
                className="max-w-full min-w-0 gap-1.5"
              >
                {icon ? (
                  <span
                    aria-hidden="true"
                    className="inline-flex shrink-0 items-center"
                  >
                    {icon}
                  </span>
                ) : null}
                <span className="truncate">{title}</span>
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
            disabled={closeDisabled}
            aria-label="Close dialog"
            className="shrink-0"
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

export interface GmConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: React.ReactNode;
  details?: React.ReactNode;
  confirmLabel?: string;
  pendingLabel?: string;
  cancelLabel?: string;
  ribbonColor?: GameRibbonColor;
  confirmVariant?: GameButtonVariant;
  icon?: React.ReactNode;
  isPending?: boolean;
  onConfirm: () => void | Promise<void>;
}

/**
 * Tiny Swords parchment confirmation dialog replacing native `window.confirm`
 * across Game Master management screens.
 */
export function GmConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  details,
  confirmLabel = "Confirm",
  pendingLabel = "Processing...",
  cancelLabel = "Cancel",
  ribbonColor = "red",
  confirmVariant = "red",
  icon,
  isPending = false,
  onConfirm,
}: GmConfirmDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && isPending) {
          return;
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent
        showCloseButton={false}
        className={cn(GM_DIALOG_CONTENT_CLASS, "sm:max-w-md")}
      >
        <GamePanel
          variant="banner"
          scale="sm"
          className={cn(
            GM_MOBILE_FRAME_CLASS,
            "w-full drop-shadow-[0_24px_48px_rgba(0,0,0,0.9)]",
          )}
          style={GM_BANNER_MODAL_STYLE}
        >
          <div className="space-y-4">
            <GmModalHeader
              ribbonColor={ribbonColor}
              icon={
                icon ?? (
                  <AlertTriangleIcon aria-hidden="true" className="size-4" />
                )
              }
              title={title}
              description={description}
              closeDisabled={isPending}
            />

            {details ? (
              <div className={cn(GM_PARCHMENT_INSET_CLASS, "p-3 text-xs")}>
                {details}
              </div>
            ) : null}

            <div className="flex flex-wrap justify-end gap-2 border-t-2 border-[#8a6030]/35 pt-3">
              <GmActionButton
                type="button"
                variant="blue"
                size="sm"
                disabled={isPending}
                onClick={() => onOpenChange(false)}
              >
                {cancelLabel}
              </GmActionButton>
              <GmActionButton
                type="button"
                variant={confirmVariant}
                size="sm"
                disabled={isPending}
                onClick={onConfirm}
              >
                {isPending ? pendingLabel : confirmLabel}
              </GmActionButton>
            </div>
          </div>
        </GamePanel>
      </DialogContent>
    </Dialog>
  );
}

/** Shared Tiny Swords pagination bar rendered on a wooden board in both Light and Dark modes. */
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
      className={GM_MOBILE_FRAME_CLASS}
      style={{
        borderImageWidth: "10px 12px 13px 12px",
        borderWidth: "10px 12px 13px 12px",
      }}
    >
      <nav
        aria-label={ariaLabel}
        className="flex flex-col items-center justify-between gap-2 px-1 py-0.5 sm:flex-row sm:flex-wrap sm:gap-3 sm:px-2"
      >
        <p className="ts-text-shadow font-mono text-xs font-semibold text-[#f9e7be]">
          Page {page} / {totalPages}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-1 sm:justify-end sm:gap-1.5">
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
                className="ts-cursor-pointer ts-text-shadow inline-flex min-h-7 max-md:min-h-8 min-w-8 items-center justify-center rounded border-2 border-[#c8a156]/55 bg-[#28180f]/88 px-2 font-mono text-xs font-semibold text-[#f5e7ca] transition-colors hover:border-[#f0c766] hover:text-[#fff8ea] focus-visible:ring-2 focus-visible:ring-amber-300/80 focus-visible:outline-none"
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
