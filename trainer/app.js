{
/* ================= utilities ================= */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const LETTERS = 'ABCDEFGH';
const TIERS = ['warm', 'test', 'hard', 'stretch'];
const TIER_NAME = { lesson: 'Lesson', warm: 'Warm-up', test: 'Test level', hard: 'Test-hard', stretch: 'Stretch', beyond: 'Beyond the test' };
const SECTIONS = { maths: { name: 'Maths', long: 'Mathematical Reasoning', col: 'var(--maths)' }, thinking: { name: 'Thinking', long: 'Thinking Skills', col: 'var(--thinking)' }, reading: { name: 'Reading', long: 'Reading', col: 'var(--reading)' } };
const TYPING_URL = '../typing/';
// generator-backed skills
const GEN_SKILLS = { G3: ['cubes'], U1: ['scale'], U3: ['grid'], U4: ['grid'], SV1: ['net'], SV2: ['cubes'] };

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
function save() {
  if (SNAP) return;
  S.updatedAt = Date.now();
  if (S.attempts.length > 3000) S.attempts = S.attempts.slice(-3000);
  try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) {}
  if (dbRef) saving = saving.then(() => dbRef.set(JSON.parse(JSON.stringify(S)))).catch(() => {});
}
async function initDb() {
  if (SNAP) return;
  try {
    if (!window.claude || !claude.use) return;
    const db = await claude.use('db'); if (!db) return;
    const ref = db.doc('progress/joseph'), snap = await ref.get(); dbRef = ref;
    const remote = snap.exists ? snap.data() : null;
    if (remote && (remote.updatedAt || 0) > (S.updatedAt || 0)) { S = Object.assign(blank(), JSON.parse(JSON.stringify(remote))); try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) {} render(); }
    else { if ((S.updatedAt || 0) > ((remote && remote.updatedAt) || 0)) save(); render(); }
  } catch (e) { dbRef = null; }
}
function skillState(id) { return S.skills[id] || (S.skills[id] = { tier: 0, run: 0, miss: 0, seen: [], lessonDone: false, n: 0, ok: 0 }); }
function logSecs(secs) { const d = today(); S.days[d] = (S.days[d] || 0) + Math.round(secs); }

/* ================= bank ================= */
const BANK = { skills: {}, sets: [], diag: {} };
async function loadBank() {
  const man = await (await fetch('bank/manifest.json')).json();
  const jobs = []; for (const [section, files] of Object.entries(man)) for (const f of files) jobs.push(fetch(`bank/${section}/${f}`).then(r => r.json()).then(data => [section, f, data], e => [section, f, null]));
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
const hasLadder = sk => !!(GEN_SKILLS[sk.id] || sk.items.some(i => TIERS.includes(i.tier) || i.tier === 'beyond'));
const skillsIn = section => Object.values(BANK.skills).filter(s => s.section === section && (s.items.length || GEN_SKILLS[s.id] || (s.lesson && section === 'reading')));
function itemById(id) { for (const s of Object.values(BANK.skills)) { const it = s.items.find(i => i.id === id); if (it) return it; } return null; }
function genItem(skill, tier) {
  const g = pick(GEN_SKILLS[skill]); let q;
  if (g === 'cubes') { q = OCGen.cubeStack(tier); if (skill === 'SV2') { let k = 0; while (!/top|front/.test(q.gen) && k++ < 20) q = OCGen.cubeStack(tier); q.skill = 'SV2'; if (q.options.length > 4) { /* thinking uses 4 options */ } } }
  else if (g === 'scale') q = OCGen.scale(tier);
  else if (g === 'grid') { let k = 0; do { q = OCGen.gridShape(tier); } while (q.skill !== skill && k++ < 20); }
  else if (g === 'net') q = OCGen.cubeNet(tier, skill === 'SV1' ? 'SV1' : 'G3');
  q.id = 'gen:' + q.gen; q.skill = skill; q.section = BANK.skills[skill]?.section || (skill.startsWith('SV') ? 'thinking' : 'maths'); q.generated = true;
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
  return (sk?.items || []).filter(i => i.tier === TIERS[tierIdx] && !st.retired.includes(i.id) && !(i.id in st.second));
}
function secondLookDue(skillId) {
  const st = ensureHistory(skillId), sk = BANK.skills[skillId];
  return Object.keys(st.second).filter(id => st.second[id] <= today()).map(id => (sk?.items || []).find(i => i.id === id)).filter(Boolean);
}
// Nothing left to answer in this skill (at or above the current level) until new questions are added.
function isDone(skillId) {
  if (GEN_SKILLS[skillId]) return false;
  const st = ensureHistory(skillId);
  for (let t = st.tier; t < TIERS.length; t++) if (freshAt(skillId, t).length) return false;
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
  const useGen = GEN_SKILLS[skillId] && (!fresh.length || Math.random() < 0.5);
  if (useGen) return genItem(skillId, tier);
  if (fresh.length) return pick(fresh);
  // this level is used up: move up to the next level that still has fresh questions
  for (let t = st.tier + 1; t < TIERS.length; t++) { const f = freshAt(skillId, t); if (f.length) { st.tier = t; st.run = 0; st.miss = 0; return pick(f); } }
  if (due.length) return Object.assign({}, pick(due), { secondLook: true });
  return null; // done for now
}

/* ================= views ================= */
let view = { name: 'home' }, session = null;
function go(v) { view = typeof v === 'string' ? { name: v } : v; render(); window.scrollTo(0, 0); }
function setNav() { document.querySelectorAll('#nav button').forEach(b => b.setAttribute('aria-current', String(b.dataset.v === (['home', 'maths', 'thinking', 'reading', 'parents'].includes(view.name) ? view.name : view.section || 'home')))); }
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
  setNav(); const app = $('#app');
  if (!BANK.loaded) { app.innerHTML = '<p class="mute">Loading questions…</p>'; return; }
  const v = view.name;
  if (v === 'home') app.innerHTML = homeHTML();
  else if (v in SECTIONS) app.innerHTML = sectionHTML(v);
  else if (v === 'lesson') app.innerHTML = lessonHTML(view.skill);
  else if (v === 'parents') app.innerHTML = parentUnlocked() ? parentsHTML() : pinHTML();
  else if (v === 'item') renderItem();
  else if (v === 'mental') renderMental();
  else if (v === 'set') renderSet();
  else if (v === 'test') renderTest();
  else if (v === 'summary') app.innerHTML = summaryHTML();
}

