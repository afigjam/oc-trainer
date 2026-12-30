{
/* ================= utilities ================= */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const LETTERS = 'ABCDEFGH';
const TIERS = ['warm', 'test', 'hard', 'stretch'];
const dmy = d => String(d || '').split('-').reverse().join('/');
const TIER_NAME = { lesson: 'Lesson', warm: 'Warm-up', test: 'Test level', hard: 'Test-hard', stretch: 'Stretch', beyond: 'Beyond the test' };
const SECTIONS = { maths: { name: 'Maths', long: 'Mathematical Reasoning', col: 'var(--maths)' }, thinking: { name: 'Thinking', long: 'Thinking Skills', col: 'var(--thinking)' }, reading: { name: 'Reading', long: 'Reading', col: 'var(--reading)' } };
const TYPING_URL = '../typing/';
// generator-backed skills
const GEN_SKILLS = { G3: ['cubes'], U1: ['scale'], U3: ['grid'], U4: ['grid'], SV1: ['net'], SV2: ['cubes'] };
// newer made-up kinds (gen2.js). 'old' is the skill's original generator above. A question remembers its kind (g) as well as its seed.
const GEN_KINDS = { SV1: ['old', 'netCube', 'netValid', 'diceViews', 'diceRoll', 'netSum'], SV2: ['old', 'planMatch', 'viewFrom', 'paintCube', 'turnSolid', 'maxCubes'], SV3: ['punch', 'fitPiece', 'flipOdd', 'sheets', 'countShapes', 'mirrorClock', 'turnPattern'], G3: ['old', 'paintCube', 'maxCubes', 'netSum'], LD1: ['order', 'gaps'], LD2: ['table', 'row', 'match'], LD3: ['liars'], PS5: ['machine', 'code'],
  F2: ['fracLine', 'fracPick', 'fracSteps', 'fracMid', 'fracShare'], G2: ['mirrorSquare', 'mirrorCount', 'turnGrid', 'symLines'], G4: ['mapWalk', 'compass', 'robot', 'blocks'], R3: ['swapChain', 'priceTwo', 'sumDiff', 'capsSwap'], S5: ['factsNumber', 'factsShape', 'factsTime', 'factsTable'],
  F3: ['fracStory'], P3: ['undoRule'], R1: ['scaleUp'], U3: ['old', 'perim'], U4: ['old', 'areaGrid'], CT3: ['ruleTalk'], CT4: ['mustBe'], LD4: ['whichClue'], PS1: ['comboTable'] };
const KIND_CAP = 4, hasGen = id => !!(GEN_SKILLS[id] || GEN_KINDS[id]); // at most this many of one kind a day, so no session is a long run of the same thing

function safeSVG(s) { if (typeof s !== 'string' || !/^\s*<svg[\s>]/i.test(s) || /<script|on\w+\s*=|javascript:|<foreignObject|href\s*=\s*["']?(?!#)/i.test(s)) return ''; return s; }
function inl(text) { return esc(text).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>'); }
function stemHTML(it) { const st = String(it.stem || ''); if (it.box && st.includes(it.box)) { const [a, ...rest] = st.split(it.box); return rich(a) + `<div class="rulebox">${rich(it.box)}</div>` + rich(rest.join(it.box)); } return rich(st); }
function rich(text) { // escaped text with line breaks, pipe tables and **bold**
  const lines = String(text ?? '').split('\n'); let out = '', table = [];
  const flush = () => { if (!table.length) return; const rows = table.filter(r => !/^\s*\|?\s*:?-{2,}/.test(r)).map(r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim())); out += '<table class="qt">' + rows.map((r, i) => '<tr>' + r.map(c => i === 0 ? `<th>${fmt(c)}</th>` : `<td>${fmt(c)}</td>`).join('') + '</tr>').join('') + '</table>'; table = []; };
  const fmt = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|\s)_(.+?)_(?=\s|$|[.,;:!?])/g, '$1<i>$2</i>');
  const isRow = (l, i) => l.includes('|') && ((lines[i - 1] || '').includes('|') || (lines[i + 1] || '').includes('|'));
  lines.forEach((l, i) => { if (isRow(l, i)) { table.push(l); return; } flush(); out += l.trim() ? `<p>${fmt(l)}</p>` : ''; });
  flush(); return out;
}

/* ================= state & storage ================= */
const LS = 'oc-trainer-v1';
const blank = () => ({ skills: {}, attempts: [], days: {}, mental: {}, diag: {}, tests: [], reports: [], official: [], pinHash: '', updatedAt: 0 });
let S = blank();
const SNAP = window.JOE_SNAPSHOT || null; // set only in the parent's private copy
try { const raw = localStorage.getItem(LS); if (raw) S = Object.assign(blank(), JSON.parse(raw)); } catch (e) {}
let dbRef = null, saving = Promise.resolve();
/* A parent's login shares Joe's saved progress. Anything a parent does outside the parents page and Follow-ups is a try-out on a
   copy, thrown away afterwards. Problems a parent flags are still sent. */
let realS = null;
const TRIAL_OK = ['parents', 'follow', 'followitem', 'timedres', 'log'];
function parentTrial(name) {
  if (window.CLOUD_ROLE !== 'parent' || SNAP) return;
  const want = name === 'timedres' ? !view.par : !TRIAL_OK.includes(name), n = document.getElementById('trialnote');
  if (want && !realS) { realS = S; S = JSON.parse(JSON.stringify(S)); }
  else if (!want && realS) { S = realS; realS = null; day = null; }
  if (!want) { if (n) n.remove(); } else if (!n) { const d = document.createElement('div'); d.id = 'trialnote'; d.textContent = 'You’re signed in as a parent, so this is a try-out. Nothing you do here is saved to Joe’s progress.'; const m = document.getElementById('app'); m.parentNode.insertBefore(d, m); }
}
function addReport(r) { // problems reach the nightly check from a parent's try-out as well
  (S.reports || (S.reports = [])).push(r); if (!realS) return;
  const trial = S; S = realS; realS = null; (S.reports || (S.reports = [])).push(Object.assign({ by: 'parent' }, r)); save(); realS = S; S = trial;
}
function save() {
  if (SNAP || realS || window.CLOUD_ROLE === null) return; // null: signed out, so nothing here belongs to anyone
  snapDay();
  S.updatedAt = Date.now();
  if (S.attempts.length > 3000) { S.missed = (S.missed || []).concat(S.attempts.slice(0, -3000).filter(x => !x.ok && x.d >= FU_START && !x.fu)).slice(-4000); S.attempts = S.attempts.slice(-3000); } // the review log keeps what he missed
  try { localStorage.setItem(LS, JSON.stringify(S)); if (window.claude && claude.mark) claude.mark(LS); } catch (e) {}
  if (dbRef) saving = saving.then(() => dbRef.set(JSON.parse(JSON.stringify(S)))).catch(() => {});
}
async function initDb() {
  if (SNAP) return;
  try {
    if (!window.claude || !claude.use) return;
    const db = await claude.use('db'); if (!db) return;
    const ref = db.doc('progress/joseph'), snap = await ref.get(); dbRef = ref;
    const remote = snap.exists ? snap.data() : null;
    if (realS) { S = realS; realS = null; }
    if (claude.pick) { const c = claude.pick(LS, S, snap); S = Object.assign(blank(), JSON.parse(JSON.stringify(c.state))); if (c.save) save(); else { try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) {} } render(); } // the online copy, plus anything of Joe's this browser hadn't sent
    else if (remote && (remote.updatedAt || 0) > (S.updatedAt || 0)) { S = Object.assign(blank(), JSON.parse(JSON.stringify(remote))); try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) {} render(); }
    else { if ((S.updatedAt || 0) > ((remote && remote.updatedAt) || 0)) save(); render(); }
    if (window.CLOUD_ROLE === 'kid' && applyResets()) { save(); render(); }
    Promise.all([ttPapersReady, ttLoad()]).then(wkFile);
  } catch (e) { dbRef = null; }
}
/* one-off resets a parent asked for; each runs once, on Joe's own login, after his saved progress has loaded */
const SP_RESET = '2026-12-13c'; // Spelling Blitz progress reset once the webcam arrived; back to the original start, level 1
function applyResets() {
  const b = bzState(); if (b.spReset === SP_RESET) return false;
  b.spell = { level: 1, missed: {}, right: {} };
  b.log = b.log.filter(x => x.kind !== 'spell');
  b.spReset = SP_RESET; return true;
}
function skillState(id) { return S.skills[id] || (S.skills[id] = { tier: 0, run: 0, miss: 0, seen: [], lessonDone: false, n: 0, ok: 0 }); }
function logSecs(secs) { const d = today(); S.days[d] = (S.days[d] || 0) + Math.round(secs); }

/* ================= bank ================= */
const BANK = { skills: {}, sets: [], diag: {} };
async function getBank(url) { // a dropped connection gets two more tries before that part is left out
  for (let k = 0; ; k++) { try { const r = await fetch(url, { cache: "no-cache" }); if (!r.ok) throw new Error(r.status); return await r.json(); } catch (e) { if (k > 1) throw e; await new Promise(z => setTimeout(z, 700 * (k + 1))); } }
}
async function loadBank() {
  const man = await getBank('bank/manifest.json');
  const jobs = []; for (const [section, files] of Object.entries(man)) for (const f of files) jobs.push(getBank(`bank/${section}/${f}`).then(data => [section, f, data], e => { BANK.missing = (BANK.missing || 0) + 1; return [section, f, null]; }));
  for (const [section, f, data] of await Promise.all(jobs)) {
    try {
      if (!data) throw new Error('load failed');
      if (f === 'diagnostic.json') { BANK.diag[section] = data; continue; }
      if (f === 'sets.json') { (Array.isArray(data) ? data : data.sets || []).forEach(s => BANK.sets.push(Object.assign({ section }, s))); continue; }
      if (Array.isArray(data.lessons)) { for (const L of data.lessons) { BANK.skills[L.skill] = { section, id: L.skill, name: L.name, kidName: L.kidName, lesson: L.lesson, method: data.method, items: (data.items || []).filter(i => i.skill === L.skill).map(it => Object.assign({ section }, it)) }; } continue; }
      const sk = Object.assign({ section }, data); sk.id = data.skill || f.replace('.json', '');
      sk.items = (data.items || []).map(it => Object.assign({ skill: sk.id, section }, it));
      BANK.skills[sk.id] = sk;
    } catch (e) { console.warn('bank file failed', section, f, e); }
  }
}
const hasLadder = sk => !!(hasGen(sk.id) || sk.items.some(i => TIERS.includes(i.tier) || i.tier === 'beyond'));
const skillsIn = section => Object.values(BANK.skills).filter(s => s.section === section && !s.testOnly && (s.items.length || hasGen(s.id) || (s.lesson && section === 'reading')));
function itemById(id) { for (const s of Object.values(BANK.skills)) { const it = s.items.find(i => i.id === id); if (it) return it; } return null; }
/* Generated questions are seeded: the seed is saved with every answer, so any question he was given can be rebuilt
   exactly with genItem(skill, tier, seed, kind) — using the trainer code as it was that day (the site's git history). */
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/* the kind to use next: whichever he has gone longest without, skipping any he has had enough of today. null = enough for today */
function nextKind(skill, tier) {
  const K = GEN_KINDS[skill]; if (!K) return 'old';
  const last = {}, n = {}, d = today(); S.attempts.forEach((a, i) => { if (a.sk !== skill || a.sd == null || a.fu || a.mk) return; const k = a.g || 'old'; last[k] = i; if (a.d === d) n[k] = (n[k] || 0) + 1; });
  const open = shuffled(K).filter(k => (n[k] || 0) < KIND_CAP); if (!open.length) return null;
  return open.sort((a, b) => (last[a] ?? -1) - (last[b] ?? -1))[0];
}
const shuffled = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function genItem(skill, tier, seed, kind) { // no kind (or 'old') = the original generators, as in every answer saved before kinds existed
  if (seed == null) seed = (Math.random() * 4294967296) >>> 0;
  const real = Math.random; Math.random = mulberry32(seed); // gen.js draws from Math.random; this makes the draw repeatable
  try { const q = genItemRaw(skill, tier, kind); q.seed = seed; return q; } finally { Math.random = real; }
}
function genItemRaw(skill, tier, kind) {
  if (!kind && !GEN_SKILLS[skill]) kind = pick(GEN_KINDS[skill]); // a skill with no original generator
  let q; const g = kind && kind !== 'old' ? '' : pick(GEN_SKILLS[skill]);
  if (!g) q = OCGen2.make(kind, skill, tier);
  else if (g === 'cubes') { q = OCGen.cubeStack(tier); if (skill === 'SV2') { let k = 0; while (!/top|front/.test(q.gen) && k++ < 20) q = OCGen.cubeStack(tier); q.skill = 'SV2'; if (q.options.length > 4) { /* thinking uses 4 options */ } } }
  else if (g === 'scale') q = OCGen.scale(tier);
  else if (g === 'grid') { let k = 0; do { q = OCGen.gridShape(tier); } while (q.skill !== skill && k++ < 20); }
  else if (g === 'net') q = OCGen.cubeNet(tier, skill === 'SV1' ? 'SV1' : 'G3');
  q.id = 'gen:' + q.gen; q.skill = skill; q.section = BANK.skills[skill]?.section || (/^(SV|LD|PS|CT)/.test(skill) ? 'thinking' : 'maths'); q.generated = true;
  return q;
}
const addDays = (d, n) => { const [y, m, dd] = d.split('-').map(Number); const t = new Date(y, m - 1, dd + n); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
// Question history per skill: answered right = retired for good; answered wrong = one "second look" 3+ days later, then retired.
function ensureHistory(skillId) {
  const st = skillState(skillId);
  if (st.retired) return st;
  st.retired = []; st.second = {}; const wrongs = {};
  for (const a of S.attempts) {
    if (a.sk !== skillId || !a.id || String(a.id).startsWith('gen:')) continue;
    if (st.retired.includes(a.id)) continue;
    if (a.ok) { st.retired.push(a.id); delete st.second[a.id]; }
    else { wrongs[a.id] = (wrongs[a.id] || 0) + 1; if (wrongs[a.id] >= 2) { st.retired.push(a.id); delete st.second[a.id]; } else st.second[a.id] = addDays(a.d, 3); }
  }
  return st;
}
const LADDER_TIERS = ['warm', 'test', 'hard', 'stretch'];
function freshAt(skillId, tierIdx) {
  const st = ensureHistory(skillId), sk = BANK.skills[skillId];
  return (sk?.items || []).filter(i => i.tier === TIERS[tierIdx] && !st.retired.includes(i.id) && !(i.id in st.second) && !flaggedToday(i.id));
}
function secondLookDue(skillId) {
  const st = ensureHistory(skillId), sk = BANK.skills[skillId];
  return Object.keys(st.second).filter(id => st.second[id] <= today() && !flaggedToday(id)).map(id => (sk?.items || []).find(i => i.id === id)).filter(Boolean);
}
// Nothing left to answer in this skill, at any level, until new questions are added.
function isDone(skillId) {
  if (hasGen(skillId) && nextKind(skillId)) return false;
  const st = ensureHistory(skillId);
  for (let t = 0; t < TIERS.length; t++) if (freshAt(skillId, t).length) return false; // easier ones he skipped count too
  return !secondLookDue(skillId).length;
}
function nextSkill(section, excludeId) {
  const list = skillsIn(section).filter(hasLadder).filter(sk => sk.id !== excludeId && !isDone(sk.id));
  return list.sort((a, b) => mastery(a.id) - mastery(b.id) || (S.skills[a.id]?.n || 0) - (S.skills[b.id]?.n || 0))[0] || null;
}
function nextItem(skillId) {
  const st = ensureHistory(skillId), tier = TIERS[st.tier];
  const due = secondLookDue(skillId);
  if (due.length && Math.random() < 0.4) return Object.assign({}, pick(due), { secondLook: true });
  const fresh = freshAt(skillId, st.tier);
  const kind = hasGen(skillId) ? nextKind(skillId) : null;
  if (kind && (!fresh.length || Math.random() < 0.5)) return genItem(skillId, tier, null, kind);
  if (fresh.length) return pick(fresh);
  // this level is used up: move up to the next level that still has fresh questions
  for (let t = st.tier + 1; t < TIERS.length; t++) { const f = freshAt(skillId, t); if (f.length) { st.tier = t; st.run = 0; st.miss = 0; return pick(f); } }
  if (due.length) return Object.assign({}, pick(due), { secondLook: true });
  // nothing left at his level or above: go back for easier ones he skipped on the way up, hardest first (these don't move the ladder)
  for (let t = Math.min(st.tier, TIERS.length) - 1; t >= 0; t--) { const f = freshAt(skillId, t); if (f.length) return pick(f); }
  return null; // done for now
}

/* ================= views ================= */
let view = { name: 'home' }, session = null, homeDay = '';
setInterval(() => { if (view.name === 'home' && homeDay && homeDay !== today()) render(); }, 30000); // left open overnight: show the new day's plan
function go(v) { view = typeof v === 'string' ? { name: v } : v; render(); window.scrollTo(0, 0); }
function setNav() { document.querySelectorAll('#nav button').forEach(b => b.setAttribute('aria-current', String(b.dataset.v === (['home', 'maths', 'thinking', 'reading', 'follow', 'parents'].includes(view.name) ? view.name : view.name === 'followitem' ? 'follow' : view.name === 'log' ? 'parents' : view.section || 'home'))));
  const f = document.querySelector('#nav [data-v=follow]'); if (f && BANK.loaded) { const n = fuReady(fuAll()).length; f.textContent = 'Follow-ups' + (n ? ` (${n})` : ''); } }
function render() {
  // keep the reading text where it was when the page redraws (e.g. after choosing an answer)
  const tOld = document.querySelector('.texts'), tTop = tOld ? tOld.scrollTop : 0, tSet = view.name === 'set' && session && session.set && session.set.id;
  renderInner();
  const t = document.querySelector('.texts');
  if (!t) return;
  if (tOld && tSet && tSet === (view.name === 'set' && session && session.set && session.set.id)) t.scrollTop = tTop;
  const hint = t.querySelector('.morehint');
  const upd = () => { if (hint) hint.hidden = t.scrollTop + t.clientHeight >= t.scrollHeight - 8; };
  t.addEventListener('scroll', upd, { passive: true }); upd();
}
function renderInner() {
  parentTrial(view.name);
  setNav(); const app = $('#app');
  if (!BANK.loaded) { app.innerHTML = '<p class="mute">Loading questions…</p>'; return; }
  const v = view.name;
  if (v === 'home') app.innerHTML = homeHTML();
  else if (v in SECTIONS) app.innerHTML = sectionHTML(v);
  else if (v === 'lesson') app.innerHTML = lessonHTML(view.skill);
  else if (v === 'tutorial') renderTut();
  else if (v === 'follow') app.innerHTML = followHTML();
  else if (v === 'followitem') app.innerHTML = followItemHTML();
  else if (v === 'parents') { app.innerHTML = parentUnlocked() ? parentsHTML() : pinHTML(); reportStatus(); }
  else if (v === 'log') app.innerHTML = parentUnlocked() ? logHTML() : pinHTML();
  else if (v === 'item') renderItem();
  else if (v === 'mental') renderMental();
  else if (v === 'set') renderSet();
  else if (v === 'test') renderTest();
  else if (v === 'timed') ttRender();
  else if (v === 'timedres') app.innerHTML = ttResHTML();
  else if (v === 'summary') app.innerHTML = summaryHTML();
  else if (v === 'blitz') { if (bz) renderBlitz(); else { view = { name: 'home' }; app.innerHTML = homeHTML(); } }
}

/* ---------- home ---------- */
function mastery(id) { const st = S.skills[id]; if (!st) return 0; return Math.min(1, (st.tier + Math.min(st.run, 3) / 3) / 4); }
function dayMinutes(d = today()) { return Math.round((S.days[d] || 0) / 60); }
/* Sections take turns by session, not by calendar day: two sessions in a day get different sections, and a missed day
   doesn't skip one. Only a finished session moves the turn on. Before any finished session, the calendar day decides. */
function todaySection() {
  const order = ['maths', 'thinking', 'reading'], last = (S.plan || []).slice(-1)[0];
  if (last && order.includes(last.sec)) return order[(order.indexOf(last.sec) + 1) % 3];
  const d = new Date(), n = Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); return order[n % 3];
}
function weakestSkill(section) { const all = skillsIn(section).filter(hasLadder), open = all.filter(x => !isDone(x.id)), sk = open.length ? open : all; if (!sk.length) return null; return sk.slice().sort((a, b) => mastery(a.id) - mastery(b.id) || (S.skills[a.id]?.n || 0) - (S.skills[b.id]?.n || 0))[0]; }
/* Once a session is finished, the home page stays on today: it offers more training, by section, rather than showing the
   next session's plan as if a new day had started. The plan comes back on the next calendar day. */
