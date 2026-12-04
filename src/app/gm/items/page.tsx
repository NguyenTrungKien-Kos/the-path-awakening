import type { Metadata } from "next";
import { Suspense } from "react";
import { PackageIcon } from "lucide-react";
import type { Prisma } from "@/generated/prisma/client";
import { GmItemsManager } from "@/components/gm/gm-items-manager";
import { requireGameMaster } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import {
  GM_ITEMS_PAGE_SIZE,
  parseGmItemsSearchParams,
} from "@/lib/validations/gm";
import { clampPage, type RawSearchParams } from "@/lib/validations/search-params";

export const metadata: Metadata = {
  title: "GM Quản Lý Vật Phẩm",
  description:
    "Thêm, chỉnh sửa giá bán, chỉ số, Lore và cấu hình Shop NPC cho vật phẩm trong The Path Awakening.",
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
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          <PackageIcon aria-hidden="true" className="size-6 text-primary" />
          <span>Quản Lý Vật Phẩm &amp; Giá Bán</span>
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Tìm kiếm, lọc, thêm mới hoặc chỉnh sửa giá bán tại cửa hàng của{" "}
          <strong className="text-foreground">Bloomer</strong> /{" "}
          <strong className="text-foreground">Orin</strong>. Các vật phẩm cốt
          truyện được khóa bảo vệ để tránh hỏng tiến trình nhiệm vụ.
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
        <GmItemsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
