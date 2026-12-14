import { Unit, Weapon } from './StageDefs';

/**
 * 戰鬥規則：四機固有能力、精神指令與共用的傷害／命中修正（預覽與實際結算共用同一套計算）。
 */

export type SpiritId = 'sureHit' | 'guts' | 'focus' | 'ironWall' | 'accel';

export interface SpiritDef {
  id: SpiritId;
  name: string;
  sp: number;
  desc: string;
}

export const SPIRITS: Record<SpiritId, SpiritDef> = {
  sureHit: { id: 'sureHit', name: '必中', sp: 15, desc: '本回合攻擊命中率 100%' },
  guts: { id: 'guts', name: '根性', sp: 20, desc: '立即回復最大 HP 的 30%' },
  focus: { id: 'focus', name: '集中', sp: 15, desc: '命中 +30%、敵方命中 -30%（至下個我方回合）' },
  ironWall: { id: 'ironWall', name: '鐵壁', sp: 20, desc: '受到傷害 -50%（至下個我方回合）' },
  accel: { id: 'accel', name: '加速', sp: 15, desc: '本回合 MOV +2（移動前使用）' },
};

export const PILOT_SPIRITS: Record<string, SpiritId[]> = {
  danyue: ['sureHit', 'guts'],
  azure: ['focus', 'sureHit'],
  bastion: ['ironWall', 'guts'],
  shadow: ['accel', 'focus'],
};

export const START_SP = 40;

export interface PassiveInfo {
  name: string;
  desc: string;
}

export const PASSIVES: Record<string, PassiveInfo> = {
  danyue: { name: '一刀兩斷', desc: '近戰對 HP ≤50% 目標傷害 +25%' },
  azure: { name: '精密鎖定', desc: '狙擊光束命中施加「破甲」：本回合受傷 +20%、格擋率 -20%' },
  bastion: { name: '鐵壁陣線', desc: '相鄰我方受到傷害 -25%' },
  shadow: { name: '殘影脫離', desc: '幻影雙刃斬後可再移動 2 格；迴避 +20%' },
};

export interface UnitState {
  sp: number;
  /** spirits used this player turn */
  used: SpiritId[];
  sureHit: boolean;
  focus: boolean;
  ironWall: boolean;
  accel: boolean;
  /** 破甲: valid while equal to the current turn (player phase) */
  armorBrokenTurn: number;
}

export function freshState(): UnitState {
  return { sp: START_SP, used: [], sureHit: false, focus: false, ironWall: false, accel: false, armorBrokenTurn: -1 };
}

export interface Mod {
  label: string;
  mult: number;
}

const MELEE = new Set(['slash', 'ult']);

/** Damage multipliers when an ally attacks an enemy (terrain handled separately). */
export function allyAttackMods(a: Unit, w: Weapon, t: Unit, tState: UnitState | undefined, turn: number): Mod[] {
  const mods: Mod[] = [];
  if (a.id === 'danyue' && MELEE.has(w.id) && t.hp <= t.maxHp * 0.5) mods.push({ label: '一刀兩斷 +25%', mult: 1.25 });
  if (tState && tState.armorBrokenTurn === turn) mods.push({ label: '破甲 +20%', mult: 1.2 });
  return mods;
}

/** Damage multipliers when an enemy attacks an ally. */
export function enemyAttackMods(e: Unit, enraged: boolean, t: Unit, tState: UnitState | undefined, bastionAdjacent: boolean): Mod[] {
  const mods: Mod[] = [];
  if (e.boss && enraged) mods.push({ label: '獄炎解放 +20%', mult: 1.2 });
  if (bastionAdjacent) mods.push({ label: '鐵壁陣線 -25%', mult: 0.75 });
  if (tState && tState.ironWall) mods.push({ label: '鐵壁 -50%', mult: 0.5 });
  return mods;
}

export function product(mods: Mod[]): number {
  return mods.reduce((p, m) => p * m.mult, 1);
}

export function clampHit(v: number): number {
  return Math.max(5, Math.min(100, Math.round(v)));
}

/** Ally -> enemy hit chance. */
export function allyHitChance(w: Weapon, terrainEvade: number, aState: UnitState | undefined): number {
  if (aState && aState.sureHit) return 100;
  return clampHit(w.hit - terrainEvade + (aState && aState.focus ? 30 : 0));
}

/** Enemy -> ally hit chance. */
export function enemyHitChance(e: Unit, t: Unit, terrainEvade: number, tState: UnitState | undefined): number {
  let h = (e.eHit ?? 65) - terrainEvade;
  if (t.id === 'shadow') h -= 20;
  if (tState && tState.focus) h -= 30;
  return clampHit(h);
}

/** Guard chance of a defending ally / enemy. */
export function guardChance(t: Unit, tState: UnitState | undefined, turn: number): number {
  let g = t.id === 'bastion' ? 0.5 : t.id === 'shadow' ? 0.1 : 0.2;
  if (tState && tState.armorBrokenTurn === turn) g = Math.max(0, g - 0.2);
  return g;
}
