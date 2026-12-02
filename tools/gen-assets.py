#!/usr/bin/env python3
"""
AnkitWave asset generator — ambience loops + reverb impulse responses.

Everything is synthesised with numpy/scipy and written as real audio files that
the app actually plays (no dummy payloads). Run with:

    python3 tools/gen-assets.py

Outputs:
    public/audio/ambience/*.ogg     seamless stereo loops (used by Ambience Mixer)
    public/audio/ir/*.wav           reverb impulse responses (used by the DSP chain)
"""
import os
import numpy as np
from scipy import signal
import soundfile as sf

SR = 44100
DUR = 240.0  # loop length in seconds (long = no audible repeat)
N = int(SR * DUR)
OUT_AMB = os.path.join(os.path.dirname(__file__), '..', 'public', 'audio', 'ambience')
OUT_IR = os.path.join(os.path.dirname(__file__), '..', 'public', 'audio', 'ir')
os.makedirs(OUT_AMB, exist_ok=True)
os.makedirs(OUT_IR, exist_ok=True)

rng = np.random.default_rng(9)


# ── helpers ────────────────────────────────────────────────────────────────
def white(n):
    return rng.standard_normal(n).astype(np.float32)


def _sos(kind, f, order=2, q=None):
    nyq = SR / 2
    if kind == 'band':
        lo, hi = f
        return signal.butter(order, [lo / nyq, hi / nyq], btype='band', output='sos')
    return signal.butter(order, f / nyq, btype=kind, output='sos')


def bp(x, lo, hi, order=2):
    return signal.sosfilt(_sos('band', (lo, hi), order), x).astype(np.float32)


def lp(x, f, order=2):
    return signal.sosfilt(_sos('low', f, order), x).astype(np.float32)


def hp(x, f, order=2):
    return signal.sosfilt(_sos('high', f, order), x).astype(np.float32)


def smooth_random(n, rate_hz, lo=0.0, hi=1.0):
    """Slow random envelope: white noise → heavily low-passed → normalised."""
    pts = max(4, int(rate_hz * DUR) + 4)
    ctrl = rng.random(pts).astype(np.float32)
    idx = np.linspace(0, pts - 1, n)
    env = np.interp(idx, np.arange(pts), ctrl).astype(np.float32)
    env = lp(env, 0.6)
    env -= env.min()
    m = env.max() or 1.0
    return (env / m) * (hi - lo) + lo


def brown(n):
    x = np.cumsum(white(n))
    x -= x.mean()
    return (x / (np.abs(x).max() or 1)).astype(np.float32)


def bursts(n, count, lo, hi, length_s, decay=6.0, amp=0.5):
    """Sparkles / crackles / droplets scattered in time."""
    out = np.zeros(n, dtype=np.float32)
    L = int(length_s * SR)
    shape = np.exp(-np.linspace(0, decay, L)).astype(np.float32)
    for _ in range(count):
        pos = int(rng.integers(0, n - L - 1))
        body = bp(white(L), lo, hi) * shape * amp * float(rng.uniform(0.3, 1.0))
        out[pos:pos + L] += body
    return out


def chirp_train(n, freq_lo, freq_hi, len_s, gap_s, amp, jitter=0.4):
    out = np.zeros(n, dtype=np.float32)
    L = int(len_s * SR)
    t = np.arange(L) / SR
    sweep = np.sin(2 * np.pi * (freq_lo * t + (freq_hi - freq_lo) * t * t / (2 * len_s)))
    env = np.exp(-np.linspace(0, 5, L)).astype(np.float32)
    pos = 0
    while pos < n - L - 1:
        s = (sweep * env * amp * float(rng.uniform(0.5, 1.0))).astype(np.float32)
        out[pos:pos + L] += s
        pos += int((gap_s * (1 + rng.uniform(-jitter, jitter))) * SR) + L
    return out


