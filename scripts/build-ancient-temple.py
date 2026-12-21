"""Builds the RFCastle_1.0 Abandoned Temple (`ancient_temple`) level in
public/assets/maps/world.ldtk.json and outputs a preview PNG to scratch/ if requested.
"""

from __future__ import annotations

import json
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WORLD_PATH = ROOT / "public" / "assets" / "maps" / "world.ldtk.json"
ASSETS_DIR = ROOT / "public" / "assets" / "RFCastle_1.0"

GRID = 16
COLS = 96
ROWS = 34
WIDTH_PX = COLS * GRID
HEIGHT_PX = ROWS * GRID

MAIN_TILESET_UID = 2
MAIN_TILESET_COLS = 37  # 592 / 16
DECOR_TILESET_UID = 3
DECOR_TILESET_COLS = 32  # 512 / 16


def tile_obj(col: int, row: int, src_c: int, src_r: int, sheet_cols: int, flip: int = 0) -> dict:
    return {
        "px": [col * GRID, row * GRID],
        "src": [src_c * GRID, src_r * GRID],
        "f": flip,
        "t": src_r * sheet_cols + src_c,
    }


class TileGrid:
    def __init__(self, sheet_cols: int) -> None:
        self.sheet_cols = sheet_cols
        self.cells: dict[tuple[int, int], tuple[int, int, int]] = {}

    def set(self, col: int, row: int, src_c: int, src_r: int, flip: int = 0) -> None:
        if 0 <= col < COLS and 0 <= row < ROWS:
            self.cells[(col, row)] = (src_c, src_r, flip)

    def stamp(self, col: int, row: int, src_c: int, src_r: int, w: int, h: int, flip: int = 0) -> None:
        for dr in range(h):
            for dc in range(w):
                self.set(col + dc, row + dr, src_c + dc, src_r + dr, flip)

    def export(self) -> list[dict]:
        return [
            tile_obj(c, r, sc, sr, self.sheet_cols, f)
            for (c, r), (sc, sr, f) in sorted(self.cells.items(), key=lambda item: (item[0][1], item[0][0]))
        ]


