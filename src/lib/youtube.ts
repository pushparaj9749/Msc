/**
 * YouTube IFrame fallback backend.
 *
 * The direct-stream path (Piped/Invidious → <audio> → Web Audio) gives us DSP but
 * depends on community proxies that keep dying. When that fails we still have to
 * play the song, so we fall back to YouTube's own embedded player — no API key,
 * no proxy, always available. DSP features simply switch off in this mode.
 */
declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<void> | null = null;

export function loadYouTubeAPI(): Promise<void> {
  if (apiPromise) return apiPromise;
  apiPromise = new Promise<void>((resolve, reject) => {
    if (window.YT && window.YT.Player) return resolve();
    const existing = document.getElementById('yt-iframe-api');
    if (!existing) {
      const s = document.createElement('script');
      s.id = 'yt-iframe-api';
      s.src = 'https://www.youtube.com/iframe_api';
      s.async = true;
      document.head.appendChild(s);
    }
    const started = Date.now();
    window.onYouTubeIframeAPIReady = () => resolve();
    const poll = window.setInterval(() => {
      if (window.YT && window.YT.Player) {
        window.clearInterval(poll);
        resolve();
      } else if (Date.now() - started > 12000) {
        window.clearInterval(poll);
        reject(new Error('YouTube player load nahi hua (internet check karo).'));
      }
    }, 250);
  });
  return apiPromise;
}

export class YouTubeBackend {
  private player: any = null;
  private wrapper: HTMLDivElement | null = null;
  ready = false;
  active = false;
  onEnded: (() => void) | null = null;
  onError: ((code: number) => void) | null = null;

  async ensureHost(): Promise<void> {
    await loadYouTubeAPI();
    if (this.player) return;

    // Parked off-screen but *rendered*: a 1×1 / display:none / z-index:-1 iframe
    // is treated as invisible by Chromium and its autoplay gets throttled, which
    // is exactly the "embed loaded but silent" trap.
    const host = document.createElement('div');
    host.id = 'yt-host';
    host.style.cssText =
      'position:fixed;left:-10000px;top:0;width:240px;height:135px;opacity:0.02;pointer-events:none;';
    const inner = document.createElement('div');
    host.appendChild(inner);
    document.body.appendChild(host);
    this.wrapper = host;

    await new Promise<void>((resolve) => {
      // if the API never fires onReady we still want to continue
      const bail = window.setTimeout(resolve, 8000);
      this.player = new window.YT.Player(inner, {
        height: '180',
        width: '320',
        playerVars: {
          autoplay: 1,
          controls: 0,
          disablekb: 1,
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: () => {
            this.ready = true;
            window.clearTimeout(bail);
            resolve();
          },
          onStateChange: (e: any) => {
            if (e.data === 0) this.onEnded?.();
          },
          onError: (e: any) => this.onError?.(Number(e.data ?? -1)),
        },
      });
    });
  }

  /** Poll `check` until it returns true (or the budget runs out). */
  private async waitFor(check: () => boolean, ms: number): Promise<boolean> {
    const started = Date.now();
    while (Date.now() - started < ms) {
      if (check()) return true;
      await new Promise((r) => window.setTimeout(r, 180));
    }
    return check();
  }

  /**
   * Report whether the iframe is *really* playing (1 = playing, 3 = buffering).
   * Without this the embed path used to say "playing" while a player that never
   * became ready sat there doing nothing — the classic "gaana hi play nahi ho
   * raha" symptom with no error at all.
   */
  private isRolling(): boolean {
    const st = this.state;
    return st === 1 || st === 3;
  }

  /** Create the player early so a tap never has to wait for onReady. */
  async preload(): Promise<boolean> {
    try {
      await this.ensureHost();
      return this.ready;
    } catch {
      return false;
    }
  }

  /**
   * Start playback *inside* the current user gesture — no awaits, no promise
   * chain. Returns false when the player is not created yet.
   */
  playSync(videoId: string): boolean {
    if (!this.player || !this.ready) return false;
    try {
      this.active = true;
      this.player.unMute?.();
      if (this.lastVolume != null) this.player.setVolume(this.lastVolume);
      const current = this.player.getVideoData?.()?.video_id;
      if (current === videoId) this.player.playVideo();
      else this.player.loadVideoById(videoId);
      this.player.playVideo();
      return true;
    } catch {
      return false;
    }
  }

  /** Put the real player on screen (visible iframes are never throttled). */
  showIn(
    rect: { left: number; top: number; width: number; height: number },
    opts: { invisible?: boolean } = {},
  ) {
    if (!this.wrapper) return;
    const st = this.wrapper.style;
    st.right = 'auto';
    st.bottom = 'auto';
    st.left = `${Math.round(rect.left)}px`;
    st.top = `${Math.round(rect.top)}px`;
    st.width = `${Math.round(rect.width)}px`;
    st.height = `${Math.round(rect.height)}px`;
    // `opacity: 0` (unlike zero size / display:none / off-screen) keeps the
    // iframe composited and playing, so we get audio without any video.
    st.opacity = opts.invisible ? '0' : '1';
    st.zIndex = '40';
    st.pointerEvents = opts.invisible ? 'none' : 'auto';
    st.borderRadius = '24px';
    st.overflow = 'hidden';
    this.onScreen = true;
  }

