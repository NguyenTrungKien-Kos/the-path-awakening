"""Builds the Tiny Swords `west_late_night` (West Late-Night Woods) level in
`public/assets/maps/world.ldtk.json`, packs crisp 16px-aligned Tiny Swords
tileset atlases into `public/assets/maps/`, and optionally outputs preview PNGs.
"""

from __future__ import annotations

import json
import sys
from collections import deque
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
WORLD_PATH = ROOT / "public" / "assets" / "maps" / "world.ldtk.json"
MAPS_DIR = ROOT / "public" / "assets" / "maps"
TERRAIN_ATLAS_PATH = MAPS_DIR / "west_late_night_terrain.png"
PROPS_ATLAS_PATH = MAPS_DIR / "west_late_night_props.png"
FOREST_ATLAS_PATH = MAPS_DIR / "west_late_night_forest.png"

FREE_PACK = ROOT / "public" / "assets" / "Tiny Swords (Free Pack)" / "Tiny Swords (Free Pack)"
UPDATE_010 = ROOT / "public" / "assets" / "Tiny Swords" / "Tiny Swords (Update 010)"

GRID = 16
COLS = 300
ROWS = 42
WIDTH_PX = COLS * GRID    # 4800 px (matching east_late_night, > 3.1x ancient_temple)
HEIGHT_PX = ROWS * GRID   # 672 px

TERRAIN_TILESET_UID = 13
PROPS_TILESET_UID = 14
FOREST_TILESET_UID = 15


