// Unique-visitor counter + star rating (Firebase Auth anonymous + Firestore)
// One anonymous uid per browser => one visitor doc and one rating doc per browser.
import cfg from './firebase-config.js';

const V = '10.14.1';
const $ = (s, r = document) => r.querySelector(s);
const fmt = (n) => new Intl.NumberFormat('en-US').format(n);
const root = document.documentElement;

function countUp(el, to, reduce, sfx = '') {
  if (reduce || to < 2) { el.textContent = fmt(to) + sfx; return; }
  const t0 = performance.now(), d = 900;
  (function f(now) {
    const p = Math.min(1, (now - t0) / d), e = 1 - Math.pow(1 - p, 3);
    el.textContent = fmt(Math.round(to * e)) + sfx;
    if (p < 1) requestAnimationFrame(f);
  })(t0);
}

export async function initFeedback({ reduce = false } = {}) {
  if (!cfg || !cfg.projectId) { root.classList.add('no-fb'); return; }

  // owner opt-out: open the site once with ?nocount to stop counting your own browser
  try {
    const q = new URLSearchParams(location.search);
    if (q.has('nocount')) localStorage.setItem('ys_nocount', '1');
    if (q.has('count')) localStorage.removeItem('ys_nocount');
  } catch (_) {}
  const skipCount = (() => { try { return localStorage.getItem('ys_nocount') === '1'; } catch (_) { return false; } })();

  const els = {
    pfVis: $('#pfVis'), pfRate: $('#pfRate'), rAvg: $('#rAvg'), rN: $('#rN'),
    rVis: $('#rVis'), stars: $('#stars'), hint: $('#rHint'),
  };
  if (!els.stars) { root.classList.add('no-fb'); return; }
  const btns = [...els.stars.querySelectorAll('button')];

  let fb;
  try {
    const [app, auth, fs] = await Promise.all([
      import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`),
      import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`),
      import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`),
    ]);
    const a = app.initializeApp(cfg);
    const au = auth.getAuth(a);
    const db = fs.getFirestore(a);
    const user = au.currentUser || (await auth.signInAnonymously(au)).user;
    fb = { fs, db, uid: user.uid };
  } catch (e) {
    console.warn('feedback disabled:', e);
    root.classList.add('no-fb');
    return;
  }
  const { fs, db, uid } = fb;

  // ---- unique visitor: one doc per anonymous uid, written once ----
  const seenKey = 'ys_v_' + uid;
  async function registerVisit() {
    if (skipCount) return;
    try { if (localStorage.getItem(seenKey)) return; } catch (_) {}
    const ref = fs.doc(db, 'visitors', uid);
    const snap = await fs.getDoc(ref);
    if (!snap.exists()) await fs.setDoc(ref, { t: fs.serverTimestamp() });
    try { localStorage.setItem(seenKey, '1'); } catch (_) {}
  }

  async function loadVisitors() {
    const s = await fs.getCountFromServer(fs.collection(db, 'visitors'));
    const n = s.data().count;
    countUp(els.pfVis, n, reduce, ' unique'); countUp(els.rVis, n, reduce);
  }

  let mine = 0;
  function paint(v, hover) {
    const on = hover || v;
    btns.forEach((b, i) => {
      b.classList.toggle('on', i < on);
      b.classList.toggle('prev', !!hover && i < hover);
      b.setAttribute('aria-checked', String(!hover && i + 1 === v));
    });
  }

  async function loadRating() {
    const s = await fs.getAggregateFromServer(fs.collection(db, 'ratings'), { n: fs.count(), avg: fs.average('stars') });
    const { n, avg } = s.data();
    if (!n) {
      els.rAvg.textContent = '—'; els.rN.textContent = 'no ratings yet';
      els.pfRate.innerHTML = '<a href="#contact">Be the first to rate ↓</a>';
    } else {
      const a = (Math.round(avg * 10) / 10).toFixed(1);
      els.rAvg.textContent = a; els.rN.textContent = `${fmt(n)} rating${n === 1 ? '' : 's'}`;
      els.pfRate.textContent = `★ ${a} / 5 · ${fmt(n)} rating${n === 1 ? '' : 's'}`;
    }
  }

  async function loadMine() {
    const s = await fs.getDoc(fs.doc(db, 'ratings', uid));
    if (s.exists()) { mine = s.data().stars | 0; paint(mine); els.hint.textContent = `You rated ${mine}/5. Tap another star to change it.`; }
  }

  btns.forEach((b) => {
    const v = +b.dataset.v;
    b.addEventListener('mouseenter', () => paint(mine, v));
    b.addEventListener('focus', () => paint(mine, v));
    b.addEventListener('mouseleave', () => paint(mine));
    b.addEventListener('blur', () => paint(mine));
    b.addEventListener('click', async () => {
      if (els.stars.dataset.busy) return;
      els.stars.dataset.busy = '1'; els.hint.textContent = 'Saving…';
      try {
        await fs.setDoc(fs.doc(db, 'ratings', uid), { stars: v, t: fs.serverTimestamp() });
        mine = v; paint(mine);
        els.hint.textContent = `Thanks! You rated ${v}/5. Tap another star to change it.`;
        els.stars.classList.remove('pop'); void els.stars.offsetWidth; els.stars.classList.add('pop');
        await loadRating();
      } catch (e) {
        console.warn(e); els.hint.textContent = 'Could not save your rating. Please try again later.';
      } finally { delete els.stars.dataset.busy; }
    });
  });

  try { await registerVisit(); } catch (e) { console.warn('visit', e); }
  await Promise.allSettled([loadVisitors(), loadRating(), loadMine()]);
}
