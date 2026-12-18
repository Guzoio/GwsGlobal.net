import React, { useEffect, useRef } from 'react';
import {
  CANVAS_W,
  CANVAS_H,
  PIXEL_SCENE_IDS,
  PixelSceneId,
  renderPixelScene,
} from '../utils/pixelScenes';

const DISPLAY_SCALE = 2;

function criarBaralhoAleatorio(evitarId?: PixelSceneId): PixelSceneId[] {
  const copia = [...PIXEL_SCENE_IDS];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  if (evitarId && copia.length > 1 && copia[0] === evitarId) {
    const idxTroca = 1 + Math.floor(Math.random() * (copia.length - 1));
    [copia[0], copia[idxTroca]] = [copia[idxTroca], copia[0]];
  }
  return copia;
}

function duracaoAleatoriaSegundos(): number {
  return 11 + Math.random() * 4.5;
}

/**
 * Palco autônomo em pixel art de alta definição (320x200 px) posicionado
 * junto ao rodapé, alternando cenas aleatórias continuamente sem controle manual.
 */
export const PixelWorldTheater: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bufferA = document.createElement('canvas');
    bufferA.width = CANVAS_W;
    bufferA.height = CANVAS_H;
    const ctxA = bufferA.getContext('2d');

    const bufferB = document.createElement('canvas');
    bufferB.width = CANVAS_W;
    bufferB.height = CANVAS_H;
    const ctxB = bufferB.getContext('2d');

    const bufferMix = document.createElement('canvas');
    bufferMix.width = CANVAS_W;
    bufferMix.height = CANVAS_H;
    const ctxMix = bufferMix.getContext('2d');

    if (!ctxA || !ctxB || !ctxMix) return;

    ctx.imageSmoothingEnabled = false;
    ctxA.imageSmoothingEnabled = false;
    ctxB.imageSmoothingEnabled = false;
    ctxMix.imageSmoothingEnabled = false;

    const mediaReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let fila = criarBaralhoAleatorio();
    let cenaAtual: PixelSceneId = fila.shift() || 'futebol';
    let cenaAnterior: PixelSceneId = cenaAtual;
    let emTransicao = false;
    let progressoTransicao = 0;
    const DURACAO_TRANSICAO = 0.85;

    let tempoCenaAtual = 0;
    let duracaoAtual = duracaoAleatoriaSegundos();
    let ultimoTimestamp = performance.now();
    let tempoTotal = Math.random() * 10;
    let rafId = 0;

    // Blocos finos 4x4 para transição orgânica em alta densidade
    const BLOCK = 4;
    const cols = Math.ceil(CANVAS_W / BLOCK);
    const rows = Math.ceil(CANVAS_H / BLOCK);
    const blocos: Array<{ c: number; r: number; threshold: number }> = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wave = (c / cols) * 0.55 + (r / rows) * 0.25;
        const noise = (((c * 37 + r * 17) % 23) / 23) * 0.2;
        blocos.push({ c, r, threshold: wave + noise });
      }
    }

    const sortearProximaCena = () => {
      if (fila.length === 0) {
        fila = criarBaralhoAleatorio(cenaAtual);
      }
      cenaAnterior = cenaAtual;
      cenaAtual = fila.shift() || 'praia';
      emTransicao = true;
      progressoTransicao = 0;
      tempoCenaAtual = 0;
      duracaoAtual = duracaoAleatoriaSegundos();
    };

    const apresentarBuffer = () => {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        bufferMix,
        0,
        0,
        CANVAS_W,
        CANVAS_H,
        0,
        0,
        CANVAS_W * DISPLAY_SCALE,
        CANVAS_H * DISPLAY_SCALE
      );
    };

    const desenharQuadro = (agora: number) => {
      const dt = Math.min(0.05, Math.max(0, (agora - ultimoTimestamp) / 1000));
      ultimoTimestamp = agora;

      const passo = mediaReducedMotion ? 0 : dt;
      tempoTotal += passo;
      tempoCenaAtual += dt;

      if (tempoCenaAtual >= duracaoAtual) {
        sortearProximaCena();
      }

      if (emTransicao) {
        progressoTransicao += dt / DURACAO_TRANSICAO;
        if (progressoTransicao >= 1) {
          emTransicao = false;
          progressoTransicao = 1;
        }
      }

      if (!emTransicao) {
        renderPixelScene(ctxMix, cenaAtual, tempoTotal);
      } else {
        renderPixelScene(ctxA, cenaAnterior, tempoTotal);
        renderPixelScene(ctxB, cenaAtual, tempoTotal);

        ctxMix.drawImage(bufferA, 0, 0);
        for (let i = 0; i < blocos.length; i++) {
          const b = blocos[i];
          if (progressoTransicao >= b.threshold) {
            const sx = b.c * BLOCK;
            const sy = b.r * BLOCK;
            const sw = Math.min(BLOCK, CANVAS_W - sx);
            const sh = Math.min(BLOCK, CANVAS_H - sy);
            ctxMix.drawImage(bufferB, sx, sy, sw, sh, sx, sy, sw, sh);
          }
        }
      }

      apresentarBuffer();
      rafId = window.requestAnimationFrame(desenharQuadro);
    };

    renderPixelScene(ctxMix, cenaAtual, tempoTotal);
    apresentarBuffer();
    rafId = window.requestAnimationFrame(desenharQuadro);

    return () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  return (
    <div
      className="w-full mt-auto pt-3 flex items-end justify-center pointer-events-none select-none"
      aria-hidden="true"
    >
      <canvas
        ref={canvasRef}
        width={CANVAS_W * DISPLAY_SCALE}
        height={CANVAS_H * DISPLAY_SCALE}
        className="w-full aspect-[16/10] rounded-lg block"
      />
    </div>
  );
};