def build_temple_data():
    rng = random.Random(10615)

    # Collision grid: 0 = walkable, 1 = solid wall/void/pit, 2 = water
    col_grid = [[1 for _ in range(COLS)] for _ in range(ROWS)]
    walkable = [[False for _ in range(COLS)] for _ in range(ROWS)]
    water_mask = [[False for _ in range(COLS)] for _ in range(ROWS)]
    pit_mask = [[False for _ in range(COLS)] for _ in range(ROWS)]

    def carve_rect(c0: int, r0: int, c1: int, r1: int) -> None:
        for r in range(r0, r1 + 1):
            for c in range(c0, c1 + 1):
                if 0 <= c < COLS and 0 <= r < ROWS:
                    walkable[r][c] = True
                    col_grid[r][c] = 0

    def carve_pit(c0: int, r0: int, c1: int, r1: int) -> None:
        for r in range(r0, r1 + 1):
            for c in range(c0, c1 + 1):
                walkable[r][c] = False
                pit_mask[r][c] = True
                col_grid[r][c] = 1

    def carve_water(c0: int, r0: int, c1: int, r1: int) -> None:
        for r in range(r0, r1 + 1):
            for c in range(c0, c1 + 1):
                walkable[r][c] = False
                water_mask[r][c] = True
                col_grid[r][c] = 2

    # --- 1. CARVE WALKABLE ROOMS & CORRIDORS (East -> West) ---
    # Zone 1: Eastern Entrance Vestibule (cols 78..93, rows 15..22) + lower wing
    carve_rect(78, 15, 93, 22)
    carve_rect(81, 22, 87, 24)

    # Corridor 1 -> 2
    carve_rect(73, 17, 78, 20)

    # Zone 2: Shattered Nave (cols 54..73, rows 15..24) + Upper Shrine Alcove (cols 57..71, rows 6..11)
    carve_rect(54, 15, 73, 24)
    carve_rect(56, 24, 62, 25)
    carve_rect(57, 6, 71, 11)
    carve_rect(63, 12, 65, 14)

    # Corridor 2 -> 3
    carve_rect(49, 17, 54, 20)

    # Zone 3: Collapsed Cloister (cols 34..49, rows 13..24)
    carve_rect(34, 13, 49, 24)
    # Sunken murky water pool inside Zone 3 (walkable paths around all 4 sides)
    carve_water(38, 16, 41, 19)

    # Zone 4: Vanguard Gauntlet Corridor (cols 21..34, rows 15..20)
    carve_rect(21, 15, 34, 20)

    # Zone 5: Warlordz Throne Sanctum (cols 3..18, rows 11..25)
    carve_rect(3, 11, 18, 25)
    # Wide threshold connecting Zone 4 & Zone 5 (cols 19..20 open at rows 16..19)
    carve_rect(19, 16, 20, 19)

    # Solid pier bases at Grand Archway (Zone 2 cols 62 & 66, row 15) and Entrance Stairway (Zone 1 cols 88 & 92, row 15)
    col_grid[15][62] = 1
    walkable[15][62] = False
    col_grid[15][66] = 1
    walkable[15][66] = False
    col_grid[15][88] = 1
    walkable[15][88] = False
    col_grid[15][92] = 1
    walkable[15][92] = False

    # Internal framed chasm pits in Zone 2 & Zone 3
    carve_pit(64, 21, 68, 23)
    carve_pit(44, 21, 47, 23)

    floor_layer = TileGrid(MAIN_TILESET_COLS)
    wall_layer = TileGrid(MAIN_TILESET_COLS)
    decor_layer = TileGrid(DECOR_TILESET_COLS)
    overhead_layer = TileGrid(MAIN_TILESET_COLS)
    overhead_decor_layer = TileGrid(DECOR_TILESET_COLS)

    # --- 2. FLOOR LAYER ---
    for r in range(ROWS):
        for c in range(COLS):
            if walkable[r][c]:
                sc = c % 4
                sr = 22 + (r % 4)
                if rng.random() < 0.08:
                    sr = 40 + (r % 4)
                floor_layer.set(c, r, sc, sr)

    # Cracked / scorched ruin craters (8x8 from 0..7, 27..34)
    crater_origins = [(82, 16), (55, 16), (42, 13)]
    for cx, cy in crater_origins:
        for dr in range(8):
            for dc in range(8):
                cc, rr = cx + dc, cy + dr
                if 0 <= cc < COLS and 0 <= rr < ROWS and walkable[rr][cc]:
                    floor_layer.set(cc, rr, dc, 27 + dr)

    # Purple-brown stone dais rectangles (0..3, 40..43)
    for r in range(8, 11):
        for c in range(60, 69):
            floor_layer.set(c, r, c % 4, 40 + (r % 4))

    # Warlordz Throne Sanctum ceremonial floor
    for r in range(11, 15):
        for c in range(7, 15):
            floor_layer.set(c, r, c % 4, 40 + (r % 4))
    for r in range(16, 21):
        for c in range(6, 19):
            if (r in (16, 20) or c in (6, 18)) and rng.random() < 0.7:
                floor_layer.set(c, r, 8 + (c % 4), 40 + (r % 4))

    # Wooden plank walkway in Zone 2 above the chasm
    for c in range(64, 68):
        floor_layer.set(c, 19, 26 + (c - 64) % 4, 33)

    # --- 3. AUTO-FRAME BACK WALLS, SIDE BORDERS, AND SHADOWS ---
    def is_room_space(c: int, r: int) -> bool:
        if not (0 <= c < COLS and 0 <= r < ROWS):
            return False
        return walkable[r][c] or water_mask[r][c] or pit_mask[r][c]

    back_wall_bases: list[tuple[int, int]] = []
    back_wall_cells: set[tuple[int, int]] = set()
    for r in range(1, ROWS):
        for c in range(COLS):
            if not is_room_space(c, r - 1) and is_room_space(c, r):
                if c in (63, 64, 65) and r == 15:
                    continue
                back_wall_bases.append((c, r))

    for c, r_floor in back_wall_bases:
        if walkable[r_floor][c]:
            wall_layer.set(c, r_floor, 7 + (c % 8), 11)
        if c % 4 == 0:
            wall_layer.set(c, r_floor - 3, 9, 8)
            wall_layer.set(c, r_floor - 2, 9, 9)
            wall_layer.set(c, r_floor - 1, 9, 10)
        else:
            src_c = 7 + (c % 2) if (c // 2) % 2 == 0 else 10 + (c % 2)
            wall_layer.set(c, r_floor - 3, src_c, 8)
            wall_layer.set(c, r_floor - 2, src_c, 9)
            wall_layer.set(c, r_floor - 1, src_c, 10)
        back_wall_cells.update([(c, r_floor - 3), (c, r_floor - 2), (c, r_floor - 1)])
        if not is_room_space(c, r_floor - 4):
            wall_layer.set(c, r_floor - 4, 7 + (c % 6), 7)
            back_wall_cells.add((c, r_floor - 4))

    # 8-neighbor bitmask perimeter autotiler using RFCastle's transparent-outside 6px/9px rim tiles
    for r in range(ROWS):
        for c in range(COLS):
            if is_room_space(c, r):
                continue

            u = is_room_space(c, r - 1)
            l = is_room_space(c - 1, r)
            ri = is_room_space(c + 1, r)
            ul = is_room_space(c - 1, r - 1)
            ur = is_room_space(c + 1, r - 1)
            wl = (c - 1, r) in back_wall_cells
            wr = (c + 1, r) in back_wall_cells

            # Exposed vertical sides of a back wall next to a walkable passage get clean 6px rim trim
            # placed on overhead_layer so the solid back-wall bricks remain intact underneath!
            if (c, r) in back_wall_cells:
                if l and not ri:
                    overhead_layer.set(c, r, 16, 6)
                elif ri and not l:
                    overhead_layer.set(c, r, 5, 6)
                continue

            if u and l:
                # Inner step corner: room above & left (stone on TOP + LEFT)
                wall_layer.set(c, r, 21, 21)
            elif u and ri:
                # Inner step corner: room above & right (stone on TOP + RIGHT)
                wall_layer.set(c, r, 19, 21)
            elif u:
                # Bottom edge of room (9px stone on TOP, transparent below)
                wall_layer.set(c, r, 18 + (c % 4), 26)
            elif l or wl:
                # Right edge of room/wall (6px stone on LEFT, transparent right)
                if wl and (c - 1, r - 1) not in back_wall_cells:
                    wall_layer.set(c, r, 24, 22)
                else:
                    wall_layer.set(c, r, 16, 6)
            elif ri or wr:
                # Left edge of room/wall (6px stone on RIGHT, transparent left)
                if wr and (c + 1, r - 1) not in back_wall_cells:
                    wall_layer.set(c, r, 16, 22)
                else:
                    wall_layer.set(c, r, 5, 6)
            elif ul and not u and not l:
                # Outer bottom-right corner (6x9 stone in top-left)
                wall_layer.set(c, r, 24, 26)
            elif ur and not u and not ri:
                # Outer bottom-left corner (6x9 stone in top-right)
                wall_layer.set(c, r, 16, 26)

    # --- 4. ARCHITECTURAL FEATURES ON BACK WALLS & ROOMS ---
    def stamp_wall_feature(c: int, r_floor: int, src_c: int, src_r: int, w: int, h: int, top_offset: int) -> None:
        wall_layer.stamp(c, r_floor - top_offset, src_c, src_r, w, h)

    # Helper to stamp tall wall pillars (3, 7..11) / (18, 7..11) cleanly:
    # top shaft (r_floor-5 .. r_floor-2) on overhead_layer over intact wall bricks;
    # base (r_floor-1) on wall_layer so it never occludes the player standing at r_floor.
    def place_wall_pillar(c: int, r_floor: int, left_side: bool = True) -> None:
        sc = 3 if left_side else 18
        overhead_layer.stamp(c, r_floor - 5, sc, 7, 1, 4)
        wall_layer.stamp(c, r_floor - 1, sc, 10, 1, 1)

    # Zone 1 Back Wall (r_floor = 15):
    wall_layer.set(79, 13, 0, 3)
    wall_layer.set(79, 14, 0, 4)
    stamp_wall_feature(81, 15, 2, 1, 4, 4, 4)   # Candle niche
    stamp_wall_feature(86, 15, 0, 7, 2, 4, 4)   # Gothic window
    place_wall_pillar(80, 15, left_side=True)
    # Entrance Stairway Portal Archway on North-East Wall (cols 88..92, rows 10..15):
    # - Row 10..12 arch crown on overhead_layer (keeps wall cap intact behind rounded corners)
    # - Rows 11..15 stairs & side piers on wall_layer so the player walks ON TOP of stairs, never clipped underneath!
    wall_layer.stamp(88, 11, 26, 14, 5, 5)
    overhead_layer.stamp(88, 10, 26, 13, 5, 3)

    # Zone 2 Upper Shrine Alcove Back Wall (r_floor = 6, cols 57..71):
    wall_layer.set(58, 4, 0, 3)
    wall_layer.set(58, 5, 0, 4)
    stamp_wall_feature(60, 6, 0, 7, 2, 4, 4)   # Left gothic window
    stamp_wall_feature(67, 6, 20, 7, 2, 4, 4)  # Right gothic window
    wall_layer.set(70, 4, 21, 3)
    wall_layer.set(70, 5, 21, 4)
    place_wall_pillar(59, 6, left_side=True)
    place_wall_pillar(69, 6, left_side=False)

    # Grand Stone Archway connecting Zone 2 Main Nave & Upper Shrine (cols 62..66, rows 10..16)
    wall_layer.stamp(62, 10, 0, 13, 5, 7)
    overhead_layer.stamp(62, 10, 0, 13, 5, 3)

    # Zone 2 Main Nave Back Walls flanking the archway:
    stamp_wall_feature(56, 15, 2, 1, 4, 4, 4)   # Left candle niche
    stamp_wall_feature(68, 15, 16, 1, 4, 4, 4)  # Right iron-grate cobwebbed door

    # Broken half-arches framing Zone 2 corridor transitions:
    # lower piers (rows 15..17) on wall_layer, upper arch overhang (rows 12..14) on overhead_layer
    wall_layer.stamp(54, 15, 6, 16, 2, 3)
    overhead_layer.stamp(54, 12, 6, 13, 2, 3)
    wall_layer.stamp(72, 15, 15, 16, 2, 3)
    overhead_layer.stamp(72, 12, 15, 13, 2, 3)

    # Zone 3 Cloister Back Wall (r_floor = 13, cols 34..49):
    stamp_wall_feature(36, 13, 16, 1, 4, 4, 4)  # Cobwebbed grate door
    stamp_wall_feature(41, 13, 0, 7, 2, 4, 4)   # Gothic window
    stamp_wall_feature(44, 13, 2, 1, 4, 4, 4)   # Candle niche
    place_wall_pillar(35, 13, left_side=True)
    place_wall_pillar(48, 13, left_side=False)

    # Zone 4 Vanguard Gauntlet Back Wall (r_floor = 15, cols 21..34):
    stamp_wall_feature(22, 15, 2, 1, 4, 4, 4)   # Left candle niche
    stamp_wall_feature(27, 15, 0, 7, 2, 4, 4)   # Center gothic window
    stamp_wall_feature(30, 15, 2, 1, 4, 4, 4)   # Right candle niche
    place_wall_pillar(26, 15, left_side=True)
    place_wall_pillar(29, 15, left_side=False)

    # Zone 5 Warlordz Boss Sanctum Back Wall (r_floor = 11, cols 3..18):
    # Ornate Carved Temple Relief centered behind Eternal Torch (cols 7..14, rows 7..10)
    wall_layer.stamp(7, 7, 23, 0, 8, 4)
    stamp_wall_feature(4, 11, 0, 7, 2, 4, 4)
    stamp_wall_feature(16, 11, 20, 7, 2, 4, 4)
    place_wall_pillar(6, 11, left_side=True)
    place_wall_pillar(15, 11, left_side=False)

    # Grand Archway Threshold into Boss Sanctum (cols 19..20, r_floor = 16 -> wall bricks remain at rows 12..15)
    place_wall_pillar(19, 16, left_side=True)
    place_wall_pillar(20, 16, left_side=False)

    # --- 5. WATER POOL & CHASM PITS (with full 4-corner stone frames) ---
    # Zone 3 Water Pool (cols 38..41, rows 16..19)
    # Stone curb outer frame sits on rows 15 & 20 and cols 37 & 42 (visual curb, solid edge)
    for r in range(16, 20):
        for c in range(38, 42):
            if r == 16:
                wall_layer.set(c, r, 18 + (c % 4), 28)
            elif r == 19:
                wall_layer.set(c, r, 18 + (c % 4), 32)
            else:
                wall_layer.set(c, r, 19, 34)
    for c in range(38, 42):
        wall_layer.set(c, 15, 18 + (c % 4), 27)
        wall_layer.set(c, 20, 18 + (c % 4), 33)
    for r in range(16, 20):
        wall_layer.set(37, r, 17, 29 + (r % 2))
        wall_layer.set(42, r, 24, 29 + (r % 2))
    wall_layer.set(37, 15, 17, 27)
    wall_layer.set(42, 15, 24, 27)
    wall_layer.set(37, 20, 17, 33)
    wall_layer.set(42, 20, 24, 33)

    # Chasm Pits: Zone 2 (cols 64..68, rows 21..23) and Zone 3 (cols 44..47, rows 21..23)
    for (p_c0, p_r0, p_c1, p_r1) in [(64, 21, 68, 23), (44, 21, 47, 23)]:
        for r in range(p_r0, p_r1 + 1):
            for c in range(p_c0, p_c1 + 1):
                if r == p_r0:
                    wall_layer.set(c, r, 18 + (c % 4), 23)
                elif r == p_r0 + 1:
                    wall_layer.set(c, r, 18 + (c % 4), 24)
                else:
                    wall_layer.set(c, r, 18 + (c % 4), 25)
        for c in range(p_c0, p_c1 + 1):
            wall_layer.set(c, p_r0 - 1, 18 + (c % 4), 22)
            wall_layer.set(c, p_r1 + 1, 18 + (c % 4), 26)
        for r in range(p_r0, p_r1 + 1):
            wall_layer.set(p_c0 - 1, r, 17, 23 + ((r - p_r0) % 2))
            wall_layer.set(p_c1 + 1, r, 24, 23 + ((r - p_r0) % 2))
        # 4 outer corners of chasm pit frame
        wall_layer.set(p_c0 - 1, p_r0 - 1, 17, 22)
        wall_layer.set(p_c1 + 1, p_r0 - 1, 24, 22)
        wall_layer.set(p_c0 - 1, p_r1 + 1, 17, 26)
        wall_layer.set(p_c1 + 1, p_r1 + 1, 24, 26)

    # --- 6. FREESTANDING PILLARS (solid base collision + overhead caps) ---
    def place_wide_pillar(c: int, r_base: int, mossy: bool = False) -> None:
        for dc in (0, 1):
            col_grid[r_base][c + dc] = 1
            walkable[r_base][c + dc] = False
        src_c = 29 if mossy else 23
        src_r = 27 if mossy else 7
        wall_layer.stamp(c, r_base - 1, src_c, src_r + 3, 2, 2)
        overhead_layer.stamp(c, r_base - 4, src_c, src_r, 2, 3)

    def place_narrow_pillar(c: int, r_base: int, mossy: bool = False) -> None:
        col_grid[r_base][c] = 1
        walkable[r_base][c] = False
        src_c = 26 if mossy else 21
        src_r = 27 if mossy else 13
        wall_layer.stamp(c, r_base - 1, src_c, src_r + 3, 1, 2)
        overhead_layer.stamp(c, r_base - 4, src_c, src_r, 1, 3)

    # Zone 2 Upper Shrine Pillars
    place_wide_pillar(60, 10)
    place_wide_pillar(67, 10)

    # Zone 3 Mossy Ruined Pillars cleanly framing the sunken pool
    place_wide_pillar(34, 18, mossy=True)
    place_wide_pillar(43, 18, mossy=True)
    place_narrow_pillar(40, 22, mossy=True)

    # Zone 4 Gauntlet Pillars
    place_narrow_pillar(25, 16)
    place_narrow_pillar(30, 16)

    # Zone 5 Boss Sanctum Pillars (corners clear of Warlordz's row 18 dash lane)
    place_wide_pillar(4, 15)
    place_wide_pillar(16, 15)
    place_wide_pillar(4, 23)
    place_wide_pillar(16, 23)

    # --- 7. DECORATIVE LAYER & OVERHEAD PILLAR BANNERS ---
    # Frayed Carpets / Rugs
    decor_layer.stamp(9, 12, 8, 23, 4, 6)    # Vertical crimson rug under Eternal Torch
    decor_layer.stamp(12, 16, 1, 23, 6, 4)   # Horizontal crimson rug in Sanctum
    decor_layer.stamp(24, 16, 13, 15, 6, 4)  # Gauntlet teal rug
    decor_layer.stamp(62, 7, 13, 15, 6, 4)   # Upper Shrine teal rug

    # Torn Banners on back walls (avoiding gothic windows!)
    decor_layer.stamp(85, 12, 5, 1, 2, 3)    # Zone 1
    decor_layer.stamp(63, 3, 1, 1, 3, 4)     # Zone 2 Upper Shrine center banner
    decor_layer.stamp(57, 3, 7, 1, 2, 3)     # Zone 2 Upper Shrine left
    decor_layer.stamp(39, 10, 5, 4, 2, 3)    # Zone 3 Teal banner
    decor_layer.stamp(47, 10, 5, 1, 2, 3)    # Zone 3 Crimson banner

    # Torn Banners hung on Freestanding Pillars (in OverheadDecor so they sit cleanly over pillar shafts!)
    overhead_decor_layer.stamp(60, 8, 5, 4, 2, 3)
    overhead_decor_layer.stamp(67, 8, 5, 4, 2, 3)
    overhead_decor_layer.stamp(4, 13, 5, 1, 2, 3)
    overhead_decor_layer.stamp(16, 13, 5, 1, 2, 3)
    overhead_decor_layer.stamp(4, 21, 5, 4, 2, 3)
    overhead_decor_layer.stamp(16, 21, 5, 4, 2, 3)

    # Pots, Barrels, & Buckets (all cleanly on floor tiles)
    decor_layer.set(79, 15, 2, 8)
    decor_layer.set(79, 16, 2, 9)
    decor_layer.set(93, 16, 3, 8)
    decor_layer.set(93, 17, 3, 9)
    decor_layer.stamp(86, 22, 5, 8, 1, 2)    # Barrel
    decor_layer.set(58, 6, 1, 9)             # Small green pot
    decor_layer.set(70, 10, 2, 11)           # Brown pot inside Upper Shrine
    decor_layer.stamp(35, 13, 5, 8, 1, 2)    # Barrel in cloister
    decor_layer.set(18, 11, 3, 10)
    decor_layer.set(18, 12, 3, 11)

    # Broken Rubble / Rocks
    decor_layer.stamp(83, 22, 10, 8, 2, 2)
    decor_layer.stamp(56, 23, 13, 8, 3, 2)
    decor_layer.stamp(46, 13, 17, 8, 3, 2)
    decor_layer.stamp(35, 22, 21, 8, 2, 2)
    decor_layer.stamp(5, 23, 10, 10, 2, 2)

    # Scattered Bones, Skulls, and Bone Piles
    decor_layer.stamp(81, 18, 12, 4, 2, 2)
    decor_layer.set(76, 19, 15, 1)
    decor_layer.stamp(64, 7, 23, 4, 2, 2)
    decor_layer.set(62, 17, 12, 2)
    decor_layer.stamp(49, 19, 12, 4, 2, 2)
    decor_layer.set(38, 21, 15, 5)
    decor_layer.stamp(22, 18, 23, 4, 2, 2)
    decor_layer.set(14, 21, 15, 1)
    decor_layer.set(7, 20, 16, 2)

    # --- 8. ENTITIES (Spawn, Portal, Monsters, Eternal Torch, Ambient Lights) ---
    entities = [
        {
            "__identifier": "PlayerSpawn",
            "__grid": [90, 17],
            "px": [90 * GRID, 17 * GRID],
            "width": 16,
            "height": 16,
            "fieldInstances": [],
        },
        {
            "__identifier": "MapPortal",
            "__grid": [89, 15],
            "px": [89 * GRID, 15 * GRID],
            "width": 48,
            "height": 16,
            "fieldInstances": [
                {"__identifier": "portalId", "__type": "String", "__value": "to_west"},
                {"__identifier": "targetMap", "__type": "String", "__value": "west_late_night"},
                {"__identifier": "targetPortalId", "__type": "String", "__value": "to_temple"},
                {"__identifier": "label", "__type": "String", "__value": "West Late-Night Woods"},
                {"__identifier": "landingX", "__type": "Int", "__value": 90 * GRID},
                {"__identifier": "landingY", "__type": "Int", "__value": 17 * GRID},
            ],
        },
        # Monsters scattered across all 5 zones (92 regular + 1 Boss = 93 total)
        {
            "__identifier": "MonsterZone",
            "__grid": [83, 18],
            "px": [83 * GRID, 18 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "corrupted-goblin"},
                {"__identifier": "count", "__type": "Int", "__value": 3},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 48},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [82, 23],
            "px": [82 * GRID, 23 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "corrupted-goblin"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 36},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [76, 18],
            "px": [76 * GRID, 18 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "spider"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [68, 17],
            "px": [68 * GRID, 17 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "corrupted-goblin"},
                {"__identifier": "count", "__type": "Int", "__value": 3},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 52},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [71, 20],
            "px": [71 * GRID, 20 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "corrupted-goblin"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 36},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [58, 18],
            "px": [58 * GRID, 18 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "spider"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 40},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [56, 16],
            "px": [56 * GRID, 16 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "spider"},
                {"__identifier": "count", "__type": "Int", "__value": 1},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [59, 23],
            "px": [59 * GRID, 23 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "corrupted-goblin"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 36},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [64, 8],
            "px": [64 * GRID, 8 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "goblin-stalker"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 36},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [60, 7],
            "px": [60 * GRID, 7 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "goblin-stalker"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [69, 8],
            "px": [69 * GRID, 8 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "goblin-stalker"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [51, 18],
            "px": [51 * GRID, 18 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "corrupted-goblin"},
                {"__identifier": "count", "__type": "Int", "__value": 1},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 28},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [46, 17],
            "px": [46 * GRID, 17 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "goblin-stalker"},
                {"__identifier": "count", "__type": "Int", "__value": 3},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 44},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [36, 21],
            "px": [36 * GRID, 21 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "corrupted-goblin"},
                {"__identifier": "count", "__type": "Int", "__value": 3},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 44},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [38, 22],
            "px": [38 * GRID, 22 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "corrupted-goblin"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 36},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [46, 15],
            "px": [46 * GRID, 15 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "spider"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 36},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [36, 15],
            "px": [36 * GRID, 15 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "spider"},
                {"__identifier": "count", "__type": "Int", "__value": 1},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [41, 14],
            "px": [41 * GRID, 14 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "goblin-stalker"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 36},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [29, 17],
            "px": [29 * GRID, 17 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "goblin-stalker"},
                {"__identifier": "count", "__type": "Int", "__value": 3},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 44},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [33, 18],
            "px": [33 * GRID, 18 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "goblin-stalker"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [26, 18],
            "px": [26 * GRID, 18 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "goblin-stalker"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [22, 17],
            "px": [22 * GRID, 17 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "goblin-stalker"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 36},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [93, 22],
            "px": [93 * GRID, 22 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "corrupted-goblin"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [16, 25],
            "px": [16 * GRID, 25 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "goblin-stalker"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [45, 24],
            "px": [45 * GRID, 24 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "spider"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [66, 24],
            "px": [66 * GRID, 24 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "corrupted-goblin"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [15, 12],
            "px": [15 * GRID, 12 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "goblin-stalker"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [63, 14],
            "px": [63 * GRID, 14 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "spider"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [54, 24],
            "px": [54 * GRID, 24 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "corrupted-goblin"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [63, 19],
            "px": [63 * GRID, 19 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "goblin-stalker"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [49, 22],
            "px": [49 * GRID, 22 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "spider"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [87, 22],
            "px": [87 * GRID, 22 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "corrupted-goblin"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [13, 22],
            "px": [13 * GRID, 22 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "goblin-stalker"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [73, 24],
            "px": [73 * GRID, 24 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "spider"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [43, 20],
            "px": [43 * GRID, 20 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "corrupted-goblin"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [57, 10],
            "px": [57 * GRID, 10 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "goblin-stalker"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [78, 22],
            "px": [78 * GRID, 22 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "corrupted-goblin"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [18, 14],
            "px": [18 * GRID, 14 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "goblin-stalker"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [34, 24],
            "px": [34 * GRID, 24 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "corrupted-goblin"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [18, 22],
            "px": [18 * GRID, 22 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "goblin-stalker"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [41, 24],
            "px": [41 * GRID, 24 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "corrupted-goblin"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [54, 20],
            "px": [54 * GRID, 20 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "goblin-stalker"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [61, 11],
            "px": [61 * GRID, 11 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "corrupted-goblin"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [62, 25],
            "px": [62 * GRID, 25 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "goblin-stalker"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        {
            "__identifier": "MonsterZone",
            "__grid": [66, 11],
            "px": [66 * GRID, 11 * GRID],
            "width": 32,
            "height": 32,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "goblin-stalker"},
                {"__identifier": "count", "__type": "Int", "__value": 2},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 32},
                {"__identifier": "isBoss", "__type": "Bool", "__value": False},
            ],
        },
        # Final Boss Warlordz at the Western End Sanctum (plenty of room left & right)
        {
            "__identifier": "MonsterZone",
            "__grid": [9, 18],
            "px": [9 * GRID, 18 * GRID],
            "width": 48,
            "height": 48,
            "fieldInstances": [
                {"__identifier": "monsterSlug", "__type": "String", "__value": "warlordz"},
                {"__identifier": "count", "__type": "Int", "__value": 1},
                {"__identifier": "radiusPx", "__type": "Int", "__value": 48},
                {"__identifier": "isBoss", "__type": "Bool", "__value": True},
            ],
        },
        # Eternal Torch Altar centered in front of the carved temple relief
        {
            "__identifier": "EternalTorch",
            "__grid": [10, 12],
            "px": [10 * GRID, 12 * GRID],
            "width": 16,
            "height": 16,
            "fieldInstances": [
                {"__identifier": "torchId", "__type": "String", "__value": "eternal-torch-altar"},
                {"__identifier": "purifiedByQuest", "__type": "String", "__value": "MQ7"},
                {"__identifier": "defaultColor", "__type": "String", "__value": "purple"},
            ],
        },
    ]

    # Ambient flickering candelabras (16x48) & niche candles (8x18)
    candelabra_spots = [
        (62, 4), (66, 4),   # Upper shrine flanking banner
        (80, 13),           # Entrance
        (26, 13), (29, 13), # Gauntlet flanking center gothic window
        (7, 9), (14, 9),    # Boss sanctum flanking carved relief
    ]
    for (lc, lr) in candelabra_spots:
        entities.append({
            "__identifier": "AmbientLight",
            "__grid": [lc, lr],
            "px": [lc * GRID, lr * GRID],
            "width": 16,
            "height": 48,
            "fieldInstances": [
                {"__identifier": "kind", "__type": "String", "__value": "candelabra"},
            ],
        })

    candle_spots = [
        (82, 13), (83, 13),   # Zone 1 niche
        (57, 13), (58, 13),   # Zone 2 niche
        (45, 11), (46, 11),   # Zone 3 niche
        (23, 13), (31, 13),   # Zone 4 niches
    ]
    for (lc, lr) in candle_spots:
        entities.append({
            "__identifier": "AmbientLight",
            "__grid": [lc, lr],
            "px": [lc * GRID, lr * GRID],
            "width": 16,
            "height": 18,
            "fieldInstances": [
                {"__identifier": "kind", "__type": "String", "__value": "candle"},
            ],
        })

    flat_collision = [cell for row in col_grid for cell in row]

    level = {
        "identifier": "ancient_temple",
        "uid": 5,
        "worldX": -1088,
        "worldY": 0,
        "pxWid": WIDTH_PX,
        "pxHei": HEIGHT_PX,
        "bgColor": "#07070c",
        "layerInstances": [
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
            {
                "__identifier": "OverheadDecor",
                "__type": "Tiles",
                "__cWid": COLS,
                "__cHei": ROWS,
                "__gridSize": GRID,
                "__tilesetDefUid": DECOR_TILESET_UID,
                "intGridCsv": [],
                "gridTiles": overhead_decor_layer.export(),
                "entityInstances": [],
            },
            {
                "__identifier": "Overhead",
                "__type": "Tiles",
                "__cWid": COLS,
                "__cHei": ROWS,
                "__gridSize": GRID,
                "__tilesetDefUid": MAIN_TILESET_UID,
                "intGridCsv": [],
                "gridTiles": overhead_layer.export(),
                "entityInstances": [],
            },
            {
                "__identifier": "Decor",
                "__type": "Tiles",
                "__cWid": COLS,
                "__cHei": ROWS,
                "__gridSize": GRID,
                "__tilesetDefUid": DECOR_TILESET_UID,
                "intGridCsv": [],
                "gridTiles": decor_layer.export(),
                "entityInstances": [],
            },
            {
                "__identifier": "Walls",
                "__type": "Tiles",
                "__cWid": COLS,
                "__cHei": ROWS,
                "__gridSize": GRID,
                "__tilesetDefUid": MAIN_TILESET_UID,
                "intGridCsv": [],
                "gridTiles": wall_layer.export(),
                "entityInstances": [],
            },
            {
                "__identifier": "Floor",
                "__type": "Tiles",
                "__cWid": COLS,
                "__cHei": ROWS,
                "__gridSize": GRID,
                "__tilesetDefUid": MAIN_TILESET_UID,
                "intGridCsv": [],
                "gridTiles": floor_layer.export(),
                "entityInstances": [],
            },
            {
                "__identifier": "Collisions",
                "__type": "IntGrid",
                "__cWid": COLS,
                "__cHei": ROWS,
                "__gridSize": GRID,
                "__tilesetDefUid": None,
                "intGridCsv": flat_collision,
                "gridTiles": [],
                "entityInstances": [],
            },
        ],
    }
    return level


def update_world_json(level: dict) -> None:
    world = json.loads(WORLD_PATH.read_text(encoding="utf-8"))

    existing_uids = {t["uid"]: t for t in world["defs"]["tilesets"]}
    rf_tilesets = [
        {
            "uid": MAIN_TILESET_UID,
            "identifier": "RFCastle_Main",
            "tileGridSize": GRID,
            "relPath": "/assets/RFCastle_1.0/mainlevbuild.png",
            "pxWid": 592,
            "pxHei": 736,
            "customData": [],
        },
        {
            "uid": DECOR_TILESET_UID,
            "identifier": "RFCastle_Decorative",
            "tileGridSize": GRID,
            "relPath": "/assets/RFCastle_1.0/decorative.png",
            "pxWid": 512,
            "pxHei": 512,
            "customData": [],
        },
    ]
    for ts in rf_tilesets:
        existing_uids[ts["uid"]] = ts
    world["defs"]["tilesets"] = sorted(existing_uids.values(), key=lambda t: t["uid"])

    levels = [lvl for lvl in world["levels"] if lvl["identifier"] != "ancient_temple"]
    levels.append(level)
    world["levels"] = levels

    WORLD_PATH.write_text(json.dumps(world, indent=2) + "\n", encoding="utf-8")


def render_preview(level: dict, out_path: Path, bg_rgba: tuple[int, int, int, int] = (7, 7, 12, 255)) -> None:
    from PIL import Image, ImageDraw

    main_img = Image.open(ASSETS_DIR / "mainlevbuild.png").convert("RGBA")
    decor_img = Image.open(ASSETS_DIR / "decorative.png").convert("RGBA")
    light_a = Image.open(ASSETS_DIR / "lightA01.png").convert("RGBA")
    light_b = Image.open(ASSETS_DIR / "lightB01.png").convert("RGBA")

    canvas = Image.new("RGBA", (WIDTH_PX, HEIGHT_PX), bg_rgba)
    sheets = {MAIN_TILESET_UID: main_img, DECOR_TILESET_UID: decor_img}

    for layer in reversed(level["layerInstances"]):
        if layer["__type"] != "Tiles":
            continue
        sheet = sheets.get(layer["__tilesetDefUid"])
        if not sheet:
            continue
        for t in layer["gridTiles"]:
            sx, sy = t["src"]
            dx, dy = t["px"]
            tile = sheet.crop((sx, sy, sx + GRID, sy + GRID))
            if t.get("f", 0) & 1:
                tile = tile.transpose(Image.FLIP_LEFT_RIGHT)
            if t.get("f", 0) & 2:
                tile = tile.transpose(Image.FLIP_TOP_BOTTOM)
            canvas.paste(tile, (dx, dy), tile)

    draw = ImageDraw.Draw(canvas)
    for ent in level["layerInstances"][0]["entityInstances"]:
        ident = ent["__identifier"]
        x, y = ent["px"]
        if ident == "AmbientLight":
            fields = {f["__identifier"]: f["__value"] for f in ent["fieldInstances"]}
            if fields.get("kind") == "candelabra":
                canvas.paste(light_a, (x, y), light_a)
            else:
                canvas.paste(light_b, (x + 4, y), light_b)
        elif ident == "PlayerSpawn":
            draw.rectangle([x, y, x + 15, y + 15], outline=(0, 255, 128, 255), width=2)
        elif ident == "MapPortal":
            draw.rectangle([x, y, x + ent["width"] - 1, y + ent["height"] - 1], outline=(56, 189, 248, 255), width=2)
        elif ident == "EternalTorch":
            draw.ellipse([x + 2, y + 2, x + 13, y + 13], fill=(168, 85, 247, 220), outline=(255, 255, 255, 255))
        elif ident == "MonsterZone":
            fields = {f["__identifier"]: f["__value"] for f in ent["fieldInstances"]}
            is_boss = fields.get("isBoss", False)
            color = (239, 68, 68, 255) if is_boss else (250, 204, 21, 255)
            draw.rectangle([x - 4, y - 4, x + 19, y + 19], outline=color, width=2)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_path)


if __name__ == "__main__":
    lvl = build_temple_data()
    update_world_json(lvl)
    if "--preview" in sys.argv:
        idx = sys.argv.index("--preview")
        out = Path(sys.argv[idx + 1])
        bg = (7, 7, 12, 255)
        if "--contrast" in sys.argv:
            bg = (30, 64, 175, 255)
        render_preview(lvl, out, bg)
        print(f"Updated world.ldtk.json and saved preview to {out}")
    else:
        print("Updated world.ldtk.json")
