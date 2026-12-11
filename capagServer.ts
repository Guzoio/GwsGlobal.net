import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import JSZip from 'jszip';

export interface CapagEnteRecord {
  codigoIbge: string;
  nome: string;
  nomeNormalizado: string;
  uf: string;
  esfera: 'M' | 'E';
  capag: string; // 'A+', 'A', 'B+', 'B', 'C', 'D', 'n.d.'
  indicador1?: number | null; // Endividamento (DC / RCL)
  nota1?: string;
  indicador2?: number | null; // Poupança Corrente (DC / RC)
  nota2?: string;
  indicador3?: number | null; // Liquidez Relativa
  nota3?: string;
  indicador3Antigo?: number | null;
  icf?: string; // 'Aicf', 'Bicf', 'Cicf'
  observacao?: string;
  origemNotaFinal?: string;
  possuiDcaAtual?: string;
  publicouRgf?: string;
  publicouRreo?: string;
  capagRebaixada?: string;
}

export interface CapagCacheMetadata {
  fonte: string;
  datasetUrl: string;
  recursoMunicipiosNome: string;
  recursoMunicipiosUrl: string;
  recursoMunicipiosModificadoEm?: string;
  recursoEstadosNome?: string;
  recursoEstadosModificadoEm?: string;
  sincronizadoEm: string;
  totalMunicipios: number;
  totalEstados: number;
}

interface CapagCacheArquivo {
  metadata: CapagCacheMetadata;
  registros: CapagEnteRecord[];
}

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
function resolverDataDir(): string {
  const viaCwd = path.resolve(process.cwd(), 'data');
  if (fs.existsSync(path.join(viaCwd, 'capag_cache.json'))) return viaCwd;
  const viaDir = path.resolve(CURRENT_DIR, 'data');
  if (fs.existsSync(path.join(viaDir, 'capag_cache.json'))) return viaDir;
  return fs.existsSync(viaCwd) ? viaCwd : viaDir;
}
const DATA_DIR = resolverDataDir();
const CAPAG_CACHE_FILE = path.join(DATA_DIR, 'capag_cache.json');

const CKAN_MUNICIPIOS_URL =
  'https://www.tesourotransparente.gov.br/ckan/api/3/action/package_show?id=capag-municipios';
const CKAN_ESTADOS_URL =
  'https://www.tesourotransparente.gov.br/ckan/api/3/action/package_show?id=capag-estados';

let cacheMemoria: CapagCacheArquivo | null = null;
let promessaAtualizacao: Promise<CapagCacheArquivo> | null = null;
let ultimoErroSync: string | null = null;

