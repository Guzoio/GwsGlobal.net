export const CANVAS_W = 320;
export const CANVAS_H = 200;

export type PixelSceneId =
  | 'futebol'
  | 'praia'
  | 'gelo_pinguins'
  | 'floresta_acampamento'
  | 'espaco_lua'
  | 'fundo_mar'
  | 'parque_skate'
  | 'escritorio_criativo';

export const PIXEL_SCENE_IDS: PixelSceneId[] = [
  'futebol',
  'praia',
  'gelo_pinguins',
  'floresta_acampamento',
  'espaco_lua',
  'fundo_mar',
  'parque_skate',
  'escritorio_criativo',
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
      if ((dx * dx) / (a * a) + (dy * dy) / (b * b) <= 1.05) {
        ctx.fillRect(rx + dx, ry + dy, 1, 1);
      }
    }
  }
}

/**
 * Céu pixelado com dithering suave entre faixas para evitar aparência quadriculada.
 */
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

function drawCloudRich(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  light = '#ffffff',
  mid = '#e2e8f0',
  shadow = '#cbd5e1'
) {
  const cx = Math.round(x);
  const cy = Math.round(y);
  const s = scale;
  ellipsePx(ctx, cx + 10 * s, cy + 5 * s, 11 * s, 4 * s, shadow);
  ellipsePx(ctx, cx + 19 * s, cy + 5 * s, 9 * s, 3.5 * s, shadow);
  ellipsePx(ctx, cx + 10 * s, cy + 3 * s, 10 * s, 4 * s, mid);
  ellipsePx(ctx, cx + 18 * s, cy + 3 * s, 8 * s, 3.5 * s, mid);
  ellipsePx(ctx, cx + 9 * s, cy + 1.5 * s, 7 * s, 4.5 * s, light);
  ellipsePx(ctx, cx + 16 * s, cy + 2 * s, 6 * s, 4 * s, light);
  ellipsePx(ctx, cx + 23 * s, cy + 3.5 * s, 4.5 * s, 2.5 * s, light);
}

interface CharacterStyle {
  skin: string;
  skinShade: string;
  hair: string;
  hairLight?: string;
  shirt: string;
  shirtShade: string;
  shirtAccent?: string;
  shorts: string;
  shortsShade?: string;
  shoes: string;
  hat?: string;
  hatShade?: string;
  sunglasses?: boolean;
  gloves?: string;
}

/**
 * Bonequinho pixel art detalhado (~29px de altura em 320x200)
 * com silhueta arredondada, contorno sutil, cabelo estilizado, olhos expressivos,
 * gola/detalhe na camisa, meias, tênis e articulação fluida 60fps.
 */
function drawDetailedPerson(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number, // pés no chão
  t: number,
  opts: {
    style: CharacterStyle;
    facing?: 1 | -1;
    pose?: 'run' | 'walk' | 'idle' | 'kick' | 'cheer' | 'dive' | 'sit';
    phase?: number;
    shadowColor?: string;
  }
) {
  const {
    style,
    facing = 1,
    pose = 'idle',
    phase = 0,
    shadowColor = 'rgba(0,0,0,0.28)',
  } = opts;

  const rx = Math.round(x);
  const ry = Math.round(y);
  const dir = facing;
  const cycle = t * 9.5 + phase;

  // Sombra suave elíptica no chão
  if (pose !== 'dive') {
    ellipsePx(ctx, rx, ry, 6.5, 2, shadowColor);
  }

  // ---- POSE: MERGULHO DE GOLEIRO ----
  if (pose === 'dive') {
    const bob = Math.round(Math.sin(cycle * 0.5) * 1);
    const dy = ry - 9 + bob;
    // Pernas para trás
    px(ctx, rx + (dir > 0 ? -15 : 8), dy + 2, 7, 3, style.shorts);
    px(ctx, rx + (dir > 0 ? -18 : 15), dy + 2, 3, 3, style.skinShade);
    px(ctx, rx + (dir > 0 ? -20 : 17), dy + 1, 3, 4, style.shoes);
    // Tronco horizontal com sombreamento
    px(ctx, rx - 8, dy, 16, 6, style.shirt);
    px(ctx, rx - 8, dy + 4, 16, 2, style.shirtShade);
    if (style.shirtAccent) px(ctx, rx - 4, dy + 1, 8, 2, style.shirtAccent);
    // Cabeça arredondada
    const hx = rx + (dir > 0 ? 8 : -15);
    px(ctx, hx, dy - 2, 7, 7, style.skin);
    px(ctx, hx, dy - 3, 7, 2, style.hair);
    px(ctx, hx + (dir > 0 ? -1 : 6), dy - 2, 2, 4, style.hair);
    dot(ctx, hx + (dir > 0 ? 5 : 1), dy + 1, '#0f172a');
    // Braços estendidos com luvas
    const ax = rx + (dir > 0 ? 14 : -22);
    px(ctx, ax, dy - 1, 8, 3, style.skin);
    px(ctx, ax + (dir > 0 ? 6 : -2), dy - 2, 4, 4, style.gloves || '#f8fafc');
    return;
  }

  // ---- POSE: SENTADO ----
  if (pose === 'sit') {
    const breathe = Math.sin(t * 2.5 + phase) > 0.6 ? 1 : 0;
    const by = ry - 20 + breathe;
    // Pernas dobradas
    px(ctx, rx - 3, ry - 6, 8, 4, style.shorts);
    px(ctx, rx + (dir > 0 ? 4 : -8), ry - 4, 5, 3, style.skin);
    px(ctx, rx + (dir > 0 ? 7 : -10), ry - 3, 4, 3, style.shoes);
    // Tronco
    px(ctx, rx - 4, by + 6, 8, 9, style.shirt);
    px(ctx, rx - 4, by + 13, 8, 2, style.shirtShade);
    // Braço
    px(ctx, rx + (dir > 0 ? 2 : -5), by + 8, 5, 3, style.skin);
    // Cabeça detalhada (8x8)
    px(ctx, rx - 4, by - 2, 8, 7, style.skin);
    px(ctx, rx - 3, by + 4, 6, 1, style.skinShade);
    px(ctx, rx - 4, by - 4, 8, 3, style.hair);
    px(ctx, rx + (dir > 0 ? -4 : 3), by - 2, 2, 4, style.hair);
    if (style.hat) {
      px(ctx, rx - 5, by - 5, 10, 3, style.hat);
      px(ctx, rx + (dir > 0 ? 0 : -6), by - 3, 6, 1, style.hatShade || style.hat);
    }
    if (style.sunglasses) {
      px(ctx, rx + (dir > 0 ? 0 : -3), by, 4, 2, '#0f172a');
      dot(ctx, rx + (dir > 0 ? 1 : -2), by, '#93c5fd');
    } else {
      px(ctx, rx + (dir > 0 ? 2 : -3), by, 1, 2, '#0f172a');
    }
    return;
  }

  // ---- POSES DE PÉ / CORRIDA / ANDAR / CHUTE / COMEMORAÇÃO ----
  const speedMult = pose === 'run' ? 1 : pose === 'walk' ? 0.58 : 0.25;
  const stride = Math.sin(cycle * speedMult);
  const bob =
    pose === 'run'
      ? Math.round(-Math.abs(Math.sin(cycle * speedMult)) * 3)
      : pose === 'cheer'
        ? Math.round(-Math.abs(Math.sin(t * 7.5 + phase)) * 6)
        : pose === 'walk'
          ? Math.round(-Math.abs(Math.sin(cycle * speedMult)) * 1.5)
          : Math.sin(t * 2.8 + phase) > 0.72
            ? -1
            : 0;

  const by = ry - 27 + bob;

  // Braço de trás
  if (pose === 'cheer') {
    // Dois braços erguidos comemorando
    px(ctx, rx - 7, by + 3, 3, 7, style.skinShade);
    px(ctx, rx - 7, by + 9, 3, 3, style.shirtShade);
    px(ctx, rx + 4, by + 3, 3, 7, style.skin);
    px(ctx, rx + 4, by + 9, 3, 3, style.shirt);
    if (style.gloves) {
      px(ctx, rx - 7, by + 1, 3, 3, style.gloves);
      px(ctx, rx + 4, by + 1, 3, 3, style.gloves);
    }
  } else {
    const backArmSwing = Math.round(-stride * 4);
    px(ctx, rx + (dir > 0 ? -5 : 2), by + 11 + Math.max(-2, backArmSwing), 3, 6, style.skinShade);
    px(ctx, rx + (dir > 0 ? -5 : 2), by + 10, 3, 4, style.shirtShade);
  }

  // Pernas articuladas (coxa, joelho/canela, tênis bicolor)
  if (pose === 'kick') {
    // Perna de apoio firme
    px(ctx, rx - 2, by + 19, 3, 4, style.shortsShade || style.shorts);
    px(ctx, rx - 2, by + 23, 3, 3, style.skinShade);
    px(ctx, rx - 3, by + 25, 5, 2, style.shoes);
    // Perna chutando esticada
    const kx = dir > 0 ? rx + 2 : rx - 9;
    px(ctx, kx, by + 18, 6, 3, style.shorts);
    px(ctx, kx + (dir > 0 ? 5 : -3), by + 17, 4, 3, style.skin);
    px(ctx, kx + (dir > 0 ? 8 : -5), by + 16, 4, 3, style.shoes);
  } else if (pose === 'run' || pose === 'walk') {
    const legA = Math.round(stride * 4.5);
    const legB = Math.round(-stride * 4.5);
    // Perna traseira
    px(ctx, rx - 1 + legB, by + 19, 3, 4, style.shortsShade || style.shorts);
    px(ctx, rx - 1 + legB, by + 23, 2, 3, style.skinShade);
    px(ctx, rx - 1 + legB + (dir > 0 ? 0 : -1), by + 25, 4, 2, style.shoes);
    // Perna dianteira
    px(ctx, rx - 1 + legA, by + 19, 3, 4, style.shorts);
    px(ctx, rx - 1 + legA, by + 23, 2, 3, style.skin);
    px(ctx, rx - 1 + legA + (dir > 0 ? 0 : -1), by + 25, 4, 2, style.shoes);
  } else {
    px(ctx, rx - 3, by + 19, 3, 4, style.shorts);
    px(ctx, rx + 1, by + 19, 3, 4, style.shorts);
    px(ctx, rx - 3, by + 23, 2, 3, style.skin);
    px(ctx, rx + 1, by + 23, 2, 3, style.skin);
    px(ctx, rx - 3, by + 25, 3, 2, style.shoes);
    px(ctx, rx + 1, by + 25, 4, 2, style.shoes);
  }

  // Quadril / Short arredondado
  px(ctx, rx - 4, by + 17, 9, 3, style.shorts);
  px(ctx, rx - 4, by + 19, 9, 1, style.shortsShade || style.shorts);

  // Tronco / Camisa detalhada
  px(ctx, rx - 5, by + 9, 10, 8, style.shirt);
  px(ctx, rx - 5, by + 15, 10, 2, style.shirtShade);
  px(ctx, rx + (dir > 0 ? -5 : 3), by + 9, 2, 8, style.shirtShade);
  if (style.shirtAccent) {
    px(ctx, rx - 2, by + 11, 4, 4, style.shirtAccent);
  }
  // Golinha
  px(ctx, rx - 2, by + 9, 4, 1, style.skinShade);

  // Pescoço
  px(ctx, rx - 1, by + 7, 3, 2, style.skinShade);

  // Cabeça (silhueta arredondada 9x8)
  px(ctx, rx - 4, by, 9, 7, style.skin);
  px(ctx, rx - 3, by + 6, 7, 2, style.skinShade);
  px(ctx, rx + (dir > 0 ? 4 : -5), by + 2, 1, 3, style.skin); // narizinho/queixo

  // Cabelo com volume + brilho
  px(ctx, rx - 4, by - 2, 9, 3, style.hair);
  px(ctx, rx - 3, by - 3, 7, 2, style.hair);
  px(ctx, rx + (dir > 0 ? -5 : 4), by - 1, 2, 5, style.hair);
  if (style.hairLight) {
    px(ctx, rx - 2, by - 2, 4, 1, style.hairLight);
  }

  // Boné ou chapéu
  if (style.hat) {
    px(ctx, rx - 5, by - 3, 10, 3, style.hat);
    px(ctx, rx + (dir > 0 ? 0 : -7), by - 1, 7, 1, style.hatShade || style.hat);
  }

  // Olho expressivo ou óculos escuros
  if (style.sunglasses) {
    px(ctx, rx + (dir > 0 ? 0 : -4), by + 2, 5, 2, '#0f172a');
    dot(ctx, rx + (dir > 0 ? 1 : -3), by + 2, '#bae6fd');
  } else {
    px(ctx, rx + (dir > 0 ? 2 : -2), by + 2, 1, 2, '#0f172a');
    dot(ctx, rx + (dir > 0 ? 2 : -2), by + 2, '#334155');
    // Bochecha rosada suave
    dot(ctx, rx + (dir > 0 ? 0 : -1), by + 4, style.skinShade);
  }

  // Braço da frente articulado
  if (pose !== 'cheer') {
    const frontArmSwing = pose === 'kick' ? -3 : Math.round(stride * 4);
    const armX = rx + (dir > 0 ? 3 : -6);
    px(ctx, armX, by + 10, 3, 4, style.shirt);
    px(ctx, armX + (dir > 0 ? 0 : 0), by + 13 + Math.max(-3, frontArmSwing), 3, 5, style.skin);
    if (style.gloves) {
      px(ctx, armX, by + 17 + Math.max(-3, frontArmSwing), 3, 3, style.gloves);
    }
  }
}

