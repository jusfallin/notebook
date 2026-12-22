import { Book, fresh, validate } from './book';
import { Conflict, Copy } from './storage';
import { dec, digest, hex, keyFor, openBox, seal } from './secure';
const invalid = 'This key doesn’t match. Check the spelling and try again.';
async function api(session: string, path: string, body?: unknown, revision?: string, proof?: string) {
  const res = await fetch('/api/diary' + path, {
    method: body ? 'PUT' : 'GET',
    cache: 'no-store',
    headers: {
      'X-Deka-Session': session,
      ...(proof ? { Authorization: 'Bearer ' + proof } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(revision ? { 'If-None-Match': revision } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(45000),
  });
  if (res.status === 409) throw new Conflict();
  if (res.status === 401) {
    if (proof) throw new Error(invalid);
    throw new Expired();
  }
  if (res.status === 429)
    throw Error('This key cannot be checked right now. Too many attempts. Try again in 10 minutes.');
  if (!res.ok && res.status !== 304)
    throw Error('The shared book isn’t reachable right now. Please try again.');
  return res;
}
export class Expired extends Error {}
export async function unlock(input: string) {
  const session = hex(crypto.getRandomValues(new Uint8Array(16)).buffer);
  let code = input.replace(/[-\s]/g, '').toLowerCase();
  if (!/^[a-f0-9]{32}$/.test(code)) {
    const alias = input.trim().toLowerCase();
    if (!alias || alias.length > 80) throw Error(invalid);
    const proof = hex(await digest('alias:login:' + alias));
    const { box } = await (await api(session, '/alias', undefined, undefined, proof)).json();
    code = dec.decode(
      await openBox(await keyFor(await digest('alias:wrap:' + alias)), box, 'deka:alias:v1'),
    );
    if (!/^[a-f0-9]{32}$/.test(code)) throw Error(invalid);
  }
  const proof = hex(await digest('login:' + code));
  const { id, box, names } = await (await api(session, '?unlock=1', undefined, undefined, proof)).json();
  const key = await keyFor(await openBox(await keyFor(await digest('wrap:' + code)), box, 'deka:key'));
  return new Vault(session, key, id, names);
}
type MediaMap = Map<string, string[]>;
export class Vault {
  private media: MediaMap = new Map();
  constructor(
    private session: string,
    private key: CryptoKey,
    public id: 'D' | 'B',
    public names: Record<string, string>,
  ) {}
  async logout() {
    await fetch('/api/diary', {
      method: 'DELETE',
      cache: 'no-store',
      keepalive: true,
      headers: { 'X-Deka-Session': this.session },
      signal: AbortSignal.timeout(5000),
    }).catch(() => {});
  }
  async sealPosition(id: string) {
    return seal(this.key, id, 'position:' + this.id);
  }
  async readPosition(s: string) {
    return dec.decode(await openBox(this.key, s, 'position:' + this.id));
  }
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
    const res = await api(this.session, '', undefined, rev);
    if (res.status === 304) return null;
    const data = await res.json();
    if (!data.rev && !data.cipher)
      return rev === '' ? null : { rev: '', book: data.starter ? validate(data.starter) : fresh() };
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
          const cipher = await (await api(this.session, '?part=' + id)).text();
          raw += dec.decode(await openBox(this.key, cipher, id));
        }
        known.set(ref, raw);
      }
      media.set(raw, parts);
      return raw;
    };
    packed.dedicationPhoto = await restore(packed.dedicationPhoto);
    for (const e of packed.entries) {
      for (const photo of e.photos || []) photo.src = await restore(photo.src);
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
          await api(this.session, '?part=' + id, {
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
    for (const e of book.entries) {
      const photos = [];
      for (const photo of e.photos || []) photos.push({ ...photo, src: await upload(photo.src) });
      packed.entries.push({
        ...e,
        ...(e.photos ? { photos } : {}),
        image: await upload(e.image),
        audio: await upload(e.audio),
      });
    }
    const cipher = await seal(this.key, JSON.stringify(packed), 'deka:book');
    if (cipher.length > 4_000_000) throw Error('Manifest too large');
    const result = await (
      await api(this.session, '', { rev, cipher, parts: Array.from(media.values()).flat() })
    ).json();
    if (!result.rev) throw Error('Missing revision');
    this.media = media;
    return result.rev as string;
  }
}
