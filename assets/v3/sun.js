/* EXUP — the mouse as a sun (For who & for what): a warm light follows the pointer over the first photo and
   brightens it where it passes. It trails the mouse a little and fades out when the mouse leaves.
   Computer only (fine pointer), still with reduced motion (no trailing). */
(() => {
  if (!matchMedia('(pointer:fine)').matches) return;
  const sec = document.querySelector('.da-photo');
  if (!sec) return;
  const sun = document.createElement('div');
  sun.className = 'da-sun';
  sun.setAttribute('aria-hidden', 'true');
  sec.querySelector('.da-img').after(sun);

  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let x = innerWidth * .5, y = innerHeight * .4, tx = x, ty = y, raf = 0;
  const step = () => {
    x += (tx - x) * (still ? 1 : .14); y += (ty - y) * (still ? 1 : .14);
    sun.style.setProperty('--x', x.toFixed(1) + 'px'); sun.style.setProperty('--y', y.toFixed(1) + 'px');
    raf = Math.abs(tx - x) + Math.abs(ty - y) > .5 ? requestAnimationFrame(step) : 0;
  };
  sec.addEventListener('pointermove', e => {
    const r = sec.getBoundingClientRect(); tx = e.clientX - r.left; ty = e.clientY - r.top;
    sun.classList.add('on'); if (!raf) raf = requestAnimationFrame(step);
  });
  sec.addEventListener('pointerleave', () => sun.classList.remove('on'));
})();
