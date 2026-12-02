import { useEffect, useState } from 'react';
import { Icon } from './Icon';
import { TrackArt } from './Bits';
import { buildRecos, cachedRows, type RecoRow } from '../lib/reco';
import { isColdStart, tasteSummary } from '../lib/taste';
import type { Track } from '../lib/api';

/**
 * "Aapke liye" — the recommendation surface on Home.
 *
 * Cold start (no plays yet) → curated, time-of-day seeds so the first launch
 * already has something to tap. After a few plays → rows built from the
 * artists the taste model actually favours.
 */
export function SmartRows({
  onPlay,
  onOpenSettings,
}: {
  onPlay: (tracks: Track[], index: number) => void;
  onOpenSettings: () => void;
}) {
  const [rows, setRows] = useState<RecoRow[]>(() => cachedRows());
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [cold] = useState(() => isColdStart());
  const summary = tasteSummary();

  const load = async (force: boolean) => {
    setBusy(true);
    setFailed(false);
    try {
      const next = await buildRecos(force);
      setRows(next);
      if (!next.length) setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!rows.length) void load(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const header = (
    <div className="flex items-center gap-2">
      <Icon name="sparkles" size={16} className="text-accent" />
      <div className="text-[13px] font-semibold">{cold ? 'Shuru karo yahan se' : 'Aapke liye'}</div>
      <span className="rounded-full border border-line px-2 py-[1px] text-[9.5px] text-muted">
        {cold ? 'naye user ke liye' : `taste: ${summary.top}`}
      </span>
      <button
        className="btn-ghost ml-auto"
        onClick={() => void load(true)}
        disabled={busy}
        aria-label="Refresh suggestions"
      >
        <Icon name={busy ? 'spinner' : 'shuffle'} size={15} className={busy ? 'animate-spin' : ''} />
      </button>
      <button className="btn-ghost" onClick={onOpenSettings} aria-label="Recommendation settings">
        <Icon name="sliders" size={15} />
      </button>
    </div>
  );

  if (failed && !rows.length) {
    return (
      <div className="space-y-2">
        {header}
        <div className="rounded-xl border border-line/70 p-3 text-[11.5px] leading-snug text-muted">
          Suggestions abhi nahi ban paaye — stream mirrors jawab nahi de rahe.{' '}
          <button className="text-accent underline" onClick={() => void load(true)}>
            Dobara try
          </button>{' '}
          ya Settings → Self-test chalao.
        </div>
      </div>
    );
  }

  if (!rows.length) {
    return (
      <div className="space-y-3">
        {header}
        {[0, 1].map((r) => (
          <div key={r} className="space-y-2">
            <div className="h-2.5 w-28 animate-pulse rounded bg-white/5" />
            <div className="flex gap-3 overflow-hidden">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="w-[104px] shrink-0 animate-pulse">
                  <div className="h-[104px] w-[104px] rounded-2xl bg-white/5" />
                  <div className="mt-2 h-2 w-full rounded bg-white/5" />
                  <div className="mt-1 h-2 w-2/3 rounded bg-white/5" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {header}
      {rows.map((row) => (
        <div key={row.id}>
          <div className="mb-2 flex items-end justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate text-[12.5px] font-semibold">{row.label}</div>
              <div className="truncate text-[10.5px] text-muted">{row.tracks.length} tracks · {row.sub}</div>
            </div>
            <button
              className="btn shrink-0 px-2.5 py-1 text-[11px]"
              onClick={() => onPlay(row.tracks, 0)}
            >
              <Icon name="play" size={12} /> Play
            </button>
          </div>
          <div className="no-scrollbar -mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
            {row.tracks.map((t, i) => (
              <button
                key={t.id}
                onClick={() => onPlay(row.tracks, i)}
                className="group w-[104px] shrink-0 text-left transition-transform active:scale-[0.97]"
              >
                <TrackArt track={t} size={104} className="shadow-soft" />
                <div className="mt-2 line-clamp-2 text-[11px] font-medium leading-tight">{t.title}</div>
                <div className="mt-0.5 truncate text-[10px] text-muted">{t.artist}</div>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
