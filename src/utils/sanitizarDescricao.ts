/**
 * Utilitário para higienização, sanitização segura e leitura estruturada
 * da Descrição Técnica Completa (compatível com texto simples legado e HTML enriquecido).
 */

export interface TextoFormatadoRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  isRotuloDestaque?: boolean;
}

export interface BlocoDescricaoFormatada {
  tipo: 'topico' | 'paragrafo' | 'vazio';
  marcador?: string;
  runs: TextoFormatadoRun[];
}

const REGEX_TAGS_FORMATACAO = /<\/?(b|strong|i|em|u|p|br|div|ul|ol|li)\b[^>]*>/i;

const FRASES_PREAMBULO_IA = [
  'abaixo está a proposta de descrição',
  'proposta de descrição para licitação',
  'catálogo técnico comercial, organizada em tópicos',
  'sem adjetivos publicitários',
  'ideal para atendimento a editais e especificações',
  'especificações de órgãos públicos',
];

const PREFIXOS_PREAMBULO_IA = [
  'abaixo está a proposta',
  'abaixo segue',
  'abaixo seguem',
  'segue a proposta',
  'segue abaixo',
  'aqui está a descrição',
  'aqui estão as especificações',
  'apresentamos abaixo a descrição',
  'esta é a proposta de descrição',
  'descrição técnica para licitação',
  'catálogo técnico comercial:',
  'descrição técnica sugerida:',
  'espero ter ajudado',
  'qualquer dúvida',
];

function ehLinhaPreambuloIA(textoLinha: string): boolean {
  const lower = textoLinha.trim().toLowerCase();
  if (!lower) return false;
  return (
    FRASES_PREAMBULO_IA.some(f => lower.includes(f)) ||
    PREFIXOS_PREAMBULO_IA.some(p => lower.startsWith(p))
  );
}

export function ehHtmlFormatado(texto: string): boolean {
  if (!texto) return false;
  return REGEX_TAGS_FORMATACAO.test(texto);
}

function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function mesclarRuns(runs: TextoFormatadoRun[]): TextoFormatadoRun[] {
  const resultado: TextoFormatadoRun[] = [];
  for (const run of runs) {
    if (!run.text) continue;
    const prev = resultado[resultado.length - 1];
    if (
      prev &&
      !!prev.bold === !!run.bold &&
      !!prev.italic === !!run.italic &&
      !!prev.underline === !!run.underline &&
      !!prev.isRotuloDestaque === !!run.isRotuloDestaque
    ) {
      prev.text += run.text;
    } else {
      resultado.push({ ...run });
    }
  }
  return resultado;
}

/**
 * Sanitiza HTML mantendo apenas tags seguras de formatação (negrito, itálico,
 * sublinhado, parágrafos, quebras e listas) sem atributos, scripts ou fontes inline.
 */
export function sanitizarHtmlDescricao(
  html: string,
  opcoes: { preservarEstilosInline?: boolean } = {}
): string {
  if (!html) return '';

  if (typeof DOMParser === 'undefined') {
    return html.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '');
  }

  const parser = new DOMParser();
  const parsed = parser.parseFromString(html, 'text/html');
  const preservarEstilos = !!opcoes.preservarEstilosInline;

  const limparNo = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return escaparHtml(node.textContent || '');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return '';
    }

    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (tag === 'script' || tag === 'style' || tag === 'iframe' || tag === 'object' || tag === 'embed') {
      return '';
    }

    if (tag === 'br') {
      return '<br>';
    }

    const conteudoFilhos = Array.from(el.childNodes).map(limparNo).join('');

    if (tag === 'b' || tag === 'strong') {
      return conteudoFilhos ? `<b>${conteudoFilhos}</b>` : '';
    }
    if (tag === 'i' || tag === 'em') {
      return conteudoFilhos ? `<i>${conteudoFilhos}</i>` : '';
    }
    if (tag === 'u') {
      return conteudoFilhos ? `<u>${conteudoFilhos}</u>` : '';
    }
    if (tag === 'ul') {
      return `<ul>${conteudoFilhos}</ul>`;
    }
    if (tag === 'ol') {
      return `<ol>${conteudoFilhos}</ol>`;
    }
    if (tag === 'li') {
      return `<li>${conteudoFilhos}</li>`;
    }
    if (tag === 'p' || tag === 'div' || /^h[1-6]$/.test(tag)) {
      let inner = conteudoFilhos;
      if (preservarEstilos && /^h[1-6]$/.test(tag) && inner) {
        inner = `<b>${inner}</b>`;
      }
      return inner ? `<p>${inner}</p>` : '<p><br></p>';
    }

    if (preservarEstilos) {
      const styleAttr = (el.getAttribute('style') || '').toLowerCase();
      let wrapped = conteudoFilhos;
      if (!wrapped) return '';
      if (/font-weight\s*:\s*(bold|[6-9]00)/.test(styleAttr)) {
        wrapped = `<b>${wrapped}</b>`;
      }
      if (/font-style\s*:\s*italic/.test(styleAttr)) {
        wrapped = `<i>${wrapped}</i>`;
      }
      if (/text-decoration[^;]*underline/.test(styleAttr)) {
        wrapped = `<u>${wrapped}</u>`;
      }
      return wrapped;
    }

    return conteudoFilhos;
  };

  const resultado = Array.from(parsed.body.childNodes).map(limparNo).join('');
  return resultado.trim();
}

