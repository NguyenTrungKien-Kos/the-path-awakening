import type { Metadata } from "next";
import { Suspense } from "react";
import { ScrollTextIcon } from "lucide-react";
import type { Prisma } from "@/generated/prisma/client";
import { GmQuestsManager } from "@/components/gm/gm-quests-manager";
import { requireGameMaster } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { parseGmQuestsSearchParams } from "@/lib/validations/gm";
import type { RawSearchParams } from "@/lib/validations/search-params";

export const metadata: Metadata = {
  title: "GM Quản Lý Nhiệm Vụ",
  description:
    "Điều chỉnh mô tả, cấp độ yêu cầu, phần thưởng Coin/EXP và tạo nhiệm vụ phụ (SIDE) trong The Path Awakening.",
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
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          <ScrollTextIcon aria-hidden="true" className="size-6 text-primary" />
          <span>Quản Lý Nhiệm Vụ &amp; Tài Nguyên Thưởng</span>
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Chỉnh sửa mô tả, cấp yêu cầu, số lượng mục tiêu, phần thưởng Coin /
          EXP cho 7 nhiệm vụ chính (`MQ1`–`MQ7`) và thêm/xóa nhiệm vụ phụ
          (`SIDE`).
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
        <GmQuestsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
