"""
DabbaDecode - synthetic dataset generator
-----------------------------------------
Renders images of a steel tiffin lid with a hand-painted colour + symbol code.

16 combinations (4 colours x 4 symbols) x 3 lighting conditions x N images each.
Every image gets random: symbol size / position / rotation, camera tilt
(perspective), background, sensor noise, blur and JPEG compression.

Usage:
    python generate_dataset.py                 # default: 8 images per combo per lighting (384 total)
    python generate_dataset.py --per-cell 12   # more images
    python generate_dataset.py --out dataset   # change output folder

Output:
    <out>/images/<color>_<shape>_<lighting>_<NN>.jpg
    <out>/labels.csv   (filename, true_color, true_shape, lighting)
"""

import argparse
import csv
import math
import os
import zlib

import cv2
import numpy as np

SIZE = 512  # output image size (square)

# Paint colours as RGB (converted to BGR when drawing).
COLORS = {
    "red": (214, 40, 40),
    "blue": (35, 90, 200),
    "green": (40, 150, 70),
    "yellow": (240, 190, 20),
}
SHAPES = ["circle", "square", "triangle", "star"]
LIGHTING = ["normal", "low", "bright"]

# Mostly neutral surfaces a person might photograph a lid on (RGB).
BACKGROUNDS = [(236, 232, 224), (200, 200, 198), (150, 150, 152), (214, 196, 160), (120, 118, 116)]


def rng_for(*parts) -> np.random.Generator:
    """Deterministic RNG so the same command always makes the same dataset."""
    seed = zlib.crc32("|".join(map(str, parts)).encode())
    return np.random.default_rng(seed)


def make_background(rng) -> np.ndarray:
    base = np.array(BACKGROUNDS[rng.integers(len(BACKGROUNDS))], dtype=np.float32)
    img = np.ones((SIZE, SIZE, 3), np.float32) * base
    # slow brightness gradient + fine texture
    gx = np.linspace(-1, 1, SIZE, dtype=np.float32)[None, :, None]
    gy = np.linspace(-1, 1, SIZE, dtype=np.float32)[:, None, None]
    ang = rng.uniform(0, 2 * math.pi)
    img *= 1 + 0.10 * (math.cos(ang) * gx + math.sin(ang) * gy)
    img += rng.normal(0, 3, img.shape).astype(np.float32)
    return img


def make_lid(rng):
    """Brushed-steel circular lid. Returns (rgb float image, mask, centre, radius)."""
    cx = SIZE / 2 + rng.uniform(-18, 18)
    cy = SIZE / 2 + rng.uniform(-18, 18)
    radius = rng.uniform(205, 230)
    yy, xx = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32)
    dist = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
    mask = (dist <= radius).astype(np.float32)

    steel = 182 + 14 * np.sin(dist * 0.9) + 8 * np.sin(dist * 0.23)  # brushed rings
    steel += 18 * (1 - dist / radius)                                  # soft dome highlight
    rim = np.clip((dist - (radius - 16)) / 16, 0, 1)                   # darker rim
    steel = steel * (1 - 0.30 * rim)
    lid = np.stack([steel] * 3, axis=-1) * np.array([0.98, 1.0, 1.02], np.float32)
    lid += rng.normal(0, 2.5, lid.shape).astype(np.float32)
    return lid, mask, (cx, cy), radius


def shape_points(shape, cx, cy, r, rot):
    """Polygon vertices for triangle / square / star, rotated by `rot` radians."""
    if shape == "triangle":
        angs = [-math.pi / 2 + k * 2 * math.pi / 3 for k in range(3)]
        pts = [(cx + r * math.cos(a + rot), cy + r * math.sin(a + rot)) for a in angs]
    elif shape == "square":
        side = r * math.sqrt(2)
        angs = [math.pi / 4 + k * math.pi / 2 for k in range(4)]
        pts = [(cx + (side / math.sqrt(2)) * math.cos(a + rot),
                cy + (side / math.sqrt(2)) * math.sin(a + rot)) for a in angs]
    else:  # star (5-point)
        pts = []
        for k in range(10):
            rr = r if k % 2 == 0 else r * 0.42
            a = -math.pi / 2 + k * math.pi / 5 + rot
            pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    return np.array(pts, np.float32)


