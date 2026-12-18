/**
 * Conversor numérico monetário para texto por extenso em Português do Brasil (PT-BR).
 * Trata reais e centavos, singular e plural, milhões, milhares e centenas.
 */

const UNIDADES = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove'];
const ESPECIAIS = ['dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
const DEZENAS = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
const CENTENAS = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];

function converterGrupo(n: number): string {
  if (n === 0) return '';
  if (n === 100) return 'cem';

  const c = Math.floor(n / 100);
  const d = Math.floor((n % 100) / 10);
  const u = n % 10;
  const partes: string[] = [];

  if (c > 0) partes.push(CENTENAS[c]);

  if (d === 1) {
    partes.push(ESPECIAIS[u]);
  } else {
    if (d > 1) partes.push(DEZENAS[d]);
    if (u > 0) partes.push(UNIDADES[u]);
  }

  return partes.join(' e ');
}

export function formatarMoeda(valor: number): string {
  if (isNaN(valor)) return 'R$ 0,00';
  return valor.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function valorPorExtensoPtBr(valor: number): string {
  if (isNaN(valor) || valor === 0) return 'zero reais';
  if (valor < 0) return 'menos ' + valorPorExtensoPtBr(Math.abs(valor));

  const inteiro = Math.floor(valor);
  const centavos = Math.round((valor - inteiro) * 100);

  const partesTexto: string[] = [];

  // Bilhões
  const bilhoes = Math.floor(inteiro / 1_000_000_000) % 1_000;
  if (bilhoes > 0) {
    const txt = converterGrupo(bilhoes);
    partesTexto.push(`${txt} ${bilhoes === 1 ? 'bilhão' : 'bilhões'}`);
  }

  // Milhões
  const milhoes = Math.floor(inteiro / 1_000_000) % 1_000;
  if (milhoes > 0) {
    const txt = converterGrupo(milhoes);
    partesTexto.push(`${txt} ${milhoes === 1 ? 'milhão' : 'milhões'}`);
  }

  // Milhares
  const milhares = Math.floor(inteiro / 1_000) % 1_000;
  if (milhares > 0) {
    const txt = converterGrupo(milhares);
    if (milhares === 1 && partesTexto.length === 0) {
      partesTexto.push('um mil');
    } else {
      partesTexto.push(`${txt} mil`);
    }
  }

  // Unidades / Centenas
  const resto = inteiro % 1_000;
  if (resto > 0) {
    partesTexto.push(converterGrupo(resto));
  }

  const textoInteiro = partesTexto.join(' e ');

  let textoMoeda = '';
  if (inteiro > 0) {
    if (inteiro === 1) {
      textoMoeda = `${textoInteiro} real`;
    } else if (inteiro % 1_000_000 === 0 && inteiro >= 1_000_000) {
      textoMoeda = `${textoInteiro} de reais`;
    } else {
      textoMoeda = `${textoInteiro} reais`;
    }
  }

  let textoCentavos = '';
  if (centavos > 0) {
    const txtC = converterGrupo(centavos);
    const rotuloC = centavos === 1 ? 'centavo' : 'centavos';
    textoCentavos = `${txtC} ${rotuloC}`;
  }

  if (textoMoeda && textoCentavos) {
    return `${textoMoeda} e ${textoCentavos}`;
  } else if (textoMoeda) {
    return textoMoeda;
  } else if (textoCentavos) {
    return textoCentavos;
  }

  return 'zero reais';
}

const MESES_PT_BR = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'
];

/**
 * Formata data no formato brasileiro oficial com cidade:
 * Ex: "Timóteo - MG, 24 de setembro de 2026"
 */
