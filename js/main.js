import { initRings } from './ring.js';

window.__ok = true;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pad = (n, l = 4) => String(Math.max(0, Math.round(n))).padStart(l, '0');

// ---------- WebGL check ----------
const hasGL = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (_) { return false; } })();
if (!hasGL) root.classList.add('no-webgl');

// ---------- hero orbit (no WebGL needed) ----------
{
  const data = JSON.parse($('#heroData').textContent);
  import('./orbit.js').then((m) => m.initOrbit({ stage: $('#heroStage'), orbit: $('#orbit'), portrait: $('#portrait'), ringSvg: $('#orbRing'), e1: $('#orbE1'), e2: $('#orbE2'), dot: $('#orbDot'), capEl: $('#orbCap'), data, reduce }))
    .catch((e) => console.error('orbit failed', e));
}

// ---------- 3D scenes ----------
if (hasGL) {
  const data = JSON.parse($('#heroData').textContent);
  const bw = $('#boardWrap');
  let boardLoaded = false;
  new IntersectionObserver((en, io) => {
    if (en.some((x) => x.isIntersecting) && !boardLoaded) {
      boardLoaded = true; io.disconnect();
      import('./board3d.js').then((m) => m.initBoard({ wrap: bw, canvas: $('#boardCanvas'), pinsEl: $('#boardPins'), tipEl: $('#boardTip'), legendEl: $('#boardLegend'), btnExplode: $('#btnExplode'), btnFlame: $('#btnFlame'), reduce }))
        .catch((e) => { console.error('board3d failed', e); bw.style.display = 'none'; });
    }
  }, { rootMargin: '700px 0px' }).observe(bw);
}
initRings();

// ---------- boot sequence ----------
const bootEl = $('.boot');
let started = false;
function ready() {
  if (started) return; started = true;
  root.classList.add('ready');
  setTimeout(countUp, 500);
}
function boot() {
  if (reduce || !bootEl) { bootEl?.remove(); ready(); return; }
  const n = $('#bootN'), bar = $('.boot-bar b'), t0 = performance.now(), dur = 1100;
  root.classList.add('lock');
  (function step(now) {
    const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 2.4);
    n.textContent = pad(e * 100, 3); bar.style.width = e * 100 + '%';
    if (p < 1) requestAnimationFrame(step);
    else {
      bootEl.classList.add('done'); root.classList.remove('lock');
      setTimeout(ready, 280);
      setTimeout(() => bootEl.classList.add('gone'), 1000);
    }
  })(t0);
}
document.fonts?.ready.then(boot) ?? boot();
setTimeout(() => { if (!started) { bootEl?.remove(); root.classList.remove('lock'); ready(); } }, 5000);

// ---------- count-up ----------
function countUp() {
  $$('[data-count]').forEach((el) => {
    const to = +el.dataset.count; if (reduce) { el.textContent = String(to).padStart(2, '0'); return; }
    const t0 = performance.now();
    (function s(now) { const p = Math.min(1, (now - t0) / 1100); el.textContent = String(Math.round(to * (1 - Math.pow(1 - p, 3)))).padStart(2, '0'); if (p < 1) requestAnimationFrame(s); })(t0);
  });
}

// ---------- reveal on scroll ----------
{
  const io = new IntersectionObserver((entries) => {
    const vis = entries.filter((e) => e.isIntersecting);
    vis.forEach((e, i) => { e.target.style.setProperty('--d', Math.min(i, 8) * 0.07 + 's'); e.target.classList.add('in'); io.unobserve(e.target); });
  }, { threshold: 0.08, rootMargin: '0px 0px -5% 0px' });
  $$('.rv, .sh').forEach((el) => io.observe(el));
}

// ---------- nav, progress ruler ----------
const nav = $('.nav'), burger = $('#burger'), links = $('#navLinks');
burger.addEventListener('click', () => { const o = links.classList.toggle('open'); burger.setAttribute('aria-expanded', o); burger.setAttribute('aria-label', o ? 'Close menu' : 'Open menu'); });
links.addEventListener('click', (e) => { if (e.target.closest('a')) { links.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); } });
{
  const secs = ['cover', 'profile', 'components', 'projects', 'releases', 'contact'].map((id) => $('#' + id));
  const navA = $$('a[data-s]', links), rS = $('#rulerS'), rM = $('#rulerM');
  let lastY = 0, ticking = false;
  const onScroll = () => {
    ticking = false;
    const y = scrollY, h = root.scrollHeight - innerHeight;
    rM.style.top = (h > 0 ? (y / h) * 100 : 0) + '%';
    let cur = 0; secs.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * 0.45) cur = i; });
    rS.textContent = String(cur).padStart(2, '0');
    navA.forEach((a) => a.classList.toggle('on', +a.dataset.s === cur));
    if (!links.classList.contains('open')) nav.classList.toggle('hide', y > lastY && y > 260);
    lastY = y;
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();
}

