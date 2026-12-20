import { TrelloCorId } from '../types';

export interface TrelloCorStyle {
  id: TrelloCorId;
  label: string;
  swatch: string;
  cardClass: string;
  columnBarClass: string;
  badgeClass: string;
}

/**
 * Paleta executiva estilo Trello com bom contraste tanto no tema claro
 * (Pedra Executiva) quanto no tema escuro (Grafite Executivo).
 */
export const TRELLO_CORES: TrelloCorStyle[] = [
  {
    id: 'padrao',
    label: 'Padrão',
    swatch: '#94A3B8',
    cardClass:
      'bg-white dark:bg-[#1E242E] border-slate-200 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-500',
    columnBarClass: 'bg-slate-300 dark:bg-slate-600',
    badgeClass:
      'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100',
  },
  {
    id: 'azul',
    label: 'Azul',
    swatch: '#3B6EA5',
    cardClass:
      'bg-[#EAF1F8] dark:bg-[#1E2F42] border-[#B8CEE6] dark:border-[#3B6EA5]/70 hover:border-[#3B6EA5]',
    columnBarClass: 'bg-[#3B6EA5]',
    badgeClass:
      'bg-[#3B6EA5] text-white dark:bg-[#4F85C0] dark:text-white',
  },
  {
    id: 'verde',
    label: 'Verde',
    swatch: '#2F7D57',
    cardClass:
      'bg-[#E7F4ED] dark:bg-[#1B3328] border-[#B1DAC5] dark:border-[#3D8E66]/70 hover:border-[#2F7D57]',
    columnBarClass: 'bg-[#2F7D57]',
    badgeClass:
      'bg-[#2F7D57] text-white dark:bg-[#3A9468] dark:text-white',
  },
  {
    id: 'amarelo',
    label: 'Amarelo',
    swatch: '#C28A1E',
    cardClass:
      'bg-[#FBF3DC] dark:bg-[#362C19] border-[#EAD08B] dark:border-[#C28A1E]/70 hover:border-[#C28A1E]',
    columnBarClass: 'bg-[#C28A1E]',
    badgeClass:
      'bg-[#C28A1E] text-white dark:bg-[#D9A232] dark:text-slate-950',
  },
  {
    id: 'laranja',
    label: 'Laranja',
    swatch: '#C7612C',
    cardClass:
      'bg-[#FCECE3] dark:bg-[#38231B] border-[#F0BEA3] dark:border-[#C7612C]/70 hover:border-[#C7612C]',
    columnBarClass: 'bg-[#C7612C]',
    badgeClass:
      'bg-[#C7612C] text-white dark:bg-[#DE7A44] dark:text-white',
  },
  {
    id: 'vermelho',
    label: 'Vermelho',
    swatch: '#B93C46',
    cardClass:
      'bg-[#FBEAEC] dark:bg-[#3A1E24] border-[#E8B2B8] dark:border-[#B93C46]/70 hover:border-[#B93C46]',
    columnBarClass: 'bg-[#B93C46]',
    badgeClass:
      'bg-[#B93C46] text-white dark:bg-[#D45560] dark:text-white',
  },
  {
    id: 'roxo',
    label: 'Roxo',
    swatch: '#6F5091',
    cardClass:
      'bg-[#F2ECF8] dark:bg-[#2B2138] border-[#CDBEE0] dark:border-[#7E5FA3]/70 hover:border-[#6F5091]',
    columnBarClass: 'bg-[#6F5091]',
    badgeClass:
      'bg-[#6F5091] text-white dark:bg-[#8A6AB0] dark:text-white',
  },
  {
    id: 'rosa',
    label: 'Rosa',
    swatch: '#A8426D',
    cardClass:
      'bg-[#FAECF2] dark:bg-[#361E2B] border-[#E4B4C9] dark:border-[#A8426D]/70 hover:border-[#A8426D]',
    columnBarClass: 'bg-[#A8426D]',
    badgeClass:
      'bg-[#A8426D] text-white dark:bg-[#C65C89] dark:text-white',
  },
  {
    id: 'petroleo',
    label: 'Petróleo',
    swatch: '#276E7A',
    cardClass:
      'bg-[#E6F2F4] dark:bg-[#192F34] border-[#A9CFD6] dark:border-[#348492]/70 hover:border-[#276E7A]',
    columnBarClass: 'bg-[#276E7A]',
    badgeClass:
      'bg-[#276E7A] text-white dark:bg-[#388E9C] dark:text-white',
  },
  {
    id: 'grafite',
    label: 'Grafite',
    swatch: '#525C6A',
    cardClass:
      'bg-[#ECEFF3] dark:bg-[#252A33] border-[#C6CED8] dark:border-[#667080]/70 hover:border-[#525C6A]',
    columnBarClass: 'bg-[#525C6A]',
    badgeClass:
      'bg-[#525C6A] text-white dark:bg-[#6E7A8C] dark:text-white',
  },
];

