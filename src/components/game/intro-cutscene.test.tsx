import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IntroCutscene } from "@/components/game/intro-cutscene";
import { INTRO_CUTSCENE_SLIDES } from "@/lib/game/cutscene-slides";

const { mockPush, mockRefresh, mockCompleteIntro } = vi.hoisted(() => ({
  mockPush: vi.fn(),
  mockRefresh: vi.fn(),
  mockCompleteIntro: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    refresh: mockRefresh,
  }),
}));

vi.mock("@/app/actions/save-actions", () => ({
  completeIntroCutsceneAction: mockCompleteIntro,
}));

describe("IntroCutscene", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function completeCurrentSlideTypewriter() {
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
  }

  it("changes scene background per slide, keeps CONTINUE disabled until typewriter finishes, and advances across slides", () => {
    const { container } = render(<IntroCutscene saveSlotId="save-1" slotNumber={1} />);

    expect(
      screen.getByRole("heading", { name: INTRO_CUTSCENE_SLIDES[0]!.title }),
    ).toBeInTheDocument();
    expect(container.querySelector("[data-artwork-key]")).toHaveAttribute(
      "data-artwork-key",
      INTRO_CUTSCENE_SLIDES[0]!.artworkKey,
    );

    const continueButton = screen.getByRole("button", { name: /CONTINUE/i });
    expect(continueButton).toBeDisabled();
    expect(continueButton).toHaveAttribute("data-slot", "game-button");
    expect(
      continueButton.closest("[data-slot='game-panel']"),
    ).toHaveAttribute("data-variant", "regular-paper");

    // Advance partway through the first slide -> still typing (no tiny hint line)
    act(() => {
      vi.advanceTimersByTime(120);
    });
    expect(continueButton).toBeDisabled();
    expect(
      screen.queryByText(/Click text or press Space to reveal/i),
    ).not.toBeInTheDocument();

    // Finish typewriter on slide 1 (no tiny caption line)
    completeCurrentSlideTypewriter();
    expect(continueButton).toBeEnabled();
    expect(
      screen.queryByText(new RegExp(INTRO_CUTSCENE_SLIDES[0]!.caption, "i")),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Press Space or click Continue/i),
    ).not.toBeInTheDocument();

    // Click CONTINUE >> -> advance to slide 2 and switch background
    fireEvent.click(continueButton);
    expect(
      screen.getByRole("heading", { name: INTRO_CUTSCENE_SLIDES[1]!.title }),
    ).toBeInTheDocument();
    expect(container.querySelector("[data-artwork-key]")).toHaveAttribute(
      "data-artwork-key",
      INTRO_CUTSCENE_SLIDES[1]!.artworkKey,
    );
    expect(screen.getByRole("button", { name: /CONTINUE/i })).toBeDisabled();
  });

  it("supports pressing Space to finish typing and advance, and silver SKIP arrow to jump straight to Character Naming", () => {
    render(<IntroCutscene saveSlotId="save-1" slotNumber={1} />);

    // Pressing Space while slide 1 is typing reveals full narration immediately
    fireEvent.keyDown(window, { key: " ", code: "Space" });
    expect(screen.getByRole("button", { name: /CONTINUE/i })).toBeEnabled();

    // Pressing Space again advances to slide 2
    fireEvent.keyDown(window, { key: " ", code: "Space" });
    expect(
      screen.getByRole("heading", { name: INTRO_CUTSCENE_SLIDES[1]!.title }),
    ).toBeInTheDocument();

    // Clicking the top-right silver arrow SKIP button skips straight to Character Naming
    const skipButton = screen.getByRole("button", { name: "Skip cutscene" });
    fireEvent.click(skipButton);

    expect(screen.getByLabelText(/Character Name/i)).toBeInTheDocument();
  });

  it("completes all 6 slides before revealing Character Naming, validates name with Zod 4, and submits", async () => {
    mockCompleteIntro.mockResolvedValueOnce({ ok: true });

    render(<IntroCutscene saveSlotId="save-1" slotNumber={2} />);

    // Advance through slides 1..5
    for (let i = 0; i < INTRO_CUTSCENE_SLIDES.length - 1; i += 1) {
      completeCurrentSlideTypewriter();
      fireEvent.click(screen.getByRole("button", { name: /CONTINUE/i }));
    }

    // Slide 6 still typing -> input not revealed yet
    expect(
      screen.getByRole("heading", { name: INTRO_CUTSCENE_SLIDES[5]!.title }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText(/Character Name/i)).not.toBeInTheDocument();

    // Finish slide 6 and click CONTINUE >> to reveal Character Naming
    completeCurrentSlideTypewriter();
    fireEvent.click(screen.getByRole("button", { name: /CONTINUE/i }));

    const nameInput = screen.getByLabelText(/Character Name/i);
    expect(nameInput).toBeInTheDocument();
    expect(nameInput.closest("[data-slot='game-panel']")).toHaveAttribute(
      "data-variant",
      "banner",
    );
    expect(
      screen.queryByRole("button", { name: /Replay Cutscene/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(
        "Choose your adventurer name. This name is permanent and cannot be changed later",
      ),
    ).toBeInTheDocument();

    // Too short -> client Zod validation error
    fireEvent.change(nameInput, { target: { value: "A" } });
    fireEvent.click(
      screen.getByRole("button", { name: /Confirm & Enter Game/i }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Character name must be at least 2 characters.",
    );
    expect(mockCompleteIntro).not.toHaveBeenCalled();

    // Valid name -> calls Server Action and redirects to /play/save-1
    fireEvent.change(nameInput, { target: { value: "Kaelen" } });
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: /Confirm & Enter Game/i }),
      );
    });

    expect(mockCompleteIntro).toHaveBeenCalledWith({
      saveSlotId: "save-1",
      characterName: "Kaelen",
    });
    expect(mockPush).toHaveBeenCalledWith("/play/save-1");
    expect(mockRefresh).toHaveBeenCalled();
  });

  it("renders custom slides configured by the Game Master including uploaded image data URLs", () => {
    const customImage =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

    render(
      <IntroCutscene
        saveSlotId="save-1"
        slotNumber={1}
        typingIntervalMs={0}
        slides={[
          {
            id: "custom-1",
            stepNumber: 1,
            artworkKey: "pantheon-dawn",
            externalImagePath: customImage,
            useExternalImage: true,
            title: "GM Custom Opening",
            narration: "Custom narration set from the GM Console.",
            caption: "",
          },
        ]}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "GM Custom Opening" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Custom narration set from the GM Console."),
    ).toBeInTheDocument();
    const img = screen.getByRole("img", { name: "GM Custom Opening" });
    expect(img).toHaveAttribute("src", customImage);
  });

  it("applies compact mobile landscape styling to CutscenePlayer and vertical scroll to Character Naming", () => {
    render(<IntroCutscene saveSlotId="save-1" slotNumber={1} typingIntervalMs={0} />);

    const skipButton = screen.getByRole("button", { name: "Skip cutscene" });
    const skipSvg = skipButton.querySelector("svg");
    expect(skipSvg?.getAttribute("class")).toContain(
      "[@media(max-height:500px)]:h-9",
    );
    expect(skipSvg?.getAttribute("class")).toContain(
      "[@media(max-height:500px)]:w-24",
    );

    const continueButton = screen.getByRole("button", { name: /CONTINUE/i });
    const paperPanel = continueButton.closest("[data-slot='game-panel']");
    expect(paperPanel?.querySelector(".min-h-32")?.className).toContain(
      "[@media(max-height:500px)]:min-h-20",
    );

    fireEvent.click(skipButton);

    const scrollContainer = screen.getByTestId("intro-naming-scroll-container");
    expect(scrollContainer.className).toContain("overflow-y-auto");
    expect(scrollContainer.className).toContain("items-start");
    expect(scrollContainer.className).toContain("sm:items-center");
    expect(scrollContainer.className).toContain(
      "[@media(max-height:500px)]:items-start",
    );
    expect(
      screen.getByRole("button", { name: /Confirm & Enter Game/i }),
    ).toBeInTheDocument();
  });
});
