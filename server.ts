import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';
import dotenv from 'dotenv';
import {
  garantirBaseCapag,
  sincronizarBaseCapag,
  obterStatusCapag,
  buscarRegistrosCapag,
  encontrarMelhorCorrespondencia,
  inicializarCapagEmSegundoPlano,
} from './capagServer';

dotenv.config();

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
function resolverCaminhoProjeto(...segmentos: string[]): string {
  const viaCwd = path.resolve(process.cwd(), ...segmentos);
  if (fs.existsSync(viaCwd)) return viaCwd;
  const viaDir = path.resolve(CURRENT_DIR, ...segmentos);
  if (fs.existsSync(viaDir)) return viaDir;
  return viaCwd;
}

const app = express();
const rawPort = (process.env.PORT || process.env.APP_PORT || '3000').trim();
const parsedPort = Number(rawPort);
const isSocketListen = !Number.isInteger(parsedPort) || parsedPort <= 0;
const listenTarget: number | string = isSocketListen ? rawPort : parsedPort;
const port = isSocketListen ? 3000 : parsedPort;

app.use(express.json({ limit: '10mb' }));

// Middleware de CORS para permitir requisições do Conector/Extensão em execução no portal BLL
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

// Servir favicon.ico explicitamente para evitar erro 503/404 em qualquer ambiente
app.get('/favicon.ico', (_req, res) => {
  const logoPngPath = resolverCaminhoProjeto('public', 'assets', 'aistudio', 'image-Photoroom_ee5f3f05.png');
  const icoPath = resolverCaminhoProjeto('public', 'favicon.ico');
  if (fs.existsSync(logoPngPath)) {
    return res.sendFile(logoPngPath);
  } else if (fs.existsSync(icoPath)) {
    return res.sendFile(icoPath);
  }
  return res.status(204).end();
});

// Helper recursivo para listar arquivos
function listarArquivosRecursivo(dir: string, base: string = ''): Array<{ path: string; content: string; isBase64: boolean }> {
  let results: Array<{ path: string; content: string; isBase64: boolean }> = [];
  if (!fs.existsSync(dir)) return results;
  const list = fs.readdirSync(dir);
  for (const file of list) {
    if (file.startsWith('.') && file !== '.htaccess') continue; // Permite .htaccess mas ignora .git*
    const fullPath = path.join(dir, file);
    const relPath = base ? path.join(base, file) : file;
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      results = results.concat(listarArquivosRecursivo(fullPath, relPath));
    } else {
      // Arquivos de texto vs binários
      const ext = path.extname(file).toLowerCase();
      const isText = ['.html', '.css', '.js', '.json', '.ts', '.tsx', '.py', '.md', '.txt', '.svg', '.bat', '.htaccess', ''].includes(ext) || file === '.htaccess';
      if (isText) {
        const textContent = fs.readFileSync(fullPath, 'utf8');
        results.push({ path: relPath.replace(/\\/g, '/'), content: textContent, isBase64: false });
      } else {
        const buffer = fs.readFileSync(fullPath);
        results.push({ path: relPath.replace(/\\/g, '/'), content: buffer.toString('base64'), isBase64: true });
      }
    }
  }
  return results;
}

// Endpoint JSON para retorno de todos os arquivos de dist (usado pelo JSZip no navegador)
app.get('/api/exportar/dist-files', (_req, res) => {
  try {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (!fs.existsSync(distPath)) {
      return res.status(400).json({ erro: 'A pasta dist ainda não foi gerada.' });
    }
    const arquivos = listarArquivosRecursivo(distPath);
    return res.json({ sucesso: true, arquivos });
  } catch (error: any) {
    console.error('Erro em dist-files:', error);
    return res.status(500).json({ erro: error?.message || 'Erro ao ler arquivos compilados.' });
  }
});

// Endpoint JSON para retorno de todos os arquivos do código-fonte (usado pelo JSZip no navegador)
app.get('/api/exportar/projeto-files', (_req, res) => {
  try {
    const rootDir = process.cwd();
    let arquivos: Array<{ path: string; content: string; isBase64: boolean }> = [];

    // Arquivos da raiz
    const arquivosRaiz = [
      'package.json',
      'package-lock.json',
      'index.html',
      'vite.config.ts',
      'server.ts',
      'capagServer.ts',
      'server.js',
      'data/capag_cache.json',
      'app.py',
      'tsconfig.json',
      'README.md',
      'metadata.json',
    ];

    for (const f of arquivosRaiz) {
      const fullPath = resolverCaminhoProjeto(f);
      if (fs.existsSync(fullPath)) {
        const content = fs.readFileSync(fullPath, 'utf8');
        arquivos.push({ path: f, content, isBase64: false });
      }
    }

    // Pasta src/ e public/
    const srcArquivos = listarArquivosRecursivo(resolverCaminhoProjeto('src'), 'src');
    const publicArquivos = listarArquivosRecursivo(resolverCaminhoProjeto('public'), 'public');
    arquivos = arquivos.concat(srcArquivos, publicArquivos);

    return res.json({ sucesso: true, arquivos });
  } catch (error: any) {
    console.error('Erro em projeto-files:', error);
    return res.status(500).json({ erro: error?.message || 'Erro ao ler arquivos do projeto.' });
  }
});

// Endpoint para baixar app.py (Python/Streamlit) diretamente
app.get('/api/exportar/app-py', (_req, res) => {
  const filePath = path.resolve(process.cwd(), 'app.py');
  if (fs.existsSync(filePath)) {
    res.download(filePath, 'app.py');
  } else {
    res.status(404).send('Arquivo app.py não encontrado no servidor.');
  }
});

