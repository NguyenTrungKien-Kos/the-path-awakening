import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GmItemsManager, type GmItemRow } from "@/components/gm/gm-items-manager";

const routerRefreshMock = vi.fn();
const routerPushMock = vi.fn();
const createGmItemMock = vi.fn();
const updateGmItemMock = vi.fn();
const deleteGmItemMock = vi.fn();
const validatePixelsMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: routerRefreshMock,
    push: routerPushMock,
  }),
}));

vi.mock("@/app/actions/gm-item-actions", () => ({
  createGmItemAction: (...args: unknown[]) => createGmItemMock(...args),
  updateGmItemAction: (...args: unknown[]) => updateGmItemMock(...args),
  deleteGmItemAction: (...args: unknown[]) => deleteGmItemMock(...args),
}));

vi.mock("@/lib/validations/item-sprite", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/validations/item-sprite")>();
  return {
    ...actual,
    validateItemSpriteImagePixels: (...args: unknown[]) =>
      validatePixelsMock(...args),
  };
});

const SAMPLE_ITEMS: GmItemRow[] = [
  {
    id: "item-potion-1",
    slug: "hp-potion",
    name: "HP Potion",
    type: "POTION",
    lore: "Restores health in battle.",
    iconKey: "item-hp-potion",
    buyPrice: 25,
    sellPrice: 10,
    atkBonus: 0,
    defBonus: 0,
    hpRestore: 50,
    manaRestore: 0,
    isShopAvailable: true,
    shopNpcCode: "bloomer",
    isStoryProtected: true,
  },
];

// Minimal valid 1x1 transparent RGBA PNG
const VALID_SQUARE_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

