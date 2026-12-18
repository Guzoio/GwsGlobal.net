import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  Trash2,
  FileEdit,
  Building2,
  User,
  ChevronDown,
  AlertTriangle,
  X,
  PlusCircle,
  Users,
  Settings,
  Settings2,
  UserPlus,
  ArrowRightLeft,
  Image as ImageIcon,
  Target,
  Layers,
  Calendar,
  Clock,
  Bell,
  Shield,
  Eye,
  Check,
  FileText,
  FileCheck,
  ScrollText,
  Calculator,
  DollarSign,
  MoreVertical,
  ShoppingBag,
  RotateCcw,
} from 'lucide-react';
import { Licitacao, ItemLicitacao, PapelTimbradoConfig, PlataformaLicitacao, CapagEnte, CapagLoteMatch } from '../types';
import { formatarMoeda, compararLicitacoesPorDataCadastroDesc } from '../utils/numberToWordsPtBr';
import { obterPapelTimbradoConfig } from '../utils/storage';
import { obterEstiloCorResponsavel } from '../utils/responsaveisCores';
import { interpretarNotaCapag, obterSemaforoCapag } from '../utils/capagHelper';
import { ModalDeclaracaoUnificada } from './ModalDeclaracaoUnificada';
import { LiquidButtonFill, MagneticButton } from './LiquidButtons';

const HISTORICO_FILTROS_SESSION_KEY = 'gws_historico_filtros_sessao_v2';

interface FiltrosHistoricoSessao {
  busca?: string;
  filtroResponsavel?: string;
  filtroData?: string;
  filtroAcompanhamento?: 'todos' | 'acompanhar' | 'homologadas';
  filtroPlataforma?: 'todas' | 'BLL' | 'BNC';
  filtroCompraDireta?: 'todos' | 'licitacoes' | 'compra_direta';
}

