export type ExtraPixelSceneId =
  | 'lutador_lamen'
  | 'robo_oficina'
  | 'bombinha_churrasco'
  | 'rato_eletrico_varanda'
  | 'marsupial_praia'
  | 'cacadora_espacial'
  | 'dino_jardim'
  | 'rivais_fliperama'
  | 'kart_lava_jato'
  | 'cacador_biblioteca';

export const EXTRA_PIXEL_SCENE_IDS: ExtraPixelSceneId[] = [
  'lutador_lamen',
  'robo_oficina',
  'bombinha_churrasco',
  'rato_eletrico_varanda',
  'marsupial_praia',
  'cacadora_espacial',
  'dino_jardim',
  'rivais_fliperama',
  'kart_lava_jato',
  'cacador_biblioteca',
];

const W = 320;
const H = 200;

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
  height = H
) {
  const bandH = height / bands.length;
  for (let i = 0; i < bands.length; i++) {
    const y0 = Math.floor(yStart + i * bandH);
    const y1 = Math.ceil(yStart + (i + 1) * bandH);
    px(ctx, 0, y0, W, y1 - y0, bands[i]);
    if (i < bands.length - 1) {
      ctx.fillStyle = bands[i + 1];
      for (let x = 0; x < W; x += 2) {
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
  color = 'rgba(255,255,255,0.78)',
  h = 18
) {
  for (let i = 0; i < 3; i++) {
    const phase = (t * 0.72 + i * 0.33) % 1;
    const yy = baseY - phase * h;
    const xx = baseX + Math.sin(t * 2.6 + i * 2 + phase * 4) * (1.8 + phase * 2.2) + (i - 1) * 2;
    const alpha = Math.sin(phase * Math.PI);
    if (alpha > 0.14) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.85, alpha * 0.85);
      circlePx(ctx, xx, yy, phase > 0.5 ? 2 : 1.3, color);
      ctx.restore();
    }
  }
}

function drawStars(ctx: CanvasRenderingContext2D, t: number, yMax = 95, count = 38) {
  for (let i = 0; i < count; i++) {
    const sx = (i * 79 + 13) % W;
    const sy = (i * 43 + 9) % yMax;
    const twinkle = Math.sin(t * (1.7 + (i % 4) * 0.5) + i * 1.9);
    if (twinkle > 0.65) {
      px(ctx, sx - 1, sy, 3, 1, '#fef9c3');
      px(ctx, sx, sy - 1, 1, 3, '#fef9c3');
      dot(ctx, sx, sy, '#ffffff');
    } else if (twinkle > -0.25) {
      dot(ctx, sx, sy, i % 3 === 0 ? '#bae6fd' : '#e2e8f0');
    }
  }
}

// ============================================================================
// 1. LUTADOR DE FAIXA VERMELHA NO BALCÃO DE LÁMEN
// ============================================================================
function renderLutadorLamen(ctx: CanvasRenderingContext2D, t: number) {
  gradSkyDither(ctx, ['#0f172a', '#1e293b', '#334155'], 0, 128);
  drawStars(ctx, t, 54, 18);

  // Prédios ao fundo com janelinhas acesas
  const buildings = [
    [10, 42, 44, 90],
    [252, 34, 56, 98],
    [206, 56, 42, 76],
  ];
  for (const [bx, by, bw, bh] of buildings) {
    px(ctx, bx, by, bw, bh, '#0f172a');
    for (let y = by + 8; y < by + bh - 12; y += 10) {
      for (let x = bx + 6; x < bx + bw - 8; x += 10) {
        if ((x + y) % 3 !== 0) px(ctx, x, y, 5, 5, '#fef08a');
      }
    }
  }

  // Chuva leve caindo lá fora
  for (let i = 0; i < 24; i++) {
    const rx = (i * 37 + t * 22) % W;
    const ry = (i * 29 + t * 110) % 146;
    px(ctx, rx, ry, 1, 5, 'rgba(186,230,253,0.32)');
  }

  // Barraca de lámen (telhado + cortinas noren)
  px(ctx, 38, 32, 212, 16, '#7c2d12');
  px(ctx, 34, 46, 220, 4, '#451a03');
  px(ctx, 48, 50, 192, 92, '#292524'); // fundo interno quente

  // Cortinas noren balançando suave
  const sway = Math.sin(t * 1.8) * 1.5;
  for (let i = 0; i < 5; i++) {
    const nx = 48 + i * 38;
    px(ctx, nx + sway * 0.4, 50, 34, 24, '#1e3a8a');
    px(ctx, nx + 2 + sway * 0.4, 70, 30, 3, '#3b82f6');
    circlePx(ctx, nx + 17 + sway * 0.4, 62, 5, '#fef3c7');
    circlePx(ctx, nx + 17 + sway * 0.4, 62, 3, '#1e3a8a');
  }

  // Lanternas vermelhas brilhando
  const drawLantern = (lx: number, ly: number) => {
    const s = Math.sin(t * 1.6 + lx) * 1.6;
    ctx.save();
    ctx.globalAlpha = 0.14;
    circlePx(ctx, lx + s, ly + 10, 26, '#fb923c');
    ctx.restore();
    px(ctx, lx + s, ly - 2, 1, 4, '#1c1917');
    ellipsePx(ctx, lx + s, ly + 10, 9, 12, '#dc2626');
    ellipsePx(ctx, lx + s, ly + 10, 6, 8, '#f97316');
    px(ctx, lx - 5 + s, ly - 1, 10, 2, '#1c1917');
    px(ctx, lx - 5 + s, ly + 20, 10, 2, '#1c1917');
  };
  drawLantern(54, 74);
  drawLantern(236, 74);

  // Cozinheiro preparando caldo lá dentro
  px(ctx, 182, 86, 20, 24, '#f8fafc');
  circlePx(ctx, 192, 78, 8, '#f6c29b');
  px(ctx, 184, 71, 16, 4, '#ffffff');
  // Panela fumegante no balcão
  px(ctx, 174, 110, 26, 12, '#94a3b8');
  drawSteam(ctx, 187, 108, t, '#fef9c3', 24);

  // Balcão de madeira e rua molhada
  px(ctx, 44, 120, 200, 12, '#b45309');
  px(ctx, 44, 132, 200, 32, '#78350f');
  px(ctx, 0, 164, W, 36, '#1e293b');
  // Reflexos quentes na poça
  px(ctx, 46, 172, 24, 3, 'rgba(249,115,22,0.4)');
  px(ctx, 224, 172, 24, 3, 'rgba(249,115,22,0.4)');

  // Banquinho e lutador de kimono branco e faixa vermelha comendo lámen
  px(ctx, 106, 146, 4, 24, '#451a03');
  px(ctx, 128, 146, 4, 24, '#451a03');
  px(ctx, 102, 142, 34, 5, '#991b1b');

  // Corpo (kimono branco sem mangas + faixa preta)
  px(ctx, 108, 108, 22, 34, '#f8fafc');
  px(ctx, 108, 128, 22, 4, '#1c1917'); // faixa preta
  px(ctx, 120, 132, 4, 10, '#1c1917');
  // Cabeça e faixa vermelha esvoaçando
  circlePx(ctx, 119, 98, 9, '#f6c29b');
  px(ctx, 110, 89, 18, 7, '#451a03');
  px(ctx, 110, 93, 18, 3, '#dc2626');
  const bandWave = Math.sin(t * 3.5) * 2;
  px(ctx, 98, 94 + bandWave * 0.4, 12, 3, '#dc2626');
  px(ctx, 92, 97 + bandWave, 10, 3, '#b91c1c');
  // Olhos piscando
  if (Math.sin(t * 1.6) > 0.96) {
    px(ctx, 122, 98, 3, 1, '#1c1917');
  } else {
    px(ctx, 123, 97, 2, 3, '#1c1917');
  }

  // Braço levantando hashis com macarrão saindo da tigela
  const slurp = Math.sin(t * 2.2) * 3;
  px(ctx, 126, 112 - slurp * 0.4, 10, 5, '#f6c29b');
  px(ctx, 133, 106 - slurp, 16, 2, '#d97706'); // hashi
  // Tigela de lámen
  ellipsePx(ctx, 148, 116, 11, 5, '#dc2626');
  px(ctx, 139, 112, 18, 4, '#fef08a'); // caldo/macarrão
  px(ctx, 142, 106 - slurp * 0.5, 2, 7 + slurp * 0.5, '#fde047'); // fios subindo
  px(ctx, 145, 107 - slurp * 0.5, 2, 6 + slurp * 0.5, '#fde047');
  drawSteam(ctx, 148, 109, t + 0.8, '#ffffff', 16);
}

// ============================================================================
// 2. ROBÔ AZUL NA OFICINA TOMANDO CAFÉ COM CÃOZINHO ROBÔ
// ============================================================================
function renderRoboOficina(ctx: CanvasRenderingContext2D, t: number) {
  // Parede da oficina ensolarada
  px(ctx, 0, 0, W, 134, '#334155');
  // Painel perfurado de ferramentas
  px(ctx, 20, 26, 110, 56, '#475569');
  px(ctx, 22, 28, 106, 52, '#1e293b');
  // Chave inglesa, martelo, chave de fenda
  px(ctx, 34, 38, 4, 24, '#cbd5e1');
  px(ctx, 31, 36, 10, 5, '#94a3b8');
  px(ctx, 56, 38, 4, 24, '#78350f');
  px(ctx, 51, 36, 14, 7, '#64748b');
  px(ctx, 78, 38, 3, 22, '#f59e0b');
  px(ctx, 77, 56, 5, 10, '#ef4444');
  px(ctx, 100, 40, 20, 3, '#38bdf8');
  px(ctx, 100, 48, 16, 3, '#38bdf8');
  px(ctx, 100, 56, 18, 3, '#22c55e');

  // Janela grande com céu azul claro
  px(ctx, 188, 18, 112, 72, '#38bdf8');
  drawCloud(ctx, 220 + Math.sin(t * 0.3) * 10, 42, 0.7);
  px(ctx, 186, 16, 116, 4, '#cbd5e1');
  px(ctx, 186, 88, 116, 5, '#cbd5e1');
  px(ctx, 186, 16, 4, 75, '#cbd5e1');
  px(ctx, 298, 16, 4, 75, '#cbd5e1');
  px(ctx, 243, 18, 3, 72, '#cbd5e1');

  // Bancada de madeira
  px(ctx, 16, 102, 130, 10, '#b45309');
  px(ctx, 22, 112, 8, 40, '#78350f');
  px(ctx, 130, 112, 8, 40, '#78350f');
  // Tanque azul de energia / monitor piscando
  px(ctx, 32, 88, 16, 14, '#0284c7');
  px(ctx, 35, 92, 10, 6, '#e0f2fe');
  px(ctx, 39, 93, 2, 4, '#0284c7');
  px(ctx, 37, 94, 6, 2, '#0284c7');
  // Monitor verde de diagnóstico
  px(ctx, 84, 80, 32, 22, '#0f172a');
  px(ctx, 87, 83, 26, 16, '#064e3b');
  for (let i = 0; i < 6; i++) {
    const bh = 3 + Math.abs(Math.sin(t * 3 + i)) * 9;
    px(ctx, 89 + i * 4, 97 - bh, 3, bh, '#4ade80');
  }

  // Chão cinza claro de oficina
  px(ctx, 0, 134, W, 66, '#475569');
  px(ctx, 0, 134, W, 2, '#64748b');

  // Banquinho giratório e robô azul tomando café
  px(ctx, 174, 140, 4, 24, '#94a3b8');
  px(ctx, 160, 162, 32, 4, '#334155');
  px(ctx, 162, 136, 28, 6, '#dc2626');

  // Pernas e botas azuis grandes
  px(ctx, 164, 128, 10, 18, '#38bdf8');
  px(ctx, 176, 128, 10, 18, '#38bdf8');
  ellipsePx(ctx, 167, 148, 8, 5, '#1d4ed8');
  ellipsePx(ctx, 182, 148, 8, 5, '#1d4ed8');

  // Tronco
  px(ctx, 164, 108, 22, 22, '#1d4ed8');
  px(ctx, 167, 110, 16, 16, '#38bdf8');

  // Cabeça e capacete azul
  circlePx(ctx, 175, 96, 11, '#1d4ed8');
  ellipsePx(ctx, 175, 96, 8, 8, '#38bdf8');
  ellipsePx(ctx, 177, 98, 6.5, 5.5, '#f6c29b');
  px(ctx, 162, 92, 5, 8, '#0284c7'); // fone lateral
  px(ctx, 164, 94, 2, 4, '#f8fafc');
  // Olhos piscando
  if (Math.sin(t * 1.9) > 0.96) {
    px(ctx, 178, 97, 3, 1, '#0f172a');
  } else {
    px(ctx, 178, 95, 3, 4, '#0f172a');
    dot(ctx, 179, 96, '#ffffff');
  }

  // Braço erguendo caneca de café fumegante
  const lift = Math.max(0, Math.sin(t * 1.3)) * 5;
  px(ctx, 184, 112 - lift * 0.4, 10, 5, '#1d4ed8');
  px(ctx, 193, 106 - lift, 9, 9, '#f8fafc');
  px(ctx, 195, 106 - lift, 5, 2, '#451a03');
  px(ctx, 202, 108 - lift, 2, 4, '#f8fafc');
  drawSteam(ctx, 197, 104 - lift, t, '#ffffff', 16);

  // Almofada e cãozinho robô vermelho dormindo encolhido
  ellipsePx(ctx, 250, 160, 28, 8, '#1e3a8a');
  ellipsePx(ctx, 250, 158, 25, 6, '#3b82f6');
  const breath = Math.sin(t * 2.2) * 1;
  ellipsePx(ctx, 250, 148 + breath, 18, 9, '#dc2626');
  ellipsePx(ctx, 248, 149 + breath, 14, 6, '#f8fafc');
  circlePx(ctx, 234, 144 + breath, 8, '#dc2626');
  px(ctx, 230, 134 + breath, 5, 5, '#ef4444'); // orelhinha
  px(ctx, 229, 144 + breath, 3, 1, '#0f172a'); // olhinho fechado
  // Zzz flutuando
  const z = (t * 0.65) % 1;
  ctx.fillStyle = `rgba(248,250,252,${1 - z})`;
  ctx.fillRect(236 + z * 10, 130 - z * 16, 4, 1);
  ctx.fillRect(238 + z * 10, 131 - z * 16, 2, 1);
  ctx.fillRect(236 + z * 10, 132 - z * 16, 4, 1);
}

// ============================================================================
// 3. BOMBINHA BRANCA NO CHURRASCO DE QUINTAL
// ============================================================================
function renderBombinhaChurrasco(ctx: CanvasRenderingContext2D, t: number) {
  gradSkyDither(ctx, ['#38bdf8', '#7dd3fc', '#bae6fd', '#e0f2fe'], 0, 108);
  drawCloud(ctx, ((t * 4) % 360) - 25, 28, 0.9);
  drawCloud(ctx, ((t * 2.6 + 170) % 360) - 25, 48, 0.7);

  // Cerca de madeira do quintal
  px(ctx, 0, 82, W, 38, '#a16207');
  for (let x = 0; x < W; x += 14) {
    px(ctx, x, 78, 11, 42, '#ca8a04');
    px(ctx, x + 2, 74, 7, 5, '#ca8a04');
    px(ctx, x + 11, 82, 3, 38, '#713f12');
  }

  // Gramado ensolarado
  px(ctx, 0, 120, W, 80, '#22c55e');
  px(ctx, 0, 120, W, 8, '#4ade80');
  for (let i = 0; i < 36; i++) {
    px(ctx, (i * 23) % W, 132 + ((i * 19) % 60), 4, 2, '#16a34a');
  }

  // Mesinha de piquenique ao fundo com jarra de suco
  px(ctx, 212, 124, 74, 6, '#78350f');
  px(ctx, 222, 130, 5, 22, '#451a03');
  px(ctx, 270, 130, 5, 22, '#451a03');
  px(ctx, 228, 112, 10, 12, '#f97316'); // jarra
  px(ctx, 228, 110, 10, 2, '#fef3c7');
  px(ctx, 250, 118, 22, 6, '#f8fafc'); // prato

  // Churrasqueira redonda vermelha fumegante
  px(ctx, 136, 136, 3, 28, '#334155');
  px(ctx, 174, 136, 3, 28, '#334155');
  ellipsePx(ctx, 156, 132, 24, 10, '#dc2626');
  ellipsePx(ctx, 156, 128, 22, 6, '#1e293b'); // grelha
  // Espetinhos chiando!
  px(ctx, 144, 125, 10, 4, '#92400e');
  px(ctx, 158, 124, 12, 5, '#b45309');
  dot(ctx, 148, 126, '#fde047');
  dot(ctx, 163, 126, '#ef4444');
  // Fumaça gostosa subindo
  drawSteam(ctx, 156, 122, t, 'rgba(248,250,252,0.82)', 34);
  drawSteam(ctx, 148, 124, t + 0.5, 'rgba(226,232,240,0.65)', 28);

  // Personagem branco fofo de antena rosa assando churrasco
  const bob = Math.sin(t * 2.5) * 1.2;
  // Pernas e pés rosa
  px(ctx, 98, 148, 7, 12, '#1d4ed8');
  px(ctx, 109, 148, 7, 12, '#1d4ed8');
  ellipsePx(ctx, 100, 161, 6, 3.5, '#ec4899');
  ellipsePx(ctx, 113, 161, 6, 3.5, '#ec4899');
  // Corpo e avental branco listrado
  ellipsePx(ctx, 106, 136 + bob, 11, 13, '#1d4ed8');
  px(ctx, 99, 126 + bob, 14, 18, '#fef3c7'); // avental
  px(ctx, 102, 132 + bob, 8, 2, '#dc2626');
  // Capacete branco redondo + antena rosa
  circlePx(ctx, 106, 114 + bob, 13, '#f8fafc');
  ellipsePx(ctx, 106, 114 + bob, 10, 6, '#1e293b'); // visor
  px(ctx, 102, 111 + bob, 2, 5, '#38bdf8');
  px(ctx, 109, 111 + bob, 2, 5, '#38bdf8');
  // Antena com bolinha rosa
  px(ctx, 105, 94 + bob, 2, 8, '#94a3b8');
  circlePx(ctx, 106, 92 + bob, 4, '#ec4899');

  // Braço virando a espátula
  const flip = Math.sin(t * 3.8) * 3;
  px(ctx, 116, 130 + bob, 12, 4, '#f8fafc');
  circlePx(ctx, 128, 132 + bob, 3, '#ec4899');
  px(ctx, 128, 126 + flip, 14, 2, '#94a3b8');

  // Baldinho de gelo com bombinha descansando segura dentro
  px(ctx, 52, 146, 22, 16, '#0ea5e9');
  px(ctx, 50, 144, 26, 3, '#bae6fd');
  circlePx(ctx, 63, 140, 7, '#0f172a');
  px(ctx, 62, 131, 2, 4, '#eab308');
}

// ============================================================================
// 4. RATÃO ELÉTRICO DORMINDO NA VARANDA
// ============================================================================
function renderRatoEletricoVaranda(ctx: CanvasRenderingContext2D, t: number) {
  gradSkyDither(ctx, ['#38bdf8', '#7dd3fc', '#bae6fd', '#fef9c3'], 0, 108);
  circlePx(ctx, 268, 30, 14, '#fef08a');
  drawCloud(ctx, ((t * 3.8) % 360) - 25, 34, 0.85);

  // Colinas verdes suaves ao longe
  ellipsePx(ctx, 74, 118, 92, 34, '#22c55e');
  ellipsePx(ctx, 240, 122, 98, 36, '#16a34a');

  // Árvore de frutinhas à direita
  px(ctx, 266, 62, 18, 70, '#78350f');
  circlePx(ctx, 275, 48, 28, '#15803d');
  circlePx(ctx, 256, 56, 18, '#16a34a');
  circlePx(ctx, 270, 42, 3, '#ec4899');
  circlePx(ctx, 286, 54, 3, '#f59e0b');
  circlePx(ctx, 262, 60, 3, '#3b82f6');

  // Varanda de madeira ensolarada
  px(ctx, 0, 122, W, 78, '#b45309');
  px(ctx, 0, 122, W, 4, '#d97706');
  for (let x = 0; x < W; x += 28) px(ctx, x, 122, 2, 78, '#78350f');
  // Corrimão
  px(ctx, 0, 104, W, 5, '#fef3c7');
  for (let x = 14; x < W; x += 26) px(ctx, x, 109, 4, 13, '#d6c3a5');

  // Almofada grande vermelha e branca estilo esfera
  ellipsePx(ctx, 148, 158, 42, 14, '#dc2626');
  px(ctx, 106, 158, 84, 5, '#0f172a');
  ellipsePx(ctx, 148, 166, 38, 7, '#f8fafc');
  circlePx(ctx, 148, 160, 6, '#0f172a');
  circlePx(ctx, 148, 160, 3.5, '#f8fafc');

  // Criaturinha amarela elétrica dormindo feliz na almofada
  const breath = Math.sin(t * 2.1) * 1.4;
  ellipsePx(ctx, 146, 144 + breath, 22, 12, '#facc15');
  ellipsePx(ctx, 146, 141 + breath, 18, 8, '#fde047');
  // Listras marrons nas costas
  px(ctx, 140, 136 + breath, 10, 3, '#78350f');
  px(ctx, 152, 138 + breath, 8, 3, '#78350f');
  // Rabinho em raio!
  px(ctx, 168, 140 + breath, 8, 4, '#eab308');
  px(ctx, 174, 134 + breath, 8, 5, '#facc15');
  px(ctx, 178, 128 + breath, 9, 4, '#fde047');
  // Cabeça redonda e orelhas de ponta preta
  circlePx(ctx, 126, 136 + breath, 11, '#facc15');
  px(ctx, 114, 118 + breath, 6, 14, '#facc15');
  px(ctx, 114, 116 + breath, 6, 5, '#0f172a');
  px(ctx, 130, 118 + breath, 6, 14, '#facc15');
  px(ctx, 130, 116 + breath, 6, 5, '#0f172a');
  // Bochechas vermelhas e olhos fechados dormindo
  circlePx(ctx, 120, 139 + breath, 3.5, '#ef4444');
  circlePx(ctx, 132, 139 + breath, 3.5, '#ef4444');
  px(ctx, 121, 134 + breath, 3, 1, '#0f172a');
  px(ctx, 128, 134 + breath, 3, 1, '#0f172a');

  // Frasquinho vermelho de ketchup ao lado
  px(ctx, 210, 136, 12, 20, '#dc2626');
  px(ctx, 212, 132, 8, 4, '#f8fafc');
  px(ctx, 211, 144, 10, 6, '#fef9c3');

  // Boné vermelho descansando no corrimão
  ellipsePx(ctx, 56, 100, 12, 6, '#dc2626');
  px(ctx, 44, 101, 26, 3, '#f8fafc');
  px(ctx, 54, 96, 4, 3, '#22c55e');

  // Faíscas douradas de cochilo flutuando
  for (let i = 0; i < 4; i++) {
    const ph = (t * 0.9 + i * 0.25) % 1;
    const fx = 112 + i * 16 + Math.sin(t * 3 + i) * 4;
    const fy = 122 - ph * 34;
    px(ctx, fx - 1, fy, 3, 1, '#fef08a');
    px(ctx, fx, fy - 1, 1, 3, '#fef08a');
  }
}

// ============================================================================
// 5. MARSUPIAL LARANJA NA PRAIA COM MÁSCARA FLUTUANTE
// ============================================================================
function renderMarsupialPraia(ctx: CanvasRenderingContext2D, t: number) {
  gradSkyDither(ctx, ['#7c3aed', '#db2777', '#f97316', '#fde047'], 0, 106);
  circlePx(ctx, 210, 82, 22, '#fef08a');

  // Oceano e espuma
  px(ctx, 0, 106, W, 38, '#0284c7');
  for (let y = 110; y < 140; y += 6) {
    px(ctx, 185 - (y - 106), y, 50 + (y - 106) * 2, 1, '#fde047');
  }
  for (let x = 0; x < W; x++) {
    px(ctx, x, 140 + Math.sin(x * 0.05 + t * 2) * 2, 1, 62, '#fcd34d');
  }

  // Prancha de surf fincada na areia
  ellipsePx(ctx, 104, 128, 12, 34, '#0ea5e9');
  px(ctx, 102, 96, 4, 62, '#f8fafc');
  ellipsePx(ctx, 104, 118, 11, 4, '#f472b6');

  // Tocha tiki piscando
  px(ctx, 260, 106, 4, 46, '#78350f');
  px(ctx, 256, 104, 12, 8, '#92400e');
  const fl = Math.abs(Math.sin(t * 10)) * 5;
  circlePx(ctx, 262, 98 - fl * 0.4, 5 + fl * 0.2, '#f97316');
  circlePx(ctx, 262, 99 - fl * 0.3, 3, '#fde047');

  // Marsupial laranja sentado encostado na prancha comendo fruta
  const chew = Math.sin(t * 4) * 1;
  // Calça jeans e tênis vermelhos
  px(ctx, 122, 146, 22, 12, '#1d4ed8');
  ellipsePx(ctx, 146, 154, 8, 5, '#dc2626');
  ellipsePx(ctx, 124, 156, 8, 5, '#dc2626');
  // Tronco laranja
  ellipsePx(ctx, 126, 134, 12, 14, '#f97316');
  ellipsePx(ctx, 128, 136, 7, 9, '#fef3c7');
  // Cabeça e moicano
  circlePx(ctx, 126, 116 + chew * 0.3, 11, '#f97316');
  px(ctx, 118, 102, 14, 6, '#ea580c');
  ellipsePx(ctx, 135, 118, 7, 4.5, '#fef3c7'); // focinho
  px(ctx, 128, 113, 3, 4, '#15803d'); // olhos
  px(ctx, 120, 113, 3, 4, '#15803d');
  // Segurando fruta listrada vermelha e amarela
  circlePx(ctx, 142, 124 - chew, 6, '#f59e0b');
  px(ctx, 137, 122 - chew, 10, 3, '#dc2626');
  px(ctx, 141, 116 - chew, 2, 3, '#22c55e');

  // Máscara de madeira colorida boiando do lado em paz
  const my = 104 + Math.sin(t * 2.1) * 6;
  px(ctx, 178, my - 10, 4, 8, '#ef4444'); // pena
  px(ctx, 184, my - 12, 4, 10, '#22c55e'); // pena
  px(ctx, 190, my - 10, 4, 8, '#facc15'); // pena
  px(ctx, 176, my - 2, 20, 22, '#92400e');
  px(ctx, 179, my + 3, 5, 4, '#fef08a');
  px(ctx, 188, my + 3, 5, 4, '#fef08a');
  px(ctx, 180, my + 12, 12, 4, '#f8fafc');
}

// ============================================================================
// 6. CAÇADORA ESPACIAL NO MIRANTE DA NAVE
// ============================================================================
function renderCacadoraEspacial(ctx: CanvasRenderingContext2D, t: number) {
  // Espaço profundo com estrelas e planeta com anel
  px(ctx, 0, 0, W, 126, '#050816');
  drawStars(ctx, t, 116, 48);

  // Planeta lilás com anel girando suave
  const py = 56 + Math.sin(t * 0.5) * 2;
  ellipsePx(ctx, 212, py, 56, 12, 'rgba(167,139,250,0.45)');
  circlePx(ctx, 212, py, 28, '#6d28d9');
  ellipsePx(ctx, 208, py - 4, 24, 18, '#8b5cf6');
  ellipsePx(ctx, 212, py + 2, 56, 8, 'rgba(196,181,253,0.65)');

  // Estrutura curva da janela da nave
  px(ctx, 0, 0, W, 18, '#1e293b');
  px(ctx, 0, 116, W, 84, '#1e293b');
  px(ctx, 0, 18, 22, 100, '#0f172a');
  px(ctx, 298, 18, 22, 100, '#0f172a');
  px(ctx, 128, 18, 6, 100, '#334155');
  px(ctx, 22, 114, 276, 3, '#38bdf8'); // fita LED azul suave

  // Piso metálico da cabine
  px(ctx, 0, 138, W, 62, '#0f172a');
  for (let x = 0; x < W; x += 32) px(ctx, x, 138, 1, 62, '#1e293b');

  // Poltrona futurista confortável
  px(ctx, 64, 90, 48, 56, '#334155');
  px(ctx, 56, 118, 12, 34, '#475569');
  px(ctx, 108, 118, 12, 34, '#475569');
  px(ctx, 64, 144, 48, 10, '#1e293b');

  // Armadura laranja e vermelha descansando
  px(ctx, 78, 118, 22, 26, '#ea580c'); // peitoral
  ellipsePx(ctx, 74, 116, 9, 8, '#f59e0b'); // ombreira
  ellipsePx(ctx, 104, 116, 9, 8, '#f59e0b');
  px(ctx, 82, 124, 14, 6, '#22c55e'); // luz no peito
  // Pernas relaxadas
  px(ctx, 98, 134, 24, 8, '#dc2626');
  px(ctx, 118, 132, 12, 14, '#dc2626');
  // Cabeça loira com rabo de cavalo (sem capacete!)
  circlePx(ctx, 89, 104, 9, '#f6c29b');
  px(ctx, 80, 95, 18, 7, '#facc15');
  px(ctx, 74, 100, 8, 12, '#eab308');
  if (Math.sin(t * 1.7) > 0.96) {
    px(ctx, 92, 104, 3, 1, '#0f172a');
  } else {
    px(ctx, 93, 103, 2, 3, '#0284c7');
  }

  // Braço segurando caneca térmica brilhante
  const sip = Math.max(0, Math.sin(t * 1.2)) * 4;
  px(ctx, 98, 120 - sip * 0.4, 12, 5, '#ea580c');
  px(ctx, 110, 114 - sip, 8, 9, '#e2e8f0');
  px(ctx, 112, 116 - sip, 4, 4, '#2dd4bf');
  drawSteam(ctx, 114, 112 - sip, t, '#bae6fd', 14);

  // Mesinha lateral com o capacete vermelho/verde descansando
  px(ctx, 148, 134, 42, 6, '#475569');
  px(ctx, 166, 140, 6, 22, '#334155');
  circlePx(ctx, 169, 122, 11, '#dc2626');
  px(ctx, 161, 118, 16, 6, '#4ade80'); // visor
  px(ctx, 167, 114, 4, 12, '#4ade80');
}

// ============================================================================
// 7. DINOSSAURINHO VERDE REGANDO FLORES
// ============================================================================
function renderDinoJardim(ctx: CanvasRenderingContext2D, t: number) {
  gradSkyDither(ctx, ['#38bdf8', '#7dd3fc', '#bae6fd', '#fef9c3'], 0, 114);
  drawCloud(ctx, ((t * 4.5) % 360) - 25, 30, 0.95);
  drawCloud(ctx, ((t * 3 + 170) % 360) - 25, 56, 0.7);

  // Colinas estilo livrinho infantil
  ellipsePx(ctx, 64, 122, 82, 34, '#4ade80');
  ellipsePx(ctx, 250, 126, 90, 36, '#22c55e');
  px(ctx, 0, 124, W, 76, '#4ade80');
  px(ctx, 0, 152, W, 48, '#22c55e');

  // Ninho com ovinhos pintadinhos
  ellipsePx(ctx, 66, 152, 24, 9, '#b45309');
  ellipsePx(ctx, 66, 150, 20, 6, '#d97706');
  const drawEgg = (ex: number, ey: number, c: string) => {
    ellipsePx(ctx, ex, ey, 6, 8, '#f8fafc');
    circlePx(ctx, ex - 2, ey - 2, 2, c);
    circlePx(ctx, ex + 2, ey + 2, 1.8, c);
  };
  drawEgg(58, 144, '#22c55e');
  drawEgg(72, 145, '#ec4899');

  // Fileira de flores coloridas balançando
  const flowerColors = ['#ef4444', '#facc15', '#ec4899', '#a855f7'];
  for (let i = 0; i < 5; i++) {
    const fx = 186 + i * 24;
    const grow = 14 + Math.sin(t * 2 + i) * 2;
    px(ctx, fx, 156 - grow, 2, grow, '#15803d');
    circlePx(ctx, fx + 1, 154 - grow, 6, flowerColors[i % flowerColors.length]);
    circlePx(ctx, fx + 1, 154 - grow, 2.5, '#fef08a');
  }

  // Dinossaurinho verde de sela vermelha segurando regador
  const bob = Math.sin(t * 2.4) * 1.5;
  // Botinhas laranja
  ellipsePx(ctx, 128, 156, 7, 4, '#ea580c');
  ellipsePx(ctx, 144, 156, 7, 4, '#ea580c');
  // Corpo, barriguinha branca e sela vermelha
  ellipsePx(ctx, 134, 138 + bob, 14, 16, '#22c55e');
  ellipsePx(ctx, 139, 140 + bob, 9, 11, '#f8fafc');
  ellipsePx(ctx, 120, 134 + bob, 6, 5, '#dc2626'); // sela
  // Cabeça simpática com focinho grandinho
  circlePx(ctx, 136, 116 + bob, 10, '#22c55e');
  circlePx(ctx, 150, 116 + bob, 9.5, '#22c55e');
  ellipsePx(ctx, 144, 122 + bob, 9, 4, '#f8fafc');
  // Cristas vermelhas na nuca
  circlePx(ctx, 124, 114 + bob, 3, '#ef4444');
  circlePx(ctx, 122, 122 + bob, 3, '#ef4444');
  // Olhinho brilhante
  ellipsePx(ctx, 138, 110 + bob, 3.5, 5, '#f8fafc');
  px(ctx, 139, 108 + bob, 2, 5, '#0f172a');

  // Regador vermelho inclinado + gotinhas de água
  px(ctx, 152, 130 + bob, 14, 11, '#dc2626');
  px(ctx, 166, 128 + bob, 10, 3, '#ef4444');
  for (let i = 0; i < 6; i++) {
    const ph = (t * 2.2 + i * 0.18) % 1;
    const wx = 176 + ph * 34;
    const wy = 128 + ph * ph * 28;
    px(ctx, wx, wy, 2, 2, '#38bdf8');
  }
}

// ============================================================================
// 8. DOIS RIVAIS JOGANDO FLIPERAMA
// ============================================================================
function renderRivaisFliperama(ctx: CanvasRenderingContext2D, t: number) {
  px(ctx, 0, 0, W, 142, '#1e1b4b');
  px(ctx, 0, 142, W, 58, '#312e81');
  // Carpete retrô anos 90 com risquinhos coloridos
  for (let i = 0; i < 36; i++) {
    const cx = (i * 43) % W;
    const cy = 148 + ((i * 23) % 44);
    px(ctx, cx, cy, 4, 2, i % 3 === 0 ? '#ec4899' : i % 3 === 1 ? '#38bdf8' : '#facc15');
  }

  // Máquinas de fliperama alinhadas
  const drawCabinet = (cx: number, color: string, screenColor: string) => {
    px(ctx, cx, 42, 54, 112, '#0f172a');
    px(ctx, cx + 4, 46, 46, 14, color); // marquee iluminado
    px(ctx, cx + 8, 66, 38, 30, '#020617');
    px(ctx, cx + 10, 68, 34, 26, screenColor);
    px(ctx, cx + 2, 102, 50, 12, '#334155'); // controles
    dot(ctx, cx + 16, 105, '#ef4444');
    dot(ctx, cx + 34, 105, '#3b82f6');
    px(ctx, cx + 22, 124, 10, 14, '#1e293b'); // moedeiro
    dot(ctx, cx + 26, 128, '#f97316');
  };
  const flash = Math.floor(t * 3) % 2 === 0 ? '#38bdf8' : '#a855f7';
  drawCabinet(26, '#ec4899', '#1e293b');
  drawCabinet(128, '#facc15', flash);
  drawCabinet(236, '#38bdf8', '#064e3b');

  // Faísca de tela iluminando os dois lutadores jogando juntos
  ctx.save();
  ctx.globalAlpha = 0.14;
  circlePx(ctx, 154, 96, 48, flash);
  ctx.restore();

  // Lutador 1 (kimono branco + faixa vermelha)
  const j1 = Math.sin(t * 8) * 1.2;
  px(ctx, 118, 122, 18, 34, '#f8fafc');
  px(ctx, 118, 142, 18, 3, '#0f172a');
  circlePx(ctx, 127, 112 + j1, 9, '#f6c29b');
  px(ctx, 118, 103 + j1, 18, 6, '#451a03');
  px(ctx, 118, 107 + j1, 18, 2, '#dc2626');
  px(ctx, 134, 122, 10, 4, '#f6c29b');

  // Lutador 2 (kimono vermelho + cabelo loiro)
  const j2 = Math.cos(t * 8.5) * 1.2;
  px(ctx, 174, 122, 18, 34, '#dc2626');
  px(ctx, 174, 142, 18, 3, '#0f172a');
  circlePx(ctx, 183, 112 + j2, 9, '#f6c29b');
  px(ctx, 174, 102 + j2, 18, 7, '#facc15');
  px(ctx, 166, 122, 10, 4, '#f6c29b');
}

// ============================================================================
// 9. CORRIDA DANDO PAUSA NO LAVA-JATO
// ============================================================================
function renderKartLavaJato(ctx: CanvasRenderingContext2D, t: number) {
  gradSkyDither(ctx, ['#38bdf8', '#7dd3fc', '#bae6fd'], 0, 112);
  drawCloud(ctx, ((t * 5) % 360) - 25, 28, 0.9);

  // Banner quadriculado de corrida
  for (let i = 0; i < 16; i++) {
    px(ctx, i * 20, 48, 20, 6, i % 2 === 0 ? '#0f172a' : '#f8fafc');
    px(ctx, i * 20, 54, 20, 6, i % 2 === 1 ? '#0f172a' : '#f8fafc');
  }
  px(ctx, 10, 48, 6, 98, '#64748b');
  px(ctx, 304, 48, 6, 98, '#64748b');

  // Chão cinza molhado do lava-jato
  px(ctx, 0, 124, W, 76, '#64748b');
  px(ctx, 0, 124, W, 4, '#94a3b8');
  ellipsePx(ctx, 160, 162, 68, 12, 'rgba(186,230,253,0.5)');

  // Pilha de pneus sobressalentes
  for (let i = 0; i < 3; i++) {
    ellipsePx(ctx, 46, 148 - i * 10, 16, 6, '#0f172a');
    ellipsePx(ctx, 46, 146 - i * 10, 12, 3, '#334155');
  }

  // Kart vermelho brilhando sendo lavado
  px(ctx, 118, 134, 78, 16, '#dc2626');
  px(ctx, 128, 124, 38, 12, '#ef4444');
  px(ctx, 136, 120, 16, 6, '#0f172a'); // assento
  px(ctx, 178, 120, 10, 14, '#334155'); // volante
  // Rodas
  circlePx(ctx, 132, 150, 10, '#0f172a');
  circlePx(ctx, 132, 150, 5, '#cbd5e1');
  circlePx(ctx, 182, 150, 10, '#0f172a');
  circlePx(ctx, 182, 150, 5, '#cbd5e1');
  // Escapamento dourado
  px(ctx, 108, 128, 12, 6, '#94a3b8');

  // Piloto de boné vermelho segurando mangueira de água
  const bob = Math.sin(t * 3) * 1;
  px(ctx, 84, 122, 14, 24, '#1d4ed8');
  circlePx(ctx, 91, 112 + bob, 8, '#f6c29b');
  ellipsePx(ctx, 91, 105 + bob, 9, 4.5, '#dc2626');
  px(ctx, 92, 106 + bob, 8, 3, '#dc2626');
  px(ctx, 94, 114 + bob, 6, 2, '#451a03'); // bigode
  // Mangueira espirrando água com sabão
  for (let i = 0; i < 12; i++) {
    const ph = (t * 2.5 + i * 0.1) % 1;
    const wx = 102 + ph * 46;
    const wy = 128 - Math.sin(ph * Math.PI) * 12;
    circlePx(ctx, wx, wy, 1.5, '#e0f2fe');
  }

  // Piloto de boné verde polindo a taça dourada!
  px(ctx, 232, 118, 14, 28, '#1d4ed8');
  circlePx(ctx, 239, 107, 8, '#f6c29b');
  ellipsePx(ctx, 239, 100, 9, 4.5, '#16a34a');
  px(ctx, 240, 101, 8, 3, '#16a34a');
  px(ctx, 242, 109, 6, 2, '#451a03');
  // Troféu dourado brilhando
  px(ctx, 256, 126, 16, 12, '#facc15');
  px(ctx, 262, 138, 4, 8, '#eab308');
  px(ctx, 256, 146, 16, 4, '#ca8a04');
  if (Math.sin(t * 5) > 0.3) {
    px(ctx, 260, 122, 7, 1, '#ffffff');
    px(ctx, 263, 119, 1, 7, '#ffffff');
  }

  // Bolhas de sabão subindo do kart
  for (let i = 0; i < 10; i++) {
    const ph = (t * 0.6 + i * 0.11) % 1;
    const bx = 124 + (i * 9) % 72 + Math.sin(t * 2 + i) * 5;
    const by = 136 - ph * 68;
    circlePx(ctx, bx, by, 2 + (i % 2), 'rgba(224,242,254,0.85)');
  }
}

// ============================================================================
// 10. CAÇADOR LENDO NA BIBLIOTECA À LUZ DE VELAS
// ============================================================================
function renderCacadorBiblioteca(ctx: CanvasRenderingContext2D, t: number) {
  // Parede escura de pedra com estantes de livros
  px(ctx, 0, 0, W, 142, '#1c1917');
  px(ctx, 0, 142, W, 58, '#451a03');
  for (let y = 142; y < H; y += 10) px(ctx, 0, y, W, 1, '#29150c');

  // Estantes coloridas com livros antigos
  const drawShelf = (sx: number) => {
    px(ctx, sx, 22, 76, 120, '#3f220f');
    const bookColors = ['#7f1d1d', '#1e3a8a', '#14532d', '#78350f', '#581c87'];
    for (let r = 0; r < 5; r++) {
      const sy = 28 + r * 22;
      px(ctx, sx + 4, sy + 16, 68, 3, '#29150c');
      for (let b = 0; b < 9; b++) {
        const bh = 12 + ((b + r) % 4);
        px(ctx, sx + 6 + b * 7, sy + 16 - bh, 5, bh, bookColors[(b * 3 + r) % bookColors.length]);
        dot(ctx, sx + 8 + b * 7, sy + 19 - bh, '#fde047');
      }
    }
  };
  drawShelf(14);
  drawShelf(230);

  // Janela gótica com lua cheia e nuvens
  px(ctx, 118, 18, 84, 92, '#0f172a');
  ellipsePx(ctx, 160, 18, 42, 16, '#0f172a');
  drawStars(ctx, t, 88, 16);
  circlePx(ctx, 160, 42, 15, '#fef9c3');
  circlePx(ctx, 160, 42, 12, '#fef08a');
  drawCloud(ctx, 142 + Math.sin(t * 0.4) * 14, 54, 0.5, '#cbd5e1', '#64748b', '#334155');
  px(ctx, 159, 12, 2, 98, '#292524');
  px(ctx, 118, 62, 84, 2, '#292524');

  // Morceguinho dormindo pendurado de cabeça pra baixo na estante!
  ellipsePx(ctx, 260, 26, 6, 4, '#0f172a');
  px(ctx, 254, 24, 12, 3, '#1e293b');
  dot(ctx, 258, 28, '#fef08a');
  dot(ctx, 262, 28, '#fef08a');

  // Candelabro quente piscando suave
  const fl = Math.sin(t * 9) * 1.5;
  px(ctx, 102, 102, 4, 42, '#eab308');
  px(ctx, 94, 108, 20, 3, '#ca8a04');
  px(ctx, 94, 100, 3, 8, '#fef3c7');
  px(ctx, 111, 100, 3, 8, '#fef3c7');
  ctx.save();
  ctx.globalAlpha = 0.14;
  circlePx(ctx, 104, 96, 36 + fl * 2, '#f59e0b');
  ctx.restore();
  circlePx(ctx, 95, 96, 2.5, '#fde047');
  circlePx(ctx, 112, 96, 2.5, '#fde047');

  // Poltrona de veludo vermelho
  px(ctx, 134, 94, 56, 56, '#7f1d1d');
  px(ctx, 128, 122, 12, 34, '#991b1b');
  px(ctx, 184, 122, 12, 34, '#991b1b');
  px(ctx, 134, 146, 56, 8, '#450a0a');

  // Caçador relaxando lendo um livrão antigo
  px(ctx, 146, 114, 32, 32, '#78350f'); // capa de couro marrom
  px(ctx, 152, 120, 20, 24, '#334155');
  circlePx(ctx, 162, 102, 9, '#f6c29b');
  px(ctx, 152, 92, 20, 7, '#451a03'); // cabelo
  // Olhos lendo devagar
  const eyeX = 162 + Math.sin(t * 1.1) * 1.2;
  px(ctx, eyeX - 3, 102, 2, 2, '#0f172a');
  px(ctx, eyeX + 2, 102, 2, 2, '#0f172a');
  // Livro aberto nas mãos
  px(ctx, 146, 122, 16, 12, '#fef3c7');
  px(ctx, 162, 122, 16, 12, '#e5d5b7');
  px(ctx, 161, 121, 2, 14, '#451a03');
  px(ctx, 149, 126, 10, 1, '#78350f');
  px(ctx, 165, 126, 10, 1, '#78350f');

  // Chicote enrolado em paz no braço da poltrona
  ellipsePx(ctx, 190, 120, 6, 4, '#b45309');
  ellipsePx(ctx, 190, 119, 4, 2, '#1c1917');

  // Mesinha com xícara de chá fumegante
  px(ctx, 202, 134, 24, 5, '#5c3317');
  px(ctx, 212, 139, 4, 20, '#3f220f');
  px(ctx, 210, 126, 8, 8, '#f8fafc');
  drawSteam(ctx, 214, 124, t, 'rgba(255,255,255,0.72)', 16);
}

export function renderExtraPixelScene(
  ctx: CanvasRenderingContext2D,
  sceneId: ExtraPixelSceneId,
  t: number
): void {
  switch (sceneId) {
    case 'lutador_lamen':
      renderLutadorLamen(ctx, t);
      break;
    case 'robo_oficina':
      renderRoboOficina(ctx, t);
      break;
    case 'bombinha_churrasco':
      renderBombinhaChurrasco(ctx, t);
      break;
    case 'rato_eletrico_varanda':
      renderRatoEletricoVaranda(ctx, t);
      break;
    case 'marsupial_praia':
      renderMarsupialPraia(ctx, t);
      break;
    case 'cacadora_espacial':
      renderCacadoraEspacial(ctx, t);
      break;
    case 'dino_jardim':
      renderDinoJardim(ctx, t);
      break;
    case 'rivais_fliperama':
      renderRivaisFliperama(ctx, t);
      break;
    case 'kart_lava_jato':
      renderKartLavaJato(ctx, t);
      break;
    case 'cacador_biblioteca':
      renderCacadorBiblioteca(ctx, t);
      break;
  }
}
