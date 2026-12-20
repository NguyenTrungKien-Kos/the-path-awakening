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

  it("displays K, U, I skill slots with cooldown overlays and active buff timers", () => {
    render(
      <PathwaySkillBar
        pathway="FLAMUS"
        mana={40}
        skillCooldowns={[0, 1.8, 0]}
        skillMaxCooldowns={[1, 2.6, 11]}
        activeBuffs={{
          whirlpool: 0,
          regen: 0,
          flameCloak: 5.4,
          waterGlide: 0,
          thornBarrage: 0,
        }}
      />,
    );

    expect(screen.getByRole("region", { name: "Pathway Skills Bar" })).toBeInTheDocument();
    expect(screen.getByText("K")).toBeInTheDocument();
    expect(screen.getByText("U")).toBeInTheDocument();
    expect(screen.getByText("I")).toBeInTheDocument();
    expect(screen.getByText("1.8")).toBeInTheDocument();
    expect(screen.getByText(/Flame Cloak 5.4s/i)).toBeInTheDocument();
  });
});
