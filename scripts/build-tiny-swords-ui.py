"""
Pack and normalize Tiny Swords (Free Pack) UI sprite sheets into
`public/assets/ui/tiny-swords/` by removing empty gutter rows/columns
from 9-slice and 3-slice sheets, generating recolored bar fills,
normalizing buttons/cursors, and extracting human avatars.

Usage:
  python scripts/build-tiny-swords-ui.py
"""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Iterable
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
SRC_ROOT = (
    REPO_ROOT
    / "public"
    / "assets"
    / "Tiny Swords (Free Pack)"
    / "Tiny Swords (Free Pack)"
    / "UI Elements"
    / "UI Elements"
)
OUT_ROOT = REPO_ROOT / "public" / "assets" / "ui" / "tiny-swords"


def find_non_empty_bands(coords: Iterable[int]) -> list[tuple[int, int]]:
    items = sorted(coords)
    if not items:
        return []
    bands: list[list[int]] = [[items[0], items[0]]]
    for val in items[1:]:
        if val == bands[-1][1] + 1:
            bands[-1][1] = val
        else:
            bands.append([val, val])
    return [(start, end + 1) for start, end in bands]


def compute_axis_bands(im: Image.Image) -> tuple[list[tuple[int, int]], list[tuple[int, int]]]:
    rgba = im.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    xs = [x for x in range(w) if any(px[x, y][3] > 0 for y in range(h))]
    ys = [y for y in range(h) if any(px[x, y][3] > 0 for x in range(w))]
    return find_non_empty_bands(xs), find_non_empty_bands(ys)


def pack_grid_sheet(im: Image.Image) -> tuple[Image.Image, dict[str, int]]:
    """
    Pack a 9-slice (3x3 bands) or 3-slice (3x1 bands) sprite sheet
    by removing empty gutters between bands while keeping cell alignment.
    """
    xbands, ybands = compute_axis_bands(im)
    total_w = sum(x1 - x0 for x0, x1 in xbands)
    total_h = sum(y1 - y0 for y0, y1 in ybands)
    out = Image.new("RGBA", (total_w, total_h), (0, 0, 0, 0))

    cur_y = 0
    for y0, y1 in ybands:
        cur_x = 0
        for x0, x1 in xbands:
            tile = im.crop((x0, y0, x1, y1))
            out.paste(tile, (cur_x, cur_y))
            cur_x += x1 - x0
        cur_y += y1 - y0

    slices: dict[str, int] = {
        "width": total_w,
        "height": total_h,
    }
    if len(xbands) == 3:
        slices["left"] = xbands[0][1] - xbands[0][0]
        slices["centerWidth"] = xbands[1][1] - xbands[1][0]
        slices["right"] = xbands[2][1] - xbands[2][0]
    if len(ybands) == 3:
        slices["top"] = ybands[0][1] - ybands[0][0]
        slices["centerHeight"] = ybands[1][1] - ybands[1][0]
        slices["bottom"] = ybands[2][1] - ybands[2][0]
    return out, slices


def pack_3x3_dense(im: Image.Image, cell: int = 64) -> tuple[Image.Image, dict[str, int]]:
    """
    Trim outer transparent border of a dense 3x3 (192x192) slot sheet
    while recording exact 9-slice pixel offsets based on the 64px cell grid.
    """
    rgba = im.convert("RGBA")
    bbox = rgba.getbbox()
    assert bbox is not None
    x0, y0, x1, y1 = bbox
    out = rgba.crop(bbox)
    w, h = out.size
    return out, {
        "width": w,
        "height": h,
        "top": cell - y0,
        "right": x1 - (2 * cell),
        "bottom": y1 - (2 * cell),
        "left": cell - x0,
        "centerWidth": cell,
        "centerHeight": cell,
    }


def union_bbox(bboxes: list[tuple[int, int, int, int]]) -> tuple[int, int, int, int]:
    return (
        min(b[0] for b in bboxes),
        min(b[1] for b in bboxes),
        max(b[2] for b in bboxes),
        max(b[3] for b in bboxes),
    )


def recolor_fill(im: Image.Image, palette_map: dict[tuple[int, int, int], tuple[int, int, int]]) -> Image.Image:
    rgba = im.convert("RGBA")
    out = rgba.copy()
    px = out.load()
    w, h = out.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            mapped = palette_map.get((r, g, b))
            if mapped is not None:
                px[x, y] = (mapped[0], mapped[1], mapped[2], a)
    return out


