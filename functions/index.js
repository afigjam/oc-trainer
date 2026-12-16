// Call alerts: while a call to someone rings, push "Joe is calling" to their phones every few seconds (each push
// replaces the last, so the phone sounds again like a ring). After 40 s with no answer the call is marked missed
// and a "Missed call" alert is left on their phone. Joe's PC rings from the open page, so he needs no alerts.
const { onDocumentCreated, onDocumentWritten } = require('firebase-functions/v2/firestore');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const webpush = require('web-push');

initializeApp();
const db = getFirestore();
const REGION = 'australia-southeast1';
const RING_MS = Number(process.env.RING_MS || 40000);
const EVERY_MS = Number(process.env.EVERY_MS || 4000);
const SUBJECT = process.env.PUSH_SUBJECT || 'mailto:calls@example.com';
const sleep = ms => new Promise(r => setTimeout(r, ms));

// The alert keys are made once, by this code, and kept where only it can read them (the rules block everyone else).
async function keys(fam) {
  const priv = db.doc(`families/${fam}/private/vapid`);
  let s = await priv.get();
  if (!s.exists) {
    const k = webpush.generateVAPIDKeys();
    await db.runTransaction(async t => {
      const again = await t.get(priv);
      if (!again.exists) { t.set(priv, k); t.set(db.doc(`families/${fam}/config/push`), { vapidPublic: k.publicKey }); }
    });
    s = await priv.get();
  }
  const k = s.data();
  // keep the public half readable for phones that turn alerts on later
  const pub = await db.doc(`families/${fam}/config/push`).get();
  if (!pub.exists || pub.data().vapidPublic !== k.publicKey) await db.doc(`families/${fam}/config/push`).set({ vapidPublic: k.publicKey });
  return k;
}

async function sendAll(fam, uid, k, payload, ttl) {
  const ref = db.doc(`families/${fam}/push/${uid}`);
  const s = await ref.get();
  const subs = (s.exists && s.data().subs) || {};
  const gone = [];
  await Promise.all(Object.entries(subs).map(async ([id, sub]) => {
    try {
      await webpush.sendNotification({ endpoint: sub.endpoint, keys: sub.keys }, JSON.stringify(payload),
        { TTL: ttl, urgency: 'high', vapidDetails: { subject: SUBJECT, publicKey: k.publicKey, privateKey: k.privateKey } });
    } catch (e) {
      if (e && (e.statusCode === 404 || e.statusCode === 410)) gone.push(id); // that phone unsubscribed or the app was removed
      else console.warn('push failed', uid, id, e && e.statusCode, e && e.body);
    }
  }));
  if (gone.length) await ref.update(Object.fromEntries(gone.map(id => ['subs.' + id, FieldValue.delete()]))).catch(() => {});
  return Object.keys(subs).length - gone.length;
}

async function ring(fam, id, ref, d) {
  if (!d || d.status !== 'ringing') return 'skipped';
  const k = await keys(fam);
  const start = Date.now();
  for (let n = 0; Date.now() - start < RING_MS; n++) {
    const cur = (await ref.get()).data();
    if (!cur || cur.status !== 'ringing') break;
    await sendAll(fam, d.to, k, { kind: 'ring', callId: id, n, title: `${d.fromName || 'Joe'} is calling`, body: 'Tap to answer' }, Math.ceil(EVERY_MS / 1000) + 2);
    await sleep(EVERY_MS);
  }
  // no answer: mark it missed (unless it was answered or ended at the last moment)
  const final = await db.runTransaction(async t => {
    const cur = (await t.get(ref)).data();
    if (cur && cur.status === 'ringing') { t.update(ref, { status: 'missed', endedAt: Date.now() }); return 'missed'; }
    return cur ? cur.status : 'gone';
  });
  if (final === 'missed' || final === 'cancelled') {
    await sendAll(fam, d.to, k, { kind: 'missed', callId: id, n: 0, title: `Missed call from ${d.fromName || 'Joe'}`, body: 'Open to call back' }, 86400);
  }
  return final;
}

exports.ring = onDocumentCreated({ document: 'families/{fam}/calls/{id}', region: REGION, timeoutSeconds: 120, memory: '256MiB' },
  ev => ring(ev.params.fam, ev.params.id, ev.data.ref, ev.data.data()));

// A message to a parent: alert their phone (Joe sees new messages on his screen, so he gets no push).
exports.message = onDocumentCreated({ document: 'families/{fam}/messages/{id}', region: REGION, memory: '256MiB' }, async ev => {
  const d = ev.data && ev.data.data(); if (!d || !d.to || d.to === process.env.KID_UID) return;
  const k = await keys(ev.params.fam);
  const text = String(d.text || ''); 
  await sendAll(ev.params.fam, d.to, k, { kind: 'msg', msgId: ev.params.id, title: `Message from ${d.fromName || 'Joe'}`, body: text.length > 140 ? text.slice(0, 140) + '…' : text }, 86400);
});