// ============================================================================
// CENA 1: FUTEBOL NO ESTÁDIO (320x200 ALTA DEFINIÇÃO)
// ============================================================================
function drawSceneFutebol(ctx: CanvasRenderingContext2D, t: number) {
  gradSkyDither(ctx, ['#1e3a8a', '#1d4ed8', '#2563eb', '#3b82f6', '#60a5fa', '#93c5fd'], 0, 82);

  // Sol brilhante com halo
  circlePx(ctx, 42, 24, 12, 'rgba(254, 240, 138, 0.3)');
  circlePx(ctx, 42, 24, 8, '#fef08a');
  circlePx(ctx, 42, 24, 5, '#fde047');

  // Nuvens ricas deslizando
  drawCloudRich(ctx, ((t * 6) % (CANVAS_W + 70)) - 50, 16, 1.1);
  drawCloudRich(ctx, ((t * 4 + 140) % (CANVAS_W + 70)) - 50, 28, 0.9);

  // Refletores do estádio ao fundo
  for (const lx of [58, 262]) {
    px(ctx, lx, 34, 2, 32, '#475569');
    px(ctx, lx - 6, 30, 14, 5, '#cbd5e1');
    px(ctx, lx - 5, 31, 12, 3, '#fef9c3');
  }

  // Arquibancada em degraus com torcida animada
  px(ctx, 0, 58, CANVAS_W, 24, '#0f172a');
  px(ctx, 0, 62, CANVAS_W, 3, '#1e293b');
  px(ctx, 0, 68, CANVAS_W, 3, '#334155');
  px(ctx, 0, 74, CANVAS_W, 3, '#475569');

  const crowdColors = ['#facc15', '#22c55e', '#3b82f6', '#ef4444', '#f8fafc', '#fb923c'];
  for (let cx = 6; cx < CANVAS_W - 6; cx += 6) {
    const row = cx % 12 === 0 ? 0 : 1;
    const jump = Math.sin(t * 7 + cx * 0.4) > 0.4 ? -2 : 0;
    const col = crowdColors[(cx / 6) % crowdColors.length];
    px(ctx, cx, 61 + row * 6 + jump, 4, 4, col);
    px(ctx, cx + 1, 58 + row * 6 + jump, 2, 3, '#fed7aa');
  }

  // Placas de publicidade na beira do campo
  px(ctx, 0, 78, CANVAS_W, 6, '#1e293b');
  for (let bx = 4; bx < CANVAS_W; bx += 28) {
    px(ctx, bx, 79, 24, 4, (bx / 28) % 2 === 0 ? '#0ea5e9' : '#10b981');
  }

  // Gramado com faixas alternadas e textura sutil de grama
  const stripeW = 20;
  for (let sx = 0; sx < CANVAS_W; sx += stripeW) {
    const light = (sx / stripeW) % 2 === 0;
    px(ctx, sx, 84, stripeW, CANVAS_H - 84, light ? '#16a34a' : '#15803d');
  }
  for (let gx = 10; gx < CANVAS_W; gx += 19) {
    const gy = 95 + ((gx * 7) % 92);
    px(ctx, gx, gy, 2, 1, '#22c55e');
  }

  // Linhas brancas do campo
  px(ctx, 12, 92, CANVAS_W - 24, 1, '#ecfdf5');
  px(ctx, 12, CANVAS_H - 10, CANVAS_W - 24, 1, '#ecfdf5');
  px(ctx, 12, 92, 1, CANVAS_H - 101, '#ecfdf5');
  px(ctx, CANVAS_W - 13, 92, 1, CANVAS_H - 101, '#ecfdf5');
  px(ctx, CANVAS_W / 2, 92, 1, CANVAS_H - 101, '#ecfdf5');
  ellipsePx(ctx, CANVAS_W / 2, 141, 24, 15, 'transparent');
  for (let a = 0; a < 44; a++) {
    const ang = (a / 44) * Math.PI * 2;
    dot(ctx, CANVAS_W / 2 + Math.cos(ang) * 24, 141 + Math.sin(ang) * 14, '#ecfdf5');
  }

  // Áreas
  px(ctx, 12, 114, 38, 1, '#ecfdf5');
  px(ctx, 12, 168, 38, 1, '#ecfdf5');
  px(ctx, 50, 114, 1, 55, '#ecfdf5');

  px(ctx, CANVAS_W - 50, 114, 38, 1, '#ecfdf5');
  px(ctx, CANVAS_W - 50, 168, 38, 1, '#ecfdf5');
  px(ctx, CANVAS_W - 50, 114, 1, 55, '#ecfdf5');

  // Traves detalhadas com rede fina 2px
  for (const side of ['left', 'right'] as const) {
    const gx = side === 'left' ? 4 : CANVAS_W - 13;
    const postX = side === 'left' ? 11 : CANVAS_W - 14;
    px(ctx, gx, 118, 8, 44, 'rgba(255,255,255,0.16)');
    for (let ny = 120; ny < 162; ny += 3) {
      px(ctx, gx, ny, 8, 1, 'rgba(255,255,255,0.45)');
    }
    for (let nx = gx; nx < gx + 8; nx += 3) {
      px(ctx, nx, 118, 1, 44, 'rgba(255,255,255,0.35)');
    }
    px(ctx, postX, 117, 3, 46, '#ffffff');
    px(ctx, gx, 117, 9, 2, '#f8fafc');
  }

  // Coreografia contínua da jogada (8s)
  const loop = t % 8;
  let ballX = 160;
  let ballY = 142;
  let ballZ = 0;

  if (loop < 2.2) {
    const p = loop / 2.2;
    ballX = 96 + p * 74;
    ballY = 140 + Math.sin(p * Math.PI * 3) * 6;
    ballZ = Math.abs(Math.sin(p * Math.PI * 6)) * 5;
  } else if (loop < 4.2) {
    const p = (loop - 2.2) / 2.0;
    ballX = 170 + p * 56;
    ballY = 140 - Math.sin(p * Math.PI) * 20;
    ballZ = Math.sin(p * Math.PI) * 18;
  } else if (loop < 5.5) {
    const p = (loop - 4.2) / 1.3;
    ballX = 226 + p * 76;
    ballY = 140 - p * 6;
    ballZ = Math.sin(p * Math.PI) * 13;
  } else if (loop < 6.8) {
    const p = (loop - 5.5) / 1.3;
    ballX = 305 - p * 3;
    ballY = 136 + Math.sin(p * 14) * 2;
    ballZ = (1 - p) * 4;
  } else {
    const p = (loop - 6.8) / 1.2;
    ballX = 302 - p * 206;
    ballY = 136 + p * 4;
    ballZ = Math.sin(p * Math.PI) * 16;
  }

  const isGoal = loop >= 5.3 && loop < 6.9;

  const amarelinha = (hair: string): CharacterStyle => ({
    skin: '#f3c19d',
    skinShade: '#d99b72',
    hair,
    shirt: '#facc15',
    shirtShade: '#ca8a04',
    shirtAccent: '#16a34a',
    shorts: '#1d4ed8',
    shortsShade: '#1e3a8a',
    shoes: '#ffffff',
  });
  const celeste = (hair: string): CharacterStyle => ({
    skin: '#e0a984',
    skinShade: '#b87d56',
    hair,
    shirt: '#2563eb',
    shirtShade: '#1d4ed8',
    shirtAccent: '#ffffff',
    shorts: '#ffffff',
    shortsShade: '#cbd5e1',
    shoes: '#0f172a',
  });
  const goleiro1: CharacterStyle = {
    skin: '#f3c19d',
    skinShade: '#d99b72',
    hair: '#292524',
    shirt: '#ef4444',
    shirtShade: '#b91c1c',
    shorts: '#0f172a',
    shoes: '#facc15',
    gloves: '#ffffff',
  };

  // Goleiro esquerdo
  drawDetailedPerson(ctx, 21, 142 + Math.sin(t * 2.5) * 7, t, {
    style: goleiro1,
    facing: 1,
    pose: 'idle',
    phase: 0.7,
  });

  // Jogadores de linha
  const a1X = loop < 2.2 ? 84 + (loop / 2.2) * 76 : 162 + Math.sin(t * 1.6) * 14;
  drawDetailedPerson(ctx, a1X, 142, t, {
    style: amarelinha('#1c1917'),
    facing: 1,
    pose: isGoal ? 'cheer' : loop < 2.2 ? 'run' : 'walk',
    phase: 0.4,
  });

  const a2X = loop >= 2.5 && loop < 4.5 ? 202 + ((loop - 2.5) / 2) * 20 : 222;
  drawDetailedPerson(ctx, a2X, 148, t, {
    style: amarelinha('#78350f'),
    facing: 1,
    pose:
      loop >= 4.0 && loop < 4.45
        ? 'kick'
        : isGoal
          ? 'cheer'
          : loop >= 2.5 && loop < 4.0
            ? 'run'
            : 'idle',
    phase: 2.1,
  });

  drawDetailedPerson(ctx, 134 + Math.sin(t * 1.8) * 18, 174, t, {
    style: amarelinha('#451a03'),
    facing: 1,
    pose: isGoal ? 'cheer' : 'walk',
    phase: 1.3,
  });

  const z1X = 198 + Math.sin(t * 2.3) * 22;
  const z1Y = 166 + Math.cos(t * 2.1) * 8;
  drawDetailedPerson(ctx, z1X, z1Y, t, {
    style: celeste('#0f172a'),
    facing: Math.cos(t * 2.3) >= 0 ? 1 : -1,
    pose: 'run',
    phase: 1.5,
  });

  const m1X = 132 + Math.cos(t * 1.9) * 34;
  const m1Y = 118 + Math.sin(t * 2.4) * 7;
  drawDetailedPerson(ctx, m1X, m1Y, t, {
    style: celeste('#a16207'),
    facing: -Math.sin(t * 1.9) >= 0 ? 1 : -1,
    pose: 'run',
    phase: 3.1,
  });

  // Goleiro direito mergulhando na defesa!
  const g2Diving = loop >= 4.4 && loop < 5.6;
  drawDetailedPerson(ctx, g2Diving ? 286 : 294, g2Diving ? 142 : 140 + Math.sin(t * 3.5) * 8, t, {
    style: { ...goleiro1, shirt: '#f97316', shirtShade: '#c2410c' },
    facing: -1,
    pose: g2Diving ? 'dive' : 'idle',
    phase: 0.9,
  });

  // Bola de futebol detalhada com sombra e gomos girando
  ellipsePx(ctx, ballX, ballY + 2, 4, 1.5, 'rgba(0,0,0,0.34)');
  const by = ballY - ballZ;
  circlePx(ctx, ballX, by, 4, '#ffffff');
  circlePx(ctx, ballX + 1, by + 1, 3, '#e2e8f0');
  circlePx(ctx, ballX - 0.5, by - 0.5, 3, '#ffffff');
  const spin = Math.floor(t * 11) % 4;
  px(ctx, ballX - 1 + (spin % 2 === 0 ? -1 : 1), by - 2, 2, 2, '#0f172a');
  px(ctx, ballX + (spin < 2 ? 1 : -2), by + 1, 2, 2, '#1e293b');

  if (isGoal) {
    for (let i = 0; i < 28; i++) {
      const cx = 248 + Math.sin(i * 3.1 + t * 5) * 48;
      const cy = 96 + ((t * 42 + i * 9) % 62);
      px(ctx, cx, cy, 2, 2, crowdColors[i % crowdColors.length]);
    }
  }
}

