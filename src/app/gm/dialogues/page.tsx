import type { Metadata } from "next";
import { Suspense } from "react";
import { MessageSquareTextIcon } from "lucide-react";
import type { Prisma } from "@/generated/prisma/client";
import { GmDialoguesManager } from "@/components/gm/gm-dialogues-manager";
import { requireGameMaster } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { parseGmDialoguesSearchParams } from "@/lib/validations/gm";
import type { RawSearchParams } from "@/lib/validations/search-params";

export const metadata: Metadata = {
  title: "GM NPC Dialogue Manager",
  description:
    "Filter by NPC and add, edit, or remove Visual Novel dialogue lines with instant in-game sync.",
};

async function GmDialoguesContent({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  await requireGameMaster({ redirectTo: "/saves" });

  const raw = await searchParams;
  const parsed = parseGmDialoguesSearchParams(raw);

  const where: Prisma.NpcDialogueWhereInput = {};
  if (parsed.npc !== "ALL") {
    where.npcCode = parsed.npc;
  }
  if (parsed.q) {
    where.OR = [
      { contextKey: { contains: parsed.q, mode: "insensitive" } },
      { speaker: { contains: parsed.q, mode: "insensitive" } },
      { text: { contains: parsed.q, mode: "insensitive" } },
    ];
  }

  const dialogues = await prisma.npcDialogue.findMany({
    where,
    orderBy: [
      { npcCode: "asc" },
      { contextKey: "asc" },
      { stepOrder: "asc" },
    ],
    select: {
      id: true,
      npcCode: true,
      npcName: true,
      contextKey: true,
      stepOrder: true,
      speaker: true,
      portraitKey: true,
      text: true,
    },
  });

  return (
    <GmDialoguesManager
      dialogues={dialogues}
      npc={parsed.npc}
      q={parsed.q}
    />
  );
}

export default function GmDialoguesPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          <MessageSquareTextIcon
            aria-hidden="true"
            className="size-6 text-primary"
          />
          <span>NPC Dialogue Manager (Visual Novel)</span>
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Filter across the 5 NPCs in Shivering Candle (<strong>Village Elder</strong>,{" "}
          <strong>Luna</strong>, <strong>Bloomer</strong>,{" "}
          <strong>Gareth</strong>, <strong>Orin</strong>) and add, edit, or
          remove dialogue steps — synced live into the game.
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
        <GmDialoguesContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
