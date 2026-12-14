import { AtkKey, FoeKey } from '../director/BattleDirector';

/**
 * 關卡資料（GPT 6.3 建議：把關卡、地形、出生點抽成純資料，TacticsBoard 只負責流程與渲染）。
 */

export type Team = 'ally' | 'enemy';
export type StageId = 1 | 2;

export interface Weapon {
  id: string;
  name: string;
  min: number;
  max: number;
  en: number;
  dmg: number;
  hit: number;
  atk?: AtkKey;
  ult?: boolean;
  /** support weapon (修理裝置): targets allies and restores this much HP */
  heal?: number;
}

export interface Unit {
  id: string;
  name: string;
  short: string;
  team: Team;
  sprite: string;
  portrait: string;
  hp: number;
  maxHp: number;
  en: number;
  maxEn: number;
  mov: number;
  x: number;
  y: number;
  px: number;
  py: number;
  acted: boolean;
  dead: boolean;
  gone: boolean;
  moving: boolean;
  weapons: Weapon[];
  eDmg: number;
  eMin: number;
  eMax: number;
  /** boss unit (aura + BOSS badge); foe = which boss defender clip set the cut-in uses */
  boss?: boolean;
  foe?: FoeKey;
  /** enemy weapon display name override (e.g. 砲擊型 熔核榴彈砲) */
  eName?: string;
  /** enemy hit chance (default 65) */
  eHit?: number;
  /** canvas filter for tinted sprite variants (砲擊型赫鴉) + small badge */
  tint?: string;
  badge?: string;
  /** immune to lava / vent damage (獄炎霸王・紅蓮) */
  lavaImmune?: boolean;
}

/** Terrain codes: . plain, A asteroid cover, S supply relay, R volcanic ridge, L lava flow, V magma vent */
export type Terrain = 'plain' | 'asteroid' | 'relay' | 'ridge' | 'lava' | 'vent';
const T_CODE: Record<string, Terrain> = { '.': 'plain', A: 'asteroid', S: 'relay', R: 'ridge', L: 'lava', V: 'vent' };

export interface TerrainInfo {
  name: string;
  /** damage taken multiplier */
  def: number;
  /** attacker hit chance penalty (points) */
  evade: number;
  /** movement cost */
  cost: number;
  desc: string;
}

export const TERRAIN_INFO: Record<Terrain, TerrainInfo> = {
  plain: { name: '宇宙', def: 1, evade: 0, cost: 1, desc: '無加成' },
  asteroid: { name: '小行星帶', def: 0.85, evade: 15, cost: 1, desc: '防+15% 迴+15%' },
  relay: { name: '補給浮標', def: 1, evade: 0, cost: 1, desc: '我方回合開始 HP+10% EN+25' },
  ridge: { name: '火山岩脊', def: 0.8, evade: 10, cost: 1, desc: '受傷 -20%／敵命中 -10%' },
  lava: { name: '熔岩流', def: 1, evade: 0, cost: 2, desc: '移動消耗 2／回合結束 -800 HP' },
  vent: { name: '熔岩噴口', def: 1, evade: 0, cost: 1, desc: '偶數回合結束噴發 1,500 傷害' },
};

export interface UnitSpawn {
  id: string;
  template: string;
  x: number;
  y: number;
  name?: string;
  short?: string;
}

export type Objective = { kind: 'annihilate' } | { kind: 'defeatBoss'; bossId: string };

export interface StageDef {
  id: StageId;
  title: string;
  short: string;
  location: string;
  bg: string;
  terrain: readonly string[];
  units: readonly UnitSpawn[];
  objective: Objective;
  turnLimit?: number;
  rank: { s: number; a: number };
  objectiveText: string;
}

export const COLS = 10;
export const ROWS = 6;

type Template = Omit<Unit, 'id' | 'x' | 'y' | 'px' | 'py' | 'acted' | 'dead' | 'gone' | 'moving'>;
const E0 = { eDmg: 0, eMin: 0, eMax: 0 };

