'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { Heart, Volume2, VolumeX } from 'lucide-react';

export function Sound({ on, toggle }: { on: boolean; toggle: () => void }) {
  return (
    <button
      className="glass circle"
      aria-label="Page sound"
      title={on ? 'Mute page sound' : 'Turn page sound on'}
      aria-pressed={on}
      onClick={toggle}
    >
      {on ? <Volume2 /> : <VolumeX />}
    </button>
  );
}

export function Atmosphere({ children, mode }: { children: ReactNode; mode: string }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = layer.current!;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const light =
      (navigator.hardwareConcurrency || 8) <= 4 ||
      !!(navigator as Navigator & { connection?: { saveData: boolean } }).connection?.saveData;
    el.classList.toggle('lightweight', light);
    let frame = 0,
      x = 0,
      y = 0;
    const glow = (event: PointerEvent) => {
      if (light || reduce.matches) return;
      x = event.clientX;
      y = event.clientY;
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          el.style.setProperty('--light-x', x + 'px');
          el.style.setProperty('--light-y', y + 'px');
        });
    };
    window.addEventListener('pointermove', glow, { passive: true });
    return () => {
      window.removeEventListener('pointermove', glow);
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <div ref={layer} className={'world ' + mode}>
      <div className="scenery" aria-hidden="true">
        <img src="/twilight.webp" alt="" width="1672" height="941" fetchPriority="high" />
        <div className="dusk" />
        <span className="lights" />
        {Array.from({ length: 16 }, (_, i) => (
          <i
            key={i}
            style={{
              left: ((i * 37 + 3) % 98) + '%',
              top: ((i * 19 + 9) % 93) + '%',
              animationDelay: -(i % 7) * 1.33 + 's',
              animationDuration: 9 + (i % 5) + 's',
            }}
          />
        ))}
      </div>
      <svg width="0" height="0" className="filterbank" aria-hidden="true">
        <defs>
          <filter
            id="refract"
            colorInterpolationFilters="sRGB"
            x="-10%"
            y="-10%"
            width="120%"
            height="120%"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency=".009 .018"
              numOctaves="2"
              seed="18"
              result="grain"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="grain"
              scale="19"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>
      {children}
    </div>
  );
}

export function Celestial() {
  return (
    <svg
      className="celestial"
      aria-hidden="true"
      viewBox="0 0 260 277"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.1"
      strokeLinecap="round"
    >
      <circle cx="130" cy="138" r="79" opacity=".46" strokeDasharray="2 4" />
      <circle cx="130" cy="138" r="70" opacity=".68" />
      <ellipse cx="130" cy="138" rx="118" ry="34" transform="rotate(-32 130 138)" opacity=".76" />
      <path d="M138 94a46 46 0 1 0 37 64 44 44 0 0 1-37-64z" fill="currentColor" fillOpacity=".24" />
      <path d="M127 97c-31 13-34 60-3 76m-8-66c-16 16-17 41-1 57M137 180c4 1 10 1 15 0" />
      <path d="M130 25v25m0 177v27M116 33h28m-28 211h28M158 101v36m-18-18h36" />
      {[
        [158, 119, 1.2],
        [130, 28, 0.81],
        [130, 249, 0.81],
        [38, 118, 0.68],
        [48, 181, 0.8],
        [211, 83, 0.9],
        [201, 176, 0.48],
        [87, 81, 0.56],
        [109, 139, 0.33],
        [182, 152, 0.4],
        [66, 230, 0.49],
        [65, 46, 0.38],
        [210, 215, 0.5],
        [146, 141, 0.25],
      ].map(([x, y, z], i) => (
        <path
          key={i}
          fill="currentColor"
          stroke="none"
          transform={'translate(' + x + ',' + y + ') scale(' + z + ')'}
          d="M0-14Q1-1 11 0Q1 1 0 14Q-1 1-11 0Q-1-1 0-14Z"
        />
      ))}
      <g strokeWidth=".85">
        {[0, 1, 2, 3].map((i) => (
          <path
            key={i}
            transform={'translate(130,138) rotate(' + (i * 90 + 45) + ')'}
            d="M0 78v16m-5-9 5 9 5-9M-7 98l7 10 7-10"
          />
        ))}
      </g>
    </svg>
  );
}
export function Cover({ opening = false }: { opening?: boolean }) {
  return (
    <span aria-hidden="true" className={'volume' + (opening ? ' opened' : '')}>
      <span className="pages-edge" />
      <span className="tail" />
      <span className="first-leaf">
        <Heart />
        <i>For us</i>
      </span>
      <span className="cover">
        <span className="emboss">
          <span>DEKA</span>
          <Celestial />
          <b>D ♡ B</b>
          <small>25 · 06 · 2026</small>
        </span>
        <span className="glint" />
      </span>
    </span>
  );
}