def save_png(im: Image.Image, rel_path: str) -> None:
    dest = OUT_ROOT / rel_path
    dest.parent.mkdir(parents=True, exist_ok=True)
    im.save(dest, format="PNG")


def build_panels_and_slots(manifest: dict[str, object]) -> None:
    panels_meta: dict[str, dict[str, int]] = {}
    panel_sources = {
        "banner": "Banners/Banner.png",
        "regular-paper": "Papers/RegularPaper.png",
        "special-paper": "Papers/SpecialPaper.png",
        "wood-table": "Wood Table/WoodTable.png",
    }
    for key, rel in panel_sources.items():
        im = Image.open(SRC_ROOT / rel).convert("RGBA")
        packed, meta = pack_grid_sheet(im)
        save_png(packed, f"panels/{key}.png")
        panels_meta[key] = meta

    slots_meta: dict[str, dict[str, int]] = {}
    slot_sources = {
        "banner-slot": "Banners/Banner_Slots.png",
        "wood-table-slot": "Wood Table/WoodTable_Slots.png",
    }
    for key, rel in slot_sources.items():
        im = Image.open(SRC_ROOT / rel).convert("RGBA")
        packed, meta = pack_3x3_dense(im)
        save_png(packed, f"slots/{key}.png")
        slots_meta[key] = meta

    manifest["panels"] = panels_meta
    manifest["slots"] = slots_meta


def build_buttons(manifest: dict[str, object]) -> None:
    buttons_meta: dict[str, dict[str, int]] = {}

    for color in ("blue", "red"):
        cap_color = color.capitalize()
        for state in ("regular", "pressed"):
            cap_state = state.capitalize()
            im = Image.open(SRC_ROOT / f"Buttons/Big{cap_color}Button_{cap_state}.png").convert("RGBA")
            packed, meta = pack_grid_sheet(im)
            key = f"big-{color}-{state}"
            save_png(packed, f"buttons/{key}.png")
            buttons_meta[key] = meta

    for color in ("blue", "red"):
        cap_color = color.capitalize()
        for shape in ("round", "square"):
            cap_shape = shape.capitalize()
            reg = Image.open(SRC_ROOT / f"Buttons/Small{cap_color}{cap_shape}Button_Regular.png").convert("RGBA")
            prs = Image.open(SRC_ROOT / f"Buttons/Small{cap_color}{cap_shape}Button_Pressed.png").convert("RGBA")
            reg_bbox = reg.getbbox()
            prs_bbox = prs.getbbox()
            assert reg_bbox is not None and prs_bbox is not None
            box = union_bbox([reg_bbox, prs_bbox])
            reg_crop = reg.crop(box)
            prs_crop = prs.crop(box)
            save_png(reg_crop, f"buttons/small-{color}-{shape}-regular.png")
            save_png(prs_crop, f"buttons/small-{color}-{shape}-pressed.png")
            buttons_meta[f"small-{color}-{shape}-regular"] = {
                "width": reg_crop.width,
                "height": reg_crop.height,
            }
            buttons_meta[f"small-{color}-{shape}-pressed"] = {
                "width": prs_crop.width,
                "height": prs_crop.height,
            }

    green_square_palette: dict[tuple[int, int, int], tuple[int, int, int]] = {
        (65, 145, 157): (56, 158, 86),
        (78, 163, 156): (84, 196, 108),
        (74, 105, 130): (38, 114, 66),
        (66, 80, 98): (28, 84, 52),
        (242, 234, 219): (236, 246, 224),
        (189, 162, 145): (168, 184, 154),
        (152, 119, 113): (132, 148, 122),
    }
    for state in ("regular", "pressed"):
        src_im = Image.open(OUT_ROOT / f"buttons/small-blue-square-{state}.png").convert("RGBA")
        green_im = recolor_fill(src_im, green_square_palette)
        save_png(green_im, f"buttons/small-green-square-{state}.png")
        buttons_meta[f"small-green-square-{state}"] = {
            "width": green_im.width,
            "height": green_im.height,
        }

    for color in ("blue", "red"):
        cap_color = color.capitalize()
        for shape in ("round", "square"):
            cap_shape = shape.capitalize()
            im = Image.open(SRC_ROOT / f"Buttons/Tiny{cap_shape}{cap_color}Button.png").convert("RGBA")
            bbox = im.getbbox()
            assert bbox is not None
            cropped = im.crop(bbox)
            key = f"tiny-{color}-{shape}"
            save_png(cropped, f"buttons/{key}.png")
            buttons_meta[key] = {"width": cropped.width, "height": cropped.height}

    manifest["buttons"] = buttons_meta


