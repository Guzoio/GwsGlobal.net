import {
  ExtraPixelSceneId,
  EXTRA_PIXEL_SCENE_IDS,
  renderExtraPixelScene,
} from './pixelRetroGamesExtra';

export const CANVAS_W = 320;
export const CANVAS_H = 200;

export type PixelSceneId =
  | 'mario_cafe'
  | 'donkey_kong_rede'
  | 'sonic_praia'
  | 'link_pesca'
  | 'pacman_lanchonete'
  | 'bloco_fogueira'
  | 'bolinha_piquenique'
  | 'irmaos_sofa'
  | ExtraPixelSceneId;

export const PIXEL_SCENE_IDS: PixelSceneId[] = [
  'mario_cafe',
  'donkey_kong_rede',
  'sonic_praia',
  'link_pesca',
  'pacman_lanchonete',
  'bloco_fogueira',
  'bolinha_piquenique',
  'irmaos_sofa',
  ...EXTRA_PIXEL_SCENE_IDS,
];

// ============================================================================
// PRIMITIVAS PIXEL-PERFECT DE ALTA DENSIDADE (320x200)
// ============================================================================

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
}

function circlePx(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string
) {
  ctx.fillStyle = color;
  const rx = Math.round(cx);
  const ry = Math.round(cy);
  const rr = Math.round(r);
  for (let dy = -rr; dy <= rr; dy++) {
    for (let dx = -rr; dx <= rr; dx++) {
      if (dx * dx + dy * dy <= rr * rr + 0.35) {
        ctx.fillRect(rx + dx, ry + dy, 1, 1);
      }
    }
  }
}

function ellipsePx(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rxRad: number,
  ryRad: number,
  color: string
) {
  ctx.fillStyle = color;
  const rx = Math.round(cx);
  const ry = Math.round(cy);
  const a = Math.max(1, rxRad);
  const b = Math.max(1, ryRad);
  for (let dy = -Math.ceil(b); dy <= Math.ceil(b); dy++) {
    for (let dx = -Math.ceil(a); dx <= Math.ceil(a); dx++) {
      if ((dx * dx) / (a * a) + (dy * dy) / (b * b) <= 1.04) {
        ctx.fillRect(rx + dx, ry + dy, 1, 1);
      }
    }
  }
}

function gradSkyDither(
  ctx: CanvasRenderingContext2D,
  bands: string[],
  yStart = 0,
  height = CANVAS_H
) {
  const bandH = height / bands.length;
  for (let i = 0; i < bands.length; i++) {
    const y0 = Math.floor(yStart + i * bandH);
    const y1 = Math.ceil(yStart + (i + 1) * bandH);
    px(ctx, 0, y0, CANVAS_W, y1 - y0, bands[i]);
    if (i < bands.length - 1) {
      ctx.fillStyle = bands[i + 1];
      for (let x = 0; x < CANVAS_W; x += 2) {
        ctx.fillRect(x, y1 - 2, 1, 1);
        ctx.fillRect(x + 1, y1 - 1, 1, 1);
      }
    }
  }
}

function drawCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  light = '#ffffff',
  mid = '#e6eef8',
  shadow = '#c8d6e8'
) {
  const s = scale;
  ellipsePx(ctx, x, y + 3 * s, 20 * s, 5 * s, shadow);
  ellipsePx(ctx, x, y + 1 * s, 19 * s, 6 * s, mid);
  circlePx(ctx, x - 11 * s, y, 7 * s, light);
  circlePx(ctx, x - 2 * s, y - 5 * s, 9 * s, light);
  circlePx(ctx, x + 9 * s, y - 2 * s, 7 * s, light);
  ellipsePx(ctx, x, y + 1 * s, 15 * s, 4 * s, light);
}

function drawSteam(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  t: number,
  color = 'rgba(255,255,255,0.8)',
  h = 18
) {
  for (let i = 0; i < 3; i++) {
    const phase = (t * 0.75 + i * 0.33) % 1;
    const yy = baseY - phase * h;
    const xx = baseX + Math.sin(t * 2.8 + i * 2.1 + phase * 4) * (1.8 + phase * 2.2) + (i - 1) * 2.2;
    const alpha = Math.sin(phase * Math.PI);
    if (alpha > 0.15) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.85, alpha * 0.85);
      circlePx(ctx, xx, yy, phase > 0.55 ? 2 : 1.4, color);
      ctx.restore();
    }
  }
}

function drawMusicNote(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  double = false
) {
  px(ctx, x, y, 3, 2, color);
  px(ctx, x + 2, y - 5, 1, 6, color);
  if (double) {
    px(ctx, x + 5, y - 1, 3, 2, color);
    px(ctx, x + 7, y - 6, 1, 6, color);
    px(ctx, x + 2, y - 6, 6, 2, color);
  } else {
    px(ctx, x + 2, y - 5, 3, 2, color);
  }
}

function drawSparkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  px(ctx, x - r, y, r * 2 + 1, 1, color);
  px(ctx, x, y - r, 1, r * 2 + 1, color);
  dot(ctx, x, y, '#ffffff');
}

function drawStars(ctx: CanvasRenderingContext2D, t: number, yMax = 95, count = 42) {
  for (let i = 0; i < count; i++) {
    const sx = (i * 73 + 19) % CANVAS_W;
    const sy = (i * 41 + 11) % yMax;
    const twinkle = Math.sin(t * (1.8 + (i % 4) * 0.5) + i * 1.7);
    if (twinkle > 0.65) {
      px(ctx, sx - 1, sy, 3, 1, '#fef9c3');
      px(ctx, sx, sy - 1, 1, 3, '#fef9c3');
      dot(ctx, sx, sy, '#ffffff');
    } else if (twinkle > -0.2) {
      dot(ctx, sx, sy, i % 3 === 0 ? '#bae6fd' : '#e2e8f0');
    } else {
      dot(ctx, sx, sy, 'rgba(226,232,240,0.45)');
    }
  }
}

/**
 * Desenha um simpático encanador clássico de boné (vermelho ou verde)
 */
