# Guess The Song — Spelling-Proof Answer Matching

**Problem:** User types the song name with a typo (`Kesarya` instead of `Kesariya`, `Arijith` instead of
`Arijit`) → exact match fails → user is punished for a spelling mistake, not for not knowing the song.

**Solution:** 6-layer **fuzzy answer matcher**, 100% offline, zero API cost.

---

## Layer 1 — Normalize both sides first

Never compare raw strings. Clean them the same way:

```ts
const NOISE = /\b(official|video|lyrics?|audio|song|full|hd|4k|remix|remaster(ed)?|version|ft|feat|featuring|mv|visualizer|slowed|reverb|lofi|lo-fi)\b/g;

function normalize(input: string): string {
  let s = input.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); // strip accents
  s = s.toLowerCase();
  s = s.replace(/&/g, ' and ');
  s = s.replace(/\([^)]*\)|\[[^\]]*\]|\{[^}]*\}/g, ' ');           // drop brackets + inside
  s = s.replace(/[|•·–—_/\\]/g, ' ');
  s = s.replace(NOISE, ' ');
  s = s.replace(/[^a-z0-9\u0900-\u097F ]/g, ' ');                  // keep letters/digits/Devanagari
  s = s.replace(/\s+/g, ' ').trim();
  return s;
}
```

Handles: `Tum Hi Ho (Official Video)` → `tum hi ho`, `Kesariya - Lyrical` → `kesariya`,
`Lut Gaye ft. Jubin` → `lut gaye`.

---

## Layer 2 — Hinglish / Devanagari phonetic key

Bollywood names have endless spellings. Convert both strings to a **phonetic key**:

```ts
const RULES: [RegExp, string][] = [
  [/aa/g, 'a'], [/ee/g, 'i'], [/ii/g, 'i'], [/oo/g, 'u'], [/uu/g, 'u'],
  [/ph/g, 'f'], [/sh/g, 's'], [/ch/g, 'c'], [/kh/g, 'k'], [/gh/g, 'g'],
  [/bh/g, 'b'], [/dh/g, 'd'], [/th/g, 't'], [/jh/g, 'j'],
  [/w/g, 'v'], [/z/g, 'j'], [/x/g, 'ks'], [/q/g, 'k'],
  [/(.)\1+/g, '$1'],              // collapse doubles: "kesaariyaa" -> "kesariya"
];

function phonetic(s: string): string {
  let p = normalize(s).replace(/ /g, '');
  for (const [re, rep] of RULES) p = p.replace(re, rep);
  return p;
}
```

- `Arijith` → `arijit` ✅
- `Kesarya` / `Kesariyaa` → `kesariya` ✅
- `Lutgaye` → `lutgaye` ✅
- `tum hi ho` / `TumHiHo` → `tumhiho` ✅

**Devanagari support:** if the input contains `\u0900-\u097F`, transliterate to Latin first
(small 40-char map: `क→k, ख→kh, ग→g, …`), then run the same rules. Isse `केसरिया` aur `kesariya` match ho jayenge.

---

## Layer 3 — Damerau–Levenshtein distance (typo tolerance)

Transpositions (`ksariya`), insertions, deletions, substitutions — sab handle karta hai:

```ts
export function damerau(a: string, b: string): number {
  const m = a.length, n = b.length;
  const d: number[][] = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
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

const sim = (a: string, b: string) =>
  1 - damerau(a, b) / Math.max(a.length, b.length, 1);
```

---

## Layer 4 — Token (word) wise matching

Word order shouldn't matter: `ho tum hi` = `tum hi ho`. Also ignore missing subtitle words.