// ============================================================================
// CENA 2: PRAIA TROPICAL, COQUEIROS, ALTINHA & ONDAS (320x200)
// ============================================================================
function drawScenePraia(ctx: CanvasRenderingContext2D, t: number) {
  gradSkyDither(ctx, ['#0369a1', '#0284c7', '#0ea5e9', '#38bdf8', '#7dd3fc', '#bae6fd'], 0, 96);

  circlePx(ctx, 260, 30, 14, 'rgba(254, 240, 138, 0.25)');
  circlePx(ctx, 260, 30, 10, '#fef08a');
  circlePx(ctx, 260, 30, 7, '#fde047');

  drawCloudRich(ctx, ((t * 5) % (CANVAS_W + 70)) - 45, 22, 1.15);
  drawCloudRich(ctx, ((t * 3.2 + 125) % (CANVAS_W + 70)) - 45, 40, 0.85);

  // Barquinho à vela ao longe no horizonte
  const boatX = ((t * 4 + 90) % (CANVAS_W + 40)) - 20;
  px(ctx, boatX - 6, 86, 12, 3, '#78350f');
  for (let r = 0; r < 10; r++) {
    px(ctx, boatX, 76 + r, Math.ceil(r * 0.7), 1, '#ffffff');
  }

  // Gaivotas detalhadas
  for (let i = 0; i < 4; i++) {
    const gx = ((t * (14 + i * 3) + i * 74) % (CANVAS_W + 30)) - 15;
    const gy = 26 + i * 10 + Math.sin(t * 4 + i) * 3;
    const flap = Math.sin(t * 9 + i * 2) > 0 ? -2 : 2;
    px(ctx, gx - 1, gy, 3, 1, '#334155');
    px(ctx, gx - 4, gy + flap, 3, 1, '#475569');
    px(ctx, gx + 2, gy + flap, 3, 1, '#475569');
  }

  // Mar em faixas turquesa com brilho do sol
  px(ctx, 0, 88, CANVAS_W, 14, '#0369a1');
  px(ctx, 0, 102, CANVAS_W, 16, '#0284c7');
  px(ctx, 0, 118, CANVAS_W, 14, '#06b6d4');

  for (let ry = 90; ry < 126; ry += 4) {
    const w = 10 + Math.sin(t * 5 + ry) * 5;
    px(ctx, 260 - w / 2 + Math.sin(t * 3 + ry) * 4, ry, w, 1, '#fef9c3');
  }

  // Areia molhada & areia dourada
  const waveShift = Math.sin(t * 2.1) * 4;
  px(ctx, 0, 128, CANVAS_W, 16, '#d97706');
  px(ctx, 0, 138, CANVAS_W, CANVAS_H - 138, '#fcd34d');
  px(ctx, 0, 174, CANVAS_W, CANVAS_H - 174, '#f59e0b');
  for (let sx = 12; sx < CANVAS_W; sx += 23) {
    dot(ctx, sx, 152 + ((sx * 5) % 40), '#d97706');
  }

  // Espuma orgânica das ondas
  for (let x = 0; x < CANVAS_W; x += 2) {
    const foamY = 128 + waveShift + Math.sin(x * 0.1 + t * 3) * 2.4;
    px(ctx, x, foamY, 2, 3, '#ecfeff');
    px(ctx, x, foamY + 3, 2, 2, '#a5f3fc');
  }

  // Coqueiro curvado detalhado à esquerda
  const sway = Math.round(Math.sin(t * 1.8) * 2.5);
  for (let i = 0; i < 18; i++) {
    const tx = 24 + Math.floor(Math.sin(i * 0.12) * 10) + Math.floor((i / 18) * sway);
    const ty = 148 - i * 4;
    px(ctx, tx, ty, 6, 5, i % 2 === 0 ? '#78350f' : '#92400e');
    px(ctx, tx, ty, 2, 5, '#451a03');
  }
  const topX = 34 + sway;
  const topY = 76;
  const frondDirs = [
    [-26, 2, 24, 4],
    [-22, 10, 20, 4],
    [4, -2, 25, 4],
    [6, 8, 22, 4],
    [-12, -10, 20, 4],
  ];
  for (const [dx, dy, w, h] of frondDirs) {
    ellipsePx(ctx, topX + dx + w / 2, topY + dy, w / 2, h / 2 + 1, '#15803d');
    ellipsePx(ctx, topX + dx + w / 2, topY + dy - 1, w / 2 - 2, h / 2, '#22c55e');
  }
  circlePx(ctx, topX - 1, topY + 3, 3, '#451a03');
  circlePx(ctx, topX + 4, topY + 4, 3, '#451a03');

  // Guarda-sol listrado detalhado & toalha
  px(ctx, 242, 134, 34, 9, '#f43f5e');
  px(ctx, 247, 134, 24, 9, '#ffffff');
  px(ctx, 258, 112, 3, 46, '#e2e8f0');
  for (let r = 0; r < 10; r++) {
    const w = 12 + r * 5;
    px(ctx, 259 - w / 2, 105 + r, w, 2, r % 2 === 0 ? '#ef4444' : '#ffffff');
  }

  // Castelo de areia detalhado
  px(ctx, 64, 166, 22, 12, '#fbbf24');
  px(ctx, 66, 158, 5, 8, '#f59e0b');
  px(ctx, 79, 158, 5, 8, '#f59e0b');
  px(ctx, 73, 154, 4, 12, '#fbbf24');
  px(ctx, 74, 146, 1, 8, '#78350f');
  px(ctx, 75, 146, 6, 4, '#ef4444');

  // Turista na toalha
  drawDetailedPerson(ctx, 259, 162, t, {
    style: {
      skin: '#f3c19d',
      skinShade: '#d99b72',
      hair: '#451a03',
      shirt: '#ec4899',
      shirtShade: '#be185d',
      shorts: '#fbbf24',
      shoes: '#f59e0b',
      sunglasses: true,
      hat: '#fde68a',
      hatShade: '#f59e0b',
    },
    facing: -1,
    pose: 'sit',
    phase: 0.4,
  });

  // 2 amigos jogando altinha na areia
  const p1X = 124 + Math.sin(t * 2) * 8;
  const p2X = 196 - Math.sin(t * 2) * 8;
  const arc = t % 2.4;
  const bp = arc < 1.2 ? arc / 1.2 : (2.4 - arc) / 1.2;
  const ballX = p1X + 8 + bp * (p2X - p1X - 16);
  const ballY = 148 - Math.sin(bp * Math.PI) * 42;

  drawDetailedPerson(ctx, p1X, 174, t, {
    style: {
      skin: '#e0a984',
      skinShade: '#b87d56',
      hair: '#1c1917',
      shirt: '#38bdf8',
      shirtShade: '#0284c7',
      shorts: '#0369a1',
      shoes: '#fcd34d',
    },
    facing: 1,
    pose: arc < 0.28 ? 'kick' : 'idle',
    phase: 1.2,
  });

  drawDetailedPerson(ctx, p2X, 174, t, {
    style: {
      skin: '#f3c19d',
      skinShade: '#d99b72',
      hair: '#ca8a04',
      shirt: '#22c55e',
      shirtShade: '#15803d',
      shorts: '#ffffff',
      shoes: '#fcd34d',
    },
    facing: -1,
    pose: arc > 0.95 && arc < 1.35 ? 'kick' : 'idle',
    phase: 2.8,
  });

  // Bola de praia colorida com sombra
  ellipsePx(ctx, ballX, 176, 4.5, 1.5, 'rgba(0,0,0,0.25)');
  circlePx(ctx, ballX, ballY, 5, '#ffffff');
  px(ctx, ballX - 3, ballY - 3, 3, 3, '#ef4444');
  px(ctx, ballX + 1, ballY, 3, 3, '#3b82f6');
  px(ctx, ballX - 3, ballY + 1, 3, 2, '#facc15');

  // Surfista na onda
  const surfBob = Math.sin(t * 4) * 2.5;
  ellipsePx(ctx, 166, 122 + surfBob, 11, 2.5, '#f97316');
  drawDetailedPerson(ctx, 166, 122 + surfBob, t, {
    style: {
      skin: '#d99b72',
      skinShade: '#b87d56',
      hair: '#0f172a',
      shirt: '#a855f7',
      shirtShade: '#7e22ce',
      shorts: '#0f172a',
      shoes: '#d99b72',
    },
    facing: 1,
    pose: 'cheer',
    phase: 0.9,
    shadowColor: 'transparent',
  });

  // Caranguejo detalhado andando de lado
  const crabX = 42 + Math.sin(t * 1.4) * 24;
  const crabY = 186;
  ellipsePx(ctx, crabX, crabY, 5, 3, '#dc2626');
  px(ctx, crabX - 6, crabY - 4, 2, 3, '#ef4444');
  px(ctx, crabX + 5, crabY - 4, 2, 3, '#ef4444');
  dot(ctx, crabX - 2, crabY - 2, '#0f172a');
  dot(ctx, crabX + 2, crabY - 2, '#0f172a');
}