function drawPlumber(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  t: number,
  opts: {
    variant: 'red' | 'green';
    pose: 'coffee' | 'walk' | 'sofa';
    facing?: 1 | -1;
    armLift?: number;
  }
) {
  const { variant, pose, facing = 1, armLift = 0 } = opts;
  const hatMain = variant === 'red' ? '#dc2626' : '#16a34a';
  const hatShade = variant === 'red' ? '#991b1b' : '#15803d';
  const hatHi = variant === 'red' ? '#f87171' : '#4ade80';
  const overall = '#1d4ed8';
  const overallDark = '#1e3a8a';
  const skin = '#f6c29b';
  const skinShade = '#d99b72';
  const hair = '#4a2c16';
  const shoe = '#5c3317';
  const blink = Math.sin(t * 1.9 + (variant === 'red' ? 0 : 2.3)) > 0.96;
  const hOff = variant === 'green' ? -4 : 0;

  // Pernas / botas
  if (pose === 'coffee') {
    const swing = Math.sin(t * 2.5) * 2.2;
    px(ctx, x - 6, y - 6, 12, 12, overallDark);
    px(ctx, x - 4, y - 5, 11, 10, overall);
    // perna balançando
    px(ctx, x + 4, y + 3, 7, 11, overall);
    px(ctx, x + 6 + swing * 0.4, y + 12, 9, 5, shoe);
    px(ctx, x + 6 + swing * 0.4, y + 16, 10, 2, '#3b200e');
  } else if (pose === 'walk') {
    const step = Math.sin(t * 6.5) * 4;
    px(ctx, x - 5 + step, y + 2, 6, 12, overallDark);
    px(ctx, x - 5 + step, y + 13, 9, 4, shoe);
    px(ctx, x + 1 - step, y + 2, 6, 12, overall);
    px(ctx, x + 1 - step, y + 13, 9, 4, shoe);
  } else {
    // sofa
    px(ctx, x - 6, y, 13, 10, overallDark);
    px(ctx, x - 4, y + 8, 9, 5, shoe);
    px(ctx, x + 5, y + 8, 9, 5, shoe);
  }

  // Tronco / macacão
  px(ctx, x - 7, y - 14 + hOff * 0.3, 14, 15, hatMain);
  px(ctx, x - 6, y - 10 + hOff * 0.3, 12, 12, overall);
  // Alças e botões dourados
  px(ctx, x - 5, y - 14 + hOff * 0.3, 3, 5, overall);
  px(ctx, x + 2, y - 14 + hOff * 0.3, 3, 5, overall);
  px(ctx, x - 4, y - 9 + hOff * 0.3, 2, 2, '#facc15');
  px(ctx, x + 2, y - 9 + hOff * 0.3, 2, 2, '#facc15');

  // Cabeça
  const hx = x;
  const hy = y - 24 + hOff;
  px(ctx, hx - 8, hy - 3, 4, 8, hair); // cabelo traseiro
  circlePx(ctx, hx + facing * 1, hy, 8.5, skin);
  // Sombra sutil no queixo
  px(ctx, hx - 5, hy + 5, 10, 2, skinShade);
  // Orelha
  circlePx(ctx, hx - facing * 7, hy + 1, 2.2, skin);
  // Nariz
  circlePx(ctx, hx + facing * 9, hy + 1, 3.3, skin);
  dot(ctx, hx + facing * 10, hy - 1, '#fde0c5');
  // Bigode
  ellipsePx(ctx, hx + facing * 6, hy + 4, 5.2, 1.9, hair);
  // Olho
  if (blink) {
    px(ctx, hx + facing * 3, hy - 2, 3, 1, '#1e1b18');
  } else {
    px(ctx, hx + facing * 4, hy - 4, 3, 4, '#ffffff');
    px(ctx, hx + facing * 5, hy - 3, 2, 3, '#1e293b');
    dot(ctx, hx + facing * 5, hy - 3, '#bae6fd');
  }
  // Boné
  ellipsePx(ctx, hx - facing * 1, hy - 7, 10, 5.2, hatMain);
  px(ctx, hx - 10, hy - 7, 20, 3, hatShade);
  ellipsePx(ctx, hx - facing * 2, hy - 10, 7, 3, hatHi);
  // Aba do boné
  px(ctx, facing === 1 ? hx + 1 : hx - 14, hy - 6, 13, 3, hatMain);
  px(ctx, facing === 1 ? hx + 2 : hx - 14, hy - 4, 12, 1, hatShade);
  // Emblema branco no boné
  circlePx(ctx, hx + facing * 3, hy - 9, 2.7, '#ffffff');
  dot(ctx, hx + facing * 3, hy - 9, hatMain);

  // Braço e mão
  if (pose === 'coffee') {
    const liftY = armLift * -5;
    px(ctx, x + 3, y - 12 + liftY * 0.5, 9, 5, hatMain);
    circlePx(ctx, x + 13, y - 10 + liftY, 3.2, '#ffffff');
    // Xícara de café
    const mx = x + 14;
    const my = y - 14 + liftY;
    px(ctx, mx, my, 8, 7, '#f8fafc');
    px(ctx, mx + 1, my, 6, 2, '#451a03'); // café quentinho
    px(ctx, mx, my + 5, 8, 2, '#cbd5e1');
    px(ctx, mx + 8, my + 1, 2, 4, '#f8fafc');
    drawSteam(ctx, mx + 4, my - 1, t, '#ffffff', 16);
  } else if (pose === 'walk') {
    const swing = Math.sin(t * 6.5) * 3.5;
    px(ctx, x - 3 + swing, y - 12 + hOff * 0.3, 6, 9, hatShade);
    circlePx(ctx, x + 1 + swing, y - 3 + hOff * 0.3, 2.6, '#ffffff');
  } else {
    // sofa segurando controle
    const bounce = Math.sin(t * 9 + (variant === 'red' ? 0 : 1.5)) * 1;
    px(ctx, x + 2, y - 11 + hOff * 0.3 + bounce, 9, 4, hatMain);
    circlePx(ctx, x + 11, y - 9 + hOff * 0.3 + bounce, 2.8, '#ffffff');
    px(ctx, x + 9, y - 10 + hOff * 0.3 + bounce, 7, 4, '#334155');
    dot(ctx, x + 14, y - 9 + hOff * 0.3 + bounce, '#ef4444');
    dot(ctx, x + 10, y - 9 + hOff * 0.3 + bounce, '#e2e8f0');
  }
}

