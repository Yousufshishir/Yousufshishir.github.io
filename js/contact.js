// Contact form: delivers to the owner's inbox through FormSubmit (no server needed).
// First ever submission: FormSubmit emails the owner an activation link, click it once.
export function initContact() {
  const form = document.getElementById('cform');
  if (!form) return;
  const to = atob('eW91c3VmYmluc2hhaGluMUBnbWFpbC5jb20=');   // not written in the page markup
  const stat = document.getElementById('cStat');
  const send = document.getElementById('cSend');
  const alt = document.getElementById('cMailApp');
  const say = (t, kind) => { stat.textContent = t; stat.dataset.k = kind || ''; };
  const vals = () => ({ name: form.name.value.trim(), email: form.email.value.trim(), message: form.message.value.trim() });
  const okEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

  const count = document.getElementById('cCount'), meter = document.getElementById('cMeter');
  form.message.addEventListener('input', () => {
    const n = form.message.value.length;
    count.textContent = `${n}/1500`; meter.style.transform = `scaleX(${Math.min(1, n / 1500)})`;
    form.classList.toggle('typing', n > 0);
  });

  alt.addEventListener('click', () => {
    const v = vals();
    const who = v.name || v.email ? `\n\n— ${v.name}${v.email ? ' (' + v.email + ')' : ''}` : '';
    location.href = `mailto:${to}?subject=${encodeURIComponent('Portfolio message' + (v.name ? ' from ' + v.name : ''))}&body=${encodeURIComponent(v.message + who)}`;
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = vals();
    if (form._honey.value) { say('Thanks!', 'ok'); return; }           // bot
    if (!v.message) return say('Please write a message first.', 'err');
    if (v.email && !okEmail(v.email)) return say('That email looks wrong. Fix it or leave it empty.', 'err');
    try { if (Date.now() - (+localStorage.getItem('ys_sent') || 0) < 30000) return say('Please wait a few seconds before sending another message.', 'err'); } catch (_) {}

    send.disabled = true; form.classList.add('sending'); say('Sending…');
    const t0 = Date.now();
    try {
      const body = { name: v.name || 'Anonymous', message: v.message, _subject: `Portfolio message from ${v.name || 'Anonymous'}`, _template: 'table', _captcha: 'false' };
      if (v.email) body.email = v.email;
      const r = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(to)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || String(j.success) === 'false') throw new Error(j.message || r.status);
      try { localStorage.setItem('ys_sent', String(Date.now())); } catch (_) {}
      await new Promise((ok) => setTimeout(ok, Math.max(0, 900 - (Date.now() - t0))));   // let the packet reach the inbox
      form.reset(); count.textContent = '0/1500'; meter.style.transform = ''; form.classList.remove('typing');
      say(v.email ? 'Delivered. Thank you, I will reply to your email.' : 'Delivered. Thank you for the message!', 'ok');
      form.classList.add('done'); setTimeout(() => form.classList.remove('done'), 2600);
    } catch (err) {
      console.warn('contact', err);
      say('Could not send from here. Please use “mail app” instead.', 'err');
    } finally { send.disabled = false; form.classList.remove('sending'); }
  });
}
