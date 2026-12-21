import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Layers,
  Globe,
  Upload,
  Image as ImageIcon,
  Trash2,
  Check,
  AlertCircle,
  AlertTriangle,
  Plus,
  Target,
  Edit3,
  X,
  CheckSquare,
  Square,
  Filter,
  Calendar,
  StickyNote,
  FileText,
  Link as LinkIcon,
  ExternalLink,
  Copy,
  Save,
  Loader2,
  CheckCircle2,
  TrendingUp,
  DollarSign,
  Calculator,
  Percent,
  ClipboardPaste,
  MapPin,
  Scale,
} from 'lucide-react';
import { Licitacao, ItemLicitacao } from '../types';
import {
  formatarMoeda,
  valorPorExtensoPtBr,
  converterParaFormatoInputDate,
  parseMoedaBrasileira,
  formatarNumeroPtBr,
} from '../utils/numberToWordsPtBr';
import { limparTextoDescricaoTecnica, extrairTextoPuroDescricao } from '../utils/sanitizarDescricao';
import { redimensionarEComprimirImagem, obterLicitacoes } from '../utils/storage';
import { ModalLucroItem } from './ModalLucroItem';
import { EditorDescricaoTecnica } from './EditorDescricaoTecnica';
import { ESTADOS_BRASIL_OPCOES, detectarEstado } from '../utils/geoBrasil';
import { DadosCalculadoraEnviar } from './CalculadoraOfertaDrawer';
import { LiquidButtonFill, LiquidDownloadButton } from './LiquidButtons';

interface MontarPropostaTabProps {
  licitacoes: Licitacao[];
  licitacaoSelecionadaId: number | null;
  onSelecionarLicitacao: (id: number) => void;
  itens: ItemLicitacao[];
  onAdicionarItem: (item: Omit<ItemLicitacao, 'id'>) => void;
  onAtualizarItem?: (item: ItemLicitacao) => void;
  onAlternarSelecaoItem?: (itemId: number) => void;
  onAlternarTodosItens?: (licId: number, selecionarTodos: boolean) => void;
  onExcluirItem: (itemId: number) => void;
  onAtualizarDataProposta?: (licId: number, novaData: string) => void;
  onGerarPdf: () => void;
  progressoPdf?: number | null;
  onAbrirExequibilidade?: (licitacao: Licitacao) => void;
  onForcarSalvarProposta?: (licId: number) => Promise<boolean>;
  onAtualizarUfLicitacao?: (licId: number, novaUf: string) => void;
  calculadoraFixaAberta?: boolean;
  dadosCalculadoraRecebidos?: DadosCalculadoraEnviar | null;
  onConsumirDadosCalculadora?: () => void;
}