// ============================================================================
// 1. MARIO NO CAFÉ DA MANHÃ
// ============================================================================
function renderMarioCafe(ctx: CanvasRenderingContext2D, t: number) {
  // Céu lá fora (janela grande à direita)
  gradSkyDither(ctx, ['#38bdf8', '#7dd3fc', '#bae6fd', '#fef3c7'], 0, 128);
  const c1 = ((t * 5) % 360) - 30;
  drawCloud(ctx, c1, 28, 0.85);
  drawCloud(ctx, ((t * 3.2 + 170) % 360) - 30, 52, 0.65);

  // Colinas lá fora com olhinhos retrô discretos
  ellipsePx(ctx, 255, 130, 48, 34, '#22c55e');
  ellipsePx(ctx, 215, 132, 34, 24, '#16a34a');
  px(ctx, 248, 108, 2, 5, '#064e3b');
  px(ctx, 255, 108, 2, 5, '#064e3b');

  // Cano verde clássico na calçada do lado de fora
  px(ctx, 272, 106, 22, 26, '#16a34a');
  px(ctx, 275, 106, 5, 26, '#4ade80');
  px(ctx, 288, 106, 6, 26, '#15803d');
  px(ctx, 269, 98, 28, 9, '#16a34a');
  px(ctx, 272, 98, 6, 9, '#86efac');
  px(ctx, 290, 98, 7, 9, '#14532d');

  // Irmão verde passeando lá fora pela janela
  const luigiX = ((t * 14) % 210) + 120;
  if (luigiX > 152 && luigiX < 310) {
    drawPlumber(ctx, luigiX, 114, t, { variant: 'green', pose: 'walk', facing: 1 });
  }

  // Parede interna aconchegante de tijolos do café (lado esquerdo + moldura da janela)
  px(ctx, 0, 0, 152, 132, '#7c3f2c');
  px(ctx, 152, 0, 168, 22, '#6d3524');
  px(ctx, 304, 0, 16, 132, '#6d3524');
  px(ctx, 152, 124, 168, 10, '#5a2b1d');

  // Textura de tijolinhos
  for (let row = 0; row < 16; row++) {
    const yy = row * 8;
    px(ctx, 0, yy, 152, 1, '#5a2b1d');
    const offset = row % 2 === 0 ? 0 : 8;
    for (let x = offset; x < 152; x += 16) {
      px(ctx, x, yy, 1, 8, '#5a2b1d');
      if ((x + row * 7) % 3 === 0) {
        px(ctx, x + 2, yy + 2, 12, 4, '#8d4a35');
      }
    }
  }

  // Moldura da janela e reflexo diagonal suave
  px(ctx, 150, 20, 4, 106, '#fef3c7');
  px(ctx, 302, 20, 4, 106, '#fef3c7');
  px(ctx, 150, 20, 156, 4, '#fef3c7');
  px(ctx, 150, 122, 156, 5, '#d6c3a5');
  px(ctx, 226, 22, 3, 100, '#fef3c7');

  // Toldo listrado vermelho e creme sobre a janela
  for (let i = 0; i < 11; i++) {
    const ax = 148 + i * 15;
    px(ctx, ax, 14, 15, 16, i % 2 === 0 ? '#dc2626' : '#fef3c7');
    ellipsePx(ctx, ax + 7, 30, 7.5, 4, i % 2 === 0 ? '#b91c1c' : '#e5d5b7');
  }

  // Prateleira e máquina de café expresso
  px(ctx, 14, 58, 120, 5, '#451a03');
  px(ctx, 18, 42, 14, 16, '#94a3b8');
  px(ctx, 20, 44, 10, 6, '#1e293b');
  px(ctx, 23, 50, 4, 4, '#f8fafc');
  // Potes de café e caneca ?
  px(ctx, 42, 45, 10, 13, '#d97706');
  px(ctx, 42, 43, 10, 2, '#92400e');
  px(ctx, 60, 46, 12, 12, '#facc15');
  px(ctx, 62, 48, 8, 2, '#ca8a04');
  px(ctx, 65, 50, 2, 4, '#78350f');
  dot(ctx, 65, 55, '#78350f');
  // Planta decorativa
  px(ctx, 108, 49, 12, 9, '#c2410c');
  ellipsePx(ctx, 114, 44, 7, 6, '#16a34a');
  circlePx(ctx, 111, 41, 3, '#4ade80');
  circlePx(ctx, 117, 43, 2, '#4ade80');

  // Quadro de menu dourado
  px(ctx, 26, 74, 58, 30, '#451a03');
  px(ctx, 29, 77, 52, 24, '#1e293b');
  px(ctx, 34, 82, 20, 2, '#facc15');
  px(ctx, 34, 87, 36, 1, '#94a3b8');
  px(ctx, 34, 91, 28, 1, '#94a3b8');
  px(ctx, 34, 95, 32, 1, '#94a3b8');

  // Luminária pendente quente
  px(ctx, 116, 0, 2, 26, '#1e293b');
  ellipsePx(ctx, 117, 29, 12, 6, '#d97706');
  ellipsePx(ctx, 117, 31, 9, 3, '#fef08a');
  // Halo de luz quente
  ctx.save();
  ctx.globalAlpha = 0.08 + Math.sin(t * 2) * 0.015;
  circlePx(ctx, 117, 46, 36, '#fde047');
  ctx.restore();

  // Piso de madeira quente
  px(ctx, 0, 132, CANVAS_W, 68, '#78482a');
  for (let y = 132; y < CANVAS_H; y += 10) {
    px(ctx, 0, y, CANVAS_W, 1, '#5c3317');
    const shift = ((y / 10) % 2) * 24;
    for (let x = shift; x < CANVAS_W; x += 48) {
      px(ctx, x, y, 1, 10, '#5c3317');
    }
  }

  // Banqueta do café
  px(ctx, 98, 146, 3, 28, '#3f2e21');
  px(ctx, 124, 146, 3, 28, '#3f2e21');
  px(ctx, 94, 168, 36, 4, '#291d14');
  ellipsePx(ctx, 112, 144, 18, 5, '#991b1b');
  ellipsePx(ctx, 112, 142, 16, 3, '#dc2626');

  // Encanador tomando café (levanta e abaixa a xícara em ciclo calmo)
  const sipCycle = Math.max(0, Math.sin(t * 1.35));
  const armLift = Math.pow(sipCycle, 2);
  drawPlumber(ctx, 110, 146, t, { variant: 'red', pose: 'coffee', facing: 1, armLift });

  // Mesinha redonda do café com toalha creme
  px(ctx, 162, 138, 6, 38, '#3f2e21');
  ellipsePx(ctx, 165, 177, 20, 4, '#291d14');
  ellipsePx(ctx, 165, 136, 30, 8, '#e5d5b7');
  ellipsePx(ctx, 165, 134, 30, 6, '#fef3c7');
  // Bule de café e croissant na mesa
  px(ctx, 152, 124, 10, 9, '#b45309');
  px(ctx, 150, 125, 3, 6, '#78350f');
  px(ctx, 162, 126, 4, 2, '#b45309');
  px(ctx, 153, 122, 8, 2, '#78350f');
  ellipsePx(ctx, 177, 132, 7, 3, '#f59e0b');
  ellipsePx(ctx, 177, 131, 5, 2, '#fcd34d');
  drawSteam(ctx, 157, 121, t + 1.2, 'rgba(255,255,255,0.75)', 14);

  // Poeira dourada flutuando no sol
  for (let i = 0; i < 8; i++) {
    const dx = 160 + ((i * 29 + t * 6) % 130);
    const dy = 36 + ((i * 23 + Math.sin(t + i) * 14) % 90);
    dot(ctx, dx, dy, '#fef9c3');
  }
}

// ============================================================================
// 2. DONKEY KONG NA REDE DA SELVA
// ============================================================================
function renderDonkeyKongHammock(ctx: CanvasRenderingContext2D, t: number) {
  // Céu tropical alaranjado ao entardecer
  gradSkyDither(ctx, ['#3b0764', '#9d174d', '#ea580c', '#f59e0b', '#fde047'], 0, 118);

  // Sol dourado grande
  circlePx(ctx, 224, 72, 24, '#fef08a');
  circlePx(ctx, 224, 72, 19, '#fde047');

  // Nuvens rosadas
  drawCloud(ctx, ((t * 4) % 360) - 25, 34, 0.9, '#fde68a', '#fb923c', '#c2410c');
  drawCloud(ctx, ((t * 2.5 + 150) % 360) - 25, 58, 0.7, '#fef3c7', '#f59e0b', '#b45309');

  // Montanhas de selva ao fundo
  ellipsePx(ctx, 70, 120, 75, 42, '#14532d');
  ellipsePx(ctx, 175, 126, 65, 36, '#166534');
  ellipsePx(ctx, 275, 120, 78, 44, '#052e16');

  // Cachoeira animada ao fundo
  px(ctx, 250, 86, 20, 56, '#0284c7');
  for (let i = 0; i < 18; i++) {
    const wy = 86 + ((t * 36 + i * 7) % 52);
    const wx = 252 + (i % 4) * 5;
    px(ctx, wx, wy, 2, 5, '#bae6fd');
  }
  ellipsePx(ctx, 260, 142, 22, 6, '#e0f2fe');

  // Chão verde da selva
  px(ctx, 0, 136, CANVAS_W, 64, '#15803d');
  px(ctx, 0, 136, CANVAS_W, 6, '#22c55e');
  for (let i = 0; i < 40; i++) {
    const gx = (i * 19) % CANVAS_W;
    const gy = 148 + ((i * 13) % 44);
    px(ctx, gx, gy, 4, 2, '#166534');
    dot(ctx, gx + 1, gy - 1, '#4ade80');
  }

  // Troncos de palmeiras segurando a rede
  px(ctx, 34, 28, 16, 138, '#78350f');
  px(ctx, 38, 28, 5, 138, '#92400e');
  for (let y = 36; y < 160; y += 12) px(ctx, 34, y, 16, 2, '#451a03');

  px(ctx, 212, 34, 15, 132, '#78350f');
  px(ctx, 216, 34, 4, 132, '#92400e');
  for (let y = 42; y < 160; y += 12) px(ctx, 212, y, 15, 2, '#451a03');

  // Folhas de palmeira balançando
  const sway = Math.sin(t * 1.4) * 3;
  const drawPalmTop = (px0: number, py0: number) => {
    for (let i = -3; i <= 3; i++) {
      const ang = i * 0.42;
      for (let s = 0; s < 34; s += 3) {
        const lx = px0 + Math.cos(ang - 0.5) * s * 1.4 + sway * (s / 34);
        const ly = py0 + Math.sin(ang) * s * 0.55 + (s * s) * 0.012;
        ellipsePx(ctx, lx, ly, 6, 3.2, i % 2 === 0 ? '#16a34a' : '#22c55e');
      }
    }
    circlePx(ctx, px0 - 3, py0 + 6, 4, '#78350f');
    circlePx(ctx, px0 + 4, py0 + 6, 4, '#92400e');
  };
  drawPalmTop(42, 28);
  drawPalmTop(220, 34);

  // Rede balançando suavemente com o gorilão
  const swing = Math.sin(t * 1.3) * 4;
  // Cordas
  for (let i = 0; i < 20; i++) {
    const rx = 48 + i;
    const ry = 92 + i * 0.9 + swing * (i / 20);
    dot(ctx, rx, ry, '#fef3c7');
  }
  for (let i = 0; i < 20; i++) {
    const rx = 212 - i;
    const ry = 92 + i * 0.9 + swing * (i / 20);
    dot(ctx, rx, ry, '#fef3c7');
  }

  // Gorila marrom relaxando na rede com gravata vermelha
  const hy = 114 + swing;
  // Corpo peludo
  ellipsePx(ctx, 130, hy + 2, 28, 13, '#5c3317');
  ellipsePx(ctx, 128, hy - 1, 24, 9, '#78350f');
  ellipsePx(ctx, 128, hy - 3, 18, 6, '#d97706'); // peito claro
  // Gravata vermelha descansando no peito
  px(ctx, 108, hy - 6, 16, 4, '#dc2626');
  px(ctx, 122, hy - 5, 6, 3, '#ef4444');
  // Pernas relaxadas cruzadas
  ellipsePx(ctx, 162, hy - 1, 14, 7, '#5c3317');
  ellipsePx(ctx, 174, hy - 4, 8, 5, '#d6a47d');
  // Cabeça com topete característico
  circlePx(ctx, 100, hy - 8, 13, '#5c3317');
  circlePx(ctx, 96, hy - 20, 6, '#78350f'); // topete
  ellipsePx(ctx, 104, hy - 5, 9, 6.5, '#d6a47d'); // focinho
  // Sorriso e óculos de descanso
  px(ctx, 100, hy - 2, 8, 2, '#451a03');
  px(ctx, 98, hy - 12, 6, 4, '#0f172a');
  px(ctx, 105, hy - 12, 6, 4, '#0f172a');
  px(ctx, 104, hy - 11, 1, 1, '#94a3b8');
  dot(ctx, 99, hy - 11, '#38bdf8');
  dot(ctx, 106, hy - 11, '#38bdf8');

  // Braço segurando água de coco com canudinho
  const drinkLift = Math.max(0, Math.sin(t * 1.1)) * 4;
  ellipsePx(ctx, 118, hy - 14 - drinkLift * 0.4, 7, 5, '#78350f');
  circlePx(ctx, 116, hy - 22 - drinkLift, 6, '#4d7c0f');
  circlePx(ctx, 116, hy - 22 - drinkLift, 5, '#65a30d');
  px(ctx, 114, hy - 31 - drinkLift, 2, 7, '#ef4444');
  px(ctx, 115, hy - 32 - drinkLift, 4, 2, '#fef3c7');

  // Pano da rede na frente
  for (let x = 66; x <= 194; x++) {
    const u = (x - 130) / 64;
    const curveY = 122 + swing + (1 - u * u) * 14 - (1 - u * u) * 4;
    px(ctx, x, curveY - 3, 2, 10, '#facc15');
    px(ctx, x, curveY + 2, 2, 4, '#dc2626');
    px(ctx, x, curveY + 5, 2, 2, '#991b1b');
  }

  // Barril virado mesinha com cacho de bananas e radinho
  px(ctx, 250, 140, 32, 30, '#78350f');
  px(ctx, 254, 140, 10, 30, '#92400e');
  px(ctx, 249, 146, 34, 3, '#334155');
  px(ctx, 249, 162, 34, 3, '#334155');
  // Bananas
  ellipsePx(ctx, 262, 136, 9, 4, '#facc15');
  ellipsePx(ctx, 259, 133, 6, 3, '#fef08a');
  // Radinho com notas musicais flutuantes
  px(ctx, 271, 132, 12, 8, '#334155');
  circlePx(ctx, 275, 136, 2.2, '#0f172a');
  px(ctx, 279, 134, 3, 4, '#38bdf8');
  for (let i = 0; i < 2; i++) {
    const ph = (t * 0.65 + i * 0.5) % 1;
    const ny = 126 - ph * 34;
    const nx = 276 + Math.sin(t * 2.4 + i * 3) * 8;
    drawMusicNote(ctx, nx, ny, i === 0 ? '#fef08a' : '#f472b6', i === 1);
  }
}

