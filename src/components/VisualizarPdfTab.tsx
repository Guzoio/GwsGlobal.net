import React, { useState, useEffect, useRef } from 'react';
import { FileText, Building2, Printer, Sliders, Calendar, Clock, ShieldCheck, MapPin, Image as ImageIcon, FolderOpen, PlusCircle, ChevronDown, Check, Search } from 'lucide-react';
import { Licitacao, ItemLicitacao, PapelTimbradoConfig } from '../types';
import { formatarMoeda, valorPorExtensoPtBr, formatarDataExtensoPtBr, converterParaFormatoInputDate } from '../utils/numberToWordsPtBr';
import { TIMBRADO_PADRAO } from '../utils/storage';
import { extrairBlocosDescricaoFormatada } from '../utils/sanitizarDescricao';
import { LiquidDownloadButton } from './LiquidButtons';

interface VisualizarPdfTabProps {
  licitacao: Licitacao | undefined;
  licitacoes: Licitacao[];
  licitacaoSelecionadaId: number | null;
  onSelecionarLicitacao: (id: number) => void;
  itens: ItemLicitacao[];
  timbrado: PapelTimbradoConfig;
  onGerarPdf: () => void;
  progressoPdf?: number | null;
  onIrParaTimbrado: () => void;
  onSalvarConfig?: (config: PapelTimbradoConfig) => void;
  onAtualizarDataProposta?: (licId: number, novaData: string) => void;
  onNovaLicitacao?: () => void;
}

