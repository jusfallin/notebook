'use client';
import { useEffect, useReducer, useRef, useState, ReactNode } from 'react';
import dynamic from 'next/dynamic';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bookmark,
  Check,
  ChevronRight,
  Copy,
  Download,
  Feather,
  Heart,
  ImagePlus,
  Images,
  LibraryBig,
  LockKeyhole,
  Maximize2,
  Music2,
  PenLine,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings2,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
  Printer,
  Cake,
  Cloud,
  MonitorSmartphone,
  Eye,
  Star,
  CalendarDays,
} from 'lucide-react';
import {
  blank,
  flowLetter,
  Book,
  Entry,
  BIRTHDAY,
  FIRST,
  backup,
  dateISO,
  nextDate,
  pretty,
  moods,
  weather,
  mergePages,
  validate,
  validDate,
} from '../lib/book';
import { hasLocal, localBook } from '../lib/storage';
import { Session } from '../lib/session';
import { Burst, Flourish, Mark, Modal, Rustle } from './Pieces';
import Letter from './Letter';
import DiaryRoom from './DiaryRoom';
const Writer = dynamic(() => import('./Writer'), {
  ssr: false,
  loading: () => <p>Opening the writing desk…</p>,
});
type Dialog =
  | 'pages'
  | 'gallery'
  | 'settings'
  | 'delete'
  | 'photo'
  | 'love'
  | 'restore'
  | 'attach'
  | 'merge'
  | 'remove'
  | 'dates'
  | 'conflict'
  | 'status'
  | 'discard';
type Props = {
  session: Session;
  initialWrite: boolean;
  sound: boolean;
  toggle: () => void;
  lock: () => void;
};

const phrases = [
  'I miss you.',
  'Can we stay here a little longer?',
  'You made my day.',
  'Come read what I wrote for you.',
];
type Flip = { prior: number; forward: boolean };

