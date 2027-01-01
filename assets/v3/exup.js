/* EXUP v3 — shared core: language, cursor, chapters, rail, menu, reveals, clocks, Calendly, FAQ. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE = matchMedia('(hover:hover) and (pointer:fine)').matches;
const html = document.documentElement;
const CALENDLY_URL = 'https://calendly.com/benchekroun-anfameridian';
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
    let t; while ((t = w.nextNode())) { const d = deaccent(t.nodeValue); if (d !== t.nodeValue && !t.parentElement.closest('.street,.ct,.wk')) t.nodeValue = d; }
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
  $$('.lang button[data-lang]').forEach(b => b.classList.toggle('on', b.dataset.lang === l));
  try { localStorage.setItem('exup-lang', l); } catch (e) {}
  resplit();
  if (!silent) document.dispatchEvent(new CustomEvent('exup:lang', { detail: l }));
}
EXUP.lang = () => (html.lang === 'fr' ? 'fr' : 'en');
EXUP.t = (en, fr) => (EXUP.lang() === 'fr' ? fr : en);
$$('.lang button[data-lang]').forEach(b => b.addEventListener('click', () => { setLang(b.dataset.lang); langClose(); }));
/* the language button is a globe; a click drops the other language */
const langBox = $('.bar .lang'), langBtn = langBox && langBox.querySelector('.lang-btn');
function langClose() { if (langBox && langBtn) { langBox.classList.remove('open'); langBtn.setAttribute('aria-expanded', 'false'); } }
if (langBtn) {
  langBtn.addEventListener('click', e => { e.stopPropagation(); const o = !langBox.classList.contains('open'); langBox.classList.toggle('open', o); langBtn.setAttribute('aria-expanded', String(o)); });
  document.addEventListener('click', e => { if (!langBox.contains(e.target)) langClose(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') langClose(); });
}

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

/* FAQ: the title starts in the middle of the screen; measure how far that is from its place */
(() => {
  const h = document.querySelector('.fq-h'); if (!h) return;
  const place = () => {
    const r = h.getBoundingClientRect();
    h.style.setProperty('--dx', Math.round(innerWidth / 2 - (r.left + r.width / 2)) + 'px');
    h.style.setProperty('--dy', Math.round(innerHeight / 2 - (r.top + r.height / 2)) + 'px');
  };
  place(); if (document.fonts) document.fonts.ready.then(place);
})();

/* ---------------- boot ---------------- */
let initial = 'en'; try { if (localStorage.getItem('exup-lang') === 'fr') initial = 'fr'; } catch (e) {}
setLang(initial, true);
$$('[data-split]').forEach(el => el.classList.add('split'));
$$('[data-reveal],[data-split]').forEach(el => io.observe(el));
let firstVisit = true; try { firstVisit = !sessionStorage.getItem('exup-boarded'); } catch (e) {}
const bootDelay = RM ? 0 : (firstVisit ? 1500 : 520);
if (!firstVisit) html.classList.add('again');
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
  if (e.isIntersecting && v.closest('.street.live')) return;      // there, street.js says when
  if (e.isIntersecting) { if (!v.src && v.dataset.src) v.src = v.dataset.src; v.play().catch(() => {}); }
  else if (!v.dataset.keep) v.pause();
}), { threshold: 0.08 });
$$('video[data-inview],.st-vid video').forEach(v => vio.observe(v));
EXUP.watchVideo = v => vio.observe(v);
/* How it works: the swirl of videos. A tap opens it big; there, a tap on a video plays it with sound */
(() => {
  const sw = document.getElementById('swirl'), pl = document.getElementById('swPlay');
  if (!sw || !pl) return;
  const v = pl.querySelector('video');
  // opened big, the swirl moves to <body> so nothing on the page (header, the hero's own layers) sits over it
  const home = document.createComment('swirl'); sw.before(home);
  const open = () => { document.body.append(sw); sw.classList.add('big'); document.body.style.overflow = 'hidden'; sw.querySelectorAll('.sw-c video').forEach(x => { if (!x.src) x.src = x.dataset.src; x.play().catch(() => {}); }); };
  const close = () => { sw.classList.remove('big'); home.after(sw); document.body.style.overflow = ''; sw.querySelectorAll('.sw-c video').forEach(x => x.pause()); };
  sw.addEventListener('click', e => {
    if (e.target.closest('.sw-x')) { close(); return; }
    const c = e.target.closest('.sw-c');
    if (!sw.classList.contains('big')) { open(); return; }
    if (c) { v.src = c.dataset.v; pl.hidden = false; v.play().catch(() => {}); }
  });
  const stop = () => { v.pause(); v.removeAttribute('src'); v.load(); pl.hidden = true; };
  pl.addEventListener('click', e => { if (e.target !== v) stop(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') { if (!pl.hidden) stop(); else close(); } });
})();

/* footer: Yanis' video plays muted in view; one tap turns his voice on (and back off) */
$$('.foot-vid,.st-vid').forEach(w => {
  const v = w.querySelector('video'), b = w.querySelector('.fv-snd');
  const on = () => { if (!v.src) v.src = v.dataset.src; v.muted = !v.muted; if (!v.muted) { v.currentTime = 0; v.play().catch(() => {}); } w.classList.toggle('on', !v.muted); };
  b.addEventListener('click', e => { e.stopPropagation(); on(); });
  v.addEventListener('click', on);
});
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
