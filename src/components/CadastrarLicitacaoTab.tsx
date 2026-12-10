import React, { useState, useEffect, useMemo } from 'react';
import { PlusCircle, Building2, Calendar, FileText, MapPin, Globe, AlertTriangle, Check, Pipette } from 'lucide-react';
import { ModalidadeLic, Licitacao, PlataformaLicitacao, CapagEnte } from '../types';
import { ESTADOS_BRASIL_OPCOES, detectarEstado } from '../utils/geoBrasil';
import { encontrarLicitacaoDuplicada } from '../utils/numberToWordsPtBr';
import { consultarCapagEmLoteApi, obterSemaforoCapag } from '../utils/capagHelper';
import { SemaforoTopoResultado } from './SemaforoCapagIndicador';
import {
  CORES_RESPONSAVEIS,
  CorResponsavelId,
  obterCorConfigPorId,
  obterCorTextoContraste,
  obterEstiloCorResponsavel,
  sugerirProximaCorResponsavel,
} from '../utils/responsaveisCores';

interface CadastrarLicitacaoTabProps {
  licitacoes?: Licitacao[];
  onCadastrar: (novaLic: Omit<Licitacao, 'id'>) => number | undefined | void;
  onSucesso?: (idCriado: number) => void;
  responsaveis?: string[];
  coresResponsaveis?: Record<string, string>;
  onAdicionarResponsavel?: (nome: string, corId?: CorResponsavelId) => boolean;
}

const MODALIDADES: ModalidadeLic[] = [
  'Pregão Eletrônico',
  'Dispensa Eletrônica',
  'Concorrência Eletrônica',
  'Leilão Eletrônico',
  'Compra Direta',
];

