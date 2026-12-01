import { useEffect, useRef, useState } from 'react';
import { usePlayer } from '../store';
import { Icon } from '../components/Icon';
import { TrackArt } from '../components/Bits';
import { Jam, newCode, type JamState } from '../lib/jam';
import { detectPitch, freqToNote, rms, type NoteInfo } from '../lib/pitch';
import { resolveMeta } from '../lib/api';
import { activeDeck, activeContext } from '../lib/audio';

/* ═══════════ Jam Sync ═══════════ */
export function JamCard() {
  const jam = useRef<Jam>(new Jam());
  const [role, setRole] = useState<'off' | 'host' | 'guest'>('off');
  const [code, setCode] = useState('');
  const [status, setStatus] = useState('');
  const [peers, setPeers] = useState(0);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    jam.current.events = {
      onStatus: setStatus,
      onPeers: setPeers,
      onError: (m) => setErr(m),
      onState: (s) => void applyRemote(s),
    };
    return () => jam.current.leave();
  }, []);

  const applyRemote = async (s: JamState) => {
    const st = usePlayer.getState();
    if (st.current?.id !== s.trackId) {
      const meta = await resolveMeta(s.trackId);
      st.setQueue([{ ...meta, duration: s.duration || meta.duration }], 0);
      setTimeout(() => {
        activeDeck().seek(s.position);
        if (!s.playing) activeDeck().pause();
      }, 1800);
    } else {
      const drift = Math.abs(activeDeck().currentTime - s.position);
      if (drift > 1.6) activeDeck().seek(s.position);
    }
  };

  const host = async (c: string) => {
    setErr(null);
    try {
      await jam.current.host(c);
      setRole('host');
      setCode(c);
      jam.current.startSync(() => {
        const s = usePlayer.getState();
        if (!s.current) return null;
        return {
          trackId: s.current.id,
          title: s.current.title,
          artist: s.current.artist,
          duration: s.duration,
          position: activeDeck().currentTime,
          playing: s.playing,
          presetId: s.presetId,
          sentAt: Date.now(),
        };
      }, 3500);
    } catch {
      setRole('off');
    }
  };

  const join = async (c: string) => {
    setErr(null);
    try {
      await jam.current.join(c);
      setRole('guest');
      setCode(c);
    } catch {
      setRole('off');
    }
  };

  const stop = () => {
    jam.current.leave();
    setRole('off');
    setPeers(0);
    setStatus('');
    setErr(null);
  };

  return (
    <div className="space-y-3">
      {role === 'off' ? (
        <>
          <div className="flex gap-2">
            <input
              className="input"
              placeholder="Room code (jaise neon432)"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <button className="btn-accent px-3" onClick={() => void join(code)} disabled={code.trim().length < 3}>
              Join
            </button>
          </div>
          <button
            className="btn w-full justify-center"
            onClick={() => {
              const c = newCode();
              setCode(c);
              void host(c);
            }}
          >
            <Icon name="users" size={15} /> Host a room
          </button>
          <p className="text-[11.5px] leading-relaxed text-muted">
            Dost ko wahi code bhejo. Dono phones pe same gaana, same second — audio har device pe
            locally chalta hai, sirf playback state share hoti hai.
          </p>
        </>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between rounded-xl border border-accent/40 bg-accent/10 px-3 py-2">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted">{role === 'host' ? 'Room code' : 'Joined'}</div>
              <div className="font-mono text-[16px] font-semibold text-accent">{code}</div>
            </div>
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-wider text-muted">Devices</div>
              <div className="text-[15px]">{role === 'host' ? peers + 1 : 1}</div>
            </div>
          </div>
          <div className="flex items-center justify-between text-[11.5px] text-muted">
            <span>{status || 'Connected'}</span>
            <button className="btn px-2.5 py-1 text-[11px]" onClick={stop}>
              Leave
            </button>
          </div>
        </div>
      )}
      {err && <div className="rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-1.5 text-[11.5px] text-red-300">{err}</div>}
    </div>
  );
}