// ============================================================================
// CENA 3: GELO ÁRTICO, AURORA BOREAL, IGLU & PINGUINS (320x200)
// ============================================================================
function drawDetailedPenguin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  t: number,
  opts: { facing?: 1 | -1; sliding?: boolean; swimming?: boolean; phase?: number }
) {
  const { facing = 1, sliding = false, swimming = false, phase = 0 } = opts;
  const rx = Math.round(x);
  const ry = Math.round(y);
  const dir = facing;

  if (swimming) {
    ellipsePx(ctx, rx, ry - 3, 6, 3, '#0f172a');
    ellipsePx(ctx, rx, ry - 1, 4, 2, '#f8fafc');
    px(ctx, rx + (dir > 0 ? 5 : -8), ry - 3, 3, 2, '#f97316');
    dot(ctx, rx + (dir > 0 ? 3 : -4), ry - 4, '#ffffff');
    return;
  }

  if (sliding) {
    ellipsePx(ctx, rx, ry - 2, 10, 2, 'rgba(14,165,233,0.35)');
    ellipsePx(ctx, rx, ry - 6, 9, 4, '#0f172a');
    ellipsePx(ctx, rx, ry - 4, 7, 2.5, '#f8fafc');
    circlePx(ctx, rx + (dir > 0 ? 7 : -7), ry - 8, 4, '#0f172a');
    px(ctx, rx + (dir > 0 ? 11 : -14), ry - 8, 3, 2, '#fb923c');
    dot(ctx, rx + (dir > 0 ? 8 : -8), ry - 9, '#ffffff');
    return;
  }

  // Em pé detalhado
  const waddle = Math.round(Math.sin(t * 9 + phase) * 1.5);
  ellipsePx(ctx, rx, ry, 5.5, 1.8, 'rgba(3,105,161,0.28)');
  px(ctx, rx - 4, ry - 2 + (waddle > 0 ? -1 : 0), 3, 2, '#f97316');
  px(ctx, rx + 1, ry - 2 + (waddle < 0 ? -1 : 0), 3, 2, '#f97316');
  ellipsePx(ctx, rx, ry - 9, 5.5, 7, '#0f172a');
  ellipsePx(ctx, rx + dir, ry - 8, 3.5, 5.5, '#f8fafc');
  // Asas batendo
  const flap = Math.sin(t * 7 + phase) > 0.2 ? -2 : 0;
  px(ctx, rx - 6, ry - 11 + flap, 2, 6, '#1e293b');
  px(ctx, rx + 5, ry - 11 + flap, 2, 6, '#1e293b');
  // Cabeça redonda + olhinho + bico
  circlePx(ctx, rx, ry - 16, 4.2, '#0f172a');
  dot(ctx, rx + (dir > 0 ? 2 : -2), ry - 17, '#ffffff');
  px(ctx, rx + (dir > 0 ? 4 : -7), ry - 16, 3, 2, '#fb923c');
}

