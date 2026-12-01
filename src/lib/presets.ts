/**
 * Preset vault — every entry is hand-tuned, nothing is auto-generated filler.
 *
 * All gains are dB and map onto real Web Audio nodes:
 *   sub   lowshelf @ 55 Hz      — sub-bass / rumble
 *   bass  lowshelf @ 110 Hz     — kick + bass guitar weight
 *   low   peak     @ 260 Hz     — body / mud
 *   mid   peak     @ 1.1 kHz    — vocals + instruments
 *   high  peak     @ 3.8 kHz    — presence / attack
 *   air   highshelf@ 11 kHz     — sparkle / breath
 *   wet   reverb send 0..1      — convolver (IR generated in code)
 *   room  0..1                  — reverb size  (0.5 s … 4 s tail)
 *   orbit 0..1                  — 8D head movement (HRTF panner)
 *   width 0..1.6                — mid/side stereo width (1 = untouched)
 *   drive 0..1                  — tape/tube saturation (tanh waveshaper)
 *   comp  0..1                  — glue compressor (punch + loudness)
 *   rate  playback speed        — pitch follows speed (slowed / nightcore)
 */
export type PresetTag =
  | 'signature'
  | 'spatial'
  | 'vibe'
  | 'bass'
  | 'room'
  | 'lofi'
  | 'clean'
  | 'loud'
  | 'calm'
  | 'fun';

export type Preset = {
  id: string;
  name: string;
  tag: PresetTag;
  blurb: string;
  sub: number;
  bass: number;
  low: number;
  mid: number;
  high: number;
  air: number;
  wet: number;
  room: number;
  orbit: number;
  width: number;
  drive: number;
  comp: number;
  rate: number;
  signature?: boolean;
};

const DEFAULT: Omit<Preset, 'id' | 'name' | 'tag' | 'blurb'> = {
  sub: 0,
  bass: 0,
  low: 0,
  mid: 0,
  high: 0,
  air: 0,
  wet: 0,
  room: 0.35,
  orbit: 0,
  width: 1,
  drive: 0,
  comp: 0.25,
  rate: 1,
};

const p = (seed: Partial<Preset> & Pick<Preset, 'id' | 'name' | 'tag' | 'blurb'>): Preset => ({
  ...DEFAULT,
  ...seed,
});

export const NEUTRAL: Preset = p({
  id: 'neutral',
  name: 'Neutral',
  tag: 'clean',
  blurb: 'Bina kisi touch ke — jaisa YouTube bhejta hai.',
  comp: 0.2,
});

/* ────────────────────────────────────────────────────────────────
   VAULT — 64 hand-tuned presets
   ──────────────────────────────────────────────────────────────── */
