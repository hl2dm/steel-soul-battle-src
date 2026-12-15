#!/usr/bin/env python3
"""Horizontal mirror (brief §6.4: regenerate wrong-facing results; mirror only symmetric SD standees)."""
import argparse, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import check_overwrite
from PIL import Image, ImageOps

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('out')
ap.add_argument('--video', action='store_true'); ap.add_argument('--force', action='store_true')
a = ap.parse_args()
check_overwrite(a.out, a.force)
if a.video:
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', a.src, '-vf', 'hflip', '-c:v', 'libx264', '-crf', '18',
                    '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', a.out], check=True)
else:
    im = Image.open(a.src)
    ImageOps.mirror(im).save(a.out)
print('mirrored ->', a.out)
