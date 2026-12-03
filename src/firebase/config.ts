import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  doc,
  getDocFromServer,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

function criarFirestoreDb() {
  try {
    return initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = criarFirestoreDb();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export async function loginComGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function logoutGoogle(): Promise<void> {
  await signOut(auth);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

function extrairDetalhesErro(error: unknown): { code: string; message: string } {
  if (!error || typeof error !== 'object') {
    return { code: '', message: String(error ?? '') };
  }
  const errObj = error as { code?: unknown; message?: unknown };
  return {
    code: typeof errObj.code === 'string' ? errObj.code.toLowerCase() : '',
    message: typeof errObj.message === 'string' ? errObj.message : String(error),
  };
}

export function isFirestorePermissionError(error: unknown): boolean {
  const { code, message } = extrairDetalhesErro(error);
  return code === 'permission-denied' || /missing or insufficient permissions/i.test(message);
}

export function isFirestoreQuotaError(error: unknown): boolean {
  const { code, message } = extrairDetalhesErro(error);
  return (
    code === 'resource-exhausted' ||
    /quota limit exceeded|free daily read units|quota exceeded/i.test(message)
  );
}

export function isFirestoreOfflineError(error: unknown): boolean {
  const { code, message } = extrairDetalhesErro(error);
  return (
    code === 'unavailable' ||
    /the client is offline|failed to get document because the client is offline/i.test(message)
  );
}

let avisoCotaEmitido = false;
let avisoOfflineEmitido = false;

function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map((provider) => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || [],
    },
    operationType,
    path,
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  if (!isFirestorePermissionError(error) && isFirestoreQuotaError(error)) {
    if (!avisoCotaEmitido) {
      avisoCotaEmitido = true;
      console.warn('Firestore: cota diária gratuita excedida. Operando com armazenamento local até o restabelecimento da cota.');
    }
    throw new Error(JSON.stringify(errInfo));
  }
  if (!isFirestorePermissionError(error) && isFirestoreOfflineError(error)) {
    if (!avisoOfflineEmitido) {
      avisoOfflineEmitido = true;
      console.warn('Firestore: cliente offline no momento. Operando com cache local.');
    }
    throw new Error(JSON.stringify(errInfo));
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function handleFirestoreListenerError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): void {
  if (!isFirestorePermissionError(error) && isFirestoreQuotaError(error)) {
    if (!avisoCotaEmitido) {
      avisoCotaEmitido = true;
      console.warn('Firestore: cota diária gratuita excedida. O sistema continuará funcionando normalmente em modo local.');
    }
    return;
  }
  if (!isFirestorePermissionError(error) && isFirestoreOfflineError(error)) {
    if (!avisoOfflineEmitido) {
      avisoOfflineEmitido = true;
      console.warn('Firestore: sem conexão no momento. Operando em modo local.');
    }
    return;
  }
  handleFirestoreError(error, operationType, path);
}

// Validação de conexão inicial conforme exigido pela diretriz
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      if (!avisoCotaEmitido) {
        avisoCotaEmitido = true;
        console.warn('Firestore: cota diária gratuita excedida. Operando em modo local.');
      }
      return;
    }
    if (isFirestoreOfflineError(error)) {
      if (!avisoOfflineEmitido) {
        avisoOfflineEmitido = true;
        console.warn('Verifique a conexão de rede para sincronizar com o Firebase.');
      }
    }
  }
}
testConnection();
