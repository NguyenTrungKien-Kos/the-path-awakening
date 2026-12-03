import type { Metadata } from "next";
import { Suspense } from "react";
import { ArrowLeftIcon, FlameIcon, MapPinIcon } from "lucide-react";
import Link from "next/link";
import { IntroCutscene } from "@/components/game/intro-cutscene";
import { SiteHeader } from "@/components/layout/site-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireOwnedSaveSlot, requireUser } from "@/lib/dal";
import {
  formatMapDisplayName,
  formatSaveRomanLabel,
} from "@/lib/validations/save";

export const metadata: Metadata = {
  title: "Chơi Game",
  description:
    "Xem Intro Cutscene 12 Vị Thần và khám phá thế giới Shivering Candle.",
};

async function PlaySaveLoader({
  params,
}: {
  params: Promise<{ saveId: string }>;
}) {
  const { saveId } = await params;
  const user = await requireUser({ redirectTo: "/login" });
  const saveSlot = await requireOwnedSaveSlot(saveId, user.id, {
    redirectTo: "/saves",
  });

  if (!saveSlot.hasCompletedIntro) {
    return (
      <IntroCutscene
        saveSlotId={saveSlot.id}
        slotNumber={saveSlot.slotNumber}
      />
    );
  }

  return (
    <Card className="mx-auto max-w-2xl border-border bg-card/95">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant="outline" className="font-mono text-primary">
            {formatSaveRomanLabel(saveSlot.slotNumber)}
          </Badge>
          <Badge variant="secondary">
            <MapPinIcon aria-hidden="true" className="size-3" />
            <span>{formatMapDisplayName(saveSlot.currentMap)}</span>
          </Badge>
        </div>

        <CardTitle className="mt-2 flex items-center gap-2 text-2xl">
          <FlameIcon aria-hidden="true" className="size-5 text-primary" />
          <span>Chào mừng {saveSlot.characterName} tới Shivering Candle</span>
        </CardTitle>
        <CardDescription>
          Tên nhân vật đã được khóa vĩnh viễn sau Intro Cutscene. Màn hình bản đồ
          2D Pixel (`GameCanvas`) sẽ được gắn trực tiếp tại đây ở Giai đoạn 3.
        </CardDescription>
      </CardHeader>

      <CardContent className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div className="rounded-lg border border-border bg-muted/40 p-3">
          <p className="text-xs text-muted-foreground">Cấp độ</p>
          <p className="mt-1 font-mono font-semibold text-foreground">
            Lv.{saveSlot.level}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-muted/40 p-3">
          <p className="text-xs text-muted-foreground">HP</p>
          <p className="mt-1 font-mono font-semibold text-foreground">
            {saveSlot.hp}/{saveSlot.maxHp}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-muted/40 p-3">
          <p className="text-xs text-muted-foreground">Mana</p>
          <p className="mt-1 font-mono font-semibold text-foreground">
            {saveSlot.mana}/{saveSlot.maxMana}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-muted/40 p-3">
          <p className="text-xs text-muted-foreground">Coin</p>
          <p className="mt-1 font-mono font-semibold text-primary">
            {saveSlot.coin}
          </p>
        </div>
      </CardContent>

      <CardFooter className="flex justify-between gap-3">
        <Button asChild variant="outline">
          <Link href="/saves">
            <ArrowLeftIcon aria-hidden="true" />
            <span>Quay lại Save Slots</span>
          </Link>
        </Button>
      </CardFooter>
    </Card>
  );
}

export default function PlaySavePage({ params }: PageProps<"/play/[saveId]">) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-background text-foreground">
      <SiteHeader />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <Suspense
          fallback={
            <div
              className="mx-auto h-96 max-w-4xl animate-pulse rounded-xl border border-border bg-card/60"
              aria-busy="true"
            />
          }
        >
          <PlaySaveLoader params={params} />
        </Suspense>
      </main>
    </div>
  );
}
