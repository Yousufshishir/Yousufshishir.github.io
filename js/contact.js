// Contact: anonymous message form. Delivered to the owner's inbox through splitforms,
// with Web3Forms as an automatic backup if splitforms fails.
// plus a "Mail me" button. The address is assembled here, not written in the page markup.
const TO = atob('eW91c3VmYmluc2hhaGluMUBnbWFpbC5jb20=');   // used only by the "Mail me" button
const SPLIT_KEY = '51b3cc53fe7a49d8a17e97df170e189f';      // splitforms access key (public by design)
const KEY = 'f9fa8355-6e45-4d39-9e69-13fd904e371c';        // Web3Forms access key (public by design; messages go to the owner's inbox)

// ---------- typing reaction: oscilloscope trace + glyph packets flying to the INBOX ----------
function typingFx(form) {
  const ta = form.message, tx = form.querySelector('.tx'), box = form.querySelector('.tx-b');
  const cv = document.getElementById('scope'), fld = form.querySelector('.fld.msg');
  const sec = document.getElementById('contact'), opt = form.querySelector('.c-opt');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ACC = '#f2561d', INK = '#1b2026', MUTE = 'rgba(27,32,38,.35)';

  // --- scope (canvas) ---
  const ctx = cv.getContext('2d');
  let W = 0, H = 0, buf = [], col = [], energy = 0, sign = 1, mode = 0, raf = 0, visible = true, idle = 0;
  const draw = (t = 0) => {
    ctx.clearRect(0, 0, W, H);
    ctx.font = '500 9px "IBM Plex Mono", monospace'; ctx.fillStyle = MUTE; ctx.fillText('SIGNAL', 8, 12);
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(27,32,38,.16)'; ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke();
    ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
    for (let i = 1; i < buf.length; i++) {
      ctx.strokeStyle = col[i] ? INK : ACC;
      ctx.beginPath(); ctx.moveTo((i - 1) * 2, H / 2 - buf[i - 1] * (H / 2 - 4)); ctx.lineTo(i * 2, H / 2 - buf[i] * (H / 2 - 4)); ctx.stroke();
    }
    const y = H / 2 - (buf[buf.length - 1] || 0) * (H / 2 - 4);                       // the "head" of the trace
    ctx.fillStyle = mode ? INK : ACC; ctx.beginPath(); ctx.arc(Math.min(W - 3, (buf.length - 1) * 2), y, 2.6 + Math.min(energy, 1.5) * 1.6, 0, 6.3); ctx.fill();
  };
  const size = () => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    W = cv.clientWidth; H = cv.clientHeight; if (!W || !H) return;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buf = new Array(Math.ceil(W / 2) + 1).fill(0); col = new Array(buf.length).fill(0); draw();
  };
  const step = (t) => {
    raf = 0;
    energy *= 0.9;
    const wob = Math.sin(t / 34) * energy * 0.9 * sign + (Math.random() - 0.5) * (0.05 + energy * 0.25);
    buf.push(Math.max(-1, Math.min(1, wob))); col.push(mode); buf.shift(); col.shift(); draw(t);
    idle = energy < 0.02 ? idle + 1 : 0;
    if (idle < buf.length && visible) raf = requestAnimationFrame(step);
  };
  const kick = () => { idle = 0; if (!raf && visible && !reduce) raf = requestAnimationFrame(step); };
  new ResizeObserver(size).observe(cv); size();
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; if (visible && energy > 0.02) kick(); }).observe(cv);

  // --- glyph packets travelling along the dashed line to the INBOX ---
  let live = 0, lastTick = 0;
  const bump = () => {
    const n = performance.now(); if (!box || n - lastTick < 90) return; lastTick = n;
    box.classList.remove('tick'); void box.offsetWidth; box.classList.add('tick');
    if (box.offsetParent && box.querySelectorAll('.rip').length < 4 && !reduce) {
      const r = document.createElement('i'); r.className = 'rip'; box.appendChild(r); setTimeout(() => r.remove(), 750);
    }
  };
  const packet = (ch, del) => {
    if (reduce || live > 16 || !tx) return;
    const reach = tx.clientWidth - (box && box.offsetParent ? box.offsetWidth + 14 : 10);
    if (reach < 24) return;
    const el = document.createElement('i'); el.className = 'kp' + (del ? ' del' : '');
    el.textContent = del ? '×' : (ch === ' ' ? '·' : ch === '\n' ? '↵' : ch || '•'); tx.appendChild(el); live++;
    const a = del ? [{ transform: `translate(${reach}px,-50%) scale(.6)`, opacity: .15 }, { transform: 'translate(0,-50%) scale(1.1)', opacity: 1 }]
                  : [{ transform: 'translate(0,-50%) scale(1.15)', opacity: 1 }, { transform: `translate(${reach}px,-50%) scale(.55)`, opacity: .2 }];
    el.animate(a, { duration: 420 + Math.random() * 180, easing: 'cubic-bezier(.3,.7,.3,1)' }).onfinish = () => { el.remove(); live--; if (!del) bump(); };
  };

  // --- section-wide state: transmitting label, progress line under the headline, bigger brackets, faster pulse ---
  let idleT = 0;
  const setLive = (on) => { sec.classList.toggle('typing', on); if (opt) opt.textContent = on ? '● transmitting' : 'anonymous'; };
  const progress = () => sec.style.setProperty('--p', (1 - Math.exp(-ta.value.length / 140)).toFixed(3));
  // --- small global reactions ---
  let hitT = 0;
  const hit = () => {
    fld.classList.add('hit'); clearTimeout(hitT); hitT = setTimeout(() => fld.classList.remove('hit'), 120);
  };

  ta.addEventListener('input', (e) => {
    const type = e.inputType || '', del = type.startsWith('delete');
    sign = del ? -1 : 1; mode = del ? 1 : 0; energy = Math.min(1.7, energy + (del ? 0.7 : 1)); kick(); hit();
    progress(); setLive(true); clearTimeout(idleT); idleT = setTimeout(() => setLive(false), 2600);
    if (type === 'insertFromPaste' || type === 'insertFromDrop') {
      [...ta.value.slice(-8)].forEach((c, i) => setTimeout(() => packet(c, false), i * 45));
    } else packet(e.data, del);
  });

  return {
    burst(text) {                       // on send: the whole message streams out, the headline line flashes green
      sign = 1; mode = 0; energy = 1.7; kick(); hit(); setLive(true); clearTimeout(idleT);
      sec.classList.add('sent'); setTimeout(() => { sec.classList.remove('sent'); sec.style.setProperty('--p', 0); setLive(false); }, 1700);
      [...text.replace(/\s+/g, ' ').slice(0, 14)].forEach((c, i) => setTimeout(() => packet(c, false), i * 55));
    },
  };
}

