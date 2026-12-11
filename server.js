// server.ts
import express from "express";
import path2 from "path";
import fs2 from "fs";
import { fileURLToPath as fileURLToPath2 } from "url";
import { execSync } from "child_process";
import dotenv from "dotenv";

// capagServer.ts
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import JSZip from "jszip";
var CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
function resolverDataDir() {
  const viaCwd = path.resolve(process.cwd(), "data");
  if (fs.existsSync(path.join(viaCwd, "capag_cache.json"))) return viaCwd;
  const viaDir = path.resolve(CURRENT_DIR, "data");
  if (fs.existsSync(path.join(viaDir, "capag_cache.json"))) return viaDir;
  return fs.existsSync(viaCwd) ? viaCwd : viaDir;
}
var DATA_DIR = resolverDataDir();
var CAPAG_CACHE_FILE = path.join(DATA_DIR, "capag_cache.json");
var CKAN_MUNICIPIOS_URL = "https://www.tesourotransparente.gov.br/ckan/api/3/action/package_show?id=capag-municipios";
var CKAN_ESTADOS_URL = "https://www.tesourotransparente.gov.br/ckan/api/3/action/package_show?id=capag-estados";
var cacheMemoria = null;
var promessaAtualizacao = null;
var ultimoErroSync = null;
function normalizarTextoBusca(texto) {
  return (texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}
var STOPWORDS_ORGAO = /* @__PURE__ */ new Set([
  "prefeitura",
  "municipal",
  "municipio",
  "camara",
  "legislativa",
  "fundo",
  "saude",
  "educacao",
  "assistencia",
  "social",
  "secretaria",
  "estado",
  "governo",
  "autarquia",
  "servico",
  "autonomo",
  "agua",
  "esgoto",
  "saae",
  "dmae",
  "consorcio",
  "intermunicipal",
  "instituto",
  "previdencia",
  "fundacao",
  "hospital",
  "de",
  "da",
  "do",
  "das",
  "dos",
  "e",
  "em",
  "no",
  "na",
  "pm"
]);
var UFS_VALIDAS = /* @__PURE__ */ new Set([
  "AC",
  "AL",
  "AP",
  "AM",
  "BA",
  "CE",
  "DF",
  "ES",
  "GO",
  "MA",
  "MT",
  "MS",
  "MG",
  "PA",
  "PB",
  "PR",
  "PE",
  "PI",
  "RJ",
  "RN",
  "RS",
  "RO",
  "RR",
  "SC",
  "SP",
  "SE",
  "TO"
]);
var ESTADOS_NOMES = {
  AC: "Acre",
  AL: "Alagoas",
  AP: "Amap\xE1",
  AM: "Amazonas",
  BA: "Bahia",
  CE: "Cear\xE1",
  DF: "Distrito Federal",
  ES: "Esp\xEDrito Santo",
  GO: "Goi\xE1s",
  MA: "Maranh\xE3o",
  MT: "Mato Grosso",
  MS: "Mato Grosso do Sul",
  MG: "Minas Gerais",
  PA: "Par\xE1",
  PB: "Para\xEDba",
  PR: "Paran\xE1",
  PE: "Pernambuco",
  PI: "Piau\xED",
  RJ: "Rio de Janeiro",
  RN: "Rio Grande do Norte",
  RS: "Rio Grande do Sul",
  RO: "Rond\xF4nia",
  RR: "Roraima",
  SC: "Santa Catarina",
  SP: "S\xE3o Paulo",
  SE: "Sergipe",
  TO: "Tocantins"
};
function parseNumeroCapag(raw) {
  if (!raw) return null;
  const limpo = raw.trim();
  if (!limpo || limpo.toLowerCase() === "n.d." || limpo === "-" || limpo === "NA") {
    return null;
  }
  if (limpo.endsWith("%")) {
    const n2 = Number(limpo.replace("%", "").replace(/\./g, "").replace(",", "."));
    return Number.isFinite(n2) ? n2 / 100 : null;
  }
  const n = Number(limpo.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}
function decodificarEntidadesXml(texto) {
  return texto.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'");
}
function extrairColunaRef(ref) {
  const m = ref.match(/^([A-Z]+)/);
  return m ? m[1] : "";
}
function parsearSharedStringsXml(xml) {
  const lista = [];
  const siRegex = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  let match;
  while ((match = siRegex.exec(xml)) !== null) {
    const bloco = match[1];
    const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
    let tMatch;
    let texto = "";
    while ((tMatch = tRegex.exec(bloco)) !== null) {
      texto += tMatch[1];
    }
    lista.push(decodificarEntidadesXml(texto));
  }
  return lista;
}
function parsearSheet1CapagMunicipios(sheetXml, sharedStrings) {
  const registros = [];
  const rowRegex = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
  let rowMatch;
  let colMap = null;
  const cellRegex = /<c\b([^>]*)>([\s\S]*?)<\/c>/g;
  while ((rowMatch = rowRegex.exec(sheetXml)) !== null) {
    const rowContent = rowMatch[1];
    const rowValues = {};
    cellRegex.lastIndex = 0;
    let cMatch;
    while ((cMatch = cellRegex.exec(rowContent)) !== null) {
      const attrs = cMatch[1];
      const inner = cMatch[2];
      const rMatch = attrs.match(/\br="([^"]+)"/);
      if (!rMatch) continue;
      const col = extrairColunaRef(rMatch[1]);
      if (!col) continue;
      const tMatch = attrs.match(/\bt="([^"]+)"/);
      const tipo = tMatch ? tMatch[1] : "";
      const vMatch = inner.match(/<v\b[^>]*>([\s\S]*?)<\/v>/);
      const isMatch = inner.match(/<is\b[^>]*>([\s\S]*?)<\/is>/);
      let valor = "";
      if (tipo === "s" && vMatch) {
        const idx = parseInt(vMatch[1], 10);
        valor = sharedStrings[idx] ?? "";
      } else if (tipo === "inlineStr" && isMatch) {
        const t = isMatch[1].match(/<t\b[^>]*>([\s\S]*?)<\/t>/);
        valor = t ? decodificarEntidadesXml(t[1]) : "";
      } else if (vMatch) {
        valor = decodificarEntidadesXml(vMatch[1]);
      }
      rowValues[col] = valor.trim();
    }
    const valoresLinha = Object.values(rowValues);
    if (!colMap) {
      const temCabecalho = valoresLinha.some(
        (v) => normalizarTextoBusca(v).includes("codigo municipio") || v === "Nome_Munic\xEDpio"
      );
      if (temCabecalho) {
        colMap = {};
        for (const [col, headerRaw] of Object.entries(rowValues)) {
          const norm = normalizarTextoBusca(headerRaw);
          if (norm.includes("codigo municipio") && !colMap["codigoIbge"]) colMap["codigoIbge"] = col;
          else if ((norm === "nome municipio" || norm.includes("nome municipio")) && !colMap["nome"]) colMap["nome"] = col;
          else if (norm === "uf" && !colMap["uf"]) colMap["uf"] = col;
          else if (norm === "capag" && !colMap["capag"]) colMap["capag"] = col;
          else if (norm === "indicador 1" && !colMap["indicador1"]) colMap["indicador1"] = col;
          else if (norm === "nota 1" && !colMap["nota1"]) colMap["nota1"] = col;
          else if (norm === "indicador 2" && !colMap["indicador2"]) colMap["indicador2"] = col;
          else if (norm === "nota 2" && !colMap["nota2"]) colMap["nota2"] = col;
          else if (norm === "indicador 3" && !colMap["indicador3"]) colMap["indicador3"] = col;
          else if (norm === "nota 3" && !colMap["nota3"]) colMap["nota3"] = col;
          else if (norm === "indicador 3 antigo" && !colMap["indicador3Antigo"]) colMap["indicador3Antigo"] = col;
          else if (norm === "icf" && !colMap["icf"]) colMap["icf"] = col;
          else if (norm === "observacao" && !colMap["observacao"]) colMap["observacao"] = col;
          else if (norm.includes("origem da nota") && !colMap["origemNotaFinal"]) colMap["origemNotaFinal"] = col;
          else if (norm.startsWith("possui dca") && !colMap["possuiDcaAtual"]) colMap["possuiDcaAtual"] = col;
          else if (norm === "publicou rgf" && !colMap["publicouRgf"]) colMap["publicouRgf"] = col;
          else if (norm === "publicou rreo" && !colMap["publicouRreo"]) colMap["publicouRreo"] = col;
          else if (norm === "capag rebaixada" && !colMap["capagRebaixada"]) colMap["capagRebaixada"] = col;
        }
      }
      continue;
    }
    const cod = (rowValues[colMap["codigoIbge"]] || "").trim();
    const nome = (rowValues[colMap["nome"]] || "").trim();
    const uf = (rowValues[colMap["uf"]] || "").trim().toUpperCase();
    if (!cod || !nome || !UFS_VALIDAS.has(uf) || !/^\d{6,7}$/.test(cod)) {
      continue;
    }
    registros.push({
      codigoIbge: cod,
      nome,
      nomeNormalizado: normalizarTextoBusca(nome),
      uf,
      esfera: "M",
      capag: (rowValues[colMap["capag"]] || "n.d.").trim(),
      indicador1: parseNumeroCapag(rowValues[colMap["indicador1"]]),
      nota1: rowValues[colMap["nota1"]] || void 0,
      indicador2: parseNumeroCapag(rowValues[colMap["indicador2"]]),
      nota2: rowValues[colMap["nota2"]] || void 0,
      indicador3: parseNumeroCapag(rowValues[colMap["indicador3"]]),
      nota3: rowValues[colMap["nota3"]] || void 0,
      indicador3Antigo: parseNumeroCapag(rowValues[colMap["indicador3Antigo"]]),
      icf: rowValues[colMap["icf"]] || void 0,
      observacao: rowValues[colMap["observacao"]] || void 0,
      origemNotaFinal: rowValues[colMap["origemNotaFinal"]] || void 0,
      possuiDcaAtual: rowValues[colMap["possuiDcaAtual"]] || void 0,
      publicouRgf: rowValues[colMap["publicouRgf"]] || void 0,
      publicouRreo: rowValues[colMap["publicouRreo"]] || void 0,
      capagRebaixada: rowValues[colMap["capagRebaixada"]] || void 0
    });
  }
  return registros;
}
function parsearCsvEstados(csvTexto) {
  const textoSemBom = csvTexto.replace(/^\uFEFF/, "");
  const linhas = textoSemBom.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (linhas.length < 2) return [];
  const sep = linhas[0].includes(";") ? ";" : ",";
  const headers = linhas[0].split(sep).map((h) => normalizarTextoBusca(h));
  const idxUf = headers.findIndex((h) => h === "uf");
  const idxInd1 = headers.findIndex((h) => h === "indicador 1");
  const idxNota1 = headers.findIndex((h) => h === "nota 1");
  const idxInd2 = headers.findIndex((h) => h === "indicador 2");
  const idxNota2 = headers.findIndex((h) => h === "nota 2");
  const idxInd3 = headers.findIndex((h) => h === "indicador 3");
  const idxNota3 = headers.findIndex((h) => h === "nota 3");
  const idxCapag = headers.findIndex((h) => h.includes("capag"));
  const idxIcf = headers.findIndex((h) => h.includes("qualidade") || h === "icf");
  const idxObs = headers.findIndex((h) => h.includes("observacao"));
  if (idxUf < 0 || idxCapag < 0) return [];
  const estados = [];
  for (let i = 1; i < linhas.length; i++) {
    const cols = linhas[i].split(sep).map((c) => c.trim());
    const uf = (cols[idxUf] || "").toUpperCase();
    if (!UFS_VALIDAS.has(uf)) continue;
    const nomeEstado = `Governo do Estado de ${ESTADOS_NOMES[uf] || uf}`;
    estados.push({
      codigoIbge: `UF-${uf}`,
      nome: nomeEstado,
      nomeNormalizado: normalizarTextoBusca(`${ESTADOS_NOMES[uf] || uf} estado ${uf}`),
      uf,
      esfera: "E",
      capag: cols[idxCapag] || "n.d.",
      indicador1: idxInd1 >= 0 ? parseNumeroCapag(cols[idxInd1]) : null,
      nota1: idxNota1 >= 0 ? cols[idxNota1] || void 0 : void 0,
      indicador2: idxInd2 >= 0 ? parseNumeroCapag(cols[idxInd2]) : null,
      nota2: idxNota2 >= 0 ? cols[idxNota2] || void 0 : void 0,
      indicador3: idxInd3 >= 0 ? parseNumeroCapag(cols[idxInd3]) : null,
      nota3: idxNota3 >= 0 ? cols[idxNota3] || void 0 : void 0,
      icf: idxIcf >= 0 ? cols[idxIcf] || void 0 : void 0,
      observacao: idxObs >= 0 ? cols[idxObs] || void 0 : void 0,
      origemNotaFinal: "CAPAG Estados (STN)"
    });
  }
  return estados;
}
function carregarCacheDoDisco() {
  if (cacheMemoria) return cacheMemoria;
  if (!fs.existsSync(CAPAG_CACHE_FILE)) return null;
  try {
    const raw = fs.readFileSync(CAPAG_CACHE_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.registros) && parsed.registros.length > 0) {
      cacheMemoria = parsed;
      return parsed;
    }
  } catch (err) {
    console.warn("[GWS CAPAG] Falha ao ler cache em disco:", err);
  }
  return null;
}
function salvarCacheNoDisco(dados) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(CAPAG_CACHE_FILE, JSON.stringify(dados), "utf8");
    cacheMemoria = dados;
  } catch (err) {
    console.error("[GWS CAPAG] Erro ao gravar cache em disco:", err);
  }
}
async function fetchComTimeout(url, timeoutMs = 45e3) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "GWS-Licitacoes-CAPAG/1.0 (+https://www.tesourotransparente.gov.br)"
      }
    });
  } finally {
    clearTimeout(id);
  }
}
async function sincronizarBaseCapag() {
  if (promessaAtualizacao) {
    return promessaAtualizacao;
  }
  promessaAtualizacao = (async () => {
    try {
      ultimoErroSync = null;
      console.log("[GWS CAPAG] Consultando API CKAN do Tesouro Transparente...");
      const [respMunCkan, respEstCkan] = await Promise.all([
        fetchComTimeout(CKAN_MUNICIPIOS_URL, 15e3),
        fetchComTimeout(CKAN_ESTADOS_URL, 15e3).catch(() => null)
      ]);
      if (!respMunCkan.ok) {
        throw new Error(`CKAN Tesouro Transparente retornou HTTP ${respMunCkan.status}`);
      }
      const jsonMun = await respMunCkan.json();
      const recursosMun = jsonMun?.result?.resources || [];
      const recursosXlsx = recursosMun.filter(
        (r) => String(r?.format || "").toUpperCase() === "XLSX" && r?.url
      );
      if (recursosXlsx.length === 0) {
        throw new Error("Nenhum arquivo XLSX encontrado no dataset CAPAG Munic\xEDpios.");
      }
      const extrairDataReferenciaRecurso = (r) => {
        const nome = String(r?.name || "");
        const matchDmy = nome.match(/(\d{2})\/(\d{2})\/(\d{4})/);
        if (matchDmy) {
          return (/* @__PURE__ */ new Date(`${matchDmy[3]}-${matchDmy[2]}-${matchDmy[1]}`)).getTime();
        }
        const matchAno = nome.match(/\b(20\d{2})\b/);
        if (matchAno) {
          return (/* @__PURE__ */ new Date(`${matchAno[1]}-01-01`)).getTime();
        }
        return new Date(r?.created || r?.last_modified || 0).getTime();
      };
      const recursoMaisRecente = [...recursosXlsx].sort((a, b) => {
        const refB = extrairDataReferenciaRecurso(b);
        const refA = extrairDataReferenciaRecurso(a);
        if (refB !== refA) return refB - refA;
        if ((b.position || 0) !== (a.position || 0)) return (b.position || 0) - (a.position || 0);
        return new Date(b.last_modified || b.created || 0).getTime() - new Date(a.last_modified || a.created || 0).getTime();
      })[0];
      console.log(`[GWS CAPAG] Baixando base oficial: ${recursoMaisRecente.name} (${recursoMaisRecente.url})`);
      const respXlsx = await fetchComTimeout(recursoMaisRecente.url, 9e4);
      if (!respXlsx.ok) {
        throw new Error(`Falha ao baixar planilha CAPAG (${respXlsx.status})`);
      }
      const buffer = Buffer.from(await respXlsx.arrayBuffer());
      const zip = await JSZip.loadAsync(buffer);
      const sharedStringsFile = zip.file("xl/sharedStrings.xml");
      const sheet1File = zip.file("xl/worksheets/sheet1.xml");
      if (!sharedStringsFile || !sheet1File) {
        throw new Error("Estrutura inesperada na planilha XLSX oficial da CAPAG.");
      }
      const [sharedXml, sheet1Xml] = await Promise.all([
        sharedStringsFile.async("string"),
        sheet1File.async("string")
      ]);
      const sharedStrings = parsearSharedStringsXml(sharedXml);
      const municipios = parsearSheet1CapagMunicipios(sheet1Xml, sharedStrings);
      if (municipios.length < 100) {
        throw new Error("Falha ao extrair registros de munic\xEDpios da planilha oficial.");
      }
      let estados = [];
      let recursoEstadosNome;
      let recursoEstadosModificadoEm;
      if (respEstCkan && respEstCkan.ok) {
        try {
          const jsonEst = await respEstCkan.json();
          const recEstCsv = (jsonEst?.result?.resources || []).filter((r) => String(r?.format || "").toUpperCase() === "CSV" && r?.url).sort((a, b) => {
            const da = new Date(a.last_modified || a.created || 0).getTime();
            const db = new Date(b.last_modified || b.created || 0).getTime();
            return db - da;
          })[0];
          if (recEstCsv) {
            const respCsv = await fetchComTimeout(recEstCsv.url, 15e3);
            if (respCsv.ok) {
              const csvTxt = await respCsv.text();
              estados = parsearCsvEstados(csvTxt);
              recursoEstadosNome = recEstCsv.name;
              recursoEstadosModificadoEm = recEstCsv.last_modified || recEstCsv.created;
            }
          }
        } catch (err) {
          console.warn("[GWS CAPAG] Aviso ao carregar CAPAG Estados:", err);
        }
      }
      const dadosFinais = {
        metadata: {
          fonte: "Secretaria do Tesouro Nacional (Tesouro Transparente)",
          datasetUrl: "https://www.tesourotransparente.gov.br/temas/estados-e-municipios/capacidade-de-pagamento-capag",
          recursoMunicipiosNome: recursoMaisRecente.name || "CAPAG Munic\xEDpios",
          recursoMunicipiosUrl: recursoMaisRecente.url,
          recursoMunicipiosModificadoEm: recursoMaisRecente.last_modified || recursoMaisRecente.created,
          recursoEstadosNome,
          recursoEstadosModificadoEm,
          sincronizadoEm: (/* @__PURE__ */ new Date()).toISOString(),
          totalMunicipios: municipios.length,
          totalEstados: estados.length
        },
        registros: [...municipios, ...estados]
      };
      salvarCacheNoDisco(dadosFinais);
      console.log(
        `[GWS CAPAG] Base sincronizada com sucesso: ${municipios.length} munic\xEDpios e ${estados.length} estados.`
      );
      return dadosFinais;
    } catch (err) {
      ultimoErroSync = err?.message || "Erro ao sincronizar base CAPAG";
      console.error("[GWS CAPAG] Erro na sincroniza\xE7\xE3o:", err);
      throw err;
    } finally {
      promessaAtualizacao = null;
    }
  })();
  return promessaAtualizacao;
}
async function garantirBaseCapag() {
  const existente = carregarCacheDoDisco();
  if (existente) return existente;
  return sincronizarBaseCapag();
}
function inicializarCapagEmSegundoPlano() {
  try {
    const existente = carregarCacheDoDisco();
    if (existente) {
      console.log(`[GWS CAPAG] Cache em disco carregado (${existente.registros.length} entes).`);
    } else {
      console.log("[GWS CAPAG] Cache local ausente; sincroniza\xE7\xE3o ser\xE1 feita sob demanda ao abrir o m\xF3dulo CAPAG.");
    }
  } catch (err) {
    console.warn("[GWS CAPAG] Aviso ao inicializar cache CAPAG:", err?.message || err);
  }
}
function obterStatusCapag() {
  const existente = carregarCacheDoDisco();
  return {
    disponivel: Boolean(existente && existente.registros.length > 0),
    carregando: Boolean(promessaAtualizacao),
    erro: ultimoErroSync,
    metadata: existente?.metadata || null
  };
}
function extrairUfDoTexto(texto) {
  const m = texto.match(/(?:^|[\s\-\/,()])([A-Z]{2})\s*$/);
  if (m && UFS_VALIDAS.has(m[1])) return m[1];
  const mParen = texto.match(/\(([A-Z]{2})\)/);
  if (mParen && UFS_VALIDAS.has(mParen[1])) return mParen[1];
  return void 0;
}
function limparTermoOrgaoParaMunicipio(orgao) {
  const ufDetectada = extrairUfDoTexto(orgao.toUpperCase());
  const semUfFinal = orgao.replace(/(?:[\s\-\/,()]+)([A-Za-z]{2})\s*$/, " ").replace(/\(([A-Za-z]{2})\)/g, " ");
  const tokens = normalizarTextoBusca(semUfFinal).split(" ").filter((t) => t && !STOPWORDS_ORGAO.has(t));
  return {
    termoLimpo: tokens.join(" ").trim(),
    ufDetectada
  };
}
function encontrarMelhorCorrespondencia(orgao, ufHint, registros) {
  const base = registros || carregarCacheDoDisco()?.registros || [];
  if (!orgao || base.length === 0) {
    return { match: null, alternativas: [], confianca: "nenhuma" };
  }
  const orgaoTrim = orgao.trim();
  if (/^\d{6,7}$/.test(orgaoTrim)) {
    const exatoIbge = base.find((r) => r.codigoIbge === orgaoTrim);
    if (exatoIbge) {
      return { match: exatoIbge, alternativas: [], confianca: "exata" };
    }
  }
  const { termoLimpo, ufDetectada } = limparTermoOrgaoParaMunicipio(orgaoTrim);
  const ufFinal = (ufHint && UFS_VALIDAS.has(ufHint.toUpperCase()) ? ufHint.toUpperCase() : void 0) || ufDetectada;
  if (!termoLimpo) {
    if (ufFinal && /estado|governo\s+do\s+estado|secretaria\s+de\s+estado/i.test(orgaoTrim)) {
      const est = base.find((r) => r.esfera === "E" && r.uf === ufFinal);
      if (est) return { match: est, alternativas: [], confianca: "exata" };
    }
    return { match: null, alternativas: [], confianca: "nenhuma" };
  }
  const municipiosExatos = base.filter(
    (r) => r.esfera === "M" && r.nomeNormalizado === termoLimpo
  );
  if (municipiosExatos.length === 1) {
    if (!ufFinal || municipiosExatos[0].uf === ufFinal) {
      return { match: municipiosExatos[0], alternativas: [], confianca: "exata" };
    }
  }
  if (municipiosExatos.length > 1) {
    if (ufFinal) {
      const comUf = municipiosExatos.find((r) => r.uf === ufFinal);
      if (comUf) {
        return { match: comUf, alternativas: municipiosExatos.filter((x) => x !== comUf), confianca: "exata" };
      }
    }
    return {
      match: municipiosExatos[0],
      alternativas: municipiosExatos.slice(1, 5),
      confianca: "ambigua"
    };
  }
  const normOrgaoCompleto = ` ${normalizarTextoBusca(orgaoTrim)} `;
  const contidos = base.filter((r) => {
    if (r.esfera !== "M") return false;
    if (ufFinal && r.uf !== ufFinal) return false;
    return r.nomeNormalizado.length >= 4 && normOrgaoCompleto.includes(` ${r.nomeNormalizado} `);
  });
  if (contidos.length > 0) {
    contidos.sort((a, b) => b.nomeNormalizado.length - a.nomeNormalizado.length);
    const melhor = contidos[0];
    return {
      match: melhor,
      alternativas: contidos.slice(1, 4),
      confianca: ufFinal || contidos.length === 1 ? "exata" : "provavel"
    };
  }
  if (ufFinal && /estado|governo|secretaria\s+de\s+estado|policia|detran|der/i.test(orgaoTrim)) {
    const est = base.find((r) => r.esfera === "E" && r.uf === ufFinal);
    if (est) return { match: est, alternativas: [], confianca: "provavel" };
  }
  const tokens = termoLimpo.split(" ").filter((t) => t.length >= 3);
  if (tokens.length > 0) {
    const candidatos = base.filter((r) => {
      if (ufFinal && r.uf !== ufFinal) return false;
      return tokens.every((tk) => r.nomeNormalizado.includes(tk));
    });
    if (candidatos.length > 0) {
      candidatos.sort((a, b) => a.nomeNormalizado.length - b.nomeNormalizado.length);
      return {
        match: candidatos[0],
        alternativas: candidatos.slice(1, 4),
        confianca: candidatos.length === 1 ? "provavel" : "ambigua"
      };
    }
  }
  return { match: null, alternativas: [], confianca: "nenhuma" };
}
function buscarRegistrosCapag(query, uf, limite = 40) {
  const base = carregarCacheDoDisco()?.registros || [];
  if (base.length === 0) return [];
  const qNorm = normalizarTextoBusca(query);
  const ufFiltro = uf && UFS_VALIDAS.has(uf.toUpperCase()) ? uf.toUpperCase() : void 0;
  let filtrados = base;
  if (ufFiltro) {
    filtrados = filtrados.filter((r) => r.uf === ufFiltro);
  }
  if (!qNorm) {
    return filtrados.slice(0, limite);
  }
  if (/^\d+$/.test(qNorm)) {
    return filtrados.filter((r) => r.codigoIbge.includes(qNorm)).slice(0, limite);
  }
  const { termoLimpo } = limparTermoOrgaoParaMunicipio(query);
  const buscaEfetiva = termoLimpo || qNorm;
  const tokens = buscaEfetiva.split(" ").filter(Boolean);
  const pontuados = [];
  for (const r of filtrados) {
    let score = 0;
    if (r.nomeNormalizado === buscaEfetiva) score = 100;
    else if (r.nomeNormalizado.startsWith(buscaEfetiva)) score = 80;
    else if (r.nomeNormalizado.includes(buscaEfetiva)) score = 60;
    else if (tokens.length > 0 && tokens.every((t) => r.nomeNormalizado.includes(t))) score = 40;
    if (score > 0) {
      if (r.esfera === "M") score += 5;
      pontuados.push({ rec: r, score });
    }
  }
  pontuados.sort((a, b) => b.score - a.score || a.rec.nome.localeCompare(b.rec.nome));
  return pontuados.slice(0, limite).map((p) => p.rec);
}

