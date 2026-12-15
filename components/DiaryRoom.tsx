'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Feather, Heart, Images, LockKeyhole, Sparkles, Volume2, VolumeX, CalendarDays, LibraryBig } from 'lucide-react';
import { Book, pretty } from '../lib/book';
import { Mark } from './Pieces';

type Props = {
  book: Book; current: number; status: string; shared: boolean; sound: boolean;
  toggle: () => void; onRead: () => void; onWrite: () => void; onGallery: () => void;
  onPages: () => void; onPage: (index: number) => void; onLock: () => void; onStatus: () => void;
};

export default function DiaryRoom(p: Props) {
  const [opening, setOpening] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const openingRef = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    return () => window.clearTimeout(timer.current);
  }, []);
  const open = () => {
    if (openingRef.current) return;
    openingRef.current = true;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { p.onRead(); return; }
    setOpening(true);
    timer.current = window.setTimeout(p.onRead, 690);
  };
  const memories = p.book.entries.map((entry, i) => ({ entry, i: i + 1 })).slice(-3).reverse();
  return (
    <main className={'deka-retreat' + (opening ? ' retreat-opening' : '')}>
      <style>{roomCss}</style>
      <div className="retreat-backdrop" aria-hidden="true"/>
      <div className="retreat-stars" aria-hidden="true">
        {Array.from({length: 12}, (_,i) => <i key={i} style={{left: ((i*37+9)%96)+'%',top: ((i*23+7)%75)+'%',animationDelay: -(i%7)*.9+'s'}}/>)}
      </div>
      <header className="retreat-header">
        <span className="retreat-brand"><Mark /></span>
        <button className="retreat-glass retreat-status" disabled={opening} onClick={p.onStatus}><span className="retreat-dot"/>{p.status}</button>
        <div className="retreat-header-actions">
          <button className="retreat-glass retreat-icon" disabled={opening} onClick={p.toggle} aria-pressed={p.sound} aria-label="Page sound" title="Page sound">{p.sound ? <Volume2/> : <VolumeX/>}</button>
          <button className="retreat-glass retreat-icon" disabled={opening} onClick={p.onLock} aria-label="Lock diary" title="Lock diary"><LockKeyhole/></button>
        </div>
      </header>
      <div className="retreat-intro">
        <span className="retreat-overline"><Sparkles size={14}/> A LITTLE WORLD FOR TWO</span>
        <h1 tabIndex={-1} ref={heading}>Our diary <em>room.</em></h1>
        <p>A quiet place for all the things we never want to forget.</p>
      </div>
      <div className="retreat-layout">
        <section className="retreat-stage" aria-label="Diary desk">
          <div className="retreat-stage-label"><span>01 / OUR LITTLE UNIVERSE</span><Heart size={16}/></div>
          <div className="retreat-scene">
            <div className="retreat-halo" aria-hidden="true"/>
            <div className="retreat-desk" aria-hidden="true"/>
            <div className="retreat-lantern" aria-hidden="true"><i/><b/><span/></div>
            <div className="retreat-letter" aria-hidden="true"><Heart fill="currentColor" size={21}/></div>
            <div className="retreat-petals" aria-hidden="true"><i/><i/><i/><i/></div>
            <button className="retreat-book" onClick={open} disabled={opening} aria-label="Open diary book">
              <span className="retreat-book-pages" aria-hidden="true"/>
              <span className="retreat-cover">
                <span className="retreat-cover-frame"/>
                <span className="retreat-cover-ornament"><Heart size={25} strokeWidth={1.25}/></span>
                <span className="retreat-book-title">DEKA</span>
                <span className="retreat-book-sub">Our little universe</span>
                <span className="retreat-cover-rule"/>
                <span className="retreat-book-date">25 · 06 · 2026</span>
                <span className="retreat-cover-bottom">D ♡ B</span>
              </span>
              <span className="retreat-ribbon" aria-hidden="true"/>
            </button>
          </div>
          <div className="retreat-stage-footer">
            <div><strong>Every page, a little piece of us.</strong><small>{p.book.entries.length+1} {p.book.entries.length===0?'page':'pages'} · {p.shared?'Shared diary':'On this device'}</small></div>
            <button className="retreat-open" onClick={open} disabled={opening}>{opening?'Opening…':'Open our diary'}<ArrowRight size={19}/></button>
          </div>
        </section>
        <aside className="retreat-shelf">
          <div className="retreat-shelf-head"><span className="retreat-overline">THE MEMORY SHELF</span><h2>Little moments.</h2></div>
          <button className="retreat-photo" disabled={opening} onClick={p.onGallery}>
            <img src={p.book.dedicationPhoto||'/twilight.webp'} alt="" width={360} height={190}/>
            <span>Our photographs <ArrowRight size={17}/></span>
          </button>
          <div className="retreat-memories">
            {memories.length ? memories.map(({entry,i}) => <button key={entry.id} className="retreat-memory" disabled={opening} onClick={()=>p.onPage(i)}><span className="retreat-memory-icon">{entry.mood||'♡'}</span><span><strong>{pretty(entry.date)}</strong><small>Read this memory</small></span><ArrowRight size={16}/></button>) :
            <button className="retreat-memory" disabled={opening} onClick={()=>p.onPage(0)}><span className="retreat-memory-icon"><Heart size={19}/></span><span><strong>To my love</strong><small>Where our story begins</small></span><ArrowRight size={16}/></button>}
          </div>
          <button className="retreat-glass retreat-all" disabled={opening} onClick={p.onPages}><LibraryBig size={18}/> All pages <ArrowRight size={17}/></button>
        </aside>
      </div>
      <footer className="retreat-actions">
        <button className="retreat-glass" disabled={opening} onClick={p.onWrite}><Feather/><span>Writing desk</span></button>
        <button className="retreat-glass" disabled={opening} onClick={p.onGallery}><Images/><span>Gallery</span></button>
        <button className="retreat-glass" disabled={opening} onClick={open}><BookOpen/><span>{p.current>0?'Continue reading':'Read diary'}</span></button>
      </footer>
      <p className="retreat-fineprint"><Heart size={13}/> Just us, one page at a time.</p>
    </main>
  );
}

