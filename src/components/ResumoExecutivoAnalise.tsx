import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
  LabelList,
  AreaChart,
  Area,
  Legend,
} from 'recharts';
import { BarChart3, TrendingUp, Layers, DollarSign, Award, X } from 'lucide-react';
import { ResumoMensal, ResumoModalidade } from '../utils/geoBrasil';
import { formatarMoeda } from '../utils/numberToWordsPtBr';

interface ResumoExecutivoAnaliseProps {
  modalidades: ResumoModalidade[];
  meses: ResumoMensal[];
  kpis: {
    totalLicitacoes: number;
    totalHomologadas: number;
    taxaSucesso: number;
    faturamentoGlobal: number;
    valorGanhoGlobal: number;
    lucroLiquidoGlobal: number;
    margemMediaGlobal: number;
  };
  estadoFiltroLabel?: string | null;
  onLimparFiltroEstado?: () => void;
}

interface DadoModalidadeGrafico extends ResumoModalidade {
  nomeEixo: string;
  cor: string;
}

interface DadoMensalAcumulado {
  chave: string;
  label: string;
  totalLicitacoes: number;
  licitacoesAcumuladas: number;
  propostoMes: number;
  ganhoMes: number;
  lucroMes: number;
  acumuladoProposto: number;
  acumuladoGanho: number;
  acumuladoLucro: number;
}

interface RechartsTooltipItem<T> {
  name?: string;
  value?: number;
  color?: string;
  dataKey?: string;
  payload?: T;
}

interface CustomTooltipProps<T> {
  active?: boolean;
  payload?: RechartsTooltipItem<T>[];
  label?: string;
}

const CORES_MODALIDADES = [
  '#0F2C59',
  '#2563EB',
  '#059669',
  '#D97706',
  '#7C3AED',
  '#0891B2',
  '#475569',
];