const VAULT: Preset[] = [
  /* ── 09D signature ─────────────────────────────────────────── */
  p({
    id: '09d-orbit', name: '09D Signature Orbit', tag: 'signature', signature: true,
    blurb: 'Sira me ghoomta sound — 8D + warm low end. Hamara signature.',
    sub: 2, bass: 3, low: -1, high: 1, air: 1.5, wet: 0.3, room: 0.45, orbit: 1, width: 1.15, comp: 0.4,
  }),
  p({
    id: '09d-midnight', name: '09D Midnight Drive', tag: 'signature', signature: true,
    blurb: 'Raat ki drive — gehri bass, tez attack, thoda slow.',
    sub: 4, bass: 5, low: -2, mid: 0.5, high: 1, air: -1, wet: 0.22, room: 0.3,
    orbit: 0.55, width: 1.2, drive: 0.12, comp: 0.6, rate: 0.95,
  }),
  p({
    id: '09d-cinema', name: '09D Cinema Wide', tag: 'signature', signature: true,
    blurb: 'Theatre jaisa faila hua stereo, hawa jaisa air.',
    sub: 3, bass: 2.5, low: -1.5, mid: 1, high: 2, air: 3, wet: 0.45, room: 0.75,
    orbit: 0.25, width: 1.5, comp: 0.5,
  }),
  p({
    id: '09d-velvet', name: '09D Velvet Night', tag: 'signature', signature: true,
    blurb: 'Tape jaisa garam, dhima dhima — lori wali feeling.',
    sub: 3, bass: 4, low: 1, mid: -0.5, high: -1, air: 2, wet: 0.38, room: 0.6,
    orbit: 0.3, width: 1.25, drive: 0.18, comp: 0.5, rate: 0.92,
  }),

  /* ── spatial / 8D ──────────────────────────────────────────── */
  p({
    id: '8d-classic', name: 'Classic 8D', tag: 'spatial',
    blurb: 'Wo purana 8D — kanon ke beech ghoomta hua.',
    bass: 2, wet: 0.22, room: 0.4, orbit: 1, width: 1.25, comp: 0.35,
  }),
  p({
    id: '8d-galaxy', name: '8D Galaxy', tag: 'spatial',
    blurb: 'Bada khaali space, door se aati aawaz.',
    sub: 2, air: 2, wet: 0.45, room: 0.85, orbit: 1, width: 1.4, comp: 0.35,
  }),
  p({
    id: '8d-intimate', name: '8D Intimate', tag: 'spatial',
    blurb: 'Kaan ke paas gungunata hua — kam room, zyada ehsaas.',
    mid: 1.5, wet: 0.15, room: 0.25, orbit: 0.6, width: 1.05, comp: 0.3,
  }),
  p({
    id: '8d-slowspin', name: '8D Slow Spin', tag: 'spatial',
    blurb: 'Dheere dheere chaar second me ek chakkar.',
    bass: 3, wet: 0.3, room: 0.5, orbit: 0.55, width: 1.15, comp: 0.4, rate: 0.9,
  }),
  p({
    id: '8d-hall', name: '8D Wide Hall', tag: 'spatial',
    blurb: 'Poora hall ghoom raha hai — sabse chaura stereo.',
    wet: 0.5, room: 0.8, orbit: 1, width: 1.55, comp: 0.35,
  }),
  p({
    id: '8d-suborbit', name: '8D Sub Orbit', tag: 'spatial',
    blurb: '8D + dhamakedar sub — bas mehsoos hoga.',
    sub: 6, bass: 4, wet: 0.3, room: 0.4, orbit: 0.85, width: 1.3, comp: 0.6,
  }),
  p({
    id: '8d-whisper', name: '8D Whisper', tag: 'spatial',
    blurb: 'Naram, halka, raat ke liye — kuch bhi chubhta nahi.',
    low: -2, high: -3, air: 1, wet: 0.2, room: 0.3, orbit: 0.75, width: 1.1, comp: 0.25,
  }),
  p({
    id: '8d-arena', name: '8D Arena', tag: 'spatial',
    blurb: 'Stadium jaisa bada, ghoomta hua, zor ka.',
    sub: 2, bass: 2, high: 2, wet: 0.55, room: 1, orbit: 0.9, width: 1.5, comp: 0.6,
  }),

  /* ── vibe / speed ──────────────────────────────────────────── */
  p({
    id: 'slowed-reverb', name: 'Slowed + Reverb', tag: 'vibe',
    blurb: 'Classic sad edit — 85% speed aur lamba reverb.',
    sub: 4, bass: 3, low: 1, high: -3, air: -1, wet: 0.62, room: 0.8,
    orbit: 0, width: 1.2, drive: 0.1, comp: 0.4, rate: 0.85,
  }),
  p({
    id: 'slowed-midnight', name: 'Slowed Midnight', tag: 'vibe',
    blurb: '2 baje wala slowed — bas aur andhera.',
    sub: 5, bass: 3, mid: -1, air: -2, wet: 0.55, room: 0.7, width: 1.2, comp: 0.45, rate: 0.88,
  }),
  p({
    id: 'slowed-tape', name: 'Slowed Tape', tag: 'vibe',
    blurb: 'Purane cassette wali garam, kharab-speed feeling.',
    sub: 3, bass: 3, high: -5, air: -4, wet: 0.4, room: 0.5, width: 0.95, drive: 0.35, comp: 0.45, rate: 0.85,
  }),
  p({
    id: 'daycore', name: 'Daycore', tag: 'vibe',
    blurb: 'Slowed se halka — roz ke liye, heavy nahi.',
    bass: 3, high: -3, wet: 0.34, room: 0.45, width: 1.1, comp: 0.4, rate: 0.9,
  }),
  p({
    id: 'nightcore', name: 'Nightcore', tag: 'vibe',
    blurb: '1.22× speed — chhota, tez, chamakdar.',
    high: 4, air: 2, bass: -1, comp: 0.45, rate: 1.22,
  }),
  p({
    id: 'nightcore-blast', name: 'Nightcore Blast', tag: 'vibe',
    blurb: '1.3× — gym wale din ke liye.',
    sub: 1, mid: 1, high: 5, air: 3, comp: 0.6, rate: 1.3,
  }),
  p({
    id: 'half-time', name: 'Half Time', tag: 'vibe',
    blurb: 'Dhaayn-dhaayn slow — trap ke liye perfect.',
    sub: 6, bass: 4, wet: 0.3, room: 0.5, width: 1.15, comp: 0.65, rate: 0.78,
  }),
  p({
    id: 'speedrun', name: 'Speedrun', tag: 'vibe',
    blurb: '1.45× — podcast skip karne ka tareeka.',
    high: 2, comp: 0.5, rate: 1.45,
  }),

  /* ── bass ──────────────────────────────────────────────────── */
  p({
    id: 'bass-boost', name: 'Bass Boost', tag: 'bass',
    blurb: 'Simple, saaf bass boost — sab kuch thoda bhaari.',
    sub: 5, bass: 7, comp: 0.5,
  }),
  p({
    id: 'sub-heavy', name: 'Sub Heavy', tag: 'bass',
    blurb: 'Sirf neeche wali line — 30 se 80 Hz.',
    sub: 10, bass: 5, low: -2, high: -1, comp: 0.55,
  }),
  p({
    id: 'punchy-kick', name: 'Punchy Kick', tag: 'bass',
    blurb: 'Dhol ka dham — tez attack, saaf punch.',
    sub: 4, bass: 5, low: -1.5, mid: 1, high: 2, comp: 0.85,
  }),
  p({
    id: 'trap-808', name: '808 Trap', tag: 'bass',
    blurb: 'Lamba 808 boom, baaki sab peeche.',
    sub: 9, bass: 6, mid: -2, high: 1, width: 1.1, comp: 0.7,
  }),
  p({
    id: 'club-floor', name: 'Club Floor', tag: 'bass',
    blurb: 'Club ka sound — bass + crisp hats.',
    sub: 5, bass: 6, low: -2, high: 3, air: 1, width: 1.3, comp: 0.8,
  }),
  p({
    id: 'car-sub', name: 'Car Subwoofer', tag: 'bass',
    blurb: 'Gaadi ke liye — sub full, dhancha saaf.',
    sub: 8, bass: 8, low: -2, high: 1, comp: 0.55,
  }),
  p({
    id: 'earbud-bass', name: 'Earbud Bass', tag: 'bass',
    blurb: 'Chhote earbuds me bass wapas laata hai.',
    sub: 3, bass: 5, mid: 1, high: -1, comp: 0.45,
  }),

  /* ── room / reverb ─────────────────────────────────────────── */
  p({
    id: 'small-room', name: 'Small Room', tag: 'room',
    blurb: 'Chhota kamra — halki goonj, zyada nahi.',
    wet: 0.16, room: 0.2, width: 1.05, comp: 0.3,
  }),
  p({
    id: 'concert-hall', name: 'Concert Hall', tag: 'room',
    blurb: 'Bada hall, live recording jaisa.',
    bass: 1, high: -1, wet: 0.45, room: 0.68, width: 1.3, comp: 0.4,
  }),
  p({
    id: 'cathedral', name: 'Cathedral', tag: 'room',
    blurb: 'Church ki unchai — 4 second wali tail.',
    sub: 2, high: -3, wet: 0.72, room: 1, width: 1.4, comp: 0.35,
  }),
  p({
    id: 'deep-cave', name: 'Deep Cave', tag: 'room',
    blurb: 'Gehri gufa — andhera, goonj, thoda slow.',
    sub: 4, low: -3, high: -4, wet: 0.7, room: 0.95, orbit: 0.4, width: 1.35, rate: 0.97,
  }),
  p({
    id: 'church-choir', name: 'Church Choir', tag: 'room',
    blurb: 'Aawaz upar uth rahi hai — madhyam garam.',
    mid: 2, high: -2, air: 1, wet: 0.6, room: 0.85, width: 1.3, comp: 0.3,
  }),
  p({
    id: 'studio-booth', name: 'Studio Booth', tag: 'room',
    blurb: 'Zero echo — sirf aawaz, kuch aur nahi.',
    mid: 1.5, wet: 0.08, room: 0.12, comp: 0.35,
  }),
  p({
    id: 'plate-reverb', name: 'Plate Reverb', tag: 'room',
    blurb: 'Shaadi wala plate — chamakdar aur chaura.',
    high: 2, air: 3, wet: 0.4, room: 0.55, width: 1.35, comp: 0.3,
  }),

  /* ── lo-fi / vintage ───────────────────────────────────────── */
  p({
    id: 'lofi-tape', name: 'Lo-Fi Tape', tag: 'lofi',
    blurb: 'Purana cassette — hmm, hiss aur dhima speed.',
    low: 1.5, mid: 1, high: -6, air: -8, wet: 0.2, room: 0.35,
    drive: 0.3, comp: 0.4, rate: 0.98,
  }),
  p({
    id: 'vinyl-warm', name: 'Vinyl Warm', tag: 'lofi',
    blurb: 'Record player ki garam goonj.',
    mid: 2, high: -4, air: -6, wet: 0.18, room: 0.3, drive: 0.2, comp: 0.4, rate: 0.99,
  }),
  p({
    id: 'old-radio', name: 'Old Radio AM', tag: 'lofi',
    blurb: 'Chhota speaker, sirf beech ki aawaz.',
    low: -6, mid: 5, high: -7, air: -10, wet: 0.08, width: 0.5, drive: 0.4, comp: 0.55,
  }),
  p({
    id: 'cassette-deck', name: 'Cassette Deck', tag: 'lofi',
    blurb: 'Tape saturation — 90s ka feel.',
    high: -4, air: -3, wet: 0.15, room: 0.3, width: 0.9, drive: 0.35, comp: 0.45, rate: 0.97,
  }),
  p({
    id: 'gramophone', name: 'Gramophone', tag: 'lofi',
    blurb: 'Dada ji ka record player — bahut purana.',
    low: -5, mid: 3, high: -8, air: -12, width: 0.55, drive: 0.5, comp: 0.5, rate: 0.95,
  }),
  p({
    id: 'dusty-piano', name: 'Dusty Piano', tag: 'lofi',
    blurb: 'Dhool bhara piano — halka saturate, kamra bhar.',
    high: -3, air: -4, wet: 0.28, room: 0.5, drive: 0.12, comp: 0.3,
  }),
  p({
    id: 'tape-chill', name: 'Tape Stop Chill', tag: 'lofi',
    blurb: 'Slow + tape — study ke liye best.',
    high: -5, air: -2, wet: 0.25, room: 0.45, drive: 0.25, comp: 0.4, rate: 0.92,
  }),

  /* ── clean / vocal ─────────────────────────────────────────── */
  p({
    id: 'flat', name: 'Flat Studio', tag: 'clean',
    blurb: 'Reference flat — jo hai wahi suno.',
    comp: 0.15,
  }),
  p({
    id: 'vocal-focus', name: 'Vocal Focus', tag: 'clean',
    blurb: 'Gaayak aage, music peeche.',
    low: -3.5, mid: 3, high: 1.5, comp: 0.4,
  }),
  p({
    id: 'podcast-voice', name: 'Podcast Voice', tag: 'clean',
    blurb: 'Baat karne wali aawaz — saaf, bhari, samajh me aane wali.',
    low: -4, mid: 3.5, high: 2, air: 1, comp: 0.65,
  }),
  p({
    id: 'headphone-curve', name: 'Headphone Curve', tag: 'clean',
    blurb: 'Headphone ke liye halka bass aur saaf upar.',
    bass: 2, mid: 0.5, high: 1, air: 1.5, width: 1.05, comp: 0.3,
  }),
  p({
    id: 'earbud-tune', name: 'Earbud Tune', tag: 'clean',
    blurb: 'Sasta earbud bhi theek lage — halka bass lift.',
    bass: 3, mid: 1, high: -1, comp: 0.35,
  }),
  p({
    id: 'air-detail', name: 'Air Detail', tag: 'clean',
    blurb: 'Sirf hawa aur detail — instruments alag alag sunai denge.',
    low: -1.5, air: 4, high: 2, width: 1.15, comp: 0.25,
  }),
  p({
    id: 'mono-blend', name: 'Mono Blend', tag: 'clean',
    blurb: 'Ek hi channel — purane speaker jaisa.',
    width: 0, wet: 0.05, comp: 0.3,
  }),
  p({
    id: 'wide-stereo', name: 'Wide Stereo', tag: 'clean',
    blurb: 'Bahut chaura — kaanon ke bahar tak.',
    air: 1.5, width: 1.6, comp: 0.3,
  }),

  /* ── loud ──────────────────────────────────────────────────── */
  p({
    id: 'loudness-war', name: 'Loudness War', tag: 'loud',
    blurb: 'Sab kuch max — jaise radio pe aata hai.',
    sub: 4, bass: 4, low: -1, mid: 1, high: 3, air: 2, comp: 0.9,
  }),
  p({
    id: 'party-mode', name: 'Party Mode', tag: 'loud',
    blurb: 'Kamre me sab naachne lage — bass + chaura.',
    sub: 6, bass: 6, high: 3, width: 1.4, comp: 0.85,
  }),
  p({
    id: 'headbang', name: 'Headbang', tag: 'loud',
    blurb: 'Rock / metal — guitar chubhe, dhol faade.',
    sub: 5, bass: 7, mid: 2, high: 4, comp: 0.9,
  }),
  p({
    id: 'festival', name: 'Festival', tag: 'loud',
    blurb: 'Bade stage ka sound — door tak jaata hua.',
    sub: 5, bass: 5, high: 3, wet: 0.25, room: 0.6, width: 1.45, comp: 0.8,
  }),
  p({
    id: 'phone-fix', name: 'Phone Speaker Fix', tag: 'loud',
    blurb: 'Phone ke chhote speaker pe bhi sab sunai de.',
    low: -8, mid: 5, high: 3, air: 2, width: 0.6, comp: 0.7,
  }),

  /* ── calm ──────────────────────────────────────────────────── */
  p({
    id: 'sleep-soft', name: 'Sleep Soft', tag: 'calm',
    blurb: 'Sone se pehle — sab kuch naram, kuch bhi tez nahi.',
    low: -3, high: -4, air: -2, wet: 0.3, room: 0.5, comp: 0.2, rate: 0.98,
  }),
  p({
    id: 'study-focus', name: 'Study Focus', tag: 'calm',
    blurb: 'Padhai ke liye — mud gayab, awaaz saaf.',
    low: -2, mid: 1, high: -2, wet: 0.1, comp: 0.2,
  }),
  p({
    id: 'asmr-detail', name: 'ASMR Detail', tag: 'calm',
    blurb: 'Har chhoti aawaz kaan tak — bahut detail.',
    low: -4, mid: 3, high: 2, air: 2, wet: 0.2, room: 0.3, width: 1.15, comp: 0.2,
  }),
  p({
    id: 'rain-window', name: 'Rain Window', tag: 'calm',
    blurb: 'Khidki pe baarish — dhimi, goonjti hui.',
    low: -1, high: -2, wet: 0.35, room: 0.6, width: 1.2, comp: 0.25, rate: 0.98,
  }),
  p({
    id: 'deep-focus', name: 'Deep Focus', tag: 'calm',
    blurb: 'Mann ek jagah — halka slow, saaf beech.',
    low: -2.5, mid: 1.5, high: -1.5, wet: 0.12, comp: 0.25, rate: 0.96,
  }),

  /* ── fun ───────────────────────────────────────────────────── */
  p({
    id: 'robot-voice', name: 'Robot Voice', tag: 'fun',
    blurb: 'Machine ki aawaz — drive full, stereo mono.',
    low: -4, mid: 4, high: -6, width: 0, drive: 0.6, comp: 0.6,
  }),
  p({
    id: 'telephone', name: 'Telephone', tag: 'fun',
    blurb: 'Purane landline jaisa — patla aur chipka hua.',
    low: -8, mid: 6, high: -10, width: 0, drive: 0.3, comp: 0.6,
  }),
  p({
    id: 'underwater', name: 'Underwater', tag: 'fun',
    blurb: 'Paani ke neeche — sab kuch dhundhla.',
    low: 4, high: -12, air: -14, wet: 0.6, room: 0.7, width: 1.2, comp: 0.3, rate: 0.95,
  }),
  p({
    id: 'broken-speaker', name: 'Broken Speaker', tag: 'fun',
    blurb: 'Fata hua speaker — drive max, upar katta hua.',
    high: -8, width: 0.4, drive: 0.8, comp: 0.7,
  }),
  p({
    id: 'alien-space', name: 'Alien Space', tag: 'fun',
    blurb: 'Kisi aur grah se — tez, chaura, ghoomta hua.',
    high: 4, air: 2, wet: 0.5, room: 0.9, orbit: 1, width: 1.5, drive: 0.2, comp: 0.4, rate: 1.1,
  }),
];

