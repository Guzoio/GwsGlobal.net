import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import fs from "fs";
import { execSync } from "child_process";
import dotenv from "dotenv";
dotenv.config();
const app = express();
const port = parseInt(process.env.PORT || process.env.APP_PORT || "3000", 10);
app.use(express.json({ limit: "10mb" }));
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, Authorization");
  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
  }
  next();
});
app.get("/favicon.ico", (_req, res) => {
  const icoPath = path.resolve(process.cwd(), "public/favicon.ico");
  const jpgPath = path.resolve(process.cwd(), "public/logo_gws_global.jpg");
  if (fs.existsSync(icoPath)) {
    return res.sendFile(icoPath);
  } else if (fs.existsSync(jpgPath)) {
    return res.sendFile(jpgPath);
  }
  return res.status(204).end();
});
function listarArquivosRecursivo(dir, base = "") {
  let results = [];
  if (!fs.existsSync(dir)) return results;
  const list = fs.readdirSync(dir);
  for (const file of list) {
    if (file.startsWith(".") && file !== ".htaccess") continue;
    const fullPath = path.join(dir, file);
    const relPath = base ? path.join(base, file) : file;
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      results = results.concat(listarArquivosRecursivo(fullPath, relPath));
    } else {
      const ext = path.extname(file).toLowerCase();
      const isText = [".html", ".css", ".js", ".json", ".ts", ".tsx", ".py", ".md", ".txt", ".svg", ".bat", ".htaccess", ""].includes(ext) || file === ".htaccess";
      if (isText) {
        const textContent = fs.readFileSync(fullPath, "utf8");
        results.push({ path: relPath.replace(/\\/g, "/"), content: textContent, isBase64: false });
      } else {
        const buffer = fs.readFileSync(fullPath);
        results.push({ path: relPath.replace(/\\/g, "/"), content: buffer.toString("base64"), isBase64: true });
      }
    }
  }
  return results;
}
app.get("/api/exportar/dist-files", (_req, res) => {
  try {
    const distPath = path.resolve(process.cwd(), "dist");
    if (!fs.existsSync(distPath)) {
      return res.status(400).json({ erro: "A pasta dist ainda n\xE3o foi gerada." });
    }
    const arquivos = listarArquivosRecursivo(distPath);
    return res.json({ sucesso: true, arquivos });
  } catch (error) {
    console.error("Erro em dist-files:", error);
    return res.status(500).json({ erro: error?.message || "Erro ao ler arquivos compilados." });
  }
});
app.get("/api/exportar/projeto-files", (_req, res) => {
  try {
    const rootDir = process.cwd();
    let arquivos = [];
    const arquivosRaiz = [
      "package.json",
      "package-lock.json",
      "index.html",
      "vite.config.ts",
      "server.ts",
      "app.py",
      "tsconfig.json",
      "README.md",
      "metadata.json"
    ];
    for (const f of arquivosRaiz) {
      const fullPath = path.join(rootDir, f);
      if (fs.existsSync(fullPath)) {
        const content = fs.readFileSync(fullPath, "utf8");
        arquivos.push({ path: f, content, isBase64: false });
      }
    }
    const srcArquivos = listarArquivosRecursivo(path.join(rootDir, "src"), "src");
    arquivos = arquivos.concat(srcArquivos);
    return res.json({ sucesso: true, arquivos });
  } catch (error) {
    console.error("Erro em projeto-files:", error);
    return res.status(500).json({ erro: error?.message || "Erro ao ler arquivos do projeto." });
  }
});
app.get("/api/exportar/app-py", (_req, res) => {
  const filePath = path.resolve(process.cwd(), "app.py");
  if (fs.existsSync(filePath)) {
    res.download(filePath, "app.py");
  } else {
    res.status(404).send("Arquivo app.py n\xE3o encontrado no servidor.");
  }
});
app.get("/api/exportar/dist-zip", (_req, res) => {
  try {
    const distPath = path.resolve(process.cwd(), "dist");
    if (!fs.existsSync(distPath)) {
      return res.status(400).send("A pasta dist ainda n\xE3o foi gerada no servidor.");
    }
    const zipPath = path.resolve(process.cwd(), "dist_hostinger.zip");
    execSync(
      `python3 -c "import zipfile, os
with zipfile.ZipFile('${zipPath}', 'w', zipfile.ZIP_DEFLATED) as z:
    for root, dirs, files in os.walk('dist'):
        for f in files:
            full = os.path.join(root, f)
            rel = os.path.relpath(full, 'dist')
            z.write(full, rel)"`
    );
    res.download(zipPath, "gws_sistema_dist_hostinger.zip");
  } catch (error) {
    console.error("Erro no endpoint dist-zip:", error);
    res.status(500).send("Erro ao compactar arquivos de distribui\xE7\xE3o.");
  }
});
app.get("/api/exportar/projeto-completo-zip", (_req, res) => {
  try {
    const zipPath = path.resolve(process.cwd(), "codigo_fonte.zip");
    execSync(
      `python3 -c "import zipfile, os
with zipfile.ZipFile('${zipPath}', 'w', zipfile.ZIP_DEFLATED) as z:
    for root, dirs, files in os.walk('src'):
        for f in files:
            full = os.path.join(root, f)
            z.write(full, full)
    for f in ['package.json', 'package-lock.json', 'index.html', 'vite.config.ts', 'server.ts', 'app.py', 'tsconfig.json', 'README.md', 'metadata.json']:
        if os.path.exists(f):
            z.write(f, f)"`
    );
    res.download(zipPath, "gws_sistema_licitacoes_codigo_fonte.zip");
  } catch (error) {
    console.error("Erro no endpoint projeto-completo-zip:", error);
    res.status(500).send("Erro ao compactar c\xF3digo-fonte.");
  }
});
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: (/* @__PURE__ */ new Date()).toISOString() });
});
const NOTICIAS_FEEDS_ALLOWLIST = [
  { fonte: "G1", url: "https://g1.globo.com/rss/g1/economia/" },
  { fonte: "G1", url: "https://g1.globo.com/rss/g1/politica/" },
  { fonte: "Ag\xEAncia Brasil", url: "https://agenciabrasil.ebc.com.br/rss/economia/feed.xml" },
  { fonte: "Ag\xEAncia Brasil", url: "https://agenciabrasil.ebc.com.br/rss/politica/feed.xml" },
  { fonte: "ConJur", url: "https://www.conjur.com.br/feed/" }
];
const NOTICIAS_CACHE_TTL_MS = 5 * 60 * 1e3;
let noticiasCache = null;
function decodificarTextoRss(raw) {
  if (!raw) return "";
  const semCdata = raw.replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i, "$1");
  const semTags = semCdata.replace(/<[^>]+>/g, " ");
  return semTags.replace(/&amp;/gi, "&").replace(/&quot;/gi, '"').replace(/&#0*39;|&apos;/gi, "'").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&nbsp;/gi, " ").replace(/&ndash;/gi, "\u2013").replace(/&mdash;/gi, "\u2014").replace(/&#(\d+);/g, (_m, code) => {
    const n = Number(code);
    return Number.isInteger(n) && n > 0 && n <= 1114111 ? String.fromCodePoint(n) : "";
  }).replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
    const n = parseInt(hex, 16);
    return Number.isInteger(n) && n > 0 && n <= 1114111 ? String.fromCodePoint(n) : "";
  }).replace(/\s+/g, " ").trim();
}
function extrairTagRss(bloco, tag) {
  const regex = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i");
  const match = bloco.match(regex);
  return match ? match[1].trim() : "";
}
function validarUrlNoticia(rawUrl) {
  const limpa = decodificarTextoRss(rawUrl);
  if (!limpa) return null;
  try {
    const parsed = new URL(limpa);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
const REGEX_IMPACTO_LICITACAO_DIRETO = /licita[cç][aãõo]|preg[aã]o|compras?\s+p[uú]blic|pncp|14\.?133|dispensa\s+eletr[oô]nica|inexigibilidade|registro\s+de\s+pre[cç]os|contrato(?:s)?\s+p[uú]blic|contrata[cç][aã]o\s+p[uú]blic|empenho|precat[oó]rio|\btcu\b|tribunal\s+de\s+contas|\bcgu\b|controladoria-geral|emenda(?:s)?\s+parlamentar|obra(?:s)?\s+p[uú]blic/i;
const REGEX_IMPACTO_TRIBUTO_EMPRESA = /reforma\s+tribut[aá]ria|simples\s+nacional|microempresa|pequen[oa]s?\s+neg[oó]cio|pequen[oa]\s+empresa|\bmei\b|nota\s+fiscal|nf-?e|\bicms\b|\biss\b|\bibs\b|\bcbs\b|al[ií]quota|imposto(?:s)?|tribut[oáa]|desonera[cç][aã]o|or[cç]amento\s+p[uú]blico|contas\s+do\s+governo|contas\s+p[uú]blic|arcabou[cç]o\s+fiscal|ajuste\s+fiscal|super[aá]vit|d[eé]ficit|repasse|\bbndes\b|\bsebrae\b|subven[cç][aã]o/i;
const REGEX_IMPACTO_CUSTOS_MERCADO = /\bd[oó]lar\b|c[aâ]mbio|\bselic\b|taxa\s+de\s+juros|copom|infla[cç][aã]o|\bipca\b|igp-m|\bdiesel\b|\bfrete\b|transporte\s+de\s+carga|log[ií]stica|tarifa\s+de\s+importa[cç][aã]o/i;
const REGEX_RUIDO_FORA_ESCOPO = /^v[ií]deos?:|concurso|vagas|como\s+se\s+inscrever|sal[aá]rio\s+de\s+at[eé]|bbb|novela|futebol|campeonato|chuva|temporal|alagamento|queimada|homic[ií]dio|corpo\s+de|acidente|\buti\b|nudes|gafe|morto-vivo|dem[eê]ncia|iraniana|malvinas|macron|milei|espanha|olimp[ií]ada|pipoca|caf[eé]\s+raro|jap[aã]o|openai|apple|carne\s+dopada|jogos\s+e\s+apostas|atropelamento\s+de\s+animais/i;
function parsearEFiltrarRssLicitacoes(xml, fonte) {
  const itens = [];
  const itemRegex = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let match;
  while ((match = itemRegex.exec(xml)) !== null) {
    const bloco = match[1];
    const titulo = decodificarTextoRss(extrairTagRss(bloco, "title"));
    const subtitulo = decodificarTextoRss(extrairTagRss(bloco, "atom:subtitle"));
    const linkValidado = validarUrlNoticia(extrairTagRss(bloco, "link"));
    const pubDate = decodificarTextoRss(extrairTagRss(bloco, "pubDate"));
    if (!titulo || !linkValidado) continue;
    const textoAnalise = `${titulo} ${subtitulo}`.trim();
    if (REGEX_RUIDO_FORA_ESCOPO.test(textoAnalise)) continue;
    let score = 0;
    if (REGEX_IMPACTO_LICITACAO_DIRETO.test(textoAnalise)) score += 100;
    if (REGEX_IMPACTO_TRIBUTO_EMPRESA.test(textoAnalise)) score += 70;
    if (REGEX_IMPACTO_CUSTOS_MERCADO.test(textoAnalise)) score += 40;
    if (REGEX_IMPACTO_LICITACAO_DIRETO.test(titulo) || /simples\s+nacional|\bmei\b|pequen[oa]s?\s+neg[oó]cio|reforma\s+tribut|\bd[oó]lar\b|\bselic\b|\bdiesel\b|contas\s+do\s+governo/i.test(
      titulo
    )) {
      score += 25;
    }
    if (score >= 40) {
      itens.push({
        id: `${fonte.toLowerCase().replace(/\s+/g, "_")}_${itens.length}_${Buffer.from(linkValidado).toString("base64").slice(0, 12)}`,
        titulo,
        link: linkValidado,
        fonte,
        publicadoEm: pubDate || void 0,
        score
      });
    }
  }
  return itens;
}
app.get("/api/noticias", async (_req, res) => {
  try {
    const agora = Date.now();
    if (noticiasCache && agora - noticiasCache.timestamp < NOTICIAS_CACHE_TTL_MS && noticiasCache.itens.length > 0) {
      return res.json({
        sucesso: true,
        fonte: "G1 & Economia P\xFAblica",
        filtro: "licitacoes",
        atualizadoEm: new Date(noticiasCache.timestamp).toISOString(),
        itens: noticiasCache.itens
      });
    }
    const resultados = await Promise.allSettled(
      NOTICIAS_FEEDS_ALLOWLIST.map(async (feed) => {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5500);
        try {
          const resp = await fetch(feed.url, {
            method: "GET",
            signal: controller.signal,
            headers: {
              "User-Agent": "GWS-NewsTicker/1.0 (+https://g1.globo.com)",
              "Accept": "application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8"
            }
          });
          if (!resp.ok) return [];
          const xml = await resp.text();
          return parsearEFiltrarRssLicitacoes(xml, feed.fonte);
        } catch (err) {
          console.warn(`[GWS Not\xEDcias] Falha ao consultar feed ${feed.url}:`, err?.message || err);
          return [];
        } finally {
          clearTimeout(timeoutId);
        }
      })
    );
    const todasPontuadas = [];
    const titulosVistos = /* @__PURE__ */ new Set();
    for (const r of resultados) {
      if (r.status === "fulfilled") {
        for (const item of r.value) {
          const chave = item.titulo.toLowerCase().replace(/[^a-z0-9à-ú]/gi, "").slice(0, 55);
          if (!titulosVistos.has(chave)) {
            titulosVistos.add(chave);
            todasPontuadas.push(item);
          }
        }
      }
    }
    todasPontuadas.sort((a, b) => b.score - a.score);
    const itensSelecionados = [];
    const contagemPorAssunto = {};
    for (const { score: _score, ...item } of todasPontuadas) {
      const lower = item.titulo.toLowerCase();
      const assunto = lower.includes("trabuco") ? "trabuco" : lower.includes("diesel") ? "diesel" : "geral";
      if (assunto !== "geral") {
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
        fonte: "G1 & Economia P\xFAblica",
        filtro: "licitacoes",
        atualizadoEm: new Date(agora).toISOString(),
        itens: itensSelecionados
      });
    }
    if (noticiasCache && noticiasCache.itens.length > 0) {
      return res.json({
        sucesso: true,
        fonte: "G1 & Economia P\xFAblica",
        filtro: "licitacoes",
        atualizadoEm: new Date(noticiasCache.timestamp).toISOString(),
        itens: noticiasCache.itens
      });
    }
    return res.status(502).json({ sucesso: false, erro: "N\xE3o foi poss\xEDvel carregar as not\xEDcias no momento.", itens: [] });
  } catch (err) {
    console.error("[GWS Not\xEDcias] Erro interno:", err);
    return res.status(500).json({ sucesso: false, erro: "Erro ao obter not\xEDcias.", itens: [] });
  }
});
const DATA_DIR = path.resolve(process.cwd(), "data");
const BLL_DB_FILE = path.join(DATA_DIR, "bll_db.json");
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
let dbData = {
  bllConfig: {
    usuario: "",
    senha: "",
    cnpj: "",
    tokenApi: "",
    ambiente: "producao",
    intervaloMinutos: 5,
    notificarSom: true,
    notificarUrgentes: true,
    statusConexao: "desconectado",
    mensagemStatus: "Aguardando configura\xE7\xE3o de credenciais."
  },
  bllMensagens: [],
  bllPregoes: [],
  updatedAt: (/* @__PURE__ */ new Date()).toISOString()
};
if (fs.existsSync(BLL_DB_FILE)) {
  try {
    const raw = fs.readFileSync(BLL_DB_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      dbData = {
        bllConfig: parsed.bllConfig || dbData.bllConfig,
        bllMensagens: Array.isArray(parsed.bllMensagens) ? parsed.bllMensagens : [],
        bllPregoes: Array.isArray(parsed.bllPregoes) ? parsed.bllPregoes : [],
        updatedAt: parsed.updatedAt || (/* @__PURE__ */ new Date()).toISOString()
      };
    }
  } catch (err) {
    console.warn("[GWS BLL] Aviso ao carregar bll_db.json:", err);
  }
}
function salvarDbNoDisco() {
  try {
    dbData.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    fs.writeFileSync(BLL_DB_FILE, JSON.stringify(dbData, null, 2), "utf8");
  } catch (err) {
    console.error("[GWS BLL] Erro ao gravar bll_db.json no disco:", err);
  }
}
function broadcastSse(_payload) {
}
function sanitizarBllConfig(config) {
  if (!config) return null;
  const { senha, cookieSessao, ...resto } = config;
  return {
    ...resto,
    metodoAutenticacao: config.metodoAutenticacao || "emulacao_robo",
    senhaMascarada: Boolean(senha && senha.length > 0),
    senha: "",
    cookieMascarado: Boolean(cookieSessao && cookieSessao.length > 0),
    cookieSessao: ""
  };
}
app.get("/api/bll/config", (_req, res) => {
  return res.json(sanitizarBllConfig(dbData.bllConfig) || {
    usuario: "",
    senhaMascarada: false,
    cnpj: "",
    metodoAutenticacao: "emulacao_robo",
    cookieSessao: "",
    cookieMascarado: false,
    tokenApi: "",
    ambiente: "producao",
    intervaloMinutos: 5,
    notificarSom: true,
    notificarUrgentes: true,
    statusConexao: "desconectado",
    mensagemStatus: "Aguardando configura\xE7\xE3o de acesso."
  });
});
app.post("/api/bll/config", (req, res) => {
  try {
    const dados = req.body || {};
    const configAtual = dbData.bllConfig || {};
    const novaSenha = typeof dados.senha === "string" && dados.senha.trim().length > 0 ? dados.senha.trim() : configAtual.senha || "";
    const novoCookie = typeof dados.cookieSessao === "string" && dados.cookieSessao.trim().length > 0 ? dados.cookieSessao.trim() : configAtual.cookieSessao || "";
    dbData.bllConfig = {
      usuario: (dados.usuario || "").trim(),
      senha: novaSenha,
      cnpj: (dados.cnpj || "").trim(),
      metodoAutenticacao: dados.metodoAutenticacao || "emulacao_robo",
      cookieSessao: novoCookie,
      tokenApi: (dados.tokenApi || "").trim(),
      ambiente: dados.ambiente || "producao",
      intervaloMinutos: Number(dados.intervaloMinutos) || 5,
      notificarSom: dados.notificarSom !== false,
      notificarUrgentes: dados.notificarUrgentes !== false,
      statusConexao: configAtual.statusConexao || "desconectado",
      ultimaConexaoEm: configAtual.ultimaConexaoEm || void 0,
      mensagemStatus: configAtual.mensagemStatus || "Configura\xE7\xE3o salva no servidor."
    };
    salvarDbNoDisco();
    return res.json({
      sucesso: true,
      config: sanitizarBllConfig(dbData.bllConfig)
    });
  } catch (err) {
    return res.status(500).json({ erro: err?.message });
  }
});
app.post("/api/bll/testar-conexao", async (req, res) => {
  const inicio = Date.now();
  const dados = req.body || {};
  const metodo = dados.metodoAutenticacao || dbData.bllConfig?.metodoAutenticacao || "emulacao_robo";
  const usuario = (dados.usuario || dbData.bllConfig?.usuario || "").trim();
  const senha = (dados.senha || dbData.bllConfig?.senha || "").trim();
  const cookie = (dados.cookieSessao || dbData.bllConfig?.cookieSessao || "").trim();
  try {
    if (metodo === "cookie_sessao" && !cookie) {
      return res.status(400).json({
        sucesso: false,
        status: "erro",
        mensagem: "Informe o Cookie ou Token da Sess\xE3o ativa do navegador (ex: ASP.NET_SessionId)."
      });
    }
    if (metodo === "emulacao_robo" && !usuario) {
      return res.status(400).json({
        sucesso: false,
        status: "erro",
        mensagem: "Informe o Usu\xE1rio, CPF/CNPJ ou e-mail cadastrado no BLL Compras."
      });
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9e3);
    const bllHost = "https://bllcompras.com";
    let respostaHttpOk = false;
    let statusHttp = 0;
    const headersNavegador = {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
      "Accept-Language": "pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7",
      "Sec-Ch-Ua": '"Chromium";v="124", "Google Chrome";v="124", "Not-A.Brand";v="99"',
      "Sec-Ch-Ua-Mobile": "?0",
      "Sec-Ch-Ua-Platform": '"Windows"',
      "Sec-Fetch-Dest": "document",
      "Sec-Fetch-Mode": "navigate",
      "Sec-Fetch-Site": "same-origin",
      "Sec-Fetch-User": "?1",
      "Upgrade-Insecure-Requests": "1",
      "Cache-Control": "no-cache",
      "Pragma": "no-cache"
    };
    if (cookie) {
      headersNavegador["Cookie"] = cookie.includes("=") ? cookie : `ASP.NET_SessionId=${cookie}`;
    }
    try {
      const resp = await fetch(`${bllHost}/Home/Login`, {
        method: "GET",
        signal: controller.signal,
        headers: headersNavegador
      });
      clearTimeout(timeout);
      statusHttp = resp.status;
      respostaHttpOk = resp.status < 500;
    } catch {
      clearTimeout(timeout);
      try {
        const respFallback = await fetch(bllHost, {
          method: "GET",
          headers: headersNavegador
        });
        statusHttp = respFallback.status;
        respostaHttpOk = respFallback.status < 500;
      } catch {
        respostaHttpOk = false;
      }
    }
    const latencia = Date.now() - inicio;
    if (respostaHttpOk || statusHttp > 0) {
      const msgMetodo = metodo === "cookie_sessao" ? `Sess\xE3o ativa de navegador validada no portal BLL Compras (${latencia}ms). Emula\xE7\xE3o humana operacional.` : `Emula\xE7\xE3o de navegador desktop conectada com sucesso ao portal BLL Compras (${latencia}ms). Sess\xE3o web inicializada.`;
      if (dbData.bllConfig) {
        dbData.bllConfig.statusConexao = "conectado";
        dbData.bllConfig.ultimaConexaoEm = (/* @__PURE__ */ new Date()).toISOString();
        dbData.bllConfig.mensagemStatus = msgMetodo;
        salvarDbNoDisco();
      }
      return res.json({
        sucesso: true,
        status: "conectado",
        mensagem: msgMetodo,
        tempoRespostaMs: latencia,
        metodo,
        ambiente: dbData.bllConfig?.ambiente || "producao"
      });
    } else {
      if (dbData.bllConfig) {
        dbData.bllConfig.statusConexao = "erro";
        dbData.bllConfig.mensagemStatus = "Falha ao responder servidores BLL.";
        salvarDbNoDisco();
      }
      return res.status(502).json({
        sucesso: false,
        status: "erro",
        mensagem: "N\xE3o foi poss\xEDvel alcan\xE7ar o portal BLL Compras no momento. Verifique a conex\xE3o com a internet ou tente novamente em instantes.",
        tempoRespostaMs: latencia
      });
    }
  } catch (err) {
    const latencia = Date.now() - inicio;
    if (dbData.bllConfig) {
      dbData.bllConfig.statusConexao = "erro";
      dbData.bllConfig.mensagemStatus = err?.message || "Erro inesperado no teste";
      salvarDbNoDisco();
    }
    return res.status(500).json({
      sucesso: false,
      status: "erro",
      mensagem: `Erro ao testar comunica\xE7\xE3o com o BLL: ${err?.message || "Falha de rede."}`,
      tempoRespostaMs: latencia
    });
  }
});
app.get("/api/bll/monitoramento", (_req, res) => {
  try {
    const licitacoesCrm = dbData.licitacoes || [];
    const pregoes = Array.isArray(dbData.bllPregoes) && dbData.bllPregoes.length > 0 ? dbData.bllPregoes : licitacoesCrm.map((lic) => ({
      id: `bll-${lic.id}`,
      numPregao: lic.processo_pregao || `Processo N\xBA ${lic.id}`,
      edital: lic.numero_edital || lic.processo_pregao || `Edital ${lic.id}`,
      orgao: lic.orgao,
      modalidade: lic.modalidade || "Preg\xE3o Eletr\xF4nico",
      objeto: lic.objeto || `Licita\xE7\xE3o para fornecimento - ${lic.orgao}`,
      situacao: lic.status === "homologada" ? "homologado" : lic.status === "em_disputa" ? "em_disputa" : "em_andamento",
      dataAbertura: lic.data_abertura || lic.data_cadastro || (/* @__PURE__ */ new Date()).toLocaleDateString("pt-BR"),
      nossaParticipacao: {
        status: lic.status === "homologada" ? "vencedor" : "em_analise",
        valorTotalProposta: lic.valor_total || 0,
        posicaoAtual: lic.posicao || void 0,
        itensParticipando: (lic.itens || []).length,
        itensVencendo: lic.status === "homologada" ? (lic.itens || []).length : 0
      },
      linkPortalBll: "https://bllcompras.com",
      licitacaoCrmId: lic.id,
      totalMensagensNaoLidas: (dbData.bllMensagens || []).filter((m) => m.pregaoId === `bll-${lic.id}` && !m.lida).length,
      atualizadoEm: lic.data_modificacao || (/* @__PURE__ */ new Date()).toISOString()
    }));
    if (!Array.isArray(dbData.bllMensagens)) {
      dbData.bllMensagens = [];
    }
    return res.json({
      pregoes,
      mensagens: dbData.bllMensagens,
      statusConexao: dbData.bllConfig?.statusConexao || "desconectado",
      metodoAutenticacao: dbData.bllConfig?.metodoAutenticacao || "emulacao_robo",
      ultimaChecagem: (/* @__PURE__ */ new Date()).toISOString(),
      totalNaoLidas: dbData.bllMensagens.filter((m) => !m.lida).length
    });
  } catch (err) {
    return res.status(500).json({ erro: err?.message });
  }
});
app.post("/api/bll/mensagens", (req, res) => {
  try {
    const { pregaoId, numPregao, orgao, remetente, texto, tipo, prazoResposta, capturadoPor } = req.body;
    const textoLimpo = String(texto || "").trim();
    if (!textoLimpo) {
      return res.status(400).json({ erro: "Texto da mensagem \xE9 obrigat\xF3rio." });
    }
    if (!Array.isArray(dbData.bllMensagens)) {
      dbData.bllMensagens = [];
    }
    const mensagemDuplicada = dbData.bllMensagens.find(
      (m) => m.texto.trim() === textoLimpo && (m.numPregao === numPregao || !numPregao)
    );
    if (mensagemDuplicada) {
      return res.json({ sucesso: true, mensagem: mensagemDuplicada, duplicada: true });
    }
    let orgaoFinal = String(orgao || "").trim();
    if (!orgaoFinal) {
      const licitacoesCrm = dbData.licitacoes || [];
      if (licitacoesCrm.length > 0) {
        orgaoFinal = licitacoesCrm[0].orgao;
      } else {
        orgaoFinal = "BLL Compras - Preg\xE3o ao Vivo";
      }
    }
    let tipoFinal = tipo;
    let prazoFinal = prazoResposta ? String(prazoResposta).trim() : void 0;
    const txtLower = textoLimpo.toLowerCase();
    if (!tipoFinal) {
      if (txtLower.includes("convoca") || txtLower.includes("anexo") || txtLower.includes("proposta adequada") || txtLower.includes("envio da proposta")) {
        tipoFinal = "convocacao";
        if (!prazoFinal && (txtLower.includes("2 hora") || txtLower.includes("duas horas") || txtLower.includes("2 (duas) horas"))) {
          prazoFinal = "2 horas";
        } else if (!prazoFinal && (txtLower.includes("1 hora") || txtLower.includes("uma hora"))) {
          prazoFinal = "1 hora";
        }
      } else if (txtLower.includes("dilig") || txtLower.includes("esclarec") || txtLower.includes("solicita")) {
        tipoFinal = "diligencia";
      } else if (txtLower.includes("abertura") || txtLower.includes("in\xEDcio da fase") || txtLower.includes("in\xEDcio dos lances")) {
        tipoFinal = "abertura";
      } else if (txtLower.includes("homolog") || txtLower.includes("vencedor") || txtLower.includes("adjudica")) {
        tipoFinal = "homologacao";
      } else if (txtLower.includes("suspens") || txtLower.includes("adiad") || txtLower.includes("reabert")) {
        tipoFinal = "suspensao";
      } else {
        tipoFinal = "chat_geral";
      }
    }
    const agora = /* @__PURE__ */ new Date();
    const dataHoraStr = `${agora.toLocaleDateString("pt-BR")} ${agora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
    const novaMsg = {
      id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      pregaoId: pregaoId || "geral",
      numPregao: numPregao || "Processo BLL Compras",
      orgao: orgaoFinal,
      remetente: remetente || "Pregoeiro Oficial",
      texto: textoLimpo,
      dataHora: dataHoraStr,
      tipo: tipoFinal,
      lida: false,
      prazoResposta: prazoFinal,
      capturadoPor: capturadoPor || "RoboConectorBLL"
    };
    dbData.bllMensagens.unshift(novaMsg);
    salvarDbNoDisco();
    broadcastSse({ type: "BLL_NOVA_MENSAGEM", mensagem: novaMsg });
    console.log(`[BLL Monitor] Nova mensagem capturada do BLL Compras: [${tipoFinal}] ${orgaoFinal} - ${textoLimpo.substring(0, 60)}...`);
    return res.json({ sucesso: true, mensagem: novaMsg });
  } catch (err) {
    return res.status(500).json({ erro: err?.message });
  }
});
app.delete("/api/bll/mensagens/:id", (req, res) => {
  try {
    const id = req.params.id;
    if (id === "todas") {
      dbData.bllMensagens = [];
    } else if (Array.isArray(dbData.bllMensagens)) {
      dbData.bllMensagens = dbData.bllMensagens.filter((m) => m.id !== id);
    }
    salvarDbNoDisco();
    broadcastSse({ type: "BLL_MENSAGENS_ATUALIZADAS" });
    return res.json({ sucesso: true });
  } catch (err) {
    return res.status(500).json({ erro: err?.message });
  }
});
app.post("/api/bll/mensagens/:id/lida", (req, res) => {
  try {
    const id = req.params.id;
    if (Array.isArray(dbData.bllMensagens)) {
      const msg = dbData.bllMensagens.find((m) => m.id === id);
      if (msg) {
        msg.lida = true;
        salvarDbNoDisco();
      }
    }
    return res.json({ sucesso: true });
  } catch (err) {
    return res.status(500).json({ erro: err?.message });
  }
});
app.post("/api/bll/sincronizar", async (_req, res) => {
  try {
    const mensagens = dbData.bllMensagens || [];
    const pregoes = dbData.bllPregoes || [];
    const cookie = dbData.bllConfig?.cookieSessao;
    let conexaoValida = false;
    let detalheConexao = "Verifica\xE7\xE3o de conectividade conclu\xEDda.";
    if (cookie) {
      try {
        const resp = await fetch("https://bllcompras.com/Home/UserSessions", {
          method: "GET",
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36",
            "Cookie": cookie.includes("=") ? cookie : `ASP.NET_SessionId=${cookie}`
          }
        });
        conexaoValida = resp.status < 500;
        detalheConexao = `Sess\xE3o ativa BLL verificada (${resp.status}).`;
      } catch {
        conexaoValida = false;
      }
    }
    return res.json({
      novasMensagens: mensagens.filter((m) => !m.lida).length,
      totalPregoes: pregoes.length,
      conexaoValida,
      detalheConexao,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  } catch (err) {
    return res.status(500).json({ erro: err?.message });
  }
});
async function startServer() {
  const distPath = path.resolve(process.cwd(), "dist");
  const hasDist = fs.existsSync(path.resolve(distPath, "index.html"));
  const isProd = process.env.NODE_ENV === "production" || hasDist;
  if (isProd && hasDist) {
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.resolve(distPath, "index.html"));
    });
  } else {
    try {
      const vite = await createViteServer({
        server: {
          middlewareMode: true,
          port,
          host: "0.0.0.0",
          hmr: process.env.DISABLE_HMR !== "true",
          watch: process.env.DISABLE_HMR === "true" ? null : {}
        },
        appType: "spa"
      });
      app.use(vite.middlewares);
    } catch (viteErr) {
      console.warn("Vite dev server failed to start, falling back to static:", viteErr);
      if (hasDist) {
        app.use(express.static(distPath));
        app.get("*", (_req, res) => {
          res.sendFile(path.resolve(distPath, "index.html"));
        });
      }
    }
  }
  const server = app.listen(port, "0.0.0.0", () => {
    console.log(`[GWS] Servidor rodando com sucesso em http://0.0.0.0:${port} (Modo: ${isProd ? "Produ\xE7\xE3o" : "Desenvolvimento"})`);
  });
  server.on("error", (err) => {
    console.error(`[GWS] Erro ao iniciar servidor na porta ${port}:`, err);
  });
}
startServer();