def paint_symbol(canvas, mask_lid, centre, lid_r, color, shape, rng):
    """Paint the coloured symbol onto the lid with slightly imperfect hand-painted edges."""
    cx = centre[0] + rng.uniform(-0.10, 0.10) * lid_r
    cy = centre[1] + rng.uniform(-0.10, 0.10) * lid_r
    r = lid_r * rng.uniform(0.40, 0.55)
    rot = rng.uniform(0, 2 * math.pi)

    sym = np.zeros((SIZE, SIZE), np.uint8)
    if shape == "circle":
        cv2.circle(sym, (int(cx), int(cy)), int(r * 0.92), 255, -1, cv2.LINE_AA)
    else:
        pts = shape_points(shape, cx, cy, r, rot)
        cv2.fillPoly(sym, [pts.astype(np.int32)], 255, cv2.LINE_AA)

    # hand-painted look: wobble the edge a little, then soften
    noise = rng.normal(0, 1, (SIZE, SIZE)).astype(np.float32)
    noise = cv2.GaussianBlur(noise, (0, 0), 6) * 90
    sym_f = cv2.GaussianBlur(sym.astype(np.float32), (0, 0), 1.2) + noise
    alpha = np.clip((sym_f - 128) / 40 + 0.5, 0, 1)[..., None] * mask_lid[..., None]

    paint = np.array(color, np.float32)[None, None, :] * np.ones((SIZE, SIZE, 1), np.float32)
    paint *= 1 + rng.normal(0, 0.03, (SIZE, SIZE, 1)).astype(np.float32)  # uneven paint
    return canvas * (1 - alpha) + paint * alpha


def add_glare(img, centre, lid_r, strength, rng):
    ang = rng.uniform(0, 2 * math.pi)
    d = rng.uniform(0.25, 0.75) * lid_r
    gx, gy = centre[0] + d * math.cos(ang), centre[1] + d * math.sin(ang)
    yy, xx = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32)
    sx, sy = rng.uniform(25, 55), rng.uniform(15, 35)
    g = np.exp(-(((xx - gx) / sx) ** 2 + ((yy - gy) / sy) ** 2))[..., None]
    return img + strength * g * 255


def apply_lighting(img, lighting, centre, lid_r, rng):
    if lighting == "normal":
        img = img * rng.uniform(0.95, 1.05)
        noise_sigma = rng.uniform(2, 4)
    elif lighting == "low":
        yy, xx = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32)
        vig = 1 - 0.35 * (np.sqrt((xx - SIZE / 2) ** 2 + (yy - SIZE / 2) ** 2) / (SIZE * 0.7)) ** 2
        img = (img * rng.uniform(0.30, 0.48)) * vig[..., None]
        img = 255 * np.power(np.clip(img / 255, 0, 1), rng.uniform(1.0, 1.15))
        noise_sigma = rng.uniform(6, 11)
    else:  # bright
        img = img * rng.uniform(1.15, 1.35)
        img = add_glare(img, centre, lid_r, rng.uniform(0.25, 0.6), rng)
        noise_sigma = rng.uniform(2, 4)
    img = img + rng.normal(0, noise_sigma, img.shape).astype(np.float32)
    return np.clip(img, 0, 255)


def camera_tilt(img, rng):
    m = SIZE * 0.045
    src = np.float32([[0, 0], [SIZE, 0], [SIZE, SIZE], [0, SIZE]])
    dst = src + rng.uniform(-m, m, src.shape).astype(np.float32)
    h = cv2.getPerspectiveTransform(src, dst)
    return cv2.warpPerspective(img, h, (SIZE, SIZE), borderMode=cv2.BORDER_REPLICATE)


def render(color_name, shape, lighting, idx):
    rng = rng_for(color_name, shape, lighting, idx)
    canvas = make_background(rng)
    lid, lid_mask, centre, lid_r = make_lid(rng)

    # soft shadow under the lid, then the lid
    shadow = cv2.GaussianBlur(lid_mask, (0, 0), 14)[..., None]
    canvas = canvas * (1 - 0.18 * shadow)
    canvas = canvas * (1 - lid_mask[..., None]) + lid * lid_mask[..., None]

    canvas = paint_symbol(canvas, lid_mask, centre, lid_r, COLORS[color_name], shape, rng)
    canvas = apply_lighting(canvas, lighting, centre, lid_r, rng)
    canvas = camera_tilt(canvas, rng)
    if rng.random() < 0.5:  # slight defocus on about half the images
        k = float(rng.uniform(0.4, 1.4))
        canvas = cv2.GaussianBlur(canvas, (0, 0), k)
    return cv2.cvtColor(np.clip(canvas, 0, 255).astype(np.uint8), cv2.COLOR_RGB2BGR)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="dataset")
    ap.add_argument("--per-cell", type=int, default=8, help="images per colour x shape x lighting")
    args = ap.parse_args()

    img_dir = os.path.join(args.out, "images")
    os.makedirs(img_dir, exist_ok=True)
    rows = []
    for color in COLORS:
        for shape in SHAPES:
            for light in LIGHTING:
                for i in range(1, args.per_cell + 1):
                    name = f"{color}_{shape}_{light}_{i:02d}.jpg"
                    cv2.imwrite(os.path.join(img_dir, name), render(color, shape, light, i),
                                [cv2.IMWRITE_JPEG_QUALITY, 90])
                    rows.append([name, color.capitalize(), shape.capitalize(), light.capitalize()])

    with open(os.path.join(args.out, "labels.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["filename", "true_color", "true_shape", "lighting"])
        w.writerows(rows)
    print(f"Wrote {len(rows)} images + labels.csv to '{args.out}'")


if __name__ == "__main__":
    main()