const doneToday = () => (S.plan || []).filter(p => p.d === today());
function moreHTML() {
  const mins = dayBlocks().reduce((t, x) => t + x.mins, 0);
  return `<h3>Continue with more training</h3><p class="mute">Pick any section and go straight to it. Stop whenever you like.</p>
  <div class="secgrid" style="margin-top:12px">${Object.entries(SECTIONS).map(([k, s]) => `<button class="seccard" data-act="section" data-section="${k}" style="--sc:${s.col}"><span class="secname">${esc(s.long)}</span><span class="mute note">${k === 'reading' ? 'Choose a passage' : 'Choose a skill'}</span><span class="bars">${skillsIn(k).map(sk => `<i style="--m:${mastery(sk.id)}" title="${esc(sk.kidName || sk.name)}"></i>`).join('')}</span></button>`).join('')}</div>
  <div class="toolbar"><button class="ghost" data-act="mental">Mental maths sprint · 5 min</button><button class="ghost" data-act="blitz-arith">Arithmetic Blitz · ${BLITZ_MINS} min</button><button class="ghost" data-act="blitz-spell">Spelling Blitz · ${BLITZ_MINS} min</button>${day ? '' : `<button class="ghost" data-act="day-start">Another full session · ${mins} min</button>`}</div>`;
}
function homeDoneHTML(done) {
  const n = done.length, names = [...new Set(done.map(p => SECTIONS[p.sec]?.name).filter(Boolean))], diagLeft = Object.keys(SECTIONS).filter(s => BANK.diag[s] && !S.diag[s]);
  return `<section class="hero"><div><h2>${n > 1 ? `${n} sessions done today` : "Today's session is done"}</h2>
  <p>Well done.${names.length ? ` You finished ${esc(names.join(' and '))}.` : ''} Anything more today is a bonus.</p>
  ${day ? `<div class="toolbar"><button class="go" data-act="day-resume">Carry on with your extra session</button></div>` : ''}${ttHomeHTML()}${fuHomeHTML()}${revisitHTML()}
  ${diagLeft.length ? `<div class="toolbar">${diagLeft.map(s => `<button data-act="diag" data-section="${s}" style="--sc:${SECTIONS[s].col}">${esc(SECTIONS[s].long)} check-in</button>`).join('')}</div>` : ''}</div>
  <aside class="card"><div class="big">${dayMinutes()}<span class="mute" style="font-size:18px"> min today</span></div><p class="mute note"><a href="${TYPING_URL}" target="_blank" rel="noopener">Touch typing</a> is separate, 10 to 15 minutes.</p></aside></section>
  ${moreHTML()}`;
}
function homeHTML() {
  restoreDay(); homeDay = today();
  if (doneToday().length) return homeDoneHTML(doneToday());
  const sec = todaySection(), diagLeft = Object.keys(SECTIONS).filter(s => BANK.diag[s] && !S.diag[s]);
  const weak = sec === 'reading' ? null : weakestSkill(sec);
  const blocks = dayBlocks();
  // any part of the plan can be clicked to start there; part-way through a session the list shows that session, with finished parts ticked
  const plan = (day ? day.blocks : blocks).map((b, i) => day && i < day.i ? `<li class="mute"><b>${esc(b.label)}</b> · done ✓</li>`
    : `<li class="pick" data-act="day-at" data-i="${i}"><b>${esc(b.label)}</b> · ${day && i === day.i ? `${Math.max(1, Math.ceil(day.left / 60000))} minutes left` : `${b.mins} minutes`}<button class="ghost sm" data-act="day-at" data-i="${i}" aria-label="${day && i === day.i ? 'Carry on' : 'Start here'}: ${esc(b.label)}">${day && i === day.i ? 'Carry on' : 'Start here'}</button></li>`).join('') + `<li><b>Touch typing</b> · separate, 10 to 15 minutes <a class="btnlink sm" href="${TYPING_URL}" target="_blank" rel="noopener">Open</a></li>`;
  return `<section class="hero"><div><h2>${diagLeft.length ? 'First, a quick check-in' : "Today's plan"}</h2>
  ${diagLeft.length ? `<p>A short check-in for each section shows where to start, so nothing is too easy or too hard. It isn't a test, and nobody is counting.</p><div class="toolbar">${diagLeft.map(s => `<button data-act="diag" data-section="${s}" style="--sc:${SECTIONS[s].col}">${esc(SECTIONS[s].long)} check-in</button>`).join('')}</div>` : ''}
  ${ttHomeHTML()}${fuHomeHTML()}${revisitHTML()}<p class="mute">Start from the top, or click the part you want to do first. The rest follows after it.</p><ol class="plan">${plan}</ol>${day ? `<div class="toolbar"><button data-act="day-resume">Carry on with today's session</button></div>` : `<div class="toolbar"><button class="go" data-act="day-start">Start today's session · ${dayBlocks().reduce((t, x) => t + x.mins, 0)} minutes</button></div>`}</div>
  <aside class="card"><div class="big">${dayMinutes()}<span class="mute" style="font-size:18px"> min today</span></div>
  <p class="mute note">One focused ${sessionMins()}-minute session a day, the same length as a real test section, plus two ${BLITZ_MINS}-minute Blitzes.</p></aside></section>
  <p class="mute" style="margin:22px 0 8px">Or practise one section yourself:</p>
  <div class="secgrid">${Object.entries(SECTIONS).map(([k, s]) => `<button class="seccard" data-act="section" data-section="${k}" style="--sc:${s.col}"><span class="secname">${esc(s.long)}</span><span class="bars">${skillsIn(k).map(sk => `<i style="--m:${mastery(sk.id)}" title="${esc(sk.kidName || sk.name)}"></i>`).join('')}</span></button>`).join('')}</div>
  <div class="toolbar" style="margin-top:14px"><button class="ghost" data-act="blitz-arith">Arithmetic Blitz · ${BLITZ_MINS} min</button><button class="ghost" data-act="blitz-spell">Spelling Blitz · ${BLITZ_MINS} min</button></div>`;
}

/* ---------- section ---------- */
function ladderDots(id) { const st = S.skills[id]; const t = st ? st.tier : -1; return '<span class="ladder">' + TIERS.map((x, i) => `<i class="${i < t ? 'd' : i === t ? 'c' : ''}" title="${TIER_NAME[x]}"></i>`).join('') + '</span>'; }
function sectionHTML(sec) {
  const s = SECTIONS[sec], list = skillsIn(sec);
  const sets = BANK.sets.filter(x => x.section === sec);
  return `<h2 style="color:${s.col}">${esc(s.long)}</h2>
  <p class="mute">${doneToday().length ? (sec === 'reading' ? 'Pick any passage. Stop whenever you like.' : 'Pick any skill. Stop whenever you like.') : "Tip: <b>Start today's session</b> on the Home page picks the right skills for you."}</p>
  ${sec === 'maths' ? `<div class="toolbar" style="margin-bottom:18px"><button data-act="mental">Mental maths sprint</button></div>${tutListHTML()}` : ''}
  <div class="skills">${list.map(sk => `<div class="skill" style="--sc:${s.col}"><div><b>${esc(sk.kidName || sk.name)}</b><div class="mute note">${esc(sk.name)} · ${esc(sk.id)}${hasLadder(sk) && isDone(sk.id) ? ' · <b>done for now ✓</b>' : ''}</div></div>${ladderDots(sk.id)}<div class="toolbar">${sk.lesson ? `<button class="ghost sm" data-act="lesson" data-skill="${esc(sk.id)}">Lesson</button>` : ''}${hasLadder(sk) ? `<button class="sm" data-act="practise" data-skill="${esc(sk.id)}">Practise</button>` : ''}</div></div>`).join('')}</div>
  ${sets.length ? `<h3 style="margin-top:28px">New passages</h3>${sets.some(x => !setUsed(x.id)) ? `<div class="skills">${sets.filter(x => !setUsed(x.id)).map(x => `<div class="skill" style="--sc:${s.col}"><div><b>${esc(x.title || x.id)}</b><div class="mute note">${esc(partName(x.part, x))} · ${esc(TIER_NAME[x.tier] || x.tier)}${S.openSet && S.openSet.id === x.id ? ' · <b>started</b>' : ''}</div></div><button class="sm" data-act="set" data-set="${esc(x.id)}">${S.openSet && S.openSet.id === x.id ? 'Carry on' : 'Start'}</button></div>`).join('')}</div>` : '<p class="mute">You have read every passage. More are on the way.</p>'}
  ${sets.some(x => setUsed(x.id)) ? `<details style="margin-top:20px"><summary><b>Finished passages (${sets.filter(x => setUsed(x.id)).length})</b></summary><ul>${sets.filter(x => setUsed(x.id)).map(x => `<li>${esc(x.title || x.id)} <span class="mute note">· best ${S.skills['set:' + x.id].best}%</span></li>`).join('')}</ul></details>` : ''}` : ''}`;
}
const partName = (p, x) => p === 'extracts' && x && x.texts && x.texts.length === 3 ? 'Three extracts' : ({ cloze: 'Choose the word (cloze)', gapmatch: 'Missing sentences', extracts: 'Four extracts', fiction: 'Story', poem: 'Poem' }[p] || p);

/* ---------- lesson ---------- */
function methodsHTML(methods) {
  if (!methods?.length) return '';
  return `<div class="methods">${methods.map((m, i) => `<details ${i === 0 ? 'open' : ''}><summary><span class="badge">${esc(m.name)}</span></summary><ol>${(m.steps || []).map(st => `<li>${inl(st)}</li>`).join('')}</ol></details>`).join('')}</div>`;
}
function lessonHTML(id) {
  const sk = BANK.skills[id]; if (!sk?.lesson) return '<p>No lesson yet.</p>';
  const L = sk.lesson, ex = L.example || {};
  return `<div class="lesson" style="--sc:${SECTIONS[sk.section].col}"><p class="mute">${esc(SECTIONS[sk.section].long)} · lesson</p><h2>${esc(sk.kidName || sk.name)}</h2>
  <div class="idea">${rich(L.idea)}</div>
  ${ex.stem ? `<h3>Worked example</h3><div class="card">${rich(ex.stem)}${safeSVG(ex.figure)}${Array.isArray(ex.options) ? `<p class="mute">${ex.options.map((o, i) => `<b>${LETTERS[i]}</b> ${esc(o)}`).join(' · ')}</p>` : ''}${methodsHTML(ex.methods)}${ex.answer ? `<p><b>Answer:</b> ${esc(ex.answer)}</p>` : ''}</div>` : ''}
  ${L.sections ? L.sections.map(sec2 => `<h3>${esc(sec2.title || '')}</h3>${rich(sec2.idea || sec2.text || '')}${sec2.example ? `<div class="card">${rich(sec2.example.stem || '')}${methodsHTML(sec2.example.methods)}</div>` : ''}`).join('') : ''}
  ${L.cards ? `<h3>Mistake cards</h3><div class="cards">${L.cards.map(c => `<div class="mcard"><b>${esc(c.kidName || c.name || '')}</b><p>${esc(c.meaning || '')}</p>${c.example ? `<p class="mute note">${esc(c.example)}</p>` : ''}</div>`).join('')}</div>` : ''}${ex.answerFigure ? `<p><b>Answer view:</b></p>${safeSVG(ex.answerFigure)}` : ''}${L.watchOut ? `<p class="watch"><b>Watch out:</b> ${esc(L.watchOut)}</p>` : ''}
  <div class="toolbar">${(L.practice || []).length ? `<button data-act="lesson-practice" data-skill="${esc(id)}">Try 3 practice questions</button>` : ''}${hasLadder(sk) ? `<button class="ghost" data-act="practise" data-skill="${esc(id)}">Go to the ladder</button>` : ''}</div></div>`;
}

/* ================= Tutorials (Maths page, outside the daily session) =================
   Written methods, three stages each: watch a worked example one step at a time, fill one in, then typed practice.
   Every layout is computed from the two numbers by multSteps / divSteps, so no working is typed by hand.
   A step: { say: full explanation, ask: what to do (no answer given), write: [{ r, c, v, sm, opt }], look: ['r,c'], clear: ['r,c'] }.
   write cells marked opt fill themselves in; a step with nothing for Joe to write is just read. */
const TUTS = {
  mult: { name: 'Multiplying two-digit numbers', blurb: 'Long multiplication, like 47 × 36', op: '×', watch: [47, 36] },
  div1: { name: 'Long division', blurb: 'Dividing by one digit, with remainders, like 859 ÷ 6', op: '÷', watch: [859, 6], next: 'div2' },
  div2: { name: 'Long division: step up', blurb: 'Dividing by two digits, like 874 ÷ 23', op: '÷', watch: [874, 23] },
};
const TUT_STAGES = [['watch', '1. Watch'], ['fill', '2. Your turn'], ['practice', '3. Practice']], TUT_QS = 4;
const digs = n => String(n).split('').map(Number);
function multSteps(a, b) {
  const [a1, a0] = digs(a), [b1, b0] = digs(b), steps = [];
  const given = []; [[1, a], [2, b]].forEach(([r, n]) => digs(n).forEach((d, i) => given.push({ r, c: 3 + i, v: d }))); given.push({ r: 2, c: 0, v: '×', sign: 1 });
  steps.push({ say: `Line up the ones and the tens. ${b} is ${b1 * 10} + ${b0}, so work out **${b0} × ${a}**, then **${b1 * 10} × ${a}**, then add them.`, write: [] });
  const row = (k, r, zero) => { // k = the digit of b, r = the row it goes in
    const sh = zero ? 1 : 0, p = k * a0, c1 = Math.floor(p / 10), q = k * a1 + c1, bc = zero ? 3 : 4;
    const w1 = [{ r, c: 4 - sh, v: p % 10 }]; if (c1) w1.push({ r: 0, c: 3, v: c1, sm: 1 });
    steps.push({ ask: `Work out ${k} × ${a0}. ${c1 ? 'Type the ones digit first, then the digit you carry.' : 'Type the answer.'}`, say: `${k} × ${a0} = ${p}. ${c1 ? `Write the ${p % 10} and carry the ${c1}.` : `Write the ${p}. There is nothing to carry.`}`, write: w1, look: ['2,' + bc, '1,4'] });
    const w2 = digs(q).map((d, i, A) => ({ r, c: 3 - sh - (A.length - 1 - i), v: d }));
    steps.push({ ask: `Work out ${k} × ${a1}${c1 ? ', then add the digit you carried' : ''}.`, say: `${k} × ${a1} = ${k * a1}${c1 ? `, plus the ${c1} you carried makes ${q}` : ''}. So ${zero ? k * 10 : k} × ${a} = **${zero ? k * a * 10 : k * a}**.`, write: w2, look: ['2,' + bc, '1,3'].concat(c1 ? ['0,3'] : []) });
  };
  row(b0, 3, false);
  steps.push({ ask: `Next is the ${b1}, but it really means ${b1 * 10}. What goes in the ones place first?`, say: `The ${b1} means ${b1 * 10}, so put a **0** in the ones place first. That makes the row ten times bigger.`, write: [{ r: 4, c: 4, v: 0 }], look: ['2,3'], clear: ['0,3'] });
  row(b1, 4, true);
  const x = b0 * a, y = b1 * a * 10, tot = a * b, w = [], T = digs(tot);
  T.forEach((d, i) => w.unshift({ r: 6, c: 5 - T.length + i, v: d }));
  let cy = 0; for (let c = 4, p = 1; c > 0; c--, p *= 10) { const s = Math.floor(x / p) % 10 + Math.floor(y / p) % 10 + cy; cy = Math.floor(s / 10); if (cy && c > 1) w.push({ r: 5, c: c - 1, v: cy, sm: 1, opt: 1 }); }
  w.push({ r: 4, c: 0, v: '+', sign: 1, opt: 1 });
  steps.push({ ask: `Add the two rows. Start with the ones, on the right.`, say: `Add the two rows, starting with the ones: ${x} + ${y} = **${tot}**.`, write: w, look: [], clear: ['0,3'] });
  const ra = Math.round(a / 10) * 10, rb = Math.round(b / 10) * 10;
  steps.push({ say: `Quick check: ${a} × ${b} is roughly ${ra} × ${rb} = ${ra * rb}, so **${tot}** is about the right size.`, write: [] });
  return { kind: 'mult', a, b, cols: 5, rows: 7, given, steps, answer: tot, rem: 0 };
}
function divSteps(n, d) {
  const N = digs(n), D = digs(d), o = D.length, steps = [], q = Math.floor(n / d), rem = n % d;
  const given = D.map((v, i) => ({ r: 1, c: i, v })).concat(N.map((v, i) => ({ r: 1, c: o + i, v })));
  const at = (num, r, end) => digs(num).map((v, i, A) => ({ r, c: end - (A.length - 1 - i), v }));
  let pos = 0, cur = N[0]; while (cur < d) { pos++; cur = cur * 10 + N[pos]; }
  steps.push({ say: `${n} goes inside, and ${d} goes outside. Then repeat four moves: **divide, multiply, subtract, bring down**.${d > 9 ? ` First, jot down the ${d} times table. It saves a lot of guessing.` : ''}`, write: [] });
  let r = 2, look = N.slice(0, pos + 1).map((_, i) => '1,' + (o + i)), first = true;
  for (;;) {
    const k = Math.floor(cur / d), prod = k * d, diff = cur - prod, end = o + pos;
    const pre = first && pos ? `${N.slice(0, pos).join('')} is smaller than ${d}, so start with ${cur}. ` : '';
    steps.push({ ask: `**Divide.** ${pre}How many ${d}s fit into ${cur}?`, look, write: [{ r: 0, c: end, v: k }],
      say: `**Divide.** ${pre}How many ${d}s fit into ${cur}? ${k ? `**${k}**, because ${k} × ${d} = ${prod}, and ${k + 1} × ${d} = ${prod + d} is too big.` : `None, so write **0**. Don't leave a gap, or the answer comes out too small.`}` });
    const pw = at(prod, r, end); pw.push({ r, c: pw[0].c - 1, v: '−', sign: 1, opt: 1 });
    steps.push({ ask: `**Multiply.** What is ${k} × ${d}? Write it under the ${cur}.`, say: `**Multiply.** ${k} × ${d} = ${prod}. Write it under the ${cur}.`, write: pw, look: ['0,' + end].concat(D.map((_, i) => '1,' + i)) });
    const dw = at(diff, r + 1, end);
    steps.push({ ask: `**Subtract.** What is ${cur} − ${prod}?`, say: `**Subtract.** ${cur} − ${prod} = ${diff}. That is smaller than ${d}, as it should be.`, write: dw, look: look.concat(at(prod, r, end).map(w => w.r + ',' + w.c)) });
    if (pos === N.length - 1) break;
    pos++; const nx = N[pos]; cur = diff * 10 + nx;
    steps.push({ ask: `**Bring down.** Which digit comes down next?`, say: `**Bring down** the next digit, ${nx}. That makes ${cur}.`, write: [{ r: r + 1, c: o + pos, v: nx }], look: ['1,' + (o + pos)] });
    look = dw.map(w => w.r + ',' + w.c).concat([(r + 1) + ',' + (o + pos)]); r += 2; first = false;
  }
  steps.push({ say: rem ? `No digits are left to bring down, so the ${rem} left over is the remainder: ${n} ÷ ${d} = **${q} r ${rem}**.` : `No digits are left and nothing is left over: ${n} ÷ ${d} = **${q}**.`, write: rem ? [{ r: 0, c: o + N.length, v: 'r ' + rem, opt: 1 }] : [], look: [] });
  steps.push({ say: `Check by multiplying back: ${q} × ${d} = ${q * d}${rem ? `, plus the remainder ${rem} makes ${n}` : ''}. It matches.`, write: [] });
  return { kind: 'div', a: n, b: d, cols: o + N.length + 1, rows: r + 2, off: o, nd: N.length, given, steps, answer: q, rem };
}
const tutBuild = (id, [a, b]) => id === 'mult' ? multSteps(a, b) : divSteps(a, b);
function tutPick(id, k = 0) { // k = question number: later ones are a little harder
  for (;;) {
    if (id === 'mult') {
      const a = rnd(k < 2 ? 13 : 34, k < 2 ? 59 : 98), b = rnd(k < 2 ? 12 : 23, k < 2 ? 39 : 98), est = Math.round(a / 10) * Math.round(b / 10) * 100 / (a * b);
      if (a % 10 > 1 && b % 10 > 1 && a !== b && (a % 10) * (b % 10) > 9 && est > 0.8 && est < 1.25) return [a, b];
    } else if (id === 'div1') { // question 2 has a zero inside the answer, question 3 starts with a digit that is too small
      const d = rnd(3, 9), q = k === 1 ? rnd(1, 4) * 100 + rnd(2, 9) : rnd(112, 489), r = k === 0 ? 0 : rnd(1, d - 1), n = q * d + r;
      if (n < (k > 1 ? 9999 : 1000) && (k !== 2 || digs(n)[0] < d)) return [n, d];
    } else { const d = rnd(k < 2 ? 12 : 21, k < 2 ? 25 : 48), q = rnd(k < 2 ? 21 : 32, k < 2 ? 49 : 98), r = k % 2 ? rnd(1, d - 1) : 0, n = q * d + r; if (d % 10 > 0 && q % 10 > 0 && n < 5000) return [n, d]; }
  }
}
function tutParse(t) { // "1,692" or "143 r 1" or "143 remainder 1"
  const m = String(t || '').toLowerCase().trim().replace(/(\d)[, ](?=\d{3}(?!\d))/g, '$1').match(/^(\d+)(?:\s*(?:remainder|rem|r)\.?\s*(\d+))?$/); return m ? { q: +m[1], r: +(m[2] || 0) } : null;
}
let tut = null; // { id, stage, p: layout, i: step, vals, bad, miss, last, qs, k, ok, res, t0 }
const tutCanSave = () => !SNAP && window.CLOUD_ROLE !== 'parent'; // a parent's login shares Joe's saved progress, so trying it out must not count as Joe's work
function tutRec(id) { return (S.tutorials || {})[id] || {}; }
function tutNote(change) { // time spent since the last action (long breaks don't count), and any progress
  const secs = Math.min(180, (Date.now() - tut.t0) / 1000); tut.t0 = Date.now(); if (!tutCanSave()) return;
  logSecs(secs); if (!change) return;
  const all = S.tutorials || (S.tutorials = {}); all[tut.id] = Object.assign({}, all[tut.id], change, { d: today() }); save();
}
function openTut(id, stage = 'watch') {
  tut = { id, stage, i: 0, vals: {}, bad: [], miss: 0, last: '', t0: Date.now() };
  if (stage === 'practice') { tut.qs = []; while (tut.qs.length < TUT_QS) { const q = tutPick(id, tut.qs.length); if (!tut.qs.some(x => x[0] === q[0] && x[1] === q[1])) tut.qs.push(q); } tut.k = 0; tut.ok = 0; tut.res = null; tut.p = tutBuild(id, tut.qs[0]); }
  else { let q = TUTS[id].watch; if (stage === 'fill') do q = tutPick(id, id === 'div1' ? 3 : 0); while (q[0] === TUTS[id].watch[0]); tut.p = tutBuild(id, q); }
  go({ name: 'tutorial', section: 'maths' });
}
const tutNeeds = st => (st && st.write || []).filter(w => !w.opt);
function tutGrid(p, upto, asking) { // the working after steps 0..upto; asking = that step's own digits are boxes to fill
  const cells = {}, put = (w, now) => { cells[w.r + ',' + w.c] = Object.assign({ now }, w); };
  p.given.forEach(w => put(w, false));
  p.steps.slice(0, upto + 1).forEach((st, i) => { (st.clear || []).forEach(k => delete cells[k]); if (i === upto && asking) return; st.write.forEach(w => put(w, i === upto)); });
  const st = p.steps[upto] || {}, look = st.look || [], need = asking ? tutNeeds(st) : [];
  let h = '';
  for (let r = 0; r < p.rows; r++) for (let c = 0; c < p.cols; c++) {
    const k = r + ',' + c, w = cells[k], n = need.findIndex(x => x.r === r && x.c === c), cls = ['tc'];
    if (p.kind === 'mult' && (r === 0 || r === 5)) cls.push('sm');
    if (p.kind === 'mult' && (r === 2 || r === 5)) cls.push('ul');
    if (p.kind === 'div') { if (r === 1 && c >= p.off && c < p.off + p.nd) cls.push('ot'); if (r === 1 && c === p.off) cls.push('ob'); if (r >= 2 && r % 2 === 0 && w && !w.sign) cls.push('ul'); if (r === 0 && c === p.off + p.nd) cls.push('rem'); }
    if (w && w.sign) cls.push('sg'); if (w && w.now) cls.push('nw'); if (look.includes(k) && w) cls.push('lk');
    h += n >= 0 ? `<span class="${cls.join(' ')}"><input class="tbox${tut.bad.includes(k) ? ' bad' : ''}" data-k="${k}" data-n="${n}" maxlength="1" inputmode="numeric" autocomplete="off" value="${esc(tut.vals[k] ?? '')}" aria-label="${need[n].sm ? 'Digit to carry' : `Digit ${n + 1} of ${need.length}`}"></span>` : `<span class="${cls.join(' ')}">${w ? esc(w.v) : ''}</span>`;
  }
  return `<div class="tgrid ${p.kind}" style="--n:${p.cols}">${h}</div>`;
}
function tutJotter(p) { return p.kind === 'div' && p.b > 9 ? `<div class="tjot"><b>Jotter: ${p.b} times table</b>${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `<span>${i} × ${p.b} = ${i * p.b}</span>`).join('')}</div>` : ''; }
function tutorialHTML() {
  if (!tut) return sectionHTML('maths');
  const T = TUTS[tut.id], p = tut.p, st = p.steps[tut.i], end = tut.i >= p.steps.length - 1;
  const head = `<p class="mute">Mathematical Reasoning · tutorial</p><h2>${esc(T.name)}</h2><div class="toolbar tstages">${TUT_STAGES.map(([k, n]) => `<button class="sm ${tut.stage === k ? '' : 'ghost'}" data-tut="stage" data-k="${k}" aria-current="${tut.stage === k}">${n}</button>`).join('')}<button class="link" data-tut="exit">Back to Maths</button></div>`;
  const title = `${p.a} ${T.op} ${p.b}`; let body;
  if (tut.stage === 'practice') body = tutPracticeHTML(T, p, title);
  else {
    const asking = tut.stage === 'fill' && tutNeeds(st).length > 0;
    body = `<h3 class="tq">${title}</h3><div class="twork"><div>${tutGrid(p, tut.i, asking)}</div>${tutJotter(p)}</div>
    <div class="tsay" aria-live="polite">${tut.last ? `<p class="${tut.lastOk ? 'good' : 'tbad'}">${inl(tut.last)}</p>` : ''}<p>${inl(asking ? st.ask : st.say)}</p></div>
    <p class="mute note">Step ${tut.i + 1} of ${p.steps.length}</p><div class="toolbar">${tut.stage === 'watch' && tut.i ? '<button class="ghost" data-tut="back">Back</button>' : ''}${asking ? `<button data-tut="check">Check</button>${tut.miss > 1 ? '<button class="ghost" data-tut="show">Show me this step</button>' : ''}`
      : !end ? `<button data-tut="next" id="tutnext">${tut.i ? 'Next step' : 'Start'}</button>`
      : tut.stage === 'watch' ? '<button data-tut="stage" data-k="fill" id="tutnext">Your turn</button>' : '<button data-tut="stage" data-k="practice" id="tutnext">Practice questions</button><button class="ghost" data-tut="stage" data-k="fill">Fill in another one</button>'}</div>`;
  }
  return `<div class="lesson tut" style="--sc:${SECTIONS.maths.col}">${head}${body}</div>`;
}
function tutPracticeHTML(T, p, title) {
  if (tut.k >= tut.qs.length) return `<h3 class="tq">${tut.ok} out of ${tut.qs.length}</h3><p>${tut.ok === tut.qs.length ? 'All correct. You have this method.' : tut.ok >= tut.qs.length - 1 ? 'Nearly all of them. One more round should do it.' : 'Fill in another one step by step, then try again.'}</p><div class="toolbar">${T.next && tut.ok >= tut.qs.length - 1 ? `<button data-tut="open" data-id="${T.next}" id="tutnext">Step up: two-digit divisors</button>` : ''}<button class="ghost" data-tut="stage" data-k="practice">${tut.qs.length} more questions</button><button class="ghost" data-tut="stage" data-k="fill">Fill in another one</button></div>`;
  const R = tut.res, ans = p.answer + (p.rem ? ' r ' + p.rem : '');
  return `<p class="mute note">Question ${tut.k + 1} of ${tut.qs.length} · work it out on paper, then type the answer</p><h3 class="tq">${title}</h3>
  <form id="tutform" class="typed"><input id="tutans" autocomplete="off" aria-label="Your answer" value="${esc(R ? R.raw : '')}" ${R ? 'disabled' : ''}>${R ? '' : ' <button>Check</button>'}</form>
  ${p.kind === 'div' && !R ? '<p class="mute note">If there is a remainder, type it like 25 r 3.</p>' : ''}<p class="flash" id="tutmsg"></p>
  ${R ? `<div class="fb ${R.ok ? 'fb-good' : 'fb-bad'}"><h3>${R.ok ? 'Correct.' : `Not this time. ${title} = ${ans}`}</h3>${R.ok ? '' : `${R.near ? `<p>${esc(R.near)}</p>` : ''}<div class="twork"><div>${tutGrid(p, p.steps.length - 1, false)}</div><ol class="tlist">${p.steps.slice(1).map(s => `<li>${inl(s.say)}</li>`).join('')}</ol></div>`}<div class="toolbar"><button data-tut="pnext" id="tutnext">${tut.k + 1 < tut.qs.length ? 'Next question' : 'See how you went'}</button></div></div>` : ''}`;
}
function renderTut() { $('#app').innerHTML = tutorialHTML(); tutFocus(); }
function tutFocus() { const bx = [...document.querySelectorAll('.tbox')].sort((a, b) => a.dataset.n - b.dataset.n), el = bx.find(x => x.classList.contains('bad')) || bx.find(x => !x.value) || bx[0] || $('#tutans:not([disabled])') || $('#tutnext'); if (el) el.focus(); }
function tutStep(by) {
  tut.i = Math.max(0, Math.min(tut.p.steps.length - 1, tut.i + by)); tut.vals = {}; tut.bad = []; tut.miss = 0;
  const end = tut.i === tut.p.steps.length - 1;
  tutNote(end && by > 0 ? (tut.stage === 'watch' ? { watched: 1 } : { filled: (tutRec(tut.id).filled || 0) + 1 }) : null); renderTut();
}
function tutCheck() {
  const st = tut.p.steps[tut.i], need = tutNeeds(st), key = w => w.r + ',' + w.c;
  const empty = need.filter(w => !String(tut.vals[key(w)] ?? '').trim());
  if (empty.length) { tut.last = empty.length === need.length ? 'Type a digit in each box first.' : 'Fill in every box first.'; tut.lastOk = false; tut.bad = []; renderTut(); return; }
  tut.bad = need.filter(w => String(tut.vals[key(w)]) !== String(w.v)).map(key);
  if (tut.bad.length) { tut.miss++; tut.last = tut.bad.length > 1 ? 'Not yet. Look again at the red boxes.' : 'Not yet. Look again at the red box.'; tut.lastOk = false; tutNote(null); renderTut(); return; }
  tut.last = 'Yes. ' + st.say; tut.lastOk = true; tutStep(1);
}
function tutAnswer(raw) {
  if (!tut || tut.res || tut.stage !== 'practice') return; const v = tutParse(raw), p = tut.p;
  if (!v) { $('#tutmsg').textContent = p.kind === 'div' ? 'Type a number, or a number and remainder like 25 r 3.' : 'Type the answer as a number.'; return; }
  const ok = v.q === p.answer && v.r === p.rem;
  tut.res = { raw: raw.trim(), ok, near: !ok && v.q === p.answer ? (p.rem && !v.r ? 'You had the main part right, but something is left over.' : 'You had the main part right. Check the remainder.') : '' }; if (ok) tut.ok++;
  const o = tutRec(tut.id); tutNote({ n: (o.n || 0) + 1, ok: (o.ok || 0) + (ok ? 1 : 0) }); renderTut();
}
function tutClick(t) {
  const a = t.dataset.tut;
  if (a === 'open') return openTut(t.dataset.id);
  if (!tut) return;
  if (a === 'exit') { tutNote(null); if (tutCanSave()) save(); tut = null; go('maths'); }
  else if (a === 'stage') { tutNote(null); openTut(tut.id, t.dataset.k); }
  else if (a === 'next') { tut.last = ''; tutStep(1); } else if (a === 'back') { tut.last = ''; tutStep(-1); }
  else if (a === 'check') tutCheck();
  else if (a === 'show') { tut.last = tut.p.steps[tut.i].say; tut.lastOk = true; tutStep(1); }
  else if (a === 'pnext') {
    tut.k++; tut.res = null;
    if (tut.k < tut.qs.length) tut.p = tutBuild(tut.id, tut.qs[tut.k]); else tutNote({ best: Math.max(tutRec(tut.id).best || 0, tut.ok), rounds: (tutRec(tut.id).rounds || 0) + 1 });
    renderTut(); window.scrollTo(0, 0);
  }
}
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-tut]'); if (t) tutClick(t); });
document.addEventListener('submit', e => { if (e.target.id === 'tutform') { e.preventDefault(); tutAnswer($('#tutans').value); } });
document.addEventListener('input', e => {
  const el = e.target; if (!tut || !el.matches || !el.matches('.tbox')) return;
  el.value = el.value.replace(/\D/g, '').slice(-1); tut.vals[el.dataset.k] = el.value; el.classList.remove('bad');
  if (el.value) { const nx = document.querySelector(`.tbox[data-n="${+el.dataset.n + 1}"]`); if (nx) nx.focus(); }
});
document.addEventListener('focusin', e => { if (e.target.matches && e.target.matches('.tbox')) e.target.select(); });
document.addEventListener('keydown', e => {
  const el = e.target; if (!tut || !el.matches || !el.matches('.tbox')) return;
  if (e.key === 'Enter') { e.preventDefault(); tutCheck(); }
  else if (e.key === 'Backspace' && !el.value) { const pv = document.querySelector(`.tbox[data-n="${+el.dataset.n - 1}"]`); if (pv) { e.preventDefault(); pv.focus(); } }
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { const all = [...document.querySelectorAll('.tbox')], nx = all[all.indexOf(el) + (e.key === 'ArrowLeft' ? -1 : 1)]; if (nx) { e.preventDefault(); nx.focus(); } }
});
function tutStatus(id) { const r = tutRec(id); return r.best != null ? `best ${r.best} of ${TUT_QS}` : r.filled ? 'filled one in' : r.watched ? 'watched' : r.n ? 'started practice' : 'not started'; }
function tutListHTML() {
  return `<h3>Tutorials</h3><p class="mute note">Learn a written method step by step. These are extra, not part of today's session.</p><div class="skills" style="margin-bottom:26px">${Object.entries(TUTS).map(([id, T]) => `<div class="skill" style="--sc:${SECTIONS.maths.col}"><div><b>${esc(T.name)}</b><div class="mute note">${esc(T.blurb)}</div></div><span class="mute note">${esc(tutStatus(id))}</span><div class="toolbar"><button class="sm" data-tut="open" data-id="${id}">Open</button></div></div>`).join('')}</div><h3>Skills</h3>`;
}
function tutParentsHTML() {
  const L = Object.entries(TUTS).filter(([id]) => (S.tutorials || {})[id]);
  return `<h3>Maths tutorials</h3>${L.length ? `<table class="stack"><thead><tr><th>Tutorial</th><th>Got to</th><th class="n">Practice correct</th><th>Last used</th></tr></thead><tbody>${L.map(([id, T]) => { const r = tutRec(id); return `<tr><td>${esc(T.name)}</td><td>${esc(tutStatus(id))}</td><td class="n">${r.n ? `${r.ok} of ${r.n}` : '–'}</td><td>${esc((r.d || '').split('-').reverse().join('/'))}</td></tr>`; }).join('')}</tbody></table>` : '<p class="mute">Not opened yet.</p>'}`;
}

/* ================= Blitz ================= */
/* Blitz: fast 4-minute rounds between the sections of the daily session.
   Arithmetic: all four operations, levels 1 to 8, answered out loud (webcam microphone) or typed.
   Spelling: the word is read aloud with a sentence, Joe types it; missed words come back next time.
   Uses app.js globals at call time: S, save, esc, $, day, dayNextButton, logSecs, today, view. */

const BLITZ_MINS = 4;
const BZ_LEVELS = 8, SP_LEVELS = 7;

/* ---------- arithmetic ---------- */
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const rnz = (a, b) => { let n; do n = rnd(a, b); while (n % 10 === 0); return n; }; // never ends in 0
const BZ_TABLES = [3, 4, 6, 7, 8, 9, 12]; // from level 3 the tables leave out the giveaways (1, 2, 5, 10, 11)
function bzQuestion(level) {
  const op = pick(['+', '−', '×', '÷']);
  let a, b, ans;
  const L = Math.max(1, Math.min(BZ_LEVELS, level));
  // levels 3 to 7: adding always carries and taking away always borrows, so nothing can be read straight off
  const until = (f, good) => { let r; do r = f(); while (L >= 3 && L <= 7 && !good(...r)); return r; };
  if (op === '+') {
    [a, b] = until(({ 1: () => [rnd(1, 10), rnd(1, 10)], 2: () => [rnd(11, 89), rnd(2, 9)], 3: () => { const x = rnd(11, 60); return [x, rnd(11, 99 - x)]; },
      4: () => [rnd(15, 99), rnd(15, 99)], 5: () => [rnd(120, 899), rnd(25, 499)], 6: () => [rnd(1200, 8999), rnd(150, 4999)],
      7: () => [rnd(12000, 89999), rnd(1500, 49999)], 8: () => [rnd(12, 99) / 10, rnd(105, 999) / 100] })[L], (x, y) => x % 10 + y % 10 >= 10);
    ans = a + b;
  } else if (op === '−') {
    [a, b] = until(({ 1: () => { const x = rnd(5, 20); return [x, rnd(1, x - 1)]; }, 2: () => [rnd(21, 99), rnd(2, 9)], 3: () => { const x = rnd(40, 99); return [x, rnd(11, x - 10)]; },
      4: () => { const x = rnd(50, 99); return [x, rnd(12, x - 8)]; }, 5: () => { const x = rnd(300, 999); return [x, rnd(45, x - 50)]; },
      6: () => { const x = rnd(2000, 9999); return [x, rnd(250, x - 200)]; }, 7: () => { const x = rnd(20000, 99999); return [x, rnd(2500, x - 1000)]; },
      8: () => { const x = rnd(300, 999) / 100; return [x, rnd(105, Math.round(x * 100) - 50) / 100]; } })[L], (x, y) => x % 10 < y % 10);
    ans = a - b;
  } else if (op === '×') {
    [a, b] = ({ 1: () => [pick([2, 5, 10]), rnd(1, 10)], 2: () => [rnd(2, 10), rnd(2, 10)], 3: () => [pick(BZ_TABLES), pick(BZ_TABLES)], 4: () => [rnz(13, 49), rnd(3, 9)],
      5: () => [rnz(23, 98), rnd(3, 9)], 6: () => [rnz(12, 25), rnz(12, 19)],
      7: () => Math.random() < 0.5 ? [rnz(112, 498), rnd(3, 9)] : [rnz(21, 49), rnz(12, 29)], 8: () => [rnd(12, 99) / 10, rnd(3, 9)] })[L]();
    if (Math.random() < 0.5 && L < 8) [a, b] = [b, a];
    ans = a * b;
  } else {
    let q;
    ({ 1: () => { b = pick([2, 5, 10]); q = rnd(1, 10); }, 2: () => { b = rnd(2, 10); q = rnd(2, 10); }, 3: () => { b = pick(BZ_TABLES); q = pick(BZ_TABLES); },
      4: () => { b = rnd(3, 9); q = rnz(12, 23); }, 5: () => { b = rnd(3, 9); q = rnz(24, 99); }, 6: () => { b = rnz(12, 25); q = rnz(3, 19); },
      7: () => { b = rnd(3, 9); q = rnz(151, 999); }, 8: () => { b = rnd(3, 9); q = rnz(12, 99) / 10; } })[L]();
    a = +(b * q).toFixed(2); ans = q;
  }
  const fix = n => +(+n).toFixed(2);
  return { a: fix(a), b: fix(b), op, ans: fix(ans), text: `${bzFmt(fix(a))} ${op} ${bzFmt(fix(b))}` };
}
const bzFmt = n => Number.isInteger(n) ? n.toLocaleString('en-AU') : String(n);

/* spoken numbers → value ("forty two", "one hundred and five", "3 point 5", "1,200") */
const NUMW = { zero: 0, oh: 0, nought: 0, one: 1, won: 1, two: 2, to: 2, too: 2, three: 3, four: 4, for: 4, fore: 4, five: 5, six: 6, seven: 7, eight: 8, ate: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fourty: 40,
  fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
function parseSpoken(t) {
  t = String(t).toLowerCase().replace(/(\d),(\d)/g, '$1$2').replace(/-/g, ' ').replace(/[^a-z0-9. ]/g, ' ').trim();
  const nums = t.match(/\d+(\.\d+)?/g);
  if (nums) return parseFloat(nums[nums.length - 1]); // digits recognised directly: take the last number said
  const words = t.split(/\s+/).filter(w => w && w !== 'and' && w !== 'a' && w !== 'is' && w !== 'equals' && w !== 'it\'s' && w !== 'its' && w !== 'um');
  let total = 0, cur = 0, seen = false, dec = null;
  for (const w of words) {
    if (w === 'point') { dec = ''; continue; }
    if (dec !== null) { if (w in NUMW && NUMW[w] < 10) dec += NUMW[w]; continue; }
    if (w in NUMW) { cur += NUMW[w]; seen = true; }
    else if (w === 'hundred') { cur = (cur || 1) * 100; seen = true; }
    else if (w === 'thousand') { total += (cur || 1) * 1000; cur = 0; seen = true; }
  }
  if (!seen) return null;
  const v = total + cur;
  return dec ? parseFloat(v + '.' + dec) : v;
}

/* ---------- spelling (Australian English) ---------- */
const SPELL = {
  // Level 1 sits around the Junior Spelling Bee's Level 3; level 2 around its Level 4 (where "ferocity" is); then harder.
  1: [['conscience', 'Her conscience told her to own up.'], ['rhythm', 'The drummer kept a steady rhythm.'], ['awkward', 'There was an awkward pause.'], ['bruise', 'He had a bruise on his knee.'],
    ['cemetery', 'The old cemetery is on the hill.'], ['colleague', 'Mum went to lunch with a colleague.'], ['definite', 'We need a definite answer by Friday.'], ['desperate', 'The thirsty dog was desperate for water.'],
    ['exaggerate', 'Don\'t exaggerate how big the fish was.'], ['February', 'February is the shortest month.'], ['guarantee', 'The fridge has a two-year guarantee.'], ['harass', 'The seagulls began to harass us for chips.'],
    ['hindrance', 'The wind was a hindrance in the race.'], ['interrupt', 'Please don\'t interrupt the speaker.'], ['leisure', 'Reading is my favourite leisure activity.'], ['lightning', 'Lightning lit up the sky.'],
    ['mischievous', 'The mischievous puppy hid my sock.'], ['nuisance', 'The flies were a real nuisance.'], ['occurrence', 'Snow is a rare occurrence in Sydney.'], ['parliament', 'Parliament passed the new law.'],
    ['privilege', 'It is a privilege to be captain.'], ['pronunciation', 'Check the pronunciation in the dictionary.'], ['queue', 'We waited in a long queue.'], ['sacrifice', 'She made a sacrifice for her team.'],
    ['sincerely', 'I sincerely hope you feel better.'], ['twelfth', 'Today is my twelfth birthday.']],
  2: [['ferocity', 'The storm hit with great ferocity.'], ['velocity', 'The rocket reached a huge velocity.'], ['curiosity', 'Curiosity made him open the box.'], ['generosity', 'We thanked them for their generosity.'],
    ['audacity', 'He had the audacity to cut in line.'], ['tenacity', 'Her tenacity won her the match.'], ['voracious', 'He is a voracious reader.'], ['precocious', 'The precocious child read at three.'],
    ['meticulous', 'She kept meticulous notes.'], ['ambiguous', 'The question was ambiguous.'], ['anonymous', 'The gift came from an anonymous donor.'], ['judicious', 'Make a judicious choice.'],
    ['malicious', 'The rumour was malicious and untrue.'], ['ominous', 'Dark, ominous clouds gathered.'], ['treacherous', 'The mountain path was treacherous.'], ['siege', 'The castle was under siege.'],
    ['seize', 'Seize the chance while you can.'], ['weird', 'We heard a weird noise.'], ['sieve', 'Pour the pasta through a sieve.'], ['rehearsal', 'The play\'s rehearsal ran late.'],
    ['occasionally', 'We occasionally eat out.'], ['vengeance', 'The villain swore vengeance.'], ['sovereign', 'The sovereign ruled the land.'], ['camouflage', 'The lizard\'s camouflage hid it well.'],
    ['controversial', 'The decision was controversial.'], ['hypocrisy', 'Saying one thing and doing another is hypocrisy.']],
  3: [['acquiesce', 'Eventually she had to acquiesce.'], ['buoyant', 'The life jacket kept him buoyant.'], ['catastrophe', 'The flood was a catastrophe for the town.'], ['chrysalis', 'The butterfly broke out of its chrysalis.'],
    ['connoisseur', 'He is a connoisseur of cheese.'], ['dilemma', 'She faced a difficult dilemma.'], ['embarrassment', 'His face went red with embarrassment.'], ['exhilarate', 'The roller coaster will exhilarate you.'],
    ['fluorescent', 'He wore a fluorescent vest.'], ['gauge', 'The fuel gauge showed empty.'], ['hierarchy', 'There is a hierarchy in a wolf pack.'], ['idiosyncrasy', 'Humming while he works is his idiosyncrasy.'],
    ['liaison', 'She is the liaison between the two schools.'], ['maintenance', 'The lift is closed for maintenance.'], ['manoeuvre', 'It took skill to manoeuvre the boat.'], ['millennium', 'A millennium is a thousand years.'],
    ['minuscule', 'There was a minuscule crack in the glass.'], ['mnemonic', 'A mnemonic helps you remember.'], ['onomatopoeia', 'Buzz is an example of onomatopoeia.'], ['pharaoh', 'The pharaoh was buried in a pyramid.'],
    ['playwright', 'The playwright wrote a new play.'], ['rhinoceros', 'A rhinoceros charged across the plain.'], ['silhouette', 'We saw his silhouette at the window.'], ['surveillance', 'The bank is under surveillance.'],
    ['vacuum', 'Please vacuum the lounge room.'], ['questionnaire', 'Fill in the questionnaire.']],
  4: [['aesthetic', 'The building has a modern aesthetic.'], ['bureaucracy', 'The form was lost in the bureaucracy.'], ['chauffeur', 'A chauffeur drove the car.'], ['choreography', 'The dance had clever choreography.'],
    ['cylindrical', 'The tank is cylindrical.'], ['effervescent', 'The drink was cold and effervescent.'], ['entrepreneur', 'The entrepreneur started three companies.'], ['euphemism', '"Passed away" is a euphemism.'],
    ['hypothesis', 'Test your hypothesis with an experiment.'], ['iridescent', 'The beetle\'s shell was iridescent.'], ['kaleidoscope', 'Colours shifted in the kaleidoscope.'], ['labyrinth', 'They got lost in the labyrinth.'],
    ['lieutenant', 'The lieutenant gave the order.'], ['mayonnaise', 'Add mayonnaise to the sandwich.'], ['obsequious', 'The obsequious waiter bowed again.'], ['paraphernalia', 'Fishing paraphernalia filled the boot.'],
    ['perseverance', 'Perseverance helped her finish the race.'], ['quarantine', 'The new puppy went into quarantine.'], ['reconnaissance', 'The scouts went on a reconnaissance mission.'], ['rendezvous', 'We will rendezvous at noon.'],
    ['sacrilegious', 'Some thought the joke was sacrilegious.'], ['susceptible', 'Babies are susceptible to colds.'], ['unanimous', 'The vote was unanimous.'], ['xylophone', 'He played a tune on the xylophone.'],
    ['ubiquitous', 'Phones are ubiquitous these days.'], ['conscientious', 'She is a conscientious student.']],
  5: [['archipelago', 'Indonesia is a huge archipelago.'], ['bougainvillea', 'Pink bougainvillea covered the fence.'], ['cappuccino', 'Dad ordered a cappuccino.'], ['chrysanthemum', 'She gave Mum a chrysanthemum.'],
    ['diphthong', 'The "oi" in coin is a diphthong.'], ['gnocchi', 'We had gnocchi for dinner.'], ['haemoglobin', 'Haemoglobin carries oxygen in blood.'], ['idiosyncratic', 'His style was idiosyncratic.'],
    ['liquorice', 'Liquorice is black and chewy.'], ['pneumonia', 'He was in hospital with pneumonia.'], ['psychology', 'She studies psychology.'], ['pterodactyl', 'A pterodactyl was a flying reptile.'],
    ['rhododendron', 'The rhododendron flowered in spring.'], ['subpoena', 'The witness received a subpoena.'], ['synonymous', 'His name is synonymous with courage.'], ['vacillate', 'Don\'t vacillate; choose one.'],
    ['zucchini', 'Grate the zucchini into the batter.'], ['bouquet', 'The bride carried a bouquet.'], ['eucalyptus', 'Koalas eat eucalyptus leaves.'], ['ingenious', 'What an ingenious idea.'],
    ['sesquipedalian', 'A sesquipedalian word is a very long one.'], ['onomatopoeic', '"Splash" is an onomatopoeic word.'], ['phosphorescent', 'The waves were phosphorescent at night.'], ['acquaintance', 'He is an acquaintance from football.'],
    ['mischievousness', 'Her mischievousness got her in trouble.'], ['entrepreneurial', 'She has an entrepreneurial spirit.']]
};

/* ---------- speech ---------- */
let bzVoice = null;
function pickVoice() {
  const vs = (window.speechSynthesis && speechSynthesis.getVoices()) || [];
  bzVoice = vs.find(v => /en-AU/i.test(v.lang) && /natural/i.test(v.name)) || vs.find(v => /en-AU/i.test(v.lang)) || vs.find(v => /en-GB/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null;
}
if (window.speechSynthesis) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
function bzSay(text, rate = 0.9) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); if (bzVoice) u.voice = bzVoice; u.lang = (bzVoice && bzVoice.lang) || 'en-AU'; u.rate = rate;
  if (bz) bz.speaking = true;
  u.onend = u.onerror = () => { if (bz) { bz.speaking = false; bz.quietUntil = Date.now() + 900; const h = $('#bzheard'); if (h) h.textContent = ''; } };
  speechSynthesis.speak(u);
}
const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, recOn = false;
function micStart(onHeard, onState) {
  if (!Rec) { onState('none'); return; }
  micStop();
  rec = new Rec(); rec.lang = 'en-AU'; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 3;
  rec.onresult = e => {
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i], alts = [...r].map(x => x.transcript);
      onHeard(alts, r.isFinal);
    }
  };
  rec.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { recOn = false; onState('blocked'); } else if (e.error === 'network') { recOn = false; onState('offline'); } };
  rec.onend = () => { if (recOn) { try { rec.start(); } catch (x) {} } }; // keep listening for the whole Blitz
  recOn = true; try { rec.start(); onState('on'); } catch (x) { onState('none'); }
}
function micStop() { recOn = false; if (rec) { try { rec.abort(); } catch (x) {} rec = null; } }

/* ---------- state ---------- */
function bzState() {
  S.blitz = S.blitz || {};
  const b = S.blitz;
  b.arith = b.arith || { level: 3 }; // starts at level 3: his Year 3 report has addition and multiplication 'working beyond'
  b.spell = b.spell || { level: 1, missed: {}, right: {} };
  b.log = b.log || [];
  if (b.voice === undefined) b.voice = true;
  if (b.voiceSpell === undefined) b.voiceSpell = false;
  return b;
}