export const MontarPropostaTab: React.FC<MontarPropostaTabProps> = ({
  licitacoes,
  licitacaoSelecionadaId,
  onSelecionarLicitacao,
  itens,
  onAdicionarItem,
  onAtualizarItem,
  onAlternarSelecaoItem,
  onAlternarTodosItens,
  onExcluirItem,
  onAtualizarDataProposta,
  onGerarPdf,
  progressoPdf = null,
  onAbrirExequibilidade,
  onForcarSalvarProposta,
  onAtualizarUfLicitacao,
  calculadoraFixaAberta = false,
  dadosCalculadoraRecebidos = null,
  onConsumirDadosCalculadora,
}) => {
  const licitacaoAtual = useMemo(() => {
    if (licitacaoSelecionadaId !== null && licitacaoSelecionadaId !== undefined) {
      const encontrada = licitacoes.find(l => Number(l.id) === Number(licitacaoSelecionadaId));
      if (encontrada) return encontrada;
      // Fallback imediato para storage local garantindo que licitação recém-criada seja aberta do zero
      const locais = obterLicitacoes();
      const emLocais = locais.find(l => Number(l.id) === Number(licitacaoSelecionadaId));
      if (emLocais) return emLocais;
    }
    return licitacoes[0] || null;
  }, [licitacoes, licitacaoSelecionadaId]);

  const itensAtuais = useMemo(() => {
    if (!licitacaoAtual) return [];
    return itens
      .filter(i => Number(i.licitacao_id) === Number(licitacaoAtual.id))
      .sort((a, b) => a.num_item - b.num_item);
  }, [itens, licitacaoAtual]);

  // Itens selecionados para ir ao PDF (por padrão todos com selecionado !== false)
  const itensSelecionados = useMemo(() => {
    return itensAtuais.filter(i => i.selecionado !== false);
  }, [itensAtuais]);

  const todosEstaoSelecionados =
    itensAtuais.length > 0 && itensAtuais.every(i => i.selecionado !== false);
  const nenhumEstaSelecionado = itensSelecionados.length === 0;

  const calcularProximoNumeroInteiro = (lista: ItemLicitacao[]): number => {
    if (lista.length === 0) return 1;
    const maior = Math.max(...lista.map(i => Number(i.num_item) || 0));
    return Math.floor(maior) + 1;
  };

  const calcularProximoAposSalvar = (atual: number): number => {
    if (Number.isInteger(atual)) return atual + 1;
    const partes = String(atual).split('.');
    const inteiro = parseInt(partes[0], 10) || 0;
    const decStr = partes[1] || '0';
    const decNum = parseInt(decStr, 10) || 0;
    if (decStr.length === 1 && decNum < 9) {
      return Number(`${inteiro}.${decNum + 1}`);
    }
    return inteiro + 1;
  };

  // Form State
  const proximoNumeroItem = calcularProximoNumeroInteiro(itensAtuais);
  const [numItem, setNumItem] = useState<number>(proximoNumeroItem);
  const [numItemTexto, setNumItemTexto] = useState<string>(String(proximoNumeroItem));
  const [linkProduto, setLinkProduto] = useState('');
  const [descricaoCurta, setDescricaoCurta] = useState('');
  const [descricaoTecnica, setDescricaoTecnica] = useState('');
  const [marca, setMarca] = useState('');
  const [quantidade, setQuantidade] = useState<number>(1);
  const [valorUnitario, setValorUnitario] = useState<number>(150.0);
  const [valorUnitarioTexto, setValorUnitarioTexto] = useState<string>('150,00');
  const [lanceMinimo, setLanceMinimo] = useState<string>('');
  const [lanceLote, setLanceLote] = useState<string>('');
  const [lanceLoteManual, setLanceLoteManual] = useState<boolean>(false);
  const [imagemBase64, setImagemBase64] = useState<string>('');
  const [observacoes, setObservacoes] = useState<string>('');
  const [mostrarObservacoes, setMostrarObservacoes] = useState<boolean>(false);
  const [novoLinkInput, setNovoLinkInput] = useState<string>('');
  const [mostrarCampoColarMultiplos, setMostrarCampoColarMultiplos] = useState<boolean>(false);
  const [modalObservacaoItem, setModalObservacaoItem] = useState<ItemLicitacao | null>(null);
  const [linkCopiadoFeedback, setLinkCopiadoFeedback] = useState<string | null>(null);
  const [notificacao, setNotificacao] = useState<{ tipo: 'sucesso' | 'erro'; texto: string } | null>(null);
  const [salvandoManual, setSalvandoManual] = useState<boolean>(false);
  const [ultimoSalvoTimestamp, setUltimoSalvoTimestamp] = useState<string | null>(null);
  const [feedbackSalvar, setFeedbackSalvar] = useState<{ tipo: 'sucesso' | 'erro'; mensagem: string } | null>(null);
  const [copiadoBadgeId, setCopiadoBadgeId] = useState<string | null>(null);
  const [itemParaExcluir, setItemParaExcluir] = useState<ItemLicitacao | null>(null);

  const handleCopiarLanceValor = (
    e: React.MouseEvent,
    valor: number,
    badgeKey: string,
    tipo: 'Mínimo' | 'Lote'
  ) => {
    e.stopPropagation();
    const textoParaCopiar = formatarNumeroPtBr(valor);
    try {
      if (navigator && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(textoParaCopiar);
      } else {
        const ta = document.createElement('textarea');
        ta.value = textoParaCopiar;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiadoBadgeId(badgeKey);
      setNotificacao({
        tipo: 'sucesso',
        texto: `Lance ${tipo} copiado: ${textoParaCopiar} (pronto para colar no portal do pregão!)`,
      });
      setTimeout(() => {
        setCopiadoBadgeId(prev => (prev === badgeKey ? null : prev));
      }, 2000);
    } catch (err) {
      console.warn('Erro ao copiar valor de lance:', err);
    }
  };

  // Sempre que a licitação ativa mudar (inclusive ao criar nova), limpa o formulário de itens e inicia no item 1
  useEffect(() => {
    const proxNum = calcularProximoNumeroInteiro(itensAtuais);
    setNumItem(proxNum);
    setNumItemTexto(String(proxNum));
    setIdItemEditando(null);
    setLinkProduto('');
    setDescricaoCurta('');
    setDescricaoTecnica('');
    setMarca('');
    setQuantidade(1);
    setValorUnitario(150.0);
    setLanceMinimo('');
    setLanceLote('');
    setLanceLoteManual(false);
    setImagemBase64('');
    setObservacoes('');
    setMostrarObservacoes(false);
    setMostrarCampoColarMultiplos(false);
  }, [licitacaoAtual?.id]);

  // Recebe dados enviados diretamente da Calculadora de Ofertas
  useEffect(() => {
    if (!dadosCalculadoraRecebidos) return;

    const qtd = Math.max(1, Math.round(Number(dadosCalculadoraRecebidos.quantidade) || 1));
    setQuantidade(qtd);

    if (dadosCalculadoraRecebidos.precoPrefeitura > 0) {
      const precoArredondado = Math.round(dadosCalculadoraRecebidos.precoPrefeitura * 100) / 100;
      setValorUnitario(precoArredondado);
      setValorUnitarioTexto(formatarNumeroPtBr(precoArredondado));
    }

    const limUn = Math.round((dadosCalculadoraRecebidos.limiteUnidade || 0) * 100) / 100;
    const limLote = Math.round((dadosCalculadoraRecebidos.limiteLote || 0) * 100) / 100;

    if (limUn > 0) {
      setLanceMinimo(formatarNumeroPtBr(limUn));
    } else {
      setLanceMinimo('');
    }

    if (limLote > 0) {
      setLanceLote(formatarNumeroPtBr(limLote));
      const esperado = Math.round(limUn * qtd * 100) / 100;
      setLanceLoteManual(limUn <= 0 || Math.abs(limLote - esperado) > 0.02);
    } else {
      setLanceLote('');
      setLanceLoteManual(false);
    }

    setNotificacao({
      tipo: 'sucesso',
      texto: 'Dados da calculadora preenchidos: Quantidade, Valor Unitário, Lance Mínimo e Lance Lote!',
    });

    onConsumirDadosCalculadora?.();
  }, [dadosCalculadoraRecebidos?.idEnvio]);

  // Forçar salvamento garantido na nuvem e no armazenamento local
  const handleForcarSalvar = async () => {
    if (!licitacaoAtual) return;
    setSalvandoManual(true);
    setFeedbackSalvar(null);
    try {
      if (onForcarSalvarProposta) {
        await onForcarSalvarProposta(licitacaoAtual.id);
      }
      const agora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setUltimoSalvoTimestamp(agora);
      setFeedbackSalvar({
        tipo: 'sucesso',
        mensagem: `✓ Salvo com sucesso às ${agora}! Todos os ${itensAtuais.length} itens sincronizados para todos os computadores.`,
      });
      setNotificacao({
        tipo: 'sucesso',
        texto: `✓ Salvo com sucesso às ${agora}!`,
      });
    } catch (err: any) {
      const msgErro = err?.message || 'Falha de conexão';
      setFeedbackSalvar({
        tipo: 'erro',
        mensagem: `❌ Erro ao salvar: ${msgErro}. Verifique a conexão com a internet.`,
      });
      setNotificacao({
        tipo: 'erro',
        texto: '❌ Erro ao salvar.',
      });
    } finally {
      setSalvandoManual(false);
    }
  };

  // Copiar link para área de transferência com feedback visual temporário
  const handleCopiarLink = (url: string) => {
    navigator.clipboard.writeText(url);
    setLinkCopiadoFeedback(url);
    setTimeout(() => {
      setLinkCopiadoFeedback(prev => (prev === url ? null : prev));
    }, 2200);
  };

  // Extrai nome amigável/domínio do link para exibição ultra-compacta
  const extrairDominio = (url: string): string => {
    try {
      const semProtocolo = url.trim();
      const urlObj = new URL(semProtocolo.startsWith('http') ? semProtocolo : `https://${semProtocolo}`);
      let host = urlObj.hostname.replace(/^www\./, '');
      if (host.length > 22) {
        host = host.slice(0, 20) + '…';
      }
      return host;
    } catch {
      return 'Link';
    }
  };

  // Extrai lista única de links válidos da string armazenada
  const extrairListaLinks = (texto?: string): string[] => {
    if (!texto) return [];
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const matches = texto.match(urlRegex);
    if (!matches) return [];
    return Array.from(new Set(matches.map(l => l.trim())));
  };

  const linksAtuaisFormulario = useMemo(() => {
    return extrairListaLinks(observacoes);
  }, [observacoes]);

  const handleAdicionarLink = () => {
    let linkLimpo = novoLinkInput.trim();
    if (!linkLimpo) return;
    if (!linkLimpo.startsWith('http://') && !linkLimpo.startsWith('https://')) {
      linkLimpo = `https://${linkLimpo}`;
    }
    const linksExistentes = extrairListaLinks(observacoes);
    if (!linksExistentes.includes(linkLimpo)) {
      const novos = [...linksExistentes, linkLimpo];
      setObservacoes(novos.join('\n'));
    }
    setNovoLinkInput('');
  };

  const handleRemoverLink = (linkParaRemover: string) => {
    const linksExistentes = extrairListaLinks(observacoes);
    const filtrados = linksExistentes.filter(l => l !== linkParaRemover);
    setObservacoes(filtrados.join('\n'));
  };

  const handleColarMultiplosLinks = (textoColado: string) => {
    const linksDetectados = extrairListaLinks(textoColado);
    if (linksDetectados.length === 0) return;
    const linksExistentes = extrairListaLinks(observacoes);
    const combinados = Array.from(new Set([...linksExistentes, ...linksDetectados]));
    setObservacoes(combinados.join('\n'));
  };

  // Referência para rolar até o formulário ao clicar em editar
  const formularioItemRef = useRef<HTMLDivElement>(null);

  // Estado para indicar se estamos editando um item já existente
  const [idItemEditando, setIdItemEditando] = useState<number | null>(null);

  // Modal para editar apenas lances de um item existente na tabela
  const [itemEditandoLances, setItemEditandoLances] = useState<ItemLicitacao | null>(null);
  const [editLanceMinimo, setEditLanceMinimo] = useState<string>('');
  const [editLanceLote, setEditLanceLote] = useState<string>('');
  const [editLanceLoteManual, setEditLanceLoteManual] = useState<boolean>(false);

  // Modal para análise de Lucro Líquido & Margem (%) de um item da proposta
  const [itemParaCalculoLucro, setItemParaCalculoLucro] = useState<ItemLicitacao | null>(null);

  // Menu de contexto (botão direito) na tabela de pré-visualização
  const [menuContextoItem, setMenuContextoItem] = useState<{
    item: ItemLicitacao;
    x: number;
    y: number;
  } | null>(null);
  const menuContextoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuContextoItem) return;

    const handleFecharFora = (event: MouseEvent) => {
      if (menuContextoRef.current && !menuContextoRef.current.contains(event.target as Node)) {
        setMenuContextoItem(null);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuContextoItem(null);
      }
    };
    const handleScrollOuResize = () => setMenuContextoItem(null);

    document.addEventListener('mousedown', handleFecharFora);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('scroll', handleScrollOuResize, true);
    window.addEventListener('resize', handleScrollOuResize);
    return () => {
      document.removeEventListener('mousedown', handleFecharFora);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('scroll', handleScrollOuResize, true);
      window.removeEventListener('resize', handleScrollOuResize);
    };
  }, [menuContextoItem]);

  useEffect(() => {
    if (!menuContextoItem || !menuContextoRef.current) return;
    const rect = menuContextoRef.current.getBoundingClientRect();
    let nx = menuContextoItem.x;
    let ny = menuContextoItem.y;
    const margem = 10;
    if (rect.right > window.innerWidth - margem) {
      nx = Math.max(margem, window.innerWidth - rect.width - margem);
    }
    if (rect.bottom > window.innerHeight - margem) {
      ny = Math.max(margem, window.innerHeight - rect.height - margem);
    }
    if (nx !== menuContextoItem.x || ny !== menuContextoItem.y) {
      setMenuContextoItem(prev => (prev ? { ...prev, x: nx, y: ny } : null));
    }
  }, [menuContextoItem]);

  const handleAbrirMenuContexto = (e: React.MouseEvent, item: ItemLicitacao) => {
    e.preventDefault();
    e.stopPropagation();
    const xInicial = Math.max(10, Math.min(e.clientX, window.innerWidth - 260));
    const yInicial = Math.max(10, Math.min(e.clientY, window.innerHeight - 360));
    setMenuContextoItem({ item, x: xInicial, y: yInicial });
  };

  const handleDuplicarItem = (item: ItemLicitacao) => {
    const proximoNum = calcularProximoNumeroInteiro(itensAtuais);
    const { id: _idDescartado, ...dadosSemId } = item;
    const qtd = Number(item.quantidade) || 1;
    const unit = Number(item.valor_unitario) || 0;

    onAdicionarItem({
      ...dadosSemId,
      licitacao_id: licitacaoAtual ? licitacaoAtual.id : item.licitacao_id,
      num_item: proximoNum,
      valor_total: qtd * unit,
      selecionado: true,
    });

    if (idItemEditando === null) {
      setNumItem(proximoNum + 1);
      setNumItemTexto(String(proximoNum + 1));
    }

    setNotificacao({
      tipo: 'sucesso',
      texto: `Item #${item.num_item} duplicado como Item #${proximoNum}!`,
    });
  };

  const handleSalvarLucroItem = (
    itemId: number,
    dados: {
      valor_ganho: number;
      custo_fornecedor: number;
      aliquota_imposto: number;
      outros_custos?: number;
    }
  ) => {
    const itemExistente = itens.find(i => Number(i.id) === Number(itemId));
    if (itemExistente && onAtualizarItem) {
      onAtualizarItem({
        ...itemExistente,
        valor_ganho: dados.valor_ganho > 0 ? dados.valor_ganho : undefined,
        custo_fornecedor: dados.custo_fornecedor > 0 ? dados.custo_fornecedor : undefined,
        aliquota_imposto: dados.aliquota_imposto,
        outros_custos: dados.outros_custos,
      });
      setNotificacao({
        tipo: 'sucesso',
        texto: `Análise de lucro do Item #${itemExistente.num_item} salva com sucesso!`,
      });
    }
  };

  // Cancelar a edição do item e restaurar formulário para cadastro
  const handleCancelarEdicao = () => {
    setIdItemEditando(null);
    const proxNum = calcularProximoNumeroInteiro(itensAtuais);
    setNumItem(proxNum);
    setNumItemTexto(String(proxNum));
    setLinkProduto('');
    setDescricaoCurta('');
    setDescricaoTecnica('');
    setMarca('');
    setQuantidade(1);
    setValorUnitario(150.0);
    setValorUnitarioTexto('150,00');
    setLanceMinimo('');
    setLanceLote('');
    setLanceLoteManual(false);
    setImagemBase64('');
    setObservacoes('');
    setNovoLinkInput('');
    setMostrarCampoColarMultiplos(false);
    setMostrarObservacoes(false);
  };

  // Carregar os dados completos do item no formulário para edição
  const handleCarregarItemParaEdicao = (item: ItemLicitacao) => {
    setIdItemEditando(item.id);
    setNumItem(item.num_item);
    setNumItemTexto(String(item.num_item));
    setLinkProduto(item.link_produto || '');
    setDescricaoCurta(item.descricao_curta);
    setDescricaoTecnica(item.descricao_tecnica);
    setMarca(item.marca);
    setQuantidade(item.quantidade);
    setValorUnitario(item.valor_unitario);
    setValorUnitarioTexto(formatarNumeroPtBr(item.valor_unitario));
    const minCarregado =
      item.lance_minimo !== undefined && item.lance_minimo > 0 ? item.lance_minimo : 0;
    const loteCarregado =
      item.lance_lote !== undefined && item.lance_lote > 0 ? item.lance_lote : 0;
    const esperadoAuto =
      minCarregado > 0 ? Number((minCarregado * item.quantidade).toFixed(2)) : 0;
    const ehPersonalizado =
      loteCarregado > 0 && minCarregado > 0 && Math.abs(loteCarregado - esperadoAuto) > 0.02;

    setLanceMinimo(minCarregado > 0 ? formatarNumeroPtBr(minCarregado) : '');
    setLanceLote(loteCarregado > 0 ? formatarNumeroPtBr(loteCarregado) : '');
    setLanceLoteManual(ehPersonalizado);
    setImagemBase64(item.caminho_imagem || '');
    setObservacoes(item.observacoes || '');
    setNovoLinkInput('');
    setMostrarCampoColarMultiplos(false);
    const temLinks = extrairListaLinks(item.observacoes).length > 0;
    setMostrarObservacoes(temLinks);

    // Rola suavemente até o formulário
    formularioItemRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

    setNotificacao({
      tipo: 'sucesso',
      texto: `Item #${item.num_item} carregado no formulário acima. Faça as alterações e clique em "Salvar Alterações".`,
    });
  };

  // Remover foto de um item diretamente pela tabela ou formulário
  const handleRemoverFotoItemDireto = (item: ItemLicitacao) => {
    if (onAtualizarItem) {
      onAtualizarItem({
        ...item,
        caminho_imagem: '',
      });
      if (idItemEditando === item.id) {
        setImagemBase64('');
      }
      setNotificacao({
        tipo: 'sucesso',
        texto: `Foto do Item #${item.num_item} removida com sucesso!`,
      });
    }
  };

  // Real-time item calculation
  const valorTotalLinha = (quantidade || 0) * (valorUnitario || 0);

  // O total da proposta e o valor por extenso refletem os itens selecionados para o PDF
  const totalGeral = useMemo(() => {
    return itensSelecionados.reduce((acc, it) => acc + (it.valor_total || it.quantidade * it.valor_unitario), 0);
  }, [itensSelecionados]);

  const extensoGeral = useMemo(() => {
    return valorPorExtensoPtBr(totalGeral);
  }, [totalGeral]);

  // Função centralizada para processar e comprimir qualquer imagem (upload ou colada via Ctrl+V)
  const processarArquivoImagem = async (file: File | Blob) => {
    try {
      const compactBase64 = await redimensionarEComprimirImagem(file);
      setImagemBase64(compactBase64);
      return true;
    } catch {
      return new Promise<boolean>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => {
          setImagemBase64(reader.result as string);
          resolve(true);
        };
        reader.onerror = () => resolve(false);
        reader.readAsDataURL(file);
      });
    }
  };

  // Image upload handler para arquivos selecionados do computador
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setNotificacao({ tipo: 'erro', texto: 'Selecione uma imagem válida no formato PNG ou JPG.' });
      return;
    }

    await processarArquivoImagem(file);
    setNotificacao({ tipo: 'sucesso', texto: 'Foto do produto anexada com sucesso!' });
    // Reseta o input para permitir selecionar o mesmo arquivo novamente se necessário
    e.target.value = '';
  };

  // Handler para colar imagem diretamente da Área de Transferência (botão Colar)
  const handleColarImagemClipboard = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.read) {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          const imgType = item.types.find(t => t.startsWith('image/'));
          if (imgType) {
            const blob = await item.getType(imgType);
            await processarArquivoImagem(blob);
            setNotificacao({
              tipo: 'sucesso',
              texto: 'Foto do produto colada com sucesso da área de transferência!',
            });
            return;
          }
        }
        setNotificacao({
          tipo: 'erro',
          texto: 'Nenhuma imagem copiada encontrada na área de transferência. Copie uma imagem primeiro (com botão direito "Copiar Imagem" ou PrintScreen / Snipping Tool / Ctrl+C).',
        });
      } else {
        setNotificacao({
          tipo: 'erro',
          texto: 'Use o atalho Ctrl+V no teclado para colar a imagem diretamente nesta tela.',
        });
      }
    } catch (err) {
      console.warn('Clipboard read error:', err);
      setNotificacao({
        tipo: 'erro',
        texto: 'Para colar direto pelo navegador, você também pode pressionar Ctrl+V no teclado.',
      });
    }
  };

  // Listener global de teclado (Ctrl + V) para colar imagem de forma instantânea
  useEffect(() => {
    const handlePaste = async (e: ClipboardEvent) => {
      if (!e.clipboardData) return;
      const items = e.clipboardData.items;

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            await processarArquivoImagem(file);
            setNotificacao({
              tipo: 'sucesso',
              texto: 'Foto do produto colada com sucesso via atalho Ctrl+V!',
            });
            break;
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => {
      window.removeEventListener('paste', handlePaste);
    };
  }, []);

  // Form submit (salva novo item ou atualiza item existente)
  const handleSalvarItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!licitacaoAtual) {
      setNotificacao({ tipo: 'erro', texto: 'Selecione uma licitação válida.' });
      return;
    }
    if (!descricaoCurta.trim() || !extrairTextoPuroDescricao(descricaoTecnica).trim() || !marca.trim()) {
      setNotificacao({ tipo: 'erro', texto: 'Preencha o título, a descrição técnica e a marca do produto.' });
      return;
    }

    const numItemNormalizado = parseFloat(numItemTexto.replace(/,/g, '.'));
    if (isNaN(numItemNormalizado) || numItemNormalizado <= 0) {
      setNotificacao({ tipo: 'erro', texto: 'Informe um número de item válido (ex: 1 ou 6.1).' });
      return;
    }

    const descTecnicaLimpa = limparTextoDescricaoTecnica(descricaoTecnica).trim();

    const parsedMinimo = parseMoedaBrasileira(lanceMinimo);
    const parsedLote = parseMoedaBrasileira(lanceLote);
    const qtdInteira = Math.max(1, Math.round(Number(quantidade)));
    const vUnit = Number(valorUnitario);

    // SE ESTIVER EM MODO DE EDIÇÃO DE ITEM EXISTENTE:
    if (idItemEditando) {
      const itemExistente = itens.find(i => Number(i.id) === Number(idItemEditando));
      if (itemExistente && onAtualizarItem) {
        onAtualizarItem({
          ...itemExistente,
          num_item: numItemNormalizado,
          link_produto: linkProduto.trim() || undefined,
          descricao_curta: descricaoCurta.trim(),
          descricao_tecnica: descTecnicaLimpa,
          marca: marca.trim(),
          quantidade: qtdInteira,
          valor_unitario: vUnit,
          valor_total: qtdInteira * vUnit,
          caminho_imagem: imagemBase64.trim() ? imagemBase64 : '',
          lance_minimo: parsedMinimo !== undefined && !isNaN(parsedMinimo) ? parsedMinimo : undefined,
          lance_lote: parsedLote !== undefined && !isNaN(parsedLote) ? parsedLote : undefined,
          observacoes: observacoes.trim() || undefined,
        });

        setNotificacao({
          tipo: 'sucesso',
          texto: `Item #${numItemNormalizado} atualizado com sucesso na proposta!`,
        });
        handleCancelarEdicao();
        return;
      }
    }

    // MODO DE CRIAÇÃO DE NOVO ITEM:
    onAdicionarItem({
      licitacao_id: Number(licitacaoAtual.id),
      num_item: numItemNormalizado,
      link_produto: linkProduto.trim() || undefined,
      descricao_curta: descricaoCurta.trim(),
      descricao_tecnica: descTecnicaLimpa,
      marca: marca.trim(),
      quantidade: qtdInteira,
      valor_unitario: vUnit,
      valor_total: qtdInteira * vUnit,
      caminho_imagem: imagemBase64.trim() ? imagemBase64 : undefined,
      lance_minimo: parsedMinimo !== undefined && !isNaN(parsedMinimo) ? parsedMinimo : undefined,
      lance_lote: parsedLote !== undefined && !isNaN(parsedLote) ? parsedLote : undefined,
      selecionado: true, // Por padrão quando salvar proposta esse quadrinho já vem marcado
      observacoes: observacoes.trim() || undefined,
    });

    // Reset for next item
    const proxItem = calcularProximoAposSalvar(numItemNormalizado);
    setNumItem(proxItem);
    setNumItemTexto(String(proxItem));
    setLinkProduto('');
    setDescricaoCurta('');
    setDescricaoTecnica('');
    setMarca('');
    setValorUnitario(150.0);
    setValorUnitarioTexto('150,00');
    setLanceMinimo('');
    setLanceLote('');
    setLanceLoteManual(false);
    setImagemBase64('');
    setObservacoes('');
    setMostrarObservacoes(false);
    setNotificacao({ tipo: 'sucesso', texto: `Item #${numItemNormalizado} salvo com sucesso na licitação!` });
  };

  const abrirModalEditarLances = (item: ItemLicitacao) => {
    setItemEditandoLances(item);
    const minCarregado =
      item.lance_minimo !== undefined && item.lance_minimo > 0 ? item.lance_minimo : 0;
    const loteCarregado =
      item.lance_lote !== undefined && item.lance_lote > 0 ? item.lance_lote : 0;
    const esperadoAuto =
      minCarregado > 0 ? Number((minCarregado * item.quantidade).toFixed(2)) : 0;
    const ehPersonalizado =
      loteCarregado > 0 && minCarregado > 0 && Math.abs(loteCarregado - esperadoAuto) > 0.02;

    setEditLanceMinimo(minCarregado > 0 ? formatarNumeroPtBr(minCarregado) : '');
    setEditLanceLote(loteCarregado > 0 ? formatarNumeroPtBr(loteCarregado) : '');
    setEditLanceLoteManual(ehPersonalizado);
  };

  const handleSalvarEdicaoLances = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemEditandoLances || !onAtualizarItem) return;

    const parsedMinimo = parseMoedaBrasileira(editLanceMinimo);
    const parsedLote = parseMoedaBrasileira(editLanceLote);

    const itemAtualizado: ItemLicitacao = {
      ...itemEditandoLances,
      lance_minimo: parsedMinimo !== undefined && !isNaN(parsedMinimo) ? parsedMinimo : undefined,
      lance_lote: parsedLote !== undefined && !isNaN(parsedLote) ? parsedLote : undefined,
    };

    onAtualizarItem(itemAtualizado);
    setItemEditandoLances(null);
    setNotificacao({
      tipo: 'sucesso',
      texto: `Lances do Item #${itemEditandoLances.num_item} atualizados com sucesso!`,
    });
  };

  return (
    <div className={`space-y-6 transition-all duration-300 ${calculadoraFixaAberta ? 'xl:mr-[400px]' : ''}`}>
      {/* Toast Notification */}
      {notificacao && (
        <div
          className={`p-3.5 rounded-lg text-xs font-semibold flex items-center justify-between ${
            notificacao.tipo === 'sucesso'
              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
              : 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {notificacao.tipo === 'sucesso' ? (
              <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            )}
            <span>{notificacao.texto}</span>
          </div>
          <button
            onClick={() => setNotificacao(null)}
            className="text-xs font-bold text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer ml-3"
          >
            ✕
          </button>
        </div>
      )}

      {/* ==================================================================== */}
      {/* CARD 1: SELETOR DE LICITAÇÃO ATIVA & DATA DA PROPOSTA */}
      {/* ==================================================================== */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          {/* Seletor de Licitação */}
          <div className="flex-1">
            <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-1.5">
              1. Selecione a Licitação para Montar a Proposta:
            </label>
            <div className="relative">
              <select
                value={licitacaoAtual?.id ?? (licitacaoSelecionadaId ?? '')}
                onChange={e => onSelecionarLicitacao(Number(e.target.value))}
                className="w-full bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-md px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-white focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500 cursor-pointer"
              >
                {licitacoes.map(lic => {
                  const itensDesta = itens.filter(i => Number(i.licitacao_id) === Number(lic.id));
                  const itensMarcados = itensDesta.filter(i => i.selecionado !== false);
                  return (
                    <option key={lic.id} value={lic.id}>
                      Processo: {lic.processo_pregao} | {lic.orgao} ({lic.modalidade}) • [{itensMarcados.length}/{itensDesta.length} itens marcados]
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          {/* Campo de Data Específica Desta Licitação para o PDF */}
          {licitacaoAtual && (
            <div className="w-full lg:w-56 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-md p-2.5 shrink-0">
              <label className="text-[11px] font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5 mb-1.5">
                <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                Data no Documento PDF:
              </label>
              <input
                type="date"
                value={converterParaFormatoInputDate(licitacaoAtual.data_proposta || licitacaoAtual.data_cadastro)}
                onChange={e => onAtualizarDataProposta?.(licitacaoAtual.id, e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900 dark:text-white focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500 cursor-pointer"
                title="Data específica impressa na proposta desta licitação"
              />
            </div>
          )}

          {licitacaoAtual && (
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 pt-3 lg:pt-0 lg:pl-4">
              <div>
                <span className="font-semibold text-slate-900 dark:text-white block">Modalidade:</span>
                <span>{licitacaoAtual.modalidade}</span>
              </div>
              <div>
                <span className="font-semibold text-slate-900 dark:text-white block">Responsável:</span>
                <span className="font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-1">
                  👤 {licitacaoAtual.responsavel || 'Gustavo'}
                </span>
              </div>
              <div>
                <span className="font-semibold text-slate-900 dark:text-white block">No PDF da Proposta:</span>
                <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                  {itensSelecionados.length} de {itensAtuais.length} itens
                </span>
              </div>

              {/* Seletor de UF (Estado da Licitação) */}
              <div className="flex flex-col items-start gap-1 shrink-0">
                <span className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5 text-xs">
                  <MapPin className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span>Estado da Licitação (UF):</span>
                </span>
                <div className="flex items-center gap-2">
                  <select
                    value={licitacaoAtual.uf || detectarEstado(licitacaoAtual.orgao)}
                    onChange={e => {
                      const novaUf = e.target.value;
                      if (onAtualizarUfLicitacao) {
                        onAtualizarUfLicitacao(licitacaoAtual.id, novaUf);
                      }
                      setNotificacao({
                        tipo: 'sucesso',
                        texto: `Estado da licitação atualizado para ${novaUf}! Refletido na aba de Análise.`,
                      });
                    }}
                    className="px-3 py-1.5 text-xs font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500 cursor-pointer font-mono"
                    title="Selecione o estado (UF) desta prefeitura/órgão para mapeamento nas análises e mapa do Brasil"
                  >
                    {ESTADOS_BRASIL_OPCOES.map(est => (
                      <option key={est.sigla} value={est.sigla}>
                        {est.nome}
                      </option>
                    ))}
                  </select>
                  <span className="text-xs font-mono font-bold px-2 py-1 rounded bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-700/60">
                    {licitacaoAtual.uf || detectarEstado(licitacaoAtual.orgao)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ==================================================================== */}
      {/* CARD 2: FORMULÁRIO DE CADASTRO OU EDIÇÃO COMPLETA DE ITEM */}
      {/* ==================================================================== */}
      <div
        ref={formularioItemRef}
        className={`bg-white dark:bg-[#0F172A] border rounded-lg p-6 transition-colors ${
          idItemEditando
            ? 'border-amber-400 dark:border-amber-500'
            : 'border-slate-200 dark:border-slate-800'
        }`}
      >
        <div className="border-b border-slate-100 dark:border-slate-800 pb-3 mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              {idItemEditando ? (
                <Edit3 className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              ) : (
                <Layers className="w-4 h-4 text-[#0F2C59] dark:text-blue-400" />
              )}
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {idItemEditando
                  ? `Editar Item #${numItem} do Catálogo e Proposta`
                  : 'Adicionar Novo Item ao Catálogo e Proposta'}
              </h3>
              {idItemEditando && (
                <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-800 px-2 py-0.5 rounded">
                  Editando Item
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {idItemEditando
                ? 'Altere quaisquer dados deste item (descrição, fotos, marca, valores) e clique em Salvar Alterações.'
                : 'Cadastre as especificações do produto, valores de cotação e lances de pregão.'}
            </p>
          </div>

          {idItemEditando && (
            <button
              type="button"
              onClick={handleCancelarEdicao}
              className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 px-3 py-1.5 rounded-md transition-colors cursor-pointer flex items-center gap-1 self-start sm:self-auto shrink-0"
            >
              <X className="w-3.5 h-3.5" />
              Cancelar Edição
            </button>
          )}
        </div>

        <form onSubmit={handleSalvarItem} className="space-y-4">
          {/* Linha 1: Item nº, Marca, Link */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Item Nº
              </label>
              <input
                type="text"
                inputMode="decimal"
                required
                value={numItemTexto}
                onChange={e => {
                  const semVirgula = e.target.value.replace(/,/g, '.').replace(/[^\d.]/g, '');
                  const partes = semVirgula.split('.');
                  const limpo =
                    partes.length > 2 ? `${partes[0]}.${partes.slice(1).join('')}` : semVirgula;
                  setNumItemTexto(limpo);
                  const parsed = parseFloat(limpo);
                  if (!isNaN(parsed) && parsed > 0) {
                    setNumItem(parsed);
                  }
                }}
                onBlur={() => {
                  const parsed = parseFloat(numItemTexto.replace(/,/g, '.'));
                  if (!isNaN(parsed) && parsed > 0) {
                    setNumItem(parsed);
                    setNumItemTexto(String(parsed));
                  } else {
                    setNumItemTexto(String(numItem));
                  }
                }}
                placeholder="Ex: 1 ou 6.1"
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-md font-mono tabular-nums focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500 font-bold"
              />
            </div>

            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                MARCA
              </label>
              <input
                type="text"
                required
                value={marca}
                onChange={e => setMarca(e.target.value)}
                placeholder="Ex: Dell Latitude 5440 / Lenovo T14"
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-md focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500"
              />
            </div>

            <div className="sm:col-span-6">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Link da Loja / Fabricante (Opcional)
              </label>
              <div className="relative">
                <Globe className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="url"
                  value={linkProduto}
                  onChange={e => setLinkProduto(e.target.value)}
                  placeholder="https://..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-md focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Título do Produto (Para a Tabela de Proposta do Edital) */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              TÍTULO
            </label>
            <input
              type="text"
              required
              value={descricaoCurta}
              onChange={e => setDescricaoCurta(e.target.value)}
              placeholder="Ex: Notebook Corporativo Core i7 16GB SSD 512GB 14 FHD Windows 11 Pro"
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-md focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500"
            />
          </div>

          {/* Descrição Técnica Formatada (Para o Catálogo Ilustrativo) */}
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                DESCRIÇÃO TÉCNICA
              </label>
              <button
                type="button"
                onClick={() => setMostrarObservacoes(prev => !prev)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors flex items-center gap-1.5 cursor-pointer self-start sm:self-auto ${
                  mostrarObservacoes || linksAtuaisFormulario.length > 0
                    ? 'bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/70 border-blue-300 dark:border-blue-800 text-blue-900 dark:text-blue-200 font-bold'
                    : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
                title="Abrir diretório de links reservas deste item"
              >
                <LinkIcon className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Links Reservas</span>
                {linksAtuaisFormulario.length > 0 && (
                  <span className="inline-flex items-center justify-center px-1.5 py-0.2 text-[10px] font-bold rounded bg-blue-600 text-white leading-tight font-mono">
                    {linksAtuaisFormulario.length}
                  </span>
                )}
              </button>
            </div>
            <EditorDescricaoTecnica
              value={descricaoTecnica}
              onChange={setDescricaoTecnica}
              placeholder="Cole ou digite aqui a descrição técnica formatada do produto (negrito, itálico, sublinhado, listas ou Enter para novo parágrafo)..."
            />

            {/* Diretório de Links Reservas */}
            {mostrarObservacoes && (
              <div className="bg-slate-50 dark:bg-slate-900/60 border border-blue-200 dark:border-blue-800/60 rounded-lg p-3.5 mt-2.5">
                <div className="flex items-center gap-1.5 mb-2 pb-1.5 border-b border-slate-200 dark:border-slate-800">
                  <LinkIcon className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Diretório de Links Reservas (Fornecedores & Cotações)
                  </span>
                </div>

                {/* Barra de Adicionar Link */}
                <div className="flex items-center gap-2 mb-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      value={novoLinkInput}
                      onChange={e => setNovoLinkInput(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAdicionarLink();
                        }
                      }}
                      placeholder="Cole aqui o link do fornecedor reserva (ex: Mercado Livre, Amazon, Distribuidor...)"
                      className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-hidden focus:border-blue-500 text-slate-900 dark:text-white placeholder:text-slate-400 font-mono"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAdicionarLink}
                    disabled={!novoLinkInput.trim()}
                    className="px-3.5 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Adicionar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMostrarCampoColarMultiplos(prev => !prev)}
                    className="px-2.5 py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-md transition-colors cursor-pointer shrink-0"
                    title="Colar vários links de uma vez"
                  >
                    {mostrarCampoColarMultiplos ? 'Fechar lote' : 'Colar em lote'}
                  </button>
                </div>

                {/* Área opcional para colar múltiplos links de uma só vez */}
                {mostrarCampoColarMultiplos && (
                  <div className="mb-2.5 p-2.5 bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-md">
                    <span className="text-[11px] font-bold text-blue-950 dark:text-blue-200 block mb-1">
                      Colar múltiplos links de uma vez:
                    </span>
                    <textarea
                      rows={3}
                      placeholder={"Cole aqui uma lista de links (um por linha ou no meio de um texto):\nhttps://produto.mercadolivre.com.br/...\nhttps://kabum.com.br/..."}
                      onChange={e => {
                        handleColarMultiplosLinks(e.target.value);
                        e.target.value = '';
                      }}
                      className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-blue-300 dark:border-blue-700 rounded-md focus:outline-hidden text-slate-900 dark:text-white font-mono"
                    />
                    <span className="text-[10px] text-blue-700 dark:text-blue-400 mt-1 block">
                      Os links serão identificados e adicionados imediatamente à lista abaixo.
                    </span>
                  </div>
                )}

                {/* Lista de Links Catalogados no Diretório */}
                {linksAtuaisFormulario.length === 0 ? (
                  <div className="p-3 text-center text-slate-400 text-xs bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-700 rounded-md">
                    Nenhum link reserva adicionado ainda. Cole uma URL acima para catalogar fornecedores reservas.
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                    {linksAtuaisFormulario.map((link, idx) => {
                      const dominio = extrairDominio(link);
                      const foiCopiado = linkCopiadoFeedback === link;

                      return (
                        <div
                          key={idx}
                          className="flex items-center justify-between gap-2 p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md hover:border-blue-300 dark:hover:border-blue-500 transition-colors"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-5 h-5 rounded bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 flex items-center justify-center text-[10px] font-bold shrink-0 font-mono">
                              {idx + 1}
                            </span>
                            <span className="text-xs font-bold text-slate-900 dark:text-white shrink-0">
                              {dominio}
                            </span>
                            <span className="text-[11px] text-slate-400 font-mono truncate max-w-sm sm:max-w-md" title={link}>
                              {link}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <a
                              href={link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2 py-1 text-[11px] font-semibold text-blue-700 dark:text-blue-300 hover:text-blue-900 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded border border-blue-200 dark:border-blue-800 flex items-center gap-1 cursor-pointer transition-colors"
                              title="Abrir link no navegador"
                            >
                              <ExternalLink className="w-3 h-3 text-blue-500" />
                              <span>Abrir</span>
                            </a>
                            <button
                              type="button"
                              onClick={() => handleCopiarLink(link)}
                              className={`px-2 py-1 text-[11px] font-semibold rounded border cursor-pointer flex items-center gap-1 transition-colors ${
                                foiCopiado
                                  ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-800 font-bold'
                                  : 'text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700'
                              }`}
                              title="Copiar link"
                            >
                              {foiCopiado ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-600" />
                                  <span>Copiado!</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3 text-slate-500" />
                                  <span>Copiar</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoverLink(link)}
                              className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded transition-colors cursor-pointer ml-0.5"
                              title="Remover este link do diretório"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Cálculos por Linha e Imagem */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Quantidade (Inteiro) *
              </label>
              <input
                type="number"
                min="1"
                step="1"
                required
                value={quantidade}
                onChange={e => {
                  const val = parseInt(e.target.value, 10);
                  const novaQtd = isNaN(val) ? 1 : Math.max(1, val);
                  setQuantidade(novaQtd);
                  if (!lanceLoteManual) {
                    const numMin = parseMoedaBrasileira(lanceMinimo);
                    if (numMin !== undefined && numMin > 0 && novaQtd > 0) {
                      setLanceLote(formatarNumeroPtBr(numMin * novaQtd));
                    } else if (!lanceMinimo.trim()) {
                      setLanceLote('');
                    }
                  }
                }}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-md font-mono tabular-nums focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Valor Unitário (R$) *
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-mono font-semibold">
                  R$
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={valorUnitarioTexto}
                  onChange={e => {
                    const raw = e.target.value;
                    setValorUnitarioTexto(raw);
                    const parsed = parseMoedaBrasileira(raw);
                    if (parsed !== undefined && !isNaN(parsed)) {
                      setValorUnitario(parsed);
                    }
                  }}
                  onPaste={e => {
                    e.preventDefault();
                    const text = e.clipboardData.getData('text');
                    const parsed = parseMoedaBrasileira(text);
                    if (parsed !== undefined && !isNaN(parsed)) {
                      setValorUnitario(parsed);
                      setValorUnitarioTexto(formatarNumeroPtBr(parsed));
                    } else {
                      setValorUnitarioTexto(text);
                    }
                  }}
                  onBlur={() => {
                    const parsed = parseMoedaBrasileira(valorUnitarioTexto);
                    if (parsed !== undefined && parsed > 0) {
                      setValorUnitario(parsed);
                      setValorUnitarioTexto(formatarNumeroPtBr(parsed));
                    }
                  }}
                  placeholder="Ex: 2.530,57"
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-md font-mono tabular-nums focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500"
                />
              </div>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                Valor Total por Linha (Cálculo)
              </label>
              <div className="px-3 py-2 bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md font-bold font-mono tabular-nums text-slate-800 dark:text-white text-xs">
                {formatarMoeda(valorTotalLinha)}
              </div>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Foto do Produto (Catálogo)
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <label
                  className="flex items-center justify-center gap-1.5 px-2.5 py-2 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700 border border-dashed border-slate-300 dark:border-slate-700 rounded-md cursor-pointer text-xs text-slate-700 dark:text-slate-300 transition-colors"
                  title="Selecionar imagem salva no computador"
                >
                  <Upload className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                  <span className="truncate">{imagemBase64 ? 'Arquivo' : 'Upload'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/jpg"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleColarImagemClipboard}
                  className="flex items-center justify-center gap-1.5 px-2.5 py-2 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200 dark:border-blue-800/60 rounded-md cursor-pointer text-xs font-semibold text-[#0F2C59] dark:text-blue-300 transition-colors"
                  title="Colar imagem diretamente da área de transferência (Ctrl+V) sem precisar salvar arquivo no computador"
                >
                  <ClipboardPaste className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                  <span className="truncate">Colar</span>
                </button>
              </div>
            </div>
          </div>

          {/* ==================================================================== */}
          {/* CAMPOS: LANCE MÍNIMO E LANCE LOTE (LANCES DE PREGÃO) */}
          {/* ==================================================================== */}
          <div className="bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/50 rounded-md p-3.5 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-400">
              <Target className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              Lances de Pregão
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Lance Mínimo (R$){' '}
                  <span className="text-slate-400 dark:text-slate-500 font-normal">
                    (Unitário mínimo aceito no pregão)
                  </span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 font-mono font-semibold">
                    R$
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={lanceMinimo}
                    onChange={e => {
                      const val = e.target.value;
                      setLanceMinimo(val);
                      if (!lanceLoteManual) {
                        if (!val.trim()) {
                          setLanceLote('');
                        } else {
                          const num = parseMoedaBrasileira(val);
                          if (num !== undefined && num > 0 && quantidade > 0) {
                            setLanceLote(formatarNumeroPtBr(num * quantidade));
                          }
                        }
                      }
                    }}
                    onPaste={e => {
                      e.preventDefault();
                      const text = e.clipboardData.getData('text');
                      const parsed = parseMoedaBrasileira(text);
                      if (parsed !== undefined && !isNaN(parsed)) {
                        setLanceMinimo(formatarNumeroPtBr(parsed));
                        if (!lanceLoteManual && quantidade > 0) {
                          setLanceLote(parsed > 0 ? formatarNumeroPtBr(parsed * quantidade) : '');
                        }
                      } else {
                        setLanceMinimo(text);
                      }
                    }}
                    onBlur={() => {
                      const num = parseMoedaBrasileira(lanceMinimo);
                      if (num !== undefined && num > 0) {
                        setLanceMinimo(formatarNumeroPtBr(num));
                        if (!lanceLoteManual && quantidade > 0) {
                          setLanceLote(formatarNumeroPtBr(num * quantidade));
                        }
                      }
                    }}
                    placeholder="Ex: 2.530,57"
                    className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 dark:text-white rounded-md font-mono tabular-nums focus:outline-hidden focus:border-amber-500 dark:focus:border-amber-400"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Lance Lote (R$){' '}
                    <span className="text-slate-400 dark:text-slate-500 font-normal">
                      {lanceLoteManual ? '(Editado manualmente)' : '(Automático: Qtd × Mín)'}
                    </span>
                  </label>
                  {lanceLoteManual && (
                    <button
                      type="button"
                      onClick={() => {
                        setLanceLoteManual(false);
                        const numMin = parseMoedaBrasileira(lanceMinimo);
                        if (numMin !== undefined && numMin > 0 && quantidade > 0) {
                          setLanceLote(formatarNumeroPtBr(numMin * quantidade));
                        } else {
                          setLanceLote('');
                        }
                      }}
                      className="text-[10px] font-semibold text-amber-700 dark:text-amber-300 hover:underline cursor-pointer whitespace-nowrap shrink-0"
                      title="Voltar ao cálculo automático (Quantidade × Lance Mínimo)"
                    >
                      Recalcular
                    </button>
                  )}
                </div>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 font-mono font-semibold">
                    R$
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={lanceLote}
                    onChange={e => {
                      const val = e.target.value;
                      setLanceLote(val);
                      setLanceLoteManual(val.trim().length > 0);
                    }}
                    onPaste={e => {
                      e.preventDefault();
                      const text = e.clipboardData.getData('text');
                      const parsed = parseMoedaBrasileira(text);
                      if (parsed !== undefined && !isNaN(parsed)) {
                        setLanceLote(formatarNumeroPtBr(parsed));
                        setLanceLoteManual(parsed > 0);
                      } else {
                        setLanceLote(text);
                        setLanceLoteManual(text.trim().length > 0);
                      }
                    }}
                    onBlur={() => {
                      const num = parseMoedaBrasileira(lanceLote);
                      if (num !== undefined && num > 0) {
                        setLanceLote(formatarNumeroPtBr(num));
                      }
                    }}
                    placeholder="Ex: 5.060,00"
                    className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 dark:text-white rounded-md font-mono tabular-nums focus:outline-hidden focus:border-amber-500 dark:focus:border-amber-400"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Imagem prévia caso exista */}
          {imagemBase64 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-md">
              <div className="flex items-center gap-3">
                <div className="w-16 h-14 bg-slate-200 dark:bg-slate-800 rounded overflow-hidden flex items-center justify-center shrink-0 border border-slate-300 dark:border-slate-700">
                  <img src={imagemBase64} alt="Prévia" className="w-full h-full object-cover" />
                </div>
                <div className="text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200 block">Foto do Produto Anexada</span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Será incluída no Catálogo de Especificações Técnicas do PDF oficial. Você também pode colar outra com <strong>Ctrl+V</strong> a qualquer momento.
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                <button
                  type="button"
                  onClick={handleColarImagemClipboard}
                  className="px-2.5 py-1.5 text-xs text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 rounded-md border border-blue-200 dark:border-blue-800 font-semibold cursor-pointer flex items-center gap-1.5 transition-colors"
                  title="Substituir foto colando da área de transferência (Ctrl+V)"
                >
                  <ClipboardPaste className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  Colar outra
                </button>
                <button
                  type="button"
                  onClick={() => setImagemBase64('')}
                  className="px-2.5 py-1.5 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-md border border-rose-200 dark:border-rose-800 font-medium cursor-pointer transition-colors"
                >
                  Remover foto
                </button>
              </div>
            </div>
          )}

          <div className="pt-3 flex items-center justify-end gap-2">
            {idItemEditando && (
              <button
                type="button"
                onClick={handleCancelarEdicao}
                className="px-4 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors cursor-pointer"
              >
                Cancelar
              </button>
            )}
            <button
              type="submit"
              className={`px-5 py-2.5 text-white text-xs font-semibold rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
                idItemEditando
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-[#0F2C59] hover:bg-[#163C78] dark:bg-blue-600 dark:hover:bg-blue-500'
              }`}
            >
              {idItemEditando ? (
                <>
                  <Check className="w-4 h-4 text-white" />
                  Salvar Alterações do Item #{numItem}
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4 text-amber-400" />
                  SALVAR
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* ==================================================================== */}
      {/* TABELA DE PRÉ-VISUALIZAÇÃO DA PROPOSTA EM TEMPO REAL COM QUADRINHOS */}
      {/* ==================================================================== */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              Tabela de Pré-visualização da Proposta Comercial
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Marque ou desmarque os itens para definir o que sairá no PDF. Clique com o botão direito em um item para opções rápidas e duplicar.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onAbrirExequibilidade && licitacaoAtual && (
              <button
                type="button"
                data-liquid-custom="true"
                onClick={() => onAbrirExequibilidade(licitacaoAtual)}
                className="group relative overflow-hidden px-3.5 py-2 text-xs font-bold rounded-md border border-teal-300 dark:border-teal-700 bg-teal-50/60 dark:bg-slate-900 text-teal-900 dark:text-teal-200 transition-colors duration-300 flex items-center gap-1.5 cursor-pointer whitespace-nowrap active:scale-95"
                title="Abrir Planilha e PDF de Exequibilidade desta licitação"
              >
                <LiquidButtonFill
                  hoverFill
                  fillClass="bg-teal-100 dark:bg-teal-600/35"
                />
                <Scale className="relative z-10 w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                <span className="relative z-10 uppercase tracking-wider">Exequibilidade</span>
              </button>
            )}
            <LiquidDownloadButton
              onClick={onGerarPdf}
              progresso={progressoPdf}
              disabled={nenhumEstaSelecionado}
              label="BAIXAR PDF"
              title={
                nenhumEstaSelecionado
                  ? 'Marque ao menos um item no quadrinho para baixar o PDF'
                  : `Baixar PDF com os ${itensSelecionados.length} itens marcados`
              }
            />
          </div>
        </div>

        {/* Barra de Aviso quando houver itens desmarcados (após o pregão) */}
        {itensAtuais.length > 0 && itensSelecionados.length < itensAtuais.length && (
          <div className="px-5 py-2.5 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
              <span>
                <strong>{itensAtuais.length - itensSelecionados.length} item(ns) desmarcado(s):</strong> O PDF e o catálogo serão gerados apenas com os <strong>{itensSelecionados.length} itens marcados</strong>.
              </span>
            </div>
            <button
              type="button"
              onClick={() => onAlternarTodosItens?.(licitacaoAtual.id, true)}
              className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer self-start sm:self-auto shrink-0"
            >
              ✓ Marcar todos novamente
            </button>
          </div>
        )}

        {itensAtuais.length === 0 ? (
          <div className="p-10 text-center text-slate-400">
            <Layers className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="text-xs">Nenhum item cadastrado para esta licitação ainda.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#0A1D37] text-white text-[11px] font-semibold uppercase tracking-wider">
                  {/* QUADRINHO GERAL: SELECIONAR TODOS */}
                  <th className="py-3 px-3 text-center w-12" title="Marcar / Desmarcar todos os itens para o PDF">
                    <div className="flex flex-col items-center justify-center gap-0.5">
                      <input
                        type="checkbox"
                        checked={todosEstaoSelecionados}
                        onChange={e => onAlternarTodosItens?.(licitacaoAtual.id, e.target.checked)}
                        title={
                          todosEstaoSelecionados
                            ? 'Desmarcar todos os itens'
                            : 'Marcar todos os itens para o PDF'
                        }
                        className="w-4 h-4 rounded text-[#0F2C59] accent-[#0F2C59] bg-white border-slate-300 focus:ring-2 focus:ring-amber-400 cursor-pointer"
                      />
                      <span className="text-[9px] font-bold tracking-tight uppercase text-white/90">
                        PDF
                      </span>
                    </div>
                  </th>
                  <th className="py-3 px-4 text-center w-14">Item</th>
                  <th className="py-3 px-4">Descrição do Produto</th>
                  <th className="py-3 px-4">Marca / Modelo</th>
                  <th className="py-3 px-4 text-center w-16">Qtd.</th>
                  <th className="py-3 px-4 text-right w-32">Valor Unit.</th>
                  <th className="py-3 px-4 text-right w-36">Valor Total</th>
                  <th className="py-3 px-4 text-center w-16">Catálogo</th>
                  <th className="py-3 px-4 text-right w-16">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {itensAtuais.map((it, idx) => {
                  const estaMarcado = it.selecionado !== false;

                  return (
                    <tr
                      key={it.id}
                      onContextMenu={(e) => handleAbrirMenuContexto(e, it)}
                      title="Clique com o botão direito para opções rápidas (incluindo Duplicar)"
                      className={`transition-colors ${
                        menuContextoItem?.item.id === it.id
                          ? 'bg-blue-50/90 dark:bg-blue-950/50 ring-1 ring-inset ring-blue-300 dark:ring-blue-700'
                          : idItemEditando === it.id
                          ? 'bg-amber-50 dark:bg-amber-950/40 font-medium'
                          : !estaMarcado
                          ? 'bg-slate-100/60 dark:bg-slate-950/40 opacity-60 text-slate-500 dark:text-slate-400'
                          : idx % 2 === 1
                          ? 'bg-slate-50/70 dark:bg-slate-900/40'
                          : 'bg-white dark:bg-[#0F172A]'
                      } hover:bg-slate-100/80 dark:hover:bg-slate-800/50`}
                    >
                      {/* QUADRINHO INDIVIDUAL POR ITEM */}
                      <td className="py-3 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={estaMarcado}
                          onChange={() => onAlternarSelecaoItem?.(it.id)}
                          title={
                            estaMarcado
                              ? 'Desmarcar item (não irá para o PDF da proposta)'
                              : 'Marcar item para incluir no PDF da proposta'
                          }
                          className="w-4 h-4 rounded text-[#0F2C59] accent-[#0F2C59] border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-[#0F2C59] cursor-pointer"
                        />
                      </td>

                      <td className={`py-3 px-4 text-center font-mono font-medium tabular-nums ${!estaMarcado ? 'text-slate-400 dark:text-slate-500 line-through' : 'text-slate-500 dark:text-slate-400'}`}>
                        {it.num_item}
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className={`font-semibold ${!estaMarcado ? 'text-slate-500 dark:text-slate-500 line-through' : 'text-slate-900 dark:text-white'}`}>
                            {it.descricao_curta}
                          </span>
                          {!estaMarcado && (
                            <span className="inline-flex items-center text-[10px] font-bold text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 px-1.5 py-0.2 rounded shrink-0">
                              Não vai para o PDF
                            </span>
                          )}
                        </div>

                        {it.link_produto && (
                          <a
                            href={it.link_produto}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline truncate max-w-xs block mt-0.5"
                          >
                            {it.link_produto}
                          </a>
                        )}

                        {/* Exibição discreta dos Lances Salvos em baixo do produto */}
                        {(it.lance_minimo !== undefined && it.lance_minimo > 0) ||
                        (it.lance_lote !== undefined && it.lance_lote > 0) ? (
                          <div className="flex flex-wrap items-center gap-1.5 mt-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                            <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-400">Lances:</span>
                            {it.lance_minimo !== undefined && it.lance_minimo > 0 ? (
                              <button
                                type="button"
                                onClick={(e) => handleCopiarLanceValor(e, it.lance_minimo!, `${it.id}-min`, 'Mínimo')}
                                className={`inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded border cursor-pointer transition-colors group ${
                                  copiadoBadgeId === `${it.id}-min`
                                    ? 'bg-emerald-100 text-emerald-800 border-emerald-400 dark:bg-emerald-950 dark:text-emerald-300'
                                    : 'bg-amber-100 hover:bg-amber-200 text-amber-950 dark:bg-amber-950/70 dark:hover:bg-amber-900/80 dark:text-amber-200 border-amber-300 dark:border-amber-700/80'
                                }`}
                                title={`Clique para copiar ${formatarNumeroPtBr(it.lance_minimo)} (Lance Mínimo)`}
                              >
                                {copiadoBadgeId === `${it.id}-min` ? (
                                  <>
                                    <Check className="w-2.5 h-2.5 text-emerald-700 dark:text-emerald-300" />
                                    <span>Copiado!</span>
                                  </>
                                ) : (
                                  <>
                                    <Target className="w-2.5 h-2.5 text-amber-700 dark:text-amber-400" />
                                    <span>Mín: {formatarMoeda(it.lance_minimo)}</span>
                                    <Copy className="w-2 h-2 opacity-50 group-hover:opacity-100 transition-opacity ml-0.5" />
                                  </>
                                )}
                              </button>
                            ) : null}

                            {it.lance_lote !== undefined && it.lance_lote > 0 ? (
                              <button
                                type="button"
                                onClick={(e) => handleCopiarLanceValor(e, it.lance_lote!, `${it.id}-lote`, 'Lote')}
                                className={`inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded border cursor-pointer transition-colors group ${
                                  copiadoBadgeId === `${it.id}-lote`
                                    ? 'bg-emerald-100 text-emerald-800 border-emerald-400 dark:bg-emerald-950 dark:text-emerald-300'
                                    : 'bg-amber-100 hover:bg-amber-200 text-amber-950 dark:bg-amber-950/70 dark:hover:bg-amber-900/80 dark:text-amber-200 border-amber-300 dark:border-amber-700/80'
                                }`}
                                title={`Clique para copiar ${formatarNumeroPtBr(it.lance_lote)} (Lance Lote)`}
                              >
                                {copiadoBadgeId === `${it.id}-lote` ? (
                                  <>
                                    <Check className="w-2.5 h-2.5 text-emerald-700 dark:text-emerald-300" />
                                    <span>Copiado!</span>
                                  </>
                                ) : (
                                  <>
                                    <Layers className="w-2.5 h-2.5 text-amber-700 dark:text-amber-400" />
                                    <span>Lote: {formatarMoeda(it.lance_lote)}</span>
                                    <Copy className="w-2 h-2 opacity-50 group-hover:opacity-100 transition-opacity ml-0.5" />
                                  </>
                                )}
                              </button>
                            ) : null}
                            {onAtualizarItem && (
                              <button
                                type="button"
                                onClick={() => abrirModalEditarLances(it)}
                                className="text-[10px] text-slate-400 hover:text-[#0F2C59] dark:hover:text-blue-400 cursor-pointer ml-1 inline-flex items-center gap-0.5 hover:underline"
                                title="Editar Lances"
                              >
                                <Edit3 className="w-2.5 h-2.5" />
                                editar
                              </button>
                            )}
                          </div>
                        ) : (
                          onAtualizarItem && (
                            <button
                              type="button"
                              onClick={() => abrirModalEditarLances(it)}
                              className="text-[10px] text-slate-400 hover:text-amber-700 dark:hover:text-amber-400 cursor-pointer mt-1 inline-flex items-center gap-1 hover:underline"
                              title="Definir Lance Mínimo e Lance Lote para este item"
                            >
                              <Target className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400" />
                              + definir lances
                            </button>
                          )
                        )}
                      </td>

                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300 font-medium">{it.marca}</td>
                      <td className="py-3 px-4 text-center font-mono tabular-nums text-slate-800 dark:text-slate-200">{it.quantidade}</td>

                      {/* Valor Unitário */}
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                        {formatarMoeda(it.valor_unitario)}
                      </td>

                      {/* Valor Total */}
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                        {formatarMoeda(it.valor_total)}
                      </td>

                      <td className="py-3 px-4 text-center">
                        {it.caminho_imagem ? (
                          <div className="inline-flex items-center gap-1.5 justify-center">
                            <span className="inline-flex items-center text-[10px] font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 px-2 py-0.5 rounded">
                              <ImageIcon className="w-3 h-3 mr-1" /> Com Foto
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoverFotoItemDireto(it)}
                              className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded transition-colors cursor-pointer"
                              title={`Apagar foto do Item #${it.num_item}`}
                            >
                              <Trash2 className="w-3 h-3 text-rose-500 hover:text-rose-700" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[10px] text-slate-400 dark:text-slate-500">Sem Foto</span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          {/* BOTÃO DE PORCENTAGEM (%) PARA CÁLCULO DE LUCRO LÍQUIDO */}
                          <button
                            type="button"
                            onClick={() => setItemParaCalculoLucro(it)}
                            className={`p-1.5 rounded transition-colors cursor-pointer ${
                              it.custo_fornecedor && it.custo_fornecedor > 0
                                ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/60 hover:bg-emerald-200 dark:hover:bg-emerald-900 border border-emerald-300 dark:border-emerald-700 font-bold'
                                : 'text-slate-500 hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                            }`}
                            title={
                              it.custo_fornecedor && it.custo_fornecedor > 0
                                ? `Lucro Configurado: Ver/Editar Análise de Lucro Líquido do Item #${it.num_item}`
                                : `Calcular Lucro Líquido & Margem do Item #${it.num_item} (%)`
                            }
                          >
                            <Percent className="w-3.5 h-3.5" />
                          </button>

                          {(() => {
                            const linksDoItem = extrairListaLinks(it.observacoes);
                            if (linksDoItem.length === 0) return null;
                            return (
                              <button
                                type="button"
                                onClick={() => setModalObservacaoItem(it)}
                                className="p-1.5 text-blue-600 dark:text-blue-400 hover:text-blue-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded transition-colors cursor-pointer"
                                title={`Diretório de Links Reservas do Item #${it.num_item} (${linksDoItem.length} link${linksDoItem.length > 1 ? 's' : ''})`}
                              >
                                <LinkIcon className="w-3.5 h-3.5" />
                              </button>
                            );
                          })()}
                          {onAtualizarItem && (
                            <button
                              type="button"
                              onClick={() => handleCarregarItemParaEdicao(it)}
                              className={`p-1.5 rounded transition-colors cursor-pointer ${
                                idItemEditando === it.id
                                  ? 'text-amber-800 dark:text-amber-300 bg-amber-200/80 dark:bg-amber-950/60 border border-amber-400 font-bold'
                                  : 'text-slate-500 hover:text-[#0F2C59] dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                              title={`Editar dados completos do Item #${it.num_item} (descrição, fotos, marca, valores)`}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setItemParaExcluir(it)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded transition-colors cursor-pointer"
                            title={`Excluir Item #${it.num_item}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {/* LINHA DE DESTAQUE: TOTAL GERAL DOS ITENS MARCADOS */}
                <tr className="bg-slate-100 dark:bg-slate-800/80 border-t-2 border-slate-300 dark:border-slate-700 font-bold">
                  <td colSpan={6} className="py-3.5 px-4 text-right text-xs uppercase tracking-wider text-slate-800 dark:text-slate-200">
                    VALOR TOTAL DA PROPOSTA ({itensSelecionados.length} DE {itensAtuais.length} ITENS MARCADOS):
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-sm text-[#0F2C59] dark:text-blue-400 tabular-nums">
                    {formatarMoeda(totalGeral)}
                  </td>
                  <td colSpan={2} className="py-3.5 px-4"></td>
                </tr>

                {/* LINHA DE VALOR POR EXTENSO */}
                <tr className="bg-slate-50 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-800 text-xs">
                  <td colSpan={9} className="py-3 px-4 text-slate-700 dark:text-slate-300">
                    <span className="font-bold text-slate-900 dark:text-white mr-2">Valor por Extenso (Itens Marcados):</span>
                    <span className="italic font-medium text-[#0F2C59] dark:text-blue-300">{extensoGeral}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* ==================================================================== */}
        {/* RODAPÉ DA PRÉ-VISUALIZAÇÃO: BOTÃO MAIOR DE SALVAR NO CANTO DIREITO   */}
        {/* ==================================================================== */}
        <div className="p-4 sm:p-5 bg-slate-50 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
          {/* Mensagem de Confirmação ou Erro */}
          <div className="flex-1 w-full sm:w-auto">
            {feedbackSalvar?.tipo === 'sucesso' && (
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 px-3.5 py-2 rounded-md">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>{feedbackSalvar.mensagem}</span>
              </div>
            )}
            {feedbackSalvar?.tipo === 'erro' && (
              <div className="flex items-center gap-2 text-xs font-semibold text-rose-800 dark:text-rose-300 bg-rose-100 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 px-3.5 py-2 rounded-md">
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>{feedbackSalvar.mensagem}</span>
              </div>
            )}
          </div>

          {/* Botão no Canto Direito Inferior Só Escrito "Salvar" */}
          <div className="flex items-center justify-end w-full sm:w-auto shrink-0">
            <button
              type="button"
              onClick={handleForcarSalvar}
              disabled={salvandoManual}
              className="w-full sm:w-auto px-6 py-2.5 text-xs sm:text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 rounded-md transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-75"
              title="Salvar alterações na nuvem e no armazenamento local"
            >
              {salvandoManual ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Salvando...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 text-emerald-200" />
                  <span>Salvar</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* MODAL RÁPIDO PARA EDITAR / AJUSTAR LANCES DE UM ITEM EXISTENTE */}
      {/* ==================================================================== */}
      {itemEditandoLances && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
          onClick={() => setItemEditandoLances(null)}
        >
          <div
            className="bg-white dark:bg-[#0F172A] rounded-lg max-w-md w-full p-6 border border-slate-200 dark:border-slate-800 relative"
            onClick={e => e.stopPropagation()}
          >
            <button
              onClick={() => setItemEditandoLances(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-md cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Target className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              Lances de Pregão — Item #{itemEditandoLances.num_item}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 truncate">
              {itemEditandoLances.descricao_curta}
            </p>

            <form onSubmit={handleSalvarEdicaoLances} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-50 dark:bg-slate-900/60 p-2.5 rounded-md border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 block">Qtd.</span>
                  <span className="text-xs font-bold text-slate-800 dark:text-white font-mono">{itemEditandoLances.quantidade}</span>
                </div>
                <div className="bg-slate-50 dark:bg-slate-900/60 p-2.5 rounded-md border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 block">Total Cotado</span>
                  <span className="text-xs font-bold text-[#0F2C59] dark:text-blue-400 font-mono">{formatarMoeda(itemEditandoLances.valor_total)}</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Lance Mínimo (R$) <span className="text-slate-400 dark:text-slate-500 font-normal">(Unitário)</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 font-mono font-semibold">
                    R$
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={editLanceMinimo}
                    onChange={e => {
                      const val = e.target.value;
                      setEditLanceMinimo(val);
                      if (!editLanceLoteManual) {
                        if (!val.trim()) {
                          setEditLanceLote('');
                        } else {
                          const num = parseMoedaBrasileira(val);
                          if (num !== undefined && num > 0 && itemEditandoLances.quantidade > 0) {
                            setEditLanceLote(formatarNumeroPtBr(num * itemEditandoLances.quantidade));
                          }
                        }
                      }
                    }}
                    onPaste={e => {
                      e.preventDefault();
                      const text = e.clipboardData.getData('text');
                      const parsed = parseMoedaBrasileira(text);
                      if (parsed !== undefined && !isNaN(parsed)) {
                        setEditLanceMinimo(formatarNumeroPtBr(parsed));
                        if (!editLanceLoteManual && itemEditandoLances.quantidade > 0) {
                          setEditLanceLote(
                            parsed > 0 ? formatarNumeroPtBr(parsed * itemEditandoLances.quantidade) : ''
                          );
                        }
                      } else {
                        setEditLanceMinimo(text);
                      }
                    }}
                    onBlur={() => {
                      const num = parseMoedaBrasileira(editLanceMinimo);
                      if (num !== undefined && num > 0) {
                        setEditLanceMinimo(formatarNumeroPtBr(num));
                        if (!editLanceLoteManual && itemEditandoLances.quantidade > 0) {
                          setEditLanceLote(formatarNumeroPtBr(num * itemEditandoLances.quantidade));
                        }
                      }
                    }}
                    placeholder="Ex: 2.530,57"
                    className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 dark:text-white rounded-md font-mono tabular-nums focus:outline-hidden focus:border-amber-500 dark:focus:border-amber-400"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Lance Lote (R$){' '}
                    <span className="text-slate-400 dark:text-slate-500 font-normal">
                      {editLanceLoteManual ? '(Editado manualmente)' : '(Automático: Qtd × Mín)'}
                    </span>
                  </label>
                  {editLanceLoteManual && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditLanceLoteManual(false);
                        const num = parseMoedaBrasileira(editLanceMinimo);
                        if (num !== undefined && num > 0 && itemEditandoLances.quantidade > 0) {
                          setEditLanceLote(formatarNumeroPtBr(num * itemEditandoLances.quantidade));
                        } else {
                          setEditLanceLote('');
                        }
                      }}
                      className="text-[10px] font-semibold text-amber-700 dark:text-amber-300 hover:underline cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Recalcular
                    </button>
                  )}
                </div>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 font-mono font-semibold">
                    R$
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={editLanceLote}
                    onChange={e => {
                      const val = e.target.value;
                      setEditLanceLote(val);
                      setEditLanceLoteManual(val.trim().length > 0);
                    }}
                    onPaste={e => {
                      e.preventDefault();
                      const text = e.clipboardData.getData('text');
                      const parsed = parseMoedaBrasileira(text);
                      if (parsed !== undefined && !isNaN(parsed)) {
                        setEditLanceLote(formatarNumeroPtBr(parsed));
                        setEditLanceLoteManual(parsed > 0);
                      } else {
                        setEditLanceLote(text);
                        setEditLanceLoteManual(text.trim().length > 0);
                      }
                    }}
                    onBlur={() => {
                      const num = parseMoedaBrasileira(editLanceLote);
                      if (num !== undefined && num > 0) {
                        setEditLanceLote(formatarNumeroPtBr(num));
                      }
                    }}
                    placeholder="Ex: 5.060,00"
                    className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 dark:text-white rounded-md font-mono tabular-nums focus:outline-hidden focus:border-amber-500 dark:focus:border-amber-400"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setItemEditandoLances(null)}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-md transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-[#0F2C59] hover:bg-[#163C78] dark:bg-blue-600 dark:hover:bg-blue-500 rounded-md transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5 text-amber-400" />
                  Salvar Lances
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL: DIRETÓRIO DE LINKS RESERVAS (USO INTERNO)                     */}
      {/* ==================================================================== */}
      {modalObservacaoItem && (() => {
        const linksDoItem = extrairListaLinks(modalObservacaoItem.observacoes);

        const handleCopiarTodos = () => {
          if (linksDoItem.length === 0) return;
          const texto = linksDoItem.join('\n');
          handleCopiarLink(texto);
        };

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
            <div className="bg-white dark:bg-[#0F172A] rounded-lg max-w-xl w-full overflow-hidden border border-slate-200 dark:border-slate-800">
              <div className="px-5 py-4 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-md bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-700 dark:text-blue-400">
                    <LinkIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <span>Diretório de Links Reservas</span>
                      <span className="text-[10px] text-blue-800 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 px-1.5 py-0.5 rounded font-bold">
                        Item #{modalObservacaoItem.num_item}
                      </span>
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Fornecedores e distribuidores alternativos catalogados para este item
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setModalObservacaoItem(null)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-1 rounded-md"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-3.5">
                <div className="p-3 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-md">
                  <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block mb-0.5">
                    Item de Referência:
                  </span>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    {modalObservacaoItem.descricao_curta}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                    Marca: {modalObservacaoItem.marca} • Qtd: {modalObservacaoItem.quantidade} • Valor Unit: {formatarMoeda(modalObservacaoItem.valor_unitario)}
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <LinkIcon className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      Links Catalogados ({linksDoItem.length}):
                    </span>
                    {linksDoItem.length > 1 && (
                      <button
                        type="button"
                        onClick={handleCopiarTodos}
                        className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 hover:underline cursor-pointer flex items-center gap-1"
                        title="Copiar todos os links da lista"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copiar todos os links</span>
                      </button>
                    )}
                  </div>

                  {linksDoItem.length === 0 ? (
                    <div className="p-6 text-center text-slate-400 dark:text-slate-500 text-xs bg-slate-50 dark:bg-slate-900/60 border border-dashed border-slate-200 dark:border-slate-800 rounded-md">
                      Nenhum link reserva foi catalogado para este item ainda.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                      {linksDoItem.map((link, idx) => {
                        const dominio = extrairDominio(link);
                        const foiCopiado = linkCopiadoFeedback === link;

                        return (
                          <div
                            key={idx}
                            className="flex items-center justify-between gap-3 p-2.5 bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700 rounded-md transition-colors"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="w-6 h-6 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400 flex items-center justify-center text-xs font-bold shrink-0">
                                {idx + 1}
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                  {dominio}
                                </div>
                                <div className="text-[11px] text-slate-400 dark:text-slate-500 font-mono truncate max-w-sm" title={link}>
                                  {link}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <a
                                href={link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1.5 text-xs font-bold text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-950/70 rounded-md border border-blue-200 dark:border-blue-800 flex items-center gap-1.5 transition-colors cursor-pointer"
                                title="Abrir link no navegador"
                              >
                                <span>Abrir</span>
                                <ExternalLink className="w-3 h-3 text-blue-500 dark:text-blue-400" />
                              </a>
                              <button
                                type="button"
                                onClick={() => handleCopiarLink(link)}
                                className={`px-2.5 py-1.5 text-xs font-semibold rounded-md border cursor-pointer flex items-center gap-1.5 transition-colors ${
                                  foiCopiado
                                    ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-800 font-bold'
                                    : 'text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700'
                                }`}
                                title="Copiar URL"
                              >
                                {foiCopiado ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                    <span>Copiado!</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                    <span>Copiar</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="px-5 py-3 bg-slate-50 dark:bg-slate-900/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    const it = modalObservacaoItem;
                    setModalObservacaoItem(null);
                    handleCarregarItemParaEdicao(it);
                  }}
                  className="px-3.5 py-1.5 text-xs font-semibold text-blue-900 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-950/70 border border-blue-200 dark:border-blue-800 rounded-md transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                  Gerenciar Links no Formulário
                </button>
                <button
                  type="button"
                  onClick={() => setModalObservacaoItem(null)}
                  className="px-4 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md transition-colors cursor-pointer"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ========================================================================= */}
      {/* MODAL DE CONFIRMAÇÃO PARA EXCLUIR ITEM DA PROPOSTA */}
      {/* ========================================================================= */}
      {itemParaExcluir && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
          onClick={() => setItemParaExcluir(null)}
        >
          <div
            className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg max-w-md w-full p-6 space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-md bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Excluir Item da Proposta?
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  Tem certeza que deseja apagar o <strong className="text-slate-900 dark:text-white font-semibold">Item #{itemParaExcluir.num_item}</strong>?
                </p>

                <div className="mt-2.5 p-3 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-md space-y-1 text-xs">
                  <div className="font-semibold text-slate-800 dark:text-slate-200 line-clamp-2">
                    {itemParaExcluir.descricao_curta}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                    {itemParaExcluir.marca && (
                      <span>Marca: <strong className="text-slate-700 dark:text-slate-300">{itemParaExcluir.marca}</strong></span>
                    )}
                    <span>Qtd: <strong className="text-slate-700 dark:text-slate-300">{itemParaExcluir.quantidade}</strong></span>
                    <span>Total: <strong className="font-mono text-slate-700 dark:text-slate-300">{formatarMoeda(itemParaExcluir.valor_total || (itemParaExcluir.quantidade * itemParaExcluir.valor_unitario))}</strong></span>
                  </div>
                </div>

                <div className="mt-2.5 p-2.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 rounded-md text-[11px] text-rose-800 dark:text-rose-300 flex items-start gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <span>Este item e suas especificações técnicas serão removidos da proposta comercial.</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setItemParaExcluir(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  const itId = itemParaExcluir.id;
                  if (idItemEditando === itId) {
                    handleCancelarEdicao();
                  }
                  setItemParaExcluir(null);
                  onExcluirItem(itId);
                }}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-md transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Sim, Excluir Item
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Análise de Lucro Líquido & Margem (%) */}
      <ModalLucroItem
        item={itemParaCalculoLucro}
        aberto={Boolean(itemParaCalculoLucro)}
        onFechar={() => setItemParaCalculoLucro(null)}
        onSalvarLucro={handleSalvarLucroItem}
      />

      {/* Menu de Contexto (Botão Direito) nos itens da Tabela de Pré-visualização */}
      {menuContextoItem && (() => {
        const it = menuContextoItem.item;
        const estaMarcado = it.selecionado !== false;
        const linksDoItem = extrairListaLinks(it.observacoes);
        const temLances =
          (it.lance_minimo !== undefined && it.lance_minimo > 0) ||
          (it.lance_lote !== undefined && it.lance_lote > 0);

        return (
          <div
            ref={menuContextoRef}
            role="menu"
            style={{ top: menuContextoItem.y, left: menuContextoItem.x }}
            onContextMenu={(e) => e.preventDefault()}
            className="fixed z-50 w-60 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden py-1.5"
          >
            {/* Cabeçalho do item selecionado */}
            <div className="px-3 py-1.5 border-b border-slate-100 dark:border-slate-800 mb-1">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-mono font-bold tabular-nums px-1.5 py-0.5 rounded bg-[#0F2C59] dark:bg-blue-600 text-white shrink-0">
                  #{it.num_item}
                </span>
                <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  {it.descricao_curta}
                </span>
              </div>
            </div>

            {/* Nova opção principal: Duplicar */}
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuContextoItem(null);
                handleDuplicarItem(it);
              }}
              className="w-full px-3 py-2 text-left text-xs font-semibold text-[#0F2C59] dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 flex items-center gap-2.5 cursor-pointer transition-colors"
            >
              <Copy className="w-3.5 h-3.5 shrink-0" />
              <span>Duplicar item</span>
            </button>

            <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

            {/* Opções já existentes na tabela */}
            {onAtualizarItem && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuContextoItem(null);
                  handleCarregarItemParaEdicao(it);
                }}
                className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                <span>Editar dados completos</span>
              </button>
            )}

            {onAtualizarItem && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuContextoItem(null);
                  abrirModalEditarLances(it);
                }}
                className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer transition-colors"
              >
                <Target className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>{temLances ? 'Editar lances' : 'Definir lances'}</span>
              </button>
            )}

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuContextoItem(null);
                setItemParaCalculoLucro(it);
              }}
              className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer transition-colors"
            >
              <Percent className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Análise de lucro líquido (%)</span>
            </button>

            {linksDoItem.length > 0 && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuContextoItem(null);
                  setModalObservacaoItem(it);
                }}
                className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer transition-colors"
              >
                <LinkIcon className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                <span>Ver links reservas ({linksDoItem.length})</span>
              </button>
            )}

            {onAlternarSelecaoItem && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuContextoItem(null);
                  onAlternarSelecaoItem(it.id);
                }}
                className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer transition-colors"
              >
                {estaMarcado ? (
                  <Square className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                ) : (
                  <CheckSquare className="w-3.5 h-3.5 text-[#0F2C59] dark:text-blue-400 shrink-0" />
                )}
                <span>{estaMarcado ? 'Desmarcar do PDF' : 'Marcar para o PDF'}</span>
              </button>
            )}

            {it.caminho_imagem && onAtualizarItem && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuContextoItem(null);
                  handleRemoverFotoItemDireto(it);
                }}
                className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer transition-colors"
              >
                <ImageIcon className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                <span>Remover foto do item</span>
              </button>
            )}

            <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuContextoItem(null);
                setItemParaExcluir(it);
              }}
              className="w-full px-3 py-2 text-left text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 flex items-center gap-2.5 cursor-pointer transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span>Excluir item</span>
            </button>
          </div>
        );
      })()}
    </div>
  );
};
