import type { Metadata } from "next";
import { Suspense } from "react";
import { SkullIcon } from "lucide-react";
import type { Prisma } from "@/generated/prisma/client";
import { GmMonstersManager } from "@/components/gm/gm-monsters-manager";
import { requireGameMaster } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { parseGmMonstersSearchParams } from "@/lib/validations/gm";
import type { RawSearchParams } from "@/lib/validations/search-params";

export const metadata: Metadata = {
  title: "GM Quản Lý Quái Vật & Boss",
  description:
    "Điều chỉnh HP, ATK, DEF, lượng Coin rơi, EXP thưởng và Lore Bestiary cho quái vật và Boss.",
};

async function GmMonstersContent({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  await requireGameMaster({ redirectTo: "/saves" });

  const raw = await searchParams;
  const parsed = parseGmMonstersSearchParams(raw);

  const where: Prisma.MonsterWhereInput = {};
  if (parsed.q) {
    where.OR = [
      { name: { contains: parsed.q, mode: "insensitive" } },
      { slug: { contains: parsed.q, mode: "insensitive" } },
      { lore: { contains: parsed.q, mode: "insensitive" } },
    ];
  }
  if (parsed.category !== "ALL") {
    where.category = parsed.category;
  }

  const monsters = await prisma.monster.findMany({
    where,
    orderBy: [{ isBoss: "asc" }, { level: "asc" }, { name: "asc" }],
    select: {
      id: true,
      slug: true,
      name: true,
      category: true,
      lore: true,
      spriteKey: true,
      habitatMap: true,
      level: true,
      maxHp: true,
      atk: true,
      def: true,
      speed: true,
      expReward: true,
      coinMin: true,
      coinMax: true,
      isBoss: true,
    },
  });

  return (
    <GmMonstersManager
      monsters={monsters}
      q={parsed.q}
      category={parsed.category}
    />
  );
}

export default function GmMonstersPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          <SkullIcon aria-hidden="true" className="size-6 text-flamus" />
          <span>Quản Lý Quái Vật &amp; Bestiary</span>
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Cân bằng chỉ số HP, ATK, DEF, tốc độ, lượng Coin rơi, EXP và cập nhật
          Lore hiển thị trong Bestiary &amp; trang <code>/codex</code>.
        </p>
      </div>

      <Suspense
        fallback={
          <div
            className="h-96 animate-pulse rounded-xl border border-border bg-card/60"
            aria-busy="true"
          />
        }
      >
        <GmMonstersContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
