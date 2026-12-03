import {
  BookOpenIcon,
  DropletsIcon,
  FlameIcon,
  LeafIcon,
  SparklesIcon,
  SwordsIcon,
} from "lucide-react";
import Link from "next/link";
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
    <div className="flex min-h-full flex-1 flex-col bg-background text-foreground">
      <SiteHeader />

      <main className="flex-1">
        {/* Title Screen Hero */}
        <section
          aria-labelledby="title-screen-heading"
          className="relative overflow-hidden border-b border-border bg-[radial-gradient(ellipse_at_top,rgba(229,169,60,0.16),transparent_62%)]"
        >
          <div className="mx-auto flex max-w-6xl flex-col items-center px-4 py-16 text-center sm:px-6 sm:py-24">
            <Badge variant="secondary" className="mb-5 gap-2 px-3 py-1">
              <FlameIcon aria-hidden="true" className="size-3.5 text-primary" />
              <span>2D Pixel Dark Fantasy Action RPG · Shivering Candle</span>
            </Badge>

            <h1
              id="title-screen-heading"
              className="max-w-3xl text-4xl font-bold tracking-tight text-foreground sm:text-6xl"
            >
              The Path Awakening
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Bước vào ngôi làng tiền đồn <strong className="text-foreground">Shivering Candle</strong>,
              thức tỉnh một trong ba tia lửa thần thánh{" "}
              <span className="font-semibold text-flamus">Flamus</span>,{" "}
              <span className="font-semibold text-aquamus">Aquamus</span> hay{" "}
              <span className="font-semibold text-bloomus">Bloomus</span> để thanh tẩy
              bóng đêm và giải cứu Đền Thờ Cổ.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button asChild size="lg" className="h-11 px-6 text-sm font-semibold">
                <Link href="/saves">
                  <SwordsIcon aria-hidden="true" />
                  <span>Vào game (Save Slots)</span>
                </Link>
              </Button>

              <Button asChild variant="outline" size="lg" className="h-11 px-5 text-sm">
                <Link href="/codex">
                  <BookOpenIcon aria-hidden="true" />
                  <span>Tra cứu Codex</span>
                </Link>
              </Button>

              <Button asChild variant="secondary" size="lg" className="h-11 px-5 text-sm">
                <Link href="/register">Tạo tài khoản</Link>
              </Button>
            </div>

            <dl className="mt-10 grid w-full max-w-3xl grid-cols-2 gap-3 rounded-xl border border-border bg-card/80 p-4 text-left sm:grid-cols-4">
              <div>
                <dt className="text-xs text-muted-foreground">Di chuyển</dt>
                <dd className="mt-1 font-mono text-sm font-semibold text-foreground">
                  W A S D
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Phóng nhanh</dt>
                <dd className="mt-1 font-mono text-sm font-semibold text-foreground">
                  Space
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Đánh kiếm / Chiêu</dt>
                <dd className="mt-1 font-mono text-sm font-semibold text-foreground">
                  J / K
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Lưu hành trình</dt>
                <dd className="mt-1 font-mono text-sm font-semibold text-primary">
                  Save I – Save V
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Lore 12 Vị Thần */}
        <section
          aria-labelledby="lore-heading"
          className="mx-auto max-w-6xl px-4 py-14 sm:px-6"
        >
          <div className="mb-8 max-w-2xl">
            <h2
              id="lore-heading"
              className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
            >
              Huyền sử 12 Vị Thần
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Tóm tắt bối cảnh trước khi bạn đặt chân tới Shivering Candle và xem
              Intro Cutscene khởi đầu.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {LORE_CHAPTERS.map((item) => (
              <Card key={item.chapter} className="bg-card/90">
                <CardHeader>
                  <Badge variant="outline" className="w-fit text-primary">
                    {item.chapter}
                  </Badge>
                  <CardTitle className="mt-1">{item.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="leading-relaxed">
                    {item.description}
                  </CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Pathway Sparks */}
        <section
          aria-labelledby="pathways-heading"
          className="border-t border-border bg-muted/25"
        >
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h2
                  id="pathways-heading"
                  className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
                >
                  Các Nguyên Tố Pathway
                </h2>
                <p className="mt-2 text-sm text-muted-foreground sm:text-base">
                  Mỗi tia lửa Pathway Spark mở khóa một tuyệt kỹ chiến đấu riêng biệt.
                </p>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link href="/codex">Xem vật phẩm &amp; quái vật</Link>
              </Button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {PATHWAY_SPARKS.map((pathway) => {
                const Icon = pathway.icon;
                return (
                  <Card
                    key={pathway.name}
                    className={`bg-card/95 ${pathway.borderClass}`}
                  >
                    <CardHeader>
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant={pathway.badgeVariant}>
                          {pathway.name}
                        </Badge>
                        <Icon
                          aria-hidden="true"
                          className={`size-4 ${pathway.iconClass}`}
                        />
                      </div>
                      <CardTitle className="mt-1">{pathway.skill}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {pathway.summary}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-card/50">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:px-6">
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
    </div>
  );
}
