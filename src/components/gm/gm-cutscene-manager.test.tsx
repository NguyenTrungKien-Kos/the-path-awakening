import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GmCutsceneManager } from "@/components/gm/gm-cutscene-manager";
import type { CutsceneSlide } from "@/lib/game/cutscene-slides";

const routerRefreshMock = vi.fn();
const createSlideMock = vi.fn();
const updateSlideMock = vi.fn();
const deleteSlideMock = vi.fn();
const moveSlideMock = vi.fn();
const resetSlidesMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: routerRefreshMock,
  }),
}));

vi.mock("@/app/actions/gm-cutscene-actions", () => ({
  createGmCutsceneSlideAction: (...args: unknown[]) => createSlideMock(...args),
  updateGmCutsceneSlideAction: (...args: unknown[]) => updateSlideMock(...args),
  deleteGmCutsceneSlideAction: (...args: unknown[]) => deleteSlideMock(...args),
  moveGmCutsceneSlideAction: (...args: unknown[]) => moveSlideMock(...args),
  resetGmCutsceneSlidesAction: (...args: unknown[]) => resetSlidesMock(...args),
}));

const SAMPLE_SLIDES: CutsceneSlide[] = [
  {
    id: "slide-1",
    stepNumber: 1,
    artworkKey: "pantheon-dawn",
    externalImagePath: "",
    useExternalImage: false,
    title: "Era of the Twelve Gods",
    narration: "Twelve supreme gods watched over the realm.",
    caption: "",
  },
  {
    id: "slide-2",
    stepNumber: 2,
    artworkKey: "betrayal-war",
    externalImagePath: "",
    useExternalImage: false,
    title: "The Six-vs-Six Betrayal",
    narration: "Six fallen deities shattered the celestial order.",
    caption: "",
  },
];

