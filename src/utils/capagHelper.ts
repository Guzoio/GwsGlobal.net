import { CapagEnte, CapagLoteMatch, CapagMetadata, SiconfiEnteDetalhes } from '../types';

export interface ClassificacaoPagamentoCapag {
  notaNormalizada: 'A+' | 'A' | 'B+' | 'B' | 'C' | 'D' | 'ND';
  tituloCurto: string;
  vereditoPagamento: string;
  recomendacaoFornecedor: string;
  nivelRisco: 'baixo' | 'moderado' | 'alto' | 'critico' | 'indefinido';
  badgeClasses: string;
  cardBorderClasses: string;
  cardBgClasses: string;
  textAccentClasses: string;
}

export function interpretarNotaCapag(capagRaw?: string): ClassificacaoPagamentoCapag {
  const nota = (capagRaw || '').trim().toUpperCase();

  if (nota === 'A+' || nota === 'A') {
    return {
      notaNormalizada: nota === 'A+' ? 'A+' : 'A',
      tituloCurto: nota === 'A+' ? 'CAPAG A+ • Excelência' : 'CAPAG A • Excelente',
      vereditoPagamento: 'Ótima Pagadora — Baixo Risco de Calote',
      recomendacaoFornecedor:
        'Prefeitura com excelente saúde fiscal, baixo endividamento, folga de caixa e contas equilibradas segundo o Tesouro Nacional.',
      nivelRisco: 'baixo',
      badgeClasses:
        'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
      cardBorderClasses: 'border-emerald-200 dark:border-emerald-900/70',
      cardBgClasses: 'bg-emerald-50/50 dark:bg-emerald-950/20',
      textAccentClasses: 'text-emerald-700 dark:text-emerald-400',
    };
  }

  if (nota === 'B+' || nota === 'B') {
    return {
      notaNormalizada: nota === 'B+' ? 'B+' : 'B',
      tituloCurto: nota === 'B+' ? 'CAPAG B+ • Boa' : 'CAPAG B • Regular',
      vereditoPagamento: 'Pagadora Regular — Risco Moderado',
      recomendacaoFornecedor:
        'Saúde fiscal dentro dos parâmetros do Tesouro. Costuma honrar empenhos, mas vale acompanhar os prazos de liquidação e liquidez.',
      nivelRisco: 'moderado',
      badgeClasses:
        'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/70',
      cardBorderClasses: 'border-sky-200 dark:border-sky-900/70',
      cardBgClasses: 'bg-sky-50/50 dark:bg-sky-950/20',
      textAccentClasses: 'text-sky-700 dark:text-sky-400',
    };
  }

  if (nota === 'C') {
    return {
      notaNormalizada: 'C',
      tituloCurto: 'CAPAG C • Atenção',
      vereditoPagamento: 'Alerta de Pagamento — Risco Alto',
      recomendacaoFornecedor:
        'Despesas correntes altas ou caixa apertado. Exija nota de empenho prévia antes de despachar e monitore de perto a ordem cronológica de pagamento.',
      nivelRisco: 'alto',
      badgeClasses:
        'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
      cardBorderClasses: 'border-amber-300 dark:border-amber-800/70',
      cardBgClasses: 'bg-amber-50/50 dark:bg-amber-950/20',
      textAccentClasses: 'text-amber-700 dark:text-amber-400',
    };
  }

  if (nota === 'D') {
    return {
      notaNormalizada: 'D',
      tituloCurto: 'CAPAG D • Crítica',
      vereditoPagamento: 'Risco Crítico de Atraso / Inadimplência Contábil',
      recomendacaoFornecedor:
        'Situação fiscal crítica ou ausência de prestação de contas obrigatórias no SICONFI. Redobre cautela no fornecimento e garanta lastro orçamentário.',
      nivelRisco: 'critico',
      badgeClasses:
        'bg-rose-50 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70',
      cardBorderClasses: 'border-rose-300 dark:border-rose-900/70',
      cardBgClasses: 'bg-rose-50/50 dark:bg-rose-950/20',
      textAccentClasses: 'text-rose-700 dark:text-rose-400',
    };
  }

  return {
    notaNormalizada: 'ND',
    tituloCurto: 'CAPAG n.d. • Sem Nota',
    vereditoPagamento: 'Sem Dados Oficiais Publicados no Período',
    recomendacaoFornecedor:
      'O município não enviou todas as declarações contábeis exigidas ao SICONFI no ano base, impedindo o cálculo da nota pelo Tesouro.',
    nivelRisco: 'indefinido',
    badgeClasses:
      'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    cardBorderClasses: 'border-slate-300 dark:border-slate-700',
    cardBgClasses: 'bg-slate-50 dark:bg-slate-900/50',
    textAccentClasses: 'text-slate-600 dark:text-slate-400',
  };
}

export function formatarPercentualIndicadorCapag(valor?: number | null): string {
  if (valor === null || valor === undefined || !Number.isFinite(valor)) {
    return 'n.d.';
  }
  return `${(valor * 100).toFixed(2).replace('.', ',')}%`;
}

export function badgeCorNotaIndicador(nota?: string): string {
  const n = (nota || '').trim().toUpperCase();
  if (n === 'A') return 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800';
  if (n === 'B') return 'bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800';
  if (n === 'C') return 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800';
  return 'bg-slate-100 text-slate-600 border-slate-300 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700';
}

export type SemaforoCapagCor = 'verde' | 'amarelo' | 'vermelho' | 'indefinido';