function lerFiltrosSessaoLocal(): FiltrosHistoricoSessao {
  try {
    const raw = sessionStorage.getItem(HISTORICO_FILTROS_SESSION_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as FiltrosHistoricoSessao;
  } catch {
    return {};
  }
}

// Funções utilitárias para conversão e comparação de datas
function normalizarData(dataStr: string): string {
  if (!dataStr) return '';
  if (/^\d{4}-\d{2}-\d{2}/.test(dataStr)) {
    const [ano, mes, dia] = dataStr.slice(0, 10).split('-');
    return `${dia}/${mes}/${ano}`;
  }
  return dataStr.slice(0, 10);
}

function dataParaInput(dataBr: string): string {
  if (!dataBr) return '';
  if (/^\d{2}\/\d{2}\/\d{4}/.test(dataBr)) {
    const [dia, mes, ano] = dataBr.split('/');
    return `${ano}-${mes}-${dia}`;
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(dataBr)) {
    return dataBr.slice(0, 10);
  }
  return '';
}

interface HistoricoTabProps {
  licitacoes: Licitacao[];
  itens: ItemLicitacao[];
  responsaveis: string[];
  coresResponsaveis?: Record<string, string>;
  timbradoConfig?: PapelTimbradoConfig;
  onAdicionarResponsavel: (nome: string) => boolean;
  onExcluirResponsavel: (nome: string, transferirPara?: string) => void;
  onAtualizarResponsavel: (id: number, novoResponsavel: string) => void;
  onAbrirGerenciarResponsaveis?: () => void;
  onExcluirLicitacao: (id: number) => void;
  onSelecionarLicitacao: (id: number) => void;
  onNovaLicitacao: () => void;
  onNavegarPara?: (aba: string) => void;
  onAbrirSeguranca?: () => void;
  onToggleAcompanhamento?: (id: number) => void;
  onToggleHomologada?: (id: number) => void;
  onSalvarAvisoPregoeiro?: (licId: number, data: string, hora: string, msg: string) => void;
  onConcluirAvisoPregoeiro?: (licId: number) => void;
  onRemoverAvisoPregoeiro?: (licId: number) => void;
  onAbrirCalculadora?: () => void;
  onAbrirDeclaracao?: (lic?: Licitacao) => void;
  onAtualizarDataCadastro?: (licId: number, novaData: string) => void;
  onAbrirConsoleCmd?: () => void;
  onAtualizarPlataforma?: (id: number, novaPlataforma: 'BLL' | 'BNC') => void;
  capagPorOrgao?: Record<string, CapagLoteMatch>;
  onInspecionarCapag?: (ente: CapagEnte, orgaoOriginal?: string, alternativas?: CapagEnte[]) => void;
  focoLicitacao?: { id: number; ts: number } | null;
}

export const HistoricoTab: React.FC<HistoricoTabProps> = ({
  licitacoes,
  itens,
  responsaveis,
  coresResponsaveis = {},
  timbradoConfig,
  onAdicionarResponsavel,
  onExcluirResponsavel,
  onAtualizarResponsavel,
  onAbrirGerenciarResponsaveis,
  onExcluirLicitacao,
  onSelecionarLicitacao,
  onNovaLicitacao,
  onNavegarPara,
  onAbrirSeguranca,
  onToggleAcompanhamento,
  onToggleHomologada,
  onSalvarAvisoPregoeiro,
  onConcluirAvisoPregoeiro,
  onRemoverAvisoPregoeiro,
  onAbrirCalculadora,
  onAbrirDeclaracao,
  onAtualizarDataCadastro,
  onAbrirConsoleCmd,
  onAtualizarPlataforma,
  capagPorOrgao = {},
  onInspecionarCapag,
  focoLicitacao = null,
}) => {
  const [linhaDestacada, setLinhaDestacada] = useState<{ id: number; ts: number } | null>(null);
  const filtrosIniciais = useMemo(() => lerFiltrosSessaoLocal(), []);
  const [busca, setBusca] = useState<string>(() => filtrosIniciais.busca || '');
  const [filtroResponsavel, setFiltroResponsavel] = useState<string>(
    () => filtrosIniciais.filtroResponsavel || 'Todos'
  );
  const [filtroData, setFiltroData] = useState<string>(() => filtrosIniciais.filtroData || ''); // formato YYYY-MM-DD
  const [filtroAcompanhamento, setFiltroAcompanhamento] = useState<'todos' | 'acompanhar' | 'homologadas'>(
    () => filtrosIniciais.filtroAcompanhamento || 'todos'
  );
  const [filtroPlataforma, setFiltroPlataforma] = useState<'todas' | 'BLL' | 'BNC'>(
    () => filtrosIniciais.filtroPlataforma || 'todas'
  );
  const [filtroCompraDireta, setFiltroCompraDireta] = useState<'todos' | 'licitacoes' | 'compra_direta'>(
    () => filtrosIniciais.filtroCompraDireta || 'licitacoes'
  );
  const [licitacaoParaExcluir, setLicitacaoParaExcluir] = useState<Licitacao | null>(null);

  // Salva filtros exclusivamente na sessão local deste navegador (não afeta outros usuários/computadores)
  useEffect(() => {
    try {
      sessionStorage.setItem(
        HISTORICO_FILTROS_SESSION_KEY,
        JSON.stringify({
          busca,
          filtroResponsavel,
          filtroData,
          filtroAcompanhamento,
          filtroPlataforma,
          filtroCompraDireta,
        })
      );
    } catch {}
  }, [busca, filtroResponsavel, filtroData, filtroAcompanhamento, filtroPlataforma, filtroCompraDireta]);

  // Modal de Confirmação para Mudança de Plataforma (BLL <-> BNC)
  const [confirmarMudancaPlataforma, setConfirmarMudancaPlataforma] = useState<{
    licitacao: Licitacao;
    novaPlataforma: PlataformaLicitacao;
  } | null>(null);

  // Modal de Edição Rápida da Data de Cadastro (Discreta e Sem Poluição)
  const [modalEditarDataLic, setModalEditarDataLic] = useState<Licitacao | null>(null);
  const [novaDataCadastroForm, setNovaDataCadastroForm] = useState<string>('');

  // Modal de Aviso de Retorno do Pregoeiro
  const [modalAvisoLic, setModalAvisoLic] = useState<Licitacao | null>(null);
  const [formAvisoData, setFormAvisoData] = useState<string>('');
  const [formAvisoHora, setFormAvisoHora] = useState<string>('');
  const [formAvisoMsg, setFormAvisoMsg] = useState<string>('');

  const handleAbrirModalAviso = (lic: Licitacao) => {
    setModalAvisoLic(lic);
    let dataPadrao = lic.avisoData || '';
    if (!dataPadrao) {
      dataPadrao = new Date().toISOString().split('T')[0];
    }
    setFormAvisoData(dataPadrao);
    setFormAvisoHora(lic.avisoHora || '14:00');
    setFormAvisoMsg(lic.avisoMensagem || '');
  };

  const handleSalvarAviso = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalAvisoLic) return;
    onSalvarAvisoPregoeiro?.(modalAvisoLic.id, formAvisoData, formAvisoHora, formAvisoMsg);
    setModalAvisoLic(null);
  };

  // Modal de Declaração Unificada (Lei 14.133/2021)
  const [modalDeclaracaoAberto, setModalDeclaracaoAberto] = useState(false);
  const [licParaDeclaracao, setLicParaDeclaracao] = useState<Licitacao | null>(null);

  // Lista unificada de responsáveis conhecidos (da config + das licitações existentes)
  const listaCompletaResponsaveis = useMemo(() => {
    const nomes = new Set(responsaveis.map(r => r.trim()).filter(Boolean));
    licitacoes.forEach(l => {
      if (l.responsavel && l.responsavel.trim()) {
        const rNome = l.responsavel.trim();
        const jaExiste = Array.from(nomes).some(n => n.toLowerCase() === rNome.toLowerCase());
        if (!jaExiste) {
          nomes.add(rNome);
        }
      }
    });
    return Array.from(nomes);
  }, [responsaveis, licitacoes]);

  // Filtragem de licitações: busca por texto + responsável + data de cadastro
  const licitacoesFiltradas = useMemo(() => {
    return licitacoes.filter(lic => {
      const matchTexto =
        lic.orgao.toLowerCase().includes(busca.toLowerCase()) ||
        lic.processo_pregao.toLowerCase().includes(busca.toLowerCase()) ||
        lic.modalidade.toLowerCase().includes(busca.toLowerCase());

      const respLic = (lic.responsavel || 'Gustavo').trim();
      const matchResponsavel =
        filtroResponsavel === 'Todos' ||
        respLic.toLowerCase() === filtroResponsavel.trim().toLowerCase();

      let matchData = true;
      if (filtroData) {
        const inputDaLic = dataParaInput(lic.data_cadastro);
        const brDaLic = normalizarData(lic.data_cadastro);
        const brDoFiltro = normalizarData(filtroData);
        matchData = inputDaLic === filtroData || brDaLic === brDoFiltro;
      }

      let matchAcompanhamento = true;
      if (filtroAcompanhamento === 'acompanhar') {
        matchAcompanhamento = !!lic.acompanhamento;
      } else if (filtroAcompanhamento === 'homologadas') {
        matchAcompanhamento = !!lic.homologada;
      }

      let matchPlataforma = true;
      if (filtroPlataforma !== 'todas') {
        const plat = (lic.plataforma || 'BLL').toUpperCase();
        matchPlataforma = plat === filtroPlataforma;
      }

      const ehCompraDireta = (lic.modalidade || '').trim().toLowerCase() === 'compra direta';
      let matchCompraDireta = true;
      if (filtroCompraDireta === 'compra_direta') {
        matchCompraDireta = ehCompraDireta;
      } else if (filtroCompraDireta === 'licitacoes') {
        matchCompraDireta = !ehCompraDireta;
      }

      return (
        matchTexto &&
        matchResponsavel &&
        matchData &&
        matchAcompanhamento &&
        matchPlataforma &&
        matchCompraDireta
      );
    }).sort(compararLicitacoesPorDataCadastroDesc);
  }, [
    licitacoes,
    busca,
    filtroResponsavel,
    filtroData,
    filtroAcompanhamento,
    filtroPlataforma,
    filtroCompraDireta,
  ]);

  // Contagem de licitações por acompanhamento e concluídas (sem Compra Direta)
  const contagemAcompanhar = useMemo(() => {
    return licitacoes.filter(
      l => !!l.acompanhamento && (l.modalidade || '').trim().toLowerCase() !== 'compra direta'
    ).length;
  }, [licitacoes]);

  const contagemHomologadas = useMemo(() => {
    return licitacoes.filter(
      l => !!l.homologada && (l.modalidade || '').trim().toLowerCase() !== 'compra direta'
    ).length;
  }, [licitacoes]);

  const contagemBLL = useMemo(() => {
    return licitacoes.filter(l => (l.plataforma || 'BLL').toUpperCase() === 'BLL').length;
  }, [licitacoes]);

  const contagemBNC = useMemo(() => {
    return licitacoes.filter(l => (l.plataforma || 'BLL').toUpperCase() === 'BNC').length;
  }, [licitacoes]);

  const contagemCompraDireta = useMemo(() => {
    return licitacoes.filter(l => (l.modalidade || '').trim().toLowerCase() === 'compra direta').length;
  }, [licitacoes]);

  const contagemLicitacoesNormais = useMemo(() => {
    return Math.max(0, licitacoes.length - contagemCompraDireta);
  }, [licitacoes.length, contagemCompraDireta]);

  const temFiltroAtivo = Boolean(
    busca ||
      filtroResponsavel !== 'Todos' ||
      filtroData ||
      filtroAcompanhamento !== 'todos' ||
      filtroPlataforma !== 'todas' ||
      filtroCompraDireta !== 'licitacoes'
  );

  const limparTodosFiltros = () => {
    setBusca('');
    setFiltroResponsavel('Todos');
    setFiltroData('');
    setFiltroAcompanhamento('todos');
    setFiltroPlataforma('todas');
    setFiltroCompraDireta('licitacoes');
  };

  // Rola suavemente até a licitação clicada no Quadro de Avisos/Sininho e pisca a marcação (1x por clique)
  const ultimoFocoTratadoRef = React.useRef<number | null>(null);
  useEffect(() => {
    if (!focoLicitacao) return;
    if (ultimoFocoTratadoRef.current === focoLicitacao.ts) return;

    const alvoId = Number(focoLicitacao.id);
    const licAlvo = licitacoes.find(l => Number(l.id) === alvoId);
    if (!licAlvo) return;

    const estaVisivel = licitacoesFiltradas.some(l => Number(l.id) === alvoId);
    if (!estaVisivel) {
      const alvoEhCompraDireta = (licAlvo.modalidade || '').trim().toLowerCase() === 'compra direta';
      setBusca('');
      setFiltroResponsavel('Todos');
      setFiltroData('');
      setFiltroAcompanhamento('todos');
      setFiltroPlataforma('todas');
      setFiltroCompraDireta(alvoEhCompraDireta ? 'compra_direta' : 'licitacoes');
      return;
    }

    ultimoFocoTratadoRef.current = focoLicitacao.ts;
    setLinhaDestacada({ id: alvoId, ts: focoLicitacao.ts });

    const rolarParaLinha = () => {
      const row = document.querySelector<HTMLTableRowElement>(
        `tr[data-licitacao-row-id="${alvoId}"]`
      );
      if (row) {
        row.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    };

    const scrollTimer = window.setTimeout(rolarParaLinha, 180);
    const scrollFallbackTimer = window.setTimeout(rolarParaLinha, 480);

    const clearTimer = window.setTimeout(() => {
      setLinhaDestacada(prev =>
        prev && prev.ts === focoLicitacao.ts ? null : prev
      );
    }, 5500);

    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(scrollFallbackTimer);
      window.clearTimeout(clearTimer);
    };
  }, [focoLicitacao, licitacoes, licitacoesFiltradas, temFiltroAtivo]);

  // Contagem de licitações por responsável
  const contagemPorResponsavel = useMemo(() => {
    const mapa: Record<string, number> = {};
    listaCompletaResponsaveis.forEach(r => {
      mapa[r] = 0;
    });
    licitacoes.forEach(l => {
      const respLic = (l.responsavel || 'Gustavo').trim();
      const match = listaCompletaResponsaveis.find(r => r.toLowerCase() === respLic.toLowerCase()) || respLic;
      mapa[match] = (mapa[match] || 0) + 1;
    });
    return mapa;
  }, [licitacoes, listaCompletaResponsaveis]);

  const totalLicitacoesFiltradas = licitacoesFiltradas.length;

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3.5 transition-colors">
        {/* Linha 1: Busca + Data + Quem Fez + Nova Licitação */}
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          {/* Caixa de Busca por Órgão ou Processo */}
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Buscar por órgão, processo ou modalidade..."
              value={busca}
              onChange={e => setBusca(e.target.value)}
              className="w-full h-10 pl-10 pr-9 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500 focus:bg-white dark:focus:bg-slate-950 transition-colors"
            />
            {busca && (
              <button
                type="button"
                onClick={() => setBusca('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 rounded cursor-pointer"
                title="Limpar busca"
                aria-label="Limpar busca"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            {/* Filtro por Data de Cadastro */}
            <div className="flex items-center gap-1.5">
              <div className="relative w-full sm:w-44">
                <Calendar className="w-4 h-4 text-[#0F2C59] dark:text-blue-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="date"
                  value={filtroData}
                  onChange={e => setFiltroData(e.target.value)}
                  className="w-full h-10 pl-9 pr-2.5 text-xs font-semibold tabular-nums bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500 focus:bg-white dark:focus:bg-slate-950 cursor-pointer transition-colors"
                  title="Filtrar por data de cadastro da licitação"
                />
              </div>
              {filtroData && (
                <button
                  type="button"
                  onClick={() => setFiltroData('')}
                  className="h-10 w-10 flex items-center justify-center text-slate-500 hover:text-rose-600 bg-slate-50 dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer shrink-0"
                  title="Limpar filtro de data"
                  aria-label="Limpar filtro de data"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Seletor de Quem Fez */}
            {(() => {
              const filtroEhPessoa =
                filtroResponsavel !== 'Todos' && filtroResponsavel !== '__GERENCIAR__';
              const estiloFiltroResp = filtroEhPessoa
                ? obterEstiloCorResponsavel(filtroResponsavel, coresResponsaveis)
                : null;

              return (
                <div className="relative w-full sm:w-52">
                  <User
                    className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${
                      estiloFiltroResp ? '' : 'text-[#0F2C59] dark:text-blue-400'
                    }`}
                    style={estiloFiltroResp ? { color: estiloFiltroResp.swatchHex } : undefined}
                  />
                  <select
                    value={filtroResponsavel}
                    onChange={e => {
                      const val = e.target.value;
                      if (val === '__GERENCIAR__') {
                        onAbrirGerenciarResponsaveis?.();
                      } else {
                        setFiltroResponsavel(val);
                      }
                    }}
                    style={estiloFiltroResp ? estiloFiltroResp.badgeStyle : undefined}
                    className={`w-full h-10 pl-9 pr-8 text-xs font-semibold border rounded-lg focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500 cursor-pointer appearance-none transition-colors ${
                      estiloFiltroResp
                        ? 'manter-input gws-resp-badge'
                        : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
                    }`}
                    title="Filtrar por quem fez a licitação"
                  >
                    <option value="Todos">Quem fez: Todos</option>
                    {listaCompletaResponsaveis.map(resp => (
                      <option
                        key={resp}
                        value={resp}
                        style={obterEstiloCorResponsavel(resp, coresResponsaveis).badgeStyle}
                        className="gws-resp-option"
                      >
                        {resp} ({contagemPorResponsavel[resp] || 0})
                      </option>
                    ))}
                    <option value="__GERENCIAR__">Gerenciar cores e nomes...</option>
                  </select>
                  <ChevronDown
                    className={`w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none ${
                      estiloFiltroResp ? 'opacity-80' : 'text-slate-400'
                    }`}
                  />
                </div>
              );
            })()}

            {/* Botão Nova Licitação com efeito imã */}
            <MagneticButton
              type="button"
              onClick={onNovaLicitacao}
              liquidFillClass="bg-white/20"
              className="h-10 px-4 bg-[#0F2C59] hover:bg-[#163C78] dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <PlusCircle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Nova Licitação</span>
            </MagneticButton>
          </div>
        </div>

        {/* Linha 2: Grupos Separados de Filtros (Situação · Plataforma · Compra Direta) */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 flex-1 min-w-0">
            {/* Grupo 1: Situação (Todas / Acompanhar / Homologadas) */}
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                Situação
              </span>
              <div className="flex flex-1 sm:flex-initial items-center gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-lg border border-slate-200 dark:border-slate-800 text-xs">
                <button
                  type="button"
                  data-liquid-custom="true"
                  onClick={() => setFiltroAcompanhamento('todos')}
                  className={`relative overflow-hidden flex-1 sm:flex-initial justify-center px-2.5 py-1.5 rounded-md font-semibold transition-colors duration-300 cursor-pointer whitespace-nowrap tabular-nums active:scale-95 ${
                    filtroAcompanhamento === 'todos'
                      ? 'text-slate-900 dark:text-white shadow-xs border border-slate-300 dark:border-slate-700'
                      : 'border border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                  title="Mostrar todas as situações"
                >
                  <LiquidButtonFill
                    ativo={filtroAcompanhamento === 'todos'}
                    fillClass="bg-white dark:bg-slate-800"
                  />
                  <span className="relative z-10">Todas ({licitacoes.length})</span>
                </button>
                <button
                  type="button"
                  data-liquid-custom="true"
                  onClick={() => setFiltroAcompanhamento('acompanhar')}
                  className={`relative overflow-hidden flex-1 sm:flex-initial justify-center px-2.5 py-1.5 rounded-md font-semibold transition-colors duration-300 flex items-center gap-1.5 cursor-pointer whitespace-nowrap tabular-nums active:scale-95 ${
                    filtroAcompanhamento === 'acompanhar'
                      ? 'text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 shadow-xs'
                      : 'border border-transparent text-slate-600 dark:text-slate-400 hover:text-amber-800 dark:hover:text-amber-300'
                  }`}
                  title="Filtrar licitações marcadas para acompanhamento"
                >
                  <LiquidButtonFill
                    ativo={filtroAcompanhamento === 'acompanhar'}
                    fillClass="bg-amber-100 dark:bg-amber-600/35"
                  />
                  <Eye className="relative z-10 w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span className="relative z-10">Acompanhar ({contagemAcompanhar})</span>
                </button>
                <button
                  type="button"
                  data-liquid-custom="true"
                  onClick={() => setFiltroAcompanhamento('homologadas')}
                  className={`relative overflow-hidden flex-1 sm:flex-initial justify-center px-2.5 py-1.5 rounded-md font-semibold transition-colors duration-300 flex items-center gap-1.5 cursor-pointer whitespace-nowrap tabular-nums active:scale-95 ${
                    filtroAcompanhamento === 'homologadas'
                      ? 'text-emerald-900 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700 shadow-xs'
                      : 'border border-transparent text-slate-600 dark:text-slate-400 hover:text-emerald-800 dark:hover:text-emerald-300'
                  }`}
                  title="Filtrar licitações concluídas ou homologadas"
                >
                  <LiquidButtonFill
                    ativo={filtroAcompanhamento === 'homologadas'}
                    fillClass="bg-emerald-100 dark:bg-emerald-600/35"
                  />
                  <Check className="relative z-10 w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 stroke-[2.5] shrink-0" />
                  <span className="relative z-10">Homologadas ({contagemHomologadas})</span>
                </button>
              </div>
            </div>

            {/* Grupo 2: Plataforma (Todas / BLL / BNC) */}
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                Plataforma
              </span>
              <div className="flex flex-1 sm:flex-initial items-center gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-lg border border-slate-200 dark:border-slate-800 text-xs">
                <button
                  type="button"
                  data-liquid-custom="true"
                  onClick={() => setFiltroPlataforma('todas')}
                  className={`relative overflow-hidden flex-1 sm:flex-initial justify-center px-2.5 py-1.5 rounded-md font-semibold transition-colors duration-300 cursor-pointer whitespace-nowrap active:scale-95 ${
                    filtroPlataforma === 'todas'
                      ? 'text-slate-900 dark:text-white shadow-xs border border-slate-300 dark:border-slate-700'
                      : 'border border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                  title="Mostrar todas as plataformas"
                >
                  <LiquidButtonFill
                    ativo={filtroPlataforma === 'todas'}
                    fillClass="bg-white dark:bg-slate-800"
                  />
                  <span className="relative z-10">Todas</span>
                </button>
                <button
                  type="button"
                  data-liquid-custom="true"
                  onClick={() => setFiltroPlataforma('BLL')}
                  className={`relative overflow-hidden flex-1 sm:flex-initial justify-center px-2.5 py-1.5 rounded-md font-semibold transition-colors duration-300 cursor-pointer whitespace-nowrap tabular-nums active:scale-95 ${
                    filtroPlataforma === 'BLL'
                      ? 'text-emerald-900 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700 shadow-xs'
                      : 'border border-transparent text-slate-600 dark:text-slate-400 hover:text-emerald-800 dark:hover:text-emerald-300'
                  }`}
                  title="Filtrar licitações BLL"
                >
                  <LiquidButtonFill
                    ativo={filtroPlataforma === 'BLL'}
                    fillClass="bg-emerald-100 dark:bg-emerald-600/35"
                  />
                  <span className="relative z-10">BLL ({contagemBLL})</span>
                </button>
                <button
                  type="button"
                  data-liquid-custom="true"
                  onClick={() => setFiltroPlataforma('BNC')}
                  className={`relative overflow-hidden flex-1 sm:flex-initial justify-center px-2.5 py-1.5 rounded-md font-semibold transition-colors duration-300 cursor-pointer whitespace-nowrap tabular-nums active:scale-95 ${
                    filtroPlataforma === 'BNC'
                      ? 'text-blue-900 dark:text-blue-200 border border-blue-300 dark:border-blue-700 shadow-xs'
                      : 'border border-transparent text-slate-600 dark:text-slate-400 hover:text-blue-800 dark:hover:text-blue-300'
                  }`}
                  title="Filtrar licitações BNC"
                >
                  <LiquidButtonFill
                    ativo={filtroPlataforma === 'BNC'}
                    fillClass="bg-blue-100 dark:bg-blue-600/35"
                  />
                  <span className="relative z-10">BNC ({contagemBNC})</span>
                </button>
              </div>
            </div>

            {/* Grupo 3: Separação de Compra Direta */}
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                Modalidade
              </span>
              <div className="flex flex-1 sm:flex-initial items-center gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-lg border border-slate-200 dark:border-slate-800 text-xs">
                <button
                  type="button"
                  data-liquid-custom="true"
                  onClick={() => setFiltroCompraDireta('todos')}
                  className={`relative overflow-hidden flex-1 sm:flex-initial justify-center px-2.5 py-1.5 rounded-md font-semibold transition-colors duration-300 cursor-pointer whitespace-nowrap active:scale-95 ${
                    filtroCompraDireta === 'todos'
                      ? 'text-slate-900 dark:text-white shadow-xs border border-slate-300 dark:border-slate-700'
                      : 'border border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                  title="Mostrar licitações e compras diretas juntas"
                >
                  <LiquidButtonFill
                    ativo={filtroCompraDireta === 'todos'}
                    fillClass="bg-white dark:bg-slate-800"
                  />
                  <span className="relative z-10">Todos</span>
                </button>
                <button
                  type="button"
                  data-liquid-custom="true"
                  onClick={() => setFiltroCompraDireta('licitacoes')}
                  className={`relative overflow-hidden flex-1 sm:flex-initial justify-center px-2.5 py-1.5 rounded-md font-semibold transition-colors duration-300 cursor-pointer whitespace-nowrap tabular-nums active:scale-95 ${
                    filtroCompraDireta === 'licitacoes'
                      ? 'text-[#0F2C59] dark:text-blue-200 border border-slate-300 dark:border-blue-700 shadow-xs'
                      : 'border border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                  title="Mostrar apenas licitações (sem Compra Direta)"
                >
                  <LiquidButtonFill
                    ativo={filtroCompraDireta === 'licitacoes'}
                    fillClass="bg-white dark:bg-blue-600/35"
                  />
                  <span className="relative z-10">Licitações ({contagemLicitacoesNormais})</span>
                </button>
                <button
                  type="button"
                  data-liquid-custom="true"
                  onClick={() => setFiltroCompraDireta('compra_direta')}
                  className={`relative overflow-hidden flex-1 sm:flex-initial justify-center px-2.5 py-1.5 rounded-md font-semibold transition-colors duration-300 flex items-center gap-1.5 cursor-pointer whitespace-nowrap tabular-nums active:scale-95 ${
                    filtroCompraDireta === 'compra_direta'
                      ? 'text-sky-900 dark:text-sky-200 border border-sky-300 dark:border-sky-700 shadow-xs'
                      : 'border border-transparent text-slate-600 dark:text-slate-400 hover:text-sky-800 dark:hover:text-sky-300'
                  }`}
                  title="Mostrar somente Compra Direta"
                >
                  <LiquidButtonFill
                    ativo={filtroCompraDireta === 'compra_direta'}
                    fillClass="bg-sky-100 dark:bg-sky-600/35"
                  />
                  <ShoppingBag className="relative z-10 w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                  <span className="relative z-10">Compra Direta ({contagemCompraDireta})</span>
                </button>
              </div>
            </div>
          </div>

          {/* Resumo + Botão discreto para limpar filtros quando houver filtro ativo */}
          {temFiltroAtivo && (
            <div className="flex items-center gap-2.5 shrink-0 ml-auto">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                {totalLicitacoesFiltradas} de {licitacoes.length}
              </span>
              <button
                type="button"
                onClick={limparTodosFiltros}
                className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-slate-200 dark:border-slate-700 rounded-md transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap"
                title="Limpar todos os filtros ativos"
              >
                <RotateCcw className="w-3 h-3 shrink-0" />
                <span>Limpar filtros</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Tabela de Licitações */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        {licitacoesFiltradas.length === 0 ? (
          <div className="p-12 text-center">
            <Building2 className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
            <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Nenhuma licitação encontrada</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
              {temFiltroAtivo ? (
                <>
                  Nenhum registro corresponde aos filtros aplicados{' '}
                  {filtroData && (
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      (Data: {normalizarData(filtroData)})
                    </span>
                  )}
                  {filtroPlataforma !== 'todas' && (
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {' '}(Plataforma: {filtroPlataforma})
                    </span>
                  )}
                  {filtroCompraDireta === 'compra_direta' && (
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {' '}(Compra Direta)
                    </span>
                  )}
                  .
                </>
              ) : (
                'Cadastre sua primeira licitação para iniciar a montagem de propostas.'
              )}
            </p>
            <div className="mt-4 flex items-center justify-center gap-2 flex-wrap">
              {temFiltroAtivo && (
                <button
                  type="button"
                  onClick={limparTodosFiltros}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  Limpar Todos os Filtros
                </button>
              )}
              <MagneticButton
                type="button"
                onClick={onNovaLicitacao}
                liquidFillClass="bg-white/20"
                className="px-4 py-2 bg-[#0F2C59] hover:bg-[#163c78] dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              >
                <PlusCircle className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Cadastrar Nova Licitação</span>
              </MagneticButton>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-2 text-center text-[10px] font-medium text-slate-400 dark:text-slate-500 uppercase tracking-wider w-16">
                    Plat.
                  </th>
                  <th className="py-3 px-4">Órgão Público</th>
                  <th className="py-3 px-4">Processo / Pregão</th>
                  <th className="py-3 px-4">Modalidade</th>
                  <th className="py-3 px-4">
                    <div className="flex items-center gap-1">
                      <span>Data Cad.</span>
                      <span className="text-[10px] text-blue-600 dark:text-blue-400 font-bold" title="Ordenado: Mais recentes primeiro">↓</span>
                    </div>
                  </th>
                  <th className="py-3 px-4">Itens / Total</th>
                  <th className="py-3 px-4">Quem Fez</th>
                  <th className="py-3 px-4 text-center w-28">Acompanhamento</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {licitacoesFiltradas.map(lic => {
                  const itensDaLic = itens.filter(i => Number(i.licitacao_id) === Number(lic.id));
                  const totalLic = itensDaLic.reduce((acc, it) => acc + (it.valor_total || 0), 0);
                  const responsavelAtual = lic.responsavel || 'Gustavo';
                  const plat = (lic.plataforma || 'BLL').toUpperCase();

                  const estaDestacada =
                    linhaDestacada !== null && Number(linhaDestacada.id) === Number(lic.id);

                  return (
                    <tr
                      key={estaDestacada ? `${lic.id}-foco-${linhaDestacada.ts}` : lic.id}
                      data-licitacao-row-id={lic.id}
                      className={`hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors ${
                        estaDestacada ? 'gws-row-highlight-blink' : ''
                      }`}
                    >
                      <td className="py-3.5 px-4 font-mono text-slate-400 dark:text-slate-500 font-medium tabular-nums">
                        #{lic.id}
                      </td>
                      <td className="py-3.5 px-2 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            const novaPlat: PlataformaLicitacao = plat === 'BNC' ? 'BLL' : 'BNC';
                            setConfirmarMudancaPlataforma({
                              licitacao: lic,
                              novaPlataforma: novaPlat,
                            });
                          }}
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-semibold border cursor-pointer transition-colors ${
                            plat === 'BNC'
                              ? 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:hover:bg-blue-900/50 dark:text-blue-300 dark:border-blue-800/60'
                              : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/50 dark:text-emerald-300 dark:border-emerald-800/60'
                          }`}
                          title={`Plataforma ${plat} (Clique para alterar para ${plat === 'BNC' ? 'BLL' : 'BNC'})`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              plat === 'BNC'
                                ? 'bg-blue-500 dark:bg-blue-400'
                                : 'bg-emerald-500 dark:bg-emerald-400'
                            }`}
                          />
                          <span>{plat}</span>
                        </button>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white max-w-sm">
                        {(() => {
                          const matchData = capagPorOrgao[(lic.orgao || '').trim().toLowerCase()];
                          const ente = matchData?.match;
                          if (!ente) {
                            return <div className="truncate">{lic.orgao}</div>;
                          }
                          const infoCapag = interpretarNotaCapag(ente.capag);
                          const semaforo = obterSemaforoCapag(ente.capag);
                          const dotClass =
                            semaforo.cor === 'verde'
                              ? 'bg-emerald-500'
                              : semaforo.cor === 'amarelo'
                              ? 'bg-amber-400'
                              : semaforo.cor === 'vermelho'
                              ? 'bg-rose-500'
                              : 'bg-slate-400';
                          return (
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="truncate" title={lic.orgao}>
                                {lic.orgao}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  onInspecionarCapag?.(ente, lic.orgao, matchData?.alternativas || [])
                                }
                                className={`shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-black rounded border cursor-pointer hover:opacity-85 transition-opacity ${semaforo.bannerClasses}`}
                                title={`${infoCapag.vereditoPagamento} (${ente.nome}/${ente.uf}) — Clique para ver Raio-X completo`}
                              >
                                <span className={`w-2 h-2 rounded-full shrink-0 ${dotClass}`} />
                                <span>{ente.capag}</span>
                              </button>
                            </div>
                          );
                        })()}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300 font-medium">
                        {lic.processo_pregao}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400">
                        {lic.modalidade}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        <button
                          type="button"
                          onClick={() => {
                            setModalEditarDataLic(lic);
                            setNovaDataCadastroForm(dataParaInput(lic.data_cadastro) || new Date().toISOString().split('T')[0]);
                          }}
                          className="group/date inline-flex items-center gap-1.5 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer rounded px-1.5 py-0.5 -mx-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-left"
                          title="Clique para alterar a data de cadastro desta licitação"
                        >
                          <span>{lic.data_cadastro}</span>
                          <FileEdit className="w-3 h-3 opacity-0 group-hover/date:opacity-100 transition-opacity text-blue-500 shrink-0" />
                        </button>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-800 dark:text-slate-100 font-mono tabular-nums">
                          {formatarMoeda(totalLic)}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {itensDaLic.length} {itensDaLic.length === 1 ? 'item' : 'itens'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="relative inline-block">
                          <select
                            value={responsavelAtual}
                            onChange={e => onAtualizarResponsavel(lic.id, e.target.value)}
                            style={obterEstiloCorResponsavel(responsavelAtual, coresResponsaveis).badgeStyle}
                            className="manter-input gws-resp-badge text-xs font-semibold py-1 pl-2.5 pr-6 rounded-md border cursor-pointer focus:outline-hidden transition-colors"
                            title="Alterar responsável pela licitação"
                          >
                            {!responsaveis.some(
                              r => r.toLowerCase() === responsavelAtual.trim().toLowerCase()
                            ) && (
                              <option
                                key={responsavelAtual}
                                value={responsavelAtual}
                                style={obterEstiloCorResponsavel(responsavelAtual, coresResponsaveis).badgeStyle}
                                className="gws-resp-option"
                              >
                                👤 {responsavelAtual}
                              </option>
                            )}
                            {responsaveis.map(resp => (
                              <option
                                key={resp}
                                value={resp}
                                style={obterEstiloCorResponsavel(resp, coresResponsaveis).badgeStyle}
                                className="gws-resp-option"
                              >
                                👤 {resp}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>
                      {/* Coluna de Acompanhamento (👁 Acompanhar, ⏰ Alerta Pregoeiro e ✓ Concluída/Homologada) */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {(lic.modalidade || '').trim().toLowerCase() === 'compra direta' ? (
                          <span
                            className="text-xs text-slate-400 dark:text-slate-600 select-none"
                            title="Compra Direta não utiliza acompanhamento"
                          >
                            —
                          </span>
                        ) : (
                        <div className="flex flex-col items-center justify-center gap-1">
                          <div className="flex items-center justify-center gap-1.5">
                            {/* Botão Acompanhar (Olho - Preenchimento Líquido Âmbar) */}
                            <button
                              type="button"
                              data-liquid-custom="true"
                              onClick={() => onToggleAcompanhamento?.(lic.id)}
                              className={`relative overflow-hidden p-1.5 rounded-md border transition-all duration-300 cursor-pointer flex items-center justify-center active:scale-95 ${
                                lic.acompanhamento
                                  ? 'bg-slate-50 dark:bg-slate-900 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-200'
                                  : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-400 hover:text-amber-600 hover:border-amber-200'
                              }`}
                              title={
                                lic.acompanhamento
                                  ? 'Licitação em acompanhamento — Clique para desmarcar'
                                  : 'Marcar para acompanhamento'
                              }
                            >
                              <LiquidButtonFill
                                ativo={!!lic.acompanhamento}
                                fillClass="bg-amber-200/90 dark:bg-amber-600/45"
                              />
                              <Eye className="relative z-10 w-4 h-4" />
                            </button>

                            {/* Botão Agendar Alerta de Retorno do Pregoeiro (Preenchimento Líquido Âmbar) */}
                            <button
                              type="button"
                              data-liquid-custom="true"
                              onClick={() => handleAbrirModalAviso(lic)}
                              className={`relative overflow-hidden p-1.5 rounded-md border transition-all duration-300 cursor-pointer flex items-center justify-center active:scale-95 ${
                                lic.avisoData && !lic.avisoConcluido
                                  ? 'bg-slate-50 dark:bg-slate-900 border-amber-700 text-white'
                                  : lic.acompanhamento
                                  ? 'bg-slate-50 dark:bg-slate-900 border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-300'
                                  : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-400 hover:text-amber-600 hover:border-amber-200'
                              }`}
                              title={
                                lic.avisoData && !lic.avisoConcluido
                                  ? `Retorno agendado para ${lic.avisoData}${lic.avisoHora ? ` às ${lic.avisoHora}` : ''} — Clique para editar`
                                  : 'Agendar aviso de retorno do pregoeiro (data e horário no Sininho)'
                              }
                            >
                              <LiquidButtonFill
                                ativo={Boolean((lic.avisoData && !lic.avisoConcluido) || lic.acompanhamento)}
                                fillClass={
                                  lic.avisoData && !lic.avisoConcluido
                                    ? 'bg-amber-600'
                                    : 'bg-amber-100/90 dark:bg-amber-600/25'
                                }
                              />
                              <Clock className="relative z-10 w-4 h-4" />
                            </button>

                            {/* Botão Concluída / Homologada (Check - Preenchimento Líquido Esmeralda) */}
                            <button
                              type="button"
                              data-liquid-custom="true"
                              onClick={() => onToggleHomologada?.(lic.id)}
                              className={`relative overflow-hidden p-1.5 rounded-md border transition-all duration-300 cursor-pointer flex items-center justify-center active:scale-95 ${
                                lic.homologada
                                  ? 'bg-slate-50 dark:bg-slate-900 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-200'
                                  : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-400 hover:text-emerald-600 hover:border-emerald-200'
                              }`}
                              title={
                                lic.homologada
                                  ? 'Licitação concluída / homologada — Clique para desmarcar'
                                  : 'Marcar como concluída / homologada'
                              }
                            >
                              <LiquidButtonFill
                                ativo={!!lic.homologada}
                                fillClass="bg-emerald-200/90 dark:bg-emerald-600/45"
                              />
                              <Check className="relative z-10 w-4 h-4 stroke-[2.5]" />
                            </button>
                          </div>

                          {/* Badge Indicativo de Alerta Agendado */}
                          {lic.avisoData && !lic.avisoConcluido && (
                            <button
                              type="button"
                              onClick={() => handleAbrirModalAviso(lic)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-700 hover:bg-amber-200 transition-colors cursor-pointer font-mono"
                              title={lic.avisoMensagem || 'Clique para ver ou alterar o aviso do pregoeiro'}
                            >
                              <Clock className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                              <span>
                                {lic.avisoData.includes('-')
                                  ? lic.avisoData.split('-').reverse().slice(0, 2).join('/')
                                  : lic.avisoData.slice(0, 5)}
                                {lic.avisoHora ? ` ${lic.avisoHora}` : ''}
                              </span>
                            </button>
                          )}
                        </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSelecionarLicitacao(lic.id)}
                            className="px-2 py-1 text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-xs rounded-md transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                            title="Editar Licitação / Montar Proposta"
                          >
                            <FileEdit className="w-3.5 h-3.5 shrink-0" />
                            <span className="underline underline-offset-2">Editar</span>
                          </button>
                          <button
                            onClick={() => setLicitacaoParaExcluir(lic)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-md transition-colors cursor-pointer"
                            title="Excluir Licitação"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* MODAL DE CONFIRMAÇÃO DE EXCLUSÃO DE LICITAÇÃO */}
      {/* ========================================================================= */}
      {licitacaoParaExcluir && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
          onClick={() => setLicitacaoParaExcluir(null)}
        >
          <div
            className="bg-white dark:bg-[#0F172A] rounded-lg max-w-md w-full p-6 border border-slate-200 dark:border-slate-800 relative"
            onClick={e => e.stopPropagation()}
          >
            <button
              onClick={() => setLicitacaoParaExcluir(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-md cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-md bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Excluir Licitação?</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  Tem certeza que deseja excluir permanentemente o processo{' '}
                  <strong className="text-slate-900 dark:text-white font-semibold">{licitacaoParaExcluir.processo_pregao}</strong> ({licitacaoParaExcluir.orgao})?
                </p>
                <div className="mt-2 p-2.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-md text-[11px] text-rose-800 dark:text-rose-200">
                  ⚠️ <strong>Atenção:</strong> Todos os itens, descrições técnicas e cotações vinculadas a esta licitação serão removidos.
                </div>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setLicitacaoParaExcluir(null)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  const idParaDeletar = licitacaoParaExcluir.id;
                  setLicitacaoParaExcluir(null);
                  onExcluirLicitacao(idParaDeletar);
                }}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-md transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Sim, Excluir Definitivamente
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL DE CONFIRMAÇÃO DE MUDANÇA DE PLATAFORMA (BLL <-> BNC) */}
      {/* ========================================================================= */}
      {confirmarMudancaPlataforma && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
          onClick={() => setConfirmarMudancaPlataforma(null)}
        >
          <div
            className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg max-w-md w-full p-6 space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 shrink-0">
                <ArrowRightLeft className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Alterar Plataforma da Licitação?
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  Deseja mudar a plataforma do processo{' '}
                  <strong className="text-slate-900 dark:text-white font-semibold">
                    {confirmarMudancaPlataforma.licitacao.processo_pregao}
                  </strong>{' '}
                  ({confirmarMudancaPlataforma.licitacao.orgao})?
                </p>

                {/* Comparativo Visual De -> Para */}
                <div className="mt-3 p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md flex items-center justify-center gap-3 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Atual:</span>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded font-black text-[10px] ${
                        (confirmarMudancaPlataforma.licitacao.plataforma || 'BLL').toUpperCase() === 'BNC'
                          ? 'bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-300'
                          : 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-300'
                      }`}
                    >
                      {confirmarMudancaPlataforma.licitacao.plataforma || 'BLL'}
                    </span>
                  </div>

                  <span className="text-slate-400 font-bold">➔</span>

                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Novo:</span>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded font-black text-[10px] text-white ${
                        confirmarMudancaPlataforma.novaPlataforma === 'BNC'
                          ? 'bg-blue-600'
                          : 'bg-emerald-600'
                      }`}
                    >
                      {confirmarMudancaPlataforma.novaPlataforma}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setConfirmarMudancaPlataforma(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  const licId = confirmarMudancaPlataforma.licitacao.id;
                  const novaPlat = confirmarMudancaPlataforma.novaPlataforma;
                  setConfirmarMudancaPlataforma(null);
                  onAtualizarPlataforma?.(licId, novaPlat);
                }}
                className={`px-4 py-2 text-xs font-bold text-white rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
                  confirmarMudancaPlataforma.novaPlataforma === 'BNC'
                    ? 'bg-blue-600 hover:bg-blue-500'
                    : 'bg-emerald-600 hover:bg-emerald-500'
                }`}
              >
                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                Confirmar Mudança
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL DE DECLARAÇÃO UNIFICADA (LEI 14.133/2021) */}
      {/* ========================================================================= */}
      <ModalDeclaracaoUnificada
        aberto={modalDeclaracaoAberto}
        onFechar={() => {
          setModalDeclaracaoAberto(false);
          setLicParaDeclaracao(null);
        }}
        licitacoes={licitacoes}
        licitacaoInicial={licParaDeclaracao}
        timbrado={timbradoConfig || obterPapelTimbradoConfig()}
      />

      {/* ========================================================================= */}
      {/* MODAL AGENDAR RETORNO DO PREGOEIRO (AVISO SONORO & SININHO) */}
      {/* ========================================================================= */}
      {modalAvisoLic && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
          onClick={() => setModalAvisoLic(null)}
        >
          <div
            className="bg-white dark:bg-[#0F172A] rounded-lg max-w-md w-full p-5 sm:p-6 border border-slate-200 dark:border-slate-800 relative"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Aviso de Retorno do Pregoeiro
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[260px]">
                    {modalAvisoLic.orgao}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalAvisoLic(null)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSalvarAviso} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    📅 Data do Retorno <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={formAvisoData}
                    onChange={e => setFormAvisoData(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-semibold focus:outline-hidden focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    ⏰ Horário do Retorno <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="time"
                    required
                    value={formAvisoHora}
                    onChange={e => setFormAvisoHora(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-semibold focus:outline-hidden focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Mensagem / Observação do Pregoeiro
                </label>
                <textarea
                  rows={2}
                  value={formAvisoMsg}
                  onChange={e => setFormAvisoMsg(e.target.value)}
                  placeholder="Ex: Pregoeiro informou no chat que a sessão reabre às 14h para disputa de lances..."
                  className="w-full px-3 py-2 text-xs rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-hidden focus:border-amber-500"
                />
              </div>

              <div className="p-3 rounded-md bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/40 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                <Bell className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span className="leading-relaxed">
                  Este aviso emitirá um <strong>alerta sonoro</strong> e ficará disponível no <strong>Sininho no canto superior direito</strong> para que você não perca a reabertura!
                </span>
              </div>

              <div className="flex items-center justify-between pt-2">
                <div>
                  {modalAvisoLic.avisoData && (
                    <button
                      type="button"
                      onClick={() => {
                        onRemoverAvisoPregoeiro?.(modalAvisoLic.id);
                        setModalAvisoLic(null);
                      }}
                      className="text-xs text-rose-600 hover:text-rose-700 dark:text-rose-400 font-semibold cursor-pointer underline"
                    >
                      Remover Alerta
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalAvisoLic(null)}
                    className="px-3 py-2 rounded-md border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer font-semibold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-md bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Salvar Alerta</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Edição Rápida da Data de Cadastro (Sem Poluição Visual) */}
      {modalEditarDataLic && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
          <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-md bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Alterar Data de Cadastro
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Licitação #{modalEditarDataLic.id} • {modalEditarDataLic.orgao}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalEditarDataLic(null)}
                className="p-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nova Data de Cadastro:
                </label>
                <input
                  type="date"
                  value={novaDataCadastroForm}
                  onChange={e => setNovaDataCadastroForm(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-semibold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-600 cursor-pointer"
                  autoFocus
                />
              </div>

              <div className="p-3 rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300">
                Data atualmente salva: <strong className="font-mono text-slate-900 dark:text-white">{modalEditarDataLic.data_cadastro}</strong>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => {
                  setModalEditarDataLic(null);
                  onAbrirConsoleCmd?.();
                }}
                className="text-[11px] text-cyan-600 dark:text-cyan-400 hover:underline font-mono flex items-center gap-1 cursor-pointer"
                title="Abrir o Terminal CMD em tela cheia"
              >
                <span>💻 Abrir Terminal CMD</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setModalEditarDataLic(null)}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!novaDataCadastroForm) return;
                    const dataFormatada = normalizarData(novaDataCadastroForm);
                    onAtualizarDataCadastro?.(modalEditarDataLic.id, dataFormatada);
                    setModalEditarDataLic(null);
                  }}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-md transition-colors cursor-pointer"
                >
                  Salvar Data
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
