#!/usr/bin/env python3
"""
Kerajaan Habit v2.0 — 2D Side-View Sprite Pipeline & Deep Cleaner
1. Extracts & deep-cleans newly generated 2D front-facing building & fort sprites
   (exterior BFS flood-fill + interior enclosed neutral-white cavity removal +
    1px anti-halo fringe cleanup + crisp pixel-art resize + bottom-center alignment).
2. Crafts cohesive 2D front-facing tower_t3, barracks_t2, and barracks_t3 by
   compositing/recoloring directly from the freshly cleaned 2D front-facing assets.
3. Sweeps ALL PNGs under public/sprites/**/*.png to guarantee 100% transparent
   exterior backgrounds and zero stray pure-white cavity pixels.
"""

from collections import deque
import glob
import os
from PIL import Image, ImageDraw

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPRITES_ROOT = os.path.join(REPO_ROOT, "public", "sprites")
ARTIFACT_DIR = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/42c2bf96-b1f3-492a-90d2-4a4e1a34e924"

OUTLINE_RGB = (35, 27, 46)  # #231b2e Deep Plum Ink


def is_bg_white(r: int, g: int, b: int, lum_min: int = 224, sat_max: int = 26) -> bool:
    return r >= lum_min and g >= lum_min and b >= lum_min and (max(r, g, b) - min(r, g, b)) <= sat_max


def remove_white_bg_and_cavities(img: Image.Image, aggressive_cavity: bool = True) -> Image.Image:
    im = img.convert("RGBA")
    w, h = im.size
    px = im.load()

    # 1. Exterior BFS flood-fill from all 4 border edges
    visited = [[False] * w for _ in range(h)]
    q = deque()

    def seed(x: int, y: int) -> None:
        if not visited[y][x]:
            r, g, b, a = px[x, y]
            if a < 16 or is_bg_white(r, g, b, 220, 30):
                visited[y][x] = True
                q.append((x, y))

    for x in range(w):
        seed(x, 0)
        seed(x, h - 1)
    for y in range(h):
        seed(0, y)
        seed(w - 1, y)

    while q:
        x, y = q.popleft()
        px[x, y] = (0, 0, 0, 0)
        if x > 0 and not visited[y][x - 1]:
            r, g, b, a = px[x - 1, y]
            if a < 16 or is_bg_white(r, g, b, 220, 30):
                visited[y][x - 1] = True
                q.append((x - 1, y))
        if x + 1 < w and not visited[y][x + 1]:
            r, g, b, a = px[x + 1, y]
            if a < 16 or is_bg_white(r, g, b, 220, 30):
                visited[y][x + 1] = True
                q.append((x + 1, y))
        if y > 0 and not visited[y - 1][x]:
            r, g, b, a = px[x, y - 1]
            if a < 16 or is_bg_white(r, g, b, 220, 30):
                visited[y - 1][x] = True
                q.append((x, y - 1))
        if y + 1 < h and not visited[y + 1][x]:
            r, g, b, a = px[x, y + 1]
            if a < 16 or is_bg_white(r, g, b, 220, 30):
                visited[y + 1][x] = True
                q.append((x, y + 1))

    # 2. Interior enclosed cavity removal (neutral near-white pockets >= 6 px)
    # Protects tiny 1-5px specular glints and warm yellow lantern cores (#fff1b8 has high R-B diff).
    if aggressive_cavity:
        cvis = [[False] * w for _ in range(h)]
        for sy in range(h):
            for sx in range(w):
                if cvis[sy][sx]:
                    continue
                r, g, b, a = px[sx, sy]
                if a > 20 and is_bg_white(r, g, b, 234, 18):
                    comp = []
                    cq = deque([(sx, sy)])
                    cvis[sy][sx] = True
                    while cq:
                        cx, cy = cq.popleft()
                        comp.append((cx, cy))
                        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                            if 0 <= nx < w and 0 <= ny < h and not cvis[ny][nx]:
                                nr, ng, nb, na = px[nx, ny]
                                if na > 20 and is_bg_white(nr, ng, nb, 230, 22):
                                    cvis[ny][nx] = True
                                    cq.append((nx, ny))
                    if len(comp) >= 10:
                        for cx, cy in comp:
                            px[cx, cy] = (0, 0, 0, 0)

    # 3. Remove thin horizontal ground-baseline whisker lines detached from base (artifact cleanup)
    # Keep only pixels that belong to the largest connected components or substantial islands.
    comp_id = [[0] * w for _ in range(h)]
    cid = 0
    sizes = {}
    for sy in range(h):
        for sx in range(w):
            if comp_id[sy][sx] or px[sx, sy][3] <= 20:
                continue
            cid += 1
            cq = deque([(sx, sy)])
            comp_id[sy][sx] = cid
            cnt = 0
            while cq:
                cx, cy = cq.popleft()
                cnt += 1
                for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                    if 0 <= nx < w and 0 <= ny < h and not comp_id[ny][nx] and px[nx, ny][3] > 20:
                        comp_id[ny][nx] = cid
                        cq.append((nx, ny))
            sizes[cid] = cnt

    if sizes:
        max_sz = max(sizes.values())
        for y in range(h):
            for x in range(w):
                c = comp_id[y][x]
                if c and sizes[c] < max(25, int(max_sz * 0.004)):
                    px[x, y] = (0, 0, 0, 0)

    # 4. 2-pass 1px anti-halo fringe cleanup (remove pale neutral pixels touching alpha==0)
    for _ in range(2):
        to_clear = []
        for y in range(h):
            for x in range(w):
                r, g, b, a = px[x, y]
                if a <= 20:
                    continue
                if is_bg_white(r, g, b, 200, 34):
                    touches_trans = False
                    for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                        if 0 <= nx < w and 0 <= ny < h and px[nx, ny][3] <= 20:
                            touches_trans = True
                            break
                    if touches_trans:
                        to_clear.append((x, y))
        for x, y in to_clear:
            px[x, y] = (0, 0, 0, 0)

    # 5. Trim soft glow alpha outside sharp silhouette (JPEG halo)
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if 0 < a < 180:
                px[x, y] = (0, 0, 0, 0)
            elif a >= 180:
                px[x, y] = (r, g, b, 255)

    return im


