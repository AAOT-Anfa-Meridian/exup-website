/* EXUP · "Meanwhile, you." — an interactive Miami pool surface.
   Real-time wave simulation (ping-pong height field), refraction of the tiles through the water,
   animated caustics, sun glints. Every prospect reply lands on the water as a drop. Original code. */
import * as THREE from 'three';

const root = document.getElementById('meanwhile');
if (root) init();

function init() {
  const canvas = root.querySelector('canvas.pool');
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false }); } catch (e) { root.classList.add('no-gl'); return; }
  const mobile = matchMedia('(max-width: 900px)').matches;
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1 : 1.5));
  const SIM = mobile ? 192 : 320;
  const rt = () => new THREE.WebGLRenderTarget(SIM, SIM, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
  let A = rt(), B = rt(), C = rt();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const quad = new THREE.Mesh(geo); quad.frustumCulled = false; const sc = new THREE.Scene(); sc.add(quad);
  const VS = 'varying vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }';
  const MAXD = 8;
  const simMat = new THREE.ShaderMaterial({
    uniforms: { tCur: { value: null }, tPrev: { value: null }, uPx: { value: 1 / SIM }, uDrops: { value: Array.from({ length: MAXD }, () => new THREE.Vector4()) }, uAsp: { value: 1 } },
    vertexShader: VS,
    fragmentShader: `uniform sampler2D tCur, tPrev; uniform float uPx, uAsp; uniform vec4 uDrops[${MAXD}]; varying vec2 vUv;
      void main(){
        float c = texture2D(tCur, vUv).r;
        float n = texture2D(tCur, vUv + vec2(uPx,0.)).r + texture2D(tCur, vUv - vec2(uPx,0.)).r + texture2D(tCur, vUv + vec2(0.,uPx)).r + texture2D(tCur, vUv - vec2(0.,uPx)).r;
        float h = (n * .5 - texture2D(tPrev, vUv).r) * .986;
        for (int i = 0; i < ${MAXD}; i++) { vec4 d = uDrops[i]; if (d.z > 0.) { vec2 q = (vUv - d.xy) * vec2(uAsp, 1.); float r = length(q); h += d.z * smoothstep(d.w, 0., r) * .5; } }
        gl_FragColor = vec4(h, 0., 0., 1.);
      }`
  });
  const drawMat = new THREE.ShaderMaterial({
    uniforms: { tH: { value: null }, uPx: { value: 1 / SIM }, uTime: { value: 0 }, uAsp: { value: 1 }, uRes: { value: new THREE.Vector2() } },
    vertexShader: VS,
    fragmentShader: `uniform sampler2D tH; uniform float uPx, uTime, uAsp; uniform vec2 uRes; varying vec2 vUv;
      float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
      // caustics: folded sine field, a classic pool shimmer
      float caust(vec2 p, float t){
        vec2 i = p; float c = 1.; float inten = .006;
        for (int n = 0; n < 4; n++) { float tt = t * (1. - (3.5 / float(n+1))); i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x)); c += 1. / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten))); }
        c /= 4.; c = 1.17 - pow(c, 1.4); return clamp(pow(max(c, 0.), 8.), 0., 1.);
      }
      vec3 tiles(vec2 p){
        vec2 g = p * vec2(uAsp, 1.) * 21.;
        vec2 f = fract(g), id = floor(g);
        float grout = smoothstep(.0, .045, f.x) * smoothstep(1., .955, f.x) * smoothstep(.0, .045, f.y) * smoothstep(1., .955, f.y);
        vec3 base = mix(vec3(.02,.36,.42), vec3(.03,.46,.52), h21(id)) ;
        // a 70s band of terra & gold tiles
        float band = step(abs(p.y - .1), .014);
        base = mix(base, mix(vec3(.62,.2,.1), vec3(.75,.55,.25), step(.5, fract(id.x * .5))), band);
        return mix(vec3(.82,.86,.84), base, grout);
      }
      void main(){
        vec2 e = vec2(uPx, 0.);
        float hx = texture2D(tH, vUv + e.xy).r - texture2D(tH, vUv - e.xy).r;
        float hy = texture2D(tH, vUv + e.yx).r - texture2D(tH, vUv - e.yx).r;
        vec3 N = normalize(vec3(-hx * 6., -hy * 6., 1.));
        // gentle ambient swell
        vec2 sw = vec2(vn(vUv * 6. + uTime * .15) - .5, vn(vUv * 6. - uTime * .12 + 4.) - .5) * .012;
        vec2 uv = vUv + N.xy * .045 + sw;
        vec3 col = tiles(uv);
        float k = caust(uv * vec2(uAsp, 1.) * 9. + 20., uTime * .35 + 23.);
        col += vec3(.7, .95, .9) * k * .32;
        col *= .78 + .22 * smoothstep(1.2, .2, length(vUv - .5));
        col *= mix(.62, 1., smoothstep(.0, .55, vUv.x));   // shade under the copy
        // sky + sun glint on the surface
        vec3 L = normalize(vec3(.35, .55, .76));
        float spec = pow(max(dot(reflect(-vec3(0.,0.,1.), N), L), 0.), 240.);
        col += vec3(1., .93, .8) * spec * 2.2;
        float fres = pow(1. - N.z, 2.) * 6.;
        col = mix(col, vec3(.85, .93, 1.), clamp(fres, 0., .35));
        // Kodachrome grade
        col = pow(col, vec3(.95, .97, 1.05)) * vec3(1.04, 1.0, .96);
        col += (h21(vUv * uRes + uTime) - .5) * .03;
        gl_FragColor = vec4(col, 1.);
      }`
  });
  const drops = []; // {x,y,s,r,life}
  const addDrop = (x, y, s = 1, r = 0.02) => { drops.push({ x, y, s, r, life: 2 }); if (drops.length > MAXD) drops.shift(); };

  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    const asp = w / h; simMat.uniforms.uAsp.value = asp; drawMat.uniforms.uAsp.value = asp;
    drawMat.uniforms.uRes.value.set(w, h);
  }
  addEventListener('resize', size); size();

  // pointer: the cursor trails across the water
  let lx = -1, ly = -1;
  root.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width, y = 1 - (e.clientY - r.top) / r.height;
    if (lx >= 0) { const d = Math.hypot(x - lx, y - ly); if (d > 0.006) addDrop(x, y, Math.min(0.9, d * 18), 0.018); }
    lx = x; ly = y;
  });
  root.addEventListener('pointerdown', e => { const r = canvas.getBoundingClientRect(); addDrop((e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height, 2.2, 0.035); });

  // replies land as drops + floating notifications
  const pings = root.querySelector('#pings'), cnt = root.querySelector('#mwCount');
  const NAMES = [['Michael', 'Northridge Partners', 'Loved it. Thursday?'], ['Sofia', 'Bellanova Group', 'Merci ! On s’appelle ?'], ['Mateo', 'Avalon Partners', '¡Me encantó! ¿Hablamos?'], ['Youssef', 'Cedar Capital', 'أعجبني كثيراً'], ['Li Wei', 'Hanyu Ventures', '太棒了！'], ['Haruto', 'Kaido Holdings', '素晴らしいです'], ['Claire', 'Maison Arlette', 'Quelle belle surprise.'], ['James', 'Harbor & Pine', 'Send me a slot.'], ['Leila', 'Atlas Estates', 'Let’s meet in Monaco.']];
  let n = 0, inView = false;
  function ping() {
    if (!inView) return;
    const [name, co, msg] = NAMES[n % NAMES.length]; n++;
    const x = 0.46 + Math.random() * 0.42, y = 0.12 + Math.random() * 0.76;
    addDrop(x, 1 - y, 2.6, 0.03);
    const el = document.createElement('div'); el.className = 'ping';
    el.style.left = (x * 100) + '%'; el.style.top = (y * 100) + '%';
    el.innerHTML = `<i></i><b>${name} · <span>${co}</span></b><p>${msg}</p>`;
    pings.appendChild(el); requestAnimationFrame(() => el.classList.add('in'));
    setTimeout(() => el.classList.add('out'), 3200); setTimeout(() => el.remove(), 4200);
    if (cnt) cnt.textContent = n;
    if (window.EXUP && window.EXUP.sfx && window.EXUP.sfx.drop) window.EXUP.sfx.drop();
  }
  let pingT = null;
  const stamp = root.querySelector('#stamp30');
  new IntersectionObserver(es => es.forEach(e => {
    inView = e.isIntersecting;
    if (inView && !pingT) { ping(); pingT = setInterval(ping, 1700); setTimeout(() => { stamp && stamp.classList.add('slam'); window.EXUP && window.EXUP.sfx && window.EXUP.sfx.stamp && window.EXUP.sfx.stamp(); }, 900); }
    else if (!inView && pingT) { clearInterval(pingT); pingT = null; }
  }), { threshold: 0.35 }).observe(root);

  const film = root.querySelector('.mw-film'), pv = root.querySelector('#poolVid');
  film && film.addEventListener('click', () => { pv.muted = !pv.muted; pv.play().catch(() => {}); film.classList.toggle('sound', !pv.muted); });

  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    if (!inView && !RM) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    // rain of tiny drops for life
    if (Math.random() < 0.06) addDrop(Math.random(), Math.random(), 0.25, 0.008);
    const U = simMat.uniforms.uDrops.value;
    for (let i = 0; i < MAXD; i++) { const d = drops[i]; if (d && d.life > 0) { U[i].set(d.x, d.y, d.life === 2 ? d.s * 0.06 : 0, d.r); d.life = 1; } else U[i].set(0, 0, 0, 0); }
    for (let k = 0; k < 2; k++) {
      simMat.uniforms.tCur.value = A.texture; simMat.uniforms.tPrev.value = B.texture;
      quad.material = simMat; renderer.setRenderTarget(C); renderer.render(sc, cam);
      const t = B; B = A; A = C; C = t;
      if (k === 0) for (let i = 0; i < MAXD; i++) U[i].z = 0;
    }
    drops.length = 0;
    drawMat.uniforms.tH.value = A.texture; drawMat.uniforms.uTime.value = now / 1000;
    quad.material = drawMat; renderer.setRenderTarget(null); renderer.render(sc, cam);
  }
  requestAnimationFrame(frame);
}
