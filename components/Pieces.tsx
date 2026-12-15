import { ReactNode, useEffect, useId, useRef } from 'react';
import { X, Heart } from 'lucide-react';
export function Modal({
  title,
  children,
  close,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  wide?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      className={wide ? 'modal wide' : 'modal'}
      ref={dialog}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) {
          const box = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < box.left ||
            e.clientX > box.right ||
            e.clientY < box.top ||
            e.clientY > box.bottom
          )
            close();
        }
      }}
    >
      <header>
        <h2 id={id}>{title}</h2>
        <button aria-label="Close" className="icon" onClick={close}>
          <X />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function Mark() {
  return (
    <span className="mark" translate="no">
      <svg
        width="45"
        height="42"
        viewBox="0 0 50 46"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M25 39C19 32 11 32 4 33V12c10-1 17 4 21 11 4-7 11-12 21-11v21c-7-1-15-1-21 6Zm0-16v16M8 17c6 0 10 3 13 6m21-6c-6 0-10 3-13 6M8 22c6 0 10 3 13 6m21-6c-6 0-10 3-13 6" />
        <path d="M25 13C12 5 22 0 25 6c3-6 13-1 0 7Z" fill="currentColor" />
      </svg>
      DEKA
    </span>
  );
}
export function Rustle(on: boolean) {
  if (!on) return;
  try {
    const ctx = new AudioContext(),
      buffer = ctx.createBuffer(1, ctx.sampleRate * 0.34, ctx.sampleRate),
      values = buffer.getChannelData(0);
    for (let i = 0; i < values.length; i++) {
      const p = i / values.length;
      values[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * p) ** 2 * 0.07;
    }
    const src = ctx.createBufferSource(),
      f = ctx.createBiquadFilter();
    src.buffer = buffer;
    f.type = 'bandpass';
    f.frequency.value = 1500;
    f.frequency.exponentialRampToValueAtTime(4900, ctx.currentTime + 0.3);
    src.connect(f).connect(ctx.destination);
    src.onended = () => void ctx.close();
    src.start();
  } catch {}
}
export function Flourish() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 148 36"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      className="flourish"
    >
      <path d="M3 29c26-15 68-18 99-12s22 14 13 6C92 1 125 0 124 17c8-20 38-14 1 14-4 2-7 1-9-2" />
    </svg>
  );
}
export function Burst() {
  return (
    <div aria-hidden="true" className="burst">
      {Array.from({ length: 19 }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 73) % 93) + 2 + '%',
            animationDelay: (i % 6) * 0.08 + 's',
            color: ['#ff9eab', '#ffe19e', '#ffd2c0'][i % 3],
          }}
        >
          <Heart fill="currentColor" size={13 + (i % 5) * 5} />
        </i>
      ))}
    </div>
  );
}
