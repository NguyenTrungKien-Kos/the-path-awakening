"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CoinsIcon,
  HeartIcon,
  MapPinIcon,
  PencilIcon,
  RotateCcwIcon,
  SearchIcon,
  ShieldIcon,
  SkullIcon,
  SwordIcon,
} from "lucide-react";
import { updateGmMonsterAction } from "@/app/actions/gm-monster-actions";
import type { MonsterCategory } from "@/generated/prisma/enums";
import { useGmTheme } from "@/components/gm/gm-theme";
import {
  getGmThemeClasses,
  GM_BANNER_MODAL_STYLE,
  GM_DIALOG_CONTENT_CLASS,
  GM_MODAL_ERROR_CLASS,
  GM_PARCHMENT_INPUT_CLASS,
  GM_PARCHMENT_LABEL_CLASS,
  GM_PARCHMENT_TEXTAREA_CLASS,
  GmActionButton,
  GmFeedbackBanner,
  GmModalHeader,
  GmTag,
} from "@/components/gm/gm-ui";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { GamePanel, GameSlotFrame } from "@/components/ui/tiny-swords";
import { isValidSpriteKey, type SpriteKey } from "@/lib/game/assets/manifest";
import { getSpriteSrc } from "@/lib/game/assets/sprite-loader";
import { cn } from "@/lib/utils";
import { buildGmMonstersHref } from "@/lib/validations/gm";
import { formatMapDisplayName } from "@/lib/validations/save";
import {
  MAX_SEARCH_QUERY_LENGTH,
  MONSTER_CATEGORIES,
  MONSTER_CATEGORY_LABELS,
} from "@/lib/validations/search-params";

export interface GmMonsterRow {
  id: string;
  slug: string;
  name: string;
  category: MonsterCategory;
  lore: string;
  spriteKey: string;
  habitatMap: string;
  level: number;
  maxHp: number;
  atk: number;
  def: number;
  speed: number;
  expReward: number;
  coinMin: number;
  coinMax: number;
  isBoss: boolean;
}

export interface GmMonstersManagerProps {
  monsters: readonly GmMonsterRow[];
  q: string;
  category: "ALL" | MonsterCategory;
}