def loopify(x, fade_s=0.8):
    """Crossfade tail into head so the loop point is inaudible."""
    f = int(fade_s * SR)
    if f * 2 >= len(x):
        return x
    head = x[:f].copy()
    tail = x[-f:].copy()
    w = np.linspace(0, 1, f).astype(np.float32)[:, None] if x.ndim > 1 else np.linspace(0, 1, f).astype(np.float32)
    x = x[:-f]
    x[:f] = tail * (1 - w) + head * w
    return x


def stereo(l, r):
    return np.stack([l, r], axis=1)


def normalise(x, peak=0.72):
    m = np.abs(x).max() or 1.0
    return (x / m * peak).astype(np.float32)


# ── ambience tracks ────────────────────────────────────────────────────────
def t_rain_soft():
    def ch():
        bed = hp(white(N), 900, 4) * 0.16 * smooth_random(N, 0.12, 0.55, 1.0)
        bed += bp(white(N), 200, 900) * 0.05
        bed += bursts(N, 5200, 1800, 6500, 0.012, 8.0, 0.22)
        return bed.astype(np.float32)
    return stereo(ch(), ch())


def t_rain_heavy():
    def ch():
        bed = hp(white(N), 700, 4) * 0.22
        bed += bp(white(N), 120, 700) * 0.09
        bed += lp(white(N), 120) * 0.10
        bed += bursts(N, 11000, 1500, 7000, 0.010, 9.0, 0.26)
        return (bed * smooth_random(N, 0.2, 0.7, 1.0)).astype(np.float32)
    return stereo(ch(), ch())


def t_ocean():
    def ch():
        swell = 0.5 + 0.5 * np.sin(2 * np.pi * np.arange(N) / (SR * 8.5) + rng.random() * 6)
        swell = (swell ** 2.2).astype(np.float32)
        body = lp(brown(N), 320, 3) * 0.85 * swell
        foam = bp(white(N), 900, 5200) * 0.28 * (swell ** 5)
        return (body + foam).astype(np.float32)
    return stereo(ch(), ch())


def t_wind():
    def ch():
        base = bp(white(N), 180, 850)
        gust = smooth_random(N, 0.06, 0.05, 1.0) ** 1.6
        hi = bp(white(N), 700, 2400) * 0.25 * (gust ** 3)
        return ((base * 0.35 * gust) + hi).astype(np.float32)
    return stereo(ch(), ch())


def t_fire():
    def ch():
        bed = lp(brown(N), 420, 3) * 0.5
        crack = bursts(N, 5200, 900, 5200, 0.030, 7.0, 0.55)
        pop = bursts(N, 240, 160, 900, 0.090, 5.0, 0.8)
        return (bed * 0.55 + crack + pop).astype(np.float32)
    return stereo(ch(), ch())


def t_night():
    def ch():
        bed = lp(white(N), 240) * 0.10
        crickets = np.zeros(N, dtype=np.float32)
        for f0 in (4300, 4800, 5200):
            chirp = chirp_train(N, f0, f0 * 1.02, 0.28, float(rng.uniform(0.9, 1.6)), 0.05)
            crickets += chirp
        return (bed + crickets).astype(np.float32)
    return stereo(ch(), ch())


def t_train():
    def ch():
        rumble = lp(brown(N), 110, 3) * 0.8
        mid = bp(white(N), 300, 1400) * 0.05
        clack = np.zeros(N, dtype=np.float32)
        step = int(SR * 1.15)
        for pos in range(0, N - int(0.2 * SR), step):
            for off in (0, int(0.09 * SR)):
                L = int(0.045 * SR)
                if pos + off + L < N:
                    clack[pos + off:pos + off + L] += bp(white(L), 250, 2600) * np.exp(
                        -np.linspace(0, 8, L)).astype(np.float32) * 0.5
        return (rumble * (0.7 + 0.3 * smooth_random(N, 0.05)) + mid + clack).astype(np.float32)
    return stereo(ch(), ch())


def t_cafe():
    def ch():
        babble = np.zeros(N, dtype=np.float32)
        for k in range(12):
            src = bp(white(N), 280 + k * 90, 2600 + k * 120)
            babble += src * smooth_random(N, 0.35, 0.0, 0.22)
        room = lp(white(N), 300) * 0.06
        clinks = bursts(N, 90, 1400, 4200, 0.14, 9.0, 0.35)
        return (babble * 0.9 + room + clinks).astype(np.float32)
    return stereo(ch(), ch())


