import { AllyKey, AtkKey, BattleDirector, DefKey, FoeKey, modularDamage } from '../director/BattleDirector';
import { COLS, ROWS, STAGES, TERRAIN_INFO, Terrain, StageDef, StageId, Unit, Weapon, makeUnits, terrainGrid } from './StageDefs';
import { PASSIVES, PILOT_SPIRITS, SPIRITS, SpiritId, UnitState, allyAttackMods, allyHitChance, enemyAttackMods, enemyHitChance, freshState, guardChance, product } from './CombatRules';
import { BossState, freshBoss, pickCross, shouldAwaken } from './BossRules';
import { Rank, loadSave, recordClear } from './Campaign';

/**
 * 簡易機戰風棋盤實戰（SRW α3 / SRW 30 風格）
 * 2.5D 斜角宙域棋盤 + 我方/敵方回合 + 指令選單 + 武器列表 + 戰前預覽 + 接 N+M 攻守解耦戰鬥演出。
 */

type Reaction = 'random' | 'hit' | 'guard' | 'evade';
type Outcome = 'hit' | 'guard' | 'evade';

/** enemy weapon names used on the board log / cut-in */
const ENEMY_ATK_NAME: Partial<Record<AtkKey, string>> = { rifle: '赤紅粒子步槍', rush: '紅蓮電漿突刺', gravity: '暗物質重力砲', funnel: '浮游感應砲齊射', cannon: '紅蓮熔岩砲', axe: '獄炎霸王斧' };

interface Anim {
  dur: number;
  t: number;
  started?: boolean;
  start?: () => void;
  step?: (p: number) => void;
  end?: () => void;
}

interface Fx {
  kind: 'popup' | 'boom' | 'beam' | 'ring' | 'spark';
  /** ring / spark size and vertical offset (px) from the tile centre */
  size?: number;
  oy?: number;
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  text?: string;
  color?: string;
  age: number;
  life: number;
}

interface Sel {
  unit: Unit;
  stage: 'move' | 'moving' | 'command' | 'weapon' | 'target' | 'preview' | 'retreat';
  ox: number;
  oy: number;
  weapon?: Weapon;
  target?: Unit;
  reach: Map<string, { x: number; y: number; path: [number, number][] }>;
}

interface CutState {
  attacker: Unit;
  target: Unit;
  weapon: Weapon;
  outcome: Outcome;
  dmg: number;
  endTimer: number;
  /** enemy-phase cut-in (enemy mob attacking an ally); the result is applied by the queued map action */
  enemy?: boolean;
  /** 幻影雙刃斬 critical (x1.25) */
  crit?: boolean;
}

const TW = 136;
const TH = 62;
const OX = 640 - ((COLS - ROWS) / 2) * (TW / 2);
const OY = 166;
const COL_LABEL = 'ABCDEFGHIJ';

const asset = (p: string): string => './' + p;
const key = (x: number, y: number): string => x + ',' + y;
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const easeOut = (p: number): number => 1 - Math.pow(1 - clamp01(p), 3);
const hash = (n: number): number => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

export function tileToScreen(x: number, y: number): [number, number] {
  return [OX + (x - y) * (TW / 2), OY + (x + y) * (TH / 2)];
}

function screenToTile(sx: number, sy: number): [number, number] {
  const a = (sx - OX) / (TW / 2);
  const b = (sy - OY) / (TH / 2);
  return [Math.round((a + b) / 2), Math.round((b - a) / 2)];
}

export class TacticsBoard {
  public active = false;
  public onCutin: (on: boolean) => void = () => {};
  private director: BattleDirector;
  private root: HTMLElement;
  private imgs: Record<string, HTMLImageElement> = {};
  private units: Unit[] = [];
  private turn = 1;
  private phase: 'player' | 'enemy' | 'cutin' | 'over' = 'player';
  private banner: { text: string; sub: string; color: string; age: number } | null = null;
  private sel: Sel | null = null;
  private queue: Anim[] = [];
  private fx: Fx[] = [];
  private shake = 0;
  private flash = 0;
  private pendingVoice: { id: string; wait: number } | null = null;
  /** 🎬 enemy-phase battle cut-ins on / off (off = quick map-only combat) */
  private cutinsOn = true;
  private time = 0;
  private hover: [number, number] | null = null;
  private reaction: Reaction = 'random';
  private cut: CutState | null = null;
  private result: 'win' | 'lose' | null = null;
  private lastLog = '';
  private el: Record<string, HTMLElement> = {};
  private stageId: StageId = 1;
  private stage: StageDef = STAGES[1];
  private grid: Terrain[][] = terrainGrid(STAGES[1]);
  private ustate = new Map<string, UnitState>();
  private boss: BossState = freshBoss();
  private clear: { rank: Rank; best: boolean } | null = null;
  private lossReason = '';
  private debug = false;

  constructor(director: BattleDirector, root: HTMLElement) {
    this.director = director;
    this.root = root;
    const srcs: Record<string, string> = {
      bg_colony: 'grok_assets/bg_tactics_colony.jpg',
      bg_volcano: 'grok_assets/bg_tactics_volcano.jpg',
      shadow: 'grok_assets/sd_shadow_idle.png',
      inferno: 'grok_assets/sd_inferno_idle.png',
      p_shadow: 'grok_assets/portrait_shadow_pilot.png',
      p_inferno: 'grok_assets/portrait_inferno_pilot.png',
      hero: 'dreamina_assets/sd_hero_idle.png',
      enemy: 'dreamina_assets/sd_enemy.png',
      azure: 'grok_assets/sd_azure_idle.png',
      bastion: 'grok_assets/sd_bastion_idle.png',
      obsidian: 'grok_assets/sd_obsidian_idle.png',
      p_bastion: 'grok_assets/portrait_bastion_pilot.png',
      p_obsidian: 'grok_assets/portrait_obsidian_pilot.png',
      p_danyue: 'dreamina_assets/portrait_pilot_grit.png',
      p_azure: 'grok_assets/portrait_azure_pilot.png',
      p_enemy: 'dreamina_assets/portrait_enemy_damaged.png',
    };
    for (const [k, src] of Object.entries(srcs)) {
      const img = new Image();
      img.src = asset(src);
      this.imgs[k] = img;
    }
    try {
      this.debug = new URLSearchParams(location.search).get('debug') === '1';
    } catch {
      this.debug = false;
    }
    this.buildDom();
    this.reset();
  }

  // ------------------------------------------------------------------ public API
  public activate(): void {
    this.active = true;
    this.root.hidden = false;
    this.refreshDom();
  }

  public deactivate(): void {
    if (this.phase === 'cutin') {
      this.director.stopVoice();
      this.finishCutin(true);
    }
    this.pendingVoice = null;
    this.active = false;
    this.root.hidden = true;
  }

  public inCutin(): boolean {
    return this.phase === 'cutin';
  }

  public reset(stageId?: StageId): void {
    if (stageId) this.stageId = stageId;
    this.stage = STAGES[this.stageId];
    this.grid = terrainGrid(this.stage);
    this.units = makeUnits(this.stage);
    this.ustate = new Map(this.units.map((u) => [u.id, freshState()]));
    this.boss = freshBoss();
    this.clear = null;
    this.lossReason = '';
    this.turn = 1;
    this.phase = 'player';
    this.sel = null;
    this.queue = [];
    this.fx = [];
    this.result = null;
    this.cut = null;
    this.reaction = 'random';
    this.lastLog = this.stage.title + '｜' + this.stage.objectiveText + '。點選我方機體（藍圈）移動並攻擊。';
    this.pendingVoice = null;
    this.director.stopVoice();
    this.showBanner('PLAYER PHASE', '#3aa8ff');
    this.refreshDom();
  }

  public state(): Record<string, unknown> {
    return {
      turn: this.turn,
      phase: this.phase,
      stage: this.sel ? this.sel.stage : null,
      selected: this.sel ? this.sel.unit.id : null,
      weapon: this.sel && this.sel.weapon ? this.sel.weapon.id : null,
      busy: this.queue.length > 0 || !!this.banner,
      cut: this.cut ? { enemy: !!this.cut.enemy, atk: this.cut.weapon.id, attacker: this.cut.attacker.id, target: this.cut.target.id, outcome: this.cut.outcome, dmg: this.cut.dmg } : null,
      result: this.result,
      log: this.lastLog,
      stageId: this.stageId,
      stageTitle: this.stage.title,
      turnLimit: this.stage.turnLimit ?? null,
      enraged: this.boss.enraged,
      pending: this.boss.pending ? { center: this.boss.pending.center, tiles: this.boss.pending.tiles } : null,
      clear: this.clear,
      lossReason: this.lossReason,
      banner: this.banner ? this.banner.text : null,
      terrain: this.stage.terrain,
      ranks: loadSave().records,
      units: this.units
        .filter((u) => !u.gone)
        .map((u) => {
          const st = this.st(u);
          return {
            id: u.id, name: u.name, team: u.team, x: u.x, y: u.y, hp: u.hp, maxHp: u.maxHp, en: u.en, mov: u.mov, acted: u.acted, dead: u.dead, boss: !!u.boss,
            sp: st.sp, used: st.used, sureHit: st.sureHit, focus: st.focus, ironWall: st.ironWall, accel: st.accel, armorBroken: st.armorBrokenTurn === this.turn,
            terrain: this.terrainAt(u.x, u.y),
          };
        }),
    };
  }

  /** Test hooks, only with ?debug=1 (set HP / SP, move units, jump turns). */
  public debugApi(): Record<string, (...a: never[]) => unknown> | null {
    if (!this.debug) return null;
    const find = (id: string) => this.units.find((u) => u.id === id);
    return {
      setHp: ((id: string, hp: number) => {
        const u = find(id);
        if (u) u.hp = hp;
        this.refreshDom();
      }) as (...a: never[]) => unknown,
      place: ((id: string, x: number, y: number) => {
        const u = find(id);
        if (u) {
          u.x = u.px = x;
          u.y = u.py = y;
        }
      }) as (...a: never[]) => unknown,
      setTurn: ((n: number) => {
        this.turn = n;
      }) as (...a: never[]) => unknown,
      win: (() => {
        this.queue = [];
        this.finish('win');
      }) as (...a: never[]) => unknown,
      setActed: ((id: string, v: boolean) => {
        const u = find(id);
        if (u) u.acted = v;
      }) as (...a: never[]) => unknown,
    };
  }

  /** Canvas-space (1280x720) centre of a tile, for tests / tooling. */
  public tileCenter(x: number, y: number): [number, number] {
    return tileToScreen(x, y);
  }

  public update(dt: number): void {
    this.time += dt;
    if (this.banner) {
      this.banner.age += dt;
      if (this.banner.age > 1.35) this.banner = null;
    }
    const head = this.queue[0];
    if (head && !this.banner && this.phase !== 'cutin') {
      if (!head.started) {
        head.started = true;
        head.start?.();
      }
      head.t += dt;
      head.step?.(clamp01(head.t / head.dur));
      if (head.t >= head.dur) {
        this.queue.shift();
        head.end?.();
        this.refreshDom();
      }
    }
    for (const f of this.fx) f.age += dt;
    this.fx = this.fx.filter((f) => f.age < f.life);
    this.shake = Math.max(0, this.shake - dt * 30);
    this.flash = Math.max(0, this.flash - dt * 2.4);
    if (this.pendingVoice && this.phase !== 'cutin') {
      this.pendingVoice.wait -= dt;
      if (this.pendingVoice.wait <= 0 && (!this.director.voiceBusy() || this.pendingVoice.wait < -2)) {
        this.director.voice(this.pendingVoice.id);
        this.pendingVoice = null;
      }
    }
    if (this.phase === 'cutin' && this.cut) {
      if (this.director.isFinished()) {
        this.cut.endTimer += dt;
        if (this.cut.endTimer > 0.15) this.finishCutin(false);
      }
    }
  }

  public refresh(): void {
    this.refreshDom();
  }

  private lastTick = 0;

  public handleMove(cx: number, cy: number): void {
    const [x, y] = screenToTile(cx, cy);
    const prev = this.hover;
    this.hover = this.inBoard(x, y) ? [x, y] : null;
    // very soft cursor tick when the hover moves to a new tile (throttled)
    if (this.hover && this.phase === 'player' && (!prev || prev[0] !== x || prev[1] !== y)) {
      const now = performance.now();
      if (now - this.lastTick > 70) {
        this.lastTick = now;
        this.director.sfx('ui_tick');
      }
    }
  }

  public handleClick(cx: number, cy: number): void {
    if (this.phase !== 'player' || this.queue.length > 0 || this.banner || this.result) return;
    const [x, y] = screenToTile(cx, cy);
    if (!this.inBoard(x, y)) {
      this.cancel();
      return;
    }
    const u = this.unitAt(x, y);
    const s = this.sel;
    if (!s) {
      if (u && u.team === 'ally' && !u.acted) this.select(u);
      else if (u) this.lastLog = u.name + '　HP ' + u.hp + '/' + u.maxHp + (u.team === 'enemy' ? '　射程 ' + u.eMin + '-' + u.eMax : '');
      this.refreshDom();
      return;
    }
    if (s.stage === 'retreat') {
      const r = s.reach.get(key(x, y));
      if (r) this.retreatTo(s, r.path);
      return;
    }
    if (s.stage === 'move') {
      const r = s.reach.get(key(x, y));
      if (r) this.moveTo(s, r.path);
      else if (u && u.team === 'ally' && !u.acted && u !== s.unit) this.select(u);
      else this.cancel();
      return;
    }
    if (s.stage === 'target' && s.weapon && s.weapon.heal) {
      if (u && this.targetsFor(s.unit, s.weapon).includes(u)) this.applyRepair(s.unit, u, s.weapon);
      else {
        s.stage = 'weapon';
        this.refreshDom();
      }
      return;
    }
    if (s.stage === 'target' && s.weapon) {
      if (u && u.team === 'enemy' && !u.dead && this.inRange(s.unit, u, s.weapon)) {
        this.director.sfx('ui_select');
        s.target = u;
        s.stage = 'preview';
        this.refreshDom();
      } else {
        s.stage = 'weapon';
        this.refreshDom();
      }
    }
  }

  public cancel(): void {
    const s = this.sel;
    if (!s || this.phase !== 'player') return;
    if (s.stage === 'retreat' || s.stage === 'moving') return;
    this.director.sfx('ui_cancel');
    if (s.stage === 'move') this.sel = null;
    else if (s.stage === 'command') this.undoMove();
    else if (s.stage === 'weapon') s.stage = 'command';
    else if (s.stage === 'target') s.stage = 'weapon';
    else if (s.stage === 'preview') s.stage = 'target';
    this.refreshDom();
  }

  public endTurn(): void {
    if (this.phase !== 'player' || this.queue.length > 0 || this.result) return;
    if (this.sel && this.sel.stage === 'retreat') this.sel.unit.acted = true;
    else if (this.sel && this.sel.stage !== 'move') this.undoMove();
    this.sel = null;
    this.startEnemyPhase();
  }

  public skipCutin(): void {
    if (this.phase === 'cutin') {
      this.director.stopVoice();
      this.finishCutin(false);
    }
  }

  // ------------------------------------------------------------------ rules
  private inBoard(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < COLS && y < ROWS;
  }

  private terrainAt(x: number, y: number): Terrain {
    return (this.grid[x] && this.grid[x][y]) || 'plain';
  }

  private isRelay(x: number, y: number): boolean {
    return this.terrainAt(x, y) === 'relay';
  }