export function formatarDataExtensoPtBr(dataInput?: string, cidade = 'Timóteo - MG'): string {
  let dia = new Date().getDate();
  let mesIndex = new Date().getMonth();
  let ano = new Date().getFullYear();

  if (dataInput) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(dataInput)) {
      const [y, m, d] = dataInput.split('-').map(Number);
      dia = d;
      mesIndex = m - 1;
      ano = y;
    } else if (/^\d{2}\/\d{2}\/\d{4}$/.test(dataInput)) {
      const [d, m, y] = dataInput.split('/').map(Number);
      dia = d;
      mesIndex = m - 1;
      ano = y;
    } else {
      return dataInput;
    }
  }

  const nomeMes = MESES_PT_BR[mesIndex] || 'janeiro';
  return cidade ? `${cidade}, ${dia} de ${nomeMes} de ${ano}` : `${dia} de ${nomeMes} de ${ano}`;
}

/**
 * Converte qualquer formato de data (DD/MM/AAAA ou YYYY-MM-DD) para YYYY-MM-DD aceito pelo <input type="date">
 */
export function converterParaFormatoInputDate(dataInput?: string): string {
  if (!dataInput) return new Date().toISOString().split('T')[0];
  if (/^\d{4}-\d{2}-\d{2}$/.test(dataInput)) return dataInput;
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(dataInput)) {
    const [d, m, y] = dataInput.split('/');
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  return new Date().toISOString().split('T')[0];
}

/**
 * Converte qualquer texto de valor monetário ou número (ex: "2.530,57", "2530,57", "2530.57", "R$ 2.530,57", "1.250.000,00")
 * em um número float válido em JavaScript, aceitando pontos de milhar e vírgulas decimais sem conflito.
 */
export function parseMoedaBrasileira(valor: string | number | undefined | null): number | undefined {
  if (valor === undefined || valor === null) return undefined;
  if (typeof valor === 'number') {
    return isNaN(valor) ? undefined : valor;
  }
  const limpo = String(valor).trim().replace(/[^\d.,]/g, '');
  if (!limpo) return undefined;

  // Se contiver ponto E vírgula (ex: "2.530,57" ou "1.250.340,99" ou "2,530.57")
  if (limpo.includes('.') && limpo.includes(',')) {
    const ultimoPonto = limpo.lastIndexOf('.');
    const ultimaVirgula = limpo.lastIndexOf(',');
    if (ultimaVirgula > ultimoPonto) {
      // Padrão brasileiro: ponto é milhar, vírgula é decimal ("2.530,57")
      const normalizado = limpo.replace(/\./g, '').replace(',', '.');
      const num = parseFloat(normalizado);
      return !isNaN(num) ? num : undefined;
    } else {
      // Padrão internacional copiado: vírgula é milhar, ponto é decimal ("2,530.57")
      const normalizado = limpo.replace(/,/g, '');
      const num = parseFloat(normalizado);
      return !isNaN(num) ? num : undefined;
    }
  }

  // Se contiver apenas vírgula (ex: "2530,57" ou "120,5")
  if (limpo.includes(',')) {
    const partes = limpo.split(',');
    // Se tiver múltiplas vírgulas como milhares americanos (ex: "1,250,000")
    if (partes.length > 2) {
      const normalizado = limpo.replace(/,/g, '');
      const num = parseFloat(normalizado);
      return !isNaN(num) ? num : undefined;
    }
    const normalizado = limpo.replace(',', '.');
    const num = parseFloat(normalizado);
    return !isNaN(num) ? num : undefined;
  }

  // Se contiver apenas ponto:
  if (limpo.includes('.')) {
    const partes = limpo.split('.');
    // Se tiver mais de um ponto (ex: "2.530.57" ou "1.250.000")
    if (partes.length > 2) {
      const ultimaParte = partes[partes.length - 1];
      // Se a última parte tem 1 ou 2 dígitos (ex: "2.530.57" ou "1.500.5"), a última parte é decimal!
      if (ultimaParte.length === 1 || ultimaParte.length === 2) {
        const parteInteira = partes.slice(0, -1).join('');
        const num = parseFloat(`${parteInteira}.${ultimaParte}`);
        return !isNaN(num) ? num : undefined;
      }
      // Se a última parte tem 3 dígitos (ex: "1.250.000"), todos são milhares
      const normalizado = limpo.replace(/\./g, '');
      const num = parseFloat(normalizado);
      return !isNaN(num) ? num : undefined;
    }

    // Se tiver exatamente 1 ponto:
    // Se tiver exatamente 3 dígitos após o ponto E a parte inteira for <= 3 dígitos (ex: "2.530" ou "10.000")
    // no contexto de moeda brasileiro pode ser milhar exato
    if (/^\d{1,3}\.\d{3}$/.test(limpo)) {
      const normalizado = limpo.replace(/\./g, '');
      const num = parseFloat(normalizado);
      return !isNaN(num) ? num : undefined;
    }

    // Caso com ponto decimal padrão (ex: "2530.57" ou "120.5" ou "2.53")
    const num = parseFloat(limpo);
    return !isNaN(num) ? num : undefined;
  }

  // Número simples sem separador
  const num = parseFloat(limpo);
  return !isNaN(num) ? num : undefined;
}

