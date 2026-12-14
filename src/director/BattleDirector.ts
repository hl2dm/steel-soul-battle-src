import { SfxId, BattleAudio } from '../audio/BattleAudio';
import {
  DIALOGUE_TOP_Y,
  DialogueHudState,
  drawCriticalPopup,
  drawDialogueHud,
  drawDualTopHuds,
  DualTopHudState,
  PortraitFx,
  STAGE_W,
} from '../engine/HudRenderer';
import { GeneratedArt, buildBasePortraits, buildRoarPortraitFromCutin } from '../sprites/FallbackArt';

export interface ShotMeta {
  index: number;
  start: number;
  end: number;
  actLabel: string;
  label: string;
}

export const BATTLE_SHOTS: ShotMeta[] = [
  { index: 1, start: 0.0, end: 5.6, actLabel: '二頭身進場', label: '左右飛入・對峙蓄力' },
  { index: 2, start: 5.6, end: 9.2, actLabel: '二頭身出招', label: '蓄力→瞬步突進→命中定格' },
  { index: 3, start: 9.2, end: 10.2, actLabel: '黑畫面轉場', label: '快門收合切入必殺動畫' },
  { index: 4, start: 10.2, end: 17.5, actLabel: '必殺動畫①', label: '駕駛員怒吼・太刀解放・金瞳覺醒' },
  { index: 5, start: 17.5, end: 22.4, actLabel: '必殺動畫②', label: '擎刀升空' },
  { index: 6, start: 22.4, end: 27.2, actLabel: '必殺動畫③', label: '白光柱・巨刃擎天' },
  { index: 7, start: 27.2, end: 30.2, actLabel: '必殺動畫④', label: '原畫線稿・鬼神咆哮' },
  { index: 8, start: 30.2, end: 38.6, actLabel: '必殺動畫⑤', label: '巨刃斬裂 CRITICAL 37190' },
  { index: 9, start: 38.6, end: 39.7, actLabel: '黑畫面返場', label: '白閃收黑切回二頭身戰場' },
  { index: 10, start: 39.7, end: 52.0, actLabel: '二頭身擊破', label: '敵機一刀兩斷大爆炸＆血振納刀' },
];

export const TOTAL_DURATION = 52.0;

const VIEW_H = DIALOGUE_TOP_Y + 4;
// Unified 2-head-tall SD scale. These match the composited first/last keyframes,
// so a generated SD clip can take over from the procedural stage without a jump.
const SD_SIZE = 286;
const SD_Y = 286;
const SD_ENEMY_X = 305;
const SD_PLAYER_X = 975;

const ACT1_FLYIN_START = 0.2; // both units fly in from the screen edges
const ACT1_CLIP_A_START = 3.4; // stand-off -> charge
const ACT5_SHEATHE_START = 5.3; // local time in act 5: chiburi + sheathing clip
const ACT1_CLIP_B_START = 5.6; // dash slash
const ACT5_CLIP_START = 0.5;
const ACT1_HIT_TIME = 7.9; // when the slash lands in the dash clip
const ACT5_START = 39.7;
const SAKUGA_CUTS = [10.2, 11.4, 15.9, 17.5, 22.4, 27.2, 30.2];

export type VideoVersion = 'grok' | 'seedance';