export interface SemaforoCapagInfo {
  cor: SemaforoCapagCor;
  nota: string;
  tituloSinal: string;
  descricaoSinal: string;
  bannerClasses: string;
  inputBorderClasses: string;
  badgeSolidClasses: string;
}

export function obterSemaforoCapag(capagRaw?: string): SemaforoCapagInfo {
  const nota = (capagRaw || '').trim().toUpperCase() || 'N.D.';

  if (nota === 'A+' || nota === 'A') {
    return {
      cor: 'verde',
      nota,
      tituloSinal: 'Sinal Verde • Prefeitura Boa Pagadora',
      descricaoSinal:
        'Contas em dia, baixo endividamento e boa folga de caixa segundo o Tesouro Nacional.',
      bannerClasses:
        'bg-emerald-50 border-emerald-300 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-700/80 dark:text-emerald-100',
      inputBorderClasses:
        'border-emerald-500 dark:border-emerald-500 ring-1 ring-emerald-500/25',
      badgeSolidClasses:
        'bg-emerald-600 text-white border-emerald-700',
    };
  }

  if (nota === 'B+' || nota === 'B') {
    return {
      cor: 'amarelo',
      nota,
      tituloSinal: 'Sinal Amarelo • Atenção Moderada (Nota B)',
      descricaoSinal:
        'Saúde fiscal regular. Costuma honrar empenhos, mas recomenda-se acompanhar os prazos de liquidação.',
      bannerClasses:
        'bg-yellow-50 border-yellow-300 text-yellow-950 dark:bg-yellow-950/35 dark:border-yellow-700/80 dark:text-yellow-100',
      inputBorderClasses:
        'border-amber-400 dark:border-amber-500 ring-1 ring-amber-400/30',
      badgeSolidClasses:
        'bg-amber-400 text-slate-950 border-amber-500',
    };
  }

  if (nota === 'C' || nota === 'D') {
    return {
      cor: 'vermelho',
      nota,
      tituloSinal:
        nota === 'D'
          ? 'Sinal Vermelho • Risco Crítico (Nota D)'
          : 'Sinal Vermelho • Risco Alto de Pagamento (Nota C)',
      descricaoSinal:
        nota === 'D'
          ? 'Situação crítica ou ausência de prestação de contas obrigatórias ao Tesouro Nacional. Redobre a cautela.'
          : 'Despesas altas ou caixa apertado. Exija empenho prévio e acompanhe de perto a ordem cronológica de pagamento.',
      bannerClasses:
        'bg-rose-50 border-rose-300 text-rose-950 dark:bg-rose-950/45 dark:border-rose-700/80 dark:text-rose-100',
      inputBorderClasses:
        'border-rose-500 dark:border-rose-500 ring-1 ring-rose-500/25',
      badgeSolidClasses:
        'bg-rose-600 text-white border-rose-700',
    };
  }

  return {
    cor: 'indefinido',
    nota,
    tituloSinal: 'Sem Sinal Definido • CAPAG n.d.',
    descricaoSinal:
      'Município sem nota calculada pelo Tesouro Nacional no período vigente (dados pendentes no SICONFI).',
    bannerClasses:
      'bg-slate-100 border-slate-300 text-slate-800 dark:bg-slate-800/70 dark:border-slate-700 dark:text-slate-200',
    inputBorderClasses: '',
    badgeSolidClasses:
      'bg-slate-600 text-white border-slate-700',
  };
}

export async function buscarCapagMunicipiosApi(
  q: string,
  uf = '',
  limite = 40
): Promise<{ metadata: CapagMetadata | null; itens: CapagEnte[] }> {
  const params = new URLSearchParams();
  if (q.trim()) params.set('q', q.trim());
  if (uf.trim()) params.set('uf', uf.trim());
  params.set('limite', String(limite));

  const resp = await fetch(`/api/capag/buscar?${params.toString()}`);
  const data = await resp.json();
  if (!resp.ok || !data?.sucesso) {
    throw new Error(data?.erro || 'Erro ao consultar base CAPAG.');
  }
  return {
    metadata: data.metadata || null,
    itens: Array.isArray(data.itens) ? data.itens : [],
  };
}

export async function consultarCapagEmLoteApi(
  consultas: Array<{ id: string | number; orgao: string; uf?: string }>
): Promise<{ metadata: CapagMetadata | null; resultados: Record<string, CapagLoteMatch> }> {
  if (consultas.length === 0) {
    return { metadata: null, resultados: {} };
  }
  const resp = await fetch('/api/capag/lote', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ consultas }),
  });
  const data = await resp.json();
  if (!resp.ok || !data?.sucesso) {
    throw new Error(data?.erro || 'Erro ao consultar lote CAPAG.');
  }
  return {
    metadata: data.metadata || null,
    resultados: data.resultados || {},
  };
}

export async function atualizarBaseCapagApi(): Promise<CapagMetadata | null> {
  const resp = await fetch('/api/capag/atualizar', { method: 'POST' });
  const data = await resp.json();
  if (!resp.ok || !data?.sucesso) {
    throw new Error(data?.erro || 'Não foi possível atualizar a base CAPAG.');
  }
  return data.metadata || null;
}

export async function buscarDetalhesSiconfiApi(codIbge: string): Promise<SiconfiEnteDetalhes | null> {
  if (!/^\d{6,7}$/.test(codIbge)) return null;
  const resp = await fetch(`/api/capag/ente/${codIbge}`);
  const data = await resp.json();
  if (!resp.ok || !data?.sucesso) return null;
  return data as SiconfiEnteDetalhes;
}
