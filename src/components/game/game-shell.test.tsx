import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { GameCanvasProps } from "@/components/game/game-canvas";
import { GameShell } from "@/components/game/game-shell";

let latestCanvasProps: GameCanvasProps | null = null;

vi.mock("next/dynamic", () => ({
  default: () => {
    return function MockDynamicCanvas(props: GameCanvasProps) {
      latestCanvasProps = props;
      return <div data-testid="mock-game-canvas" />;
    };
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

describe("GameShell Boss Bar & Controls Overlay", () => {
  it("renders BigBar + Ribbon_Red Boss HP bar, [E] interaction prompt, and keyboard shortcut bar", () => {
    render(
      <GameShell
        initialSave={{
          id: "save-1",
          slotNumber: 1,
          characterName: "Kael",
          title: null,
          pathway: "FLAMUS",
          level: 10,
          exp: 0,
          hp: 150,
          maxHp: 150,
          mana: 90,
          maxMana: 90,
          baseAtk: 20,
          baseDef: 10,
          coin: 50,
          currentMap: "south_late_night",
          posX: 160,
          posY: 160,
          isWorldPurified: false,
        }}
        initialInventory={[]}
        initialQuests={[]}
        shopItems={[]}
        monsters={[]}
        dialogues={[]}
      />,
    );

    expect(screen.getByText(/WASD \/ Arrows/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Save Checkpoint/i })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Active Boss Health" })).not.toBeInTheDocument();

    act(() => {
      latestCanvasProps?.onHudUpdate?.({
        characterName: "Kael",
        pathway: "FLAMUS",
        level: 10,
        exp: 0,
        hp: 150,
        maxHp: 150,
        mana: 90,
        maxMana: 90,
        coin: 50,
        currentMapId: "south_late_night",
        posX: 160,
        posY: 160,
        activeBoss: {
          slug: "the-big-wrecker",
          name: "The Big Wrecker",
          level: 10,
          hp: 320,
          maxHp: 500,
        },
      });
      latestCanvasProps?.onNearbyTargetChange?.({
        kind: "npc",
        npcCode: "elder",
        displayName: "Village Elder",
        distancePx: 12,
      });
    });

    const bossRegion = screen.getByRole("region", { name: "Active Boss Health" });
    expect(bossRegion).toHaveTextContent("The Big Wrecker (Lv.10)");
    expect(bossRegion).toHaveTextContent("320/500");

    const bossBar = screen.getByRole("progressbar", { name: "The Big Wrecker HP Bar" });
    expect(bossBar.closest("[data-slot='game-stat-bar']")).toHaveAttribute("data-size", "big");
    expect(bossBar.closest("[data-slot='game-stat-bar']")).toHaveAttribute("data-color", "red");

    expect(
      screen.getByRole("button", { name: "[E] Talk to Village Elder" }),
    ).toHaveAttribute("data-slot", "game-button");
  });
});
