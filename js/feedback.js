// Unique-visitor counter + star rating (Firebase Auth anonymous + Firestore)
// One anonymous uid per browser => one visitor doc and one rating doc per browser.
import cfg from './firebase-config.js';

const V = '10.14.1';
const $ = (s, r = document) => r.querySelector(s);
const fmt = (n) => new Intl.NumberFormat('en-US').format(n);
const root = document.documentElement;

function tween(el, to) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = to.toFixed(1); return; }
  const t0 = performance.now(), d = 900;
  (function f(now) {
    const p = Math.min(1, (now - t0) / d), e = 1 - Math.pow(1 - p, 3);
    el.textContent = (to * e).toFixed(1);
    if (p < 1) requestAnimationFrame(f);
  })(t0);
}
function burst(btn) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (let i = 0; i < 9; i++) {
    const d = document.createElement('i'), a = (i / 9) * Math.PI * 2 + Math.random() * 0.5, r = 26 + Math.random() * 22;
    d.className = 'spark'; d.style.setProperty('--x', Math.cos(a) * r + 'px'); d.style.setProperty('--y', Math.sin(a) * r + 'px');
    btn.appendChild(d); setTimeout(() => d.remove(), 700);
  }
}
function countUp(el, to, reduce, sfx = '') {
  if (reduce || to < 2) { el.textContent = fmt(to) + sfx; return; }
  const t0 = performance.now(), d = 900;
  (function f(now) {
    const p = Math.min(1, (now - t0) / d), e = 1 - Math.pow(1 - p, 3);
    el.textContent = fmt(Math.round(to * e)) + sfx;
    if (p < 1) requestAnimationFrame(f);
  })(t0);
}

const HINT = {
  'auth/operation-not-allowed': 'Firebase Console > Authentication > Sign-in method: enable "Anonymous".',
  'auth/unauthorized-domain': 'Firebase Console > Authentication > Settings > Authorized domains: add this site\'s domain (yousufshishir.github.io).',
  'auth/api-key-not-valid.-please-pass-a-valid-api-key.': 'The apiKey in js/firebase-config.js is wrong.',
  'permission-denied': 'Firebase Console > Firestore Database > Rules: paste firestore.rules and press Publish.',
  'failed-precondition': 'Firestore database is not created yet (Build > Firestore Database > Create database).',
};
function fail(e, where) {
  const code = (e && (e.code || e.message)) || String(e);
  console.error(`[feedback:${where}]`, code, '\n  Fix:', HINT[e && e.code] || 'see the Firebase console / network tab.', e);
  root.classList.add('fb-err');
  const n = $('#rN'), h = $('#rHint');
  if (n) n.textContent = 'unavailable';
  if (h) h.textContent = 'Ratings are not available right now. Please try again later.';
  const st = $('#stars'); if (st) st.querySelectorAll('button').forEach((b) => (b.disabled = true));
}