export function normalizarTextoBusca(texto: string): string {
  return (texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOPWORDS_ORGAO = new Set([
  'prefeitura',
  'municipal',
  'municipio',
  'camara',
  'legislativa',
  'fundo',
  'saude',
  'educacao',
  'assistencia',
  'social',
  'secretaria',
  'estado',
  'governo',
  'autarquia',
  'servico',
  'autonomo',
  'agua',
  'esgoto',
  'saae',
  'dmae',
  'consorcio',
  'intermunicipal',
  'instituto',
  'previdencia',
  'fundacao',
  'hospital',
  'de',
  'da',
  'do',
  'das',
  'dos',
  'e',
  'em',
  'no',
  'na',
  'pm',
]);

const UFS_VALIDAS = new Set([
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA',
  'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN',
  'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
]);

const ESTADOS_NOMES: Record<string, string> = {
  AC: 'Acre',
  AL: 'Alagoas',
  AP: 'Amapá',
  AM: 'Amazonas',
  BA: 'Bahia',
  CE: 'Ceará',
  DF: 'Distrito Federal',
  ES: 'Espírito Santo',
  GO: 'Goiás',
  MA: 'Maranhão',
  MT: 'Mato Grosso',
  MS: 'Mato Grosso do Sul',
  MG: 'Minas Gerais',
  PA: 'Pará',
  PB: 'Paraíba',
  PR: 'Paraná',
  PE: 'Pernambuco',
  PI: 'Piauí',
  RJ: 'Rio de Janeiro',
  RN: 'Rio Grande do Norte',
  RS: 'Rio Grande do Sul',
  RO: 'Rondônia',
  RR: 'Roraima',
  SC: 'Santa Catarina',
  SP: 'São Paulo',
  SE: 'Sergipe',
  TO: 'Tocantins',
};

function parseNumeroCapag(raw: string | undefined): number | null {
  if (!raw) return null;
  const limpo = raw.trim();
  if (!limpo || limpo.toLowerCase() === 'n.d.' || limpo === '-' || limpo === 'NA') {
    return null;
  }
  if (limpo.endsWith('%')) {
    const n = Number(limpo.replace('%', '').replace(/\./g, '').replace(',', '.'));
    return Number.isFinite(n) ? n / 100 : null;
  }
  const n = Number(limpo.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

function decodificarEntidadesXml(texto: string): string {
  return texto
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function extrairColunaRef(ref: string): string {
  const m = ref.match(/^([A-Z]+)/);
  return m ? m[1] : '';
}

function parsearSharedStringsXml(xml: string): string[] {
  const lista: string[] = [];
  const siRegex = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  let match: RegExpExecArray | null;
  while ((match = siRegex.exec(xml)) !== null) {
    const bloco = match[1];
    const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
    let tMatch: RegExpExecArray | null;
    let texto = '';
    while ((tMatch = tRegex.exec(bloco)) !== null) {
      texto += tMatch[1];
    }
    lista.push(decodificarEntidadesXml(texto));
  }
  return lista;
}

function parsearSheet1CapagMunicipios(
  sheetXml: string,
  sharedStrings: string[]
): CapagEnteRecord[] {
  const registros: CapagEnteRecord[] = [];
  const rowRegex = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
  let rowMatch: RegExpExecArray | null;
  let colMap: Record<string, string> | null = null;

  const cellRegex = /<c\b([^>]*)>([\s\S]*?)<\/c>/g;

  while ((rowMatch = rowRegex.exec(sheetXml)) !== null) {
    const rowContent = rowMatch[1];
    const rowValues: Record<string, string> = {};

    cellRegex.lastIndex = 0;
    let cMatch: RegExpExecArray | null;
    while ((cMatch = cellRegex.exec(rowContent)) !== null) {
      const attrs = cMatch[1];
      const inner = cMatch[2];
      const rMatch = attrs.match(/\br="([^"]+)"/);
      if (!rMatch) continue;
      const col = extrairColunaRef(rMatch[1]);
      if (!col) continue;

      const tMatch = attrs.match(/\bt="([^"]+)"/);
      const tipo = tMatch ? tMatch[1] : '';
      const vMatch = inner.match(/<v\b[^>]*>([\s\S]*?)<\/v>/);
      const isMatch = inner.match(/<is\b[^>]*>([\s\S]*?)<\/is>/);

      let valor = '';
      if (tipo === 's' && vMatch) {
        const idx = parseInt(vMatch[1], 10);
        valor = sharedStrings[idx] ?? '';
      } else if (tipo === 'inlineStr' && isMatch) {
        const t = isMatch[1].match(/<t\b[^>]*>([\s\S]*?)<\/t>/);
        valor = t ? decodificarEntidadesXml(t[1]) : '';
      } else if (vMatch) {
        valor = decodificarEntidadesXml(vMatch[1]);
      }

      rowValues[col] = valor.trim();
    }

    const valoresLinha = Object.values(rowValues);
    if (!colMap) {
      const temCabecalho = valoresLinha.some(v =>
        normalizarTextoBusca(v).includes('codigo municipio') || v === 'Nome_Município'
      );
      if (temCabecalho) {
        colMap = {};
        for (const [col, headerRaw] of Object.entries(rowValues)) {
          const norm = normalizarTextoBusca(headerRaw);
          if (norm.includes('codigo municipio') && !colMap['codigoIbge']) colMap['codigoIbge'] = col;
          else if ((norm === 'nome municipio' || norm.includes('nome municipio')) && !colMap['nome']) colMap['nome'] = col;
          else if (norm === 'uf' && !colMap['uf']) colMap['uf'] = col;
          else if (norm === 'capag' && !colMap['capag']) colMap['capag'] = col;
          else if (norm === 'indicador 1' && !colMap['indicador1']) colMap['indicador1'] = col;
          else if (norm === 'nota 1' && !colMap['nota1']) colMap['nota1'] = col;
          else if (norm === 'indicador 2' && !colMap['indicador2']) colMap['indicador2'] = col;
          else if (norm === 'nota 2' && !colMap['nota2']) colMap['nota2'] = col;
          else if (norm === 'indicador 3' && !colMap['indicador3']) colMap['indicador3'] = col;
          else if (norm === 'nota 3' && !colMap['nota3']) colMap['nota3'] = col;
          else if (norm === 'indicador 3 antigo' && !colMap['indicador3Antigo']) colMap['indicador3Antigo'] = col;
          else if (norm === 'icf' && !colMap['icf']) colMap['icf'] = col;
          else if (norm === 'observacao' && !colMap['observacao']) colMap['observacao'] = col;
          else if (norm.includes('origem da nota') && !colMap['origemNotaFinal']) colMap['origemNotaFinal'] = col;
          else if (norm.startsWith('possui dca') && !colMap['possuiDcaAtual']) colMap['possuiDcaAtual'] = col;
          else if (norm === 'publicou rgf' && !colMap['publicouRgf']) colMap['publicouRgf'] = col;
          else if (norm === 'publicou rreo' && !colMap['publicouRreo']) colMap['publicouRreo'] = col;
          else if (norm === 'capag rebaixada' && !colMap['capagRebaixada']) colMap['capagRebaixada'] = col;
        }
      }
      continue;
    }

    const cod = (rowValues[colMap['codigoIbge']] || '').trim();
    const nome = (rowValues[colMap['nome']] || '').trim();
    const uf = (rowValues[colMap['uf']] || '').trim().toUpperCase();

    if (!cod || !nome || !UFS_VALIDAS.has(uf) || !/^\d{6,7}$/.test(cod)) {
      continue;
    }

    registros.push({
      codigoIbge: cod,
      nome,
      nomeNormalizado: normalizarTextoBusca(nome),
      uf,
      esfera: 'M',
      capag: (rowValues[colMap['capag']] || 'n.d.').trim(),
      indicador1: parseNumeroCapag(rowValues[colMap['indicador1']]),
      nota1: rowValues[colMap['nota1']] || undefined,
      indicador2: parseNumeroCapag(rowValues[colMap['indicador2']]),
      nota2: rowValues[colMap['nota2']] || undefined,
      indicador3: parseNumeroCapag(rowValues[colMap['indicador3']]),
      nota3: rowValues[colMap['nota3']] || undefined,
      indicador3Antigo: parseNumeroCapag(rowValues[colMap['indicador3Antigo']]),
      icf: rowValues[colMap['icf']] || undefined,
      observacao: rowValues[colMap['observacao']] || undefined,
      origemNotaFinal: rowValues[colMap['origemNotaFinal']] || undefined,
      possuiDcaAtual: rowValues[colMap['possuiDcaAtual']] || undefined,
      publicouRgf: rowValues[colMap['publicouRgf']] || undefined,
      publicouRreo: rowValues[colMap['publicouRreo']] || undefined,
      capagRebaixada: rowValues[colMap['capagRebaixada']] || undefined,
    });
  }

  return registros;
}

function parsearCsvEstados(csvTexto: string): CapagEnteRecord[] {
  const textoSemBom = csvTexto.replace(/^\uFEFF/, '');
  const linhas = textoSemBom.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (linhas.length < 2) return [];

  const sep = linhas[0].includes(';') ? ';' : ',';
  const headers = linhas[0].split(sep).map(h => normalizarTextoBusca(h));

  const idxUf = headers.findIndex(h => h === 'uf');
  const idxInd1 = headers.findIndex(h => h === 'indicador 1');
  const idxNota1 = headers.findIndex(h => h === 'nota 1');
  const idxInd2 = headers.findIndex(h => h === 'indicador 2');
  const idxNota2 = headers.findIndex(h => h === 'nota 2');
  const idxInd3 = headers.findIndex(h => h === 'indicador 3');
  const idxNota3 = headers.findIndex(h => h === 'nota 3');
  const idxCapag = headers.findIndex(h => h.includes('capag'));
  const idxIcf = headers.findIndex(h => h.includes('qualidade') || h === 'icf');
  const idxObs = headers.findIndex(h => h.includes('observacao'));

  if (idxUf < 0 || idxCapag < 0) return [];

  const estados: CapagEnteRecord[] = [];
  for (let i = 1; i < linhas.length; i++) {
    const cols = linhas[i].split(sep).map(c => c.trim());
    const uf = (cols[idxUf] || '').toUpperCase();
    if (!UFS_VALIDAS.has(uf)) continue;
    const nomeEstado = `Governo do Estado de ${ESTADOS_NOMES[uf] || uf}`;
    estados.push({
      codigoIbge: `UF-${uf}`,
      nome: nomeEstado,
      nomeNormalizado: normalizarTextoBusca(`${ESTADOS_NOMES[uf] || uf} estado ${uf}`),
      uf,
      esfera: 'E',
      capag: cols[idxCapag] || 'n.d.',
      indicador1: idxInd1 >= 0 ? parseNumeroCapag(cols[idxInd1]) : null,
      nota1: idxNota1 >= 0 ? cols[idxNota1] || undefined : undefined,
      indicador2: idxInd2 >= 0 ? parseNumeroCapag(cols[idxInd2]) : null,
      nota2: idxNota2 >= 0 ? cols[idxNota2] || undefined : undefined,
      indicador3: idxInd3 >= 0 ? parseNumeroCapag(cols[idxInd3]) : null,
      nota3: idxNota3 >= 0 ? cols[idxNota3] || undefined : undefined,
      icf: idxIcf >= 0 ? cols[idxIcf] || undefined : undefined,
      observacao: idxObs >= 0 ? cols[idxObs] || undefined : undefined,
      origemNotaFinal: 'CAPAG Estados (STN)',
    });
  }
  return estados;
}

function carregarCacheDoDisco(): CapagCacheArquivo | null {
  if (cacheMemoria) return cacheMemoria;
  if (!fs.existsSync(CAPAG_CACHE_FILE)) return null;
  try {
    const raw = fs.readFileSync(CAPAG_CACHE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as CapagCacheArquivo;
    if (parsed && Array.isArray(parsed.registros) && parsed.registros.length > 0) {
      cacheMemoria = parsed;
      return parsed;
    }
  } catch (err) {
    console.warn('[GWS CAPAG] Falha ao ler cache em disco:', err);
  }
  return null;
}

function salvarCacheNoDisco(dados: CapagCacheArquivo) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(CAPAG_CACHE_FILE, JSON.stringify(dados), 'utf8');
    cacheMemoria = dados;
  } catch (err) {
    console.error('[GWS CAPAG] Erro ao gravar cache em disco:', err);
  }
}

async function fetchComTimeout(url: string, timeoutMs = 45000): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'GWS-Licitacoes-CAPAG/1.0 (+https://www.tesourotransparente.gov.br)',
      },
    });
  } finally {
    clearTimeout(id);
  }
}

