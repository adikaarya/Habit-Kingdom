#!/usr/bin/env python3
"""
Kerajaan Habit v2.0.2 — Right-Facing (+1) 4-Frame Villager Walk Cycle Sheet Builder
Builds crisp 152x48 (4 frames x 38x48 RGBA) horizontal walk sprite sheets
assuming ALL 10 base villager PNGs natively face RIGHT (+1):
  Frame 0: Neutral standing idle (base sprite)
  Frame 1: Wide Stride A (rear/left leg back -2px planted, front/right leg forward +2px lifted -1px,
                          upper body settles +1px down, gentle counter arm swing)
  Frame 2: Passing Neutral (upright 0px drop, feet brought smoothly closer under torso)
  Frame 3: Wide Stride B (front/right leg back -2px planted, rear/left leg swings forward +2px lifted -1px,
                          upper body settles +1px down, opposite arm swing)
Auto-protects guard's vertical spear on the RIGHT side (x >= 26) so it never splits.
Saves a full labeled preview sheet to scratch/villagers_walk_sheets_preview.png.
"""

import glob
import os
from PIL import Image, ImageDraw

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VILLAGERS_DIR = os.path.join(REPO_ROOT, "public", "sprites", "villagers")
SCRATCH_DIR = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/42c2bf96-b1f3-492a-90d2-4a4e1a34e924/scratch"


def detect_right_spear_min_x(im: Image.Image) -> int:
    """Finds the starting x of guard's vertical spear shaft on the right side (after flipping right)."""
    w, h = im.size
    px = im.load()
    # Look for a thin tall column starting high (y < 14) on the right side (x >= 24)
    for x in range(24, w):
        tall = sum(1 for y in range(6, h - 2) if px[x, y][3] > 20)
        if tall >= 28:
            return max(24, x - 1)
    return 26


