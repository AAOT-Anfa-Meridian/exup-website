/* EXUP · Presenter — "He was never here" in 7 beats.
   One scroll notch = one beat. Each beat types its line top-left, then a 2–5 s transformation plays on its own.
   One continuous world: tarmac film → overhead miniature → 10,000 grey emails → calendar warp →
   one card for Michael → six Yanis, six languages → porthole infinite zoom → through the pupil →
   the tarmac was a miniature on his desk → boarding pass → Calendly.
   Original code (three.js MIT). Generated plates: HeyGen (owned by EXUP), see ASSETS.md. */
import * as THREE from 'three';
import { createVortex, vortexZoom } from './vortex.js';

const root = document.getElementById('pres');

const N = 7;
const SEG = [4.4, 4.4, 2.8, 2.6, 5.4, 2.8];           // seconds for transition k → k+1
const LINES = {
  en: ['Every cold email looks the same.', '10,000 messages. Same size. Same silence.', 'Now size each one by who it’s for.',
    'One voice. Every language.', 'Delivered where they read.', 'He was never here.', 'Your turn.'],
  fr: ['Tous les cold emails se ressemblent.', '10 000 messages. Même taille. Même silence.', 'Maintenant, taillez chacun pour qui le lit.',
    'Une voix. Toutes les langues.', 'Livré là où ils lisent.', 'Il n’était pas là.', 'À vous.']
};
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
const RECT_VS = `uniform vec4 uRect; uniform vec2 uCss; varying vec2 vUv;
  void main(){ vUv = uv; vec2 px = uRect.xy + uv * uRect.zw; gl_Position = vec4(px / uCss * 2. - 1., 0., 1.); }`;