/* ═══════════ Karaoke / sur meter ═══════════ */
export function KaraokeCard() {
  const [on, setOn] = useState(false);
  const [note, setNote] = useState<NoteInfo | null>(null);
  const [level, setLevel] = useState(0);
  const [score, setScore] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef(0);
  const scoreRef = useRef(0);

  const stop = () => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setOn(false);
    setNote(null);
    setLevel(0);
  };

  useEffect(() => () => stop(), []);

  const start = async () => {
    setErr(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      streamRef.current = stream;
      const ctx = activeContext() ?? new AudioContext();
      if (ctx.state === 'suspended') await ctx.resume();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      src.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      setOn(true);

      let frame = 0;
      const loop = () => {
        rafRef.current = requestAnimationFrame(loop);
        analyser.getFloatTimeDomainData(buf);
        const lvl = rms(buf);
        const f = detectPitch(buf, ctx.sampleRate);
        frame++;
        if (frame % 4 === 0) {
          setLevel(Math.min(1, lvl * 6));
          setNote(f ? freqToNote(f) : null);
        }
        if (f) {
          const n = freqToNote(f);
          if (Math.abs(n.cents) < 35) {
            scoreRef.current += 1;
            setScore(Math.round(scoreRef.current / 10));
          }
        }
      };
      loop();
    } catch {
      setErr('Mic permission nahi mili (ya browser ne block kiya).');
    }
  };

  const cents = note?.cents ?? 0;
  const inTune = Math.abs(cents) < 20;

  return (
    <div className="space-y-3">
      {!on ? (
        <button className="btn-accent w-full justify-center py-2" onClick={() => void start()}>
          <Icon name="mic" size={16} /> Mic on karo
        </button>
      ) : (
        <>
          <div className="rounded-xl border border-line/70 p-3">
            <div className="flex items-center justify-between">
              <div className="font-mono text-[22px] font-semibold" style={{ color: inTune ? 'var(--accent)' : 'var(--ink)' }}>
                {note ? `${note.note}${note.octave}` : '—'}
              </div>
              <div className="text-right text-[11px] text-muted">
                {note ? `${cents > 0 ? '+' : ''}${cents} cents` : 'gaao…'}
                <div className="mt-0.5">score {score}</div>
              </div>
            </div>

            {/* tuner */}
            <div className="relative mt-3 h-1.5 rounded-full bg-white/10">
              <div className="absolute left-1/2 h-full w-[2px] -translate-x-1/2 bg-white/30" />
              <div
                className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-100"
                style={{
                  left: `${Math.max(4, Math.min(96, 50 + cents * 0.9))}%`,
                  background: inTune ? 'var(--accent)' : '#f59e0b',
                  boxShadow: `0 0 12px ${inTune ? 'var(--accent)' : '#f59e0b'}`,
                }}
              />
            </div>

            {/* level */}
            <div className="mt-3 flex items-center gap-2">
              <span className="text-[10px] uppercase tracking-wider text-muted">mic</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-accent transition-[width] duration-75" style={{ width: `${level * 100}%` }} />
              </div>
            </div>
          </div>
          <button className="btn w-full justify-center text-[12px]" onClick={stop}>
            Stop mic
          </button>
          <p className="text-[11px] leading-relaxed text-muted">
            Sur score tab badhta hai jab aawaz note ke kareeb hoti hai (±35 cents). Headphones lagao —
            warna speaker ki aawaz mic pakad lega.
          </p>
        </>
      )}
      {err && <div className="rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-1.5 text-[11.5px] text-red-300">{err}</div>}
    </div>
  );
}

/* ═══════════ 3D Vinyl Shelf ═══════════ */
export function VinylShelf({ onClose }: { onClose: () => void }) {
  const { history, setQueue, setView } = usePlayer();
  const [hover, setHover] = useState<string | null>(null);
  const records = history.slice(0, 14);

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-[#08090c]">
      <div className="flex items-center justify-between px-5 py-4">
        <div>
          <div className="text-[15px] font-semibold">Vinyl Shelf</div>
          <div className="text-[11px] text-muted">{records.length} records · uthao aur bajao</div>
        </div>
        <button className="btn-ghost" onClick={onClose}>
          <Icon name="close" size={20} />
        </button>
      </div>

      <div
        className="relative flex h-[calc(100%-84px)] items-end justify-center gap-1 px-4 pb-16"
        style={{ perspective: '1200px' }}
      >
        {records.length === 0 && (
          <div className="pb-24 text-center text-[12.5px] text-muted">
            Shelf khali hai — pehle kuch gaane bajao.
          </div>
        )}

        {records.map((t, i) => {
          const active = hover === t.id;
          return (
            <button
              key={t.id}
              onMouseEnter={() => setHover(t.id)}
              onMouseLeave={() => setHover(null)}
              onClick={() => {
                setQueue(records, i);
                setView('player');
                onClose();
              }}
              className="group relative shrink-0 transition-all duration-300"
              style={{
                transformStyle: 'preserve-3d',
                transform: active
                  ? 'translateY(-42px) rotateY(-14deg) rotateX(4deg) scale(1.06)'
                  : 'translateY(0) rotateY(-4deg)',
                width: 'clamp(64px, 11vw, 132px)',
              }}
            >
              <div
                className="relative aspect-square w-full overflow-hidden rounded-md"
                style={{
                  transform: 'rotateZ(-2deg)',
                  boxShadow: active
                    ? '0 30px 60px -18px var(--accent), 0 0 0 1px rgba(255,255,255,.12)'
                    : '0 18px 40px -22px #000, 0 0 0 1px rgba(255,255,255,.06)',
                }}
              >
                <TrackArt track={t} size={200} className="!h-full !w-full !rounded-md" />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-1.5 pt-4">
                  <div className="truncate text-[8.5px] font-medium leading-tight text-white/90">{t.title}</div>
                </div>
              </div>
              {/* record peeking out */}
              <div
                className="absolute inset-y-2 -right-3 -z-10 rounded-full bg-[#15171c]"
                style={{ width: '85%', transform: 'translateX(6px)' }}
              />
            </button>
          );
        })}

        {/* shelf plank */}
        <div
          className="absolute bottom-10 left-0 right-0 h-3"
          style={{
            background: 'linear-gradient(180deg, #1b1e25, #0b0c10)',
            boxShadow: '0 -12px 40px -18px rgba(0,229,255,.35)',
          }}
        />
      </div>
    </div>
  );
}
