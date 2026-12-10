import React, { useEffect, useMemo, useState } from 'react';
import {
  Landmark,
  Search,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  ShieldCheck,
  Building2,
  Loader2,
  X,
  ExternalLink,
  Eye,
} from 'lucide-react';
import {
  CapagEnte,
  CapagLoteMatch,
  CapagMetadata,
  Cobranca,
  ContatoPrefeitura,
  ItemLicitacao,
  Licitacao,
} from '../types';
import {
  atualizarBaseCapagApi,
  buscarCapagMunicipiosApi,
  consultarCapagEmLoteApi,
  formatarPercentualIndicadorCapag,
  interpretarNotaCapag,
} from '../utils/capagHelper';
import { detectarEstado, ESTADOS_BRASIL_OPCOES } from '../utils/geoBrasil';
import { CapagDetalhesCard } from './CapagDetalhesCard';

interface CapagTabProps {
  licitacoes: Licitacao[];
  cobrancas: Cobranca[];
  itens: ItemLicitacao[];
  contatos: ContatoPrefeitura[];
}

interface OrgaoRadarItem {
  chave: string;
  orgao: string;
  ufHint?: string;
  qtdLicitacoes: number;
  qtdCobrancas: number;
  cobrancasAtrasadasOuPendentes: number;
  matchData?: CapagLoteMatch;
}

