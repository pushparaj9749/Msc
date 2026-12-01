import { useState } from 'react';
import { usePlayer } from '../store';
import { Icon } from '../components/Icon';
import { EmptyState, SectionTitle, TrackRow } from '../components/Bits';
import { activeDeck } from '../lib/audio';

export function Library() {
  const {
    history,
    favorites,
    journal,
    queue,
    setQueue,
    current,
    setView,
    toggleFavorite,
    features,
  } = usePlayer();

  const [tab, setTab] = useState<'history' | 'favorites' | 'journal' | 'queue'>('history');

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
      const text = await file.text();
      localStorage.setItem('ankitwave-09d', text);
      location.reload();
    };
    input.click();
  };

  const favTracks = history.filter((t) => favorites.includes(t.id));
  const journalTracks = history.filter((t) => journal[t.id]);

  return (
    <div className="space-y-5 pb-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="title-xl text-2xl">Library</h1>
        <div className="flex gap-2">
          <button className="btn" onClick={exportData}>
            <Icon name="download" size={15} /> Backup
          </button>
          <button className="btn" onClick={importData}>
            <Icon name="upload" size={15} /> Restore
          </button>
        </div>
      </div>

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
        {([
          ['history', `Recent (${history.length})`],
          ['favorites', `Favourites (${favorites.length})`],
          ['journal', `Notes (${Object.keys(journal).length})`],
          ['queue', `Queue (${queue.length})`],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-[12px] transition-colors ${
              tab === id ? 'border-accent bg-accent/10 text-accent' : 'border-line text-muted hover:text-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'history' && (
        <div className="space-y-0.5">
          {history.length ? (
            history.map((t) => (
              <TrackRow
                key={t.id}
                track={t}
                active={current?.id === t.id}
                onClick={() => {
                  setQueue(history, history.findIndex((x) => x.id === t.id));
                  setView('player');
                }}
                right={
                  <button
                    className="btn-ghost"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavorite(t.id);
                    }}
                  >
                    <Icon name="heart" size={15} className={favorites.includes(t.id) ? 'text-accent' : ''} />
                  </button>
                }
              />
            ))
          ) : (
            <EmptyState icon="history" title="History khali hai" desc="Jo bhi bajayenge, sab yahan save hoga — bina kisi server ke." />
          )}
        </div>
      )}

      {tab === 'favorites' && (
        <div className="space-y-0.5">
          {favTracks.length ? (
            favTracks.map((t) => (
              <TrackRow
                key={t.id}
                track={t}
                active={current?.id === t.id}
                onClick={() => {
                  setQueue(favTracks, favTracks.findIndex((x) => x.id === t.id));
                  setView('player');
                }}
              />
            ))
          ) : (
            <EmptyState icon="heart" title="Koi favourite nahi" desc="Player mein dil ka button dabao — yahan jama hote jayenge." />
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
                <div className="flex items-center gap-2">
                  <div className="text-[13px] font-medium">{t.title}</div>
                  <span className="text-[10.5px] text-muted">{new Date(journal[t.id].at).toLocaleDateString()}</span>
                </div>
                <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{journal[t.id].text}</p>
              </div>
            ))
          ) : (
            <EmptyState icon="book" title="Koi note nahi" desc="Player ke 'Note' tab se kisi bhi gaane se yaad jodo." />
          )}
        </div>
      )}

      {tab === 'queue' && (
        <div className="space-y-0.5">
          {queue.length ? (
            <>
              <SectionTitle
                right={
                  <button
                    className="btn"
                    onClick={() => {
                      activeDeck().seek(0);
                      void usePlayer.getState().toggle();
                    }}
                  >
                    <Icon name="play" size={14} /> Resume
                  </button>
                }
              >
                Up next
              </SectionTitle>
              {queue.map((t, i) => (
                <TrackRow
                  key={`${t.id}-${i}`}
                  track={t}
                  active={current?.id === t.id}
                  onClick={() => {
                    void usePlayer.getState().playIndex(i);
                    setView('player');
                  }}
                />
              ))}
            </>
          ) : (
            <EmptyState icon="library" title="Queue khali" desc="Search se 'Play all' dabao — pura queue ban jayega." />
          )}
        </div>
      )}
    </div>
  );
}
