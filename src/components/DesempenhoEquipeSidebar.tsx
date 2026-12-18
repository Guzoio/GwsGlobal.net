import React, { useMemo, useState } from 'react';
import { Trophy, Users, ArrowUpRight } from 'lucide-react';
import { Licitacao, ItemLicitacao } from '../types';
import { normalizarData } from '../utils/cobrancasCalculo';
import { obterEstiloCorResponsavel } from '../utils/responsaveisCores';

interface DesempenhoEquipeSidebarProps {
  licitacoes?: Licitacao[];
  itens?: ItemLicitacao[];
  coresResponsaveis?: Record<string, string>;
  onAbrirAnalise?: () => void;
}

type PeriodoFiltro = 'mes' | 'semana' | 'geral';

interface MetricaMembro {
  nome: string;
  swatchHex: string;
  badgeStyle: React.CSSProperties;
  total: number;
  hoje: number;
  homologadas: number;
  acompanhando: number;
  taxaHomol: number;
  participacao: number;
  valorProposto: number;
  valorGanho: number;
}

function formatarMoedaCompacta(valor: number): string {
  if (!valor || valor <= 0) return 'R$ 0';
  if (valor >= 1_000_000) {
    return `R$ ${(valor / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}M`;
  }
  if (valor >= 1_000) {
    return `R$ ${(valor / 1_000).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}k`;
  }
  return `R$ ${valor.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`;
}