function drawSceneGeloPinguins(ctx: CanvasRenderingContext2D, t: number) {
  gradSkyDither(
    ctx,
    ['#020617', '#0f172a', '#1e1b4b', '#1e3a8a', '#0369a1'],
    0,
    114
  );

  for (let i = 0; i < 38; i++) {
    const sx = (i * 37 + 11) % CANVAS_W;
    const sy = (i * 19 + 5) % 68;
    if (Math.sin(t * 3 + i) > -0.3) {
      dot(ctx, sx, sy, i % 3 === 0 ? '#fef08a' : '#e0f2fe');
    }
  }

  // Aurora Boreal com raios verticais suaves
  for (let x = 0; x < CANVAS_W; x += 2) {
    const wy = 32 + Math.sin(x * 0.035 + t * 1.4) * 9 + Math.cos(x * 0.06 - t) * 4;
    px(ctx, x, wy, 2, 14, 'rgba(52, 211, 153, 0.28)');
    px(ctx, x, wy + 5, 2, 8, 'rgba(34, 211, 238, 0.28)');
    if (x % 6 === 0) {
      px(ctx, x, wy - 6, 1, 16, 'rgba(167, 243, 208, 0.2)');
    }
  }

  // Cadeia de montanhas nevadas com sombra e brilho
  for (let i = 0; i < 6; i++) {
    const mx = i * 58 - 10;
    const mh = 34 + (i % 2) * 16;
    for (let row = 0; row < mh; row++) {
      px(ctx, mx + 36 - row, 110 - mh + row, row, 1, row < 12 ? '#ffffff' : '#cbd5e1');
      px(ctx, mx + 36, 110 - mh + row, row, 1, row < 12 ? '#e2e8f0' : '#64748b');
    }
  }

  // Mar ártico + geleira
  px(ctx, 0, 110, CANVAS_W, 38, '#0c4a6e');
  px(ctx, 0, 126, CANVAS_W, 24, '#075985');

  // Plataforma principal de neve + rampa para a água
  px(ctx, 0, 134, 222, 66, '#f0f9ff');
  px(ctx, 0, 146, 222, 54, '#bae6fd');
  for (let i = 0; i < 42; i++) {
    px(ctx, 186 + i, 128 + Math.floor(i * 0.38), 2, 34, '#e0f2fe');
  }

  // Água direita + Iceberg flutuante
  px(ctx, 222, 138, CANVAS_W - 222, 62, '#0284c7');
  px(ctx, 222, 162, CANVAS_W - 222, 38, '#0369a1');
  const bergBob = Math.round(Math.sin(t * 2) * 2);
  px(ctx, 250, 144 + bergBob, 56, 12, '#f0f9ff');
  px(ctx, 256, 139 + bergBob, 38, 6, '#ffffff');
  px(ctx, 253, 155 + bergBob, 50, 4, '#7dd3fc');

  // Iglu detalhado com blocos de gelo
  circlePx(ctx, 44, 136, 24, '#ffffff');
  px(ctx, 16, 136, 56, 20, '#e0f2fe');
  for (let r = 0; r < 4; r++) {
    px(ctx, 22, 120 + r * 6, 44, 1, '#bae6fd');
  }
  circlePx(ctx, 44, 136, 9, '#f59e0b');
  px(ctx, 35, 136, 18, 10, '#f59e0b');
  px(ctx, 38, 130, 12, 8, '#fef08a');

  // Boneco de neve detalhado
  circlePx(ctx, 94, 148, 8, '#ffffff');
  circlePx(ctx, 94, 136, 5.5, '#ffffff');
  px(ctx, 89, 141, 10, 3, '#ef4444');
  px(ctx, 89, 128, 10, 2, '#1e293b');
  px(ctx, 91, 124, 6, 5, '#1e293b');
  px(ctx, 95, 136, 4, 2, '#f97316');
  dot(ctx, 92, 135, '#0f172a');
  dot(ctx, 96, 135, '#0f172a');

  // Explorador agasalhado
  drawDetailedPerson(ctx, 120, 174, t, {
    style: {
      skin: '#fed7aa',
      skinShade: '#f59e0b',
      hair: '#451a03',
      shirt: '#ef4444',
      shirtShade: '#b91c1c',
      shorts: '#1e3a8a',
      shoes: '#451a03',
      hat: '#facc15',
      hatShade: '#ca8a04',
      gloves: '#ffffff',
    },
    facing: 1,
    pose: t % 3 < 0.6 ? 'cheer' : 'walk',
    phase: 0.3,
  });

  // Pinguim escorregando na rampa com respingo na água!
  const slideProg = (t * 0.45) % 1;
  if (slideProg < 0.66) {
    const p = slideProg / 0.66;
    drawDetailedPenguin(ctx, 154 + p * 80, 130 + p * 18, t, {
      facing: 1,
      sliding: true,
    });
  } else {
    const sp = (slideProg - 0.66) / 0.34;
    for (let i = 0; i < 10; i++) {
      const dx = 232 + (i - 4.5) * 4;
      const dy = 140 - Math.sin(sp * Math.PI) * (12 + (i % 3) * 5);
      px(ctx, dx, dy, 2, 2, '#e0f2fe');
    }
  }

  // Pinguins andando e nadando
  drawDetailedPenguin(ctx, 154 + Math.sin(t * 1.1) * 22, 186, t, {
    facing: Math.cos(t * 1.1) >= 0 ? 1 : -1,
    phase: 0.5,
  });
  drawDetailedPenguin(ctx, 68 + Math.cos(t * 1.4) * 16, 178, t, {
    facing: -Math.sin(t * 1.4) >= 0 ? 1 : -1,
    phase: 1.8,
  });
  drawDetailedPenguin(ctx, 276, 140 + bergBob, t, { facing: -1, phase: 2.3 });
  drawDetailedPenguin(ctx, 248 + Math.sin(t * 1.7) * 10, 168, t, {
    facing: Math.cos(t * 1.7) >= 0 ? 1 : -1,
    swimming: true,
  });

  // Neve caindo em múltiplas camadas
  for (let i = 0; i < 44; i++) {
    const fx = (i * 29 + Math.sin(t * 1.5 + i) * 9 + t * 8) % CANVAS_W;
    const fy = (i * 23 + t * (18 + (i % 3) * 7)) % CANVAS_H;
    dot(ctx, fx, fy, i % 2 === 0 ? '#ffffff' : '#bae6fd');
  }
}