export async function sincronizarBaseCapag(): Promise<CapagCacheArquivo> {
  if (promessaAtualizacao) {
    return promessaAtualizacao;
  }

  promessaAtualizacao = (async () => {
    try {
      ultimoErroSync = null;
      console.log('[GWS CAPAG] Consultando API CKAN do Tesouro Transparente...');

      const [respMunCkan, respEstCkan] = await Promise.all([
        fetchComTimeout(CKAN_MUNICIPIOS_URL, 15000),
        fetchComTimeout(CKAN_ESTADOS_URL, 15000).catch(() => null),
      ]);

      if (!respMunCkan.ok) {
        throw new Error(`CKAN Tesouro Transparente retornou HTTP ${respMunCkan.status}`);
      }

      const jsonMun = await respMunCkan.json() as any;
      const recursosMun: any[] = jsonMun?.result?.resources || [];
      const recursosXlsx = recursosMun.filter(
        r => String(r?.format || '').toUpperCase() === 'XLSX' && r?.url
      );

      if (recursosXlsx.length === 0) {
        throw new Error('Nenhum arquivo XLSX encontrado no dataset CAPAG Municípios.');
      }

      const extrairDataReferenciaRecurso = (r: any): number => {
        const nome = String(r?.name || '');
        const matchDmy = nome.match(/(\d{2})\/(\d{2})\/(\d{4})/);
        if (matchDmy) {
          return new Date(`${matchDmy[3]}-${matchDmy[2]}-${matchDmy[1]}`).getTime();
        }
        const matchAno = nome.match(/\b(20\d{2})\b/);
        if (matchAno) {
          return new Date(`${matchAno[1]}-01-01`).getTime();
        }
        return new Date(r?.created || r?.last_modified || 0).getTime();
      };

      // Seleciona o recurso mais recente pela data de referência do período (ex: 01/09/2026) e posição
      const recursoMaisRecente = [...recursosXlsx].sort((a, b) => {
        const refB = extrairDataReferenciaRecurso(b);
        const refA = extrairDataReferenciaRecurso(a);
        if (refB !== refA) return refB - refA;
        if ((b.position || 0) !== (a.position || 0)) return (b.position || 0) - (a.position || 0);
        return new Date(b.last_modified || b.created || 0).getTime() - new Date(a.last_modified || a.created || 0).getTime();
      })[0];

      console.log(`[GWS CAPAG] Baixando base oficial: ${recursoMaisRecente.name} (${recursoMaisRecente.url})`);
      const respXlsx = await fetchComTimeout(recursoMaisRecente.url, 90000);
      if (!respXlsx.ok) {
        throw new Error(`Falha ao baixar planilha CAPAG (${respXlsx.status})`);
      }

      const buffer = Buffer.from(await respXlsx.arrayBuffer());
      const zip = await JSZip.loadAsync(buffer);

      const sharedStringsFile = zip.file('xl/sharedStrings.xml');
      const sheet1File = zip.file('xl/worksheets/sheet1.xml');

      if (!sharedStringsFile || !sheet1File) {
        throw new Error('Estrutura inesperada na planilha XLSX oficial da CAPAG.');
      }

      const [sharedXml, sheet1Xml] = await Promise.all([
        sharedStringsFile.async('string'),
        sheet1File.async('string'),
      ]);

      const sharedStrings = parsearSharedStringsXml(sharedXml);
      const municipios = parsearSheet1CapagMunicipios(sheet1Xml, sharedStrings);

      if (municipios.length < 100) {
        throw new Error('Falha ao extrair registros de municípios da planilha oficial.');
      }

      // Buscar também CAPAG Estados (CSV leve ~3KB)
      let estados: CapagEnteRecord[] = [];
      let recursoEstadosNome: string | undefined;
      let recursoEstadosModificadoEm: string | undefined;

      if (respEstCkan && respEstCkan.ok) {
        try {
          const jsonEst = await respEstCkan.json() as any;
          const recEstCsv = (jsonEst?.result?.resources || [])
            .filter((r: any) => String(r?.format || '').toUpperCase() === 'CSV' && r?.url)
            .sort((a: any, b: any) => {
              const da = new Date(a.last_modified || a.created || 0).getTime();
              const db = new Date(b.last_modified || b.created || 0).getTime();
              return db - da;
            })[0];

          if (recEstCsv) {
            const respCsv = await fetchComTimeout(recEstCsv.url, 15000);
            if (respCsv.ok) {
              const csvTxt = await respCsv.text();
              estados = parsearCsvEstados(csvTxt);
              recursoEstadosNome = recEstCsv.name;
              recursoEstadosModificadoEm = recEstCsv.last_modified || recEstCsv.created;
            }
          }
        } catch (err) {
          console.warn('[GWS CAPAG] Aviso ao carregar CAPAG Estados:', err);
        }
      }

      const dadosFinais: CapagCacheArquivo = {
        metadata: {
          fonte: 'Secretaria do Tesouro Nacional (Tesouro Transparente)',
          datasetUrl:
            'https://www.tesourotransparente.gov.br/temas/estados-e-municipios/capacidade-de-pagamento-capag',
          recursoMunicipiosNome: recursoMaisRecente.name || 'CAPAG Municípios',
          recursoMunicipiosUrl: recursoMaisRecente.url,
          recursoMunicipiosModificadoEm:
            recursoMaisRecente.last_modified || recursoMaisRecente.created,
          recursoEstadosNome,
          recursoEstadosModificadoEm,
          sincronizadoEm: new Date().toISOString(),
          totalMunicipios: municipios.length,
          totalEstados: estados.length,
        },
        registros: [...municipios, ...estados],
      };

      salvarCacheNoDisco(dadosFinais);
      console.log(
        `[GWS CAPAG] Base sincronizada com sucesso: ${municipios.length} municípios e ${estados.length} estados.`
      );
      return dadosFinais;
    } catch (err: any) {
      ultimoErroSync = err?.message || 'Erro ao sincronizar base CAPAG';
      console.error('[GWS CAPAG] Erro na sincronização:', err);
      throw err;
    } finally {
      promessaAtualizacao = null;
    }
  })();

  return promessaAtualizacao;
}

