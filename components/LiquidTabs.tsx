'use client';
import { useEffect, useRef, type PointerEvent } from 'react';
import { BookOpen, Feather, Images } from 'lucide-react';

const items = [
  { label: 'Our diary', Icon: BookOpen },
  { label: 'Writing desk', Icon: Feather },
  { label: 'Gallery', Icon: Images },
] as const;
type Props = { selected: number; onSelect: (index: number) => void; disabled?: boolean };
type Point = { x: number; v: number; lift: number; lv: number; target: number; pressed: boolean };
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

export default function LiquidTabs({ selected, onSelect, disabled = false }: Props) {
  const track = useRef<HTMLDivElement>(null);
  const lens = useRef<HTMLSpanElement>(null);
  const overlay = useRef<HTMLSpanElement>(null);
  const magnify = useRef<HTMLSpanElement>(null);
  const normal = useRef<HTMLSpanElement>(null);
  const model = useRef<Point>({ x: selected, v: 0, lift: 0, lv: 0, target: selected, pressed: false });
  const frame = useRef(0), last = useRef(0);
  const drag = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const reduced = useRef(false);
  const chosen = useRef(selected);
  chosen.current = selected;

  function paint() {
    const el = track.current, m = model.current;
    if (!el || !lens.current || !overlay.current || !magnify.current || !normal.current) return;
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    const cell = w / items.length, center = (m.x + .5) * cell;
    const lift = clamp(m.lift, 0, 1);
    const sx = 1 + .25 * lift + Math.min(.12, Math.abs(m.v) * .012);
    const sy = 1 + .14 * lift;
    const left = center - cell * sx / 2, right = center + cell * sx / 2;
    const top = (h - h * sy) / 2;
    lens.current.style.transform = 'translate3d(' + (center-cell/2) + 'px,0,0) scale(' + sx + ',' + sy + ')';
    lens.current.style.setProperty('--lens-lift', String(lift));
    overlay.current.style.clipPath = 'inset(' + top + 'px ' + (w-right) + 'px ' + top + 'px ' + left + 'px round 999px)';
    magnify.current.style.transformOrigin = center + 'px 50%';
    magnify.current.style.transform = 'scale(' + (1 + .16 * lift) + ')';
    const a = clamp(left,0,w), b = clamp(right,0,w);
    normal.current.style.maskImage = 'linear-gradient(90deg,#000 0px,#000 ' + a + 'px,transparent ' + a + 'px,transparent ' + b + 'px,#000 ' + b + 'px,#000 100%)';
    normal.current.style.webkitMaskImage = normal.current.style.maskImage;
  }
  function tick(now: number) {
    const m = model.current;
    const dt = Math.min(.025, Math.max(.001, (now - (last.current || now-16))/1000));
    last.current = now;
    // Damped physical spring. Re-targeting retains velocity across gestures.
    if (m.pressed) {
      m.x = m.target; m.v = 0;
    } else {
      m.v += ((m.target-m.x)*290 - m.v*28)*dt;
      m.x += m.v*dt;
    }
    const goal = m.pressed ? 1 : Math.min(1, Math.abs(m.target-m.x)*1.5 + Math.abs(m.v)*.12);
    m.lv += ((goal-m.lift)*260-m.lv*25)*dt;
    m.lift += m.lv*dt;
    paint();
    if (!m.pressed && Math.abs(m.target-m.x)<.001 && Math.abs(m.v)<.015 && Math.abs(m.lift)<.002 && Math.abs(m.lv)<.025) {
      m.x=m.target; m.v=0; m.lift=0; m.lv=0; paint(); frame.current=0; last.current=0;
    } else if (m.pressed && Math.abs(1-m.lift)<.002 && Math.abs(m.lv)<.025) {
      m.lift=1; m.lv=0; paint(); frame.current=0; last.current=0;
    } else frame.current=requestAnimationFrame(tick);
  }
  function wake() {
    if (reduced.current) {
      const m=model.current; m.x=m.target; m.v=0; m.lift=0; m.lv=0; paint(); return;
    }
    if (!frame.current) frame.current=requestAnimationFrame(tick);
  }
  function moveTo(i: number) {
    model.current.target=clamp(i,0,items.length-1);
    if (model.current.pressed) paint();
    wake();
  }
  useEffect(() => {
    const mq=window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync=()=>{ reduced.current=mq.matches; if(mq.matches){cancelAnimationFrame(frame.current);frame.current=0;last.current=0;} wake(); };
    sync(); mq.addEventListener('change',sync);
    const observer=new ResizeObserver(paint); if(track.current) observer.observe(track.current);
    paint();
    return ()=>{observer.disconnect();mq.removeEventListener('change',sync);cancelAnimationFrame(frame.current);frame.current=0;};
  },[]);
  useEffect(()=>{ if(!drag.current){model.current.pressed=false;moveTo(selected);} },[selected]);

  const at = (clientX: number) => {
    const r=track.current?.getBoundingClientRect();
    return r&&r.width ? clamp((clientX-r.left)/r.width*items.length-.5,0,items.length-1) : chosen.current;
  };
  function pointerDown(e: PointerEvent<HTMLDivElement>) {
    if(disabled||!e.isPrimary||e.button!==0) return;
    suppressClick.current=false;
    drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
    model.current.pressed=true;
    moveTo(chosen.current);
  }
  function pointerMove(e: PointerEvent<HTMLDivElement>) {
    const d=drag.current; if(!d||d.id!==e.pointerId) return;
    const dx=e.clientX-d.x, dy=e.clientY-d.y;
    if(!d.moved){
      if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){cancelDrag();return;}
      if(Math.abs(dx)<7) return;
      d.moved=true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    moveTo(at(e.clientX));
  }
  function pointerUp(e: PointerEvent<HTMLDivElement>) {
    const d=drag.current;if(!d||d.id!==e.pointerId)return;
    drag.current=null;model.current.pressed=false;
    if(d.moved){
      suppressClick.current=true;
      const i=Math.round(at(e.clientX)); moveTo(i); onSelect(i);
      if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
    }else moveTo(chosen.current);
  }
  function cancelDrag(){drag.current=null;model.current.pressed=false;moveTo(chosen.current);}
  const visuals=(prefix:string)=>items.map(({label,Icon})=><span key={prefix+label} className="liquid-tab-art"><Icon size={21} strokeWidth={2}/><span>{label}</span></span>);
  return <nav className="deka-liquid-nav" aria-label="Notebook views">
    <div className="liquid-track" ref={track} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={cancelDrag} onLostPointerCapture={()=>{if(drag.current)cancelDrag();}} onPointerLeave={()=>{if(drag.current&&!drag.current.moved)cancelDrag();}}>
      <span ref={normal} className="liquid-visual-grid liquid-normal" aria-hidden="true">{visuals('normal')}</span>
      <span ref={lens} className="liquid-lens" aria-hidden="true" style={{transform:'translate3d('+selected*100+'%,0,0)'}}/>
      <span ref={overlay} className="liquid-optic-clip" aria-hidden="true" style={{clipPath:'inset(0 '+((2-selected)*100/3)+'% 0 '+(selected*100/3)+'% round 999px)'}}>
        <span ref={magnify} className="liquid-visual-grid liquid-magnified">{visuals('optic')}</span>
      </span>
      <span className="liquid-hit-grid">{items.map(({label},i)=><button key={label} type="button" disabled={disabled} aria-label={label} aria-pressed={selected===i} onClick={e=>{
        if(e.detail!==0&&suppressClick.current){suppressClick.current=false;return;}
        model.current.pressed=false;moveTo(i);onSelect(i);
      }}><span className="visually-hidden">{label}</span></button>)}</span>
    </div>
  </nav>;
}
