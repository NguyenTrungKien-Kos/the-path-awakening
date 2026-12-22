import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  GmAnalyticsCharts,
  type GmAnalyticsData,
} from "@/components/gm/gm-analytics-charts";
import { GmThemeProvider } from "@/components/gm/gm-theme";

const SAMPLE_ANALYTICS: GmAnalyticsData = {
  pathwayDistribution: [
    { pathway: "FLAMUS", label: "Flamus", count: 5, color: "#ff8552" },
    { pathway: "AQUAMUS", label: "Aquamus", count: 3, color: "#4cc9f0" },
    { pathway: "BLOOMUS", label: "Bloomus", count: 2, color: "#4ade80" },
  ],
  unawakenedCount: 1,
  questFunnel: [
    { code: "MQ1", title: "Luna's Lost Kitten", completedCount: 9 },
    { code: "MQ2", title: "Mysterious Slime & Herbs", completedCount: 8 },
    { code: "MQ3", title: "Corrupted Goblins in the West", completedCount: 6 },
    { code: "MQ4", title: "Fortifying Shivering Candle", completedCount: 5 },
    { code: "MQ5", title: "Slaying the Wrecker", completedCount: 4 },
    { code: "MQ6", title: "Purification & Forging the Pathway Blade", completedCount: 2 },
    { code: "MQ7", title: "The Eternal Flame & Warlordz", completedCount: 1 },
  ],
  levelDistribution: [
    { bucket: "Lv.1–4", count: 4 },
    { bucket: "Lv.5–9", count: 3 },
    { bucket: "Lv.10–14", count: 2 },
    { bucket: "Lv.15–19", count: 1 },
    { bucket: "Lv.20+", count: 1 },
  ],
  activeSaveCount: 11,
  deletedSaveCount: 3,
};