export const CapagTab: React.FC<CapagTabProps> = ({
  licitacoes,
  cobrancas,
  itens,
  contatos,
}) => {
  const [busca, setBusca] = useState('');
  const [ufFiltro, setUfFiltro] = useState('');
  const [resultadosBusca, setResultadosBusca] = useState<CapagEnte[]>([]);
  const [carregandoBusca, setCarregandoBusca] = useState(false);

  const [metadata, setMetadata] = useState<CapagMetadata | null>(null);
  const [atualizandoBase, setAtualizandoBase] = useState(false);
  const [erroBase, setErroBase] = useState<string | null>(null);

  const [enteSelecionado, setEnteSelecionado] = useState<CapagEnte | null>(null);
  const [alternativasSelecionado, setAlternativasSelecionado] = useState<CapagEnte[]>([]);
  const [orgaoVinculadoSelecionado, setOrgaoVinculadoSelecionado] = useState<string | undefined>(
    undefined
  );

  // Radar automático das prefeituras das suas licitações e cobranças
  const [radarMatches, setRadarMatches] = useState<Record<string, CapagLoteMatch>>({});
  const [carregandoRadar, setCarregandoRadar] = useState(false);
  const [filtroRiscoRadar, setFiltroRiscoRadar] = useState<
    'todos' | 'otimas' | 'regulares' | 'atencao' | 'criticas'
  >('todos');

  // Agrega todas as prefeituras/órgãos únicos do CRM
  const orgaosUnicosCrm = useMemo(() => {
    const mapa = new Map<string, OrgaoRadarItem>();

    for (const lic of licitacoes) {
      const nome = (lic.orgao || '').trim();
      if (!nome) continue;
      const chave = nome.toLowerCase();
      const ufHint = lic.uf || detectarEstado(nome, contatos) || undefined;
      const atual = mapa.get(chave) || {
        chave,
        orgao: nome,
        ufHint,
        qtdLicitacoes: 0,
        qtdCobrancas: 0,
        cobrancasAtrasadasOuPendentes: 0,
      };
      atual.qtdLicitacoes += 1;
      if (!atual.ufHint && ufHint) atual.ufHint = ufHint;
      mapa.set(chave, atual);
    }

    for (const cob of cobrancas) {
      const nome = (cob.prefeitura || '').trim();
      if (!nome) continue;
      const chave = nome.toLowerCase();
      const ufHint = detectarEstado(nome, contatos) || undefined;
      const atual = mapa.get(chave) || {
        chave,
        orgao: nome,
        ufHint,
        qtdLicitacoes: 0,
        qtdCobrancas: 0,
        cobrancasAtrasadasOuPendentes: 0,
      };
      atual.qtdCobrancas += 1;
      if (!cob.pago) atual.cobrancasAtrasadasOuPendentes += 1;
      if (!atual.ufHint && ufHint) atual.ufHint = ufHint;
      mapa.set(chave, atual);
    }

    return Array.from(mapa.values());
  }, [licitacoes, cobrancas, contatos]);

  // Carrega o radar CAPAG em lote ao abrir a aba ou quando mudarem os órgãos
  useEffect(() => {
    let ativo = true;
    const consultas = orgaosUnicosCrm.map(o => ({
      id: o.chave,
      orgao: o.orgao,
      uf: o.ufHint,
    }));

    setCarregandoRadar(true);
    setErroBase(null);

    if (consultas.length > 0) {
      consultarCapagEmLoteApi(consultas)
        .then(res => {
          if (!ativo) return;
          setMetadata(res.metadata);
          setRadarMatches(res.resultados);
          // Seleciona automaticamente o primeiro órgão localizado se nada estiver selecionado
          if (!enteSelecionado) {
            const primeiro = orgaosUnicosCrm.find(o => res.resultados[o.chave]?.match);
            if (primeiro && res.resultados[primeiro.chave]?.match) {
              setEnteSelecionado(res.resultados[primeiro.chave].match);
              setAlternativasSelecionado(res.resultados[primeiro.chave].alternativas || []);
              setOrgaoVinculadoSelecionado(primeiro.orgao);
            }
          }
        })
        .catch(err => {
          if (ativo) setErroBase(err?.message || 'Erro ao carregar base CAPAG do Tesouro Nacional.');
        })
        .finally(() => {
          if (ativo) setCarregandoRadar(false);
        });
    } else {
      buscarCapagMunicipiosApi('', '', 12)
        .then(res => {
          if (!ativo) return;
          setMetadata(res.metadata);
        })
        .catch(err => {
          if (ativo) setErroBase(err?.message || 'Erro ao carregar base CAPAG.');
        })
        .finally(() => {
          if (ativo) setCarregandoRadar(false);
        });
    }

    return () => {
      ativo = false;
    };
  }, [orgaosUnicosCrm]);

  // Busca manual por prefeitura / município / IBGE
  useEffect(() => {
    if (!busca.trim() && !ufFiltro) {
      setResultadosBusca([]);
      return;
    }

    const timer = setTimeout(() => {
      setCarregandoBusca(true);
      buscarCapagMunicipiosApi(busca, ufFiltro, 30)
        .then(res => {
          setResultadosBusca(res.itens);
          if (res.metadata) setMetadata(res.metadata);
        })
        .catch(() => {
          setResultadosBusca([]);
        })
        .finally(() => setCarregandoBusca(false));
    }, 180);

    return () => clearTimeout(timer);
  }, [busca, ufFiltro]);

  const handleAtualizarBaseStn = async () => {
    setAtualizandoBase(true);
    setErroBase(null);
    try {
      const novaMeta = await atualizarBaseCapagApi();
      if (novaMeta) setMetadata(novaMeta);

      if (orgaosUnicosCrm.length > 0) {
        const res = await consultarCapagEmLoteApi(
          orgaosUnicosCrm.map(o => ({ id: o.chave, orgao: o.orgao, uf: o.ufHint }))
        );
        setRadarMatches(res.resultados);
      }
    } catch (err: any) {
      setErroBase(err?.message || 'Não foi possível atualizar os dados no Tesouro Transparente.');
    } finally {
      setAtualizandoBase(false);
    }
  };

  // Lista enriquecida e KPIs do radar
  const { radarEnriquecido, kpisRadar } = useMemo(() => {
    let otimas = 0;
    let regulares = 0;
    let atencao = 0;
    let criticas = 0;

    const lista = orgaosUnicosCrm.map(o => {
      const matchData = radarMatches[o.chave];
      const nota = (matchData?.match?.capag || '').trim().toUpperCase();
      if (nota === 'A+' || nota === 'A') otimas++;
      else if (nota === 'B+' || nota === 'B') regulares++;
      else if (nota === 'C') atencao++;
      else criticas++;

      return {
        ...o,
        matchData,
      };
    });

    // Ordenar: alertas C e D primeiro (para chamar atenção do gestor), depois B, depois A
    const pesoNota = (capag?: string) => {
      const n = (capag || '').trim().toUpperCase();
      if (n === 'D') return 1;
      if (n === 'C') return 2;
      if (n === 'B') return 3;
      if (n === 'B+') return 4;
      if (n === 'A') return 5;
      if (n === 'A+') return 6;
      return 7;
    };

    lista.sort((a, b) => {
      const diffPeso = pesoNota(a.matchData?.match?.capag) - pesoNota(b.matchData?.match?.capag);
      if (diffPeso !== 0) return diffPeso;
      return b.qtdLicitacoes + b.qtdCobrancas - (a.qtdLicitacoes + a.qtdCobrancas);
    });

    return {
      radarEnriquecido: lista,
      kpisRadar: { otimas, regulares, atencao, criticas },
    };
  }, [orgaosUnicosCrm, radarMatches]);

  const radarFiltrado = useMemo(() => {
    if (filtroRiscoRadar === 'todos') return radarEnriquecido;
    return radarEnriquecido.filter(item => {
      const nota = (item.matchData?.match?.capag || '').trim().toUpperCase();
      if (filtroRiscoRadar === 'otimas') return nota === 'A+' || nota === 'A';
      if (filtroRiscoRadar === 'regulares') return nota === 'B+' || nota === 'B';
      if (filtroRiscoRadar === 'atencao') return nota === 'C';
      return nota === 'D' || !nota || nota === 'N.D.';
    });
  }, [radarEnriquecido, filtroRiscoRadar]);

  return (
    <div className="space-y-5 pb-12">
      {/* Cabeçalho CAPAG */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-2.5 rounded-md bg-[#0F2C59] dark:bg-blue-600 text-white shrink-0">
            <Landmark className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                CAPAG — Capacidade de Pagamento das Prefeituras
              </h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                Tesouro Nacional • Dados Oficiais
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {metadata
                ? `${metadata.recursoMunicipiosNome} • ${metadata.totalMunicipios.toLocaleString('pt-BR')} municípios e ${metadata.totalEstados} estados carregados`
                : 'Consulte a nota fiscal (A+, A, B+, B, C, D) e saiba antes de vender se a prefeitura tem caixa para pagar'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {metadata?.datasetUrl && (
            <a
              href={metadata.datasetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Tesouro Transparente</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}

          <button
            type="button"
            onClick={handleAtualizarBaseStn}
            disabled={atualizandoBase}
            className="px-3.5 py-2 text-xs font-bold text-white bg-[#0F2C59] hover:bg-[#163C78] dark:bg-blue-600 dark:hover:bg-blue-500 rounded-md inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${atualizandoBase ? 'animate-spin' : ''}`} />
            <span>{atualizandoBase ? 'Sincronizando STN...' : 'Atualizar Base Oficial'}</span>
          </button>
        </div>
      </div>

      {erroBase && (
        <div className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{erroBase}</span>
        </div>
      )}

      {/* Barra de Consulta Direta de Qualquer Município / Estado */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={busca}
              onChange={e => setBusca(e.target.value)}
              placeholder="Pesquisar qualquer Prefeitura, Município ou Código IBGE (ex: Timóteo, Campinas, Belo Horizonte)..."
              className="w-full pl-10 pr-9 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500"
            />
            {busca && (
              <button
                type="button"
                onClick={() => setBusca('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <select
            value={ufFiltro}
            onChange={e => setUfFiltro(e.target.value)}
            className="sm:w-48 px-3 py-2.5 text-xs font-semibold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-slate-800 dark:text-slate-100 focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500 cursor-pointer"
          >
            <option value="">Todos os Estados (UF)</option>
            {ESTADOS_BRASIL_OPCOES.map(est => (
              <option key={est.sigla} value={est.sigla}>
                {est.sigla} — {est.nome}
              </option>
            ))}
          </select>
        </div>

        {/* Lista de sugestões instantâneas da busca */}
        {(carregandoBusca || resultadosBusca.length > 0) && (
          <div className="border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden">
            {carregandoBusca ? (
              <div className="p-3 text-xs text-slate-500 flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                <span>Buscando na base oficial do Tesouro Nacional...</span>
              </div>
            ) : (
              <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {resultadosBusca.map(item => {
                  const info = interpretarNotaCapag(item.capag);
                  const selecionado = enteSelecionado?.codigoIbge === item.codigoIbge;
                  return (
                    <button
                      key={item.codigoIbge}
                      type="button"
                      onClick={() => {
                        setEnteSelecionado(item);
                        setAlternativasSelecionado([]);
                        setOrgaoVinculadoSelecionado(undefined);
                      }}
                      className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        selecionado
                          ? 'bg-blue-50 dark:bg-blue-950/50'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {item.nome} — {item.uf}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {item.esfera === 'M' ? `Município • IBGE ${item.codigoIbge}` : 'Governo Estadual'} • Endiv.:{' '}
                          {formatarPercentualIndicadorCapag(item.indicador1)} • Poupança:{' '}
                          {formatarPercentualIndicadorCapag(item.indicador2)}
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-1 text-xs font-black rounded border shrink-0 ${info.badgeClasses}`}
                      >
                        CAPAG {item.capag || 'n.d.'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Raio-X Detalhado do Município / Estado Selecionado */}
      {enteSelecionado && (
        <CapagDetalhesCard
          ente={enteSelecionado}
          alternativas={alternativasSelecionado}
          onSelecionarAlternativa={novo => {
            setEnteSelecionado(novo);
            setAlternativasSelecionado([]);
          }}
          licitacoes={licitacoes}
          cobrancas={cobrancas}
          itens={itens}
          contatos={contatos}
          orgaoOriginal={orgaoVinculadoSelecionado}
        />
      )}

      {/* Radar Automático das Prefeituras Cadastradas nas Suas Licitações & Cobranças */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3.5">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#0F2C59] dark:text-blue-400" />
              <span>Radar de Pagamento das Suas Licitações & Cobranças</span>
              {carregandoRadar && <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Cruzamento automático dos órgãos cadastrados no sistema com a nota oficial CAPAG do Tesouro Nacional
            </p>
          </div>
        </div>

        {/* KPIs clicáveis do Radar */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => setFiltroRiscoRadar(prev => (prev === 'otimas' ? 'todos' : 'otimas'))}
            className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
              filtroRiscoRadar === 'otimas'
                ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 hover:border-emerald-300'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-bold text-emerald-700 dark:text-emerald-400">
              <span>Nota A / A+ (Ótimas)</span>
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white mt-1 font-mono tabular-nums">
              {kpisRadar.otimas}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Baixo risco de atraso</div>
          </button>

          <button
            type="button"
            onClick={() => setFiltroRiscoRadar(prev => (prev === 'regulares' ? 'todos' : 'regulares'))}
            className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
              filtroRiscoRadar === 'regulares'
                ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/50'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 hover:border-sky-300'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-bold text-sky-700 dark:text-sky-400">
              <span>Nota B / B+ (Regulares)</span>
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white mt-1 font-mono tabular-nums">
              {kpisRadar.regulares}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Pagamento regular</div>
          </button>

          <button
            type="button"
            onClick={() => setFiltroRiscoRadar(prev => (prev === 'atencao' ? 'todos' : 'atencao'))}
            className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
              filtroRiscoRadar === 'atencao'
                ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/50'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 hover:border-amber-300'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-bold text-amber-700 dark:text-amber-400">
              <span>Nota C (Alerta)</span>
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white mt-1 font-mono tabular-nums">
              {kpisRadar.atencao}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Caixa apertado / atenção</div>
          </button>

          <button
            type="button"
            onClick={() => setFiltroRiscoRadar(prev => (prev === 'criticas' ? 'todos' : 'criticas'))}
            className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
              filtroRiscoRadar === 'criticas'
                ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/50'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 hover:border-rose-300'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-bold text-rose-700 dark:text-rose-400">
              <span>Nota D / Sem Nota</span>
              <AlertCircle className="w-4 h-4" />
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white mt-1 font-mono tabular-nums">
              {kpisRadar.criticas}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Risco crítico ou não local.</div>
          </button>
        </div>

        {/* Tabela do Radar */}
        {radarFiltrado.length === 0 ? (
          <div className="text-center py-8 text-xs text-slate-500 dark:text-slate-400">
            {orgaosUnicosCrm.length === 0
              ? 'Cadastre licitações ou cobranças para visualizar automaticamente a nota CAPAG de todas as suas prefeituras.'
              : 'Nenhuma prefeitura encontrada neste filtro de risco.'}
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-md">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Órgão no CRM</th>
                  <th className="py-3 px-4">Município / UF (STN)</th>
                  <th className="py-3 px-4">CAPAG</th>
                  <th className="py-3 px-4">Endividamento</th>
                  <th className="py-3 px-4">Poupança Corrente</th>
                  <th className="py-3 px-4">Liquidez</th>
                  <th className="py-3 px-4 text-center">No CRM</th>
                  <th className="py-3 px-4 text-right">Raio-X</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {radarFiltrado.map(item => {
                  const match = item.matchData?.match;
                  const info = interpretarNotaCapag(match?.capag);
                  return (
                    <tr
                      key={item.chave}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white max-w-[240px] truncate">
                        {item.orgao}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        {match ? (
                          <span>
                            {match.nome} — <strong>{match.uf}</strong>
                          </span>
                        ) : (
                          <span className="text-slate-400 italic">Não identificado automaticamente</span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {match ? (
                          <span
                            className={`inline-flex items-center px-2 py-0.5 text-xs font-black rounded border ${info.badgeClasses}`}
                          >
                            {match.capag}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {match ? `${formatarPercentualIndicadorCapag(match.indicador1)} (${match.nota1 || '-'})` : '—'}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {match ? `${formatarPercentualIndicadorCapag(match.indicador2)} (${match.nota2 || '-'})` : '—'}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {match ? `${formatarPercentualIndicadorCapag(match.indicador3)} (${match.nota3 || '-'})` : '—'}
                      </td>
                      <td className="py-3 px-4 text-center text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {item.qtdLicitacoes} lic. • {item.qtdCobrancas} cob.
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {match ? (
                          <button
                            type="button"
                            onClick={() => {
                              setEnteSelecionado(match);
                              setAlternativasSelecionado(item.matchData?.alternativas || []);
                              setOrgaoVinculadoSelecionado(item.orgao);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold text-[#0F2C59] dark:text-blue-400 bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/60 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Analisar</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setBusca(item.orgao);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 transition-colors cursor-pointer"
                          >
                            <Search className="w-3.5 h-3.5" />
                            <span>Buscar</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