export const TEMPLATES: Record<string, Template> = {
  danyue: {
    ...E0, name: '斷嶽', short: '斷嶽', team: 'ally', sprite: 'hero', portrait: 'p_danyue', hp: 8500, maxHp: 8500, en: 150, maxEn: 150, mov: 4,
    weapons: [
      { id: 'slash', name: '疾風突進斬', min: 1, max: 2, en: 15, dmg: 2100, hit: 92, atk: 'slash' },
      { id: 'wave', name: '月牙真空刃', min: 2, max: 4, en: 10, dmg: 1450, hit: 88, atk: 'wave' },
      { id: 'ult', name: '【必殺】鋼魂斷嶽斬', min: 1, max: 2, en: 50, dmg: 4800, hit: 98, ult: true },
    ],
  },
  azure: {
    ...E0, name: '蒼穹零式', short: '蒼穹', team: 'ally', sprite: 'azure', portrait: 'p_azure', hp: 6800, maxHp: 6800, en: 140, maxEn: 140, mov: 5,
    weapons: [
      { id: 'beam', name: '高能狙擊光束', min: 3, max: 6, en: 18, dmg: 2350, hit: 94, atk: 'beam' },
      { id: 'missile', name: '微型飛彈齊射', min: 2, max: 5, en: 12, dmg: 1900, hit: 90, atk: 'missile' },
    ],
  },
  bastion: {
    ...E0, name: '鐵壁・金剛', short: '金剛', team: 'ally', sprite: 'bastion', portrait: 'p_bastion', hp: 10200, maxHp: 10200, en: 160, maxEn: 160, mov: 3,
    weapons: [
      { id: 'railgun', name: '雙聯磁軌轟擊', min: 2, max: 4, en: 20, dmg: 2250, hit: 90, atk: 'railgun' },
      { id: 'repair', name: '修補奈米光束', min: 1, max: 3, en: 25, dmg: 0, hit: 100, heal: 3000 },
    ],
  },
  shadow: {
    ...E0, name: '疾風・影刃', short: '影刃', team: 'ally', sprite: 'shadow', portrait: 'p_shadow', hp: 6800, maxHp: 6800, en: 130, maxEn: 130, mov: 5,
    weapons: [
      { id: 'dualslash', name: '幻影雙刃斬', min: 1, max: 2, en: 15, dmg: 2300, hit: 95, atk: 'dualslash' },
      { id: 'shuriken', name: '電磁手裏劍連射', min: 2, max: 4, en: 20, dmg: 1700, hit: 90, atk: 'shuriken' },
    ],
  },
  obsidian: { name: '暗影魔導機・黑曜', short: '黑曜', team: 'enemy', sprite: 'obsidian', portrait: 'p_obsidian', hp: 11800, maxHp: 11800, en: 200, maxEn: 200, mov: 3, weapons: [], eDmg: 2600, eMin: 1, eMax: 4, boss: true, foe: 'obsidian' },
  inferno: { name: '獄炎霸王・紅蓮', short: '紅蓮', team: 'enemy', sprite: 'inferno', portrait: 'p_inferno', hp: 15000, maxHp: 15000, en: 220, maxEn: 220, mov: 3, weapons: [], eDmg: 2700, eMin: 1, eMax: 4, eHit: 75, boss: true, foe: 'inferno', lavaImmune: true },
  captain: { name: '赫鴉・改 隊長機', short: '隊長機', team: 'enemy', sprite: 'enemy', portrait: 'p_enemy', hp: 7800, maxHp: 7800, en: 0, maxEn: 0, mov: 3, weapons: [], eDmg: 1450, eMin: 1, eMax: 3 },
  raven: { name: '赫鴉・改', short: '赫鴉', team: 'enemy', sprite: 'enemy', portrait: 'p_enemy', hp: 4600, maxHp: 4600, en: 0, maxEn: 0, mov: 3, weapons: [], eDmg: 1150, eMin: 1, eMax: 3 },
  artillery: {
    name: '赫鴉・改（砲擊型）', short: '砲擊型', team: 'enemy', sprite: 'enemy', portrait: 'p_enemy', hp: 5200, maxHp: 5200, en: 0, maxEn: 0, mov: 2, weapons: [],
    eDmg: 1800, eMin: 3, eMax: 5, eHit: 70, eName: '熔核榴彈砲', tint: 'sepia(0.55) saturate(2.6) hue-rotate(-12deg) brightness(1.12)', badge: '砲',
  },
};