/* ---------- home ---------- */
function mastery(id) { const st = S.skills[id]; if (!st) return 0; return Math.min(1, (st.tier + Math.min(st.run, 3) / 3) / 4); }
function dayMinutes(d = today()) { return Math.round((S.days[d] || 0) / 60); }
function todaySection() { const order = ['maths', 'thinking', 'reading']; const n = Math.floor(Date.now() / 86400000); return order[n % 3]; }
function weakestSkill(section) { const all = skillsIn(section).filter(hasLadder), open = all.filter(x => !isDone(x.id)), sk = open.length ? open : all; if (!sk.length) return null; return sk.slice().sort((a, b) => mastery(a.id) - mastery(b.id) || (S.skills[a.id]?.n || 0) - (S.skills[b.id]?.n || 0))[0]; }
function homeHTML() {
  const sec = todaySection(), diagLeft = Object.keys(SECTIONS).filter(s => BANK.diag[s] && !S.diag[s]);
  const weak = sec === 'reading' ? null : weakestSkill(sec);
  const blocks = dayBlocks();
  const plan = blocks.map(b => `<li><b>${esc(b.label)}</b> · ${b.mins} minutes</li>`).join('') + `<li><b>Touch typing</b> · separate, 10 to 15 minutes <a class="btnlink sm" href="${TYPING_URL}" target="_blank" rel="noopener">Open</a></li>`;
  return `<section class="hero"><div><h2>${diagLeft.length ? 'First, a quick check-in' : "Today's plan"}</h2>
  ${diagLeft.length ? `<p>A short check-in for each section shows where to start, so nothing is too easy or too hard. It isn't a test, and nobody is counting.</p><div class="toolbar">${diagLeft.map(s => `<button data-act="diag" data-section="${s}" style="--sc:${SECTIONS[s].col}">${esc(SECTIONS[s].long)} check-in</button>`).join('')}</div>` : ''}
  <ol class="plan">${plan}</ol>${day ? `<div class="toolbar"><button data-act="day-resume">Carry on with today's session</button></div>` : `<div class="toolbar"><button class="go" data-act="day-start">Start today's session · ${sessionMins()} minutes</button></div>`}</div>
  <aside class="card"><div class="big">${dayMinutes()}<span class="mute" style="font-size:18px"> min today</span></div>
  <p class="mute note">One focused ${sessionMins()}-minute session a day, the same length as a real test section.</p></aside></section>
  <p class="mute" style="margin:22px 0 8px">Or practise one section yourself:</p>
  <div class="secgrid">${Object.entries(SECTIONS).map(([k, s]) => `<button class="seccard" data-act="section" data-section="${k}" style="--sc:${s.col}"><span class="secname">${esc(s.long)}</span><span class="bars">${skillsIn(k).map(sk => `<i style="--m:${mastery(sk.id)}" title="${esc(sk.kidName || sk.name)}"></i>`).join('')}</span></button>`).join('')}</div>`;
}

/* ---------- section ---------- */
function ladderDots(id) { const st = S.skills[id]; const t = st ? st.tier : -1; return '<span class="ladder">' + TIERS.map((x, i) => `<i class="${i < t ? 'd' : i === t ? 'c' : ''}" title="${TIER_NAME[x]}"></i>`).join('') + '</span>'; }
function sectionHTML(sec) {
  const s = SECTIONS[sec], list = skillsIn(sec);
  const sets = BANK.sets.filter(x => x.section === sec);
  return `<h2 style="color:${s.col}">${esc(s.long)}</h2>
  <p class="mute">Tip: <b>Start today's session</b> on the Home page picks the right skills for you.</p>
  ${sec === 'maths' ? `<div class="toolbar" style="margin-bottom:18px"><button data-act="mental">Mental maths sprint</button></div>` : ''}
  <div class="skills">${list.map(sk => `<div class="skill" style="--sc:${s.col}"><div><b>${esc(sk.kidName || sk.name)}</b><div class="mute note">${esc(sk.name)} · ${esc(sk.id)}${hasLadder(sk) && isDone(sk.id) ? ' · <b>done for now ✓</b>' : ''}</div></div>${ladderDots(sk.id)}<div class="toolbar">${sk.lesson ? `<button class="ghost sm" data-act="lesson" data-skill="${esc(sk.id)}">Lesson</button>` : ''}${hasLadder(sk) ? `<button class="sm" data-act="practise" data-skill="${esc(sk.id)}">Practise</button>` : ''}</div></div>`).join('')}</div>
  ${sets.length ? `<h3 style="margin-top:28px">Passages</h3><div class="skills">${sets.map(x => `<div class="skill" style="--sc:${s.col}"><div><b>${esc(x.title || x.id)}</b><div class="mute note">${esc(partName(x.part))} · ${esc(TIER_NAME[x.tier] || x.tier)}${S.skills['set:' + x.id] ? ` · best ${S.skills['set:' + x.id].best}%` : ''}</div></div><button class="sm" data-act="set" data-set="${esc(x.id)}">Start</button></div>`).join('')}</div>` : ''}`;
}
const partName = p => ({ cloze: 'Choose the word (cloze)', gapmatch: 'Missing sentences', extracts: 'Four extracts', fiction: 'Story' }[p] || p);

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

/* ---------- today's session ---------- */
let day = null;
const sessionMins = () => S.sessionMins || 40;
function dayBlocks() {
  const mins = sessionMins(), sec = todaySection(), main = mins - 5, blocks = [{ kind: 'mental', mins: 5, label: 'Mental maths sprint' }];
  if (sec === 'reading' && BANK.sets.some(x => x.section === 'reading')) blocks.push({ kind: 'reading', mins: main, label: 'Reading passages' });
  else {
    const pool = skillsIn(sec === 'reading' ? 'maths' : sec).filter(hasLadder), open = pool.filter(x => !isDone(x.id));
    const sk = (open.length ? open : pool).sort((a, b) => mastery(a.id) - mastery(b.id) || (S.skills[a.id]?.n || 0) - (S.skills[b.id]?.n || 0));
    const a = sk[0], b = sk[1] || sk[0], half = Math.round(main / 2);
    if (a) blocks.push({ kind: 'skill', skill: a.id, mins: half, label: `${SECTIONS[a.section].name}: ${a.kidName || a.name}` });
    if (b) blocks.push({ kind: 'skill', skill: b.id, mins: main - half, label: `${SECTIONS[b.section].name}: ${b.kidName || b.name}` });
  }
  return blocks;
}
function startDay() { day = { blocks: dayBlocks(), i: -1, start: Date.now() }; nextBlock(); tickDay(); }
function curBlock() { return day && day.blocks[day.i]; }
function nextBlock() {
  day.i++; const b = curBlock();
  if (!b) return endDay();
  b.until = Date.now() + b.mins * 60000;
  updateDayBar();
  if (b.kind === 'mental') startMental(b.mins);
  else if (b.kind === 'skill') startPractice(b.skill, { max: 999, until: b.until });
  else nextSetForToday();
}
const blockLeft = () => { const b = curBlock(); return b ? Math.max(0, b.until - Date.now()) : 0; };
function dayNextButton() { if (!day) return ''; const nb = day.blocks[day.i + 1]; return `<button data-act="day-next">${nb ? 'Next: ' + esc(nb.label) : 'Finish today\'s session'}</button>`; }
function endDay() {
  const mins = Math.round((Date.now() - day.start) / 60000); const done = day.blocks.length; day = null; session = null; updateDayBar();
  $('#app').innerHTML = `<div class="res"><h2>Session done!</h2><p>${mins} minute${mins === 1 ? '' : 's'} of focused practice across ${done} blocks. Well done.</p><p class="mute">Don't forget a few minutes of touch typing.</p><div class="toolbar"><a class="btnlink" href="${TYPING_URL}" target="_blank" rel="noopener">Open typing</a><button class="ghost" data-act="home">Home</button></div></div>`;
  view = { name: 'done' };
}
function updateDayBar() {
  const el = $('#daybar'); if (!el) return;
  if (!day || !curBlock()) { el.hidden = true; return; }
  const total = Math.max(0, day.start + sessionMins() * 60000 - Date.now()), left = blockLeft();
  el.hidden = false; el.innerHTML = `<span>Today's session · block ${day.i + 1} of ${day.blocks.length}: <b>${esc(curBlock().label)}</b></span><span>${Math.ceil(left / 60000)} min left in this block · ${Math.ceil(total / 60000)} min left today</span>`;
}
function tickDay() { if (!day) { updateDayBar(); return; } updateDayBar(); setTimeout(tickDay, 1000); }

