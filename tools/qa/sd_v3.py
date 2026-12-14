# --- paths (override with env vars; defaults assume sibling folders next to this repo) ---
import os as _os
REPO = _os.environ.get('STEEL_REPO', _os.path.abspath(_os.path.join(_os.path.dirname(__file__), '..', '..')))
PUBLISH = _os.environ.get('STEEL_PUBLISH', _os.path.abspath(_os.path.join(REPO, '..', 'steel-soul-grok-play')))
WORK = _os.environ.get('STEEL_WORK', _os.path.abspath(_os.path.join(REPO, '..', 'steel_grok_gen')))
CHROME = _os.environ.get('CHROME', '/usr/bin/google-chrome')
# ---
import numpy as np
from PIL import Image
from rembg import remove, new_session
from scipy import ndimage
V=WORK+'/v3_assets'; G=REPO+'/public/grok_assets'
for k,model in [('shadow','isnet-general-use'),('inferno','isnet-general-use')]:
    s=new_session(model)
    im=Image.open(V+'/solo_%s_ready.jpg'%k).convert('RGB')
    out=remove(im,session=s)
    a=np.array(out)
    al=a[:,:,3].astype(np.float32)
    al=np.clip((al-20)*1.25,0,255)
    lab,n=ndimage.label(al>60)
    if n>1:
        sizes=ndimage.sum(np.ones_like(al),lab,range(1,n+1)); big=np.argmax(sizes)+1
        keep=np.zeros_like(al,bool)
        for i,sz in enumerate(sizes):
            if sz>=0.02*sizes.max(): keep|=(lab==i+1)
        keep=ndimage.binary_dilation(keep,iterations=3)
        al=al*keep
    a[:,:,3]=al.astype(np.uint8)
    o=Image.fromarray(a); o.save(V+'/cut_%s.png'%k)
    bb=o.getbbox(); c=o.crop(bb); w,h=c.size; S=768; m=int(S*0.04)
    sc=min((S-2*m)/w,(S-2*m)/h); c=c.resize((int(w*sc),int(h*sc)),Image.LANCZOS)
    can=Image.new('RGBA',(S,S),(0,0,0,0)); can.paste(c,((S-c.width)//2,S-m-c.height),c)
    can.save(G+'/sd_%s_idle.png'%k); print(k,bb,n)
