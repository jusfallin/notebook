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
    <main className="sky deka-welcome-sky">
      <style>{welcomeCss}</style>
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
      <section className="deka-welcome">
        <div className="invitation">
          <span className="welcome-kicker"><Heart size={15} fill="currentColor"/> A PRIVATE WORLD FOR TWO</span>
          <div className="hand initials">D <Heart fill="currentColor" strokeWidth={1.8} /> B</div>
          <h1>Our little<br/><em>universe</em><Flourish /></h1>
          <p>For the things I forget to say out loud.</p>
          <div className="actions">
            <button className="peach welcome-primary" onClick={() => choose()}><BookOpen/> Enter our diary room</button>
            <button className="frost" onClick={() => choose(true)}><Feather/> Editing workspace</button>
          </div>
          <span className="welcome-privacy"><LockKeyhole size={14}/> A little space, just for us.</span>
        </div>
        <button className="welcome-keepsake" onClick={() => setDialog('note')} aria-label="Open a note for you">
          <span className="welcome-card-caption"><span>DEKA / 01</span><Heart size={18}/></span>
          <span className="welcome-keepsake-art"><img src="/twilight.webp" width={640} height={420} alt=""/><span className="welcome-photo-gloss"/></span>
          <span className="welcome-keepsake-letter"><span className="welcome-seal"><Heart size={19} fill="currentColor"/></span><span className="hand">A little note for you</span><ChevronRight size={20}/></span>
          <span className="welcome-keepsake-date">25 JUNE 2026 <span>♡</span> OUR STORY BEGINS</span>
        </button>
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

