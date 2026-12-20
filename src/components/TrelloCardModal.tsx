import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Paperclip,
  Upload,
  FileText,
  FileSpreadsheet,
  Image as ImageIcon,
  File,
  Download,
  Eye,
  Trash2,
  Plus,
  Tag,
  Copy,
  Check,
  Loader2,
  AlertCircle,
  ArrowRightLeft,
  Palette,
  AlignLeft,
} from 'lucide-react';
import {
  TrelloCartao,
  TrelloCorId,
  TrelloEtiqueta,
  TrelloAnexoMeta,
  TrelloQuadro,
} from '../types';
import {
  TRELLO_CORES,
  TRELLO_ETIQUETA_CORES,
  obterTrelloCor,
  gerarIdTrello,
  formatarTamanhoArquivo,
  prepararArquivoParaAnexo,
  dataUrlParaBytes,
  dataUrlParaBlobUrl,
  extrairTextoDocx,
} from '../utils/trelloCores';
import {
  salvarTrelloAnexoNuvem,
  obterTrelloAnexoNuvem,
  removerTrelloAnexoNuvem,
} from '../firebase/trelloFirestoreService';
import { obterEstiloCorResponsavel } from '../utils/responsaveisCores';
import { TrelloPdfPreview } from './TrelloPdfPreview';

interface TrelloCardModalProps {
  cartao: TrelloCartao;
  quadrosDoResponsavel: TrelloQuadro[];
  etiquetasSugeridas: TrelloEtiqueta[];
  coresResponsaveis?: Record<string, string>;
  onSalvar: (cartaoAtualizado: TrelloCartao) => Promise<void>;
  onAtualizarAnexos: (cartaoId: string, novosAnexos: TrelloAnexoMeta[]) => Promise<void>;
  onDuplicar: (cartao: TrelloCartao) => Promise<void>;
  onExcluir: (cartao: TrelloCartao) => Promise<void>;
  onFechar: () => void;
  onNotificar?: (msg: string, tipo?: 'sucesso' | 'erro') => void;
}

interface PreviewState {
  anexo: TrelloAnexoMeta;
  blobUrl: string;
  bytes: Uint8Array;
  mime: string;
  texto?: string;
  ehDocxTexto?: boolean;
  erroImagem?: boolean;
}

function obterIconeAnexo(tipo: string, nome: string) {
  const lower = `${tipo} ${nome}`.toLowerCase();
  if (lower.includes('image') || /\.(png|jpe?g|webp|gif)$/.test(lower)) {
    return <ImageIcon className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />;
  }
  if (lower.includes('sheet') || lower.includes('excel') || /\.(xlsx?|csv)$/.test(lower)) {
    return <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />;
  }
  if (lower.includes('pdf') || lower.includes('word') || /\.(pdf|docx?|txt)$/.test(lower)) {
    return <FileText className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />;
  }
  return <File className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />;
}