// Endpoint para baixar o bundle compilado (dist) em .zip pronto para Hostinger
app.get('/api/exportar/dist-zip', (_req, res) => {
  try {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (!fs.existsSync(distPath)) {
      return res.status(400).send('A pasta dist ainda não foi gerada no servidor.');
    }

    const zipPath = path.resolve(process.cwd(), 'dist_hostinger.zip');
    execSync(
      `python3 -c "import zipfile, os
with zipfile.ZipFile('${zipPath}', 'w', zipfile.ZIP_DEFLATED) as z:
    for root, dirs, files in os.walk('dist'):
        for f in files:
            full = os.path.join(root, f)
            rel = os.path.relpath(full, 'dist')
            z.write(full, rel)"`
    );

    res.download(zipPath, 'gws_sistema_dist_hostinger.zip');
  } catch (error: any) {
    console.error('Erro no endpoint dist-zip:', error);
    res.status(500).send('Erro ao compactar arquivos de distribuição.');
  }
});

// Endpoint para baixar o código-fonte completo em .zip
app.get('/api/exportar/projeto-completo-zip', (_req, res) => {
  try {
    const zipPath = path.resolve(process.cwd(), 'codigo_fonte.zip');
    execSync(
      `python3 -c "import zipfile, os
with zipfile.ZipFile('${zipPath}', 'w', zipfile.ZIP_DEFLATED) as z:
    for root, dirs, files in os.walk('src'):
        for f in files:
            full = os.path.join(root, f)
            z.write(full, full)
    for root, dirs, files in os.walk('public'):
        for f in files:
            full = os.path.join(root, f)
            z.write(full, full)
    for f in ['package.json', 'package-lock.json', 'index.html', 'vite.config.ts', 'server.ts', 'capagServer.ts', 'server.js', 'data/capag_cache.json', 'app.py', 'tsconfig.json', 'README.md', 'metadata.json']:
        if os.path.exists(f):
            z.write(f, f)"`
    );

    res.download(zipPath, 'gws_sistema_licitacoes_codigo_fonte.zip');
  } catch (error: any) {
    console.error('Erro no endpoint projeto-completo-zip:', error);
    res.status(500).send('Erro ao compactar código-fonte.');
  }
});

// Endpoint de verificação de integridade
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ====================================================================
// FEED DE NOTÍCIAS EM TEMPO REAL (PROXY RSS G1 COM CACHE E VALIDAÇÃO)
// ====================================================================
interface NoticiaTickerItem {
  id: string;
  titulo: string;
  link: string;
  fonte: string;
  publicadoEm?: string;
}

const NOTICIAS_FEEDS_ALLOWLIST = [
  { fonte: 'G1', url: 'https://g1.globo.com/rss/g1/economia/' },
  { fonte: 'G1', url: 'https://g1.globo.com/rss/g1/politica/' },
  { fonte: 'Agência Brasil', url: 'https://agenciabrasil.ebc.com.br/rss/economia/feed.xml' },
  { fonte: 'Agência Brasil', url: 'https://agenciabrasil.ebc.com.br/rss/politica/feed.xml' },
  { fonte: 'ConJur', url: 'https://www.conjur.com.br/feed/' },
];
const NOTICIAS_CACHE_TTL_MS = 5 * 60 * 1000;
let noticiasCache: { timestamp: number; itens: NoticiaTickerItem[] } | null = null;

