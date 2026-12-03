import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IntroCutscene } from "@/components/game/intro-cutscene";
import { INTRO_CUTSCENE_SLIDES } from "@/lib/game/cutscene-slides";

const pushMock = vi.fn();
const refreshMock = vi.fn();
const completeIntroCutsceneActionMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
    refresh: refreshMock,
  }),
}));

vi.mock("@/app/actions/save-actions", () => ({
  completeIntroCutsceneAction: (...args: unknown[]) =>
    completeIntroCutsceneActionMock(...args),
}));

describe("IntroCutscene", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    pushMock.mockReset();
    refreshMock.mockReset();
    completeIntroCutsceneActionMock.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("keeps Next disabled until typewriter narration completes, then advances across slides", () => {
    render(
      <IntroCutscene
        saveSlotId="save-1"
        slotNumber={1}
        typingIntervalMs={10}
      />,
    );

    expect(
      screen.getByRole("heading", { name: INTRO_CUTSCENE_SLIDES[0]!.title }),
    ).toBeInTheDocument();

    const nextButton = screen.getByRole("button", { name: "Next" });
    expect(nextButton).toBeDisabled();

    // Advance partially — Next must remain disabled
    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(nextButton).toBeDisabled();

    // Advance past full Slide 1 narration length
    act(() => {
      vi.advanceTimersByTime(INTRO_CUTSCENE_SLIDES[0]!.narration.length * 10 + 50);
    });
    expect(nextButton).toBeEnabled();

    fireEvent.click(nextButton);

    expect(
      screen.getByRole("heading", { name: INTRO_CUTSCENE_SLIDES[1]!.title }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });

  it("displays fixed character naming on slide 6, validates with Zod 4, and submits", async () => {
    completeIntroCutsceneActionMock.mockResolvedValueOnce({
      ok: true,
      saveSlotId: "save-1",
      characterName: "Kael",
    });

    render(
      <IntroCutscene
        saveSlotId="save-1"
        slotNumber={1}
        typingIntervalMs={5}
      />,
    );

    // Walk through slides 1 -> 5
    for (let i = 0; i < INTRO_CUTSCENE_SLIDES.length - 1; i += 1) {
      act(() => {
        vi.advanceTimersByTime(
          INTRO_CUTSCENE_SLIDES[i]!.narration.length * 5 + 50,
        );
      });
      fireEvent.click(screen.getByRole("button", { name: "Next" }));
    }

    // Slide 6 still typing -> input not revealed yet
    expect(
      screen.getByRole("heading", { name: INTRO_CUTSCENE_SLIDES[5]!.title }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText(/Tên nhân vật/i)).not.toBeInTheDocument();

    // Finish Slide 6 typing
    act(() => {
      vi.advanceTimersByTime(
        INTRO_CUTSCENE_SLIDES[5]!.narration.length * 5 + 50,
      );
    });

    const nameInput = screen.getByLabelText(/Tên nhân vật/i);
    expect(nameInput).toBeInTheDocument();

    // Submit too-short name -> inline validation error
    fireEvent.change(nameInput, { target: { value: "A" } });
    fireEvent.click(screen.getByRole("button", { name: /Xác nhận & Vào game/i }));
    expect(screen.getByRole("alert")).toHaveTextContent("ít nhất 2 ký tự");
    expect(completeIntroCutsceneActionMock).not.toHaveBeenCalled();

    // Submit valid name -> calls Server Action and enters game
    fireEvent.change(nameInput, { target: { value: "Kael" } });
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: /Xác nhận & Vào game/i }),
      );
    });

    expect(completeIntroCutsceneActionMock).toHaveBeenCalledWith({
      saveSlotId: "save-1",
      characterName: "Kael",
    });
    expect(pushMock).toHaveBeenCalledWith("/play/save-1");
    expect(refreshMock).toHaveBeenCalled();
  });
});
