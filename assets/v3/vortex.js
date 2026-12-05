/* EXUP · Vortex — infinite zoom through nested portals (eye → porthole → pool → phone → eye …).
   Each layer image holds a "portal" (pupil, window, screen). The next image is mapped exactly into it,
   so scrolling zooms forever without a cut. A Droste-style twist and an edge ripple make the eye doubt.
   Original code (three.js MIT). */
import * as THREE from 'three';

const root = document.getElementById('vortex');
if (root) init().catch(e => { console.error('[vortex]', e); root.classList.add('no-gl'); });

/* Zoom (image-height units per screen height) at time T, same maths as the shader.
   The current layer's portal is always at screen centre, radius = layer.pr * vortexZoom(...). */
export function vortexZoom(L, T, scrA) {
  const N = L.length, D = Math.hypot(scrA * .5, .5) * 1.02, cover = Math.max(1, scrA / (16 / 9));
  const S1 = i => L[i].shape !== 'rect' ? D / L[i].pr : 1.02 * Math.max(scrA * .5 / (L[i].pr * (L[i].pa || 1)), .5 / L[i].pr);
  const fb = Math.floor(T), f = T - fb, b = ((fb % N) + N) % N, pb = (((fb - 1) % N) + N) % N;
  const s1 = S1(b), s0 = fb < .5 ? cover : Math.max(cover, S1(pb) * (L[pb].k || L[pb].pr));
  return { S: s0 * Math.pow(s1 / s0, f), layer: b };
}

/* Build a vortex on a canvas; returns a handle driven from outside (presenter) or by scroll (lab). */
export async function createVortex(canvas, cfg) {
  const L = cfg.layers; const N = L.length;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, cfg.dpr || 1.75));
  const loader = new THREE.TextureLoader();
  // cfg.lazy: start with a 1-pixel stand-in, fetch the real stills when load() is called (they are only seen late in the film)
  const blank = () => { const c = document.createElement('canvas'); c.width = c.height = 1; return new THREE.CanvasTexture(c); };
  const texs = cfg.lazy ? L.map(blank) : await Promise.all(L.map(l => loader.loadAsync(l.src)));
  texs.forEach(t => { t.anisotropy = 8; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; });
  let loading = null;
  const load = () => loading || (loading = Promise.all(L.map((l, i) => loader.loadAsync(l.src).then(img => { texs[i].image = img.image; texs[i].needsUpdate = true; img.dispose(); }))));
  if (!cfg.lazy) loading = Promise.resolve();
  const MAXL = 6;
  const U = {
    tL: { value: Array.from({ length: MAXL }, (_, i) => texs[i % N]) },
    uPC: { value: Array.from({ length: MAXL }, (_, i) => new THREE.Vector4(L[i % N].px, L[i % N].py, L[i % N].pr, L[i % N].shape === 'rect' ? 1 : 0)) },
    uPR: { value: Array.from({ length: MAXL }, (_, i) => new THREE.Vector3(L[i % N].pa || 1, L[i % N].round || 0.2, L[i % N].k || L[i % N].pr)) },
    uN: { value: N }, uT: { value: 0 }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2() }, uAsp: { value: 16 / 9 },
    uTwist: { value: cfg.twist ?? 0.35 },
    uRev: { value: Array.from({ length: MAXL }, (_, i) => L[i % N].reveal || 0) }, uMouse: { value: new THREE.Vector2() }, uVel: { value: 0 }
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }',
    fragmentShader: `
      uniform sampler2D tL[${MAXL}]; uniform vec4 uPC[${MAXL}]; uniform vec3 uPR[${MAXL}];
      uniform float uN, uT, uTime, uAsp, uTwist, uVel; uniform float uRev[${MAXL}]; uniform vec2 uRes, uMouse; varying vec2 vUv;
      vec4 sampleL(int i, vec2 q){ vec2 uv = vec2(q.x / uAsp + .5, q.y + .5);
        ${Array.from({ length: MAXL }, (_, i) => `if (i == ${i}) return texture2D(tL[${i}], uv);`).join(' ')} return vec4(0.); }
      vec4 pc(int i){ ${Array.from({ length: MAXL }, (_, i) => `if (i == ${i}) return uPC[${i}];`).join(' ')} return vec4(0.); }
      float rv(int i){ ${Array.from({ length: MAXL }, (_, i) => `if (i == ${i}) return uRev[${i}];`).join(' ')} return 0.; }
      vec3 pr(int i){ ${Array.from({ length: MAXL }, (_, i) => `if (i == ${i}) return uPR[${i}];`).join(' ')} return vec3(1.); }
      // signed distance to the portal (negative inside), in image-height units
      float portalD(int i, vec2 q){ vec4 P = pc(i); vec3 R = pr(i); vec2 d = q - P.xy;
        if (P.w < .5) return length(d) - P.z;
        vec2 h = vec2(P.z * R.x, P.z); float r = R.y * P.z; vec2 a = abs(d) - h + r; return length(max(a, 0.)) + min(max(a.x, a.y), 0.) - r; }
      mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
      void main(){
        float scrA = uRes.x / uRes.y;
        vec2 p = (vUv - .5) * vec2(scrA, 1.);
        float cover = max(1., scrA / uAsp);
        float t = uT; float fb = floor(t); float f = t - fb; int b = int(mod(fb, uN));
        float D = length(vec2(scrA * .5, .5)) * 1.02;
        // zoom at which a layer's portal fully covers the screen
        #define S1(i) (pc(i).w < .5 ? D / pc(i).z : 1.02 * max(scrA * .5 / (pc(i).z * pr(i).x), .5 / pc(i).z))
        int pb = int(mod(fb - 1. + uN * 8., uN));
        float s1 = S1(b);
        float s0 = fb < .5 ? cover : max(cover, S1(pb) * pr(pb).z);
        float S = s0 * pow(s1 / s0, f);
        vec4 P = pc(b);
        float th = uTwist * f * 1.2;
        vec2 pt = rot(th + .04 * sin(uTime * .3)) * p;
        pt *= 1. + uVel * .06 * dot(p, p);
        vec2 q = P.xy + pt / S;
        vec3 col = vec3(0.); float acc = 1.;
        int li = b;
        for (int d = 0; d < 4; d++) {
          float sd = portalD(li, q);
          vec4 s = sampleL(li, q);
          // edge of the portal: refractive ripple + chromatic split
          float edge = smoothstep(.02, 0., abs(sd));
          vec2 n = normalize(q - pc(li).xy + 1e-5);
          if (sd > 0. || d == 3) {
            vec3 cc = s.rgb;
            if (edge > 0.) { vec2 o = n * edge * .006; cc = vec3(sampleL(li, q + o).r, s.g, sampleL(li, q - o).b); }
            col = cc; break;
          }
          // step into the portal: next image space
          vec4 PP = pc(li); float kk = pr(li).z;
          float soft = smoothstep(-.012, 0., sd);          // blend band hides any seam
          // late reveal: keep this layer's own view inside the portal until the portal fills the screen
          if (d == 0 && rv(li) > 0.) { float ps = pc(li).z * S; soft = max(soft, 1. - smoothstep(rv(li), rv(li) + .35, ps)); }
          if (soft > .995) { col = s.rgb; break; }
          int nx = int(mod(float(li + 1), uN));
          vec2 qn = pc(nx).xy + rot(-uTwist * 1.2) * ((q - PP.xy) / kk);
          vec4 inner = sampleL(nx, qn);
          if (soft > 0. ) { col = mix(inner.rgb, s.rgb, soft); if (portalD(nx, qn) > 0.) break; }
          q = qn; li = nx;
        }
        // op-art vignette pulse
        float r = length(p);
        col *= 1. - smoothstep(.55, 1.15, r) * .55;
        col += (fract(sin(dot(vUv * uRes + uTime, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .035;
        gl_FragColor = vec4(col, 1.);
      }`
  });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(mesh); const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; renderer.setSize(w, h, false); U.uRes.value.set(w * renderer.getPixelRatio(), h * renderer.getPixelRatio()); };
  addEventListener('resize', size); size();
  return { U, size, load, render(now) { U.uTime.value = now / 1000; renderer.render(scene, cam); }, renderer };
}

