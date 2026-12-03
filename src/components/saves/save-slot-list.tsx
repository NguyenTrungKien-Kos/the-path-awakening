"use client";

import * as React from "react";
import {
  ClockIcon,
  CoinsIcon,
  MapPinIcon,
  PlayIcon,
  PlusCircleIcon,
  ShieldIcon,
  SparklesIcon,
  Trash2Icon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  deleteSaveSlotAction,
  startSaveSlotAction,
} from "@/app/actions/save-actions";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { PathwayType } from "@/generated/prisma/enums";
import {
  formatMapDisplayName,
  formatPlayTime,
  formatSaveRomanLabel,
  SAVE_SLOT_NUMBERS,
} from "@/lib/validations/save";

export interface SaveSlotSummary {
  id: string;
  slotNumber: number;
  characterName: string;
  pathway: PathwayType;
  level: number;
  coin: number;
  currentMap: string;
  hasCompletedIntro: boolean;
  isWorldPurified: boolean;
  title: string | null;
  playTimeSeconds: number;
  updatedAt: string;
}

export interface SaveSlotListProps {
  slots: SaveSlotSummary[];
  userRole: string;
}

const PATHWAY_BADGE_MAP: Record<
  PathwayType,
  {
    label: string;
    variant: "secondary" | "flamus" | "aquamus" | "bloomus";
  }
> = {
  NONE: { label: "Chưa thức tỉnh", variant: "secondary" },
  FLAMUS: { label: "Flamus", variant: "flamus" },
  AQUAMUS: { label: "Aquamus", variant: "aquamus" },
  BLOOMUS: { label: "Bloomus", variant: "bloomus" },
};