def build_bars(manifest: dict[str, object]) -> None:
    bars_meta: dict[str, dict[str, int]] = {}

    for size in ("big", "small"):
        cap_size = size.capitalize()
        base_im = Image.open(SRC_ROOT / f"Bars/{cap_size}Bar_Base.png").convert("RGBA")
        packed_base, meta = pack_grid_sheet(base_im)
        save_png(packed_base, f"bars/{size}-bar-base.png")
        bars_meta[f"{size}-bar-base"] = meta

        fill_im = Image.open(SRC_ROOT / f"Bars/{cap_size}Bar_Fill.png").convert("RGBA")
        fill_bbox = fill_im.getbbox()
        assert fill_bbox is not None
        fill_cropped = fill_im.crop(fill_bbox)
        save_png(fill_cropped, f"bars/{size}-bar-fill-red.png")
        bars_meta[f"{size}-bar-fill-red"] = {
            "width": fill_cropped.width,
            "height": fill_cropped.height,
        }

        palettes: dict[str, dict[tuple[int, int, int], tuple[int, int, int]]] = {
            "blue": {
                (191, 49, 88): (38, 88, 165),
                (178, 34, 73): (30, 70, 148),
                (255, 62, 62): (56, 152, 240),
                (255, 167, 98): (132, 224, 255),
            },
            "purple": {
                (191, 49, 88): (110, 42, 156),
                (178, 34, 73): (92, 32, 134),
                (255, 62, 62): (170, 78, 228),
                (255, 167, 98): (225, 156, 255),
            },
            "green": {
                (191, 49, 88): (36, 122, 68),
                (178, 34, 73): (28, 98, 54),
                (255, 62, 62): (68, 198, 102),
                (255, 167, 98): (158, 242, 152),
            },
        }
        for color_name, cmap in palettes.items():
            recolored = recolor_fill(fill_cropped, cmap)
            save_png(recolored, f"bars/{size}-bar-fill-{color_name}.png")
            bars_meta[f"{size}-bar-fill-{color_name}"] = {
                "width": recolored.width,
                "height": recolored.height,
            }

    manifest["bars"] = bars_meta


def build_ribbons(manifest: dict[str, object]) -> None:
    colors = ("blue", "red", "yellow", "purple", "black")
    ribbons_meta: dict[str, dict[str, int]] = {}

    big_im = Image.open(SRC_ROOT / "Ribbons/BigRibbons.png").convert("RGBA")
    big_xbands, big_ybands = compute_axis_bands(big_im)
    assert len(big_xbands) == 3 and len(big_ybands) == 5

    for idx, color in enumerate(colors):
        y0, y1 = big_ybands[idx]
        total_w = sum(x1 - x0 for x0, x1 in big_xbands)
        out = Image.new("RGBA", (total_w, y1 - y0), (0, 0, 0, 0))
        cur_x = 0
        for x0, x1 in big_xbands:
            out.paste(big_im.crop((x0, y0, x1, y1)), (cur_x, 0))
            cur_x += x1 - x0
        key = f"big-ribbon-{color}"
        save_png(out, f"ribbons/{key}.png")
        ribbons_meta[key] = {
            "width": total_w,
            "height": y1 - y0,
            "left": big_xbands[0][1] - big_xbands[0][0],
            "centerWidth": big_xbands[1][1] - big_xbands[1][0],
            "right": big_xbands[2][1] - big_xbands[2][0],
        }

    small_im = Image.open(SRC_ROOT / "Ribbons/SmallRibbons.png").convert("RGBA")
    small_xbands, small_ybands = compute_axis_bands(small_im)
    assert len(small_xbands) == 3 and len(small_ybands) == 10

    for idx, color in enumerate(colors):
        for variant_offset, suffix in ((0, ""), (1, "-tag")):
            y0, y1 = small_ybands[idx * 2 + variant_offset]
            total_w = sum(x1 - x0 for x0, x1 in small_xbands)
            out = Image.new("RGBA", (total_w, y1 - y0), (0, 0, 0, 0))
            cur_x = 0
            for x0, x1 in small_xbands:
                out.paste(small_im.crop((x0, y0, x1, y1)), (cur_x, 0))
                cur_x += x1 - x0
            key = f"small-ribbon{suffix}-{color}"
            save_png(out, f"ribbons/{key}.png")
            ribbons_meta[key] = {
                "width": total_w,
                "height": y1 - y0,
                "left": small_xbands[0][1] - small_xbands[0][0],
                "centerWidth": small_xbands[1][1] - small_xbands[1][0],
                "right": small_xbands[2][1] - small_xbands[2][0],
            }

    manifest["ribbons"] = ribbons_meta


