/* EXUP — How it works, the three steps under the photo.
   1. You pick the names: a name of the list lights up, its card fills in line by line (role, news, channel), then the message uses what was found.
   2. We create your AI clone: pure CSS (the .in class from data-reveal starts it).
   3. We deliver: letters leave the video and land on the channels (SMIL inside the SVG).
   Everything rests while it is out of view, and stays still with reduced motion. */
(() => {
  const root = document.querySelector('.wk'); if (!root) return;
  const RM = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const see = (el, fn, part = .15) => new IntersectionObserver(es => fn(es[es.length - 1].isIntersecting), { threshold: part }).observe(el);

  /* ---- 1. the list and the enriched card ---- */
  const aim = root.querySelector('.wk-aim');
  if (aim) {
    const notes = [...aim.querySelectorAll('.wk-note')], lines = [...aim.querySelectorAll('.wk-list li')]; let i = -1, timer = 0;
    const next = () => { i = (i + 1) % notes.length; [notes, lines].forEach(l => l.forEach((n, k) => n.classList.toggle('on', k === i))); };
    if (RM) next();
    else see(aim.querySelector('.wk-msg'), on => { clearInterval(timer); if (on) { if (i < 0) next(); timer = setInterval(next, 6500); } }, .5);
  }

  /* ---- 3. the letters ---- */
  const send = root.querySelector('.wk-send svg');
  if (send) { if (RM) { send.classList.add('still'); send.pauseAnimations(); } else { send.pauseAnimations(); see(send, on => on ? send.unpauseAnimations() : send.pauseAnimations()); } }
})();
