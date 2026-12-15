#!/usr/bin/env python3
"""Transcode a raw Grok Imagine clip to the 鋼魂戰線 cut-in spec:
1280x544, H.264, yuv420p, 24 fps, -movflags +faststart, AAC 128k, in-clip SFX mean -20 dB (volumedetect).

Raw clips may be 736x384 (480p) or 1280x720. The video is scaled to width 1280 (lanczos), then a 1280x544
window is cropped (--y, --auto, or centred). If the scaled height is below 544 the clip is scaled to height 544
and cropped horizontally (centred) instead.

  transcode_clip.py raw.mp4 out.mp4 --auto --kind atk --expect-exit left
"""
import argparse, json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import check_overwrite, mean_volume, max_volume, probe, is_faststart, atom_order
import numpy as np

TW, TH, FPS = 1280, 544, 24


def frames(path, w=320, fps=6):
    p = probe(path)
    v = next(s for s in p['streams'] if s['codec_type'] == 'video' and not s.get('disposition', {}).get('attached_pic'))
    h = int(round(w * v['height'] / v['width']))
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-map', f"0:{v['index']}", '-vf', f'fps={fps},scale={w}:{h}',
                        '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], capture_output=True)
    arr = np.frombuffer(r.stdout, np.uint8)
    n = len(arr) // (w * h)
    return arr[:n * w * h].reshape(n, h, w).astype(np.float32)


