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
      ['Your turn.', 'Your clone. Your first campaign. 15 minutes to start.', 'The invitation']
    ],
    fr: [
      ['Je ne peux pas\nêtre partout.', 'Monaco, 19 h 42.', 'L’arrivée'],
      ['Je n’étais\npas là.', 'Chaque image que vous venez de voir a été générée. Moi aussi.', 'La révélation'],
      ['Et les cold emails\nse ressemblent tous.', '10 000 messages. Même taille. Même silence.', 'Le bruit'],
      ['Mais mon réseau\nvaut de l’or.', 'Chaque contact mérite un message fait pour lui.', 'L’or'],
      ['Alors je me\nsuis cloné.', 'Mon clone IA parle à chacun. À son nom, dans sa langue.', 'Le clone'],
      ['Maintenant, je suis\nlà où ils sont.', 'Une vidéo rien que pour eux. WhatsApp, LinkedIn, email.', 'La livraison'],
      ['À vous.', 'Votre clone. Votre première campagne. 15 minutes pour commencer.', 'L’invitation']
    ]
  };
  const COPY_X = {
    en: { '0a': ['I trust what I bring\nto the table.', '', 'The arrival'], '0c': ['My clients deserve\nthe best service.', '', 'The arrival'] },
    fr: { '0a': ['J’ai confiance en ce\nque j’apporte.', '', 'L’arrivée'], '0c': ['Mes clients méritent\nle meilleur service.', '', 'L’arrivée'] }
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
  root.classList.add('calm', 'baked');

  let musicBytes = null;
  const loadMusic = () => musicBytes || (musicBytes = root.dataset.music ? fetch(root.dataset.music).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }) : Promise.reject());
  setTimeout(() => loadMusic().catch(() => { musicBytes = null; }), 2500);
  let cues = null, started = false, soundOn = false, music = null, mGain = null, actx = null, mVol = 0;
  fetch(base + (PORTRAIT ? '-m' : '') + '.json', { cache: 'no-cache' }).then(r => r.json()).then(j => { cues = j; }).catch(() => { cues = { lines: [], voice: [], sheet: null }; });

  /* ---------- the words ---------- */
  const linesEl = $('.pr-lines'), subEl = $('.pr-sub'), kickEl = $('.pr-kick'), countEl = $('.pr-count b'), sheetEl = $('.pr-sheet');
  let shownI = -2, shownLang = '', goneOn = false, kickTxt = '', lineT0 = 0;
  function buildLine(k, hold) {   // hold: lay the line out invisibly, so what is already on screen keeps its place
    const xk = typeof k === 'string', b = xk ? parseInt(k, 10) : k;
    const [h, sub, label] = xk ? COPY_X[lang()][k] : COPY[lang()][k];
    const old = linesEl.querySelector('.pr-line:not(.out)');
    if (old) { if (old.classList.contains('gone')) old.remove(); else { old.classList.remove('in'); old.classList.add('out'); setTimeout(() => old.remove(), 1400); } }
    const el = document.createElement('h2'); el.className = 'pr-line'; el.setAttribute('aria-label', h.replace('\n', ' '));
    let gi = 0; const nL = h.replace(/\n| /g, '').length;
    el.innerHTML = h.split('\n').map((t, li) => `<span class="ln" aria-hidden="true">${t.split(' ').map(w => `<span class="w">${[...w].map(ch => {
      const i = gi++, d = 60 + li * 120 + i * 20, o = (nL - i) * 5;
      return `<span class="ch" style="--dx:0em;--dy:.3em;--r:0deg;--ry:0deg;--s:1;--j:-0.02em;--d:${d}ms;--o:${o}ms;--i:${i}">${ch}</span>`;
    }).join('')}</span>`).join(' ')}</span>`).join('');
    linesEl.appendChild(el);
    if (hold) el.dataset.held = '1'; else revealLine(el);
    const keepSub = subEl.classList.contains('in') && !subEl.classList.contains('gone') && subEl.textContent === sub;   // already on screen (the opening place line)
    if (!keepSub) { subEl.textContent = sub; subEl.classList.remove('in', 'gone'); void subEl.offsetWidth; subEl.classList.add('in'); }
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
    const c = L[i], gone = c.gone != null && t >= c.gone;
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
      sheetEl.style.setProperty('--sy', `${(48 * (1 - ease(clamp((t - s.t0) / (s.t1 - s.t0) * 1.0)))).toFixed(1)}px`);
    }
  }
  document.addEventListener('exup:lang', () => { shownLang = ''; });

  /* ---------- sound: the voice is in the film; the music runs beside it and dips under the voice ---------- */
  const soundBtn = $('.pr-sound');
  function setSound(on) {
    soundOn = on; soundBtn.classList.toggle('on', on); soundBtn.setAttribute('aria-pressed', String(on));
    v.muted = !on || scrubbing;
    if (on) root.classList.remove('snd-hint');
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
      v.play().then(() => { setSound(false); root.classList.add('snd-hint'); }).catch(() => {
        started = false; root.classList.remove('started'); root.classList.add('needtap');
      });
    });
    if (fromTap === true) setSound(true);
  }
  if (gateEl) gateEl.addEventListener('click', () => start(true));
  let unlocked = false;
  const unlock = e => {
    if (unlocked || !started) return;
    unlocked = true; root.classList.remove('snd-hint'); audioUp();
    if (!e.target.closest('.pr-sound')) setSound(true);   // the Sound button does its own toggling
  };
  ['pointerdown', 'keydown', 'touchend'].forEach(ev => addEventListener(ev, unlock, { capture: true, passive: true }));
  const LOGO_MS = RM ? 300 : 2100;
  const ready = new Promise(ok => { if (v.readyState >= 3) ok(); else { v.addEventListener('canplay', ok, { once: true }); setTimeout(ok, 9000); } });
  Promise.all([ready, new Promise(ok => setTimeout(ok, LOGO_MS))]).then(() => { if (!document.hidden) start(false); else document.addEventListener('visibilitychange', () => start(false), { once: true }); });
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

  /* ---------- the frame loop: words, scrub line, music ---------- */
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    const t = wantT != null ? wantT : v.currentTime;
    syncWords(t);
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
    if (mGain) {
      const talk = soundOn && !scrubbing && !v.paused && talking(t);
      mVol += ((soundOn ? (talk ? .16 : .62) : 0) - mVol) * Math.min(1, dt * (mVol < .05 ? 1.2 : 2.5));
      mGain.gain.value = music ? mVol : 0;
    }
  }
  requestAnimationFrame(frame);
  window.__filmDbg = () => ({ music: !!music, actx: actx && actx.state, mVol: +mVol.toFixed(2), t: v.currentTime, dur: v.duration, paused: v.paused, muted: v.muted, rs: v.readyState, scrubbing, shownI, src: v.currentSrc });
})();
