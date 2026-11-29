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
  CheckSquare,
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
  TrendingUp,
  Percent,
  Receipt,
  DollarSign,
  Landmark,
  Coins,
  ChevronRight,
  MoreVertical,
} from 'lucide-react';
import { Licitacao, ItemLicitacao, PapelTimbradoConfig, PlataformaLicitacao } from '../types';
import { formatarMoeda, compararLicitacoesPorDataCadastroDesc } from '../utils/numberToWordsPtBr';
import { obterPapelTimbradoConfig } from '../utils/storage';
import { ModalDeclaracaoUnificada } from './ModalDeclaracaoUnificada';

const HISTORICO_FILTROS_SESSION_KEY = 'gws_historico_filtros_sessao';

interface FiltrosHistoricoSessao {
  busca?: string;
  filtroResponsavel?: string;
  filtroData?: string;
  filtroAcompanhamento?: 'todos' | 'acompanhar' | 'homologadas';
  filtroPlataforma?: 'todas' | 'BLL' | 'BNC';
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
  timbradoConfig?: PapelTimbradoConfig;
  onAdicionarResponsavel: (nome: string) => boolean;
  onExcluirResponsavel: (nome: string, transferirPara?: string) => void;
  onAtualizarResponsavel: (id: number, novoResponsavel: string) => void;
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
}

