import { usePlayer } from '../store';
import { Icon } from './Icon';
import { TrackArt, fmt } from './Bits';
import { tap } from '../lib/native';
import { needsAttention, usePerms } from '../lib/perms';
import { usePrep } from '../lib/stream';

export function PlayerBar() {
  const {
    current,
    playing,
    toggle,
    next,
    prev,
    position,
    duration,
    seekTo,
    volume,
    setVolume,
    muted,
    setMuted,
    shuffle,
    setShuffle,
    repeat,
    cycleRepeat,
    setView,
    view,
    loading,
    history,
    setQueue,
  } = usePlayer();

  // Screen-off playback silently dies without notifications + battery freedom.
  const perms = usePerms();
  const permWarn = playing && needsAttention(perms);
  const prep = usePrep();

  // Always render: an invisible player is how apps end up with "no play button".
  if (!current) {
    return (
      <div className="pointer-events-auto relative z-30 border-t border-line/80 bg-panel/80 backdrop-blur-2xl">
        <div className="flex items-center gap-3 px-3 py-2.5 sm:px-5">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-line text-muted">
            <Icon name="disc" size={18} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[12.5px] font-medium">Kuch nahi chal raha</div>
            <div className="truncate text-[11px] text-muted">
              {history.length ? 'Last gaana resume karo' : 'Search se gaana chuno'}
            </div>
          </div>
          <button
            className="btn-accent px-3.5 py-2 text-[12px]"
            onClick={() => {
              if (history.length) {
                setQueue(history, 0);
              } else {
                setView('home');
              }
            }}
          >
            <Icon name="play" size={14} /> Play
          </button>
        </div>
      </div>
    );
  }

  const pct = duration ? Math.min(100, (position / duration) * 100) : 0;

  return (
    <div className="pointer-events-auto relative z-30 border-t border-line/80 bg-panel/80 backdrop-blur-2xl">
      {permWarn && (
        <button
          onClick={() => setView('settings')}
          className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[10.5px] leading-tight"
          style={{ background: 'rgba(251,191,36,.10)', borderBottom: '1px solid rgba(251,191,36,.22)', color: '#fcd34d' }}
        >
          <Icon name="bell" size={12} className="shrink-0" />
          <span className="flex-1">
            Permission allow karo — warna screen band hone par gaana ruk jayega
          </span>
          <Icon name="chevronRight" size={12} className="shrink-0" />
        </button>
      )}

      {/* progress */}
      <div className="group relative h-[3px] w-full bg-white/10">
        <div
          className="absolute inset-y-0 left-0 bg-accent transition-[width] duration-200"
          style={{ width: `${pct}%`, boxShadow: '0 0 12px var(--accent)' }}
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

      <div className="flex items-center gap-3 px-3 py-2.5 sm:px-5">
        <button
          onClick={() => setView(view === 'player' ? 'home' : 'player')}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <TrackArt track={current} size={44} live={playing} />
          <div className="min-w-0">
            <div className="truncate text-[13px] font-semibold">{current.title}</div>
            <div className="truncate text-[11px] text-muted">
              {loading && prep !== null
                ? `Stream cache ho raha hai… ${prep}%`
                : loading
                  ? 'Loading stream…'
                  : current.artist}
            </div>
          </div>
        </button>

        <div className="hidden items-center gap-1 sm:flex">
          <button className={`btn-ghost ${shuffle ? 'text-accent' : ''}`} onClick={() => setShuffle(!shuffle)} title="Shuffle">
            <Icon name="shuffle" size={17} />
          </button>
          <button className="btn-ghost" onClick={() => { tap(); void prev(); }} title="Previous">
            <Icon name="prev" size={18} />
          </button>
          <button
            onClick={() => {
              tap('medium');
              void toggle();
            }}
            className="grid h-10 w-10 place-items-center rounded-full bg-accent text-black transition-transform active:scale-95"
            style={{ boxShadow: '0 8px 30px -10px var(--accent)' }}
            title="Play / Pause"
          >
            <Icon name={loading ? 'spinner' : playing ? 'pause' : 'play'} size={18} className={loading ? 'animate-spin' : ''} />
          </button>
          <button className="btn-ghost" onClick={() => { tap(); void next(); }} title="Next">
            <Icon name="next" size={18} />
          </button>
          <button
            className={`btn-ghost ${repeat !== 'off' ? 'text-accent' : ''}`}
            onClick={cycleRepeat}
            title={`Repeat: ${repeat}`}
          >
            <Icon name={repeat === 'one' ? 'repeat1' : 'repeat'} size={17} />
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button className="btn-ghost sm:hidden" onClick={() => void prev()}>
            <Icon name="prev" size={18} />
          </button>
          <button
            className="grid h-9 w-9 place-items-center rounded-full bg-accent text-black sm:hidden"
            onClick={() => {
              tap('medium');
              void toggle();
            }}
          >
            <Icon name={loading ? 'spinner' : playing ? 'pause' : 'play'} size={16} />
          </button>
          <button className="btn-ghost sm:hidden" onClick={() => void next()}>
            <Icon name="next" size={18} />
          </button>
        </div>

        <div className="hidden items-center gap-2 md:flex">
          <span className="w-10 text-right text-[11px] tabular-nums text-muted">{fmt(position)}</span>
          <span className="text-[11px] text-muted">/</span>
          <span className="w-10 text-[11px] tabular-nums text-muted">{fmt(duration)}</span>
        </div>

        <div className="hidden items-center gap-2 lg:flex">
          <button className="btn-ghost" onClick={() => setMuted(!muted)}>
            <Icon name={muted || volume === 0 ? 'mute' : 'volume'} size={17} />
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={muted ? 0 : volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            className="w-24"
            aria-label="Volume"
          />
        </div>
      </div>
    </div>
  );
}
