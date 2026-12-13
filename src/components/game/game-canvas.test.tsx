import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  ANCIENT_TEMPLE_DARKNESS_ALPHA,
  drawQuestArrow,
  EAST_LATE_NIGHT_DARKNESS_ALPHA,
  getMapDarknessConfig,
  QUEST_ARROW_ICON_PATH,
  resolveInteractPromptAnchor,
  SOUTH_LATE_NIGHT_DARKNESS_ALPHA,
  WEST_LATE_NIGHT_DARKNESS_ALPHA,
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
      y: elder.y - 46,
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
      y: luna.y - 32,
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
      y: luna.y - 46,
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
      y: luna.y - 32,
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

    const south = world.mapsById.south_late_night;
    const sacredRiver = south.questObjects.find((o) => o.objectCode === "sacred-spring")!;
    expect(
      resolveInteractPromptAnchor(
        south,
        {
          kind: "quest-object",
          objectKey: buildQuestObjectKey(
            south.id,
            sacredRiver.objectCode,
            sacredRiver.x,
            sacredRiver.y,
          ),
          objectCode: sacredRiver.objectCode,
          questCode: sacredRiver.questCode,
          label: sacredRiver.label,
          mapId: south.id,
          distancePx: 6,
        },
        "FLAMUS",
        [],
        12,
        240,
      ),
    ).toEqual({
      x: 240,
      y: sacredRiver.y + sacredRiver.height + 14,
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

  it("applies 85% fog-of-war darkness on all 4 non-village maps and preserves village radial vignette", () => {
    expect(EAST_LATE_NIGHT_DARKNESS_ALPHA).toBe(0.85);
    expect(WEST_LATE_NIGHT_DARKNESS_ALPHA).toBe(0.85);
    expect(SOUTH_LATE_NIGHT_DARKNESS_ALPHA).toBe(0.85);
    expect(ANCIENT_TEMPLE_DARKNESS_ALPHA).toBe(0.85);
    expect(getMapDarknessConfig("east_late_night")).toEqual({
      kind: "fog-of-war",
      alpha: 0.85,
    });
    expect(getMapDarknessConfig("west_late_night")).toEqual({
      kind: "fog-of-war",
      alpha: 0.85,
    });
    expect(getMapDarknessConfig("south_late_night")).toEqual({
      kind: "fog-of-war",
      alpha: 0.85,
    });
    expect(getMapDarknessConfig("ancient_temple")).toEqual({
      kind: "fog-of-war",
      alpha: 0.85,
    });
    expect(getMapDarknessConfig("shivering_candle")).toEqual({
      kind: "radial-vignette",
      alpha: 0.32,
    });
  });

  it("renders the Tiny Swords arrow icon rotated downward when loaded and falls back cleanly", () => {
    expect(QUEST_ARROW_ICON_PATH).toBe("/assets/ui/tiny-swords/icons/icon-08.png");
    const iconFilePath = path.resolve(
      process.cwd(),
      "public",
      QUEST_ARROW_ICON_PATH.replace(/^\//, ""),
    );
    expect(fs.existsSync(iconFilePath)).toBe(true);

    const mockCtx = {
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      drawImage: vi.fn(),
      fillRect: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      closePath: vi.fn(),
      fill: vi.fn(),
      fillStyle: "",
    } as unknown as CanvasRenderingContext2D;

    const fakeImg = {} as HTMLImageElement;
    drawQuestArrow(mockCtx, 100, 50, 0, fakeImg);
    expect(mockCtx.translate).toHaveBeenCalledWith(100, 43);
    expect(mockCtx.rotate).toHaveBeenCalledWith(-Math.PI / 2);
    expect(mockCtx.drawImage).toHaveBeenCalledWith(fakeImg, -7, -7, 14, 14);
    expect(mockCtx.fill).not.toHaveBeenCalled();

    drawQuestArrow(mockCtx, 100, 50, 0);
    expect(mockCtx.fill).toHaveBeenCalled();
  });
});
