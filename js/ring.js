// 3D carousel of real app screens built with CSS 3D transforms.
// Drag / swipe / arrow keys / buttons to rotate; auto-advances slowly while in view.
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mod = (n, m) => ((n % m) + m) % m;

class Ring {
  constructor(el) {
    this.el = el;
    this.inner = el.querySelector('.ring-in');
    this.items = [...el.querySelectorAll('.ri')];
    this.disc = el.querySelector('.ring-disc');
    this.capN = el.querySelector('.rc b');
    this.capT = el.querySelector('.rc em');
    this.N = this.items.length;
    this.step = 360 / this.N;
    this.angle = 0; this.target = 0; this.vel = 0;
    this.dragging = false; this.hover = false; this.visible = false; this.focus = false;
    this.auto = 0; this.idx = -1; this.last = 0; this.raf = 0; this.R = 300;
    el.style.setProperty('--step', this.step + 'deg');
    this.layout();
    new ResizeObserver(() => this.layout()).observe(el);
    new IntersectionObserver((es) => { this.visible = es[es.length - 1].isIntersecting; this.visible ? this.start() : this.stop(); }, { rootMargin: '80px' }).observe(el);
    this.bind();
    this.draw(true);
  }
  layout() {
    const w = this.el.clientWidth || 500;
    const W = Math.round(Math.max(112, Math.min(176, w * 0.3)));
    const H = Math.round(W / 0.45);
    this.R = Math.round((W + Math.max(20, W * 0.17)) / 2 / Math.tan(Math.PI / this.N));
    this.el.style.setProperty('--w', W + 'px');
    this.el.style.setProperty('--h', H + 'px');
    this.el.style.setProperty('--r', this.R + 'px');
    this.draw(true);
  }
  bind() {
    const el = this.el;
    el.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.rb')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      this.dragging = true; this.moved = 0;
      this.sx = e.clientX; this.sa = this.angle; this.lx = e.clientX; this.lt = performance.now(); this.vel = 0;
      el.classList.add('grab');
      try { el.setPointerCapture(e.pointerId); } catch (_) {}
    });
    el.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.sx;
      this.moved = Math.max(this.moved, Math.abs(dx));
      const now = performance.now();
      const dt = Math.max(1, now - this.lt);
      this.vel = 0.8 * this.vel + 0.2 * ((e.clientX - this.lx) * 0.38 / dt);
      this.lx = e.clientX; this.lt = now;
      this.angle = this.sa + dx * 0.38;
      this.target = this.angle;
      this.draw();
    });
    const up = (e) => {
      if (!this.dragging) return;
      this.dragging = false; el.classList.remove('grab');
      if (this.moved < 6) {
        const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest('.ri');
        if (hit) { this.goTo(this.items.indexOf(hit)); return; }
      }
      this.target = Math.round((this.angle + this.vel * 240) / this.step) * this.step;
      this.auto = 0;
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
        // pause only while the mouse is on a screen itself, so it can be read
    el.addEventListener('pointerover', (e) => { this.hover = e.pointerType === 'mouse' && !!e.target.closest('.ri'); });
    el.addEventListener('pointerleave', () => { this.hover = false; });
    // only keyboard focus pauses; tapping an arrow button must not stop the rotation
    el.addEventListener('focusin', (e) => { this.focus = e.target.matches(':focus-visible'); });
    el.addEventListener('focusout', () => { this.focus = false; });
    el.querySelector('.prev').addEventListener('click', () => this.nudge(+1));
    el.querySelector('.next').addEventListener('click', () => this.nudge(-1));
    el.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { this.nudge(-1); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { this.nudge(+1); e.preventDefault(); }
    });
    el.addEventListener('dragstart', (e) => e.preventDefault());
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { this.stop(); this.start(); } });
  }
  nudge(dir) { this.target = Math.round(this.target / this.step) * this.step + dir * this.step; this.auto = 0; this.start(); }
  goTo(i) {
    // rotate so that item i is in front, taking the shortest way
    const base = Math.round(this.target / this.step);
    const cur = mod(Math.round(-base), this.N);
    let d = i - cur; if (d > this.N / 2) d -= this.N; if (d < -this.N / 2) d += this.N;
    this.target = (base - d) * this.step; this.auto = 0; this.start();
  }
  start() { if (!this.raf && this.visible) { this.last = performance.now(); this.raf = requestAnimationFrame((t) => this.tick(t)); } }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }
  tick(t) {
    const dt = Math.max(0, Math.min(64, t - this.last)); this.last = t;
    if (!this.dragging) {
      const diff = this.target - this.angle;
      if (Math.abs(diff) > 0.02) this.angle += diff * Math.min(1, dt * 0.0075);
      else this.angle = this.target;
    }
    if (!reduce && !this.dragging && !this.hover && !this.focus) {
      this.auto += dt;
      if (this.auto > 2400) { this.target -= this.step; this.auto = 0; }
    }
    this.draw();
    this.raf = this.visible && !document.hidden ? requestAnimationFrame((x) => this.tick(x)) : 0;
  }
  draw(force) {
    const a = this.angle;
    this.inner.style.transform = `translateZ(${-this.R}px) rotateX(-7deg) rotateY(${a}deg)`;
    this.disc.style.setProperty('--a', (-a * 0.6) + 'deg');
    const idx = mod(Math.round(-a / this.step), this.N);
    for (let i = 0; i < this.N; i++) {
      const f = Math.cos(((i * this.step + a) * Math.PI) / 180);
      this.items[i].style.opacity = (0.3 + 0.7 * Math.max(0, f)).toFixed(3);
    }
    if (idx !== this.idx || force) {
      this.items.forEach((it, i) => it.classList.toggle('on', i === idx));
      this.idx = idx;
      this.capN.textContent = String(idx + 1).padStart(2, '0');
      this.capT.textContent = this.items[idx].querySelector('figcaption').textContent;
    }
  }
}
export function initRings() { document.querySelectorAll('.ring').forEach((r) => new Ring(r)); }