// ============================================================================
// 3. SONIC NA PRAIA TROPICAL
// ============================================================================
function renderSonicBeach(ctx: CanvasRenderingContext2D, t: number) {
  gradSkyDither(ctx, ['#0284c7', '#0ea5e9', '#38bdf8', '#bae6fd'], 0, 102);

  // Sol brilhante
  circlePx(ctx, 266, 34, 16, '#fef9c3');
  circlePx(ctx, 266, 34, 12, '#fde047');

  drawCloud(ctx, ((t * 6) % 360) - 25, 26, 0.9);
  drawCloud(ctx, ((t * 3.8 + 150) % 360) - 25, 48, 0.65);

  // Gaivotas
  for (let i = 0; i < 3; i++) {
    const bx = ((t * 16 + i * 95) % 350) - 15;
    const by = 24 + i * 11 + Math.sin(t * 3 + i) * 3;
    const wing = Math.sin(t * 7 + i * 2) > 0 ? -2 : 1;
    px(ctx, bx - 4, by + wing, 3, 1, '#f8fafc');
    px(ctx, bx, by, 2, 1, '#e2e8f0');
    px(ctx, bx + 2, by + wing, 3, 1, '#f8fafc');
  }

  // Colina xadrez estilo fase clássica lá longe
  const drawCheckeredHill = (cx: number, rX: number, rY: number) => {
    for (let dy = -rY; dy <= 0; dy++) {
      for (let dx = -rX; dx <= rX; dx++) {
        if ((dx * dx) / (rX * rX) + (dy * dy) / (rY * rY) <= 1) {
          const check = (Math.floor((cx + dx) / 8) + Math.floor((104 + dy) / 8)) % 2 === 0;
          dot(ctx, cx + dx, 104 + dy, check ? '#92400e' : '#b45309');
        }
      }
    }
    ellipsePx(ctx, cx, 104 - rY + 4, rX * 0.72, 7, '#22c55e');
    ellipsePx(ctx, cx, 104 - rY + 2, rX * 0.65, 4, '#4ade80');
  };
  drawCheckeredHill(58, 42, 34);
  drawCheckeredHill(122, 32, 24);

  // Argolas douradas boiando tranquilas no ar como enfeite de sol
  for (let i = 0; i < 3; i++) {
    const rx = 200 + i * 26;
    const ry = 82 + Math.sin(t * 2.6 + i * 1.4) * 3;
    const spin = Math.abs(Math.cos(t * 2 + i));
    ellipsePx(ctx, rx, ry, Math.max(1.5, 5 * spin), 5.5, '#facc15');
    if (spin > 0.35) {
      ellipsePx(ctx, rx, ry, Math.max(1, 2.5 * spin), 3, '#38bdf8');
    }
  }

  // Oceano turquesa com ondas suaves
  px(ctx, 0, 102, CANVAS_W, 38, '#0284c7');
  px(ctx, 0, 102, CANVAS_W, 8, '#0ea5e9');
  for (let i = 0; i < 20; i++) {
    const wx = (i * 28 + t * 18) % CANVAS_W;
    const wy = 110 + (i % 5) * 6;
    px(ctx, wx, wy, 14, 1, '#bae6fd');
  }

  // Espuma e areia dourada
  for (let x = 0; x < CANVAS_W; x++) {
    const wave = Math.sin(x * 0.06 + t * 2.4) * 2.4;
    px(ctx, x, 138 + wave, 1, 3, '#f0f9ff');
    px(ctx, x, 141 + wave, 1, 62, '#fde68a');
  }
  px(ctx, 0, 152, CANVAS_W, 48, '#fcd34d');
  for (let i = 0; i < 45; i++) {
    dot(ctx, (i * 37) % CANVAS_W, 148 + ((i * 17) % 45), i % 2 === 0 ? '#d97706' : '#fef9c3');
  }

  // Guarda-sol colorido listrado
  px(ctx, 118, 88, 3, 76, '#78350f');
  for (let i = 0; i < 6; i++) {
    const sx = 78 + i * 14;
    px(ctx, sx, 84, 14, 12, i % 2 === 0 ? '#ef4444' : '#f8fafc');
  }
  ellipsePx(ctx, 119, 85, 42, 10, '#ef4444');
  ellipsePx(ctx, 119, 84, 28, 9, '#f8fafc');
  ellipsePx(ctx, 119, 83, 14, 8, '#ef4444');

  // Cadeira de praia listrada
  px(ctx, 96, 146, 56, 4, '#b45309');
  px(ctx, 104, 150, 3, 14, '#78350f');
  px(ctx, 142, 150, 3, 14, '#78350f');
  for (let i = 0; i < 16; i++) {
    px(ctx, 92 + i * 1.2, 128 + i * 1.1, 3, 4, i % 2 === 0 ? '#0ea5e9' : '#ffffff');
  }
  px(ctx, 110, 143, 38, 4, '#0ea5e9');

  // Ouriço azul relaxando de óculos escuros
  const breath = Math.sin(t * 2.1) * 1;
  // Espinhos azuis traseiros
  ellipsePx(ctx, 102, 120 + breath, 12, 6, '#1d4ed8');
  ellipsePx(ctx, 100, 128 + breath, 10, 5, '#1e40af');
  // Corpo e barriguinha clara
  ellipsePx(ctx, 122, 134 + breath, 11, 7, '#2563eb');
  ellipsePx(ctx, 122, 135 + breath, 7, 4, '#fde68a');
  // Pernas e tênis vermelhos com faixa branca
  px(ctx, 132, 134, 18, 4, '#1d4ed8');
  px(ctx, 148, 127, 9, 10, '#dc2626');
  px(ctx, 150, 130, 5, 3, '#ffffff');
  px(ctx, 148, 135, 11, 2, '#f8fafc');
  // Cabeça
  circlePx(ctx, 112, 122 + breath, 9.5, '#2563eb');
  ellipsePx(ctx, 115, 125 + breath, 6.5, 4.5, '#fde68a');
  // Óculos escuros estilosos
  px(ctx, 110, 119 + breath, 12, 4, '#0f172a');
  dot(ctx, 112, 120 + breath, '#38bdf8');
  dot(ctx, 118, 120 + breath, '#38bdf8');
  // Mão segurando copo de suco
  circlePx(ctx, 128, 126 + breath, 3, '#ffffff');
  px(ctx, 129, 118 + breath, 6, 8, '#f97316');
  px(ctx, 131, 113 + breath, 2, 6, '#facc15');

  // Mesinha com cachorro-quente ao lado
  px(ctx, 168, 150, 18, 3, '#fef3c7');
  px(ctx, 175, 153, 4, 12, '#b45309');
  ellipsePx(ctx, 177, 148, 7, 3, '#f59e0b');
  px(ctx, 171, 147, 12, 2, '#b91c1c');
  px(ctx, 172, 147, 10, 1, '#facc15'); // mostarda!

  // Caranguejo andando na areia da frente
  const crabX = 240 + Math.sin(t * 1.4) * 34;
  ellipsePx(ctx, crabX, 178, 6, 4, '#ef4444');
  px(ctx, crabX - 9, 174, 3, 3, '#dc2626');
  px(ctx, crabX + 6, 174, 3, 3, '#dc2626');
  dot(ctx, crabX - 2, 176, '#0f172a');
  dot(ctx, crabX + 2, 176, '#0f172a');
}

