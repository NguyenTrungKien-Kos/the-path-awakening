"use client";

import { FlameIcon, ScrollTextIcon, TrendingUpIcon } from "lucide-react";
import { useGmTheme } from "@/components/gm/gm-theme";
import { getGmThemeClasses, GmTag } from "@/components/gm/gm-ui";
import { GamePanel } from "@/components/ui/tiny-swords";
import { cn } from "@/lib/utils";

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

const PATHWAY_CHART_COLORS = {
  flamus: "#ff8552",
  aquamus: "#4cc9f0",
  bloomus: "#4ade80",
} as const;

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
  const { isLight } = useGmTheme();
  const t = getGmThemeClasses(isLight);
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
    <GamePanel
      variant={t.surfaceVariant}
      scale="sm"
      className="ts-mobile-frame flex h-full flex-col gap-3 drop-shadow-[0_10px_22px_rgba(0,0,0,0.32)]"
      style={t.surfaceStyle}
    >
      <div className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3
            className={cn(
              "flex items-center gap-2 text-base font-bold",
              t.headingTextClass,
            )}
          >
            <FlameIcon
              aria-hidden="true"
              className={cn(
                "size-4",
                isLight ? "text-[#b5481a]" : "text-[#ff9966]",
              )}
            />
            <span>3 Pathway Spark Distribution</span>
          </h3>
          <GmTag tone="gold" className="font-mono">
            {awakenedTotal} awakened
          </GmTag>
        </div>
        <p className={cn("text-xs", t.mutedTextClass)}>
          Share of players choosing Flamus, Aquamus, and Bloomus across active
          Save Slots.
        </p>
      </div>

      <div
        className={cn(
          t.insetClass,
          "grid flex-1 items-center gap-4 p-3.5 sm:grid-cols-[188px_1fr]",
        )}
      >
        <div className="mx-auto w-44">
          <svg
            viewBox="0 0 220 220"
            role="img"
            aria-label="Distribution chart of Flamus, Aquamus, and Bloomus Pathways"
            className="h-auto w-full"
          >
            <circle
              cx="110"
              cy="110"
              r={DONUT_RADIUS}
              fill="none"
              stroke={
                isLight
                  ? "rgba(122, 82, 34, 0.2)"
                  : "rgba(255, 248, 234, 0.16)"
              }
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
              fill={isLight ? "#241409" : "#fff8ea"}
              fontSize="26"
              fontWeight="700"
            >
              {awakenedTotal}
            </text>
            <text
              x="110"
              y="126"
              textAnchor="middle"
              fill={isLight ? "#5c3d1c" : "#dfd6be"}
              fontSize="12"
            >
              Awakened
            </text>
          </svg>
        </div>

        <div className="space-y-2.5">
          <ul className="space-y-2" aria-label="Pathway distribution breakdown">
            {segments.map((segment) => (
              <li
                key={segment.pathway}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm",
                  isLight
                    ? "border-[#8a6030]/45 bg-[#fff8e6]/88"
                    : "border-[#d6b36a]/28 bg-[#181d21]/78",
                )}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-3 rounded-full ring-1",
                      isLight ? "ring-[#2d1b0e]/30" : "ring-white/30",
                    )}
                    style={{ backgroundColor: segment.color }}
                  />
                  <span
                    className={cn(
                      "font-semibold",
                      isLight ? "text-[#2d1b0e]" : "text-[#fff8ea]",
                    )}
                  >
                    {segment.label}
                  </span>
                </div>
                <span
                  className={cn(
                    "font-mono text-xs",
                    isLight ? "text-[#5c3d1c]" : "text-[#e5d9bc]",
                  )}
                >
                  {segment.count} Save ({segment.percent}%)
                </span>
              </li>
            ))}
          </ul>

          <p className={cn("text-xs", t.mutedTextClass)}>
            Unawakened Pathway:{" "}
            <strong className={isLight ? "text-[#241409]" : "text-[#fff8ea]"}>
              {unawakenedCount}
            </strong>{" "}
            Saves
          </p>
        </div>
      </div>
    </GamePanel>
  );
}