def t_stream():
    def ch():
        base = bp(white(N), 350, 5200) * 0.35
        bubbles = bursts(N, 3800, 900, 4200, 0.020, 12.0, 0.35)
        return (base * smooth_random(N, 0.4, 0.6, 1.0) + bubbles).astype(np.float32)
    return stereo(ch(), ch())


def t_thunder():
    def ch():
        bed = hp(white(N), 1400, 3) * 0.10 + lp(white(N), 200) * 0.05
        strikes = np.zeros(N, dtype=np.float32)
        pos = int(rng.integers(4, 10) * SR)
        while pos < N - SR * 4:
            L = int(rng.uniform(2.0, 3.6) * SR)
            env = np.exp(-np.linspace(0, 2.2, L)).astype(np.float32)
            body = lp(white(L), 160, 4) * env * 1.6
            crack = hp(white(int(0.25 * SR)), 2500) * np.exp(-np.linspace(0, 6, int(0.25 * SR))).astype(np.float32) * 0.5
            strikes[pos:pos + L] += body
            strikes[pos:pos + len(crack)] += crack
            pos += int(rng.uniform(14, 26) * SR)
        return (bed + strikes).astype(np.float32)
    return stereo(ch(), ch())


def t_fan():
    def ch():
        air = lp(white(N), 520, 3) * 0.55
        hum = np.sin(2 * np.pi * 120 * np.arange(N) / SR) * 0.035
        hum += np.sin(2 * np.pi * 240 * np.arange(N) / SR) * 0.012
        return (air * smooth_random(N, 0.1, 0.85, 1.0) + hum).astype(np.float32)
    return stereo(ch(), ch())


def t_birds():
    def ch():
        bed = lp(white(N), 900) * 0.05
        calls = np.zeros(N, dtype=np.float32)
        for _ in range(900):
            L = int(rng.uniform(0.05, 0.14) * SR)
            t = np.arange(L) / SR
            f0 = float(rng.uniform(1900, 4300))
            f1 = f0 * float(rng.uniform(0.75, 1.6))
            s = np.sin(2 * np.pi * (f0 * t + (f1 - f0) * t * t / (2 * (L / SR))))
            s = (s * np.exp(-np.linspace(0, 6, L)) * 0.12).astype(np.float32)
            pos = int(rng.integers(0, N - L - 1))
            calls[pos:pos + L] += s
        return (bed + calls).astype(np.float32)
    return stereo(ch(), ch())


def t_airplane():
    def ch():
        rumble = lp(brown(N), 190, 3) * 0.75
        hiss = hp(white(N), 2600, 3) * 0.09
        return (rumble * smooth_random(N, 0.05, 0.9, 1.0) + hiss).astype(np.float32)
    return stereo(ch(), ch())


def t_underwater():
    def ch():
        bed = lp(brown(N), 420, 3) * 0.6
        bed += lp(white(N), 700) * 0.12
        bubbles = bursts(N, 900, 500, 2400, 0.06, 9.0, 0.3)
        return ((bed + bubbles) * smooth_random(N, 0.08, 0.8, 1.0)).astype(np.float32)
    return stereo(ch(), ch())


def t_rain_window():
    def ch():
        bed = hp(white(N), 1200, 3) * 0.13 * smooth_random(N, 0.09, 0.5, 1.0)
        bed += bp(white(N), 300, 1200) * 0.04
        drips = bursts(N, 2400, 2200, 7000, 0.03, 9.0, 0.35)
        return (bed + drips).astype(np.float32)
    return stereo(ch(), ch())


