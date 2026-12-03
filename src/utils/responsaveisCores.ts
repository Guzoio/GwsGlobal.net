import type React from 'react';

export type CorResponsavelId =
  | 'azul'
  | 'verde'
  | 'petroleo'
  | 'mostarda'
  | 'terracota'
  | 'vinho'
  | 'ameixa'
  | 'grafite'
  | string;

export interface CorResponsavelConfig {
  id: string;
  label: string;
  swatchHex: string;
}

/**
 * Paleta executiva suave e bem diferenciada entre si (sem cores neon ou "estouradas").
 */
export const CORES_RESPONSAVEIS: CorResponsavelConfig[] = [
  { id: 'azul', label: 'Azul Marinho', swatchHex: '#3B6EA5' },
  { id: 'verde', label: 'Verde Sálvia', swatchHex: '#3D7A5A' },
  { id: 'petroleo', label: 'Azul Petróleo', swatchHex: '#2F7682' },
  { id: 'mostarda', label: 'Ouro Suave', swatchHex: '#A67C2E' },
  { id: 'terracota', label: 'Terracota', swatchHex: '#B85D43' },
  { id: 'vinho', label: 'Vinho', swatchHex: '#9B3B54' },
  { id: 'ameixa', label: 'Ameixa', swatchHex: '#7C5285' },
  { id: 'grafite', label: 'Grafite', swatchHex: '#5C6672' },
];

// Mapeamento retrocompatível caso existam IDs antigos salvos no Firestore/localStorage
const LEGADO_HEX_POR_ID: Record<string, string> = {
  azul: '#3B6EA5',
  verde: '#3D7A5A',
  petroleo: '#2F7682',
  teal: '#2F7682',
  ciano: '#2F7682',
  mostarda: '#A67C2E',
  ambar: '#A67C2E',
  terracota: '#B85D43',
  laranja: '#B85D43',
  vinho: '#9B3B54',
  rosa: '#9B3B54',
  ameixa: '#7C5285',
  roxo: '#7C5285',
  indigo: '#4F5D95',
  grafite: '#5C6672',
};

const LABEL_POR_HEX = new Map<string, string>(
  CORES_RESPONSAVEIS.map(c => [c.swatchHex.toUpperCase(), c.label])
);

export function normalizarChaveResponsavel(nome: string): string {
  return nome.trim().toLowerCase();
}

export function ehHexValido(valor?: string | null): boolean {
  if (!valor) return false;
  return /^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})$/.test(valor.trim());
}

function normalizarHex6(hex: string): string {
  const limpo = hex.trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(limpo)) return limpo.toUpperCase();
  if (/^#[0-9A-Fa-f]{3}$/.test(limpo)) {
    const [, r, g, b] = limpo;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return '#7C5285';
}

export function resolverValorCorParaHex(valor?: string | null): string {
  if (!valor) return '#7C5285';
  const limpo = valor.trim();
  if (ehHexValido(limpo)) {
    return normalizarHex6(limpo);
  }
  const chave = limpo.toLowerCase();
  return LEGADO_HEX_POR_ID[chave] || '#7C5285';
}

export function corIdValido(corId?: string | null): boolean {
  if (!corId) return false;
  const limpo = corId.trim();
  return ehHexValido(limpo) || limpo.toLowerCase() in LEGADO_HEX_POR_ID;
}

export function obterCorIdResponsavel(
  nome: string,
  coresMapa?: Record<string, string>
): string {
  const nomeTrim = (nome || '').trim();
  const chaveNorm = normalizarChaveResponsavel(nomeTrim);

  if (coresMapa) {
    const direta = coresMapa[nomeTrim] ?? coresMapa[chaveNorm];
    if (corIdValido(direta)) {
      return direta.trim();
    }

    for (const [chave, valor] of Object.entries(coresMapa)) {
      if (normalizarChaveResponsavel(chave) === chaveNorm && corIdValido(valor)) {
        return valor.trim();
      }
    }
  }

  if (chaveNorm.includes('gustavo')) return 'azul';
  if (chaveNorm.includes('victor')) return 'verde';
  return 'ameixa';
}

