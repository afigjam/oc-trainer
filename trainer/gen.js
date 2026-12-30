// Generated question families. Every answer is computed, never typed by hand.
// Each generator returns {stem, figure, options, answer, methods, trap, targetSeconds, skill, tier, gen}
(function (root) {
const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const uniq = a => [...new Set(a)];
const TIERS = ['warm', 'test', 'hard', 'stretch'];
const lvl = t => Math.max(0, TIERS.indexOf(t));

// Build a 5-option numeric question in ascending order from a correct value and distractors.
function numOptions(correct, distractors, fmt = x => String(x), n = 5) {
  const rd = v => Math.round(v * 100) / 100; correct = rd(correct);
  let vals = uniq([correct, ...distractors.map(rd).filter(v => v !== correct && v > 0 && Number.isFinite(v))]);
  let step = Math.max(1, Math.round(Math.abs(correct) * 0.1)), k = 1;
  if (correct < 10 && !Number.isInteger(correct)) step = Math.max(0.1, rd(correct * 0.1));
  while (vals.length < n) { const c = rd(correct + (k % 2 ? 1 : -1) * step * Math.ceil(k / 2)); if (c > 0 && !vals.includes(c)) vals.push(c); k++; }
  vals = [correct, ...shuffle(vals.slice(1)).slice(0, n - 1)].sort((a, b) => a - b);
  return { options: vals.map(fmt), answer: vals.indexOf(correct) };
}
function svgOptions(correctSvg, otherSvgs) {
  const all = shuffle([correctSvg, ...otherSvgs]);
  return { options: all.map(s => ({ svg: s })), answer: all.indexOf(correctSvg) };
}

/* ---------------- mental arithmetic (typed answers) ---------------- */
// returns {q, a, hint, technique}; money: an answer in dollars; say: the full sentence shown after a wrong answer
const nz = (a, b) => { let n; do n = R(a, b); while (n % 10 === 0); return n; }; // never ends in 0
const n5 = (a, b) => { let n; do n = R(a, b); while (n % 5 === 0); return n; }; // not a multiple of 5
const gcd = (a, b) => b ? gcd(b, a % b) : a, p2 = n => String(n).padStart(2, '0'), clock = t => `${(Math.floor(t / 60) + 11) % 12 + 1}:${p2(t % 60)}`;
const mins = n => `${n} minute${n === 1 ? '' : 's'}`, ORD = { 4: 'quarter', 5: 'fifth', 6: 'sixth', 7: 'seventh', 8: 'eighth', 9: 'ninth', 12: 'twelfth' };
const MENTAL = {
  bonds100: () => { const a = R(11, 89); return { q: `${a} + ? = 100`, a: 100 - a, technique: 'Bonds to 100', hint: `Count up to the next ten, then to 100.` }; },
  bonds1000: () => { const a = R(11, 99) * 10 + pick([0, 5]); return { q: `${a} + ? = 1000`, a: 1000 - a, technique: 'Bonds to 1000', hint: 'Make the next hundred, then 1000.' }; },
  tables: () => { const a = R(2, 12), b = R(2, 12); return { q: `${a} × ${b}`, a: a * b, technique: 'Times tables' }; },
  division: () => { const a = R(2, 12), b = R(2, 12); return { q: `${a * b} ÷ ${a}`, a: b, technique: 'Division facts', hint: `Which number times ${a} makes ${a * b}?` }; },
  double: () => { const a = R(13, 249); return { q: `Double ${a}`, a: 2 * a, technique: 'Doubling', hint: 'Double the hundreds, tens and ones, then add.' }; },
  halve: () => { const a = R(12, 249) * 2; return { q: `Half of ${a}`, a: a / 2, technique: 'Halving', hint: 'Split it into parts that halve easily.' }; },
  compAdd: () => { const a = nz(123, 780), b = R(2, 29) * 10 - R(1, 3); return { q: `${a} + ${b}`, a: a + b, technique: 'Compensation', hint: `Add ${Math.ceil(b / 10) * 10}, then take away the extra ${Math.ceil(b / 10) * 10 - b}.` }; },
  compSub: () => { const a = nz(321, 950), b = R(2, 29) * 10 - R(1, 3); return { q: `${a} − ${b}`, a: a - b, technique: 'Compensation', hint: `Take away the round number, then add back the extra.` }; },
  countUp: () => { const b = nz(123, 499), a = b + nz(151, 480); return { q: `${a} − ${b}`, a: a - b, technique: 'Count up (difference)', hint: `Count up from ${b} to ${a}: to the next hundred first.` }; },
  constDiff: () => { const b = R(4, 39) * 10 - R(1, 2), a = nz(b + 50, b + 600); return { q: `${a} − ${b}`, a: a - b, technique: 'Same difference', hint: `Add 1 (or 2) to both numbers so the second is round: the gap stays the same.` }; },
  times10: () => { const a = R(3, 950), m = pick([10, 100]); return Math.random() < 0.5 ? { q: `${a} × ${m}`, a: a * m, technique: '× 10, × 100' } : { q: `${a * m} ÷ ${m}`, a, technique: '÷ 10, ÷ 100' }; },
  split: () => { const a = R(12, 98), b = R(3, 9); return { q: `${a} × ${b}`, a: a * b, technique: 'Split a factor', hint: `${Math.floor(a / 10) * 10} × ${b} + ${a % 10} × ${b}` }; },
  near100: () => { const a = R(1, 6) * 100 + pick([-3, -2, -1, 1, 2, 3]), b = R(3, 9); return { q: `${a} × ${b}`, a: a * b, technique: 'Split a factor', hint: `Use ${Math.round(a / 100) * 100} × ${b}, then adjust.` }; },
  times5: () => { const a = R(14, 188) * 2; return { q: `${a} × 5`, a: a * 5, technique: '× 5 = × 10 then halve' }; },
  times25: () => { const a = R(4, 36) * 4; return { q: `${a} × 25`, a: a * 25, technique: '× 25 = × 100 then ÷ 4' }; },
  doubleHalve: () => { const a = pick([12, 14, 16, 18, 22, 24, 28, 32]), b = pick([15, 25, 35, 45, 50]); return { q: `${a} × ${b}`, a: a * b, technique: 'Double one, halve the other', hint: `${a / 2} × ${b * 2}` }; },
  change: () => { const note = pick([5, 10, 20, 50]), c = R(105, note * 100 - 5); const cost = (Math.round(c / 5) * 5) / 100; return { q: `Change from $${note} for $${cost.toFixed(2)}`, a: (note - cost).toFixed(2), money: true, technique: 'Count up for change', hint: 'Count up to the next dollar, then to the note.' }; },
  timeBridge: () => { const h = R(1, 11), m = pick([5, 10, 15, 20, 25, 35, 40, 45, 50, 55]), add = R(Math.max(25, 61 - m), 170); const t = h * 60 + m + add; const hh = ((Math.floor(t / 60) - 1) % 12) + 1, mm = t % 60; return { q: `${h}:${String(m).padStart(2, '0')} plus ${add} minutes. What is the time? (type like 3:45)`, a: `${hh}:${String(mm).padStart(2, '0')}`, technique: 'Bridge through the hour', hint: `${60 - m} minutes gets you to ${h % 12 + 1}:00.` }; },
  minsToHours: () => { const m = R(65, 590); return { q: `${m} minutes = ? hours and ? minutes (type like 2 15)`, a: `${Math.floor(m / 60)} ${m % 60}`, say: `${m} minutes = ${Math.floor(m / 60)} h ${m % 60} min`, technique: 'Minutes to hours', hint: 'Take out the 60s first.' }; },
  fracOf: () => { const d = pick([2, 3, 4, 5, 6, 8, 10]), n = R(1, d - 1), k = R(4, 15) * d; return { q: `${n}/${d} of ${k}`, a: k / d * n, technique: 'Fraction of a number', hint: `Divide by ${d}, then multiply by ${n}.` }; },
  convert: () => { const t = pick([['kg', 'g', 1000], ['L', 'mL', 1000], ['m', 'cm', 100], ['cm', 'mm', 10], ['km', 'm', 1000]]); const v = pick([0.5, 1.5, 2.5, 3, 0.25, 0.75, 1.2, 2.4, 4]); return { q: `${v} ${t[0]} = ? ${t[1]}`, a: +(v * t[2]).toFixed(3), technique: 'Unit conversion' }; },
  missing: () => { const a = R(12, 95), b = R(5, 60), op = pick(['+', '−']); return op === '+' ? { q: `? + ${b} = ${a + b}`, a, technique: 'Inverse operations' } : { q: `${a + b} − ? = ${a}`, a: b, technique: 'Inverse operations' }; },
  countFrac: () => { const d = pick([2, 3, 4]), w = R(1, 4), n = R(1, d - 1); return { q: `How many ${d === 2 ? 'halves' : d === 3 ? 'thirds' : 'quarters'} are in ${w} and ${n}/${d}?`, a: w * d + n, technique: 'Mixed numbers' }; },
  /* test-hard (30/12/2026): no giveaway numbers, nothing ending in 0 */
  splitBig: () => { let a; do a = nz(112, 489); while (a % 100 < 4 || a % 100 > 96); const b = pick([3, 4, 6, 7, 8, 9]); return { q: `${a} × ${b}`, a: a * b, technique: 'Three digits × one digit', hint: `${Math.floor(a / 100) * 100} × ${b}, then ${a % 100} × ${b}, and add.` }; },
  near10: () => { const a = nz(12, 27), t = R(2, 5) * 10, b = t + pick([-1, 1]); return { q: `${a} × ${b}`, a: a * b, technique: 'Near a ten', hint: `${a} × ${t} = ${a * t}, then ${b < t ? 'take away' : 'add'} ${a}.` }; },
  divBig: () => { const d = pick([3, 4, 6, 7, 8, 9]), n = nz(23, 98), t = Math.floor(n / 10) * 10; return { q: `${d * n} ÷ ${d}`, a: n, technique: 'Division past the tables', hint: `${t} × ${d} = ${t * d}, which leaves ${d * n - t * d}.` }; },
  subZeros: () => { const a = R(1, 6) * 1000 + R(0, 6), b = R(23, 88) * 10 + R(a % 10 + 1, 7); return { q: `${a} − ${b}`, a: a - b, technique: 'Take away across zeros', hint: `Count up from ${b} to ${Math.ceil(b / 100) * 100}, then to ${a}.` }; },
  addThree: () => { const t = pick([100, 150, 200]), v = nz(t / 2 + 3, t / 2 + 36), z = nz(46, 289), [x, y] = shuffle([v, t - v]); return { q: `${x} + ${z} + ${y}`, a: t + z, technique: 'Add three numbers', hint: `Look for a pair first: ${x} + ${y} = ${t}.` }; },
  times25any: () => { let a; do a = nz(13, 59); while (a % 4 === 0); return { q: `${a} × 25`, a: a * 25, technique: '× 25, any number', hint: `${a} × 100 = ${a * 100}. Halve it, then halve again.` }; },
  times15: () => { const a = nz(13, 48); return { q: `${a} × 15`, a: a * 15, technique: '× 15', hint: `${a} × 10 = ${a * 10}, then add half of that.` }; },
  doubleHalve2: () => { let a; do a = R(7, 24) * 2; while (a % 10 === 0); const b = pick([35, 45, 55, 65, 75]); return { q: `${a} × ${b}`, a: a * b, technique: 'Double and halve, bigger', hint: `${a / 2} × ${b * 2}` }; },
  changeBig: () => { const note = pick([20, 50, 100]); let c; do c = R(note * 6, note * 19) * 5; while (c % 50 === 0); return { q: `Change from $${note} for $${(c / 100).toFixed(2)}`, a: (note - c / 100).toFixed(2), money: true, technique: 'Change from big notes', hint: 'Count up to the next dollar, then to the note.' }; },
  timeAny: () => { const h = R(1, 11), m = n5(14, 59), add = n5(62 - m > 36 ? 62 - m : 36, 190), t = h * 60 + m + add; return { q: `${h}:${p2(m)} plus ${add} minutes. What is the time? (type like 3:45)`, a: clock(t), technique: 'Time, any minutes', hint: `${mins(60 - m)} gets you to ${h % 12 + 1}:00.` }; },
  timeGap: () => { let s, g; do { s = R(7 * 60, 12 * 60 - 1); g = R(75, 330); } while (g % 60 === 0 || s % 60 === 0 || (s + g) % 60 >= s % 60); const e = s + g, w = t => `${clock(t)} ${t < 720 ? 'am' : 'pm'}`; return { q: `How long from ${w(s)} to ${w(e)}? (hours and minutes, type like 2 15)`, a: `${Math.floor(g / 60)} ${g % 60}`, say: `${w(s)} to ${w(e)} is ${Math.floor(g / 60)} h ${g % 60} min`, technique: 'How long between times', hint: `${mins(60 - s % 60)} gets you to the next hour. Count on from there.` }; },
  fracBig: () => { const d = pick([5, 6, 7, 8, 9, 12]); let n; do n = R(2, d - 1); while (gcd(n, d) > 1); const u = nz(12, 24); return { q: `${n}/${d} of ${d * u}`, a: n * u, technique: 'Fraction of a bigger number', hint: `One ${ORD[d]} is ${u}. Then × ${n}.` }; },
  missingBig: () => { const k = R(1, 4), d = pick([3, 4, 6, 7, 8, 9]), t = 'Missing number'; if (k === 1) { const n = nz(23, 89); return { q: `? × ${d} = ${n * d}`, a: n, technique: t, hint: `${n * d} ÷ ${d}` }; } if (k === 2) { const n = nz(23, 89); return { q: `? ÷ ${d} = ${n}`, a: n * d, technique: t, hint: `${n} × ${d}` }; } let x, y; do { x = nz(143, 489); y = nz(156, 489); } while (x % 10 + y % 10 < 11); return k === 3 ? { q: `? − ${x} = ${y}`, a: x + y, technique: t, hint: `${y} + ${x}` } : { q: `${x + y} − ? = ${y}`, a: x, technique: t, hint: `${x + y} − ${y}` }; },
  countFrac2: () => { const d = pick([5, 6, 7, 8, 9, 12]), w = R(4, 12), n = R(1, d - 1); return { q: `How many ${ORD[d]}s are in ${w} and ${n}/${d}?`, a: w * d + n, technique: 'Mixed numbers, bigger', hint: `${w} × ${d}, then add ${n}.` }; },
  convertBig: () => { const [U, u, k] = pick([['kg', 'g', 1000], ['L', 'mL', 1000], ['km', 'm', 1000], ['m', 'cm', 100]]); let s; do s = k === 100 ? R(103, 1299) : pick([nz(21, 97), R(201, 989) * 5, R(103, 989) * 10]); while (s % 10 === 0 && s % 100 === 0); const v = +(s / k).toFixed(3); return Math.random() < 0.5 ? { q: `${v} ${U} = ? ${u}`, a: s, technique: 'Units with decimals', hint: `1 ${U} = ${k} ${u}, so multiply by ${k}.` } : { q: `${s} ${u} = ? ${U}`, a: v, technique: 'Units with decimals', hint: `${k} ${u} = 1 ${U}, so divide by ${k}.` }; },
  /* stretch (30/12/2026): two steps, or bigger numbers */
  twoStep: () => { const k = R(1, 3), c = pick([3, 4, 6, 7, 8, 9]), t = 'Two steps'; if (k === 1) { const x = nz(23, 78), y = nz(14, 59); return { q: `(${x} + ${y}) × ${c}`, a: (x + y) * c, technique: t, hint: `${x} + ${y} = ${x + y} first.` }; } if (k === 2) { const y = nz(14, 58), x = y + nz(13, 48); return { q: `(${x} − ${y}) × ${c}`, a: (x - y) * c, technique: t, hint: `${x} − ${y} = ${x - y} first.` }; } const x = nz(13, 48), z = nz(17, 89), up = x * c <= z || Math.random() < 0.5; return { q: `(${x} × ${c}) ${up ? '+' : '−'} ${z}`, a: up ? x * c + z : x * c - z, technique: t, hint: `${x} × ${c} = ${x * c} first.` }; },
  times2d: () => { const x = nz(13, 38), y = nz(12, 28), t = Math.floor(y / 10) * 10; return { q: `${x} × ${y}`, a: x * y, technique: 'Two digits × two digits', hint: `${x} × ${t} = ${x * t}, then ${x} × ${y % 10} = ${x * (y % 10)}, and add.` }; },
  divRem: () => { const d = pick([3, 4, 6, 7, 8, 9]), n = nz(17, 89), r = R(1, d - 1); return { q: `${d * n + r} ÷ ${d} = ? remainder ? (type like 23 5)`, a: `${n} ${r}`, say: `${d * n + r} ÷ ${d} = ${n} remainder ${r}`, technique: 'Division with a remainder', hint: `${n} × ${d} = ${n * d}.` }; },
  addFour: () => { let x, y; do { x = nz(1236, 6879); y = nz(1147, 2989); } while (x % 10 + y % 10 < 11 || Math.floor(x / 10) % 10 + Math.floor(y / 10) % 10 < 9); return { q: `${x} + ${y}`, a: x + y, technique: 'Four-digit adding', hint: 'Add the thousands and hundreds first, then the rest.' }; },
  subFour: () => { let x, y; do { x = nz(4112, 9489); y = nz(1236, 3989); } while (x % 10 >= y % 10 || Math.floor(x / 10) % 10 >= Math.floor(y / 10) % 10); return { q: `${x} − ${y}`, a: x - y, technique: 'Four-digit taking away', hint: `Count up from ${y} to ${Math.ceil(y / 1000) * 1000}, then to ${x}.` }; },
  changeTwo: () => { const note = pick([20, 50]), lim = note * 9; let x, y; do { x = R(note * 3, lim) * 5; y = R(note * 3, lim) * 5; } while (x % 50 === 0 || y % 50 === 0); const m = c => '$' + (c / 100).toFixed(2); return { q: `Two things cost ${m(x)} and ${m(y)}. Change from $${note}?`, a: (note - (x + y) / 100).toFixed(2), money: true, technique: 'Change for two things', hint: `They cost ${m(x + y)} together.` }; },
  fracWhole: () => { const d = pick([4, 5, 6, 7, 8, 9]); let n; do n = R(2, d - 1); while (gcd(n, d) > 1); const u = R(6, 19); return { q: `${n}/${d} of a number is ${n * u}. What is the number?`, a: d * u, technique: 'Find the whole', hint: `${n * u} ÷ ${n} = ${u} is one ${ORD[d]}. Then × ${d}.` }; },
  mixUnits: () => { const [U, u] = pick([['kg', 'g'], ['L', 'mL'], ['km', 'm']]), x = nz(12, 49) * 100 + pick([0, 0, 50]), y = n5(27, 97) * 5, up = Math.random() < 0.5; return { q: `${x / 1000} ${U} ${up ? '+' : '−'} ${y} ${u} = ? ${u}`, a: up ? x + y : x - y, technique: 'Mixed units', hint: `${x / 1000} ${U} = ${x} ${u}.` }; },
  unitCost: () => { const n = R(3, 8), c = n5(7, 39) * 5; let m; do m = R(2, 11); while (m === n || m === 10); const f = v => '$' + (v / 100).toFixed(2); return { q: `${n} pens cost ${f(n * c)}. What do ${m} pens cost?`, a: (m * c / 100).toFixed(2), money: true, technique: 'Cost of one first', hint: `One pen costs ${f(c)}.` }; },
  divThree: () => { const d = pick([3, 4, 6, 7, 8, 9]), n = nz(112, 389); return { q: `${d * n} ÷ ${d}`, a: n, technique: 'Three-digit answers', hint: `Start with ${Math.floor(n / 100) * 100} × ${d} = ${Math.floor(n / 100) * 100 * d}.` }; },
};
const MENTAL_SETS = {
  warm: ['bonds100', 'tables', 'division', 'double', 'halve', 'times10', 'missing'],
  test: ['bonds1000', 'compAdd', 'compSub', 'countUp', 'constDiff', 'split', 'near100', 'times5', 'times25', 'doubleHalve', 'change', 'fracOf', 'countFrac', 'convert', 'timeBridge', 'minsToHours'],
  hard: ['splitBig', 'near10', 'divBig', 'subZeros', 'addThree', 'times25any', 'times15', 'doubleHalve2', 'changeBig', 'timeAny', 'timeGap', 'fracBig', 'missingBig', 'countFrac2', 'convertBig'],
  stretch: ['twoStep', 'times2d', 'divRem', 'addFour', 'subFour', 'changeTwo', 'fracWhole', 'mixUnits', 'unitCost', 'divThree']
};
// Kinds are dealt like a pack of cards: each one comes up once before any comes round again.
// A whole number just beside a hundred (98, 99, 101, 102, 199...) is a giveaway: never on test-hard or stretch.
const NEAR100 = /(?:^|[^\d.:$])\d{0,2}(?:9[89]|0[12])(?![\d.:])/;
const packs = {};
function deal(level) {
  const p = packs[level] || (packs[level] = { left: [], last: null });
  if (!p.left.length) { p.left = shuffle(MENTAL_SETS[level]); if (p.left[p.left.length - 1] === p.last) p.left.reverse(); }
  return (p.last = p.left.pop());
}
function mental(level = 'test', type) { const t = type || deal(MENTAL_SETS[level] ? level : 'test'); let m, k = 0; do m = MENTAL[t](); while (!type && (level === 'hard' || level === 'stretch') && t !== 'subZeros' && NEAR100.test(m.q) && ++k < 50); m.type = t; return m; }

/* ---------------- cube stacks (isometric) ---------------- */
// heights[r][c], r = 0 is the back row. Heights never decrease towards the back so every column top is visible.
function stackHeights(rows, cols, maxH, minCubes) {
  for (let tries = 0; tries < 200; tries++) {
    const h = [];
    for (let r = 0; r < rows; r++) { h.push([]); for (let c = 0; c < cols; c++) { const back = r ? h[r - 1][c] : maxH; h[r].push(r ? R(0, back) : R(1, maxH)); } }
    const total = h.flat().reduce((a, b) => a + b, 0);
    if (total >= minCubes && h[rows - 1].some(x => x > 0) && h.every(row => row.some(x => x > 0)) && allTopsVisible(h)) return h;
  }
  return pick([[[2, 1], [1, 1]], [[2, 2], [1, 0]], [[1, 2], [1, 1]], [[2, 1], [0, 1]]]); // all fully visible
}
/* Every stack's top must be clearly visible in the drawing. A taller stack diagonally in front (one row nearer, one column
   right) can hide a whole stack; then the count, front view and top view would depend on cubes he can't see.
   Checked by sending rays from points on each top face towards the viewer (direction (1,1,1) in column/row/height). */
function topVisibility(h, r, c) {
  const rows = h.length, cols = h[0].length, H = h[r][c], filled = (x, y, z) => x >= 0 && y >= 0 && x < cols && y < rows && z >= 0 && z < h[Math.floor(y)][Math.floor(x)];
  let seen = 0, n = 0;
  for (let u = 0.1; u < 1; u += 0.2) for (let v = 0.1; v < 1; v += 0.2) {
    n++; let hit = false;
    for (let t = 0.02; t < rows + cols + 6 && !hit; t += 0.02) if (filled(c + u + t, r + v + t, H + t)) hit = true;
    if (!hit) seen++;
  }
  return seen / n;
}
function allTopsVisible(h) { return h.every((row, r) => row.every((x, c) => !x || topVisibility(h, r, c) >= 0.6)); }
function isoSVG(h, s = 30) {
  const rows = h.length, cols = h[0].length, maxH = Math.max(...h.flat());
  const ox = rows * s * 0.866 + 6, oy = maxH * s + 6;
  const P = (x, y, z) => [ox + (x - y) * s * 0.866, oy + (x + y) * s * 0.5 - z * s];
  const faces = [];
  // draw order: back to front (y = row index from back, x = column), bottom to top
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) for (let z = 0; z < h[r][c]; z++) {
    const x = c, y = r;
    const top = [P(x, y, z + 1), P(x + 1, y, z + 1), P(x + 1, y + 1, z + 1), P(x, y + 1, z + 1)];
    const left = [P(x, y + 1, z), P(x + 1, y + 1, z), P(x + 1, y + 1, z + 1), P(x, y + 1, z + 1)];
    const right = [P(x + 1, y, z), P(x + 1, y + 1, z), P(x + 1, y + 1, z + 1), P(x + 1, y, z + 1)];
    faces.push([r + c + z, [[top, '#e8eef9'], [left, '#9fb4d9'], [right, '#c6d4ee']]]);
  }
  faces.sort((a, b) => a[0] - b[0]);
  const poly = (pts, f) => `<polygon points="${pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="${f}" stroke="#222" stroke-width="1.2" stroke-linejoin="round"/>`;
  const W = (rows + cols) * s * 0.866 + 12, H = (rows + cols) * s * 0.5 + maxH * s + 12;
  return `<svg viewBox="0 0 ${W.toFixed(0)} ${(H + 14).toFixed(0)}" width="${Math.min(340, W).toFixed(0)}" xmlns="http://www.w3.org/2000/svg">${faces.map(f => f[1].map(([p, c]) => poly(p, c)).join('')).join('')}<text x="2" y="${(H + 10).toFixed(0)}" font-size="12" font-family="sans-serif" fill="#444">front ↗</text></svg>`;
}
function gridSVG(cells, rows, cols, s = 18, fill = '#c6d4ee') {
  let out = `<svg viewBox="0 0 ${cols * s + 2} ${rows * s + 2}" width="${cols * s + 2}" xmlns="http://www.w3.org/2000/svg">`;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out += `<rect x="${c * s + 1}" y="${r * s + 1}" width="${s}" height="${s}" fill="${cells[r][c] ? fill : 'none'}" stroke="${cells[r][c] ? '#222' : '#ccc'}" stroke-width="1"/>`;
  return out + '</svg>';
}
function frontView(h) { const cols = h[0].length, maxH = Math.max(...h.flat()); const col = c => Math.max(...h.map(r => r[c])); const cells = []; for (let z = maxH - 1; z >= 0; z--) { cells.push([]); for (let c = 0; c < cols; c++) cells[cells.length - 1].push(col(c) > z); } return cells; }
function cubeStack(tier = 'test') {
  const L = lvl(tier), rows = [2, 3, 3, 3][L], cols = [2, 3, 3, 4][L], maxH = [2, 3, 3, 4][L];
  const h = stackHeights(rows, cols, maxH, [3, 6, 8, 10][L]);
  const total = h.flat().reduce((a, b) => a + b, 0), fig = isoSVG(h), data = { h }; // layout kept so a reported question can be rebuilt
  const kind = pick(L === 0 ? ['count', 'count', 'top'] : L === 1 ? ['count', 'top', 'front', 'complete'] : ['count', 'front', 'complete', 'complete']);
  const note = 'All the cubes are the same size. Every cube sits on the table or on another cube, with no gaps hidden at the back.';
  if (kind === 'count') {
    const cols2 = h[0].length, visibleOnly = h.flat().filter(x => x > 0).length;
    const { options, answer } = numOptions(total, [visibleOnly, total + h.length, total - rows, total + 2]);
    return { skill: 'G3', tier, gen: 'cubes-count', data, stem: `How many cubes are in this stack?\n${note}`, figure: fig, options, answer, targetSeconds: 45 + 15 * L,
      methods: [{ name: 'Count each column', steps: [`Look down on each column and count how tall it is: ${h.map(r => r.join(' + ')).join(' + ')}.`, `Add the columns: ${total}.`] }, { name: 'Count by layers', steps: [`Bottom layer: ${h.flat().filter(x => x >= 1).length} cubes.`, ...[2, 3, 4].filter(z => z <= Math.max(...h.flat())).map(z => `Layer ${z}: ${h.flat().filter(x => x >= z).length} cubes.`), `Total ${total}.`] }],
      trap: `${visibleOnly} is the number of tops you can see. Remember the cubes underneath.` };
  }
  if (kind === 'top' || kind === 'front') {
    const rows2 = h.length, cols2 = h[0].length;
    const correctCells = kind === 'top' ? h.map(r => r.map(x => x > 0)) : frontView(h);
    const correct = gridSVG(correctCells, correctCells.length, cols2);
    const wrong = [];
    const flipLR = correctCells.map(r => r.slice().reverse());
    if (JSON.stringify(flipLR) !== JSON.stringify(correctCells)) wrong.push(gridSVG(flipLR, correctCells.length, cols2));
    const other = kind === 'top' ? frontView(h) : h.map(r => r.map(x => x > 0));
    if (JSON.stringify(other) !== JSON.stringify(correctCells)) wrong.push(gridSVG(other, other.length, other[0].length));
    const toggled = [];
    while (wrong.length < 3) { const m = correctCells.map(r => r.slice()); const rr = R(0, m.length - 1), cc = R(0, cols2 - 1); m[rr][cc] = !m[rr][cc]; const sv = gridSVG(m, m.length, cols2); if (!m.flat().some(Boolean) || sv === correct || wrong.includes(sv)) continue; wrong.push(sv); toggled.push([sv, m]); }
    const { options, answer } = svgOptions(correct, wrong.slice(0, 3));
    const cellsOf = new Map([[gridSVG(other, other.length, other[0].length), other], [gridSVG(flipLR, correctCells.length, cols2), flipLR], ...toggled, [correct, correctCells]]);
    data.options = options.map(o => (cellsOf.get(o.svg) || []).map(r => r.map(x => (x ? 1 : 0)).join(''))); // each option's grid, top row first
    return { skill: 'G3', tier, gen: 'cubes-' + kind, data, stem: `Which picture shows the ${kind === 'top' ? 'view from directly above (the top view), with the front at the bottom' : 'view from the front'}?\nThe front is the side with the darker faces.\n${note}`, figure: fig, options, answer, targetSeconds: 50 + 15 * L,
      methods: kind === 'top' ? [{ name: 'Look down', steps: ['From above you see one square for every column that has at least one cube, however tall it is.', 'Match the pattern of columns, row by row from the back.'] }] : [{ name: 'Tallest in each line', steps: ['From the front, each column of the picture shows the tallest stack in that line going back.', `Tallest in each line from left to right: ${h[0].map((_, c) => Math.max(...h.map(r => r[c]))).join(', ')}.`] }],
      trap: 'One option is the mirror image. Check which side is left.' };
  }
  const W = h[0].length, D = h.length, Hh = Math.max(...h.flat()), box = W * D * Hh;
  const { options, answer } = numOptions(box - total, [box, total, W * D * (Hh + 1) - total, box - total + W]);
  return { skill: 'G3', tier, gen: 'cubes-complete', data, stem: `How many more cubes are needed to fill this stack up into a solid box ${W} cubes wide, ${D} cubes deep and ${Hh} cubes tall?\n${note}`, figure: fig, options, answer, targetSeconds: 70 + 15 * L,
    methods: [{ name: 'Box minus what is there', steps: [`A full box holds ${W} × ${D} × ${Hh} = ${box} cubes.`, `The stack has ${total}.`, `${box} − ${total} = ${box - total}.`] }, { name: 'Count the gaps in each column', steps: [`Each column needs ${Hh} cubes. Missing: ${h.map(r => r.map(x => Hh - x).join(' + ')).join(' + ')} = ${box - total}.`] }],
    trap: `${total} is how many are already there, not how many more are needed.` };
}

/* ---------------- scales ---------------- */
function scaleSVG(maxV, major, minorPerMajor, value, unit) {
  const W = 340, x0 = 20, x1 = 300, y = 40, px = v => x0 + (x1 - x0) * v / maxV;
  let s = `<svg viewBox="0 0 ${W} 80" width="${W}" xmlns="http://www.w3.org/2000/svg"><line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" stroke="#222" stroke-width="2"/>`;
  const step = major / minorPerMajor;
  for (let v = 0; v <= maxV + 1e-9; v += step) { const isMaj = Math.abs(v / major - Math.round(v / major)) < 1e-9; s += `<line x1="${px(v)}" y1="${y}" x2="${px(v)}" y2="${y - (isMaj ? 14 : 7)}" stroke="#222" stroke-width="${isMaj ? 2 : 1}"/>`; if (isMaj) s += `<text x="${px(v)}" y="${y + 18}" font-size="12" text-anchor="middle" font-family="sans-serif">${+v.toFixed(2)}</text>`; }
  s += `<path d="M${px(value)} ${y - 18} l-6 -12 h12 z" fill="#d62839"/><text x="${x1 + 16}" y="${y + 18}" font-size="12" font-family="sans-serif">${unit}</text></svg>`;
  return s;
}
function scale(tier = 'test') {
  const L = lvl(tier);
  const cfg = pick([[100, 20, 4], [50, 10, 5], [1000, 200, 4], [500, 100, 5], [60, 20, 4], [300, 100, 4], [20, 5, 5], [2, 0.5, 5], [1000, 250, 5]].filter((_, i) => L < 2 ? i < 6 : true));
  const [maxV, major, minor] = cfg, step = major / minor;
  const k = R(1, Math.round(maxV / step) - 1); const value = +(k * step).toFixed(2);
  if (Math.abs(value / major - Math.round(value / major)) < 1e-9 && L > 0) return scale(tier);
  const unit = maxV <= 2 ? pick(['L', 'kg', 'm']) : maxV <= 100 ? pick(['mL', 'g', 'cm', '°C']) : pick(['mL', 'g']);
  const fmt = x => `${+x.toFixed(2)} ${unit}`;
  const wrong1 = +(Math.floor(value / major) * major + (k % minor) * 1).toFixed(2); // each small step counted as 1
  const wrong2 = +(Math.floor(value / major) * major + (k % minor) * (major / 10)).toFixed(2); // each small step as a tenth
  const { options, answer } = numOptions(value, [wrong1, wrong2, value + step, value - step], fmt);
  return { skill: 'U1', tier, gen: 'scale', stem: 'What value is the red arrow pointing to?', figure: scaleSVG(maxV, major, minor, value, unit), options, answer, targetSeconds: 35 + 10 * L,
    methods: [{ name: 'Find the value of one small step', steps: [`Between two numbered marks there are ${minor} small steps.`, `${major} ÷ ${minor} = ${+step.toFixed(2)} per step.`, `The arrow is ${(k % minor)} steps past ${Math.floor(value / major) * major}, so ${Math.floor(value / major) * major} + ${(k % minor)} × ${+step.toFixed(2)} = ${value}.`] }],
    trap: `${fmt(wrong1)} is what you get if you think each small step is worth 1.` };
}

/* ---------------- grid area and perimeter ---------------- */
function polyomino(n, maxW) {
  for (let t = 0; t < 100; t++) {
    const set = new Set(['0,0']), cells = [[0, 0]];
    while (cells.length < n) { const [r, c] = pick(cells); const [dr, dc] = pick([[1, 0], [-1, 0], [0, 1], [0, -1]]); const k = (r + dr) + ',' + (c + dc); if (!set.has(k)) { set.add(k); cells.push([r + dr, c + dc]); } }
    const minR = Math.min(...cells.map(x => x[0])), minC = Math.min(...cells.map(x => x[1]));
    const norm = cells.map(([r, c]) => [r - minR, c - minC]); const H = Math.max(...norm.map(x => x[0])) + 1, W = Math.max(...norm.map(x => x[1])) + 1;
    if (W > maxW || H > maxW) continue;
    const g = Array.from({ length: H }, () => Array(W).fill(false)); norm.forEach(([r, c]) => g[r][c] = true);
    // reject holes
    const seen = new Set(), stack = []; for (let r = -1; r <= H; r++) for (let c = -1; c <= W; c++) if (r < 0 || c < 0 || r >= H || c >= W) { stack.push([r, c]); seen.add(r + ',' + c); }
    while (stack.length) { const [r, c] = stack.pop(); for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const rr = r + dr, cc = c + dc; if (rr < -1 || cc < -1 || rr > H || cc > W || seen.has(rr + ',' + cc)) continue; if (rr >= 0 && cc >= 0 && rr < H && cc < W && g[rr][cc]) continue; seen.add(rr + ',' + cc); stack.push([rr, cc]); } }
    let holes = false; for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (!g[r][c] && !seen.has(r + ',' + c)) holes = true;
    if (!holes) return g;
  }
  return [[true, true], [true, false]];
}
function perimeter(g) { let p = 0; const H = g.length, W = g[0].length; for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (g[r][c]) for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const rr = r + dr, cc = c + dc; if (rr < 0 || cc < 0 || rr >= H || cc >= W || !g[rr][cc]) p++; } return p; }
function gridShape(tier = 'test') {
  const L = lvl(tier), n = [5, 8, 11, 14][L], g = polyomino(n, [4, 5, 6, 6][L]);
  const area = g.flat().filter(Boolean).length, per = perimeter(g), side = pick(L < 2 ? [1, 1, 2] : [2, 3, 5]);
  const unit = side === 1 ? 'cm' : 'm', ask = pick(['area', 'perimeter', 'perimeter']);
  const fig = gridSVG(g, g.length, g[0].length, 22);
  const sideTxt = `Each small square is ${side} ${unit} by ${side} ${unit}.`;
  if (ask === 'area') {
    const v = area * side * side; const { options, answer } = numOptions(v, [area * side, per * side, v + side * side, v - side * side], x => `${x} square ${unit}`);
    return { skill: 'U4', tier, gen: 'grid-area', stem: `What is the area of the shaded shape?\n${sideTxt}`, figure: fig, options, answer, targetSeconds: 40 + 10 * L,
      methods: [{ name: 'Count squares', steps: [`There are ${area} shaded squares.`, side > 1 ? `Each square has area ${side} × ${side} = ${side * side} square ${unit}, so ${area} × ${side * side} = ${v}.` : `Area = ${v} square ${unit}.`] }],
      trap: side > 1 ? `${area * side} forgets that each square's area is ${side} × ${side}, not ${side}.` : 'Don\'t mix up area (squares inside) with perimeter (edges around).' };
  }
  const v = per * side; const { options, answer } = numOptions(v, [area * side, (per - 2) * side, (per + 2) * side, area * side * side], x => `${x} ${unit}`);
  return { skill: 'U3', tier, gen: 'grid-perimeter', stem: `What is the perimeter of the shaded shape?\n${sideTxt}`, figure: fig, options, answer, targetSeconds: 45 + 10 * L,
    methods: [{ name: 'Walk the edge', steps: [`Start at a corner and count every outside edge as you go round: ${per} edges.`, `${per} × ${side} = ${v} ${unit}.`] }, { name: 'Squares × 4 minus shared edges', steps: [`${area} squares have ${area * 4} edges. Each join between two squares hides 2 edges: ${(area * 4 - per) / 2} joins hide ${area * 4 - per}.`, `${area * 4} − ${area * 4 - per} = ${per} edges, × ${side} = ${v} ${unit}.`] }],
    trap: 'Count only edges on the outside. Edges between two shaded squares are inside the shape.' };
}

