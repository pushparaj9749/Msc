/**
 * Fuzzy answer matcher ke real-world typo cases.
 * Chalao:  npm run test:guess
 */
import { judge } from '../src/lib/guess.ts';

const cases: Array<[string, string, boolean]> = [
  ['Kesariya', 'Kesariya', true],
  ['kesarya', 'Kesariya', true],
  ['kesariyaa', 'Kesariya', true],
  ['Kesariya Tera Ishq Hai', 'Kesariya', true],
  ['Arijith Singh - Kesariya', 'Kesariya', true],
  ['tum he ho', 'Tum Hi Ho', true],
  ['Tum Hi Ho (Official Video)', 'Tum Hi Ho', true],
  ['lutgay', 'Lut Gaye', true],
  ['apna bana le', 'Apna Bana Le', true],
  ['random nonsense xyz', 'Kesariya', false],
];

let pass = 0;
for (const [guess, answer, expected] of cases) {
  const v = judge(guess, answer);
  const ok = v.ok === expected;
  if (ok) pass++;
  console.log(
    `${ok ? '✅' : '❌'} "${guess}" → "${answer}"  [${v.closeness} ${v.score.toFixed(2)}]`,
  );
}
console.log(`\n${pass}/${cases.length} pass`);
process.exit(pass === cases.length ? 0 : 1);
