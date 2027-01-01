/* EXUP — How it works, the three steps under the photo.
   1. We target, together: the client's own names are on the list; the ones found together leave the crowd of dots and land on it.
      Then a ring goes from contact to contact, and the same dull line is struck out and rewritten for each one.
   2. We create your AI clone: pure CSS (the .in class from data-reveal starts it).
   3. We deliver: letters leave the video and land on the channels (SMIL inside the SVG).
   Everything rests while it is out of view, and stays still with reduced motion. */
(() => {
  const root = document.querySelector('.wk'); if (!root) return;
  const RM = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const see = (el, fn, part = .15) => new IntersectionObserver(es => fn(es[es.length - 1].isIntersecting), { threshold: part }).observe(el);

  /* ---- 1. the contacts and the message ---- */
  const aim = root.querySelector('.wk-aim'), NS = 'http://www.w3.org/2000/svg';
  if (aim) {
    const g = aim.querySelector('.wk-dots'), ring = aim.querySelector('.wk-ring'), notes = [...aim.querySelectorAll('.wk-note')], lines = [...aim.querySelectorAll('.wk-list li')], fresh = [...aim.querySelectorAll('.wk-new li')], dots = [];
    for (let y = 0; y < 5; y++) for (let x = 0; x < 11; x++) {
      const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', 30 + x * 46); c.setAttribute('cy', 26 + y * 42); c.setAttribute('r', 4); g.appendChild(c); dots.push(c);
    }
    const PICK = [25, 7, 31], FROM = [31, 20, 49]; let i = -1, timer = 0, flown = RM;
    const fly = () => {                     // three dots of the crowd become three names
      flown = true;
      fresh.forEach((li, k) => {
        const d = li.firstElementChild, a = dots[FROM[k]].getBoundingClientRect(), b = d.getBoundingClientRect(), wait = 500 + k * 420, x = a.left + a.width / 2 - b.left - b.width / 2, y = a.top + a.height / 2 - b.top - b.height / 2;
        d.animate([{ transform: `translate(${x}px,${y}px) scale(1.5)`, opacity: 0 }, { transform: `translate(${x}px,${y}px) scale(1.9)`, opacity: 1, offset: .16 }, { transform: 'none', opacity: 1 }], { duration: 1500, delay: wait, easing: 'cubic-bezier(.55,0,.15,1)', fill: 'backwards' });
        setTimeout(() => li.classList.add('here'), wait + 1250);
      });
    };
    if (RM) fresh.forEach(li => li.classList.add('here'));
    const next = () => {
      i = (i + 1) % notes.length; const d = dots[PICK[i]];
      dots.forEach(c => c.classList.toggle('on', c === d)); ring.style.transform = `translate(${d.getAttribute('cx')}px,${d.getAttribute('cy')}px)`;
      notes.forEach((n, k) => n.classList.toggle('on', k === i)); lines.forEach(l => l.classList.toggle('on', l.dataset.k === String(i)));
    };
    next();
    if (!RM) see(aim, on => { clearInterval(timer); if (on) timer = setInterval(next, 5200); });
    if (!RM) see(aim.querySelector('.wk-list'), on => { if (on && !flown) fly(); }, .7);
  }

  /* ---- 3. the letters ---- */
  const send = root.querySelector('.wk-send svg');
  if (send) { if (RM) { send.classList.add('still'); send.pauseAnimations(); } else { send.pauseAnimations(); see(send, on => on ? send.unpauseAnimations() : send.pauseAnimations()); } }
})();
