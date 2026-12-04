import { useId, useState } from 'react';
import { usePlayer } from '../store';
import { Icon } from './Icon';
import { presetChips, type Preset } from '../lib/presets';
import { runOrbitTest, type OrbitTestResult } from '../lib/orbitTest';
import { StereoMeter } from './StereoMeter';

/* ────────────────────────────────────────────────────────────
   EqCurve — a real frequency-response fingerprint drawn from the
   preset numbers. Every card shows what the preset actually does,
   so you can "see" the sound before you tap it.
   ──────────────────────────────────────────────────────────── */
const BANDS: { f: number; w: number; k: keyof Preset }[] = [
  { f: 55, w: 1.5, k: 'sub' },
  { f: 110, w: 1.3, k: 'bass' },
  { f: 260, w: 1.2, k: 'low' },
  { f: 1100, w: 1.4, k: 'mid' },
  { f: 3800, w: 1.2, k: 'high' },
  { f: 11000, w: 1.5, k: 'air' },
];

function responseAt(p: Preset, f: number, intensity = 1): number {
  let db = 0;
  for (const b of BANDS) {
    const x = Math.log2(f / b.f) / b.w;
    db += (Number(p[b.k]) || 0) * Math.exp(-0.5 * x * x);
  }
  return db * intensity;
}