function formatarMoedaCompacta(valor: number): string {
  const abs = Math.abs(valor);
  const sinal = valor < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sinal}R$ ${(abs / 1_000_000).toLocaleString('pt-BR', {
      maximumFractionDigits: 1,
    })}M`;
  }
  if (abs >= 1_000) {
    return `${sinal}R$ ${(abs / 1_000).toLocaleString('pt-BR', {
      maximumFractionDigits: 0,
    })}k`;
  }
  return `${sinal}R$ ${abs.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`;
}

function abreviarModalidade(nome: string): string {
  const limpo = nome.trim();
  if (limpo.length <= 18) return limpo;
  return `${limpo.slice(0, 16)}…`;
}

const TooltipModalidade: React.FC<CustomTooltipProps<DadoModalidadeGrafico>> = ({
  active,
  payload,
}) => {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }

  const item = payload[0].payload;
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md px-3 py-2.5 text-xs text-slate-800 dark:text-slate-100">
      <div className="font-bold text-slate-900 dark:text-white mb-1">{item.modalidade}</div>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500 dark:text-slate-400">Total de licitações:</span>
          <span className="font-mono font-bold tabular-nums text-blue-600 dark:text-blue-400">
            {item.quantidade} ({item.porcentagem}%)
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500 dark:text-slate-400">Volume proposto:</span>
          <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
            {formatarMoeda(item.valorTotal)}
          </span>
        </div>
      </div>
    </div>
  );
};

const TooltipFinanceiroAcumulado: React.FC<
  CustomTooltipProps<DadoMensalAcumulado> & { modoSerie: 'lucro' | 'ganho' }
> = ({ active, payload, modoSerie }) => {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }

  const d = payload[0].payload;
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md px-3.5 py-2.5 text-xs text-slate-800 dark:text-slate-100 min-w-[230px]">
      <div className="flex items-center justify-between gap-3 pb-1.5 mb-1.5 border-b border-slate-100 dark:border-slate-800">
        <span className="font-bold text-slate-900 dark:text-white">{d.label}</span>
        <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
          {d.totalLicitacoes} no mês · {d.licitacoesAcumuladas} acum.
        </span>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500 dark:text-slate-400">Acumulado Proposto:</span>
          <span className="font-mono font-bold tabular-nums text-blue-600 dark:text-blue-400">
            {formatarMoeda(d.acumuladoProposto)}
          </span>
        </div>

        {modoSerie === 'lucro' ? (
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-500 dark:text-slate-400">Acumulado Lucro:</span>
            <span className="font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatarMoeda(d.acumuladoLucro)}
            </span>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-500 dark:text-slate-400">Acumulado Ganho:</span>
            <span className="font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatarMoeda(d.acumuladoGanho)}
            </span>
          </div>
        )}

        <div className="pt-1.5 mt-1.5 border-t border-slate-100 dark:border-slate-800 space-y-1 text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex items-center justify-between gap-4">
            <span>Proposto no mês:</span>
            <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
              {formatarMoeda(d.propostoMes)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span>{modoSerie === 'lucro' ? 'Lucro no mês:' : 'Ganho no mês:'}</span>
            <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
              {formatarMoeda(modoSerie === 'lucro' ? d.lucroMes : d.ganhoMes)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ResumoExecutivoAnalise: React.FC<ResumoExecutivoAnaliseProps> = ({
  modalidades,
  meses,
  kpis,
  estadoFiltroLabel,
  onLimparFiltroEstado,
}) => {
  const [modoSerieFinanceira, setModoSerieFinanceira] = useState<'lucro' | 'ganho'>('lucro');

  const dadosModalidades: DadoModalidadeGrafico[] = useMemo(() => {
    return [...modalidades]
      .sort((a, b) => b.quantidade - a.quantidade || b.valorTotal - a.valorTotal)
      .map((item, idx) => ({
        ...item,
        nomeEixo: abreviarModalidade(item.modalidade),
        cor: CORES_MODALIDADES[idx % CORES_MODALIDADES.length],
      }));
  }, [modalidades]);

  const dadosAcumuladosMensais: DadoMensalAcumulado[] = useMemo(() => {
    let somaProposto = 0;
    let somaGanho = 0;
    let somaLucro = 0;
    let somaLicitacoes = 0;

    return meses.map(m => {
      somaProposto += m.valorProposta;
      somaGanho += m.valorGanho;
      somaLucro += m.lucroLiquido;
      somaLicitacoes += m.totalLicitacoes;

      return {
        chave: m.chave,
        label: m.label,
        totalLicitacoes: m.totalLicitacoes,
        licitacoesAcumuladas: somaLicitacoes,
        propostoMes: m.valorProposta,
        ganhoMes: m.valorGanho,
        lucroMes: m.lucroLiquido,
        acumuladoProposto: Math.round(somaProposto * 100) / 100,
        acumuladoGanho: Math.round(somaGanho * 100) / 100,
        acumuladoLucro: Math.round(somaLucro * 100) / 100,
      };
    });
  }, [meses]);

  const modalidadeLider = dadosModalidades[0] || null;
  const ticketMedio =
    kpis.totalLicitacoes > 0 ? kpis.faturamentoGlobal / kpis.totalLicitacoes : 0;

  return (
    <div className="space-y-5">
      {/* Faixa contextual quando há filtro por estado ativo */}
      {estadoFiltroLabel && (
        <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
          <span className="text-blue-800 dark:text-blue-200 font-medium">
            Exibindo resumo executivo filtrado para <strong className="font-bold">{estadoFiltroLabel}</strong>.
          </span>
          {onLimparFiltroEstado && (
            <button
              type="button"
              onClick={onLimparFiltroEstado}
              className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-300 font-semibold hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Ver todos os estados</span>
            </button>
          )}
        </div>
      )}

      {/* KPIs Executivos */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">
              Modalidade Principal
            </span>
            <Award className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
          </div>
          <div
            className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate"
            title={modalidadeLider?.modalidade || 'Sem dados'}
          >
            {modalidadeLider ? modalidadeLider.modalidade : 'Sem registros'}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
            {modalidadeLider
              ? `${modalidadeLider.quantidade} licitações · ${modalidadeLider.porcentagem}% do total`
              : '0 licitações'}
          </div>
        </div>

        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">
              Volume Acumulado Proposto
            </span>
            <DollarSign className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
          </div>
          <div className="text-lg sm:text-xl font-extrabold text-blue-600 dark:text-blue-400 font-mono tabular-nums truncate">
            {formatarMoeda(kpis.faturamentoGlobal)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
            {kpis.totalLicitacoes} processos · {meses.length}{' '}
            {meses.length === 1 ? 'mês ativo' : 'meses ativos'}
          </div>
        </div>

        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">
              Lucro Acumulado
            </span>
            <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          </div>
          <div className="text-lg sm:text-xl font-extrabold text-emerald-600 dark:text-emerald-400 font-mono tabular-nums truncate">
            {formatarMoeda(kpis.lucroLiquidoGlobal)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
            Margem média {kpis.margemMediaGlobal}% · {kpis.totalHomologadas} homologadas
          </div>
        </div>

        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">
              Ticket Médio / Processo
            </span>
            <Layers className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          </div>
          <div className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white font-mono tabular-nums truncate">
            {formatarMoeda(ticketMedio)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
            Taxa de homologação: {kpis.taxaSucesso}%
          </div>
        </div>
      </div>

      {/* Gráficos Recharts Principais */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* 1. Gráfico Recharts: Total de Licitações por Modalidade */}
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-4 sm:p-5 flex flex-col">
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <span>Total de Licitações por Modalidade</span>
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Distribuição quantitativa e volume proposto por modalidade de disputa
              </p>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
              {dadosModalidades.length}{' '}
              {dadosModalidades.length === 1 ? 'modalidade' : 'modalidades'}
            </span>
          </div>

          {dadosModalidades.length === 0 ? (
            <div className="flex-1 min-h-[300px] flex items-center justify-center text-xs text-slate-400">
              Nenhuma licitação cadastrada para gerar o gráfico por modalidade.
            </div>
          ) : (
            <>
              <div className="w-full h-[300px] min-w-0 pt-4">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={dadosModalidades}
                    margin={{ top: 22, right: 16, left: 0, bottom: 16 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#94a3b8"
                      strokeOpacity={0.22}
                    />
                    <XAxis
                      dataKey="nomeEixo"
                      tick={{ fill: '#64748b', fontSize: 11 }}
                      axisLine={{ stroke: '#cbd5e1', strokeOpacity: 0.5 }}
                      tickLine={false}
                      interval={0}
                      angle={dadosModalidades.length > 4 ? -15 : 0}
                      textAnchor={dadosModalidades.length > 4 ? 'end' : 'middle'}
                      height={dadosModalidades.length > 4 ? 48 : 30}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: '#64748b', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      width={36}
                    />
                    <Tooltip
                      content={<TooltipModalidade />}
                      cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                    />
                    <Bar
                      dataKey="quantidade"
                      name="Licitações"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={56}
                    >
                      {dadosModalidades.map((entry, idx) => (
                        <Cell key={`mod-cell-${idx}`} fill={entry.cor} />
                      ))}
                      <LabelList
                        dataKey="quantidade"
                        position="top"
                        fill="#64748b"
                        fontSize={11}
                        fontWeight={700}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Tabela compacta de modalidades */}
              <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                      <th className="py-2 pr-3">Modalidade</th>
                      <th className="py-2 px-3 text-right">Qtd</th>
                      <th className="py-2 px-3 text-right">Part.</th>
                      <th className="py-2 pl-3 text-right">Volume Proposto</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {dadosModalidades.map((mod, idx) => (
                      <tr key={`${mod.modalidade}-${idx}`}>
                        <td className="py-2 pr-3 font-medium text-slate-800 dark:text-slate-200">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-xs shrink-0"
                              style={{ backgroundColor: mod.cor }}
                            />
                            <span className="truncate">{mod.modalidade}</span>
                          </div>
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                          {mod.quantidade}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {mod.porcentagem}%
                        </td>
                        <td className="py-2 pl-3 text-right font-mono tabular-nums font-semibold text-blue-600 dark:text-blue-400">
                          {formatarMoeda(mod.valorTotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* 2. Gráfico Recharts: Volume Financeiro Mensal Acumulado */}
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-4 sm:p-5 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Volume Financeiro Mensal Acumulado</span>
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Curva acumulada mês a mês do montante financeiro em licitações
              </p>
            </div>

            <div className="flex items-center bg-slate-100 dark:bg-slate-900 p-0.5 rounded-md border border-slate-200 dark:border-slate-800 text-[11px] self-start sm:self-auto shrink-0">
              <button
                type="button"
                onClick={() => setModoSerieFinanceira('lucro')}
                className={`px-2.5 py-1 rounded font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  modoSerieFinanceira === 'lucro'
                    ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 border border-slate-200 dark:border-slate-700'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Proposto + Lucro
              </button>
              <button
                type="button"
                onClick={() => setModoSerieFinanceira('ganho')}
                className={`px-2.5 py-1 rounded font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  modoSerieFinanceira === 'ganho'
                    ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 border border-slate-200 dark:border-slate-700'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Proposto + Ganho
              </button>
            </div>
          </div>

          {dadosAcumuladosMensais.length === 0 ? (
            <div className="flex-1 min-h-[300px] flex items-center justify-center text-xs text-slate-400">
              Nenhum dado mensal disponível para calcular o volume acumulado.
            </div>
          ) : (
            <>
              <div className="w-full h-[300px] min-w-0 pt-4">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={dadosAcumuladosMensais}
                    margin={{ top: 16, right: 16, left: 4, bottom: 8 }}
                  >
                    <defs>
                      <linearGradient id="gradAcumuladoProposto" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563EB" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#2563EB" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="gradAcumuladoSecundario" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#059669" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#94a3b8"
                      strokeOpacity={0.22}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: '#64748b', fontSize: 11 }}
                      axisLine={{ stroke: '#cbd5e1', strokeOpacity: 0.5 }}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={v => formatarMoedaCompacta(Number(v))}
                      tick={{ fill: '#64748b', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      width={72}
                    />
                    <Tooltip
                      content={
                        <TooltipFinanceiroAcumulado modoSerie={modoSerieFinanceira} />
                      }
                    />
                    <Legend
                      wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }}
                    />
                    <Area
                      type="monotone"
                      dataKey="acumuladoProposto"
                      name="Acumulado Proposto"
                      stroke="#2563EB"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#gradAcumuladoProposto)"
                      activeDot={{ r: 5 }}
                    />
                    <Area
                      type="monotone"
                      dataKey={
                        modoSerieFinanceira === 'lucro'
                          ? 'acumuladoLucro'
                          : 'acumuladoGanho'
                      }
                      name={
                        modoSerieFinanceira === 'lucro'
                          ? 'Acumulado Lucro Líquido'
                          : 'Acumulado Valor Ganho'
                      }
                      stroke="#059669"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#gradAcumuladoSecundario)"
                      activeDot={{ r: 5 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* Tabela compacta mensal acumulada */}
              <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 overflow-x-auto max-h-[210px]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                      <th className="py-2 pr-2">Mês</th>
                      <th className="py-2 px-2 text-right">Lics</th>
                      <th className="py-2 px-2 text-right">No Mês</th>
                      <th className="py-2 px-2 text-right">Acum. Proposto</th>
                      <th className="py-2 pl-2 text-right">
                        {modoSerieFinanceira === 'lucro' ? 'Acum. Lucro' : 'Acum. Ganho'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {dadosAcumuladosMensais.map(m => (
                      <tr key={m.chave}>
                        <td className="py-2 pr-2 font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {m.label}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {m.totalLicitacoes}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {formatarMoeda(m.propostoMes)}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums font-semibold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                          {formatarMoeda(m.acumuladoProposto)}
                        </td>
                        <td className="py-2 pl-2 text-right font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                          {formatarMoeda(
                            modoSerieFinanceira === 'lucro'
                              ? m.acumuladoLucro
                              : m.acumuladoGanho
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
