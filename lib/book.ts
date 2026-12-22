import type { JSONContent } from '@tiptap/react';
export type Photo = { src: string; caption: string };
export type Revision = { at: number; text: string; rich?: JSONContent; title?: string };
export type Theme = 'rose' | 'lagoon' | 'violet';
export interface Entry {
  title?: string;
  draft?: boolean;
  favourite?: boolean;
  bookmark?: boolean;
  unlock?: string;
  caption?: string;
  photos?: Photo[];
  history?: Revision[];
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
  theme?: Theme;
  anniversary?: string;
  dedicationCaption?: string;
  dedicationBookmark?: boolean;
  dedicationHistory?: Revision[];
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
    dedication: 'For the two of us, and all the little things we want to remember.',
    dedicationPhoto: '',
    entries: [
      { ...blank('first', FIRST), text: 'This is where our story begins.' },
      { ...blank('birthday', BIRTHDAY), mood: '🎂', text: 'A wish for your birthday. ♡' },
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
function historyOf(list: Revision[]) {
  if (!Array.isArray(list)) return bad();
  return list.map((r) => {
    if (!Number.isSafeInteger(r.at) || r.at < 0 || r.at > 8640000000000000) return bad();
    return {
      at: r.at,
      text: field(r.text),
      ...(r.title !== undefined ? { title: field(r.title) } : {}),
      ...(r.rich ? { rich: normalize(r.rich) } : {}),
    };
  });
}
function iso(s: string) {
  if (!validDate(field(s).split('-').reverse().join('.'))) return bad();
  return s;
}
function bool(v: boolean) {
  if (typeof v !== 'boolean') return bad();
  return v;
}
export function validate(value: unknown): Book {
  const v = value as Book;
  if (!v || !Array.isArray(v.entries)) return bad();
  const ids = new Set<string>();
  const entries = v.entries.map((e) => {
    if (!e || !field(e.id) || ids.has(e.id) || !validDate(field(e.date))) return bad();
    ids.add(e.id);
    return {
      ...(e.title !== undefined ? { title: field(e.title) } : {}),
      ...(e.draft !== undefined ? { draft: bool(e.draft) } : {}),
      ...(e.favourite !== undefined ? { favourite: bool(e.favourite) } : {}),
      ...(e.bookmark !== undefined ? { bookmark: bool(e.bookmark) } : {}),
      ...(e.unlock ? { unlock: iso(e.unlock) } : {}),
      ...(e.caption !== undefined ? { caption: field(e.caption) } : {}),
      ...(e.photos
        ? { photos: e.photos.map((p) => ({ src: media(p.src, 'image'), caption: field(p.caption) })) }
        : {}),
      ...(e.history ? { history: historyOf(e.history) } : {}),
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
    ...(v.theme && ['rose', 'lagoon', 'violet'].includes(v.theme) ? { theme: v.theme } : {}),
    ...(v.anniversary ? { anniversary: iso(v.anniversary) } : {}),
    ...(v.dedicationCaption !== undefined ? { dedicationCaption: field(v.dedicationCaption) } : {}),
    ...(v.dedicationBookmark !== undefined ? { dedicationBookmark: bool(v.dedicationBookmark) } : {}),
    ...(v.dedicationHistory ? { dedicationHistory: historyOf(v.dedicationHistory) } : {}),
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
    other.dedicationCaption !== current.dedicationCaption ||
    JSON.stringify(other.letter) !== JSON.stringify(current.letter)
  ) {
    if (current.dedication === original.dedication && !current.letter && !current.dedicationPhoto) {
      result.dedication = other.dedication;
      result.dedicationPhoto = other.dedicationPhoto;
      result.letter = other.letter;
      result.dedicationCaption = other.dedicationCaption;
      result.dedicationHistory = other.dedicationHistory;
    } else if (other.dedication !== original.dedication || other.letter || other.dedicationPhoto) {
      if (
        !result.entries.some(
          (e) =>
            e.image === other.dedicationPhoto &&
            e.text === other.dedication &&
            e.caption === other.dedicationCaption &&
            JSON.stringify(e.rich) === JSON.stringify(other.letter),
        )
      )
        result.entries.push({
          ...blank(crypto.randomUUID(), FIRST),
          text: other.dedication,
          rich: other.letter,
          image: other.dedicationPhoto,
          caption: other.dedicationCaption,
          history: other.dedicationHistory,
        });
    }
  }
  for (const row of other.entries) {
    const signature = JSON.stringify({ ...row, id: '' });
    if (result.entries.some((e) => JSON.stringify({ ...e, id: '' }) === signature)) continue;
    const match = result.entries.findIndex((e) => e.id === row.id);
    if (match < 0) result.entries.push(row);
    else result.entries.push({ ...row, id: crypto.randomUUID() });
  }
  if (other.love && other.love.id !== current.love?.id) {
    if (!current.love) result.love = other.love;
    else if (!result.entries.some((e) => e.id === other.love!.id))
      result.entries.push({
        ...blank(other.love.id, FIRST),
        title: 'Recovered love note',
        text: other.love.note,
        draft: true,
      });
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

export function today() {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date());
}
export function countdown(from: string, now = today()) {
  const year = Number(now.slice(0, 4));
  function inYear(year: number) {
    const proposed = String(year) + from.slice(4);
    return validDate(proposed.split('-').reverse().join('.')) ? proposed : year + '-02-28';
  }
  const day = from > now ? from : inYear(year) < now ? inYear(year + 1) : inYear(year);
  return { day, days: Math.round((Date.parse(day) - Date.parse(now)) / 86400000) };
}
export function titleOf(entry?: Entry) {
  return !entry
    ? 'To my love,'
    : entry.title?.trim() ||
        (entry.date === FIRST
          ? 'When we met'
          : entry.date === BIRTHDAY
            ? 'Birthday wishes'
            : pretty(entry.date));
}
export function photosOf(book: Book, entry?: Entry): Photo[] {
  const src = entry ? entry.image : book.dedicationPhoto;
  const caption = entry ? entry.caption : book.dedicationCaption;
  return [...(src ? [{ src, caption: caption || '' }] : []), ...(entry?.photos || [])];
}
export function withPhotos(list: Photo[]) {
  return { image: list[0]?.src || '', caption: list[0]?.caption || '', photos: list.slice(1) };
}
export const isLocked = (entry: Entry | undefined, now = today()) =>
  !!entry?.unlock && entry.unlock > now;
export function snapshot(item: Pick<Entry, 'title' | 'text' | 'rich' | 'history'>, force = false) {
  const list = item.history || [];
  if (!force && list.length && Date.now() - list[0].at < 60000) return list;
  if (!item.text && !item.title && !item.rich) return list;
  return [{ at: Date.now(), text: item.text, rich: item.rich, title: item.title }, ...list].slice(0, 15);
}
export function sorted(rows: Entry[]) {
  return [...rows].sort((a, b) => dateISO(a.date).localeCompare(dateISO(b.date)));
}
