/* EXUP v3 — shared core: language, cursor, chapters, rail, menu, reveals, clocks, Calendly, FAQ. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE = matchMedia('(hover:hover) and (pointer:fine)').matches;
const html = document.documentElement;
const CALENDLY_URL = 'https://calendly.com/benchekroun-anfameridian/15min';
window.EXUP = { $, $$, clamp, RM, FINE, CALENDLY_URL };

/* ---------------- language ---------------- */
const FR = window.EXUP_FR || {};
const nodes = $$('[data-i18n]');
nodes.forEach(n => { n._en = n.innerHTML; });
const deaccent = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
function deaccentBiffur(root = document) {
  // Biffur has no accented capitals: strip accents from text inside display type
  $$('.bf', root).forEach(el => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let t; while ((t = w.nextNode())) { const d = deaccent(t.nodeValue); if (d !== t.nodeValue) t.nodeValue = d; }
  });
}
function setLang(l, silent) {
  html.lang = l;
  nodes.forEach(n => {
    const v = l === 'fr' && FR[n.dataset.i18n] != null ? FR[n.dataset.i18n] : n._en;
    if (n.innerHTML !== v) n.innerHTML = v;
  });
  $$('[data-i18n-ph]').forEach(n => { n.placeholder = l === 'fr' ? n.dataset.i18nPhFr : n.dataset.i18nPh; });
  $$('[data-i18n-aria]').forEach(n => { n.setAttribute('aria-label', l === 'fr' ? n.dataset.i18nAriaFr : n.dataset.i18nAria); });
  if (l === 'fr') deaccentBiffur();
  $$('.lang button').forEach(b => b.classList.toggle('on', b.dataset.lang === l));
  try { localStorage.setItem('exup-lang', l); } catch (e) {}
  resplit();
  if (!silent) document.dispatchEvent(new CustomEvent('exup:lang', { detail: l }));
}
EXUP.lang = () => (html.lang === 'fr' ? 'fr' : 'en');
EXUP.t = (en, fr) => (EXUP.lang() === 'fr' ? fr : en);
$$('.lang button').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));

/* ---------------- split text (word masks) ---------------- */
function split(el) {
  const src = el._src != null && el._lang === html.lang ? el._src : el.innerHTML;
  el._src = src; el._lang = html.lang;
  const tmp = document.createElement('div'); tmp.innerHTML = src;
  const walk = node => {
    [...node.childNodes].forEach(c => {
      if (c.nodeType === 3) {
        const frag = document.createDocumentFragment();
        c.nodeValue.split(/(\s+)/).forEach(p => {
          if (!p) return;
          if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(p)); return; }
          const w = document.createElement('span'); w.className = 'w';
          const i = document.createElement('span'); i.textContent = p; w.appendChild(i); frag.appendChild(w);
        });
        c.replaceWith(frag);
      } else if (c.nodeType === 1 && c.tagName !== 'BR') walk(c);
    });
  };
  walk(tmp); el.innerHTML = tmp.innerHTML;
  $$('.w', el).forEach((w, k) => { w.firstChild.style.transitionDelay = (k * 0.045).toFixed(3) + 's'; });
}
function resplit() { $$('[data-split]').forEach(el => { el._src = null; split(el); }); }
EXUP.resplit = resplit;

/* ---------------- reveals ---------------- */
const io = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); if (e.target.dataset.once !== 'false') io.unobserve(e.target); }
}), { threshold: 0.18, rootMargin: '0px 0px -6% 0px' });
EXUP.observe = el => io.observe(el);

/* ---------------- boot ---------------- */
let initial = 'en'; try { if (localStorage.getItem('exup-lang') === 'fr') initial = 'fr'; } catch (e) {}
setLang(initial, true);
$$('[data-split]').forEach(el => el.classList.add('split'));
$$('[data-reveal],[data-split]').forEach(el => io.observe(el));
let firstVisit = true; try { firstVisit = !sessionStorage.getItem('exup-boarded'); } catch (e) {}
const bootDelay = RM ? 0 : (firstVisit ? 650 : 260);
requestAnimationFrame(() => html.classList.add('boot'));
setTimeout(() => { html.classList.add('booted'); document.dispatchEvent(new Event('exup:booted')); try { sessionStorage.setItem('exup-boarded', '1'); } catch (e) {} }, bootDelay);

