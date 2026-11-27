/* EXUP v3 — sub-pages: postcards play on hover, sound on tap; letter film sound. */
(() => {
  const { $$ } = window.EXUP;
  $$('.pc').forEach(pc => {
    const v = pc.querySelector('video');
    const load = () => { if (!v.src) v.src = v.dataset.src; };
    pc.addEventListener('pointerenter', () => { load(); v.play().catch(() => {}); });
    pc.addEventListener('pointerleave', () => { if (v.muted) v.pause(); });
    pc.addEventListener('click', () => {
      load(); const on = v.muted;
      $$('.pc video').forEach(o => { if (o !== v) { o.muted = true; o.pause(); o.parentNode.classList.remove('on'); } });
      v.muted = !on; pc.classList.toggle('on', on); if (on) v.currentTime = 0; v.play().catch(() => {});
    });
  });
  const lf = document.getElementById('letterFig');
  if (lf) lf.addEventListener('click', () => { const v = lf.querySelector('video'); v.muted = !v.muted; if (!v.muted) v.currentTime = 0; v.play().catch(() => {}); });
})();