/**
 * Formata um número em formato legível brasileiro sem o símbolo "R$", ex: "2.530,57"
 */
export function formatarNumeroPtBr(valor: number | undefined | null): string {
  if (valor === undefined || valor === null || isNaN(valor)) return '';
  return valor.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Formata um número para campos de entrada preservando até 4 casas decimais se houver,
 * mantendo pelo menos 2 casas decimais (ex: 2530.5 -> "2.530,50", 12.345 -> "12,345").
 */
export function formatarNumeroInputPtBr(
  valor: number | undefined | null,
  maxDecimals = 4
): string {
  if (valor === undefined || valor === null || isNaN(valor)) return '';
  return valor.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: maxDecimals,
  });
}

/**
 * Converte texto de percentual aceitando vírgula ou ponto (ex: "10,5", "10.5", "3.125").
 */
export function parsePercentualPtBr(valor: string | number | undefined | null): number | undefined {
  if (valor === undefined || valor === null) return undefined;
  if (typeof valor === 'number') {
    return isNaN(valor) ? undefined : valor;
  }
  const limpo = String(valor).trim().replace(/[^\d.,]/g, '');
  if (!limpo) return undefined;

  if (limpo.includes('.') && limpo.includes(',')) {
    const ultimoPonto = limpo.lastIndexOf('.');
    const ultimaVirgula = limpo.lastIndexOf(',');
    const normalizado =
      ultimaVirgula > ultimoPonto
        ? limpo.replace(/\./g, '').replace(',', '.')
        : limpo.replace(/,/g, '');
    const num = parseFloat(normalizado);
    return !isNaN(num) ? num : undefined;
  }

  if (limpo.includes(',')) {
    const partes = limpo.split(',');
    if (partes.length > 2) {
      const ultima = partes[partes.length - 1];
      const inteira = partes.slice(0, -1).join('');
      const num = parseFloat(`${inteira}.${ultima}`);
      return !isNaN(num) ? num : undefined;
    }
    const num = parseFloat(limpo.replace(',', '.'));
    return !isNaN(num) ? num : undefined;
  }

  if (limpo.includes('.')) {
    const partes = limpo.split('.');
    if (partes.length > 2) {
      const ultima = partes[partes.length - 1];
      const inteira = partes.slice(0, -1).join('');
      const num = parseFloat(`${inteira}.${ultima}`);
      return !isNaN(num) ? num : undefined;
    }
    const num = parseFloat(limpo);
    return !isNaN(num) ? num : undefined;
  }

  const num = parseFloat(limpo);
  return !isNaN(num) ? num : undefined;
}

/**
 * Formata percentual para input com vírgula decimal sem zeros desnecessários (ex: 10 -> "10", 10.5 -> "10,5").
 */
export function formatarPercentualPtBr(valor: number | undefined | null): string {
  if (valor === undefined || valor === null || isNaN(valor)) return '';
  return valor.toLocaleString('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 4,
    useGrouping: false,
  });
}

/**
 * Converte data_cadastro (DD/MM/AAAA ou AAAA-MM-DD) para timestamp em milissegundos
 * para ordenação precisa de datas mais recentes para as mais antigas.
 */
