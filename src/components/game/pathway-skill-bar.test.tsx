import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PathwaySkillBar } from "@/components/game/pathway-skill-bar";

describe("PathwaySkillBar", () => {
  it("renders nothing when pathway is NONE or bar is hidden", () => {
    const { container, rerender } = render(
      <PathwaySkillBar
        pathway="NONE"
        mana={60}
        skillCooldowns={[0, 0, 0]}
        skillMaxCooldowns={[1, 2, 10]}
        activeBuffs={{
          whirlpool: 0,
          regen: 0,
          flameCloak: 0,
          waterGlide: 0,
          thornBarrage: 0,
        }}
      />,
    );
    expect(container.firstChild).toBeNull();

    rerender(
      <PathwaySkillBar
        pathway="FLAMUS"
        mana={60}
        skillCooldowns={[0, 0, 0]}
        skillMaxCooldowns={[1, 2, 10]}
        activeBuffs={{
          whirlpool: 0,
          regen: 0,
          flameCloak: 0,
          waterGlide: 0,
          thornBarrage: 0,
        }}
        visible={false}
      />,
    );
    expect(container.firstChild).toBeNull();
  });

  it("displays Tiny Swords wood-table dock and pathway-colored K, U, I square buttons (red/green/blue) with cooldown overlays and buff timers", () => {
    const emptyBuffs = {
      whirlpool: 0,
      regen: 0,
      flameCloak: 0,
      waterGlide: 0,
      thornBarrage: 0,
    };

    const { rerender } = render(
      <PathwaySkillBar
        pathway="FLAMUS"
        mana={40}
        skillCooldowns={[0, 1.8, 0]}
        skillMaxCooldowns={[1, 2.6, 11]}
        activeBuffs={{
          ...emptyBuffs,
          flameCloak: 5.4,
        }}
      />,
    );

    const region = screen.getByRole("region", { name: "Pathway Skills Bar" });
    expect(region).toBeInTheDocument();

    const woodTablePanel = region.querySelector("[data-slot='game-panel']");
    expect(woodTablePanel).toHaveAttribute("data-variant", "wood-table");
    expect(woodTablePanel?.getAttribute("style")).toContain("wood-table.png");

    expect(screen.getByText("K")).toBeInTheDocument();
    expect(screen.getByText("U")).toBeInTheDocument();
    expect(screen.getByText("I")).toBeInTheDocument();
    expect(screen.getByText("1.8")).toBeInTheDocument();
    expect(screen.getByText(/Flame Cloak 5.4s/i)).toBeInTheDocument();

    // FLAMUS -> red square buttons (ready = regular, cooldown = pressed)
    const flamusSlot1 = screen.getByTestId("pathway-skill-slot-1");
    const flamusSlot2 = screen.getByTestId("pathway-skill-slot-2");
    expect(flamusSlot1).toHaveAttribute("data-color", "red");
    expect(flamusSlot1).toHaveAttribute("data-state", "regular");
    expect(flamusSlot1.style.backgroundImage).toContain("small-red-square-regular.png");
    expect(flamusSlot2).toHaveAttribute("data-color", "red");
    expect(flamusSlot2).toHaveAttribute("data-state", "pressed");
    expect(flamusSlot2.style.backgroundImage).toContain("small-red-square-pressed.png");

    // BLOOMUS -> green square buttons
    rerender(
      <PathwaySkillBar
        pathway="BLOOMUS"
        mana={60}
        skillCooldowns={[0, 0, 2.5]}
        skillMaxCooldowns={[1, 2, 10]}
        activeBuffs={emptyBuffs}
      />,
    );
    const bloomusSlot1 = screen.getByTestId("pathway-skill-slot-1");
    const bloomusSlot3 = screen.getByTestId("pathway-skill-slot-3");
    expect(bloomusSlot1).toHaveAttribute("data-color", "green");
    expect(bloomusSlot1.style.backgroundImage).toContain("small-green-square-regular.png");
    expect(bloomusSlot3).toHaveAttribute("data-color", "green");
    expect(bloomusSlot3.style.backgroundImage).toContain("small-green-square-pressed.png");

    // AQUAMUS -> blue square buttons
    rerender(
      <PathwaySkillBar
        pathway="AQUAMUS"
        mana={60}
        skillCooldowns={[0, 0, 0]}
        skillMaxCooldowns={[1, 2, 10]}
        activeBuffs={emptyBuffs}
      />,
    );
    const aquamusSlot1 = screen.getByTestId("pathway-skill-slot-1");
    expect(aquamusSlot1).toHaveAttribute("data-color", "blue");
    expect(aquamusSlot1.style.backgroundImage).toContain("small-blue-square-regular.png");
  });
});
