"""Builds the Tiny Swords `shivering_candle` village level in
`public/assets/maps/world.ldtk.json`, packs crisp 16px-aligned Tiny Swords
tileset atlases into `public/assets/maps/`, and optionally outputs preview PNGs.
"""

from __future__ import annotations

import json
import random
import sys
from collections import deque
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
WORLD_PATH = ROOT / "public" / "assets" / "maps" / "world.ldtk.json"
MAPS_DIR = ROOT / "public" / "assets" / "maps"
TERRAIN_ATLAS_PATH = MAPS_DIR / "shivering_candle_terrain.png"
PROPS_ATLAS_PATH = MAPS_DIR / "shivering_candle_props.png"
FOREST_ATLAS_PATH = MAPS_DIR / "shivering_candle_forest.png"

FREE_PACK = ROOT / "public" / "assets" / "Tiny Swords (Free Pack)" / "Tiny Swords (Free Pack)"
UPDATE_010 = ROOT / "public" / "assets" / "Tiny Swords" / "Tiny Swords (Update 010)"

GRID = 16
COLS = 60
ROWS = 42
WIDTH_PX = COLS * GRID
HEIGHT_PX = ROWS * GRID

TERRAIN_TILESET_UID = 4
PROPS_TILESET_UID = 5
FOREST_TILESET_UID = 6


