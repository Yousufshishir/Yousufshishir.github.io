// Extra motion layer. Purely additive: it injects its own elements and never edits existing content.
// Everything is skipped for prefers-reduced-motion.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
const ACC = '247,145,92';

export function initFx() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const root = document.documentElement;
  root.classList.add('fx');
  const mk = (tag, cls, parent = document.body, first = false) => {
    const e = document.createElement(tag); e.className = cls; e.setAttribute('aria-hidden', 'true');
    first ? parent.prepend(e) : parent.append(e); return e;
  };
  let tabOn = true;
  document.addEventListener('visibilitychange', () => { tabOn = !document.hidden; });

  // ---------- 1. registration-mark grid that wakes up (pointer glow + travelling wave) ----------
  {
    const cv = mk('canvas', 'fx-grid', document.body, true), g = cv.getContext('2d');
    let W = 0, H = 0, dpr = 1, mx = -999, my = -999, tmx = -999, tmy = -999, last = 0, hot = 0;
    const size = () => { dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; };
    size(); addEventListener('resize', size);
    if (fine) addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { tmx = e.clientX; tmy = e.clientY; hot = 1; } }, { passive: true });
    document.addEventListener('pointerleave', () => { tmx = tmy = -999; });
    const STEP = 120;
    (function frame(t) {
      requestAnimationFrame(frame);
      if (!tabOn || t - last < 33) return; last = t;
      mx += (tmx - mx) * 0.2; my += (tmy - my) * 0.2;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      const sy = scrollY, band = ((t % 11000) / 11000) * (W * 0.6 + H * 0.8 + 700) - 350;
      const i0 = 0, i1 = Math.ceil(W / STEP) + 1, j0 = Math.floor(sy / STEP), j1 = Math.ceil((sy + H) / STEP) + 1;
      g.lineCap = 'butt';
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = i * STEP - 0.5, y = j * STEP - 0.5 - sy;
        const d = Math.hypot(x - mx, y - my), near = d < 280 ? 1 - d / 280 : 0;
        const wv = Math.exp(-Math.pow((x * 0.6 + y * 0.8) - band, 2) / (2 * 110 * 110));
        const a = Math.max(near * near, wv * (fine ? 0.9 : 0.55));
        const arm = 3 + a * 11;
        g.strokeStyle = a > 0.04 ? `rgba(${ACC},${0.18 + a * 0.8})` : 'rgba(27,32,38,.18)';
        g.lineWidth = a > 0.4 ? 1.6 : 1;
        g.beginPath(); g.moveTo(x - arm, y); g.lineTo(x + arm, y); g.moveTo(x, y - arm); g.lineTo(x, y + arm); g.stroke();
        if (a > 0.5) { g.beginPath(); g.arc(x, y, 3 + a * 5, 0, 6.2832); g.stroke(); }
      }
    })(0);
  }

  // ---------- 2. plotter-pen ink trail + tap sonar rings ----------
  {
    const cv = mk('canvas', 'fx-pen'), g = cv.getContext('2d');
    let W = 0, H = 0, dpr = 1, run = 0;
    const pts = [], rings = [];
    const size = () => { dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; };
    size(); addEventListener('resize', size);
    const kick = () => { if (!run) run = requestAnimationFrame(draw); };
    if (fine) addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const p = pts[pts.length - 1];
      if (!p || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 3) { pts.push({ x: e.clientX, y: e.clientY, t: performance.now() }); if (pts.length > 40) pts.shift(); }
      kick();
    }, { passive: true });
    addEventListener('pointerdown', (e) => { rings.push({ x: e.clientX, y: e.clientY, t: performance.now(), r: Math.random() * 6.28 }); kick(); }, { passive: true });
    function draw(now) {
      run = 0; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      while (pts.length && now - pts[0].t > 650) pts.shift();
      if (pts.length > 1) {
        g.lineCap = 'round'; g.lineJoin = 'round';
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i], life = 1 - (now - b.t) / 650;
          if (life <= 0) continue;
          g.strokeStyle = `rgba(${ACC},${life * 0.85})`; g.lineWidth = 0.8 + life * 2.2;
          g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
        }
        const h = pts[pts.length - 1];
        if (now - h.t < 650) { g.fillStyle = `rgba(${ACC},.95)`; g.beginPath(); g.arc(h.x, h.y, 2.6, 0, 6.2832); g.fill(); }
      }
      for (let k = rings.length - 1; k >= 0; k--) {
        const r = rings[k], p = (now - r.t) / 750;
        if (p >= 1) { rings.splice(k, 1); continue; }
        const e = 1 - Math.pow(1 - p, 3), rad = 6 + e * 64, al = 1 - p;
        g.strokeStyle = `rgba(${ACC},${al})`; g.lineWidth = 1.6; g.beginPath(); g.arc(r.x, r.y, rad, 0, 6.2832); g.stroke();
        g.lineWidth = 1.2;
        for (let n = 0; n < 8; n++) {
          const an = r.r + n * 0.7854 + p * 0.9, i1 = rad + 4, i2 = rad + 4 + 8 * (1 - p);
          g.beginPath(); g.moveTo(r.x + Math.cos(an) * i1, r.y + Math.sin(an) * i1); g.lineTo(r.x + Math.cos(an) * i2, r.y + Math.sin(an) * i2); g.stroke();
        }
        g.strokeStyle = `rgba(${ACC},${al * 0.5})`; g.beginPath(); g.arc(r.x, r.y, rad * 0.55, 0, 6.2832); g.stroke();
      }
      if (pts.length || rings.length) run = requestAnimationFrame(draw);
    }
  }

  // ---------- 3. signal trace down the left edge (follows scroll, lights a node per sheet) ----------
  {
    const tr = mk('div', 'fx-trace'), fill = mk('i', 'tr-f', tr), head = mk('i', 'tr-h', tr);
    const ids = ['cover', 'profile', 'components', 'projects', 'releases', 'contact'];
    const nodes = ids.map(() => mk('b', 'tr-n', tr));
    let th = 0, ticking = false;
    const place = () => {
      th = tr.clientHeight; const full = document.documentElement.scrollHeight - innerHeight;
      ids.forEach((id, i) => { const el = document.getElementById(id); if (!el) return; const y = Math.min(full, Math.max(0, el.offsetTop - innerHeight * 0.45)); nodes[i].dataset.at = full > 0 ? y / full : 0; nodes[i].style.top = (full > 0 ? (y / full) * 100 : 0) + '%'; });
      upd();
    };
    const upd = () => {
      ticking = false; const full = document.documentElement.scrollHeight - innerHeight, p = full > 0 ? Math.min(1, Math.max(0, scrollY / full)) : 0;
      fill.style.transform = `scaleY(${p})`; head.style.transform = `translateY(${p * th}px)`;
      nodes.forEach((n) => { const on = p + 0.002 >= +n.dataset.at; if (on !== n.classList.contains('on')) { n.classList.toggle('on', on); if (on) { n.classList.remove('ping'); void n.offsetWidth; n.classList.add('ping'); } } });
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(upd); } }, { passive: true });
    addEventListener('resize', place); addEventListener('load', place);
    new ResizeObserver(place).observe(document.body);
    place();
  }

  // ---------- 4. section titles: decode in + a dimension line that measures the sheet ----------
  {
    const G = 'ABCDEFGHKLMNOPRSTUVXZ0123456789#/<>';
    const decode = (el, ms, delay) => {
      const txt = el.dataset.txt || (el.dataset.txt = el.textContent), w = el.offsetWidth;
      el.style.display = 'inline-block'; el.style.minWidth = w + 'px'; el.style.whiteSpace = 'nowrap';
      setTimeout(() => {
        const t0 = performance.now();
        (function s(now) {
          const p = Math.min(1, (now - t0) / ms); let out = '';
          for (let i = 0; i < txt.length; i++) out += txt[i] === ' ' || i < txt.length * p * 1.15 ? txt[i] : G[(Math.random() * G.length) | 0];
          el.textContent = out;
          if (p < 1) requestAnimationFrame(s); else { el.textContent = txt; el.style.minWidth = ''; el.style.whiteSpace = ''; el.style.display = ''; }
        })(t0);
      }, delay);
    };
    $$('.sh').forEach((sh) => {
      const dim = mk('i', 'fx-dim', sh); dim.innerHTML = '<u></u><em>0000</em>';
      const io = new IntersectionObserver((es) => es.forEach((e) => {
        if (!e.isIntersecting) return; io.disconnect();
        sh.classList.add('fx-in');
        const lab = $('em', dim), to = Math.round(sh.offsetWidth), t0 = performance.now() + 250;
        (function s(now) { const p = Math.min(1, Math.max(0, (now - t0) / 1100)); lab.textContent = 'W ' + String(Math.round(to * (1 - Math.pow(1 - p, 3)))).padStart(4, '0'); if (p < 1) requestAnimationFrame(s); })(performance.now());
        const h2 = $('h2', sh), m = $('.sh-m', sh);
        if (h2) decode(h2, 650, 120);
        if (m) decode(m, 700, 380);
      }), { threshold: 0.5 });
      io.observe(sh);
    });
  }

  // ---------- 5. cards: laser scan + growing corner brackets, once on entry ----------
  {
    const hosts = [...$$('.rel'), ...$$('.proj-info'), ...$$('.bom-list'), ...$$('.stats')];
    hosts.forEach((h) => {
      if (getComputedStyle(h).position === 'static') h.classList.add('fx-host');
      const sc = mk('i', 'fx-scan', h); sc.innerHTML = '<s></s>';
      ['tl', 'tr', 'bl', 'br'].forEach((c) => mk('b', 'fx-cb ' + c, h));
      const io = new IntersectionObserver((es) => es.forEach((e) => {
        if (!e.isIntersecting) return; io.disconnect();
        h.style.setProperty('--fh', h.offsetHeight + 'px'); h.classList.add('fx-on'); setTimeout(() => h.classList.remove('fx-on'), 2200);
      }), { threshold: 0.25 });
      io.observe(h);
    });
  }

  // ---------- 6. nav links scramble on hover ----------
  if (fine) {
    const G = 'ABCDEFGHKLMNOPRSTUVXZ';
    $$('.nav-links a').forEach((a) => {
      const tn = [...a.childNodes].reverse().find((n) => n.nodeType === 3 && n.textContent.trim()); if (!tn) return;
      const txt = tn.textContent; let busy = false;
      a.addEventListener('pointerenter', () => {
        if (busy) return; busy = true; const t0 = performance.now();
        (function s(now) {
          const p = Math.min(1, (now - t0) / 380); let out = '';
          for (let i = 0; i < txt.length; i++) out += txt[i] === ' ' || i < txt.length * p ? txt[i] : G[(Math.random() * G.length) | 0];
          tn.textContent = out; if (p < 1) requestAnimationFrame(s); else { tn.textContent = txt; busy = false; }
        })(t0);
      });
    });
  }

  // ---------- 7. a faint scan line crosses the page now and then ----------
  {
    const sw = mk('div', 'fx-sweep');
    const go = () => { if (tabOn) { sw.classList.remove('run'); void sw.offsetWidth; sw.classList.add('run'); } setTimeout(go, 13000 + Math.random() * 6000); };
    setTimeout(go, 6000);
  }
}