def find_body_bounds(im: Image.Image, exclude_right_x: int | None = None) -> tuple[int, int, int]:
    """Returns (min_x, max_x, mid_x) of the character body in torso/hem band y=26..38."""
    w, h = im.size
    px = im.load()
    x_end = exclude_right_x if exclude_right_x is not None else w
    xs = []
    for y in range(26, min(39, h)):
        for x in range(0, x_end):
            if px[x, y][3] > 20:
                xs.append(x)
    if not xs:
        return (8, x_end - 1, x_end // 2)
    mn, mx = min(xs), max(xs)
    return (mn, mx, (mn + mx) // 2)


def make_walk_frame(
    base: Image.Image,
    body_dy: int,
    left_dx: int,
    left_dy: int,
    right_dx: int,
    right_dy: int,
    arm_phase: int,
    front_is_right_leg: bool,
    is_guard: bool = False,
) -> Image.Image:
    w, h = base.size
    src = base.load()
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    dst = out.load()

    spear_min_x = detect_right_spear_min_x(base) if is_guard else w + 1
    min_x, max_x, mid_x = find_body_bounds(
        base, exclude_right_x=spear_min_x if is_guard else None
    )
    # Find the true vertical gap between the two feet in rows y=41..45
    search_x0 = max(min_x + 2, mid_x - 4)
    search_x1 = min(max_x - 2, spear_min_x - 2, mid_x + 4)
    if search_x1 >= search_x0:
        leg_mid_x = min(
            range(search_x0, search_x1 + 1),
            key=lambda x: (sum(1 for y in range(41, min(46, h)) if src[x, y][3] > 20), abs(x - mid_x)),
        )
    else:
        leg_mid_x = mid_x

    leg_split_y = 40
    arm_y0, arm_y1 = 24, 37

    # 1. Upper body (y = 0..leg_split_y-1) with gentle vertical contact settle & subtle arm counter-swing
    for y in range(leg_split_y):
        ny = y + body_dy
        if ny < 0 or ny >= h:
            continue
        for x in range(w):
            r, g, b, a = src[x, y]
            if a <= 20:
                continue

            # Keep guard's right-side vertical spear straight & intact (moves only with body_dy)
            if is_guard and x >= spear_min_x:
                dst[x, ny] = (r, g, b, a)
                continue

            nx = x
            if arm_phase != 0 and arm_y0 <= y <= arm_y1:
                if x <= min_x + 3:
                    nx = x + arm_phase
                elif x >= max_x - 3:
                    nx = x - arm_phase

            if 0 <= nx < w and (not is_guard or nx < spear_min_x):
                dst[nx, ny] = (r, g, b, a)

    # 2. Fill any 1px horizontal seam created by arm swing inside torso rows
    fill_end = min(spear_min_x - 1, max_x) if is_guard else max_x
    for y in range(max(1, arm_y0 + body_dy), min(h - 1, arm_y1 + body_dy + 1)):
        for x in range(max(1, min_x + 1), min(w - 1, fill_end)):
            if dst[x, y][3] == 0 and dst[x - 1, y][3] > 0 and dst[x + 1, y][3] > 0:
                dst[x, y] = dst[x - 1, y]

    # 3. Collect rear (left) and front (right) leg pixels separately so front leg cleanly overlaps rear leg
    left_pixels = []
    right_pixels = []
    spear_bottom_pixels = []
    for y in range(leg_split_y, h):
        for x in range(w):
            r, g, b, a = src[x, y]
            if a <= 20:
                continue
            if is_guard and x >= spear_min_x:
                spear_bottom_pixels.append((x, min(h - 1, y + body_dy), (r, g, b, a)))
            elif x <= leg_mid_x:
                left_pixels.append((x, y, (r, g, b, a)))
            else:
                right_pixels.append((x, y, (r, g, b, a)))

    def draw_leg(pixels, dx: int, dy: int) -> None:
        for x, y, col in pixels:
            nx = x + dx
            ny = y + dy
            if 0 <= nx < w and 0 <= ny < h and (not is_guard or nx < spear_min_x):
                dst[nx, ny] = col

    # Draw trailing leg first, then leading leg on top
    if front_is_right_leg:
        draw_leg(left_pixels, left_dx, left_dy)
        draw_leg(right_pixels, right_dx, right_dy)
    else:
        draw_leg(right_pixels, right_dx, right_dy)
        draw_leg(left_pixels, left_dx, left_dy)

    # Always draw guard's vertical spear tip cleanly on top
    for sx, sy, col in spear_bottom_pixels:
        dst[sx, sy] = col

    # 4. Bridge any 1px vertical seam at the hem (y = leg_split_y)
    for x in range(max(1, min_x - 1), min(w - 1, fill_end + 1)):
        if is_guard and x >= spear_min_x:
            continue
        above = dst[x, leg_split_y - 1]
        cur = dst[x, leg_split_y]
        below = dst[x, leg_split_y + 1] if leg_split_y + 1 < h else (0, 0, 0, 0)
        has_side_support = dst[x - 1, leg_split_y][3] > 0 or dst[x + 1, leg_split_y][3] > 0
        if cur[3] == 0 and above[3] > 0 and below[3] > 0 and has_side_support:
            dst[x, leg_split_y] = above

    return out


def build_walk_sheet(src_path: str) -> tuple[str, Image.Image]:
    name = os.path.splitext(os.path.basename(src_path))[0]
    is_guard = name == "guard"
    base = Image.open(src_path).convert("RGBA")
    w, h = base.size

    # Ensure crisp opaque/transparent alpha
    bpx = base.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = bpx[x, y]
            bpx[x, y] = (0, 0, 0, 0) if a < 100 else (r, g, b, 255)

    # Strictly RIGHT-facing (+1) 4-frame stride cycle:
    # Frame 0: Standing Idle
    f0 = base.copy()
    # Frame 1: Stride A (front/right leg pushes forward right +2, lifted -1; rear/left back -2 planted)
    f1 = make_walk_frame(
        base,
        body_dy=1,
        left_dx=-1,
        left_dy=0,
        right_dx=1,
        right_dy=-1,
        arm_phase=-1,
        front_is_right_leg=True,
        is_guard=is_guard,
    )
    # Frame 2: Passing Neutral (upright, legs brought smoothly together)
    f2 = make_walk_frame(
        base,
        body_dy=0,
        left_dx=1,
        left_dy=0,
        right_dx=-1,
        right_dy=0,
        arm_phase=0,
        front_is_right_leg=True,
        is_guard=is_guard,
    )
    # Frame 3: Stride B (rear/left leg steps forward +2, lifted -1; front/right pushes back -2 planted)
    f3 = make_walk_frame(
        base,
        body_dy=1,
        left_dx=1,
        left_dy=-1,
        right_dx=-1,
        right_dy=0,
        arm_phase=1,
        front_is_right_leg=False,
        is_guard=is_guard,
    )

    sheet = Image.new("RGBA", (w * 4, h), (0, 0, 0, 0))
    for idx, fr in enumerate((f0, f1, f2, f3)):
        sheet.paste(fr, (idx * w, 0), fr)

    out_path = os.path.join(VILLAGERS_DIR, f"{name}_walk.png")
    sheet.save(out_path, "PNG")
    return out_path, sheet


def main() -> None:
    os.makedirs(SCRATCH_DIR, exist_ok=True)
    sources = sorted(
        p for p in glob.glob(os.path.join(VILLAGERS_DIR, "*.png"))
        if not os.path.basename(p).endswith("_walk.png")
    )
    print(f"Found {len(sources)} right-facing villager sprites")

    scale = 2
    row_h = 48 * scale + 18
    sheet_w = 152 * scale + 140
    preview = Image.new(
        "RGBA",
        (sheet_w, 34 + len(sources) * row_h + 8),
        (246, 239, 226, 255),
    )
    draw = ImageDraw.Draw(preview)
    draw.text(
        (12, 10),
        "ALL 10 VILLAGER 4-FRAME WALK SHEETS (F0:Idle  F1:StrideA  F2:Pass  F3:StrideB)  >>> +1",
        fill=(35, 27, 46, 255),
    )

    for idx, src in enumerate(sources):
        out, walk_sheet = build_walk_sheet(src)
        name = os.path.splitext(os.path.basename(src))[0]
        print(f"  SAVED {os.path.basename(out):22s} {walk_sheet.size} {walk_sheet.mode}")

        y0 = 34 + idx * row_h
        draw.rectangle(
            (8, y0, sheet_w - 8, y0 + row_h - 4),
            fill=(255, 253, 248, 255),
            outline=(195, 175, 148, 255),
            width=1,
        )
        draw.text((16, y0 + row_h // 2 - 6), f"{name} ->", fill=(35, 27, 46, 255))
        big = walk_sheet.resize((152 * scale, 48 * scale), Image.NEAREST)
        preview.alpha_composite(big, (124, y0 + 6))
        # Subtle frame dividers + ground baseline
        gy = y0 + 6 + 46 * scale
        draw.line((124, gy, 124 + 152 * scale, gy), fill=(110, 71, 59, 180), width=1)
        for fx in range(1, 4):
            xx = 124 + fx * 38 * scale
            draw.line((xx, y0 + 4, xx, y0 + row_h - 6), fill=(215, 198, 175, 180), width=1)

    preview_path = os.path.join(SCRATCH_DIR, "villagers_walk_sheets_preview.png")
    preview.save(preview_path, "PNG")
    print(f"SAVED WALK PREVIEW: {preview_path} {preview.size}")


if __name__ == "__main__":
    main()
