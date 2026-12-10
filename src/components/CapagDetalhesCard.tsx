import React, { useEffect, useState } from 'react';
import {
  Landmark,
  ShieldCheck,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  XCircle,
  TrendingDown,
  Wallet,
  Scale,
  Users,
  FileSpreadsheet,
  ExternalLink,
  Loader2,
  Building2,
  DollarSign,
} from 'lucide-react';
import {
  CapagEnte,
  Cobranca,
  ContatoPrefeitura,
  ItemLicitacao,
  Licitacao,
  SiconfiEnteDetalhes,
} from '../types';
import {
  badgeCorNotaIndicador,
  buscarDetalhesSiconfiApi,
  formatarPercentualIndicadorCapag,
  interpretarNotaCapag,
} from '../utils/capagHelper';
import { formatarMoeda } from '../utils/numberToWordsPtBr';
import { detectarEstado } from '../utils/geoBrasil';

interface CapagDetalhesCardProps {
  ente: CapagEnte;
  alternativas?: CapagEnte[];
  onSelecionarAlternativa?: (novoEnte: CapagEnte) => void;
  licitacoes?: Licitacao[];
  cobrancas?: Cobranca[];
  itens?: ItemLicitacao[];
  contatos?: ContatoPrefeitura[];
  orgaoOriginal?: string;
}

