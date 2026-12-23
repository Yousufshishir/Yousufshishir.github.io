// Screens orbiting the portrait. Pure DOM transforms: no WebGL needed.
export function initOrbit({ stage, orbit, portrait, ringSvg, e1, e2, dot, capEl, data, reduce }) {
  const apps = [['cp', 'CityPulse', [1, 7]], ['dh', 'Dainik Hisab', [1, 5]], ['se', 'Street Eye', [2, 7]]];
  const items = [];
  const max = Math.max(...apps.map((a) => a[2].length));
  for (let k = 0; k < max; k++) for (const [f, name, list] of apps) if (list[k] != null) items.push({ f, name, n: list[k], tech: data[f]?.tech || '' });
  const N = items.length;
  const back = orbit; back.classList.add('orbit-b');
  const frontL = document.createElement('div'); frontL.className = 'orbit orbit-f'; frontL.setAttribute('aria-hidden', 'true');
  portrait.after(frontL);
  items.forEach((it, i) => {
    const el = document.createElement('div');
    el.className = 'orb';
    el.innerHTML = `<span class="orb-f"><img src="assets/shots/${it.f}/${String(it.n).padStart(2, '0')}.jpg" alt="" loading="eager" decoding="async" draggable="false"></span><b>${it.name}</b>`;
    orbit.appendChild(el);
    it.el = el; it.fr = false; it.base = (i / N) * Math.PI * 2; it.ph = Math.random() * 6.28;
  });

  let W = 0, H = 0, cw = 90, rx = 200, ry = 70, cx = 0, cy = 0;
  const size = () => {
    W = stage.clientWidth; H = stage.clientHeight;
    const compact = innerWidth <= 980;
    cw = compact ? Math.max(42, Math.min(84, W * 0.15)) : Math.max(56, Math.min(112, H * 0.135));
    rx = W * 0.5 - cw * 0.5 - (innerWidth < 1280 ? 22 : 4);
    ry = Math.min(H * (compact ? 0.09 : 0.12), 130);
    cx = W / 2; cy = compact ? H - ry - cw * 1.2 - 14 : H * 0.59;
    stage.style.setProperty('--cw', cw + 'px');
    ringSvg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    for (const [e, k] of [[e1, 1], [e2, 1.16]]) { e.setAttribute('cx', cx); e.setAttribute('cy', cy); e.setAttribute('rx', rx * (k === 1 ? 1 : 0.86)); e.setAttribute('ry', ry * (k === 1 ? 1 : 0.86)); }
  };
  size(); addEventListener('resize', size);

  let ang = 0, vel = reduce ? 0 : 0.16, drag = false, lx = 0, hov = false, px = 0, py = 0, tx = 0, ty = 0, front = -1, vis = true, last = performance.now();
  const base = () => (reduce ? 0 : 0.16);
  stage.addEventListener('pointerdown', (e) => { if (e.target.closest('a,button')) return; drag = true; lx = e.clientX; stage.setPointerCapture?.(e.pointerId); stage.classList.add('grab'); });
  stage.addEventListener('pointermove', (e) => {
    const r = stage.getBoundingClientRect();
    tx = ((e.clientX - r.left) / r.width - 0.5) * 2; ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
    if (drag) { const dx = e.clientX - lx; lx = e.clientX; ang += dx * 0.006; vel = dx * 0.006 * 60; }
  });
  const end = () => { drag = false; stage.classList.remove('grab'); };
  stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
  stage.addEventListener('pointerenter', () => (hov = true));
  stage.addEventListener('pointerleave', () => { hov = false; tx = ty = 0; });
  new IntersectionObserver((es) => { vis = es[es.length - 1].isIntersecting; }).observe(stage);

  function frame(now) {
    requestAnimationFrame(frame);
    if (!vis) { last = now; return; }
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    if (!drag) { const target = hov ? base() * 0.35 : base(); vel += (target - vel) * Math.min(1, dt * 2.2); ang += vel * dt; }
    px += (tx - px) * Math.min(1, dt * 5); py += (ty - py) * Math.min(1, dt * 5);
    const t = now / 1000; let best = -2, bi = 0;
    for (let i = 0; i < N; i++) {
      const it = items[i], a = it.base + ang, c = Math.cos(a), s = Math.sin(a);
      if (s > best) { best = s; bi = i; }
      const k = (s + 1) / 2;                       // 0 back .. 1 front
      const sc = 0.7 + 0.38 * k;
      const x = cx + c * rx + px * 14 * (k - 0.4);
      const y = cy + s * ry * (1 + py * 0.15) + Math.sin(t * 1.3 + it.ph) * 5 - py * 10;
      it.el.style.transform = `translate3d(${x - cw / 2}px,${y - cw * 1.1}px,0) scale(${sc}) rotateY(${-c * 24}deg)`;
      const fr = s > 0.04; if (fr !== it.fr) { it.fr = fr; (fr ? frontL : back).appendChild(it.el); }
      it.el.style.opacity = (0.5 + 0.5 * k).toFixed(2);
      it.el.style.filter = fr ? 'none' : 'saturate(.8)';
    }
    if (bi !== front) { front = bi; items.forEach((it, i) => it.el.classList.toggle('on', i === bi)); capEl.textContent = `${items[bi].name} · ${items[bi].tech}`; }
    portrait.style.transform = `translate3d(${-px * 10}px,${-py * 6}px,0)`;
    const da = -ang * 0.9 - 0.6, dc = Math.cos(da), ds = Math.sin(da);
    dot.style.transform = `translate3d(${cx + dc * rx * 0.86 - 5}px,${cy + ds * ry * 0.86 - 5}px,0)`;
    const dfr = ds > 0; if (dfr !== dot._fr) { dot._fr = dfr; (dfr ? frontL : back).appendChild(dot); }
  }
  requestAnimationFrame(frame);
}