/* ---------- running a Blitz ---------- */
let bz = null;
function startBlitz(kind, mins = BLITZ_MINS) { if (tutor) closeTutor();
  const st = bzState();
  bz = { kind, start: Date.now(), dur: mins * 60000, inDay: dayOn(), n: 0, ok: 0, level: kind === 'arith' ? st.arith.level : st.spell.level, recent: [], misses: [], heard: '' };
  session = { kind: 'blitz' };
  view = { name: 'blitz' };
  if (kind === 'arith') { bz.q = bzQuestion(bz.level); bz.t0 = Date.now(); }
  else { bz.used = new Set(); bz.q = nextWord(); }
  renderBlitz();
  if (kind === 'arith' && st.voice) micStart(onHeard, micState);
  if (kind === 'spell' && st.voiceSpell) micStart(onHeardSpell, micState);
  if (kind === 'spell') setTimeout(() => sayWord(), 300);
  tickBlitz();
}
function micState(s) { bz && (bz.mic = s); const el = $('#bzmic'); if (el) el.innerHTML = micLabel(); }
function micLabel() {
  if (!bz) return '';
  const s = bz.mic;
  return s === 'on' ? (bz.kind === 'spell' ? '🎤 Listening: spell it out letter by letter' : '🎤 Listening: say the answer') : s === 'blocked' ? 'The microphone is blocked. Type your answers.' : s === 'offline' ? 'Voice answers aren\'t working right now. Type your answers.' : s === 'none' ? 'Voice answers don\'t work in this browser. Type your answers.' : '';
}
function tickBlitz() {
  if (!bz || view.name !== 'blitz') return;
  const left = Math.max(0, bz.dur - (Date.now() - bz.start));
  const el = $('#bzleft'); if (el) el.textContent = Math.floor(left / 60000) + ':' + String(Math.floor(left / 1000) % 60).padStart(2, '0');
  if (left <= 0) { endBlitz(); return; }
  setTimeout(tickBlitz, 250);
}
function renderBlitz() {
  const st = bzState(), arith = bz.kind === 'arith';
  $('#app').innerHTML = `<div class="mental blitz"><div class="qhead"><span><b>${arith ? 'Arithmetic' : 'Spelling'} Blitz</b> <span class="mute">· level ${bz.level}</span></span><span><b id="bzleft">${Math.floor(bz.dur / 60000)}:00</b> left · <b id="bzscore">${bz.ok}</b> right</span></div>
  ${arith ? `<form id="bzform"><div class="mq" id="bzq">${esc(bz.q.text)} =</div><input id="bzans" autocomplete="off" inputmode="decimal" aria-label="Your answer"><button>Enter</button></form>
    <p class="mute" id="bzmic" aria-live="polite">${micLabel()}</p><p class="mute" id="bzheard"></p>
    <div class="toolbar"><button class="ghost" data-act="bz-pass">Pass</button><button class="ghost" data-act="bz-voice">${st.voice ? 'Turn voice off' : 'Answer by voice'}</button></div>`
    : `<form id="bzform"><p class="mute" id="bzsent">${esc(blankSentence(bz.q))}</p><input id="bzans" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Type the word"><button>Enter</button></form>
    <p class="mute" id="bzmic" aria-live="polite">${st.voiceSpell ? micLabel() : ''}</p><p class="mute" id="bzheard"></p>
    <div class="toolbar"><button class="ghost" data-act="bz-say">Hear it again</button>${bz.q[2] ? '<button class="ghost" data-act="bz-mean">Meaning</button>' : ''}<button class="ghost" data-act="bz-pass">Pass</button><button class="ghost" data-act="bz-voice">${st.voiceSpell ? 'Turn voice off' : 'Spell out loud'}</button></div>`}
  <div id="bzfb" class="flash" aria-live="polite">${bz.lastFb || ''}</div></div>`;
  const inp = $('#bzans'); inp && inp.focus();
}
function blankSentence(w) { return w[1].replace(new RegExp('\\b' + w[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i'), '_____'); }
function onHeard(alts, final) {
  if (!bz || bz.kind !== 'arith') return;
  const el = $('#bzheard'); if (el) el.textContent = 'Heard: ' + alts[0];
  for (const t of alts) { const v = parseSpoken(t); if (v !== null && Math.abs(v - bz.q.ans) < 1e-9) { answerArith(v, true); return; } }
  // not the right answer: put what was heard in the box, so a mishearing never counts against him
  if (final) { const v = parseSpoken(alts[0]); const i = $('#bzans'); if (v !== null && i) { i.value = bzFmt(v).replace(/,/g, ''); if (el) el.textContent = `Heard ${bzFmt(v)}. Press Enter if that's your answer, or say it again.`; i.focus(); } }
}
/* spelled-out letters ("f e r o c i t y", "eff ee are oh...", "double r").
   The speech engine sends a spelled word in pieces (often one final result per pause), so the letters
   are built up across results for the current word, not read from one result at a time. */
const LETTER_WORDS = { a: 'a', ay: 'a', aye: 'a', eh: 'a', hey: 'a', b: 'b', bee: 'b', be: 'b', bea: 'b', c: 'c', see: 'c', sea: 'c', cee: 'c', si: 'c', d: 'd', dee: 'd', de: 'd',
  e: 'e', ee: 'e', f: 'f', eff: 'f', ef: 'f', g: 'g', gee: 'g', ji: 'g', h: 'h', aitch: 'h', haitch: 'h', heych: 'h',
  i: 'i', eye: 'i', j: 'j', jay: 'j', jae: 'j', k: 'k', kay: 'k', kaye: 'k', l: 'l', el: 'l', ell: 'l', elle: 'l', m: 'm', em: 'm', emm: 'm', n: 'n', en: 'n',
  o: 'o', oh: 'o', owe: 'o', p: 'p', pee: 'p', pea: 'p', pe: 'p', q: 'q', queue: 'q', cue: 'q', kew: 'q',
  r: 'r', are: 'r', ar: 'r', arr: 'r', s: 's', es: 's', ess: 's', t: 't', tea: 't', tee: 't', ti: 't', u: 'u', you: 'u', yew: 'u', ewe: 'u', v: 'v', vee: 'v', ve: 'v',
  w: 'w', doubleyou: 'w', dub: 'w', x: 'x', ex: 'x', eggs: 'x', y: 'y', why: 'y', wye: 'y', z: 'z', zed: 'z', zee: 'z', zedd: 'z' };
const SPELL_RESET = /\b(start again|start over|restart|clear( it)?|scratch that|wrong|oops)\b/i;
function parseLetters(t) {
  const raw = String(t).replace(/[^A-Za-z ]/g, ' ').split(/\s+/).filter(Boolean);
  const w = raw.map(x => x.toLowerCase());
  // a sentence (e.g. the word being read out, picked up by the mic) is not spelling: mostly non-letter words
  const isL = (x, k) => LETTER_WORDS[x] || x === 'double' || /^[A-Z]{2,4}$/.test(raw[k]);
  if (w.length >= 3 && w.filter(isL).length / w.length < 0.6) return null;
  let out = '';
  for (let i = 0; i < w.length; i++) {
    if (w[i] === 'double' && i + 1 < w.length) { const nx = LETTER_WORDS[w[i + 1]]; if (nx === 'u') out += 'w'; else if (nx) out += nx + nx; i++; continue; }
    if (LETTER_WORDS[w[i]]) out += LETTER_WORDS[w[i]];
    else if (w.length === 1 && w[i].length > 1 && !/^[A-Z]+$/.test(raw[i])) return null; // he said a whole word, not letters
    else if (/^[A-Z]{2,4}$/.test(raw[i])) out += w[i]; // the engine ran a few spoken letters together in capitals ("FER")
  }
  return out || null;
}
// one step of building the spelled word: buf = letters already final for this word
function spellStep(buf, alts, final, word) {
  if (alts.some(t => SPELL_RESET.test(t))) return { buf: '', cand: '', reset: true };
  const parsed = alts.map(parseLetters).filter(Boolean);
  if (!parsed.length) return { buf, cand: buf };
  const pick = parsed.find(p => word.startsWith(buf + p)) || parsed[0]; // prefer the engine's reading that fits what came before
  const cand = buf + pick;
  return { buf: final ? cand : buf, cand, done: parsed.some(p => buf + p === word) };
}
function onHeardSpell(alts, final) {
  if (!bz || bz.kind !== 'spell' || bz.speaking || Date.now() < (bz.quietUntil || 0)) return; // not the read-out word echoing back
  const el = $('#bzheard'), word = bz.q[0].toLowerCase();
  if (bz.spFor !== word) { bz.spFor = word; bz.spBuf = ''; }
  const r = spellStep(bz.spBuf, alts, final, word);
  bz.spBuf = r.buf;
  const i = $('#bzans');
  if (r.reset) { if (i) i.value = ''; if (el) el.textContent = 'Cleared. Spell it again from the start.'; return; }
  if (r.done) { bz.spBuf = ''; answerSpell(bz.q[0]); return; }
  if (!r.cand) return;
  if (i) i.value = r.cand;
  if (el) el.textContent = 'Heard: ' + r.cand.split('').join(' ') + (final && r.cand.length >= word.length ? '. Fix it if needed, then press Enter. Say "start again" to clear.' : '');
}
function answerArith(v, byVoice) {
  const q = bz.q, secs = (Date.now() - bz.t0) / 1000, ok = Math.abs(v - q.ans) < 1e-9;
  bz.n++; if (ok) bz.ok++;
  bz.recent.push({ ok, secs });
  if (!ok) bz.misses.push(`${q.text} = ${bzFmt(q.ans)}`);
  bz.lastFb = ok ? (secs < 4 ? 'Correct, and quick!' : 'Correct.') : `${esc(q.text)} = <b>${esc(bzFmt(q.ans))}</b>${byVoice ? ` (heard ${esc(bzFmt(v))})` : ''}`;
  adapt(BZ_LEVELS, 6, [0, 4, 5, 9, 11, 13, 16, 18, 20][bz.level] || 10); // seconds each, typing included; 6 on level 3 held him there at 93% right
  bz.q = bzQuestion(bz.level); bz.t0 = Date.now();
  const qel = $('#bzq'); if (qel) { qel.textContent = bz.q.text + ' ='; $('#bzscore').textContent = bz.ok; $('#bzfb').innerHTML = bz.lastFb; const i = $('#bzans'); i.value = ''; i.focus(); const h = $('#bzheard'); if (h) h.textContent = ''; }
  else renderBlitz();
}
// every few answers: move up if accurate and quick, down if struggling
function adapt(max, every, fastSecs) {
  if (bz.recent.length < every) return;
  const r = bz.recent.splice(0), acc = r.filter(x => x.ok).length / r.length, avg = r.reduce((s, x) => s + x.secs, 0) / r.length;
  if (acc >= 0.85 && (!fastSecs || avg <= fastSecs) && bz.level < max) { bz.level++; bz.lastFb += ' <b>Level up!</b>'; }
  else if (acc < 0.6 && bz.level > 1) bz.level--;
}
function nextWord() {
  const st = bzState().spell;
  const due = Object.keys(st.missed).filter(w => !bz.used.has(w));
  let w = null;
  if (due.length && Math.random() < 0.5) w = findWord(pick(due));
  if (!w) {
    const all = spellPool(bz.level), pool = all.filter(x => !bz.used.has(x[0]) && (st.right[x[0]] || 0) < 2);
    w = pick(pool.length ? pool : all.filter(x => !bz.used.has(x[0])).concat(all).slice(0, 24));
  }
  bz.used.add(w[0]); bz.t0 = Date.now(); return w;
}
function sayWord() { if (bz && bz.kind === 'spell') bzSay(`${bz.q[0]}. ${bz.q[1]} ${bz.q[0]}.`); }
function sayMeaning() { if (bz && bz.kind === 'spell' && bz.q[2]) bzSay(`${bz.q[0]}. ${bz.q[2]}.`); }
function answerSpell(raw) {
  const w = bz.q, st = bzState().spell, secs = (Date.now() - bz.t0) / 1000;
  const ok = raw.trim().toLowerCase() === w[0].toLowerCase();
  bz.n++; if (ok) bz.ok++;
  bz.recent.push({ ok, secs });
  if (ok) { st.right[w[0]] = (st.right[w[0]] || 0) + 1; if (st.missed[w[0]] && st.right[w[0]] >= 2) delete st.missed[w[0]]; }
  else { st.missed[w[0]] = (st.missed[w[0]] || 0) + 1; st.right[w[0]] = 0; bz.misses.push(w[0]); }
  bz.lastFb = ok ? 'Correct.' : `It's spelled <b>${esc(w[0])}</b>${raw.trim() ? ` (you wrote ${esc(raw.trim())})` : ''}.`;
  adapt(SP_LEVELS, 8, 0);
  bz.q = nextWord(); renderBlitz(); setTimeout(sayWord, ok ? 150 : 1200);
}
function endBlitz() {
  if (!bz) return;
  micStop(); if (window.speechSynthesis) speechSynthesis.cancel();
  const b = bz, st = bzState(), mins = Math.max(1, Math.round((Date.now() - b.start) / 60000));
  if (b.kind === 'arith') st.arith.level = b.level; else st.spell.level = b.level;
  if (b.n) st.log.push({ d: today(), kind: b.kind, n: b.n, ok: b.ok, secs: Math.round((Date.now() - b.start) / 1000), level: b.level, miss: b.misses.slice(0, 20) });
  if (st.log.length > 400) st.log = st.log.slice(-400);
  logSecs((Date.now() - b.start) / 1000); save();
  bz = null; session = null; view = { name: 'done' };
  $('#app').innerHTML = `<div class="res"><h2>${b.ok} right out of ${b.n}</h2><p>${b.kind === 'arith' ? 'Arithmetic' : 'Spelling'} Blitz, level ${b.level}. ${b.n ? Math.round(b.ok / b.n * 100) + '% correct.' : ''}</p>
    ${b.misses.length ? `<p class="mute">${b.kind === 'arith' ? 'To practise' : 'Words to practise'}: ${b.misses.slice(0, 8).map(esc).join(', ')}</p>` : ''}
    <div class="toolbar">${b.inDay && dayOn() ? dayNextButton() : '<button data-act="home">Home</button>'}</div></div>`;
}
function stopBlitz() { if (bz) { bz.dur = 0; endBlitz(); } }

/* parents page */
function blitzParentsHTML() {
  const st = bzState(), recent = st.log.slice(-10).reverse();
  const missed = Object.entries(st.spell.missed).sort((a, b) => b[1] - a[1]).slice(0, 15).map(x => x[0]);
  return `<h3>Blitz</h3><p class="mute">Arithmetic level ${st.arith.level} of ${BZ_LEVELS} · Spelling level ${st.spell.level} of ${SP_LEVELS}</p>
  ${recent.length ? `<table class="stack"><thead><tr><th>Day</th><th>Blitz</th><th>Level</th><th>Right</th><th>Per minute</th></tr></thead><tbody>${recent.map(r => `<tr><td>${esc(dmy(r.d))}</td><td>${r.kind === 'arith' ? 'Arithmetic' : 'Spelling'}</td><td>${r.level}</td><td>${r.ok}/${r.n}</td><td>${(r.ok / Math.max(1, r.secs / 60)).toFixed(1)}</td></tr>`).join('')}</tbody></table>` : '<p class="mute">No Blitzes yet.</p>'}
  ${missed.length ? `<p>Spelling words to practise: ${missed.map(esc).join(', ')}</p>` : ''}`;
}

/* events (wired from app.js) */
document.addEventListener('submit', e => {
  if (!bz || e.target.id !== 'bzform') return;
  e.preventDefault();
  const v = $('#bzans').value;
  if (bz.kind === 'arith') { if (v.trim() === '') return; const n = parseSpoken(v); answerArith(n === null ? NaN : n, false); }
  else { if (v.trim() === '') return; answerSpell(v); }
});
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'); if (!t || !bz) return;
  const a = t.dataset.act;
  if (a === 'bz-pass') { if (bz.kind === 'arith') answerArith(NaN, false); else answerSpell(''); }
  else if (a === 'bz-say') { sayWord(); $('#bzans') && $('#bzans').focus(); }
  else if (a === 'bz-mean') { sayMeaning(); $('#bzans') && $('#bzans').focus(); }
  else if (a === 'bz-voice') {
    const st = bzState(), k = bz.kind === 'spell' ? 'voiceSpell' : 'voice'; st[k] = !st[k]; save();
    if (st[k]) micStart(bz.kind === 'spell' ? onHeardSpell : onHeard, micState); else { micStop(); bz.mic = ''; }
    renderBlitz();
  }
});

/* ================= Tutor ================= */
/* "Ask the tutor" on a question (hints only until he has answered), and "Go deeper" on a topic, which always ends with
   three questions he has to answer before the panel closes. Answers can be typed or spoken (press the mic, talk). */
const TUTOR_MAX_TURNS = 8;
let tutor = null;
function plain(t) { return String(t || '').replace(/\*\*/g, '').replace(/\|/g, ' ').replace(/\s+/g, ' ').trim(); }
function itemContext(it, s) {
  if (!it) return null;
  return {
    stem: plain(it.stem) + (it.box ? ' [box: ' + plain(it.box) + ']' : '') + (it.figure ? ' (There is a picture with this question.)' : ''),
    ...(s && s.typedMode ? { options: [], answer: plain(it.options[it.answer]), picked: s.typed ? `"${s.typed}" (typed)` : null } : { options: (it.options || []).map(o => typeof o === 'string' ? plain(o) : '(a picture)'), answer: it.answer, picked: s ? s.picked : null }),
    answered: !!(s && s.checked),
    explain: (it.methods || []).map(m => (m.name ? m.name + ': ' : '') + (m.steps || []).map(plain).join(' ')).join(' / ').slice(0, 1500),
    ...(it.why && s && it.why[s.picked] ? { why: plain(it.why[s.picked] + (it.fix ? ' The one that can’t: ' + it.fix : '')) } : {}),
    ...(hasPics(it) ? { ref: it.generated ? { sk: it.skill, t: it.tier, sd: it.seed, g: it.kind || 'old' } : { id: it.id } } : {}) // enough to redraw the picture for the tutor
  };
}
const hasPics = it => !!(it.figure || (it.options || []).some(o => o && typeof o === 'object'));
/* ---- a question's picture, and its picture choices with their letters, as one PNG: the tutor is sent it, and Joe can open it ---- */
function svgImage(src) {
  return new Promise(done => {
    const svg = safeSVG(src); if (!svg) return done(null);
    const el = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement; if (el.nodeName !== 'svg') return done(null);
    const vb = (el.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number), w = vb.length === 4 ? vb[2] : parseFloat(el.getAttribute('width')), h = vb.length === 4 ? vb[3] : parseFloat(el.getAttribute('height'));
    if (!(w > 0 && h > 0)) return done(null);
    el.setAttribute('width', w * 3); el.setAttribute('height', h * 3); if (vb.length !== 4) el.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const im = new Image(); im.onload = () => done({ im, w, h }); im.onerror = () => done(null); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(el));
  });
}
async function questionPic(it) {
  const fig = it.figure ? await svgImage(it.figure) : null, opts = await Promise.all((it.options || []).map(o => o && typeof o === 'object' ? svgImage(o.svg) : null)), got = opts.map((o, i) => [o, i]).filter(x => x[0]);
  if ((it.figure && !fig) || got.length !== (it.options || []).filter(o => o && typeof o === 'object').length || (!fig && !got.length)) return null; // all of it or none: half a picture would mislead
  const W = 720, fit = (p, w, h) => { const k = Math.min(w / p.w, h / p.h, 2.2); return [p.w * k, p.h * k]; }, F = fig ? fit(fig, W - 40, 360) : [0, 0];
  const cols = got.length > 4 ? 3 : got.length || 1, cell = W / cols, big = Math.max(1, ...got.map(([o]) => Math.max(o.w, o.h))), k = Math.min((cell - 56) / big, 2.2), ch = got.length ? Math.max(...got.map(([o]) => o.h)) * k + 26 : 0;
  const c = document.createElement('canvas'), top = fig ? F[1] + 30 : 10; c.width = W; c.height = Math.ceil(top + ch * Math.ceil(got.length / cols)); const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); if (fig) x.drawImage(fig.im, 20, 10, F[0], F[1]);
  x.fillStyle = '#111'; x.font = 'bold 22px Arial, sans-serif'; x.textBaseline = 'top';
  got.forEach(([o, i], n) => { const X = (n % cols) * cell, Y = top + Math.floor(n / cols) * ch; x.fillText(LETTERS[i], X + 12, Y + 6); x.drawImage(o.im, X + 40, Y + 6, o.w * k, o.h * k); });
  return c.toDataURL('image/png');
}
async function tutorPics(misses) { // for each question he missed: its picture, or null
  return Promise.all((misses || []).slice(0, 6).map(async m => { try { const f = m.ref; if (!f) return null; const it = f.id ? itemById(f.id) : genItem(f.sk, f.t, f.sd, f.g); return it ? await questionPic(it) : null; } catch (e) { return null; } }));
}
/* the passage behind a missed reading question, sent to the tutor when it opens. Only the passage's id is kept with his progress. */
function passageFor(id) {
  const set = BANK.sets.find(x => x.id === id); if (!set) return null;
  const text = (set.texts ? set.texts.map(t => `[${t.label}${t.title ? ': ' + t.title : ''}]\n${t.text}`).join('\n\n') : `${set.intro ? set.intro + '\n\n' : ''}${String(set.text || '').replace(/\[\[(\d+)\]\]/g, '(gap $1)')}`) + (set.sentences ? '\n\nSentences to choose from:\n' + set.sentences.map(x => `${x.label}) ${x.text}`).join('\n') : '');
  return { id, title: plain(set.title || ''), text: text.slice(0, 9000) };
}
function revisitHTML() {
  if (day) return '';
  const open = (S.revisit || []).map((r, i) => ({ r, i })).filter(x => !x.r.done && x.r.d >= addDays(today(), -2));
  if (!open.length) return '';
  return `<div class="card revisitcard"><h3>Another look</h3><p>We said we'd come back to ${open.length === 1 ? 'this' : 'these'}. A short deeper dive with the tutor, then 3 questions.</p><div class="toolbar">${open.map(x => `<button data-tutor="revisit" data-i="${x.i}">${esc(x.r.topic)}</button>`).join('')}</div></div>`;
}
function openTutor(i) {
  if (!window.claude || !window.claude.tutor) { alert('The tutor needs the internet and a sign-in.'); return; }
  const r = (S.revisit || [])[i]; if (!r || day) return;
  tutor = { ri: i, mode: 'deeper', topic: r.topic, ctx: { topic: r.topic, misses: r.misses }, msgs: [], turns: 0, busy: false, quiz: null, qi: 0, qok: [], t0: Date.now() };
  tutor.msgs.push({ role: 'user', content: 'I want another look at ' + r.topic + '.' });
  const t = tutor; t.busy = true; renderTutor();
  tutorPics(t.ctx.misses).then(P => { if (tutor !== t) return; t.pics = P; t.ctx = Object.assign({}, t.ctx, { misses: (t.ctx.misses || []).slice(0, 6).map((m, i) => { const { ref, ...q } = m; return P[i] ? Object.assign(q, { image: P[i].split(',')[1] }) : q; }), passages: [...new Set((t.ctx.misses || []).slice(0, 6).map(m => m.set).filter(Boolean))].slice(0, 4).map(passageFor).filter(Boolean) }); }, () => {}).then(() => { if (tutor !== t) return; t.busy = false; tutorSend(null); });
}
/* the pictures from the questions he missed, numbered as the tutor sees them */
const tutorPicsHTML = t => (t.pics || []).some(Boolean) && !t.quiz ? `<details class="tpics" ${t.picsShut ? '' : 'open'}><summary>Pictures from your questions</summary><div>${t.pics.map((p, i) => p ? `<figure><figcaption>Question ${i + 1}</figcaption><img src="${p}" alt="Picture for question ${i + 1}"></figure>` : '').join('')}</div></details>` : '';
function tfmt(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); }
function tutorSay(text) { if (S.tutorSpeak) bzSay(String(text).replace(/\*\*/g, ''), 1); }
function renderTutor() {
  let el = $('#tutor'); if (!tutor) { if (el) el.remove(); micStop(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'tutor'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Tutor'); document.body.appendChild(el); }
  const t = tutor, q = t.quiz && t.quiz[t.qi];
  const log = t.msgs.slice(1).map(m => `<div class="tm ${m.role === 'user' ? 'tme' : 'tai'}">${tfmt(m.content)}</div>`).join('') + (t.busy ? '<div class="tm tai mute">…</div>' : '');
  const quizDone = t.quiz && t.qi >= t.quiz.length;
  let body;
  if (t.quiz && !quizDone) {
    body = `<div class="tquiz"><p class="mute">Question ${t.qi + 1} of ${t.quiz.length}</p><p class="tq">${tfmt(q.q)}</p>${t.fb ? `<p class="${t.fb.ok ? 'good' : 'bad'}">${t.fb.ok ? 'Correct!' : 'Not quite. The answer is ' + esc(q.answer) + '.'}</p><div class="toolbar"><button data-tutor="qnext">${t.qi + 1 < t.quiz.length ? 'Next question' : 'Finish'}</button></div>`
      : `<form id="tform" class="tin"><input id="tinput" autocomplete="off" placeholder="Your answer" aria-label="Your answer"><button type="button" class="ghost" data-tutor="mic" title="Say it">🎤</button><button>Check</button></form>`}</div>`;
  } else if (quizDone) {
    body = `<div class="tquiz"><h3>${t.qok.filter(Boolean).length} out of ${t.quiz.length}</h3><div class="toolbar"><button data-tutor="close">Done</button></div></div>`;
  } else {
    const capped = t.mode === 'deeper' && t.turns >= TUTOR_MAX_TURNS;
    body = `<div class="tlog" id="tlog">${log}</div>${capped ? '<p class="mute">Time to show what you\'ve learnt.</p>' : `<form id="tform" class="tin"><input id="tinput" autocomplete="off" placeholder="Type or press 🎤 and talk" aria-label="Message the tutor" ${t.busy ? 'disabled' : ''}><button type="button" class="ghost" data-tutor="mic" title="Talk instead of typing" ${t.busy ? 'disabled' : ''}>🎤</button><button ${t.busy ? 'disabled' : ''}>Send</button></form>`}
      <p id="theard" class="mute note"></p>`;
  }
  const deep = t.mode === 'deeper' && !t.quiz, canLeave = !deep || t.turns < 2;
  el.innerHTML = `<div class="thead"><b>Tutor</b><span class="mute"> · ${esc(t.topic)}</span><label class="tspk"><input type="checkbox" data-tutor="speak" ${S.tutorSpeak ? 'checked' : ''}> Read aloud</label>
    ${deep ? `<button class="small" data-tutor="finish" ${t.busy || t.turns < 1 ? 'disabled' : ''}>Finish · 3 questions</button>` : ''}${canLeave && !(t.quiz && !quizDone) ? '<button class="ghost small" data-tutor="close" aria-label="Close">✕</button>' : ''}</div>${tutorPicsHTML(t)}${body}`;
  const tp = el.querySelector('.tpics'); if (tp) tp.addEventListener('toggle', () => { t.picsShut = !tp.open; });
  const lg = $('#tlog'); if (lg) lg.scrollTop = lg.scrollHeight;
  const inp = $('#tinput'); if (inp && !t.busy) inp.focus();
}
async function tutorSend(text) {
  const t = tutor; if (!t || t.busy || (text !== null && !String(text).trim())) return;
  if (text !== null) t.msgs.push({ role: 'user', content: String(text).trim().slice(0, 1000) });
  t.busy = true; renderTutor();
  try {
    const r = await window.claude.tutor(t.mode, t.ctx, t.msgs);
    if (tutor !== t) return;
    t.msgs.push({ role: 'assistant', content: r.text }); t.turns++; tutorSay(r.text);
    if (t.mode === 'deeper' && t.turns >= TUTOR_MAX_TURNS) { t.busy = false; renderTutor(); return tutorQuiz(); }
  } catch (e) { if (tutor === t) t.msgs.push({ role: 'assistant', content: (e && e.message) || 'The tutor couldn\'t answer just now.' }); }
  if (tutor === t) { t.busy = false; renderTutor(); }
}
async function tutorQuiz() {
  const t = tutor; if (!t || t.busy) return;
  t.busy = true; renderTutor();
  try {
    const r = await window.claude.tutor('quiz', t.ctx, t.msgs);
    if (tutor !== t) return;
    t.quiz = r.quiz; t.qi = 0; t.fb = null; tutorSay(t.quiz[0].q);
  } catch (e) { if (tutor === t) t.msgs.push({ role: 'assistant', content: 'I couldn\'t write the questions just then. Press Finish to try again.' }); }
  if (tutor === t) { t.busy = false; renderTutor(); }
}
function normAns(x) { return String(x || '').toLowerCase().replace(/^(the answer is|it's|it is|answer)\s+/, '').replace(/[^a-z0-9./-]+/g, ' ').trim().replace(/\.$/, ''); }
function tutorCheck(raw) {
  const t = tutor, q = t.quiz[t.qi]; if (!raw.trim()) return;
  const a = normAns(raw), wants = [q.answer].concat(q.accept || []).map(normAns);
  const num = parseSpoken(raw);
  const ok = wants.includes(a) || wants.some(w => w.length > 2 && a.split(' ').includes(w)) || (num !== null && wants.some(w => w !== '' && !isNaN(+w) && Math.abs(+w - num) < 1e-9));
  t.qok.push(ok); t.fb = { ok }; micStop(); renderTutor();
}
function tutorLog() {
  const t = tutor; if (!t) return;
  if (t.quiz && t.qi >= t.quiz.length && S.revisit && S.revisit[t.ri]) S.revisit[t.ri].done = true;
  if (t.turns || t.quiz) {
    S.tutor = (S.tutor || []).concat([{ d: today(), m: 'revisit', topic: t.topic, turns: t.turns, mins: Math.round((Date.now() - t.t0) / 60000), q: t.quiz ? t.qok.filter(Boolean).length + '/' + t.quiz.length : '' }]).slice(-80);
    save();
  }
}
function closeTutor() { tutorLog(); tutor = null; if (window.speechSynthesis) speechSynthesis.cancel(); renderTutor(); document.querySelectorAll('.revisitcard').forEach(el => { const h = revisitHTML(); if (h) el.outerHTML = h; else el.remove(); }); }
function tutorMic() {
  const btn = document.querySelector('[data-tutor=mic]'), h = $('#theard'), inp = $('#tinput');
  if (window.speechSynthesis) speechSynthesis.cancel();
  if (recOn) { micStop(); if (btn) btn.classList.remove('on'); return; }
  micStart((alts, final) => {
    if (inp) inp.value = alts[0];
    if (h) h.textContent = final ? '' : 'Listening…';
    if (final) {
      micStop(); if (btn) btn.classList.remove('on');
      if (tutor && tutor.quiz && tutor.qi < tutor.quiz.length && !tutor.fb) tutorCheck(alts[0]); else tutorSend(alts[0]);
    }
  }, st => { if (h) h.textContent = st === 'on' ? 'Listening… talk now.' : st === 'blocked' ? 'The microphone is blocked.' : st === 'offline' ? 'Voice needs the internet.' : 'Voice isn\'t available here: type instead.'; if (st === 'on' && btn) btn.classList.add('on'); });
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-tutor]'); if (!b) return;
  const k = b.dataset.tutor;
  if (k === 'revisit') { e.preventDefault(); openTutor(+b.dataset.i); }
  else if (k === 'close') closeTutor();
  else if (k === 'finish') tutorQuiz();
  else if (k === 'mic') tutorMic();
  else if (k === 'qnext') { tutor.qi++; tutor.fb = null; if (tutor.qi < tutor.quiz.length) tutorSay(tutor.quiz[tutor.qi].q); renderTutor(); }
});
document.addEventListener('change', e => { if (e.target.matches && e.target.matches('[data-tutor=speak]')) { S.tutorSpeak = e.target.checked; save(); if (!S.tutorSpeak && window.speechSynthesis) speechSynthesis.cancel(); } });
document.addEventListener('submit', e => {
  if (e.target.id !== 'tform') return; e.preventDefault();
  const v = $('#tinput').value; if (!tutor) return;
  if (tutor.quiz && tutor.qi < tutor.quiz.length) tutorCheck(v); else tutorSend(v);
});
function tutorParentsHTML() {
  const L = (S.tutor || []).slice(-12).reverse();
  return `<h2>Tutor</h2>${L.length ? `<table class="stack"><tr><th>Day</th><th>Kind</th><th>Topic</th><th>Replies</th><th>Minutes</th><th>End quiz</th></tr>${L.map(r => `<tr><td>${esc(dmy(r.d))}</td><td>${r.m === 'help' ? 'Help' : 'Another look'}</td><td>${esc(r.topic)}</td><td>${r.turns}</td><td>${r.mins}</td><td>${esc(r.q || '–')}</td></tr>`).join('')}</table>` : '<p class="mute">Not used yet.</p>'}<p class="mute note">Spending stops for the day at a set limit.</p>`;
}

/* The Premier's Spelling Bee list is stored privately (it's copyright), not in the site files: it loads after sign-in
   and joins the Blitz levels: Bee Level 3 with level 1, Level 4 with level 2, Level 5 with level 3. */
let BEE = null, BEE_SR = null;
setTimeout(() => { if (window.claude && window.claude.list) { window.claude.list('bee').then(d => { if (d) BEE = d; }); window.claude.list('beeSenior').then(d => { if (d) BEE_SR = d; }); } }, 1500);
/* Levels: 1 = own words + Bee Junior L3, 2 = + Junior L4, 3 = + Junior L5, 4 = own + Senior L3, 5 = own + Senior L4,
   6 = Senior L5, 7 = Senior L6. Without the private lists (offline, signed out) the own words stand in. */
function spellPool(level) {
  const L = Math.max(1, Math.min(SP_LEVELS, +level || 1)), own = SPELL[Math.min(L, 5)];
  const jr = BEE && L <= 3 && BEE[String(L + 2)], sr = BEE_SR && L >= 4 && BEE_SR[String(L - 1)];
  if (L >= 6) return (sr && sr.length) ? sr : own;
  return own.concat(jr || [], sr || []);
}
function findWord(word) { for (let L = 1; L <= SP_LEVELS; L++) { const f = spellPool(L).find(x => x[0] === word); if (f) return f; } return null; }

/* ---------- today's session ---------- */
let day = null;
const sessionMins = () => S.sessionMins || 40;
function dayBlocks() {
  const mins = sessionMins(), sec = todaySection(), main = mins - 5, blocks = [{ kind: 'mental', mins: 5, label: 'Mental maths sprint' }];
  if (sec === 'reading' && unusedSets().length) blocks.push({ kind: 'reading', mins: main, label: 'Reading passages' });
  else {
    const pool = skillsIn(sec === 'reading' ? 'maths' : sec).filter(hasLadder), open = pool.filter(x => !isDone(x.id));
    const rank = (open.length ? open : pool).sort((a, b) => mastery(a.id) - mastery(b.id) || (S.skills[a.id]?.n || 0) - (S.skills[b.id]?.n || 0));
    // weakest first, but a skill that was in each of this section's last MAX_RUN sessions sits this one out
    const rest = restingSkills(sec), fresh = rank.filter(x => !rest.has(x.id)), sk = fresh.length >= 2 ? fresh : fresh.concat(rank.filter(x => rest.has(x.id)));
    const a = sk[0], b = sk[1] || sk[0];
    // and a short mixed review: one question each from up to six other skills he has met, least recently practised first (Alex, 25/12/2026).
    // With fewer than three to mix, one skill he is already strong in, as before.
    const mix = reviewMix(sec, [a && a.id, b && b.id]), rv = mix.length >= 3 ? mix[0] : reviewSkill(sec, [a && a.id, b && b.id]), rvMins = rv ? REVIEW_MINS : 0, work = main - rvMins, half = Math.round(work / 2);
    if (a) blocks.push({ kind: 'skill', skill: a.id, mins: half, label: `${SECTIONS[a.section].name}: ${a.kidName || a.name}` });
    if (b) blocks.push({ kind: 'skill', skill: b.id, mins: work - half, label: `${SECTIONS[b.section].name}: ${b.kidName || b.name}` });
    if (rv && mix.length >= 3) blocks.push({ kind: 'skill', skill: rv.id, mins: rvMins, review: true, mix: mix.map(x => x.id), mi: 0, label: 'Mixed review' });
    else if (rv) blocks.push({ kind: 'skill', skill: rv.id, mins: rvMins, review: true, label: `Review: ${rv.kidName || rv.name}` });
  }
  // Blitz: 4 fast minutes added on top of the session, in a break between sections
  // spelling in the first break, arithmetic in the second (on reading days, which have one break, arithmetic goes at the end)
  const spell = { kind: 'blitz', bz: 'spell', mins: BLITZ_MINS, label: 'Spelling Blitz' }, arith = { kind: 'blitz', bz: 'arith', mins: BLITZ_MINS, label: 'Arithmetic Blitz' };
  blocks.splice(1, 0, spell);
  if (blocks.length >= 4) blocks.splice(3, 0, arith); else blocks.push(arith);
  return blocks;
}
const MAX_RUN = 2, REVIEW_MINS = 5, REVIEW_MIX = 6;
function restingSkills(sec) {
  const last = (S.plan || []).filter(p => p.sec === sec).slice(-MAX_RUN);
  if (last.length < MAX_RUN) return new Set();
  return new Set(last[0].skills.filter(id => last.every(p => p.skills.includes(id))));
}
function lastPractised() { const m = {}; for (const a of S.attempts) if (!a.mk && (!m[a.sk] || a.d > m[a.sk])) m[a.sk] = a.d; return m; }
function reviewMix(sec, exclude) {
  const lp = lastPractised();
  return skillsIn(sec).filter(hasLadder).filter(x => !exclude.includes(x.id) && (S.skills[x.id]?.n || 0) >= 5 && !isDone(x.id))
    .sort((a, b) => (lp[a.id] || '').localeCompare(lp[b.id] || '') || mastery(b.id) - mastery(a.id)).slice(0, REVIEW_MIX);
}
function reviewSkill(sec, exclude) {
  const lp = lastPractised();
  const c = skillsIn(sec).filter(hasLadder).filter(x => !exclude.includes(x.id) && !isDone(x.id) && (S.skills[x.id]?.n || 0) >= 5 && mastery(x.id) >= 0.5);
  return c.sort((a, b) => (lp[a.id] || '').localeCompare(lp[b.id] || '') || mastery(b.id) - mastery(a.id))[0] || null;
}
function startDay() { day = { blocks: dayBlocks(), sec: todaySection(), i: -1, start: Date.now() }; nextBlock(); tickDay(); }
/* Joe can start anywhere in the plan. The part he picks goes first; the rest keep their order but are re-dealt so that short
   parts (sprint, Blitzes) still fall between the long ones. Nothing is dropped and no times change. */
const isShort = b => b.kind === 'mental' || b.kind === 'blitz';
function orderFrom(blocks, i) {
  if (!(i > 0) || !blocks[i]) return blocks;
  const out = [blocks[i]], rest = blocks.filter((_, k) => k !== i), sh = rest.filter(isShort), lg = rest.filter(b => !isShort(b));
  while (sh.length || lg.length) { const wantShort = !isShort(out[out.length - 1]); out.push((wantShort ? sh.shift() || lg.shift() : lg.shift() || sh.shift())); }
  return out;
}
function startAt(i) {
  if (!day) { day = { blocks: orderFrom(dayBlocks(), i), sec: todaySection(), i: -1, start: Date.now() }; nextBlock(); tickDay(); return; }
  if (i > day.i && day.blocks[i]) { // part-way through: the part he left keeps the time it had
    curBlock().mins = Math.max(1, Math.ceil(day.left / 60000));
    day.blocks = day.blocks.slice(0, day.i).concat(orderFrom(day.blocks.slice(day.i), i - day.i)); day.left = curBlock().mins * 60000;
  }
  resumeDay();
}
function resumeDay() {
  unpauseDay(); const b = curBlock();
  if (!b) { day = null; go('home'); } else if (b.kind === 'mental') startMental(Math.max(1, Math.ceil(blockLeft() / 60000))); else if (b.kind === 'skill') startPractice(b.skill, { max: 999, until: b.until, mix: b.mix }); else if (b.kind === 'reading') nextSetForToday(); else if (b.kind === 'blitz') startBlitz(b.bz, Math.max(1, Math.ceil(blockLeft() / 60000))); else nextBlock();
}
function logPlan(d) { S.plan = (S.plan || []).concat([{ d: today(), sec: d.sec || todaySection(), skills: d.blocks.filter(b => b.kind === 'skill' && !b.review).map(b => b.skill) }]).slice(-250); }
function curBlock() { return day && day.blocks[day.i]; }
const dayOn = () => !!(day && !day.paused); // a session is running now, not just waiting to be carried on
/* Leaving whatever is on screen: what he has done is kept, and a session waits at the same place with the time it had left */
function leaveActivity() {
  const s = session;
  if (s && s.kind === 'timed') ttPause();
  if (bz) endBlitz(); else if (s && s.kind === 'mental') { if (s.n) endMental(); } else if (s && (s.kind === 'practice' || s.kind === 'set') && !(s.kind === 'set' && s.checked) && !s.done) logSecs(Math.min(3600, (Date.now() - s.start) / 1000));
  micStop(); if (window.speechSynthesis) speechSynthesis.cancel();
  if (dayOn() && curBlock()) { day.left = blockLeft(); day.paused = true; }
  session = null; save(); updateDayBar();
}
/* Today's session survives a refresh, a closed tab or a crash: its place (block and time left) is saved with his
   progress, and comes back as "Carry on with today's session", frozen at the time it had left. */
let dayHere = false; // a session has been open on this page, so ending or leaving it here may clear the saved place
function snapDay() {
  try { day; dayHere; } catch (e) { return; } // save() can run before the session code has loaded
  if (window.CLOUD_ROLE === 'parent') return; // a parent saving a setting mustn't touch Joe's place
  if (!day || !curBlock()) { if (S.live && (dayHere || S.live.d !== today())) delete S.live; return; }
  dayHere = true;
  const left = day.paused ? day.left : Math.max(0, curBlock().until - Date.now());
  S.live = { d: today(), blocks: day.blocks, sec: day.sec, i: day.i, left, done: day.done || 0 };
}
function restoreDay() {
  const L = S.live;
  if (day || !L || L.d !== today() || !Array.isArray(L.blocks) || !L.blocks[L.i]) { if (L && L.d !== today()) delete S.live; return; }
  day = { blocks: L.blocks, sec: L.sec, i: L.i, start: Date.now(), paused: true, left: Math.max(0, L.left || 0), done: L.done || 0 }; dayHere = true;
}
window.addEventListener('pagehide', () => { if (day && !day.paused) save(); });
function unpauseDay() {
  if (!day || !day.paused) return;
  const b = curBlock(), left = Math.max(30000, day.left);
  b.until = Date.now() + left;
  const before = day.blocks.slice(0, day.i).reduce((t, x) => t + x.mins, 0) * 60000;
  day.start = Date.now() - before - Math.max(0, b.mins * 60000 - left);
  day.paused = false; tickDay();
}
function nextBlock() {
  day.i++; const b = curBlock();
  if (!b) return endDay();
  b.until = Date.now() + b.mins * 60000;
  updateDayBar();
  if (b.kind === 'mental') startMental(b.mins);
  else if (b.kind === 'skill') startPractice(b.skill, { max: 999, until: b.until, mix: b.mix });
  else if (b.kind === 'blitz') startBlitz(b.bz, b.mins);
  else nextSetForToday();
}
const blockLeft = () => { const b = curBlock(); return b ? Math.max(0, b.until - Date.now()) : 0; };
function dayNextButton() { if (!day) return ''; const nb = day.blocks[day.i + 1], b = curBlock(); const note = b && b.misses && b.misses.length && (b.kind === 'skill' || b.kind === 'reading') ? `<p class="revisit">I think we should come back to <b>${esc(blockTopic(b))}</b> for another look after you finish the other sections.</p>` : ''; return `${note}<button data-act="day-next">${nb ? 'Next: ' + esc(nb.label) : doneToday().length ? 'Finish this session' : 'Finish today\'s session'}</button>`; }
function blockTopic(b) { if (b.kind === 'reading') return 'the reading questions'; if (b.mix) return 'the mixed review'; const sk = BANK.skills[b.skill]; return (sk && (sk.kidName || sk.name)) || 'this topic'; }
function endDay() {
  const again = doneToday().length;
  const mins = Math.round((Date.now() - day.start) / 60000); const done = day.blocks.length;
  day.blocks.filter(b => b.misses && b.misses.length && (b.kind === 'skill' || b.kind === 'reading')).forEach(b => { S.revisit = (S.revisit || []).filter(r => !(r.d === today() && r.topic === blockTopic(b))).concat([{ d: today(), topic: blockTopic(b), skill: b.skill || 'reading', misses: b.misses.slice(-6), done: false }]).slice(-20); });
  logPlan(day); day = null; save(); session = null; updateDayBar();
  $('#app').innerHTML = `<div class="res"><h2>${again ? 'Extra session done!' : 'Session done!'}</h2><p>${mins} minute${mins === 1 ? '' : 's'} of focused practice across ${done} blocks. Well done.</p>${revisitHTML()}<p class="mute">Don't forget a few minutes of touch typing.</p><div class="toolbar"><a class="btnlink" href="${TYPING_URL}" target="_blank" rel="noopener">Open typing</a><button class="ghost" data-act="home">Home</button></div></div><div style="margin-top:28px">${moreHTML()}</div>`;
  view = { name: 'done' };
}
function updateDayBar() {
  const el = $('#daybar'); if (!el) return;
  if (!day || !curBlock() || day.paused) { el.hidden = true; return; }
  const total = Math.max(0, day.start + day.blocks.reduce((t, x) => t + x.mins, 0) * 60000 - Date.now()), left = blockLeft();
  el.hidden = false; el.innerHTML = `<span>${doneToday().length ? 'Extra session' : "Today's session"} · block ${day.i + 1} of ${day.blocks.length}: <b>${esc(curBlock().label)}</b></span><span>${Math.ceil(left / 60000)} min left in this block · ${Math.ceil(total / 60000)} min left today <button class="link small" data-ovr="open" title="For parents: move past this block">Parent: move on</button></span>`;
}
/* ---------- parent override: move past a stuck block (webcam, mic, a trainer fault) ---------- */
function openOverride() {
  if (!day || !curBlock() || $('#override')) return;
  const el = document.createElement('div'); el.id = 'override'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Parent override');
  const nb = day.blocks[day.i + 1];
  el.innerHTML = `<form id="ovform" class="card"><h3>Parent override</h3><p>Move past <b>${esc(curBlock().label)}</b> to ${nb ? '<b>' + esc(nb.label) + '</b>' : 'the end of the session'}. It's noted on the parents page.</p>
    <input id="ovpin" type="password" inputmode="numeric" autocomplete="off" placeholder="Parent PIN" aria-label="Parent PIN">
    <input id="ovwhy" autocomplete="off" placeholder="Reason (optional), e.g. no webcam yet" aria-label="Reason" maxlength="80">
    <p id="ovmsg" class="bad"></p><div class="toolbar"><button>Move on</button><button type="button" class="ghost" data-ovr="close">Cancel</button></div></form>`;
  document.body.appendChild(el); $('#ovpin').focus();
}
async function doOverride() {
  const pin = $('#ovpin').value.trim(), msg = $('#ovmsg');
  const ok = pin && ((S.pinHash && (await hashPin(pin)) === S.pinHash) || (await resetCodeOk(pin)));
  if (!ok) { msg.textContent = 'That PIN is not right.'; $('#ovpin').value = ''; $('#ovpin').focus(); return; }
  const b = curBlock(), why = $('#ovwhy').value.trim().slice(0, 80);
  $('#override').remove();
  if (!day || !b) return;
  S.overrides = (S.overrides || []).concat([{ d: today(), t: new Date().toTimeString().slice(0, 5), block: b.label, why }]).slice(-50); save();
  if (bz) stopBlitz();
  micStop(); if (window.speechSynthesis) speechSynthesis.cancel();
  nextBlock();
}
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-ovr]'); if (!t) return; e.preventDefault(); if (t.dataset.ovr === 'open') openOverride(); else { const o = $('#override'); if (o) o.remove(); } });
document.addEventListener('submit', e => { if (e.target.id === 'ovform') { e.preventDefault(); doOverride(); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#override')) $('#override').remove(); });
function overridesHTML() {
  const L = (S.overrides || []).slice(-10).reverse();
  return L.length ? `<h3>Parent overrides</h3><table class="stack"><tr><th>Day</th><th>Time</th><th>Block skipped</th><th>Reason</th></tr>${L.map(r => `<tr><td>${esc(dmy(r.d))}</td><td>${esc(r.t)}</td><td>${esc(r.block)}</td><td>${esc(r.why || '–')}</td></tr>`).join('')}</table>` : '';
}
let dayTimer = 0;
function tickDay() { clearTimeout(dayTimer); updateDayBar(); if (day) dayTimer = setTimeout(tickDay, 1000); }

/* ---------- practice session ---------- */
function startPractice(skillId, opts = {}) {
  session = { kind: 'practice', skill: skillId, n: 0, max: opts.max || 8, ok: 0, start: Date.now(), queue: opts.queue || null, lesson: !!opts.lesson, until: opts.until || 0, mix: opts.mix || null, tally: [] };
  nextPractice();
}
function mixItem(s) { // a different skill each time, in turn; the turn is kept with the session, so a refresh goes on to the next one
  const b = curBlock(); for (let k = 0; k < s.mix.length; k++) { const id = s.mix[(b.mi || 0) % s.mix.length]; b.mi = (b.mi || 0) + 1; const it = BANK.skills[id] && nextItem(id); if (it) { s.skill = id; return it; } } return null;
}
function nextPractice() {
  const s = session;
  if (s.n >= s.max || (s.queue && !s.queue.length) || (s.until && Date.now() >= s.until)) { logSecs((Date.now() - s.start) / 1000); save(); s.done = true; go({ name: 'summary', section: BANK.skills[s.skill]?.section }); return; }
  const it = s.mix ? mixItem(s) : s.queue ? itemById(s.queue.shift()) : nextItem(s.skill);
  if (!it) {
    const sec = BANK.skills[s.skill]?.section, nx = !s.queue && !s.mix && sec ? nextSkill(sec, s.skill) : null;
    if (nx && s.until && dayOn() && curBlock()) { s.skill = nx.id; const b = curBlock(); b.skill = nx.id; b.label = `${SECTIONS[sec].name}: ${nx.kidName || nx.name}`; updateDayBar(); return nextPractice(); }
    s.doneForNow = !s.queue; s.max = s.n; return nextPractice();
  }
  s.item = it; s.picked = null; s.typed = ''; s.checked = false; s.t0 = Date.now(); s.n++;
  go({ name: 'item', section: it.section });
}
/* ---------- typed answers (maths and thinking practice) ----------
   A question is answered by typing, with no choices on screen, when every choice is short (a number, fraction, time,
   amount, grid square, or a word or two) and the wording doesn't depend on seeing the choices ("which of these…").
   Lessons, statement answers and picture answers stay as choices. Timed tests keep the real test format. */
const TYPED_SECTIONS = ['maths', 'thinking'];
const tnorm = x => plain(String(x == null ? '' : x).replace(/<[^>]*>/g, ' ')).toLowerCase().replace(/[−–—]/g, '-').replace(/\$/g, '').replace(/(\d),(?=\d{3}\b)/g, '$1').replace(/(^|[^\d.])(\d{1,3})((?:[ \u00a0\u202f]\d{3})+)(?![\d/])/g, (m, a, b, c) => a + b + c.replace(/\D/g, '')).replace(/\s*\/\s*/g, '/').replace(/\.$/, '').trim();
function shortChoice(o) {
  if (typeof o !== 'string') return false;
  const t = tnorm(o), w = t.split(' ');
  if (!t || t.length > 18 || /\b(and|or|only|both|neither|nor|not)\b/.test(t) || t.includes(',')) return false;
  return w.length <= 2 || (w.length === 3 && /^-?\d/.test(w[0]));
}
function typedItem(it) {
  if (!it || it.tier === 'lesson' || !TYPED_SECTIONS.includes(it.section) || !Array.isArray(it.options) || it.options.length < 2) return false;
  if (/\b(of these|of the following|closest|options?|choices?|listed|below)\b/i.test(plain(it.stem || ''))) return false;
  return it.options.every(shortChoice);
}
const UNIT = { mins: 'min', minute: 'min', minutes: 'min', hr: 'h', hrs: 'h', hour: 'h', hours: 'h', sec: 's', secs: 's', second: 's', seconds: 's', cent: 'c', cents: 'c', litre: 'l', litres: 'l', liter: 'l', liters: 'l', metre: 'm', metres: 'm', meter: 'm', meters: 'm', gram: 'g', grams: 'g', kilogram: 'kg', kilograms: 'kg', days: 'day', weeks: 'week', years: 'year', months: 'month', dollars: 'dollar', degrees: '°', degree: '°' };
function numVal(t) {
  let m = t.match(/^-?\d*\.?\d+$/); if (m) return +t;
  m = t.match(/^(-?\d+) (\d+)\/(\d+)$/); if (m && +m[3]) return (+m[1] < 0 ? -1 : 1) * (Math.abs(+m[1]) + m[2] / m[3]);
  m = t.match(/^(-?\d+)\/(\d+)$/); if (m && +m[2]) return m[1] / m[2];
  return null;
}
function splitAmount(t) { // "12 cm" -> ["12", "cm"], "1 3/4 hours" -> ["1 3/4", "h"]
  const m = t.match(/^(-?(?:\d+ \d+\/\d+|\d+\/\d+|\d*\.?\d+))\s*([a-z°%²³][a-z°%²³ ]*)?$/);
  if (!m) return null; const u = (m[2] || '').trim(); return [m[1], UNIT[u] || u];
}
const clock = t => { const m = t.replace(/\s+/g, '').match(/^(\d{1,2})[:.](\d{2})(am|pm)?$/); return m ? { hm: +m[1] + ':' + m[2], ap: m[3] || '' } : null; };
// "3.3 recurring" (or repeating, repeater, 3.333...) is 3 1/3
const recurring = t => t.replace(/^(-?\d*)\.(\d)(?:\2*(?:\.{2,}|…)|\2*\s*(?:recurring|repeating|repeater|repeated|repeats))/, (m, w, d) => { const f = d === '3' ? '1/3' : d === '6' ? '2/3' : d + '/9'; return +d % 9 === 0 ? m : (w && w !== '0' ? w + ' ' : '') + f; });
// "sq cm", "cm²", "cm2", "cm squared" and "square centimetres" are all "square cm"
const areaUnit = t => t.replace(/(\d)\s*(mm|cm|km|m)\s*(?:²|\^?2|squared)(?![\w/])/g, '$1 square $2').replace(/\b(?:sq\.?|square)\s*(mm|cm|km|m|millimet(?:re|er)s?|centimet(?:re|er)s?|kilomet(?:re|er)s?|met(?:re|er)s?)\b/g, (_, u) => 'square ' + (u.length < 3 ? u : { mi: 'mm', ce: 'cm', ki: 'km', me: 'm' }[u.slice(0, 2)]));
function typedMatch(it, typed) { // index of the choice the typed answer means, or -1
  const O = it.options.map(o => areaUnit(tnorm(o))), T0 = areaUnit(recurring(tnorm(typed).replace(/\s*[\\\][;'`]+$/, ''))); // a key brushed beside Enter isn't part of the answer if (!T0) return -1;
  const first = O.map(o => o.split(' ')[0]), pre = /^[a-z]+$/.test(first[0]) && O.every(o => o.includes(' ') && first[0] === o.split(' ')[0]) ? first[0] : ''; // "picture 4", "clue 2"
  const cut = x => (pre && x.startsWith(pre + ' ') ? x.slice(pre.length + 1) : x), T = cut(T0), C = O.map(cut);
  let i = C.indexOf(T); if (i >= 0) return i;
  const tc = C.some(c => /\d:\d\d/.test(c)) && clock(T); // a time only when the choices are times ('15.00' is fifteen dollars elsewhere)
  if (tc) { const hits = C.map((c, k) => [clock(c), k]).filter(([c]) => c && c.hm === tc.hm && (!tc.ap || !c.ap || c.ap === tc.ap)); return hits.length === 1 ? hits[0][1] : -1; }
  const loose = x => /[a-z]/.test(x) && !/^\d/.test(x) ? x.replace(/^(?:at |to |in )?(?:the |square )?/, '').replace(/[\s-]+/g, '') : null, lt = loose(T); // "the pool", "square e4", "E 4", "north east"
  if (lt) { const h = C.map((c, k) => [loose(c), k]).filter(([c]) => c === lt); if (h.length === 1) return h[0][1]; }
  const ta = splitAmount(T); if (!ta) return -1;
  const tv = numVal(ta[0]); if (tv == null) return -1;
  const hits = C.map((c, k) => [splitAmount(c), k]).filter(([c]) => c && numVal(c[0]) != null && Math.abs(numVal(c[0]) - tv) < 1e-9 && (!ta[1] || !c[1] || ta[1] === c[1]));
  if (hits.length === 1) return hits[0][1];
  return hits.length ? (hits.find(([c]) => c[0] === ta[0]) || [null, -1])[1] : -1; // two forms of the same number on offer: the form matters
}
function typedHTML(s, it) {
  if (!s.checked) return `<div class="typed"><input id="typed" autocomplete="off" spellcheck="false" placeholder="Type your answer" aria-label="Your answer" value="${esc(s.typed || '')}"></div>`;
  const ok = s.picked === it.answer;
  return `<div class="typed"><p class="${ok ? 'right' : 'wrong'}">Your answer: <b>${esc(s.typed)}</b></p>${ok ? '' : `<p>The answer: <b>${inl(it.options[it.answer])}</b></p>`}</div>`;
}
// explanations name wrong choices as "D (7/10)"; with typed answers there are no letters, so keep just the value
const deLetter = t => typeof t === 'string' ? t.replace(/(^|[\s.;:(])([A-E]) \(([^()]*)\)/g, '$1$3') : t;
const deLetterMethods = ms => (ms || []).map(m => Object.assign({}, m, { steps: (m.steps || []).map(deLetter) }));
function optHTML(o, i, s) {
  const isSvg = typeof o === 'object' && o && o.svg;
  const cls = s.checked ? (i === s.item.answer ? ' right' : i === s.picked ? ' wrong' : '') : (i === s.picked ? ' sel' : '');
  return `<button class="opt${cls}" data-act="pick" data-i="${i}" ${s.checked ? 'disabled' : ''}><span class="ol">${LETTERS[i]}</span><span class="ot">${isSvg ? safeSVG(o.svg) : rich(o)}</span></button>`;
}
function renderItem() {
  const s = session, it = s.item, st = skillState(it.skill), sk = BANK.skills[it.skill];
  const typed = s.typedMode = typedItem(it);
  const fb = s.checked ? `<div class="fb ${s.picked === it.answer ? 'fb-good' : 'fb-bad'}"><h3>${s.picked === it.answer ? pick(['Correct!', 'Yes, that\'s it.', 'Spot on.', 'Nailed it.']) : typed ? 'Not this time.' : `Not this time. The answer is ${LETTERS[it.answer]}.`}</h3>
    ${it.why && it.why[s.picked] ? `<p><b>Your answer:</b> ${inl(it.why[s.picked])}${it.fix ? ' ' + inl('The one that can’t: ' + it.fix) : ''}</p>` : ''}${methodsHTML(typed ? deLetterMethods(it.methods) : it.methods)}${it.trap ? `<p class="watch"><b>Trap:</b> ${inl(typed ? deLetter(it.trap) : it.trap)}</p>` : ''}
    <div class="toolbar"><button data-act="next">Next question</button>${sk?.lesson && s.picked !== it.answer ? `<button class="ghost" data-act="lesson" data-skill="${esc(it.skill)}">Learn this</button>` : ''}${reportLink('Think this question is wrong?')}</div></div>` : '';
  $('#app').innerHTML = `<div class="qhead"><span class="mute">${s.mix && !s.checked ? 'Mixed review' : esc(sk?.kidName || sk?.name || it.skill)} · ${it.secondLook ? 'Second look' : esc(TIER_NAME[it.tier] || '')}</span><span class="mute">Question ${s.n}${s.max < 99 ? ' of ' + s.max : ''}</span></div>
  <div class="q">${stemHTML(it)}${it.figure ? `<div class="fig">${safeSVG(it.figure)}</div>` : ''}${it.needsSketch && !typed ? '<p class="mute note">Tip: sketch this on paper.</p>' : ''}</div>
  ${typed ? typedHTML(s, it) : `<div class="opts${it.options.some(o => typeof o === 'object') ? ' svgopts' : ''}">${it.options.map((o, i) => optHTML(o, i, s)).join('')}</div>`}
  ${s.checked ? fb : `<div class="toolbar"><button data-act="check" ${(typed ? !(s.typed || '').trim() : s.picked == null) ? 'disabled' : ''}>Check</button><button class="ghost" data-act="quit">Stop</button></div>`}`;
  const inp = !s.checked && $('#typed');
  if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); inp.addEventListener('input', () => { s.typed = inp.value; const c = $('[data-act=check]'); if (c) c.disabled = !inp.value.trim(); }); }
}
function checkItem() {
  const s0 = session; if (!s0 || s0.checked) return;
  if (s0.typedMode) { if (!(s0.typed || '').trim()) return; s0.picked = typedMatch(s0.item, s0.typed); }
  const s = session, it = s.item, ok = s.picked === it.answer, secs = Math.round((Date.now() - s.t0) / 1000);
  s.checked = true; if (ok) s.ok++; if (s.mix) s.tally.push([it.skill, ok]);
  const st = ensureHistory(it.skill);
  if (!it.generated) { st.seen.push(it.id); if (st.seen.length > 60) st.seen = st.seen.slice(-60); }
  S.attempts.push({ d: today(), sk: it.skill, id: it.id, t: it.tier, ok: ok ? 1 : 0, s: secs, tg: it.targetSeconds || 0, ...(it.secondLook ? { sl: 1 } : {}), ...(it.seed != null ? { sd: it.seed } : {}), ...(it.kind ? { g: it.kind } : {}), ...(s.picked != null ? { p: s.picked } : {}), ...(s.typedMode ? { ty: String(s.typed || '').slice(0, 16) } : {}) }); // sd/p/ty: rebuild the question and his answer
  if (!it.generated && it.tier !== 'lesson') {
    if (it.secondLook || ok) { if (!st.retired.includes(it.id)) st.retired.push(it.id); delete st.second[it.id]; }
    else st.second[it.id] = addDays(today(), 3);
  }
  if (it.secondLook) { save(); renderItem(); return; } // a second look checks the method stuck; it doesn't move the ladder or the score
  st.n++; if (ok) st.ok++;
  if (!s.lesson && it.tier !== 'lesson' && it.tier !== 'beyond' && TIERS.indexOf(it.tier) >= st.tier) {
    if (ok) { st.miss = 0; st.run++; if (st.run >= 3 && st.tier < 3) { st.tier++; st.run = 0; s.levelUp = TIERS[st.tier]; } }
    else { st.run = 0; st.miss++; if (st.miss >= 2 && st.tier > 0) { st.tier--; st.miss = 0; s.levelDown = TIERS[st.tier]; } }
  }
  if (!ok && s.until && dayOn() && curBlock() && curBlock().kind === 'skill') { const b = curBlock(); (b.misses = b.misses || []).push(itemContext(it, s)); }
  save(); renderItem();
}
function summaryHTML() {
  const s = session, sk = BANK.skills[s.skill];
  return `<div class="res"><h2>${s.n ? `${s.ok}/${s.n} correct` : s.doneForNow ? 'Done for now' : 'Time for the next part'}</h2>${s.levelUp && !s.mix ? `<p class="good">You moved up to <b>${TIER_NAME[s.levelUp]}</b>. Great climbing!</p>` : ''}${s.levelDown && !s.mix ? `<p>We've stepped back to <b>${TIER_NAME[s.levelDown]}</b> to build it up again. That's how ladders work.</p>` : ''}
  ${s.mix ? s.tally.map(([k, ok]) => `<p class="${ok ? 'good' : 'mute'}">${ok ? '✓' : '✗'} ${esc(BANK.skills[k].kidName || BANK.skills[k].name)}</p>`).join('') : `<p class="mute">${esc(sk?.kidName || sk?.name || '')}: ${ladderDots(s.skill)}</p>`}
  ${s.doneForNow && !s.mix ? `<p><b>${GEN_KINDS[s.skill] ? "That's enough of this for today." : skillState(s.skill).tier === 3 ? "You've finished every top-level question in this skill." : "You've done all the questions here for now."}</b> ${GEN_KINDS[s.skill] ? 'There are more tomorrow.' : "New questions will appear here when they're added."}</p>` : ''}
  <div class="toolbar">${s.until && dayOn() ? dayNextButton() : (() => { const nx = (s.doneForNow || isDone(s.skill)) ? nextSkill(sk?.section, s.skill) : null; return (s.doneForNow || isDone(s.skill)) ? (nx ? `<button class="go" data-act="practise" data-skill="${esc(nx.id)}">Next skill: ${esc(nx.kidName || nx.name)}</button>` : '') : `<button data-act="practise" data-skill="${esc(s.skill)}">Keep going</button>`; })()}${sk?.lesson && !s.mix ? `<button class="ghost" data-act="lesson" data-skill="${esc(s.skill)}">Lesson</button>` : ''}<button class="ghost" data-act="home">Home</button></div></div>`;
}

/* ---------- mental maths sprint ---------- */
function startMental(mins = 5) { const m = S.mentalLevel || 'warm'; session = { kind: 'mental', level: m, start: Date.now(), dur: mins * 60000, inDay: dayOn(), n: 0, ok: 0, q: OCGen.mental(m), log: [], t0: Date.now() }; go('mental'); tickMental(); }
function tickMental() { if (!session || session.kind !== 'mental' || view.name !== 'mental') return; const left = Math.max(0, session.dur - (Date.now() - session.start)); const el = $('#mleft'); if (el) el.textContent = Math.floor(left / 60000) + ':' + String(Math.floor(left / 1000) % 60).padStart(2, '0'); if (!left) return endMental(); setTimeout(tickMental, 250); }
function renderMental() {
  const s = session;
  $('#app').innerHTML = `<div class="mental"><div class="qhead"><span class="mute">Mental maths · ${esc(TIER_NAME[s.level])}</span><span><b id="mleft">${Math.floor(s.dur / 60000)}:00</b> left · ${s.ok}/${s.n}</span></div>
  <form id="mform"><div class="mq">${esc(s.q.q)}</div><input id="mans" autocomplete="off" inputmode="${typeof s.q.a === 'number' ? 'decimal' : 'text'}" aria-label="Your answer"><button>Enter</button></form>
  <div id="mfb" class="flash">${s.lastFb || ''}</div><div class="toolbar"><button class="ghost" data-act="mental-stop">Stop</button></div></div>`;
  $('#mans').focus();
}
// the question with its answer filled in, for after a wrong answer (the way to do it is never shown before he answers)
function mentalSay(q) {
  const t = String(q.q).replace(/ \([^()]*type like[^)]*\)/, ''), ans = `<b>${q.money ? '$' : ''}${esc(q.a)}</b>`;
  if (q.say) return `<b>${esc(q.say)}</b>`;
  if (/^Change/.test(t)) return `${esc(t)} is ${ans}`;
  if (/\?/.test(t) && !/=/.test(t)) return `${esc(t)} ${ans}`; // a question in words
  return t.includes('?') ? esc(t).replace('?', ans) : `${esc(t)} = ${ans}`;
}
function answerMental(raw) {
  const s = session, q = s.q, secs = (Date.now() - s.t0) / 1000;
  const norm = v => String(v).trim().replace(/\s+/g, ' ').replace(/[,$c]/g, '').replace(/^0+(?=\d)/, '');
  const same = (x, y) => x === y || (x !== '' && !isNaN(+x) && +x === +y), parts = v => (String(v).match(/\d+/g) || []).map(Number).join(' '); // 7.50 is 7.5
  const ok = same(norm(raw), norm(q.a)) || (q.money && /^\d+$/.test(norm(raw)) && +norm(raw) === Math.round(q.a * 100)) || (typeof q.a !== 'number' && /^\d+[: ]\d+$/.test(q.a) && !/-/.test(raw) && parts(raw) === parts(q.a)); // $3.45 may be typed 345 (cents); 9.52 or 9 52 for 9:52, "4 h 34" for 4 34
  s.n++; if (ok) s.ok++;
  const m = S.mental[q.type] || (S.mental[q.type] = { n: 0, ok: 0, secs: 0 }); m.n++; if (ok) m.ok++; m.secs += secs;
  if (!ok) (s.miss || (s.miss = [])).push(mentalSay(q).replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
  s.lastFb = ok ? (secs < 6 ? 'Correct, and quick!' : 'Correct.') : `Not quite: ${mentalSay(q)}.${q.hint ? ' ' + esc(q.hint) : q.technique ? ' ' + esc(q.technique) + '.' : ''}`;
  s.q = OCGen.mental(s.level); s.t0 = Date.now(); renderMental();
}
function endMental() {
  const s = session; logSecs((Date.now() - s.start) / 1000);
  const acc = s.n ? s.ok / s.n : 0, lv = Object.keys(OCGen.MENTAL_SETS), i = lv.indexOf(s.level);
  let msg = '';
  if (s.n >= (i >= 2 ? 8 : 12) && acc >= (i >= 2 ? 0.85 : 0.9) && i < lv.length - 1) { S.mentalLevel = lv[i + 1]; msg = `Next time you move up to ${TIER_NAME[lv[i + 1]]}.`; }
  else if (s.n >= 6 && acc < (i >= 2 ? 0.5 : 0.6) && i > 0) { S.mentalLevel = lv[i - 1]; msg = `Next time you go back to ${TIER_NAME[lv[i - 1]]} to build it up.`; }
  S.tests.push(Object.assign({ d: today(), kind: 'mental', level: s.level, n: s.n, ok: s.ok }, s.miss ? { miss: s.miss.slice(0, 30) } : {})); save(); session = null;
  $('#app').innerHTML = `<div class="res"><h2>${s.ok} out of ${s.n}</h2><p>${Math.round(acc * 100)}% correct in ${Math.max(1, Math.round((Date.now() - s.start) / 60000))} minute${Math.round((Date.now() - s.start) / 60000) > 1 ? 's' : ''}. ${msg}</p><div class="toolbar">${s.inDay && dayOn() ? dayNextButton() : '<button data-act="mental">Go again</button><button class="ghost" data-act="home">Home</button>'}</div></div>`;
  view = { name: 'done' };
}

/* ---------- reading sets ---------- */
/* A passage is used once. It counts as used when he checks his answers. If he leaves one half done, the same passage comes
   back with his answers still in it. A used passage is never given again, in a session or from the Reading page. */
const setUsed = id => !!S.skills['set:' + id];
const unusedSets = () => BANK.sets.filter(x => x.section === 'reading' && !setUsed(x.id) && !flaggedToday(x.id));
function startSet(id) {
  const set = BANK.sets.find(x => x.id === id); if (!set || setUsed(id)) return;
  const open = S.openSet && S.openSet.id === id ? S.openSet.ans : {};
  session = { kind: 'set', set, ans: Object.assign({}, open), checked: false, start: Date.now() }; S.openSet = { id, ans: session.ans }; save(); go({ name: 'set', section: set.section });
}
function nextSetForToday() {
  const left = unusedSets(), open = S.openSet && left.find(x => x.id === S.openSet.id);
  if (open) return startSet(open.id);
  if (!left.length) return noPassagesLeft();
  // nearest level to his own first, and a different kind of passage from the last one where there is a choice
  const lvl = Math.min(3, Math.max(0, S.readingTier || 0)), gap = x => Math.abs(TIERS.indexOf(x.tier) - lvl), best = Math.min(...left.map(gap));
  const near = left.filter(x => gap(x) === best), other = near.filter(x => x.part !== S.lastPart);
  startSet(pick(other.length ? other : near).id);
}
function noPassagesLeft() { // out of passages part-way through a reading block: use the time on his weakest thinking or maths skill instead
  const b = curBlock(), sk = weakestSkill('thinking') || weakestSkill('maths');
  if (!day || !b || !sk) { session = null; go('reading'); return; }
  b.kind = 'skill'; b.skill = sk.id; b.label = `${SECTIONS[sk.section].name}: ${sk.kidName || sk.name}`; if (blockLeft() < 30000) b.until = Date.now() + 30000;
  updateDayBar(); startPractice(sk.id, { max: 999, until: b.until });
}
/* Reading papers the family owns (coaching papers) are copyright, so they live in the private list behind the logins, not on this
   public site. They join the passages in the bank when they arrive. */
function addPapers(d) { if (!d || !Array.isArray(d.sets)) return; const have = new Set(BANK.sets.map(x => x.id)); d.sets.forEach(x => { if (!have.has(x.id)) BANK.sets.push(Object.assign({ section: 'reading' }, x)); }); if (['home', 'reading', 'parents', 'follow'].includes(view.name)) render(); }
const papersReady = new Promise(res => setTimeout(() => { if (window.claude && window.claude.list) window.claude.list('readingPapers').then(d => { const t = () => BANK.loaded ? (addPapers(d), res()) : setTimeout(t, 200); t(); }, res); else res(); }, 800));
const LOW_PASSAGES = 10;
function lowPassages() { // tell the nightly check before he runs out (at most once a week)
  const n = unusedSets().length; if (n >= LOW_PASSAGES || !S.reports || (S.lowSent && S.lowSent > addDays(today(), -7))) return;
  S.lowSent = today(); S.reports.push({ d: today(), t: new Date().toTimeString().slice(0, 5), id: 'reading-low', auto: true, picked: null, note: `${n} unused reading passages left` });
}
function gapSelect(set, it, s) {
  const v = s.ans[it.id];
  if (set.part === 'gapmatch') return `<select class="gap" aria-label="Gap ${esc(it.gap)}" data-item="${esc(it.id)}" ${s.checked ? 'disabled' : ''}><option value="">${it.gap}</option>${set.sentences.map(x => `<option value="${esc(x.label)}" ${v === x.label ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}</select>`;
  return `<select class="gap" aria-label="Gap ${esc(it.gap)}" data-item="${esc(it.id)}" ${s.checked ? 'disabled' : ''}><option value="">(${it.gap})</option>${it.options.map((o, i) => `<option value="${i}" ${String(v) === String(i) ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
}
function isRight(set, it, v) { return set.part === 'gapmatch' ? v === it.answer : String(v) === String(it.answer); }
function setBody(set, s) { // the texts and answer boxes of a passage; s = { ans, checked }
  let body = '';
  if (set.part === 'cloze' || set.part === 'gapmatch') {
    const byGap = Object.fromEntries(set.items.map(it => [String(it.gap), it]));
    const text = esc(set.text).replace(/\[\[(\d+)\]\]/g, (_, g) => { const it = byGap[g]; if (!it) return '____'; const mark = s.checked ? (isRight(set, it, s.ans[it.id]) ? '<span class="tick">✓</span>' : `<span class="cross">✗ ${set.part === 'gapmatch' ? esc(it.answer) : esc(it.options[it.answer])}</span>`) : ''; return gapSelect(set, it, s) + mark; }).split(/\n+/).map(p => `<p>${p}</p>`).join('');
    body = `<div class="passage">${set.intro ? `<p class="intro">${esc(set.intro)}</p>` : ''}${text}</div>${set.part === 'gapmatch' ? `<div class="sentences"><h3>Sentences</h3>${set.sentences.map(x => `<p><b>${esc(x.label)}</b> ${esc(x.text)}</p>`).join('')}<p class="mute note">One sentence is not needed.</p></div>` : ''}`;
  } else {
    const texts = set.texts ? set.texts.map(t => `<div class="extract"><h3>${esc(t.label)}${t.title ? ' · ' + esc(t.title) : ''}</h3>${esc(t.text).split(/\n+/).map(p => `<p>${p}</p>`).join('')}</div>`).join('') : `<div class="passage">${set.intro ? `<p class="intro">${esc(set.intro)}</p>` : ''}${set.part === 'poem' ? esc(set.text).split(/\n{2,}/).map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('') : esc(set.text).split(/\n+/).map(p => `<p>${p}</p>`).join('')}</div>`;
    const opts = it => it.options || (set.texts || []).map(t => t.label);
    body = `<div class="split"><div class="texts" tabindex="0" aria-label="Reading text">${texts}<div class="morehint">More text below: scroll down in this box ↓</div></div><div class="qs">${set.items.map((it, k) => `<div class="sq"><p><b>${k + 1}.</b> ${esc(it.stem)}</p>${opts(it).map((o, i) => { const val = it.options ? i : o; const sel = String(s.ans[it.id]) === String(val); const right = s.checked && isRight(set, it, val); const wrong = s.checked && sel && !right; return `<label class="ro${right ? ' right' : ''}${wrong ? ' wrong' : ''}"><input type="radio" name="${esc(it.id)}" value="${esc(val)}" ${sel ? 'checked' : ''} ${s.checked ? 'disabled' : ''} data-item="${esc(it.id)}"> ${set.part === 'extracts' ? 'Extract ' + esc(o) : `<b>${LETTERS[i]}</b> ${esc(o)}`}</label>`; }).join('')}${s.checked ? `<p class="mute note">${esc(it.explain || '')}</p>` : ''}</div>`).join('')}</div></div>`;
  }
  return body;
}
function renderSet() {
  const s = session, set = s.set, body = setBody(set, s);
  const score = s.checked ? set.items.filter(it => isRight(set, it, s.ans[it.id])).length : 0;
  $('#app').innerHTML = `<div class="qhead"><span class="mute">${esc(partName(set.part, set))} · ${esc(TIER_NAME[set.tier] || '')}</span><span class="mute">${set.items.length} answers</span></div><h2>${esc(set.title || '')}</h2>${body}
  ${s.checked ? `<div class="fb ${score / set.items.length >= 0.75 ? 'fb-good' : 'fb-bad'}"><h3>${score} out of ${set.items.length}</h3>${(set.part === 'cloze' || set.part === 'gapmatch') ? set.items.map(it => `<p><b>${it.gap}.</b> ${esc(it.explain || '')}</p>`).join('') : ''}<div class="toolbar">${dayOn() && curBlock()?.kind === 'reading' ? (blockLeft() > 4 * 60000 ? `<button data-act="next-set">${unusedSets().length ? 'Next passage' : 'Next'}</button>` : dayNextButton()) : '<button data-act="home">Home</button>'}${reportLink('Think an answer is wrong?')}</div></div>` : `<div class="toolbar"><button data-act="check-set">Check my answers</button><button class="ghost" data-act="quit">Stop</button></div>`}`;
}
function blanksLeft() { // a passage is only used once, so warn before it is checked with gaps
  const s = session, n = s.set.items.filter(it => s.ans[it.id] == null || s.ans[it.id] === '').length, b = document.querySelector('[data-act=check-set]'); if (!n || s.sure) return false;
  s.sure = true; if (b) { b.textContent = `${n} not answered. Check anyway?`; b.classList.add('ghost'); } return true;
}
function checkSet() {
  const s = session, set = s.set; if (s.checked) return; s.checked = true;
  const right = set.items.filter(it => isRight(set, it, s.ans[it.id])).length, pct = Math.round(right / set.items.length * 100);
  set.items.forEach(it => { const ok = isRight(set, it, s.ans[it.id]); const st = skillState(it.skill || 'R'); st.n++; if (ok) st.ok++; S.attempts.push({ d: today(), sk: it.skill || 'R', id: it.id, t: set.tier, ok: ok ? 1 : 0, s: 0, tg: it.targetSeconds || 0, ...(s.ans[it.id] != null ? { p: s.ans[it.id] } : {}) }); });
  S.lastPart = set.part; if (S.openSet && S.openSet.id === set.id) delete S.openSet;
  const st = S.skills['set:' + set.id] || (S.skills['set:' + set.id] = { best: 0, n: 0 }); st.best = Math.max(st.best || 0, pct); st.n = (st.n || 0) + 1;
  const ti = TIERS.indexOf(set.tier); if (pct >= 85 && ti >= (S.readingTier || 0)) S.readingTier = Math.min(3, ti + 1); else if (pct < 50 && ti <= (S.readingTier || 0)) S.readingTier = Math.max(0, ti - 1);
  if (dayOn() && curBlock() && curBlock().kind === 'reading') { const b = curBlock(); set.items.forEach(it => { if (!isRight(set, it, s.ans[it.id])) (b.misses = b.misses || []).push({ stem: plain(it.stem), options: (it.options || []).map(plain), answer: it.answer, picked: s.ans[it.id] ?? null, answered: true, explain: plain(it.explain || '').slice(0, 600), part: set.part, title: plain(set.title || ''), set: set.id }); }); }
  lowPassages(); logSecs((Date.now() - s.start) / 1000); save(); renderSet(); window.scrollTo(0, 0);
}

/* ---------- test mode (official-style) ---------- */
function startTest(cfg) { session = Object.assign({ kind: 'test', i: -1, ans: {}, flags: {}, seen: {}, times: {}, start: 0, grid: false }, cfg); go({ name: 'test', section: cfg.section }); }
function startDiag(section) {
  const d = BANK.diag[section]; if (!d) return;
  if (section === 'reading') { const sets = d.sets || []; session = { kind: 'diagReading', queue: sets.slice(), results: [] }; const first = session.queue.shift(); if (!first) return; const set = Object.assign({ section: 'reading' }, first); session.cur = set; session.set = set; session.ans = {}; session.checked = false; session.start = Date.now(); go({ name: 'set', section: 'reading' }); return; }
  const items = (d.items || d).map(it => Object.assign({ section }, it));
  startTest({ section, items, minutes: Math.round(items.length * (section === 'maths' ? 40 / 35 : 1)), title: SECTIONS[section].long + ' check-in', diag: true });
}
function renderTest() {
  const s = session;
  if (s.i < 0) { $('#app').innerHTML = `<div class="jan"><div class="janbar"><span>Instructions</span></div><div class="janbody"><h2>${esc(s.title)}</h2><p>${s.items.length} questions · ${s.minutes} minutes.</p><ul><li>Choose an answer, then click <b>Next</b>. The test won't move on by itself.</li><li>Use <b>Back</b> to review or change answers.</li><li>Not sure? Pick your best guess and click <b>Flag</b> to come back later.</li><li>Click the question number at the top to see the progress summary and jump to any question.</li><li>Use paper for working out.</li></ul></div><div class="janfoot"><span></span><button class="jnext" data-act="t-start">Start ▸</button></div></div>`; return; }
  if (s.finished) { $('#app').innerHTML = testResultHTML(); return; }
  const it = s.items[s.i]; s.seen[s.i] = true;
  const left = Math.max(0, s.minutes * 60000 - (Date.now() - s.start));
  const grid = s.grid ? `<div class="jgrid"><div class="jlegend"><span><i class="ans"></i>Answered</span><span><i class="na"></i>Not answered</span><span><i class="nr"></i>Not read</span><span><i class="fl"></i>Flagged</span></div><div class="jcells">${s.items.map((_, k) => `<button class="jc ${s.ans[k] != null ? 'ans' : s.seen[k] ? 'na' : 'nr'}${s.flags[k] ? ' fl' : ''}${k === s.i ? ' cur' : ''}" data-act="t-jump" data-k="${k}">${k + 1}</button>`).join('')}</div><div class="toolbar"><button class="jnext" data-act="t-finish">Finish test</button></div></div>` : '';
  $('#app').innerHTML = `<div class="jan"><div class="janbar"><button class="jq" data-act="t-grid">Question ${s.i + 1} of ${s.items.length} ▦</button><span id="tleft">${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}</span></div>${grid}
  <div class="janbody"><div class="q">${stemHTML(it)}${it.figure ? `<div class="fig">${safeSVG(it.figure)}</div>` : ''}</div><div class="opts${it.options.some(o => typeof o === 'object') ? ' svgopts' : ''}">${it.options.map((o, k) => `<button class="opt${s.ans[s.i] === k ? ' sel' : ''}" data-act="t-pick" data-i="${k}"><span class="ol">${LETTERS[k]}</span><span class="ot">${typeof o === 'object' ? safeSVG(o.svg) : rich(o)}</span></button>`).join('')}</div></div>
  <div class="janfoot"><button class="jback" data-act="t-back" ${s.i === 0 ? 'disabled' : ''}>◂ Back</button><span><button class="jflag${s.flags[s.i] ? ' on' : ''}" data-act="t-flag">Flag ⚑</button><button class="jnext" data-act="t-next">${s.i === s.items.length - 1 ? 'Review' : 'Next ▸'}</button></span></div></div>`;
}
function tickTest() { const s = session; if (!s || s.kind !== 'test' || s.finished || view.name !== 'test') return; const left = Math.max(0, s.minutes * 60000 - (Date.now() - s.start)); const el = $('#tleft'); if (el) el.textContent = Math.floor(left / 60000) + ':' + String(Math.floor(left / 1000) % 60).padStart(2, '0'); if (!left) return finishTest(); setTimeout(tickTest, 500); }
function trackTime() { const s = session; if (s.i >= 0 && s.lastT) s.times[s.i] = (s.times[s.i] || 0) + (Date.now() - s.lastT) / 1000; s.lastT = Date.now(); }
function finishTest() {
  const s = session; trackTime(); s.finished = true;
  const per = {}; s.items.forEach((it, k) => { const ok = s.ans[k] === it.answer; const p = per[it.skill] || (per[it.skill] = { n: 0, ok: 0, tiers: [] }); p.n++; if (ok) { p.ok++; p.tiers.push(TIERS.indexOf(it.tier)); }
    S.attempts.push({ d: today(), sk: it.skill, id: it.id, t: it.tier, ok: ok ? 1 : 0, s: Math.round(s.times[k] || 0), tg: it.targetSeconds || 0, test: 1 }); });
  if (s.diag) { // place each skill on its ladder: one level above the hardest tier answered correctly (max test-hard)
    for (const [sk, p] of Object.entries(per)) { const st = skillState(sk); const best = p.tiers.length ? Math.max(...p.tiers) : -1; st.tier = Math.max(0, Math.min(2, best + (p.ok === p.n ? 1 : 0))); }
    S.diag[s.section] = { d: today(), score: s.items.filter((it, k) => s.ans[k] === it.answer).length, n: s.items.length };
  }
  S.tests.push({ d: today(), kind: s.diag ? 'diag' : 'test', section: s.section, n: s.items.length, ok: s.items.filter((it, k) => s.ans[k] === it.answer).length, secs: Math.round((Date.now() - s.start) / 1000) });
  logSecs((Date.now() - s.start) / 1000); save(); renderTest();
}
function testResultHTML() {
  const s = session, ok = s.items.filter((it, k) => s.ans[k] === it.answer).length;
  return `<div class="res"><h2>${ok} out of ${s.items.length}</h2>${s.diag ? '<p>Thanks! Your practice ladders now start at the right level for you.</p>' : ''}
  <table class="stack"><thead><tr><th>#</th><th>Skill</th><th>Your answer</th><th>Answer</th><th class="n">Time</th></tr></thead><tbody>${s.items.map((it, k) => `<tr><td>${k + 1}</td><td>${esc(BANK.skills[it.skill]?.kidName || it.strand || it.skill)}</td><td>${s.ans[k] != null ? LETTERS[s.ans[k]] : '–'} ${s.ans[k] === it.answer ? '✓' : '✗'}</td><td>${LETTERS[it.answer]}</td><td class="n">${Math.round(s.times[k] || 0)}s</td></tr>`).join('')}</tbody></table>
  <div class="toolbar"><button data-act="t-review">Go through the answers</button><button class="ghost" data-act="home">Home</button></div></div>`;
}

/* ---------- reports ---------- */
// Kept well away from the Next button, and it asks before it sends: he had sent some by accident.
const reportLink = q => `<span class="report"><button class="link" data-act="report">${esc(q)} Tell us</button></span>`;
function askReport() {
  const el = document.querySelector('.report'); if (!el || el.dataset.asked) return; el.dataset.asked = Date.now();
  el.innerHTML = '<b>Is it really wrong?</b> <button class="ghost small" data-act="report-no">No, go back</button><button class="link" data-act="report-yes">Yes, send it</button>';
  el.querySelector('[data-act=report-no]').focus();
}
function closeReport() { const el = document.querySelector('.report'); if (!el) return; delete el.dataset.asked; el.innerHTML = reportLink(session && session.set ? 'Think an answer is wrong?' : 'Think this question is wrong?').replace(/^<span[^>]*>|<\/span>$/g, ''); if (document.activeElement) document.activeElement.blur(); }
function reportCurrent() {
  const box = document.querySelector('.report'); if (box && Date.now() - box.dataset.asked < 500) return; // a double click on the link must not send it
  const s = session; const id = s?.item?.id || s?.set?.id; if (!id) return;
  // generated questions exist nowhere else, so keep enough to rebuild exactly what he saw (layout, each option's grid)
  const note = s.item?.generated ? JSON.stringify({ stem: s.item.stem, options: s.item.options.map(o => typeof o === 'string' ? o : '[picture]'), answer: s.item.answer, data: s.item.data || null, seed: s.item.seed, kind: s.item.kind }).slice(0, 3000) : '';
  addReport({ d: today(), t: new Date().toTimeString().slice(0, 5), id, skill: s.item?.skill || null, tier: s.item?.tier || null, picked: s.picked ?? null, typed: s.typedMode ? (s.typed || '') : undefined, note }); save();
  if (box) { box.innerHTML = '<span class="mute">Thanks. Sent for checking tonight.</span>'; if (document.activeElement) document.activeElement.blur(); }
}

/* ---------- "Something's wrong": flag it and move on ----------
   On every activity. One tap says what kind of problem, sends it with what was on screen to the nightly check, and moves him on.
   The flagged thing isn't marked and isn't given again that day. A script error on the page brings the button forward by itself. */
const pageErrors = [];
const flaggedToday = id => (S.reports || []).some(r => r.flag && r.id === id && r.d === today());
const FLAG_VIEWS = ['item', 'set', 'mental', 'blitz', 'test', 'tutorial', 'timed'];
const FLAG_WHY = [['repeat', "I've done this one before"], ['wrong', 'The question or answer looks wrong'], ['stuck', 'The page is stuck, blank or broken'], ['other', 'Something else']];
function flagTarget() { // what is on screen now
  const s = session, v = view.name;
  if (v === 'item' && s && s.item) return { id: s.item.id, what: 'this question', it: s.item };
  if (v === 'set' && s && s.set) return { id: s.set.id, what: 'this passage' };
  if (v === 'mental' && s && s.q) return { id: 'mental:' + s.q.type, what: 'this question', q: s.q };
  if (v === 'blitz' && bz && bz.q) return { id: 'blitz:' + bz.kind, what: bz.kind === 'spell' ? 'this word' : 'this question', q: bz.kind === 'spell' ? { q: bz.q[0] } : bz.q };
  if (v === 'test' && s && s.items && s.items[s.i]) return { id: s.items[s.i].id, what: 'this question' };
  if (v === 'timed' && s && S.mock && S.mock.i >= 0) return s.sets ? { id: s.sets[S.mock.i].id, what: 'this part' } : { id: s.items[S.mock.i].id, what: 'this question', it: s.items[S.mock.i] };
  if (v === 'tutorial' && tut) return { id: 'tutorial:' + tut.id, what: tut.stage === 'practice' ? 'this question' : 'this tutorial', q: { a: tut.p.a, b: tut.p.b, step: tut.i, stage: tut.stage } };
  return { id: 'page:' + v, what: 'this page' };
}
function updateFlag() {
  let b = $('#flagbtn'); const on = FLAG_VIEWS.includes(view.name) || (day && !day.paused) || pageErrors.fresh;
  if (!b) { b = document.createElement('button'); b.id = 'flagbtn'; b.type = 'button'; b.dataset.flag = 'open'; document.body.appendChild(b); }
  b.hidden = !on || !!SNAP; b.className = pageErrors.fresh ? 'err' : ''; b.innerHTML = pageErrors.fresh ? 'Something went wrong here. Tell us and move on' : `⚑ <span class="l">Something's wrong</span><span class="s">Wrong?</span>`; b.setAttribute('aria-label', pageErrors.fresh ? 'Something went wrong here. Tell us and move on' : "Something's wrong: tell us and move on");
}
function openFlag() {
  if ($('#flagbox')) return; const t = flagTarget(), el = document.createElement('div'); el.id = 'flagbox'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', "Something's wrong");
  el.innerHTML = `<div class="card"><h3>What's wrong with ${esc(t.what)}?</h3><p class="mute">Pick one. It gets checked tonight, and you move straight on. It won't count against you.</p><div class="flagopts">${FLAG_WHY.map(([k, n]) => `<button type="button" class="ghost" data-flag="send" data-why="${k}">${esc(n)}</button>`).join('')}</div>
    <input id="flagnote" maxlength="160" autocomplete="off" placeholder="Add a note if you like" aria-label="Note"><button type="button" class="link" data-flag="close">Go back</button></div>`;
  document.body.appendChild(el); el.querySelector('[data-flag=close]').focus(); // not on a reason: he presses Enter to move on, and that must not send one
}
function sendFlag(why) {
  const t = flagTarget(), n = $('#flagnote'), text = n ? n.value.trim() : ''; const box = $('#flagbox'); if (box) box.remove();
  const s = session, it = t.it;
  const info = { why, text, view: view.name, block: curBlock() ? curBlock().label : null, errors: pageErrors.slice(-3), checked: !!(s && s.checked) };
  if (it) Object.assign(info, { stem: String(it.stem || '').slice(0, 800), options: (it.options || []).map(o => typeof o === 'string' ? o.slice(0, 120) : '[picture]'), answer: it.answer, data: it.data || null, seed: it.seed, kind: it.kind });
  if (t.q) info.q = t.q; if (s && s.kind === 'set') info.answers = s.ans;
  addReport({ d: today(), t: new Date().toTimeString().slice(0, 8), id: t.id, flag: true, why, skill: it ? it.skill : null, tier: it ? it.tier : null, picked: s && s.picked != null ? s.picked : null, typed: s && s.typedMode ? (s.typed || '') : undefined, note: JSON.stringify(info).slice(0, 3000) });
  pageErrors.fresh = false;
  try { moveOn(why); } catch (e) { session = null; if (day) nextBlock(); else go('home'); }
  save(); updateFlag(); toast('Thanks. That will be checked tonight.');
}
function moveOn(why) {
  const s = session, v = view.name;
  if (v === 'page' || !FLAG_VIEWS.includes(v)) { session = null; if (day && !day.paused) nextBlock(); else go('home'); return; }
  if (v === 'item') { if (!s.checked) s.n = Math.max(0, s.n - 1); nextPractice(); }
  else if (v === 'set') { if (S.openSet && S.openSet.id === s.set.id) delete S.openSet; if (s.kind === 'diagReading') { session = null; go('home'); } else if (dayOn() && curBlock() && curBlock().kind === 'reading') { logSecs((Date.now() - s.start) / 1000); if (blockLeft() > 2 * 60000) nextSetForToday(); else nextBlock(); } else { session = null; go('reading'); } }
  else if (v === 'mental') { if (why === 'stuck' && s.inDay && dayOn()) { session = null; nextBlock(); } else { s.q = OCGen.mental(s.level); s.t0 = Date.now(); s.lastFb = ''; renderMental(); } }
  else if (v === 'blitz') { if (why === 'stuck') { const inDay = bz && bz.inDay && dayOn(); stopBlitz(); if (inDay) nextBlock(); else go('home'); } else if (bz.kind === 'arith') { bz.q = bzQuestion(bz.level); bz.t0 = Date.now(); renderBlitz(); } else { bz.q = nextWord(); renderBlitz(); setTimeout(sayWord, 300); } }
  else if (v === 'test' && !(s.i >= 0)) { session = null; go('home'); }
  else if (v === 'test') { trackTime(); if (s.i < s.items.length - 1) { s.i++; s.grid = false; } else s.grid = true; renderTest(); }
  else if (v === 'timed') { const m = S.mock, n = s && (s.sets || s.items || []).length; if (!m || !(m.i >= 0)) { leaveActivity(); go('home'); } else { ttTime(); (m.out || (m.out = {}))[m.i] = 1; if (m.i < n - 1) { m.i++; s.grid = false; } else s.grid = true; ttRender(); window.scrollTo(0, 0); } }
  else if (v === 'tutorial') { if (tut && tut.stage === 'practice' && tut.k < tut.qs.length) { tut.qs[tut.k] = tutPick(tut.id, tut.k); tut.res = null; tut.p = tutBuild(tut.id, tut.qs[tut.k]); renderTut(); } else { tut = null; go('maths'); } }
}
function toast(msg) { let el = $('#toast'); if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); } el.textContent = msg; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 3500); }
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-flag]'); if (!t) return; if (t.dataset.flag === 'open') openFlag(); else if (t.dataset.flag === 'send') sendFlag(t.dataset.why); else { const b = $('#flagbox'); if (b) b.remove(); const f = $('#flagbtn'); if (f) f.blur(); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#flagbox')) $('#flagbox').remove(); });
function noteError(m) { m = String(m || '').slice(0, 300); if (!m || /ResizeObserver|Script error/i.test(m)) return; pageErrors.push(new Date().toTimeString().slice(0, 8) + ' ' + m); if (pageErrors.length > 10) pageErrors.shift(); pageErrors.fresh = true; updateFlag(); }
window.addEventListener('error', e => { if (e.message) noteError(e.message + ' @' + (e.lineno || '')); });
new MutationObserver(updateFlag).observe($('#app'), { childList: true });

/* ---------- parents ---------- */
let unlockedUntil = 0;
const parentUnlocked = () => !!SNAP || window.CLOUD_ROLE === 'parent' || Date.now() < unlockedUntil; // a parent's own login needs no PIN
// A parent's reset code (kept by the parent) clears a forgotten PIN; progress is kept.
const RESET_HASH = '56187c3f855d8ac0ba8c5ee1e7faa0176108033070c591b7a10577d31cba6a54';
async function resetCodeOk(code) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('pin-reset:' + code)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('') === RESET_HASH; }
async function hashPin(pin) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('oc-trainer:' + pin)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
function pinSetupHTML() { // shown to a parent signed in with their own login, until a PIN exists for Joe's devices
  if (window.CLOUD_ROLE !== 'parent' || S.pinHash) return '';
  return `<div class="card" style="margin:0 0 18px"><b>Set a parent PIN for Joe's devices.</b> <span class="mute">You don't need it here, but on Joe's devices this page asks for it.</span>
  <form id="pinform" class="toolbar"><input id="pin" type="password" inputmode="numeric" autocomplete="off" aria-label="PIN" placeholder="PIN" style="width:8em"><input id="pin2" type="password" inputmode="numeric" autocomplete="off" aria-label="Repeat PIN" placeholder="Repeat" style="width:8em"><button>Set PIN</button></form><p class="flash" id="pinmsg"></p></div>`;
}
const signOutHTML = () => window.CLOUD_ROLE ? '<p class="mute note" style="margin-top:18px">Signed in on this device. <button class="link" data-signout>Sign this device out</button></p>' : '';
function pinHTML() {
  const setting = !S.pinHash;
  if (setting && window.CLOUD_ROLE === 'kid') return `<div class="intro" style="max-width:440px"><h2>Parents only</h2><p class="mute">A parent sets this page up from their own login.</p></div>`;
  return `<div class="intro" style="max-width:440px"><h2>${setting ? 'Set a parent PIN' : 'Parents only'}</h2><p class="mute">${setting ? 'Choose a PIN of 4 to 8 digits. It keeps this page private. Set it before Joseph starts.' : 'Enter the parent PIN. Forgotten it? Enter your reset code instead.'}</p>
  <form id="pinform" class="toolbar"><input id="pin" type="password" inputmode="numeric" autocomplete="off" aria-label="PIN">${setting ? '<input id="pin2" type="password" inputmode="numeric" autocomplete="off" aria-label="Repeat PIN" placeholder="Repeat">' : ''}<button>${setting ? 'Set PIN' : 'Unlock'}</button></form><p class="flash" id="pinmsg"></p></div>`;
}
/* the server notes here when a problem Joe flagged couldn't be passed on to the nightly check */
function reportStatus() {
  if (!window.claude || !window.claude.list) return;
  window.claude.list('reportStatus').then(r => { const el = $('#repstat'); if (!el || !r || r.ok !== false) return; el.hidden = false; el.textContent = `${(r.pending || []).length || 'Some'} flagged ${(r.pending || []).length === 1 ? 'problem hasn’t' : 'problems haven’t'} reached the nightly check (${r.why || 'error'}, ${dmy(String(r.at || '').slice(0, 10))}). Tell Claude: the GitHub token may have expired.`; }, () => {});
}
/* written questions left, for skills with nothing made up to fall back on */
function lowStock() {
  return Object.values(BANK.skills).filter(sk => sk.section !== 'reading' && sk.items.length && !hasGen(sk.id)).map(sk => { let n = 0; for (let t = 0; t < LADDER_TIERS.length; t++) n += freshAt(sk.id, t).length; return [n, sk]; }).filter(x => x[0] < 6).sort((a, b) => a[0] - b[0]);
}
function parentsHTML() {
  const days = Object.entries(S.days).sort().slice(-14);
  const bySkill = {}, firstSeen = new Set(); for (const a of S.attempts) { if (a.sl) continue; const key = a.sk + '|' + a.id + (a.sd != null ? '|' + a.sd : ''); const b = bySkill[a.sk] || (bySkill[a.sk] = { n: 0, ok: 0, s: 0, slow: 0, f: 0, fok: 0 }); b.n++; b.ok += a.ok; b.s += a.s; if (a.tg && a.s > a.tg * 1.5) b.slow++; if (!firstSeen.has(key)) { firstSeen.add(key); b.f++; b.fok += a.ok; } }
  const rows = Object.entries(SECTIONS).map(([k, sec]) => { const list = skillsIn(k); return `<h3 style="color:${sec.col}">${esc(sec.long)}</h3><table class="stack"><thead><tr><th>Skill</th><th>Ladder</th><th class="n">Answered</th><th class="n">Correct, first try</th><th class="n">Slow</th></tr></thead><tbody>${list.map(sk => { const b = bySkill[sk.id]; return `<tr><td>${esc(sk.kidName || sk.name)} <span class="mute note">${esc(sk.id)}</span></td><td>${ladderDots(sk.id)} ${S.skills[sk.id] ? esc(TIER_NAME[TIERS[S.skills[sk.id].tier]]) : '<span class="mute">not started</span>'}</td><td class="n">${b ? b.n : 0}</td><td class="n">${b && b.f ? Math.round(b.fok / b.f * 100) + '% of ' + b.f : '–'}</td><td class="n">${b && b.slow ? b.slow : ''}</td></tr>`; }).join('')}</tbody></table>`; }).join('');
  const mental = Object.entries(S.mental).sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n);
  const max = Math.max(10, ...days.map(d => d[1] / 60));
  return pinSetupHTML() + `<div class="toolbar" style="justify-content:space-between;margin-top:0"><h2 style="margin:0">Parents</h2><span class="toolbar" style="margin:0"><button class="ghost sm" data-log="open">Review log</button>${window.CLOUD_ROLE === 'parent' ? '<button class="ghost sm" data-signout>Sign out</button>' : ''}</span></div>${wkHTML()}<section class="card" style="margin:0 0 22px">${ttParentsHTML()}</section><p class="mute">${SNAP ? 'A copy from Joe\'s PC' : 'Saved ' + (dbRef ? 'online' : 'on this computer only')}. Check-ins: ${Object.entries(S.diag).map(([k, v]) => `${SECTIONS[k].name} ${v.score}/${v.n} (${dmy(v.d)})`).join(', ') || 'none yet'}.</p>
  <div class="grid2"><section><h3>Minutes per day</h3>${days.length ? `<div class="daybars">${days.map(([d, s]) => `<div><i style="height:${s / 60 / max * 100}%"></i><span>${dmy(d).slice(0, 5)}</span></div>`).join('')}</div>` : '<p class="mute">No practice yet.</p>'}
  <h3>Mental maths by type</h3>${mental.length ? `<table><tbody>${mental.map(([k, v]) => `<tr><td>${esc(OCGen.MENTAL[k] ? OCGen.MENTAL[k]().technique : k)}</td><td class="n">${Math.round(v.ok / v.n * 100)}%</td><td class="n">${(v.secs / v.n).toFixed(1)}s avg</td><td class="n">${v.n}</td></tr>`).join('')}</tbody></table>` : '<p class="mute">No sprints yet.</p>'}
  ${tutParentsHTML()}
  <h3>Problems Joseph flagged</h3><p class="bad" id="repstat" hidden></p><p class="mute note">Each one is checked at 10pm. Flagged questions are skipped and not marked. Unused reading passages left: <b>${unusedSets().length}</b>.${lowStock().length ? ` Written questions nearly used up: ${lowStock().map(([n, sk]) => `${esc(sk.kidName || sk.name)} <b>${n}</b>`).join(', ')}.` : ''}</p>${S.reports.some(r => !r.info) ? `<ul>${S.reports.filter(r => !r.info).slice(-20).reverse().map(r => `<li>${esc(r.d.split('-').reverse().join('/'))}${r.t ? ' ' + esc(r.t.slice(0, 5)) : ''} · ${esc(r.id)}${r.flag ? ` · ${esc((FLAG_WHY.find(x => x[0] === r.why) || [])[1] || r.why)}` : r.auto ? ' · ' + esc(r.note) : ''}</li>`).join('')}</ul>` : '<p class="mute">None.</p>'}
  <p><a class="btnlink" href="${TYPING_URL}" target="_blank" rel="noopener">Typing progress</a></p></section>
  <section class="card">${blitzParentsHTML()}</section>
  <section class="card">${tutorParentsHTML()}${overridesHTML()}</section>
  <section><h3>Session length</h3><div class="toolbar" style="margin-top:4px">${[30, 40, 50, 60].map(m => `<button class="sm ${sessionMins() === m ? '' : 'ghost'}" data-act="set-mins" data-m="${m}">${m} min</button>`).join('')}</div>${rows}<div class="toolbar" style="margin-top:16px"><button class="ghost" data-act="lock">Lock</button></div>${backupHTML()}${signOutHTML()}</section></div>`;
}

/* ================= Follow-ups =================
   Questions Joe got wrong, to go back over on the next day or over several days, with a parent. Everything is worked out from his
   saved answers, so nothing extra is stored for each question. What is stored is the marks: the days he has worked on it, two ticks
   (Joe has reviewed it, a parent has been through it with him) and when to look again. Ticks need a parent: their own login, or the
   parent PIN on Joe's PC. Marks made on Joe's login go in his progress (S.fu); a parent's own login keeps them in the private list
   'followups', because saving a parent's copy of his progress would reload his page. The newer of the two counts. */
const FU_START = '2026-12-24', FU_A_DAY = 4;
let fuList = { marks: {} }, fuV = null, fuMsg = '';
const talkFor = k => (window.OC_TALK || {})[k] || null;
const fuParent = () => window.CLOUD_ROLE === 'parent';
const auDate = d => d.split('-').reverse().join('/');
const dayName = d => { const [y, m, n] = d.split('-').map(Number); return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(y, m - 1, n).getDay()]; };
const fuDay = d => d === today() ? 'today' : d === addDays(today(), 1) ? 'tomorrow' : dayName(d) + ' ' + auDate(d).slice(0, 5);
function fuMark(key) {
  const a = (S.fu || {})[key] || {}, b = (fuList.marks || {})[key] || {}, m = (b.t || 0) > (a.t || 0) ? b : a;
  return { days: a.days || [], joe: m.joe || '', us: m.us || '', next: m.next || '', add: m.add ? 1 : 0, t: m.t || 0 };
}
async function fuSet(key, change) {
  const o = fuMark(key), m = Object.assign({ joe: o.joe, us: o.us, next: o.next, add: o.add }, change, { t: Math.max(Date.now(), o.t + 1) });
  if (!fuParent()) { const all = S.fu || (S.fu = {}); all[key] = Object.assign({}, all[key], m); save(); return true; }
  (fuList.marks || (fuList.marks = {}))[key] = m;
  try { // take in the other parent's marks first, so neither overwrites the other
    if (!window.claude || !claude.putList) throw new Error('offline');
    const now = await claude.list('followups'), all = Object.assign({}, now && now.marks);
    for (const [k, v] of Object.entries(fuList.marks)) if (!all[k] || (v.t || 0) >= (all[k].t || 0)) all[k] = v;
    fuList = { marks: all }; await claude.putList('followups', fuList); fuMsg = ''; return true;
  } catch (e) { fuMsg = "That didn't save. Check the internet and try again."; if (view.name === 'follow' || view.name === 'followitem') render(); return false; }
}
async function fuLoad() {
  try {
    const d = window.claude && claude.list ? await claude.list('followups') : null; if (!d || !d.marks) return;
    const all = Object.assign({}, d.marks); for (const [k, v] of Object.entries(fuList.marks || {})) if ((v.t || 0) > ((all[k] || {}).t || 0)) all[k] = v; fuList = { marks: all };
  } catch (e) { return; }
  if (['follow', 'home', 'parents'].includes(view.name)) render(); else setNav();
}
setTimeout(fuLoad, 1000);
let fuSetOf = null, fuSetN = -1;
function setOfItem(id) { const P = (BANK.papers || []).flatMap(p => p.sets), n = BANK.sets.length + P.length; if (fuSetN !== n) { fuSetOf = {}; BANK.sets.concat(P).forEach(x => x.items.forEach(i => { fuSetOf[i.id] = x; })); fuSetN = n; } return fuSetOf[id]; }
function fuGroup(list) { // his missed questions since FU_START, one entry for each question (or passage) and day
  const m = {}, bad = new Set(window.OC_FAULTY || []);
  for (const a of list) {
    if (a.ok || a.d < FU_START || a.test || a.fu || a.t === 'lesson' || !a.id) continue;
    const gen = String(a.id).startsWith('gen:'), set = gen ? null : setOfItem(a.id);
    if ((gen && a.sd == null) || bad.has(gen ? 'g' + a.sd : a.id)) continue;
    if (!gen && !set && !itemById(a.id)) continue;
    const base = gen ? 'g' + a.sd : set ? 's:' + set.id : a.id, key = base + '@' + a.d;
    const e = m[key] || (m[key] = { key, base, d: a.d, sk: a.sk, set: set || null, list: [] });
    if (set) e.list.push(a); else e.list = [a];
  }
  return m;
}
function fuAll() { // every follow-up, newest day first; auto = shown without being added by a parent
  const m = fuGroup(S.attempts);
  const L = Object.values(m), by = {};
  L.forEach(e => {
    const a = e.list[0]; e.mark = fuMark(e.key); e.done = !!(e.mark.joe && e.mark.us); e.due = e.mark.next || addDays(e.d, 1);
    e.flag = (S.reports || []).some(r => r.d === e.d && (e.set ? r.id === e.set.id : r.id === a.id && (a.sd == null || String(r.note || '').includes(String(a.sd)))));
    (by[e.d] || (by[e.d] = [])).push(e);
  });
  for (const day of Object.values(by)) { // up to four a day: ones he questioned first, then one from each skill, latest first
    const mock = day.filter(e => e.list[0].mk), list = day.filter(e => !e.list[0].mk);
    for (const s of ['reading', 'maths', 'thinking']) { // a timed test adds up to two from each section: the easiest ones he missed (the parts with most missed, for reading), a different skill each time
      const got = new Set(), rank = e => e.set ? -e.list.length : LADDER_TIERS.indexOf(e.list[0].t), k = e => e.set ? e.base : e.sk;
      for (const e of mock.filter(e => (e.set ? 'reading' : (BANK.skills[e.sk] || {}).section) === s).sort((a, b) => rank(a) - rank(b))) if (got.size < 2 && !got.has(k(e))) { e.auto = true; got.add(k(e)); }
    }
    const order = list.filter(e => e.flag).concat(list.filter(e => !e.flag).reverse()), seen = new Set(), sk = e => e.set ? 'reading' : e.sk; let n = 0;
    for (const e of order) if (n < FU_A_DAY && (e.flag || !seen.has(sk(e)))) { e.auto = true; seen.add(sk(e)); n++; }
  }
  L.forEach(e => { e.on = !!(e.auto || e.mark.add || e.mark.days.length || e.mark.joe || e.mark.us); });
  return L.sort((x, y) => y.d.localeCompare(x.d) || (y.flag ? 1 : 0) - (x.flag ? 1 : 0));
}
const fuOpen = L => L.filter(e => e.on && !e.done), fuReady = L => fuOpen(L).filter(e => e.due <= today());
function fuItem(e) { if (e.set) return null; const a = e.list[0]; return a.sd != null ? genItem(a.sk, a.t, a.sd, a.g) : Object.assign({}, itemById(a.id)); }
function fuTitle(e) { if (e.set) return `Reading: ${e.set.title || partName(e.set.part, e.set)}`; const sk = BANK.skills[e.sk]; return `${SECTIONS[sk.section].name}: ${sk.kidName || sk.name}`; }
const fuCol = e => SECTIONS[e.set ? 'reading' : BANK.skills[e.sk].section].col;
const optText = (o, i) => typeof o === 'string' ? o : `picture ${LETTERS[i]}`;
const optShow = (o, i) => typeof o === 'string' ? `<b>${inl(o)}</b>` : `<b>picture ${LETTERS[i]}</b><span class="fuopt">${safeSVG(o.svg)}</span>`;
const fuHis = (it, a) => a.ty ? esc(a.ty) : a.p != null && a.p >= 0 && it.options[a.p] != null ? inl(optText(it.options[a.p], a.p)) : '';

/* ---- why his answer was tempting ---- */
function netCells(svg) { // letter -> [column, row], read off the picture
  const T = [...String(svg || '').matchAll(/<text[^>]*?\bx="([\d.]+)"[^>]*?\by="([\d.]+)"[^>]*>\s*([A-F])\s*</g)].map(m => [m[3], +m[1], +m[2]]); if (T.length !== 6) return null;
  const x0 = Math.min(...T.map(t => t[1])), y0 = Math.min(...T.map(t => t[2])), u = Math.min(...T.flatMap((p, i) => T.slice(i + 1).map(q => Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]))));
  return Object.fromEntries(T.map(t => [t[0], [Math.round((t[1] - x0) / u), Math.round((t[2] - y0) / u)]]));
}
function netWhy(it, his) {
  const C = netCells(it.figure), t = (it.stem.match(/opposite ([A-F])/) || [])[1], h = his.toUpperCase(), r = it.options[it.answer]; if (!C || !t) return '';
  if (h === t) return `${h} is the letter in the question, so it can't be opposite itself.`;
  if (!C[h]) return `There is no ${esc(his)} on this net.`;
  const touch = k => Math.abs(C[k][0] - C[t][0]) + Math.abs(C[k][1] - C[t][1]) === 1;
  if (touch(h)) return `${h} shares an edge with ${t} on the net. Squares that touch become next-door faces, so ${h} can never be opposite ${t}. That one rule crosses off ${Object.keys(C).filter(k => k !== t && touch(k)).sort().join(', ')}.`;
  return `${h} doesn't touch ${t} on the flat net, so it looks as if it could be opposite. When the net is folded, ${h} swings round and meets ${t} along an edge. Only ${r} ends up facing ${t}.`;
}
function fuWhy(it, a) { // HTML. A reason for his own answer where there is one; otherwise it says so, and gives the question's usual trap
  const his = a.ty ? a.ty.trim() : a.p != null && a.p >= 0 ? optText(it.options[a.p], a.p) : ''; if (!his) return '';
  const head = (t, x) => `<h3>${t}</h3><p>${x}</p>`, typed = typedItem(it), clean = x => inl(typed ? deLetter(x) : x), i = a.p != null && a.p >= 0 ? a.p : -1;
  if (it.gen === 'net-opposite') { const w = netWhy(it, his); return w ? head('What went wrong', w) : ''; }
  if (it.why && i >= 0 && it.why[i]) return head('What went wrong', inl(it.why[i]) + (it.fix ? '<br>About the one that can’t: ' + inl(it.fix) : ''));
  const own = ((window.OC_WHY || {})[it.id] || {})[i >= 0 ? i : tnorm(his)]; if (own) return head('What went wrong', inl(own));
  const out = [];
  if (i >= 0) {
    const L = LETTERS[i], val = optText(it.options[i], i), parts = String(it.trap || '').split(/(?<=[.!?])\s+/), has = x => new RegExp('(^|[^A-Za-z0-9])' + L + '(?![A-Za-z0-9])').test(x), starts = x => typeof it.options[i] === 'string' && val.length < 20 && tnorm(x).startsWith(tnorm(val) + ' '), other = x => !has(x) && /(^|[^A-Za-z0-9'])[B-E](?= \(|[ :,])/.test(x), at = parts.findIndex(x => has(x) || starts(x));
    if (at >= 0) { // the sentence about his answer, and what follows it until another answer is discussed
      let end = at + 1; while (end < parts.length && !other(parts[end])) end++; const say = parts.slice(at, end).join(' ');
      out.push(/^[^()]{1,40}$/.test(val) && typeof it.options[i] === 'string' && !say.includes(`${L} (`) && !starts(say) ? say.replace(new RegExp('(^|[^A-Za-z0-9])' + L + '(?![A-Za-z0-9])'), `$1${L} (${val})`) : say);
    }
    const o = tnorm(val), st = (it.methods || []).flatMap(m => m.steps || []).find(x => { const t = tnorm(x); return o && o.length < 40 && t.startsWith(o) && !/[a-z0-9./]/.test(t.charAt(o.length) || ' ') && (/^\s*(->|→)/.test(t.slice(o.length)) || !/^\s*[-+×÷*\/=%x]/.test(t.slice(o.length))); });
    if (st) out.push('Working it through with his answer: ' + st);
  }
  if (out.length) return head('What went wrong', out.map(clean).join('<br>'));
  return head('Ask how he got there', `“${esc(his)}” isn’t the usual slip on this question, so start by asking him to talk you through it.${it.trap ? ` The usual trap is this one: ${clean(it.trap)}` : ''}`);
}

/* ---- a fresh question of the same kind ---- */
function fuFresh(e, it) { // the same one each time it is opened (and printed) that day, until he has answered it
  let h = 7; for (const c of e.key + '#' + fuMark(e.key).days.length) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0;
  if (it.generated) { for (let k = 0; k < 60; k++) { const q = genItem(it.skill, it.tier, (h + k * 7919) >>> 0, it.kind); if (q.gen === it.gen) return q; } return null; }
  const st = ensureHistory(it.skill), T = TIERS.indexOf(it.tier), tier = x => TIERS.indexOf(x.tier);
  const pool = BANK.skills[it.skill].items.filter(x => TIERS.includes(x.tier) && x.id !== it.id && !st.retired.includes(x.id) && !(x.id in st.second) && !flaggedToday(x.id) && tier(x) <= Math.max(T, 1)); if (!pool.length) return null;
  const words = x => new Set(plain(x.stem).toLowerCase().match(/[a-z]{4,}/g) || []), W = words(it); // most alike first: same kind of question, same wording, then level
  const like = x => { const V = words(x), both = [...V].filter(w => W.has(w)).length; return both / (V.size + W.size - both || 1) + (x.sub && x.sub === it.sub ? 0.08 : 0) + (!!x.figure === !!it.figure ? 0.03 : 0) - Math.abs(tier(x) - T) * 0.03; };
  return Object.assign({}, pool.map(x => [like(x), x]).sort((a, b) => b[0] - a[0])[0][1]);
}

/* ---- the list ---- */
function fuCard(e) {
  const it = fuItem(e), a = e.list[0], m = e.mark, q = e.set ? `${e.list.length} to go back over` : plain(it.stem), his = it ? fuHis(it, a) : '', dm = d => auDate(d).slice(0, 5);
  const worked = m.days.length ? `Worked on ${m.days.map(x => dm(x.d) + (x.ok === 1 ? ' ✓' : '')).join(', ')}` : 'Not looked at yet';
  return `<div class="fucard" style="--sc:${fuCol(e)}"><div><b>${esc(fuTitle(e))}</b><p>${esc(q.length > 130 ? q.slice(0, 127) + '…' : q)}</p><p class="mute note">From ${fuDay(e.d)}${his ? ` · answered ${his}` : ''}${e.flag ? ' · he questioned this one' : ''} · ${worked}${e.done || e.due <= today() ? '' : ` · look again ${fuDay(e.due)}`}</p>
    <p class="note futicks"><span class="${m.joe ? 'on' : ''}">${m.joe ? '☑' : '☐'} Joe${m.joe ? ' ' + dm(m.joe) : ''}</span> <span class="${m.us ? 'on' : ''}">${m.us ? '☑' : '☐'} With a parent${m.us ? ' ' + dm(m.us) : ''}</span></p></div><button class="${e.done || e.due > today() ? 'ghost ' : ''}sm" data-fu="open" data-k="${esc(e.key)}">Open</button></div>`;
}
function followHTML() {
  const L = fuAll(), open = fuOpen(L), ready = open.filter(e => e.due <= today()), later = open.filter(e => e.due > today()).sort((x, y) => x.due.localeCompare(y.due)), done = L.filter(e => e.done), more = L.filter(e => !e.on);
  return `<h2>Follow-ups</h2><p class="mute">${fuParent() ? 'Questions Joe got wrong, ready to go through with him the next day or over a few days. Tick both boxes when you’re both happy and it moves to Reviewed.' : 'Questions worth another look. Have a second go, see how it works, then try a new one like it.'}</p>${fuMsg ? `<p class="bad" role="alert">${esc(fuMsg)}</p>` : ''}
  ${open.length ? `<div class="toolbar"><button class="ghost" data-fu="print" data-w="${ready.length ? 'ready' : 'open'}">Print or save as PDF (${(ready.length ? ready : open).length})</button></div>` : ''}
  <h3>Ready now</h3>${ready.length ? `<div class="fulist">${ready.map(fuCard).join('')}</div>` : `<p class="mute">Nothing today.${later.length ? '' : ' New ones appear here the day after a question is missed.'}</p>`}
  ${later.length ? `<h3>Coming up</h3><div class="fulist">${later.map(fuCard).join('')}</div>` : ''}
  ${more.length && parentUnlocked() ? `<details class="fumore"><summary><b>Other questions he missed (${more.length})</b></summary><p class="mute note">Up to four a day are picked for you: any he questioned, then one from each skill. You can add any of these too.</p><div class="fulist">${more.slice(0, 40).map(e => `<div class="fucard" style="--sc:${fuCol(e)}"><div><b>${esc(fuTitle(e))}</b><p class="mute note">${fuDay(e.d)} · ${esc((e.set ? partName(e.set.part, e.set) : plain(fuItem(e).stem)).slice(0, 110))}</p></div><button class="ghost sm" data-fu="add" data-k="${esc(e.key)}">Add</button></div>`).join('')}</div></details>` : ''}
  ${done.length ? `<details class="fumore"><summary><b>Reviewed (${done.length})</b></summary><div class="fulist">${done.slice(0, 60).map(fuCard).join('')}</div></details>` : ''}`;
}
function fuHomeHTML() { // on the home page, and only when something is ready
  if (day && !day.paused) return ''; const n = fuReady(fuAll()).length; if (!n) return '';
  return `<div class="card revisitcard"><h3>Follow-ups</h3><p>${n === 1 ? 'One question' : n + ' questions'} worth another look${fuParent() ? ' with Joe' : ''}.</p><div class="toolbar"><button data-fu="list">Open follow-ups</button></div></div>`;
}

/* ---- one follow-up ---- */
const fuFig = it => `<div class="q">${stemHTML(it)}${it.figure ? `<div class="fig">${safeSVG(it.figure)}</div>` : ''}</div>`;
const fuOpts = it => typedItem(it) ? '' : `<ol class="fuopts" type="A">${it.options.map(o => `<li>${typeof o === 'object' ? safeSVG(o.svg) : rich(o)}</li>`).join('')}</ol>`;
function fuAsk(it, w, st) { // the question with somewhere to answer it; w = 'a' (his question again) or 'b' (the new one)
  const typed = st.typedMode = typedItem(it);
  if (st.checked) return fuFig(it) + `<p class="${st.ok ? 'good' : 'bad'}"><b>${st.ok ? 'Yes, that’s it.' : 'Not yet.'}</b> ${typed ? `Your answer: ${esc(st.typed)}` : `You chose ${optShow(it.options[st.picked], st.picked)}`}</p>`;
  return fuFig(it) + (typed ? `<div class="typed"><input id="fu${w}" data-w="${w}" autocomplete="off" spellcheck="false" placeholder="Type your answer" aria-label="Your answer" value="${esc(st.typed || '')}"></div>`
    : `<div class="opts${it.options.some(o => typeof o === 'object') ? ' svgopts' : ''}">${it.options.map((o, i) => `<button class="opt${i === st.picked ? ' sel' : ''}" data-fu="pick" data-w="${w}" data-i="${i}"><span class="ol">${LETTERS[i]}</span><span class="ot">${typeof o === 'object' ? safeSVG(o.svg) : rich(o)}</span></button>`).join('')}</div>`);
}
function fuExplain(it, a, n) { // his answer, the right one, why, and the steps (n shown; 99 = all)
  const his = a.ty ? `<b>${esc(a.ty)}</b>` : a.p != null && a.p >= 0 ? optShow(it.options[a.p], a.p) : '', why = fuWhy(it, a), M = it.methods || [], steps = (M[0] && M[0].steps) || [], show = Math.min(n, steps.length);
  return `<div class="fubox"><div class="fupair"><div><span class="mute note">On ${auDate(a.d)}, Joe answered</span><p class="wrong">${his || 'not saved'}</p></div><div><span class="mute note">The answer</span><p class="right">${optShow(it.options[it.answer], it.answer)}</p></div></div>${why}
  ${steps.length ? `<h3>How it works: ${esc(M[0].name)}</h3><ol class="fusteps">${steps.slice(0, show).map(x => `<li>${inl(x)}</li>`).join('')}</ol>${show < steps.length ? `<div class="toolbar"><button class="ghost sm" data-fu="step">Next step</button><button class="link" data-fu="steps">Show all the steps</button></div>` : ''}` : ''}
  ${show >= steps.length && M.length > 1 ? `<details${steps.length < 3 ? ' open' : ''}><summary>Another way: ${M.slice(1).map(m => esc(m.name)).join(', ')}</summary>${M.slice(1).map(m => `<p><b>${esc(m.name)}</b></p><ol>${(m.steps || []).map(x => `<li>${inl(x)}</li>`).join('')}</ol>`).join('')}</details>` : ''}</div>`;
}
const talkBody = t => `<p><b>Ask him</b></p><ul>${t.ask.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p><b>Do it together.</b> ${esc(t.make)}</p><p><b>How you’ll know he’s got it.</b> ${esc(t.got)}</p>`;
function fuTalkHTML(k, open) { const t = talkFor(k); return t ? `<details class="futalk" ${open ? 'open' : ''}><summary><b>For Mum or Dad: talking it through</b></summary>${talkBody(t)}</details>` : ''; }
const setOpts = (set, it) => set.part === 'gapmatch' ? set.sentences.map(x => [x.label, `<b>${esc(x.label)}</b> ${esc(x.text)}`]) : (it.options || (set.texts || []).map(t => t.label)).map((o, i) => [it.options ? i : o, it.options ? `<b>${LETTERS[i]}</b> ${esc(o)}` : 'Extract ' + esc(o)]);
const setText = set => set.texts ? set.texts.map(t => `<div class="extract"><h3>${esc(t.label)}${t.title ? ' · ' + esc(t.title) : ''}</h3>${esc(t.text).split(/\n+/).map(p => `<p>${p}</p>`).join('')}</div>`).join('')
  : `${set.intro ? `<p class="intro">${esc(set.intro)}</p>` : ''}${esc(set.text).split(set.part === 'poem' ? /\n{2,}/ : /\n+/).map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('').replace(/\[\[(\d+)\]\]/g, '<b class="fugap">($1) ______</b>')}`;
const setLabel = (set, it, v) => { const o = v == null || v === '' ? null : setOpts(set, it).find(x => String(x[0]) === String(v)); return o ? o[1] : ''; };
const setQ = it => it.gap != null ? 'Gap ' + it.gap : esc(it.stem || '');
function fuSetHTML(e, shown) {
  const set = e.set, V = fuV;
  return `<div class="split"><div class="texts" tabindex="0" aria-label="Reading text">${setText(set)}<div class="morehint">More text below: scroll down in this box ↓</div></div><div class="qs">${e.list.map(a => {
    const it = set.items.find(x => x.id === a.id), v = V.ans[it.id];
    return `<div class="sq"><p><b>${setQ(it)}</b></p>${setOpts(set, it).map(([val, h]) => { const sel = String(v) === String(val), right = shown && isRight(set, it, val); return `<label class="ro${right ? ' right' : ''}${shown && sel && !right ? ' wrong' : ''}"><input type="radio" name="fu-${esc(it.id)}" data-fuq="${esc(it.id)}" value="${esc(val)}" ${sel ? 'checked' : ''} ${shown ? 'disabled' : ''}> ${h}</label>`; }).join('')}${shown ? `<p class="note"><b>On ${auDate(a.d)}, Joe answered:</b> ${setLabel(set, it, a.p) || 'not saved'}</p><p>${esc(it.explain || '')}</p>` : ''}</div>`;
  }).join('')}</div></div>`;
}
function fuMarksHTML(e) {
  const m = e.mark, tick = (w, label) => `<button class="${m[w] ? '' : 'ghost'}" data-fu="tick" data-w="${w}" aria-pressed="${!!m[w]}">${m[w] ? '☑' : '☐'} ${label}</button>`;
  const body = parentUnlocked() ? `<div class="toolbar">${tick('joe', 'Joe has reviewed it')}${tick('us', 'We’ve been through it with him')}</div>
    ${e.done ? '<p class="good"><b>Both ticked, so this one is in Reviewed.</b> Untick one to bring it back.</p>' : `<p style="margin-top:14px"><b>Look at it again</b>${e.due > today() ? ` <span class="mute">(set for ${fuDay(e.due)})</span>` : ''}</p><div class="toolbar" style="margin-top:4px">${[[1, 'Tomorrow'], [3, 'In 3 days'], [7, 'In a week']].map(([n, l]) => `<button class="ghost sm" data-fu="next" data-n="${n}">${l}</button>`).join('')}</div>`}${window.CLOUD_ROLE === 'kid' ? '<div class="toolbar"><button class="link" data-fu="lock">Lock the ticks</button></div>' : ''}`
    : S.pinHash ? '<p class="mute">A parent ticks this off.</p><form id="fupin" class="toolbar"><input id="fupinv" type="password" inputmode="numeric" autocomplete="off" placeholder="Parent PIN" aria-label="Parent PIN" style="width:9em"><button class="ghost">Unlock</button></form><p class="flash" id="fupinmsg"></p>' : '<p class="mute">A parent ticks this off from their own login.</p>';
  return `<div class="card futick"><h3>Mark as reviewed</h3>${fuMsg ? `<p class="bad" role="alert">${esc(fuMsg)}</p>` : ''}${body}<p class="mute note">${m.days.length ? 'Joe worked on this on ' + m.days.map(x => auDate(x.d) + (x.ok === 1 ? ' (right on the second go)' : x.ok === 0 ? ' (still tricky)' : '')).join(', ') + '.' : 'Joe hasn’t worked on this yet.'}</p></div>`;
}
function followItemHTML() {
  const e = fuV && fuAll().find(x => x.key === fuV.key); if (!e) return followHTML();
  const V = fuV, full = fuParent(), shown = full || V.shown, a = e.list[0], foot = `<div class="toolbar"><button class="ghost" data-fu="print" data-k="${esc(e.key)}">Print or save as PDF</button></div></div>`;
  const head = `<div class="fu"><p class="mute">Follow-up from ${fuDay(e.d)} · <button class="link" data-fu="list">All follow-ups</button></p><h2 style="color:${fuCol(e)}">${esc(fuTitle(e))}</h2>`;
  if (e.set) return `${head}${fuSetHTML(e, shown)}${shown ? fuTalkHTML(e.set.part, full) + fuMarksHTML(e) : '<div class="toolbar"><button data-fu="checkset">Check</button><button class="ghost" data-fu="show">Show me</button></div>'}${foot}`;
  const it = V.it || (V.it = fuItem(e)); if (shown && !V.b) V.b = { it: fuFresh(e, it), picked: null, typed: '' };
  const B = V.b || {}, check = (w, st) => `<button data-fu="check" data-w="${w}" ${st.picked == null && !(st.typed || '').trim() ? 'disabled' : ''}>Check</button>`;
  return `${head}${full ? fuFig(it) + fuOpts(it) : `<h3>Have another go</h3>${fuAsk(it, 'a', V.a)}${shown ? '' : `<div class="toolbar">${check('a', V.a)}<button class="ghost" data-fu="show">Show me how it works</button></div>`}`}
  ${shown ? fuExplain(it, a, full ? 99 : V.n) + fuTalkHTML(it.skill, full) : ''}
  ${shown && B.it ? `<div class="fubox"><h3>${full ? 'A new one to try with him' : 'Now try a new one'}</h3>${fuAsk(B.it, 'b', B)}${B.checked ? `${B.ok ? '<p>A new question, and the method worked.</p>' : `<p>The answer is ${optShow(B.it.options[B.it.answer], B.it.answer)}. Keep this one open and come back to it another day.</p>`}${methodsHTML(B.it.methods)}${B.it.generated ? '<div class="toolbar"><button class="ghost sm" data-fu="another">Another one</button></div>' : ''}` : `<div class="toolbar">${check('b', B)}</div>`}${full ? '<p class="mute note">You’re signed in as a parent, so answers here aren’t added to Joe’s results.</p>' : ''}</div>` : ''}
  ${shown ? fuMarksHTML(e) : ''}${foot}`;
}
function fuGo(key) { if (!fuAll().some(x => x.key === key)) return go('follow'); fuV = { key, a: { picked: null, typed: '' }, b: null, n: 1, shown: false, ans: {} }; go({ name: 'followitem' }); }
function fuLog(ok) { // a day's work on it: right on the second go comes back in 3 days, otherwise tomorrow
  fuV.shown = true; if (fuParent() || SNAP) return;
  const k = fuV.key, all = S.fu || (S.fu = {}), r = all[k] || (all[k] = {}), D = r.days || (r.days = []), t = D.find(x => x.d === today());
  if (!t) D.push({ d: today(), ok: ok == null ? 2 : ok ? 1 : 0 }); else if (ok != null) t.ok = ok ? 1 : 0;
  if (fuMark(k).next > today()) save(); else fuSet(k, { next: addDays(today(), ok ? 3 : 1) });
}
function fuCheck(w) {
  const st = fuV[w], it = w === 'a' ? fuV.it : st.it; if (st.checked) return;
  if (st.typedMode) { if (!(st.typed || '').trim()) return; st.picked = typedMatch(it, st.typed); } if (st.picked == null) return;
  st.checked = true; st.ok = st.picked === it.answer;
  if (w === 'a') fuLog(st.ok);
  else if (!fuParent() && !SNAP) { // a new question counts as used, but doesn't move his ladder or his scores
    S.attempts.push({ d: today(), sk: it.skill, id: it.id, t: it.tier, ok: st.ok ? 1 : 0, s: 0, tg: 0, sl: 1, fu: 1, ...(it.seed != null ? { sd: it.seed } : {}), p: st.picked, ...(st.typedMode ? { ty: String(st.typed).slice(0, 16) } : {}) });
    if (!it.generated) { const h = ensureHistory(it.skill); if (!h.retired.includes(it.id)) h.retired.push(it.id); delete h.second[it.id]; }
    save();
  }
  render(); fuFocus();
}
function fuFocus() { const el = $('#fua') || $('#fub'); if (el && !fuParent()) el.focus({ preventScroll: true }); }
function fuClick(t) {
  const k = t.dataset.fu, w = t.dataset.w;
  if (k === 'list') { if (day && !day.paused && !confirmLeave(t)) return; fuMsg = ''; go('follow'); if (fuParent()) fuLoad(); }
  else if (k === 'open') { fuMsg = ''; fuGo(t.dataset.k); fuFocus(); }
  else if (k === 'add') { if (parentUnlocked()) { fuSet(t.dataset.k, { add: 1 }); render(); } }
  else if (k === 'print') fuPrint(t.dataset.k ? fuAll().filter(e => e.key === t.dataset.k) : w === 'ready' ? fuReady(fuAll()) : fuOpen(fuAll()));
  else if (!fuV) return;
  else if (k === 'pick') { fuV[w].picked = +t.dataset.i; render(); }
  else if (k === 'check') fuCheck(w);
  else if (k === 'show') { fuLog(null); render(); }
  else if (k === 'checkset') { const e = fuAll().find(x => x.key === fuV.key); if (e.list.some(a => fuV.ans[a.id] == null)) { toast('Answer each one first.'); return; } fuLog(e.list.every(a => isRight(e.set, e.set.items.find(x => x.id === a.id), fuV.ans[a.id]))); render(); }
  else if (k === 'step') { fuV.n++; render(); }
  else if (k === 'steps') { fuV.n = 99; render(); }
  else if (k === 'another') { const o = fuV.b.it; let q = genItem(o.skill, o.tier, null, o.kind); for (let i = 0; i < 60 && q.gen !== o.gen; i++) q = genItem(o.skill, o.tier, null, o.kind); fuV.b = { it: q, picked: null, typed: '' }; render(); fuFocus(); }
  else if (k === 'tick') { if (parentUnlocked()) { fuSet(fuV.key, { [w]: fuMark(fuV.key)[w] ? '' : today() }); render(); } }
  else if (k === 'next') { if (parentUnlocked()) { fuSet(fuV.key, { next: addDays(today(), +t.dataset.n) }); render(); } }
  else if (k === 'lock') { unlockedUntil = 0; render(); }
}
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-fu]'); if (t) fuClick(t); });
document.addEventListener('input', e => { const el = e.target; if (!fuV || !el.matches || !el.matches('#fua,#fub')) return; const w = el.dataset.w, c = document.querySelector(`[data-fu=check][data-w=${w}]`); fuV[w].typed = el.value; if (c) c.disabled = !el.value.trim(); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && fuV && e.target.matches && e.target.matches('#fua,#fub')) { e.preventDefault(); fuCheck(e.target.dataset.w); } });
document.addEventListener('change', e => { const el = e.target; if (fuV && el.dataset && el.dataset.fuq) fuV.ans[el.dataset.fuq] = el.value; });
document.addEventListener('submit', async e => {
  if (e.target.id !== 'fupin') return; e.preventDefault(); const pin = $('#fupinv').value.trim();
  if (pin && ((S.pinHash && (await hashPin(pin)) === S.pinHash) || (await resetCodeOk(pin)))) { unlockedUntil = Date.now() + 15 * 60000; render(); } else { $('#fupinmsg').textContent = 'That PIN is not right.'; $('#fupinv').value = ''; }
});

/* ---- on paper: Joe's questions first, then the parents' pages, then any nets to cut out ---- */
function cutNet(it) {
  const C = netCells(it.figure); if (!C) return ''; const V = Object.values(C), u = 36, W = (Math.max(...V.map(c => c[0])) + 1) * u + 2, H = (Math.max(...V.map(c => c[1])) + 1) * u + 2;
  return `<svg viewBox="-1 -1 ${W} ${H}" style="width:${W}mm;height:${H}mm">${Object.entries(C).map(([l, [x, y]]) => `<rect x="${x * u}" y="${y * u}" width="${u}" height="${u}" fill="none" stroke="#000" stroke-width=".5"/><text x="${x * u + u / 2}" y="${y * u + u / 2 + 5}" text-anchor="middle" font-size="14" font-family="Arial">${l}</text>`).join('')}</svg>`;
}
function fuPrintHTML(L) {
  const X = L.map((e, i) => { const it = fuItem(e); return { e, i: i + 1, it, a: e.list[0], f: it ? fuFresh(e, it) : null }; }), work = '<div class="work">Working</div><p class="ansline">Answer</p>';
  const sq = (x, fn) => x.e.list.map(a => fn(x.e.set.items.find(z => z.id === a.id), a)).join('');
  const joe = X.map(x => `<article><h2>${x.i}. ${esc(fuTitle(x.e))}</h2>${x.it ? `<div class="keep">${fuFig(x.it)}${fuOpts(x.it)}${work}</div>${x.f ? `<div class="keep"><h3>${x.i}b. A new one to try</h3>${fuFig(x.f)}${fuOpts(x.f)}${work}</div>` : ''}` : setText(x.e.set) + sq(x, it => `<div class="keep"><h3>${setQ(it)}</h3>${setOpts(x.e.set, it).map(o => `<p>${o[1]}</p>`).join('')}</div>`)}</article>`).join('');
  const us = X.map(x => {
    const t = talkFor(x.e.set ? x.e.set.part : x.it.skill);
    return `<article><h2>${x.i}. ${esc(fuTitle(x.e))}</h2>${x.it ? fuExplain(x.it, x.a, 99).replace(/<details(?: open)?>/g, '<details open>') : sq(x, (it, a) => `<div class="keep"><p><b>${setQ(it)}</b></p><p>Joe answered: ${setLabel(x.e.set, it, a.p) || 'not saved'}</p><p>The answer: ${setLabel(x.e.set, it, it.answer)}</p><p>${esc(it.explain || '')}</p></div>`)}${t ? `<div class="keep">${talkBody(t)}</div>` : ''}${x.f ? `<p><b>Answer to ${x.i}b:</b> ${optShow(x.f.options[x.f.answer], x.f.answer)}</p>` : ''}<p class="ticks">☐ Joe has reviewed it &nbsp;&nbsp; ☐ We’ve been through it with him &nbsp;&nbsp; Date: ____________</p></article>`;
  }).join('');
  return `<section><h1>Follow-ups for Joe</h1><p>${auDate(today())}. Show your working, then go through it with Mum or Dad.</p>${joe}</section><section class="newpage"><h1>For Mum and Dad: answers and how to talk it through</h1>${us}</section>
  ${X.filter(x => x.it && x.it.gen === 'net-opposite').map(x => `<section class="newpage"><h1>Cut out and fold: question ${x.i}</h1><p>Guess first. Then cut round the outside, fold along the lines and check.</p>${cutNet(x.it)}</section>`).join('')}`;
}
function fuPrint(L) {
  if (!L.length) return; let el = $('#printout'); if (!el) { el = document.createElement('div'); el.id = 'printout'; document.body.appendChild(el); }
  el.innerHTML = fuPrintHTML(L); const t = document.title; document.title = 'Follow-ups for Joe ' + auDate(today()).replace(/\//g, '-'); window.print(); document.title = t;
}

/* ================= Review log =================
   For the parents only, reached from the Parents page: everything Joe has missed, kept to go back over later. It only reads. Nothing
   here changes his sessions, the Spelling Blitz or the Follow-ups list, and Joe never sees it. */
const LOG_PAGE = 40; let logN = LOG_PAGE, logL = [];
function logWords() { // [word, times missed, last day, days missed], most missed first
  const w = {}; bzState().log.forEach(b => { if (b.kind === 'spell') (b.miss || []).forEach(x => { const o = w[x] || (w[x] = { n: 0, days: new Set() }); o.n++; o.days.add(b.d); }); });
  return Object.entries(w).map(([k, o]) => { const D = [...o.days].sort(); return [k, o.n, D[D.length - 1], D]; }).sort((x, y) => y[1] - x[1] || y[2].localeCompare(x[2]) || x[0].localeCompare(y[0]));
}
function logSums() { // [day, { round: [sums] }], newest first
  const by = {}, put = (d, k, l) => { if (l && l.length) { const o = by[d] || (by[d] = {}); o[k] = [...new Set((o[k] || []).concat(l))]; } };
  S.tests.forEach(t => { if (t.kind === 'mental') put(t.d, 'Mental maths', t.miss); });
  bzState().log.forEach(b => { if (b.kind === 'arith') put(b.d, 'Arithmetic Blitz', b.miss); });
  return Object.entries(by).sort((x, y) => y[0].localeCompare(x[0]));
}
const logItems = () => Object.values(fuGroup((S.missed || []).concat(S.attempts))).sort((x, y) => y.d.localeCompare(x.d));
const logQ = e => e.set ? `${e.list.length} missed` : plain(fuItem(e).stem);
function logHTML() {
  const W = logWords(), M = logSums(), L = logL = logItems(), dm = d => auDate(d).slice(0, 5);
  return `<div class="toolbar" style="justify-content:space-between;margin-top:0"><h2 style="margin:0">Review log</h2><span class="toolbar" style="margin:0"><button class="ghost sm" data-log="print">Print or save as PDF</button><button class="ghost sm" data-log="back">Back to Parents</button></span></div>
  <p class="mute">Everything Joe has missed, kept for you to come back to. It’s only a record: it doesn’t change his sessions, his spelling or the Follow-ups list, and he can’t see it.</p>
  <h3>Spelling (${W.length})</h3>${W.length ? `<table class="stack logw"><thead><tr><th>Word</th><th class="n">Missed</th><th>On</th></tr></thead><tbody>${W.map(([w, n, , D]) => `<tr><td><b>${esc(w)}</b></td><td class="n">${n}${n === 1 ? ' time' : ' times'}</td><td class="mute">${D.map(dm).join(', ')}</td></tr>`).join('')}</tbody></table>` : '<p class="mute">None yet.</p>'}
  <h3>Sums</h3>${M.length ? M.map(([d, o]) => `<div class="fuquick"><b>${auDate(d)}</b>${Object.entries(o).map(([k, l]) => `<p><span class="mute">${k}:</span> ${l.map(esc).join(' · ')}</p>`).join('')}</div>`).join('') : '<p class="mute">None yet.</p>'}
  <h3>Questions (${L.length})</h3><p class="mute note">From ${auDate(FU_START)}, when his answers started being kept. Click one to see it, what he answered and how it works.</p>
  ${L.slice(0, logN).map((e, i) => { const it = fuItem(e), his = it ? fuHis(it, e.list[0]) : '', q = logQ(e); return `<details class="logq" data-i="${i}"><summary><b style="color:${fuCol(e)}">${esc(fuTitle(e))}</b> <span class="mute note">${auDate(e.d)}${e.list[0].mk ? ' · timed test' : ''}${his ? ` · answered ${his}` : ''}</span><br>${esc(q.length > 130 ? q.slice(0, 127) + '…' : q)}</summary><div class="logbody"></div></details>`; }).join('')}
  ${L.length > logN ? `<div class="toolbar"><button class="ghost" data-log="more">Show ${Math.min(LOG_PAGE, L.length - logN)} more</button></div>` : ''}`;
}
function logBody(e) { // filled in when it is opened
  if (!e.set) { const it = fuItem(e); return `<div class="fu">${fuFig(it)}${fuOpts(it)}${fuExplain(it, e.list[0], 99)}${fuTalkHTML(it.skill)}</div>`; }
  const keep = fuV; fuV = { ans: {} }; try { return `<div class="fu">${fuSetHTML(e, true)}${fuTalkHTML(e.set.part)}</div>`; } finally { fuV = keep; }
}
function logPrint() {
  let el = $('#printout'); if (!el) { el = document.createElement('div'); el.id = 'printout'; document.body.appendChild(el); }
  el.innerHTML = `<h1>Joe’s review log, ${auDate(today())}</h1><h2>Spelling</h2><p>${logWords().map(([w, n]) => `${esc(w)} (${n})`).join(', ') || 'None yet.'}</p><h2>Sums</h2>${logSums().map(([d, o]) => `<p><b>${auDate(d)}</b> ${Object.values(o).flat().map(esc).join(' · ')}</p>`).join('') || '<p>None yet.</p>'}
  <h2>Questions</h2>${logItems().slice(0, logN).map(e => { const it = fuItem(e), a = e.list[0]; return `<article><h3>${auDate(e.d)} · ${esc(fuTitle(e))}</h3>${it ? `<div class="keep">${fuFig(it)}${fuOpts(it)}<p>Joe answered: ${fuHis(it, a) || 'not saved'}. The answer: ${optShow(it.options[it.answer], it.answer)}</p></div>` : e.list.map(x => { const q = e.set.items.find(z => z.id === x.id); return `<p><b>${setQ(q)}</b> Joe answered: ${setLabel(e.set, q, x.p) || 'not saved'}. ${esc(q.explain || '')}</p>`; }).join('')}</article>`; }).join('')}`;
  const t = document.title; document.title = 'Review log ' + auDate(today()).replace(/\//g, '-'); window.print(); document.title = t;
}
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-log]'); if (!t || !parentUnlocked()) return; const k = t.dataset.log;
  if (k === 'open') { logN = LOG_PAGE; go('log'); } else if (k === 'back') go('parents'); else if (k === 'print') logPrint(); else if (k === 'more') { const y = scrollY, open = [...document.querySelectorAll('.logq[open]')].map(d => d.dataset.i); logN += LOG_PAGE; render(); open.forEach(i => { const d = document.querySelector(`.logq[data-i="${i}"]`); if (d) d.open = true; }); scrollTo(0, y); } });
