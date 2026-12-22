'use client';
import { useEffect, useReducer, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Download,
  Feather,
  Heart,
  LockKeyhole,
  Mail,
  MonitorSmartphone,
  RefreshCw,
  Settings2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  backup,
  blank,
  FIRST,
  isLocked,
  nextDate,
  photosOf,
  pretty,
  sorted,
  titleOf,
  today,
  type Entry,
} from '../lib/book';
import type { Session } from '../lib/session';
import { Mark, Modal } from './Pieces';
import { Atmosphere, Sound } from './Atmosphere';
import DiaryRoom from './DiaryRoom';
import Reader from './Reader';
import Letter from './Letter';
import LiquidTabs from './LiquidTabs';
import { Gallery, Library, pictures } from './Library';
const Desk = dynamic(() => import('./Desk'), {
  ssr: false,
  loading: () => <p role="status">Opening the writing desk…</p>,
});
const Settings = dynamic(() => import('./Settings'), { ssr: false });
type Mode = 'home' | 'reader' | 'library' | 'desk' | 'gallery';
type Panel = 'find' | 'settings' | 'status' | 'note' | 'photo' | null;
type Props = {
  session: Session;
  initialWrite: boolean;
  sound: boolean;
  toggle: () => void;
  lock: () => void;
};
export default function Notebook({ session: s, initialWrite, sound, toggle, lock }: Props) {
  const [, refresh] = useReducer((x) => x + 1, 0);
  const [mode, go] = useState<Mode>(initialWrite ? 'desk' : 'home'),
    [panel, dialog] = useState<Panel>(null);
  const [active, select] = useState(() => {
      const last = s.book.entries.find((e) => e.id === s.position);
      return last && (last.draft || !isLocked(last)) ? last.id : '';
    }),
    [loading, busy] = useState(false);
  const [message, notify] = useState(
    s.recovered ? 'Recovered an encrypted draft from this device.' : '',
  );
  const [note, compose] = useState(''),
    [photo, setPhoto] = useState({ id: '', pos: 0 }),
    [large, zoom] = useState(false);
  const [now, setNow] = useState(today),
    [printing, setPrint] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [logged, leaving] = useState(false);
  const [syncError, report] = useState('');
  const book = s.book;
  const entries = sorted(book.entries.filter((e) => !e.draft));
  const index = entries.findIndex((e) => e.id === s.position) + 1;
  const reader = entries[index - 1];
  const current = book.entries.find((e) => e.id === active);
  const shared = !!s.vault;
  const photos = pictures(book, now, mode === 'reader');
  const picIndex = photos.findIndex((p) => p.id === photo.id && p.pos === photo.pos);
  const selected = photos[picIndex];
  const status = {
    saved: shared ? 'Synced' : 'Saved here',
    offline: 'Offline',
    saving: 'Saving…',
    failed: 'Save failed',
    conflict: 'Two versions',
    checking: 'Checking…',
    expired: 'Sign in again',
  }[s.status];
  const revision = useRef(s.remoteVersion);
  const locked = useRef(false);
  const activeLock = useRef<() => void>(() => {});
  useEffect(() => s.connect(refresh), [s]);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => notify(''), 4400);
    return () => clearTimeout(t);
  }, [message]);
  useEffect(() => {
    if (s.status === 'conflict') {
      setConflict(true);
      dialog('status');
    }
    if (s.status === 'expired') dialog('status');
  }, [s.status]);
  useEffect(() => {
    if (s.remoteVersion !== revision.current) {
      revision.current = s.remoteVersion;
      if (panel === 'photo' || panel === 'note' || panel === 'find') dialog(null);
      if (active && !current) {
        select('');
        if (mode === 'desk') go('library');
      }
      if (s.position && !reader) s.remember('');
    }
  }, [s.remoteVersion, active, current, reader, panel, mode, s]);
  useEffect(() => {
    window.scrollTo(0, 0);
    const t = setInterval(() => setNow(today()), 30000);
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 's' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        void s.save();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearInterval(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [mode, s]);
  useEffect(() => {
    if (!printing) return;
    const timer = setTimeout(() => {
      window.print();
      setPrint(false);
    }, 200);
    return () => clearTimeout(timer);
  }, [printing]);
  useEffect(() => {
    let last = Date.now();
    const check = () => {
      if (Date.now() - last > 20 * 60 * 1000) {
        last = Date.now();
        activeLock.current();
      }
    };
    const touch = () => {
      check();
      last = Date.now();
    };
    const timer = setInterval(check, 15000);
    window.addEventListener('keydown', touch);
    window.addEventListener('pointerdown', touch);
    window.addEventListener('wheel', touch);
    window.addEventListener('input', touch);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      window.removeEventListener('keydown', touch);
      window.removeEventListener('pointerdown', touch);
      window.removeEventListener('wheel', touch);
      window.removeEventListener('input', touch);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
  function visit(to: Mode) {
    if (loading) return;
    dialog(null);
    go(to);
  }
  function edit(id: string) {
    const row = book.entries.find((e) => e.id === id);
    if (row && !row.draft && isLocked(row, now)) {
      select('');
      visit('desk');
      return;
    }
    select(id);
    visit('desk');
  }
  function mark(id: string) {
    s.remember(id);
    select(id);
    refresh();
  }
  function read(id: string) {
    if (book.entries.find((e) => e.id === id)?.draft) return edit(id);
    mark(id);
    visit('reader');
  }
  function change(id: string, patch: Partial<Entry>) {
    s.change({ ...s.book, entries: s.book.entries.map((e) => (e.id === id ? { ...e, ...patch } : e)) });
  }
  function add(duplicate = false) {
    if (loading) return;
    const date = nextDate(book.entries),
      id = crypto.randomUUID();
    const row =
      duplicate && current
        ? { ...current, id, date, history: [], bookmark: false, favourite: false, unlock: undefined }
        : blank(id, date);
    s.change({ ...book, entries: [...book.entries, { ...row, draft: true }] });
    select(id);
    visit('desk');
  }
  function remove() {
    if (!current) return;
    s.change({ ...book, entries: book.entries.filter((e) => e.id !== current.id) });
    if (s.position === current.id) s.remember('');
    select('');
    visit('library');
    notify('Page removed.');
  }
  function openPhoto(id: string, pos: number) {
    setPhoto({ id, pos });
    zoom(false);
    dialog('photo');
  }
  function close() {
    dialog(null);
  }
  async function signOut() {
    if (locked.current || loading) return;
    locked.current = true;
    leaving(true);
    // A click during a save should still finish locking once the in-flight save settles.
    const until = Date.now() + 5000;
    while (s.busy && Date.now() < until) await new Promise((r) => setTimeout(r, 75));
    if (s.dirty && !s.busy && s.status !== 'expired' && s.status !== 'conflict') await s.save();
    if (s.busy || !(await s.lock())) {
      leaving(false);
      locked.current = false;
      dialog('status');
      return;
    }
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    lock();
  }
  activeLock.current = () => {
    void signOut();
  };
  function love() {
    if (!note.trim()) return;
    s.change({
      ...book,
      love: { note: note.trim(), id: crypto.randomUUID(), from: s.vault?.id || 'local' },
    });
    compose('');
    close();
    notify(shared ? 'Love note added to the shared diary.' : 'Note saved on this device.');
  }
  function statusPanel() {
    const trouble = s.status === 'conflict';
    return (
      <Modal
        title={trouble ? 'Two versions of this diary' : status}
        close={() => {
          if (!trouble) close();
        }}
      >
        {syncError && (
          <p className="alert" role="alert">
            {syncError}
          </p>
        )}
        {trouble ? (
          <>
            <p>
              A different copy was saved while you were writing. Merge keeps different pages side by
              side. Shared settings take priority.
            </p>
            <button
              className="primary full"
              onClick={() =>
                void s
                  .resolve(true)
                  .then(() => {
                    setConflict(false);
                    visit('library');
                  })
                  .catch(() => report('Reconnect and try again.'))
              }
            >
              Merge both copies
            </button>
            <details>
              <summary>Use the newer saved copy</summary>
              <p>This discards your unsaved changes.</p>
              <button
                className="danger"
                onClick={() =>
                  void s
                    .resolve(false)
                    .then(() => {
                      setConflict(false);
                      visit('library');
                    })
                    .catch(() => report('Reconnect and try again.'))
                }
              >
                Discard local changes
              </button>
            </details>
          </>
        ) : (
          <>
            <p>
              {s.status === 'expired'
                ? 'Your session expired. Lock and sign in again to continue.'
                : s.status === 'offline'
                  ? 'Reconnect to check for changes.'
                  : s.status === 'failed'
                    ? 'Couldn’t save your changes. Check your connection and available storage.'
                    : shared
                      ? 'Changes save automatically to your encrypted shared diary.'
                      : 'Saved in this browser only. Keep an encrypted backup before switching devices.'}
            </p>
            {s.dirty && (
              <p>
                {s.staged
                  ? 'An encrypted recovery copy is ready on this device.'
                  : 'Your latest changes have not been saved yet. Keep this tab open.'}
              </p>
            )}
            {s.status !== 'expired' && (
              <button
                className="primary full"
                disabled={s.busy}
                onClick={() =>
                  void s.refresh(true).then(() => {
                    if (s.status === 'saved') {
                      close();
                      notify(shared ? 'Up to date.' : 'Saved here.');
                    }
                  })
                }
              >
                <RefreshCw />
                {s.dirty ? 'Retry saving' : 'Check for changes'}
              </button>
            )}
            <button className="soft full" disabled={s.busy || logged || loading} onClick={signOut}>
              <LockKeyhole />
              Lock diary
            </button>
          </>
        )}
        <details>
          <summary>Emergency export</summary>
          <p>This saves a readable copy including your private photos and letters.</p>
          <button className="soft full" onClick={() => backup(book)}>
            <Download />
            Download readable JSON
          </button>
        </details>
      </Modal>
    );
  }
  const inStudio = mode !== 'home' && mode !== 'reader';
  return (
    <Atmosphere mode={'inside theme-' + (book.theme || 'rose') + ' ' + mode + '-view'}>
      <main className={'shell ' + (inStudio ? 'room' : '')}>
        {mode !== 'reader' && (
          <header className="mast topbar">
            {inStudio ? (
              <button
                aria-label="Back to diary room"
                className="to-home"
                onClick={() => visit('home')}
                disabled={loading}
              >
                <ArrowLeft />
                <Mark />
              </button>
            ) : (
              <Mark />
            )}
            {inStudio && (
              <LiquidTabs
                selected={mode === 'library' ? 0 : mode === 'desk' ? 1 : 2}
                disabled={loading}
                onSelect={(i) => (i === 1 ? edit(active) : visit(i === 0 ? 'library' : 'gallery'))}
              />
            )}
            <div className="tools">
              <button className={'glass pill status ' + s.status} onClick={() => dialog('status')}>
                {shared ? <Cloud /> : <MonitorSmartphone />}
                {status}
              </button>
              {!inStudio && <Sound on={sound} toggle={toggle} />}
              {inStudio && (
                <button
                  className="glass circle"
                  aria-label="Love note"
                  title="Love note"
                  onClick={() => dialog('note')}
                >
                  <Mail />
                </button>
              )}
              <button
                className="glass circle"
                aria-label="Settings"
                disabled={loading}
                title="Settings"
                onClick={() => dialog('settings')}
              >
                <Settings2 />
              </button>
              <button
                className="glass circle"
                aria-label="Lock diary"
                disabled={loading || logged}
                title="Lock diary"
                onClick={signOut}
              >
                <LockKeyhole />
              </button>
            </div>
          </header>
        )}
        {mode === 'home' && (
          <DiaryRoom
            book={book}
            current={reader}
            now={now}
            read={() => read(reader?.id || '')}
            write={() => visit('library')}
            album={() => visit('gallery')}
            anniversary={() => dialog('settings')}
            note={() => dialog('note')}
          />
        )}
        {mode === 'reader' && (
          <Reader
            key={s.remoteVersion}
            book={book}
            entries={entries}
            index={index}
            now={now}
            bookmark={() => {
              if (reader) change(reader.id, { bookmark: !reader.bookmark });
              else s.change({ ...book, dedicationBookmark: !book.dedicationBookmark });
            }}
            onTurn={mark}
            edit={() => edit(reader?.id || '')}
            close={() => visit('home')}
            find={() => dialog('find')}
            zoom={openPhoto}
            sound={sound}
            dialog={!!panel}
          />
        )}
        {(mode === 'library' || mode === 'gallery') && (
          <div key={mode} className="studio glass entrance">
            {mode === 'library' ? (
              <Library
                book={book}
                now={now}
                open={read}
                edit={edit}
                star={(id) =>
                  change(id, { favourite: !book.entries.find((e) => e.id === id)?.favourite })
                }
                add={() => add()}
              />
            ) : (
              <Gallery photos={photos} zoom={openPhoto} add={() => add()} />
            )}
          </div>
        )}
        {mode === 'desk' && (
          <Desk
            key={active + '-' + s.remoteVersion}
            session={s}
            entry={current}
            now={now}
            loading={loading}
            busy={busy}
            notify={notify}
            add={() => add()}
            close={() => visit('library')}
            duplicate={() => add(true)}
            remove={remove}
            zoom={(pos) => openPhoto(active, pos)}
            reading={() => read(active)}
          />
        )}
      </main>
      {panel === 'find' && (
        <Modal title="Find a page" wide close={close}>
          <Library book={book} now={now} reader open={read} />
        </Modal>
      )}
      {panel === 'settings' && (
        <Settings
          session={s}
          now={now}
          close={close}
          reset={() => {
            mark('');
            visit('library');
            notify('Backup applied.');
          }}
          print={() => {
            close();
            setPrint(true);
          }}
        />
      )}
      {(panel === 'status' || conflict) && statusPanel()}
      {panel === 'note' && (
        <Modal title="Love note" close={close}>
          {book.love ? (
            <div className="note hand">
              {book.love.note}
              <small> — {s.vault?.names[book.love.from] || book.love.from}</small>
            </div>
          ) : (
            <p>Leave a few words for the next time the diary opens.</p>
          )}
          <label className="field">
            New note
            <textarea
              value={note}
              maxLength={600}
              placeholder="I thought of you when…"
              onChange={(e) => compose(e.target.value)}
            />
          </label>
          <button className="primary full" disabled={!note.trim()} onClick={love}>
            <Heart />
            {book.love ? 'Replace note' : 'Save note'}
          </button>
        </Modal>
      )}
      {panel === 'photo' && selected && (
        <Modal title={selected.title} wide close={close}>
          <div className={'viewer' + (large ? ' enlarged' : '')}>
            <img alt={selected.caption || selected.title} src={selected.src} />
          </div>
          <p className="photo-caption">{selected.caption || pretty(selected.date)}</p>
          <div className="buttons">
            <button
              className="circle soft"
              aria-label="Previous photo"
              disabled={picIndex < 1}
              onClick={() => openPhoto(photos[picIndex - 1].id, photos[picIndex - 1].pos)}
            >
              <ChevronLeft />
            </button>
            <button
              className="circle soft"
              aria-label={large ? 'Fit photo' : 'Zoom in'}
              onClick={() => zoom(!large)}
            >
              {large ? <ZoomOut /> : <ZoomIn />}
            </button>
            <button className="primary" disabled={loading} onClick={() => read(selected.id)}>
              {selected.draft ? (
                <>
                  <Feather />
                  Edit draft
                </>
              ) : (
                <>
                  <BookOpen />
                  Read page
                </>
              )}
            </button>
            <button
              className="circle soft"
              aria-label="Next photo"
              disabled={picIndex + 1 >= photos.length}
              onClick={() => openPhoto(photos[picIndex + 1].id, photos[picIndex + 1].pos)}
            >
              <ChevronRight />
            </button>
          </div>
        </Modal>
      )}
      {message && (
        <div className="toast glass" role="status">
          {message}
        </div>
      )}
      {mode === 'reader' && ['failed', 'expired', 'offline'].includes(s.status) && !panel && (
        <button className="toast glass" onClick={() => dialog('status')}>
          {status} · Details
        </button>
      )}
      {printing && (
        <div className="printout">
          {[undefined, ...entries]
            .filter((e) => !isLocked(e, now))
            .map((e) => (
              <section key={e?.id || ''}>
                <h1>{titleOf(e)}</h1>
                <p>{pretty(e?.date || FIRST)}</p>
                <Letter text={e ? e.text : book.dedication} rich={e ? e.rich : book.letter} />
                {photosOf(book, e).map((p, i) => (
                  <figure key={i}>
                    <img src={p.src} alt={p.caption} />
                    <figcaption>{p.caption}</figcaption>
                  </figure>
                ))}
              </section>
            ))}
        </div>
      )}
    </Atmosphere>
  );
}