/** Interactive 5-slot Save manager (`Save I` – `Save V`). */
export function SaveSlotList({ slots, userRole }: SaveSlotListProps) {
  const router = useRouter();
  const [pendingSlotNumber, setPendingSlotNumber] = React.useState<number | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] = React.useState<SaveSlotSummary | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const slotByNumber = React.useMemo(() => {
    const map = new Map<number, SaveSlotSummary>();
    for (const slot of slots) {
      map.set(slot.slotNumber, slot);
    }
    return map;
  }, [slots]);

  async function handleStartNewSlot(slotNumber: number) {
    setErrorMessage(null);
    setPendingSlotNumber(slotNumber);
    try {
      const result = await startSaveSlotAction({ slotNumber });
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }
      router.push(`/play/${result.saveSlotId}`);
      router.refresh();
    } catch {
      setErrorMessage("Không thể khởi tạo Save Slot. Vui lòng thử lại.");
    } finally {
      setPendingSlotNumber(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setErrorMessage(null);
    setIsDeleting(true);
    try {
      const result = await deleteSaveSlotAction({ saveSlotId: deleteTarget.id });
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }
      setDeleteTarget(null);
      router.refresh();
    } catch {
      setErrorMessage("Không thể xóa Save Slot lúc này. Vui lòng thử lại.");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      {userRole === "GAME_MASTER" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-phantomite/35 bg-phantomite/10 px-4 py-3 text-sm">
          <div className="flex items-center gap-2 text-foreground">
            <ShieldIcon aria-hidden="true" className="size-4 text-phantomite" />
            <span>
              Bạn đang đăng nhập bằng tài khoản <strong>Game Master</strong> (có
              thể dùng Save Slots để test gameplay).
            </span>
          </div>
          <Button asChild variant="secondary" size="sm">
            <Link href="/gm">Quay lại GM Console</Link>
          </Button>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/45 bg-destructive/15 px-4 py-3 text-sm text-destructive"
        >
          {errorMessage}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {SAVE_SLOT_NUMBERS.map((slotNumber) => {
          const romanLabel = formatSaveRomanLabel(slotNumber);
          const slot = slotByNumber.get(slotNumber);

          if (!slot) {
            const isStarting = pendingSlotNumber === slotNumber;
            return (
              <Card
                key={slotNumber}
                className="flex flex-col justify-between border-dashed border-border/90 bg-card/60"
              >
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline" className="font-mono text-muted-foreground">
                      {romanLabel}
                    </Badge>
                    <Badge variant="secondary">Trống</Badge>
                  </div>
                  <CardTitle className="mt-1 text-lg text-foreground">
                    Hành trình mới
                  </CardTitle>
                  <CardDescription>
                    Khởi tạo nhân vật mới tại Shivering Candle kèm trang bị Kiếm Rỉ Sét.
                  </CardDescription>
                </CardHeader>

                <CardFooter className="mt-auto">
                  <Button
                    type="button"
                    className="w-full font-semibold"
                    disabled={pendingSlotNumber !== null}
                    onClick={() => handleStartNewSlot(slotNumber)}
                  >
                    <PlusCircleIcon aria-hidden="true" />
                    <span>
                      {isStarting ? "Đang khởi tạo..." : `Bắt đầu ${romanLabel}`}
                    </span>
                  </Button>
                </CardFooter>
              </Card>
            );
          }

          const pathwayInfo = PATHWAY_BADGE_MAP[slot.pathway];
          const displayName = slot.characterName.trim() || "Lữ Khách Chưa Đặt Tên";

          return (
            <Card
              key={slot.id}
              className="flex flex-col justify-between border-border bg-card/95"
            >
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="outline" className="font-mono text-primary">
                    {romanLabel}
                  </Badge>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={pathwayInfo.variant}>{pathwayInfo.label}</Badge>
                    {!slot.hasCompletedIntro && (
                      <Badge variant="secondary">Chưa xong Intro</Badge>
                    )}
                    {slot.isWorldPurified && (
                      <Badge variant="default">Đã thanh tẩy</Badge>
                    )}
                  </div>
                </div>

                <CardTitle className="mt-1 flex flex-wrap items-center gap-2 text-lg">
                  <span>{displayName}</span>
                  <span className="font-mono text-sm font-medium text-primary">
                    Lv.{slot.level}
                  </span>
                </CardTitle>

                {slot.title ? (
                  <CardDescription className="flex items-center gap-1.5 text-primary">
                    <SparklesIcon aria-hidden="true" className="size-3.5" />
                    <span>{slot.title}</span>
                  </CardDescription>
                ) : (
                  <CardDescription>
                    {slot.hasCompletedIntro
                      ? "Sẵn sàng tiến vào làng Shivering Candle"
                      : "Chưa hoàn tất Intro Cutscene 12 Vị Thần"}
                  </CardDescription>
                )}
              </CardHeader>

              <CardContent className="space-y-2 text-xs text-muted-foreground">
                <div className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/40 px-3 py-2">
                  <span className="flex items-center gap-1.5">
                    <MapPinIcon aria-hidden="true" className="size-3.5 text-primary" />
                    <span>Khu vực</span>
                  </span>
                  <span className="font-medium text-foreground">
                    {formatMapDisplayName(slot.currentMap)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/40 px-3 py-2">
                    <span className="flex items-center gap-1">
                      <CoinsIcon aria-hidden="true" className="size-3.5 text-primary" />
                      <span>Coin</span>
                    </span>
                    <span className="font-mono font-semibold text-foreground">
                      {slot.coin}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/40 px-3 py-2">
                    <span className="flex items-center gap-1">
                      <ClockIcon aria-hidden="true" className="size-3.5 text-primary" />
                      <span>Thời gian</span>
                    </span>
                    <span className="font-mono font-semibold text-foreground">
                      {formatPlayTime(slot.playTimeSeconds)}
                    </span>
                  </div>
                </div>
              </CardContent>

              <CardFooter className="mt-4 flex items-center gap-2">
                <Button asChild className="flex-1 font-semibold">
                  <Link href={`/play/${slot.id}`}>
                    <PlayIcon aria-hidden="true" />
                    <span>
                      {slot.hasCompletedIntro ? "Game Start" : "Tiếp tục Intro"}
                    </span>
                  </Link>
                </Button>

                <Button
                  type="button"
                  variant="destructive"
                  size="icon"
                  aria-label={`Xóa ${romanLabel}`}
                  onClick={() => setDeleteTarget(slot)}
                >
                  <Trash2Icon aria-hidden="true" />
                </Button>
              </CardFooter>
            </Card>
          );
        })}
      </div>

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !isDeleting) {
            setDeleteTarget(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Xóa {deleteTarget ? formatSaveRomanLabel(deleteTarget.slotNumber) : "Save Slot"}?
            </DialogTitle>
            <DialogDescription>
              Save của nhân vật{" "}
              <strong className="text-foreground">
                {deleteTarget?.characterName.trim() || "(Chưa đặt tên)"}
              </strong>{" "}
              (Lv.{deleteTarget?.level ?? 1}) sẽ bị gỡ khỏi danh sách chơi. Toàn bộ
              nhật ký nhân vật, túi đồ và nhiệm vụ sẽ được lưu trữ an toàn vào{" "}
              <strong className="text-foreground">SaveDeletionLog</strong> cho Game
              Master tra cứu.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isDeleting}
              onClick={() => setDeleteTarget(null)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
            >
              {isDeleting ? "Đang xóa..." : "Xác nhận xóa Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
