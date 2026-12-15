#!/usr/bin/env python3
"""Review contact sheet: one row per unit = ref | portrait | SD | attack 1 frames | attack 2 frames | hit frames.

  contact_sheet.py --batch A [--scenes] --out /workspace/ssb_work/review/batch_A_sheet.jpg [--frames 3]
"""
import argparse, io, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import PUBLIC, BATCHES, SCENE_BATCH, load_manifest, probe
from PIL import Image, ImageDraw, ImageFont

CELL_W, CELL_H, LABEL_H, ROWLBL_W = 300, 240, 26, 190
FONTS = ['/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc', '/home/box/.fonts/NotoSansCJKtc-Black.otf',
         '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']


def font(sz):
    for f in FONTS:
        if os.path.exists(f):
            try: return ImageFont.truetype(f, sz)
            except Exception: pass
    return ImageFont.load_default()


def fit(im, w, h, bg=(40, 40, 46)):
    im = im.convert('RGBA')
    base = Image.new('RGBA', im.size, bg + (255,)); base.alpha_composite(im)
    im = base.convert('RGB')
    s = min(w / im.width, h / im.height)
    im = im.resize((max(1, int(im.width * s)), max(1, int(im.height * s))), Image.LANCZOS)
    c = Image.new('RGB', (w, h), bg); c.paste(im, ((w - im.width) // 2, (h - im.height) // 2))
    return c


def missing(w, h):
    c = Image.new('RGB', (w, h), (70, 20, 20))
    ImageDraw.Draw(c).text((w // 2, h // 2), 'MISSING', fill=(255, 160, 160), font=font(22), anchor='mm')
    return c


def clip_strip(path, n, w, h):
    if not path or not os.path.exists(path): return missing(w, h)
    dur = float(probe(path)['format']['duration'])
    fw = w // n
    strip = Image.new('RGB', (w, h), (40, 40, 46))
    for i in range(n):
        t = dur * (i + 0.5) / n
        r = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{t:.3f}', '-i', path, '-map', '0:v:0', '-frames:v', '1',
                            '-f', 'image2pipe', '-vcodec', 'png', '-'], capture_output=True)
        if r.stdout:
            strip.paste(fit(Image.open(io.BytesIO(r.stdout)), fw - 2, h - 16), (i * fw + 1, 0))
        ImageDraw.Draw(strip).text((i * fw + 4, h - 15), f'{t:.1f}s', fill=(220, 220, 220), font=font(12))
    return strip


def img_cell(path, w, h):
    if not path or not os.path.exists(path): return missing(w, h)
    return fit(Image.open(path), w, h, bg=(150, 150, 150))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--batch', choices=list(BATCHES)); ap.add_argument('--units')
    ap.add_argument('--root', default=PUBLIC); ap.add_argument('--out', required=True)
    ap.add_argument('--frames', type=int, default=3); ap.add_argument('--scenes', action='store_true')
    a = ap.parse_args()
    man = load_manifest(os.path.join(a.root, 'grok_assets', 'assets_manifest.json'))
    units = a.units.split(',') if a.units else BATCHES[a.batch]
    clip_w = CELL_W * 2
    cols = [('ref', CELL_W), ('portrait', CELL_W), ('sd', CELL_W), ('atk1', clip_w), ('atk2', clip_w), ('def', clip_w)]
    W = ROWLBL_W + sum(w for _, w in cols) + 10
    head = 70
    scene_h = CELL_H + LABEL_H if (a.scenes and a.batch) else 0
    H = head + LABEL_H + len(units) * (CELL_H + LABEL_H) + scene_h + 10
    sheet = Image.new('RGB', (W, H), (24, 24, 28)); d = ImageDraw.Draw(sheet)
    d.text((10, 8), f'鋼魂戰線 asset batch {a.batch or ""}: {", ".join(units)}', fill=(255, 255, 255), font=font(28))
    d.text((10, 42), 'ally = face LEFT (attacks exit left) | enemy = face RIGHT (attacks exit right) | clips: space + Earth horizon background',
           fill=(200, 200, 200), font=font(16))
    x = ROWLBL_W
    for name, w in cols:
        d.text((x + 6, head + 4), name, fill=(255, 220, 120), font=font(18)); x += w
    y = head + LABEL_H
    for uid in units:
        u = man['units'].get(uid); side = u['side'] if u else '?'
        d.text((8, y + 10), uid, fill=(255, 255, 255), font=font(22))
        d.text((8, y + 40), u.get('name', '') if u else '', fill=(220, 220, 220), font=font(18))
        d.text((8, y + 68), side, fill=(160, 200, 255) if side == 'ally' else (255, 170, 170), font=font(18))
        d.text((8, y + 94), 'face LEFT <-' if side == 'ally' else 'face RIGHT ->', fill=(255, 230, 120), font=font(18))
        if u and u.get('review'):
            d.text((8, y + 120), f"review: {u['review']}", fill=(180, 255, 180), font=font(16))
        files = u['files'] if u else {}
        atks = [k for k in files if k.startswith('atk_')]
        P = lambda k: os.path.join(a.root, files[k]['path']) if k in files else None
        paths = {'ref': P('ref'), 'portrait': P('portrait'), 'sd': P('sd'),
                 'atk1': P(atks[0]) if atks else None, 'atk2': P(atks[1]) if len(atks) > 1 else None, 'def': P('def_hit')}
        x = ROWLBL_W
        for name, w in cols:
            p = paths[name]
            cell = clip_strip(p, a.frames, w - 6, CELL_H) if (name.startswith('atk') or name == 'def') else img_cell(p, w - 6, CELL_H)
            sheet.paste(cell, (x + 3, y))
            d.text((x + 6, y + CELL_H + 3), os.path.basename(p) if p else '-', fill=(190, 190, 190), font=font(14))
            x += w
        y += CELL_H + LABEL_H
    if scene_h:
        x = ROWLBL_W
        d.text((8, y + 10), 'scenes/objects', fill=(255, 255, 255), font=font(20))
        for s in SCENE_BATCH[a.batch]:
            p = os.path.join(a.root, man['scenes'][s]['path']) if s in man['scenes'] else None
            if p and p.endswith('.mp4') and os.path.exists(p):
                cell, w = clip_strip(p, a.frames, clip_w - 6, CELL_H), clip_w
            else:
                cell, w = img_cell(p, CELL_W - 6, CELL_H), CELL_W
            sheet.paste(cell, (x + 3, y))
            d.text((x + 6, y + CELL_H + 3), s, fill=(190, 190, 190), font=font(14)); x += w
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    sheet.save(a.out, quality=90) if a.out.lower().endswith(('.jpg', '.jpeg')) else sheet.save(a.out)
    print('wrote', a.out, sheet.size)


if __name__ == '__main__':
    main()