  hide() {
    if (!this.wrapper) return;
    const st = this.wrapper.style;
    st.right = 'auto';
    st.bottom = 'auto';
    st.left = '-10000px';
    st.top = '0px';
    st.width = '240px';
    st.height = '135px';
    st.opacity = '0.02';
    st.zIndex = '0';
    st.pointerEvents = 'none';
    this.onScreen = false;
  }

  onScreen = false;

  /**
   * Small corner window (PiP style). The player must stay on screen: a fully
   * off-screen iframe gets throttled and the audio stalls.
   */
  dockMini() {
    if (!this.wrapper) return;
    const st = this.wrapper.style;
    st.left = 'auto';
    st.right = '10px';
    st.top = 'auto';
    st.bottom = '132px';
    st.width = '104px';
    st.height = '59px';
    st.opacity = '0.92';
    st.zIndex = '35';
    st.pointerEvents = 'none';
    st.borderRadius = '10px';
    st.overflow = 'hidden';
    this.onScreen = true;
  }

  /** Real playback probe for the self-test: does the embed actually roll? */
  async trial(videoId: string): Promise<{ rolling: boolean; state: number; ready: boolean }> {
    try {
      await this.ensureHost();
      if (!this.player) return { rolling: false, state: -1, ready: false };
      const wasMuted = false;
      try {
        this.player.mute?.();
      } catch {
        /* ignore */
      }
      this.player.loadVideoById(videoId);
      this.player.playVideo();
      const rolling = await this.waitFor(() => this.isRolling(), 6000);
      const state = this.state;
      try {
        if (!wasMuted) this.player.unMute?.();
        this.player.stopVideo?.();
      } catch {
        /* ignore */
      }
      return { rolling, state, ready: this.ready };
    } catch {
      return { rolling: false, state: -1, ready: false };
    }
  }

  async play(videoId: string): Promise<void> {
    await this.ensureHost();
    this.active = true;
    if (!this.player) throw new Error('YouTube player unavailable');

    const ready = await this.waitFor(() => this.ready, 7000);
    if (!ready) throw new Error('YouTube player ready nahi hua — internet slow hai ya embed block hai.');

    const current = this.player.getVideoData?.()?.video_id;
    if (current !== videoId) this.player.loadVideoById(videoId);
    this.player.playVideo();

    // Android WebViews often refuse *audible* autoplay but allow muted
    // playback. If the first nudge fails, start muted, then unmute once the
    // player is actually rolling — that is the only way to keep sound here.
    let rolling = await this.waitFor(() => this.isRolling(), 3000);
    if (!rolling) {
      this.player.unMute?.();
      this.player.setVolume?.(this.lastVolume ?? 100);
      this.player.playVideo();
      rolling = await this.waitFor(() => this.isRolling(), 2500);
    }
    if (!rolling) {
      try {
        this.player.mute?.();
        this.player.playVideo();
      } catch {
        /* ignore */
      }
      const mutedRolling = await this.waitFor(() => this.isRolling(), 3500);
      if (mutedRolling) {
        this.player.unMute?.();
        this.player.setVolume?.(this.lastVolume ?? 100);
        rolling = await this.waitFor(() => this.isRolling(), 1500);
        if (!rolling) rolling = true; // muted-but-playing is still better than silence
      }
    }
    if (!rolling) {
      const st = this.state;
      throw new Error(
        st === 5
          ? 'YouTube ne yeh gaana is app me block kiya hai — doosra gaana try karo.'
          : 'Embed player start nahi hua (YouTube ne roka). Settings → Self-test chalao.',
      );
    }
  }

  pause() {
    try {
      this.player?.pauseVideo();
    } catch {
      /* not ready */
    }
  }

  resume() {
    try {
      this.player?.playVideo();
    } catch {
      /* not ready */
    }
  }

  seek(sec: number) {
    try {
      this.player?.seekTo(sec, true);
    } catch {
      /* not ready */
    }
  }

  /** Slowed / nightcore presets still work in embed mode (YT supports 0.25–2×). */
  setRate(rate: number) {
    try {
      this.player?.setPlaybackRate?.(Math.max(0.25, Math.min(2, rate)));
    } catch {
      /* this video doesn't allow rate changes */
    }
  }

  private lastVolume: number | null = null;

  setVolume(v: number) {
    try {
      this.lastVolume = Math.round(Math.max(0, Math.min(1, v)) * 100);
      this.player?.setVolume(this.lastVolume);
    } catch {
      /* not ready */
    }
  }

  get currentVideoId(): string {
    try {
      return this.player?.getVideoData?.()?.video_id ?? '';
    } catch {
      return '';
    }
  }

  get currentTime(): number {
    try {
      return this.player?.getCurrentTime?.() ?? 0;
    } catch {
      return 0;
    }
  }

  get duration(): number {
    try {
      return this.player?.getDuration?.() ?? 0;
    } catch {
      return 0;
    }
  }

  get state(): number {
    try {
      return this.player?.getPlayerState?.() ?? -1;
    } catch {
      return -1;
    }
  }

  stop() {
    this.active = false;
    try {
      this.player?.stopVideo?.();
    } catch {
      /* noop */
    }
  }
}

export const youtube = new YouTubeBackend();
