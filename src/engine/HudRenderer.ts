/**
 * Authentic Dual-Side (Left Enemy / Right Player) HD HUD Renderer
 * - Left Side = Enemy (`赫鴉・改`, Crimson Neon Status Bar: HP 10400 -> 0, EN 295/295)
 * - Right Side = Player (`斷嶽`, Emerald-Blue Neon Status Bar: HP 13250/13250, EN 304 -> 284/510)
 * - Full-Width Bottom 3D-Beveled Olive-Emerald Tactical Dialogue Box with Dynamic Multi-Portrait Switching
 * - `CRITICAL` Crimson-Bordered Black Slash Band + Cascading Metallic Gold Serif `37190`!
 */

export const STAGE_W = 1280;
export const STAGE_H = 720;
export const DIALOGUE_TOP_Y = 500;
export const DIALOGUE_STEP_Y = 476;

export interface DualTopHudState {
  visible: boolean;
  enemy: {
    name: string;
    hp: number;
    maxHp: number;
    en: number;
    maxEn: number;
    morale: number;
    icon?: HTMLCanvasElement | HTMLImageElement;
    shakeX?: number;
  };
  ally: {
    name: string;
    hp: number;
    maxHp: number;
    en: number;
    maxEn: number;
    morale: number;
    icon?: HTMLCanvasElement | HTMLImageElement;
  };
}

export type PortraitFx = 'calm' | 'smirk' | 'roar' | 'grit' | 'awaken' | 'enemy_hit' | 'enemy_dying';

export interface DialogueHudState {
  speaker: string;
  faction: 'ally' | 'enemy';
  lines: string[];
  portrait?: HTMLCanvasElement | HTMLImageElement;
  /** Portrait of the previous line, used for the swap transition. */
  prevPortrait?: HTMLCanvasElement | HTMLImageElement;
  /** Seconds since this line started (drives swap transition, typewriter and push-in). */
  age?: number;
  /** Length of this line in seconds. */
  duration?: number;
  /** Global clock, for continuous idle motion. */
  time?: number;
  fx?: PortraitFx;
}