document.addEventListener('toggle', e => { const d = e.target; if (!d.matches || !d.matches('.logq') || !d.open) return; const b = d.querySelector('.logbody'), x = logL[+d.dataset.i]; if (b && !b.innerHTML && x) b.innerHTML = logBody(x); }, true);

/* ================= events ================= */
function confirmLeave(t) { if (t.dataset.sure) return true; t.dataset.sure = '1'; const old = t.textContent; t.textContent = 'Pause session?'; setTimeout(() => { t.textContent = old; delete t.dataset.sure; }, 3000); return false; }
document.addEventListener('click', e => {
  const t = e.target.closest('button,[data-act]'); if (!t) return;
  if (t.dataset.v) { if ((dayOn() || (session && session.kind === 'timed' && session.until)) && !confirmLeave(t)) return; leaveActivity(); go(t.dataset.v); return; }
  const a = t.dataset.act; if (!a) return; const s = session;
  switch (a) {
    case 'home': leaveActivity(); go('home'); break;
    case 'set-mins': S.sessionMins = +t.dataset.m; save(); render(); break;
    case 'section': go(t.dataset.section); break;
    case 'lesson': { const sk = BANK.skills[t.dataset.skill]; go({ name: 'lesson', skill: t.dataset.skill, section: sk?.section }); skillState(t.dataset.skill).lessonDone = true; save(); break; }
    case 'lesson-practice': { const sk = BANK.skills[t.dataset.skill]; startPractice(t.dataset.skill, { queue: (sk.lesson.practice || []).slice(), lesson: true, max: 99 }); break; }
    case 'practise': startPractice(t.dataset.skill); break;
    case 'pick': if (s && !s.checked) { s.picked = +t.dataset.i; renderItem(); } break;
    case 'check': checkItem(); break;
    case 'next': nextPractice(); break;
    case 'quit': if (s?.kind === 'practice') { if (!s.checked) s.n--; s.max = s.n; s.queue = null; if (s.n <= 0 && !(s.until && dayOn())) { leaveActivity(); go('home'); } else nextPractice(); } else { leaveActivity(); go('home'); } break;
    case 'report': askReport(); break;
    case 'report-yes': reportCurrent(); break;
    case 'report-no': closeReport(); break;
    case 'mental': startMental(5); break;
    case 'day-start': startDay(); break;
    case 'blitz-arith': startBlitz('arith'); break;
    case 'blitz-spell': startBlitz('spell'); break;
    case 'day-next': nextBlock(); break;
    case 'day-resume': resumeDay(); break;
    case 'day-at': startAt(+t.dataset.i); break;
    case 'day-quit': endDay(); break;
    case 'mental-stop': endMental(); break;
    case 'set': startSet(t.dataset.set); break;
    case 'next-set': nextSetForToday(); break;
    case 'check-set': if (blanksLeft()) break; if (s?.kind === 'diagReading') { checkDiagSet(); } else checkSet(); break;
    case 'diag': startDiag(t.dataset.section); break;
    case 't-start': s.i = 0; s.start = Date.now(); s.lastT = Date.now(); renderTest(); tickTest(); break;
    case 't-pick': s.ans[s.i] = +t.dataset.i; renderTest(); break;
    case 't-next': trackTime(); if (s.i < s.items.length - 1) { s.i++; s.grid = false; } else s.grid = true; renderTest(); break;
    case 't-back': trackTime(); if (s.i > 0) s.i--; s.grid = false; renderTest(); break;
    case 't-flag': s.flags[s.i] = !s.flags[s.i]; renderTest(); break;
    case 't-grid': s.grid = !s.grid; renderTest(); break;
    case 't-jump': trackTime(); s.i = +t.dataset.k; s.grid = false; renderTest(); break;
    case 't-finish': finishTest(); break;
    case 't-review': { const items = s.items.map(it => it); const q = items.map((it, k) => Object.assign({}, it, { _picked: s.ans[k] })); session = { kind: 'review', items: q, k: 0 }; reviewItem(); break; }
    case 'r-next': s.k++; if (s.k >= s.items.length) { session = null; go('home'); } else reviewItem(); break;
    case 'lock': unlockedUntil = 0; render(); break;
  }
});
function reviewItem() {
  const s = session, it = s.items[s.k];
  $('#app').innerHTML = `<div class="qhead"><span class="mute">Review · question ${s.k + 1} of ${s.items.length}</span></div><div class="q">${stemHTML(it)}${it.figure ? `<div class="fig">${safeSVG(it.figure)}</div>` : ''}</div>
  <div class="opts${it.options.some(o => typeof o === 'object') ? ' svgopts' : ''}">${it.options.map((o, i) => `<button class="opt${i === it.answer ? ' right' : i === it._picked ? ' wrong' : ''}" disabled><span class="ol">${LETTERS[i]}</span><span class="ot">${typeof o === 'object' ? safeSVG(o.svg) : rich(o)}</span></button>`).join('')}</div>
  <div class="fb ${it._picked === it.answer ? 'fb-good' : 'fb-bad'}">${methodsHTML(it.methods)}${it.trap ? `<p class="watch"><b>Trap:</b> ${inl(it.trap)}</p>` : ''}<div class="toolbar"><button data-act="r-next">${s.k === s.items.length - 1 ? 'Done' : 'Next'}</button></div></div>`;
  view = { name: 'review' }; window.scrollTo(0, 0);
}
function checkDiagSet() {
  const s = session, set = s.set; s.checked = true;
  const right = set.items.filter(it => isRight(set, it, s.ans[it.id])).length; s.results.push({ id: set.id, right, n: set.items.length });
  set.items.forEach(it => { const ok = isRight(set, it, s.ans[it.id]); S.attempts.push({ d: today(), sk: it.skill || 'R', id: it.id, t: set.tier, ok: ok ? 1 : 0, s: 0, tg: 0, test: 1 }); });
  renderSet();
  const nx = s.queue.shift();
  const fbBox = document.querySelector('.fb .toolbar');
  if (nx) { fbBox.innerHTML = '<button data-act="diag-next">Next part</button>'; s.pending = nx; }
  else { const tot = s.results.reduce((a, r) => a + r.right, 0), n = s.results.reduce((a, r) => a + r.n, 0); S.diag.reading = { d: today(), score: tot, n }; S.readingTier = tot / n >= 0.85 ? 2 : tot / n >= 0.6 ? 1 : 0; logSecs((Date.now() - s.start) / 1000); save(); fbBox.innerHTML = '<button data-act="home">Done: back home</button>'; }
}
document.addEventListener('click', e => { const t = e.target.closest('[data-act=diag-next]'); if (!t) return; const s = session; s.set = Object.assign({ section: 'reading' }, s.pending); s.ans = {}; s.checked = false; renderSet(); window.scrollTo(0, 0); });
document.addEventListener('change', e => {
  const el = e.target; if (!session) return;
  if (session.kind === 'timed' && S.mock && el.dataset.item) { S.mock.ans[el.dataset.item] = el.value; ttTime(); save(); return; }
  if (el.matches('select.gap')) session.ans[el.dataset.item] = el.value === '' ? undefined : el.value;
  if (el.matches('input[type=radio][data-item]')) session.ans[el.dataset.item] = el.value;
  if (session.kind === 'set' && !session.checked && S.openSet && S.openSet.id === session.set.id) { S.openSet.ans = session.ans; save(); }
});
document.addEventListener('submit', async e => {
  e.preventDefault();
  if (e.target.id === 'mform') { const v = $('#mans').value; if (v.trim()) answerMental(v); return; }
  if (e.target.id === 'pinform') {
    const pin = $('#pin').value.trim(), msg = $('#pinmsg');
    if (!/^\d{4,8}$/.test(pin)) { msg.textContent = 'Use 4 to 8 digits.'; return; }
    const h = await hashPin(pin);
    if (!S.pinHash) { if ($('#pin2').value.trim() !== pin) { msg.textContent = "The two PINs don't match."; return; } S.pinHash = h; save(); unlockedUntil = Date.now() + 15 * 60000; render(); return; }
    if (h === S.pinHash) { unlockedUntil = Date.now() + 15 * 60000; render(); } else if (await resetCodeOk(pin)) { S.pinHash = ''; save(); render(); } else { msg.textContent = 'That PIN is not right.'; $('#pin').value = ''; }
  }
});
document.addEventListener('keydown', e => {
  if (e.target && e.target.closest && e.target.closest('#tutor, #override, #cmsg, #flagbox')) return; // typing to the tutor or the override box never answers the question
  if (e.repeat && e.key === 'Enter') { if (view.name === 'item') e.preventDefault(); return; } // Enter held down must not skip past the explanation
  if (view.name === 'item' && session && !e.ctrlKey && !e.metaKey) {
    const k = e.key.toUpperCase(), i = LETTERS.indexOf(k);
    if (!session.checked && !session.typedMode && i >= 0 && i < session.item.options.length && e.target.tagName !== 'INPUT') { session.picked = i; renderItem(); }
    else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') { e.preventDefault(); if (!session.checked && (session.typedMode ? (session.typed || '').trim() : session.picked != null)) checkItem(); else if (session.checked) nextPractice(); }
  }
});

