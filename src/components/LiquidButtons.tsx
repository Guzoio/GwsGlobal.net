import React, { useState, useRef, useCallback, useEffect } from 'react';
import { FileDown, Download, Check } from 'lucide-react';

const PROGRESSO_LIQUIDO_CLASSES = [
  'translate-y-full rounded-t-2xl',
  'translate-y-[95%] rounded-t-2xl',
  'translate-y-[90%] rounded-t-2xl',
  'translate-y-[85%] rounded-t-2xl',
  'translate-y-[80%] rounded-t-2xl',
  'translate-y-[75%] rounded-t-xl',
  'translate-y-[70%] rounded-t-xl',
  'translate-y-[65%] rounded-t-xl',
  'translate-y-[60%] rounded-t-xl',
  'translate-y-[55%] rounded-t-xl',
  'translate-y-[50%] rounded-t-xl',
  'translate-y-[45%] rounded-t-xl',
  'translate-y-[40%] rounded-t-xl',
  'translate-y-[35%] rounded-t-xl',
  'translate-y-[30%] rounded-t-xl',
  'translate-y-[25%] rounded-t-lg',
  'translate-y-[20%] rounded-t-lg',
  'translate-y-[15%] rounded-t-lg',
  'translate-y-[10%] rounded-t-md',
  'translate-y-[5%] rounded-t-sm',
  'translate-y-0 rounded-none',
] as const;

export function obterClasseLiquidProgresso(progresso: number): string {
  const clamped = Math.max(0, Math.min(100, progresso));
  const idx = Math.min(PROGRESSO_LIQUIDO_CLASSES.length - 1, Math.round(clamped / 5));
  return PROGRESSO_LIQUIDO_CLASSES[idx];
}

/**
 * Camada de preenchimento líquido de baixo para cima usada nos botões de acompanhamento,
 * filtros e botões de ação em todo o sistema.
 */
export const LiquidButtonFill: React.FC<{
  ativo?: boolean;
  hoverFill?: boolean;
  fillClass: string;
}> = ({ ativo = false, hoverFill = false, fillClass }) => (
  <span
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
  >
    <span
      className={`absolute inset-0 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${fillClass} ${
        ativo
          ? 'translate-y-0 rounded-none'
          : hoverFill
          ? 'translate-y-full rounded-t-2xl group-hover:translate-y-0 group-hover:rounded-none group-active:translate-y-0 group-active:rounded-none'
          : 'translate-y-full rounded-t-2xl'
      }`}
    />
  </span>
);

interface LiquidDownloadButtonProps {
  onClick: () => void;
  progresso: number | null;
  disabled?: boolean;
  label: string;
  loadingLabel?: string;
  doneLabel?: string;
  title?: string;
  className?: string;
  icon?: 'file' | 'download';
}

/**
 * Botão padrão de download/instalação do sistema com barra de progresso líquida
 * (mesmo design visual do botão BAIXAR PDF).
 */
export const LiquidDownloadButton: React.FC<LiquidDownloadButtonProps> = ({
  onClick,
  progresso,
  disabled = false,
  label,
  loadingLabel = 'BAIXANDO',
  doneLabel = 'BAIXADO!',
  title,
  className = '',
  icon = 'file',
}) => {
  const estaBaixando = progresso !== null;
  const IconComp = icon === 'download' ? Download : FileDown;

  return (
    <button
      type="button"
      data-liquid-custom="true"
      onClick={onClick}
      disabled={disabled || estaBaixando}
      title={
        estaBaixando
          ? `${loadingLabel} (${progresso}%)`
          : title || label
      }
      className={`relative overflow-hidden min-w-[138px] justify-center px-4 py-2 text-xs font-bold rounded-md transition-all duration-200 flex items-center gap-1.5 uppercase tracking-wider border whitespace-nowrap active:scale-[0.98] ${
        estaBaixando
          ? `cursor-wait bg-amber-100 dark:bg-slate-800 border-amber-400 dark:border-amber-500/70 ${
              progresso >= 55 ? 'text-slate-950' : 'text-slate-950 dark:text-amber-200'
            }`
          : 'cursor-pointer bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-400 disabled:opacity-50 disabled:cursor-not-allowed'
      } ${className}`}
    >
      {estaBaixando && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
        >
          <span
            className={`absolute inset-0 transition-all duration-300 ease-out ${
              progresso >= 100
                ? 'bg-emerald-400 dark:bg-emerald-400'
                : 'bg-amber-400 dark:bg-amber-400'
            } ${obterClasseLiquidProgresso(progresso)}`}
          />
        </span>
      )}

      <span className="relative z-10 flex items-center justify-center gap-1.5 tabular-nums">
        {!estaBaixando ? (
          <>
            <IconComp className="w-3.5 h-3.5 shrink-0" />
            <span>{label}</span>
          </>
        ) : progresso >= 100 ? (
          <>
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>{doneLabel}</span>
          </>
        ) : (
          <>
            <IconComp className="w-3.5 h-3.5 shrink-0 animate-bounce" />
            <span>
              {loadingLabel} {progresso}%
            </span>
          </>
        )}
      </span>
    </button>
  );
};