export const TRELLO_ETIQUETA_CORES = TRELLO_CORES.filter(
  (c): c is TrelloCorStyle & { id: Exclude<TrelloCorId, 'padrao'> } => c.id !== 'padrao'
);

const COR_MAP = new Map<TrelloCorId, TrelloCorStyle>(TRELLO_CORES.map((c) => [c.id, c]));

export function obterTrelloCor(cor?: TrelloCorId | string): TrelloCorStyle {
  if (cor && COR_MAP.has(cor as TrelloCorId)) {
    return COR_MAP.get(cor as TrelloCorId)!;
  }
  return TRELLO_CORES[0];
}

export function gerarIdTrello(prefixo: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefixo}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function formatarTamanhoArquivo(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb < 10 ? 1 : 0)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export const LIMITE_BYTES_ANEXO_NUVEM = 520 * 1024; // ~520 KB binário ≈ ~700 KB base64 (< 1 MB Firestore)
export const LIMITE_DATAURL_ANEXO = 750000;

function lerComoDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Falha ao ler arquivo'));
    reader.readAsDataURL(blob);
  });
}

function comprimirImagemParaNuvem(file: File): Promise<{ dataUrl: string; tamanho: number; tipo: string }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 1280;
      let w = img.naturalWidth || img.width;
      let h = img.naturalHeight || img.height;
      if (w > maxDim || h > maxDim) {
        const scale = maxDim / Math.max(w, h);
        w = Math.max(1, Math.round(w * scale));
        h = Math.max(1, Math.round(h * scale));
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas indisponível'));
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      let quality = 0.78;
      let dataUrl = canvas.toDataURL('image/jpeg', quality);
      while (dataUrl.length > LIMITE_DATAURL_ANEXO && quality > 0.35) {
        quality -= 0.1;
        dataUrl = canvas.toDataURL('image/jpeg', quality);
      }

      if (dataUrl.length > LIMITE_DATAURL_ANEXO) {
        // Reduz dimensão mais um pouco se ainda ficar grande
        const scale = 0.65;
        canvas.width = Math.max(1, Math.round(w * scale));
        canvas.height = Math.max(1, Math.round(h * scale));
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        dataUrl = canvas.toDataURL('image/jpeg', 0.65);
      }

      const approxBytes = Math.round((dataUrl.length * 3) / 4);
      resolve({
        dataUrl,
        tamanho: Math.min(approxBytes, 599000),
        tipo: 'image/jpeg',
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Não foi possível ler a imagem selecionada.'));
    };
    img.src = url;
  });
}

