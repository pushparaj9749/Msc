import { useEffect, useMemo, useRef, useState } from 'react';
import { usePlayer } from '../store';
import { Icon } from '../components/Icon';
import { TrackArt, fmt } from '../components/Bits';
import { SCENES, Visualizer } from '../components/Visualizer';
import { PRESETS } from '../lib/presets';

export function NowPlaying() {
  const {
    current,
    playing,
    toggle,
    next,
    prev,
    position,
    duration,
    seekTo,
    features,
    lyrics,
    loadLyrics,
    presetId,
    setPreset,
    journal,
    setJournal,
    toggleFavorite,
    favorites,
    queue,
    index,
    playIndex,
    setVolume,
    volume,
    setView,
    backend,
  } = usePlayer();

  const [scene, setScene] = useState<string>(() => localStorage.getItem('aw-scene') ?? 'orb');
  const [tab, setTab] = useState<'queue' | 'lyrics' | 'note'>('queue');
  const [note, setNote] = useState('');
  const lyricRef = useRef<HTMLDivElement>(null);

  const activePreset = useMemo(() => PRESETS.find((p) => p.id === presetId), [presetId]);

  useEffect(() => {
    localStorage.setItem('aw-scene', scene);
  }, [scene]);

  useEffect(() => {
    if (tab === 'lyrics' && features.lyrics && !lyrics.length) void loadLyrics();
  }, [tab, features.lyrics]);

  useEffect(() => {
    if (!current) return;
    setNote(journal[current.id]?.text ?? '');
  }, [current?.id]);

  const activeLine = useMemo(() => {
    let idx = -1;
    for (let i = 0; i < lyrics.length; i++) if (lyrics[i].t <= position + 0.25) idx = i;
    return idx;
  }, [lyrics, position]);

  useEffect(() => {
    const el = lyricRef.current?.querySelector('[data-active="true"]') as HTMLElement | null;
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [activeLine]);

  if (!current) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
        <img src="/mark-transparent.png" alt="" className="h-28 w-28 opacity-50" />
        <div className="text-lg font-semibold">Kuch bajao bhai 🎧</div>
        <div className="max-w-xs text-[12.5px] leading-relaxed text-muted">
          Search se gaana chuno, ya YouTube link paste kar do — player khud yahan aa jayega.
        </div>
        <div className="mt-1 flex flex-wrap justify-center gap-2">
          <button className="btn-accent px-4 py-2" onClick={() => setView('home')}>
            <Icon name="search" size={15} /> Discover
          </button>
          {usePlayer.getState().history.length > 0 && (
            <button
              className="btn px-4 py-2"
              onClick={() => {
                const h = usePlayer.getState().history;
                usePlayer.getState().setQueue(h, 0);
              }}
            >
              <Icon name="play" size={15} /> Last gaana
            </button>
          )}
        </div>
      </div>
    );
  }

  const pct = duration ? (position / duration) * 100 : 0;
  const fav = favorites.includes(current.id);

  return (
    <div className="flex h-full flex-col gap-4 lg:flex-row">
      {/* ── left: art / visualizer ── */}
      <div className="relative flex min-h-[360px] flex-1 flex-col overflow-hidden rounded-3xl border border-line/70 bg-black/40 lg:min-h-[520px]">
        {features.visualizer ? (
          <>
            <Visualizer scene={scene} className="absolute inset-0" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/80 to-transparent" />
            <div className="absolute right-3 top-3 flex max-w-[70%] flex-wrap justify-end gap-1.5">
              {SCENES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setScene(s.id)}
                  className={`rounded-full border px-2.5 py-1 text-[10px] transition-colors ${
                    scene === s.id
                      ? 'border-accent bg-accent/15 text-accent'
                      : 'border-white/10 text-white/50 hover:text-white/90'
                  }`}
                >
                  {s.name}
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center p-8">
            <div
              className="relative grid aspect-square w-full max-w-[320px] place-items-center rounded-full"
              style={{
                background: 'radial-gradient(circle, rgba(255,255,255,.06), transparent 70%)',
              }}
            >
              <div className={`w-full ${playing ? 'animate-[spin_9s_linear_infinite]' : ''}`}>
                <TrackArt track={current} size={320} className="!rounded-full" />
              </div>
              <div className="absolute h-[18%] w-[18%] rounded-full border border-white/20 bg-[var(--surface)]" />
            </div>
          </div>
        )}

        {/* track meta */}
        <div className="relative z-10 mt-auto p-5">
          <div className="mb-1 flex items-center gap-2">
            <span className="chip !py-0.5 !text-[9px]">{activePreset?.tag ?? 'clean'}</span>
            {activePreset?.orbit ? <span className="chip !py-0.5 !text-[9px]">8D</span> : null}
            {activePreset?.rate !== 1 ? (
              <span className="chip !py-0.5 !text-[9px]">{activePreset?.rate?.toFixed(2)}×</span>
            ) : null}
            {backend === 'yt' && (
              <span className="chip !py-0.5 !text-[9px] !border-amber-400/40 !text-amber-300">Embed · DSP off</span>
            )}
          </div>
          <h1 className="title-xl text-2xl leading-tight sm:text-3xl">{current.title}</h1>
          <p className="mt-1 text-[13px] text-muted">{current.artist}</p>

          {/* seek */}
          <div className="mt-4">
            <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-accent"
                style={{ width: `${pct}%`, boxShadow: '0 0 14px var(--accent)' }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={duration || 1}
              step={0.5}
              value={position}
              onChange={(e) => seekTo(Number(e.target.value))}
              className="mt-[-6px] h-1.5 w-full opacity-0"
              aria-label="Seek"
              style={{ width: '100%' }}
            />
            <div className="flex justify-between text-[11px] tabular-nums text-muted">
              <span>{fmt(position)}</span>
              <span>{fmt(duration)}</span>
            </div>
          </div>

          {/* transport */}
          <div className="mt-2 flex items-center gap-2">
            <button
              className={`btn-ghost ${fav ? '!text-accent' : ''}`}
              onClick={() => toggleFavorite(current.id)}
              title="Favourite"
            >
              <Icon name="heart" size={19} />
            </button>
            <button className="btn-ghost" onClick={() => void prev()}>
              <Icon name="prev" size={22} />
            </button>
            <button
              onClick={() => void toggle()}
              className="grid h-14 w-14 place-items-center rounded-full bg-accent text-black"
              style={{ boxShadow: '0 14px 46px -14px var(--accent)' }}
            >
              <Icon name={playing ? 'pause' : 'play'} size={24} />
            </button>
            <button className="btn-ghost" onClick={() => void next()}>
              <Icon name="next" size={22} />
            </button>
            <div className="ml-auto flex items-center gap-2">
              <Icon name="volume" size={16} className="text-muted" />
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="w-20"
              />
            </div>
          </div>
        </div>
      </div>

      {/* ── right: tabs ── */}
      <div className="flex w-full flex-col rounded-3xl border border-line/70 bg-panel/60 lg:w-[340px]">
        <div className="flex gap-1 border-b border-line/70 p-2">
          {([
            ['queue', 'Queue'],
            ['lyrics', 'Lyrics'],
            ['note', 'Note'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex-1 rounded-lg px-3 py-1.5 text-[12px] transition-colors ${
                tab === id ? 'bg-white/10 text-ink' : 'text-muted hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div ref={lyricRef} className="no-scrollbar flex-1 overflow-y-auto p-3">
          {tab === 'queue' && (
            <div className="space-y-1">
              {queue.length === 0 && <div className="p-4 text-center text-[12px] text-muted">Queue khali hai</div>}
              {queue.map((t, i) => (
                <button
                  key={`${t.id}-${i}`}
                  onClick={() => void playIndex(i)}
                  className={`row-hover flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left ${
                    i === index ? 'bg-white/5' : ''
                  }`}
                >
                  <span className="w-4 text-[11px] tabular-nums text-muted">{i + 1}</span>
                  <TrackArt track={t} size={34} />
                  <div className="min-w-0 flex-1">
                    <div className={`truncate text-[12.5px] ${i === index ? 'text-accent' : ''}`}>{t.title}</div>
                    <div className="truncate text-[10.5px] text-muted">{t.artist}</div>
                  </div>
                  <span className="text-[10px] text-muted">{fmt(t.duration)}</span>
                </button>
              ))}
            </div>
          )}

          {tab === 'lyrics' && (
            <div className="space-y-2.5 px-2 py-3">
              {!features.lyrics && (
                <div className="rounded-xl border border-dashed border-line p-3 text-[12px] text-muted">
                  Synced Lyrics off hai. Settings → Feature Lab se on karo.
                </div>
              )}
              {features.lyrics && !lyrics.length && (
                <div className="text-center text-[12px] text-muted">Lyrics nahi mile is gaane ke liye…</div>
              )}
              {lyrics.map((l, i) => (
                <button
                  key={i}
                  data-active={i === activeLine}
                  onClick={() => seekTo(l.t)}
                  className={`block w-full text-left text-[13.5px] leading-relaxed transition-all ${
                    i === activeLine ? 'scale-[1.01] font-semibold text-accent' : 'text-muted'
                  }`}
                >
                  {l.text}
                </button>
              ))}
            </div>
          )}

          {tab === 'note' && (
            <div className="space-y-2 p-1">
              <div className="text-[12px] text-muted">Is gaane se judi yaad likh do 👇</div>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                onBlur={() => setJournal(current.id, note)}
                rows={6}
                placeholder="Yeh gaana sunte hi yaad aata hai…"
                className="input resize-none text-[13px]"
              />
              <button className="btn w-full" onClick={() => setJournal(current.id, note)}>
                <Icon name="check" size={15} /> Save note
              </button>
              {journal[current.id] && (
                <div className="pt-1 text-[10.5px] text-muted">
                  Saved {new Date(journal[current.id].at).toLocaleString()}
                </div>
              )}
            </div>
          )}
        </div>

        {/* quick presets */}
        <div className="border-t border-line/70 p-2">
          <div className="mb-1.5 px-1 text-[10px] uppercase tracking-[0.16em] text-muted">Quick preset</div>
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
            {PRESETS.filter((p) => p.signature || p.tag === 'vibe' || p.tag === 'spatial')
              .slice(0, 10)
              .map((p) => (
                <button
                  key={p.id}
                  onClick={() => setPreset(p.id)}
                  className={`shrink-0 rounded-full border px-3 py-1 text-[11px] transition-colors ${
                    presetId === p.id
                      ? 'border-accent bg-accent/15 text-accent'
                      : 'border-line text-muted hover:text-ink'
                  }`}
                >
                  {p.name}
                </button>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}