/* ---------------- cube nets ---------------- */
const NETS = [ // 11 cube nets as [row, col] cells
  [[0,1],[1,0],[1,1],[1,2],[1,3],[2,1]], [[0,0],[1,0],[1,1],[1,2],[1,3],[2,0]], [[0,0],[1,0],[1,1],[1,2],[1,3],[2,1]], [[0,0],[1,0],[1,1],[1,2],[1,3],[2,2]], [[0,0],[1,0],[1,1],[1,2],[1,3],[2,3]], [[0,1],[1,0],[1,1],[1,2],[1,3],[2,2]],
  [[0,0],[0,1],[1,1],[1,2],[1,3],[2,3]], [[0,0],[0,1],[1,1],[1,2],[2,2],[2,3]], [[0,0],[0,1],[0,2],[1,2],[1,3],[1,4]], [[0,0],[1,0],[1,1],[1,2],[2,2],[2,3]], [[0,1],[1,0],[1,1],[2,1],[2,2],[3,2]].map(([r,c])=>[r,c])
];
function foldNet(cells) {
  const key = ([r, c]) => r + ',' + c, idx = new Map(cells.map((c, i) => [key(c), i]));
  const neg = v => v.map(x => -x), res = Array(cells.length);
  res[0] = { n: [0, 0, -1], r: [1, 0, 0], u: [0, -1, 0] }; // u points to row - 1 (up on screen)
  const q = [0];
  while (q.length) {
    const i = q.shift(), [r, c] = cells[i], o = res[i];
    for (const [dr, dc] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const j = idx.get(key([r + dr, c + dc])); if (j == null || res[j]) continue;
      let n2, r2 = o.r, u2 = o.u;
      if (dc === 1) { n2 = o.r; r2 = neg(o.n); } else if (dc === -1) { n2 = neg(o.r); r2 = o.n; }
      else if (dr === -1) { n2 = o.u; u2 = neg(o.n); } else { n2 = neg(o.u); u2 = o.n; }
      res[j] = { n: n2, r: r2, u: u2 }; q.push(j);
    }
  }
  return res.map(o => o.n.join(','));
}
function netTransform(cells) { let cs = cells.map(x => x.slice()); const rot = R(0, 3); for (let k = 0; k < rot; k++) cs = cs.map(([r, c]) => [c, -r]); if (Math.random() < 0.5) cs = cs.map(([r, c]) => [r, -c]); const mr = Math.min(...cs.map(x => x[0])), mc = Math.min(...cs.map(x => x[1])); return cs.map(([r, c]) => [r - mr, c - mc]); }
function netSVG(cells, labels, s = 34) {
  const H = Math.max(...cells.map(x => x[0])) + 1, W = Math.max(...cells.map(x => x[1])) + 1;
  let out = `<svg viewBox="0 0 ${W * s + 2} ${H * s + 2}" width="${W * s + 2}" xmlns="http://www.w3.org/2000/svg">`;
  cells.forEach(([r, c], i) => { out += `<rect x="${c * s + 1}" y="${r * s + 1}" width="${s}" height="${s}" fill="#e8eef9" stroke="#222" stroke-width="1.5"/><text x="${c * s + 1 + s / 2}" y="${r * s + 1 + s / 2 + 6}" font-size="18" font-weight="700" text-anchor="middle" font-family="sans-serif">${labels[i]}</text>`; });
  return out + '</svg>';
}
function cubeNet(tier = 'test', skill = 'SV1') {
  const L = lvl(tier), cells = netTransform(pick(NETS)), normals = foldNet(cells);
  const labels = shuffle(['A', 'B', 'C', 'D', 'E', 'F']);
  const i = R(0, 5), opp = normals.findIndex(n => n === normals[i].split(',').map(x => -x).join(','));
  const target = labels[i], answerL = labels[opp];
  const fourOpts = skill === 'SV1';
  const others = shuffle(labels.filter(l => l !== target && l !== answerL)).slice(0, fourOpts ? 3 : 4);
  const opts = [answerL, ...others].sort();
  const [r1, c1] = cells[i], [r2, c2] = cells[opp];
  const inLine = (r1 === r2 && Math.abs(c1 - c2) === 2) || (c1 === c2 && Math.abs(r1 - r2) === 2);
  return { skill, tier, gen: 'net-opposite', stem: `This net is folded to make a cube. Which letter is on the face opposite ${target}?`, figure: netSVG(cells, labels), options: opts, answer: opts.indexOf(answerL), targetSeconds: 40 + 15 * L,
    methods: [inLine ? { name: 'Skip one in a straight line', steps: [`${target} and ${answerL} are in a straight line with exactly one square between them, so they end up opposite.`] } : { name: 'Fold it in your head', steps: [`Faces that touch ${target} on the net (or meet it when folded) can't be opposite it.`, `Fold the squares around ${target} up one at a time. The one left facing ${target} is ${answerL}.`] }, { name: 'Rule out the neighbours', steps: ['Any face sharing an edge with the target square is next to it on the cube, not opposite.', 'Cross those off first, then check what is left.'] }],
    trap: 'Squares that share an edge on the net are always next to each other on the cube, never opposite.' };
}

const GENS = { cubes: cubeStack, topVisibility, allTopsVisible, scale, grid: gridShape, net: cubeNet };
root.OCGen = { mental, MENTAL, MENTAL_SETS, cubeStack, topVisibility, allTopsVisible, scale, gridShape, cubeNet, foldNet, NETS, GENS, numOptions };
})(typeof window !== 'undefined' ? window : globalThis);
