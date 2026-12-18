import React, { useEffect, useRef } from 'react';
import oficinaMaquinaImg from '../assets/images/hd_oficina_maquina_1797616083363.jpg';
import {
  MachineRepairSimulation,
  SCENE_H,
  SCENE_W,
} from '../utils/machineRepairScene';

/**
 * Palco autônomo em pixel art de alta resolução (16:9):
 * dois mecânicos tentando consertar uma máquina industrial em loop infinito —
 * consertam um defeito e imediatamente outro quebra.
 */
export const PixelWorldTheater: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sim = new MachineRepairSimulation();
    const bgImg = new Image();
    let imagemPronta = false;
    let ativo = true;

    bgImg.decoding = 'async';
    bgImg.onload = () => {
      if (!ativo) return;
      imagemPronta = true;
    };
    bgImg.src = oficinaMaquinaImg;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let ultimoTimestamp = performance.now();
    let rafId = 0;

    const desenharQuadro = (agora: number) => {
      const dt = Math.min(0.05, Math.max(0, (agora - ultimoTimestamp) / 1000));
      ultimoTimestamp = agora;

      if (imagemPronta) {
        sim.update(dt, reducedMotion);
        sim.render(ctx, bgImg);
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, SCENE_W, SCENE_H);
      }

      rafId = window.requestAnimationFrame(desenharQuadro);
    };

    rafId = window.requestAnimationFrame(desenharQuadro);

    return () => {
      ativo = false;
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
      <div className="w-full aspect-video rounded-lg overflow-hidden border border-slate-300/70 dark:border-slate-700/80 bg-slate-900 shadow-xs">
        <canvas
          ref={canvasRef}
          width={SCENE_W}
          height={SCENE_H}
          className="w-full h-full block"
        />
      </div>
    </div>
  );
};
