import { describe, expect, it } from "vitest";
import {
  awakenPathwaySchema,
  buyNpcItemSchema,
  comeBackToVillageSchema,
  consumeItemSchema,
  formatFirstGameplayValidationError,
  saveCheckpointSchema,
  toggleEquipItemSchema,
} from "@/lib/validations/gameplay";

describe("gameplay validations", () => {
  it("validates active pathways and rejects NONE or unknown pathways", () => {
    expect(
      awakenPathwaySchema.safeParse({ saveSlotId: "save-1", pathway: "FLAMUS" })
        .success,
    ).toBe(true);
    expect(
      awakenPathwaySchema.safeParse({ saveSlotId: "save-1", pathway: "AQUAMUS" })
        .success,
    ).toBe(true);
    expect(
      awakenPathwaySchema.safeParse({ saveSlotId: "save-1", pathway: "BLOOMUS" })
        .success,
    ).toBe(true);

    const noneResult = awakenPathwaySchema.safeParse({
      saveSlotId: "save-1",
      pathway: "NONE",
    });
    expect(noneResult.success).toBe(false);
    if (!noneResult.success) {
      expect(formatFirstGameplayValidationError(noneResult.error)).toContain(
        "Pathway",
      );
    }
  });

  it("validates checkpoint coordinates, map IDs, and positive integer deltas", () => {
    const valid = saveCheckpointSchema.safeParse({
      saveSlotId: "save-1",
      currentMap: "east_late_night",
      posX: 128,
      posY: 256,
      hp: 85,
      mana: 40,
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.coinGained).toBe(0);
      expect(valid.data.expGained).toBe(0);
      expect(valid.data.playTimeDeltaSeconds).toBe(0);
    }

    const badMap = saveCheckpointSchema.safeParse({
      saveSlotId: "save-1",
      currentMap: "unknown_map",
      posX: 10,
      posY: 10,
      hp: 50,
      mana: 20,
    });
    expect(badMap.success).toBe(false);

    const negativeCoin = saveCheckpointSchema.safeParse({
      saveSlotId: "save-1",
      currentMap: "shivering_candle",
      posX: 10,
      posY: 10,
      hp: 50,
      mana: 20,
      coinGained: -5,
    });
    expect(negativeCoin.success).toBe(false);
  });

  it("validates equip, consume, shop purchase, and comeBack schemas", () => {
    expect(
      toggleEquipItemSchema.safeParse({
        saveSlotId: "save-1",
        saveInventoryId: "inv-1",
      }).success,
    ).toBe(true);

    expect(
      consumeItemSchema.safeParse({
        saveSlotId: "save-1",
        saveInventoryId: "",
      }).success,
    ).toBe(false);

    const buyValid = buyNpcItemSchema.safeParse({
      saveSlotId: "save-1",
      npcCode: "bloomer",
      itemSlug: "hp-potion",
      quantity: "3",
    });
    expect(buyValid.success).toBe(true);
    if (buyValid.success) {
      expect(buyValid.data.quantity).toBe(3);
    }

    expect(
      buyNpcItemSchema.safeParse({
        saveSlotId: "save-1",
        npcCode: "gareth",
        itemSlug: "hp-potion",
        quantity: 1,
      }).success,
    ).toBe(false);

    expect(
      buyNpcItemSchema.safeParse({
        saveSlotId: "save-1",
        npcCode: "orin",
        itemSlug: "iron-longsword",
        quantity: 0,
      }).success,
    ).toBe(false);

    expect(
      comeBackToVillageSchema.safeParse({ saveSlotId: "save-1" }).success,
    ).toBe(true);
  });
});
