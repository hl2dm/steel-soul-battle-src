#!/usr/bin/env python3
"""Update public/grok_assets/assets_manifest.json and the progress table in docs/ASSET_BRIEF_BUILD.md §7.3.

  update_progress.py --show [--batch A]
  update_progress.py --unit akebono --item ref|portrait|sd|atk1|atk2|def --status processed [--vstart ..] [--vcut ..] [--vimpact ..]
  update_progress.py --unit akebono --review "claude 8.5"
  update_progress.py --scene bg_tactics_ice --status processed
The progress box becomes ☑ when status is processed or approved, ☐ otherwise.
"""
import argparse, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import MANIFEST, BRIEF, BATCHES

STATUSES = ['todo', 'generated', 'processed', 'approved', 'rejected']
DONE = {'processed', 'approved'}
COLS = ['ref', 'portrait', 'sd', 'atk1', 'atk2', 'def']


def keys_for(unit):
    ks = list(unit['files'].keys())
    atks = [k for k in ks if k.startswith('atk_')]
    m = {'ref': 'ref', 'portrait': 'portrait', 'sd': 'sd', 'def': 'def_hit'}
    if atks: m['atk1'] = atks[0]
    if len(atks) > 1: m['atk2'] = atks[1]
    for k in ks: m.setdefault(k, k)
    return m


def set_brief_box(text, batch, uid, col_idx, done):
    pat = re.compile(r'^(\| ' + batch + r' \| ' + re.escape(uid) + r' \|)(.*)\|\s*$', re.M)
    m = pat.search(text)
    if not m: raise SystemExit(f'progress row not found for {batch}/{uid}')
    cells = m.group(2).split('|')
    idxs = [i for i, c in enumerate(cells) if '☐' in c or '☑' in c]
    i = idxs[col_idx]
    cells[i] = cells[i].replace('☐', '☑') if done else cells[i].replace('☑', '☐')
    return text[:m.start()] + m.group(1) + '|'.join(cells) + '|' + text[m.end():]


def set_review_note(text, batch, uid, review):
    pat = re.compile(r'^\| ' + batch + r' \| ' + re.escape(uid) + r' \|.*\|\s*$', re.M)
    m = pat.search(text)
    cells = m.group(0).split('|')
    i = len(cells) - 2
    box = '☑' if '☑' in cells[i] else '☐'
    cells[i] = f' {box} {review} '
    return text[:m.start()] + '|'.join(cells) + text[m.end():]


def set_scene_box(text, name, done):
    pat = re.compile(r'(?<![\w])(' + re.escape(name) + r' )(☐|☑)')
    if not pat.search(text): raise SystemExit(f'scene item not found: {name}')
    return pat.sub(lambda m: m.group(1) + ('☑' if done else '☐'), text, count=1)


def batch_of(uid):
    for b, ids in BATCHES.items():
        if uid in ids: return b
    raise SystemExit(f'unknown unit {uid}')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--manifest', default=MANIFEST); ap.add_argument('--brief', default=BRIEF)
    ap.add_argument('--unit'); ap.add_argument('--item'); ap.add_argument('--status', choices=STATUSES)
    ap.add_argument('--review'); ap.add_argument('--scene')
    ap.add_argument('--vstart', type=float); ap.add_argument('--vcut', type=float); ap.add_argument('--vimpact', type=float)
    ap.add_argument('--show', action='store_true'); ap.add_argument('--batch'); ap.add_argument('--dry-run', action='store_true')
    a = ap.parse_args()
    man = json.load(open(a.manifest, encoding='utf-8'))
    if a.show:
        for b, ids in BATCHES.items():
            if a.batch and b != a.batch: continue
            for uid in ids:
                u = man['units'][uid]; m = keys_for(u)
                print(b, uid, u['side'], ' '.join(f"{c}={u['files'][m[c]]['status']}" for c in COLS if c in m), 'review=', u.get('review'))
        return
    brief = open(a.brief, encoding='utf-8').read()
    if a.scene:
        man['scenes'][a.scene]['status'] = a.status
        brief = set_scene_box(brief, a.scene, a.status in DONE)
    elif a.unit:
        u = man['units'][a.unit]; b = batch_of(a.unit); m = keys_for(u)
        if a.item:
            k = m[a.item]; f = u['files'][k]; f['status'] = a.status
            for fld, val in (('vStart', a.vstart), ('vCut', a.vcut), ('vImpact', a.vimpact)):
                if val is not None: f[fld] = val
            col = COLS.index(a.item) if a.item in COLS else COLS.index(next(kk for kk in COLS if m.get(kk) == k))
            brief = set_brief_box(brief, b, a.unit, col, a.status in DONE)
        if a.review is not None:
            u['review'] = a.review
            brief = set_brief_box(brief, b, a.unit, 6, True)
            brief = set_review_note(brief, b, a.unit, a.review)
    else:
        raise SystemExit('nothing to do')
    if a.dry_run:
        print(json.dumps(man, ensure_ascii=False)[:200]); return
    with open(a.manifest, 'w', encoding='utf-8') as fh:
        json.dump(man, fh, ensure_ascii=False, indent=1); fh.write('\n')
    open(a.brief, 'w', encoding='utf-8').write(brief)
    print('updated')


if __name__ == '__main__':
    main()
