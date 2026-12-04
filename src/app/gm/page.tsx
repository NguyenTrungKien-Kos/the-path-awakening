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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireGameMaster } from "@/lib/dal";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Game Master Dashboard",
  description:
    "Trung tâm phân tích dữ liệu người chơi, tỷ lệ Pathway, tiến độ 7 nhiệm vụ chính và quản trị thế giới Shivering Candle.",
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
        label: "Flamus (Hỏa)",
        count: flamusCount,
        color: "#ff8552",
      },
      {
        pathway: "AQUAMUS",
        label: "Aquamus (Thủy)",
        count: aquamusCount,
        color: "#4cc9f0",
      },
      {
        pathway: "BLOOMUS",
        label: "Bloomus (Mộc)",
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

  return (
    <div className="space-y-8">
      <section aria-labelledby="gm-kpi-heading" className="space-y-4">
        <h2
          id="gm-kpi-heading"
          className="text-lg font-semibold text-foreground"
        >
          Chỉ số Tổng quan Thế giới
        </h2>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-1">
              <CardTitle className="flex items-center justify-between text-sm font-medium text-muted-foreground">
                <span>Tài khoản người chơi</span>
                <UsersIcon aria-hidden="true" className="size-4 text-primary" />
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="font-mono text-3xl font-bold text-foreground">
                {totalUsers}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                <Link href="/gm/players" className="underline hover:text-primary">
                  Quản lý người chơi
                </Link>
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-1">
              <CardTitle className="flex items-center justify-between text-sm font-medium text-muted-foreground">
                <span>Save đang hoạt động</span>
                <SwordsIcon aria-hidden="true" className="size-4 text-aquamus" />
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="font-mono text-3xl font-bold text-foreground">
                {saveSlots.length}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {flamusCount + aquamusCount + bloomusCount} Save đã thức tỉnh
                Pathway
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-1">
              <CardTitle className="flex items-center justify-between text-sm font-medium text-muted-foreground">
                <span>Save đã xóa (Audit Log)</span>
                <ArchiveIcon
                  aria-hidden="true"
                  className="size-4 text-destructive"
                />
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="font-mono text-3xl font-bold text-foreground">
                {deletedSaveCount}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                <Link href="/gm/players" className="underline hover:text-primary">
                  Tra cứu snapshot đã xóa
                </Link>
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-1">
              <CardTitle className="flex items-center justify-between text-sm font-medium text-muted-foreground">
                <span>Đã thanh tẩy Đền Cổ</span>
                <SparklesIcon aria-hidden="true" className="size-4 text-bloomus" />
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="font-mono text-3xl font-bold text-foreground">
                {purifiedCount}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Hoàn thành MQ7 &amp; hạ Boss Warlordz
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      <section aria-labelledby="gm-charts-heading" className="space-y-4">
        <h2
          id="gm-charts-heading"
          className="text-lg font-semibold text-foreground"
        >
          Trực quan hóa Dữ liệu (Analytics)
        </h2>

        <GmAnalyticsCharts data={analyticsData} />
      </section>
    </div>
  );
}

function GmDashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((index) => (
          <div
            key={index}
            className="h-28 animate-pulse rounded-xl border border-border bg-card/60"
          />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="h-72 animate-pulse rounded-xl border border-border bg-card/60" />
        <div className="h-72 animate-pulse rounded-xl border border-border bg-card/60" />
      </div>
    </div>
  );
}

export default function GmDashboardPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="flex items-center gap-2.5 text-3xl font-bold tracking-tight text-foreground">
          <ShieldCheckIcon aria-hidden="true" className="size-7 text-primary" />
          <span>Trung Tâm Điều Khiển Game Master</span>
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Theo dõi phân bố Pathway, tiến độ 7 nhiệm vụ chính tại Shivering
          Candle, cấp độ nhân vật và lịch sử Save bị xóa trực tiếp từ PostgreSQL.
        </p>
      </div>

      <Suspense fallback={<GmDashboardSkeleton />}>
        <GmDashboardContent />
      </Suspense>
    </div>
  );
}