def trim_and_fit(
    im: Image.Image,
    canvas_w: int,
    canvas_h: int,
    pad_x: int = 4,
    pad_top: int = 4,
    pad_bottom: int = 2,
    resample: int = Image.NEAREST,
) -> Image.Image:
    bbox = im.getbbox()
    if not bbox:
        return Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
    cropped = im.crop(bbox)
    cw, ch = cropped.size

    max_w = max(8, canvas_w - pad_x * 2)
    max_h = max(8, canvas_h - pad_top - pad_bottom)
    scale = min(max_w / cw, max_h / ch)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))

    # First downsample with LANCZOS -> crisp thresholded alpha + subtle sharpening -> NEAREST feel
    resized = cropped.resize((nw, nh), Image.LANCZOS)
    rpx = resized.load()
    for y in range(nh):
        for x in range(nw):
            r, g, b, a = rpx[x, y]
            if a < 120:
                rpx[x, y] = (0, 0, 0, 0)
            else:
                rpx[x, y] = (r, g, b, 255)

    # Reinforce subtle dark plum outer outline where pale edge touches transparency
    out_px = []
    for y in range(nh):
        for x in range(nw):
            r, g, b, a = rpx[x, y]
            if a == 0:
                continue
            touches = False
            for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                if nx < 0 or nx >= nw or ny < 0 or ny >= nh or rpx[nx, ny][3] == 0:
                    touches = True
                    break
            if touches and (r + g + b) > 480:
                out_px.append((x, y))
    for x, y in out_px:
        rpx[x, y] = (*OUTLINE_RGB, 255)

    out = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
    paste_x = (canvas_w - nw) // 2
    paste_y = canvas_h - pad_bottom - nh
    out.paste(resized, (paste_x, paste_y), resized)
    return out


def find_artifact(prefix: str) -> str:
    matches = sorted(glob.glob(os.path.join(ARTIFACT_DIR, f"{prefix}_*.jpg")))
    if not matches:
        matches = sorted(glob.glob(os.path.join(ARTIFACT_DIR, f"{prefix}_*.png")))
    if not matches:
        raise FileNotFoundError(f"Missing artifact for {prefix}")
    return matches[-1]