async function init() {
  const canvas = root.querySelector('canvas');
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cfg = JSON.parse(root.querySelector('script[type="application/json"]').textContent);
  const N = cfg.layers.length;
  if (RM) { root.classList.add('no-gl'); return; }
  const vx = await createVortex(canvas, cfg); const U = vx.U;
  let P = 0, Ps = 0, last = performance.now(), vel = 0;
  const read = () => { const r = root.getBoundingClientRect(); P = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight))); };
  addEventListener('scroll', read, { passive: true }); read(); Ps = P;
  const beats = [...root.querySelectorAll('[data-beat]')].map(el => { const [a, b] = el.dataset.beat.split(',').map(Number); return { el, a, b }; });
  const shot = new URLSearchParams(location.search).has('shot');
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    const prev = Ps; Ps += (P - Ps) * (1 - Math.exp(-dt * 6)); if (shot) Ps = P;
    vel += ((Ps - prev) / Math.max(dt, 1e-3) * 4 - vel) * 0.1;
    { const raw = Ps * N * (cfg.loops || 1), i = Math.floor(raw), fr = raw - i, h = cfg.hold ?? 0.3; const g = Math.min(1, Math.max(0, (fr - h) / (1 - h))); U.uT.value = i + g * g * (3 - 2 * g); } U.uVel.value = Math.min(2, Math.abs(vel));
    for (const b of beats) { const k = Math.min(1, Math.max(0, (Ps - b.a) / 0.03)) * Math.min(1, Math.max(0, (b.b - Ps) / 0.03)); b.el.style.opacity = k; }
    vx.render(now);
  }
  requestAnimationFrame(frame);
}
