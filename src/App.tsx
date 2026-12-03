import { useEffect, useState } from 'react';
import { usePlayer, startTicker, type View } from './store';
import { activeDeck, setAllVolumes } from './lib/audio';
import { Icon } from './components/Icon';
import { initBackButton, initStatusBar, shareApp } from './lib/native';
import { applyTypography } from './lib/type';
import { initMediaSession, syncMediaSession } from './lib/mediaSession';
import { youtube } from './lib/youtube';
import { checkPerms, initPermWatch, isNativeShell } from './lib/perms';
import { PermissionSheet } from './components/PermissionGate';
import { SelfTest } from './components/SelfTest';
import { PlayerBar } from './components/PlayerBar';
import { TrackArt } from './components/Bits';
import { Splash } from './components/Splash';
import { Home } from './views/Home';
import { NowPlaying } from './views/NowPlaying';
import { Library } from './views/Library';
import { Tools } from './views/Tools';
import { Settings } from './views/Settings';
import { Themes } from './views/Themes';
import { Presets } from './views/Presets';

const NAV: Array<{ id: View; label: string; icon: string; hint: string }> = [
  { id: 'home', label: 'Discover', icon: 'home', hint: 'Search & explore' },
  { id: 'library', label: 'Library', icon: 'library', hint: 'History, favourites, notes' },
  { id: 'tools', label: 'Toolbox', icon: 'tools', hint: 'Sleep, focus, ambience…' },
  { id: 'settings', label: 'Settings', icon: 'settings', hint: 'Feature Lab & sound' },
];