// ============================================================================
// 4. LINK PESCANDO NO PÍER AO ENTARDECER
// ============================================================================
function renderLinkFishing(ctx: CanvasRenderingContext2D, t: number) {
  gradSkyDither(ctx, ['#1e3a5f', '#3b82f6', '#93c5fd', '#fde68a', '#fdba74'], 0, 104);

  // Sol baixo detrás das montanhas
  circlePx(ctx, 168, 86, 18, '#fef3c7');
  circlePx(ctx, 168, 86, 14, '#fde047');

  // Montanhas azuis e floresta de pinheiros
  ellipsePx(ctx, 64, 106, 72, 34, '#334155');
  ellipsePx(ctx, 256, 108, 76, 36, '#1e293b');
  for (let i = 0; i < 16; i++) {
    const tx = i * 22 + 4;
    const th = 22 + (i % 3) * 10;
    for (let dy = 0; dy < th; dy += 2) {
      const half = (dy / th) * 10;
      px(ctx, tx - half, 104 - th + dy, half * 2, 2, i % 2 === 0 ? '#064e3b' : '#065f46');
    }
  }

  // Lago sereno com reflexo dourado animado
  px(ctx, 0, 104, CANVAS_W, 96, '#0f4c5c');
  px(ctx, 0, 104, CANVAS_W, 20, '#1e6091');
  for (let y = 108; y < 196; y += 4) {
    const shimmer = 16 + Math.sin(t * 2 + y * 0.4) * 10;
    px(ctx, 168 - shimmer, y, shimmer * 2, 1, y < 140 ? '#fde68a' : 'rgba(253,230,138,0.45)');
  }
  // Ondinhas no lago
  for (let i = 0; i < 20; i++) {
    const rx = ((i * 39 + t * 8) % CANVAS_W);
    const ry = 118 + (i % 7) * 11;
    px(ctx, rx, ry, 10, 1, 'rgba(186,230,253,0.45)');
  }

  // Peixinhos passando por baixo d'água
  const fx = ((t * 15) % 180) + 135;
  ellipsePx(ctx, fx, 168, 6, 2.5, 'rgba(56,189,248,0.5)');
  px(ctx, fx - 8, 166, 3, 4, 'rgba(56,189,248,0.5)');

  // Píer de madeira
  px(ctx, 0, 134, 138, 12, '#78350f');
  px(ctx, 0, 134, 138, 3, '#b45309');
  for (let x = 0; x < 138; x += 12) px(ctx, x, 134, 1, 12, '#451a03');
  // Pilares na água
  for (const px0 of [28, 78, 124]) {
    px(ctx, px0, 146, 10, 32, '#451a03');
    px(ctx, px0 + 2, 146, 3, 32, '#78350f');
    px(ctx, px0 - 3, 176, 16, 2, 'rgba(224,242,254,0.6)');
  }

  // Poste com lampião quente
  px(ctx, 36, 86, 5, 48, '#451a03');
  px(ctx, 36, 86, 18, 4, '#451a03');
  px(ctx, 49, 90, 8, 10, '#f59e0b');
  px(ctx, 51, 92, 4, 6, '#fef08a');
  ctx.save();
  ctx.globalAlpha = 0.14 + Math.sin(t * 3.1) * 0.03;
  circlePx(ctx, 53, 95, 22, '#fde047');
  ctx.restore();

  // Escudo azul e espada descansando encostados no poste
  ellipsePx(ctx, 26, 126, 8, 11, '#1d4ed8');
  ellipsePx(ctx, 26, 126, 5, 8, '#94a3b8');
  px(ctx, 25, 120, 2, 12, '#facc15');
  px(ctx, 44, 112, 2, 22, '#cbd5e1');
  px(ctx, 41, 124, 8, 2, '#1e40af');

  // Herói verde sentado pescando tranquilo
  const swing = Math.sin(t * 1.8) * 2.5;
  // Pernas balançando sobre o lago
  px(ctx, 128, 134, 6, 14, '#fef3c7');
  px(ctx, 129 + swing * 0.4, 146, 7, 5, '#78350f');
  px(ctx, 134, 134, 5, 13, '#e5d5b7');
  px(ctx, 135 - swing * 0.4, 145, 7, 5, '#5c3317');

  // Túnica verde e cinto
  px(ctx, 116, 114, 16, 20, '#16a34a');
  px(ctx, 116, 126, 16, 3, '#78350f');
  px(ctx, 124, 126, 3, 3, '#facc15');

  // Cabeça loira e gorro pontudo verde
  circlePx(ctx, 125, 106, 7.5, '#f6c29b');
  px(ctx, 119, 101, 13, 4, '#facc15'); // franja loira
  px(ctx, 131, 105, 4, 2, '#f6c29b'); // orelha pontuda
  // Olho piscando
  if (Math.sin(t * 1.6) > 0.96) {
    px(ctx, 127, 105, 3, 1, '#1e293b');
  } else {
    px(ctx, 128, 104, 2, 3, '#1e293b');
  }
  // Gorro pontudo
  ellipsePx(ctx, 122, 99, 8, 4.5, '#16a34a');
  for (let i = 0; i < 16; i++) {
    px(ctx, 116 - i, 98 + i * 0.45, 5, 5 - i * 0.2, i < 8 ? '#15803d' : '#166534');
  }

  // Vara de pesca curva + linha + boia animada
  px(ctx, 132, 118, 9, 4, '#16a34a');
  circlePx(ctx, 141, 120, 2.5, '#f6c29b');
  const rodTipX = 216;
  const rodTipY = 92 + Math.sin(t * 1.5) * 2;
  for (let i = 0; i <= 25; i++) {
    const u = i / 25;
    const rx = 141 + u * (rodTipX - 141);
    const ry = 120 - u * (120 - rodTipY) - Math.sin(u * Math.PI) * 14;
    px(ctx, rx, ry, 2, 1, '#78350f');
  }
  const bobberY = 160 + Math.sin(t * 2.8) * 2.2;
  // Linha
  for (let y = rodTipY; y < bobberY; y += 2) {
    dot(ctx, rodTipX, y, 'rgba(241,245,249,0.75)');
  }
  // Boia vermelha e branca + anel de água
  ellipsePx(ctx, rodTipX, bobberY + 2, 7 + Math.sin(t * 2.8) * 2, 2, 'rgba(224,242,254,0.6)');
  circlePx(ctx, rodTipX, bobberY, 2.6, '#ef4444');
  px(ctx, rodTipX - 2, bobberY + 1, 5, 2, '#ffffff');

  // Fadinha azul brilhante orbitando perto do chapéu
  const fx2 = 104 + Math.cos(t * 2.2) * 12;
  const fy2 = 88 + Math.sin(t * 3.1) * 7;
  ctx.save();
  ctx.globalAlpha = 0.25;
  circlePx(ctx, fx2, fy2, 7, '#7dd3fc');
  ctx.restore();
  circlePx(ctx, fx2, fy2, 2.5, '#e0f2fe');
  dot(ctx, fx2 - 3, fy2 - 2, '#ffffff');
  dot(ctx, fx2 + 3, fy2 - 2, '#ffffff');
}