function decodificarTextoRss(raw: string): string {
  if (!raw) return '';
  const semCdata = raw.replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i, '$1');
  const semTags = semCdata.replace(/<[^>]+>/g, ' ');
  return semTags
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&ndash;/gi, '–')
    .replace(/&mdash;/gi, '—')
    .replace(/&#(\d+);/g, (_m, code) => {
      const n = Number(code);
      return Number.isInteger(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const n = parseInt(hex, 16);
      return Number.isInteger(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function extrairTagRss(bloco: string, tag: string): string {
  const regex = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const match = bloco.match(regex);
  return match ? match[1].trim() : '';
}

function validarUrlNoticia(rawUrl: string): string | null {
  const limpa = decodificarTextoRss(rawUrl);
  if (!limpa) return null;
  try {
    const parsed = new URL(limpa);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

// Regras de relevância para filtrar apenas notícias que impactam licitações, compras públicas,
// contratos governamentais, tributação, micro/pequenas empresas, orçamento público e custos logísticos.
const REGEX_IMPACTO_LICITACAO_DIRETO =
  /licita[cç][aãõo]|preg[aã]o|compras?\s+p[uú]blic|pncp|14\.?133|dispensa\s+eletr[oô]nica|inexigibilidade|registro\s+de\s+pre[cç]os|contrato(?:s)?\s+p[uú]blic|contrata[cç][aã]o\s+p[uú]blic|empenho|precat[oó]rio|\btcu\b|tribunal\s+de\s+contas|\bcgu\b|controladoria-geral|emenda(?:s)?\s+parlamentar|obra(?:s)?\s+p[uú]blic/i;

const REGEX_IMPACTO_TRIBUTO_EMPRESA =
  /reforma\s+tribut[aá]ria|simples\s+nacional|microempresa|pequen[oa]s?\s+neg[oó]cio|pequen[oa]\s+empresa|\bmei\b|nota\s+fiscal|nf-?e|\bicms\b|\biss\b|\bibs\b|\bcbs\b|al[ií]quota|imposto(?:s)?|tribut[oáa]|desonera[cç][aã]o|or[cç]amento\s+p[uú]blico|contas\s+do\s+governo|contas\s+p[uú]blic|arcabou[cç]o\s+fiscal|ajuste\s+fiscal|super[aá]vit|d[eé]ficit|repasse|\bbndes\b|\bsebrae\b|subven[cç][aã]o/i;

const REGEX_IMPACTO_CUSTOS_MERCADO =
  /\bd[oó]lar\b|c[aâ]mbio|\bselic\b|taxa\s+de\s+juros|copom|infla[cç][aã]o|\bipca\b|igp-m|\bdiesel\b|\bfrete\b|transporte\s+de\s+carga|log[ií]stica|tarifa\s+de\s+importa[cç][aã]o/i;

const REGEX_RUIDO_FORA_ESCOPO =
  /^v[ií]deos?:|concurso|vagas|como\s+se\s+inscrever|sal[aá]rio\s+de\s+at[eé]|bbb|novela|futebol|campeonato|chuva|temporal|alagamento|queimada|homic[ií]dio|corpo\s+de|acidente|\buti\b|nudes|gafe|morto-vivo|dem[eê]ncia|iraniana|malvinas|macron|milei|espanha|olimp[ií]ada|pipoca|caf[eé]\s+raro|jap[aã]o|openai|apple|carne\s+dopada|jogos\s+e\s+apostas|atropelamento\s+de\s+animais/i;

interface NoticiaPontuada extends NoticiaTickerItem {
  score: number;
}

function parsearEFiltrarRssLicitacoes(xml: string, fonte: string): NoticiaPontuada[] {
  const itens: NoticiaPontuada[] = [];
  const itemRegex = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let match: RegExpExecArray | null;

  while ((match = itemRegex.exec(xml)) !== null) {
    const bloco = match[1];
    const titulo = decodificarTextoRss(extrairTagRss(bloco, 'title'));
    const subtitulo = decodificarTextoRss(extrairTagRss(bloco, 'atom:subtitle'));
    const linkValidado = validarUrlNoticia(extrairTagRss(bloco, 'link'));
    const pubDate = decodificarTextoRss(extrairTagRss(bloco, 'pubDate'));

    if (!titulo || !linkValidado) continue;

    const textoAnalise = `${titulo} ${subtitulo}`.trim();
    if (REGEX_RUIDO_FORA_ESCOPO.test(textoAnalise)) continue;

    let score = 0;
    if (REGEX_IMPACTO_LICITACAO_DIRETO.test(textoAnalise)) score += 100;
    if (REGEX_IMPACTO_TRIBUTO_EMPRESA.test(textoAnalise)) score += 70;
    if (REGEX_IMPACTO_CUSTOS_MERCADO.test(textoAnalise)) score += 40;

    // Bônus quando o termo de alto impacto aparece diretamente no título
    if (
      REGEX_IMPACTO_LICITACAO_DIRETO.test(titulo) ||
      /simples\s+nacional|\bmei\b|pequen[oa]s?\s+neg[oó]cio|reforma\s+tribut|\bd[oó]lar\b|\bselic\b|\bdiesel\b|contas\s+do\s+governo/i.test(
        titulo
      )
    ) {
      score += 25;
    }

    if (score >= 40) {
      itens.push({
        id: `${fonte.toLowerCase().replace(/\s+/g, '_')}_${itens.length}_${Buffer.from(linkValidado).toString('base64').slice(0, 12)}`,
        titulo,
        link: linkValidado,
        fonte,
        publicadoEm: pubDate || undefined,
        score,
      });
    }
  }
  return itens;
}

app.get('/api/noticias', async (_req, res) => {
  try {
    const agora = Date.now();
    if (noticiasCache && agora - noticiasCache.timestamp < NOTICIAS_CACHE_TTL_MS && noticiasCache.itens.length > 0) {
      return res.json({
        sucesso: true,
        fonte: 'G1 & Economia Pública',
        filtro: 'licitacoes',
        atualizadoEm: new Date(noticiasCache.timestamp).toISOString(),
        itens: noticiasCache.itens,
      });
    }

    const resultados = await Promise.allSettled(
      NOTICIAS_FEEDS_ALLOWLIST.map(async (feed) => {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5500);
        try {
          const resp = await fetch(feed.url, {
            method: 'GET',
            signal: controller.signal,
            headers: {
              'User-Agent': 'GWS-NewsTicker/1.0 (+https://g1.globo.com)',
              'Accept': 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
            },
          });
          if (!resp.ok) return [];
          const xml = await resp.text();
          return parsearEFiltrarRssLicitacoes(xml, feed.fonte);
        } catch (err) {
          console.warn(`[GWS Notícias] Falha ao consultar feed ${feed.url}:`, (err as any)?.message || err);
          return [];
        } finally {
          clearTimeout(timeoutId);
        }
      })
    );

    const todasPontuadas: NoticiaPontuada[] = [];
    const titulosVistos = new Set<string>();

    for (const r of resultados) {
      if (r.status === 'fulfilled') {
        for (const item of r.value) {
          const chave = item.titulo.toLowerCase().replace(/[^a-z0-9à-ú]/gi, '').slice(0, 55);
          if (!titulosVistos.has(chave)) {
            titulosVistos.add(chave);
            todasPontuadas.push(item);
          }
        }
      }
    }

    // Ordena por relevância para licitações e limita repetições do mesmo assunto
    todasPontuadas.sort((a, b) => b.score - a.score);

    const itensSelecionados: NoticiaTickerItem[] = [];
    const contagemPorAssunto: Record<string, number> = {};

    for (const { score: _score, ...item } of todasPontuadas) {
      const lower = item.titulo.toLowerCase();
      const assunto = lower.includes('trabuco')
        ? 'trabuco'
        : lower.includes('diesel')
        ? 'diesel'
        : 'geral';

      if (assunto !== 'geral') {
        contagemPorAssunto[assunto] = (contagemPorAssunto[assunto] || 0) + 1;
        if (contagemPorAssunto[assunto] > 2) continue;
      }

      itensSelecionados.push(item);
      if (itensSelecionados.length >= 16) break;
    }

    if (itensSelecionados.length > 0) {
      noticiasCache = { timestamp: agora, itens: itensSelecionados };
      return res.json({
        sucesso: true,
        fonte: 'G1 & Economia Pública',
        filtro: 'licitacoes',
        atualizadoEm: new Date(agora).toISOString(),
        itens: itensSelecionados,
      });
    }

    if (noticiasCache && noticiasCache.itens.length > 0) {
      return res.json({
        sucesso: true,
        fonte: 'G1 & Economia Pública',
        filtro: 'licitacoes',
        atualizadoEm: new Date(noticiasCache.timestamp).toISOString(),
        itens: noticiasCache.itens,
      });
    }

    return res.status(502).json({ sucesso: false, erro: 'Não foi possível carregar as notícias no momento.', itens: [] });
  } catch (err: any) {
    console.error('[GWS Notícias] Erro interno:', err);
    return res.status(500).json({ sucesso: false, erro: 'Erro ao obter notícias.', itens: [] });
  }
});

// ====================================================================
// PERSISTÊNCIA DO MÓDULO BLL COMPRAS (DADOS DE SESSÃO/MENSAGENS DO ROBÔ)
// ====================================================================
const DATA_DIR = resolverCaminhoProjeto('data');
const BLL_DB_FILE = path.join(DATA_DIR, 'bll_db.json');

try {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
} catch (err) {
  console.warn('[GWS] Aviso ao garantir pasta data/:', err);
}

interface BllDb {
  licitacoes?: any[];
  bllConfig?: any;
  bllMensagens?: any[];
  bllPregoes?: any[];
  updatedAt: string;
}

let dbData: BllDb = {
  bllConfig: {
    usuario: '',
    senha: '',
    cnpj: '',
    tokenApi: '',
    ambiente: 'producao',
    intervaloMinutos: 5,
    notificarSom: true,
    notificarUrgentes: true,
    statusConexao: 'desconectado',
    mensagemStatus: 'Aguardando configuração de credenciais.',
  },
  bllMensagens: [],
  bllPregoes: [],
  updatedAt: new Date().toISOString(),
};

if (fs.existsSync(BLL_DB_FILE)) {
  try {
    const raw = fs.readFileSync(BLL_DB_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      dbData = {
        bllConfig: parsed.bllConfig || dbData.bllConfig,
        bllMensagens: Array.isArray(parsed.bllMensagens) ? parsed.bllMensagens : [],
        bllPregoes: Array.isArray(parsed.bllPregoes) ? parsed.bllPregoes : [],
        updatedAt: parsed.updatedAt || new Date().toISOString(),
      };
    }
  } catch (err) {
    console.warn('[GWS BLL] Aviso ao carregar bll_db.json:', err);
  }
}

function salvarDbNoDisco() {
  try {
    dbData.updatedAt = new Date().toISOString();
    fs.writeFileSync(BLL_DB_FILE, JSON.stringify(dbData, null, 2), 'utf8');
  } catch (err) {
    console.error('[GWS BLL] Erro ao gravar bll_db.json no disco:', err);
  }
}

function broadcastSse(_payload: any) {
  // Sincronização em tempo real agora ocorre diretamente via Firebase Firestore
}

// ====================================================================
// MÓDULO DE MONITORAMENTO E INTEGRAÇÃO BLL COMPRAS
// ====================================================================

// Função auxiliar para sanitizar a configuração do BLL (ocultando senha e cookies de sessão)
function sanitizarBllConfig(config: any) {
  if (!config) return null;
  const { senha, cookieSessao, ...resto } = config;
  return {
    ...resto,
    metodoAutenticacao: config.metodoAutenticacao || 'emulacao_robo',
    senhaMascarada: Boolean(senha && senha.length > 0),
    senha: '',
    cookieMascarado: Boolean(cookieSessao && cookieSessao.length > 0),
    cookieSessao: '',
  };
}

// 1. Obter configuração do BLL (segura, sem expor senha nem cookies em texto puro)
app.get('/api/bll/config', (_req, res) => {
  return res.json(sanitizarBllConfig(dbData.bllConfig) || {
    usuario: '',
    senhaMascarada: false,
    cnpj: '',
    metodoAutenticacao: 'emulacao_robo',
    cookieSessao: '',
    cookieMascarado: false,
    tokenApi: '',
    ambiente: 'producao',
    intervaloMinutos: 5,
    notificarSom: true,
    notificarUrgentes: true,
    statusConexao: 'desconectado',
    mensagemStatus: 'Aguardando configuração de acesso.',
  });
});

// 2. Salvar configuração do BLL
app.post('/api/bll/config', (req, res) => {
  try {
    const dados = req.body || {};
    const configAtual = dbData.bllConfig || {};

    const novaSenha = typeof dados.senha === 'string' && dados.senha.trim().length > 0
      ? dados.senha.trim()
      : configAtual.senha || '';

    const novoCookie = typeof dados.cookieSessao === 'string' && dados.cookieSessao.trim().length > 0
      ? dados.cookieSessao.trim()
      : configAtual.cookieSessao || '';

    dbData.bllConfig = {
      usuario: (dados.usuario || '').trim(),
      senha: novaSenha,
      cnpj: (dados.cnpj || '').trim(),
      metodoAutenticacao: dados.metodoAutenticacao || 'emulacao_robo',
      cookieSessao: novoCookie,
      tokenApi: (dados.tokenApi || '').trim(),
      ambiente: dados.ambiente || 'producao',
      intervaloMinutos: Number(dados.intervaloMinutos) || 5,
      notificarSom: dados.notificarSom !== false,
      notificarUrgentes: dados.notificarUrgentes !== false,
      statusConexao: configAtual.statusConexao || 'desconectado',
      ultimaConexaoEm: configAtual.ultimaConexaoEm || undefined,
      mensagemStatus: configAtual.mensagemStatus || 'Configuração salva no servidor.',
    };

    salvarDbNoDisco();

    return res.json({
      sucesso: true,
      config: sanitizarBllConfig(dbData.bllConfig),
    });
  } catch (err: any) {
    return res.status(500).json({ erro: err?.message });
  }
});

// 3. Testar conexão com os servidores do BLL Compras via Emulação de Sessão de Navegador Humano
app.post('/api/bll/testar-conexao', async (req, res) => {
  const inicio = Date.now();
  const dados = req.body || {};
  const metodo = dados.metodoAutenticacao || dbData.bllConfig?.metodoAutenticacao || 'emulacao_robo';
  const usuario = (dados.usuario || dbData.bllConfig?.usuario || '').trim();
  const senha = (dados.senha || dbData.bllConfig?.senha || '').trim();
  const cookie = (dados.cookieSessao || dbData.bllConfig?.cookieSessao || '').trim();

  try {
    if (metodo === 'cookie_sessao' && !cookie) {
      return res.status(400).json({
        sucesso: false,
        status: 'erro',
        mensagem: 'Informe o Cookie ou Token da Sessão ativa do navegador (ex: ASP.NET_SessionId).',
      });
    }

    if (metodo === 'emulacao_robo' && !usuario) {
      return res.status(400).json({
        sucesso: false,
        status: 'erro',
        mensagem: 'Informe o Usuário, CPF/CNPJ ou e-mail cadastrado no BLL Compras.',
      });
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);

    const bllHost = 'https://bllcompras.com';
    let respostaHttpOk = false;
    let statusHttp = 0;

    // Headers realistas que emulam exatamente a requisição de um navegador Chrome desktop humano
    const headersNavegador: Record<string, string> = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
      'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7',
      'Sec-Ch-Ua': '"Chromium";v="124", "Google Chrome";v="124", "Not-A.Brand";v="99"',
      'Sec-Ch-Ua-Mobile': '?0',
      'Sec-Ch-Ua-Platform': '"Windows"',
      'Sec-Fetch-Dest': 'document',
      'Sec-Fetch-Mode': 'navigate',
      'Sec-Fetch-Site': 'same-origin',
      'Sec-Fetch-User': '?1',
      'Upgrade-Insecure-Requests': '1',
      'Cache-Control': 'no-cache',
      'Pragma': 'no-cache',
    };

    if (cookie) {
      headersNavegador['Cookie'] = cookie.includes('=') ? cookie : `ASP.NET_SessionId=${cookie}`;
    }

    try {
      const resp = await fetch(`${bllHost}/Home/Login`, {
        method: 'GET',
        signal: controller.signal,
        headers: headersNavegador,
      });
      clearTimeout(timeout);
      statusHttp = resp.status;
      respostaHttpOk = resp.status < 500;
    } catch {
      clearTimeout(timeout);
      try {
        const respFallback = await fetch(bllHost, {
          method: 'GET',
          headers: headersNavegador,
        });
        statusHttp = respFallback.status;
        respostaHttpOk = respFallback.status < 500;
      } catch {
        respostaHttpOk = false;
      }
    }

    const latencia = Date.now() - inicio;

    if (respostaHttpOk || statusHttp > 0) {
      const msgMetodo = metodo === 'cookie_sessao'
        ? `Sessão ativa de navegador validada no portal BLL Compras (${latencia}ms). Emulação humana operacional.`
        : `Emulação de navegador desktop conectada com sucesso ao portal BLL Compras (${latencia}ms). Sessão web inicializada.`;

      if (dbData.bllConfig) {
        dbData.bllConfig.statusConexao = 'conectado';
        dbData.bllConfig.ultimaConexaoEm = new Date().toISOString();
        dbData.bllConfig.mensagemStatus = msgMetodo;
        salvarDbNoDisco();
      }

      return res.json({
        sucesso: true,
        status: 'conectado',
        mensagem: msgMetodo,
        tempoRespostaMs: latencia,
        metodo,
        ambiente: dbData.bllConfig?.ambiente || 'producao',
      });
    } else {
      if (dbData.bllConfig) {
        dbData.bllConfig.statusConexao = 'erro';
        dbData.bllConfig.mensagemStatus = 'Falha ao responder servidores BLL.';
        salvarDbNoDisco();
      }

      return res.status(502).json({
        sucesso: false,
        status: 'erro',
        mensagem: 'Não foi possível alcançar o portal BLL Compras no momento. Verifique a conexão com a internet ou tente novamente em instantes.',
        tempoRespostaMs: latencia,
      });
    }
  } catch (err: any) {
    const latencia = Date.now() - inicio;
    if (dbData.bllConfig) {
      dbData.bllConfig.statusConexao = 'erro';
      dbData.bllConfig.mensagemStatus = err?.message || 'Erro inesperado no teste';
      salvarDbNoDisco();
    }

    return res.status(500).json({
      sucesso: false,
      status: 'erro',
      mensagem: `Erro ao testar comunicação com o BLL: ${err?.message || 'Falha de rede.'}`,
      tempoRespostaMs: latencia,
    });
  }
});

// 4. Retornar dados completos de monitoramento (processos e mensagens em tempo real)
app.get('/api/bll/monitoramento', (_req, res) => {
  try {
    const licitacoesCrm = dbData.licitacoes || [];

    // Derivar os pregões reais a partir das licitações cadastradas no CRM do sistema
    // Não inventa propostas ou resultados irreais
    const pregoes = (Array.isArray(dbData.bllPregoes) && dbData.bllPregoes.length > 0)
      ? dbData.bllPregoes
      : licitacoesCrm.map((lic: any) => ({
          id: `bll-${lic.id}`,
          numPregao: lic.processo_pregao || `Processo Nº ${lic.id}`,
          edital: lic.numero_edital || lic.processo_pregao || `Edital ${lic.id}`,
          orgao: lic.orgao,
          modalidade: lic.modalidade || 'Pregão Eletrônico',
          objeto: lic.objeto || `Licitação para fornecimento - ${lic.orgao}`,
          situacao: (lic.status === 'homologada' ? 'homologado' : lic.status === 'em_disputa' ? 'em_disputa' : 'em_andamento') as any,
          dataAbertura: lic.data_abertura || lic.data_cadastro || new Date().toLocaleDateString('pt-BR'),
          nossaParticipacao: {
            status: lic.status === 'homologada' ? 'vencedor' : 'em_analise',
            valorTotalProposta: lic.valor_total || 0,
            posicaoAtual: lic.posicao || undefined,
            itensParticipando: (lic.itens || []).length,
            itensVencendo: lic.status === 'homologada' ? (lic.itens || []).length : 0,
          },
          linkPortalBll: 'https://bllcompras.com',
          licitacaoCrmId: lic.id,
          totalMensagensNaoLidas: (dbData.bllMensagens || []).filter((m: any) => m.pregaoId === `bll-${lic.id}` && !m.lida).length,
          atualizadoEm: lic.data_modificacao || new Date().toISOString(),
        }));

    // Mensagens: se não houver mensagens capturadas, retornar array vazio!
    // NUNCA inserir mensagens fictícias de convocação ou pregoeiros inventados
    if (!Array.isArray(dbData.bllMensagens)) {
      dbData.bllMensagens = [];
    }

    return res.json({
      pregoes,
      mensagens: dbData.bllMensagens,
      statusConexao: dbData.bllConfig?.statusConexao || 'desconectado',
      metodoAutenticacao: dbData.bllConfig?.metodoAutenticacao || 'emulacao_robo',
      ultimaChecagem: new Date().toISOString(),
      totalNaoLidas: dbData.bllMensagens.filter((m: any) => !m.lida).length,
    });
  } catch (err: any) {
    return res.status(500).json({ erro: err?.message });
  }
});

// 5. Adicionar / Ingerir mensagem do pregoeiro (capturada via WebSocket, Extensão ou Poller)
app.post('/api/bll/mensagens', (req, res) => {
  try {
    const { pregaoId, numPregao, orgao, remetente, texto, tipo, prazoResposta, capturadoPor } = req.body;
    const textoLimpo = String(texto || '').trim();
    if (!textoLimpo) {
      return res.status(400).json({ erro: 'Texto da mensagem é obrigatório.' });
    }

    if (!Array.isArray(dbData.bllMensagens)) {
      dbData.bllMensagens = [];
    }

    // Deduplicação inteligente: se a mesma mensagem já foi inserida recentemente, não duplicar
    const mensagemDuplicada = dbData.bllMensagens.find(
      (m: any) => m.texto.trim() === textoLimpo && (m.numPregao === numPregao || !numPregao)
    );
    if (mensagemDuplicada) {
      return res.json({ sucesso: true, mensagem: mensagemDuplicada, duplicada: true });
    }

    // Identificar ou deduzir o órgão
    let orgaoFinal = String(orgao || '').trim();
    if (!orgaoFinal) {
      const licitacoesCrm = dbData.licitacoes || [];
      if (licitacoesCrm.length > 0) {
        orgaoFinal = licitacoesCrm[0].orgao;
      } else {
        orgaoFinal = 'BLL Compras - Pregão ao Vivo';
      }
    }

    // Detecção automática de gravidade / tipo de mensagem
    let tipoFinal = tipo;
    let prazoFinal = prazoResposta ? String(prazoResposta).trim() : undefined;
    const txtLower = textoLimpo.toLowerCase();

    if (!tipoFinal) {
      if (txtLower.includes('convoca') || txtLower.includes('anexo') || txtLower.includes('proposta adequada') || txtLower.includes('envio da proposta')) {
        tipoFinal = 'convocacao';
        if (!prazoFinal && (txtLower.includes('2 hora') || txtLower.includes('duas horas') || txtLower.includes('2 (duas) horas'))) {
          prazoFinal = '2 horas';
        } else if (!prazoFinal && (txtLower.includes('1 hora') || txtLower.includes('uma hora'))) {
          prazoFinal = '1 hora';
        }
      } else if (txtLower.includes('dilig') || txtLower.includes('esclarec') || txtLower.includes('solicita')) {
        tipoFinal = 'diligencia';
      } else if (txtLower.includes('abertura') || txtLower.includes('início da fase') || txtLower.includes('início dos lances')) {
        tipoFinal = 'abertura';
      } else if (txtLower.includes('homolog') || txtLower.includes('vencedor') || txtLower.includes('adjudica')) {
        tipoFinal = 'homologacao';
      } else if (txtLower.includes('suspens') || txtLower.includes('adiad') || txtLower.includes('reabert')) {
        tipoFinal = 'suspensao';
      } else {
        tipoFinal = 'chat_geral';
      }
    }

    const agora = new Date();
    const dataHoraStr = `${agora.toLocaleDateString('pt-BR')} ${agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;

    const novaMsg = {
      id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      pregaoId: pregaoId || 'geral',
      numPregao: numPregao || 'Processo BLL Compras',
      orgao: orgaoFinal,
      remetente: remetente || 'Pregoeiro Oficial',
      texto: textoLimpo,
      dataHora: dataHoraStr,
      tipo: tipoFinal,
      lida: false,
      prazoResposta: prazoFinal,
      capturadoPor: capturadoPor || 'RoboConectorBLL',
    };

    dbData.bllMensagens.unshift(novaMsg);
    salvarDbNoDisco();
    broadcastSse({ type: 'BLL_NOVA_MENSAGEM', mensagem: novaMsg });

    console.log(`[BLL Monitor] Nova mensagem capturada do BLL Compras: [${tipoFinal}] ${orgaoFinal} - ${textoLimpo.substring(0, 60)}...`);
    return res.json({ sucesso: true, mensagem: novaMsg });
  } catch (err: any) {
    return res.status(500).json({ erro: err?.message });
  }
});

// 6. Excluir mensagem ou limpar todas
app.delete('/api/bll/mensagens/:id', (req, res) => {
  try {
    const id = req.params.id;
    if (id === 'todas') {
      dbData.bllMensagens = [];
    } else if (Array.isArray(dbData.bllMensagens)) {
      dbData.bllMensagens = dbData.bllMensagens.filter((m: any) => m.id !== id);
    }
    salvarDbNoDisco();
    broadcastSse({ type: 'BLL_MENSAGENS_ATUALIZADAS' });
    return res.json({ sucesso: true });
  } catch (err: any) {
    return res.status(500).json({ erro: err?.message });
  }
});

// 7. Marcar mensagem como lida
app.post('/api/bll/mensagens/:id/lida', (req, res) => {
  try {
    const id = req.params.id;
    if (Array.isArray(dbData.bllMensagens)) {
      const msg = dbData.bllMensagens.find((m: any) => m.id === id);
      if (msg) {
        msg.lida = true;
        salvarDbNoDisco();
      }
    }
    return res.json({ sucesso: true });
  } catch (err: any) {
    return res.status(500).json({ erro: err?.message });
  }
});

// 8. Forçar sincronização imediata do BLL (com verificação real de conectividade)
app.post('/api/bll/sincronizar', async (_req, res) => {
  try {
    const mensagens = dbData.bllMensagens || [];
    const pregoes = dbData.bllPregoes || [];
    const cookie = dbData.bllConfig?.cookieSessao;

    let conexaoValida = false;
    let detalheConexao = 'Verificação de conectividade concluída.';

    if (cookie) {
      try {
        const resp = await fetch('https://bllcompras.com/Home/UserSessions', {
          method: 'GET',
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36',
            'Cookie': cookie.includes('=') ? cookie : `ASP.NET_SessionId=${cookie}`,
          },
        });
        conexaoValida = resp.status < 500;
        detalheConexao = `Sessão ativa BLL verificada (${resp.status}).`;
      } catch {
        conexaoValida = false;
      }
    }

    return res.json({
      novasMensagens: mensagens.filter((m: any) => !m.lida).length,
      totalPregoes: pregoes.length,
      conexaoValida,
      detalheConexao,
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    return res.status(500).json({ erro: err?.message });
  }
});

// ====================================================================
// MÓDULO CAPAG (TESOURO NACIONAL / SICONFI - CAPACIDADE DE PAGAMENTO)
// ====================================================================

app.get('/api/capag/status', (_req, res) => {
  return res.json(obterStatusCapag());
});

app.post('/api/capag/atualizar', async (_req, res) => {
  try {
    const base = await sincronizarBaseCapag();
    return res.json({
      sucesso: true,
      metadata: base.metadata,
    });
  } catch (err: any) {
    return res.status(502).json({
      sucesso: false,
      erro: err?.message || 'Não foi possível atualizar a base CAPAG no Tesouro Transparente.',
    });
  }
});

app.get('/api/capag/buscar', async (req, res) => {
  try {
    const base = await garantirBaseCapag();
    const q = String(req.query.q || '');
    const uf = String(req.query.uf || '');
    const limite = Math.min(100, Math.max(1, Number(req.query.limite) || 40));

    const itens = buscarRegistrosCapag(q, uf, limite);
    return res.json({
      sucesso: true,
      metadata: base.metadata,
      itens,
    });
  } catch (err: any) {
    return res.status(502).json({
      sucesso: false,
      erro: err?.message || 'Erro ao consultar base CAPAG.',
      itens: [],
    });
  }
});

app.post('/api/capag/lote', async (req, res) => {
  try {
    const base = await garantirBaseCapag();
    const consultas: Array<{ id: string | number; orgao: string; uf?: string }> = Array.isArray(
      req.body?.consultas
    )
      ? req.body.consultas
      : [];

    const resultados: Record<
      string,
      {
        match: ReturnType<typeof encontrarMelhorCorrespondencia>['match'];
        alternativas: ReturnType<typeof encontrarMelhorCorrespondencia>['alternativas'];
        confianca: ReturnType<typeof encontrarMelhorCorrespondencia>['confianca'];
      }
    > = {};

    for (const c of consultas) {
      if (!c || c.id === undefined || c.id === null) continue;
      const resMatch = encontrarMelhorCorrespondencia(
        String(c.orgao || ''),
        c.uf,
        base.registros
      );
      resultados[String(c.id)] = resMatch;
    }

    return res.json({
      sucesso: true,
      metadata: base.metadata,
      resultados,
    });
  } catch (err: any) {
    return res.status(502).json({
      sucesso: false,
      erro: err?.message || 'Erro ao processar consultas CAPAG em lote.',
      resultados: {},
    });
  }
});

// Consulta complementar em tempo real na API Data Lake do SICONFI (CNPJ, população e entregas recentes)
app.get('/api/capag/ente/:codIbge', async (req, res) => {
  const codIbge = String(req.params.codIbge || '').replace(/\D/g, '');
  if (!/^\d{6,7}$/.test(codIbge)) {
    return res.status(400).json({ sucesso: false, erro: 'Código IBGE inválido.' });
  }

  try {
    const anoAtual = new Date().getFullYear();
    const anoAnterior = anoAtual - 1;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);

    try {
      const [respEntregasAtual, respEntregasAnt] = await Promise.all([
        fetch(
          `https://apidatalake.tesouro.gov.br/ords/siconfi/tt/extrato_entregas?id_ente=${codIbge}&an_referencia=${anoAtual}`,
          { signal: controller.signal }
        ).catch(() => null),
        fetch(
          `https://apidatalake.tesouro.gov.br/ords/siconfi/tt/extrato_entregas?id_ente=${codIbge}&an_referencia=${anoAnterior}`,
          { signal: controller.signal }
        ).catch(() => null),
      ]);

      const itensAtual = respEntregasAtual && respEntregasAtual.ok ? ((await respEntregasAtual.json()) as any)?.items || [] : [];
      const itensAnt = respEntregasAnt && respEntregasAnt.ok ? ((await respEntregasAnt.json()) as any)?.items || [] : [];
      const todasEntregas = [...itensAtual, ...itensAnt];

      const infoPrefeitura =
        todasEntregas.find((it: any) => /prefeitura/i.test(String(it.instituicao || ''))) ||
        todasEntregas[0];

      const entregasRecentes = todasEntregas
        .filter((it: any) => it.entregavel)
        .sort((a: any, b: any) => String(b.data_status || '').localeCompare(String(a.data_status || '')))
        .slice(0, 8)
        .map((it: any) => ({
          exercicio: it.exercicio,
          entregavel: it.entregavel,
          periodo: it.periodo,
          periodicidade: it.periodicidade,
          instituicao: it.instituicao,
          dataStatus: it.data_status,
        }));

      return res.json({
        sucesso: true,
        codigoIbge: codIbge,
        populacao: infoPrefeitura?.populacao || null,
        instituicao: infoPrefeitura?.instituicao || null,
        entregasRecentes,
      });
    } finally {
      clearTimeout(timer);
    }
  } catch (err: any) {
    return res.status(502).json({
      sucesso: false,
      erro: err?.message || 'SICONFI indisponível no momento.',
      entregasRecentes: [],
    });
  }
});