function frameNoise(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function drawDualTopHuds(ctx: CanvasRenderingContext2D, state: DualTopHudState): void {
  if (!state.visible) return;
  drawSingleCornerHud(ctx, 'left_enemy', state.enemy);
  drawSingleCornerHud(ctx, 'right_ally', state.ally);
}

function drawSingleCornerHud(
  ctx: CanvasRenderingContext2D,
  side: 'left_enemy' | 'right_ally',
  u: {
    name: string;
    hp: number;
    maxHp: number;
    en: number;
    maxEn: number;
    morale: number;
    icon?: HTMLCanvasElement | HTMLImageElement;
    shakeX?: number;
  }
): void {
  ctx.save();
  const isAlly = side === 'right_ally';
  const sx = u.shakeX ?? 0;

  if (!isAlly) {
    // ================= LEFT = ENEMY (`赫鴉・改`) =================
    const x = 16 + sx;
    const y = 10;
    const w = 556;
    const h = 88;

    const bg = ctx.createLinearGradient(x, y, x + w, y + h);
    bg.addColorStop(0, 'rgba(72, 10, 22, 0.88)');
    bg.addColorStop(0.75, 'rgba(32, 8, 16, 0.72)');
    bg.addColorStop(1, 'rgba(10, 4, 8, 0.0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 12);
    ctx.fill();

    // Crimson Neon Bracket
    ctx.save();
    ctx.shadowColor = '#ff2e4c';
    ctx.shadowBlur = 8;
    ctx.strokeStyle = '#ff4c68';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(x + 82, y + 2);
    ctx.lineTo(x + 290, y + 2);
    ctx.quadraticCurveTo(x + 312, y + 2, x + 298, y + 16);
    ctx.moveTo(x + 14, y + 66);
    ctx.quadraticCurveTo(x - 2, y + 84, x + 24, y + 86);
    ctx.lineTo(x + 168, y + 86);
    ctx.stroke();
    ctx.restore();

    if (u.icon) {
      ctx.drawImage(u.icon, x + 4, y + 4, 76, 78);
    }

    const zeroDead = u.hp <= 0;
    drawChromeItalicText(
      ctx,
      'HP:',
      x + 86,
      y + 30,
      'italic 900 26px "Times New Roman", Georgia, serif',
      zeroDead ? '#ff3a28' : '#ffd2d8',
      zeroDead ? '#6e0808' : '#c93b52'
    );
    drawChromeItalicText(
      ctx,
      `${u.hp}/ ${u.maxHp}`,
      x + 152,
      y + 30,
      'italic 900 28px "Times New Roman", Georgia, serif',
      zeroDead ? '#ff2a1a' : '#ffeef2',
      zeroDead ? '#5c0505' : '#d94862'
    );

    // Segmented HP Bar (`x + 86 .. x + 526`)
    drawSegmentedBar(
      ctx,
      x + 86,
      y + 36,
      432,
      17,
      u.hp / Math.max(1, u.maxHp),
      '#ff5868',
      '#b8142c',
      false
    );

    // EN & Enemy Unit Name
    drawChromeItalicText(
      ctx,
      'EN:',
      x + 86,
      y + 78,
      'italic 900 24px "Times New Roman", Georgia, serif',
      '#ffdce2',
      '#b84c62'
    );
    drawCompactEnBar(ctx, x + 140, y + 64, 112, 12, u.en / Math.max(1, u.maxEn), false);
    drawChromeItalicText(
      ctx,
      `${u.en}/${u.maxEn}`,
      x + 262,
      y + 78,
      'italic 900 24px "Times New Roman", Georgia, serif',
      '#ffe8ec',
      '#b84c62'
    );

    ctx.font = '800 17px "Microsoft JhengHei", sans-serif';
    ctx.fillStyle = '#090406';
    ctx.fillText(`${u.name}  氣力${u.morale}`, x + 372, y + 78);
    ctx.fillStyle = '#ff9eb0';
    ctx.fillText(`${u.name}  氣力${u.morale}`, x + 370, y + 76);
  } else {
    // ================= RIGHT = PLAYER (`斷嶽`) =================
    const w = 556;
    const h = 88;
    const x = STAGE_W - 16 - w;
    const y = 10;

    const bg = ctx.createLinearGradient(x + w, y, x, y + h);
    bg.addColorStop(0, 'rgba(6, 46, 28, 0.90)');
    bg.addColorStop(0.75, 'rgba(8, 26, 38, 0.74)');
    bg.addColorStop(1, 'rgba(4, 12, 18, 0.0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 12);
    ctx.fill();

    // Emerald Neon Bracket on Right!
    ctx.save();
    ctx.shadowColor = '#10ff70';
    ctx.shadowBlur = 8;
    ctx.strokeStyle = '#18f074';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(x + w - 82, y + 2);
    ctx.lineTo(x + w - 290, y + 2);
    ctx.quadraticCurveTo(x + w - 312, y + 2, x + w - 298, y + 16);
    ctx.moveTo(x + w - 14, y + 66);
    ctx.quadraticCurveTo(x + w + 2, y + 84, x + w - 24, y + 86);
    ctx.lineTo(x + w - 168, y + 86);
    ctx.stroke();
    ctx.restore();

    // SD hero unit Mini-Icon on Far Right!
    if (u.icon) {
      ctx.drawImage(u.icon, x + w - 80, y + 4, 76, 78);
    }

    drawChromeItalicText(
      ctx,
      'HP:',
      x + 38,
      y + 30,
      'italic 900 26px "Times New Roman", Georgia, serif',
      '#d8ecff',
      '#4a7cc9'
    );
    drawChromeItalicText(
      ctx,
      `${u.hp}/ ${u.maxHp}`,
      x + 106,
      y + 30,
      'italic 900 28px "Times New Roman", Georgia, serif',
      '#e4f2ff',
      '#588ce0'
    );

    // Segmented Bright-Green HP Bar (`x + 38 .. x + 470`)
    drawSegmentedBar(
      ctx,
      x + 38,
      y + 36,
      432,
      17,
      u.hp / Math.max(1, u.maxHp),
      '#58ff48',
      '#08960c',
      true
    );

    // Unit Name + Morale on Left, EN Bar + Value on Right
    ctx.font = '800 17px "Microsoft JhengHei", sans-serif';
    ctx.fillStyle = '#040a08';
    ctx.fillText(`${u.name}  🔥氣力${u.morale}`, x + 40, y + 78);
    ctx.fillStyle = '#7effb8';
    ctx.fillText(`${u.name}  🔥氣力${u.morale}`, x + 38, y + 76);

    drawChromeItalicText(
      ctx,
      'EN:',
      x + 216,
      y + 78,
      'italic 900 24px "Times New Roman", Georgia, serif',
      '#e4f2ff',
      '#4c7ec9'
    );
    drawCompactEnBar(ctx, x + 268, y + 64, 112, 12, u.en / Math.max(1, u.maxEn), true);
    drawChromeItalicText(
      ctx,
      `${u.en}/${u.maxEn}`,
      x + 388,
      y + 78,
      'italic 900 24px "Times New Roman", Georgia, serif',
      '#e4f2ff',
      '#4c7ec9'
    );
  }

  ctx.restore();
}

function drawSegmentedBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  ratio: number,
  cTop: string,
  cBot: string,
  alignRight: boolean
): void {
  ctx.fillStyle = '#07090e';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.strokeStyle = '#5c6b86';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(x - 1, y - 1, w + 2, h + 2);

  // Dark segmented background ticks
  ctx.fillStyle = '#4e2f18';
  for (let tx = x + 3; tx < x + w - 4; tx += 7) {
    ctx.fillRect(tx, y + 3, 3.5, h - 6);
  }

  const clamped = Math.max(0, Math.min(1, ratio));
  if (clamped > 0) {
    const fw = Math.round((w - 4) * clamped);
    const fx = alignRight ? x + w - 2 - fw : x + 2;
    const hg = ctx.createLinearGradient(fx, y, fx, y + h);
    hg.addColorStop(0, cTop);
    hg.addColorStop(1, cBot);
    ctx.fillStyle = hg;
    ctx.fillRect(fx, y + 2, fw, h - 4);
  }
}

function drawCompactEnBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  ratio: number,
  alignRight: boolean
): void {
  ctx.fillStyle = '#180d0c';
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.strokeStyle = '#75829c';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x - 1, y - 1, w + 2, h + 2);

  const clamped = Math.max(0, Math.min(1, ratio));
  if (clamped > 0) {
    const fw = Math.round((w - 4) * clamped);
    const fx = alignRight ? x + w - 2 - fw : x + 2;
    const eg = ctx.createLinearGradient(fx, y, fx + fw, y);
    eg.addColorStop(0, '#ff4e28');
    eg.addColorStop(0.5, '#f2b624');
    eg.addColorStop(1, '#d8f538');
    ctx.fillStyle = eg;
    ctx.fillRect(fx, y + 2, fw, h - 4);
  }
}

