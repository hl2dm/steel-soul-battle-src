import { DIALOGUE_TOP_Y, STAGE_W } from '../engine/HudRenderer';

function createOffscreen(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

export interface GeneratedArt {
  iconHero: HTMLCanvasElement;
  iconEnemy: HTMLCanvasElement;
  pilotSmirk: HTMLCanvasElement;
  pilotRoar: HTMLCanvasElement;
  pilotStoic: HTMLCanvasElement;
  enemyBust: HTMLCanvasElement;
}

export function buildBasePortraits(): GeneratedArt {
  return {
    iconHero: drawMechaMiniIcon(true),
    iconEnemy: drawMechaMiniIcon(false),
    pilotSmirk: drawPilotBust('smirk'),
    pilotRoar: drawPilotBust('roar'),
    pilotStoic: drawPilotBust('stoic'),
    enemyBust: drawEnemyBust(),
  };
}

/**
 * Extracts a crisp bottom-left portrait (`256x204`) from Dreamina's 2K `img_02_pilot_cutin`
 * when available, placing it on signature deep royal-navy portrait gradient!
 */
export function buildRoarPortraitFromCutin(cutinImg: HTMLImageElement): HTMLCanvasElement {
  const [c, ctx] = createOffscreen(256, 204);
  const bg = ctx.createLinearGradient(0, 0, 0, 204);
  bg.addColorStop(0, '#0c1c5c');
  bg.addColorStop(1, '#19358c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 204);

  // Crop tightly around the pilot's roaring silver-haired head & collar in `img_02_pilot_cutin`
  const sx = cutinImg.width * 0.21;
  const sy = cutinImg.height * 0.03;
  const sw = cutinImg.width * 0.45;
  const sh = cutinImg.height * 0.80;
  ctx.drawImage(cutinImg, sx, sy, sw, sh, -6, 0, 268, 204);
  return c;
}

export function buildHeroIconFromArt(mechaImg: HTMLImageElement): HTMLCanvasElement {
  const [c, ctx] = createOffscreen(84, 86);
  const sx = mechaImg.width * 0.29;
  const sy = mechaImg.height * 0.11;
  const sw = mechaImg.width * 0.21;
  const sh = mechaImg.height * 0.36;
  ctx.drawImage(mechaImg, sx, sy, sw, sh, 2, 2, 80, 82);
  return c;
}

function drawMechaMiniIcon(isHero: boolean): HTMLCanvasElement {
  const [c, ctx] = createOffscreen(84, 86);
  ctx.lineJoin = 'round';

  if (isHero) {
    // Horned Silver Crescent Kabuto + Crimson Samurai Faceplate
    ctx.fillStyle = '#242b3b';
    ctx.strokeStyle = '#070a12';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(42, 48, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Red shoulder/cheek plates
    ctx.fillStyle = '#b81d2c';
    ctx.beginPath();
    ctx.moveTo(12, 56);
    ctx.lineTo(28, 34);
    ctx.lineTo(56, 34);
    ctx.lineTo(72, 56);
    ctx.lineTo(58, 76);
    ctx.lineTo(26, 76);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Silver Crescent Horns
    ctx.fillStyle = '#d4deed';
    ctx.beginPath();
    ctx.moveTo(42, 34);
    ctx.lineTo(10, 8);
    ctx.lineTo(24, 42);
    ctx.lineTo(42, 46);
    ctx.lineTo(60, 42);
    ctx.lineTo(74, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing yellow eyes
    ctx.fillStyle = '#ffe038';
    ctx.fillRect(29, 47, 10, 4);
    ctx.fillRect(45, 47, 10, 4);
  } else {
    // Dark Crimson Biomechanical enemy unit / Ghost Icon
    ctx.fillStyle = '#4a1824';
    ctx.strokeStyle = '#090408';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(14, 72);
    ctx.lineTo(20, 22);
    ctx.lineTo(42, 10);
    ctx.lineTo(64, 22);
    ctx.lineTo(70, 72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ff3824';
    ctx.fillRect(24, 38, 36, 7);
  }
  return c;
}

function drawPilotBust(expr: 'smirk' | 'roar' | 'stoic'): HTMLCanvasElement {
  const [c, ctx] = createOffscreen(256, 204);
  const bg = ctx.createLinearGradient(0, 0, 0, 204);
  bg.addColorStop(0, '#0a1852');
  bg.addColorStop(1, '#1c3688');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 204);

  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#090b12';
  ctx.lineWidth = 3;

  // Swept-back spiky silver-white hair (back layer)
  ctx.fillStyle = '#75829e';
  ctx.beginPath();
  ctx.moveTo(32, 118);
  ctx.lineTo(14, 62);
  ctx.lineTo(54, 44);
  ctx.lineTo(38, 14);
  ctx.lineTo(98, 22);
  ctx.lineTo(132, 4);
  ctx.lineTo(186, 18);
  ctx.lineTo(244, 36);
  ctx.lineTo(212, 68);
  ctx.lineTo(248, 98);
  ctx.lineTo(206, 126);
  ctx.lineTo(234, 152);
  ctx.lineTo(180, 166);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // High-collar dark navy & royal-blue coat with silver clasps
  ctx.fillStyle = '#182238';
  ctx.beginPath();
  ctx.moveTo(36, 204);
  ctx.lineTo(68, 148);
  ctx.lineTo(196, 144);
  ctx.lineTo(238, 204);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1b4fa8';
  ctx.fillRect(86, 156, 88, 48);
  ctx.strokeRect(86, 156, 88, 48);

  // Silver collar clasps (`shot_79_5s.png`!)
  ctx.fillStyle = '#dce6f5';
  ctx.fillRect(98, 164, 34, 12);
  ctx.strokeRect(98, 164, 34, 12);
  ctx.fillRect(100, 184, 34, 12);
  ctx.strokeRect(100, 184, 34, 12);

  // Face contour (3/4 angle facing slightly left, except stoic which is front-facing!)
  const front = expr === 'stoic';
  ctx.fillStyle = '#eab893';
  ctx.beginPath();
  if (front) {
    ctx.moveTo(74, 58);
    ctx.lineTo(76, 126);
    ctx.lineTo(104, 166);
    ctx.lineTo(128, 174);
    ctx.lineTo(152, 166);
    ctx.lineTo(180, 126);
    ctx.lineTo(182, 58);
  } else {
    ctx.moveTo(58, 62);
    ctx.lineTo(54, 118);
    ctx.lineTo(74, 164);
    ctx.lineTo(106, 174);
    ctx.lineTo(158, 156);
    ctx.lineTo(176, 112);
    ctx.lineTo(170, 58);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cel shadow on cheekbone
  ctx.fillStyle = '#c48d68';
  ctx.beginPath();
  ctx.moveTo(126, 78);
  ctx.lineTo(168, 112);
  ctx.lineTo(154, 156);
  ctx.lineTo(116, 168);
  ctx.lineTo(132, 124);
  ctx.closePath();
  ctx.fill();

  // Fierce Eyes
  const drawEye = (ex: number, ey: number) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(ex - 16, ey - 2);
    ctx.lineTo(ex + 15, ey + 2);
    ctx.lineTo(ex + 11, ey + 11);
    ctx.lineTo(ex - 12, ey + 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#3b6cb8';
    ctx.beginPath();
    ctx.arc(ex, ey + 4, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#06080f';
    ctx.beginPath();
    ctx.arc(ex, ey + 4, 2.3, 0, Math.PI * 2);
    ctx.fill();
  };

  if (front) {
    drawEye(102, 98);
    drawEye(154, 98);
  } else {
    drawEye(78, 98);
    drawEye(126, 95);
  }

  // Mouth expression
  if (expr === 'roar') {
    ctx.fillStyle = '#7a161c';
    ctx.beginPath();
    ctx.roundRect(74, 130, 38, 26, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(77, 132, 32, 6);
  } else if (expr === 'smirk') {
    ctx.fillStyle = '#8c1c22';
    ctx.beginPath();
    ctx.moveTo(74, 138);
    ctx.lineTo(114, 134);
    ctx.lineTo(110, 150);
    ctx.lineTo(78, 148);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(110, 146);
    ctx.lineTo(146, 146);
    ctx.stroke();
  }

  // Silver-white front hair bangs
  const hg = ctx.createLinearGradient(40, 12, 190, 110);
  hg.addColorStop(0, '#ffffff');
  hg.addColorStop(0.55, '#cfd8e8');
  hg.addColorStop(1, '#7c8aa6');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.moveTo(46, 72);
  ctx.lineTo(28, 118);
  ctx.lineTo(58, 86);
  ctx.lineTo(84, 116);
  ctx.lineTo(94, 74);
  ctx.lineTo(128, 112);
  ctx.lineTo(138, 68);
  ctx.lineTo(176, 108);
  ctx.lineTo(198, 62);
  ctx.lineTo(164, 24);
  ctx.lineTo(106, 18);
  ctx.lineTo(62, 34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  return c;
}

function drawEnemyBust(): HTMLCanvasElement {
  const [c, ctx] = createOffscreen(256, 204);
  ctx.fillStyle = '#0c080c';
  ctx.fillRect(0, 0, 256, 204);

  // Dark Red Feathered / Biomechanical Armor Core (`shot_113_0s.png` `赫鴉` portrait!)
  ctx.fillStyle = '#541218';
  for (let i = 0; i < 10; i++) {
    ctx.beginPath();
    ctx.moveTo(128, 102);
    ctx.lineTo(i < 5 ? 6 : 250, 18 + (i % 5) * 42);
    ctx.lineTo(i < 5 ? 24 : 232, 36 + (i % 5) * 42);
    ctx.closePath();
    ctx.fill();
  }

  const armor = ctx.createRadialGradient(128, 112, 12, 128, 112, 108);
  armor.addColorStop(0, '#5a6270');
  armor.addColorStop(0.55, '#262b34');
  armor.addColorStop(1, '#0e1015');
  ctx.fillStyle = armor;
  ctx.strokeStyle = '#050608';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(32, 204);
  ctx.quadraticCurveTo(42, 42, 128, 28);
  ctx.quadraticCurveTo(214, 42, 224, 204);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Central Purple Bio-Core Orb
  const core = ctx.createRadialGradient(128, 112, 3, 128, 112, 24);
  core.addColorStop(0, '#f0abfc');
  core.addColorStop(0.6, '#9333ea');
  core.addColorStop(1, '#2e1065');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.ellipse(128, 112, 14, 24, 0, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

// ============================================================================
// PROCEDURAL SAKUGA FALLBACK & REAL-TIME VFX LAYERS FOR ALL 10 BEATS
// ============================================================================

export function drawProceduralHeroUnit(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  mode: 'katana_idle' | 'katana_thrust' | 'sunrise_overhead' | 'post_slash',
  extendProgress = 0
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';

  // Golden Wing Thrusters in Sunrise Pose (`shot_105_5s.png`!)
  if (mode === 'sunrise_overhead') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const side of [-1, 1]) {
      const wg = ctx.createLinearGradient(0, 20, side * 480, 185);
      wg.addColorStop(0, 'rgba(255, 250, 180, 0.95)');
      wg.addColorStop(0.55, 'rgba(245, 190, 40, 0.78)');
      wg.addColorStop(1, 'rgba(220, 120, 10, 0)');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.moveTo(side * 34, 22);
      ctx.lineTo(side * 490, 165);
      ctx.lineTo(side * 420, 195);
      ctx.lineTo(side * 22, 58);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Spiky Black-Crimson Wing Binders
  ctx.fillStyle = '#1f2638';
  ctx.strokeStyle = '#070910';
  ctx.lineWidth = 3;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 30, -25);
    ctx.lineTo(s * 148, -92);
    ctx.lineTo(s * 96, -18);
    ctx.lineTo(s * 134, -10);
    ctx.lineTo(s * 54, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Red shoulder spire
    ctx.fillStyle = '#a81828';
    ctx.beginPath();
    ctx.moveTo(s * 42, -32);
    ctx.lineTo(s * 96, -122);
    ctx.lineTo(s * 76, -24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1f2638';
  }

  // Legs & Crimson Greaves
  ctx.fillStyle = '#2d364d';
  ctx.beginPath();
  ctx.moveTo(-26, 36);
  ctx.lineTo(-92, 118);
  ctx.lineTo(-42, 118);
  ctx.lineTo(-8, 56);
  ctx.moveTo(26, 36);
  ctx.lineTo(92, 118);
  ctx.lineTo(42, 118);
  ctx.lineTo(8, 56);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#a81828';
  ctx.beginPath();
  ctx.moveTo(-46, 58);
  ctx.lineTo(-104, 108);
  ctx.lineTo(-56, 86);
  ctx.moveTo(46, 58);
  ctx.lineTo(104, 108);
  ctx.lineTo(56, 86);
  ctx.fill();
  ctx.stroke();

  // Armored Torso & Golden Shoulder Rings
  ctx.fillStyle = '#2c344a';
  ctx.beginPath();
  ctx.roundRect(-48, -46, 96, 86, 16);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#b01c2e';
  ctx.fillRect(-26, -12, 52, 34);
  ctx.strokeRect(-26, -12, 52, 34);

  // Golden Shoulder Rings (`shot_79_5s.png`)
  ctx.strokeStyle = '#e5a922';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(-56, -22, 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(56, -22, 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#070910';

  // Samurai Head + Silver Crescent Kabuto Crest
  ctx.fillStyle = '#b81d2e';
  ctx.beginPath();
  ctx.arc(0, -48, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#cbd5e8';
  ctx.beginPath();
  ctx.moveTo(0, -58);
  ctx.lineTo(-48, -96);
  ctx.lineTo(-26, -46);
  ctx.lineTo(0, -42);
  ctx.lineTo(26, -46);
  ctx.lineTo(48, -96);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffe038';
  ctx.fillRect(-13, -50, 9, 4);
  ctx.fillRect(4, -50, 9, 4);

  // greatsword Sword States!
  if (mode === 'katana_idle' || mode === 'katana_thrust') {
    const hiltExtend = mode === 'katana_thrust' ? extendProgress * 220 : 0;
    const bladeLen = mode === 'katana_thrust' ? 230 + extendProgress * 360 : 210;
    const baseX = 56;
    const baseY = 12;

    // Segmented uncoiling hilt (`shot_89_5s.png`!)
    if (hiltExtend > 4) {
      ctx.strokeStyle = '#9aa8c2';
      ctx.lineWidth = 7;
      ctx.setLineDash([12, 7]);
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.lineTo(baseX + hiltExtend, baseY);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const guardX = baseX + hiltExtend;
    // Golden Tsuba Guard
    ctx.fillStyle = '#eab308';
    ctx.strokeStyle = '#08090e';
    ctx.lineWidth = 2.5;
    ctx.fillRect(guardX, baseY - 18, 12, 36);
    ctx.strokeRect(guardX, baseY - 18, 12, 36);

    // Silver Katana Blade extending right
    const bg = ctx.createLinearGradient(guardX, baseY - 10, guardX, baseY + 12);
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(0.5, '#cbd5e1');
    bg.addColorStop(1, '#64748b');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(guardX + 12, baseY - 8);
    ctx.lineTo(guardX + bladeLen, baseY + 2);
    ctx.lineTo(guardX + bladeLen - 18, baseY + 12);
    ctx.lineTo(guardX + 12, baseY + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (mode === 'sunrise_overhead') {
    // Colossal Buster-Greatsword greatsword raised overhead (`shot_105_5s.png`!)
    ctx.save();
    ctx.translate(8, -72);
    ctx.rotate(0.24);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(-46, -16, 92, 18);
    ctx.strokeRect(-46, -16, 92, 18);

    ctx.fillStyle = '#272c38';
    ctx.strokeStyle = '#dce4f2';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-38, -18);
    ctx.lineTo(-46, -340);
    ctx.lineTo(0, -390);
    ctx.lineTo(46, -340);
    ctx.lineTo(38, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (mode === 'post_slash') {
    // Swept Giant Blade up-right (`shot_119_0s.png`!)
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(32, -32);
    ctx.lineTo(310, -230);
    ctx.lineTo(275, -182);
    ctx.lineTo(18, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Shot 07 (`01:49.0 - 01:50.8`): Raw Genga Ink-Sketch Impact Frame (`shot_110_2s.png`!)
 */
export function drawProceduralGengaRoar(
  ctx: CanvasRenderingContext2D,
  progress: number
): void {
  ctx.save();
  // Rough off-white animation paper background
  ctx.fillStyle = '#f7f5ee';
  ctx.fillRect(0, 0, STAGE_W, DIALOGUE_TOP_Y);

  const zoom = 1.0 + progress * 0.34;
  const jx = (Math.random() - 0.5) * 14;
  const jy = (Math.random() - 0.5) * 10;

  ctx.save();
  ctx.translate(STAGE_W / 2 + jx, 235 + jy);
  ctx.scale(zoom, zoom);

  // Wild black ink speedlines & crosshatching
  ctx.strokeStyle = '#0d0d0d';
  for (let i = -32; i <= 32; i++) {
    ctx.lineWidth = i % 3 === 0 ? 4.5 : 1.8;
    ctx.beginPath();
    ctx.moveTo(i * 22, -260);
    ctx.lineTo(i * 17 + (Math.random() - 0.5) * 18, 260);
    ctx.stroke();
  }

  // Bold rough ink Horned Demon-Samurai Visage
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#080808';
  ctx.lineWidth = 8;

  // Giant kabuto V-horns
  ctx.beginPath();
  ctx.moveTo(0, -55);
  ctx.lineTo(-270, -245);
  ctx.lineTo(-145, -25);
  ctx.lineTo(0, -15);
  ctx.lineTo(145, -25);
  ctx.lineTo(270, -245);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Roaring Samurai Faceplate & Fangs
  ctx.beginPath();
  ctx.moveTo(-115, -45);
  ctx.lineTo(115, -45);
  ctx.lineTo(95, 138);
  ctx.lineTo(0, 175);
  ctx.lineTo(-95, 138);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Ink-black roaring mouth
  ctx.fillStyle = '#090909';
  ctx.fillRect(-52, 48, 104, 62);

  // Piercing Glowing Crimson Right Eye (left side of screen — `shot_110_2s.png`!)
  ctx.fillStyle = '#ff1414';
  ctx.shadowColor = '#ff0000';
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.moveTo(-104, -34);
  ctx.lineTo(-16, -8);
  ctx.lineTo(-82, 8);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;

  // Heavy ink shadow over left eye
  ctx.fillStyle = '#080808';
  ctx.beginPath();
  ctx.moveTo(104, -34);
  ctx.lineTo(16, -8);
  ctx.lineTo(82, 12);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  // Blazing Golden & Electric-Violet Aura Flames rising from bottom (`shot_110_2s.png`!)
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  const aura = ctx.createLinearGradient(0, 220, STAGE_W, DIALOGUE_TOP_Y);
  aura.addColorStop(0, 'rgba(138, 43, 226, 0.55)');
  aura.addColorStop(0.35, 'rgba(255, 200, 20, 0.72)');
  aura.addColorStop(0.7, 'rgba(255, 165, 0, 0.75)');
  aura.addColorStop(1, 'rgba(147, 51, 234, 0.62)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 210, STAGE_W, DIALOGUE_TOP_Y - 210);
  ctx.restore();

  ctx.restore();
}

/**
 * Crackling Violet / Pink Sakuga Lightning Bolt Overlay
 */
export function drawSakugaLightning(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color = '#c084fc',
  width = 4
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  const segs = 9;
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const lx = x0 + (x1 - x0) * t + (Math.random() - 0.5) * 44;
    const ly = y0 + (y1 - y0) * t + (Math.random() - 0.5) * 44;
    ctx.lineTo(lx, ly);
  }
  ctx.lineTo(x1, y1);
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1.5, width * 0.4);
  ctx.stroke();
  ctx.restore();
}
