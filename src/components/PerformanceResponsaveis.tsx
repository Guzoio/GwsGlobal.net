import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  Trophy,
  TrendingUp,
  Award,
  Layers,
  CheckCircle2,
  DollarSign,
  Users,
  Filter,
  X,
} from 'lucide-react';
import { Licitacao, ItemLicitacao } from '../types';
import { formatarMoeda } from '../utils/numberToWordsPtBr';
import { obterEstiloCorResponsavel } from '../utils/responsaveisCores';

export interface MetricaResponsavelDetalhada {
  nome: string;
  swatchHex: string;
  badgeStyle: React.CSSProperties;
  totalLicitacoes: number;
  participacaoLics: number;
  homologadas: number;
  emAcompanhamento: number;
  taxaConversao: number;
  totalItens: number;
  itensGanhos: number;
  valorProposto: number;
  valorGanho: number;
  lucroLiquido: number;
  margemLucro: number;
  ticketMedioGanho: number;
}

type CriterioOrdenacao = 'ganho' | 'quantidade' | 'lucro' | 'conversao';

interface PerformanceResponsaveisProps {
  licitacoes: Licitacao[];
  itens: ItemLicitacao[];
  responsaveisCadastrados?: string[];
  coresResponsaveis?: Record<string, string>;
  estadoFiltroLabel?: string | null;
  responsavelSelecionadoFiltro?: string | null;
  onSelecionarResponsavelFiltro?: (nome: string | null) => void;
}

interface TooltipComparativoProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
    payload?: MetricaResponsavelDetalhada;
  }>;
}

