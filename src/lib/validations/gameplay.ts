import { z } from "zod";
import { MAP_IDS, NPC_CODES } from "@/lib/game/seed-catalog";

export const ACTIVE_PATHWAYS = ["FLAMUS", "AQUAMUS", "BLOOMUS"] as const;

export const VALID_MAP_IDS = [
  MAP_IDS.SHIVERING_CANDLE,
  MAP_IDS.EAST_LATE_NIGHT,
  MAP_IDS.WEST_LATE_NIGHT,
  MAP_IDS.SOUTH_LATE_NIGHT,
  MAP_IDS.ANCIENT_TEMPLE,
] as const;

export const SHOP_NPC_CODES = [NPC_CODES.BLOOMER, NPC_CODES.ORIN] as const;

/** Default respawn coordinates matching `PlayerSpawn` in `shivering_candle`. */
export const VILLAGE_SPAWN = {
  mapId: MAP_IDS.SHIVERING_CANDLE,
  x: 432,
  y: 368,
} as const;

const saveSlotIdField = z
  .string()
  .trim()
  .min(1, { error: "Missing Save Slot ID." });

export const awakenPathwaySchema = z.object({
  saveSlotId: saveSlotIdField,
  pathway: z.enum(ACTIVE_PATHWAYS, {
    error: "Please choose a valid Pathway (Flamus, Aquamus, or Bloomus).",
  }),
});

export const saveCheckpointSchema = z.object({
  saveSlotId: saveSlotIdField,
  currentMap: z.enum(VALID_MAP_IDS, {
    error: "Invalid map region.",
  }),
  posX: z
    .number()
    .finite({ error: "Invalid X coordinate." })
    .min(0, { error: "X coordinate cannot be negative." })
    .max(5000, { error: "X coordinate exceeds map bounds." }),
  posY: z
    .number()
    .finite({ error: "Invalid Y coordinate." })
    .min(0, { error: "Y coordinate cannot be negative." })
    .max(5000, { error: "Y coordinate exceeds map bounds." }),
  hp: z
    .number()
    .int({ error: "HP must be an integer." })
    .min(0, { error: "HP cannot be negative." }),
  mana: z
    .number()
    .int({ error: "Mana must be an integer." })
    .min(0, { error: "Mana cannot be negative." }),
  coinGained: z
    .number()
    .int({ error: "Coins gained must be an integer." })
    .min(0, { error: "Coins gained cannot be negative." })
    .max(5000, { error: "Coins synced per request cannot exceed 5000." })
    .default(0),
  expGained: z
    .number()
    .int({ error: "EXP gained must be an integer." })
    .min(0, { error: "EXP gained cannot be negative." })
    .max(5000, { error: "EXP synced per request cannot exceed 5000." })
    .default(0),
  playTimeDeltaSeconds: z
    .number()
    .int({ error: "Play time must be an integer." })
    .min(0, { error: "Play time cannot be negative." })
    .max(3600, { error: "Max play time synced per request is 3600 seconds." })
    .default(0),
  revalidateSaves: z.boolean().default(false),
});

export const toggleEquipItemSchema = z.object({
  saveSlotId: saveSlotIdField,
  saveInventoryId: z
    .string()
    .trim()
    .min(1, { error: "Missing inventory item ID." }),
});

export const consumeItemSchema = z.object({
  saveSlotId: saveSlotIdField,
  saveInventoryId: z
    .string()
    .trim()
    .min(1, { error: "Missing item ID to use." }),
});

export const buyNpcItemSchema = z.object({
  saveSlotId: saveSlotIdField,
  npcCode: z.enum(SHOP_NPC_CODES, {
    error: "Invalid shop NPC.",
  }),
  itemSlug: z
    .string()
    .trim()
    .min(1, { error: "Missing item slug to purchase." }),
  quantity: z.coerce
    .number()
    .int({ error: "Purchase quantity must be an integer." })
    .min(1, { error: "Minimum purchase quantity is 1." })
    .max(99, { error: "Maximum purchase quantity per transaction is 99." })
    .default(1),
});

export const comeBackToVillageSchema = z.object({
  saveSlotId: saveSlotIdField,
});

export type AwakenPathwayInput = z.infer<typeof awakenPathwaySchema>;
export type SaveCheckpointInput = z.input<typeof saveCheckpointSchema>;
export type ToggleEquipItemInput = z.infer<typeof toggleEquipItemSchema>;
export type ConsumeItemInput = z.infer<typeof consumeItemSchema>;
export type BuyNpcItemInput = z.input<typeof buyNpcItemSchema>;
export type ComeBackToVillageInput = z.infer<typeof comeBackToVillageSchema>;

/** Extracts the first human-readable Zod 4 validation error via `z.flattenError()`. */
export function formatFirstGameplayValidationError(error: z.ZodError): string {
  const flattened = z.flattenError(error);
  if (flattened.formErrors[0]) {
    return flattened.formErrors[0];
  }
  const fieldErrors = flattened.fieldErrors as Record<
    string,
    string[] | undefined
  >;
  for (const messages of Object.values(fieldErrors)) {
    if (Array.isArray(messages) && messages.length > 0 && messages[0]) {
      return messages[0];
    }
  }
  return "Invalid gameplay data.";
}
