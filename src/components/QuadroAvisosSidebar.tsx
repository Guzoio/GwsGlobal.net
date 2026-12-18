import React, { useEffect, useMemo, useState } from 'react';
import {
  ClipboardList,
  Clock,
  AlertTriangle,
  CalendarClock,
  EyeOff,
  CheckCircle2,
  User,
  ChevronRight,
} from 'lucide-react';
import { Licitacao } from '../types';
import {
  diferencaEmDiasParaHoje,
  formatarDataPtBr,
  normalizarData,
} from '../utils/cobrancasCalculo';
import { obterEstiloCorResponsavel } from '../utils/responsaveisCores';

interface QuadroAvisosSidebarProps {
  licitacoes?: Licitacao[];
  coresResponsaveis?: Record<string, string>;
  onAbrirLicitacao?: (licitacaoId: number) => void;
}

type CategoriaAviso =
  | 'atrasado'
  | 'hoje'
  | 'proximo'
  | 'sem_acompanhar';

type FiltroAba = 'todos' | 'agenda' | 'pendencias';

interface AvisoItem {
  id: string;
  licitacaoId: number;
  orgao: string;
  processoPregao: string;
  responsavel: string;
  categoria: CategoriaAviso;
  dataReferenciaLabel: string;
  horarioLabel?: string;
  horarioPassado?: boolean;
  detalhe: string;
  ordem: number;
  sortDate: number;
}

function formatarDiaMes(dataStr?: string): string {
  const d = normalizarData(dataStr);
  if (!d) return '';
  const dia = String(d.getDate()).padStart(2, '0');
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  return `${dia}/${mes}`;
}

function obterTimestampData(dataStr?: string): number {
  const d = normalizarData(dataStr);
  return d ? d.getTime() : Number.MAX_SAFE_INTEGER;
}