def build_cursors(manifest: dict[str, object]) -> None:
    cursors_meta: dict[str, dict[str, int]] = {}

    # Cursor_01: default arrow (22x30 -> 32x32 with hotspot 2,2)
    c1 = Image.open(SRC_ROOT / "Cursors/Cursor_01.png").convert("RGBA")
    c1_crop = c1.crop(c1.getbbox())
    c1_out = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    c1_out.paste(c1_crop, (1, 1))
    save_png(c1_out, "cursors/cursor-default.png")
    cursors_meta["cursor-default"] = {"width": 32, "height": 32, "hotspotX": 2, "hotspotY": 2}

    # Cursor_02: pointer hand (27x32 -> 32x32 with hotspot 6,1)
    c2 = Image.open(SRC_ROOT / "Cursors/Cursor_02.png").convert("RGBA")
    c2_crop = c2.crop(c2.getbbox())
    c2_out = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    c2_out.paste(c2_crop, (2, 0))
    save_png(c2_out, "cursors/cursor-pointer.png")
    cursors_meta["cursor-pointer"] = {"width": 32, "height": 32, "hotspotX": 6, "hotspotY": 1}

    # Cursor_03: not-allowed (32x36 -> scaled 28x32 centered in 32x32, hotspot 16,16)
    c3 = Image.open(SRC_ROOT / "Cursors/Cursor_03.png").convert("RGBA")
    c3_crop = c3.crop(c3.getbbox()).resize((28, 32), Image.NEAREST)
    c3_out = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    c3_out.paste(c3_crop, (2, 0))
    save_png(c3_out, "cursors/cursor-not-allowed.png")
    cursors_meta["cursor-not-allowed"] = {"width": 32, "height": 32, "hotspotX": 16, "hotspotY": 16}

    # Cursor_04: selection reticle corners (trimmed bbox 122x122)
    c4 = Image.open(SRC_ROOT / "Cursors/Cursor_04.png").convert("RGBA")
    c4_crop = c4.crop(c4.getbbox())
    save_png(c4_crop, "cursors/cursor-reticle.png")
    cursors_meta["cursor-reticle"] = {
        "width": c4_crop.width,
        "height": c4_crop.height,
        "hotspotX": c4_crop.width // 2,
        "hotspotY": c4_crop.height // 2,
    }

    manifest["cursors"] = cursors_meta


def build_avatars(manifest: dict[str, object]) -> None:
    # Uniform square crop covering union bbox (22, 29, 219, 213) of all 25 avatars
    crop_box = (20, 20, 224, 224)
    avatars_meta: dict[str, dict[str, int]] = {}
    for idx in range(1, 26):
        im = Image.open(SRC_ROOT / f"Human Avatars/Avatars_{idx:02d}.png").convert("RGBA")
        cropped = im.crop(crop_box)
        key = f"avatar-{idx:02d}"
        save_png(cropped, f"avatars/{key}.png")
        avatars_meta[key] = {"width": cropped.width, "height": cropped.height}
    manifest["avatars"] = avatars_meta


def build_icons(manifest: dict[str, object]) -> None:
    icons_meta: dict[str, dict[str, int]] = {}
    for idx in range(1, 13):
        im = Image.open(SRC_ROOT / f"Icons/Icon_{idx:02d}.png").convert("RGBA")
        bbox = im.getbbox()
        cropped = im.crop(bbox) if bbox is not None else im
        # Center inside a clean 64x64 square so all UI icons share uniform scale
        side = max(cropped.width, cropped.height)
        square = Image.new("RGBA", (side, side), (0, 0, 0, 0))
        square.paste(
            cropped,
            ((side - cropped.width) // 2, (side - cropped.height) // 2),
        )
        key = f"icon-{idx:02d}"
        save_png(square, f"icons/{key}.png")
        icons_meta[key] = {"width": square.width, "height": square.height}
    manifest["icons"] = icons_meta


def main() -> None:
    OUT_ROOT.mkdir(parents=True, exist_ok=True)
    manifest: dict[str, object] = {}
    build_panels_and_slots(manifest)
    build_buttons(manifest)
    build_bars(manifest)
    build_ribbons(manifest)
    build_cursors(manifest)
    build_avatars(manifest)
    build_icons(manifest)

    manifest_path = OUT_ROOT / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"Generated Tiny Swords UI assets in {OUT_ROOT}")
    print(f"Wrote manifest to {manifest_path}")


if __name__ == "__main__":
    main()