// One id per physical DEVICE (not per browser). It uses only traits that are the same in every browser
// on the same device: physical screen resolution, CPU cores, OS family, timezone and the GPU model.
// Browser-specific things (language, user agent, canvas, WebGL string format) are left out or normalised.
// Only the resulting anonymous hash is stored.
export function gpuKey(r) {
  r = String(r || '').toLowerCase()
    .replace(/\(0x[0-9a-f]+\)/g, ' ')
    .replace(/direct3d\d*|d3d\d+|vs_\d_\d|ps_\d_\d|opengl( es)?[\s\d.]*|metal( renderer)?|angle|unspecified version|\/pcie\/sse2|google|inc\.?|llc/g, ' ');
  const vendor = /nvidia|geforce|quadro|rtx|gtx/.test(r) ? 'n' : /amd|ati\b|radeon/.test(r) ? 'a' : /intel/.test(r) ? 'i'
    : /apple/.test(r) ? 'ap' : /adreno|qualcomm/.test(r) ? 'ad' : /mali|arm\b/.test(r) ? 'm' : /powervr|imagination/.test(r) ? 'p' : '?';
  const nums = [...new Set(r.match(/\b[a-z]?\d{2,}[a-z]*\b|\bm\d\b/g) || [])].sort();   // e.g. 620, 1650, 619, m1, g78
  return vendor + ':' + nums.join('.');
}
function osKey() {
  const u = navigator.userAgent;
  return /Android/i.test(u) ? 'android' : /iPhone|iPad|iPod/i.test(u) || (/Macintosh/i.test(u) && navigator.maxTouchPoints > 1) ? 'ios'
    : /Windows/i.test(u) ? 'win' : /Mac/i.test(u) ? 'mac' : /CrOS/i.test(u) ? 'cros' : /Linux/i.test(u) ? 'linux' : 'other';
}
async function deviceId() {
  let gpu = '';
  try {
    const c = document.createElement('canvas'), g = c.getContext('webgl') || c.getContext('experimental-webgl');
    if (g) { const x = g.getExtension('WEBGL_debug_renderer_info'); gpu = g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER); }
  } catch (_) {}
  const dpr = devicePixelRatio || 1;
  const phys = [Math.round(screen.width * dpr), Math.round(screen.height * dpr)].sort((a, b) => a - b).join('x');   // unchanged by browser zoom / rotation
  let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (_) {}
  const raw = [osKey(), phys, navigator.hardwareConcurrency || 0, tz, gpuKey(gpu)].join('~');
  try {
    const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
    return 'd' + [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 40);
  } catch (_) {
    let a = 5381; for (let i = 0; i < raw.length; i++) a = ((a << 5) + a + raw.charCodeAt(i)) >>> 0;
    return 'd' + a.toString(16).padStart(8, '0').repeat(5).slice(0, 40);
  }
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
    fail(e, 'start');
    return;
  }
  const { fs, db, uid } = fb;

  // ---- one visitor per DEVICE: doc id = device hash, written once ----
  const did = await deviceId();
  async function registerVisit() {
    if (skipCount) return;
    try { if (localStorage.getItem('ys_d_' + did)) return; } catch (_) {}
    const ref = fs.doc(db, 'devices', did);
    const snap = await fs.getDoc(ref);
    if (!snap.exists()) {
      try { await fs.setDoc(ref, { t: fs.serverTimestamp() }); }
      catch (e) { if (e.code !== 'permission-denied') throw e; }        // another tab won the race
    }
    try { localStorage.setItem('ys_d_' + did, '1'); } catch (_) {}
  }

  async function loadVisitors() {
    const s = await fs.getCountFromServer(fs.collection(db, 'devices'));
    const n = s.data().count;
    countUp(els.pfVis, n, reduce); countUp(els.rVis, n, reduce);
  }

  let mine = 0, locked = false;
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
      tween(els.rAvg, +a); els.rN.textContent = `${fmt(n)} rating${n === 1 ? '' : 's'}`;
      els.pfRate.textContent = `★ ${a} / 5 · ${fmt(n)} rating${n === 1 ? '' : 's'}`;
    }
  }

  function lock() {
    locked = true; els.stars.classList.add('locked');
    els.hint.textContent = `This device has already rated (${mine}/5). Thank you!`;
  }
  async function loadMine() {
    const s = await fs.getDoc(fs.doc(db, 'ratings', did));
    if (!s.exists()) return;
    const d = s.data(); mine = d.stars | 0; paint(mine);
    if (d.uid && d.uid !== uid) lock();
    else els.hint.textContent = `You rated ${mine}/5. Tap another star to change it.`;
  }

  btns.forEach((b) => {
    const v = +b.dataset.v;
    b.addEventListener('mouseenter', () => !locked && paint(mine, v));
    b.addEventListener('focus', () => !locked && paint(mine, v));
    b.addEventListener('mouseleave', () => paint(mine));
    b.addEventListener('blur', () => paint(mine));
    b.addEventListener('click', async () => {
      if (els.stars.dataset.busy || locked) return;
      els.stars.dataset.busy = '1'; els.hint.textContent = 'Saving…';
      try {
        await fs.setDoc(fs.doc(db, 'ratings', did), { stars: v, uid, t: fs.serverTimestamp() });
        mine = v; paint(mine); burst(b);
        els.hint.textContent = `Thanks! You rated ${v}/5. Tap another star to change it.`;
        els.stars.classList.remove('pop'); void els.stars.offsetWidth; els.stars.classList.add('pop');
        await loadRating();
      } catch (e) {
        console.error('[feedback:save]', e.code || e, '\n  Fix:', HINT[e.code] || '');
        if (e.code === 'permission-denied') { try { const g = await fs.getDoc(fs.doc(db, 'ratings', did)); if (g.exists()) { mine = g.data().stars | 0; paint(mine); lock(); return; } } catch (_) {} }
        els.hint.textContent = 'Could not save your rating. Please try again later.';
      } finally { delete els.stars.dataset.busy; }
    });
  });

  try { await registerVisit(); } catch (e) { fail(e, 'visit'); }
  const res = await Promise.allSettled([loadVisitors(), loadRating(), loadMine()]);
  res.forEach((r, i) => { if (r.status === 'rejected') fail(r.reason, ['visitors', 'rating', 'mine'][i]); });
  els.stars.closest('.rate-card').classList.add('ready');
}