export async function prepararArquivoParaAnexo(
  file: File
): Promise<{ dataUrl: string; tamanho: number; tipo: string; nome: string }> {
  const nome = (file.name || 'documento').trim().slice(0, 280);
  const ehImagem = file.type.startsWith('image/') && !file.type.includes('svg');

  if (ehImagem && file.size > 380 * 1024) {
    const comprimida = await comprimirImagemParaNuvem(file);
    if (comprimida.dataUrl.length > LIMITE_DATAURL_ANEXO) {
      throw new Error('A imagem é muito grande mesmo comprimida. Envie um arquivo menor.');
    }
    return {
      ...comprimida,
      nome,
    };
  }

  if (file.size > LIMITE_BYTES_ANEXO_NUVEM) {
    throw new Error(
      `O arquivo "${nome}" tem ${formatarTamanhoArquivo(file.size)}. Para salvar na nuvem com segurança, envie documentos de até 520 KB.`
    );
  }

  const dataUrl = await lerComoDataUrl(file);
  if (dataUrl.length > LIMITE_DATAURL_ANEXO) {
    throw new Error(
      `O arquivo "${nome}" ultrapassa o limite de sincronização na nuvem (520 KB).`
    );
  }

  return {
    dataUrl,
    tamanho: Math.min(file.size, 599000),
    tipo: (file.type || 'application/octet-stream').slice(0, 180),
    nome,
  };
}

export function inferirMimePorNome(nome?: string): string {
  const lower = (nome || '').toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.txt') || lower.endsWith('.log') || lower.endsWith('.md')) return 'text/plain';
  if (lower.endsWith('.csv')) return 'text/csv';
  if (lower.endsWith('.docx')) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  if (lower.endsWith('.doc')) return 'application/msword';
  if (lower.endsWith('.xlsx')) {
    return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  }
  if (lower.endsWith('.xls')) return 'application/vnd.ms-excel';
  return 'application/octet-stream';
}

export function dataUrlParaBytes(
  dataUrl: string,
  fallbackMime?: string,
  nomeArquivo?: string
): { bytes: Uint8Array; mime: string } | null {
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const meta = dataUrl.slice(0, commaIdx);
    const payload = dataUrl.slice(commaIdx + 1);

    const mimeMatch = meta.match(/^data:([^;,]+)/i);
    let mime = mimeMatch ? mimeMatch[1].trim() : '';
    if (!mime || mime === 'application/octet-stream') {
      const fb = (fallbackMime || '').trim();
      mime = fb && fb !== 'application/octet-stream' ? fb : inferirMimePorNome(nomeArquivo);
    }

    const ehBase64 = /;base64$/i.test(meta);
    if (ehBase64) {
      const limpo = payload.replace(/\s+/g, '');
      const bin = atob(limpo);
      const len = bin.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
      return { bytes, mime };
    }

    const decoded = decodeURIComponent(payload);
    const bytes = new TextEncoder().encode(decoded);
    return { bytes, mime };
  } catch {
    return null;
  }
}

export function dataUrlParaBlobUrl(
  dataUrl: string,
  fallbackMime?: string,
  nomeArquivo?: string
): string | null {
  const res = dataUrlParaBytes(dataUrl, fallbackMime, nomeArquivo);
  if (!res) return null;
  try {
    const copy = new Uint8Array(res.bytes.byteLength);
    copy.set(res.bytes);
    const blob = new Blob([copy], { type: res.mime });
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export async function extrairTextoDocx(bytes: Uint8Array): Promise<string | null> {
  try {
    const { default: JSZip } = await import('jszip');
    const zip = await JSZip.loadAsync(bytes);
    const xmlFile = zip.file('word/document.xml');
    if (!xmlFile) return null;
    const xmlStr = await xmlFile.async('string');
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlStr, 'application/xml');
    if (xmlDoc.querySelector('parsererror')) return null;

    const paragrafos = Array.from(xmlDoc.getElementsByTagName('w:p'));
    const linhas: string[] = [];
    for (const p of paragrafos) {
      const nos = Array.from(p.getElementsByTagName('*'));
      let texto = '';
      for (const n of nos) {
        if (n.tagName === 'w:t') {
          texto += n.textContent || '';
        } else if (n.tagName === 'w:tab') {
          texto += '\t';
        } else if (n.tagName === 'w:br') {
          texto += '\n';
        }
      }
      linhas.push(texto);
    }
    const resultado = linhas.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    return resultado || null;
  } catch {
    return null;
  }
}