function drawChromeItalicText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  font: string,
  topColor: string,
  botColor: string
): void {
  ctx.save();
  ctx.font = font;
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = '#050811';
  ctx.strokeText(text, x, y);

  const g = ctx.createLinearGradient(x, y - 24, x, y + 2);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.35, topColor);
  g.addColorStop(1, botColor);
  ctx.fillStyle = g;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/**
 * Full-Width Bottom 3D-Beveled Olive-Emerald Tactical Dialogue Box (`y = 476..720`)
 * Supports Dynamic Multi-Expression Portraits & Enemy Faction Red Tint!
 */
export function drawDialogueHud(
  ctx: CanvasRenderingContext2D,
  state: DialogueHudState
): void {
  ctx.save();
  const isEnemy = state.faction === 'enemy';

  ctx.beginPath();
  ctx.moveTo(0, DIALOGUE_TOP_Y);
  ctx.lineTo(1040, DIALOGUE_TOP_Y);
  ctx.lineTo(1058, DIALOGUE_STEP_Y);
  ctx.lineTo(STAGE_W, DIALOGUE_STEP_Y);
  ctx.lineTo(STAGE_W, STAGE_H);
  ctx.lineTo(0, STAGE_H);
  ctx.closePath();

  const frameGrad = ctx.createLinearGradient(0, DIALOGUE_STEP_Y, 0, STAGE_H);
  if (isEnemy) {
    frameGrad.addColorStop(0, '#6e2c3a');
    frameGrad.addColorStop(0.14, '#4d1b26');
    frameGrad.addColorStop(0.85, '#38121b');
    frameGrad.addColorStop(1, '#220910');
  } else {
    frameGrad.addColorStop(0, '#366f4d');
    frameGrad.addColorStop(0.14, '#245237');
    frameGrad.addColorStop(0.85, '#193d28');
    frameGrad.addColorStop(1, '#0f281a');
  }
  ctx.fillStyle = frameGrad;
  ctx.fill();

  ctx.strokeStyle = isEnemy ? '#d9687e' : '#6ec48e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, DIALOGUE_TOP_Y + 1.5);
  ctx.lineTo(1040, DIALOGUE_TOP_Y + 1.5);
  ctx.lineTo(1058, DIALOGUE_STEP_Y + 1.5);
  ctx.lineTo(STAGE_W, DIALOGUE_STEP_Y + 1.5);
  ctx.stroke();

  // Left Pilot Bust Window (`x = 6, y = 508, w = 258, h = 205`)
  const px = 6;
  const py = 508;
  const pw = 258;
  const ph = 205;
  ctx.fillStyle = isEnemy ? '#1f0810' : '#09143c';
  ctx.fillRect(px, py, pw, ph);

  const age = state.age ?? 99;
  const time = state.time ?? 0;
  const fx: PortraitFx = state.fx ?? 'calm';
  const totalChars = state.lines.reduce((n, l) => n + l.length, 0);
  const shownChars = Math.floor(age * 26);
  const talking = totalChars > 0 && shownChars < totalChars + 6;
  const frame = Math.floor(time * 24);

  if (state.portrait) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(px + 2, py + 2, pw - 4, ph - 4);
    ctx.clip();

    // Per-emotion camera on the bust: zoom, push-in, tremble, shout shake
    let zoom = 1.0 + Math.sin(time * 1.7) * 0.006;
    let ox = 0;
    let oy = talking ? Math.sin(time * 19) * 1.6 : 0;
    const push = Math.min(1, age / Math.max(0.5, state.duration ?? 4));
    if (fx === 'smirk') {
      zoom = 1.05 + Math.sin(time * 1.7) * 0.006;
      oy += 3;
    } else if (fx === 'grit' || fx === 'awaken') {
      zoom = 1.06 + push * 0.14;
      ox += (frameNoise(frame) - 0.5) * 2.4;
      oy += 4 + (frameNoise(frame + 7) - 0.5) * 2.4;
    } else if (fx === 'roar') {
      const burst = Math.max(0, 1 - age / 0.35);
      zoom = 1.12 + burst * 0.12;
      ox += (frameNoise(frame) - 0.5) * (5 + burst * 10);
      oy += 6 + (frameNoise(frame + 3) - 0.5) * (5 + burst * 10);
    } else if (fx === 'enemy_hit' || fx === 'enemy_dying') {
      const amp = fx === 'enemy_dying' ? 9 : 5;
      ox += (frameNoise(frame) - 0.5) * amp;
      oy += (frameNoise(frame + 5) - 0.5) * amp;
      zoom = 1.05;
    }

    const drawBust = (img: HTMLCanvasElement | HTMLImageElement, dx: number, alpha: number) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(px + pw / 2 + ox + dx, py + ph / 2 + oy);
      ctx.scale(zoom, zoom);
      ctx.drawImage(img, -(pw - 4) / 2, -(ph - 4) / 2, pw - 4, ph - 4);
      ctx.restore();
    };

    // Swap transition: old bust slides out left, new one snaps in from the right
    const SWAP = 0.2;
    const swapP = Math.min(1, age / SWAP);
    const swapEase = 1 - Math.pow(1 - swapP, 3);
    if (swapP < 1 && state.prevPortrait && state.prevPortrait !== state.portrait) {
      drawBust(state.prevPortrait, -swapEase * 46, 1 - swapEase);
      drawBust(state.portrait, (1 - swapEase) * 46, swapEase);
    } else {
      drawBust(state.portrait, 0, 1);
    }

    // Emotion overlays
    if (fx === 'roar') {
      // Radiating shout lines from the mouth area
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 14; i++) {
        const ang = frameNoise(i * 3.1 + Math.floor(time * 12)) * Math.PI * 2;
        const r0 = 92 + frameNoise(i + frame) * 20;
        ctx.strokeStyle = `rgba(255, ${150 + Math.floor(frameNoise(i) * 90)}, 70, 0.5)`;
        ctx.lineWidth = 1.5 + frameNoise(i * 7) * 3;
        ctx.beginPath();
        ctx.moveTo(px + pw / 2 + Math.cos(ang) * r0, py + ph / 2 + Math.sin(ang) * r0 * 0.8);
        ctx.lineTo(px + pw / 2 + Math.cos(ang) * 220, py + ph / 2 + Math.sin(ang) * 180);
        ctx.stroke();
      }
      ctx.restore();
    } else if (fx === 'awaken') {
      const pulse = 0.18 + Math.sin(time * 6) * 0.08;
      const gl = ctx.createRadialGradient(px + pw * 0.45, py + ph * 0.45, 10, px + pw / 2, py + ph / 2, 170);
      gl.addColorStop(0, `rgba(255, 214, 90, ${pulse})`);
      gl.addColorStop(1, 'rgba(255, 150, 20, 0)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = gl;
      ctx.fillRect(px, py, pw, ph);
      ctx.restore();
    } else if (fx === 'enemy_hit' || fx === 'enemy_dying') {
      // Damaged comm feed: slice tearing, static bars, red alarm flicker
      const dying = fx === 'enemy_dying';
      const tears = dying ? 5 : 2;
      for (let i = 0; i < tears; i++) {
        if (frameNoise(frame * 1.7 + i * 13) < (dying ? 0.6 : 0.35)) {
          const sy = py + 4 + frameNoise(frame + i * 31) * (ph - 30);
          const sh = 5 + frameNoise(frame + i * 17) * 16;
          const shift = (frameNoise(frame + i * 5) - 0.5) * (dying ? 46 : 24);
          ctx.drawImage(ctx.canvas, px + 2, sy, pw - 4, sh, px + 2 + shift, sy, pw - 4, sh);
        }
      }
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      for (let ly = py + 2 + (frame % 4); ly < py + ph; ly += 4) ctx.fillRect(px, ly, pw, 1);
      ctx.fillStyle = `rgba(255, 30, 40, ${(dying ? 0.2 : 0.1) + frameNoise(frame) * (dying ? 0.22 : 0.1)})`;
      ctx.fillRect(px, py, pw, ph);
      if (dying && frameNoise(frame * 0.5) < 0.12) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.fillRect(px, py, pw, ph);
      }
    }

    // White pop when a new bust lands
    if (swapP < 1 && state.prevPortrait) {
      ctx.fillStyle = `rgba(255, 255, 255, ${(1 - swapP) * 0.55})`;
      ctx.fillRect(px, py, pw, ph);
    }
    ctx.restore();
  }

  ctx.strokeStyle = '#0a1210';
  ctx.lineWidth = 3;
  ctx.strokeRect(px, py, pw, ph);
  ctx.strokeStyle = isEnemy ? '#a64458' : '#4a9468';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(px + 2, py + 2, pw - 4, ph - 4);

  // Right Tactical Message Glass (`x = 272, y = 508, w = 998, h = 205`)
  const mx = 272;
  const my = 508;
  const mw = 998;
  const mh = 205;

  const glassGrad = ctx.createLinearGradient(mx, my, mx, my + mh);
  if (isEnemy) {
    glassGrad.addColorStop(0, '#4a1824');
    glassGrad.addColorStop(0.55, '#36101a');
    glassGrad.addColorStop(1, '#240910');
  } else {
    glassGrad.addColorStop(0, '#224f35');
    glassGrad.addColorStop(0.55, '#193d28');
    glassGrad.addColorStop(1, '#122e1e');
  }
  ctx.fillStyle = glassGrad;
  ctx.fillRect(mx, my, mw, mh);

  ctx.strokeStyle = isEnemy ? 'rgba(235, 110, 135, 0.16)' : 'rgba(110, 210, 150, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(768, my + 8);
  ctx.lineTo(768, my + mh - 8);
  ctx.moveTo(mx + 14, 622);
  ctx.lineTo(mx + mw - 14, 622);
  ctx.stroke();

  ctx.strokeStyle = isEnemy ? '#a64458' : '#388a58';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(304, 526);
  ctx.lineTo(288, 526);
  ctx.lineTo(298, 540);
  ctx.lineTo(298, 696);
  ctx.lineTo(286, 696);
  ctx.moveTo(1254, 548);
  ctx.lineTo(1238, 548);
  ctx.lineTo(1238, 696);
  ctx.lineTo(1254, 696);
  ctx.stroke();

  ctx.strokeStyle = isEnemy ? '#ba546a' : '#52a372';
  ctx.lineWidth = 2;
  ctx.strokeRect(mx, my, mw, mh);

  const drawDialogueText = (txt: string, tx: number, ty: number, size: number, color: string) => {
    ctx.font = `700 ${size}px "Microsoft JhengHei", "SimHei", sans-serif`;
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(6, 10, 10, 0.92)';
    ctx.fillText(txt, tx + 2.5, ty + 2.5);
    ctx.fillStyle = color;
    ctx.fillText(txt, tx, ty);
  };

  if (state.speaker) {
    const pop = Math.min(1, age / 0.16);
    ctx.save();
    ctx.globalAlpha = pop;
    drawDialogueText(state.speaker, 320 + (1 - pop) * -14, 524, 31, isEnemy ? '#ff9eb0' : '#a8e6c0');
    ctx.restore();
  }

  let budget = shownChars;
  state.lines.forEach((line, idx) => {
    if (budget <= 0) return;
    const part = line.slice(0, budget);
    budget -= line.length;
    const shoutJitter = fx === 'roar' ? (frameNoise(frame + idx) - 0.5) * 3 : 0;
    drawDialogueText(part, 324 + shoutJitter, 572 + idx * 46, fx === 'roar' ? 36 : 33, '#eef8f2');
  });

  // Advance cursor once the line is fully typed
  if (totalChars > 0 && shownChars >= totalChars && Math.floor(time * 2.5) % 2 === 0) {
    ctx.fillStyle = isEnemy ? '#ff9eb0' : '#a8e6c0';
    ctx.beginPath();
    ctx.moveTo(1206, 676);
    ctx.lineTo(1226, 676);
    ctx.lineTo(1216, 690);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

export function drawCriticalPopup(
  ctx: CanvasRenderingContext2D,
  damage: number,
  ageSec: number
): void {
  ctx.save();

  const bandAlpha = Math.min(1, ageSec / 0.12);
  ctx.globalAlpha = bandAlpha;

  const bandY = 280;
  const bandH = 56;
  ctx.fillStyle = 'rgba(4, 4, 8, 0.78)';
  ctx.fillRect(0, bandY, STAGE_W, bandH);

  ctx.strokeStyle = '#e81818';
  ctx.shadowColor = '#ff2424';
  ctx.shadowBlur = 10;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(0, bandY);
  ctx.lineTo(STAGE_W, bandY);
  ctx.moveTo(0, bandY + bandH);
  ctx.lineTo(STAGE_W, bandY + bandH);
  ctx.stroke();
  ctx.shadowBlur = 0;

  const critChars = 'CRITICAL'.split('');
  ctx.font = 'italic 700 46px "Times New Roman", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cSpacing = 58;
  const cStart = STAGE_W / 2 - ((critChars.length - 1) * cSpacing) / 2;
  for (let i = 0; i < critChars.length; i++) {
    const cx = cStart + i * cSpacing;
    const cy = bandY + bandH / 2 + 2;
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#08080c';
    ctx.strokeText(critChars[i], cx, cy);

    const sg = ctx.createLinearGradient(cx, cy - 22, cx, cy + 20);
    sg.addColorStop(0, '#ffffff');
    sg.addColorStop(0.5, '#cbd5e1');
    sg.addColorStop(1, '#7c8ba1');
    ctx.fillStyle = sg;
    ctx.fillText(critChars[i], cx, cy);
  }

  const str = String(damage);
  const dSpacing = 62;
  const dStart = STAGE_W / 2 - ((str.length - 1) * dSpacing) / 2;
  ctx.font = 'italic 900 78px "Times New Roman", Georgia, serif';

  for (let i = str.length - 1; i >= 0; i--) {
    const revIdx = str.length - 1 - i;
    const delay = revIdx * 0.065;
    if (ageSec < delay) continue;
    const localAge = ageSec - delay;
    const dropOffset = localAge < 0.16 ? (1 - localAge / 0.16) * -22 : 0;

    const dx = dStart + i * dSpacing;
    const dy = 438 + dropOffset;

    ctx.lineJoin = 'round';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#140902';
    ctx.strokeText(str[i], dx, dy);

    ctx.lineWidth = 4;
    ctx.strokeStyle = '#6e3a08';
    ctx.strokeText(str[i], dx, dy);

    const gg = ctx.createLinearGradient(dx, dy - 38, dx, dy + 34);
    gg.addColorStop(0, '#fffce0');
    gg.addColorStop(0.28, '#f6c844');
    gg.addColorStop(0.58, '#b87414');
    gg.addColorStop(0.85, '#ffe066');
    gg.addColorStop(1, '#854a06');
    ctx.fillStyle = gg;
    ctx.fillText(str[i], dx, dy);
  }

  ctx.restore();
}
