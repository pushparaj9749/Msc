/**
 * Spelling-proof answer matcher for "Guess The Song".
 * Six layers: normalise → phonetic key → Damerau-Levenshtein → token match →
 * alias table → scored verdict. Pure functions, zero dependencies.
 */

const NOISE =
  /\b(official|video|lyrics?|audio|song|full|hd|4k|remix|remaster(ed)?|version|ft|feat|featuring|mv|visualizer|slowed|reverb|lofi|lo-fi)\b/g;

export function normalize(input: string): string {
  let s = input.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  s = s.toLowerCase();
  s = s.replace(/&/g, ' and ');
  s = s.replace(/\([^)]*\)|\[[^\]]*\]|\{[^}]*\}/g, ' ');
  s = s.replace(/[|•·–—_/\\]/g, ' ');
  s = s.replace(NOISE, ' ');
  s = s.replace(/[^a-z0-9\u0900-\u097F ]/g, ' ');
  return s.replace(/\s+/g, ' ').trim();
}

const RULES: Array<[RegExp, string]> = [
  [/aa/g, 'a'],
  [/ee/g, 'i'],
  [/ii/g, 'i'],
  [/oo/g, 'u'],
  [/uu/g, 'u'],
  [/ph/g, 'f'],
  [/sh/g, 's'],
  [/ch/g, 'c'],
  [/kh/g, 'k'],
  [/gh/g, 'g'],
  [/bh/g, 'b'],
  [/dh/g, 'd'],
  [/th/g, 't'],
  [/jh/g, 'j'],
  [/w/g, 'v'],
  [/z/g, 'j'],
  [/q/g, 'k'],
  [/(.)\1+/g, '$1'],
];

export function phonetic(s: string): string {
  let p = normalize(s).replace(/ /g, '');
  for (const [re, rep] of RULES) p = p.replace(re, rep);
  return p;
}

export function damerau(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  const d: number[][] = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[m][n];
}

export const sim = (a: string, b: string) =>
  1 - damerau(a, b) / Math.max(a.length, b.length, 1);

export function tokenScore(a: string, b: string): number {
  const ta = normalize(a).split(' ').filter(Boolean);
  const tb = normalize(b).split(' ').filter(Boolean);
  if (!ta.length || !tb.length) return 0;
  let total = 0;
  for (const t of ta) {
    let best = 0;
    for (const u of tb) {
      best = Math.max(
        best,
        sim(t, u),
        phonetic(t) === phonetic(u) ? 1 : 0,
        u.startsWith(t) && t.length >= 3 ? 0.92 : 0,
      );
    }
    total += best;
  }
  return total / ta.length;
}

/**
 * Coverage: how much of the *answer* is present in the guess.
 * Lets people type "kesariya arijit singh" without being marked wrong.
 */
export function coverage(guess: string, answer: string): number {
  const tg = normalize(guess).split(' ').filter(Boolean);
  const ta = normalize(answer).split(' ').filter(Boolean);
  if (!tg.length || !ta.length) return 0;
  let total = 0;
  for (const t of ta) {
    let best = 0;
    for (const g of tg) {
      best = Math.max(
        best,
        sim(t, g),
        phonetic(t) === phonetic(g) ? 1 : 0,
        g.startsWith(t) && t.length >= 3 ? 0.92 : 0,
      );
    }
    total += best;
  }
  return total / ta.length;
}

export type Verdict = {
  ok: boolean;
  closeness: 'exact' | 'close' | 'retry' | 'wrong';
  score: number;
  message: string;
};

export function judge(guess: string, title: string, aliases: string[] = []): Verdict {
  const candidates = [title, ...aliases];
  let best = 0;

  for (const c of candidates) {
    const n1 = normalize(guess);
    const n2 = normalize(c);
    if (!n1) continue;
    if (n1 === n2) return { ok: true, closeness: 'exact', score: 1, message: 'Perfect! 🎯' };

    const p1 = phonetic(guess);
    const p2 = phonetic(c);
    if (p1 && p1 === p2)
      return { ok: true, closeness: 'exact', score: 0.99, message: 'Perfect! 🎯' };

    if (n2.includes(n1) && n1.length >= Math.min(6, n2.length * 0.5)) best = Math.max(best, 0.95);

    best = Math.max(
      best,
      sim(n1, n2),
      tokenScore(guess, c),
      coverage(guess, c) * 0.96,
      p1 && p2 ? sim(p1, p2) : 0,
    );
  }

  if (best >= 0.82)
    return { ok: true, closeness: 'close', score: best, message: 'Sahi! Spelling thodi off thi 😄' };
  if (best >= 0.62)
    return { ok: false, closeness: 'retry', score: best, message: 'Bahut kareeb the! Ek aur try 🎧' };
  return { ok: false, closeness: 'wrong', score: best, message: 'Nahi yaar, ye galat hai.' };
}