function snapBanner(when) { const d = document.createElement('div'); d.id = 'snapnote'; d.style.cssText = 'background:#fff4cc;color:#3a2e00;padding:10px max(4vw,16px);font-size:15px;border-bottom:1px solid #e6d48a'; d.textContent = "Joe's progress" + (when ? ', copied from his PC on ' + when : '') + '. View only: nothing you do here is saved.'; const m = document.getElementById('app'); m.parentNode.insertBefore(d, m); }
if (location.hash === '#parents' || SNAP) view = { name: 'parents' }; else if (location.hash === '#log') view = { name: 'log' };
addEventListener('hashchange', () => { if (location.hash === '#parents') go('parents'); else if (location.hash === '#log') go('log'); });
(async () => { if (SNAP) { try { const d = await (await fetch(SNAP, { cache: 'no-store' })).json(); S = Object.assign(blank(), d.trainer || {}); snapBanner(d.copied); } catch (e) { snapBanner(''); } } render(); try { await loadBank(); } catch (e) { $('#app').innerHTML = '<p>Could not load the questions. Please reload the page.</p>'; return; } ttSkills(); BANK.loaded = true; render(); if (BANK.missing) toast('Some questions didn’t load. Refresh the page when the internet is back.'); initDb(); })();
/* ---------- save progress file (child or parent) ---------- */
function saveProgressFile(msgId) {
  const say = h => { const m = document.getElementById(msgId); if (m) m.innerHTML = h; };
  const fname = 'oc-trainer-backup-' + today() + '.json', body = bkData();
  const viaClaude = (window.claude && claude.use) ? claude.use('downloads') : Promise.resolve(null);
  viaClaude.then(dl => {
    if (dl) return dl.save({ filename: fname, data: body }).then(() => say('Saved. Thank you!'), err => say(err && err.code === 'declined' ? 'Not saved. Press the button again and choose Save.' : 'Saving didn\'t work here. Tell a parent.'));
    try { const url = URL.createObjectURL(new Blob([body], { type: 'application/json' })); const a = document.createElement('a'); a.href = url; a.download = fname; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000); say('Saved to the Downloads folder. If nothing appeared, tell a parent.'); }
    catch (err) { say('Saving didn\'t work here. Tell a parent.'); }
  });
}
document.addEventListener('click', e => { if (e.target.closest('[data-save]')) saveProgressFile('savemsg'); });
/* ---------- back-to-top button ---------- */
(() => {
  const b = document.createElement('button'); b.type = 'button'; b.id = 'totop'; b.textContent = '↑ Top'; b.setAttribute('aria-label', 'Back to top');
  b.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:50;padding:10px 16px;border-radius:22px;border:1px solid #bbb;background:#fff;color:#222;font:600 14px Arial,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.15);cursor:pointer;display:none';
  b.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  document.body.appendChild(b);
  addEventListener('scroll', () => { b.style.display = scrollY > 500 ? 'block' : 'none'; }, { passive: true });
})();
/* ---------- backup (parents page) ---------- */
let bkPending = null;
function backupHTML() {
  return `<div class="backup" style="margin-top:22px"><h3>Backup</h3><p class="mute note">${dbRef ? 'Progress is saved online.' : 'Progress is saved in this browser on this computer.'} Download a backup now and then, or use one to move progress to another computer.</p>
  <div class="toolbar"><button class="ghost sm" data-bk="export">Download backup</button><button class="ghost sm" data-bk="pick">Restore from file</button><button class="ghost sm" data-bk="text">Backup as text</button></div>
  <input type="file" id="bkfile" accept=".json,application/json,text/plain" hidden>
  <div id="bkbox" hidden><p class="mute note">Copy this text into a file to keep it, or paste a backup here and press Restore from text.</p><textarea id="bktext" rows="5" style="width:100%;box-sizing:border-box;font:12px monospace" spellcheck="false"></textarea><div class="toolbar"><button class="ghost sm" data-bk="restore-text">Restore from text</button></div></div>
  <p class="flash" id="bkmsg"></p></div>`;
}
function bkData() { const d = JSON.parse(JSON.stringify(S)); delete d.pinHash; return JSON.stringify({ app: 'oc-trainer', exportedAt: new Date().toISOString(), data: d }); }
function bkMsg(html) { const m = document.getElementById('bkmsg'); if (m) m.innerHTML = html; }
function bkStage(text) {
  let o; try { o = JSON.parse(text); } catch (e) { bkMsg('That isn\'t a backup.'); return; }
  if (!o || o.app !== 'oc-trainer' || !o.data || typeof o.data !== 'object') { bkMsg('That isn\'t a backup for Joseph\'s Trainer.'); return; }
  bkPending = o;
  bkMsg(`Backup from ${esc(dmy(String(o.exportedAt || '').slice(0, 10)))}. Restoring replaces the progress saved here. <button class="sm" data-bk="confirm">Restore it</button> <button class="ghost sm" data-bk="cancel">Cancel</button>`);
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-bk]'); if (!t || !parentUnlocked()) return;
  const k = t.dataset.bk;
  if (k === 'export') { saveProgressFile('bkmsg'); } else if (k === 'pick') document.getElementById('bkfile').click();
  else if (k === 'text') { document.getElementById('bkbox').hidden = false; const ta = document.getElementById('bktext'); ta.value = bkData(); ta.focus(); ta.select(); }
  else if (k === 'restore-text') bkStage(document.getElementById('bktext').value.trim());
  else if (k === 'confirm' && bkPending) { const pin = S.pinHash; S = Object.assign(blank(), bkPending.data); S.pinHash = pin; bkPending = null; save(); render(); bkMsg('Restored.'); }
  else if (k === 'cancel') { bkPending = null; bkMsg(''); }
});
document.addEventListener('change', e => { if (e.target.id !== 'bkfile' || !e.target.files || !e.target.files[0]) return; e.target.files[0].text().then(bkStage); e.target.value = ''; });
/* ================= Timed tests =================
   A full test in the real shape about once a fortnight: Reading, Mathematical Reasoning and Thinking Skills, each in one sitting, multiple
   choice, no hints, a clock. The dates and kinds are in the private list 'testPlan' (parents edit them on the parents page). Each row is
   { id, d, type: 'trainer' | 'official', paper (which reading paper), name (which official test), scores: { section: [score, out of, minutes] } }.
   Trainer tests are put together here and marked straight away. Official ones are done on the department's own pages and typed in by a parent.
   A test in progress is S.mock and survives a refresh; finished sections are in S.mocks with every question's reference, so any of
   them can be gone through again. */