export function EqCurve({
  preset,
  height = 44,
  intensity = 1,
  className = '',
}: {
  preset: Preset;
  height?: number;
  intensity?: number;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const W = 100;
  const H = 40;
  const N = 64;
  const pts: [number, number][] = [];
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const f = 40 * Math.pow(16000 / 40, t);
    const db = Math.max(-15, Math.min(15, responseAt(preset, f, intensity)));
    pts.push([t * W, H / 2 - (db / 15) * (H / 2 - 3)]);
  }
  const line = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
  const area = `${line} L${W},${H} L0,${H} Z`;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      height={height}
      className={`w-full ${className}`}
      aria-hidden
    >
      <defs>
        <linearGradient id={`eqf${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.42" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <line x1="0" y1={H / 2} x2={W} y2={H / 2} stroke="currentColor" strokeOpacity="0.16" strokeWidth="0.4" strokeDasharray="2 2" />
      <path d={area} fill={`url(#eqf${uid})`} />
      <path d={line} fill="none" stroke="var(--accent)" strokeWidth="0.9" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/* ── strength slider ──────────────────────────────────────── */
export function IntensitySlider({ compact = false }: { compact?: boolean }) {
  const { presetIntensity, setPresetIntensity } = usePlayer();
  const pct = Math.round(presetIntensity * 100);
  return (
    <div className={compact ? 'space-y-1' : 'space-y-1.5'}>
      <div className="flex items-baseline justify-between">
        <span className="text-[10px] uppercase tracking-[0.16em] text-muted">Preset strength</span>
        <span className="text-[11px] tabular-nums text-accent">{pct}%</span>
      </div>
      <input
        type="range"
        min={0}
        max={1.6}
        step={0.01}
        value={presetIntensity}
        onChange={(e) => setPresetIntensity(Number(e.target.value))}
        className="w-full"
        aria-label="Preset strength"
      />
      <div className="flex justify-between text-[9.5px] text-muted">
        <span>Off</span>
        <span>Natural</span>
        <span>Max</span>
      </div>
    </div>
  );
}

/* ── hero: what is playing right now ──────────────────────── */
export function PresetHero({ compact = false }: { compact?: boolean }) {
  const { preset, presetIntensity, tuned, resetTune, backend, abCompare, tryDsp, loading, volume, setVolume } = usePlayer();
  const [test, setTest] = useState<OrbitTestResult | null>(null);
  const [testing, setTesting] = useState(false);

  const startTest = async () => {
    setTesting(true);
    setTest(null);
    const prev = volume;
    setVolume(Math.min(prev, 0.12)); // duck the song so the sweep is clear
    try {
      setTest(await runOrbitTest());
    } catch {
      setTest({
        stereo: false,
        left: 0,
        right: 0,
        leak: 0,
        verdict: 'Test fail hua — dobara try karo.',
      });
    } finally {
      setVolume(prev);
      setTesting(false);
    }
  };
  return (
    <div className="relative overflow-hidden rounded-2xl border border-accent/35 bg-accent/[0.06] p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[9.5px] uppercase tracking-[0.18em] text-accent">
            <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
            live preset
          </div>
          <div className="mt-0.5 truncate text-[15px] font-semibold leading-tight">{preset.name}</div>
        </div>
        {tuned && (
          <button onClick={resetTune} className="shrink-0 rounded-full border border-accent/40 px-2 py-0.5 text-[10px] text-accent">
            reset
          </button>
        )}
      </div>
      <div className="-mx-1 mt-1 text-accent">
        <EqCurve preset={preset} height={compact ? 44 : 62} intensity={presetIntensity} />
      </div>
      <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-muted">{preset.blurb}</p>

      {preset.orbit > 0.03 && (
        <div className="mt-2 flex items-center gap-3 rounded-lg border border-line/70 bg-black/25 px-2 py-1.5">
          <StereoMeter height={30} />
          <div className="min-w-0 flex-1">
            <div className="text-[10px] uppercase tracking-[0.14em] text-accent">8D · left ⇄ right</div>
            <div className="text-[9.5px] leading-tight text-muted">
              Bars ulta-seedha hilte hain? Panning live hai. Dono barabar rehte hain to DSP off hai.
            </div>
          </div>
        </div>
      )}
      <div className="mt-2">
        <IntensitySlider compact={compact} />
      </div>
      {backend === 'yt' ? (
        <div className="mt-2 rounded-lg border border-amber-400/30 bg-amber-400/10 px-2 py-1.5">
          <p className="text-[10.5px] leading-snug text-amber-300">
            Embed mode — yahan sirf speed lagti hai, aur <b className="text-amber-200">screen off / minimize pe gaana ruk jayega</b>.
            Direct stream chahiye: neeche button dabao, ya Settings → Stream servers me apna instance daalo.
          </p>
          <button
            onClick={() => void tryDsp(true)}
            disabled={loading}
            className="mt-1.5 rounded-full border border-amber-400/50 px-2.5 py-1 text-[10.5px] font-medium text-amber-200 disabled:opacity-50"
          >
            {loading ? 'Try ho raha hai…' : 'DSP try karo'}
          </button>
        </div>
      ) : null}

      <div className="mt-2 grid grid-cols-2 gap-1.5">
        <button
          onClick={() => void startTest()}
          disabled={testing}
          className="flex items-center justify-center gap-1.5 rounded-lg border border-line py-1.5 text-[10.5px] text-muted active:border-accent/60 active:text-accent disabled:opacity-50"
        >
          <Icon name="waveform" size={12} />
          {testing ? 'Test chal raha…' : '8D test'}
        </button>
        {backend !== 'yt' && (
          <button
            onPointerDown={() => abCompare(true)}
            onPointerUp={() => abCompare(false)}
            onPointerLeave={() => abCompare(false)}
            onPointerCancel={() => abCompare(false)}
            className="flex select-none items-center justify-center gap-1.5 rounded-lg border border-line py-1.5 text-[10.5px] text-muted active:border-accent/60 active:text-accent"
          >
            <Icon name="wave" size={12} /> Hold · original
          </button>
        )}
      </div>

      {test && (
        <div
          className={`mt-2 rounded-lg border px-2 py-1.5 text-[10.5px] leading-snug ${
            test.stereo
              ? 'border-emerald-400/35 bg-emerald-400/10 text-emerald-300'
              : 'border-amber-400/35 bg-amber-400/10 text-amber-300'
          }`}
        >
          {test.verdict}
        </div>
      )}

    </div>
  );
}

/* ── card used in the vault grid ──────────────────────────── */
export function PresetCard({
  preset,
  active,
  onPick,
}: {
  preset: Preset;
  active: boolean;
  onPick: () => void;
}) {
  return (
    <button
      onClick={onPick}
      className={`group relative overflow-hidden rounded-2xl border p-2.5 text-left transition-all active:scale-[0.985] ${
        active
          ? 'border-accent/70 bg-accent/[0.07] shadow-[0_10px_30px_-18px_var(--accent)]'
          : 'border-line/70 bg-panel/40 hover:border-white/25'
      }`}
    >
      <div className={active ? 'text-accent' : 'text-ink/70 group-hover:text-ink'}>
        <EqCurve preset={preset} height={40} />
      </div>
      <div className="mt-1.5 flex items-start gap-1">
        <div className="min-w-0 flex-1">
          <div className={`truncate text-[12px] font-medium leading-tight ${active ? 'text-accent' : ''}`}>
            {preset.name}
          </div>
          <div className="mt-1 flex flex-wrap gap-1">
            {presetChips(preset).map((c) => (
              <span key={c} className="rounded-full bg-white/5 px-1.5 py-[1px] text-[9px] text-muted">
                {c}
              </span>
            ))}
          </div>
        </div>
        {active && <Icon name="check" size={13} className="mt-0.5 shrink-0 text-accent" />}
      </div>
    </button>
  );
}

/* ── fine-tune: real controls, live on the audio ──────────── */
type Row = {
  key: keyof Preset;
  label: string;
  min: number;
  max: number;
  step: number;
  fmt: (v: number) => string;
};

const ROWS: Row[] = [
  { key: 'sub', label: 'Sub', min: -9, max: 12, step: 0.5, fmt: (v) => `${v.toFixed(1)} dB` },
  { key: 'bass', label: 'Bass', min: -9, max: 12, step: 0.5, fmt: (v) => `${v.toFixed(1)} dB` },
  { key: 'low', label: 'Body', min: -8, max: 8, step: 0.5, fmt: (v) => `${v.toFixed(1)} dB` },
  { key: 'mid', label: 'Vocal', min: -10, max: 10, step: 0.5, fmt: (v) => `${v.toFixed(1)} dB` },
  { key: 'high', label: 'Presence', min: -10, max: 10, step: 0.5, fmt: (v) => `${v.toFixed(1)} dB` },
  { key: 'air', label: 'Air', min: -12, max: 10, step: 0.5, fmt: (v) => `${v.toFixed(1)} dB` },
  { key: 'wet', label: 'Reverb', min: 0, max: 1, step: 0.01, fmt: (v) => `${Math.round(v * 100)}%` },
  { key: 'room', label: 'Room size', min: 0, max: 1, step: 0.01, fmt: (v) => `${(0.4 + v * 2.6).toFixed(1)} s` },
  { key: 'orbit', label: '8D orbit', min: 0, max: 1, step: 0.01, fmt: (v) => (v < 0.03 ? 'off' : `${Math.round(v * 100)}%`) },
  { key: 'width', label: 'Width', min: 0, max: 1.7, step: 0.01, fmt: (v) => (v < 0.1 ? 'mono' : `${Math.round(v * 100)}%`) },
  { key: 'drive', label: 'Tape drive', min: 0, max: 1, step: 0.01, fmt: (v) => `${Math.round(v * 100)}%` },
  { key: 'comp', label: 'Punch', min: 0, max: 1, step: 0.01, fmt: (v) => `${Math.round(v * 100)}%` },
  { key: 'rate', label: 'Speed', min: 0.7, max: 1.4, step: 0.01, fmt: (v) => `${Math.round(v * 100)}%` },
];

export function TunePanel() {
  const { preset, tunePreset, resetTune, tuned } = usePlayer();
  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <div className="text-[10px] uppercase tracking-[0.16em] text-muted">Fine-tune (live)</div>
        {tuned && (
          <button onClick={resetTune} className="text-[10.5px] text-accent">
            reset
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-2">
        {ROWS.map((r) => {
          const v = Number(preset[r.key] ?? 0);
          return (
            <label key={r.key} className="block">
              <div className="flex items-baseline justify-between">
                <span className="text-[10.5px] text-muted">{r.label}</span>
                <span className="text-[10px] tabular-nums text-ink/80">{r.fmt(v)}</span>
              </div>
              <input
                type="range"
                min={r.min}
                max={r.max}
                step={r.step}
                value={v}
                onChange={(e) => tunePreset(r.key, Number(e.target.value) as any)}
                className="w-full"
              />
            </label>
          );
        })}
      </div>
    </div>
  );
}

/* ── compact row of preset pills for the player sheet ────── */
export function PresetPills({
  list,
  onPick,
}: {
  list: Preset[];
  onPick: (id: string) => void;
}) {
  const { presetId } = usePlayer();
  return (
    <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
      {list.map((p) => {
        const on = presetId === p.id;
        return (
          <button
            key={p.id}
            onClick={() => onPick(p.id)}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-[11.5px] transition-colors ${
              on ? 'border-accent bg-accent/15 text-accent' : 'border-line text-muted hover:text-ink'
            }`}
          >
            {p.name}
          </button>
        );
      })}
    </div>
  );
}