// ============================================================================
// 5. PAC-MAN NA LANCHONETE RETRÔ ANOS 80
// ============================================================================
function renderPacmanDiner(ctx: CanvasRenderingContext2D, t: number) {
  // Céu estrelado lá fora pela janelona
  px(ctx, 0, 0, CANVAS_W, 118, '#0f172a');
  drawStars(ctx, t, 88, 36);
  circlePx(ctx, 272, 30, 12, '#fef9c3');
  circlePx(ctx, 277, 27, 10, '#0f172a');

  // Parede da lanchonete retrô + molduras
  px(ctx, 0, 0, 56, 120, '#1e1b4b');
  px(ctx, 294, 0, 26, 120, '#1e1b4b');
  px(ctx, 0, 0, CANVAS_W, 20, '#312e81');
  px(ctx, 54, 18, 242, 4, '#ec4899'); // neon rosa
  px(ctx, 54, 112, 242, 4, '#38bdf8'); // neon azul

  // Letreiro neon discreto piscando suave
  const neonGlow = 0.8 + Math.sin(t * 3) * 0.2;
  ctx.save();
  ctx.globalAlpha = neonGlow;
  px(ctx, 110, 5, 100, 10, '#0f172a');
  px(ctx, 112, 7, 96, 6, '#ec4899');
  px(ctx, 120, 9, 80, 2, '#fdf2f8');
  ctx.restore();

  // Piso xadrez anos 80
  for (let y = 138; y < CANVAS_H; y += 12) {
    for (let x = 0; x < CANVAS_W; x += 16) {
      const check = ((x / 16) + (y / 12)) % 2 === 0;
      px(ctx, x, y, 16, 12, check ? '#1e293b' : '#cbd5e1');
    }
  }

  // Balcão da lanchonete
  px(ctx, 20, 124, 280, 14, '#e11d48');
  px(ctx, 20, 122, 280, 4, '#fda4af');
  px(ctx, 20, 138, 280, 24, '#334155');
  px(ctx, 20, 146, 280, 2, '#94a3b8');

  // Jukebox no canto esquerdo
  px(ctx, 12, 74, 34, 52, '#7c2d12');
  ellipsePx(ctx, 29, 76, 17, 11, '#f472b6');
  ellipsePx(ctx, 29, 76, 12, 8, '#38bdf8');
  px(ctx, 20, 92, 18, 24, '#0f172a');
  for (let i = 0; i < 4; i++) {
    px(ctx, 22, 95 + i * 5, 14, 3, i % 2 === Math.floor(t * 2) % 2 ? '#facc15' : '#ec4899');
  }

  // Comilão amarelo redondo comendo pizza sentado no banquinho
  const chomp = (Math.sin(t * 4.5) + 1) * 0.5;
  circlePx(ctx, 116, 108, 17, '#facc15');
  circlePx(ctx, 112, 103, 12, '#fde047');
  // Boca abrindo/fechando feliz
  const mouthAngle = 0.12 + chomp * 0.35;
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(116, 108);
  ctx.arc(116, 108, 18, -mouthAngle, mouthAngle);
  ctx.closePath();
  ctx.fill();
  circlePx(ctx, 118, 99, 2.3, '#0f172a');

  // Fatia de pizza + copo de refri no balcão
  px(ctx, 146, 116, 18, 6, '#fbbf24');
  px(ctx, 146, 119, 18, 3, '#b45309');
  dot(ctx, 152, 117, '#dc2626');
  dot(ctx, 159, 118, '#dc2626');
  px(ctx, 170, 109, 9, 13, '#38bdf8');
  px(ctx, 169, 107, 11, 2, '#f8fafc');
  px(ctx, 174, 101, 2, 7, '#ef4444');

  // Fantasminha garçom azul/rosa trazendo cerejinhas numa bandeja!
  const ghostX = 228 + Math.sin(t * 1.1) * 18;
  const ghostY = 98 + Math.sin(t * 3.5) * 2;
  circlePx(ctx, ghostX, ghostY, 12, '#f472b6');
  px(ctx, ghostX - 12, ghostY, 24, 14, '#f472b6');
  for (let i = 0; i < 3; i++) {
    circlePx(ctx, ghostX - 8 + i * 8, ghostY + 14, 4, '#f472b6');
  }
  // Olhinhos olhando pro cliente
  circlePx(ctx, ghostX - 5, ghostY - 1, 3.2, '#ffffff');
  circlePx(ctx, ghostX + 3, ghostY - 1, 3.2, '#ffffff');
  px(ctx, ghostX - 7, ghostY - 1, 2, 2, '#1d4ed8');
  px(ctx, ghostX + 1, ghostY - 1, 2, 2, '#1d4ed8');
  // Bandeja com cerejas
  px(ctx, ghostX - 24, ghostY + 4, 18, 2, '#cbd5e1');
  circlePx(ctx, ghostX - 18, ghostY + 1, 3, '#ef4444');
  circlePx(ctx, ghostX - 12, ghostY + 2, 3, '#ef4444');
  px(ctx, ghostX - 17, ghostY - 4, 5, 2, '#22c55e');

  // Notas musicais flutuando da jukebox
  for (let i = 0; i < 2; i++) {
    const ph = (t * 0.55 + i * 0.5) % 1;
    drawMusicNote(ctx, 28 + Math.sin(t * 2 + i * 2) * 8, 66 - ph * 34, i === 0 ? '#f472b6' : '#38bdf8', i === 1);
  }
}