function formatarMoedaCompacta(valor: number): string {
  const abs = Math.abs(valor);
  const sinal = valor < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sinal}R$ ${(abs / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}M`;
  }
  if (abs >= 1_000) {
    return `${sinal}R$ ${(abs / 1_000).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}k`;
  }
  return `${sinal}R$ ${abs.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`;
}

const TooltipPerformance: React.FC<TooltipComparativoProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }
  const d = payload[0].payload;
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md px-3.5 py-2.5 text-xs text-slate-800 dark:text-slate-100 min-w-[220px]">
      <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-slate-100 dark:border-slate-800">
        <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: d.swatchHex }} />
          {d.nome}
        </span>
        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
          {d.homologadas}/{d.totalLicitacoes} ganhas ({d.taxaConversao}%)
        </span>
      </div>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500 dark:text-slate-400">Valor Proposto:</span>
          <span className="font-mono font-semibold tabular-nums text-blue-600 dark:text-blue-400">
            {formatarMoeda(d.valorProposto)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500 dark:text-slate-400">Valor Ganho:</span>
          <span className="font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatarMoeda(d.valorGanho)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500 dark:text-slate-400">Lucro Líquido:</span>
          <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
            {formatarMoeda(d.lucroLiquido)}
          </span>
        </div>
      </div>
    </div>
  );
};

export const PerformanceResponsaveis: React.FC<PerformanceResponsaveisProps> = ({
  licitacoes,
  itens,
  responsaveisCadastrados = [],
  coresResponsaveis = {},
  estadoFiltroLabel,
  responsavelSelecionadoFiltro,
  onSelecionarResponsavelFiltro,
}) => {
  const [ordenacao, setOrdenacao] = useState<CriterioOrdenacao>('ganho');
  const [modoGrafico, setModoGrafico] = useState<'valores' | 'quantidade'>('valores');

  const metricasPorResponsavel = useMemo<MetricaResponsavelDetalhada[]>(() => {
    const itensPorLic = new Map<number, ItemLicitacao[]>();
    for (const it of itens) {
      const licId = Number(it.licitacao_id);
      const arr = itensPorLic.get(licId) || [];
      arr.push(it);
      itensPorLic.set(licId, arr);
    }

    // Mapeia nomes canônicos preservando capitalização dos cadastrados
    const mapaCanonico = new Map<string, string>();
    for (const nome of responsaveisCadastrados) {
      const limpo = nome.trim();
      if (limpo) mapaCanonico.set(limpo.toLowerCase(), limpo);
    }
    for (const lic of licitacoes) {
      const limpo = (lic.responsavel || 'Não informado').trim();
      if (limpo && !mapaCanonico.has(limpo.toLowerCase())) {
        mapaCanonico.set(limpo.toLowerCase(), limpo);
      }
    }

    const acumulador = new Map<
      string,
      {
        nome: string;
        totalLicitacoes: number;
        homologadas: number;
        emAcompanhamento: number;
        totalItens: number;
        itensGanhos: number;
        valorProposto: number;
        valorGanho: number;
        baseLucroGanho: number;
        lucroLiquido: number;
      }
    >();

    for (const nome of mapaCanonico.values()) {
      acumulador.set(nome.toLowerCase(), {
        nome,
        totalLicitacoes: 0,
        homologadas: 0,
        emAcompanhamento: 0,
        totalItens: 0,
        itensGanhos: 0,
        valorProposto: 0,
        valorGanho: 0,
        baseLucroGanho: 0,
        lucroLiquido: 0,
      });
    }

    for (const lic of licitacoes) {
      const chave = (lic.responsavel || 'Não informado').trim().toLowerCase();
      const nomeExibicao = mapaCanonico.get(chave) || lic.responsavel || 'Não informado';
      const reg = acumulador.get(chave) || {
        nome: nomeExibicao,
        totalLicitacoes: 0,
        homologadas: 0,
        emAcompanhamento: 0,
        totalItens: 0,
        itensGanhos: 0,
        valorProposto: 0,
        valorGanho: 0,
        baseLucroGanho: 0,
        lucroLiquido: 0,
      };

      reg.totalLicitacoes += 1;
      if (lic.homologada) reg.homologadas += 1;
      if (lic.acompanhamento && !lic.homologada) reg.emAcompanhamento += 1;

      const itensDaLic = itensPorLic.get(Number(lic.id)) || [];
      reg.totalItens += itensDaLic.length;

      for (const it of itensDaLic) {
        const qtd = Math.max(1, it.quantidade || 1);
        const valorPropostoItem =
          it.valor_total || (it.valor_unitario ? it.valor_unitario * qtd : 0);
        reg.valorProposto += valorPropostoItem;

        const temValorGanhoExplicito = it.valor_ganho !== undefined && it.valor_ganho > 0;
        const itemConsideradoGanho =
          (!!lic.homologada && it.selecionado !== false) || temValorGanhoExplicito;

        if (itemConsideradoGanho) {
          reg.itensGanhos += 1;
          const unitarioGanho = temValorGanhoExplicito
            ? it.valor_ganho!
            : it.lance_minimo !== undefined && it.lance_minimo > 0
            ? it.lance_minimo
            : it.valor_unitario || 0;
          const totalGanhoItem = unitarioGanho * qtd;
          reg.valorGanho += totalGanhoItem;

          if (it.custo_fornecedor !== undefined && it.custo_fornecedor > 0) {
            const custoTotal = it.custo_fornecedor * qtd;
            const aliq = (it.aliquota_imposto ?? 10) / 100;
            const imposto = totalGanhoItem * aliq;
            const outros = it.outros_custos || 0;
            reg.baseLucroGanho += totalGanhoItem;
            reg.lucroLiquido += totalGanhoItem - custoTotal - imposto - outros;
          }
        } else if (it.custo_fornecedor !== undefined && it.custo_fornecedor > 0) {
          // Caso tenha custo lançado mesmo antes da homologação, apura lucro estimado para visibilidade
          const unitarioBase =
            it.lance_minimo !== undefined && it.lance_minimo > 0
              ? it.lance_minimo
              : it.valor_unitario || 0;
          const faturamentoEst = unitarioBase * qtd;
          const custoTotal = it.custo_fornecedor * qtd;
          const aliq = (it.aliquota_imposto ?? 10) / 100;
          const imposto = faturamentoEst * aliq;
          const outros = it.outros_custos || 0;
          reg.baseLucroGanho += faturamentoEst;
          reg.lucroLiquido += faturamentoEst - custoTotal - imposto - outros;
        }
      }

      acumulador.set(chave, reg);
    }

    const totalGeralLics = licitacoes.length || 1;

    return Array.from(acumulador.values()).map(d => {
      const estilo = obterEstiloCorResponsavel(d.nome, coresResponsaveis);
      const taxaConversao =
        d.totalLicitacoes > 0 ? Math.round((d.homologadas / d.totalLicitacoes) * 1000) / 10 : 0;
      const participacaoLics =
        licitacoes.length > 0 ? Math.round((d.totalLicitacoes / totalGeralLics) * 1000) / 10 : 0;
      const margemLucro =
        d.baseLucroGanho > 0 ? Math.round((d.lucroLiquido / d.baseLucroGanho) * 1000) / 10 : 0;
      const ticketMedioGanho = d.homologadas > 0 ? d.valorGanho / d.homologadas : 0;

      return {
        nome: d.nome,
        swatchHex: estilo.swatchHex,
        badgeStyle: estilo.badgeStyle,
        totalLicitacoes: d.totalLicitacoes,
        participacaoLics,
        homologadas: d.homologadas,
        emAcompanhamento: d.emAcompanhamento,
        taxaConversao,
        totalItens: d.totalItens,
        itensGanhos: d.itensGanhos,
        valorProposto: d.valorProposto,
        valorGanho: d.valorGanho,
        lucroLiquido: d.lucroLiquido,
        margemLucro,
        ticketMedioGanho,
      };
    });
  }, [licitacoes, itens, responsaveisCadastrados, coresResponsaveis]);

  const listaOrdenada = useMemo(() => {
    return [...metricasPorResponsavel].sort((a, b) => {
      if (ordenacao === 'ganho') {
        return b.valorGanho - a.valorGanho || b.homologadas - a.homologadas || b.totalLicitacoes - a.totalLicitacoes;
      }
      if (ordenacao === 'quantidade') {
        return b.totalLicitacoes - a.totalLicitacoes || b.homologadas - a.homologadas || b.valorGanho - a.valorGanho;
      }
      if (ordenacao === 'lucro') {
        return b.lucroLiquido - a.lucroLiquido || b.valorGanho - a.valorGanho;
      }
      return b.taxaConversao - a.taxaConversao || b.homologadas - a.homologadas;
    });
  }, [metricasPorResponsavel, ordenacao]);

  const liderProducao = useMemo(() => {
    return [...metricasPorResponsavel].sort(
      (a, b) => b.totalLicitacoes - a.totalLicitacoes || b.valorProposto - a.valorProposto
    )[0] || null;
  }, [metricasPorResponsavel]);

  const liderGanhos = useMemo(() => {
    return [...metricasPorResponsavel].sort(
      (a, b) => b.valorGanho - a.valorGanho || b.homologadas - a.homologadas
    )[0] || null;
  }, [metricasPorResponsavel]);

  const liderConversao = useMemo(() => {
    const comLics = metricasPorResponsavel.filter(m => m.totalLicitacoes > 0);
    return (
      [...comLics].sort(
        (a, b) => b.taxaConversao - a.taxaConversao || b.homologadas - a.homologadas || b.lucroLiquido - a.lucroLiquido
      )[0] || null
    );
  }, [metricasPorResponsavel]);

  const maxValorGanho = Math.max(1, ...listaOrdenada.map(m => m.valorGanho));
  const maxLics = Math.max(1, ...listaOrdenada.map(m => m.totalLicitacoes));

  return (
    <section className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-4 sm:p-5 space-y-5">
      {/* Cabeçalho + Ordenação */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3.5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
            <span>Performance de Ganhos por Responsável</span>
            {estadoFiltroLabel && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                {estadoFiltroLabel}
              </span>
            )}
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Ranking individual de quem mais faz licitações, taxa de homologação, valores ganhos e lucro líquido
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {responsavelSelecionadoFiltro && onSelecionarResponsavelFiltro && (
            <button
              type="button"
              onClick={() => onSelecionarResponsavelFiltro(null)}
              className="px-2.5 py-1.5 rounded-md text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Filter className="w-3 h-3" />
              <span>Filtrando: {responsavelSelecionadoFiltro}</span>
              <X className="w-3 h-3" />
            </button>
          )}

          <div className="flex items-center bg-slate-100 dark:bg-slate-900 p-1 rounded-md border border-slate-200 dark:border-slate-800 text-[11px] overflow-x-auto">
            {(
              [
                { id: 'ganho', label: 'Maior Ganho (R$)' },
                { id: 'quantidade', label: 'Mais Fez (Qtd)' },
                { id: 'conversao', label: 'Taxa Ganho (%)' },
                { id: 'lucro', label: 'Maior Lucro' },
              ] as { id: CriterioOrdenacao; label: string }[]
            ).map(opt => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setOrdenacao(opt.id)}
                className={`px-2.5 py-1 rounded font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  ordenacao === opt.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 3 Destaques Rápidos da Equipe */}
      {licitacoes.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Líder em Volume (Quem mais faz) */}
          <div className="p-3.5 rounded-md bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                <span>Quem Mais Faz Licitações</span>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                {liderProducao && (
                  <span
                    style={liderProducao.badgeStyle}
                    className="gws-resp-badge inline-flex items-center px-2 py-0.5 rounded border text-xs font-bold truncate"
                  >
                    {liderProducao.nome}
                  </span>
                )}
              </div>
            </div>
            {liderProducao && (
              <div className="text-right shrink-0">
                <div className="text-base font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                  {liderProducao.totalLicitacoes}
                </div>
                <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                  {liderProducao.participacaoLics}% da equipe
                </div>
              </div>
            )}
          </div>

          {/* Líder em Valor Ganho */}
          <div className="p-3.5 rounded-md bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Maior Volume Ganho</span>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                {liderGanhos && (
                  <span
                    style={liderGanhos.badgeStyle}
                    className="gws-resp-badge inline-flex items-center px-2 py-0.5 rounded border text-xs font-bold truncate"
                  >
                    {liderGanhos.nome}
                  </span>
                )}
              </div>
            </div>
            {liderGanhos && (
              <div className="text-right shrink-0">
                <div className="text-sm sm:text-base font-extrabold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formatarMoeda(liderGanhos.valorGanho)}
                </div>
                <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                  {liderGanhos.homologadas}{' '}
                  {liderGanhos.homologadas === 1 ? 'homologada' : 'homologadas'}
                </div>
              </div>
            )}
          </div>

          {/* Líder em Taxa de Vitória */}
          <div className="p-3.5 rounded-md bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span>Melhor Aproveitamento</span>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                {liderConversao && (
                  <span
                    style={liderConversao.badgeStyle}
                    className="gws-resp-badge inline-flex items-center px-2 py-0.5 rounded border text-xs font-bold truncate"
                  >
                    {liderConversao.nome}
                  </span>
                )}
              </div>
            </div>
            {liderConversao && (
              <div className="text-right shrink-0">
                <div className="text-base font-extrabold font-mono tabular-nums text-amber-600 dark:text-amber-400">
                  {liderConversao.taxaConversao}%
                </div>
                <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                  {liderConversao.homologadas} de {liderConversao.totalLicitacoes}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Cards Individuais + Gráfico Comparativo */}
      {listaOrdenada.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-400">
          Nenhum responsável com licitações registradas para este filtro.
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Cards individuais de cada responsável */}
          <div className="xl:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {listaOrdenada.map((m, idx) => {
              const pctBarra =
                ordenacao === 'quantidade'
                  ? Math.round((m.totalLicitacoes / maxLics) * 100)
                  : Math.round((m.valorGanho / maxValorGanho) * 100);
              const estaFiltrado =
                responsavelSelecionadoFiltro &&
                responsavelSelecionadoFiltro.toLowerCase() === m.nome.toLowerCase();

              return (
                <div
                  key={m.nome}
                  onClick={() => {
                    if (!onSelecionarResponsavelFiltro) return;
                    onSelecionarResponsavelFiltro(estaFiltrado ? null : m.nome);
                  }}
                  className={`p-4 rounded-lg border transition-colors ${
                    onSelecionarResponsavelFiltro ? 'cursor-pointer' : ''
                  } ${
                    estaFiltrado
                      ? 'bg-blue-50/70 dark:bg-blue-950/30 border-blue-500 dark:border-blue-500'
                      : 'bg-slate-50 dark:bg-slate-900/60 hover:bg-slate-100/80 dark:hover:bg-slate-900 border-slate-200 dark:border-slate-800'
                  }`}
                  title={
                    onSelecionarResponsavelFiltro
                      ? `Clique para filtrar a tabela de processos por ${m.nome}`
                      : undefined
                  }
                >
                  {/* Topo do Card: Posição + Nome colorido + % participação */}
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200/80 dark:border-slate-800">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded flex items-center justify-center text-[11px] font-extrabold font-mono shrink-0 ${
                          idx === 0
                            ? 'bg-amber-500 text-white'
                            : idx === 1
                            ? 'bg-slate-300 dark:bg-slate-700 text-slate-800 dark:text-white'
                            : idx === 2
                            ? 'bg-amber-700 text-white'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <span
                        style={m.badgeStyle}
                        className="gws-resp-badge inline-flex items-center px-2.5 py-0.5 rounded-md border text-xs font-bold truncate"
                      >
                        {m.nome}
                      </span>
                    </div>

                    <span className="text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                      {m.participacaoLics}% do total
                    </span>
                  </div>

                  {/* Grade 2x2 de Métricas do Responsável */}
                  <div className="grid grid-cols-2 gap-3 pt-3">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Licitações Feitas
                      </div>
                      <div className="text-base font-extrabold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                        {m.totalLicitacoes}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                        {m.totalItens} {m.totalItens === 1 ? 'item' : 'itens'} · {m.emAcompanhamento} acomp.
                      </div>
                    </div>

                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                        <span>Ganhas (Homol.)</span>
                      </div>
                      <div className="text-base font-extrabold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                        {m.homologadas}{' '}
                        <span className="text-[11px] font-bold">({m.taxaConversao}%)</span>
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                        {m.itensGanhos} {m.itensGanhos === 1 ? 'item ganho' : 'itens ganhos'}
                      </div>
                    </div>

                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Valor Ganho
                      </div>
                      <div className="text-xs sm:text-sm font-extrabold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5 truncate">
                        {formatarMoeda(m.valorGanho)}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono truncate">
                        Proposto: {formatarMoeda(m.valorProposto)}
                      </div>
                    </div>

                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <TrendingUp className="w-3 h-3 text-blue-500 shrink-0" />
                        <span>Lucro Líquido</span>
                      </div>
                      <div className="text-xs sm:text-sm font-extrabold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5 truncate">
                        {formatarMoeda(m.lucroLiquido)}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                        Margem: {m.margemLucro}%
                      </div>
                    </div>
                  </div>

                  {/* Barra de Progresso com a cor configurada da pessoa */}
                  <div className="mt-3 pt-2.5 border-t border-slate-200/80 dark:border-slate-800">
                    <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 mb-1">
                      <span>
                        {ordenacao === 'quantidade'
                          ? 'Volume relativo de licitações'
                          : 'Desempenho relativo de ganhos'}
                      </span>
                      <span className="font-mono font-semibold">{pctBarra}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.max(m.totalLicitacoes > 0 ? 4 : 0, pctBarra)}%`,
                          backgroundColor: m.swatchHex,
                        }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Gráfico Comparativo Lado a Lado da Equipe */}
          <div className="xl:col-span-5 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-col">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span>Comparativo da Equipe</span>
                </h4>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {modoGrafico === 'valores'
                    ? 'Valor Proposto vs. Valor Ganho'
                    : 'Licitações Feitas vs. Homologadas'}
                </p>
              </div>

              <div className="flex items-center bg-white dark:bg-slate-900 p-0.5 rounded border border-slate-200 dark:border-slate-700 text-[10px]">
                <button
                  type="button"
                  onClick={() => setModoGrafico('valores')}
                  className={`px-2 py-1 rounded font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    modoGrafico === 'valores'
                      ? 'bg-[#0F2C59] text-white dark:bg-blue-600'
                      : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  R$ Ganhos
                </button>
                <button
                  type="button"
                  onClick={() => setModoGrafico('quantidade')}
                  className={`px-2 py-1 rounded font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    modoGrafico === 'quantidade'
                      ? 'bg-[#0F2C59] text-white dark:bg-blue-600'
                      : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  Qtd Lics
                </button>
              </div>
            </div>

            <div className="w-full h-[290px] min-w-0 pt-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={listaOrdenada}
                  margin={{ top: 10, right: 12, left: 0, bottom: 12 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#94a3b8"
                    strokeOpacity={0.22}
                  />
                  <XAxis
                    dataKey="nome"
                    tick={{ fill: '#64748b', fontSize: 11 }}
                    axisLine={{ stroke: '#cbd5e1', strokeOpacity: 0.5 }}
                    tickLine={false}
                    interval={0}
                  />
                  <YAxis
                    allowDecimals={false}
                    tickFormatter={v =>
                      modoGrafico === 'valores' ? formatarMoedaCompacta(Number(v)) : String(v)
                    }
                    tick={{ fill: '#64748b', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={modoGrafico === 'valores' ? 68 : 34}
                  />
                  <Tooltip
                    content={<TooltipPerformance />}
                    cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
                  {modoGrafico === 'valores' ? (
                    <>
                      <Bar
                        dataKey="valorProposto"
                        name="Valor Proposto"
                        fill="#3B6EA5"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={38}
                      />
                      <Bar
                        dataKey="valorGanho"
                        name="Valor Ganho"
                        fill="#3D7A5A"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={38}
                      />
                    </>
                  ) : (
                    <>
                      <Bar
                        dataKey="totalLicitacoes"
                        name="Licitações Feitas"
                        fill="#3B6EA5"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={38}
                      />
                      <Bar
                        dataKey="homologadas"
                        name="Ganhas (Homol.)"
                        fill="#3D7A5A"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={38}
                      />
                    </>
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
