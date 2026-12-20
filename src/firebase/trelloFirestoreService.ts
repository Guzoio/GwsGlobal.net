import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  getDoc,
  onSnapshot,
  query,
  limit,
  writeBatch,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  handleFirestoreListenerError,
  OperationType,
} from './config';
import {
  TrelloQuadro,
  TrelloCartao,
  TrelloEtiqueta,
  TrelloAnexoMeta,
  TrelloAnexoDoc,
  TrelloCorId,
} from '../types';
import { normalizarChaveResponsavel } from '../utils/responsaveisCores';

const QUADROS_COL = 'trello_quadros';
const CARTOES_COL = 'trello_cartoes';
const ANEXOS_COL = 'trello_anexos';

const LS_QUADROS_KEY = 'gws_trello_quadros_cache_v1';
const LS_CARTOES_KEY = 'gws_trello_cartoes_cache_v1';
const LS_PESSOAS_KEY = 'gws_trello_pessoas_cache_v1';

export interface TrelloPessoasData {
  nomes: string[];
  cores: Record<string, string>;
}

export function lerCachePessoasTrello(): TrelloPessoasData | null {
  try {
    const raw = localStorage.getItem(LS_PESSOAS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.nomes)) return null;
    return {
      nomes: parsed.nomes.map((n: unknown) => String(n || '').trim()).filter(Boolean),
      cores: parsed.cores && typeof parsed.cores === 'object' ? parsed.cores : {},
    };
  } catch {
    return null;
  }
}

export function salvarCachePessoasTrello(data: TrelloPessoasData): void {
  try {
    localStorage.setItem(LS_PESSOAS_KEY, JSON.stringify(data));
  } catch {}
}

