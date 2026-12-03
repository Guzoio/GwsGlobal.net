import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Users,
  X,
  UserPlus,
  PlusCircle,
  AlertTriangle,
  ArrowRightLeft,
  Trash2,
  Check,
  Palette,
  Pipette,
} from 'lucide-react';
import { Licitacao } from '../types';
import {
  CORES_RESPONSAVEIS,
  CorResponsavelId,
  obterCorConfigPorId,
  obterEstiloCorResponsavel,
  sugerirProximaCorResponsavel,
} from '../utils/responsaveisCores';

interface ModalGerenciarResponsaveisProps {
  aberto: boolean;
  onFechar: () => void;
  responsaveis: string[];
  coresResponsaveis: Record<string, string>;
  licitacoes: Licitacao[];
  onAdicionarResponsavel: (nome: string, corId?: CorResponsavelId) => boolean;
  onAtualizarCorResponsavel: (nome: string, corId: CorResponsavelId) => void;
  onExcluirResponsavel: (nome: string, transferirPara?: string) => void;
}

export const ModalGerenciarResponsaveis: React.FC<ModalGerenciarResponsaveisProps> = ({
  aberto,
  onFechar,
  responsaveis,
  coresResponsaveis,
  licitacoes,
  onAdicionarResponsavel,
  onAtualizarCorResponsavel,
  onExcluirResponsavel,
}) => {
  const [novoNome, setNovoNome] = useState('');
  const [corNovoNome, setCorNovoNome] = useState<string>(() =>
    sugerirProximaCorResponsavel(responsaveis, coresResponsaveis)
  );
  const [responsavelParaExcluir, setResponsavelParaExcluir] = useState<string | null>(null);
  const [destinoTransferencia, setDestinoTransferencia] = useState<string>('');
  // Preview imediato enquanto o usuário arrasta dentro do quadro de cores personalizado
  const [previewCores, setPreviewCores] = useState<Record<string, string>>({});
  const debounceTimersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    if (aberto) {
      setCorNovoNome(sugerirProximaCorResponsavel(responsaveis, coresResponsaveis));
      setResponsavelParaExcluir(null);
      setPreviewCores({});
    }
    return () => {
      Object.values(debounceTimersRef.current).forEach(t => window.clearTimeout(t));
      debounceTimersRef.current = {};
    };
  }, [aberto]);

  useEffect(() => {
    if (!aberto) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onFechar();
        setResponsavelParaExcluir(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [aberto, onFechar]);

  const contagemPorResponsavel = useMemo(() => {
    const mapa: Record<string, number> = {};
    for (const r of responsaveis) {
      mapa[r] = 0;
    }
    for (const lic of licitacoes) {
      const rLic = (lic.responsavel || 'Gustavo').trim();
      const match = responsaveis.find(r => r.toLowerCase() === rLic.toLowerCase());
      const chave = match || rLic;
      mapa[chave] = (mapa[chave] || 0) + 1;
    }
    return mapa;
  }, [responsaveis, licitacoes]);

  if (!aberto) return null;

  const corSelecionadaConfig = obterCorConfigPorId(corNovoNome);

  const handleAlterarCorComQuadro = (nome: string, novoHex: string) => {
    setPreviewCores(prev => ({ ...prev, [nome]: novoHex }));
    if (debounceTimersRef.current[nome]) {
      window.clearTimeout(debounceTimersRef.current[nome]);
    }
    debounceTimersRef.current[nome] = window.setTimeout(() => {
      onAtualizarCorResponsavel(nome, novoHex);
      setPreviewCores(prev => {
        const copia = { ...prev };
        delete copia[nome];
        return copia;
      });
    }, 320);
  };

  const handleSelecionarPreset = (nome: string, presetId: string) => {
    if (debounceTimersRef.current[nome]) {
      window.clearTimeout(debounceTimersRef.current[nome]);
      delete debounceTimersRef.current[nome];
    }
    setPreviewCores(prev => {
      const copia = { ...prev };
      delete copia[nome];
      return copia;
    });
    onAtualizarCorResponsavel(nome, presetId);
  };

  const handleAdicionar = (e: React.FormEvent) => {
    e.preventDefault();
    const nomeTrim = novoNome.trim();
    if (!nomeTrim) return;
    const ok = onAdicionarResponsavel(nomeTrim, corNovoNome);
    if (ok) {
      setNovoNome('');
      const proximaLista = [...responsaveis, nomeTrim];
      const proximoMapa = {
        ...coresResponsaveis,
        [nomeTrim.toLowerCase()]: corNovoNome,
      };
      setCorNovoNome(sugerirProximaCorResponsavel(proximaLista, proximoMapa));
    }
  };

  const iniciarExclusao = (nome: string) => {
    setResponsavelParaExcluir(nome);
    const outros = responsaveis.filter(r => r !== nome);
    setDestinoTransferencia(outros[0] || 'Gustavo');
  };

  const confirmarExclusao = () => {
    if (!responsavelParaExcluir) return;
    onExcluirResponsavel(responsavelParaExcluir, destinoTransferencia);
    setResponsavelParaExcluir(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
      onClick={() => {
        onFechar();
        setResponsavelParaExcluir(null);
      }}
    >
      <div
        className="bg-white dark:bg-[#0F172A] rounded-lg max-w-2xl w-full p-5 sm:p-6 border border-slate-200 dark:border-slate-800 relative max-h-[92vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => {
            onFechar();
            setResponsavelParaExcluir(null);
          }}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-md cursor-pointer transition-colors"
          aria-label="Fechar"
        >
          <X className="w-4 h-4" />
        </button>

        <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2 pr-8">
          <Users className="w-5 h-5 text-[#0F2C59] dark:text-blue-400 shrink-0" />
          Responsáveis & Cores (Quem Fez)
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Escolha uma cor suave pronta ou clique no quadro de cor para definir qualquer tonalidade personalizada.
        </p>

        {/* Formulário para Adicionar Novo Nome + Escolher Cor ou Quadro de Cor */}
        <form
          onSubmit={handleAdicionar}
          className="mt-4 p-3.5 rounded-md bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-3"
        >
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <UserPlus className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={novoNome}
                onChange={e => setNovoNome(e.target.value)}
                placeholder="Nome do novo responsável (ex: Rafael, Mariana)..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 bg-[#0F2C59] hover:bg-[#163c78] dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
            >
              <PlusCircle className="w-3.5 h-3.5 text-amber-400" />
              Adicionar
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1 mr-0.5">
                <Palette className="w-3.5 h-3.5 text-slate-400" />
                Cor:
              </span>
              {CORES_RESPONSAVEIS.map(cor => {
                const selecionada =
                  corNovoNome.toLowerCase() === cor.id.toLowerCase() ||
                  corSelecionadaConfig.swatchHex.toUpperCase() === cor.swatchHex.toUpperCase();
                return (
                  <button
                    key={cor.id}
                    type="button"
                    onClick={() => setCorNovoNome(cor.id)}
                    title={cor.label}
                    aria-label={`Selecionar cor ${cor.label}`}
                    style={{ backgroundColor: cor.swatchHex }}
                    className={`w-5.5 h-5.5 rounded-full flex items-center justify-center transition-transform cursor-pointer shrink-0 ${
                      selecionada
                        ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-900 scale-110'
                        : 'opacity-85 hover:opacity-100 hover:scale-105'
                    }`}
                  >
                    {selecionada && <Check className="w-3 h-3 text-white stroke-[3]" />}
                  </button>
                );
              })}

              {/* Quadro de Cor Personalizado */}
              <label
                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer transition-colors ml-1"
                title="Abrir quadro de cor para escolher qualquer cor"
              >
                <input
                  type="color"
                  value={corSelecionadaConfig.swatchHex}
                  onChange={e => setCorNovoNome(e.target.value)}
                  className="w-5 h-5 p-0 border-0 rounded cursor-pointer bg-transparent shrink-0"
                  aria-label="Escolher cor no quadro personalizado"
                />
                <Pipette className="w-3 h-3 text-slate-500 dark:text-slate-300 shrink-0" />
                <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                  Quadro de cor
                </span>
              </label>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[10px] text-slate-500 dark:text-slate-400">Prévia:</span>
              <span
                style={corSelecionadaConfig.badgeStyle}
                className="gws-resp-badge inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-md border"
              >
                <span>👤 {novoNome.trim() || 'Novo Nome'}</span>
              </span>
            </div>
          </div>
        </form>

        {/* Sub-painel de Confirmação de Exclusão */}
        {responsavelParaExcluir && (
          <div className="mt-4 p-3.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-md space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <div className="text-xs text-rose-900 dark:text-rose-200 flex-1">
                <p className="font-bold">
                  Confirmar exclusão de "{responsavelParaExcluir}"?
                </p>
                {(contagemPorResponsavel[responsavelParaExcluir] || 0) > 0 ? (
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

            {(contagemPorResponsavel[responsavelParaExcluir] || 0) > 0 && (
              <div className="flex items-center gap-2 pt-1">
                <ArrowRightLeft className="w-4 h-4 text-slate-500 shrink-0" />
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 shrink-0">
                  Transferir para:
                </span>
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
                onClick={confirmarExclusao}
                className="px-3.5 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-md transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Excluir Nome
              </button>
            </div>
          </div>
        )}

        {/* Lista dos Nomes Cadastrados com Seletor de Cor + Quadro de Cor + Botão Excluir */}
        <div className="mt-4 border border-slate-200 dark:border-slate-800 rounded-md divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
          {responsaveis.map(resp => {
            const totalDeste = contagemPorResponsavel[resp] || 0;
            const estaSendoExcluido = responsavelParaExcluir === resp;
            const hexPreview = previewCores[resp];
            const estiloAtual = hexPreview
              ? obterCorConfigPorId(hexPreview)
              : obterEstiloCorResponsavel(resp, coresResponsaveis);

            return (
              <div
                key={resp}
                className={`p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-colors ${
                  estaSendoExcluido
                    ? 'bg-rose-50/50 dark:bg-rose-950/30'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-900/50'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    style={estiloAtual.badgeStyle}
                    className="gws-resp-badge w-8 h-8 rounded-md border flex items-center justify-center font-bold text-xs shrink-0"
                  >
                    {resp.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                      <span
                        style={estiloAtual.badgeStyle}
                        className="gws-resp-badge inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-semibold"
                      >
                        {resp}
                      </span>
                      {resp === 'Gustavo' || resp === 'Victor' ? (
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                          Padrão
                        </span>
                      ) : null}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {totalDeste} {totalDeste === 1 ? 'licitação vinculada' : 'licitações vinculadas'} • {estiloAtual.label}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2 pl-11 sm:pl-0">
                  {/* Bolinhas prontas + Quadro de Cor personalizado */}
                  <div className="flex items-center gap-1.5 flex-wrap" title="Clique para alterar a cor deste nome">
                    {CORES_RESPONSAVEIS.map(cor => {
                      const ativa = estiloAtual.swatchHex.toUpperCase() === cor.swatchHex.toUpperCase();
                      return (
                        <button
                          key={cor.id}
                          type="button"
                          onClick={() => handleSelecionarPreset(resp, cor.id)}
                          title={`${resp}: ${cor.label}`}
                          aria-label={`Definir cor ${cor.label} para ${resp}`}
                          style={{ backgroundColor: cor.swatchHex }}
                          className={`w-4.5 h-4.5 rounded-full flex items-center justify-center transition-transform cursor-pointer shrink-0 ${
                            ativa
                              ? 'ring-2 ring-offset-1 ring-slate-900 dark:ring-white dark:ring-offset-slate-900 scale-110'
                              : 'opacity-75 hover:opacity-100 hover:scale-110'
                          }`}
                        >
                          {ativa && <Check className="w-2.5 h-2.5 text-white stroke-[3]" />}
                        </button>
                      );
                    })}

                    <label
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer transition-colors ml-0.5"
                      title={`Abrir quadro de cores personalizado para ${resp}`}
                    >
                      <input
                        type="color"
                        value={estiloAtual.swatchHex}
                        onChange={e => handleAlterarCorComQuadro(resp, e.target.value)}
                        className="w-4.5 h-4.5 p-0 border-0 rounded cursor-pointer bg-transparent shrink-0"
                        aria-label={`Quadro de cor personalizado para ${resp}`}
                      />
                      <Pipette className="w-3 h-3 text-slate-500 dark:text-slate-300 shrink-0" />
                    </label>
                  </div>

                  <button
                    type="button"
                    disabled={responsaveis.length <= 1}
                    onClick={() => iniciarExclusao(resp)}
                    className={`p-1.5 rounded-md transition-colors cursor-pointer flex items-center gap-1 text-xs font-semibold shrink-0 ${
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
                    <span className="hidden md:inline text-[11px]">Excluir</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={() => {
              onFechar();
              setResponsavelParaExcluir(null);
            }}
            className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
