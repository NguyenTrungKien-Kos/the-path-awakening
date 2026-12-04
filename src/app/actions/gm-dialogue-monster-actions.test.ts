import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createGmDialogueAction,
  deleteGmDialogueAction,
  updateGmDialogueAction,
} from "@/app/actions/gm-dialogue-actions";
import { updateGmMonsterAction } from "@/app/actions/gm-monster-actions";
import { ForbiddenError } from "@/lib/dal";

const requireGameMasterMock = vi.fn();
const revalidatePathMock = vi.fn();
const dialogueFindUniqueMock = vi.fn();
const dialogueFindFirstMock = vi.fn();
const dialogueCreateMock = vi.fn();
const dialogueUpdateMock = vi.fn();
const dialogueDeleteManyMock = vi.fn();
const monsterFindUniqueMock = vi.fn();
const monsterUpdateMock = vi.fn();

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
    npcDialogue: {
      findUnique: (...args: unknown[]) => dialogueFindUniqueMock(...args),
      findFirst: (...args: unknown[]) => dialogueFindFirstMock(...args),
      create: (...args: unknown[]) => dialogueCreateMock(...args),
      update: (...args: unknown[]) => dialogueUpdateMock(...args),
      deleteMany: (...args: unknown[]) => dialogueDeleteManyMock(...args),
    },
    monster: {
      findUnique: (...args: unknown[]) => monsterFindUniqueMock(...args),
      update: (...args: unknown[]) => monsterUpdateMock(...args),
    },
  },
}));

describe("GM dialogue & monster Server Actions", () => {
  beforeEach(() => {
    requireGameMasterMock.mockReset();
    revalidatePathMock.mockReset();
    dialogueFindUniqueMock.mockReset();
    dialogueFindFirstMock.mockReset();
    dialogueCreateMock.mockReset();
    dialogueUpdateMock.mockReset();
    dialogueDeleteManyMock.mockReset();
    monsterFindUniqueMock.mockReset();
    monsterUpdateMock.mockReset();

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
      deleteGmDialogueAction({ id: "dlg-1" }),
    ).rejects.toThrow(ForbiddenError);
    await expect(
      updateGmMonsterAction({
        id: "mon-1",
        maxHp: 100,
        atk: 15,
        def: 5,
        speed: 70,
        expReward: 50,
        coinMin: 5,
        coinMax: 10,
        lore: "Valid lore description.",
      }),
    ).rejects.toThrow(ForbiddenError);
  });

  it("creates, updates, and deletes NPC dialogues with duplicate step guard", async () => {
    dialogueFindUniqueMock.mockResolvedValueOnce(null);
    dialogueCreateMock.mockResolvedValueOnce({
      id: "dlg-new",
      npcName: "Luna",
      contextKey: "mq1_available",
      stepOrder: 3,
    });

    const created = await createGmDialogueAction({
      npcCode: "luna",
      contextKey: "mq1_available",
      stepOrder: 3,
      speaker: "Luna",
      text: "Watch out for the Slimes in the East Forest!",
    });

    expect(created).toEqual({
      ok: true,
      dialogueId: "dlg-new",
      message: expect.stringContaining("Luna"),
    });

    dialogueFindUniqueMock.mockResolvedValueOnce({
      id: "dlg-new",
      npcCode: "luna",
      contextKey: "mq1_available",
      npcName: "Luna",
    });
    dialogueFindFirstMock.mockResolvedValueOnce({ id: "dlg-other" });

    const collision = await updateGmDialogueAction({
      id: "dlg-new",
      stepOrder: 1,
      speaker: "Luna",
      text: "Testing duplicate step 1.",
    });
    expect(collision.ok).toBe(false);

    dialogueFindUniqueMock.mockResolvedValueOnce({
      id: "dlg-new",
      npcCode: "luna",
      contextKey: "mq1_available",
      npcName: "Luna",
    });
    dialogueFindFirstMock.mockResolvedValueOnce(null);
    dialogueUpdateMock.mockResolvedValueOnce({ id: "dlg-new", stepOrder: 4 });

    const updated = await updateGmDialogueAction({
      id: "dlg-new",
      stepOrder: 4,
      speaker: "Luna",
      text: "Dialogue edited by Game Master.",
    });
    expect(updated.ok).toBe(true);

    dialogueDeleteManyMock.mockResolvedValueOnce({ count: 1 });
    const deleted = await deleteGmDialogueAction({ id: "dlg-new" });
    expect(deleted.ok).toBe(true);
    expect(revalidatePathMock).toHaveBeenCalledWith("/gm/dialogues");
  });

  it("updates monster combat stats, drops, and Bestiary Lore", async () => {
    monsterFindUniqueMock.mockResolvedValueOnce({
      id: "mon-wolf",
      name: "Shadow Wolf",
    });
    monsterUpdateMock.mockResolvedValueOnce({
      id: "mon-wolf",
      name: "Shadow Wolf",
    });

    const res = await updateGmMonsterAction({
      id: "mon-wolf",
      maxHp: 75,
      atk: 14,
      def: 4,
      speed: 90,
      expReward: 48,
      coinMin: 6,
      coinMax: 12,
      lore: "Shadow Wolf empowered by the night mist.",
    });

    expect(res).toEqual({
      ok: true,
      monsterId: "mon-wolf",
      message: expect.stringContaining("Shadow Wolf"),
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/gm/monsters");
    expect(revalidatePathMock).toHaveBeenCalledWith("/codex");
  });
});
