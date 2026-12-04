import { useEffect, useMemo, useRef, useState } from 'react';
import { usePlayer } from '../store';
import { Icon } from '../components/Icon';
import { TrackArt, fmt } from '../components/Bits';
import { SCENES, Visualizer } from '../components/Visualizer';
import { PRESETS, TAG_LABELS, type PresetTag } from '../lib/presets';
import { PresetHero, PresetPills, TunePanel } from '../components/PresetUI';
import { tap } from '../lib/native';
import { activeDeck } from '../lib/audio';
import { youtube } from '../lib/youtube';

type SheetId = 'queue' | 'lyrics' | 'note' | 'preset' | 'scene' | null;

/** Does this preset need real Web Audio processing (i.e. not embed-able)? */
function needsRealDsp(p: { orbit: number; wet: number; drive: number; width: number; sub: number; bass: number; low: number; mid: number; high: number; air: number; rate: number }) {
  const eq = Math.abs(p.sub) + Math.abs(p.bass) + Math.abs(p.low) + Math.abs(p.mid) + Math.abs(p.high) + Math.abs(p.air);
  return p.orbit > 0.03 || p.wet > 0.08 || p.drive > 0.05 || Math.abs(p.width - 1) > 0.02 || eq > 2.5 || p.rate !== 1;
}

