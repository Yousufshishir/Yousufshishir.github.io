// Light letter animation for the names (brand, nav links, section titles).
// Pure addition: it only wraps letters of existing text; the text itself never changes.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function initNames() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  const hosts = [];

  const split = (el, kind) => {
    if (el.dataset.nl) return; el.dataset.nl = kind;
    const full = el.textContent.replace(/\s+/g, ' ').trim();
    let k = 0;
    [...el.childNodes].forEach((nd) => {
      if (nd.nodeType !== 3 || !nd.textContent.trim()) return;
      const frag = document.createDocumentFragment();
      nd.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.append(' '); return; }
        const w = document.createElement('span'); w.className = 'nw'; w.setAttribute('aria-hidden', 'true');
        [...part].forEach((c) => { const l = document.createElement('span'); l.className = 'nl'; l.style.setProperty('--i', k++); l.textContent = c; w.append(l); });
        frag.append(w);
      });
      nd.replaceWith(frag);
    });
    const sr = document.createElement('span'); sr.className = 'nl-sr'; sr.textContent = full; el.prepend(sr);
    el._n = k; hosts.push(el);
  };

  // pointer "wave": letters near the cursor lift a little
  const wave = (el) => {
    const ls = $$('.nl', el);
    el.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      ls.forEach((l) => {
        const r = l.getBoundingClientRect(), d = Math.hypot(e.clientX - (r.left + r.width / 2), (e.clientY - (r.top + r.height / 2)) * 0.5);
        const k = Math.max(0, 1 - d / 110);
        l.style.transform = k > 0.02 ? `translateY(${(-k * 9).toFixed(1)}%)` : '';
        l.style.color = k > 0.45 ? 'var(--acc)' : '';
      });
    });
    el.addEventListener('pointerleave', () => ls.forEach((l) => { l.style.transform = ''; l.style.color = ''; }));
  };

  const brand = $('.brand-t'), navA = $$('.nav-links a:not(.nav-cv)'), heads = $$('.sh h2');
  [brand, ...navA].filter(Boolean).forEach((e) => split(e, 'ui'));
  document.documentElement.classList.add('names-on');
  if (fine) hosts.forEach(wave);

  // section titles already decode themselves on entry (main.js), so they are split only after that has finished
  const hio = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return; hio.unobserve(e.target);
    setTimeout(() => { const h = e.target; split(h, 'big'); h.classList.add('nl-in', 'nl-done'); if (fine) wave(h); }, 1300);
  }), { threshold: 0.6 });
  heads.forEach((h) => hio.observe(h));

  // big titles: letters rise in one after another when the title scrolls into view
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return; io.unobserve(e.target);
    e.target.classList.add('nl-in');
    setTimeout(() => e.target.classList.add('nl-done'), 400 + (e.target._n || 0) * 40 + 500);
  }), { threshold: 0.4 });
  hosts.filter((h) => h.dataset.nl === 'big').forEach((h) => io.observe(h));
  setTimeout(() => hosts.forEach((h) => h.dataset.nl === 'big' && !h.classList.contains('nl-in') && getComputedStyle(h).opacity === '0' && h.classList.add('nl-in', 'nl-done')), 6000);

  // brand + nav: one gentle wave after the page has loaded
  setTimeout(() => [brand, ...navA].filter(Boolean).forEach((e, n) => setTimeout(() => e.classList.add('nl-sweep'), n * 90)), 1500);

  // every few seconds a soft ripple runs through one title that is on screen
  const vis = () => hosts.filter((h) => { const r = h.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && (h.dataset.nl === 'ui' || h.classList.contains('nl-done')); });
  const tick = () => {
    if (!document.hidden) { const v = vis(); if (v.length) { const h = v[(Math.random() * v.length) | 0]; h.classList.remove('nl-sweep'); void h.offsetWidth; h.classList.add('nl-sweep'); } }
    setTimeout(tick, 4500 + Math.random() * 3000);
  };
  setTimeout(tick, 5000);
}