describe("GmCutsceneManager", () => {
  beforeEach(() => {
    routerRefreshMock.mockReset();
    createSlideMock.mockReset();
    updateSlideMock.mockReset();
    deleteSlideMock.mockReset();
    moveSlideMock.mockReset();
    resetSlidesMock.mockReset();
  });

  it("renders slides, lets GM upload an image from device, and creates a new slide", async () => {
    const user = userEvent.setup();
    const fakeDataUrl =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

    const OriginalFileReader = globalThis.FileReader;
    class MockFileReader {
      result: string | ArrayBuffer | null = null;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      readAsDataURL() {
        this.result = fakeDataUrl;
        this.onload?.();
      }
    }
    vi.stubGlobal("FileReader", MockFileReader);

    createSlideMock.mockResolvedValueOnce({
      ok: true,
      slideId: "slide-3",
      message: 'Added Slide #3: "New Prologue".',
    });

    try {
      render(<GmCutsceneManager slides={SAMPLE_SLIDES} />);

      expect(
        screen.getByText("Era of the Twelve Gods", {
          selector: "[data-slot='card-title']",
        }),
      ).toBeInTheDocument();
      expect(
        screen.getByText("The Six-vs-Six Betrayal", {
          selector: "[data-slot='card-title']",
        }),
      ).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /Add Slide/i }));

      await user.type(screen.getByLabelText(/Slide Title/i), "New Prologue");
      await user.type(
        screen.getByLabelText(/Slide Narration Content/i),
        "A custom slide created by the Game Master.",
      );

      const fileInput = screen.getByLabelText(/Choose an image file/i);
      const file = new File(["png-bytes"], "custom-bg.png", {
        type: "image/png",
      });
      fireEvent.change(fileInput, { target: { files: [file] } });

      expect(screen.getByText("custom-bg.png")).toBeInTheDocument();

      await user.click(
        screen.getByRole("button", { name: /^Add Slide$/i }),
      );

      await waitFor(() => {
        expect(createSlideMock).toHaveBeenCalledWith({
          title: "New Prologue",
          narration: "A custom slide created by the Game Master.",
          useExternalImage: true,
          artworkKey: "pantheon-dawn",
          externalImagePath: fakeDataUrl,
        });
      });

      expect(screen.getByRole("status")).toHaveTextContent(
        'Added Slide #3: "New Prologue".',
      );
      expect(routerRefreshMock).toHaveBeenCalled();
    } finally {
      vi.stubGlobal("FileReader", OriginalFileReader);
    }
  });

  it("moves and deletes slides cleanly using the Tiny Swords confirm modal", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, "confirm");

    moveSlideMock.mockResolvedValueOnce({
      ok: true,
      slideId: "slide-2",
      message: 'Moved "The Six-vs-Six Betrayal" to Slide #1.',
    });
    deleteSlideMock.mockResolvedValueOnce({
      ok: true,
      slideId: "slide-1",
      message: 'Deleted slide "Era of the Twelve Gods".',
    });

    render(<GmCutsceneManager slides={SAMPLE_SLIDES} />);

    await user.click(screen.getByRole("button", { name: "Move Slide #2 up" }));
    expect(moveSlideMock).toHaveBeenCalledWith({
      id: "slide-2",
      direction: "up",
    });

    const deleteButtons = screen.getAllByRole("button", { name: /^Delete$/i });
    await user.click(deleteButtons[0]!);

    expect(confirmSpy).not.toHaveBeenCalled();
    expect(
      screen.getByRole("heading", { name: /Delete Cutscene Slide/i }),
    ).toBeInTheDocument();

    const dialogPanel = document.querySelector(
      "[data-slot='dialog-content'] [data-slot='game-panel']",
    );
    expect(dialogPanel).toHaveAttribute("data-variant", "banner");

    await user.click(screen.getByRole("button", { name: /^Delete Slide$/i }));
    await waitFor(() => {
      expect(deleteSlideMock).toHaveBeenCalledWith({ id: "slide-1" });
    });

    confirmSpy.mockRestore();
  });

  it("opens Tiny Swords confirm modal for Restore Defaults", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, "confirm");
    resetSlidesMock.mockResolvedValueOnce({
      ok: true,
      message: "Restored 6 default slides.",
    });

    render(<GmCutsceneManager slides={SAMPLE_SLIDES} />);

    await user.click(
      screen.getByRole("button", { name: /^Restore Defaults$/i }),
    );
    expect(confirmSpy).not.toHaveBeenCalled();

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent(/Restore Default Slides/i);

    await user.click(screen.getByRole("button", { name: /^Cancel$/i }));
    expect(resetSlidesMock).not.toHaveBeenCalled();

    await user.click(
      screen.getByRole("button", { name: /^Restore Defaults$/i }),
    );
    const confirmButtons = screen.getAllByRole("button", {
      name: /^Restore Defaults$/i,
    });
    await user.click(confirmButtons[confirmButtons.length - 1]!);

    await waitFor(() => {
      expect(resetSlidesMock).toHaveBeenCalledTimes(1);
    });

    confirmSpy.mockRestore();
  });

  it("opens the file picker synchronously when clicking Upload even from Built-in Pixel Art mode", async () => {
    const user = userEvent.setup();
    render(<GmCutsceneManager slides={SAMPLE_SLIDES} />);

    // Slide #1 uses Built-in Pixel Art initially (useExternalImage: false)
    const editButtons = screen.getAllByRole("button", { name: /^Edit$/i });
    await user.click(editButtons[0]!);

    const dialogPanel = document.querySelector(
      "[data-slot='dialog-content'] [data-slot='game-panel']",
    );
    expect(dialogPanel).toHaveAttribute("data-variant", "banner");

    const fileInput = document.getElementById(
      "gm-slide-image-file",
    ) as HTMLInputElement | null;
    expect(fileInput).not.toBeNull();
    const clickSpy = vi.spyOn(fileInput!, "click").mockImplementation(() => {});

    const uploadButton = screen.getByRole("button", { name: /^Upload$/i });
    await user.click(uploadButton);

    expect(clickSpy).toHaveBeenCalledTimes(1);

    // Clicking Choose Image inside the dropzone also triggers the file picker once
    const chooseImageButton = screen.getByRole("button", {
      name: /^Choose Image$/i,
    });
    await user.click(chooseImageButton);

    expect(clickSpy).toHaveBeenCalledTimes(2);
    clickSpy.mockRestore();
  });

  it("shows touch-friendly upload copy on touch devices and enlarges Up/Down/Edit/Delete touch targets", async () => {
    const user = userEvent.setup();
    const originalMatchMedia = window.matchMedia;
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: vi.fn((query: string) => ({
        matches: query === "(pointer: coarse)",
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: () => true,
      })),
    });

    try {
      render(<GmCutsceneManager slides={SAMPLE_SLIDES} />);

      const upBtn = screen.getByRole("button", { name: "Move Slide #1 up" });
      const downBtn = screen.getByRole("button", {
        name: "Move Slide #1 down",
      });
      const editButtons = screen.getAllByRole("button", { name: /^Edit$/i });
      const deleteButtons = screen.getAllByRole("button", {
        name: /^Delete$/i,
      });

      expect(upBtn.className).toContain("max-md:min-h-9");
      expect(downBtn.className).toContain("max-md:min-h-9");
      expect(editButtons[0]?.className).toContain("max-md:min-h-9");
      expect(deleteButtons[0]?.className).toContain("max-md:min-h-9");

      await user.click(screen.getByRole("button", { name: /Add Slide/i }));
      expect(
        screen.getByText("Tap to browse or upload an image"),
      ).toBeInTheDocument();
      expect(
        screen.queryByText(/Drag & drop an image here/i),
      ).not.toBeInTheDocument();
    } finally {
      Object.defineProperty(window, "matchMedia", {
        configurable: true,
        writable: true,
        value: originalMatchMedia,
      });
    }
  });
});