// ---------- plotter crosshair ----------
if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
  const xh = $('.xh'), h = $('.xh-h'), v = $('.xh-v'), r = $('.xh-r');
  let tx = 0, ty = 0, x = 0, y = 0, raf = 0;
  const loop = () => {
    x += (tx - x) * 0.22; y += (ty - y) * 0.22;
    h.style.transform = `translateY(${y}px)`; v.style.transform = `translateX(${x}px)`;
    r.style.transform = `translate(${Math.min(x + 14, innerWidth - 130)}px,${Math.min(y + 14, innerHeight - 24)}px)`;
    r.textContent = `X ${pad(x)}  Y ${pad(y + scrollY)}`;
    raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.3 ? requestAnimationFrame(loop) : 0;
  };
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; tx = e.clientX; ty = e.clientY; xh.classList.add('on'); if (!raf) raf = requestAnimationFrame(loop); });
  document.addEventListener('pointerleave', () => xh.classList.remove('on'));
}

// ---------- BOM filter ----------
{
  const chips = $$('.chip'), rows = $$('.bom-row');
  chips.forEach((c) => c.addEventListener('click', () => {
    chips.forEach((x) => x.classList.toggle('on', x === c));
    const f = c.dataset.f; let n = 0;
    rows.forEach((r) => {
      r.classList.add('in'); r.classList.remove('pop');
      const show = f === 'all' || r.dataset.cat === f;
      r.classList.toggle('off', !show);
      if (show) { void r.offsetWidth; r.style.setProperty('--pd', Math.min(n++, 14) * 0.03 + 's'); r.classList.add('pop'); }
    });
  }));
}

// ---------- tilt cards ----------
$$('[data-tilt]').forEach((el) => {
  if (!matchMedia('(hover:hover)').matches || reduce) return;
  el.addEventListener('pointermove', (e) => {
    const b = el.getBoundingClientRect(), px = (e.clientX - b.left) / b.width - 0.5, py = (e.clientY - b.top) / b.height - 0.5;
    el.style.transform = `rotateY(${px * 12}deg) rotateX(${-py * 10}deg) translateZ(8px)`;
  });
  el.addEventListener('pointerleave', () => { el.style.transform = ''; });
});

// ---------- scramble-decode headings ----------
{
  const glyphs = 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789#/+';
  const run = (el) => {
    const txt = el.dataset.t || (el.dataset.t = el.textContent);
    el.setAttribute('aria-label', txt);
    const t0 = performance.now(), dur = 850;
    (function s(n) {
      const p = Math.min(1, (n - t0) / dur);
      let out = '';
      for (let i = 0; i < txt.length; i++) out += txt[i] === ' ' || i < txt.length * p ? txt[i] : glyphs[(Math.random() * glyphs.length) | 0];
      el.textContent = out;
      if (p < 1) requestAnimationFrame(s); else el.textContent = txt;
    })(t0);
  };
  if (!reduce) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { run(e.target); io.unobserve(e.target); } }), { threshold: 0.6 });
    $$('.sh h2, .pj-title').forEach((h) => io.observe(h));
  }
}

// ---------- skill tapes (speed and direction follow scroll) ----------
if (!reduce) {
  let vel = 0, lastY = scrollY;
  const tapes = $$('.tape').map((t) => ({ el: $('.tape-in', t), dir: t.classList.contains('alt') ? 1 : -1, x: 0, w: 1, vis: false, root: t }));
  const measure = () => tapes.forEach((t) => { t.w = t.el.scrollWidth / 2; if (t.dir > 0 && t.x === 0) t.x = -t.w; });
  measure(); addEventListener('resize', measure); document.fonts?.ready.then(measure);
  const tio = new IntersectionObserver((es) => es.forEach((e) => { const t = tapes.find((x) => x.root === e.target); if (t) t.vis = e.isIntersecting; }));
  tapes.forEach((t) => tio.observe(t.root));
  (function loop() {
    const dy = scrollY - lastY; lastY = scrollY; vel += (dy - vel) * 0.12;
    const sgn = vel < -0.5 ? -1 : 1, sp = 0.8 + Math.min(Math.abs(vel), 40) * 0.45;
    tapes.forEach((t) => {
      if (!t.vis) return;
      t.x += t.dir * sgn * sp;
      if (t.x <= -t.w) t.x += t.w;
      if (t.x > 0) t.x -= t.w;
      t.el.style.transform = `translateX(${t.x}px)`;
    });
    requestAnimationFrame(loop);
  })();
}

// ---------- magnetic buttons ----------
if (matchMedia('(hover:hover) and (pointer:fine)').matches && !reduce) {
  $$('.btn').forEach((b) => {
    b.addEventListener('pointermove', (e) => {
      const r = b.getBoundingClientRect();
      b.style.setProperty('--mx', Math.max(-9, Math.min(9, (e.clientX - r.left - r.width / 2) * 0.16)) + 'px');
      b.style.setProperty('--my', Math.max(-7, Math.min(7, (e.clientY - r.top - r.height / 2) * 0.22)) + 'px');
    });
    b.addEventListener('pointerleave', () => { b.style.removeProperty('--mx'); b.style.removeProperty('--my'); });
  });
}

