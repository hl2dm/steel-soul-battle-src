import { StageDef, StageId } from './StageDefs';

/**
 * 戰役紀錄：通關評價（S/A/B，依回合數）存在 localStorage；讀寫失敗時退回記憶體紀錄。
 */

export type Rank = 'S' | 'A' | 'B';

export interface StageRecord {
  cleared: boolean;
  bestTurns: number;
  bestRank: Rank;
}

export interface CampaignSave {
  version: 1;
  records: Partial<Record<StageId, StageRecord>>;
}

const SAVE_KEY = 'steelSoul.campaign.v1';
let memory: CampaignSave = { version: 1, records: {} };

export function getRank(stage: StageDef, turns: number): Rank {
  if (turns <= stage.rank.s) return 'S';
  if (turns <= stage.rank.a) return 'A';
  return 'B';
}

export function loadSave(): CampaignSave {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const v = JSON.parse(raw) as CampaignSave;
      if (v && v.version === 1 && v.records) memory = v;
    }
  } catch {
    /* keep the in-memory record */
  }
  return memory;
}

const RANK_ORDER: Record<Rank, number> = { S: 3, A: 2, B: 1 };

/** Store a clear; returns the rank and whether it is a new best. */
export function recordClear(stage: StageDef, turns: number): { rank: Rank; best: boolean } {
  const save = loadSave();
  const rank = getRank(stage, turns);
  const prev = save.records[stage.id];
  const best = !prev || turns < prev.bestTurns;
  save.records[stage.id] = {
    cleared: true,
    bestTurns: prev ? Math.min(prev.bestTurns, turns) : turns,
    bestRank: prev && RANK_ORDER[prev.bestRank] > RANK_ORDER[rank] ? prev.bestRank : rank,
  };
  memory = save;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    /* ignore */
  }
  return { rank, best };
}
