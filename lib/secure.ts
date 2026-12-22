import { validate, type Book } from './book';
export const enc = new TextEncoder(),
  dec = new TextDecoder();
export const digest = (value: string) => crypto.subtle.digest('SHA-256', enc.encode(value));
export const hex = (data: ArrayBuffer) =>
  Array.from(new Uint8Array(data), (b) => b.toString(16).padStart(2, '0')).join('');
const from64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
function to64(bytes: Uint8Array) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 16384)
    s += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(s);
}
export const keyFor = (bytes: ArrayBuffer) =>
  crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
export async function openBox(key: CryptoKey, raw: string, label: string) {
  const bytes = from64(raw);
  return crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: bytes.subarray(0, 12), additionalData: enc.encode(label) },
    key,
    bytes.subarray(12),
  );
}
export async function seal(key: CryptoKey, raw: string, label: string) {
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

export type Envelope = { format: 'deka:sealed:v1'; salt: string; cipher: string };
export async function derive(password: string, salt = to64(crypto.getRandomValues(new Uint8Array(16)))) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, [
    'deriveKey',
  ]);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', iterations: 600000, hash: 'SHA-256', salt: from64(salt) },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  return { key, salt };
}
export type Secret = Awaited<ReturnType<typeof derive>>;
export async function protectBook(secret: Secret, book: Book): Promise<Envelope> {
  return {
    format: 'deka:sealed:v1',
    salt: secret.salt,
    cipher: await seal(secret.key, JSON.stringify(book), 'deka:sealed:v1'),
  };
}
export async function readBook(secret: Secret, box: Envelope) {
  if (box.format !== 'deka:sealed:v1' || secret.salt !== box.salt) throw Error('Wrong diary format');
  return validate(JSON.parse(dec.decode(await openBox(secret.key, box.cipher, box.format))));
}
