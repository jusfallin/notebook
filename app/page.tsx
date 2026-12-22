'use client';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import dynamic from 'next/dynamic';
import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  Download,
  Eye,
  EyeOff,
  Feather,
  Heart,
  KeyRound,
  LockKeyhole,
  Mail,
  MonitorSmartphone,
  Sparkle,
} from 'lucide-react';
import { Mark, Modal, Rustle } from '../components/Pieces';
import { Atmosphere, Cover, Sound } from '../components/Atmosphere';
import { Session } from '../lib/session';
import { backup } from '../lib/book';
import { deviceKind, legacy } from '../lib/storage';
const Notebook = dynamic(() => import('../components/Notebook'), {
  ssr: false,
  loading: () => <div className="waiting">Opening your diary…</div>,
});
type Panel = 'signin' | 'device' | 'note' | null;
export default function Page() {
  const [session, start] = useState<Session | null>(null);
  const [panel, setPanel] = useState<Panel>(null),
    [visible, show] = useState(false);
  const [opening, unfold] = useState(false),
    [write, setWrite] = useState(false),
    [busy, work] = useState(false);
  const [kind, setKind] = useState<'new' | 'protected' | 'legacy' | 'unavailable'>('unavailable');
  const [sound, setSound] = useState(true),
    [skip, setSkip] = useState(false);
  const [error, warn] = useState(''),
    [raw, recovery] = useState('');
  const timer = useRef<number | undefined>(undefined);
  const gate = useRef(false);
  useEffect(() => {
    try {
      setSound(localStorage.getItem('deka-sound') !== 'off');
      setSkip(localStorage.getItem('deka-intro') === 'skip');
    } catch {}
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production')
      void navigator.serviceWorker
        .register('/sw.js')
        .then(() => navigator.serviceWorker.ready)
        .then((reg) => {
          // Include immutable assets downloaded before the worker took control.
          reg.active?.postMessage({
            type: 'assets',
            urls: performance
              .getEntriesByType('resource')
              .map((r) => r.name)
              .filter((url) => url.includes('/_next/static/')),
          });
        })
        .catch(() => {});
    return () => clearTimeout(timer.current);
  }, []);
  useEffect(() => {
    if (!session)
      void deviceKind()
        .then(setKind)
        .catch(() => setKind('unavailable'));
  }, [session, panel]);
  function toggle() {
    setSound(!sound);
    try {
      localStorage.setItem('deka-sound', sound ? 'off' : 'on');
    } catch {}
  }
  function choose(to: Panel) {
    clearTimeout(timer.current);
    gate.current = false;
    setPanel(to);
    show(false);
    warn('');
    unfold(false);
    recovery('');
  }
  function reveal(studio = false, immediate = false) {
    if (gate.current) return;
    setWrite(studio);
    if (immediate || skip || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      choose('signin');
      return;
    }
    gate.current = true;
    Rustle(sound);
    unfold(true);
    timer.current = window.setTimeout(() => choose('signin'), 620);
  }
  function tilt(e: PointerEvent<HTMLButtonElement>) {
    if (opening || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = e.currentTarget,
      r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5,
      y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty('--rx', -y * 16 + 'deg');
    el.style.setProperty('--ry', x * 24 + 'deg');
    el.style.setProperty('--shine', x * 86 + '%');
  }
  function reset(e: PointerEvent<HTMLButtonElement>) {
    for (const name of ['--rx', '--ry', '--shine']) e.currentTarget.style.removeProperty(name);
  }
  const create = panel === 'device' && kind !== 'protected';
  async function enter(data: FormData) {
    if (busy) return;
    const password = String(data.get('key') || '');
    if (create && password !== data.get('repeat'))
      return warn('The passphrases don’t match. Try again.');
    work(true);
    warn('');
    try {
      const unlocked =
        panel === 'device' ? await Session.device(password, create) : await Session.start(password);
      Rustle(sound);
      start(unlocked);
      choose(null);
    } catch (e) {
      if (panel === 'device') {
        try {
          recovery(localStorage.getItem(legacy) || '');
        } catch {}
        warn(
          create
            ? 'Couldn’t protect this diary. Check browser storage and try again.'
            : 'That passphrase didn’t open this device diary. Check spelling and capital letters.',
        );
      } else
        warn(
          e instanceof Error && e.message.startsWith('This key')
            ? e.message
            : 'Couldn’t open the shared diary. Check your connection and try again.',
        );
    } finally {
      work(false);
    }
  }
  if (session)
    return (
      <Notebook
        session={session}
        initialWrite={write}
        sound={sound}
        toggle={toggle}
        lock={() => {
          start(null);
          setWrite(false);
        }}
      />
    );
  return (
    <Atmosphere mode={'landing' + (skip ? ' skip-intro' : '')}>
      <main className="arrival">
        <header className="mast">
          <Mark />
          <div className="tools">
            <Sound on={sound} toggle={toggle} />
            <button
              className="glass pill"
              onClick={() => {
                setWrite(false);
                choose('signin');
              }}
            >
              <LockKeyhole />
              Sign in
            </button>
          </div>
        </header>
        <section className="welcome">
          <div className="intro">
            <div className="eyebrow">
              <span className="hair" />
              <Sparkle /> A diary for two
            </div>
            <h1>
              Our little
              <br />
              <em>universe</em>
              <span className="period">.</span>
            </h1>
            <p>For the things I forget to say out loud.</p>
          </div>
          <div className="orbit-stage">
            <div className="orbit" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
            <button
              className="volume-hit"
              aria-label="Open the diary to sign in"
              onPointerMove={tilt}
              onPointerDown={tilt}
              onPointerUp={reset}
              onPointerCancel={reset}
              onPointerLeave={reset}
              onClick={() => reveal()}
            >
              <Cover opening={opening} />
            </button>
          </div>
          <div className="welcome-actions">
            <button className="primary shine" onClick={() => reveal()} disabled={opening}>
              <BookOpen />
              {opening ? 'Opening…' : 'Open our diary'}
              <ArrowRight />
            </button>
            <button className="glass pill" onClick={() => reveal(true, true)} disabled={opening}>
              <Feather />
              Writing desk
            </button>
          </div>
        </section>
        <footer className="welcome-foot">
          <span>
            <Heart size={15} fill="currentColor" /> Since 25 June 2026
          </span>
          <button className="note-link" onClick={() => choose('note')}>
            <Mail /> A note for you
          </button>
        </footer>
      </main>
      {panel === 'note' && (
        <Modal title="For you, always" close={() => choose(null)}>
          <p className="hand note">
            I still catch myself saving little stories all day so I can tell you about them later.
            <br />
            <br />
            Here’s a place for all of them. ♡
          </p>
          <button
            className="primary full"
            onClick={() => {
              setWrite(false);
              choose('signin');
            }}
          >
            <BookOpen /> Open our diary
          </button>
        </Modal>
      )}
      {(panel === 'signin' || panel === 'device') && (
        <Modal
          title={panel === 'device' ? 'Device diary' : write ? 'Writing desk' : 'Our diary'}
          close={() => !busy && choose(null)}
        >
          <p>
            {panel === 'signin'
              ? 'Enter your key to open your shared pages.'
              : create
                ? (kind === 'legacy'
                    ? 'Protect the existing diary in this browser. Your pages will be checked before encryption. '
                    : 'This is a separate diary on this device only. ') +
                  'Choose at least 10 characters. A lost passphrase cannot be reset.'
                : 'Unlock the diary saved in this browser. This passphrase is case-sensitive.'}
          </p>
          <form
            key={panel}
            onSubmit={(e) => {
              e.preventDefault();
              void enter(new FormData(e.currentTarget));
            }}
          >
            <label className="field">
              {panel === 'signin' ? 'Diary key' : 'Device passphrase'}
              <span className="secret-field">
                <input
                  autoFocus
                  name="key"
                  id="diary-key"
                  aria-label={panel === 'signin' ? 'Diary key' : 'Device passphrase'}
                  required
                  minLength={create ? 10 : 1}
                  maxLength={256}
                  type={visible ? 'text' : 'password'}
                  autoCapitalize="none"
                  autoCorrect="off"
                  autoComplete={create ? 'new-password' : 'current-password'}
                  spellCheck={false}
                  placeholder={panel === 'signin' ? 'Your private key' : 'Your passphrase'}
                />
                <button
                  type="button"
                  aria-label={visible ? 'Hide diary key' : 'Show diary key'}
                  aria-controls="diary-key"
                  onClick={() => show(!visible)}
                >
                  {visible ? <EyeOff /> : <Eye />}
                </button>
              </span>
            </label>
            {create && (
              <label className="field">
                Confirm passphrase
                <input
                  type={visible ? 'text' : 'password'}
                  name="repeat"
                  required
                  autoComplete="new-password"
                />
              </label>
            )}
            {error && (
              <p className="alert" role="alert">
                {error}
              </p>
            )}
            {raw && (
              <button type="button" className="soft full" onClick={() => backup(raw)}>
                <Download /> Save legacy copy (readable JSON)
              </button>
            )}
            <button type="submit" className="primary full" disabled={busy}>
              <KeyRound />
              {busy
                ? 'Opening…'
                : panel === 'signin'
                  ? 'Unlock shared diary'
                  : create
                    ? 'Protect device diary'
                    : 'Unlock device diary'}
            </button>
          </form>
          {panel === 'signin' ? (
            <>
              <button
                className="soft full"
                disabled={busy || kind === 'unavailable'}
                onClick={() => choose('device')}
              >
                <MonitorSmartphone />
                {kind === 'new'
                  ? 'Use this device only'
                  : kind === 'unavailable'
                    ? 'Device storage unavailable'
                    : 'Open device diary'}
              </button>
              <label className="check">
                <input
                  type="checkbox"
                  checked={skip}
                  onChange={(e) => {
                    setSkip(e.target.checked);
                    try {
                      localStorage.setItem('deka-intro', e.target.checked ? 'skip' : 'play');
                    } catch {}
                  }}
                />
                Skip animation next time
              </label>
            </>
          ) : (
            <button className="soft full" disabled={busy} onClick={() => choose('signin')}>
              <ChevronLeft />
              Back to shared diary
            </button>
          )}
        </Modal>
      )}
    </Atmosphere>
  );
}
