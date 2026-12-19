/* EXUP · Presenter — "He was never here" in 7 beats.
   01 film: Yanis leaves the GT for the jet
   02 the camera climbs to the miniature, pulls back: it sits on his desk — "He was never here."
   03 back into the board: 10,000 grey emails rise from the tarmac
   04 the field curls into a wall, every email sized and coloured by who it is for
   05 one card flies to camera: Yanis speaks to Michael
   06 the card becomes the jet porthole → down into the pool → the phone on the float
   07 into the phone screen: the booking sheet (Calendly)
   Transition plates crane.mp4 / dive.mp4 are used when present, otherwise image-based fallbacks run.
   Original code (three.js MIT). Generated plates: HeyGen (owned by EXUP), see ASSETS.md. */
import * as THREE from 'three';
import { createVortex, vortexZoom } from './vortex.js?v=2';   // bump when vortex.js changes (old copies may sit in phone caches)

const root = document.getElementById('pres');

const N = 7;
const SEG = [5.2, 4.4, 3.4, 2.8, 2.8, 3.2];          // seconds for transition k → k+1
let CE = .62;                                          // share of transition 01→02 used by the climb
let LE = .3;                                           // share of transition 02→03 before the envelopes take over
let DIVE_AT = 3.2;                                     // s into beat 06 when the pool plate takes over from the porthole
const DESC_AT = .35;                                   // s into beat 06 when the drone descent plate starts
// beat 05 opening: the wax seal becomes Yanis's eye (seal.mp4), the camera pulls out of the pupil onto Yanis (pupil.mp4)
const SEAL_IN = .6, SEAL_OUT = 4.0, PUP_IN = .45, PUP_OUT = 4.3;   // trims (s): static heads / settled tails cut
const EYE_SW = SEAL_OUT - SEAL_IN, EYE_T = EYE_SW + PUP_OUT - PUP_IN;  // s into beat 05: seal → pupil switch, hand-over to Yanis
const SEAL_D = .52, SEAL_Y = -.012;                   // seal diameter and vertical centre in the plate's first frame (× frame height)
const COPY = {                                          // [headline (\n = line break), italic line, chapter label] — Yanis tells it, in the first person
  en: [
    ['I can’t be\nin every room.', 'Monaco, 19:42. One city at a time.', 'The arrival'],
    ['I was\nnever here.', 'Every frame you just watched was generated. Even me.', 'The reveal'],
    ['And cold emails\nall look the same.', '10,000 messages. Same size. Same silence.', 'The noise'],
    ['But my network\nis gold.', 'Every contact deserves a message made for them.', 'The gold'],
    ['So I cloned\nmyself.', 'My AI clone talks to each of them. By name, in their language.', 'The clone'],
    ['Now I’m wherever\nthey are.', 'A video for them alone. WhatsApp, LinkedIn, email.', 'The delivery'],
    ['Your turn.', 'Your clone. Your first campaign. 15 minutes to start.', 'The invitation']
  ],
  fr: [
    ['Je ne peux pas\nêtre partout.', 'Monaco, 19 h 42. Une ville à la fois.', 'L’arrivée'],
    ['Je n’étais\npas là.', 'Chaque image que vous venez de voir a été générée. Moi aussi.', 'La révélation'],
    ['Et les cold emails\nse ressemblent tous.', '10 000 messages. Même taille. Même silence.', 'Le bruit'],
    ['Mais mon réseau\nvaut de l’or.', 'Chaque contact mérite un message fait pour lui.', 'L’or'],
    ['Alors je me\nsuis cloné.', 'Mon clone IA parle à chacun. À son nom, dans sa langue.', 'Le clone'],
    ['Maintenant, je suis\nlà où ils sont.', 'Une vidéo rien que pour eux. WhatsApp, LinkedIn, email.', 'La livraison'],
    ['À vous.', 'Votre clone. Votre première campagne. 15 minutes pour commencer.', 'L’invitation']
  ]
};
// lines between "I can't be in every room" and "I was never here" (short film), shown on the arrival film and the crane
const COPY_X = {
  en: { '0a': ['I trust what I bring\nto the table.', '', 'The arrival'], '0b': ['I just needed\nmore of me.', '', 'The arrival'], '0c': ['So I scaled\nmy presence.', '', 'The arrival'] },
  fr: { '0a': ['J’ai confiance en ce\nque j’apporte.', '', 'L’arrivée'], '0b': ['Il me fallait juste\nplus de moi.', '', 'L’arrivée'], '0c': ['Alors j’ai démultiplié\nma présence.', '', 'L’arrivée'] }
};
const CALM = true;   // sober transitions: no shake, punch or glitch; letters rise in and fade out
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/<>+';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lin = (x, a, b) => clamp((x - a) / (b - a));
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeS = t => .5 - .5 * Math.cos(Math.PI * t);                     // gentle sine in-out for long camera moves
const sm = t => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;
const lang = () => document.documentElement.lang === 'fr' ? 'fr' : 'en';

/* ---------- shared GLSL ---------- */
const CARD = /* glsl */`
vec3 cardBg(vec2 uv, float ca, float t){
  vec3 c = mix(vec3(.80,.30,.20), vec3(.98,.77,.54), smoothstep(.25,1.,uv.y));
  float R = .25 * min(1., ca * 1.15);
  vec2 sp = vec2((uv.x - .5) * ca, uv.y - .47);
  float r = length(sp);
  float disc = smoothstep(R, R - .004, r);
  float yy = (uv.y - (.47 - R)) / (2. * R);
  float band = fract(uv.y * 26. - t * .12);
  float gap = mix(.6, 0., smoothstep(0., .62, yy));
  c = mix(c, vec3(.99,.93,.80), disc * (1. - step(band, gap)));
  c += vec3(.25,.12,.04) * smoothstep(R * 2.2, R, r) * .35;
  float sea = smoothstep(.335, .33, uv.y);
  vec3 s = mix(vec3(.05,.15,.29), vec3(.14,.30,.48), uv.y / .33);
  s += .06 * sin(uv.y * 260. - t * 1.6 + sin(uv.x * 24. + t * .4) * 2.2) * smoothstep(0., .33, uv.y);
  c = mix(c, s, sea);
  return c;
}`;
const KEY = /* glsl */`
// green-screen key for Yanis's plates (dark green): soft matte, choked by a pixel and a half,
// the green (uKey) unmixed from the edge pixels (no dark outline), then the spill pulled out; uPx = 1 / plate size
uniform vec3 uKey; uniform vec2 uPx;
float gkA(vec3 v){ return 1. - smoothstep(.012, .055, v.g - max(v.r, v.b)); }
vec4 keyed(sampler2D tv, vec2 vuv){
  vec2 px = uPx * 1.5;
  vec3 v = texture2D(tv, vuv).rgb;
  float a = gkA(v);
  if (a > .002) {                                   // choke: the matte pulled in by ~1.5 px, so no green rim survives
    float mn = min(min(gkA(texture2D(tv, vuv + vec2(px.x, 0.)).rgb), gkA(texture2D(tv, vuv - vec2(px.x, 0.)).rgb)),
                   min(gkA(texture2D(tv, vuv + vec2(0., px.y)).rgb), gkA(texture2D(tv, vuv - vec2(0., px.y)).rgb)));
    a = min(a, mn + .08);
  }
  vec3 K = uKey;
  float aa = max(a, .15);
  vec3 f = clamp((v - (1. - aa) * K) / aa, 0., 1.);
  f.g = min(f.g, (f.r + f.b) * .5 + .03 * a);       // spill out (all the way at the edge)
  float l = dot(f, vec3(.3, .55, .15)); f = mix(vec3(l), f, mix(.55, 1., a));   // edge pixels lose their colour cast
  return vec4(f, a * a * (3. - 2. * a));
}`;
const QUAD_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy * 2., 0., 1.); }';
const RECT_VS = `uniform vec4 uRect; uniform vec2 uCss; uniform float uRot; varying vec2 vUv;
  void main(){ vUv = uv; float c = cos(uRot), s = sin(uRot);
    vec2 px = uRect.xy + uRect.zw * .5 + mat2(c, s, -s, c) * ((uv - .5) * uRect.zw);
    gl_Position = vec4(px / uCss * 2. - 1., 0., 1.); }`;

async function exists(url) { try { const r = await fetch(url, { method: 'HEAD' }); return r.ok; } catch (e) { return false; } }

