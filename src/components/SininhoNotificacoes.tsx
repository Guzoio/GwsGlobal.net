import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Bell,
  Volume2,
  ArrowRight,
  CheckCircle2,
  Eye,
  Check,
  X,
  AlertTriangle,
  Calendar,
  Clock,
  FileText,
  User,
  MessageSquare,
  Building2,
} from 'lucide-react';
import { AlertaCobranca } from '../types';
import { LiquidButtonFill } from './LiquidButtons';
import { formatarDataPtBr } from '../utils/cobrancasCalculo';
import { obterEstiloCorResponsavel } from '../utils/responsaveisCores';

interface SininhoNotificacoesProps {
  alertas: AlertaCobranca[];
  onNavegarParaAlerta?: (alerta: AlertaCobranca) => void;
  onTestarSom: () => void;
  onConcluirAvisoPregoeiro?: (licitacaoId: number) => void;
  coresResponsaveis?: Record<string, string>;
}

export const SininhoNotificacoes: React.FC<SininhoNotificacoesProps> = ({
  alertas,
  onNavegarParaAlerta,
  onTestarSom,
  onConcluirAvisoPregoeiro,
  coresResponsaveis,
}) => {
  const [aberto, setAberto] = useState(false);
  const [filtro, setFiltro] = useState<'todos' | 'pregoeiro' | 'hoje'>('todos');
  const [alertaSelecionado, setAlertaSelecionado] = useState<AlertaCobranca | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Fecha o dropdown se clicar fora
  useEffect(() => {
    const handleClickFora = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setAberto(false);
      }
    };
    if (aberto) {
      document.addEventListener('mousedown', handleClickFora);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickFora);
    };
  }, [aberto]);

  // Fecha o card de detalhes com ESC
  useEffect(() => {
    if (!alertaSelecionado) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAlertaSelecionado(null);
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [alertaSelecionado]);

  // Contagens
  const totalAlertas = alertas.length;
  const alertasPregoeiro = alertas.filter(a => a.tipo === 'pregoeiro_retorno');
  const alertasHoje = alertas.filter(a => a.diasRestantes === 0);

  const alertasFiltrados = alertas.filter(a => {
    if (filtro === 'pregoeiro') return a.tipo === 'pregoeiro_retorno';
    if (filtro === 'hoje') return a.diasRestantes === 0;
    return true;
  });

  const getIconeAlerta = (tipo: AlertaCobranca['tipo']) => {
    switch (tipo) {
      case 'pregoeiro_retorno':
        return <Eye className="w-4 h-4 text-amber-500" />;
      default:
        return <AlertTriangle className="w-4 h-4 text-slate-500" />;
    }
  };

  const formatarDataExibicao = (alerta: AlertaCobranca) => {
    if (!alerta.dataLimite) return 'Data não informada';
    if (alerta.dataLimite.includes('/')) return alerta.dataLimite;
    return formatarDataPtBr(alerta.dataLimite) || alerta.dataLimite;
  };

  const estiloRespSelecionado = alertaSelecionado?.responsavel
    ? obterEstiloCorResponsavel(alertaSelecionado.responsavel, coresResponsaveis)
    : null;

  return (
    <div className="relative inline-block" ref={dropdownRef}>
      {/* Botão do Sininho (pisca e balança quando há notificações ativas) */}
      <button
        type="button"
        data-liquid-custom="true"
        onClick={() => setAberto(prev => !prev)}
        className={`group relative p-2.5 rounded-md border transition-colors cursor-pointer flex items-center justify-center active:scale-95 ${
          aberto
            ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-400 dark:border-blue-500 text-blue-600 dark:text-blue-300'
            : totalAlertas > 0
            ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-400 dark:border-rose-500 text-rose-600 dark:text-rose-400 gws-bell-button-active'
            : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
        }`}
        title={
          totalAlertas > 0
            ? `${totalAlertas} alerta(s) ativo(s)! Clique para visualizar.`
            : 'Notificações (Nenhum alerta pendente)'
        }
      >
        <LiquidButtonFill
          ativo={aberto}
          hoverFill
          fillClass={
            totalAlertas > 0 && !aberto
              ? 'bg-rose-100 dark:bg-rose-600/35'
              : 'bg-blue-100 dark:bg-blue-600/35'
          }
        />
        <Bell
          className={`relative z-10 w-4 h-4 ${
            totalAlertas > 0 && !aberto ? 'gws-bell-icon-ring' : ''
          }`}
        />

        {/* Contador de Notificações */}
        {totalAlertas > 0 && (
          <span
            className={`absolute -top-1.5 -right-1.5 min-w-[18px] h-4.5 px-1 rounded bg-rose-600 text-white text-[10px] font-bold font-mono flex items-center justify-center border border-white dark:border-[#0F172A] ${
              !aberto ? 'gws-bell-badge-blink' : ''
            }`}
          >
            {totalAlertas > 99 ? '99+' : totalAlertas}
          </span>
        )}
      </button>

      {/* Painel Dropdown do Sininho */}
      {aberto && (
        <div className="absolute right-0 mt-2 w-[340px] sm:w-[420px] max-w-[95vw] bg-white dark:bg-[#0F172A] rounded-lg border border-slate-200 dark:border-slate-800 z-50 overflow-hidden shadow-xl animate-in fade-in slide-in-from-top-1">
          {/* Header do Painel */}
          <div className="p-3.5 sm:p-4 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-md bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-300">
                <Bell className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <span>Alertas & Avisos</span>
                  {totalAlertas > 0 && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold font-mono bg-rose-600 text-white">
                      {totalAlertas}
                    </span>
                  )}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Retornos do pregoeiro e acompanhamentos
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onTestarSom}
                title="Testar aviso sonoro de notificação"
                className="p-1.5 rounded-md text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setAberto(false)}
                className="p-1.5 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                title="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Filtros Rápidos */}
          {totalAlertas > 0 && (
            <div className="px-3.5 py-2 bg-slate-100 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => setFiltro('todos')}
                className={`px-2.5 py-1 rounded font-semibold transition-colors cursor-pointer ${
                  filtro === 'todos'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                Todos ({totalAlertas})
              </button>
              {alertasPregoeiro.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFiltro('pregoeiro')}
                  className={`px-2.5 py-1 rounded font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                    filtro === 'pregoeiro'
                      ? 'bg-amber-600 text-white'
                      : 'text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30'
                  }`}
                >
                  <Eye className="w-3 h-3" />
                  <span>Pregoeiro ({alertasPregoeiro.length})</span>
                </button>
              )}
              {alertasHoje.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFiltro('hoje')}
                  className={`px-2.5 py-1 rounded font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                    filtro === 'hoje'
                      ? 'bg-amber-600 text-white'
                      : 'text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30'
                  }`}
                >
                  <span>Hoje ({alertasHoje.length})</span>
                </button>
              )}
            </div>
          )}

          {/* Lista de Alertas */}
          <div className="max-h-[360px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {alertasFiltrados.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <div className="w-12 h-12 mx-auto rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-200 dark:border-emerald-900">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h4 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-white">
                  Tudo em dia!
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
                  Não há avisos pendentes no momento. O sistema continuará monitorando em tempo real.
                </p>
              </div>
            ) : (
              alertasFiltrados.map(alerta => {
                const ehPregoeiro = alerta.tipo === 'pregoeiro_retorno';
                const estiloResp = alerta.responsavel
                  ? obterEstiloCorResponsavel(alerta.responsavel, coresResponsaveis)
                  : null;
                return (
                  <div
                    key={alerta.id}
                    onClick={() => {
                      setAberto(false);
                      if (onNavegarParaAlerta && alerta.licitacaoId) {
                        onNavegarParaAlerta(alerta);
                      } else {
                        setAlertaSelecionado(alerta);
                      }
                    }}
                    className={`p-3 sm:p-3.5 hover:bg-slate-50 dark:hover:bg-slate-900/60 transition-colors cursor-pointer group flex items-start gap-3 ${
                      ehPregoeiro
                        ? 'bg-amber-50/40 dark:bg-amber-950/20'
                        : alerta.urgencia === 'critica'
                        ? 'bg-rose-50/30 dark:bg-rose-950/10'
                        : alerta.urgencia === 'alta'
                        ? 'bg-amber-50/30 dark:bg-amber-950/10'
                        : ''
                    }`}
                  >
                    <div
                      className={`p-2 rounded-md shrink-0 border mt-0.5 ${
                        ehPregoeiro
                          ? 'bg-amber-100 text-amber-700 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
                          : alerta.urgencia === 'critica'
                          ? 'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900'
                          : alerta.urgencia === 'alta'
                          ? 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900'
                          : 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900'
                      }`}
                    >
                      {getIconeAlerta(alerta.tipo)}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                          {alerta.titulo}
                        </h4>
                        {ehPregoeiro && (
                          <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 shrink-0 font-mono bg-amber-100 dark:bg-amber-950/60 px-1.5 py-0.5 rounded flex items-center gap-1">
                            <Clock className="w-2.5 h-2.5" />
                            <span>{alerta.horario ? alerta.horario : 'Retorno'}</span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center flex-wrap gap-1.5 mt-1">
                        {alerta.responsavel && estiloResp && (
                          <span
                            style={estiloResp.badgeStyle}
                            className="gws-resp-badge inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-bold whitespace-nowrap"
                          >
                            <User className="w-2.5 h-2.5 shrink-0" />
                            <span>{alerta.responsavel}</span>
                          </span>
                        )}
                        {alerta.processoPregao && (
                          <span className="text-[10px] font-mono font-semibold text-slate-600 dark:text-slate-300 truncate">
                            {alerta.processoPregao}
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed line-clamp-2">
                        {alerta.observacao || alerta.mensagem}
                      </p>

                      <div className="mt-2 flex items-center justify-between text-[10px] gap-2">
                        <span className="inline-flex items-center gap-1 font-medium text-slate-500 dark:text-slate-400 font-mono">
                          <Calendar className="w-3 h-3 shrink-0" />
                          <span>{formatarDataExibicao(alerta)}</span>
                        </span>

                        <div className="flex items-center gap-2">
                          {ehPregoeiro && alerta.licitacaoId && onConcluirAvisoPregoeiro && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onConcluirAvisoPregoeiro(alerta.licitacaoId!);
                              }}
                              className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1 cursor-pointer transition-colors"
                              title="Marcar aviso do pregoeiro como atendido"
                            >
                              <Check className="w-3 h-3" />
                              <span>Atendido</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setAberto(false);
                              setAlertaSelecionado(alerta);
                            }}
                            className="text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 font-semibold cursor-pointer transition-colors"
                            title="Ver detalhes da notificação"
                          >
                            Detalhes
                          </button>
                          <span className="text-blue-600 dark:text-blue-400 font-bold inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                            Ir para licitação <ArrowRight className="w-3 h-3" />
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Card de Detalhes da Notificação (renderizado via Portal no body para cobrir toda a tela) */}
      {alertaSelecionado &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setAlertaSelecionado(null)}
          >
            <div
              className="w-full max-w-md bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              {/* Cabeçalho do Card */}
              <div className="px-5 py-4 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`p-2 rounded-lg shrink-0 border ${
                      alertaSelecionado.tipo === 'pregoeiro_retorno'
                        ? 'bg-amber-100 text-amber-700 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
                        : 'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900'
                    }`}
                  >
                    {getIconeAlerta(alertaSelecionado.tipo)}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                      Detalhes da Notificação
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {alertaSelecionado.tipo === 'pregoeiro_retorno'
                        ? 'Acompanhamento de Retorno do Pregoeiro'
                        : alertaSelecionado.titulo}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAlertaSelecionado(null)}
                  className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                  aria-label="Fechar card"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Corpo do Card */}
              <div className="p-5 space-y-4 text-xs">
                {/* Pregão / Órgão */}
                <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-start gap-2.5">
                    <Building2 className="w-4 h-4 text-[#0F2C59] dark:text-blue-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <span className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                        Órgão / Prefeitura
                      </span>
                      <span className="font-bold text-slate-900 dark:text-white break-words">
                        {alertaSelecionado.prefeitura}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                    <FileText className="w-4 h-4 text-[#0F2C59] dark:text-blue-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <span className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                        Pregão / Processo
                      </span>
                      <span className="font-mono font-bold text-slate-900 dark:text-white break-words">
                        {alertaSelecionado.processoPregao || 'Não informado'}
                      </span>
                      {alertaSelecionado.modalidade && (
                        <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {alertaSelecionado.modalidade}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Quem Fez + Data e Horário */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                    <span className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                      <User className="w-3.5 h-3.5" />
                      <span>Quem fez</span>
                    </span>
                    {alertaSelecionado.responsavel && estiloRespSelecionado ? (
                      <span
                        style={estiloRespSelecionado.badgeStyle}
                        className="gws-resp-badge inline-flex items-center px-2 py-0.5 rounded border text-xs font-bold"
                      >
                        {alertaSelecionado.responsavel}
                      </span>
                    ) : (
                      <span className="text-slate-500 dark:text-slate-400 font-medium">
                        Não informado
                      </span>
                    )}
                  </div>

                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                    <span className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Data agendada</span>
                    </span>
                    <div className="font-mono font-bold text-slate-900 dark:text-white flex items-center flex-wrap gap-1.5">
                      <span>{formatarDataExibicao(alertaSelecionado)}</span>
                      {alertaSelecionado.horario && (
                        <span className="text-amber-700 dark:text-amber-300 inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>às {alertaSelecionado.horario}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Observação / Mensagem */}
                <div className="p-3.5 rounded-lg bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/70">
                  <span className="flex items-center gap-1.5 text-[10px] font-bold text-amber-800 dark:text-amber-300 mb-1.5">
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Observação</span>
                  </span>
                  <p className="text-xs text-slate-800 dark:text-slate-100 leading-relaxed whitespace-pre-wrap break-words">
                    {alertaSelecionado.observacao || alertaSelecionado.mensagem}
                  </p>
                </div>
              </div>

              {/* Rodapé com Ações */}
              <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
                {alertaSelecionado.tipo === 'pregoeiro_retorno' &&
                alertaSelecionado.licitacaoId &&
                onConcluirAvisoPregoeiro ? (
                  <button
                    type="button"
                    onClick={() => {
                      onConcluirAvisoPregoeiro(alertaSelecionado.licitacaoId!);
                      setAlertaSelecionado(null);
                    }}
                    className="px-3 py-2 text-xs font-semibold rounded-md bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Marcar como atendido</span>
                  </button>
                ) : (
                  <div />
                )}

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => setAlertaSelecionado(null)}
                    className="px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Fechar
                  </button>
                  {onNavegarParaAlerta && (
                    <button
                      type="button"
                      onClick={() => {
                        const alvo = alertaSelecionado;
                        setAlertaSelecionado(null);
                        onNavegarParaAlerta(alvo);
                      }}
                      className="px-3.5 py-2 text-xs font-bold text-white bg-[#0F2C59] hover:bg-[#163C78] dark:bg-blue-600 dark:hover:bg-blue-500 rounded-md flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>Abrir licitação</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