// ---------- profile: split headline, decode values, card tilt ----------
{
  const head = $('.pf-head');
  if (head && !reduce) {
    let n = 0;
    const wrap = (txt) => txt.split(/(\s+)/).map((p) => (/^\s+$/.test(p) || !p) ? p : `<span class="w"><i style="--i:${n++}">${p}</i></span>`).join('');
    head.setAttribute('aria-label', head.textContent);
    [...head.childNodes].forEach((nd) => {
      if (nd.nodeType === 3) { const s = document.createElement('span'); s.innerHTML = wrap(nd.textContent); s.setAttribute('aria-hidden', 'true'); nd.replaceWith(...s.childNodes); }
      else if (nd.nodeType === 1) { nd.setAttribute('aria-hidden', 'true'); nd.innerHTML = wrap(nd.textContent); }
    });
    head.classList.add('split');
  }
  const glyphs = 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789';
  const decode = (el, delay) => {
    const txt = el.textContent; if (reduce || !txt.trim() || el.children.length) return;
    el.style.minHeight = el.offsetHeight + 'px';
    setTimeout(() => {
      const t0 = performance.now(), dur = 700;
      (function s(now) {
        const p = Math.min(1, (now - t0) / dur); let out = '';
        for (let i = 0; i < txt.length; i++) out += txt[i] === ' ' || txt[i] === '·' || i < txt.length * p ? txt[i] : glyphs[(Math.random() * glyphs.length) | 0];
        el.textContent = out; if (p < 1) requestAnimationFrame(s); else el.textContent = txt;
      })(t0);
    }, delay);
  };
  const card = $('.pf-card');
  if (card) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return; io.disconnect();
      card.style.setProperty('--ch', card.offsetHeight - 80 + 'px'); card.classList.add('sweep');
      $$('.tb dd:not([data-live])', card).forEach((dd, i) => decode(dd, 420 + i * 90));
    }), { threshold: 0.3 });
    io.observe(card);
    if (matchMedia('(hover:hover) and (pointer:fine)').matches && !reduce) {
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        card.classList.add('tilting');
        card.style.transform = `perspective(1000px) rotateX(${(0.5 - py) * 5}deg) rotateY(${(px - 0.5) * 6}deg)`;
        card.style.setProperty('--gx', px * 100 + '%'); card.style.setProperty('--gy', py * 100 + '%');
      });
      card.addEventListener('pointerleave', () => { card.classList.remove('tilting'); card.style.transform = ''; });
    }
  }
  // elements that need an 'in' class beyond .rv (observer in main already adds 'in' to .rv)
  const ioIn = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); ioIn.unobserve(e.target); } }), { threshold: 0.25 });
  $$('.pf-stack, .pf-dim').forEach((el) => ioIn.observe(el));
}

// ---------- click sonar ring ----------
if (!reduce) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'), rings = [];
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;left:0;top:0;z-index:64;pointer-events:none';
  document.body.append(cv);
  let W = 0, H = 0, dpr = 1, run = 0;
  const size = () => { dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; };
  size(); addEventListener('resize', size);
  function draw(now) {
    run = 0; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    for (let k = rings.length - 1; k >= 0; k--) {
      const r = rings[k], p = (now - r.t) / 750;
      if (p >= 1) { rings.splice(k, 1); continue; }
      const rad = 6 + (1 - Math.pow(1 - p, 3)) * 64, al = 1 - p;
      g.strokeStyle = `rgba(247,145,92,${al})`; g.lineWidth = 1.6; g.beginPath(); g.arc(r.x, r.y, rad, 0, 6.2832); g.stroke();
      g.lineWidth = 1.2;
      for (let n = 0; n < 8; n++) {
        const an = r.a + n * 0.7854 + p * 0.9, i1 = rad + 4, i2 = rad + 4 + 8 * (1 - p);
        g.beginPath(); g.moveTo(r.x + Math.cos(an) * i1, r.y + Math.sin(an) * i1); g.lineTo(r.x + Math.cos(an) * i2, r.y + Math.sin(an) * i2); g.stroke();
      }
      g.strokeStyle = `rgba(247,145,92,${al * 0.5})`; g.beginPath(); g.arc(r.x, r.y, rad * 0.55, 0, 6.2832); g.stroke();
    }
    if (rings.length) run = requestAnimationFrame(draw);
  }
  addEventListener('pointerdown', (e) => { rings.push({ x: e.clientX, y: e.clientY, t: performance.now(), a: Math.random() * 6.28 }); if (!run) run = requestAnimationFrame(draw); }, { passive: true });
}

// ---------- name letter animation ----------
import('./names.js?v=7').then((m) => m.initNames()).catch((e) => console.error('names failed', e));

// ---------- contact form + visitors/rating ----------
import('./contact.js?v=15').then((m) => m.initContact()).catch((e) => console.error('contact failed', e));
import('./feedback.js?v=14').then((m) => m.initFeedback({ reduce })).catch((e) => { console.error('feedback failed', e); root.classList.add('no-fb'); });