async function boot() {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stage = root.querySelector('.stage');
  const cv = stage.querySelector('canvas.gl'), vxc = stage.querySelector('canvas.vx');
  const subEl = stage.querySelector('.pr-sub'), countEl = stage.querySelector('.pr-count b');
  const mailEl = stage.querySelector('.pr-mail'), sheetEl = stage.querySelector('.pr-sheet'), hintEl = stage.querySelector('.pr-hint');
  const soundBtn = stage.querySelector('.pr-sound'), gateEl = stage.querySelector('.pr-gate');
  const ticks = [...stage.querySelectorAll('.pr-ticks i')];
  const params = new URLSearchParams(location.search);
  const shot = params.has('shot');
  // start gate: the film and the music wait for the first click / tap / key (browsers only allow sound after one)
  let started = shot || !gateEl, soundOn = false, music = null, mGain = null, mVol = 0, actx = null;
  // ---- sound design: everything synthesised live in WebAudio ----
  const SFX = (() => {
    let c = null, out = null, nb = null, whoosh = null, drone = null, queued = [];
    const noise = sec => { const b = c.createBuffer(1, c.sampleRate * sec, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
    const env = (g, t, a, peak, dec) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + dec); };
    function boot(ctx) {
      c = ctx; out = c.createGain(); out.gain.value = 0;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3.5; out.connect(comp).connect(c.destination);
      nb = noise(3);
      // the pivot whoosh: band-passed air, panned around the listener with the camera
      { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.value = 600;
        const g = c.createGain(); g.gain.value = 0; const pn = c.createStereoPanner ? c.createStereoPanner() : null;
        s.connect(f).connect(g); if (pn) g.connect(pn).connect(out); else g.connect(out); s.start(); whoosh = { f, g, pn }; }
      // the sunset bed: warm detuned saws through a closing low-pass
      { const g = c.createGain(); g.gain.value = 0; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520; f.Q.value = .7;
        [55, 55.4, 82.4, 110.2].forEach((fr, i) => { const o = c.createOscillator(); o.type = i < 2 ? 'sawtooth' : 'triangle'; o.frequency.value = fr; const og = c.createGain(); og.gain.value = i < 2 ? .5 : .35; o.connect(og).connect(f); o.start(); });
        f.connect(g).connect(out); drone = { f, g }; }
    }
    const set = (v, x) => { if (c) v.setTargetAtTime(x, c.currentTime, .08); };
    function master(on) { if (out) set(out.gain, on ? .9 : 0); }
    function cancel() { queued.forEach(n => { try { n.stop(); } catch (e) {} }); queued = []; }
    // a tiny metallic tick as a letter lands
    function tick(t) {
      const s = c.createBufferSource(); s.buffer = nb; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 4200 + Math.random() * 2400; f.Q.value = 9;
      const g = c.createGain(); env(g, t, .002, .05, .045); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 2, .08);
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = 2600 + Math.random() * 900; const og = c.createGain(); env(og, t, .001, .018, .06);
      o.connect(og).connect(out); o.start(t); o.stop(t + .1); queued.push(s, o);
    }
    // the low thud when the title is complete
    function thud(t) {
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(92, t); o.frequency.exponentialRampToValueAtTime(42, t + .35);
      const g = c.createGain(); env(g, t, .006, .32, .55); o.connect(g).connect(out); o.start(t); o.stop(t + .7);
      const s = c.createBufferSource(); s.buffer = nb; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260; const sg = c.createGain(); env(sg, t, .004, .12, .25);
      s.connect(f).connect(sg).connect(out); s.start(t, Math.random(), .4); queued.push(o, s);
    }
    function letters(lands) {           // ms after now when each letter settles
      if (!c) return; cancel(); const t0 = c.currentTime; let last = 0;
      lands.forEach(ms => { tick(t0 + ms / 1000); last = Math.max(last, ms); });
      if (lands.length) thud(t0 + last / 1000 + .09);
    }
    // the wax: a dull little pop
    function pop(t = c && c.currentTime) {
      if (!c) return;
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(210, t); o.frequency.exponentialRampToValueAtTime(58, t + .09);
      const g = c.createGain(); env(g, t, .003, .26, .14); o.connect(g).connect(out); o.start(t); o.stop(t + .25);
      const s = c.createBufferSource(); s.buffer = nb; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; const sg = c.createGain(); env(sg, t, .001, .08, .04);
      s.connect(f).connect(sg).connect(out); s.start(t, Math.random(), .08);
    }
    // the sun rises: a swelling riser, a curtain going up
    function riser(dur = 1.5) {
      if (!c) return; const t = c.currentTime;
      const s = c.createBufferSource(); s.buffer = nb; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2.2;
      f.frequency.setValueAtTime(220, t); f.frequency.exponentialRampToValueAtTime(5200, t + dur);
      const g = c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.22, t + dur); g.gain.exponentialRampToValueAtTime(.0001, t + dur + .5);
      s.connect(f).connect(g).connect(out); s.start(t, 0, dur + .6);
      [110, 164.8, 220].forEach((fr, i) => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(fr, t); o.frequency.exponentialRampToValueAtTime(fr * 2, t + dur);
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(300, t); lp.frequency.exponentialRampToValueAtTime(3000, t + dur);
        const og = c.createGain(); og.gain.setValueAtTime(.0001, t); og.gain.exponentialRampToValueAtTime(.05, t + dur); og.gain.exponentialRampToValueAtTime(.0001, t + dur + .4);
        o.connect(lp).connect(og).connect(out); o.start(t); o.stop(t + dur + .5); });
    }
    // the gold: a shower of little bells
    function chimes(n = 26, span = 1.8) {
      if (!c) return; const t0 = c.currentTime, scale = [1760, 1975.5, 2217.5, 2637, 2960, 3520, 3951, 4434.9];
      for (let i = 0; i < n; i++) {
        const t = t0 + Math.pow(Math.random(), 1.4) * span, fr = scale[Math.floor(Math.random() * scale.length)] * (Math.random() < .25 ? .5 : 1);
        const pn = c.createStereoPanner ? c.createStereoPanner() : null; if (pn) pn.pan.value = Math.random() * 1.6 - .8;
        [[1, .05], [2.76, .018], [5.4, .008]].forEach(([m, a]) => { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = fr * m;
          const g = c.createGain(); env(g, t, .002, a, 1.1 / m + .3); o.connect(g); if (pn) g.connect(pn); else g.connect(out); o.start(t); o.stop(t + 1.6); });
        if (pn) pn.connect(out);
      }
    }
    function frame(o) {                  // per-frame: the pivot whoosh and the sunset bed
      if (!c) return;
      set(whoosh.g.gain, Math.min(.22, o.rotV * .9)); set(whoosh.f.frequency, 380 + Math.min(4200, o.rotV * 9000));
      if (whoosh.pn) set(whoosh.pn.pan, Math.sin(o.rotP) * .9);
      set(drone.g.gain, o.drone * .1); set(drone.f.frequency, 120 + 640 * (1 - o.sink));
    }
    return { boot, master, letters, pop, riser, chimes, frame };
  })();
  // urgency: how hard the visitor pushes (taps, keys, wheel energy) — it decides how fast a running animation fast-forwards
  let urg = 0; const bump = a => { urg = Math.min(12, urg + a); };
  addEventListener('wheel', e => { if (started && e.deltaY > 0) bump(Math.min(.9, e.deltaY * (e.deltaMode ? 16 : 1) / 260)); }, { passive: true });
  if (shot) root.classList.add('shot', 'started');
  if (CALM) root.classList.add('calm');
  const setSound = on => { soundOn = on; SFX.master(on); soundBtn.classList.toggle('on', on); soundBtn.setAttribute('aria-pressed', String(on)); if (music && on && music.paused) music.play().catch(() => {}); };
  function start() {
    if (started) return; started = true; root.classList.add('started');
    setTimeout(() => { shown = -1; setLine(0, performance.now()); }, 450);   // the first line flies in as the gate clears
    const src = root.dataset.music;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}   // iPhone: music plays even with the silent switch on
    try { const AC = window.AudioContext || window.webkitAudioContext; actx = new AC(); actx.resume(); SFX.boot(actx); } catch (e) { actx = null; }
    if (src) {
      music = new Audio(src); music.loop = true; music.preload = 'auto';
      music.preservesPitch = false; music.webkitPreservesPitch = false; music.mozPreservesPitch = false;   // pushed like a record: pitch follows speed
      try { mGain = actx.createGain(); mGain.gain.value = 0; actx.createMediaElementSource(music).connect(mGain).connect(actx.destination); }
      catch (e) { mGain = null; music.volume = 0; }
      music.play().catch(() => {});
    }
    setSound(true);
  }
  if (gateEl) { gateEl.addEventListener('click', start); if (started) gateEl.remove(); }
  document.addEventListener('visibilitychange', () => { if (!music) return; if (document.hidden) music.pause(); else if (soundOn) music.play().catch(() => {}); });

  /* ---------- navigation ---------- */
  // the short film (default): tarmac → miniature → through a porthole of the little jet → the seal → Yanis → … (beats 03–04 left out); ?long plays all seven
  const SHORT = !params.has('long');
  const SEQ = SHORT ? [0, 1, 4, 5, 6] : [0, 1, 2, 3, 4, 5, 6];
  const nb = (t, d) => { const i = SEQ.indexOf(t); const j = i < 0 ? SEQ.findIndex(x => x >= t) - (d < 0 ? 1 : 0) : i + d; return SEQ[clamp(j, 0, SEQ.length - 1)]; };
  let target = 0, shown = -1;
  const inView = () => { const r = root.getBoundingClientRect(); return r.top <= 2 && r.bottom >= innerHeight - 2; };
  const beatTop = k => root.offsetTop + Math.max(0, SEQ.indexOf(k)) * (root.offsetHeight - innerHeight) / (SEQ.length - 1);
  // step mode: inside a frame (artifact preview, embeds) or with ?step, beats advance by wheel notch / swipe / key, not by page scroll
  let embedded = false; try { embedded = window.self !== window.top; } catch (e) { embedded = true; }
  // phones get the "stories" mode: the film holds the screen (no page scroll, no fling, no address-bar jumps);
  // swipe up speeds it up, swipe down goes back a beat, a tap nudges it; the page frees up on the last beat
  const PHONE = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) <= 600;
  const STEP = !shot && (embedded || params.has('step') || (PHONE && params.has('stories')));   // stories mode on test: exup.world/?stories (phones)
  const atEnd = () => target === N - 1 && Math.abs(P - (N - 1)) < 1e-6;
  const pageBelow = () => scrollY > root.offsetTop + 4;
  if (STEP && PHONE && hintEl) hintEl.innerHTML = 'Swipe <span>↑</span>';
  if (STEP) root.classList.add('step');
  const go = k => { if (!started) { start(); return; } k = clamp(k, 0, N - 1); if (!SEQ.includes(k)) k = nb(k, 1); if (STEP) { target = k; return; } scrollTo({ top: beatTop(k), behavior: RM ? 'auto' : 'smooth' }); };
  const readScroll = () => {
    if (shot || STEP) return;
    const r = root.getBoundingClientRect(), room = r.height - innerHeight;
    if (!(room > 1)) return;
    target = started ? SEQ[Math.round(clamp(-r.top / room) * (SEQ.length - 1))] : 0;
  };
  addEventListener('scroll', readScroll, { passive: true }); readScroll();
  if (STEP) {
    let acc = 0, lock = 0;
    const step = d => { if (!started) return; const now = performance.now(); if (now < lock) return; lock = now + 750; go(nb(target, d)); };
    // forward: the wheel drives the film's speed (see bump); backward: one beat back
    stage.addEventListener('wheel', e => {
      e.preventDefault(); if (e.deltaY > 0) { acc = 0; return; } acc += e.deltaY;
      if (acc < -30) { step(-1); acc = 0; }
    }, { passive: false });
    let ty = null;
    let tt0 = 0;
    stage.addEventListener('touchstart', e => { if (e.target.closest('.pr-nav')) { ty = null; return; } ty = e.touches[0].clientY; tt0 = performance.now(); }, { passive: true });
    let tyL = null;
    stage.addEventListener('touchmove', e => { if (atEnd()) { tyL = null; return; } e.preventDefault(); const y = e.touches[0].clientY; if (tyL != null && started && tyL - y > 0) bump(Math.min(.9, (tyL - y) / 180)); tyL = y; }, { passive: false });
    stage.addEventListener('touchend', e => { if (ty == null) return; const dy = ty - e.changedTouches[0].clientY; if (!(atEnd() && pageBelow())) { if (dy < -36) step(-1); else if (Math.abs(dy) < 10 && !e.target.closest('a,button')) bump(1.1); } ty = null; tyL = null; }, { passive: true });
  }
  addEventListener('keydown', e => {
    if ((!STEP && !inView()) || e.target.closest('input,textarea,select')) return;
    if (!started && ['Enter', ' ', 'ArrowDown', 'ArrowRight', 'PageDown'].includes(e.key)) { e.preventDefault(); start(); return; }
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); if (STEP) bump(1.2); else go(nb(target, 1)); }
    if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); go(nb(target, -1)); }
  });
  // a click anywhere on the picture speeds the film up, at the rhythm of the clicks
  stage.addEventListener('click', e => { if (started && !e.target.closest('a,button,.pr-sheet,.pr-nav')) bump(1.2); });
  ticks.forEach((t, i) => t.addEventListener('click', () => go(SEQ[i])));
  /* ---------- the scrub line: a point you drag; the film follows the finger, at the finger's speed ---------- */
  const scrub = stage.querySelector('.pr-scrub');
  let dragging = false, dragF = 0, scrubK = 0;
  const NS = SEQ.length - 1;
  function progIdx() {                     // where the film is, on the line (0 … SEQ.length − 1)
    if (!started) return 0;
    if (P <= 0) return .6 * Math.min(1, (vArr.currentTime || 0) / (vArr.duration || 10));
    if (P < 1) return .6 + .4 * P;
    if (SHORT && P < 4) return warp && vMaq && vMaq.duration ? 1 + Math.min(1, vMaq.currentTime / vMaq.duration) : 1;
    for (let j = 0; j < NS; j++) if (P < SEQ[j + 1]) return j + (P - SEQ[j]) / (SEQ[j + 1] - SEQ[j]);
    return NS;
  }
  if (scrub) {
    const xToF = e => { const r = scrub.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width); };
    const aim = (f, dir) => { const idx = f * NS; if (!dir) dir = idx >= progIdx() ? 1 : -1; const j = dir > 0 ? Math.ceil(idx - .2) : Math.floor(idx + .2); const k = SEQ[clamp(j, 0, NS)]; if (k === target) return; target = k; if (!STEP) scrollTo({ top: beatTop(k), behavior: 'auto' }); };   // instant: the film itself does the moving, the page just agrees
    scrub.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation();
      if (!started) { start(); return; }
      dragging = true; scrub.classList.add('drag'); try { scrub.setPointerCapture(e.pointerId); } catch (x) {}
      dragF = xToF(e); aim(dragF); bump(.8);
    });
    scrub.addEventListener('pointermove', e => {
      if (!dragging) return;
      const f = xToF(e), df = f - dragF; dragF = f;
      if (Math.abs(df) < .002) return;
      if (df > 0) bump(Math.min(2, df * 40));   // the faster you drag, the faster it plays
      aim(f, df > 0 ? 1 : -1);
    });
    const end = () => { if (!dragging) return; dragging = false; scrub.classList.remove('drag'); };
    scrub.addEventListener('pointerup', end); scrub.addEventListener('pointercancel', end); scrub.addEventListener('lostpointercapture', end);
    ['touchstart', 'touchmove', 'touchend'].forEach(ev => scrub.addEventListener(ev, e => e.stopPropagation(), { passive: true }));
    scrub.addEventListener('keydown', e => { if (e.key === 'Home') { e.preventDefault(); go(SEQ[0]); } if (e.key === 'End') { e.preventDefault(); go(SEQ[NS]); } });
  }
  function drawScrub(dt) {
    if (!scrub) return;
    const p = clamp(progIdx() / NS), goal = dragging ? dragF : p;
    scrubK += (goal - scrubK) * Math.min(1, dt * (dragging ? 24 : 8));
    scrub.style.setProperty('--p', p.toFixed(4)); scrub.style.setProperty('--k', scrubK.toFixed(4));
    const v = Math.round(p * 100); if (scrub._v !== v) { scrub._v = v; scrub.setAttribute('aria-valuenow', v); }
  }

  /* ---------- headline: lines rise from a mask out of blur while the tracking closes (luxe);
     the chapter label decodes (tech) ---------- */
  const linesEl = stage.querySelector('.pr-lines'), kickEl = stage.querySelector('.pr-kick');
  let lineT0 = 0, lineDone = true, kickTxt = '', kick = 0;
  let hideT = 0;
  function buildLine(k) {
    const xk = typeof k === 'string', b = xk ? parseInt(k, 10) : k;
    const [h, sub, label] = xk ? COPY_X[lang()][k] : COPY[lang()][k];
    const old = linesEl.querySelector('.pr-line:not(.out)');
    if (old) { if (old.classList.contains('gone')) old.remove(); else { old.classList.remove('in'); old.classList.add('out'); setTimeout(() => old.remove(), 1400); } }
    const el = document.createElement('h2'); el.className = 'pr-line'; el.setAttribute('aria-label', h.replace('\n', ' '));
    // kinetic letters: each one gets its own entry (drop, rise, side, spin), a jump height and a delay — seeded, so a beat always plays the same
    const rnd = n => { const x = Math.sin(n * 127.1 + (b + (xk ? k.charCodeAt(1) : 0)) * 311.7) * 43758.5453; return x - Math.floor(x); };
    let gi = 0; const nL = h.replace(/\n| /g, '').length, lands = [];
    el.innerHTML = h.split('\n').map((t, li) => `<span class="ln" aria-hidden="true">${t.split(' ').map(w => `<span class="w">${[...w].map(ch => {
      const i = gi++, a = rnd(i), b = rnd(i + 50), c = rnd(i + 100), kind = Math.floor(rnd(i + 150) * 4);
      const [dx, dy, r, ry, sc] = CALM ? [0, .3, 0, 0, 1] : kind === 0 ? [(a - .5) * .8, -(1.4 + b * 1.6), (c - .5) * 50, 0, .8]          // drops from above
        : kind === 1 ? [(a - .5) * .6, 1.3 + b * 1.4, (c - .5) * 30, 0, .6]                                        // springs up from below
        : kind === 2 ? [(a < .5 ? -1 : 1) * (2 + b * 4), (c - .5) * 1.2, (a < .5 ? -1 : 1) * (30 + c * 50), 0, 1.3]  // slides in from the side, spinning
        : [(a - .5) * 1.2, (b - .5) * .8, 0, (c < .5 ? -1 : 1) * (100 + a * 80), .3];                                // flips in on its axis
      const d = CALM ? 60 + li * 120 + i * 20 : 60 + li * 140 + i * 26 + rnd(i + 200) * 110, o = CALM ? (nL - i) * 5 : (nL - i) * 14; lands.push(d + (CALM ? 900 : 1150 * .78));
      return `<span class="ch" style="--dx:${dx.toFixed(2)}em;--dy:${dy.toFixed(2)}em;--r:${r.toFixed(1)}deg;--ry:${ry.toFixed(0)}deg;--s:${sc};--j:${CALM ? '-0.02' : (-.1 - b * .16).toFixed(3)}em;--d:${d.toFixed(0)}ms;--o:${o}ms;--i:${i}">${ch}</span>`;
    }).join('')}</span>`).join(' ')}</span>`).join('');
    linesEl.appendChild(el); void el.offsetWidth; el.classList.add('in'); root.classList.remove('lit'); void root.offsetWidth; root.classList.add('lit');   // dim the scene, light the words
    if (started && !shot && soundOn) SFX.letters(lands);
    // the words leave once read, so the picture gets its light back (the last line, the invitation, stays)
    clearTimeout(hideT); root.classList.remove('quiet');
    if (!RM && !shot && b < N - 1) hideT = setTimeout(() => { el.classList.add('gone'); subEl.classList.add('gone'); root.classList.add('quiet'); }, Math.max(...lands) + 1500 + (xk ? 1600 : k === 0 ? (CALM ? 2400 : 3400) : 2500));
    subEl.textContent = sub; subEl.classList.remove('in', 'gone'); void subEl.offsetWidth; subEl.classList.add('in');
    kickTxt = label.toUpperCase();
    countEl.textContent = String(b + 1).padStart(2, '0');
    ticks.forEach((t, i) => t.classList.toggle('on', SEQ[i] === b));
    root.dataset.beat = b; kick = 1;
  }
  function renderLine(age) {             // decodes the chapter label; age in ms since the line changed
    let out = '', done = true;
    for (let i = 0; i < kickTxt.length; i++) {
      const ch = kickTxt[i], settle = 420 + i * 38;
      if (age < 200 + i * 20) { out += '\u2007'; done = false; }
      else if (age >= settle || ch === ' ') out += ch;
      else { out += GLYPHS[(Math.floor(age / 50) * 7 + i * 13) % GLYPHS.length]; done = false; }
    }
    kickEl.textContent = out;
    return done;
  }
  function setLine(k, now) { if (k === shown) return; shown = k; buildLine(k); lineT0 = now; lineDone = false; }
  document.addEventListener('exup:lang', () => { const k = shown; shown = -1; setLine(k, performance.now()); });
  setLine(0, performance.now());
  /* ---------- now and then, the letters answer the visitor's gesture: a wave, a spread or a lean ---------- */
  if (!RM && !shot && !CALM) {
    let env = 0, mode = 0, dir = 1, tR = 0, raf = 0, prev = 0;
    const kickIt = (amt, d) => {
      const now = performance.now();
      if (env < .05) { if (Math.random() > .6) return; mode = Math.floor(Math.random() * 3); tR = now; }   // not every time
      if (d) dir = d; env = Math.min(1, env + amt);
      if (!raf) raf = requestAnimationFrame(tick);
    };
    function tick(now) {
      raf = 0; const dt = Math.min(.05, (now - (prev || now)) / 1000); prev = now;
      env *= Math.exp(-dt * 2.4);
      const words = linesEl.querySelectorAll('.pr-line.in:not(.gone) .w'), n = words.length, t = (now - tR) / 1000, on = env > .004;
      words.forEach((w, i) => {
        if (!on) { w.style.transform = ''; return; }
        const ph = t * 10 - i * .9;
        w.style.transform = mode === 0 ? `translate3d(0,${(-.3 * env * Math.sin(ph)).toFixed(3)}em,0) rotate(${(5 * env * Math.sin(ph + 1)).toFixed(2)}deg)`    // a wave runs through the words
          : mode === 1 ? `translate3d(${((i - (n - 1) / 2) * .24 * env).toFixed(3)}em,${(-.08 * env * Math.sin(t * 14 + i)).toFixed(3)}em,0) scale(${(1 + .08 * env).toFixed(3)})`   // they spread apart and snap back
          : `translate3d(0,${(dir * .16 * env).toFixed(3)}em,0) skewX(${(-dir * 15 * env).toFixed(2)}deg)`;                                          // the line leans with the scroll
      });
      if (on) raf = requestAnimationFrame(tick); else prev = 0;
    }
    addEventListener('wheel', e => { if (started) kickIt(Math.min(.5, Math.abs(e.deltaY) / 900), Math.sign(e.deltaY)); }, { passive: true });
    let ty = null;
    addEventListener('touchstart', e => { ty = e.touches[0].clientY; }, { passive: true });
    addEventListener('touchmove', e => { if (ty == null || !started) return; const y = e.touches[0].clientY; kickIt(Math.min(.5, Math.abs(ty - y) / 300), Math.sign(ty - y)); ty = y; }, { passive: true });
    addEventListener('pointerdown', () => { if (started) kickIt(.45, 1); }, { passive: true });
  }
  if (RM) {
    root.classList.add('no-gl'); renderLine(1e6);
    addEventListener('scroll', () => { setLine(target, 0); renderLine(1e6); }, { passive: true });
    return;
  }

  /* ---------- renderer & assets ---------- */
  const mobile = matchMedia('(max-width: 760px)').matches;
  // phones and small tablets get 540p plates (≈ 6 MB in all instead of ≈ 33 MB)
  const small = mobile || (matchMedia('(pointer: coarse)').matches && Math.max(screen.width, screen.height) <= 1180);
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, premultipliedAlpha: true });
  // resolution: capped, then tuned live to the machine (see the frame-time governor in frame())
  const DPR_MAX = Math.min(devicePixelRatio, mobile ? 1.25 : 1.5), DPR_MIN = Math.min(devicePixelRatio, mobile ? .75 : 1);   // phones: far fewer pixels
  // film capture (tools/film/record.py sets __capture): full device resolution, no governor
  let dprNow = window.__capture ? devicePixelRatio : DPR_MAX;
  renderer.setPixelRatio(dprNow);
  renderer.autoClear = false;
  const loader = new THREE.TextureLoader();
  const A = 'assets/v3/presenter/';
  const [tTop, tDesk, tPoster] = await Promise.all([small ? 'topdown-m.jpg' : 'topdown.jpg', small ? 'desk-m.jpg' : 'desk.jpg', shot ? 'arrival-end.jpg' : 'arrival-poster.jpg'].map(f => loader.loadAsync(A + f)));
  for (const t of [tTop, tDesk]) { t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; }
  // every plate starts with its metadata only; the frames are fetched just before their scene (see warm())
  const mkVid = (src, loop, eager = false) => { const v = document.createElement('video'); Object.assign(v, { src, muted: true, loop, playsInline: true, preload: eager || shot ? 'auto' : 'metadata', crossOrigin: 'anonymous' }); v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); return v; };
  const M = n => A + n + (small ? '-m.mp4' : '.mp4');
  const warm = (...vs) => vs.forEach(v => { if (v && v.preload !== 'auto') { v.preload = 'auto'; try { v.load(); } catch (e) {} } });
  const vArr = mkVid(A + (small ? 'arrival-m.mp4' : 'arrival.mp4'), false, true);
  const vY = mkVid(M('yanis-gs'), true);
  const tArr = new THREE.VideoTexture(vArr), tY = new THREE.VideoTexture(vY);
  // optional generated transition plates (first frame / last frame matched)
  // which generated plates are shipped: declared on the section (no network probe), otherwise probed
  const declared = root.dataset.plates != null ? root.dataset.plates.split(',').map(x => x.trim()) : null;
  const has = async n => declared ? declared.includes(n) : exists(A + n + '.mp4');
  const [hasCrane, hasDive, hasLap, hasDesc, hasSeal, hasPup] = await Promise.all([has('crane'), has('dive'), SHORT ? false : has('laptop'), has('descent'), has('seal'), has('pupil')]);
  const hasEye = hasSeal && hasPup;
  const vSeal = hasEye ? mkVid(M('seal'), false) : null, tSeal = vSeal ? new THREE.VideoTexture(vSeal) : null;
  const vPup = hasEye ? mkVid(M('pupil'), false) : null, tPup = vPup ? new THREE.VideoTexture(vPup) : null;
  if (vSeal) { vSeal.addEventListener('loadedmetadata', () => { try { vSeal.currentTime = SEAL_IN; } catch (e) {} }); vPup.addEventListener('loadedmetadata', () => { try { vPup.currentTime = PUP_IN; } catch (e) {} }); }
  const vCrane = hasCrane ? mkVid(M('crane'), false) : null, tCrane = vCrane ? new THREE.VideoTexture(vCrane) : null;
  // "Your turn": Yanis's closing message (build your clone, first campaign), played once with his voice, then holding on his last frame
  const vEnd = declared && declared.includes('yanis-end') ? mkVid(M('yanis-end'), false) : null, tEnd = vEnd ? new THREE.VideoTexture(vEnd) : null;
  const KEY_Y = new THREE.Vector3(.108, .254, .159), KEY_END = new THREE.Vector3(.108, .275, .167);
  const vDive = hasDive ? mkVid(M('dive'), false) : null, tDive = vDive ? new THREE.VideoTexture(vDive) : null;
  // the porthole dive (short film): the miniature at rest → into one window of the little jet → the seal plate's first frame
  const vMaq = SHORT && declared && declared.includes('maqdive') ? mkVid(M('maqdive'), false) : null, tMaq = vMaq ? new THREE.VideoTexture(vMaq) : null;
  // drone descent plate: first frame = the porthole (hublot.jpg), last frame = the pool plate's first frame
  const vDesc = hasDesc && vDive ? mkVid(M('descent'), false) : null, tDesc = vDesc ? new THREE.VideoTexture(vDesc) : null;
  if (vDesc) { const fit = () => { if (vDesc.duration) DIVE_AT = DESC_AT + vDesc.duration; }; vDesc.addEventListener('loadedmetadata', fit); fit(); }
  const descDone = () => !vDesc || (shot ? tIn >= DIVE_AT : vDesc.ended || (vDesc.duration && vDesc.currentTime >= vDesc.duration - .06));
  // laptop plate: the miniature is the lid of a laptop that opens onto an inbox; the envelopes rise out of that inbox
  const vLap = hasLap ? mkVid(M('laptop'), false) : null, tLap = vLap ? new THREE.VideoTexture(vLap) : null;
  const tInbox = hasLap ? await loader.loadAsync(A + 'laptop-end.jpg') : null;
  if (vLap) { LE = .55; const fit = () => { if (vLap.duration) SEG[1] = vLap.duration / LE; }; vLap.addEventListener('loadedmetadata', fit); fit(); }
  if (vCrane) { CE = SHORT ? .97 : .6; const fit = () => { if (vCrane.duration) SEG[0] = vCrane.duration / CE; }; vCrane.addEventListener('loadedmetadata', fit); fit(); }
  const vcfg = JSON.parse(root.querySelector('script.vx-cfg').textContent);
  // with the pool plate: the porthole opens straight onto the plate's first frame (David on the float, from above),
  // so the push through the glass lands exactly where the plate starts
  if (hasDive && !hasDesc) vcfg.layers = [{ ...vcfg.layers[0], k: .19 },
    { name: 'dpool', src: A + 'dive-start.jpg', px: 0, py: 0, pr: .001, shape: 'circle', k: .25 }];
  // with the dive plate the vortex starts on the pool (= the plate's last frame); otherwise porthole → pool
  const VL = vcfg.layers, POOL = VL.findIndex(l => l.name === 'pool'), PORT = VL.findIndex(l => l.name === 'porthole');
  if (small) vcfg.layers.forEach(l => { if (/\/vortex\/[a-z]+\.jpg$/.test(l.src)) l.src = l.src.replace(/\.jpg$/, '-m.jpg'); });   // phones: 1280 px stills
  const vx = await createVortex(vxc, { ...vcfg, dpr: mobile ? .9 : 1.25, lazy: !shot });   // stills fetched later, not before the gate

  const NIGHT = new THREE.Color(0x0A1730);
  const NIGHT_GL = `vec3(${NIGHT.r.toFixed(4)},${NIGHT.g.toFixed(4)},${NIGHT.b.toFixed(4)})`;
  const css = { w: 1, h: 1 };
  const buf = new THREE.Vector2();

  /* ---------- 3D world: the miniature tarmac at golden hour → 10,000 paper envelopes → calendar warp ---------- */
  const world = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(40, 1, 0.05, 300);
  const GW = 16, GH = 16 * 1088 / 1920;
  const HAZE = 'vec3(.93,.70,.50)';                       // golden-hour haze: fog and horizon
  const SUN = new THREE.Vector3(-1, .16, -.55).normalize();
  // sky dome: haze at the horizon, dusk above, the low sun on the left
  const skyU = { uSun: { value: SUN.clone() }, uSet: { value: 0 }, uTime: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform vec3 uSun; uniform float uSet, uTime; varying vec3 vDir;
      void main(){ vec3 d = normalize(vDir); float y = d.y;
        vec3 hz = mix(${HAZE}, vec3(.95,.42,.22), uSet);                                   // the horizon burns red as the sun goes down
        vec3 c = mix(hz, mix(vec3(.86,.50,.38), vec3(.42,.16,.24), uSet), smoothstep(.0, .16, y));
        c = mix(c, mix(vec3(.13,.18,.33), vec3(.04,.05,.12), uSet), smoothstep(.14, .62, y));
        float sg = max(dot(d, uSun), 0.), above = smoothstep(-.012, .004, y);
        c += vec3(1.,.66,.38) * (pow(sg, 400.) * .55 + pow(sg, 40.) * .22 + pow(sg, 8.) * .1) * mix(1., .6, uSet) * mix(.35, 1., above) * smoothstep(-.09, .03, uSun.y);
        // the disc: squashed by the air near the horizon, wavering in the heat, darker at the rim, redder as it sinks
        vec3 rt = normalize(cross(uSun, vec3(0., 1., 0.))), up = cross(rt, uSun);
        float low = smoothstep(.07, -.01, uSun.y);
        float ay = dot(d - uSun, up), ax = dot(d - uSun, rt) + sin(ay * 1400. + uTime * 7.) * .00055 * low;
        float r = length(vec2(ax, ay * mix(1., 1.3, low))) / .0215;
        vec3 dc = mix(vec3(1.,.8,.52), vec3(1.,.48,.22), low * .85) * (1.4 - .5 * r * r);
        c = mix(c, dc, smoothstep(1., .93, r) * above);
        c += vec3(1., .5, .25) * .25 * smoothstep(.015, 0., abs(y)) * smoothstep(.5, 0., abs(ax)) * low * (1. - uSet * .5);   // the horizon line glows under it
        gl_FragColor = vec4(c, 1.); }`
  }));
  sky.renderOrder = -10; world.add(sky);
  // infinite tarmac around the miniature (procedural, fades into the haze)
  const NOISE = `float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), f.x), f.y); }`;
  const groundU = { tTop: { value: tTop }, uDim: { value: 0 } };
  const far = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: groundU,
    vertexShader: 'varying vec3 vW; varying float vD; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; vec4 mv = viewMatrix * w; vD = -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float uDim; varying vec3 vW; varying float vD; ${NOISE}
      void main(){ float n = vnoise(vW.xz * 3.) * .5 + vnoise(vW.xz * 11.) * .3 + vnoise(vW.xz * .4) * .2;
        vec3 c = vec3(.50,.34,.25) * (.82 + .3 * n);
        float dash = step(.5, fract(vW.x * .35)) * smoothstep(.05, .0, abs(fract(vW.z * .09) - .5) - .012);
        c = mix(c, vec3(.92,.86,.76), dash * .55);
        c = mix(c, vec3(dot(c, vec3(.33))), uDim * .45) * mix(1., .62, uDim);
        c = mix(c, ${HAZE}, smoothstep(6., 46., vD));
        gl_FragColor = vec4(c, 1.); }`
  }));
  far.position.y = -.004; world.add(far);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(GW, GH).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: groundU, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; varying float vD; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.); vD = -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform sampler2D tTop; uniform float uDim; varying vec2 vUv; varying float vD;
      void main(){ vec3 c = texture2D(tTop, vUv).rgb;
        c = mix(c, vec3(dot(c, vec3(.33))), uDim * .45) * mix(1., .62, uDim);
        c = mix(c, ${HAZE}, smoothstep(6., 46., vD));
        float e = smoothstep(0., .07, vUv.x) * smoothstep(1., .93, vUv.x) * smoothstep(0., .1, vUv.y) * smoothstep(1., .9, vUv.y);
        gl_FragColor = vec4(c, mix(1., e, uDim)); }`
  }));
  ground.renderOrder = -5; world.add(ground);

  const COLS = 100, ROWS = 100, SP = 0.42, TW = 0.34, TH = 0.22, Z0 = 1.5, RB = 3.0;
  const cellX = i => (i - (COLS - 1) / 2) * SP, cellZ = j => 4.6 - j * SP;
  const HI = 50, HJ = 24, HERO = HJ * COLS + HI;
  const aCell = new Float32Array(COLS * ROWS * 2), aRnd = new Float32Array(COLS * ROWS * 3), aHero = new Float32Array(COLS * ROWS);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let j = 0, n = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++, n++) {
    aCell[n * 2] = cellX(i); aCell[n * 2 + 1] = cellZ(j);
    aRnd[n * 3] = rnd(); aRnd[n * 3 + 1] = rnd(); aRnd[n * 3 + 2] = rnd(); aHero[n] = n === HERO ? 1 : 0;
  }
  const instGeo = (w, h) => { const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(w, h)); g.instanceCount = COLS * ROWS;
    g.setAttribute('aCell', new THREE.InstancedBufferAttribute(aCell, 2)); g.setAttribute('aRnd', new THREE.InstancedBufferAttribute(aRnd, 3));
    g.setAttribute('aHero', new THREE.InstancedBufferAttribute(aHero, 1)); return g; };
  const tileU = { uRise: { value: 0 }, uBend: { value: 0 }, uSize: { value: 0 }, uTime: { value: 0 }, uScroll: { value: 0 }, uHeroOn: { value: 1 }, uSunG: { value: new THREE.Vector2(10.8, -25) }, uSunD: { value: new THREE.Vector3(0, .1, -1) }, uGlit: { value: 0 } };
  const ZN = cellZ(0) + SP * .5, LZ = ROWS * SP, HX = cellX(HI), HZ = cellZ(HJ);
  const WRAP_GLSL = `
    uniform float uScroll, uHeroOn; uniform vec2 uSunG;
    float wrapZ(float z){ return ${ZN.toFixed(3)} - mod(${ZN.toFixed(3)} - (z + uScroll), ${LZ.toFixed(3)}); }
    float heroAt(float x, float z){ return uHeroOn * step(abs(x - ${HX.toFixed(3)}), .01) * step(abs(z - ${HZ.toFixed(3)}), ${(SP * .5).toFixed(3)}); }
    float seamFade(float z){ return smoothstep(${ZN.toFixed(3)}, ${(ZN - 1.2).toFixed(3)}, z) * smoothstep(${(ZN - LZ).toFixed(3)}, ${(ZN - LZ + 4).toFixed(3)}, z); }`;
  const BEND_GLSL = WRAP_GLSL + `
    void bendAt(float x, float z, float bend, out vec3 base, out vec3 F, out vec3 Nn){
      float s = -z - ${Z0.toFixed(2)}; float Re = mix(600., ${RB.toFixed(2)}, bend);
      float ang = s > 0. ? clamp(s / Re, 0., 1.5707963) : 0.;
      float rest = s > 0. ? max(0., s - Re * 1.5707963) : 0.;
      base = s > 0. ? vec3(x, Re * (1. - cos(ang)) + rest, -${Z0.toFixed(2)} - Re * sin(ang)) : vec3(x, 0., z);
      F = vec3(0., sin(ang), -cos(ang)); Nn = vec3(0., cos(ang), sin(ang));
    }
    // emergence, scale and hover shared by envelopes and their shadows
    void tileState(vec2 cell, vec3 rnd, float hero, float rise, float size, float bend, float t, out float a, out float imp, out float sc, out float hov){
      float e = abs(cell.y) * .05 + abs(cell.x) * .022 + rnd.x * .22;
      a = smoothstep(e, e + .18, rise);
      imp = pow(rnd.y, 2.6);
      sc = a * mix(1., .32 + 2.6 * imp, size) * (1. - hero);
      hov = .012 + a * .07 * (1. - bend) + size * imp * .15 + .02 * sin(cell.x * .7 + cell.y * .5 + t * 1.1) * a;
    }`;
  const ENVELOPE = `
    // paper envelope: dull warm-grey paper when dead, colour + gold foil + wax seal when it matters
    vec3 envelope(vec2 uv, float ta, float k, float pal, float imp, float t, float sd_seed, out float alpha){
      vec2 q = (uv - .5) * vec2(ta, 1.);
      vec2 h = vec2(ta, 1.) * .5 - .06; float sd = length(max(abs(q) - h, 0.)) - .06;
      alpha = smoothstep(.015, 0., sd);
      vec3 paper = vec3(.76,.72,.66);
      vec3 col = pal < .25 ? vec3(.84,.63,.33) : pal < .5 ? vec3(.74,.53,.26) : pal < .75 ? vec3(.90,.73,.44) : vec3(.95,.82,.55);   // brass, deep, champagne, pale gold (the seal plate's metal)
      vec3 base = mix(paper, col, k);
      float fy = .42 + .58 * abs(uv.x - .5) * 2.;
      base *= mix(1., .9, step(fy, uv.y));
      float edge = smoothstep(.028, 0., abs(uv.y - fy)) * step(.40, uv.y);
      float border = smoothstep(-.045, -.008, sd);
      vec3 foil = vec3(.94,.80,.52);
      float sheen = pow(.5 + .5 * sin((uv.x * 1.4 + uv.y) * 4. - t * 1.7 + sd_seed * 6.28), 12.);
      base *= 1. - k * .14 * (1. - uv.y);                                                  // brushed-metal falloff
      float brush = fract(sin(floor(uv.y * 170. + sd_seed * 53.) * 91.7) * 4375.5);
      base *= 1. + k * (brush - .5) * .14;                                                 // fine brushing
      base += k * vec3(1.,.86,.56) * smoothstep(.07, 0., abs(uv.x * .9 - uv.y + .05 + (sd_seed - .5) * .5)) * .32;   // a diagonal streak of light
      base += k * vec3(1.,.88,.6) * pow(.5 + .5 * sin((uv.x - uv.y * .6) * 3. - t * .6 + sd_seed * 6.28), 40.) * .3;   // rare, slow glint
      base = mix(base, mix(base * .66, foil * (1. + sheen), k), max(edge, border * .85));
      float sr = .085, sd2 = length((uv - vec2(.5, .42)) * vec2(ta, 1.)) - sr;
      float seal = smoothstep(.006, 0., sd2) * step(.45, imp) * k;
      vec2 sq = (uv - vec2(.5, .42)) * vec2(ta, 1.) / sr; float sr2 = length(sq);
      vec3 wax = vec3(.52,.06,.06) * (.75 + .45 * smoothstep(1., 0., length(sq - vec2(-.15, .2))));              // glossy crimson wax
      wax *= 1. - .35 * smoothstep(.06, 0., abs(sr2 - .78)) - .25 * smoothstep(.55, .0, sr2) * .6;                  // pressed ring, darker centre
      wax += vec3(1., .75, .6) * pow(max(0., 1. - length(sq - vec2(.32, .38)) * 2.6), 3.) * .55;                   // specular
      wax *= .8 + .2 * smoothstep(1., .85, sr2);
      base = mix(base, wax, seal);
      return base * (.84 + .2 * uv.y) * vec3(1.04, .99, .92);
    }`;
  // long soft shadows of the floating envelopes (low sun on the left)
  const shadowU = tileU;
  const shadows = new THREE.Mesh(instGeo(TW * 1.25, TH * 1.4), new THREE.ShaderMaterial({
    uniforms: shadowU, transparent: true, depthWrite: false,
    vertexShader: `attribute vec2 aCell; attribute vec3 aRnd; attribute float aHero;
      uniform float uRise, uBend, uSize, uTime; varying vec2 vUv; varying float vA;
      ${BEND_GLSL}
      void main(){ vUv = uv; float zw = wrapZ(aCell.y), a, imp, sc, hov; tileState(aCell, aRnd, heroAt(aCell.x, zw), uRise, uSize, uBend, uTime, a, imp, sc, hov);
        sc *= seamFade(zw);
        vec3 wp = vec3(aCell.x + position.x * sc * (1. + hov * 4.) + hov * 2.4, .003, zw - position.y * sc + hov * .6);
        vA = a * (1. - uBend) * .34 * smoothstep(.0, .05, hov);
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.); }`,
    fragmentShader: `varying vec2 vUv; varying float vA;
      void main(){ vec2 q = abs(vUv - .5) * 2.; float m = (1. - smoothstep(.45, 1., max(q.x, q.y * .9))); gl_FragColor = vec4(vec3(.12,.06,.03) * m * vA, m * vA); }`
  }));
  shadows.material.blending = THREE.CustomBlending; shadows.material.blendSrc = THREE.OneFactor; shadows.material.blendDst = THREE.OneMinusSrcAlphaFactor;
  shadows.frustumCulled = false; shadows.renderOrder = -2; world.add(shadows);
  const tiles = new THREE.Mesh(instGeo(TW, TH), new THREE.ShaderMaterial({
    uniforms: tileU,
    vertexShader: `attribute vec2 aCell; attribute vec3 aRnd; attribute float aHero;
      uniform float uRise, uBend, uSize, uTime; varying vec2 vUv; varying float vImp, vDist, vPal, vSeed, vWave; varying vec3 vWP, vN;
      ${BEND_GLSL}
      void main(){
        vUv = uv; float zw = wrapZ(aCell.y), a, imp, sc, hov; tileState(aCell, aRnd, heroAt(aCell.x, zw), uRise, uSize, uBend, uTime, a, imp, sc, hov);
        sc *= seamFade(zw);
        vec3 base, F, Nn; bendAt(aCell.x, zw, uBend, base, F, Nn);
        vec3 wp = base + position.x * sc * vec3(1.,0.,0.) + position.y * sc * F + Nn * hov;
        vImp = imp; vPal = aRnd.z; vSeed = aRnd.x; vWave = length(vec2(aCell.x, zw) - uSunG) * .026 + aRnd.x * .12;
        // each envelope floats a little crooked and rocks slowly: that is what makes the sun road glitter
        vec2 wob = (aRnd.yz - .5) * .16 + .035 * vec2(sin(uTime * 1.3 + aRnd.x * 40.), cos(uTime * 1.1 + aRnd.y * 37.));
        vN = normalize(Nn + vec3(wob.x, 0., wob.y)); vWP = wp;
        vec4 mv = modelViewMatrix * vec4(wp, 1.); vDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float uSize, uTime, uGlit; uniform vec3 uSunD; varying vec2 vUv; varying float vImp, vDist, vPal, vSeed, vWave; varying vec3 vWP, vN; ${ENVELOPE}
      void main(){
        float al; float k = smoothstep(vWave, vWave + .22, uSize * 1.35);
        vec3 c = envelope(vUv, ${(TW / TH).toFixed(4)}, k, vPal, vImp, uTime, vSeed, al);
        float far = smoothstep(7., 24., vDist);
        c = mix(c, vec3(dot(c, vec3(.3333))) * vec3(1.03, 1., .95), far * .55);                 // fine print melts with distance: no shimmer
        c *= mix(1., .72 + .28 * smoothstep(0., .25, vImp), uSize);
        // the sun road: the low sun mirrored in thousands of slightly tilted envelopes, a glittering path to the lens
        vec3 V = normalize(cameraPosition - vWP), R = reflect(-V, normalize(vN));
        float sp = max(dot(R, uSunD), 0.);
        c += vec3(1., .78, .5) * (pow(sp, 900.) * 7. + pow(sp, 60.) * .35) * uGlit * mix(1., 1.6, k);
        c = mix(c, ${HAZE}, smoothstep(4., 30., vDist) * .92);
        float aa = clamp((al - .5) / max(fwidth(al), 1e-4) + .5, 0., 1.);                       // edge coverage → MSAA smooths it
        gl_FragColor = vec4(c, aa);
      }`
  }));
  tiles.material.alphaToCoverage = true; tiles.material.extensions = { derivatives: true };
  tiles.frustumCulled = false; world.add(tiles);

  const heroU = { uMorph: { value: 0 }, uAsp: { value: TW / TH }, uTime: { value: 0 }, uSize: { value: 0 }, uDark: { value: 0 } };
  const hero = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: heroU,
    vertexShader: 'varying vec2 vUv; varying float vDist; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.); vDist = -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float uMorph, uAsp, uTime, uSize, uDark; varying vec2 vUv; varying float vDist; ${CARD} ${ENVELOPE}
      void main(){
        vec2 q = (vUv - .5) * vec2(uAsp, 1.);
        float rad = mix(.06, 0., smoothstep(.0, .6, uMorph)); vec2 h = vec2(uAsp, 1.) * .5 - rad;
        if (length(max(abs(q) - h, 0.)) - rad > 0.) discard;
        float al; vec3 env = envelope(vUv, uAsp, smoothstep(.56, .78, uSize * 1.35), .4, 1., uTime, .3, al);
        vec3 c = mix(env, cardBg(vUv, uAsp, uTime), smoothstep(.1, .8, uMorph));
        c = mix(c, ${HAZE}, smoothstep(5., 36., vDist) * .9 * (1. - uMorph));
        c *= mix(1., .72, uDark) * vec3(1., mix(1., .9, uDark), mix(1., .78, uDark));   // grade toward the seal plate (deeper, warmer)
        gl_FragColor = vec4(c, 1.);
      }`
  }));
  hero.matrixAutoUpdate = false; hero.frustumCulled = false; world.add(hero);

  /* ---------- 2D overlay: film/clip plate, desk, card ---------- */
  const over = new THREE.Scene(); const ocam = new THREE.OrthographicCamera(-.5, .5, .5, -.5, 0, 1);
  const quad = new THREE.PlaneGeometry(1, 1);
  const plateU = { tA: { value: tArr }, tP: { value: tPoster }, uReady: { value: 0 }, uRes: { value: buf }, uZ: { value: 1 }, uC: { value: new THREE.Vector2() }, uA: { value: 1 }, uFlash: { value: 0 } };
  const plate = new THREE.Mesh(quad, new THREE.ShaderMaterial({
    uniforms: plateU, transparent: true, depthTest: false, vertexShader: QUAD_VS,
    fragmentShader: `uniform sampler2D tA, tP; uniform float uReady, uZ, uA, uFlash; uniform vec2 uRes, uC; varying vec2 vUv;
      void main(){ float scrA = uRes.x / uRes.y; vec2 p = (vUv - .5) * vec2(scrA, 1.); float cover = max(1., scrA / 1.7778);
        vec2 q = uC + p / (uZ * cover); vec2 uv = vec2(q.x / 1.7778 + .5, q.y + .5);
        vec3 c = mix(texture2D(tP, uv).rgb, texture2D(tA, uv).rgb, uReady);
        c = mix(c, vec3(1.,.95,.86), uFlash); gl_FragColor = vec4(c, uA); }`
  }));
  plate.renderOrder = 1; plate.frustumCulled = false; over.add(plate);

  // desk.jpg board (px of the 1920×1088 frame); the overhead tarmac is mapped into it
  const IA = 1920 / 1088, BX0 = 655, BX1 = 1232, BY0 = 342, BY1 = 685;
  const BOARD = { c: new THREE.Vector2(((BX0 + BX1) / 2 / 1920 - .5) * IA, .5 - (BY0 + BY1) / 2 / 1088), w: (BX1 - BX0) / 1088, h: (BY1 - BY0) / 1088 };
  const FIGUV = new THREE.Vector2(675 / 1920, 1 - 700 / 1088);
  const pullU = { tDesk: { value: tDesk }, tTop: { value: tTop }, uRes: { value: buf }, uZ: { value: 1 }, uC: { value: new THREE.Vector2() },
    uTopA: { value: 1 }, uTopZ: { value: 1 }, uTopC: { value: new THREE.Vector2(.5, .5) }, uA: { value: 0 }, uFlash: { value: 0 }, uRot: { value: 0 }, uRotV: { value: 0 } };
  const pull = new THREE.Mesh(quad, new THREE.ShaderMaterial({
    uniforms: pullU, transparent: true, depthTest: false, vertexShader: QUAD_VS,
    fragmentShader: `uniform sampler2D tDesk, tTop; uniform vec2 uRes, uC, uTopC; uniform float uZ, uTopA, uTopZ, uA, uFlash, uRot, uRotV; varying vec2 vUv;
      const float IA = ${IA.toFixed(5)};
      const vec4 BR = vec4(${(BX0 / 1920).toFixed(5)}, ${(1 - BY1 / 1088).toFixed(5)}, ${(BX1 / 1920).toFixed(5)}, ${(1 - BY0 / 1088).toFixed(5)});
      vec2 mirror(vec2 u){ return 1. - abs(1. - mod(u, 2.)); }        // the spin may glimpse past the desk photo: mirror, never black
      vec3 deskAt(vec2 p){
        vec2 q = uC + p / uZ; vec2 uv = vec2(q.x / IA + .5, q.y + .5);
        vec3 col = texture2D(tDesk, mirror(uv)).rgb;
        vec2 b = (uv - BR.xy) / (BR.zw - BR.xy);
        float ba = (BR.z - BR.x) * IA / (BR.w - BR.y);
        vec2 tuv = vec2(.5 + (b.x - .5) * ba / IA, b.y);
        tuv = uTopC + (tuv - .5) / uTopZ;
        float inB = step(0., b.x) * step(b.x, 1.) * step(0., b.y) * step(b.y, 1.);
        return mix(col, texture2D(tTop, tuv).rgb, uTopA * inB);
      }
      vec2 rot(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
      void main(){
        float scrA = uRes.x / uRes.y; vec2 p = (vUv - .5) * vec2(scrA, 1.);
        vec3 col;
        if (abs(uRotV) < .002) col = deskAt(rot(p, uRot));
        else {                                                          // the pivot: blur along the arc, as long as the angular speed
          col = vec3(0.); for (int i = 0; i < 9; i++) col += deskAt(rot(p, uRot - uRotV * float(i) / 8.));
          col /= 9.;
        }
        col = mix(col, vec3(1.,.95,.86), uFlash);
        gl_FragColor = vec4(col, uA);
      }`
  }));
  pull.renderOrder = 2; pull.frustumCulled = false; over.add(pull);

  const makeCard = order => {
  const cardU = { uKey: { value: new THREE.Vector3(.108, .254, .159) }, uPx: { value: new THREE.Vector2(1 / 1280, 1 / 720) }, uRect: { value: new THREE.Vector4() }, uCss: { value: new THREE.Vector2(1, 1) }, tV: { value: tY }, uVS: { value: .86 }, uVX: { value: .5 }, uVY: { value: .5 / .86 },
    uVidA: { value: 0 }, uA: { value: 0 }, uRad: { value: 0 }, uTime: { value: 0 }, uRot: { value: 0 } };
  const card = new THREE.Mesh(quad, new THREE.ShaderMaterial({
    uniforms: cardU, transparent: true, depthTest: false, vertexShader: RECT_VS,
    fragmentShader: `uniform vec4 uRect; uniform sampler2D tV; uniform float uVS, uVX, uVY, uVidA, uA, uRad, uTime; varying vec2 vUv; ${CARD} ${KEY}
      void main(){
        float ca = uRect.z / uRect.w;
        vec3 c = cardBg(vUv, ca, uTime);
        vec2 vuv = vec2(uVX + (vUv.x - .5) * ca / (uVS * 1.7778), uVY + (vUv.y - .5) / uVS);
        float inside = step(0., vuv.x) * step(vuv.x, 1.) * step(vuv.y, 1.);
        vec4 v = keyed(tV, clamp(vuv, 0., 1.));
        c = mix(c, v.rgb, v.a * inside * uVidA);
        vec2 px = (vUv - .5) * uRect.zw; vec2 qd = abs(px) - (uRect.zw * .5 - uRad);
        float sd = length(max(qd, 0.)) + min(max(qd.x, qd.y), 0.) - uRad;
        c = mix(c, vec3(.89,.78,.58), smoothstep(1.6, 0., abs(sd + 2.)) * step(1., uRad));
        gl_FragColor = vec4(c, clamp(.5 - sd, 0., 1.) * uA);
      }`
  }));
  card.renderOrder = order; card.frustumCulled = false; over.add(card);
  return cardU; };
  const cardU = makeCard(3), phoneU = makeCard(4);
  // the seal / eye plates sit above the card: tP = seal clip, tA = pupil clip, uReady = crossfade between them
  const eyeU = { tA: { value: tPup || tPoster }, tP: { value: tSeal || tPoster }, uReady: { value: 0 }, uRes: { value: buf }, uZ: { value: 1 }, uC: { value: new THREE.Vector2() }, uA: { value: 0 }, uFlash: { value: 0 } };
  const eyePlate = new THREE.Mesh(quad, plate.material.clone()); eyePlate.material.uniforms = eyeU;
  eyePlate.renderOrder = 6; eyePlate.frustumCulled = false; eyePlate.visible = false; over.add(eyePlate);

  /* ---------- cinema finish: bloom on the highlights, chromatic edge, vignette, film grain ---------- */
  const POST = !params.has('nopost');
  const BLOOM = POST && !mobile;
  const rtMain = new THREE.WebGLRenderTarget(1, 1, { samples: small ? 0 : 2, type: THREE.HalfFloatType });   // 2× MSAA on computers (4× bought nothing visible), none on phones
  const rtB1 = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }), rtB2 = rtB1.clone();
  const postScene = new THREE.Scene(), postQuad = new THREE.Mesh(quad, null); postQuad.frustumCulled = false; postScene.add(postQuad);
  const brightM = new THREE.ShaderMaterial({ uniforms: { tS: { value: null } }, vertexShader: QUAD_VS, depthTest: false,
    fragmentShader: `uniform sampler2D tS; varying vec2 vUv; void main(){ vec4 c = texture2D(tS, vUv); float l = dot(c.rgb, vec3(.299,.587,.114));
      gl_FragColor = vec4(c.rgb * smoothstep(.78, 1.05, l) * c.a, 1.); }` });
  const blurM = new THREE.ShaderMaterial({ uniforms: { tS: { value: null }, uDir: { value: new THREE.Vector2() } }, vertexShader: QUAD_VS, depthTest: false,
    fragmentShader: `uniform sampler2D tS; uniform vec2 uDir; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tS, vUv).rgb * .227;
        c += (texture2D(tS, vUv + uDir * 1.385).rgb + texture2D(tS, vUv - uDir * 1.385).rgb) * .316;
        c += (texture2D(tS, vUv + uDir * 3.231).rgb + texture2D(tS, vUv - uDir * 3.231).rgb) * .070;
        gl_FragColor = vec4(c, 1.); }` });
  const compU = { tS: { value: rtMain.texture }, tB: { value: rtB1.texture }, uRes: { value: buf }, uTime: { value: 0 }, uBloom: { value: BLOOM ? .3 : 0 }, uCA: { value: .0009 }, uKick: { value: 0 },
    uShake: { value: new THREE.Vector2() }, uPunch: { value: 0 }, uRBlur: { value: 0 }, uSharp: { value: small ? 0 : .28 }, uGlitch: { value: 0 }, uDark: { value: 0 }, uFilm: { value: 0 }, uRays: { value: 0 }, uLR: { value: 9 }, uLC: { value: new THREE.Vector2(.5, .5) }, uSpark: { value: 0 }, uRaw: { value: params.has('raw') ? 1 : 0 } };
  const compM = new THREE.ShaderMaterial({ uniforms: compU, vertexShader: QUAD_VS, depthTest: false, transparent: false,
    fragmentShader: `uniform sampler2D tS, tB; uniform vec2 uRes, uShake; uniform float uTime, uBloom, uCA, uKick, uPunch, uRBlur, uSharp, uGlitch, uRaw, uDark, uLR, uSpark, uFilm, uRays; uniform vec2 uLC; varying vec2 vUv;
      vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec2 uv = (vUv - .5) / (1. + uPunch) + .5 + uShake;            // impact: punch-in + shake
        float gT = floor(uTime * 24.);
        if (uGlitch > .001) {                                              // glitch: torn horizontal slices + blocks, for cuts that don't match
          float row = floor(vUv.y * 42.), n = h(vec2(row, gT));
          float tear = step(.58, n) * (n - .58) * 2.4;
          uv.x += (h(vec2(row * 1.7, gT + 3.)) - .5) * .16 * tear * uGlitch;
          vec2 blk = floor(vUv * vec2(14., 9.)); float bn = h(blk + gT * 1.3);
          uv += step(.93, bn) * (vec2(h(blk + 7.), h(blk + 11.)) - .5) * .06 * uGlitch;
        }
        vec2 d = uv - .5; float r2 = dot(d, d);
        float ca = (uCA + uKick * .0045 + uRBlur * .02) * r2 * 4.;
        vec4 s = texture2D(tS, uv);
        vec3 c = vec3(texture2D(tS, uv - d * ca).r, s.g, texture2D(tS, uv + d * ca).b);
        if (uSharp > .001) {                                               // light adaptive sharpening (computers only): video plates are upscaled 720p/1080p
          vec2 px = 1.3 / uRes;
          vec3 n = texture2D(tS, uv + vec2(0., px.y)).rgb + texture2D(tS, uv - vec2(0., px.y)).rgb + texture2D(tS, uv + vec2(px.x, 0.)).rgb + texture2D(tS, uv - vec2(px.x, 0.)).rgb;
          vec3 mn = min(c, n * .25), mx = max(c, n * .25);
          vec3 sh = c + (c * 4. - n) * uSharp * (1. - uRBlur * 8.);
          c = clamp(sh, min(mn, c) - .06, max(mx, c) + .06);
        }
        if (uRBlur > .001) {                                               // radial motion blur toward the centre
          vec3 acc = c; float wsum = 1.;
          for (int i = 1; i < 10; i++) { float f = float(i) / 9.; vec2 q = uv - d * uRBlur * f; acc += texture2D(tS, q).rgb * (1. - f * .5); wsum += 1. - f * .5; }
          c = acc / wsum;
        }
        if (uGlitch > .001) {
          float sp = .008 * uGlitch;
          c.r = mix(c.r, texture2D(tS, uv + vec2(sp, 0.)).r, uGlitch); c.b = mix(c.b, texture2D(tS, uv - vec2(sp, sp * .3)).b, uGlitch);
          c *= 1. - .14 * uGlitch * step(.5, fract(vUv.y * uRes.y * .25));                  // scanlines
          c += (h(vec2(floor(vUv.y * 120.), gT)) - .5) * .08 * uGlitch;                      // line noise
        }
        c += texture2D(tB, uv).rgb * uBloom * s.a;
        if (uRays > .001) {
          // light shafts: march toward the sun, gathering only what is brighter than the scene
          vec2 dl = (uLC - uv) / 16.; vec2 su = uv + dl * (h(vUv * uRes) - .5); float decay = 1., acc = 0.;   // 16 jittered taps (was 28)
          for (int i = 0; i < 16; i++) { su += dl; vec3 t = texture2D(tS, su).rgb; acc += max(0., dot(t, vec3(.3, .55, .15)) - 1.02) * decay; decay *= .923; }
          c += vec3(1., .72, .42) * acc * .0875 * uRays;
          // anamorphic streak: the bloom smeared sideways across the sun's row
          float sw = exp(-pow((uv.y - uLC.y) * 10., 2.));
          if (sw > .01) { vec3 st = vec3(0.); for (int i = -7; i <= 7; i++) st += texture2D(tB, vec2(uv.x + float(i) * .028, uv.y)).rgb * exp(-abs(float(i)) * .28);
            c += st * vec3(.55, .62, 1.) * .045 * uRays * sw; }   // only near the sun's row
        }
        if (uDark > .001) {                                                // 03: the lights go down; 04: the gold wave switches them back on from David's letter
          float ld = length((vUv - uLC) * vec2(uRes.x / uRes.y, 1.));
          float lit = smoothstep(uLR, uLR - .32, ld);
          float dk = uDark * (1. - lit);
          float lum = dot(c, vec3(.299, .587, .114));
          float keep = smoothstep(.85, 1.3, lum) * .85;                                      // the sun itself stays bright as it sets
          c = mix(c, vec3(lum) * vec3(.62, .72, .95), .7 * dk * (1. - keep)) * mix(1., .1, dk * (1. - keep));
          c += vec3(1., .78, .42) * .22 * exp(-pow((ld - uLR + .12) / .09, 2.)) * uDark * step(.05, uLR);   // the warm front of the light
          c += vec3(1., .80, .48) * uSpark * (exp(-ld * ld / .006) + .35 * exp(-ld * ld / .08));             // the sun wakes
        }
        c *= mix(1., smoothstep(1.15, .22, length(d * vec2(1., .9)) * 1.25), .55);
        vec3 fc = aces(c * 1.35); fc = mix(vec3(dot(fc, vec3(.299, .587, .114))), fc, 1.15);   // filmic roll-off, colour kept
        c = mix(c, fc, .4 * uFilm);
        float g = h(floor(vUv * uRes / 1.5) + fract(uTime * 24.) * 91.) - .5;
        c += g * .028 * s.a;
        c += (h(vUv * uRes + fract(uTime) * 61.) + h(vUv * uRes * 1.3 + 7.) - 1.) / 255.;     // dither: no banding in the skies
        gl_FragColor = uRaw > .5 ? texture2D(tS, vUv) : vec4(c, s.a);
      }` });
  function post(now) {
    renderer.setRenderTarget(null);
    if (BLOOM) {
      postQuad.material = brightM; brightM.uniforms.tS.value = rtMain.texture; renderer.setRenderTarget(rtB2); renderer.render(postScene, ocam);
      postQuad.material = blurM; blurM.uniforms.tS.value = rtB2.texture; blurM.uniforms.uDir.value.set(1.6 / rtB1.width, 0); renderer.setRenderTarget(rtB1); renderer.render(postScene, ocam);
      blurM.uniforms.tS.value = rtB1.texture; blurM.uniforms.uDir.value.set(0, 1.6 / rtB1.height); renderer.setRenderTarget(rtB2); renderer.render(postScene, ocam);
      blurM.uniforms.tS.value = rtB2.texture; blurM.uniforms.uDir.value.set(3.2 / rtB1.width, 0); renderer.setRenderTarget(rtB1); renderer.render(postScene, ocam);
      blurM.uniforms.tS.value = rtB1.texture; blurM.uniforms.uDir.value.set(0, 3.2 / rtB1.height); renderer.setRenderTarget(rtB2); renderer.render(postScene, ocam);
      compU.tB.value = rtB2.texture;
    }
    renderer.setRenderTarget(null); renderer.setClearColor(0, 0); renderer.clear();
    compU.uTime.value = now / 1000; postQuad.material = compM; renderer.render(postScene, ocam);
  }

  /* ---------- layout ---------- */
  let scrA = 16 / 9, hTop = 10;
  function size() {
    css.w = stage.clientWidth; css.h = stage.clientHeight; scrA = css.w / css.h;
    renderer.setSize(css.w, css.h, false); renderer.getDrawingBufferSize(buf);
    rtMain.setSize(buf.x, buf.y); rtB1.setSize(Math.max(1, buf.x >> 2), Math.max(1, buf.y >> 2)); rtB2.setSize(Math.max(1, buf.x >> 2), Math.max(1, buf.y >> 2));
    cam.aspect = scrA; cam.updateProjectionMatrix();
    const t = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    hTop = Math.min(GH / (2 * t), GW / (2 * t * scrA));
    cardU.uCss.value.set(css.w, css.h); phoneU.uCss.value.set(css.w, css.h);
    vx.size();
  }
  addEventListener('resize', size); size();

  /* ---------- state ---------- */
  let popEye = false, dkRest = 0, sinkRest = 0, rotP = 0, rotV = 0, lastP = -1, lastTIn = 0, hitA = 0, hitT = -1e9, cardVid = 0, eyePh = 0, eyeMix = 0, eyeDoneT = 0, yDone = false, yDoneT = 0, lastYt = 0, autoAt = -1, endY = false, endDone = false;
  const hit = a => { if (CALM) return; const now = performance.now(), cur = hitA * Math.exp(-(now - hitT) / 1000 * 6.5); hitA = Math.max(cur, a); hitT = now; };
  let glT = -1e9, glA = 0, dipT = -1e9; const glitch = (a = 1) => { if (CALM) { dipT = performance.now(); return; } glA = a; glT = performance.now(); };
  let arrShot = false, P = 0, tIn = 0, last = performance.now(), vStart = 0, vT = 0, prevP = -1, arrEnded = false, yStarted = false, lineAgeShot = null;
  vArr.addEventListener('ended', () => { arrEnded = true; });
  const camTmp = { pos: new THREE.Vector3(), tgt: new THREE.Vector3(), up: new THREE.Vector3() };
  const POSE_B = { pos: new THREE.Vector3(0, 2.4, 5.2), tgt: new THREE.Vector3(0, .75, -6) };
  const POSE_C = { pos: new THREE.Vector3(.1, 1.0, 3.0), tgt: new THREE.Vector3(.2, 2.3, -4.4) };
  const holdMap = x => { const i = Math.floor(x), f = x - i, g = clamp((f - .25) / .75); return i + sm(g); };
  const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3(), sA = new THREE.Vector3(), mHero = new THREE.Matrix4();
  const V0 = new THREE.Vector2(0, 0), VC = new THREE.Vector2(.5, .5);
  function heroPose(bend, sz) {
    const x = cellX(HI), z = cellZ(HJ), s = -z - Z0, Re = mix(600, RB, bend);
    const ang = s > 0 ? clamp(s / Re, 0, Math.PI / 2) : 0, rest = s > 0 ? Math.max(0, s - Re * Math.PI / 2) : 0;
    const base = s > 0 ? new THREE.Vector3(x, Re * (1 - Math.cos(ang)) + rest, -Z0 - Re * Math.sin(ang)) : new THREE.Vector3(x, 0, z);
    const F = new THREE.Vector3(0, Math.sin(ang), -Math.cos(ang)), Nn = new THREE.Vector3(0, Math.cos(ang), Math.sin(ang));
    base.addScaledVector(Nn, .012 + sz * .15 + .02 + .07 * (1 - bend));
    return { pos: base, rot: new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), F, Nn) };
  }
  const seekTex = (v, t, tex) => new Promise(r => { if (!v) return r(); const d = () => { v.removeEventListener('seeked', d); tex.needsUpdate = true; r(); }; v.addEventListener('seeked', d); v.currentTime = t; setTimeout(r, 1500); });
  window.__sfx = SFX;
  window.__yv = () => [vY.muted, +vY.volume.toFixed(2), vY.playbackRate, endY, endDone];
  window.__presDbg = () => ({ P, target, dpr: dprNow, introT, line: shown, mus: music && [music.paused, +music.currentTime.toFixed(1), music.readyState, actx && actx.state, +mVol.toFixed(2), music.error && music.error.code], endv: vEnd && [+vEnd.currentTime.toFixed(2), vEnd.paused, vEnd.muted, vEnd.ended, vEnd.readyState], warp, warpA, maq: vMaq && [vMaq.currentTime, vMaq.readyState, vMaq.duration, vMaq.paused], tIn, vT, DIVE_AT, ff, urg, scr: tileU.uScroll.value, hon: tileU.uHeroOn.value, hold: holdT, arr: [vArr.currentTime, vArr.paused, vArr.playbackRate, arrEnded], eyePh, eyeMix, seal: vSeal && vSeal.currentTime, pup: vPup && vPup.currentTime, y: vY.currentTime, yP: vY.paused, Z: pullU.uZ.value, topA: pullU.uTopA.value, pullA: pullU.uA.value, plateA: plateU.uA.value, desc: vDesc && [vDesc.currentTime, vDesc.readyState, vDesc.paused, vDesc.duration], dive: vDive && [vDive.currentTime, vDive.readyState, vDive.paused] });
  if (shot) window.__pres = {
    set(p, t = 0, vt) { P = p; tIn = t; const jobs = [];
      if (vDesc && p >= 5) jobs.push(seekTex(vDesc, p > 5 ? vDesc.duration - .05 : Math.min(vDesc.duration - .05, Math.max(0, t - DESC_AT)), tDesc));
      if (vDive && p >= 5) jobs.push(seekTex(vDive, p > 5 ? vDive.duration - .05 : Math.min(vDive.duration - .05, Math.max(0, t - DIVE_AT)), tDive));
      if (vCrane && p > 0 && p < 1) jobs.push(seekTex(vCrane, Math.min(vCrane.duration - .05, p * SEG[0]), tCrane));
      if (vLap && p > 1 && p < 2) jobs.push(seekTex(vLap, Math.min(vLap.duration - .05, (p - 1) * SEG[1]), tLap));
      if (vSeal && p > 3.5 && p <= 4) { const tt = p === 4 ? t : 0;
        jobs.push(seekTex(vSeal, Math.min(SEAL_OUT, SEAL_IN + tt), tSeal), seekTex(vPup, Math.min(PUP_OUT, PUP_IN + Math.max(0, tt - EYE_SW)), tPup)); }
      if (vt != null) jobs.push(seekTex(vY, vt % Math.max(1, (vY.duration || 10) - .2), tY));
      return Promise.all(jobs); },
    arr(t) { arrShot = t >= 0; P = 0; tIn = 0; return t < 0 ? Promise.resolve() : seekTex(vArr, t, tArr); },
    age(ms) { lineAgeShot = ms; },
    ready: () => vArr.readyState >= 2 && vY.readyState >= 2 && (!vSeal || (vSeal.readyState >= 2 && vPup.readyState >= 2)) && (!vCrane || vCrane.readyState >= 2) && (!vLap || vLap.readyState >= 2), seg0: () => SEG[0],
    dbg: () => ({ P, vT, hasCrane, hasDive, CE, crane: vCrane && [vCrane.currentTime, vCrane.readyState, vCrane.duration, vCrane.seekable.length, vArr.seekable.length, vCrane.buffered.length && vCrane.buffered.end(0)], plate: plateU.tA.value === tCrane, ready: plateU.uReady.value })
  };

  // replay: back to the first beat instantly, every plate rewound, the film restarts
  stage.querySelector('.pr-replay').addEventListener('click', () => {
    for (const v of [vArr, vCrane, vLap, vDesc, vDive, vY, vEnd]) if (v) { v.pause(); v.playbackRate = 1; try { v.currentTime = 0; } catch (e) {} }
    if (vSeal) { vSeal.pause(); vPup.pause(); try { vSeal.currentTime = SEAL_IN; vPup.currentTime = PUP_IN; } catch (e) {} eyePh = 0; eyeMix = 0; }
    arrEnded = false; yStarted = false; vStart = 0; vT = 0; introT = 0; P = 0; tIn = 0; prevP = -1; ff = 1; tmS = 1; urg = 0; holdT = 0;
    for (const v of [vArr, vCrane, vLap, vDesc, vDive, vSeal, vPup]) rate(v, 1);
    if (STEP) target = 0; else { scrollTo({ top: beatTop(0), behavior: 'auto' }); target = 0; }
  });
  addEventListener('keydown', e => { if (e.key === 'Home' && (STEP || inView())) stage.querySelector('.pr-replay').click(); });

  soundBtn.addEventListener('click', () => setSound(!soundOn));

  // seconds of a beat's own animation still to play (film, seal → eye → Yanis, drone descent → pool plate)
  let ff = 1, spd = 1, holdT = 0, tmS = 1; const warmed = [0, 0, 0];
  let warp = 0, warpA = 0, introT = 0;                     // short film: the porthole dive between the miniature (02) and the seal (05)
  // while Yanis is still talking, the 05 → 06 move stops when his circle sits in the porthole; it goes on when his message ends
  const Y_CIRCLE = 4.74, yHold = () => !shot && yStarted && !yDone && P >= 4 && P <= Y_CIRCLE;
  const vRem = v => v && v.duration ? Math.max(0, v.duration - v.currentTime) : 0;
  function restRemain(k) {
    if (k === 0) return arrEnded || vArr.readyState < 2 || (vArr.paused && holdT > .5) ? 0 : Math.max(.06, vRem(vArr));   // autoplay refused: don't wait
    if (k === 4 && vSeal) return eyePh === 3 ? 0 : eyePh === 2 ? Math.max(.06, PUP_OUT - vPup.currentTime) : Math.max(0, SEAL_OUT - vSeal.currentTime) + PUP_OUT - PUP_IN;
    if (k === 5 && vDive) {
      if (vDive.ended || vDive.currentTime >= vDive.duration - .08) return 0;
      const descOn = vDesc && !descDone();
      return (descOn ? Math.max(0, DESC_AT - tIn) + vRem(vDesc) : 0) + vRem(vDive);
    }
    return 0;
  }
  const rate = (v, r) => { r = Math.min(15, Math.max(.0625, r)); if (v && Math.abs(v.playbackRate - r) > .02) v.playbackRate = r; };

  let idle = 0;
  // frame-time governor: when the machine can't keep up, draw fewer pixels; on fast screens with headroom, give them back
  const ftS = []; let govT = 0;
  function govern(now, ms) {
    if (window.__capture) return;
    if (ms <= 0 || ms > 250) return;                                  // tab switch, stall
    ftS.push(ms); if (ftS.length > 40) ftS.shift();
    if (ftS.length < 40 || now - govT < 1500) return;
    const m = [...ftS].sort((a, b) => a - b)[20];                     // median of the last 40 frames
    let nd = dprNow;
    if (m > 21 && dprNow > DPR_MIN) nd = Math.max(DPR_MIN, +(dprNow - .25).toFixed(3));
    else if (m < 12 && dprNow < DPR_MAX && now - govT > 6000) nd = Math.min(DPR_MAX, +(dprNow + .125).toFixed(3));
    if (nd !== dprNow) { dprNow = nd; renderer.setPixelRatio(dprNow); size(); govT = now; ftS.length = 0; }
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if (!shot && !started && ++idle > 4) { last = now; return; }   // behind the gate: draw the poster once, then rest (CPU, battery, first paint)
    if (!shot && started) govern(now, now - last);
    if (started && !shot && P < 1) introT = P === 0 ? vArr.currentTime : (vArr.duration || 10) + P * SEG[0];   // the film's own clock: arrival, then the crane
    const dt = Math.min(.1, (now - last) / 1000); last = now; const time = now / 1000;
    if (!shot && started) {              // fetch each plate a scene ahead of where the film is
      if (!warmed[0]) { warmed[0] = 1; warm(vCrane, vLap); }
      if (!warmed[1] && Math.max(P, target) >= 1) { warmed[1] = 1; warm(vSeal, vPup, vY); if (vx.load) vx.load(); }
      if (!warmed[2] && Math.max(P, target) >= 2.5) { warmed[2] = 1; warm(vDesc, vDive, vEnd); }
    }
    if (!shot && !started) { tIn = 0; }
    else if (!shot) {
      // one beat at a time plays at full length; when several beats are pending it catches up faster (never slower)
      // a beat whose own animation is still running is never skipped: it fast-forwards to its end, then the transition starts
      const atRest = Math.abs(P - Math.round(P)) < 1e-6, remain = atRest && target > P ? restRemain(Math.round(P)) : 0;
      const hold = remain > .05 && holdT < 7;
      holdT = hold ? holdT + dt : 0;
      // the visitor's rhythm (wheel energy, clicks, swipes) is the film's speed: it rises while they push, falls back to 1× when they stop
      urg *= Math.exp(-dt / .45);
      const tmT = 1 + Math.min(7, urg * 1.6);
      tmS += (tmT - tmS) * Math.min(1, dt * (tmT > tmS ? 7 : 3));
      ff = hold ? Math.max(tmS, 3) : tmS;                                            // a jump (nav tick) fast-forwards what's left of each beat
      spd = tmS;
      // short film: from the miniature, the porthole plate plays and lands on the seal; P jumps 1 → 4 behind it. Going back skips the cut beats too.
      const warping = SHORT && vMaq && P === 1 && target >= 4;
      if (warping) {
        if (!warp) {
          warp = 1; try { vMaq.currentTime = 0; } catch (e) {} vMaq.play().catch(() => {}); if (soundOn) SFX.riser(1.1);
          clearTimeout(hideT); const cur = linesEl.querySelector('.pr-line.in'); if (cur) cur.classList.add('gone'); subEl.classList.add('gone'); root.classList.add('quiet');   // the words step aside for the dive
        }
        rate(vMaq, Math.max(1, tmS)); warpA = Math.min(1, warpA + dt / .12);
        if (vMaq.ended || (vMaq.duration && vMaq.currentTime >= vMaq.duration - .05)) { P = 4; lastP = 4; warp = 0; vMaq.pause(); }
      } else if (warp && P !== 4) { warp = 0; warpA = 0; vMaq.pause(); try { vMaq.currentTime = 0; } catch (e) {} }
      if (P === 4 && warpA > 0) warpA = 0;
      if (SHORT && P > 1 && P <= 4 && target <= 1) { P = 1; lastP = 1; }
      if (warping) {} else if (P < target && !hold) { const k = Math.floor(P + 1e-6), cap = SHORT && P < 1 && target > 1 ? 1 : (yHold() ? Y_CIRCLE : 9); /* short film: always land on the miniature, so the porthole dive takes over */ spd = tmS * (1 + Math.max(0, target - P - 1 - (SHORT && P < 2 && target >= 4 ? 2 : 0)) * 1.5); P = Math.min(target, cap, Math.max(P, Math.min(cap, P + dt / SEG[Math.min(k, 5)] * spd))); }
      else if (P > target) { const k = Math.max(0, Math.ceil(P - 1e-6) - 1); P = Math.max(target, P - dt / SEG[k] * 2.4 * (1 + Math.max(0, P - target - 1))); }
      // on the runway (beat 03) a push mostly flies you forward; the sunset keeps its own, calmer pace
      if (P === prevP && Math.abs(P - Math.round(P)) < 1e-6) tIn += dt * (P === 2 && !hold ? 1 + (ff - 1) * .3 : ff); else if (P !== prevP) tIn = 0;
      let lk = hold ? Math.round(P) : target === 1 && P < 1 && P - Math.floor(P) < CE ? 0 : warp && P < 4 ? 1 : target;
      if (SHORT && lk === 0 && started && !shot) lk = introT < 5.4 ? 0 : introT < 8.9 ? '0a' : introT < 12.4 ? '0b' : '0c';
      setLine(lk, now);
    } else { const lt = Math.min(N - 1, Math.ceil(P - 1e-6)); setLine(lt === 1 && P < 1 && P < CE ? 0 : lt, now); }
    if (!lineDone || shot) lineDone = renderLine(shot && lineAgeShot != null ? lineAgeShot : now - lineT0);
    prevP = P;
    if (!shot) drawScrub(dt);
    const k = Math.min(5, Math.floor(P)), u = P - k, rest = Math.abs(P - Math.round(P)) < 1e-6;
    const seg = i => P >= i + 1 ? 1 : (k === i ? u : 0);
    const s0 = seg(0), s1 = seg(1), s2 = seg(2), s3 = seg(3), s4 = seg(4), s5 = seg(5);

    /* ---- videos ---- */
    if (!shot) {
      if (started && P === 0 && (target === 0 || holdT > 0)) { rate(vArr, ff); if (vArr.paused && !arrEnded) vArr.play().catch(() => {}); } else { if (!vArr.paused) vArr.pause(); rate(vArr, 1); }
      if (P === 0 && tIn === 0 && arrEnded) { arrEnded = false; vArr.currentTime = 0; }
      if (vLap) { if (k === 1 && P > 1 && target > 1) { rate(vLap, spd); const ex = s1 * SEG[1]; if (ex < vLap.duration - .1 && Math.abs(vLap.currentTime - ex) > .25) vLap.currentTime = ex; if (vLap.paused && !vLap.ended) vLap.play().catch(() => {}); } else { if (!vLap.paused) vLap.pause(); if (P <= 1) vLap.currentTime = 0; } }
      if (vCrane) { if (k === 0 && P > 0 && target > 0) { rate(vCrane, spd); const ex = s0 * SEG[0]; if (ex < vCrane.duration - .1 && Math.abs(vCrane.currentTime - ex) > .25) vCrane.currentTime = ex; if (vCrane.paused && !vCrane.ended) vCrane.play().catch(() => {}); } else { if (!vCrane.paused) vCrane.pause(); if (P === 0) vCrane.currentTime = 0; } }
      if (vDesc) {
        if (P === 5 && rest && tIn >= DESC_AT && !descDone()) { rate(vDesc, ff); if (vDesc.paused && !vDesc.ended) vDesc.play().catch(() => {}); }
        else { if (!vDesc.paused) vDesc.pause(); if (!(P === 5 && rest) && vDesc.currentTime > 0 && P <= 5) vDesc.currentTime = 0; }
      }
      if (vDive) {
        if (P === 5 && rest && (vDesc ? descDone() : tIn >= DIVE_AT)) { rate(vDive, ff); if (vDive.paused && !vDive.ended) vDive.play().catch(() => {}); }
        else if (P > 5) {
          // leaving beat 06 early: never jump to the last frame — fast-forward the plate so it lands on the phone as the zoom starts
          const rem = vDive.duration - vDive.currentTime;
          if (P >= 5.9 || rem < .08) { if (!vDive.paused) vDive.pause(); vDive.playbackRate = 1; if (rem > .1 && P >= 5.9) vDive.currentTime = vDive.duration - .05; }
          else if (target > P) { vDive.playbackRate = Math.min(8, Math.max(1, rem / Math.max(.25, SEG[5] * (.38 - (P - 5))))); if (vDive.paused && !vDive.ended) vDive.play().catch(() => {}); }
        }
        else { if (!vDive.paused) vDive.pause(); vDive.playbackRate = 1; if (vDive.currentTime > 0) vDive.currentTime = 0; }
      }
      if (vSeal) {
        if (P === 4 && rest) {
          rate(vSeal, ff); rate(vPup, ff);
          if (eyePh === 0) { eyePh = 1; vSeal.play().catch(() => {}); if (soundOn) { SFX.pop(); popEye = false; } }
          if (eyePh === 1 && !popEye && vSeal.currentTime > 2.3) { popEye = true; if (soundOn) SFX.pop(); }
          if (eyePh === 1 && (vSeal.currentTime >= SEAL_OUT - .15 || vSeal.ended)) { eyePh = 2; vPup.play().catch(() => {}); }
          if (eyePh >= 2 && !vSeal.paused && vSeal.currentTime >= SEAL_OUT) vSeal.pause();
          if (eyePh === 2 && (vPup.currentTime >= PUP_OUT || vPup.ended)) { eyePh = 3; eyeDoneT = now; vPup.pause(); }
        } else if (P < 3.5 || P > 4.6) {
          if (eyePh) { eyePh = 0; eyeMix = 0; }
          for (const [v, t0] of [[vSeal, SEAL_IN], [vPup, PUP_IN]]) { if (!v.paused) v.pause(); if (Math.abs(v.currentTime - t0) > .05 && !v.seeking) v.currentTime = t0; }
        } else if (P > 4) { if (!vSeal.paused) vSeal.pause(); if (!vPup.paused) vPup.pause(); }
        eyeMix += ((eyePh >= 2 ? 1 : 0) - eyeMix) * Math.min(1, dt * ff / .3 * 2.2);
      }
      const yOn = P > 3.6 && P < 4.97 && (!vSeal || eyePh === 3 || P > 4);
      if (P === 4 && rest && target === 4 && yStarted && !yDone && urg > .3) go(5);   // a scroll while he talks: into the porthole, still talking
      if (yOn) {
        if (P === 4 && rest && !yStarted) { vY.currentTime = 0; yStarted = true; yDone = false; lastYt = 0; hit(.12); }
        rate(vY, P <= Y_CIRCLE ? ff : 1); vY.muted = !soundOn; try { vY.volume = 1 - lin(P, Y_CIRCLE + .01, 4.95); } catch (e) {} if (vY.paused && !vY.ended) vY.play().catch(() => {});
        if (yStarted && !yDone && (vY.currentTime >= (vY.duration || 10) - .25 || lastYt - vY.currentTime > 1)) { yDone = true; yDoneT = now; }
        lastYt = vY.currentTime;
      }
      else if (P > 5.4 && vEnd) {
        if (!endY) { endY = true; endDone = false; try { vEnd.currentTime = 0; } catch (e) {} rate(vEnd, 1); if (!vY.paused) vY.pause(); }
        vEnd.muted = !soundOn; try { vEnd.volume = 1; } catch (e) {}
        if (vEnd.ended) endDone = true;                                   // he holds on his last frame
        else if (vEnd.paused && P >= 5.55) vEnd.play().catch(() => {});   // starts as he comes into view
      }
      else if (P > 5.4) {
        if (!endY) { endY = true; endDone = false; vY.currentTime = 0; lastYt = 0; rate(vY, 1); }
        if (!endDone && lastYt - vY.currentTime > 1) endDone = true;      // one full play with his voice, then the music takes over again
        lastYt = vY.currentTime; vY.muted = !soundOn || endDone; try { vY.volume = 1; } catch (e) {}
        if (vY.paused) vY.play().catch(() => {});
      }
      else { if (P < 5.3) { endY = false; if (vEnd && !vEnd.paused) vEnd.pause(); } if (!vY.paused) vY.pause(); if ((yStarted && P >= 4.97) || (vSeal && P > 3.6 && P < 4.4 && !yStarted && vY.currentTime > .05)) { vY.currentTime = 0; } yStarted = false; vY.muted = true; rate(vY, 1); try { vY.volume = 1; } catch (e) {} }
    }
    hintEl.style.opacity = P === 0 && (arrEnded || tIn > 2.5) ? 1 : 0;
    if (STEP) root.classList.toggle('free', atEnd());   // stories mode: on the last beat the page scrolls on to the rest of the site

    /* ---- 01 → 02: film → overhead miniature (crane plate or fallback) → pull back to the desk ---- */
    const Zb = Math.max(1 / BOARD.h, scrA / BOARD.w), Zd = Math.max(1, scrA / IA);
    let Z = Zb, C = BOARD.c.clone(), topA = 1, topZ = 1, topC = VC.clone(), pullA = 0, pullFlash = 0;
    let plateA = 0, plateFlash = 0, plateZ = 1, plateTex = tArr, plateReady = (!shot || arrShot) && vArr.readyState >= 2;
    const pc = new THREE.Vector2();
    const pullBack = w => { Z = Math.exp(mix(Math.log(Zb), Math.log(Zd), w)); topZ = vCrane ? 1 / (Zb * BOARD.h) : topZ; const iw = (1 / Z - 1 / Zb) / (1 / Zd - 1 / Zb); C.lerpVectors(BOARD.c, V0, iw); topA = 1 - sm(lin(w, .35, .75)); };
    if (P < 1) {
      plateA = 1;
      if (vCrane) {                                    // generated crane: first frame = film's last frame, last frame = the miniature
        if (s0 > 0) { plateTex = tCrane; plateReady = vCrane.readyState >= 2; }
        plateA = 1 - lin(s0, CE - .012, CE); pullA = lin(s0, CE - .012, CE);
      } else {                                         // fallback: push-in, sun flash, overhead miniature climbing back
        plateZ = 1 + .35 * ease(lin(s0, 0, .24)); pc.set(.12 * ease(lin(s0, 0, .24)), -.05 * ease(lin(s0, 0, .24)));
        plateFlash = lin(s0, .08, .22); plateA = 1 - lin(s0, .22, .28);
        pullA = lin(s0, .2, .22); pullFlash = 1 - lin(s0, .22, .4);
        const e = ease(lin(s0, .22, CE)); topZ = Math.pow(4.2, 1 - e); topC.lerpVectors(FIGUV, VC, e);
      }
      pullBack(SHORT ? 0 : easeS(lin(s0, CE + .02, 1)));
      if (SHORT) { rotP = 0; rotV = 0; }
      else if (vCrane) {                                    // the pivot: a full turn as the camera leaves the miniature, settling square on the desk
        const a0 = CE + .004, a1 = CE + (1 - CE) * .78, w = lin(s0, a0, a1), sp = easeS(w);
        rotP = Math.PI * 2 * sp;
        rotV = w > 0 && w < 1 ? Math.PI * Math.PI * Math.sin(Math.PI * w) / ((a1 - a0) * SEG[0]) * .032 * spd : 0;   // ≈ angle swept in ~32 ms
      }
    } else if (P < 2 && SHORT) {                       /* 02 (short film): the miniature at rest; then the dive through a porthole plays over it */
      pullBack(0); pullA = 1; rotP = 0; rotV = 0;
      if (vMaq && warpA > 0 && vMaq.readyState >= 2) { plateTex = tMaq; plateReady = true; plateA = 1; pullA = 1 - warpA; }   // the miniature (drawn above the plate) hands over to it
    } else if (P < 2) {
      if (vLap) {                                      /* 02 → 03: the miniature lifts, it is a laptop lid; into the inbox */
        pullBack(1); pullA = s1 > 0 ? 0 : 1;
        if (s1 > 0) {                                  // the plate ends on the open laptop; finish the push until the inbox fills the frame
          plateTex = tLap; plateReady = vLap.readyState >= 2; plateA = 1 - lin(s1, LE + .05, LE + .11);
          const e = ease(lin(s1, LE - .07, LE + .07)); plateZ = mix(1, 1890 / 1484, e); pc.set((948 / 1890 - .5) * 1.7778 * e, (.5 - 521 / 1080) * e);
        }
      } else {
        pullBack(P === 1 ? 1 : 1 - ease(lin(s1, 0, .3)));  /* 02 → 03: back into the board */
        pullA = 1 - lin(s1, .3, .36);
      }
      if (P === 1 && rest) Z *= 1 + .01 * Math.sin(tIn * .5);
    }
    plateU.tA.value = plateTex; plateU.uReady.value = plateReady ? 1 : 0;
    plateU.uZ.value = plateZ; plateU.uC.value.copy(pc); plateU.uFlash.value = plateFlash; plateU.uA.value = plateA; plate.visible = plateA > 0;
    if (tInbox) groundU.tTop.value = tInbox;
    pullU.uRot.value = rotP; pullU.uRotV.value = rotV; rotP = 0; rotV = 0;
    pullU.uZ.value = Z; pullU.uC.value.copy(C); pullU.uTopA.value = topA; pullU.uTopZ.value = topZ; pullU.uTopC.value.copy(topC);
    pullU.uA.value = pullA; pullU.uFlash.value = pullFlash; pull.visible = pullA > 0;

    /* ---- 03: 10,000 grey emails rise from the tarmac ---- */
    const R0 = vLap ? LE + .1 : .36, R1 = vLap ? .95 : .86;    // envelopes rise
    groundU.uDim.value = lin(s1, vLap ? LE + .16 : .5, vLap ? .9 : .8);
    tileU.uRise.value = 1.9 * lin(s1, R0, R1);
    const eTilt = ease(lin(s1, vLap ? .78 : .58, 1));
    camTmp.pos.set(0, hTop, 0).lerp(POSE_B.pos, eTilt);
    camTmp.tgt.set(0, 0, 0).lerp(POSE_B.tgt, eTilt);
    camTmp.up.set(0, 0, -1).lerp(new THREE.Vector3(0, 1, 0), eTilt).normalize();
    /* ---- 03 → 04: the calendar warp, sized and coloured by who it's for ---- */
    const eb = ease(lin(s2, 0, .62));
    tileU.uBend.value = eb; tileU.uSize.value = ease(lin(s2, .2, .8)); heroU.uSize.value = tileU.uSize.value;
    if (P >= 2) { camTmp.pos.copy(POSE_B.pos).lerp(POSE_C.pos, eb); camTmp.tgt.copy(POSE_B.tgt).lerp(POSE_C.tgt, eb); camTmp.up.set(0, 1, 0); }
    camTmp.pos.x += .04 * Math.sin(time * .3);
    cam.position.copy(camTmp.pos); cam.up.copy(camTmp.up); cam.lookAt(camTmp.tgt); cam.updateMatrixWorld();
    tileU.uTime.value = time; heroU.uTime.value = time;
    /* ---- 04 → 05: one card flies to camera ---- */
    {
      const g = heroPose(eb, tileU.uSize.value);
      { // the runway: at beat 03 the field runs toward us forever, faster when the visitor pushes; it lands on whole rows before the wave
        if (P === 2 && rest && !shot) tileU.uScroll.value = (tileU.uScroll.value + dt * (.55 + (tmS - 1) * 2.6)) % LZ;
        else { const sn = Math.round(tileU.uScroll.value / SP) * SP; tileU.uScroll.value += (sn - tileU.uScroll.value) * Math.min(1, dt * 9); if (Math.abs(sn - tileU.uScroll.value) < .002) tileU.uScroll.value = sn % LZ; }
        const al = Math.abs(tileU.uScroll.value - Math.round(tileU.uScroll.value / SP) * SP) < .002;
        tileU.uHeroOn.value = al && !(P === 2 && rest && !shot) ? 1 : 0;
        // the sun: it slides in front, sinks behind the horizon while the lights go down, and stays down once the gold takes over
        if (P === 2 && (rest || shot)) sinkRest = easeS(lin(tIn, .3, 6.6));                 // a slow, visible sunset
        if (P < 1.5) sinkRest = 0;
        const sR = shot && P > 2 ? 1 : sinkRest, elRest = mix(.14, -.075, sR);
        const el = P <= 2 ? (P < 2 ? .14 : elRest) : P < 3 ? mix(elRest, .07, ease(lin(s2, .02, .5))) : .07;   // 04: the sun wakes and climbs back
        const fS = ease(lin(P, 1.3, 1.9));
        skyU.uSun.value.copy(SUN).lerp(vC.set(.36, el, -1).normalize(), fS).normalize();
        skyU.uSet.value = (P < 2 ? 0 : sR) * (P > 2 ? 1 - ease(lin(s2, .05, .55)) : 1);
        tileU.uSunG.value.set(cam.position.x + .36 * 30, cam.position.z - 30);
        tileU.uSunD.value.copy(skyU.uSun.value); skyU.uTime.value = time;
        const sunVis = sm(lin(skyU.uSun.value.y, -.03, .03)) * ease(lin(P, 1.55, 1.95)) * (P < 3.2 ? 1 : 0);
        tileU.uGlit.value = sunVis * (1 - eb);                                                // the sun road lives while the field lies flat
        compU.uRays.value = (BLOOM ? 1 : 0) * sunVis * (P <= 2 ? 1 : 1 - lin(P, 2.2, 2.6));
        compU.uFilm.value = P > 1.4 && P < 3.96 ? Math.min(lin(P, 1.4, 1.8), 1 - lin(P, 3.85, 3.96)) : 0;
      }
      { // lights: down while beat 03 rests, back on with the gold wave, spreading from David's letter
        vB.copy(cam.position).addScaledVector(skyU.uSun.value, 100).project(cam); compU.uLC.value.set(vB.x * .5 + .5, vB.y * .5 + .5);   // the light comes from the sun
        if (P === 2 && (rest || shot)) dkRest = easeS(lin(tIn, 2.6, 6.9));                    // night falls as the sun goes under
        const dk = P < 2 ? 0 : P === 2 ? dkRest : P < 3 ? (shot ? 1 : dkRest) : 0;
        compU.uDark.value = dk; compU.uLR.value = P <= 2 ? -.2 : mix(-.2, 2.8, Math.pow(lin(s2, .12, .85), 1.15));
        compU.uSpark.value = dk * Math.sin(Math.PI * lin(s2, 0, .4)) * .6;          // the sun wakes: a swelling glow on the horizon
        if (P < 2) dkRest = 0;
      }
      const e = Math.min(1, 1.9 * lin(s1, R0, R1)); const a = sm(lin(e, .05, .23));
      const sc = mix(1, 2.92, tileU.uSize.value) * a;
      const f = ease(lin(s3, 0, hasEye ? .62 : 1));
      qA.setFromRotationMatrix(g.rot); qB.copy(cam.quaternion);
      const d = 1, Hs = 2 * d * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), Ws = Hs * scrA;
      vB.set(0, 0, -d).applyQuaternion(cam.quaternion).add(cam.position);
      vA.copy(g.pos).lerp(vB, f); qA.slerp(qB, f);
      const w = Math.exp(mix(Math.log(Math.max(1e-4, TW * sc)), Math.log(Ws), f)), hh = Math.exp(mix(Math.log(Math.max(1e-4, TH * sc)), Math.log(Hs), f));
      let zw = w, zh = hh;
      if (hasEye && s3 > .5) {
        // past full screen: push into the wax seal (uv .5,.42, Ø .17 card heights) until it matches the seal plate's first frame
        const zc = Math.max(1, scrA / 1.7778), Zs = SEAL_D * zc / .17, k = easeS(lin(s3, .5, .96)), z = Math.exp(Math.log(Zs) * k);
        const cy = .08 * hh * z + mix(-.08 * hh, SEAL_Y * zc * Hs, (z - 1) / (Zs - 1));
        zw = w * z; zh = hh * z; vA.addScaledVector(vC.set(0, 1, 0).applyQuaternion(cam.quaternion), cy);
      }
      sA.set(zw, zh, 1); mHero.compose(vA, qA, sA); hero.matrix.copy(mHero); hero.matrixWorldNeedsUpdate = true;
      heroU.uAsp.value = w / hh; heroU.uMorph.value = hasEye ? 0 : lin(s3, .1, .85); heroU.uDark.value = hasEye ? easeS(lin(s3, .55, .95)) : 0;
      hero.visible = a > .001 && tileU.uHeroOn.value > .5;
    }
    const worldOn = P >= 1 && P < 3.985 && s1 > (vLap ? LE + .04 : .3);

    /* ---- 05: Yanis speaks · 05 → 06: the card closes into the porthole ---- */
    const W = css.w, H = css.h;
    const rP = VL[PORT].pr * Math.max(1, scrA / (16 / 9)) * H;   // porthole glass radius on screen at T = 0
    {
      const e = ease(lin(s4, 0, .7)), vsc = P < 5 ? mix(1.15, 1, ease(lin(s4, .2, 1))) : 1, rr = rP * vsc;
      cardU.uRect.value.set(mix(0, W / 2 - rr, e), mix(0, H / 2 - rr, e), mix(W, 2 * rr, e), mix(H, 2 * rr, e));
      cardU.uRad.value = mix(0, rr, e);
      const vs = mix(.86, 1.7, e); cardU.uVS.value = vs; cardU.uVX.value = mix(.5, .475, e); cardU.uVY.value = mix(.5 / .86, .62, e);
      const cut = false;
      cardU.uA.value = P >= 3.985 && P < 5 ? 1 - lin(s4, .78, .98) : 0;
      const eyeGo = !vSeal || (shot ? tIn > EYE_SW : eyePh >= 2);
      const vTarget = P < 4 ? 0 : (P === 4 && rest ? (tIn > .1 && eyeGo ? 1 : 0) : 1 - lin(s4, .76, .96));
      cardVid = P > 4 || shot ? vTarget : cardVid + (vTarget - cardVid) * Math.min(1, dt * 3.2); cardU.uVidA.value = cardVid;
      cardU.uTime.value = time;
      if (vSeal) {
        // 04 → 05: the seal plate takes over from the 3D seal; 05: seal → eye → out of the pupil onto Yanis, then the live card
        let a = 0, m = 0;
        if (P > 3 && P < 4) a = lin(s3, .9, .975);
        else if (P === 4 && rest) {
          if (shot) { m = lin(tIn, EYE_SW - .15, EYE_SW + .15); a = 1 - lin(tIn, EYE_T, EYE_T + .4); }
          else { m = eyeMix; a = eyePh === 3 ? 1 - lin((now - eyeDoneT) / 1000, 0, .45) : 1; }
        } else if (P > 4 && P < 4.4) { a = (shot || eyePh < 3 ? 1 : 1 - lin((now - eyeDoneT) / 1000, 0, .45)) * (1 - lin(s4, 0, .22)); m = shot ? 1 : eyeMix; }
        const zc = Math.max(1, scrA / 1.7778);
        eyeU.uReady.value = m; eyeU.uA.value = a; eyeU.uZ.value = 1; eyeU.uC.value.set(0, 0); eyePlate.visible = a > .001;
      }
    }
    const at4 = P === 4 && rest, t4 = !vSeal ? tIn : shot ? tIn - EYE_T : eyePh === 3 ? (now - eyeDoneT) / 1000 : -1;
    mailEl.style.opacity = at4 ? lin(t4, .8, 1.4) : (P > 4 && P < 4.3 ? 1 - lin(s4, 0, .2) : 0);
    soundBtn.style.opacity = started && !shot ? 1 : 0;
    soundBtn.style.pointerEvents = started && !shot ? 'auto' : 'none';
    // music: fades in after the start, dips under Yanis's voice
    if (music) {
      const talk = soundOn && ((!vY.muted && !vY.paused && vY.volume > .2) || (vEnd && !vEnd.muted && !vEnd.paused));
      const night = P === 2 ? compU.uDark.value : P > 2 && P < 3 ? compU.uDark.value * (1 - ease(lin(s2, .05, .6))) : 0;
      mVol += ((soundOn ? (talk ? .16 : .62) * (1 - .9 * night) : 0) - mVol) * Math.min(1, dt * (mVol < .05 ? 1.2 : 2.5));
      const mr = 1 + Math.min(.07, (tmS - 1) * .013); if (Math.abs(music.playbackRate - mr) > .003) music.playbackRate = mr;
      if (mGain) mGain.gain.value = mVol; else music.volume = Math.min(1, mVol);
    }
    // autoplay: the film runs on its own — when a beat's animation is done (and its line has been read), the next one starts
    if (started && !shot) {
      const kr = Math.round(P), atR = Math.abs(P - kr) < 1e-6;
      if (!atR) autoAt = -1;
      else if (target === P && kr < N - 1 && autoAt !== kr) {
        const done = kr === 0 ? arrEnded || tIn > 13
          : kr === 4 ? (yDone && now - yDoneT > 500) || tIn > 40
          : kr === 5 ? (vDive ? (vDive.ended || vDive.currentTime >= vDive.duration - .08) && tIn > DESC_AT + 1 : tIn > 4) || tIn > DIVE_AT + 16
          : tIn > [0, 2.6, 7.6, 3][kr];
        if (done) { autoAt = kr; go(nb(kr, 1)); }
      }
    }

    /* ---- 06: porthole → pool → the phone ---- */
    if (vDive) {
      // the camera pushes into the porthole glass, then the pool plate (David on the float) plays down to his phone
      // through the porthole glass, over the villa, down onto the pool and its float (vortex 0 → 1.15)
      vT = vDesc ? 0 : (P < 5 ? 0 : (P === 5 && rest ? ease(lin(tIn, .15, DIVE_AT)) : 1));
      vx.U.uT.value = vT; vx.U.uTwist.value = vcfg.twist ?? .28;
      const dA = P < 5 ? 0 : (P === 5 && rest ? (vDesc ? lin(tIn, DESC_AT, DESC_AT + .12) : lin(tIn, DIVE_AT, DIVE_AT + .3)) : 1);
      const onDesc = vDesc && P === 5 && rest && !descDone();
      const land = 1;
      const vxOn = P > 4.2 && dA < 1;
      vxc.style.opacity = vxOn ? (P < 5 ? ease(lin(s4, .3, .8)) : 1) : 0;
      vxc.style.transform = `scale(${P < 5 ? mix(1.15, 1, ease(lin(s4, .2, 1))) : 1})`;
      if (dA > 0) {
        // 06 → 07: zoom into the phone screen of the plate's last frame (screen centre at 964,269 of 1280×720)
        const landed = shot || !vDive.duration ? 1 : lin(vDive.currentTime, vDive.duration - .6, vDive.duration - .05);
        const e = ease(lin(s5, 0, .7)) * mix(.25, 1, landed), Zp = 2.35, Zc = Math.exp(Math.log(Zp) * e), iw = (1 - 1 / Zc) / (1 - 1 / Zp);
        const pv = onDesc ? vDesc : vDive, pt = onDesc ? tDesc : tDive;
        plateU.tA.value = pt; plateU.tP.value = pt; plateU.uReady.value = pv.readyState >= 2 ? 1 : 0;
        plateU.uZ.value = Zc * land; plateU.uC.value.set((964 / 1280 - .5) * 1.7778 * iw, (.5 - 269 / 720) * iw);
        if (onDesc) { const o = 1 - ease(lin(tIn, DESC_AT, DESC_AT + 1.2)); plateU.uC.value.set(VL[PORT].px * o, VL[PORT].py * o); }   // the vortex centred the porthole
        plateU.uA.value = dA; plateU.uFlash.value = 0; plate.visible = true;
      }
      phoneU.uA.value = 0;
      if (vxOn) vx.render(now);
    } else {
      // fallback without the plate: porthole → pool (vortex), the phone on the float plays Yanis, we enter its screen
      const base = 1;
      if (P < 5) { vT = 0; vStart = base; }
      else if (P === 5 && rest) { vT = tIn < 3.2 ? holdMap(Math.min(1, tIn / 3.2)) : 1 + .3 * ease(lin(tIn, 3.2, 5)); vStart = vT; }
      else if (P > 5) vT = mix(vStart, base + .999, ease(lin(u, 0, .8)));
      vx.U.uT.value = vT; vx.U.uTwist.value = vcfg.twist ?? .28;
      const vxOn = P > 4.2;
      vxc.style.opacity = vxOn ? (P < 5 ? ease(lin(s4, .3, .8)) : 1) : 0;
      vxc.style.transform = `scale(${P < 5 ? mix(1.15, 1, ease(lin(s4, .2, 1))) : 1})`;
      const inPool = vT >= base - .001 && P >= 5;
      if (inPool) {
        const tt = Math.min(vT, base + .999), S = vortexZoom(VL, tt, scrA).S, L = VL[POOL], f = tt - base;
        const hh = L.pr * S * H, hw = hh * (L.pa || 1), th = (vcfg.twist ?? .28) * f * 1.2 + .04 * Math.sin(time * .3);
        const e2 = ease(lin(s5, .5, .85)), grow = 1 + .4 * e2;
        phoneU.uRect.value.set(W / 2 - hw * grow, H / 2 - hh * grow, 2 * hw * grow, 2 * hh * grow);
        phoneU.uRot.value = th * (1 - e2); phoneU.uRad.value = (L.round || .18) * L.pr * S * H * (1 - e2);
        phoneU.uVS.value = .9; phoneU.uVX.value = .5; phoneU.uVY.value = .5 / .9; phoneU.uVidA.value = 1; phoneU.uTime.value = time;
        phoneU.uA.value = lin(vT, base, base + .12) * (1 - lin(s5, .6, .85));
        if (!shot && P <= 6 && vY.paused && !(P > 3.6 && P < 4.4) && !(vEnd && P > 5.4)) vY.play().catch(() => {});
      } else phoneU.uA.value = 0;
      if (vxOn) vx.render(now);
    }
    if (P > 5) {                                         // inside the screen: Yanis framed full screen behind the sheet
      cardU.uRect.value.set(0, 0, W, H); cardU.uRad.value = 0; cardU.uVS.value = .86; cardU.uVX.value = .5; cardU.uVY.value = .5 / .86; cardU.uRot.value = 0;
      cardU.uA.value = lin(s5, .55, .8); cardU.uVidA.value = 1;
      const useEnd = vEnd && P > 5.4 && vEnd.readyState >= 2;
      cardU.tV.value = useEnd ? tEnd : tY; cardU.uKey.value.copy(useEnd ? KEY_END : KEY_Y);
      const vv = useEnd ? vEnd : vY; cardU.uPx.value.set(1 / (vv.videoWidth || 1280), 1 / (vv.videoHeight || 720));
    } else if (cardU.tV.value !== tY) { cardU.tV.value = tY; cardU.uKey.value.copy(KEY_Y); cardU.uPx.value.set(1 / (vY.videoWidth || 1280), 1 / (vY.videoHeight || 720)); }
    /* ---- 07: into the phone: the booking sheet ---- */
    sheetEl.style.opacity = lin(s5, .55, 1);
    sheetEl.style.pointerEvents = s5 > .9 ? 'auto' : 'none';
    sheetEl.style.setProperty('--sy', `${mix(48, 0, ease(lin(s5, .5, 1)))}px`);

    /* ---- impacts: a hit of camera shake, punch-in and motion blur wherever two shots meet ---- */
    {
      const cross = (x, sNow = P, sPrev = lastP) => sPrev < x && sNow >= x;
      if (lastP >= 0) {
        if (cross(.0008)) { glitch(1); hit(shot || !arrEnded ? .85 : .3); }   // film → crane: Yanis isn't quite where he was — a short glitch carries the cut
        if (vLap && cross(1.0008)) hit(.4);                                  // desk → the lid lifts
        if (vLap && cross(1 + LE + .075)) hit(.55);                          // into the screen → the envelopes
        if (cross(hasEye ? 3.94 : 3.975)) hit(hasEye ? .26 : .32);           // the card reaches the lens / the seal plate takes over
        if (cross(4.68)) hit(.28);                                           // the card locks into the porthole
        if (cross(5.6)) hit(.7);                                             // the phone screen → Yanis
        if (!shot && soundOn && P > lastP) { if (cross(2.0008)) SFX.riser(1.5); if (cross(2.3)) SFX.chimes(); }   // the sun rises, the gold rains
        if (cross(5.0008) && vDive && !shot && !vDive.ended && vDive.currentTime < vDive.duration - .3) hit(.6);   // pool plate cut short
        if (P === 5 && rest && lastTIn < DESC_AT && tIn >= DESC_AT) hit(.22); // the drone takes off
      }
      const age = (now - hitT) / 1000, A = hitA * Math.exp(-age * 6.5);
      const n1 = Math.sin(now * .093) * Math.cos(now * .041), n2 = Math.sin(now * .071 + 1.3) * Math.cos(now * .057);
      compU.uShake.value.set(n1 * .011 * A, n2 * .011 * A);
      compU.uPunch.value = .045 * A * Math.exp(-age * 2);
      // continuous motion blur on the fast push-ins
      const rb = (vLap && k === 1 ? Math.sin(Math.PI * lin(s1, LE - .1, LE + .1)) * .05 : 0)
        + (k === 3 ? Math.sin(Math.PI * lin(s3, .2, .95)) * .05 : 0)
        + (k === 5 ? Math.sin(Math.PI * lin(s5, .2, .75)) * .06 : 0)
        + (k === 4 ? Math.sin(Math.PI * lin(s4, .05, .7)) * .03 : 0)
        + (P === 2 && rest ? Math.min(.05, (tmS - 1) * .008) : 0);           // the runway at speed
      compU.uRBlur.value = Math.min(.12, (CALM ? rb * .4 : rb) + A * .07);
      if (CALM) { const da = (now - dipT) / 1000; if (da < .5) compU.uDark.value = Math.max(compU.uDark.value, .5 * Math.sin(Math.PI * da / .5)); }   // a soft dip of light instead of the glitch
      if (!shot) SFX.frame({ rotV: pullU.uRotV.value * 10, rotP: pullU.uRot.value, sink: skyU.uSet.value,
        drone: P >= 1.8 && P <= 2.3 ? ease(lin(P, 1.8, 2)) * (1 - compU.uDark.value) * (P > 2 ? 1 - lin(P, 2, 2.15) : 1) : 0 });
      { const ga = (now - glT) / 1000, flick = Math.sin(now * .09) > -.3 ? 1 : .2;
        compU.uGlitch.value = ga < .42 ? glA * (1 - ga / .42) * flick : 0; }
      vxc.style.translate = A > .01 ? `${(n1 * .011 * A * css.w).toFixed(1)}px ${(-n2 * .011 * A * css.h).toFixed(1)}px` : '';
      lastP = P; lastTIn = tIn;
    }

    /* ---- draw ---- */
    if (POST) renderer.setRenderTarget(rtMain);
    renderer.setClearColor(NIGHT, (worldOn || P < 1) ? 1 : 0); renderer.clear();
    if (worldOn) renderer.render(world, cam);
    renderer.render(over, ocam);
    kick = Math.max(0, kick - dt * 1.6); compU.uKick.value = kick * kick;
    if (POST) post(now);
  }
  requestAnimationFrame(frame);
}

if (root) boot().catch(e => { console.error('[pres]', e); root.classList.add('no-gl'); });
