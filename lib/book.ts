const ORIGINAL_DEDICATION =
  'I didn’t know what I was looking for —\nuntil I found you.\n\nSomewhere between our conversations, our favorite songs,\nyour little ways of caring, and all the moments that are just ours,\nyou became someone incredibly special to me.\n\nI love your voice, your eyes, your positivity, your heart,\nand even the tiny things you probably don’t realize I notice.\nYou make me feel understood, cared for,\nand ridiculously lucky to call you my girl. ♡';
export const flowLetter = (value: string) =>
  value === ORIGINAL_DEDICATION
    ? value
        .split('\n\n')
        .map((block) => block.replaceAll('\n', ' '))
        .join('\n\n')
    : value;
const DEFAULT_DEDICATION = flowLetter(ORIGINAL_DEDICATION);
import type { JSONContent } from '@tiptap/react';
export interface Entry {
  id: string;
  date: string;
  mood: string;
  weather: string;
  text: string;
  image: string;
  audio: string;
  rich?: JSONContent;
}
export interface Book {
  entries: Entry[];
  dedication: string;
  dedicationPhoto: string;
  letter?: JSONContent;
  love?: { from: string; note: string; id: string };
}
export const FIRST = '25.06.2026',
  BIRTHDAY = '09.09.2026';
export const moods = ['💛', '❤️', '🥹', '😂', '🫶', '🌙', '✨', '🌸'];
export const weather = ['☀️', '🌤️', '🌧️', '⛅', '🌙', '☁️', '🌈'];
export const blank = (id: string, date: string): Entry => ({
  id,
  date,
  mood: '💛',
  weather: '☀️',
  text: '',
  image: '',
  audio: '',
});
export function fresh(): Book {
  return {
    dedication: DEFAULT_DEDICATION,
    dedicationPhoto: '',
    entries: [
      {
        ...blank('first', FIRST),
        text: 'The day we met.\n\nI wish I could go back for a minute and tell myself to pay attention. I’d want to remember every little thing about you.',
      },
      {
        ...blank('birthday', BIRTHDAY),
        mood: '🎂',
        text: 'Happy birthday, my girl. From this page onward, we write our story together. ♡',
      },
    ],
  };
}
export function dateISO(value: string) {
  return value.split('.').reverse().join('-');
}
export function validDate(value: string) {
  if (!/^\d{2}\.\d{2}\.\d{4}$/.test(value)) return false;
  const d = new Date(dateISO(value) + 'T12:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === dateISO(value);
}
export function pretty(value: string) {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(
    new Date(dateISO(value) + 'T12:00'),
  );
}
export function nextDate(entries: Entry[]) {
  if (!entries.length) return FIRST;
  const latest = entries.reduce((a, e) => (dateISO(e.date) > a ? dateISO(e.date) : a), '');
  const d = new Date(latest + 'T12:00Z');
  d.setUTCDate(d.getUTCDate() + 1);
  return d.getUTCFullYear() > 9999 ? FIRST : d.toISOString().slice(0, 10).split('-').reverse().join('.');
}
export function plain(value: string): JSONContent {
  return {
    type: 'doc',
    content: value
      .split('\n')
      .map((line) =>
        line ? { type: 'paragraph', content: [{ type: 'text', text: line }] } : { type: 'paragraph' },
      ),
  };
}
function bad(): never {
  throw new Error('This backup is damaged or in another format. Your current book is unchanged.');
}
function normalize(node: JSONContent, depth = 0): JSONContent {
  if (!node || typeof node !== 'object' || depth > 40 || (!depth && node.type !== 'doc')) return bad();
  const t = node.type || '';
  if (t === 'text') {
    if (typeof node.text !== 'string' || !node.text) return bad();
    const marks = node.marks?.map((m) => {
      if (!['bold', 'italic', 'strike'].includes(m.type)) return bad();
      return { type: m.type };
    });
    return { type: t, text: node.text, ...(marks?.length ? { marks } : {}) };
  }
  if (t === 'hardBreak') return { type: t };
  if (
    !['doc', 'paragraph', 'heading', 'blockquote', 'bulletList', 'listItem', 'orderedList'].includes(
      t,
    ) ||
    (depth > 0 && t === 'doc')
  )
    return bad();
  const content = (node.content || []).map((child) => normalize(child, depth + 1));
  return {
    type: t,
    ...(t === 'heading' ? { attrs: { level: 2 } } : {}),
    ...(content.length ? { content } : {}),
  };
}
function field(x: unknown) {
  if (typeof x !== 'string') return bad();
  return x;
}
function media(x: unknown, type: string) {
  const s = field(x);
  if (
    s &&
    (!s.startsWith('data:' + type + '/') ||
      !/^data:[a-z]+\/[a-zA-Z0-9.+-]+(?:;codecs=[a-zA-Z0-9.]+)?;base64,/.test(s))
  )
    return bad();
  return s;
}
export function validate(value: unknown): Book {
  const v = value as Book;
  if (!v || !Array.isArray(v.entries)) return bad();
  const ids = new Set<string>();
  const entries = v.entries.map((e) => {
    if (!e || !field(e.id) || ids.has(e.id) || !validDate(field(e.date))) return bad();
    ids.add(e.id);
    return {
      id: e.id,
      date: e.date,
      mood: field(e.mood),
      weather: field(e.weather),
      text: field(e.text),
      image: media(e.image, 'image'),
      audio: media(e.audio, 'audio'),
      ...(e.rich ? { rich: normalize(e.rich) } : {}),
    };
  });
  return {
    dedication: field(v.dedication),
    dedicationPhoto: media(v.dedicationPhoto ?? '', 'image'),
    entries,
    ...(v.letter ? { letter: normalize(v.letter) } : {}),
    ...(v.love
      ? { love: { id: field(v.love.id), note: field(v.love.note), from: field(v.love.from) } }
      : {}),
  };
}
export function mergePages(current: Book, other: Book) {
  const result = { ...current, entries: [...current.entries] };
  const original = fresh();
  if (
    other.dedication !== current.dedication ||
    other.dedicationPhoto !== current.dedicationPhoto ||
    JSON.stringify(other.letter) !== JSON.stringify(current.letter)
  ) {
    if (current.dedication === original.dedication && !current.letter && !current.dedicationPhoto) {
      result.dedication = other.dedication;
      result.dedicationPhoto = other.dedicationPhoto;
      result.letter = other.letter;
    } else if (other.dedication !== original.dedication || other.letter || other.dedicationPhoto) {
      if (!result.entries.some((e) => e.image === other.dedicationPhoto && e.text === other.dedication))
        result.entries.push({
          ...blank(crypto.randomUUID(), FIRST),
          text: other.dedication,
          rich: other.letter,
          image: other.dedicationPhoto,
        });
    }
  }
  for (const row of other.entries) {
    const signature = JSON.stringify({ ...row, id: '' });
    if (result.entries.some((e) => JSON.stringify({ ...e, id: '' }) === signature)) continue;
    const match = result.entries.findIndex((e) => e.id === row.id);
    if (match < 0) result.entries.push(row);
    else if (original.entries.some((e) => JSON.stringify(e) === JSON.stringify(result.entries[match])))
      result.entries[match] = row;
    else result.entries.push({ ...row, id: crypto.randomUUID() });
  }
  return result;
}
export function backup(value: Book | string) {
  const url = URL.createObjectURL(
    new Blob([typeof value === 'string' ? value : JSON.stringify(value)], { type: 'application/json' }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = 'deka-' + new Date().toISOString().slice(0, 10) + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
