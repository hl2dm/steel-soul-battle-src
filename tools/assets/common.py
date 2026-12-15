"""Shared helpers for the 鋼魂戰線 asset post-processing scripts (tools/assets/).

Scripts only READ existing repo assets and write to explicit output paths. They never delete files
and refuse to overwrite an existing output unless --force; pre-existing tracked game assets are never overwritten.
"""
import json, os, re, struct, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.environ.get('STEEL_REPO', os.path.abspath(os.path.join(HERE, '..', '..')))
PUBLIC = os.path.join(REPO, 'public')
MANIFEST = os.path.join(PUBLIC, 'grok_assets', 'assets_manifest.json')
BRIEF = os.path.join(REPO, 'docs', 'ASSET_BRIEF_BUILD.md')
WORK = os.environ.get('SSB_WORK', '/workspace/ssb_work')
RAW = os.path.join(WORK, 'raw')

BATCHES = {
    'A': ['akebono', 'rintou', 'frostfang', 'hyoga', 'hyokaku'],
    'B': ['hayate', 'kuroshio', 'shiden', 'raihayabusa', 'raikurage', 'arashiryuu'],
    'C': ['garuga', 'homura', 'houzan', 'siegegun', 'ganchu', 'hakugei'],
    'D': ['abyss', 'voidguard', 'tsukigumo', 'kuuhachi', 'getsuei', 'bosou'],
    'E': ['noa', 'metatron', 'judgeeye', 'kurogane', 'shokushu'],
    'F': ['tensu1', 'tensu2', 'tensu3', 'angelweapon', 'bosha'],
}
SCENE_BATCH = {
    'A': ['bg_tactics_ice', 'obj_ark'],
    'B': ['bg_tactics_storm', 'obj_tower', 'obj_tower_captured'],
    'C': ['bg_tactics_canyon', 'obj_barricade', 'obj_barricade_broken', 'obj_factory_core', 'obj_gate'],
    'D': ['bg_tactics_moon', 'obj_reactor', 'obj_reactor_broken', 'combo_gai_gou', 'combo_cutin_split'],
    'E': ['portrait_obsidian_kai_pilot', 'portrait_inferno_kai_pilot', 'bg_tactics_corridor'],
    'F': ['bg_tactics_core', 'obj_debris', 'form_change', 'finale_dawn_strike', 'ending_sunrise'],
}


def run(cmd, **kw):
    return subprocess.run(cmd, capture_output=True, text=True, **kw)


def check_overwrite(out, force=False):
    out = os.path.abspath(out)
    rel = os.path.relpath(out, REPO)
    if not rel.startswith('..') and os.path.exists(out):
        r = run(['git', '-C', REPO, 'ls-files', '--error-unmatch', rel])
        if r.returncode == 0:
            base = run(['git', '-C', REPO, 'rev-list', '--max-parents=0', 'HEAD']).stdout.split()
            preexisting = any(run(['git', '-C', REPO, 'cat-file', '-e', f'{b}:{rel}']).returncode == 0 for b in base)
            if preexisting and os.path.basename(out) not in ('assets_manifest.json', 'ASSET_BRIEF_BUILD.md'):
                raise SystemExit(f'REFUSING: {rel} is a pre-existing tracked repo file - never overwrite existing assets')
    if os.path.exists(out) and not force:
        raise SystemExit(f'REFUSING: output exists: {out} (use --force to overwrite)')
    os.makedirs(os.path.dirname(out) or '.', exist_ok=True)


def load_manifest(path=MANIFEST):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def _vol(path, key):
    o = run(['ffmpeg', '-hide_banner', '-i', path, '-af', 'volumedetect', '-f', 'null', '-']).stderr
    m = re.search(key + r': (-?[0-9.]+|-?inf)', o)
    if not m or 'inf' in m.group(1):
        return None
    return float(m.group(1))


def mean_volume(path):
    return _vol(path, 'mean_volume')


def max_volume(path):
    return _vol(path, 'max_volume')


def probe(path):
    o = run(['ffprobe', '-v', 'error', '-show_entries',
             'stream=index,codec_type,codec_name,pix_fmt,width,height,r_frame_rate,sample_rate,channels,bit_rate:stream_disposition=attached_pic:format=duration',
             '-of', 'json', path])
    return json.loads(o.stdout or '{}')


def atom_order(path):
    order = []
    with open(path, 'rb') as f:
        while len(order) < 8:
            h = f.read(8)
            if len(h) < 8:
                break
            sz, t = struct.unpack('>I4s', h)
            order.append(t.decode('latin1'))
            if sz == 1:
                sz = struct.unpack('>Q', f.read(8))[0]
                f.seek(sz - 16, 1)
            elif sz == 0:
                break
            else:
                f.seek(sz - 8, 1)
    return order


def is_faststart(path):
    o = atom_order(path)
    return 'moov' in o and 'mdat' in o and o.index('moov') < o.index('mdat')
