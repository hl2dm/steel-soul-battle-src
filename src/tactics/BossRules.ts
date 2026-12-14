import { Unit } from './StageDefs';

/**
 * 頭目規則：獄炎霸王・紅蓮 Phase 2「獄炎解放」與預警十字砲「紅蓮滅界砲」。
 */

export interface Pending {
  tiles: [number, number][];
  center: [number, number];
  damage: number;
}

export interface BossState {
  enraged: boolean;
  pending: Pending | null;
  /** the boss fired the cross cannon during the current enemy phase */
  firedThisPhase: boolean;
}

export const CROSS_DAMAGE = 3600;
export const CROSS_RANGE = 6;

export function freshBoss(): BossState {
  return { enraged: false, pending: null, firedThisPhase: false };
}

/** Phase 2 triggers once the boss drops below 50% HP (and is still alive). */
export function shouldAwaken(boss: Unit, st: BossState): boolean {
  return boss.foe === 'inferno' && !boss.dead && boss.hp > 0 && boss.hp * 2 < boss.maxHp && !st.enraged;
}

export function crossTiles(cx: number, cy: number, inBoard: (x: number, y: number) => boolean): [number, number][] {
  return ([
    [cx, cy],
    [cx + 1, cy],
    [cx - 1, cy],
    [cx, cy + 1],
    [cx, cy - 1],
  ] as [number, number][]).filter(([x, y]) => inBoard(x, y));
}

/** Pick the cross centre hitting the most allies (ties: the most damaged group, then a stable order). */
export function pickCross(boss: Unit, allies: Unit[], cols: number, rows: number): Pending | null {
  const inBoard = (x: number, y: number) => x >= 0 && y >= 0 && x < cols && y < rows;
  let best: { score: number; c: [number, number] } | null = null;
  for (let x = 0; x < cols; x++)
    for (let y = 0; y < rows; y++) {
      if (Math.abs(x - boss.x) + Math.abs(y - boss.y) > CROSS_RANGE) continue;
      const tiles = crossTiles(x, y, inBoard);
      const hit = allies.filter((a) => !a.dead && tiles.some(([tx, ty]) => tx === a.x && ty === a.y));
      if (!hit.length) continue;
      const score = hit.length * 100 + hit.reduce((s, a) => s + (1 - a.hp / a.maxHp) * 20, 0) - (x * 0.01 + y * 0.001);
      if (!best || score > best.score) best = { score, c: [x, y] };
    }
  if (!best) {
    const alive = allies.filter((a) => !a.dead);
    if (!alive.length) return null;
    const near = alive.reduce((b, a) => (Math.abs(a.x - boss.x) + Math.abs(a.y - boss.y) < Math.abs(b.x - boss.x) + Math.abs(b.y - boss.y) ? a : b), alive[0]);
    best = { score: 0, c: [near.x, near.y] };
  }
  return { center: best.c, tiles: crossTiles(best.c[0], best.c[1], inBoard), damage: CROSS_DAMAGE };
}
