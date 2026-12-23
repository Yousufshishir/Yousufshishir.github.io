// Light letter animation for the names: brand, nav links, hero name, section titles,
// project names, release names, profile headline and the contact headline.
// Pure addition: it only wraps letters of existing text; the text itself never changes.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function initNames() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const hosts = [];
  const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;

  // wrap every character of the direct text nodes of el; returns how many letters were made
  const wrapLetters = (el) => {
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
    return k;
  };
  const split = (el, kind) => {
    if (el.dataset.nl) return; el.dataset.nl = kind;
    const full = el.textContent.replace(/\s+/g, ' ').trim();
    el._n = wrapLetters(el);
    const sr = document.createElement('span'); sr.className = 'nl-sr'; sr.textContent = full; el.prepend(sr);
    hosts.push(el);
  };

  // smooth pointer wave: letters close to the cursor rise a little, only the nearest one or two turn orange
  const wave = (el) => {
    if (!fine || el._w) return; el._w = 1;
    const ls = $$('.nl, .ch', el);
    el.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      ls.forEach((l) => {
        const r = l.getBoundingClientRect(), R = Math.max(54, r.height * 1.25);
        const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
        const k = Math.max(0, 1 - d / R), s = k * k * (3 - 2 * k);
        l.style.translate = s > 0.03 ? `0 ${(-s * 7).toFixed(2)}%` : '';
        l.style.color = k > 0.62 ? 'var(--acc)' : '';
      });
    });
    el.addEventListener('pointerleave', () => ls.forEach((l) => { l.style.translate = ''; l.style.color = ''; }));
  };

  const brand = $('.brand-t'), navA = $$('.nav-links a:not(.nav-cv)');
  const decoded = $$('.sh h2, .pj-title');           // these already decode themselves on entry (main.js)
  const plain = $$('.rel h3, .mail .m-a, .mail .m-b');
  const hero = $('h1.name'), pf = $('.pf-head');
  [brand, ...navA].filter(Boolean).forEach((e) => split(e, 'ui'));
  plain.forEach((e) => split(e, 'big'));
  if (pf) {                                          // profile headline is already split into words: add letters inside them
    $$('.w i', pf).forEach(wrapLetters);
    pf.dataset.nl = 'big'; pf.classList.add('nl-in', 'nl-done'); hosts.push(pf);
  }
  document.documentElement.classList.add('names-on');
  hosts.forEach(wave); if (hero) wave(hero);

  // section and project titles: one span per letter (after the decode), each keeping its slice of the shine
  const fit = (h) => $$('.nl', h).forEach((l) => { l.style.setProperty('--x', l.offsetLeft); l.style.setProperty('--w', h.offsetWidth); });
  const hio = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return; hio.unobserve(e.target);
    setTimeout(() => {
      const h = e.target; h.setAttribute('aria-label', h.textContent.trim());
      wrapLetters(h); h.classList.add('gl'); fit(h);
      document.fonts.ready.then(() => fit(h));
      new ResizeObserver(() => fit(h)).observe(h);
    }, 1300);
  }), { threshold: 0.6 });
  decoded.forEach((h) => hio.observe(h));

  // other big titles: letters rise in one after another when they scroll into view
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return; io.unobserve(e.target);
    e.target.classList.add('nl-in');
    setTimeout(() => e.target.classList.add('nl-done'), 400 + (e.target._n || 0) * 40 + 500);
  }), { threshold: 0.4 });
  plain.forEach((h) => io.observe(h));
  setTimeout(() => plain.forEach((h) => !h.classList.contains('nl-in') && getComputedStyle(h).opacity === '0' && h.classList.add('nl-in', 'nl-done')), 6000);

  // brand + nav: one gentle wave after the page has loaded
  setTimeout(() => [brand, ...navA].filter(Boolean).forEach((e, n) => setTimeout(() => e.classList.add('nl-sweep'), n * 90)), 1500);

  // hero name: ripple through its letters (they have their own hop-in animation)
  const heroRipple = () => $$('.ch', hero).forEach((l, i) => setTimeout(() => { l.style.translate = '0 -9%'; l.style.color = 'var(--acc)'; setTimeout(() => { l.style.translate = ''; l.style.color = ''; }, 280); }, i * 60));

  // every few seconds a soft ripple runs through one title that is on screen
  const inView = (h) => { const r = h.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
  const tick = () => {
    if (!document.hidden) {
      const v = hosts.filter((h) => inView(h) && (h.dataset.nl === 'ui' || h.classList.contains('nl-done')));
      if (hero && inView(hero)) v.push(hero);
      if (v.length) {
        const h = v[(Math.random() * v.length) | 0];
        if (h === hero) heroRipple(); else { h.classList.remove('nl-sweep'); void h.offsetWidth; h.classList.add('nl-sweep'); }
      }
    }
    setTimeout(tick, 15000 + Math.random() * 9000);
  };
  setTimeout(tick, 12000);
}
