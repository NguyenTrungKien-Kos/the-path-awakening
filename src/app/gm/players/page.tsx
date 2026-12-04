import type { Metadata } from "next";
import { Suspense } from "react";
import { UsersIcon } from "lucide-react";
import type { Prisma } from "@/generated/prisma/client";
import { GmPlayersManager } from "@/components/gm/gm-players-manager";
import { requireGameMaster } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import {
  GM_LOGS_PAGE_SIZE,
  GM_PLAYERS_PAGE_SIZE,
  parseGmPlayersSearchParams,
} from "@/lib/validations/gm";
import { clampPage, type RawSearchParams } from "@/lib/validations/search-params";

export const metadata: Metadata = {
  title: "GM Quản Lý Người Chơi & Log Save Đã Xóa",
  description:
    "Tra cứu tài khoản người chơi, trạng thái các Save Slots và kiểm tra snapshot nhân vật trong SaveDeletionLog.",
};

async function GmPlayersContent({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  await requireGameMaster({ redirectTo: "/saves" });

  const raw = await searchParams;
  const parsed = parseGmPlayersSearchParams(raw);

  const userWhere: Prisma.UserWhereInput = {};
  if (parsed.role !== "ALL") {
    userWhere.role = parsed.role;
  }
  if (parsed.q) {
    userWhere.OR = [
      { name: { contains: parsed.q, mode: "insensitive" } },
      { email: { contains: parsed.q, mode: "insensitive" } },
      {
        saveSlots: {
          some: {
            characterName: { contains: parsed.q, mode: "insensitive" },
          },
        },
      },
    ];
  }

  const logWhere: Prisma.SaveDeletionLogWhereInput = {};
  if (parsed.role !== "ALL") {
    logWhere.user = { role: parsed.role };
  }
  if (parsed.q) {
    logWhere.OR = [
      { characterName: { contains: parsed.q, mode: "insensitive" } },
      { user: { name: { contains: parsed.q, mode: "insensitive" } } },
      { user: { email: { contains: parsed.q, mode: "insensitive" } } },
    ];
  }

  const [totalPlayerCount, totalLogCount] = await Promise.all([
    prisma.user.count({ where: userWhere }),
    prisma.saveDeletionLog.count({ where: logWhere }),
  ]);

  const totalPlayerPages = Math.max(
    1,
    Math.ceil(totalPlayerCount / GM_PLAYERS_PAGE_SIZE),
  );
  const totalLogPages = Math.max(
    1,
    Math.ceil(totalLogCount / GM_LOGS_PAGE_SIZE),
  );

  const safePage = clampPage(parsed.page, totalPlayerPages);
  const safeLogPage = clampPage(parsed.logPage, totalLogPages);

  const [users, logs] = await Promise.all([
    prisma.user.findMany({
      where: userWhere,
      orderBy: { createdAt: "desc" },
      skip: (safePage - 1) * GM_PLAYERS_PAGE_SIZE,
      take: GM_PLAYERS_PAGE_SIZE,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        saveSlots: {
          orderBy: { slotNumber: "asc" },
          select: {
            id: true,
            slotNumber: true,
            characterName: true,
            pathway: true,
            level: true,
            coin: true,
            currentMap: true,
            isWorldPurified: true,
          },
        },
        _count: {
          select: { deletionLogs: true },
        },
      },
    }),
    prisma.saveDeletionLog.findMany({
      where: logWhere,
      orderBy: { deletedAt: "desc" },
      skip: (safeLogPage - 1) * GM_LOGS_PAGE_SIZE,
      take: GM_LOGS_PAGE_SIZE,
      select: {
        id: true,
        slotNumber: true,
        characterName: true,
        pathway: true,
        level: true,
        coin: true,
        title: true,
        deletedAt: true,
        snapshotJson: true,
        user: {
          select: {
            name: true,
            email: true,
          },
        },
      },
    }),
  ]);

  return (
    <GmPlayersManager
      players={users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        createdAt: u.createdAt.toISOString(),
        deletionCount: u._count.deletionLogs,
        saveSlots: u.saveSlots,
      }))}
      deletionLogs={logs.map((log) => ({
        id: log.id,
        slotNumber: log.slotNumber,
        characterName: log.characterName,
        pathway: log.pathway,
        level: log.level,
        coin: log.coin,
        title: log.title,
        deletedAt: log.deletedAt.toISOString(),
        ownerName: log.user.name || log.user.email,
        ownerEmail: log.user.email,
        snapshotJson: log.snapshotJson,
      }))}
      q={parsed.q}
      role={parsed.role}
      page={safePage}
      totalPlayerPages={totalPlayerPages}
      totalPlayerCount={totalPlayerCount}
      logPage={safeLogPage}
      totalLogPages={totalLogPages}
      totalLogCount={totalLogCount}
    />
  );
}

export default function GmPlayersPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          <UsersIcon aria-hidden="true" className="size-6 text-primary" />
          <span>Quản Lý Người Chơi &amp; Nhật Ký Save Đã Xóa</span>
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Tìm kiếm, lọc và phân trang danh sách tài khoản, theo dõi tiến độ các
          Save Slots đang chơi và kiểm tra lại toàn bộ snapshot của những Save
          đã xóa.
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
        <GmPlayersContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