export async function garantirBaseCapag(): Promise<CapagCacheArquivo> {
  const existente = carregarCacheDoDisco();
  if (existente) return existente;
  return sincronizarBaseCapag();
}

export function inicializarCapagEmSegundoPlano() {
  try {
    const existente = carregarCacheDoDisco();
    if (existente) {
      console.log(`[GWS CAPAG] Cache em disco carregado (${existente.registros.length} entes).`);
    } else {
      console.log('[GWS CAPAG] Cache local ausente; sincronização será feita sob demanda ao abrir o módulo CAPAG.');
    }
  } catch (err: any) {
    console.warn('[GWS CAPAG] Aviso ao inicializar cache CAPAG:', err?.message || err);
  }
}

export function obterStatusCapag() {
  const existente = carregarCacheDoDisco();
  return {
    disponivel: Boolean(existente && existente.registros.length > 0),
    carregando: Boolean(promessaAtualizacao),
    erro: ultimoErroSync,
    metadata: existente?.metadata || null,
  };
}

function extrairUfDoTexto(texto: string): string | undefined {
  const m = texto.match(/(?:^|[\s\-\/,()])([A-Z]{2})\s*$/);
  if (m && UFS_VALIDAS.has(m[1])) return m[1];
  const mParen = texto.match(/\(([A-Z]{2})\)/);
  if (mParen && UFS_VALIDAS.has(mParen[1])) return mParen[1];
  return undefined;
}

