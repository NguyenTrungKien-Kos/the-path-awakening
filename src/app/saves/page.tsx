import type { Metadata } from "next";
import { Suspense } from "react";
import { GameViewportStage } from "@/components/layout/game-viewport-stage";
import { SiteHeader } from "@/components/layout/site-header";
import {
  SaveSlotList,
  type SaveSlotSummary,
} from "@/components/saves/save-slot-list";
import { Badge } from "@/components/ui/badge";
import { requireUser } from "@/lib/dal";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Save Slots (Save I – Save V)",
  description:
    "Quản lý tối đa 5 Save Slots trong The Path Awakening: khởi tạo hành trình mới, tiếp tục vào làng Shivering Candle hoặc xóa Save.",
};

async function SaveSlotsLoader() {
  const user = await requireUser({ redirectTo: "/login" });

  const rawSlots = await prisma.saveSlot.findMany({
    where: { userId: user.id },
    orderBy: { slotNumber: "asc" },
    select: {
      id: true,
      slotNumber: true,
      characterName: true,
      pathway: true,
      level: true,
      coin: true,
      currentMap: true,
      hasCompletedIntro: true,
      isWorldPurified: true,
      title: true,
      playTimeSeconds: true,
      updatedAt: true,
    },
  });

  const slots: SaveSlotSummary[] = rawSlots.map((slot) => ({
    ...slot,
    updatedAt: slot.updatedAt.toISOString(),
  }));

  return <SaveSlotList slots={slots} userRole={user.role ?? "PLAYER"} />;
}

function SaveSlotsSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3" aria-busy="true">
      {[1, 2, 3, 4, 5].map((index) => (
        <div
          key={index}
          className="h-56 animate-pulse rounded-xl border border-border bg-card/60 p-5"
        />
      ))}
    </div>
  );
}

export default function SavesPage() {
  return (
    <GameViewportStage>
      <SiteHeader />

      <main className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        <div className="mx-auto w-full max-w-6xl">
          <div className="mb-5 flex flex-col gap-1.5 border-b border-border pb-4">
            <Badge variant="outline" className="w-fit font-mono text-primary">
              Save I – Save V
            </Badge>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Hồ Sơ Phiêu Lưu
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Mỗi tài khoản sở hữu tối đa 5 ô lưu độc lập. Slot đã hoàn tất Intro
              Cutscene có thể bấm <strong>Game Start</strong> để vào thẳng làng{" "}
              <strong className="text-foreground">Shivering Candle</strong>.
            </p>
          </div>

          <Suspense fallback={<SaveSlotsSkeleton />}>
            <SaveSlotsLoader />
          </Suspense>
        </div>
      </main>
    </GameViewportStage>
  );
}