export const VisualizarPdfTab: React.FC<VisualizarPdfTabProps> = ({
  licitacao,
  licitacoes,
  licitacaoSelecionadaId,
  onSelecionarLicitacao,
  itens,
  timbrado,
  onGerarPdf,
  progressoPdf = null,
  onIrParaTimbrado,
  onSalvarConfig,
  onAtualizarDataProposta,
  onNovaLicitacao,
}) => {
  const [dataEmissaoLocal, setDataEmissaoLocal] = useState<string>(() => {
    return converterParaFormatoInputDate(
      licitacao?.data_proposta || licitacao?.data_cadastro || timbrado.dataEmissao
    );
  });
  const [cidadeLocal, setCidadeLocal] = useState<string>(
    timbrado.cidadeEmissao || 'Timóteo - MG'
  );

  const [menuLicitacoesAberto, setMenuLicitacoesAberto] = useState(false);
  const [buscaLicitacao, setBuscaLicitacao] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (licitacao) {
      setDataEmissaoLocal(
        converterParaFormatoInputDate(
          licitacao.data_proposta || licitacao.data_cadastro || timbrado.dataEmissao
        )
      );
    }
  }, [licitacao?.id, licitacao?.data_proposta, licitacao?.data_cadastro, timbrado.dataEmissao]);

  useEffect(() => {
    if (!menuLicitacoesAberto) return;

    const handleClickFora = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setMenuLicitacoesAberto(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuLicitacoesAberto(false);
      }
    };

    document.addEventListener('mousedown', handleClickFora);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickFora);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menuLicitacoesAberto]);

  const licitacoesFiltradas = licitacoes.filter(lic => {
    const termo = buscaLicitacao.trim().toLowerCase();
    if (!termo) return true;
    const texto = `${lic.id} ${lic.processo_pregao} ${lic.orgao} ${lic.modalidade} ${lic.responsavel || ''}`.toLowerCase();
    return texto.includes(termo);
  });

  const itensDaLic = licitacao
    ? itens.filter(i => Number(i.licitacao_id) === Number(licitacao.id) && i.selecionado !== false).sort((a, b) => a.num_item - b.num_item)
    : [];

  const todosItensDaLic = licitacao
    ? itens.filter(i => Number(i.licitacao_id) === Number(licitacao.id)).sort((a, b) => a.num_item - b.num_item)
    : [];

  const totalGeral = itensDaLic.reduce((acc, it) => acc + (it.valor_total || it.quantidade * it.valor_unitario), 0);
  const totalFormatado = formatarMoeda(totalGeral);
  const extenso = valorPorExtensoPtBr(totalGeral);

  // Dados da GWS GLOBAL LIMITADA
  const razaoSocial = timbrado.razaoSocial || TIMBRADO_PADRAO.razaoSocial;
  const cnpj = timbrado.cnpj || TIMBRADO_PADRAO.cnpj;
  const inscricaoEstadual = timbrado.inscricaoEstadual || TIMBRADO_PADRAO.inscricaoEstadual;
  const endereco = timbrado.endereco || TIMBRADO_PADRAO.endereco;
  const telefone = timbrado.telefone || TIMBRADO_PADRAO.telefone;
  const email = timbrado.email || TIMBRADO_PADRAO.email;
  const banco = timbrado.banco || TIMBRADO_PADRAO.banco;
  const agencia = timbrado.agencia || TIMBRADO_PADRAO.agencia;
  const contaCorrente = timbrado.contaCorrente || TIMBRADO_PADRAO.contaCorrente;

  const nomeRep = timbrado.nomeRepresentante || TIMBRADO_PADRAO.nomeRepresentante;
  const rgRep = timbrado.rgRepresentante || TIMBRADO_PADRAO.rgRepresentante;
  const cpfRep = timbrado.cpfRepresentante || TIMBRADO_PADRAO.cpfRepresentante;
  const endRep = timbrado.enderecoRepresentante || TIMBRADO_PADRAO.enderecoRepresentante;

  const nomeRep2 = timbrado.nomeRepresentante2?.trim() || '';
  const rgRep2 = timbrado.rgRepresentante2?.trim() || '';
  const cpfRep2 = timbrado.cpfRepresentante2?.trim() || '';
  const endRep2 = timbrado.enderecoRepresentante2?.trim() || endereco;

  // Prazos, Declaração Trabalhista & Data de Emissão
  const prazoEntrega = timbrado.prazoEntrega || 'Conforme Aviso de Dispensa Eletrônica e Termo de Referência.';
  const prazoValidade = timbrado.prazoValidade || '90 Dias';
  const declaracaoTrab = timbrado.declaracaoTrabalhista || 'Declaro que a proposta apresentada compreende a integralidade dos custos para atendimento dos direitos trabalhistas assegurados na Constituição Federal, nas leis trabalhistas, nas normas infralegais, nas convenções coletivas de trabalho e nos termos de ajustamento de conduta vigentes na data de entrega das propostas.';

  const handleAlterarData = (novaData: string) => {
    setDataEmissaoLocal(novaData);
    if (licitacao && onAtualizarDataProposta) {
      onAtualizarDataProposta(licitacao.id, novaData);
    }
  };

  const dataFormatadaTexto = formatarDataExtensoPtBr(dataEmissaoLocal, cidadeLocal);

  const renderDescricaoFormatada = (texto: string) => {
    const blocos = extrairBlocosDescricaoFormatada(texto);
    if (blocos.length === 0) return null;

    return (
      <div className="space-y-2">
        {blocos.map((bloco, idx) => {
          if (bloco.tipo === 'vazio') {
            return <div key={idx} className="h-1.5" />;
          }

          return (
            <div key={idx} className="flex items-start gap-2.5 text-[12pt] text-slate-800 leading-relaxed font-sans">
              {bloco.tipo === 'topico' ? (
                bloco.marcador && /^\d+[\.\)]$/.test(bloco.marcador) ? (
                  <span className="font-bold text-[#0F2C59] text-[12pt] shrink-0 font-mono mt-0.5">
                    {bloco.marcador}
                  </span>
                ) : (
                  <span className="w-2 h-2 rounded-full bg-[#0F2C59] mt-2 shrink-0" />
                )
              ) : null}

              <div className="flex-1 text-slate-700">
                {bloco.runs.map((run, rIdx) => {
                  const classes = [
                    run.bold ? 'font-bold' : '',
                    run.italic ? 'italic' : '',
                    run.underline ? 'underline underline-offset-2' : '',
                    run.isRotuloDestaque ? 'text-[#0F2C59]' : 'text-slate-700',
                  ]
                    .filter(Boolean)
                    .join(' ');

                  return (
                    <span key={rIdx} className={classes}>
                      {run.text}
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* QUADRINHO DE SELEÇÃO DE LICITAÇÃO SALVA */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-[#0F2C59] text-white flex items-center justify-center shrink-0">
              <FolderOpen className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-tight flex items-center gap-2">
                Selecionar Licitação Salva para Visualizar PDF
                <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 font-mono tabular-nums">
                  {licitacoes.length} no histórico
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Escolha a licitação desejada para carregar a proposta completa com seus itens e catálogo correspondentes
              </p>
            </div>
          </div>

          {onNovaLicitacao && (
            <button
              onClick={onNovaLicitacao}
              className="text-xs font-semibold text-[#0F2C59] dark:text-blue-400 hover:underline flex items-center gap-1 self-start sm:self-auto cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5 text-amber-500" />
              Cadastrar Nova
            </button>
          )}
        </div>

        {licitacoes.length === 0 ? (
          <div className="text-center py-4 text-xs text-slate-500 dark:text-slate-400">
            Nenhuma licitação cadastrada ainda. Cadastre uma nova licitação para gerar propostas.
          </div>
        ) : (
          <div className="space-y-3">
            <div ref={dropdownRef} className="relative">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wide">
                Licitação em Exibição:
              </label>

              <button
                type="button"
                onClick={() => setMenuLicitacoesAberto(prev => !prev)}
                aria-haspopup="listbox"
                aria-expanded={menuLicitacoesAberto}
                className={`w-full flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-900/60 hover:bg-white dark:hover:bg-slate-900 border rounded-md px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                  menuLicitacoesAberto
                    ? 'border-[#0F2C59] dark:border-blue-500 ring-2 ring-[#0F2C59]/10 dark:ring-blue-500/20 bg-white dark:bg-slate-900'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                {licitacao ? (
                  <div className="min-w-0 flex items-center gap-2.5 flex-wrap">
                    <span className="text-[11px] font-mono font-bold tabular-nums px-1.5 py-0.5 rounded bg-[#0F2C59] dark:bg-blue-600 text-white shrink-0">
                      #{licitacao.id}
                    </span>
                    <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                      {licitacao.processo_pregao}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {licitacao.orgao}
                    </span>
                  </div>
                ) : (
                  <span className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
                    Selecione uma licitação...
                  </span>
                )}
                <ChevronDown
                  className={`w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 transition-transform duration-150 ${
                    menuLicitacoesAberto ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {menuLicitacoesAberto && (
                <div
                  role="listbox"
                  className="absolute left-0 right-0 mt-1.5 z-40 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl overflow-hidden"
                >
                  {licitacoes.length > 5 && (
                    <div className="p-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={buscaLicitacao}
                          onChange={e => setBuscaLicitacao(e.target.value)}
                          placeholder="Buscar por ID, processo, órgão ou responsável..."
                          className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500"
                        />
                      </div>
                    </div>
                  )}

                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
                    {licitacoesFiltradas.length === 0 ? (
                      <div className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                        Nenhuma licitação encontrada para "{buscaLicitacao}".
                      </div>
                    ) : (
                      licitacoesFiltradas.map(lic => {
                        const countItens = itens.filter(i => Number(i.licitacao_id) === Number(lic.id)).length;
                        const selecionada = Number(lic.id) === Number(licitacao?.id);
                        return (
                          <button
                            key={lic.id}
                            type="button"
                            role="option"
                            aria-selected={selecionada}
                            onClick={() => {
                              onSelecionarLicitacao(lic.id);
                              setMenuLicitacoesAberto(false);
                              setBuscaLicitacao('');
                            }}
                            className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                              selecionada
                                ? 'bg-[#0F2C59]/8 dark:bg-blue-600/20'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                            }`}
                          >
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className={`text-[10px] font-mono font-bold tabular-nums px-1.5 py-0.5 rounded shrink-0 ${
                                    selecionada
                                      ? 'bg-[#0F2C59] dark:bg-blue-600 text-white'
                                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                                  }`}
                                >
                                  #{lic.id}
                                </span>
                                <span className="text-xs font-bold text-slate-900 dark:text-white shrink-0">
                                  {lic.processo_pregao}
                                </span>
                                <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                  {lic.orgao}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 flex-wrap pl-0.5">
                                <span>{lic.modalidade}</span>
                                <span className="text-slate-300 dark:text-slate-600">•</span>
                                <span className="font-mono tabular-nums">{countItens} produto(s)</span>
                                <span className="text-slate-300 dark:text-slate-600">•</span>
                                <span className="truncate">Resp: {lic.responsavel || 'Gustavo'}</span>
                              </div>
                            </div>

                            {selecionada && (
                              <Check className="w-4 h-4 text-[#0F2C59] dark:text-blue-400 shrink-0" />
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Detalhes Rápidos da Licitação Selecionada */}
            {licitacao && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                <div className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-md p-2.5">
                  <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block uppercase">Modalidade</span>
                  <span className="text-xs font-bold text-[#0F2C59] dark:text-blue-400 truncate block mt-0.5">{licitacao.modalidade}</span>
                </div>
                <div className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-md p-2.5">
                  <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block uppercase">Produtos no Anexo</span>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block mt-0.5 font-mono tabular-nums">{itensDaLic.length} produto(s)</span>
                </div>
                <div className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-md p-2.5">
                  <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block uppercase">Total Cotado</span>
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 block mt-0.5 font-mono tabular-nums">{totalFormatado}</span>
                </div>
                <div className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-md p-2.5">
                  <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block uppercase">Quem Fez (Resp.)</span>
                  <span className="text-xs font-bold text-[#0F2C59] dark:text-blue-400 block mt-0.5 truncate">
                    👤 {licitacao.responsavel || 'Gustavo'}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {!licitacao ? (
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-12 text-center text-slate-500 dark:text-slate-400">
          <Building2 className="w-10 h-10 mx-auto mb-2 text-slate-300 dark:text-slate-600" />
          <h3 className="text-sm font-semibold text-slate-800 dark:text-white">Nenhuma licitação selecionada</h3>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Selecione uma licitação na caixa acima para visualizar a proposta.</p>
        </div>
      ) : (
        <>
          {/* Banner de Ações do Documento */}
          <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
                Documento Pronto para Emissão
              </span>
              <h2 className="text-base font-bold text-slate-900 dark:text-white mt-1.5">
                {licitacao.modalidade} — {licitacao.processo_pregao}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {licitacao.orgao} • {itensDaLic.length} produto(s) cadastrado(s)
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
              <button
                onClick={onIrParaTimbrado}
                className="px-3.5 py-2.5 sm:py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sliders className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                Configurar Timbrado
              </button>
              <LiquidDownloadButton
                onClick={onGerarPdf}
                progresso={progressoPdf}
                label="BAIXAR PDF"
                className="py-2.5 sm:py-2"
                title="Gerar e baixar proposta comercial em PDF"
              />
            </div>
          </div>

          {/* Aviso se houver itens desmarcados na proposta */}
          {todosItensDaLic.length > itensDaLic.length && (
            <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-lg p-3.5 flex items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
              <div className="flex items-center gap-2">
                <span className="font-bold text-amber-700 dark:text-amber-400">⚠️ Itens Ocultos do PDF:</span>
                <span>
                  Esta licitação possui <strong>{todosItensDaLic.length} produtos cadastrados</strong>, mas apenas <strong>{itensDaLic.length} estão com o quadrinho marcado</strong> para o PDF oficial ({todosItensDaLic.length - itensDaLic.length} item(ns) desmarcado(s) na aba Montar Proposta).
                </span>
              </div>
            </div>
          )}

          {/* Barra de Ajuste Rápido da Data de Emissão do Documento */}
          <div className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#0F2C59] dark:text-blue-400" />
              <span className="font-semibold text-slate-800 dark:text-slate-200">Data da Emissão no Documento:</span>
              <input
                type="date"
                value={dataEmissaoLocal}
                onChange={e => handleAlterarData(e.target.value)}
                className="px-2.5 py-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md font-mono text-xs font-semibold text-slate-900 dark:text-white cursor-pointer focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500"
              />
              <button
                onClick={() => handleAlterarData(new Date().toISOString().split('T')[0])}
                className="text-[11px] text-[#0F2C59] dark:text-blue-400 hover:underline font-semibold cursor-pointer"
              >
                Hoje
              </button>
            </div>

            <div className="text-slate-600 dark:text-slate-400 text-[11px] font-medium flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              <span>Extenso no PDF:</span>
              <span className="font-bold text-slate-900 dark:text-white">{dataFormatadaTexto}</span>
            </div>
          </div>

          {/* Simulated A4 Page (Padrão Oficial: Arial Tamanho 12) */}
          <div
            className="bg-white border border-slate-300 rounded-md overflow-x-auto manter-branco"
            style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
          >
            {/* CABEÇALHO GRÁFICO (se houver imagem) */}
            {timbrado.cabecalhoImagem && (
              <div className="px-4 sm:px-8 pt-4 pb-2 border-b border-slate-100 flex justify-center bg-slate-50/50">
                <img
                  src={timbrado.cabecalhoImagem}
                  alt="Cabeçalho Timbrado"
                  className="max-h-24 object-contain"
                />
              </div>
            )}

            {/* PÁGINA 1: QUADRO INSTITUCIONAL, PROPOSTA COMERCIAL & ASSINATURA */}
            <div className="p-4 sm:p-12 space-y-5 text-slate-950">
              {/* Topo do Processo Dinâmico (Arial 12pt) */}
              <div>
                <p className="text-[11pt] sm:text-[12pt] text-slate-900 leading-tight">
                  {licitacao.modalidade} <span className="font-extrabold font-mono">{licitacao.processo_pregao}</span>
                </p>
                <p className="text-[11pt] sm:text-[12pt] text-slate-900 leading-tight mt-1.5">
                  Processo / Órgão: <span className="font-extrabold font-mono">{licitacao.orgao}</span>
                </p>
              </div>

              {/* TABELA COM BORDAS PRETAS */}
              <div className="border-t border-b border-black text-[9.5pt] sm:text-[10.5pt] divide-y divide-black">
                <div className="py-1 px-1 flex gap-2">
                  <span className="font-bold text-black w-28 sm:w-36 shrink-0 uppercase tracking-tight">RAZÃO SOCIAL:</span>
                  <span className="font-bold text-black min-w-0 break-words">{razaoSocial}</span>
                </div>
                <div className="py-1 px-1 flex gap-2">
                  <span className="font-bold text-black w-28 sm:w-36 shrink-0 uppercase tracking-tight">CNPJ:</span>
                  <span className="font-mono text-black min-w-0 break-all">{cnpj}</span>
                </div>
                <div className="py-1 px-1 flex gap-2">
                  <span className="font-bold text-black w-32 sm:w-48 shrink-0 uppercase tracking-tight">INSCRIÇÃO ESTADUAL</span>
                  <span className="font-mono text-black min-w-0 break-all">{inscricaoEstadual}</span>
                </div>
                <div className="py-1 px-1 flex gap-2">
                  <span className="font-bold text-black w-28 sm:w-36 shrink-0 uppercase tracking-tight">ENDEREÇO:</span>
                  <span className="text-black min-w-0 break-words">{endereco}</span>
                </div>
                <div className="py-1 px-1 flex gap-2">
                  <span className="font-bold text-black w-28 sm:w-36 shrink-0 uppercase tracking-tight">TELEFONE:</span>
                  <span className="font-mono text-black min-w-0 break-all">{telefone}</span>
                </div>
                <div className="py-1 px-1 flex gap-2">
                  <span className="font-bold text-black w-28 sm:w-36 shrink-0 uppercase tracking-tight">EMAIL:</span>
                  <span className="font-mono text-black lowercase min-w-0 break-all">{email}</span>
                </div>
                <div className="py-1 px-1 flex gap-2">
                  <span className="font-bold text-black w-28 sm:w-36 shrink-0 uppercase tracking-tight">BANCO (NOME/Nº):</span>
                  <span className="text-black min-w-0 break-words">{banco}</span>
                </div>
                <div className="py-1 px-1 flex gap-2">
                  <span className="font-bold text-black w-28 sm:w-36 shrink-0 uppercase tracking-tight">AGÊNCIA Nº:</span>
                  <span className="font-mono text-black min-w-0 break-all">{agencia}</span>
                </div>
                <div className="py-1 px-1 flex">
                  <span className="font-bold text-black w-48 uppercase tracking-tight">CONTA CORRENTE Nº:</span>
                  <span className="font-mono text-black">{contaCorrente}</span>
                </div>
              </div>

              {/* TEXTO DE ABERTURA / QUALIFICAÇÃO DO REPRESENTANTE LEGAL (Arial 12pt) */}
              {nomeRep2 ? (
                <div className="text-[12pt] leading-relaxed text-black text-justify">
                  A empresa <span className="font-bold">{razaoSocial}</span>, inscrita no CNPJ sob o nº{' '}
                  <span className="font-mono">{cnpj}</span>, sediada na {endereco}, neste ato representada por seus representantes legais,{' '}
                  <span className="font-bold">{nomeRep}</span>, portador(a) do documento de identidade RG nº{' '}
                  <span className="font-mono">{rgRep}</span>, inscrito(a) no CPF nº{' '}
                  <span className="font-mono">{cpfRep}</span>, residente e domiciliado na {endRep}, e{' '}
                  <span className="font-bold">{nomeRep2}</span>, portador(a) do documento de identidade RG nº{' '}
                  <span className="font-mono">{rgRep2 || '---'}</span>, inscrito(a) no CPF nº{' '}
                  <span className="font-mono">{cpfRep2 || '---'}</span>, residente e domiciliado na {endRep2},
                  vêm apresentar Proposta Comercial para a participação no processo indicado acima, conforme abaixo discriminado:
                </div>
              ) : (
                <div className="text-[12pt] leading-relaxed text-black text-justify">
                  A empresa <span className="font-bold">{razaoSocial}</span>, inscrita no CNPJ sob o nº{' '}
                  <span className="font-mono">{cnpj}</span>, sediada na {endereco}, neste ato representado(a) por{' '}
                  <span className="font-bold">{nomeRep}</span>, portador(a) do documento de identidade RG nº{' '}
                  <span className="font-mono">{rgRep}</span>, inscrito(a) no CPF nº{' '}
                  <span className="font-mono">{cpfRep}</span>, residente e domiciliado na {endRep},
                  vem apresentar Proposta Comercial para a participação no processo indicado acima, conforme abaixo discriminado:
                </div>
              )}

              {/* TABELA DE PROPOSTA COMERCIAL DE PREÇOS */}
              <div className="pt-2 relative">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-2 border-b border-slate-300 pb-1">
                  Tabela de Itens e Proposta Comercial de Preços
                </h4>

                {itensDaLic.length === 0 ? (
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded text-center text-xs text-slate-500">
                    Nenhum item adicionado ainda nesta licitação. Vá na aba "Montar Proposta & Catálogo" para adicionar produtos.
                  </div>
                ) : (
                  <div className="relative border border-slate-300 rounded overflow-hidden">
                    <table className="w-full text-xs">
                      <thead className="bg-[#0F2C59] text-white font-bold text-[11px]">
                        <tr>
                          <th className="py-2 px-2 text-center w-12">ITEM</th>
                          <th className="py-2 px-3 text-left">DESCRIÇÃO DOS PRODUTOS</th>
                          <th className="py-2 px-2 text-left w-24">MARCA</th>
                          <th className="py-2 px-2 text-center w-14">QTD</th>
                          <th className="py-2 px-2 text-right w-24">VALOR UNIT.</th>
                          <th className="py-2 px-3 text-right w-28">VALOR TOTAL</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {itensDaLic.map(it => {
                          const totalItem = it.valor_total || it.quantidade * it.valor_unitario;
                          return (
                            <tr key={it.id} className="hover:bg-slate-50">
                              <td className="py-2 px-2 text-center font-mono font-bold text-slate-900">
                                {it.num_item}
                              </td>
                              <td className="py-2 px-3 text-slate-800">
                                <p className="font-semibold text-xs">{it.descricao_curta}</p>
                              </td>
                              <td className="py-2 px-2 font-medium text-slate-700">
                                {it.marca}
                              </td>
                              <td className="py-2 px-2 text-center font-mono font-semibold text-slate-900">
                                {Math.round(it.quantidade).toLocaleString('pt-BR')}
                              </td>
                              <td className="py-2 px-2 text-right font-mono text-slate-800">
                                {formatarMoeda(it.valor_unitario)}
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-bold text-[#0F2C59]">
                                {formatarMoeda(totalItem)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Linha Totalizador Oficial */}
                {itensDaLic.length > 0 && (
                  <div className="mt-3 bg-slate-100 border border-slate-300 rounded p-3 text-right">
                    <div className="text-xs text-slate-600">
                      VALOR TOTAL DA PROPOSTA:{' '}
                      <span className="text-sm font-extrabold text-[#0F2C59] font-mono">
                        {totalFormatado}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 italic mt-0.5">
                      ({extenso})
                    </div>
                  </div>
                )}
              </div>

              {/* CONDIÇÕES, DECLARAÇÃO TRABALHISTA E DATA DE EMISSÃO (Arial 12pt) */}
              <div className="pt-3 space-y-2.5 text-[12pt] text-black">
                <p>
                  <span className="font-bold uppercase tracking-tight">PRAZO DE ENTREGA:</span>{' '}
                  <span>{prazoEntrega}</span>
                </p>

                <p>
                  <span className="font-bold uppercase tracking-tight">PRAZO DE VALIDADE DA PROPOSTA:</span>{' '}
                  <span className="font-bold">{prazoValidade}</span>
                </p>

                <p className="text-justify leading-relaxed text-[11.5pt]">
                  <span className="font-bold uppercase tracking-tight">DECLARAÇÃO:</span>{' '}
                  {declaracaoTrab}
                </p>

                {/* Data e Cidade */}
                <p className="pt-2 font-bold text-center text-[12pt]">
                  {dataFormatadaTexto}
                </p>
              </div>

              {/* BLOCO DE ASSINATURA DO REPRESENTANTE (OU DUPLA SE HOUVER 2) */}
              {nomeRep2 ? (
                <div className="pt-6 pb-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 max-w-2xl mx-auto text-center">
                    {/* 1º Representante */}
                    <div className="flex flex-col items-center">
                      {timbrado.assinaturaImagem ? (
                        <div className="flex justify-center mb-1 h-20 items-end">
                          <img
                            src={timbrado.assinaturaImagem}
                            alt="Assinatura 1"
                            className="max-h-20 max-w-[240px] object-contain drop-shadow-2xs"
                          />
                        </div>
                      ) : (
                        <div className="h-12" />
                      )}
                      <div className="w-full max-w-[260px] border-t border-slate-900 pt-1.5">
                        <p className="font-bold text-slate-900 text-xs uppercase">{razaoSocial}</p>
                        <p className="text-slate-700 text-[11px] font-medium">{nomeRep}</p>
                        <p className="text-slate-500 text-[10px] font-mono">Representante Legal • CPF: {cpfRep}</p>
                      </div>
                    </div>

                    {/* 2º Representante */}
                    <div className="flex flex-col items-center">
                      {timbrado.assinaturaImagem2 ? (
                        <div className="flex justify-center mb-1 h-20 items-end">
                          <img
                            src={timbrado.assinaturaImagem2}
                            alt="Assinatura 2"
                            className="max-h-20 max-w-[240px] object-contain drop-shadow-2xs"
                          />
                        </div>
                      ) : (
                        <div className="h-12" />
                      )}
                      <div className="w-full max-w-[260px] border-t border-slate-900 pt-1.5">
                        <p className="font-bold text-slate-900 text-xs uppercase">{razaoSocial}</p>
                        <p className="text-slate-700 text-[11px] font-medium">{nomeRep2}</p>
                        <p className="text-slate-500 text-[10px] font-mono">Representante Legal • CPF: {cpfRep2 || cnpj}</p>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="pt-6 pb-2 text-center">
                  {timbrado.assinaturaImagem ? (
                    <div className="flex justify-center mb-1 h-24 items-end">
                      <img
                        src={timbrado.assinaturaImagem}
                        alt="Assinatura"
                        className="max-h-24 max-w-[280px] object-contain drop-shadow-2xs"
                      />
                    </div>
                  ) : (
                    <div className="h-10" />
                  )}
                  <div className="inline-block border-t border-slate-900 pt-2 px-16">
                    <p className="font-bold text-slate-900 text-xs uppercase">{razaoSocial}</p>
                    <p className="text-slate-700 text-[11px] font-medium">{nomeRep} — Representante Legal</p>
                    <p className="text-slate-500 text-[10px] font-mono">CNPJ: {cnpj}</p>
                  </div>
                </div>
              )}
            </div>

            {/* PÁGINAS DO ANEXO - CATÁLOGO E ESPECIFICAÇÕES TÉCNICAS COMPLETAS */}
            {itensDaLic.length > 0 && (
              <div className="border-t-4 border-dashed border-slate-300 p-8 sm:p-12 bg-slate-50/50 space-y-8">
                <div className="text-center border-b border-slate-200 pb-4">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">
                    Anexo Oficial — Documento com Paginação e Altura Livres
                  </span>
                  <h3 className="text-base font-bold text-[#0F2C59] uppercase tracking-wider">
                    Catálogo e Especificações Técnicas dos Produtos
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Documentação fotográfica e descritivo técnico integral em conformidade com o Edital e Termo de Referência (sem corte de texto)
                  </p>
                </div>

                <div className="space-y-6">
                  {itensDaLic.map(it => (
                    <div
                      key={it.id}
                      className="bg-white border border-slate-300 rounded-xl p-5 sm:p-6 shadow-xs flex flex-col gap-4 relative"
                    >
                      {/* Cabeçalho do Item */}
                      <div className="border-b border-slate-100 pb-3 flex items-center gap-3">
                        <span className="bg-[#0F2C59] text-white text-xs font-bold px-3 py-1 rounded shrink-0">
                          ITEM {String(it.num_item).padStart(2, '0')}
                        </span>
                        <h4 className="font-bold text-sm text-slate-900 leading-snug">
                          {it.descricao_curta}
                        </h4>
                      </div>

                      {/* Imagem do Item Centralizada em Cima */}
                      <div className="flex justify-center mt-1 mb-3">
                        <div className="w-64 h-44 sm:w-72 sm:h-48 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-center overflow-hidden p-3 shadow-2xs">
                          {it.caminho_imagem ? (
                            <img
                              src={it.caminho_imagem}
                              alt={it.descricao_curta}
                              className="max-h-full max-w-full object-contain"
                            />
                          ) : (
                            <div className="text-center text-slate-400 text-xs">
                              <ImageIcon className="w-8 h-8 mx-auto mb-1 text-slate-300" />
                              <span>Foto do Produto</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Especificações Técnicas Completas em Baixo */}
                      <div className="space-y-2.5 pt-4 border-t border-slate-100">
                        <div className="text-[11px] font-bold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-[#0F2C59]" />
                          Especificações Técnicas Completas do Item:
                        </div>
                        <div className="p-4 bg-slate-50/80 border border-slate-200 rounded-lg text-xs font-sans shadow-2xs">
                          {renderDescricaoFormatada(it.descricao_tecnica || it.descricao_curta)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* RODAPÉ GRÁFICO (se houver imagem) */}
            {timbrado.rodapeImagem && (
              <div className="px-8 py-3 border-t border-slate-100 flex justify-center bg-slate-50/50">
                <img
                  src={timbrado.rodapeImagem}
                  alt="Rodapé Timbrado"
                  className="max-h-16 object-contain"
                />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
