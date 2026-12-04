import {
  BookOpenIcon,
  DropletsIcon,
  FlameIcon,
  LeafIcon,
  SparklesIcon,
  SwordsIcon,
} from "lucide-react";
import Link from "next/link";
import { GameViewportStage } from "@/components/layout/game-viewport-stage";
import { SiteHeader } from "@/components/layout/site-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const LORE_CHAPTERS = [
  {
    chapter: "Chương I",
    title: "12 Vị Thần & Cuộc Phản Bội 6 Chọi 6",
    description:
      "Thuở hồng hoang, 12 vị thần cùng tạo lập thế giới. Nhưng 6 vị thần sa ngã bởi tham vọng thống trị, châm ngòi cuộc nội chiến 6 chọi 6 khiến thiên khung rạn vỡ.",
  },
  {
    chapter: "Chương II",
    title: "Pathway Tà Ác Len Lỏi Trong Đêm",
    description:
      "Từ vết nứt chiến trường cổ đại, dòng năng lượng tà ác lan khắp rừng Late-Night, nhuộm tím ngọn đuốc vĩnh hằng và tha hóa sinh vật thành Goblin cùng quái thú cuồng loạn.",
  },
  {
    chapter: "Chương III",
    title: "Pathway Spark & Làng Shivering Candle",
    description:
      "Trước khi chìm vào giấc ngủ, 6 vị thần bảo hộ gửi xuống nhân loại các tia lửa Pathway Spark. Tại tiền đồn Shivering Candle, Già Làng đang chờ người thức tỉnh.",
  },
] as const;

const PATHWAY_SPARKS = [
  {
    name: "Flamus",
    skill: "First Flame",
    badgeVariant: "flamus" as const,
    borderClass: "border-flamus/35",
    icon: FlameIcon,
    iconClass: "text-flamus",
    summary:
      "Tia lửa đỏ cam bùng nổ cầu lửa thiêu đốt kẻ thù và xua tan sương mù tà ác.",
  },
  {
    name: "Aquamus",
    skill: "High Flow",
    badgeVariant: "aquamus" as const,
    borderClass: "border-aquamus/35",
    icon: DropletsIcon,
    iconClass: "text-aquamus",
    summary:
      "Dòng thủy triều xanh thẳm phóng luồng nước xuyên thấu và đẩy lùi bầy quái vật.",
  },
  {
    name: "Bloomus",
    skill: "Seed Grow",
    badgeVariant: "bloomus" as const,
    borderClass: "border-bloomus/35",
    icon: LeafIcon,
    iconClass: "text-bloomus",
    summary:
      "Mầm sinh mệnh xanh biếc triệu hồi rễ cây trói chân và gây sát thương liên tục.",
  },
  {
    name: "Phantomite",
    skill: "Bóng Tối Cổ Đại",
    badgeVariant: "phantomite" as const,
    borderClass: "border-phantomite/35",
    icon: SparklesIcon,
    iconClass: "text-phantomite",
    summary:
      "Sức mạnh hư vô tím ám ảnh Đền Thờ Cổ và thử thách những kẻ dám đối đầu Warlordz.",
  },
] as const;

