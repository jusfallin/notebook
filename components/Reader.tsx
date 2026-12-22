'use client';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Feather,
  Heart,
  LockKeyhole,
  Maximize2,
  Minimize2,
  Search,
} from 'lucide-react';
import { photosOf, isLocked, pretty, titleOf, type Entry, type Book, FIRST } from '../lib/book';
import { Celestial } from './Atmosphere';
import { Flourish, Rustle } from './Pieces';
import Letter from './Letter';

type Props = {
  book: Book;
  index: number;
  entries: Entry[];
  now: string;
  bookmark: () => void;
  onTurn: (id: string) => void;
  edit: () => void;
  close: () => void;
  find: () => void;
  zoom: (id: string, pos: number) => void;
  sound: boolean;
  dialog: boolean;
};
type Flip = { from: number; to: number; dx: number; running: boolean };
export default function Reader({
  book,
  index,
  entries,
  now,
  bookmark,
  onTurn,
  edit,
  close,
  find,
  zoom,
  sound,
  dialog,
}: Props) {
  const [flip, setFlip] = useState<Flip | null>(null),
    [closing, setClosing] = useState(false),
    [full, fullscreen] = useState(false);
  const [focus, focusMode] = useState(false);
  const press = useRef<{ x: number; y: number; id: number; moving: boolean } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const frame = useRef<HTMLElement>(null);
  const count = entries.length + 1;
  const entry = entries[index - 1];
  const marked = entry ? entry.bookmark : book.dedicationBookmark;
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => {
    const sync = () => fullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', sync);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      clearTimeout(timer.current);
    };
  }, []);
  useEffect(() => {
    frame.current?.querySelectorAll<HTMLElement>('.leaf, .spread').forEach((el) => {
      el.scrollTop = 0;
    });
  }, [index]);
  async function expand() {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    if (focus) {
      focusMode(false);
      return;
    }
    try {
      await document.documentElement.requestFullscreen();
    } catch {
      focusMode(true);
    }
  }
  function leave() {
    if (flip?.running || closing) return;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    if (reduced()) {
      close();
      return;
    }
    setClosing(true);
    Rustle(sound);
    timer.current = window.setTimeout(close, 395);
  }
  function turn(to: number, progress = 0) {
    if (flip?.running || closing) return;
    if (to < 0 || to >= count || to === index) {
      setFlip(null);
      return;
    }
    const id = entries[to - 1]?.id || '';
    Rustle(sound);
    if (reduced()) {
      onTurn(id);
      setFlip(null);
      return;
    }
    setFlip({ from: index, to, dx: progress, running: true });
    timer.current = window.setTimeout(() => {
      onTurn(id);
      setFlip(null);
    }, 460);
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        dialog ||
        e.defaultPrevented ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        (e.target as HTMLElement)?.closest?.('input,textarea,audio,[contenteditable]')
      )
        return;
      if (e.key === 'ArrowRight' || (e.key === ' ' && !(e.target instanceof HTMLButtonElement))) {
        e.preventDefault();
        turn(index + 1);
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        turn(index - 1);
      }
      if (e.key.toLowerCase() === 'e') edit();
      if (e.key === 'Escape' && !full) {
        if (focus) focusMode(false);
        else leave();
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  function drag(e: PointerEvent<HTMLElement>) {
    const d = press.current;
    if (!d || d.id !== e.pointerId) return;
    const x = e.clientX - d.x,
      y = e.clientY - d.y;
    if (!d.moving) {
      if (Math.abs(y) > 10 && Math.abs(y) > Math.abs(x)) {
        press.current = null;
        return;
      }
      if (Math.abs(x) < 10) return;
      d.moving = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const to = index + (x < 0 ? 1 : -1);
    if (to < 0 || to >= count || reduced()) {
      setFlip(null);
      return;
    }
    setFlip({
      from: index,
      to,
      dx: Math.min(0.88, (Math.abs(x) / e.currentTarget.clientWidth) * 1.45),
      running: false,
    });
  }
  function end(e: PointerEvent<HTMLElement>) {
    const d = press.current;
    press.current = null;
    if (!d || d.id !== e.pointerId || !d.moving) return;
    const x = e.clientX - d.x;
    if (
      Math.abs(x) > Math.min(68, e.currentTarget.clientWidth * 0.16) &&
      Math.abs(x) > Math.abs(e.clientY - d.y) * 1.12
    )
      turn(index + (x < 0 ? 1 : -1), flip?.dx);
    else setFlip(null);
  }
  function face(i: number, left: boolean) {
    const e = entries[i - 1],
      locked = isLocked(e, now);
    const photos = photosOf(book, e);
    const heading = titleOf(e),
      stamp = e ? e.date : FIRST;
    if (left)
      return (
        <div className="picture-page">
          <div className="folio-label">
            D <Heart fill="currentColor" /> B
          </div>
          {photos.length && !locked ? (
            <div className="keepsakes">
              {photos.map((p, j) => (
                <button
                  className="polaroid"
                  key={j}
                  onClick={() => zoom(e?.id || '', j)}
                  aria-label={'View whole photo ' + (j + 1)}
                >
                  <img src={p.src} alt={p.caption} loading="lazy" draggable={false} decoding="async" />
                  <span>{p.caption || pretty(stamp)}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="star-print">
              <Celestial />
              <span>{locked ? 'Sealed with love' : pretty(stamp)}</span>
            </div>
          )}
          {e?.audio && !locked && <audio src={e.audio} controls preload="none" />}
          <div className="small-rule">✧</div>
        </div>
      );
    return (
      <div className="text-page">
        <div className="page-meta">
          <span>{locked ? 'A surprise letter' : e ? pretty(stamp) : 'The first letter'}</span>
          {!locked && e && (
            <span>
              {e.mood} {e.weather}
            </span>
          )}
        </div>
        {locked ? (
          <div className="sealed">
            <LockKeyhole />
            <h1>For another day</h1>
            <p>Open on {pretty(e!.unlock!.split('-').reverse().join('.'))}.</p>
          </div>
        ) : (
          <>
            <h1>{heading}</h1>
            <Flourish />
            <Letter text={e ? e.text : book.dedication} rich={e ? e.rich : book.letter} />
            {!e && <div className="sign">Yours, always ♡</div>}
          </>
        )}
        <span className="folio-number">{String(i + 1).padStart(2, '0')}</span>
      </div>
    );
  }
  const forward = flip && flip.to > flip.from;
  const left = flip && !forward ? flip.to : index,
    right = flip && forward ? flip.to : index;
  return (
    <section
      ref={frame}
      className={'reader' + (closing ? ' closing' : '') + (focus || full ? ' immersive' : '')}
    >
      <header className="reader-head">
        <button className="glass circle" aria-label="Back to diary room" onClick={leave}>
          <ArrowLeft />
        </button>
        <div className="reader-title">
          DEKA <Heart size={13} fill="currentColor" />
        </div>
        <div className="tools">
          <button className="glass circle" title="Find a page" aria-label="Find a page" onClick={find}>
            <Search />
          </button>
          <button
            className="glass circle"
            title={marked ? 'Remove bookmark' : 'Bookmark page'}
            aria-label="Bookmark page"
            aria-pressed={!!marked}
            onClick={bookmark}
          >
            <Bookmark fill={marked ? 'currentColor' : 'none'} />
          </button>
          <button
            className="glass circle"
            title="Fullscreen"
            aria-label="Fullscreen"
            aria-pressed={full || focus}
            onClick={expand}
          >
            {full || focus ? <Minimize2 /> : <Maximize2 />}
          </button>
          {!isLocked(entry, now) && (
            <button
              className="glass pill edit"
              aria-label="Edit diary in workspace"
              onClick={() => {
                if (document.fullscreenElement) void document.exitFullscreen();
                edit();
              }}
            >
              <Feather />
              <span>Edit</span>
            </button>
          )}
        </div>
      </header>
      <div className="binding">
        <article
          className="spread"
          aria-label="Notebook spread"
          onPointerDown={(e) => {
            if (
              !e.isPrimary ||
              e.button !== 0 ||
              flip?.running ||
              closing ||
              (e.target as HTMLElement).closest('audio')
            )
              return;
            press.current = { x: e.clientX, y: e.clientY, id: e.pointerId, moving: false };
          }}
          onPointerMove={drag}
          onPointerUp={end}
          onPointerCancel={() => {
            press.current = null;
            if (!flip?.running) setFlip(null);
          }}
          onClickCapture={(e) => {
            if (flip) {
              e.preventDefault();
              e.stopPropagation();
            }
          }}
        >
          <section key={'left' + left} className="leaf left">
            {face(left, true)}
          </section>
          <section key={'right' + right} className="leaf right">
            {face(right, false)}
          </section>
          {flip && (
            <div
              aria-hidden="true"
              inert
              className={'sheet ' + (forward ? 'next' : 'prev') + (flip.running ? ' turning' : '')}
              style={{ '--angle': (forward ? -1 : 1) * flip.dx * 180 + 'deg' } as React.CSSProperties}
            >
              <div className="leaf recto">{face(flip.from, !forward)}</div>
              <div className="leaf verso">{face(flip.to, !!forward)}</div>
            </div>
          )}
          <div aria-hidden="true" className="spine" />
        </article>
      </div>
      <footer className="pager glass">
        <button
          className="circle"
          aria-label="Previous page"
          disabled={!index || !!flip}
          onClick={() => turn(index - 1)}
        >
          <ChevronLeft />
        </button>
        <button className="page-count" aria-label="Date navigation" onClick={find}>
          <CalendarDays />
          <span aria-live="polite">
            {index + 1} / {count}
          </span>
        </button>
        <button
          className="circle"
          aria-label="Next page"
          disabled={index + 1 >= count || !!flip}
          onClick={() => turn(index + 1)}
        >
          <ChevronRight />
        </button>
      </footer>
    </section>
  );
}
