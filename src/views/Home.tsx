import { useMemo, useRef, useState } from 'react';
import { usePlayer } from '../store';
import { searchTracks, type Track } from '../lib/api';
import { Icon } from '../components/Icon';
import { EmptyState, SectionTitle, TrackRow, TrackArt, fmt } from '../components/Bits';
import { SmartRows } from '../components/SmartRows';

const SUGGESTIONS = [
  'Arijit Singh hits',
  'lofi bollywood',
  'Pritam best songs',
  'arijit singh sad',
  'punjabi chill',
  '90s bollywood romantic',
  'kishore kumar classics',
  'anuv jain',
  'atif aslam',
  'shreya ghoshal',
];

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Raat ka sannata';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  if (h < 21) return 'Good evening';
  return 'Good night';
}

export function Home() {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Track[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const { setQueue, current, history, setView, enqueue, favorites, features } = usePlayer();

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

  const stats = useMemo(
    () => [
      { label: 'Tracks', value: history.length },
      { label: 'Favourites', value: favorites.length },
      { label: 'Minutes', value: Math.round(history.reduce((a, t) => a + (t.duration || 0), 0) / 60) },
    ],
    [history, favorites],
  );

  const surpriseMe = () => {
    if (!history.length) {
      void run('arijit singh');
      return;
    }
    const pick = history[Math.floor(Math.random() * history.length)];
    play(pick, history);
  };

  return (
    <div className="space-y-6 pb-6">
      {/* ── hero ── */}
      <div className="relative overflow-hidden rounded-3xl border border-line/70 bg-panel/50 p-5 sm:p-7">
        <div
          className="pointer-events-none absolute -right-20 -top-28 h-72 w-72 rounded-full opacity-50 blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--accent), transparent 65%)' }}
        />
        <div className="relative">
          <div className="flex items-center gap-2">
            <span className="chip !border-accent/40 !text-accent">YouTube only</span>
            <span className="chip">No database</span>
            <span className="chip">₹0</span>
          </div>

          <h1 className="title-xl mt-3 text-[26px] leading-[1.08] sm:text-[34px]">
            {greeting()}, Ankit.
            <br />
            <span className="text-accent">Aaj kya sunna hai?</span>
          </h1>

          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-muted">
            {stats.map((s) => (
              <span key={s.label}>
                <span className="font-semibold text-ink">{s.value}</span> {s.label.toLowerCase()}
              </span>
            ))}
          </div>

          {/* search */}
          <div className="mt-4 flex gap-2">
            <div className="relative flex-1">
              <Icon
                name="search"
                size={17}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
              />
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void run(q)}
                placeholder="Gaana, artist, ya YouTube link paste karo…"
                className="input !py-3 !pl-10"
                enterKeyHint="search"
              />
              {q && (
                <button
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-muted hover:text-ink"
                  onClick={() => {
                    setQ('');
                    setResults([]);
                  }}
                  aria-label="Clear"
                >
                  <Icon name="close" size={15} />
                </button>
              )}
            </div>
            <button className="btn-accent px-4 sm:px-5" onClick={() => void run(q)} disabled={loading}>
              {loading ? <Icon name="spinner" className="animate-spin" size={17} /> : <Icon name="search" size={17} />}
              <span className="hidden sm:inline">Search</span>
            </button>
          </div>

          {/* quick actions */}
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn px-3 py-1.5 text-[12px]" onClick={surpriseMe}>
              <Icon name="shuffle" size={14} /> Surprise me
            </button>
            {history.length > 0 && (
              <button className="btn px-3 py-1.5 text-[12px]" onClick={() => play(history[0], history)}>
                <Icon name="play" size={14} /> Continue
              </button>
            )}
            {features.wheel && (
              <button className="btn px-3 py-1.5 text-[12px]" onClick={() => setView('tools')}>
                <Icon name="target" size={14} /> Spin the wheel
              </button>
            )}
          </div>
        </div>
      </div>

      {/* suggestions */}
      {!results.length && features.smart && (
        <SmartRows
          onPlay={(tracks, i) => {
            setQueue(tracks, i);
            setView('player');
          }}
          onOpenSettings={() => setView('settings')}
        />
      )}

      {!results.length && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => void run(s)}
              className="shrink-0 rounded-full border border-line px-3.5 py-1.5 text-[11.5px] text-muted transition-colors hover:border-accent/60 hover:text-ink"
            >
              {s}
            </button>
          ))}
        </div>
      )}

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
              <div className="flex gap-2">
                <button className="btn px-3 py-1.5 text-[12px]" onClick={() => play(results[Math.floor(Math.random() * results.length)])}>
                  <Icon name="shuffle" size={14} />
                </button>
                <button className="btn-accent px-3.5 py-1.5 text-[12px]" onClick={() => play(results[0])}>
                  <Icon name="play" size={14} /> Play all
                </button>
              </div>
            }
          >
            {results.length} results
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
                    className="btn-ghost opacity-60 transition-opacity group-hover:opacity-100"
                    onClick={(e) => {
                      e.stopPropagation();
                      enqueue(t);
                    }}
                    title="Queue me add karo"
                  >
                    <Icon name="plus" size={16} />
                  </button>
                }
              />
            ))}
          </div>
        </div>
      )}

      {!results.length && !loading && (
        <div className="space-y-4">
          {current && (
            <div>
              <SectionTitle>Continue listening</SectionTitle>
              <button
                onClick={() => setView('player')}
                className="card flex w-full items-center gap-3 p-3 text-left transition-colors hover:border-accent/50"
              >
                <TrackArt track={current} size={52} live />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13.5px] font-semibold">{current.title}</div>
                  <div className="truncate text-[11.5px] text-muted">{current.artist}</div>
                </div>
                <Icon name="chevronRight" size={16} className="text-muted" />
              </button>
            </div>
          )}

          <div>
            <SectionTitle
              right={
                history.length > 4 ? (
                  <button className="btn-ghost text-[12px]" onClick={() => setView('library')}>
                    See all <Icon name="chevronRight" size={13} />
                  </button>
                ) : undefined
              }
            >
              Recent
            </SectionTitle>
            {history.length ? (
              <div className="space-y-0.5">
                {history.slice(0, 6).map((t) => (
                  <TrackRow key={t.id} track={t} active={current?.id === t.id} onClick={() => play(t, history)} />
                ))}
              </div>
            ) : (
              <EmptyState
                icon="sparkles"
                title="Abhi tak kuch nahi suna"
                desc="Upar search karo — ya seedha YouTube link paste kar do. History yahan dikhegi, bilkul private."
                action={
                  <button className="btn" onClick={() => void run('arijit singh')}>
                    Try: Arijit Singh
                  </button>
                }
              />
            )}
          </div>
        </div>
      )}

      {!!results.length && (
        <div className="text-center text-[10.5px] text-muted/70">
          Streams free public proxies se aate hain · koi account nahi
        </div>
      )}
    </div>
  );
}
