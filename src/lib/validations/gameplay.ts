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
  x: 240,
  y: 192,
} as const;

const saveSlotIdField = z
  .string()
  .trim()
  .min(1, { error: "Thiếu mã Save Slot." });

export const awakenPathwaySchema = z.object({
  saveSlotId: saveSlotIdField,
  pathway: z.enum(ACTIVE_PATHWAYS, {
    error: "Vui lòng chọn một Pathway hợp lệ (Flamus, Aquamus hoặc Bloomus).",
  }),
});

export const saveCheckpointSchema = z.object({
  saveSlotId: saveSlotIdField,
  currentMap: z.enum(VALID_MAP_IDS, {
    error: "Khu vực bản đồ không hợp lệ.",
  }),
  posX: z
    .number()
    .finite({ error: "Tọa độ X không hợp lệ." })
    .min(0, { error: "Tọa độ X không được âm." })
    .max(5000, { error: "Tọa độ X vượt quá giới hạn bản đồ." }),
  posY: z
    .number()
    .finite({ error: "Tọa độ Y không hợp lệ." })
    .min(0, { error: "Tọa độ Y không được âm." })
    .max(5000, { error: "Tọa độ Y vượt quá giới hạn bản đồ." }),
  hp: z
    .number()
    .int({ error: "HP phải là số nguyên." })
    .min(0, { error: "HP không được âm." }),
  mana: z
    .number()
    .int({ error: "Mana phải là số nguyên." })
    .min(0, { error: "Mana không được âm." }),
  coinGained: z
    .number()
    .int({ error: "Số Coin nhặt được phải là số nguyên." })
    .min(0, { error: "Số Coin nhặt được không được âm." })
    .max(5000, { error: "Số Coin đồng bộ mỗi lần không được vượt quá 5000." })
    .default(0),
  expGained: z
    .number()
    .int({ error: "Số EXP nhận được phải là số nguyên." })
    .min(0, { error: "Số EXP nhận được không được âm." })
    .max(5000, { error: "Số EXP đồng bộ mỗi lần không được vượt quá 5000." })
    .default(0),
  playTimeDeltaSeconds: z
    .number()
    .int({ error: "Thời gian chơi phải là số nguyên." })
    .min(0, { error: "Thời gian chơi không được âm." })
    .max(3600, { error: "Thời gian đồng bộ mỗi lần tối đa 3600 giây." })
    .default(0),
});

export const toggleEquipItemSchema = z.object({
  saveSlotId: saveSlotIdField,
  saveInventoryId: z
    .string()
    .trim()
    .min(1, { error: "Thiếu mã vật phẩm trong túi đồ." }),
});

export const consumeItemSchema = z.object({
  saveSlotId: saveSlotIdField,
  saveInventoryId: z
    .string()
    .trim()
    .min(1, { error: "Thiếu mã vật phẩm cần sử dụng." }),
});

export const buyNpcItemSchema = z.object({
  saveSlotId: saveSlotIdField,
  npcCode: z.enum(SHOP_NPC_CODES, {
    error: "NPC cửa hàng không hợp lệ.",
  }),
  itemSlug: z
    .string()
    .trim()
    .min(1, { error: "Thiếu mã vật phẩm cần mua." }),
  quantity: z.coerce
    .number()
    .int({ error: "Số lượng mua phải là số nguyên." })
    .min(1, { error: "Số lượng mua tối thiểu là 1." })
    .max(99, { error: "Số lượng mua tối đa mỗi lần là 99." })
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
  return "Dữ liệu gameplay không hợp lệ.";
}