/** All asset URLs are relative so the build works under any sub-path (e.g. GitHub Pages /repo/). */
const asset = (url: string): string => './' + url.replace(/^\.?\//, '');

interface SyncItem {
  key: string;
  tStart: number;
  tEnd: number;
  vStart: number;
  vEnd: number;
  holdUntil?: number;
}

const VIDEO_KEYS = [
  'vid_sdn_0_flyin',
  'vid_sdn_1_charge',
  'vid_sdn_2_slash',
  'vid_01g_blade_assembly',
  'vid_03e_eyes_awaken',
  'vid_03g_takeoff',
  'vid_03h_pillar_ascent',
  'vid_04_genga_impact_roar',
  'vid_05_colossal_cleave',
  'vid_sdn_4_explode',
  'vid_sdn_5_sheathe',
];

/**
 * Sync table for the Grok Imagine clips (all 6 s, 24 fps). Timeline slots are the same as the
 * Seedance version; only the source windows (vStart/vEnd) differ, chosen from the real action
 * timing of each Grok clip (e.g. the slash lands at v=2.9s -> aligned to ACT1_HIT_TIME 7.9s).
 */
const GROK_SYNC: SyncItem[] = [
  { key: 'vid_sdn_0_flyin', tStart: ACT1_FLYIN_START, tEnd: ACT1_CLIP_A_START, vStart: 0.0, vEnd: 3.2 },
  { key: 'vid_sdn_1_charge', tStart: ACT1_CLIP_A_START, tEnd: ACT1_CLIP_B_START, vStart: 2.0, vEnd: 4.2 },
  { key: 'vid_sdn_2_slash', tStart: ACT1_CLIP_B_START, tEnd: 9.2, vStart: 0.6, vEnd: 4.2, holdUntil: 9.5 },
  { key: 'vid_01g_blade_assembly', tStart: 11.4, tEnd: 15.9, vStart: 0.0, vEnd: 4.5 },
  { key: 'vid_03e_eyes_awaken', tStart: 15.9, tEnd: 17.5, vStart: 0.6, vEnd: 3.2 },
  { key: 'vid_03g_takeoff', tStart: 17.5, tEnd: 22.4, vStart: 0.0, vEnd: 5.2 },
  { key: 'vid_03h_pillar_ascent', tStart: 22.4, tEnd: 27.2, vStart: 0.6, vEnd: 5.95 },
  { key: 'vid_04_genga_impact_roar', tStart: 27.2, tEnd: 30.0, vStart: 0.3, vEnd: 4.3 },
  { key: 'vid_05_colossal_cleave', tStart: 30.2, tEnd: 37.9, vStart: 0.0, vEnd: 6.0, holdUntil: 38.6 },
  { key: 'vid_sdn_4_explode', tStart: ACT5_START + ACT5_CLIP_START, tEnd: ACT5_START + ACT5_SHEATHE_START, vStart: 0.0, vEnd: 4.8 },
  { key: 'vid_sdn_5_sheathe', tStart: ACT5_START + ACT5_SHEATHE_START, tEnd: ACT5_START + ACT5_SHEATHE_START + 6.0, vStart: 0.0, vEnd: 6.0, holdUntil: TOTAL_DURATION + 1 },
];

const SEEDANCE_SYNC: SyncItem[] = [
  { key: 'vid_sdn_0_flyin', tStart: ACT1_FLYIN_START, tEnd: ACT1_CLIP_A_START, vStart: 0.0, vEnd: 3.8 },
  { key: 'vid_sdn_1_charge', tStart: ACT1_CLIP_A_START, tEnd: ACT1_CLIP_B_START, vStart: 2.3, vEnd: 5.0 },
  { key: 'vid_sdn_2_slash', tStart: ACT1_CLIP_B_START, tEnd: 9.2, vStart: 1.0, vEnd: 4.0, holdUntil: 9.5 },
  { key: 'vid_01g_blade_assembly', tStart: 11.4, tEnd: 15.9, vStart: 0.0, vEnd: 5.0 },
  { key: 'vid_03e_eyes_awaken', tStart: 15.9, tEnd: 17.5, vStart: 0.0, vEnd: 2.2 },
  { key: 'vid_03g_takeoff', tStart: 17.5, tEnd: 22.4, vStart: 0.0, vEnd: 5.0 },
  { key: 'vid_03_light_pillar', tStart: 22.4, tEnd: 27.2, vStart: 0.0, vEnd: 5.0 },
  { key: 'vid_03h_pillar_ascent', tStart: 22.4, tEnd: 27.2, vStart: 0.0, vEnd: 5.0 },
  { key: 'vid_04_genga_impact_roar', tStart: 27.2, tEnd: 30.0, vStart: 0.0, vEnd: 4.0 },
  { key: 'vid_05_colossal_cleave', tStart: 30.2, tEnd: 37.9, vStart: 0.0, vEnd: 6.0, holdUntil: 38.6 },
  { key: 'vid_sdn_4_explode', tStart: ACT5_START + ACT5_CLIP_START, tEnd: ACT5_START + ACT5_SHEATHE_START, vStart: 0.0, vEnd: 4.8 },
  { key: 'vid_sdn_5_sheathe', tStart: ACT5_START + ACT5_SHEATHE_START, tEnd: ACT5_START + ACT5_SHEATHE_START + 6.0, vStart: 0.0, vEnd: 6.0, holdUntil: TOTAL_DURATION + 1 },
];

interface AssetManifest {
  canvasWebUrl?: string;
  images?: Record<string, string>;
  videos?: Record<string, string>;
}

interface SfxCue {
  time: number;
  sfx: SfxId;
  /** Played even when the generated clips supply their own soundtrack. */
  always?: boolean;
}

/** Generated voice lines (public/voice/<id>.mp3), fired at these times. */
const VOICE_CUES: { time: number; id: string }[] = [
  { time: 1.7, id: 'v01' },
  { time: 4.0, id: 'v02' },
  { time: 10.5, id: 'v03' },
  { time: 15.9, id: 'v04' },
  { time: 22.9, id: 'v05' },
  { time: 25.8, id: 'v06' },
  { time: 27.6, id: 'v07' },
  { time: 32.2, id: 'e01' },
  { time: 39.9, id: 'e02' },
  { time: 48.0, id: 'v10' },
];

/** Voice lines for the modular N+M cut-ins: attacker shout when the pilot box opens, enemy reaction at impact. */
/** 斷嶽 (凱) lines are cut from his original voice clips (v04-v06); 赫鴉・改 mob lines all go through the helmet-radio filter. */
const MOD_ATK_VOICE: Record<AtkKey, string> = { slash: 'danyue_slash', wave: 'danyue_wave', beam: 'azure_beam', missile: 'azure_missile', rifle: 'enemy_rifle', rush: 'enemy_rush', railgun: 'bastion_railgun', gravity: 'obsidian_gravity', funnel: 'obsidian_funnel', dualslash: 'shadow_slash', shuriken: 'shadow_shuriken', cannon: 'inferno_cannon', axe: 'inferno_axe' };
/** Ally reaction lines when the enemy mob attacks (defender = 斷嶽 / 蒼穹零式). */
const ALLY_DEF_VOICE: Record<AllyKey, Record<DefKey, string>> = {
  danyue: { hit: 'danyue_hit_taken', guard: 'danyue_guard', evade: 'danyue_evade' },
  azure: { hit: 'azure_hit_taken', guard: 'azure_guard', evade: 'azure_evade' },
  bastion: { hit: 'bastion_hit_taken', guard: 'bastion_guard', evade: 'bastion_guard' },
  shadow: { hit: 'shadow_hit_taken', guard: 'shadow_guard', evade: 'shadow_guard' },
};
const OBS_DEF_VOICE: Record<DefKey, string> = { hit: 'obsidian_hit_taken', guard: 'obsidian_guard', evade: 'obsidian_guard' };
const INF_DEF_VOICE: Record<DefKey, string> = { hit: 'inferno_hit_taken', guard: 'inferno_guard', evade: 'inferno_guard' };
function defVoiceFor(c: ModCombo): string {
  if (c.enemyAtk) return ALLY_DEF_VOICE[c.tgt][c.defKey];
  return c.foe === 'obsidian' ? OBS_DEF_VOICE[c.defKey] : c.foe === 'inferno' ? INF_DEF_VOICE[c.defKey] : MOD_DEF_VOICE[c.defKey];
}
const MOD_DEF_VOICE: Record<DefKey, string> = { hit: 'enemy_hit', guard: 'enemy_guard', evade: 'enemy_evade' };
/** Clip lengths (s) so the enemy line never cuts the attacker's shout short. */
export const VOICE_LEN: Record<string, number> = {
  v01: 2.180,
  v10: 3.820,
  e01: 2.620,
  e02: 5.110,
  azure_victory: 1.985,
  danyue_slash: 1.698,
  danyue_wave: 0.810,
  danyue_hit_taken: 1.045,
  danyue_guard: 1.437,
  danyue_evade: 1.228,
  azure_beam: 2.090,
  azure_missile: 1.567,
  azure_hit_taken: 1.045,
  azure_guard: 1.437,
  azure_evade: 1.097,
  enemy_rifle: 1.881,
  enemy_rush: 1.541,
  enemy_hit: 1.228,
  enemy_guard: 1.019,
  enemy_evade: 0.418,
  bastion_railgun: 1.959,
  bastion_repair: 1.829,
  bastion_hit_taken: 1.489,
  bastion_guard: 1.280,
  obsidian_gravity: 1.959,
  obsidian_funnel: 1.646,
  obsidian_hit_taken: 1.228,
  obsidian_guard: 1.567,
  shadow_slash: 1.881,
  shadow_shuriken: 1.776,
  shadow_hit_taken: 1.254,
  shadow_guard: 1.254,
  inferno_cannon: 2.011,
  inferno_axe: 1.907,
  inferno_hit_taken: 1.489,
  inferno_guard: 1.411,
  inferno_awaken: 3.004,
};
export const EXTRA_VOICES = ['v01', 'v10', 'e01', 'e02', 'azure_victory', 'danyue_slash', 'danyue_wave', 'danyue_hit_taken', 'danyue_guard', 'danyue_evade', 'azure_beam', 'azure_missile', 'azure_hit_taken', 'azure_guard', 'azure_evade', 'enemy_rifle', 'enemy_rush', 'enemy_hit', 'enemy_guard', 'enemy_evade', 'bastion_railgun', 'bastion_repair', 'bastion_hit_taken', 'bastion_guard', 'obsidian_gravity', 'obsidian_funnel', 'obsidian_hit_taken', 'obsidian_guard', 'shadow_slash', 'shadow_shuriken', 'shadow_hit_taken', 'shadow_guard', 'inferno_cannon', 'inferno_axe', 'inferno_hit_taken', 'inferno_guard', 'inferno_awaken'];

const SFX_CUES: SfxCue[] = [
  { time: 0.3, sfx: 'golden_eruption' },
  { time: 1.7, sfx: 'golden_eruption' },
  { time: 2.7, sfx: 'katana_gleam' },
  { time: 4.2, sfx: 'blade_extend' },
  { time: 7.9, sfx: 'cutin_slash' },
  { time: 10.25, sfx: 'cutin_slash', always: true },
  { time: 11.6, sfx: 'blade_extend' },
  { time: 16.0, sfx: 'eye_glint' },
  { time: 17.6, sfx: 'golden_eruption' },
  { time: 20.3, sfx: 'light_pillar' },
  { time: 22.5, sfx: 'katana_gleam' },
  { time: 25.0, sfx: 'cutin_slash' },
  { time: 27.25, sfx: 'genga_roar' },
  { time: 30.4, sfx: 'colossal_cleave' },
  { time: 31.25, sfx: 'critical_ring', always: true },
  { time: 34.4, sfx: 'golden_eruption' },
  { time: 40.3, sfx: 'katana_gleam' },
  { time: 42.0, sfx: 'grand_explosion' },
  { time: 45.2, sfx: 'cutin_slash' },
  { time: 49.3, sfx: 'arm_cross' },
  { time: 49.35, sfx: 'katana_gleam' },
];

type PortraitKey = 'calm' | 'smirk' | 'roar' | 'grit' | 'awaken' | 'charge' | 'serene' | 'enemy' | 'azure' | 'bastion' | 'obsidian' | 'shadow' | 'inferno' | 'none';

interface ScriptLine {
  start: number;
  speaker: string;
  faction: 'ally' | 'enemy';
  lines: string[];
  portrait: PortraitKey;
  fx: PortraitFx;
}

const PILOT = '凱';
const HERO_UNIT = '斷嶽';
const ENEMY_UNIT = '赫鴉・改';

const SCRIPT: ScriptLine[] = [
  { start: 0.0, speaker: PILOT, faction: 'ally', lines: ['“ ………… ”'], portrait: 'calm', fx: 'calm' },
  { start: 1.7, speaker: PILOT, faction: 'ally', lines: ['“ 『斷嶽』，出陣。 ”'], portrait: 'smirk', fx: 'smirk' },
  {
    start: 4.0,
    speaker: PILOT,
    faction: 'ally',
    lines: ['“ 我乃雷堂・凱！', '   此刃之前，沒有劈不開的鐵壁！！ ”'],
    portrait: 'roar',
    fx: 'roar',
  },
  { start: 9.2, speaker: '', faction: 'ally', lines: [], portrait: 'none', fx: 'calm' },
  { start: 10.2, speaker: PILOT, faction: 'ally', lines: ['“ 破城太刀，解放——！！ ”'], portrait: 'roar', fx: 'roar' },
  {
    start: 15.9,
    speaker: PILOT,
    faction: 'ally',
    lines: ['“ 呼吸、間合、殺氣——', '   全部收進這一刀！！ ”'],
    portrait: 'awaken',
    fx: 'awaken',
  },
  { start: 22.9, speaker: PILOT, faction: 'ally', lines: ['“ 喔喔喔喔喔喔！！ ”'], portrait: 'charge', fx: 'grit' },
  { start: 25.8, speaker: PILOT, faction: 'ally', lines: ['“ 奧義——！！ ”'], portrait: 'grit', fx: 'grit' },
  { start: 27.6, speaker: PILOT, faction: 'ally', lines: ['“ 天・裂！！！！ ”'], portrait: 'roar', fx: 'roar' },
  {
    start: 32.2,
    speaker: ENEMY_UNIT,
    faction: 'enemy',
    lines: ['“ 裝、裝甲整個被劈開了……！？ ”'],
    portrait: 'enemy',
    fx: 'enemy_hit',
  },
  { start: 38.6, speaker: '', faction: 'ally', lines: [], portrait: 'none', fx: 'calm' },
  {
    start: 39.7,
    speaker: ENEMY_UNIT,
    faction: 'enemy',
    lines: ['“ 機體要解體了——！！ ”'],
    portrait: 'enemy',
    fx: 'enemy_dying',
  },
  { start: 45.0, speaker: PILOT, faction: 'ally', lines: ['“ ………… ”'], portrait: 'calm', fx: 'calm' },
  { start: 48.0, speaker: PILOT, faction: 'ally', lines: ['“ 刀已歸鞘。', '   ——下一個。 ”'], portrait: 'serene', fx: 'calm' },
];


// ===========================================================================
// MODULAR SKILL MODE (N+M) — one solo ATTACKER clip per skill + one solo DEFENDER clip per reaction.
// Any attack can be chained to any reaction: hard cut + canvas VFX matched to the attack.
// ===========================================================================
export type SkillMode = 'ult' | 'modular';
export type AtkKey = 'slash' | 'wave' | 'beam' | 'missile' | 'rifle' | 'rush' | 'railgun' | 'gravity' | 'funnel' | 'dualslash' | 'shuriken' | 'cannon' | 'axe';
export type UnitKey = 'danyue' | 'azure' | 'enemy' | 'bastion' | 'obsidian' | 'shadow' | 'inferno';
/** Ally units that can be the defender of an enemy mob attack. */
export type AllyKey = 'danyue' | 'azure' | 'bastion' | 'shadow';
/** Enemy defender when an ally attacks: the 赫鴉・改 mob or the boss 暗影魔導機・黑曜. */
export type FoeKey = 'mob' | 'obsidian' | 'inferno';
const OBS_PILOT = '黑曜指揮官';
const OBS_UNIT = '暗影魔導機・黑曜';
const INF_PILOT = '紅蓮將軍';
const INF_UNIT = '獄炎霸王・紅蓮';
/** enemy units that are bosses (cut-in badge 敵軍頭目, boss defender clips) */
const isBossUnit = (u: UnitKey): boolean => u === 'obsidian' || u === 'inferno';

export interface UnitInfo {
  name: string;
  pilot: string;
  hp: number;
  en: number;
  maxEn: number;
  morale: number;
  atks: AtkKey[];
}

/** Playable units for the modular mode. Only 斷嶽 has an ultimate (?mode=ult); 蒼穹零式 has none. */
export const MOD_UNITS: Record<UnitKey, UnitInfo> = {
  danyue: { name: '斷嶽', pilot: '凱', hp: 13250, en: 304, maxEn: 510, morale: 145, atks: ['slash', 'wave'] },
  azure: { name: '蒼穹零式', pilot: '澪', hp: 6800, en: 140, maxEn: 140, morale: 120, atks: ['beam', 'missile'] },
  enemy: { name: '赫鴉・改', pilot: '赫鴉・改', hp: 7800, en: 295, maxEn: 295, morale: 110, atks: ['rifle', 'rush'] },
  bastion: { name: '鐵壁・金剛', pilot: '巴隆', hp: 10200, en: 160, maxEn: 160, morale: 115, atks: ['railgun'] },
  obsidian: { name: '暗影魔導機・黑曜', pilot: '黑曜指揮官', hp: 11800, en: 200, maxEn: 200, morale: 130, atks: ['gravity', 'funnel'] },
  shadow: { name: '疾風・影刃', pilot: '蓮', hp: 6800, en: 130, maxEn: 130, morale: 125, atks: ['dualslash', 'shuriken'] },
  inferno: { name: '獄炎霸王・紅蓮', pilot: '紅蓮將軍', hp: 15000, en: 220, maxEn: 220, morale: 140, atks: ['cannon', 'axe'] },
};
export type DefKey = 'hit' | 'guard' | 'evade';

interface AtkClip {
  unit: UnitKey;
  key: string;
  title: string;
  tag: string;
  /** source window of the solo attacker clip (vCut = natural exit / peak, where we hard-cut) */
  vStart: number;
  vCut: number;
  enCost: number;
  dmg: number;
  guardDmg: number;
  line: string;
  portrait: PortraitKey;
  fx: PortraitFx;
}

interface DefClip {
  key: string;
  label: string;
  /** source window of the solo defender clip; vImpact = measured reaction moment */
  vStart: number;
  vImpact: number;
  vEnd: number;
  /** where the attack lands on the 1280x504 stage */
  x: number;
  y: number;
  /** playback rate of the window (0.5 = slow idle sway used for guard / evade with a single hit clip) */
  rate?: number;
}

const MOD_ATK: Record<AtkKey, AtkClip> = {
  // atk_hero_slash: thrusters charge 0-2.0s, white-streak lunge 2.2s, katana arc fills frame 2.6-3.0s
  slash: { unit: 'danyue', key: 'atk_hero_slash', title: '疾風突進斬', tag: '①', vStart: 0.8, vCut: 3.0, enCost: 15, dmg: 2100, guardDmg: 650, line: '“ 喔喔喔喔——！！ ”', portrait: 'grit', fx: 'grit' },
  // atk_hero_wave: crescent forms 1.4s, grows and leaves the left edge at ~2.3s
  wave: { unit: 'danyue', key: 'atk_hero_wave', title: '月牙真空刃', tag: '②', vStart: 0.5, vCut: 2.3, enCost: 10, dmg: 1450, guardDmg: 450, line: '“ 奧義——！ ”', portrait: 'calm', fx: 'calm' },
  // atk_azure_beam: charge ring 1.85-3.35s, full beam fires ~3.6s and crosses the left edge by ~3.85s
  beam: { unit: 'azure', key: 'atk_azure_beam', title: '高能狙擊光束', tag: '①', vStart: 1.6, vCut: 3.85, enCost: 18, dmg: 2350, guardDmg: 720, line: '“ 鎖定完畢！高出力光束，發射！ ”', portrait: 'azure', fx: 'calm' },
  // atk_azure_missile: launch 0.8s, salvo fills the frame 1.2-1.8s, trails exit left ~2.0s
  // atk_enemy_rifle: 赫鴉・改 faces right, crimson muzzle bursts 0.75-3.0s; hard cut between bursts at 2.3s
  rifle: { unit: 'enemy', key: 'atk_enemy_rifle', title: '赤紅粒子步槍', tag: '①', vStart: 0.15, vCut: 2.3, enCost: 0, dmg: 1150, guardDmg: 350, line: '“ 目標捕捉！開火！ ”', portrait: 'enemy', fx: 'calm' },
  // atk_enemy_rush: plasma blade ignites 0.5-0.75s, full-speed dash left -> right from 1.0s
  rush: { unit: 'enemy', key: 'atk_enemy_rush', title: '紅蓮電漿突刺', tag: '②', vStart: 0.2, vCut: 2.3, enCost: 0, dmg: 1450, guardDmg: 440, line: '“ 別想逃！斬！ ”', portrait: 'enemy', fx: 'calm' },
  missile: { unit: 'azure', key: 'atk_azure_missile', title: '微型飛彈齊射', tag: '②', vStart: 0.3, vCut: 2.0, enCost: 12, dmg: 1900, guardDmg: 580, line: '“ 全彈齊射！別想逃！ ”', portrait: 'azure', fx: 'calm' },
  // atk_bastion_railgun: 鐵壁・金剛 faces left, twin barrels level 1.5s, muzzle flashes 2.4-5.0s; cut at the peak 4.4s
  railgun: { unit: 'bastion', key: 'atk_bastion_railgun', title: '雙聯磁軌轟擊', tag: '①', vStart: 1.6, vCut: 4.4, enCost: 20, dmg: 2250, guardDmg: 690, line: '“ 雙聯磁軌砲，給我轟！ ”', portrait: 'bastion', fx: 'grit' },
  // atk_obsidian_gravity: boss faces right, core charges 3.0-4.2s, violet gravity beam fires right 4.5-5.6s
  gravity: { unit: 'obsidian', key: 'atk_obsidian_gravity', title: '暗物質重力砲', tag: '①', vStart: 2.4, vCut: 5.4, enCost: 0, dmg: 2600, guardDmg: 800, line: '“ 沉入黑暗的重力吧！重力砲！ ”', portrait: 'obsidian', fx: 'calm' },
  // same clip, early window: the funnel pods spread out around the boss 0.2-2.6s
  funnel: { unit: 'obsidian', key: 'atk_obsidian_gravity', title: '浮游感應砲齊射', tag: '②', vStart: 0.2, vCut: 2.6, enCost: 0, dmg: 1800, guardDmg: 560, line: '“ 浮游砲展開！你無處可逃！ ”', portrait: 'obsidian', fx: 'calm' },
  // atk_shadow_dash: 疾風・影刃 faces left; twin blades flare 1.0-2.0s, phantom dash crosses the frame 3.6-4.6s (cut at the exit)
  dualslash: { unit: 'shadow', key: 'atk_shadow_dash', title: '幻影雙刃斬', tag: '①', vStart: 1.0, vCut: 4.6, enCost: 15, dmg: 2300, guardDmg: 700, line: '“ 看穿了…幻影雙刃斬！ ”', portrait: 'shadow', fx: 'grit' },
  // same clip, opening window: wrist launchers spin up 0.1-2.6s
  shuriken: { unit: 'shadow', key: 'atk_shadow_dash', title: '電磁手裏劍連射', tag: '②', vStart: 0.1, vCut: 2.6, enCost: 20, dmg: 1700, guardDmg: 520, line: '“ 休想逃！電磁手裏劍！ ”', portrait: 'shadow', fx: 'calm' },
  // atk_inferno_flare: 紅蓮 faces right; chest core charges 1.8-3.6s, molten flare peaks 4.2-4.8s
  cannon: { unit: 'inferno', key: 'atk_inferno_flare', title: '紅蓮熔岩砲', tag: '①', vStart: 1.8, vCut: 4.8, enCost: 0, dmg: 2700, guardDmg: 830, line: '“ 燒盡一切！紅蓮熔岩砲！ ”', portrait: 'inferno', fx: 'calm' },
  // same clip, early window: the great axe is raised in a blaze 0.0-2.2s
  axe: { unit: 'inferno', key: 'atk_inferno_flare', title: '獄炎霸王斧', tag: '②', vStart: 0.0, vCut: 2.2, enCost: 0, dmg: 2900, guardDmg: 890, line: '“ 粉碎吧！獄炎霸王斧！ ”', portrait: 'inferno', fx: 'calm' },
};

/**
 * Ally defender clips for enemy mob attacks (heroes on the right facing left, hit from the left).
 * def_danyue_hit: idle 0-1.2s, grey streak 1.25s, impact flash + sparks 1.5s, recoil and smoke to ~3.0s, settles by 4.1s.
 * def_azure_hit: idle 0-1.5s, impact sparks 1.65-1.8s, shock ring 2.0s, second spark 2.25s, smoke, recovers ~3.3s.
 * Guard / evade reuse the idle lead-in at half speed; the Canvas shield / afterimage dodge owns the reaction.
 */
const ALLY_DEF: Record<AllyKey, Record<DefKey, DefClip>> = {
  danyue: {
    hit: { key: 'def_danyue_hit', label: '受擊硬直', vStart: 1.42, vImpact: 1.5, vEnd: 4.15, x: 790, y: 190 },
    guard: { key: 'def_danyue_hit', label: '能量護盾', vStart: 0.05, vImpact: 0.4, vEnd: 1.2, x: 790, y: 190, rate: 0.5 },
    evade: { key: 'def_danyue_hit', label: '殘影閃避', vStart: 0.05, vImpact: 0.4, vEnd: 1.2, x: 790, y: 190, rate: 0.5 },
  },
  azure: {
    hit: { key: 'def_azure_hit', label: '受擊硬直', vStart: 1.55, vImpact: 1.65, vEnd: 4.0, x: 800, y: 185 },
    guard: { key: 'def_azure_hit', label: '能量護盾', vStart: 0.1, vImpact: 0.45, vEnd: 1.5, x: 800, y: 185, rate: 0.5 },
    evade: { key: 'def_azure_hit', label: '殘影閃避', vStart: 0.1, vImpact: 0.45, vEnd: 1.5, x: 800, y: 185, rate: 0.5 },
  },
  // def_bastion_hit: idle 0-1.6s, shield impact flash 1.95s, shock ring + smoke to ~4s, settles by 5.6s
  bastion: {
    hit: { key: 'def_bastion_hit', label: '受擊硬直', vStart: 1.6, vImpact: 1.95, vEnd: 5.6, x: 760, y: 190 },
    guard: { key: 'def_bastion_hit', label: '要塞護盾', vStart: 0.1, vImpact: 0.45, vEnd: 1.5, x: 760, y: 190, rate: 0.5 },
    evade: { key: 'def_bastion_hit', label: '殘影閃避', vStart: 0.1, vImpact: 0.45, vEnd: 1.5, x: 760, y: 190, rate: 0.5 },
  },
  // def_shadow_hit: idle 0-0.6s, impact sparks 1.0s, recoil to ~3.0s; its own phantom side-dash 2.7-4.9s is the evade
  shadow: {
    hit: { key: 'def_shadow_hit', label: '受擊硬直', vStart: 0.6, vImpact: 1.0, vEnd: 3.0, x: 760, y: 200 },
    guard: { key: 'def_shadow_hit', label: '雙刃格擋', vStart: 0.05, vImpact: 0.35, vEnd: 0.85, x: 760, y: 200, rate: 0.25 },
    evade: { key: 'def_shadow_hit', label: '幻影迴避', vStart: 2.7, vImpact: 3.0, vEnd: 4.9, x: 760, y: 200 },
  },
};

function allyReactLine(tgt: AllyKey, d: DefKey): string {
  // bastion lines match bastion_hit_taken / bastion_guard (the guard line also covers a dodge)
  if (tgt === 'bastion') return d === 'hit' ? '“ 唔…這身裝甲你休想貫穿！ ”' : '“ 這就是鐵壁的守護！ ”';
  // shadow lines match shadow_hit_taken / shadow_guard (the guard line also covers the dodge)
  if (tgt === 'shadow') return d === 'hit' ? '“ 嘖…判斷失誤了嗎！ ”' : '“ 太慢了！那是殘影！ ”';
  if (tgt === 'azure') return d === 'hit' ? '“ 唔！我還能戰！ ”' : d === 'guard' ? '“ 護盾展開！擋下來！ ”' : '“ 看穿了！迴避！ ”';
  return d === 'hit' ? '“ 唔…！這種程度哪傷得了我！ ”' : d === 'guard' ? '“ 太天真了！我接下了！ ”' : '“ 太慢了！看穿了！ ”';
}

const MOD_DEF: Record<DefKey, DefClip> = {
  // def_enemy_hit (clean, beam-free): faint smoke streak 0.8-0.95s, shock ring + sparks + recoil peak 1.0-1.1s,
  // camera push-in, steadies ~1.5s, idle sway after. We cut in at 0.98s so the weapon VFX owns the impact.
  hit: { key: 'def_enemy_hit', label: '受擊硬直', vStart: 0.98, vImpact: 1.02, vEnd: 4.98, x: 490, y: 240 },
  // def_enemy_guard: shield up 0.7-0.9s, first deflection spark 1.1s, second burst 1.9s, shield drops ~5.0s
  guard: { key: 'def_enemy_guard', label: '護盾格擋', vStart: 0.8, vImpact: 1.1, vEnd: 4.8, x: 900, y: 215 },
  // def_enemy_evade: thrusters ignite 1.2s, dodge burst 1.4s, peak 1.6-1.8s, back in place ~3.0s
  evade: { key: 'def_enemy_evade', label: '噴射閃避', vStart: 1.0, vImpact: 1.4, vEnd: 5.0, x: 300, y: 225 },
};

/**
 * Boss 暗影魔導機・黑曜 as the defender. def_obsidian_hit: idle 0-1.0s, smoke + flash 1.0-2.1s, shock rings 2.5-3.5s,
 * drifts back by 5.0s. Guard / evade reuse the idle lead-in in slow motion; the Canvas barrier / phase-blink owns the reaction.
 */
const OBS_DEF: Record<DefKey, DefClip> = {
  hit: { key: 'def_obsidian_hit', label: '受擊硬直', vStart: 1.1, vImpact: 1.45, vEnd: 5.0, x: 500, y: 220 },
  guard: { key: 'def_obsidian_hit', label: '暗物質障壁', vStart: 0.05, vImpact: 0.3, vEnd: 0.98, x: 470, y: 230, rate: 0.35 },
  evade: { key: 'def_obsidian_hit', label: '相位瞬移', vStart: 0.05, vImpact: 0.3, vEnd: 0.98, x: 470, y: 230, rate: 0.35 },
};

/** matches obsidian_hit_taken / obsidian_guard (the guard line also covers the phase-blink dodge) */
function obsidianLine(d: DefKey): string {
  return d === 'hit' ? '“ 嘖…有兩下子嘛，你這傢伙！ ”' : '“ 沒用的！這道障壁破不了！ ”';
}

/**
 * Boss 獄炎霸王・紅蓮 as the defender. def_inferno_hit: idle 0-0.5s, molten impact 0.95s, armour sparks + smoke to ~3.6s.
 * Guard / evade reuse the idle lead-in in slow motion; the Canvas crimson heat-barrier / flame-blink owns the reaction.
 */
const INF_DEF: Record<DefKey, DefClip> = {
  hit: { key: 'def_inferno_hit', label: '受擊硬直', vStart: 0.5, vImpact: 0.95, vEnd: 3.6, x: 420, y: 220 },
  guard: { key: 'def_inferno_hit', label: '熔岩裝甲', vStart: 0.0, vImpact: 0.3, vEnd: 0.75, x: 420, y: 230, rate: 0.3 },
  evade: { key: 'def_inferno_hit', label: '炎影瞬移', vStart: 0.0, vImpact: 0.3, vEnd: 0.75, x: 420, y: 230, rate: 0.3 },
};

/** matches inferno_hit_taken / inferno_guard */
function infernoLine(d: DefKey): string {
  return d === 'hit' ? '“ 唔…區區螻蟻，竟敢放肆！ ”' : '“ 哈哈哈！就這點程度嗎！ ”';
}

const SKILL_HP_FROM = 7800;

function modEnemyLine(_a: AtkKey, d: DefKey): string {
  // matches the radio lines enemy_hit / enemy_guard / enemy_evade
  if (d === 'hit') return '“ 嘎啊——被擊中了！ ”';
  if (d === 'guard') return '“ 哼，擋下了！ ”';
  return '“ 太慢了！ ”';
}

interface ModCombo {
  /** enemy mob attacking an ally (clips and HUD roles reversed) */
  enemyAtk: boolean;
  tgt: AllyKey;
  foe: FoeKey;
  atkKey: AtkKey;
  defKey: DefKey;
  atk: AtkClip;
  def: DefClip;
  p1: number;
  impactT: number;
  total: number;
  dmgShown: number;
  /** damage events relative to the impact moment (missile hit = 5 staggered hits) */
  hits: { rel: number; dmg: number }[];
  unit: UnitInfo;
  script: ScriptLine[];
  shots: ShotMeta[];
}

function buildCombo(a: AtkKey, d: DefKey, tgt: AllyKey = 'danyue', foe: FoeKey = 'mob'): ModCombo {
  const atk = MOD_ATK[a];
  const enemyAtk = atk.unit === 'enemy' || isBossUnit(atk.unit);
  const def = enemyAtk ? ALLY_DEF[tgt][d] : foe === 'obsidian' ? OBS_DEF[d] : foe === 'inferno' ? INF_DEF[d] : MOD_DEF[d];
  const rate = def.rate ?? 1;
  const p1 = Number((atk.vCut - atk.vStart).toFixed(2));
  const impactT = Number((p1 + (def.vImpact - def.vStart) / rate).toFixed(2));
  const total = Number((p1 + (def.vEnd - def.vStart) / rate).toFixed(2));
  const dmgShown = d === 'hit' ? atk.dmg : d === 'guard' ? atk.guardDmg : 0;
  const settle = Math.min(total - 0.5, impactT + 1.2);
  const hits =
    d === 'evade'
      ? []
      : a === 'missile' && d === 'hit'
        ? [0, 0.12, 0.24, 0.36, 0.48].map((r) => ({ rel: r, dmg: 380 }))
        : a === 'funnel' && d === 'hit'
          ? [0, 0.1, 0.2, 0.3, 0.4, 0.5].map((r) => ({ rel: r, dmg: 300 }))
        : a === 'shuriken' && d === 'hit'
          ? [0, 0.08, 0.16, 0.24, 0.32].map((r) => ({ rel: r, dmg: 340 }))
        : a === 'rifle' && d === 'hit'
          ? [
              { rel: 0, dmg: 400 },
              { rel: 0.14, dmg: 375 },
              { rel: 0.28, dmg: 375 },
            ]
          : [{ rel: 0, dmg: dmgShown }];
  const unit = MOD_UNITS[atk.unit];
  const script: ScriptLine[] = enemyAtk
    ? [
        { start: 0, speaker: atk.unit === 'obsidian' ? OBS_PILOT : atk.unit === 'inferno' ? INF_PILOT : ENEMY_UNIT, faction: 'enemy', lines: [atk.line], portrait: atk.unit === 'obsidian' ? 'obsidian' : atk.unit === 'inferno' ? 'inferno' : 'enemy', fx: 'calm' },
        {
          start: impactT,
          speaker: MOD_UNITS[tgt].pilot,
          faction: 'ally',
          lines: [allyReactLine(tgt, d)],
          portrait: tgt === 'azure' ? 'azure' : tgt === 'bastion' ? 'bastion' : tgt === 'shadow' ? 'shadow' : d === 'hit' ? 'grit' : 'calm',
          fx: d === 'hit' ? 'grit' : 'calm',
        },
      ]
    : [];
  return {
    enemyAtk,
    tgt,
    foe: enemyAtk ? 'mob' : foe,
    atkKey: a,
    defKey: d,
    atk,
    def,
    p1,
    impactT,
    total,
    dmgShown,
    hits,
    unit,
    script: enemyAtk ? script : [
      { start: 0, speaker: unit.pilot, faction: 'ally', lines: [atk.line], portrait: atk.portrait, fx: atk.fx },
      foe === 'obsidian'
        ? { start: impactT, speaker: OBS_PILOT, faction: 'enemy', lines: [obsidianLine(d)], portrait: 'obsidian', fx: d === 'evade' ? 'calm' : 'enemy_hit' }
        : foe === 'inferno'
        ? { start: impactT, speaker: INF_PILOT, faction: 'enemy', lines: [infernoLine(d)], portrait: 'inferno', fx: d === 'evade' ? 'calm' : 'enemy_hit' }
        : { start: impactT, speaker: ENEMY_UNIT, faction: 'enemy', lines: [modEnemyLine(a, d)], portrait: 'enemy', fx: d === 'evade' ? 'calm' : 'enemy_hit' },
    ],
    shots: [
      { index: 1, start: 0, end: p1, actLabel: '小招・攻守解耦', label: enemyAtk ? '① 敵軍出招' : '① 攻方出招' },
      { index: 2, start: p1, end: settle, actLabel: '小招・攻守解耦', label: '② 切鏡命中/判定' },
      { index: 3, start: settle, end: total, actLabel: '小招・攻守解耦', label: '③ 守方收勢' },
    ],
  };
}

/** Damage a modular attack deals (per hit + total), scaled e.g. by a terrain defence factor. */
export function modularDamage(a: AtkKey, d: DefKey, factor = 1): { hits: number[]; total: number } {
  const c = buildCombo(a, d);
  const hits = c.hits.map((h) => Math.round(h.dmg * factor));
  return { hits, total: hits.reduce((acc, v) => acc + v, 0) };
}

/** Optional HUD override used when the modular cut-in is launched from the tactical board. */
export interface BattleHud {
  enemyName: string;
  enemyHp: number;
  enemyMaxHp: number;
  allyName: string;
  allyHp: number;
  allyMaxHp: number;
  allyEn: number;
  allyMaxEn: number;
  factor: number;
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const easeOut = (p: number): number => 1 - Math.pow(1 - clamp01(p), 3);
const easeIn = (p: number): number => Math.pow(clamp01(p), 3);
const easeOutBack = (p: number): number => {
  const c = 1.9;
  const q = clamp01(p) - 1;
  return 1 + (c + 1) * q * q * q + c * q * q;
};
/** Deterministic 0..1 noise so jitter stays stable while paused or scrubbing. */
const hash = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

function cropSdMiniIcon(src: HTMLImageElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 84;
  c.height = 86;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(src, src.width * 0.14, src.height * 0.04, src.width * 0.72, src.height * 0.56, 2, 2, 80, 82);
  return c;
}

interface SdDrawOpts {
  scaleX?: number;
  scaleY?: number;
  rot?: number;
  alpha?: number;
  glow?: string;
  glowBlur?: number;
  /** 0..1 white hit-flash overlay. */
  white?: number;
}

export class BattleDirector {
  public currentTime = 0;
  public playing = true;

  private audio: BattleAudio;
  private baseArt: GeneratedArt;
  private roarPortraitFromCutin: HTMLCanvasElement | null = null;
  private sdAllyMiniIcon: HTMLCanvasElement | null = null;
  private sdEnemyMiniIcon: HTMLCanvasElement | null = null;
  private tintCanvas: HTMLCanvasElement;

  private images = new Map<string, HTMLImageElement>();
  private videoSets: Record<VideoVersion, Map<string, HTMLVideoElement>> = { grok: new Map(), seedance: new Map() };
  public version: VideoVersion = 'grok';
  private get videos(): Map<string, HTMLVideoElement> {
    return this.videoSets[this.version];
  }
  private frameCache = new Map<string, HTMLCanvasElement>();
  private firedCues = new Set<number>();
  private firedVoices = new Set<number>();
  private modVoiceFired = new Set<number>();
  private modSfxFired = new Set<number>();
  private stars: Array<{ x: number; y: number; r: number; spd: number; ph: number }> = [];

  constructor(audio: BattleAudio) {
    this.audio = audio;
    this.audio.loadVoices(VOICE_CUES.map((c) => c.id));
    this.audio.loadVoices(EXTRA_VOICES);
    this.baseArt = buildBasePortraits();
    this.tintCanvas = document.createElement('canvas');
    this.tintCanvas.width = SD_SIZE;
    this.tintCanvas.height = SD_SIZE;

    for (let i = 0; i < 90; i++) {
      this.stars.push({
        x: hash(i * 3.3) * STAGE_W,
        y: hash(i * 7.7 + 1) * VIEW_H,
        r: 0.6 + hash(i * 1.9 + 2) * 1.5,
        spd: 4 + hash(i * 5.1 + 3) * 16,
        ph: hash(i * 2.3 + 4) * 6.28,
      });
    }
  }

  public async loadDreaminaAssets(
    bustCache = false
  ): Promise<{ imgCount: number; vidCount: number; sdCount: number; portraitCount: number }> {
    let imgCount = 0;
    let vidCount = 0;
    let sdCount = 0;
    let portraitCount = 0;

    try {
      const qs = bustCache ? `?t=${Date.now()}` : '';
      const res = await fetch(asset('dreamina_assets/manifest.json') + qs);
      if (!res.ok) return { imgCount: 0, vidCount: 0, sdCount: 0, portraitCount: 0 };
      const manifest = (await res.json()) as AssetManifest;

      if (manifest.images) {
        await Promise.all(
          Object.entries(manifest.images).map(async ([k, url]) => {
            if (!url) return;
            const img = await this.loadImg(asset(url) + qs);
            if (!img) return;
            this.images.set(k, img);
            if (k.startsWith('sd_')) sdCount++;
            else if (k.startsWith('portrait_')) portraitCount++;
            else imgCount++;

            if (k === 'img_02_pilot_cutin') {
              this.roarPortraitFromCutin = buildRoarPortraitFromCutin(img);
              portraitCount++;
            }
            if (k === 'sd_hero_idle') this.sdAllyMiniIcon = cropSdMiniIcon(img);
            if (k === 'sd_enemy') this.sdEnemyMiniIcon = cropSdMiniIcon(img);
          })
        );
      }

      vidCount = await this.loadVersionVideos(this.version, qs, manifest);
      await this.loadSkillVideos();
      // Load the other version in the background so the toggle is instant
      const other: VideoVersion = this.version === 'grok' ? 'seedance' : 'grok';
      void this.loadVersionVideos(other, qs, manifest);
    } catch {
      // Optional manifest
    }
    return { imgCount, vidCount, sdCount, portraitCount };
  }

  /** Loads the 11 clips of one version (idempotent unless a cache-bust query is given). */
  public async loadVersionVideos(ver: VideoVersion, qs = '', manifest?: AssetManifest): Promise<number> {
    const set = this.videoSets[ver];
    if (set.size > 0 && !qs) return set.size;
    let entries: Array<[string, string]>;
    if (ver === 'grok') {
      entries = VIDEO_KEYS.map((k) => [k, asset('grok_assets/' + k + '.mp4')] as [string, string]);
    } else {
      if (!manifest) {
        try {
          manifest = (await (await fetch(asset('dreamina_assets/manifest.json') + qs)).json()) as AssetManifest;
        } catch {
          return 0;
        }
      }
      entries = Object.entries(manifest.videos ?? {});
    }
    await Promise.all(
      entries.map(async ([k, url]) => {
        if (!url) return;
        const vid = await this.loadVid(asset(url) + qs);
        if (vid) set.set(k, vid);
      })
    );
    return set.size;
  }

  /** Switch between the Grok Imagine clips and the original Seedance clips at the same timeline second. */
  public async setVersion(ver: VideoVersion): Promise<void> {
    if (ver === this.version) return;
    for (const v of this.videos.values()) if (!v.paused) v.pause();
    this.version = ver;
    this.frameCache.clear();
    if (this.videoSets[ver].size === 0) await this.loadVersionVideos(ver);
    this.syncActiveVideos(true);
  }

  public videoCount(): number {
    return this.videos.size;
  }

  // ---------------------------------------------------------------- modular skill mode
  public mode: SkillMode = 'ult';
  public atk: AtkKey = 'slash';
  /** defender when the enemy mob attacks */
  public tgt: AllyKey = 'danyue';
  public get unit(): UnitKey {
    return MOD_ATK[this.atk].unit;
  }
  private azureIcon: HTMLCanvasElement | null = null;
  private bastionIcon: HTMLCanvasElement | null = null;
  private obsidianIcon: HTMLCanvasElement | null = null;
  private shadowIcon: HTMLCanvasElement | null = null;
  private infernoIcon: HTMLCanvasElement | null = null;

  private allyIcon(k: string): HTMLCanvasElement | HTMLImageElement {
    return (k === 'azure' ? this.azureIcon : k === 'bastion' ? this.bastionIcon : k === 'shadow' ? this.shadowIcon : this.sdAllyMiniIcon) ?? this.baseArt.iconHero;
  }

  /** the enemy side of the combo is the boss 黑曜 (as attacker or defender) */
  /** which boss (if any) is the enemy side of the combo, as attacker or defender */
  private bossSide(c: ModCombo): 'obsidian' | 'inferno' | null {
    const k = c.enemyAtk ? c.atk.unit : c.foe;
    return k === 'obsidian' || k === 'inferno' ? k : null;
  }

  private foeName(c: ModCombo): string {
    const b = this.bossSide(c);
    return b === 'obsidian' ? OBS_UNIT : b === 'inferno' ? INF_UNIT : ENEMY_UNIT;
  }

  private foeMaxHp(c: ModCombo): number {
    const b = this.bossSide(c);
    return b === 'obsidian' ? 11800 : b === 'inferno' ? 15000 : 10400;
  }

  private foeIcon(c: ModCombo): HTMLCanvasElement | HTMLImageElement {
    const b = this.bossSide(c);
    return (b === 'obsidian' ? this.obsidianIcon : b === 'inferno' ? this.infernoIcon : this.sdEnemyMiniIcon) ?? this.baseArt.iconEnemy;
  }
  public battleHud: BattleHud | null = null;

  public stopAllVideos(): void {
    for (const set of Object.values(this.videoSets)) for (const v of set.values()) if (!v.paused) v.pause();
    for (const v of this.skillVideos.values()) if (!v.paused) v.pause();
  }

  /** Seconds spent holding the final frame while a voice line finishes. */
  private endHold = 0;

  /** True once the timeline has ended AND the voice line has finished (+0.2 s breath, safety cap 2 s). */
  public isFinished(): boolean {
    if (this.playing || this.currentTime < this.duration - 0.02) return false;
    if (this.endHold >= 2.0) return true;
    return !this.audio.voiceBusy() && this.endHold >= this.voiceDoneAt + 0.2;
  }
  private voiceDoneAt = 0;

  public voiceBusy(): boolean {
    return this.audio.voiceBusy();
  }

  /** Sync table for every N+M combination (attacker line vs hard cut, reaction line vs impact / exit). */
  public timingTable(): { combo: string; cut: number; impact: number; total: number; atkVoice: string; atkEnd: number; defVoice: string; defStart: number; defEnd: number; ok: boolean }[] {
    const out = [];
    const atks: AtkKey[] = ['slash', 'wave', 'beam', 'missile', 'railgun', 'dualslash', 'shuriken', 'rifle', 'rush', 'gravity', 'funnel', 'cannon', 'axe'];
    const defs: DefKey[] = ['hit', 'guard', 'evade'];
    for (const a of atks) {
      const enemy = MOD_ATK[a].unit === 'enemy' || isBossUnit(MOD_ATK[a].unit);
      const sides: [AllyKey, FoeKey][] = enemy ? [['danyue', 'mob'], ['azure', 'mob'], ['bastion', 'mob'], ['shadow', 'mob']] : [['danyue', 'mob'], ['danyue', 'obsidian'], ['danyue', 'inferno']];
      for (const [tg, fo] of sides)
        for (const d of defs) {
          const c = buildCombo(a, d, tg, fo);
          const av = MOD_ATK_VOICE[a];
          const dv = defVoiceFor(c);
          const atkEnd = 0.05 + (VOICE_LEN[av] ?? 9);
          const defEnd = c.impactT + (VOICE_LEN[dv] ?? 9);
          out.push({
            combo: a + '+' + d + (c.enemyAtk ? '>' + tg : fo !== 'mob' ? '>' + fo : ''),
            cut: c.p1,
            impact: c.impactT,
            total: c.total,
            atkVoice: av,
            atkEnd: Number(atkEnd.toFixed(3)),
            defVoice: dv,
            defStart: c.impactT,
            defEnd: Number(defEnd.toFixed(3)),
            ok: atkEnd < c.p1 && defEnd <= c.total,
          });
        }
    }
    return out;
  }
  public def: DefKey = 'hit';
  /** enemy defender when an ally attacks */
  public foe: FoeKey = 'mob';
  private skillVideos = new Map<string, HTMLVideoElement>();
  private comboCache: ModCombo | null = null;

  public combo(): ModCombo {
    if (!this.comboCache || this.comboCache.atkKey !== this.atk || this.comboCache.defKey !== this.def || this.comboCache.tgt !== this.tgt || (!this.comboCache.enemyAtk && this.comboCache.foe !== this.foe)) {
      this.comboCache = buildCombo(this.atk, this.def, this.tgt, this.foe);
    }
    return this.comboCache;
  }

  public chainFiles(): { atk: string; def: string } {
    const c = this.combo();
    return { atk: c.atk.key + '.mp4', def: c.def.key + '.mp4' };
  }

  public get duration(): number {
    return this.mode === 'ult' ? TOTAL_DURATION : this.combo().total;
  }

  public getShots(): ShotMeta[] {
    return this.mode === 'ult' ? BATTLE_SHOTS : this.combo().shots;
  }

  public async loadSkillVideos(): Promise<number> {
    if (this.skillVideos.size === 0) {
      const keys = [
        ...new Set([
          ...Object.values(MOD_ATK).map((a) => a.key),
          ...Object.values(MOD_DEF).map((d) => d.key),
          ...Object.values(OBS_DEF).map((d) => d.key),
          ...Object.values(INF_DEF).map((d) => d.key),
          ...Object.values(ALLY_DEF).flatMap((m) => Object.values(m).map((d) => d.key)),
        ]),
      ];
      await Promise.all(
        keys.map(async (k) => {
          const vid = await this.loadVid(asset('grok_assets/' + k + '.mp4'));
          if (vid) this.skillVideos.set(k, vid);
        })
      );
      const pimg = await this.loadImg(asset('grok_assets/portrait_azure_pilot.png'));
      if (pimg) {
        this.images.set('portrait_azure_pilot', pimg);
        this.azureIcon = cropSdMiniIcon(pimg);
      }
      // 鐵壁・金剛 / 暗影魔導機・黑曜: pilot portraits + transparent SD sprites (HUD mini icons)
      await Promise.all(
        ['portrait_bastion_pilot', 'portrait_obsidian_pilot', 'sd_bastion_idle', 'sd_obsidian_idle', 'portrait_shadow_pilot', 'portrait_inferno_pilot', 'sd_shadow_idle', 'sd_inferno_idle'].map(async (k) => {
          const im = await this.loadImg(asset('grok_assets/' + k + '.png'));
          if (im) this.images.set(k, im);
        })
      );
      const sb = this.images.get('sd_bastion_idle');
      if (sb) this.bastionIcon = cropSdMiniIcon(sb);
      const so = this.images.get('sd_obsidian_idle');
      if (so) this.obsidianIcon = cropSdMiniIcon(so);
      const ss = this.images.get('sd_shadow_idle');
      if (ss) this.shadowIcon = cropSdMiniIcon(ss);
      const si = this.images.get('sd_inferno_idle');
      if (si) this.infernoIcon = cropSdMiniIcon(si);
    }
    return this.skillVideos.size;
  }

  /** Voice cues of the current N+M combo (attacker at the pilot box, enemy at impact, never overlapping). */
  public modVoiceCues(): { time: number; id: string }[] {
    const a = MOD_ATK_VOICE[this.atk];
    const c = this.combo();
    const d = defVoiceFor(c);
    const t0 = 0.05;
    // attacker shout opens with the pilot box and ends before the hard cut; the reaction fires on the impact frame
    const tE = c.impactT;
    return [
      { time: t0, id: a },
      { time: tE, id: d },
    ];
  }

  /** Board / UI voice lines (stops whatever line is playing first). */
  public voice(id: string): void {
    this.audio.playVoice(id);
  }

  public stopVoice(): void {
    this.audio.stopVoice();
  }

  /** Tactical-map UI blips and other one-shot effects. */
  public sfx(id: SfxId): void {
    this.audio.playSfx(id);
  }

  /** Master sound switch: BGM + SFX + voices + clip sound together. */
  public get audioEnabled(): boolean {
    return this.audio.enabled;
  }

  public set audioEnabled(on: boolean) {
    this.audio.setEnabled(on);
  }

  /** Layered Web Audio SFX for the current N+M combo, on top of the Grok clips. */
  public modSfxCues(): { time: number; id: SfxId }[] {
    const c = this.combo();
    const atkSfx: Record<AtkKey, SfxId> = { slash: 'blade_swing', wave: 'wave_crescent', beam: 'beam_hum', missile: 'missile_salvo', rifle: 'rifle_burst', rush: 'plasma_dash', railgun: 'railgun_fire', gravity: 'gravity_cannon', funnel: 'funnel_pods', dualslash: 'blade_swing', shuriken: 'shuriken_spin', cannon: 'lava_cannon', axe: 'axe_cleave' };
    const out: { time: number; id: SfxId }[] = [
      { time: 0.12, id: atkSfx[c.atkKey] },
      { time: Math.max(0.2, c.p1 - 0.06), id: 'cut_whoosh' },
    ];
    if (c.defKey === 'evade') out.push({ time: c.impactT, id: 'evade_whoosh' });
    else if (c.defKey === 'guard') (c.hits.length ? c.hits : [{ rel: 0 }]).forEach((h) => out.push({ time: c.impactT + h.rel, id: 'shield_clang' }));
    else {
      c.hits.forEach((h) => out.push({ time: c.impactT + h.rel, id: c.atkKey === 'beam' || c.atkKey === 'rush' || c.atkKey === 'gravity' || c.atkKey === 'funnel' || c.atkKey === 'cannon' ? 'energy_impact' : 'impact_crunch' }));
      if (this.heavyHit(c)) out.push({ time: c.impactT + 0.06, id: 'boom_cascade' });
      if (this.lethal(c)) out.push({ time: c.impactT + 0.35, id: 'grand_explosion' });
    }
    return out;
  }

  private static readonly HITSTOP = 0.11;

  private inHitStop(c: ModCombo, t: number): boolean {
    return c.defKey === 'hit' && t >= c.impactT && t < c.impactT + BattleDirector.HITSTOP;
  }

  private lethal(c: ModCombo): boolean {
    const bh = this.battleHud;
    if (!bh || c.defKey === 'evade') return false;
    const hp = c.enemyAtk ? bh.allyHp : bh.enemyHp;
    return hp - Math.round(c.dmgShown * bh.factor) <= 0;
  }

  /** single big blow (or a kill): hit-stop, CRITICAL, cascading explosions, delayed damage pop */
  private heavyHit(c: ModCombo): boolean {
    return c.defKey === 'hit' && (c.hits.length <= 1 || this.lethal(c));
  }

  /** Seconds the damage number / HP drop waits so they land on the explosion peak. */
  private dmgDelay(c: ModCombo): number {
    return c.defKey === 'hit' && c.hits.length <= 1 ? 0.3 : 0;
  }

  public get voiceOn(): boolean {
    return this.audio.voiceEnabled;
  }

  public set voiceOn(on: boolean) {
    this.audio.voiceEnabled = on;
    if (!on) this.audio.stopVoice();
  }

  /** Switch between the full finisher and the modular skill mode; always restarts at 0 s. */
  public setMode(m: SkillMode): void {
    this.mode = m;
    for (const v of this.videos.values()) if (!v.paused) v.pause();
    for (const v of this.skillVideos.values()) if (!v.paused) v.pause();
    this.frameCache.clear();
    this.audio.stopVoice();
    this.seek(0);
    this.playing = true;
  }

  public setCombo(a: AtkKey, d: DefKey, tgt?: AllyKey, foe?: FoeKey): void {
    this.atk = a;
    this.def = d;
    if (tgt) this.tgt = tgt;
    if (foe) this.foe = foe;
    this.setMode('modular');
  }

  private driveClip(v: HTMLVideoElement, local: number, lo: number, hi: number, force: boolean, rate = 1): void {
    if (v.playbackRate !== rate) v.playbackRate = rate;
    // the clip's baked sound sits under the layered SFX, BGM and voices
    if (Math.abs(v.volume - 0.45) > 0.01) v.volume = 0.45;
    const audible = this.audio.enabled && this.audio.unlocked;
    if (v.muted === audible) v.muted = !audible;
    const end = v.duration ? Math.min(hi, v.duration - 0.05) : hi;
    if (local < lo) {
      // Parked on its first frame (pre-roll) so the hard cut never shows a black frame
      if (!v.paused) v.pause();
      if (Math.abs(v.currentTime - lo) > 0.05) v.currentTime = lo;
    } else if (local < end) {
      if (force || Math.abs(v.currentTime - local) > 0.3) v.currentTime = local;
      if (this.playing && v.paused) v.play().catch(() => {});
      else if (!this.playing && !v.paused) v.pause();
    } else {
      if (!v.paused) v.pause();
      if (Math.abs(v.currentTime - end) > 0.1) v.currentTime = end;
    }
  }

  private syncSkill(force: boolean): void {
    if (this.mode === 'ult') {
      for (const v of this.skillVideos.values()) if (!v.paused) v.pause();
      return;
    }
    for (const v of this.videos.values()) if (!v.paused) v.pause();
    const c = this.combo();
    const t = this.currentTime;
    for (const [k, v] of this.skillVideos) {
      if (k === c.atk.key) {
        if (t < c.p1) this.driveClip(v, c.atk.vStart + t, c.atk.vStart, c.atk.vCut, force);
        else if (!v.paused) v.pause();
      } else if (k === c.def.key) {
        const rate = c.def.rate ?? 1;
        if (this.inHitStop(c, t)) {
          // impact freeze-frame: hold the defender clip on the impact frame
          if (!v.paused) v.pause();
          if (Math.abs(v.currentTime - c.def.vImpact) > 0.06) v.currentTime = c.def.vImpact;
        } else this.driveClip(v, c.def.vStart + (t - c.p1) * rate, c.def.vStart, c.def.vEnd, force, rate);
      } else if (!v.paused) {
        v.pause();
      }
    }
  }

  private loadImg(url: string): Promise<HTMLImageElement | null> {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }

  private loadVid(url: string): Promise<HTMLVideoElement | null> {
    return new Promise((resolve) => {
      const v = document.createElement('video');
      v.muted = true;
      v.playsInline = true;
      v.preload = 'auto';
      v.onloadeddata = () => resolve(v);
      v.onerror = () => resolve(null);
      v.src = url;
      v.load();
    });
  }

  public seek(t: number): void {
    this.currentTime = Math.max(0, Math.min(this.duration, t));
    this.endHold = 0;
    this.voiceDoneAt = 0;
    if (this.mode !== 'ult') {
      this.audio.stopVoice();
      // scrubbing never replays a line that already passed
      this.modVoiceFired.clear();
      this.modVoiceCues().forEach((c, i) => {
        if (c.time < this.currentTime - 0.01) this.modVoiceFired.add(i);
      });
      this.modSfxFired.clear();
      this.modSfxCues().forEach((c, i) => {
        if (c.time < this.currentTime - 0.01) this.modSfxFired.add(i);
      });
      this.syncSkill(true);
      return;
    }
    this.firedCues.clear();
    for (let i = 0; i < SFX_CUES.length; i++) {
      if (SFX_CUES[i].time < this.currentTime) this.firedCues.add(i);
    }
    this.firedVoices.clear();
    for (let i = 0; i < VOICE_CUES.length; i++) {
      if (VOICE_CUES[i].time < this.currentTime) this.firedVoices.add(i);
    }
    this.audio.stopVoice();
    this.syncActiveVideos(true);
  }

  public restart(): void {
    this.seek(0);
    this.playing = true;
    this.audio.startBgm();
  }

  public getCurrentShot(): ShotMeta {
    const shots = this.getShots();
    for (let i = shots.length - 1; i >= 0; i--) {
      if (this.currentTime >= shots[i].start) return shots[i];
    }
    return shots[0];
  }

  public update(dt: number): void {
    const ended = this.currentTime >= this.duration - 0.02;
    // a user pause also pauses the voice; reaching the end lets the line finish while we hold the last frame
    if (!ended) this.audio.setVoicePaused(!this.playing);
    if (!this.playing && ended) {
      this.endHold += dt;
      if (this.audio.voiceBusy()) this.voiceDoneAt = this.endHold;
    }
    if (!this.playing) {
      if (this.mode !== 'ult') this.syncSkill(false);
      else this.syncActiveVideos(false);
      return;
    }

    this.currentTime += dt;
    if (this.currentTime >= this.duration) {
      this.currentTime = this.duration;
      this.playing = false;
    }
    if (this.mode !== 'ult') {
      this.modVoiceCues().forEach((c, i) => {
        if (!this.modVoiceFired.has(i) && this.currentTime >= c.time) {
          this.modVoiceFired.add(i);
          this.audio.playVoice(c.id);
        }
      });
      this.modSfxCues().forEach((c, i) => {
        if (!this.modSfxFired.has(i) && this.currentTime >= c.time) {
          this.modSfxFired.add(i);
          if (this.currentTime - c.time < 0.25) this.audio.playSfx(c.id);
        }
      });
      this.syncSkill(false);
      return;
    }

    for (let i = 0; i < SFX_CUES.length; i++) {
      if (!this.firedCues.has(i) && this.currentTime >= SFX_CUES[i].time) {
        this.firedCues.add(i);
        // Synth effects are a fallback only: never used once the generated clips (with their own sound) are loaded
        if (this.videos.size === 0) this.audio.playSfx(SFX_CUES[i].sfx);
      }
    }
    for (let i = 0; i < VOICE_CUES.length; i++) {
      if (!this.firedVoices.has(i) && this.currentTime >= VOICE_CUES[i].time) {
        this.firedVoices.add(i);
        this.audio.playVoice(VOICE_CUES[i].id);
      }
    }

    this.syncActiveVideos(false);
  }

  private syncActiveVideos(forceSeek: boolean): void {
    // holdUntil: after tEnd the clip stays frozen on vEnd (used for freeze-frame finishes).
    const map: SyncItem[] = this.version === 'grok' ? GROK_SYNC : SEEDANCE_SYNC;

    for (const item of map) {
      const v = this.videos.get(item.key);
      if (!v) continue;
      const t = this.currentTime;
      const inRange = t >= item.tStart && t < item.tEnd;
      const maxDur = v.duration ? Math.min(item.vEnd, v.duration - 0.05) : item.vEnd;

      if (inRange) {
        const spanT = Math.max(0.1, item.tEnd - item.tStart);
        const spanV = Math.max(0.1, maxDur - item.vStart);
        const rate = Math.max(0.45, Math.min(2.2, spanV / spanT));
        if (Math.abs(v.playbackRate - rate) > 0.03) v.playbackRate = rate;
        const targetLocal = Math.min(maxDur, item.vStart + ((t - item.tStart) / spanT) * spanV);

        if (forceSeek || Math.abs(v.currentTime - targetLocal) > 0.36) v.currentTime = targetLocal;
        // The clips carry their own generated sound effects; audible once the browser allows it
        const audible = this.audio.enabled && this.audio.unlocked;
        if (v.muted === audible) v.muted = !audible;
        if (this.playing && v.paused) v.play().catch(() => {});
        else if (!this.playing && !v.paused) v.pause();
      } else {
        if (!v.paused) v.pause();
        if (item.holdUntil !== undefined && t >= item.tEnd && t < item.holdUntil) {
          if (Math.abs(v.currentTime - maxDur) > 0.12) v.currentTime = maxDur;
        } else if (t < item.tStart && t >= item.tStart - 1.2) {
          // Park on the first frame so the clip is ready (and visible) before it starts
          if (Math.abs(v.currentTime - item.vStart) > 0.12) v.currentTime = item.vStart;
        }
      }
    }
  }

  /**
   * Drawable frame for a clip. While the element is mid-seek (no decoded frame) the last good
   * frame is reused, so a loaded clip never drops back to the fallback art for a few frames.
   */
  private readyVideo(key: string): HTMLVideoElement | HTMLCanvasElement | null {
    const v = this.videos.get(key) ?? this.skillVideos.get(key);
    if (!v) return null;
    let cache = this.frameCache.get(key);
    if (v.readyState >= 2 && !v.seeking && v.videoWidth > 0) {
      if (!cache) {
        cache = document.createElement('canvas');
        cache.width = 1280;
        cache.height = Math.round((1280 * v.videoHeight) / v.videoWidth);
        this.frameCache.set(key, cache);
      }
      cache.getContext('2d')!.drawImage(v, 0, 0, cache.width, cache.height);
      return v;
    }
    return cache ?? null;
  }

  // =========================================================================
  // MASTER RENDER
  // Act 1 (0.0-9.2s)  : SD stage — entry, stand-off, dash strike
  // Act 2 (9.2-10.2s) : shutter blackout into the finisher movie
  // Act 3 (10.2-38.6s): full-proportion multi-cut finisher movie
  // Act 4 (38.6-39.7s): white-out to black, back to the SD stage
  // Act 5 (39.7-49.5s): SD stage — enemy bisected, explosion, victory pose
  // =========================================================================

  public render(ctx: CanvasRenderingContext2D): void {
    const t = this.currentTime;
    if (this.mode !== 'ult') {
      this.renderModular(ctx, t);
      return;
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, STAGE_W, VIEW_H);
    ctx.clip();

    if (t < 9.2) {
      this.renderAct1(ctx, t);
    } else if (t < 10.2) {
      this.renderShutterIn(ctx, (t - 9.2) / 1.0);
    } else if (t < 38.6) {
      this.renderAct3Movie(ctx, t);
    } else if (t < ACT5_START) {
      this.renderWhiteOut(ctx, (t - 38.6) / 1.1);
    } else {
      this.renderAct5(ctx, t - ACT5_START);
    }

    ctx.restore();

    drawDualTopHuds(ctx, this.resolveDualTopHudState(t));
    drawDialogueHud(ctx, this.resolveDialogueState(t));
  }

  private renderShutterIn(ctx: CanvasRenderingContext2D, p: number): void {
    const CLOSE = 0.24;
    if (p < CLOSE) {
      // Last stage frame stays visible while two shutters slam shut
      this.renderAct1(ctx, 9.19);
      const h = easeIn(p / CLOSE) * (VIEW_H / 2 + 2);
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, STAGE_W, h);
      ctx.fillRect(0, VIEW_H - h, STAGE_W, h);
      ctx.fillStyle = 'rgba(190, 235, 255, 0.9)';
      ctx.fillRect(0, h - 2, STAGE_W, 2);
      ctx.fillRect(0, VIEW_H - h, STAGE_W, 2);
      return;
    }
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, STAGE_W, VIEW_H);

    // Seam line collapses to a point, then flares right before the movie starts
    const q = (p - CLOSE) / (1 - CLOSE);
    const w = STAGE_W * (1 - easeOut(q / 0.45));
    if (w > 2) {
      ctx.fillStyle = 'rgba(200, 240, 255, 0.9)';
      ctx.fillRect(STAGE_W / 2 - w / 2, VIEW_H / 2 - 1, w, 2);
    }
  }

  private renderWhiteOut(ctx: CanvasRenderingContext2D, p: number): void {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, STAGE_W, VIEW_H);
    if (p < 0.4) {
      ctx.fillStyle = `rgba(255, 255, 255, ${1 - easeOut(p / 0.4)})`;
      ctx.fillRect(0, 0, STAGE_W, VIEW_H);
    }
  }

  // =========================================================================
  // SD STAGE BUILDING BLOCKS
  // =========================================================================

  private hasSdVideo(): boolean {
    return this.videos.has('vid_sdn_1_charge') || this.videos.has('vid_sdn_4_explode');
  }

  private drawArena(ctx: CanvasRenderingContext2D, t: number, streak = 0): void {
    const bg = this.images.get('bg_sd_space_arena');
    if (bg) {
      // Painted backdrop with a slow drift. Without generated SD clips the frame is lifted so the
      // planet's horizon clears the dialogue box; with clips it matches their keyframes exactly.
      const lift = this.hasSdVideo() ? 0 : 168;
      const drift = this.hasSdVideo() ? 0 : Math.sin(t * 0.11) * 14;
      const over = this.hasSdVideo() ? 0 : 36;
      ctx.drawImage(bg, -over + drift, -lift - over * 0.5, STAGE_W + over * 2, 720 + over);
    } else {
      const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      sky.addColorStop(0, '#040712');
      sky.addColorStop(0.65, '#0a1329');
      sky.addColorStop(1, '#111d38');
      ctx.fillStyle = sky;
      ctx.fillRect(-60, -60, STAGE_W + 120, VIEW_H + 120);
    }

    // Twinkling parallax stars over the painting
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const st of this.stars) {
      const sx = (((st.x + t * st.spd) % STAGE_W) + STAGE_W) % STAGE_W;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.6 + st.ph));
      ctx.fillStyle = `rgba(210, 230, 255, ${tw * 0.7})`;
      ctx.beginPath();
      ctx.arc(sx, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (streak > 0) this.drawSpeedLines(ctx, t, streak, '220, 235, 255');

    // Vignette to seat the units
    const vg = ctx.createRadialGradient(STAGE_W / 2, VIEW_H / 2, 260, STAGE_W / 2, VIEW_H / 2, 760);
    vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vg.addColorStop(1, 'rgba(0, 0, 8, 0.55)');
    ctx.fillStyle = vg;
    ctx.fillRect(-60, -60, STAGE_W + 120, VIEW_H + 120);
  }

  private drawSpeedLines(ctx: CanvasRenderingContext2D, t: number, power: number, rgb: string): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 46; i++) {
      const y = hash(i * 9.1) * VIEW_H;
      const len = 140 + hash(i * 4.7) * 360;
      const spd = 1700 + hash(i * 2.9) * 2400;
      const x = ((hash(i * 6.3) * (STAGE_W + 600) + t * spd) % (STAGE_W + 600)) - 300;
      const g = ctx.createLinearGradient(x - len, y, x, y);
      g.addColorStop(0, `rgba(${rgb}, 0)`);
      g.addColorStop(1, `rgba(${rgb}, ${0.55 * power})`);
      ctx.fillStyle = g;
      ctx.fillRect(x - len, y, len, 1 + hash(i * 1.3) * 2.6);
    }
    ctx.restore();
  }

  private drawSd(
    ctx: CanvasRenderingContext2D,
    sprite: HTMLImageElement | undefined,
    cx: number,
    cy: number,
    o: SdDrawOpts = {}
  ): void {
    if (!sprite) return;
    const half = SD_SIZE / 2;
    ctx.save();
    ctx.translate(cx, cy);
    if (o.rot) ctx.rotate(o.rot);
    ctx.scale(o.scaleX ?? 1, o.scaleY ?? 1);
    ctx.globalAlpha = o.alpha ?? 1;
    if (o.glow) {
      ctx.shadowColor = o.glow;
      ctx.shadowBlur = o.glowBlur ?? 18;
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sprite, -half, -half, SD_SIZE, SD_SIZE);
    ctx.shadowBlur = 0;

    if (o.white && o.white > 0.01) {
      const tc = this.tintCanvas.getContext('2d')!;
      tc.globalCompositeOperation = 'source-over';
      tc.clearRect(0, 0, SD_SIZE, SD_SIZE);
      tc.drawImage(sprite, 0, 0, SD_SIZE, SD_SIZE);
      tc.globalCompositeOperation = 'source-atop';
      tc.fillStyle = '#ffffff';
      tc.fillRect(0, 0, SD_SIZE, SD_SIZE);
      ctx.globalAlpha = (o.alpha ?? 1) * clamp01(o.white);
      ctx.drawImage(this.tintCanvas, -half, -half);
    }
    ctx.restore();
  }

  private drawStar(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    alpha: number,
    rgb: string,
    rot = 0
  ): void {
    if (alpha <= 0.01 || r <= 0.5) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(x, y);
    ctx.rotate(rot);
    const a = clamp01(alpha);
    const core = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.45);
    core.addColorStop(0, `rgba(255, 255, 255, ${a})`);
    core.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(${rgb}, ${a})`;
    for (let k = 0; k < 4; k++) {
      ctx.rotate(Math.PI / 2);
      const reach = k % 2 === 0 ? r : r * 0.55;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.06);
      ctx.lineTo(reach, 0);
      ctx.lineTo(0, r * 0.06);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  /** Radial spike burst used for hits. */
  private drawImpactBurst(ctx: CanvasRenderingContext2D, x: number, y: number, p: number, size: number, frame: number): void {
    if (p <= 0 || p >= 1) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(x, y);
    const a = 1 - p;
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2 + hash(i + frame) * 0.3;
      const len = size * (0.45 + hash(i * 3 + frame) * 0.75) * (0.4 + easeOut(p) * 0.8);
      const wdt = 0.05 + hash(i * 7) * 0.06;
      ctx.fillStyle = i % 3 === 0 ? `rgba(255, 255, 255, ${a})` : `rgba(255, 214, 90, ${a * 0.9})`;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang - wdt) * 14, Math.sin(ang - wdt) * 14);
      ctx.lineTo(Math.cos(ang) * len, Math.sin(ang) * len);
      ctx.lineTo(Math.cos(ang + wdt) * 14, Math.sin(ang + wdt) * 14);
      ctx.closePath();
      ctx.fill();
    }
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.5);
    g.addColorStop(0, `rgba(255, 255, 255, ${a})`);
    g.addColorStop(1, 'rgba(255, 190, 60, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /** Tapered crescent slash from (x0,y0) to (x1,y1); grow = how much of it is drawn. */
  private drawSlash(
    ctx: CanvasRenderingContext2D,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    grow: number,
    alpha: number,
    width: number
  ): void {
    if (alpha <= 0.01 || grow <= 0.01) return;
    const g = clamp01(grow);
    const ex = x0 + (x1 - x0) * g;
    const ey = y0 + (y1 - y0) * g;
    const dx = ex - x0;
    const dy = ey - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const mx = (x0 + ex) / 2;
    const my = (y0 + ey) / 2;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.shadowColor = '#fbbf24';
    ctx.shadowBlur = 22;
    ctx.fillStyle = `rgba(255, 244, 200, ${clamp01(alpha)})`;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(mx + nx * width, my + ny * width, ex, ey);
    ctx.quadraticCurveTo(mx - nx * width * 0.25, my - ny * width * 0.25, x0, y0);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = `rgba(255, 255, 255, ${clamp01(alpha)})`;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(mx + nx * width * 0.45, my + ny * width * 0.45, ex, ey);
    ctx.quadraticCurveTo(mx, my, x0, y0);
    ctx.fill();
    ctx.restore();
  }

  private drawSparks(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    age: number,
    life: number,
    count: number,
    spread: number,
    biasX: number,
    seed: number
  ): void {
    if (age < 0 || age > life) return;
    const p = age / life;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const ang = hash(i * 5.3 + seed) * Math.PI * 2;
      const spd = spread * (0.35 + hash(i * 2.1 + seed) * 0.9);
      const d = easeOut(p) * spd;
      const px = x + Math.cos(ang) * d + biasX * p;
      const py = y + Math.sin(ang) * d + p * p * 60;
      const tail = 0.12 * spd * (1 - p);
      ctx.strokeStyle = `rgba(255, ${190 + Math.floor(hash(i + seed) * 60)}, 90, ${1 - p})`;
      ctx.lineWidth = 1.2 + hash(i * 9 + seed) * 2.4;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - Math.cos(ang) * tail, py - Math.sin(ang) * tail);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawLightning(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, seed: number, rgb: string): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(${rgb}, 0.9)`;
    ctx.shadowColor = `rgb(${rgb})`;
    ctx.shadowBlur = 12;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    for (let i = 1; i < 7; i++) {
      const q = i / 7;
      ctx.lineTo(x0 + (x1 - x0) * q + (hash(seed + i) - 0.5) * 38, y0 + (y1 - y0) * q + (hash(seed + i * 3) - 0.5) * 38);
    }
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  private applyCamera(ctx: CanvasRenderingContext2D, shake: number, zoom: number, fx: number, fy: number, frame: number): void {
    const sx = (hash(frame * 1.3) - 0.5) * 2 * shake;
    const sy = (hash(frame * 2.7 + 9) - 0.5) * 2 * shake;
    ctx.translate(fx + sx, fy + sy);
    ctx.scale(zoom, zoom);
    ctx.translate(-fx, -fy);
  }

  // =========================================================================
  // ACT 1 — SD STAGE: ENTRY, STAND-OFF, DASH STRIKE
  // =========================================================================

  private renderAct1(ctx: CanvasRenderingContext2D, t: number): void {
    const frame = Math.floor(t * 24);
    const sdEnemy = this.images.get('sd_enemy');
    const sdIdle = this.images.get('sd_hero_idle');
    const sdSlash = this.images.get('sd_hero_slash') ?? sdIdle;
    const clipA = this.readyVideo('vid_sdn_1_charge');
    const clipB = this.readyVideo('vid_sdn_2_slash');
    const clipIn = this.readyVideo('vid_sdn_0_flyin');

    if (this.videos.has('vid_sdn_1_charge') && this.videos.has('vid_sdn_2_slash')) {
      // Fully animated stage: two generated clips that share a keyframe at the hand-off,
      // drawn edge to edge. Only the camera settle and the fade-in are added here.
      const settle = easeOut(t / 1.2);
      const hit = t - ACT1_HIT_TIME;
      const shakeAmp = hit >= 0 && hit < 0.5 ? (1 - hit / 0.5) * 7 : 0;
      this.drawMediaCover(
        ctx,
        (t < ACT1_CLIP_A_START ? clipIn ?? clipA : t < ACT1_CLIP_B_START ? clipA : clipB) ?? clipA ?? clipB,
        1.04 - settle * 0.04,
        (hash(frame) - 0.5) * shakeAmp,
        (hash(frame + 5) - 0.5) * shakeAmp
      );
      if (t < 0.5) {
        ctx.fillStyle = `rgba(0, 0, 0, ${1 - t / 0.5})`;
        ctx.fillRect(0, 0, STAGE_W, VIEW_H);
      }
      return;
    }

    // ---- strike timeline (procedural path) ----
    const s = t - 5.6; // local time of the attack beat
    const CHARGE = 0.7;
    const DASH_END = 0.92;
    const HIT_STOP_END = 1.22;
    const HIT_X = 520;

    let shake = 0;
    let zoom = 1;
    let focusX = STAGE_W / 2;
    if (s >= DASH_END && s < 2.0) shake = 16 * (1 - (s - DASH_END) / 1.08);
    if (s >= 0 && s < CHARGE) {
      zoom = 1 + easeOut(s / CHARGE) * 0.05;
      focusX = SD_PLAYER_X;
    } else if (s >= CHARGE && s < DASH_END) {
      zoom = 1.05;
      focusX = SD_PLAYER_X - ((s - CHARGE) / (DASH_END - CHARGE)) * 500;
    } else if (s >= DASH_END) {
      zoom = 1.05 + easeOut((s - DASH_END) / 0.3) * 0.07 - easeOut((s - HIT_STOP_END) / 1.4) * 0.08;
      focusX = 430;
    }

    ctx.save();
    this.applyCamera(ctx, shake, zoom, focusX, SD_Y, frame);

    const dashing = s >= CHARGE && s < DASH_END;
    this.drawArena(ctx, t, t < 1.3 ? 0.5 * (1 - t / 1.3) : dashing ? 1 : s >= DASH_END && s < 1.5 ? 0.4 : 0);

    // ---- enemy (left, facing right) ----
    const enemyIn = easeOutBack(t / 1.1);
    let ex = -170 + (SD_ENEMY_X + 170) * enemyIn;
    let ey = SD_Y + Math.sin(t * 2.8 + 1.2) * 6;
    let enemyRot = Math.sin(t * 1.4 + 0.5) * 0.018;
    let enemyWhite = 0;
    // Two probing shots during the stand-off: recoil kick
    const shots = [3.25, 3.75];
    for (const st of shots) {
      const a = t - st;
      if (a >= 0 && a < 0.25) ex -= (1 - a / 0.25) * 9;
    }
    if (s >= DASH_END) {
      const k = s - DASH_END;
      enemyWhite = k < 0.3 ? 1 - k / 0.3 : 0;
      const knock = k < 0.3 ? (hash(frame) - 0.5) * 14 : 0; // hit-stop rattle
      ex += knock - easeOut(k / 0.5) * 34 + easeOut((k - 0.6) / 1.2) * 20;
      ey += k < 0.3 ? (hash(frame + 4) - 0.5) * 10 : 0;
      enemyRot = -0.1 * (1 - clamp01((k - 0.3) / 1.4));
    }
    this.drawSd(ctx, sdEnemy, ex, ey, {
      rot: enemyRot,
      scaleY: 1 + Math.sin(t * 2.8 + 1.2) * 0.012,
      glow: '#a855f7',
      glowBlur: 14 + Math.sin(t * 3) * 5,
      white: enemyWhite,
    });

    // ---- hero (right, facing left) ----
    const allyIn = easeOut(t / 1.35);
    let ax = STAGE_W + 200 - (STAGE_W + 200 - SD_PLAYER_X) * allyIn;
    let ay = SD_Y + Math.sin(t * 2.6) * 6;
    let sprite = sdIdle;
    let sclX = 1;
    let sclY = 1 + Math.sin(t * 2.6) * 0.012;
    let rot = Math.sin(t * 1.3) * 0.018;
    let glowBlur = 12;
    let white = 0;

    // Entry: boost in with afterimages, then a braking squash
    if (t < 1.35) {
      for (let g = 3; g >= 1; g--) {
        this.drawSd(ctx, sdIdle, ax + g * 58 * (1 - allyIn * 0.6), ay, { alpha: 0.2 / g + 0.05, scaleX: 1.08 });
      }
      sclX = 1.1 - allyIn * 0.1;
    }

    // Stand-off shots are parried: block flash + tiny pushback
    for (const st of shots) {
      const a = t - st - 0.07;
      if (a >= 0 && a < 0.3) {
        ax += (1 - a / 0.3) * 10;
        white = Math.max(white, (1 - a / 0.3) * 0.5);
      }
    }

    if (s >= 0) {
      sprite = sdSlash;
      if (s < CHARGE) {
        // Anticipation: lean back, squash, exhaust builds
        const c = easeOut(s / CHARGE);
        ax = SD_PLAYER_X + c * 46;
        sclX = 1 - c * 0.08;
        sclY = 1 + c * 0.05;
        rot = c * 0.06;
        glowBlur = 12 + c * 26;
      } else if (s < DASH_END) {
        // Dash: stretched smear with ghost trail
        const d = easeIn((s - CHARGE) / (DASH_END - CHARGE));
        ax = SD_PLAYER_X + 46 - d * (SD_PLAYER_X + 46 - HIT_X);
        ay = SD_Y;
        sclX = 1.24;
        sclY = 0.9;
        rot = -0.05;
        glowBlur = 30;
        for (let g = 4; g >= 1; g--) {
          this.drawSd(ctx, sdSlash, ax + g * 74, ay, { alpha: 0.26 / g + 0.04, scaleX: 1.3, scaleY: 0.88 });
        }
      } else {
        // Hit-stop, then follow-through drift
        const k = s - DASH_END;
        ax = HIT_X - easeOut((k - 0.3) / 1.6) * 26;
        ay = SD_Y + (k > 0.3 ? Math.sin((k - 0.3) * 2.6) * 5 : 0);
        sclX = k < 0.3 ? 1.1 : 1;
        sclY = k < 0.3 ? 0.95 : 1;
        rot = k < 0.3 ? -0.06 : -0.02;
        glowBlur = 18;
      }
    }
    this.drawSd(ctx, sprite, ax, ay, { scaleX: sclX, scaleY: sclY, rot, glow: '#facc15', glowBlur, white });

    // ---- stand-off VFX ----
    if (t >= 1.3 && t < 1.7) {
      // Braking ring when the hero stops
      const b = (t - 1.3) / 0.4;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(255, 220, 140, ${1 - b})`;
      ctx.lineWidth = 5 * (1 - b);
      ctx.beginPath();
      ctx.ellipse(SD_PLAYER_X, SD_Y, 60 + b * 150, 40 + b * 110, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (let i = 0; i < shots.length; i++) {
      const a = t - shots[i];
      if (a < 0 || a > 0.45) continue;
      const gx = SD_ENEMY_X + 96;
      const gy = SD_Y + 20;
      const hx = SD_PLAYER_X - 86;
      const hy = SD_Y - 6 + i * 22;
      // Muzzle flash + tracer
      this.drawStar(ctx, gx, gy, 60, 1 - a / 0.12, '255, 170, 220', 0.4);
      if (a < 0.14) {
        const head = clamp01(a / 0.07);
        const tail = clamp01((a - 0.05) / 0.09);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(255, 150, 230, 0.95)';
        ctx.shadowColor = '#e879f9';
        ctx.shadowBlur = 14;
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(gx + (hx - gx) * tail, gy + (hy - gy) * tail);
        ctx.lineTo(gx + (hx - gx) * head, gy + (hy - gy) * head);
        ctx.stroke();
        ctx.restore();
      }
      // Parry spark at the hero's blade
      this.drawImpactBurst(ctx, hx, hy, (a - 0.07) / 0.22, 70, frame);
      this.drawSparks(ctx, hx, hy, a - 0.07, 0.38, 10, 110, 40, i * 50);
    }

    // ---- strike VFX ----
    if (s >= 0 && s < CHARGE) {
      // Energy gathering into the hero
      const c = s / CHARGE;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 22; i++) {
        const ang = hash(i * 4.1) * Math.PI * 2;
        const q = (hash(i * 2.2) + c * 1.6) % 1;
        const r0 = 230 * (1 - q) + 40;
        ctx.strokeStyle = `rgba(255, 215, 110, ${q * 0.8})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ax + Math.cos(ang) * r0, ay + Math.sin(ang) * r0);
        ctx.lineTo(ax + Math.cos(ang) * (r0 - 34), ay + Math.sin(ang) * (r0 - 34));
        ctx.stroke();
      }
      ctx.restore();
    }
    if (s >= DASH_END) {
      const k = s - DASH_END;
      this.drawSlash(ctx, SD_ENEMY_X + 190, SD_Y - 150, SD_ENEMY_X - 150, SD_Y + 150, k / 0.08, 1 - (k - 0.25) / 0.6, 54);
      this.drawImpactBurst(ctx, SD_ENEMY_X + 30, SD_Y, k / 0.42, 250, frame);
      this.drawSparks(ctx, SD_ENEMY_X + 30, SD_Y, k, 0.9, 26, 300, -120, 7);
      this.drawSparks(ctx, SD_ENEMY_X + 30, SD_Y, k - 0.3, 0.8, 14, 220, -80, 91);
      if (k > 0.35) {
        // Wounded enemy arcs electricity while the hero holds the pose
        const arcs = hash(frame * 0.5) < 0.55 ? 2 : 0;
        for (let i = 0; i < arcs; i++) {
          this.drawLightning(ctx, ex + (hash(frame + i) - 0.5) * 160, ey - 90, ex + (hash(frame + i * 9) - 0.5) * 160, ey + 100, frame * 7 + i, '216, 150, 255');
        }
      }
    }

    // Build-up into the finisher: converging lines + rising glare on the blade
    if (s >= 2.2) {
      const q = clamp01((s - 2.2) / 1.4);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 30; i++) {
        const ang = hash(i * 3.7) * Math.PI * 2;
        const r1 = 900;
        const r0 = 520 - q * 300 + hash(i + frame) * 60;
        ctx.strokeStyle = `rgba(255, 236, 170, ${q * 0.35})`;
        ctx.lineWidth = 1 + hash(i) * 3;
        ctx.beginPath();
        ctx.moveTo(ax + Math.cos(ang) * r0, ay + Math.sin(ang) * r0);
        ctx.lineTo(ax + Math.cos(ang) * r1, ay + Math.sin(ang) * r1);
        ctx.stroke();
      }
      ctx.restore();
      this.drawStar(ctx, ax - 96, ay + 6, 60 + q * 240, q, '255, 240, 190', t * 1.5);
    }

    ctx.restore();

    // Full-frame hit flash (outside the camera so it covers the edges)
    if (s >= DASH_END && s < DASH_END + 0.16) {
      ctx.fillStyle = `rgba(255, 255, 255, ${0.85 * (1 - (s - DASH_END) / 0.16)})`;
      ctx.fillRect(0, 0, STAGE_W, VIEW_H);
    }

  }

  // =========================================================================
  // ACT 5 — SD STAGE: BISECTION, EXPLOSION, VICTORY POSE
  // =========================================================================

  private renderAct5(ctx: CanvasRenderingContext2D, lt: number): void {
    const t = this.currentTime;
    const frame = Math.floor(t * 24);
    const clip =
      lt < ACT5_SHEATHE_START
        ? this.readyVideo('vid_sdn_4_explode')
        : this.readyVideo('vid_sdn_5_sheathe') ?? this.readyVideo('vid_sdn_4_explode');

    if (this.videos.has('vid_sdn_4_explode')) {
      if (clip) this.drawMediaCover(ctx, clip, 1 + easeOut((lt - 9.3) / 3.0) * 0.05);
    } else {
      this.renderAct5Procedural(ctx, lt, t, frame);
    }

    // Fade up from the blackout
    if (lt < 0.35) {
      ctx.fillStyle = `rgba(0, 0, 0, ${1 - lt / 0.35})`;
      ctx.fillRect(0, 0, STAGE_W, VIEW_H);
    }
  }

  private renderAct5Procedural(ctx: CanvasRenderingContext2D, lt: number, t: number, frame: number): void {
    const sdEnemy = this.images.get('sd_enemy');
    const sdSlash = this.images.get('sd_hero_slash');
    const sdCrossed = this.images.get('sd_hero_crossed') ?? sdSlash;

    const CUT = 0.3; // slash line appears
    const SPLIT = 1.6; // halves start sliding
    const BOOM = 2.3; // detonation
    const POSE = 5.7; // hero folds arms

    let shake = 0;
    if (lt >= CUT && lt < CUT + 0.3) shake = 8;
    if (lt >= 0.6 && lt < BOOM) shake = 2 + ((lt - 0.6) / (BOOM - 0.6)) * 5;
    if (lt >= BOOM && lt < BOOM + 1.6) shake = 22 * (1 - (lt - BOOM) / 1.6);
    const finish = easeOut((lt - 6.3) / 3.0);
    const zoom = 1 + finish * 0.09;

    ctx.save();
    this.applyCamera(ctx, shake, zoom, SD_PLAYER_X - 120, SD_Y, frame);
    this.drawArena(ctx, t);

    // Explosion light spills over the whole arena
    const boomAge = lt - BOOM;
    if (boomAge >= 0 && boomAge < 3.6) {
      const a = boomAge < 0.2 ? boomAge / 0.2 : 1 - (boomAge - 0.2) / 3.4;
      const lg = ctx.createRadialGradient(SD_ENEMY_X, SD_Y, 40, SD_ENEMY_X, SD_Y, 1000);
      lg.addColorStop(0, `rgba(255, 170, 70, ${a * 0.55})`);
      lg.addColorStop(1, 'rgba(255, 90, 20, 0)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = lg;
      ctx.fillRect(-60, -60, STAGE_W + 120, VIEW_H + 120);
      ctx.restore();
    }

    // ---- hero (right) ----
    const ay = SD_Y + Math.sin(t * 2.4) * 5;
    const posed = lt >= POSE;
    const poseAge = lt - POSE;
    const pop = posed ? 1 + (1 - easeOutBack(poseAge / 0.35)) * 0.16 : 1;
    const rim = boomAge >= 0 && boomAge < 3 ? '#fb923c' : posed ? '#ef4444' : '#facc15';
    this.drawSd(ctx, posed ? sdCrossed : sdSlash, SD_PLAYER_X, ay, {
      scaleX: pop,
      scaleY: (posed ? pop : 1) * (1 + Math.sin(t * 2.4) * 0.012),
      rot: posed ? 0 : -0.02 + Math.sin(t * 1.3) * 0.012,
      glow: rim,
      glowBlur: boomAge >= 0 && boomAge < 3 ? 34 : 16,
      white: posed ? 1 - poseAge / 0.22 : 0,
    });
    if (posed) {
      // Pose ring + eye glint
      if (poseAge < 0.5) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(255, 120, 110, ${1 - poseAge / 0.5})`;
        ctx.lineWidth = 6 * (1 - poseAge / 0.5);
        ctx.beginPath();
        ctx.arc(SD_PLAYER_X, ay, 70 + easeOut(poseAge / 0.5) * 190, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      this.drawStar(ctx, SD_PLAYER_X - 16, ay - 62, 120, 1 - Math.abs(poseAge - 0.75) / 0.45, '255, 80, 80', poseAge * 1.2);
    }

    // ---- enemy (left) ----
    const cutX0 = SD_ENEMY_X + 150;
    const cutY0 = SD_Y - 150;
    const cutX1 = SD_ENEMY_X - 150;
    const cutY1 = SD_Y + 150;

    if (sdEnemy && lt < SPLIT) {
      const strain = clamp01((lt - CUT) / (SPLIT - CUT));
      const amp = lt < CUT ? 0 : 3 + strain * 13;
      const jx = (hash(frame * 1.9) - 0.5) * amp;
      const jy = (hash(frame * 3.1 + 2) - 0.5) * amp;
      this.drawSd(ctx, sdEnemy, SD_ENEMY_X + jx, SD_Y + Math.sin(t * 2.8) * (lt < CUT ? 5 : 0) + jy, {
        glow: '#ff2a48',
        glowBlur: 14 + strain * 26,
        white: lt >= CUT && lt < CUT + 0.2 ? 1 - (lt - CUT) / 0.2 : hash(frame) < strain * 0.35 ? 0.5 : 0,
      });
      if (lt >= CUT) {
        const k = lt - CUT;
        // Slash draws in fast, then lingers as a thin burning seam
        this.drawSlash(ctx, cutX0, cutY0, cutX1, cutY1, k / 0.07, 1 - (k - 0.2) / 0.5, 46);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(255, 236, 150, ${0.6 + hash(frame) * 0.4})`;
        ctx.shadowColor = '#f59e0b';
        ctx.shadowBlur = 16;
        ctx.lineWidth = 2 + strain * 4;
        ctx.beginPath();
        ctx.moveTo(SD_ENEMY_X + 120 + jx, SD_Y - 120 + jy);
        ctx.lineTo(SD_ENEMY_X - 120 + jx, SD_Y + 120 + jy);
        ctx.stroke();
        ctx.restore();
        this.drawSparks(ctx, SD_ENEMY_X, SD_Y, k, 0.6, 18, 240, -60, 3);
        // Short-circuit arcs and small pre-detonations as the frame gives out
        const arcs = hash(frame * 0.7) < 0.3 + strain * 0.5 ? 2 : 0;
        for (let i = 0; i < arcs; i++) {
          this.drawLightning(ctx, SD_ENEMY_X + (hash(frame + i) - 0.5) * 190, SD_Y - 110, SD_ENEMY_X + (hash(frame + i * 5) - 0.5) * 190, SD_Y + 110, frame * 3 + i, '200, 140, 255');
        }
        for (let i = 0; i < 4; i++) {
          const born = CUT + 0.35 + i * 0.26;
          this.drawImpactBurst(ctx, SD_ENEMY_X + (hash(i * 8.8) - 0.5) * 150, SD_Y + (hash(i * 4.4) - 0.5) * 150, (lt - born) / 0.28, 80, frame);
        }
      }
    } else if (sdEnemy && lt < BOOM + 0.25) {
      // True diagonal bisection: halves slide along the cut and tumble apart
      const sp = (lt - SPLIT) / (BOOM + 0.25 - SPLIT);
      const slide = easeOut(sp) * 44;
      const halves: Array<{ sign: number; tri: number[] }> = [
        { sign: 1, tri: [-200, -200, 200, -200, -200, 200] },
        { sign: -1, tri: [200, -200, 200, 200, -200, 200] },
      ];
      // Molten glow between the halves
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(255, 220, 130, ${0.9})`;
      ctx.shadowColor = '#fb923c';
      ctx.shadowBlur = 30;
      ctx.lineWidth = 6 + slide * 0.7;
      ctx.beginPath();
      ctx.moveTo(SD_ENEMY_X + 130, SD_Y - 130);
      ctx.lineTo(SD_ENEMY_X - 130, SD_Y + 130);
      ctx.stroke();
      ctx.restore();
      for (const h of halves) {
        ctx.save();
        ctx.translate(SD_ENEMY_X - h.sign * slide * 0.75, SD_Y - h.sign * slide * 0.75);
        ctx.rotate(-h.sign * sp * 0.09);
        ctx.beginPath();
        ctx.moveTo(h.tri[0], h.tri[1]);
        ctx.lineTo(h.tri[2], h.tri[3]);
        ctx.lineTo(h.tri[4], h.tri[5]);
        ctx.closePath();
        ctx.clip();
        this.drawSd(ctx, sdEnemy, (hash(frame) - 0.5) * 6, (hash(frame + 1) - 0.5) * 6, {
          white: hash(frame * 0.5) < 0.4 ? 0.6 : 0.15 + sp * 0.5,
        });
        ctx.restore();
      }
      for (let i = 0; i < 5; i++) {
        const born = SPLIT + i * 0.13;
        this.drawImpactBurst(ctx, SD_ENEMY_X + (hash(i * 6.1) - 0.5) * 190, SD_Y + (hash(i * 9.9) - 0.5) * 190, (lt - born) / 0.3, 110, frame);
      }
    }

    if (boomAge >= 0) this.drawExplosion(ctx, SD_ENEMY_X, SD_Y, boomAge, frame);
    this.drawEmbers(ctx, lt - 3.4);

    ctx.restore();

    // Detonation white frame
    if (boomAge >= 0 && boomAge < 0.3) {
      ctx.fillStyle = `rgba(255, 255, 255, ${1 - boomAge / 0.3})`;
      ctx.fillRect(0, 0, STAGE_W, VIEW_H);
    }
  }

  private drawExplosion(ctx: CanvasRenderingContext2D, x: number, y: number, age: number, frame: number): void {
    const LIFE = 4.4;
    if (age > LIFE) return;

    // Smoke first (normal blend) so the fire burns on top of it
    ctx.save();
    for (let i = 0; i < 9; i++) {
      const a = age - 0.35 - i * 0.09;
      if (a <= 0) continue;
      const p = clamp01(a / 3.4);
      const ang = hash(i * 3.9) * Math.PI * 2;
      const d = easeOut(p) * (90 + hash(i * 2.2) * 120);
      const r = 46 + easeOut(p) * (70 + hash(i * 5.5) * 60);
      const sx = x + Math.cos(ang) * d;
      const sy = y + Math.sin(ang) * d * 0.8 - p * 46;
      const g = ctx.createRadialGradient(sx, sy, r * 0.15, sx, sy, r);
      g.addColorStop(0, `rgba(70, 44, 40, ${0.75 * (1 - p)})`);
      g.addColorStop(1, 'rgba(30, 18, 22, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Shockwave rings
    for (let r = 0; r < 3; r++) {
      const rp = (age - r * 0.16) / 0.9;
      if (rp <= 0 || rp >= 1) continue;
      ctx.strokeStyle = `rgba(255, 226, 150, ${(1 - rp) * 0.9})`;
      ctx.lineWidth = 10 * (1 - rp) + 1;
      ctx.beginPath();
      ctx.ellipse(x, y, 40 + easeOut(rp) * (330 + r * 70), (40 + easeOut(rp) * (330 + r * 70)) * (r === 1 ? 0.34 : 1), r === 1 ? -0.5 : 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Staggered fireball cores: each blooms, churns and cools
    const cores = [
      [0, 0, 190, 0.0],
      [-84, -50, 132, 0.1],
      [90, -38, 126, 0.18],
      [-60, 66, 120, 0.27],
      [74, 58, 138, 0.36],
      [8, -110, 104, 0.5],
      [-128, 14, 96, 0.64],
      [130, 30, 92, 0.8],
      [20, 96, 110, 1.0],
    ];
    for (let i = 0; i < cores.length; i++) {
      const [ox, oy, maxR, delay] = cores[i];
      const a = age - delay;
      if (a <= 0) continue;
      const p = clamp01(a / 2.6);
      const rad = maxR * (0.25 + easeOut(p * 2.2) * 0.85) * (1 + (hash(frame + i) - 0.5) * 0.08);
      const alpha = p < 0.3 ? 1 : Math.pow(1 - (p - 0.3) / 0.7, 1.6);
      const cx = x + ox * (1 + p * 0.3);
      const cy = y + oy * (1 + p * 0.3) - p * 26;
      const fg = ctx.createRadialGradient(cx, cy, rad * 0.05, cx, cy, rad);
      // The white-hot heart only lasts for the bloom; afterwards the core cools to amber
      const heat = clamp01(1 - p * 2.6);
      fg.addColorStop(0, `rgba(255, ${Math.round(200 + 55 * heat)}, ${Math.round(90 + 145 * heat)}, ${alpha})`);
      fg.addColorStop(0.3, `rgba(255, ${Math.round(150 + 55 * heat)}, 50, ${alpha * 0.95})`);
      fg.addColorStop(0.65, `rgba(240, 70, 20, ${alpha * 0.7})`);
      fg.addColorStop(1, 'rgba(120, 10, 10, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    this.drawImpactBurst(ctx, x, y, age / 0.55, 520, frame);
    this.drawSparks(ctx, x, y, age, 1.6, 44, 520, -30, 17);

    // Armor shards tumbling outward
    ctx.save();
    for (let i = 0; i < 16; i++) {
      const p = age / 2.4;
      if (p >= 1) break;
      const ang = hash(i * 7.3) * Math.PI * 2;
      const d = easeOut(p) * (220 + hash(i * 1.7) * 330);
      const sx = x + Math.cos(ang) * d;
      const sy = y + Math.sin(ang) * d * 0.8 + p * p * 70;
      const sz = 7 + hash(i * 3.3) * 13;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(age * (4 + hash(i) * 8) * (i % 2 ? 1 : -1));
      ctx.globalAlpha = 1 - p;
      ctx.fillStyle = i % 3 === 0 ? '#2a1418' : '#8f1d2c';
      ctx.strokeStyle = 'rgba(255, 190, 120, 0.9)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-sz, -sz * 0.5);
      ctx.lineTo(sz, -sz * 0.2);
      ctx.lineTo(sz * 0.2, sz);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  private drawEmbers(ctx: CanvasRenderingContext2D, age: number): void {
    if (age <= 0) return;
    const fade = clamp01(age / 1.2);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 60; i++) {
      const rise = 22 + hash(i * 2.7) * 60;
      const x = hash(i * 9.3) * STAGE_W + Math.sin(age * (0.6 + hash(i)) + i) * 26;
      const y = ((((hash(i * 5.9) * VIEW_H - age * rise) % VIEW_H) + VIEW_H) % VIEW_H);
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(age * 3 + i));
      ctx.fillStyle = `rgba(255, ${110 + Math.floor(hash(i) * 90)}, 60, ${fade * tw * 0.8})`;
      ctx.beginPath();
      ctx.arc(x, y, 1.2 + hash(i * 1.1) * 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // =========================================================================
  // ACT 3 — FULL-PROPORTION MULTI-CUT FINISHER MOVIE
  // =========================================================================

  private drawMediaCover(
    ctx: CanvasRenderingContext2D,
    media: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement | null | undefined,
    zoom = 1.0,
    panX = 0,
    panY = 0,
    flipX = false
  ): void {
    const mw = !media ? 1280 : media instanceof HTMLVideoElement ? media.videoWidth || 1280 : media.width;
    const mh = !media ? 720 : media instanceof HTMLVideoElement ? media.videoHeight || 720 : media.height;
    const scale = Math.max(STAGE_W / mw, VIEW_H / mh) * zoom;
    const dw = mw * scale;
    const dh = mh * scale;

    if (!media) return;
    ctx.save();
    ctx.translate(STAGE_W / 2 + panX, VIEW_H / 2 + panY);
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(media, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
  }

  private renderAct3Movie(ctx: CanvasRenderingContext2D, t: number): void {
    const frame = Math.floor(t * 24);
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, STAGE_W, VIEW_H);

    if (t < 11.4) {
      // 3A: pilot cut-in — punch-in, slide, shout shake, streaks
      const p = (t - 10.2) / 1.2;
      const img02 = this.images.get('img_02_pilot_cutin');
      if (img02) {
        const settle = easeOut(p / 0.25);
        this.drawMediaCover(
          ctx,
          img02,
          1.2 - settle * 0.13 + p * 0.03,
          (1 - settle) * 220 + (hash(frame) - 0.5) * 7,
          8 + (hash(frame + 3) - 0.5) * 7
        );
      }
      this.drawSpeedLines(ctx, t, 0.38, '255, 200, 160');
    } else if (t < 15.9) {
      // 3B: blade assembly — frame extends from the hilt, plates lock on one by one
      // (mirrored so the weapon points right-to-left like the stage)
      const vid01 = this.readyVideo('vid_01g_blade_assembly');
      const img01 = this.images.get('img_01_space_standoff');
      const p = (t - 11.4) / 4.5;
      if (vid01) this.drawMediaCover(ctx, vid01, 1.05, 0, 10, true);
      else if (img01) this.drawMediaCover(ctx, img01, 1.05 + p * 0.1, p * 30, 10, true);
    } else if (t < 17.5) {
      // 3C: golden-eye awakening — animated clip, no overlaid glow
      const vidEye = this.readyVideo('vid_03e_eyes_awaken');
      const img03 = this.images.get('img_03_golden_eyes_slit');
      const p = (t - 15.9) / 1.6;
      if (vidEye) this.drawMediaCover(ctx, vidEye, 1.03 + p * 0.04, 0, 10);
      else if (img03) this.drawMediaCover(ctx, img03, 1.03 + easeOut(p) * 0.1, 0, 10);
    } else if (t < 22.4) {
      // 3D: take-off — straight from the eye shot, greatsword swung overhead (mirrored like 3B)
      const vidTk = this.readyVideo('vid_03g_takeoff');
      if (vidTk) this.drawMediaCover(ctx, vidTk, 1.05, 0, 10, true);
    } else if (t < 27.2) {
      // 3E: white light pillar
      const vid03 = this.readyVideo('vid_03h_pillar_ascent') ?? this.readyVideo('vid_03_light_pillar');
      const img04 = this.images.get('img_04_light_pillar');
      if (vid03) this.drawMediaCover(ctx, vid03, 1.05, 0, 10);
      else if (img04) this.drawMediaCover(ctx, img04, 1.05 + ((t - 22.4) / 4.8) * 0.08, 0, 10);
    } else if (t < 30.2) {
      // 3F: raw pencil/ink roar
      const p = (t - 27.2) / 3.0;
      if (p > 0.92) return; // black impact frames before the cleave
      const vid04 = this.readyVideo('vid_04_genga_impact_roar');
      const img05 = this.images.get('img_05_genga_ink_roar');
      const jx = (hash(frame) - 0.5) * 12;
      if (vid04) this.drawMediaCover(ctx, vid04, 1.04 + p * 0.12, jx, 8);
      else if (img05) this.drawMediaCover(ctx, img05, 1.04 + p * 0.24, jx, 8);
    } else {
      // 3G: colossal cleave, then an impact freeze-frame
      const vid05 = this.readyVideo('vid_05_colossal_cleave');
      const img06 = this.images.get('img_06_colossal_cleave');
      const hold = clamp01((t - 37.9) / 0.7);
      const shakeAmp = t < 31.2 ? 5 : t < 37.9 ? 14 : 6 * (1 - hold);
      const sx = (hash(frame) - 0.5) * shakeAmp;
      const sy = (hash(frame + 5) - 0.5) * shakeAmp * 0.6;
      const zoom = 1.05 + easeOut(hold) * 0.12;

      if (vid05) this.drawMediaCover(ctx, vid05, zoom, sx, 10 + sy);
      else if (img06) this.drawMediaCover(ctx, img06, zoom, sx, 10 + sy);

      if (t >= 37.9) {
        // Freeze-frame treatment: hard flash, darkened edges, converging lines
        const fl = 1 - (t - 37.9) / 0.18;
        if (fl > 0) {
          ctx.fillStyle = `rgba(255, 255, 255, ${fl})`;
          ctx.fillRect(0, 0, STAGE_W, VIEW_H);
        }
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 40; i++) {
          const ang = hash(i * 3.7) * Math.PI * 2;
          const r0 = 300 + hash(i + frame) * 120;
          ctx.strokeStyle = `rgba(255, 240, 200, ${0.28 + hash(i) * 0.25})`;
          ctx.lineWidth = 1 + hash(i * 2) * 4;
          ctx.beginPath();
          ctx.moveTo(430 + Math.cos(ang) * r0, 300 + Math.sin(ang) * r0 * 0.7);
          ctx.lineTo(430 + Math.cos(ang) * 1300, 300 + Math.sin(ang) * 1300);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (t >= 31.2 && t <= 33.8) drawCriticalPopup(ctx, 37190, t - 31.2);

      // White-out into the return blackout
      if (t >= 37.9) {
        ctx.fillStyle = `rgba(255, 255, 255, ${easeIn((t - 37.9) / 0.7)})`;
        ctx.fillRect(0, 0, STAGE_W, VIEW_H);
      }
    }

    // Flash-cut on every edit point so the movie reads as hard cuts, not slideshow swaps
    for (const c of SAKUGA_CUTS) {
      const a = t - c;
      if (a >= 0 && a < 0.14) {
        ctx.fillStyle = `rgba(255, 255, 255, ${(1 - a / 0.14) * 0.9})`;
        ctx.fillRect(0, 0, STAGE_W, VIEW_H);
      }
    }

    // Cinema bars for the movie only
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, STAGE_W, 14);
    ctx.fillRect(0, VIEW_H - 14, STAGE_W, 14);
  }

  // =========================================================================
  // HUD STATE
  // =========================================================================


  // =========================================================================
  // MODULAR SKILL MODE — render, attack-matched VFX, HUD
  // =========================================================================

  private renderModular(ctx: CanvasRenderingContext2D, t: number): void {
    const c = this.combo();
    const frame = Math.floor(t * 24);
    const rel = t - c.impactT;
    const inAtk = t < c.p1;

    let shake = 0;
    const heavy = this.heavyHit(c);
    if (!inAtk) {
      const amp = c.defKey === 'hit' ? (c.atkKey === 'beam' || c.atkKey === 'rush' ? 15 : c.atkKey === 'missile' ? 7 : 12) : c.defKey === 'evade' && c.enemyAtk ? 0 : 4;
      const evs = c.atkKey === 'missile' && c.defKey === 'guard' ? [0, 0.1, 0.2, 0.3, 0.4] : c.hits.map((h) => h.rel);
      for (const r of evs) {
        const a = rel - r;
        if (a >= 0 && a < 0.5) shake = Math.max(shake, amp * (1 - a / 0.5));
      }
      // cascading explosions keep rattling the whole screen
      if (heavy) for (const b of [0.06, 0.18, 0.3]) {
        const a = rel - b;
        if (a >= 0 && a < 0.4) shake = Math.max(shake, 10 * (1 - a / 0.4));
      }
    }
    // whole-screen shake: stage, HUD bars, dialogue box and portrait move together
    const gsx = (hash(frame * 1.7 + 3) - 0.5) * 2 * shake;
    const gsy = (hash(frame * 2.3 + 11) - 0.5) * 1.6 * shake;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.save();
    ctx.translate(gsx, gsy);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, STAGE_W, VIEW_H);
    ctx.clip();
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, STAGE_W, VIEW_H);

    // Warm the defender frame cache during the last moments of phase 1 (zero-stall hard cut)
    if (inAtk && t > c.p1 - 0.5) this.readyVideo(c.def.key);
    const media = inAtk ? this.readyVideo(c.atk.key) : this.readyVideo(c.def.key);

    // zoom punch-in on the impact point: snap to 1.12x during hit-stop, ease back to 1.02x
    const HS = BattleDirector.HITSTOP;
    let pz = 1;
    if (!inAtk && c.defKey === 'hit' && rel >= 0) pz = rel < HS ? 1.12 / 1.02 : rel < HS + 0.45 ? 1 + (1.12 / 1.02 - 1) * (1 - easeOut((rel - HS) / 0.45)) : 1;
    ctx.save();
    if (pz !== 1) {
      ctx.translate(c.def.x, c.def.y);
      ctx.scale(pz, pz);
      ctx.translate(-c.def.x, -c.def.y);
    }
    // 疾風・影刃's evade window is the clip's own phantom side-dash, so it needs no Canvas dodge
    if (!inAtk && (c.enemyAtk || c.foe !== 'mob') && c.defKey === 'evade' && !(c.enemyAtk && c.tgt === 'shadow')) {
      // heroes burst up-right; the boss phase-blinks up-left (away from the ally attacking from the right)
      const sxd = c.enemyAtk ? 1 : -1;
      // high-speed afterimage dodge: the hero bursts up-right, leaving ghost copies, and drifts back
      const dodge = (r: number) => (r < -0.12 ? 0 : r < 0.18 ? easeOut((r + 0.12) / 0.3) : r < 1.1 ? 1 : 1 - easeOut((r - 1.1) / 0.7));
      if (rel > -0.12 && rel < 0.9) {
        for (let g = 4; g >= 1; g--) {
          const kg = dodge(rel - g * 0.045);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.34 / g;
          this.drawMediaCover(ctx, media, 1.02 + 0.23 * kg, 150 * kg * sxd, -85 * kg);
          ctx.restore();
        }
      }
      const k = dodge(rel);
      ctx.save();
      ctx.globalAlpha = rel > -0.12 && rel < 0.9 ? 0.82 : 1;
      this.drawMediaCover(ctx, media, 1.02 + 0.23 * k, 150 * k * sxd, -85 * k);
      ctx.restore();
    } else {
      this.drawMediaCover(ctx, media, 1.02, 0, 0);
    }

    if (!inAtk) this.drawModVfx(ctx, c, rel);
    if (!inAtk && !c.enemyAtk && c.foe !== 'mob') this.drawBossReact(ctx, c, rel);
    if (!inAtk && c.enemyAtk && c.tgt === 'shadow' && c.defKey === 'evade') this.drawShadowAfterimage(ctx, c, rel);
    if (!inAtk && heavy && rel >= 0) this.drawCascade(ctx, c, rel);
    ctx.restore();

    // Impact flash (held at full strength through the hit-stop)
    const flashEnd = c.defKey === 'hit' ? HS + 0.16 : 0.16;
    if (!inAtk && rel >= 0 && rel < flashEnd) {
      const k = c.defKey === 'hit' ? (rel < HS ? 1 : 1 - (rel - HS) / 0.16) : 1 - rel / 0.16;
      if (c.defKey === 'hit' && c.enemyAtk) ctx.fillStyle = 'rgba(255, 110, 100, ' + (0.5 * k).toFixed(3) + ')';
      else if (c.defKey === 'hit' && c.atkKey === 'beam') ctx.fillStyle = 'rgba(210, 250, 255, ' + (0.6 * k).toFixed(3) + ')';
      else if (c.defKey === 'hit') ctx.fillStyle = 'rgba(255, 250, 235, ' + (0.55 * k).toFixed(3) + ')';
      else if (c.defKey === 'guard') ctx.fillStyle = 'rgba(120, 240, 255, ' + (0.35 * k).toFixed(3) + ')';
      else ctx.fillStyle = 'rgba(120, 240, 255, 0)';
      ctx.fillRect(0, 0, STAGE_W, VIEW_H);
    }

    // Hard-cut transition: 1-2 frame white flash + diagonal speed lines that keep streaming
    // into the defender's first ~0.25 s, so both clips read as one continuous motion space
    const cutAge = t - c.p1;
    if (cutAge >= -0.06 && cutAge < 0.28) {
      const k = cutAge < 0 ? (cutAge + 0.06) / 0.06 : cutAge < 0.08 ? 1 : 1 - (cutAge - 0.08) / 0.2;
      this.drawCutLines(ctx, frame, clamp01(k) * 0.95, (cutAge + 0.06) * 2600, c.enemyAtk ? 1 : -1);
      if (cutAge >= 0 && cutAge < 0.08) {
        ctx.fillStyle = 'rgba(255, 255, 255, ' + (0.9 * (1 - cutAge / 0.08)).toFixed(3) + ')';
        ctx.fillRect(0, 0, STAGE_W, VIEW_H);
      }
    }

    // Snappy battle entry (~0.1 s): black snaps open behind a white speed-line burst
    if (t < 0.1) {
      ctx.fillStyle = 'rgba(0, 0, 0, ' + (1 - t / 0.1).toFixed(3) + ')';
      ctx.fillRect(0, 0, STAGE_W, VIEW_H);
    }
    if (t < 0.2) this.drawCutLines(ctx, frame, 0.8 * (1 - t / 0.2), t * 2600, c.enemyAtk ? 1 : -1);

    // Skill badge
    if (t < 1.7) {
      const a = Math.min(clamp01(t / 0.2), clamp01((1.7 - t) / 0.4));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(4, 4, 8, 0.72)';
      ctx.fillRect(0, 150, STAGE_W, 54);
      ctx.strokeStyle = '#e8c048';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 150);
      ctx.lineTo(STAGE_W, 150);
      ctx.moveTo(0, 204);
      ctx.lineTo(STAGE_W, 204);
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 30px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
      ctx.fillStyle = '#ffe9a8';
      ctx.fillStyle = c.enemyAtk ? '#ffb0a8' : '#ffe9a8';
      ctx.fillText(c.enemyAtk ? (isBossUnit(c.atk.unit) ? '敵軍頭目・' : '敵軍小兵・') + c.atk.tag + '　' + c.atk.title : '小招' + c.atk.tag + '　' + c.atk.title + '　　EN -' + c.atk.enCost, STAGE_W / 2, 178);
      ctx.restore();
    }

    if (!inAtk && rel >= 0) this.drawModOutcome(ctx, c, rel);

    if (!inAtk && heavy && rel >= 0 && rel < 0.9) this.drawCritical(ctx, c, rel);
    this.drawPilotStrip(ctx, c, t, frame);

    ctx.restore();

    drawDualTopHuds(ctx, this.resolveModHudState(t, c));
    drawDialogueHud(ctx, this.resolveDialogueState(t));
    ctx.restore();
  }

  /** Diagonal white speed lines; dir 1 streams left-to-right, -1 right-to-left. */
  private drawCutLines(ctx: CanvasRenderingContext2D, frame: number, alpha: number, travel: number, dir: number): void {
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = clamp01(alpha);
    ctx.strokeStyle = '#ffffff';
    ctx.lineCap = 'round';
    for (let i = 0; i < 30; i++) {
      const y0 = hash(i * 3.1 + 0.5) * (VIEW_H + 480) - 240;
      const span = 260 + hash(i * 5.3) * 520;
      const x0 = ((hash(i * 7.7) * (STAGE_W + 900) + travel * (0.7 + hash(i) * 0.6)) % (STAGE_W + 900)) - 450;
      const xa = dir > 0 ? x0 : STAGE_W - x0;
      ctx.lineWidth = 1.5 + hash(i * 1.7 + frame * 0.01) * 5;
      ctx.beginPath();
      ctx.moveTo(xa, y0);
      ctx.lineTo(xa - dir * span, y0 + span * 0.42);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** 3 quick localized explosion bursts + sparks over ~0.35 s after a heavy blow. */
  private drawCascade(ctx: CanvasRenderingContext2D, c: ModCombo, rel: number): void {
    const bursts: [number, number, number, number][] = [
      [0.04, -30, 12, 1.0],
      [0.16, 62, -44, 0.85],
      [0.29, -14, -76, 1.25],
    ];
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    bursts.forEach(([bt, dx, dy, sc], bi) => {
      const a = rel - bt;
      if (a < 0 || a > 0.55) return;
      const p = a / 0.55;
      const x = c.def.x + dx;
      const y = c.def.y + dy;
      const R = (46 + 150 * easeOut(p)) * sc;
      const al = 1 - p;
      const g = ctx.createRadialGradient(x, y, 0, x, y, R);
      g.addColorStop(0, 'rgba(255, 255, 235, ' + al.toFixed(3) + ')');
      g.addColorStop(0.32, 'rgba(255, 196, 70, ' + (0.9 * al).toFixed(3) + ')');
      g.addColorStop(0.7, 'rgba(255, 86, 24, ' + (0.6 * al).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(120, 20, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineCap = 'round';
      for (let k = 0; k < 16; k++) {
        const ang = hash(bi * 31 + k * 1.37) * Math.PI * 2;
        const r0 = R * 0.25 + 30 * p;
        const r1 = r0 + (40 + hash(k * 2.1 + bi) * 150) * easeOut(p) * sc;
        ctx.strokeStyle = 'rgba(255, 225, 130, ' + al.toFixed(3) + ')';
        ctx.lineWidth = 2 + hash(k + bi * 3) * 3;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(ang) * r0, y + Math.sin(ang) * r0);
        ctx.lineTo(x + Math.cos(ang) * r1, y + Math.sin(ang) * r1);
        ctx.stroke();
      }
    });
    ctx.restore();
  }

  /** Stylized CRITICAL! stamp at the hit-stop. */
  private drawCritical(ctx: CanvasRenderingContext2D, c: ModCombo, rel: number): void {
    const pop = easeOutBack(clamp01(rel / 0.12));
    const al = clamp01((0.9 - rel) / 0.25);
    ctx.save();
    ctx.globalAlpha = al;
    ctx.translate(c.def.x - 150, c.def.y - 120);
    ctx.rotate(-0.12);
    ctx.scale(0.6 + 0.4 * pop, 0.6 + 0.4 * pop);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'italic 900 64px "Times New Roman", Georgia, serif';
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#5a0800';
    ctx.shadowColor = '#ff3a10';
    ctx.shadowBlur = 24;
    ctx.strokeText('CRITICAL!', 0, 0);
    ctx.shadowBlur = 0;
    const g = ctx.createLinearGradient(0, -30, 0, 30);
    g.addColorStop(0, '#fffbe0');
    g.addColorStop(0.45, '#ffd23a');
    g.addColorStop(1, '#ff7a10');
    ctx.fillStyle = g;
    ctx.fillText('CRITICAL!', 0, 0);
    ctx.restore();
  }

  /** SRW-style diagonal pilot cut-in strip while the attacker launches (t 0.15-1.15 s). */
  private drawPilotStrip(ctx: CanvasRenderingContext2D, c: ModCombo, t: number, frame: number): void {
    const T0 = 0.15;
    const T1 = 1.15;
    if (t < T0 || t > T1) return;
    const inP = easeOut(clamp01((t - T0) / 0.16));
    const outP = clamp01((t - (T1 - 0.16)) / 0.16);
    const left = c.enemyAtk; // the mob attacks from the left
    const dir = left ? -1 : 1;
    const slide = (1 - inP) * STAGE_W * dir - outP * outP * STAGE_W * dir;
    const col = c.atk.unit === 'azure' ? '90, 220, 255' : c.atk.unit === 'enemy' ? '255, 74, 60' : c.atk.unit === 'bastion' ? '214, 186, 72' : c.atk.unit === 'obsidian' ? '205, 80, 255' : c.atk.unit === 'shadow' ? '60, 230, 255' : c.atk.unit === 'inferno' ? '255, 96, 40' : '255, 192, 64';
    const y0 = 222;
    const h = 166;
    const sk = 34;
    ctx.save();
    ctx.translate(slide + (hash(frame * 3.3) - 0.5) * 4, (hash(frame * 1.9) - 0.5) * 3);
    const band = () => {
      ctx.beginPath();
      ctx.moveTo(-10, y0 + sk);
      ctx.lineTo(STAGE_W + 10, y0 - sk);
      ctx.lineTo(STAGE_W + 10, y0 + h - sk);
      ctx.lineTo(-10, y0 + h + sk);
      ctx.closePath();
    };
    ctx.save();
    band();
    const bg = ctx.createLinearGradient(left ? 0 : STAGE_W, 0, left ? STAGE_W : 0, 0);
    bg.addColorStop(0, 'rgba(' + col + ', 0.42)');
    bg.addColorStop(0.45, 'rgba(8, 12, 26, 0.9)');
    bg.addColorStop(1, 'rgba(4, 6, 14, 0.92)');
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.clip();
    // streaming speed lines inside the strip
    ctx.lineCap = 'round';
    for (let i = 0; i < 34; i++) {
      const yy = y0 - sk + hash(i * 2.7) * (h + 2 * sk);
      const len = 120 + hash(i * 4.1) * 340;
      const xx = ((hash(i * 9.1) * (STAGE_W + 600) + t * 3200) % (STAGE_W + 600)) - 300;
      const xa = left ? xx : STAGE_W - xx;
      ctx.strokeStyle = i % 4 === 0 ? 'rgba(' + col + ', 0.55)' : 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 1 + hash(i * 1.3) * 3;
      ctx.beginPath();
      ctx.moveTo(xa, yy);
      ctx.lineTo(xa - dir * len, yy);
      ctx.stroke();
    }
    const img = this.portraitFor(c.atk.unit === 'azure' ? 'azure' : c.atk.unit === 'enemy' ? 'enemy' : c.atk.unit === 'bastion' ? 'bastion' : c.atk.unit === 'obsidian' ? 'obsidian' : c.atk.unit === 'shadow' ? 'shadow' : c.atk.unit === 'inferno' ? 'inferno' : 'grit');
    if (img) {
      const iw = (img as HTMLImageElement).naturalWidth || img.width;
      const ih = (img as HTMLImageElement).naturalHeight || img.height;
      const ph = h * 1.5;
      const pw = (iw / Math.max(1, ih)) * ph;
      const px = left ? 90 : STAGE_W - pw - 90;
      const py = y0 + h / 2 - ph * 0.42;
      ctx.drawImage(img, px + (hash(frame * 5.1) - 0.5) * 3, py, pw, ph);
      // rim light in the team colour
      const rg = ctx.createLinearGradient(px, 0, px + pw, 0);
      rg.addColorStop(left ? 1 : 0, 'rgba(' + col + ', 0.35)');
      rg.addColorStop(left ? 0.6 : 0.4, 'rgba(' + col + ', 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(px, py, pw, ph);
    }
    // pilot name + attack call
    ctx.textBaseline = 'middle';
    ctx.textAlign = left ? 'right' : 'left';
    const tx = left ? STAGE_W - 70 : 70;
    ctx.font = 'italic 900 46px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
    const name = c.script[0] ? c.script[0].speaker : '';
    ctx.strokeText(name, tx, y0 + h / 2 - 16);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(name, tx, y0 + h / 2 - 16);
    ctx.font = 'italic 800 26px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeText(c.atk.title, tx, y0 + h / 2 + 32);
    ctx.fillStyle = 'rgb(' + col + ')';
    ctx.fillText(c.atk.title, tx, y0 + h / 2 + 32);
    ctx.restore();
    // glowing team-colour borders
    ctx.save();
    ctx.shadowColor = 'rgb(' + col + ')';
    ctx.shadowBlur = 18;
    ctx.strokeStyle = 'rgba(' + col + ', 0.95)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-10, y0 + sk);
    ctx.lineTo(STAGE_W + 10, y0 - sk);
    ctx.moveTo(-10, y0 + h + sk);
    ctx.lineTo(STAGE_W + 10, y0 + h - sk);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-10, y0 + sk + 7);
    ctx.lineTo(STAGE_W + 10, y0 - sk + 7);
    ctx.moveTo(-10, y0 + h + sk - 7);
    ctx.lineTo(STAGE_W + 10, y0 + h - sk - 7);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  /** Attack-matched VFX on top of the defender clip. rel = seconds relative to the impact. */
  private drawModVfx(ctx: CanvasRenderingContext2D, c: ModCombo, rel: number): void {
    if (c.enemyAtk) {
      this.drawMobVfx(ctx, c, rel);
      return;
    }
    const tx = c.def.x;
    const ty = c.def.y;
    const miss = c.defKey === 'evade';
    const guard = c.defKey === 'guard';
    if (c.atkKey === 'beam') {
      this.drawBeamVfx(ctx, c, rel);
      return;
    }
    if (c.atkKey === 'missile') {
      this.drawMissileVfx(ctx, c, rel);
      return;
    }
    if (c.atkKey === 'railgun') {
      this.drawRailgunVfx(ctx, c, rel);
      return;
    }
    if (c.atkKey === 'dualslash') {
      this.drawDualSlashVfx(ctx, c, rel);
      return;
    }
    if (c.atkKey === 'shuriken') {
      this.drawShurikenVfx(ctx, c, rel);
      return;
    }
    ctx.save();
    if (c.atkKey === 'slash') {
      // Sweeping golden-crimson katana arc, top-right -> bottom-left through the target
      const head = clamp01((rel + 0.14) / 0.16);
      const fade = rel > 0.08 ? clamp01(1 - (rel - 0.08) / 0.3) : 1;
      if (head > 0 && fade > 0) {
        const cx = tx + 60;
        const cy = ty - 30;
        const R = 230;
        const a0 = -0.35 * Math.PI;
        const a1 = 0.85 * Math.PI;
        const N = 40;
        ctx.globalAlpha = fade;
        ctx.lineCap = 'round';
        ctx.shadowColor = '#ff5a1a';
        ctx.shadowBlur = 28;
        for (let i = 0; i < N; i++) {
          const p0 = i / N;
          const p1 = (i + 1) / N;
          if (p1 > head) break;
          const w = 4 + 26 * Math.sin(Math.PI * p0);
          ctx.strokeStyle = p0 < 0.5 ? 'rgba(255, 70, 40, 0.95)' : 'rgba(255, 200, 70, 0.95)';
          ctx.lineWidth = w;
          ctx.beginPath();
          ctx.arc(cx, cy, R, a0 + (a1 - a0) * p0, a0 + (a1 - a0) * p1);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255, 252, 230, 0.95)';
          ctx.lineWidth = w * 0.35;
          ctx.beginPath();
          ctx.arc(cx, cy, R, a0 + (a1 - a0) * p0, a0 + (a1 - a0) * p1);
          ctx.stroke();
        }
        ctx.shadowBlur = 0;
      }
    } else {
      // Golden crescent projectile flying in from the right edge
      const startX = STAGE_W + 160;
      let px: number;
      let alive = true;
      if (rel < 0) px = tx + (startX - tx) * clamp01(-rel / 0.35);
      else if (miss) px = tx - rel * 2600;
      else {
        px = tx;
        alive = rel < 0.04;
      }
      const py = ty;
      if (alive && px > -250) {
        for (let k = 3; k >= 0; k--) {
          ctx.globalAlpha = k === 0 ? 1 : 0.22 / k;
          this.drawCrescent(ctx, px + k * 70, py, 120);
        }
      }
      if (guard && rel >= 0 && rel < 0.5) {
        // Deflected fragment flies off up-right
        ctx.globalAlpha = clamp01(1 - rel / 0.5);
        ctx.save();
        ctx.translate(tx + rel * 900, py - rel * 700);
        ctx.rotate(-0.8 - rel * 6);
        this.drawCrescent(ctx, 0, 0, 60);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    // Impact star + spark spray (hit: gold, guard: cyan). Evade: nothing connects.
    if (!miss && rel >= 0 && rel < 0.7) {
      const col = guard ? '120, 240, 255' : '255, 200, 90';
      const k = clamp01(1 - rel / 0.3);
      if (k > 0) {
        ctx.save();
        ctx.translate(tx, ty);
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 150 * (0.6 + rel * 2));
        g.addColorStop(0, 'rgba(255, 255, 255, ' + k.toFixed(3) + ')');
        g.addColorStop(0.35, 'rgba(' + col + ', ' + (0.8 * k).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(' + col + ', 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 150 * (0.6 + rel * 2), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, ' + k.toFixed(3) + ')';
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + 0.2;
          const L = (i % 2 === 0 ? 170 : 90) * (0.7 + rel);
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * L, Math.sin(a) * L);
          ctx.lineTo(Math.cos(a + 0.12) * 14, Math.sin(a + 0.12) * 14);
          ctx.lineTo(Math.cos(a - 0.12) * 14, Math.sin(a - 0.12) * 14);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
      const fade = clamp01(1 - rel / 0.7);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 46; i++) {
        const a = hash(i * 2.3) * Math.PI * 2;
        const sp = 300 + hash(i * 4.1) * 900;
        const x = tx + Math.cos(a) * sp * rel;
        const y = ty + Math.sin(a) * sp * rel + 260 * rel * rel;
        ctx.strokeStyle = 'rgba(' + col + ', ' + fade.toFixed(3) + ')';
        ctx.lineWidth = 2 + hash(i) * 2.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - Math.cos(a) * 26, y - Math.sin(a) * 26);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  /** 鐵壁・金剛 twin railgun: two amber kinetic slugs streak right -> left into the target. */
  private drawRailgunVfx(ctx: CanvasRenderingContext2D, c: ModCombo, rel: number): void {
    const tx = c.def.x;
    const ty = c.def.y;
    const miss = c.defKey === 'evade';
    const guard = c.defKey === 'guard';
    const hitX = guard ? tx + 100 : tx;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.globalCompositeOperation = 'lighter';
    [0, 0.1].forEach((s, i) => {
      const p = (rel - (s - 0.14)) / 0.14;
      if (p < 0) return;
      if (!miss && p > 1.02) return;
      const head = STAGE_W + 120 - (STAGE_W + 120 - hitX) * p;
      if (head < -400) return;
      const by = ty - 18 + i * 34;
      const g = ctx.createLinearGradient(head, by, head + 520, by);
      g.addColorStop(0, 'rgba(255, 210, 90, 0.95)');
      g.addColorStop(1, 'rgba(255, 140, 30, 0)');
      ctx.shadowColor = '#ffb030';
      ctx.shadowBlur = 26;
      ctx.strokeStyle = g;
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(head + 520, by);
      ctx.lineTo(head, by);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255, 252, 230, 0.98)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(head + 240, by);
      ctx.lineTo(head, by);
      ctx.stroke();
      // spiral rail rings along the trail
      for (let k = 1; k <= 4; k++) {
        const rx = head + k * 110;
        ctx.strokeStyle = 'rgba(255, 200, 90, ' + (0.5 - k * 0.1).toFixed(3) + ')';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(rx, by, 8, 24 - k * 3, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    });
    if (!miss) {
      [0, 0.1].forEach((s, i) => {
        const r = rel - s;
        if (r < 0 || r > 0.6) return;
        const ix = hitX;
        const iy = ty - 18 + i * 34;
        const k = clamp01(1 - r / 0.3);
        const R = 150 * (0.5 + r * 2);
        const gg = ctx.createRadialGradient(ix, iy, 0, ix, iy, R);
        gg.addColorStop(0, 'rgba(255, 255, 240, ' + k.toFixed(3) + ')');
        gg.addColorStop(0.35, 'rgba(255, 180, 60, ' + (0.85 * k).toFixed(3) + ')');
        gg.addColorStop(1, 'rgba(255, 120, 20, 0)');
        ctx.fillStyle = gg;
        ctx.beginPath();
        ctx.arc(ix, iy, R, 0, Math.PI * 2);
        ctx.fill();
        const f = clamp01(1 - r / 0.6);
        for (let j = 0; j < 26; j++) {
          const a = Math.PI + (hash(j * 2.9 + i * 5) - 0.5) * Math.PI * 1.2;
          const sp = 280 + hash(j * 3.7 + i) * 700;
          const x = ix - Math.cos(a) * sp * r;
          const y = iy + Math.sin(a) * sp * r + 200 * r * r;
          ctx.strokeStyle = 'rgba(255, 200, 100, ' + f.toFixed(3) + ')';
          ctx.lineWidth = 2 + hash(j) * 2;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + Math.cos(a) * 22, y - Math.sin(a) * 22);
          ctx.stroke();
        }
      });
    }
    ctx.restore();
  }

  /** Boss gravity cannon: a colossal violet-magenta beam sweeps left -> right with dark distortion rings at the hit. */
  private drawGravityBeam(ctx: CanvasRenderingContext2D, c: ModCombo, rel: number, hitX: number, ty: number): void {
    const miss = c.defKey === 'evade';
    if (rel < -0.2 || rel > 0.9) return;
    const front = rel < 0 ? -120 + (hitX + 120) * clamp01((rel + 0.2) / 0.2) : miss ? hitX + (STAGE_W + 200 - hitX) * clamp01(rel / 0.15) : hitX;
    const fade = rel > 0.5 ? clamp01(1 - (rel - 0.5) / 0.4) : 1;
    const th = (78 + 18 * Math.sin(rel * 60)) * (rel < 0 ? 0.7 : 1);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, ty - th, 0, ty + th);
    g.addColorStop(0, 'rgba(120, 20, 200, 0)');
    g.addColorStop(0.3, 'rgba(170, 50, 255, 0.75)');
    g.addColorStop(0.5, 'rgba(255, 210, 255, 0.98)');
    g.addColorStop(0.7, 'rgba(230, 60, 220, 0.75)');
    g.addColorStop(1, 'rgba(120, 20, 200, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(-60, ty - th, front + 60, th * 2);
    // swirling dark-matter streaks inside the beam
    for (let i = 0; i < 14; i++) {
      const yy = ty + (hash(i * 4.3) - 0.5) * th * 1.4;
      const x0 = ((hash(i * 2.2) * 900 + rel * 2400) % 900) - 100;
      if (x0 > front) continue;
      ctx.strokeStyle = 'rgba(40, 0, 70, 0.55)';
      ctx.lineWidth = 3 + hash(i) * 4;
      ctx.beginPath();
      ctx.moveTo(x0, yy);
      ctx.lineTo(Math.min(front, x0 + 160), yy + (hash(i * 9) - 0.5) * 20);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    if (!miss && rel >= 0) {
      for (let k = 0; k < 4; k++) {
        const r = rel - k * 0.09;
        if (r < 0 || r > 0.7) continue;
        const R = 40 + r * 520;
        ctx.strokeStyle = 'rgba(' + (k % 2 ? '60, 0, 90' : '230, 120, 255') + ', ' + (0.8 * (1 - r / 0.7)).toFixed(3) + ')';
        ctx.lineWidth = 10 - k * 1.5;
        ctx.beginPath();
        ctx.ellipse(hitX, ty, R, R * 0.8, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      const vg = ctx.createRadialGradient(hitX, ty, 0, hitX, ty, 120);
      vg.addColorStop(0, 'rgba(10, 0, 20, ' + (0.7 * fade).toFixed(3) + ')');
      vg.addColorStop(1, 'rgba(10, 0, 20, 0)');
      ctx.fillStyle = vg;
      ctx.beginPath();
      ctx.arc(hitX, ty, 120, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Boss funnel barrage: 6 diamond magenta pods surround the target and fire criss-crossing violet lasers. */
  private drawFunnels(ctx: CanvasRenderingContext2D, c: ModCombo, rel: number, hitX: number, ty: number, shots: number[]): void {
    if (rel < -0.55 || rel > 1.0) return;
    const miss = c.defKey === 'evade';
    const enter = easeOut(clamp01((rel + 0.55) / 0.35));
    const leave = clamp01((rel - 0.75) / 0.25);
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const ang = -Math.PI * 0.85 + (i / 5) * Math.PI * 1.7 + Math.sin(rel * 3 + i) * 0.08;
      const R = 300 - 20 * Math.sin(rel * 5 + i);
      const fx = hitX - 60 + Math.cos(ang + Math.PI) * R * 0.9;
      const fy = ty + Math.sin(ang) * R * 0.55;
      // fly in from the left edge, then drift away
      const px = -80 + (fx + 80) * enter - leave * 400;
      const py = ty + (fy - ty) * enter - leave * 120;
      const shotT = shots[i % shots.length];
      const age = rel - shotT;
      if (age >= -0.08 && age < 0.14) {
        const k = age < 0 ? 0.35 : 1 - age / 0.14;
        const ex = miss ? px + (hitX - px) * 2.2 : hitX + (hash(i * 7) - 0.5) * 50;
        const ey = miss ? py + (ty - py) * 2.2 : ty + (hash(i * 3) - 0.5) * 70;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.shadowColor = '#ff40ff';
        ctx.shadowBlur = 20;
        ctx.strokeStyle = 'rgba(210, 90, 255, ' + (0.9 * k).toFixed(3) + ')';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255, 235, 255, ' + k.toFixed(3) + ')';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }
      // diamond pod
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ang + Math.PI / 2 + rel * 2);
      ctx.shadowColor = '#ff3cff';
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#2a0838';
      ctx.strokeStyle = 'rgba(255, 90, 240, 0.95)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.lineTo(13, 0);
      ctx.lineTo(0, 26);
      ctx.lineTo(-13, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 140, 255, 0.95)';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  /** 幻影雙刃斬: a cyan feint slash, then the real crossing pair of blades through the target. */
  private drawDualSlashVfx(ctx: CanvasRenderingContext2D, c: ModCombo, rel: number): void {
    const tx = c.def.x;
    const ty = c.def.y;
    const guard = c.defKey === 'guard';
    const miss = c.defKey === 'evade';
    ctx.save();
    ctx.lineCap = 'round';
    // phantom afterimage streaks rushing in from the right
    if (rel > -0.4 && rel < 0.05) {
      const k = clamp01((rel + 0.4) / 0.4);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 14; i++) {
        const y = ty - 150 + hash(i * 3.7) * 300;
        const x1 = STAGE_W + 100 - (STAGE_W + 100 - tx - 40) * k;
        const len = 220 + hash(i * 1.9) * 320;
        ctx.strokeStyle = 'rgba(80, ' + Math.round(200 + hash(i) * 55) + ', 255, ' + (0.6 * k).toFixed(3) + ')';
        ctx.lineWidth = 2 + hash(i * 2.3) * 4;
        ctx.beginPath();
        ctx.moveTo(x1 + len, y);
        ctx.lineTo(x1, y + (ty - y) * 0.15);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    const blade = (t0: number, x0: number, y0: number, x1: number, y1: number, core: string, glow: string) => {
      const head = clamp01((rel - t0 + 0.1) / 0.12);
      const fade = rel - t0 > 0.06 ? clamp01(1 - (rel - t0 - 0.06) / 0.3) : 1;
      if (head <= 0 || fade <= 0) return;
      const N = 26;
      ctx.globalAlpha = fade;
      ctx.shadowColor = glow;
      ctx.shadowBlur = 26;
      for (let i = 0; i < N; i++) {
        const p0 = i / N;
        const p1 = (i + 1) / N;
        if (p1 > head) break;
        const bow = (p: number) => Math.sin(Math.PI * p) * 50;
        const ax = x0 + (x1 - x0) * p0;
        const ay = y0 + (y1 - y0) * p0 - bow(p0);
        const bx = x0 + (x1 - x0) * p1;
        const by = y0 + (y1 - y0) * p1 - bow(p1);
        const w = 4 + 22 * Math.sin(Math.PI * p0);
        ctx.strokeStyle = core;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(245, 255, 255, 0.95)';
        ctx.lineWidth = w * 0.32;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    };
    const stopX = guard ? tx + 130 : tx;
    // feint (upper-right -> lower-left), then the real cross (lower-right -> upper-left) on the impact frame
    blade(-0.13, tx + 300, ty - 220, guard ? stopX : tx - 260, guard ? ty - 10 : ty + 190, 'rgba(60, 230, 255, 0.95)', '#30e0ff');
    blade(0, tx + 300, ty + 200, guard ? stopX : tx - 280, guard ? ty + 10 : ty - 200, 'rgba(150, 120, 255, 0.95)', '#8a7aff');
    if (!miss && rel >= 0 && rel < 0.5) {
      const k = clamp01(1 - rel / 0.3);
      ctx.globalCompositeOperation = 'lighter';
      const R = 140 * (0.6 + rel * 2);
      const g = ctx.createRadialGradient(stopX, ty, 0, stopX, ty, R);
      g.addColorStop(0, 'rgba(255, 255, 255, ' + k.toFixed(3) + ')');
      g.addColorStop(0.35, 'rgba(' + (guard ? '255, 220, 120' : '80, 230, 255') + ', ' + (0.85 * k).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(60, 200, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(stopX, ty, R, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 22; i++) {
        const a = hash(i * 2.9) * Math.PI * 2;
        const d = 30 + rel * (300 + hash(i) * 400);
        ctx.fillStyle = 'rgba(180, 250, 255, ' + (1 - rel / 0.5).toFixed(3) + ')';
        ctx.fillRect(stopX + Math.cos(a) * d, ty + Math.sin(a) * d * 0.7, 3, 3);
      }
    }
    ctx.restore();
  }

  /** 電磁手裏劍連射: five spinning cyan shuriken flying right -> left with electric trails. */
  private drawShurikenVfx(ctx: CanvasRenderingContext2D, c: ModCombo, rel: number): void {
    const tx = c.def.x;
    const ty = c.def.y;
    const guard = c.defKey === 'guard';
    const miss = c.defKey === 'evade';
    const hitX = guard ? tx + 120 : tx;
    const shots = [0, 0.08, 0.16, 0.24, 0.32];
    ctx.save();
    ctx.lineCap = 'round';
    shots.forEach((s0, i) => {
      const p = (rel - (s0 - 0.22)) / 0.22;
      if (p < 0) return;
      if (!miss && p > 1.02) return;
      const sx = STAGE_W + 80;
      const x = sx + (hitX - sx) * p;
      if (x < -200) return;
      const y = ty + (i - 2) * 26 + Math.sin(p * 6 + i) * 6;
      // electric trail
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(x, y, x + 260, y);
      g.addColorStop(0, 'rgba(90, 240, 255, 0.85)');
      g.addColorStop(1, 'rgba(90, 240, 255, 0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 1; k <= 6; k++) ctx.lineTo(x + k * 44, y + (hash(i * 7 + k + Math.floor(rel * 40)) - 0.5) * 16);
      ctx.stroke();
      // the spinning four-point star
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rel * 28 + i);
      ctx.shadowColor = '#40e8ff';
      ctx.shadowBlur = 18;
      ctx.fillStyle = 'rgba(210, 252, 255, 0.98)';
      ctx.strokeStyle = 'rgba(40, 200, 255, 1)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const r = k % 2 ? 7 : 24;
        const a = (k * Math.PI) / 4;
        if (k) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0a3c52';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.globalCompositeOperation = 'source-over';
    });
    if (!miss) {
      shots.forEach((s0, i) => {
        const r = rel - s0;
        if (r < 0 || r > 0.4) return;
        const k = clamp01(1 - r / 0.25);
        const ix = hitX;
        const iy = ty + (i - 2) * 26;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const R = 90 * (0.6 + r * 2);
        const g = ctx.createRadialGradient(ix, iy, 0, ix, iy, R);
        g.addColorStop(0, 'rgba(255, 255, 255, ' + k.toFixed(3) + ')');
        g.addColorStop(0.4, 'rgba(' + (guard ? '255, 220, 120' : '80, 230, 255') + ', ' + (0.8 * k).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(60, 200, 255, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(ix, iy, R, 0, Math.PI * 2);
        ctx.fill();
        // electric arcs
        ctx.strokeStyle = 'rgba(150, 245, 255, ' + k.toFixed(3) + ')';
        ctx.lineWidth = 2;
        for (let j = 0; j < 4; j++) {
          ctx.beginPath();
          ctx.moveTo(ix, iy);
          let ax = ix;
          let ay = iy;
          for (let q = 0; q < 4; q++) {
            ax += (hash(i * 13 + j * 5 + q) - 0.5) * 50;
            ay += (hash(i * 17 + j * 3 + q + 9) - 0.5) * 50;
            ctx.lineTo(ax, ay);
          }
          ctx.stroke();
        }
        ctx.restore();
      });
    }
    ctx.restore();
  }

  /** 紅蓮熔岩砲: molten beam left -> right, then a lava shockwave rolling along the ground. */
  private drawLavaBeam(ctx: CanvasRenderingContext2D, c: ModCombo, rel: number, hitX: number, ty: number): void {
    const miss = c.defKey === 'evade';
    ctx.save();
    ctx.lineCap = 'round';
    const grow = clamp01((rel + 0.18) / 0.18);
    const fade = rel > 0.45 ? clamp01(1 - (rel - 0.45) / 0.4) : 1;
    if (grow > 0 && fade > 0) {
      const endX = miss ? -100 + (STAGE_W + 300) * grow : -100 + (hitX + 100) * grow;
      const wob = Math.sin(rel * 60) * 4;
      ctx.globalAlpha = fade;
      ctx.globalCompositeOperation = 'lighter';
      ctx.shadowColor = '#ff4a10';
      ctx.shadowBlur = 40;
      ctx.strokeStyle = 'rgba(255, 70, 20, 0.85)';
      ctx.lineWidth = 78 + wob;
      ctx.beginPath();
      ctx.moveTo(-100, ty);
      ctx.lineTo(endX, ty);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255, 170, 40, 0.95)';
      ctx.lineWidth = 40 + wob;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 250, 210, 1)';
      ctx.lineWidth = 14;
      ctx.stroke();
      // molten droplets peeling off the beam
      for (let i = 0; i < 26; i++) {
        const px = -100 + hash(i * 4.3) * (endX + 100);
        const life = (rel * 2 + hash(i)) % 1;
        const py = ty + (hash(i * 2.1) - 0.5) * 60 + life * 90 * (hash(i * 5.5) > 0.5 ? 1 : -1);
        ctx.fillStyle = 'rgba(255, ' + Math.round(120 + hash(i) * 100) + ', 40, ' + (0.9 * (1 - life)).toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(px, py, 3 + hash(i * 3.1) * 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    // lava shockwave rolling outward along the ground
    if (!miss && rel >= 0.02 && rel < 1.1) {
      const k = (rel - 0.02) / 1.08;
      const gy = ty + 150;
      ctx.globalCompositeOperation = 'lighter';
      for (const dir of [-1, 1]) {
        const wx = hitX + dir * k * 520;
        const g = ctx.createRadialGradient(wx, gy, 0, wx, gy, 120);
        g.addColorStop(0, 'rgba(255, 200, 80, ' + (0.85 * (1 - k)).toFixed(3) + ')');
        g.addColorStop(0.5, 'rgba(255, 70, 20, ' + (0.6 * (1 - k)).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(255, 40, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(wx, gy, 140, 46, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255, 150, 50, ' + (1 - k).toFixed(3) + ')';
      ctx.lineWidth = 6 * (1 - k) + 1;
      ctx.beginPath();
      ctx.ellipse(hitX, gy, 60 + k * 520, 20 + k * 120, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** 獄炎霸王斧: a huge burning overhead cleave plus the 50 % splash shockwave ring. */
  private drawAxeCleave(ctx: CanvasRenderingContext2D, c: ModCombo, rel: number, hitX: number, ty: number): void {
    const guard = c.defKey === 'guard';
    const miss = c.defKey === 'evade';
    ctx.save();
    ctx.lineCap = 'round';
    const head = clamp01((rel + 0.16) / 0.16);
    const fade = rel > 0.1 ? clamp01(1 - (rel - 0.1) / 0.4) : 1;
    if (head > 0 && fade > 0) {
      const cx = hitX - 260;
      const cy = ty - 40;
      const R = 330;
      const a0 = -0.62 * Math.PI;
      const a1 = guard ? -0.05 * Math.PI : 0.3 * Math.PI;
      const N = 36;
      ctx.globalAlpha = fade;
      ctx.shadowColor = '#ff3a0a';
      ctx.shadowBlur = 34;
      for (let i = 0; i < N; i++) {
        const p0 = i / N;
        const p1 = (i + 1) / N;
        if (p1 > head) break;
        const w = 6 + 46 * Math.sin(Math.PI * p0);
        ctx.strokeStyle = p0 < 0.5 ? 'rgba(255, 60, 20, 0.95)' : 'rgba(255, 170, 40, 0.95)';
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.arc(cx, cy, R, a0 + (a1 - a0) * p0, a0 + (a1 - a0) * p1);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 248, 210, 0.95)';
        ctx.lineWidth = w * 0.3;
        ctx.beginPath();
        ctx.arc(cx, cy, R, a0 + (a1 - a0) * p0, a0 + (a1 - a0) * p1);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }
    if (!miss && rel >= 0 && rel < 0.9) {
      const k = rel / 0.9;
      ctx.globalCompositeOperation = 'lighter';
      // splash ring (the axe also scorches the neighbouring tiles)
      ctx.strokeStyle = 'rgba(255, 120, 30, ' + (1 - k).toFixed(3) + ')';
      ctx.lineWidth = 10 * (1 - k) + 2;
      ctx.beginPath();
      ctx.ellipse(hitX, ty + 120, 80 + k * 460, 26 + k * 110, 0, 0, Math.PI * 2);
      ctx.stroke();
      // rising embers
      for (let i = 0; i < 30; i++) {
        const px = hitX + (hash(i * 2.2) - 0.5) * 420;
        const py = ty + 140 - rel * (180 + hash(i * 3.3) * 260);
        ctx.fillStyle = 'rgba(255, ' + Math.round(110 + hash(i) * 120) + ', 40, ' + (1 - k).toFixed(3) + ')';
        ctx.fillRect(px, py, 3, 5);
      }
    }
    ctx.restore();
  }

  /** 疾風・影刃 dodge: cyan afterimage streaks over the clip's own phantom side-dash. */
  private drawShadowAfterimage(ctx: CanvasRenderingContext2D, c: ModCombo, rel: number): void {
    if (rel < -0.1 || rel > 0.9) return;
    const k = clamp01(1 - (rel + 0.1) / 1.0);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 12; i++) {
      const y = c.def.y - 150 + i * 28;
      ctx.strokeStyle = 'rgba(70, 235, 255, ' + (0.55 * k).toFixed(3) + ')';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(c.def.x - 160 + hash(i) * 40, y + 40);
      ctx.lineTo(c.def.x + 260 + hash(i * 3) * 80, y - 80);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Boss defender overlays: violet (黑曜) / crimson (紅蓮) energy barrier on GUARD, phase-blink streaks on MISS. */
  private drawBossReact(ctx: CanvasRenderingContext2D, c: ModCombo, rel: number): void {
    const tx = c.def.x;
    const ty = c.def.y;
    const inf = c.foe === 'inferno';
    const fillC = inf ? '255, 70, 20' : '160, 50, 255';
    const edgeC = inf ? '255, 200, 90' : '240, 120, 255';
    const blinkC = inf ? '255, 120, 40' : '230, 90, 255';
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (c.defKey === 'guard' && rel > -0.3 && rel < 1.6) {
      const a = Math.min(clamp01((rel + 0.3) / 0.15), clamp01((1.6 - rel) / 0.4));
      const bx = tx + 140;
      const R = 24;
      const hw = R * Math.sqrt(3);
      const fl = rel >= 0 && rel < 0.5 ? 1 - rel / 0.5 : 0;
      for (let row = -7; row <= 7; row++)
        for (let col = -2; col <= 2; col++) {
          const hx = bx + col * hw + (row % 2 ? hw / 2 : 0);
          const hy = ty + row * R * 1.5;
          const nx = (hx - bx) / 80;
          const ny = (hy - ty) / 200;
          const d2 = nx * nx + ny * ny;
          if (d2 > 1) continue;
          const ring = clamp01(1 - Math.abs(Math.hypot(hx - bx, hy - ty) - rel * 480) / 40) * fl;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const an = Math.PI / 6 + (k * Math.PI) / 3;
            const px = hx + Math.cos(an) * R * 0.92;
            const py = hy + Math.sin(an) * R * 0.92;
            if (k) ctx.lineTo(px, py);
            else ctx.moveTo(px, py);
          }
          ctx.closePath();
          ctx.fillStyle = 'rgba(' + fillC + ', ' + (a * (0.08 + 0.12 * d2 + 0.5 * ring)).toFixed(3) + ')';
          ctx.fill();
          ctx.strokeStyle = 'rgba(' + edgeC + ', ' + (a * (0.45 + 0.5 * ring)).toFixed(3) + ')';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
    } else if (c.defKey === 'evade' && rel > -0.05 && rel < 0.8) {
      const k = clamp01(1 - (rel + 0.05) / 0.85);
      for (let i = 0; i < 12; i++) {
        const y = ty - 140 + i * 26;
        ctx.strokeStyle = 'rgba(' + blinkC + ', ' + (0.6 * k).toFixed(3) + ')';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(tx + 140 - hash(i) * 40, y + 60);
        ctx.lineTo(tx - 240 - hash(i * 3) * 80, y - 110);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /** Enemy mob attacks (left -> right): crimson rifle bolts / plasma slash, hex shield on guard, sparks on hit. */
  private drawMobVfx(ctx: CanvasRenderingContext2D, c: ModCombo, rel: number): void {
    const tx = c.def.x;
    const ty = c.def.y;
    const guard = c.defKey === 'guard';
    const miss = c.defKey === 'evade';
    const shieldX = tx - 130;
    const hitX = guard ? shieldX : tx;
    const shots = c.atkKey === 'rifle' ? [0, 0.14, 0.28] : c.atkKey === 'funnel' ? [0, 0.1, 0.2, 0.3, 0.4, 0.5] : [0];
    // 鐵壁・金剛 raises a massive amber fortress shield instead of the cyan hex shield
    const fort = c.tgt === 'bastion';
    const shC = fort ? '255, 170, 50' : '80, 220, 255';
    const shE = fort ? '255, 232, 150' : '120, 240, 255';
    const shR = fort ? 30 : 26;
    const shW = fort ? 104 : 78;
    const shH = fort ? 215 : 175;
    ctx.save();
    ctx.lineCap = 'round';
    // hexagonal energy shield (cyan/gold) in front of the hero
    if (guard && rel > -0.3 && rel < 1.5) {
      const a = Math.min(clamp01((rel + 0.3) / 0.15), clamp01((1.5 - rel) / 0.4));
      const R = shR;
      const hw = R * Math.sqrt(3);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let row = -6; row <= 6; row++) {
        for (let col = -2; col <= 2; col++) {
          const hx = shieldX + col * hw + (row % 2 ? hw / 2 : 0);
          const hy = ty + row * R * 1.5;
          const nx = (hx - shieldX) / shW;
          const ny = (hy - ty) / shH;
          const d2 = nx * nx + ny * ny;
          if (d2 > 1) continue;
          let flare = 0;
          for (const s of shots) {
            const age = rel - s;
            if (age >= 0 && age < 0.5) {
              const dist = Math.hypot(hx - shieldX, hy - ty);
              flare = Math.max(flare, clamp01(1 - Math.abs(dist - age * 520) / 40) * (1 - age / 0.5));
            }
          }
          const edge = 0.35 + 0.65 * d2;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const an = Math.PI / 6 + (k * Math.PI) / 3;
            const px = hx + Math.cos(an) * R * 0.92;
            const py = hy + Math.sin(an) * R * 0.92;
            if (k) ctx.lineTo(px, py);
            else ctx.moveTo(px, py);
          }
          ctx.closePath();
          ctx.fillStyle = 'rgba(' + shC + ', ' + (a * ((fort ? 0.12 : 0.06) + 0.1 * edge + 0.45 * flare)).toFixed(3) + ')';
          ctx.fill();
          ctx.strokeStyle = (row + col) % 3 === 0 ? 'rgba(255, 215, 110, ' + (a * (0.45 + 0.5 * flare)).toFixed(3) + ')' : 'rgba(' + shE + ', ' + (a * (0.5 + 0.5 * flare)).toFixed(3) + ')';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    if (c.atkKey === 'gravity') this.drawGravityBeam(ctx, c, rel, hitX, ty);
    else if (c.atkKey === 'cannon') this.drawLavaBeam(ctx, c, rel, hitX, ty);
    else if (c.atkKey === 'axe') this.drawAxeCleave(ctx, c, rel, hitX, ty);
    else if (c.atkKey === 'funnel') this.drawFunnels(ctx, c, rel, hitX, ty, shots);
    else if (c.atkKey === 'rifle') {
      shots.forEach((s, i) => {
        const p = (rel - (s - 0.16)) / 0.16;
        if (p < 0) return;
        if (!miss && p > 1.05) return;
        const head = -150 + (hitX + 150) * p;
        if (head > STAGE_W + 320) return;
        const by = ty + (i - 1) * 16;
        const g = ctx.createLinearGradient(head - 300, by, head, by);
        g.addColorStop(0, 'rgba(255, 30, 60, 0)');
        g.addColorStop(1, 'rgba(255, 60, 70, 0.95)');
        ctx.shadowColor = '#ff2040';
        ctx.shadowBlur = 24;
        ctx.strokeStyle = g;
        ctx.lineWidth = 16;
        ctx.beginPath();
        ctx.moveTo(head - 300, by);
        ctx.lineTo(head, by);
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255, 235, 235, 0.95)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(head - 180, by);
        ctx.lineTo(head, by);
        ctx.stroke();
      });
    } else {
      // dash streaks converging from the left, then a crimson diagonal plasma slash
      if (rel > -0.35 && rel < 0.05) {
        const k = clamp01((rel + 0.35) / 0.35);
        for (let i = 0; i < 16; i++) {
          const y = ty - 160 + hash(i * 3.3) * 320;
          const len = 240 + hash(i * 1.7) * 360;
          const x1 = -100 + (hitX - 60 + 100) * k;
          ctx.strokeStyle = 'rgba(255, ' + Math.round(60 + hash(i) * 80) + ', 120, ' + (0.65 * k).toFixed(3) + ')';
          ctx.lineWidth = 2 + hash(i * 2.1) * 4;
          ctx.beginPath();
          ctx.moveTo(x1 - len, y);
          ctx.lineTo(x1, y + (ty - y) * 0.2);
          ctx.stroke();
        }
      }
      const head = clamp01((rel + 0.1) / 0.14);
      const fade = rel > 0.1 ? clamp01(1 - (rel - 0.1) / 0.35) : 1;
      if (head > 0 && fade > 0) {
        const x0 = tx - 300;
        const y0 = ty - 230;
        const x1 = guard ? shieldX + 10 : tx + 260;
        const y1 = guard ? ty - 10 : ty + 200;
        const N = 30;
        ctx.globalAlpha = fade;
        ctx.shadowColor = '#ff2a50';
        ctx.shadowBlur = 30;
        for (let i = 0; i < N; i++) {
          const p0 = i / N;
          const pp = (i + 1) / N;
          if (pp > head) break;
          const bow = (p: number) => Math.sin(Math.PI * p) * 70;
          const ax = x0 + (x1 - x0) * p0 + bow(p0);
          const ay = y0 + (y1 - y0) * p0 - bow(p0) * 0.6;
          const bx = x0 + (x1 - x0) * pp + bow(pp);
          const byy = y0 + (y1 - y0) * pp - bow(pp) * 0.6;
          const w = 5 + 30 * Math.sin(Math.PI * p0);
          ctx.strokeStyle = p0 < 0.5 ? 'rgba(255, 40, 90, 0.95)' : 'rgba(255, 120, 60, 0.95)';
          ctx.lineWidth = w;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, byy);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255, 245, 240, 0.95)';
          ctx.lineWidth = w * 0.3;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, byy);
          ctx.stroke();
        }
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;
      }
    }
    // impact flare + spark spray on every connecting hit (crimson on hit, gold/cyan on the shield)
    if (!miss) {
      const col = guard ? (fort ? '255, 190, 80' : '255, 215, 120') : c.atk.unit === 'obsidian' ? '235, 100, 255' : c.atk.unit === 'inferno' ? '255, 140, 40' : '255, 80, 70';
      shots.forEach((s, si) => {
        const r = rel - s;
        if (r < 0 || r > 0.7) return;
        const ix = hitX + (guard ? 0 : (si - 1) * 22);
        const iy = ty + (si - 1) * 16;
        const k = clamp01(1 - r / 0.28);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        if (k > 0) {
          const R = 130 * (0.6 + r * 2);
          const g = ctx.createRadialGradient(ix, iy, 0, ix, iy, R);
          g.addColorStop(0, 'rgba(255, 255, 255, ' + k.toFixed(3) + ')');
          g.addColorStop(0.35, 'rgba(' + col + ', ' + (0.85 * k).toFixed(3) + ')');
          g.addColorStop(1, 'rgba(' + col + ', 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(ix, iy, R, 0, Math.PI * 2);
          ctx.fill();
        }
        const fade = clamp01(1 - r / 0.7);
        for (let i = 0; i < 34; i++) {
          // sprays back toward the right (away from the attacker), guard sparks fan out to the left
          const a = (guard ? Math.PI : 0) + (hash(i * 2.3 + si * 7) - 0.5) * Math.PI * 1.3;
          const sp = 300 + hash(i * 4.1 + si) * 800;
          const x = ix + Math.cos(a) * sp * r;
          const y = iy + Math.sin(a) * sp * r + 240 * r * r;
          ctx.strokeStyle = 'rgba(' + col + ', ' + fade.toFixed(3) + ')';
          ctx.lineWidth = 2 + hash(i) * 2.5;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - Math.cos(a) * 24, y - Math.sin(a) * 24);
          ctx.stroke();
        }
        ctx.restore();
      });
    } else if (rel > -0.05 && rel < 0.7) {
      // cyan afterimage streaks where the hero used to be
      const k = clamp01(1 - (rel + 0.05) / 0.75);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 10; i++) {
        const y = ty - 120 + i * 26;
        ctx.strokeStyle = 'rgba(120, 240, 255, ' + (0.55 * k).toFixed(3) + ')';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(tx - 120 + hash(i) * 40, y + 60);
        ctx.lineTo(tx + 220 + hash(i * 3) * 80, y - 110);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  /** Tapered golden crescent (concave side facing right, i.e. flying left). */
  /** 高能狙擊光束: thick cyan-white laser from the right edge. */
  private drawBeamVfx(ctx: CanvasRenderingContext2D, c: ModCombo, rel: number): void {
    const tx = c.def.x;
    const ty = c.def.y;
    const guard = c.defKey === 'guard';
    const miss = c.defKey === 'evade';
    const frame = Math.floor((rel + 10) * 24);
    if (rel < -0.1 || rel > 0.75) return;
    const grow = clamp01((rel + 0.1) / 0.1);
    const fade = rel > 0.45 ? clamp01(1 - (rel - 0.45) / 0.3) : 1;
    const stopX = guard ? tx + 40 : -40;
    const headX = STAGE_W + 40 - (STAGE_W + 40 - stopX) * grow;
    const by = miss ? ty - 10 : ty;
    const flicker = 0.85 + hash(frame) * 0.3;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = fade;
    const layers: [number, string][] = [
      [70 * flicker, 'rgba(40, 170, 255, 0.35)'],
      [44 * flicker, 'rgba(90, 225, 255, 0.75)'],
      [20 * flicker, 'rgba(235, 255, 255, 1)'],
    ];
    for (const [w, col] of layers) {
      ctx.fillStyle = col;
      ctx.shadowColor = '#40d8ff';
      ctx.shadowBlur = 30;
      ctx.beginPath();
      ctx.moveTo(STAGE_W + 40, by - w / 2);
      ctx.lineTo(headX, by - w / 2.6);
      ctx.lineTo(headX - (guard ? 0 : 30), by);
      ctx.lineTo(headX, by + w / 2.6);
      ctx.lineTo(STAGE_W + 40, by + w / 2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    // muzzle-side streaks
    ctx.strokeStyle = 'rgba(200, 250, 255, 0.6)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const yy = by + (hash(i * 7.1 + frame) - 0.5) * 120;
      const x0 = headX + hash(i * 3.3 + frame) * (STAGE_W - headX);
      ctx.beginPath();
      ctx.moveTo(x0, yy);
      ctx.lineTo(x0 + 160, yy);
      ctx.stroke();
    }
    if (rel >= 0 && !miss) {
      const k = clamp01(1 - rel / 0.6);
      const px = guard ? tx + 40 : tx;
      // core flare
      const R = (guard ? 120 : 170) * (0.8 + 0.3 * Math.sin(rel * 40));
      const g = ctx.createRadialGradient(px, by, 0, px, by, R);
      g.addColorStop(0, 'rgba(255, 255, 255, ' + k.toFixed(3) + ')');
      g.addColorStop(0.4, 'rgba(120, 235, 255, ' + (0.8 * k).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(40, 160, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, by, R, 0, Math.PI * 2);
      ctx.fill();
      if (guard) {
        // radial deflected beam forks off the barrier
        ctx.lineCap = 'round';
        for (let i = 0; i < 7; i++) {
          const a = -Math.PI * 0.55 + (i / 6) * Math.PI * 1.1 + (hash(i + frame * 0.1) - 0.5) * 0.08;
          const L = (260 + hash(i * 2.2) * 200) * clamp01(rel / 0.12);
          ctx.strokeStyle = 'rgba(130, 240, 255, ' + (0.85 * k).toFixed(3) + ')';
          ctx.lineWidth = 9 - i % 3 * 2;
          ctx.beginPath();
          ctx.moveTo(px, by);
          ctx.lineTo(px + Math.cos(a) * L, by + Math.sin(a) * L);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255, 255, 255, ' + k.toFixed(3) + ')';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
      }
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = k;
      for (let i = 0; i < 6; i++) {
        const a = hash(i * 5.3 + frame) * Math.PI * 2;
        const L = 90 + hash(i * 1.7 + frame) * 110;
        this.drawLightning(ctx, px, by, px + Math.cos(a) * L, by + Math.sin(a) * L, frame * 13 + i * 7, '120, 235, 255');
      }
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 40; i++) {
        const a = hash(i * 2.9) * Math.PI * 2;
        const sp = 400 + hash(i * 4.4) * 900;
        const x = px + Math.cos(a) * sp * rel;
        const y = by + Math.sin(a) * sp * rel;
        ctx.strokeStyle = 'rgba(150, 245, 255, ' + k.toFixed(3) + ')';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - Math.cos(a) * 22, y - Math.sin(a) * 22);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /** 微型飛彈齊射: 8 arching white-smoke micro-missiles from the right edge. */
  private drawMissileVfx(ctx: CanvasRenderingContext2D, c: ModCombo, rel: number): void {
    const tx = c.def.x;
    const ty = c.def.y;
    const guard = c.defKey === 'guard';
    const miss = c.defKey === 'evade';
    const N = 8;
    const FLY = 0.42;
    ctx.save();
    for (let i = 0; i < N; i++) {
      const wave = i % 5;
      const tImpact = (guard ? 0.1 : 0.12) * wave + (i >= 5 ? 0.05 : 0);
      const t0 = tImpact - FLY;
      const sx = STAGE_W + 60;
      const sy = ty - 170 + hash(i * 3.7) * 340;
      const ex = miss ? -220 : guard ? tx + 30 + (hash(i * 1.3) - 0.5) * 30 : tx + (hash(i * 1.3) - 0.5) * 90;
      const ey = miss ? ty - 200 + hash(i * 2.1) * 400 : ty + (hash(i * 5.9) - 0.5) * (guard ? 140 : 110);
      const cx = (sx + ex) / 2 + 80;
      const cy = Math.min(sy, ey) - 160 - hash(i * 8.1) * 140;
      const dur = miss ? FLY * 1.9 : FLY;
      const pos = (p: number): [number, number] => {
        const q = 1 - p;
        return [q * q * sx + 2 * q * p * cx + p * p * ex, q * q * sy + 2 * q * p * cy + p * p * ey];
      };
      const p = (rel - t0) / dur;
      if (p > 0 && p < 1.6) {
        const head = Math.min(1, p);
        const tail = Math.max(0, head - 0.45);
        const fadeTrail = p > 1 ? clamp01(1 - (p - 1) / 0.6) : 1;
        // smoke trail
        ctx.lineCap = 'round';
        const steps = 14;
        for (let k = 0; k < steps; k++) {
          const a = tail + ((head - tail) * k) / steps;
          const b = tail + ((head - tail) * (k + 1)) / steps;
          const [x0, y0] = pos(a);
          const [x1, y1] = pos(b);
          ctx.strokeStyle = 'rgba(240, 240, 245, ' + (0.9 * (0.25 + 0.75 * (k / steps)) * fadeTrail).toFixed(3) + ')';
          ctx.lineWidth = 7 + 10 * (1 - k / steps);
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();
        }
        if (p < 1) {
          const [hx, hy] = pos(head);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = 'rgba(255, 210, 120, 1)';
          ctx.shadowColor = '#ff9a30';
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.arc(hx, hy, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      // mini explosion on arrival
      const age = rel - tImpact;
      if (!miss && age >= 0 && age < 0.4) {
        const k = 1 - age / 0.4;
        const R = 30 + 80 * easeOut(age / 0.25);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, R);
        if (guard) {
          g.addColorStop(0, 'rgba(255, 255, 255, ' + k.toFixed(3) + ')');
          g.addColorStop(0.4, 'rgba(255, 190, 90, ' + (0.7 * k).toFixed(3) + ')');
          g.addColorStop(1, 'rgba(90, 230, 255, 0)');
        } else {
          g.addColorStop(0, 'rgba(255, 255, 240, ' + k.toFixed(3) + ')');
          g.addColorStop(0.35, 'rgba(255, 170, 60, ' + (0.9 * k).toFixed(3) + ')');
          g.addColorStop(1, 'rgba(255, 80, 20, 0)');
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(ex, ey, R, 0, Math.PI * 2);
        ctx.fill();
        if (guard) {
          ctx.strokeStyle = 'rgba(120, 240, 255, ' + k.toFixed(3) + ')';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(ex - 10, ey, R * 0.9, -Math.PI * 0.45, Math.PI * 0.45);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    ctx.restore();
  }

  private drawCrescent(ctx: CanvasRenderingContext2D, x: number, y: number, R: number): void {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.shadowColor = '#ffc838';
    ctx.shadowBlur = 30;
    const a0 = 0.55 * Math.PI;
    const a1 = 1.45 * Math.PI;
    const N = 24;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < N; i++) {
        const p0 = i / N;
        const p1 = (i + 1) / N;
        const w = (pass === 0 ? 4 + R * 0.34 : 2 + R * 0.12) * Math.sin(Math.PI * (p0 + 0.5 / N));
        ctx.strokeStyle = pass === 0 ? 'rgba(255, 196, 60, 0.95)' : 'rgba(255, 253, 236, 1)';
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.arc(x, y, R, a0 + (a1 - a0) * p0, a0 + (a1 - a0) * p1);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
    }
    ctx.restore();
  }

  private drawModOutcome(ctx: CanvasRenderingContext2D, c: ModCombo, rel0: number): void {
    const rel = rel0 - this.dmgDelay(c);
    if (rel < 0) return;
    if (rel > 1.4 + (c.hits.length > 1 ? 0.5 : 0)) return;
    const pop = easeOutBack(rel / 0.18);
    const fade = clamp01((1.4 - rel) / 0.4);
    const x = c.defKey === 'guard' ? c.def.x - 40 : c.def.x + 120;
    const y = c.def.y - 30 - easeOut(rel / 1.2) * 30;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(x, y);
    ctx.scale(0.55 + 0.45 * pop, 0.55 + 0.45 * pop);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const big = (txt: string, size: number, fill: string, stroke: string, glow: string, dy: number) => {
      ctx.font = 'italic 800 ' + size + 'px "Times New Roman", Georgia, serif';
      ctx.lineWidth = Math.max(5, size / 10);
      ctx.strokeStyle = stroke;
      ctx.shadowColor = glow;
      ctx.shadowBlur = 18;
      ctx.strokeText(txt, 0, dy);
      ctx.shadowBlur = 0;
      ctx.fillStyle = fill;
      ctx.fillText(txt, 0, dy);
    };
    if (c.defKey === 'hit' && c.hits.length > 1) {
      ctx.restore();
      c.hits.forEach((h, i) => {
        const age = rel - h.rel;
        if (age < 0 || age > 0.95) return;
        const pp = easeOutBack(age / 0.15);
        ctx.save();
        ctx.globalAlpha = clamp01((0.95 - age) / 0.3);
        ctx.translate(c.def.x - 60 + i * 115, c.def.y - 55 + (i % 2) * 70 - easeOut(age / 0.9) * 24);
        ctx.scale(0.55 + 0.45 * pp, 0.55 + 0.45 * pp);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        big('-' + Math.round(h.dmg * (this.battleHud ? this.battleHud.factor : 1)), 60, '#ffc531', '#3a0e00', '#ff6a00', 0);
        ctx.restore();
      });
      return;
    } else if (c.defKey === 'hit') {
      big('-' + Math.round(c.dmgShown * (this.battleHud ? this.battleHud.factor : 1)).toLocaleString('en-US'), 104, '#ffc531', '#3a0e00', '#ff6a00', 0);
    } else if (c.defKey === 'guard') {
      big(c.enemyAtk ? 'GUARD!' : 'GUARD', 78, '#8ff6ff', '#003a4a', '#30d8ff', -38);
      big('-' + Math.round(c.dmgShown * (this.battleHud ? this.battleHud.factor : 1)).toLocaleString('en-US'), 54, '#ffffff', '#5a0a0a', '#ff7a20', 30);
    } else {
      big(c.enemyAtk ? 'MISS!' : 'MISS', 86, '#8ff6ff', '#003a4a', '#30d8ff', -30);
      big('EVADE!', 44, '#ffffff', '#003a4a', '#30d8ff', 34);
    }
    ctx.restore();
  }

  private resolveModHudState(t: number, c: ModCombo): DualTopHudState {
    const frame = Math.floor(t * 24);
    const rel = t - c.impactT;
    let dmg = 0;
    let shakeX = 0;
    const bh = this.battleHud;
    const f = bh ? bh.factor : 1;
    const dd = this.dmgDelay(c);
    for (const h of c.hits) {
      const a = rel - h.rel - dd;
      if (a >= 0) dmg += Math.round(h.dmg * f) * easeOut(a / (c.hits.length > 1 ? 0.12 : 0.3));
      if (a >= 0 && a < 0.4) shakeX = (hash(frame + h.rel * 50) - 0.5) * (c.defKey === 'hit' ? 10 : 5);
    }
    if (c.enemyAtk) {
      const tu = MOD_UNITS[c.tgt];
      return {
        visible: true,
        enemy: {
          name: bh ? bh.enemyName : this.foeName(c),
          hp: bh ? bh.enemyHp : this.bossSide(c) ? this.foeMaxHp(c) : SKILL_HP_FROM,
          maxHp: bh ? bh.enemyMaxHp : this.foeMaxHp(c),
          en: 295,
          maxEn: 295,
          morale: 110,
          icon: this.foeIcon(c),
          shakeX: 0,
        },
        ally: {
          name: bh ? bh.allyName : tu.name,
          hp: Math.max(0, Math.round((bh ? bh.allyHp : tu.hp) - dmg)),
          maxHp: bh ? bh.allyMaxHp : tu.hp,
          en: bh ? bh.allyEn : tu.en,
          maxEn: bh ? bh.allyMaxEn : tu.maxEn,
          morale: tu.morale,
          icon: this.allyIcon(c.tgt),
        },
      };
    }
    const u = c.unit;
    const en = (bh ? bh.allyEn : u.en) - c.atk.enCost * easeOut((t - 0.2) / 0.5);
    return {
      visible: true,
      enemy: {
        name: bh ? bh.enemyName : this.foeName(c),
        hp: Math.max(0, Math.round((bh ? bh.enemyHp : this.bossSide(c) ? this.foeMaxHp(c) : SKILL_HP_FROM) - dmg)),
        maxHp: bh ? bh.enemyMaxHp : this.foeMaxHp(c),
        en: 295,
        maxEn: 295,
        morale: 110,
        icon: this.foeIcon(c),
        shakeX,
      },
      ally: {
        name: bh ? bh.allyName : u.name,
        hp: bh ? bh.allyHp : u.hp,
        maxHp: bh ? bh.allyMaxHp : u.hp,
        en: Math.max(0, Math.round(en)),
        maxEn: bh ? bh.allyMaxEn : u.maxEn,
        morale: u.morale,
        icon: this.allyIcon(c.atk.unit),
      },
    };
  }

  private resolveDualTopHudState(t: number): DualTopHudState {
    const visible = t < 9.2 || (t >= 30.2 && t < 38.6) || t >= ACT5_START;
    const frame = Math.floor(t * 24);

    let enemyHp = 10400;
    let enemyShake = 0;
    if (t >= 31.0) {
      enemyHp = Math.max(0, Math.round(10400 * (1 - Math.min(1, (t - 31.0) / 0.85))));
      if (t < 32.5 || (t >= ACT5_START && t < 42.0)) enemyShake = (hash(frame) - 0.5) * 10;
    }
    // The opening dash strike rattles the enemy bar too
    if (t >= 7.9 && t < 8.6) enemyShake = (hash(frame) - 0.5) * 8;

    return {
      visible,
      enemy: {
        name: ENEMY_UNIT,
        hp: enemyHp,
        maxHp: 10400,
        en: 295,
        maxEn: 295,
        morale: 110,
        icon: this.sdEnemyMiniIcon ?? this.baseArt.iconEnemy,
        shakeX: enemyShake,
      },
      ally: {
        name: HERO_UNIT,
        hp: 13250,
        maxHp: 13250,
        en: t >= 5.8 ? 284 : 304,
        maxEn: 510,
        morale: 145,
        icon: this.sdAllyMiniIcon ?? this.baseArt.iconHero,
      },
    };
  }

  private portraitFor(key: PortraitKey): HTMLCanvasElement | HTMLImageElement | undefined {
    switch (key) {
      case 'calm':
        return this.images.get('portrait_pilot_calm') ?? this.baseArt.pilotStoic;
      case 'smirk':
        return this.images.get('portrait_pilot_smirk') ?? this.baseArt.pilotSmirk;
      case 'grit':
        return this.images.get('portrait_pilot_grit') ?? this.baseArt.pilotRoar;
      case 'roar':
        return this.images.get('portrait_pilot2_roar') ?? this.roarPortraitFromCutin ?? this.baseArt.pilotRoar;
      case 'awaken':
        return this.images.get('portrait_pilot2_awaken') ?? this.images.get('portrait_pilot_grit') ?? this.baseArt.pilotRoar;
      case 'charge':
        return this.images.get('portrait_pilot2_charge') ?? this.images.get('portrait_pilot_grit') ?? this.baseArt.pilotRoar;
      case 'serene':
        return this.images.get('portrait_pilot2_serene') ?? this.images.get('portrait_pilot_calm') ?? this.baseArt.pilotStoic;
      case 'azure':
        return this.images.get('portrait_azure_pilot') ?? this.baseArt.pilotStoic;
      case 'bastion':
        return this.images.get('portrait_bastion_pilot') ?? this.baseArt.pilotStoic;
      case 'obsidian':
        return this.images.get('portrait_obsidian_pilot') ?? this.baseArt.enemyBust;
      case 'shadow':
        return this.images.get('portrait_shadow_pilot') ?? this.baseArt.pilotStoic;
      case 'inferno':
        return this.images.get('portrait_inferno_pilot') ?? this.baseArt.enemyBust;
      case 'enemy':
        return this.images.get('portrait_enemy_damaged') ?? this.baseArt.enemyBust;
      default:
        return undefined;
    }
  }

  private resolveDialogueState(t: number): DialogueHudState {
    const script = this.mode === 'ult' ? SCRIPT : this.combo().script;
    let idx = 0;
    for (let i = script.length - 1; i >= 0; i--) {
      if (t >= script[i].start) {
        idx = i;
        break;
      }
    }
    const line = script[idx];
    const prev = idx > 0 ? script[idx - 1] : undefined;
    const end = idx + 1 < script.length ? script[idx + 1].start : this.duration;

    return {
      speaker: line.speaker,
      faction: line.faction,
      lines: line.lines,
      portrait: this.portraitFor(line.portrait),
      prevPortrait: prev ? this.portraitFor(prev.portrait) : undefined,
      age: t - line.start,
      duration: end - line.start,
      time: t,
      fx: line.fx,
    };
  }
}