export default function App() {
  const {
    view,
    setView,
    features,
    current,
    playing,
    next,
    prev,
    toggle,
    sleepEndsAt,
    setSleep,
    backend,
    volume,
    lastSaved,
    setQueue,
    error,
    selfTest,
    setSelfTest,
    retry,
  } = usePlayer();
  const [splash, setSplash] = useState(true);
  const [permSheet, setPermSheet] = useState(false);

  // Watch permission state (it changes while we are in the Android settings).
  useEffect(() => {
    initPermWatch();
  }, []);

  // First launch: explain before asking. Re-ask at most every two days, and
  // never nag while everything is already granted.
  useEffect(() => {
    if (splash || !isNativeShell()) return;
    let alive = true;
    void checkPerms(true).then((s) => {
      if (!alive) return;
      const missing = s.notifications !== 'granted' || s.battery !== 'granted';
      if (!missing) return;
      let last = 0;
      try {
        last = Number(localStorage.getItem('aw-perms-asked') ?? 0);
      } catch {
        last = 0;
      }
      if (Date.now() - last > 2 * 864e5) setPermSheet(true);
    });
    return () => {
      alive = false;
    };
  }, [splash]);

  const closePermSheet = () => {
    try {
      localStorage.setItem('aw-perms-asked', String(Date.now()));
    } catch {
      /* ignore */
    }
    setPermSheet(false);
  };

  // Lock-screen / notification / headset buttons → the same store actions.
  useEffect(() => {
    initMediaSession({
      onPlay: () => {
        const s = usePlayer.getState();
        if (!s.playing) void s.toggle();
      },
      onPause: () => {
        const s = usePlayer.getState();
        if (s.playing) void s.toggle();
      },
      onNext: () => void usePlayer.getState().next(),
      onPrev: () => void usePlayer.getState().prev(),
      onStop: () => {
        const s = usePlayer.getState();
        if (s.playing) void s.toggle();
      },
    });
  }, []);

  // Keep the media notification in step with playback (and keep the
  // foreground service alive while a track is loaded).
  useEffect(() => {
    void syncMediaSession(current ? { title: current.title, artist: current.artist } : null, playing);
  }, [current?.id, playing]);

  // Keep the YouTube player on screen in the right shape: full card on the
  // player tab, small corner window everywhere else (off-screen iframes get
  // throttled and the audio stalls), completely gone for direct streams.
  useEffect(() => {
    if (backend !== 'yt') {
      youtube.hide();
      return;
    }
    if (view !== 'player') youtube.dockMini();
  }, [backend, view]);

  // Coming back to the app: make sure the audio clock is running again.
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState !== 'visible') return;
      const d = activeDeck();
      if (d.ctx?.state === 'suspended' && usePlayer.getState().playing) void d.ctx.resume();
      setAllVolumes(usePlayer.getState().volume);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  const [recovery, setRecovery] = useState(false);

  // Re-sync persisted theme + preset after zustand rehydrates.
  useEffect(() => {
    const s = usePlayer.getState();
    s.setTheme(s.themeId);
    s.setPreset(s.presetId);
    applyTypography(s.fontId);
    setAllVolumes(s.volume);
  }, []);

  // Native shell: dark status bar + sane hardware-back behaviour.
  useEffect(() => {
    void initStatusBar();
    void initBackButton(() => {
      const st = usePlayer.getState();
      if (st.view !== 'home') {
        st.setView('home');
        return true;
      }
      return false;
    });
  }, []);

  useEffect(() => {
    startTicker();
    const onFirst = () => {
      void usePlayer.getState().unlock();
      // create the YouTube player while we still have a gesture, so a later tap
      // can start playback synchronously (that is what keeps sound working)
      void youtube.preload();
      window.removeEventListener('pointerdown', onFirst);
    };
    window.addEventListener('pointerdown', onFirst, { once: true });
  }, []);

  // Sleep mode: fade the last 90 seconds, then stop.
  useEffect(() => {
    if (!sleepEndsAt) return;
    const base = volume || 0.8;
    const id = setInterval(() => {
      const left = (sleepEndsAt - Date.now()) / 1000;
      if (left <= 0) {
        activeDeck().pause();
        usePlayer.setState({ playing: false });
        setSleep(null);
        setAllVolumes(base);
        document.body.classList.remove('sleep-mode');
      } else if (left < 90) {
        setAllVolumes(base * (left / 90));
        document.body.classList.add('sleep-mode');
      }
    }, 900);
    return () => clearInterval(id);
  }, [sleepEndsAt]);

  // Lock-screen controls
  useEffect(() => {
    if (!('mediaSession' in navigator) || !current) return;
    try {
      if (typeof MediaMetadata !== 'undefined') {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: current.title,
          artist: current.artist,
          album: 'AnkitWave 09D',
          artwork: [{ src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }],
        });
      }
      const safe = (action: MediaSessionAction, fn: () => void) => {
        try {
          navigator.mediaSession.setActionHandler(action, fn);
        } catch {
          /* unsupported action on this browser */
        }
      };
      safe('play', () => void toggle());
      safe('pause', () => void toggle());
      safe('nexttrack', () => void next());
      safe('previoustrack', () => void prev());
      navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
    } catch {
      /* media session unavailable */
    }
  }, [current?.id, playing]);

  // Recovery chip
  useEffect(() => {
    if (features.recovery && lastSaved && !current) setRecovery(true);
  }, [features.recovery]);

  if (splash) return <Splash onDone={() => setSplash(false)} />;

  const render = () => {
    switch (view) {
      case 'player':
        return <NowPlaying />;
      case 'library':
        return <Library />;
      case 'tools':
        return <Tools />;
      case 'settings':
        return <Settings />;
      case 'themes':
        return <Themes />;
      case 'presets':
        return <Presets />;
      default:
        return <Home />;
    }
  };

  return (
    <div className="relative z-10 flex h-full overflow-hidden">
      {/* desktop sidebar */}
      <aside className="hidden w-[212px] shrink-0 flex-col border-r border-line/70 bg-panel/40 px-3 py-5 backdrop-blur-xl lg:flex">
        <button className="mb-7 flex items-center gap-2.5 px-1" onClick={() => setView('home')}>
          <img src="/icons/icon-64.png" alt="" className="h-9 w-9 rounded-lg" />
          <div>
            <div className="font-display text-[13px] font-extrabold tracking-[0.14em]">ANKITWAVE</div>
            <div className="font-mono text-[8.5px] tracking-[0.28em] text-accent">09D SPATIAL</div>
          </div>
        </button>

        <nav className="space-y-1">
          <button
            onClick={() => setView('player')}
            className={`mb-2 flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] transition-colors ${
              view === 'player'
                ? 'bg-accent/15 font-semibold text-accent'
                : 'text-ink hover:bg-white/5'
            }`}
            style={view === 'player' ? undefined : { background: 'var(--accent-weak)', border: '1px solid var(--accent-soft)' }}
          >
            <Icon name="disc" size={17} />
            Player
            {current && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-accent" />}
          </button>

          {NAV.map((n) => (
            <button
              key={n.id}
              onClick={() => setView(n.id)}
              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] transition-colors ${
                view === n.id ? 'bg-accent/12 font-medium text-accent' : 'text-muted hover:bg-white/5 hover:text-ink'
              }`}
            >
              <Icon name={n.icon} size={17} />
              {n.label}
            </button>
          ))}
        </nav>

        <div className="mt-auto space-y-2">
          {features.themes && (
            <button className="btn w-full justify-start text-[12px]" onClick={() => setView('themes')}>
              <Icon name="palette" size={15} /> Themes
            </button>
          )}
          {features.presets && (
            <button className="btn w-full justify-start text-[12px]" onClick={() => setView('presets')}>
              <Icon name="wave" size={15} /> Presets
            </button>
          )}
          <div className="px-1 pt-2 text-[10px] leading-relaxed text-muted/70">
            YouTube only · no DB
            <br />
            ₹0 · v0.7.3
          </div>
        </div>
      </aside>

      {/* main */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* mobile header */}
        <header className="flex items-center justify-between border-b border-line/60 px-4 py-3 lg:hidden">
          <div className="flex items-center gap-2">
            <img src="/icons/icon-64.png" alt="" className="h-8 w-8 rounded-lg" />
            <span className="font-display text-[12px] font-extrabold tracking-[0.16em]">ANKITWAVE</span>
          </div>
          <div className="flex items-center gap-1">
            <button className="btn-ghost" onClick={() => void shareApp()} aria-label="Share">
              <Icon name="upload" size={18} />
            </button>
            <button className="btn-ghost" onClick={() => setView('settings')} aria-label="Settings">
              <Icon name="settings" size={19} />
            </button>
          </div>
        </header>

        {recovery && (
          <div className="flex items-center gap-3 border-b border-line/60 bg-accent/8 px-4 py-2 text-[12px]">
            <Icon name="history" size={15} className="text-accent" />
            <span className="flex-1 truncate text-muted">
              Pichhli baar yahan chhoda tha — “{lastSaved?.trackId.slice(0, 12)}…” resume karein?
            </span>
            <button
              className="btn px-2.5 py-1 text-[11px]"
              onClick={async () => {
                if (lastSaved) {
                  const t = await import('./lib/api').then((m) => m.resolveMeta(lastSaved.trackId));
                  setQueue([t], 0);
                  setTimeout(() => {
                    activeDeck().seek(lastSaved.pos);
                    setView('player');
                  }, 1200);
                }
                setRecovery(false);
              }}
            >
              Resume
            </button>
            <button className="btn-ghost" onClick={() => setRecovery(false)}>
              <Icon name="close" size={14} />
            </button>
          </div>
        )}

        <main className="no-scrollbar flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-6">
          <div className="mx-auto w-full max-w-[1180px]">{render()}</div>
        </main>

        <PlayerBar />

        {/* mobile nav: 2 tabs · player · 2 tabs */}
        <nav className="relative flex items-end justify-around border-t border-line/60 bg-panel/90 px-1 pb-[max(6px,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur-xl lg:hidden">
          {NAV.slice(0, 2).map((n) => (
            <NavTab key={n.id} active={view === n.id} onClick={() => setView(n.id)} icon={n.icon} label={n.label} />
          ))}

          <button
            onClick={() => setView('player')}
            aria-label="Open player"
            className="relative -mt-2 flex shrink-0 flex-col items-center gap-0.5 pb-0.5 transition-transform active:scale-95"
          >
            <span
              className="grid h-12 w-12 place-items-center rounded-full text-black"
              style={{
                background: 'linear-gradient(140deg, var(--accent), var(--accent-2))',
                boxShadow: '0 8px 24px -8px var(--accent)',
                outline: view === 'player' ? '2px solid var(--accent)' : 'none',
                outlineOffset: 2,
              }}
            >
              {current ? (
                <span className="grid h-10 w-10 place-items-center overflow-hidden rounded-full">
                  <TrackArt track={current} size={40} live={playing} />
                </span>
              ) : (
                <Icon name="play" size={20} />
              )}
            </span>
            <span
              className="text-[9.5px] font-medium"
              style={{ color: view === 'player' ? 'var(--accent)' : 'var(--muted)' }}
            >
              Player
            </span>
          </button>

          {NAV.slice(2).map((n) => (
            <NavTab key={n.id} active={view === n.id} onClick={() => setView(n.id)} icon={n.icon} label={n.label} />
          ))}
        </nav>
      </div>

      <PermissionSheet open={permSheet && !splash} onClose={closePermSheet} />
      <SelfTest />

      {error && (
        <div className="fixed bottom-[150px] left-1/2 z-50 flex w-[calc(100%-32px)] max-w-md -translate-x-1/2 items-start gap-2 rounded-xl border border-red-400/40 bg-[#2a1215]/95 px-3.5 py-2.5 text-[12px] leading-relaxed text-red-200 shadow-soft backdrop-blur">
          <Icon name="close" size={14} className="mt-0.5 shrink-0" />
          <div className="flex-1">
            <div>{error}</div>
            <div className="mt-1.5 flex gap-1.5">
              <button
                className="rounded border border-red-300/40 px-2 py-0.5 text-[10.5px] text-red-100 hover:bg-red-300/10"
                onClick={() => {
                  usePlayer.setState({ error: null });
                  void retry();
                }}
              >
                Dobara try
              </button>
              <button
                className="rounded border border-red-300/40 px-2 py-0.5 text-[10.5px] text-red-100 hover:bg-red-300/10"
                onClick={() => {
                  usePlayer.setState({ error: null });
                  setSelfTest(true);
                }}
              >
                Self-test
              </button>
            </div>
          </div>
          <button
            className="shrink-0 rounded px-1 text-red-300 hover:text-white"
            onClick={() => usePlayer.setState({ error: null })}
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}

function NavTab({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: string;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className="flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1 text-[9.5px] transition-colors"
      style={{ color: active ? 'var(--accent)' : 'var(--muted)' }}
    >
      <span
        className="grid h-7 w-9 place-items-center rounded-lg transition-colors"
        style={{ background: active ? 'var(--accent-soft)' : 'transparent' }}
      >
        <Icon name={icon} size={17} />
      </span>
      {label}
    </button>
  );
}