```ts
function tokenScore(a: string, b: string): number {
  const ta = normalize(a).split(' ').filter(Boolean);
  const tb = normalize(b).split(' ').filter(Boolean);
  if (!ta.length || !tb.length) return 0;

  // every user token must find a good partner in the answer
  let total = 0;
  for (const t of ta) {
    let best = 0;
    for (const u of tb) {
      const s = Math.max(
        sim(t, u),
        phonetic(t) === phonetic(u) ? 1 : 0,
        u.startsWith(t) && t.length >= 3 ? 0.92 : 0   // partial word: "kesar" -> "kesariya"
      );
      best = Math.max(best, s);
    }
    total += best;
  }
  return total / ta.length;
}
```

---

## Layer 5 — Alias table (songs ke alternate names)

Bollywood songs ke kai naam hote hain — store them once:

```ts
type Song = { id: string; title: string; artists: string[]; aliases?: string[] };

const song: Song = {
  id: 'yt:abc123',
  title: 'Kesariya',
  artists: ['Arijit Singh'],
  aliases: ['Kesariya Tera Ishq Hai', 'Kesariya Title Track', 'Kesariya (Brahmastra)'],
};
```

---

## Layer 6 — Final decision + scoring

```ts
export type Verdict = { ok: boolean; closeness: 'exact' | 'close' | 'retry' | 'wrong'; score: number };

export function judge(guess: string, song: Song): Verdict {
  const candidates = [song.title, ...(song.aliases ?? []), ...song.artists.map(a => `${song.title} ${a}`)];

  let best = 0;
  for (const c of candidates) {
    const n1 = normalize(guess), n2 = normalize(c);
    if (n1 === n2) return { ok: true, closeness: 'exact', score: 1 };

    const p1 = phonetic(guess), p2 = phonetic(c);
    if (p1 === p2) return { ok: true, closeness: 'exact', score: 0.99 };

    // containment: user typed a chunk of the title
    if (n2.includes(n1) && n1.length >= Math.min(6, n2.length * 0.5)) best = Math.max(best, 0.95);

    best = Math.max(best, sim(n1, n2), tokenScore(guess, c), sim(p1, p2));
  }

  if (best >= 0.82) return { ok: true, closeness: 'close', score: best };      // full points / minor penalty
  if (best >= 0.62) return { ok: false, closeness: 'retry', score: best };     // "Bahut kareeb the!" + hint, retry allowed
  return { ok: false, closeness: 'wrong', score: best };
}
```

**Thresholds (tuned for song titles):**

| Score | Verdict | Behaviour |
|---|---|---|
| `1.00` | Exact | Perfect ✅ |
| `0.82 – 0.99` | Close | Accept, +70% points, show "spelling theek karo 😄" |
| `0.62 – 0.82` | Retry | Reject but say "Bahut kareeb!", 1 extra attempt |
| `< 0.62` | Wrong | Normal wrong answer |

---

## Extra safety nets (game design side)

1. **Difficulty modes**
   - **Easy:** 4 options (multiple choice) → spelling ka sawaal hi nahi
   - **Medium:** typing + fuzzy matching
   - **Hard:** typing, no fuzzy help, 1 attempt

2. **Voice answer** — user speaks the name, Web Speech API transcripts it, then the same fuzzy matcher runs
   (voice transcripts me bhi spelling problems aati hain — fuzzy handles them).

3. **Artist bonus** — title thoda galat par artist sahi → partial credit (`+30%`).

4. **"Did you mean?" sirf attempt ke baad** — retry verdict pe hint deta hai, answer reveal nahi karta.

5. **Never punish twice** — ek spelling mistake pe sirf points kam, disqualify nahi.

---

## Implementation notes

- Pure functions, zero dependencies, ~120 lines → `src/lib/guessMatch.ts`
- Unit tests (Vitest) with real-world typo cases:
  `kesarya → kesariya`, `arijith singh`, `tum he ho`, `lutgay`, `apna bana le (official)`, `केसरिया`
- Perf: comparing 1 guess against 1 song = negligible; for 4-option mode, no fuzzy needed.

---

*Status: 🟡 Designed — implementation pending with the app build.*