// ============================================================================
// CENA 4: ACAMPAMENTO NOTURNO NA FLORESTA (320x200)
// ============================================================================
function drawSceneFlorestaAcampamento(ctx: CanvasRenderingContext2D, t: number) {
  gradSkyDither(ctx, ['#020617', '#0f172a', '#1e1b4b', '#312e81'], 0, 126);

  circlePx(ctx, 256, 34, 12, '#fef3c7');
  circlePx(ctx, 261, 31, 10, '#0f172a');

  for (let i = 0; i < 40; i++) {
    const sx = (i * 37 + 7) % CANVAS_W;
    const sy = (i * 19 + 5) % 90;
    if (Math.sin(t * 4 + i * 2) > -0.25) {
      dot(ctx, sx, sy, i % 4 === 0 ? '#fde68a' : '#e2e8f0');
    }
  }

  // Pinheiros detalhados em camadas
  for (let pxTree = 8; pxTree < CANVAS_W; pxTree += 26) {
    const h = 54 + ((pxTree * 7) % 24);
    for (let r = 0; r < h; r++) {
      const tier = (r % 14) / 14;
      const w = Math.max(2, Math.floor((r / h) * 18 + tier * 6));
      px(ctx, pxTree - w / 2, 132 - h + r, w, 1, pxTree % 52 === 8 ? '#064e3b' : '#022c22');
    }
  }

  px(ctx, 0, 130, CANVAS_W, 70, '#065f46');
  px(ctx, 0, 144, CANVAS_W, 56, '#064e3b');
  px(ctx, 206, 146, 114, 34, '#0f172a');
  px(ctx, 242, 156 + Math.sin(t * 3), 22, 2, '#fef08a');
  px(ctx, 246, 162 - Math.sin(t * 3), 14, 1, '#fde047');

  // Barraca detalhada
  for (let r = 0; r < 34; r++) {
    const w = r * 1.45;
    px(ctx, 54 - w / 2, 112 + r, w, 1, '#ea580c');
  }
  for (let r = 6; r < 34; r++) {
    const w = (r - 6) * 0.72;
    px(ctx, 54 - w / 2, 112 + r, w, 1, '#fef08a');
  }

  // Fogueira vibrante com pedras e brilho
  const fx = 158;
  const fy = 158;
  circlePx(ctx, fx, fy + 2, 26, 'rgba(251, 146, 60, 0.16)');
  px(ctx, fx - 10, fy, 20, 4, '#78350f');
  for (let s = -10; s <= 10; s += 4) {
    circlePx(ctx, fx + s, fy + 3, 2, '#64748b');
  }
  const f1 = Math.sin(t * 14) * 3;
  const f2 = Math.cos(t * 18) * 2.5;
  ellipsePx(ctx, fx, fy - 7 + f1 * 0.4, 7, 10, '#ea580c');
  ellipsePx(ctx, fx, fy - 9 + f2 * 0.5, 5, 11, '#f97316');
  ellipsePx(ctx, fx, fy - 6 + f1 * 0.4, 3.5, 7, '#facc15');
  ellipsePx(ctx, fx, fy - 3, 2, 4, '#fef9c3');

  for (let i = 0; i < 12; i++) {
    const spY = fy - 14 - ((t * 22 + i * 7) % 44);
    const spX = fx + Math.sin(t * 4 + i * 2) * 8;
    dot(ctx, spX, spY, i % 2 === 0 ? '#fde047' : '#fb923c');
  }

  // Campista com violão
  drawDetailedPerson(ctx, 122, 164, t, {
    style: {
      skin: '#f3c19d',
      skinShade: '#d99b72',
      hair: '#451a03',
      shirt: '#3b82f6',
      shirtShade: '#1d4ed8',
      shorts: '#1e293b',
      shoes: '#451a03',
      hat: '#ef4444',
      hatShade: '#b91c1c',
    },
    facing: 1,
    pose: 'sit',
    phase: 0.4,
  });
  ellipsePx(ctx, 128, 154, 4, 3, '#b45309');
  px(ctx, 131, 152, 7, 2, '#78350f');
  const noteY = 136 - ((t * 14) % 24);
  const noteX = 130 + Math.sin(t * 3) * 4;
  px(ctx, noteX, noteY, 2, 2, '#fef08a');
  px(ctx, noteX + 2, noteY - 4, 1, 4, '#fef08a');
  px(ctx, noteX + 2, noteY - 4, 3, 1, '#fef08a');

  // Campista assando marshmallow
  drawDetailedPerson(ctx, 194, 164, t, {
    style: {
      skin: '#e0a984',
      skinShade: '#b87d56',
      hair: '#0f172a',
      shirt: '#10b981',
      shirtShade: '#047857',
      shorts: '#334155',
      shoes: '#1e293b',
    },
    facing: -1,
    pose: 'sit',
    phase: 1.7,
  });
  px(ctx, 174, 154, 14, 1, '#a8a29e');
  px(ctx, 171, 153, 3, 3, '#ffffff');

  // Raposinha detalhada
  const foxX = 92;
  const foxY = 184;
  ellipsePx(ctx, foxX, foxY - 5, 6, 4, '#ea580c');
  circlePx(ctx, foxX + 6, foxY - 10, 3.5, '#ea580c');
  px(ctx, foxX + 5, foxY - 14, 2, 2, '#ea580c');
  px(ctx, foxX + 8, foxY - 14, 2, 2, '#ea580c');
  ellipsePx(ctx, foxX - 7, foxY - 6 + Math.sin(t * 5), 4, 2, '#f97316');
  circlePx(ctx, foxX - 10, foxY - 6 + Math.sin(t * 5), 1.5, '#ffffff');
  dot(ctx, foxX + 8, foxY - 10, '#0f172a');

  for (let i = 0; i < 14; i++) {
    const vx = (i * 25 + Math.sin(t * 1.4 + i) * 18) % CANVAS_W;
    const vy = 98 + Math.cos(t * 1.9 + i * 2) * 28;
    if (Math.sin(t * 5 + i) > -0.2) {
      dot(ctx, vx, vy, '#bef264');
    }
  }
}

// ============================================================================
// CENA 5: MISSÃO ESPACIAL NA LUA (320x200)
// ============================================================================
function drawSceneEspacoLua(ctx: CanvasRenderingContext2D, t: number) {
  gradSkyDither(ctx, ['#020617', '#090d1f', '#111827', '#1e1b4b'], 0, 140);

  for (let i = 0; i < 52; i++) {
    const sx = (i * 37 + 5) % CANVAS_W;
    const sy = (i * 23 + 4) % 124;
    const tw = Math.sin(t * 3.5 + i * 1.3);
    if (tw > -0.4) {
      dot(ctx, sx, sy, tw > 0.7 ? '#fef08a' : '#e2e8f0');
    }
  }

  const shootP = (t * 0.4) % 3;
  if (shootP < 0.7) {
    const shX = 32 + shootP * 280;
    const shY = 18 + shootP * 54;
    px(ctx, shX, shY, 4, 2, '#ffffff');
    px(ctx, shX - 6, shY - 1, 6, 1, '#93c5fd');
  }

  // Terra & Planeta com anéis
  circlePx(ctx, 54, 42, 14, '#2563eb');
  ellipsePx(ctx, 48, 39, 5, 4, '#22c55e');
  ellipsePx(ctx, 58, 45, 4, 3, '#16a34a');
  px(ctx, 44, 34, 9, 2, '#ffffff');

  circlePx(ctx, 254, 38, 10, '#f59e0b');
  for (let dx = -18; dx <= 18; dx++) {
    dot(ctx, 254 + dx, 39 + Math.round(dx * 0.22), '#fde68a');
  }

  // Superfície lunar com crateras detalhadas
  px(ctx, 0, 134, CANVAS_W, 66, '#94a3b8');
  px(ctx, 0, 148, CANVAS_W, 52, '#64748b');
  for (const [cx, cy, rxR, ryR] of [
    [46, 166, 14, 4],
    [136, 178, 19, 5],
    [226, 156, 15, 4],
    [282, 178, 11, 3],
  ]) {
    ellipsePx(ctx, cx, cy, rxR, ryR, '#475569');
    ellipsePx(ctx, cx, cy + 1, rxR - 3, ryR - 1.5, '#334155');
  }

  // Foguete retrô pousado
  const rx = 46;
  const ry = 136;
  ellipsePx(ctx, rx, ry - 26, 8, 20, '#f8fafc');
  px(ctx, rx - 4, ry - 48, 8, 8, '#ef4444');
  px(ctx, rx - 2, ry - 54, 4, 6, '#ef4444');
  px(ctx, rx - 12, ry - 18, 4, 15, '#ef4444');
  px(ctx, rx + 8, ry - 18, 4, 15, '#ef4444');
  circlePx(ctx, rx, ry - 32, 4.5, '#38bdf8');
  const puff = Math.floor(t * 6) % 6;
  circlePx(ctx, rx - 6 - puff, ry - 3, 3, '#cbd5e1');
  circlePx(ctx, rx + 6 + puff, ry - 3, 3, '#cbd5e1');

  // Bandeira do Brasil na Lua
  px(ctx, 106, 108, 2, 34, '#e2e8f0');
  const fw = Math.sin(t * 5) > 0 ? 1 : 0;
  px(ctx, 108, 108, 16, 10, '#16a34a');
  px(ctx, 111, 110 + fw, 10, 6, '#facc15');
  circlePx(ctx, 116, 113 + fw, 2, '#1d4ed8');

  // Astronauta pulando em baixa gravidade
  const jump1 = Math.abs(Math.sin(t * 1.9)) * 28;
  drawDetailedPerson(ctx, 146 + Math.sin(t * 0.9) * 28, 158 - jump1, t, {
    style: {
      skin: '#f59e0b',
      skinShade: '#d97706',
      hair: '#f8fafc',
      shirt: '#f8fafc',
      shirtShade: '#cbd5e1',
      shirtAccent: '#3b82f6',
      shorts: '#e2e8f0',
      shoes: '#ef4444',
      hat: '#ffffff',
      hatShade: '#cbd5e1',
      sunglasses: true,
    },
    facing: Math.cos(t * 0.9) >= 0 ? 1 : -1,
    pose: jump1 > 6 ? 'cheer' : 'walk',
    phase: 0,
  });

  // Mini Rover Lunar
  const roverX = 186 + Math.sin(t * 0.8) * 44;
  const roverY = 170 + Math.sin(t * 8) * 0.7;
  px(ctx, roverX - 13, roverY - 9, 26, 7, '#e2e8f0');
  px(ctx, roverX - 6, roverY - 15, 10, 6, '#38bdf8');
  px(ctx, roverX + 7, roverY - 18, 1, 9, '#94a3b8');
  dot(ctx, roverX + 7, roverY - 19, Math.sin(t * 8) > 0 ? '#ef4444' : '#facc15');
  circlePx(ctx, roverX - 8, roverY, 4, '#1e293b');
  circlePx(ctx, roverX, roverY, 4, '#1e293b');
  circlePx(ctx, roverX + 8, roverY, 4, '#1e293b');

  // Alienígena verde saindo da cratera
  const peek = Math.max(0, Math.sin(t * 1.6)) * 10;
  if (peek > 1) {
    const ax = 226;
    const ay = 156 - Math.round(peek);
    ellipsePx(ctx, ax, ay + 3, 5, 5, '#4ade80');
    dot(ctx, ax - 2, ay + 2, '#0f172a');
    dot(ctx, ax + 2, ay + 2, '#0f172a');
    px(ctx, ax - 3, ay - 4, 1, 3, '#86efac');
    px(ctx, ax + 3, ay - 4, 1, 3, '#86efac');
  }
}