// When a parent adds someone, make sure the alert keys exist so that person can turn alerts on straight away.
exports.keys = onDocumentWritten({ document: 'families/{fam}/contacts/{uid}', region: REGION },
  ev => keys(ev.params.fam).then(() => null));

exports._test = { ring, keys, sendAll };

/* ---------------- Tutor ----------------
   Joe asks for help on a question, or goes deeper on a topic. The Anthropic key lives in Secret Manager
   (ANTHROPIC_KEY) and never reaches a browser. Only the logins in TUTOR_UIDS may use it, and spending stops
   for the day at TUTOR_DAILY_USD. */
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const ANTHROPIC_KEY = defineSecret('ANTHROPIC_KEY');
const TUTOR_MODEL = process.env.TUTOR_MODEL || 'claude-opus-5-5';
const TUTOR_EFFORT = process.env.TUTOR_EFFORT || 'medium'; // low, medium, high, xhigh, max
const DAILY_USD = Number(process.env.TUTOR_DAILY_USD || 2);
const PRICE_IN = Number(process.env.TUTOR_PRICE_IN || 4) / 1e6, PRICE_OUT = Number(process.env.TUTOR_PRICE_OUT || 20) / 1e6; // US$ per token
const sydneyDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Sydney' }).format(new Date());

const TUTOR_BASE = `You are Joe's tutor inside his practice app for the NSW Opportunity Class (OC) test.
Joe is 10, in Year 3, working above his year level, and reads widely. Be warm, brisk and encouraging, never gushing.
Use Australian spelling. Keep each reply short: two to five sentences, one idea at a time, plain words, no headings or tables.
Write maths simply (3 × 4 = 12, 3/4). Stay on the topic in front of you; if he drifts, steer him back in one sentence.`;

function tutorSystem(mode, c) {
  const miss = (c && Array.isArray(c.misses) ? c.misses : []).slice(0, 6).map((q, k) => {
    const opts = (q.options || []).map((o, i) => `${'ABCDE'[i]}) ${o}`).join('  ');
    const ans = typeof q.answer === 'number' ? 'ABCDE'[q.answer] : q.answer, his = q.picked == null ? 'no answer' : (typeof q.picked === 'number' ? 'ABCDE'[q.picked] : q.picked);
    return `${k + 1}. ${q.title ? '[' + q.title + '] ' : ''}${q.stem}\n${opts}\nHe chose ${his}; correct: ${ans}.${q.explain ? ' Method: ' + q.explain : ''}`;
  }).join('\n\n');
  const missText = miss ? `\n\nQuestions he got wrong today in this section:\n${miss}` : '';
  if (mode === 'deeper') {
    return TUTOR_BASE + `\n\nThis is a planned "another look" at: ${c.topic || 'this topic'}, at the end of his practice session.${missText}
Work out the misunderstanding behind his mistakes and fix it. Start straight away with the idea he most needs, in plain words, using a fresh example (not one of the questions above).
Teach one step at a time. After each step, ask him one quick question and wait for his answer; if he's wrong, show why and try a simpler step.
Push a little beyond his mistakes once he has it. Don't just give answers to questions he brings from elsewhere: make him do the thinking.`;
  }
  // quiz: three questions to finish the dive
  return `You write practice questions for a 10-year-old preparing for the NSW OC test, in Australian English.
Topic: ${c.topic || 'the topic discussed'}. Base them on the misunderstanding worked on in the conversation below.${missText}
Write exactly 3 new questions (not copies of the ones above), each a little harder than the last, each with a short answer: a number, a word or a letter. Respond with JSON only, no other text:
{"questions":[{"q":"question text","answer":"main answer","accept":["other accepted forms"]}]}`;
}

exports.tutor = onCall({ region: REGION, secrets: [ANTHROPIC_KEY], timeoutSeconds: 120, memory: '256MiB' }, async req => {
  const allowed = (process.env.TUTOR_UIDS || '').split(',').map(s => s.trim()).filter(Boolean);
  if (!req.auth || !allowed.includes(req.auth.uid)) throw new HttpsError('permission-denied', 'This login can\'t use the tutor.');
  const { mode, context, messages } = req.data || {};
  if (!['deeper', 'quiz'].includes(mode)) throw new HttpsError('invalid-argument', 'Unknown mode.');
  if (!Array.isArray(messages) || messages.length > 40) throw new HttpsError('invalid-argument', 'Bad messages.');
  const msgs = messages.map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '').slice(0, 2000) })).filter(m => m.content);
  if (mode === 'quiz') msgs.push({ role: 'user', content: 'Now write the 3 questions as JSON.' });
  if (!msgs.length || msgs[0].role !== 'user') msgs.unshift({ role: 'user', content: 'Hi.' });

  const day = db.doc(`families/joe/tutor/day-${sydneyDay()}`);
  const used = ((await day.get()).data() || {}).usd || 0;
  if (used >= DAILY_USD) throw new HttpsError('resource-exhausted', 'The tutor is resting until tomorrow.');

  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': String(ANTHROPIC_KEY.value() || '').trim(), 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: TUTOR_MODEL, max_tokens: mode === 'quiz' ? 8000 : 6000, output_config: { effort: TUTOR_EFFORT }, system: tutorSystem(mode, context || {}), messages: msgs })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { console.error('anthropic', r.status, JSON.stringify(j).slice(0, 500)); throw new HttpsError('unavailable', 'The tutor couldn\'t answer just now. Try again in a minute.'); }
  const text = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('').trim();
  const usd = (j.usage ? j.usage.input_tokens * PRICE_IN + j.usage.output_tokens * PRICE_OUT : 0);
  await day.set({ usd: FieldValue.increment(usd), calls: FieldValue.increment(1) }, { merge: true });
  if (mode === 'quiz') {
    const m = text.match(/\{[\s\S]*\}/);
    let quiz = null; try { quiz = JSON.parse(m ? m[0] : text); } catch (e) {}
    const qs = quiz && Array.isArray(quiz.questions) ? quiz.questions.filter(x => x && x.q && x.answer != null).slice(0, 3) : [];
    if (qs.length < 3) throw new HttpsError('unavailable', 'The tutor couldn\'t write the questions. Try again.');
    return { quiz: qs.map(x => ({ q: String(x.q), answer: String(x.answer), accept: (x.accept || []).map(String) })) };
  }
  return { text };
});