def resize_half(img: Image.Image) -> Image.Image:
    return img.resize((img.width // 2, img.height // 2), Image.Resampling.NEAREST)


def tone_dark_forest_earth(img: Image.Image) -> Image.Image:
    """Cool-darkens Tiny Swords' sand road into a damp midnight forest trail."""
    out = img.copy().convert("RGBA")
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            if r > 170 and g > 150 and b < 175 and (r - b) > 35:
                nr = max(0, min(255, int(r * 0.66)))
                ng = max(0, min(255, int(g * 0.60)))
                nb = max(0, min(255, int(b * 0.78)))
                px[x, y] = (nr, ng, nb, a)
    return out


def build_atlases() -> tuple[int, int, dict[str, tuple[int, int, int, int]]]:
    """Builds `west_late_night_terrain.png` and `west_late_night_props.png` at 0.5x scale."""
    c3 = resize_half(Image.open(FREE_PACK / "Terrain/Tileset/Tilemap_color3.png").convert("RGBA"))
    elev = resize_half(Image.open(UPDATE_010 / "Terrain/Ground/Tilemap_Elevation.png").convert("RGBA"))
    flat_half = resize_half(Image.open(UPDATE_010 / "Terrain/Ground/Tilemap_Flat.png").convert("RGBA"))
    water_bg = resize_half(Image.open(FREE_PACK / "Terrain/Tileset/Water Background color.png").convert("RGBA"))
    bridge_all = resize_half(Image.open(UPDATE_010 / "Terrain/Bridge/Bridge_All.png").convert("RGBA"))

    # --- 1. Terrain Atlas (512 x 352 = 32 cols x 22 rows of 16x16) ---
    terrain_w, terrain_h = 512, 352
    terrain = Image.new("RGBA", (terrain_w, terrain_h), (0, 0, 0, 0))

    # Base deep forest green Tilemap_color3 (288 x 192 = 18 cols x 12 rows of 16px) at (0, 0)
    terrain.alpha_composite(c3, (0, 0))

    # Grass tufts composited onto Tilemap_color3 solid center grass at x=288, y=0..64 (cols 18..19, rows 0..3)
    base_grass_16 = c3.crop((32, 32, 48, 48))
    tufts = flat_half.crop((4 * 32, 0, 5 * 32, 2 * 32))
    for ty in range(4):
        for tx in range(2):
            tuft_tile = base_grass_16.copy()
            tuft_tile.alpha_composite(tufts.crop((tx * 16, ty * 16, (tx + 1) * 16, (ty + 1) * 16)), (0, 0))
            if tuft_tile.tobytes() != base_grass_16.tobytes():
                terrain.alpha_composite(tuft_tile, (288 + tx * 16, ty * 16))
            else:
                terrain.alpha_composite(base_grass_16, (288 + tx * 16, ty * 16))

    # Stone stairs from Tilemap_Elevation row 7 composited onto c3 cliff backing at y=192 (rows 12..13, cols 0..7)
    stair_src_y = 7 * 32
    cliff_mid = c3.crop((6 * 32, 4 * 32, 7 * 32, 5 * 32))
    cliff_left = c3.crop((5 * 32, 4 * 32, 6 * 32, 5 * 32))
    cliff_right = c3.crop((7 * 32, 4 * 32, 8 * 32, 5 * 32))
    for i in range(4):
        tile = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
        backing = cliff_left if i == 0 else (cliff_right if i == 2 else cliff_mid)
        tile.alpha_composite(backing, (0, 0))
        tile.alpha_composite(elev.crop((i * 32, stair_src_y, (i + 1) * 32, stair_src_y + 32)), (0, 0))
        terrain.alpha_composite(tile, (i * 32, 192))

    # Dark stream water background tiles at (x=128..160, y=192..224 -> cols 8..9, rows 12..13)
    dark_water = water_bg.copy()
    wpx = dark_water.load()
    for wy in range(dark_water.height):
        for wx in range(dark_water.width):
            r, g, b, a = wpx[wx, wy]
            wpx[wx, wy] = (int(r * 0.72), int(g * 0.78), int(b * 0.85), a)
    terrain.alpha_composite(dark_water, (8 * GRID, 12 * GRID))

    # 3-row tall wooden horizontal bridge (6 cols x 3 rows = 96x48 px) at cols 10..15, rows 12..14
    bridge_top = bridge_all.crop((0, 0, 96, 16))
    bridge_mid = bridge_all.crop((0, 8, 96, 24))
    bridge_bot = bridge_all.crop((0, 16, 96, 32))
    terrain.alpha_composite(bridge_top, (10 * GRID, 12 * GRID))
    terrain.alpha_composite(bridge_mid, (10 * GRID, 13 * GRID))
    terrain.alpha_composite(bridge_bot, (10 * GRID, 14 * GRID))

    # Packed-earth dark forest trail autotile pieces at y=224 (cols 0..7, rows 14..19)
    road_block = tone_dark_forest_earth(flat_half.crop((5 * 32, 0, 8 * 32, 3 * 32)))
    terrain.alpha_composite(road_block, (0, 224))

    # Clean 16x16 inner-corner road tiles at x=96..128, y=224..256
    earth_center_16 = road_block.crop((32, 32, 48, 48))
    for idx, (ox, oy) in enumerate([(96, 224), (112, 224), (96, 240), (112, 240)]):
        tile16 = earth_center_16.copy()
        px_tile = tile16.load()
        for yy in range(6):
            for xx in range(6):
                if idx == 0:
                    tx, ty = xx, yy
                elif idx == 1:
                    tx, ty = 15 - xx, yy
                elif idx == 2:
                    tx, ty = xx, 15 - yy
                else:
                    tx, ty = 15 - xx, 15 - yy
                dist = (xx * xx + yy * yy) ** 0.5
                if dist <= 3.0:
                    px_tile[tx, ty] = (0, 0, 0, 0)
                elif dist <= 4.3:
                    px_tile[tx, ty] = (20, 30, 24, 255)
        terrain.alpha_composite(tile16, (ox, oy))

    terrain.save(TERRAIN_ATLAS_PATH)

    # --- 2. Props Atlas (640 x 512 = 40 cols x 32 rows of 16x16) ---
    props_w, props_h = 640, 512
    props = Image.new("RGBA", (props_w, props_h), (0, 0, 0, 0))
    prop_rects: dict[str, tuple[int, int, int, int]] = {}

    def place_prop(name: str, im: Image.Image, gx: int, gy: int) -> None:
        w_cells = (im.width + GRID - 1) // GRID
        h_cells = (im.height + GRID - 1) // GRID
        props.alpha_composite(im, (gx * GRID, gy * GRID))
        prop_rects[name] = (gx, gy, w_cells, h_cells)

    # Temple Gatehouse & Watchpost Ruins (0.5x scale)
    castle_purple = resize_half(
        Image.open(FREE_PACK / "Buildings/Purple Buildings/Castle.png").convert("RGBA")
    )
    tower_purple = resize_half(
        Image.open(FREE_PACK / "Buildings/Purple Buildings/Tower.png").convert("RGBA")
    )
    tower_destroyed = resize_half(
        Image.open(UPDATE_010 / "Factions/Knights/Buildings/Tower/Tower_Destroyed.png").convert("RGBA")
    ).crop((0, 64, 64, 128))
    house_destroyed = resize_half(
        Image.open(UPDATE_010 / "Factions/Knights/Buildings/House/House_Destroyed.png").convert("RGBA")
    ).crop((0, 32, 64, 96))
    goblin_house_ruin = resize_half(
        Image.open(UPDATE_010 / "Factions/Goblins/Buildings/Wood_House/Goblin_House_Destroyed.png").convert("RGBA")
    ).crop((0, 32, 64, 96))
    wood_tower_ruin = resize_half(
        Image.open(UPDATE_010 / "Factions/Goblins/Buildings/Wood_Tower/Wood_Tower_Destroyed.png").convert("RGBA")
    ).crop((0, 32, 128, 96))
    castle_destroyed = resize_half(
        Image.open(UPDATE_010 / "Factions/Knights/Buildings/Castle/Castle_Destroyed.png").convert("RGBA")
    ).crop((0, 64, 160, 128))
    goblin_totem = resize_half(
        Image.open(UPDATE_010 / "Deco/16.png").convert("RGBA")
    )

    place_prop("castle_purple", castle_purple, 0, 0)         # 10x8
    place_prop("tower_purple", tower_purple, 10, 0)          # 4x8
    place_prop("tower_destroyed", tower_destroyed, 14, 0)    # 4x4
    place_prop("house_destroyed", house_destroyed, 18, 0)    # 4x4
    place_prop("goblin_house_ruin", goblin_house_ruin, 22, 0)  # 4x4
    place_prop("wood_tower_ruin", wood_tower_ruin, 26, 0)    # 8x4
    place_prop("goblin_totem", goblin_totem, 34, 0)          # 2x4

    # Trees (frame 0, 0.5x)
    tree1 = resize_half(Image.open(FREE_PACK / "Terrain/Resources/Wood/Trees/Tree1.png").convert("RGBA").crop((0, 0, 192, 256)))
    tree2 = resize_half(Image.open(FREE_PACK / "Terrain/Resources/Wood/Trees/Tree2.png").convert("RGBA").crop((0, 0, 192, 256)))
    tree3 = resize_half(Image.open(FREE_PACK / "Terrain/Resources/Wood/Trees/Tree3.png").convert("RGBA").crop((0, 0, 192, 192)))
    tree4 = resize_half(Image.open(FREE_PACK / "Terrain/Resources/Wood/Trees/Tree4.png").convert("RGBA").crop((0, 0, 192, 192)))

    place_prop("tree1", tree1, 0, 8)    # 6x8
    place_prop("tree2", tree2, 6, 8)    # 6x8
    place_prop("tree3", tree3, 12, 8)   # 6x6
    place_prop("tree4", tree4, 18, 8)   # 6x6
    place_prop("castle_destroyed", castle_destroyed, 24, 8)  # 10x4

    # Bushes (3x3 cells)
    for idx in range(1, 5):
        b_im = Image.open(FREE_PACK / f"Terrain/Decorations/Bushes/Bushe{idx}.png").convert("RGBA").crop((16, 16, 112, 112))
        place_prop(f"bush{idx}", resize_half(b_im), (idx - 1) * 3, 16)

    # Rocks (2x2 cells)
    for idx in range(1, 5):
        r_im = resize_half(Image.open(FREE_PACK / f"Terrain/Decorations/Rocks/Rock{idx}.png").convert("RGBA"))
        place_prop(f"rock{idx}", r_im, 12 + (idx - 1) * 2, 16)

    # Stumps 1..4 (2x2 cells)
    for idx in range(1, 5):
        st_im = Image.open(FREE_PACK / f"Terrain/Resources/Wood/Trees/Stump {idx}.png").convert("RGBA").crop((64, 176, 128, 240))
        place_prop(f"stump{idx}", resize_half(st_im), 20 + (idx - 1) * 2, 16)

    # Wood stack & abandoned watchpost tools (2x2 cells)
    wood_res = resize_half(Image.open(FREE_PACK / "Terrain/Resources/Wood/Wood Resource/Wood Resource.png").convert("RGBA"))
    place_prop("wood_stack", wood_res, 28, 16)
    for idx in range(1, 5):
        tl = resize_half(Image.open(FREE_PACK / f"Terrain/Resources/Tools/Tool_0{idx}.png").convert("RGBA"))
        place_prop(f"tool{idx}", tl, 30 + (idx - 1) * 2, 16)

    # Deco props (mushrooms, forest stones, leafy shrubs, tall ferns, warning bones — NO signposts)
    deco_specs = [
        ("mushroom1", "01.png", 0),
        ("mushroom2", "02.png", 2),
        ("mushroom3", "03.png", 4),
        ("stone1", "04.png", 6),
        ("stone2", "05.png", 8),
        ("stone3", "06.png", 10),
        ("shrub1", "07.png", 12),
        ("shrub2", "08.png", 14),
        ("shrub3", "09.png", 16),
        ("fern1", "10.png", 18),
        ("fern2", "11.png", 20),
        ("bone1", "14.png", 22),
        ("bone2", "15.png", 24),
    ]
    for name, fname, gx in deco_specs:
        im = Image.open(UPDATE_010 / "Deco" / fname).convert("RGBA")
        place_prop(name, resize_half(im), gx, 20)

    props.save(PROPS_ATLAS_PATH)
    return terrain_w // GRID, props_w // GRID, prop_rects


class TileLayerGrid:
    def __init__(self, sheet_cols: int) -> None:
        self.sheet_cols = sheet_cols
        self.cells: dict[tuple[int, int], tuple[int, int, int]] = {}

    def set(self, col: int, row: int, src_c: int, src_r: int, flip: int = 0) -> None:
        if 0 <= col < COLS and 0 <= row < ROWS:
            self.cells[(col, row)] = (src_c, src_r, flip)

    def stamp_non_empty(
        self,
        atlas: Image.Image,
        dest_col: int,
        dest_row: int,
        src_col: int,
        src_row: int,
        w_cells: int,
        h_cells: int,
    ) -> None:
        for dr in range(h_cells):
            for dc in range(w_cells):
                sx = (src_col + dc) * GRID
                sy = (src_row + dr) * GRID
                cell_im = atlas.crop((sx, sy, sx + GRID, sy + GRID))
                if cell_im.getbbox() is not None:
                    self.set(dest_col + dc, dest_row + dr, src_col + dc, src_row + dr)

    def export(self) -> list[dict]:
        return [
            {
                "px": [c * GRID, r * GRID],
                "src": [sc * GRID, sr * GRID],
                "f": f,
                "t": sr * self.sheet_cols + sc,
            }
            for (c, r), (sc, sr, f) in sorted(
                self.cells.items(), key=lambda item: (item[0][1], item[0][0])
            )
        ]


def build_west_late_night_level() -> dict:
    terrain_cols, props_cols, prop_rects = build_atlases()
    terrain_img = Image.open(TERRAIN_ATLAS_PATH).convert("RGBA")
    props_img = Image.open(PROPS_ATLAS_PATH).convert("RGBA")

    # Collision grid: 0 = walkable, 1 = solid wall/trunk/cliff/rock, 2 = water
    col_grid = [[0 for _ in range(COLS)] for _ in range(ROWS)]
    water_mask = [[False for _ in range(COLS)] for _ in range(ROWS)]
    bridge_mask = [[False for _ in range(COLS)] for _ in range(ROWS)]

    def set_solid_rect(c0: int, r0: int, c1: int, r1: int) -> None:
        for r in range(r0, r1 + 1):
            for c in range(c0, c1 + 1):
                if 0 <= c < COLS and 0 <= r < ROWS:
                    col_grid[r][c] = 1

    def set_walk_rect(c0: int, r0: int, c1: int, r1: int) -> None:
        for r in range(r0, r1 + 1):
            for c in range(c0, c1 + 1):
                if 0 <= c < COLS and 0 <= r < ROWS:
                    col_grid[r][c] = 0

    floor_layer = TileLayerGrid(terrain_cols)
    road_layer = TileLayerGrid(terrain_cols)
    cliff_layer = TileLayerGrid(terrain_cols)
    decor_layer = TileLayerGrid(props_cols)
    struct_base_layer = TileLayerGrid(props_cols)
    overhead_struct_layer = TileLayerGrid(props_cols)

    # --- 1. BASE FOREST GRASS FLOOR (Tilemap_color3 everywhere) ---
    for r in range(ROWS):
        for c in range(COLS):
            sc = 2 + (c % 2)
            sr = 2 + (r % 2)
            floor_layer.set(c, r, sc, sr)

    # Deterministic subtle grass tuft accents across open forest floor
    for r in range(5, ROWS - 5, 5):
        shift = (r // 5) % 3
        for c in range(5 + shift * 2, COLS - 6, 7):
            if ((c + r) % 2) == 0:
                floor_layer.set(c, r, 18 + (c % 2), (c + r) % 4)

    # --- 2. SHADOWBROOK STREAM (cols 178..181) WITH TWIN WOODEN BRIDGES ---
    # Separates the quiet eastern half from the goblin-overrun western woods & Temple approach
    for r in range(ROWS):
        for c in range(178, 182):
            water_mask[r][c] = True
            col_grid[r][c] = 2
            floor_layer.set(c, r, 8 + (c % 2), 12 + (r % 2))
        # West bank grass edge faces right (Tilemap_color3 col 5, rows 2..3)
        floor_layer.set(177, r, 5, 2 + (r % 2))
        # East bank grass edge faces left (Tilemap_color3 col 0, rows 2..3)
        floor_layer.set(182, r, 0, 2 + (r % 2))

    def place_bridge(start_col: int, start_row: int) -> None:
        cliff_layer.stamp_non_empty(terrain_img, start_col, start_row, 10, 12, 6, 3)
        for br in range(start_row, start_row + 3):
            for bc in range(start_col, start_col + 6):
                bridge_mask[br][bc] = True
                col_grid[br][bc] = 0

    place_bridge(177, 12)  # North Bridge aligned with North Trail (rows 12..14)
    place_bridge(177, 28)  # South Bridge aligned with South Trail (rows 28..30)

    # --- 3. ELEVATED TIER-2 FOREST & ANCIENT TEMPLE CLIFF TERRACES ---
    # 1) Eastern Overlook Ridge (Zone 2: cols 226..241, rows 4..9 -> bx 113..120, by 2..4)
    # 2) Ancient Temple Bastion Bluff (Zone 6: cols 10..31, rows 4..11 -> bx 5..15, by 2..5)
    tier2_blocks = [[False for _ in range(COLS // 2)] for _ in range(ROWS // 2)]
    for by in range(2, 5):  # rows 4..9
        for bx in range(113, 121):  # cols 226..241
            tier2_blocks[by][bx] = True
    for by in range(2, 6):  # rows 4..11
        for bx in range(5, 16):  # cols 10..31
            tier2_blocks[by][bx] = True

    def is_t2(bx: int, by: int) -> bool:
        if 0 <= bx < COLS // 2 and 0 <= by < ROWS // 2:
            return tier2_blocks[by][bx]
        return False

    def stamp_terrain_block(layer: TileLayerGrid, bx: int, by: int, src_bx: int, src_by: int) -> None:
        layer.stamp_non_empty(terrain_img, bx * 2, by * 2, src_bx * 2, src_by * 2, 2, 2)

    for by in range(ROWS // 2):
        for bx in range(COLS // 2):
            if not is_t2(bx, by):
                continue
            up = is_t2(bx, by - 1)
            left = is_t2(bx - 1, by)
            right = is_t2(bx + 1, by)
            sbx, sby = 6, 1
            if not left and not up:
                sbx, sby = 5, 0
            elif not right and not up:
                sbx, sby = 7, 0
            elif not up:
                sbx, sby = 6, 0
            elif not left:
                sbx, sby = 5, 1
            elif not right:
                sbx, sby = 7, 1
            stamp_terrain_block(cliff_layer, bx, by, sbx, sby)
            if not up:
                set_solid_rect(bx * 2, by * 2, bx * 2 + 1, by * 2)
            if not left:
                set_solid_rect(bx * 2, by * 2, bx * 2, by * 2 + 1)
            if not right:
                set_solid_rect(bx * 2 + 1, by * 2, bx * 2 + 1, by * 2 + 1)

    ridge_stairs = {
        (116, 5): 0, (117, 5): 2,  # Eastern Ridge stairs (cols 232..235, rows 10..11)
        (6, 6): 0, (7, 6): 2,      # Temple Bastion West stairs (cols 12..15, rows 12..13)
        (13, 6): 0, (14, 6): 2,    # Temple Bastion East stairs (cols 26..29, rows 12..13)
    }
    for by in range(1, ROWS // 2):
        for bx in range(COLS // 2):
            if is_t2(bx, by) or not is_t2(bx, by - 1):
                continue
            if (bx, by) in ridge_stairs:
                stamp_terrain_block(cliff_layer, bx, by, ridge_stairs[(bx, by)], 6)
                set_walk_rect(bx * 2, by * 2, bx * 2 + 1, by * 2 + 1)
                continue
            left_has_cliff = not is_t2(bx - 1, by) and is_t2(bx - 1, by - 1)
            right_has_cliff = not is_t2(bx + 1, by) and is_t2(bx + 1, by - 1)
            if not left_has_cliff and not is_t2(bx - 1, by):
                sbx = 5
            elif not right_has_cliff and not is_t2(bx + 1, by):
                sbx = 7
            else:
                sbx = 6
            stamp_terrain_block(cliff_layer, bx, by, sbx, 4)
            set_solid_rect(bx * 2, by * 2, bx * 2 + 1, by * 2 + 1)

    # --- 4. INTERCONNECTED DARK FOREST ROAD NETWORK (East -> West) ---
    road_mask = [[False for _ in range(COLS)] for _ in range(ROWS)]

    def pave_rect(c0: int, r0: int, c1: int, r1: int) -> None:
        for r in range(r0, r1 + 1):
            for c in range(c0, c1 + 1):
                if 0 <= c < COLS and 0 <= r < ROWS:
                    road_mask[r][c] = True

    # Zone 1: Safe Eastern Forest Entry Trail (cols 270..299, rows 20..23) + Fork Crossroads
    pave_rect(270, 20, 299, 23)
    pave_rect(270, 12, 274, 30)
    # Quiet Southern Mossy Clearing Spur (no monsters)
    pave_rect(254, 28, 261, 32)

    # Zone 2: North Trail (cols 183..274, rows 12..14) & South Trail (cols 183..274, rows 28..30)
    pave_rect(183, 12, 274, 14)
    pave_rect(183, 28, 274, 30)
    # Eastern Ridge staircase spur + overlook path (cols 232..235, rows 7..12)
    pave_rect(232, 7, 235, 12)
    # North Slime clearing spur & Spider clearing spur + Cross-Connector A
    pave_rect(238, 12, 246, 17)
    pave_rect(220, 13, 223, 29)
    pave_rect(200, 22, 211, 29)

    # Zone 3: Post-Brook Trails & Cross-Connector B (cols 163..176)
    pave_rect(163, 12, 176, 14)
    pave_rect(163, 28, 176, 30)
    pave_rect(164, 13, 167, 29)

    # Zone 4: Smashed Western Watchpost Plaza (middle of map: cols 132..164)
    pave_rect(132, 12, 164, 14)  # North outer trail
    pave_rect(132, 28, 164, 30)  # South outer trail
    pave_rect(160, 13, 163, 29)  # East watchpost perimeter road
    pave_rect(132, 13, 135, 29)  # West watchpost perimeter road
    pave_rect(134, 19, 162, 22)  # Central east-west avenue
    pave_rect(138, 19, 159, 25)  # Smashed Watchpost Central Courtyard

    # Zone 5: Corrupted Goblin Woods & Outpost Ruins (cols 42..132)
    pave_rect(42, 12, 132, 14)   # North Goblin Trail
    pave_rect(42, 28, 132, 30)   # South Goblin Trail
    pave_rect(42, 19, 132, 22)   # Central Goblin Road & Western Approach
    pave_rect(116, 11, 124, 16)  # North Goblin Ambush Clearing
    pave_rect(108, 13, 111, 29)  # Cross-Connector C
    pave_rect(86, 19, 98, 23)    # Goblin Camp Ruins Plaza (cleanly separated from ruins at rows 15..18)
    pave_rect(76, 13, 79, 29)    # Cross-Connector D
    pave_rect(53, 18, 63, 24)    # Western Approach Goblin Clearing

    # Zone 6: Grand Ancient Temple Forecourt & Gateway into Ancient Temple (cols 0..46)
    pave_rect(42, 12, 46, 30)    # Forecourt entrance crossroads
    pave_rect(11, 16, 44, 25)    # Grand Temple Forecourt Plaza
    pave_rect(12, 14, 15, 16)    # West Temple Staircase approach
    pave_rect(26, 14, 29, 16)    # East Temple Staircase approach
    pave_rect(12, 10, 29, 11)    # Tier-2 Temple Bastion balcony in front of Purple Castle
    pave_rect(0, 19, 12, 22)     # Grand Western Gateway Path between Twin Towers into Ancient Temple!

    def has_road(c: int, r: int) -> bool:
        if 0 <= c < COLS and 0 <= r < ROWS:
            return road_mask[r][c]
        return True

    for r in range(ROWS):
        for c in range(COLS):
            if not road_mask[r][c] or water_mask[r][c] or bridge_mask[r][c]:
                continue
            bx, by = c // 2, r // 2
            if (bx, by) in ridge_stairs:
                continue

            u = has_road(c, r - 1) and not water_mask[r - 1][c] if r > 0 else True
            d = has_road(c, r + 1) and not water_mask[r + 1][c] if r + 1 < ROWS else True
            l = has_road(c - 1, r) and not water_mask[r][c - 1] if c > 0 else True
            ri = has_road(c + 1, r) and not water_mask[r][c + 1] if c + 1 < COLS else True

            if not u and not l:
                sc, sr = 0, 14
            elif not u and not ri:
                sc, sr = 5, 14
            elif not d and not l:
                sc, sr = 0, 19
            elif not d and not ri:
                sc, sr = 5, 19
            elif not u:
                sc, sr = 2 + (c % 2), 14
            elif not d:
                sc, sr = 2 + (c % 2), 19
            elif not l:
                sc, sr = 0, 16 + (r % 2)
            elif not ri:
                sc, sr = 5, 16 + (r % 2)
            else:
                ul = has_road(c - 1, r - 1)
                ur = has_road(c + 1, r - 1)
                dl = has_road(c - 1, r + 1)
                dr = has_road(c + 1, r + 1)
                if not ul:
                    sc, sr = 6, 14
                elif not ur:
                    sc, sr = 7, 14
                elif not dl:
                    sc, sr = 6, 15
                elif not dr:
                    sc, sr = 7, 15
                else:
                    sc, sr = 2 + (c % 2), 16 + (r % 2)

            target = cliff_layer if is_t2(bx, by) else road_layer
            target.set(c, r, sc, sr)

    # --- 5. RUINED WATCHPOST, TEMPLE GATEWAY STRUCTURES & LOGICAL DECOR PROPS ---
    def place_structure(
        prop_name: str,
        dest_col: int,
        dest_row: int,
        solid_top_offset: int,
        solid_rows: int,
    ) -> None:
        sx, sy, w_cells, h_cells = prop_rects[prop_name]
        split_row = h_cells - solid_rows
        if split_row > 0:
            overhead_struct_layer.stamp_non_empty(
                props_img, dest_col, dest_row, sx, sy, w_cells, split_row
            )
        struct_base_layer.stamp_non_empty(
            props_img,
            dest_col,
            dest_row + split_row,
            sx,
            sy + split_row,
            w_cells,
            solid_rows,
        )
        set_solid_rect(
            dest_col,
            dest_row + solid_top_offset,
            dest_col + w_cells - 1,
            dest_row + h_cells - 2,
        )

    def place_deco(prop_name: str, dest_col: int, dest_row: int, solid: bool = False) -> None:
        sx, sy, w_cells, h_cells = prop_rects[prop_name]
        decor_layer.stamp_non_empty(props_img, dest_col, dest_row, sx, sy, w_cells, h_cells)
        if solid:
            set_solid_rect(dest_col, dest_row, dest_col + w_cells - 1, dest_row + h_cells - 1)

    # Zone 4: Guard Gareth's Smashed Western Watchpost (Tower_Destroyed + House_Destroyed + dropped tools)
    place_structure("tower_destroyed", 141, 15, solid_top_offset=1, solid_rows=3)
    place_structure("house_destroyed", 152, 15, solid_top_offset=1, solid_rows=3)

    # Zone 5: Corrupted Goblin Camp Ruins
    place_structure("goblin_house_ruin", 88, 15, solid_top_offset=1, solid_rows=3)
    place_structure("wood_tower_ruin", 89, 24, solid_top_offset=1, solid_rows=3)

    # Zone 6: Ancient Temple Gatehouse (Elevated Purple Castle + Twin Purple Gate Towers + Ruined Curtain)
    place_structure("castle_purple", 16, 3, solid_top_offset=4, solid_rows=4)
    place_structure("tower_purple", 4, 11, solid_top_offset=4, solid_rows=4)
    place_structure("tower_purple", 4, 23, solid_top_offset=4, solid_rows=4)
    place_structure("castle_destroyed", 19, 27, solid_top_offset=1, solid_rows=3)

    # Goblin skull warning totems framing Zone 5 Goblin Camp & Zone 6 Temple Forecourt (cleanly on grass)
    for tc, tr in [(84, 15), (99, 15), (39, 12), (15, 26), (31, 26)]:
        place_structure("goblin_totem", tc, tr, solid_top_offset=2, solid_rows=2)

    # Solid decorative rocks, stumps, and wood stacks along clearings & borders
    solid_rocks = [
        ("rock1", 289, 18), ("rock2", 281, 25), ("rock3", 256, 15), ("rock4", 248, 26),
        ("rock1", 216, 15), ("rock2", 213, 25), ("rock3", 184, 16), ("rock4", 184, 25),
        ("rock1", 171, 15), ("rock2", 170, 25), ("rock3", 137, 16), ("rock4", 156, 26),
        ("rock1", 113, 16), ("rock2", 103, 25), ("rock3", 68, 15), ("rock4", 68, 26),
        # Temple Forecourt outer rim rocks & NW nook
        ("rock1", 10, 14), ("rock2", 31, 14), ("rock3", 11, 27), ("rock4", 35, 27),
        ("stump1", 7, 9),
    ]
    for name, c, r in solid_rocks:
        place_deco(name, c, r, solid=True)

    # Lumber stumps, wood stacks, and abandoned watchpost tools
    for name, c, r in [
        ("stump1", 236, 7), ("rock1", 228, 7),
        ("stump2", 251, 31), ("wood_stack", 263, 31),
        ("stump3", 145, 26), ("wood_stack", 150, 26),
        ("stump4", 84, 25), ("wood_stack", 98, 24),
    ]:
        place_deco(name, c, r, solid=True)

    # Walkable dropped guard watchpost tools & ground flora
    walkable_decors = [
        ("tool1", 144, 19), ("tool3", 152, 22), ("tool4", 146, 23),
        ("mushroom1", 292, 19), ("fern1", 284, 24), ("shrub1", 276, 19), ("mushroom2", 264, 14),
        ("stone1", 258, 30), ("fern2", 249, 27), ("mushroom2", 230, 8), ("fern1", 238, 8),
        ("mushroom3", 225, 22), ("shrub2", 215, 29), ("fern1", 196, 15), ("stone2", 192, 27),
        ("mushroom1", 168, 20), ("shrub3", 157, 19), ("fern2", 141, 21), ("stone3", 136, 25),
        ("mushroom2", 125, 16), ("fern1", 104, 15), ("shrub1", 82, 20), ("mushroom3", 65, 23),
        ("stone1", 49, 15), ("fern2", 47, 26),
        # Warning bones & temple pebbles in Forecourt (clear of walkways and totems)
        ("bone1", 36, 17), ("bone2", 36, 24), ("bone1", 18, 24), ("bone2", 34, 24),
        ("stone2", 13, 11), ("stone3", 28, 11),
    ]
    for name, c, r in walkable_decors:
        place_deco(name, c, r, solid=False)

    # Bushes flanking East Gate, bridges, Watchpost Plaza, and Forecourt entrance (center tile solid)
    for name, c, r in [
        ("bush1", 294, 17), ("bush2", 294, 24),
        ("bush3", 183, 11), ("bush4", 183, 15), ("bush1", 183, 27), ("bush2", 183, 31),
        ("bush3", 174, 11), ("bush4", 174, 15), ("bush1", 174, 27), ("bush2", 174, 31),
        ("bush1", 137, 25), ("bush3", 159, 15),
        ("bush4", 44, 16), ("bush2", 44, 23),
    ]:
        place_deco(name, c, r, solid=False)
        set_solid_rect(c + 1, r + 1, c + 1, r + 1)

    # --- 6. ENTITIES (defined early so tree planner guarantees clean clearance around every entity) ---
    player_spawn = (296 * GRID, 21 * GRID)  # (4736, 336) near East Gate from Shivering Candle

    portals = [
        (
            "to_village",
            "shivering_candle",
            "to_west",
            "Shivering Candle Village",
            (COLS - 1) * GRID,
            20 * GRID,
            16,
            64,
            296 * GRID,
            21 * GRID,
        ),
        (
            "to_temple",
            "ancient_temple",
            "to_west",
            "Ancient Temple",
            0,
            19 * GRID,
            16,
            64,
            3 * GRID,
            20 * GRID,
        ),
    ]

    # Guard Gareth's Smashed Western Watchpost QuestObject (MQ3) near center of map
    quest_objects = [
        (
            "guard-post-ruin",
            "MQ3",
            "object-guard-post-ruin",
            "Ruined Watchpost",
            148 * GRID,
            20 * GRID,
            24,
            24,
        ),
    ]

    # Violet Eternal Torch right outside the Ancient Temple Gate (purified after Warlordz / MQ7)
    eternal_torch = ("temple-gate-torch", "MQ7", "purple", 10 * GRID, 18 * GRID)

    # Monster zones: ZERO monsters in cols 246..299 (y-independent >850px from spawn) so player explores quietly first!
    # Also ZERO monsters inside Temple Forecourt (cols 0..44) so returning from Ancient Temple is safe.
    # Existing packs are preserved intact; new monsters are scattered across trails & clearings (84 total).
    monster_zones = [
        ("green-slime", 3, 56, False, 242 * GRID, 14 * GRID),
        ("spider", 3, 56, False, 205 * GRID, 26 * GRID),
        ("corrupted-goblin", 3, 56, False, 161 * GRID, 29 * GRID),
        ("corrupted-goblin", 4, 64, False, 120 * GRID, 13 * GRID),
        ("corrupted-goblin", 4, 64, False, 92 * GRID, 20 * GRID),
        ("corrupted-goblin", 4, 64, False, 58 * GRID, 21 * GRID),
        ("green-slime", 2, 48, False, 234 * GRID, 29 * GRID),
        ("green-slime", 1, 44, False, 222 * GRID, 19 * GRID),
        ("spider", 2, 48, False, 198 * GRID, 13 * GRID),
        ("spider", 1, 44, False, 166 * GRID, 15 * GRID),
        ("corrupted-goblin", 2, 48, False, 146 * GRID, 13 * GRID),
        ("corrupted-goblin", 2, 48, False, 146 * GRID, 29 * GRID),
        ("corrupted-goblin", 2, 48, False, 134 * GRID, 20 * GRID),
        ("corrupted-goblin", 2, 48, False, 110 * GRID, 22 * GRID),
        ("corrupted-goblin", 2, 48, False, 102 * GRID, 29 * GRID),
        ("corrupted-goblin", 2, 48, False, 82 * GRID, 13 * GRID),
        ("corrupted-goblin", 2, 48, False, 78 * GRID, 25 * GRID),
        ("corrupted-goblin", 1, 44, False, 52 * GRID, 13 * GRID),
        ("green-slime", 2, 48, False, 211 * GRID, 12 * GRID),
        ("spider", 2, 48, False, 183 * GRID, 30 * GRID),
        ("green-slime", 2, 48, False, 217 * GRID, 30 * GRID),
        ("spider", 2, 48, False, 183 * GRID, 12 * GRID),
        ("green-slime", 2, 48, False, 231 * GRID, 12 * GRID),
        ("spider", 2, 48, False, 194 * GRID, 28 * GRID),
        ("corrupted-goblin", 2, 48, False, 46 * GRID, 30 * GRID),
        ("corrupted-goblin", 2, 48, False, 123 * GRID, 30 * GRID),
        ("corrupted-goblin", 2, 48, False, 68 * GRID, 12 * GRID),
        ("corrupted-goblin", 2, 48, False, 102 * GRID, 12 * GRID),
        ("corrupted-goblin", 2, 48, False, 67 * GRID, 30 * GRID),
        ("corrupted-goblin", 2, 48, False, 155 * GRID, 19 * GRID),
        ("corrupted-goblin", 2, 48, False, 88 * GRID, 30 * GRID),
        ("corrupted-goblin", 2, 48, False, 135 * GRID, 30 * GRID),
        ("corrupted-goblin", 2, 48, False, 46 * GRID, 20 * GRID),
        ("corrupted-goblin", 2, 48, False, 56 * GRID, 30 * GRID),
        ("corrupted-goblin", 2, 48, False, 69 * GRID, 21 * GRID),
        ("corrupted-goblin", 2, 48, False, 125 * GRID, 21 * GRID),
        ("corrupted-goblin", 2, 48, False, 129 * GRID, 12 * GRID),
        ("corrupted-goblin", 2, 48, False, 111 * GRID, 12 * GRID),
        ("corrupted-goblin", 2, 48, False, 114 * GRID, 30 * GRID),
    ]

    # Reserve clear zones around entities, portals, stairs, ruins, and combat pockets
    entity_reserved: set[tuple[int, int]] = set()

    def reserve_rect(c0: int, r0: int, c1: int, r1: int) -> None:
        for rr in range(r0, r1 + 1):
            for cc in range(c0, c1 + 1):
                entity_reserved.add((cc, rr))

    reserve_rect(COLS - 10, 17, COLS - 1, 25)  # East gate + spawn safety
    reserve_rect(0, 14, 42, 27)                # Grand Ancient Temple Forecourt & Gateway safety
    reserve_rect(10, 3, 31, 15)                # Temple Bastion Bluff + Twin Staircases
    reserve_rect(3, 10, 8, 30)                 # Twin Purple Gate Towers clearance
    reserve_rect(18, 26, 30, 31)               # Castle_Destroyed Forecourt ruin clearance
    reserve_rect(87, 15, 92, 19)               # Goblin House Ruin clearance
    reserve_rect(88, 24, 97, 28)               # Wood Tower Ruin clearance
    reserve_rect(250, 30, 265, 33)             # Southern Mossy Clearing Spur props clearance
    for _, _, _, _, qx, qy, qw, qh in quest_objects:
        qc0, qr0 = qx // GRID, qy // GRID
        qc1, qr1 = (qx + qw - 1) // GRID, (qy + qh - 1) // GRID
        reserve_rect(qc0 - 2, qr0 - 2, qc1 + 2, qr1 + 2)
    tc_et, tr_et = eternal_torch[3] // GRID, eternal_torch[4] // GRID
    reserve_rect(tc_et - 2, tr_et - 2, tc_et + 2, tr_et + 2)
    for _, _, _, _, mx, my in monster_zones:
        mc, mr = mx // GRID, my // GRID
        reserve_rect(mc - 4, mr - 3, mc + 4, mr + 3)

    # --- 7. LOGICALLY PLACED, DENSE FOREST TREES (Y-sorted & deduplicated) ---
    # Solid outer perimeter walls (leaving East Gate rows 20..23 & West Temple Gate rows 19..22 open)
    set_solid_rect(0, 0, COLS - 1, 3)               # Top forest border
    set_solid_rect(0, ROWS - 4, COLS - 1, ROWS - 1) # Bottom forest border
    set_solid_rect(0, 0, 2, ROWS - 1)               # Left border
    set_solid_rect(COLS - 3, 0, COLS - 1, ROWS - 1) # Right border
    set_walk_rect(COLS - 5, 20, COLS - 1, 23)       # Clean East Gate opening!
    set_walk_rect(0, 19, 4, 22)                     # Clean West Temple Gate opening!

    tree_kinds = ["tree1", "tree2", "tree3", "tree4"]
    tree_placements: list[tuple[int, int, str]] = []
    placed_trunks: set[tuple[int, int]] = set()

    def can_place_interior_tree(tc: int, tr: int) -> bool:
        if not (4 <= tc <= COLS - 5 and 5 <= tr <= ROWS - 5):
            return False
        # Keep 1-tile clearance around water, bridges, cliffs, structures, and reserved entity pockets
        for rr in range(tr - 2, tr + 2):
            for cc in range(tc - 1, tc + 3):
                if not (0 <= cc < COLS and 0 <= rr < ROWS):
                    return False
                if water_mask[rr][cc] or bridge_mask[rr][cc]:
                    return False
                if (cc, rr) in entity_reserved:
                    return False
                if (cc, rr) in struct_base_layer.cells or (cc, rr) in overhead_struct_layer.cells:
                    return False
                bx, by = cc // 2, rr // 2
                if is_t2(bx, by) or (bx, by) in ridge_stairs:
                    return False
        # Keep 1-tile grass buffer south of horizontal roads so canopies do not bury the path
        for cc in range(tc - 1, tc + 3):
            if tr - 2 >= 0 and road_mask[tr - 2][cc]:
                return False
        # Keep trunk (tc..tc+1, tr-1..tr) clear of roads, solid props, and decor
        for rr in range(tr - 1, tr + 1):
            for cc in range(tc, tc + 2):
                if road_mask[rr][cc] or col_grid[rr][cc] != 0:
                    return False
                if (cc, rr) in decor_layer.cells:
                    return False
        # Prevent overlapping trunks while maintaining dense forest canopies
        for p_tc, p_tr in placed_trunks:
            dc = abs(p_tc - tc)
            dr = abs(p_tr - tr)
            if dr <= 1 and dc <= 2:
                return False
            if dr == 2 and dc <= 1:
                return False
        return True

    def pick_tree_kind(tc: int, tr: int) -> str:
        # Use shorter 6x6 trees just south of roads so canopies frame trails without hiding the player
        near_north_road = any(
            road_mask[rr][cc]
            for rr in range(max(0, tr - 4), tr)
            for cc in range(max(0, tc - 1), min(COLS, tc + 3))
        )
        if near_north_road:
            return tree_kinds[2 + (((tc // 2) + (tr // 2)) % 2)]
        if 132 <= tc <= 165:
            return tree_kinds[2 + ((tc // 2 + tr // 2) % 2)]
        if (tc * 7 + tr * 11) % 5 == 0:
            return tree_kinds[2 + (((tc // 2) + (tr // 2)) % 2)]
        return tree_kinds[(tc // 2 + tr // 2) % 2]

    def add_tree(tc: int, tr: int, kind: str) -> None:
        tree_placements.append((tc, tr, kind))
        placed_trunks.add((tc, tr))
        set_solid_rect(tc, tr - 1, tc + 1, tr)

    # A) Perimeter Forest Wall (rhythmic staggered double row on all 4 sides, avoiding portals & Tier-2 ridges)
    for c in range(3, COLS - 4, 4):
        if not (176 <= c <= 182):
            add_tree(c, 2, tree_kinds[(c // 4) % 2])
            if not (224 <= c <= 242) and not (8 <= c <= 33):
                add_tree(c + 1, 4, tree_kinds[(c // 4 + 1) % 2])
        if not (176 <= c <= 182):
            add_tree(c, 38, tree_kinds[(c // 4 + 1) % 2])
            add_tree(c + 1, 40, tree_kinds[(c // 4) % 2])

    for r in range(6, ROWS - 5, 4):
        if not (12 <= r <= 30):
            add_tree(1, r, tree_kinds[(r // 4) % 2])
        if not (16 <= r <= 27):
            add_tree(COLS - 3, r, tree_kinds[(r // 4 + 1) % 2])
            add_tree(COLS - 5, r + 2, tree_kinds[(r // 4) % 2])

    # B) Dense Staggered Interior Forest Grid across all green clearings
    for row_idx, r in enumerate(range(6, ROWS - 4, 2)):
        stagger = 2 if (row_idx % 2 == 0) else 0
        for c in range(4 + stagger, COLS - 5, 4):
            if can_place_interior_tree(c, r):
                add_tree(c, r, pick_tree_kind(c, r))

    # C) Greedy gap-fill pass for smaller green pockets near road edges, ruins, and glades
    for r in range(5, ROWS - 4):
        for c in range(4, COLS - 5):
            if can_place_interior_tree(c, r):
                add_tree(c, r, pick_tree_kind(c, r))

    # Sort ALL trees top-to-bottom by trunk row so overlapping canopies & trunks composite cleanly
    tree_placements.sort(key=lambda item: (item[1], item[0]))

    trees_canvas = Image.new("RGBA", (WIDTH_PX, HEIGHT_PX), (0, 0, 0, 0))
    overhead_trees_canvas = Image.new("RGBA", (WIDTH_PX, HEIGHT_PX), (0, 0, 0, 0))

    for tc, tr, kind in tree_placements:
        sx, sy, w_cells, h_cells = prop_rects[kind]
        tree_im = props_img.crop((sx * GRID, sy * GRID, (sx + w_cells) * GRID, (sy + h_cells) * GRID))
        dest_x = (tc - 2) * GRID
        dest_y = (tr - (h_cells - 1)) * GRID
        canopy_h_px = (h_cells - 2) * GRID

        canopy_im = tree_im.crop((0, 0, tree_im.width, canopy_h_px))
        trunk_im = tree_im.crop((0, canopy_h_px, tree_im.width, tree_im.height))
        overhead_trees_canvas.alpha_composite(canopy_im, (dest_x, dest_y))
        trees_canvas.alpha_composite(trunk_im, (dest_x, dest_y + canopy_h_px))

    # Deduplicate 16x16 forest cells by raw RGBA bytes so repeated trees stay compact in the atlas
    unique_tiles: dict[bytes, tuple[int, int]] = {}
    ordered_tile_images: list[Image.Image] = []
    forest_placements: list[tuple[str, int, int, int, int]] = []
    forest_cols = 32

    for layer_tag, src_canvas in [("base", trees_canvas), ("over", overhead_trees_canvas)]:
        for r in range(ROWS):
            for c in range(COLS):
                cell_im = src_canvas.crop((c * GRID, r * GRID, (c + 1) * GRID, (r + 1) * GRID))
                if cell_im.getbbox() is None:
                    continue
                key = cell_im.tobytes()
                coords = unique_tiles.get(key)
                if coords is None:
                    idx = len(ordered_tile_images)
                    coords = (idx % forest_cols, idx // forest_cols)
                    unique_tiles[key] = coords
                    ordered_tile_images.append(cell_im)
                forest_placements.append((layer_tag, c, r, coords[0], coords[1]))

    forest_rows = max(1, (len(ordered_tile_images) + forest_cols - 1) // forest_cols)
    forest_atlas = Image.new("RGBA", (forest_cols * GRID, forest_rows * GRID), (0, 0, 0, 0))
    for idx, cell_im in enumerate(ordered_tile_images):
        fc = idx % forest_cols
        fr = idx // forest_cols
        forest_atlas.alpha_composite(cell_im, (fc * GRID, fr * GRID))
    forest_atlas.save(FOREST_ATLAS_PATH)

    trees_layer = TileLayerGrid(forest_cols)
    overhead_trees_layer = TileLayerGrid(forest_cols)
    for layer_tag, c, r, fc, fr in forest_placements:
        if layer_tag == "base":
            trees_layer.set(c, r, fc, fr)
        else:
            overhead_trees_layer.set(c, r, fc, fr)

    # Ensure road/bridge tiles & entity centers remain 100% walkable (except water outside bridges)
    for r in range(ROWS):
        for c in range(COLS):
            if bridge_mask[r][c] or (road_mask[r][c] and not water_mask[r][c]):
                col_grid[r][c] = 0

    for _, _, _, _, qx, qy, qw, qh in quest_objects:
        qc0, qr0 = qx // GRID, qy // GRID
        qc1, qr1 = (qx + qw - 1) // GRID, (qy + qh - 1) // GRID
        set_walk_rect(qc0, qr0, qc1, qr1)
    set_walk_rect(tc_et, tr_et, tc_et, tr_et)
    for _, _, _, _, mx, my in monster_zones:
        mc, mr = mx // GRID, my // GRID
        set_walk_rect(mc - 3, mr - 2, mc + 3, mr + 2)
    set_walk_rect(player_spawn[0] // GRID, player_spawn[1] // GRID, player_spawn[0] // GRID + 1, player_spawn[1] // GRID + 1)

    # Verify BFS reachability from PlayerSpawn & seal any isolated pocket inside border forests
    start_c, start_r = player_spawn[0] // GRID, player_spawn[1] // GRID
    visited = {(start_c, start_r)}
    q = deque([(start_c, start_r)])
    while q:
        cc, rr = q.popleft()
        for dc, dr in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nc, nr = cc + dc, rr + dr
            if 0 <= nc < COLS and 0 <= nr < ROWS and (nc, nr) not in visited and col_grid[nr][nc] == 0:
                visited.add((nc, nr))
                q.append((nc, nr))

    for pid, _, _, _, px, py, pw, ph, lx, ly in portals:
        assert (px // GRID, py // GRID) in visited, f"Portal {pid} unreachable!"
        assert ((px + pw - 1) // GRID, (py + ph - 1) // GRID) in visited, f"Portal {pid} far edge unreachable!"
        assert (lx // GRID, ly // GRID) in visited, f"Portal {pid} landing unreachable!"
    for obj_code, _, _, _, qx, qy, _, _ in quest_objects:
        assert (qx // GRID, qy // GRID) in visited, f"QuestObject {obj_code} unreachable!"
    assert (tc_et, tr_et) in visited, "EternalTorch unreachable!"
    for slug, _, _, _, mx, my in monster_zones:
        assert (mx // GRID, my // GRID) in visited, f"MonsterZone {slug} unreachable!"
        dist_spawn = ((mx - player_spawn[0]) ** 2 + (my - player_spawn[1]) ** 2) ** 0.5
        assert dist_spawn >= 600, f"MonsterZone {slug} at {mx},{my} too close to PlayerSpawn ({dist_spawn:.1f}px)!"

    # Seal any unreachable walkable pocket inside solid grove rings
    for r in range(ROWS):
        for c in range(COLS):
            if col_grid[r][c] == 0 and (c, r) not in visited:
                col_grid[r][c] = 1

    # --- 8. EXPORT ENTITIES & LAYERS ---
    entities = [
        {
            "__identifier": "PlayerSpawn",
            "__grid": [player_spawn[0] // GRID, player_spawn[1] // GRID],
            "px": [player_spawn[0], player_spawn[1]],
            "width": 16,
            "height": 16,
            "fieldInstances": [],
        }
    ]
    for pid, tmap, tpid, label, px, py, w, h, lx, ly in portals:
        entities.append({
            "__identifier": "MapPortal",
            "__grid": [px // GRID, py // GRID],
            "px": [px, py],
            "width": w,
            "height": h,
            "fieldInstances": [
                {"__identifier": "portalId", "__type": "String", "__value": pid},
                {"__identifier": "targetMap", "__type": "String", "__value": tmap},
                {"__identifier": "targetPortalId", "__type": "String", "__value": tpid},
                {"__identifier": "label", "__type": "String", "__value": label},
                {"__identifier": "landingX", "__type": "Int", "__value": lx},
                {"__identifier": "landingY", "__type": "Int", "__value": ly},
            ],
        })
    for slug, count, radius_px, is_boss, mx, my in monster_zones:
        size = 48 if is_boss else 32
        entities.append({
            "__identifier": "MonsterZone",
            "__grid": [mx // GRID, my // GRID],
            "px": [mx, my],
            "width": size,
            "height": size,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": slug},
                {"__identifier": "count", "__type": "Int", "__value": count},
                {"__identifier": "radiusPx", "__type": "Int", "__value": radius_px},
                {"__identifier": "isBoss", "__type": "Bool", "__value": is_boss},
            ],
        })
    for obj_code, quest_code, sprite_key, label, qx, qy, qw, qh in quest_objects:
        entities.append({
            "__identifier": "QuestObject",
            "__grid": [qx // GRID, qy // GRID],
            "px": [qx, qy],
            "width": qw,
            "height": qh,
            "fieldInstances": [
                {"__identifier": "objectCode", "__type": "String", "__value": obj_code},
                {"__identifier": "questCode", "__type": "String", "__value": quest_code},
                {"__identifier": "spriteKey", "__type": "String", "__value": sprite_key},
                {"__identifier": "label", "__type": "String", "__value": label},
            ],
        })
    entities.append({
        "__identifier": "EternalTorch",
        "__grid": [eternal_torch[3] // GRID, eternal_torch[4] // GRID],
        "px": [eternal_torch[3], eternal_torch[4]],
        "width": 16,
        "height": 16,
        "fieldInstances": [
            {"__identifier": "torchId", "__type": "String", "__value": eternal_torch[0]},
            {"__identifier": "purifiedByQuest", "__type": "String", "__value": eternal_torch[1]},
            {"__identifier": "defaultColor", "__type": "String", "__value": eternal_torch[2]},
        ],
    })

    def tile_layer(name: str, tileset_uid: int | None, tiles: list[dict]) -> dict:
        return {
            "__identifier": name,
            "__type": "Tiles",
            "__cWid": COLS,
            "__cHei": ROWS,
            "__gridSize": GRID,
            "__tilesetDefUid": tileset_uid,
            "intGridCsv": [],
            "gridTiles": tiles,
            "entityInstances": [],
        }

    layer_instances = [
        {
            "__identifier": "Entities",
            "__type": "Entities",
            "__cWid": COLS,
            "__cHei": ROWS,
            "__gridSize": GRID,
            "__tilesetDefUid": None,
            "intGridCsv": [],
            "gridTiles": [],
            "entityInstances": entities,
        },
        tile_layer("OverheadTrees", FOREST_TILESET_UID, overhead_trees_layer.export()),
        tile_layer("OverheadStructures", PROPS_TILESET_UID, overhead_struct_layer.export()),
        tile_layer("Trees", FOREST_TILESET_UID, trees_layer.export()),
        tile_layer("StructuresBase", PROPS_TILESET_UID, struct_base_layer.export()),
        tile_layer("DecorGround", PROPS_TILESET_UID, decor_layer.export()),
        tile_layer("Cliffs", TERRAIN_TILESET_UID, cliff_layer.export()),
        tile_layer("Roads", TERRAIN_TILESET_UID, road_layer.export()),
        tile_layer("Floor", TERRAIN_TILESET_UID, floor_layer.export()),
        {
            "__identifier": "Collisions",
            "__type": "IntGrid",
            "__cWid": COLS,
            "__cHei": ROWS,
            "__gridSize": GRID,
            "__tilesetDefUid": None,
            "intGridCsv": [cell for row in col_grid for cell in row],
            "gridTiles": [],
            "entityInstances": [],
        },
    ]

    print(f"Placed {len(tree_placements)} trees ({len(ordered_tile_images)} unique forest tiles).")
    return {
        "identifier": "west_late_night",
        "uid": 1004,
        "worldX": -WIDTH_PX,
        "worldY": 0,
        "pxWid": WIDTH_PX,
        "pxHei": HEIGHT_PX,
        "bgColor": "#0c110d",
        "layerInstances": layer_instances,
    }


def render_preview(
    level: dict,
    out_path: Path,
    show_collision: bool = False,
    apply_dark_veil: bool = False,
) -> None:
    terrain_img = Image.open(TERRAIN_ATLAS_PATH).convert("RGBA")
    props_img = Image.open(PROPS_ATLAS_PATH).convert("RGBA")
    forest_img = Image.open(FOREST_ATLAS_PATH).convert("RGBA")
    tileset_imgs = {
        TERRAIN_TILESET_UID: terrain_img,
        PROPS_TILESET_UID: props_img,
        FOREST_TILESET_UID: forest_img,
    }

    canvas = Image.new("RGBA", (WIDTH_PX, HEIGHT_PX), (12, 17, 13, 255))
    for layer in reversed(level["layerInstances"]):
        if layer["__type"] != "Tiles":
            continue
        sheet = tileset_imgs.get(layer["__tilesetDefUid"])
        if sheet is None:
            continue
        for tile in layer["gridTiles"]:
            sx, sy = tile["src"]
            px, py = tile["px"]
            crop = sheet.crop((sx, sy, sx + GRID, sy + GRID))
            canvas.alpha_composite(crop, (px, py))

    if apply_dark_veil:
        veil = Image.new("RGBA", (WIDTH_PX, HEIGHT_PX), (0, 0, 0, 128))
        canvas.alpha_composite(veil, (0, 0))

    if show_collision:
        overlay = Image.new("RGBA", (WIDTH_PX, HEIGHT_PX), (0, 0, 0, 0))
        odraw = ImageDraw.Draw(overlay, "RGBA")
        col_layer = next(l for l in level["layerInstances"] if l["__identifier"] == "Collisions")
        for idx, val in enumerate(col_layer["intGridCsv"]):
            if val == 0:
                continue
            c = idx % COLS
            r = idx // COLS
            color = (59, 130, 246, 115) if val == 2 else (239, 68, 68, 105)
            odraw.rectangle([c * GRID, r * GRID, (c + 1) * GRID - 1, (r + 1) * GRID - 1], fill=color)
        canvas.alpha_composite(overlay, (0, 0))

    draw = ImageDraw.Draw(canvas, "RGBA")
    for layer in level["layerInstances"]:
        if layer["__identifier"] == "Entities":
            for ent in layer["entityInstances"]:
                x, y = ent["px"]
                w, h = ent["width"], ent["height"]
                if ent["__identifier"] == "PlayerSpawn":
                    draw.rectangle([x, y, x + 15, y + 15], fill=(34, 197, 94, 220), outline=(255, 255, 255, 255))
                    draw.text((x - 4, y - 10), "SPAWN", fill=(255, 255, 255, 255))
                elif ent["__identifier"] == "MapPortal":
                    pid = next(f["__value"] for f in ent["fieldInstances"] if f["__identifier"] == "portalId")
                    draw.rectangle([x, y, x + w - 1, y + h - 1], fill=(168, 85, 247, 190), outline=(255, 255, 255, 255))
                    draw.text((x, y - 10), pid, fill=(255, 255, 255, 255))
                elif ent["__identifier"] == "QuestObject":
                    code = next(f["__value"] for f in ent["fieldInstances"] if f["__identifier"] == "objectCode")
                    draw.rectangle([x, y, x + w - 1, y + h - 1], fill=(250, 204, 21, 220), outline=(255, 255, 255, 255))
                    draw.text((x - 4, y - 10), code, fill=(255, 255, 255, 255))
                elif ent["__identifier"] == "EternalTorch":
                    draw.rectangle([x, y, x + 15, y + 15], fill=(192, 132, 252, 235), outline=(255, 255, 255, 255))
                    draw.text((x - 4, y - 10), "TORCH", fill=(255, 255, 255, 255))
                elif ent["__identifier"] == "MonsterZone":
                    slug = next(f["__value"] for f in ent["fieldInstances"] if f["__identifier"] == "monsterSlug")
                    fill = (249, 115, 22, 200)
                    draw.rectangle([x, y, x + w - 1, y + h - 1], fill=fill, outline=(255, 255, 255, 255))
                    draw.text((x - 4, y - 10), slug, fill=(255, 255, 255, 255))

    canvas.save(out_path)


def update_world_json(preview_dir: Path | None = None) -> None:
    world = json.loads(WORLD_PATH.read_text(encoding="utf-8"))
    new_level = build_west_late_night_level()

    terrain_img = Image.open(TERRAIN_ATLAS_PATH)
    props_img = Image.open(PROPS_ATLAS_PATH)
    forest_img = Image.open(FOREST_ATLAS_PATH)
    new_defs = {
        TERRAIN_TILESET_UID: {
            "uid": TERRAIN_TILESET_UID,
            "identifier": "TinySwords_WestWoods_Terrain",
            "tileGridSize": GRID,
            "relPath": "/assets/maps/west_late_night_terrain.png",
            "pxWid": terrain_img.width,
            "pxHei": terrain_img.height,
            "customData": [],
        },
        PROPS_TILESET_UID: {
            "uid": PROPS_TILESET_UID,
            "identifier": "TinySwords_WestWoods_Props",
            "tileGridSize": GRID,
            "relPath": "/assets/maps/west_late_night_props.png",
            "pxWid": props_img.width,
            "pxHei": props_img.height,
            "customData": [],
        },
        FOREST_TILESET_UID: {
            "uid": FOREST_TILESET_UID,
            "identifier": "TinySwords_WestWoods_Forest",
            "tileGridSize": GRID,
            "relPath": "/assets/maps/west_late_night_forest.png",
            "pxWid": forest_img.width,
            "pxHei": forest_img.height,
            "customData": [],
        },
    }
    tilesets = [t for t in world["defs"]["tilesets"] if t["uid"] not in new_defs]
    tilesets.extend([
        new_defs[TERRAIN_TILESET_UID],
        new_defs[PROPS_TILESET_UID],
        new_defs[FOREST_TILESET_UID],
    ])
    world["defs"]["tilesets"] = tilesets

    replaced = False
    for idx, lvl in enumerate(world["levels"]):
        if lvl["identifier"] == "west_late_night":
            world["levels"][idx] = new_level
            replaced = True
            break
    if not replaced:
        world["levels"].append(new_level)

    WORLD_PATH.write_text(json.dumps(world, indent=2), encoding="utf-8")

    if preview_dir is not None:
        preview_dir.mkdir(parents=True, exist_ok=True)
        render_preview(new_level, preview_dir / "west_late_night_preview.png", show_collision=False, apply_dark_veil=True)
        render_preview(new_level, preview_dir / "west_late_night_collision.png", show_collision=True, apply_dark_veil=False)


if __name__ == "__main__":
    p_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    update_world_json(p_dir)
    print(f"Updated west_late_night ({WIDTH_PX}x{HEIGHT_PX}) in {WORLD_PATH}")
