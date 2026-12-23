#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 kryptonpust
# SPDX-License-Identifier: GPL-3.0-or-later
"""Rebuild the wallpaper images from the original Android artwork.

Needs numpy, scipy and Pillow. Run from anywhere: python3 art/build.py
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / 'extension' / 'assets'
W, H = 1596, 1003            # layout size, same as IMG_W/IMG_H in extension.js
K = 2880 / W                 # images are drawn this much larger
POND = (0.49961, 0.46296, 168.80)  # x scale, y scale, y offset into the flipped pond
# which leaf, centre x, centre y, and rotation+scale (cos, sin) into the leaf sheet
LEAVES = [
    (3, 1145.0, 61.4, 0.4321, 0.2314),
    (7, 403.1, 165.1, 0.2158, 0.4754),
    (2, 1168.1, 287.6, 0.4322, 0.2782),
    (5, 281.0, 555.2, -0.2137, -0.4554),
    (2, 1080.4, 783.3, -0.4687, 0.1566),
    (1, 1334.3, 850.4, -0.3914, 0.1983),
    (0, 222.8, 943.6, 0.4066, -0.1907),
]


def edge(m, lo, hi):
    t = np.clip((m - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def sample(channel, x, y, order=3):
    return nd.map_coordinates(channel, [y, x], order=order, mode='nearest')


def water():
    pond = np.asarray(Image.open(HERE / 'original/pond.jpg').convert('RGB')).astype(float)[::-1]
    lum = pond.sum(-1)
    # Open-water colour of each row; the reflections are how dark a pixel is against it
    sky = np.zeros((len(pond), 3))
    for y in range(len(pond)):
        rows = slice(max(0, y - 3), y + 4)
        open_water = lum[rows] > np.percentile(lum[rows], 97) * .88
        sky[y] = np.median(pond[rows][open_water], axis=0)
    sky = nd.gaussian_filter1d(sky, 6, axis=0, mode='nearest')
    ratio = np.clip(lum / sky.sum(-1)[:, None], 0, 1.1)

    w, h = round(W * K), round(H * K)
    yy, xx = np.mgrid[0:h, 0:w]
    x, y = xx / K * POND[0], yy / K * POND[1] + POND[2]
    mask = edge(nd.gaussian_filter(sample(ratio, x, y), 1.5), .25, .72)
    rgb = np.stack([np.interp(y[:, 0], np.arange(len(sky)), sky[:, c]) for c in range(3)], -1)
    out = rgb[:, None] * mask[..., None]
    out += np.random.default_rng(1).uniform(-.5, .5, out.shape)  # dither against banding
    return Image.fromarray(np.clip(out, 0, 255).round().astype('uint8'))


def leaf(sheet, n, cx, cy, c, s):
    cell = sheet[:, n * 128:(n + 1) * 128]
    r = int(np.ceil(92 / np.hypot(c, s) * K))
    yy, xx = np.mgrid[-r:r, -r:r] / K
    x, y = c * xx + s * yy + 63.5, -s * xx + c * yy + 63.5
    inside = (x > 0) & (x < 127) & (y > 0) & (y < 127)
    a = cell[..., 3] / 255
    alpha = np.clip(sample(a, x, y), 0, 1) * inside
    # take colour from solid pixels only, so no dark fringe creeps in
    near = nd.distance_transform_edt(a < .8, return_distances=False, return_indices=True)
    rgb = np.stack([sample(cell[..., k][near[0], near[1]], x, y) for k in range(3)], -1)
    img = Image.fromarray(np.clip(rgb, 0, 255).round().astype('uint8'))
    img = img.filter(ImageFilter.UnsharpMask(2.6, 70, 2))
    alpha = edge(nd.gaussian_filter(alpha, 1.4), .15, .75)
    img.putalpha(Image.fromarray((alpha * 255).round().astype('uint8')))
    ys, xs = np.where(alpha > .01)
    box = (xs.min() - 4, ys.min() - 4, xs.max() + 5, ys.max() + 5)
    img = img.crop(tuple(map(int, box)))
    return img, dict(x=round(cx + (box[0] - r) / K, 2), y=round(cy + (box[1] - r) / K, 2),
                     w=round(img.width / K, 2), h=round(img.height / K, 2))


def main():
    OUT.mkdir(exist_ok=True)
    pond = water()
    pond.save(OUT / 'water.png')
    still, meta = pond.copy(), []
    sheet = np.asarray(Image.open(HERE / 'original/leaves.png')).astype(float)
    for i, spec in enumerate(LEAVES):
        img, place = leaf(sheet, *spec)
        img.save(OUT / f'leaf{i}.png')
        still.paste(img, (round(place['x'] * K), round(place['y'] * K)), img)
        meta.append(place)
    still.save(OUT / 'still.jpg', quality=93, subsampling=0)
    (OUT / 'meta.json').write_text(json.dumps(meta))


main()