def resize_half(img: Image.Image) -> Image.Image:
    return img.resize((img.width // 2, img.height // 2), Image.Resampling.NEAREST)


def tone_road_earth(img: Image.Image) -> Image.Image:
    """Warm-tones Tiny Swords' bright sand road into a dark-fantasy packed earth path."""
    out = img.copy().convert("RGBA")
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            if r > 170 and g > 150 and b < 175 and (r - b) > 35:
                nr = max(0, min(255, int(r * 0.78)))
                ng = max(0, min(255, int(g * 0.68)))
                nb = max(0, min(255, int(b * 0.88)))
                px[x, y] = (nr, ng, nb, a)
    return out


def build_atlases() -> tuple[int, int, dict[str, tuple[int, int, int, int]]]:
    """Builds `shivering_candle_terrain.png` and `shivering_candle_props.png` at 0.5x scale."""
    c1 = resize_half(Image.open(FREE_PACK / "Terrain/Tileset/Tilemap_color1.png").convert("RGBA"))
    elev = resize_half(Image.open(UPDATE_010 / "Terrain/Ground/Tilemap_Elevation.png").convert("RGBA"))
    flat_half = resize_half(Image.open(UPDATE_010 / "Terrain/Ground/Tilemap_Flat.png").convert("RGBA"))

    # --- 1. Terrain Atlas (512 x 320 = 32 cols x 20 rows of 16x16) ---
    terrain_w, terrain_h = 512, 320
    terrain = Image.new("RGBA", (terrain_w, terrain_h), (0, 0, 0, 0))

    # Copy Tilemap_color1 (288 x 192 = 18 cols x 12 rows of 16px) at (0, 0)
    terrain.alpha_composite(c1, (0, 0))

    # Pre-composite subtle grass tufts directly onto solid green grass tiles at x=288, y=0..64 (16px cols 18..19, rows 0..3)
    base_grass_16 = c1.crop((32, 32, 48, 48))
    tufts = flat_half.crop((4 * 32, 0, 5 * 32, 2 * 32))
    for ty in range(4):
        for tx in range(2):
            tuft_tile = base_grass_16.copy()
            tuft_tile.alpha_composite(tufts.crop((tx * 16, ty * 16, (tx + 1) * 16, (ty + 1) * 16)), (0, 0))
            if tuft_tile.tobytes() != base_grass_16.tobytes():
                terrain.alpha_composite(tuft_tile, (288 + tx * 16, ty * 16))
            else:
                terrain.alpha_composite(base_grass_16, (288 + tx * 16, ty * 16))

    # Stone stairs from Tilemap_Elevation row 7 (128 x 32) composited cleanly onto cliff backing at y=192
    stair_src_y = 7 * 32
    cliff_mid = c1.crop((6 * 32, 4 * 32, 7 * 32, 5 * 32))
    cliff_left = c1.crop((5 * 32, 4 * 32, 6 * 32, 5 * 32))
    cliff_right = c1.crop((7 * 32, 4 * 32, 8 * 32, 5 * 32))
    for i in range(4):
        tile = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
        backing = cliff_left if i == 0 else (cliff_right if i == 2 else cliff_mid)
        tile.alpha_composite(backing, (0, 0))
        tile.alpha_composite(elev.crop((i * 32, stair_src_y, (i + 1) * 32, stair_src_y + 32)), (0, 0))
        terrain.alpha_composite(tile, (i * 32, 192))

    # Packed-earth road autotile pieces at y=224 (cols 0..7, rows 14..19)
    road_block = tone_road_earth(flat_half.crop((5 * 32, 0, 8 * 32, 3 * 32)))
    terrain.alpha_composite(road_block, (0, 224))

    # Synthesize 4 clean 16x16 inner-corner road tiles at x=96..128, y=224..256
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
                    px_tile[tx, ty] = (24, 34, 28, 255)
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

    # Buildings (Blue Buildings, 0.5x)
    for name, fname, gx in [
        ("monastery", "Monastery.png", 0),
        ("barracks", "Barracks.png", 6),
        ("archery", "Archery.png", 12),
        ("tower", "Tower.png", 18),
        ("house1", "House1.png", 22),
        ("house2", "House2.png", 26),
        ("house3", "House3.png", 30),
    ]:
        im = resize_half(Image.open(FREE_PACK / "Buildings/Blue Buildings" / fname).convert("RGBA"))
        place_prop(name, im, gx, 0)

    # Trees (frame 0, 0.5x)
    tree1 = resize_half(Image.open(FREE_PACK / "Terrain/Resources/Wood/Trees/Tree1.png").convert("RGBA").crop((0, 0, 192, 256)))
    tree2 = resize_half(Image.open(FREE_PACK / "Terrain/Resources/Wood/Trees/Tree2.png").convert("RGBA").crop((0, 0, 192, 256)))
    tree3 = resize_half(Image.open(FREE_PACK / "Terrain/Resources/Wood/Trees/Tree3.png").convert("RGBA").crop((0, 0, 192, 192)))
    tree4 = resize_half(Image.open(FREE_PACK / "Terrain/Resources/Wood/Trees/Tree4.png").convert("RGBA").crop((0, 0, 192, 192)))

    place_prop("tree1", tree1, 0, 10)   # 6x8
    place_prop("tree2", tree2, 6, 10)   # 6x8
    place_prop("tree3", tree3, 12, 10)  # 6x6
    place_prop("tree4", tree4, 18, 10)  # 6x6

    # Bushes (3x3 cells)
    for idx in range(1, 5):
        b_im = Image.open(FREE_PACK / f"Terrain/Decorations/Bushes/Bushe{idx}.png").convert("RGBA").crop((16, 16, 112, 112))
        place_prop(f"bush{idx}", resize_half(b_im), (idx - 1) * 3, 18)

    # Rocks (2x2 cells)
    for idx in range(1, 5):
        r_im = resize_half(Image.open(FREE_PACK / f"Terrain/Decorations/Rocks/Rock{idx}.png").convert("RGBA"))
        place_prop(f"rock{idx}", r_im, 12 + (idx - 1) * 2, 18)

    # Stumps (2x2 cells)
    for idx in range(1, 3):
        st_im = Image.open(FREE_PACK / f"Terrain/Resources/Wood/Trees/Stump {idx}.png").convert("RGBA").crop((64, 176, 128, 240))
        place_prop(f"stump{idx}", resize_half(st_im), 20 + (idx - 1) * 2, 18)

    # Wood stack & Tools (2x2 cells)
    wood_res = resize_half(Image.open(FREE_PACK / "Terrain/Resources/Wood/Wood Resource/Wood Resource.png").convert("RGBA"))
    place_prop("wood_stack", wood_res, 24, 18)
    for idx in range(1, 5):
        tl = resize_half(Image.open(FREE_PACK / f"Terrain/Resources/Tools/Tool_0{idx}.png").convert("RGBA"))
        place_prop(f"tool{idx}", tl, 26 + (idx - 1) * 2, 18)

    # Deco props (07.png & 08.png are leafy green shrubs/bushes)
    x_map = {"mushroom1": 0, "mushroom2": 2, "herb1": 4, "herb2": 6, "pumpkin": 8, "signpost": 10}
    for name, fname, crop_box in [
        ("mushroom1", "01.png", None),
        ("mushroom2", "02.png", None),
        ("herb1", "07.png", None),
        ("herb2", "08.png", None),
        ("pumpkin", "10.png", None),
        ("signpost", "17.png", (0, 32, 64, 128)),
    ]:
        im = Image.open(UPDATE_010 / "Deco" / fname).convert("RGBA")
        if crop_box:
            im = im.crop(crop_box)
        place_prop(name, resize_half(im), x_map[name], 22)

    scarecrow = resize_half(Image.open(UPDATE_010 / "Deco/18.png").convert("RGBA").crop((32, 32, 160, 192)))
    place_prop("scarecrow", scarecrow, 12, 22)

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


def build_shivering_candle_level() -> dict:
    terrain_cols, props_cols, prop_rects = build_atlases()
    terrain_img = Image.open(TERRAIN_ATLAS_PATH).convert("RGBA")
    props_img = Image.open(PROPS_ATLAS_PATH).convert("RGBA")

    rng = random.Random(10615)

    # Collision grid: 0 = walkable, 1 = solid
    col_grid = [[0 for _ in range(COLS)] for _ in range(ROWS)]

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

    # --- 1. TIER 1 BASE GREEN GRASS (everywhere) ---
    for r in range(ROWS):
        for c in range(COLS):
            sc = 2 + (c % 2)
            sr = 2 + (r % 2)
            floor_layer.set(c, r, sc, sr)

    # Subtle grass tufts on open green lawns (backed by solid green grass so zero black gaps!)
    for _ in range(42):
        tc = rng.randint(6, COLS - 7)
        tr = rng.randint(6, ROWS - 7)
        if rng.random() < 0.6:
            floor_layer.set(tc, tr, 18 + (tc % 2), rng.choice([0, 1, 2, 3]))

    # --- 2. TIER 2 ELEVATED PLATEAU & STONE STAIRCASES ---
    # Both wings begin cleanly at by=2 (rows 4..5) tucked against the North forest border,
    # creating an organic stepped cliff drop along the front:
    # - West-Center Terrace: cols 16..37 (bx 8..18), rows 4..15 (by 2..7), cliff at rows 16..17 (by 8)
    # - East Forge Terrace (stepped south by 1 block): cols 38..49 (bx 19..24), rows 4..17 (by 2..8), cliff at rows 18..19 (by 9)
    tier2_blocks = [[False for _ in range(COLS // 2)] for _ in range(ROWS // 2)]
    for by in range(2, 8):
        for bx in range(8, 19):
            tier2_blocks[by][bx] = True
    for by in range(2, 9):
        for bx in range(19, 25):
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

            # Solidify side & north rims of Tier 2 so transitions ONLY occur at staircases
            if not up:
                set_solid_rect(bx * 2, by * 2, bx * 2 + 1, by * 2)
            if not left:
                set_solid_rect(bx * 2, by * 2, bx * 2, by * 2 + 1)
            if not right:
                set_solid_rect(bx * 2 + 1, by * 2, bx * 2 + 1, by * 2 + 1)

    stair_blocks = {
        (9, 8): 0,    # West stair left (cols 18..19)
        (10, 8): 2,   # West stair right (cols 20..21)
        (13, 8): 0,   # Center stair left (cols 26..27)
        (14, 8): 2,   # Center stair right (cols 28..29)
        (20, 9): 0,   # East stair left (cols 40..41)
        (21, 9): 2,   # East stair right (cols 42..43)
    }
    for by in range(1, ROWS // 2):
        for bx in range(COLS // 2):
            if is_t2(bx, by) or not is_t2(bx, by - 1):
                continue

            if (bx, by) in stair_blocks:
                stamp_terrain_block(cliff_layer, bx, by, stair_blocks[(bx, by)], 6)
                set_walk_rect(bx * 2, by * 2, bx * 2 + 1, by * 2 + 1)
                continue

            left_has_cliff = not is_t2(bx - 1, by) and is_t2(bx - 1, by - 1)
            right_has_cliff = not is_t2(bx + 1, by) and is_t2(bx + 1, by - 1)
            right_is_t2 = is_t2(bx + 1, by)
            left_is_t2 = is_t2(bx - 1, by)

            if not left_has_cliff and not left_is_t2:
                sbx = 5
            elif not right_has_cliff and not right_is_t2:
                sbx = 7
            else:
                sbx = 6
            stamp_terrain_block(cliff_layer, bx, by, sbx, 4)
            set_solid_rect(bx * 2, by * 2, bx * 2 + 1, by * 2 + 1)

    # --- 3. CONNECTED VILLAGE ROADS (Left <-> Center <-> Right & Center <-> South & Stairs) ---
    road_mask = [[False for _ in range(COLS)] for _ in range(ROWS)]

    def pave_rect(c0: int, r0: int, c1: int, r1: int) -> None:
        for r in range(r0, r1 + 1):
            for c in range(c0, c1 + 1):
                if 0 <= c < COLS and 0 <= r < ROWS:
                    road_mask[r][c] = True

    # Main West-East Road on Tier 1 (cols 0..59, rows 23..24)
    pave_rect(0, 23, COLS - 1, 24)
    # Central Village Crossroads Square right south of Central Staircase
    pave_rect(25, 21, 30, 25)
    # North spur up Central Staircase -> Elder & East across Tier 2 to Orin -> down East Staircase
    pave_rect(26, 13, 29, 20)
    pave_rect(18, 13, 44, 15)  # Connects West Staircase, Elder Sanctuary, and East Forge on Tier 2!
    pave_rect(18, 15, 21, 23)  # Path down West Staircase to West Road
    pave_rect(40, 15, 43, 23)  # Path down East Staircase to East Road
    # South Road down to South Exit Portal
    pave_rect(27, 25, 28, ROWS - 1)
    # Side yard path spurs to Bloomer (SW), Luna (E), Tier 2 Scholar Cottage, and East Gate Cottage
    pave_rect(23, 29, 27, 30)
    pave_rect(44, 24, 46, 28)
    pave_rect(34, 12, 35, 13)
    pave_rect(50, 21, 51, 23)

    def has_road(c: int, r: int) -> bool:
        if 0 <= c < COLS and 0 <= r < ROWS:
            return road_mask[r][c]
        return True

    for r in range(ROWS):
        for c in range(COLS):
            if not road_mask[r][c]:
                continue
            bx, by = c // 2, r // 2
            if (bx, by) in stair_blocks:
                continue

            u = has_road(c, r - 1)
            d = has_road(c, r + 1)
            l = has_road(c - 1, r)
            ri = has_road(c + 1, r)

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

    # --- 4. BUILDINGS (logical village districts + solid lower footprints + overhead roofs) ---
    def place_building(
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

    # 1) Village Elder's Sanctuary (Monastery, 6x10) on Center-North Tier 2 (cols 25..30, rows 3..12)
    place_building("monastery", 25, 3, solid_top_offset=6, solid_rows=4)

    # 2) Elder's Archive Cottage (House1, 4x6) on West wing of Tier 2 (cols 18..21, rows 6..11)
    place_building("house1", 18, 6, solid_top_offset=3, solid_rows=3)

    # 3) Scholar's Council Cottage (House3, 4x6) on Center-East wing of Tier 2 (cols 33..36, rows 6..11)
    place_building("house3", 33, 6, solid_top_offset=3, solid_rows=3)

    # 4) Blacksmith Orin's Forge Workshop (Barracks, 6x8) on East Tier 2 (cols 40..45, rows 6..13)
    place_building("barracks", 40, 6, solid_top_offset=4, solid_rows=4)

    # 5) Guard Gareth's West Gate Watchtower (Tower, 4x8) & Garrison (Archery, 6x8) clear of Tier 2 cliff
    place_building("tower", 5, 14, solid_top_offset=4, solid_rows=4)
    place_building("archery", 9, 14, solid_top_offset=4, solid_rows=4)

    # 6) East Gatehouse Cottage (House2, 4x6) on East Tier 1 clear of Tier 2 cliff (cols 50..53, rows 15..20)
    place_building("house2", 50, 15, solid_top_offset=3, solid_rows=3)

    # 7) West Quarter Farmer's Cottage (House1, 4x6) on South-West Tier 1 (cols 11..14, rows 26..31)
    place_building("house1", 11, 26, solid_top_offset=3, solid_rows=3)

    # 8) Healer Bloomer's Apothecary Cottage (House2, 4x6) on South-West Tier 1 (cols 17..20, rows 27..32)
    place_building("house2", 17, 27, solid_top_offset=3, solid_rows=3)

    # 9) Village Neighbor Cottage (House1, 4x6) on South-East Tier 1 (cols 33..36, rows 28..33)
    place_building("house1", 33, 28, solid_top_offset=3, solid_rows=3)

    # 10) Village Artisan Cottage (House2, 4x6) on South-East Tier 1 (cols 39..42, rows 27..32)
    place_building("house2", 39, 27, solid_top_offset=3, solid_rows=3)

    # 11) Luna's Cottage (House3, 4x6) on East Tier 1 south of East Road (cols 47..50, rows 26..31)
    place_building("house3", 47, 26, solid_top_offset=3, solid_rows=3)

    # --- 5. DECORATIVE LOGICAL PROPS ---
    def place_deco(prop_name: str, dest_col: int, dest_row: int, solid: bool = False) -> None:
        sx, sy, w_cells, h_cells = prop_rects[prop_name]
        decor_layer.stamp_non_empty(props_img, dest_col, dest_row, sx, sy, w_cells, h_cells)
        if solid:
            set_solid_rect(dest_col, dest_row, dest_col + w_cells - 1, dest_row + h_cells - 1)

    # Blacksmith Orin's forge yard props
    place_deco("wood_stack", 46, 12, solid=True)
    place_deco("rock2", 38, 11, solid=True)
    place_deco("tool1", 39, 13, solid=False)   # Hammer
    place_deco("tool3", 46, 10, solid=False)   # Forged blade
    place_deco("tool4", 38, 9, solid=False)    # Pickaxe
    place_deco("stump1", 46, 15, solid=True)

    # Healer Bloomer's & West Farmer's herb garden, pumpkins & scarecrow
    place_deco("bush2", 34, 19, solid=True)
    set_walk_rect(34, 19, 36, 21)
    set_solid_rect(35, 20, 35, 20)
    place_deco("bush3", 23, 25, solid=True)
    set_walk_rect(23, 25, 25, 27)
    set_solid_rect(24, 26, 24, 26)
    place_deco("mushroom1", 17, 33, solid=False)
    place_deco("mushroom2", 20, 33, solid=False)
    place_deco("herb1", 21, 31, solid=False)
    place_deco("herb2", 15, 28, solid=False)
    place_deco("pumpkin", 21, 27, solid=False)
    place_deco("pumpkin", 10, 30, solid=False)
    place_deco("scarecrow", 7, 26, solid=False)
    set_solid_rect(8, 28, 9, 29)

    # Guard Gareth's West road weapon tool & rock
    place_deco("tool2", 13, 21, solid=False)
    place_deco("rock3", 15, 21, solid=True)

    # Crossroads signpost, Scholar cottage, East Gatehouse & South-East residential accents
    place_deco("signpost", 30, 25, solid=False)
    set_solid_rect(30, 27, 31, 27)
    place_deco("herb2", 32, 11, solid=False)
    place_deco("bush1", 51, 28, solid=True)
    set_walk_rect(51, 28, 53, 30)
    set_solid_rect(52, 29, 52, 29)
    place_deco("mushroom1", 45, 30, solid=False)
    place_deco("herb1", 37, 32, solid=False)
    place_deco("rock1", 31, 30, solid=True)
    place_deco("rock4", 46, 20, solid=True)
    place_deco("wood_stack", 48, 20, solid=True)
    place_deco("bush4", 22, 10, solid=True)
    set_walk_rect(22, 10, 24, 12)
    set_solid_rect(23, 11, 23, 11)

    # --- 6. LATE-NIGHT WOOD PERIMETER TREES (4 borders + openings at Left, Right, Bottom) ---
    tree_placements: list[tuple[int, int, str, bool]] = []

    def add_tree_at_trunk(trunk_c: int, trunk_r: int, kind: str, inner_overhead: bool = False) -> None:
        tree_placements.append((trunk_c, trunk_r, kind, inner_overhead))

    # Solid perimeter ring around all 4 edges EXCEPT the 3 road exits!
    set_solid_rect(0, 0, COLS - 1, 3)               # Top border
    set_solid_rect(0, ROWS - 4, COLS - 1, ROWS - 1) # Bottom border
    set_solid_rect(0, 0, 3, ROWS - 1)               # Left border
    set_solid_rect(COLS - 4, 0, COLS - 1, ROWS - 1) # Right border

    # Carve clean walkable gaps for the 3 exits!
    set_walk_rect(0, 23, 5, 24)               # Left (West) exit road
    set_walk_rect(COLS - 6, 23, COLS - 1, 24) # Right (East) exit road
    set_walk_rect(27, ROWS - 6, 28, ROWS - 1) # Bottom (South) exit road

    tree_kinds = ["tree1", "tree2", "tree3", "tree4"]

    # Top border forest (keep Monastery spire at cols 25..30 clear of front overlap)
    for c in range(3, COLS - 3, 4):
        add_tree_at_trunk(c, 2, tree_kinds[(c // 4) % 4], inner_overhead=False)
        if not (24 <= c <= 31):
            add_tree_at_trunk(c + 1, 4, tree_kinds[(c // 4 + 2) % 4], inner_overhead=False)

    # Bottom border forest (leave clean gap around South Road cols 25..30)
    # Both bottom rows use overhead canopies sorted by trunk row so row 40 draws cleanly over row 38
    for c in range(3, COLS - 3, 4):
        if 25 <= c <= 30:
            continue
        add_tree_at_trunk(c, 38, tree_kinds[(c // 4 + 1) % 4], inner_overhead=True)
        if not (24 <= c + 1 <= 31):
            add_tree_at_trunk(c + 1, 40, tree_kinds[(c // 4 + 3) % 4], inner_overhead=True)

    # Left border forest (all on unified sorted Trees layer -> clean depth overlap)
    for r in range(6, ROWS - 4, 4):
        if 21 <= r <= 26:
            continue
        add_tree_at_trunk(1, r, tree_kinds[(r // 4) % 4], inner_overhead=False)
        if not (20 <= r + 2 <= 27):
            add_tree_at_trunk(3, r + 2, tree_kinds[(r // 4 + 2) % 4], inner_overhead=False)

    # Right border forest (all on unified sorted Trees layer -> clean depth overlap)
    for r in range(6, ROWS - 4, 4):
        if 21 <= r <= 26:
            continue
        add_tree_at_trunk(56, r, tree_kinds[(r // 4 + 1) % 4], inner_overhead=False)
        if not (20 <= r + 2 <= 27):
            add_tree_at_trunk(58, r + 2, tree_kinds[(r // 4 + 3) % 4], inner_overhead=False)

    # Extra scenic corner groves inside the forest rim
    for tc, tr, tk, io in [
        (6, 7, "tree1", True),
        (10, 9, "tree3", True),
        (52, 7, "tree2", True),
        (52, 11, "tree4", True),
        (6, 34, "tree3", True),
        (52, 34, "tree1", True),
        (48, 36, "tree4", True),
    ]:
        add_tree_at_trunk(tc, tr, tk, inner_overhead=io)

    # Strictly sort ALL trees top-to-bottom (trunk_row) and alpha-composite them onto
    # offscreen canvases so overlapping pines & canopies never clip along 16x16 grid borders!
    tree_placements.sort(key=lambda item: (item[1], item[0]))

    trees_canvas = Image.new("RGBA", (WIDTH_PX, HEIGHT_PX), (0, 0, 0, 0))
    overhead_trees_canvas = Image.new("RGBA", (WIDTH_PX, HEIGHT_PX), (0, 0, 0, 0))

    for tc, tr, kind, inner_overhead in tree_placements:
        sx, sy, w_cells, h_cells = prop_rects[kind]
        tree_im = props_img.crop((sx * GRID, sy * GRID, (sx + w_cells) * GRID, (sy + h_cells) * GRID))
        dest_x = (tc - 2) * GRID
        dest_y = (tr - (h_cells - 1)) * GRID

        if inner_overhead:
            canopy_h_px = (h_cells - 2) * GRID
            canopy_im = tree_im.crop((0, 0, tree_im.width, canopy_h_px))
            trunk_im = tree_im.crop((0, canopy_h_px, tree_im.width, tree_im.height))
            overhead_trees_canvas.alpha_composite(canopy_im, (dest_x, dest_y))
            trees_canvas.alpha_composite(trunk_im, (dest_x, dest_y + canopy_h_px))
        else:
            trees_canvas.alpha_composite(tree_im, (dest_x, dest_y))

        set_solid_rect(tc, tr - 1, tc + 1, tr)

    # Pack unique non-empty 16x16 tiles from trees_canvas and overhead_trees_canvas into FOREST_ATLAS_PATH
    forest_cells: list[tuple[str, int, int, Image.Image]] = []
    for layer_tag, src_canvas in [("base", trees_canvas), ("over", overhead_trees_canvas)]:
        for r in range(ROWS):
            for c in range(COLS):
                cell_im = src_canvas.crop((c * GRID, r * GRID, (c + 1) * GRID, (r + 1) * GRID))
                if cell_im.getbbox() is not None:
                    forest_cells.append((layer_tag, c, r, cell_im))

    forest_cols = 32
    forest_rows = max(1, (len(forest_cells) + forest_cols - 1) // forest_cols)
    forest_atlas = Image.new("RGBA", (forest_cols * GRID, forest_rows * GRID), (0, 0, 0, 0))
    trees_layer = TileLayerGrid(forest_cols)
    overhead_trees_layer = TileLayerGrid(forest_cols)

    for idx, (layer_tag, c, r, cell_im) in enumerate(forest_cells):
        fc = idx % forest_cols
        fr = idx // forest_cols
        forest_atlas.alpha_composite(cell_im, (fc * GRID, fr * GRID))
        if layer_tag == "base":
            trees_layer.set(c, r, fc, fr)
        else:
            overhead_trees_layer.set(c, r, fc, fr)

    forest_atlas.save(FOREST_ATLAS_PATH)

    # Flanking bushes at the 3 road exits
    for bc, br, bname in [
        (4, 21, "bush1"),
        (4, 25, "bush3"),
        (53, 21, "bush2"),
        (53, 25, "bush4"),
        (24, 36, "bush1"),
        (29, 36, "bush3"),
    ]:
        place_deco(bname, bc, br, solid=False)
        set_solid_rect(bc + 1, br + 1, bc + 1, br + 1)

    # Ensure road paths are 100% walkable
    for r in range(ROWS):
        for c in range(COLS):
            if road_mask[r][c]:
                col_grid[r][c] = 0

    # --- 7. ENTITIES ---
    player_spawn = (27 * GRID, 23 * GRID)  # (432, 368) at Central Crossroads

    npcs = [
        ("elder", "Village Elder", "npc-elder", 28 * GRID, 13 * GRID),
        ("orin", "Blacksmith Orin", "npc-orin", 42 * GRID, 14 * GRID),
        ("gareth", "Guard Gareth", "npc-gareth", 11 * GRID, 22 * GRID),
        ("bloomer", "Healer Bloomer", "npc-bloomer", 23 * GRID, 30 * GRID),
        ("luna", "Luna", "npc-luna", 45 * GRID, 27 * GRID),
    ]
    eternal_torch = ("village-candle-torch", "MQ7", "red", 26 * GRID, 13 * GRID)

    portals = [
        ("to_east", "east_late_night", "to_village", "East Late-Night Woods", (COLS - 1) * GRID, 23 * GRID, 16, 32, (COLS - 3) * GRID, 23 * GRID),
        ("to_west", "west_late_night", "to_village", "West Late-Night Woods", 0, 23 * GRID, 16, 32, 2 * GRID, 23 * GRID),
        ("to_south", "south_late_night", "to_village", "South Late-Night Woods", 27 * GRID, (ROWS - 1) * GRID, 32, 16, 27 * GRID, (ROWS - 3) * GRID),
    ]

    for _, _, _, nx, ny in npcs:
        nc, nr = nx // GRID, ny // GRID
        set_walk_rect(nc, nr, nc, nr)
    tc, tr = eternal_torch[3] // GRID, eternal_torch[4] // GRID
    set_walk_rect(tc, tr, tc, tr)
    set_walk_rect(player_spawn[0] // GRID, player_spawn[1] // GRID, player_spawn[0] // GRID, player_spawn[1] // GRID)

    # Verify BFS reachability from PlayerSpawn & ensure no isolated walkable islands exist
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

    for npc_code, _, _, nx, ny in npcs:
        assert (nx // GRID, ny // GRID) in visited, f"NPC {npc_code} unreachable!"
    for pid, _, _, _, px, py, pw, ph, lx, ly in portals:
        assert (px // GRID, py // GRID) in visited, f"Portal {pid} unreachable!"
        assert (lx // GRID, ly // GRID) in visited, f"Portal {pid} landing unreachable!"
    assert (eternal_torch[3] // GRID, eternal_torch[4] // GRID) in visited, "Torch unreachable!"

    # Seal any isolated walkable pocket inside border forests so no stray 0 cell is unreachable
    for r in range(ROWS):
        for c in range(COLS):
            if col_grid[r][c] == 0 and (c, r) not in visited:
                col_grid[r][c] = 1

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
    for npc_code, display_name, sprite_key, nx, ny in npcs:
        entities.append({
            "__identifier": "NpcSpawn",
            "__grid": [nx // GRID, ny // GRID],
            "px": [nx, ny],
            "width": 24,
            "height": 24,
            "fieldInstances": [
                {"__identifier": "npcCode", "__type": "String", "__value": npc_code},
                {"__identifier": "displayName", "__type": "String", "__value": display_name},
                {"__identifier": "spriteKey", "__type": "String", "__value": sprite_key},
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

    return {
        "identifier": "shivering_candle",
        "uid": 1001,
        "worldX": 0,
        "worldY": 0,
        "pxWid": WIDTH_PX,
        "pxHei": HEIGHT_PX,
        "bgColor": "#141219",
        "layerInstances": layer_instances,
    }


def render_preview(level: dict, out_path: Path, show_collision: bool = False) -> None:
    terrain_img = Image.open(TERRAIN_ATLAS_PATH).convert("RGBA")
    props_img = Image.open(PROPS_ATLAS_PATH).convert("RGBA")
    forest_img = Image.open(FOREST_ATLAS_PATH).convert("RGBA")
    tileset_imgs = {
        TERRAIN_TILESET_UID: terrain_img,
        PROPS_TILESET_UID: props_img,
        FOREST_TILESET_UID: forest_img,
    }

    canvas = Image.new("RGBA", (WIDTH_PX, HEIGHT_PX), (20, 18, 25, 255))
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

    draw = ImageDraw.Draw(canvas, "RGBA")
    if show_collision:
        col_layer = next(l for l in level["layerInstances"] if l["__identifier"] == "Collisions")
        for idx, val in enumerate(col_layer["intGridCsv"]):
            if val != 0:
                c = idx % COLS
                r = idx // COLS
                draw.rectangle([c * GRID, r * GRID, (c + 1) * GRID - 1, (r + 1) * GRID - 1], fill=(239, 68, 68, 95))

    for layer in level["layerInstances"]:
        if layer["__identifier"] == "Entities":
            for ent in layer["entityInstances"]:
                x, y = ent["px"]
                w, h = ent["width"], ent["height"]
                if ent["__identifier"] == "NpcSpawn":
                    code = next(f["__value"] for f in ent["fieldInstances"] if f["__identifier"] == "npcCode")
                    draw.rectangle([x, y, x + 15, y + 15], fill=(59, 130, 246, 200), outline=(255, 255, 255, 255))
                    draw.text((x - 4, y - 10), code, fill=(255, 255, 255, 255))
                elif ent["__identifier"] == "PlayerSpawn":
                    draw.rectangle([x, y, x + 15, y + 15], fill=(34, 197, 94, 220), outline=(255, 255, 255, 255))
                    draw.text((x - 8, y - 10), "SPAWN", fill=(255, 255, 255, 255))
                elif ent["__identifier"] == "MapPortal":
                    draw.rectangle([x, y, x + w - 1, y + h - 1], fill=(168, 85, 247, 170), outline=(255, 255, 255, 255))
                elif ent["__identifier"] == "EternalTorch":
                    draw.rectangle([x, y, x + 15, y + 15], fill=(245, 158, 11, 220), outline=(255, 255, 255, 255))

    canvas.save(out_path)


def update_world_json(preview_dir: Path | None = None) -> None:
    world = json.loads(WORLD_PATH.read_text(encoding="utf-8"))
    new_level = build_shivering_candle_level()

    terrain_img = Image.open(TERRAIN_ATLAS_PATH)
    props_img = Image.open(PROPS_ATLAS_PATH)
    forest_img = Image.open(FOREST_ATLAS_PATH)
    new_defs = {
        TERRAIN_TILESET_UID: {
            "uid": TERRAIN_TILESET_UID,
            "identifier": "TinySwords_ShiveringCandle_Terrain",
            "tileGridSize": GRID,
            "relPath": "/assets/maps/shivering_candle_terrain.png",
            "pxWid": terrain_img.width,
            "pxHei": terrain_img.height,
            "customData": [],
        },
        PROPS_TILESET_UID: {
            "uid": PROPS_TILESET_UID,
            "identifier": "TinySwords_ShiveringCandle_Props",
            "tileGridSize": GRID,
            "relPath": "/assets/maps/shivering_candle_props.png",
            "pxWid": props_img.width,
            "pxHei": props_img.height,
            "customData": [],
        },
        FOREST_TILESET_UID: {
            "uid": FOREST_TILESET_UID,
            "identifier": "TinySwords_ShiveringCandle_Forest",
            "tileGridSize": GRID,
            "relPath": "/assets/maps/shivering_candle_forest.png",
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
        if lvl["identifier"] == "shivering_candle":
            world["levels"][idx] = new_level
            replaced = True
            break
    if not replaced:
        world["levels"].insert(0, new_level)

    WORLD_PATH.write_text(json.dumps(world, indent=2), encoding="utf-8")

    if preview_dir is not None:
        preview_dir.mkdir(parents=True, exist_ok=True)
        render_preview(new_level, preview_dir / "shivering_candle_preview.png", show_collision=False)
        render_preview(new_level, preview_dir / "shivering_candle_collision.png", show_collision=True)


if __name__ == "__main__":
    p_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    update_world_json(p_dir)
    print(f"Updated shivering_candle ({WIDTH_PX}x{HEIGHT_PX}) in {WORLD_PATH}")
