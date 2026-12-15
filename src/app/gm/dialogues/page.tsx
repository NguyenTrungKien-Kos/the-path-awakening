import type { Metadata } from "next";
import { Suspense } from "react";
import { MessageSquareTextIcon } from "lucide-react";
import type { Prisma } from "@/generated/prisma/client";
import { GmDialoguesManager } from "@/components/gm/gm-dialogues-manager";
import {
  GM_SKELETON_PANEL_CLASS,
  GmPageHeader,
} from "@/components/gm/gm-ui";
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
    <div className="space-y-5">
      <GmPageHeader
        ribbonColor="purple"
        icon={<MessageSquareTextIcon className="size-5" />}
        title="NPC Dialogue Manager (Visual Novel)"
        description={
          <>
            Filter across the 5 NPCs in Shivering Candle (
            <strong className="text-[#fff8ea]">Village Elder</strong>,{" "}
            <strong className="text-[#fff8ea]">Luna</strong>,{" "}
            <strong className="text-[#fff8ea]">Bloomer</strong>,{" "}
            <strong className="text-[#fff8ea]">Gareth</strong>,{" "}
            <strong className="text-[#fff8ea]">Orin</strong>) and add, edit, or
            remove dialogue steps — synced live into the game.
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
        <GmDialoguesContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
