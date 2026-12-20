/* EXUP intro film — the baked player.
   The whole film is one pre-rendered video (every effect inside it); the words stay real text on top,
   timed by a cue sheet recorded from the live engine. One clock (the video's), two ways to move it:
   the scrub line (drag the point) and the wheel. On a phone a swipe scrolls the page. Nothing else can make it skip a scene. */
(() => {
  const root = document.getElementById('pres');
  if (!root) return;
  const stage = root.querySelector('.stage');
  const $ = s => stage.querySelector(s);
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const lang = () => document.documentElement.lang === 'fr' ? 'fr' : 'en';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const COPY = {
    en: [
      ['I can’t be\nin every room.', 'Monaco, 19:42.', 'The arrival'],
      ['I was\nnever here.', 'Every frame you just watched was generated. Even me.', 'The reveal'],
      ['And cold emails\nall look the same.', '10,000 messages. Same size. Same silence.', 'The noise'],
      ['But my network\nis gold.', 'Every contact deserves a message made for them.', 'The gold'],
      ['So I cloned\nmyself.', 'My AI clone talks to each of them. By name, in their language.', 'The clone'],
      ['Now I’m wherever\nthey are.', 'A video for them alone. WhatsApp, LinkedIn, email.', 'The delivery'],
      ['Your turn.', 'Your clone. Your first campaign.', 'The invitation']
    ],
    fr: [
      ['Je ne peux pas\nêtre partout.', 'Monaco, 19 h 42.', 'L’arrivée'],
      ['Je n’étais\npas là.', 'Chaque image que vous venez de voir a été générée. Moi aussi.', 'La révélation'],
      ['Et les cold emails\nse ressemblent tous.', '10 000 messages. Même taille. Même silence.', 'Le bruit'],
      ['Mais mon réseau\nvaut de l’or.', 'Chaque contact mérite un message fait pour lui.', 'L’or'],
      ['Alors je me\nsuis cloné.', 'Mon clone IA parle à chacun. À son nom, dans sa langue.', 'Le clone'],
      ['Maintenant, je suis\nlà où ils sont.', 'Une vidéo rien que pour eux. WhatsApp, LinkedIn, email.', 'La livraison'],
      ['À vous.', 'Votre clone. Votre première campagne.', 'L’invitation']
    ]
  };
  const COPY_X = {
    en: { '0a': ['I trust what I bring\nto the table.', '', 'The arrival'], '0c': ['My clients deserve\nthe best service.', '', 'The arrival'],
          '6z': ['I stopped dancing.\nNow book a call.', 'Your clone. Your first campaign.', 'The invitation'] },
    fr: { '0a': ['J’ai confiance en ce\nque j’apporte.', '', 'L’arrivée'], '0c': ['Mes clients méritent\nle meilleur service.', '', 'L’arrivée'],
          '6z': ['J’ai fini de danser.\nRéservez un appel.', 'Votre clone. Votre première campagne.', 'L’invitation'] }
  };
  // subtitles for Yanis' intro (times on the film, from a whisper transcript of its sound)
  const CAPS = [[23.45, 26.05, 0], [26.1, 27.6, 1], [27.65, 29.7, 2], [29.72, 31.2, 3], [31.55, 33.4, 4]];
  const CAP_TXT = {
    en: ['Hi, I’m Yanis,', 'co-founder of EXUP.', 'We make digital outreach', 'feel human again.', 'Let me show you how.'],
    fr: ['Salut, moi c’est Yanis,', 'cofondateur d’EXUP.', 'Nous rendons la prospection digitale', 'humaine à nouveau.', 'Je vous montre comment.']
  };
  const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/<>+';

  // portrait screens get the portrait cut of the film
  const PORTRAIT = innerWidth / innerHeight < .85;
  const base = root.dataset.film || 'assets/v3/film/film';
  const v = $('video.fv');
  const src = base + (PORTRAIT ? '-m' : '') + '.mp4';
  v.poster = base + (PORTRAIT ? '-m' : '') + '.jpg';
  v.src = src + (root.dataset.v ? '?v=' + root.dataset.v : '');
  v.muted = true; v.playsInline = true; v.preload = 'auto';
  root.classList.add('calm', 'baked', 'needtap');   // "Click / Tap to begin" shows at once, while the signature writes itself

  let musicBytes = null;
  const loadMusic = () => musicBytes || (musicBytes = root.dataset.music ? fetch(root.dataset.music).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }) : Promise.reject());
  setTimeout(() => loadMusic().catch(() => { musicBytes = null; }), 2500);
  let cues = null, started = false, soundOn = false, music = null, mGain = null, actx = null, mVol = 0;
  fetch(base + (PORTRAIT ? '-m' : '') + '.json', { cache: 'no-cache' }).then(r => r.json()).then(j => { cues = j; }).catch(() => { cues = { lines: [], voice: [], sheet: null }; });

  /* ---------- the words ---------- */
  const linesEl = $('.pr-lines'), subEl = $('.pr-sub'), kickEl = $('.pr-kick'), countEl = $('.pr-count b'), sheetEl = $('.pr-sheet'), nextEl = $('.pr-next');
  let shownI = -2, shownLang = '', goneOn = false, kickTxt = '', lineT0 = 0;
  function buildLine(k, hold) {   // hold: lay the line out invisibly, so what is already on screen keeps its place
    const xk = typeof k === 'string', b = xk ? parseInt(k, 10) : k;
    const [h, sub, label] = xk ? COPY_X[lang()][k] : COPY[lang()][k];
    const old = linesEl.querySelector('.pr-line:not(.out)');
    if (old) { if (old.classList.contains('gone')) old.remove(); else { old.classList.remove('in'); old.classList.add('out'); setTimeout(() => old.remove(), 1400); } }
    const el = document.createElement('h2'); el.className = 'pr-line'; el.dataset.k = k; el.setAttribute('aria-label', h.replace('\n', ' '));
    let gi = 0; const nL = h.replace(/\n| /g, '').length;
    el.innerHTML = h.split('\n').map((t, li) => `<span class="ln" aria-hidden="true">${t.split(' ').map(w => `<span class="w">${[...w].map(ch => {
      const i = gi++, d = 60 + li * 120 + i * 20, o = (nL - i) * 5;
      return `<span class="ch" style="--dx:0em;--dy:.3em;--r:0deg;--ry:0deg;--s:1;--j:-0.02em;--d:${d}ms;--o:${o}ms;--i:${i}">${ch}</span>`;
    }).join('')}</span>`).join(' ')}</span>`).join('');
    linesEl.appendChild(el);
    if (hold) el.dataset.held = '1'; else revealLine(el);
    const keepSub = subEl.classList.contains('in') && !subEl.classList.contains('gone') && subEl.textContent === sub;   // already on screen (the opening place line)
    if (!keepSub) { subEl.innerHTML = sub.split(/(?<=\.)\s+/).map(x => `<span>${x}</span>`).join(' ');   // one span per sentence (a phone sets them either side of Yanis)
       subEl.classList.remove('in', 'gone'); void subEl.offsetWidth; subEl.classList.add('in'); }
    if (!hold) { kickTxt = label.toUpperCase(); lineT0 = performance.now(); }
    el.dataset.kick = label.toUpperCase();
    countEl.textContent = String(b + 1).padStart(2, '0');
    root.dataset.beat = b;
  }
  function revealLine(el) {
    delete el.dataset.held; void el.offsetWidth; el.classList.add('in');
    root.classList.remove('lit', 'quiet'); void root.offsetWidth; root.classList.add('lit');
    kickTxt = el.dataset.kick || kickTxt; lineT0 = performance.now();
  }
  function goneLine() {
    const cur = linesEl.querySelector('.pr-line.in:not(.out)'); if (cur) cur.classList.add('gone');
    subEl.classList.add('gone'); root.classList.add('quiet');
  }
  function renderKick() {
    const age = performance.now() - lineT0; let out = '';
    for (let i = 0; i < kickTxt.length; i++) {
      const ch = kickTxt[i], settle = 420 + i * 38;
      if (age < 200 + i * 20) out += ' ';
      else if (age >= settle || ch === ' ') out += ch;
      else out += GLYPHS[(Math.floor(age / 50) * 7 + i * 13) % GLYPHS.length];
    }
    if (kickEl.textContent !== out) kickEl.textContent = out;
  }
  function syncWords(t) {
    if (!cues || !started) return;
    const L = cues.lines; let i = -1;
    for (let j = 0; j < L.length; j++) if (L[j].t <= t + 1e-3) i = j; else break;
    if (i < 0) {                 // before the first title: the place line alone ("Monaco, 19:42 …") over the clear picture
      const pre = cues.pre, on = pre && t >= pre.t;
      if (on && (shownI !== -1 || shownLang !== lang())) { shownI = -1; shownLang = lang(); goneOn = false; buildLine(0, true); }   // "Monaco" now, the title's room already kept
      if (!on && shownI === -1) { shownI = -2; subEl.classList.remove('in'); const h = linesEl.querySelector('.pr-line[data-held]'); if (h) h.remove(); }
      return;
    }
    // the film has stopped (his dance is over): the last title changes
    // "I stopped dancing. Now book a call." comes the moment he stops dancing (the film then holds its last frame ~2 s)
    if (i === L.length - 1 && t >= dur() - 2.05) i = L.length;
    const c = L[i] || { k: '6z', gone: null }, gone = c.gone != null && t >= c.gone;
    if (i !== shownI || shownLang !== lang() || (goneOn && !gone)) {
      const held = linesEl.querySelector('.pr-line[data-held]');
      if (held && shownI === -1 && c.k === 0 && shownLang === lang()) revealLine(held);   // the title lands above a "Monaco" that does not move
      else buildLine(c.k);
      shownI = i; shownLang = lang(); goneOn = false;
    }
    if (gone && !goneOn) { goneOn = true; goneLine(); }
    // the booking sheet slides up at the end, as in the live film
    const s = cues.sheet;
    if (s) {
      const a = clamp((t - s.t0) / (s.t1 - s.t0));
      sheetEl.style.opacity = a.toFixed(3); sheetEl.style.pointerEvents = a > .9 ? 'auto' : 'none';
      nextEl.classList.toggle('on', t >= s.t0);
      sheetEl.style.setProperty('--sy', `${(48 * (1 - ease(clamp((t - s.t0) / (s.t1 - s.t0) * 1.0)))).toFixed(1)}px`);
    }
  }
  document.addEventListener('exup:lang', () => { shownLang = ''; });

  /* ---------- sound: the voice is in the film; the music runs beside it and dips under the voice ---------- */
  const soundBtn = $('.pr-sound');
  function setSound(on) {
    soundOn = on; soundBtn.classList.toggle('on', on); soundBtn.setAttribute('aria-pressed', String(on));
    v.muted = !on || scrubbing;
    if (on) root.classList.remove('snd-hint', 'nudge');
    if (actx && on && actx.state !== 'running') actx.resume().catch(() => {});
  }
  soundBtn.addEventListener('click', () => setSound(!soundOn));
  const talking = t => cues && cues.voice.some(([a, b]) => t >= a - .15 && t <= b + .3);

  /* ---------- start (behind the gate the film is already loading) ---------- */
  const gateEl = $('.pr-gate');
  // the audio graph is built once; a browser keeps it silent (suspended) until the visitor's first tap or key
  function audioUp() {
    if (actx) { actx.resume().catch(() => {}); return; }
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    // the music is pure Web Audio (a decoded buffer, not a media element): an iPhone only lets one media element
    // make sound at a time, and the film's video (Yanis's voice) is that one
    try {
      const AC = window.AudioContext || window.webkitAudioContext; actx = new AC(); actx.resume().catch(() => {});
      mGain = actx.createGain(); mGain.gain.value = 0; mGain.connect(actx.destination);
      const sil = actx.createBufferSource(); sil.buffer = actx.createBuffer(1, 1, 22050); sil.connect(actx.destination); sil.start(0);   // unlocks audio on iOS when inside a tap
      loadMusic().then(ab => new Promise((ok, ko) => actx.decodeAudioData(ab.slice(0), ok, ko))).then(buf => {
        const s = actx.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(mGain); s.start(0); music = s;
      }).catch(() => {});
    } catch (e) { actx = null; mGain = null; }
  }
  // the film starts by itself once the logo has landed. Browsers only allow sound after a tap, so it tries with sound,
  // falls back to silent, and the first tap or key anywhere turns the sound on. If even silent playback is refused
  // (an iPhone in low-power mode), the gate asks for a tap.
  function start(fromTap) {
    if (started) return; started = true; root.classList.add('started'); root.classList.remove('needtap');
    audioUp();
    v.currentTime = 0; v.muted = false;
    v.play().then(() => { setSound(true); }).catch(() => {
      v.muted = true;
      v.play().then(() => { setSound(false); root.classList.add('snd-hint'); setTimeout(() => { if (root.classList.contains('snd-hint')) root.classList.add('nudge'); }, 1200); }).catch(() => {
        started = false; root.classList.remove('started'); root.classList.add('needtap');
      });
    });
    if (fromTap === true) setSound(true);
  }
  if (gateEl) gateEl.addEventListener('click', () => start(true));
  let unlocked = false;
  const unlock = e => {
    if (unlocked || !started) return;
    unlocked = true; root.classList.remove('snd-hint', 'nudge'); audioUp();
    if (!e.target.closest('.pr-sound')) setSound(true);   // the Sound button does its own toggling
  };
  ['pointerdown', 'keydown', 'touchend'].forEach(ev => addEventListener(ev, unlock, { capture: true, passive: true }));
  const LOGO_MS = RM ? 300 : 2100;
  const ready = new Promise(ok => { if (v.readyState >= 3) ok(); else { v.addEventListener('canplay', ok, { once: true }); setTimeout(ok, 9000); } });
  // Dec 2026: the signature writes itself, then "Click to begin" (a click starts the film with its sound).
  // Nobody clicks within WAIT_MS: the film starts by itself; if the browser refuses the sound, a bubble asks for it.
  const WAIT_MS = 2500;
  const auto = () => setTimeout(() => { if (!started) start(false); }, WAIT_MS);
  Promise.all([ready, new Promise(ok => setTimeout(ok, LOGO_MS))]).then(() => {
    if (started) return;
    root.classList.add('needtap');
    if (!document.hidden) auto(); else document.addEventListener('visibilitychange', auto, { once: true });
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { v.pause(); if (actx) actx.suspend().catch(() => {}); } else if (started && !away) { if (actx) actx.resume().catch(() => {}); if (!ended()) v.play().catch(() => {}); } });

  /* ---------- one clock, two ways to move it ---------- */
  const dur = () => v.duration || (cues && cues.dur) || 60;
  const ended = () => v.ended || v.currentTime >= dur() - .06;
  let scrubbing = false, wantT = null, resumeT = 0, wasPlaying = true;
  // seeks are chained: the next one waits for the last to land, so dragging never piles up work (no stutter).
  // While a finger drags on a phone, Safari jumps to the nearest keyframe (fastSeek, every 0.5 s): an exact seek
  // decodes from the keyframe each time and lags behind the finger. The exact frame is set when the finger lifts.
  const FAST = typeof v.fastSeek === 'function';
  const to = (t, fast) => { if (fast && FAST) v.fastSeek(t); else v.currentTime = t; };
  let wantFast = false;
  function seek(t, fast) {
    wantT = clamp(t, 0, dur() - .04); wantFast = !!fast;
    if (!v.seeking) { to(wantT, wantFast); wantT = null; }
  }
  v.addEventListener('seeked', () => { if (wantT != null) { const t = wantT; wantT = null; to(t, wantFast); } });
  function beginScrub() { if (!scrubbing) { wasPlaying = !v.paused || resumeT > 0; scrubbing = true; v.pause(); v.muted = true; } clearTimeout(resumeT); resumeT = 0; }
  function endScrub(delay = 0) {
    clearTimeout(resumeT);
    resumeT = setTimeout(() => { resumeT = 0; scrubbing = false; v.muted = !soundOn; if (wasPlaying && !ended()) v.play().catch(() => {}); }, delay);
  }

  // the scrub line: drag the point, the film follows the finger frame by frame
  const scrub = $('.pr-scrub');
  let dragging = false, dragF = 0, knobF = 0;
  const xToF = e => { const r = scrub.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width); };
  scrub.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation();
    if (!started) { start(); return; }
    dragging = true; scrub.classList.add('drag'); try { scrub.setPointerCapture(e.pointerId); } catch (x) {}
    beginScrub(); dragF = xToF(e); seek(dragF * dur(), e.pointerType === 'touch');
  });
  scrub.addEventListener('pointermove', e => { if (!dragging) return; dragF = xToF(e); seek(dragF * dur(), e.pointerType === 'touch'); });
  const dragEnd = () => { if (!dragging) return; dragging = false; scrub.classList.remove('drag'); seek(dragF * dur()); endScrub(0); };
  scrub.addEventListener('pointerup', dragEnd); scrub.addEventListener('pointercancel', dragEnd); scrub.addEventListener('lostpointercapture', dragEnd);
  scrub.addEventListener('keydown', e => {
    if (!started) return;
    const d = { ArrowRight: 3, ArrowUp: 3, ArrowLeft: -3, ArrowDown: -3, PageUp: 10, PageDown: -10 }[e.key];
    if (d) { e.preventDefault(); e.stopPropagation(); beginScrub(); seek(v.currentTime + d); endScrub(500); }
    if (e.key === 'Home') { e.preventDefault(); seek(0); } if (e.key === 'End') { e.preventDefault(); seek(dur()); }
  });

  // the wheel moves the film; once it has ended, the page scrolls on. On a phone a swipe just scrolls the page
  // (seeking on every finger move made Safari stop and jump): the film plays on by itself, the scrub line moves it.
  const inView = () => { const r = root.getBoundingClientRect(); return r.top <= 2 && r.bottom >= innerHeight * .6; };
  const SEC_PER_PX = .008;
  addEventListener('wheel', e => {
    if (!started || !inView() || dragging) return;
    const dy = e.deltaY * (e.deltaMode ? 16 : 1);
    if (dy > 0 && ended()) return;                          // the end: let the page go
    if (dy < 0 && v.currentTime < .05) return;
    e.preventDefault();
    beginScrub(); seek(v.currentTime + clamp(dy, -240, 240) * SEC_PER_PX); endScrub(320);
  }, { passive: false });
  // off screen (scrolled down the page) the film and its music rest; back in view they go on where they were
  let away = false;
  if ('IntersectionObserver' in window) new IntersectionObserver(([en]) => {
    const vis = en.intersectionRatio >= .35;
    if (!vis && !away && started && !v.paused) { away = true; v.pause(); if (actx) actx.suspend().catch(() => {}); }
    else if (vis && away) { away = false; if (actx) actx.resume().catch(() => {}); if (!ended() && !scrubbing) v.play().catch(() => {}); }
  }, { threshold: [0, .35, .6] }).observe(root);
  addEventListener('keydown', e => {
    if (!inView() || e.target.closest('input,textarea,select,.pr-scrub')) return;
    if (!started && ['Enter', ' '].includes(e.key)) { e.preventDefault(); start(); return; }
    if (!started) return;
    if (e.key === ' ') { e.preventDefault(); if (v.paused) v.play().catch(() => {}); else v.pause(); }
    if (e.key === 'ArrowRight') { e.preventDefault(); beginScrub(); seek(v.currentTime + 3); endScrub(500); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); beginScrub(); seek(v.currentTime - 3); endScrub(500); }
  });
  // replay
  $('.pr-replay').addEventListener('click', () => { seek(0); scrubbing = false; v.muted = !soundOn; v.play().catch(() => {}); });

  // a tap on the film (phone): a boost, the film races ahead for a moment then eases back to its own pace
  const BOOST_RATE = 2.6, BOOST_HOLD = 1.1, BOOST_EASE = .6;
  let boostLeft = 0, rate = 1, tapAt = null;
  root.addEventListener('pointerdown', e => { tapAt = e.pointerType === 'touch' ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; }, { passive: true });
  root.addEventListener('pointercancel', () => { tapAt = null; }, { passive: true });
  root.addEventListener('pointerup', e => {
    const a = tapAt; tapAt = null;
    if (!a || !started || scrubbing || dragging || ended() || v.paused) return;
    if (Math.hypot(e.clientX - a.x, e.clientY - a.y) > 12 || performance.now() - a.t > 400) return;   // a swipe, not a tap
    if (e.target.closest('a,button,input,.pr-scrub,.pr-sheet,.pr-gate,.pr-replay,.pr-sound,.pr-nav')) return;
    boostLeft = BOOST_HOLD + BOOST_EASE;
    const fx = document.createElement('span'); fx.className = 'pr-boost'; fx.setAttribute('aria-hidden', 'true');
    const r = root.getBoundingClientRect(); fx.style.left = (e.clientX - r.left) + 'px'; fx.style.top = (e.clientY - r.top) + 'px';
    root.appendChild(fx); setTimeout(() => fx.remove(), 900);
    root.classList.remove('boost'); void root.offsetWidth; root.classList.add('boost');
    if (navigator.vibrate) navigator.vibrate(12);
  }, { passive: true });

  /* phone, Dec 2026: a swipe up on the film drives it (it races ahead, harder swipe, longer); the page stays put,
     only a strong flick (or a long drag) carries you down past the film. Never on the end card, never once it has ended.
     And a corner of the invitation peeks at the bottom: a tap on it jumps to the booking card. */
  const COARSE = matchMedia('(pointer:coarse)').matches;
  const nearCard = () => { const t = v.currentTime; return cues && cues.sheet ? t > cues.sheet.t0 - 1.2 : t > dur() - 3; };
  if (COARSE) {
    let sw = null;
    const inFilm = () => root.getBoundingClientRect().top > -8;
    root.addEventListener('touchstart', e => {
      sw = null;
      if (!started || e.touches.length > 1 || ended() || nearCard() || !inFilm()) return;
      if (e.target.closest('a,button,input,.pr-scrub,.pr-sheet,.pr-gate,.pr-replay,.pr-sound,.pr-nav,.pr-peek')) return;
      const p = e.touches[0]; sw = { y: p.clientY, y0: p.clientY, t: performance.now(), v: 0, gone: false };
    }, { passive: true });
    root.addEventListener('touchmove', e => {
      if (!sw || sw.gone) return;
      const p = e.touches[0], now = performance.now(), dy = sw.y - p.clientY, dt = Math.max(1, now - sw.t);
      sw.v = .7 * sw.v + .3 * (dy / dt); sw.y = p.clientY; sw.t = now;
      const total = sw.y0 - p.clientY;
      if (total < 0) return;                      // a pull down: leave it to the page
      e.preventDefault();                         // the page holds still while the finger drives the film
      if (total > 0 && !scrubbing && !v.paused) boostLeft = Math.max(boostLeft, BOOST_EASE + BOOST_HOLD * Math.min(1.4, total / 160));
      root.classList.add('boost');
      if (total > 300) { sw.gone = true; leave(); }
    }, { passive: false });
    root.addEventListener('touchend', () => {
      if (sw && !sw.gone && sw.v > 1.5 && sw.y0 - sw.y > 70) leave();   // a strong flick
      sw = null;
    }, { passive: true });
    function leave() { const a = document.getElementById('after-pres'); if (a) scrollTo({ top: a.getBoundingClientRect().top + scrollY, behavior: 'smooth' }); }
  }
  // the letter peeking at the bottom (phone and computer): a click jumps to Yanis' ending, then the booking card
  const peek = $('.pr-peek');
  if (peek) peek.addEventListener('click', () => {
    if (!cues || !cues.sheet) return;
    if (!started) start(true);
    // from the start of Yanis' ending (his last voice cue), so he speaks from the top and the card comes up as in the film
    const vo = cues.voice && cues.voice.length ? cues.voice[cues.voice.length - 1][0] : cues.sheet.t0;
    boostLeft = 0; seek(Math.max(0, vo - .3)); v.play().catch(() => {});
  });

  /* ---------- the digital look: the film seen as code (from the /demo/ page) ----------
     Mouse: press and hold on the film shows a lens of code under the cursor. Finger: a trail of code follows it
     (the page still scrolls). Three quick clicks or taps switch the whole film to code, and back; while switched,
     pressing shows the real picture again. A WebGL canvas over the video, drawn only while something shows. */
  const code = (() => {
    const cv = document.createElement('canvas'); cv.className = 'fv fv-code'; cv.setAttribute('aria-hidden', 'true');
    let gl = null, U = null, tV = null, dead = false;
    function init() {
      if (gl || dead) return !!gl;
      gl = cv.getContext('webgl2', { antialias: false, premultipliedAlpha: false });
      if (!gl) { dead = true; return false; }
      try {
        const GL_CHARS = '01<>{}/=;:+*#アカサ';
        const atlas = document.createElement('canvas'); atlas.width = 16 * 32; atlas.height = 48;
        { const g = atlas.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, atlas.width, atlas.height);
          g.fillStyle = '#fff'; g.font = 'bold 36px Menlo, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
          [...GL_CHARS].forEach((ch, i) => g.fillText(ch, i * 32 + 16, 25)); }
        const VS = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;
        const FS = `#version 300 es
        precision highp float;
        uniform sampler2D uV, uG;
        uniform vec2 uRes, uVid, uM;
        uniform float uT, uCell, uDpr;
        uniform vec3 uP[24];   // pressed spots: x, y, radius (lens / finger trail)
        uniform int uN;
        uniform vec3 uF;       // full switch: centre, radius
        out vec4 o;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        vec2 cover(vec2 p){
          float s = max(uRes.x / uVid.x, uRes.y / uVid.y);
          vec2 sz = uVid * s, of = (uRes - sz) * .5;
          vec2 uv = (p - of) / sz; uv.y = 1. - uv.y; return uv;
        }
        float lum(vec2 uv){ return dot(texture(uV, uv).rgb, vec3(.299, .587, .114)); }
        void main(){
          vec2 p = gl_FragCoord.xy;
          vec2 uv = cover(p);
          vec3 orig = texture(uV, uv).rgb;
          float r = (uRes.y - p.y) / uRes.y;           // 0 top, 1 bottom
        
          // --- code rain: each cell is a glyph lit by the picture under it
          vec2 cs = vec2(uCell * .62, uCell);
          vec2 cell = floor(p / cs), lp = fract(p / cs);
          float cl = lum(cover((cell + .5) * cs));
          float sp = .5 + hash(vec2(cell.x, 1.)) * 1.5;
          float head = fract(hash(vec2(cell.x, 7.)) + uT * sp * .13);
          float d = head - (uRes.y - (cell.y + .5) * cs.y) / uRes.y; d = d < 0. ? d + 1. : d;
          float trail = exp(-d * 7.);
          float idx = floor(hash(cell + floor(uT * (1.5 + sp * 3.))) * 16.);
          float glyph = texture(uG, vec2((idx + lp.x) / 16., 1. - lp.y)).r;
          float b = cl * cl * (.3 + 1.2 * trail) + trail * .07;
          vec3 code = mix(vec3(0., .33, .42), vec3(.6, 1., .95), trail * trail) * glyph * b * 1.7;
        
          // --- contours of what is in the picture (Sobel)
          vec2 px = 1.3 / uVid;
          float tl = lum(uv + px * vec2(-1, -1)), tc = lum(uv + px * vec2(0, -1)), tr = lum(uv + px * vec2(1, -1));
          float ml = lum(uv + px * vec2(-1, 0)),                                     mr = lum(uv + px * vec2(1, 0));
          float bl = lum(uv + px * vec2(-1, 1)),  bc = lum(uv + px * vec2(0, 1)),  br = lum(uv + px * vec2(1, 1));
          float gx = tr + 2. * mr + br - tl - 2. * ml - bl, gy = bl + 2. * bc + br - tl - 2. * tc - tr;
          float edge = smoothstep(.1, .38, length(vec2(gx, gy)));
        
          // --- relief lines: iso-brightness contours drift like a topographic scan
          float L = lum(uv), f = fract(L * 7. - uT * .06), dl = min(f, 1. - f);
          float iso = (1. - smoothstep(0., .045, dl)) * smoothstep(.08, .45, L);
        
          // --- sweep line + grid
          float sq = (r - fract(uT * .16)) * 38.; float sw = exp(-sq * sq);
          float gs = 56. * uDpr; vec2 gm = mod(p, gs);
          float grid = (min(gm.x, gm.y) < uDpr) ? 1. : 0.;
        
          vec3 dig = vec3(0., .018, .03) + code
                   + vec3(.35, .95, 1.) * edge * (.75 + .9 * sw)
                   + vec3(0., .55, .75) * iso * .35
                   + vec3(0., .25, .3) * grid * .14
                   + vec3(.2, .8, 1.) * sw * .07;
          dig *= .86 + .14 * sin(p.y * 1.5708 / uDpr);
        
          // --- reveal mask. f: signed distance to the union of pressed spots (inside > 0).
          float sd = -1e5;
          for (int i = 0; i < 24; i++) { if (i >= uN) break; sd = max(sd, uP[i].z - length(p - uP[i].xy)); }
          float fF = uF.z - length(p - uF.xy);
          float w = 1.5 * uDpr;
          float a = smoothstep(-w, w, sd), bF = smoothstep(-w, w, fF);
          float m = a + bF - 2. * a * bF;                // switched on: pressing shows the real picture again
          float q1 = sd / (2.5 * uDpr), q2 = fF / (2.5 * uDpr), q3 = (sd - 10. * uDpr) / (8. * uDpr);
          float ring = (uN > 0 ? exp(-q1 * q1) : 0.) + (uF.z > 1. ? exp(-q2 * q2) : 0.);
          float ab = uN > 0 ? exp(-q3 * q3) : 0.;
          dig.r += ab * .25; dig.b += ab * .35;
          float A = clamp(max(m, min(ring, 1.) * .85), 0., 1.);
          o = vec4(mix(orig, dig, m) + vec3(.45, 1., 1.) * min(ring, 1.) * .85, A);
        }`;
        const sh = (type, src) => { const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x);
          if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
        const pr = gl.createProgram();
        gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
        gl.linkProgram(pr); gl.useProgram(pr);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        U = n => gl.getUniformLocation(pr, n);
        const tex = unit => { const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, x);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return x; };
        tV = tex(0); tex(1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
        gl.uniform1i(U('uV'), 0); gl.uniform1i(U('uG'), 1);
        gl.clearColor(0, 0, 0, 0);
      } catch (e) { dead = true; gl = null; return false; }
      v.after(cv);
      return true;
    }
    let dpr = 1, W = 0, H = 0;
    function size() {
      const r = stage.getBoundingClientRect(); dpr = Math.min(devicePixelRatio || 1, 1.5);
      if (r.width === W && r.height === H && cv.width) return; W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); gl.viewport(0, 0, cv.width, cv.height);
    }

    const LENS = 170, FING = 62, LIFE = .8;
    let mx = 0, my = 0, down = false, touch = false, lensR = 0, trail = [];
    let full = false, fx = 0, fy = 0, FR = 0, taps = 0, lastT = 0, lx = 0, ly = 0, shown = false, running = false, pulseOff = 0, fast = false;
    const now_ = () => performance.now() / 1000;
    const local = (x, y) => { const r = stage.getBoundingClientRect(); return [x - r.left, y - r.top]; };
    const skip = e => !started || e.target.closest('a,button,input,.pr-scrub,.pr-sheet,.pr-gate,.pr-replay,.pr-sound,.pr-nav');
    function begin(cx, cy, isTouch) {
      if (!init()) return;
      const [x, y] = local(cx, cy);
      mx = x; my = y; down = true; touch = isTouch;
      const t = now_();
      taps = (t - lastT < .5 && Math.hypot(x - lx, y - ly) < 80) ? taps + 1 : 1;
      lastT = t; lx = x; ly = y;
      if (taps === 3) { taps = 0; full = !full; fx = x; fy = y; }
      if (touch) trail.push({ x, y, t });
      wake();
    }
    function move(cx, cy) {
      const [x, y] = local(cx, cy); mx = x; my = y;
      if (down && touch) { const l = trail[trail.length - 1];
        if (!l || Math.hypot(x - l.x, y - l.y) > 14) { trail.push({ x, y, t: now_() }); if (trail.length > 22) trail.shift(); } }
    }
    function end() { if (down && touch) trail.push({ x: mx, y: my, t: now_() }); down = false; }
    // fingers: touch events, passive, so a swipe still scrolls the page
    const P_ = { passive: true };
    root.addEventListener('touchstart', e => { if (skip(e) || e.touches.length > 1) return; const p = e.touches[0]; begin(p.clientX, p.clientY, true); }, P_);
    root.addEventListener('touchmove', e => { if (down && touch) { const p = e.touches[0]; move(p.clientX, p.clientY); } }, P_);
    root.addEventListener('touchend', e => { if (!e.touches.length) end(); }, P_);
    root.addEventListener('touchcancel', () => end(), P_);
    // mouse and pen
    root.addEventListener('pointerdown', e => { if (e.pointerType === 'touch' || e.button || skip(e)) return; begin(e.clientX, e.clientY, false); });
    addEventListener('pointermove', e => { if (e.pointerType !== 'touch' && down) move(e.clientX, e.clientY); });
    addEventListener('pointerup', e => { if (e.pointerType !== 'touch') end(); });
    root.addEventListener('mousedown', e => { if (e.detail > 1 && !skip(e)) e.preventDefault(); });   // no text selection on a triple click

    const P = new Float32Array(72);
    let last = 0;
    function wake() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(draw); } }
    function draw(now) {
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      size();
      const diag = Math.hypot(W, H), ts = now_();
      if (pulseOff && now > pulseOff) { pulseOff = 0; full = false; }
      FR += ((full ? diag * 1.05 : 0) - FR) * (1 - Math.exp(-dt * (fast ? 7 : 3.2)));
      if (fast && !full && FR < .5) fast = false;
      lensR += ((down && !touch ? LENS : 0) - lensR) * (1 - Math.exp(-dt * 12));
      trail = trail.filter(p => ts - p.t < LIFE);
      let n = 0;
      const put = (x, y, r) => { if (r > .5 && n < 24) { P[n*3] = x * dpr; P[n*3+1] = (H - y) * dpr; P[n*3+2] = r * dpr; n++; } };
      if (lensR > .5) put(mx, my, lensR);
      if (down && touch) put(mx, my, FING);
      for (const p of trail) { const k = 1 - (ts - p.t) / LIFE; put(p.x, p.y, FING * Math.sqrt(k) * (down ? 1 : k)); }
      const on = n > 0 || FR > .5 || full;
      if (on && v.readyState >= 2 && v.videoWidth) {
        if (!shown) { shown = true; cv.classList.add('on'); }
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tV);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v);
        gl.uniform2f(U('uVid'), v.videoWidth, v.videoHeight);
        gl.uniform2f(U('uRes'), cv.width, cv.height);
        gl.uniform3fv(U('uP'), P); gl.uniform1i(U('uN'), n);
        gl.uniform3f(U('uF'), fx * dpr, (H - fy) * dpr, FR * dpr);
        gl.uniform1f(U('uT'), now / 1000);
        gl.uniform1f(U('uCell'), 14 * dpr);
        gl.uniform1f(U('uDpr'), dpr);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      if (!on) { if (shown) { shown = false; cv.classList.remove('on'); gl.clear(gl.COLOR_BUFFER_BIT); } running = false; return; }   // nothing to show: rest
      requestAnimationFrame(draw);
    }
    // a transition: the whole picture goes to code from the centre and comes back (Yanis' last line -> his dance)
    function pulse(hold) {
      if (full || pulseOff || !init()) return;
      size(); fx = W / 2; fy = H / 2; full = true; fast = true; wake();
      pulseOff = performance.now() + hold * 1000;
    }
    return { get full() { return full; }, pulse };
  })();

  const capEl = $('.pr-cap'); let capKey = '';
  function syncCap(t) {
    let k = '';
    if (started) for (const [a, b, i] of CAPS) if (t >= a && t < b) { k = lang() + i; break; }
    if (k === capKey) return; capKey = k;
    if (!k) { capEl.classList.remove('on'); return; }
    capEl.textContent = CAP_TXT[lang()][+k.slice(2)];
    capEl.classList.remove('on'); void capEl.offsetWidth; capEl.classList.add('on');
  }

  /* ---------- the frame loop: words, scrub line, music ---------- */
  let last = performance.now(), lastT = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    const t = wantT != null ? wantT : v.currentTime;
    syncWords(t);
    syncCap(t);
    if (kickTxt) renderKick();
    const p = clamp(t / dur()), goal = dragging ? dragF : p;
    knobF += (goal - knobF) * Math.min(1, dt * (dragging ? 30 : 12));
    scrub.style.setProperty('--p', p.toFixed(4)); scrub.style.setProperty('--k', knobF.toFixed(4));
    const pv = Math.round(p * 100); if (scrub._v !== pv) { scrub._v = pv; scrub.setAttribute('aria-valuenow', pv); }
    root.classList.toggle('at-end', started && ended());
    // the boost: full speed for BOOST_HOLD, then back to 1 over BOOST_EASE (stops short of the end card)
    if (boostLeft > 0) boostLeft = scrubbing || v.paused ? 0 : Math.max(0, boostLeft - dt);
    const near = cues && cues.sheet ? t > cues.sheet.t0 - 1.2 : t > dur() - 3;
    const want = near ? 1 : 1 + (BOOST_RATE - 1) * Math.min(1, boostLeft / BOOST_EASE);
    if (Math.abs(want - rate) > .04 || (want === 1 && rate !== 1)) { rate = want; v.playbackRate = rate; }
    if (!boostLeft && root.classList.contains('boost')) root.classList.remove('boost');
    root.classList.toggle('peek-off', !started || near || ended());
    // the digital look as a transition, when he has finished speaking and the dance comes in
    const vz = cues && cues.voice && cues.voice.length > 1 ? cues.voice[cues.voice.length - 1][1] - .62 : null;
    if (vz && !RM && !scrubbing && !v.paused && lastT < vz && t >= vz && t - vz < .3) code.pulse(.55);
    lastT = t;
    if (mGain) {
      const talk = soundOn && !scrubbing && !v.paused && talking(t);
      mVol += ((soundOn ? (talk ? .16 : .62) : 0) - mVol) * Math.min(1, dt * (mVol < .05 ? 1.2 : 2.5));
      mGain.gain.value = music ? mVol : 0;
    }
  }
  requestAnimationFrame(frame);
  window.__filmDbg = () => ({ music: !!music, actx: actx && actx.state, mVol: +mVol.toFixed(2), t: v.currentTime, dur: v.duration, paused: v.paused, muted: v.muted, rs: v.readyState, scrubbing, shownI, src: v.currentSrc });
})();
