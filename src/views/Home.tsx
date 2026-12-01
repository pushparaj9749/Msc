import { useState } from 'react';
import { usePlayer } from '../store';
import { searchTracks, parseYouTubeId, type Track } from '../lib/api';
import { Icon } from '../components/Icon';
import { EmptyState, SectionTitle, TrackRow } from '../components/Bits';

const SUGGESTIONS = [
  'Arijit Singh hits',
  'lofi bollywood',
  'Pritam best songs',
  'arijit singh sad',
  'punjabi chill',
  '90s bollywood romantic',
  'kishore kumar classics',
  'anuv jain',
];

export function Home() {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Track[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const { setQueue, current, history, setView, enqueue } = usePlayer();

  const run = async (query: string) => {
    const term = query.trim();
    if (!term) return;
    setLoading(true);
    setErr(null);
    setQ(term);
    try {
      const found = await searchTracks(term);
      setResults(found);
      if (!found.length) setErr('Kuch nahi mila — spelling ya query badal ke dekho.');
    } catch (e: any) {
      setErr(e?.message ?? 'Search fail ho gaya.');
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  const play = (track: Track, all: Track[] = results) => {
    const start = Math.max(0, all.findIndex((t) => t.id === track.id));
    setQueue(all.length ? all : [track], start);
    setView('player');
  };

  return (
    <div className="space-y-6 pb-4">
      {/* hero */}
      <div className="relative overflow-hidden rounded-3xl border border-line/70 bg-panel/40 p-6 sm:p-8">
        <div
          className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full opacity-40 blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--accent), transparent 65%)' }}
        />
        <div className="relative flex flex-col gap-2">
          <span className="chip w-fit">YouTube only · no database · ₹0</span>
          <h1 className="title-xl text-3xl leading-[1.05] sm:text-4xl">
            Suno jaise chahte ho.
            <br />
            <span className="text-accent">Feel</span> jaise kabhi suna nahi.
          </h1>
          <p className="max-w-md text-[13px] leading-relaxed text-muted">
            AnkitWave 09D — 8D spatial presets, WebGL visualizers aur 100+ themes. Sab kuch browser
            mein, bina login, bina paid API.
          </p>
        </div>

        <div className="relative mt-5 flex gap-2">
          <div className="relative flex-1">
            <Icon
              name="search"
              size={17}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void run(q)}
              placeholder="Gaana, artist, ya YouTube link paste karo…"
              className="input !pl-10"
            />
          </div>
          <button className="btn-accent px-5" onClick={() => void run(q)} disabled={loading}>
            {loading ? <Icon name="spinner" className="animate-spin" size={17} /> : <Icon name="search" size={17} />}
            <span className="hidden sm:inline">Search</span>
          </button>
        </div>

        <div className="no-scrollbar relative mt-3 flex gap-2 overflow-x-auto">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => void run(s)}
              className="shrink-0 rounded-full border border-line px-3 py-1 text-[11.5px] text-muted transition-colors hover:border-accent/60 hover:text-ink"
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* results */}
      {err && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-[12.5px] text-red-300">
          {err}
        </div>
      )}

      {loading && (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex animate-pulse items-center gap-3 rounded-xl px-2 py-2">
              <div className="h-11 w-11 rounded-xl bg-white/5" />
              <div className="flex-1 space-y-1.5">
                <div className="h-2.5 w-1/2 rounded bg-white/5" />
                <div className="h-2 w-1/3 rounded bg-white/5" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!!results.length && (
        <div>
          <SectionTitle
            right={
              <button className="btn-accent px-4 py-1.5 text-[12px]" onClick={() => play(results[0])}>
                <Icon name="play" size={14} /> Play all
              </button>
            }
          >
            Results
          </SectionTitle>
          <div className="space-y-0.5">
            {results.map((t) => (
              <TrackRow
                key={t.id}
                track={t}
                active={current?.id === t.id}
                onClick={() => play(t)}
                right={
                  <button
                    className="btn-ghost opacity-0 transition-opacity group-hover:opacity-100"
                    onClick={(e) => {
                      e.stopPropagation();
                      enqueue(t);
                    }}
                    title="Queue me add karo"
                  >
                    <Icon name="plus" size={15} />
                  </button>
                }
              />
            ))}
          </div>
        </div>
      )}

      {!results.length && !loading && (
        <div>
          <SectionTitle>Recent</SectionTitle>
          {history.length ? (
            <div className="space-y-0.5">
              {history.slice(0, 8).map((t) => (
                <TrackRow
                  key={t.id}
                  track={t}
                  active={current?.id === t.id}
                  onClick={() => play(t, history)}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              icon="sparkles"
              title="Abhi tak kuch nahi suna"
              desc="Upar search karo — ya seedha YouTube link paste kar do. History yahan dikhegi."
              action={
                <button className="btn" onClick={() => void run('arijit singh')}>
                  Try: Arijit Singh
                </button>
              }
            />
          )}
        </div>
      )}
    </div>
  );
}
