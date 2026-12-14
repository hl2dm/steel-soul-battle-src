# --- paths (override with env vars; defaults assume sibling folders next to this repo) ---
import os as _os
REPO = _os.environ.get('STEEL_REPO', _os.path.abspath(_os.path.join(_os.path.dirname(__file__), '..', '..')))
PUBLISH = _os.environ.get('STEEL_PUBLISH', _os.path.abspath(_os.path.join(REPO, '..', 'steel-soul-grok-play')))
WORK = _os.environ.get('STEEL_WORK', _os.path.abspath(_os.path.join(REPO, '..', 'steel_grok_gen')))
CHROME = _os.environ.get('CHROME', '/usr/bin/google-chrome')
# ---
import subprocess, time, os, signal, json, sys
from playwright.sync_api import sync_playwright
PART=sys.argv[1]
PORT={'mod':5175,'battle':5176}[PART]
srv=subprocess.Popen(['npx','vite','preview','--outDir',PUBLISH,'--base','/steel-soul-grok-play/','--host','127.0.0.1','--port',str(PORT),'--strictPort'],cwd=REPO,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,start_new_session=True)
time.sleep(5)
BASE='http://127.0.0.1:%d/steel-soul-grok-play/'%PORT
errs=[]; bad=[]; fails=[]; okres={}; shots={}; notes=[]
OUT=WORK+'/demo_verify'; TMP=OUT+'/v3_tmp'; os.makedirs(TMP,exist_ok=True)
def V(pg): return pg.evaluate("(window.__VOICE_LOG__||[]).map(v=>({id:v.id,t:v.t,played:v.played,why:v.why,ended:!!v.ended,stopped:!!v.stopped,dur:v.dur}))")
def vclear(pg): pg.evaluate("window.__VOICE_LOG__=[]")
def log(*a):
    print(*a, flush=True)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path=CHROME,headless=True,args=['--mute-audio','--autoplay-policy=no-user-gesture-required','--no-sandbox'])
    pg=b.new_page(viewport={'width':1400,'height':1150})
    pg.on('pageerror',lambda e: errs.append('pageerror '+str(e)))
    pg.on('console',lambda m: errs.append('console.'+m.type+' '+m.text) if m.type=='error' else None)
    def onresp(r):
        if r.status>=400: bad.append(str(r.status)+' '+r.url)
        if '/voice/' in r.url or '/grok_assets/' in r.url: okres[r.url.split('/')[-1]]=r.status
    pg.on('response',onresp)
    def AS(): return pg.evaluate("window.__AUDIO__.bgmState()")
    def load(q):
        pg.goto(BASE+q,wait_until='load')
        pg.wait_for_function("window.__BATTLE_DIRECTOR__ && !document.getElementById('dreamina-pill').textContent.includes('載入中')",timeout=120000)
        time.sleep(2.0)
        pg.mouse.click(5,5); time.sleep(0.3)
        t0=time.time()
        while time.time()-t0<15 and not AS()['playing']: time.sleep(0.2)
        time.sleep(1.0)
        pg.evaluate("window.__MIX__=[];setInterval(()=>{const a=window.__AUDIO__;window.__MIX__.push([a.voiceBusy()?1:0,a.bgmState().level]);if(window.__MIX__.length>4000)window.__MIX__.splice(0,2000)},40)")
    def cshot(name, sel='#battle-canvas'):
        f=f'{TMP}/{PART}_{name}.jpg'; pg.query_selector(sel).screenshot(path=f,type='jpeg',quality=92); shots[name]=f; return f
    ENEMY=('rifle','rush','gravity','funnel','cannon','axe')
    def parse(c):
        a,rest=c.split('+'); d,_,x=rest.partition('>')
        if a in ENEMY: return a,d,x,None
        return a,d,None,(x or 'mob')
    if PART=='mod':
        load('?mode=modular&unit=shadow&atk=dualslash&def=hit&foe=inferno')
        log('heading',pg.inner_text('#page-title'))
        tab=pg.evaluate("window.__BATTLE_DIRECTOR__.timing()")
        json.dump(tab,open(WORK+'/timing_v3.json','w'),ensure_ascii=False,indent=1)
        log('rows',len(tab),'all ok',all(r['ok'] for r in tab))
        for r in tab:
            if not r['ok']: log('TIMING FAIL',r)
        if not all(r['ok'] for r in tab): fails.append('timing table')
        NEWA=('dualslash','shuriken','cannon','axe')
        sel=[r for r in tab if parse(r['combo'])[0] in NEWA or parse(r['combo'])[3]=='inferno' or parse(r['combo'])[2]=='shadow']
        log('playing',len(sel),'new combos')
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
            log('play %-24s'%c,ids,''.join('E' if x['ended'] else ('S' if x['stopped'] else '?') for x in v),'def@%.2f'%(gap+0.05),'ok' if overlap<=0.02 else 'OVERLAP %.2f'%overlap,'duck %.2f/%.2f'%(min(busyLv) if busyLv else -1, max(idleLv) if idleLv else -1),sf[:3],'OK' if good else 'FAIL')
            if not good: fails.append('combo '+c)
        T={r['combo']:r for r in tab}
        def grab(name,combo,t=None,rel=None):
            a,d,tg,foe=parse(combo); tt=t if t is not None else T[combo]['impact']+rel
            pg.evaluate("c=>{const D=window.__BATTLE_DIRECTOR__;D.setCombo(c[0],c[1],c[2]||undefined,c[3]||undefined);D.pause();D.seek(c[4]);}",[a,d,tg,foe,tt]); time.sleep(1.4)
            return cshot(name)
        grab('inf_cut','cannon+hit>danyue',t=0.62)
        grab('inf_cannon','cannon+hit>danyue',rel=0.12)
        grab('inf_axe','axe+hit>bastion',rel=0.06)
        grab('sh_cut','dualslash+hit>inferno',t=0.62)
        grab('sh_slash','dualslash+hit',rel=0.02)
        grab('sh_shuri','shuriken+hit>inferno',rel=0.1)
        grab('sh_guard','cannon+guard>shadow',rel=0.15)
        grab('sh_evade','rifle+evade>shadow',rel=0.35)
        grab('inf_hit','dualslash+hit>inferno',rel=0.3)
        grab('inf_guard','beam+guard>inferno',rel=0.12)
        pg.evaluate("window.__BATTLE_DIRECTOR__.play()"); time.sleep(0.2)
    else:
        load('?mode=battle&debug=1'); time.sleep(1.0)
        def S(): return pg.evaluate("window.__BOARD__.state()")
        def DBG(fn,*args): return pg.evaluate("a=>window.__BOARD__.debug[a[0]](...a.slice(1))",[fn,*args])
        def tile(x,y):
            cx,cy=pg.evaluate("([x,y])=>window.__BOARD__.tileClient(x,y)",[x,y]); pg.mouse.move(cx,cy); time.sleep(0.15); pg.mouse.click(cx,cy); time.sleep(0.3)
        def U(id): return [u for u in S()['units'] if u['id']==id][0]
        def btn(sel): return pg.evaluate("s=>{const b=document.querySelector(s);return !!b && !b.disabled}",sel)
        def idle(t=20):
            pg.wait_for_function("!window.__BOARD__.state().busy",timeout=t*1000); time.sleep(0.3)
        idle()
        s=S(); log('stage',s['stageId'],s['stageTitle'],len(s['units']))
        if not (s['stageId']==1 and len(s['units'])==7): fails.append('stage1 default')
        cshot('s1','.canvas-wrap')
        # --- stage 1 victory -> 前往第 2 關 (debug win), rank badge persisted
        DBG('win'); time.sleep(0.8)
        rt=pg.inner_text('.board-ui .tb-result'); log('S1 result',rt.replace('\n',' | '))
        if '前往第 2 關' not in rt or '評價' not in rt: fails.append('stage1 result next/rank')
        cshot('s1win','.canvas-wrap')
        pg.click('.board-ui [data-act=next]'); time.sleep(0.5); idle()
        s=S(); stb=pg.inner_text('.board-ui .tb-stages'); log('after next',s['stageId'],'stagebar',stb.replace('\n',' '),'ranks',s['ranks'])
        if s['stageId']!=2 or 'S' not in stb: fails.append('next stage / rank badge')
        # switch back and forth via stage buttons
        pg.click('.board-ui [data-act=stage][data-stage="1"]'); time.sleep(0.4); idle()
        a1=S()['stageId']; pg.click('.board-ui [data-act=stage][data-stage="2"]'); time.sleep(0.4); idle()
        s=S(); log('stage buttons',a1,'->',s['stageId'])
        if not (a1==1 and s['stageId']==2): fails.append('stage buttons')
        ids=sorted((u['id'],u['name'],u['hp'],u['x'],u['y']) for u in s['units']); log('S2 units',ids); log('S2 terrain',s['terrain'],'limit',s['turnLimit'])
        need={'shadow','azure','danyue','bastion','boss','art'}
        if not need<=set(u['id'] for u in s['units']) or U('boss')['hp']!=15000 or U('art')['hp']!=5200 or s['turnLimit']!=8: fails.append('stage2 contents')
        time.sleep(0.6); cshot('s2','.canvas-wrap')
        # --- spirit 加速 on shadow before moving
        tile(8,0); time.sleep(0.4)
        mh=pg.inner_text('.board-ui .tb-menu'); log('move menu',mh.replace('\n',' '))
        n0=len(S()['units'] and [1])
        r0=pg.evaluate("window.__BOARD__.state().stage")
        pg.click('.board-ui [data-act=spirit][data-sp=accel]'); time.sleep(0.5)
        sh=U('shadow'); log('after 加速 sp',sh['sp'],'accel',sh['accel'],'log',S()['log'])
        if not (sh['sp']==25 and sh['accel']): fails.append('spirit accel')
        cshot('spirit_move','.canvas-wrap')
        pg.keyboard.press('Escape'); time.sleep(0.2)
        if S()['stage']: 
            tile(8,0); time.sleep(0.3)
        # --- dual slash + hit-and-run
        DBG('place','shadow',4,2); time.sleep(0.2)
        tile(4,2); time.sleep(0.4); tile(4,2); time.sleep(0.8)
        log('stage after stay',S()['stage'])
        pg.click('.board-ui [data-act=attack]'); time.sleep(0.3); pg.click('.board-ui [data-act=weapon][data-id=dualslash]'); time.sleep(0.3); tile(3,1); time.sleep(0.4)
        pv=pg.inner_text('.board-ui .tb-preview'); log('preview',pv.replace('\n',' | ')[:400])
        if '會心率' not in pv or '殘影脫離' not in pv: fails.append('shadow preview passive')
        pg.click('.board-ui [data-act=react][data-r=hit]'); time.sleep(0.2)
        vclear(pg); pg.click('.board-ui [data-act=go]'); time.sleep(0.62); cshot('b_shcut')
        time.sleep(3.6-0.62+0.05); cshot('b_shslash')
        pg.wait_for_function("!window.__BOARD__.inCutin()",timeout=40000); time.sleep(0.8)
        vv=V(pg); s=S(); log('dualslash voices',[(x['id'],x['ended'],x['stopped']) for x in vv],'stage',s['stage'],'e2',U('e2')['hp'],'log',s['log'])
        if not (vv and vv[0]['id']=='shadow_slash' and all(x['ended'] and not x['stopped'] for x in vv[:2])): fails.append('dualslash voices')
        if s['stage']!='retreat': fails.append('no retreat stage')
        time.sleep(0.3); cshot('b_retreat','.canvas-wrap')
        tile(6,2); time.sleep(1.2); idle()
        sh=U('shadow'); log('after retreat',sh['x'],sh['y'],sh['acted'])
        if not ((sh['x'],sh['y'])==(6,2) and sh['acted']): fails.append('retreat move')
        # --- azure: 必中 (SP) + beam -> 破甲 + boss awakening & cross telegraph
        DBG('setHp','boss',7600); DBG('place','azure',4,3); time.sleep(0.2)
        tile(4,3); time.sleep(0.4); tile(4,3); time.sleep(0.8)
        pg.click('.board-ui [data-act=spirit][data-sp=sureHit]'); time.sleep(0.4)
        az=U('azure'); log('azure sp',az['sp'],az['sureHit'])
        if not (az['sp']==25 and az['sureHit']): fails.append('spirit sureHit')
        pg.click('.board-ui [data-act=attack]'); time.sleep(0.3); pg.click('.board-ui [data-act=weapon][data-id=beam]'); time.sleep(0.3); tile(1,2); time.sleep(0.4)
        pv=pg.inner_text('.board-ui .tb-preview'); log('beam preview',pv.replace('\n',' | ')[:300])
        if '命中 100%' not in pv: fails.append('sureHit preview')
        vclear(pg); pg.click('.board-ui [data-act=quick]'); time.sleep(0.8)
        s=S(); log('after beam boss',U('boss')['hp'],'enraged',s['enraged'],'pending',s['pending'],'banner',s['banner'],'armorBroken',U('boss')['armorBroken'])
        cshot('b_awaken','.canvas-wrap')
        if not (s['enraged'] and s['pending'] and U('boss')['armorBroken'] and U('boss')['mov']==4): fails.append('phase2 awaken')
        idle(); time.sleep(2.5)
        vv=V(pg); log('awaken voice',[(x['id'],x['ended']) for x in vv])
        if not any(x['id']=='inferno_awaken' for x in vv): fails.append('awaken voice')
        # spirit menu + cross on board (danyue 必中)
        tile(8,3); time.sleep(0.5)
        cshot('b_spirit_cross','.canvas-wrap')
        pg.click('.board-ui [data-act=spirit][data-sp=sureHit]'); time.sleep(0.4)
        log('danyue sp',U('danyue')['sp'])
        if U('danyue')['sp']!=25: fails.append('danyue spirit')
        pg.keyboard.press('Escape'); time.sleep(0.3)
        # --- enemy phases
        def run_enemy(tag):
            elog=[]; t0=time.time(); n0=0
            while time.time()-t0<180:
                nv=len(V(pg)); s=S()
                if not s['cut']: n0=nv
                if s['phase'] in ('player','over') and not s['busy'] and time.time()-t0>1.5: break
                if s['cut'] and s['cut']['enemy']:
                    c=s['cut']
                    if c['attacker']=='boss' and 'b_bosscut' not in shots:
                        time.sleep(0.45); cshot('b_bosscut')
                    pg.wait_for_function("!window.__BOARD__.inCutin()",timeout=40000)
                    vv=V(pg)[n0:]
                    elog.append((s['turn'],c['attacker'],c['atk'],c['target'],c['outcome'],[(x['id'],'E' if x['ended'] else ('S' if x['stopped'] else 'P')) for x in vv]))
                    if not (len(vv)>=2 and all(x['ended'] and not x['stopped'] for x in vv[:2])): fails.append('enemy cutin '+str(c['atk']))
                    continue
                if 'cross' in tag and '滅界砲' in s['log'] and 'b_crossfire' not in shots: cshot('b_crossfire','.canvas-wrap')
                time.sleep(0.05)
            for l in elog: log(tag,'cutin',l)
            return elog
        pg.click('.board-ui [data-act=end]'); time.sleep(0.5)
        e1=run_enemy('EP1-cross')
        s=S(); log('after EP1 turn',s['turn'],'pending',s['pending'],'log',s['log'],[(u['id'],u['hp'],u['dead']) for u in s['units']])
        if s['pending'] is not None: fails.append('cross not fired in EP1')
        if any(l[1]=='boss' for l in e1): fails.append('boss attacked while firing cross')
        if s['phase']=='player':
            pg.click('.board-ui [data-act=end]'); time.sleep(0.5)
            e2=run_enemy('EP2')
            s=S(); log('after EP2 turn',s['turn'],'pending',s['pending'],'log',s['log'],[(u['id'],u['hp'],u['dead']) for u in s['units']])
            if not any(l[1]=='boss' and l[2] in ('cannon','axe') for l in e2): notes.append('boss did not attack in EP2 (range)')
            if s['phase']=='player' and s['pending'] is None and not any(True for _ in []): fails.append('no re-telegraph after EP2')
            if s['phase']=='player' and '噴發' not in s['log']: notes.append('no eruption note (no vent message)')
            if s['phase']=='player': time.sleep(0.5); cshot('b_turn3','.canvas-wrap')
    b.close()
finally:
  try: os.killpg(srv.pid,signal.SIGTERM)
  except Exception as e: print('kill',e)
  time.sleep(1)
json.dump({'shots':shots,'errs':errs,'bad':bad,'fails':fails,'notes':notes,'okres':okres},open(f'{TMP}/{PART}_result.json','w'),ensure_ascii=False,indent=1)
log('HTTP new',{k:v for k,v in okres.items() if k.startswith(('shadow','inferno','atk_shadow','def_shadow','atk_inferno','def_inferno','sd_shadow','sd_inferno','portrait_shadow','portrait_inferno','bg_tactics_volcano'))})
log('BAD',bad); log('ERRORS',errs); log('NOTES',notes); log('FAILS',fails)
