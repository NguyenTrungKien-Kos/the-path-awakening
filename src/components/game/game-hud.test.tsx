import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { GameHud } from "@/components/game/game-hud";

describe("GameHud", () => {
  it("renders character name, title, HP/MN bars, Coin, and triggers left action buttons", () => {
    const onOpenQuest = vi.fn();
    const onOpenInventory = vi.fn();
    const onOpenMap = vi.fn();
    const onOpenBestiary = vi.fn();
    const onToggleMute = vi.fn();

    render(
      <GameHud
        characterName="Kael"
        title="Người Bảo Hộ Shivering Candle"
        pathway="FLAMUS"
        level={15}
        hp={75}
        maxHp={100}
        mana={40}
        maxMana={60}
        coin={125}
        currentMapId="shivering_candle"
        activeQuestCount={2}
        isMuted={false}
        onOpenQuest={onOpenQuest}
        onOpenInventory={onOpenInventory}
        onOpenMap={onOpenMap}
        onOpenBestiary={onOpenBestiary}
        onToggleMute={onToggleMute}
      />,
    );

    expect(screen.getByText("Kael")).toBeInTheDocument();
    expect(screen.getByText("Người Bảo Hộ Shivering Candle")).toBeInTheDocument();
    expect(screen.getByText("Lv.15")).toBeInTheDocument();
    expect(screen.getByText("Flamus")).toBeInTheDocument();
    expect(screen.getByText("75/100")).toBeInTheDocument();
    expect(screen.getByText("40/60")).toBeInTheDocument();
    expect(screen.getByLabelText("Số Coin: 125")).toBeInTheDocument();

    const hpBar = screen.getByRole("progressbar", { name: "Thanh máu HP" });
    expect(hpBar).toHaveAttribute("aria-valuenow", "75");
    expect(hpBar).toHaveAttribute("aria-valuemax", "100");

    const mnBar = screen.getByRole("progressbar", {
      name: "Thanh năng lượng Mana",
    });
    expect(mnBar).toHaveAttribute("aria-valuenow", "40");

    fireEvent.click(
      screen.getByRole("button", { name: /Mở bảng Nhiệm vụ/i }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Mở bảng Trang bị/i }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Mở Bản đồ thế giới/i }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Mở sổ tay quái vật Bestiary/i }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Tắt âm thanh game" }),
    );

    expect(onOpenQuest).toHaveBeenCalledTimes(1);
    expect(onOpenInventory).toHaveBeenCalledTimes(1);
    expect(onOpenMap).toHaveBeenCalledTimes(1);
    expect(onOpenBestiary).toHaveBeenCalledTimes(1);
    expect(onToggleMute).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole("link", { name: "Thoát về danh sách Save Slots" }),
    ).toHaveAttribute("href", "/saves");
  });

  it("updates mute aria-label when muted", () => {
    render(
      <GameHud
        characterName="Lyra"
        pathway="NONE"
        level={1}
        hp={100}
        maxHp={100}
        mana={60}
        maxMana={60}
        coin={0}
        currentMapId="shivering_candle"
        isMuted={true}
        onOpenQuest={vi.fn()}
        onOpenInventory={vi.fn()}
        onOpenMap={vi.fn()}
        onOpenBestiary={vi.fn()}
        onToggleMute={vi.fn()}
      />,
    );

    expect(screen.getByText("Chưa thức tỉnh")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Bật âm thanh game" }),
    ).toBeInTheDocument();
  });

  it("supports overlay HUD layout inside the full-screen 16:9 game stage", () => {
    render(
      <GameHud
        overlay={true}
        characterName="Kael"
        pathway="AQUAMUS"
        level={5}
        hp={120}
        maxHp={120}
        mana={80}
        maxMana={80}
        coin={50}
        currentMapId="east_late_night"
        isMuted={false}
        onOpenQuest={vi.fn()}
        onOpenInventory={vi.fn()}
        onOpenMap={vi.fn()}
        onOpenBestiary={vi.fn()}
        onToggleMute={vi.fn()}
      />,
    );

    const header = screen.getByRole("banner", {
      name: "Thanh trạng thái nhân vật và điều khiển HUD",
    });
    expect(header.className).toContain("pointer-events-none");
    expect(screen.getByText("Aquamus")).toBeInTheDocument();
  });
});
