import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createGmCutsceneSlideAction,
  deleteGmCutsceneSlideAction,
  moveGmCutsceneSlideAction,
  resetGmCutsceneSlidesAction,
  updateGmCutsceneSlideAction,
} from "@/app/actions/gm-cutscene-actions";
import { ForbiddenError } from "@/lib/dal";
import { isValidCutsceneImageSource } from "@/lib/validations/gm";

const requireGameMasterMock = vi.fn();
const revalidatePathMock = vi.fn();
const transactionMock = vi.fn();
const findUniqueMock = vi.fn();
const updateMock = vi.fn();

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}));

vi.mock("@/lib/dal", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/dal")>();
  return {
    ...actual,
    requireGameMaster: (...args: unknown[]) => requireGameMasterMock(...args),
  };
});

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: (...args: unknown[]) => transactionMock(...args),
    cutsceneSlide: {
      findUnique: (...args: unknown[]) => findUniqueMock(...args),
      update: (...args: unknown[]) => updateMock(...args),
    },
  },
}));

const VALID_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

describe("GM cutscene slide Server Actions & validation", () => {
  beforeEach(() => {
    requireGameMasterMock.mockReset();
    revalidatePathMock.mockReset();
    transactionMock.mockReset();
    findUniqueMock.mockReset();
    updateMock.mockReset();

    requireGameMasterMock.mockResolvedValue({
      id: "gm-1",
      role: "GAME_MASTER",
    });
  });

  it("blocks non-GM users via requireGameMaster()", async () => {
    requireGameMasterMock.mockRejectedValue(
      new ForbiddenError("Game Master access required"),
    );

    await expect(
      createGmCutsceneSlideAction({
        title: "New Slide",
        narration: "A new chapter begins in Shivering Candle.",
        useExternalImage: false,
        artworkKey: "pantheon-dawn",
        externalImagePath: "",
      }),
    ).rejects.toThrow(ForbiddenError);

    await expect(
      deleteGmCutsceneSlideAction({ id: "slide-1" }),
    ).rejects.toThrow(ForbiddenError);

    await expect(
      moveGmCutsceneSlideAction({ id: "slide-1", direction: "up" }),
    ).rejects.toThrow(ForbiddenError);

    await expect(resetGmCutsceneSlidesAction()).rejects.toThrow(
      ForbiddenError,
    );
  });

  it("validates uploaded image data URLs and blocks unsafe image sources", () => {
    expect(isValidCutsceneImageSource(VALID_PNG_DATA_URL)).toBe(true);
    expect(
      isValidCutsceneImageSource("/assets/cutscenes/slide-1-pantheon.png"),
    ).toBe(true);

    expect(
      isValidCutsceneImageSource("data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="),
    ).toBe(false);
    expect(isValidCutsceneImageSource("javascript:alert(1)")).toBe(false);
    expect(isValidCutsceneImageSource("/assets/../secret.png")).toBe(false);
    expect(isValidCutsceneImageSource("")).toBe(false);
  });

  it("rejects creating an uploaded-image slide without a valid image file", async () => {
    const res = await createGmCutsceneSlideAction({
      title: "Custom Image Slide",
      narration: "Trying to save without uploading an image.",
      useExternalImage: true,
      artworkKey: "pantheon-dawn",
      externalImagePath: "",
    });

    expect(res.ok).toBe(false);
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("creates a slide with an uploaded PNG image and revalidates GM & play routes", async () => {
    const txFindFirst = vi.fn().mockResolvedValue({ stepOrder: 6 });
    const txCreate = vi.fn().mockResolvedValue({
      id: "slide-7",
      title: "Shadow Gate",
      stepOrder: 7,
    });

    transactionMock.mockImplementationOnce(
      async (cb: (tx: unknown) => Promise<unknown>) =>
        cb({
          cutsceneSlide: {
            findFirst: txFindFirst,
            create: txCreate,
          },
        }),
    );

    const res = await createGmCutsceneSlideAction({
      title: "Shadow Gate",
      narration: "A dark portal opens beyond the village.",
      useExternalImage: true,
      artworkKey: "pantheon-dawn",
      externalImagePath: VALID_PNG_DATA_URL,
    });

    expect(res).toEqual({
      ok: true,
      slideId: "slide-7",
      message: 'Added Slide #7: "Shadow Gate".',
    });
    expect(txCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          stepOrder: 7,
          useExternalImage: true,
          externalImagePath: VALID_PNG_DATA_URL,
        }),
      }),
    );
    expect(revalidatePathMock).toHaveBeenCalledWith("/gm/cutscene");
    expect(revalidatePathMock).toHaveBeenCalledWith("/play", "layout");
  });

  it("updates an existing slide and switches between built-in SVG and uploaded image", async () => {
    findUniqueMock.mockResolvedValueOnce({ id: "slide-2" });
    updateMock.mockResolvedValueOnce({
      id: "slide-2",
      title: "Updated Betrayal",
      stepOrder: 2,
    });

    const res = await updateGmCutsceneSlideAction({
      id: "slide-2",
      title: "Updated Betrayal",
      narration: "Updated lore narration text.",
      useExternalImage: false,
      artworkKey: "betrayal-war",
      externalImagePath: "",
    });

    expect(res).toEqual({
      ok: true,
      slideId: "slide-2",
      message: 'Updated Slide #2: "Updated Betrayal".',
    });
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "slide-2" },
        data: expect.objectContaining({
          useExternalImage: false,
          artworkKey: "betrayal-war",
          externalImagePath: "",
        }),
      }),
    );
  });

  it("prevents deleting the last remaining slide and re-numbers remaining slides on delete", async () => {
    transactionMock.mockImplementationOnce(
      async (cb: (tx: unknown) => Promise<unknown>) =>
        cb({
          cutsceneSlide: {
            findMany: vi
              .fn()
              .mockResolvedValue([
                { id: "slide-1", title: "Only Slide", stepOrder: 1 },
              ]),
          },
        }),
    );

    const blocked = await deleteGmCutsceneSlideAction({ id: "slide-1" });
    expect(blocked).toEqual({
      ok: false,
      error: "Cannot delete the last remaining Intro Cutscene slide.",
    });

    const txDeleteMany = vi.fn().mockResolvedValue({ count: 1 });
    const txUpdate = vi.fn().mockResolvedValue({});
    transactionMock.mockImplementationOnce(
      async (cb: (tx: unknown) => Promise<unknown>) =>
        cb({
          cutsceneSlide: {
            findMany: vi.fn().mockResolvedValue([
              { id: "slide-1", title: "First", stepOrder: 1 },
              { id: "slide-2", title: "Second", stepOrder: 2 },
            ]),
            deleteMany: txDeleteMany,
            update: txUpdate,
          },
        }),
    );

    const deleted = await deleteGmCutsceneSlideAction({ id: "slide-1" });
    expect(deleted.ok).toBe(true);
    expect(txDeleteMany).toHaveBeenCalledWith({ where: { id: "slide-1" } });
    expect(txUpdate).toHaveBeenCalledWith({
      where: { id: "slide-2" },
      data: { stepOrder: 1 },
    });
  });

  it("swaps adjacent slide orders on move up/down", async () => {
    const txUpdate = vi.fn().mockResolvedValue({});
    transactionMock.mockImplementationOnce(
      async (cb: (tx: unknown) => Promise<unknown>) =>
        cb({
          cutsceneSlide: {
            findMany: vi.fn().mockResolvedValue([
              { id: "slide-1", title: "First", stepOrder: 1 },
              { id: "slide-2", title: "Second", stepOrder: 2 },
            ]),
            update: txUpdate,
          },
        }),
    );

    const moved = await moveGmCutsceneSlideAction({
      id: "slide-2",
      direction: "up",
    });

    expect(moved).toEqual({
      ok: true,
      slideId: "slide-2",
      message: 'Moved "Second" to Slide #1.',
    });
    expect(txUpdate).toHaveBeenCalledWith({
      where: { id: "slide-1" },
      data: { stepOrder: 2 },
    });
    expect(txUpdate).toHaveBeenCalledWith({
      where: { id: "slide-2" },
      data: { stepOrder: 1 },
    });
  });
});
