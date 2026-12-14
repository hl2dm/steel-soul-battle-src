import { BattleAudio } from './audio/BattleAudio';
import { AllyKey, AtkKey, BattleDirector, DefKey, FoeKey, MOD_UNITS, SkillMode, UnitKey } from './director/BattleDirector';
import { TacticsBoard } from './tactics/TacticsBoard';

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('battle-canvas') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d')!;

  const shotIndicator = document.getElementById('shot-indicator') as HTMLElement;
  const slider = document.getElementById('timeline-slider') as HTMLInputElement;
  const timeReadout = document.getElementById('time-readout') as HTMLElement;
  const dreaminaPill = document.getElementById('dreamina-pill') as HTMLElement;

  const btnPlay = document.getElementById('btn-play') as HTMLButtonElement;
  const btnPause = document.getElementById('btn-pause') as HTMLButtonElement;
  const btnAudio = document.getElementById('btn-audio') as HTMLButtonElement;
  const btnReload = document.getElementById('btn-reload') as HTMLButtonElement;
  const shotBar = document.getElementById('shot-buttons') as HTMLElement;
  const ultShotHtml = shotBar.innerHTML;
  let shotButtons: HTMLButtonElement[] = [];

  const audio = new BattleAudio();
  (window as unknown as Record<string, unknown>).__AUDIO__ = audio;
  const director = new BattleDirector(audio);
  const boardRoot = document.getElementById('board-ui') as HTMLElement;
  const board = new TacticsBoard(director, boardRoot);
  const statusStrip = document.querySelector('.status-strip') as HTMLElement;

  const btnVersion = document.getElementById('btn-version') as HTMLButtonElement;
  const verBadge = document.getElementById('ver-badge') as HTMLElement;
  const verParam = new URLSearchParams(location.search).get('ver');
  director.version = verParam === 'seedance' ? 'seedance' : 'grok';
  const paintVersion = () => {
    const isGrok = director.version === 'grok';
    btnVersion.textContent = isGrok
      ? '🎬 目前：Grok Imagine 版（點擊切換 Seedance 原版）'
      : '🎬 目前：Seedance 原版（點擊切換 Grok Imagine 版）';
    btnVersion.classList.toggle('seedance', !isGrok);
    verBadge.textContent = isGrok ? 'Grok Imagine 版' : 'Seedance 原版';
    verBadge.classList.toggle('seedance', !isGrok);
    document.title = (isGrok ? '[Grok Imagine] ' : '[Seedance] ') + '鋼魂戰線 戰鬥演出對照';
  };
  const switchVersion = async (ver: 'grok' | 'seedance') => {
    await director.setVersion(ver);
    const u = new URL(location.href);
    u.searchParams.set('ver', ver);
    history.replaceState(null, '', u);
    paintVersion();
    dreaminaPill.textContent = '影片版本：' + (ver === 'grok' ? 'Grok Imagine' : 'Seedance 2.5 原版') + '（' + director.videoCount() + ' 段動畫已載入）';
  };
  paintVersion();


  // ---------------------------------------------------------------- mode switch (ult / modular N+M)
  const modeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('#mode-bar button[data-mode]'));
  const atkGroup = document.getElementById('atk-grp') as HTMLElement;
  const unitButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('#combo-groups button[data-unit]'));
  const defButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('#combo-groups button[data-def]'));
  const comboGroups = document.getElementById('combo-groups') as HTMLElement;
  const chainPill = document.getElementById('chain-pill') as HTMLElement;
  const heading = document.getElementById('page-title') as HTMLElement;
  const ATK_NAME: Record<AtkKey, string> = { slash: '① 疾風突進斬', wave: '② 月牙真空刃', beam: '① 高能狙擊光束', missile: '② 微型飛彈齊射', rifle: '① 赤紅粒子步槍', rush: '② 紅蓮電漿突刺', railgun: '① 雙聯磁軌轟擊', gravity: '① 暗物質重力砲', funnel: '② 浮游感應砲齊射', dualslash: '① 幻影雙刃斬', shuriken: '② 電磁手裏劍連射', cannon: '① 紅蓮熔岩砲', axe: '② 獄炎霸王斧' };
  const UNIT_ICON: Record<UnitKey, string> = { danyue: '⚔️', azure: '🎯', enemy: '🔴', bastion: '🟡', obsidian: '🟣', shadow: '🩵', inferno: '🔥' };
  const UNIT_KEYS: UnitKey[] = ['danyue', 'azure', 'bastion', 'shadow', 'enemy', 'obsidian', 'inferno'];
  const isEnemyUnit = (u: UnitKey) => u === 'enemy' || u === 'obsidian' || u === 'inferno';
  const asFoe = (v: string | null | undefined): FoeKey => (v === 'obsidian' ? 'obsidian' : v === 'inferno' ? 'inferno' : 'mob');
  const FOE_LABEL: Record<FoeKey, string> = { mob: '🔴 赫鴉・改', obsidian: '🟣 黑曜（頭目）', inferno: '🔥 紅蓮（第2關頭目）' };
  const foeGroup = document.getElementById('foe-grp') as HTMLElement;
  const foeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('#combo-groups button[data-foe]'));
  const asAlly = (v: string | null | undefined): AllyKey => (v === 'azure' ? 'azure' : v === 'bastion' ? 'bastion' : v === 'shadow' ? 'shadow' : 'danyue');
  const tgtGroup = document.getElementById('tgt-grp') as HTMLElement;
  const tgtButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('#combo-groups button[data-tgt]'));
  const DEF_NAME: Record<DefKey, string> = { hit: '受擊硬直', guard: '護盾格擋', evade: '噴射閃避' };
  const ULT_TITLE = '鋼魂戰線 — 斷嶽（右方我軍）VS 赫鴉・改（左方敵軍）「破城太刀・天裂」';
  const bindShotButtons = () => {
    shotButtons = Array.from(shotBar.querySelectorAll<HTMLButtonElement>('button[data-jump]'));
    shotButtons.forEach((b) => {
      b.addEventListener('click', () => {
        b.blur();
        audio.unlock();
        director.seek(parseFloat(b.dataset.jump ?? '0'));
        director.playing = true;
        if (audio.enabled) audio.startBgm();
      });
    });
  };
  const paintMode = () => {
    const inBattle = board.active;
    statusStrip.hidden = inBattle;
    shotBar.hidden = inBattle;
    btnPlay.hidden = inBattle;
    btnPause.hidden = inBattle;
    if (inBattle) {
      modeButtons.forEach((b) => b.classList.toggle('active', b.dataset.mode === 'battle'));
      comboGroups.hidden = true;
      chainPill.hidden = true;
      heading.textContent = '鋼魂戰線 — 棋盤實戰（機戰 α3 / 30 風）：第1關 衛星軌域迎擊戰／第2關 赤紅熔岩要塞決戰';
      btnVersion.disabled = true;
      btnVersion.textContent = '🎬 棋盤實戰的戰鬥演出使用 Grok Imagine 模組片';
      verBadge.textContent = 'Grok Imagine 版';
      verBadge.classList.remove('seedance');
      document.title = '[棋盤實戰] 鋼魂戰線';
      return;
    }
    const m = director.mode;
    modeButtons.forEach((b) => b.classList.toggle('active', b.dataset.mode === m));
    unitButtons.forEach((b) => b.classList.toggle('active', b.dataset.unit === director.unit));
    atkGroup.innerHTML =
      '<b>攻方固定片 ATK</b>' +
      MOD_UNITS[director.unit].atks
        .map((a) => '<button type="button" class="chip' + (a === director.atk ? ' active' : '') + '" data-atk="' + a + '">' + ATK_NAME[a] + '</button>')
        .join('');
    atkGroup.querySelectorAll<HTMLButtonElement>('button[data-atk]').forEach((b) => {
      b.addEventListener('click', () => {
        b.blur();
        switchCombo((b.dataset.atk as AtkKey) ?? 'slash', director.def);
      });
    });
    defButtons.forEach((b) => b.classList.toggle('active', b.dataset.def === director.def));
    const mob = isEnemyUnit(director.unit);
    tgtGroup.hidden = !mob;
    foeGroup.hidden = mob;
    tgtButtons.forEach((b) => b.classList.toggle('active', b.dataset.tgt === director.tgt));
    foeButtons.forEach((b) => b.classList.toggle('active', b.dataset.foe === director.foe));
    const DEF_TXT: Record<string, string> = mob ? { hit: '受擊硬直', guard: '能量護盾格擋', evade: '殘影閃避' } : { hit: '受擊硬直', guard: '護盾格擋', evade: '噴射閃避' };
    defButtons.forEach((b) => (b.textContent = DEF_TXT[b.dataset.def ?? 'hit']));
    comboGroups.hidden = m !== 'modular';
    // the ATK/DEF .mp4 developer label is gone: the screen should read like a real SRW game
    chainPill.hidden = true;
    chainPill.textContent = '';
    heading.textContent =
      m === 'ult'
        ? ULT_TITLE
        : mob
          ? '鋼魂戰線 — ' + (director.unit === 'obsidian' || director.unit === 'inferno' ? '敵軍頭目' : '敵軍小兵') + '出招（N+M）：' + UNIT_ICON[director.unit] + ' ' + MOD_UNITS[director.unit].name + '・' + ATK_NAME[director.atk] + ' ➜ ' + UNIT_ICON[director.tgt] + ' ' + MOD_UNITS[director.tgt].name + '（' + DEF_NAME[director.def] + '）'
          : '鋼魂戰線 — 小招（攻守解耦 N+M）：' + UNIT_ICON[director.unit] + ' ' + MOD_UNITS[director.unit].name + '・' + ATK_NAME[director.atk] + ' ➜ ' + FOE_LABEL[director.foe] + '（' + DEF_NAME[director.def] + '）';
    slider.max = String(director.duration);
    if (m === 'ult') {
      shotBar.innerHTML = ultShotHtml;
    } else {
      shotBar.innerHTML = director
        .getShots()
        .map((sh) => '<button data-jump="' + sh.start + '">' + sh.label + '</button>')
        .join('');
    }
    bindShotButtons();
    btnVersion.disabled = m !== 'ult';
    btnVersion.title = m === 'ult' ? '切換同一時間軸的兩版影片 (V)' : '小招只有 Grok Imagine 版（Seedance 原版沒有這些模組片）';
    if (m !== 'ult') {
      btnVersion.textContent = '🎬 小招為 Grok Imagine 版（切回大招可對照 Seedance）';
      verBadge.textContent = 'Grok Imagine 版';
      verBadge.classList.remove('seedance');
      document.title = '[Grok Imagine] 鋼魂戰線 小招（攻守解耦）';
    } else {
      paintVersion();
    }
    btnPlay.textContent = m === 'ult' ? '▶ 重頭播放完整戰鬥 (Space)' : '▶ 重頭播放這組攻守 (Space)';
  };
  const writeUrl = () => {
    const u = new URL(location.href);
    u.searchParams.delete('t');
    if (board.active) {
      u.searchParams.set('mode', 'battle');
      u.searchParams.delete('unit');
      u.searchParams.delete('atk');
      u.searchParams.delete('def');
    } else if (director.mode === 'ult') {
      u.searchParams.set('mode', 'ult');
      u.searchParams.delete('unit');
      u.searchParams.delete('atk');
      u.searchParams.delete('def');
    } else {
      u.searchParams.set('mode', 'modular');
      u.searchParams.set('unit', director.unit);
      u.searchParams.set('atk', director.atk);
      u.searchParams.set('def', director.def);
      if (isEnemyUnit(director.unit)) {
        u.searchParams.set('tgt', director.tgt);
        u.searchParams.delete('foe');
      } else {
        u.searchParams.delete('tgt');
        u.searchParams.set('foe', director.foe);
      }
    }
    history.replaceState(null, '', u);
  };
  const switchBattle = () => {
    director.stopAllVideos();
    director.stopVoice();
    director.playing = false;
    board.activate();
    writeUrl();
    paintMode();
  };
  const switchMode = (m: SkillMode) => {
    audio.unlock();
    board.deactivate();
    director.setMode(m);
    writeUrl();
    paintMode();
  };
  const switchCombo = (a: AtkKey, d: DefKey, tgt?: AllyKey, foe?: FoeKey) => {
    audio.unlock();
    board.deactivate();
    director.setCombo(a, d, tgt, foe);
    writeUrl();
    paintMode();
  };
  modeButtons.forEach((b) => {
    b.addEventListener('click', () => {
      b.blur();
      if (b.dataset.mode === 'battle') {
        audio.unlock();
        switchBattle();
      } else switchMode(b.dataset.mode === 'modular' ? 'modular' : 'ult');
    });
  });
  unitButtons.forEach((b) => {
    b.addEventListener('click', () => {
      b.blur();
      const unit: UnitKey = UNIT_KEYS.find((k) => k === b.dataset.unit) ?? 'danyue';
      if (unit !== director.unit) switchCombo(MOD_UNITS[unit].atks[0], director.def);
    });
  });
  tgtButtons.forEach((b) => {
    b.addEventListener('click', () => {
      b.blur();
      switchCombo(director.atk, director.def, asAlly(b.dataset.tgt));
    });
  });
  foeButtons.forEach((b) => {
    b.addEventListener('click', () => {
      b.blur();
      switchCombo(director.atk, director.def, undefined, asFoe(b.dataset.foe));
    });
  });
  defButtons.forEach((b) => {
    b.addEventListener('click', () => {
      b.blur();
      const d = b.dataset.def;
      switchCombo(director.atk, d === 'guard' ? 'guard' : d === 'evade' ? 'evade' : 'hit');
    });
  });

  const refreshDreaminaAssets = async (bustCache = false) => {
    const { imgCount, vidCount, sdCount, portraitCount } = await director.loadDreaminaAssets(bustCache);
    dreaminaPill.textContent = (director.version === 'grok' ? 'Grok Imagine' : 'Seedance') + ' 版 ｜ SD二頭身 ' + sdCount + ' 姿態 ＋ 頭像 ' + portraitCount + ' 表情 ＋ 動畫 ' + vidCount + ' 段（共 ' + (imgCount + sdCount + portraitCount + vidCount) + ' 項）';
  };

  await refreshDreaminaAssets(false);

  {
    const q = new URLSearchParams(location.search);
    const mp = q.get('mode');
    const ap = q.get('atk');
    const dp = q.get('def');
    // Old coupled links still work: ?mode=slash -> slash+hit, ?mode=wave -> wave+hit
    if (mp === 'battle') {
      switchBattle();
    } else if (mp === 'slash' || mp === 'wave') {
      director.setCombo(mp, 'hit');
      writeUrl();
    } else if (mp === 'modular') {
      const byAtk = UNIT_KEYS.find((k) => MOD_UNITS[k].atks.includes(ap as AtkKey));
      const up: UnitKey = UNIT_KEYS.find((k) => k === q.get('unit')) ?? byAtk ?? 'danyue';
      if (q.get('tgt')) director.tgt = asAlly(q.get('tgt'));
      director.foe = asFoe(q.get('foe'));
      const list = MOD_UNITS[up].atks;
      const a: AtkKey = list.includes(ap as AtkKey) ? (ap as AtkKey) : list[0];
      const d: DefKey = dp === 'guard' ? 'guard' : dp === 'evade' ? 'evade' : 'hit';
      director.setCombo(a, d);
    }
  }
  paintMode();

  // Debug: open with ?t=12.5 to start paused on a given second
  const startAt = new URLSearchParams(location.search).get('t');
  if (startAt !== null && !Number.isNaN(parseFloat(startAt))) {
    director.seek(parseFloat(startAt));
    director.playing = false;
  }

  const unlockOnce = () => {
    audio.unlock();
    if (audio.enabled && director.playing) {
      audio.startBgm();
    }
  };
  window.addEventListener('pointerdown', unlockOnce, { once: true });
  window.addEventListener('keydown', unlockOnce, { once: true });

  btnVersion.addEventListener('click', () => {
    btnVersion.blur();
    void switchVersion(director.version === 'grok' ? 'seedance' : 'grok');
  });

  btnPlay.addEventListener('click', () => {
    btnPlay.blur();
    audio.unlock();
    director.restart();
  });

  btnPause.addEventListener('click', () => {
    btnPause.blur();
    audio.unlock();
    director.playing = !director.playing;
    if (director.playing && director.currentTime >= director.duration - 0.05) {
      director.restart();
    }
  });

  const toCanvas = (e: MouseEvent): [number, number] => {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) * 1280) / r.width, ((e.clientY - r.top) * 720) / r.height];
  };
  canvas.addEventListener('mousemove', (e) => {
    if (board.active && !board.inCutin()) board.handleMove(...toCanvas(e));
  });
  canvas.addEventListener('contextmenu', (e) => {
    if (!board.active) return;
    e.preventDefault();
    board.cancel();
  });
  canvas.addEventListener('click', (e) => {
    audio.unlock();
    if (board.active) {
      if (!board.inCutin()) board.handleClick(...toCanvas(e));
      return;
    }
    if (!director.playing && director.currentTime >= director.duration - 0.05) {
      director.restart();
    } else {
      director.playing = !director.playing;
    }
  });

  btnAudio.addEventListener('click', () => {
    btnAudio.blur();
    audio.setEnabled(!audio.enabled);
    btnAudio.textContent = audio.enabled ? '🔊 音效開' : '🔇 靜音';
    board.refresh();
    btnAudio.classList.toggle('active', audio.enabled);
  });

  btnReload.addEventListener('click', async () => {
    btnReload.blur();
    await refreshDreaminaAssets(true);
  });

  slider.addEventListener('input', () => {
    director.seek(parseFloat(slider.value));
  });

  window.addEventListener('keydown', (e) => {
    if (board.active) {
      if (e.code === 'Escape') board.cancel();
      return;
    }
    if (e.code === 'KeyV') {
      if (director.mode === 'ult') void switchVersion(director.version === 'grok' ? 'seedance' : 'grok');
    } else if (e.code === 'Space') {
      e.preventDefault();
      audio.unlock();
      if (director.currentTime >= director.duration - 0.05) {
        director.restart();
      } else {
        director.playing = !director.playing;
      }
    } else if (e.code === 'ArrowRight') {
      director.seek(director.currentTime + 2.0);
    } else if (e.code === 'ArrowLeft') {
      director.seek(director.currentTime - 2.0);
    }
  });

  (window as unknown as Record<string, unknown>).__BATTLE_DIRECTOR__ = {
    getState: () => ({
      time: Number(director.currentTime.toFixed(2)),
      playing: director.playing,
      shot: director.getCurrentShot(),
      pill: dreaminaPill.textContent,
      version: director.version,
      videos: director.videoCount(),
      mode: director.mode,
      unit: director.unit,
      atk: director.atk,
      def: director.def,
      tgt: director.tgt,
      foe: director.foe,
      duration: director.duration,
      chain: director.chainFiles(),
    }),
    setMode: (m: SkillMode) => switchMode(m),
    battle: () => switchBattle(),
    timing: () => director.timingTable(),
    setCombo: (a: AtkKey, d: DefKey, tgt?: AllyKey, foe?: FoeKey) => switchCombo(a, d, tgt, foe),
    setVersion: (v: 'grok' | 'seedance') => switchVersion(v),
    seek: (t: number) => director.seek(t),
    pause: () => {
      director.playing = false;
    },
    play: () => {
      director.playing = true;
    },
  };

  (window as unknown as Record<string, unknown>).__BOARD__ = {
    state: () => board.state(),
    /** viewport (client) coordinates of a tile centre, for automated tests */
    tileClient: (x: number, y: number) => {
      const [cx, cy] = board.tileCenter(x, y);
      const r = canvas.getBoundingClientRect();
      return [r.left + (cx * r.width) / 1280, r.top + (cy * r.height) / 720];
    },
    inCutin: () => board.inCutin(),
    debug: board.debugApi(),
  };

  let lastTs = performance.now();
  function loop(ts: number): void {
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;

    // BGM mix: battle cut-ins 0.36, tactical map 0.30, ducked under pilot voices
    audio.battleMix = !board.active || board.inCutin();
    audio.tick(dt);

    if (board.active) {
      const k = canvas.clientWidth / 1280;
      boardRoot.style.transform = 'scale(' + k.toFixed(4) + ')';
      board.update(dt);
      if (board.inCutin()) {
        director.update(dt);
        director.render(ctx);
      } else {
        board.render(ctx);
      }
      requestAnimationFrame(loop);
      return;
    }

    director.update(dt);
    director.render(ctx);

    const shot = director.getCurrentShot();
    const shots = director.getShots();
    shotIndicator.textContent = `SHOT ${String(shot.index).padStart(2, '0')} / ${String(shots.length).padStart(2, '0')} ｜ 【${shot.actLabel}】${shot.label}`;
    slider.value = director.currentTime.toFixed(2);
    timeReadout.textContent = `${director.currentTime.toFixed(1)}s / ${director.duration}s`;

    shotButtons.forEach((b, idx) => {
      b.classList.toggle('current-shot', shots[idx]?.index === shot.index);
    });

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
}

bootstrap();
