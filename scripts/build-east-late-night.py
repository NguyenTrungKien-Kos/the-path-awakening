"""Builds the Tiny Swords `east_late_night` (East Late-Night Woods) level in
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
TERRAIN_ATLAS_PATH = MAPS_DIR / "east_late_night_terrain.png"
PROPS_ATLAS_PATH = MAPS_DIR / "east_late_night_props.png"
FOREST_ATLAS_PATH = MAPS_DIR / "east_late_night_forest.png"

FREE_PACK = ROOT / "public" / "assets" / "Tiny Swords (Free Pack)" / "Tiny Swords (Free Pack)"
UPDATE_010 = ROOT / "public" / "assets" / "Tiny Swords" / "Tiny Swords (Update 010)"

GRID = 16
COLS = 300
ROWS = 42
WIDTH_PX = COLS * GRID    # 4800 px (> 3.1x ancient_temple's 1536 px)
HEIGHT_PX = ROWS * GRID   # 672 px

TERRAIN_TILESET_UID = 7
PROPS_TILESET_UID = 8
FOREST_TILESET_UID = 9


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
    """Builds `east_late_night_terrain.png` and `east_late_night_props.png` at 0.5x scale."""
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

    # Water background tiles at (x=128..160, y=192..224 -> cols 8..9, rows 12..13)
    dark_water = water_bg.copy()
    wpx = dark_water.load()
    for wy in range(dark_water.height):
        for wx in range(dark_water.width):
            r, g, b, a = wpx[wx, wy]
            wpx[wx, wy] = (int(r * 0.72), int(g * 0.78), int(b * 0.85), a)
    terrain.alpha_composite(dark_water, (8 * GRID, 12 * GRID))

    # 3-row tall wooden horizontal bridge (6 cols x 3 rows = 96x48 px) at cols 10..15, rows 12..14
    # Top edge row from Bridge_All row 0, middle planks row repeated cleanly, bottom edge row from Bridge_All row 1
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

    # Destroyed goblin ruins (foreshadowing The Big Wrecker near eastern approach)
    goblin_house_ruin = resize_half(
        Image.open(UPDATE_010 / "Factions/Goblins/Buildings/Wood_House/Goblin_House_Destroyed.png").convert("RGBA")
    )
    wood_tower_ruin = resize_half(
        Image.open(UPDATE_010 / "Factions/Goblins/Buildings/Wood_Tower/Wood_Tower_Destroyed.png").convert("RGBA")
    )
    place_prop("goblin_house_ruin", goblin_house_ruin, 0, 0)  # 4x6
    place_prop("wood_tower_ruin", wood_tower_ruin, 4, 0)      # 8x6

    # Trees (frame 0, 0.5x)
    tree1 = resize_half(Image.open(FREE_PACK / "Terrain/Resources/Wood/Trees/Tree1.png").convert("RGBA").crop((0, 0, 192, 256)))
    tree2 = resize_half(Image.open(FREE_PACK / "Terrain/Resources/Wood/Trees/Tree2.png").convert("RGBA").crop((0, 0, 192, 256)))
    tree3 = resize_half(Image.open(FREE_PACK / "Terrain/Resources/Wood/Trees/Tree3.png").convert("RGBA").crop((0, 0, 192, 192)))
    tree4 = resize_half(Image.open(FREE_PACK / "Terrain/Resources/Wood/Trees/Tree4.png").convert("RGBA").crop((0, 0, 192, 192)))

    place_prop("tree1", tree1, 0, 8)    # 6x8
    place_prop("tree2", tree2, 6, 8)    # 6x8
    place_prop("tree3", tree3, 12, 8)   # 6x6
    place_prop("tree4", tree4, 18, 8)   # 6x6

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

    # Wood stack (2x2 cells)
    wood_res = resize_half(Image.open(FREE_PACK / "Terrain/Resources/Wood/Wood Resource/Wood Resource.png").convert("RGBA"))
    place_prop("wood_stack", wood_res, 28, 16)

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


def build_east_late_night_level() -> dict:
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

    # Deterministic subtle grass tuft accents on open lawns (every 7x5 stride, shifted by row parity)
    for r in range(5, ROWS - 5, 5):
        shift = (r // 5) % 3
        for c in range(5 + shift * 2, COLS - 6, 7):
            if ((c + r) % 2) == 0:
                floor_layer.set(c, r, 18 + (c % 2), (c + r) % 4)

    # --- 2. WHISPERING BROOK STREAM (cols 114..117) WITH TWIN WOODEN BRIDGES ---
    # Clean straight forest stream running North -> South with crisp grass shorelines
    for r in range(ROWS):
        for c in range(114, 118):
            water_mask[r][c] = True
            col_grid[r][c] = 2
            floor_layer.set(c, r, 8 + (c % 2), 12 + (r % 2))
        # West bank grass edge faces right (Tilemap_color3 col 5, rows 2..3)
        floor_layer.set(113, r, 5, 2 + (r % 2))
        # East bank grass edge faces left (Tilemap_color3 col 0, rows 2..3)
        floor_layer.set(118, r, 0, 2 + (r % 2))

    # Place 2 wide 6x3 wooden bridges across the brook (North Bridge rows 11..13, South Bridge rows 29..31)
    def place_bridge(start_col: int, start_row: int) -> None:
        cliff_layer.stamp_non_empty(terrain_img, start_col, start_row, 10, 12, 6, 3)
        for br in range(start_row, start_row + 3):
            for bc in range(start_col, start_col + 6):
                bridge_mask[br][bc] = True
                col_grid[br][bc] = 0

    place_bridge(113, 11)
    place_bridge(113, 29)

    # --- 3. ELEVATED FOREST RIDGE PLATEAU (West-Mid North Ridge: cols 54..69, rows 4..9) ---
    # Adds vertical terrain variety overlooking the northern trail with a stone staircase down
    tier2_blocks = [[False for _ in range(COLS // 2)] for _ in range(ROWS // 2)]
    for by in range(2, 5):  # rows 4..9
        for bx in range(27, 35):  # cols 54..69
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

    ridge_stairs = {(30, 5): 0, (31, 5): 2}  # cols 60..63, rows 10..11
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

    # --- 4. INTERCONNECTED DARK FOREST ROAD NETWORK ---
    road_mask = [[False for _ in range(COLS)] for _ in range(ROWS)]

    def pave_rect(c0: int, r0: int, c1: int, r1: int) -> None:
        for r in range(r0, r1 + 1):
            for c in range(c0, c1 + 1):
                if 0 <= c < COLS and 0 <= r < ROWS:
                    road_mask[r][c] = True

    # Zone 1: Safe Forest Entry Trail (cols 0..25, rows 19..22) + Fork Crossroads (22..26, 11..31)
    pave_rect(0, 19, 26, 22)
    pave_rect(22, 11, 26, 31)

    # Zone 2: North Trail (cols 24..112, rows 11..13) & South Trail (cols 24..112, rows 29..31)
    pave_rect(24, 11, 112, 13)
    pave_rect(24, 29, 112, 31)
    # Ridge staircase spur + clearing on North Ridge (cols 60..63, rows 7..11)
    pave_rect(60, 7, 63, 11)
    # West-Mid Cross-Connector A (cols 74..77, rows 12..30)
    pave_rect(74, 12, 77, 30)
    # Herb clearing spur SW (cols 62..67, rows 29..32) & Ironwood clearing spur (cols 98..103, rows 18..29)
    pave_rect(62, 29, 67, 32)
    pave_rect(98, 18, 103, 29)

    # Zone 3: Brook Crossings & Post-Brook Connector B (cols 119..146)
    pave_rect(119, 11, 146, 13)
    pave_rect(119, 29, 146, 31)
    pave_rect(130, 11, 133, 30)

    # Zone 4: Moonlit Heart Glade around Luna's Cat (middle of map: cols 146..174, rows 11..31)
    pave_rect(146, 11, 174, 13)
    pave_rect(146, 29, 174, 31)
    pave_rect(146, 13, 149, 29)
    pave_rect(171, 13, 174, 29)
    pave_rect(151, 16, 163, 24)  # Central glade plaza where Luna's Cat waits
    pave_rect(149, 19, 171, 21)

    # Zone 5: Eastern Ironwood Thicket & Slime Warren (cols 174..250)
    pave_rect(174, 10, 249, 12)  # North Ironwood trail
    pave_rect(174, 29, 249, 31)  # South Slime trail
    pave_rect(174, 19, 204, 21)  # Central trail
    pave_rect(196, 11, 199, 30)  # Connector C
    pave_rect(226, 11, 229, 30)  # Connector D
    pave_rect(206, 18, 213, 23)  # Herb Glade
    pave_rect(229, 19, 252, 22)  # Grand Eastern Approach to Boss Arena

    # Zone 6: The Big Wrecker's Open Boss Battleground (cols 250..291, rows 8..33)
    # Pave an expansive rounded-corner battle plaza inside the open grassy arena
    pave_rect(256, 12, 286, 29)
    pave_rect(252, 16, 289, 25)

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

    # --- 5. RUINED FOREST OUTPOST STRUCTURES & LOGICAL DECOR PROPS ---
    def place_ruin(prop_name: str, dest_col: int, dest_row: int, solid_top_offset: int, solid_rows: int) -> None:
        sx, sy, w_cells, h_cells = prop_rects[prop_name]
        split_row = h_cells - solid_rows
        if split_row > 0:
            overhead_struct_layer.stamp_non_empty(props_img, dest_col, dest_row, sx, sy, w_cells, split_row)
        struct_base_layer.stamp_non_empty(props_img, dest_col, dest_row + split_row, sx, sy + split_row, w_cells, solid_rows)
        set_solid_rect(dest_col, dest_row + solid_top_offset, dest_col + w_cells - 1, dest_row + h_cells - 2)

    def place_deco(prop_name: str, dest_col: int, dest_row: int, solid: bool = False) -> None:
        sx, sy, w_cells, h_cells = prop_rects[prop_name]
        decor_layer.stamp_non_empty(props_img, dest_col, dest_row, sx, sy, w_cells, h_cells)
        if solid:
            set_solid_rect(dest_col, dest_row, dest_col + w_cells - 1, dest_row + h_cells - 1)

    # Destroyed Goblin ruins near the eastern approach (foreshadowing The Big Wrecker)
    place_ruin("goblin_house_ruin", 236, 13, solid_top_offset=3, solid_rows=3)
    place_ruin("wood_tower_ruin", 237, 23, solid_top_offset=3, solid_rows=3)

    # Solid decorative rocks, bushes, stumps, wood stacks, and ground flora placed along logical edges
    solid_rocks = [
        ("rock1", 10, 17), ("rock2", 18, 24), ("rock3", 44, 14), ("rock4", 50, 26),
        ("rock1", 70, 14), ("rock2", 80, 26), ("rock3", 109, 15), ("rock4", 109, 26),
        ("rock1", 121, 14), ("rock2", 122, 26), ("rock3", 150, 14), ("rock4", 164, 26),
        ("rock1", 185, 14), ("rock2", 202, 25), ("rock3", 232, 15), ("rock4", 246, 26),
        # Outer rim rocks in Boss Arena (leaving battleground wide open)
        ("rock1", 253, 8), ("rock2", 287, 8), ("rock3", 253, 32), ("rock4", 287, 32),
    ]
    for name, c, r in solid_rocks:
        place_deco(name, c, r, solid=True)

    # Lumber clearings & stumps near Ironwood quest nodes + North Ridge scenic crest
    for name, c, r in [
        ("stump1", 56, 6), ("rock1", 66, 6),
        ("stump1", 96, 18), ("stump2", 104, 21), ("wood_stack", 96, 22),
        ("stump3", 185, 8), ("wood_stack", 191, 8),
        ("stump4", 233, 33), ("wood_stack", 239, 32),
    ]:
        place_deco(name, c, r, solid=True)

    # Bushes flanking West Gate, bridges, Moonlit Glade, and Boss Arena entrance (center tile solid)
    for name, c, r in [
        ("bush1", 3, 16), ("bush2", 3, 23),
        ("bush3", 110, 10), ("bush4", 110, 14), ("bush1", 110, 28), ("bush2", 110, 32),
        ("bush3", 119, 10), ("bush4", 119, 14), ("bush1", 119, 28), ("bush2", 119, 32),
        ("bush1", 150, 25), ("bush3", 163, 14), ("bush4", 247, 16), ("bush2", 247, 23),
    ]:
        place_deco(name, c, r, solid=False)
        set_solid_rect(c + 1, r + 1, c + 1, r + 1)

    # Non-solid ground accents: ferns, shrubs, mushrooms, stones, and warning bones in Boss Arena
    walkable_decors = [
        ("mushroom1", 8, 18), ("fern1", 14, 23), ("shrub1", 20, 18), ("mushroom2", 32, 10),
        ("stone1", 40, 14), ("fern2", 45, 28), ("mushroom2", 57, 8), ("fern1", 65, 8),
        ("mushroom3", 61, 32), ("shrub2", 68, 30),
        ("fern1", 72, 20), ("stone2", 95, 28), ("mushroom1", 102, 14), ("shrub3", 126, 22),
        ("fern1", 136, 14), ("mushroom2", 149, 17), ("shrub1", 157, 17), ("fern2", 159, 23),
        ("mushroom3", 166, 29), ("stone1", 180, 18), ("fern1", 204, 19), ("shrub2", 214, 22),
        ("mushroom1", 224, 13), ("stone3", 244, 19),
        ("bone1", 258, 11), ("bone2", 268, 30), ("bone1", 282, 11), ("bone2", 283, 29),
    ]
    for name, c, r in walkable_decors:
        place_deco(name, c, r, solid=False)

    # --- 6. ENTITIES (defined early so tree planner guarantees clean clearance around every entity) ---
    player_spawn = (3 * GRID, 20 * GRID)  # (48, 320)

    portals = [
        (
            "to_village",
            "shivering_candle",
            "to_east",
            "Shivering Candle Village",
            0,
            20 * GRID,
            16,
            32,
            2 * GRID,
            20 * GRID,
        ),
    ]

    # Quest objects matching SEED_QUESTS (1 luna-cat in middle, 4 forest-herb, 3 iron-wood)
    quest_objects = [
        ("luna-cat", "MQ1", "object-luna-cat", "Luna's Cat", 155 * GRID, 19 * GRID),  # Near center (2480, 304)
        ("forest-herb", "MQ2", "object-herb-node", "Nightwood Herb", 64 * GRID, 31 * GRID),
        ("forest-herb", "MQ2", "object-herb-node", "Nightwood Herb", 132 * GRID, 10 * GRID),
        ("forest-herb", "MQ2", "object-herb-node", "Nightwood Herb", 208 * GRID, 20 * GRID),
        ("forest-herb", "MQ2", "object-herb-node", "Nightwood Herb", 242 * GRID, 10 * GRID),
        ("iron-wood", "MQ4", "object-ironwood-node", "Ironwood", 100 * GRID, 20 * GRID),
        ("iron-wood", "MQ4", "object-ironwood-node", "Ironwood", 188 * GRID, 10 * GRID),
        ("iron-wood", "MQ4", "object-ironwood-node", "Ironwood", 236 * GRID, 32 * GRID),
    ]

    # Monster zones: NO monsters in cols 0..45 so player explores the quiet woods first!
    # Every zone keeps open walkable space to the left & around for fair combat/tests.
    # Existing packs are preserved intact; new monsters are scattered across trails & clearings (80 regular + 1 boss).
    monster_zones = [
        ("spider", 3, 56, False, 50 * GRID, 12 * GRID),
        ("spider", 3, 56, False, 88 * GRID, 30 * GRID),
        ("green-slime", 3, 56, False, 132 * GRID, 28 * GRID),
        ("spider", 3, 56, False, 172 * GRID, 30 * GRID),
        ("green-slime", 4, 64, False, 208 * GRID, 29 * GRID),
        ("spider", 4, 64, False, 222 * GRID, 11 * GRID),
        ("spider", 2, 48, False, 75 * GRID, 20 * GRID),
        ("green-slime", 1, 44, False, 92 * GRID, 12 * GRID),
        ("spider", 2, 48, False, 102 * GRID, 24 * GRID),
        ("green-slime", 2, 48, False, 128 * GRID, 12 * GRID),
        ("spider", 2, 48, False, 148 * GRID, 21 * GRID),
        ("green-slime", 1, 44, False, 160 * GRID, 12 * GRID),
        ("spider", 2, 48, False, 173 * GRID, 20 * GRID),
        ("spider", 2, 48, False, 184 * GRID, 20 * GRID),
        ("green-slime", 2, 48, False, 198 * GRID, 16 * GRID),
        ("spider", 1, 44, False, 228 * GRID, 21 * GRID),
        ("green-slime", 1, 44, False, 232 * GRID, 30 * GRID),
        ("spider", 2, 48, False, 244 * GRID, 20 * GRID),
        ("spider", 2, 48, False, 57 * GRID, 31 * GRID),
        ("green-slime", 2, 48, False, 112 * GRID, 11 * GRID),
        ("spider", 2, 48, False, 193 * GRID, 31 * GRID),
        ("green-slime", 2, 48, False, 64 * GRID, 11 * GRID),
        ("spider", 2, 48, False, 158 * GRID, 31 * GRID),
        ("green-slime", 2, 48, False, 119 * GRID, 31 * GRID),
        ("spider", 2, 48, False, 235 * GRID, 10 * GRID),
        ("green-slime", 2, 48, False, 209 * GRID, 10 * GRID),
        ("spider", 2, 48, False, 141 * GRID, 11 * GRID),
        ("green-slime", 2, 48, False, 70 * GRID, 31 * GRID),
        ("spider", 2, 48, False, 220 * GRID, 31 * GRID),
        ("green-slime", 2, 48, False, 248 * GRID, 31 * GRID),
        ("spider", 2, 48, False, 46 * GRID, 29 * GRID),
        ("green-slime", 2, 48, False, 143 * GRID, 31 * GRID),
        ("spider", 2, 48, False, 178 * GRID, 10 * GRID),
        ("green-slime", 1, 44, False, 81 * GRID, 11 * GRID),
        ("spider", 2, 48, False, 189 * GRID, 10 * GRID),
        ("spider", 2, 48, False, 248 * GRID, 10 * GRID),
        ("spider", 2, 48, False, 213 * GRID, 20 * GRID),
        ("spider", 2, 48, False, 163 * GRID, 22 * GRID),
        ("spider", 1, 44, False, 102 * GRID, 13 * GRID),
        ("the-big-wrecker", 1, 64, True, 274 * GRID, 20 * GRID),
    ]

    # Reserve clear zones around entities, roads, bridges, ridge, and boss clearing
    entity_reserved: set[tuple[int, int]] = set()

    def reserve_rect(c0: int, r0: int, c1: int, r1: int) -> None:
        for rr in range(r0, r1 + 1):
            for cc in range(c0, c1 + 1):
                entity_reserved.add((cc, rr))

    reserve_rect(0, 17, 10, 24)  # West gate + spawn safety
    for _, _, _, _, qx, qy in quest_objects:
        qc, qr = qx // GRID, qy // GRID
        reserve_rect(qc - 2, qr - 2, qc + 2, qr + 2)
    for _, _, _, _, mx, my in monster_zones:
        mc, mr = mx // GRID, my // GRID
        reserve_rect(mc - 4, mr - 2, mc + 3, mr + 2)

    # --- 7. LOGICALLY PLACED, DENSE FOREST TREES (Y-sorted & deduplicated) ---
    # Solid outer perimeter walls (leaving West Gate cols 0..3 rows 18..23 open)
    set_solid_rect(0, 0, COLS - 1, 3)               # Top forest border
    set_solid_rect(0, ROWS - 4, COLS - 1, ROWS - 1) # Bottom forest border
    set_solid_rect(0, 0, 2, ROWS - 1)               # Left border
    set_solid_rect(COLS - 4, 0, COLS - 1, ROWS - 1) # Right border
    set_walk_rect(0, 19, 4, 22)                     # Clean West Gate opening!

    tree_kinds = ["tree1", "tree2", "tree3", "tree4"]
    tree_placements: list[tuple[int, int, str]] = []
    placed_trunks: set[tuple[int, int]] = set()

    def can_place_interior_tree(tc: int, tr: int) -> bool:
        if not (3 <= tc <= COLS - 5 and 5 <= tr <= ROWS - 5):
            return False
        # Keep Boss Arena combat rectangle (cols 252..283, rows 12..28) completely walkable
        if 251 <= tc <= 283 and 12 <= tr <= 29:
            return False
        # Keep 1-tile clearance around water, bridges, cliffs, ruins, and reserved entity pockets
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
        # Keep trunk itself (tc..tc+1, tr-1..tr) clear of roads, solid props, and decor
        for rr in range(tr - 1, tr + 1):
            for cc in range(tc, tc + 2):
                if road_mask[rr][cc] or col_grid[rr][cc] != 0:
                    return False
                if (cc, rr) in decor_layer.cells:
                    return False
        # Prevent overlapping or touching trunks while allowing dense staggered forest canopies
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
        if 119 <= tc <= 174:
            return tree_kinds[2 + ((tc // 2 + tr // 2) % 2)]
        if (tc * 7 + tr * 11) % 5 == 0:
            return tree_kinds[2 + (((tc // 2) + (tr // 2)) % 2)]
        return tree_kinds[(tc // 2 + tr // 2) % 2]

    def add_tree(tc: int, tr: int, kind: str) -> None:
        tree_placements.append((tc, tr, kind))
        placed_trunks.add((tc, tr))
        set_solid_rect(tc, tr - 1, tc + 1, tr)

    # A) Perimeter Forest Wall (rhythmic staggered double row on all 4 sides)
    for c in range(3, COLS - 4, 4):
        if not (112 <= c <= 118):
            add_tree(c, 2, tree_kinds[(c // 4) % 2])
            if not (53 <= c <= 70):
                add_tree(c + 1, 4, tree_kinds[(c // 4 + 1) % 2])
        if not (112 <= c <= 118):
            add_tree(c, 38, tree_kinds[(c // 4 + 1) % 2])
            add_tree(c + 1, 40, tree_kinds[(c // 4) % 2])

    for r in range(6, ROWS - 5, 4):
        if not (15 <= r <= 26):
            add_tree(1, r, tree_kinds[(r // 4) % 2])
        add_tree(COLS - 4, r, tree_kinds[(r // 4 + 1) % 2])
        add_tree(COLS - 2, r + 2, tree_kinds[(r // 4) % 2])

    # B) Dense Staggered Interior Forest Grid across all green clearings
    for row_idx, r in enumerate(range(6, ROWS - 4, 2)):
        stagger = 2 if (row_idx % 2 == 0) else 0
        for c in range(4 + stagger, COLS - 4, 4):
            if can_place_interior_tree(c, r):
                add_tree(c, r, pick_tree_kind(c, r))

    # C) Greedy gap-fill pass for smaller green pockets near road edges, ruins, and glades
    for r in range(5, ROWS - 4):
        for c in range(3, COLS - 4):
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

    for _, _, _, _, qx, qy in quest_objects:
        qc, qr = qx // GRID, qy // GRID
        set_walk_rect(qc, qr, qc, qr)
    for _, _, _, _, mx, my in monster_zones:
        mc, mr = mx // GRID, my // GRID
        set_walk_rect(mc - 4, mr - 2, mc + 2, mr + 2)
    set_walk_rect(player_spawn[0] // GRID, player_spawn[1] // GRID, player_spawn[0] // GRID, player_spawn[1] // GRID)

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
        assert (lx // GRID, ly // GRID) in visited, f"Portal {pid} landing unreachable!"
    for obj_code, _, _, _, qx, qy in quest_objects:
        assert (qx // GRID, qy // GRID) in visited, f"QuestObject {obj_code} unreachable!"
    for slug, _, _, _, mx, my in monster_zones:
        assert (mx // GRID, my // GRID) in visited, f"MonsterZone {slug} unreachable!"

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
    for obj_code, quest_code, sprite_key, label, qx, qy in quest_objects:
        entities.append({
            "__identifier": "QuestObject",
            "__grid": [qx // GRID, qy // GRID],
            "px": [qx, qy],
            "width": 16,
            "height": 16,
            "fieldInstances": [
                {"__identifier": "objectCode", "__type": "String", "__value": obj_code},
                {"__identifier": "questCode", "__type": "String", "__value": quest_code},
                {"__identifier": "spriteKey", "__type": "String", "__value": sprite_key},
                {"__identifier": "label", "__type": "String", "__value": label},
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
        "identifier": "east_late_night",
        "uid": 1002,
        "worldX": WIDTH_PX,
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
                    draw.rectangle([x, y, x + w - 1, y + h - 1], fill=(168, 85, 247, 190), outline=(255, 255, 255, 255))
                elif ent["__identifier"] == "QuestObject":
                    code = next(f["__value"] for f in ent["fieldInstances"] if f["__identifier"] == "objectCode")
                    draw.rectangle([x, y, x + 15, y + 15], fill=(250, 204, 21, 220), outline=(255, 255, 255, 255))
                    draw.text((x - 4, y - 10), code, fill=(255, 255, 255, 255))
                elif ent["__identifier"] == "MonsterZone":
                    slug = next(f["__value"] for f in ent["fieldInstances"] if f["__identifier"] == "monsterSlug")
                    is_boss = next(f["__value"] for f in ent["fieldInstances"] if f["__identifier"] == "isBoss")
                    fill = (220, 38, 38, 220) if is_boss else (249, 115, 22, 200)
                    draw.rectangle([x, y, x + w - 1, y + h - 1], fill=fill, outline=(255, 255, 255, 255))
                    draw.text((x - 4, y - 10), slug, fill=(255, 255, 255, 255))

    canvas.save(out_path)


def update_world_json(preview_dir: Path | None = None) -> None:
    world = json.loads(WORLD_PATH.read_text(encoding="utf-8"))
    new_level = build_east_late_night_level()

    terrain_img = Image.open(TERRAIN_ATLAS_PATH)
    props_img = Image.open(PROPS_ATLAS_PATH)
    forest_img = Image.open(FOREST_ATLAS_PATH)
    new_defs = {
        TERRAIN_TILESET_UID: {
            "uid": TERRAIN_TILESET_UID,
            "identifier": "TinySwords_EastWoods_Terrain",
            "tileGridSize": GRID,
            "relPath": "/assets/maps/east_late_night_terrain.png",
            "pxWid": terrain_img.width,
            "pxHei": terrain_img.height,
            "customData": [],
        },
        PROPS_TILESET_UID: {
            "uid": PROPS_TILESET_UID,
            "identifier": "TinySwords_EastWoods_Props",
            "tileGridSize": GRID,
            "relPath": "/assets/maps/east_late_night_props.png",
            "pxWid": props_img.width,
            "pxHei": props_img.height,
            "customData": [],
        },
        FOREST_TILESET_UID: {
            "uid": FOREST_TILESET_UID,
            "identifier": "TinySwords_EastWoods_Forest",
            "tileGridSize": GRID,
            "relPath": "/assets/maps/east_late_night_forest.png",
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
        if lvl["identifier"] == "east_late_night":
            world["levels"][idx] = new_level
            replaced = True
            break
    if not replaced:
        world["levels"].append(new_level)

    WORLD_PATH.write_text(json.dumps(world, indent=2), encoding="utf-8")

    if preview_dir is not None:
        preview_dir.mkdir(parents=True, exist_ok=True)
        render_preview(new_level, preview_dir / "east_late_night_preview.png", show_collision=False, apply_dark_veil=True)
        render_preview(new_level, preview_dir / "east_late_night_collision.png", show_collision=True, apply_dark_veil=False)


if __name__ == "__main__":
    p_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    update_world_json(p_dir)
    print(f"Updated east_late_night ({WIDTH_PX}x{HEIGHT_PX}) in {WORLD_PATH}")