/* ---------------- cursor ---------------- */
if (FINE && !RM) {
  html.classList.add('has-cursor');
  const dot = $('.cur'), ring = $('.cur-ring'), lab = ring.firstElementChild;
  let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y;
  addEventListener('pointermove', e => { x = e.clientX; y = e.clientY; dot.style.transform = `translate(${x}px,${y}px)`; }, { passive: true });
  document.addEventListener('pointerleave', () => html.classList.add('cur-hide'));
  document.addEventListener('pointerenter', () => html.classList.remove('cur-hide'));
  (function loop() { rx += (x - rx) * 0.18; ry += (y - ry) * 0.18; ring.style.transform = `translate(${rx}px,${ry}px)`; requestAnimationFrame(loop); })();
  document.addEventListener('pointerover', e => {
    const t = e.target.closest('[data-cursor],a,button,input,[role=button]');
    ring.classList.remove('hov', 'lab'); lab.textContent = '';
    if (!t) return;
    const l = t.dataset && t.dataset.cursor;
    if (l) { ring.classList.add('lab'); lab.textContent = EXUP.lang() === 'fr' && t.dataset.cursorFr ? t.dataset.cursorFr : l; }
    else ring.classList.add('hov');
  });
}

/* ---------------- magnetic ---------------- */
if (FINE && !RM) $$('[data-magnetic]').forEach(el => {
  el.addEventListener('pointermove', e => {
    const r = el.getBoundingClientRect();
    el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.22}px,${(e.clientY - r.top - r.height / 2) * 0.3}px)`;
  });
  el.addEventListener('pointerleave', () => { el.style.transform = ''; });
});

/* ---------------- top bar ---------------- */
const bar = $('#bar'); let lastY = scrollY;
function onBar() {
  const y = scrollY;
  bar.classList.toggle('solid', y > 40);
  bar.classList.toggle('hide', y > lastY + 4 && y > innerHeight * .9 && !html.classList.contains('menu-open') && !html.classList.contains('touring'));
  if (y < lastY - 4) bar.classList.remove('hide');
  lastY = y;
}
addEventListener('scroll', onBar, { passive: true });

/* ---------------- menu ---------------- */
const burger = $('#burger'), menu = $('#menu');
const page = document.body.dataset.page;
$$('.menu nav a, .bar-nav a').forEach(a => { if (a.dataset.page === page) a.classList.add('cur-page'); });
function toggleMenu(open) {
  html.classList.toggle('menu-open', open); burger.setAttribute('aria-expanded', String(open)); menu.setAttribute('aria-hidden', String(!open));
  const v = $('video', menu);
  if (open && v) { if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); } else if (v) v.pause();
}
burger.addEventListener('click', () => toggleMenu(!html.classList.contains('menu-open')));
$$('.menu a').forEach(a => a.addEventListener('click', () => toggleMenu(false)));
addEventListener('keydown', e => { if (e.key === 'Escape') toggleMenu(false); });

/* ---------------- chapters: theme + rail ---------------- */
const chapters = $$('[data-chapter]');
const rail = $('#rail');
let ticks = [];
if (rail && chapters.length > 1) {
  chapters.forEach((c, i) => {
    const t = document.createElement('button'); t.className = 'tick'; t.type = 'button';
    t.innerHTML = '<i></i><span></span>';
    t.addEventListener('click', () => EXUP.scrollTo(c.getBoundingClientRect().top + scrollY + (c.dataset.offset ? +c.dataset.offset * innerHeight : 0), 1200));
    rail.appendChild(t); ticks.push(t);
  });
  const label = () => ticks.forEach((t, i) => { const c = chapters[i]; t.lastChild.textContent = EXUP.lang() === 'fr' ? (c.dataset.chapterFr || c.dataset.chapter) : c.dataset.chapter; t.setAttribute('aria-label', t.lastChild.textContent); });
  label(); document.addEventListener('exup:lang', label);
} else if (rail) rail.remove();
const themed = $$('[data-theme-sec]');
function chapterStep() {
  const mid = innerHeight * 0.5;
  // theme = the section crossing the middle of the screen
  for (const s of themed) { const r = s.getBoundingClientRect(); if (r.top <= mid && r.bottom > mid) { if (document.body.dataset.theme !== s.dataset.themeSec) document.body.dataset.theme = s.dataset.themeSec; break; } }
  if (!ticks.length) return;
  let cur = 0;
  chapters.forEach((c, i) => { if (c.getBoundingClientRect().top <= mid) cur = i; });
  ticks.forEach((t, i) => { t.classList.toggle('on', i === cur); t.classList.toggle('past', i < cur); });
  const max = document.documentElement.scrollHeight - innerHeight;
  rail.style.setProperty('--py', (clamp(scrollY / max) * rail.clientHeight).toFixed(1) + 'px');
}
addEventListener('scroll', () => requestAnimationFrame(chapterStep), { passive: true });
addEventListener('resize', chapterStep);
chapterStep();

/* ---------------- smooth programmatic scroll (cancellable) ---------------- */
let scrollAnim = null;
EXUP.scrollTo = (y, dur = 1000, ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)) => new Promise(res => {
  if (scrollAnim) cancelAnimationFrame(scrollAnim.raf);
  const y0 = scrollY, d = y - y0, t0 = performance.now();
  if (RM || Math.abs(d) < 2) { scrollTo(0, y); res(); return; }
  const a = { raf: 0, res };
  const step = now => { const k = clamp((now - t0) / dur); scrollTo(0, y0 + d * ease(k)); if (k < 1) a.raf = requestAnimationFrame(step); else { scrollAnim = null; res(); } };
  a.raf = requestAnimationFrame(step); scrollAnim = a;
});
EXUP.stopScroll = () => { if (scrollAnim) { cancelAnimationFrame(scrollAnim.raf); scrollAnim.res(); scrollAnim = null; } };
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  const id = a.getAttribute('href'); if (id.length < 2) return; const t = $(id); if (!t) return;
  e.preventDefault(); EXUP.scrollTo(t.getBoundingClientRect().top + scrollY, 1200);
}));
if (location.hash) addEventListener('load', () => { const t = $(location.hash); if (t) setTimeout(() => scrollTo(0, t.getBoundingClientRect().top + scrollY), 60); });

/* ---------------- clocks ---------------- */
const clocks = $$('[data-tz]');
function tick() {
  const d = new Date();
  clocks.forEach(c => { try { c.textContent = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: c.dataset.tz }); } catch (e) {} });
}
if (clocks.length) { tick(); setInterval(tick, 15000); }

/* ---------------- Calendly ---------------- */
$$('.cal').forEach(a => { a.href = CALENDLY_URL; a.target = '_blank'; a.rel = 'noopener'; });
EXUP.openCalendly = email => {
  const url = CALENDLY_URL + (email ? (CALENDLY_URL.includes('?') ? '&' : '?') + 'email=' + encodeURIComponent(email) : '');
  const w = window.open(url, '_blank', 'noopener'); if (!w) location.href = url;
};

/* ---------------- FAQ ---------------- */
$$('.qa button').forEach(b => b.addEventListener('click', () => {
  const qa = b.parentNode, o = !qa.classList.contains('open');
  qa.classList.toggle('open', o); b.setAttribute('aria-expanded', String(o));
}));

/* ---------------- videos: play only in view ---------------- */
const vio = new IntersectionObserver(es => es.forEach(e => {
  const v = e.target;
  if (e.isIntersecting) { if (!v.src && v.dataset.src) v.src = v.dataset.src; v.play().catch(() => {}); }
  else if (!v.dataset.keep) v.pause();
}), { threshold: 0.08 });
$$('video[data-inview]').forEach(v => vio.observe(v));
EXUP.watchVideo = v => vio.observe(v);
const pio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.poster = e.target.dataset.poster; pio.unobserve(e.target); } }), { rootMargin: '900px 0px' });
$$('video[data-poster]').forEach(v => pio.observe(v));

/* ---------------- count-up ---------------- */
const cio = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; cio.unobserve(e.target);
  const el = e.target, to = +el.dataset.count, from = +(el.dataset.from || 0), t0 = performance.now(), dur = 1600;
  const step = now => { const k = clamp((now - t0) / dur), v = from + (to - from) * (1 - Math.pow(1 - k, 4)); el.textContent = Math.round(v); if (k < 1) requestAnimationFrame(step); };
  if (RM) el.textContent = to; else requestAnimationFrame(step);
}), { threshold: .5 });
$$('[data-count]').forEach(el => cio.observe(el));

html.classList.remove('boot-pre');
})();
