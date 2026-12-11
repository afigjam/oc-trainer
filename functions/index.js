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

// When a parent adds someone, make sure the alert keys exist so that person can turn alerts on straight away.
exports.keys = onDocumentWritten({ document: 'families/{fam}/contacts/{uid}', region: REGION },
  ev => keys(ev.params.fam).then(() => null));

exports._test = { ring, keys, sendAll };
