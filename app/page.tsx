'use client';
import { useEffect, useState } from 'react';
import {
  BookOpen,
  Feather,
  Heart,
  KeyRound,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  MonitorSmartphone,
  Volume2,
  VolumeX,
  Download,
  ChevronRight,
} from 'lucide-react';
import { Mark, Modal, Rustle, Flourish } from '../components/Pieces';
import { Session } from '../lib/session';
import { backup } from '../lib/book';
import { hasLocal, legacy } from '../lib/storage';
import Notebook from '../components/Notebook';

export default function Page() {
  const [session, start] = useState<Session | null>(null);
  const [mode, setMode] = useState<'read' | 'write'>('read');
  const [dialog, setDialog] = useState<'signin' | 'note' | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [raw, setRaw] = useState('');
  const [sound, setSound] = useState(true),
    [local, setLocal] = useState(false);
  useEffect(() => {
    try {
      setSound(localStorage.getItem('deka-sound') !== 'off');
    } catch {}
    void hasLocal()
      .then(setLocal)
      .catch(() => {});
  }, [session]);
  function toggle() {
    setSound(!sound);
    try {
      localStorage.setItem('deka-sound', sound ? 'off' : 'on');
    } catch {}
  }
  const choose = (write = false) => {
    setMode(write ? 'write' : 'read');
    setShowKey(false);
    setDialog('signin');
    setError('');
    setRaw('');
  };
  async function enter(code?: string) {
    if (busy) return;
    setBusy(true);
    setError('');
    setRaw('');
    try {
      const book = await Session.start(code);
      Rustle(sound);
      start(book);
      setDialog(null);
    } catch (e) {
      if (code === undefined) {
        try {
          setRaw(localStorage.getItem(legacy) || '');
        } catch {}
        setError(
          'Couldn’t read this device’s diary. Check browser storage or save a recovery copy. No pages were changed.',
        );
      } else
        setError(
          e instanceof Error && e.message.startsWith('This key')
            ? e.message
            : 'Couldn’t unlock the shared diary. Check your connection and try again.',
        );
    } finally {
      setBusy(false);
    }
  }
  if (session)
    return (
      <Notebook
        session={session}
        initialWrite={mode === 'write'}
        sound={sound}
        toggle={toggle}
        lock={() => start(null)}
      />
    );
  return (
    <main className="sky">
      <img
        className="landscape"
        alt=""
        src="/twilight.webp"
        width={1672}
        height={941}
        fetchPriority="high"
      />
      <div className="shade" />
      <div className="starlight" aria-hidden="true">
        {Array.from({ length: 24 }, (_, i) => (
          <i
            key={i}
            style={{
              left: ((i * 37 + 2) % 97) + '%',
              top: ((i * 13 + 7) % 88) + '%',
              animationDelay: (i % 6) * 0.29 + 's',
            }}
          />
        ))}
      </div>
      <header className="skyhead">
        <Mark />
        <div>
          <button
            className="frost icon"
            onClick={toggle}
            aria-label="Page sound"
            aria-pressed={sound}
            title={sound ? 'Mute page sound' : 'Turn page sound on'}
          >
            {sound ? <Volume2 /> : <VolumeX />}
          </button>
          <button className="frost" onClick={() => choose()}>
            <LockKeyhole />
            Sign in
          </button>
        </div>
      </header>
      <section className="invitation">
        <div className="hand initials">
          D <Heart fill="currentColor" strokeWidth={1.8} /> B
        </div>
        <h1>
          Our little
          <br />
          <em>universe</em>
          <Flourish />
        </h1>
        <p>For the things I forget to say out loud.</p>
        <div className="actions">
          <button className="peach" onClick={() => choose()}>
            <BookOpen />
            Open our diary
          </button>
          <button className="frost" onClick={() => choose(true)}>
            <Feather />
            Writing desk
          </button>
        </div>
      </section>
      <footer className="skyfoot">
        <span>
          <i />
          25 June 2026
        </span>
        <button onClick={() => setDialog('note')} className="hand">
          <Mail /> A note for you
        </button>
      </footer>
      {dialog === 'note' && (
        <Modal title="For you, always" close={() => setDialog(null)}>
          <div className="note-paper hand">
            I still catch myself saving little stories all day so I can tell you about them later.
            <br />
            <br />
            Here’s a place for all of them. ♡
          </div>
          <button className="primary full" onClick={() => choose()}>
            <BookOpen />
            Open our diary
          </button>
        </Modal>
      )}
      {dialog === 'signin' && (
        <Modal
          title={mode === 'write' ? 'Writing desk' : 'Our diary'}
          close={() => !busy && setDialog(null)}
        >
          <p>Use your own key to open the book you share. Your key stays on this device.</p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void enter(String(new FormData(event.currentTarget).get('key') || ''));
            }}
          >
            <div className="field">
              <label htmlFor="diary-key">Diary key</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="diary-key"
                  required
                  name="key"
                  type={showKey ? 'text' : 'password'}
                  spellCheck={false}
                  autoCapitalize="none"
                  autoCorrect="off"
                  autoComplete="current-password"
                  placeholder="Enter your private key…"
                  style={{ paddingRight: 54 }}
                />
                <button
                  type="button"
                  aria-label={showKey ? 'Hide diary key' : 'Show diary key'}
                  aria-controls="diary-key"
                  title={showKey ? 'Hide diary key' : 'Show diary key'}
                  onClick={() => setShowKey((shown) => !shown)}
                  style={{
                    position: 'absolute', right: 3, top: '50%',
                    transform: 'translateY(-50%)', width: 44, height: 44,
                    padding: 0, borderRadius: 12, color: '#70273f',
                  }}
                >
                  {showKey ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                </button>
              </div>
            </div>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            {raw && (
              <button className="soft full" type="button" onClick={() => backup(raw)}>
                <Download />
                Save recovery copy
              </button>
            )}
            <button type="submit" disabled={busy} className="primary full">
              <KeyRound />
              {busy ? 'Opening…' : 'Unlock shared diary'}
            </button>
          </form>
          <div className="or">or</div>
          <button className="soft full" disabled={busy} onClick={() => void enter()}>
            <MonitorSmartphone />
            {local ? 'Open device diary' : 'Use this device only'}
            <ChevronRight />
          </button>
          <small>Device pages stay in this browser. Anyone using this browser can open them.</small>
        </Modal>
      )}
    </main>
  );
}