// ============================================================================
// CENA 6: FUNDO DO MAR, MERGULHADORES & TESOURO (320x200)
// ============================================================================
function drawSceneFundoMar(ctx: CanvasRenderingContext2D, t: number) {
  gradSkyDither(ctx, ['#0891b2', '#0e7490', '#155e75', '#164e63', '#083344'], 0, 162);

  for (let i = 0; i < 4; i++) {
    const bx = 36 + i * 74 + Math.sin(t * 0.9 + i) * 9;
    for (let y = 0; y < 144; y += 2) {
      px(ctx, bx + y * 0.25, y, 12 - y * 0.05, 2, 'rgba(165, 243, 252, 0.1)');
    }
  }

  px(ctx, 0, 160, CANVAS_W, 40, '#d97706');
  px(ctx, 0, 170, CANVAS_W, 30, '#b45309');

  // Algas marinhas ondulando
  for (const kx of [24, 42, 114, 212, 286, 300]) {
    for (let ky = 0; ky < 44; ky += 2) {
      const sway = Math.round(Math.sin(t * 2.5 + ky * 0.12 + kx) * 3);
      px(ctx, kx + sway, 162 - ky, 4, 2, ky % 4 === 0 ? '#22c55e' : '#15803d');
    }
  }

  // Corais detalhados & Baú do tesouro
  ellipsePx(ctx, 74, 156, 8, 6, '#f43f5e');
  px(ctx, 70, 145, 3, 8, '#fb7185');
  px(ctx, 77, 146, 3, 7, '#fb7185');
  ellipsePx(ctx, 238, 156, 10, 6, '#a855f7');

  px(ctx, 146, 149, 28, 13, '#78350f');
  px(ctx, 148, 144, 24, 6, '#facc15');
  px(ctx, 144, 140, 30, 5, '#92400e');
  if (Math.sin(t * 6) > 0.3) {
    dot(ctx, 154, 138, '#fef08a');
    dot(ctx, 166, 139, '#ffffff');
  }

  // Mergulhadores detalhados
  for (let d = 0; d < 2; d++) {
    const dir = d === 0 ? 1 : -1;
    const dx =
      d === 0
        ? ((t * 20 + 50) % (CANVAS_W + 60)) - 30
        : CANVAS_W - ((t * 17 + 60) % (CANVAS_W + 60)) + 30;
    const dy = (d === 0 ? 68 : 112) + Math.sin(t * 2.5 + d * 2) * 7;
    const kick = Math.sin(t * 9 + d) * 3;
    px(ctx, dx + (dir > 0 ? -16 : 9), dy + kick, 7, 3, '#facc15');
    px(ctx, dx + (dir > 0 ? -16 : 9), dy + 3 - kick, 7, 3, '#eab308');
    ellipsePx(ctx, dx, dy + 2, 9, 4, '#0f172a');
    px(ctx, dx - 5, dy - 4, 10, 3, '#f59e0b');
    circlePx(ctx, dx + (dir > 0 ? 9 : -9), dy + 1, 4.5, '#f3c19d');
    px(ctx, dx + (dir > 0 ? 9 : -13), dy - 1, 5, 3, '#38bdf8');
    const by = dy - 6 - ((t * 24 + d * 12) % 36);
    dot(ctx, dx + (dir > 0 ? 11 : -11) + Math.sin(t * 4) * 3, by, '#e0f2fe');
  }

  // Peixinhos tropicais
  const fishColors = ['#fb923c', '#facc15', '#38bdf8', '#f472b6'];
  for (let i = 0; i < 8; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    const fx =
      dir > 0
        ? ((t * (24 + i * 3) + i * 44) % (CANVAS_W + 30)) - 15
        : CANVAS_W - ((t * (22 + i * 3) + i * 42) % (CANVAS_W + 30)) + 15;
    const fy = 36 + ((i * 19) % 94) + Math.sin(t * 4 + i) * 4;
    const c = fishColors[i % fishColors.length];
    ellipsePx(ctx, fx, fy, 5, 3, c);
    px(ctx, fx + (dir > 0 ? -7 : 5), fy - 2, 3, 5, c);
    dot(ctx, fx + (dir > 0 ? 2 : -3), fy - 1, '#0f172a');
  }

  // Tartaruga marinha detalhada
  const tx = ((t * 14 + 170) % (CANVAS_W + 60)) - 30;
  const ty = 34 + Math.sin(t * 1.5) * 6;
  ellipsePx(ctx, tx, ty, 9, 5, '#15803d');
  ellipsePx(ctx, tx, ty - 2, 7, 3, '#22c55e');
  ellipsePx(ctx, tx + 9, ty - 1, 3.5, 2.5, '#4ade80');
  px(ctx, tx - 1, ty + 3 + Math.round(Math.sin(t * 5) * 3), 5, 5, '#4ade80');

  for (let i = 0; i < 18; i++) {
    const bx = 158 + ((i * 25) % 140) - 70 + Math.sin(t * 2 + i) * 4;
    const by = 154 - ((t * 28 + i * 13) % 146);
    dot(ctx, bx, by, '#cffafe');
  }
}

