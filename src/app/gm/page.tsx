import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import {
  ArchiveIcon,
  ShieldCheckIcon,
  SparklesIcon,
  SwordsIcon,
  UsersIcon,
} from "lucide-react";
import {
  GmAnalyticsCharts,
  type GmAnalyticsData,
  type LevelBucketDatum,
} from "@/components/gm/gm-analytics-charts";
import {
  GM_SKELETON_PANEL_CLASS,
  GmPageHeader,
} from "@/components/gm/gm-ui";
import { GamePanel, GameRibbonTitle } from "@/components/ui/tiny-swords";
import { requireGameMaster } from "@/lib/dal";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Game Master Dashboard",
  description:
    "Analytics hub for player stats, Pathway distribution, 7 main quest funnel, and Shivering Candle world management.",
};

function bucketizeLevels(levels: readonly number[]): LevelBucketDatum[] {
  const counts = [0, 0, 0, 0, 0];
  for (const level of levels) {
    if (level <= 4) counts[0] += 1;
    else if (level <= 9) counts[1] += 1;
    else if (level <= 14) counts[2] += 1;
    else if (level <= 19) counts[3] += 1;
    else counts[4] += 1;
  }

  return [
    { bucket: "Lv.1–4", count: counts[0] },
    { bucket: "Lv.5–9", count: counts[1] },
    { bucket: "Lv.10–14", count: counts[2] },
    { bucket: "Lv.15–19", count: counts[3] },
    { bucket: "Lv.20+", count: counts[4] },
  ];
}

async function GmDashboardContent() {
  await requireGameMaster({ redirectTo: "/saves" });

  const [totalUsers, saveSlots, deletedSaveCount, mainQuests, completedCounts] =
    await Promise.all([
      prisma.user.count(),
      prisma.saveSlot.findMany({
        select: {
          pathway: true,
          level: true,
          isWorldPurified: true,
        },
      }),
      prisma.saveDeletionLog.count(),
      prisma.quest.findMany({
        where: { type: "MAIN" },
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          code: true,
          title: true,
        },
      }),
      prisma.saveQuest.groupBy({
        by: ["questId"],
        where: {
          status: "COMPLETED",
          quest: { type: "MAIN" },
        },
        _count: {
          _all: true,
        },
      }),
    ]);

  let flamusCount = 0;
  let aquamusCount = 0;
  let bloomusCount = 0;
  let unawakenedCount = 0;
  let purifiedCount = 0;
  const levels: number[] = [];

  for (const slot of saveSlots) {
    levels.push(slot.level);
    if (slot.isWorldPurified) {
      purifiedCount += 1;
    }

    switch (slot.pathway) {
      case "FLAMUS":
        flamusCount += 1;
        break;
      case "AQUAMUS":
        aquamusCount += 1;
        break;
      case "BLOOMUS":
        bloomusCount += 1;
        break;
      default:
        unawakenedCount += 1;
        break;
    }
  }

  const completedMap = new Map<string, number>();
  for (const row of completedCounts) {
    completedMap.set(row.questId, row._count._all);
  }

  const analyticsData: GmAnalyticsData = {
    pathwayDistribution: [
      {
        pathway: "FLAMUS",
        label: "Flamus (Fire)",
        count: flamusCount,
        color: "#ff8552",
      },
      {
        pathway: "AQUAMUS",
        label: "Aquamus (Water)",
        count: aquamusCount,
        color: "#4cc9f0",
      },
      {
        pathway: "BLOOMUS",
        label: "Bloomus (Nature)",
        count: bloomusCount,
        color: "#4ade80",
      },
    ],
    unawakenedCount,
    questFunnel: mainQuests.map((quest) => ({
      code: quest.code,
      title: quest.title,
      completedCount: completedMap.get(quest.id) ?? 0,
    })),
    levelDistribution: bucketizeLevels(levels),
    activeSaveCount: saveSlots.length,
    deletedSaveCount,
  };

  const kpiCards = [
    {
      label: "Player Accounts",
      value: totalUsers,
      icon: UsersIcon,
      iconClass: "text-[#8a4f0a]",
      footer: (
        <Link
          href="/gm/players"
          className="font-semibold text-[#1c4f82] underline decoration-[#1c4f82]/50 underline-offset-2 hover:text-[#113356]"
        >
          Manage players
        </Link>
      ),
    },
    {
      label: "Active Saves",
      value: saveSlots.length,
      icon: SwordsIcon,
      iconClass: "text-[#1f5d8c]",
      footer: (
        <span>
          {flamusCount + aquamusCount + bloomusCount} Saves awakened to a Pathway
        </span>
      ),
    },
    {
      label: "Deleted Saves (Audit Log)",
      value: deletedSaveCount,
      icon: ArchiveIcon,
      iconClass: "text-[#8f2626]",
      footer: (
        <Link
          href="/gm/players"
          className="font-semibold text-[#1c4f82] underline decoration-[#1c4f82]/50 underline-offset-2 hover:text-[#113356]"
        >
          Inspect deleted snapshots
        </Link>
      ),
    },
    {
      label: "Ancient Temple Purified",
      value: purifiedCount,
      icon: SparklesIcon,
      iconClass: "text-[#1e6b3f]",
      footer: <span>Completed MQ7 &amp; defeated Boss Warlordz</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <section aria-labelledby="gm-kpi-heading" className="space-y-3">
        <GameRibbonTitle color="yellow" size="small" as="h2" id="gm-kpi-heading">
          World Overview Metrics
        </GameRibbonTitle>

        <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4">
          {kpiCards.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <GamePanel
                key={kpi.label}
                variant="regular-paper"
                scale="sm"
                className="ts-mobile-frame flex h-full flex-col justify-between drop-shadow-[0_8px_18px_rgba(0,0,0,0.45)]"
                style={{
                  borderImageWidth: "12px 14px 12px 14px",
                  borderWidth: "12px 14px 12px 14px",
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-bold tracking-wide text-[#523516] uppercase">
                    {kpi.label}
                  </span>
                  <Icon
                    aria-hidden="true"
                    className={`size-4 shrink-0 ${kpi.iconClass}`}
                  />
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-[#241409] sm:text-3xl">
                  {kpi.value}
                </p>
                <p className="mt-1.5 text-xs text-[#593c1e]">{kpi.footer}</p>
              </GamePanel>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="gm-charts-heading" className="space-y-3">
        <GameRibbonTitle color="blue" size="small" as="h2" id="gm-charts-heading">
          Data Visualization (Analytics)
        </GameRibbonTitle>

        <GmAnalyticsCharts data={analyticsData} />
      </section>
    </div>
  );
}

function GmDashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
        {[1, 2, 3, 4].map((index) => (
          <div key={index} className={`h-28 ${GM_SKELETON_PANEL_CLASS}`} />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className={`h-72 ${GM_SKELETON_PANEL_CLASS}`} />
        <div className={`h-72 ${GM_SKELETON_PANEL_CLASS}`} />
      </div>
    </div>
  );
}

export default function GmDashboardPage() {
  return (
    <div className="space-y-5">
      <GmPageHeader
        ribbonColor="purple"
        icon={<ShieldCheckIcon className="size-5" />}
        title="Game Master Control Center"
        description="Monitor Pathway distribution, progression across the 7 main quests in Shivering Candle, character levels, and deleted save logs directly from PostgreSQL."
      />

      <Suspense fallback={<GmDashboardSkeleton />}>
        <GmDashboardContent />
      </Suspense>
    </div>
  );
}
