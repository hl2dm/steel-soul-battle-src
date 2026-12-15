#!/usr/bin/env python3
"""Crop a source image to the 512:410 portrait ratio and resize to 512x410 PNG (brief §1).

  make_portrait.py SRC OUT [--anchor top|center|bottom] [--top N] [--box x0,y0,x1,y1] [--force]
"""
import argparse, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import check_overwrite
from PIL import Image

TW, TH = 512, 410
RATIO = TW / TH


def crop_portrait(im, anchor='top', top=None, box=None):
    im = im.convert('RGB')
    W, H = im.size
    if box:
        return im.crop(box)
    if W / H > RATIO:
        ch = H
        cw = round(H * RATIO)
        x0 = (W - cw) // 2
        return im.crop((x0, 0, x0 + cw, ch))
    cw = W
    ch = round(W * TH / TW)
    if top is not None:
        y0 = int(top)
    elif anchor == 'center':
        y0 = (H - ch) // 2
    elif anchor == 'bottom':
        y0 = H - ch
    else:
        y0 = 0
    y0 = max(0, min(y0, H - ch))
    return im.crop((0, y0, cw, y0 + ch))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('src'); ap.add_argument('out')
    ap.add_argument('--anchor', choices=['top', 'center', 'bottom'], default='top')
    ap.add_argument('--top', type=int, default=None)
    ap.add_argument('--box', default=None)
    ap.add_argument('--force', action='store_true')
    a = ap.parse_args()
    box = tuple(int(v) for v in a.box.split(',')) if a.box else None
    check_overwrite(a.out, a.force)
    im = Image.open(a.src)
    c = crop_portrait(im, a.anchor, a.top, box)
    c.resize((TW, TH), Image.LANCZOS).save(a.out, optimize=True)
    chk = Image.open(a.out)
    print(f'{a.out}: src {im.size} -> crop {c.size} -> {chk.size} {chk.mode}')
    sys.exit(0 if chk.size == (TW, TH) else 1)


if __name__ == '__main__':
    main()