function formatarDataCurta(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export const TrelloCardModal: React.FC<TrelloCardModalProps> = ({
  cartao,
  quadrosDoResponsavel,
  etiquetasSugeridas,
  coresResponsaveis,
  onSalvar,
  onAtualizarAnexos,
  onDuplicar,
  onExcluir,
  onFechar,
  onNotificar,
}) => {
  const [titulo, setTitulo] = useState(cartao.titulo);
  const [descricao, setDescricao] = useState(cartao.descricao || '');
  const [quadroId, setQuadroId] = useState(cartao.quadroId);
  const [cor, setCor] = useState<TrelloCorId>(cartao.cor || 'padrao');
  const [etiquetas, setEtiquetas] = useState<TrelloEtiqueta[]>(cartao.etiquetas || []);
  const [anexos, setAnexos] = useState<TrelloAnexoMeta[]>(cartao.anexos || []);

  // Criação / edição de etiqueta
  const [novaEtiquetaTexto, setNovaEtiquetaTexto] = useState('');
  const [novaEtiquetaCor, setNovaEtiquetaCor] = useState<Exclude<TrelloCorId, 'padrao'>>('azul');
  const [editandoEtiquetaId, setEditandoEtiquetaId] = useState<string | null>(null);
  const [editandoEtiquetaTexto, setEditandoEtiquetaTexto] = useState('');

  // Upload e preview de anexos
  const [enviandoAnexo, setEnviandoAnexo] = useState(false);
  const [erroAnexo, setErroAnexo] = useState<string | null>(null);
  const [arrastandoArquivo, setArrastandoArquivo] = useState(false);
  const [carregandoAnexoId, setCarregandoAnexoId] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [confirmandoExclusaoAnexoId, setConfirmandoExclusaoAnexoId] = useState<string | null>(null);

  // Estado geral
  const [salvando, setSalvando] = useState(false);
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false);
  const [duplicando, setDuplicando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const corEstilo = obterTrelloCor(cor);
  const estiloResponsavel = obterEstiloCorResponsavel(cartao.responsavel, coresResponsaveis);
  const quadroAtual = quadrosDoResponsavel.find((q) => q.id === quadroId);

  // Limpa Blob URL ao fechar o preview ou desmontar o modal
  const previewBlobRef = useRef<string | null>(null);
  useEffect(() => {
    previewBlobRef.current = preview?.blobUrl || null;
  }, [preview]);

  useEffect(() => {
    return () => {
      if (previewBlobRef.current) {
        URL.revokeObjectURL(previewBlobRef.current);
      }
    };
  }, []);

  // Fechar com Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (preview) {
          fecharPreview();
        } else {
          onFechar();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [preview, onFechar]);

  const fecharPreview = () => {
    if (preview?.blobUrl) {
      URL.revokeObjectURL(preview.blobUrl);
    }
    setPreview(null);
  };

  const handleAdicionarEtiqueta = () => {
    const texto = novaEtiquetaTexto.trim();
    if (!texto) return;
    if (etiquetas.length >= 20) {
      onNotificar?.('Limite de 20 etiquetas por cartão atingido.', 'erro');
      return;
    }
    const nova: TrelloEtiqueta = {
      id: gerarIdTrello('tag'),
      texto: texto.slice(0, 40),
      cor: novaEtiquetaCor,
    };
    setEtiquetas((prev) => [...prev, nova]);
    setNovaEtiquetaTexto('');
  };

  const handleReusarEtiqueta = (sug: TrelloEtiqueta) => {
    const jaExiste = etiquetas.some(
      (e) => e.texto.trim().toLowerCase() === sug.texto.trim().toLowerCase() && e.cor === sug.cor
    );
    if (jaExiste || etiquetas.length >= 20) return;
    setEtiquetas((prev) => [
      ...prev,
      { id: gerarIdTrello('tag'), texto: sug.texto.slice(0, 40), cor: sug.cor },
    ]);
  };

  const handleSalvarEdicaoEtiqueta = (id: string) => {
    const limpo = editandoEtiquetaTexto.trim();
    if (limpo) {
      setEtiquetas((prev) =>
        prev.map((et) => (et.id === id ? { ...et, texto: limpo.slice(0, 40) } : et))
      );
    }
    setEditandoEtiquetaId(null);
    setEditandoEtiquetaTexto('');
  };

  const handleMudarCorEtiqueta = (id: string, novaCor: Exclude<TrelloCorId, 'padrao'>) => {
    setEtiquetas((prev) => prev.map((et) => (et.id === id ? { ...et, cor: novaCor } : et)));
  };

  const handleRemoverEtiqueta = (id: string) => {
    setEtiquetas((prev) => prev.filter((et) => et.id !== id));
  };

  const processarArquivos = async (files: FileList | File[]) => {
    const lista = Array.from(files);
    if (!lista.length) return;

    setErroAnexo(null);
    setEnviandoAnexo(true);

    let anexosAtualizados = [...anexos];
    let adicionados = 0;

    try {
      for (const file of lista) {
        if (anexosAtualizados.length >= 25) {
          setErroAnexo('Limite de 25 documentos anexados por cartão.');
          break;
        }
        try {
          const preparado = await prepararArquivoParaAnexo(file);
          const id = gerarIdTrello('anx');
          const criadoEm = new Date().toISOString();

          await salvarTrelloAnexoNuvem({
            id,
            cartaoId: cartao.id,
            nome: preparado.nome,
            tipo: preparado.tipo,
            tamanho: preparado.tamanho,
            dataUrl: preparado.dataUrl,
            criadoEm,
          });

          const meta: TrelloAnexoMeta = {
            id,
            nome: preparado.nome,
            tipo: preparado.tipo,
            tamanho: preparado.tamanho,
            criadoEm,
          };

          anexosAtualizados = [...anexosAtualizados, meta];
          adicionados += 1;
        } catch (err) {
          const msg =
            err instanceof Error
              ? err.message
              : `Não foi possível anexar "${file.name}".`;
          setErroAnexo(msg);
          onNotificar?.(msg, 'erro');
        }
      }

      if (adicionados > 0) {
        setAnexos(anexosAtualizados);
        await onAtualizarAnexos(cartao.id, anexosAtualizados);
        onNotificar?.(
          adicionados === 1
            ? 'Documento anexado ao cartão!'
            : `${adicionados} documentos anexados ao cartão!`,
          'sucesso'
        );
      }
    } finally {
      setEnviandoAnexo(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleVisualizarAnexo = async (anexo: TrelloAnexoMeta) => {
    setErroAnexo(null);
    setCarregandoAnexoId(anexo.id);
    try {
      const doc = await obterTrelloAnexoNuvem(anexo.id);
      if (!doc || !doc.dataUrl) {
        const msg = 'Não foi possível carregar este documento. Tente novamente.';
        setErroAnexo(msg);
        onNotificar?.(msg, 'erro');
        return;
      }

      const decodificado = dataUrlParaBytes(doc.dataUrl, doc.tipo || anexo.tipo, anexo.nome);
      if (!decodificado) {
        const msg = 'Formato de arquivo não suportado para pré-visualização.';
        setErroAnexo(msg);
        onNotificar?.(msg, 'erro');
        return;
      }

      const { bytes, mime } = decodificado;
      const blobCopy = new Uint8Array(bytes.byteLength);
      blobCopy.set(bytes);
      const blobUrl = URL.createObjectURL(new Blob([blobCopy], { type: mime }));

      let texto: string | undefined;
      let ehDocxTexto = false;
      const ehTexto =
        mime.startsWith('text/') ||
        /\.(txt|csv|log|md)$/i.test(doc.nome || anexo.nome);
      const ehDocx =
        mime.includes('wordprocessingml') ||
        /\.docx$/i.test(doc.nome || anexo.nome);

      if (ehTexto) {
        try {
          texto = new TextDecoder('utf-8').decode(bytes);
        } catch {
          texto = undefined;
        }
      } else if (ehDocx) {
        const extraido = await extrairTextoDocx(bytes);
        if (extraido !== null) {
          texto = extraido;
          ehDocxTexto = true;
        }
      }

      if (preview?.blobUrl) {
        URL.revokeObjectURL(preview.blobUrl);
      }
      setPreview({ anexo, blobUrl, bytes, mime, texto, ehDocxTexto, erroImagem: false });
    } catch {
      const msg = 'Erro ao abrir o documento na nuvem.';
      setErroAnexo(msg);
      onNotificar?.(msg, 'erro');
    } finally {
      setCarregandoAnexoId(null);
    }
  };

  const handleBaixarAnexo = async (anexo: TrelloAnexoMeta) => {
    setErroAnexo(null);
    setCarregandoAnexoId(anexo.id);
    try {
      const doc = await obterTrelloAnexoNuvem(anexo.id);
      if (!doc || !doc.dataUrl) {
        setErroAnexo('Documento não encontrado na nuvem.');
        return;
      }
      const blobUrl = dataUrlParaBlobUrl(doc.dataUrl, doc.tipo || anexo.tipo, anexo.nome);
      if (!blobUrl) {
        setErroAnexo('Falha ao preparar o arquivo para download.');
        return;
      }
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = anexo.nome;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);
    } catch {
      setErroAnexo('Erro ao baixar o documento.');
    } finally {
      setCarregandoAnexoId(null);
    }
  };

  const handleExcluirAnexo = async (anexo: TrelloAnexoMeta) => {
    setErroAnexo(null);
    setCarregandoAnexoId(anexo.id);
    try {
      await removerTrelloAnexoNuvem(anexo.id);
      const novos = anexos.filter((a) => a.id !== anexo.id);
      setAnexos(novos);
      setConfirmandoExclusaoAnexoId(null);
      if (preview?.anexo.id === anexo.id) {
        fecharPreview();
      }
      await onAtualizarAnexos(cartao.id, novos);
      onNotificar?.('Documento removido do cartão.', 'sucesso');
    } catch {
      setErroAnexo('Erro ao remover o documento.');
    } finally {
      setCarregandoAnexoId(null);
    }
  };

  const handleSalvar = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const tituloLimpo = titulo.trim();
    if (!tituloLimpo) {
      onNotificar?.('Informe um título para o cartão.', 'erro');
      return;
    }

    setSalvando(true);
    try {
      await onSalvar({
        ...cartao,
        quadroId,
        titulo: tituloLimpo.slice(0, 500),
        descricao: descricao.slice(0, 10000),
        cor,
        etiquetas,
        anexos,
        dataLimite: '',
        updatedAt: new Date().toISOString(),
      });
      onFechar();
    } finally {
      setSalvando(false);
    }
  };

  const handleDuplicarClick = async () => {
    setDuplicando(true);
    try {
      await onDuplicar({
        ...cartao,
        quadroId,
        titulo: titulo.trim() || cartao.titulo,
        descricao,
        cor,
        etiquetas,
        anexos,
        dataLimite: '',
      });
      onFechar();
    } finally {
      setDuplicando(false);
    }
  };

  const handleExcluirConfirmado = async () => {
    setExcluindo(true);
    try {
      await onExcluir({ ...cartao, anexos });
      onFechar();
    } finally {
      setExcluindo(false);
    }
  };

  const etiquetasDisponiveisReuso = etiquetasSugeridas.filter(
    (sug) =>
      !etiquetas.some(
        (e) =>
          e.texto.trim().toLowerCase() === sug.texto.trim().toLowerCase() &&
          e.cor === sug.cor
      )
  );

  const previewEhImagem =
    preview &&
    (preview.mime.startsWith('image/') ||
      preview.anexo.tipo.startsWith('image/') ||
      /\.(png|jpe?g|webp|gif)$/i.test(preview.anexo.nome));
  const previewEhPdf =
    preview &&
    (preview.mime === 'application/pdf' ||
      preview.anexo.tipo === 'application/pdf' ||
      /\.pdf$/i.test(preview.anexo.nome));

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-3 sm:p-5 overflow-y-auto"
        onClick={(e) => {
          if (e.target === e.currentTarget) onFechar();
        }}
      >
        <div className="relative w-full max-w-2xl my-auto rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
          {/* Faixa superior com a cor do cartão */}
          <div className={`h-2 w-full shrink-0 transition-colors ${corEstilo.columnBarClass}`} />

          {/* Cabeçalho */}
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0 bg-slate-50/70 dark:bg-slate-900/60">
            <div className="flex items-center gap-2 min-w-0 flex-wrap">
              <span
                className="gws-resp-badge inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-semibold border"
                style={estiloResponsavel.badgeStyle}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: estiloResponsavel.swatchHex }}
                />
                {cartao.responsavel}
              </span>
              {quadroAtual && (
                <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  em <strong className="text-slate-700 dark:text-slate-200">{quadroAtual.titulo}</strong>
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={onFechar}
              className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Fechar (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Conteúdo rolável */}
          <form onSubmit={handleSalvar} className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
            {/* Título */}
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Título do cartão
              </label>
              <input
                type="text"
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                maxLength={500}
                required
                placeholder="Digite o título da tarefa ou cartão..."
                className="w-full px-3 py-2 text-sm font-semibold rounded-md bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F2C59]/30 dark:focus:ring-blue-500/40 focus:border-[#0F2C59] dark:focus:border-blue-500"
              />
            </div>

            {/* Quadro / Coluna */}
            <div>
              <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                <ArrowRightLeft className="w-3.5 h-3.5" />
                Quadro / Coluna
              </label>
              <select
                value={quadroId}
                onChange={(e) => setQuadroId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-medium rounded-md bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F2C59]/30 dark:focus:ring-blue-500/40"
              >
                {quadrosDoResponsavel.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.titulo}
                  </option>
                ))}
              </select>
            </div>

            {/* Cor do cartão */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  <Palette className="w-3.5 h-3.5" />
                  Cor do cartão
                </span>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {corEstilo.label}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {TRELLO_CORES.map((item) => {
                  const ativo = cor === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCor(item.id)}
                      title={item.label}
                      className={`group relative w-8 h-8 rounded-md flex items-center justify-center transition-transform cursor-pointer border ${
                        ativo
                          ? 'scale-105 ring-2 ring-offset-2 ring-[#0F2C59] dark:ring-blue-400 dark:ring-offset-[#0F172A] border-white/60'
                          : 'border-black/10 dark:border-white/10 hover:scale-105'
                      }`}
                      style={{ backgroundColor: item.swatch }}
                    >
                      {ativo && <Check className="w-4 h-4 text-white drop-shadow" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Etiquetas */}
            <div className="p-3.5 rounded-md bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                  <Tag className="w-3.5 h-3.5" />
                  Etiquetas ({etiquetas.length})
                </span>
                <span className="text-[10px] text-slate-400">
                  Clique no texto para renomear
                </span>
              </div>

              {etiquetas.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {etiquetas.map((et) => {
                    const st = obterTrelloCor(et.cor);
                    const estaEditando = editandoEtiquetaId === et.id;
                    return (
                      <div
                        key={et.id}
                        className={`inline-flex items-center gap-1.5 px-2 py-1 rounded text-[11px] font-semibold ${st.badgeClass}`}
                      >
                        {estaEditando ? (
                          <input
                            type="text"
                            autoFocus
                            value={editandoEtiquetaTexto}
                            onChange={(e) => setEditandoEtiquetaTexto(e.target.value)}
                            onBlur={() => handleSalvarEdicaoEtiqueta(et.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSalvarEdicaoEtiqueta(et.id);
                              } else if (e.key === 'Escape') {
                                setEditandoEtiquetaId(null);
                              }
                            }}
                            maxLength={40}
                            className="w-28 bg-white/20 text-white placeholder-white/70 px-1 rounded focus:outline-none text-[11px]"
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditandoEtiquetaId(et.id);
                              setEditandoEtiquetaTexto(et.texto);
                            }}
                            className="cursor-pointer hover:underline text-left"
                            title="Clique para editar o nome da etiqueta"
                          >
                            {et.texto}
                          </button>
                        )}
                        <select
                          aria-label="Cor da etiqueta"
                          value={et.cor}
                          onChange={(e) =>
                            handleMudarCorEtiqueta(
                              et.id,
                              e.target.value as Exclude<TrelloCorId, 'padrao'>
                            )
                          }
                          className="bg-black/15 hover:bg-black/25 rounded text-[9px] text-current px-0.5 py-0.5 cursor-pointer focus:outline-none"
                          title="Trocar cor da etiqueta"
                        >
                          {TRELLO_ETIQUETA_CORES.map((c) => (
                            <option key={c.id} value={c.id} className="bg-white text-slate-900">
                              {c.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => handleRemoverEtiqueta(et.id)}
                          className="p-0.5 rounded hover:bg-black/20 cursor-pointer"
                          title="Remover etiqueta"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Criar nova etiqueta */}
              <div className="space-y-2 pt-1">
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={novaEtiquetaTexto}
                    onChange={(e) => setNovaEtiquetaTexto(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAdicionarEtiqueta();
                      }
                    }}
                    maxLength={40}
                    placeholder="Ex.: Urgente, Aguardando NF, Edital..."
                    className="flex-1 px-2.5 py-1.5 text-xs rounded-md bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F2C59]/25 dark:focus:ring-blue-500/40"
                  />
                  <button
                    type="button"
                    onClick={handleAdicionarEtiqueta}
                    disabled={!novaEtiquetaTexto.trim()}
                    className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#0F2C59] dark:bg-blue-600 text-white hover:opacity-95 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Adicionar
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 mr-1">
                    Cor:
                  </span>
                  {TRELLO_ETIQUETA_CORES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setNovaEtiquetaCor(c.id)}
                      title={c.label}
                      className={`w-5 h-5 rounded flex items-center justify-center cursor-pointer transition-transform ${
                        novaEtiquetaCor === c.id
                          ? 'ring-2 ring-offset-1 ring-slate-800 dark:ring-white dark:ring-offset-slate-900 scale-110'
                          : 'opacity-85 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: c.swatch }}
                    >
                      {novaEtiquetaCor === c.id && <Check className="w-3 h-3 text-white" />}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sugestões de etiquetas já usadas no quadro desta pessoa */}
              {etiquetasDisponiveisReuso.length > 0 && (
                <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800">
                  <span className="block text-[10px] text-slate-500 dark:text-slate-400 mb-1.5">
                    Usar etiqueta existente deste quadro:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {etiquetasDisponiveisReuso.slice(0, 10).map((sug) => {
                      const st = obterTrelloCor(sug.cor);
                      return (
                        <button
                          key={`${sug.texto}-${sug.cor}`}
                          type="button"
                          onClick={() => handleReusarEtiqueta(sug)}
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold opacity-80 hover:opacity-100 transition-opacity cursor-pointer ${st.badgeClass}`}
                        >
                          + {sug.texto}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Descrição */}
            <div>
              <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                <AlignLeft className="w-3.5 h-3.5" />
                Descrição / Observações
              </label>
              <textarea
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                rows={4}
                maxLength={10000}
                placeholder="Adicione detalhes, checklist manual, número de processo ou anotações..."
                className="w-full px-3 py-2 text-xs leading-relaxed rounded-md bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F2C59]/30 dark:focus:ring-blue-500/40 resize-y"
              />
            </div>

            {/* Anexos de Documentos */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  <Paperclip className="w-3.5 h-3.5" />
                  Documentos anexados ({anexos.length})
                </span>
                <span className="text-[10px] text-slate-400">
                  PDF, Word, Excel, TXT ou Imagens (até 520 KB)
                </span>
              </div>

              {/* Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setArrastandoArquivo(true);
                }}
                onDragLeave={() => setArrastandoArquivo(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setArrastandoArquivo(false);
                  if (e.dataTransfer.files?.length) {
                    void processarArquivos(e.dataTransfer.files);
                  }
                }}
                className={`rounded-md border border-dashed p-3.5 text-center transition-colors ${
                  arrastandoArquivo
                    ? 'border-[#0F2C59] dark:border-blue-400 bg-blue-50/70 dark:bg-blue-950/30'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => {
                    if (e.target.files?.length) {
                      void processarArquivos(e.target.files);
                    }
                  }}
                  className="hidden"
                />
                <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5">
                  <button
                    type="button"
                    disabled={enviandoAnexo}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {enviandoAnexo ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    {enviandoAnexo ? 'Enviando documento...' : 'Anexar documento'}
                  </button>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    ou arraste arquivos aqui (imagens são comprimidas automaticamente)
                  </span>
                </div>
              </div>

              {erroAnexo && (
                <div className="flex items-start gap-2 px-3 py-2 rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{erroAnexo}</span>
                </div>
              )}

              {anexos.length > 0 && (
                <ul className="space-y-2">
                  {anexos.map((anx) => {
                    const carregando = carregandoAnexoId === anx.id;
                    const confirmando = confirmandoExclusaoAnexoId === anx.id;
                    return (
                      <li
                        key={anx.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {obterIconeAnexo(anx.tipo, anx.nome)}
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                              {anx.nome}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {formatarTamanhoArquivo(anx.tamanho)}
                              {anx.criadoEm ? ` • ${formatarDataCurta(anx.criadoEm)}` : ''}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {confirmando ? (
                            <>
                              <button
                                type="button"
                                disabled={carregando}
                                onClick={() => void handleExcluirAnexo(anx)}
                                className="px-2 py-1 rounded text-[10px] font-semibold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                              >
                                Remover
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmandoExclusaoAnexoId(null)}
                                className="px-2 py-1 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                              >
                                Não
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={carregando}
                                onClick={() => void handleVisualizarAnexo(anx)}
                                className="p-1.5 rounded text-slate-500 hover:text-[#0F2C59] dark:text-slate-400 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-40"
                                title="Visualizar documento"
                              >
                                {carregando ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Eye className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                disabled={carregando}
                                onClick={() => void handleBaixarAnexo(anx)}
                                className="p-1.5 rounded text-slate-500 hover:text-emerald-700 dark:text-slate-400 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-40"
                                title="Baixar documento"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={carregando}
                                onClick={() => setConfirmandoExclusaoAnexoId(anx.id)}
                                className="p-1.5 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer disabled:opacity-40"
                                title="Excluir documento"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </form>

          {/* Rodapé */}
          <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2">
              {confirmandoExclusao ? (
                <div className="flex items-center gap-1.5 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 px-2.5 py-1 rounded-md">
                  <span className="text-[11px] font-medium text-rose-700 dark:text-rose-300">
                    Excluir cartão?
                  </span>
                  <button
                    type="button"
                    disabled={excluindo}
                    onClick={() => void handleExcluirConfirmado()}
                    className="px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer disabled:opacity-50"
                  >
                    {excluindo ? 'Excluindo...' : 'Sim'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmandoExclusao(false)}
                    className="px-2 py-0.5 rounded text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setConfirmandoExclusao(true)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Excluir
                  </button>
                  <button
                    type="button"
                    disabled={duplicando}
                    onClick={() => void handleDuplicarClick()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Duplicar
                  </button>
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onFechar}
                className="px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Fechar
              </button>
              <button
                type="button"
                disabled={salvando || !titulo.trim()}
                onClick={() => void handleSalvar()}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-semibold bg-[#0F2C59] dark:bg-blue-600 text-white hover:opacity-95 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                {salvando && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Salvar alterações
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Modal inline de pré-visualização de documento (sem window.open) */}
      {preview && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) fecharPreview();
          }}
        >
          <div className="w-full max-w-4xl h-[86vh] rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-900">
              <div className="flex items-center gap-2 min-w-0">
                {obterIconeAnexo(preview.anexo.tipo, preview.anexo.nome)}
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                  {preview.anexo.nome}
                </span>
                <span className="text-[11px] text-slate-400 shrink-0">
                  ({formatarTamanhoArquivo(preview.anexo.tamanho)})
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={preview.blobUrl}
                  download={preview.anexo.nome}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold bg-[#0F2C59] dark:bg-blue-600 text-white hover:opacity-95"
                >
                  <Download className="w-3.5 h-3.5" />
                  Baixar
                </a>
                <button
                  type="button"
                  onClick={fecharPreview}
                  className="p-1.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-auto bg-slate-100 dark:bg-slate-950 flex items-center justify-center">
              {previewEhImagem && !preview.erroImagem ? (
                <div className="p-4 w-full h-full flex items-center justify-center">
                  <img
                    src={preview.blobUrl}
                    alt={preview.anexo.nome}
                    onError={() =>
                      setPreview((prev) => (prev ? { ...prev, erroImagem: true } : prev))
                    }
                    className="max-w-full max-h-full object-contain rounded shadow"
                  />
                </div>
              ) : previewEhPdf ? (
                <TrelloPdfPreview
                  bytes={preview.bytes}
                  nome={preview.anexo.nome}
                  blobUrl={preview.blobUrl}
                />
              ) : preview.texto !== undefined ? (
                <div className="w-full h-full p-4 flex flex-col gap-2 min-h-0">
                  {preview.ehDocxTexto && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-3 py-1.5 shrink-0">
                      Pré-visualização de texto do documento Word. Para ver a formatação e tabelas originais, clique em <strong>Baixar</strong>.
                    </div>
                  )}
                  <pre className="flex-1 w-full overflow-auto p-4 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-sans leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words">
                    {preview.texto}
                  </pre>
                </div>
              ) : (
                <div className="text-center max-w-sm space-y-3 p-6 m-4 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <File className="w-10 h-10 mx-auto text-slate-400" />
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Este formato de arquivo não pode ser exibido diretamente aqui. Clique abaixo para baixar e abrir no seu aplicativo.
                  </p>
                  <a
                    href={preview.blobUrl}
                    download={preview.anexo.nome}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-[#0F2C59] dark:bg-blue-600 text-white"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Baixar {preview.anexo.nome}
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
