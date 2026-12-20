import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Kanban,
  Plus,
  Search,
  X,
  MoreHorizontal,
  Paperclip,
  AlignLeft,
  ArrowLeft,
  ArrowRight,
  Trash2,
  User,
  UserPlus,
  LayoutGrid,
  Check,
  Loader2,
  Tag,
  GripVertical,
  Lock,
  KeyRound,
} from 'lucide-react';
import {
  TrelloQuadro,
  TrelloCartao,
  TrelloCorId,
  TrelloEtiqueta,
  TrelloAnexoMeta,
} from '../types';
import {
  TRELLO_CORES,
  obterTrelloCor,
  gerarIdTrello,
} from '../utils/trelloCores';
import {
  ouvirTrelloQuadrosNuvem,
  ouvirTrelloCartoesNuvem,
  ouvirTrelloPessoasNuvem,
  ouvirTrelloSegurancaNuvem,
  lerCacheQuadrosTrello,
  lerCacheCartoesTrello,
  lerCachePessoasTrello,
  salvarCacheQuadrosTrello,
  salvarCacheCartoesTrello,
  salvarTrelloQuadroNuvem,
  salvarLoteTrelloQuadrosNuvem,
  removerTrelloQuadroComCartoesNuvem,
  salvarTrelloCartaoNuvem,
  salvarLoteTrelloCartoesNuvem,
  removerTrelloCartaoComAnexosNuvem,
  salvarTrelloPessoasNuvem,
  salvarTrelloSegurancaNuvem,
} from '../firebase/trelloFirestoreService';
import {
  CORES_RESPONSAVEIS,
  normalizarChaveResponsavel,
  obterEstiloCorResponsavel,
  sugerirProximaCorResponsavel,
} from '../utils/responsaveisCores';
import { TrelloCardModal } from './TrelloCardModal';
import { TrelloSenhaGate, TrelloAlterarSenhaModal, TRELLO_HASH_PADRAO } from './TrelloSenhaGate';

interface TrelloTabProps {
  responsaveis: string[];
  coresResponsaveis?: Record<string, string>;
  onNotificar?: (msg: string, tipo?: 'sucesso' | 'erro') => void;
}

const LS_PESSOA_ATIVA = 'gws_trello_pessoa_ativa';

function cartaoCombinaBusca(cartao: TrelloCartao, termoRaw: string): boolean {
  const termo = normalizarSemAcento(termoRaw);
  if (!termo) return false;

  const textoCompleto = normalizarSemAcento(
    [
      cartao.titulo || '',
      cartao.descricao || '',
      ...(cartao.etiquetas || []).map((e) => e.texto || ''),
      ...(cartao.anexos || []).map((a) => a.nome || ''),
    ].join(' ')
  );

  if (!textoCompleto) return false;
  return textoCompleto.includes(termo);
}

