import { FlameIcon, ScrollTextIcon, TrendingUpIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface PathwayChartDatum {
  pathway: "FLAMUS" | "AQUAMUS" | "BLOOMUS";
  label: string;
  count: number;
  color: string;
}

export interface QuestFunnelDatum {
  code: string;
  title: string;
  completedCount: number;
}

export interface LevelBucketDatum {
  bucket: string;
  count: number;
}

export interface GmAnalyticsData {
  pathwayDistribution: PathwayChartDatum[];
  unawakenedCount: number;
  questFunnel: QuestFunnelDatum[];
  levelDistribution: LevelBucketDatum[];
  activeSaveCount: number;
  deletedSaveCount: number;
}

const DONUT_RADIUS = 68;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;

function computePercent(value: number, total: number): number {
  if (total <= 0) {
    return 0;
  }
  return Math.round((value / total) * 100);
}

function PathwayDistributionChart({
  data,
  unawakenedCount,
}: {
  data: readonly PathwayChartDatum[];
  unawakenedCount: number;
}) {
  const awakenedTotal = data.reduce((sum, item) => sum + item.count, 0);

  const segments = data.reduce<
    Array<
      PathwayChartDatum & {
        dashLength: number;
        dashOffset: number;
        percent: number;
      }
    >
  >((acc, item) => {
    const previousLength = acc.reduce((sum, s) => sum + s.dashLength, 0);
    const dashLength =
      awakenedTotal > 0
        ? (item.count / awakenedTotal) * DONUT_CIRCUMFERENCE
        : 0;

    acc.push({
      ...item,
      dashLength,
      dashOffset: -previousLength,
      percent: computePercent(item.count, awakenedTotal),
    });
    return acc;
  }, []);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <FlameIcon aria-hidden="true" className="size-4 text-flamus" />
            <span>Phân bố 3 Pathway Spark</span>
          </CardTitle>
          <Badge variant="outline" className="font-mono text-xs">
            {awakenedTotal} đã thức tỉnh
          </Badge>
        </div>
        <CardDescription>
          Tỷ lệ người chơi lựa chọn Flamus, Aquamus và Bloomus trên các Save
          đang hoạt động.
        </CardDescription>
      </CardHeader>

      <CardContent className="grid items-center gap-5 sm:grid-cols-[200px_1fr]">
        <div className="mx-auto w-44">
          <svg
            viewBox="0 0 220 220"
            role="img"
            aria-label="Biểu đồ tỷ lệ phân bố 3 Pathway Flamus, Aquamus và Bloomus"
            className="h-auto w-full"
          >
            <circle
              cx="110"
              cy="110"
              r={DONUT_RADIUS}
              fill="none"
              stroke="rgba(229, 213, 181, 0.14)"
              strokeWidth="26"
            />

            {awakenedTotal > 0 &&
              segments.map(
                (segment) =>
                  segment.count > 0 && (
                    <circle
                      key={segment.pathway}
                      cx="110"
                      cy="110"
                      r={DONUT_RADIUS}
                      fill="none"
                      stroke={segment.color}
                      strokeWidth="26"
                      strokeDasharray={`${segment.dashLength} ${DONUT_CIRCUMFERENCE}`}
                      strokeDashoffset={segment.dashOffset}
                      transform="rotate(-90 110 110)"
                    >
                      <title>
                        {`${segment.label}: ${segment.count} Save (${segment.percent}%)`}
                      </title>
                    </circle>
                  ),
              )}

            <text
              x="110"
              y="104"
              textAnchor="middle"
              fill="#f3efe6"
              fontSize="26"
              fontWeight="700"
            >
              {awakenedTotal}
            </text>
            <text
              x="110"
              y="126"
              textAnchor="middle"
              fill="#c5c9da"
              fontSize="12"
            >
              Đã thức tỉnh
            </text>
          </svg>
        </div>

        <div className="space-y-2.5">
          <ul className="space-y-2" aria-label="Chi tiết phân bố Pathway">
            {segments.map((segment) => (
              <li
                key={segment.pathway}
                className="flex items-center justify-between rounded-lg border border-border/80 bg-muted/40 px-3 py-2 text-sm"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="size-3 rounded-full"
                    style={{ backgroundColor: segment.color }}
                  />
                  <span className="font-medium text-foreground">
                    {segment.label}
                  </span>
                </div>
                <span className="font-mono text-xs text-muted-foreground">
                  {segment.count} Save ({segment.percent}%)
                </span>
              </li>
            ))}
          </ul>

          <p className="text-xs text-muted-foreground">
            Chưa chọn Pathway: <strong className="text-foreground">{unawakenedCount}</strong> Save
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function QuestCompletionFunnelChart({
  data,
  activeSaveCount,
}: {
  data: readonly QuestFunnelDatum[];
  activeSaveCount: number;
}) {
  const maxReference = Math.max(
    1,
    activeSaveCount,
    ...data.map((item) => item.completedCount),
  );
  const trackX = 68;
  const trackWidth = 370;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <ScrollTextIcon aria-hidden="true" className="size-4 text-primary" />
            <span>Phễu hoàn thành 7 Nhiệm vụ chính</span>
          </CardTitle>
          <Badge variant="outline" className="font-mono text-xs">
            MQ1 → MQ7
          </Badge>
        </div>
        <CardDescription>
          Số lượng Save đã hoàn tất từng nhiệm vụ chính so với tổng{" "}
          {activeSaveCount} Save đang hoạt động.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3">
        <svg
          viewBox="0 0 540 245"
          role="img"
          aria-label="Biểu đồ phễu hoàn thành 7 nhiệm vụ chính từ MQ1 đến MQ7"
          className="h-auto w-full"
        >
          {data.map((quest, index) => {
            const y = 12 + index * 33;
            const ratio = Math.min(1, quest.completedCount / maxReference);
            const barWidth =
              quest.completedCount > 0 ? Math.max(8, ratio * trackWidth) : 0;
            const percent = computePercent(quest.completedCount, activeSaveCount);
            const barColor =
              quest.code === "MQ7"
                ? "#4ade80"
                : quest.code === "MQ5" || quest.code === "MQ6"
                  ? "#4cc9f0"
                  : "#e5a93c";

            return (
              <g key={quest.code}>
                <text
                  x="8"
                  y={y + 16}
                  fill="#f3efe6"
                  fontSize="12"
                  fontWeight="600"
                >
                  {quest.code}
                </text>

                <rect
                  x={trackX}
                  y={y + 2}
                  width={trackWidth}
                  height="20"
                  rx="6"
                  fill="rgba(229, 213, 181, 0.1)"
                />

                {barWidth > 0 && (
                  <rect
                    x={trackX}
                    y={y + 2}
                    width={barWidth}
                    height="20"
                    rx="6"
                    fill={barColor}
                  >
                    <title>
                      {`${quest.code} (${quest.title}): ${quest.completedCount} Save hoàn thành (${percent}%)`}
                    </title>
                  </rect>
                )}

                <text
                  x={trackX + trackWidth + 12}
                  y={y + 16}
                  fill="#c5c9da"
                  fontSize="12"
                >
                  {`${quest.completedCount} (${percent}%)`}
                </text>
              </g>
            );
          })}
        </svg>

        <ul className="grid gap-1.5 text-xs text-muted-foreground sm:grid-cols-2">
          {data.map((quest) => (
            <li key={quest.code} className="truncate">
              <strong className="font-mono text-foreground">{quest.code}:</strong>{" "}
              {quest.title}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function LevelAndSaveStatusChart({
  levelDistribution,
  activeSaveCount,
  deletedSaveCount,
}: {
  levelDistribution: readonly LevelBucketDatum[];
  activeSaveCount: number;
  deletedSaveCount: number;
}) {
  const maxBucket = Math.max(1, ...levelDistribution.map((b) => b.count));
  const maxSaveStatus = Math.max(1, activeSaveCount, deletedSaveCount);
  const chartBaseY = 172;
  const maxBarHeight = 112;

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <TrendingUpIcon aria-hidden="true" className="size-4 text-aquamus" />
            <span>Phân bố Cấp độ Nhân vật &amp; Trạng thái Save</span>
          </CardTitle>
          <div className="flex flex-wrap gap-2">
            <Badge variant="aquamus" className="font-mono text-xs">
              Save đang chơi: {activeSaveCount}
            </Badge>
            <Badge variant="destructive" className="font-mono text-xs">
              Save đã xóa: {deletedSaveCount}
            </Badge>
          </div>
        </div>
        <CardDescription>
          Thống kê cấp độ của các nhân vật đang lưu (mốc Lv.15 mở MQ7, Lv.20+
          mở vùng mới) và đối chiếu số lượng Save đang chơi với Save đã xóa.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <svg
          viewBox="0 0 680 220"
          role="img"
          aria-label="Biểu đồ phân bố cấp độ nhân vật và số lượng Save đang chơi so với Save đã xóa"
          className="h-auto w-full"
        >
          {/* Left: Level distribution vertical bars */}
          <text x="16" y="22" fill="#c5c9da" fontSize="12" fontWeight="600">
            Phân bố cấp độ (Save đang chơi)
          </text>

          <line
            x1="16"
            y1={chartBaseY}
            x2="412"
            y2={chartBaseY}
            stroke="rgba(229, 213, 181, 0.2)"
            strokeWidth="1"
          />

          {levelDistribution.map((bucket, index) => {
            const x = 28 + index * 76;
            const barHeight =
              bucket.count > 0
                ? Math.max(10, (bucket.count / maxBucket) * maxBarHeight)
                : 4;
            const y = chartBaseY - barHeight;
            const fill =
              index >= 4
                ? "#4ade80"
                : index === 3
                  ? "#e5a93c"
                  : "#4cc9f0";

            return (
              <g key={bucket.bucket}>
                <text
                  x={x + 22}
                  y={y - 6}
                  textAnchor="middle"
                  fill="#f3efe6"
                  fontSize="12"
                  fontWeight="600"
                >
                  {bucket.count}
                </text>
                <rect
                  x={x}
                  y={y}
                  width="44"
                  height={barHeight}
                  rx="6"
                  fill={bucket.count > 0 ? fill : "rgba(229, 213, 181, 0.14)"}
                >
                  <title>{`${bucket.bucket}: ${bucket.count} nhân vật`}</title>
                </rect>
                <text
                  x={x + 22}
                  y={chartBaseY + 20}
                  textAnchor="middle"
                  fill="#c5c9da"
                  fontSize="11"
                >
                  {bucket.bucket}
                </text>
              </g>
            );
          })}

          {/* Divider */}
          <line
            x1="436"
            y1="16"
            x2="436"
            y2="200"
            stroke="rgba(229, 213, 181, 0.18)"
            strokeDasharray="4 4"
          />

          {/* Right: Active vs Deleted Saves */}
          <text x="456" y="22" fill="#c5c9da" fontSize="12" fontWeight="600">
            Save đang chơi vs Save đã xóa
          </text>

          {[
            {
              label: "Đang chơi",
              count: activeSaveCount,
              color: "#4cc9f0",
              y: 62,
            },
            {
              label: "Đã xóa (Log)",
              count: deletedSaveCount,
              color: "#ff8f8f",
              y: 126,
            },
          ].map((row) => {
            const trackWidth = 170;
            const barWidth =
              row.count > 0
                ? Math.max(10, (row.count / maxSaveStatus) * trackWidth)
                : 0;

            return (
              <g key={row.label}>
                <text x="456" y={row.y - 8} fill="#f3efe6" fontSize="12">
                  {row.label}
                </text>
                <text
                  x="664"
                  y={row.y - 8}
                  textAnchor="end"
                  fill="#f3efe6"
                  fontSize="12"
                  fontWeight="700"
                >
                  {row.count}
                </text>
                <rect
                  x="456"
                  y={row.y}
                  width={trackWidth}
                  height="22"
                  rx="6"
                  fill="rgba(229, 213, 181, 0.1)"
                />
                {barWidth > 0 && (
                  <rect
                    x="456"
                    y={row.y}
                    width={barWidth}
                    height="22"
                    rx="6"
                    fill={row.color}
                  >
                    <title>{`${row.label}: ${row.count}`}</title>
                  </rect>
                )}
              </g>
            );
          })}
        </svg>
      </CardContent>
    </Card>
  );
}

/**
 * Renders 3 accessible SVG analytics charts for the Game Master dashboard.
 */
export function GmAnalyticsCharts({ data }: { data: GmAnalyticsData }) {
  return (
    <section
      aria-label="Biểu đồ phân tích dữ liệu Game Master"
      className="grid gap-6 lg:grid-cols-2"
    >
      <PathwayDistributionChart
        data={data.pathwayDistribution}
        unawakenedCount={data.unawakenedCount}
      />

      <QuestCompletionFunnelChart
        data={data.questFunnel}
        activeSaveCount={data.activeSaveCount}
      />

      <LevelAndSaveStatusChart
        levelDistribution={data.levelDistribution}
        activeSaveCount={data.activeSaveCount}
        deletedSaveCount={data.deletedSaveCount}
      />
    </section>
  );
}
