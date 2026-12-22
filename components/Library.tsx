'use client';
import { useState } from 'react';
import {
  Bookmark,
  CalendarDays,
  ChevronRight,
  Feather,
  Heart,
  LockKeyhole,
  Search,
  X,
} from 'lucide-react';
import {
  dateISO,
  FIRST,
  isLocked,
  photosOf,
  pretty,
  sorted,
  titleOf,
  type Book,
  type Entry,
} from '../lib/book';
type Filter = 'All' | 'Timeline' | 'Favourites' | 'Bookmarks' | 'Drafts' | 'Letters';
type Props = {
  book: Book;
  now: string;
  reader?: boolean;
  open: (id: string) => void;
  edit?: (id: string) => void;
  star?: (id: string) => void;
  add?: () => void;
};
export function Library({ book, now, reader = false, open, edit, star, add }: Props) {
  const [filter, choose] = useState<Filter>('All'),
    [q, search] = useState(''),
    [date, select] = useState('');
  const view: Filter[] = reader
    ? ['All', 'Timeline', 'Bookmarks', 'Favourites']
    : ['All', 'Timeline', 'Favourites', 'Bookmarks', 'Drafts', 'Letters'];
  const visible = sorted(book.entries.filter((e) => !reader || !e.draft));
  const items: (Entry | undefined)[] = [undefined, ...visible];
  const rows = items.filter((e) => {
    if (filter === 'Favourites' && !e?.favourite) return false;
    if (filter === 'Bookmarks' && !(e ? e.bookmark : book.dedicationBookmark)) return false;
    if (filter === 'Drafts' && !e?.draft) return false;
    if (filter === 'Letters' && e && !e.unlock) return false;
    if (date && dateISO(e?.date || FIRST) !== date) return false;
    const words =
      isLocked(e, now) && !e?.draft
        ? ['Sealed letter']
        : [titleOf(e), e ? e.text : book.dedication, ...photosOf(book, e).map((p) => p.caption)];
    return [...words, e?.date || FIRST, pretty(e?.date || FIRST)]
      .join(' ')
      .toLocaleLowerCase()
      .includes(q.trim().toLocaleLowerCase());
  });
  return (
    <section className={'index-page' + (filter === 'Timeline' ? ' timeline' : '')}>
      {!reader && (
        <div className="row-title">
          <h1>{filter === 'Timeline' ? 'Memory timeline' : 'Our diary'}</h1>
          <button className="primary" onClick={add}>
            <Feather />
            New page
          </button>
        </div>
      )}
      <div className="lookup">
        <label className="search">
          <Search />
          <input
            aria-label="Search pages"
            type="search"
            value={q}
            onChange={(e) => search(e.target.value)}
            placeholder="Search words, dates or captions"
          />
        </label>
        <label className="by-date">
          <CalendarDays />
          <input
            type="date"
            aria-label="Jump to date"
            value={date}
            onChange={(e) => select(e.target.value)}
          />
        </label>
        {date && (
          <button className="circle" aria-label="Clear date" onClick={() => select('')}>
            <X />
          </button>
        )}
      </div>
      <nav className="filters" aria-label="Filter pages">
        {view.map((f) => (
          <button key={f} aria-pressed={f === filter} onClick={() => choose(f)}>
            {f}
            {f === 'Drafts' ? ' · ' + visible.filter((e) => e.draft).length : ''}
          </button>
        ))}
      </nav>
      <div className="memory-list">
        {rows.map((e, i) => {
          const locked = isLocked(e, now) && !e?.draft;
          const date = e?.date || FIRST,
            stamp = pretty(date);
          const photo = locked ? undefined : photosOf(book, e)[0];
          const newMonth = i === 0 || date.slice(3) !== (rows[i - 1]?.date || FIRST).slice(3);
          const id = e?.id || '';
          return (
            <div key={id} className="memory">
              {newMonth && <h3>{stamp.slice(stamp.indexOf(' ') + 1)}</h3>}
              <div className="memory-row">
                <button className="memory-link" onClick={() => open(id)}>
                  <span className="thumb">
                    {locked ? (
                      <LockKeyhole />
                    ) : photo ? (
                      <img alt="" src={photo.src} loading="lazy" decoding="async" />
                    ) : (
                      e?.mood || <Heart />
                    )}
                  </span>
                  <span>
                    <small>
                      {stamp}
                      {e?.draft ? '  ·  Draft' : ''}
                      {e?.unlock && !locked ? '  ·  Letter' : ''}
                    </small>
                    <strong>
                      {locked ? 'Sealed letter' : titleOf(e)}
                      {(e ? e.bookmark : book.dedicationBookmark) && <Bookmark fill="currentColor" />}
                    </strong>
                    <span>
                      {locked
                        ? 'Opens ' + pretty(e!.unlock!.split('-').reverse().join('.'))
                        : (e ? e.text : book.dedication).slice(0, 170) || 'No writing yet'}
                    </span>
                  </span>
                </button>
                {e && star && !locked && (
                  <button
                    className="circle"
                    aria-label={'Favourite ' + titleOf(e)}
                    aria-pressed={!!e.favourite}
                    onClick={() => star(id)}
                  >
                    <Heart fill={e.favourite ? 'currentColor' : 'none'} />
                  </button>
                )}
                {edit && !locked ? (
                  <button className="circle" aria-label={'Edit ' + titleOf(e)} onClick={() => edit(id)}>
                    <Feather />
                  </button>
                ) : (
                  <ChevronRight aria-hidden="true" />
                )}
              </div>
            </div>
          );
        })}
      </div>
      {rows.length === 0 && (
        <p className="empty">
          {q || date
            ? 'No pages match this search.'
            : filter === 'Bookmarks'
              ? 'Bookmark a page while reading to find it here.'
              : filter === 'Drafts'
                ? 'Unfinished pages will wait for you here.'
                : 'Tap the heart on a page to save it here.'}
        </p>
      )}
    </section>
  );
}
export type Picture = {
  src: string;
  caption: string;
  id: string;
  pos: number;
  title: string;
  date: string;
  draft: boolean;
};
export function pictures(book: Book, now: string, reader = false): Picture[] {
  return [undefined, ...sorted(book.entries)].flatMap((e) =>
    (reader && e?.draft) || (!e?.draft && isLocked(e, now))
      ? []
      : photosOf(book, e).map((p, pos) => ({
          ...p,
          pos,
          id: e?.id || '',
          date: e?.date || FIRST,
          title: titleOf(e),
          draft: !!e?.draft,
        })),
  );
}
export function Gallery({
  photos,
  zoom,
  add,
}: {
  photos: Picture[];
  zoom: (id: string, pos: number) => void;
  add: () => void;
}) {
  return (
    <section className="album">
      <div className="row-title">
        <h1>Gallery</h1>
        <button className="primary" onClick={add}>
          <Feather />
          New page
        </button>
      </div>
      {photos.length ? (
        <div className="gallery">
          {photos.map((p) => (
            <button key={p.id + '-' + p.pos} className="polaroid" onClick={() => zoom(p.id, p.pos)}>
              <img src={p.src} alt={p.caption || p.title} loading="lazy" decoding="async" />
              <span>{p.caption || p.title}</span>
              <small>
                {pretty(p.date)}
                {p.draft ? ' · Draft' : ''}
              </small>
            </button>
          ))}
        </div>
      ) : (
        <p className="empty">Your photos will appear here. Add one to a page from the writing desk.</p>
      )}
    </section>
  );
}