function normalizarSemAcento(texto: string): string {
  return (texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function ehLazaroOuAndre(nome: string): boolean {
  const norm = normalizarSemAcento(nome);
  if (!norm) return false;
  return /\blazaro\b/.test(norm) || /\bandre\b/.test(norm);
}

function filtrarListaInicialTrello(
  base: string[],
  coresBase?: Record<string, string>
): { nomes: string[]; cores: Record<string, string> } {
  const vistos = new Set<string>();
  const nomes: string[] = [];
  const cores: Record<string, string> = {};

  for (const item of base || []) {
    const limpo = (item || '').trim();
    if (!limpo) continue;
    if (ehLazaroOuAndre(limpo)) continue;
    const chave = normalizarChaveResponsavel(limpo);
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    nomes.push(limpo);
    if (coresBase) {
      const direta = coresBase[limpo] ?? coresBase[chave];
      if (direta) {
        cores[limpo] = direta;
      } else {
        for (const [k, v] of Object.entries(coresBase)) {
          if (normalizarChaveResponsavel(k) === chave && v) {
            cores[limpo] = v;
            break;
          }
        }
      }
    }
  }

  if (nomes.length === 0) {
    return {
      nomes: ['Gustavo', 'Victor'],
      cores: { Gustavo: 'azul', Victor: 'verde' },
    };
  }
  return { nomes, cores };
}

export const TrelloTab: React.FC<TrelloTabProps> = ({
  responsaveis,
  coresResponsaveis,
  onNotificar,
}) => {
  // Lista independente de pessoas do Trello (não altera a lista de responsáveis das licitações)
  const [pessoas, setPessoas] = useState<string[]>(() => {
    const cached = lerCachePessoasTrello();
    if (cached && cached.nomes.length > 0) return cached.nomes;
    return filtrarListaInicialTrello(responsaveis, coresResponsaveis).nomes;
  });

  const [coresTrello, setCoresTrello] = useState<Record<string, string>>(() => {
    const cached = lerCachePessoasTrello();
    if (cached && cached.nomes.length > 0) return cached.cores;
    return filtrarListaInicialTrello(responsaveis, coresResponsaveis).cores;
  });

  const [adicionandoPessoa, setAdicionandoPessoa] = useState(false);
  const [novaPessoaNome, setNovaPessoaNome] = useState('');
  const [novaPessoaCor, setNovaPessoaCor] = useState<string>('petroleo');
  const [salvandoPessoa, setSalvandoPessoa] = useState(false);
  const [pessoaParaRemover, setPessoaParaRemover] = useState<string | null>(null);
  const [removendoPessoa, setRemovendoPessoa] = useState(false);
  const novaPessoaInputRef = useRef<HTMLInputElement>(null);

  const [pessoaAtiva, setPessoaAtiva] = useState<string>(() => {
    try {
      const salvo = localStorage.getItem(LS_PESSOA_ATIVA);
      if (salvo) return salvo;
    } catch {}
    return '';
  });

  // Mantém refs estáveis dos defaults iniciais para semear uma única vez caso não exista doc na nuvem
  const responsaveisInitRef = useRef(responsaveis);
  const coresInitRef = useRef(coresResponsaveis);
  const semeadoPessoasRef = useRef(false);

  // Mantém a pessoa ativa válida em relação à lista independente do Trello
  useEffect(() => {
    if (pessoas.length === 0) {
      if (pessoaAtiva !== '') setPessoaAtiva('');
      return;
    }
    const existe = pessoas.some(
      (p) => normalizarChaveResponsavel(p) === normalizarChaveResponsavel(pessoaAtiva)
    );
    if (!existe) {
      setPessoaAtiva(pessoas[0] || '');
    } else {
      const canonico = pessoas.find(
        (p) => normalizarChaveResponsavel(p) === normalizarChaveResponsavel(pessoaAtiva)
      );
      if (canonico && canonico !== pessoaAtiva) {
        setPessoaAtiva(canonico);
      }
    }
  }, [pessoas, pessoaAtiva]);

  useEffect(() => {
    if (pessoaAtiva) {
      try {
        localStorage.setItem(LS_PESSOA_ATIVA, pessoaAtiva);
      } catch {}
    }
  }, [pessoaAtiva]);

  // Controle de senha exclusiva do Trello (pede senha sempre que entrar na aba, igual Configurações)
  const [senhaHashSalvo, setSenhaHashSalvo] = useState<string | null>(null);
  const [carregandoSeguranca, setCarregandoSeguranca] = useState(true);
  const [desbloqueado, setDesbloqueado] = useState<boolean>(false);
  const [modalAlterarSenhaAberto, setModalAlterarSenhaAberto] = useState(false);

  useEffect(() => {
    const unsub = ouvirTrelloSegurancaNuvem(
      (hash) => {
        setSenhaHashSalvo(hash);
        setCarregandoSeguranca(false);
      },
      () => {
        setCarregandoSeguranca(false);
      }
    );
    return () => unsub();
  }, []);

  // Dados em tempo real do Firestore (inicializados pelo cache local para abertura instantânea)
  const [quadros, setQuadros] = useState<TrelloQuadro[]>(() => lerCacheQuadrosTrello());
  const [cartoes, setCartoes] = useState<TrelloCartao[]>(() => lerCacheCartoesTrello());
  const [carregandoNuvem, setCarregandoNuvem] = useState(true);
  const [erroSincronizacao, setErroSincronizacao] = useState<string | null>(null);

  useEffect(() => {
    // Só conecta nos quadros/cartões/pessoas após desbloquear com senha
    if (!desbloqueado) return;

    let quadrosProntos = false;
    let cartoesProntos = false;
    let pessoasProntas = false;

    const marcarPronto = () => {
      if (quadrosProntos && cartoesProntos && pessoasProntas) {
        setCarregandoNuvem(false);
      }
    };

    const unsubPessoas = ouvirTrelloPessoasNuvem(
      (data, existeNaNuvem) => {
        if (existeNaNuvem && data) {
          setPessoas(data.nomes);
          setCoresTrello(data.cores || {});
        } else if (!semeadoPessoasRef.current) {
          // Primeira vez: cria lista independente excluindo Lázaro e André
          semeadoPessoasRef.current = true;
          const inicial = filtrarListaInicialTrello(
            responsaveisInitRef.current,
            coresInitRef.current
          );
          setPessoas(inicial.nomes);
          setCoresTrello(inicial.cores);
          void salvarTrelloPessoasNuvem(inicial.nomes, inicial.cores);
        }
        pessoasProntas = true;
        marcarPronto();
      },
      () => {
        pessoasProntas = true;
        marcarPronto();
      }
    );

    const unsubQuadros = ouvirTrelloQuadrosNuvem(
      (lista) => {
        setQuadros(lista);
        setErroSincronizacao(null);
        quadrosProntos = true;
        marcarPronto();
      },
      () => {
        setErroSincronizacao('Não foi possível sincronizar os quadros com a nuvem.');
        quadrosProntos = true;
        marcarPronto();
      }
    );

    const unsubCartoes = ouvirTrelloCartoesNuvem(
      (lista) => {
        setCartoes(lista);
        cartoesProntos = true;
        marcarPronto();
      },
      () => {
        setErroSincronizacao('Não foi possível sincronizar os cartões com a nuvem.');
        cartoesProntos = true;
        marcarPronto();
      }
    );

    return () => {
      unsubPessoas();
      unsubQuadros();
      unsubCartoes();
    };
  }, [desbloqueado, senhaHashSalvo]);

  // Filtros
  const [busca, setBusca] = useState('');
  const [filtroEtiqueta, setFiltroEtiqueta] = useState<string | null>(null);

  // Criação de quadro
  const [criandoQuadro, setCriandoQuadro] = useState(false);
  const [novoQuadroTitulo, setNovoQuadroTitulo] = useState('');
  const [novoQuadroCor, setNovoQuadroCor] = useState<TrelloCorId>('azul');
  const [criandoModelo, setCriandoModelo] = useState(false);
  const novoQuadroInputRef = useRef<HTMLInputElement>(null);

  // Renomear quadro inline
  const [editandoQuadroId, setEditandoQuadroId] = useState<string | null>(null);
  const [editandoQuadroTitulo, setEditandoQuadroTitulo] = useState('');

  // Menu de opções do quadro e confirmação de exclusão
  const [menuQuadroAbertoId, setMenuQuadroAbertoId] = useState<string | null>(null);
  const [quadroParaExcluir, setQuadroParaExcluir] = useState<TrelloQuadro | null>(null);
  const [excluindoQuadro, setExcluindoQuadro] = useState(false);

  // Criação inline de cartão por quadro
  const [adicionandoCartaoQuadroId, setAdicionandoCartaoQuadroId] = useState<string | null>(null);
  const [novoCartaoTitulo, setNovoCartaoTitulo] = useState('');

  // Modal de cartão aberto
  const [cartaoAbertoId, setCartaoAbertoId] = useState<string | null>(null);

  // Drag and Drop de cartões
  const [cartaoArrastadoId, setCartaoArrastadoId] = useState<string | null>(null);
  const [quadroDropAlvoId, setQuadroDropAlvoId] = useState<string | null>(null);
  const [cartaoDropAlvoId, setCartaoDropAlvoId] = useState<string | null>(null);

  // Drag and Drop de quadros (colunas)
  const [quadroArrastadoId, setQuadroArrastadoId] = useState<string | null>(null);
  const [quadroReordenarAlvoId, setQuadroReordenarAlvoId] = useState<string | null>(null);
  const [quadroReordenarPos, setQuadroReordenarPos] = useState<'antes' | 'depois'>('antes');

  // Fecha popover de menu do quadro ao clicar fora
  useEffect(() => {
    if (!menuQuadroAbertoId) return;
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('[data-trello-menu="true"]')) {
        setMenuQuadroAbertoId(null);
      }
    };
    window.addEventListener('mousedown', onClick);
    return () => window.removeEventListener('mousedown', onClick);
  }, [menuQuadroAbertoId]);

  const chavePessoaAtiva = normalizarChaveResponsavel(pessoaAtiva);

  // Contagem de cartões por pessoa (para mostrar no seletor)
  const contagemPorPessoa = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const c of cartoes) {
      const k = normalizarChaveResponsavel(c.responsavelKey || c.responsavel);
      mapa.set(k, (mapa.get(k) || 0) + 1);
    }
    return mapa;
  }, [cartoes]);

  // Quadros e cartões apenas da pessoa selecionada
  const quadrosDaPessoa = useMemo(() => {
    return quadros
      .filter((q) => normalizarChaveResponsavel(q.responsavelKey || q.responsavel) === chavePessoaAtiva)
      .sort((a, b) => a.ordem - b.ordem || a.titulo.localeCompare(b.titulo));
  }, [quadros, chavePessoaAtiva]);

  const cartoesDaPessoa = useMemo(() => {
    return cartoes
      .filter((c) => normalizarChaveResponsavel(c.responsavelKey || c.responsavel) === chavePessoaAtiva)
      .sort((a, b) => a.ordem - b.ordem || a.titulo.localeCompare(b.titulo));
  }, [cartoes, chavePessoaAtiva]);

  // Etiquetas únicas usadas pela pessoa (para filtros rápidos e sugestões no modal)
  const etiquetasUnicasPessoa = useMemo(() => {
    const mapa = new Map<string, TrelloEtiqueta>();
    for (const c of cartoesDaPessoa) {
      for (const et of c.etiquetas || []) {
        const chave = `${et.texto.trim().toLowerCase()}::${et.cor}`;
        if (!mapa.has(chave)) mapa.set(chave, et);
      }
    }
    return Array.from(mapa.values());
  }, [cartoesDaPessoa]);

  // Ao trocar de pessoa, limpa filtro de etiqueta se não existir nela
  useEffect(() => {
    setFiltroEtiqueta(null);
    setCriandoQuadro(false);
    setAdicionandoCartaoQuadroId(null);
    setCartaoAbertoId(null);
    setMenuQuadroAbertoId(null);
  }, [chavePessoaAtiva]);

  // Mantém TODOS os cartões visíveis; apenas destaca/pisca os que combinam com a busca ou etiqueta
  const filtroAtivo = Boolean(busca.trim() || filtroEtiqueta);

  const idsCartoesDestacados = useMemo(() => {
    const ids = new Set<string>();
    const termo = busca.trim();
    if (!termo && !filtroEtiqueta) return ids;

    for (const c of cartoesDaPessoa) {
      let okTag = true;
      if (filtroEtiqueta) {
        okTag = (c.etiquetas || []).some(
          (et) => `${et.texto.trim().toLowerCase()}::${et.cor}` === filtroEtiqueta
        );
      }
      let okBusca = true;
      if (termo) {
        okBusca = cartaoCombinaBusca(c, termo);
      }
      if (okTag && okBusca) {
        ids.add(c.id);
      }
    }
    return ids;
  }, [cartoesDaPessoa, busca, filtroEtiqueta]);

  const cartoesFiltradosPorQuadro = useMemo(() => {
    const mapa = new Map<string, TrelloCartao[]>();
    for (const q of quadrosDaPessoa) {
      mapa.set(q.id, []);
    }
    for (const c of cartoesDaPessoa) {
      const lista = mapa.get(c.quadroId);
      if (lista) lista.push(c);
    }
    return mapa;
  }, [quadrosDaPessoa, cartoesDaPessoa]);

  // Rola suavemente até o primeiro cartão encontrado ao pesquisar ou clicar numa etiqueta
  useEffect(() => {
    if (!desbloqueado || !filtroAtivo || idsCartoesDestacados.size === 0) return;
    const primeiroId = Array.from(idsCartoesDestacados)[0];
    const timer = window.setTimeout(() => {
      const el = document.querySelector(`[data-trello-cartao-id="${primeiroId}"]`) as HTMLElement | null;
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
      }
    }, 220);
    return () => window.clearTimeout(timer);
  }, [desbloqueado, filtroAtivo, busca, filtroEtiqueta, idsCartoesDestacados]);

  const cartaoAberto = useMemo(
    () => cartoes.find((c) => c.id === cartaoAbertoId) || null,
    [cartoes, cartaoAbertoId]
  );

  // Helpers de atualização otimista + cache
  const aplicarQuadros = (novos: TrelloQuadro[]) => {
    setQuadros(novos);
    salvarCacheQuadrosTrello(novos);
  };

  const aplicarCartoes = (novos: TrelloCartao[]) => {
    setCartoes(novos);
    salvarCacheCartoesTrello(novos);
  };

  // Criar novo quadro
  const handleCriarQuadro = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const titulo = novoQuadroTitulo.trim();
    if (!titulo || !pessoaAtiva) return;

    const maxOrdem = quadrosDaPessoa.reduce((acc, q) => Math.max(acc, q.ordem), -1);
    const novo: TrelloQuadro = {
      id: gerarIdTrello('brd'),
      responsavel: pessoaAtiva,
      responsavelKey: chavePessoaAtiva,
      titulo: titulo.slice(0, 300),
      ordem: maxOrdem + 1,
      cor: novoQuadroCor,
      updatedAt: new Date().toISOString(),
    };

    aplicarQuadros([...quadros, novo]);
    setNovoQuadroTitulo('');
    setCriandoQuadro(false);

    try {
      await salvarTrelloQuadroNuvem(novo);
      onNotificar?.(`Quadro "${novo.titulo}" criado para ${pessoaAtiva}.`, 'sucesso');
    } catch {
      onNotificar?.('Erro ao salvar novo quadro na nuvem.', 'erro');
    }
  };

  // Criar modelo padrão (ação explícita do usuário)
  const handleCriarModeloPadrao = async () => {
    if (!pessoaAtiva) return;
    setCriandoModelo(true);
    const baseOrdem = quadrosDaPessoa.reduce((acc, q) => Math.max(acc, q.ordem), -1) + 1;
    const now = new Date().toISOString();
    const novos: TrelloQuadro[] = [
      {
        id: gerarIdTrello('brd'),
        responsavel: pessoaAtiva,
        responsavelKey: chavePessoaAtiva,
        titulo: 'A Fazer',
        ordem: baseOrdem,
        cor: 'azul',
        updatedAt: now,
      },
      {
        id: gerarIdTrello('brd'),
        responsavel: pessoaAtiva,
        responsavelKey: chavePessoaAtiva,
        titulo: 'Em Andamento',
        ordem: baseOrdem + 1,
        cor: 'amarelo',
        updatedAt: now,
      },
      {
        id: gerarIdTrello('brd'),
        responsavel: pessoaAtiva,
        responsavelKey: chavePessoaAtiva,
        titulo: 'Concluído',
        ordem: baseOrdem + 2,
        cor: 'verde',
        updatedAt: now,
      },
    ];

    aplicarQuadros([...quadros, ...novos]);
    try {
      await salvarLoteTrelloQuadrosNuvem(novos);
      onNotificar?.(`Quadros padrão criados para ${pessoaAtiva}!`, 'sucesso');
    } catch {
      onNotificar?.('Erro ao criar quadros padrão.', 'erro');
    } finally {
      setCriandoModelo(false);
    }
  };

  // Renomear quadro
  const handleSalvarRenomeacaoQuadro = async (quadro: TrelloQuadro) => {
    const novoTitulo = editandoQuadroTitulo.trim();
    setEditandoQuadroId(null);
    if (!novoTitulo || novoTitulo === quadro.titulo) return;

    const atualizado = { ...quadro, titulo: novoTitulo.slice(0, 300), updatedAt: new Date().toISOString() };
    aplicarQuadros(quadros.map((q) => (q.id === quadro.id ? atualizado : q)));
    try {
      await salvarTrelloQuadroNuvem(atualizado);
    } catch {
      onNotificar?.('Erro ao renomear o quadro.', 'erro');
    }
  };

  // Mudar cor da barra do quadro
  const handleMudarCorQuadro = async (quadro: TrelloQuadro, cor: TrelloCorId) => {
    const atualizado = { ...quadro, cor, updatedAt: new Date().toISOString() };
    aplicarQuadros(quadros.map((q) => (q.id === quadro.id ? atualizado : q)));
    try {
      await salvarTrelloQuadroNuvem(atualizado);
    } catch {
      onNotificar?.('Erro ao atualizar cor do quadro.', 'erro');
    }
  };

  // Mover quadro esquerda/direita
  const handleMoverQuadro = async (quadro: TrelloQuadro, direcao: -1 | 1) => {
    const idx = quadrosDaPessoa.findIndex((q) => q.id === quadro.id);
    const destinoIdx = idx + direcao;
    if (idx < 0 || destinoIdx < 0 || destinoIdx >= quadrosDaPessoa.length) return;

    const reordenados = [...quadrosDaPessoa];
    const [movido] = reordenados.splice(idx, 1);
    reordenados.splice(destinoIdx, 0, movido);

    const normalizados = reordenados.map((q, i) => ({
      ...q,
      ordem: i,
      updatedAt: new Date().toISOString(),
    }));
    const mapa = new Map(normalizados.map((q) => [q.id, q]));

    aplicarQuadros(quadros.map((q) => mapa.get(q.id) || q));
    setMenuQuadroAbertoId(null);
    try {
      await salvarLoteTrelloQuadrosNuvem(normalizados);
    } catch {
      onNotificar?.('Erro ao reordenar quadros.', 'erro');
    }
  };

  // Excluir quadro e seus cartões/anexos
  const handleConfirmarExclusaoQuadro = async () => {
    if (!quadroParaExcluir) return;
    setExcluindoQuadro(true);
    const alvo = quadroParaExcluir;
    const cartoesAlvo = cartoes.filter((c) => c.quadroId === alvo.id);

    aplicarQuadros(quadros.filter((q) => q.id !== alvo.id));
    aplicarCartoes(cartoes.filter((c) => c.quadroId !== alvo.id));
    setQuadroParaExcluir(null);

    try {
      await removerTrelloQuadroComCartoesNuvem(alvo.id, cartoesAlvo);
      onNotificar?.(`Quadro "${alvo.titulo}" removido.`, 'sucesso');
    } catch {
      onNotificar?.('Erro ao excluir o quadro na nuvem.', 'erro');
    } finally {
      setExcluindoQuadro(false);
    }
  };

  // Criar cartão inline
  const handleCriarCartao = async (quadroId: string) => {
    const titulo = novoCartaoTitulo.trim();
    if (!titulo || !pessoaAtiva) return;

    const doQuadro = cartoesDaPessoa.filter((c) => c.quadroId === quadroId);
    const maxOrdem = doQuadro.reduce((acc, c) => Math.max(acc, c.ordem), -1);

    const novo: TrelloCartao = {
      id: gerarIdTrello('crd'),
      quadroId,
      responsavel: pessoaAtiva,
      responsavelKey: chavePessoaAtiva,
      titulo: titulo.slice(0, 500),
      descricao: '',
      cor: 'padrao',
      etiquetas: [],
      anexos: [],
      dataLimite: '',
      ordem: maxOrdem + 1,
      updatedAt: new Date().toISOString(),
    };

    aplicarCartoes([...cartoes, novo]);
    setNovoCartaoTitulo('');

    try {
      await salvarTrelloCartaoNuvem(novo);
    } catch {
      onNotificar?.('Erro ao salvar cartão na nuvem.', 'erro');
    }
  };

  // Salvar cartão vindo do modal
  const handleSalvarCartaoModal = async (atualizado: TrelloCartao) => {
    const anterior = cartoes.find((c) => c.id === atualizado.id);
    if (!anterior) return;

    let listaAtualizada: TrelloCartao[];
    let paraSalvarLote: TrelloCartao[] = [];

    if (anterior.quadroId !== atualizado.quadroId) {
      // Se mudou de quadro pelo select, envia para o final da coluna destino
      const destino = cartoesDaPessoa
        .filter((c) => c.quadroId === atualizado.quadroId && c.id !== atualizado.id)
        .sort((a, b) => a.ordem - b.ordem);
      const maxOrdem = destino.reduce((acc, c) => Math.max(acc, c.ordem), -1);
      const movido = { ...atualizado, ordem: maxOrdem + 1 };
      listaAtualizada = cartoes.map((c) => (c.id === movido.id ? movido : c));
      paraSalvarLote = [movido];
    } else {
      listaAtualizada = cartoes.map((c) => (c.id === atualizado.id ? atualizado : c));
      paraSalvarLote = [atualizado];
    }

    aplicarCartoes(listaAtualizada);
    try {
      await salvarLoteTrelloCartoesNuvem(paraSalvarLote);
      onNotificar?.('Cartão atualizado!', 'sucesso');
    } catch {
      onNotificar?.('Erro ao atualizar cartão na nuvem.', 'erro');
    }
  };

  // Atualizar somente metadados de anexos imediatamente após upload/remoção
  const handleAtualizarAnexosCartao = async (cartaoId: string, novosAnexos: TrelloAnexoMeta[]) => {
    const alvo = cartoes.find((c) => c.id === cartaoId);
    if (!alvo) return;
    const atualizado: TrelloCartao = {
      ...alvo,
      anexos: novosAnexos,
      updatedAt: new Date().toISOString(),
    };
    aplicarCartoes(cartoes.map((c) => (c.id === cartaoId ? atualizado : c)));
    await salvarTrelloCartaoNuvem(atualizado);
  };

  // Duplicar cartão (sem duplicar os mesmos IDs de anexo para evitar exclusão compartilhada)
  const handleDuplicarCartao = async (base: TrelloCartao) => {
    const doQuadro = cartoesDaPessoa.filter((c) => c.quadroId === base.quadroId);
    const maxOrdem = doQuadro.reduce((acc, c) => Math.max(acc, c.ordem), -1);
    const copia: TrelloCartao = {
      ...base,
      id: gerarIdTrello('crd'),
      titulo: `${base.titulo} (cópia)`.slice(0, 500),
      etiquetas: (base.etiquetas || []).map((et) => ({ ...et, id: gerarIdTrello('tag') })),
      anexos: [],
      ordem: maxOrdem + 1,
      updatedAt: new Date().toISOString(),
    };
    aplicarCartoes([...cartoes, copia]);
    try {
      await salvarTrelloCartaoNuvem(copia);
      onNotificar?.('Cartão duplicado (anexos não são copiados).', 'sucesso');
    } catch {
      onNotificar?.('Erro ao duplicar cartão.', 'erro');
    }
  };

  // Excluir cartão e seus anexos
  const handleExcluirCartao = async (alvo: TrelloCartao) => {
    aplicarCartoes(cartoes.filter((c) => c.id !== alvo.id));
    try {
      await removerTrelloCartaoComAnexosNuvem(alvo);
      onNotificar?.('Cartão excluído.', 'sucesso');
    } catch {
      onNotificar?.('Erro ao excluir cartão.', 'erro');
    }
  };

  // Drag and Drop: soltar cartão em outro lugar ou quadro
  const handleDropCartao = async (quadroDestinoId: string, cartaoAntesDeId?: string) => {
    const idArrastado = cartaoArrastadoId;
    setCartaoArrastadoId(null);
    setQuadroDropAlvoId(null);
    setCartaoDropAlvoId(null);

    if (!idArrastado) return;
    const origem = cartoesDaPessoa.find((c) => c.id === idArrastado);
    if (!origem) return;
    if (cartaoAntesDeId === idArrastado) return;

    const origemQuadroId = origem.quadroId;
    const destinoSemArrastado = cartoesDaPessoa
      .filter((c) => c.quadroId === quadroDestinoId && c.id !== idArrastado)
      .sort((a, b) => a.ordem - b.ordem);

    let insertIdx = destinoSemArrastado.length;
    if (cartaoAntesDeId) {
      const idx = destinoSemArrastado.findIndex((c) => c.id === cartaoAntesDeId);
      if (idx >= 0) insertIdx = idx;
    }

    const movido: TrelloCartao = {
      ...origem,
      quadroId: quadroDestinoId,
      updatedAt: new Date().toISOString(),
    };
    destinoSemArrastado.splice(insertIdx, 0, movido);

    const destinoReordenado = destinoSemArrastado.map((c, i) => ({
      ...c,
      ordem: i,
    }));

    const alterados: TrelloCartao[] = [...destinoReordenado];

    if (origemQuadroId !== quadroDestinoId) {
      const origemRestante = cartoesDaPessoa
        .filter((c) => c.quadroId === origemQuadroId && c.id !== idArrastado)
        .sort((a, b) => a.ordem - b.ordem)
        .map((c, i) => ({ ...c, ordem: i }));
      alterados.push(...origemRestante);
    }

    const mapaAlterados = new Map(alterados.map((c) => [c.id, c]));
    aplicarCartoes(cartoes.map((c) => mapaAlterados.get(c.id) || c));

    try {
      await salvarLoteTrelloCartoesNuvem(alterados);
    } catch {
      onNotificar?.('Erro ao mover cartão na nuvem.', 'erro');
    }
  };

  // Adicionar nova pessoa independente no Trello
  const handleAdicionarPessoaTrello = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const nomeLimpo = novaPessoaNome.trim();
    if (!nomeLimpo) return;

    const jaExiste = pessoas.some(
      (p) => normalizarChaveResponsavel(p) === normalizarChaveResponsavel(nomeLimpo)
    );
    if (jaExiste) {
      onNotificar?.(`"${nomeLimpo}" já está na lista dos Quadros Trello.`, 'erro');
      return;
    }

    const novosNomes = [...pessoas, nomeLimpo];
    const novasCores = { ...coresTrello, [nomeLimpo]: novaPessoaCor };

    setSalvandoPessoa(true);
    setPessoas(novosNomes);
    setCoresTrello(novasCores);
    setPessoaAtiva(nomeLimpo);
    setNovaPessoaNome('');
    setAdicionandoPessoa(false);

    try {
      await salvarTrelloPessoasNuvem(novosNomes, novasCores);
      onNotificar?.(`"${nomeLimpo}" adicionado aos Quadros Trello!`, 'sucesso');
    } catch {
      onNotificar?.('Erro ao salvar nova pessoa na nuvem.', 'erro');
    } finally {
      setSalvandoPessoa(false);
    }
  };

  // Remover pessoa da lista independente do Trello (não altera lista de licitações)
  const handleConfirmarRemocaoPessoa = async () => {
    if (!pessoaParaRemover) return;
    if (pessoas.length <= 1) {
      onNotificar?.('Mantenha pelo menos uma pessoa nos Quadros Trello.', 'erro');
      setPessoaParaRemover(null);
      return;
    }

    const alvo = pessoaParaRemover;
    const chaveAlvo = normalizarChaveResponsavel(alvo);
    const novosNomes = pessoas.filter((p) => normalizarChaveResponsavel(p) !== chaveAlvo);
    const novasCores: Record<string, string> = {};
    for (const [k, v] of Object.entries(coresTrello)) {
      if (normalizarChaveResponsavel(k) !== chaveAlvo) {
        novasCores[k] = v;
      }
    }

    setRemovendoPessoa(true);
    setPessoas(novosNomes);
    setCoresTrello(novasCores);
    if (normalizarChaveResponsavel(pessoaAtiva) === chaveAlvo) {
      setPessoaAtiva(novosNomes[0] || '');
    }
    setPessoaParaRemover(null);

    try {
      await salvarTrelloPessoasNuvem(novosNomes, novasCores);
      onNotificar?.(`"${alvo}" removido dos Quadros Trello.`, 'sucesso');
    } catch {
      onNotificar?.('Erro ao remover pessoa na nuvem.', 'erro');
    } finally {
      setRemovendoPessoa(false);
    }
  };

  // Drag and Drop: reordenar colunas/quadros livremente
  const handleDropQuadro = async (
    quadroDestinoId: string,
    posicao: 'antes' | 'depois'
  ) => {
    const idArrastado = quadroArrastadoId;
    setQuadroArrastadoId(null);
    setQuadroReordenarAlvoId(null);

    if (!idArrastado || idArrastado === quadroDestinoId) return;

    const origemIdx = quadrosDaPessoa.findIndex((q) => q.id === idArrastado);
    const destinoIdxInicial = quadrosDaPessoa.findIndex((q) => q.id === quadroDestinoId);
    if (origemIdx < 0 || destinoIdxInicial < 0) return;

    const reordenados = [...quadrosDaPessoa];
    const [movido] = reordenados.splice(origemIdx, 1);

    let insertIdx = reordenados.findIndex((q) => q.id === quadroDestinoId);
    if (insertIdx < 0) return;
    if (posicao === 'depois') insertIdx += 1;

    reordenados.splice(insertIdx, 0, movido);

    const normalizados = reordenados.map((q, i) => ({
      ...q,
      ordem: i,
      updatedAt: new Date().toISOString(),
    }));
    const mapa = new Map(normalizados.map((q) => [q.id, q]));

    aplicarQuadros(quadros.map((q) => mapa.get(q.id) || q));
    try {
      await salvarLoteTrelloQuadrosNuvem(normalizados);
    } catch {
      onNotificar?.('Erro ao reordenar quadros na nuvem.', 'erro');
    }
  };

  const senhaHashEfetivo = senhaHashSalvo || TRELLO_HASH_PADRAO;

  const handleDesbloquear = () => {
    setDesbloqueado(true);
  };

  const handleBloquear = () => {
    setDesbloqueado(false);
    setModalAlterarSenhaAberto(false);
  };

  const handleDefinirOuAlterarSenha = async (novoHash: string) => {
    await salvarTrelloSegurancaNuvem(novoHash);
    setSenhaHashSalvo(novoHash);
    onNotificar?.('Senha dos Quadros Trello salva com sucesso!', 'sucesso');
  };

  const estiloPessoaAtiva = obterEstiloCorResponsavel(pessoaAtiva, coresTrello);
  const totalCartoesAtivos = cartoesDaPessoa.length;

  // Bloqueio por senha (pede sempre que entrar na aba)
  if (carregandoSeguranca || !desbloqueado) {
    return (
      <TrelloSenhaGate
        senhaHashSalvo={senhaHashSalvo}
        carregando={carregandoSeguranca}
        onDesbloquear={handleDesbloquear}
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Seletor independente de pessoas do Trello */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg px-4 py-3 shadow-sm space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <User className="w-3.5 h-3.5" />
            <span>Pessoas do Trello (lista independente)</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {pessoaAtiva && (
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Visualizando:{' '}
                <strong className="text-slate-800 dark:text-slate-100">{pessoaAtiva}</strong>
                {' '}({quadrosDaPessoa.length}{' '}
                {quadrosDaPessoa.length === 1 ? 'quadro' : 'quadros'} • {totalCartoesAtivos}{' '}
                {totalCartoesAtivos === 1 ? 'cartão' : 'cartões'})
              </span>
            )}
            <button
              type="button"
              onClick={() => setModalAlterarSenhaAberto(true)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="Alterar senha do Trello"
            >
              <KeyRound className="w-3 h-3" />
              Senha
            </button>
            <button
              type="button"
              onClick={handleBloquear}
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="Bloquear Quadros Trello"
            >
              <Lock className="w-3 h-3" />
              Bloquear
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {pessoas.map((nome) => {
            const ativo = normalizarChaveResponsavel(nome) === chavePessoaAtiva;
            const estilo = obterEstiloCorResponsavel(nome, coresTrello);
            const qtd = contagemPorPessoa.get(normalizarChaveResponsavel(nome)) || 0;
            return (
              <div
                key={nome}
                className={`group/pessoa inline-flex items-center rounded-md border transition-all ${
                  ativo
                    ? 'bg-[#0F2C59] dark:bg-blue-600 text-white border-[#0F2C59] dark:border-blue-500 shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-900/70 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setPessoaAtiva(nome)}
                  className="inline-flex items-center gap-2 pl-3 pr-2 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-white/40"
                    style={{ backgroundColor: estilo.swatchHex }}
                  />
                  <span>{nome}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold leading-none ${
                      ativo
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {qtd}
                  </span>
                </button>
                {pessoas.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPessoaParaRemover(nome);
                    }}
                    title={`Remover ${nome} dos Quadros Trello`}
                    className={`pr-2 pl-0.5 py-1.5 transition-opacity cursor-pointer ${
                      ativo
                        ? 'text-blue-100/70 hover:text-white'
                        : 'text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 opacity-70 group-hover/pessoa:opacity-100'
                    }`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}

          {adicionandoPessoa ? (
            <form
              onSubmit={(e) => void handleAdicionarPessoaTrello(e)}
              className="inline-flex flex-wrap items-center gap-2 px-2.5 py-1.5 rounded-md bg-slate-50 dark:bg-slate-900 border border-[#0F2C59]/40 dark:border-blue-500/50"
            >
              <input
                ref={novaPessoaInputRef}
                type="text"
                autoFocus
                value={novaPessoaNome}
                onChange={(e) => setNovaPessoaNome(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setAdicionandoPessoa(false);
                    setNovaPessoaNome('');
                  }
                }}
                maxLength={60}
                placeholder="Nome da pessoa..."
                className="w-36 px-2 py-1 text-xs rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#0F2C59] dark:focus:ring-blue-500"
              />
              <div className="flex items-center gap-1">
                {CORES_RESPONSAVEIS.slice(0, 6).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    title={c.label}
                    onClick={() => setNovaPessoaCor(c.id)}
                    className={`w-4 h-4 rounded-full cursor-pointer transition-transform ${
                      novaPessoaCor === c.id
                        ? 'ring-2 ring-offset-1 ring-slate-800 dark:ring-white dark:ring-offset-slate-900 scale-110'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: c.swatchHex }}
                  />
                ))}
              </div>
              <button
                type="submit"
                disabled={salvandoPessoa || !novaPessoaNome.trim()}
                className="px-2.5 py-1 rounded text-[11px] font-semibold bg-[#0F2C59] dark:bg-blue-600 text-white hover:opacity-95 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                {salvandoPessoa ? 'Salvando...' : 'Adicionar'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdicionandoPessoa(false);
                  setNovaPessoaNome('');
                }}
                className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                title="Cancelar"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setNovaPessoaCor(sugerirProximaCorResponsavel(pessoas, coresTrello));
                setAdicionandoPessoa(true);
                setTimeout(() => novaPessoaInputRef.current?.focus(), 50);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold border border-dashed border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:border-slate-400 dark:hover:border-slate-500 transition-colors cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Adicionar nome
            </button>
          )}
        </div>
      </div>

      {/* Barra de busca e filtro por etiquetas */}
      {(quadrosDaPessoa.length > 0 || busca || filtroEtiqueta) && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg px-3.5 py-2.5">
          <div className="flex items-center gap-2 flex-1 max-w-md">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && idsCartoesDestacados.size > 0) {
                    const primeiroId = Array.from(idsCartoesDestacados)[0];
                    const el = document.querySelector(`[data-trello-cartao-id="${primeiroId}"]`) as HTMLElement | null;
                    el?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
                  }
                }}
                placeholder={`Buscar cartões de ${pessoaAtiva}...`}
                className="w-full pl-8 pr-8 py-1.5 text-xs rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F2C59]/25 dark:focus:ring-blue-500/40"
              />
              {busca && (
                <button
                  type="button"
                  onClick={() => setBusca('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  title="Limpar busca"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {filtroAtivo && (
              <span
                className={`px-2 py-1 rounded text-[10px] font-bold whitespace-nowrap shrink-0 border ${
                  idsCartoesDestacados.size > 0
                    ? 'bg-amber-100 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300'
                    : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                }`}
              >
                {idsCartoesDestacados.size === 0
                  ? 'Nenhum encontrado'
                  : `${idsCartoesDestacados.size} ${idsCartoesDestacados.size === 1 ? 'destacado' : 'destacados'}`}
              </span>
            )}
          </div>

          {etiquetasUnicasPessoa.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400 mr-0.5">
                <Tag className="w-3 h-3" />
                Etiquetas:
              </span>
              {etiquetasUnicasPessoa.map((et) => {
                const chave = `${et.texto.trim().toLowerCase()}::${et.cor}`;
                const selecionada = filtroEtiqueta === chave;
                const st = obterTrelloCor(et.cor);
                return (
                  <button
                    key={chave}
                    type="button"
                    onClick={() => setFiltroEtiqueta(selecionada ? null : chave)}
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-all cursor-pointer ${st.badgeClass} ${
                      selecionada
                        ? 'ring-2 ring-offset-1 ring-slate-900 dark:ring-white dark:ring-offset-[#0F172A]'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                  >
                    {et.texto}
                  </button>
                );
              })}
              {filtroEtiqueta && (
                <button
                  type="button"
                  onClick={() => setFiltroEtiqueta(null)}
                  className="text-[10px] font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white underline ml-1 cursor-pointer"
                >
                  Limpar
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {erroSincronizacao && (
        <div className="px-3.5 py-2 rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs">
          {erroSincronizacao}
        </div>
      )}

      {/* Área principal dos quadros */}
      {carregandoNuvem && quadrosDaPessoa.length === 0 ? (
        <div className="flex items-center justify-center gap-2 py-16 text-xs text-slate-500 dark:text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin" />
          Carregando quadros de {pessoaAtiva}...
        </div>
      ) : quadrosDaPessoa.length === 0 && !criandoQuadro ? (
        <div className="bg-white dark:bg-[#0F172A] border border-dashed border-slate-300 dark:border-slate-700 rounded-lg p-10 text-center space-y-4">
          <div
            className="gws-resp-badge w-12 h-12 rounded-lg mx-auto flex items-center justify-center border"
            style={estiloPessoaAtiva.badgeStyle}
          >
            <LayoutGrid className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Nenhum quadro criado ainda para {pessoaAtiva}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Crie um quadro personalizado ou gere em um clique as colunas padrão lado a lado (A Fazer, Em Andamento e Concluído).
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                setCriandoQuadro(true);
                setTimeout(() => novoQuadroInputRef.current?.focus(), 60);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-[#0F2C59] dark:bg-blue-600 text-white hover:opacity-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Criar primeiro quadro
            </button>
            <button
              type="button"
              disabled={criandoModelo}
              onClick={() => void handleCriarModeloPadrao()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer disabled:opacity-50"
            >
              {criandoModelo ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Kanban className="w-4 h-4" />
              )}
              Criar modelo padrão (A Fazer, Em Andamento, Concluído)
            </button>
          </div>
        </div>
      ) : (
        /* Canvas horizontal lado a lado */
        <div className="flex items-start gap-4 overflow-x-auto pb-6 pt-1 min-h-[420px]">
          {quadrosDaPessoa.map((quadro, idx) => {
            const corQuadro = obterTrelloCor(quadro.cor);
            const listaCartoes = cartoesFiltradosPorQuadro.get(quadro.id) || [];
            const ehAlvoQuadro = quadroDropAlvoId === quadro.id && cartaoArrastadoId !== null;
            const arrastandoEsteQuadro = quadroArrastadoId === quadro.id;
            const ehAlvoReordenarAntes =
              quadroArrastadoId !== null &&
              quadroArrastadoId !== quadro.id &&
              quadroReordenarAlvoId === quadro.id &&
              quadroReordenarPos === 'antes';
            const ehAlvoReordenarDepois =
              quadroArrastadoId !== null &&
              quadroArrastadoId !== quadro.id &&
              quadroReordenarAlvoId === quadro.id &&
              quadroReordenarPos === 'depois';
            const adicionandoAqui = adicionandoCartaoQuadroId === quadro.id;
            const menuAberto = menuQuadroAbertoId === quadro.id;

            return (
              <div key={quadro.id} className="relative flex items-stretch shrink-0">
                {ehAlvoReordenarAntes && (
                  <div className="w-1.5 rounded-full bg-[#0F2C59] dark:bg-blue-500 mr-2 shrink-0 self-stretch min-h-[180px]" />
                )}
                <section
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (quadroArrastadoId && quadroArrastadoId !== quadro.id) {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const pos: 'antes' | 'depois' =
                        e.clientX < rect.left + rect.width / 2 ? 'antes' : 'depois';
                      if (quadroReordenarAlvoId !== quadro.id) {
                        setQuadroReordenarAlvoId(quadro.id);
                      }
                      if (quadroReordenarPos !== pos) {
                        setQuadroReordenarPos(pos);
                      }
                      return;
                    }
                    if (cartaoArrastadoId && quadroDropAlvoId !== quadro.id) {
                      setQuadroDropAlvoId(quadro.id);
                    }
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                      if (quadroDropAlvoId === quadro.id) setQuadroDropAlvoId(null);
                      if (quadroReordenarAlvoId === quadro.id) setQuadroReordenarAlvoId(null);
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (quadroArrastadoId) {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const pos: 'antes' | 'depois' =
                        e.clientX < rect.left + rect.width / 2 ? 'antes' : 'depois';
                      void handleDropQuadro(quadro.id, pos);
                      return;
                    }
                    if (!cartaoDropAlvoId) {
                      void handleDropCartao(quadro.id);
                    }
                  }}
                  className={`w-[292px] sm:w-[308px] shrink-0 rounded-lg bg-slate-100/90 dark:bg-[#131822] border transition-all flex flex-col max-h-[calc(100vh-230px)] shadow-sm ${
                    arrastandoEsteQuadro ? 'opacity-45 scale-[0.98]' : ''
                  } ${
                    ehAlvoQuadro
                      ? 'border-[#0F2C59] dark:border-blue-500 ring-2 ring-[#0F2C59]/20 dark:ring-blue-500/30'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {/* Barra colorida superior do quadro */}
                  <div className={`h-1.5 w-full rounded-t-lg shrink-0 ${corQuadro.columnBarClass}`} />

                  {/* Cabeçalho do quadro (arrastável para mover a coluna inteira) */}
                  <div
                    draggable={editandoQuadroId !== quadro.id}
                    onDragStart={(e) => {
                      if (editandoQuadroId === quadro.id) {
                        e.preventDefault();
                        return;
                      }
                      setMenuQuadroAbertoId(null);
                      setCartaoArrastadoId(null);
                      setQuadroArrastadoId(quadro.id);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('application/x-trello-quadro', quadro.id);
                    }}
                    onDragEnd={() => {
                      setQuadroArrastadoId(null);
                      setQuadroReordenarAlvoId(null);
                    }}
                    title="Arraste para mover este quadro de posição"
                    className={`px-2.5 py-2.5 flex items-center justify-between gap-1.5 shrink-0 ${
                      editandoQuadroId === quadro.id
                        ? ''
                        : 'cursor-grab active:cursor-grabbing'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <span
                        className="text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 shrink-0"
                        title="Arrastar quadro"
                      >
                        <GripVertical className="w-3.5 h-3.5" />
                      </span>
                      {editandoQuadroId === quadro.id ? (
                        <input
                          type="text"
                          autoFocus
                          value={editandoQuadroTitulo}
                          onChange={(e) => setEditandoQuadroTitulo(e.target.value)}
                          onBlur={() => void handleSalvarRenomeacaoQuadro(quadro)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              void handleSalvarRenomeacaoQuadro(quadro);
                            } else if (e.key === 'Escape') {
                              setEditandoQuadroId(null);
                            }
                          }}
                          maxLength={300}
                          className="w-full px-2 py-0.5 text-xs font-bold rounded bg-white dark:bg-slate-900 border border-[#0F2C59] dark:border-blue-500 text-slate-900 dark:text-white focus:outline-none"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditandoQuadroId(quadro.id);
                            setEditandoQuadroTitulo(quadro.titulo);
                          }}
                          title="Clique para renomear ou arraste a barra para mover"
                          className="text-left text-xs font-bold text-slate-800 dark:text-slate-100 truncate hover:underline cursor-pointer"
                        >
                          {quadro.titulo}
                        </button>
                      )}
                      <span className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-300 shrink-0">
                        {listaCartoes.length}
                      </span>
                    </div>

                    {/* Menu de ações da coluna */}
                    <div className="relative shrink-0" data-trello-menu="true">
                    <button
                      type="button"
                      onClick={() =>
                        setMenuQuadroAbertoId(menuAberto ? null : quadro.id)
                      }
                      className="p-1 rounded text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                      title="Opções do quadro"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>

                    {menuAberto && (
                      <div className="absolute right-0 top-full mt-1 z-30 w-52 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 shadow-xl p-2 space-y-2">
                        <div>
                          <div className="px-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                            Cor do quadro
                          </div>
                          <div className="grid grid-cols-5 gap-1.5 px-1">
                            {TRELLO_CORES.map((c) => (
                              <button
                                key={c.id}
                                type="button"
                                title={c.label}
                                onClick={() => void handleMudarCorQuadro(quadro, c.id)}
                                className={`w-7 h-7 rounded flex items-center justify-center cursor-pointer transition-transform ${
                                  quadro.cor === c.id
                                    ? 'ring-2 ring-offset-1 ring-slate-900 dark:ring-white dark:ring-offset-[#0F172A]'
                                    : 'hover:scale-105'
                                }`}
                                style={{ backgroundColor: c.swatch }}
                              >
                                {quadro.cor === c.id && <Check className="w-3.5 h-3.5 text-white" />}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="border-t border-slate-200 dark:border-slate-800 pt-1.5 space-y-0.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => void handleMoverQuadro(quadro, -1)}
                            className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            Mover para esquerda
                          </button>
                          <button
                            type="button"
                            disabled={idx === quadrosDaPessoa.length - 1}
                            onClick={() => void handleMoverQuadro(quadro, 1)}
                            className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                          >
                            <ArrowRight className="w-3.5 h-3.5" />
                            Mover para direita
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMenuQuadroAbertoId(null);
                              setQuadroParaExcluir(quadro);
                            }}
                            className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Excluir quadro
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Lista de cartões */}
                <div className="flex-1 overflow-y-auto px-2.5 pb-2 space-y-2 min-h-[48px]">
                  {listaCartoes.length === 0 && !adicionandoAqui && (
                    <div
                      onDragOver={(e) => {
                        if (quadroArrastadoId) return;
                        e.preventDefault();
                      }}
                      onDrop={(e) => {
                        if (quadroArrastadoId) return;
                        e.preventDefault();
                        e.stopPropagation();
                        void handleDropCartao(quadro.id);
                      }}
                      className="rounded-md border border-dashed border-slate-300/80 dark:border-slate-700/80 px-3 py-4 text-center text-[11px] text-slate-400 dark:text-slate-500"
                    >
                      Arraste um cartão ou crie abaixo
                    </div>
                  )}

                  {listaCartoes.map((cartao) => {
                    const corCard = obterTrelloCor(cartao.cor);
                    const arrastando = cartaoArrastadoId === cartao.id;
                    const alvoAntes =
                      cartaoArrastadoId !== null &&
                      cartaoDropAlvoId === cartao.id &&
                      cartaoArrastadoId !== cartao.id;
                    const qtdAnexos = cartao.anexos?.length || 0;
                    const temDesc = Boolean((cartao.descricao || '').trim());
                    const destacado = filtroAtivo && idsCartoesDestacados.has(cartao.id);
                    const esmaecido = filtroAtivo && !destacado;

                    return (
                      <div key={cartao.id} className="space-y-1.5">
                        {alvoAntes && (
                          <div className="h-1 rounded-full bg-[#0F2C59] dark:bg-blue-500 mx-1" />
                        )}
                        <div
                          data-trello-cartao-id={cartao.id}
                          draggable
                          onDragStart={(e) => {
                            e.stopPropagation();
                            setQuadroArrastadoId(null);
                            setCartaoArrastadoId(cartao.id);
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('application/x-trello-cartao', cartao.id);
                          }}
                          onDragEnd={() => {
                            setCartaoArrastadoId(null);
                            setQuadroDropAlvoId(null);
                            setCartaoDropAlvoId(null);
                          }}
                          onDragOver={(e) => {
                            if (quadroArrastadoId) return;
                            e.preventDefault();
                            e.stopPropagation();
                            setQuadroDropAlvoId(quadro.id);
                            if (cartaoDropAlvoId !== cartao.id) {
                              setCartaoDropAlvoId(cartao.id);
                            }
                          }}
                          onDrop={(e) => {
                            if (quadroArrastadoId) return;
                            e.preventDefault();
                            e.stopPropagation();
                            void handleDropCartao(quadro.id, cartao.id);
                          }}
                          onClick={() => setCartaoAbertoId(cartao.id)}
                          className={`group rounded-md border p-2.5 shadow-sm transition-all cursor-pointer select-none ${corCard.cardClass} ${
                            arrastando ? 'opacity-40 scale-[0.98]' : 'hover:shadow'
                          } ${destacado ? 'gws-trello-card-blink' : ''} ${esmaecido ? 'opacity-55' : ''}`}
                        >
                          {/* Etiquetas */}
                          {cartao.etiquetas && cartao.etiquetas.length > 0 && (
                            <div className="flex flex-wrap gap-1 mb-1.5">
                              {cartao.etiquetas.map((et) => {
                                const st = obterTrelloCor(et.cor);
                                return (
                                  <span
                                    key={et.id}
                                    className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold leading-tight max-w-full truncate ${st.badgeClass}`}
                                  >
                                    {et.texto}
                                  </span>
                                );
                              })}
                            </div>
                          )}

                          {/* Título */}
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug break-words">
                            {cartao.titulo}
                          </p>

                          {/* Rodapé compacto de metadados */}
                          {(temDesc || qtdAnexos > 0) && (
                            <div className="mt-2 pt-1.5 border-t border-black/5 dark:border-white/10 flex flex-wrap items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400">
                              {temDesc && (
                                <span className="inline-flex items-center" title="Possui descrição">
                                  <AlignLeft className="w-3 h-3" />
                                </span>
                              )}
                              {qtdAnexos > 0 && (
                                <span
                                  className="inline-flex items-center gap-0.5 font-semibold"
                                  title={`${qtdAnexos} documento(s) anexado(s)`}
                                >
                                  <Paperclip className="w-3 h-3" />
                                  {qtdAnexos}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Rodapé: adicionar cartão */}
                <div className="p-2.5 pt-1 shrink-0">
                  {adicionandoAqui ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleCriarCartao(quadro.id);
                      }}
                      className="space-y-2"
                    >
                      <textarea
                        autoFocus
                        rows={2}
                        value={novoCartaoTitulo}
                        onChange={(e) => setNovoCartaoTitulo(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            void handleCriarCartao(quadro.id);
                          } else if (e.key === 'Escape') {
                            setAdicionandoCartaoQuadroId(null);
                            setNovoCartaoTitulo('');
                          }
                        }}
                        maxLength={500}
                        placeholder="Digite o título do cartão..."
                        className="w-full px-2.5 py-2 text-xs rounded-md bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F2C59]/30 dark:focus:ring-blue-500/40 resize-none"
                      />
                      <div className="flex items-center gap-1.5">
                        <button
                          type="submit"
                          disabled={!novoCartaoTitulo.trim()}
                          className="px-3 py-1.5 rounded-md text-xs font-semibold bg-[#0F2C59] dark:bg-blue-600 text-white hover:opacity-95 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        >
                          Adicionar cartão
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAdicionandoCartaoQuadroId(null);
                            setNovoCartaoTitulo('');
                          }}
                          className="p-1.5 rounded-md text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setAdicionandoCartaoQuadroId(quadro.id);
                        setNovoCartaoTitulo('');
                      }}
                      className="w-full flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Adicionar cartão
                    </button>
                  )}
                </div>
                </section>
                {ehAlvoReordenarDepois && (
                  <div className="w-1.5 rounded-full bg-[#0F2C59] dark:bg-blue-500 ml-2 shrink-0 self-stretch min-h-[180px]" />
                )}
              </div>
            );
          })}

          {/* Coluna final: criar novo quadro lado a lado */}
          <div className="w-[292px] sm:w-[308px] shrink-0">
            {criandoQuadro ? (
              <form
                onSubmit={(e) => void handleCriarQuadro(e)}
                className="rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 p-3 shadow-sm space-y-2.5"
              >
                <input
                  ref={novoQuadroInputRef}
                  type="text"
                  autoFocus
                  value={novoQuadroTitulo}
                  onChange={(e) => setNovoQuadroTitulo(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setCriandoQuadro(false);
                      setNovoQuadroTitulo('');
                    }
                  }}
                  maxLength={300}
                  placeholder="Nome do quadro (ex.: Cotação, Revisão...)"
                  className="w-full px-2.5 py-2 text-xs font-medium rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F2C59]/30 dark:focus:ring-blue-500/40"
                />
                <div className="flex flex-wrap items-center gap-1.5">
                  {TRELLO_CORES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      title={c.label}
                      onClick={() => setNovoQuadroCor(c.id)}
                      className={`w-5 h-5 rounded flex items-center justify-center cursor-pointer ${
                        novoQuadroCor === c.id
                          ? 'ring-2 ring-offset-1 ring-slate-900 dark:ring-white dark:ring-offset-[#0F172A]'
                          : 'opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: c.swatch }}
                    >
                      {novoQuadroCor === c.id && <Check className="w-3 h-3 text-white" />}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="submit"
                    disabled={!novoQuadroTitulo.trim()}
                    className="px-3 py-1.5 rounded-md text-xs font-semibold bg-[#0F2C59] dark:bg-blue-600 text-white hover:opacity-95 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    Criar quadro
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCriandoQuadro(false);
                      setNovoQuadroTitulo('');
                    }}
                    className="p-1.5 rounded-md text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setCriandoQuadro(true);
                  setTimeout(() => novoQuadroInputRef.current?.focus(), 60);
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-slate-200/60 dark:bg-slate-900/60 hover:bg-slate-200 dark:hover:bg-slate-800 border border-dashed border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Adicionar outro quadro
              </button>
            )}
          </div>
        </div>
      )}

      {/* Modal de edição do cartão */}
      {cartaoAberto && (
        <TrelloCardModal
          cartao={cartaoAberto}
          quadrosDoResponsavel={quadrosDaPessoa}
          etiquetasSugeridas={etiquetasUnicasPessoa}
          coresResponsaveis={coresTrello}
          onSalvar={handleSalvarCartaoModal}
          onAtualizarAnexos={handleAtualizarAnexosCartao}
          onDuplicar={handleDuplicarCartao}
          onExcluir={handleExcluirCartao}
          onFechar={() => setCartaoAbertoId(null)}
          onNotificar={onNotificar}
        />
      )}

      {/* Modal inline de confirmação para remover nome da lista do Trello */}
      {pessoaParaRemover && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPessoaParaRemover(null);
          }}
        >
          <div className="w-full max-w-sm rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Remover "{pessoaParaRemover}" dos Quadros Trello?
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Isso remove apenas este nome da barra do Trello e <strong>não altera</strong> a lista de responsáveis das licitações.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPessoaParaRemover(null)}
                className="px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={removendoPessoa}
                onClick={() => void handleConfirmarRemocaoPessoa()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer disabled:opacity-50"
              >
                {removendoPessoa && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Remover nome
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal inline de confirmação para excluir quadro (sem window.confirm) */}
      {quadroParaExcluir && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setQuadroParaExcluir(null);
          }}
        >
          <div className="w-full max-w-sm rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Excluir quadro "{quadroParaExcluir.titulo}"?
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {(() => {
                  const qtd = cartoes.filter((c) => c.quadroId === quadroParaExcluir.id).length;
                  if (qtd === 0) return 'Este quadro está vazio e será removido permanentemente.';
                  return `Este quadro possui ${qtd} ${qtd === 1 ? 'cartão' : 'cartões'} (e seus anexos), que também serão removidos permanentemente.`;
                })()}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setQuadroParaExcluir(null)}
                className="px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={excluindoQuadro}
                onClick={() => void handleConfirmarExclusaoQuadro()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer disabled:opacity-50"
              >
                {excluindoQuadro && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Excluir quadro
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal para alterar a senha do Trello */}
      {modalAlterarSenhaAberto && (
        <TrelloAlterarSenhaModal
          senhaHashAtual={senhaHashEfetivo}
          onSalvarNovaSenha={handleDefinirOuAlterarSenha}
          onFechar={() => setModalAlterarSenhaAberto(false)}
        />
      )}
    </div>
  );
};