export const HistoricoTab: React.FC<HistoricoTabProps> = ({
  licitacoes,
  itens,
  responsaveis,
  timbradoConfig,
  onAdicionarResponsavel,
  onExcluirResponsavel,
  onAtualizarResponsavel,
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
}) => {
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
        })
      );
    } catch {}
  }, [busca, filtroResponsavel, filtroData, filtroAcompanhamento, filtroPlataforma]);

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

  // Modal para Gerenciar/Excluir Responsáveis
  const [modalGerenciarAberto, setModalGerenciarAberto] = useState(false);
  const [novoNomeModal, setNovoNomeModal] = useState('');
  const [responsavelParaExcluir, setResponsavelParaExcluir] = useState<string | null>(null);
  const [destinoTransferencia, setDestinoTransferencia] = useState<string>('');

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

      return matchTexto && matchResponsavel && matchData && matchAcompanhamento && matchPlataforma;
    }).sort(compararLicitacoesPorDataCadastroDesc);
  }, [licitacoes, busca, filtroResponsavel, filtroData, filtroAcompanhamento, filtroPlataforma]);

  // Contagem de licitações por acompanhamento e concluídas
  const contagemAcompanhar = useMemo(() => {
    return licitacoes.filter(l => !!l.acompanhamento).length;
  }, [licitacoes]);

  const contagemHomologadas = useMemo(() => {
    return licitacoes.filter(l => !!l.homologada).length;
  }, [licitacoes]);

  const contagemBLL = useMemo(() => {
    return licitacoes.filter(l => (l.plataforma || 'BLL').toUpperCase() === 'BLL').length;
  }, [licitacoes]);

  const contagemBNC = useMemo(() => {
    return licitacoes.filter(l => (l.plataforma || 'BLL').toUpperCase() === 'BNC').length;
  }, [licitacoes]);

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

  // Licitações e Itens dinâmicos que respeitam todos os filtros
  const licitacoesDoFiltro = useMemo(() => {
    return licitacoesFiltradas;
  }, [licitacoesFiltradas]);

  const itensDoFiltro = useMemo(() => {
    const idsLic = new Set(licitacoesDoFiltro.map(l => l.id));
    return itens.filter(i => idsLic.has(i.licitacao_id));
  }, [itens, licitacoesDoFiltro]);

  const itensVencidosDoFiltro = useMemo(() => {
    return itensDoFiltro.filter(i => i.selecionado !== false);
  }, [itensDoFiltro]);

  const totalLicitacoesFiltradas = licitacoesDoFiltro.length;

  const valorTotalDisputa = useMemo(() => {
    return itensDoFiltro.reduce(
      (acc, it) => acc + (it.valor_total || (it.quantidade * it.valor_unitario) || 0),
      0
    );
  }, [itensDoFiltro]);

  const valorTotalVencidos = useMemo(() => {
    return itensVencidosDoFiltro.reduce(
      (acc, it) => acc + (it.valor_total || (it.quantidade * it.valor_unitario) || 0),
      0
    );
  }, [itensVencidosDoFiltro]);

  // Quadro Técnico: Consolidação de Lucro Líquido Real, Impostos e Custo com Fornecedores
  const metricasTecnicasLucro = useMemo(() => {
    const itensComLucro = itensDoFiltro.filter(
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
      ehLucroPositivo: totalLucroLiquido >= 0,
    };
  }, [itensDoFiltro]);

  // Handlers do Modal de Gerenciamento
  const handleAdicionarNoModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoNomeModal.trim()) return;
    const ok = onAdicionarResponsavel(novoNomeModal.trim());
    if (ok) {
      setNovoNomeModal('');
    }
  };

  const iniciarExclusaoResponsavel = (nome: string) => {
    setResponsavelParaExcluir(nome);
    const outros = responsaveis.filter(r => r !== nome);
    setDestinoTransferencia(outros[0] || 'Gustavo');
  };

  const confirmarExclusaoResponsavel = () => {
    if (!responsavelParaExcluir) return;
    onExcluirResponsavel(responsavelParaExcluir, destinoTransferencia);
    setResponsavelParaExcluir(null);
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Cards de Métricas: Total de Licitações, Valores em Disputa e Valores Vencidos */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        {/* Card 1: Total de Licitações */}
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-4 sm:p-5 transition-colors flex items-center justify-between gap-3 relative overflow-visible">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="relative shrink-0">
              <div className="p-3 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60">
                <Landmark className="w-6 h-6" />
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">
                Total de Licitações
              </div>
              <div className="text-2xl sm:text-3xl font-black font-mono text-slate-900 dark:text-white mt-0.5 tabular-nums">
                {totalLicitacoesFiltradas}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {filtroData
                  ? `Cadastradas em ${normalizarData(filtroData)}`
                  : filtroResponsavel === 'Todos'
                  ? `${licitacoes.length} no total da empresa`
                  : `Processos de ${filtroResponsavel}`}
              </div>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-slate-300 dark:text-slate-600 shrink-0" />
        </div>

        {/* Card 2: Valores em Disputa */}
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-5 transition-colors flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="p-3 rounded-md bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/60 shrink-0">
              <Coins className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">
                Valores em Disputa
              </div>
              <div className="text-xl sm:text-2xl font-black font-mono text-slate-900 dark:text-white mt-0.5 tabular-nums">
                {formatarMoeda(valorTotalDisputa)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {itensDoFiltro.length} itens cotados no total
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <ChevronRight className="w-5 h-5 text-slate-300 dark:text-slate-600" />
          </div>
        </div>

        {/* Card 3: Valores Vencidos (Ganhos) */}
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-5 transition-colors flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="p-3 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 shrink-0">
              <TrendingUp className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider truncate">
                Valores Vencidos (Ganhos)
              </div>
              <div className="text-xl sm:text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
                {formatarMoeda(valorTotalVencidos)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {itensVencidosDoFiltro.length} de {itensDoFiltro.length} itens ganhos
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {valorTotalDisputa > 0 && (
              <span className="hidden sm:inline-block bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold font-mono px-2 py-0.5 rounded">
                {((valorTotalVencidos / valorTotalDisputa) * 100).toFixed(0)}%
              </span>
            )}
            <ChevronRight className="w-5 h-5 text-slate-300 dark:text-slate-600" />
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* QUADRO TÉCNICO: ANÁLISE DE LUCRO LÍQUIDO & IMPOSTOS                 */}
      {/* ==================================================================== */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-5 transition-colors">
        <div className="space-y-4">
          {/* Cabeçalho do Quadro Técnico limpo e direto */}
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
              <span className="text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 font-mono font-medium">
                {metricasTecnicasLucro.quantidadeItensAnalisados} itens com custo
              </span>
            </div>
          </div>

          {/* Cards de Métricas Técnicas */}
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
                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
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
                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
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
                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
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
                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                  Outros Custos / Frete: {formatarMoeda(metricasTecnicasLucro.totalOutrosCustos)}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Barra de Filtros e Busca (Organizada e Limpa SaaS) */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-col xl:flex-row gap-3.5 items-stretch xl:items-center justify-between">
        <div className="flex flex-col sm:flex-row flex-wrap items-center gap-3 flex-1">
          {/* Caixa de Busca por Órgão ou Processo */}
          <div className="relative w-full sm:w-64 md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por Órgão ou Processo..."
              value={busca}
              onChange={e => setBusca(e.target.value)}
              className="w-full pl-9.5 pr-8 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500 transition-colors"
            />
            {busca && (
              <button
                type="button"
                onClick={() => setBusca('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                title="Limpar busca"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Filtro por Data de Cadastro */}
          <div className="relative w-full sm:w-auto flex items-center gap-1.5">
            <div className="relative w-full sm:w-44">
              <Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                value={filtroData}
                onChange={e => setFiltroData(e.target.value)}
                className="w-full pl-9 pr-2.5 py-2 text-xs font-semibold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-slate-800 dark:text-slate-100 focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500 cursor-pointer"
                title="Filtrar por data de cadastro da licitação"
              />
            </div>
            {filtroData && (
              <button
                type="button"
                onClick={() => setFiltroData('')}
                className="p-2 text-slate-500 hover:text-red-600 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 border border-slate-200 dark:border-slate-700 rounded-md transition-colors cursor-pointer shrink-0"
                title="Limpar filtro de data (mostrar todas as datas)"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Seletor de Quem Fez */}
          <div className="relative w-full sm:w-52">
            <User className="w-4 h-4 text-blue-600 dark:text-blue-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={filtroResponsavel}
              onChange={e => {
                const val = e.target.value;
                if (val === '__GERENCIAR__') {
                  setModalGerenciarAberto(true);
                } else {
                  setFiltroResponsavel(val);
                }
              }}
              className="w-full pl-9 pr-8 py-2 text-xs font-semibold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-slate-800 dark:text-slate-100 focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500 cursor-pointer appearance-none"
              title="Filtrar por quem fez a licitação"
            >
              <option value="Todos">👤 Quem fez: Todos</option>
              {listaCompletaResponsaveis.map(resp => (
                <option key={resp} value={resp}>
                  👤 {resp} ({contagemPorResponsavel[resp] || 0})
                </option>
              ))}
              <option value="__GERENCIAR__">⚙️ Gerenciar / Excluir nomes...</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Filtro Rápido por Status: Todas / Acompanhar / Homologadas */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-md border border-slate-200 dark:border-slate-800 text-xs w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setFiltroAcompanhamento('todos')}
              className={`flex-1 sm:flex-initial justify-center px-3 py-1.5 rounded font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                filtroAcompanhamento === 'todos'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="Mostrar todas as licitações"
            >
              Todas ({licitacoes.length})
            </button>
            <button
              type="button"
              onClick={() => setFiltroAcompanhamento('acompanhar')}
              className={`flex-1 sm:flex-initial justify-center px-3 py-1.5 rounded font-semibold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                filtroAcompanhamento === 'acompanhar'
                  ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-700 font-bold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-amber-800 dark:hover:text-amber-300'
              }`}
              title="Filtrar licitações marcadas para acompanhamento"
            >
              <Eye className="w-3.5 h-3.5 text-amber-600" />
              <span>Acompanhar ({contagemAcompanhar})</span>
            </button>
            <button
              type="button"
              onClick={() => setFiltroAcompanhamento('homologadas')}
              className={`flex-1 sm:flex-initial justify-center px-3 py-1.5 rounded font-semibold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                filtroAcompanhamento === 'homologadas'
                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 font-bold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-emerald-800 dark:hover:text-emerald-300'
              }`}
              title="Filtrar licitações concluídas ou homologadas"
            >
              <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[2.5]" />
              <span>Homologadas ({contagemHomologadas})</span>
            </button>
          </div>

          {/* Filtro Rápido por Plataforma: Todas / BLL (Verde) / BNC (Azul) */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-md border border-slate-200 dark:border-slate-800 text-xs w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setFiltroPlataforma('todas')}
              className={`flex-1 sm:flex-initial justify-center px-3 py-1.5 rounded font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                filtroPlataforma === 'todas'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="Mostrar todas as plataformas"
            >
              Todas Plat.
            </button>
            <button
              type="button"
              onClick={() => setFiltroPlataforma('BLL')}
              className={`flex-1 sm:flex-initial justify-center px-2.5 py-1.5 rounded font-semibold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                filtroPlataforma === 'BLL'
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                  : 'text-slate-600 dark:text-slate-400 hover:text-emerald-800 dark:hover:text-emerald-300'
              }`}
              title="Filtrar licitações BLL"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>BLL ({contagemBLL})</span>
            </button>
            <button
              type="button"
              onClick={() => setFiltroPlataforma('BNC')}
              className={`flex-1 sm:flex-initial justify-center px-2.5 py-1.5 rounded font-semibold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                filtroPlataforma === 'BNC'
                  ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60'
                  : 'text-slate-600 dark:text-slate-400 hover:text-blue-800 dark:hover:text-blue-300'
              }`}
              title="Filtrar licitações BNC"
            >
              <span className="w-2 h-2 rounded-full bg-blue-500" />
              <span>BNC ({contagemBNC})</span>
            </button>
          </div>
        </div>

        {/* Botão de Atalho Rápido para Criar Nova Licitação */}
        <div className="flex items-center shrink-0">
          <button
            onClick={onNovaLicitacao}
            className="w-full sm:w-auto px-4 py-2 bg-[#0F2C59] hover:bg-[#163C78] dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-bold rounded-md transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <PlusCircle className="w-3.5 h-3.5 text-amber-400" />
            Nova Licitação
          </button>
        </div>
      </div>

      {/* Tabela de Licitações */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        {licitacoesFiltradas.length === 0 ? (
          <div className="p-12 text-center">
            <Building2 className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
            <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Nenhuma licitação encontrada</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
              {busca || filtroResponsavel !== 'Todos' || filtroData || filtroPlataforma !== 'todas' ? (
                <>
                  Nenhuma licitação corresponde aos filtros aplicados{' '}
                  {filtroData && (
                    <span className="font-semibold text-slate-700">
                      (Data: {normalizarData(filtroData)})
                    </span>
                  )}
                  {filtroPlataforma !== 'todas' && (
                    <span className="font-semibold text-slate-700">
                      (Plataforma: {filtroPlataforma})
                    </span>
                  )}
                  .
                </>
              ) : (
                'Cadastre sua primeira licitação para iniciar a montagem de propostas.'
              )}
            </p>
            <div className="mt-4 flex items-center justify-center gap-2 flex-wrap">
              {(busca || filtroResponsavel !== 'Todos' || filtroData || filtroPlataforma !== 'todas') && (
                <button
                  type="button"
                  onClick={() => {
                    setBusca('');
                    setFiltroResponsavel('Todos');
                    setFiltroData('');
                    setFiltroPlataforma('todas');
                  }}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  Limpar Todos os Filtros
                </button>
              )}
              <button
                onClick={onNovaLicitacao}
                className="px-4 py-2 bg-[#0F2C59] hover:bg-[#163c78] dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              >
                + Cadastrar Nova Licitação
              </button>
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

                  return (
                    <tr key={lic.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors">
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
                      <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white max-w-xs truncate">
                        {lic.orgao}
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
                            className={`text-xs font-semibold py-1 pl-2.5 pr-6 rounded-md border cursor-pointer focus:outline-hidden transition-colors ${
                              responsavelAtual.toLowerCase().includes('gustavo')
                                ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-800/70'
                                : responsavelAtual.toLowerCase().includes('victor')
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70'
                                : 'bg-purple-50 dark:bg-purple-950/50 text-purple-800 dark:text-purple-300 border-purple-200 dark:border-purple-800/70'
                            }`}
                            title="Alterar responsável pela licitação"
                          >
                            {responsaveis.map(resp => (
                              <option key={resp} value={resp}>
                                👤 {resp}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>
                      {/* Coluna de Acompanhamento (👁 Acompanhar, ⏰ Alerta Pregoeiro e ✓ Concluída/Homologada) */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <div className="flex flex-col items-center justify-center gap-1">
                          <div className="flex items-center justify-center gap-1.5">
                            {/* Botão Acompanhar (Olho) */}
                            <button
                              type="button"
                              onClick={() => onToggleAcompanhamento?.(lic.id)}
                              className={`p-1.5 rounded-md border transition-colors cursor-pointer flex items-center justify-center ${
                                lic.acompanhamento
                                  ? 'bg-amber-100 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 hover:bg-amber-200'
                                  : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-400 hover:text-amber-600 hover:bg-amber-50 hover:border-amber-200'
                              }`}
                              title={
                                lic.acompanhamento
                                  ? 'Licitação em acompanhamento — Clique para desmarcar'
                                  : 'Marcar para acompanhamento'
                              }
                            >
                              <Eye className="w-4 h-4" />
                            </button>

                            {/* Botão Agendar Alerta de Retorno do Pregoeiro */}
                            <button
                              type="button"
                              onClick={() => handleAbrirModalAviso(lic)}
                              className={`p-1.5 rounded-md border transition-colors cursor-pointer flex items-center justify-center ${
                                lic.avisoData && !lic.avisoConcluido
                                  ? 'bg-amber-600 border-amber-700 text-white'
                                  : lic.acompanhamento
                                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400 hover:bg-amber-100'
                                  : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-400 hover:text-amber-600 hover:bg-amber-50'
                              }`}
                              title={
                                lic.avisoData && !lic.avisoConcluido
                                  ? `Retorno agendado para ${lic.avisoData}${lic.avisoHora ? ` às ${lic.avisoHora}` : ''} — Clique para editar`
                                  : 'Agendar aviso de retorno do pregoeiro (data e horário no Sininho)'
                              }
                            >
                              <Clock className="w-4 h-4" />
                            </button>

                            {/* Botão Concluída / Homologada (Check) */}
                            <button
                              type="button"
                              onClick={() => onToggleHomologada?.(lic.id)}
                              className={`p-1.5 rounded-md border transition-colors cursor-pointer flex items-center justify-center ${
                                lic.homologada
                                  ? 'bg-emerald-100 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-200'
                                  : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 hover:border-emerald-200'
                              }`}
                              title={
                                lic.homologada
                                  ? 'Licitação concluída / homologada — Clique para desmarcar'
                                  : 'Marcar como concluída / homologada'
                              }
                            >
                              <Check className="w-4 h-4 stroke-[2.5]" />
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
      {/* MODAL DE GERENCIAMENTO E EXCLUSÃO DE NOMES DE RESPONSÁVEIS */}
      {/* ========================================================================= */}
      {modalGerenciarAberto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
          onClick={() => {
            setModalGerenciarAberto(false);
            setResponsavelParaExcluir(null);
          }}
        >
          <div
            className="bg-white dark:bg-[#0F172A] rounded-lg max-w-lg w-full p-6 border border-slate-200 dark:border-slate-800 relative"
            onClick={e => e.stopPropagation()}
          >
            <button
              onClick={() => {
                setModalGerenciarAberto(false);
                setResponsavelParaExcluir(null);
              }}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-md cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-[#0F2C59] dark:text-blue-400" />
              Gerenciar Responsáveis (Quem Fez)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Adicione novos membros da equipe ou exclua nomes existentes do sistema.
            </p>

            {/* Formulário para Adicionar Novo Nome */}
            <form onSubmit={handleAdicionarNoModal} className="mt-4 flex gap-2">
              <div className="relative flex-1">
                <UserPlus className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={novoNomeModal}
                  onChange={e => setNovoNomeModal(e.target.value)}
                  placeholder="Nome do novo responsável (ex: Rafael, Mariana)..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 bg-[#0F2C59] hover:bg-[#163c78] dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-md transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <PlusCircle className="w-3.5 h-3.5 text-amber-400" />
                Adicionar
              </button>
            </form>

            {/* Sub-painel de Confirmação de Exclusão (caso clicou na lixeira de algum nome) */}
            {responsavelParaExcluir && (
              <div className="mt-4 p-3.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-md space-y-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <div className="text-xs text-rose-900 dark:text-rose-200 flex-1">
                    <p className="font-bold">
                      Confirmar exclusão de "{responsavelParaExcluir}"?
                    </p>
                    {contagemPorResponsavel[responsavelParaExcluir] > 0 ? (
                      <p className="mt-1 text-slate-700 dark:text-slate-300 leading-relaxed">
                        Existem <strong>{contagemPorResponsavel[responsavelParaExcluir]}</strong> licitação(ões) vinculada(s) a este nome. Escolha para quem transferi-las antes de excluir:
                      </p>
                    ) : (
                      <p className="mt-1 text-slate-700 dark:text-slate-300">
                        Nenhuma licitação vinculada no momento. O nome será removido da lista do sistema.
                      </p>
                    )}
                  </div>
                </div>

                {contagemPorResponsavel[responsavelParaExcluir] > 0 && (
                  <div className="flex items-center gap-2 pt-1">
                    <ArrowRightLeft className="w-4 h-4 text-slate-500 shrink-0" />
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 shrink-0">Transferir para:</span>
                    <select
                      value={destinoTransferencia}
                      onChange={e => setDestinoTransferencia(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-slate-900 dark:text-white font-semibold cursor-pointer focus:outline-hidden"
                    >
                      {responsaveis
                        .filter(r => r !== responsavelParaExcluir)
                        .map(r => (
                          <option key={r} value={r}>
                            👤 {r}
                          </option>
                        ))}
                    </select>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setResponsavelParaExcluir(null)}
                    className="px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-md transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={confirmarExclusaoResponsavel}
                    className="px-3.5 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-md transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Excluir Nome
                  </button>
                </div>
              </div>
            )}

            {/* Lista dos Nomes Cadastrados com Botão de Excluir */}
            <div className="mt-4 border border-slate-200 dark:border-slate-800 rounded-md divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
              {responsaveis.map(resp => {
                const totalDeste = contagemPorResponsavel[resp] || 0;
                const estaSendoExcluido = responsavelParaExcluir === resp;

                return (
                  <div
                    key={resp}
                    className={`p-3 flex items-center justify-between gap-3 transition-colors ${
                      estaSendoExcluido ? 'bg-rose-50/50 dark:bg-rose-950/30' : 'hover:bg-slate-50 dark:hover:bg-slate-900/50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-md bg-[#0F2C59]/10 dark:bg-blue-950/60 text-[#0F2C59] dark:text-blue-400 flex items-center justify-center font-bold text-xs">
                        {resp.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-2">
                          {resp}
                          {resp === 'Gustavo' || resp === 'Victor' ? (
                            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                              Padrão
                            </span>
                          ) : null}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {totalDeste} {totalDeste === 1 ? 'licitação vinculada' : 'licitações vinculadas'}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={responsaveis.length <= 1}
                      onClick={() => iniciarExclusaoResponsavel(resp)}
                      className={`p-1.5 rounded-md transition-colors cursor-pointer flex items-center gap-1 text-xs font-semibold ${
                        responsaveis.length <= 1
                          ? 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
                          : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                      }`}
                      title={
                        responsaveis.length <= 1
                          ? 'Mantenha pelo menos um responsável'
                          : `Excluir "${resp}" do sistema`
                      }
                    >
                      <Trash2 className="w-4 h-4" />
                      <span className="hidden sm:inline text-[11px]">Excluir</span>
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setModalGerenciarAberto(false);
                  setResponsavelParaExcluir(null);
                }}
                className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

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
