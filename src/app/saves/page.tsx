import type { Metadata } from "next";
import { Suspense } from "react";
import { BookOpenIcon } from "lucide-react";
import Link from "next/link";
import { SignOutButton } from "@/components/layout/sign-out-button";
import {
  SaveSlotList,
  type SaveSlotSummary,
} from "@/components/saves/save-slot-list";
import { AncientTitleLogo } from "@/components/title/ancient-title-logo";
import { TitleScreenBackdrop } from "@/components/title/title-screen-backdrop";
import { requireUser } from "@/lib/dal";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Save Slots (Save I – Save V)",
  description:
    "Chọn một trong 5 cuộn Save trong The Path Awakening để tiếp tục vào làng Shivering Candle hoặc bắt đầu Intro Cutscene.",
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
      inventories: {
        where: { isEquipped: true },
        select: {
          item: {
            select: {
              slug: true,
              type: true,
            },
          },
        },
      },
    },
  });

  const slots: SaveSlotSummary[] = rawSlots.map((slot) => {
    const equippedArmor = slot.inventories.find(
      (entry) => entry.item.type === "ARMOR",
    );
    const equippedWeapon = slot.inventories.find(
      (entry) => entry.item.type === "WEAPON",
    );

    return {
      id: slot.id,
      slotNumber: slot.slotNumber,
      characterName: slot.characterName,
      pathway: slot.pathway,
      level: slot.level,
      coin: slot.coin,
      currentMap: slot.currentMap,
      hasCompletedIntro: slot.hasCompletedIntro,
      isWorldPurified: slot.isWorldPurified,
      title: slot.title,
      playTimeSeconds: slot.playTimeSeconds,
      updatedAt: slot.updatedAt.toISOString(),
      equippedArmorSlug: equippedArmor?.item.slug ?? null,
      equippedWeaponSlug: equippedWeapon?.item.slug ?? null,
    };
  });

  return <SaveSlotList slots={slots} userRole={user.role ?? "PLAYER"} />;
}

function SaveSlotsSkeleton() {
  return (
    <div
      aria-busy="true"
      className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-2 items-center gap-4 px-4 sm:grid-cols-3 md:grid-cols-5 md:gap-5"
    >
      {[1, 2, 3, 4, 5].map((index) => (
        <div
          key={index}
          className="h-56 animate-pulse rounded-md border-2 border-[#1b1109] bg-[#d9be7f]/35"
        />
      ))}
    </div>
  );
}

export default function SavesPage() {
  return (
    <TitleScreenBackdrop
      topActions={
        <>
          <Link
            href="/codex"
            className="inline-flex items-center gap-1.5 rounded border border-[#e5d5b5]/25 bg-black/55 px-2.5 py-1 text-xs font-medium text-[#e5d5b5]/85 backdrop-blur-xs transition-colors hover:border-[#e5a93c]/60 hover:text-white"
          >
            <BookOpenIcon aria-hidden="true" className="size-3.5" />
            <span>Codex</span>
          </Link>
          <SignOutButton />
        </>
      }
      bottomMeta={
        <>
          <span>The Path Awakening · Save I – Save V</span>
          <span className="hidden sm:inline">Chọn cuộn Save để bắt đầu</span>
        </>
      }
    >
      <div className="flex flex-1 flex-col justify-between px-4 pt-2 pb-4 sm:px-8">
        <div className="pt-1 sm:pt-3">
          <AncientTitleLogo />
        </div>

        <Suspense fallback={<SaveSlotsSkeleton />}>
          <SaveSlotsLoader />
        </Suspense>
      </div>
    </TitleScreenBackdrop>
  );
}