export const STAGES: Record<StageId, StageDef> = {
  1: {
    id: 1,
    title: '第 1 關：衛星軌域迎擊戰',
    short: '第1關',
    location: '宙域・地球軌道',
    bg: 'bg_colony',
    terrain: [
      '.......A..',
      '....A.....',
      '....S.A...',
      '...A......',
      '.....AS...',
      '..........',
    ],
    units: [
      { id: 'danyue', template: 'danyue', x: 8, y: 2 },
      { id: 'azure', template: 'azure', x: 9, y: 4 },
      { id: 'bastion', template: 'bastion', x: 9, y: 1 },
      { id: 'boss', template: 'obsidian', x: 0, y: 3 },
      { id: 'e1', template: 'captain', x: 1, y: 2 },
      { id: 'e2', template: 'raven', x: 2, y: 0, name: '赫鴉・改 02', short: '02' },
      { id: 'e3', template: 'raven', x: 1, y: 4, name: '赫鴉・改 03', short: '03' },
    ],
    objective: { kind: 'annihilate' },
    rank: { s: 4, a: 6 },
    objectiveText: '勝利條件：殲滅全部敵機',
  },
  2: {
    id: 2,
    title: '第 2 關：赤紅熔岩要塞決戰',
    short: '第2關',
    location: '火星軌域・熔岩要塞',
    bg: 'bg_volcano',
    terrain: [
      '...R..V...',
      '....V.R...',
      '...L......',
      '...L.V.R..',
      '..R.......',
      '....V.R...',
    ],
    units: [
      { id: 'shadow', template: 'shadow', x: 8, y: 0 },
      { id: 'azure', template: 'azure', x: 9, y: 1 },
      { id: 'danyue', template: 'danyue', x: 8, y: 3 },
      { id: 'bastion', template: 'bastion', x: 9, y: 4 },
      { id: 'boss', template: 'inferno', x: 1, y: 2 },
      { id: 'e1', template: 'captain', x: 2, y: 3 },
      { id: 'e2', template: 'raven', x: 3, y: 1, name: '赫鴉・改 02', short: '02' },
      { id: 'e3', template: 'raven', x: 5, y: 4, name: '赫鴉・改 03', short: '03' },
      { id: 'art', template: 'artillery', x: 3, y: 5 },
    ],
    objective: { kind: 'defeatBoss', bossId: 'boss' },
    turnLimit: 8,
    rank: { s: 4, a: 6 },
    objectiveText: '勝利條件：8 回合內擊墜 獄炎霸王・紅蓮',
  },
};

export function terrainGrid(stage: StageDef): Terrain[][] {
  const rows = stage.terrain;
  if (rows.length !== ROWS || rows.some((r) => r.length !== COLS)) throw new Error('bad terrain size for stage ' + stage.id);
  // x-major grid: grid[x][y]
  const g: Terrain[][] = [];
  for (let x = 0; x < COLS; x++) {
    g.push([]);
    for (let y = 0; y < ROWS; y++) g[x].push(T_CODE[rows[y][x]] ?? 'plain');
  }
  return g;
}

export function makeUnits(stage: StageDef): Unit[] {
  const seen = new Set<string>();
  return stage.units.map((sp) => {
    const t = TEMPLATES[sp.template];
    if (!t) throw new Error('unknown template ' + sp.template);
    const k = sp.x + ',' + sp.y;
    if (seen.has(k) || sp.x < 0 || sp.y < 0 || sp.x >= COLS || sp.y >= ROWS) throw new Error('bad spawn ' + sp.id);
    seen.add(k);
    return {
      ...structuredClone(t),
      id: sp.id,
      name: sp.name ?? t.name,
      short: sp.short ?? t.short,
      x: sp.x,
      y: sp.y,
      px: sp.x,
      py: sp.y,
      acted: false,
      dead: false,
      gone: false,
      moving: false,
    };
  });
}
