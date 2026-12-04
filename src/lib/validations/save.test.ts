import { describe, expect, it } from "vitest";
import {
  buildSaveDeletionSnapshot,
  completeIntroCutsceneSchema,
  deleteSaveSlotSchema,
  determineInitialQuestStatus,
  formatFirstSaveValidationError,
  formatPlayTime,
  formatSaveRomanLabel,
  startSaveSlotSchema,
} from "@/lib/validations/save";

describe("save validations and helpers", () => {
  it("accepts slot numbers 1..5 and rejects out-of-range slots", () => {
    expect(startSaveSlotSchema.safeParse({ slotNumber: 1 }).success).toBe(true);
    expect(startSaveSlotSchema.safeParse({ slotNumber: "5" }).success).toBe(true);

    const low = startSaveSlotSchema.safeParse({ slotNumber: 0 });
    expect(low.success).toBe(false);
    if (!low.success) {
      expect(formatFirstSaveValidationError(low.error)).toContain("1 and 5");
    }

    const high = startSaveSlotSchema.safeParse({ slotNumber: 6 });
    expect(high.success).toBe(false);
  });

  it("validates character names for intro cutscene completion", () => {
    const valid = completeIntroCutsceneSchema.safeParse({
      saveSlotId: "save-abc",
      characterName: "  Aria_Valkyrie  ",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.characterName).toBe("Aria_Valkyrie");
    }

    const tooShort = completeIntroCutsceneSchema.safeParse({
      saveSlotId: "save-abc",
      characterName: "A",
    });
    expect(tooShort.success).toBe(false);

    const invalidChars = completeIntroCutsceneSchema.safeParse({
      saveSlotId: "save-abc",
      characterName: "Hero<script>",
    });
    expect(invalidChars.success).toBe(false);
  });

  it("rejects empty saveSlotId on delete", () => {
    const parsed = deleteSaveSlotSchema.safeParse({ saveSlotId: "   " });
    expect(parsed.success).toBe(false);
  });

  it("formats Roman save labels and play time cleanly", () => {
    expect(formatSaveRomanLabel(1)).toBe("Save I");
    expect(formatSaveRomanLabel(5)).toBe("Save V");
    expect(formatPlayTime(45)).toBe("0m");
    expect(formatPlayTime(3720)).toBe("1h 2m");
  });

  it("sets initial quest status so Lv.1 side quest is AVAILABLE and main quests start LOCKED", () => {
    expect(
      determineInitialQuestStatus({
        type: "MAIN",
        minLevel: 1,
        prerequisiteQuestCode: null,
      }),
    ).toBe("LOCKED");

    expect(
      determineInitialQuestStatus({
        type: "SIDE",
        minLevel: 1,
        prerequisiteQuestCode: null,
      }),
    ).toBe("AVAILABLE");

    expect(
      determineInitialQuestStatus({
        type: "SIDE",
        minLevel: 3,
        prerequisiteQuestCode: null,
      }),
    ).toBe("LOCKED");
  });

  it("builds complete JSON-serializable deletion snapshot", () => {
    const snapshot = buildSaveDeletionSnapshot({
      id: "save-1",
      slotNumber: 2,
      characterName: "Kael",
      pathway: "FLAMUS",
      level: 7,
      exp: 120,
      hp: 150,
      maxHp: 160,
      mana: 70,
      maxMana: 80,
      baseAtk: 18,
      baseDef: 9,
      coin: 250,
      currentMap: "east_late_night",
      posX: 120,
      posY: 340,
      hasCompletedIntro: true,
      isWorldPurified: false,
      title: null,
      playTimeSeconds: 900,
      inventories: [
        {
          quantity: 1,
          isEquipped: true,
          slotIndex: 0,
          infusedPathway: "NONE",
          item: {
            slug: "rusty-sword",
            name: "Rusty Sword",
            type: "WEAPON",
          },
        },
      ],
      quests: [
        {
          status: "COMPLETED",
          progress: 1,
          completedAt: new Date("2026-12-01T10:00:00.000Z"),
          quest: {
            code: "MQ1",
            title: "Luna's Lost Kitten",
            type: "MAIN",
          },
        },
      ],
    });

    expect(snapshot.characterName).toBe("Kael");
    expect(snapshot.pathway).toBe("FLAMUS");
    expect(snapshot.inventories).toHaveLength(1);
    expect(snapshot.inventories[0]?.itemSlug).toBe("rusty-sword");
    expect(snapshot.quests).toHaveLength(1);
    expect(snapshot.quests[0]?.completedAt).toBe("2026-12-01T10:00:00.000Z");
  });
});