  /** per-unit combat state (SP, spirits, 破甲) */
  private st(u: Unit): UnitState {
    let v = this.ustate.get(u.id);
    if (!v) {
      v = freshState();
      this.ustate.set(u.id, v);
    }
    return v;
  }

  /** 金剛's 鐵壁陣線: an ally standing next to 鐵壁・金剛 takes 25% less damage */
  private bastionAdjacent(u: Unit): boolean {
    return u.team === 'ally' && u.id !== 'bastion' && this.units.some((b) => b.id === 'bastion' && b.team === 'ally' && !b.dead && this.dist(b, u) === 1);
  }

  private unitAt(x: number, y: number, except?: Unit): Unit | undefined {
    return this.units.find((u) => !u.dead && u !== except && u.x === x && u.y === y);
  }

  private dist(a: { x: number; y: number }, b: { x: number; y: number }): number {
    return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  }

  private inRange(a: Unit, b: Unit, w: Weapon): boolean {
    const d = this.dist(a, b);
    return d >= w.min && d <= w.max;
  }

  /** Dijkstra flood with terrain movement cost (lava = 2); budget defaults to MOV (+2 with 加速). */
  private reachable(u: Unit, budget?: number): Map<string, { x: number; y: number; path: [number, number][] }> {
    const mov = budget ?? u.mov + (this.st(u).accel ? 2 : 0);
    const out = new Map<string, { x: number; y: number; path: [number, number][] }>();
    const best = new Map<string, number>();
    const q: [number, number, number, [number, number][]][] = [[u.x, u.y, 0, [[u.x, u.y]]]];
    best.set(key(u.x, u.y), 0);
    while (q.length) {
      q.sort((a, b) => a[2] - b[2]);
      const [x, y, c, path] = q.shift()!;
      if (c > (best.get(key(x, y)) ?? 99)) continue;
      if (!this.unitAt(x, y, u) && !out.has(key(x, y))) out.set(key(x, y), { x, y, path });
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = x + dx;
        const ny = y + dy;
        if (!this.inBoard(nx, ny)) continue;
        const o = this.unitAt(nx, ny, u);
        if (o && o.team !== u.team) continue;
        const nc = c + TERRAIN_INFO[this.terrainAt(nx, ny)].cost;
        if (nc > mov || nc >= (best.get(key(nx, ny)) ?? 99)) continue;
        best.set(key(nx, ny), nc);
        q.push([nx, ny, nc, [...path, [nx, ny]]]);
      }
    }
    return out;
  }

  private select(u: Unit): void {
    this.director.sfx('ui_select');
    this.sel = { unit: u, stage: 'move', ox: u.x, oy: u.y, reach: this.reachable(u) };
    this.lastLog = u.name + '：選擇移動位置（藍格），點自己原地則不移動；可先用精神指令。';
    this.refreshDom();
  }

  private moveTo(s: Sel, path: [number, number][]): void {
    const u = s.unit;
    this.director.sfx(path.length > 1 ? 'ui_move' : 'ui_confirm');
    s.stage = 'moving';
    this.glide(u, path, () => {
      s.stage = 'command';
      this.lastLog = u.name + '：選擇指令。';
    });
    this.refreshDom();
  }

  private glide(u: Unit, path: [number, number][], done: () => void): void {
    const steps = Math.max(1, path.length - 1);
    const [tx, ty] = path[path.length - 1];
    this.queue.push({
      dur: path.length > 1 ? 0.13 * steps : 0.05,
      t: 0,
      start: () => {
        u.moving = path.length > 1;
      },
      step: (p) => {
        const f = p * steps;
        const i = Math.min(steps - 1, Math.floor(f));
        const k = f - i;
        const a = path[Math.min(i, path.length - 1)];
        const b = path[Math.min(i + 1, path.length - 1)];
        u.px = a[0] + (b[0] - a[0]) * k;
        u.py = a[1] + (b[1] - a[1]) * k;
      },
      end: () => {
        u.moving = false;
        u.x = tx;
        u.y = ty;
        u.px = tx;
        u.py = ty;
        done();
      },
    });
  }

  private undoMove(): void {
    const s = this.sel;
    if (!s) return;
    const u = s.unit;
    u.x = s.ox;
    u.y = s.oy;
    u.px = s.ox;
    u.py = s.oy;
    this.sel = { unit: u, stage: 'move', ox: u.x, oy: u.y, reach: this.reachable(u) };
  }

  private targetsFor(u: Unit, w: Weapon): Unit[] {
    if (w.heal) return this.units.filter((a) => a.team === 'ally' && a !== u && !a.dead && a.hp < a.maxHp && this.inRange(u, a, w));
    return this.units.filter((e) => e.team === 'enemy' && !e.dead && this.inRange(u, e, w));
  }

  /** 修補奈米光束: emerald nano-beam heals an ally in range, ends the support unit's action. */
  private applyRepair(a: Unit, t: Unit, w: Weapon): void {
    const heal = Math.min(t.maxHp - t.hp, w.heal ?? 0);
    a.en = Math.max(0, a.en - w.en);
    a.acted = true;
    t.hp += heal;
    this.sel = null;
    this.fx.push({ kind: 'beam', x: a.x, y: a.y, x2: t.x, y2: t.y, color: '60, 255, 150', age: 0, life: 0.9 });
    for (const [size, life] of [
      [60, 1.0],
      [105, 1.3],
      [150, 1.6],
    ])
      this.fx.push({ kind: 'ring', x: t.x, y: t.y, oy: -30, size, color: '70, 255, 160', age: 0, life });
    this.fx.push({ kind: 'spark', x: t.x, y: t.y, oy: -40, size: 90, color: '150, 255, 200', age: 0, life: 1.0 });
    this.popup(t, '+' + heal.toLocaleString('en-US') + ' HP', '#4dff9a', 2.0);
    this.director.voice('bastion_repair');
    this.director.sfx('ui_heal');
    this.lastLog = a.name + ' 的「' + w.name + '」為 ' + t.name + ' 修復 HP +' + heal.toLocaleString('en-US') + '（' + t.hp + '/' + t.maxHp + '）。';
    this.refreshDom();
    this.afterAction();
  }

  private weaponUsable(u: Unit, w: Weapon): boolean {
    return u.en >= w.en && this.targetsFor(u, w).length > 0;
  }

  private terrainFactor(t: Unit): { def: number; evade: number } {
    const ti = TERRAIN_INFO[this.terrainAt(t.x, t.y)];
    return { def: ti.def, evade: ti.evade };
  }

  private hitRate(a: Unit, w: Weapon, t: Unit): number {
    if (w.ult) return 100;
    return allyHitChance(w, this.terrainFactor(t).evade, this.st(a));
  }

  /** total damage multiplier of an ally attack (terrain x passives x 破甲 x critical) */
  private atkFactor(a: Unit, w: Weapon, t: Unit, crit = false): number {
    return this.terrainFactor(t).def * product(allyAttackMods(a, w, t, this.st(t), this.turn)) * (crit ? 1.25 : 1);
  }

  private damageFor(a: Unit, w: Weapon, t: Unit, o: Outcome, crit = false): number {
    const f = this.atkFactor(a, w, t, crit);
    if (w.ult) return o === 'evade' ? 0 : Math.round(w.dmg * f);
    if (o === 'evade') return 0;
    return modularDamage(w.atk!, o as DefKey, f).total;
  }

  private rollOutcome(a: Unit, w: Weapon, t: Unit): Outcome {
    if (w.ult) return 'hit';
    if (this.reaction !== 'random') return this.reaction === 'evade' && this.st(a).sureHit ? 'hit' : this.reaction;
    const r = Math.random() * 100;
    if (r >= this.hitRate(a, w, t)) return 'evade';
    return Math.random() < guardChance(t, this.st(t), this.turn) ? 'guard' : 'hit';
  }

  private startBattle(skip: boolean): void {
    const s = this.sel;
    if (!s || !s.weapon || !s.target) return;
    const a = s.unit;
    const t = s.target;
    const w = s.weapon;
    const outcome = this.rollOutcome(a, w, t);
    // 幻影雙刃斬 has a high critical rate (30%, x1.25)
    const crit = w.id === 'dualslash' && outcome === 'hit' && Math.random() < 0.3;
    const dmg = this.damageFor(a, w, t, outcome, crit);
    this.sel = null;
    if (skip) {
      this.applyResult(a, t, w, outcome, dmg, crit);
      return;
    }
    this.phase = 'cutin';
    this.cut = { attacker: a, target: t, weapon: w, outcome, dmg, endTimer: 0, crit };
    if (w.ult) {
      this.director.battleHud = null;
      this.director.setMode('ult');
    } else {
      this.director.battleHud = {
        enemyName: t.name,
        enemyHp: t.hp,
        enemyMaxHp: t.maxHp,
        allyName: a.name,
        allyHp: a.hp,
        allyMaxHp: a.maxHp,
        allyEn: a.en,
        allyMaxEn: a.maxEn,
        factor: this.atkFactor(a, w, t, crit),
      };
      const foe: FoeKey = t.foe ?? (t.boss ? 'obsidian' : 'mob');
      this.director.setCombo(w.atk!, outcome, undefined, foe);
    }
    this.director.playing = true;
    this.onCutin(true);
    this.refreshDom();
  }

  private startEnemyCutin(e: Unit, t: Unit, atk: AtkKey, o: Outcome, dmg: number, factor: number): void {
    this.phase = 'cutin';
    const w: Weapon = { id: atk, name: this.enemyAtkName(e, atk), min: e.eMin, max: e.eMax, en: 0, dmg: e.eDmg, hit: e.eHit ?? 65, atk };
    this.cut = { attacker: e, target: t, weapon: w, outcome: o, dmg, endTimer: 0, enemy: true };
    this.director.battleHud = {
      enemyName: e.name,
      enemyHp: e.hp,
      enemyMaxHp: e.maxHp,
      allyName: t.name,
      allyHp: t.hp,
      allyMaxHp: t.maxHp,
      allyEn: t.en,
      allyMaxEn: t.maxEn,
      factor,
    };
    const tk: AllyKey = t.id === 'azure' ? 'azure' : t.id === 'bastion' ? 'bastion' : t.id === 'shadow' ? 'shadow' : 'danyue';
    this.director.setCombo(atk, o as DefKey, tk);
    this.director.playing = true;
    this.onCutin(true);
    this.refreshDom();
  }

  private finishCutin(silent: boolean): void {
    const c = this.cut;
    this.director.stopAllVideos();
    this.director.playing = false;
    this.director.battleHud = null;
    this.cut = null;
    this.phase = c && c.enemy ? 'enemy' : 'player';
    this.onCutin(false);
    if (c && !silent && !c.enemy) this.applyResult(c.attacker, c.target, c.weapon, c.outcome, c.dmg, !!c.crit);
    this.refreshDom();
  }

  private enemyAtkName(e: Unit, atk: AtkKey): string {
    return e.eName && atk === 'rifle' ? e.eName : ENEMY_ATK_NAME[atk] ?? atk;
  }

  private applyResult(a: Unit, t: Unit, w: Weapon, o: Outcome, dmg: number, crit = false): void {
    a.en = Math.max(0, a.en - w.en);
    a.acted = true;
    if (o === 'evade') {
      this.popup(t, 'MISS', '#7ff0ff');
      this.lastLog = a.name + ' 的「' + w.name + '」被 ' + t.name + ' 閃避了！';
    } else {
      t.hp = Math.max(0, t.hp - dmg);
      this.popup(t, (crit ? 'CRITICAL -' : o === 'guard' ? 'GUARD -' : '-') + dmg.toLocaleString('en-US'), crit ? '#ffe14a' : o === 'guard' ? '#8ff6ff' : '#ff5a4a');
      this.shake = crit ? 12 : 8;
      this.lastLog = a.name + ' 的「' + w.name + '」' + (crit ? '會心一擊！' : o === 'guard' ? '被格擋，' : '命中！') + '對 ' + t.name + ' 造成 ' + dmg.toLocaleString('en-US') + ' 傷害。';
      this.impact(t, o === 'guard' ? '120, 230, 255' : '255, 150, 70', 80);
      if (t.hp > 0 && w.id === 'beam') {
        // 蒼穹零式 精密鎖定: the sniper beam breaks the target's armour for the rest of this turn
        this.st(t).armorBrokenTurn = this.turn;
        this.popup(t, '破甲！', '#ffc24a', 1.8, -44);
        this.lastLog += '　「破甲」：本回合受傷 +20%、格擋率 -20%。';
      }
      if (t.hp <= 0) {
        this.destroy(t);
        // victory line after a clean 350 ms gap, and only once any reaction line has finished
        if (a.id === 'azure' || a.id === 'danyue') this.pendingVoice = { id: a.id === 'azure' ? 'azure_victory' : 'v10', wait: 0.35 };
      } else if (t.boss && shouldAwaken(t, this.boss)) this.awaken(t);
    }
    // 疾風・影刃 殘影脫離 (hit-and-run): may move again up to 2 tiles after 幻影雙刃斬
    if (a.id === 'shadow' && w.id === 'dualslash' && !a.dead && !this.objectiveDone()) {
      a.acted = false;
      this.startRetreat(a);
      return;
    }
    this.afterAction();
  }

  private startRetreat(a: Unit): void {
    this.sel = { unit: a, stage: 'retreat', ox: a.x, oy: a.y, reach: this.reachable(a, 2) };
    this.lastLog += '　殘影脫離：點青色格再移動（最多 2 格），或按「待機」留在原地。';
    this.refreshDom();
  }

  private retreatTo(s: Sel, path: [number, number][]): void {
    const u = s.unit;
    this.director.sfx(path.length > 1 ? 'evade_whoosh' : 'ui_confirm');
    s.stage = 'moving';
    if (path.length > 1) this.fx.push({ kind: 'ring', x: u.x, y: u.y, oy: -30, size: 90, color: '60, 235, 255', age: 0, life: 0.6 });
    this.glide(u, path, () => {
      u.acted = true;
      this.sel = null;
      this.lastLog = u.name + ' 殘影脫離' + (path.length > 1 ? '，退到安全位置。' : '，原地待機。');
      this.afterAction();
    });
    this.refreshDom();
  }

  /** 獄炎解放 (phase 2): +20% damage, MOV 4, and the 紅蓮滅界砲 cross is telegraphed right away. */
  private awaken(b: Unit): void {
    this.boss.enraged = true;
    b.mov = 4;
    this.banner = { text: '獄炎解放', sub: '紅蓮將軍 覺醒　傷害 +20%／MOV 4', color: '#ff3a1a', age: 0 };
    this.pendingVoice = { id: 'inferno_awaken', wait: 0.5 };
    for (const [size, life] of [
      [120, 1.0],
      [200, 1.4],
      [280, 1.8],
    ])
      this.fx.push({ kind: 'ring', x: b.x, y: b.y, oy: -30, size, color: '255, 70, 20', age: 0, life });
    this.fx.push({ kind: 'spark', x: b.x, y: b.y, oy: -50, size: 160, color: '255, 160, 60', age: 0, life: 1.2 });
    this.flash = 0.5;
    this.boss.pending = pickCross(b, this.units.filter((u) => u.team === 'ally'), COLS, ROWS);
    this.lastLog += '　紅蓮將軍：「那就讓你們見識獄炎真正的力量！」紅蓮滅界砲鎖定紅色十字區域——敵方回合發射 3,600 傷害，移出範圍或搶先擊墜紅蓮！';
  }

  private objectiveDone(): boolean {
    const o = this.stage.objective;
    if (o.kind === 'defeatBoss') {
      const b = this.units.find((u) => u.id === o.bossId);
      return !b || b.dead;
    }
    return this.units.every((u) => u.team !== 'enemy' || u.dead);
  }

  // ------------------------------------------------------------------ spirit commands (精神指令)
  private spiritBlock(u: Unit, id: SpiritId): string {
    const st = this.st(u);
    const d = SPIRITS[id];
    if (st.used.includes(id)) return '本回合已使用';
    if (st.sp < d.sp) return 'SP 不足';
    if (id === 'guts' && u.hp >= u.maxHp) return 'HP 全滿';
    if (id === 'accel' && (!this.sel || this.sel.unit !== u || this.sel.stage !== 'move')) return '僅限移動前';
    return '';
  }

  private useSpirit(u: Unit, id: SpiritId): void {
    if (this.spiritBlock(u, id)) return;
    const st = this.st(u);
    const d = SPIRITS[id];
    st.sp -= d.sp;
    st.used.push(id);
    let note = d.desc;
    if (id === 'sureHit') st.sureHit = true;
    else if (id === 'focus') st.focus = true;
    else if (id === 'ironWall') st.ironWall = true;
    else if (id === 'accel') {
      st.accel = true;
      if (this.sel && this.sel.unit === u && this.sel.stage === 'move') this.sel.reach = this.reachable(u);
    } else if (id === 'guts') {
      const heal = Math.min(u.maxHp - u.hp, Math.round(u.maxHp * 0.3));
      u.hp += heal;
      note = 'HP +' + heal.toLocaleString('en-US');
    }
    this.popup(u, d.name + '！', '#ff9ae0', 1.6);
    this.fx.push({ kind: 'ring', x: u.x, y: u.y, oy: -30, size: 110, color: '255, 140, 220', age: 0, life: 0.9 });
    this.director.sfx(id === 'guts' ? 'ui_heal' : 'ui_engage');
    this.lastLog = u.name + ' 精神「' + d.name + '」（SP -' + d.sp + '，剩 ' + st.sp + '）：' + note + '。';
  }

  private spiritPills(u: Unit): string {
    const ids = PILOT_SPIRITS[u.id] ?? [];
    if (!ids.length) return '';
    const st = this.st(u);
    return (
      '<div class="tb-sp"><span class="tb-sp-lab">精神 SP ' + st.sp + '</span>' +
      ids
        .map((id) => {
          const why = this.spiritBlock(u, id);
          return '<button type="button" class="tb-pill' + (st.used.includes(id) ? ' used' : '') + '" data-act="spirit" data-sp="' + id + '" title="' + (why || SPIRITS[id].desc) + '"' + (why ? ' disabled' : '') + '>' + SPIRITS[id].name + '<i>' + SPIRITS[id].sp + '</i></button>';
        })
        .join('') +
      '</div>'
    );
  }

  private destroy(t: Unit): void {
    t.dead = true;
    this.fx.push({ kind: 'boom', x: t.x, y: t.y, age: 0, life: 1.1 });
    this.fx.push({ kind: 'ring', x: t.x, y: t.y, oy: -30, size: 190, color: '255, 190, 110', age: 0, life: 0.95 });
    this.fx.push({ kind: 'spark', x: t.x, y: t.y, oy: -40, size: 150, color: '255, 210, 140', age: 0, life: 1.0 });
    this.flash = 0.55;
    this.shake = 14;
    this.lastLog += '　' + t.name + ' 擊破！';
    this.queue.push({ dur: 0.9, t: 0, end: () => (t.gone = true) });
  }

  private afterAction(): void {
    if (this.objectiveDone()) {
      this.queue.push({ dur: 1.0, t: 0, end: () => this.finish('win') });
      return;
    }
    const allies = this.units.filter((u) => u.team === 'ally' && !u.dead);
    if (allies.every((u) => u.acted)) this.queue.push({ dur: 0.7, t: 0, end: () => this.startEnemyPhase() });
  }

  private finish(r: 'win' | 'lose'): void {
    if (this.result) return;
    this.result = r;
    if (r === 'win') this.clear = recordClear(this.stage, this.turn);
    this.phase = 'over';
    this.refreshDom();
  }

  private startEnemyPhase(): void {
    this.phase = 'enemy';
    this.boss.firedThisPhase = false;
    this.showBanner('ENEMY PHASE', '#ff4a4a');
    this.lastLog = this.stageId === 2 ? '敵方回合：獄炎霸王・紅蓮 率領熔岩要塞守備隊行動中……' : '敵方回合：頭目 黑曜 率領的赫鴉・改 部隊行動中……';
    const enemies = this.units.filter((u) => u.team === 'enemy' && !u.dead);
    for (const e of enemies) this.queueEnemy(e);
    this.queue.push({ dur: 0.3, t: 0, end: () => this.endRound() });
    this.refreshDom();
  }

  /** Lava burns (-800) every turn end; magma vents erupt (-1,500) at the end of even turns. 紅蓮 is immune. */
  private applyHazards(notes: string[]): void {
    const even = this.turn % 2 === 0;
    let erupted = false;
    if (even)
      for (let x = 0; x < COLS; x++)
        for (let y = 0; y < ROWS; y++)
          if (this.terrainAt(x, y) === 'vent') {
            erupted = true;
            this.fx.push({ kind: 'ring', x, y, oy: -10, size: 110, color: '255, 110, 30', age: 0, life: 1.0 });
            this.fx.push({ kind: 'spark', x, y, oy: -40, size: 130, color: '255, 170, 60', age: 0, life: 1.1 });
          }
    if (erupted) {
      this.shake = Math.max(this.shake, 10);
      this.director.sfx('boom_cascade');
      notes.push('熔岩噴口噴發！');
    }
    for (const u of this.units) {
      if (u.dead || u.lavaImmune) continue;
      const tr = this.terrainAt(u.x, u.y);
      const dmg = (tr === 'lava' ? 800 : 0) + (tr === 'vent' && even ? 1500 : 0);
      if (!dmg) continue;
      u.hp = Math.max(0, u.hp - dmg);
      this.popup(u, (tr === 'vent' ? '噴發 -' : '熔岩 -') + dmg.toLocaleString('en-US'), '#ff8a3a', 1.8);
      notes.push(u.short + (tr === 'vent' ? ' 被噴發波及 -' : ' 遭熔岩灼燒 -') + dmg);
      if (u.hp <= 0) this.destroy(u);
    }
  }

  private endRound(): void {
    const notes: string[] = [];
    this.applyHazards(notes);
    const allies = this.units.filter((u) => u.team === 'ally' && !u.dead);
    if (allies.length === 0) {
      this.lossReason = '我方全滅……';
      this.queue.push({ dur: 0.9, t: 0, end: () => this.finish('lose') });
      return;
    }
    if (this.objectiveDone()) {
      this.queue.push({ dur: 0.9, t: 0, end: () => this.finish('win') });
      return;
    }
    const lim = this.stage.turnLimit;
    if (lim && this.turn >= lim) {
      this.lossReason = lim + ' 回合內未能擊墜 獄炎霸王・紅蓮……';
      this.queue.push({ dur: 0.9, t: 0, end: () => this.finish('lose') });
      return;
    }
    this.turn += 1;
    let relayNote = '';
    for (const u of allies) {
      u.acted = false;
      u.en = Math.min(u.maxEn, u.en + 15);
      const st = this.st(u);
      st.used = [];
      st.sureHit = false;
      st.focus = false;
      st.ironWall = false;
      st.accel = false;
      if (this.isRelay(u.x, u.y)) {
        const heal = Math.min(u.maxHp - u.hp, Math.round(u.maxHp * 0.1));
        u.hp += heal;
        u.en = Math.min(u.maxEn, u.en + 25);
        this.popup(u, (heal > 0 ? '+' + heal + ' HP / ' : '') + '+25 EN', '#5dffb0', 2.8);
        this.fx.push({ kind: 'ring', x: u.x, y: u.y, oy: 0, size: 90, color: '80, 255, 180', age: 0, life: 2.0 });
        relayNote += '　' + u.short + ' 在補給浮標回復 HP+' + heal + ' / EN+25';
      }
    }
    // an awakened 紅蓮 that did not fire this phase locks a new 紅蓮滅界砲 cross for the next enemy phase
    const b = this.units.find((u) => u.foe === 'inferno' && !u.dead);
    if (b && this.boss.enraged && !this.boss.pending && !this.boss.firedThisPhase) {
      this.boss.pending = pickCross(b, allies, COLS, ROWS);
      if (this.boss.pending) notes.push('⚠ 紅蓮滅界砲 鎖定紅色十字區域！');
    }
    this.phase = 'player';
    if (relayNote) this.director.sfx('ui_heal');
    const left = lim ? '（剩 ' + (lim - this.turn + 1) + ' 回合）' : '';
    this.lastLog = '第 ' + this.turn + ' 回合' + left + '：我方 EN +15。' + relayNote + (notes.length ? '　' + notes.join('　') : '');
    this.showBanner('PLAYER PHASE', '#3aa8ff');
  }

  /** 紅蓮滅界砲: the telegraphed red cross fires; units still standing in it take 3,600. */
  private crossActions(e: Unit): Anim[] {
    return [
      {
        dur: 0.75,
        t: 0,
        start: () => {
          const p = this.boss.pending;
          if (!p || e.dead) return;
          this.lastLog = '紅蓮將軍：「燒盡一切！」紅蓮滅界砲 發射！';
          this.director.voice('inferno_cannon');
          this.director.sfx('lava_cannon');
          for (const [x, y] of p.tiles) this.fx.push({ kind: 'beam', x: e.x, y: e.y, x2: x, y2: y, color: '255, 80, 20', age: 0, life: 0.9 });
        },
      },
      {
        dur: 1.0,
        t: 0,
        start: () => {
          const p = this.boss.pending;
          if (!p || e.dead) return;
          this.flash = 0.6;
          this.shake = 18;
          this.director.sfx('boom_cascade');
          for (const [x, y] of p.tiles) {
            this.fx.push({ kind: 'ring', x, y, oy: -10, size: 120, color: '255, 60, 20', age: 0, life: 0.9 });
            this.fx.push({ kind: 'spark', x, y, oy: -30, size: 120, color: '255, 180, 80', age: 0, life: 0.9 });
          }
          const hit: string[] = [];
          for (const u of this.units) {
            if (u.team !== 'ally' || u.dead || !p.tiles.some(([x, y]) => x === u.x && y === u.y)) continue;
            const dmg = Math.round(p.damage * this.terrainFactor(u).def * (this.st(u).ironWall ? 0.5 : 1) * (this.bastionAdjacent(u) ? 0.75 : 1));
            u.hp = Math.max(0, u.hp - dmg);
            this.popup(u, '-' + dmg.toLocaleString('en-US'), '#ff4a2a', 1.8);
            hit.push(u.short + ' -' + dmg);
            if (u.hp <= 0) this.destroy(u);
          }
          this.lastLog = '紅蓮滅界砲 轟擊！' + (hit.length ? hit.join('　') : '我方全員成功避開十字範圍！');
          this.boss.pending = null;
          this.boss.firedThisPhase = true;
        },
      },
      { dur: 0.4, t: 0 },
    ];
  }

  /** 獄炎霸王斧 splash: allies next to the target take 50%. */
  private axeSplash(t: Unit, dmg: number): void {
    const base = Math.round(dmg * 0.5);
    for (const u of this.units) {
      if (u.team !== 'ally' || u.dead || u === t || this.dist(u, t) !== 1) continue;
      const v = Math.round(base * (this.st(u).ironWall ? 0.5 : 1) * (this.bastionAdjacent(u) ? 0.75 : 1));
      u.hp = Math.max(0, u.hp - v);
      this.popup(u, '濺射 -' + v.toLocaleString('en-US'), '#ff9a4a', 1.6);
      this.fx.push({ kind: 'ring', x: u.x, y: u.y, oy: -20, size: 80, color: '255, 120, 40', age: 0, life: 0.6 });
      this.lastLog += '　' + u.short + ' 受濺射 -' + v;
      if (u.hp <= 0) this.destroy(u);
    }
  }

  private queueEnemy(e: Unit): void {
    let plan: { path: [number, number][]; target: Unit | null } = { path: [[e.x, e.y]], target: null };
    this.queue.push({
      dur: 0.05,
      t: 0,
      end: () => {
        if (e.dead) return;
        if (e.foe === 'inferno' && this.boss.pending) {
          this.queue.splice(0, 0, ...this.crossActions(e));
          return;
        }
        const allies = this.units.filter((u) => u.team === 'ally' && !u.dead);
        if (!allies.length) return;
        const target = allies.reduce((b, u) => (this.dist(e, u) < this.dist(e, b) ? u : b), allies[0]);
        const reach = this.reachable(e);
        let best: { path: [number, number][]; score: number } | null = null;
        for (const r of reach.values()) {
          const d = this.dist(r, target);
          const inR = d >= e.eMin && d <= e.eMax;
          const tr = this.terrainAt(r.x, r.y);
          const hz = e.lavaImmune ? 0 : (tr === 'lava' ? 8 : 0) + (tr === 'vent' && this.turn % 2 === 0 ? 30 : 0);
          const score = (inR ? 0 : 100 + d * 10) + (r.path.length - 1) + (inR && d === 1 ? 0.5 : 0) + hz - (tr === 'ridge' ? 0.3 : 0);
          if (!best || score < best.score) best = { path: r.path, score };
        }
        plan = { path: best ? best.path : [[e.x, e.y]], target };
        this.queue.splice(0, 0, ...this.enemyActions(e, plan));
      },
    });
  }

  private enemyActions(e: Unit, plan: { path: [number, number][]; target: Unit | null }): Anim[] {
    const acts: Anim[] = [];
    const steps = Math.max(1, plan.path.length - 1);
    const [tx, ty] = plan.path[plan.path.length - 1];
    acts.push({
      dur: plan.path.length > 1 ? 0.12 * steps : 0.08,
      t: 0,
      start: () => (e.moving = plan.path.length > 1),
      step: (p) => {
        const f = p * steps;
        const i = Math.min(steps - 1, Math.floor(f));
        const k = f - i;
        const a = plan.path[Math.min(i, plan.path.length - 1)];
        const b = plan.path[Math.min(i + 1, plan.path.length - 1)];
        e.px = a[0] + (b[0] - a[0]) * k;
        e.py = a[1] + (b[1] - a[1]) * k;
      },
      end: () => {
        e.moving = false;
        e.x = tx;
        e.y = ty;
        e.px = tx;
        e.py = ty;
      },
    });
    const t = plan.target;
    if (t) {
      let o: Outcome = 'hit';
      let dmg = 0;
      let valid = false;
      let usedCutin = false;
      let atk: AtkKey = 'rifle';
      acts.push({
        dur: 0.45,
        t: 0,
        start: () => {
          const d = this.dist(e, t);
          if (d < e.eMin || d > e.eMax || t.dead) return;
          valid = true;
          const ti = TERRAIN_INFO[this.terrainAt(t.x, t.y)];
          const ts = this.st(t);
          const hit = enemyHitChance(e, t, ti.evade, ts);
          // 鐵壁・金剛's heavy armour: much higher guard chance (CombatRules.guardChance)
          o = Math.random() * 100 >= hit ? 'evade' : Math.random() < guardChance(t, ts, this.turn) ? 'guard' : 'hit';
          // 紅蓮: 獄炎霸王斧 at 1-2, 紅蓮熔岩砲 at 3-4; 黑曜: 浮游感應砲 up close, 重力砲 at range; mob: melee rush / rifle
          atk =
            e.foe === 'inferno'
              ? d <= 2
                ? 'axe'
                : 'cannon'
              : e.boss
                ? d === 1 || (d <= 3 && this.turn % 2 === 0)
                  ? 'funnel'
                  : 'gravity'
                : d === 1 || (e.id === 'e1' && d <= 2)
                  ? 'rush'
                  : 'rifle';
          const base = e.foe === 'inferno' ? (atk === 'axe' ? 2900 : 2700) : e.eDmg;
          const factor = (base * ti.def * product(enemyAttackMods(e, this.boss.enraged, t, ts, this.bastionAdjacent(t)))) / modularDamage(atk, 'hit', 1).total;
          dmg = o === 'evade' ? 0 : modularDamage(atk, o as DefKey, factor).total;
          this.lastLog = e.name + ' 發動「' + this.enemyAtkName(e, atk) + '」攻擊 ' + t.name + '！';
          if (this.cutinsOn) {
            usedCutin = true;
            this.startEnemyCutin(e, t, atk, o, dmg, factor);
          } else {
            this.fx.push({ kind: 'beam', x: e.x, y: e.y, x2: t.x, y2: t.y, color: e.foe === 'inferno' || e.tint ? '255, 120, 30' : undefined, age: 0, life: 0.45 });
            this.fx.push({ kind: 'ring', x: e.x, y: e.y, oy: -50, size: 46, color: '255, 110, 70', age: 0, life: 0.4 });
          }
        },
        end: () => {
          if (!valid) {
            this.lastLog = e.name + ' 移動接近中。';
            return;
          }
          if (o === 'evade') {
            this.popup(t, 'MISS', '#7ff0ff');
            this.lastLog = e.name + ' 的攻擊被 ' + t.name + ' 閃避！';
            return;
          }
          t.hp = Math.max(0, t.hp - dmg);
          this.popup(t, (o === 'guard' ? 'GUARD -' : '-') + dmg.toLocaleString('en-US'), o === 'guard' ? '#8ff6ff' : '#ff5a4a');
          this.shake = 9;
          this.lastLog = e.name + ' 的攻擊' + (o === 'guard' ? '被格擋，' : '命中 ') + t.name + '，' + dmg.toLocaleString('en-US') + ' 傷害。';
          this.impact(t, o === 'guard' ? '120, 230, 255' : '255, 120, 70', 90);
          if (t.hp <= 0) this.destroy(t);
          else if (!usedCutin && o === 'hit' && (t.id === 'azure' || t.id === 'bastion' || t.id === 'shadow')) this.director.voice(t.id + '_hit_taken');
          if (atk === 'axe') this.axeSplash(t, dmg);
        },
      });
      acts.push({ dur: 0.55, t: 0 });
    }
    return acts;
  }

  private impact(t: Unit, color: string, size: number): void {
    this.fx.push({ kind: 'ring', x: t.x, y: t.y, oy: -40, size, color, age: 0, life: 0.55 });
    this.fx.push({ kind: 'spark', x: t.x, y: t.y, oy: -44, size: size * 0.9, color, age: 0, life: 0.6 });
    this.flash = Math.max(this.flash, 0.18);
  }

  private popup(u: Unit, text: string, color: string, life = 1.4, oy = 0): void {
    this.fx.push({ kind: 'popup', x: u.x, y: u.y, text, color, age: 0, life, oy });
  }

  private showBanner(text: string, color: string): void {
    this.banner = { text, sub: 'TURN ' + this.turn, color, age: 0 };
  }

  // ------------------------------------------------------------------ DOM (SRW menus)
  private buildDom(): void {
    this.root.innerHTML =
      '<div class="tb-top"><span class="tb-stages"><em>關卡：</em><button type="button" data-act="stage" data-stage="1">第1關</button><button type="button" data-act="stage" data-stage="2">第2關</button></span><button type="button" data-act="end">回合結束</button><button type="button" data-act="reset">重新開局</button><button type="button" data-act="voice" class="tb-voice" title="BGM＋音效＋語音 一起開關">🔊 音效開</button><button type="button" data-act="cutin" class="tb-cutin">🎬 戰鬥演出開</button></div>' +
      '<div class="tb-menu" hidden></div>' +
      '<div class="tb-preview" hidden></div>' +
      '<button type="button" class="tb-skip" hidden>⏭ 跳過演出</button>' +
      '<div class="tb-result" hidden></div>';
    const q = (s: string) => this.root.querySelector(s) as HTMLElement;
    this.el = { top: q('.tb-top'), menu: q('.tb-menu'), preview: q('.tb-preview'), skip: q('.tb-skip'), result: q('.tb-result') };
    this.root.addEventListener('click', (ev) => {
      const b = (ev.target as HTMLElement).closest('button') as HTMLButtonElement | null;
      if (!b || b.disabled) return;
      ev.stopPropagation();
      b.blur();
      this.onButton(b);
    });
    this.el.skip.addEventListener('click', () => this.skipCutin());
  }

  private onButton(b: HTMLButtonElement): void {
    const act = b.dataset.act;
    const s = this.sel;
    if (act === 'end') this.endTurn();
    else if (act === 'reset') this.reset();
    else if (act === 'voice') {
      this.director.audioEnabled = !this.director.audioEnabled;
      const mb = document.getElementById('btn-audio');
      if (mb) {
        mb.textContent = this.director.audioEnabled ? '🔊 音效開' : '🔇 靜音';
        mb.classList.toggle('active', this.director.audioEnabled);
      }
    }
    else if (act === 'cutin') this.cutinsOn = !this.cutinsOn;
    else if (act === 'again') this.reset();
    else if (act === 'next') this.reset(2);
    else if (act === 'stage') {
      const id = Number(b.dataset.stage) as StageId;
      if (STAGES[id]) {
        this.director.sfx('ui_confirm');
        this.reset(id);
      }
    } else if (act === 'spirit' && s) this.useSpirit(s.unit, b.dataset.sp as SpiritId);
    else if (act === 'attack' && s) s.stage = 'weapon';
    else if (act === 'wait' && s) {
      s.unit.acted = true;
      this.lastLog = s.unit.name + ' 待機。';
      this.sel = null;
      this.afterAction();
    } else if (act === 'undo') this.cancel();
    else if (act === 'back') this.cancel();
    else if (act === 'weapon' && s) {
      const w = s.unit.weapons.find((x) => x.id === b.dataset.id);
      if (w) {
        s.weapon = w;
        s.stage = 'target';
        this.lastLog = w.heal ? '「' + w.name + '」：點選綠色範圍內受損的我方機體。' : '「' + w.name + '」：點選紅色射程內的敵機。';
      }
    } else if (act === 'react') this.reaction = (b.dataset.r as Reaction) ?? 'random';
    else if (act === 'go') {
      this.director.sfx('ui_engage');
      this.startBattle(false);
    } else if (act === 'quick') {
      this.director.sfx('ui_engage');
      this.startBattle(true);
    }
    if (act === 'attack' || act === 'wait' || act === 'weapon' || act === 'react') this.director.sfx('ui_confirm');
    this.refreshDom();
  }

  private refreshDom(): void {
    if (!this.el.menu) return;
    const s = this.sel;
    const busy = this.phase !== 'player' || this.queue.length > 0;
    this.el.top.hidden = this.phase === 'cutin';
    (this.el.top.querySelector('[data-act=end]') as HTMLButtonElement).disabled = busy || !!this.result;
    this.el.skip.hidden = this.phase !== 'cutin';
    const vb = this.el.top.querySelector('[data-act=voice]') as HTMLButtonElement;
    vb.textContent = this.director.audioEnabled ? '🔊 音效開' : '🔇 靜音';
    vb.classList.toggle('off', !this.director.audioEnabled);
    const cb = this.el.top.querySelector('[data-act=cutin]') as HTMLButtonElement;
    cb.textContent = this.cutinsOn ? '🎬 戰鬥演出開' : '🎬 演出關（地圖戰鬥）';
    cb.classList.toggle('off', !this.cutinsOn);
    const recs = loadSave().records;
    this.el.top.querySelectorAll<HTMLButtonElement>('[data-act=stage]').forEach((sb) => {
      const id = Number(sb.dataset.stage) as StageId;
      const rk = recs[id] ? recs[id]!.bestRank : null;
      sb.innerHTML = STAGES[id].short + (rk ? '<b class="rk rk-' + rk + '">' + rk + '</b>' : '');
      sb.classList.toggle('on', id === this.stageId);
      sb.title = STAGES[id].title + (rk ? '　最佳評價 ' + rk + '（' + recs[id]!.bestTurns + ' 回合）' : '');
    });

    // command / weapon menu (kept on the side away from the selected unit so it never covers targets)
    const menu = this.el.menu;
    if (s) {
      const [ux] = tileToScreen(s.unit.x, s.unit.y);
      menu.style.left = ux > 640 ? '24px' : 'auto';
      menu.style.right = ux > 640 ? 'auto' : '24px';
    }
    if (s && s.stage === 'move' && !busy && PILOT_SPIRITS[s.unit.id]) {
      menu.innerHTML = '<div class="tb-head">' + s.unit.name + '</div>' + this.spiritPills(s.unit) + '<div class="tb-kv">點藍格移動（MOV ' + (s.unit.mov + (this.st(s.unit).accel ? 2 : 0)) + '）</div>';
      menu.className = 'tb-menu tb-cmd tb-movemenu';
      menu.hidden = false;
    } else if (s && s.stage === 'retreat' && !busy) {
      menu.innerHTML = '<div class="tb-head">殘影脫離</div><div class="tb-kv">點青色格再移動（最多 2 格）</div><button type="button" data-act="wait">待機（留在原地）</button>';
      menu.className = 'tb-menu tb-cmd tb-retreat';
      menu.hidden = false;
    } else if (s && s.stage === 'command' && !busy) {
      const canAtk = s.unit.weapons.some((w) => this.weaponUsable(s.unit, w));
      menu.innerHTML =
        '<div class="tb-head">' + s.unit.name + '</div>' +
        this.spiritPills(s.unit) +
        '<button type="button" data-act="attack"' + (canAtk ? '' : ' disabled') + '>攻擊</button>' +
        '<button type="button" data-act="wait">待機</button>' +
        '<button type="button" data-act="undo">取消移動</button>';
      menu.className = 'tb-menu tb-cmd';
      menu.hidden = false;
    } else if (s && s.stage === 'target' && s.weapon && !busy) {
      menu.innerHTML =
        '<div class="tb-head">「' + s.weapon.name + '」</div>' +
        '<div class="tb-kv">' + (s.weapon.heal ? '點選綠色範圍內的我方機體（修復 HP +' + s.weapon.heal.toLocaleString('en-US') + '）' : '點選閃爍的紅框敵機') + '</div>' +
        '<button type="button" data-act="back" class="tb-back">返回武器選擇</button>';
      menu.className = 'tb-menu tb-cmd tb-tgt';
      menu.hidden = false;
    } else if (s && s.stage === 'weapon' && !busy) {
      const rows = s.unit.weapons
        .map((w) => {
          const ok = this.weaponUsable(s.unit, w);
          const why = s.unit.en < w.en ? 'EN不足' : this.targetsFor(s.unit, w).length ? '' : '射程外';
          return (
            '<button type="button" class="tb-wrow' + (s.weapon === w && s.stage === 'target' ? ' on' : '') + (w.ult ? ' ult' : '') + '" data-act="weapon" data-id="' + w.id + '"' + (ok ? '' : ' disabled') + '>' +
            '<span class="wn">' + w.name + '</span><span>' + w.min + '-' + w.max + '</span><span>' + w.en + '</span><span>' + (w.heal ? '+' + w.heal : w.dmg) + '</span><span>' + w.hit + '%</span>' +
            (why ? '<span class="why">' + why + '</span>' : '<span class="why"></span>') +
            '</button>'
          );
        })
        .join('');
      menu.innerHTML =
        '<div class="tb-head">武器選擇　' + s.unit.name + '　EN ' + s.unit.en + '/' + s.unit.maxEn + '</div>' +
        '<div class="tb-wrow hdr"><span class="wn">武器</span><span>射程</span><span>EN</span><span>攻擊力</span><span>命中</span><span class="why"></span></div>' +
        rows +
        '<button type="button" data-act="back" class="tb-back">返回</button>';
      menu.className = 'tb-menu tb-weapons';
      menu.hidden = false;
    } else {
      menu.hidden = true;
    }

    // pre-battle window
    const pv = this.el.preview;
    if (s && s.stage === 'preview' && s.weapon && s.target && !busy) {
      const a = s.unit;
      const t = s.target;
      const w = s.weapon;
      const hit = this.hitRate(a, w, t);
      const guard = w.ult ? 0 : Math.round(hit * guardChance(t, this.st(t), this.turn));
      const ti = TERRAIN_INFO[this.terrainAt(t.x, t.y)];
      const dHit = this.damageFor(a, w, t, 'hit');
      const dGuard = w.ult ? dHit : this.damageFor(a, w, t, 'guard');
      const ast = this.st(a);
      const mods = allyAttackMods(a, w, t, this.st(t), this.turn).map((m) => m.label);
      if (ti.def !== 1) mods.push(ti.name + ' ' + Math.round((ti.def - 1) * 100) + '%');
      if (ast.sureHit) mods.push('必中 命中100%');
      if (ast.focus) mods.push('集中 命中+30%');
      if (w.id === 'dualslash') mods.push('會心率 30%（x1.25）');
      if (w.id === 'beam') mods.push('命中後施加「破甲」');
      const modLine = mods.length ? '<div class="tb-kv tb-mods">' + mods.map((m) => '<span>' + m + '</span>').join('') + '</div>' : '';
      const bar = (hp: number, max: number, cls: string) =>
        '<div class="tb-bar ' + cls + '"><i style="width:' + Math.round((100 * hp) / max) + '%"></i></div><div class="tb-num">HP ' + hp + ' / ' + max + '</div>';
      const reacts: [Reaction, string][] = [
        ['random', '隨機'],
        ['hit', '受擊'],
        ['guard', '格擋'],
        ['evade', '閃避'],
      ];
      pv.innerHTML =
        '<div class="tb-pv-title">戰鬥預覽</div>' +
        '<div class="tb-pv-cols">' +
        '<div class="tb-pv-side enemy"><img src="' + (this.imgs[t.portrait] ?? this.imgs.p_enemy).src + '" alt=""><div class="nm">' + t.name + '</div>' + bar(t.hp, t.maxHp, 'red') +
        '<div class="tb-kv">地形：' + ti.name + '（' + ti.desc + '）</div>' +
        (this.st(t).armorBrokenTurn === this.turn ? '<div class="tb-kv tb-break">🛡 破甲中：受傷 +20%／格擋 -20%</div>' : '') +
        '<div class="tb-kv">反擊：無（本 Demo 不含反擊）</div></div>' +
        '<div class="tb-pv-mid"><div class="vs">VS</div>' +
        '<div class="tb-kv big">命中 ' + hit + '%</div><div class="tb-kv">格擋 ' + guard + '%　閃避 ' + (100 - hit) + '%</div>' +
        '<div class="tb-kv">預估傷害 <b>' + dHit.toLocaleString('en-US') + '</b>' + (w.ult ? '' : '　格擋時 ' + dGuard.toLocaleString('en-US')) + '</div>' + modLine +
        '<div class="tb-react"><span>敵方反應</span>' +
        reacts
          .map(([r, label]) => '<button type="button" data-act="react" data-r="' + r + '" class="' + (this.reaction === r ? 'on' : '') + '"' + (w.ult ? ' disabled' : '') + '>' + label + '</button>')
          .join('') +
        '</div>' + (w.ult ? '<div class="tb-kv ult">必殺技：播放 52 秒大招演出（必中，可跳過）</div>' : '') + '</div>' +
        '<div class="tb-pv-side ally"><img src="' + (this.imgs[a.portrait] ?? this.imgs.p_danyue).src + '" alt=""><div class="nm">' + a.name + '</div>' + bar(a.hp, a.maxHp, 'blue') +
        (PASSIVES[a.id] ? '<div class="tb-kv tb-passive">【' + PASSIVES[a.id].name + '】' + PASSIVES[a.id].desc + '</div>' : '') +
        '<div class="tb-kv">武器：<b>' + w.name + '</b></div><div class="tb-kv">射程 ' + w.min + '-' + w.max + '　EN ' + w.en + '（' + a.en + '→' + (a.en - w.en) + '）　攻擊力 ' + w.dmg + '</div></div>' +
        '</div>' +
        '<div class="tb-pv-btns"><button type="button" data-act="go" class="go">⚔️ 戰鬥開始</button><button type="button" data-act="quick">⚡ 略過動畫結算</button><button type="button" data-act="back">取消</button></div>';
      pv.hidden = false;
    } else {
      pv.hidden = true;
    }

    // result
    const rs = this.el.result;
    if (this.result) {
      const win = this.result === 'win';
      const rk = win && this.clear ? this.clear.rank : null;
      rs.innerHTML =
        '<div class="t ' + this.result + '">' + (win ? 'STAGE CLEAR!' : 'GAME OVER') + '</div>' +
        '<div class="s">' + (win ? this.stage.title + '<br>第 ' + this.turn + ' 回合' + (this.stage.objective.kind === 'defeatBoss' ? '擊墜 獄炎霸王・紅蓮' : '殲滅全部敵機') : this.lossReason || '我方全滅……') + '</div>' +
        (rk ? '<div class="rank rk-' + rk + '">評價 <b>' + rk + '</b>' + (this.clear!.best ? '<i>NEW RECORD</i>' : '') + '</div><div class="s small">S：≤' + this.stage.rank.s + ' 回合　A：≤' + this.stage.rank.a + ' 回合　B：其餘</div>' : '') +
        '<div class="tb-res-btns">' + (win && this.stageId === 1 ? '<button type="button" data-act="next" class="next">前往第 2 關 ▶</button>' : '') + '<button type="button" data-act="again">' + (win ? '再玩一次' : '重新挑戰') + '</button></div>';
      rs.hidden = false;
    } else rs.hidden = true;
  }

  // ------------------------------------------------------------------ render
  public render(ctx: CanvasRenderingContext2D): void {
    const W = 1280;
    const H = 720;
    ctx.save();
    ctx.fillStyle = '#02050c';
    ctx.fillRect(0, 0, W, H);
    const bg = this.imgs[this.stage.bg];
    let bx0 = 0;
    let by0 = 0;
    let bw = W;
    let bh = H;
    if (bg.complete && bg.naturalWidth) {
      const sc = Math.max(W / bg.naturalWidth, H / bg.naturalHeight) * 1.05;
      bw = bg.naturalWidth * sc;
      bh = bg.naturalHeight * sc;
      bx0 = (W - bw) / 2 + Math.sin(this.time * 0.08) * 8;
      by0 = (H - bh) / 2 + Math.cos(this.time * 0.06) * 4;
      ctx.drawImage(bg, bx0, by0, bw, bh);
    }
    this.drawAtmosphere(ctx, bx0, by0, bw, bh);

    ctx.save();
    if (this.shake > 0) ctx.translate((hash(this.time * 60) - 0.5) * this.shake, (hash(this.time * 77 + 3) - 0.5) * this.shake);
    this.drawBoard(ctx);
    this.drawUnits(ctx);
    this.drawFx(ctx);
    ctx.restore();
    if (this.flash > 0) {
      ctx.fillStyle = 'rgba(255, 245, 225, ' + (this.flash * 0.55).toFixed(3) + ')';
      ctx.fillRect(0, 0, W, H);
    }

    this.drawHud(ctx);
    if (this.banner) this.drawBanner(ctx);
    if (this.result) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  private diamond(ctx: CanvasRenderingContext2D, x: number, y: number, inset = 0): void {
    const [cx, cy] = tileToScreen(x, y);
    const hw = TW / 2 - inset;
    const hh = TH / 2 - inset * (TH / TW);
    ctx.beginPath();
    ctx.moveTo(cx, cy - hh);
    ctx.lineTo(cx + hw, cy);
    ctx.lineTo(cx, cy + hh);
    ctx.lineTo(cx - hw, cy);
    ctx.closePath();
  }

  private drawBoard(ctx: CanvasRenderingContext2D): void {
    const volc = this.stageId === 2;
    // 2.5D slab edge under the board
    const [lx, ly] = tileToScreen(0, ROWS - 1);
    const [bx, by] = tileToScreen(COLS - 1, ROWS - 1);
    const [rx, ry] = tileToScreen(COLS - 1, 0);
    const D = 22;
    // left and right faces of the glass slab
    const lf = ctx.createLinearGradient(0, ly, 0, by + TH / 2 + D);
    lf.addColorStop(0, 'rgba(20, 80, 130, 0.85)');
    lf.addColorStop(1, 'rgba(4, 22, 44, 0.9)');
    ctx.fillStyle = lf;
    ctx.beginPath();
    ctx.moveTo(lx - TW / 2, ly);
    ctx.lineTo(bx, by + TH / 2);
    ctx.lineTo(bx, by + TH / 2 + D);
    ctx.lineTo(lx - TW / 2, ly + D);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(3, 16, 34, 0.92)';
    ctx.beginPath();
    ctx.moveTo(bx, by + TH / 2);
    ctx.lineTo(rx + TW / 2, ry);
    ctx.lineTo(rx + TW / 2, ry + D);
    ctx.lineTo(bx, by + TH / 2 + D);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(90, 220, 255, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(lx - TW / 2, ly + D);
    ctx.lineTo(bx, by + TH / 2 + D);
    ctx.lineTo(rx + TW / 2, ry + D);
    ctx.moveTo(bx, by + TH / 2);
    ctx.lineTo(bx, by + TH / 2 + D);
    ctx.stroke();
    // light running along the slab's lower edge
    {
      const u = (this.time * 0.18) % 1;
      const ax = u < 0.5 ? lx - TW / 2 + (bx - (lx - TW / 2)) * (u * 2) : bx + (rx + TW / 2 - bx) * ((u - 0.5) * 2);
      const ay = u < 0.5 ? ly + (by + TH / 2 - ly) * (u * 2) + D : by + TH / 2 + (ry - (by + TH / 2)) * ((u - 0.5) * 2) + D;
      const lg = ctx.createRadialGradient(ax, ay, 0, ax, ay, 40);
      lg.addColorStop(0, 'rgba(160, 240, 255, 0.9)');
      lg.addColorStop(1, 'rgba(60, 200, 255, 0)');
      ctx.fillStyle = lg;
      ctx.fillRect(ax - 40, ay - 40, 80, 80);
    }

    const s = this.sel;
    const moveSet = s && (s.stage === 'move' || s.stage === 'retreat') ? s.reach : null;
    const retreat = !!s && s.stage === 'retreat';
    const reachRed = new Set<string>();
    if (moveSet && s && !retreat) {
      const maxR = Math.max(...s.unit.weapons.map((w) => w.max));
      for (const r of moveSet.values())
        for (let x = 0; x < COLS; x++)
          for (let y = 0; y < ROWS; y++) if (Math.abs(x - r.x) + Math.abs(y - r.y) <= maxR && !moveSet.has(key(x, y))) reachRed.add(key(x, y));
    }
    const atkSet = new Set<string>();
    const healMode = !!(s && s.weapon && s.weapon.heal);
    if (s && s.weapon && (s.stage === 'target' || s.stage === 'preview')) {
      for (let x = 0; x < COLS; x++)
        for (let y = 0; y < ROWS; y++) {
          const d = Math.abs(x - s.unit.x) + Math.abs(y - s.unit.y);
          if (d >= s.weapon.min && d <= s.weapon.max) atkSet.add(key(x, y));
        }
    }
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const k = key(x, y);
        const [tcx, tcy] = tileToScreen(x, y);
        // navy tactical glass
        this.diamond(ctx, x, y, 1);
        const gg = ctx.createLinearGradient(tcx, tcy - TH / 2, tcx, tcy + TH / 2);
        if (volc) {
          gg.addColorStop(0, (x + y) % 2 === 0 ? 'rgba(150, 72, 42, 0.34)' : 'rgba(120, 54, 34, 0.3)');
          gg.addColorStop(1, 'rgba(30, 8, 4, 0.5)');
        } else {
          gg.addColorStop(0, (x + y) % 2 === 0 ? 'rgba(46, 120, 185, 0.34)' : 'rgba(34, 98, 160, 0.28)');
          gg.addColorStop(1, 'rgba(4, 18, 44, 0.46)');
        }
        ctx.fillStyle = gg;
        ctx.fill();
        const inMove = !!moveSet && moveSet.has(k);
        const wave = 0.5 + 0.5 * Math.sin(this.time * 4 - (x + y) * 0.55);
        if (inMove) {
          ctx.fillStyle = (retreat ? 'rgba(40, 255, 230, ' : 'rgba(40, 150, 255, ') + (0.3 + 0.22 * wave).toFixed(3) + ')';
          ctx.fill();
        } else if (reachRed.has(k)) {
          ctx.fillStyle = 'rgba(255, 60, 60, 0.14)';
          ctx.fill();
        }
        if (atkSet.has(k)) {
          ctx.fillStyle = healMode ? 'rgba(40, 255, 140, ' + (0.24 + 0.2 * wave).toFixed(3) + ')' : 'rgba(255, 50, 50, ' + (0.26 + 0.2 * wave).toFixed(3) + ')';
          ctx.fill();
        }
        ctx.strokeStyle = atkSet.has(k) ? (healMode ? 'rgba(150, 255, 200, 0.95)' : 'rgba(255, 140, 140, 0.95)') : inMove ? 'rgba(160, 225, 255, 0.95)' : volc ? 'rgba(255, 170, 110, 0.5)' : 'rgba(110, 230, 255, 0.5)';
        ctx.lineWidth = atkSet.has(k) || inMove ? 1.6 : 1;
        ctx.stroke();
        // bevel: lit upper-left edges, shaded lower-right edges
        const bi = 7;
        const hw = TW / 2 - bi;
        const hh = TH / 2 - bi * (TH / TW);
        ctx.lineWidth = 1;
        ctx.strokeStyle = inMove ? 'rgba(210, 245, 255, 0.45)' : atkSet.has(k) ? 'rgba(255, 210, 210, 0.4)' : 'rgba(170, 238, 255, 0.2)';
        ctx.beginPath();
        ctx.moveTo(tcx - hw, tcy);
        ctx.lineTo(tcx, tcy - hh);
        ctx.lineTo(tcx + hw, tcy);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(0, 8, 22, 0.55)';
        ctx.beginPath();
        ctx.moveTo(tcx + hw, tcy);
        ctx.lineTo(tcx, tcy + hh);
        ctx.lineTo(tcx - hw, tcy);
        ctx.stroke();
        // inner corner ticks
        ctx.strokeStyle = inMove ? 'rgba(220, 250, 255, 0.85)' : atkSet.has(k) ? 'rgba(255, 190, 190, 0.85)' : 'rgba(120, 235, 255, 0.55)';
        ctx.lineWidth = 1.3;
        const tk = 0.16;
        const corners: [number, number][] = [
          [tcx, tcy - hh],
          [tcx + hw, tcy],
          [tcx, tcy + hh],
          [tcx - hw, tcy],
        ];
        ctx.beginPath();
        for (let c = 0; c < 4; c++) {
          const [px0, py0] = corners[c];
          const [pa, pb] = corners[(c + 1) % 4];
          const [qa, qb] = corners[(c + 3) % 4];
          ctx.moveTo(px0 + (pa - px0) * tk, py0 + (pb - py0) * tk);
          ctx.lineTo(px0, py0);
          ctx.lineTo(px0 + (qa - px0) * tk, py0 + (qb - py0) * tk);
        }
        ctx.stroke();
      }
    }
    // outer glow border
    ctx.save();
    ctx.shadowColor = '#3ad8ff';
    ctx.shadowBlur = 14;
    ctx.strokeStyle = 'rgba(120, 235, 255, 0.85)';
    ctx.lineWidth = 2.2;
    const [tx0, ty0] = tileToScreen(0, 0);
    ctx.beginPath();
    ctx.moveTo(tx0, ty0 - TH / 2);
    ctx.lineTo(rx + TW / 2, ry);
    ctx.lineTo(bx, by + TH / 2);
    ctx.lineTo(lx - TW / 2, ly);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
    // coordinate markers
    ctx.font = '600 13px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(150, 230, 255, 0.85)';
    for (let x = 0; x < COLS; x++) {
      const [cx, cy] = tileToScreen(x, -0.85);
      ctx.fillText(COL_LABEL[x], cx, cy);
    }
    for (let y = 0; y < ROWS; y++) {
      const [cx, cy] = tileToScreen(-0.85, y);
      ctx.fillText(String(y + 1), cx, cy);
    }
    for (let ax = 0; ax < COLS; ax++)
      for (let ay = 0; ay < ROWS; ay++) {
        const tr = this.terrainAt(ax, ay);
        if (tr === 'relay') this.drawRelay(ctx, ax, ay);
        else if (tr === 'asteroid') this.drawAsteroid(ctx, ax, ay);
        else if (tr === 'ridge') this.drawRidge(ctx, ax, ay);
        else if (tr === 'lava') this.drawLava(ctx, ax, ay);
        else if (tr === 'vent') this.drawVent(ctx, ax, ay);
      }
    if (this.boss.pending) this.drawCross(ctx);
    this.drawBastionLinks(ctx);
    // glowing path trail to the hovered blue tile
    if (moveSet && this.hover) {
      const r = moveSet.get(key(this.hover[0], this.hover[1]));
      if (r && r.path.length > 1) this.drawPath(ctx, r.path);
    }
    // SRW rotating lock-on brackets on the hovered tile
    if (this.hover && this.phase === 'player') this.drawBrackets(ctx, this.hover[0], this.hover[1]);
  }

  /** 火山岩脊: dark basalt ridge with a glowing crack line (cover: -20% damage, -10% enemy hit). */
  private drawRidge(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const [cx, cy] = tileToScreen(x, y);
    const seed = x * 11 + y * 5;
    ctx.save();
    this.diamond(ctx, x, y, 6);
    ctx.fillStyle = 'rgba(40, 26, 22, 0.55)';
    ctx.fill();
    // three jagged basalt spires
    for (let i = 0; i < 3; i++) {
      const ox = (i - 1) * 24 + (hash(seed + i) - 0.5) * 8;
      const h = 22 + hash(seed + i * 3) * 18;
      const w = 14 + hash(seed + i * 5) * 6;
      const bx = cx + ox;
      const by = cy + 6 - Math.abs(i - 1) * 4;
      ctx.fillStyle = '#2a201e';
      ctx.beginPath();
      ctx.moveTo(bx - w, by);
      ctx.lineTo(bx - w * 0.3, by - h);
      ctx.lineTo(bx, by - h * 0.85);
      ctx.lineTo(bx, by + 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#4a3a34';
      ctx.beginPath();
      ctx.moveTo(bx, by - h * 0.85);
      ctx.lineTo(bx - w * 0.3, by - h);
      ctx.lineTo(bx + w, by);
      ctx.lineTo(bx, by + 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 120, 40, ' + (0.45 + 0.25 * Math.sin(this.time * 2 + i)).toFixed(3) + ')';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(bx - w * 0.3, by - h + 4);
      ctx.lineTo(bx - 2, by - h * 0.4);
      ctx.lineTo(bx + 2, by);
      ctx.stroke();
    }
    this.badge(ctx, cx, cy + TH / 2 - 11, '岩脊 受傷-20%', 'rgba(36, 22, 14, 0.9)', 'rgba(255, 180, 110, 0.85)', '#ffd2a8');
    ctx.restore();
  }

  /** 熔岩流: bubbling molten tile (MOV cost 2, -800 HP at turn end). */
  private drawLava(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const [cx, cy] = tileToScreen(x, y);
    const t = this.time;
    ctx.save();
    this.diamond(ctx, x, y, 2);
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, TW / 2);
    g.addColorStop(0, 'rgba(255, 210, 90, ' + (0.75 + 0.15 * Math.sin(t * 3 + x)).toFixed(3) + ')');
    g.addColorStop(0.5, 'rgba(255, 90, 20, 0.75)');
    g.addColorStop(1, 'rgba(120, 20, 0, 0.75)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    // flowing crust streaks and bubbles
    for (let i = 0; i < 6; i++) {
      const ph = (t * 0.25 + hash(x * 7 + y * 3 + i)) % 1;
      const sx = cx - TW / 2 + ph * TW;
      ctx.strokeStyle = 'rgba(255, 230, 140, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx - 20, cy - 14 + i * 5);
      ctx.quadraticCurveTo(sx, cy - 20 + i * 5, sx + 20, cy - 12 + i * 5);
      ctx.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const life = (t * 0.8 + hash(x * 5 + y * 9 + i * 2)) % 1;
      const bx = cx + (hash(x + y * 3 + i * 4) - 0.5) * TW * 0.6;
      const by = cy + (hash(x * 2 + y + i * 7) - 0.5) * TH * 0.5;
      ctx.fillStyle = 'rgba(255, 240, 180, ' + (0.7 * (1 - life)).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(bx, by, 2 + life * 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.save();
    this.badge(ctx, cx, cy + TH / 2 - 11, '熔岩 移動2／-800', 'rgba(70, 12, 0, 0.9)', 'rgba(255, 140, 60, 0.9)', '#ffd0a0');
    ctx.restore();
  }

  /** 熔岩噴口: cone vent; glows and pulses a warning on even turns (erupts at the end of the turn for 1,500). */
  private drawVent(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const [cx, cy] = tileToScreen(x, y);
    const t = this.time;
    const even = this.turn % 2 === 0;
    ctx.save();
    if (even) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 7);
      this.diamond(ctx, x, y, 2);
      ctx.fillStyle = 'rgba(255, 60, 20, ' + (0.18 + 0.28 * pulse).toFixed(3) + ')';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 200, 80, ' + (0.5 + 0.5 * pulse).toFixed(3) + ')';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 5]);
      ctx.lineDashOffset = -t * 30;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // cone
    ctx.fillStyle = '#3a2620';
    ctx.beginPath();
    ctx.moveTo(cx - 30, cy + 8);
    ctx.lineTo(cx - 9, cy - 20);
    ctx.lineTo(cx + 9, cy - 20);
    ctx.lineTo(cx + 30, cy + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5a3a2e';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 20);
    ctx.lineTo(cx + 9, cy - 20);
    ctx.lineTo(cx + 30, cy + 8);
    ctx.lineTo(cx + 6, cy + 8);
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    const gl = even ? 0.8 + 0.2 * Math.sin(t * 9) : 0.35 + 0.1 * Math.sin(t * 2);
    const vg = ctx.createRadialGradient(cx, cy - 22, 0, cx, cy - 22, even ? 46 : 26);
    vg.addColorStop(0, 'rgba(255, 230, 120, ' + gl.toFixed(3) + ')');
    vg.addColorStop(0.4, 'rgba(255, 90, 20, ' + (gl * 0.7).toFixed(3) + ')');
    vg.addColorStop(1, 'rgba(255, 40, 0, 0)');
    ctx.fillStyle = vg;
    ctx.beginPath();
    ctx.arc(cx, cy - 22, even ? 46 : 26, 0, Math.PI * 2);
    ctx.fill();
    // smoke wisps / sparks
    for (let i = 0; i < (even ? 8 : 3); i++) {
      const life = (t * (even ? 1.4 : 0.6) + hash(x * 3 + y * 7 + i)) % 1;
      const px = cx + (hash(i * 5 + x) - 0.5) * 18 + Math.sin(life * 6 + i) * 4;
      const py = cy - 24 - life * (even ? 60 : 34);
      ctx.fillStyle = 'rgba(255, ' + Math.round(140 + hash(i) * 90) + ', 60, ' + (0.8 * (1 - life)).toFixed(3) + ')';
      ctx.fillRect(px, py, 2.5, 2.5);
    }
    ctx.globalCompositeOperation = 'source-over';
    this.badge(ctx, cx, cy + TH / 2 - 11, even ? '⚠ 回合末噴發 -1500' : '噴口 偶數回合噴發', even ? 'rgba(110, 16, 0, 0.92)' : 'rgba(50, 18, 8, 0.88)', even ? 'rgba(255, 220, 90, 1)' : 'rgba(255, 140, 70, 0.8)', even ? '#fff0b0' : '#ffc89a');
    ctx.restore();
  }

  /** 紅蓮滅界砲 telegraph: pulsing red hatched 5-tile cross with a warning label. */
  private drawCross(ctx: CanvasRenderingContext2D): void {
    const p = this.boss.pending;
    if (!p) return;
    const t = this.time;
    const pulse = 0.5 + 0.5 * Math.sin(t * 6);
    ctx.save();
    for (const [x, y] of p.tiles) {
      const [cx, cy] = tileToScreen(x, y);
      ctx.save();
      this.diamond(ctx, x, y, 2);
      ctx.fillStyle = 'rgba(255, 20, 20, ' + (0.28 + 0.22 * pulse).toFixed(3) + ')';
      ctx.fill();
      ctx.clip();
      ctx.strokeStyle = 'rgba(255, 90, 60, ' + (0.45 + 0.3 * pulse).toFixed(3) + ')';
      ctx.lineWidth = 3;
      const off = (t * 30) % 16;
      for (let k = -10; k < 10; k++) {
        ctx.beginPath();
        ctx.moveTo(cx - TW / 2 + k * 16 + off, cy + TH / 2);
        ctx.lineTo(cx - TW / 2 + k * 16 + off + TH, cy - TH / 2);
        ctx.stroke();
      }
      ctx.restore();
      this.diamond(ctx, x, y, 2);
      ctx.strokeStyle = 'rgba(255, 230, 200, ' + (0.6 + 0.4 * pulse).toFixed(3) + ')';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
    const [lx, ly] = tileToScreen(p.center[0], p.center[1]);
    ctx.font = '900 15px "Noto Sans TC", sans-serif';
    const label = '⚠ 紅蓮滅界砲 3,600';
    const w = ctx.measureText(label).width + 18;
    ctx.fillStyle = 'rgba(90, 0, 0, 0.9)';
    ctx.strokeStyle = 'rgba(255, 120, 90, ' + (0.7 + 0.3 * pulse).toFixed(3) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(lx - w / 2, ly - TH / 2 - 30, w, 24, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe0d0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, lx, ly - TH / 2 - 18);
    ctx.restore();
  }

  /** subtle amber link lines from 鐵壁・金剛 to the adjacent allies it covers (鐵壁陣線 -25%). */
  private drawBastionLinks(ctx: CanvasRenderingContext2D): void {
    const b = this.units.find((u) => u.id === 'bastion' && u.team === 'ally' && !u.dead);
    if (!b || b.moving) return;
    const [bx, by] = tileToScreen(b.px, b.py);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const u of this.units) {
      if (u === b || u.dead || u.team !== 'ally' || u.moving || this.dist(u, b) !== 1) continue;
      const [ux, uy] = tileToScreen(u.px, u.py);
      ctx.strokeStyle = 'rgba(255, 190, 80, ' + (0.35 + 0.15 * Math.sin(this.time * 3)).toFixed(3) + ')';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 6]);
      ctx.lineDashOffset = -this.time * 20;
      ctx.beginPath();
      ctx.moveTo(bx, by + 4);
      ctx.lineTo(ux, uy + 4);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  /** small status tags beside a unit: 破甲 shield-break, active spirits, 金剛掩護, 砲擊型. */
  private drawStatus(ctx: CanvasRenderingContext2D, u: Unit, cx: number, cy: number, bob: number): void {
    const st = this.st(u);
    const tags: [string, string, string, string][] = [];
    if (st.sureHit) tags.push(['必中', 'rgba(70, 10, 50, 0.9)', 'rgba(255, 140, 220, 0.95)', '#ffd0f0']);
    if (st.focus) tags.push(['集中', 'rgba(70, 10, 50, 0.9)', 'rgba(255, 140, 220, 0.95)', '#ffd0f0']);
    if (st.ironWall) tags.push(['鐵壁', 'rgba(70, 10, 50, 0.9)', 'rgba(255, 140, 220, 0.95)', '#ffd0f0']);
    if (st.accel) tags.push(['加速', 'rgba(70, 10, 50, 0.9)', 'rgba(255, 140, 220, 0.95)', '#ffd0f0']);
    if (this.bastionAdjacent(u)) tags.push(['掩護 -25%', 'rgba(60, 36, 0, 0.9)', 'rgba(255, 190, 80, 0.95)', '#ffe0a0']);
    if (u.badge) tags.push(['砲擊型', 'rgba(80, 26, 0, 0.9)', 'rgba(255, 150, 70, 0.95)', '#ffcf9a']);
    ctx.save();
    tags.forEach(([label, bg, bd, fg], i) => this.badge(ctx, cx - 62, cy - 86 + bob + i * 17, label, bg, bd, fg));
    if (st.armorBrokenTurn === this.turn && u.hp > 0) {
      // amber cracked-shield icon
      const sx = cx + 46;
      const sy = cy - 62 + bob;
      const pz = 1 + 0.08 * Math.sin(this.time * 8);
      ctx.translate(sx, sy);
      ctx.scale(pz, pz);
      ctx.shadowColor = '#ffb020';
      ctx.shadowBlur = 10;
      ctx.fillStyle = 'rgba(60, 30, 0, 0.92)';
      ctx.strokeStyle = '#ffc24a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(12, -9);
      ctx.lineTo(10, 5);
      ctx.lineTo(0, 14);
      ctx.lineTo(-10, 5);
      ctx.lineTo(-12, -9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#ffe9a0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-2, -13);
      ctx.lineTo(3, -4);
      ctx.lineTo(-3, 2);
      ctx.lineTo(2, 12);
      ctx.stroke();
      ctx.font = '800 10px "Noto Sans TC", sans-serif';
      ctx.fillStyle = '#ffc24a';
      ctx.textAlign = 'center';
      ctx.fillText('破甲', 0, 27);
    }
    ctx.restore();
  }

  /** volcano backdrop: lava glow from below and rising embers. */
  private drawEmbers(ctx: CanvasRenderingContext2D, W: number, H: number, t: number): void {
    const lg = ctx.createLinearGradient(0, H * 0.55, 0, H);
    lg.addColorStop(0, 'rgba(255, 60, 10, 0)');
    lg.addColorStop(1, 'rgba(255, 80, 20, ' + (0.16 + 0.05 * Math.sin(t * 1.3)).toFixed(3) + ')');
    ctx.fillStyle = lg;
    ctx.fillRect(0, H * 0.55, W, H * 0.45);
    for (let i = 0; i < 60; i++) {
      const sp = 20 + hash(i * 3.7) * 50;
      const life = ((t * sp) / H + hash(i * 1.3)) % 1;
      const px = hash(i * 5.1) * W + Math.sin(t * 0.8 + i) * 20;
      const py = H - life * H;
      const a = (1 - life) * (0.4 + hash(i * 2.9) * 0.5);
      ctx.fillStyle = 'rgba(255, ' + Math.round(120 + hash(i) * 110) + ', 50, ' + a.toFixed(3) + ')';
      ctx.fillRect(px, py, 2 + hash(i * 4.4) * 2, 2 + hash(i * 4.4) * 2);
    }
  }

  private drawAsteroid(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const [cx, cy] = tileToScreen(x, y);
    const seed = x * 13 + y * 7;
    ctx.save();
    // amber perimeter beacons on a dotted ring
    ctx.setLineDash([4, 6]);
    ctx.lineDashOffset = -this.time * 12;
    ctx.strokeStyle = 'rgba(255, 175, 70, 0.4)';
    ctx.lineWidth = 1.2;
    this.diamond(ctx, x, y, 9);
    ctx.stroke();
    ctx.setLineDash([]);
    const hw = TW / 2 - 9;
    const hh = TH / 2 - 9 * (TH / TW);
    const bpts: [number, number][] = [
      [cx, cy - hh],
      [cx + hw, cy],
      [cx, cy + hh],
      [cx - hw, cy],
    ];
    bpts.forEach(([px, py], i) => {
      const a = 0.35 + 0.65 * Math.max(0, Math.sin(this.time * 3 + i * 1.6 + seed));
      const g = ctx.createRadialGradient(px, py, 0, px, py, 9);
      g.addColorStop(0, 'rgba(255, 230, 160, ' + a.toFixed(3) + ')');
      g.addColorStop(0.4, 'rgba(255, 160, 50, ' + (a * 0.7).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(255, 120, 20, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(px - 9, py - 9, 18, 18);
    });
    // faceted rocks, lit from the upper left
    const LIGHT = -2.36;
    for (let i = 0; i < 4; i++) {
      const rx = cx + (hash(seed + i) - 0.5) * 66;
      const ry = cy + (hash(seed + i * 3) - 0.5) * 20 - 8 + Math.sin(this.time * 0.9 + i * 2 + seed) * 1.5;
      const r = i === 0 ? 21 : 9 + hash(seed + i * 5) * 9;
      const n = 8;
      const rot = this.time * 0.15 * (i % 2 ? 1 : -1) + seed;
      const verts: [number, number, number][] = [];
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + rot;
        const rr = r * (0.72 + hash(seed * 3 + i * 11 + k) * 0.42);
        verts.push([rx + Math.cos(a) * rr, ry + Math.sin(a) * rr * 0.8, a]);
      }
      const ccx = rx - r * 0.18;
      const ccy = ry - r * 0.22;
      for (let k = 0; k < n; k++) {
        const v0 = verts[k];
        const v1 = verts[(k + 1) % n];
        const mid = Math.atan2((v0[1] + v1[1]) / 2 - ry, (v0[0] + v1[0]) / 2 - rx);
        const l = 0.25 + 0.75 * Math.max(0, Math.cos(mid - LIGHT));
        const cr = Math.round(42 + 150 * l);
        const cg = Math.round(34 + 122 * l);
        const cb = Math.round(28 + 95 * l);
        ctx.fillStyle = 'rgb(' + cr + ', ' + cg + ', ' + cb + ')';
        ctx.beginPath();
        ctx.moveTo(ccx, ccy);
        ctx.lineTo(v0[0], v0[1]);
        ctx.lineTo(v1[0], v1[1]);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255, 215, 170, 0.3)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      verts.forEach((v, k) => (k ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1])));
      ctx.closePath();
      ctx.stroke();
    }
    this.badge(ctx, cx, cy + TH / 2 - 11, 'DEF+15% / EVD+15%', 'rgba(44, 28, 8, 0.88)', 'rgba(255, 190, 90, 0.9)', '#ffd890');
    ctx.restore();
  }

  private badge(ctx: CanvasRenderingContext2D, cx: number, cy: number, label: string, bg: string, border: string, fg: string): void {
    ctx.font = '700 10.5px ui-monospace, Menlo, Consolas, monospace';
    const w = ctx.measureText(label).width + 10;
    ctx.fillStyle = bg;
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(cx - w / 2, cy - 7.5, w, 15, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, cy + 0.5);
  }

  private drawRelay(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const [cx, cy] = tileToScreen(x, y);
    const t = this.time;
    ctx.save();
    this.diamond(ctx, x, y, 2);
    ctx.fillStyle = 'rgba(40, 230, 170, ' + (0.1 + 0.06 * Math.sin(t * 2.5)).toFixed(3) + ')';
    ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    // concentric holo rings expanding outwards
    for (let i = 0; i < 3; i++) {
      const ph = (t * 0.6 + i / 3) % 1;
      const R = 14 + ph * 46;
      ctx.strokeStyle = 'rgba(70, 255, 190, ' + (0.7 * (1 - ph)).toFixed(3) + ')';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(cx, cy, R, R * (TH / TW), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([10, 7]);
    ctx.lineDashOffset = -t * 30;
    ctx.strokeStyle = 'rgba(100, 240, 255, 0.75)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 52, 52 * (TH / TW), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // light column + floating relay beacon
    const by = cy - 40 + Math.sin(t * 2) * 4;
    const col = ctx.createLinearGradient(0, by, 0, cy);
    col.addColorStop(0, 'rgba(90, 255, 200, 0.5)');
    col.addColorStop(1, 'rgba(90, 255, 200, 0)');
    ctx.fillStyle = col;
    ctx.fillRect(cx - 3, by, 6, cy - by);
    const core = ctx.createRadialGradient(cx, by, 0, cx, by, 26);
    core.addColorStop(0, 'rgba(200, 255, 235, 0.9)');
    core.addColorStop(0.35, 'rgba(60, 255, 180, 0.45)');
    core.addColorStop(1, 'rgba(60, 255, 180, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, by, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    const sp = Math.cos(t * 1.6);
    const wx = 11 * Math.abs(sp) + 3;
    const left = ctx.createLinearGradient(cx - wx, by, cx, by);
    left.addColorStop(0, '#dfe8ee');
    left.addColorStop(1, '#7c8c98');
    ctx.fillStyle = left;
    ctx.beginPath();
    ctx.moveTo(cx, by - 17);
    ctx.lineTo(cx - wx, by);
    ctx.lineTo(cx, by + 17);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3e4c58';
    ctx.beginPath();
    ctx.moveTo(cx, by - 17);
    ctx.lineTo(cx + wx, by);
    ctx.lineTo(cx, by + 17);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 255, 210, 0.9)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - wx, by);
    ctx.lineTo(cx + wx, by);
    ctx.stroke();
    ctx.fillStyle = 'rgba(140, 255, 210, ' + (0.6 + 0.4 * Math.sin(t * 6)).toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(cx, by, 2.6, 0, Math.PI * 2);
    ctx.fill();
    this.badge(ctx, cx, cy + TH / 2 - 11, 'HP+10% / EN+25', 'rgba(4, 40, 32, 0.88)', 'rgba(90, 255, 190, 0.9)', '#9fffd8');
    ctx.restore();
  }

  private drawPath(ctx: CanvasRenderingContext2D, path: [number, number][]): void {
    const pts = path.map(([x, y]) => tileToScreen(x, y));
    const [sx, sy] = pts[0];
    const [ex, ey] = pts[pts.length - 1];
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const line = () => {
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    };
    ctx.shadowColor = '#3ad8ff';
    ctx.shadowBlur = 16;
    ctx.strokeStyle = 'rgba(60, 200, 255, 0.35)';
    ctx.lineWidth = 12;
    line();
    ctx.stroke();
    ctx.shadowBlur = 0;
    const g = ctx.createLinearGradient(sx, sy, ex, ey);
    g.addColorStop(0, 'rgba(110, 235, 255, 0.95)');
    g.addColorStop(1, 'rgba(255, 214, 90, 1)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 4.5;
    line();
    ctx.stroke();
    ctx.setLineDash([6, 12]);
    ctx.lineDashOffset = -this.time * 60;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 2;
    line();
    ctx.stroke();
    ctx.setLineDash([]);
    for (const [px, py] of pts.slice(1, -1)) {
      ctx.fillStyle = 'rgba(200, 245, 255, 0.95)';
      ctx.beginPath();
      ctx.arc(px, py, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // arrow head
    const [px2, py2] = pts[pts.length - 2];
    const ang = Math.atan2(ey - py2, ex - px2);
    ctx.translate(ex, ey);
    ctx.rotate(ang);
    ctx.shadowColor = '#ffc840';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#ffd65a';
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-12, -11);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, 11);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawBrackets(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const [cx, cy] = tileToScreen(x, y);
    const s = this.sel;
    const u = this.units.find((v) => !v.dead && v.x === x && v.y === y);
    const hostile = !!u && u.team === 'enemy';
    const col = hostile ? '255, 110, 110' : s && s.stage === 'move' ? '255, 225, 120' : '200, 245, 255';
    ctx.save();
    this.diamond(ctx, x, y, 3);
    ctx.strokeStyle = 'rgba(' + col + ', 0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.translate(cx, cy);
    ctx.scale(1, TH / TW);
    ctx.rotate(this.time * 1.4);
    const R = 50 * (1 + 0.06 * Math.sin(this.time * 6));
    ctx.strokeStyle = 'rgba(' + col + ', 0.95)';
    ctx.shadowColor = 'rgb(' + col + ')';
    ctx.shadowBlur = 10;
    ctx.lineWidth = 3.5;
    for (let k = 0; k < 4; k++) {
      ctx.save();
      ctx.rotate((k * Math.PI) / 2);
      ctx.beginPath();
      ctx.moveTo(R, R - 18);
      ctx.lineTo(R, R);
      ctx.lineTo(R - 18, R);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  private motes: { x: number; y: number; r: number; v: number; a: number }[] = Array.from({ length: 90 }, (_, i) => ({
    x: hash(i * 3.1) * 1280,
    y: hash(i * 5.7 + 2) * 720,
    r: 0.6 + hash(i * 1.9 + 4) * 1.8,
    v: 6 + hash(i * 2.3 + 8) * 16,
    a: 0.12 + hash(i * 4.1 + 1) * 0.35,
  }));

  private drawAtmosphere(ctx: CanvasRenderingContext2D, bx: number, by: number, bw: number, bh: number): void {
    const W = 1280;
    const H = 720;
    const t = this.time;
    ctx.save();
    // keep the backdrop a touch darker than the glowing grid
    const vg = ctx.createLinearGradient(0, 0, 0, H);
    vg.addColorStop(0, 'rgba(0, 6, 18, 0.32)');
    vg.addColorStop(0.5, 'rgba(0, 10, 26, 0.1)');
    vg.addColorStop(1, 'rgba(0, 6, 18, 0.4)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    if (this.stageId === 2) this.drawEmbers(ctx, W, H, t);
    else {
    // colony beacon pulse + blinking ring lights
    const colX = bx + bw * 0.215;
    const colY = by + bh * 0.265;
    const pa = 0.25 + 0.2 * Math.sin(t * 2.2);
    const cg = ctx.createRadialGradient(colX, colY, 0, colX, colY, 90);
    cg.addColorStop(0, 'rgba(255, 190, 110, ' + pa.toFixed(3) + ')');
    cg.addColorStop(0.5, 'rgba(120, 140, 255, ' + (pa * 0.35).toFixed(3) + ')');
    cg.addColorStop(1, 'rgba(80, 100, 255, 0)');
    ctx.fillStyle = cg;
    ctx.fillRect(colX - 90, colY - 90, 180, 180);
    const blinks: [number, number, number][] = [
      [0.075, 0.36, 0],
      [0.36, 0.13, 1.6],
      [0.24, 0.42, 3.1],
      [0.82, 0.22, 2.2],
    ];
    for (const [fx, fy, ph] of blinks) {
      const on = Math.max(0, Math.sin(t * 3 + ph));
      const px = bx + bw * fx;
      const py = by + bh * fy;
      const g = ctx.createRadialGradient(px, py, 0, px, py, 14);
      g.addColorStop(0, 'rgba(255, 120, 90, ' + (on * 0.95).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(255, 60, 40, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(px - 14, py - 14, 28, 28);
    }
    }
    // twinkling starlight
    for (let i = 0; i < 46; i++) {
      const px = hash(i * 7.3 + 11) * W;
      const py = hash(i * 9.1 + 3) * H * 0.75;
      const tw = Math.pow(Math.max(0, Math.sin(t * (0.8 + hash(i) * 1.6) + i * 2.1)), 4);
      if (tw < 0.05) continue;
      const sz = 1 + hash(i * 3.3) * 2.2;
      ctx.fillStyle = 'rgba(210, 230, 255, ' + (tw * 0.9).toFixed(3) + ')';
      ctx.fillRect(px - sz / 2, py - sz / 2, sz, sz);
      if (sz > 2.4) {
        ctx.fillStyle = 'rgba(190, 220, 255, ' + (tw * 0.5).toFixed(3) + ')';
        ctx.fillRect(px - sz * 3, py - 0.5, sz * 6, 1);
        ctx.fillRect(px - 0.5, py - sz * 3, 1, sz * 6);
      }
    }
    // drifting cosmic dust
    for (const m of this.motes) {
      const px = (((m.x + t * m.v) % (W + 20)) + W + 20) % (W + 20) - 10;
      const py = (((m.y - t * m.v * 0.25 + Math.sin(t * 0.4 + m.x) * 8) % H) + H) % H;
      ctx.fillStyle = (this.stageId === 2 ? 'rgba(255, 150, 80, ' : 'rgba(170, 210, 255, ') + m.a.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(px, py, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    // edge vignette so the tactical glass pops
    const rg = ctx.createRadialGradient(W / 2, H * 0.48, H * 0.32, W / 2, H * 0.5, W * 0.72);
    rg.addColorStop(0, 'rgba(0, 0, 0, 0)');
    rg.addColorStop(1, 'rgba(0, 2, 10, 0.72)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  private drawUnits(ctx: CanvasRenderingContext2D): void {
    const s = this.sel;
    const order = this.units.filter((u) => !u.gone).sort((a, b) => a.px + a.py - (b.px + b.py));
    for (const u of order) {
      const [cx, cy] = tileToScreen(u.px, u.py);
      const ally = u.team === 'ally';
      const isSel = !!s && s.unit === u;
      const healable = !!s && !!s.weapon && !!s.weapon.heal && s.stage === 'target' && ally && u !== s.unit && !u.dead && u.hp < u.maxHp && this.inRange(s.unit, u, s.weapon);
      const targetable = !!s && !!s.weapon && !s.weapon.heal && s.stage === 'target' && !ally && !u.dead && this.inRange(s.unit, u, s.weapon);
      const col = healable ? '60, 255, 150' : ally ? '58, 168, 255' : u.foe === 'inferno' ? '255, 96, 40' : u.boss ? '205, 80, 255' : '255, 70, 70';
      const fadeDead = u.dead ? clamp01(1 - this.fxAge(u) / 0.6) : 1;
      if (fadeDead <= 0) continue;
      ctx.save();
      ctx.globalAlpha = fadeDead;
      // team ring
      const pr = isSel || targetable || healable ? 1 + 0.12 * Math.sin(this.time * 8) : 1;
      ctx.lineWidth = isSel || targetable || healable ? 4 : 2.5;
      ctx.strokeStyle = 'rgba(' + col + ', 0.95)';
      ctx.shadowColor = 'rgb(' + col + ')';
      ctx.shadowBlur = isSel || targetable || healable ? 18 : 8;
      ctx.fillStyle = 'rgba(' + col + ', 0.16)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4, 46 * pr, 19 * pr, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      // thruster glow while moving
      if (u.moving) {
        ctx.fillStyle = 'rgba(120, 220, 255, 0.55)';
        ctx.beginPath();
        ctx.ellipse(cx + (ally ? 26 : -26), cy - 16, 26, 10, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      const img = this.imgs[u.sprite];
      const bob = Math.sin(this.time * 2.2 + u.px * 1.3 + u.py) * 5;
      {
        // zero-G thruster flare under the mecha
        const fc = u.sprite === 'azure' ? '90, 225, 255' : u.sprite === 'hero' ? '255, 196, 80' : u.sprite === 'bastion' ? '255, 186, 90' : u.sprite === 'obsidian' ? '215, 90, 255' : u.sprite === 'shadow' ? '70, 240, 255' : u.sprite === 'inferno' ? '255, 110, 40' : '255, 100, 50';
        const fl = (0.78 + 0.22 * hash(Math.floor(this.time * 24) + u.maxHp)) * (u.acted && !u.dead ? 0.45 : 1) * (u.moving ? 1.35 : 1);
        const fy = cy + 6 + bob;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const fg = ctx.createRadialGradient(cx, fy, 0, cx, fy, 36 * fl);
        fg.addColorStop(0, 'rgba(255, 255, 240, ' + (0.75 * fl).toFixed(3) + ')');
        fg.addColorStop(0.3, 'rgba(' + fc + ', ' + (0.55 * fl).toFixed(3) + ')');
        fg.addColorStop(1, 'rgba(' + fc + ', 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.ellipse(cx, fy, 36 * fl, 14 * fl, 0, 0, Math.PI * 2);
        ctx.fill();
        const cgr = ctx.createLinearGradient(cx, fy, cx, fy + 30 * fl);
        cgr.addColorStop(0, 'rgba(' + fc + ', 0.75)');
        cgr.addColorStop(1, 'rgba(' + fc + ', 0)');
        ctx.fillStyle = cgr;
        ctx.beginPath();
        ctx.moveTo(cx - 11, fy);
        ctx.lineTo(cx + 11, fy);
        ctx.lineTo(cx, fy + 30 * fl);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      const size = u.sprite === 'azure' ? 132 : u.sprite === 'obsidian' ? 146 : u.sprite === 'bastion' ? 134 : u.sprite === 'shadow' ? 128 : u.sprite === 'inferno' ? 156 : 122;
      if (u.boss && !u.dead) {
        // boss aura: violet (黑曜) / crimson (紅蓮, larger and flaring once awakened) rotating dashed ring + soft glow
        const inf = u.foe === 'inferno';
        const enr = inf && this.boss.enraged;
        const AR = enr ? 120 + 8 * Math.sin(this.time * 6) : 90;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const ag = ctx.createRadialGradient(cx, cy - 40, 10, cx, cy - 40, AR);
        ag.addColorStop(0, inf ? 'rgba(255, 80, 30, ' + (enr ? 0.45 : 0.28) + ')' : 'rgba(200, 80, 255, 0.28)');
        ag.addColorStop(1, inf ? 'rgba(200, 30, 0, 0)' : 'rgba(120, 30, 200, 0)');
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.arc(cx, cy - 40, AR, 0, Math.PI * 2);
        ctx.fill();
        ctx.setLineDash([10, 8]);
        ctx.lineDashOffset = -this.time * 30;
        ctx.strokeStyle = inf ? 'rgba(255, 150, 60, 0.9)' : 'rgba(220, 120, 255, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy + 4, 62 + 4 * Math.sin(this.time * 3), 26, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
      if (img && img.complete && img.naturalWidth) {
        const filt = [u.tint ?? '', u.acted && !u.dead ? 'grayscale(0.85) brightness(0.65)' : ''].filter(Boolean).join(' ');
        if (filt) ctx.filter = filt;
        ctx.drawImage(img, cx - size / 2, cy - size + 22 + bob, size, size);
        ctx.filter = 'none';
      }
      if (u.boss && !u.dead) {
        ctx.save();
        ctx.font = 'italic 900 15px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const bx = cx;
        const by = cy - size + 12 + bob;
        ctx.fillStyle = u.foe === 'inferno' ? 'rgba(70, 8, 0, 0.88)' : 'rgba(40, 0, 60, 0.85)';
        ctx.strokeStyle = u.foe === 'inferno' ? 'rgba(255, 190, 80, 0.95)' : 'rgba(230, 120, 255, 0.95)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(bx - 28, by - 10, 56, 20, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = u.foe === 'inferno' ? '#ffe2b0' : '#ffd6ff';
        ctx.fillText('BOSS', bx, by + 1);
        ctx.restore();
      }
      if (healable) {
        ctx.save();
        ctx.strokeStyle = 'rgba(80, 255, 160, 0.95)';
        ctx.shadowColor = '#30ff90';
        ctx.shadowBlur = 12;
        ctx.lineWidth = 3;
        const hy = cy - 60 + bob;
        const hs = 12 + 2 * Math.sin(this.time * 7);
        ctx.beginPath();
        ctx.moveTo(cx - hs, hy);
        ctx.lineTo(cx + hs, hy);
        ctx.moveTo(cx, hy - hs);
        ctx.lineTo(cx, hy + hs);
        ctx.stroke();
        ctx.restore();
      }
      if (targetable) {
        // pulsing red lock-on reticle
        ctx.save();
        ctx.translate(cx, cy - 46 + bob);
        const R = 40 + 4 * Math.sin(this.time * 7);
        ctx.strokeStyle = 'rgba(255, 70, 70, 0.95)';
        ctx.shadowColor = '#ff3030';
        ctx.shadowBlur = 12;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, R, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.rotate(this.time * 2.2);
        ctx.lineWidth = 3;
        for (let k = 0; k < 4; k++) {
          ctx.rotate(Math.PI / 2);
          ctx.beginPath();
          ctx.moveTo(R - 10, 0);
          ctx.lineTo(R + 12, 0);
          ctx.stroke();
        }
        ctx.restore();
      }
      // micro HP / EN bars
      const bw = 70;
      const bxx = cx - bw / 2;
      const byy = cy + 22;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
      ctx.fillRect(bxx - 2, byy - 2, bw + 4, ally ? 13 : 9);
      const hpP = u.hp / u.maxHp;
      ctx.fillStyle = hpP > 0.5 ? '#3cf07a' : hpP > 0.25 ? '#ffd23a' : '#ff4a3a';
      ctx.fillRect(bxx, byy, bw * hpP, 5);
      if (ally) {
        ctx.fillStyle = '#3ab4ff';
        ctx.fillRect(bxx, byy + 7, bw * (u.en / u.maxEn), 3);
      }
      ctx.font = '700 12px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = ally ? '#bfe6ff' : '#ffc0c0';
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.lineWidth = 3;
      ctx.strokeText(u.short, cx, byy + (ally ? 25 : 21));
      ctx.fillText(u.short, cx, byy + (ally ? 25 : 21));
      if (!u.dead) this.drawStatus(ctx, u, cx, cy, bob);
      if (u.acted && !u.dead) {
        ctx.fillStyle = 'rgba(30, 30, 30, 0.9)';
        ctx.strokeStyle = '#9aa';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(cx + 26, cy - 92, 44, 20, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#dde';
        ctx.font = '800 13px "Noto Sans TC", sans-serif';
        ctx.fillText('済', cx + 39, cy - 77);
        ctx.font = '700 9px sans-serif';
        ctx.fillText('ACT', cx + 58, cy - 78);
      }
      ctx.restore();
    }
  }

  private fxAge(u: Unit): number {
    const b = this.fx.find((f) => f.kind === 'boom' && f.x === u.x && f.y === u.y);
    return b ? b.age : 9;
  }

  private drawFx(ctx: CanvasRenderingContext2D): void {
    for (const f of this.fx) {
      const [cx, cy] = tileToScreen(f.x, f.y);
      const p = f.age / f.life;
      ctx.save();
      if (f.kind === 'popup') {
        ctx.globalAlpha = clamp01((1 - p) / 0.3);
        const sc = 0.6 + 0.4 * easeOut(f.age / 0.15);
        ctx.translate(cx, cy - 90 + (f.oy ?? 0) - easeOut(p) * 30);
        ctx.scale(sc, sc);
        ctx.font = 'italic 800 40px "Times New Roman", Georgia, serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 6;
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
        ctx.strokeText(f.text ?? '', 0, 0);
        ctx.fillStyle = f.color ?? '#fff';
        ctx.fillText(f.text ?? '', 0, 0);
      } else if (f.kind === 'boom') {
        ctx.globalCompositeOperation = 'lighter';
        const R = 30 + 110 * easeOut(p * 1.4);
        const g = ctx.createRadialGradient(cx, cy - 40, 0, cx, cy - 40, R);
        g.addColorStop(0, 'rgba(255, 255, 230, ' + (1 - p).toFixed(3) + ')');
        g.addColorStop(0.4, 'rgba(255, 160, 50, ' + (0.9 * (1 - p)).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(255, 60, 20, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy - 40, R, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 220, 160, ' + (1 - p).toFixed(3) + ')';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(cx, cy, R * 1.3, R * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        for (let i = 0; i < 18; i++) {
          const a = hash(i * 2.7) * Math.PI * 2;
          const d = R * (0.8 + hash(i) * 0.8);
          ctx.fillStyle = 'rgba(255, 200, 120, ' + (1 - p).toFixed(3) + ')';
          ctx.fillRect(cx + Math.cos(a) * d, cy - 40 + Math.sin(a) * d * 0.7, 3, 3);
        }
      } else if (f.kind === 'ring') {
        const R = (f.size ?? 80) * (0.15 + 0.85 * easeOut(p));
        const yy = cy + (f.oy ?? 0);
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(' + (f.color ?? '255, 200, 120') + ', ' + (1 - p).toFixed(3) + ')';
        ctx.lineWidth = 2 + 5 * (1 - p);
        ctx.beginPath();
        ctx.ellipse(cx, yy, R, R * 0.48, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 255, 255, ' + (0.8 * (1 - p)).toFixed(3) + ')';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(cx, yy, R * 0.7, R * 0.34, 0, 0, Math.PI * 2);
        ctx.stroke();
        if (p < 0.25) {
          const fg = ctx.createRadialGradient(cx, yy, 0, cx, yy, R * 0.8);
          fg.addColorStop(0, 'rgba(255, 255, 240, ' + (0.9 * (1 - p / 0.25)).toFixed(3) + ')');
          fg.addColorStop(1, 'rgba(255, 220, 160, 0)');
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.arc(cx, yy, R * 0.8, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (f.kind === 'spark') {
        const yy = cy + (f.oy ?? 0);
        const S = f.size ?? 80;
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        const seed = f.x * 31 + f.y * 17 + Math.floor(f.life * 100);
        for (let i = 0; i < 24; i++) {
          const a = hash(seed + i * 2.7) * Math.PI * 2;
          const sp = 0.45 + hash(seed + i * 1.3) * 0.75;
          const d = S * sp * easeOut(p);
          const d0 = Math.max(0, d - 16 * (1 - p));
          ctx.strokeStyle = 'rgba(' + (f.color ?? '255, 210, 140') + ', ' + (1 - p).toFixed(3) + ')';
          ctx.lineWidth = 2.2 * (1 - p) + 0.6;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * d0, yy + Math.sin(a) * d0 * 0.6);
          ctx.lineTo(cx + Math.cos(a) * d, yy + Math.sin(a) * d * 0.6);
          ctx.stroke();
        }
      } else if (f.kind === 'beam' && f.x2 !== undefined && f.y2 !== undefined) {
        const [tx, ty] = tileToScreen(f.x2, f.y2);
        const grow = clamp01(f.age / 0.12);
        const ex = cx + (tx - cx) * grow;
        const ey = cy - 50 + (ty - cy) * grow;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = clamp01((1 - p) / 0.4);
        ctx.lineCap = 'round';
        ctx.shadowColor = f.color ? 'rgb(' + f.color + ')' : '#ff3020';
        ctx.shadowBlur = 20;
        ctx.strokeStyle = f.color ? 'rgba(' + f.color + ', 0.8)' : 'rgba(255, 60, 40, 0.8)';
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 50);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 235, 220, 1)';
        ctx.lineWidth = 4;
        ctx.stroke();
        if (grow >= 1) {
          ctx.fillStyle = 'rgba(255, 200, 160, 0.9)';
          ctx.beginPath();
          ctx.arc(ex, ey, 18 + Math.sin(f.age * 60) * 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  private drawHud(ctx: CanvasRenderingContext2D): void {
    const allies = this.units.filter((u) => u.team === 'ally' && !u.dead).length;
    const enemies = this.units.filter((u) => u.team === 'enemy' && !u.dead).length;
    ctx.save();
    // top-left turn panel
    ctx.fillStyle = 'rgba(4, 12, 26, 0.82)';
    ctx.strokeStyle = 'rgba(90, 210, 255, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(14, 14);
    ctx.lineTo(372, 14);
    ctx.lineTo(352, 84);
    ctx.lineTo(14, 84);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.font = 'italic 800 30px "Times New Roman", Georgia, serif';
    ctx.fillStyle = '#e8f6ff';
    ctx.fillText('TURN ' + this.turn + (this.stage.turnLimit ? '/' + this.stage.turnLimit : ''), 28, 48);
    const ph = this.phase === 'enemy' ? 'ENEMY PHASE' : 'PLAYER PHASE';
    ctx.font = 'italic 800 20px "Times New Roman", Georgia, serif';
    ctx.fillStyle = this.phase === 'enemy' ? '#ff6a6a' : '#5ab8ff';
    ctx.fillText(ph, 160, 46);
    ctx.font = '700 15px "Noto Sans TC", sans-serif';
    ctx.fillStyle = '#9fd8ff';
    ctx.fillText('我軍 ' + allies, 28, 73);
    ctx.fillStyle = '#ff9a9a';
    ctx.fillText('敵軍 ' + enemies, 102, 73);
    ctx.fillStyle = 'rgba(200, 220, 240, 0.75)';
    ctx.font = '600 12px "Noto Sans TC", sans-serif';
    ctx.fillText(this.stage.location, 176, 73);
    // objective strip
    ctx.fillStyle = 'rgba(4, 12, 26, 0.78)';
    ctx.strokeStyle = this.boss.enraged ? 'rgba(255, 90, 40, 0.9)' : 'rgba(90, 210, 255, 0.55)';
    ctx.beginPath();
    ctx.roundRect(14, 90, 400, 24, 5);
    ctx.fill();
    ctx.stroke();
    ctx.font = '700 12.5px "Noto Sans TC", sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(this.stage.objectiveText + (this.boss.enraged ? '　⚠ 紅蓮 獄炎解放中' : ''), 24, 107);

    // bottom info panel
    const hu = this.hover ? this.units.find((u) => !u.dead && u.x === this.hover![0] && u.y === this.hover![1]) : undefined;
    const u = (this.sel && this.sel.unit) || hu;
    ctx.fillStyle = 'rgba(4, 12, 26, 0.84)';
    ctx.strokeStyle = 'rgba(90, 210, 255, 0.7)';
    ctx.beginPath();
    ctx.roundRect(14, 640, 1252, 66, 8);
    ctx.fill();
    ctx.stroke();
    let x0 = 26;
    if (u) {
      const img = this.imgs[u.portrait];
      if (img && img.complete && img.naturalWidth) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(22, 646, 68, 54);
        ctx.clip();
        ctx.drawImage(img, 22, 646, 68, 54);
        ctx.restore();
        ctx.strokeStyle = u.team === 'ally' ? '#3aa8ff' : '#ff4a4a';
        ctx.strokeRect(22, 646, 68, 54);
      }
      x0 = 102;
      ctx.font = '800 18px "Noto Sans TC", sans-serif';
      ctx.fillStyle = u.team === 'ally' ? '#bfe6ff' : '#ffc0c0';
      ctx.fillText(u.name, x0, 668);
      const nw = ctx.measureText(u.name).width;
      const pas = PASSIVES[u.id];
      if (pas || u.lavaImmune || u.tint) {
        ctx.font = '700 12px "Noto Sans TC", sans-serif';
        ctx.fillStyle = '#ffd27a';
        ctx.fillText(pas ? '【' + pas.name + '】' + pas.desc : u.lavaImmune ? '【熔岩之軀】免疫熔岩／噴口' + (this.boss.enraged ? '　獄炎解放：傷害+20% MOV4' : '') : '【砲擊型】射程 3-5', x0 + nw + 10, 667);
      }
      ctx.font = '600 12.5px "Noto Sans TC", sans-serif';
      ctx.fillStyle = '#d8e8f4';
      const ti = TERRAIN_INFO[this.terrainAt(u.x, u.y)];
      const info =
        'HP ' + u.hp + '/' + u.maxHp + (u.team === 'ally' ? '　EN ' + u.en + '/' + u.maxEn + '　SP ' + this.st(u).sp : '') + '　MOV ' + u.mov + '　地形 ' + ti.name + (u.team === 'enemy' ? '　射程 ' + u.eMin + '-' + u.eMax + '　攻擊 ' + (u.foe === 'inferno' ? '2700/2900' : u.eDmg) : '');
      ctx.fillText(info, x0, 692);
      x0 = 640;
    }
    ctx.font = '600 14px "Noto Sans TC", sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = u ? 'left' : 'left';
    const maxW = 1252 - (x0 - 14) - 14;
    const lines: string[] = [];
    let cur = '';
    for (const ch of this.lastLog) {
      if (ctx.measureText(cur + ch).width > maxW && cur) {
        lines.push(cur);
        cur = '';
      }
      cur += ch;
    }
    if (cur) lines.push(cur);
    if (lines.length <= 1) ctx.fillText(this.lastLog, x0, u ? 680 : 678);
    else {
      if (lines.length > 2) lines[1] = lines.slice(1).join('').slice(0, Math.max(0, lines[1].length - 1)) + '…';
      ctx.font = '600 13px "Noto Sans TC", sans-serif';
      ctx.fillText(lines[0], x0, 669);
      ctx.fillText(lines[1], x0, 691);
    }
    ctx.restore();
  }

  private drawBanner(ctx: CanvasRenderingContext2D): void {
    const b = this.banner!;
    const a = b.age;
    const inP = easeOut(a / 0.25);
    const outP = clamp01((a - 1.0) / 0.3);
    ctx.save();
    const y = 300;
    const h = 96;
    ctx.globalAlpha = 1 - outP;
    ctx.translate(-1280 * (1 - inP) + 1280 * outP * 0.6, 0);
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, 'rgba(0, 0, 0, 0.0)');
    g.addColorStop(0.2, 'rgba(0, 0, 0, 0.78)');
    g.addColorStop(0.8, 'rgba(0, 0, 0, 0.78)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, y, 1280, h);
    ctx.fillStyle = b.color;
    ctx.fillRect(0, y + 10, 1280, 3);
    ctx.fillRect(0, y + h - 13, 1280, 3);
    ctx.font = 'italic 800 64px "Times New Roman", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = b.color;
    ctx.shadowBlur = 24;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(b.text, 640, y + h / 2 + 2);
    ctx.shadowBlur = 0;
    ctx.font = '700 16px ui-monospace, Menlo, monospace';
    ctx.fillStyle = b.color;
    ctx.fillText(b.sub, 640, y + h - 26 + 12);
    ctx.restore();
  }
}
