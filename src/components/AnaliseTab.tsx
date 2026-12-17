import React, { useState, useMemo } from 'react';
import { Licitacao, ItemLicitacao, ContatoPrefeitura } from '../types';
import { compilarAnalises, ResumoEstado, ESTADOS_BRASIL_OPCOES, detectarEstado } from '../utils/geoBrasil';
import { MapaBrasilInterativo } from './MapaBrasilInterativo';
import { GraficosAnalise } from './GraficosAnalise';
import { ResumoExecutivoAnalise } from './ResumoExecutivoAnalise';
import { PerformanceResponsaveis } from './PerformanceResponsaveis';
import { formatarMoeda } from '../utils/numberToWordsPtBr';
import { obterEstiloCorResponsavel } from '../utils/responsaveisCores';
import {
  BarChart3,
  TrendingUp,
  MapPin,
  Building2,
  DollarSign,
  Award,
  CheckCircle2,
  Eye,
  Filter,
  X,
  Search,
  ArrowUpRight,
  Percent,
  Layers,
  Trophy,
  Receipt,
  Landmark,
  Coins,
  CheckSquare,
} from 'lucide-react';

interface AnaliseTabProps {
  licitacoes: Licitacao[];
  itens: ItemLicitacao[];
  contatos: ContatoPrefeitura[];
  responsaveis?: string[];
  coresResponsaveis?: Record<string, string>;
  onSelecionarLicitacao?: (id: number) => void;
  onNavegarPara?: (aba: string) => void;
}

