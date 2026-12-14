# --- paths (override with env vars; defaults assume sibling folders next to this repo) ---
import os as _os
REPO = _os.environ.get('STEEL_REPO', _os.path.abspath(_os.path.join(_os.path.dirname(__file__), '..', '..')))
PUBLISH = _os.environ.get('STEEL_PUBLISH', _os.path.abspath(_os.path.join(REPO, '..', 'steel-soul-grok-play')))
WORK = _os.environ.get('STEEL_WORK', _os.path.abspath(_os.path.join(REPO, '..', 'steel_grok_gen')))
CHROME = _os.environ.get('CHROME', '/usr/bin/google-chrome')
# ---
import subprocess, re, os
T=WORK+'/v3_assets/temp_voices'; G=REPO+'/public/voice'
os.makedirs(T,exist_ok=True)
L={
 'shadow_slash':('幻影双刃斬！見切れるか！','+48%','+0Hz'),
 'shadow_shuriken':('電磁手裏剣、連射！','+18%','+0Hz'),
 'shadow_hit_taken':('くっ…浅いな！','+15%','+0Hz'),
 'shadow_guard':('遅い！影は捉えられん！','+30%','+0Hz'),
 'inferno_cannon':('焼き尽くせ！紅蓮溶岩砲！','+50%','-22Hz'),
 'inferno_axe':('砕け散れ！獄炎覇王斧！','+48%','-22Hz'),
 'inferno_hit_taken':('ぬうっ…小癪な！','+10%','-22Hz'),
 'inferno_guard':('この程度、効かぬわ！','+20%','-22Hz'),
 'inferno_awaken':('ならば見せてやろう！獄炎の真の力を！','+20%','-24Hz'),
}
def lufs(p):
    o=subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',p,'-af','ebur128','-f','null','-'],capture_output=True,text=True).stderr
    return float(re.findall(r'I:\s+(-?[0-9.]+) LUFS',o)[-1])
def dur(p): return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',p]))
for k,(t,rate,pitch) in L.items():
    raw=T+'/'+k+'_raw.mp3'
    subprocess.run(['edge-tts','--voice','ja-JP-KeitaNeural','--rate='+rate,'--pitch='+pitch,'--text',t,'--write-media',raw],check=True,capture_output=True)
    # trim silence both ends, slight bass/presence, then 2-pass-ish loudness
    tmp=T+'/'+k+'_trim.wav'
    flt='silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.06,areverse,'+('asetrate=24000*0.97,aresample=24000,' if k.startswith('inferno') else '')+'equalizer=f=180:t=q:w=1:g=2'
    subprocess.run(['ffmpeg','-y','-v','error','-i',raw,'-af',flt,'-ar','44100','-ac','2',tmp],check=True)
    m=lufs(tmp); g=round(-16.0-m,2); out=G+'/'+k+'.mp3'
    subprocess.run(['ffmpeg','-y','-v','error','-i',tmp,'-af','volume=%sdB,alimiter=limit=0.89:level=disabled'%g,'-c:a','libmp3lame','-b:a','192k',out],check=True)
    print(k,round(dur(out),3),lufs(out))