def tint_terracotta_to_gold(im: Image.Image) -> Image.Image:
    """Shifts warm terracotta/teal roofs toward royal Nusantara gold while preserving stone/teak."""
    res = im.copy()
    px = res.load()
    w, h = res.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            # Teal roof -> shimmering gold-amber
            if b > r + 15 and g > r + 12 and (b + g) > 130:
                lum = (r * 0.2 + g * 0.5 + b * 0.3) / 255.0
                nr = min(255, int(70 + lum * 205))
                ng = min(255, int(48 + lum * 168))
                nb = min(255, int(10 + lum * 78))
                px[x, y] = (nr, ng, nb, a)
    return res


def extract_banners_from(im: Image.Image) -> tuple[Image.Image | None, Image.Image | None]:
    """Crops left/right vertical crimson banners from a symmetrical stage-3 sprite."""
    w, h = im.size
    # In surau_t3 and treasury_t3, banners sit near the left and right edges (outer ~16%).
    left_crop = im.crop((0, int(h * 0.52), int(w * 0.16), h))
    right_crop = im.crop((int(w * 0.84), int(h * 0.52), w, h))
    return (left_crop if left_crop.getbbox() else None, right_crop if right_crop.getbbox() else None)


def compose_tower_t3(tower_t2_raw: Image.Image, surau_t3_raw: Image.Image) -> Image.Image:
    """
    Build a grand 3-story front-facing Menara Cendekia Agung (tower_t3)
    by stacking a golden-roofed upper gallery onto the crisp 2D tower_t2 base
    with flanking crimson-gold banners.
    """
    t2 = tower_t2_raw.crop(tower_t2_raw.getbbox())
    t2w, t2h = t2.size
    t2_gold = tint_terracotta_to_gold(t2)

    # Extract upper story + roof + astrolabe spire (top 62% of t2)
    upper_story = t2_gold.crop((int(t2w * 0.14), 0, int(t2w * 0.86), int(t2h * 0.58)))
    uw, uh = upper_story.size
    upper_scaled = upper_story.resize((int(uw * 0.78), int(uh * 0.82)), Image.LANCZOS)

    # Keep the lower 2-story body (below the astrolabe crest) from t2 with subtle gold trim
    base_body = t2.crop((0, int(t2h * 0.16), t2w, t2h))
    bw, bh = base_body.size

    # Slight teal-to-gold highlight upgrade on middle roof
    bpx = base_body.load()
    for y in range(int(bh * 0.36)):
        for x in range(bw):
            r, g, b, a = bpx[x, y]
            if a > 0 and b > r + 18 and g > r + 15:
                lum = (r * 0.2 + g * 0.5 + b * 0.3) / 255.0
                bpx[x, y] = (
                    min(255, int(65 + lum * 195)),
                    min(255, int(46 + lum * 158)),
                    min(255, int(12 + lum * 70)),
                    a,
                )

    canvas_w = int(bw * 1.24)
    canvas_h = bh + int(upper_scaled.height * 0.62)
    comp = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))

    # Paste base at bottom center
    bx = (canvas_w - bw) // 2
    by = canvas_h - bh
    comp.alpha_composite(base_body, (bx, by))

    # Paste upper golden observatory story perched solidly on the middle roof ridge
    ux = (canvas_w - upper_scaled.width) // 2
    uy = max(0, by + int(bh * 0.08) - int(upper_scaled.height * 0.66))
    comp.alpha_composite(upper_scaled, (ux, uy))

    # Add two crisp standing crimson-gold banners flanking the tower base
    s3 = surau_t3_raw.crop(surau_t3_raw.getbbox())
    lb, rb = extract_banners_from(s3)
    if lb and rb:
        lb = lb.crop(lb.getbbox())
        rb = rb.crop(rb.getbbox())
        bh_target = int(bh * 0.44)
        l_res = lb.resize((max(1, int(lb.width * bh_target / lb.height)), bh_target), Image.LANCZOS)
        r_res = rb.resize((max(1, int(rb.width * bh_target / rb.height)), bh_target), Image.LANCZOS)
        comp.alpha_composite(l_res, (max(2, bx - int(l_res.width * 0.35)), canvas_h - bh_target))
        comp.alpha_composite(r_res, (min(canvas_w - r_res.width - 2, bx + bw - int(r_res.width * 0.65)), canvas_h - bh_target))

    return comp