const TT_ORDER = ['reading', 'maths', 'thinking'], TT_MINS = { reading: 30, maths: 40, thinking: 30 }; // the reading papers are about 70% of the real length, so 30 minutes keeps the real pace
const TT_OFFICIAL = { online: ['Online practice test', 'https://se-practice.au.insights.janison.com/pages/OC'], s1: ['Sample test 1', ''], s2: ['Sample test 2', ''], s3: ['Sample test 3', ''] };
const TT_PDFS = 'https://education.nsw.gov.au/schooling/parents-and-carers/choosing-a-school-setting/selective-high-schools/placement-test/opportunity-class-practice-tests';
/* topics that are in the real maths paper but have no skill page of their own; used only in timed tests */
const TT_EXTRA = { TI: ['Time and calendars', ['timetable', 'weekday']], MO: ['Money', ['coins']], CH: ['Chance', ['chance']], NP: ['Place value', ['regroup']], OP: ['Sharing and grouping', ['packUp']], DA: ['Reading graphs', ['barTotal']] };
for (const [k, [n, g]] of Object.entries(TT_EXTRA)) GEN_KINDS[k] = g;
/* the mix, from counting the three official sample tests: [skill, level, kinds to choose from]; 'bank' = a written question he hasn't had */
const TT_MIX = {
  maths: [['G2', 'warm', ['mirrorSquare', 'symLines']], ['G2', 'test', ['mirrorCount', 'turnGrid']], ['G3', 'test', ['old']], ['G3', 'hard', ['paintCube', 'maxCubes']], ['G4', 'test', ['mapWalk', 'compass']], ['G4', 'hard', ['robot', 'blocks']],
    ['U1', 'warm', ['old']], ['U1', 'test', ['old']], ['U3', 'test', ['perim']], ['U3', 'hard', ['bank', 'perim']], ['U4', 'warm', ['old']], ['U4', 'test', ['areaGrid']],
    ['P3', 'warm', ['undoRule']], ['P3', 'test', ['bank', 'undoRule']], ['P3', 'stretch', ['bank', 'undoRule']], ['F2', 'test', ['fracLine', 'fracMid']], ['F2', 'hard', ['fracPick', 'fracSteps', 'fracShare']], ['F3', 'test', ['bank', 'fracStory']], ['F3', 'hard', ['fracStory']],
    ['R1', 'test', ['scaleUp']], ['R1', 'hard', ['bank', 'scaleUp']], ['R3', 'test', ['swapChain', 'capsSwap']], ['R3', 'hard', ['priceTwo']], ['R3', 'test', ['sumDiff']], ['S5', 'test', ['factsNumber']], ['S5', 'test', ['factsTable']], ['S5', 'hard', ['factsShape', 'factsTime']],
    ['NP', 'warm', ['regroup']], ['DA', 'hard', ['barTotal']], ['OP', 'warm', ['packUp']], ['OP', 'hard', ['packUp']], ['TI', 'test', ['weekday']], ['TI', 'stretch', ['timetable']], ['MO', 'warm', ['coins']], ['CH', 'test', ['chance']]],
  thinking: [['CT1', 'test', ['bank']], ['CT1', 'test', ['bank']], ['CT1', 'hard', ['bank']], ['CT2', 'test', ['bank']], ['CT2', 'test', ['bank']], ['CT2', 'hard', ['bank']], ['CT3', 'warm', ['ruleTalk']], ['CT3', 'test', ['bank', 'ruleTalk']], ['CT3', 'hard', ['ruleTalk']], ['CT4', 'test', ['mustBe']], ['CT4', 'hard', ['bank', 'mustBe']],
    ['LD1', 'test', ['order', 'gaps']], ['LD2', 'warm', ['row', 'table']], ['LD2', 'hard', ['match']], ['LD3', 'hard', ['liars']], ['LD4', 'test', ['whichClue']], ['LD4', 'hard', ['bank', 'whichClue']], ['PS1', 'warm', ['comboTable']], ['PS1', 'test', ['bank', 'comboTable']], ['PS1', 'stretch', ['comboTable']], ['PS5', 'warm', ['machine']], ['PS5', 'test', ['code']], ['PS5', 'test', ['bank', 'machine']],
    ['SV1', 'warm', ['netCube', 'netValid']], ['SV1', 'test', ['diceViews', 'diceRoll', 'netSum']], ['SV2', 'warm', ['planMatch', 'old']], ['SV2', 'hard', ['viewFrom', 'turnSolid', 'maxCubes', 'paintCube']], ['SV3', 'test', ['fitPiece', 'punch']], ['SV3', 'test', ['flipOdd', 'turnPattern']], ['SV3', 'hard', ['sheets', 'countShapes', 'mirrorClock']]],
};
let ttPlan = null, ttEdit = null, ttMsg = '', ttShown = null;
try { ttPlan = JSON.parse(localStorage.getItem('oc-test-plan') || 'null'); } catch (e) {}
const ttRerender = () => { if (['home', 'parents'].includes(view.name) && BANK.loaded) render(); };
let ttAt = Date.now();
async function ttLoad() { ttAt = Date.now(); try { const d = window.claude && claude.list ? await claude.list('testPlan') : null; if (d && Array.isArray(d.tests) && JSON.stringify(d) !== JSON.stringify(ttPlan)) { ttPlan = d; try { localStorage.setItem('oc-test-plan', JSON.stringify(d)); } catch (e) {} ttRerender(); } } catch (e) {} }
setTimeout(ttLoad, 1200);
const ttPapersReady = getBank('bank/tests.json').then(d => { BANK.papers = d.papers; }, () => { BANK.papers = BANK.papers || null; });
/* names and stand-in skills for the extra topics, so results and Follow-ups can show them; they never join the daily mix */
function ttSkills() { for (const [k, [n]] of Object.entries(TT_EXTRA)) if (!BANK.skills[k]) BANK.skills[k] = { id: k, section: 'maths', name: n, kidName: n, items: [], testOnly: true }; }