def auto_y(path, scaled_h):
    fr = frames(path)
    if len(fr) < 2 or scaled_h <= TH:
        return max(0, (scaled_h - TH) // 2)
    motion = np.abs(np.diff(fr, axis=0)).mean(axis=0)
    edges = np.abs(np.gradient(fr.mean(axis=0), axis=0))
    rows = (motion + 0.3 * edges).mean(axis=1)
    small_h = fr.shape[0]
    win = max(1, int(round(TH * small_h / scaled_h)))
    if win >= small_h:
        return 0
    cs = np.cumsum(np.concatenate([[0], rows]))
    best = int(np.argmax(cs[win:] - cs[:-win]))
    return max(0, min(int(round(best * scaled_h / small_h)), scaled_h - TH))


def exit_side_check(path, expect):
    fr = frames(path, 320, 8)
    d = np.abs(np.diff(fr, axis=0))
    w = d.shape[2]
    k = max(1, int(w * 0.15))
    L = d[:, :, :k].mean(); R = d[:, :, -k:].mean()
    got = 'left' if L > R else 'right'
    return {'left_edge_motion': round(float(L), 3), 'right_edge_motion': round(float(R), 3),
            'more_motion_at': got, 'expected': expect, 'ok': got == expect}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('src'); ap.add_argument('out')
    ap.add_argument('--y', type=int, default=None)
    ap.add_argument('--auto', action='store_true')
    ap.add_argument('--mirror', action='store_true')
    ap.add_argument('--silence', action='store_true')
    ap.add_argument('--target-db', type=float, default=-20.0)
    ap.add_argument('--crf', type=int, default=20)
    ap.add_argument('--kind', choices=['atk', 'def'], default=None)
    ap.add_argument('--expect-exit', choices=['left', 'right'], default=None)
    ap.add_argument('--force', action='store_true')
    a = ap.parse_args()
    check_overwrite(a.out, a.force)

    p = probe(a.src)
    v = next(s for s in p['streams'] if s['codec_type'] == 'video' and not s.get('disposition', {}).get('attached_pic'))
    has_audio = any(s['codec_type'] == 'audio' for s in p['streams'])
    sw, sh = v['width'], v['height']
    scaled_h = int(round(sh * TW / sw)); scaled_h += scaled_h % 2
    if scaled_h >= TH:
        if a.y is not None:
            y = a.y
        elif a.auto:
            y = auto_y(a.src, scaled_h)
        else:
            y = (scaled_h - TH) // 2
        y = max(0, min(y, scaled_h - TH)); y -= y % 2
        vf = f'scale={TW}:{scaled_h}:flags=lanczos,crop={TW}:{TH}:0:{y}'
        crop = {'mode': 'scale_width_crop_vertical', 'y': y, 'scaled': [TW, scaled_h]}
    else:
        scaled_w = int(round(sw * TH / sh)); scaled_w += scaled_w % 2
        x = (scaled_w - TW) // 2; x -= x % 2
        vf = f'scale={scaled_w}:{TH}:flags=lanczos,crop={TW}:{TH}:{x}:0'
        crop = {'mode': 'scale_height_crop_horizontal', 'x': x}
    vf += f',fps={FPS}'
    if a.mirror:
        vf += ',hflip'

    use_audio = has_audio and not a.silence
    src_mean = mean_volume(a.src) if use_audio else None
    if use_audio and src_mean is None:
        use_audio = False
    cmd = ['ffmpeg', '-y', '-v', 'error', '-i', a.src]
    if not use_audio:
        cmd += ['-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000']
    gain = 0.0; af = None
    if use_audio:
        gain = round(a.target_db - src_mean, 2)
        af = f'volume={gain}dB'
        src_max = max_volume(a.src)
        if src_max is not None and src_max + gain > -1.0:
            af += ',alimiter=limit=0.89:level=disabled'
    cmd += ['-map', f"0:{v['index']}", '-map', '0:a:0' if use_audio else '1:a:0', '-vf', vf,
            '-c:v', 'libx264', '-crf', str(a.crf), '-preset', 'slow', '-pix_fmt', 'yuv420p',
            '-r', str(FPS), '-movflags', '+faststart']
    if af:
        cmd += ['-af', af]
    cmd += ['-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-ac', '2', '-shortest', a.out]
    subprocess.run(cmd, check=True)

    out_mean = mean_volume(a.out)
    if use_audio and out_mean is not None and abs(out_mean - a.target_db) > 0.5:
        g2 = round(a.target_db - out_mean, 2)
        tmp = a.out + '.pass2.mp4'
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', a.out, '-c:v', 'copy', '-af', f'volume={g2}dB',
                        '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', tmp], check=True)
        os.replace(tmp, a.out); gain += g2; out_mean = mean_volume(a.out)

    q = probe(a.out)
    vs = next(s for s in q['streams'] if s['codec_type'] == 'video')
    au = next((s for s in q['streams'] if s['codec_type'] == 'audio'), None)
    dur = float(q['format']['duration'])
    rep = {'src': a.src, 'out': a.out, 'src_size': [sw, sh], 'crop': crop,
           'video': [vs['codec_name'], vs['width'], vs['height'], vs['pix_fmt'], vs['r_frame_rate']],
           'streams': len(q['streams']),
           'audio': [au['codec_name'], au.get('sample_rate'), au.get('channels'), au.get('bit_rate')] if au else None,
           'audio_source': 'clip' if use_audio else 'silence', 'src_mean_db': src_mean,
           'gain_db': round(gain, 2), 'mean_db': out_mean, 'max_db': max_volume(a.out) if use_audio else None,
           'duration': round(dur, 3), 'faststart': is_faststart(a.out), 'atoms': atom_order(a.out),
           'size_mb': round(os.path.getsize(a.out) / 1e6, 2)}
    ok = (vs['codec_name'] == 'h264' and vs['width'] == TW and vs['height'] == TH and vs['pix_fmt'] == 'yuv420p'
          and vs['r_frame_rate'] == '24/1' and rep['faststart'] and au is not None and au['codec_name'] == 'aac')
    if use_audio and out_mean is not None:
        ok = ok and abs(out_mean - a.target_db) <= 1.0
    lim = (3.0, 6.0) if a.kind == 'atk' else (4.0, 6.0) if a.kind == 'def' else None
    if lim:
        rep['duration_in_range'] = lim[0] - 0.05 <= dur <= lim[1] + 0.1
    if a.expect_exit:
        rep['exit_check'] = exit_side_check(a.out, a.expect_exit)
    rep['spec_ok'] = ok
    print(json.dumps(rep, ensure_ascii=False))
    sys.exit(0 if ok else 2)


if __name__ == '__main__':
    main()