/**
 * Extrai apenas o texto puro (sem tags HTML) de uma descrição técnica.
 */
export function extrairTextoPuroDescricao(texto: string): string {
  if (!texto) return '';
  if (!ehHtmlFormatado(texto)) {
    return texto.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  }

  if (typeof DOMParser === 'undefined') {
    return texto.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }

  const parser = new DOMParser();
  const parsed = parser.parseFromString(texto, 'text/html');

  const extrair = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.textContent || '';
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    const tag = (node as HTMLElement).tagName.toLowerCase();
    if (tag === 'br') return '\n';
    const filhos = Array.from(node.childNodes).map(extrair).join('');
    if (tag === 'p' || tag === 'div' || tag === 'li' || tag === 'ul' || tag === 'ol') {
      return `${filhos}\n`;
    }
    return filhos;
  };

  return Array.from(parsed.body.childNodes)
    .map(extrair)
    .join('')
    .replace(/\u00a0/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Converte texto simples legado em HTML limpo para carregamento no editor rico.
 */
export function converterTextoParaHtmlEditor(texto: string): string {
  if (!texto || !texto.trim()) return '';
  if (ehHtmlFormatado(texto)) {
    return sanitizarHtmlDescricao(texto);
  }

  const normalizado = texto.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const linhas = normalizado.split('\n');
  return linhas
    .map(l => {
      const escaped = escaparHtml(l);
      return escaped.trim() ? `<p>${escaped}</p>` : '<p><br></p>';
    })
    .join('');
}

/**
 * Remove introduções conversacionais de IA preservando formatação HTML se existir.
 */
export function limparTextoDescricaoTecnica(texto: string): string {
  if (!texto) return '';

  if (ehHtmlFormatado(texto)) {
    const htmlLimpo = sanitizarHtmlDescricao(texto);
    if (typeof DOMParser === 'undefined') return htmlLimpo;

    const parser = new DOMParser();
    const parsed = parser.parseFromString(htmlLimpo, 'text/html');
    const filhos = Array.from(parsed.body.childNodes);

    const filtrados: string[] = [];
    let encontrouConteudo = false;

    for (const node of filhos) {
      if (node.nodeType === Node.TEXT_NODE) {
        const txt = (node.textContent || '').trim();
        if (!txt) continue;
        if (ehLinhaPreambuloIA(txt)) continue;
        encontrouConteudo = true;
        filtrados.push(`<p>${escaparHtml(txt)}</p>`);
        continue;
      }

      if (node.nodeType === Node.ELEMENT_NODE) {
        const el = node as HTMLElement;
        const txt = (el.textContent || '').replace(/\u00a0/g, ' ').trim();
        if (txt && ehLinhaPreambuloIA(txt)) {
          continue;
        }
        if (txt) {
          encontrouConteudo = true;
        }
        if (!encontrouConteudo && !txt) {
          continue;
        }
        filtrados.push(el.outerHTML);
      }
    }

    while (filtrados.length > 0) {
      const ultimo = filtrados[filtrados.length - 1];
      const semTags = ultimo.replace(/<[^>]+>/g, '').replace(/&nbsp;/gi, ' ').trim();
      if (!semTags) {
        filtrados.pop();
      } else {
        break;
      }
    }

    return filtrados.join('');
  }

  // Texto simples legado
  const normalizado = texto.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const linhas = normalizado.split('\n');

  const linhasFiltradas: string[] = [];
  let encontrouPrimeiroConteudoReal = false;

  for (let i = 0; i < linhas.length; i++) {
    const linha = linhas[i];
    const trim = linha.trim();

    if (ehLinhaPreambuloIA(trim)) {
      continue;
    }

    if (trim) {
      encontrouPrimeiroConteudoReal = true;
    }

    if (!encontrouPrimeiroConteudoReal && !trim) {
      continue;
    }

    linhasFiltradas.push(linha);
  }

  while (linhasFiltradas.length > 0 && !linhasFiltradas[linhasFiltradas.length - 1].trim()) {
    linhasFiltradas.pop();
  }

  return linhasFiltradas.join('\n');
}

function extrairLinhasDeRunsDeElemento(
  root: Node,
  estiloInicial: { bold?: boolean; italic?: boolean; underline?: boolean } = {}
): TextoFormatadoRun[][] {
  const linhas: TextoFormatadoRun[][] = [[]];

  const caminhar = (
    node: Node,
    estilo: { bold?: boolean; italic?: boolean; underline?: boolean }
  ) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const texto = (node.textContent || '').replace(/\u00a0/g, ' ');
      if (texto) {
        linhas[linhas.length - 1].push({
          text: texto,
          bold: estilo.bold,
          italic: estilo.italic,
          underline: estilo.underline,
        });
      }
      return;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (tag === 'br') {
      linhas.push([]);
      return;
    }

    const proxEstilo = {
      bold: estilo.bold || tag === 'b' || tag === 'strong',
      italic: estilo.italic || tag === 'i' || tag === 'em',
      underline: estilo.underline || tag === 'u',
    };

    for (const child of Array.from(el.childNodes)) {
      caminhar(child, proxEstilo);
    }
  };

  for (const child of Array.from(root.childNodes)) {
    caminhar(child, estiloInicial);
  }

  return linhas.map(mesclarRuns);
}