function hexParaRgb(hex: string): { r: number; g: number; b: number } {
  const n = normalizarHex6(hex);
  return {
    r: parseInt(n.slice(1, 3), 16),
    g: parseInt(n.slice(3, 5), 16),
    b: parseInt(n.slice(5, 7), 16),
  };
}

function rgbParaHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map(v => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function misturarRgb(
  origem: { r: number; g: number; b: number },
  destino: { r: number; g: number; b: number },
  fator: number
): { r: number; g: number; b: number } {
  return {
    r: origem.r + (destino.r - origem.r) * fator,
    g: origem.g + (destino.g - origem.g) * fator,
    b: origem.b + (destino.b - origem.b) * fator,
  };
}

function luminanciaRelativa({ r, g, b }: { r: number; g: number; b: number }): number {
  const canal = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}

export function obterCssVarsPorHex(hexInput: string): React.CSSProperties {
  const hex = normalizarHex6(hexInput);
  const rgb = hexParaRgb(hex);
  const lum = luminanciaRelativa(rgb);

  // Texto no tema claro: garante contraste escuro confortável sem ficar "estourado"
  const fatorEscurecer = lum > 0.45 ? 0.62 : lum > 0.22 ? 0.45 : 0.25;
  const textoLightRgb = misturarRgb(rgb, { r: 15, g: 23, b: 42 }, fatorEscurecer);

  // Texto no tema escuro: suaviza com slate claro para nunca sumir nem brilhar demais
  const fatorClarear = lum < 0.12 ? 0.68 : lum < 0.35 ? 0.55 : 0.38;
  const textoDarkRgb = misturarRgb(rgb, { r: 241, g: 245, b: 249 }, fatorClarear);

  return {
    '--resp-bg-light': `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.14)`,
    '--resp-border-light': `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.36)`,
    '--resp-text-light': rgbParaHex(textoLightRgb.r, textoLightRgb.g, textoLightRgb.b),
    '--resp-bg-dark': `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.22)`,
    '--resp-border-dark': `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.48)`,
    '--resp-text-dark': rgbParaHex(textoDarkRgb.r, textoDarkRgb.g, textoDarkRgb.b),
  } as React.CSSProperties;
}

export function obterCorTextoContraste(hexInput: string): string {
  const rgb = hexParaRgb(hexInput);
  return luminanciaRelativa(rgb) > 0.48 ? '#0F172A' : '#FFFFFF';
}

export interface EstiloResponsavelResolvido {
  id: string;
  label: string;
  swatchHex: string;
  badgeStyle: React.CSSProperties;
}

export function obterEstiloCorResponsavel(
  nome: string,
  coresMapa?: Record<string, string>
): EstiloResponsavelResolvido {
  const corId = obterCorIdResponsavel(nome, coresMapa);
  const swatchHex = resolverValorCorParaHex(corId);
  const labelPreset =
    CORES_RESPONSAVEIS.find(c => c.id === corId.toLowerCase())?.label ||
    LABEL_POR_HEX.get(swatchHex);

  return {
    id: corId,
    label: labelPreset || `Personalizada (${swatchHex})`,
    swatchHex,
    badgeStyle: obterCssVarsPorHex(swatchHex),
  };
}

export function obterCorConfigPorId(corId?: string | null): EstiloResponsavelResolvido {
  const idLimpo = (corId || 'ameixa').trim();
  const swatchHex = resolverValorCorParaHex(idLimpo);
  const labelPreset =
    CORES_RESPONSAVEIS.find(c => c.id === idLimpo.toLowerCase())?.label ||
    LABEL_POR_HEX.get(swatchHex);

  return {
    id: idLimpo,
    label: labelPreset || `Personalizada (${swatchHex})`,
    swatchHex,
    badgeStyle: obterCssVarsPorHex(swatchHex),
  };
}

export function sugerirProximaCorResponsavel(
  responsaveis: string[],
  coresMapa?: Record<string, string>
): string {
  const hexUsados = new Set(
    responsaveis.map(nome => resolverValorCorParaHex(obterCorIdResponsavel(nome, coresMapa)))
  );
  const livre = CORES_RESPONSAVEIS.find(c => !hexUsados.has(c.swatchHex.toUpperCase()));
  return livre ? livre.id : 'ameixa';
}