export const PRESETS: Preset[] = [NEUTRAL, ...VAULT];

export const TAG_LABELS: Record<PresetTag, string> = {
  signature: '09D Signature',
  spatial: '8D / Spatial',
  vibe: 'Slowed / Speed',
  bass: 'Bass',
  room: 'Room / Reverb',
  lofi: 'Lo-Fi',
  clean: 'Clean / Vocal',
  loud: 'Loud',
  calm: 'Calm',
  fun: 'Fun',
};

export const PRESET_TAGS = Object.keys(TAG_LABELS) as PresetTag[];

export const byId = (id: string) => PRESETS.find((x) => x.id === id) ?? NEUTRAL;

/** Rough "how much is happening" score 0..1 — used for UI badges. */
export function presetHeat(p: Preset): number {
  const eq = (Math.abs(p.sub) + Math.abs(p.bass) + Math.abs(p.low) + Math.abs(p.mid) + Math.abs(p.high) + Math.abs(p.air)) / 46;
  const space = (p.wet + p.room + p.orbit * 0.8) / 2.8;
  const grit = (p.drive + p.comp) / 2;
  return Math.max(0, Math.min(1, eq * 0.45 + space * 0.3 + grit * 0.25));
}

/** Short human-readable chips for cards: ["8D", "+7 dB bass", "wide"]. */
export function presetChips(p: Preset): string[] {
  const out: string[] = [];
  if (p.rate < 0.995) out.push(`${Math.round(p.rate * 100)}% speed`);
  if (p.rate > 1.005) out.push(`${Math.round(p.rate * 100)}% speed`);
  if (p.orbit > 0.05) out.push(`8D ${Math.round(p.orbit * 100)}%`);
  const bass = p.sub + p.bass;
  if (bass >= 3) out.push(`+${Math.round(bass)} dB bass`);
  if (bass <= -3) out.push(`${Math.round(bass)} dB bass`);
  if (p.wet >= 0.15) out.push(`verb ${Math.round(p.wet * 100)}%`);
  if (p.width >= 1.25) out.push('wide');
  if (p.width <= 0.8) out.push('mono');
  if (p.drive >= 0.25) out.push('tape drive');
  if (p.comp >= 0.7) out.push('loud glue');
  if (!out.length) out.push('neutral');
  return out.slice(0, 3);
}