function normalizarParaComparacao(txt: string): string {
  return (txt || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const CapagDetalhesCard: React.FC<CapagDetalhesCardProps> = ({
  ente,
  alternativas = [],
  onSelecionarAlternativa,
  licitacoes = [],
  cobrancas = [],
  itens = [],
  contatos = [],
  orgaoOriginal,
}) => {
  const [siconfiDetalhes, setSiconfiDetalhes] = useState<SiconfiEnteDetalhes | null>(null);
  const [carregandoSiconfi, setCarregandoSiconfi] = useState(false);

  const info = interpretarNotaCapag(ente.capag);

  useEffect(() => {
    let ativo = true;
    setSiconfiDetalhes(null);
    if (ente.esfera !== 'M' || !/^\d{6,7}$/.test(ente.codigoIbge)) {
      return;
    }

    setCarregandoSiconfi(true);
    buscarDetalhesSiconfiApi(ente.codigoIbge)
      .then(res => {
        if (ativo) setSiconfiDetalhes(res);
      })
      .catch(() => {
        if (ativo) setSiconfiDetalhes(null);
      })
      .finally(() => {
        if (ativo) setCarregandoSiconfi(false);
      });

    return () => {
      ativo = false;
    };
  }, [ente.codigoIbge, ente.esfera]);

  // Cruzamento com licitações e cobranças já existentes no CRM do usuário
  const resumoCrm = React.useMemo(() => {
    const alvo = ente.nomeNormalizado;
    const licsRelacionadas = licitacoes.filter(l => {
      const ufLic = l.uf || detectarEstado(l.orgao, contatos);
      if (ufLic && ufLic !== ente.uf) return false;
      const norm = normalizarParaComparacao(l.orgao);
      return ente.esfera === 'M' ? norm.includes(alvo) : norm.includes(ente.uf.toLowerCase());
    });

    const cobsRelacionadas = cobrancas.filter(c => {
      const norm = normalizarParaComparacao(c.prefeitura);
      return ente.esfera === 'M' ? norm.includes(alvo) : norm.includes(ente.uf.toLowerCase());
    });

    const totalRecebidoCrm = cobsRelacionadas
      .filter(c => c.pago)
      .reduce((acc, c) => acc + (Number(c.valorNota) || 0), 0);
    const totalPendenteCrm = cobsRelacionadas
      .filter(c => !c.pago)
      .reduce((acc, c) => acc + (Number(c.valorNota) || 0), 0);

    const valorPropostasCrm = licsRelacionadas.reduce((acc, l) => {
      const its = itens.filter(i => Number(i.licitacao_id) === Number(l.id) && i.selecionado !== false);
      return acc + its.reduce((s, it) => s + (it.valor_total || it.quantidade * it.valor_unitario), 0);
    }, 0);

    return {
      totalLicitacoes: licsRelacionadas.length,
      homologadas: licsRelacionadas.filter(l => l.homologada).length,
      totalCobrancas: cobsRelacionadas.length,
      cobrancasPagas: cobsRelacionadas.filter(c => c.pago).length,
      totalRecebidoCrm,
      totalPendenteCrm,
      valorPropostasCrm,
    };
  }, [ente, licitacoes, cobrancas, itens, contatos]);

  const icfLabel =
    ente.icf === 'Aicf'
      ? 'ICF A (Excelente Consistência Contábil)'
      : ente.icf === 'Bicf'
      ? 'ICF B (Consistência Contábil Adequada)'
      : ente.icf === 'Cicf'
      ? 'ICF C (Pendências Contábeis no SICONFI)'
      : ente.icf || 'Não informado';

  return (
    <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
      {/* Banner Principal da Nota CAPAG & Veredito */}
      <div className={`p-5 border-b ${info.cardBorderClasses} ${info.cardBgClasses}`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            {/* Caixa Grande da Nota CAPAG */}
            <div
              className={`w-16 h-16 sm:w-20 sm:h-20 rounded-xl border-2 flex flex-col items-center justify-center shrink-0 bg-white dark:bg-slate-900 ${info.cardBorderClasses}`}
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                CAPAG
              </span>
              <span className={`text-2xl sm:text-3xl font-black leading-none mt-0.5 ${info.textAccentClasses}`}>
                {ente.capag || 'n.d.'}
              </span>
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                  {ente.esfera === 'M' ? `Prefeitura de ${ente.nome} — ${ente.uf}` : ente.nome}
                </h3>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-white/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                  {ente.esfera === 'M' ? `IBGE: ${ente.codigoIbge}` : `UF: ${ente.uf}`}
                </span>
                {ente.origemNotaFinal && (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-white/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                    {ente.origemNotaFinal}
                  </span>
                )}
              </div>

              <div className={`mt-1.5 text-sm font-bold flex items-center gap-1.5 ${info.textAccentClasses}`}>
                {info.nivelRisco === 'baixo' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : info.nivelRisco === 'moderado' ? (
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                ) : info.nivelRisco === 'alto' ? (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{info.vereditoPagamento}</span>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed max-w-3xl">
                {info.recomendacaoFornecedor}
              </p>

              {orgaoOriginal && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                  Órgão vinculado no CRM: <strong className="text-slate-700 dark:text-slate-200">{orgaoOriginal}</strong>
                </p>
              )}
            </div>
          </div>

          {/* Selos Laterais (ICF & População SICONFI) */}
          <div className="flex flex-wrap lg:flex-col items-start lg:items-end gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">
              <FileSpreadsheet className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>{icfLabel}</span>
            </span>

            {siconfiDetalhes?.populacao && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-mono tabular-nums">
                <Users className="w-3.5 h-3.5 text-slate-500" />
                <span>{Number(siconfiDetalhes.populacao).toLocaleString('pt-BR')} hab.</span>
              </span>
            )}

            {ente.capagRebaixada && ente.capagRebaixada.toLowerCase() !== 'não' && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-rose-100 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-300">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>CAPAG Rebaixada: {ente.capagRebaixada}</span>
              </span>
            )}
          </div>
        </div>

        {/* Alternativas caso existam cidades homônimas */}
        {alternativas.length > 0 && onSelecionarAlternativa && (
          <div className="mt-3 pt-3 border-t border-slate-200/70 dark:border-slate-700/70 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500 dark:text-slate-400 font-medium">
              Há outros municípios com nome semelhante:
            </span>
            {alternativas.map(alt => (
              <button
                key={alt.codigoIbge}
                type="button"
                onClick={() => onSelecionarAlternativa(alt)}
                className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer transition-colors"
              >
                {alt.nome} — {alt.uf} ({alt.capag})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Os 3 Indicadores Oficiais da CAPAG */}
      <div className="p-5 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Indicador 1: Endividamento */}
          <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                <Scale className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <span>1. Endividamento</span>
              </div>
              <span
                className={`px-2 py-0.5 text-xs font-black rounded border ${badgeCorNotaIndicador(ente.nota1)}`}
              >
                Nota {ente.nota1 || 'n.d.'}
              </span>
            </div>
            <div className="text-xl font-black font-mono tabular-nums text-slate-900 dark:text-white">
              {formatarPercentualIndicadorCapag(ente.indicador1)}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              <strong>Dívida Consolidada / Receita Corrente Líquida.</strong>
              <br />
              Nota A: até 60% • Nota B: 60% a 120% • Nota C: acima de 120%.
            </p>
          </div>

          {/* Indicador 2: Poupança Corrente */}
          <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                <TrendingDown className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>2. Poupança Corrente</span>
              </div>
              <span
                className={`px-2 py-0.5 text-xs font-black rounded border ${badgeCorNotaIndicador(ente.nota2)}`}
              >
                Nota {ente.nota2 || 'n.d.'}
              </span>
            </div>
            <div className="text-xl font-black font-mono tabular-nums text-slate-900 dark:text-white">
              {formatarPercentualIndicadorCapag(ente.indicador2)}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              <strong>Despesas Correntes / Receitas Correntes.</strong>
              <br />
              Acima de 95% (Nota C) indica orçamento engessado e sobra pouca verba livre.
            </p>
          </div>

          {/* Indicador 3: Liquidez Relativa */}
          <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                <Wallet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>3. Liquidez em Caixa</span>
              </div>
              <span
                className={`px-2 py-0.5 text-xs font-black rounded border ${badgeCorNotaIndicador(ente.nota3)}`}
              >
                Nota {ente.nota3 || 'n.d.'}
              </span>
            </div>
            <div className="text-xl font-black font-mono tabular-nums text-slate-900 dark:text-white">
              {formatarPercentualIndicadorCapag(ente.indicador3)}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              <strong>Disponibilidade de Caixa Líquida / RCL.</strong>
              <br />
              Valor negativo mostra que os restos a pagar superam o dinheiro em caixa.
              {ente.indicador3Antigo !== null && ente.indicador3Antigo !== undefined && (
                <span className="block mt-0.5 text-slate-400">
                  Índice Obrigações/Caixa (metodologia anterior):{' '}
                  {formatarPercentualIndicadorCapag(ente.indicador3Antigo)}
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Linha 2: Obrigação SICONFI + Histórico CRM + Observação */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Transparência e Obrigações SICONFI */}
          <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <Landmark className="w-3.5 h-3.5 text-[#0F2C59] dark:text-blue-400" />
                <span>Prestação de Contas (SICONFI / Tesouro Nacional)</span>
              </h4>
              {ente.esfera === 'M' && (
                <a
                  href={`https://siconfi.tesouro.gov.br/siconfi/pages/public/conteudo/conteudo.jsf?id=12503`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                >
                  <span>Portal SICONFI</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Publicou RGF</div>
                <div className="font-bold mt-0.5 flex items-center gap-1 text-slate-900 dark:text-white">
                  {ente.publicouRgf === 'Sim' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-rose-500" />
                  )}
                  <span>{ente.publicouRgf || 'n.d.'}</span>
                </div>
              </div>

              <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Publicou RREO</div>
                <div className="font-bold mt-0.5 flex items-center gap-1 text-slate-900 dark:text-white">
                  {ente.publicouRreo === 'Sim' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-rose-500" />
                  )}
                  <span>{ente.publicouRreo || 'n.d.'}</span>
                </div>
              </div>

              <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Balanço (DCA)</div>
                <div className="font-bold mt-0.5 flex items-center gap-1 text-slate-900 dark:text-white">
                  {ente.possuiDcaAtual === 'Sim' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5 text-amber-500" />
                  )}
                  <span>{ente.possuiDcaAtual || 'n.d.'}</span>
                </div>
              </div>
            </div>

            {ente.observacao && (
              <div className="p-2.5 rounded bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200">
                <strong>Observação STN:</strong> {ente.observacao}
              </div>
            )}

            {/* Entregas em tempo real da API Data Lake do SICONFI */}
            {ente.esfera === 'M' && (
              <div className="pt-1">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                  <span>Últimas remessas fiscais no Data Lake SICONFI</span>
                  {carregandoSiconfi && <Loader2 className="w-3 h-3 animate-spin text-blue-600" />}
                </div>
                {siconfiDetalhes && siconfiDetalhes.entregasRecentes.length > 0 ? (
                  <div className="max-h-36 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded">
                    {siconfiDetalhes.entregasRecentes.map((ent, idx) => (
                      <div
                        key={`${ent.entregavel}-${ent.exercicio}-${ent.periodo}-${idx}`}
                        className="px-2.5 py-1.5 text-[11px] flex items-center justify-between gap-2 bg-slate-50/50 dark:bg-slate-900/40"
                      >
                        <div className="min-w-0 truncate">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {ent.entregavel}
                          </span>{' '}
                          <span className="text-slate-500 dark:text-slate-400">
                            ({ent.exercicio} • P{ent.periodo})
                          </span>
                        </div>
                        <span className="font-mono text-[10px] text-slate-500 shrink-0">
                          {ent.dataStatus
                            ? new Date(ent.dataStatus).toLocaleDateString('pt-BR')
                            : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : !carregandoSiconfi ? (
                  <p className="text-[11px] text-slate-400">
                    Consulta complementar em tempo real indisponível no momento para este ente.
                  </p>
                ) : null}
              </div>
            )}
          </div>

          {/* Cruzamento com Histórico do CRM */}
          <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-[#0F2C59] dark:text-blue-400" />
              <span>Seu Histórico com Este Órgão no CRM</span>
            </h4>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Licitações no CRM</div>
                <div className="text-base font-black text-slate-900 dark:text-white mt-0.5 font-mono tabular-nums">
                  {resumoCrm.totalLicitacoes}
                  {resumoCrm.homologadas > 0 && (
                    <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 ml-1.5 font-sans">
                      ({resumoCrm.homologadas} homolog.)
                    </span>
                  )}
                </div>
                {resumoCrm.valorPropostasCrm > 0 && (
                  <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
                    {formatarMoeda(resumoCrm.valorPropostasCrm)} em propostas
                  </div>
                )}
              </div>

              <div className="p-3 rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <DollarSign className="w-3 h-3 text-emerald-600" />
                  <span>Cobranças Registradas</span>
                </div>
                <div className="text-base font-black text-slate-900 dark:text-white mt-0.5 font-mono tabular-nums">
                  {resumoCrm.totalCobrancas}
                  {resumoCrm.cobrancasPagas > 0 && (
                    <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 ml-1.5 font-sans">
                      ({resumoCrm.cobrancasPagas} pagas)
                    </span>
                  )}
                </div>
                {(resumoCrm.totalRecebidoCrm > 0 || resumoCrm.totalPendenteCrm > 0) && (
                  <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
                    {resumoCrm.totalPendenteCrm > 0
                      ? `Pendente: ${formatarMoeda(resumoCrm.totalPendenteCrm)}`
                      : `Pago: ${formatarMoeda(resumoCrm.totalRecebidoCrm)}`}
                  </div>
                )}
              </div>
            </div>

            <div className="p-3 rounded-md bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              <strong>Como interpretar a CAPAG na prática:</strong> A nota avalia o risco de crédito
              do município segundo a Portaria MF nº 1.583/2023 (Endividamento, Poupança Corrente e
              Liquidez). Prefeituras <strong>A/A+</strong> e <strong>B/B+</strong> tendem a pagar em
              dia; já em prefeituras <strong>C</strong> ou <strong>D</strong>, exija empenho prévio e
              monitore a ordem cronológica de pagamento (Art. 141 da Lei 14.133/2021).
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
