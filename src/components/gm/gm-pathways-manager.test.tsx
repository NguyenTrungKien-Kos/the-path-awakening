import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GmPathwaysManager } from "@/components/gm/gm-pathways-manager";
import { GmThemeProvider } from "@/components/gm/gm-theme";
import { getDefaultPathwayProfilesList } from "@/lib/game/pathway-catalog";

const refreshMock = vi.fn();
const updateProfileActionMock = vi.fn();
const updateSkillActionMock = vi.fn();
const resetPathwaysActionMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: refreshMock,
  }),
}));

vi.mock("@/app/actions/gm-pathway-actions", () => ({
  updateGmPathwayProfileAction: (...args: unknown[]) =>
    updateProfileActionMock(...args),
  updateGmPathwaySkillAction: (...args: unknown[]) =>
    updateSkillActionMock(...args),
  resetGmPathwaysAction: (...args: unknown[]) =>
    resetPathwaysActionMock(...args),
}));

describe("GmPathwaysManager", () => {
  beforeEach(() => {
    refreshMock.mockReset();
    updateProfileActionMock.mockReset();
    updateSkillActionMock.mockReset();
    resetPathwaysActionMock.mockReset();
  });

  it("displays all 3 pathways and 9 skills, lets GM edit a skill, and shows feedback banner", async () => {
    updateSkillActionMock.mockResolvedValueOnce({
      ok: true,
      message: 'Updated Skill 2: "Super Fireball".',
    });

    render(
      <GmThemeProvider serverTheme="dark">
        <GmPathwaysManager profiles={getDefaultPathwayProfilesList()} />
      </GmThemeProvider>,
    );

    expect(screen.getByText(/3 Pathways · 9 Skills/i)).toBeInTheDocument();
    expect(screen.getByText("Crimson Energy Slash")).toBeInTheDocument();
    expect(screen.getByText("First Flame")).toBeInTheDocument();
    expect(screen.getByText("Inferno Shroud")).toBeInTheDocument();
    expect(screen.getByText("Azure Energy Slash")).toBeInTheDocument();
    expect(screen.getByText("High Flow")).toBeInTheDocument();
    expect(screen.getByText("Tide Step")).toBeInTheDocument();
    expect(screen.getByText("Verdant Energy Slash")).toBeInTheDocument();
    expect(screen.getByText("Seed Grow")).toBeInTheDocument();
    expect(screen.getByText("Thorn Tempest")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", {
        name: /Edit Flamus Skill 2 First Flame/i,
      }),
    );

    const nameInput = screen.getByLabelText("Skill Name");
    const castInput = screen.getByLabelText("Cast Time (s)");
    const damageInput = screen.getByLabelText("Damage (x ATK)");

    fireEvent.change(nameInput, { target: { value: "Super Fireball" } });
    fireEvent.change(castInput, { target: { value: "0.35" } });
    fireEvent.change(damageInput, { target: { value: "2.8" } });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save Skill" }));
    });

    expect(updateSkillActionMock).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "default-flamus-2",
        name: "Super Fireball",
        castTimeSeconds: 0.35,
        damageMultiplier: 2.8,
      }),
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      'Updated Skill 2: "Super Fireball".',
    );
    expect(refreshMock).toHaveBeenCalled();
  });

  it("opens restore defaults confirm dialog and invokes resetGmPathwaysAction", async () => {
    resetPathwaysActionMock.mockResolvedValueOnce({
      ok: true,
      message: "Restored all 3 Pathways and 9 skills to default balance.",
    });

    render(
      <GmThemeProvider serverTheme="light">
        <GmPathwaysManager profiles={getDefaultPathwayProfilesList()} />
      </GmThemeProvider>,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Restore Defaults" }),
    );
    const confirmButtons = screen.getAllByRole("button", {
      name: "Restore Defaults",
    });
    const dialogConfirm = confirmButtons[confirmButtons.length - 1]!;

    await act(async () => {
      fireEvent.click(dialogConfirm);
    });

    expect(resetPathwaysActionMock).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Restored all 3 Pathways and 9 skills to default balance.",
    );
  });

  it("renders read-only fallback with migration alert and disabled controls when dbReady is false", () => {
    render(
      <GmThemeProvider serverTheme="light">
        <GmPathwaysManager
          profiles={getDefaultPathwayProfilesList()}
          dbReady={false}
        />
      </GmThemeProvider>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      /npx prisma migrate deploy/i,
    );
    expect(screen.getByText("Crimson Energy Slash")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Restore Defaults" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", {
        name: /Edit Flamus Skill 1 Crimson Energy Slash/i,
      }),
    ).toBeDisabled();
  });

  it("hides duplicate pathway enum tags behind ribbons, aligns Restore Defaults right, and keeps modal close button top-right", () => {
    render(
      <GmThemeProvider serverTheme="light">
        <GmPathwaysManager profiles={getDefaultPathwayProfilesList()} />
      </GmThemeProvider>,
    );

    expect(screen.queryByText("FLAMUS")).not.toBeInTheDocument();
    expect(screen.queryByText("AQUAMUS")).not.toBeInTheDocument();
    expect(screen.queryByText("BLOOMUS")).not.toBeInTheDocument();

    const restoreBtn = screen.getByRole("button", { name: "Restore Defaults" });
    expect(restoreBtn).toHaveClass("ml-auto");

    fireEvent.click(
      screen.getByRole("button", {
        name: /Edit Flamus Skill 1 Crimson Energy Slash/i,
      }),
    );

    const closeBtn = screen.getByRole("button", { name: "Close dialog" });
    expect(closeBtn).toHaveClass("shrink-0");
    const headerRow = closeBtn.parentElement;
    expect(headerRow).not.toHaveClass("flex-wrap");
    expect(headerRow).toHaveClass("flex", "items-start", "justify-between");

    const titleText = screen.getByText(/Edit Skill 1 \[K\] — Crimson Energy Slash/i);
    expect(titleText).toHaveClass("truncate");
  });
});