// ============================================================================
// 6. MUNDO DE BLOCOS NA FOGUEIRA NOTURNA
// ============================================================================
function renderBlockyCampfire(ctx: CanvasRenderingContext2D, t: number) {
  gradSkyDither(ctx, ['#090d16', '#0f172a', '#1e293b', '#312e81'], 0, 128);
  drawStars(ctx, t, 100, 48);

  // Lua quadrada pixelada!
  px(ctx, 250, 22, 24, 24, '#fef9c3');
  px(ctx, 254, 26, 16, 16, '#fef08a');
  px(ctx, 258, 30, 6, 4, '#eab308');

  // Nuvens quadradas passando devagar
  const c1 = ((t * 4) % 360) - 40;
  px(ctx, c1, 36, 44, 8, 'rgba(226,232,240,0.22)');
  px(ctx, ((t * 2.5 + 160) % 360) - 40, 56, 36, 6, 'rgba(226,232,240,0.16)');

  // Árvores cúbicas ao fundo
  const drawBlockTree = (tx: number, ty: number, h = 28) => {
    px(ctx, tx - 4, ty - h, 8, h, '#5c3317');
    px(ctx, tx - 16, ty - h - 18, 32, 20, '#166534');
    px(ctx, tx - 12, ty - h - 26, 24, 10, '#15803d');
    px(ctx, tx - 8, ty - h - 22, 8, 8, '#22c55e');
  };
  drawBlockTree(48, 128, 30);
  drawBlockTree(274, 128, 26);

  // Chão em blocos de grama e terra
  px(ctx, 0, 128, CANVAS_W, 72, '#5c3317');
  px(ctx, 0, 128, CANVAS_W, 12, '#16a34a');
  for (let x = 0; x < CANVAS_W; x += 16) {
    px(ctx, x, 138, 16, 2, '#15803d');
    px(ctx, x + (x % 32 === 0 ? 4 : 8), 140, 6, 4, '#16a34a');
    px(ctx, x, 128, 1, 72, 'rgba(0,0,0,0.08)');
  }

  // Halo quente da fogueira
  const flick = Math.sin(t * 11) * 4 + Math.cos(t * 7) * 2;
  ctx.save();
  ctx.globalAlpha = 0.16;
  circlePx(ctx, 166, 136, 48 + flick, '#f97316');
  ctx.globalAlpha = 0.12;
  circlePx(ctx, 166, 136, 30 + flick * 0.6, '#fde047');
  ctx.restore();

  // Tora de madeira (banco)
  px(ctx, 84, 134, 46, 16, '#78350f');
  px(ctx, 84, 134, 46, 4, '#92400e');
  px(ctx, 84, 138, 8, 10, '#d6a47d');

  // Personagem quadrado de camisa ciano sentado assando marshmallow
  px(ctx, 98, 92, 18, 18, '#d6a47d'); // cabeça quadrada
  px(ctx, 98, 92, 18, 5, '#451a03'); // cabelo
  px(ctx, 108, 99, 3, 2, '#ffffff');
  px(ctx, 111, 99, 2, 2, '#1d4ed8');
  px(ctx, 107, 104, 5, 2, '#78350f'); // sorriso
  px(ctx, 99, 110, 16, 22, '#06b6d4'); // camisa ciano
  px(ctx, 99, 128, 18, 10, '#1d4ed8'); // calça dobrada
  px(ctx, 116, 130, 8, 7, '#475569'); // bota
  // Braço e graveto com marshmallow!
  px(ctx, 108, 114, 18, 6, '#06b6d4');
  px(ctx, 124, 115, 5, 5, '#d6a47d');
  for (let i = 0; i < 34; i++) {
    dot(ctx, 128 + i, 118 + i * 0.3, '#78350f');
  }
  px(ctx, 159, 125, 7, 7, '#ffffff'); // marshmallow
  px(ctx, 159, 130, 7, 2, '#d97706'); // tostadinho

  // Fogueira de blocos com fogo animado
  px(ctx, 150, 144, 32, 7, '#451a03');
  px(ctx, 154, 140, 24, 6, '#78350f');
  px(ctx, 156, 128 - Math.abs(Math.sin(t * 9)) * 6, 20, 14 + Math.abs(Math.sin(t * 9)) * 6, '#ea580c');
  px(ctx, 160, 130 - Math.abs(Math.cos(t * 11)) * 4, 12, 12, '#facc15');
  px(ctx, 163, 134, 6, 6, '#fef9c3');

  // Faisquinhas subindo da fogueira
  for (let i = 0; i < 9; i++) {
    const ph = (t * 0.8 + i * 0.14) % 1;
    const ex = 166 + Math.sin(t * 3 + i * 2) * (6 + ph * 8);
    const ey = 128 - ph * 64;
    px(ctx, ex, ey, 2, 2, ph < 0.5 ? '#fde047' : '#f97316');
  }

  // Raposinha laranja quadrada dormindo encolhida ao lado da fogueira
  px(ctx, 208, 136, 26, 12, '#ea580c');
  px(ctx, 208, 136, 26, 3, '#fb923c');
  px(ctx, 204, 130, 12, 10, '#ea580c');
  px(ctx, 204, 126, 4, 4, '#ea580c'); // orelha
  px(ctx, 212, 126, 4, 4, '#ea580c'); // orelha
  px(ctx, 206, 135, 3, 1, '#0f172a'); // olho fechadinho
  px(ctx, 224, 142, 12, 6, '#ffffff'); // ponta branca do rabo
  // Zzz flutuando!
  const zOff = (t * 0.6) % 1;
  ctx.fillStyle = `rgba(226,232,240,${1 - zOff})`;
  ctx.fillRect(212 + zOff * 10, 122 - zOff * 16, 4, 1);
  ctx.fillRect(214 + zOff * 10, 123 - zOff * 16, 2, 1);
  ctx.fillRect(212 + zOff * 10, 124 - zOff * 16, 4, 1);
}

// ============================================================================
// 7. BOLINHA ROSA NO PIQUENIQUE
// ============================================================================
function renderPinkPicnic(ctx: CanvasRenderingContext2D, t: number) {
  gradSkyDither(ctx, ['#60a5fa', '#93c5fd', '#bfdbfe', '#fef3c7'], 0, 118);

  // Nuvens fofinhas
  drawCloud(ctx, ((t * 4.5) % 360) - 25, 32, 1.0);
  drawCloud(ctx, ((t * 3 + 170) % 360) - 25, 58, 0.72);

  // Estrelinha dourada flutuando feliz lá em cima
  const sx = 240 + Math.sin(t * 1.4) * 14;
  const sy = 42 + Math.cos(t * 2) * 5;
  circlePx(ctx, sx, sy, 8, '#fde047');
  drawSparkle(ctx, sx, sy - 10, 3, '#fef9c3');

  // Colinas verdes suaves
  ellipsePx(ctx, 84, 126, 98, 36, '#4ade80');
  ellipsePx(ctx, 250, 132, 92, 34, '#22c55e');
  px(ctx, 0, 124, CANVAS_W, 76, '#4ade80');
  px(ctx, 0, 146, CANVAS_W, 54, '#22c55e');

  // Árvore frondosa na esquerda
  px(ctx, 24, 62, 24, 92, '#78350f');
  px(ctx, 30, 62, 7, 92, '#92400e');
  circlePx(ctx, 36, 42, 34, '#15803d');
  circlePx(ctx, 18, 52, 24, '#16a34a');
  circlePx(ctx, 58, 54, 24, '#16a34a');
  circlePx(ctx, 34, 34, 22, '#4ade80');

  // Florzinhas no campo
  for (let i = 0; i < 14; i++) {
    const fx = 90 + (i * 21) % 210;
    const fy = 136 + ((i * 19) % 52);
    const sway = Math.sin(t * 2.2 + i) * 1;
    px(ctx, fx + sway, fy, 3, 3, i % 2 === 0 ? '#fef08a' : '#f472b6');
    dot(ctx, fx + 1 + sway, fy + 1, '#ffffff');
  }

  // Toalha xadrez vermelha e branca de piquenique
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 10; c++) {
      const check = (r + c) % 2 === 0;
      px(ctx, 94 + c * 14, 148 + r * 8, 14, 8, check ? '#ef4444' : '#ffffff');
    }
  }

  // Cestinha de vime + suquinho + fatia de bolo de morango
  px(ctx, 194, 134, 28, 18, '#b45309');
  px(ctx, 194, 132, 28, 4, '#d97706');
  px(ctx, 200, 124, 16, 8, '#78350f');
  px(ctx, 202, 126, 12, 6, '#ef4444');
  // Bolo de morango
  px(ctx, 152, 144, 18, 12, '#fef3c7');
  px(ctx, 152, 144, 18, 4, '#f472b6');
  circlePx(ctx, 161, 141, 3, '#dc2626');
  dot(ctx, 161, 138, '#22c55e');

  // Bolinha rosa saltitando feliz no piquenique!
  const hop = Math.abs(Math.sin(t * 3.1)) * 6;
  const by = 140 - hop;
  ellipsePx(ctx, 130, 158, 15 - hop * 0.4, 4, 'rgba(0,0,0,0.18)');
  // Pezinhos vermelhos
  ellipsePx(ctx, 120, by + 13, 7, 4, '#dc2626');
  ellipsePx(ctx, 140, by + 13, 7, 4, '#dc2626');
  // Corpinho redondo rosa
  circlePx(ctx, 130, by, 14.5, '#f472b6');
  circlePx(ctx, 126, by - 4, 9, '#f9a8d4');
  // Bracinhos abertos alegres
  ellipsePx(ctx, 113, by - 2 - hop * 0.4, 5, 4, '#f472b6');
  ellipsePx(ctx, 147, by - 2 - hop * 0.4, 5, 4, '#f472b6');
  // Olhos brilhantes e bochechas
  px(ctx, 125, by - 6, 3, 7, '#0f172a');
  px(ctx, 133, by - 6, 3, 7, '#0f172a');
  dot(ctx, 126, by - 5, '#ffffff');
  dot(ctx, 134, by - 5, '#ffffff');
  ellipsePx(ctx, 121, by + 1, 3, 1.8, '#ec4899');
  ellipsePx(ctx, 139, by + 1, 3, 1.8, '#ec4899');
  circlePx(ctx, 130, by + 3, 2.5, '#be185d');

  // Pétalas rosadas voando na brisa
  for (let i = 0; i < 10; i++) {
    const px0 = ((t * 22 + i * 38) % (CANVAS_W + 20)) - 10;
    const py0 = 26 + ((i * 29 + Math.sin(t * 2 + i) * 18) % 130);
    px(ctx, px0, py0, 3, 2, i % 2 === 0 ? '#fbcfe8' : '#ffffff');
  }
}