const roomCss = `
.deka-retreat{position:relative;isolation:isolate;min-height:100vh;min-height:100svh;overflow:hidden;padding:max(18px,env(safe-area-inset-top)) clamp(16px,4vw,64px) max(24px,env(safe-area-inset-bottom));color:#fff7ee;display:flex;flex-direction:column;gap:18px;background:#1c172e}
.retreat-backdrop{position:absolute;z-index:-2;inset:0;background:linear-gradient(180deg,#17142cd9,#25172abb 46%,#20172eea),url('/twilight.webp') center/cover;pointer-events:none}
.retreat-stars{position:absolute;z-index:-1;inset:0;pointer-events:none;overflow:hidden}
.retreat-stars i{position:absolute;width:4px;height:4px;border-radius:50%;background:#ffdfac;box-shadow:0 0 10px 3px #ffca8d66;animation:retreat-twinkle 4s ease-in-out infinite alternate}
@keyframes retreat-twinkle{0%{opacity:.15;transform:translateY(0) scale(.6)}100%{opacity:.9;transform:translateY(-10px) scale(1)}}
.retreat-header,.retreat-intro,.retreat-layout,.retreat-actions,.retreat-fineprint{width:100%;max-width:1180px;margin-inline:auto}
.retreat-header{display:flex;align-items:center;gap:12px;min-height:48px}
.retreat-brand{margin-right:auto;color:#ffe3c5}
.retreat-header-actions{display:flex;gap:8px}
.retreat-glass{background:linear-gradient(145deg,#ffffff19,#ffffff05 52%,#b4799f13),#30263cbb;border:1px solid #ffe4d844;box-shadow:inset 0 1px 1px #ffffff24,0 6px 20px #140c2829;color:#fff4e9;min-height:48px;padding:10px 16px;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
.retreat-glass:focus-visible,.retreat-book:focus-visible,.retreat-open:focus-visible,.retreat-memory:focus-visible,.retreat-photo:focus-visible{outline:2px solid #ffe0a7;outline-offset:4px}
.retreat-icon{width:48px;padding:0}
.retreat-status{font-size:12px;min-height:38px;padding:7px 12px;white-space:nowrap}
.retreat-dot{width:7px;height:7px;border-radius:50%;background:#ffd0a5;box-shadow:0 0 8px #ffb990}
.retreat-intro{text-align:center;padding:10px 0 4px;animation:retreat-in .55s ease-out both}
.retreat-overline{display:inline-flex;align-items:center;gap:8px;letter-spacing:.16em;font-size:10px;font-weight:800;color:#f6cfaa}
.retreat-intro h1{font-size:clamp(44px,6vw,82px);line-height:1.02;outline:none;margin:12px 0}
.retreat-intro h1 em{font-weight:400;color:#ffc5ad}
.retreat-intro p{font-size:clamp(14px,2vw,17px);margin:0;color:#eed5d8}
.retreat-layout{display:grid;grid-template-columns:minmax(0,1.65fr) minmax(255px,1fr);gap:16px;align-items:start}
.retreat-stage,.retreat-shelf{border:1px solid #ffe2c73b;background:linear-gradient(145deg,#ffffff12,#5a2d5419),#261d35a6;border-radius:28px;box-shadow:inset 0 1px #fff8eb1a,0 22px 60px #0d081b38;min-width:0;animation:retreat-in .65s ease-out both}
@keyframes retreat-in{from{opacity:0;transform:translateY(13px)}to{opacity:1;transform:translateY(0)}}
.retreat-stage{overflow:hidden}
.retreat-stage-label{display:flex;justify-content:space-between;align-items:center;padding:20px 22px 0;color:#e9bfa5;font-size:10px;letter-spacing:.14em;font-weight:800}
.retreat-scene{position:relative;isolation:isolate;height:clamp(280px,35vw,410px);display:grid;place-items:center;perspective:1100px;overflow:hidden}
.retreat-halo{position:absolute;z-index:-1;inset:0;background:radial-gradient(ellipse at 49% 66%,#fbc18c38,transparent 63%)}
.retreat-desk{position:absolute;z-index:-1;left:-15%;right:-15%;bottom:-23%;height:51%;background:repeating-linear-gradient(1deg,#ffffff03 0px,#ffffff03 2px,transparent 4px,transparent 11px),linear-gradient(165deg,#a36a58,#4d283c 72%);border-top:1px solid #ffd0ad72;transform:perspective(450px) rotateX(28deg);box-shadow:0 -6px 55px #ffb48018}
.retreat-book{position:relative;width:clamp(165px,31vw,255px);height:clamp(230px,37vw,328px);display:block;border-radius:8px 17px 17px 8px;transform-style:preserve-3d;transform:rotate(-5deg) rotateX(8deg);transition:transform .38s cubic-bezier(.2,.8,.2,1);padding:0;box-shadow:15px 20px 28px #160b20a6;z-index:3}
.retreat-book:disabled{opacity:1}
.retreat-book-pages{position:absolute;inset:5px -8px -7px 4px;border-radius:8px 13px 15px 8px;background:repeating-linear-gradient(0deg,#e9cda3 0px,#f9e8c8 2px,#c4a588 3px,#f7e7cb 4px);box-shadow:inset -2px -3px 5px #75503e80;border:1px solid #bc9279}
.retreat-cover{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;background:linear-gradient(100deg,#3b1025 0%,#9c3a54 4%,#661e3d 9%,#8e3150 53%,#4a1434 100%);border-radius:8px 16px 16px 8px;border:1px solid #e49a9a85;box-shadow:inset 0 1px #ffd4ac80,inset -4px -4px 12px #3a102654;color:#f7d79a;transform-origin:left center;backface-visibility:hidden;overflow:hidden;transform-style:preserve-3d}
.retreat-cover:before{content:'';position:absolute;inset:0;background:linear-gradient(130deg,#ffffff00 12%,#ffffff20 38%,#ffffff00 58%);pointer-events:none}
.retreat-cover-frame{position:absolute;inset:12px 10px 12px 15px;border:1px solid #f7d59b8a;border-radius:4px 10px 10px 4px;outline:1px solid #dca87b55;outline-offset:-5px}
.retreat-cover-ornament{margin-bottom:7px}
.retreat-book-title{font:500 clamp(31px,4.4vw,53px)/1 var(--display);letter-spacing:.085em}
.retreat-book-sub{font:500 clamp(18px,2.4vw,25px)/1.1 var(--hand);color:#ffe0c7}
.retreat-cover-rule{width:52%;height:1px;background:linear-gradient(90deg,transparent,#f4cf94,transparent);margin:4px}
.retreat-book-date{font:700 10px var(--ui);letter-spacing:.12em}
.retreat-cover-bottom{font:500 23px var(--hand);margin-top:11px}
.retreat-ribbon{position:absolute;right:19%;bottom:-19px;width:19px;height:26px;background:linear-gradient(90deg,#a7294c,#da6a7c);clip-path:polygon(0 0,100% 0,100% 100%,50% 77%,0 100%);transform-origin:top;animation:retreat-ribbon 4s ease-in-out infinite alternate;z-index:-1}
@keyframes retreat-ribbon{from{transform:rotate(-4deg)}to{transform:rotate(5deg)}}
.retreat-lantern{position:absolute;right:9%;bottom:14%;width:38px;height:76px;background:linear-gradient(90deg,#432b40,#d3a677 46%,#4b2a36);border:2px solid #e2b68b;border-radius:12px 12px 8px 8px;box-shadow:0 0 50px 11px #ffb56042}
.retreat-lantern i{position:absolute;inset:13px 5px;background:radial-gradient(ellipse at 50% 66%,#fff5cc,#f2b26e 30%,#59312e 77%);border-radius:5px;animation:retreat-twinkle 3s ease-in-out infinite alternate}
.retreat-lantern b{position:absolute;top:-12px;left:12px;width:10px;height:13px;border:2px solid #d7a77b;border-radius:7px}
.retreat-lantern span{position:absolute;bottom:-7px;left:-4px;right:-4px;height:7px;border-radius:4px;background:#a57964}
.retreat-letter{position:absolute;left:9%;bottom:10%;width:78px;height:54px;border-radius:3px;background:linear-gradient(145deg,#fff0d5,#c98e85);transform:rotate(-15deg);display:grid;place-items:center;box-shadow:5px 9px 14px #13091c66;color:#a43c59}
.retreat-letter:before{position:absolute;content:'';inset:0;background:linear-gradient(33deg,transparent 49%,#a05d613b 50%,transparent 52%),linear-gradient(-33deg,transparent 49%,#a05d613b 50%,transparent 52%)}
.retreat-petals i{position:absolute;width:17px;height:9px;border-radius:85% 20% 70% 30%;background:linear-gradient(145deg,#f8a4ab,#a83c65);bottom:10%;left:26%;transform:rotate(28deg);box-shadow:1px 3px 5px #25102766}
.retreat-petals i:nth-child(2){left:69%;bottom:8%;transform:rotate(-25deg)}
.retreat-petals i:nth-child(3){left:18%;bottom:23%;transform:rotate(56deg)}
.retreat-petals i:nth-child(4){left:77%;bottom:25%;transform:rotate(-42deg)}
.retreat-stage-footer{padding:15px 20px 20px;display:flex;align-items:center;justify-content:space-between;gap:12px;background:#21172d50;border-top:1px solid #ffe7d31b}
.retreat-stage-footer strong{display:block;font-size:14px}.retreat-stage-footer small{display:block;color:#dcbfc9;margin-top:4px;font-size:12px}
.retreat-open{white-space:nowrap;min-height:50px;padding:12px 18px;color:#482338;background:linear-gradient(155deg,#fff1d5,#ffc2a6 52%,#e99492);box-shadow:inset 0 1px 2px #fff9e9,0 7px 24px #ff9b7a38;font-weight:850}
.retreat-shelf{padding:20px;display:grid;gap:14px;animation-delay:.08s}
.retreat-shelf h2{font-size:clamp(27px,3vw,39px);margin-top:6px}
.retreat-photo{display:flex;flex-direction:column;align-items:stretch;border-radius:15px;padding:6px;background:#fff3e5;color:#692d45;box-shadow:0 7px 24px #140b20a6;gap:0;overflow:hidden}
.retreat-photo img{display:block;width:100%;height:auto;aspect-ratio:1.9;object-fit:cover;border-radius:10px}
.retreat-photo span{display:flex;justify-content:space-between;align-items:center;padding:10px 6px 5px;font-size:13px}
.retreat-memories{display:grid;gap:7px;min-width:0}
.retreat-memory{display:flex;text-align:left;justify-content:flex-start;gap:10px;border-radius:15px;padding:9px 11px;background:#ffffff09;border:1px solid #ffffff12;min-width:0}
.retreat-memory-icon{display:grid;place-items:center;width:37px;height:37px;flex:none;border-radius:11px;background:#e5afac23;color:#ffd0b0;font-size:20px}
.retreat-memory>span:nth-child(2){flex:1;min-width:0}.retreat-memory strong,.retreat-memory small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.retreat-memory strong{font-size:13px}.retreat-memory small{font-size:11px;color:#d8b9c3;margin-top:3px}
.retreat-all{justify-content:space-between;border-radius:15px;font-size:13px}
.retreat-actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.retreat-actions button{border-radius:19px;font-size:14px}
.retreat-fineprint{display:flex;align-items:center;justify-content:center;gap:6px;font-size:12px;color:#e1b9bd;margin-block:0}
.retreat-opening .retreat-book{animation:retreat-zoom .69s cubic-bezier(.22,.75,.25,1) both}
.retreat-opening .retreat-cover{animation:retreat-uncover .69s cubic-bezier(.3,.1,.3,1) both}
@keyframes retreat-zoom{0%{transform:rotate(-5deg) rotateX(8deg)}100%{transform:rotate(0) rotateX(0) scale(1.14)}}
@keyframes retreat-uncover{0%,12%{transform:rotateY(0)}100%{transform:rotateY(-150deg)}}
.retreat-opening .retreat-stage-footer,.retreat-opening .retreat-shelf,.retreat-opening .retreat-actions{opacity:.65;transition:opacity .3s}
@media(hover:hover){.retreat-book:not(:disabled):hover{transform:rotate(-2deg) rotateX(3deg) translateY(-7px)}.retreat-glass:not(:disabled):hover,.retreat-memory:not(:disabled):hover{background-color:#64415e}.retreat-open:not(:disabled):hover{transform:translateY(-2px);box-shadow:0 10px 30px #ff9b7a55}}
@media(max-width:760px){.deka-retreat{gap:14px}.retreat-layout{grid-template-columns:minmax(0,1fr);gap:12px}.retreat-intro{padding:4px 0}.retreat-stage-label{padding:16px 16px 0}.retreat-scene{height:290px}.retreat-book{width:175px;height:231px}.retreat-stage-footer{padding:13px 14px 15px}.retreat-shelf{padding:16px;gap:10px}.retreat-shelf h2{font-size:30px}.retreat-photo img{aspect-ratio:2.4}.retreat-actions button{font-size:12px;padding:9px 6px;gap:5px}.retreat-actions button svg{width:16px;height:16px}.retreat-header .mark{font-size:20px;gap:5px}.retreat-header .mark svg{width:35px;height:35px}.retreat-header{gap:7px}.retreat-header-actions{gap:5px}.retreat-icon{width:44px;min-height:44px}.retreat-status{padding:6px 9px}.retreat-lantern{right:8%;height:62px;width:32px}.retreat-letter{left:8%;width:62px;height:43px}}
@media(max-width:360px){.retreat-stage-footer{flex-direction:column;align-items:stretch}.retreat-stage-footer>div{text-align:center}.retreat-header .retreat-status{font-size:10px}.retreat-actions button{flex-direction:column;min-height:56px}.retreat-scene{height:265px}.retreat-book{width:159px;height:215px}}
@media(prefers-reduced-motion:reduce){.deka-retreat *,.deka-retreat *:before,.deka-retreat *:after{animation:none!important;transition:none!important}.retreat-book{transform:none}}
@media print{.deka-retreat{display:none}}
`;
