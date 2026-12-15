import type { Metadata } from "next";
import { Suspense } from "react";
import { ScrollTextIcon } from "lucide-react";
import type { Prisma } from "@/generated/prisma/client";
import { GmQuestsManager } from "@/components/gm/gm-quests-manager";
import {
  GM_SKELETON_PANEL_CLASS,
  GmPageHeader,
} from "@/components/gm/gm-ui";
import { requireGameMaster } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { parseGmQuestsSearchParams } from "@/lib/validations/gm";
import type { RawSearchParams } from "@/lib/validations/search-params";

export const metadata: Metadata = {
  title: "GM Quest Manager",
  description:
    "Adjust descriptions, level requirements, Coin/EXP rewards, and create Side Quests in The Path Awakening.",
};

async function GmQuestsContent({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  await requireGameMaster({ redirectTo: "/saves" });

  const raw = await searchParams;
  const parsed = parseGmQuestsSearchParams(raw);

  const where: Prisma.QuestWhereInput = {};
  if (parsed.q) {
    where.OR = [
      { code: { contains: parsed.q, mode: "insensitive" } },
      { title: { contains: parsed.q, mode: "insensitive" } },
      { summary: { contains: parsed.q, mode: "insensitive" } },
      { description: { contains: parsed.q, mode: "insensitive" } },
    ];
  }
  if (parsed.type !== "ALL") {
    where.type = parsed.type;
  }

  const quests = await prisma.quest.findMany({
    where,
    orderBy: [{ type: "asc" }, { sortOrder: "asc" }],
    select: {
      id: true,
      code: true,
      sortOrder: true,
      type: true,
      title: true,
      summary: true,
      description: true,
      giverNpcCode: true,
      turnInNpcCode: true,
      minLevel: true,
      prerequisiteQuestCode: true,
      objectiveType: true,
      targetSlug: true,
      targetCount: true,
      targetMap: true,
      rewardCoin: true,
      rewardExp: true,
      rewardTitle: true,
    },
  });

  return <GmQuestsManager quests={quests} q={parsed.q} type={parsed.type} />;
}

export default function GmQuestsPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  return (
    <div className="space-y-5">
      <GmPageHeader
        ribbonColor="blue"
        icon={<ScrollTextIcon className="size-5" />}
        title="Quest & Reward Manager"
        description={
          <>
            Edit descriptions, level gates, target counts, and Coin / EXP rewards
            for the 7 main quests (
            <code className="rounded bg-[#2b1d12] px-1.5 py-0.5 font-mono text-xs text-[#ffe08a]">
              MQ1
            </code>
            –
            <code className="rounded bg-[#2b1d12] px-1.5 py-0.5 font-mono text-xs text-[#ffe08a]">
              MQ7
            </code>
            ), and create or delete side quests (
            <code className="rounded bg-[#2b1d12] px-1.5 py-0.5 font-mono text-xs text-[#ffe08a]">
              SIDE
            </code>
            ).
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
        <GmQuestsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