describe("GmItemsManager custom sprite upload", () => {
  beforeEach(() => {
    routerRefreshMock.mockReset();
    routerPushMock.mockReset();
    createGmItemMock.mockReset();
    updateGmItemMock.mockReset();
    deleteGmItemMock.mockReset();
    validatePixelsMock.mockReset();
  });

  it("removes the Sprite Icon dropdown and requires uploading a square transparent sprite to create a new item", async () => {
    const user = userEvent.setup();
    const OriginalFileReader = globalThis.FileReader;

    class MockFileReader {
      result: string | ArrayBuffer | null = null;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      readAsDataURL() {
        this.result = VALID_SQUARE_PNG_DATA_URL;
        this.onload?.();
      }
    }
    vi.stubGlobal("FileReader", MockFileReader);

    validatePixelsMock.mockResolvedValue({
      ok: true,
      width: 32,
      height: 32,
    });
    createGmItemMock.mockResolvedValueOnce({
      ok: true,
      itemId: "item-new-1",
      message: 'Created item "Moonlight Elixir".',
    });

    try {
      render(
        <GmItemsManager
          items={SAMPLE_ITEMS}
          q=""
          type="ALL"
          shop="ALL"
          page={1}
          totalPages={1}
          totalCount={1}
        />,
      );

      await user.click(screen.getByRole("button", { name: /Add New Item/i }));

      expect(screen.queryByLabelText(/Sprite Icon/i)).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /Upload Sprite|Change Sprite/i }),
      ).not.toBeInTheDocument();
      expect(screen.getByLabelText(/Item Sprite/i)).toBeInTheDocument();

      await user.type(screen.getByLabelText(/Item Slug/i), "moonlight-elixir");
      await user.type(screen.getByLabelText(/Item Name/i), "Moonlight Elixir");
      await user.type(
        screen.getByLabelText(/Lore Description/i),
        "A glowing vial brewed beneath the silver moon.",
      );

      // Submitting before uploading a sprite is blocked cleanly
      await user.click(screen.getByRole("button", { name: /^Create Item$/i }));
      expect(screen.getByRole("alert")).toHaveTextContent(
        /square, transparent-background PNG or WebP/i,
      );
      expect(createGmItemMock).not.toHaveBeenCalled();

      const fileInput = document.getElementById(
        "gm-item-sprite-file",
      ) as HTMLInputElement | null;
      expect(fileInput).not.toBeNull();

      const clickSpy = vi
        .spyOn(fileInput!, "click")
        .mockImplementation(() => {});
      await user.click(screen.getByRole("button", { name: /^Choose Image$/i }));
      expect(clickSpy).toHaveBeenCalledTimes(1);
      clickSpy.mockRestore();

      const file = new File(["png-bytes"], "moonlight-elixir.png", {
        type: "image/png",
      });
      fireEvent.change(fileInput!, { target: { files: [file] } });

      await waitFor(() => {
        expect(screen.getByText("moonlight-elixir.png")).toBeInTheDocument();
      });
      expect(screen.getByText(/32×32px/)).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /^Create Item$/i }));

      await waitFor(() => {
        expect(createGmItemMock).toHaveBeenCalledWith({
          slug: "moonlight-elixir",
          name: "Moonlight Elixir",
          type: "POTION",
          lore: "A glowing vial brewed beneath the silver moon.",
          iconKey: VALID_SQUARE_PNG_DATA_URL,
          buyPrice: 25,
          sellPrice: 10,
          atkBonus: 0,
          defBonus: 0,
          hpRestore: 40,
          manaRestore: 0,
          isShopAvailable: true,
          shopNpcCode: "bloomer",
        });
      });

      expect(screen.getByRole("status")).toHaveTextContent(
        'Created item "Moonlight Elixir".',
      );
    } finally {
      vi.stubGlobal("FileReader", OriginalFileReader);
    }
  });

  it("rejects non-square and opaque-background sprite uploads with clear alerts", async () => {
    const user = userEvent.setup();
    const OriginalFileReader = globalThis.FileReader;

    class MockFileReader {
      result: string | ArrayBuffer | null = null;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      readAsDataURL() {
        this.result = VALID_SQUARE_PNG_DATA_URL;
        this.onload?.();
      }
    }
    vi.stubGlobal("FileReader", MockFileReader);

    try {
      render(
        <GmItemsManager
          items={SAMPLE_ITEMS}
          q=""
          type="ALL"
          shop="ALL"
          page={1}
          totalPages={1}
          totalCount={1}
        />,
      );

      await user.click(screen.getByRole("button", { name: /Add New Item/i }));
      const fileInput = document.getElementById(
        "gm-item-sprite-file",
      ) as HTMLInputElement;

      // Rejects JPEG immediately
      const jpgFile = new File(["jpg"], "photo.jpg", { type: "image/jpeg" });
      fireEvent.change(fileInput, { target: { files: [jpgFile] } });
      expect(screen.getByRole("alert")).toHaveTextContent(/PNG or WebP/i);

      // Rejects non-square image from pixel validator
      validatePixelsMock.mockResolvedValueOnce({
        ok: false,
        error: "Sprite image must be square (1:1). Selected image is 64×32px.",
      });
      const rectFile = new File(["png"], "wide.png", { type: "image/png" });
      fireEvent.change(fileInput, { target: { files: [rectFile] } });

      await waitFor(() => {
        expect(screen.getByRole("alert")).toHaveTextContent("64×32px");
      });

      // Rejects opaque/solid-background image
      validatePixelsMock.mockResolvedValueOnce({
        ok: false,
        error:
          "Sprite image must have an empty (transparent) background around the item.",
      });
      const solidFile = new File(["png"], "solid.png", { type: "image/png" });
      fireEvent.change(fileInput, { target: { files: [solidFile] } });

      await waitFor(() => {
        expect(screen.getByRole("alert")).toHaveTextContent(
          "empty (transparent) background",
        );
      });
    } finally {
      vi.stubGlobal("FileReader", OriginalFileReader);
    }
  });

  it("shows touch-friendly upload copy on mobile touch devices and keeps built-in sprite when editing", async () => {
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

    updateGmItemMock.mockResolvedValueOnce({
      ok: true,
      itemId: "item-potion-1",
      message: 'Updated item "HP Potion".',
    });

    try {
      render(
        <GmItemsManager
          items={SAMPLE_ITEMS}
          q=""
          type="ALL"
          shop="ALL"
          page={1}
          totalPages={1}
          totalCount={1}
        />,
      );

      await user.click(screen.getByRole("button", { name: /Add New Item/i }));
      expect(
        screen.getByText("Tap to browse or upload a square transparent sprite"),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /^Choose Image$/i }).className,
      ).toContain("max-md:min-h-9");

      await user.click(screen.getByRole("button", { name: /^Cancel$/i }));

      // Edit existing built-in item without replacing sprite
      await user.click(screen.getByRole("button", { name: /^Edit$/i }));
      expect(
        screen.queryByRole("button", { name: /Change Sprite/i }),
      ).not.toBeInTheDocument();
      expect(
        screen.getByText(/Using built-in sprite \(item-hp-potion\)/i),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Tap to replace sprite, or tap Replace"),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /^Replace$/i }),
      ).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /^Save Changes$/i }));
      await waitFor(() => {
        expect(updateGmItemMock).toHaveBeenCalledWith(
          expect.objectContaining({
            id: "item-potion-1",
            iconKey: "item-hp-potion",
          }),
        );
      });
    } finally {
      Object.defineProperty(window, "matchMedia", {
        configurable: true,
        writable: true,
        value: originalMatchMedia,
      });
    }
  });
});
