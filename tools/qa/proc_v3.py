# --- paths (override with env vars; defaults assume sibling folders next to this repo) ---
import os as _os
REPO = _os.environ.get('STEEL_REPO', _os.path.abspath(_os.path.join(_os.path.dirname(__file__), '..', '..')))
PUBLISH = _os.environ.get('STEEL_PUBLISH', _os.path.abspath(_os.path.join(REPO, '..', 'steel-soul-grok-play')))
WORK = _os.environ.get('STEEL_WORK', _os.path.abspath(_os.path.join(REPO, '..', 'steel_grok_gen')))
CHROME = _os.environ.get('CHROME', '/usr/bin/google-chrome')
# ---
import subprocess, re, json, os, sys
from PIL import Image
G=REPO+'/public'; V=WORK+'/v3_assets'
def dur(p): return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',p]))
def mvol(p):
    o=subprocess.run(['ffmpeg','-hide_banner','-i',p,'-af','volumedetect','-f','null','-'],capture_output=True,text=True).stderr
    return float(re.search(r'mean_volume: (-?[0-9.]+)',o).group(1))
im=Image.open(V+'/bg_tactics_volcano.jpg').convert('RGB').resize((1600,900),Image.LANCZOS); im.save(G+'/grok_assets/bg_tactics_volcano.jpg',quality=84,optimize=True,progressive=True)
print('bg',os.path.getsize(G+'/grok_assets/bg_tactics_volcano.jpg'))
for k,top in [('shadow',60),('inferno',60)]:
    im=Image.open(V+'/portrait_%s_pilot.jpg'%k).convert('RGB'); W=im.width; H=round(W*410/512)
    im.crop((0,top,W,top+H)).resize((512,410),Image.LANCZOS).save(G+'/grok_assets/portrait_%s_pilot.png'%k)
print('portraits ok')
for n,y in [('atk_shadow_dash',60),('def_shadow_hit',60),('atk_inferno_flare',30),('def_inferno_hit',30)]:
    raw=V+'/'+n+'_raw.mp4'; g=round(-20.0-mvol(raw),1); out=G+'/grok_assets/'+n+'.mp4'
    subprocess.run(['ffmpeg','-y','-v','error','-i',raw,'-map','0:v:0','-map','0:a:0','-vf','crop=1280:544:0:%d'%y,'-c:v','libx264','-crf','20','-preset','slow','-pix_fmt','yuv420p','-movflags','+faststart','-af','volume=%sdB'%g,'-c:a','aac','-b:a','128k',out],check=True)
    print(n,'gain',g,'dur',dur(out),'mean',mvol(out),'KB',round(os.path.getsize(out)/1024))
