import { describe, expect, it } from "vitest";
import {
  deriveDisplayName,
  formatAuthValidationErrors,
  loginSchema,
  registerSchema,
  resolvePostAuthRedirect,
} from "@/lib/validations/auth";

describe("auth validations", () => {
  it("accepts valid login credentials and trims email", () => {
    const parsed = loginSchema.safeParse({
      email: "  player@pathawakening.demo  ",
      password: "Player1234!",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.email).toBe("player@pathawakening.demo");
    }
  });

  it("rejects invalid email and short password with flattened Zod 4 errors", () => {
    const parsed = loginSchema.safeParse({
      email: "not-an-email",
      password: "123",
    });

    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const flattened = formatAuthValidationErrors(parsed.error);
      expect(flattened.fieldErrors.email?.[0]).toContain("email");
      expect(flattened.fieldErrors.password?.[0]).toContain("8");
    }
  });

  it("allows registration with any valid email and 8+ char password without name", () => {
    const parsed = registerSchema.safeParse({
      email: "newbie@example.org",
      password: "password123",
    });

    expect(parsed.success).toBe(true);
  });

  it("rejects display name longer than 40 characters", () => {
    const parsed = registerSchema.safeParse({
      name: "A".repeat(41),
      email: "newbie@example.org",
      password: "password123",
    });

    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const flattened = formatAuthValidationErrors(parsed.error);
      expect(flattened.fieldErrors.name?.[0]).toContain("40");
    }
  });

  it("derives display name from explicit name or email prefix", () => {
    expect(deriveDisplayName("aria@example.com", "  Aria  ")).toBe("Aria");
    expect(deriveDisplayName("knight99@example.com", "   ")).toBe("knight99");
    expect(deriveDisplayName("adventurer@example.com")).toBe("adventurer");
  });

  it("resolves post-login redirects safely by role", () => {
    expect(resolvePostAuthRedirect("GAME_MASTER")).toBe("/gm");
    expect(resolvePostAuthRedirect("PLAYER")).toBe("/saves");
    expect(resolvePostAuthRedirect(undefined)).toBe("/saves");

    expect(resolvePostAuthRedirect("GAME_MASTER", "/saves")).toBe("/saves");
    expect(resolvePostAuthRedirect("PLAYER", "/play/save-1")).toBe("/play/save-1");
    expect(resolvePostAuthRedirect("PLAYER", "/gm/quests")).toBe("/saves");

    expect(resolvePostAuthRedirect("GAME_MASTER", "https://evil.example")).toBe("/gm");
    expect(resolvePostAuthRedirect("PLAYER", "//evil.example")).toBe("/saves");
    expect(resolvePostAuthRedirect("PLAYER", "/login")).toBe("/saves");
  });
});
