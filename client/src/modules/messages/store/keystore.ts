/**
 * Ключ облікового запису на цьому пристрої — в IndexedDB (ADR-0036). Той самий запис читає service worker,
 * щоб на пристрої з «показувати текст» розшифрувати push. Назви бази й записів — спільні з public/sw.js.
 */
const DB = 'kontrol-messages';
const STORE = 'kv';

export interface Account {
  keyVersion: number;
  publicKey: string;
  privateKey: CryptoKey;
  deviceId: string;
}
/** Попередні версії ключа (відкриті старим кодом) — для історії до «чистого аркуша» */
export type Archive = Record<number, CryptoKey>;
export interface Prefs {
  showText: boolean;
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = fn(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result as T);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

const get = <T>(key: string) => run<T | undefined>('readonly', (s) => s.get(key));
const put = (key: string, value: unknown) => run<void>('readwrite', (s) => s.put(value, key));

export const keystore = {
  account: () => get<Account>('account'),
  saveAccount: (a: Account) => put('account', a),
  archive: async () => (await get<Archive>('archive')) ?? {},
  async addArchived(keyVersion: number, key: CryptoKey) {
    await put('archive', { ...(await keystore.archive()), [keyVersion]: key });
  },
  prefs: async (): Promise<Prefs> => (await get<Prefs>('prefs')) ?? { showText: false },
  savePrefs: (p: Prefs) => put('prefs', p),
  /** Пристрій відключили чи почали з чистого аркуша деінде — ключ з цього пристрою прибрати */
  wipe: () => run<void>('readwrite', (s) => s.clear()),
};