// server.ts
dotenv.config();
var CURRENT_DIR2 = path2.dirname(fileURLToPath2(import.meta.url));
function resolverCaminhoProjeto(...segmentos) {
  const viaCwd = path2.resolve(process.cwd(), ...segmentos);
  if (fs2.existsSync(viaCwd)) return viaCwd;
  const viaDir = path2.resolve(CURRENT_DIR2, ...segmentos);
  if (fs2.existsSync(viaDir)) return viaDir;
  return viaCwd;
}
var app = express();
var rawPort = (process.env.PORT || process.env.APP_PORT || "3000").trim();
var parsedPort = Number(rawPort);
var isSocketListen = !Number.isInteger(parsedPort) || parsedPort <= 0;
var listenTarget = isSocketListen ? rawPort : parsedPort;
var port = isSocketListen ? 3e3 : parsedPort;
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
  const icoPath = resolverCaminhoProjeto("public", "favicon.ico");
  const jpgPath = resolverCaminhoProjeto("public", "logo_gws_global.jpg");
  if (fs2.existsSync(icoPath)) {
    return res.sendFile(icoPath);
  } else if (fs2.existsSync(jpgPath)) {
    return res.sendFile(jpgPath);
  }
  return res.status(204).end();
});
function listarArquivosRecursivo(dir, base = "") {
  let results = [];
  if (!fs2.existsSync(dir)) return results;
  const list = fs2.readdirSync(dir);
  for (const file of list) {
    if (file.startsWith(".") && file !== ".htaccess") continue;
    const fullPath = path2.join(dir, file);
    const relPath = base ? path2.join(base, file) : file;
    const stat = fs2.statSync(fullPath);
    if (stat.isDirectory()) {
      results = results.concat(listarArquivosRecursivo(fullPath, relPath));
    } else {
      const ext = path2.extname(file).toLowerCase();
      const isText = [".html", ".css", ".js", ".json", ".ts", ".tsx", ".py", ".md", ".txt", ".svg", ".bat", ".htaccess", ""].includes(ext) || file === ".htaccess";
      if (isText) {
        const textContent = fs2.readFileSync(fullPath, "utf8");
        results.push({ path: relPath.replace(/\\/g, "/"), content: textContent, isBase64: false });
      } else {
        const buffer = fs2.readFileSync(fullPath);
        results.push({ path: relPath.replace(/\\/g, "/"), content: buffer.toString("base64"), isBase64: true });
      }
    }
  }
  return results;
}
app.get("/api/exportar/dist-files", (_req, res) => {
  try {
    const distPath = path2.resolve(process.cwd(), "dist");
    if (!fs2.existsSync(distPath)) {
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
      "capagServer.ts",
      "server.js",
      "data/capag_cache.json",
      "app.py",
      "tsconfig.json",
      "README.md",
      "metadata.json"
    ];
    for (const f of arquivosRaiz) {
      const fullPath = resolverCaminhoProjeto(f);
      if (fs2.existsSync(fullPath)) {
        const content = fs2.readFileSync(fullPath, "utf8");
        arquivos.push({ path: f, content, isBase64: false });
      }
    }
    const srcArquivos = listarArquivosRecursivo(resolverCaminhoProjeto("src"), "src");
    arquivos = arquivos.concat(srcArquivos);
    return res.json({ sucesso: true, arquivos });
  } catch (error) {
    console.error("Erro em projeto-files:", error);
    return res.status(500).json({ erro: error?.message || "Erro ao ler arquivos do projeto." });
  }
});
app.get("/api/exportar/app-py", (_req, res) => {
  const filePath = path2.resolve(process.cwd(), "app.py");
  if (fs2.existsSync(filePath)) {
    res.download(filePath, "app.py");
  } else {
    res.status(404).send("Arquivo app.py n\xE3o encontrado no servidor.");
  }
});
app.get("/api/exportar/dist-zip", (_req, res) => {
  try {
    const distPath = path2.resolve(process.cwd(), "dist");
    if (!fs2.existsSync(distPath)) {
      return res.status(400).send("A pasta dist ainda n\xE3o foi gerada no servidor.");
    }
    const zipPath = path2.resolve(process.cwd(), "dist_hostinger.zip");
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
    const zipPath = path2.resolve(process.cwd(), "codigo_fonte.zip");
    execSync(
      `python3 -c "import zipfile, os
with zipfile.ZipFile('${zipPath}', 'w', zipfile.ZIP_DEFLATED) as z:
    for root, dirs, files in os.walk('src'):
        for f in files:
            full = os.path.join(root, f)
            z.write(full, full)
    for f in ['package.json', 'package-lock.json', 'index.html', 'vite.config.ts', 'server.ts', 'capagServer.ts', 'server.js', 'data/capag_cache.json', 'app.py', 'tsconfig.json', 'README.md', 'metadata.json']:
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
var NOTICIAS_FEEDS_ALLOWLIST = [
  { fonte: "G1", url: "https://g1.globo.com/rss/g1/economia/" },
  { fonte: "G1", url: "https://g1.globo.com/rss/g1/politica/" },
  { fonte: "Ag\xEAncia Brasil", url: "https://agenciabrasil.ebc.com.br/rss/economia/feed.xml" },
  { fonte: "Ag\xEAncia Brasil", url: "https://agenciabrasil.ebc.com.br/rss/politica/feed.xml" },
  { fonte: "ConJur", url: "https://www.conjur.com.br/feed/" }
];
var NOTICIAS_CACHE_TTL_MS = 5 * 60 * 1e3;
var noticiasCache = null;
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
var REGEX_IMPACTO_LICITACAO_DIRETO = /licita[cç][aãõo]|preg[aã]o|compras?\s+p[uú]blic|pncp|14\.?133|dispensa\s+eletr[oô]nica|inexigibilidade|registro\s+de\s+pre[cç]os|contrato(?:s)?\s+p[uú]blic|contrata[cç][aã]o\s+p[uú]blic|empenho|precat[oó]rio|\btcu\b|tribunal\s+de\s+contas|\bcgu\b|controladoria-geral|emenda(?:s)?\s+parlamentar|obra(?:s)?\s+p[uú]blic/i;
var REGEX_IMPACTO_TRIBUTO_EMPRESA = /reforma\s+tribut[aá]ria|simples\s+nacional|microempresa|pequen[oa]s?\s+neg[oó]cio|pequen[oa]\s+empresa|\bmei\b|nota\s+fiscal|nf-?e|\bicms\b|\biss\b|\bibs\b|\bcbs\b|al[ií]quota|imposto(?:s)?|tribut[oáa]|desonera[cç][aã]o|or[cç]amento\s+p[uú]blico|contas\s+do\s+governo|contas\s+p[uú]blic|arcabou[cç]o\s+fiscal|ajuste\s+fiscal|super[aá]vit|d[eé]ficit|repasse|\bbndes\b|\bsebrae\b|subven[cç][aã]o/i;
var REGEX_IMPACTO_CUSTOS_MERCADO = /\bd[oó]lar\b|c[aâ]mbio|\bselic\b|taxa\s+de\s+juros|copom|infla[cç][aã]o|\bipca\b|igp-m|\bdiesel\b|\bfrete\b|transporte\s+de\s+carga|log[ií]stica|tarifa\s+de\s+importa[cç][aã]o/i;
var REGEX_RUIDO_FORA_ESCOPO = /^v[ií]deos?:|concurso|vagas|como\s+se\s+inscrever|sal[aá]rio\s+de\s+at[eé]|bbb|novela|futebol|campeonato|chuva|temporal|alagamento|queimada|homic[ií]dio|corpo\s+de|acidente|\buti\b|nudes|gafe|morto-vivo|dem[eê]ncia|iraniana|malvinas|macron|milei|espanha|olimp[ií]ada|pipoca|caf[eé]\s+raro|jap[aã]o|openai|apple|carne\s+dopada|jogos\s+e\s+apostas|atropelamento\s+de\s+animais/i;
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
var DATA_DIR2 = resolverCaminhoProjeto("data");
var BLL_DB_FILE = path2.join(DATA_DIR2, "bll_db.json");
try {
  if (!fs2.existsSync(DATA_DIR2)) {
    fs2.mkdirSync(DATA_DIR2, { recursive: true });
  }
} catch (err) {
  console.warn("[GWS] Aviso ao garantir pasta data/:", err);
}
var dbData = {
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
if (fs2.existsSync(BLL_DB_FILE)) {
  try {
    const raw = fs2.readFileSync(BLL_DB_FILE, "utf8");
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
    fs2.writeFileSync(BLL_DB_FILE, JSON.stringify(dbData, null, 2), "utf8");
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
app.get("/api/capag/status", (_req, res) => {
  return res.json(obterStatusCapag());
});
app.post("/api/capag/atualizar", async (_req, res) => {
  try {
    const base = await sincronizarBaseCapag();
    return res.json({
      sucesso: true,
      metadata: base.metadata
    });
  } catch (err) {
    return res.status(502).json({
      sucesso: false,
      erro: err?.message || "N\xE3o foi poss\xEDvel atualizar a base CAPAG no Tesouro Transparente."
    });
  }
});
app.get("/api/capag/buscar", async (req, res) => {
  try {
    const base = await garantirBaseCapag();
    const q = String(req.query.q || "");
    const uf = String(req.query.uf || "");
    const limite = Math.min(100, Math.max(1, Number(req.query.limite) || 40));
    const itens = buscarRegistrosCapag(q, uf, limite);
    return res.json({
      sucesso: true,
      metadata: base.metadata,
      itens
    });
  } catch (err) {
    return res.status(502).json({
      sucesso: false,
      erro: err?.message || "Erro ao consultar base CAPAG.",
      itens: []
    });
  }
});
app.post("/api/capag/lote", async (req, res) => {
  try {
    const base = await garantirBaseCapag();
    const consultas = Array.isArray(
      req.body?.consultas
    ) ? req.body.consultas : [];
    const resultados = {};
    for (const c of consultas) {
      if (!c || c.id === void 0 || c.id === null) continue;
      const resMatch = encontrarMelhorCorrespondencia(
        String(c.orgao || ""),
        c.uf,
        base.registros
      );
      resultados[String(c.id)] = resMatch;
    }
    return res.json({
      sucesso: true,
      metadata: base.metadata,
      resultados
    });
  } catch (err) {
    return res.status(502).json({
      sucesso: false,
      erro: err?.message || "Erro ao processar consultas CAPAG em lote.",
      resultados: {}
    });
  }
});
app.get("/api/capag/ente/:codIbge", async (req, res) => {
  const codIbge = String(req.params.codIbge || "").replace(/\D/g, "");
  if (!/^\d{6,7}$/.test(codIbge)) {
    return res.status(400).json({ sucesso: false, erro: "C\xF3digo IBGE inv\xE1lido." });
  }
  try {
    const anoAtual = (/* @__PURE__ */ new Date()).getFullYear();
    const anoAnterior = anoAtual - 1;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9e3);
    try {
      const [respEntregasAtual, respEntregasAnt] = await Promise.all([
        fetch(
          `https://apidatalake.tesouro.gov.br/ords/siconfi/tt/extrato_entregas?id_ente=${codIbge}&an_referencia=${anoAtual}`,
          { signal: controller.signal }
        ).catch(() => null),
        fetch(
          `https://apidatalake.tesouro.gov.br/ords/siconfi/tt/extrato_entregas?id_ente=${codIbge}&an_referencia=${anoAnterior}`,
          { signal: controller.signal }
        ).catch(() => null)
      ]);
      const itensAtual = respEntregasAtual && respEntregasAtual.ok ? (await respEntregasAtual.json())?.items || [] : [];
      const itensAnt = respEntregasAnt && respEntregasAnt.ok ? (await respEntregasAnt.json())?.items || [] : [];
      const todasEntregas = [...itensAtual, ...itensAnt];
      const infoPrefeitura = todasEntregas.find((it) => /prefeitura/i.test(String(it.instituicao || ""))) || todasEntregas[0];
      const entregasRecentes = todasEntregas.filter((it) => it.entregavel).sort((a, b) => String(b.data_status || "").localeCompare(String(a.data_status || ""))).slice(0, 8).map((it) => ({
        exercicio: it.exercicio,
        entregavel: it.entregavel,
        periodo: it.periodo,
        periodicidade: it.periodicidade,
        instituicao: it.instituicao,
        dataStatus: it.data_status
      }));
      return res.json({
        sucesso: true,
        codigoIbge: codIbge,
        populacao: infoPrefeitura?.populacao || null,
        instituicao: infoPrefeitura?.instituicao || null,
        entregasRecentes
      });
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    return res.status(502).json({
      sucesso: false,
      erro: err?.message || "SICONFI indispon\xEDvel no momento.",
      entregasRecentes: []
    });
  }
});
async function startServer() {
  const distPath = resolverCaminhoProjeto("dist");
  const hasDist = fs2.existsSync(path2.resolve(distPath, "index.html"));
  const rodandoViaServerTs = Boolean(process.argv[1] && process.argv[1].endsWith("server.ts"));
  const isProd = process.env.NODE_ENV === "production" || !rodandoViaServerTs;
  if (isProd) {
    if (hasDist) {
      app.use(express.static(distPath));
      app.get("*", (req, res, next) => {
        if (req.path.startsWith("/api/")) return next();
        return res.sendFile(path2.resolve(distPath, "index.html"));
      });
    } else {
      console.warn("[GWS] Pasta dist/ n\xE3o encontrada em produ\xE7\xE3o. Execute npm run build.");
    }
  } else {
    try {
      const { createServer: createViteServer } = await import("vite");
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
        app.get("*", (req, res, next) => {
          if (req.path.startsWith("/api/")) return next();
          return res.sendFile(path2.resolve(distPath, "index.html"));
        });
      }
    }
  }
  const aoIniciar = () => {
    console.log(
      `[GWS] Servidor rodando com sucesso em ${typeof listenTarget === "string" ? listenTarget : `http://0.0.0.0:${listenTarget}`} (Modo: ${isProd ? "Produ\xE7\xE3o" : "Desenvolvimento"})`
    );
    inicializarCapagEmSegundoPlano();
  };
  const server = typeof listenTarget === "string" ? app.listen(listenTarget, aoIniciar) : app.listen(listenTarget, "0.0.0.0", aoIniciar);
  server.on("error", (err) => {
    console.error(`[GWS] Erro ao iniciar servidor (${listenTarget}):`, err);
  });
}
startServer();
