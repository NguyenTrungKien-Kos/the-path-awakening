import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  GmAnalyticsCharts,
  type GmAnalyticsData,
} from "@/components/gm/gm-analytics-charts";

const SAMPLE_ANALYTICS: GmAnalyticsData = {
  pathwayDistribution: [
    { pathway: "FLAMUS", label: "Flamus", count: 5, color: "#ff8552" },
    { pathway: "AQUAMUS", label: "Aquamus", count: 3, color: "#4cc9f0" },
    { pathway: "BLOOMUS", label: "Bloomus", count: 2, color: "#4ade80" },
  ],
  unawakenedCount: 1,
  questFunnel: [
    { code: "MQ1", title: "Bé Mèo Của Luna", completedCount: 9 },
    { code: "MQ2", title: "Chất Nhầy Bí Ẩn & Thảo Dược", completedCount: 8 },
    { code: "MQ3", title: "Ngọn Đuốc Tím Nơi Đền Cổ", completedCount: 6 },
    { code: "MQ4", title: "Gia Cố Shivering Candle", completedCount: 5 },
    { code: "MQ5", title: "Diệt Kẻ Phá Hoại", completedCount: 4 },
    { code: "MQ6", title: "Thanh Tẩy & Hàn Kiếm Pathway", completedCount: 2 },
    { code: "MQ7", title: "Ngọn Lửa Vĩnh Hằng & Warlordz", completedCount: 1 },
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
        name: /Biểu đồ tỷ lệ phân bố 3 Pathway Flamus, Aquamus và Bloomus/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", {
        name: /Biểu đồ phễu hoàn thành 7 nhiệm vụ chính từ MQ1 đến MQ7/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", {
        name: /Biểu đồ phân bố cấp độ nhân vật và số lượng Save đang chơi so với Save đã xóa/i,
      }),
    ).toBeInTheDocument();

    expect(screen.getByText("5 Save (50%)")).toBeInTheDocument();
    expect(screen.getByText("3 Save (30%)")).toBeInTheDocument();
    expect(screen.getByText("2 Save (20%)")).toBeInTheDocument();
    expect(screen.getByText("Save đang chơi: 11")).toBeInTheDocument();
    expect(screen.getByText("Save đã xóa: 3")).toBeInTheDocument();
    expect(screen.getByText("MQ7")).toBeInTheDocument();
    expect(screen.getByText("Lv.20+")).toBeInTheDocument();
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
            { code: "MQ1", title: "Bé Mèo Của Luna", completedCount: 0 },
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
});
