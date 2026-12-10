import React from 'react';
import { Loader2, Landmark } from 'lucide-react';
import { CapagEnte } from '../types';
import { obterSemaforoCapag, SemaforoCapagCor } from '../utils/capagHelper';

interface SemaforoLuzesProps {
  cor: SemaforoCapagCor;
  compacto?: boolean;
}

/**
 * Semáforo visual de 3 luzes (Verde = A+/A, Amarelo = B+/B, Vermelho = C/D)
 */
export const SemaforoLuzes: React.FC<SemaforoLuzesProps> = ({ cor, compacto = false }) => {
  const tamanhoBolinha = compacto ? 'w-2.5 h-2.5' : 'w-3 h-3';

  return (
    <span
      className={`inline-flex items-center ${compacto ? 'gap-1 px-1.5 py-0.5' : 'gap-1.5 px-2 py-1'} rounded-full bg-slate-900 dark:bg-slate-950 border border-slate-700 shrink-0`}
      aria-label={`Sinal CAPAG: ${cor}`}
    >
      <span
        title="Verde: Nota A+ ou A (Boa Pagadora)"
        className={`${tamanhoBolinha} rounded-full transition-all duration-150 ${
          cor === 'verde'
            ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.95)] scale-110'
            : 'bg-emerald-950/80 opacity-35'
        }`}
      />
      <span
        title="Amarelo: Nota B+ ou B (Atenção Moderada)"
        className={`${tamanhoBolinha} rounded-full transition-all duration-150 ${
          cor === 'amarelo'
            ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.95)] scale-110'
            : 'bg-amber-950/80 opacity-35'
        }`}
      />
      <span
        title="Vermelho: Nota C ou D (Risco Alto / Crítico)"
        className={`${tamanhoBolinha} rounded-full transition-all duration-150 ${
          cor === 'vermelho'
            ? 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.95)] scale-110'
            : 'bg-rose-950/80 opacity-35'
        }`}
      />
    </span>
  );
};

interface SemaforoInputBadgeProps {
  carregando: boolean;
  ente: CapagEnte | null;
}

/**
 * Indicador compacto exibido dentro do campo de texto enquanto o usuário digita o município
 */
export const SemaforoInputBadge: React.FC<SemaforoInputBadgeProps> = ({
  carregando,
  ente,
}) => {
  if (carregando) {
    return (
      <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
        <span className="hidden sm:inline">CAPAG...</span>
      </div>
    );
  }

  if (!ente) return null;

  const semaforo = obterSemaforoCapag(ente.capag);

  return (
    <div className="flex items-center gap-1.5">
      <SemaforoLuzes cor={semaforo.cor} compacto />
      <span
        className={`px-1.5 py-0.5 rounded text-[10px] font-black border leading-none ${semaforo.badgeSolidClasses}`}
        title={semaforo.tituloSinal}
      >
        {semaforo.nota}
      </span>
    </div>
  );
};

interface SemaforoTopoResultadoProps {
  carregando: boolean;
  ente: CapagEnte | null;
  termoDigitado?: string;
}

/**
 * Sinalização semafórica compacta exibida EM CIMA do campo de município:
 * mostra as 3 luzes e, ao digitar, acende o sinal + resultado em uma linha limpa.
 */
