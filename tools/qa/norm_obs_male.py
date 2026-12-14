# --- paths (override with env vars; defaults assume sibling folders next to this repo) ---
import os as _os
REPO = _os.environ.get('STEEL_REPO', _os.path.abspath(_os.path.join(_os.path.dirname(__file__), '..', '..')))
PUBLISH = _os.environ.get('STEEL_PUBLISH', _os.path.abspath(_os.path.join(REPO, '..', 'steel-soul-grok-play')))
WORK = _os.environ.get('STEEL_WORK', _os.path.abspath(_os.path.join(REPO, '..', 'steel_grok_gen')))
CHROME = _os.environ.get('CHROME', '/usr/bin/google-chrome')
# ---
import subprocess, re, hashlib
G=REPO+'/public/voice'; D=WORK+'/dub_voices_v2'
def lufs(p):
    o=subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',p,'-af','ebur128','-f','null','-'],capture_output=True,text=True).stderr
    return float(re.findall(r'I:\s+(-?[0-9.]+) LUFS',o)[-1])
def dur(p): return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',p]))
md5=lambda p: hashlib.md5(open(p,'rb').read()).hexdigest()
subprocess.run('mkdir -p '+WORK+'/v2_assets/old_female_obs_public && cp '+G+'/obsidian_*.mp3 '+WORK+'/v2_assets/old_female_obs_public/',shell=True)
for k in ['obsidian_gravity','obsidian_funnel','obsidian_hit_taken','obsidian_guard']:
    src=D+'/'+k+'.mp3'; m=lufs(src); g=round(-16.2-m,2); out=G+'/'+k+'.mp3'; old=md5(out)
    subprocess.run(['ffmpeg','-y','-v','error','-i',src,'-af','volume=%sdB,alimiter=limit=0.89:level=disabled'%g,'-c:a','libmp3lame','-b:a','192k',out],check=True)
    n=round(dur(out),3)
    # estimate voiced span: last non-silent moment
    o=subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',out,'-af','silencedetect=noise=-45dB:d=0.05','-f','null','-'],capture_output=True,text=True).stderr
    print(k,'src',m,'gain',g,'->',lufs(out),'dur',n,'old',old[:8],'new',md5(out)[:8],'sil',re.findall(r'silence_(?:start|end): ([0-9.]+)',o))