export const DesempenhoEquipeSidebar: React.FC<DesempenhoEquipeSidebarProps> = ({
  licitacoes = [],
  itens = [],
  coresResponsaveis,
  onAbrirAnalise,
}) => {
  const [periodo, setPeriodo] = useState<PeriodoFiltro>('mes');

  const dados = useMemo(() => {
    const agora = new Date();
    const anoAtual = agora.getFullYear();
    const mesAtual = agora.getMonth();
    const diaAtual = agora.getDate();

    const hojeMeioDia = new Date(anoAtual, mesAtual, diaAtual, 12, 0, 0, 0);
    const seteDiasAtras = new Date(hojeMeioDia.getTime() - 6 * 24 * 60 * 60 * 1000);

    // Mapa rápido de valores por licitação
    const valorPropostoPorLic = new Map<number, number>();
    const valorGanhoPorLic = new Map<number, number>();
    for (const it of itens) {
      if (!it || it.deletedAt) continue;
      const licId = Number(it.licitacao_id);
      const valTotal = Number(it.valor_total || 0);
      if (it.selecionado !== false) {
        valorPropostoPorLic.set(licId, (valorPropostoPorLic.get(licId) || 0) + valTotal);
      }
      if (it.valor_ganho && it.valor_ganho > 0) {
        const qtd = Number(it.quantidade || 1);
        valorGanhoPorLic.set(licId, (valorGanhoPorLic.get(licId) || 0) + it.valor_ganho * qtd);
      }
    }

    const baseSemCompraDireta = licitacoes.filter(
      (lic) =>
        lic &&
        !lic.deletedAt &&
        (lic.modalidade || '').trim().toLowerCase() !== 'compra direta'
    );

    const filtradas = baseSemCompraDireta.filter((lic) => {
      if (periodo === 'geral') return true;
      const d = normalizarData(lic.data_cadastro);
      if (!d) return false;
      if (periodo === 'mes') {
        return d.getFullYear() === anoAtual && d.getMonth() === mesAtual;
      }
      // semana: últimos 7 dias (incluindo hoje)
      return d.getTime() >= seteDiasAtras.getTime() && d.getTime() <= hojeMeioDia.getTime() + 1000;
    });

    const totalPeriodo = filtradas.length;
    let totalHomologadas = 0;
    let totalHoje = 0;

    const mapa = new Map<
      string,
      {
        nome: string;
        total: number;
        hoje: number;
        homologadas: number;
        acompanhando: number;
        valorProposto: number;
        valorGanho: number;
      }
    >();

    for (const lic of filtradas) {
      const nome = (lic.responsavel || '').trim() || 'Sem resp.';
      const chave = nome.toLowerCase();
      const d = normalizarData(lic.data_cadastro);
      const ehHoje = Boolean(
        d &&
          d.getFullYear() === anoAtual &&
          d.getMonth() === mesAtual &&
          d.getDate() === diaAtual
      );

      if (ehHoje) totalHoje += 1;
      if (lic.homologada) totalHomologadas += 1;

      const atual = mapa.get(chave) || {
        nome,
        total: 0,
        hoje: 0,
        homologadas: 0,
        acompanhando: 0,
        valorProposto: 0,
        valorGanho: 0,
      };

      atual.total += 1;
      if (ehHoje) atual.hoje += 1;
      if (lic.homologada) atual.homologadas += 1;
      if (lic.acompanhamento && !lic.homologada) atual.acompanhando += 1;

      const licId = Number(lic.id);
      atual.valorProposto += valorPropostoPorLic.get(licId) || 0;
      atual.valorGanho += valorGanhoPorLic.get(licId) || 0;

      mapa.set(chave, atual);
    }

    const ranking: MetricaMembro[] = Array.from(mapa.values())
      .map((m) => {
        const estilo = obterEstiloCorResponsavel(m.nome, coresResponsaveis);
        return {
          ...m,
          swatchHex: estilo.swatchHex,
          badgeStyle: estilo.badgeStyle,
          taxaHomol: m.total > 0 ? Math.round((m.homologadas / m.total) * 100) : 0,
          participacao: totalPeriodo > 0 ? Math.round((m.total / totalPeriodo) * 100) : 0,
        };
      })
      .sort((a, b) => {
        if (b.total !== a.total) return b.total - a.total;
        if (b.homologadas !== a.homologadas) return b.homologadas - a.homologadas;
        return b.valorProposto - a.valorProposto;
      });

    const maxTotal = ranking.length > 0 ? Math.max(1, ranking[0].total) : 1;
    const taxaGeralHomol =
      totalPeriodo > 0 ? Math.round((totalHomologadas / totalPeriodo) * 100) : 0;

    return {
      ranking,
      totalPeriodo,
      totalHomologadas,
      totalHoje,
      taxaGeralHomol,
      maxTotal,
    };
  }, [licitacoes, itens, coresResponsaveis, periodo]);

  const labelPeriodo =
    periodo === 'mes' ? 'neste mês' : periodo === 'semana' ? 'nos últimos 7 dias' : 'no total';

  return (
    <section
      aria-label="Desempenho da Equipe"
      className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 flex-1 min-h-[220px] flex flex-col overflow-hidden"
    >
      {/* Cabeçalho */}
      <div className="flex items-center justify-between gap-2 px-1 mb-2 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <Trophy className="w-3.5 h-3.5 text-[#0F2C59] dark:text-blue-300 shrink-0" />
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider truncate">
            Desempenho da Equipe
          </span>
        </div>
        {onAbrirAnalise && (
          <button
            type="button"
            onClick={onAbrirAnalise}
            className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#0F2C59] dark:text-blue-300 hover:underline underline-offset-2 cursor-pointer whitespace-nowrap shrink-0"
            title="Abrir painel completo de Análise"
          >
            <span>Ver tudo</span>
            <ArrowUpRight className="w-3 h-3 shrink-0" />
          </button>
        )}
      </div>

      {/* Filtro de período */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-md bg-slate-100 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 mb-2 shrink-0">
        {(
          [
            { id: 'mes', label: 'Mês' },
            { id: 'semana', label: '7 dias' },
            { id: 'geral', label: 'Geral' },
          ] as const
        ).map((item) => {
          const ativa = periodo === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setPeriodo(item.id)}
              className={`px-2 py-1 rounded text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                ativa
                  ? 'bg-[#0F2C59] dark:bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-800/70'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Resumo geral do período */}
      <div className="grid grid-cols-2 gap-1.5 mb-2.5 shrink-0">
        <div className="p-2 rounded-md bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
          <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400 leading-none">
            Licitações
          </div>
          <div className="flex items-baseline justify-between gap-1 mt-1">
            <span className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white leading-none">
              {dados.totalPeriodo}
            </span>
            {dados.totalHoje > 0 && (
              <span className="text-[10px] font-mono tabular-nums text-[#0F2C59] dark:text-blue-300 font-semibold">
                +{dados.totalHoje} hoje
              </span>
            )}
          </div>
        </div>

        <div className="p-2 rounded-md bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
          <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400 leading-none">
            Homologadas
          </div>
          <div className="flex items-baseline justify-between gap-1 mt-1">
            <span className="text-base font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 leading-none">
              {dados.totalHomologadas}
            </span>
            <span className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400 font-semibold">
              {dados.taxaGeralHomol}%
            </span>
          </div>
        </div>
      </div>

      {/* Ranking da Equipe */}
      <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 space-y-2 pb-1">
        {dados.ranking.length === 0 ? (
          <div className="h-full min-h-[110px] flex flex-col items-center justify-center text-center px-3 py-5 rounded-md border border-dashed border-slate-300 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40">
            <Users className="w-5 h-5 text-slate-400 dark:text-slate-500 mb-1.5" />
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Sem registros {labelPeriodo}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
              Alterne o período acima para ver o histórico da equipe.
            </p>
          </div>
        ) : (
          dados.ranking.map((membro, idx) => {
            const larguraPct = Math.max(8, Math.round((membro.total / dados.maxTotal) * 100));
            const ehLider = idx === 0 && dados.ranking.length > 1;
            return (
              <div
                key={membro.nome}
                className="p-2.5 rounded-md bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-1.5"
              >
                {/* Linha 1: Posição + Nome + Quantidade e % */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`text-[10px] font-mono font-bold tabular-nums w-4 text-center shrink-0 ${
                        ehLider
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {idx + 1}º
                    </span>
                    <span
                      style={membro.badgeStyle}
                      className="gws-resp-badge px-1.5 py-0.5 rounded border text-[10px] font-semibold truncate leading-none"
                    >
                      {membro.nome}
                    </span>
                    {ehLider && (
                      <Trophy className="w-3 h-3 text-amber-500 shrink-0" />
                    )}
                  </div>
                  <div className="flex items-baseline gap-1 shrink-0 font-mono tabular-nums">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {membro.total}
                    </span>
                    <span className="text-[9px] text-slate-500 dark:text-slate-400">
                      ({membro.participacao}%)
                    </span>
                  </div>
                </div>

                {/* Barra de progresso comparativa */}
                <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${larguraPct}%`,
                      backgroundColor: membro.swatchHex,
                    }}
                  />
                </div>

                {/* Linha 2: Métricas limpas sem caixas extras */}
                <div className="flex items-center justify-between gap-2 text-[10px] text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                  <span className="truncate">
                    {membro.homologadas} homol. · {membro.acompanhando} acomp.
                    {membro.hoje > 0 ? ` · +${membro.hoje} hoje` : ''}
                  </span>
                  {membro.valorProposto > 0 && (
                    <span className="shrink-0 font-semibold text-slate-700 dark:text-slate-300">
                      {formatarMoedaCompacta(membro.valorProposto)}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}

        <div className="pt-1 text-[9px] text-slate-400 dark:text-slate-500 text-center">
          Licitações ativas {labelPeriodo} · sem Compra Direta
        </div>
      </div>
    </section>
  );
};