describe("GmAnalyticsCharts", () => {
  it("renders all 3 accessible SVG charts with Pathway, Quest Funnel, and Level/Save stats", () => {
    render(<GmAnalyticsCharts data={SAMPLE_ANALYTICS} />);

    const charts = screen.getAllByRole("img");
    expect(charts).toHaveLength(3);

    expect(
      screen.getByRole("img", {
        name: /Distribution chart of Flamus, Aquamus, and Bloomus Pathways/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", {
        name: /Completion funnel chart for the 7 main quests MQ1 through MQ7/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", {
        name: /Character level distribution and active vs deleted save counts/i,
      }),
    ).toBeInTheDocument();

    expect(screen.getByText("5 Save (50%)")).toBeInTheDocument();
    expect(screen.getByText("3 Save (30%)")).toBeInTheDocument();
    expect(screen.getByText("2 Save (20%)")).toBeInTheDocument();
    expect(screen.getByText("Pathways Distribution")).toBeInTheDocument();
    expect(
      screen.queryByText("3 Pathway Spark Distribution"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("10 awakened")).not.toBeInTheDocument();
    expect(screen.queryByText("MQ1 → MQ7")).not.toBeInTheDocument();
    expect(screen.queryByText("Active Saves: 11")).not.toBeInTheDocument();
    expect(screen.queryByText("Deleted Saves: 3")).not.toBeInTheDocument();
    expect(
      screen.getByText("Level distribution of active characters."),
    ).toBeInTheDocument();
    expect(screen.getByText("MQ7")).toBeInTheDocument();
    expect(screen.getByText("Lv.20+")).toBeInTheDocument();

    const panels = document.querySelectorAll("[data-slot='game-panel']");
    expect(panels).toHaveLength(3);
    for (const panel of panels) {
      expect(panel).toHaveAttribute("data-variant", "regular-paper");
    }

    const funnelSvg = screen.getByRole("img", {
      name: /Completion funnel chart for the 7 main quests MQ1 through MQ7/i,
    });
    const funnelFills = Array.from(funnelSvg.querySelectorAll("rect")).map(
      (rect) => rect.getAttribute("fill"),
    );
    expect(funnelFills).toContain("#4ade80");
    expect(funnelFills).not.toContain("#ff8552");
    expect(funnelFills).not.toContain("#4cc9f0");

    const levelStatusWrapper = screen.getByRole("img", {
      name: /Character level distribution and active vs deleted save counts/i,
    });
    const [levelSvg, saveStatusSvg] = Array.from(
      levelStatusWrapper.querySelectorAll("svg"),
    );
    const levelBarsFills = Array.from(levelSvg.querySelectorAll("rect")).map(
      (rect) => rect.getAttribute("fill"),
    );
    expect(levelBarsFills).toContain("#ff8552");
    expect(levelBarsFills).not.toContain("#4cc9f0");
    expect(levelBarsFills).not.toContain("#4ade80");

    const saveStatusFills = Array.from(
      saveStatusSvg.querySelectorAll("rect"),
    ).map((rect) => rect.getAttribute("fill"));
    expect(saveStatusFills).toContain("#4cc9f0");
    expect(saveStatusFills).toContain("#ff7070");
  });

  it("renders special-paper panels when GM Dark mode is active", () => {
    render(
      <GmThemeProvider initialTheme="dark">
        <GmAnalyticsCharts data={SAMPLE_ANALYTICS} />
      </GmThemeProvider>,
    );

    const panels = document.querySelectorAll("[data-slot='game-panel']");
    expect(panels).toHaveLength(3);
    for (const panel of panels) {
      expect(panel).toHaveAttribute("data-variant", "special-paper");
    }
  });

  it("handles empty datasets cleanly without NaN percentages", () => {
    render(
      <GmAnalyticsCharts
        data={{
          pathwayDistribution: [
            { pathway: "FLAMUS", label: "Flamus", count: 0, color: "#ff8552" },
            { pathway: "AQUAMUS", label: "Aquamus", count: 0, color: "#4cc9f0" },
            { pathway: "BLOOMUS", label: "Bloomus", count: 0, color: "#4ade80" },
          ],
          unawakenedCount: 0,
          questFunnel: [
            { code: "MQ1", title: "Luna's Lost Kitten", completedCount: 0 },
          ],
          levelDistribution: [{ bucket: "Lv.1–4", count: 0 }],
          activeSaveCount: 0,
          deletedSaveCount: 0,
        }}
      />,
    );

    expect(screen.getAllByRole("img")).toHaveLength(3);
    expect(screen.getAllByText("0 Save (0%)")).toHaveLength(3);
    expect(screen.queryByText(/NaN/)).not.toBeInTheDocument();
  });

  it("splits LevelAndSaveStatusChart into two stacked-to-side-by-side SVGs and enlarges QuestCompletionFunnelChart SVG text", () => {
    render(<GmAnalyticsCharts data={SAMPLE_ANALYTICS} />);

    const funnelSvg = screen.getByRole("img", {
      name: /Completion funnel chart for the 7 main quests MQ1 through MQ7/i,
    });
    expect(funnelSvg).toHaveAttribute("viewBox", "0 0 480 245");
    const funnelTexts = Array.from(funnelSvg.querySelectorAll("text"));
    expect(funnelTexts.length).toBeGreaterThan(0);
    for (const node of funnelTexts) {
      expect(node).toHaveAttribute("font-size", "14");
    }

    const levelStatusWrapper = screen.getByRole("img", {
      name: /Character level distribution and active vs deleted save counts/i,
    });
    expect(levelStatusWrapper.tagName).toBe("DIV");
    expect(levelStatusWrapper.className).toContain("grid-cols-1");
    expect(levelStatusWrapper.className).toContain("lg:grid-cols-[1.55fr_1fr]");

    const innerSvgs = levelStatusWrapper.querySelectorAll("svg");
    expect(innerSvgs).toHaveLength(2);
    expect(innerSvgs[0]).toHaveAttribute("aria-hidden", "true");
    expect(innerSvgs[0]).toHaveAttribute("viewBox", "0 0 430 220");
    expect(innerSvgs[1]).toHaveAttribute("aria-hidden", "true");
    expect(innerSvgs[1]).toHaveAttribute("viewBox", "0 0 260 180");
  });
});
