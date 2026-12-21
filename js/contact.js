// Contact form: delivers to the owner's inbox through FormSubmit (no server needed).
// First ever submission: FormSubmit emails the owner an activation link, click it once.
export function initContact() {
  const form = document.getElementById('cform');
  if (!form) return;
  const to = form.dataset.to;
  const stat = document.getElementById('cStat');
  const send = document.getElementById('cSend');
  const alt = document.getElementById('cMailApp');
  const say = (t, kind) => { stat.textContent = t; stat.dataset.k = kind || ''; };
  const vals = () => ({ name: form.name.value.trim(), email: form.email.value.trim(), message: form.message.value.trim() });
  const okEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

  alt.addEventListener('click', () => {
    const v = vals();
    const body = `${v.message}\n\n— ${v.name || ''}${v.email ? ' (' + v.email + ')' : ''}`;
    location.href = `mailto:${to}?subject=${encodeURIComponent('Portfolio message' + (v.name ? ' from ' + v.name : ''))}&body=${encodeURIComponent(body)}`;
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = vals();
    if (form._honey.value) { say('Thanks!', 'ok'); return; }           // bot
    if (!v.name || !v.message) return say('Please fill in your name and message.', 'err');
    if (!okEmail(v.email)) return say('Please enter a valid email so I can reply.', 'err');
    try { if (Date.now() - (+localStorage.getItem('ys_sent') || 0) < 30000) return say('Please wait a few seconds before sending another message.', 'err'); } catch (_) {}

    send.disabled = true; say('Sending…');
    try {
      const r = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(to)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ name: v.name, email: v.email, message: v.message, _subject: `Portfolio message from ${v.name}`, _template: 'table', _captcha: 'false' }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || String(j.success) === 'false') throw new Error(j.message || r.status);
      try { localStorage.setItem('ys_sent', String(Date.now())); } catch (_) {}
      form.reset(); say('Message sent. Thank you, I will reply to your email soon.', 'ok');
    } catch (err) {
      console.warn('contact', err);
      say('Could not send from here. Please use “open in mail app” instead.', 'err');
    } finally { send.disabled = false; }
  });
}
