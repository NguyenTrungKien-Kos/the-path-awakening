import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockHeaders, mockRedirect, mockGetSession, mockFindFirst } = vi.hoisted(() => ({
  mockHeaders: vi.fn(),
  mockRedirect: vi.fn((target: string) => {
    throw new Error(`NEXT_REDIRECT:${target}`);
  }),
  mockGetSession: vi.fn(),
  mockFindFirst: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: mockHeaders,
}));

vi.mock("next/navigation", () => ({
  redirect: mockRedirect,
}));

vi.mock("@/lib/auth", () => ({
  auth: {
    api: {
      getSession: mockGetSession,
    },
  },
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    saveSlot: {
      findFirst: mockFindFirst,
    },
  },
}));

import {
  ForbiddenError,
  UnauthorizedError,
  requireGameMaster,
  requireOwnedSaveSlot,
  requireUser,
} from "@/lib/dal";

describe("DAL authorization helpers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHeaders.mockResolvedValue(new Headers());
  });

  describe("requireUser", () => {
    it("returns the authenticated user when a valid session exists", async () => {
      const user = { id: "user-1", email: "player@example.com", role: "PLAYER" };
      mockGetSession.mockResolvedValue({ user });

      await expect(requireUser()).resolves.toEqual(user);
    });

    it("throws UnauthorizedError (401) when no session exists", async () => {
      mockGetSession.mockResolvedValue(null);

      const error = await requireUser().catch((err: unknown) => err);
      expect(error).toBeInstanceOf(UnauthorizedError);
      expect((error as UnauthorizedError).status).toBe(401);
    });

    it("redirects to login when redirectTo is passed and no session exists", async () => {
      mockGetSession.mockResolvedValue(null);

      await expect(requireUser({ redirectTo: "/login" })).rejects.toThrow(
        "NEXT_REDIRECT:/login",
      );
      expect(mockRedirect).toHaveBeenCalledWith("/login");
    });
  });

  describe("requireGameMaster", () => {
    it("returns the user when role is GAME_MASTER", async () => {
      const gmUser = {
        id: "gm-1",
        email: "gm@pathawakening.demo",
        role: "GAME_MASTER",
      };
      mockGetSession.mockResolvedValue({ user: gmUser });

      await expect(requireGameMaster()).resolves.toEqual(gmUser);
    });

    it("throws UnauthorizedError when unauthenticated", async () => {
      mockGetSession.mockResolvedValue(null);

      await expect(requireGameMaster()).rejects.toBeInstanceOf(UnauthorizedError);
    });

    it("throws ForbiddenError (403) when user is a PLAYER", async () => {
      mockGetSession.mockResolvedValue({
        user: { id: "user-1", email: "player@example.com", role: "PLAYER" },
      });

      const error = await requireGameMaster().catch((err: unknown) => err);
      expect(error).toBeInstanceOf(ForbiddenError);
      expect((error as ForbiddenError).status).toBe(403);
    });

    it("redirects PLAYER to redirectTo and unauthenticated users to /login", async () => {
      mockGetSession.mockResolvedValue({
        user: { id: "user-1", email: "player@example.com", role: "PLAYER" },
      });

      await expect(requireGameMaster({ redirectTo: "/saves" })).rejects.toThrow(
        "NEXT_REDIRECT:/saves",
      );

      mockGetSession.mockResolvedValue(null);
      await expect(requireGameMaster({ redirectTo: "/saves" })).rejects.toThrow(
        "NEXT_REDIRECT:/login",
      );
    });
  });

  describe("requireOwnedSaveSlot", () => {
    it("returns the save slot when it belongs to the session user", async () => {
      const saveSlot = { id: "save-1", userId: "user-1", slotNumber: 1 };
      mockFindFirst.mockResolvedValue(saveSlot);

      await expect(requireOwnedSaveSlot("save-1", "user-1")).resolves.toEqual(saveSlot);
      expect(mockFindFirst).toHaveBeenCalledWith({
        where: { id: "save-1", userId: "user-1" },
      });
    });

    it("throws ForbiddenError when save slot is owned by another user or missing", async () => {
      mockFindFirst.mockResolvedValue(null);

      const error = await requireOwnedSaveSlot("save-other", "user-1").catch(
        (err: unknown) => err,
      );
      expect(error).toBeInstanceOf(ForbiddenError);
      expect((error as ForbiddenError).status).toBe(403);
    });

    it("throws ForbiddenError without querying Prisma for blank IDs", async () => {
      await expect(requireOwnedSaveSlot("   ", "user-1")).rejects.toBeInstanceOf(
        ForbiddenError,
      );
      expect(mockFindFirst).not.toHaveBeenCalled();
    });

    it("redirects when redirectTo is specified and ownership check fails", async () => {
      mockFindFirst.mockResolvedValue(null);

      await expect(
        requireOwnedSaveSlot("save-other", "user-1", { redirectTo: "/saves" }),
      ).rejects.toThrow("NEXT_REDIRECT:/saves");
    });
  });
});