const QUICK = [
  { id: 'queue', icon: 'library', label: 'Queue' },
  { id: 'lyrics', icon: 'text', label: 'Lyrics' },
  { id: 'preset', icon: 'sliders', label: 'Preset' },
  { id: 'note', icon: 'book', label: 'Note' },
] as const;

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
    presetPulse,
    showVideo,
    setShowVideo,
    tryDsp,
  } = usePlayer();

  const [sheet, setSheet] = useState<SheetId>(null);
  const [tune, setTune] = useState(false);
  const [scene, setScene] = useState<string>(() => localStorage.getItem('aw-scene') ?? 'orb');
  const [note, setNote] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const lyricRef = useRef<HTMLDivElement>(null);
  const embedSlot = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [embedH, setEmbedH] = useState(0);

  const activePreset = useMemo(() => PRESETS.find((p) => p.id === presetId), [presetId]);

  // The YouTube iframe must stay *on screen and rendered* — off-screen or
  // zero-size iframes get throttled and the audio stalls. Two shapes:
  //   showVideo → a real 16:9 card at the top of the player screen
  //   audio-only → same rect as the visualizer stage, but fully transparent,
  //               so you hear the song and see our own reactive art
  useEffect(() => {
    if (backend !== 'yt') {
      setEmbedH(0);
      youtube.hide();
      return;
    }

    const target = () => (showVideo ? embedSlot.current : stageRef.current);

    const size = () => {
      const box = embedSlot.current;
      if (!box || !box.parentElement) return;
      const width = box.parentElement.clientWidth;
      if (width < 40) return;
      setEmbedH(Math.min(Math.round((width * 9) / 16), Math.round(window.innerHeight * 0.42)));
    };

    const place = () => {
      const el = target();
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.width < 40 || r.height < 30) return;
      youtube.showIn(
        { left: r.left, top: r.top, width: r.width, height: r.height },
        { invisible: !showVideo },
      );
    };

    if (showVideo) size();
    else setEmbedH(0);
    void youtube.preload().then(place);
    place();
    const id = window.setInterval(place, 500);
    const onResize = () => {
      if (showVideo) size();
      window.setTimeout(place, 60);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    window.addEventListener('scroll', place, true);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      window.removeEventListener('scroll', place, true);
      // leaving the player screen: shrink to a corner window instead of hiding,
      // so the audio keeps running instead of being throttled away
      if (usePlayer.getState().backend === 'yt') youtube.dockMini();
    };
  }, [backend, showVideo]);

  useEffect(() => {
    if (!current) return;
    setNote(journal[current.id]?.text ?? '');
  }, [current?.id]);

  // toast whenever a preset is applied
  useEffect(() => {
    if (!presetPulse) return;
    const p = PRESETS.find((x) => x.id === presetId);
    if (!p) return;
    setToast(p.orbit > 0.4 ? `${p.name} · 8D — headphones pe best 🎧` : p.name);
    const t = setTimeout(() => setToast(null), 1600);
    return () => clearTimeout(t);
  }, [presetPulse]);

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
      <div className="flex h-full flex-col items-center justify-center gap-4 py-16 text-center">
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
              onClick={() => usePlayer.getState().setQueue(usePlayer.getState().history, 0)}
            >
              <Icon name="play" size={15} /> Last gaana
            </button>
          )}
        </div>
      </div>
    );
  }

  const pct = duration ? Math.min(100, (position / duration) * 100) : 0;
  const fav = favorites.includes(current.id);

  return (
    <div className="relative mx-auto flex h-full w-full max-w-[560px] flex-col gap-3 pb-2">
      {/* ── YouTube player (embed mode): a real 16:9 card ─────────── */}
      {backend === 'yt' && showVideo && (
        <div className="shrink-0">
          <div
            ref={embedSlot}
            className="relative w-full overflow-hidden rounded-[20px] border border-line/70 bg-black"
            style={embedH ? { height: embedH } : { aspectRatio: '16 / 9' }}
            aria-label="YouTube player"
          />
          <p className="mt-1 flex items-center gap-1.5 px-1 text-[10px] leading-snug text-muted">
            <Icon name="wave" size={11} className="text-accent" />
            YouTube player · 8D &amp; presets ke liye direct stream chahiye — app background me try karti rehti hai
          </p>
        </div>
      )}

      {/* ── giant visual stage ────────────────────────────── */}
      <div
        ref={stageRef}
        className="relative min-h-0 flex-1 overflow-hidden rounded-[28px] border border-line/70 bg-black/60"
        style={{ minHeight: backend === 'yt' ? '30vh' : '48vh' }}
      >
        {features.visualizer ? (
          <>
            <Visualizer scene={scene} className="absolute inset-0" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
            <button
              onClick={() => setSheet('scene')}
              className="absolute right-3 top-3 flex items-center gap-1.5 rounded-full border border-white/15 bg-black/45 px-3 py-1.5 text-[10.5px] text-white/85 backdrop-blur"
            >
              <Icon name="cube" size={13} />
              {SCENES.find((s) => s.id === scene)?.name ?? 'Scene'}
            </button>
          </>
        ) : (
          <div className="flex h-full items-center justify-center p-8">
            <div className={`w-full max-w-[300px] ${playing ? 'animate-[spin_12s_linear_infinite]' : ''}`}>
              <TrackArt track={current} size={300} className="!rounded-full" />
            </div>
          </div>
        )}

        {/* track meta over the stage */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 px-5 pb-5">
          <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
            {activePreset && activePreset.id !== 'neutral' && (
              <span className="chip !py-0.5 !border-accent/40 !text-[9px] !text-accent">
                fx · {activePreset.name.length > 20 ? `${activePreset.name.slice(0, 20)}…` : activePreset.name}
              </span>
            )}
            {activePreset?.orbit ? <span className="chip !py-0.5 !border-white/15 !text-[9px]">8D</span> : null}
            {activePreset && activePreset.rate !== 1 ? (
              <span className="chip !py-0.5 !border-white/15 !text-[9px]">{Math.round(activePreset.rate * 100)}%</span>
            ) : null}
            {backend === 'yt' && (
              <span className="chip !py-0.5 !border-amber-400/40 !text-[9px] !text-amber-300">Embed · DSP off</span>
            )}
            {backend === 'yt' && (
              <button
                className="pointer-events-auto chip !py-0.5 !border-white/20 !text-[9px]"
                onClick={() => setShowVideo(!showVideo)}
              >
                {showVideo ? 'Video chhupao' : 'Video dikhao'}
              </button>
            )}
          </div>
          <h1 className="title-xl text-[26px] leading-tight text-white sm:text-3xl">{current.title}</h1>
          <p className="mt-0.5 text-[13px] text-white/60">{current.artist}</p>
        </div>
      </div>

      {/* presets need a direct stream; say it out loud with a retry */}
      {backend === 'yt' && activePreset && activePreset.id !== 'neutral' && needsRealDsp(activePreset) && (
        <button
          onClick={() => void tryDsp(true)}
          className="flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-[11px] leading-snug"
          style={{ borderColor: 'rgba(251,191,36,.35)', background: 'rgba(251,191,36,.08)', color: '#fcd34d' }}
        >
          <Icon name="wave" size={13} className="shrink-0" />
          <span className="flex-1">
            “{activePreset.name}” ke liye direct stream chahiye (embed pe DSP nahi chalta) — tap karke try karo, ya Sound Lab → Preset Lab demo sun lo
          </span>
          <Icon name="chevronRight" size={13} className="shrink-0" />
        </button>
      )}

      {/* ── progress ─────────────────────────────────────── */}
      <div className="px-1">
        <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-accent"
            style={{ width: `${pct}%`, boxShadow: '0 0 14px var(--accent)' }}
          />
          <input
            type="range"
            min={0}
            max={duration || 1}
            step={0.5}
            value={position}
            onChange={(e) => seekTo(Number(e.target.value))}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            aria-label="Seek"
          />
        </div>
        <div className="mt-1 flex justify-between text-[11px] tabular-nums text-muted">
          <span>{fmt(position)}</span>
          <span>-{fmt(Math.max(0, duration - position))}</span>
        </div>
      </div>

      {/* ── transport ────────────────────────────────────── */}
      <div className="flex items-center justify-center gap-5">
        <button
          className={`btn-ghost ${fav ? '!text-accent' : ''}`}
          onClick={() => toggleFavorite(current.id)}
          aria-label="Favourite"
        >
          <Icon name="heart" size={21} />
        </button>
        <button className="btn-ghost" onClick={() => void prev()} aria-label="Previous">
          <Icon name="prev" size={26} />
        </button>
        <button
          onClick={() => void toggle()}
          className="grid h-[68px] w-[68px] place-items-center rounded-full bg-accent text-black transition-transform active:scale-95"
          style={{ boxShadow: '0 16px 50px -14px var(--accent)' }}
          aria-label="Play or pause"
        >
          <Icon name={playing ? 'pause' : 'play'} size={28} />
        </button>
        <button className="btn-ghost" onClick={() => void next()} aria-label="Next">
          <Icon name="next" size={26} />
        </button>
        <button
          onClick={() => {
            tap();
            setSheet('preset');
          }}
          aria-label="Preset"
          className={`relative grid h-11 w-11 place-items-center rounded-full border transition-colors ${
            activePreset && activePreset.id !== 'neutral'
              ? 'border-accent/60 bg-accent/12 text-accent'
              : 'border-line text-muted'
          }`}
        >
          <Icon name="sliders" size={19} />
          {activePreset && activePreset.id !== 'neutral' && (
            <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 rounded-full bg-[var(--surface)] px-1 text-[8px] uppercase tracking-wide text-accent">
              fx
            </span>
          )}
        </button>
      </div>

      {/* ── small options row (opens sheets) ─────────────── */}
      <div className="grid grid-cols-4 gap-2">
        {QUICK.map((q) => (
          <button
            key={q.id}
            onClick={() => setSheet(q.id as SheetId)}
            className="group flex flex-col items-center gap-1 rounded-2xl border border-line/70 bg-panel/50 py-2.5 transition-colors hover:border-accent/50"
          >
            <Icon name={q.icon} size={17} className="text-muted group-hover:text-accent" />
            <span className="text-[10px] text-muted group-hover:text-ink">{q.label}</span>
          </button>
        ))}
      </div>

      {/* ── bottom sheet ─────────────────────────────────── */}
      {sheet && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end" onClick={() => setSheet(null)}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div
            className="relative max-h-[72vh] rounded-t-3xl border-t border-line bg-[var(--surface)] pb-[max(16px,env(safe-area-inset-bottom))]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 pt-3 pb-2">
              <div className="text-[14px] font-semibold capitalize">
                {sheet === 'preset' ? 'Audio presets' : sheet === 'scene' ? 'Visualizer scene' : sheet}
              </div>
              <button className="btn-ghost" onClick={() => setSheet(null)} aria-label="Close">
                <Icon name="close" size={18} />
              </button>
            </div>

            <div className="no-scrollbar max-h-[60vh] overflow-y-auto px-4 pb-4">
              {sheet === 'queue' && (
                <div className="space-y-0.5">
                  {queue.length === 0 && <div className="py-8 text-center text-[12px] text-muted">Queue khali hai</div>}
                  {queue.map((t, i) => (
                    <button
                      key={`${t.id}-${i}`}
                      onClick={() => void playIndex(i)}
                      className={`row-hover flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left ${
                        i === index ? 'bg-accent/10' : ''
                      }`}
                    >
                      <span className="w-4 text-[11px] tabular-nums text-muted">{i + 1}</span>
                      <TrackArt track={t} size={36} />
                      <div className="min-w-0 flex-1">
                        <div className={`truncate text-[12.5px] ${i === index ? 'text-accent' : ''}`}>{t.title}</div>
                        <div className="truncate text-[10.5px] text-muted">{t.artist}</div>
                      </div>
                      <span className="text-[10px] text-muted">{fmt(t.duration)}</span>
                    </button>
                  ))}
                </div>
              )}

              {sheet === 'lyrics' && (
                <div ref={lyricRef} className="space-y-2.5 py-2">
                  {!features.lyrics && (
                    <div className="rounded-xl border border-dashed border-line p-3 text-[12px] text-muted">
                      Synced Lyrics off hai. Settings → Feature Lab se on karo.
                    </div>
                  )}
                  {features.lyrics && !lyrics.length && (
                    <div className="py-6 text-center text-[12px] text-muted">Lyrics nahi mile is gaane ke liye…</div>
                  )}
                  {lyrics.map((l, i) => (
                    <button
                      key={i}
                      data-active={i === activeLine}
                      onClick={() => seekTo(l.t)}
                      className={`block w-full text-left text-[13.5px] leading-relaxed transition-all ${
                        i === activeLine ? 'font-semibold text-accent' : 'text-muted'
                      }`}
                    >
                      {l.text}
                    </button>
                  ))}
                </div>
              )}

              {sheet === 'note' && (
                <div className="space-y-2">
                  <div className="text-[12px] text-muted">Is gaane se judi yaad likh do 👇</div>
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={5}
                    placeholder="Yeh gaana sunte hi yaad aata hai…"
                    className="input resize-none text-[13px]"
                  />
                  <button className="btn w-full" onClick={() => setJournal(current.id, note)}>
                    <Icon name="check" size={15} /> Save note
                  </button>
                </div>
              )}

              {sheet === 'scene' && (
                <div className="grid grid-cols-2 gap-2">
                  {SCENES.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => {
                        setScene(s.id);
                        setSheet(null);
                      }}
                      className={`rounded-xl border px-3 py-2.5 text-left text-[12px] transition-colors ${
                        scene === s.id ? 'border-accent bg-accent/10 text-accent' : 'border-line text-muted hover:text-ink'
                      }`}
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
              )}

              {sheet === 'preset' && (
                <div className="space-y-3">
                  <PresetHero compact />

                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-[10px] uppercase tracking-[0.16em] text-muted">09D signature</span>
                      <button className="text-[10.5px] text-accent" onClick={() => setView('presets')}>
                        vault kholo
                      </button>
                    </div>
                    <PresetPills
                      list={PRESETS.filter((p) => p.signature)}
                      onPick={(id) => {
                        tap();
                        setPreset(id);
                      }}
                    />
                  </div>

                  {(Object.keys(TAG_LABELS) as PresetTag[])
                    .filter((t) => ['vibe', 'spatial', 'bass'].includes(t))
                    .map((t) => (
                      <div key={t}>
                        <div className="mb-1.5 text-[10px] uppercase tracking-[0.16em] text-muted">
                          {TAG_LABELS[t]}
                        </div>
                        <PresetPills
                          list={PRESETS.filter((p) => p.tag === t)}
                          onPick={(id) => {
                            tap();
                            setPreset(id);
                          }}
                        />
                      </div>
                    ))}

                  <button
                    onClick={() => setTune((v) => !v)}
                    className="flex w-full items-center justify-between rounded-xl border border-line px-3 py-2.5 text-left"
                  >
                    <span className="flex items-center gap-2 text-[12px]">
                      <Icon name="sliders" size={14} className="text-accent" />
                      Fine-tune — apna sound banao
                    </span>
                    <Icon name={tune ? 'chevronDown' : 'chevronRight'} size={14} className="text-muted" />
                  </button>
                  {tune && (
                    <div className="rounded-xl border border-line/70 bg-panel/40 p-3">
                      <TunePanel />
                    </div>
                  )}

                  <button className="btn w-full" onClick={() => setView('presets')}>
                    Poora vault — {PRESETS.length} presets <Icon name="chevronRight" size={14} />
                  </button>

                  <div className="flex items-center gap-2 rounded-xl border border-line px-3 py-2">
                    <Icon name="volume" size={15} className="text-muted" />
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={volume}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setVolume(v);
                        youtube.setVolume(v);
                        activeDeck().setVolume(v);
                      }}
                      className="flex-1"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* preset toast */}
      {toast && (
        <div className="pointer-events-none fixed bottom-28 left-1/2 z-50 -translate-x-1/2 rounded-full border border-accent/40 bg-[var(--surface)]/95 px-4 py-1.5 text-[11.5px] text-accent shadow-soft backdrop-blur">
          {toast}
        </div>
      )}
    </div>
  );
}