async function boot() {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stage = root.querySelector('.stage');
  const cv = stage.querySelector('canvas.gl'), vxc = stage.querySelector('canvas.vx');
  const lineEl = stage.querySelector('.pr-line'), countEl = stage.querySelector('.pr-count b');
  const mailEl = stage.querySelector('.pr-mail'), passEl = stage.querySelector('.pr-pass'), hintEl = stage.querySelector('.pr-hint');
  const langEls = [...stage.querySelectorAll('.pr-langs li')];
  const ticks = [...stage.querySelectorAll('.pr-ticks i')];
  const params = new URLSearchParams(location.search);
  const shot = params.has('shot');

  /* ---------- navigation (also used by reduced-motion) ---------- */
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
  function setLine(k) {
    if (k === shown) return; shown = k;
    const txt = LINES[lang()][k];
    lineEl.setAttribute('aria-label', txt);
    let n = 0;
    lineEl.innerHTML = txt.split(' ').map(w => `<span class="w">${[...w].map(ch => `<span style="--i:${n++}">${ch}</span>`).join('')}</span>`).join(' ');
    countEl.textContent = String(k + 1).padStart(2, '0');
    ticks.forEach((t, i) => t.classList.toggle('on', i === k));
    root.dataset.beat = k;
  }
  document.addEventListener('exup:lang', () => { const k = shown; shown = -1; setLine(k); });
  setLine(0);
  if (RM) {
    root.classList.add('no-gl');
    addEventListener('scroll', () => setLine(target), { passive: true });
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
  const vcfg = JSON.parse(root.querySelector('script.vx-cfg').textContent);
  const vx = await createVortex(vxc, { ...vcfg, dpr: mobile ? 1.25 : 1.75 });
  const VL = vcfg.layers;

  const NIGHT = new THREE.Color(0x0A1730);
  const css = { w: 1, h: 1 };
  const buf = new THREE.Vector2();

  /* ---------- 3D world: overhead tarmac → field of envelopes → calendar warp ---------- */
  const world = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(40, 1, 0.05, 200);
  const GW = 16, GH = 16 * 1088 / 1920;
  const groundU = { tTop: { value: tTop }, uFade: { value: 0 }, uFlash: { value: 0 } };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(GW, GH).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: groundU,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform sampler2D tTop; uniform float uFade, uFlash; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tTop, vUv).rgb; c = mix(c, vec3(${NIGHT.r.toFixed(4)},${NIGHT.g.toFixed(4)},${NIGHT.b.toFixed(4)}), uFade);
        c = mix(c, vec3(1.,.95,.86), uFlash); gl_FragColor = vec4(c, 1.); }`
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
  const NIGHT_GL = `vec3(${NIGHT.r.toFixed(4)},${NIGHT.g.toFixed(4)},${NIGHT.b.toFixed(4)})`;
  const BEND_GLSL = `
    // flat field that curls up into a wall ahead (the "calendar warp")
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

  // the one card for Michael: flies off the wall to the camera, becomes the card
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

  /* ---------- 2D overlay: film plate, cards, desk ---------- */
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

  const cards = [];
  for (let i = 0; i < 6; i++) {
    const U = { uRect: { value: new THREE.Vector4() }, uCss: { value: new THREE.Vector2(1, 1) }, tV: { value: tY }, uVS: { value: 1 },
      uVidA: { value: 0 }, uA: { value: 0 }, uRad: { value: 0 }, uTime: { value: 0 }, uHue: { value: i } };
    const m = new THREE.Mesh(quad, new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthTest: false, vertexShader: RECT_VS,
      fragmentShader: `uniform vec4 uRect; uniform sampler2D tV; uniform float uVS, uVidA, uA, uRad, uTime, uHue; varying vec2 vUv; ${CARD} ${KEY}
        void main(){
          float ca = uRect.z / uRect.w;
          vec3 c = cardBg(vUv, ca, uTime + uHue * 1.7);
          vec2 vuv = vec2(.5 + (vUv.x - .5) * ca / (uVS * 1.7778), vUv.y / uVS);
          float inside = step(0., vuv.x) * step(vuv.x, 1.) * step(vuv.y, 1.);
          vec4 v = keyed(tV, clamp(vuv, 0., 1.));
          c = mix(c, v.rgb, v.a * inside * uVidA);
          vec2 px = (vUv - .5) * uRect.zw; vec2 hh = uRect.zw * .5 - uRad;
          float sd = length(max(abs(px) - hh, 0.)) - uRad;
          c = mix(c, vec3(.89,.78,.58), smoothstep(1.5, 0., abs(sd + 6.)) * step(1., uRad) * .8);
          gl_FragColor = vec4(c, clamp(.5 - sd, 0., 1.) * uA);
        }`
    }));
    m.renderOrder = 2 + i; m.frustumCulled = false; over.add(m); cards.push(U);
  }

  // desk: board in desk.jpg (px of the 1920×1088 frame), the overhead tarmac is mapped into it
  const IA = 1920 / 1088, BX0 = 655, BX1 = 1232, BY0 = 342, BY1 = 685;
  const BOARD = { c: new THREE.Vector2(((BX0 + BX1) / 2 / 1920 - .5) * IA, .5 - (BY0 + BY1) / 2 / 1088), w: (BX1 - BX0) / 1088, h: (BY1 - BY0) / 1088 };
  const PASS = { c: new THREE.Vector2((1420 / 1920 - .5) * IA, .5 - 742 / 1088), w: 0.255, h: 0.17 };
  const pullU = { tDesk: { value: tDesk }, tTop: { value: tTop }, uRes: { value: buf }, uZ: { value: 1 }, uC: { value: new THREE.Vector2() }, uRot: { value: 0 },
    uTopA: { value: 1 }, uTopZ: { value: 1 }, uMask: { value: 0 }, uDark: { value: 0 }, uA: { value: 0 } };
  const pull = new THREE.Mesh(quad, new THREE.ShaderMaterial({
    uniforms: pullU, transparent: true, depthTest: false, vertexShader: QUAD_VS,
    fragmentShader: `uniform sampler2D tDesk, tTop; uniform vec2 uRes, uC; uniform float uZ, uRot, uTopA, uTopZ, uMask, uDark, uA; varying vec2 vUv;
      const float IA = ${IA.toFixed(5)};
      const vec4 BR = vec4(${(BX0 / 1920).toFixed(5)}, ${(1 - BY1 / 1088).toFixed(5)}, ${(BX1 / 1920).toFixed(5)}, ${(1 - BY0 / 1088).toFixed(5)});
      void main(){
        float scrA = uRes.x / uRes.y; vec2 p = (vUv - .5) * vec2(scrA, 1.);
        float c = cos(uRot), s = sin(uRot); vec2 pr = mat2(c, -s, s, c) * p;
        vec2 q = uC + pr / uZ; vec2 uv = vec2(q.x / IA + .5, q.y + .5);
        vec3 col = texture2D(tDesk, uv).rgb;
        vec2 b = (uv - BR.xy) / (BR.zw - BR.xy);
        float ba = (BR.z - BR.x) * IA / (BR.w - BR.y);
        vec2 tuv = vec2(.5 + (b.x - .5) * ba / IA, b.y);
        tuv = .5 + (tuv - .5) / uTopZ;
        float inB = step(0., b.x) * step(b.x, 1.) * step(0., b.y) * step(b.y, 1.);
        col = mix(col, texture2D(tTop, tuv).rgb, uTopA * inB);
        col *= 1. - uDark * (.55 + .45 * smoothstep(.1, .9, length(p)));
        float a = uA;
        if (uMask > 0.) a *= smoothstep(uMask + 1.5, uMask - 1.5, length(p) * uRes.y);
        gl_FragColor = vec4(col, a);
      }`
  }));
  pull.renderOrder = 10; pull.frustumCulled = false; over.add(pull);

  /* ---------- layout ---------- */
  let scrA = 16 / 9, hTop = 10;
  function size() {
    css.w = stage.clientWidth; css.h = stage.clientHeight; scrA = css.w / css.h;
    renderer.setSize(css.w, css.h, false); renderer.getDrawingBufferSize(buf);
    cam.aspect = scrA; cam.updateProjectionMatrix();
    const t = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    hTop = Math.min(GH / (2 * t), GW / (2 * t * scrA));
    for (const U of cards) U.uCss.value.set(css.w, css.h);
    vx.size();
  }
  addEventListener('resize', size); size();
  function slot(i) {        // lineup rects (css px, origin bottom-left)
    const W = css.w, H = css.h, port = W < H;
    const cols = port ? 3 : 6, rows = port ? 2 : 1, gap = W * (port ? .03 : .014);
    const sw = (W * (port ? .9 : .9) - gap * (cols - 1)) / cols;
    const ch = Math.min(H * (port ? .3 : .6), sw / .56), cw = ch * .56;
    const tw = cols * cw + (cols - 1) * gap, x0 = (W - tw) / 2;
    const c = i % cols, r = Math.floor(i / cols);
    const th = rows * ch + (rows - 1) * gap * 3.2;
    const y0 = (H - th) / 2 - H * .02;
    return [x0 + c * (cw + gap), y0 + (rows - 1 - r) * (ch + gap * 3.2), cw, ch];
  }

  /* ---------- state ---------- */
  let P = 0, tIn = 0, last = performance.now(), vStart = 0, vT = 0, prevP = -1, arrEnded = false;
  vArr.addEventListener('ended', () => { arrEnded = true; });
  const camTmp = { pos: new THREE.Vector3(), tgt: new THREE.Vector3(), up: new THREE.Vector3() };
  const POSE_B = { pos: new THREE.Vector3(0, 2.4, 5.2), tgt: new THREE.Vector3(0, .2, -6) };
  const POSE_C = { pos: new THREE.Vector3(.1, 1.0, 3.0), tgt: new THREE.Vector3(.2, 2.3, -4.4) };
  const FIG = new THREE.Vector3((675 / 1920 - .5) * GW, 0, (700 / 1088 - .5) * GH);   // the figurine on the airstair
  const holdMap = x => { const i = Math.floor(x), f = x - i, g = clamp((f - .25) / .75); return i + sm(g); };
  const mHero = new THREE.Matrix4(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), vA = new THREE.Vector3(), vB = new THREE.Vector3(), sA = new THREE.Vector3();

  function heroPose(bend, size) {             // same maths as bendAt()
    const x = cellX(HI), z = cellZ(HJ), s = -z - Z0, Re = mix(600, RB, bend);
    const ang = s > 0 ? clamp(s / Re, 0, Math.PI / 2) : 0, rest = s > 0 ? Math.max(0, s - Re * Math.PI / 2) : 0;
    const base = s > 0 ? new THREE.Vector3(x, Re * (1 - Math.cos(ang)) + rest, -Z0 - Re * Math.sin(ang)) : new THREE.Vector3(x, 0, z);
    const F = new THREE.Vector3(0, Math.sin(ang), -Math.cos(ang)), Nn = new THREE.Vector3(0, Math.cos(ang), Math.sin(ang));
    base.addScaledVector(Nn, .012 + size * .15 + .02);
    return { pos: base, rot: new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), F, Nn) };
  }

  if (shot) window.__pres = { dbg: () => ({ P, vT, mask: pullU.uMask.value, hTop, scrA, cam: cam.position.toArray(), css }), set(p, t = 0, vt) { P = p; tIn = t; if (vt == null) return Promise.resolve(); return new Promise(r => { const done = () => { vY.removeEventListener('seeked', done); r(); }; vY.addEventListener('seeked', done); vY.currentTime = vt; setTimeout(r, 1500); }); }, ready: () => vArr.readyState >= 2 && vY.readyState >= 2 };
  if (shot && params.has('p')) P = +params.get('p');

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.1, (now - last) / 1000); last = now; const time = now / 1000;
    if (!shot) {
      if (P < target) { const k = Math.floor(P + 1e-6); P = Math.min(target, P + dt / SEG[Math.min(k, 5)] * (1 + (target - P - 1) * 1.5)); }
      else if (P > target) { const k = Math.max(0, Math.ceil(P - 1e-6) - 1); P = Math.max(target, P - dt / SEG[k] * 2.4 * (1 + (P - target - 1))); }
      if (P === prevP && Math.abs(P - Math.round(P)) < 1e-6) tIn += dt; else if (P !== prevP) tIn = 0;
      setLine(target);
    } else setLine(Math.min(N - 1, Math.ceil(P - 1e-6)));
    prevP = P;
    const k = Math.min(5, Math.floor(P)), u = P - k, rest = Math.abs(P - Math.round(P)) < 1e-6;

    /* videos */
    if (!shot) {
      if (P < .5 && target === 0) { if (vArr.paused && !arrEnded) vArr.play().catch(() => {}); }
      else if (!vArr.paused) vArr.pause();
      if (P > .9 && arrEnded && target > 0) { /* keep last frame */ }
      if (P === 0 && tIn === 0 && arrEnded) { arrEnded = false; vArr.currentTime = 0; }
      if (P > 1.8 && P < 4.2) { if (vY.paused) vY.play().catch(() => {}); } else if (!vY.paused) vY.pause();
    }
    plateU.uReady.value = !shot && vArr.readyState >= 2 ? 1 : 0;
    hintEl.style.opacity = P === 0 && (arrEnded || tIn > 2.5) ? 1 : 0;

    /* ---- beat 0 → 1: film → overhead miniature → envelopes rise → camera tilts ---- */
    const s01 = P >= 1 ? 1 : (k === 0 ? u : 0);
    plateU.uZ.value = 1 + .35 * ease(lin(s01, 0, .26));
    plateU.uC.value.set(.12 * ease(lin(s01, 0, .26)), -.05 * ease(lin(s01, 0, .26)));
    plateU.uFlash.value = lin(s01, .08, .24);
    plateU.uA.value = P < 1 ? 1 - lin(s01, .24, .3) : 0;
    groundU.uFlash.value = 1 - lin(s01, .24, .42);
    groundU.uFade.value = lin(s01, .55, .85);
    tileU.uRise.value = 1.9 * lin(s01, .42, .9);
    const eTop = ease(lin(s01, .24, .62)), eTilt = ease(lin(s01, .6, 1));
    const sway = .04 * Math.sin(time * .3);
    {
      const h = hTop * Math.pow(1 / .2, eTop - 1) ;          // climbs from 20% height over the figurine
      const topPos = new THREE.Vector3(mix(FIG.x, 0, eTop), h, mix(FIG.z, 0, eTop));
      const topTgt = new THREE.Vector3(topPos.x, 0, topPos.z);
      camTmp.pos.copy(topPos).lerp(POSE_B.pos, eTilt);
      camTmp.tgt.copy(topTgt).lerp(POSE_B.tgt, eTilt);
      camTmp.up.set(0, 0, -1).lerp(new THREE.Vector3(0, 1, 0), eTilt).normalize();
    }
    /* ---- beat 1 → 2: calendar warp, sizes by who it's for, one card flies to camera ---- */
    const s12 = P >= 2 ? 1 : (k === 1 ? u : 0);
    const eb = ease(lin(s12, 0, .5));
    tileU.uBend.value = eb; tileU.uSize.value = ease(lin(s12, .18, .55)); heroU.uSize.value = tileU.uSize.value;
    if (P >= 1) { camTmp.pos.copy(POSE_B.pos).lerp(POSE_C.pos, eb); camTmp.tgt.copy(POSE_B.tgt).lerp(POSE_C.tgt, eb); camTmp.up.set(0, 1, 0); }
    camTmp.pos.x += sway; cam.position.copy(camTmp.pos); cam.up.copy(camTmp.up); cam.lookAt(camTmp.tgt); cam.updateMatrixWorld();
    tileU.uTime.value = time; heroU.uTime.value = time;
    {
      const g = heroPose(eb, tileU.uSize.value);
      const e = Math.min(1, 1.9 * lin(s01, .42, .9)); const a = sm(lin(e, .05, .23));   // emergence like the tiles
      const sc = mix(1, 2.92, tileU.uSize.value) * a;
      const f = ease(lin(s12, .55, 1));
      qA.setFromRotationMatrix(g.rot); qB.copy(cam.quaternion);
      const d = 1, Hs = 2 * d * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), Ws = Hs * scrA;
      vB.set(0, 0, -d).applyQuaternion(cam.quaternion).add(cam.position);
      vA.copy(g.pos).lerp(vB, f); qA.slerp(qB, f);
      const w = Math.exp(mix(Math.log(Math.max(1e-4, TW * sc)), Math.log(Ws), f)), hh = Math.exp(mix(Math.log(Math.max(1e-4, TH * sc)), Math.log(Hs), f));
      sA.set(w, hh, 1); mHero.compose(vA, qA, sA); hero.matrix.copy(mHero); hero.matrixWorldNeedsUpdate = true;
      heroU.uAsp.value = w / hh; heroU.uMorph.value = lin(s12, .6, .95);
      hero.visible = a > .001;
    }
    const worldOn = P > .2 * 1 && P < 1.985 && !(k === 0 && u < .24);

    /* ---- beat 2 → 3 → 4: the card, six languages, doors open onto the porthole ---- */
    const s23 = P >= 3 ? 1 : (k === 2 ? u : 0), s34 = P >= 4 ? 1 : (k === 3 ? u : 0);
    const cardsOn = P >= 1.985 && P < 4;
    const W = css.w, H = css.h;
    for (let i = 0; i < 6; i++) {
      const U = cards[i]; U.uTime.value = time;
      const [sx, sy, sw, sh] = slot(i);
      let x, y, w, h, vs = 1, rad = 14, a = 1;
      if (i === 0) {
        const e = ease(lin(s23, 0, .65));
        x = mix(0, sx, e); y = mix(0, sy, e); w = mix(W, sw, e); h = mix(H, sh, e); vs = mix(.86, 1, e); rad = mix(0, 14, e);
      } else {
        const e = ease(lin(s23, .12 + .07 * i, .55 + .07 * i));
        x = sx + (1 - e) * W * 1.1; y = sy; w = sw; h = sh; a = e > 0 ? 1 : 0;
      }
      if (s34 > 0) {
        const side = i % (W < H ? 3 : 6) < (W < H ? 1.5 : 3) ? -1 : 1, order = W < H ? 0 : (side < 0 ? 2 - i : i - 3);
        const e = ease(lin(s34, .04 * order, .7 + .04 * order));
        x += side * e * W * .9; const g = 1 + .12 * e; x -= (g - 1) * w / 2; y -= (g - 1) * h / 2; w *= g; h *= g;
        a *= 1 - lin(s34, .55, .85);
      }
      U.uRect.value.set(x, y, w, h); U.uVS.value = vs; U.uRad.value = rad;
      U.uA.value = cardsOn ? a : 0;
      U.uVidA.value = P < 2 ? 0 : (P === 2 && rest ? lin(tIn, .1, .9) : 1);
      if (i > 0 && langEls[i]) { /* labels below */ }
      const L = langEls[i];
      if (L) { L.style.transform = `translate(${x + w / 2}px, ${H - y + 10}px) translateX(-50%)`; L.style.opacity = cardsOn && P >= 2.6 ? (lin(s23, .7, 1) * (1 - lin(s34, 0, .3))) : 0; }
    }
    mailEl.style.opacity = P >= 1.985 && P <= 2.2 ? (P === 2 && rest ? lin(tIn, .6, 1.2) : 1 - lin(s23, 0, .15)) * (P >= 2 ? 1 : 0) : 0;

    /* ---- beat 4: porthole → pool → phone → eye (vortex) ---- */
    if (P < 4) { vT = 0; vStart = 0; }
    else if (P === 4 && rest) { vT = holdMap(Math.min(3, tIn * .44)); vStart = vT; }
    else if (P > 4 && P < 5) vT = mix(vStart, 4, ease(lin(u, 0, .42)));
    else vT = 4;
    vx.U.uT.value = vT; vx.U.uTwist.value = vcfg.twist ?? .28;
    const vxOn = P > 3 && P < 4.45;
    const vxA = P < 4 ? ease(lin(s34, .15, .7)) : 1;
    vxc.style.opacity = vxOn ? vxA : 0;
    vxc.style.transform = `scale(${P < 4 ? mix(1.22, 1, ease(lin(s34, .1, 1))) : 1})`;

    /* ---- beat 4 → 5: through the pupil onto the tarmac, pull back: it was a miniature on his desk ---- */
    const s45 = P >= 5 ? 1 : (k === 4 ? u : 0), s56 = P >= 6 ? 1 : (k === 5 ? u : 0);
    const Zb = Math.max(1 / BOARD.h, scrA / BOARD.w), Zd = Math.max(1, scrA / IA);
    const Zp = Math.min(.5 * scrA / PASS.w, .62 / PASS.h);
    let Z = Zb, C = BOARD.c.clone(), rot = 0, dark = 0, topA = 1, topZ = 1, mask = 0, pa = 0;
    if (P > 4) {
      if (vT >= 3) {
        const S = vortexZoom(VL, vT, scrA).S;
        mask = s45 < .43 ? VL[VL.length - 1].pr * S * buf.y : 0;
        pa = s45 < .43 ? lin(s45, 0, .1) : 1;
      }
      topZ = mix(1.35, 1, ease(lin(s45, 0, .45)));
      const w = ease(lin(s45, .47, 1));
      Z = Math.exp(mix(Math.log(Zb), Math.log(Zd), w));
      const iw = (1 / Z - 1 / Zb) / (1 / Zd - 1 / Zb);
      C.lerpVectors(BOARD.c, new THREE.Vector2(0, 0), iw);
      topA = 1 - sm(lin(w, .35, .75));
      if (P >= 5) {
        const e = ease(s56);
        const Z2 = Math.exp(mix(Math.log(Zd), Math.log(Zp), e));
        const iw2 = (1 / Z2 - 1 / Zd) / (1 / Zp - 1 / Zd);
        Z = Z2 * (P === 5 && rest ? 1 + .012 * Math.sin(tIn * .6) : 1);
        C.lerpVectors(new THREE.Vector2(0, 0), PASS.c, iw2);
        rot = .1 * e; dark = .62 * lin(s56, .2, 1);
      }
    }
    pullU.uZ.value = Z; pullU.uC.value.copy(C); pullU.uRot.value = rot; pullU.uDark.value = dark;
    pullU.uTopA.value = topA; pullU.uTopZ.value = topZ; pullU.uMask.value = mask; pullU.uA.value = P > 4 ? pa : 0;
    passEl.style.opacity = lin(s56, .55, 1);
    passEl.style.pointerEvents = s56 > .9 ? 'auto' : 'none';
    passEl.style.transform = `translate(-50%,-50%) rotate(${mix(-6, 0, ease(lin(s56, .5, 1)))}deg) scale(${mix(.92, 1, ease(lin(s56, .5, 1)))})`;

    /* ---- draw ---- */
    if (vxOn) vx.render(now);
    renderer.setClearColor(NIGHT, (worldOn || P < 1) ? 1 : 0); renderer.clear();
    if (worldOn) renderer.render(world, cam);
    plate.visible = P < 1 && plateU.uA.value > 0;
    renderer.render(over, ocam);
  }
  requestAnimationFrame(frame);
}

if (root) boot().catch(e => { console.error('[pres]', e); root.classList.add('no-gl'); });
