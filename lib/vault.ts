import { Book, fresh, validate } from './book';
import { Conflict, Copy } from './storage';
const enc = new TextEncoder(),
  dec = new TextDecoder();
const digest = (value: string) => crypto.subtle.digest('SHA-256', enc.encode(value));
const hex = (data: ArrayBuffer) =>
  Array.from(new Uint8Array(data), (b) => b.toString(16).padStart(2, '0')).join('');
const from64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
function to64(bytes: Uint8Array) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 16384)
    s += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(s);
}
const keyFor = (bytes: ArrayBuffer) =>
  crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
async function openBox(key: CryptoKey, raw: string, label: string) {
  const bytes = from64(raw);
  return crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: bytes.subarray(0, 12), additionalData: enc.encode(label) },
    key,
    bytes.subarray(12),
  );
}
async function seal(key: CryptoKey, raw: string, label: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: enc.encode(label) },
    key,
    enc.encode(raw),
  );
  const out = new Uint8Array(12 + data.byteLength);
  out.set(iv);
  out.set(new Uint8Array(data), 12);
  return to64(out);
}
const invalid = 'This key doesn’t match. Check the spelling and try again.';
async function api(proof: string, path: string, body?: unknown, revision?: string) {
  const res = await fetch('/api/diary' + path, {
    method: body ? 'PUT' : 'GET',
    cache: 'no-store',
    headers: {
      Authorization: 'Bearer ' + proof,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(revision ? { 'If-None-Match': revision } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(45000),
  });
  if (res.status === 409) throw new Conflict();
  if (res.status === 401) throw new Error(invalid);
  if (res.status === 429) throw Error('This key cannot be checked right now. Too many attempts; try again in 10 minutes.');
  if (!res.ok && res.status !== 304)
    throw Error('The shared book isn’t reachable right now. Please try again.');
  return res;
}
export async function unlock(input: string) {
  let code = input.replace(/[-\s]/g, '').toLowerCase();
  if (!/^[a-f0-9]{32}$/.test(code)) {
    const alias = input.trim().toLowerCase();
    if (!alias || alias.length > 80) throw Error(invalid);
    const proof = hex(await digest('alias:login:' + alias));
    const { box } = await (await api(proof, '/alias')).json();
    code = dec.decode(
      await openBox(await keyFor(await digest('alias:wrap:' + alias)), box, 'deka:alias:v1'),
    );
    if (!/^[a-f0-9]{32}$/.test(code)) throw Error(invalid);
  }
  const proof = hex(await digest('login:' + code));
  const { id, box, names } = await (await api(proof, '?unlock=1')).json();
  const key = await keyFor(await openBox(await keyFor(await digest('wrap:' + code)), box, 'deka:key'));
  return new Vault(proof, key, id, names);
}
type MediaMap = Map<string, string[]>;
export class Vault {
  private media: MediaMap = new Map();
  constructor(
    private proof: string,
    private key: CryptoKey,
    public id: 'D' | 'B',
    public names: Record<string, string>,
  ) {}
  get draftKey() {
    return 'draft:' + this.id;
  }
  async protect(value: Copy) {
    return seal(this.key, JSON.stringify(value), this.draftKey);
  }
  async recover(raw: string) {
    const v = JSON.parse(dec.decode(await openBox(this.key, raw, this.draftKey)));
    return { book: validate(v.book), rev: String(v.rev) };
  }
  async load(rev?: string): Promise<Copy | null> {
    const res = await api(this.proof, '', undefined, rev);
    if (res.status === 304) return null;
    const data = await res.json();
    if (!data.rev && !data.cipher) return rev === '' ? null : { rev: '', book: fresh() };
    if (!data.rev || !data.cipher) throw Error('The shared copy is incomplete.');
    if (rev === data.rev) return null;
    const packed: Book = JSON.parse(dec.decode(await openBox(this.key, data.cipher, 'deka:book')));
    const media: MediaMap = new Map();
    const known = new Map(Array.from(this.media, ([s, ids]) => [ids.join(','), s]));
    const restore = async (ref: string) => {
      if (!ref) return '';
      const parts = ref.split(',');
      if (parts.some((s) => !/^[a-f0-9]{32}$/.test(s))) throw Error('Invalid attachment reference');
      let raw = known.get(ref);
      if (!raw) {
        raw = '';
        for (const id of parts) {
          const cipher = await (await api(this.proof, '?part=' + id)).text();
          raw += dec.decode(await openBox(this.key, cipher, id));
        }
        known.set(ref, raw);
      }
      media.set(raw, parts);
      return raw;
    };
    packed.dedicationPhoto = await restore(packed.dedicationPhoto);
    for (const e of packed.entries) {
      e.image = await restore(e.image);
      e.audio = await restore(e.audio);
    }
    const book = validate(packed);
    this.media = media;
    return { book, rev: data.rev };
  }
  async save({ book, rev }: Copy) {
    const media: MediaMap = new Map();
    const upload = async (raw: string) => {
      if (!raw) return '';
      const ids = media.get(raw) || this.media.get(raw) || [];
      if (!ids.length) {
        for (let i = 0; i < raw.length; i += 2400000) {
          const id = hex(crypto.getRandomValues(new Uint8Array(16)).buffer);
          await api(this.proof, '?part=' + id, {
            cipher: await seal(this.key, raw.slice(i, i + 2400000), id),
          });
          ids.push(id);
        }
      }
      media.set(raw, ids);
      return ids.join(',');
    };
    const packed = {
      ...book,
      dedicationPhoto: await upload(book.dedicationPhoto),
      entries: [] as Book['entries'],
    };
    for (const e of book.entries)
      packed.entries.push({ ...e, image: await upload(e.image), audio: await upload(e.audio) });
    const cipher = await seal(this.key, JSON.stringify(packed), 'deka:book');
    const result = await (
      await api(this.proof, '', { rev, cipher, parts: Array.from(media.values()).flat() })
    ).json();
    if (!result.rev) throw Error('Missing revision');
    this.media = media;
    return result.rev as string;
  }
}
