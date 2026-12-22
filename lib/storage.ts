import { type Envelope, type Secret, derive, protectBook, readBook } from './secure';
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
type DeviceCopy = Envelope & { rev: string };
export async function deviceKind() {
  const saved = await read<DeviceCopy | Copy>('local');
  if (saved && 'cipher' in saved) return 'protected';
  return saved || localStorage.getItem(legacy) ? 'legacy' : 'new';
}
export async function localBook(secret: Secret): Promise<Copy> {
  const saved = await read<DeviceCopy>('local');
  if (!saved) throw Error('No device diary.');
  return { rev: saved.rev, book: await readBook(secret, saved) };
}
export async function writeLocal(secret: Secret, { book, rev }: Copy) {
  const version = crypto.randomUUID(),
    box = await protectBook(secret, book);
  await write('local', { ...box, rev: version }, rev);
  return version;
}
export async function openLocal(password: string, create: boolean) {
  const saved = await read<Copy | DeviceCopy>('local');
  if (saved && 'cipher' in saved) {
    if (create) throw new Conflict();
    const secret = await derive(password, saved.salt);
    return { book: await readBook(secret, saved), rev: saved.rev, secret };
  }
  if (!create || password.length < 10) throw Error('Set a device passphrase first.');
  const old = localStorage.getItem(legacy);
  const book = saved ? validate(saved.book) : old ? validate(JSON.parse(old)) : fresh();
  const secret = await derive(password);
  const box = await protectBook(secret, book);
  // Verify a complete round trip before the atomic exchange of old and sealed copies.
  const checked = await readBook(secret, box);
  if (JSON.stringify(checked) !== JSON.stringify(validate(book))) throw Error('Verification failed.');
  const rev = crypto.randomUUID();
  await write('local', { ...box, rev }, saved?.rev || '');
  const verified = await localBook(secret);
  if (verified.rev !== rev) throw new Conflict();
  // A second, different legacy copy is kept for manual recovery.
  if (old && old === localStorage.getItem(legacy)) {
    try {
      if (JSON.stringify(validate(JSON.parse(old))) === JSON.stringify(verified.book))
        localStorage.removeItem(legacy);
    } catch {}
  }
  return { ...verified, secret };
}