/**
 * Hook para controlar o progresso líquido de qualquer operação de download/exportação,
 * aceitando atualizações reais (ex: JSZip / geração multi-página) ou avançando suavemente
 * até 100% durante a geração do arquivo.
 */
export function useLiquidDownloadProgress() {
  const [progresso, setProgresso] = useState<number | null>(null);
  const resetTimerRef = useRef<number | null>(null);
  const autoTickRef = useRef<number | null>(null);

  const limparTimers = useCallback(() => {
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    if (autoTickRef.current !== null) {
      window.clearInterval(autoTickRef.current);
      autoTickRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => limparTimers();
  }, [limparTimers]);

  const executarComProgresso = useCallback(
    async <T,>(
      tarefa: (definirProgresso: (pct: number) => void) => Promise<T>
    ): Promise<T | undefined> => {
      if (progresso !== null) return undefined;

      limparTimers();
      setProgresso(8);

      let progressoManualRecebido = false;
      const definirProgresso = (pct: number) => {
        progressoManualRecebido = true;
        const clamped = Math.max(2, Math.min(98, Math.round(pct)));
        setProgresso(prev => (prev === null ? clamped : Math.max(prev, clamped)));
      };

      // Avança suavemente caso a tarefa seja rápida ou não envie passos intermediários
      autoTickRef.current = window.setInterval(() => {
        if (progressoManualRecebido) return;
        setProgresso(prev => {
          if (prev === null) return null;
          if (prev >= 88) return prev;
          const passo = prev < 45 ? 14 : prev < 75 ? 9 : 4;
          return Math.min(88, prev + passo);
        });
      }, 65);

      try {
        // Pequeno respiro para o navegador pintar o início da subida do líquido
        await new Promise(resolve => window.setTimeout(resolve, 40));
        const resultado = await tarefa(definirProgresso);

        if (autoTickRef.current !== null) {
          window.clearInterval(autoTickRef.current);
          autoTickRef.current = null;
        }

        // Garante que o líquido chegue visivelmente a 100% mesmo em downloads instantâneos
        setProgresso(prev => (prev !== null && prev < 92 ? 92 : prev));
        await new Promise(resolve => window.setTimeout(resolve, 90));
        setProgresso(100);

        resetTimerRef.current = window.setTimeout(() => {
          setProgresso(null);
          resetTimerRef.current = null;
        }, 850);

        return resultado;
      } catch (err) {
        limparTimers();
        setProgresso(null);
        throw err;
      }
    },
    [progresso, limparTimers]
  );

  return {
    progresso,
    estaBaixando: progresso !== null,
    executarComProgresso,
  };
}

interface MagneticButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  liquidFillClass?: string;
  forcaX?: number;
  forcaY?: number;
}

/**
 * Botão com efeito imã no cursor do mouse e preenchimento líquido de baixo para cima.
 */
export const MagneticButton: React.FC<MagneticButtonProps> = ({
  children,
  className = '',
  liquidFillClass = 'bg-white/15',
  forcaX = 12,
  forcaY = 8,
  onMouseMove,
  onMouseLeave,
  ...props
}) => {
  const areaRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const contentRef = useRef<HTMLSpanElement | null>(null);

  const aplicarPosicao = useCallback((x: number, y: number, instantaneo: boolean) => {
    const btn = buttonRef.current;
    const content = contentRef.current;
    if (!btn || !content) return;

    const transition = instantaneo
      ? 'transform 90ms cubic-bezier(0.22, 1, 0.36, 1)'
      : 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)';

    btn.style.transition = transition;
    btn.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;

    content.style.transition = transition;
    content.style.transform = `translate3d(${(x * 0.35).toFixed(2)}px, ${(y * 0.35).toFixed(2)}px, 0)`;
  }, []);

  const handleAreaMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const area = areaRef.current;
    if (!area) return;
    const rect = area.getBoundingClientRect();
    const relX = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const relY = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);

    const clampedX = Math.max(-1, Math.min(1, relX)) * forcaX;
    const clampedY = Math.max(-1, Math.min(1, relY)) * forcaY;
    aplicarPosicao(clampedX, clampedY, true);
  };

  const handleAreaMouseLeave = () => {
    aplicarPosicao(0, 0, false);
  };

  return (
    <div
      ref={areaRef}
      onMouseMove={handleAreaMouseMove}
      onMouseLeave={handleAreaMouseLeave}
      className="relative inline-flex p-2 -m-2 shrink-0"
    >
      <button
        ref={buttonRef}
        data-liquid-custom="true"
        onMouseMove={onMouseMove}
        onMouseLeave={onMouseLeave}
        className={`group relative overflow-hidden active:scale-95 ${className}`}
        {...props}
      >
        <LiquidButtonFill hoverFill fillClass={liquidFillClass} />
        <span
          ref={contentRef}
          className="relative z-10 inline-flex items-center justify-center gap-2 pointer-events-none"
        >
          {children}
        </span>
      </button>
    </div>
  );
};