export function initContact() {
  const mailMe = document.getElementById('mailMe');
  if (mailMe) mailMe.addEventListener('click', () => {
    const su = encodeURIComponent('Hello from your portfolio');
    const phone = /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent);
    if (phone) { location.href = `mailto:${TO}?subject=${su}`; return; }          // opens the Gmail / mail app
    // desktop: open a Gmail compose window in a new tab, the portfolio stays where it is
    window.open(`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(TO)}&su=${su}`, '_blank', 'noopener');
  });

  const form = document.getElementById('cform');
  if (!form) return;
  const stat = document.getElementById('cStat');
  const send = document.getElementById('cSend');
  const count = document.getElementById('cCount'), meter = document.getElementById('cMeter');
  const fx = typingFx(form);
  const say = (t, kind) => { stat.textContent = t; stat.dataset.k = kind || ''; };

  form.message.addEventListener('input', () => {
    const n = form.message.value.length;
    count.textContent = `${n}/1500`; meter.style.transform = `scaleX(${Math.min(1, n / 1500)})`;
    form.classList.toggle('typing', n > 0);
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const message = form.message.value.trim();
    if (form._honey.value) { say('Thanks!', 'ok'); return; }           // bot
    if (!message) return say('Please write a message first.', 'err');
    try { if (Date.now() - (+localStorage.getItem('ys_sent') || 0) < 30000) return say('Please wait a few seconds before sending another message.', 'err'); } catch (_) {}

    send.disabled = true; form.classList.add('sending'); say('Sending…');
    fx.burst(message);
    form.reset(); count.textContent = '0/1500'; meter.style.transform = ''; form.classList.remove('typing');   // box clears right away
    const t0 = Date.now();
    const slow = setTimeout(() => say('Still sending, the mail service is slow…'), 7000);
    // One POST with its own timeout. Returns normally only when the service says it accepted the message.
    const post = async (url, body, ms) => {
      const ctl = new AbortController(), kill = setTimeout(() => ctl.abort(), ms);
      try {
        const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body), signal: ctl.signal });
        const raw = await r.text(); let j = {}; try { j = JSON.parse(raw); } catch (_) {}
        console.info('[contact]', new URL(url).host, r.status, raw.slice(0, 200));
        if (!r.ok || String(j.success) === 'false') throw new Error(j.message || ('HTTP ' + r.status));
      } catch (e) { throw ctl.signal.aborted ? new Error('no reply (timeout)') : e; }
      finally { clearTimeout(kill); }
    };
    try {
      try {
        // 1) splitforms: 500 free per month, messages are also kept in its dashboard
        await post('https://splitforms.com/api/submit',
          { access_key: SPLIT_KEY, subject: 'Anonymous message from your portfolio', name: 'Portfolio visitor', message, botcheck: '' }, 12000);
      } catch (e1) {
        // 2) Web3Forms as the backup (250 per month)
        console.warn('[contact] splitforms failed, using Web3Forms:', e1);
        await post('https://api.web3forms.com/submit',
          { access_key: KEY, subject: 'Anonymous message from your portfolio', from_name: 'Portfolio visitor', message }, 15000);
      }
      try { localStorage.setItem('ys_sent', String(Date.now())); } catch (_) {}
      await new Promise((ok) => setTimeout(ok, Math.max(0, 900 - (Date.now() - t0))));   // let the packet reach the inbox
      say('Delivered. Thank you for the message!', 'ok');
      form.classList.add('done'); setTimeout(() => form.classList.remove('done'), 2600);
    } catch (err) {
      console.warn('[contact] failed:', err);
      form.message.value = message; form.classList.add('typing'); form.message.dispatchEvent(new Event('input'));   // give the text back
      const why = String(err.message || err).replace(/<[^>]*>/g, '').replace(/[.\s]+$/, '').slice(0, 140);
      say(`Could not send: ${why}. Please use the “Mail me” button instead.`, 'err');
    } finally { clearTimeout(slow); send.disabled = false; form.classList.remove('sending'); }
  });
}