export default function HomePage() {
  return (
    <GameViewportStage>
      <SiteHeader />

      <main className="relative flex min-h-0 flex-1 flex-col justify-center overflow-hidden bg-[radial-gradient(ellipse_at_top_left,rgba(229,169,60,0.16),transparent_60%)] px-4 py-3 sm:px-6 xl:px-10 xl:py-6">
        <div className="mx-auto grid w-full max-w-7xl items-center gap-5 lg:grid-cols-12 xl:gap-8">
          {/* Title Screen Hero (Left) */}
          <section
            aria-labelledby="title-screen-heading"
            className="flex flex-col items-start gap-3 lg:col-span-5 xl:gap-4"
          >
            <Badge variant="secondary" className="gap-2 px-3 py-1">
              <FlameIcon aria-hidden="true" className="size-3.5 text-primary" />
              <span>2D Pixel Dark Fantasy Action RPG · Shivering Candle</span>
            </Badge>

            <h1
              id="title-screen-heading"
              className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl xl:text-5xl"
            >
              The Path Awakening
            </h1>

            <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm xl:text-base">
              Bước vào ngôi làng tiền đồn <strong className="text-foreground">Shivering Candle</strong>,
              thức tỉnh một trong ba tia lửa thần thánh{" "}
              <span className="font-semibold text-flamus">Flamus</span>,{" "}
              <span className="font-semibold text-aquamus">Aquamus</span> hay{" "}
              <span className="font-semibold text-bloomus">Bloomus</span> để thanh tẩy
              bóng đêm và giải cứu Đền Thờ Cổ.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Button asChild size="default" className="font-semibold xl:h-11 xl:px-6">
                <Link href="/saves">
                  <SwordsIcon aria-hidden="true" />
                  <span>Vào game (Save Slots)</span>
                </Link>
              </Button>

              <Button asChild variant="outline" size="default" className="xl:h-11 xl:px-5">
                <Link href="/codex">
                  <BookOpenIcon aria-hidden="true" />
                  <span>Tra cứu Codex</span>
                </Link>
              </Button>

              <Button asChild variant="secondary" size="default" className="xl:h-11 xl:px-5">
                <Link href="/register">Tạo tài khoản</Link>
              </Button>
            </div>

            <dl className="grid w-full grid-cols-2 gap-2.5 rounded-xl border border-border bg-card/80 p-3 text-left sm:grid-cols-4">
              <div>
                <dt className="text-[11px] text-muted-foreground">Di chuyển</dt>
                <dd className="mt-0.5 font-mono text-xs font-semibold text-foreground xl:text-sm">
                  W A S D
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-muted-foreground">Phóng nhanh</dt>
                <dd className="mt-0.5 font-mono text-xs font-semibold text-foreground xl:text-sm">
                  Space
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-muted-foreground">Đánh / Chiêu</dt>
                <dd className="mt-0.5 font-mono text-xs font-semibold text-foreground xl:text-sm">
                  J / K
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-muted-foreground">Lưu hành trình</dt>
                <dd className="mt-0.5 font-mono text-xs font-semibold text-primary xl:text-sm">
                  Save I – V
                </dd>
              </div>
            </dl>
          </section>

          {/* Lore & Pathways (Right) */}
          <div className="flex flex-col gap-3.5 lg:col-span-7 xl:gap-5">
            <section aria-labelledby="lore-heading" className="space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <h2
                  id="lore-heading"
                  className="text-base font-bold tracking-tight text-foreground sm:text-lg xl:text-xl"
                >
                  Huyền sử 12 Vị Thần
                </h2>
                <p className="hidden text-xs text-muted-foreground sm:block">
                  Bối cảnh trước khi đặt chân tới Shivering Candle
                </p>
              </div>

              <div className="grid gap-2.5 md:grid-cols-3">
                {LORE_CHAPTERS.map((item) => (
                  <Card key={item.chapter} className="gap-1.5 bg-card/90 py-3">
                    <CardHeader className="px-3.5 py-0">
                      <Badge variant="outline" className="w-fit text-[10px] text-primary">
                        {item.chapter}
                      </Badge>
                      <CardTitle className="mt-0.5 text-xs leading-snug xl:text-sm">
                        {item.title}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="px-3.5 py-0">
                      <CardDescription className="line-clamp-4 text-[11px] leading-relaxed xl:text-xs">
                        {item.description}
                      </CardDescription>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>

            <section aria-labelledby="pathways-heading" className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="pathways-heading"
                  className="text-base font-bold tracking-tight text-foreground sm:text-lg xl:text-xl"
                >
                  Các Nguyên Tố Pathway
                </h2>
                <Button asChild variant="outline" size="xs">
                  <Link href="/codex">Xem vật phẩm &amp; quái vật</Link>
                </Button>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {PATHWAY_SPARKS.map((pathway) => {
                  const Icon = pathway.icon;
                  return (
                    <Card
                      key={pathway.name}
                      className={`gap-1.5 bg-card/95 py-3 ${pathway.borderClass}`}
                    >
                      <CardHeader className="px-3 py-0">
                        <div className="flex items-center justify-between gap-1.5">
                          <Badge variant={pathway.badgeVariant} className="text-[10px]">
                            {pathway.name}
                          </Badge>
                          <Icon
                            aria-hidden="true"
                            className={`size-3.5 ${pathway.iconClass}`}
                          />
                        </div>
                        <CardTitle className="mt-0.5 text-xs xl:text-sm">
                          {pathway.skill}
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="px-3 py-0">
                        <p className="line-clamp-3 text-[11px] leading-relaxed text-muted-foreground xl:text-xs">
                          {pathway.summary}
                        </p>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      </main>

      <footer className="shrink-0 border-t border-border bg-card/50">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-2 text-xs text-muted-foreground sm:px-6">
          <p>The Path Awakening — PHY10615 Web Application Project</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/saves" className="hover:text-foreground">
              Save Slots
            </Link>
            <Link href="/codex" className="hover:text-foreground">
              Codex
            </Link>
            <Link href="/login" className="hover:text-foreground">
              Đăng nhập
            </Link>
            <Link href="/register" className="hover:text-foreground">
              Đăng ký
            </Link>
          </div>
        </div>
      </footer>
    </GameViewportStage>
  );
}
