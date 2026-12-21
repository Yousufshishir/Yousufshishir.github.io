// Contact: anonymous message form (delivered to the owner's inbox via Web3Forms)
// plus a "Mail me" button. The address is assembled here, not written in the page markup.
const TO = atob('eW91c3VmYmluc2hhaGluMUBnbWFpbC5jb20=');   // used only by the "Mail me" button
const KEY = 'f9fa8355-6e45-4d39-9e69-13fd904e371c';        // Web3Forms access key (public by design; messages go to the owner's inbox)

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
      const r = await fetch('https://api.web3forms.com/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, signal: ctl.signal,
        body: JSON.stringify({ access_key: KEY, subject: 'Anonymous message from your portfolio', from_name: 'Portfolio visitor', message }),
      });
      const raw = await r.text(); let j = {}; try { j = JSON.parse(raw); } catch (_) {}
      console.info('[contact] web3forms', r.status, raw.slice(0, 300));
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
