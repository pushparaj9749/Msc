import { usePlayer } from '../store';
import { engine } from '../lib/audio';
import { Icon } from './Icon';
import { TrackArt, fmt } from './Bits';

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
  } = usePlayer();

  if (!current) return null;

  const pct = duration ? Math.min(100, (position / duration) * 100) : 0;

  return (
    <div className="pointer-events-auto relative z-30 border-t border-line/80 bg-panel/80 backdrop-blur-2xl">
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
              {loading ? 'Loading stream…' : current.artist}
            </div>
          </div>
        </button>

        <div className="hidden items-center gap-1 sm:flex">
          <button className={`btn-ghost ${shuffle ? 'text-accent' : ''}`} onClick={() => setShuffle(!shuffle)} title="Shuffle">
            <Icon name="shuffle" size={17} />
          </button>
          <button className="btn-ghost" onClick={() => void prev()} title="Previous">
            <Icon name="prev" size={18} />
          </button>
          <button
            onClick={() => void toggle()}
            className="grid h-10 w-10 place-items-center rounded-full bg-accent text-black transition-transform active:scale-95"
            style={{ boxShadow: '0 8px 30px -10px var(--accent)' }}
            title="Play / Pause"
          >
            <Icon name={loading ? 'spinner' : playing ? 'pause' : 'play'} size={18} className={loading ? 'animate-spin' : ''} />
          </button>
          <button className="btn-ghost" onClick={() => void next()} title="Next">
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
            onClick={() => void toggle()}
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
            onChange={(e) => {
              setVolume(Number(e.target.value));
              engine.setVolume(Number(e.target.value));
            }}
            className="w-24"
            aria-label="Volume"
          />
        </div>
      </div>
    </div>
  );
}