export const QuadroAvisosSidebar: React.FC<QuadroAvisosSidebarProps> = ({
  licitacoes = [],
  coresResponsaveis,
  onAbrirLicitacao,
}) => {
  const [filtroAba, setFiltroAba] = useState<FiltroAba>('todos');
  const [filtroResponsavel, setFiltroResponsavel] = useState<string>('todos');
  const [tickMinuto, setTickMinuto] = useState<number>(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setTickMinuto((v) => v + 1);
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const avisos = useMemo<AvisoItem[]>(() => {
    const agora = new Date();
    const horaAtual = `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`;
    const lista: AvisoItem[] = [];

    for (const lic of licitacoes) {
      if (!lic || lic.deletedAt || lic.homologada) continue;
      if ((lic.modalidade || '').trim().toLowerCase() === 'compra direta') continue;
      const responsavel = (lic.responsavel || '').trim() || 'Sem resp.';
      const processoPregao = (lic.processo_pregao || '').trim();

      if (lic.acompanhamento) {
        if (lic.avisoConcluido) continue;

        if (lic.avisoData) {
          const diff = diferencaEmDiasParaHoje(lic.avisoData);
          if (diff === null) continue;

          const diaMes = formatarDiaMes(lic.avisoData);
          const hora = (lic.avisoHora || '').trim();
          const msg = (lic.avisoMensagem || '').trim();

          if (diff < 0) {
            const diasAtraso = Math.abs(diff);
            lista.push({
              id: `atrasado_${lic.id}`,
              licitacaoId: Number(lic.id),
              orgao: lic.orgao,
              processoPregao,
              responsavel,
              categoria: 'atrasado',
              dataReferenciaLabel: `${diaMes} · ${diasAtraso}d atraso`,
              horarioLabel: hora || undefined,
              detalhe: msg || 'Retorno vencido — conferir situação no portal.',
              ordem: 0,
              sortDate: obterTimestampData(lic.avisoData),
            });
          } else if (diff === 0) {
            const jaPassou = Boolean(hora && horaAtual >= hora);
            lista.push({
              id: `hoje_${lic.id}`,
              licitacaoId: Number(lic.id),
              orgao: lic.orgao,
              processoPregao,
              responsavel,
              categoria: 'hoje',
              dataReferenciaLabel: 'Hoje',
              horarioLabel: hora || undefined,
              horarioPassado: jaPassou,
              detalhe:
                msg ||
                (jaPassou
                  ? 'Horário atingido — verificar disputa agora.'
                  : 'Retorno agendado para hoje.'),
              ordem: 1,
              sortDate: hora
                ? Number(hora.replace(':', ''))
                : 9999,
            });
          } else {
            lista.push({
              id: `prox_${lic.id}`,
              licitacaoId: Number(lic.id),
              orgao: lic.orgao,
              processoPregao,
              responsavel,
              categoria: 'proximo',
              dataReferenciaLabel: diff === 1 ? 'Amanhã' : `${diaMes} · em ${diff}d`,
              horarioLabel: hora || undefined,
              detalhe: msg || 'Acompanhamento programado.',
              ordem: 4,
              sortDate: obterTimestampData(lic.avisoData),
            });
          }
        }
      } else {
        // Não está marcada com olho (acompanhamento) nem homologada: lembrar se foi cadastrada antes de hoje
        const diffCad = diferencaEmDiasParaHoje(lic.data_cadastro);
        if (diffCad !== null && diffCad <= -1 && diffCad >= -30) {
          const diasSem = Math.abs(diffCad);
          const dataPt = formatarDataPtBr(lic.data_cadastro);
          lista.push({
            id: `semacomp_${lic.id}`,
            licitacaoId: Number(lic.id),
            orgao: lic.orgao,
            processoPregao,
            responsavel,
            categoria: 'sem_acompanhar',
            dataReferenciaLabel: `${formatarDiaMes(lic.data_cadastro)} · há ${diasSem}d`,
            detalhe: `Feita em ${dataPt.slice(0, 5)} sem olho nem homologação — conferir se precisa marcar.`,
            ordem: 2,
            sortDate: -obterTimestampData(lic.data_cadastro),
          });
        }
      }
    }

    return lista.sort((a, b) => {
      if (a.ordem !== b.ordem) return a.ordem - b.ordem;
      return a.sortDate - b.sortDate;
    });
  }, [licitacoes, tickMinuto]);

  // Resumo por responsável para filtrar rapidamente o dia de cada um
  const resumoResponsaveis = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const item of avisos) {
      mapa.set(item.responsavel, (mapa.get(item.responsavel) || 0) + 1);
    }
    return Array.from(mapa.entries()).sort((a, b) => b[1] - a[1]);
  }, [avisos]);

  // Se o responsável filtrado não existir mais na lista, volta para todos
  useEffect(() => {
    if (
      filtroResponsavel !== 'todos' &&
      !resumoResponsaveis.some(([nome]) => nome === filtroResponsavel)
    ) {
      setFiltroResponsavel('todos');
    }
  }, [filtroResponsavel, resumoResponsaveis]);

  const contadoresAbas = useMemo(() => {
    const base =
      filtroResponsavel === 'todos'
        ? avisos
        : avisos.filter((a) => a.responsavel === filtroResponsavel);
    return {
      todos: base.length,
      agenda: base.filter(
        (a) => a.categoria === 'atrasado' || a.categoria === 'hoje' || a.categoria === 'proximo'
      ).length,
      pendencias: base.filter((a) => a.categoria === 'sem_acompanhar').length,
    };
  }, [avisos, filtroResponsavel]);

  const avisosFiltrados = useMemo(() => {
    return avisos.filter((a) => {
      if (filtroResponsavel !== 'todos' && a.responsavel !== filtroResponsavel) {
        return false;
      }
      if (filtroAba === 'agenda') {
        return a.categoria === 'atrasado' || a.categoria === 'hoje' || a.categoria === 'proximo';
      }
      if (filtroAba === 'pendencias') {
        return a.categoria === 'sem_acompanhar';
      }
      return true;
    });
  }, [avisos, filtroAba, filtroResponsavel]);

  const totalCriticos = useMemo(
    () => avisos.filter((a) => a.categoria === 'atrasado' || a.categoria === 'hoje').length,
    [avisos]
  );

  const renderBadgeCategoria = (item: AvisoItem) => {
    switch (item.categoria) {
      case 'atrasado':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-700 dark:text-rose-300 whitespace-nowrap">
            <AlertTriangle className="w-3 h-3 shrink-0" />
            <span>Atrasado</span>
          </span>
        );
      case 'hoje':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800 dark:text-amber-300 whitespace-nowrap">
            <Clock className="w-3 h-3 shrink-0" />
            <span>{item.horarioPassado ? 'Atenção agora' : 'Hoje'}</span>
          </span>
        );
      case 'proximo':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#0F2C59] dark:text-blue-300 whitespace-nowrap">
            <CalendarClock className="w-3 h-3 shrink-0" />
            <span>Agendado</span>
          </span>
        );
      case 'sem_acompanhar':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
            <EyeOff className="w-3 h-3 shrink-0" />
            <span>Sem olho/homol.</span>
          </span>
        );
    }
  };

  const getEstiloCard = (categoria: CategoriaAviso) => {
    switch (categoria) {
      case 'atrasado':
        return 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-200/90 dark:border-rose-900/50 hover:border-rose-300 dark:hover:border-rose-800';
      case 'hoje':
        return 'bg-amber-50/80 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/50 hover:border-amber-300 dark:hover:border-amber-700';
      case 'sem_acompanhar':
        return 'bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600';
      case 'proximo':
      default:
        return 'bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700';
    }
  };

  return (
    <section
      aria-label="Quadro de Avisos Diários"
      className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 flex-1 min-h-[220px] flex flex-col overflow-hidden"
    >
      {/* Cabeçalho do Quadro */}
      <div className="flex items-center justify-between gap-2 px-1 mb-2 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <ClipboardList className="w-3.5 h-3.5 text-[#0F2C59] dark:text-blue-300 shrink-0" />
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider truncate">
            Quadro de Avisos
          </span>
        </div>
        {avisos.length > 0 && (
          <span
            className={`text-[10px] font-mono font-semibold tabular-nums px-1.5 py-0.5 rounded border shrink-0 ${
              totalCriticos > 0
                ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300'
                : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            {avisos.length}
          </span>
        )}
      </div>

      {/* Filtro rápido: Todos | Agenda | Pendências */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-md bg-slate-100 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 mb-2 shrink-0">
        {(
          [
            { id: 'todos', label: 'Todos', count: contadoresAbas.todos },
            { id: 'agenda', label: 'Agenda', count: contadoresAbas.agenda },
            { id: 'pendencias', label: 'Pend.', count: contadoresAbas.pendencias },
          ] as const
        ).map((aba) => {
          const ativa = filtroAba === aba.id;
          return (
            <button
              key={aba.id}
              type="button"
              onClick={() => setFiltroAba(aba.id)}
              className={`px-1.5 py-1 rounded text-[10px] font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
                ativa
                  ? 'bg-[#0F2C59] dark:bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-800/70'
              }`}
            >
              <span>{aba.label}</span>
              <span
                className={`font-mono tabular-nums text-[9px] ${
                  ativa ? 'text-blue-100' : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                {aba.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filtro por responsável (ver o que cada um precisa olhar hoje) */}
      {resumoResponsaveis.length > 0 && (
        <div className="flex flex-wrap items-center gap-1 mb-2 shrink-0 px-0.5">
          <button
            type="button"
            onClick={() => setFiltroResponsavel('todos')}
            className={`px-2 py-0.5 rounded text-[10px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              filtroResponsavel === 'todos'
                ? 'bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900 border-slate-800 dark:border-slate-200'
                : 'bg-white dark:bg-slate-900/60 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Todos ({avisos.length})
          </button>
          {resumoResponsaveis.map(([nome, qtd]) => {
            const ativo = filtroResponsavel === nome;
            const estilo = obterEstiloCorResponsavel(nome, coresResponsaveis);
            return (
              <button
                key={nome}
                type="button"
                onClick={() => setFiltroResponsavel((prev) => (prev === nome ? 'todos' : nome))}
                style={ativo ? estilo.badgeStyle : undefined}
                title={`Filtrar avisos de ${nome}`}
                className={`px-2 py-0.5 rounded text-[10px] font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap ${
                  ativo
                    ? 'gws-resp-badge ring-1 ring-current/25'
                    : 'bg-white dark:bg-slate-900/60 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span className="truncate max-w-[82px]">{nome}</span>
                <span className="font-mono tabular-nums opacity-80">{qtd}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Lista rolável de avisos do dia */}
      <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 space-y-1.5 pb-1">
        {avisosFiltrados.length === 0 ? (
          <div className="h-full min-h-[110px] flex flex-col items-center justify-center text-center px-3 py-5 rounded-md border border-dashed border-slate-300 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 mb-1.5" />
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Tudo em dia por aqui
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
              Nenhum acompanhamento ou licitação pendente neste filtro.
            </p>
          </div>
        ) : (
          avisosFiltrados.map((item) => {
            const estiloResp = obterEstiloCorResponsavel(item.responsavel, coresResponsaveis);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onAbrirLicitacao?.(item.licitacaoId)}
                className={`w-full text-left p-2 rounded-md border transition-colors cursor-pointer group ${getEstiloCard(
                  item.categoria
                )}`}
                title={`Abrir ${item.orgao} em Minhas Licitações`}
              >
                {/* Linha 1: Categoria + Data / Horário */}
                <div className="flex items-center justify-between gap-1.5 mb-1">
                  {renderBadgeCategoria(item)}
                  <span className="text-[10px] font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {item.dataReferenciaLabel}
                    {item.horarioLabel ? ` · ${item.horarioLabel}` : ''}
                  </span>
                </div>

                {/* Linha 2: Órgão / Prefeitura + seta discreta */}
                <div className="flex items-start justify-between gap-1">
                  <div className="text-[11px] font-semibold text-slate-900 dark:text-slate-100 leading-tight line-clamp-1">
                    {item.orgao}
                  </div>
                  <ChevronRight className="w-3 h-3 text-slate-400 group-hover:text-[#0F2C59] dark:group-hover:text-blue-300 shrink-0 mt-0.5 transition-transform group-hover:translate-x-0.5" />
                </div>

                {/* Linha 3: Observação / Lembrete */}
                <p className="text-[10px] text-slate-600 dark:text-slate-400 leading-snug mt-0.5 line-clamp-2">
                  {item.detalhe}
                </p>

                {/* Linha 4: Responsável + Número do pregão */}
                <div className="flex items-center justify-between gap-1.5 mt-1.5 pt-1 border-t border-slate-200/70 dark:border-slate-800/80">
                  <span
                    style={estiloResp.badgeStyle}
                    className="gws-resp-badge inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9px] font-semibold leading-none max-w-[115px] truncate"
                  >
                    <User className="w-2.5 h-2.5 shrink-0 opacity-80" />
                    <span className="truncate">{item.responsavel}</span>
                  </span>
                  {item.processoPregao && (
                    <span className="text-[9px] font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate max-w-[130px]">
                      {item.processoPregao}
                    </span>
                  )}
                </div>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
};
