import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DynamicCharacterPreview } from "@/components/title/dynamic-character-preview";

describe("DynamicCharacterPreview", () => {
  it("renders a hollow silhouette for an uncreated save slot", () => {
    render(<DynamicCharacterPreview isEmpty />);

    const portrait = screen.getByRole("img", { name: /Empty save slot/i });
    expect(portrait).toHaveAttribute("data-empty", "true");
    expect(portrait).toHaveAttribute("data-armor", "none");
    expect(
      screen.queryByTestId("character-armor-layer"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("character-unarmored-layer"),
    ).not.toBeInTheDocument();
  });

  it("renders unarmored appearance when no armor is equipped", () => {
    render(
      <DynamicCharacterPreview
        isEmpty={false}
        characterName="Kael"
        equippedArmorSlug={null}
        equippedWeaponSlug="rusty-sword"
      />,
    );

    const portrait = screen.getByRole("img", {
      name: /Kael: Unarmored, Rusty Sword/i,
    });
    expect(portrait).toHaveAttribute("data-empty", "false");
    expect(portrait).toHaveAttribute("data-armor", "none");
    expect(portrait).toHaveAttribute("data-weapon", "rusty-sword");
    expect(
      screen.queryByTestId("character-unarmored-layer"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("character-armor-layer"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("character-weapon-layer"),
    ).not.toBeInTheDocument();
  });

  it("renders equipped armor and pathway attributes without corner swatch squares", () => {
    render(
      <DynamicCharacterPreview
        isEmpty={false}
        characterName="Kael"
        pathway="FLAMUS"
        equippedArmorSlug="guardian-plate"
        equippedWeaponSlug="pathway-blade"
      />,
    );

    const portrait = screen.getByRole("img", {
      name: /Kael: Guardian Plate, Pathway Blade/i,
    });
    expect(portrait).toHaveAttribute("data-armor", "guardian-plate");
    expect(portrait).toHaveAttribute("data-weapon", "pathway-blade");
    expect(portrait).toHaveAttribute("data-pathway", "FLAMUS");
    expect(
      screen.queryByTestId("character-armor-layer"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("character-unarmored-layer"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("character-weapon-layer"),
    ).not.toBeInTheDocument();
  });
});
