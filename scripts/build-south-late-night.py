"""Builds the Tiny Swords `south_late_night` (South Late-Night Woods) level in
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
TERRAIN_ATLAS_PATH = MAPS_DIR / "south_late_night_terrain.png"
PROPS_ATLAS_PATH = MAPS_DIR / "south_late_night_props.png"
FOREST_ATLAS_PATH = MAPS_DIR / "south_late_night_forest.png"

FREE_PACK = ROOT / "public" / "assets" / "Tiny Swords (Free Pack)" / "Tiny Swords (Free Pack)"
UPDATE_010 = ROOT / "public" / "assets" / "Tiny Swords" / "Tiny Swords (Update 010)"

GRID = 16
COLS = 42
ROWS = 140
WIDTH_PX = COLS * GRID    # 672 px (matching east_late_night's cross-section)
HEIGHT_PX = ROWS * GRID   # 2240 px (vertical North -> South, shorter than east_late_night's 4800 px)

RIVER_START_ROW = 130
BANK_ROW = RIVER_START_ROW - 1

TERRAIN_TILESET_UID = 10
PROPS_TILESET_UID = 11
FOREST_TILESET_UID = 12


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


def build_glowing_sacred_water(water_bg: Image.Image) -> Image.Image:
    """Transforms Tiny Swords Water Background into a luminous Sacred Aquamus cyan-azure tile block (32x32)."""
    # Deepen contrast slightly toward luminous Sacred Aquamus cyan-azure (#22d3ee / #67e8f9)
    base = water_bg.copy().convert("RGBA")
    px = base.load()
    for y in range(base.height):
        for x in range(base.width):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            wave = 1.0 if ((x // 4 + y // 3) % 5 != 0) else 1.15
            nr = max(0, min(255, int(r * 0.52 * wave + 24)))
            ng = max(0, min(255, int(g * 1.22 * wave + 38)))
            nb = max(0, min(255, int(b * 1.42 * wave + 56)))
            px[x, y] = (nr, ng, nb, a)

    # Add luminous pixel-art water glints across the 2x2 (32x32) block
    glints = [(4, 5), (5, 5), (21, 9), (22, 9), (10, 20), (11, 20), (26, 25), (27, 25)]
    for gx, gy in glints:
        px[gx, gy] = (224, 250, 255, 255)
    return base


def build_atlases() -> tuple[int, int, dict[str, tuple[int, int, int, int]]]:
    """Builds `south_late_night_terrain.png` and `south_late_night_props.png` at 0.5x scale."""
    c3 = resize_half(Image.open(FREE_PACK / "Terrain/Tileset/Tilemap_color3.png").convert("RGBA"))
    elev = resize_half(Image.open(UPDATE_010 / "Terrain/Ground/Tilemap_Elevation.png").convert("RGBA"))
    flat_half = resize_half(Image.open(UPDATE_010 / "Terrain/Ground/Tilemap_Flat.png").convert("RGBA"))
    water_bg = resize_half(Image.open(FREE_PACK / "Terrain/Tileset/Water Background color.png").convert("RGBA"))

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

    # Glowing Sacred Aquamus water tiles at cols 8..9, rows 12..13 (x=128..160, y=192..224)
    glow_water = build_glowing_sacred_water(water_bg)
    terrain.alpha_composite(glow_water, (8 * GRID, 12 * GRID))

    # Seamless horizontal riverbank shoreline tiles at cols 10..11, rows 12 (x=160..192, y=192..208):
    # Pre-composite Tilemap_color3 bottom grass rim + white foam (row 5, cols 2..3) over glowing water
    shore_grass_rim = c3.crop((2 * GRID, 5 * GRID, 4 * GRID, 6 * GRID))
    shore_composite = glow_water.crop((0, 0, 32, 16)).copy()
    shore_composite.alpha_composite(shore_grass_rim, (0, 0))
    terrain.alpha_composite(shore_composite, (10 * GRID, 12 * GRID))

    # Deeper glowing river current band at cols 10..11, row 13 (brighter mid-river shimmer)
    deep_river = glow_water.crop((0, 0, 32, 16)).copy()
    dpx = deep_river.load()
    for yy in range(16):
        for xx in range(32):
            r, g, b, a = dpx[xx, yy]
            if yy in (4, 5, 11, 12) and (xx + yy * 3) % 7 < 3:
                dpx[xx, yy] = (min(255, r + 42), min(255, g + 34), min(255, b + 20), a)
            else:
                dpx[xx, yy] = (min(255, r + 10), min(255, g + 14), min(255, b + 16), a)
    terrain.alpha_composite(deep_river, (10 * GRID, 13 * GRID))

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

    # Water rocks (2x2 cells cropped around center of frame 0)
    wrock1 = resize_half(Image.open(UPDATE_010 / "Terrain/Water/Rocks/Rocks_01.png").convert("RGBA").crop((32, 32, 96, 96)))
    wrock2 = resize_half(Image.open(UPDATE_010 / "Terrain/Water/Rocks/Rocks_02.png").convert("RGBA").crop((32, 32, 96, 96)))
    place_prop("water_rock1", wrock1, 30, 16)
    place_prop("water_rock2", wrock2, 32, 16)

    # Deco props (mushrooms, forest stones, leafy shrubs, tall ferns — NO signposts, NO altars)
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


def build_south_late_night_level() -> dict:
    terrain_cols, props_cols, prop_rects = build_atlases()
    terrain_img = Image.open(TERRAIN_ATLAS_PATH).convert("RGBA")
    props_img = Image.open(PROPS_ATLAS_PATH).convert("RGBA")

    # Collision grid: 0 = walkable, 1 = solid wall/trunk/cliff/rock, 2 = water
    col_grid = [[0 for _ in range(COLS)] for _ in range(ROWS)]
    water_mask = [[False for _ in range(COLS)] for _ in range(ROWS)]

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
    overhead_trees_layer = TileLayerGrid(32)

    # --- 1. BASE FOREST GRASS FLOOR (Tilemap_color3 everywhere) ---
    for r in range(ROWS):
        for c in range(COLS):
            sc = 2 + (c % 2)
            sr = 2 + (r % 2)
            floor_layer.set(c, r, sc, sr)

    # Subtle grass tuft accents across open lawns (above the riverbank)
    for r in range(5, BANK_ROW - 2, 5):
        shift = (r // 5) % 3
        for c in range(5 + shift * 2, COLS - 5, 7):
            if ((c + r) % 2) == 0:
                floor_layer.set(c, r, 18 + (c % 2), (c + r) % 4)

    # --- 2. LONG HORIZONTAL GLOWING SACRED AQUAMUS RIVER AT SOUTH END (rows 130..139) ---
    # Spans the entire horizontal width of the map (cols 0..41) with seamless shoreline along row 129
    for c in range(COLS):
        # Seamless overhanging grass-to-glowing-water shoreline on BANK_ROW (row 129)
        floor_layer.set(c, BANK_ROW, 10 + (c % 2), 12)
        for r in range(RIVER_START_ROW, ROWS):
            water_mask[r][c] = True
            col_grid[r][c] = 2
            if r >= RIVER_START_ROW + 2 and (r % 3 == 1):
                floor_layer.set(c, r, 10 + (c % 2), 13)
            else:
                floor_layer.set(c, r, 8 + (c % 2), 12 + (r % 2))

    # --- 3. ELEVATED NORTHERN FOREST RIDGE OVERLOOK (cols 6..15, rows 24..31) ---
    # Mirrors east_late_night's Tier-2 ridge overlook with stone stairs descending to the trail
    tier2_blocks = [[False for _ in range(COLS // 2)] for _ in range(ROWS // 2)]
    for by in range(12, 16):  # rows 24..31
        for bx in range(3, 8):  # cols 6..15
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

    ridge_stairs = {(5, 16): 0, (6, 16): 2}  # cols 10..13, rows 32..33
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

    # --- 4. VERTICAL FOREST ROAD NETWORK (North -> South) ---
    road_mask = [[False for _ in range(COLS)] for _ in range(ROWS)]

    def pave_rect(c0: int, r0: int, c1: int, r1: int) -> None:
        for r in range(r0, r1 + 1):
            for c in range(c0, c1 + 1):
                if 0 <= c < COLS and 0 <= r < ROWS:
                    road_mask[r][c] = True

    # Zone 1: Quiet Northern Forest Entry Trail (rows 0..42) + Rest Plaza & Ridge Spur
    pave_rect(19, 0, 22, 42)
    pave_rect(16, 17, 25, 24)    # Quiet northern glade
    pave_rect(10, 34, 21, 36)    # Path connecting main road to Tier-2 ridge stairs
    pave_rect(10, 27, 13, 33)    # Dirt trail onto Tier-2 ridge overlook

    # Zone 2: Twin Woodland Fork (rows 42..76)
    pave_rect(9, 41, 32, 43)     # Upper fork crossroads
    pave_rect(9, 43, 11, 74)     # West trail
    pave_rect(30, 43, 32, 74)    # East trail
    pave_rect(11, 56, 30, 59)    # Central cross-connector
    pave_rect(18, 59, 23, 74)    # Central spur to rejoin plaza
    pave_rect(9, 73, 32, 75)     # Rejoin crossroads

    # Zone 3: Southern Serpent Hollow & Approach (rows 75..124)
    pave_rect(19, 75, 22, 123)   # Main vertical descent road
    pave_rect(22, 87, 32, 93)    # Eastern Serpent Hollow clearing
    pave_rect(9, 100, 19, 106)   # Western Spider Thicket clearing
    pave_rect(15, 112, 26, 118)  # Southern crossroads before the river

    # Zone 4: Tapered arrival plaza leading onto the open grassy Sacred Riverbank (rows 123..126)
    pave_rect(16, 122, 25, 125)

    def has_road(c: int, r: int) -> bool:
        if 0 <= c < COLS and 0 <= r < ROWS:
            return road_mask[r][c]
        return True

    for r in range(ROWS):
        for c in range(COLS):
            if not road_mask[r][c] or water_mask[r][c]:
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

    # --- 5. FOREST DECOR PROPS & RIVER DETAILS (NO altars, NO signposts) ---
    def place_deco(prop_name: str, dest_col: int, dest_row: int, solid: bool = False) -> None:
        sx, sy, w_cells, h_cells = prop_rects[prop_name]
        decor_layer.stamp_non_empty(props_img, dest_col, dest_row, sx, sy, w_cells, h_cells)
        if solid:
            set_solid_rect(dest_col, dest_row, dest_col + w_cells - 1, dest_row + h_cells - 1)

    # Solid rocks, stumps, and wood stacks framing clearings (never blocking roads or riverbank center)
    for name, c, r in [
        ("rock1", 15, 15), ("rock2", 25, 25),
        ("rock3", 7, 26), ("stump1", 14, 26),
        ("rock4", 7, 45), ("rock1", 34, 44),
        ("stump2", 14, 62), ("wood_stack", 26, 62),
        ("rock2", 24, 83), ("stump3", 33, 94),
        ("rock3", 7, 107), ("stump4", 16, 108),
        ("rock4", 13, 118), ("rock1", 27, 118),
        # Far-left and far-right riverbank rocks (keeping cols 7..33 completely open)
        ("rock2", 5, 126), ("rock3", 35, 126),
    ]:
        place_deco(name, c, r, solid=True)

    # Bushes flanking the North Gate, crossroads, and outer riverbank edges (center tile solid)
    for name, c, r in [
        ("bush1", 15, 3), ("bush2", 24, 3),
        ("bush3", 13, 19), ("bush4", 26, 19),
        ("bush1", 6, 39), ("bush2", 33, 39),
        ("bush3", 14, 76), ("bush4", 25, 76),
        ("bush1", 4, 123), ("bush2", 35, 123),
    ]:
        place_deco(name, c, r, solid=False)
        set_solid_rect(c + 1, r + 1, c + 1, r + 1)

    # Walkable ground flora: mushrooms, ferns, shrubs, pebbles
    for name, c, r in [
        ("fern1", 17, 11), ("mushroom1", 23, 13), ("shrub1", 17, 24), ("fern2", 24, 18),
        ("stone1", 18, 32), ("mushroom2", 23, 38),
        ("fern1", 12, 46), ("shrub2", 28, 48), ("mushroom3", 15, 58), ("fern2", 26, 56),
        ("stone2", 17, 67), ("mushroom1", 24, 71),
        ("fern1", 24, 92), ("shrub3", 30, 88), ("mushroom2", 12, 101), ("stone3", 17, 105),
        ("fern2", 16, 113), ("shrub1", 25, 116),
        ("fern1", 11, 127), ("shrub2", 29, 127), ("stone1", 14, 126), ("mushroom3", 27, 126),
    ]:
        place_deco(name, c, r, solid=False)

    # Water rocks out inside the glowing river channels (left & right flanks, keeping center open)
    for name, c, r in [
        ("water_rock1", 7, RIVER_START_ROW + 3),
        ("water_rock2", 32, RIVER_START_ROW + 2),
        ("water_rock1", 14, RIVER_START_ROW + 5),
        ("water_rock2", 25, RIVER_START_ROW + 5),
    ]:
        place_deco(name, c, r, solid=False)

    # --- 6. ENTITIES ---
    player_spawn = (20 * GRID, 2 * GRID)  # (320, 32)

    portals = [
        (
            "to_village",
            "shivering_candle",
            "to_south",
            "Shivering Candle Village",
            20 * GRID,
            0,
            32,
            16,
            20 * GRID,
            2 * GRID,
        ),
    ]

    # Sacred Aquamus River interaction zone spanning the wide open riverbank (NO altar sprite drawn)
    quest_objects = [
        (
            "sacred-spring",
            "MQ6",
            "object-sacred-spring",
            "Sacred Aquamus River",
            7 * GRID,
            BANK_ROW * GRID,
            28 * GRID,
            16,
        ),
    ]

    # Monster zones: ZERO monsters in rows 0..46 (y < 736) so player explores quietly first!
    # Every monster zone keeps generous walkable surroundings for fair combat and tests.
    # Existing packs are preserved intact; new monsters are scattered along the forest trails (60 total).
    monster_zones = [
        ("spider", 2, 56, False, 10 * GRID, 51 * GRID),   # y = 816 (~784 px from spawn)
        ("snake", 3, 56, False, 31 * GRID, 57 * GRID),    # y = 912
        ("snake", 2, 56, False, 20 * GRID, 68 * GRID),    # y = 1088
        ("snake", 3, 64, False, 28 * GRID, 90 * GRID),    # y = 1440
        ("spider", 2, 56, False, 13 * GRID, 103 * GRID),  # y = 1648
        ("snake", 3, 64, False, 21 * GRID, 115 * GRID),   # y = 1840
        ("snake", 2, 48, False, 31 * GRID, 48 * GRID),    # y = 768
        ("spider", 1, 44, False, 18 * GRID, 57 * GRID),   # y = 912
        ("snake", 2, 48, False, 10 * GRID, 66 * GRID),    # y = 1056
        ("snake", 2, 48, False, 31 * GRID, 72 * GRID),    # y = 1152
        ("spider", 2, 48, False, 21 * GRID, 80 * GRID),   # y = 1280
        ("snake", 2, 48, False, 21 * GRID, 94 * GRID),    # y = 1504
        ("spider", 1, 44, False, 20 * GRID, 105 * GRID),  # y = 1680
        ("snake", 2, 48, False, 10 * GRID, 101 * GRID),   # y = 1616
        ("snake", 1, 44, False, 21 * GRID, 121 * GRID),   # y = 1936
        ("snake", 2, 48, False, 19 * GRID, 42 * GRID),    # y = 672
        ("snake", 2, 48, False, 13 * GRID, 75 * GRID),    # y = 1200
        ("spider", 2, 48, False, 9 * GRID, 42 * GRID),    # y = 672
        ("snake", 2, 48, False, 19 * GRID, 87 * GRID),    # y = 1392
        ("snake", 2, 48, False, 27 * GRID, 42 * GRID),    # y = 672
        ("spider", 2, 48, False, 9 * GRID, 58 * GRID),    # y = 928
        ("snake", 2, 48, False, 30 * GRID, 64 * GRID),    # y = 1024
        ("snake", 2, 48, False, 15 * GRID, 112 * GRID),   # y = 1792
        ("spider", 2, 48, False, 23 * GRID, 62 * GRID),   # y = 992
        ("snake", 2, 48, False, 24 * GRID, 74 * GRID),    # y = 1184
        ("snake", 2, 48, False, 24 * GRID, 56 * GRID),    # y = 896
        ("spider", 2, 48, False, 15 * GRID, 118 * GRID),  # y = 1888
        ("snake", 2, 48, False, 26 * GRID, 112 * GRID),   # y = 1792
        ("snake", 2, 48, False, 26 * GRID, 118 * GRID),   # y = 1888
        ("snake", 2, 48, False, 18 * GRID, 73 * GRID),    # y = 1168
    ]

    # Reserve clear zones around entities, roads, ridge, and the open riverbank
    entity_reserved: set[tuple[int, int]] = set()

    def reserve_rect(c0: int, r0: int, c1: int, r1: int) -> None:
        for rr in range(r0, r1 + 1):
            for cc in range(c0, c1 + 1):
                entity_reserved.add((cc, rr))

    reserve_rect(17, 0, 24, 7)                 # North gate + spawn safety
    reserve_rect(7, 124, 34, BANK_ROW)         # Open riverbank meadow (no trees blocking the river view)
    for _, _, _, _, mx, my in monster_zones:
        mc, mr = mx // GRID, my // GRID
        reserve_rect(mc - 3, mr - 3, mc + 3, mr + 3)

    # --- 7. LOGICALLY PLACED FOREST TREES (Y-sorted & deduplicated) ---
    set_solid_rect(0, 0, COLS - 1, 3)          # Top forest border
    set_solid_rect(0, 0, 3, BANK_ROW)          # Left forest border down to riverbank
    set_solid_rect(COLS - 4, 0, COLS - 1, BANK_ROW)  # Right forest border down to riverbank
    set_walk_rect(19, 0, 22, 4)                # Clean North Gate opening!

    # Ensure the open riverbank meadow (cols 7..34, rows 124..129) is completely walkable
    set_walk_rect(7, 124, 34, BANK_ROW)

    tree_kinds = ["tree1", "tree2", "tree3", "tree4"]
    tree_placements: list[tuple[int, int, str]] = []
    placed_trunks: set[tuple[int, int]] = set()

    def can_place_interior_tree(tc: int, tr: int) -> bool:
        if not (4 <= tc <= COLS - 6 and 5 <= tr <= BANK_ROW - 4):
            return False
        for rr in range(tr - 2, tr + 2):
            for cc in range(tc - 1, tc + 3):
                if not (0 <= cc < COLS and 0 <= rr < ROWS):
                    return False
                if water_mask[rr][cc] or rr >= BANK_ROW - 2:
                    return False
                if (cc, rr) in entity_reserved:
                    return False
                if (cc, rr) in decor_layer.cells:
                    return False
                bx, by = cc // 2, rr // 2
                if is_t2(bx, by) or (bx, by) in ridge_stairs:
                    return False
        # Keep 1-tile grass buffer south of horizontal roads so canopies do not bury trails
        for cc in range(tc - 1, tc + 3):
            if tr - 2 >= 0 and road_mask[tr - 2][cc]:
                return False
        # Keep trunk clear of roads and solid obstacles
        for rr in range(tr - 1, tr + 1):
            for cc in range(tc, tc + 2):
                if road_mask[rr][cc] or col_grid[rr][cc] != 0:
                    return False
        # Prevent overlapping trunks while allowing dense forest canopies
        for p_tc, p_tr in placed_trunks:
            dc = abs(p_tc - tc)
            dr = abs(p_tr - tr)
            if dr <= 1 and dc <= 2:
                return False
            if dr == 2 and dc <= 1:
                return False
        return True

    def pick_tree_kind(tc: int, tr: int) -> str:
        near_north_road = any(
            road_mask[rr][cc]
            for rr in range(max(0, tr - 4), tr)
            for cc in range(max(0, tc - 1), min(COLS, tc + 3))
        )
        if near_north_road:
            return tree_kinds[2 + (((tc // 2) + (tr // 2)) % 2)]
        if (tc * 7 + tr * 11) % 5 == 0:
            return tree_kinds[2 + (((tc // 2) + (tr // 2)) % 2)]
        return tree_kinds[(tc // 2 + tr // 2) % 2]

    def add_tree(tc: int, tr: int, kind: str) -> None:
        tree_placements.append((tc, tr, kind))
        placed_trunks.add((tc, tr))
        set_solid_rect(tc, tr - 1, tc + 1, tr)

    # A) Perimeter Forest Wall (top, left, and right borders down to the riverbank; South edge is the open river)
    for c in range(3, COLS - 4, 4):
        if not (17 <= c <= 23):
            add_tree(c, 2, tree_kinds[(c // 4) % 2])
            add_tree(c + 1, 4, tree_kinds[(c // 4 + 1) % 2])

    for r in range(6, BANK_ROW - 2, 4):
        add_tree(0, r, tree_kinds[(r // 4) % 2])
        add_tree(2, r + 2, tree_kinds[(r // 4 + 1) % 2])
        add_tree(COLS - 4, r, tree_kinds[(r // 4 + 1) % 2])
        add_tree(COLS - 2, r + 2, tree_kinds[(r // 4) % 2])

    # B) Dense Staggered Interior Forest Grid across green clearings
    for row_idx, r in enumerate(range(6, BANK_ROW - 3, 2)):
        stagger = 2 if (row_idx % 2 == 0) else 0
        for c in range(5 + stagger, COLS - 5, 4):
            if can_place_interior_tree(c, r):
                add_tree(c, r, pick_tree_kind(c, r))

    # C) Greedy gap-fill pass for interior woodland pockets
    for r in range(6, BANK_ROW - 3):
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

    # Deduplicate 16x16 forest cells into south_late_night_forest.png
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
    for layer_tag, c, r, fc, fr in forest_placements:
        if layer_tag == "base":
            trees_layer.set(c, r, fc, fr)
        else:
            overhead_trees_layer.set(c, r, fc, fr)

    # Ensure roads, riverbank, and entity pockets remain 100% walkable
    for r in range(ROWS):
        for c in range(COLS):
            if road_mask[r][c] and not water_mask[r][c]:
                col_grid[r][c] = 0

    for _, _, _, _, qx, qy, qw, _ in quest_objects:
        qc0, qc1 = qx // GRID, (qx + qw - 1) // GRID
        qr = qy // GRID
        set_walk_rect(qc0, qr, qc1, qr)
    for _, _, _, _, mx, my in monster_zones:
        mc, mr = mx // GRID, my // GRID
        set_walk_rect(mc - 2, mr - 2, mc + 2, mr + 2)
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
        assert (lx // GRID, ly // GRID) in visited, f"Portal {pid} landing unreachable!"
    for obj_code, _, _, _, qx, qy, qw, _ in quest_objects:
        assert (qx // GRID, qy // GRID) in visited, f"QuestObject {obj_code} unreachable!"
        assert ((qx + qw - 1) // GRID, qy // GRID) in visited, f"QuestObject {obj_code} far edge unreachable!"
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
        tile_layer("Trees", FOREST_TILESET_UID, trees_layer.export()),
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
        "identifier": "south_late_night",
        "uid": 1003,
        "worldX": 0,
        "worldY": 672,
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
        # Simulate the glowing Sacred River light spill above the 50% dark veil
        glow = Image.new("RGBA", (WIDTH_PX, HEIGHT_PX), (0, 0, 0, 0))
        gdraw = ImageDraw.Draw(glow, "RGBA")
        river_y = RIVER_START_ROW * GRID
        for step in range(28):
            alpha = max(0, int(68 * (1 - step / 28)))
            gdraw.line([(0, river_y - step), (WIDTH_PX, river_y - step)], fill=(56, 189, 248, alpha))
        gdraw.rectangle([0, river_y, WIDTH_PX, HEIGHT_PX], fill=(76, 201, 240, 82))
        gdraw.line([(0, river_y), (WIDTH_PX, river_y)], fill=(224, 242, 254, 150), width=2)
        canvas.alpha_composite(glow, (0, 0))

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
                    draw.rectangle([x, y, x + w - 1, y + h - 1], outline=(56, 189, 248, 255), width=2)
                    draw.text((x + w // 2 - 20, y + h + 6), f"[E] {code}", fill=(250, 204, 21, 255))
                elif ent["__identifier"] == "MonsterZone":
                    slug = next(f["__value"] for f in ent["fieldInstances"] if f["__identifier"] == "monsterSlug")
                    fill = (249, 115, 22, 200)
                    draw.rectangle([x, y, x + w - 1, y + h - 1], fill=fill, outline=(255, 255, 255, 255))
                    draw.text((x - 4, y - 10), slug, fill=(255, 255, 255, 255))

    canvas.save(out_path)


def update_world_json(preview_dir: Path | None = None) -> None:
    world = json.loads(WORLD_PATH.read_text(encoding="utf-8"))
    new_level = build_south_late_night_level()

    terrain_img = Image.open(TERRAIN_ATLAS_PATH)
    props_img = Image.open(PROPS_ATLAS_PATH)
    forest_img = Image.open(FOREST_ATLAS_PATH)
    new_defs = {
        TERRAIN_TILESET_UID: {
            "uid": TERRAIN_TILESET_UID,
            "identifier": "TinySwords_SouthWoods_Terrain",
            "tileGridSize": GRID,
            "relPath": "/assets/maps/south_late_night_terrain.png",
            "pxWid": terrain_img.width,
            "pxHei": terrain_img.height,
            "customData": [],
        },
        PROPS_TILESET_UID: {
            "uid": PROPS_TILESET_UID,
            "identifier": "TinySwords_SouthWoods_Props",
            "tileGridSize": GRID,
            "relPath": "/assets/maps/south_late_night_props.png",
            "pxWid": props_img.width,
            "pxHei": props_img.height,
            "customData": [],
        },
        FOREST_TILESET_UID: {
            "uid": FOREST_TILESET_UID,
            "identifier": "TinySwords_SouthWoods_Forest",
            "tileGridSize": GRID,
            "relPath": "/assets/maps/south_late_night_forest.png",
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
        if lvl["identifier"] == "south_late_night":
            world["levels"][idx] = new_level
            replaced = True
            break
    if not replaced:
        world["levels"].append(new_level)

    WORLD_PATH.write_text(json.dumps(world, indent=2), encoding="utf-8")

    if preview_dir is not None:
        preview_dir.mkdir(parents=True, exist_ok=True)
        render_preview(new_level, preview_dir / "south_late_night_preview.png", show_collision=False, apply_dark_veil=True)
        render_preview(new_level, preview_dir / "south_late_night_collision.png", show_collision=True, apply_dark_veil=False)


if __name__ == "__main__":
    p_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    update_world_json(p_dir)
    print(f"Updated south_late_night ({WIDTH_PX}x{HEIGHT_PX}) in {WORLD_PATH}")
