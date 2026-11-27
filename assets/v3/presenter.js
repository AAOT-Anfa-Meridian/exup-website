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
import { createVortex, vortexZoom } from './vortex.js';

const root = document.getElementById('pres');

const N = 7;
const SEG = [5.2, 4.4, 3.4, 2.8, 2.8, 3.2];
let CE = .62;
const DIVE_AT = 1.6;                                   // s into beat 06 when the pool plate takes over from the porthole                                          // share of transition 01→02 used by the climb          // seconds for transition k → k+1
const COPY = {
  en: [
    ['Monaco, 19:42', 'Yanis has a meeting.'],
    ['He was never here.', 'Every frame you just watched was generated. Even him.'],
    ['Every cold email looks the same.', '10,000 messages. Same size. Same silence.'],
    ['Now size each one by who it’s for.', 'One prospect. One message. One reason to answer.'],
    ['Made for one person.', 'Michael gets Yanis. By name, in his language.'],
    ['Delivered where they read.', 'Inbox, WhatsApp, LinkedIn. Straight to the screen in their hand.'],
    ['Your turn.', '15 minutes with Yanis. The real one.']
  ],
  fr: [
    ['Monaco, 19 h 42', 'Yanis a un rendez-vous.'],
    ['Il n’était pas là.', 'Chaque image que vous venez de voir a été générée. Lui aussi.'],
    ['Tous les cold emails se ressemblent.', '10 000 messages. Même taille. Même silence.'],
    ['Maintenant, taillez chacun pour qui le lit.', 'Un prospect. Un message. Une raison de répondre.'],
    ['Fait pour une seule personne.', 'Michael reçoit Yanis. À son nom, dans sa langue.'],
    ['Livré là où ils lisent.', 'Email, WhatsApp, LinkedIn. Directement sur l’écran qu’ils tiennent.'],
    ['À vous.', '15 minutes avec Yanis. Le vrai.']
  ]
};
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/<>+';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lin = (x, a, b) => clamp((x - a) / (b - a));
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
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
vec4 keyed(sampler2D tv, vec2 vuv){
  vec3 v = texture2D(tv, vuv).rgb;
  float gk = v.g - max(v.r, v.b);
  float a = 1. - smoothstep(.028, .075, gk);
  v.g = min(v.g, max(v.r, v.b) * 1.04 + .01);
  return vec4(v, a);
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
  const lineEl = stage.querySelector('.pr-line'), subEl = stage.querySelector('.pr-sub'), countEl = stage.querySelector('.pr-count b');
  const mailEl = stage.querySelector('.pr-mail'), sheetEl = stage.querySelector('.pr-sheet'), hintEl = stage.querySelector('.pr-hint');
  const soundBtn = stage.querySelector('.pr-sound');
  const ticks = [...stage.querySelectorAll('.pr-ticks i')];
  const params = new URLSearchParams(location.search);
  const shot = params.has('shot');

  /* ---------- navigation ---------- */
  let target = 0, shown = -1;
  const inView = () => { const r = root.getBoundingClientRect(); return r.top <= 2 && r.bottom >= innerHeight - 2; };
  const beatTop = k => root.offsetTop + k * (root.offsetHeight - innerHeight) / (N - 1);
  const go = k => { k = clamp(k, 0, N - 1); scrollTo({ top: beatTop(k), behavior: RM ? 'auto' : 'smooth' }); };
  const readScroll = () => { if (shot) return; const r = root.getBoundingClientRect(); target = Math.round(clamp(-r.top / (r.height - innerHeight)) * (N - 1)); };
  addEventListener('scroll', readScroll, { passive: true }); readScroll();
  addEventListener('keydown', e => {
    if (!inView() || e.target.closest('input,textarea,select')) return;
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); go(target + 1); }
    if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); go(target - 1); }
  });
  stage.querySelector('.pr-next').addEventListener('click', () => go(target + 1));
  stage.querySelector('.pr-prev').addEventListener('click', () => go(target - 1));
  ticks.forEach((t, i) => t.addEventListener('click', () => go(i)));

  /* ---------- headline: decode (tech) + italic line (luxe) ---------- */
  let lineT0 = 0, lineChars = [], lineDone = true;
  function buildLine(k) {
    const [h, s] = COPY[lang()][k];
    lineEl.setAttribute('aria-label', h);
    lineEl.innerHTML = h.split(' ').map(w => `<span class="w">${[...w].map(ch => `<span class="c" data-c="${ch}">${ch}</span>`).join('')}</span>`).join(' ');
    lineChars = [...lineEl.querySelectorAll('.c')];
    subEl.textContent = s;
    for (const el of [lineEl, subEl]) { el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); }
    countEl.textContent = String(k + 1).padStart(2, '0');
    ticks.forEach((t, i) => t.classList.toggle('on', i === k));
    root.dataset.beat = k;
  }
  function renderLine(age) {             // age in ms since the line changed
    let done = true;
    lineChars.forEach((el, i) => {
      const start = i * 16, settle = 240 + i * 30;
      if (age < start) { el.style.opacity = 0; done = false; return; }
      el.style.opacity = 1;
      const ch = el.dataset.c;
      if (age >= settle || /[\s.,’'—:]/.test(ch)) { if (el.textContent !== ch) el.textContent = ch; el.classList.remove('g'); if (age < settle) done = false; return; }
      done = false;
      el.textContent = GLYPHS[(Math.floor(age / 45) * 7 + i * 13) % GLYPHS.length]; el.classList.add('g');
    });
    return done;
  }
  function setLine(k, now) { if (k === shown) return; shown = k; buildLine(k); lineT0 = now; lineDone = false; }
  document.addEventListener('exup:lang', () => { const k = shown; shown = -1; setLine(k, performance.now()); });
  setLine(0, performance.now());
  if (RM) {
    root.classList.add('no-gl'); renderLine(1e6);
    addEventListener('scroll', () => { setLine(target, 0); renderLine(1e6); }, { passive: true });
    return;
  }

  /* ---------- renderer & assets ---------- */
  const mobile = matchMedia('(max-width: 760px)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, premultipliedAlpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
  renderer.autoClear = false;
  const loader = new THREE.TextureLoader();
  const A = 'assets/v3/presenter/';
  const [tTop, tDesk, tPoster] = await Promise.all(['topdown.jpg', 'desk.jpg', shot ? 'arrival-end.jpg' : 'arrival-poster.jpg'].map(f => loader.loadAsync(A + f)));
  for (const t of [tTop, tDesk]) { t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; }
  const mkVid = (src, loop) => { const v = document.createElement('video'); Object.assign(v, { src, muted: true, loop, playsInline: true, preload: 'auto', crossOrigin: 'anonymous' }); v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); return v; };
  const vArr = mkVid(A + (mobile ? 'arrival-m.mp4' : 'arrival.mp4'), false);
  const vY = mkVid(A + 'yanis-gs.mp4', true);
  const tArr = new THREE.VideoTexture(vArr), tY = new THREE.VideoTexture(vY);
  // optional generated transition plates (first frame / last frame matched)
  const [hasCrane, hasDive] = await Promise.all([exists(A + 'crane.mp4'), exists(A + 'dive.mp4')]);
  const vCrane = hasCrane ? mkVid(A + 'crane.mp4', false) : null, tCrane = vCrane ? new THREE.VideoTexture(vCrane) : null;
  const vDive = hasDive ? mkVid(A + 'dive.mp4', false) : null, tDive = vDive ? new THREE.VideoTexture(vDive) : null;
  if (vCrane) { CE = .72; const fit = () => { if (vCrane.duration) SEG[0] = vCrane.duration / CE; }; vCrane.addEventListener('loadedmetadata', fit); fit(); }
  const vcfg = JSON.parse(root.querySelector('script.vx-cfg').textContent);
  // with the dive plate the vortex starts on the pool (= the plate's last frame); otherwise porthole → pool
  const VL = vcfg.layers, POOL = VL.findIndex(l => l.name === 'pool'), PORT = VL.findIndex(l => l.name === 'porthole');
  const vx = await createVortex(vxc, { ...vcfg, dpr: mobile ? 1.25 : 1.75 });

  const NIGHT = new THREE.Color(0x0A1730);
  const NIGHT_GL = `vec3(${NIGHT.r.toFixed(4)},${NIGHT.g.toFixed(4)},${NIGHT.b.toFixed(4)})`;
  const css = { w: 1, h: 1 };
  const buf = new THREE.Vector2();

  /* ---------- 3D world: overhead tarmac → field of envelopes → calendar warp ---------- */
  const world = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(40, 1, 0.05, 200);
  const GW = 16, GH = 16 * 1088 / 1920;
  const groundU = { tTop: { value: tTop }, uFade: { value: 0 } };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(GW, GH).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: groundU,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform sampler2D tTop; uniform float uFade; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tTop, vUv).rgb; gl_FragColor = vec4(mix(c, ${NIGHT_GL}, uFade), 1.); }`
  }));
  world.add(ground);

  const COLS = 100, ROWS = 100, SP = 0.42, TW = 0.34, TH = 0.22, Z0 = 1.5, RB = 3.0;
  const cellX = i => (i - (COLS - 1) / 2) * SP, cellZ = j => 4.6 - j * SP;
  const HI = 50, HJ = 24, HERO = HJ * COLS + HI;
  const tg = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(TW, TH));
  tg.instanceCount = COLS * ROWS;
  const aCell = new Float32Array(COLS * ROWS * 2), aRnd = new Float32Array(COLS * ROWS * 3), aHero = new Float32Array(COLS * ROWS);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let j = 0, n = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++, n++) {
    aCell[n * 2] = cellX(i); aCell[n * 2 + 1] = cellZ(j);
    aRnd[n * 3] = rnd(); aRnd[n * 3 + 1] = rnd(); aRnd[n * 3 + 2] = rnd(); aHero[n] = n === HERO ? 1 : 0;
  }
  tg.setAttribute('aCell', new THREE.InstancedBufferAttribute(aCell, 2));
  tg.setAttribute('aRnd', new THREE.InstancedBufferAttribute(aRnd, 3));
  tg.setAttribute('aHero', new THREE.InstancedBufferAttribute(aHero, 1));
  const tileU = { uRise: { value: 0 }, uBend: { value: 0 }, uSize: { value: 0 }, uTime: { value: 0 } };
  const BEND_GLSL = `
    void bendAt(float x, float z, float bend, out vec3 base, out vec3 F, out vec3 Nn){
      float s = -z - ${Z0.toFixed(2)}; float Re = mix(600., ${RB.toFixed(2)}, bend);
      float ang = s > 0. ? clamp(s / Re, 0., 1.5707963) : 0.;
      float rest = s > 0. ? max(0., s - Re * 1.5707963) : 0.;
      base = s > 0. ? vec3(x, Re * (1. - cos(ang)) + rest, -${Z0.toFixed(2)} - Re * sin(ang)) : vec3(x, 0., z);
      F = vec3(0., sin(ang), -cos(ang)); Nn = vec3(0., cos(ang), sin(ang));
    }`;
  const tiles = new THREE.Mesh(tg, new THREE.ShaderMaterial({
    uniforms: tileU,
    vertexShader: `attribute vec2 aCell; attribute vec3 aRnd; attribute float aHero;
      uniform float uRise, uBend, uSize, uTime; varying vec2 vUv; varying float vImp, vDist, vPal;
      ${BEND_GLSL}
      void main(){
        vUv = uv;
        float e = abs(aCell.y) * .05 + abs(aCell.x) * .022 + aRnd.x * .22;
        float a = smoothstep(e, e + .18, uRise);
        float imp = pow(aRnd.y, 2.6);
        float sc = a * mix(1., .32 + 2.6 * imp, uSize) * (1. - aHero);
        vec3 base, F, Nn; bendAt(aCell.x, aCell.y, uBend, base, F, Nn);
        vec3 wp = base + position.x * sc * vec3(1.,0.,0.) + position.y * sc * F + Nn * (.012 + uSize * imp * .15
                  + .05 * uSize * sin(aCell.x * .6 + aCell.y * .4 + uTime * 1.2));
        vImp = imp; vPal = aRnd.z;
        vec4 mv = modelViewMatrix * vec4(wp, 1.); vDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float uSize; varying vec2 vUv; varying float vImp, vDist, vPal;
      void main(){
        vec2 q = (vUv - .5) * vec2(${(TW / TH).toFixed(4)}, 1.);
        vec2 h = vec2(${(TW / TH).toFixed(4)}, 1.) * .5 - .07; float sd = length(max(abs(q) - h, 0.)) - .07;
        if (sd > 0.) discard;
        vec3 grey = vec3(.50,.53,.58);
        vec3 pal = vPal < .3 ? vec3(.98,.95,.88) : vPal < .55 ? vec3(.80,.66,.45) : vPal < .8 ? vec3(.84,.36,.25) : vec3(.45,.60,.82);
        float k = smoothstep(.12, .55, vImp) * uSize;
        vec3 base = mix(grey, pal, k) * mix(1., .34 + .66 * smoothstep(0., .25, vImp), uSize);
        float fy = .40 + .60 * abs(vUv.x - .5) * 2.;
        float line = smoothstep(.04, 0., abs(vUv.y - fy)) * step(.38, vUv.y);
        float border = smoothstep(-.035, 0., sd);
        vec3 c = base * (.86 + .18 * vUv.y);
        c = mix(c, base * .6, max(line, border * .75));
        c = mix(c, ${NIGHT_GL}, smoothstep(7., 34., vDist));
        gl_FragColor = vec4(c, 1.);
      }`
  }));
  tiles.frustumCulled = false; world.add(tiles);

  const heroU = { uMorph: { value: 0 }, uAsp: { value: TW / TH }, uTime: { value: 0 }, uSize: { value: 0 } };
  const hero = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: heroU,
    vertexShader: 'varying vec2 vUv; varying float vDist; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.); vDist = -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float uMorph, uAsp, uTime, uSize; varying vec2 vUv; varying float vDist; ${CARD}
      void main(){
        vec2 q = (vUv - .5) * vec2(uAsp, 1.);
        float rad = mix(.07, 0., smoothstep(.0, .6, uMorph)); vec2 h = vec2(uAsp, 1.) * .5 - rad;
        if (length(max(abs(q) - h, 0.)) - rad > 0.) discard;
        vec3 env = mix(vec3(.50,.53,.58), vec3(.86,.70,.46), uSize) * (.86 + .18 * vUv.y);
        float fy = .40 + .60 * abs(vUv.x - .5) * 2.;
        env = mix(env, env * .6, smoothstep(.04, 0., abs(vUv.y - fy)) * step(.38, vUv.y));
        vec3 c = mix(env, cardBg(vUv, uAsp, uTime), smoothstep(.1, .8, uMorph));
        c = mix(c, ${NIGHT_GL}, smoothstep(7., 34., vDist) * (1. - uMorph));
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
    uTopA: { value: 1 }, uTopZ: { value: 1 }, uTopC: { value: new THREE.Vector2(.5, .5) }, uA: { value: 0 }, uFlash: { value: 0 } };
  const pull = new THREE.Mesh(quad, new THREE.ShaderMaterial({
    uniforms: pullU, transparent: true, depthTest: false, vertexShader: QUAD_VS,
    fragmentShader: `uniform sampler2D tDesk, tTop; uniform vec2 uRes, uC, uTopC; uniform float uZ, uTopA, uTopZ, uA, uFlash; varying vec2 vUv;
      const float IA = ${IA.toFixed(5)};
      const vec4 BR = vec4(${(BX0 / 1920).toFixed(5)}, ${(1 - BY1 / 1088).toFixed(5)}, ${(BX1 / 1920).toFixed(5)}, ${(1 - BY0 / 1088).toFixed(5)});
      void main(){
        float scrA = uRes.x / uRes.y; vec2 p = (vUv - .5) * vec2(scrA, 1.);
        vec2 q = uC + p / uZ; vec2 uv = vec2(q.x / IA + .5, q.y + .5);
        vec3 col = texture2D(tDesk, uv).rgb;
        vec2 b = (uv - BR.xy) / (BR.zw - BR.xy);
        float ba = (BR.z - BR.x) * IA / (BR.w - BR.y);
        vec2 tuv = vec2(.5 + (b.x - .5) * ba / IA, b.y);
        tuv = uTopC + (tuv - .5) / uTopZ;
        float inB = step(0., b.x) * step(b.x, 1.) * step(0., b.y) * step(b.y, 1.);
        col = mix(col, texture2D(tTop, tuv).rgb, uTopA * inB);
        col = mix(col, vec3(1.,.95,.86), uFlash);
        gl_FragColor = vec4(col, uA);
      }`
  }));
  pull.renderOrder = 2; pull.frustumCulled = false; over.add(pull);

  const makeCard = order => {
  const cardU = { uRect: { value: new THREE.Vector4() }, uCss: { value: new THREE.Vector2(1, 1) }, tV: { value: tY }, uVS: { value: .86 },
    uVidA: { value: 0 }, uA: { value: 0 }, uRad: { value: 0 }, uTime: { value: 0 }, uRot: { value: 0 } };
  const card = new THREE.Mesh(quad, new THREE.ShaderMaterial({
    uniforms: cardU, transparent: true, depthTest: false, vertexShader: RECT_VS,
    fragmentShader: `uniform vec4 uRect; uniform sampler2D tV; uniform float uVS, uVidA, uA, uRad, uTime; varying vec2 vUv; ${CARD} ${KEY}
      void main(){
        float ca = uRect.z / uRect.w;
        vec3 c = cardBg(vUv, ca, uTime);
        vec2 vuv = vec2(.5 + (vUv.x - .5) * ca / (uVS * 1.7778), vUv.y / uVS);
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

  /* ---------- layout ---------- */
  let scrA = 16 / 9, hTop = 10;
  function size() {
    css.w = stage.clientWidth; css.h = stage.clientHeight; scrA = css.w / css.h;
    renderer.setSize(css.w, css.h, false); renderer.getDrawingBufferSize(buf);
    cam.aspect = scrA; cam.updateProjectionMatrix();
    const t = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    hTop = Math.min(GH / (2 * t), GW / (2 * t * scrA));
    cardU.uCss.value.set(css.w, css.h); phoneU.uCss.value.set(css.w, css.h);
    vx.size();
  }
  addEventListener('resize', size); size();

  /* ---------- state ---------- */
  let arrShot = false, P = 0, tIn = 0, last = performance.now(), vStart = 0, vT = 0, prevP = -1, arrEnded = false, yStarted = false, lineAgeShot = null;
  vArr.addEventListener('ended', () => { arrEnded = true; });
  const camTmp = { pos: new THREE.Vector3(), tgt: new THREE.Vector3(), up: new THREE.Vector3() };
  const POSE_B = { pos: new THREE.Vector3(0, 2.4, 5.2), tgt: new THREE.Vector3(0, .2, -6) };
  const POSE_C = { pos: new THREE.Vector3(.1, 1.0, 3.0), tgt: new THREE.Vector3(.2, 2.3, -4.4) };
  const holdMap = x => { const i = Math.floor(x), f = x - i, g = clamp((f - .25) / .75); return i + sm(g); };
  const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), vA = new THREE.Vector3(), vB = new THREE.Vector3(), sA = new THREE.Vector3(), mHero = new THREE.Matrix4();
  const V0 = new THREE.Vector2(0, 0), VC = new THREE.Vector2(.5, .5);
  function heroPose(bend, sz) {
    const x = cellX(HI), z = cellZ(HJ), s = -z - Z0, Re = mix(600, RB, bend);
    const ang = s > 0 ? clamp(s / Re, 0, Math.PI / 2) : 0, rest = s > 0 ? Math.max(0, s - Re * Math.PI / 2) : 0;
    const base = s > 0 ? new THREE.Vector3(x, Re * (1 - Math.cos(ang)) + rest, -Z0 - Re * Math.sin(ang)) : new THREE.Vector3(x, 0, z);
    const F = new THREE.Vector3(0, Math.sin(ang), -Math.cos(ang)), Nn = new THREE.Vector3(0, Math.cos(ang), Math.sin(ang));
    base.addScaledVector(Nn, .012 + sz * .15 + .02);
    return { pos: base, rot: new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), F, Nn) };
  }
  const seekTex = (v, t, tex) => new Promise(r => { if (!v) return r(); const d = () => { v.removeEventListener('seeked', d); tex.needsUpdate = true; r(); }; v.addEventListener('seeked', d); v.currentTime = t; setTimeout(r, 1500); });
  if (shot) window.__pres = {
    set(p, t = 0, vt) { P = p; tIn = t; const jobs = [];
      if (vDive && p >= 5) jobs.push(seekTex(vDive, p > 5 ? vDive.duration - .05 : Math.min(vDive.duration - .05, Math.max(0, t - DIVE_AT)), tDive));
      if (vCrane && p > 0 && p < 1) jobs.push(seekTex(vCrane, Math.min(vCrane.duration - .05, p * SEG[0]), tCrane));
      if (vt != null) jobs.push(seekTex(vY, vt % Math.max(1, (vY.duration || 10) - .2), tY));
      return Promise.all(jobs); },
    arr(t) { arrShot = t >= 0; P = 0; tIn = 0; return t < 0 ? Promise.resolve() : seekTex(vArr, t, tArr); },
    age(ms) { lineAgeShot = ms; },
    ready: () => vArr.readyState >= 2 && vY.readyState >= 2 && (!vCrane || vCrane.readyState >= 2), seg0: () => SEG[0],
    dbg: () => ({ P, vT, hasCrane, hasDive, CE, crane: vCrane && [vCrane.currentTime, vCrane.readyState, vCrane.duration, vCrane.seekable.length, vArr.seekable.length, vCrane.buffered.length && vCrane.buffered.end(0)], plate: plateU.tA.value === tCrane, ready: plateU.uReady.value })
  };

  soundBtn.addEventListener('click', () => {
    vY.muted = !vY.muted; soundBtn.classList.toggle('on', !vY.muted);
    soundBtn.setAttribute('aria-pressed', String(!vY.muted));
    if (vY.paused) vY.play().catch(() => {});
  });

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.1, (now - last) / 1000); last = now; const time = now / 1000;
    if (!shot) {
      if (P < target) { const k = Math.floor(P + 1e-6); P = Math.min(target, P + dt / SEG[Math.min(k, 5)] * (1 + (target - P - 1) * 1.5)); }
      else if (P > target) { const k = Math.max(0, Math.ceil(P - 1e-6) - 1); P = Math.max(target, P - dt / SEG[k] * 2.4 * (1 + (P - target - 1))); }
      if (P === prevP && Math.abs(P - Math.round(P)) < 1e-6) tIn += dt; else if (P !== prevP) tIn = 0;
      setLine(target === 1 && P < 1 && P - Math.floor(P) < CE ? 0 : target, now);
    } else { const lt = Math.min(N - 1, Math.ceil(P - 1e-6)); setLine(lt === 1 && P < 1 && P < CE ? 0 : lt, now); }
    if (!lineDone || shot) lineDone = renderLine(shot && lineAgeShot != null ? lineAgeShot : now - lineT0);
    prevP = P;
    const k = Math.min(5, Math.floor(P)), u = P - k, rest = Math.abs(P - Math.round(P)) < 1e-6;
    const seg = i => P >= i + 1 ? 1 : (k === i ? u : 0);
    const s0 = seg(0), s1 = seg(1), s2 = seg(2), s3 = seg(3), s4 = seg(4), s5 = seg(5);

    /* ---- videos ---- */
    if (!shot) {
      if (P < .5 && target === 0) { if (vArr.paused && !arrEnded) vArr.play().catch(() => {}); } else if (!vArr.paused) vArr.pause();
      if (P === 0 && tIn === 0 && arrEnded) { arrEnded = false; vArr.currentTime = 0; }
      if (vCrane) { if (k === 0 && P > 0 && target > 0) { if (vCrane.paused && !vCrane.ended) vCrane.play().catch(() => {}); } else { if (!vCrane.paused) vCrane.pause(); if (P === 0) vCrane.currentTime = 0; } }
      if (vDive) {
        if (P === 5 && rest && tIn >= DIVE_AT) { if (vDive.paused && !vDive.ended) vDive.play().catch(() => {}); }
        else if (P > 5) { if (!vDive.paused) vDive.pause(); if (!vDive.ended && vDive.currentTime < vDive.duration - .1) vDive.currentTime = vDive.duration - .05; }
        else { if (!vDive.paused) vDive.pause(); if (vDive.currentTime > 0) vDive.currentTime = 0; }
      }
      if (P > 5.4 && vY.paused) vY.play().catch(() => {});
      const yOn = P > 3.6 && P < 4.4;
      if (yOn) { if (P === 4 && rest && !yStarted) { vY.currentTime = 0; yStarted = true; } if (vY.paused && !vY.ended) vY.play().catch(() => {}); }
      else { if (!vY.paused && P < 4.9) vY.pause(); if (yStarted && P >= 4.4) { vY.currentTime = 0; } yStarted = false; if (!vY.muted) { vY.muted = true; soundBtn.classList.remove('on'); soundBtn.setAttribute('aria-pressed', 'false'); } }
    }
    hintEl.style.opacity = P === 0 && (arrEnded || tIn > 2.5) ? 1 : 0;

    /* ---- 01 → 02: film → overhead miniature (crane plate or fallback) → pull back to the desk ---- */
    const Zb = Math.max(1 / BOARD.h, scrA / BOARD.w), Zd = Math.max(1, scrA / IA);
    let Z = Zb, C = BOARD.c.clone(), topA = 1, topZ = 1, topC = VC.clone(), pullA = 0, pullFlash = 0;
    let plateA = 0, plateFlash = 0, plateZ = 1, plateTex = tArr, plateReady = (!shot || arrShot) && vArr.readyState >= 2;
    const pc = new THREE.Vector2();
    const pullBack = w => { Z = Math.exp(mix(Math.log(Zb), Math.log(Zd), w)); const iw = (1 / Z - 1 / Zb) / (1 / Zd - 1 / Zb); C.lerpVectors(BOARD.c, V0, iw); topA = 1 - sm(lin(w, .35, .75)); };
    if (P < 1) {
      plateA = 1;
      if (vCrane) {                                    // generated crane: first frame = film's last frame, last frame = the miniature
        if (s0 > 0) { plateTex = tCrane; plateReady = vCrane.readyState >= 2; }
        plateA = 1 - lin(s0, CE - .04, CE); pullA = lin(s0, CE - .04, CE);
      } else {                                         // fallback: push-in, sun flash, overhead miniature climbing back
        plateZ = 1 + .35 * ease(lin(s0, 0, .24)); pc.set(.12 * ease(lin(s0, 0, .24)), -.05 * ease(lin(s0, 0, .24)));
        plateFlash = lin(s0, .08, .22); plateA = 1 - lin(s0, .22, .28);
        pullA = lin(s0, .2, .22); pullFlash = 1 - lin(s0, .22, .4);
        const e = ease(lin(s0, .22, CE)); topZ = Math.pow(4.2, 1 - e); topC.lerpVectors(FIGUV, VC, e);
      }
      pullBack(ease(lin(s0, CE + .02, 1)));
    } else if (P < 2) {
      pullBack(P === 1 ? 1 : 1 - ease(lin(s1, 0, .3)));  /* 02 → 03: back into the board */
      if (P === 1 && rest) Z *= 1 + .01 * Math.sin(tIn * .5);
      pullA = 1 - lin(s1, .3, .36);
    }
    plateU.tA.value = plateTex; plateU.uReady.value = plateReady ? 1 : 0;
    plateU.uZ.value = plateZ; plateU.uC.value.copy(pc); plateU.uFlash.value = plateFlash; plateU.uA.value = plateA; plate.visible = plateA > 0;
    pullU.uZ.value = Z; pullU.uC.value.copy(C); pullU.uTopA.value = topA; pullU.uTopZ.value = topZ; pullU.uTopC.value.copy(topC);
    pullU.uA.value = pullA; pullU.uFlash.value = pullFlash; pull.visible = pullA > 0;

    /* ---- 03: 10,000 grey emails rise from the tarmac ---- */
    groundU.uFade.value = lin(s1, .5, .8);
    tileU.uRise.value = 1.9 * lin(s1, .36, .86);
    const eTilt = ease(lin(s1, .58, 1));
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
      const e = Math.min(1, 1.9 * lin(s1, .36, .86)); const a = sm(lin(e, .05, .23));
      const sc = mix(1, 2.92, tileU.uSize.value) * a;
      const f = ease(lin(s3, 0, 1));
      qA.setFromRotationMatrix(g.rot); qB.copy(cam.quaternion);
      const d = 1, Hs = 2 * d * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), Ws = Hs * scrA;
      vB.set(0, 0, -d).applyQuaternion(cam.quaternion).add(cam.position);
      vA.copy(g.pos).lerp(vB, f); qA.slerp(qB, f);
      const w = Math.exp(mix(Math.log(Math.max(1e-4, TW * sc)), Math.log(Ws), f)), hh = Math.exp(mix(Math.log(Math.max(1e-4, TH * sc)), Math.log(Hs), f));
      sA.set(w, hh, 1); mHero.compose(vA, qA, sA); hero.matrix.copy(mHero); hero.matrixWorldNeedsUpdate = true;
      heroU.uAsp.value = w / hh; heroU.uMorph.value = lin(s3, .1, .85);
      hero.visible = a > .001;
    }
    const worldOn = P >= 1 && P < 3.985 && s1 > .3;

    /* ---- 05: Yanis speaks · 05 → 06: the card closes into the porthole ---- */
    const W = css.w, H = css.h;
    const rP = VL[PORT].pr * Math.max(1, scrA / (16 / 9)) * H;   // porthole glass radius on screen at T = 0
    {
      const e = ease(lin(s4, 0, .7));
      cardU.uRect.value.set(mix(0, W / 2 - rP, e), mix(0, H / 2 - rP, e), mix(W, 2 * rP, e), mix(H, 2 * rP, e));
      cardU.uRad.value = mix(0, rP, e); cardU.uVS.value = mix(.86, 1.05, e);
      cardU.uA.value = P >= 3.985 && P < 5 ? 1 - lin(s4, .62, .9) : 0;
      cardU.uVidA.value = P < 4 ? 0 : (P === 4 && rest ? lin(tIn, .1, .9) : 1 - lin(s4, .35, .7));
      cardU.uTime.value = time;
    }
    const at4 = P === 4 && rest;
    mailEl.style.opacity = at4 ? lin(tIn, .8, 1.4) : (P > 4 && P < 4.3 ? 1 - lin(s4, 0, .2) : 0);
    soundBtn.style.opacity = at4 ? lin(tIn, .8, 1.4) : 0;
    soundBtn.style.pointerEvents = at4 ? 'auto' : 'none';

    /* ---- 06: porthole → pool → the phone ---- */
    if (vDive) {
      // the camera pushes into the porthole glass, then the pool plate (David on the float) plays down to his phone
      vT = P < 5 ? 0 : (P === 5 && rest ? .62 * ease(lin(tIn, 0, DIVE_AT + .3)) : .62);
      vx.U.uT.value = vT; vx.U.uTwist.value = vcfg.twist ?? .28;
      const dA = P < 5 ? 0 : (P === 5 && rest ? lin(tIn, DIVE_AT, DIVE_AT + .45) : 1);
      const vxOn = P > 4.2 && dA < 1;
      vxc.style.opacity = vxOn ? (P < 5 ? ease(lin(s4, .3, .8)) : 1) : 0;
      vxc.style.transform = `scale(${P < 5 ? mix(1.15, 1, ease(lin(s4, .2, 1))) : 1})`;
      if (dA > 0) {
        // 06 → 07: zoom into the phone screen of the plate's last frame (screen centre at 964,269 of 1280×720)
        const e = ease(lin(s5, 0, .7)), Zp = 2.35, Zc = Math.exp(Math.log(Zp) * e), iw = (1 - 1 / Zc) / (1 - 1 / Zp);
        plateU.tA.value = tDive; plateU.tP.value = tDive; plateU.uReady.value = vDive.readyState >= 2 ? 1 : 0;
        plateU.uZ.value = Zc; plateU.uC.value.set((964 / 1280 - .5) * 1.7778 * iw, (.5 - 269 / 720) * iw);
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
        phoneU.uVS.value = .9; phoneU.uVidA.value = 1; phoneU.uTime.value = time;
        phoneU.uA.value = lin(vT, base, base + .12) * (1 - lin(s5, .6, .85));
        if (!shot && P <= 6 && vY.paused && !(P > 3.6 && P < 4.4)) vY.play().catch(() => {});
      } else phoneU.uA.value = 0;
      if (vxOn) vx.render(now);
    }
    if (P > 5) {                                         // inside the screen: Yanis framed full screen behind the sheet
      cardU.uRect.value.set(0, 0, W, H); cardU.uRad.value = 0; cardU.uVS.value = .86; cardU.uRot.value = 0;
      cardU.uA.value = lin(s5, .55, .8); cardU.uVidA.value = 1;
    }
    /* ---- 07: into the phone: the booking sheet ---- */
    sheetEl.style.opacity = lin(s5, .55, 1);
    sheetEl.style.pointerEvents = s5 > .9 ? 'auto' : 'none';
    sheetEl.style.setProperty('--sy', `${mix(48, 0, ease(lin(s5, .5, 1)))}px`);

    /* ---- draw ---- */
    renderer.setClearColor(NIGHT, (worldOn || P < 1) ? 1 : 0); renderer.clear();
    if (worldOn) renderer.render(world, cam);
    renderer.render(over, ocam);
  }
  requestAnimationFrame(frame);
}

if (root) boot().catch(e => { console.error('[pres]', e); root.classList.add('no-gl'); });