/* ---- which test is on ---- */
const ttRows = () => ((ttPlan && ttPlan.tests) || []).slice().sort((a, b) => a.d.localeCompare(b.d));
const ttRes = (row, sec) => { if (row.type === 'official') { const s = (row.scores || {})[sec]; return s ? { ok: s[0], n: s[1], secs: s[2] ? s[2] * 60 : 0 } : null; } return (S.mocks || []).find(m => m.pid === row.id && m.sec === sec) || null; };
const ttComplete = row => TT_ORDER.every(s => ttRes(row, s));
const ttOpenRow = () => S.mock ? ttRows().find(r => r.id === S.mock.pid) : null; // the test he is part-way through a section of
const ttNow = () => ttOpenRow() || ttRows().find(r => r.type === 'trainer' && r.d <= today() && !ttComplete(r)) || null; // the oldest one not finished, so none is skipped
const ttOff = () => ttRows().filter(r => r.type === 'official' && r.d <= today() && r.d >= addDays(today(), -21) && !ttComplete(r)).pop() || null;
const ttTodo = r => TT_ORDER.filter(s => !ttRes(r, s)).map(s => SECTIONS[s].name).join(', ');
const ttNext = () => ttRows().find(r => r.d > today());
const ttNo = row => ttRows().findIndex(r => r.id === row.id) + 1 || '';
const ttPct = r => Math.round(r.ok / r.n * 100);
const ttAvg = row => { const R = TT_ORDER.map(s => ttRes(row, s)); return R.every(Boolean) ? Math.round(R.reduce((a, r) => a + r.ok / r.n, 0) / 3 * 100) : null; };
function ttHomeHTML() {
  if (Date.now() - ttAt > 600000) setTimeout(ttLoad); // a parent may have changed the dates
  const r = ttNow(), o = ttOff(), nx = ttNext(), offCard = o ? `<div class="card revisitcard"><h3>Timed test ${ttNo(o)}: the official practice test</h3><p>This one is on the real test website or on paper, so do it with Mum or Dad. Still to do: ${ttTodo(o)}.</p></div>` : '';
  if (!r) return offCard || (nx && nx.d <= addDays(today(), 3) ? `<p class="mute note">Next timed test: ${dayName(nx.d)} ${auDate(nx.d)}.</p>` : '');
  const open = S.mock && S.mock.pid === r.id ? S.mock : null;
  return `<div class="card revisitcard"><h3>Timed test ${ttNo(r)}</h3><p>Three sections, like the real test. Do them in any order. Each one is done in one go, with a break in between. Your normal session can wait today.</p>
  <div class="toolbar">${TT_ORDER.map(s => { const x = ttRes(r, s); return x ? `<span class="good"><b>${SECTIONS[s].name}: ${x.ok} out of ${x.n}</b></span>` : `<button data-tt="start" data-s="${s}" style="--sc:${SECTIONS[s].col}">${open && open.sec === s ? `Carry on with ${SECTIONS[s].name} · ${Math.max(1, Math.ceil(open.left / 60000))} min left` : `${SECTIONS[s].name} · ${TT_MINS[s]} min`}</button>`; }).join('')}</div></div>${offCard}`;
}