function QuestCompletionFunnelChart({
  data,
  activeSaveCount,
}: {
  data: readonly QuestFunnelDatum[];
  activeSaveCount: number;
}) {
  const { isLight } = useGmTheme();
  const t = getGmThemeClasses(isLight);

  const maxReference = Math.max(
    1,
    activeSaveCount,
    ...data.map((item) => item.completedCount),
  );
  const trackX = 54;
  const trackWidth = 324;

  return (
    <GamePanel
      variant={t.surfaceVariant}
      scale="sm"
      className="ts-mobile-frame flex h-full flex-col gap-3 drop-shadow-[0_10px_22px_rgba(0,0,0,0.32)]"
      style={t.surfaceStyle}
    >
      <div className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3
            className={cn(
              "flex items-center gap-2 text-base font-bold",
              t.headingTextClass,
            )}
          >
            <ScrollTextIcon
              aria-hidden="true"
              className={cn(
                "size-4",
                isLight ? "text-[#8a4f0a]" : "text-[#f5cc66]",
              )}
            />
            <span>7 Main Quest Completion Funnel</span>
          </h3>
          <GmTag tone="gold" className="font-mono">
            MQ1 → MQ7
          </GmTag>
        </div>
        <p className={cn("text-xs", t.mutedTextClass)}>
          Number of Saves that completed each main quest out of {activeSaveCount}{" "}
          active Saves.
        </p>
      </div>

      <div className={cn(t.insetClass, "flex-1 space-y-3 p-3.5")}>
        <svg
          viewBox="0 0 480 245"
          role="img"
          aria-label="Completion funnel chart for the 7 main quests MQ1 through MQ7"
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
                ? PATHWAY_CHART_COLORS.bloomus
                : quest.code === "MQ5" || quest.code === "MQ6"
                  ? PATHWAY_CHART_COLORS.aquamus
                  : PATHWAY_CHART_COLORS.flamus;

            return (
              <g key={quest.code}>
                <text
                  x="4"
                  y={y + 17}
                  fill={isLight ? "#241409" : "#fff8ea"}
                  fontSize="14"
                  fontWeight="700"
                >
                  {quest.code}
                </text>

                <rect
                  x={trackX}
                  y={y + 2}
                  width={trackWidth}
                  height="20"
                  rx="6"
                  fill={
                    isLight
                      ? "rgba(122, 82, 34, 0.16)"
                      : "rgba(255, 248, 234, 0.14)"
                  }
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
                      {`${quest.code} (${quest.title}): ${quest.completedCount} Saves completed (${percent}%)`}
                    </title>
                  </rect>
                )}

                <text
                  x={trackX + trackWidth + 10}
                  y={y + 17}
                  fill={isLight ? "#4a3118" : "#e8dec6"}
                  fontSize="14"
                >
                  {`${quest.completedCount} (${percent}%)`}
                </text>
              </g>
            );
          })}
        </svg>

        <ul
          className={cn(
            "grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2",
            t.mutedTextClass,
          )}
        >
          {data.map((quest) => (
            <li key={quest.code} className="truncate">
              <strong
                className={cn(
                  "font-mono",
                  isLight ? "text-[#8a4f0a]" : "text-[#ffe39c]",
                )}
              >
                {quest.code}:
              </strong>{" "}
              {quest.title}
            </li>
          ))}
        </ul>
      </div>
    </GamePanel>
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
  const { isLight } = useGmTheme();
  const t = getGmThemeClasses(isLight);

  const maxBucket = Math.max(1, ...levelDistribution.map((b) => b.count));
  const maxSaveStatus = Math.max(1, activeSaveCount, deletedSaveCount);
  const chartBaseY = 172;
  const maxBarHeight = 112;

  return (
    <GamePanel
      variant={t.surfaceVariant}
      scale="sm"
      className="ts-mobile-frame flex flex-col gap-3 drop-shadow-[0_10px_22px_rgba(0,0,0,0.32)] lg:col-span-2"
      style={t.surfaceStyle}
    >
      <div className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3
            className={cn(
              "flex items-center gap-2 text-base font-bold",
              t.headingTextClass,
            )}
          >
            <TrendingUpIcon
              aria-hidden="true"
              className={cn(
                "size-4",
                isLight ? "text-[#1f5d8c]" : "text-[#7bd3f6]",
              )}
            />
            <span>Character Level Distribution &amp; Save Status</span>
          </h3>
          <div className="flex flex-wrap gap-2">
            <GmTag tone="blue" className="font-mono">
              Active Saves: {activeSaveCount}
            </GmTag>
            <GmTag tone="red" className="font-mono">
              Deleted Saves: {deletedSaveCount}
            </GmTag>
          </div>
        </div>
        <p className={cn("text-xs", t.mutedTextClass)}>
          Level distribution of active characters (Lv.15 unlocks MQ7, Lv.20+
          unlocks the new region) compared against deleted saves.
        </p>
      </div>

      <div className={cn(t.insetClass, "p-3.5")}>
        <div
          role="img"
          aria-label="Character level distribution and active vs deleted save counts"
          className="grid grid-cols-1 gap-5 lg:grid-cols-[1.55fr_1fr]"
        >
          <svg
            viewBox="0 0 430 220"
            aria-hidden="true"
            className="h-auto w-full"
          >
            <text
              x="16"
              y="22"
              fill={isLight ? "#4a3118" : "#e8dec6"}
              fontSize="13"
              fontWeight="600"
            >
              Level distribution (Active Saves)
            </text>

            <line
              x1="16"
              y1={chartBaseY}
              x2="414"
              y2={chartBaseY}
              stroke={
                isLight ? "rgba(122, 82, 34, 0.35)" : "rgba(255, 248, 234, 0.25)"
              }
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
                  ? PATHWAY_CHART_COLORS.bloomus
                  : index === 3
                    ? PATHWAY_CHART_COLORS.flamus
                    : PATHWAY_CHART_COLORS.aquamus;

              return (
                <g key={bucket.bucket}>
                  <text
                    x={x + 22}
                    y={y - 6}
                    textAnchor="middle"
                    fill={isLight ? "#241409" : "#fff8ea"}
                    fontSize="13"
                    fontWeight="700"
                  >
                    {bucket.count}
                  </text>
                  <rect
                    x={x}
                    y={y}
                    width="44"
                    height={barHeight}
                    rx="6"
                    fill={
                      bucket.count > 0
                        ? fill
                        : isLight
                          ? "rgba(122, 82, 34, 0.2)"
                          : "rgba(255, 248, 234, 0.16)"
                    }
                  >
                    <title>{`${bucket.bucket}: ${bucket.count} characters`}</title>
                  </rect>
                  <text
                    x={x + 22}
                    y={chartBaseY + 20}
                    textAnchor="middle"
                    fill={isLight ? "#4a3118" : "#e6dec9"}
                    fontSize="12"
                  >
                    {bucket.bucket}
                  </text>
                </g>
              );
            })}
          </svg>

          <svg
            viewBox="0 0 260 180"
            aria-hidden="true"
            className={cn(
              "h-auto w-full border-t border-dashed pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5",
              isLight ? "border-[#8a6030]/40" : "border-[#d6b36a]/35",
            )}
          >
            <text
              x="8"
              y="22"
              fill={isLight ? "#4a3118" : "#e8dec6"}
              fontSize="13"
              fontWeight="600"
            >
              Active Saves vs Deleted Saves
            </text>

            {[
              {
                label: "Active",
                count: activeSaveCount,
                color: PATHWAY_CHART_COLORS.aquamus,
                y: 66,
              },
              {
                label: "Deleted (Log)",
                count: deletedSaveCount,
                color: isLight ? "#ff7070" : "#ff8f8f",
                y: 132,
              },
            ].map((row) => {
              const trackWidth = 244;
              const barWidth =
                row.count > 0
                  ? Math.max(10, (row.count / maxSaveStatus) * trackWidth)
                  : 0;

              return (
                <g key={row.label}>
                  <text
                    x="8"
                    y={row.y - 10}
                    fill={isLight ? "#241409" : "#fff8ea"}
                    fontSize="13"
                  >
                    {row.label}
                  </text>
                  <text
                    x="252"
                    y={row.y - 10}
                    textAnchor="end"
                    fill={isLight ? "#241409" : "#fff8ea"}
                    fontSize="14"
                    fontWeight="700"
                  >
                    {row.count}
                  </text>
                  <rect
                    x="8"
                    y={row.y}
                    width={trackWidth}
                    height="24"
                    rx="6"
                    fill={
                      isLight
                        ? "rgba(122, 82, 34, 0.16)"
                        : "rgba(255, 248, 234, 0.14)"
                    }
                  />
                  {barWidth > 0 && (
                    <rect
                      x="8"
                      y={row.y}
                      width={barWidth}
                      height="24"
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
        </div>
      </div>
    </GamePanel>
  );
}

/**
 * Renders 3 accessible SVG analytics charts for the Game Master dashboard.
 */
export function GmAnalyticsCharts({ data }: { data: GmAnalyticsData }) {
  return (
    <section
      aria-label="Game Master analytics charts"
      className="grid gap-5 lg:grid-cols-2"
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
