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
  SwordIcon,
} from "lucide-react";
import { updateGmMonsterAction } from "@/app/actions/gm-monster-actions";
import type { MonsterCategory } from "@/generated/prisma/enums";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            Chỉnh sửa quái vật: {monster.name} (Lv.{monster.level})
          </DialogTitle>
          <DialogDescription>
            Điều chỉnh chỉ số chiến đấu, lượng Coin rơi, EXP và Lore trong
            Bestiary &amp; Codex.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/40 bg-destructive/15 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="gm-mon-hp">HP tối đa</Label>
              <Input
                id="gm-mon-hp"
                type="number"
                min={1}
                value={maxHp}
                onChange={(e) => setMaxHp(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gm-mon-atk">ATK</Label>
              <Input
                id="gm-mon-atk"
                type="number"
                min={1}
                value={atk}
                onChange={(e) => setAtk(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gm-mon-def">DEF</Label>
              <Input
                id="gm-mon-def"
                type="number"
                min={0}
                value={def}
                onChange={(e) => setDef(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gm-mon-speed">Tốc độ</Label>
              <Input
                id="gm-mon-speed"
                type="number"
                min={10}
                max={300}
                value={speed}
                onChange={(e) => setSpeed(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gm-mon-exp">EXP thưởng</Label>
              <Input
                id="gm-mon-exp"
                type="number"
                min={0}
                value={expReward}
                onChange={(e) => setExpReward(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gm-mon-coin-min">Coin tối thiểu</Label>
              <Input
                id="gm-mon-coin-min"
                type="number"
                min={0}
                value={coinMin}
                onChange={(e) => setCoinMin(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5 sm:col-span-3">
              <Label htmlFor="gm-mon-coin-max">Coin tối đa</Label>
              <Input
                id="gm-mon-coin-max"
                type="number"
                min={0}
                value={coinMax}
                onChange={(e) => setCoinMax(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="gm-mon-lore">Mô tả Lore trong Bestiary</Label>
            <Textarea
              id="gm-mon-lore"
              rows={3}
              value={lore}
              onChange={(e) => setLore(e.target.value)}
              required
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Hủy
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Đang lưu..." : "Lưu thông số"}
            </Button>
          </DialogFooter>
        </form>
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
    <div className="space-y-5">
      {feedback && (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          className={
            feedback.kind === "error"
              ? "rounded-xl border border-destructive/40 bg-destructive/15 px-4 py-3 text-sm text-destructive"
              : "rounded-xl border border-bloomus/40 bg-bloomus/15 px-4 py-3 text-sm text-bloomus"
          }
        >
          {feedback.text}
        </div>
      )}

      <Card>
        <CardContent className="pt-1">
          <form
            action="/gm/monsters"
            method="get"
            onSubmit={handleFilterSubmit}
            className="grid gap-3 md:grid-cols-[1fr_200px_auto] md:items-end"
          >
            <div className="space-y-1.5">
              <Label htmlFor="gm-monsters-search">Tìm kiếm quái vật / Boss</Label>
              <div className="relative">
                <SearchIcon
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  id="gm-monsters-search"
                  name="q"
                  type="search"
                  maxLength={MAX_SEARCH_QUERY_LENGTH}
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Tên quái vật, Boss hoặc Lore..."
                  className="pl-9"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gm-monsters-category">Phân loại</Label>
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
                <SelectTrigger id="gm-monsters-category" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Tất cả phân loại</SelectItem>
                  {MONSTER_CATEGORIES.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {MONSTER_CATEGORY_LABELS[cat]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="submit">Lọc</Button>
              {hasFilters && (
                <Button asChild variant="outline">
                  <Link href="/gm/monsters">
                    <RotateCcwIcon aria-hidden="true" />
                    <span>Đặt lại</span>
                  </Link>
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      {monsters.length === 0 ? (
        <Card className="border-dashed bg-card/60">
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Không tìm thấy sinh vật nào khớp bộ lọc.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {monsters.map((monster) => {
            const spriteKey: SpriteKey = isValidSpriteKey(monster.spriteKey)
              ? monster.spriteKey
              : "monster-shadow-wolf";

            return (
              <Card
                key={monster.id}
                className={cn(
                  "flex flex-col justify-between",
                  monster.isBoss && "border-destructive/40",
                )}
              >
                <CardHeader className="gap-3">
                  <div className="flex items-start gap-3">
                    <div className="flex size-14 shrink-0 items-center justify-center rounded-xl border border-border bg-background/85 p-1.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={getSpriteSrc(spriteKey)}
                        alt={monster.name}
                        width={48}
                        height={48}
                        className="pixel-art size-11 object-contain"
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <CardTitle className="text-base">{monster.name}</CardTitle>
                        {monster.isBoss && (
                          <Badge variant="destructive" className="text-[11px]">
                            BOSS
                          </Badge>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <Badge variant="outline">
                          {MONSTER_CATEGORY_LABELS[monster.category]}
                        </Badge>
                        <Badge variant="secondary" className="font-mono">
                          Lv.{monster.level}
                        </Badge>
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          <MapPinIcon
                            aria-hidden="true"
                            className="size-3.5 text-primary"
                          />
                          {formatMapDisplayName(monster.habitatMap)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <CardDescription className="leading-relaxed">
                    {monster.lore}
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-4 border-t border-border/70 pt-4">
                  <dl className="grid grid-cols-3 gap-2 text-xs sm:grid-cols-5">
                    <div className="rounded-lg border border-border/80 bg-muted/40 px-2 py-1.5">
                      <dt className="flex items-center gap-1 text-muted-foreground">
                        <HeartIcon
                          aria-hidden="true"
                          className="size-3 text-destructive"
                        />
                        <span>HP</span>
                      </dt>
                      <dd className="mt-0.5 font-mono font-semibold text-foreground">
                        {monster.maxHp}
                      </dd>
                    </div>

                    <div className="rounded-lg border border-border/80 bg-muted/40 px-2 py-1.5">
                      <dt className="flex items-center gap-1 text-muted-foreground">
                        <SwordIcon
                          aria-hidden="true"
                          className="size-3 text-flamus"
                        />
                        <span>ATK</span>
                      </dt>
                      <dd className="mt-0.5 font-mono font-semibold text-foreground">
                        {monster.atk}
                      </dd>
                    </div>

                    <div className="rounded-lg border border-border/80 bg-muted/40 px-2 py-1.5">
                      <dt className="flex items-center gap-1 text-muted-foreground">
                        <ShieldIcon
                          aria-hidden="true"
                          className="size-3 text-aquamus"
                        />
                        <span>DEF</span>
                      </dt>
                      <dd className="mt-0.5 font-mono font-semibold text-foreground">
                        {monster.def}
                      </dd>
                    </div>

                    <div className="rounded-lg border border-border/80 bg-muted/40 px-2 py-1.5">
                      <dt className="text-muted-foreground">EXP</dt>
                      <dd className="mt-0.5 font-mono font-semibold text-bloomus">
                        +{monster.expReward}
                      </dd>
                    </div>

                    <div className="col-span-2 rounded-lg border border-border/80 bg-muted/40 px-2 py-1.5 sm:col-span-1">
                      <dt className="flex items-center gap-1 text-muted-foreground">
                        <CoinsIcon
                          aria-hidden="true"
                          className="size-3 text-primary"
                        />
                        <span>Coin</span>
                      </dt>
                      <dd className="mt-0.5 font-mono font-semibold text-primary">
                        {monster.coinMin}–{monster.coinMax}
                      </dd>
                    </div>
                  </dl>

                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditingMonster(monster);
                        setDialogOpen(true);
                      }}
                    >
                      <PencilIcon aria-hidden="true" />
                      <span>Chỉnh sửa thông số &amp; Lore</span>
                    </Button>
                  </div>
                </CardContent>
              </Card>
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