export function timestampDataCadastro(dataStr: string | undefined | null): number {
  if (!dataStr || typeof dataStr !== 'string') return 0;
  const limpa = dataStr.trim();
  if (!limpa) return 0;

  // Formato brasileiro DD/MM/AAAA ou DD/MM/YY
  if (limpa.includes('/')) {
    const partes = limpa.split('/');
    if (partes.length >= 3) {
      const dia = parseInt(partes[0], 10);
      const mes = parseInt(partes[1], 10) - 1; // 0-indexed no JS Date
      let ano = parseInt(partes[2].slice(0, 4), 10);
      if (ano < 100) ano += 2000;
      if (!isNaN(dia) && !isNaN(mes) && !isNaN(ano)) {
        return new Date(ano, mes, dia).getTime();
      }
    }
  }

  // Formato ISO AAAA-MM-DD
  if (limpa.includes('-')) {
    const partes = limpa.split('T')[0].split('-');
    if (partes.length >= 3) {
      const ano = parseInt(partes[0], 10);
      const mes = parseInt(partes[1], 10) - 1;
      const dia = parseInt(partes[2], 10);
      if (!isNaN(dia) && !isNaN(mes) && !isNaN(ano)) {
        return new Date(ano, mes, dia).getTime();
      }
    }
  }

  const d = new Date(limpa);
  return isNaN(d.getTime()) ? 0 : d.getTime();
}

/**
 * Função de comparação para ordenar licitações por data de cadastro da mais recente para a mais antiga (decrescente).
 * Em caso de empate na data, utiliza o ID em ordem decrescente como critério de desempate.
 */
export function compararLicitacoesPorDataCadastroDesc<
  T extends { data_cadastro?: string; id: number | string }
>(a: T, b: T): number {
  const tA = timestampDataCadastro(a.data_cadastro);
  const tB = timestampDataCadastro(b.data_cadastro);
  if (tB !== tA) {
    return tB - tA;
  }
  return Number(b.id) - Number(a.id);
}

export function normalizarTextoComparacao(valor: string | undefined | null): string {
  return (valor || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizarProcessoComparacao(valor: string | undefined | null): string {
  return normalizarTextoComparacao(valor)
    .replace(/\s*\/\s*/g, '/')
    .replace(/\b0+(\d+)/g, '$1');
}

export function normalizarDataComparacao(dataStr: string | undefined | null): string {
  const limpo = (dataStr || '').trim();
  if (!limpo) return '';
  if (/^\d{4}-\d{2}-\d{2}/.test(limpo)) {
    const [ano, mes, dia] = limpo.slice(0, 10).split('-');
    return `${dia}/${mes}/${ano}`;
  }
  if (/^\d{1,2}\/\d{1,2}\/\d{4}/.test(limpo)) {
    const [dia, mes, ano] = limpo.slice(0, 10).split('/');
    return `${dia.padStart(2, '0')}/${mes.padStart(2, '0')}/${ano}`;
  }
  return limpo;
}

export function encontrarLicitacaoDuplicada<
  T extends {
    orgao: string;
    processo_pregao: string;
    modalidade: string;
    data_cadastro: string;
  }
>(
  licitacoes: T[],
  candidata: {
    orgao: string;
    processo_pregao: string;
    modalidade: string;
    data_cadastro: string;
  }
): T | undefined {
  const orgCand = normalizarTextoComparacao(candidata.orgao);
  const procCand = normalizarProcessoComparacao(candidata.processo_pregao);
  const modCand = normalizarTextoComparacao(candidata.modalidade);
  const dataCand = normalizarDataComparacao(candidata.data_cadastro);

  if (!orgCand || !procCand || !modCand || !dataCand) return undefined;

  return licitacoes.find(lic => {
    return (
      normalizarTextoComparacao(lic.orgao) === orgCand &&
      normalizarProcessoComparacao(lic.processo_pregao) === procCand &&
      normalizarTextoComparacao(lic.modalidade) === modCand &&
      normalizarDataComparacao(lic.data_cadastro) === dataCand
    );
  });
}