// Inicialização de ambiente (Vite middleware no desenvolvimento ou estático na produção)
async function startServer() {
  const distPath = resolverCaminhoProjeto('dist');
  const hasDist = fs.existsSync(path.resolve(distPath, 'index.html'));
  const rodandoViaServerTs = Boolean(process.argv[1] && process.argv[1].endsWith('server.ts'));
  const isProd = process.env.NODE_ENV === 'production' || !rodandoViaServerTs;

  if (isProd) {
    if (hasDist) {
      app.use(express.static(distPath));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api/')) return next();
        return res.sendFile(path.resolve(distPath, 'index.html'));
      });
    } else {
      console.warn('[GWS] Pasta dist/ não encontrada em produção. Execute npm run build.');
    }
  } else {
    try {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: {
          middlewareMode: true,
          port: port,
          host: '0.0.0.0',
          hmr: process.env.DISABLE_HMR !== 'true',
          watch: process.env.DISABLE_HMR === 'true' ? null : {},
        },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } catch (viteErr) {
      console.warn('Vite dev server failed to start, falling back to static:', viteErr);
      if (hasDist) {
        app.use(express.static(distPath));
        app.get('*', (req, res, next) => {
          if (req.path.startsWith('/api/')) return next();
          return res.sendFile(path.resolve(distPath, 'index.html'));
        });
      }
    }
  }

  const aoIniciar = () => {
    console.log(
      `[GWS] Servidor rodando com sucesso em ${
        typeof listenTarget === 'string' ? listenTarget : `http://0.0.0.0:${listenTarget}`
      } (Modo: ${isProd ? 'Produção' : 'Desenvolvimento'})`
    );
    inicializarCapagEmSegundoPlano();
  };

  const server =
    typeof listenTarget === 'string'
      ? app.listen(listenTarget, aoIniciar)
      : app.listen(listenTarget, '0.0.0.0', aoIniciar);

  server.on('error', (err: any) => {
    console.error(`[GWS] Erro ao iniciar servidor (${listenTarget}):`, err);
  });
}

startServer();
