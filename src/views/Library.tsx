import { useMemo, useState } from 'react';
import { usePlayer } from '../store';
import { Icon } from '../components/Icon';
import { EmptyState, SectionTitle, TrackRow, fmt } from '../components/Bits';
import { activeDeck } from '../lib/audio';

const TABS = [
  { id: 'history', label: 'Recent', icon: 'history' },
  { id: 'favorites', label: 'Favourites', icon: 'heart' },
  { id: 'journal', label: 'Notes', icon: 'book' },
  { id: 'queue', label: 'Queue', icon: 'library' },
] as const;

export function Library() {
  const { history, favorites, journal, queue, setQueue, current, setView, toggleFavorite, features, playing, toggle } =
    usePlayer();

  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('history');
  const [filter, setFilter] = useState('');

  const exportData = () => {
    const raw = localStorage.getItem('ankitwave-09d');
    const blob = new Blob([raw ?? '{}'], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ankitwave-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importData = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      localStorage.setItem('ankitwave-09d', await file.text());
      location.reload();
    };
    input.click();
  };

  const match = (t: { title: string; artist: string }) =>
    !filter.trim() ||
    t.title.toLowerCase().includes(filter.toLowerCase()) ||
    t.artist.toLowerCase().includes(filter.toLowerCase());

  const favTracks = history.filter((t) => favorites.includes(t.id));
  const journalTracks = history.filter((t) => journal[t.id]);
  const list = (tab === 'history' ? history : tab === 'favorites' ? favTracks : queue).filter(match);

  const minutes = Math.round(history.reduce((a, t) => a + (t.duration || 0), 0) / 60);

  const stats = [
    { label: 'Tracks', value: history.length, icon: 'wave' },
    { label: 'Favourites', value: favorites.length, icon: 'heart' },
    { label: 'Notes', value: Object.keys(journal).length, icon: 'book' },
    { label: 'Minutes', value: minutes, icon: 'timer' },
  ];

  const playFrom = (tracks: typeof history, id: string) => {
    setQueue(tracks, Math.max(0, tracks.findIndex((x) => x.id === id)));
    setView('player');
  };

  return (
    <div className="space-y-5 pb-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="title-xl text-2xl">Library</h1>
          <p className="mt-0.5 text-[12px] text-muted">Sab kuch is phone pe — koi server nahi.</p>
        </div>
        <div className="flex gap-2">
          <button className="btn px-3 py-1.5 text-[12px]" onClick={exportData}>
            <Icon name="download" size={14} /> Backup
          </button>
          <button className="btn px-3 py-1.5 text-[12px]" onClick={importData}>
            <Icon name="upload" size={14} /> Restore
          </button>
        </div>
      </div>

      {/* stats */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="card flex items-center gap-2.5 p-3">
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-accent/10 text-accent">
              <Icon name={s.icon} size={15} />
            </div>
            <div>
              <div className="text-[15px] font-semibold leading-none">{s.value}</div>
              <div className="mt-0.5 text-[10.5px] uppercase tracking-wider text-muted">{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* tabs + filter */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="no-scrollbar flex flex-1 gap-1.5 overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-[12px] transition-colors ${
                tab === t.id
                  ? 'border-accent bg-accent/10 text-accent'
                  : 'border-line text-muted hover:text-ink'
              }`}
            >
              {t.label}
              {t.id === 'queue' && queue.length > 0 && <span className="ml-1 opacity-60">{queue.length}</span>}
            </button>
          ))}
        </div>
        <div className="relative sm:w-56">
          <Icon name="search" size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Library me dhoondo…"
            className="input !py-2 !pl-9 !text-[12.5px]"
          />
        </div>
      </div>

      {/* queue header */}
      {tab === 'queue' && queue.length > 0 && (
        <SectionTitle
          right={
            <button
              className="btn px-3 py-1.5 text-[12px]"
              onClick={() => {
                if (current) {
                  activeDeck().seek(0);
                  if (!playing) void toggle();
                }
              }}
            >
              <Icon name="play" size={13} /> Resume
            </button>
          }
        >
          Up next · {fmt(queue.reduce((a, t) => a + (t.duration || 0), 0))}
        </SectionTitle>
      )}

      {/* lists */}
      {tab !== 'journal' && (
        <div className="space-y-0.5">
          {list.length ? (
            list.map((t, i) => (
              <TrackRow
                key={`${t.id}-${i}`}
                track={t}
                active={current?.id === t.id}
                onClick={() =>
                  tab === 'queue' ? (void usePlayer.getState().playIndex(i), setView('player')) : playFrom(list, t.id)
                }
                right={
                  <button
                    className="btn-ghost"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavorite(t.id);
                    }}
                    aria-label="Favourite"
                  >
                    <Icon
                      name="heart"
                      size={15}
                      className={favorites.includes(t.id) ? 'text-accent' : ''}
                    />
                  </button>
                }
              />
            ))
          ) : (
            <EmptyState
              icon={tab === 'queue' ? 'library' : tab === 'favorites' ? 'heart' : 'history'}
              title={filter ? 'Kuch match nahi hua' : tab === 'queue' ? 'Queue khali hai' : tab === 'favorites' ? 'Koi favourite nahi' : 'History khali hai'}
              desc={
                filter
                  ? 'Dusra naam try karo.'
                  : tab === 'queue'
                    ? "Search se 'Play all' dabao — pura queue ban jayega."
                    : tab === 'favorites'
                      ? 'Player mein dil ka button dabao — yahan jama hote jayenge.'
                      : 'Jo bhi bajayenge, sab yahan save hoga.'
              }
            />
          )}
        </div>
      )}

      {tab === 'journal' && (
        <div className="space-y-2">
          {!features.journal && (
            <div className="rounded-xl border border-dashed border-line px-4 py-3 text-[12.5px] text-muted">
              Song Journal off hai — Settings → Feature Lab se on karo.
            </div>
          )}
          {journalTracks.length ? (
            journalTracks.map((t) => (
              <div key={t.id} className="card p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="truncate text-[13px] font-medium">{t.title}</div>
                  <span className="shrink-0 text-[10.5px] text-muted">
                    {new Date(journal[t.id].at).toLocaleDateString()}
                  </span>
                </div>
                <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{journal[t.id].text}</p>
              </div>
            ))
          ) : (
            <EmptyState icon="book" title="Koi note nahi" desc="Player ke 'Note' tab se kisi bhi gaane se yaad jodo." />
          )}
        </div>
      )}
    </div>
  );
}
