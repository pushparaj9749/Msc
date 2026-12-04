import { useEffect, useMemo, useState } from 'react';
import { activeSpectrum } from '../lib/audio';
import { Icon } from './Icon';
import type { Track } from '../lib/api';

/* ── No album art policy: every track gets its own generated art ── */
function hash(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function TrackArt({
  track,
  size = 48,
  className = '',
  live = false,
}: {
  track?: Track | null;
  size?: number;
  className?: string;
  live?: boolean;
}) {
  const seed = track?.id ?? 'ankitwave';
  const h = hash(seed);
  const h1 = h % 360;
  const h2 = (h1 + 60 + (h % 90)) % 360;
  const style = {
    width: size,
    height: size,
    borderRadius: Math.max(8, size * 0.22),
    background: `conic-gradient(from ${h % 360}deg at 35% 30%, hsl(${h1} 92% 58%), hsl(${h2} 88% 46%), hsl(${h1} 70% 22%), hsl(${h2} 90% 55%), hsl(${h1} 92% 58%))`,
  } as const;

  return (
    <div
      className={`relative shrink-0 overflow-hidden ${className}`}
      style={style}
      data-live={live}
    >
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(circle at 70% 75%, rgba(255,255,255,.35), transparent 55%)`,
          mixBlendMode: 'overlay',
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(0,0,0,.55), transparent 62%), linear-gradient(160deg, rgba(255,255,255,.18), transparent 40%)',
        }}
      />
      {live && (
        <div className="absolute inset-0 flex items-end justify-center gap-[2px] pb-[18%]">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className="w-[2px] rounded-full bg-white/90"
              style={{
                height: `${20 + i * 8}%`,
                animation: playing ? `eq .7s ${i * 0.14}s ease-in-out infinite` : 'none',
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

let playing = true;

export function SectionTitle({
  children,
  right,
  className = '',
}: {
  children: React.ReactNode;
  right?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`mb-3 flex items-end justify-between gap-3 ${className}`}>
      <h2 className="title-xl text-[19px]">{children}</h2>
      {right}
    </div>
  );
}

export function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      data-on={on}
      className="switch"
      onClick={() => onChange(!on)}
    >
      <span />
    </button>
  );
}

export function Slider({
  value,
  onChange,
  min = 0,
  max = 1,
  step = 0.01,
  className = '',
  accent,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  className?: string;
  accent?: string;
}) {
  return (
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className={className}
      style={accent ? ({ ['--tw-shadow' as any]: accent } as any) : undefined}
    />
  );
}

export function fmt(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function TrackRow({
  track,
  active,
  onClick,
  right,
  subtitle,
}: {
  track: Track;
  active?: boolean;
  onClick?: () => void;
  right?: React.ReactNode;
  subtitle?: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`row-hover group flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors ${
        active ? 'bg-white/5' : ''
      }`}
    >
      <TrackArt track={track} size={44} live={active} />
      <div className="min-w-0 flex-1">
        <div
          className={`truncate text-[13.5px] font-medium ${active ? 'text-accent' : 'text-ink'}`}
        >
          {track.title}
        </div>
        <div className="truncate text-[11.5px] text-muted">{subtitle ?? track.artist}</div>
      </div>
      {right}
      {!right && <span className="text-[11px] tabular-nums text-muted">{fmt(track.duration)}</span>}
    </button>
  );
}

/** Small animated spectrum used in headers. */
export function MiniSpectrum({ bars = 18 }: { bars?: number }) {
  const [vals, setVals] = useState<number[]>(() => new Array(bars).fill(0.1));

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const s = activeSpectrum(bars);
      setVals(s.map((v) => 0.12 + v));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [bars]);

  return (
    <div className="flex h-6 items-end gap-[2px]">
      {vals.map((v, i) => (
        <span
          key={i}
          className="w-[2px] rounded-full bg-accent transition-[height] duration-75"
          style={{ height: `${Math.max(8, v * 100)}%`, opacity: 0.35 + v * 0.65 }}
        />
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  desc,
  action,
}: {
  icon: string;
  title: string;
  desc: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-line px-6 py-14 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white/5 text-muted">
        <Icon name={icon} size={22} />
      </div>
      <div className="text-[15px] font-semibold">{title}</div>
      <div className="max-w-sm text-[12.5px] leading-relaxed text-muted">{desc}</div>
      {action}
    </div>
  );
}

export function useHash(n: number) {
  return useMemo(() => Array.from({ length: n }, (_, i) => i), [n]);
}
