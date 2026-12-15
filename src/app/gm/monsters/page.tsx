import type { Metadata } from "next";
import { Suspense } from "react";
import { SkullIcon } from "lucide-react";
import type { Prisma } from "@/generated/prisma/client";
import { GmMonstersManager } from "@/components/gm/gm-monsters-manager";
import {
  GM_SKELETON_PANEL_CLASS,
  GmPageHeader,
} from "@/components/gm/gm-ui";
import { requireGameMaster } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { parseGmMonstersSearchParams } from "@/lib/validations/gm";
import type { RawSearchParams } from "@/lib/validations/search-params";

export const metadata: Metadata = {
  title: "GM Monster & Boss Manager",
  description:
    "Tune HP, ATK, DEF, Coin drops, EXP rewards, and Bestiary Lore for monsters and Bosses.",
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
    <div className="space-y-5">
      <GmPageHeader
        ribbonColor="red"
        icon={<SkullIcon className="size-5" />}
        title="Monster & Bestiary Manager"
        description={
          <>
            Balance HP, ATK, DEF, speed, Coin drops, EXP, and update Lore shown
            in the Bestiary and{" "}
            <code className="rounded bg-[#2b1d12] px-1.5 py-0.5 font-mono text-xs text-[#ffe08a]">
              /codex
            </code>
            .
          </>
        }
      />

      <Suspense
        fallback={
          <div
            className={`h-96 ${GM_SKELETON_PANEL_CLASS}`}
            aria-busy="true"
          />
        }
      >
        <GmMonstersContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