function MonsterEditorDialog({
  open,
  monster,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  monster: GmMonsterRow | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (message: string) => void;
}) {
  const [maxHp, setMaxHp] = React.useState(String(monster?.maxHp ?? 100));
  const [atk, setAtk] = React.useState(String(monster?.atk ?? 10));
  const [def, setDef] = React.useState(String(monster?.def ?? 2));
  const [speed, setSpeed] = React.useState(String(monster?.speed ?? 70));
  const [expReward, setExpReward] = React.useState(
    String(monster?.expReward ?? 30),
  );
  const [coinMin, setCoinMin] = React.useState(String(monster?.coinMin ?? 5));
  const [coinMax, setCoinMax] = React.useState(String(monster?.coinMax ?? 10));
  const [lore, setLore] = React.useState(monster?.lore ?? "");
  const [error, setError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  if (!monster) {
    return null;
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const res = await updateGmMonsterAction({
        id: monster.id,
        maxHp: Number(maxHp),
        atk: Number(atk),
        def: Number(def),
        speed: Number(speed),
        expReward: Number(expReward),
        coinMin: Number(coinMin),
        coinMax: Number(coinMax),
        lore,
      });

      if (!res.ok) {
        setError(res.error);
        return;
      }

      onSaved(res.message);
      onOpenChange(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className={cn(GM_DIALOG_CONTENT_CLASS, "sm:max-w-xl")}
      >
        <GamePanel
          variant="banner"
          scale="sm"
          className="ts-mobile-frame w-full drop-shadow-[0_24px_48px_rgba(0,0,0,0.9)]"
          style={GM_BANNER_MODAL_STYLE}
        >
          <div className="space-y-4">
            <GmModalHeader
              ribbonColor="red"
              icon={<SkullIcon className="size-4" />}
              title={`Edit Monster: ${monster.name} (Lv.${monster.level})`}
              description="Adjust combat stats, Coin drops, EXP, and Bestiary & Codex Lore."
            />

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div role="alert" className={GM_MODAL_ERROR_CLASS}>
                  {error}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="gm-mon-hp"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    Max HP
                  </Label>
                  <Input
                    id="gm-mon-hp"
                    type="number"
                    min={1}
                    value={maxHp}
                    onChange={(e) => setMaxHp(e.target.value)}
                    required
                    className={GM_PARCHMENT_INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="gm-mon-atk"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    ATK
                  </Label>
                  <Input
                    id="gm-mon-atk"
                    type="number"
                    min={1}
                    value={atk}
                    onChange={(e) => setAtk(e.target.value)}
                    required
                    className={GM_PARCHMENT_INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="gm-mon-def"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    DEF
                  </Label>
                  <Input
                    id="gm-mon-def"
                    type="number"
                    min={0}
                    value={def}
                    onChange={(e) => setDef(e.target.value)}
                    required
                    className={GM_PARCHMENT_INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="gm-mon-speed"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    Speed
                  </Label>
                  <Input
                    id="gm-mon-speed"
                    type="number"
                    min={10}
                    max={300}
                    value={speed}
                    onChange={(e) => setSpeed(e.target.value)}
                    required
                    className={GM_PARCHMENT_INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="gm-mon-exp"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    EXP Reward
                  </Label>
                  <Input
                    id="gm-mon-exp"
                    type="number"
                    min={0}
                    value={expReward}
                    onChange={(e) => setExpReward(e.target.value)}
                    required
                    className={GM_PARCHMENT_INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="gm-mon-coin-min"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    Min Coin
                  </Label>
                  <Input
                    id="gm-mon-coin-min"
                    type="number"
                    min={0}
                    value={coinMin}
                    onChange={(e) => setCoinMin(e.target.value)}
                    required
                    className={GM_PARCHMENT_INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-3">
                  <Label
                    htmlFor="gm-mon-coin-max"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    Max Coin
                  </Label>
                  <Input
                    id="gm-mon-coin-max"
                    type="number"
                    min={0}
                    value={coinMax}
                    onChange={(e) => setCoinMax(e.target.value)}
                    required
                    className={GM_PARCHMENT_INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="gm-mon-lore"
                  className={GM_PARCHMENT_LABEL_CLASS}
                >
                  Bestiary Lore Description
                </Label>
                <Textarea
                  id="gm-mon-lore"
                  rows={3}
                  value={lore}
                  onChange={(e) => setLore(e.target.value)}
                  required
                  className={GM_PARCHMENT_TEXTAREA_CLASS}
                />
              </div>

              <div className="flex flex-wrap justify-end gap-2 border-t-2 border-[#8a6030]/35 pt-3">
                <GmActionButton
                  type="button"
                  variant="red"
                  size="sm"
                  onClick={() => onOpenChange(false)}
                >
                  Cancel
                </GmActionButton>
                <GmActionButton
                  type="submit"
                  variant="blue"
                  size="sm"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Saving..." : "Save Stats"}
                </GmActionButton>
              </div>
            </form>
          </div>
        </GamePanel>
      </DialogContent>
    </Dialog>
  );
}

export function GmMonstersManager({
  monsters,
  q,
  category,
}: GmMonstersManagerProps) {
  const router = useRouter();
  const { isLight } = useGmTheme();
  const t = getGmThemeClasses(isLight);
  const [searchInput, setSearchInput] = React.useState(q);
  const [prevQ, setPrevQ] = React.useState(q);
  if (q !== prevQ) {
    setPrevQ(q);
    setSearchInput(q);
  }

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingMonster, setEditingMonster] =
    React.useState<GmMonsterRow | null>(null);
  const [feedback, setFeedback] = React.useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const handleFilterSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    router.push(buildGmMonstersHref({ q: searchInput, category }));
  };

  const handleSaved = (message: string) => {
    setFeedback({ kind: "success", text: message });
    router.refresh();
  };

  const hasFilters = q.trim().length > 0 || category !== "ALL";

  return (
    <div className="space-y-4">
      {feedback && (
        <GmFeedbackBanner kind={feedback.kind} text={feedback.text} />
      )}

      <GamePanel
        variant={t.toolbarVariant}
        scale="sm"
        className="ts-mobile-frame drop-shadow-[0_10px_22px_rgba(0,0,0,0.32)]"
        style={t.toolbarStyle}
      >
        <form
          action="/gm/monsters"
          method="get"
          onSubmit={handleFilterSubmit}
          className="no-scrollbar flex flex-nowrap items-end gap-2 overflow-x-auto px-1 pb-0.5 md:grid md:grid-cols-[1fr_200px_auto] md:items-end md:gap-3 md:overflow-visible md:pb-0"
        >
          <div className="flex min-w-44 shrink-0 flex-1 flex-col gap-1.5 md:min-w-0 md:flex-none">
            <Label
              htmlFor="gm-monsters-search"
              className={cn(t.labelClass, "whitespace-nowrap")}
            >
              Search Monster / Boss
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
                id="gm-monsters-search"
                name="q"
                type="search"
                maxLength={MAX_SEARCH_QUERY_LENGTH}
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Monster name, Boss, or Lore..."
                className={cn(t.inputClass, "h-9 pl-9")}
              />
            </div>
          </div>

          <div className="flex w-36 shrink-0 flex-col gap-1.5 md:w-auto md:min-w-0">
            <Label
              htmlFor="gm-monsters-category"
              className={cn(t.labelClass, "whitespace-nowrap")}
            >
              Category
            </Label>
            <div>
              <Select
                value={category}
                onValueChange={(nextCategory) =>
                  router.push(
                    buildGmMonstersHref({
                      q: searchInput,
                      category: nextCategory as "ALL" | MonsterCategory,
                    }),
                  )
                }
              >
                <SelectTrigger
                  id="gm-monsters-category"
                  className={cn(
                    t.selectTriggerClass,
                    "data-[size=default]:h-9",
                  )}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className={t.selectContentClass}>
                  <SelectItem value="ALL" className={t.selectItemClass}>
                    All Categories
                  </SelectItem>
                  {MONSTER_CATEGORIES.map((cat) => (
                    <SelectItem
                      key={cat}
                      value={cat}
                      className={t.selectItemClass}
                    >
                      {MONSTER_CATEGORY_LABELS[cat]}
                    </SelectItem>
                  ))}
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
              Filter
            </GmActionButton>
            {hasFilters && (
              <GmActionButton
                asChild
                variant="red"
                size="sm"
                className="h-9 shrink-0 whitespace-nowrap"
              >
                <Link href="/gm/monsters">
                  <RotateCcwIcon aria-hidden="true" className="size-3.5" />
                  <span>Reset</span>
                </Link>
              </GmActionButton>
            )}
          </div>
        </form>
      </GamePanel>

      {monsters.length === 0 ? (
        <GamePanel
          variant={t.surfaceVariant}
          scale="sm"
          className="ts-mobile-frame"
          style={t.surfaceStyle}
        >
          <p className={cn("py-10 text-center text-sm", t.mutedTextClass)}>
            No creatures match the current filter.
          </p>
        </GamePanel>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {monsters.map((monster) => {
            const spriteKey: SpriteKey = isValidSpriteKey(monster.spriteKey)
              ? monster.spriteKey
              : "monster-spider";

            return (
              <GamePanel
                key={monster.id}
                variant={t.surfaceVariant}
                scale="sm"
                className={cn(
                  "ts-mobile-frame flex h-full flex-col justify-between gap-3 drop-shadow-[0_10px_22px_rgba(0,0,0,0.32)]",
                  monster.isBoss &&
                    (isLight
                      ? "ring-2 ring-[#9e2c2c]/65"
                      : "ring-2 ring-[#e27a7a]/70"),
                )}
                style={t.surfaceStyle}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start gap-3">
                    <GameSlotFrame
                      variant={t.slotVariant}
                      size="md"
                      className="size-16"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={getSpriteSrc(spriteKey)}
                        alt={monster.name}
                        width={48}
                        height={48}
                        className="pixel-art size-11 object-contain"
                      />
                    </GameSlotFrame>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3
                          className={cn(
                            "text-base font-bold",
                            t.headingTextClass,
                          )}
                        >
                          {monster.name}
                        </h3>
                        {monster.isBoss && <GmTag tone="red">BOSS</GmTag>}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <GmTag tone="neutral">
                          {MONSTER_CATEGORY_LABELS[monster.category]}
                        </GmTag>
                        <GmTag tone="gold" className="font-mono">
                          Lv.{monster.level}
                        </GmTag>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1",
                            t.mutedTextClass,
                          )}
                        >
                          <MapPinIcon
                            aria-hidden="true"
                            className={cn(
                              "size-3.5",
                              isLight ? "text-[#8a4f0a]" : "text-[#f5cc66]",
                            )}
                          />
                          {formatMapDisplayName(monster.habitatMap)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <p className={cn("text-xs leading-relaxed", t.bodyTextClass)}>
                    {monster.lore}
                  </p>
                </div>

                <div className={cn("space-y-3 border-t pt-3", t.dividerClass)}>
                  <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
                    <div className={cn(t.insetClass, "px-2 py-1.5")}>
                      <dt
                        className={cn(
                          "flex items-center gap-1",
                          t.mutedTextClass,
                        )}
                      >
                        <HeartIcon
                          aria-hidden="true"
                          className={cn(
                            "size-3",
                            isLight ? "text-[#962a2a]" : "text-[#ff9494]",
                          )}
                        />
                        <span>HP</span>
                      </dt>
                      <dd
                        className={cn(
                          "mt-0.5 font-mono font-semibold",
                          isLight ? "text-[#241409]" : "text-[#fff8ea]",
                        )}
                      >
                        {monster.maxHp}
                      </dd>
                    </div>

                    <div className={cn(t.insetClass, "px-2 py-1.5")}>
                      <dt
                        className={cn(
                          "flex items-center gap-1",
                          t.mutedTextClass,
                        )}
                      >
                        <SwordIcon
                          aria-hidden="true"
                          className={cn(
                            "size-3",
                            isLight ? "text-[#b5481a]" : "text-[#ff9f70]",
                          )}
                        />
                        <span>ATK</span>
                      </dt>
                      <dd
                        className={cn(
                          "mt-0.5 font-mono font-semibold",
                          isLight ? "text-[#241409]" : "text-[#fff8ea]",
                        )}
                      >
                        {monster.atk}
                      </dd>
                    </div>

                    <div className={cn(t.insetClass, "px-2 py-1.5")}>
                      <dt
                        className={cn(
                          "flex items-center gap-1",
                          t.mutedTextClass,
                        )}
                      >
                        <ShieldIcon
                          aria-hidden="true"
                          className={cn(
                            "size-3",
                            isLight ? "text-[#1f5d8c]" : "text-[#7bd3f6]",
                          )}
                        />
                        <span>DEF</span>
                      </dt>
                      <dd
                        className={cn(
                          "mt-0.5 font-mono font-semibold",
                          isLight ? "text-[#241409]" : "text-[#fff8ea]",
                        )}
                      >
                        {monster.def}
                      </dd>
                    </div>

                    <div className={cn(t.insetClass, "px-2 py-1.5")}>
                      <dt className={t.mutedTextClass}>EXP</dt>
                      <dd
                        className={cn(
                          "mt-0.5 font-mono font-semibold",
                          isLight ? "text-[#1e6b3f]" : "text-[#9af2ae]",
                        )}
                      >
                        +{monster.expReward}
                      </dd>
                    </div>

                    <div
                      className={cn(
                        t.insetClass,
                        "col-span-2 px-2 py-1.5 sm:col-span-1",
                      )}
                    >
                      <dt
                        className={cn(
                          "flex items-center gap-1",
                          t.mutedTextClass,
                        )}
                      >
                        <CoinsIcon
                          aria-hidden="true"
                          className={cn(
                            "size-3",
                            isLight ? "text-[#8a4f0a]" : "text-[#f5cc66]",
                          )}
                        />
                        <span>Coin</span>
                      </dt>
                      <dd className={cn("mt-0.5 font-mono", t.accentTextClass)}>
                        {monster.coinMin}–{monster.coinMax}
                      </dd>
                    </div>
                  </dl>

                  <div className="flex justify-end">
                    <GmActionButton
                      type="button"
                      variant="blue"
                      size="xs"
                      icon={
                        <PencilIcon aria-hidden="true" className="size-3" />
                      }
                      onClick={() => {
                        setEditingMonster(monster);
                        setDialogOpen(true);
                      }}
                    >
                      Edit Stats &amp; Lore
                    </GmActionButton>
                  </div>
                </div>
              </GamePanel>
            );
          })}
        </div>
      )}

      <MonsterEditorDialog
        key={`${editingMonster?.id ?? "none"}-${dialogOpen ? "open" : "closed"}`}
        open={dialogOpen}
        monster={editingMonster}
        onOpenChange={setDialogOpen}
        onSaved={handleSaved}
      />
    </div>
  );
}
