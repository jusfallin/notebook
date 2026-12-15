import { Book, fresh, validate } from './book';
const DB = 'deka-v3',
  STORE = 'books';
export const legacy = 'deka-notebook-v2';
let db: Promise<IDBDatabase> | undefined;
function open() {
  return (db ??= new Promise<IDBDatabase>((ok, fail) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  }));
}
export async function read<T>(key: string) {
  const d = await open();
  return new Promise<T | undefined>((resolve, reject) => {
    const r = d.transaction(STORE).objectStore(STORE).get(key);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
export class Conflict extends Error {}
export async function write(key: string, value: unknown, expected?: string) {
  const d = await open();
  return new Promise<void>((resolve, reject) => {
    const tx = d.transaction(STORE, 'readwrite'),
      store = tx.objectStore(STORE);
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error || new Conflict());
    const put = () => (value === undefined ? store.delete(key) : store.put(value, key));
    if (expected === undefined) {
      put();
      return;
    }
    const prev = store.get(key);
    prev.onsuccess = () => {
      if ((prev.result?.rev || '') !== expected) {
        tx.abort();
        return;
      }
      put();
    };
  });
}
export type Copy = { book: Book; rev: string };
export async function localBook() {
  const saved = await read<Copy>('local');
  if (saved) return { book: validate(saved.book), rev: saved.rev };
  const raw = localStorage.getItem(legacy);
  if (!raw) return { book: fresh(), rev: '' };
  const book = validate(JSON.parse(raw));
  const rev = crypto.randomUUID();
  await write('local', { book, rev }, '');
  return { book, rev };
}
export async function hasLocal() {
  return Boolean((await read('local')) || localStorage.getItem(legacy));
}