const welcomeCss = `
.deka-welcome-sky{justify-content:space-between;gap:clamp(16px,3vh,42px);padding-inline:clamp(18px,4.8vw,96px)}
.deka-welcome-sky .shade{background:radial-gradient(ellipse at 30% 38%,#16132b42,transparent 65%),linear-gradient(90deg,#120f29a8,#23152b48 60%,#1d14264f),linear-gradient(0deg,#18102ec9,transparent 32%,transparent 70%,#180f2859)}
.deka-welcome-sky .skyhead,.deka-welcome-sky .skyfoot{width:100%;max-width:1450px;margin-inline:auto}
.deka-welcome{width:100%;max-width:1450px;display:grid;grid-template-columns:minmax(0,1.18fr) minmax(0,.82fr);align-items:center;gap:clamp(25px,5vw,80px);margin:auto}
.deka-welcome .invitation{width:100%;max-width:100%;margin:0;padding:clamp(24px,4vw,52px);border:1px solid #ffeddf75;border-radius:32px;background:linear-gradient(140deg,#ffffff20,#ffffff05 40%,#b67ba324),#21192e52;box-shadow:inset 0 1px 1px #fff9ee65,0 24px 64px #170b2355;backdrop-filter:blur(18px) saturate(135%);-webkit-backdrop-filter:blur(18px) saturate(135%);position:relative;isolation:isolate}
.welcome-kicker,.welcome-privacy{display:flex;gap:7px;align-items:center;color:#ffdac8;font-size:11px;font-weight:750;letter-spacing:.14em}
.welcome-kicker{margin-bottom:clamp(16px,2vw,26px)}
.deka-welcome .initials{margin-bottom:14px}
.deka-welcome .invitation h1{font-size:clamp(52px,7.1vw,116px);max-width:100%;width:auto}
.deka-welcome .invitation .flourish{right:0;width:30%}
.deka-welcome .invitation p{font-size:clamp(16px,1.8vw,22px);margin:clamp(25px,3.6vh,42px) 0 22px}
.deka-welcome .actions{display:flex;flex-wrap:wrap;gap:10px}
.deka-welcome .actions button{min-height:54px;padding:12px 18px;font-size:14px}
.welcome-primary{position:relative;overflow:hidden;box-shadow:inset 0 2px 1px #fffaf0,inset 0 -2px 2px #a2444c38,0 8px 30px #fda88a50!important;background:linear-gradient(168deg,#fff9e9,#ffd2b8 40%,#fca38f)!important}
.welcome-primary:after{content:'';position:absolute;inset:0;background:linear-gradient(115deg,transparent 15%,#fffef050 39%,transparent 66%);transform:translateX(-110%);animation:welcome-shine 8s ease-in-out infinite;pointer-events:none}
@keyframes welcome-shine{0%,65%{transform:translateX(-110%)}90%,100%{transform:translateX(110%)}}
.welcome-privacy{letter-spacing:.02em;margin-top:22px;color:#e4c3c8;font-size:12px}
.welcome-keepsake{position:relative;display:flex;flex-direction:column;align-items:stretch;text-align:left;gap:13px;padding:clamp(15px,2.3vw,32px);width:100%;border-radius:30px;border:1px solid #fff0d777;background:linear-gradient(145deg,#ffffff2b,#fff8e60b 48%,#eeb5ce1b),#291d36a6;backdrop-filter:blur(18px) saturate(140%);-webkit-backdrop-filter:blur(18px) saturate(140%);box-shadow:inset 0 1px 2px #ffeedc80,0 22px 64px #170c2980;transform:rotate(2deg);transition:transform .4s cubic-bezier(.2,.8,.2,1),box-shadow .3s;animation:welcome-reveal .7s ease both}
@keyframes welcome-reveal{from{opacity:0;translate:0 15px}to{opacity:1;translate:0 0}}
.welcome-card-caption,.welcome-keepsake-date{display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:750;letter-spacing:.14em;color:#f7d1b6}
.welcome-keepsake-art{display:block;overflow:hidden;position:relative;aspect-ratio:1.18;border:5px solid #fff2dd;border-radius:15px;box-shadow:0 8px 24px #170a2755}
.welcome-keepsake-art img{width:100%;height:100%;display:block;object-fit:cover;object-position:70% center;transition:transform .65s cubic-bezier(.2,.8,.2,1)}
.welcome-photo-gloss{position:absolute;inset:0;background:linear-gradient(130deg,#fff9df24,transparent 46%);pointer-events:none}
.welcome-keepsake-letter{display:flex;align-items:center;gap:12px;padding:12px;border-radius:16px;background:linear-gradient(150deg,#fff5e0,#ffdac4);color:#71304a;box-shadow:inset 0 1px #fff}
.welcome-keepsake-letter .hand{flex:1;font-size:clamp(22px,2.8vw,35px)}
.welcome-seal{display:grid;place-items:center;flex:none;width:41px;height:41px;background:linear-gradient(155deg,#ce7089,#812e4c);color:#ffdbb9;box-shadow:inset 0 1px #ffd2c7,0 3px 6px #69233e33;border-radius:50%}
.welcome-keepsake-date{letter-spacing:.07em;justify-content:center;gap:9px;font-size:10px}
.deka-welcome-sky .frost{background:linear-gradient(160deg,#ffffff32,#ffffff08 55%,#d5a3c21a),#2e213b8c;border-color:#ffead26b;box-shadow:inset 0 1px 1px #fff5e26b,0 6px 20px #170a2940;transition:transform .28s cubic-bezier(.2,.8,.2,1),box-shadow .25s}
.deka-welcome-sky .skyfoot button{padding:10px 16px;border:1px solid #ffe2c84d;border-radius:30px;background:#281b365c;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);box-shadow:inset 0 1px #fff6df38}
.deka-welcome-sky .starlight i{animation:glimmer 5s ease-in-out infinite alternate}
@media(hover:hover){.welcome-keepsake:hover{transform:rotate(0) translateY(-7px);box-shadow:inset 0 1px #fff,0 25px 70px #140b2b99}.welcome-keepsake:hover img{transform:scale(1.05)}.deka-welcome-sky .frost:hover{transform:translateY(-2px)}}
.welcome-keepsake:active{transform:rotate(0) scale(.98)}
@media(min-width:761px) and (max-aspect-ratio:4/5){
 .deka-welcome-sky{padding:clamp(28px,4vw,54px);gap:clamp(30px,4vw,52px)}
 .deka-welcome{grid-template-columns:minmax(0,1fr);gap:28px}
 .deka-welcome .invitation{padding:clamp(40px,6vw,70px);text-align:center;align-items:center}
 .deka-welcome .invitation h1{font-size:clamp(86px,13vw,150px)}
 .deka-welcome .invitation p{font-size:clamp(23px,3vw,32px)}
 .deka-welcome .initials{margin-inline:auto;font-size:48px}
 .welcome-kicker,.welcome-privacy{justify-content:center;font-size:18px}
 .deka-welcome .actions{justify-content:center}
 .deka-welcome .actions button{min-height:72px;padding:15px 24px;font-size:clamp(20px,2.6vw,28px)}
 .welcome-keepsake{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:16px;transform:none;padding:24px;text-align:center}
 .welcome-card-caption{grid-column:1/-1;font-size:19px}
 .welcome-keepsake-art{grid-row:2/4;aspect-ratio:1.65}
 .welcome-keepsake-letter{flex-wrap:wrap;align-content:center;justify-content:center}
 .welcome-keepsake-letter .hand{font-size:38px;flex-basis:100%}
 .welcome-keepsake-date{font-size:15px;flex-wrap:wrap}
 .deka-welcome-sky .skyhead .mark{font-size:40px}.deka-welcome-sky .skyhead .mark svg{width:60px;height:auto}
 .deka-welcome-sky .skyhead .frost{font-size:22px;min-height:70px}.deka-welcome-sky .skyhead .icon{width:70px}
 .deka-welcome-sky .skyfoot{font-size:22px}.deka-welcome-sky .skyfoot button{font-size:32px}
}
@media(max-width:760px){
 .deka-welcome-sky{gap:16px;padding: max(14px,env(safe-area-inset-top)) 16px max(17px,env(safe-area-inset-bottom))}
 .deka-welcome{grid-template-columns:minmax(0,1fr);gap:16px}
 .deka-welcome .invitation{display:flex;align-items:center;text-align:center;padding:25px 17px;margin:0;border-radius:26px}
 .deka-welcome .invitation h1{font-size:clamp(53px,13vw,85px)}
 .deka-welcome .invitation p{margin:24px 0 17px;font-size:15px}
 .welcome-kicker{font-size:9px;margin-bottom:12px}
 .deka-welcome .initials{margin-bottom:12px}
 .deka-welcome .actions{justify-content:center;gap:8px;width:100%}
 .deka-welcome .actions button{min-height:48px;font-size:13px;padding:10px 13px;white-space:normal;flex:1 1 135px}
 .welcome-privacy{margin-top:16px;font-size:11px}
 .welcome-keepsake{transform:none;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:9px;padding:12px;border-radius:22px}
 .welcome-card-caption{grid-column:1/-1;font-size:9px}
 .welcome-keepsake-art{grid-row:2/4;aspect-ratio:1.25;border-width:3px;border-radius:10px}
 .welcome-keepsake-letter{justify-content:center;flex-wrap:wrap;gap:5px;padding:7px;border-radius:12px}
 .welcome-keepsake-letter .hand{font-size:21px;text-align:center;flex-basis:100%}
 .welcome-seal{width:30px;height:30px}.welcome-seal svg{width:15px;height:15px}
 .welcome-keepsake-letter>svg{width:16px;height:16px}
 .welcome-keepsake-date{font-size:8px;flex-wrap:wrap;gap:4px}
 .deka-welcome-sky .skyfoot button{font-size:19px;padding:7px 10px}
}
@media(max-height:520px) and (orientation:landscape){.deka-welcome-sky{gap:10px}.deka-welcome{grid-template-columns:1fr .75fr;gap:12px}.deka-welcome .invitation{padding:15px}.deka-welcome .invitation h1{font-size:clamp(36px,11vh,66px)}.welcome-keepsake{padding:10px;gap:6px}.welcome-keepsake-art{aspect-ratio:2.2}.welcome-privacy{margin-top:8px}.deka-welcome .invitation p{margin:13px 0}.welcome-kicker{margin-bottom:7px}}
@media(prefers-reduced-motion:reduce){.welcome-primary:after,.welcome-keepsake,.deka-welcome-sky .starlight i{animation:none!important}}
`;