function removerMarcadorInicialRuns(
  runs: TextoFormatadoRun[],
  tamanhoMarcador: number
): TextoFormatadoRun[] {
  let restanteParaRemover = tamanhoMarcador;
  const resultado: TextoFormatadoRun[] = [];

  for (const run of runs) {
    if (restanteParaRemover <= 0) {
      resultado.push({ ...run });
      continue;
    }
    if (run.text.length <= restanteParaRemover) {
      restanteParaRemover -= run.text.length;
    } else {
      resultado.push({
        ...run,
        text: run.text.slice(restanteParaRemover),
      });
      restanteParaRemover = 0;
    }
  }

  // Remove espaços iniciais no primeiro run resultante
  while (resultado.length > 0) {
    const trimmed = resultado[0].text.replace(/^\s+/, '');
    if (!trimmed) {
      resultado.shift();
    } else {
      resultado[0].text = trimmed;
      break;
    }
  }

  return mesclarRuns(resultado);
}

/**
 * Converte tanto HTML formatado quanto texto simples legado em uma lista estruturada
 * de blocos e segmentos com formatação (negrito, itálico, sublinhado) para Preview, PDF e DOCX.
 */
export function extrairBlocosDescricaoFormatada(textoRaw: string): BlocoDescricaoFormatada[] {
  const textoLimpo = limparTextoDescricaoTecnica(textoRaw);
  if (!textoLimpo || !textoLimpo.trim()) return [];

  if (ehHtmlFormatado(textoLimpo) && typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const parsed = parser.parseFromString(textoLimpo, 'text/html');
    const blocos: BlocoDescricaoFormatada[] = [];

    const processarLinhaRuns = (
      runsRaw: TextoFormatadoRun[],
      forcarMarcador?: string
    ) => {
      const runs = mesclarRuns(runsRaw);
      const textoPlano = runs.map(r => r.text).join('').trim();

      if (!textoPlano) {
        if (!forcarMarcador) {
          blocos.push({ tipo: 'vazio', runs: [] });
        }
        return;
      }

      if (forcarMarcador) {
        blocos.push({
          tipo: 'topico',
          marcador: forcarMarcador,
          runs,
        });
        return;
      }

      const matchBullet = textoPlano.match(/^([•\-\*–—\>]|\d+[\.\)])\s*(.*)$/);
      if (matchBullet) {
        const leadingSpaces = runs[0]?.text.match(/^\s*/)?.[0].length || 0;
        const runsSemMarcador = removerMarcadorInicialRuns(
          runs,
          leadingSpaces + matchBullet[1].length
        );
        blocos.push({
          tipo: 'topico',
          marcador: matchBullet[1],
          runs: runsSemMarcador,
        });
      } else {
        blocos.push({
          tipo: 'paragrafo',
          runs,
        });
      }
    };

    let inlineBuffer: Node[] = [];
    const flushInlineBuffer = () => {
      if (inlineBuffer.length === 0) return;
      const frag = parsed.createElement('div');
      inlineBuffer.forEach(n => frag.appendChild(n.cloneNode(true)));
      const subLinhas = extrairLinhasDeRunsDeElemento(frag);
      subLinhas.forEach(l => processarLinhaRuns(l));
      inlineBuffer = [];
    };

    for (const node of Array.from(parsed.body.childNodes)) {
      if (node.nodeType === Node.TEXT_NODE) {
        if ((node.textContent || '').trim()) {
          inlineBuffer.push(node);
        }
        continue;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) continue;

      const el = node as HTMLElement;
      const tag = el.tagName.toLowerCase();

      if (tag === 'ul' || tag === 'ol') {
        flushInlineBuffer();
        const lis = Array.from(el.children).filter(c => c.tagName.toLowerCase() === 'li');
        lis.forEach((li, idx) => {
          const subLinhas = extrairLinhasDeRunsDeElemento(li);
          const marcador = tag === 'ol' ? `${idx + 1}.` : '•';
          subLinhas.forEach((l, lineIdx) => {
            processarLinhaRuns(l, lineIdx === 0 ? marcador : undefined);
          });
        });
      } else if (tag === 'p' || tag === 'div' || /^h[1-6]$/.test(tag)) {
        flushInlineBuffer();
        const subLinhas = extrairLinhasDeRunsDeElemento(el);
        const ehHeading = /^h[1-6]$/.test(tag);
        subLinhas.forEach(l => {
          const runsAjustados = ehHeading ? l.map(r => ({ ...r, bold: true })) : l;
          processarLinhaRuns(runsAjustados);
        });
      } else {
        inlineBuffer.push(node);
      }
    }
    flushInlineBuffer();

    while (blocos.length > 0 && blocos[0].tipo === 'vazio') {
      blocos.shift();
    }
    while (blocos.length > 0 && blocos[blocos.length - 1].tipo === 'vazio') {
      blocos.pop();
    }

    return blocos;
  }

  // Fallback para texto simples legado (mantém 100% do comportamento visual anterior)
  const textoNormalizado = textoLimpo.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rawLines = textoNormalizado.split('\n');

  let splitLines: string[] = [];
  if (rawLines.length === 1 && (rawLines[0].includes(' • ') || rawLines[0].includes(' ; '))) {
    if (rawLines[0].includes(' • ')) {
      splitLines = rawLines[0].split(/\s+•\s+/).map(s => s.trim()).filter(Boolean);
    } else {
      splitLines = rawLines[0].split(/\s+;\s+/).map(s => s.trim()).filter(Boolean);
    }
  } else {
    splitLines = rawLines;
  }

  const linhasNaoVazias = splitLines.filter(l => l.trim().length > 0).length;
  const blocos: BlocoDescricaoFormatada[] = [];

  for (const line of splitLines) {
    const rawLine = line.trim();
    if (!rawLine) {
      blocos.push({ tipo: 'vazio', runs: [] });
      continue;
    }

    const matchBullet = rawLine.match(/^([•\-\*–—\>]|\d+[\.\)])\s*(.*)$/);
    let ehTopico = false;
    let marcador = '•';
    let textoSemMarcador = rawLine;

    if (matchBullet) {
      ehTopico = true;
      marcador = matchBullet[1];
      textoSemMarcador = matchBullet[2].trim();
    } else if (linhasNaoVazias > 1 || /^[^:]{2,30}:\s+/.test(rawLine)) {
      ehTopico = true;
      marcador = '•';
      textoSemMarcador = rawLine;
    }

    const matchColon = textoSemMarcador.match(/^([^:]{2,30}:)\s*(.*)$/);
    const runs: TextoFormatadoRun[] = matchColon
      ? [
          { text: `${matchColon[1]} `, bold: true, isRotuloDestaque: true },
          ...(matchColon[2] ? [{ text: matchColon[2] }] : []),
        ]
      : [{ text: textoSemMarcador }];

    blocos.push({
      tipo: ehTopico ? 'topico' : 'paragrafo',
      marcador: ehTopico ? marcador : undefined,
      runs: mesclarRuns(runs),
    });
  }

  return blocos;
}
