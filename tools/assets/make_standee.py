#!/usr/bin/env python3
"""Background removal -> 768x768 transparent SD standee (or 512x512 object with --size 512).
Follows tools/qa/sd_v3.py: rembg isnet-general-use -> alpha clean-up -> drop small blobs -> fit -> bottom-centred, 4% margin.
Run with /workspace/ssb_work/.venv/bin/python.
"""
import argparse, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import check_overwrite
import numpy as np
from PIL import Image
from scipy import ndimage


def clean_alpha(rgba, lo=20, gain=1.25, keep_ratio=0.02):
    a = np.array(rgba)
    al = a[:, :, 3].astype(np.float32)
    al = np.clip((al - lo) * gain, 0, 255)
    lab, n = ndimage.label(al > 60)
    if n > 1:
        sizes = ndimage.sum(np.ones_like(al), lab, range(1, n + 1))
        keep = np.zeros_like(al, bool)
        for i, sz in enumerate(sizes):
            if sz >= keep_ratio * sizes.max():
                keep |= (lab == i + 1)
        keep = ndimage.binary_dilation(keep, iterations=3)
        al = al * keep
    a[:, :, 3] = al.astype(np.uint8)
    return Image.fromarray(a), n


def compose(o, S=768, margin=0.04, center=False):
    bb = o.getbbox()
    if bb is None:
        raise SystemExit('empty alpha after cutout')
    c = o.crop(bb)
    w, h = c.size
    m = int(round(S * margin))
    sc = min((S - 2 * m) / w, (S - 2 * m) / h)
    c = c.resize((max(1, int(w * sc)), max(1, int(h * sc))), Image.LANCZOS)
    can = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    y = (S - c.height) // 2 if center else S - m - c.height
    can.paste(c, ((S - c.width) // 2, y), c)
    return can, bb


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('src'); ap.add_argument('out')
    ap.add_argument('--size', type=int, default=768)
    ap.add_argument('--margin', type=float, default=0.04)
    ap.add_argument('--center', action='store_true')
    ap.add_argument('--model', default='isnet-general-use')
    ap.add_argument('--no-rembg', action='store_true')
    ap.add_argument('--keep-ratio', type=float, default=0.02)
    ap.add_argument('--save-cut', default=None)
    ap.add_argument('--force', action='store_true')
    a = ap.parse_args()
    check_overwrite(a.out, a.force)
    im = Image.open(a.src)
    if a.no_rembg and 'A' in im.getbands():
        cut = im.convert('RGBA')
    else:
        from rembg import remove, new_session
        cut = remove(im.convert('RGB'), session=new_session(a.model)).convert('RGBA')
    cut, n = clean_alpha(cut, keep_ratio=a.keep_ratio)
    if a.save_cut:
        cut.save(a.save_cut)
    can, bb = compose(cut, a.size, a.margin, a.center)
    can.save(a.out, optimize=True)
    al = np.array(can)[:, :, 3]
    ys, xs = np.where(al > 10)
    print(f'{a.out}: src {im.size} {im.mode}, blobs {n}, bbox {bb}, out {can.size} {can.mode}, '
          f'content bbox x {xs.min()}-{xs.max()} y {ys.min()}-{ys.max()}, transparent {(al == 0).mean() * 100:.1f}%')


if __name__ == '__main__':
    main()