function limparTermoOrgaoParaMunicipio(orgao: string): {
  termoLimpo: string;
  ufDetectada?: string;
} {
  const ufDetectada = extrairUfDoTexto(orgao.toUpperCase());
  const semUfFinal = orgao
    .replace(/(?:[\s\-\/,()]+)([A-Za-z]{2})\s*$/, ' ')
    .replace(/\(([A-Za-z]{2})\)/g, ' ');

  const tokens = normalizarTextoBusca(semUfFinal)
    .split(' ')
    .filter(t => t && !STOPWORDS_ORGAO.has(t));

  return {
    termoLimpo: tokens.join(' ').trim(),
    ufDetectada,
  };
}

export function encontrarMelhorCorrespondencia(
  orgao: string,
  ufHint?: string,
  registros?: CapagEnteRecord[]
): {
  match: CapagEnteRecord | null;
  alternativas: CapagEnteRecord[];
  confianca: 'exata' | 'provavel' | 'ambigua' | 'nenhuma';
} {
  const base = registros || carregarCacheDoDisco()?.registros || [];
  if (!orgao || base.length === 0) {
    return { match: null, alternativas: [], confianca: 'nenhuma' };
  }

  const orgaoTrim = orgao.trim();
  // Busca direta por código IBGE
  if (/^\d{6,7}$/.test(orgaoTrim)) {
    const exatoIbge = base.find(r => r.codigoIbge === orgaoTrim);
    if (exatoIbge) {
      return { match: exatoIbge, alternativas: [], confianca: 'exata' };
    }
  }

  const { termoLimpo, ufDetectada } = limparTermoOrgaoParaMunicipio(orgaoTrim);
  const ufFinal = (ufHint && UFS_VALIDAS.has(ufHint.toUpperCase()) ? ufHint.toUpperCase() : undefined) || ufDetectada;

  if (!termoLimpo) {
    // Se citou "Governo do Estado" + UF
    if (ufFinal && /estado|governo\s+do\s+estado|secretaria\s+de\s+estado/i.test(orgaoTrim)) {
      const est = base.find(r => r.esfera === 'E' && r.uf === ufFinal);
      if (est) return { match: est, alternativas: [], confianca: 'exata' };
    }
    return { match: null, alternativas: [], confianca: 'nenhuma' };
  }

  // Filtra municípios por igualdade exata após remoção de stopwords
  const municipiosExatos = base.filter(
    r => r.esfera === 'M' && r.nomeNormalizado === termoLimpo
  );

  if (municipiosExatos.length === 1) {
    if (!ufFinal || municipiosExatos[0].uf === ufFinal) {
      return { match: municipiosExatos[0], alternativas: [], confianca: 'exata' };
    }
  }

  if (municipiosExatos.length > 1) {
    if (ufFinal) {
      const comUf = municipiosExatos.find(r => r.uf === ufFinal);
      if (comUf) {
        return { match: comUf, alternativas: municipiosExatos.filter(x => x !== comUf), confianca: 'exata' };
      }
    }
    return {
      match: municipiosExatos[0],
      alternativas: municipiosExatos.slice(1, 5),
      confianca: 'ambigua',
    };
  }

  // Verifica se o nome completo normalizado do município aparece como frase inteira dentro do órgão
  const normOrgaoCompleto = ` ${normalizarTextoBusca(orgaoTrim)} `;
  const contidos = base.filter(r => {
    if (r.esfera !== 'M') return false;
    if (ufFinal && r.uf !== ufFinal) return false;
    return r.nomeNormalizado.length >= 4 && normOrgaoCompleto.includes(` ${r.nomeNormalizado} `);
  });

  if (contidos.length > 0) {
    // Escolhe o nome de município mais longo (mais específico, ex: "Sao Joao del Rei" > "Sao Joao")
    contidos.sort((a, b) => b.nomeNormalizado.length - a.nomeNormalizado.length);
    const melhor = contidos[0];
    return {
      match: melhor,
      alternativas: contidos.slice(1, 4),
      confianca: ufFinal || contidos.length === 1 ? 'exata' : 'provavel',
    };
  }

  // Verifica órgãos estaduais caso não tenha batido com município
  if (ufFinal && /estado|governo|secretaria\s+de\s+estado|policia|detran|der/i.test(orgaoTrim)) {
    const est = base.find(r => r.esfera === 'E' && r.uf === ufFinal);
    if (est) return { match: est, alternativas: [], confianca: 'provavel' };
  }

  // Busca por prefixo ou inclusão de todos os tokens principais
  const tokens = termoLimpo.split(' ').filter(t => t.length >= 3);
  if (tokens.length > 0) {
    const candidatos = base.filter(r => {
      if (ufFinal && r.uf !== ufFinal) return false;
      return tokens.every(tk => r.nomeNormalizado.includes(tk));
    });
    if (candidatos.length > 0) {
      candidatos.sort((a, b) => a.nomeNormalizado.length - b.nomeNormalizado.length);
      return {
        match: candidatos[0],
        alternativas: candidatos.slice(1, 4),
        confianca: candidatos.length === 1 ? 'provavel' : 'ambigua',
      };
    }
  }

  return { match: null, alternativas: [], confianca: 'nenhuma' };
}

