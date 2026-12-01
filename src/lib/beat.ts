/**
 * Lightweight beat tracker — onset detection over short-term energy history.
 * Also provides a synthetic pulse for the embed backend, where the Web Audio
 * analyser has no signal (the iframe owns the audio).
 */
export type BeatFrame = {
  bass: number;
  mid: number;
  treble: number;
  level: number;
  beat: boolean;
  strength: number;
  bpm: number;
};

export class BeatTracker {
  private history: number[] = [];
  private lastBeat = 0;
  private intervals: number[] = [];
  bpm = 0;

  push(bass: number, mid: number, treble: number, now: number): BeatFrame {
    const energy = bass * 0.62 + mid * 0.28 + treble * 0.1;
    this.history.push(energy);
    if (this.history.length > 48) this.history.shift();

    const avg = this.history.reduce((a, b) => a + b, 0) / this.history.length;
    const strength = avg > 0.001 ? energy / avg : 1;
    const isBeat = energy > avg * 1.28 && energy > 0.06 && now - this.lastBeat > 190;

    if (isBeat) {
      if (this.lastBeat) {
        const delta = now - this.lastBeat;
        if (delta > 240 && delta < 1200) {
          this.intervals.push(delta);
          if (this.intervals.length > 12) this.intervals.shift();
          const mean = this.intervals.reduce((a, b) => a + b, 0) / this.intervals.length;
          this.bpm = Math.round(60000 / mean);
        }
      }
      this.lastBeat = now;
    }

    return {
      bass,
      mid,
      treble,
      level: energy,
      beat: isBeat,
      strength,
      bpm: this.bpm,
    };
  }

  /** Pulse used when the audio is coming from the YouTube iframe (no analyser). */
  synthetic(now: number, assumedBpm = 104): BeatFrame {
    const beatMs = 60000 / assumedBpm;
    const phase = (now % beatMs) / beatMs;
    const punch = Math.pow(1 - phase, 2.6);
    const slow = 0.5 + 0.5 * Math.sin(now / 2100);
    const bass = 0.18 + punch * 0.72;
    const mid = 0.2 + slow * 0.35 + punch * 0.15;
    const treble = 0.12 + Math.abs(Math.sin(now / 260)) * 0.28 + punch * 0.22;
    return {
      bass,
      mid,
      treble,
      level: bass * 0.6 + mid * 0.3 + treble * 0.1,
      beat: phase < 0.06,
      strength: 1 + punch,
      bpm: assumedBpm,
    };
  }
}
