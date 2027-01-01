#!/usr/bin/env python3
"""
Kerajaan Habit v2.0.2 — Standardize All 10 Base Villager Sprites to RIGHT (+1)
Visually verified left-facing base PNGs:
  farmer.png, guard.png, hijab.png, kid.png, merchant.png
Permanently flips ONLY those 5 horizontally so 100% of villager PNGs face RIGHT (+1).
Writes a labeled 5x2 contact sheet to scratch/villagers_right_facing_sheet.png.
"""

import os
from PIL import Image, ImageDraw

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VILLAGERS_DIR = os.path.join(REPO_ROOT, "public", "sprites", "villagers")
SCRATCH_DIR = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/42c2bf96-b1f3-492a-90d2-4a4e1a34e924/scratch"

FLIP_TO_RIGHT = [
    "farmer.png",
    "guard.png",
    "hijab.png",
    "kid.png",
    "merchant.png",
]

ALL_VILLAGERS = [
    "artisan.png",
    "batik_youth.png",
    "farmer.png",
    "guard.png",
    "hijab.png",
    "jamu.png",
    "kid.png",
    "merchant.png",
    "peci.png",
    "santri.png",
]


def main() -> None:
    os.makedirs(SCRATCH_DIR, exist_ok=True)
    for fname in FLIP_TO_RIGHT:
        path = os.path.join(VILLAGERS_DIR, fname)
        im = Image.open(path).convert("RGBA")
        flipped = im.transpose(Image.FLIP_LEFT_RIGHT)
        flipped.save(path, "PNG")
        print(f"FLIPPED -> RIGHT (+1): {fname} {flipped.size}")

    # Render labeled 5x2 preview sheet at 3x nearest-neighbor zoom
    scale = 3
    cell_w, cell_h = 38 * scale + 28, 48 * scale + 38
    cols, rows = 5, 2
    header_h = 36
    sheet = Image.new("RGBA", (cols * cell_w + 16, rows * cell_h + header_h + 16), (246, 239, 226, 255))
    draw = ImageDraw.Draw(sheet)
    draw.text((16, 11), "ALL 10 VILLAGERS STANDARDIZED FACING RIGHT  >>> (+1)", fill=(35, 27, 46, 255))

    for idx, fname in enumerate(ALL_VILLAGERS):
        c = idx % cols
        r = idx // cols
        x0 = 8 + c * cell_w
        y0 = header_h + 8 + r * cell_h
        # Card background with dark ground line + right arrow
        draw.rectangle((x0 + 4, y0 + 4, x0 + cell_w - 4, y0 + cell_h - 4), fill=(255, 253, 248, 255), outline=(180, 155, 125, 255), width=2)
        im = Image.open(os.path.join(VILLAGERS_DIR, fname)).convert("RGBA")
        big = im.resize((38 * scale, 48 * scale), Image.NEAREST)
        px = x0 + (cell_w - big.width) // 2
        py = y0 + 10
        sheet.alpha_composite(big, (px, py))
        # Ground baseline & direction arrow
        gy = py + 46 * scale
        draw.line((x0 + 16, gy, x0 + cell_w - 16, gy), fill=(110, 71, 59, 255), width=2)
        tag = f"{fname[:-4]} ->" + (" [FLIPPED]" if fname in FLIP_TO_RIGHT else "")
        draw.text((x0 + 12, y0 + cell_h - 22), tag, fill=(35, 27, 46, 255))

    out_sheet = os.path.join(SCRATCH_DIR, "villagers_right_facing_sheet.png")
    sheet.save(out_sheet, "PNG")
    print(f"SAVED CONTACT SHEET: {out_sheet} {sheet.size}")


if __name__ == "__main__":
    main()
