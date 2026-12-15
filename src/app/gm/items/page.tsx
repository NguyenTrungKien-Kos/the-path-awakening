import type { Metadata } from "next";
import { Suspense } from "react";
import { PackageIcon } from "lucide-react";
import type { Prisma } from "@/generated/prisma/client";
import { GmItemsManager } from "@/components/gm/gm-items-manager";
import {
  GM_SKELETON_PANEL_CLASS,
  GmPageHeader,
} from "@/components/gm/gm-ui";
import { requireGameMaster } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import {
  GM_ITEMS_PAGE_SIZE,
  parseGmItemsSearchParams,
} from "@/lib/validations/gm";
import { clampPage, type RawSearchParams } from "@/lib/validations/search-params";

export const metadata: Metadata = {
  title: "GM Item Manager",
  description:
    "Add and edit prices, stats, Lore, and NPC Shop availability for items in The Path Awakening.",
};

async function GmItemsContent({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  await requireGameMaster({ redirectTo: "/saves" });

  const raw = await searchParams;
  const parsed = parseGmItemsSearchParams(raw);

  const where: Prisma.ItemWhereInput = {};
  if (parsed.q) {
    where.OR = [
      { name: { contains: parsed.q, mode: "insensitive" } },
      { slug: { contains: parsed.q, mode: "insensitive" } },
      { lore: { contains: parsed.q, mode: "insensitive" } },
    ];
  }
  if (parsed.type !== "ALL") {
    where.type = parsed.type;
  }
  if (parsed.shop === "SHOP") {
    where.isShopAvailable = true;
  } else if (parsed.shop === "NON_SHOP") {
    where.isShopAvailable = false;
  }

  const totalCount = await prisma.item.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalCount / GM_ITEMS_PAGE_SIZE));
  const safePage = clampPage(parsed.page, totalPages);

  const items = await prisma.item.findMany({
    where,
    orderBy: [{ isStoryProtected: "desc" }, { type: "asc" }, { buyPrice: "asc" }],
    skip: (safePage - 1) * GM_ITEMS_PAGE_SIZE,
    take: GM_ITEMS_PAGE_SIZE,
    select: {
      id: true,
      slug: true,
      name: true,
      type: true,
      lore: true,
      iconKey: true,
      buyPrice: true,
      sellPrice: true,
      atkBonus: true,
      defBonus: true,
      hpRestore: true,
      manaRestore: true,
      isShopAvailable: true,
      shopNpcCode: true,
      isStoryProtected: true,
    },
  });

  return (
    <GmItemsManager
      items={items}
      q={parsed.q}
      type={parsed.type}
      shop={parsed.shop}
      page={safePage}
      totalPages={totalPages}
      totalCount={totalCount}
    />
  );
}

export default function GmItemsPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  return (
    <div className="space-y-5">
      <GmPageHeader
        ribbonColor="yellow"
        icon={<PackageIcon className="size-5" />}
        title="Item & Shop Price Manager"
        description={
          <>
            Search, filter, create, or adjust prices in{" "}
            <strong className="text-[#fff8ea]">Bloomer</strong> and{" "}
            <strong className="text-[#fff8ea]">Orin</strong>&apos;s shops. Story
            items are protected from deletion to preserve quest progression.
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
        <GmItemsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