/* ---------------- Call relay (TURN) ----------------
   Phones on mobile data sit behind the carrier's shared addresses, which block direct calls. Cloudflare's relay carries
   those calls; this hands a signed-in family member a short-lived relay login. The long-term key stays here. */
const CF_TURN_TOKEN = defineSecret('CF_TURN_TOKEN');
exports.ice = onCall({ region: REGION, secrets: [CF_TURN_TOKEN], timeoutSeconds: 15, memory: '256MiB' }, async req => {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Sign in first.');
  const uid = req.auth.uid;
  const family = (process.env.TUTOR_UIDS || '').split(',').map(x => x.trim()).filter(Boolean);
  const ok = family.includes(uid) || (await db.doc(`families/joe/contacts/${uid}`).get()).exists;
  if (!ok) throw new HttpsError('permission-denied', 'Not on the call list.');
  const keyId = process.env.CF_TURN_KEY_ID;
  if (!keyId) return { iceServers: [] };
  const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${keyId}/credentials/generate-ice-servers`, {
    method: 'POST', headers: { Authorization: 'Bearer ' + String(CF_TURN_TOKEN.value() || '').trim(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ ttl: 86400 })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { console.error('turn', r.status, JSON.stringify(j).slice(0, 300)); return { iceServers: [] }; }
  // browsers block port 53, and waiting on it only slows the call down
  const servers = (j.iceServers || []).map(sv => Object.assign({}, sv, { urls: [].concat(sv.urls || []).filter(u => !/:53(\?|$)/.test(u)) })).filter(sv => sv.urls.length);
  return { iceServers: servers };
});

exports._test.tutorSystem = tutorSystem;

// Question reports: when Joe flags a question as wrong, file it in a private GitHub repo, where Claude's nightly
// check picks it up, fixes the question and reports back. One file per report; a re-run never files it twice.
const GH_REPORTS_TOKEN = defineSecret('GH_REPORTS_TOKEN');
function newReports(before, after) {
  const parse = d => { try { return JSON.parse((d && d.json) || 'null') || {}; } catch (e) { return {}; } };
  const key = r => JSON.stringify([r.d, r.id, r.picked, r.note || '']);
  const had = new Set((parse(before).reports || []).map(key));
  return (parse(after).reports || []).filter(r => !had.has(key(r)));
}
async function fileReport(r, repo, token, doFetch = fetch) {
  const h = require('crypto').createHash('sha1').update(JSON.stringify(r)).digest('hex').slice(0, 10);
  const path = `reports/${r.d || 'undated'}_${String(r.id || 'item').replace(/[^\w.-]+/g, '-')}_${h}.json`;
  const body = { message: `Report: ${r.id} (${r.d})`, content: Buffer.from(JSON.stringify(Object.assign({ filed: new Date().toISOString() }, r), null, 1)).toString('base64') };
  const res = await doFetch(`https://api.github.com/repos/${repo}/contents/${path}`, { method: 'PUT', headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'oc-trainer-reports', 'X-GitHub-Api-Version': '2022-11-28' }, body: JSON.stringify(body) });
  if (res.status === 422) return 'exists'; // already filed (a retried trigger)
  if (!res.ok) throw new Error(`GitHub ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return path;
}
exports.reports = onDocumentWritten({ document: 'families/{fam}/trainer/{doc}', region: REGION, secrets: [GH_REPORTS_TOKEN], timeoutSeconds: 60, memory: '256MiB' }, async ev => {
  const repo = process.env.GH_REPORTS_REPO; if (!repo) return;
  const fresh = newReports(ev.data.before && ev.data.before.data(), ev.data.after && ev.data.after.data());
  for (const r of fresh.slice(0, 20)) console.log('report filed', await fileReport(r, repo, GH_REPORTS_TOKEN.value().trim()));
});
exports._test.newReports = newReports; exports._test.fileReport = fileReport;
