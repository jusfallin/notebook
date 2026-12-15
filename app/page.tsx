'use client';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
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
  Sparkles,
  ArrowRight,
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
  const [entryOpening, setEntryOpening] = useState(false);
  const openingTimer = useRef<number | undefined>(undefined);
  const entryGate = useRef(false);
  useEffect(() => () => window.clearTimeout(openingTimer.current), []);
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
    window.clearTimeout(openingTimer.current);
    entryGate.current = false;
    setEntryOpening(false);
    setMode(write ? 'write' : 'read');
    setShowKey(false);
    setDialog('signin');
    setError('');
    setRaw('');
  };
  function revealEntry() {
    if (entryGate.current || busy) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { choose(); return; }
    entryGate.current = true;
    setEntryOpening(true);
    openingTimer.current = window.setTimeout(() => choose(), 420);
  }
  function tilt(event: PointerEvent<HTMLButtonElement>) {
    if (entryGate.current || event.pointerType === 'touch' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = event.currentTarget, rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
    const object = el.querySelector<HTMLElement>('.entry-book-object');
    const reflection = el.querySelector<HTMLElement>('.entry-book-reflection');
    if (object) object.style.transform = 'rotate(-7deg) rotateX(' + (5-y*10) + 'deg) rotateY(' + (x*12-6) + 'deg)';
    if (reflection) reflection.style.transform = 'translate3d(' + ((x-.5)*35) + '%, ' + ((y-.5)*18) + '%, 0)';
  }
  function resetTilt(event: PointerEvent<HTMLButtonElement>) {
    event.currentTarget.querySelector<HTMLElement>('.entry-book-object')?.style.removeProperty('transform');
    event.currentTarget.querySelector<HTMLElement>('.entry-book-reflection')?.style.removeProperty('transform');
  }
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
    <main className={'sky deka-welcome-sky entry-experience' + (entryOpening ? ' entry-revealing' : '')}>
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
      <div className="entry-orbit" aria-hidden="true"><i/><i/><i/><i/><i/><i/></div>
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
      <section className="deka-welcome entry-layout">
        <div className="invitation entry-copy">
          <span className="welcome-kicker"><Sparkles size={15}/> A PRIVATE WORLD FOR TWO</span>
          <div className="hand initials">D <Heart fill="currentColor" strokeWidth={1.8}/> B</div>
          <h1>Our little<br/><em>universe</em><Flourish /></h1>
          <p>For the things I forget to say out loud.<br/><span className="entry-subline">Every page brings us a little closer.</span></p>
          <div className="actions">
            <button className="peach welcome-primary entry-primary" onClick={revealEntry} disabled={entryOpening}><BookOpen/> {entryOpening ? 'Opening…' : 'Enter our diary'}<ArrowRight size={17}/></button>
            <button className="frost entry-secondary" onClick={() => choose(true)} disabled={entryOpening}><Feather/> Editing workspace</button>
          </div>
          <span className="welcome-privacy"><LockKeyhole size={14}/> A little space, just for us.</span>
        </div>
        <div className="entry-stage">
          <div className="entry-stage-top"><span><i/> THE KEEPSAKE</span><span>01 — FOREVER</span></div>
          <div className="entry-scene">
            <div className="entry-moon" aria-hidden="true"/>
            <div className="entry-ring" aria-hidden="true"/>
            <div className="entry-photo-card" aria-hidden="true"><img src="/twilight.webp" alt="" width={360} height={220}/><span className="hand">You & me ♡</span></div>
            <div className="entry-shadow" aria-hidden="true"/>
            <button className="entry-book-hit" onClick={revealEntry} onPointerMove={tilt} onPointerLeave={resetTilt} onPointerCancel={resetTilt} disabled={entryOpening} aria-label="Open the diary to sign in">
              <span className="entry-book-object">
                <span className="entry-book-edge"/>
                <span className="entry-book-paper"><Heart size={29}/><span className="hand">It all starts with us.</span><span>25 JUNE 2026</span></span>
                <span className="entry-book-cover">
                  <span className="entry-book-border"/>
                  <span className="entry-gold-heart"><Heart size={28} strokeWidth={1.2}/></span>
                  <span className="entry-book-name">DEKA</span>
                  <span className="entry-book-tag hand">Our little universe</span>
                  <span className="entry-book-line"/>
                  <span className="entry-book-date">25 · 06 · 2026</span>
                  <span className="entry-book-monogram hand">D ♡ B</span>
                  <span className="entry-book-reflection"/>
                </span>
                <span className="entry-book-ribbon"/>
              </span>
            </button>
            <div className="entry-sparkles" aria-hidden="true">{Array.from({length:8},(_,i)=><i key={i} style={{left:((i*29+11)%91)+'%',top:((i*43+8)%87)+'%',animationDelay:-(i%5)*.7+'s'}}/>)}</div>
          </div>
          <div className="entry-stage-bottom"><span><Sparkles size={14}/> {entryOpening ? 'Unfolding our story' : 'Tap the cover to begin'}</span><button className="frost entry-letter-button" disabled={entryOpening} onClick={()=>setDialog('note')}><Mail size={18}/> A note for you</button></div>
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

/* Interactive keepsake entrance — transform-based motion, no external scripts. */
.entry-experience{--entry-gold:#ffe0a4;isolation:isolate}
.entry-experience .landscape{object-position:64% 55%;animation:entry-bg-in .95s cubic-bezier(.2,.8,.2,1) both}
@keyframes entry-bg-in{from{transform:scale(1.045);opacity:.6}to{transform:scale(1);opacity:1}}
.entry-experience .shade{background:radial-gradient(ellipse at 67% 38%,#d58ca52b,transparent 50%),linear-gradient(100deg,#110e26dc,#25182d62 60%,#1b142c85),linear-gradient(0deg,#18102ed9,transparent 45%)}
.entry-orbit{position:absolute;inset:0;z-index:-1;pointer-events:none;overflow:hidden}
.entry-orbit i{position:absolute;left:15%;top:68%;width:9px;height:15px;border-radius:85% 20% 70% 30%;background:linear-gradient(140deg,#ffd2d5,#d55a87);opacity:.5;animation:entry-petal 13s linear infinite}
.entry-orbit i:nth-child(2){left:35%;top:34%;animation-delay:-3s}.entry-orbit i:nth-child(3){left:65%;top:78%;animation-delay:-8s}.entry-orbit i:nth-child(4){left:90%;top:30%;animation-delay:-5s}.entry-orbit i:nth-child(5){left:75%;top:12%;animation-delay:-10s}.entry-orbit i:nth-child(6){left:5%;top:20%;animation-delay:-6s}
@keyframes entry-petal{0%{translate:0 65px;rotate:-35deg;opacity:0}18%{opacity:.65}82%{opacity:.5}100%{translate:55px -180px;rotate:135deg;opacity:0}}
.entry-layout{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(20px,4vw,64px)}
.entry-experience .entry-copy{background:none;border:0;box-shadow:none;backdrop-filter:none;-webkit-backdrop-filter:none;padding:clamp(10px,2vw,28px);animation:entry-copy-in .7s cubic-bezier(.2,.8,.2,1) both}
@keyframes entry-copy-in{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
.entry-experience .entry-copy h1{font-size:clamp(60px,8vw,136px)}
.entry-subline{font-size:.78em;color:#efc6c8}
.entry-primary,.entry-secondary{transition:transform .28s cubic-bezier(.2,.9,.2,1),box-shadow .28s!important}
.entry-primary:not(:disabled):active,.entry-secondary:not(:disabled):active{transform:scale(.95)}
.entry-stage{position:relative;isolation:isolate;display:flex;flex-direction:column;min-width:0;border-radius:34px;border:1px solid #ffe6d896;background:linear-gradient(145deg,#ffffff27,#ffffff08 40%,#d58ba01c 78%,#ffffff0e),#251b37a6;box-shadow:inset 0 1px 2px #fff8ef96,inset 0 -2px 4px #10082075,0 30px 80px #0b071c7d;backdrop-filter:blur(21px) saturate(145%);-webkit-backdrop-filter:blur(21px) saturate(145%);overflow:hidden;animation:entry-copy-in .8s .08s cubic-bezier(.2,.8,.2,1) both}
.entry-stage:before{content:'';position:absolute;inset:0;border-radius:inherit;z-index:-1;pointer-events:none;background:linear-gradient(120deg,#fff9e629,transparent 27%,transparent 72%,#ffc9b317)}
.entry-stage-top,.entry-stage-bottom{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:20px 24px;color:#f3d2bf;font-weight:750;font-size:11px;letter-spacing:.12em}
.entry-stage-top span:first-child,.entry-stage-bottom>span{display:flex;align-items:center;gap:7px}
.entry-stage-top i{display:inline-block;width:7px;height:7px;background:#ffd69f;box-shadow:0 0 11px #ffb68e;border-radius:50%}
.entry-stage-bottom{border-top:1px solid #ffecd32c;background:#170f2833;letter-spacing:0;font-size:13px;flex-wrap:wrap}
.entry-letter-button{min-height:44px;padding:9px 13px!important;font-size:13px!important}
.entry-scene{position:relative;isolation:isolate;perspective:1000px;min-height:clamp(325px,49vh,510px);display:grid;place-items:center;overflow:hidden}
.entry-moon{position:absolute;z-index:-1;width:72%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle,#ffe0b820, #e7a8b216 38%,transparent 70%);pointer-events:none}
.entry-ring{position:absolute;z-index:-1;width:76%;aspect-ratio:1;border:1px solid #ffddb130;border-radius:50%;box-shadow:0 0 35px #eab5a41b,inset 0 0 40px #eab5a415;pointer-events:none}
.entry-shadow{position:absolute;width:58%;height:12%;bottom:9%;border-radius:50%;background:#09051c99;filter:blur(20px);transform:rotate(-8deg);pointer-events:none}
.entry-photo-card{position:absolute;z-index:-1;right:5%;bottom:15%;width:37%;background:#fff0d9;padding:7px 7px 4px;box-shadow:0 12px 25px #09061980;transform:rotate(13deg);pointer-events:none}
.entry-photo-card img{display:block;width:100%;height:auto;aspect-ratio:1.5;object-fit:cover}
.entry-photo-card .hand{display:block;text-align:center;font-size:clamp(14px,2vw,24px);color:#873e57;padding-top:4px}
.entry-book-hit{position:relative;width:clamp(176px,22vw,282px);aspect-ratio:.76;display:block;padding:0;border-radius:9px 17px 17px 9px;perspective:1000px;touch-action:manipulation;transform:translateX(-8%);transition:transform .3s cubic-bezier(.2,.8,.2,1);background:transparent!important}
.entry-book-hit:disabled{opacity:1}.entry-book-hit:focus-visible{outline:3px solid #ffe0a4;outline-offset:6px}
.entry-book-hit:not(:disabled):active{transform:translateX(-8%) scale(.97)}
.entry-book-object{display:block;position:absolute;inset:0;transform-style:preserve-3d;transform:rotate(-7deg) rotateX(var(--entry-rx,4deg)) rotateY(var(--entry-ry,-5deg));transition:transform .22s cubic-bezier(.2,.8,.2,1);border-radius:9px 17px 17px 9px;box-shadow:14px 20px 30px #0e071a99}
.entry-book-edge,.entry-book-paper,.entry-book-cover{position:absolute;display:flex;flex-direction:column;align-items:center;justify-content:center;border-radius:8px 15px 15px 8px}
.entry-book-edge{inset:5px -9px -7px 3px;background:repeating-linear-gradient(0deg,#d9b894 0,#faeacb 2px,#c8a283 3px,#f7e5c6 4px);border:1px solid #e6c0a6}
.entry-book-paper{inset:0 -3px -2px 3px;background:linear-gradient(120deg,#e6c69e,#fff3db 17%,#ffefd6);color:#974964;gap:14px;box-shadow:inset 2px 0 12px #8f5e5740}
.entry-book-paper>span:last-child{font-size:10px;letter-spacing:.1em}
.entry-book-cover{inset:0;transform-origin:left center;backface-visibility:hidden;overflow:hidden;background:linear-gradient(105deg,#4d1832 0%,#be5674 4%,#772442 10%,#a33b5e 48%,#591b3b 100%);border:1px solid #e3a0a4b0;color:var(--entry-gold);box-shadow:inset 0 2px 1px #ffd6caa0,inset -3px -3px 8px #2d10275c;gap:8px;transform-style:preserve-3d}
.entry-book-border{position:absolute;inset:13px 11px 13px 15px;border:1px solid #ffe1a89c;border-radius:5px 10px 10px 5px;outline:1px solid #ffd5a645;outline-offset:-5px;pointer-events:none}
.entry-gold-heart{margin-bottom:8px;filter:drop-shadow(0 1px 1px #6d2949)}
.entry-book-name{font:500 clamp(33px,4.5vw,59px)/1 var(--display);letter-spacing:.09em;text-shadow:0 1px 1px #512141}
.entry-book-tag{font-size:clamp(19px,2.6vw,30px);color:#ffe9cb}
.entry-book-line{width:48%;height:1px;background:linear-gradient(90deg,transparent,#eec48b,transparent);margin:6px}
.entry-book-date{font-size:11px;font-weight:800;letter-spacing:.15em}
.entry-book-monogram{margin-top:10px;font-size:25px}
.entry-book-reflection{position:absolute;inset:0;background:radial-gradient(ellipse at var(--entry-light-x,30%) var(--entry-light-y,18%),#ffead337,transparent 52%),linear-gradient(118deg,transparent 12%,#fff8e329 36%,#ffffff11 48%,transparent 69%);pointer-events:none}
.entry-book-ribbon{position:absolute;z-index:-1;bottom:-21px;right:20%;width:20px;height:29px;clip-path:polygon(0 0,100% 0,100% 100%,50% 78%,0 100%);background:linear-gradient(90deg,#8f2049,#ee8f97);transform-origin:top;animation:entry-ribbon 4s ease-in-out infinite alternate}
@keyframes entry-ribbon{from{rotate:-4deg}to{rotate:6deg}}
.entry-sparkles{position:absolute;inset:0;pointer-events:none}
.entry-sparkles i{position:absolute;width:8px;height:8px;background:#ffdfaa;clip-path:polygon(50% 0,61% 39%,100% 50%,61% 61%,50% 100%,39% 61%,0 50%,39% 39%);animation:entry-sparkle 3s ease-in-out infinite alternate}
@keyframes entry-sparkle{0%{opacity:.18;scale:.6;translate:0 3px}100%{opacity:.95;scale:1.15;translate:0 -7px}}
.entry-revealing .entry-book-object{animation:entry-book-approach .72s cubic-bezier(.2,.8,.2,1) both}
.entry-revealing .entry-book-cover{animation:entry-cover-open .72s cubic-bezier(.35,.1,.25,1) both}
.entry-revealing .entry-copy{opacity:.72;transition:opacity .4s}
@keyframes entry-book-approach{from{transform:rotate(-7deg) rotateX(4deg) rotateY(-5deg)}to{transform:rotate(0) scale(1.12)}}
@keyframes entry-cover-open{0%,12%{transform:rotateY(0)}100%{transform:rotateY(-155deg)}}
.entry-experience .modal{background:linear-gradient(150deg,#fffaf3,#fff1e3);border:1px solid #fff9eb;box-shadow:inset 0 1px 1px #fff,0 26px 90px #10071a80;animation:entry-modal-in .32s cubic-bezier(.2,.85,.2,1) both}
@keyframes entry-modal-in{from{opacity:0;transform:translateY(18px) scale(.95)}to{opacity:1;transform:none}}
.entry-experience .modal .primary{box-shadow:inset 0 1px 1px #ffb1bf77,0 5px 18px #8e315940}
@media(hover:hover){.entry-book-hit:not(:disabled):hover .entry-book-object{box-shadow:18px 26px 40px #0e071aaa}.entry-letter-button:not(:disabled):hover{transform:translateY(-2px)}}
@media(min-width:761px) and (max-aspect-ratio:4/5){.entry-layout{grid-template-columns:1fr;gap:24px}.entry-experience .entry-copy{padding:10px 0;text-align:center}.entry-experience .entry-copy h1{font-size:clamp(82px,12vw,150px)}.entry-experience .entry-copy p{font-size:clamp(22px,3vw,33px)}.entry-scene{min-height:clamp(450px,57vw,650px)}.entry-book-hit{width:clamp(275px,38vw,390px)}.entry-book-name{font-size:clamp(50px,7vw,76px)}.entry-book-tag{font-size:clamp(29px,4vw,43px)}.entry-book-date{font-size:18px}.entry-stage-top,.entry-stage-bottom{font-size:19px;padding:24px 30px}.entry-letter-button{font-size:19px!important;min-height:64px}}
@media(max-width:760px){.entry-layout{grid-template-columns:minmax(0,1fr);gap:14px}.entry-experience .entry-copy{padding:7px 2px}.entry-experience .entry-copy h1{font-size:clamp(54px,13vw,88px)}.entry-experience .entry-copy .initials{margin-bottom:7px}.entry-experience .entry-copy p{margin:20px 0 14px}.entry-experience .welcome-privacy{margin-top:10px}.entry-stage{border-radius:25px}.entry-stage-top,.entry-stage-bottom{padding:12px 14px;font-size:10px}.entry-stage-bottom{font-size:11px}.entry-scene{min-height:270px}.entry-book-hit{width:175px}.entry-letter-button{font-size:12px!important;min-height:44px}.entry-photo-card{right:5%;width:33%}}
@media(max-height:520px) and (orientation:landscape){.entry-layout{grid-template-columns:1fr 1fr;gap:14px}.entry-experience .entry-copy h1{font-size:clamp(36px,11vh,66px)}.entry-scene{min-height:210px}.entry-book-hit{width:135px}.entry-book-name{font-size:30px}.entry-book-tag{font-size:16px}.entry-book-date{font-size:9px}.entry-book-cover{gap:5px}.entry-gold-heart{margin-bottom:1px}.entry-book-monogram{margin-top:0;font-size:20px}.entry-stage-top,.entry-stage-bottom{padding:8px 11px}.entry-stage{border-radius:20px}}
@media(prefers-reduced-motion:reduce){.entry-experience *,.entry-experience *:before,.entry-experience *:after{animation:none!important;transition:none!important}.entry-book-object{transform:rotate(-5deg)}}
`;
