# --- paths (override with env vars; defaults assume sibling folders next to this repo) ---
import os as _os
REPO = _os.environ.get('STEEL_REPO', _os.path.abspath(_os.path.join(_os.path.dirname(__file__), '..', '..')))
PUBLISH = _os.environ.get('STEEL_PUBLISH', _os.path.abspath(_os.path.join(REPO, '..', 'steel-soul-grok-play')))
WORK = _os.environ.get('STEEL_WORK', _os.path.abspath(_os.path.join(REPO, '..', 'steel_grok_gen')))
CHROME = _os.environ.get('CHROME', '/usr/bin/google-chrome')
# ---
import subprocess, time, os, signal, json
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['npx','vite','preview','--outDir',PUBLISH,'--base','/steel-soul-grok-play/','--host','127.0.0.1','--port','5175'],cwd=REPO,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,start_new_session=True)
time.sleep(5)
BASE='http://127.0.0.1:5175/steel-soul-grok-play/'
errs=[]; bad=[]; fails=[]; panels=[]; okres={}
OUT=WORK+'/demo_verify'; TMP=OUT+'/v2_tmp'; os.makedirs(TMP,exist_ok=True)
from PIL import Image, ImageDraw, ImageFont
def V(pg): return pg.evaluate("(window.__VOICE_LOG__||[]).map(v=>({id:v.id,t:v.t,played:v.played,why:v.why,ended:!!v.ended,stopped:!!v.stopped,dur:v.dur}))")
def vclear(pg): pg.evaluate("window.__VOICE_LOG__=[]")
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path=CHROME,headless=True,args=['--mute-audio','--autoplay-policy=no-user-gesture-required','--no-sandbox'])
    pg=b.new_page(viewport={'width':1400,'height':1150})
    pg.on('pageerror',lambda e: errs.append('pageerror '+str(e)))
    pg.on('console',lambda m: errs.append('console.'+m.type+' '+m.text) if m.type=='error' else None)
    def onresp(r):
        if r.status>=400: bad.append(str(r.status)+' '+r.url)
        elif 'srw_battle_bgm' in r.url: okres['bgm']=r.status
        if '/voice/' in r.url: okres[r.url.split('/voice/')[1]]=r.status
    pg.on('response',onresp)
    def snapc(label, sel='#battle-canvas'):
        f=f'{TMP}/p{len(panels):02d}.jpg'; pg.query_selector(sel).screenshot(path=f,type='jpeg',quality=92); panels.append((f,label))
    def AS(): return pg.evaluate("window.__AUDIO__.bgmState()")
    def load(q):
        pg.goto(BASE+q,wait_until='load')
        pg.wait_for_function("window.__BATTLE_DIRECTOR__ && !document.getElementById('dreamina-pill').textContent.includes('載入中')",timeout=120000)
        time.sleep(2.5)
        print('bgm before interaction',AS())
        pg.mouse.click(5,5); time.sleep(0.3)
        t0=time.time()
        while time.time()-t0<15 and not AS()['playing']: time.sleep(0.2)
        time.sleep(1.5); print('bgm after first click',AS(),'http',okres.get('bgm'))
        if not AS()['playing']: fails.append('bgm not started')
        pg.evaluate("window.__MIX__=[];setInterval(()=>{const a=window.__AUDIO__;window.__MIX__.push([a.voiceBusy()?1:0,a.bgmState().level]);if(window.__MIX__.length>4000)window.__MIX__.splice(0,2000)},40)")

    load('?mode=modular&unit=bastion&atk=railgun&def=hit&foe=obsidian')
    print('heading',pg.inner_text('h1') if pg.query_selector('h1') else '')
    tab=pg.evaluate("window.__BATTLE_DIRECTOR__.timing()")
    json.dump(tab,open(WORK+'/timing_v2.json','w'),ensure_ascii=False,indent=1)
    print('rows',len(tab))
    for r in tab: print('%-26s %5.2f %6.2f %6.2f | %-18s %5.2f | %-19s %6.2f %6.2f %s'%(r['combo'],r['cut'],r['impact'],r['total'],r['atkVoice'],r['atkEnd'],r['defVoice'],r['defStart'],r['defEnd'],r['ok']))
    if not all(r['ok'] for r in tab): fails.append('timing table')
    def parse(c):
        a,rest=c.split('+'); d,_,x=rest.partition('>')
        if x in ('obsidian','mob'): return a,d,None,x
        if not x and a not in ('rifle','rush','gravity','funnel'): return a,d,None,'mob'
        return a,d,(x or None),None
    NEW=('railgun','gravity','funnel')
    sel=[r for r in tab if parse(r['combo'])[0] in NEW or parse(r['combo'])[3]=='obsidian' or parse(r['combo'])[2]=='bastion']
    print('playing',len(sel),'combos with new units')
    for r in sel:
        c=r['combo']; a,d,tg,foe=parse(c)
        vclear(pg); pg.evaluate("window.__SFX_LOG__=[];window.__MIX__=[]")
        pg.evaluate("c=>window.__BATTLE_DIRECTOR__.setCombo(c[0],c[1],c[2]||undefined,c[3]||undefined)",[a,d,tg,foe])
        t0=time.time()
        while time.time()-t0<r['total']+4:
            v=V(pg)
            if len(v)>=2 and all(x['ended'] or x['stopped'] for x in v): break
            time.sleep(0.1)
        time.sleep(0.4); v=V(pg)
        ids=[x['id'] for x in v]
        gap=(v[1]['t']-v[0]['t'])/1000 if len(v)>=2 else -1
        overlap=(v[0]['dur'] or 0)-gap if len(v)>=2 else 0
        good= ids==[r['atkVoice'],r['defVoice']] and all(x['played'] and x['ended'] and not x['stopped'] for x in v) and abs(gap-(r['impact']-0.05))<0.15 and overlap<=0.02
        sf=pg.evaluate("(window.__SFX_LOG__||[]).map(s=>s.id)"); mix=pg.evaluate("window.__MIX__")
        busyLv=[m[1] for m in mix if m[0]]; idleLv=[m[1] for m in mix if not m[0]]
        if not sf or (busyLv and min(busyLv)>0.215) or (idleLv and max(idleLv)<0.34): fails.append('mix/sfx '+c)
        print('play %-26s'%c,ids,['E' if x['ended'] else ('S' if x['stopped'] else '?') for x in v],'defStart=%.2f'%(gap+0.05),'atkVoiceEndsBeforeDef' if overlap<=0.02 else 'OVERLAP %.2f'%overlap,'duck %.2f/%.2f'%(min(busyLv) if busyLv else -1, max(idleLv) if idleLv else -1),sf[:4],'OK' if good else 'FAIL')
        if not good: fails.append('combo '+c)
    def grab(a,d,tg,foe,t):
        pg.evaluate("c=>{const D=window.__BATTLE_DIRECTOR__;D.setCombo(c[0],c[1],c[2]||undefined,c[3]||undefined);D.pause();D.seek(c[4]);}",[a,d,tg,foe,t]); time.sleep(1.4)
        f=f'{TMP}/g{time.time():.3f}.jpg'; pg.query_selector('#battle-canvas').screenshot(path=f,type='jpeg',quality=92); return f
    T={r['combo']:r for r in tab}
    def imp(key): return [r for r in tab if r['combo']==key][0]['impact']
    shotsM={}
    shotsM['bcut']=grab('railgun','hit',None,'mob',0.62)
    shotsM['bfire']=grab('railgun','hit',None,'mob',1.7)
    shotsM['ocut']=grab('gravity','hit','danyue',None,0.62)
    shotsM['ograv']=grab('gravity','hit','danyue',None,2.5)
    shotsM['ofun']=grab('funnel','hit','azure',None,1.3)
    shotsM['ofun2']=grab('funnel','hit','azure',None,imp('funnel+hit>azure')+0.25)
    shotsM['ohit']=grab('railgun','hit',None,'obsidian',imp('railgun+hit>obsidian')+0.3)
    shotsM['bguard']=grab('gravity','guard','bastion',None,imp('gravity+guard>bastion')+0.15)
    pg.evaluate("window.__BATTLE_DIRECTOR__.play()"); time.sleep(0.2)
    # ---- battle
    load('?mode=battle'); time.sleep(1.5)
    def S(): return pg.evaluate("window.__BOARD__.state()")
    def tile(x,y):
        cx,cy=pg.evaluate("([x,y])=>window.__BOARD__.tileClient(x,y)",[x,y]); pg.mouse.move(cx,cy); time.sleep(0.15); pg.mouse.click(cx,cy); time.sleep(0.3)
    def board_shot():
        f=f'{TMP}/b{time.time():.3f}.jpg'; pg.query_selector('.canvas-wrap').screenshot(path=f,type='jpeg',quality=92); return f
    pg.wait_for_function("!window.__BOARD__.state().busy",timeout=10000); time.sleep(0.8)
    s=S(); print('units',[(u['id'],u['x'],u['y'],u['hp']) for u in s['units']])
    if len(s['units'])!=7: fails.append('unit count')
    shotsM['board']=board_shot()
    def U(id): return [u for u in S()['units'] if u['id']==id][0]
    def btn(sel): return pg.evaluate("s=>{const b=document.querySelector(s);return !!b && !b.disabled}",sel)
    def run_enemy_phase(log):
        t0=time.time(); n0=0
        while time.time()-t0<150:
            nv=len(V(pg)); s=S()
            if not s['cut']: n0=nv
            if s['phase'] in ('player','over') and not s['busy'] and time.time()-t0>1.5: break
            if s['cut'] and s['cut']['enemy']:
                c=s['cut']
                pg.wait_for_function("!window.__BOARD__.inCutin()",timeout=40000)
                vv=V(pg)[n0:]
                log.append((s['turn'],c['attacker'],c['atk'],c['target'],c['outcome'],[(x['id'],'E' if x['ended'] else ('S' if x['stopped'] else 'playing')) for x in vv]))
                if not (len(vv)>=2 and all(x['ended'] and not x['stopped'] for x in vv[:2])): fails.append('enemy cutin '+str(c['atk']))
                continue
            time.sleep(0.05)
    def try_move(uid, cands):
        u=U(uid); tile(u['x'],u['y']); time.sleep(0.3)
        for (x,y) in cands:
            if (x,y)==(u['x'],u['y']): tile(x,y); time.sleep(0.6); return True
            tile(x,y); time.sleep(0.9)
            st=S()
            if st['stage']=='command': return True
        return False
    def md(a,b): return abs(a[0]-b[0])+abs(a[1]-b[1])
    HP0={u['id']:u['hp'] for u in S()['units']}
    enemyLog=[]; did={'rail':False,'repair':False}
    # turn 1: azure beam e3 (cut-in), danyue quick wave e1, bastion advances & waits
    try_move('azure',[(5,3)]); pg.click('.board-ui [data-act=attack]'); time.sleep(0.3); pg.click('.board-ui [data-act=weapon][data-id=beam]'); time.sleep(0.3); tile(1,4); time.sleep(0.3)
    if btn('.board-ui [data-act=go]'): pg.click('.board-ui [data-act=quick]'); time.sleep(1.5)
    try_move('danyue',[(4,2)]); pg.click('.board-ui [data-act=attack]'); time.sleep(0.3); pg.click('.board-ui [data-act=weapon][data-id=wave]'); time.sleep(0.3); tile(1,2); time.sleep(0.3)
    if btn('.board-ui [data-act=go]'): pg.click('.board-ui [data-act=quick]'); time.sleep(1.5)
    pg.wait_for_function("!window.__BOARD__.state().busy",timeout=20000)
    for turn in range(6):
        s=S(); print('turn',s['turn'],s['phase'],[(u['id'],u['x'],u['y'],u['hp'],u['dead']) for u in s['units']])
        if s['phase']=='over': break
        if s['phase']!='player': run_enemy_phase(enemyLog); continue
        if s['phase']=='player':
            b=U('bastion')
            if not b['dead'] and not b['acted']:
                allies=[u for u in s['units'] if u['id'] in ('danyue','azure') and not u['dead'] and u['hp']<{'danyue':8500,'azure':0}.get(u['id'],0)+999999]
                MAXHP={'danyue':8500}
                # injured allies (hp below start)
                start={u['id']:u['hp'] for u in []}
                injured=[u for u in s['units'] if u['id'] in ('danyue','azure') and not u['dead'] and u['hp']<HP0[u['id']]]
                foes=[u for u in s['units'] if u['id'] in ('boss','e1','e2','e3') and not u['dead']]
                occ={(u['x'],u['y']) for u in s['units'] if not u['dead'] and u['id']!='bastion'}
                reach=[(x,y) for x in range(10) for y in range(6) if md((x,y),(b['x'],b['y']))<=3 and (x,y) not in occ]
                mode=None
                if not did['repair'] and injured:
                    c=[p for p in reach if any(1<=md(p,(a['x'],a['y']))<=3 for a in injured)]
                    if c: mode='repair'; c.sort(key=lambda p: -p[0])
                if mode is None and not did['rail']:
                    c=[p for p in reach if any(2<=md(p,(e['x'],e['y']))<=4 for e in foes)]
                    if c: mode='rail'; c.sort(key=lambda p: (min(md(p,(e['x'],e['y'])) for e in foes)!=4, -p[0]))
                if mode is None:
                    c=sorted(reach,key=lambda p:p[0])[:1]; mode='advance'
                print('bastion plan',mode,c[:4])
                ok=try_move('bastion',c[:6])
                if mode=='repair' and ok and btn('.board-ui [data-act=attack]'):
                    pg.click('.board-ui [data-act=attack]'); time.sleep(0.3)
                    if btn('.board-ui [data-act=weapon][data-id=repair]'):
                        pg.click('.board-ui [data-act=weapon][data-id=repair]'); time.sleep(0.6)
                        shotsM['repairsel']=board_shot()
                        tg=[u for u in injured if any(True for _ in [0])][0]
                        cands=[a for a in injured if 1<=md((U('bastion')['x'],U('bastion')['y']),(a['x'],a['y']))<=3]
                        tg=cands[0]; hp0=U(tg['id'])['hp']; vclear(pg); pg.evaluate("window.__SFX_LOG__=[]")
                        tile(tg['x'],tg['y']); time.sleep(0.35); shotsM['repair']=board_shot(); time.sleep(2.4)
                        hp1=U(tg['id'])['hp']; vv=V(pg)
                        print('REPAIR',tg['id'],hp0,'->',hp1,'voices',[(x['id'],x['ended'],x['stopped']) for x in vv],'sfx',pg.evaluate("(window.__SFX_LOG__||[]).map(s=>s.id)"),'bastion acted',U('bastion')['acted'],'log',S()['log'])
                        did['repair']= hp1>hp0
                        if not (hp1>hp0 and hp1-hp0==min(3000,HP0[tg['id']]-hp0) and any(x['id']=='bastion_repair' and x['ended'] for x in vv) and U('bastion')['acted']): fails.append('repair')
                elif mode=='rail' and ok and btn('.board-ui [data-act=attack]'):
                    pg.click('.board-ui [data-act=attack]'); time.sleep(0.3)
                    if btn('.board-ui [data-act=weapon][data-id=railgun]'):
                        pg.click('.board-ui [data-act=weapon][data-id=railgun]'); time.sleep(0.3)
                        bp=(U('bastion')['x'],U('bastion')['y'])
                        tgs=[e for e in foes if 2<=md(bp,(e['x'],e['y']))<=4]
                        tgs.sort(key=lambda e: e['id']!='boss')
                        t=tgs[0]; hp0=t['hp']; tile(t['x'],t['y']); time.sleep(0.4)
                        if btn('.board-ui [data-act=react][data-r=hit]'): pg.click('.board-ui [data-act=react][data-r=hit]'); time.sleep(0.2)
                        vclear(pg); pg.evaluate("window.__SFX_LOG__=[]"); pg.click('.board-ui [data-act=go]'); time.sleep(0.4)
                        cs=S()['cut']; print('railgun cutin',cs)
                        pg.wait_for_function("!window.__BOARD__.inCutin()",timeout=40000); time.sleep(0.6)
                        vv=V(pg); hp1=U(t['id'])['hp']
                        print('RAILGUN on',t['id'],hp0,'->',hp1,'voices',[(x['id'],x['ended'],x['stopped']) for x in vv],'sfx',pg.evaluate("(window.__SFX_LOG__||[]).map(s=>s.id)")[:6])
                        did['rail']=True
                        if not (cs and cs['atk']=='railgun' and vv and vv[0]['id']=='bastion_railgun' and all(x['ended'] and not x['stopped'] for x in vv[:2])): fails.append('board railgun')
                if not U('bastion')['acted'] and S()['stage']=='command': pg.click('.board-ui [data-act=wait]'); time.sleep(0.4)
                elif S()['stage'] is not None: pg.evaluate("1")
            t1=time.time()
            while time.time()-t1<20 and S()['busy'] and S()['phase']=='player': time.sleep(0.1)
            if did['rail'] and did['repair'] and any(l[1]=='boss' for l in enemyLog): break
            if S()['phase']=='player': pg.click('.board-ui [data-act=end]'); time.sleep(0.8)
            run_enemy_phase(enemyLog)
    for l in enemyLog: print('enemy cutin',l)
    bossCuts=[l for l in enemyLog if l[1]=='boss']
    if not bossCuts: fails.append('no boss cutin on board')
    if not did['rail']: fails.append('railgun not done on board')
    if not did['repair']: fails.append('repair not done on board')
    pg.context.browser.close()