/* ---------- practice session ---------- */
function startPractice(skillId, opts = {}) {
  session = { kind: 'practice', skill: skillId, n: 0, max: opts.max || 8, ok: 0, start: Date.now(), queue: opts.queue || null, lesson: !!opts.lesson, until: opts.until || 0 };
  nextPractice();
}
function nextPractice() {
  const s = session;
  if (s.n >= s.max || (s.queue && !s.queue.length) || (s.until && Date.now() >= s.until)) { logSecs((Date.now() - s.start) / 1000); save(); s.done = true; go({ name: 'summary', section: BANK.skills[s.skill]?.section }); return; }
  const it = s.queue ? itemById(s.queue.shift()) : nextItem(s.skill);
  if (!it) {
    const sec = BANK.skills[s.skill]?.section, nx = !s.queue && sec ? nextSkill(sec, s.skill) : null;
    if (nx && s.until && day && curBlock()) { s.skill = nx.id; const b = curBlock(); b.skill = nx.id; b.label = `${SECTIONS[sec].name}: ${nx.kidName || nx.name}`; updateDayBar(); return nextPractice(); }
    s.doneForNow = !s.queue; s.max = s.n; return nextPractice();
  }
  s.item = it; s.picked = null; s.checked = false; s.t0 = Date.now(); s.n++;
  go({ name: 'item', section: it.section });
}
function optHTML(o, i, s) {
  const isSvg = typeof o === 'object' && o && o.svg;
  const cls = s.checked ? (i === s.item.answer ? ' right' : i === s.picked ? ' wrong' : '') : (i === s.picked ? ' sel' : '');
  return `<button class="opt${cls}" data-act="pick" data-i="${i}" ${s.checked ? 'disabled' : ''}><span class="ol">${LETTERS[i]}</span><span class="ot">${isSvg ? safeSVG(o.svg) : rich(o)}</span></button>`;
}
function renderItem() {
  const s = session, it = s.item, st = skillState(it.skill), sk = BANK.skills[it.skill];
  const fb = s.checked ? `<div class="fb ${s.picked === it.answer ? 'fb-good' : 'fb-bad'}"><h3>${s.picked === it.answer ? pick(['Correct!', 'Yes, that\'s it.', 'Spot on.', 'Nailed it.']) : `Not this time. The answer is ${LETTERS[it.answer]}.`}</h3>
    ${methodsHTML(it.methods)}${it.trap ? `<p class="watch"><b>Trap:</b> ${inl(it.trap)}</p>` : ''}
    <div class="toolbar"><button data-act="next">Next question</button>${sk?.lesson && s.picked !== it.answer ? `<button class="ghost" data-act="lesson" data-skill="${esc(it.skill)}">Learn this</button>` : ''}<button class="link" data-act="report">Think this question is wrong? Tell us</button></div></div>` : '';
  $('#app').innerHTML = `<div class="qhead"><span class="mute">${esc(sk?.kidName || sk?.name || it.skill)} · ${it.secondLook ? 'Second look' : esc(TIER_NAME[it.tier] || '')}</span><span class="mute">Question ${s.n}${s.max < 99 ? ' of ' + s.max : ''}</span></div>
  <div class="q">${stemHTML(it)}${it.figure ? `<div class="fig">${safeSVG(it.figure)}</div>` : ''}${it.needsSketch ? '<p class="mute note">Tip: sketch this on paper.</p>' : ''}</div>
  <div class="opts${it.options.some(o => typeof o === 'object') ? ' svgopts' : ''}">${it.options.map((o, i) => optHTML(o, i, s)).join('')}</div>
  ${s.checked ? fb : `<div class="toolbar"><button data-act="check" ${s.picked == null ? 'disabled' : ''}>Check</button><button class="ghost" data-act="quit">Stop</button></div>`}`;
}
function checkItem() {
  const s = session, it = s.item, ok = s.picked === it.answer, secs = Math.round((Date.now() - s.t0) / 1000);
  s.checked = true; if (ok) s.ok++;
  const st = ensureHistory(it.skill);
  if (!it.generated) { st.seen.push(it.id); if (st.seen.length > 60) st.seen = st.seen.slice(-60); }
  S.attempts.push({ d: today(), sk: it.skill, id: it.id, t: it.tier, ok: ok ? 1 : 0, s: secs, tg: it.targetSeconds || 0, ...(it.secondLook ? { sl: 1 } : {}) });
  if (!it.generated && it.tier !== 'lesson') {
    if (it.secondLook || ok) { if (!st.retired.includes(it.id)) st.retired.push(it.id); delete st.second[it.id]; }
    else st.second[it.id] = addDays(today(), 3);
  }
  if (it.secondLook) { save(); renderItem(); return; } // a second look checks the method stuck; it doesn't move the ladder or the score
  st.n++; if (ok) st.ok++;
  if (!s.lesson && it.tier !== 'lesson' && it.tier !== 'beyond') {
    if (ok) { st.miss = 0; st.run++; if (st.run >= 3 && st.tier < 3) { st.tier++; st.run = 0; s.levelUp = TIERS[st.tier]; } }
    else { st.run = 0; st.miss++; if (st.miss >= 2 && st.tier > 0) { st.tier--; st.miss = 0; s.levelDown = TIERS[st.tier]; } }
  }
  save(); renderItem();
}
function summaryHTML() {
  const s = session, sk = BANK.skills[s.skill];
  return `<div class="res"><h2>${s.n ? `${s.ok}/${s.n} correct` : s.doneForNow ? 'Done for now' : 'Time for the next part'}</h2>${s.levelUp ? `<p class="good">You moved up to <b>${TIER_NAME[s.levelUp]}</b>. Great climbing!</p>` : ''}${s.levelDown ? `<p>We've stepped back to <b>${TIER_NAME[s.levelDown]}</b> to build it up again. That's how ladders work.</p>` : ''}
  <p class="mute">${esc(sk?.kidName || sk?.name || '')}: ${ladderDots(s.skill)}</p>
  ${s.doneForNow ? `<p><b>${skillState(s.skill).tier === 3 ? "You've finished every top-level question in this skill." : "You've done all the questions here for now."}</b> New questions will appear here when they're added.</p>` : ''}
  <div class="toolbar">${s.until && day ? dayNextButton() : (() => { const nx = (s.doneForNow || isDone(s.skill)) ? nextSkill(sk?.section, s.skill) : null; return (s.doneForNow || isDone(s.skill)) ? (nx ? `<button class="go" data-act="practise" data-skill="${esc(nx.id)}">Next skill: ${esc(nx.kidName || nx.name)}</button>` : '') : `<button data-act="practise" data-skill="${esc(s.skill)}">Keep going</button>`; })()}${sk?.lesson ? `<button class="ghost" data-act="lesson" data-skill="${esc(s.skill)}">Lesson</button>` : ''}<button class="ghost" data-act="home">Home</button></div></div>`;
}

/* ---------- mental maths sprint ---------- */
function startMental(mins = 5) { const m = S.mentalLevel || 'warm'; session = { kind: 'mental', level: m, start: Date.now(), dur: mins * 60000, inDay: !!day, n: 0, ok: 0, q: OCGen.mental(m), log: [], t0: Date.now() }; go('mental'); tickMental(); }
function tickMental() { if (!session || session.kind !== 'mental' || view.name !== 'mental') return; const left = Math.max(0, session.dur - (Date.now() - session.start)); const el = $('#mleft'); if (el) el.textContent = Math.floor(left / 60000) + ':' + String(Math.floor(left / 1000) % 60).padStart(2, '0'); if (!left) return endMental(); setTimeout(tickMental, 250); }
function renderMental() {
  const s = session;
  $('#app').innerHTML = `<div class="mental"><div class="qhead"><span class="mute">Mental maths · ${esc(TIER_NAME[s.level])}</span><span><b id="mleft">${Math.floor(s.dur / 60000)}:00</b> left · ${s.ok}/${s.n}</span></div>
  <form id="mform"><div class="mq">${esc(s.q.q)}</div><input id="mans" autocomplete="off" inputmode="${typeof s.q.a === 'number' ? 'numeric' : 'text'}" aria-label="Your answer"><button>Enter</button></form>
  <div id="mfb" class="flash">${s.lastFb || ''}</div><p class="mute note">${s.q.technique ? 'Strategy: ' + esc(s.q.technique) : ''}</p><div class="toolbar"><button class="ghost" data-act="mental-stop">Stop</button></div></div>`;
  $('#mans').focus();
}
function answerMental(raw) {
  const s = session, q = s.q, secs = (Date.now() - s.t0) / 1000;
  const norm = v => String(v).trim().replace(/\s+/g, ' ').replace(/[,$c]/g, '').replace(/^0+(?=\d)/, '');
  const ok = norm(raw) === norm(q.a);
  s.n++; if (ok) s.ok++;
  const m = S.mental[q.type] || (S.mental[q.type] = { n: 0, ok: 0, secs: 0 }); m.n++; if (ok) m.ok++; m.secs += secs;
  s.lastFb = ok ? (secs < 6 ? 'Correct, and quick!' : 'Correct.') : `Not quite: ${esc(q.q)} = <b>${esc(q.a)}</b>.${q.hint ? ' ' + esc(q.hint) : ''}`;
  s.q = OCGen.mental(s.level); s.t0 = Date.now(); renderMental();
}
function endMental() {
  const s = session; logSecs((Date.now() - s.start) / 1000);
  const acc = s.n ? s.ok / s.n : 0, lv = Object.keys(OCGen.MENTAL_SETS), i = lv.indexOf(s.level);
  let msg = '';
  if (s.n >= 12 && acc >= 0.9 && i < lv.length - 1) { S.mentalLevel = lv[i + 1]; msg = `Next time you move up to ${TIER_NAME[lv[i + 1]]}.`; }
  else if (s.n >= 6 && acc < 0.6 && i > 0) { S.mentalLevel = lv[i - 1]; msg = 'Next time we\'ll practise the basics a bit more.'; }
  S.tests.push({ d: today(), kind: 'mental', level: s.level, n: s.n, ok: s.ok }); save(); session = null;
  $('#app').innerHTML = `<div class="res"><h2>${s.ok} out of ${s.n}</h2><p>${Math.round(acc * 100)}% correct in ${Math.max(1, Math.round((Date.now() - s.start) / 60000))} minute${Math.round((Date.now() - s.start) / 60000) > 1 ? 's' : ''}. ${msg}</p><div class="toolbar">${s.inDay && day ? dayNextButton() : '<button data-act="mental">Go again</button><button class="ghost" data-act="home">Home</button>'}</div></div>`;
  view = { name: 'done' };
}

/* ---------- reading sets ---------- */
function startSet(id) { const set = BANK.sets.find(x => x.id === id); if (!set) return; session = { kind: 'set', set, ans: {}, checked: false, start: Date.now() }; go({ name: 'set', section: set.section }); }
function nextSetForToday() { const sets = BANK.sets.filter(x => x.section === 'reading'); if (!sets.length) return; const tierIdx = Math.min(3, Math.max(0, S.readingTier || 0)); const done = new Set(Object.keys(S.skills).filter(k => k.startsWith('set:')).map(k => k.slice(4))); const cand = sets.filter(x => TIERS.indexOf(x.tier) === tierIdx && !done.has(x.id)); startSet((cand.length ? pick(cand) : pick(sets.filter(x => !done.has(x.id)).concat(sets))).id); }
function gapSelect(set, it, s) {
  const v = s.ans[it.id];
  if (set.part === 'gapmatch') return `<select class="gap" data-item="${esc(it.id)}" ${s.checked ? 'disabled' : ''}><option value="">${it.gap}</option>${set.sentences.map(x => `<option value="${esc(x.label)}" ${v === x.label ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}</select>`;
  return `<select class="gap" data-item="${esc(it.id)}" ${s.checked ? 'disabled' : ''}><option value="">(${it.gap})</option>${it.options.map((o, i) => `<option value="${i}" ${String(v) === String(i) ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
}
function isRight(set, it, v) { return set.part === 'gapmatch' ? v === it.answer : String(v) === String(it.answer); }
function renderSet() {
  const s = session, set = s.set;
  let body = '';
  if (set.part === 'cloze' || set.part === 'gapmatch') {
    const byGap = Object.fromEntries(set.items.map(it => [String(it.gap), it]));
    const text = esc(set.text).replace(/\[\[(\d+)\]\]/g, (_, g) => { const it = byGap[g]; if (!it) return '____'; const mark = s.checked ? (isRight(set, it, s.ans[it.id]) ? '<span class="tick">✓</span>' : `<span class="cross">✗ ${set.part === 'gapmatch' ? esc(it.answer) : esc(it.options[it.answer])}</span>`) : ''; return gapSelect(set, it, s) + mark; }).split(/\n+/).map(p => `<p>${p}</p>`).join('');
    body = `<div class="passage">${set.intro ? `<p class="intro">${esc(set.intro)}</p>` : ''}${text}</div>${set.part === 'gapmatch' ? `<div class="sentences"><h3>Sentences</h3>${set.sentences.map(x => `<p><b>${esc(x.label)}</b> ${esc(x.text)}</p>`).join('')}<p class="mute note">One sentence is not needed.</p></div>` : ''}`;
  } else {
    const texts = set.texts ? set.texts.map(t => `<div class="extract"><h3>${esc(t.label)}${t.title ? ' · ' + esc(t.title) : ''}</h3>${esc(t.text).split(/\n+/).map(p => `<p>${p}</p>`).join('')}</div>`).join('') : `<div class="passage">${set.intro ? `<p class="intro">${esc(set.intro)}</p>` : ''}${esc(set.text).split(/\n+/).map(p => `<p>${p}</p>`).join('')}</div>`;
    const opts = it => it.options || (set.texts || []).map(t => t.label);
    body = `<div class="split"><div class="texts" tabindex="0" aria-label="Reading text">${texts}<div class="morehint">More text below: scroll down in this box ↓</div></div><div class="qs">${set.items.map((it, k) => `<div class="sq"><p><b>${k + 1}.</b> ${esc(it.stem)}</p>${opts(it).map((o, i) => { const val = it.options ? i : o; const sel = String(s.ans[it.id]) === String(val); const right = s.checked && isRight(set, it, val); const wrong = s.checked && sel && !right; return `<label class="ro${right ? ' right' : ''}${wrong ? ' wrong' : ''}"><input type="radio" name="${esc(it.id)}" value="${esc(val)}" ${sel ? 'checked' : ''} ${s.checked ? 'disabled' : ''} data-item="${esc(it.id)}"> ${set.part === 'extracts' ? 'Extract ' + esc(o) : `<b>${LETTERS[i]}</b> ${esc(o)}`}</label>`; }).join('')}${s.checked ? `<p class="mute note">${esc(it.explain || '')}</p>` : ''}</div>`).join('')}</div></div>`;
  }
  const score = s.checked ? set.items.filter(it => isRight(set, it, s.ans[it.id])).length : 0;
  $('#app').innerHTML = `<div class="qhead"><span class="mute">${esc(partName(set.part))} · ${esc(TIER_NAME[set.tier] || '')}</span><span class="mute">${set.items.length} answers</span></div><h2>${esc(set.title || '')}</h2>${body}
  ${s.checked ? `<div class="fb ${score / set.items.length >= 0.75 ? 'fb-good' : 'fb-bad'}"><h3>${score} out of ${set.items.length}</h3>${(set.part === 'cloze' || set.part === 'gapmatch') ? set.items.map(it => `<p><b>${it.gap}.</b> ${esc(it.explain || '')}</p>`).join('') : ''}<div class="toolbar">${day && curBlock()?.kind === 'reading' ? (blockLeft() > 4 * 60000 ? '<button data-act="next-set">Next passage</button>' : dayNextButton()) : '<button data-act="home">Home</button>'}<button class="link" data-act="report">Think an answer is wrong? Tell us</button></div></div>` : `<div class="toolbar"><button data-act="check-set">Check my answers</button><button class="ghost" data-act="quit">Stop</button></div>`}`;
}
function checkSet() {
  const s = session, set = s.set; s.checked = true;
  const right = set.items.filter(it => isRight(set, it, s.ans[it.id])).length, pct = Math.round(right / set.items.length * 100);
  set.items.forEach(it => { const ok = isRight(set, it, s.ans[it.id]); const st = skillState(it.skill || 'R'); st.n++; if (ok) st.ok++; S.attempts.push({ d: today(), sk: it.skill || 'R', id: it.id, t: set.tier, ok: ok ? 1 : 0, s: 0, tg: it.targetSeconds || 0 }); });
  const st = S.skills['set:' + set.id] || (S.skills['set:' + set.id] = { best: 0, n: 0 }); st.best = Math.max(st.best || 0, pct); st.n = (st.n || 0) + 1;
  const ti = TIERS.indexOf(set.tier); if (pct >= 85 && ti >= (S.readingTier || 0)) S.readingTier = Math.min(3, ti + 1); else if (pct < 50 && ti <= (S.readingTier || 0)) S.readingTier = Math.max(0, ti - 1);
  logSecs((Date.now() - s.start) / 1000); save(); renderSet(); window.scrollTo(0, 0);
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
function reportCurrent() {
  const s = session; const id = s?.item?.id || s?.set?.id; if (!id) return;
  const note = s.item?.generated ? JSON.stringify({ stem: s.item.stem, options: s.item.options.map(o => typeof o === 'string' ? o : '[picture]'), answer: s.item.answer }).slice(0, 600) : '';
  S.reports.push({ d: today(), id, picked: s.picked ?? null, note }); save();
  const b = document.querySelector('[data-act=report]'); if (b) { b.textContent = 'Thanks. A grown-up will check it.'; b.disabled = true; }
}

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
function parentsHTML() {
  const days = Object.entries(S.days).sort().slice(-14);
  const bySkill = {}, firstSeen = new Set(); for (const a of S.attempts) { if (a.sl) continue; const key = a.sk + '|' + a.id; const b = bySkill[a.sk] || (bySkill[a.sk] = { n: 0, ok: 0, s: 0, slow: 0, f: 0, fok: 0 }); b.n++; b.ok += a.ok; b.s += a.s; if (a.tg && a.s > a.tg * 1.5) b.slow++; if (!firstSeen.has(key)) { firstSeen.add(key); b.f++; b.fok += a.ok; } }
  const rows = Object.entries(SECTIONS).map(([k, sec]) => { const list = skillsIn(k); return `<h3 style="color:${sec.col}">${esc(sec.long)}</h3><table class="stack"><thead><tr><th>Skill</th><th>Ladder</th><th class="n">Answered</th><th class="n">Correct, first try</th><th class="n">Slow</th></tr></thead><tbody>${list.map(sk => { const b = bySkill[sk.id]; return `<tr><td>${esc(sk.kidName || sk.name)} <span class="mute note">${esc(sk.id)}</span></td><td>${ladderDots(sk.id)} ${S.skills[sk.id] ? esc(TIER_NAME[TIERS[S.skills[sk.id].tier]]) : '<span class="mute">not started</span>'}</td><td class="n">${b ? b.n : 0}</td><td class="n">${b && b.f ? Math.round(b.fok / b.f * 100) + '% of ' + b.f : '–'}</td><td class="n">${b && b.slow ? b.slow : ''}</td></tr>`; }).join('')}</tbody></table>`; }).join('');
  const mental = Object.entries(S.mental).sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n);
  const max = Math.max(10, ...days.map(d => d[1] / 60));
  return pinSetupHTML() + `<h2>Parents</h2><p class="mute">${SNAP ? 'A copy from Joe\'s PC' : 'Saved ' + (dbRef ? 'online' : 'on this computer only')}. Check-ins: ${Object.entries(S.diag).map(([k, v]) => `${SECTIONS[k].name} ${v.score}/${v.n} (${v.d})`).join(', ') || 'none yet'}.</p>
  <div class="grid2"><section><h3>Minutes per day</h3>${days.length ? `<div class="daybars">${days.map(([d, s]) => `<div><i style="height:${s / 60 / max * 100}%"></i><span>${d.slice(5)}</span></div>`).join('')}</div>` : '<p class="mute">No practice yet.</p>'}
  <h3>Mental maths by type</h3>${mental.length ? `<table><tbody>${mental.map(([k, v]) => `<tr><td>${esc(OCGen.MENTAL[k] ? OCGen.MENTAL[k]().technique : k)}</td><td class="n">${Math.round(v.ok / v.n * 100)}%</td><td class="n">${(v.secs / v.n).toFixed(1)}s avg</td><td class="n">${v.n}</td></tr>`).join('')}</tbody></table>` : '<p class="mute">No sprints yet.</p>'}
  <h3>Questions Joseph flagged as wrong</h3>${S.reports.length ? `<ul>${S.reports.slice(-20).reverse().map(r => `<li>${esc(r.d)} · ${esc(r.id)}${r.note ? ' · <span class="mute note">' + esc(r.note) + '</span>' : ''}</li>`).join('')}</ul>` : '<p class="mute">None.</p>'}
  <h3>Official practice tests</h3><p class="mute note">Type in the score from the end screen of each official online practice test.</p>
  <div class="toolbar" style="flex-wrap:wrap;gap:6px;align-items:center"><input type="date" id="of-d" value="${today()}" aria-label="Date"><select id="of-t" aria-label="Test">${['Practice Test 1', 'Practice Test 2', 'Practice Test 3', 'Practice Test 4', 'Other'].map(x => `<option>${x}</option>`).join('')}</select><select id="of-s" aria-label="Section">${Object.entries(SECTIONS).map(([k, v]) => `<option value="${k}">${esc(v.long)}</option>`).join('')}</select><input id="of-score" type="number" min="0" placeholder="Score" aria-label="Score" style="width:5.5em"> out of <input id="of-out" type="number" min="1" placeholder="Out of" aria-label="Out of" style="width:5.5em"><input id="of-min" type="number" min="0" placeholder="Minutes" aria-label="Minutes taken" style="width:6.5em"><button class="sm" data-act="add-official">Add</button></div><p class="flash" id="of-msg"></p>
  ${(S.official || []).length ? `<table><thead><tr><th>Date</th><th>Test</th><th>Section</th><th class="n">Score</th><th class="n">Minutes</th><th></th></tr></thead><tbody>${S.official.map((o, i) => `<tr><td>${esc(o.d)}</td><td>${esc(o.test)}</td><td>${esc(SECTIONS[o.section]?.long || o.section)}</td><td class="n">${o.score}/${o.out} (${Math.round(o.score / o.out * 100)}%)</td><td class="n">${o.mins ?? ''}</td><td><button class="ghost sm" data-act="del-official" data-i="${i}" aria-label="Delete this score">Delete</button></td></tr>`).join('')}</tbody></table>` : '<p class="mute">None yet.</p>'}
  <p><a class="btnlink" href="${TYPING_URL}" target="_blank" rel="noopener">Typing progress</a></p></section>
  <section><h3>Session length</h3><div class="toolbar" style="margin-top:4px">${[30, 40, 50, 60].map(m => `<button class="sm ${sessionMins() === m ? '' : 'ghost'}" data-act="set-mins" data-m="${m}">${m} min</button>`).join('')}</div>${rows}<div class="toolbar" style="margin-top:16px"><button class="ghost" data-act="lock">Lock</button></div>${backupHTML()}${signOutHTML()}</section></div>`;
}

/* ================= events ================= */
function confirmLeave(t) { if (t.dataset.sure) return true; t.dataset.sure = '1'; const old = t.textContent; t.textContent = 'Leave session?'; setTimeout(() => { t.textContent = old; delete t.dataset.sure; }, 3000); return false; }
document.addEventListener('click', e => {
  const t = e.target.closest('button,[data-act]'); if (!t) return;
  if (t.dataset.v) { session = null; if (day && !confirmLeave(t)) return; day = null; updateDayBar(); go(t.dataset.v); return; }
  const a = t.dataset.act; if (!a) return; const s = session;
  switch (a) {
    case 'home': session = null; go('home'); break;
    case 'set-mins': S.sessionMins = +t.dataset.m; save(); render(); break;
    case 'add-official': { if (!parentUnlocked()) break; const v = id => (document.getElementById(id) || {}).value || ''; const sc = Number(v('of-score')), out = Number(v('of-out')); if (v('of-score') === '' || !(out > 0) || sc < 0 || sc > out) { const m = document.getElementById('of-msg'); if (m) m.textContent = 'Enter the score and the number it is out of.'; break; } (S.official || (S.official = [])).push({ d: v('of-d') || today(), test: v('of-t'), section: v('of-s'), score: sc, out, mins: v('of-min') === '' ? null : Number(v('of-min')) }); save(); render(); break; }
    case 'del-official': if (!parentUnlocked()) break; S.official.splice(+t.dataset.i, 1); save(); render(); break;
    case 'section': go(t.dataset.section); break;
    case 'lesson': { const sk = BANK.skills[t.dataset.skill]; go({ name: 'lesson', skill: t.dataset.skill, section: sk?.section }); skillState(t.dataset.skill).lessonDone = true; save(); break; }
    case 'lesson-practice': { const sk = BANK.skills[t.dataset.skill]; startPractice(t.dataset.skill, { queue: (sk.lesson.practice || []).slice(), lesson: true, max: 99 }); break; }
    case 'practise': startPractice(t.dataset.skill); break;
    case 'pick': if (s && !s.checked) { s.picked = +t.dataset.i; renderItem(); } break;
    case 'check': checkItem(); break;
    case 'next': nextPractice(); break;
    case 'quit': if (s?.kind === 'practice') { if (!s.checked) s.n--; s.max = s.n; s.queue = null; if (s.n <= 0 && !(s.until && day)) { logSecs((Date.now() - s.start) / 1000); save(); session = null; go('home'); } else nextPractice(); } else { session = null; go('home'); } break;
    case 'report': reportCurrent(); break;
    case 'mental': startMental(5); break;
    case 'day-start': startDay(); break;
    case 'day-next': nextBlock(); break;
    case 'day-resume': { const b = curBlock(); if (!b) { day = null; go('home'); } else if (b.kind === 'skill') startPractice(b.skill, { max: 999, until: b.until }); else if (b.kind === 'reading') nextSetForToday(); else nextBlock(); break; }
    case 'day-quit': endDay(); break;
    case 'mental-stop': endMental(); break;
    case 'set': startSet(t.dataset.set); break;
    case 'next-set': nextSetForToday(); break;
    case 'check-set': if (s?.kind === 'diagReading') { checkDiagSet(); } else checkSet(); break;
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
  if (el.matches('select.gap')) session.ans[el.dataset.item] = el.value === '' ? undefined : el.value;
  if (el.matches('input[type=radio][data-item]')) session.ans[el.dataset.item] = el.value;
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
  if (view.name === 'item' && session && !e.ctrlKey && !e.metaKey) {
    const k = e.key.toUpperCase(), i = LETTERS.indexOf(k);
    if (!session.checked && i >= 0 && i < session.item.options.length && e.target.tagName !== 'INPUT') { session.picked = i; renderItem(); }
    else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') { if (!session.checked && session.picked != null) checkItem(); else if (session.checked) nextPractice(); }
  }
});

function snapBanner(when) { const d = document.createElement('div'); d.id = 'snapnote'; d.style.cssText = 'background:#fff4cc;color:#3a2e00;padding:10px max(4vw,16px);font-size:15px;border-bottom:1px solid #e6d48a'; d.textContent = "Joe's progress" + (when ? ', copied from his PC on ' + when : '') + '. View only: nothing you do here is saved.'; const m = document.getElementById('app'); m.parentNode.insertBefore(d, m); }
if (location.hash === '#parents' || SNAP) view = { name: 'parents' };
addEventListener('hashchange', () => { if (location.hash === '#parents') go('parents'); });
(async () => { if (SNAP) { try { const d = await (await fetch(SNAP, { cache: 'no-store' })).json(); S = Object.assign(blank(), d.trainer || {}); snapBanner(d.copied); } catch (e) { snapBanner(''); } } render(); try { await loadBank(); } catch (e) { $('#app').innerHTML = '<p>Could not load the questions. Please reload the page.</p>'; return; } BANK.loaded = true; render(); initDb(); })();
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
  const b = document.createElement('button'); b.type = 'button'; b.textContent = '↑ Top'; b.setAttribute('aria-label', 'Back to top');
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
  if (!o || o.app !== 'oc-trainer' || !o.data || typeof o.data !== 'object') { bkMsg('That isn\'t a backup for the OC trainer.'); return; }
  bkPending = o;
  bkMsg(`Backup from ${esc(String(o.exportedAt || '').slice(0, 10))}. Restoring replaces the progress saved here. <button class="sm" data-bk="confirm">Restore it</button> <button class="ghost sm" data-bk="cancel">Cancel</button>`);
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
}