def t_forest():
    def ch():
        leaves = hp(white(N), 2200, 3) * 0.10 * smooth_random(N, 0.12, 0.15, 1.0)
        leaves += bp(white(N), 400, 2200) * 0.03
        calls = np.zeros(N, dtype=np.float32)
        for _ in range(300):
            L = int(rng.uniform(0.06, 0.18) * SR)
            t = np.arange(L) / SR
            f0 = float(rng.uniform(1800, 3600))
            f1 = f0 * float(rng.uniform(0.7, 1.4))
            s = np.sin(2 * np.pi * (f0 * t + (f1 - f0) * t * t / (2 * (L / SR))))
            calls[int(rng.integers(0, N - L - 1)):][:L] += (s * np.exp(-np.linspace(0, 5, L)) * 0.10).astype(np.float32)
        return (leaves + calls).astype(np.float32)
    return stereo(ch(), ch())


TRACKS = {
    'rain-soft': t_rain_soft,
    'rain-heavy': t_rain_heavy,
    'ocean': t_ocean,
    'wind': t_wind,
    'fireplace': t_fire,
    'night': t_night,
    'train': t_train,
    'cafe': t_cafe,
    'stream': t_stream,
    'thunder': t_thunder,
    'fan': t_fan,
    'birds': t_birds,
    'airplane': t_airplane,
    'underwater': t_underwater,
    'rain-window': t_rain_window,
    'forest': t_forest,
}


def build_ambience(only=None):
    total = 0
    for name, fn in TRACKS.items():
        if only and name not in only:
            continue
        print(f'  · {name}', flush=True)
        x = normalise(loopify(fn()))
        path = os.path.join(OUT_AMB, f'{name}.ogg')
        # libsndfile segfaults on huge single Vorbis writes — stream in blocks
        with sf.SoundFile(path, mode='w', samplerate=SR, channels=2,
                          format='OGG', subtype='VORBIS') as f:
            blk = SR * 5
            for i in range(0, len(x), blk):
                f.write(np.ascontiguousarray(x[i:i + blk]))
        size = os.path.getsize(path)
        total += size
        print(f'    {size/1024/1024:.2f} MB', flush=True)
    return total


# ── reverb impulse responses ───────────────────────────────────────────────
IR_SR = 48000
SPACES = {
    'room': (1.1, 0.55),
    'studio': (1.8, 0.5),
    'hall': (2.6, 0.45),
    'cathedral': (3.6, 0.35),
    'cave': (4.6, 0.28),
}


def make_ir(seconds, damping):
    n = int(seconds * IR_SR)
    t = np.linspace(0, 1, n)
    out = np.zeros((n, 2), dtype=np.float32)
    for ch in range(2):
        noise = rng.standard_normal(n).astype(np.float32)
        # frequency-dependent decay: highs die faster as the space gets bigger
        bright = signal.sosfilt(_sos('high', 1200 + 4000 * damping, 2), noise).astype(np.float32)
        dark = lp(noise, 900, 2)
        decay = np.exp(-t * (6.2 - 2.4 * damping)).astype(np.float32)
        # darker tail over time
        mix = decay * ((1 - t) * bright + t * dark)
        # early reflections
        er = np.zeros(n, dtype=np.float32)
        for k in range(14):
            pos = int((0.004 + k * 0.0073 + rng.random() * 0.004) * IR_SR)
            if pos < n - 1:
                er[pos] += float(rng.uniform(-1, 1)) * (0.8 / (1 + k * 0.6))
        tail = mix * np.exp(-t * 3.2)
        tail[:int(0.004 * IR_SR)] = 0
        out[:, ch] = tail + er
    return normalise(out, 1.0)


def build_ir():
    total = 0
    for name, (secs, damp) in SPACES.items():
        buf = make_ir(secs, damp)
        path = os.path.join(OUT_IR, f'{name}.wav')
        sf.write(path, buf, IR_SR, subtype='PCM_16')
        size = os.path.getsize(path)
        total += size
        print(f'  · ir {name}: {size/1024/1024:.2f} MB', flush=True)
    return total


if __name__ == '__main__':
    import sys
    only = set(sys.argv[1:]) or None
    print('ambience loops …')
    a = build_ambience(only)
    print('impulse responses …')
    b = build_ir()
    print(f'\ntotal: {(a + b) / 1024 / 1024:.1f} MB')
