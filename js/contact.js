// Contact: anonymous message form (delivered to the owner's inbox via FormSubmit)
// plus a "Mail me" button. The address is assembled here, not written in the page markup.
// First ever submission: FormSubmit emails the owner an activation link, click it once.
const TO = atob('eW91c3VmYmluc2hhaGluMUBnbWFpbC5jb20=');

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
    form.reset(); count.textContent = '0/1500'; meter.style.transform = ''; form.classList.remove('typing');   // box clears right away
    const t0 = Date.now();
    const ctl = new AbortController();
    const slow = setTimeout(() => say('Still sending, the mail service is slow…'), 8000);
    const kill = setTimeout(() => ctl.abort(), 25000);
    try {
      const r = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(TO)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, signal: ctl.signal,
        body: JSON.stringify({ message, _subject: 'Anonymous message from your portfolio', _template: 'table', _captcha: 'false' }),
      });
      const raw = await r.text(); let j = {}; try { j = JSON.parse(raw); } catch (_) {}
      console.info('[contact] formsubmit', r.status, raw.slice(0, 300));
      if (!r.ok || String(j.success) === 'false') throw new Error(j.message || ('HTTP ' + r.status));
      try { localStorage.setItem('ys_sent', String(Date.now())); } catch (_) {}
      await new Promise((ok) => setTimeout(ok, Math.max(0, 900 - (Date.now() - t0))));   // let the packet reach the inbox
      say('Delivered. Thank you for the message!', 'ok');
      form.classList.add('done'); setTimeout(() => form.classList.remove('done'), 2600);
    } catch (err) {
      console.warn('[contact] failed:', err);
      form.message.value = message; form.classList.add('typing'); form.message.dispatchEvent(new Event('input'));   // give the text back
      const why = ctl.signal.aborted ? 'no reply from the mail service (timeout)' : String(err.message || err).replace(/<[^>]*>/g, '').replace(/[.\s]+$/, '').slice(0, 140);
      say(`Could not send: ${why}. Please use the “Mail me” button instead.`, 'err');
    } finally { clearTimeout(slow); clearTimeout(kill); send.disabled = false; form.classList.remove('sending'); }
  });
}