export const AnaliseTab: React.FC<AnaliseTabProps> = ({
  licitacoes,
  itens,
  contatos,
  responsaveis = [],
  coresResponsaveis = {},
  onSelecionarLicitacao,
  onNavegarPara,
}) => {
  const [subAba, setSubAba] = useState<'geral' | 'resumo_executivo' | 'performance'>('geral');
  const [estadoFiltro, setEstadoFiltro] = useState<string | null>(null);
  const [responsavelFiltro, setResponsavelFiltro] = useState<string | null>(null);
  const [buscaTabela, setBuscaTabela] = useState('');

  // Compila todas as métricas geográficas, financeiras e temporais
  const analises = useMemo(() => {
    return compilarAnalises(licitacoes, itens, contatos);
  }, [licitacoes, itens, contatos]);

  // Licitações filtradas pelo estado selecionado (usado no Resumo Executivo e na Performance por Responsável)
  const licitacoesDoEstado = useMemo(() => {
    if (!estadoFiltro) return licitacoes;
    return licitacoes.filter(l => {
      const ufLic = l.uf || detectarEstado(l.orgao, contatos);
      return ufLic === estadoFiltro;
    });
  }, [estadoFiltro, licitacoes, contatos]);

  // Compila métricas para o Resumo Executivo respeitando o filtro de UF quando ativo
  const analisesResumo = useMemo(() => {
    if (!estadoFiltro) return analises;
    return compilarAnalises(licitacoesDoEstado, itens, contatos);
  }, [estadoFiltro, analises, licitacoesDoEstado, itens, contatos]);

  // Licitações filtradas pelo estado selecionado no mapa, responsável ou busca
  const licitacoesFiltradas = useMemo(() => {
    return licitacoes.filter(l => {
      // Filtro de estado
      if (estadoFiltro) {
        const ufLic = l.uf || detectarEstado(l.orgao, contatos);
        if (ufLic !== estadoFiltro) {
          return false;
        }
      }

      // Filtro por responsável clicado nos cards de performance
      if (responsavelFiltro) {
        const respLic = (l.responsavel || 'Não informado').trim().toLowerCase();
        if (respLic !== responsavelFiltro.trim().toLowerCase()) {
          return false;
        }
      }

      // Busca na tabela
      if (buscaTabela.trim()) {
        const termo = buscaTabela.toLowerCase();
        return (
          l.orgao.toLowerCase().includes(termo) ||
          l.processo_pregao.toLowerCase().includes(termo) ||
          (l.responsavel && l.responsavel.toLowerCase().includes(termo))
        );
      }

      return true;
    });
  }, [licitacoes, estadoFiltro, responsavelFiltro, buscaTabela, contatos]);

  // Informações do estado selecionado
  const infoEstadoSelecionado = useMemo(() => {
    if (!estadoFiltro) return null;
    return analises.listaEstados.find(e => e.sigla === estadoFiltro) || null;
  }, [estadoFiltro, analises]);

  // Escopo dinâmico para os quadros de resumo e Quadro Técnico (respeita filtro de UF e responsável)
  const licitacoesEscopo = useMemo(() => {
    return licitacoesDoEstado.filter(l => {
      if (!responsavelFiltro) return true;
      const respLic = (l.responsavel || 'Não informado').trim().toLowerCase();
      return respLic === responsavelFiltro.trim().toLowerCase();
    });
  }, [licitacoesDoEstado, responsavelFiltro]);

  const itensEscopo = useMemo(() => {
    const idsLic = new Set(licitacoesEscopo.map(l => Number(l.id)));
    return itens.filter(i => idsLic.has(Number(i.licitacao_id)));
  }, [itens, licitacoesEscopo]);

  const itensVencidosEscopo = useMemo(() => {
    return itensEscopo.filter(i => i.selecionado !== false);
  }, [itensEscopo]);

  const valorTotalDisputa = useMemo(() => {
    return itensEscopo.reduce(
      (acc, it) => acc + (it.valor_total || (it.quantidade * it.valor_unitario) || 0),
      0
    );
  }, [itensEscopo]);

  const valorTotalVencidos = useMemo(() => {
    return itensVencidosEscopo.reduce(
      (acc, it) => acc + (it.valor_total || (it.quantidade * it.valor_unitario) || 0),
      0
    );
  }, [itensVencidosEscopo]);

  // Quadro Técnico: Consolidação de Lucro Líquido Real, Impostos e Custo com Fornecedores
  const metricasTecnicasLucro = useMemo(() => {
    const itensComLucro = itensEscopo.filter(
      i => i.custo_fornecedor !== undefined && i.custo_fornecedor > 0
    );

    let totalFaturamentoGanho = 0;
    let totalCustoFornecedores = 0;
    let totalImpostos = 0;
    let totalOutrosCustos = 0;
    let totalLucroLiquido = 0;

    itensComLucro.forEach(it => {
      const qtd = Math.max(1, it.quantidade || 1);
      const valorGanhoUnit =
        it.valor_ganho !== undefined && it.valor_ganho > 0
          ? it.valor_ganho
          : it.lance_minimo !== undefined && it.lance_minimo > 0
          ? it.lance_minimo
          : it.valor_unitario;

      const faturamentoItem = valorGanhoUnit * qtd;
      const custoFornecItem = (it.custo_fornecedor || 0) * qtd;
      const aliquota = it.aliquota_imposto !== undefined ? it.aliquota_imposto : 10;
      const impostoItem = faturamentoItem * (aliquota / 100);
      const outrosItem = it.outros_custos || 0;
      const lucroItem = faturamentoItem - custoFornecItem - impostoItem - outrosItem;

      totalFaturamentoGanho += faturamentoItem;
      totalCustoFornecedores += custoFornecItem;
      totalImpostos += impostoItem;
      totalOutrosCustos += outrosItem;
      totalLucroLiquido += lucroItem;
    });

    const margemLiquidaMedia =
      totalFaturamentoGanho > 0 ? (totalLucroLiquido / totalFaturamentoGanho) * 100 : 0;
    const retornoSobreCusto =
      totalCustoFornecedores > 0 ? (totalLucroLiquido / totalCustoFornecedores) * 100 : 0;
    const aliquotaMediaPonderada =
      totalFaturamentoGanho > 0 ? (totalImpostos / totalFaturamentoGanho) * 100 : 10;

    return {
      quantidadeItensAnalisados: itensComLucro.length,
      totalFaturamentoGanho,
      totalCustoFornecedores,
      totalImpostos,
      totalOutrosCustos,
      totalLucroLiquido,
      margemLiquidaMedia,
      retornoSobreCusto,
      aliquotaMediaPonderada,
    };
  }, [itensEscopo]);

  return (
    <div className="space-y-5 pb-12">
      {/* Header Principal da Aba */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-2.5 rounded-md bg-blue-600 text-white">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Painel de Análise & Estatísticas de Licitações
              </h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                GWS BI
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Mapa do Brasil, lucros apurados, gráficos de distribuição e estados que mais atendemos
            </p>
          </div>
        </div>

        {/* Navegação de Sub-Abas + Indicador de filtro ativo */}
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-between md:justify-end">
          <div
            role="tablist"
            aria-label="Sub-abas de Análise"
            className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subAba === 'geral'}
              onClick={() => setSubAba('geral')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                subAba === 'geral'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Visão Geral & Mapa</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subAba === 'resumo_executivo'}
              onClick={() => setSubAba('resumo_executivo')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                subAba === 'resumo_executivo'
                  ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-300 border border-slate-200 dark:border-slate-700'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Resumo Executivo</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subAba === 'performance'}
              onClick={() => setSubAba('performance')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                subAba === 'performance'
                  ? 'bg-white dark:bg-slate-800 text-amber-600 dark:text-amber-400 border border-slate-200 dark:border-slate-700'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>Performance</span>
            </button>
          </div>

          {estadoFiltro && (
            <div className="flex items-center gap-2 p-1.5 px-3 rounded-md bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-xs whitespace-nowrap shrink-0">
              <span className="text-blue-700 dark:text-blue-300 font-semibold">
                Filtrado por: {infoEstadoSelecionado?.nome} ({estadoFiltro})
              </span>
              <button
                type="button"
                onClick={() => setEstadoFiltro(null)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded cursor-pointer"
                title="Remover filtro"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {subAba === 'resumo_executivo' ? (
        <ResumoExecutivoAnalise
          modalidades={analisesResumo.modalidades}
          meses={analisesResumo.mesesOrdenados}
          kpis={analisesResumo.kpis}
          estadoFiltroLabel={
            estadoFiltro
              ? `${infoEstadoSelecionado?.nome || estadoFiltro} (${estadoFiltro})`
              : null
          }
          onLimparFiltroEstado={() => setEstadoFiltro(null)}
        />
      ) : subAba === 'performance' ? (
        <div className="space-y-5">
          <PerformanceResponsaveis
            licitacoes={licitacoesDoEstado}
            itens={itens}
            responsaveisCadastrados={responsaveis}
            coresResponsaveis={coresResponsaveis}
            estadoFiltroLabel={
              estadoFiltro
                ? `${infoEstadoSelecionado?.nome || estadoFiltro} (${estadoFiltro})`
                : null
            }
            responsavelSelecionadoFiltro={responsavelFiltro}
            onSelecionarResponsavelFiltro={setResponsavelFiltro}
          />
        </div>
      ) : (
        <>
      {/* Cards de Métricas Principais (Total de Licitações, Valores em Disputa, Valores Vencidos e Estados Atendidos) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        {/* Card 1: Total de Licitações */}
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-4 sm:p-5 flex items-center gap-3.5 transition-colors">
          <div className="p-3 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60 shrink-0">
            <Landmark className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">
              Total de Licitações
            </div>
            <div className="text-2xl font-black font-mono text-slate-900 dark:text-white mt-0.5 tabular-nums">
              {licitacoesEscopo.length}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {estadoFiltro
                ? `Em ${infoEstadoSelecionado?.nome || estadoFiltro} (${analises.kpis.totalLicitacoes} no total)`
                : `${analises.kpis.totalHomologadas} homologadas (${analises.kpis.taxaSucesso}%)`}
            </div>
          </div>
        </div>

        {/* Card 2: Valores em Disputa */}
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-4 sm:p-5 flex items-center gap-3.5 transition-colors">
          <div className="p-3 rounded-md bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/60 shrink-0">
            <Coins className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">
              Valores em Disputa
            </div>
            <div className="text-xl sm:text-2xl font-black font-mono text-slate-900 dark:text-white mt-0.5 tabular-nums truncate">
              {formatarMoeda(valorTotalDisputa)}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {itensEscopo.length} itens cotados no total
            </div>
          </div>
        </div>

        {/* Card 3: Valores Vencidos (Ganhos) */}
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-4 sm:p-5 flex items-center justify-between gap-3 transition-colors">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="p-3 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider truncate">
                Valores Vencidos (Ganhos)
              </div>
              <div className="text-xl sm:text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums truncate">
                {formatarMoeda(valorTotalVencidos)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {itensVencidosEscopo.length} de {itensEscopo.length} itens ganhos
              </div>
            </div>
          </div>
          {valorTotalDisputa > 0 && (
            <span className="shrink-0 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold font-mono px-2 py-0.5 rounded tabular-nums">
              {((valorTotalVencidos / valorTotalDisputa) * 100).toFixed(0)}%
            </span>
          )}
        </div>

        {/* Card 4: Estados Atendidos */}
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-4 sm:p-5 flex items-center gap-3.5 transition-colors">
          <div className="p-3 rounded-md bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 border border-sky-200 dark:border-sky-800/60 shrink-0">
            <MapPin className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">
              Estados Atendidos
            </div>
            <div className="text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
              {analises.kpis.totalEstadosAtendidos}{' '}
              <span className="text-xs text-slate-400 font-normal">/ 27 UFs</span>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {analises.estadosMaisAtendidos[0]
                ? `Líder: ${analises.estadosMaisAtendidos[0].nome}`
                : 'Nenhum estado'}
            </div>
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* QUADRO TÉCNICO: ANÁLISE DE LUCRO LÍQUIDO & IMPOSTOS                 */}
      {/* ==================================================================== */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-5 transition-colors">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60 shrink-0">
                <Percent className="w-4 h-4" />
              </div>
              <h3 className="text-xs sm:text-sm font-bold tracking-wider text-slate-900 dark:text-white uppercase">
                Quadro Técnico: Lucro Líquido & Impostos
              </h3>
            </div>

            <div className="shrink-0">
              <span className="text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 font-mono font-medium tabular-nums">
                {metricasTecnicasLucro.quantidadeItensAnalisados} itens com custo
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {/* 1. Lucro Líquido Total */}
            <div className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-md p-3.5 flex items-start gap-3 transition-colors">
              <div className="p-2 rounded-md bg-emerald-600 text-white shrink-0 mt-0.5">
                <TrendingUp className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1 mb-0.5">
                  <span className="font-semibold uppercase tracking-wider text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    Lucro Líquido Total
                  </span>
                  <span className="text-[9px] font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
                    Líquido
                  </span>
                </div>
                <div className="text-xl sm:text-2xl font-black font-mono tracking-tight text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {formatarMoeda(metricasTecnicasLucro.totalLucroLiquido)}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                  Margem Média: +{metricasTecnicasLucro.margemLiquidaMedia.toFixed(1)}%
                </div>
              </div>
            </div>

            {/* 2. Total de Impostos Deduzidos */}
            <div className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-md p-3.5 flex items-start gap-3 transition-colors">
              <div className="p-2 rounded-md bg-amber-600 text-white shrink-0 mt-0.5">
                <Receipt className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1 mb-0.5">
                  <span className="font-semibold uppercase tracking-wider text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    Impostos Totais
                  </span>
                  <span className="text-[9px] font-semibold text-amber-700 dark:text-amber-300 shrink-0">
                    Tributos
                  </span>
                </div>
                <div className="text-xl sm:text-2xl font-black font-mono tracking-tight text-amber-600 dark:text-amber-400 tabular-nums">
                  {formatarMoeda(metricasTecnicasLucro.totalImpostos)}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                  Alíquota Efetiva: {metricasTecnicasLucro.aliquotaMediaPonderada.toFixed(1)}%
                </div>
              </div>
            </div>

            {/* 3. Custo com Fornecedores */}
            <div className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-md p-3.5 flex items-start gap-3 transition-colors">
              <div className="p-2 rounded-md bg-blue-600 text-white shrink-0 mt-0.5">
                <Building2 className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1 mb-0.5">
                  <span className="font-semibold uppercase tracking-wider text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    Custo Fornecedores
                  </span>
                  <span className="text-[9px] font-semibold text-blue-700 dark:text-blue-300 shrink-0">
                    Compras
                  </span>
                </div>
                <div className="text-xl sm:text-2xl font-black font-mono tracking-tight text-blue-600 dark:text-blue-400 tabular-nums">
                  {formatarMoeda(metricasTecnicasLucro.totalCustoFornecedores)}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                  Retorno s/ Custo (ROI): +{metricasTecnicasLucro.retornoSobreCusto.toFixed(1)}%
                </div>
              </div>
            </div>

            {/* 4. Faturamento Ganho Analisado */}
            <div className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-md p-3.5 flex items-start gap-3 transition-colors">
              <div className="p-2 rounded-md bg-indigo-600 text-white shrink-0 mt-0.5">
                <CheckSquare className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1 mb-0.5">
                  <span className="font-semibold uppercase tracking-wider text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    Faturamento Ganho
                  </span>
                  <span className="text-[9px] font-semibold text-indigo-700 dark:text-indigo-300 shrink-0">
                    Arrematados
                  </span>
                </div>
                <div className="text-xl sm:text-2xl font-black font-mono tracking-tight text-indigo-600 dark:text-indigo-400 tabular-nums">
                  {formatarMoeda(metricasTecnicasLucro.totalFaturamentoGanho)}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                  Outros Custos / Frete: {formatarMoeda(metricasTecnicasLucro.totalOutrosCustos)}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Seção Principal: Mapa do Brasil + Ranking dos Estados Mais Atendidos */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Mapa Interativo (7 colunas no desktop) */}
        <div className="lg:col-span-7">
          <MapaBrasilInterativo
            estadosResumo={analises.listaEstados}
            estadoSelecionado={estadoFiltro}
            onSelecionarEstado={setEstadoFiltro}
          />
        </div>

        {/* Ranking dos Estados Que Mais Atendemos (5 colunas no desktop) */}
        <div className="lg:col-span-5 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Award className="w-4 h-4 text-amber-500" />
                  <span>Estados Que Mais Atendemos</span>
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Ranking por volume de prefeituras e valor licitado
                </p>
              </div>

              <span className="text-[11px] font-bold font-mono text-slate-500 dark:text-slate-400">
                {analises.estadosMaisAtendidos.length} ativos
              </span>
            </div>

            {/* Lista de Estados Atendidos */}
            <div className="mt-3 space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {analises.estadosMaisAtendidos.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  Nenhuma prefeitura com estado identificado ainda.
                </div>
              ) : (
                analises.estadosMaisAtendidos.map((est, index) => {
                  const isSelecionado = estadoFiltro === est.sigla;
                  const maxLics = analises.estadosMaisAtendidos[0]?.totalLicitacoes || 1;
                  const pctBarra = Math.round((est.totalLicitacoes / maxLics) * 100);

                  return (
                    <div
                      key={est.sigla}
                      onClick={() =>
                        setEstadoFiltro(estadoFiltro === est.sigla ? null : est.sigla)
                      }
                      className={`p-3 rounded-md border transition-colors cursor-pointer ${
                        isSelecionado
                          ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500 dark:border-blue-500'
                          : 'bg-slate-50 hover:bg-slate-100 dark:bg-slate-900/60 dark:hover:bg-slate-900 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-6 h-6 rounded flex items-center justify-center text-[11px] font-extrabold font-mono shrink-0 ${
                              index === 0
                                ? 'bg-amber-500 text-white'
                                : index === 1
                                ? 'bg-slate-300 dark:bg-slate-700 text-slate-800 dark:text-white'
                                : index === 2
                                ? 'bg-amber-700 text-white'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            #{index + 1}
                          </span>
                          <div className="min-w-0">
                            <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {est.nome} ({est.sigla})
                            </h4>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate">
                              Região {est.regiao} • {est.prefeituras.length}{' '}
                              {est.prefeituras.length === 1 ? 'órgão' : 'órgãos'}
                            </span>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-xs font-bold text-slate-900 dark:text-white block font-mono tabular-nums">
                            {est.totalLicitacoes}{' '}
                            {est.totalLicitacoes === 1 ? 'licitação' : 'licitações'}
                          </span>
                          <span className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold font-mono tabular-nums">
                            {formatarMoeda(est.totalValorProposta)}
                          </span>
                        </div>
                      </div>

                      {/* Barra de Progresso Relativa */}
                      <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full mt-2 overflow-hidden">
                        <div
                          className="h-full bg-blue-600 dark:bg-blue-500 rounded-full transition-all duration-300"
                          style={{ width: `${pctBarra}%` }}
                        />
                      </div>

                      {/* Lucro Estimado no Estado */}
                      {est.totalLucroLiquido > 0 && (
                        <div className="mt-1.5 pt-1.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[10px]">
                          <span className="text-slate-500 dark:text-slate-400">Lucro apurado:</span>
                          <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
                            {formatarMoeda(est.totalLucroLiquido)} ({est.margemMedia}%)
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Dica de interação */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>Clique para filtrar os dados deste estado</span>
            {estadoFiltro && (
              <button
                type="button"
                onClick={() => setEstadoFiltro(null)}
                className="text-blue-600 dark:text-blue-400 font-semibold hover:underline cursor-pointer"
              >
                Limpar seleção
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Gráficos de Evolução Mês a Mês e Distribuição */}
      <GraficosAnalise
        meses={analises.mesesOrdenados}
        modalidades={analises.modalidades}
        responsaveis={analises.responsaveis}
        topEstados={analises.estadosMaisAtendidos}
        coresResponsaveis={coresResponsaveis}
      />
        </>
      )}

      {/* Tabela de Licitações & Órgãos Filtrados com Detalhamento (exibida em Visão Geral e Performance) */}
      {subAba !== 'resumo_executivo' && (
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        {/* Topo da Tabela com Barra de Pesquisa */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Building2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Detalhamento dos Processos & Prefeituras</span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-2">
              <span>
                {estadoFiltro
                  ? `Mostrando processos de ${infoEstadoSelecionado?.nome} (${licitacoesFiltradas.length} encontrados)`
                  : `Todos os processos cadastrados no sistema (${licitacoesFiltradas.length} encontrados)`}
              </span>
              {responsavelFiltro && (
                <button
                  type="button"
                  onClick={() => setResponsavelFiltro(null)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 font-semibold cursor-pointer"
                >
                  <span>Resp.: {responsavelFiltro}</span>
                  <X className="w-3 h-3" />
                </button>
              )}
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={buscaTabela}
              onChange={e => setBuscaTabela(e.target.value)}
              placeholder="Pesquisar órgão, pregao..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500"
            />
          </div>
        </div>

        {/* Tabela de Dados */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-4">Órgão / Prefeitura</th>
                <th className="py-3 px-4">Estado (UF)</th>
                <th className="py-3 px-4">Processo / Pregão</th>
                <th className="py-3 px-4">Data</th>
                <th className="py-3 px-4">Responsável</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {licitacoesFiltradas.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-400">
                    Nenhuma licitação encontrada para os filtros selecionados.
                  </td>
                </tr>
              ) : (
                licitacoesFiltradas.map(lic => {
                  return (
                    <tr
                      key={lic.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors"
                    >
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                        {lic.orgao}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-bold font-mono px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs inline-block">
                          {lic.uf || detectarEstado(lic.orgao, contatos)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                        {lic.processo_pregao}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {lic.data_cadastro}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          style={obterEstiloCorResponsavel(lic.responsavel || 'Gustavo', coresResponsaveis).badgeStyle}
                          className="gws-resp-badge inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-semibold"
                        >
                          {lic.responsavel || 'Não informado'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {lic.homologada ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Homologada</span>
                          </span>
                        ) : lic.acompanhamento ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                            <Eye className="w-3.5 h-3.5" />
                            <span>Acompanhamento</span>
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">Em andamento</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            if (onSelecionarLicitacao) onSelecionarLicitacao(lic.id);
                            if (onNavegarPara) onNavegarPara('montar');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-blue-600 hover:text-white dark:bg-slate-800 dark:hover:bg-blue-600 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <span>Ver Proposta</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}
    </div>
  );
};