export default function Notebook({ session: s, initialWrite, sound, toggle, lock }: Props) {
  const [, refresh] = useReducer((x) => x + 1, 0);
  const [active, activate] = useState<string | null>(null),
    [write, writing] = useState(initialWrite);
  const [dialog, show] = useState<Dialog | null>(null),
    [search, setSearch] = useState('');
  const [preview, setPreview] = useState(false),
    [zoom, setZoom] = useState(false);
  const [turn, flip] = useState<Flip | null>(null);
  const [message, toast] = useState(''),
    [error, setError] = useState(''),
    [burst, setBurst] = useState(0);
  const [note, setNote] = useState(''),
    [remove, setRemove] = useState<'image' | 'audio'>('image');
  const [restore, setRestore] = useState<Book | null>(null),
    [local, setLocal] = useState(false);
  const [seen, setSeen] = useState('');
  const [opening, openBook] = useState(initialWrite);
  const [inRoom, setInRoom] = useState(!initialWrite);
  const [readingOnly, setReadingOnly] = useState(false);
  const [loading, busy] = useState(false),
    [drag, setDrag] = useState(false);
  const start = useRef<[number, number] | null>(null),
    timer = useRef(0),
    file = useRef<HTMLInputElement>(null),
    photo = useRef<HTMLInputElement>(null),
    audio = useRef<HTMLInputElement>(null);
  const article = useRef<HTMLElement>(null);
  const book = s.book,
    entries = book.entries,
    index = active === null ? 0 : entries.findIndex((e) => e.id === active) + 1;
  const entry = entries[index - 1],
    total = entries.length + 1,
    edit = write && !preview;
  const shared = !!s.vault;
  const actor = (id: string) => s.vault?.names?.[id] || (id === 'D' || id === 'B' ? id : 'You');
  const from = s.vault?.id || 'local';
  const hasNew = !!book.love && book.love.from !== from && seen !== book.love.id;
  const status = {
    saving: 'Saving…',
    saved: shared ? 'Synced' : 'Saved here',
    offline: 'Offline',
    failed: 'Not saved',
    conflict: 'Review edits',
    checking: 'Checking…',
  }[s.status];
  const date = nextDate(entries);
  useEffect(() => s.connect(refresh), [s]);
  useEffect(() => {
    const t = setTimeout(() => openBook(false), 1150);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    void hasLocal()
      .then(setLocal)
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => toast(''), 3200);
    return () => clearTimeout(t);
  }, [message]);
  useEffect(() => {
    if (s.status === 'conflict') {
      setInRoom(false);
      setReadingOnly(false);
      show('conflict');
    }
  }, [s.status]);
  useEffect(() => {
    if (!dialog) {
      setSearch('');
      setZoom(false);
      setError('');
    }
  }, [dialog]);
  useEffect(() => {
    if (active && index === 0) {
      activate(null);
      toast('That page was removed on another device.');
    }
  }, [active, index]);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    window.scrollTo(0, 0);
    article.current?.querySelectorAll('.leaf').forEach((el) => (el.scrollTop = 0));
  }, [index, write, preview, inRoom, readingOnly]);
  function open(name: Dialog | null) {
    setError('');
    show(name);
  }
  function navigate(i: number, editing = write, animate = false) {
    if (i < 0 || i >= total || loading) return;
    if (editing) setReadingOnly(false);
    if (
      animate &&
      i !== index &&
      !write &&
      !editing &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      clearTimeout(timer.current);
      flip({ prior: index, forward: i > index });
      timer.current = window.setTimeout(() => flip(null), 740);
    } else flip(null);
    if (i !== index) Rustle(sound);
    activate(entries[i - 1]?.id || null);
    writing(editing);
    setPreview(false);
    open(null);
  }
  function update(patch: Partial<Entry>, id = entry?.id) {
    s.change({ ...s.book, entries: s.book.entries.map((e) => (e.id === id ? { ...e, ...patch } : e)) });
  }
  function add(duplicate = false) {
    const id = crypto.randomUUID();
    const row = duplicate && entry ? { ...entry, date, id } : blank(id, date);
    s.change({ ...book, entries: [...entries, row] });
    flip(null);
    activate(id);
    writing(true);
    setPreview(false);
    open(null);
  }
  function jumpBirthday() {
    const b = entries.findIndex((e) => e.date === BIRTHDAY);
    if (b >= 0) return navigate(b + 1);
    const row = { ...blank(crypto.randomUUID(), BIRTHDAY), mood: '🎂' };
    s.change({ ...book, entries: [...entries, row] });
    activate(row.id);
    writing(true);
    setPreview(false);
    open(null);
  }
  function drop() {
    if (!entry) return;
    const left = entries.filter((e) => e.id !== entry.id);
    s.change({ ...book, entries: left });
    activate(left[Math.min(index - 1, left.length - 1)]?.id || null);
    open(null);
    toast('Page removed.');
  }
  function leave() {
    if (s.dirty || loading) {
      setReadingOnly(false);
      open('status');
      return;
    }
    lock();
  }
  function send() {
    const value = note.trim() || phrases[0];
    s.change({ ...book, love: { id: crypto.randomUUID(), note: value, from } });
    setNote('');
    setBurst((x) => x + 1);
    open(null);
    toast(shared ? 'Love note added to the shared diary.' : 'Love note saved on this device.');
  }
  async function attach(kind: 'audio' | 'image', f?: File) {
    if (!f || !edit || loading) return;
    const id = entry?.id;
    if (
      !f.type.startsWith(kind + '/') ||
      !f.size ||
      f.type === 'image/svg+xml' ||
      (kind === 'audio' && !id)
    ) {
      setError('Choose a supported ' + kind + ' file.');
      openFailure();
      return;
    }
    if (f.size > 16 * 1024 * 1024) {
      setError('Choose a file under 16 MB.');
      openFailure();
      return;
    }
    busy(true);
    try {
      const value = await new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onerror = reject;
        r.onload = () => resolve(String(r.result));
        r.readAsDataURL(f);
      });
      if (kind === 'image') {
        const img = new Image();
        img.src = value;
        await img.decode();
      } else if (!document.createElement('audio').canPlayType(f.type)) throw Error();
      if (id) update({ [kind]: value }, id);
      else s.change({ ...s.book, dedicationPhoto: value });
    } catch {
      setError('This browser can’t read that file. Try a JPEG, PNG or MP3.');
      openFailure();
    } finally {
      busy(false);
    }
  }
  function openFailure() {
    show('attach');
  }
  async function loadBackup(f?: File) {
    if (!f) return;
    try {
      const b = validate(JSON.parse(await f.text()));
      setRestore(b);
      open('restore');
    } catch {
      setError('Invalid backup. Your current diary is unchanged.');
    }
  }
  async function bringLocal() {
    try {
      const c = await localBook();
      setRestore(c.book);
      open('merge');
    } catch {
      setError('Couldn’t read the device diary. Try opening it from the cover.');
    }
  }
  function recovery(merge: boolean) {
    if (restore) {
      s.remoteVersion++;
      s.change(merge ? mergePages(book, restore) : restore);
      navigate(0, true);
      setRestore(null);
      toast(merge ? 'Device pages added.' : 'Backup restored.');
    }
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (inRoom || dialog || e.defaultPrevented) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void s.save();
        return;
      }
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        (e.target instanceof HTMLElement &&
          e.target.closest('input,textarea,[contenteditable],select,audio'))
      )
        return;
      if (!write && !turn) {
        if (e.key === 'ArrowRight' || (e.key === ' ' && !(e.target instanceof HTMLButtonElement))) {
          e.preventDefault();
          navigate(index + 1, false, true);
        }
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          navigate(index - 1, false, true);
        }
      }
      if (readingOnly) return;
      if (e.key.toLowerCase() === 'e') navigate(index, true);
      if (e.key.toLowerCase() === 'h') open('love');
      if (e.key === 'Escape' && write) navigate(index, false);
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  function photoSide(i: number) {
    const e = entries[i - 1],
      src = e ? e.image : book.dedicationPhoto;
    const birthday = e?.date === BIRTHDAY;
    const label = !e
      ? actor('D') + ' & ' + actor('B')
      : birthday
        ? 'Happy birthday, my girl'
        : e.date === FIRST
          ? 'The day we met'
          : pretty(e.date);
    const day = e?.date.split('.')[0];
    const month =
      e &&
      new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(
        new Date(dateISO(e.date) + 'T12:00'),
      );
    return (
      <div className="portrait">
        <div className="hanger">
          <span className="tape" />
          <button
            className={'polaroid' + (drag ? ' dragged' : '')}
            aria-disabled={readingOnly && !src ? true : undefined}
            onClick={() => { if (src) open('photo'); else if (!readingOnly) { if (edit) photo.current?.click(); else open('gallery'); } }}
            onDragOver={(ev) => {
              ev.preventDefault();
              if (edit) setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(ev) => {
              ev.preventDefault();
              setDrag(false);
              void attach('image', ev.dataTransfer.files[0]);
            }}
          >
            <span className="visually-hidden">
              {src ? 'View whole photo' : readingOnly ? 'Diary illustration' : edit ? 'Choose photo' : 'Open gallery'},{' '}
            </span>
            <span className={'picture' + (src ? '' : ' default-art')}>
              {e && !src ? (
                <span className={'calendar-art' + (birthday ? ' party' : '')}>
                  <span className="art-icons">
                    <Star />
                    <Heart />
                    <Star />
                  </span>
                  {birthday ? <Cake className="cake" /> : <b>{day}</b>}
                  <span className="hand">{birthday ? 'Make a wish' : month}</span>
                  <Flourish />
                </span>
              ) : (
                <img
                  alt={src ? 'Diary photograph' : ''}
                  width={540}
                  height={420}
                  src={src || '/twilight.webp'}
                />
              )}
              {src ? (
                <span className="expand">
                  <Maximize2 size={17} />
                </span>
              ) : null}
            </span>
            <span className="hand caption">
              {label} <Heart size={18} />
            </span>
          </button>
        </div>
        {edit && (
          <div className="attachments">
            <button className="soft" disabled={loading} onClick={() => photo.current?.click()}>
              <ImagePlus />
              {src ? 'Replace photo' : 'Add photo'}
            </button>
            {src && (
              <button
                className="soft icon"
                aria-label="Remove photo"
                onClick={() => {
                  setRemove('image');
                  open('remove');
                }}
              >
                <Trash2 />
              </button>
            )}
            {e && !e.audio && (
              <button
                disabled={loading}
                className="soft"
                onClick={() => audio.current?.click()}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  void attach('audio', event.dataTransfer.files[0]);
                }}
              >
                <Music2 />
                Add audio
              </button>
            )}
          </div>
        )}
        {e?.audio && (
          <div className="player">
            <audio src={e.audio} controls preload="metadata" aria-label="Memory audio" />
            {edit && (
              <button
                className="soft icon"
                aria-label="Remove audio"
                onClick={() => {
                  setRemove('audio');
                  open('remove');
                }}
              >
                <Trash2 />
              </button>
            )}
          </div>
        )}
        {!edit && !e?.audio && (
          <span className="book-date">
            <i />
            {!e ? 'D ♡ B' : e.mood + '   ' + e.weather}
            <i />
          </span>
        )}
      </div>
    );
  }
  function words(i: number) {
    const e = entries[i - 1],
      birthday = e?.date === BIRTHDAY;
    const text = e ? e.text : flowLetter(book.dedication),
      rich = e ? e.rich : book.letter;
    return (
      <div className="words">
        {e && edit ? (
          <div className="stamps">
            <label className="when">
              <CalendarDays />
              <input
                type="date"
                name="date"
                aria-label="Memory date"
                value={dateISO(e.date)}
                onChange={(ev) => {
                  const value = ev.target.value.split('-').reverse().join('.');
                  if (validDate(value)) update({ date: value });
                }}
              />
            </label>
            <button
              aria-label="Change mood"
              title="Change mood"
              onClick={() => update({ mood: moods[(moods.indexOf(e.mood) + 1) % moods.length] })}
            >
              {e.mood}
            </button>
            <button
              aria-label="Change weather"
              title="Change weather"
              onClick={() =>
                update({ weather: weather[(weather.indexOf(e.weather) + 1) % weather.length] })
              }
            >
              {e.weather}
            </button>
          </div>
        ) : null}
        <div className="headline">
          <h1>
            {!e
              ? 'To my love,'
              : birthday
                ? 'Birthday wishes'
                : e.date === FIRST
                  ? 'When we met'
                  : pretty(e.date)}
          </h1>
          {birthday ? <Cake className="mini" /> : <Flourish />}
        </div>
        {e && edit && i === 1 && e.date !== FIRST && (
          <button className="soft fix" onClick={() => open('dates')}>
            Set first date to 25 June 2026
          </button>
        )}
        {edit ? (
          <Writer
            key={(e?.id || 'dedication') + '-' + s.remoteVersion}
            letter={!e}
            text={text}
            rich={rich}
            onChange={(value, fmt) => {
              if (e) update({ text: value, rich: fmt }, e.id);
              else s.change({ ...s.book, dedication: value, letter: fmt });
            }}
          />
        ) : (
          <Letter text={text} rich={rich} />
        )}
        {!edit && !e && (
          <span className="sign hand">
            Yours, always <Heart size={20} />
          </span>
        )}
        {edit && e && (
          <div className="page-actions">
            <button className="soft" onClick={() => add(true)}>
              <Copy />
              Duplicate
            </button>
            <button className="danger-text" onClick={() => open('delete')}>
              <Trash2 />
              Delete page
            </button>
          </div>
        )}
      </div>
    );
  }
  const saveButton = (
    <button
      className={'status ' + s.status}
      aria-live="polite"
      onClick={() => {
        if (s.status === 'conflict') open('conflict');
        else open('status');
      }}
    >
      {s.status === 'saved' ? (
        shared ? (
          <Cloud />
        ) : (
          <MonitorSmartphone />
        )
      ) : s.status === 'saving' ? (
        <Save />
      ) : (
        <RefreshCw />
      )}
      {loading ? 'Reading file…' : status}
    </button>
  );
  const navigation = (
    <>
      <button
        className="edge"
        onClick={() => navigate(index - 1, write, true)}
        disabled={index === 0 || !!turn || loading}
        aria-label="Previous page"
      >
        <ArrowLeft />
        <span>Previous</span>
      </button>
      <button
        className="position"
        onClick={() => open('pages')}
        aria-label={index + 1 + ' / ' + total + ', browse pages'}
      >
        <Bookmark />
        <span>
          {index + 1} / {total}
        </span>
      </button>
      <button
        className="edge"
        onClick={() => navigate(index + 1, write, true)}
        disabled={index + 1 >= total || !!turn || loading}
        aria-label="Next page"
      >
        <span>Next</span>
        <ArrowRight />
      </button>
    </>
  );
  const matches = [
    { id: '', date: '', text: 'Our love letter', image: book.dedicationPhoto, mood: '♡' },
    ...entries,
  ]
    .map((row, i) => ({ ...row, i }))
    .filter((row) =>
      [row.text, row.date, row.date ? pretty(row.date) : book.dedication]
        .join(' ')
        .toLowerCase()
        .includes(search.toLowerCase()),
    );
  const source = entry ? entry.image : book.dedicationPhoto;
  const panel = (name: string, body: ReactNode, wide = false) => (
    <Modal title={name} close={() => open(null)} wide={wide}>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {body}
    </Modal>
  );
  function enterReader(editing = false, target = index, panelName: Dialog | null = null, finalView = !editing && (!panelName || panelName === 'pages')) {
    if (loading) return;
    setInRoom(false);
    setReadingOnly(finalView && !editing);
    openBook(false);
    navigate(Math.min(Math.max(target, 0), total - 1), editing);
    if (panelName) open(panelName);
  }
  function returnToRoom() {
    if (loading || s.status === 'conflict') return;
    clearTimeout(timer.current);
    flip(null);
    openBook(false);
    open(null);
    setInRoom(true);
  }
  if (inRoom) {
    return <DiaryRoom book={book} current={index} status={status} shared={shared} sound={sound} toggle={toggle}
      onRead={() => enterReader(false, index, null, true)} onWrite={() => enterReader(false, index, null, false)}
      onGallery={() => enterReader(false, index, 'gallery')} onPages={() => enterReader(false, index, 'pages')}
      onPage={(i) => enterReader(false, i)} onStatus={() => enterReader(false, index, s.status === 'conflict' ? 'conflict' : 'status')}
      onLock={() => { if (s.dirty || loading) { setInRoom(false); setReadingOnly(false); open('status'); } else leave(); }} />;
  }
  const old = turn?.prior ?? index;
  const left = turn?.forward ? old : index,
    right = turn && !turn.forward ? old : index;
  return (
    <main className={'room' + (readingOnly ? ' final-reader' : '')}>
      <style>{finalReaderCss}</style>
      <a href="#spread" className="skip">
        Skip to diary
      </a>
      {readingOnly ? (
        <header className="final-reader-bar" aria-label="Final diary reading view">
          <button className="frost icon" aria-label="Back to diary room" title="Back to diary room" onClick={returnToRoom} disabled={loading}><ArrowLeft size={19}/></button>
          <div className="final-reader-brand"><span>DEKA <Heart size={12} fill="currentColor"/></span><small>Our little universe</small></div>
          <button className="frost icon final-reader-sound" aria-pressed={sound} aria-label="Page sound" title="Page sound" onClick={toggle}>{sound ? <Volume2 size={18}/> : <VolumeX size={18}/>}</button>
          <button className="frost final-reader-edit" aria-label="Edit diary in workspace" title="Open editing workspace" disabled={loading || !!turn} onClick={() => enterReader(true, index, null, false)}><PenLine size={17}/><span>Edit</span></button>
        </header>
      ) : (<>
      <header className="topbar">
        <button title="Close diary" aria-label="DEKA, close diary" onClick={leave}>
          <Mark />
        </button>
        <nav aria-label="Notebook views">
          <button aria-pressed={!write} onClick={() => navigate(index, false)}>
            <BookOpen />
            Our diary
          </button>
          <button aria-pressed={write} onClick={() => navigate(index, true)}>
            <Feather />
            Writing desk
          </button>
          <button onClick={() => open('gallery')}>
            <Images />
            Gallery
          </button>
        </nav>
        <div className="utility">
          <button
            className="send"
            aria-label="Send love"
            onClick={() => {
              setSeen(book.love?.id || '');
              open('love');
            }}
          >
            <Heart fill="currentColor" />
            <span>Send love</span>
            {hasNew && <i />}
          </button>
          <button
            aria-label="Settings"
            title="Settings"
            onClick={() => open('settings')}
            className="frost icon"
          >
            <Settings2 />
          </button>
          <button
            aria-label={shared ? 'Lock diary' : 'Close device diary'}
            title={shared ? 'Lock diary' : 'Close device diary'}
            className="frost icon"
            onClick={leave}
          >
            <LockKeyhole />
          </button>
        </div>
      </header>
      <div style={{display:'flex', justifyContent:'center', flexWrap:'wrap', gap:8, width:'100%', margin:'8px auto 0'}}>
        <button className="frost" onClick={returnToRoom} disabled={loading || s.status === 'conflict'} style={{minHeight:44, padding:'8px 14px', fontSize:13}}><ArrowLeft size={17}/> Diary room</button>
        <button className="peach" onClick={() => enterReader(false, index, null, true)} disabled={loading || s.status === 'conflict' || !!turn} style={{minHeight:44, padding:'8px 14px', fontSize:13}}><BookOpen size={17}/> Final diary</button>
      </div>
      <div className="control">
        <button className="frost" onClick={() => open('pages')}>
          <LibraryBig />
          Pages
        </button>
        {saveButton}
        {write ? (
          <button className="frost" onClick={() => setPreview(!preview)}>
            {preview ? <PenLine /> : <Eye />}
            {preview ? 'Edit' : 'Preview'}
          </button>
        ) : (
          <button className="frost" onClick={() => navigate(index, true)}>
            <PenLine />
            Edit page
          </button>
        )}
        <button className="peach" disabled={loading} onClick={() => add()}>
          <Plus />
          New page
        </button>
      </div>
      </>)}
      <div
        className={'binding' + (write ? ' desk' : '') + (entry?.date === BIRTHDAY ? ' birthday' : '')}
      >
        <article
          id="spread"
          ref={article}
          className="spread"
          aria-label="Notebook spread"
          tabIndex={-1}
          onTouchStart={(e) => {
            start.current =
              !write && e.touches.length === 1 && !(e.target as HTMLElement).closest('audio')
                ? [e.touches[0].clientX, e.touches[0].clientY]
                : null;
          }}
          onTouchEnd={(e) => {
            if (!start.current || turn) return;
            const [x, y] = start.current;
            start.current = null;
            const dx = e.changedTouches[0].clientX - x,
              dy = e.changedTouches[0].clientY - y;
            if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6)
              navigate(index + (dx < 0 ? 1 : -1), false, true);
          }}
          onTouchCancel={() => (start.current = null)}
        >
          <section className="leaf left">
            {photoSide(left)}
            {turn?.forward && <div className="mobile-half">{photoSide(index)}</div>}
          </section>
          <section className="leaf right">
            {words(right)}
            {turn && !turn.forward && <div className="mobile-half">{words(index)}</div>}
          </section>
          {turn && (
            <div
              key={index}
              className={'sheet ' + (turn.forward ? 'forward' : 'backward')}
              aria-hidden="true"
              inert
            >
              <div className="leaf front">
                {turn.forward ? (
                  <>
                    <div className="mobile-half">{photoSide(old)}</div>
                    {words(old)}
                  </>
                ) : (
                  <>
                    {photoSide(old)}
                    <div className="mobile-half">{words(old)}</div>
                  </>
                )}
              </div>
              <div className="leaf back">{turn.forward ? photoSide(index) : words(index)}</div>
            </div>
          )}
          {opening && (
            <div className="cloth" aria-hidden="true">
              <div>
                <span className="hand">D ♡ B</span>
                <strong>DEKA</strong>
                <Flourish />
                <span className="hand">Our little universe</span>
              </div>
            </div>
          )}
          <div className="thread" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
          <div className="ribbon" aria-hidden="true">
            <Star fill="currentColor" size={13} />
          </div>
        </article>
      </div>
      <footer className="pager">
        {!readingOnly && saveButton}
        <div>{navigation}</div>
        {!readingOnly && <button
          className="icon frost sound"
          aria-label="Page sound"
          title="Page sound"
          aria-pressed={sound}
          onClick={toggle}
        >
          {sound ? <Volume2 /> : <VolumeX />}
        </button>}
      </footer>
      <input
        type="file"
        hidden
        ref={photo}
        accept="image/*"
        onChange={(e) => {
          void attach('image', e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <input
        type="file"
        hidden
        ref={audio}
        accept="audio/*"
        onChange={(e) => {
          void attach('audio', e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <input
        type="file"
        hidden
        ref={file}
        accept="application/json,.json"
        onChange={(e) => {
          void loadBackup(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {burst > 0 && <Burst key={burst} />}
      {message && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
      {dialog === 'pages' &&
        panel(
          'Our pages',
          <>
            <label className="search">
              <Search />
              <input
                aria-label="Search pages"
                type="search"
                placeholder="Search dates or words…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <div className="list">
              {matches.map((r) => (
                <button
                  key={r.i}
                  aria-current={r.i === index ? 'page' : undefined}
                  onClick={() => navigate(r.i, write, true)}
                >
                  <span>{r.mood}</span>
                  <span>
                    <b>{r.i ? pretty(r.date) : 'To my love'}</b>
                    <small>{r.text || 'Untitled memory'}</small>
                  </span>
                  <ChevronRight />
                </button>
              ))}
            </div>
            {!matches.length && <p>No pages found. Try a date or a shorter phrase.</p>}
            {!readingOnly && <div className="row">
              <button className="soft" onClick={jumpBirthday}>
                <Cake />
                {entries.some((e) => e.date === BIRTHDAY) ? 'Birthday' : 'Add birthday'}
              </button>
              <button className="primary" onClick={() => add()}>
                <Plus />
                New page
              </button>
            </div>}
          </>,
        )}
      {dialog === 'gallery' &&
        panel(
          'Our photographs',
          <>
            <div className="gallery">
              {matches
                .filter((r) => r.image)
                .map((r) => (
                  <button
                    key={r.i}
                    onClick={() => {
                      navigate(r.i, false);
                      open('photo');
                    }}
                  >
                    <img src={r.image} alt="Diary photo" loading="lazy" width={320} height={240} />
                    <span className="hand">{r.date ? pretty(r.date) : 'You & me'}</span>
                  </button>
                ))}
            </div>
            {!matches.some((r) => r.image) && (
              <div className="empty">
                <Images size={38} />
                <p>Add a photograph to a diary page and it will appear here.</p>
                <button
                  className="primary"
                  onClick={() => {
                    navigate(index, true);
                    photo.current?.click();
                  }}
                >
                  <ImagePlus />
                  Add photo to this page
                </button>
              </div>
            )}
          </>,
          true,
        )}
      {dialog === 'photo' &&
        source &&
        panel(
          entry ? pretty(entry.date) : 'You & me',
          <>
            <div className={'zoom' + (zoom ? ' enlarged' : '')}>
              <img src={source} alt="Full diary photograph" width={1500} height={1100} />
            </div>
            <div className="row">
              <button className="soft" onClick={() => setZoom(!zoom)}>
                {zoom ? <ZoomOut /> : <ZoomIn />}
                {zoom ? 'Fit photo' : 'Zoom in'}
              </button>
              <button className="primary" onClick={() => navigate(index, false)}>
                <BookOpen />
                Read page
              </button>
            </div>
          </>,
          true,
        )}
      {dialog === 'love' &&
        panel(
          'Send love',
          <>
            {book.love && (
              <div className="note-paper">
                <small>{actor(book.love.from)} wrote</small>
                <span className="hand">{book.love.note}</span>
              </div>
            )}
            <p>
              {shared
                ? 'Your note replaces the last one in your shared diary.'
                : 'This note stays on this device. Use your shared diary to send it to each other.'}
            </p>
            <textarea
              aria-label="Love note"
              rows={3}
              value={note}
              placeholder="I miss you…"
              maxLength={500}
              onChange={(e) => setNote(e.target.value)}
            />
            <div className="picks">
              {phrases.map((p) => (
                <button key={p} className="soft" onClick={() => setNote(p)}>
                  {p}
                </button>
              ))}
            </div>
            <button className="primary full" onClick={send}>
              <Heart />
              {shared ? 'Send love' : 'Save love note'}
            </button>
          </>,
        )}
      {dialog === 'settings' &&
        panel(
          'Settings',
          <>
            <p>
              {shared
                ? 'Signed in as ' + actor(from) + '. Your pages sync with your shared diary.'
                : 'Device diary. Pages are stored in this browser and can be opened by anyone using it.'}
            </p>
            <div className="options">
              <button onClick={toggle}>
                {sound ? <Volume2 /> : <VolumeX />}Page sound {sound ? 'on' : 'off'}
              </button>
              <button
                onClick={() => {
                  open(null);
                  window.setTimeout(() => window.print(), 160);
                }}
              >
                <Printer />
                Print this page
              </button>
              <button onClick={() => backup(book)}>
                <Download />
                Export backup
              </button>
              <button onClick={() => file.current?.click()}>
                <Upload />
                Restore backup
              </button>
              {shared && local && (
                <button onClick={bringLocal}>
                  <MonitorSmartphone />
                  Bring in device pages
                </button>
              )}
              <button onClick={leave}>
                <LockKeyhole />
                {shared ? 'Lock diary' : 'Close device diary'}
              </button>
            </div>
            <small>Downloaded backups contain readable text and attachments. Keep them private.</small>
            <small>
              ← / → or Space to turn pages. E to write. Ctrl / ⌘ + S to save. H for a love note.
            </small>
          </>,
        )}
      {dialog === 'status' &&
        panel(
          status,
          <>
            <p>
              {s.dirty
                ? 'You have unsaved changes. Save or export before closing.'
                : s.status === 'offline'
                  ? 'Couldn’t check for changes. Check your connection and try again.'
                  : shared
                    ? 'This book is shared. Changes are encrypted before they leave your browser.'
                    : 'This copy stays in your browser. Export a backup before clearing site data.'}
            </p>
            <div className="options">
              <button
                disabled={s.busy || loading}
                onClick={() => {
                  if (s.status === 'conflict') open('conflict');
                  else void s.refresh(true);
                }}
              >
                {s.dirty ? <Save /> : <RefreshCw />}
                {s.dirty ? 'Save now' : 'Check for changes'}
              </button>
              <button onClick={() => backup(book)}>
                <Download />
                Export backup
              </button>
            </div>
          </>,
        )}
      {dialog === 'conflict' &&
        panel(
          'Two versions of your diary',
          <>
            <p>
              Another copy changed while you were writing. Keep both to add your differing pages
              alongside the latest ones. This can bring back deleted pages.
            </p>
            <div className="options">
              <button onClick={() => backup(book)}>
                <Download />
                Back up my edits
              </button>
              <button
                onClick={async () => {
                  try {
                    await s.resolve(true);
                    navigate(0);
                  } catch {
                    setError('Couldn’t fetch the other version. Try again.');
                  }
                }}
              >
                <Copy />
                Keep both versions
              </button>
              <button onClick={() => open('discard')}>
                <RefreshCw />
                Use the latest copy
              </button>
            </div>
          </>,
        )}
      {dialog === 'attach' &&
        panel(
          'Couldn’t attach file',
          <button className="primary full" onClick={() => open(null)}>
            Close message
          </button>,
        )}
      {dialog === 'delete' &&
        entry &&
        panel(
          'Remove this page?',
          <>
            <p>
              This removes the memory from {pretty(entry.date)} and its attachments
              {shared ? ' for both of you' : ''}.
            </p>
            <div className="row">
              <button className="soft" onClick={() => open(null)}>
                Keep page
              </button>
              <button className="danger" onClick={drop}>
                Remove page
              </button>
            </div>
          </>,
        )}
      {dialog === 'remove' &&
        panel(
          'Remove ' + (remove === 'image' ? 'photo' : 'audio') + '?',
          <>
            <p>This attachment will be removed from this page{shared ? ' for both of you' : ''}.</p>
            <div className="row">
              <button className="soft" onClick={() => open(null)}>
                Cancel
              </button>
              <button
                className="danger"
                onClick={() => {
                  if (entry) update({ [remove]: '' });
                  else s.change({ ...book, dedicationPhoto: '' });
                  open(null);
                }}
              >
                Remove
              </button>
            </div>
          </>,
        )}
      {dialog === 'dates' &&
        panel(
          'Correct the first date?',
          <>
            <p>Only this page will change to 25 June 2026.</p>
            <div className="row">
              <button className="soft" onClick={() => open(null)}>
                Cancel
              </button>
              <button
                className="primary"
                onClick={() => {
                  update({ date: FIRST });
                  open(null);
                }}
              >
                Change date
              </button>
            </div>
          </>,
        )}
      {dialog === 'discard' &&
        panel(
          'Discard unsaved changes?',
          <>
            <p>This replaces your edits with the latest saved copy.</p>
            <div className="row">
              <button className="soft" onClick={() => open('conflict')}>
                Go back
              </button>
              <button
                className="danger"
                onClick={async () => {
                  try {
                    await s.resolve(false);
                    navigate(0);
                  } catch {
                    setError('Couldn’t load the latest copy.');
                  }
                }}
              >
                Discard edits
              </button>
            </div>
          </>,
        )}
      {restore &&
        (dialog === 'restore' || dialog === 'merge') &&
        panel(
          dialog === 'merge' ? 'Bring in device pages?' : 'Restore backup?',
          <>
            <p>
              {dialog === 'merge'
                ? 'Add your device memories and media to the shared book for both of you. Your original device diary stays here.'
                : 'This will replace the current diary' +
                  (shared ? ' for both of you' : '') +
                  ' with the selected backup.'}
            </p>
            <button className="soft full" onClick={() => backup(book)}>
              <Download />
              Back up current diary first
            </button>
            <div className="row">
              <button className="soft" onClick={() => open(null)}>
                Cancel
              </button>
              <button className="primary" onClick={() => recovery(dialog === 'merge')}>
                <Check />
                {dialog === 'merge' ? 'Add pages' : 'Restore'}
              </button>
            </div>
          </>,
        )}
    </main>
  );
}

const finalReaderCss = `
.final-reader{gap:12px}
.final-reader-bar{width:var(--desk-width);margin:0 auto;display:flex;align-items:center;gap:8px;min-height:48px}
.final-reader-brand{flex:1;min-width:0;text-align:center;display:grid;gap:2px;color:#ffead0}
.final-reader-brand span{font:500 22px/1.1 var(--display);letter-spacing:.12em;white-space:nowrap}
.final-reader-brand span svg{vertical-align:baseline;color:#ffb9ae}
.final-reader-brand small{color:#e9c4c9;font-size:11px;white-space:nowrap}
.final-reader-bar .frost{box-shadow:inset 0 1px 1px #ffffff28,0 5px 18px #160e2d33;background:linear-gradient(150deg,#ffffff22,#ffffff04),#241c377d}
.final-reader-edit{min-height:44px;font-size:13px;padding:8px 13px;gap:6px}
.final-reader .binding{margin-top:0}
.final-reader .spread{--height:clamp(490px,calc(100dvh - 163px),980px)}
.final-reader .pager{justify-content:center;margin-top:10px;margin-bottom:0}
.final-reader .pager>div{box-shadow:inset 0 1px #fff4e12b,0 5px 20px #130a2c33}
.final-reader .polaroid[aria-disabled=true]{cursor:default}
.final-reader .polaroid[aria-disabled=true]:active{transform:none}
@media(max-width:780px){.final-reader{gap:10px;padding-bottom:0}.final-reader-bar{gap:6px}.final-reader-bar .icon{width:44px;min-height:44px}.final-reader-edit{min-height:44px;padding:8px 11px}.final-reader-brand span{font-size:20px}.final-reader-brand small{font-size:10px}.final-reader .pager{margin-top:0}.final-reader .binding{flex:initial}}
@media(max-width:340px){.final-reader-edit span{display:none}.final-reader-edit{width:44px;padding:0}.final-reader-brand small{font-size:9px}}
@media(max-height:530px) and (orientation:landscape){.final-reader .spread{--height:460px}}
`;