export const CadastrarLicitacaoTab: React.FC<CadastrarLicitacaoTabProps> = ({
  licitacoes = [],
  onCadastrar,
  onSucesso,
  responsaveis = ['Gustavo', 'Victor'],
  coresResponsaveis = {},
  onAdicionarResponsavel,
}) => {
  const dataHojePadrao = new Date().toLocaleDateString('pt-BR');

  const [orgao, setOrgao] = useState('');
  const [ufSelecionada, setUfSelecionada] = useState<string>('SP');
  const [ufModificadaManualmente, setUfModificadaManualmente] = useState(false);
  const [processo, setProcesso] = useState('');
  const [plataforma, setPlataforma] = useState<PlataformaLicitacao>('BLL');
  const [modalidade, setModalidade] = useState<ModalidadeLic>('Pregão Eletrônico');
  const [dataCadastro, setDataCadastro] = useState(dataHojePadrao);
  const [responsavelSelecionado, setResponsavelSelecionado] = useState<string>(
    responsaveis[0] || 'Gustavo'
  );
  const [isModoOutro, setIsModoOutro] = useState(false);
  const [responsavelCustom, setResponsavelCustom] = useState('');
  const [corNovoResponsavel, setCorNovoResponsavel] = useState<CorResponsavelId>(() =>
    sugerirProximaCorResponsavel(responsaveis, coresResponsaveis)
  );
  const [erro, setErro] = useState('');
  const [capagPreview, setCapagPreview] = useState<CapagEnte | null>(null);
  const [consultandoCapag, setConsultandoCapag] = useState(false);

  // Consulta automática da CAPAG enquanto o usuário digita o órgão/prefeitura
  useEffect(() => {
    const termo = orgao.trim();
    if (termo.length < 4) {
      setCapagPreview(null);
      setConsultandoCapag(false);
      return;
    }

    let ativo = true;
    setConsultandoCapag(true);
    const timer = setTimeout(() => {
      consultarCapagEmLoteApi([
        {
          id: 'preview',
          orgao: termo,
          uf: ufModificadaManualmente ? ufSelecionada : undefined,
        },
      ])
        .then(res => {
          if (!ativo) return;
          const resultado = res.resultados['preview'];
          const encontrado = resultado?.match || null;
          setCapagPreview(encontrado);
          if (encontrado?.uf && !ufModificadaManualmente) {
            setUfSelecionada(encontrado.uf);
          }
        })
        .catch(() => {
          if (ativo) {
            setCapagPreview(null);
          }
        })
        .finally(() => {
          if (ativo) setConsultandoCapag(false);
        });
    }, 260);

    return () => {
      ativo = false;
      clearTimeout(timer);
    };
  }, [orgao, ufSelecionada, ufModificadaManualmente]);

  // Sincroniza se a lista de responsáveis for atualizada externamente
  useEffect(() => {
    if (!isModoOutro && !responsaveis.includes(responsavelSelecionado) && responsaveis.length > 0) {
      setResponsavelSelecionado(responsaveis[0]);
    }
  }, [responsaveis, isModoOutro, responsavelSelecionado]);

  // Verifica em tempo real se já existe licitação com mesmo Órgão, Processo, Modalidade e Data de Cadastro
  const licitacaoDuplicada = useMemo(() => {
    return encontrarLicitacaoDuplicada(licitacoes, {
      orgao,
      processo_pregao: processo,
      modalidade,
      data_cadastro: dataCadastro || dataHojePadrao,
    });
  }, [licitacoes, orgao, processo, modalidade, dataCadastro, dataHojePadrao]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!orgao.trim() || !processo.trim()) {
      setErro('Preencha os campos obrigatórios (PROMOTOR e N° EDITAL).');
      return;
    }

    if (licitacaoDuplicada) {
      setErro(
        `Não é possível cadastrar: esta licitação já foi cadastrada anteriormente (Responsável: ${licitacaoDuplicada.responsavel || 'N/I'} • Data: ${licitacaoDuplicada.data_cadastro} • ${licitacaoDuplicada.plataforma || 'BLL'}).`
      );
      return;
    }

    let responsavelFinal = responsavelSelecionado;
    if (isModoOutro) {
      const nomeDigitado = responsavelCustom.trim();
      if (!nomeDigitado) {
        setErro('Por favor, informe o nome do responsável.');
        return;
      }
      responsavelFinal = nomeDigitado;
      if (onAdicionarResponsavel) {
        onAdicionarResponsavel(nomeDigitado, corNovoResponsavel);
      }
    }

    setErro('');

    const idCriado = onCadastrar({
      orgao: orgao.trim(),
      processo_pregao: processo.trim(),
      plataforma,
      modalidade,
      data_cadastro: dataCadastro || dataHojePadrao,
      responsavel: responsavelFinal,
      uf: ufSelecionada,
    });

    if (!idCriado) {
      return;
    }

    if (onSucesso) {
      onSucesso(idCriado);
    }

    // Reset form
    setOrgao('');
    setProcesso('');
    setPlataforma('BLL');
    setUfSelecionada('SP');
    setUfModificadaManualmente(false);
    setResponsavelCustom('');
    setIsModoOutro(false);
    setCapagPreview(null);
    setConsultandoCapag(false);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Header card */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-6">
        <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
          <div className="p-2 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60">
            <PlusCircle className="w-4 h-4" />
          </div>
          <span>Cadastrar Nova Licitação / Processo</span>
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 ml-10">
          Registre o edital ou órgão licitante para gerenciar itens, calcular totais e emitir a proposta comercial timbrada.
        </p>
      </div>

      {/* Formulário Principal */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-6">
        {(erro || licitacaoDuplicada) && (
          <div className="mb-4 p-3.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 rounded-md text-xs font-semibold text-rose-800 dark:text-rose-200 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div>
                {licitacaoDuplicada
                  ? 'Não é possível cadastrar: essa licitação já foi cadastrada!'
                  : erro}
              </div>
              {licitacaoDuplicada && (
                <div className="text-[11px] font-medium text-rose-700 dark:text-rose-300">
                  Já existe no sistema: <strong>{licitacaoDuplicada.orgao}</strong> • Processo{' '}
                  <strong>{licitacaoDuplicada.processo_pregao}</strong> •{' '}
                  {licitacaoDuplicada.modalidade} • Data {licitacaoDuplicada.data_cadastro} (cadastrada por{' '}
                  <strong>{licitacaoDuplicada.responsavel}</strong>).
                </div>
              )}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Seletor de Plataforma: BLL e BNC */}
          <div className="p-3 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-md">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-slate-600 dark:text-slate-400" />
                Plataforma
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPlataforma('BLL')}
                  className={`px-4 py-2 text-xs font-black rounded-md border flex items-center gap-2 cursor-pointer transition-colors ${
                    plataforma === 'BLL'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:border-emerald-500 hover:text-emerald-700 dark:hover:text-emerald-400'
                  }`}
                  title="Plataforma BLL"
                >
                  <span className={`w-2.5 h-2.5 rounded-full ${plataforma === 'BLL' ? 'bg-white' : 'bg-emerald-500'}`} />
                  <span>BLL</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPlataforma('BNC')}
                  className={`px-4 py-2 text-xs font-black rounded-md border flex items-center gap-2 cursor-pointer transition-colors ${
                    plataforma === 'BNC'
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:border-blue-500 hover:text-blue-700 dark:hover:text-blue-400'
                  }`}
                  title="Plataforma BNC"
                >
                  <span className={`w-2.5 h-2.5 rounded-full ${plataforma === 'BNC' ? 'bg-white' : 'bg-blue-500'}`} />
                  <span>BNC</span>
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <div className="flex items-center justify-between gap-2 mb-1.5 min-w-0">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 shrink-0">
                  PROMOTOR
                </label>
                <SemaforoTopoResultado
                  carregando={consultandoCapag}
                  ente={capagPreview}
                  termoDigitado={orgao}
                />
              </div>
              <div className="relative">
                <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  value={orgao}
                  onChange={e => {
                    const novo = e.target.value;
                    setOrgao(novo);
                    if (!ufModificadaManualmente && novo.trim().length >= 3) {
                      const detectada = detectarEstado(novo);
                      setUfSelecionada(detectada);
                    }
                  }}
                  placeholder="Ex: Prefeitura Municipal de Timóteo / Campinas - SP"
                  className={`w-full pl-10 pr-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border rounded-md text-slate-900 dark:text-white focus:outline-hidden transition-colors ${
                    capagPreview
                      ? obterSemaforoCapag(capagPreview.capag).inputBorderClasses ||
                        'border-slate-200 dark:border-slate-700 focus:border-[#0F2C59] dark:focus:border-blue-500'
                      : 'border-slate-200 dark:border-slate-700 focus:border-[#0F2C59] dark:focus:border-blue-500'
                  }`}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Estado / UF
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-blue-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <select
                  value={ufSelecionada}
                  onChange={e => {
                    setUfSelecionada(e.target.value);
                    setUfModificadaManualmente(true);
                  }}
                  className="w-full pl-9 pr-3 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500 font-bold font-mono cursor-pointer transition-colors"
                >
                  {ESTADOS_BRASIL_OPCOES.map(est => (
                    <option key={est.sigla} value={est.sigla}>
                      {est.nome}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                N° EDITAL
              </label>
              <div className="relative">
                <FileText className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={processo}
                  onChange={e => setProcesso(e.target.value)}
                  placeholder="Ex: Pregão Eletrônico nº 055/2026"
                  className="w-full pl-10 pr-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500 transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Modalidade de Licitação
              </label>
              <select
                value={modalidade}
                onChange={e => setModalidade(e.target.value as ModalidadeLic)}
                className="w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500 cursor-pointer transition-colors"
              >
                {MODALIDADES.map(m => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                DATA DE DISPUTA (DD/MM/AAAA)
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={dataCadastro}
                  onChange={e => setDataCadastro(e.target.value)}
                  placeholder="24/09/2026"
                  className="w-full pl-10 pr-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500 font-mono transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Quem fez a licitação? (Responsável)
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {responsaveis.map(resp => {
                  const selecionado = !isModoOutro && responsavelSelecionado === resp;
                  const estiloCor = obterEstiloCorResponsavel(resp, coresResponsaveis);
                  return (
                    <button
                      key={resp}
                      type="button"
                      onClick={() => {
                        setIsModoOutro(false);
                        setResponsavelSelecionado(resp);
                      }}
                      style={
                        selecionado
                          ? {
                              backgroundColor: estiloCor.swatchHex,
                              borderColor: estiloCor.swatchHex,
                              color: obterCorTextoContraste(estiloCor.swatchHex),
                            }
                          : estiloCor.badgeStyle
                      }
                      className={`py-1.5 px-3 text-xs font-semibold rounded-md border flex items-center gap-1.5 transition-colors cursor-pointer ${
                        selecionado ? 'ring-2 ring-offset-1 ring-slate-400/50 dark:ring-offset-slate-900' : 'gws-resp-badge hover:opacity-90'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0 border border-white/70"
                        style={{ backgroundColor: estiloCor.swatchHex }}
                      />
                      {resp}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => {
                    setCorNovoResponsavel(sugerirProximaCorResponsavel(responsaveis, coresResponsaveis));
                    setIsModoOutro(true);
                  }}
                  className={`py-1.5 px-3 text-xs font-semibold rounded-md border flex items-center gap-1 transition-colors cursor-pointer ${
                    isModoOutro
                      ? 'bg-[#0F2C59] text-white border-[#0F2C59] dark:bg-blue-600 dark:border-blue-600'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  + Outro...
                </button>
              </div>

              {isModoOutro && (
                <div className="mt-2 space-y-2 p-2.5 rounded-md bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                  <input
                    type="text"
                    required
                    autoFocus
                    value={responsavelCustom}
                    onChange={e => setResponsavelCustom(e.target.value)}
                    placeholder="Digite o nome do novo responsável..."
                    className="w-full px-3.5 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500 transition-colors"
                  />
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mr-1">
                      Cor:
                    </span>
                    {CORES_RESPONSAVEIS.map(cor => {
                      const corConfig = obterCorConfigPorId(corNovoResponsavel);
                      const selecionada = corConfig.swatchHex.toUpperCase() === cor.swatchHex.toUpperCase();
                      return (
                        <button
                          key={cor.id}
                          type="button"
                          onClick={() => setCorNovoResponsavel(cor.id)}
                          title={cor.label}
                          style={{ backgroundColor: cor.swatchHex }}
                          className={`w-5 h-5 rounded-full flex items-center justify-center transition-transform cursor-pointer ${
                            selecionada
                              ? 'ring-2 ring-offset-1 ring-slate-900 dark:ring-white dark:ring-offset-slate-900 scale-110'
                              : 'opacity-80 hover:opacity-100'
                          }`}
                        >
                          {selecionada && <Check className="w-3 h-3 text-white stroke-[3]" />}
                        </button>
                      );
                    })}
                    <label
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer transition-colors ml-1"
                      title="Abrir quadro de cor personalizado"
                    >
                      <input
                        type="color"
                        value={obterCorConfigPorId(corNovoResponsavel).swatchHex}
                        onChange={e => setCorNovoResponsavel(e.target.value)}
                        className="w-4.5 h-4.5 p-0 border-0 rounded cursor-pointer bg-transparent shrink-0"
                        aria-label="Quadro de cor personalizado"
                      />
                      <Pipette className="w-3 h-3 text-slate-500 dark:text-slate-300" />
                    </label>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 flex justify-end">
            <button
              type="submit"
              className="px-5 py-2.5 bg-[#0F2C59] hover:bg-[#163C78] dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-bold rounded-md transition-colors cursor-pointer flex items-center gap-2"
            >
              <PlusCircle className="w-4 h-4 text-amber-400" />
              Salvar Licitação
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