// ============================================================================
// CENA 7: PARQUE NA CIDADE & PISTA DE SKATE AO PÔR DO SOL (320x200)
// ============================================================================
function drawSceneParqueSkate(ctx: CanvasRenderingContext2D, t: number) {
  gradSkyDither(ctx, ['#312e81', '#7c2d12', '#db2777', '#f97316', '#fbbf24'], 0, 114);
  circlePx(ctx, 224, 78, 18, '#fef08a');

  const buildings = [
    [10, 56, 28, 58],
    [42, 40, 32, 74],
    [80, 62, 26, 52],
    [114, 34, 36, 80],
    [160, 58, 28, 56],
    [198, 44, 32, 70],
    [238, 54, 30, 60],
    [276, 36, 34, 78],
  ];
  for (const [bx, by, bw, bh] of buildings) {
    px(ctx, bx, by, bw, bh, '#1e1b4b');
    for (let wy = by + 6; wy < by + bh - 8; wy += 8) {
      for (let wx = bx + 5; wx < bx + bw - 6; wx += 7) {
        if ((wx + wy) % 3 !== 0) {
          px(ctx, wx, wy, 3, 4, '#fde047');
        }
      }
    }
  }

  px(ctx, 0, 114, CANVAS_W, 20, '#15803d');
  px(ctx, 0, 134, CANVAS_W, 66, '#475569');
  px(ctx, 0, 146, CANVAS_W, 54, '#334155');
  px(ctx, 0, 134, CANVAS_W, 2, '#94a3b8');

  // Rampa de skate suave
  for (let i = 0; i < 48; i++) {
    const rh = Math.floor((i * i) / 62);
    px(ctx, 250 + i, 146 - rh, 1, rh + 20, '#64748b');
  }
  px(ctx, 250, 145, 48, 2, '#cbd5e1');

  // Banco & poste
  px(ctx, 28, 124, 38, 4, '#92400e');
  px(ctx, 28, 130, 38, 4, '#b45309');
  px(ctx, 32, 134, 3, 8, '#1e293b');
  px(ctx, 60, 134, 3, 8, '#1e293b');

  px(ctx, 94, 82, 3, 56, '#0f172a');
  px(ctx, 89, 78, 13, 5, '#fef08a');

  // Skatista fazendo Ollie
  const skateLoop = t % 4;
  const skX = skateLoop < 2 ? 124 + (skateLoop / 2) * 144 : 268 - ((skateLoop - 2) / 2) * 144;
  const rampLift = skX > 250 ? Math.floor(((skX - 250) * (skX - 250)) / 62) : 0;
  const ollie =
    skateLoop > 1.0 && skateLoop < 1.55
      ? Math.sin(((skateLoop - 1.0) / 0.55) * Math.PI) * 22
      : 0;
  const skY = 160 - rampLift - Math.round(ollie);

  px(ctx, skX - 9, skY - 3, 18, 3, '#ef4444');
  circlePx(ctx, skX - 6, skY + 1, 1.5, '#f8fafc');
  circlePx(ctx, skX + 6, skY + 1, 1.5, '#f8fafc');
  drawDetailedPerson(ctx, skX, skY - 3, t, {
    style: {
      skin: '#f3c19d',
      skinShade: '#d99b72',
      hair: '#0f172a',
      shirt: '#38bdf8',
      shirtShade: '#0284c7',
      shorts: '#1e293b',
      shoes: '#ffffff',
      hat: '#facc15',
      hatShade: '#ca8a04',
    },
    facing: skateLoop < 2 ? 1 : -1,
    pose: ollie > 5 ? 'cheer' : 'idle',
    phase: 0.4,
    shadowColor: 'transparent',
  });

  // Passeio com cachorrinho
  const walkX = ((t * 20) % (CANVAS_W + 60)) - 30;
  drawDetailedPerson(ctx, walkX, 180, t, {
    style: {
      skin: '#e0a984',
      skinShade: '#b87d56',
      hair: '#7c2d12',
      shirt: '#ec4899',
      shirtShade: '#be185d',
      shorts: '#3b82f6',
      shoes: '#ffffff',
    },
    facing: 1,
    pose: 'walk',
    phase: 1.1,
  });
  const dogX = walkX + 20;
  const dogHop = Math.abs(Math.sin(t * 10)) > 0.7 ? -2 : 0;
  px(ctx, walkX + 5, 168, 12, 1, '#e2e8f0');
  ellipsePx(ctx, dogX, 174 + dogHop, 5, 3, '#f59e0b');
  circlePx(ctx, dogX + 5, 171 + dogHop, 2.5, '#f59e0b');
  px(ctx, dogX - 6, 172 + dogHop, 2, 3, '#d97706');
  dot(ctx, dogX + 6, 170 + dogHop, '#0f172a');
}

// ============================================================================
// CENA 8: ESTÚDIO CRIATIVO, CAFÉ & GRÁFICOS (320x200)
// ============================================================================
function drawSceneEscritorioCriativo(ctx: CanvasRenderingContext2D, t: number) {
  px(ctx, 0, 0, CANVAS_W, 140, '#1e293b');
  px(ctx, 0, 140, CANVAS_W, 60, '#334155');
  px(ctx, 0, 140, CANVAS_W, 2, '#475569');

  // Janela panorâmica
  px(ctx, 22, 22, 80, 68, '#0f172a');
  px(ctx, 20, 20, 84, 2, '#64748b');
  px(ctx, 20, 90, 84, 2, '#64748b');
  px(ctx, 61, 22, 2, 68, '#475569');
  for (let i = 0; i < 12; i++) {
    dot(ctx, 28 + ((i * 15) % 68), 70 - (i % 3) * 9, '#fde047');
    const ry = 25 + ((t * 44 + i * 9) % 60);
    px(ctx, 26 + i * 6, ry, 1, 3, '#38bdf8');
  }

  // Quadro branco com gráfico
  px(ctx, 128, 24, 94, 56, '#f8fafc');
  px(ctx, 126, 22, 98, 2, '#94a3b8');
  px(ctx, 126, 80, 98, 2, '#94a3b8');
  const barGrow = Math.min(1, (t % 6) / 2.5);
  for (let b = 0; b < 5; b++) {
    const bh = Math.round((10 + b * 6) * barGrow);
    px(ctx, 138 + b * 15, 72 - bh, 10, bh, b === 4 ? '#10b981' : '#3b82f6');
  }

  // Estante com livros e gatinho
  px(ctx, 248, 28, 50, 78, '#78350f');
  for (let s = 0; s < 3; s++) {
    px(ctx, 252, 42 + s * 22, 42, 3, '#451a03');
    for (let b = 0; b < 6; b++) {
      px(
        ctx,
        254 + b * 6,
        30 + s * 22,
        5,
        12,
        ['#ef4444', '#3b82f6', '#10b981', '#facc15', '#a855f7', '#fb923c'][(b + s) % 6]
      );
    }
  }

  // Mesa & monitor & cafeteira
  px(ctx, 26, 132, 92, 7, '#b45309');
  px(ctx, 32, 139, 6, 24, '#1e293b');
  px(ctx, 106, 139, 6, 24, '#1e293b');
  px(ctx, 46, 108, 30, 20, '#0f172a');
  px(ctx, 48, 110, 26, 16, '#38bdf8');
  px(ctx, 58, 128, 6, 4, '#64748b');

  px(ctx, 92, 114, 16, 18, '#dc2626');
  px(ctx, 95, 119, 10, 7, '#1e293b');
  const steamY = 108 - ((t * 14) % 16);
  dot(ctx, 100 + Math.sin(t * 4) * 2, steamY, '#e2e8f0');

  drawDetailedPerson(ctx, 64, 162, t, {
    style: {
      skin: '#f3c19d',
      skinShade: '#d99b72',
      hair: '#451a03',
      shirt: '#6366f1',
      shirtShade: '#4338ca',
      shorts: '#0f172a',
      shoes: '#1e293b',
    },
    facing: 1,
    pose: 'sit',
    phase: 0.3,
  });

  const celebrate = t % 6 > 2.6;
  drawDetailedPerson(ctx, 154, 170, t, {
    style: {
      skin: '#e0a984',
      skinShade: '#b87d56',
      hair: '#0f172a',
      shirt: '#10b981',
      shirtShade: '#047857',
      shorts: '#1e293b',
      shoes: '#ffffff',
    },
    facing: 1,
    pose: celebrate ? 'cheer' : 'idle',
    phase: 0.8,
  });
  drawDetailedPerson(ctx, 194, 170, t, {
    style: {
      skin: '#f3c19d',
      skinShade: '#d99b72',
      hair: '#ca8a04',
      shirt: '#f59e0b',
      shirtShade: '#d97706',
      shorts: '#1e293b',
      shoes: '#0f172a',
    },
    facing: -1,
    pose: celebrate ? 'cheer' : 'walk',
    phase: 1.9,
  });

  const coffeeX = 236 + Math.sin(t * 1.4) * 22;
  drawDetailedPerson(ctx, coffeeX, 178, t, {
    style: {
      skin: '#f3c19d',
      skinShade: '#d99b72',
      hair: '#7c2d12',
      shirt: '#ec4899',
      shirtShade: '#be185d',
      shorts: '#334155',
      shoes: '#ffffff',
    },
    facing: Math.cos(t * 1.4) >= 0 ? 1 : -1,
    pose: 'walk',
    phase: 2.5,
  });

  // Gatinho laranja cochilando em cima da estante
  ellipsePx(ctx, 266, 24, 7, 3.5, '#f97316');
  circlePx(ctx, 274, 21, 3.5, '#f97316');
  px(ctx, 271, 16, 2, 2, '#fb923c');
  px(ctx, 276, 16, 2, 2, '#fb923c');
  px(ctx, 256, 23 + (Math.sin(t * 4) > 0 ? -2 : 0), 5, 2, '#ea580c');
}

export function renderPixelScene(
  ctx: CanvasRenderingContext2D,
  sceneId: PixelSceneId,
  t: number
) {
  switch (sceneId) {
    case 'futebol':
      drawSceneFutebol(ctx, t);
      break;
    case 'praia':
      drawScenePraia(ctx, t);
      break;
    case 'gelo_pinguins':
      drawSceneGeloPinguins(ctx, t);
      break;
    case 'floresta_acampamento':
      drawSceneFlorestaAcampamento(ctx, t);
      break;
    case 'espaco_lua':
      drawSceneEspacoLua(ctx, t);
      break;
    case 'fundo_mar':
      drawSceneFundoMar(ctx, t);
      break;
    case 'parque_skate':
      drawSceneParqueSkate(ctx, t);
      break;
    case 'escritorio_criativo':
      drawSceneEscritorioCriativo(ctx, t);
      break;
  }
}
