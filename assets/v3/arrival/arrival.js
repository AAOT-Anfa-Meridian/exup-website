/* EXUP · Arrival — the opening scene.
   A golden-hour tarmac on the Riviera, a jet, a vintage GT, a personal video that turns out never to have been filmed.
   Everything here is generated in code: geometry, sky, sea, mountains, post-processing. Only three.js (MIT) is used. */
import * as THREE from 'three';
import { buildJet, buildCar, buildPalm, canvasTex, sstep, lerp } from './models.js';
import { loadGT } from './gt.js';
import { GLTFLoader } from '../vendor/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from '../vendor/jsm/utils/SkeletonUtils.js';

const root = document.getElementById('arrival');
if (root) start().catch(e => { console.error('[arrival]', e); fallback(); });

// Radiance HDR stored as RGBE inside a PNG (mantissas in RGB, exponent in A) → half-float equirect texture
async function loadRGBEPng(url) {
  const img = new Image(); img.src = url; await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const px = g.getImageData(0, 0, c.width, c.height).data, n = c.width * c.height;
  const out = new Uint16Array(n * 4), H = THREE.DataUtils.toHalfFloat;
  for (let i = 0; i < n; i++) {
    const e = px[i * 4 + 3]; const f = e ? Math.pow(2, e - 128) / 255 : 0;
    out[i * 4] = H(px[i * 4] * f); out[i * 4 + 1] = H(px[i * 4 + 1] * f); out[i * 4 + 2] = H(px[i * 4 + 2] * f); out[i * 4 + 3] = H(1);
  }
  const t = new THREE.DataTexture(out, c.width, c.height, THREE.RGBAFormat, THREE.HalfFloatType);
  t.colorSpace = THREE.LinearSRGBColorSpace; t.flipY = true; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false;
  t.mapping = THREE.EquirectangularReflectionMapping; t.needsUpdate = true;
  return t;
}

function fallback() {
  root.classList.add('no-gl');
  const v = root.querySelector('video.print-src'), b = root.querySelector('.print-snd');
  if (!v) return; v.loop = true; v.removeAttribute('aria-hidden');
  new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) v.play().catch(() => {}); else v.pause(); }), { threshold: 0.3 }).observe(v);
  if (b) b.addEventListener('click', () => { v.muted = !v.muted; b.setAttribute('aria-pressed', String(!v.muted)); if (!v.muted) { v.currentTime = 0; v.play().catch(() => {}); } });
}