// ============================================================================
// 8. OS IRMÃOS JOGANDO VIDEOGAME NO SOFÁ
// ============================================================================
function renderBrothersSofa(ctx: CanvasRenderingContext2D, t: number) {
  // Parede aconchegante noturna
  px(ctx, 0, 0, CANVAS_W, 136, '#273043');
  for (let x = 0; x < CANVAS_W; x += 20) {
    px(ctx, x, 0, 1, 136, 'rgba(0,0,0,0.08)');
  }
  px(ctx, 0, 136, CANVAS_W, 64, '#5c3317');
  for (let y = 136; y < CANVAS_H; y += 10) px(ctx, 0, y, CANVAS_W, 1, '#3f220f');

  // Janela noturna com lua e nuvens
  px(ctx, 198, 22, 86, 68, '#0f172a');
  drawStars(ctx, t, 82, 22);
  circlePx(ctx, 260, 42, 9, '#fef9c3');
  circlePx(ctx, 264, 39, 7, '#0f172a');
  px(ctx, 196, 20, 90, 4, '#64748b');
  px(ctx, 196, 86, 90, 5, '#64748b');
  px(ctx, 196, 20, 4, 70, '#64748b');
  px(ctx, 282, 20, 4, 70, '#64748b');
  px(ctx, 239, 22, 3, 66, '#64748b');

  // Quadro retrô de cogumelo na parede
  px(ctx, 64, 34, 48, 38, '#78350f');
  px(ctx, 68, 38, 40, 30, '#38bdf8');
  px(ctx, 68, 58, 40, 10, '#22c55e');
  ellipsePx(ctx, 88, 50, 8, 5, '#dc2626');
  px(ctx, 84, 52, 8, 6, '#fef3c7');
  circlePx(ctx, 84, 49, 2, '#ffffff');
  circlePx(ctx, 92, 49, 2, '#ffffff');

  // Abajur quente à esquerda
  px(ctx, 26, 76, 3, 68, '#94a3b8');
  px(ctx, 18, 142, 18, 4, '#475569');
  px(ctx, 16, 56, 22, 20, '#f59e0b');
  px(ctx, 20, 60, 14, 12, '#fef08a');
  ctx.save();
  ctx.globalAlpha = 0.08;
  circlePx(ctx, 27, 88, 52, '#fde047');
  ctx.restore();

  // Sofá grandão azul-cinza
  px(ctx, 48, 104, 118, 48, '#475569');
  px(ctx, 48, 98, 118, 10, '#64748b');
  px(ctx, 42, 116, 12, 38, '#334155');
  px(ctx, 160, 116, 12, 38, '#334155');
  px(ctx, 48, 146, 118, 10, '#1e293b');

  // Os dois irmãos animados jogando no sofá
  drawPlumber(ctx, 84, 134, t, { variant: 'red', pose: 'sofa', facing: 1 });
  drawPlumber(ctx, 128, 134, t, { variant: 'green', pose: 'sofa', facing: 1 });

  // Mesinha de centro com tigela de pipoca e refrigerantes
  px(ctx, 174, 152, 54, 6, '#78350f');
  px(ctx, 180, 158, 4, 18, '#451a03');
  px(ctx, 218, 158, 4, 18, '#451a03');
  // Tigela de pipoca
  px(ctx, 188, 144, 16, 8, '#ef4444');
  px(ctx, 188, 144, 16, 3, '#f8fafc');
  ellipsePx(ctx, 196, 143, 8, 4, '#fef08a');
  // Pipoquinha pulando de leve ocasionalmente
  const popPhase = (t * 0.9) % 1;
  if (popPhase < 0.25) {
    circlePx(ctx, 194, 140 - Math.sin((popPhase / 0.25) * Math.PI) * 10, 2, '#fef9c3');
  }
  // Latinhas
  px(ctx, 210, 143, 5, 9, '#38bdf8');
  px(ctx, 217, 143, 5, 9, '#22c55e');

  // Rack e TV CRT retrô ligada (luz colorida piscando na sala!)
  px(ctx, 250, 128, 56, 36, '#451a03');
  px(ctx, 254, 102, 48, 30, '#1e293b');
  const screenColors = ['#38bdf8', '#22c55e', '#facc15', '#f472b6'];
  const sc = screenColors[Math.floor(t * 2.5) % screenColors.length];
  px(ctx, 258, 106, 40, 22, '#0f172a');
  px(ctx, 258, 120, 40, 8, '#16a34a');
  px(ctx, 266 + Math.sin(t * 4) * 6, 114, 6, 6, sc);
  px(ctx, 282 - Math.cos(t * 3.5) * 5, 112, 5, 5, '#ef4444');
  // Luz da TV refletindo na sala
  ctx.save();
  ctx.globalAlpha = 0.08;
  circlePx(ctx, 232, 118, 48, sc);
  ctx.restore();
}

export function renderPixelScene(
  ctx: CanvasRenderingContext2D,
  sceneId: PixelSceneId,
  t: number
): void {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  switch (sceneId) {
    case 'mario_cafe':
      renderMarioCafe(ctx, t);
      break;
    case 'donkey_kong_rede':
      renderDonkeyKongHammock(ctx, t);
      break;
    case 'sonic_praia':
      renderSonicBeach(ctx, t);
      break;
    case 'link_pesca':
      renderLinkFishing(ctx, t);
      break;
    case 'pacman_lanchonete':
      renderPacmanDiner(ctx, t);
      break;
    case 'bloco_fogueira':
      renderBlockyCampfire(ctx, t);
      break;
    case 'bolinha_piquenique':
      renderPinkPicnic(ctx, t);
      break;
    case 'irmaos_sofa':
      renderBrothersSofa(ctx, t);
      break;
    default:
      renderExtraPixelScene(ctx, sceneId, t);
      break;
  }
  ctx.restore();
}
