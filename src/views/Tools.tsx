import { useEffect, useMemo, useRef, useState } from 'react';
import { usePlayer, FEATURES, type FeatureId } from '../store';
import { Icon } from '../components/Icon';
import { Toggle } from '../components/Bits';
import { AMBIENCE_LAYERS, Ambience } from '../lib/ambience';
import { activeContext } from '../lib/audio';
import { judge } from '../lib/guess';
import { fetchWeather, type Weather } from '../lib/api';
import { fmt } from '../components/Bits';
import { JamCard, KaraokeCard, VinylShelf } from './Extras';

const ambience = new Ambience(() => activeContext());

function Card({
  icon,
  title,
  desc,
  children,
  locked,
  onEnable,
}: {
  icon: string;
  title: string;
  desc: string;
  children?: React.ReactNode;
  locked?: boolean;
  onEnable?: () => void;
}) {
  return (
    <div className={`card p-4 ${locked ? 'opacity-90' : ''}`}>
      <div className="flex items-start gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/5 text-accent">
          <Icon name={icon} size={19} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <div className="text-[14px] font-semibold">{title}</div>
            {locked && (
              <button className="chip !text-[9px] hover:!text-ink" onClick={onEnable}>
                enable
              </button>
            )}
          </div>
          <p className="mt-0.5 text-[12px] leading-relaxed text-muted">{desc}</p>
        </div>
      </div>
      {!locked && children && <div className="mt-3">{children}</div>}
    </div>
  );
}

/* ── Sleep timer ─────────────────────────────────────────── */
function SleepCard() {
  const { sleepMinutes, sleepEndsAt, setSleep } = usePlayer();
  const [left, setLeft] = useState(0);

  useEffect(() => {
    const t = setInterval(() => {
      setLeft(sleepEndsAt ? Math.max(0, Math.round((sleepEndsAt - Date.now()) / 1000)) : 0);
    }, 500);
    return () => clearInterval(t);
  }, [sleepEndsAt]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {[15, 30, 45, 60, 90].map((m) => (
          <button
            key={m}
            onClick={() => setSleep(m)}
            className={`rounded-lg border px-3 py-1.5 text-[12px] ${
              sleepMinutes === m ? 'border-accent bg-accent/15 text-accent' : 'border-line text-muted'
            }`}
          >
            {m} min
          </button>
        ))}
        {sleepEndsAt && (
          <button onClick={() => setSleep(null)} className="rounded-lg border border-red-400/40 px-3 py-1.5 text-[12px] text-red-300">
            Cancel
          </button>
        )}
      </div>
      {!!sleepEndsAt && (
        <div className="text-[12.5px] text-muted">
          ⏳ <span className="font-mono text-accent">{fmt(left)}</span> baad music fade-out hoga aur pause ho jayega.
        </div>
      )}
    </div>
  );
}

