import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  EAST_LATE_NIGHT_DARKNESS_ALPHA,
  getMapDarknessConfig,
  resolveInteractPromptAnchor,
} from "@/components/game/game-canvas";
import {
  buildQuestObjectKey,
  type InteractableQuestSummary,
} from "@/lib/game/engine/interaction-handler";
import { parseLdtkWorld } from "@/lib/game/maps/ldtk-loader";

function loadWorld() {
  const filePath = path.resolve(
    process.cwd(),
    "public/assets/maps/world.ldtk.json",
  );
  return parseLdtkWorld(JSON.parse(fs.readFileSync(filePath, "utf8")) as unknown);
}

describe("resolveInteractPromptAnchor", () => {
  it("positions the [E] keycap directly above NPCs, quest objects, and eternal torches", () => {
    const world = loadWorld();
    const village = world.mapsById.shivering_candle;
    const elder = village.npcs.find((n) => n.npcCode === "elder")!;
    const luna = village.npcs.find((n) => n.npcCode === "luna")!;

    expect(
      resolveInteractPromptAnchor(
        village,
        {
          kind: "npc",
          npcCode: "elder",
          displayName: elder.displayName,
          distancePx: 10,
        },
        "NONE",
      ),
    ).toEqual({
      x: elder.x + 8,
      y: elder.y - 38,
    });

    expect(
      resolveInteractPromptAnchor(
        village,
        {
          kind: "npc",
          npcCode: "luna",
          displayName: luna.displayName,
          distancePx: 10,
        },
        "FLAMUS",
      ),
    ).toEqual({
      x: luna.x + 8,
      y: luna.y - 24,
    });

    const lunaAvailable: InteractableQuestSummary[] = [
      {
        code: "MQ1",
        type: "MAIN",
        giverNpcCode: "luna",
        turnInNpcCode: "luna",
        minLevel: 1,
        status: "AVAILABLE",
        progress: 0,
        targetCount: 1,
      },
    ];
    expect(
      resolveInteractPromptAnchor(
        village,
        {
          kind: "npc",
          npcCode: "luna",
          displayName: luna.displayName,
          distancePx: 10,
        },
        "FLAMUS",
        lunaAvailable,
        1,
      ),
    ).toEqual({
      x: luna.x + 8,
      y: luna.y - 38,
    });

    const lunaInProgress: InteractableQuestSummary[] = [
      {
        ...lunaAvailable[0]!,
        status: "IN_PROGRESS",
      },
    ];
    expect(
      resolveInteractPromptAnchor(
        village,
        {
          kind: "npc",
          npcCode: "luna",
          displayName: luna.displayName,
          distancePx: 10,
        },
        "FLAMUS",
        lunaInProgress,
        1,
      ),
    ).toEqual({
      x: luna.x + 8,
      y: luna.y - 24,
    });

    const east = world.mapsById.east_late_night;
    const herb = east.questObjects.find((o) => o.objectCode === "forest-herb")!;
    expect(
      resolveInteractPromptAnchor(
        east,
        {
          kind: "quest-object",
          objectKey: buildQuestObjectKey(east.id, herb.objectCode, herb.x, herb.y),
          objectCode: herb.objectCode,
          questCode: herb.questCode,
          label: herb.label,
          mapId: east.id,
          distancePx: 8,
        },
        "FLAMUS",
      ),
    ).toEqual({
      x: herb.x + herb.width / 2,
      y: herb.y - 10,
    });

    const torch = village.eternalTorches[0]!;
    expect(
      resolveInteractPromptAnchor(
        village,
        {
          kind: "eternal-torch",
          torchId: torch.torchId,
          defaultColor: torch.defaultColor,
          mapId: village.id,
          label: "Eternal Torch",
          distancePx: 12,
        },
        "FLAMUS",
      ),
    ).toEqual({
      x: torch.x + 8,
      y: torch.y - 10,
    });
  });

  it("applies a 50% opacity full-map black darkness layer on east_late_night and radial vignettes elsewhere", () => {
    expect(EAST_LATE_NIGHT_DARKNESS_ALPHA).toBe(0.5);
    expect(getMapDarknessConfig("east_late_night")).toEqual({
      kind: "full-black",
      alpha: 0.5,
    });
    expect(getMapDarknessConfig("shivering_candle")).toEqual({
      kind: "radial-vignette",
      alpha: 0.32,
    });
    expect(getMapDarknessConfig("ancient_temple")).toEqual({
      kind: "radial-vignette",
      alpha: 0.62,
    });
  });
});