// Cache local rápido para abertura instantânea
export function lerCacheQuadrosTrello(): TrelloQuadro[] {
  try {
    const raw = localStorage.getItem(LS_QUADROS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function salvarCacheQuadrosTrello(quadros: TrelloQuadro[]): void {
  try {
    localStorage.setItem(LS_QUADROS_KEY, JSON.stringify(quadros));
  } catch {}
}

export function lerCacheCartoesTrello(): TrelloCartao[] {
  try {
    const raw = localStorage.getItem(LS_CARTOES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function salvarCacheCartoesTrello(cartoes: TrelloCartao[]): void {
  try {
    localStorage.setItem(LS_CARTOES_KEY, JSON.stringify(cartoes));
  } catch {}
}

// IndexedDB cache opcional leve para visualização instantânea dos anexos
const IDB_NAME = 'gws_trello_anexos_db';
const IDB_STORE = 'anexos';

function abrirIdbAnexos(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB indisponível'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const database = req.result;
      if (!database.objectStoreNames.contains(IDB_STORE)) {
        database.createObjectStore(IDB_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function salvarAnexoCacheLocal(anexo: TrelloAnexoDoc): Promise<void> {
  try {
    const database = await abrirIdbAnexos();
    await new Promise<void>((resolve) => {
      const tx = database.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(anexo);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {}
}

async function lerAnexoCacheLocal(anexoId: string): Promise<TrelloAnexoDoc | null> {
  try {
    const database = await abrirIdbAnexos();
    return await new Promise((resolve) => {
      const tx = database.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(anexoId);
      req.onsuccess = () => resolve((req.result as TrelloAnexoDoc) || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function removerAnexoCacheLocal(anexoId: string): Promise<void> {
  try {
    const database = await abrirIdbAnexos();
    await new Promise<void>((resolve) => {
      const tx = database.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(anexoId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {}
}

function parseEtiquetas(raw: unknown): TrelloEtiqueta[] {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function parseAnexosMeta(raw: unknown): TrelloAnexoMeta[] {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function ouvirTrelloQuadrosNuvem(
  onUpdate: (quadros: TrelloQuadro[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, QUADROS_COL), limit(500));
  return onSnapshot(
    q,
    (snapshot) => {
      const lista: TrelloQuadro[] = [];
      snapshot.forEach((d) => {
        const data = d.data();
        const responsavel = String(data.responsavel || '').trim();
        lista.push({
          id: String(data.id ?? d.id),
          responsavel,
          responsavelKey: String(data.responsavelKey || normalizarChaveResponsavel(responsavel)),
          titulo: String(data.titulo || 'Quadro'),
          ordem: Number(data.ordem) || 0,
          cor: (data.cor as TrelloCorId) || 'padrao',
          updatedAt: data.updatedAt ? String(data.updatedAt) : undefined,
        });
      });
      lista.sort((a, b) => a.ordem - b.ordem || a.titulo.localeCompare(b.titulo));
      salvarCacheQuadrosTrello(lista);
      onUpdate(lista);
    },
    (error) => {
      onError?.(error);
      handleFirestoreListenerError(error, OperationType.LIST, QUADROS_COL);
    }
  );
}

export function ouvirTrelloCartoesNuvem(
  onUpdate: (cartoes: TrelloCartao[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, CARTOES_COL), limit(1500));
  return onSnapshot(
    q,
    (snapshot) => {
      const lista: TrelloCartao[] = [];
      snapshot.forEach((d) => {
        const data = d.data();
        const responsavel = String(data.responsavel || '').trim();
        lista.push({
          id: String(data.id ?? d.id),
          quadroId: String(data.quadroId || ''),
          responsavel,
          responsavelKey: String(data.responsavelKey || normalizarChaveResponsavel(responsavel)),
          titulo: String(data.titulo || ''),
          descricao: data.descricao ? String(data.descricao) : '',
          cor: (data.cor as TrelloCorId) || 'padrao',
          etiquetas: parseEtiquetas(data.etiquetasJson),
          anexos: parseAnexosMeta(data.anexosMetaJson),
          dataLimite: data.dataLimite ? String(data.dataLimite) : '',
          ordem: Number(data.ordem) || 0,
          updatedAt: data.updatedAt ? String(data.updatedAt) : undefined,
        });
      });
      lista.sort((a, b) => a.ordem - b.ordem || a.titulo.localeCompare(b.titulo));
      salvarCacheCartoesTrello(lista);
      onUpdate(lista);
    },
    (error) => {
      onError?.(error);
      handleFirestoreListenerError(error, OperationType.LIST, CARTOES_COL);
    }
  );
}

export async function salvarTrelloQuadroNuvem(quadro: TrelloQuadro): Promise<void> {
  const path = `${QUADROS_COL}/${quadro.id}`;
  try {
    await setDoc(doc(db, QUADROS_COL, quadro.id), {
      id: quadro.id.slice(0, 128),
      responsavel: quadro.responsavel.trim().slice(0, 200),
      responsavelKey: normalizarChaveResponsavel(quadro.responsavel).slice(0, 200),
      titulo: (quadro.titulo.trim() || 'Novo quadro').slice(0, 300),
      ordem: Number(quadro.ordem) || 0,
      cor: (quadro.cor || 'padrao').slice(0, 40),
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removerTrelloQuadroComCartoesNuvem(
  quadroId: string,
  cartoesDoQuadro: TrelloCartao[]
): Promise<void> {
  const path = `${QUADROS_COL}/${quadroId}`;
  try {
    const refs = [doc(db, QUADROS_COL, quadroId)];
    const anexosIds: string[] = [];

    for (const c of cartoesDoQuadro) {
      refs.push(doc(db, CARTOES_COL, c.id));
      for (const a of c.anexos || []) {
        refs.push(doc(db, ANEXOS_COL, a.id));
        anexosIds.push(a.id);
      }
    }

    for (let i = 0; i < refs.length; i += 400) {
      const batch = writeBatch(db);
      refs.slice(i, i + 400).forEach((ref) => batch.delete(ref));
      await batch.commit();
    }

    await Promise.all(anexosIds.map((id) => removerAnexoCacheLocal(id)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function salvarTrelloCartaoNuvem(cartao: TrelloCartao): Promise<void> {
  const path = `${CARTOES_COL}/${cartao.id}`;
  try {
    const etiquetasJson = JSON.stringify(cartao.etiquetas || []).slice(0, 5000);
    const anexosMetaJson = JSON.stringify(cartao.anexos || []).slice(0, 10000);
    await setDoc(doc(db, CARTOES_COL, cartao.id), {
      id: cartao.id.slice(0, 128),
      quadroId: cartao.quadroId.slice(0, 128),
      responsavel: cartao.responsavel.trim().slice(0, 200),
      responsavelKey: normalizarChaveResponsavel(cartao.responsavel).slice(0, 200),
      titulo: (cartao.titulo.trim() || 'Sem título').slice(0, 500),
      descricao: (cartao.descricao || '').slice(0, 10000),
      cor: (cartao.cor || 'padrao').slice(0, 40),
      etiquetasJson,
      anexosMetaJson,
      dataLimite: (cartao.dataLimite || '').slice(0, 50),
      ordem: Number(cartao.ordem) || 0,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function salvarLoteTrelloCartoesNuvem(cartoes: TrelloCartao[]): Promise<void> {
  if (!cartoes.length) return;
  try {
    const now = new Date().toISOString();
    for (let i = 0; i < cartoes.length; i += 400) {
      const batch = writeBatch(db);
      cartoes.slice(i, i + 400).forEach((cartao) => {
        const ref = doc(db, CARTOES_COL, cartao.id);
        batch.set(ref, {
          id: cartao.id.slice(0, 128),
          quadroId: cartao.quadroId.slice(0, 128),
          responsavel: cartao.responsavel.trim().slice(0, 200),
          responsavelKey: normalizarChaveResponsavel(cartao.responsavel).slice(0, 200),
          titulo: (cartao.titulo.trim() || 'Sem título').slice(0, 500),
          descricao: (cartao.descricao || '').slice(0, 10000),
          cor: (cartao.cor || 'padrao').slice(0, 40),
          etiquetasJson: JSON.stringify(cartao.etiquetas || []).slice(0, 5000),
          anexosMetaJson: JSON.stringify(cartao.anexos || []).slice(0, 10000),
          dataLimite: (cartao.dataLimite || '').slice(0, 50),
          ordem: Number(cartao.ordem) || 0,
          updatedAt: now,
        });
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, CARTOES_COL);
  }
}

export async function salvarLoteTrelloQuadrosNuvem(quadros: TrelloQuadro[]): Promise<void> {
  if (!quadros.length) return;
  try {
    const now = new Date().toISOString();
    const batch = writeBatch(db);
    quadros.forEach((quadro) => {
      batch.set(doc(db, QUADROS_COL, quadro.id), {
        id: quadro.id.slice(0, 128),
        responsavel: quadro.responsavel.trim().slice(0, 200),
        responsavelKey: normalizarChaveResponsavel(quadro.responsavel).slice(0, 200),
        titulo: (quadro.titulo.trim() || 'Quadro').slice(0, 300),
        ordem: Number(quadro.ordem) || 0,
        cor: (quadro.cor || 'padrao').slice(0, 40),
        updatedAt: now,
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, QUADROS_COL);
  }
}

export async function removerTrelloCartaoComAnexosNuvem(cartao: TrelloCartao): Promise<void> {
  const path = `${CARTOES_COL}/${cartao.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, CARTOES_COL, cartao.id));
    for (const a of cartao.anexos || []) {
      batch.delete(doc(db, ANEXOS_COL, a.id));
    }
    await batch.commit();
    await Promise.all((cartao.anexos || []).map((a) => removerAnexoCacheLocal(a.id)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function salvarTrelloAnexoNuvem(anexo: TrelloAnexoDoc): Promise<void> {
  await salvarAnexoCacheLocal(anexo);
  const path = `${ANEXOS_COL}/${anexo.id}`;
  try {
    await setDoc(doc(db, ANEXOS_COL, anexo.id), {
      id: anexo.id.slice(0, 128),
      cartaoId: anexo.cartaoId.slice(0, 128),
      nome: anexo.nome.slice(0, 300),
      tipo: (anexo.tipo || 'application/octet-stream').slice(0, 200),
      tamanho: Math.min(Math.max(0, Number(anexo.tamanho) || 0), 600000),
      dataUrl: anexo.dataUrl.slice(0, 750000),
      criadoEm: (anexo.criadoEm || new Date().toISOString()).slice(0, 100),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function obterTrelloAnexoNuvem(anexoId: string): Promise<TrelloAnexoDoc | null> {
  const cached = await lerAnexoCacheLocal(anexoId);
  if (cached && cached.dataUrl) return cached;

  const path = `${ANEXOS_COL}/${anexoId}`;
  try {
    const snap = await getDoc(doc(db, ANEXOS_COL, anexoId));
    if (!snap.exists()) return null;
    const data = snap.data() as TrelloAnexoDoc;
    await salvarAnexoCacheLocal(data);
    return data;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function removerTrelloAnexoNuvem(anexoId: string): Promise<void> {
  await removerAnexoCacheLocal(anexoId);
  const path = `${ANEXOS_COL}/${anexoId}`;
  try {
    await deleteDoc(doc(db, ANEXOS_COL, anexoId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

const TRELLO_PESSOAS_PATH = 'configuracoes/trello_pessoas';

export function ouvirTrelloPessoasNuvem(
  onUpdate: (data: TrelloPessoasData | null, existeNaNuvem: boolean) => void,
  onError?: (err: unknown) => void
): () => void {
  return onSnapshot(
    doc(db, 'configuracoes', 'trello_pessoas'),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null, false);
        return;
      }
      const raw = snap.data();
      let nomes: string[] = [];
      let cores: Record<string, string> = {};
      try {
        const parsedNomes = typeof raw.nomes === 'string' ? JSON.parse(raw.nomes) : [];
        if (Array.isArray(parsedNomes)) {
          nomes = parsedNomes.map((n) => String(n || '').trim()).filter(Boolean);
        }
      } catch {
        nomes = [];
      }
      try {
        const parsedCores = typeof raw.cores === 'string' ? JSON.parse(raw.cores) : {};
        if (parsedCores && typeof parsedCores === 'object') {
          cores = parsedCores;
        }
      } catch {
        cores = {};
      }
      const result: TrelloPessoasData = { nomes, cores };
      salvarCachePessoasTrello(result);
      onUpdate(result, true);
    },
    (error) => {
      onError?.(error);
      handleFirestoreListenerError(error, OperationType.GET, TRELLO_PESSOAS_PATH);
    }
  );
}

export async function salvarTrelloPessoasNuvem(
  nomes: string[],
  cores: Record<string, string>
): Promise<void> {
  const limpos = Array.from(
    new Set(nomes.map((n) => n.trim()).filter(Boolean))
  );
  salvarCachePessoasTrello({ nomes: limpos, cores });
  try {
    await setDoc(doc(db, 'configuracoes', 'trello_pessoas'), {
      nomes: JSON.stringify(limpos).slice(0, 5000),
      cores: JSON.stringify(cores || {}).slice(0, 5000),
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, TRELLO_PESSOAS_PATH);
  }
}

const TRELLO_SEGURANCA_PATH = 'configuracoes/trello_seguranca';

export function ouvirTrelloSegurancaNuvem(
  onUpdate: (senhaHash: string | null) => void,
  onError?: (err: unknown) => void
): () => void {
  return onSnapshot(
    doc(db, 'configuracoes', 'trello_seguranca'),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      const raw = snap.data();
      const hash = typeof raw.senhaHash === 'string' && raw.senhaHash.trim()
        ? raw.senhaHash.trim()
        : null;
      onUpdate(hash);
    },
    (error) => {
      onError?.(error);
      handleFirestoreListenerError(error, OperationType.GET, TRELLO_SEGURANCA_PATH);
    }
  );
}

export async function salvarTrelloSegurancaNuvem(senhaHash: string): Promise<void> {
  try {
    await setDoc(doc(db, 'configuracoes', 'trello_seguranca'), {
      senhaHash: senhaHash.trim().slice(0, 150),
      atualizadoEm: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, TRELLO_SEGURANCA_PATH);
  }
}