export function buscarRegistrosCapag(
  query: string,
  uf?: string,
  limite = 40
): CapagEnteRecord[] {
  const base = carregarCacheDoDisco()?.registros || [];
  if (base.length === 0) return [];

  const qNorm = normalizarTextoBusca(query);
  const ufFiltro = uf && UFS_VALIDAS.has(uf.toUpperCase()) ? uf.toUpperCase() : undefined;

  let filtrados = base;
  if (ufFiltro) {
    filtrados = filtrados.filter(r => r.uf === ufFiltro);
  }

  if (!qNorm) {
    return filtrados.slice(0, limite);
  }

  if (/^\d+$/.test(qNorm)) {
    return filtrados
      .filter(r => r.codigoIbge.includes(qNorm))
      .slice(0, limite);
  }

  const { termoLimpo } = limparTermoOrgaoParaMunicipio(query);
  const buscaEfetiva = termoLimpo || qNorm;
  const tokens = buscaEfetiva.split(' ').filter(Boolean);

  const pontuados: Array<{ rec: CapagEnteRecord; score: number }> = [];
  for (const r of filtrados) {
    let score = 0;
    if (r.nomeNormalizado === buscaEfetiva) score = 100;
    else if (r.nomeNormalizado.startsWith(buscaEfetiva)) score = 80;
    else if (r.nomeNormalizado.includes(buscaEfetiva)) score = 60;
    else if (tokens.length > 0 && tokens.every(t => r.nomeNormalizado.includes(t))) score = 40;

    if (score > 0) {
      if (r.esfera === 'M') score += 5;
      pontuados.push({ rec: r, score });
    }
  }

  pontuados.sort((a, b) => b.score - a.score || a.rec.nome.localeCompare(b.rec.nome));
  return pontuados.slice(0, limite).map(p => p.rec);
}