/* ── Pomodoro ────────────────────────────────────────────── */
function PomodoroCard() {
  const [phase, setPhase] = useState<'focus' | 'break'>('focus');
  const [left, setLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(0);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      setLeft((v) => {
        if (v <= 1) {
          const nextPhase = phase === 'focus' ? 'break' : 'focus';
          setPhase(nextPhase);
          if (phase === 'focus') setDone((d) => d + 1);
          try {
            const ctx = activeContext();
            if (ctx) {
              const o = ctx.createOscillator();
              const g = ctx.createGain();
              g.gain.value = 0.08;
              o.frequency.value = nextPhase === 'break' ? 660 : 440;
              o.connect(g).connect(ctx.destination);
              o.start();
              o.stop(ctx.currentTime + 0.5);
            }
          } catch {
            /* ignore */
          }
          return nextPhase === 'focus' ? 25 * 60 : 5 * 60;
        }
        return v - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [running, phase]);

  const pct = phase === 'focus' ? 1 - left / (25 * 60) : 1 - left / (5 * 60);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4">
        <div className="relative grid h-20 w-20 place-items-center">
          <svg viewBox="0 0 36 36" className="absolute h-20 w-20 -rotate-90">
            <circle cx="18" cy="18" r="15.5" fill="none" stroke="var(--line)" strokeWidth="2.4" />
            <circle
              cx="18"
              cy="18"
              r="15.5"
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeDasharray={97.4}
              strokeDashoffset={97.4 * (1 - pct)}
            />
          </svg>
          <span className="font-mono text-[13px]">{fmt(left)}</span>
        </div>
        <div className="flex-1">
          <div className="text-[13px] font-medium">
            {phase === 'focus' ? 'Focus session' : 'Break time ☕'}
          </div>
          <div className="text-[11.5px] text-muted">{done} session{done === 1 ? '' : 's'} complete</div>
          <div className="mt-2 flex gap-1.5">
            <button className="btn px-3 py-1 text-[12px]" onClick={() => setRunning((r) => !r)}>
              {running ? 'Pause' : 'Start'}
            </button>
            <button
              className="btn px-3 py-1 text-[12px]"
              onClick={() => {
                setRunning(false);
                setPhase('focus');
                setLeft(25 * 60);
              }}
            >
              Reset
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Ambience ────────────────────────────────────────────── */
function AmbienceCard() {
  const { ambience: mix, setAmbience } = usePlayer();
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {AMBIENCE_LAYERS.map((l) => (
        <div key={l.key} className="flex items-center gap-2.5 rounded-xl border border-line/70 px-2.5 py-2">
          <Icon name={l.icon} size={16} className="shrink-0 text-muted" />
          <span className="w-16 shrink-0 text-[12px]">{l.name}</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={mix[l.key] ?? 0}
            onChange={(e) => {
              const v = Number(e.target.value);
              setAmbience(l.key, v);
              ambience.set(l.key, v);
            }}
            className="flex-1"
          />
        </div>
      ))}
    </div>
  );
}

/* ── Decision wheel ──────────────────────────────────────── */
function WheelCard() {
  const { history, setQueue, setView } = usePlayer();
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const pool = history.slice(0, 10);

  const spin = () => {
    if (!pool.length || spinning) return;
    setSpinning(true);
    setPicked(null);
    const idx = Math.floor(Math.random() * pool.length);
    const target = 360 * 5 + (360 / pool.length) * idx + 12;
    setAngle((a) => a + target);
    setTimeout(() => {
      setPicked(pool[idx].title);
      setSpinning(false);
    }, 3200);
  };

  const colors = pool.length
    ? pool.map((_, i) => `hsl(${(i * 360) / pool.length} 80% 55%)`)
    : ['#333'];

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative h-36 w-36">
        <div
          className="absolute inset-0 rounded-full border border-line"
          style={{
            background: `conic-gradient(${colors.map((c, i) => `${c} ${(i * 100) / pool.length}% ${((i + 1) * 100) / pool.length}%`).join(',')})`,
            transform: `rotate(${angle}deg)`,
            transition: 'transform 3s cubic-bezier(.16,.84,.28,1)',
            filter: 'saturate(.9)',
          }}
        />
        <div className="absolute inset-[18%] grid place-items-center rounded-full bg-[var(--surface)] text-[11px] font-semibold">
          {pool.length ? `${pool.length}` : '—'}
        </div>
      </div>
      <button className="btn-accent px-4 py-1.5 text-[12px]" onClick={spin} disabled={!pool.length || spinning}>
        <Icon name="target" size={15} /> Spin
      </button>
      {picked && (
        <div className="text-center">
          <div className="text-[12px] text-muted">Aaj yeh suno 👇</div>
          <div className="text-[14px] font-semibold text-accent">{picked}</div>
          <button
            className="btn mt-2 px-3 py-1 text-[12px]"
            onClick={() => {
              const t = pool.find((x) => x.title === picked);
              if (t) {
                setQueue(pool, pool.indexOf(t));
                setView('player');
              }
            }}
          >
            Play
          </button>
        </div>
      )}
      {!pool.length && <div className="text-[12px] text-muted">Pehle kuch gaane bajao — wheel ko options chahiye.</div>}
    </div>
  );
}

/* ── Guess the song ──────────────────────────────────────── */
function GuessCard() {
  const { history, setQueue, setView } = usePlayer();
  const [round, setRound] = useState(0);
  const [guess, setGuess] = useState('');
  const [verdict, setVerdict] = useState<{ ok: boolean; message: string } | null>(null);
  const [score, setScore] = useState(0);
  const [reveal, setReveal] = useState(false);
  const pool = history.slice(0, 12);
  const target = useMemo(() => (pool.length ? pool[round % pool.length] : null), [pool.length, round]);

  const submit = () => {
    if (!target || !guess.trim()) return;
    const aliases = [target.title.split('(')[0]];
    const v = judge(guess, target.title, aliases);
    setVerdict(v);
    if (v.ok) {
      setScore((s) => s + (v.closeness === 'exact' ? 10 : 7));
      setReveal(true);
    } else if (v.closeness === 'wrong') {
      setReveal(true);
    }
  };

  const nextRound = () => {
    setRound((r) => r + 1);
    setGuess('');
    setVerdict(null);
    setReveal(false);
  };

  if (!pool.length)
    return <div className="text-[12px] text-muted">Kam se kam 2–3 gaane bajao, phir khelte hain 🎮</div>;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-[12px]">
        <span className="text-muted">Score</span>
        <span className="font-mono text-accent">{score}</span>
      </div>
      {target && (
        <div className="rounded-xl border border-line/70 p-3">
          <div className="text-[11px] uppercase tracking-wider text-muted">Hint</div>
          <div className="mt-1 text-[13px]">
            Artist: <span className="text-accent">{target.artist}</span> · Duration {fmt(target.duration)}
          </div>
          <div className="mt-1 font-mono text-[13px] tracking-[0.3em] text-muted">
            {'_ '.repeat(Math.min(18, target.title.replace(/[^a-zA-Z ]/g, '').length || 8))}
          </div>
        </div>
      )}
      <div className="flex gap-2">
        <input
          className="input"
          placeholder="Gaane ka naam likho (spelling ki tension nahi)…"
          value={guess}
          onChange={(e) => setGuess(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
        />
        <button className="btn-accent px-4" onClick={submit}>
          <Icon name="check" size={16} />
        </button>
      </div>
      {verdict && (
        <div
          className={`rounded-lg px-3 py-2 text-[12.5px] ${
            verdict.ok
              ? 'border border-emerald-400/30 bg-emerald-400/10 text-emerald-300'
              : verdict.message.includes('kareeb')
                ? 'border border-amber-400/30 bg-amber-400/10 text-amber-300'
                : 'border border-red-400/30 bg-red-400/10 text-red-300'
          }`}
        >
          {verdict.message}
        </div>
      )}
      {reveal && target && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-line px-3 py-2">
          <span className="truncate text-[12.5px]">{target.title}</span>
          <div className="flex gap-1.5">
            <button
              className="btn px-2.5 py-1 text-[11px]"
              onClick={() => {
                setQueue(pool, pool.indexOf(target));
                setView('player');
              }}
            >
              <Icon name="play" size={13} /> Play
            </button>
            <button className="btn px-2.5 py-1 text-[11px]" onClick={nextRound}>
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Weather ─────────────────────────────────────────────── */
function WeatherCard() {
  const [w, setW] = useState<Weather | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = async () => {
    setErr(null);
    try {
      setW(await fetchWeather());
    } catch {
      setErr('Location permission chahiye (ya available nahi).');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="space-y-2">
      {w ? (
        <div className="flex items-center gap-3">
          <Icon name={w.mood === 'rain' ? 'cloudRain' : w.mood === 'night' ? 'moon' : 'sun'} size={22} className="text-accent" />
          <div>
            <div className="text-[14px] font-semibold">
              {w.label} · {Math.round(w.temp)}°C
            </div>
            <div className="text-[11.5px] text-muted">
              {w.mood === 'rain'
                ? 'Baarish = lo-fi + soft preset suggest karta hu 🌧'
                : w.mood === 'night'
                  ? 'Raat = slow orbit + low volume 🌙'
                  : 'Mausam mast hai — upbeat chalao ☀️'}
            </div>
          </div>
        </div>
      ) : (
        <div className="text-[12px] text-muted">{err ?? 'Location le rahe hain…'}</div>
      )}
      <button className="btn px-3 py-1 text-[12px]" onClick={load}>
        Refresh
      </button>
    </div>
  );
}

/* ── Gestures ────────────────────────────────────────────── */
function GestureCard() {
  const [on, setOn] = useState(false);
  const [last, setLast] = useState<string>('—');
  const lastShake = useRef(0);

  useEffect(() => {
    if (!on) return;
    const handler = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity;
      if (!a) return;
      const mag = Math.sqrt((a.x ?? 0) ** 2 + (a.y ?? 0) ** 2 + (a.z ?? 0) ** 2);
      const now = Date.now();
      if (mag > 26 && now - lastShake.current > 1200) {
        lastShake.current = now;
        setLast('shake → next');
        void usePlayer.getState().next();
      }
    };
    window.addEventListener('devicemotion', handler);
    return () => window.removeEventListener('devicemotion', handler);
  }, [on]);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[12px] text-muted">Shake to skip (phone hilao)</span>
        <Toggle
          on={on}
          onChange={async (v) => {
            if (v && typeof (DeviceMotionEvent as any).requestPermission === 'function') {
              try {
                await (DeviceMotionEvent as any).requestPermission();
              } catch {
                /* denied */
              }
            }
            setOn(v);
          }}
        />
      </div>
      <div className="text-[11px] text-muted">Last gesture: {last}</div>
    </div>
  );
}

/* ── Driving overlay ─────────────────────────────────────── */
function DrivingOverlay({ onClose }: { onClose: () => void }) {
  const { current, playing, toggle, next, prev } = usePlayer();
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-black p-6">
      <div className="flex w-full items-center justify-between">
        <span className="chip">Driving mode</span>
        <button className="btn-ghost" onClick={onClose}>
          <Icon name="close" size={20} />
        </button>
      </div>
      <div className="text-center">
        <div className="text-[24px] font-semibold leading-tight">{current?.title ?? 'Kuch bhi nahi chal raha'}</div>
        <div className="mt-1 text-[14px] text-muted">{current?.artist}</div>
      </div>
      <div className="grid w-full max-w-md grid-cols-3 gap-4 pb-8">
        <button className="grid aspect-square place-items-center rounded-3xl border border-line" onClick={() => void prev()}>
          <Icon name="prev" size={40} />
        </button>
        <button
          className="grid aspect-square place-items-center rounded-3xl bg-accent text-black"
          onClick={() => void toggle()}
        >
          <Icon name={playing ? 'pause' : 'play'} size={44} />
        </button>
        <button className="grid aspect-square place-items-center rounded-3xl border border-line" onClick={() => void next()}>
          <Icon name="next" size={40} />
        </button>
      </div>
    </div>
  );
}

/* ── main view ───────────────────────────────────────────── */
export function Tools() {
  const { features, toggleFeature, setView } = usePlayer();
  const [driving, setDriving] = useState(false);
  const [shelf, setShelf] = useState(false);

  const enable = (id: FeatureId) => {
    if (!features[id]) toggleFeature(id);
    setView('settings');
  };

  return (
    <div className="space-y-4 pb-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="title-xl text-2xl">Toolbox</h1>
          <p className="mt-0.5 text-[12px] text-muted">
            Jo off hai wo yahan locked dikhega — enable karke wahi tool khulega.
          </p>
        </div>
        <button className="btn text-[12px]" onClick={() => setView('settings')}>
          <Icon name="sliders" size={14} /> Feature Lab
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <Card
          icon="moon"
          title="Sleep Mode"
          desc="Timer lagao — gaane chalte rahenge, aakhir mein dheere se fade out ho jayega."
          locked={!features.sleep}
          onEnable={() => enable('sleep')}
        >
          <SleepCard />
        </Card>

        <Card
          icon="timer"
          title="Focus Engine"
          desc="25 min focus, 5 min break. Pomodoro ke saath music."
          locked={!features.pomodoro}
          onEnable={() => enable('pomodoro')}
        >
          <PomodoroCard />
        </Card>

        <Card
          icon="cloudRain"
          title="Ambience Mixer"
          desc="Rain, café, fire, ocean, train — sab live generate hote hain, 0 KB files."
          locked={!features.ambience}
          onEnable={() => enable('ambience')}
        >
          <AmbienceCard />
        </Card>

        <Card
          icon="target"
          title="Decision Wheel"
          desc="“Kya sunu?” — wheel ghumao, phir mat socho."
          locked={!features.wheel}
          onEnable={() => enable('wheel')}
        >
          <WheelCard />
        </Card>

        <Card
          icon="gamepad"
          title="Guess The Song"
          desc="Typo-proof quiz — galat spelling bhi accept hogi."
          locked={!features.guess}
          onEnable={() => enable('guess')}
        >
          <GuessCard />
        </Card>

        <Card
          icon="sun"
          title="Weather Sync"
          desc="Open-Meteo (free) se mausam dekh ke mood suggest karta hai."
          locked={!features.weather}
          onEnable={() => enable('weather')}
        >
          <WeatherCard />
        </Card>

        <Card
          icon="phone"
          title="Motion Gestures"
          desc="Phone hilao → next song. Chalte-firte control."
          locked={!features.gestures}
          onEnable={() => enable('gestures')}
        >
          <GestureCard />
        </Card>

        <Card
          icon="car"
          title="Driving Mode"
          desc="3 bade buttons, raat ka dark screen — car mount ke liye."
          locked={!features.driving}
          onEnable={() => enable('driving')}
        >
          <button className="btn-accent w-full py-2" onClick={() => setDriving(true)}>
            <Icon name="car" size={16} /> Start Driving Mode
          </button>
        </Card>

        <Card
          icon="users"
          title="Jam Sync"
          desc="Peer-to-peer room — same gaana, same second, har phone pe."
          locked={!features.jam}
          onEnable={() => enable('jam')}
        >
          <JamCard />
        </Card>

        <Card
          icon="mic"
          title="Karaoke / Sur Meter"
          desc="Live pitch detection — note, cents aur sur score."
          locked={!features.karaoke}
          onEnable={() => enable('karaoke')}
        >
          <KaraokeCard />
        </Card>

        <Card
          icon="disc"
          title="3D Vinyl Shelf"
          desc="Library ko record shelf ki tarah browse karo."
          locked={!features.vinyl}
          onEnable={() => enable('vinyl')}
        >
          <button className="btn-accent w-full py-2" onClick={() => setShelf(true)}>
            <Icon name="disc" size={16} /> Open shelf
          </button>
        </Card>

        <Card
          icon="wave"
          title="Crossfade"
          desc="Dual-deck — agla gaana 6 second pehle fade-in, zero gap."
          locked={!features.crossfade}
          onEnable={() => enable('crossfade')}
        >
          <div className="text-[12px] text-muted">
            ON hai — jab bhi queue mein agla track ho, 6s pehle smooth transition hoga.
          </div>
        </Card>
      </div>

      {driving && <DrivingOverlay onClose={() => setDriving(false)} />}
      {shelf && <VinylShelf onClose={() => setShelf(false)} />}
    </div>
  );
}