finally:
  try: os.killpg(srv.pid,signal.SIGTERM)
  except Exception as e: print('kill',e)
  time.sleep(1)
font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc',26)
def pair(f1,f2):
    a=Image.open(f1).convert('RGB'); b2=Image.open(f2).convert('RGB'); w=a.width//2
    a=a.resize((w,int(a.height*w/a.width))); b2=b2.resize((w,int(b2.height*w/b2.width)))
    im=Image.new('RGB',(w*2+6,max(a.height,b2.height)),(8,10,18)); im.paste(a,(0,0)); im.paste(b2,(w+6,0)); return im
P=[]
if 'board' in shotsM: P.append((Image.open(shotsM['board']).convert('RGB'),'① 3 vs 4 盤面：鐵壁・金剛 加入／頭目 黑曜（紫光環＋BOSS）'))
P.append((pair(shotsM['bcut'],shotsM['bfire']),'② 巴隆 斜切 Cut-in ＋ 雙聯磁軌轟擊（琥珀雙曳光）'))
if 'repair' in shotsM: P.append((pair(shotsM.get('repairsel',shotsM['repair']),shotsM['repair']),'③ 修補奈米光束：綠色範圍 → 翡翠光束＋同心環＋ +HP'))
P.append((pair(shotsM['ograv'],shotsM['ofun']),'④ 頭目黑曜 重力砲（紫光束）／浮游感應砲齊射'))
P.append((pair(shotsM['ohit'],shotsM['bguard']),'⑤ 黑曜被擊中 ／ 金剛 GUARD 琥珀堡壘護盾'))
w=1280; hs=[int(im.height*w/im.width) for im,_ in P]
sh=Image.new('RGB',(w,sum(hs)+48*len(P)),(8,10,18)); dr=ImageDraw.Draw(sh); y=0
for (im,l),h in zip(P,hs):
    dr.text((12,y+8),l,fill=(255,230,120),font=font); sh.paste(im.resize((w,h),Image.LANCZOS),(0,y+48)); y+=h+48
sh.save(OUT+'/v2_new_units_verify.jpg',quality=88); print('sheet panels',len(P))
json.dump({k:v for k,v in shotsM.items()},open(TMP+'/shots.json','w'))
print('VOICE HTTP',{k:v for k,v in okres.items() if k.startswith(('bastion','obsidian'))})
print('BAD all',bad); print('ERRORS',errs); print('FAILS',fails)