async function start() {
  const EX = window.EXUP || {};
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = root.querySelector('canvas.gl');
  const smallScreen = matchMedia('(max-width: 900px)').matches;
  if (RM || smallScreen || !canvas) { fallback(); return; }

  /* ------------------------------------------------------------ renderer + tier */
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false }); }
  catch (e) { fallback(); return; }
  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
  const software = /swiftshader|llvmpipe|software|basic render/i.test(gpu);
  const TIER = { q: software ? 0 : 2 }; // 2 high, 1 mid, 0 low
  const params = new URLSearchParams(location.search);
  if (params.has('q')) TIER.q = +params.get('q');
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const dprFor = q => Math.min(devicePixelRatio || 1, q === 2 ? 1.6 : q === 1 ? 1.15 : 0.75);
  let DPR = dprFor(TIER.q);

  const LOGO_D = (document.querySelector('#logo path') || {}).getAttribute ? document.querySelector('#logo path').getAttribute('d') : null;
  await (document.fonts ? document.fonts.ready : Promise.resolve());

  /* ------------------------------------------------------------ shared GLSL */
  const SUN = new THREE.Vector3(-0.34, 0.085, -1).normalize();
  const NOISE = `
    float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
    float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
    float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return s; }`;
  const SKY = NOISE + `
    uniform vec3 uSun; uniform float uDusk, uTime;
    vec3 skyCol(vec3 d){
      float h = d.y, hh = max(h, 0.);
      float sd = max(dot(d, uSun), 0.);
      vec3 zen = mix(vec3(.035,.1,.34), vec3(.03,.045,.16), uDusk);
      vec3 mid = mix(vec3(.5,.3,.3), vec3(.42,.2,.3), uDusk);
      vec3 hor = mix(vec3(1.05,.42,.15), vec3(1.0,.28,.14), uDusk);
      vec3 c = mix(hor, mid, smoothstep(0., .16, hh));
      c = mix(c, zen, smoothstep(.1, .72, hh));
      float side = 1. - smoothstep(0., .55, hh);
      c += vec3(1.3,.5,.15) * pow(sd, 7.) * .55 * side;
      c += vec3(2.4,1.1,.4) * pow(sd, 60.) * 1.1;
      c += vec3(60.,38.,18.) * (1.-uDusk*.6) * smoothstep(.99935, .99975, sd);
      if (h > 0.) {
        vec2 p = d.xz / (h + .06);
        float n = fbm(p * vec2(.35, 1.4) + vec2(uTime*.004, 0.));
        float n2 = fbm(p * vec2(.9, 3.4) + 7.1);
        float cl = smoothstep(.52, .86, n * .75 + n2 * .35) * smoothstep(.015, .2, h) * (1. - smoothstep(.35, .85, h));
        vec3 cc = mix(vec3(.9,.42,.42), vec3(2.2,1.05,.45), pow(sd, 3.)) * mix(1., .7, uDusk);
        c = mix(c, cc, cl * .62);
      } else {
        c = mix(hor * .5, vec3(.03,.035,.05), smoothstep(0., .25, -h));
      }
      return c;
    }`;

  /* ------------------------------------------------------------ scene */
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 9000);
  const skyU = { uSun: { value: SUN.clone() }, uDusk: { value: 0 }, uTime: { value: 0 } };

  // sky dome
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position = p.xyww; }',
    fragmentShader: SKY + 'varying vec3 vD; void main(){ gl_FragColor = vec4(skyCol(normalize(vD)), 1.); }'
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(5000, 64, 32), skyMat);
  sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

  // environment map: same sky + flash softboxes for paint highlights
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 64, 32), skyMat.clone()));
  envScene.children[0].material.uniforms = skyU;
  const ground = new THREE.Mesh(new THREE.CircleGeometry(100, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.11, 0.085, 0.07) }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -2; envScene.add(ground);
  for (const [x, y, z, w, h, k] of [[30, 26, 40, 34, 9, 5], [-46, 20, 18, 14, 22, 3], [10, 60, 0, 40, 40, 1.4]]) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k * 0.92, k * 0.82), side: THREE.DoubleSide }));
    b.position.set(x, y, z); b.lookAt(0, 0, 0); envScene.add(b);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  let env = pmrem.fromScene(envScene, 0.02).texture;
  // Poly Haven "Venice Sunset" (CC0): a real Mediterranean seafront at sunset, for reflections and light
  const ENV_ROT = new THREE.Euler(0, Math.atan2(SUN.z, SUN.x) - (0.5996 - 0.5) * Math.PI * 2, 0);
  try {
    const hdr = await loadRGBEPng('assets/v3/env/venice_sunset_1k.rgbe.png');
    env = pmrem.fromEquirectangular(hdr).texture; hdr.dispose();
  } catch (e) { console.warn('[arrival] HDRI failed, procedural env kept', e); }
  scene.environment = env; scene.environmentRotation = ENV_ROT;

  // lights
  const sunL = new THREE.DirectionalLight(new THREE.Color(1.0, 0.6, 0.33), 3.4);
  sunL.position.copy(SUN).multiplyScalar(120).add(new THREE.Vector3(6, 0, 4));
  sunL.target.position.set(6, 0, 4); scene.add(sunL, sunL.target);
  sunL.castShadow = true;
  sunL.shadow.mapSize.set(TIER.q ? 4096 : 1024, TIER.q ? 4096 : 1024);
  Object.assign(sunL.shadow.camera, { left: -26, right: 26, top: 22, bottom: -22, near: 40, far: 260 });
  sunL.shadow.bias = -0.00025; sunL.shadow.normalBias = 0.03; sunL.shadow.radius = 4;
  const hemi = new THREE.HemisphereLight(new THREE.Color(0.55, 0.5, 0.62), new THREE.Color(0.22, 0.15, 0.1), 0.5); scene.add(hemi);
  const fill = new THREE.PointLight(0xfff1e0, 30, 0, 2); scene.add(fill);           // on-camera flash (Tony Kelly)
  const papLight = new THREE.PointLight(0xe8f0ff, 0, 0, 2); papLight.position.set(4.6, 2.2, 6); scene.add(papLight);
  scene.fog = new THREE.Fog(new THREE.Color(0.62, 0.33, 0.2), 160, 2400);

  /* ------------------------------------------------------------ tarmac */
  const asphalt = canvasTex(1024, 1024, (g, W, H) => {
    const id = g.createImageData(W, H), d = id.data;
    for (let i = 0; i < W * H; i++) { const n = 34 + Math.random() * 26 + (Math.random() < 0.02 ? 30 : 0); d[i * 4] = n * 1.02; d[i * 4 + 1] = n; d[i * 4 + 2] = n * 0.96; d[i * 4 + 3] = 255; }
    g.putImageData(id, 0, 0);
    for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(${Math.random() < .5 ? '10,10,12' : '90,86,80'},${0.05 + Math.random() * 0.08})`; g.beginPath(); g.ellipse(Math.random() * W, Math.random() * H, 30 + Math.random() * 160, 20 + Math.random() * 90, Math.random() * 3, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(8,8,8,.55)'; g.lineWidth = 2;
    for (let k = 0; k < 14; k++) { g.beginPath(); let x = Math.random() * W, y = Math.random() * H; g.moveTo(x, y); for (let j = 0; j < 12; j++) { x += (Math.random() - .5) * 60; y += (Math.random() - .3) * 40; g.lineTo(x, y); } g.stroke(); }
  });
  asphalt.wrapS = asphalt.wrapT = THREE.RepeatWrapping; asphalt.repeat.set(70, 40);
  const roughT = canvasTex(512, 512, (g, W, H) => { g.fillStyle = '#d0d0d0'; g.fillRect(0, 0, W, H); for (let k = 0; k < 30; k++) { const r = g.createRadialGradient(0, 0, 0, 0, 0, 1); g.save(); g.translate(Math.random() * W, Math.random() * H); g.scale(30 + Math.random() * 90, 20 + Math.random() * 50); r.addColorStop(0, 'rgba(60,60,60,.9)'); r.addColorStop(1, 'rgba(60,60,60,0)'); g.fillStyle = r; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); } }, false);
  roughT.wrapS = roughT.wrapT = THREE.RepeatWrapping; roughT.repeat.set(18, 10);
  const tarmac = new THREE.Mesh(new THREE.PlaneGeometry(900, 520), new THREE.MeshPhysicalMaterial({ map: asphalt, roughnessMap: roughT, roughness: 0.95, metalness: 0, envMapIntensity: 0.4, specularIntensity: 0.35 }));
  tarmac.rotation.x = -Math.PI / 2; tarmac.position.set(0, 0, 208); tarmac.receiveShadow = true; scene.add(tarmac);

  // painted markings (decals)
  const paintY = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.62, 0.4, 0.05), roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2 });
  const paintW = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.5, 0.48, 0.45), roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2 });
  const decal = (geo, mat, x, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.rotation.z = ry; m.position.set(x, 0.012, z); m.receiveShadow = true; scene.add(m); return m; };
  decal(new THREE.PlaneGeometry(60, 0.22), paintY, -14, 0);                               // lead-in line under the jet
  decal(new THREE.RingGeometry(17.9, 18.12, 96, 1, Math.PI * 0.5, Math.PI * 0.5), paintY, 16, 18);
  decal(new THREE.PlaneGeometry(140, 0.16), paintW, 30, 14.5);
  decal(new THREE.PlaneGeometry(140, 0.16), paintW, 30, -14);
  for (let i = 0; i < 9; i++) decal(new THREE.PlaneGeometry(2.6, 0.2), paintW, 22 + i * 6, 20);
  const standNo = canvasTex(256, 256, (g, W, H) => { g.fillStyle = '#e8a33d'; g.font = 'bold 200px Josefin, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('1', W / 2, H / 2 + 10); });
  decal(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshStandardMaterial({ map: standNo, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }), 15.5, -2.2, Math.PI / 2);

  // seawall + edge lights
  const concrete = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.55, 0.5, 0.45), roughness: 0.9 });
  const wall = new THREE.Mesh(new THREE.BoxGeometry(900, 1.1, 1.2), concrete); wall.position.set(0, -0.05, -52); wall.receiveShadow = true; scene.add(wall);
  const lampG = new THREE.CylinderGeometry(0.035, 0.035, 0.28, 8);
  const blue = new THREE.MeshStandardMaterial({ color: 0x223355, emissive: new THREE.Color(0.25, 0.45, 1), emissiveIntensity: 3 });
  const amber = new THREE.MeshStandardMaterial({ color: 0x553311, emissive: new THREE.Color(1, 0.55, 0.15), emissiveIntensity: 7 });
  const lampsB = new THREE.InstancedMesh(lampG, blue, 70), lampsA = new THREE.InstancedMesh(lampG, amber, 40);
  { const o = new THREE.Object3D(); for (let i = 0; i < 70; i++) { o.position.set(-150 + i * 7, 0.14, i % 2 ? 26 : -22); o.updateMatrix(); lampsB.setMatrixAt(i, o.matrix); } for (let i = 0; i < 40; i++) { o.position.set(-160 + i * 9, 0.4, -50.6); o.updateMatrix(); lampsA.setMatrixAt(i, o.matrix); } }
  scene.add(lampsB, lampsA);

  /* ------------------------------------------------------------ sea */
  const seaMat = new THREE.ShaderMaterial({
    uniforms: { ...skyU, uCam: { value: camera.position } }, fog: false,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: SKY + `uniform vec3 uCam; varying vec3 vW;
      vec2 wv(vec2 p){ float t = uTime; vec2 g = vec2(0.);
        float e = .6;
        float a = vn(p*.08 + vec2(t*.03, t*.02)), b = vn(p*.08 + vec2(e,0.) + vec2(t*.03, t*.02)), c = vn(p*.08 + vec2(0.,e) + vec2(t*.03, t*.02));
        g += vec2(b-a, c-a) * 1.4;
        a = vn(p*.5 - vec2(t*.11, t*.05)); b = vn(p*.5 + vec2(e,0.) - vec2(t*.11, t*.05)); c = vn(p*.5 + vec2(0.,e) - vec2(t*.11, t*.05));
        g += vec2(b-a, c-a) * .7;
        a = vn(p*2.3 + vec2(t*.3, -t*.2)); b = vn(p*2.3 + vec2(e,0.) + vec2(t*.3, -t*.2)); c = vn(p*2.3 + vec2(0.,e) + vec2(t*.3, -t*.2));
        g += vec2(b-a, c-a) * .35;
        return g; }
      void main(){
        vec3 V = vW - uCam; float dist = length(V); V /= dist;
        float k = 1. / (1. + dist * .004);
        vec2 g = wv(vW.xz) * k;
        vec3 N = normalize(vec3(-g.x * .35, 1., -g.y * .35));
        vec3 R = reflect(V, N); R.y = abs(R.y);
        float fr = .02 + .98 * pow(1. - max(dot(-V, N), 0.), 5.);
        vec3 deep = mix(vec3(.01,.05,.08), vec3(.02,.03,.06), uDusk);
        vec3 col = mix(deep, skyCol(R), fr);
        float sp = pow(max(dot(R, uSun), 0.), 1400.) * 22. + pow(max(dot(R, uSun), 0.), 120.) * .7;
        col += vec3(1.,.62,.3) * sp * (1. - uDusk*.5);
        col = mix(col, skyCol(normalize(vec3(V.x, .0, V.z))), smoothstep(800., 4200., dist));
        gl_FragColor = vec4(col, 1.);
      }`
  });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(12000, 6000, 1, 1), seaMat);
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.7, -3052); scene.add(sea);

  /* ------------------------------------------------------------ Riviera coastline (layered mountains + town lights) */
  const mountMat = (tint, haze) => new THREE.ShaderMaterial({
    uniforms: { ...skyU, uCam: { value: camera.position }, uTint: { value: new THREE.Color(...tint) }, uHaze: { value: haze } }, fog: false,
    vertexShader: 'varying vec3 vW; varying float vH; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vH = position.y; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: SKY + `uniform vec3 uCam, uTint; uniform float uHaze; varying vec3 vW; varying float vH;
      void main(){ vec3 V = normalize(vW - uCam); float d = length(vW - uCam);
        float n = fbm(vW.xz * .01 + vW.y * .02);
        vec3 c = uTint * (.6 + .5 * n) * (.55 + .45 * smoothstep(0., 300., vH));
        float rim = smoothstep(.0, 1., max(dot(normalize(vec3(V.x,0.,V.z)), normalize(vec3(uSun.x,0.,uSun.z))), 0.));
        c += vec3(.5,.22,.08) * rim * .25;
        float hz = 1. - exp(-d * uHaze);
        c = mix(c, skyCol(normalize(vec3(V.x, max(V.y, .0) * .6 + .01, V.z))), hz);
        gl_FragColor = vec4(c, 1.); }`
  });
  const ridge = (radius, a0, a1, hMax, seed, tint, haze, lights) => {
    const N = 360, pos = [], idx = [], lp = [];
    for (let i = 0; i <= N; i++) {
      const a = lerp(a0, a1, i / N);
      const x = Math.sin(a) * radius, z = -Math.cos(a) * radius;
      let h = 0, f = 1, amp = 1;
      for (let o = 0; o < 6; o++) { h += amp * (Math.sin(a * 9 * f + seed * 3.1 + o) * 0.5 + Math.sin(a * 23 * f + seed * 1.7 + o * 2.3) * 0.35); f *= 2.05; amp *= 0.5; }
      const env2 = sstep(a0, a0 + 0.12, a) * (1 - sstep(a1 - 0.1, a1, a));
      h = Math.max(0, (0.55 + h * 0.5) * hMax * env2);
      pos.push(x, -2, z, x, h, z);
      if (i < N) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
      if (lights && h > 20) for (let j = 0; j < 3; j++) if (Math.random() < 0.6) lp.push(x + (Math.random() - .5) * 20, Math.random() * h * 0.5 + 4, z + (Math.random() - .5) * 20);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, mountMat(tint, haze)); scene.add(m);
    if (lp.length) {
      const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
      const pts = new THREE.Points(pg, new THREE.PointsMaterial({ color: new THREE.Color(3, 1.8, 0.8), size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.85, fog: false }));
      scene.add(pts); return pts;
    }
    return null;
  };
  // Cap to the east (right), hills behind (left), the far Alps
  ridge(3400, -2.6, -0.62, 520, 2, [0.16, 0.13, 0.17], 0.00028, false);
  const town1 = ridge(1700, -1.9, -0.95, 260, 5, [0.09, 0.08, 0.08], 0.0006, true);
  ridge(2600, 0.62, 1.9, 380, 9, [0.13, 0.11, 0.13], 0.00038, false);
  const town2 = ridge(1300, 0.9, 1.7, 140, 7, [0.07, 0.065, 0.06], 0.00075, true);
  ridge(5200, -1.4, 1.5, 900, 13, [0.22, 0.18, 0.22], 0.00021, false);

  /* ------------------------------------------------------------ terminal + tower */
  const termTex = canvasTex(1024, 256, (g, W, H) => {
    g.fillStyle = '#1b1f26'; g.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 22) for (let y = 40; y < H - 20; y += 46) { const on = Math.random() < 0.35; g.fillStyle = on ? `rgba(255,${150 + Math.random() * 40 | 0},${80 + Math.random() * 40 | 0},.75)` : 'rgba(30,38,46,.95)'; g.fillRect(x + 1, y, 20, 38); }
    g.fillStyle = '#d8d2c4'; g.fillRect(0, 0, W, 24); g.fillRect(0, H - 14, W, 14);
  });
  const term = new THREE.Mesh(new THREE.BoxGeometry(110, 12, 22), [concrete, concrete, concrete, concrete, new THREE.MeshStandardMaterial({ map: termTex, emissiveMap: termTex, emissive: new THREE.Color(0.55, 0.42, 0.3), roughness: 0.12, metalness: 0.5 }), concrete]);
  term.position.set(-135, 6, -22); term.rotation.y = 0.5; term.castShadow = term.receiveShadow = true; scene.add(term);
  const tower = new THREE.Group();
  const tw = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3, 34, 24), concrete); tw.position.y = 17; tower.add(tw);
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 3.8, 5, 24), new THREE.MeshStandardMaterial({ color: 0x223040, emissive: new THREE.Color(0.4, 0.55, 0.6), roughness: 0.1, metalness: 0.4 })); cab.position.y = 36; tower.add(cab);
  const capT = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.6, 0.8, 24), concrete); capT.position.y = 38.8; tower.add(capT);
  tower.position.set(-150, 0, -40); scene.add(tower);

  /* ------------------------------------------------------------ jet, GT, palms, red carpet, paparazzi */
  const jet = buildJet(env, LOGO_D); jet.position.set(0, 0, 0); scene.add(jet);
  let car;
  try { car = await loadGT('assets/v3/models/gt.gltf.json', env); }
  catch (e) { console.warn('[arrival] GT model failed, using procedural car', e); car = buildCar(env); }
  car.rotation.y = Math.PI; scene.add(car);
  const CAR_Z = 8.4, CAR_X_END = 7.4;
  const se = jet.userData.stairEnd;
  const carpetMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.38, 0.015, 0.02), roughness: 1 });
  const carpet = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.02, CAR_Z - 0.9 - se.z), carpetMat);
  carpet.position.set(se.x, 0.012, (se.z + CAR_Z - 0.9) / 2); carpet.receiveShadow = true; scene.add(carpet);
  const goldM = new THREE.MeshStandardMaterial({ color: 0xd6b26a, metalness: 1, roughness: 0.25, envMap: env });
  const velvet = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.35, 0.02, 0.03), roughness: 0.9 });
  for (const dx of [-1.05, 1.05]) {
    const posts = [];
    for (let i = 0; i < 4; i++) {
      const z = se.z + 0.4 + i * (CAR_Z - 1.6 - se.z) / 3;
      const p = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 12), goldM); shaft.position.y = 0.48; p.add(shaft);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.04, 20), goldM); base.position.y = 0.02; p.add(base);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), goldM); ball.position.y = 0.98; p.add(ball);
      p.position.set(se.x + dx, 0, z); p.traverse(o => { o.castShadow = true; }); scene.add(p); posts.push(p.position.clone());
    }
    for (let i = 0; i < posts.length - 1; i++) {
      const a = posts[i].clone().setY(0.92), b = posts[i + 1].clone().setY(0.92), m = a.clone().lerp(b, 0.5).setY(0.72);
      const rope = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 16, 0.022, 6), velvet); rope.castShadow = true; scene.add(rope);
    }
  }
  // paparazzi: animated figures (Mixamo X Bot via three.js examples) dressed as dark-suited photographers, strobes on
  const papG = new THREE.Group(), strobes = [], mixers = [];
  const suit = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.012, 0.012, 0.016), roughness: 0.8, metalness: 0, envMapIntensity: 0.12 });
  const camBody = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.35, metalness: 0.4 });
  const strobeM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0, 0), fog: false });
  try {
    const fl = new GLTFLoader(); fl.setMeshoptDecoder(MeshoptDecoder);
    const fig = await fl.loadAsync('assets/v3/models/figure.gltf.json');
    const bb = new THREE.Box3().setFromObject(fig.scene); const fh = bb.max.y - bb.min.y;
    const clips = fig.animations;
    const idle = clips.find(c => c.name === 'idle') || clips[0];
    const poses = [[-2.3, -2.2], [-3.0, -1.5], [-2.35, -0.8], [-3.1, -0.1], [-2.4, 0.6], [-3.2, 1.3]];
    poses.forEach(([dx, dz], i) => {
      const f = SkeletonUtils.clone(fig.scene);
      f.scale.setScalar((1.74 + Math.random() * 0.12) / fh);
      f.traverse(o => { if (o.isMesh || o.isSkinnedMesh) { o.material = suit; o.castShadow = true; o.frustumCulled = false; } });
      const head = f.getObjectByName('mixamorigHead');
      const cam = new THREE.Group();
      const bodyC = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.09), camBody); cam.add(bodyC);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.09, 16), camBody); lens.rotation.x = Math.PI / 2; lens.position.z = 0.08; cam.add(lens);
      const st = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.05), strobeM.clone()); st.position.set(0, 0.11, 0.05); cam.add(st);
      if (head) { cam.scale.setScalar(fh / 1.8 * 100); cam.position.set(0, 6, 14); head.add(cam); } else { cam.position.set(0, 1.62, 0.2); f.add(cam); }
      strobes.push({ m: st, t: Math.random() * 10, next: 1 + Math.random() * 3 });
      f.position.set(se.x + dx, 0, se.z + dz);
      f.rotation.y = Math.PI / 2 + (Math.random() - 0.5) * 0.6;
      const mx = new THREE.AnimationMixer(f); const act = mx.clipAction(idle); act.time = Math.random() * idle.duration; act.timeScale = 0.8 + Math.random() * 0.4; act.play();
      mixers.push(mx); papG.add(f);
    });
  } catch (e) { console.warn('[arrival] figures failed', e); }
  scene.add(papG);
  // palms along the seawall and by the terminal
  const palms = [];
  for (let i = 0; i < 14; i++) { const p = buildPalm(i + 3); p.position.set(-70 + i * 11 + Math.random() * 4, 0, -49 + Math.random() * 2); scene.add(p); palms.push(p); }
  for (let i = 0; i < 5; i++) { const p = buildPalm(i + 40); p.position.set(-48 + i * 7, 0, -5 + i * 3.5); scene.add(p); palms.push(p); }

  scene.traverse(o => { if (!o.material) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.envMap) { m.envMap = env; if (m.envMapRotation) m.envMapRotation.copy(ENV_ROT); } }); });

  /* ------------------------------------------------------------ post-processing (own pipeline) */
  const quadGeo = new THREE.BufferGeometry();
  quadGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(quadGeo); quad.frustumCulled = false;
  const quadScene = new THREE.Scene(); quadScene.add(quad);
  const VS = 'varying vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }';
  const pass = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); };
  const rtOpts = { type: THREE.HalfFloatType, depthBuffer: false };
  const sceneRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: TIER.q ? 4 : 0 });
  const LEVELS = 6, down = [], up = [], blurRT = [];
  for (let i = 0; i < 3; i++) blurRT.push(new THREE.WebGLRenderTarget(4, 4, rtOpts));
  for (let i = 0; i < LEVELS; i++) { down.push(new THREE.WebGLRenderTarget(4, 4, rtOpts)); up.push(new THREE.WebGLRenderTarget(4, 4, rtOpts)); }
  const brightMat = new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null }, uTh: { value: 1.7 }, uPx: { value: new THREE.Vector2() } }, vertexShader: VS,
    fragmentShader: `uniform sampler2D tSrc; uniform float uTh; uniform vec2 uPx; varying vec2 vUv;
      vec3 s(vec2 o){ return texture2D(tSrc, vUv + o*uPx).rgb; }
      void main(){ vec3 c = (s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.25;
        float l = max(c.r, max(c.g, c.b)); float k = smoothstep(uTh, uTh*2.2, l); gl_FragColor = vec4(min(c * k, vec3(40.)), 1.); }` });
  const downMat = new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null }, uPx: { value: new THREE.Vector2() } }, vertexShader: VS,
    fragmentShader: `uniform sampler2D tSrc; uniform vec2 uPx; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tSrc, vUv).rgb*4.; c += texture2D(tSrc, vUv+uPx*vec2(-1,-1)).rgb + texture2D(tSrc, vUv+uPx*vec2(1,-1)).rgb + texture2D(tSrc, vUv+uPx*vec2(-1,1)).rgb + texture2D(tSrc, vUv+uPx*vec2(1,1)).rgb; gl_FragColor = vec4(c/8., 1.); }` });
  const upMat = new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null }, tAdd: { value: null }, uPx: { value: new THREE.Vector2() } }, vertexShader: VS,
    fragmentShader: `uniform sampler2D tSrc, tAdd; uniform vec2 uPx; varying vec2 vUv;
      void main(){ vec3 c = vec3(0.);
        c += texture2D(tSrc, vUv+uPx*vec2(-2,0)).rgb + texture2D(tSrc, vUv+uPx*vec2(2,0)).rgb + texture2D(tSrc, vUv+uPx*vec2(0,-2)).rgb + texture2D(tSrc, vUv+uPx*vec2(0,2)).rgb;
        c += (texture2D(tSrc, vUv+uPx*vec2(-1,-1)).rgb + texture2D(tSrc, vUv+uPx*vec2(1,-1)).rgb + texture2D(tSrc, vUv+uPx*vec2(-1,1)).rgb + texture2D(tSrc, vUv+uPx*vec2(1,1)).rgb)*2.;
        gl_FragColor = vec4(c/12. + texture2D(tAdd, vUv).rgb, 1.); }` });

  const blackTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blackTex.needsUpdate = true;
  // the personal video, as an instant print floating in the scene
  const vid = root.querySelector('video.print-src');
  const vtex = new THREE.VideoTexture(vid); vtex.colorSpace = THREE.SRGBColorSpace;
  const finalMat = new THREE.ShaderMaterial({
    uniforms: {
      tScene: { value: null }, tBloom: { value: null }, tBlur: { value: null }, tVid: { value: vtex },
      uRes: { value: new THREE.Vector2() }, uTime: { value: 0 }, uFlash: { value: 0 }, uPrint: { value: 0 }, uTear: { value: 0 },
      uLetter: { value: 0 }, uExpo: { value: 1 }, uSunUV: { value: new THREE.Vector2() }, uSunVis: { value: 0 }, uDim: { value: 0 },
      uMouse: { value: new THREE.Vector2(.5, .5) }, uFreeze: { value: 0 }, uIntro: { value: 0 }
    },
    vertexShader: VS,
    fragmentShader: NOISE + `
      uniform sampler2D tScene, tBloom, tVid, tBlur; uniform vec2 uRes, uSunUV, uMouse; uniform float uTime, uFlash, uPrint, uTear, uLetter, uExpo, uSunVis, uDim, uFreeze, uIntro;
      varying vec2 vUv;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
      vec3 toS(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1./2.4)) - .055, step(.0031308, c)); }
      vec3 grade(vec3 c){
        float l = dot(c, vec3(.2126,.7152,.0722));
        c = mix(vec3(l), c, 1.18);                           // Tony Kelly punch
        c = c * vec3(1.04, 1., .93) + vec3(-.004, .0, .012) * (1. - l);   // warm highs, cool shadows
        c = clamp(c, 0., 1.);
        c = c * c * (3. - 2. * c) * .35 + c * .65;          // gentle S-curve
        return c;
      }
      // tear line in print space (0..1): jagged, fibrous
      float tearX(float y){ return .5 + .07*sin(y*3.1+.6) + .045*(fbm(vec2(y*5., 2.3))-.5) + .012*(vn(vec2(y*48., 7.))-.5) + .004*(vn(vec2(y*190., 1.))-.5); }
      // print geometry in screen aspect space
      const float PH = .6;          // print height (fraction of screen height)
      const float PA = 540./960.;   // video aspect
      vec2 rot(vec2 p, float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c)*p; }
      // returns rgba of the print at screen point p (aspect space centred) for half h (-1 left, 1 right, 0 whole)
      vec4 printAt(vec2 p, float h){
        float t = uTear;
        float fall = t*t;
        vec2 q = p;
        if (h != 0.) {
          vec2 piv = vec2(h * .3 * PH, -.6 * PH);
          q -= vec2(h * (.04 + t * .35 + fall * .9), -fall * 1.1);
          q = rot(q - piv, h * (t * .16 + fall * .22)) + piv;
        }
        q = rot(q, -.035);                 // the print sits slightly askew
        float bw = .045 * PH, bb = .14 * PH; // white border, thicker at the bottom
        vec2 half_ = vec2(PH * PA * .5 + bw, PH * .5 + bw);
        vec2 qq = q - vec2(0., -(bb - bw) * .5);
        half_.y += (bb - bw) * .5;
        if (abs(qq.x) > half_.x || abs(qq.y) > half_.y) return vec4(0.);
        // which side of the tear?
        vec2 pu = vec2((q.x / (PH * PA + 2.*bw)) + .5, (q.y + PH*.5 + bb) / (PH + bw + bb));
        float tx = tearX(pu.y);
        float dside = (pu.x - tx);
        if (h < 0. && dside > 0.) return vec4(0.);
        if (h > 0. && dside < 0.) return vec4(0.);
        vec3 paper = vec3(.96,.95,.92) * (.93 + .07*vn(q*900.));
        vec2 vuv = vec2(q.x / (PH * PA) + .5, q.y / PH + .5);
        vec3 col = paper;
        if (vuv.x > 0. && vuv.x < 1. && vuv.y > 0. && vuv.y < 1.) {
          vec3 v = texture2D(tVid, vuv).rgb;
          v = pow(v, vec3(.95)) * vec3(1.03, 1., .95);
          col = v;
        }
        // torn fibrous white core along the tear
        if (h != 0.) {
          float e = abs(dside) * (PH * PA + 2.*bw);
          float fib = .004 + .006 * vn(vec2(pu.y * 260., h * 3.));
          col = mix(vec3(.97,.96,.93), col, smoothstep(fib*.6, fib, e));
          col *= mix(.82, 1., smoothstep(0., .012, e));
        }
        // handwriting strip at the bottom border
        return vec4(col, 1.);
      }
      void main(){
        vec2 uv = vUv;
        // chromatic aberration grows toward the edges
        vec2 cc = uv - .5; float r2 = dot(cc, cc);
        vec2 ca = cc * r2 * .012;
        vec3 hdr;
        hdr.r = texture2D(tScene, uv - ca).r; hdr.g = texture2D(tScene, uv).g; hdr.b = texture2D(tScene, uv + ca).b;
        hdr = mix(hdr, texture2D(tBlur, uv).rgb, smoothstep(0., .6, uDim));
        vec3 bloom = texture2D(tBloom, uv).rgb;
        hdr += bloom * .32;
        // anamorphic sun flare ghosts
        vec2 sd = uSunUV - .5;
        for (int i = 1; i <= 4; i++) {
          float k = float(i);
          vec2 gp = .5 - sd * (k * .45 - .2);
          float g = smoothstep(.06 * (1. + k*.3), 0., length((uv - gp) * vec2(uRes.x/uRes.y, 1.)));
          hdr += vec3(1.,.55,.25) * g * .05 * uSunVis / k;
        }
        float streak = exp(-abs((uv.y - uSunUV.y) * 90.)) * exp(-abs(uv.x - uSunUV.x) * 3.);
        hdr += vec3(1.,.6,.3) * streak * .14 * uSunVis;
        hdr *= uExpo * .86 * (1. - uDim * .55);
        vec3 col = toS(grade(aces(hdr)));
        // ---- the print
        if (uPrint > 0.) {
          vec2 p = (uv - .5) * vec2(uRes.x / uRes.y, 1.);
          vec2 pp = p - vec2(0., (1. - uPrint) * -1.2);        // slides up into view
          vec4 a = vec4(0.);
          if (uTear <= 0.) a = printAt(pp, 0.);
          else { vec4 L = printAt(pp, -1.), R = printAt(pp, 1.); a = L.a > 0. ? L : R; }
          // soft shadow of the print on the world
          vec4 sh = uTear <= 0. ? printAt(pp + vec2(-.018, .03), 0.) : max(printAt(pp + vec2(-.018,.03), -1.), printAt(pp + vec2(-.018,.03), 1.));
          col *= 1. - sh.a * .45 * (1. - a.a);
          col = mix(col, a.rgb, a.a);
        }
        // camera flash: blow out, then decay with a warm tail
        col = 1. - (1. - col) * (1. - uFlash);
        col += vec3(.08, .05, .0) * uFlash * uFlash;
        // vignette + grain
        col *= 1. - smoothstep(.35, 1.25, length(cc * vec2(1.15, 1.))) * .55;
        float gr = h21(uv * uRes + fract(uTime * 13.) * 100.) - .5;
        col += gr * .045;
        // letterbox
        float lb = uLetter * .11;
        if (uv.y < lb || uv.y > 1. - lb) col = vec3(0.);
        // first frames: from black
        col *= uIntro;
        gl_FragColor = vec4(col, 1.);
      }`
  });

  /* ------------------------------------------------------------ sizing */
  let W = 1, H = 1;
  function resize() {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(DPR); renderer.setSize(W, H, false);
    const w = Math.floor(W * DPR), h = Math.floor(H * DPR);
    sceneRT.setSize(w, h);
    let bw = Math.max(2, w >> 1), bh = Math.max(2, h >> 1);
    for (let i = 0; i < LEVELS; i++) { down[i].setSize(bw, bh); up[i].setSize(bw, bh); if (i < 3) blurRT[i].setSize(bw, bh); bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1); }
    camera.aspect = W / H; camera.updateProjectionMatrix();
    finalMat.uniforms.uRes.value.set(w, h);
  }
  addEventListener('resize', resize); resize();

  /* ------------------------------------------------------------ timeline */
  const K = [
    { p: 0.00, pos: [27, 2.3, 31], tgt: [2, 3.2, -3], fov: 38 },
    { p: 0.12, pos: [23, 1.5, 25], tgt: [4, 2.5, -1], fov: 36 },
    { p: 0.26, pos: [17.5, 0.62, 15.8], tgt: [13, 0.9, 8.2], fov: 33 },
    { p: 0.38, pos: [1.2, 0.48, 13.4], tgt: [7.2, 0.95, 7.0], fov: 31 },
    { p: 0.46, pos: [4.9, 0.95, 11.6], tgt: [7.6, 1.0, 8.0], fov: 27 },
    { p: 0.50, pos: [5.6, 1.05, 10.9], tgt: [7.6, 1.0, 8.2], fov: 25 },
    { p: 0.72, pos: [5.0, 1.15, 12.2], tgt: [7.6, 1.1, 7.6], fov: 30 },
    { p: 0.82, pos: [3.2, 1.6, 14.4], tgt: [7.4, 1.3, 5.6], fov: 34 },
    { p: 0.92, pos: [0.5, 5.5, 22], tgt: [5.5, 1.8, 1.5], fov: 37 },
    { p: 1.00, pos: [-8, 17, 40], tgt: [3, 2.5, -6], fov: 40 }
  ].map(k => ({ ...k, pos: new THREE.Vector3(...k.pos), tgt: new THREE.Vector3(...k.tgt) }));
  const posCurve = new THREE.CatmullRomCurve3(K.map(k => k.pos), false, 'centripetal');
  const tgtCurve = new THREE.CatmullRomCurve3(K.map(k => k.tgt), false, 'centripetal');
  const uOf = p => { for (let i = 0; i < K.length - 1; i++) if (p <= K[i + 1].p) { const t = (p - K[i].p) / (K[i + 1].p - K[i].p); const e = t * t * (3 - 2 * t); return (i + lerp(t, e, 0.55)) / (K.length - 1); } return 1; };
  const fovOf = p => { for (let i = 0; i < K.length - 1; i++) if (p <= K[i + 1].p) { const t = sstep(K[i].p, K[i + 1].p, p); return lerp(K[i].fov, K[i + 1].fov, t); } return K[K.length - 1].fov; };

  // scroll progress of the pinned section
  let P = 0, Ps = 0;
  const readP = () => { const r = root.getBoundingClientRect(); P = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight))); };
  addEventListener('scroll', readP, { passive: true }); readP(); Ps = P;
  // mouse parallax
  let mx = 0, my = 0, smx = 0, smy = 0;
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });

  // overlays
  const beats = [...root.querySelectorAll('[data-beat]')].map(el => { const [a, b] = el.dataset.beat.split(',').map(Number); return { el, a, b }; });
  const sndBtn = root.querySelector('.print-snd');
  let soundOn = false;
  if (sndBtn) sndBtn.addEventListener('click', () => { soundOn = !soundOn; vid.muted = !soundOn; sndBtn.setAttribute('aria-pressed', String(soundOn)); if (soundOn) { vid.currentTime = 0; vid.play().catch(() => {}); } EX.sfx && EX.sfx.unlock && EX.sfx.unlock(); });

  /* flash events (scroll-triggered, both directions) */
  let flash = 0, lastP = P, freeze = false, introK = 0;
  const FLASH_AT = [0.495, 0.722];
  const pop = (k = 1) => { flash = Math.max(flash, k); EX.sfx && EX.sfx.flash && EX.sfx.flash(); };
  addEventListener('pointerdown', e => {
    // paparazzi: click the scene to fire a flash
    if (P < 0.47 && e.target === canvas) { pop(0.55); papLight.intensity = 140; }
  });

  /* ------------------------------------------------------------ loop */
  const T0 = performance.now(), SHOT = params.has('shot');
  let visible = true, tPrev = performance.now(), fpsAcc = 0, fpsN = 0, tierChecked = false;
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { threshold: 0 }).observe(root);
  const tmpV = new THREE.Vector3();

  function frame(now) {
    requestAnimationFrame(frame);
    const rdt = Math.min(0.5, (now - tPrev) / 1000); const dt = Math.min(0.05, rdt); tPrev = now;
    if (!visible) return;
    // adaptive quality after a short warm-up
    fpsAcc += dt; fpsN++;
    if (!tierChecked && fpsAcc > 2.5) {
      tierChecked = true; const fps = fpsN / fpsAcc;
      if (fps < 40 && TIER.q > 0) { TIER.q = Math.max(0, TIER.q - 1); DPR = dprFor(TIER.q); resize(); }
    }
    const t = now / 1000;
    Ps += (P - Ps) * (1 - Math.exp(-rdt * 7)); if (SHOT) Ps = P;
    const p = Ps;

    // crossing flash points
    for (const f of FLASH_AT) if ((lastP < f && P >= f) || (lastP > f && P <= f)) pop(1);
    if (lastP < 0.735 && P >= 0.735) EX.sfx && EX.sfx.tear && EX.sfx.tear();
    lastP = P;

    // car: rolls in and stops, nose dips on braking
    const ct = sstep(0.04, 0.4, p), ease = 1 - Math.pow(1 - ct, 3);
    const cx = lerp(78, CAR_X_END, ease);
    car.position.set(cx, 0, CAR_Z);
    const brake = Math.sin(Math.min(1, Math.max(0, (ct - 0.82) / 0.18)) * Math.PI) * (ct < 1 ? 1 : 0);
    car.rotation.z = -brake * 0.018;
    const dist = 78 - cx;
    const speed = Math.max(0, 3 * Math.pow(1 - ct, 2)) * (ct > 0 && ct < 1 ? 1 : 0);
    EX.sfx && EX.sfx.engine && EX.sfx.engine(visible ? (p < 0.47 ? 0.35 + speed * 0.65 : p < 0.73 ? 0.12 : 0.22) : 0, Math.min(1, speed * 0.5));
    car.userData.wheels.forEach(w => { w.rotation.z = -dist / car.userData.R * (w.rotation.y ? -1 : 1); });
    car.userData.beamMat.uniforms.uI.value = 1 - sstep(0.7, 0.9, p) * 0.6;

    // time of day: golden hour → dusk at the end
    skyU.uDusk.value = sstep(0.75, 1, p) * 0.7;
    skyU.uTime.value = t;
    sunL.intensity = 3.4 * (1 - skyU.uDusk.value * 0.6);

    // camera
    const u = uOf(p);
    posCurve.getPoint(u, camera.position); tgtCurve.getPoint(u, tmpV);
    smx += (mx - smx) * 0.05; smy += (my - smy) * 0.05;
    const par = 1 - sstep(0.46, 0.5, p) * (1 - sstep(0.7, 0.74, p));
    camera.position.x += smx * 0.9 * par; camera.position.y -= smy * 0.35 * par;
    camera.position.y += Math.sin(t * 0.6) * 0.03; tmpV.x += Math.sin(t * 0.4) * 0.05;
    camera.fov = fovOf(p); camera.updateProjectionMatrix();
    camera.lookAt(tmpV);
    fill.position.copy(camera.position).add(new THREE.Vector3(0, 0.6, 0));
    fill.intensity = 26 + flash * 900;

    mixers.forEach(m => m.update(dt));
    // paparazzi strobes
    let papK = 0;
    strobes.forEach(s => { s.t += dt; if (s.t > s.next) { s.t = 0; s.next = 0.4 + Math.random() * 2.6; s.on = 0.09; } if (s.on > 0) { s.on -= dt; papK = 1; } s.m.material.color.setScalar(s.on > 0 ? 60 : 0); });
    papLight.intensity = Math.max(papLight.intensity * Math.exp(-dt * 18), papK && p > 0.28 && p < 0.5 ? 60 : 0);
    if (town1) town1.material.opacity = 0.5 + skyU.uDusk.value * 0.5;
    if (town2) town2.material.opacity = 0.5 + skyU.uDusk.value * 0.5;
    palms.forEach((pm, i) => { pm.userData.fronds.rotation.y = Math.sin(t * 0.7 + i) * 0.03; });

    // the print: video phase .5 → .72, tear .72 → .82
    const printK = sstep(0.485, 0.52, p) * (p < 0.86 ? 1 : 1 - sstep(0.86, 0.9, p));
    const tear = sstep(0.725, 0.84, p);
    const fu = finalMat.uniforms;
    fu.uPrint.value = printK; fu.uTear.value = tear;
    fu.uDim.value = sstep(0.48, 0.52, p) * (1 - sstep(0.72, 0.8, p)) + 0.28 * sstep(0.76, 0.79, p) * (1 - sstep(0.88, 0.91, p));
    fu.uLetter.value = 1 - sstep(0.0, 0.08, p) * 0 - 0;
    fu.uLetter.value = 0.65 + 0.35 * (sstep(0.26, 0.4, p) * (1 - sstep(0.8, 0.92, p)));
    const inVideo = p > 0.49 && p < 0.725;
    if (inVideo && vid.paused && !freeze) { vid.play().catch(() => {}); }
    if (p >= 0.722 && !freeze) { freeze = true; vid.pause(); }
    if (p < 0.715 && freeze) { freeze = false; }
    if (p < 0.47 && !vid.paused) { vid.pause(); vid.currentTime = 0; }
    root.classList.toggle('in-video', inVideo);

    flash *= Math.exp(-dt * 4.2);
    fu.uFlash.value = Math.min(1, flash);
    introK = SHOT ? 1 : Math.min(1, (now - T0) / 1600);
    fu.uIntro.value = introK * introK;
    fu.uTime.value = t;
    // sun on screen for flares
    tmpV.copy(SUN).multiplyScalar(4000).add(camera.position).project(camera);
    const vis = tmpV.z < 1 && Math.abs(tmpV.x) < 1.3 && Math.abs(tmpV.y) < 1.3 ? 1 : 0;
    fu.uSunUV.value.set(tmpV.x * 0.5 + 0.5, tmpV.y * 0.5 + 0.5); fu.uSunVis.value += (vis * (1 - fu.uDim.value) - fu.uSunVis.value) * 0.1;

    // DOM beats
    for (const b of beats) {
      const k = sstep(b.a, b.a + 0.025, p) * (1 - sstep(b.b - 0.025, b.b, p));
      b.el.style.opacity = k.toFixed(3);
      b.el.style.setProperty('--k', k.toFixed(3));
      b.el.classList.toggle('on', k > 0.5);
    }
    root.style.setProperty('--p', p.toFixed(4));

    // ---- render
    renderer.setRenderTarget(sceneRT); renderer.render(scene, camera);
    const px = (rt) => new THREE.Vector2(1 / rt.width, 1 / rt.height);
    brightMat.uniforms.tSrc.value = sceneRT.texture; brightMat.uniforms.uPx.value = px(sceneRT); pass(brightMat, down[0]);
    for (let i = 1; i < LEVELS; i++) { downMat.uniforms.tSrc.value = down[i - 1].texture; downMat.uniforms.uPx.value = px(down[i - 1]); pass(downMat, down[i]); }
    upMat.uniforms.tSrc.value = down[LEVELS - 1].texture; upMat.uniforms.tAdd.value = down[LEVELS - 2].texture; upMat.uniforms.uPx.value = px(down[LEVELS - 1]); pass(upMat, up[LEVELS - 2]);
    for (let i = LEVELS - 2; i > 0; i--) { upMat.uniforms.tSrc.value = up[i].texture; upMat.uniforms.tAdd.value = down[i - 1].texture; upMat.uniforms.uPx.value = px(up[i]); pass(upMat, up[i - 1]); }
    if (fu.uDim.value > 0.001) {
      downMat.uniforms.tSrc.value = sceneRT.texture; downMat.uniforms.uPx.value = px(sceneRT); pass(downMat, blurRT[0]);
      for (let i = 1; i < 3; i++) { downMat.uniforms.tSrc.value = blurRT[i - 1].texture; downMat.uniforms.uPx.value = px(blurRT[i - 1]); pass(downMat, blurRT[i]); }
      upMat.uniforms.tSrc.value = blurRT[2].texture; upMat.uniforms.tAdd.value = blackTex; upMat.uniforms.uPx.value = px(blurRT[2]); pass(upMat, blurRT[1]);
    }
    fu.tBlur.value = blurRT[1].texture;
    fu.tScene.value = sceneRT.texture; fu.tBloom.value = up[0].texture;
    pass(finalMat, null);
  }
  root.classList.add('gl-on');
  requestAnimationFrame(frame);
  window.EXUP = Object.assign(window.EXUP || {}, { arrival: { renderer, scene, camera, tier: TIER, gpu } });
}