/* ---- putting a test together ---- */
function ttFresh(sk, tier, taken) { // an unused written question, at this level or the nearest one that has some
  const T = LADDER_TIERS.indexOf(tier); for (const t of [T, T + 1, T - 1, T + 2, T - 2, T - 3, T + 3]) { if (t < 0 || t > 3) continue; const f = freshAt(sk, t).filter(i => !taken.has(i.id)); if (f.length) return pick(f); } return null;
}
function ttMake(sec) { // references only: every question is rebuilt from its id, or from its seed
  const taken = new Set(), used = new Set(), asked = new Set(), face = q => q.stem + (q.figure || ''), out = []; // never the same question twice in one test
  for (const [sk, tier, kinds] of TT_MIX[sec]) {
    let ref = null, q = null; const K = kinds.filter(k => k !== 'bank');
    if (kinds.includes('bank') && BANK.skills[sk]) { const it = ttFresh(sk, tier, taken); if (it) { taken.add(it.id); ref = { k: sk, id: it.id, t: it.tier }; } }
    if (!ref) { const [s, g] = K.length ? [sk, shuffled(K).sort((a, b) => used.has(sk + a) - used.has(sk + b))[0]] : pick([['CT3', 'ruleTalk'], ['CT4', 'mustBe'], ['LD4', 'whichClue']]); for (let k = 0; k < 30; k++) { q = genItem(s, tier, null, g); if (q.options && !asked.has(face(q)) && !(sec === 'maths' && q.options.length === 4 && typeof q.options[0] === 'object')) break; } asked.add(face(q)); used.add(sk + g); ref = { k: s, t: tier, g, s: q.seed }; }
    out.push(ref);
  }
  const rank = r => LADDER_TIERS.indexOf(r.t) + Math.random() * 1.4; // easier ones towards the start, as in the real test, but not strictly
  return out.map(r => [rank(r), r]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
}
function ttItem(ref, sec) { // the question as he sees it. Thinking has four choices, so a fifth is dropped; map = where each choice sits in the full question
  const it = ref.id ? Object.assign({}, itemById(ref.id)) : genItem(ref.k, ref.t, ref.s, ref.g); if (!it.options) return { id: ref.id, skill: ref.k, section: sec, tier: ref.t, stem: 'This question has been taken out. It doesn’t count.', options: [], answer: -1, map: [], gone: true }; let map = it.options.map((_, i) => i);
  // the real maths paper always has five choices, so a fifth is added where the question has four
  if (sec === 'maths' && map.length === 4 && it.options.every(o => typeof o === 'string')) {
    const N = it.options.map(o => Number(o)), near = N.every(Number.isInteger) ? (ref.s % 2 ? [Math.min(...N) - 1, Math.min(...N) - 2, Math.max(...N) + 2] : [Math.max(...N) + 2]).find(x => x > 0) : null, D = ['north-east', 'south-west', 'south-east', 'north-west'], add = near != null ? String(near) : it.options.every(o => /^(north|south|east|west)/.test(o)) ? D.filter(x => !it.options.includes(x))[ref.s % 3] : null;
    if (add) { const at = near != null ? N.filter(x => x < near).length : ref.s % 5; map.splice(at, 0, -1); it.why = it.why && map.map(i => i < 0 ? '' : it.why[i]); it.options = map.map(i => i < 0 ? add : it.options[i]); it.answer = map.indexOf(it.answer); return Object.assign(it, { map }); }
  }
  while (sec === 'thinking' && map.length > 4) { const w = map.filter(i => i !== it.answer); map = map.filter(i => i !== w[(ref.s || 0) % w.length]); }
  return Object.assign(it, { map, options: map.map(i => it.options[i]), why: it.why ? map.map(i => it.why[i]) : null, answer: map.indexOf(it.answer) });
}
const ttPaper = n => { const P = BANK.papers || []; return typeof n === 'string' ? P.find(p => p.id === n) || null : P.length ? P[((n || 1) - 1) % P.length] : null; }; // by its id, or by its number in the plan
const ttOut = (m, i) => !!((m.out || {})[i] || (session && session.items && session.items[i] && session.items[i].gone)); // left out of the score

/* ---- doing it ---- */
async function ttStart(sec) {
  const row = ttNow(); if (!row || row.type !== 'trainer' || ttRes(row, sec)) return go('home');
  if (sec === 'reading') { await ttPapersReady; if (!BANK.papers) { toast('The reading paper didn’t load. Check the internet and refresh the page.'); return; } }
  if (S.mock && !(S.mock.pid === row.id && S.mock.sec === sec)) { if (ttOpenRow()) return toast(`Finish ${SECTIONS[S.mock.sec].name} first. Press “Carry on”.`); delete S.mock; } // its test has been taken off the list
  if (!S.mock) S.mock = { pid: row.id, sec, d: today(), refs: sec === 'reading' ? null : ttMake(sec), paper: sec === 'reading' ? ttPaper(row.paper).id : null, ans: {}, fl: {}, out: {}, tm: {}, seen: {}, i: -1, left: TT_MINS[sec] * 60000, br: 0 };
  else S.mock.br++;
  ttOpen(); save();
}
function ttOpen() {
  const m = S.mock; if (m.sec === 'reading' && !ttPaper(m.paper)) { delete S.mock; save(); return toast('That reading paper has been taken out. Start the section again.'); }
  session = { kind: 'timed', sec: m.sec, items: m.sec === 'reading' ? null : m.refs.map(r => ttItem(r, m.sec)), sets: m.sec === 'reading' ? ttPaper(m.paper).sets : null, grid: false, checked: false, get ans() { return m.ans; } };
  if (m.i >= 0) ttRun(); go({ name: 'timed', section: m.sec });
}
function ttRun() { const s = session; s.until = Date.now() + S.mock.left; s.lastT = s.t0 = s.saved = s.tk = Date.now(); ttTick(); }
function ttGap() { // the clock doesn't run while the problem box is open, or while the computer was asleep
  const s = session; if (!s || s.kind !== 'timed' || !s.until || !S.mock) return; const now = Date.now(), gap = now - s.tk, slept = gap > 90000; s.tk = now;
  if (slept || $('#flagbox')) { s.until += gap; s.lastT += gap; s.t0 += gap; if (slept) S.mock.br++; }
}
const ttLeft = () => (ttGap(), session && session.until) ? Math.max(0, session.until - Date.now()) : S.mock ? S.mock.left : 0;
const ttClock = ms => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
function ttTick() {
  const s = session; if (!s || s.kind !== 'timed' || !s.until || !S.mock) return; const left = ttLeft(), el = $('#ttleft'); if (el) { el.textContent = ttClock(left); el.classList.toggle('bad', left < 300000); }
  if (!left) return ttFinish(); if (Date.now() - s.saved > 15000) { s.saved = Date.now(); S.mock.left = left; save(); } clearTimeout(ttTick.t); ttTick.t = setTimeout(ttTick, 500);
}
function ttTime() { ttGap(); const s = session, m = S.mock; if (m.i >= 0 && s.lastT) m.tm[m.i] = Math.round(((m.tm[m.i] || 0) + (Date.now() - s.lastT) / 1000) * 10) / 10; s.lastT = Date.now(); m.left = ttLeft(); }
function ttPause() { const s = session; if (!s || s.kind !== 'timed' || !S.mock || !s.until) return; ttTime(); logSecs((Date.now() - s.t0) / 1000); s.until = 0; }
window.addEventListener('pagehide', () => { if (session && session.kind === 'timed' && session.until && S.mock) { ttTime(); save(); } });
const ttBlank = k => ttOut(S.mock, k) ? 0 : session.sets ? session.sets[k].items.filter(it => S.mock.ans[it.id] == null || S.mock.ans[it.id] === '').length : S.mock.ans[k] == null ? 1 : 0;
function ttRender() {
  const s = session, m = S.mock, app = $('#app'); if (!s || s.kind !== 'timed' || !m) return go('home'); const n = s.sets ? s.sets.length : s.items.length, read = !!s.sets, total = read ? s.sets.reduce((a, x) => a + x.items.length, 0) : n;
  if (m.i < 0) { app.innerHTML = `<div class="jan"><div class="janbar"><span>Instructions</span></div><div class="janbody"><h2>${SECTIONS[m.sec].long}</h2><p>${read ? `5 parts, ${total} answers` : `${total} questions`} · ${TT_MINS[m.sec]} minutes.</p><ul><li>Choose an answer, then click <b>Next</b>. You can go back and change any answer until the time is up.</li><li>Not sure? Make your best guess${read ? '' : ' and click <b>Flag</b>'}, and come back later. A wrong answer costs nothing, so don’t leave any out.</li><li>Click the ${read ? 'part' : 'question'} number at the top to see what is left and jump to it.</li>${read ? '' : '<li>Use paper for working out. No calculator.</li>'}<li>The clock starts when you press Start.</li></ul></div><div class="janfoot"><span></span><button class="jnext" data-tt="go">Start ▸</button></div></div>`; return; }
  m.seen[m.i] = 1; const blanks = [...Array(n).keys()].reduce((a, k) => a + ttBlank(k), 0);
  const grid = s.grid ? `<div class="jgrid"><div class="jlegend"><span><i class="ans"></i>Answered</span><span><i class="na"></i>Not answered</span><span><i class="nr"></i>Not read</span>${read ? '' : '<span><i class="fl"></i>Flagged</span>'}</div><div class="jcells">${[...Array(n).keys()].map(k => `<button class="jc ${!ttBlank(k) ? 'ans' : m.seen[k] ? 'na' : 'nr'}${m.fl[k] ? ' fl' : ''}${k === m.i ? ' cur' : ''}" data-tt="jump" data-k="${k}">${k + 1}</button>`).join('')}</div><p>${blanks ? `<b>${blanks} not answered yet.</b> A guess costs nothing.` : 'Everything is answered. Use the time left to check.'}</p>${s.sure ? `<p><b>Finish ${SECTIONS[m.sec].name} now?</b> ${ttClock(ttLeft())} left${blanks ? `, and ${blanks} not answered` : ''}. You can’t come back to it.</p>` : ''}<div class="toolbar">${s.sure ? '<button class="jback" data-tt="stay">Keep going</button><button class="jnext" data-tt="sure" style="margin-left:60px">Yes, finish</button>' : `<button class="jnext" data-tt="finish">Finish ${SECTIONS[m.sec].name}</button>`}</div></div>` : '';
  const bar = `<div class="janbar"><button class="jq" data-tt="grid">${read ? 'Part' : 'Question'} ${m.i + 1} of ${n} ▦</button><span id="ttleft" class="${ttLeft() < 300000 ? 'bad' : ''}">${ttClock(ttLeft())}</span></div>${grid}`;
  let body; if (read) { const set = s.sets[m.i]; body = `<div class="janbody"><p class="mute">${esc({ fiction: 'Read the story, then answer the questions.', cloze: 'Choose the best word for each gap.', poem: 'Read the poem, then answer the questions.', gapmatch: 'Six sentences have been taken out. Choose the sentence for each gap.', extracts: 'Match each statement to an extract.' }[set.part])}</p><h2>${esc(set.title)}</h2>${setBody(set, { ans: m.ans, checked: false })}</div>`; }
  else { const it = s.items[m.i]; body = `<div class="janbody"><div class="q">${stemHTML(it)}${it.figure ? `<div class="fig">${safeSVG(it.figure)}</div>` : ''}</div><div class="opts${it.options.some(o => typeof o === 'object') ? ' svgopts' : ''}">${it.options.map((o, k) => `<button class="opt${m.ans[m.i] === k ? ' sel' : ''}" data-tt="pick" data-k="${k}"><span class="ol">${LETTERS[k]}</span><span class="ot">${typeof o === 'object' ? safeSVG(o.svg) : rich(o)}</span></button>`).join('')}</div></div>`; }
  if (ttOut(m, m.i)) body = body.replace('<div class="janbody">', '<div class="janbody"><p class="mute">You told us something is wrong here, so it won’t count.</p>');
  app.innerHTML = `<div class="jan">${bar}${body}<div class="janfoot"><button class="jback" data-tt="back" ${m.i === 0 ? 'disabled' : ''}>◂ Back</button><span>${read ? '' : `<button class="jflag${m.fl[m.i] ? ' on' : ''}" data-tt="flag">Flag ⚑</button>`}<button class="jnext" data-tt="next">${m.i === n - 1 ? 'Check what’s left' : 'Next ▸'}</button></span></div></div>`;
}
function ttFinish() {
  const s = session, m = S.mock; if (!m) return; const fb = $('#flagbox'); if (fb) fb.remove(); ttTime(); clearTimeout(ttTick.t); if (s.t0) logSecs((Date.now() - s.t0) / 1000); const by = {}, d = today(), used = TT_MINS[m.sec] * 60000 - m.left; let ok = 0, n = 0;
  const count = (k, right) => { n++; if (right) ok++; const b = by[k] || (by[k] = [0, 0]); b[1]++; if (right) b[0]++; };
  if (s.sets) s.sets.forEach((set, k) => { if (!ttOut(m, k)) set.items.forEach(it => { const v = m.ans[it.id], r = v != null && v !== '' && isRight(set, it, v); count(set.part, r); S.attempts.push({ d, sk: 'R', id: it.id, t: 'test', ok: r ? 1 : 0, s: 0, tg: it.targetSeconds || 0, mk: m.pid, ...(v != null && v !== '' ? { p: v } : {}) }); }); });
  else s.items.forEach((it, k) => { if (ttOut(m, k)) return; const v = m.ans[k], r = v === it.answer, ref = m.refs[k]; count(it.skill, r);
    S.attempts.push({ d, sk: it.skill, id: it.id, t: it.tier, ok: r ? 1 : 0, s: Math.round(m.tm[k] || 0), tg: it.targetSeconds || 0, mk: m.pid, ...(v == null ? {} : it.map[v] < 0 ? { ty: it.options[v] } : { p: it.map[v] }), ...(ref.id ? {} : { sd: ref.s, g: ref.g }) });
    if (ref.id) { const h = ensureHistory(it.skill); if (!h.retired.includes(it.id)) h.retired.push(it.id); delete h.second[it.id]; } });
  const res = { pid: m.pid, sec: m.sec, d, n, ok, secs: Math.round(used / 1000), br: m.br, blank: (s.sets || s.items).reduce((a, x, k) => a + ttBlank(k), 0), by, ...(m.out && Object.keys(m.out).length ? { out: m.out } : {}), ans: m.ans, tm: m.tm, ...(m.refs ? { refs: m.refs } : { paper: m.paper }) };
  (S.mocks || (S.mocks = [])).push(res); delete S.mock;
  (S.reports || (S.reports = [])).push({ d, t: new Date().toTimeString().slice(0, 5), id: `test-${res.pid}-${res.sec}`, auto: true, info: 'test', picked: null, note: `Timed test ${res.pid}, ${SECTIONS[res.sec].name}: ${ok}/${n} in ${Math.round(used / 60000)} min, ${res.blank} blank, stopped ${res.br} time(s)`, by });
  session = null; save(); ttShown = { pid: res.pid, sec: res.sec }; go({ name: 'timedres', section: res.sec });
}

/* ---- the result, and going through the answers ---- */
const TT_PART = { fiction: 'Story', cloze: 'Choose the word', poem: 'Poem', gapmatch: 'Missing sentences', extracts: 'Four extracts' };
function ttResHTML() {
  const v = ttShown, r = v && (S.mocks || []).find(m => m.pid === v.pid && m.sec === v.sec); if (!r) return '<p>That result isn’t here any more.</p>'; const row = ttRows().find(x => x.id === r.pid), par = parentUnlocked() && view.par, left = row ? TT_ORDER.filter(s => !ttRes(row, s)) : [], miss = r.n - r.ok;
  if (v.k != null) return ttReviewHTML(r, v);
  const rows = Object.entries(r.by).map(([k, [a, b]]) => [r.sec === 'reading' ? TT_PART[k] : (BANK.skills[k] || {}).kidName || k, a, b]).sort((x, y) => x[1] / x[2] - y[1] / y[2] || y[2] - x[2]);
  return `<div class="res"><p class="mute">Timed test${row ? ' ' + ttNo(row) : ''} · ${SECTIONS[r.sec].long} · ${auDate(r.d)}</p><h2>${r.ok} out of ${r.n}</h2><p>${Math.round(r.secs / 60)} of ${TT_MINS[r.sec]} minutes used.${r.blank ? ` ${r.blank} left blank.` : ''}${r.out ? ` ${Object.keys(r.out).length} left out because something was wrong.` : ''}${par && r.br ? ` The clock was stopped ${r.br === 1 ? 'once' : r.br + ' times'}.` : ''}</p>
  ${par ? '' : `<p>${left.length ? `Still to do: ${left.map(s => SECTIONS[s].name).join(' and ')}. Have a break first.` : row ? 'That’s the whole test done. Well done for sticking with it.' : 'That section is done.'}</p>`}
  <div class="toolbar">${miss ? `<button data-tt="review" data-w="1">Go through the ${miss} missed</button>` : ''}<button class="ghost" data-tt="review" data-w="0">Go through them all</button><button class="ghost" ${par ? 'data-v="parents"' : 'data-act="home"'}>${par ? 'Back to Parents' : 'Home'}</button></div>
  <h3>By topic, lowest first</h3><table><tbody>${rows.map(([n, a, b]) => `<tr><td>${esc(n)}</td><td class="n">${a} out of ${b}</td></tr>`).join('')}</tbody></table></div>`;
}
function ttReviewHTML(r, v) {
  const nav = (k, n, t) => `<div class="toolbar"><button class="ghost" data-tt="rv" data-n="-1" ${k ? '' : 'disabled'}>◂ Back</button><button data-tt="rv" data-n="1">${k === n - 1 ? 'Done' : t}</button><button class="link" data-tt="rvx">Back to the result</button></div>`;
  if (r.sec === 'reading') { const P = ttPaper(r.paper); if (!P) return `<p>${BANK.papers ? 'That reading paper has been taken out, so it can’t be shown.' : 'The reading paper didn’t load. Check the internet and refresh the page.'}</p><div class="toolbar"><button class="ghost" data-tt="rvx">Back to the result</button></div>`; const L = ttMissed(r, v.miss), set = L[v.k], sc = set.items.filter(it => isRight(set, it, r.ans[it.id])).length;
    return `<div class="qhead"><span class="mute">${TT_PART[set.part]} · ${v.k + 1} of ${L.length}</span><span><b>${sc} out of ${set.items.length}</b></span></div><h2>${esc(set.title)}</h2>${setBody(set, { ans: r.ans, checked: true })}${['cloze', 'gapmatch'].includes(set.part) ? `<div class="fb">${set.items.map(it => `<p><b>${it.gap}.</b> ${esc(it.explain)}</p>`).join('')}</div>` : ''}${nav(v.k, L.length, 'Next part')}`; }
  const idx = ttMissed(r, v.miss), i = idx[v.k], it = ttItem(r.refs[i], r.sec), p = r.ans[i], good = p === it.answer, w = p != null && !good && it.why && it.why[p];
  if (it.gone) return `<p>${it.stem}</p>${nav(v.k, idx.length, 'Next')}`;
  return `<div class="qhead"><span class="mute">Question ${i + 1} · ${esc((BANK.skills[it.skill] || {}).kidName || '')}</span><span class="mute">${v.k + 1} of ${idx.length} · ${Math.round(r.tm[i] || 0)} seconds</span></div>${r.out && r.out[i] ? '<p class="mute">Left out of the score, because something was wrong with it.</p>' : ''}<div class="q">${stemHTML(it)}${it.figure ? `<div class="fig">${safeSVG(it.figure)}</div>` : ''}</div>
  <div class="opts${it.options.some(o => typeof o === 'object') ? ' svgopts' : ''}">${it.options.map((o, k) => `<button class="opt${k === it.answer ? ' right' : k === p ? ' wrong' : ''}" disabled><span class="ol">${LETTERS[k]}</span><span class="ot">${typeof o === 'object' ? safeSVG(o.svg) : rich(o)}</span></button>`).join('')}</div>
  <div class="fb ${good ? 'fb-good' : 'fb-bad'}">${good ? '<h3>Right.</h3>' : p == null ? `<h3>Left blank. The answer is ${LETTERS[it.answer]}.</h3>` : `<h3>The answer is ${LETTERS[it.answer]}.</h3>${w ? `<p><b>${LETTERS[p]}:</b> ${inl(w)}</p>` : ''}`}${methodsHTML(it.methods)}${it.trap ? `<p class="watch"><b>Trap:</b> ${inl(it.trap)}</p>` : ''}</div>${nav(v.k, idx.length, 'Next')}`;
}
function ttMissed(r, miss) { // what to go through: question numbers, or the parts of a reading paper
  const out = r.out || {}; if (r.sec === 'reading') { const P = ttPaper(r.paper); return P ? P.sets.filter((x, k) => !miss || (!out[k] && x.items.some(it => !isRight(x, it, r.ans[it.id])))) : []; }
  return r.refs.map((x, i) => i).filter(i => { if (!miss) return true; const it = ttItem(r.refs[i], r.sec); return !out[i] && !it.gone && it.answer !== r.ans[i]; });
}

document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-tt]'); if (!t) return; const a = t.dataset.tt, s = session, m = S.mock, n = s && s.kind === 'timed' ? (s.sets || s.items).length : 0;
  if (a === 'start') { if (dayOn()) leaveActivity(); return void ttStart(t.dataset.s); }
  if (a === 'open') { ttShown = { pid: t.dataset.p, sec: t.dataset.s }; return go({ name: 'timedres', section: t.dataset.s, par: 1 }); }
  if (a === 'review') { const r = S.mocks.find(x => x.pid === ttShown.pid && x.sec === ttShown.sec); if (t.dataset.w === '1' && !ttMissed(r, true).length && !(r.sec === 'reading' && !ttPaper(r.paper))) return toast('Those questions have been taken out.'); ttShown.k = 0; ttShown.miss = t.dataset.w === '1'; render(); return window.scrollTo(0, 0); }
  if (a === 'rvx') { delete ttShown.k; render(); return window.scrollTo(0, 0); }
  if (a === 'rv') { const r = S.mocks.find(x => x.pid === ttShown.pid && x.sec === ttShown.sec); ttShown.k += +t.dataset.n; if (ttShown.k >= ttMissed(r, ttShown.miss).length) delete ttShown.k; render(); return window.scrollTo(0, 0); }
  if (a.startsWith('p-')) return void ttPlanClick(a, t);
  if (!n || !m) return;
  const move = k => { ttTime(); m.i = k; s.grid = false; s.sure = 0; save(); ttRender(); window.scrollTo(0, 0); };
  if (a === 'go') { m.i = 0; ttRun(); save(); ttRender(); window.scrollTo(0, 0); }
  else if (a === 'pick') { m.ans[m.i] = +t.dataset.k; ttTime(); save(); ttRender(); }
  else if (a === 'next') { if (m.i < n - 1) move(m.i + 1); else { ttTime(); s.grid = true; s.sure = 0; ttRender(); window.scrollTo(0, 0); } }
  else if (a === 'back') { if (m.i > 0) move(m.i - 1); }
  else if (a === 'jump') move(+t.dataset.k);
  else if (a === 'flag') { m.fl[m.i] = m.fl[m.i] ? 0 : 1; save(); ttRender(); }
  else if (a === 'grid') { s.grid = !s.grid; s.sure = 0; ttRender(); }
  else if (a === 'finish') { s.sure = 1; ttRender(); }
  else if (a === 'stay') { s.sure = 0; ttRender(); }
  else if (a === 'sure') ttFinish();
});

/* ---- parents: dates, scores and results ---- */
let ttFix = false; // changing scores already typed in
const ttBegun = r => TT_ORDER.some(s => ttRes(r, s)) || (S.mock && S.mock.pid === r.id);
const ttCan = () => window.CLOUD_ROLE === 'parent' && !SNAP;
function ttParentsHTML() {
  const R = (ttEdit || ttRows()), can = ttCan(), cell = (r, s) => { const x = ttRes(r, s); if (r.type === 'official' && can && r.d <= today() && (!x || ttFix)) return `<td class="n ttin" data-h="${SECTIONS[s].name}"><input type="number" min="0" value="${x ? x.ok : ''}" data-ttsc="${r.id}|${s}|0" aria-label="Test ${ttNo(r)} ${SECTIONS[s].name} score"> / <input type="number" min="1" data-ttsc="${r.id}|${s}|1" value="${x ? x.n : { reading: 33, maths: 35, thinking: 30 }[s]}" aria-label="Test ${ttNo(r)} ${SECTIONS[s].name} out of"></td>`; return `<td class="n" data-h="${SECTIONS[s].name}">${x ? (r.type === 'trainer' ? `<button class="link" data-tt="open" data-p="${esc(r.id)}" data-s="${s}">${x.ok}/${x.n}</button>` : `${x.ok}/${x.n}`) + ` <span class="mute">${ttPct(x)}%</span>` : '–'}</td>`; };
  const kinds = r => `<select data-ttk="${r.id}" aria-label="Kind of test">${[['trainer', 'In the trainer'], ...Object.entries(TT_OFFICIAL).map(([k, v]) => [k, 'Official: ' + v[0]])].map(([k, l]) => `<option value="${k}" ${(r.type === 'trainer' ? 'trainer' : r.name) === k ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  const row = r => { const started = ttBegun(r), av = ttAvg(r); return `<tr><td>${ttEdit && !started ? `<input type="date" data-ttd="${r.id}" value="${r.d}" aria-label="Date"> ${kinds(r)} <button class="link" data-tt="p-del" data-p="${r.id}">Remove</button>` : `<b>${auDate(r.d)}</b> ${r.type === 'trainer' ? 'In the trainer' : `Official: <a href="${(TT_OFFICIAL[r.name] || [])[1] || TT_PDFS}" target="_blank" rel="noopener">${(TT_OFFICIAL[r.name] || ['practice test'])[0]}</a>`}`}</td>${TT_ORDER.map(s => cell(r, s)).join('')}<td class="n" data-h="Overall"><b>${av == null ? '' : av + '%'}</b></td></tr>`; };
  return `<h3 style="margin-top:0">Timed tests</h3><p class="mute note">All three sections, once a fortnight. Trainer tests are marked straight away; click a score to go through the answers. For an official one, open it on your own login, then type the scores in here. Overall counts each section equally, as the real test does.</p>
  ${R.length ? `<div style="overflow-x:auto"><table class="ttplan"><thead><tr><th>Test</th><th class="n">Reading</th><th class="n">Maths</th><th class="n">Thinking</th><th class="n">Overall</th></tr></thead><tbody>${R.map(row).join('')}</tbody></table></div>` : '<p class="mute">No dates set yet.</p>'}
  ${can ? `<div class="toolbar">${ttEdit ? '<button class="sm" data-tt="p-save">Save dates</button><button class="ghost sm" data-tt="p-add">Add a test</button><button class="ghost sm" data-tt="p-cancel">Cancel</button>' : `${ttFix || R.some(r => r.type === 'official' && r.d <= today() && !ttComplete(r)) ? '<button class="sm" data-tt="p-scores">Save scores</button>' : ''}<button class="ghost sm" data-tt="p-edit">Change dates</button>${ttFix ? '<button class="ghost sm" data-tt="p-fix">Cancel</button>' : R.some(r => r.type === 'official' && Object.keys(r.scores || {}).length) ? '<button class="ghost sm" data-tt="p-fix">Correct a score</button>' : ''}`}</div>` : ''}<p class="flash" id="ttmsg" role="status">${esc(ttMsg)}</p>`;
}
async function ttSavePlan(tests) {
  try { if (!window.claude || !claude.putList) throw new Error('offline'); const d = { tests, by: 'parent', at: new Date().toISOString() }; await claude.putList('testPlan', d); ttPlan = d; try { localStorage.setItem('oc-test-plan', JSON.stringify(d)); } catch (e) {} ttMsg = 'Saved.'; ttEdit = null; ttFix = false; } catch (e) { ttMsg = 'That didn’t save. Check the internet and try again.'; }
  render();
}
const ttRead = () => { document.querySelectorAll('[data-ttd]').forEach(i => { const r = ttEdit.find(x => x.id === i.dataset.ttd); if (r && i.value) r.d = i.value; }); document.querySelectorAll('[data-ttk]').forEach(i => { const r = ttEdit.find(x => x.id === i.dataset.ttk); if (!r) return; if (i.value === 'trainer') { r.type = 'trainer'; delete r.name; } else { r.type = 'official'; r.name = i.value; } }); };
async function ttPlanClick(a, t) {
  if (!ttCan()) return; ttMsg = '';
  if (a === 'p-fix') { ttFix = !ttFix; return render(); } if (a === 'p-edit') { ttFix = false; ttEdit = JSON.parse(JSON.stringify(ttRows())); return render(); } if (a === 'p-cancel') { ttEdit = null; return render(); }
  if (a === 'p-scores') { // fresh copy first, so the other parent's changes aren't lost
    let base = ttRows(); try { const d = await claude.list('testPlan'); if (d && d.tests) base = d.tests; } catch (e) {} const v = {}; let bad = false;
    document.querySelectorAll('[data-ttsc]').forEach(i => { const [p, s, k] = i.dataset.ttsc.split('|'); ((v[p] || (v[p] = {}))[s] || (v[p][s] = []))[+k] = i.value; });
    for (const [p, secs] of Object.entries(v)) for (const [s, [x, o]] of Object.entries(secs)) { const row = base.find(q => q.id === p); if (x === '') { if (ttFix && row && row.scores) delete row.scores[s]; continue; } const sc = Number(x), out = Number(o); if (!(out > 0) || !(sc >= 0) || sc > out) { bad = true; continue; } if (row) { const was = (row.scores || (row.scores = {}))[s]; row.scores[s] = [sc, out, 0, was ? was[3] : today()]; } }
    if (bad) { ttMsg = 'Check the scores: each one has to be between 0 and what it is out of.'; const el = $('#ttmsg'); if (el) el.textContent = ttMsg; return; } return ttSavePlan(base);
  }
  if (!ttEdit) return; ttRead();
  if (a === 'p-del') ttEdit = ttEdit.filter(r => r.id !== t.dataset.p); else if (a === 'p-add') { const L = ttEdit.map(r => r.d).sort(), at = addDays(L[L.length - 1] || today(), 14); ttEdit.push({ id: 't' + Date.now().toString(36), d: at < today() ? today() : at, type: 'trainer' }); }
  else if (a === 'p-save') {
    const was = Object.fromEntries(ttRows().map(r => [r.id, r.d])), ds = ttEdit.map(r => r.d), say = m => { ttMsg = m; render(); };
    if (new Set(ds).size < ds.length) return say('Two tests have the same date. Give each one its own day.'); if (ttEdit.some(r => r.d < today() && r.d !== was[r.id])) return say('A new date can’t be in the past.');
    ttEdit.sort((x, y) => x.d.localeCompare(y.d)).forEach(r => { if (r.type === 'trainer' && !r.paper) { const n = p => ttEdit.filter(q => q.type === 'trainer' && q.paper === p).length; r.paper = [1, 2, 3, 4, 5].sort((x, y) => n(x) - n(y))[0]; } }); return ttSavePlan(ttEdit); // the reading paper used least; the five start again after that
  }
  render();
}

/* ================= The week, for parents =================
   Monday to Sunday, worked out from his saved answers whenever the page is opened. After each week ends, his own login also files the
   summary with the question reports, so the nightly check can pass it on. */
const WK_AIM = [8, 12];
let wkView = null;
const wkMon = d => { const [y, m, n] = d.split('-').map(Number); return addDays(d, -((new Date(y, m - 1, n).getDay() + 6) % 7)); };
function wkData(mon) {
  const end = addDays(mon, 6), inW = d => d >= mon && d <= end, had = new Set(), again = new Set(); // a written question or passage counts only the first time he answers it
  for (const a of S.attempts) { const id = String(a.id || ''); if (a.sd != null || !id || id.startsWith('gen:')) continue; if (had.has(id)) again.add(a); had.add(id); }
  const A = S.attempts.filter(a => inW(a.d) && !a.sl && !a.fu && a.t !== 'lesson' && !a.mk && !again.has(a)), secOf = a => (BANK.skills[a.sk] || {}).section || 'reading', sec = {}, sk = {};
  for (const a of A) { const s = sec[secOf(a)] || (sec[secOf(a)] = [0, 0]); s[1]++; s[0] += a.ok; if (secOf(a) !== 'reading') { const k = sk[a.sk] || (sk[a.sk] = [0, 0]); k[1]++; k[0] += a.ok; } }
  const top = (from, to, k) => Math.max(-1, ...S.attempts.filter(a => a.sk === k && a.ok && !a.mk && !a.fu && a.d >= from && a.d <= to).map(a => LADDER_TIERS.indexOf(a.t))), up = Object.keys(sk).filter(k => { const was = top('0', addDays(mon, -1), k), now = top(mon, end, k); return was >= 0 && now > was; }).map(k => [k, LADDER_TIERS[top(mon, end, k)]]);
  const nm = k => BANK.skills[k].kidName || BANK.skills[k].name, L = Object.entries(sk).map(([k, [o, n]]) => ({ k, name: nm(k), ok: o, n, p: o / n })), bz = bzState().log.filter(x => inW(x.d)), ar = bz.filter(x => x.kind === 'arith'), sp = bz.filter(x => x.kind === 'spell'), rate = {}, log0 = ((S.plan || [])[0] || {}).d || today(), early = Object.keys(S.days).some(d => inW(d) && d < log0 && S.days[d] >= 60), mt = S.tests.filter(x => x.kind === 'mental' && inW(x.d)), sum = (l, k) => l.reduce((a, x) => a + x[k], 0);
  const tests = ttRows().filter(r => TT_ORDER.some(s => { const x = ttRes(r, s); return x && (r.type === 'official' ? inW((r.scores[s][3]) || r.d) : inW(x.d)); })).map(r => ({ no: ttNo(r), id: r.id, r: Object.fromEntries(TT_ORDER.map(s => { const x = ttRes(r, s); return [s, x ? [x.ok, x.n] : null]; })), avg: ttAvg(r) }));
  for (const x of ar) { const q = rate[x.level] || (rate[x.level] = [0, 0]); q[0] += x.ok; q[1] += x.secs / 60; } for (const k in rate) rate[k] = rate[k][0] / rate[k][1];
  return { mon, end, sessions: (S.plan || []).filter(p => inW(p.d)).length, unlogged: end < log0 && early, partly: end >= log0 && early, days: Object.entries(S.days).filter(([d, s]) => inW(d) && s >= 60).length, mins: Math.round(Object.entries(S.days).filter(([d]) => inW(d)).reduce((a, x) => a + x[1], 0) / 60), sec, good: L.filter(x => x.n >= 6 && x.p >= 0.85).sort((a, b) => b.p - a.p || b.n - a.n).slice(0, 3), hard: L.filter(x => x.n >= 5 && x.p < 0.6).sort((a, b) => a.p - b.p).slice(0, 3), up: up.map(([k, t]) => ({ k, name: nm(k), t })),
    arith: ar.length ? { rate, level: ar[ar.length - 1].level } : null, spell: sp.length ? [sum(sp, 'ok'), sum(sp, 'n'), sp[sp.length - 1].level] : null, mental: mt.length ? [sum(mt, 'ok'), sum(mt, 'n')] : null, flags: (S.reports || []).filter(r => (r.flag || !r.auto) && inW(r.d)).length, tests };
}
const wkHM = m => m >= 60 ? `${Math.floor(m / 60)} hour${m >= 120 ? 's' : ''}${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`, wkPc = ([a, b]) => Math.round(a / b * 100), wkWas = (x, y, f) => y == null ? '' : (([a, b]) => a === b ? ' (the same as the week before)' : ` (${x > y ? 'up' : 'down'} from ${b})`)([f(x), f(y)]);
const HARDER = '2026-12-30'; // mental maths and Arithmetic Blitz questions made harder
function wkLines(w, p) { // [heading, sentence] in the order a parent would want them; plain text
  const O = [], names = (l, f) => l.map(f).join('; ');
  if (w.good.length) O.push(['Going well', names(w.good, x => `${x.name}, ${x.ok} right out of ${x.n}`) + '.']);
  if (w.hard.length) O.push(['Finding hard', names(w.hard, x => `${x.name}, ${x.ok} right out of ${x.n}`) + '.']);
  if (w.up.length) O.push(['New level', ['stretch', 'hard', 'test'].map(t => [t, w.up.filter(x => x.t === t).map(x => x.name)]).filter(x => x[1].length).map(([t, l]) => `first ${{ test: 'test-level', hard: 'test-hard', stretch: 'stretch' }[t]} question right in ${l.join('; ')}`).join('. ').replace(/(^|\. )f/g, '$1F') + '.']);
  for (const t of w.tests) O.push([`Timed test ${t.no}`, TT_ORDER.filter(s => t.r[s]).map(s => `${SECTIONS[s].name} ${t.r[s][0]} out of ${t.r[s][1]}`).join(', ') + (t.avg != null ? `. Overall ${t.avg}%.` : '. Not finished yet.')]);
  const sp = []; if (w.arith) { const l = w.arith.level; sp.push(`arithmetic Blitz ${w.arith.rate[l].toFixed(1)} right a minute on level ${l}${p && p.arith ? wkWas(w.arith.rate[l], p.arith.rate[l], x => x.toFixed(1)) : ''}`); } if (w.mental) sp.push(`mental maths ${wkPc(w.mental)}% right${p && p.mental ? wkWas(wkPc(w.mental), wkPc(p.mental), x => x + '%') : ''}`); if (w.spell) sp.push(`spelling ${w.spell[0]} right out of ${w.spell[1]}, now on level ${w.spell[2]}`);
  if (sp.length) O.push(['Speed and spelling', sp.join('; ').replace(/^./, x => x.toUpperCase()) + '.' + ((w.arith || w.mental) && w.mon <= addDays(HARDER, 6) && w.end >= HARDER ? ` The arithmetic got harder on ${dmy(HARDER)}, so lower numbers are expected.` : '')]);
  if (w.flags) O.push(['Reported', `Joe flagged ${w.flags} ${w.flags === 1 ? 'problem' : 'problems'}. Each one is checked the same night.`]);
  return O;
}
const wkLead = w => w.unlogged ? `Joe practised on ${w.days} day${w.days === 1 ? '' : 's'}, ${wkHM(w.mins)} in all. Finished sessions weren’t being counted yet.` : w.sessions || w.mins ? `Joe finished ${w.partly ? 'at least ' : ''}${w.sessions} session${w.sessions === 1 ? '' : 's'} and practised on ${w.days} day${w.days === 1 ? '' : 's'}, ${wkHM(w.mins)} in all. The aim is ${WK_AIM[0]} to ${WK_AIM[1]} sessions a week.` : 'No practice this week.';
function wkHTML() {
  const now = wkMon(today()), mon = wkView || now, w = wkData(mon), p = wkData(addDays(mon, -7)), has = p.mins > 0, cur = mon === now, first = Object.keys(S.days).sort()[0] || today();
  const ready = cur ? fuReady(fuAll()) : [], due = cur ? [ttNow(), ttOff()].filter(Boolean) : [], nx = cur ? ttNext() : null, todo = [];
  due.forEach(r => todo.push(`Timed test ${ttNo(r)}${r.type === 'official' ? ' (the official practice test)' : ''} is ready: ${ttTodo(r)} to do.`)); if (!due.length && nx && nx.d <= addDays(today(), 7)) todo.push(`Timed test ${ttNo(nx)} is on ${dayName(nx.d)} ${auDate(nx.d)}.`);
  if (ready.length) todo.push(`Go through ${ready.length === 1 ? '1 follow-up' : ready.length + ' follow-ups'} with him: ${[...new Set(ready.map(fuTitle))].slice(0, 3).join('; ')}${new Set(ready.map(fuTitle)).size > 3 ? ' and others' : ''}. <button class="link" data-v="follow">Open Follow-ups</button>`);
  const secRow = s => { const a = w.sec[s], b = p.sec[s]; return a || b ? `<tr><td>${SECTIONS[s].name}</td><td class="n">${a ? a[1] : 0}</td><td class="n">${a ? wkPc(a) + '%' : '–'}</td><td class="n mute">${b ? wkPc(b) + '%' : '–'}</td></tr>` : ''; };
  return `<section class="card" id="week" style="margin:0 0 22px"><div class="toolbar" style="justify-content:space-between;margin-top:0"><h3 style="margin:0">${cur ? 'This week so far' : 'Week'}: ${auDate(mon).slice(0, 5)} to ${auDate(w.end)}</h3><span><button class="ghost sm" data-wk="-1" ${mon <= wkMon(first) ? 'disabled' : ''}>◂ Week before</button> <button class="ghost sm" data-wk="1" ${cur ? 'disabled' : ''}>Week after ▸</button> <button class="ghost sm" data-wk="print">Print</button></span></div>
  <div id="weekbody"><p>${esc(wkLead(w))}${has && !cur ? p.unlogged ? ` The week before he did ${wkHM(p.mins)}.` : ` The week before it was ${p.sessions}, over ${wkHM(p.mins)}.` : ''}</p>
  ${Object.keys(w.sec).length ? `<table style="max-width:560px"><thead><tr><th>Section</th><th class="n">Questions</th><th class="n">Right</th><th class="n">Week before</th></tr></thead><tbody>${TT_ORDER.map(secRow).join('')}</tbody></table><p class="mute note">First answers only: second looks, repeats and timed tests aren’t counted.</p>` : ''}
  ${wkLines(w, has ? p : null).map(([h, t]) => `<p><b>${esc(h)}:</b> ${esc(t)}</p>`).join('')}</div>${todo.length ? `<h3>To do with him</h3>${todo.map(t => `<p>${t}</p>`).join('')}` : ''}</section>`;
}
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-wk]'); if (!t) return; if (t.dataset.wk === 'print') { let o = document.getElementById('printout'); if (!o) { o = document.createElement('div'); o.id = 'printout'; document.body.appendChild(o); } const mon = wkView || wkMon(today()); o.innerHTML = `<h1>Joe’s week: ${auDate(mon).slice(0, 5)} to ${auDate(addDays(mon, 6))}</h1>${$('#weekbody').innerHTML}`; return void window.print(); } wkView = addDays(wkView || wkMon(today()), 7 * +t.dataset.wk); if (wkView >= wkMon(today())) wkView = null; render(); });
function wkFile() { // his own login files last week once it is over
  if (window.CLOUD_ROLE !== 'kid' || SNAP || realS || !BANK.loaded) return; const mon = addDays(wkMon(today()), -7); if ((S.wkSent || '') >= mon) return; const w = wkData(mon); S.wkSent = mon; if (!w.mins && !w.sessions) return;
  const p = wkData(addDays(mon, -7)); (S.reports || (S.reports = [])).push({ d: today(), t: new Date().toTimeString().slice(0, 5), id: 'week-' + mon, auto: true, info: 'week', picked: null, note: [wkLead(w), ...TT_ORDER.filter(s => w.sec[s]).map(s => `${SECTIONS[s].name}: ${w.sec[s][1]} questions, ${wkPc(w.sec[s])}% right${p.sec[s] ? `, ${wkPc(p.sec[s])}% the week before` : ''}.`), ...wkLines(w, p.mins ? p : null).map(([h, t]) => `${h}: ${t}`)].join('\n') }); save();
}

window.__oc = { tt: () => ({ plan: ttPlan, make: ttMake, item: ttItem, now: ttNow, finish: ttFinish, paper: ttPaper, week: wkData, lines: wkLines, lead: wkLead, file: wkFile, setPlan: p => { ttPlan = p; } }), passageFor: id => passageFor(id), questionPic: it => questionPic(it), itemContext: (it, s) => itemContext(it, s), tutorPics: m => tutorPics(m), nextItem: k => nextItem(k), nextKind: k => nextKind(k), genItem: (a, b, c, d) => genItem(a, b, c, d), GEN_KINDS, lowStock: () => lowStock().map(x => [x[0], x[1].id]), S: () => S, typedItem: q => typedItem(q), fuAll: () => fuAll(), fuReady: () => fuReady(fuAll()), fuWhy: (it, a) => fuWhy(it, a), fuFresh: (e, it) => fuFresh(e, it), fuItem: e => fuItem(e), fuMark: k => fuMark(k), fuPrintHTML: L => fuPrintHTML(L), netCells: x => netCells(x), itemById: id => itemById(id), addPapers: d => addPapers(d), unusedSets: () => unusedSets(), nextSetForToday: () => nextSetForToday(), pageErrors, tutBuild: (id, q) => tutBuild(id, q), tutPick: (id, k) => tutPick(id, k), tutParse: t => tutParse(t), openTut: (id, st) => openTut(id, st), get tut() { return tut; }, rebuild: (skill, tier, seed, kind) => genItem(skill, tier, seed, kind), typedItem: it => typedItem(it), typedMatch: (it, t) => typedMatch(it, t), bank: () => BANK, get live() { return S.live; }, overridesHTML: () => overridesHTML(), tutorParentsHTML: () => tutorParentsHTML(), get tutor() { return tutor; }, spellPool: l => spellPool(l), setBee: d => { BEE = d; }, setBeeSr: d => { BEE_SR = d; }, startPractice: id => startPractice(id), get session() { return session; }, get bz() { return bz; }, get day() { return day; }, onHeard: (...x) => onHeard(...x), onHeardSpell: (...x) => onHeardSpell(...x), parseLetters: t => parseLetters(t), spellStep: (...x) => spellStep(...x), startDay: () => startDay(), orderFrom: (b, i) => orderFrom(b, i), nextBlock: () => nextBlock(), curBlock: () => curBlock(), dayBlocks: () => dayBlocks(), state: () => S };
}