export const SemaforoTopoResultado: React.FC<SemaforoTopoResultadoProps> = ({
  carregando,
  ente,
  termoDigitado = '',
}) => {
  if (carregando) {
    return (
      <div className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400 min-w-0">
        <SemaforoLuzes cor="indefinido" compacto />
        <Loader2 className="w-3 h-3 animate-spin shrink-0" />
        <span className="truncate">Consultando CAPAG...</span>
      </div>
    );
  }

  if (ente) {
    const semaforo = obterSemaforoCapag(ente.capag);
    const resumoCurto =
      semaforo.cor === 'verde'
        ? 'Boa Pagadora'
        : semaforo.cor === 'amarelo'
        ? 'Atenção'
        : semaforo.cor === 'vermelho'
        ? semaforo.nota === 'D'
          ? 'Crítica'
          : 'Risco Alto'
        : 'Sem Nota';

    return (
      <div
        className="inline-flex items-center gap-1.5 min-w-0 max-w-full"
        title={`${ente.nome}/${ente.uf} — ${semaforo.tituloSinal}: ${semaforo.descricaoSinal}`}
      >
        <SemaforoLuzes cor={semaforo.cor} compacto />
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border leading-none truncate ${semaforo.bannerClasses}`}
        >
          <span className="truncate max-w-[130px] sm:max-w-[190px]">
            {ente.nome}/{ente.uf}
          </span>
          <span>•</span>
          <span className="font-black shrink-0">CAPAG {semaforo.nota}</span>
          <span className="hidden sm:inline font-semibold opacity-85 shrink-0">
            ({resumoCurto})
          </span>
        </span>
      </div>
    );
  }

  return (
    <div
      className="inline-flex items-center gap-1.5 text-[10px] text-slate-400 dark:text-slate-500"
      title="Sinal CAPAG automático: Verde (A/A+), Amarelo (B/B+), Vermelho (C/D)"
    >
      <SemaforoLuzes cor="indefinido" compacto />
      <span className="hidden sm:inline font-medium">
        {termoDigitado.trim().length >= 5 ? 'Não localizado' : 'CAPAG'}
      </span>
    </div>
  );
};

interface SemaforoCapagBannerProps {
  ente: CapagEnte | null;
  alternativas?: CapagEnte[];
  carregando?: boolean;
  termoDigitado?: string;
  onSelecionarAlternativa?: (ente: CapagEnte) => void;
  acaoExtraLabel?: string;
  onAcaoExtra?: (ente: CapagEnte) => void;
}

/**
 * Painel de sinalização semafórica CAPAG logo abaixo do campo de município/prefeitura
 */
export const SemaforoCapagBanner: React.FC<SemaforoCapagBannerProps> = ({
  ente,
  alternativas = [],
  carregando = false,
  termoDigitado = '',
  onSelecionarAlternativa,
  acaoExtraLabel,
  onAcaoExtra,
}) => {
  if (!ente) {
    if (!carregando && termoDigitado.trim().length >= 5) {
      return (
        <div className="mt-2 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2">
          <Landmark className="w-3.5 h-3.5 shrink-0 opacity-70" />
          <span>
            Digite o nome da cidade ou UF (ex: <strong>Campinas - SP</strong>) para acender o sinal CAPAG automaticamente.
          </span>
        </div>
      );
    }
    return null;
  }

  const semaforo = obterSemaforoCapag(ente.capag);

  return (
    <div
      className={`mt-2 px-3 py-2.5 rounded-md border text-[11px] transition-colors space-y-1.5 ${semaforo.bannerClasses}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <SemaforoLuzes cor={semaforo.cor} />
          <div className="min-w-0">
            <div className="font-bold leading-tight truncate">
              {ente.nome} / {ente.uf} — {semaforo.tituloSinal}
            </div>
            <div className="text-[10.5px] opacity-90 leading-snug mt-0.5">
              {semaforo.descricaoSinal}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={`px-2 py-1 rounded text-[11px] font-black border shadow-xs ${semaforo.badgeSolidClasses}`}
          >
            CAPAG {semaforo.nota}
          </span>
          {acaoExtraLabel && onAcaoExtra && (
            <button
              type="button"
              onClick={() => onAcaoExtra(ente)}
              className="px-2 py-1 rounded text-[10px] font-bold bg-white/80 dark:bg-slate-900/70 border border-current/25 hover:bg-white dark:hover:bg-slate-900 transition-colors cursor-pointer"
            >
              {acaoExtraLabel}
            </button>
          )}
        </div>
      </div>

      {alternativas.length > 0 && onSelecionarAlternativa && (
        <div className="pt-1.5 border-t border-current/15 flex flex-wrap items-center gap-1.5 text-[10px]">
          <span className="font-semibold opacity-80">Outro município com esse nome?</span>
          {alternativas.map(alt => {
            const altSem = obterSemaforoCapag(alt.capag);
            return (
              <button
                key={alt.codigoIbge}
                type="button"
                onClick={() => onSelecionarAlternativa(alt)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/75 dark:bg-slate-900/60 border border-current/20 hover:bg-white dark:hover:bg-slate-900 font-semibold cursor-pointer transition-colors"
              >
                <span>
                  {alt.nome}/{alt.uf}
                </span>
                <span className={`px-1 rounded text-[9px] font-black border ${altSem.badgeSolidClasses}`}>
                  {altSem.nota}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