def draw_round_shield(draw: ImageDraw.ImageDraw, cx: int, cy: int, rad: int, gold: bool = False) -> None:
    draw.ellipse((cx - rad - 2, cy - rad - 2, cx + rad + 2, cy + rad + 2), fill=(*OUTLINE_RGB, 255))
    fill_col = (232, 185, 72, 255) if gold else (201, 64, 59, 255)
    rim_col = (255, 240, 166, 255) if gold else (232, 185, 72, 255)
    draw.ellipse((cx - rad, cy - rad, cx + rad, cy + rad), fill=fill_col, outline=rim_col, width=max(2, rad // 5))
    boss = max(3, rad // 3)
    draw.ellipse((cx - boss, cy - boss, cx + boss, cy + boss), fill=(255, 240, 166, 255), outline=(110, 71, 59, 255), width=2)


def compose_barracks_t2(surau_t2_raw: Image.Image, barracks_t1_raw: Image.Image) -> Image.Image:
    """
    Stage-2 Balai Ksatria: sturdy 2D front-facing terracotta Joglo hall (from surau_t2 base)
    equipped with crimson-gold shields, spear racks, training dummy, and warm torches!
    """
    s2 = surau_t2_raw.crop(surau_t2_raw.getbbox())
    w, h = s2.size

    # Crop out the side bedug porch on the far right (replace with symmetrical stone pillar + shield!)
    # surau_t2 has main hall roughly in x: 0..0.82*w (let's mirror left porch/roof cleanly to stay 100% symmetrical!)
    half_w = w // 2
    left_half = s2.crop((0, 0, half_w, h))
    # Slight trim to remove side porch
    hall = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    hall.paste(left_half, (0, 0))
    hall.paste(left_half.transpose(Image.FLIP_LEFT_RIGHT), (w - half_w, 0))

    draw = ImageDraw.Draw(hall)
    # Mount two bold crimson-gold Nusantara round warrior shields beside the arched doorway
    shield_y = int(h * 0.72)
    shield_r = max(14, int(w * 0.036))
    draw_round_shield(draw, int(w * 0.34), shield_y, shield_r, gold=False)
    draw_round_shield(draw, int(w * 0.66), shield_y, shield_r, gold=False)

    # Small crimson crest banner over doorway
    bx0, by0 = int(w * 0.45), int(h * 0.56)
    bx1, by1 = int(w * 0.55), int(h * 0.62)
    draw.rectangle((bx0, by0, bx1, by1), fill=(201, 64, 59, 255), outline=(*OUTLINE_RGB, 255), width=3)
    draw.polygon([(bx0 + 6, by0 + 6), (bx1 - 6, by0 + 6), ((bx0 + bx1) // 2, by1 - 5)], fill=(232, 185, 72, 255))

    # Add training dummy from barracks_t1 near the right edge
    b1 = barracks_t1_raw.crop(barracks_t1_raw.getbbox())
    dummy = b1.crop((int(b1.width * 0.64), int(b1.height * 0.48), int(b1.width * 0.85), b1.height))
    if dummy.getbbox():
        dummy = dummy.crop(dummy.getbbox())
        dh = int(h * 0.28)
        d_res = dummy.resize((max(1, int(dummy.width * dh / dummy.height)), dh), Image.LANCZOS)
        hall.alpha_composite(d_res, (int(w * 0.79), h - dh - int(h * 0.01)))

    # Add spear rack from barracks_t1 near the left edge
    spears = b1.crop((int(b1.width * 0.14), int(b1.height * 0.45), int(b1.width * 0.38), b1.height))
    if spears.getbbox():
        spears = spears.crop(spears.getbbox())
        sh = int(h * 0.29)
        s_res = spears.resize((max(1, int(spears.width * sh / spears.height)), sh), Image.LANCZOS)
        hall.alpha_composite(s_res, (int(w * 0.08), h - sh - int(h * 0.01)))

    return hall


def compose_barracks_t3(treasury_t3_raw: Image.Image, fort_gate_raw: Image.Image) -> Image.Image:
    """
    Stage-3 Arena Agung Ksatria: monumental golden-roofed fortified hall flanked by
    crenellated stone fortress buttresses, mounted golden shields, blazing torches, and royal banners.
    """
    tr = treasury_t3_raw.crop(treasury_t3_raw.getbbox())
    fg = fort_gate_raw.crop(fort_gate_raw.getbbox())

    tw, th = tr.size
    canvas_w = int(tw * 1.18)
    canvas_h = int(th * 1.04)
    comp = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))

    # Extract crenellated stone wall section from far left of fort_gate
    wall_seg = fg.crop((0, int(fg.height * 0.56), int(fg.width * 0.28), fg.height))
    if wall_seg.getbbox():
        wall_seg = wall_seg.crop(wall_seg.getbbox())
        wh = int(th * 0.42)
        wl = wall_seg.resize((max(1, int(wall_seg.width * wh / wall_seg.height)), wh), Image.LANCZOS)
        wr = wl.transpose(Image.FLIP_LEFT_RIGHT)
        comp.alpha_composite(wl, (0, canvas_h - wh))
        comp.alpha_composite(wr, (canvas_w - wr.width, canvas_h - wh))

    # Place central grand golden hall
    tx = (canvas_w - tw) // 2
    ty = canvas_h - th
    comp.alpha_composite(tr, (tx, ty))

    # Add crossed golden war shields on front pillars & glowing crimson war banner emblem
    draw = ImageDraw.Draw(comp)
    sr = max(16, int(tw * 0.042))
    draw_round_shield(draw, tx + int(tw * 0.28), ty + int(th * 0.72), sr, gold=True)
    draw_round_shield(draw, tx + int(tw * 0.72), ty + int(th * 0.72), sr, gold=True)
    draw_round_shield(draw, tx + int(tw * 0.50), ty + int(th * 0.45), int(sr * 1.08), gold=False)

    # Tall twin guard flame braziers beside main steps
    for bx in (tx + int(tw * 0.16), tx + int(tw * 0.84)):
        by = canvas_h - int(th * 0.12)
        draw.rectangle((bx - 8, by, bx + 8, by + 22), fill=(110, 96, 90, 255), outline=(*OUTLINE_RGB, 255), width=2)
        draw.ellipse((bx - 12, by - 22, bx + 12, by + 4), fill=(255, 160, 48, 255))
        draw.ellipse((bx - 6, by - 14, bx + 6, by + 2), fill=(255, 241, 184, 255))

    return comp


def clean_existing_sprite(path: str) -> tuple[int, int]:
    """Deep-clean residual exterior/interior pure-white pixels on existing sprites."""
    im = Image.open(path).convert("RGBA")
    w, h = im.size
    px = im.load()

    # Exterior BFS cleanup (gentle threshold to preserve crisp existing sprites)
    visited = [[False] * w for _ in range(h)]
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            r, g, b, a = px[x, y]
            if a == 0 or (a > 200 and r > 240 and g > 240 and b > 240):
                visited[y][x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if not visited[y][x]:
                r, g, b, a = px[x, y]
                if a == 0 or (a > 200 and r > 240 and g > 240 and b > 240):
                    visited[y][x] = True
                    q.append((x, y))

    cleaned = 0
    while q:
        x, y = q.popleft()
        r, g, b, a = px[x, y]
        if a > 0 and r > 240 and g > 240 and b > 240:
            px[x, y] = (0, 0, 0, 0)
            cleaned += 1
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                nr, ng, nb, na = px[nx, ny]
                if na == 0 or (na > 200 and nr > 240 and ng > 240 and nb > 240):
                    visited[ny][nx] = True
                    q.append((nx, ny))

    # Also remove isolated pure-white opaque pixels (246+) in villagers/decor
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 200 and r >= 246 and g >= 246 and b >= 246:
                px[x, y] = (0, 0, 0, 0)
                cleaned += 1

    if cleaned > 0:
        im.save(path, "PNG")

    # Verify remaining near-white opaque pixels
    rem = sum(
        1
        for y in range(h)
        for x in range(w)
        if px[x, y][3] > 200 and px[x, y][0] > 244 and px[x, y][1] > 244 and px[x, y][2] > 244
    )
    return cleaned, rem


def main() -> None:
    targets = [
        ("sprite_keraton_2d", "buildings/keraton.png", 224, 168),
        ("sprite_fort_gate_2d", "decor/fort_gate.png", 176, 160),
        ("sprite_surau_t1_2d", "buildings/surau_t1.png", 120, 112),
        ("sprite_surau_t2_2d", "buildings/surau_t2.png", 128, 120),
        ("sprite_surau_t3_2d", "buildings/surau_t3.png", 136, 132),
        ("sprite_spring_t1_2d", "buildings/spring_t1.png", 120, 108),
        ("sprite_spring_t2_2d", "buildings/spring_t2.png", 128, 116),
        ("sprite_spring_t3_2d", "buildings/spring_t3.png", 136, 132),
        ("sprite_treasury_t1_2d", "buildings/treasury_t1.png", 120, 108),
        ("sprite_treasury_t2_2d", "buildings/treasury_t2.png", 132, 116),
        ("sprite_treasury_t3_2d", "buildings/treasury_t3.png", 136, 128),
        ("sprite_tower_t1_2d", "buildings/tower_t1.png", 116, 112),
        ("sprite_tower_t2_2d", "buildings/tower_t2.png", 124, 132),
        ("sprite_barracks_t1_2d", "buildings/barracks_t1.png", 124, 108),
    ]

    cleaned_raw = {}
    for prefix, rel_out, cw, ch in targets:
        src = find_artifact(prefix)
        raw = Image.open(src)
        clean = remove_white_bg_and_cavities(raw, aggressive_cavity=True)
        cleaned_raw[prefix] = clean
        final = trim_and_fit(clean, cw, ch, pad_x=4, pad_top=4, pad_bottom=2)
        out_path = os.path.join(SPRITES_ROOT, rel_out)
        os.makedirs(os.path.dirname(out_path), exist_ok=True)
        final.save(out_path, "PNG")
        print(f"SAVED {rel_out:28s} {final.size} (from {os.path.basename(src)})")

    # Craft cohesive 2D front-facing market_stall from treasury_t1
    market_out = os.path.join(SPRITES_ROOT, "decor/market_stall.png")
    market_final = trim_and_fit(cleaned_raw["sprite_treasury_t1_2d"], 112, 100, pad_x=4, pad_top=4, pad_bottom=2)
    market_final.save(market_out, "PNG")
    print(f"SAVED {'decor/market_stall.png':28s} {market_final.size} (from treasury_t1)")

    # Composite final 3 front-facing tier sprites
    t3_raw = compose_tower_t3(cleaned_raw["sprite_tower_t2_2d"], cleaned_raw["sprite_surau_t3_2d"])
    t3_final = trim_and_fit(t3_raw, 128, 152, pad_x=4, pad_top=4, pad_bottom=2)
    t3_final.save(os.path.join(SPRITES_ROOT, "buildings/tower_t3.png"), "PNG")
    print(f"SAVED {'buildings/tower_t3.png':28s} {t3_final.size} (composited 2D front)")

    b2_raw = compose_barracks_t2(cleaned_raw["sprite_surau_t2_2d"], cleaned_raw["sprite_barracks_t1_2d"])
    b2_final = trim_and_fit(b2_raw, 128, 120, pad_x=4, pad_top=4, pad_bottom=2)
    b2_final.save(os.path.join(SPRITES_ROOT, "buildings/barracks_t2.png"), "PNG")
    print(f"SAVED {'buildings/barracks_t2.png':28s} {b2_final.size} (composited 2D front)")

    b3_raw = compose_barracks_t3(cleaned_raw["sprite_treasury_t3_2d"], cleaned_raw["sprite_fort_gate_2d"])
    b3_final = trim_and_fit(b3_raw, 144, 132, pad_x=4, pad_top=4, pad_bottom=2)
    b3_final.save(os.path.join(SPRITES_ROOT, "buildings/barracks_t3.png"), "PNG")
    print(f"SAVED {'buildings/barracks_t3.png':28s} {b3_final.size} (composited 2D front)")

    # Sweep ALL PNGs under public/sprites/**/*.png
    print("\n--- FULL SPRITE QA SWEEP ---")
    all_pngs = sorted(glob.glob(os.path.join(SPRITES_ROOT, "**", "*.png"), recursive=True))
    total_cleaned = 0
    total_rem = 0
    for p in all_pngs:
        rel = os.path.relpath(p, SPRITES_ROOT)
        c, r = clean_existing_sprite(p)
        total_cleaned += c
        total_rem += r
        if c > 0 or r > 0:
            print(f"  {rel:30s} cleaned={c:4d} rem_pure_white={r:3d}")
    print(f"TOTAL PNGs={len(all_pngs)}, total_cleaned={total_cleaned}, total_rem_pure_white={total_rem}")


if __name__ == "__main__":
    main()
