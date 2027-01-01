/* EXUP — "One street. Every door." (For who & for what)
   A street of modern houses at night, all built in code (no model, no picture). The scroll is the clock: the camera goes
   down the street, a sealed letter flies to each door and the house lights up when it lands. Three houses carry the three
   uses (sell: the sign turns to SOLD; retain: the terrace lights; activate: the dark house wakes up, room by room).
   At the end the camera pulls back, every house is lit, and their lights rise to sign EXUP in the sky.
   three.js loads only when the section comes near. Without WebGL the texts stay stacked, as in the HTML. */
const root = document.getElementById('street');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ss = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const mix = (a, b, t) => a + (b - a) * t;
const RM = matchMedia('(prefers-reduced-motion:reduce)').matches;
const PHONE = matchMedia('(max-width:860px)').matches;

function hasGL() { try { const c = document.createElement('canvas'); return !!c.getContext('webgl2'); } catch (e) { return false; } }

if (root && hasGL()) {
  root.classList.add('live');
  dispatchEvent(new Event('resize'));
  const io = new IntersectionObserver(es => {
    if (!es.some(e => e.isIntersecting)) return;
    io.disconnect();
    import('three').then(build).catch(err => { console.warn('street:', err); root.classList.remove('live'); });
  }, { rootMargin: '120% 0px' });
  io.observe(root);
}

/* when each text shows (share of the section's scroll) and which side it sits on */
const STEPS = [[-.1, 0, .075, .115], [.17, .205, .335, .37], [.405, .44, .565, .6], [.635, .67, .785, .815], [.915, .955, 2, 3]];

async function build(THREE) {
  const cv = root.querySelector('.st-cv'), pin = root.querySelector('.st-pin'), shade = root.querySelector('.st-shade');
  const steps = [...root.querySelectorAll('.st-s')];
  // the video messages: each plays while its text is up, and goes quiet again when it leaves
  const vids = steps.map(s => s.querySelector('video'));
  const play = (v, on) => { if (v._on === on) return; v._on = on; if (on) { if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); } else { v.pause(); v.muted = true; v.parentNode.classList.remove('on'); } };
  const R = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' });
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
  const FOG = new THREE.Color('#2a1a15');
  const scene = new THREE.Scene(); scene.background = FOG; scene.fog = new THREE.FogExp2(FOG, .0062);
  const cam = new THREE.PerspectiveCamera(42, 1, .3, 900);
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const M4 = THREE.Matrix4, V3 = THREE.Vector3;

  /* ---- the houses: where they stand and when their letter lands ---- */
  const ground = x => { const a = Math.abs(x); return ss(27, 38, a) * 4.6 + ss(56, 72, a) * 5; };
  const HERO = { sell: .262, retain: .495, wake: .72 };
  const houses = [];
  const when = z => { const k = [[-34, .262], [-85, .495], [-136, .72]]; let i = z > -85 ? 0 : 1; const t = (z - k[i][0]) / (k[i + 1][0] - k[i][0]); return mix(k[i][1], k[i + 1][1], t); };
  for (let r = 0; r < 13; r++) for (const s of [1, -1]) {
    const z = -17 * r, hero = s > 0 && r === 2 ? 'sell' : s < 0 && r === 5 ? 'retain' : s > 0 && r === 8 ? 'wake' : '';
    houses.push({ x: s * 17.5, z, side: s, hero, type: hero === 'sell' ? 0 : hero === 'retain' ? 2 : hero === 'wake' ? 1 : (r * 2 + (s > 0 ? 0 : 1)) % 3, at: hero ? HERO[hero] : clamp(when(z) + .012 + rnd() * .03, .13, .83) });
  }
  for (let r = 0; r < 13; r++) for (const s of [1, -1]) houses.push({ x: s * 46, z: -17 * r - 8, side: s, hero: '', type: Math.floor(rnd() * 3), at: .845 + (12 - r) / 12 * .07 + rnd() * .012 });
  const N = houses.length, W = 64;
  const litData = new Uint8Array(W * 4), litTex = new THREE.DataTexture(litData, W, 1); litTex.needsUpdate = true;
  const uPx = { value: 1 }, uN = { value: 1 }, U = { uLit: { value: litTex }, uT: { value: 0 } };
  const LIT = `uniform sampler2D uLit; float litOf(float h){return texture2D(uLit,vec2((h+.5)/${W}.,.5)).r;}`;

  /* ---- one mesh for everything solid: colour, house number and how much lamp light it takes sit on the vertices ---- */
  const B = { pos: [], nor: [], col: [], h: [], w: [] }, G = { pos: [], nor: [], tan: [], uv: [], size: [], h: [], s: [] }, P = { pos: [], uv: [], size: [], h: [] };
  const c3 = new THREE.Color(), v = new V3(), n = new V3(), nm = new THREE.Matrix3();
  function add(geo, m, color, h = -1, warm = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, q = g.attributes.normal; nm.getNormalMatrix(m); c3.set(color);
    const k = .94 + rnd() * .1;
    for (let i = 0; i < p.count; i++) {
      n.fromBufferAttribute(q, i); const w = typeof warm === 'function' ? warm(n, v.fromBufferAttribute(p, i)) : warm;
      v.fromBufferAttribute(p, i).applyMatrix4(m); n.applyMatrix3(nm).normalize();
      B.pos.push(v.x, v.y, v.z); B.nor.push(n.x, n.y, n.z); B.col.push(c3.r * k, c3.g * k, c3.b * k); B.h.push(h); B.w.push(w);
    }
  }
  const box1 = new THREE.BoxGeometry(1, 1, 1), I = new M4();
  const T = (x, y, z, sx = 1, sy = 1, sz = 1, rz = 0, ry = 0) => new M4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, rz)), new V3(sx, sy, sz));
  function quad(Q, m, x, y, z, w, h, house, axis = 'z') {   // a pane standing on the house, facing its street (z) or its side (x)
    const a = [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, -.5], [.5, .5], [-.5, .5]], s = rnd();
    const nn = (axis === 'z' ? new V3(0, 0, 1) : axis === 'x' ? new V3(1, 0, 0) : new V3(-1, 0, 0)).transformDirection(m);
    const tt = (axis === 'z' ? new V3(1, 0, 0) : axis === 'x' ? new V3(0, 0, -1) : new V3(0, 0, 1)); const tw = tt.clone().transformDirection(m);
    for (const [u, t] of a) {
      v.set(x, y + t * h, z).addScaledVector(tt, u * w).applyMatrix4(m);
      Q.pos.push(v.x, v.y, v.z); Q.nor.push(nn.x, nn.y, nn.z); Q.tan.push(tw.x, tw.y, tw.z); Q.uv.push((u + .5) * w, (t + .5) * h); Q.size.push(w, h); Q.h.push(house); Q.s.push(s);
    }
  }
  const STUCCO = ['#d9cfbf', '#cbbfae', '#c9b7a2', '#bfb6aa', '#d6c3ae'], WOOD = '#6b4530', DARK = '#2b2623', STONE = '#8d8172';
  const spill = (n2, p) => n2.y < -.5 ? 1 : n2.z > .5 ? .3 : .05;

  function palm(x, z, hgt, y0 = ground(x)) {
    const lean = (rnd() - .5) * .16, a0 = rnd() * 6.28, top = new V3(x + lean * hgt, y0 + hgt, z);
    const tr = new THREE.CylinderGeometry(.13, .24, hgt, 6, 1, true); tr.translate(0, hgt / 2, 0);
    add(tr, new M4().makeTranslation(x, y0, z).multiply(new M4().makeRotationZ(-lean)), '#5d4a3a');
    for (let i = 0; i < 13; i++) {
      const a = a0 + i / 13 * 6.283 + (rnd() - .5) * .2, L = 2.6 + rnd() * .9, up = i % 3 === 0 ? 1 : i % 3 === 1 ? .45 : -.1, seg = PHONE ? 9 : 15, pos = [];
      const at = t => [L * t * (1 - .16 * t), up * L * t * .75 - t * t * L * .8];
      for (let k = 0; k < seg; k++) {      // a rib, and on each side narrow leaves that hang a little
        const t = k / seg, [x0, h0] = at(t), [x1, h1] = at((k + 1) / seg), [xm, hm] = at((k + .72) / seg), len = (.62 * Math.sin(Math.PI * (.16 + t * .8)) + .1) * (.85 + rnd() * .3);
        pos.push(x0, h0 + .02, -.022, x1, h1 + .02, 0, x0, h0 + .02, .022);
        for (const s of [1, -1]) pos.push(x0, h0, 0, xm, hm, 0, x1 + len * .42, h1 - len * (.5 + rnd() * .25), s * len * .72);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
      add(g, new M4().makeTranslation(top.x, top.y, top.z).multiply(new M4().makeRotationY(a)), i % 2 ? '#4d6242' : '#40543a');
    }
  }
  const cone = new THREE.ConeGeometry(1, 1, 7), ball = new THREE.IcosahedronGeometry(1, 1);
  const tuft = new THREE.BufferGeometry(); { const q = [], up = []; for (let k = 0; k < 5; k++) { const a = k * 1.26, c = Math.cos(a), d = Math.sin(a); q.push(c * .03 - d * .016, 0, d * .03 + c * .016, c * .03 + d * .016, 0, d * .03 - c * .016, c * .12, .17 + (k % 2) * .06, d * .12); up.push(0, 1, 0, 0, 1, 0, 0, 1, 0); } tuft.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); tuft.setAttribute('normal', new THREE.Float32BufferAttribute(up, 3)); }
  const spillAt = [];   // warm pools of light on the grass

  houses.forEach((H, i) => {
    const y = ground(H.x), m = new M4().makeTranslation(H.x, y, H.z).multiply(new M4().makeRotationY(H.side > 0 ? -Math.PI / 2 : Math.PI / 2)); H.m = m;
    const b = (x, yy, z, w, h, d, c, warm = .08, rz = 0) => add(box1, m.clone().multiply(T(x, yy, z, w, h, d, rz)), c, i, warm);
    const g = (x, yy, z, w, h, ax) => quad(G, m, x, yy, z, w, h, i, ax);
    const wall = STUCCO[Math.floor(rnd() * STUCCO.length)];
    if (H.type === 0) {                 // the glass pavilion
      b(0, .15, .6, 13.4, .3, 10, STONE, .35); b(0, 1.85, -1.2, 12, 3.1, 5.6, wall);
      b(-4.6, 1.95, 1.2, 3.2, 3.3, 5.4, wall, spill); b(1.2, 3.55, .6, 14.6, .32, 10, '#e4dccd', spill); b(1.2, 3.36, .6, 14, .08, 9.4, WOOD, spill);
      b(-3.4, 2.7, -.4, 1.5, 5.4, 1.5, STONE, .1);
      g(1.55, 1.75, 1.62, 8.7, 2.9); b(6.1, 1.85, 1.2, .22, 3.1, .9, DARK, .4); for (const px of [-2.7, 6.9]) b(px, 1.85, 5, .16, 3.1, .16, DARK, .6);
      g(-4.6, 2.2, 3.93, 1.5, 1.5); H.door = [-2.4, 1.2, 2.2];
    } else if (H.type === 1) {          // two floors, the upper one held out over the garden
      b(0, .12, .4, 13, .24, 9.4, STONE, .3); b(-.6, 1.75, -.6, 11, 3.1, 6.4, wall, spill); b(1.4, 4.9, .7, 9.6, 2.9, 7, '#ded5c6', spill);
      b(1.4, 6.5, .7, 10.4, .26, 7.8, DARK, spill); b(-4.6, 3.42, -.4, 3.4, .22, 7.4, DARK, spill); b(1.4, 3.4, .7, 9.7, .14, 7.1, WOOD, spill);
      g(1.7, 1.7, 2.63, 5.8, 2.6); g(1.4, 4.95, 4.23, 7.6, 2.05); g(-4.1, 1.9, 2.63, 1.6, 1.9); g(6.22, 4.95, .7, 4.4, 1.7, 'x'); g(-3.42, 4.95, .7, 3.4, 1.7, '-x');
      b(5.9, 1.7, 3.9, .3, 3.2, .3, DARK, .5); b(-3.1, 1.7, 3.9, .3, 3.2, .3, DARK, .5); H.door = [-2.3, 1.2, 2.9];
    } else {                            // the long gable
      b(0, .12, .6, 11.6, .24, 10.4, STONE, .35); b(0, 1.6, -.8, 9.6, 2.9, 7, wall, spill);
      const a = Math.atan2(2.3, 5.4), L = Math.hypot(5.9, 2.5);
      for (const s of [1, -1]) { b(s * 2.75, 4.25, .2, L, .24, 10, DARK, spill, -s * a); b(s * 2.72, 4.1, .2, L - .2, .06, 9.8, WOOD, spill, -s * a); }
      const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-4.8, 3, 0, 4.8, 3, 0, 0, 5.05, 0], 3)); tri.computeVertexNormals(); add(tri, m.clone().multiply(T(0, 0, 2.72)), wall, i, .5);
      g(1, 1.65, 2.74, 6.4, 2.5); g(-3.7, 1.9, 2.74, 1.3, 1.7); b(3.2, 5, -2, 1.1, 2.6, 1.1, STONE, .05); H.door = [-2.6, 1.2, 3];
      for (const s of [1, -1]) b(s * 4.9, 1.6, 4.9, .16, 3, .16, WOOD, .7);
    }
    // front garden: path, hedge, pool or lawn, mailbox
    const inner = Math.abs(H.x) < 30, px = H.door[0];
    for (let k = 0; k < (inner ? 5 : 2); k++) b(px, .05, 5.6 + k * 1.05, 1.5, .08, .82, '#a59a89', .5 - k * .08);
    if (H.type !== 2 || H.hero) { const w = H.type ? 5.6 : 6.4, z = 7.3; b(3, .06, z, w + .9, .12, 3.6, '#b9ad9a', .25); P.pos.push(...[[-.5, .5], [.5, .5], [.5, -.5], [-.5, .5], [.5, -.5], [-.5, -.5]].flatMap(([a, c]) => { v.set(3 + a * w, .14, z + c * 2.7).applyMatrix4(m); P.uv.push((a + .5) * w, (c + .5) * 2.7); P.size.push(w, 2.7); P.h.push(i); return [v.x, v.y, v.z]; })); }
    if (inner) { b(-6.3, .5, 6, .7, 1, 6, '#2f3d2c', .06); b(px + 1.3, .55, 10.1, .1, 1.1, .1, DARK); b(px + 1.3, 1.2, 10.1, .34, .3, .56, '#B5432C', .1); }
    for (let k = 0; k < 3; k++) add(ball, m.clone().multiply(T(-5.6 + k * 1.1 + rnd(), .35, 4.6 + rnd() * .6, .6 + rnd() * .3, .5 + rnd() * .3, .55)), '#34432f', i, .22);
    if (rnd() > .45) add(cone, m.clone().multiply(T(7.7, 3, -2 + rnd() * 3, .75, 6.2, .75)), '#26332a');
    if (H.hero) for (let k = 0; k < (PHONE ? 700 : 1700); k++) {
      const gx = -9 + rnd() * 18.5, gz = 4.4 + rnd() * 5.7; if ((gx > -1.1 && gx < 7 && gz > 5.1 && gz < 9.5) || Math.abs(gx - H.door[0]) < .95) continue;
      add(tuft, m.clone().multiply(T(gx, 0, gz, .8 + rnd() * .7, .6 + rnd() * .9, .8 + rnd() * .7, 0, rnd() * 6)), k % 3 ? '#55633c' : '#6b7146', i, .34);
    }
    spillAt.push([m, i]);
  });
  // palms along the street, and behind the gardens
  for (let r = 0; r < 13; r++) for (const s of [1, -1]) { const pz = -17 * r + 8.5, open = houses.some(H => H.hero && H.side === s && pz > H.z - 2 && pz < H.z + 12); if (!open) palm(s * 7.1, pz + rnd() - .5, 8 + rnd() * 3.2, 0); if (!PHONE || r % 2) palm(s * (28 + rnd() * 5), -17 * r + 6 * rnd(), 7 + rnd() * 5); }
  // the road's middle line, kerbs
  for (let k = 0; k < 52; k++) add(box1, T(0, .03, 14 - k * 4.6, .13, .02, 2), '#b7a98f');
  for (const s of [1, -1]) { add(box1, T(s * 5.2, .06, -100, .3, .14, 260), '#8d8272'); add(box1, T(s * 7, .035, -100, 2.4, .06, 260), '#6d6457'); }

  const attr = (g, o) => { for (const k in o) g.setAttribute(k, new THREE.Float32BufferAttribute(o[k][0], o[k][1])); return g; };
  const NOISE = `varying vec3 vP; float hh(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));} float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}
    float near(float s){return smoothstep(.9,.25,length(fwidth(vP))*s);}\n`;
  const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86, metalness: 0, side: THREE.DoubleSide });
  solid.onBeforeCompile = s => {
    s.uniforms.uLit = U.uLit;
    s.vertexShader = `attribute float aH; attribute float aW; varying float vL; varying vec3 vP; ${LIT}\n` + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vL = aH < 0. ? 0. : litOf(aH) * aW; vP = position;');
    s.fragmentShader = 'varying float vL;\n' + NOISE + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= .86 + .2*ns(vP*vec3(.7,.35,.7)) + (ns(vP*16.)-.5)*.16*near(16.) + (ns(vP*47.)-.5)*.14*near(47.);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(1.,.56,.24) * vL * 1.15;');
  };
  const town = new THREE.Mesh(attr(new THREE.BufferGeometry(), { position: [B.pos, 3], normal: [B.nor, 3], color: [B.col, 3], aH: [B.h, 1], aW: [B.w, 1] }), solid);
  town.castShadow = town.receiveShadow = true; town.frustumCulled = false; scene.add(town);

  /* ---- the ground: asphalt in the middle, dry lawn, two low hills ---- */
  const gg = new THREE.PlaneGeometry(420, 420, 140, 60); gg.rotateX(-Math.PI / 2); gg.translate(0, 0, -110);
  { const p = gg.attributes.position, col = []; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, ground(x) + ss(90, 200, Math.abs(x)) * 26 * (1 + .4 * Math.sin(z * .03)) + ss(-235, -320, z) * 0); c3.set(Math.abs(x) < 6.1 ? '#37322f' : '#4a5238').multiplyScalar(.92 + rnd() * .16); col.push(c3.r, c3.g, c3.b); } gg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); gg.computeVertexNormals(); }
  const landM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 });
  landM.onBeforeCompile = s => {          // crisp asphalt, a little damp so it takes the evening light; uneven lawn beside it
    s.vertexShader = 'varying vec3 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vP = position;');
    s.fragmentShader = NOISE + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float road = 1.-smoothstep(5.15,5.25,abs(vP.x)), wet = smoothstep(.42,.72,ns(vP*vec3(.45,1.,.16))*.7+ns(vP*vec3(1.7,1.,.7))*.3);
      vec3 lawn = vec3(.066,.078,.038)*(.6+.55*ns(vP*.55)+.35*ns(vP*2.3)) * (1.+(ns(vP*vec3(19.,1.,19.))-.5)*.9*near(19.));
      vec3 tar = vec3(.036,.033,.032)*(.8+.35*ns(vP*vec3(1.1,1.,.3))+(ns(vP*38.)-.5)*.7*near(38.));
      diffuseColor.rgb = mix(lawn,tar*mix(1.,.62,wet),road);`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(.96, mix(.7,.46,wet), road);');
  };
  const land = new THREE.Mesh(gg, landM); land.receiveShadow = true; scene.add(land);

  /* ---- a soft dark halo where each house meets the ground ---- */
  { const pos = [], uv = []; for (const [m] of spillAt) for (const [a, c] of [[-1, 1], [1, 1], [1, -1], [-1, 1], [1, -1], [-1, -1]]) { v.set(a * 9.2, .045, .4 + c * 7.4).applyMatrix4(m); pos.push(v.x, v.y, v.z); uv.push(a, c); }
    const s = new THREE.Mesh(attr(new THREE.BufferGeometry(), { position: [pos, 3], uv: [uv, 2] }), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, vertexShader: 'varying vec2 vU; void main(){vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 vU; void main(){vec2 d=max(abs(vU)-vec2(.68,.6),0.)/vec2(.32,.4); float a=1.-smoothstep(0.,1.,length(d)); gl_FragColor=vec4(.008,.006,.006,a*a*.72);}' })); s.frustumCulled = false; s.renderOrder = 1; scene.add(s); }

  /* ---- light on the grass in front of each house ---- */
  { const pos = [], uv = [], h = [];
    for (const [m, i] of spillAt) for (const [a, c] of [[-1, 1], [1, 1], [1, -1], [-1, 1], [1, -1], [-1, -1]]) { v.set(1 + a * 10.5, .1, 7.2 + c * 7.6).applyMatrix4(m); pos.push(v.x, v.y, v.z); uv.push(a, c); h.push(i); }
    const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: `attribute float aH; varying vec2 vU; varying float vL; ${LIT} void main(){vU=uv; vL=litOf(aH); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: 'varying vec2 vU; varying float vL; void main(){float y=(1.-vU.y)*.5; float d=length(vec2(vU.x*mix(1.0,1.5,y),vU.y*.9+.32)); float a=pow(smoothstep(1.,.0,d),1.7); gl_FragColor=vec4(vec3(1.,.5,.19)*a*.3*vL,1.);}' });
    const s = new THREE.Mesh(attr(new THREE.BufferGeometry(), { position: [pos, 3], uv: [uv, 2], aH: [h, 1] }), mat); s.frustumCulled = false; scene.add(s); }

  /* ---- windows: each pane looks into a real little room (interior mapping), with its own lamp, curtain and picture ---- */
  { const mat = new THREE.ShaderMaterial({ uniforms: { ...U, uFog: { value: FOG } }, side: THREE.DoubleSide,
      vertexShader: `attribute float aH; attribute float aS; attribute vec3 aT; attribute vec2 aZ; varying vec2 vU; varying vec2 vZ; varying vec3 vV; varying float vL; varying float vS; varying float vD; ${LIT}
        void main(){ vU=uv; vZ=aZ; vS=aS; float l=litOf(aH); vL=l; vec3 d=position-cameraPosition; vD=length(d); vV=vec3(dot(d,aT),d.y,dot(d,normal)); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 vU; varying vec2 vZ; varying vec3 vV; varying float vL; varying float vS; varying float vD; uniform vec3 uFog;
        float h1(float n){return fract(sin(n*91.7)*4373.5);}
        void main(){
          vec3 d=normalize(vV); d.z=min(d.z,-.02);
          float n=max(1.,floor(vZ.x/3.3+.5)), rw=vZ.x/n, id=floor(vU.x/rw), s=h1(id+vS*37.);
          float on=smoothstep(s*.62,s*.62+.34,vL); on*=1.-.55*step(.2,on)*step(on,.55)*step(.5,fract(on*9.));
          vec3 p=vec3(vU.x-id*rw,vU.y,0.), box=vec3(rw,vZ.y,3.6);
          vec3 t=vec3((d.x>0.?box.x-p.x:-p.x)/(abs(d.x)<1e-4?1e-4:d.x),(d.y>0.?box.y-p.y:-p.y)/(abs(d.y)<1e-4?1e-4:d.y),-box.z/d.z);
          float k=min(t.x,min(t.y,t.z)); vec3 q=p+d*k; vec3 lamp=vec3(rw*(.25+.5*s),vZ.y*.72,-2.2); vec3 c;
          vec3 wall=mix(vec3(.92,.66,.42),vec3(.86,.52,.32),h1(s*7.));
          if(k==t.z){ c=wall; vec2 a=(q.xy-vec2(rw*(.7-.4*s),vZ.y*.6))/vec2(.62,.45); float f=max(abs(a.x),abs(a.y)); c=mix(c,vec3(.2,.1,.07),step(f,1.)); c=mix(c,mix(vec3(.75,.3,.18),vec3(.2,.32,.4),h1(s*3.)),step(f,.86)); c=mix(c,vec3(.34,.17,.1),step(q.y,.75)*step(abs(q.x-rw*.5),rw*.32)); }
          else if(k==t.y){ c=d.y>0.?vec3(.95,.76,.55):vec3(.42,.23,.13); } else c=wall*.82;
          float r=length(q-lamp); c*=vec3(1.,.74,.46)*(.2+1.15/(1.+r*r*.6));
          vec3 lp=lamp-p; float ld=length(cross(d,lp)); c+=vec3(1.,.66,.32)*(smoothstep(.22,.14,ld)*4.+.035/(ld*ld+.1));
          float cu=h1(s*13.+id); float cx=min(p.x,rw-p.x); float curt=step(cx,rw*(.06+.13*cu)); c=mix(c,vec3(1.,.6,.3)*(.4+.13*sin(p.x*34.)),curt*.92);
          vec3 col=c*on*1.05;
          float fr=1.-pow(clamp(-d.z,0.,1.),.6); col+=mix(vec3(.028,.034,.05),vec3(.16,.1,.085),fr)*(1.-on*.8);
          vec2 e=min(p.xy,vec2(rw,vZ.y)-p.xy); float m=1.-step(.055,min(e.x,e.y)); col=mix(col,vec3(.03,.024,.02)+vec3(.1,.05,.02)*on,m);
          float f=1.-exp(-pow(vD*.0052,2.)); col=mix(col,uFog,f); gl_FragColor=vec4(col,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const w = new THREE.Mesh(attr(new THREE.BufferGeometry(), { position: [G.pos, 3], normal: [G.nor, 3], uv: [G.uv, 2], aT: [G.tan, 3], aZ: [G.size, 2], aH: [G.h, 1], aS: [G.s, 1] }), mat); w.frustumCulled = false; scene.add(w); }

  /* ---- pools: dark water, then lit from below, with moving caustics ---- */
  { const mat = new THREE.ShaderMaterial({ uniforms: { ...U, uFog: { value: FOG } }, side: THREE.DoubleSide,
      vertexShader: `attribute float aH; attribute vec2 aZ; varying vec2 vU; varying vec2 vZ; varying float vL; varying float vD; ${LIT} void main(){vU=uv; vZ=aZ; vL=smoothstep(.35,1.,litOf(aH)); vD=length(position-cameraPosition); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float uT; uniform vec3 uFog; varying vec2 vU; varying vec2 vZ; varying float vL; varying float vD;
        void main(){ vec2 p=vU*2.1; vec2 i=p; float c=0.; for(int k=0;k<4;k++){float t=uT*.7*(1.-.3/float(k+1)); i=p+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x)); c+=1./length(vec2(p.x/(sin(i.x+t)/.16),p.y/(cos(i.y+t)/.16)));} c=clamp(pow(c*.14,1.3),0.,1.6);
          vec2 e=min(vU,vZ-vU); float ed=smoothstep(0.,1.1,min(e.x,e.y)); vec3 dark=vec3(.012,.03,.042)+vec3(.1,.06,.05)*c*.25; vec3 lit=mix(vec3(.12,.62,.62),vec3(.03,.36,.42),ed)+vec3(.6,.9,.8)*c*.5;
          vec3 col=mix(dark,lit,vL); col=mix(col,uFog,1.-exp(-pow(vD*.0052,2.))); gl_FragColor=vec4(col,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const w = new THREE.Mesh(attr(new THREE.BufferGeometry(), { position: [P.pos, 3], uv: [P.uv, 2], aZ: [P.size, 2], aH: [P.h, 1] }), mat); w.frustumCulled = false; scene.add(w); }

  /* ---- sky: the last orange of the evening over the hills, stars ---- */
  { const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uFog: { value: FOG }, uT: U.uT, uN },
      vertexShader: 'varying vec3 vP; void main(){vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 vP; uniform vec3 uFog; uniform float uT,uN; float h(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,37.7)))*43758.5);}
        void main(){ vec3 d=normalize(vP); float y=d.y; float w=smoothstep(.55,-1.,d.z); vec3 c=mix(vec3(.062,.036,.03),vec3(.018,.02,.032),smoothstep(.0,.55,y)); c+=uN*vec3(.62,.2,.07)*exp(-max(y,0.)*11.)*(.25+.75*w); c+=uN*vec3(.2,.07,.05)*exp(-max(y,0.)*4.)*w; c=mix(uFog*1.1,c,smoothstep(-.02,.03,y));
          vec3 g=d*190.; vec3 id=floor(g); float s=h(id); float st=step(.9972,s)*smoothstep(.45,.05,length(fract(g)-.5))*smoothstep(.06,.35,y); c+=vec3(1.,.93,.82)*st*(.5+.3*sin(uT*1.4+s*900.)); gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` })); sky.frustumCulled = false; sky.renderOrder = -5; scene.add(sky); scene.userData.sky = sky; }

  /* ---- the city in the distance: a carpet of small lights up to the horizon ---- */
  { const n = PHONE ? 2600 : 5200, cp = new Float32Array(n * 3), cs = new Float32Array(n); for (let i = 0; i < n; i++) { const d = Math.pow(rnd(), .7), z = -245 - d * 420, a = rnd() < .45; let x = (rnd() - .5) * (420 + d * 900); if (a) x = Math.round(x / 38) * 38 + (rnd() - .5) * 1.4; cp.set([x, .6 + rnd() * 1.6 + d * 3, a ? z : Math.round(z / 14) * 14], i * 3); cs[i] = rnd(); }
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.BufferAttribute(cp, 3)); cg.setAttribute('aS', new THREE.BufferAttribute(cs, 1));
    const pts = new THREE.Points(cg, new THREE.ShaderMaterial({ uniforms: { uPx: uPx, uT: U.uT }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float aS; uniform float uPx,uT; varying float vA; varying float vS; void main(){vS=aS; vA=(.45+.55*fract(aS*17.))*(.8+.2*sin(uT*1.7+aS*300.)); vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp(uPx*1.5/-m.z,1.5,7.);}',
      fragmentShader: 'varying float vA; varying float vS; void main(){float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.0,d); gl_FragColor=vec4(mix(vec3(1.,.4,.12),vec3(1.,.68,.38),step(.7,vS))*a*vA*.5,1.);}' })); pts.frustumCulled = false; scene.add(pts); }

  scene.add(new THREE.HemisphereLight('#8e9cc4', '#5a3a28', 1.25));
  const moon = new THREE.DirectionalLight('#b4c3ea', 1.7); moon.position.set(-60, 85, 20); moon.target.position.set(0, 0, -100); moon.castShadow = true;
  { const c = moon.shadow.camera; c.left = -125; c.right = 125; c.top = 75; c.bottom = -75; c.near = 10; c.far = 320; moon.shadow.mapSize.set(PHONE ? 2048 : 4096, PHONE ? 2048 : 4096); moon.shadow.bias = -.0006; moon.shadow.normalBias = .06; }
  scene.add(moon, moon.target); const glow = new THREE.DirectionalLight('#ff9a62', .42); glow.position.set(10, 14, -200); scene.add(glow);

  /* ---- the letters ---- */
  const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.redraw = () => { draw(c.getContext('2d'), w, h); t.needsUpdate = true; }; t.redraw(); return t; };
  const envT = tex(512, 340, (x, w, h) => {
    x.fillStyle = '#F6EEDD'; x.fillRect(0, 0, w, h); x.fillStyle = '#ebdfc8'; x.beginPath(); x.moveTo(0, h); x.lineTo(w / 2, h * .42); x.lineTo(w, h); x.fill();
    x.fillStyle = '#fbf5e8'; x.beginPath(); x.moveTo(0, 0); x.lineTo(w / 2, h * .62); x.lineTo(w, 0); x.fill(); x.strokeStyle = 'rgba(70,45,25,.35)'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 0); x.lineTo(w / 2, h * .62); x.lineTo(w, 0); x.stroke();
    const g = x.createRadialGradient(w / 2 - 14, h * .56, 4, w / 2, h * .6, 52); g.addColorStop(0, '#ea7455'); g.addColorStop(.55, '#B5432C'); g.addColorStop(1, '#8b2f1e'); x.fillStyle = g; x.beginPath(); x.arc(w / 2, h * .6, 50, 0, 7); x.fill(); x.strokeStyle = 'rgba(90,24,12,.5)'; x.lineWidth = 5; x.beginPath(); x.arc(w / 2, h * .6, 35, 0, 7); x.stroke();
  });
  const env = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.5, 1), new THREE.MeshBasicMaterial({ map: envT, color: '#c9c4ba', side: THREE.DoubleSide, toneMapped: false }), N); env.frustumCulled = false; scene.add(env);
  const TR = 44, trail = new Float32Array(N * TR * 3), trailA = new Float32Array(N * TR);
  const softDot = 'float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.0,d);';
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(trail, 3)); tg.setAttribute('aA', new THREE.BufferAttribute(trailA, 1));
  const trails = new THREE.Points(tg, new THREE.ShaderMaterial({ uniforms: { uPx }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float aA; varying float vA; uniform float uPx; void main(){vA=aA; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=aA>0.?min(uPx*.42*(.3+aA)/-m.z,60.):0.;}',
    fragmentShader: `varying float vA; void main(){${softDot} gl_FragColor=vec4(vec3(1.,.72,.4)*a*a*vA*.2,1.);}` })); trails.frustumCulled = false; scene.add(trails);

  houses.forEach((H, i) => {
    H.end = new V3(...H.door).applyMatrix4(H.m); H.span = H.hero ? .085 : .06;
    H.from = new V3(-H.side * (H.hero ? 3 : 1 + rnd() * 6), 10 + rnd() * 5, H.z + (Math.abs(H.x) > 30 ? 60 : 30) + rnd() * 6);
    H.ctl = new V3(H.side * (H.hero ? 3 : 5), H.end.y + (H.hero ? 5.5 : 9 + rnd() * 4), H.z + 9 + rnd() * 5); H.spin = rnd() * 6;
  });
  const bez = (H, t, o) => { const u = 1 - t; o.set(0, 0, 0).addScaledVector(H.from, u * u).addScaledVector(H.ctl, 2 * u * t).addScaledVector(H.end, t * t); o.x += Math.sin(t * 9 + H.spin) * .5 * u; o.y += Math.sin(t * 13 + H.spin) * .35 * u; return o; };

  /* ---- sell: the sign on the lawn turns from FOR SALE to SOLD ---- */
  const FR = () => document.documentElement.lang === 'fr';
  const signDraw = sold => (x, w, h) => { x.fillStyle = sold ? '#B5432C' : '#F6EEDD'; x.fillRect(0, 0, w, h); x.strokeStyle = sold ? 'rgba(246,238,221,.5)' : 'rgba(20,18,16,.3)'; x.lineWidth = 5; x.strokeRect(18, 18, w - 36, h - 36); x.fillStyle = sold ? '#F6EEDD' : '#141210'; x.textAlign = 'center'; x.textBaseline = 'middle'; const s = sold ? (FR() ? 'VENDU' : 'SOLD') : (FR() ? 'À VENDRE' : 'FOR SALE'); let f = 150; do { x.font = `${f}px Biffur, Josefin, sans-serif`; f -= 4; } while (x.measureText(s).width > w - 90); x.fillText(s, w / 2, h / 2 + 6); };
  try { await document.fonts.load('40px Biffur', 'SOLDÀ'); } catch (e) {}
  const sA = tex(640, 300, signDraw(false)), sB = tex(640, 300, signDraw(true));
  document.addEventListener('exup:lang', () => { sA.redraw(); sB.redraw(); });
  const sell = houses.find(h => h.hero === 'sell'), sign = new THREE.Group(), board = new THREE.Group(); sign.applyMatrix4(sell.m); sign.translateX(PHONE ? 4.7 : 6.9); sign.translateZ(9.6); sign.rotateY(.3);
  { const pm = new THREE.MeshStandardMaterial({ color: '#e9dfcd', roughness: .7 }); const post = new THREE.Mesh(new THREE.BoxGeometry(.13, 3.2, .13), pm); post.position.set(-1.35, 1.6, 0); const arm = new THREE.Mesh(new THREE.BoxGeometry(2.9, .13, .13), pm); arm.position.set(0, 2.95, 0); sign.add(post, arm);
    const f = new THREE.PlaneGeometry(2.3, 1.08), a = new THREE.Mesh(f, new THREE.MeshBasicMaterial({ map: sA, color: '#bdb6aa' })), b = new THREE.Mesh(f, new THREE.MeshBasicMaterial({ map: sB, color: '#cfcac0' })); a.position.z = .03; b.position.z = -.03; b.rotation.y = Math.PI; board.add(a, b); board.position.set(.12, 2.22, 0); sign.add(board); scene.add(sign); }

  /* ---- retain: strings of bulbs over the terrace ---- */
  const ret = houses.find(h => h.hero === 'retain'), bulbs = [];
  { const poles = [[-5.4, 4.2, 5], [4.4, 4.2, 5], [-.6, 3.6, 10.6], [-5.6, 3.7, 10.6], [-5.4, 4.2, 5], [-.6, 3.6, 10.6]]; const lp = [];
    for (let k = 0; k < poles.length - 1; k++) for (let j = 0; j < 15; j++) { const t = j / 14, a = poles[k], b = poles[k + 1]; v.set(mix(a[0], b[0], t), mix(a[1], b[1], t) - Math.sin(Math.PI * t) * .75, mix(a[2], b[2], t)).applyMatrix4(ret.m); bulbs.push(v.x, v.y, v.z); if (j) lp.push(...bulbs.slice(-6)); }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); scene.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#1a1513' })));
    for (const p of [[-.6, 10.6], [-5.6, 10.6]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(.1, 3.7, .1), new THREE.MeshStandardMaterial({ color: '#4a3527' })); c.applyMatrix4(ret.m.clone().multiply(T(p[0], 1.85, p[1]))); scene.add(c); } }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bulbs, 3)); bg.setAttribute('aI', new THREE.Float32BufferAttribute(bulbs.filter((_, i) => i % 3 === 0).map((_, i) => i / (bulbs.length / 3)), 1));
  const uB = { value: 0 }; const bulbM = new THREE.Points(bg, new THREE.ShaderMaterial({ uniforms: { uPx, uB, uT: U.uT }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float aI; uniform float uPx,uB,uT; varying float vA; void main(){vA=smoothstep(aI*.8,aI*.8+.2,uB)*(.85+.15*sin(uT*2.+aI*60.)); vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=uPx*.8/-m.z;}',
    fragmentShader: `varying float vA; void main(){${softDot} gl_FragColor=vec4(vec3(1.,.5,.17)*(a*a*a*.1+smoothstep(.1,.045,d)*3.2)*vA,1.);}` })); bulbM.frustumCulled = false; scene.add(bulbM);

  /* ---- the end: every house sends its light up, and the lights sign EXUP ---- */
  const NP = PHONE ? 2600 : 5200, SKY = new V3(0, 47, -120);
  const dg = new THREE.BufferGeometry(), dA = new Float32Array(NP * 3), dB = new Float32Array(NP * 2), dS = new Float32Array(NP);
  { const d = document.querySelector('#logo path').getAttribute('d'), c = document.createElement('canvas'); c.width = 1125; c.height = 516; const x = c.getContext('2d', { willReadFrequently: true }); x.scale(.2, .2); x.fill(new Path2D(d)); x.lineWidth = 14; x.stroke(new Path2D(d));
    const px = x.getImageData(0, 0, 1125, 516).data, on = []; for (let i = 3, k = 0; i < px.length; i += 4, k++) if (px[i] > 120) on.push(k);
    for (let i = 0; i < NP; i++) { const k = on[Math.floor((i + rnd()) / NP * on.length)], H = houses[Math.floor(rnd() * N)]; dB[i * 2] = ((k % 1125) + rnd() - 562) / 1125; dB[i * 2 + 1] = -(Math.floor(k / 1125) + rnd() - 258) / 1125; v.set((rnd() - .5) * 9, 1 + rnd() * 3, 3 + rnd()).applyMatrix4(H.m); dA.set([v.x, v.y, v.z], i * 3); dS[i] = rnd(); } }
  attr(dg, {}); dg.setAttribute('position', new THREE.BufferAttribute(dA, 3)); dg.setAttribute('aB', new THREE.BufferAttribute(dB, 2)); dg.setAttribute('aS', new THREE.BufferAttribute(dS, 1));
  const uE = { value: 0 }, uW = { value: 100 }; const drones = new THREE.Points(dg, new THREE.ShaderMaterial({ uniforms: { uPx, uE, uW, uT: U.uT, uC: { value: SKY } }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec2 aB; attribute float aS; uniform float uPx,uE,uW,uT; uniform vec3 uC; varying float vA; varying float vK;
      void main(){ float s=aS*.35+(aB.x+.5)*.25; float t=clamp((uE-s)/.4,0.,1.); float k=t*t*(3.-2.*t); vec3 b=uC+vec3(aB*uW,0.); vec3 p=mix(position,b,k); float w=sin(3.1416*k); p.x+=sin(aS*50.+k*5.)*9.*w; p.y+=w*10.*(aS-.2); p.z+=cos(aS*70.+k*4.)*12.*w; p.xy+=vec2(sin(uT*.9+aS*40.),cos(uT*.7+aS*90.))*.1*k;
      vA=smoothstep(0.,.04,t)*(.75+.25*sin(uT*2.3+aS*200.)); vK=k; vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=max(uPx*mix(.8,.0085*uW,k)*(.6+aS*.7)/-m.z,1.6); }`,
    fragmentShader: `varying float vA; varying float vK; void main(){${softDot} gl_FragColor=vec4(mix(vec3(1.,.55,.2),vec3(1.,.6,.24),vK)*a*a*vA*mix(1.1,${PHONE ? '1.15' : '.5'},vK),1.);}` })); drones.frustumCulled = false; drones.visible = false; scene.add(drones);

  /* ---- the camera: where it is, what it looks at, on which side the text leaves room ---- */
  const K = [
    [0, [0, 25, 40], [0, 5, -60], 0], [.1, [0, 14, 18], [0, 3, -60], 0],
    [.2, [-4.2, 3.9, -17], [16, 2.9, -33], 1], [.35, [-1.6, 3.1, -24], [17, 2.7, -35], 1],
    [.435, [3.6, 4.1, -68], [-16, 2.9, -84], -1], [.58, [1.2, 3.1, -75], [-17, 2.7, -86], -1],
    [.665, [-4.2, 3.6, -118], [16, 3.6, -135], 1], [.8, [-1.4, 3, -126], [17, 3.4, -137], 1],
    [.93, [0, 33, 34], [0, 27, -110], 0], [1, [0, 30, 28], [0, 29, -110], 0]];
  const key = p => { let i = 0; while (i < K.length - 2 && p > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], t = clamp((p - a[0]) / (b[0] - a[0])), hold = [2, 4, 6, 8].includes(i), e = hold ? t : t * t * (3 - 2 * t); return [a, b, e]; };
  const pos = new V3(), look = new V3(), m1 = new M4(), q1 = new THREE.Quaternion(), e1 = new THREE.Euler(), sc = new V3(), pt = new V3(), pt2 = new V3();
  let w = 0, h = 0, side = 0, mx = 0, my = 0, tx = 0, ty = 0, cur = -1, t0 = performance.now(), live = false, raf = 0, slow = 0, dpr = Math.min(devicePixelRatio || 1, PHONE ? 1.75 : 2);
  function size() { const nw = pin.clientWidth, nh = pin.clientHeight; if (nw === w && nh === h) return; w = nw; h = nh; R.setPixelRatio(dpr); R.setSize(w, h, false); sizePost(); cam.aspect = w / h; cam.fov = w < h ? 56 : 42; uPx.value = h * dpr / (2 * Math.tan(cam.fov * Math.PI / 360)); uW.value = Math.min(112, 150 * 2 * Math.tan(cam.fov * Math.PI / 360) * cam.aspect * .86); }
  /* ---- the picture: drawn in high range, the bright lights spill a soft halo, then tone curve, vignette and a hair of grain ---- */
  const HF = { type: THREE.HalfFloatType, depthBuffer: false }, main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), mips = [...Array(PHONE ? 5 : 6)].map(() => new THREE.WebGLRenderTarget(4, 4, HF));
  const fsG = new THREE.BufferGeometry(); fsG.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const fsS = new THREE.Scene(), fsC = new THREE.Camera(), fsM = new THREE.Mesh(fsG); fsM.frustumCulled = false; fsS.add(fsM);
  const pass = (frag, u, add) => new THREE.ShaderMaterial({ uniforms: { t: { value: null }, px: { value: new THREE.Vector2() }, ...u }, depthTest: false, depthWrite: false, transparent: !!add, blending: add ? THREE.AdditiveBlending : THREE.NoBlending, vertexShader: 'varying vec2 vU; void main(){vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 vU; uniform sampler2D t; uniform vec2 px; ' + frag });
  const FOUR = 'vec3 four(float k){return (min(texture2D(t,vU+px*vec2(k,k)).rgb,8.)+min(texture2D(t,vU+px*vec2(-k,k)).rgb,8.)+min(texture2D(t,vU+px*vec2(k,-k)).rgb,8.)+min(texture2D(t,vU+px*vec2(-k,-k)).rgb,8.))*.25;}';
  const brightM = pass(FOUR + 'void main(){vec3 c=four(1.); float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.62,1.5,l),1.);}'), downM = pass(FOUR + 'void main(){gl_FragColor=vec4(four(1.),1.);}');
  const upM = pass('void main(){vec3 c=texture2D(t,vU).rgb*4.; c+=2.*(texture2D(t,vU+px*vec2(1,0)).rgb+texture2D(t,vU-px*vec2(1,0)).rgb+texture2D(t,vU+px*vec2(0,1)).rgb+texture2D(t,vU-px*vec2(0,1)).rgb); c+=texture2D(t,vU+px).rgb+texture2D(t,vU-px).rgb+texture2D(t,vU+px*vec2(1,-1)).rgb+texture2D(t,vU+px*vec2(-1,1)).rgb; gl_FragColor=vec4(c/16.*.85,1.);}', {}, true);
  const endM = pass(`uniform sampler2D b; uniform float uT; void main(){ vec3 c=texture2D(t,vU).rgb+texture2D(b,vU).rgb*.34; vec2 q=vU-.5; c*=1.-dot(q,q)*.5; gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy+fract(uT)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.014; }`, { b: { value: null }, uT: U.uT });
  function sizePost() { const W2 = Math.round(w * dpr), H2 = Math.round(h * dpr); main.setSize(W2, H2); mips.forEach((m, i) => m.setSize(Math.max(2, W2 >> (i + 1)), Math.max(2, H2 >> (i + 1)))); }
  const blit = (mat, from, to) => { mat.uniforms.t.value = from.texture; mat.uniforms.px.value.set(1 / from.width, 1 / from.height); fsM.material = mat; R.setRenderTarget(to); R.render(fsS, fsC); };
  function picture() {
    R.autoClear = true; R.setRenderTarget(main); R.render(scene, cam);
    blit(brightM, main, mips[0]); for (let i = 1; i < mips.length; i++) blit(downM, mips[i - 1], mips[i]);
    R.autoClear = false; for (let i = mips.length - 1; i > 0; i--) blit(upM, mips[i], mips[i - 1]);
    endM.uniforms.b.value = mips[0].texture; blit(endM, main, null); R.autoClear = true;
  }
  const target = () => { const r = root.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); };

  function draw(p, time) {
    U.uT.value = RM ? 0 : time;
    const [a, b, e] = key(p);
    pos.set(mix(a[1][0], b[1][0], e), mix(a[1][1], b[1][1], e), mix(a[1][2], b[1][2], e)); look.set(mix(a[2][0], b[2][0], e), mix(a[2][1], b[2][1], e), mix(a[2][2], b[2][2], e)); side = mix(a[3], b[3], e);
    const far = ss(.82, .93, p); pos.x += mx * mix(1.2, 5, far); pos.y += -my * mix(.5, 2, far);
    cam.position.copy(pos); cam.lookAt(look);
    if (w > 860) cam.setViewOffset(w, h, -side * w * (side < 0 ? .205 : .17), 0, w, h); else cam.setViewOffset(w, h, 0, Math.abs(side) * h * .2, w, h);
    uN.value = 1 - .62 * ss(.1, .97, p);   // the night falls as you go down the street
    scene.userData.sky.position.copy(pos); trailA.fill(0);
    houses.forEach((H, i) => {
      const t = (p - (H.at - H.span)) / H.span, l = clamp((p - H.at) / (H.hero === 'wake' ? .05 : .028)); litData[i * 4] = Math.round(l * 255);
      if (t > 0 && t < 1.06) {
        const k = clamp(t), f = 1 - Math.pow(1 - k, 1.5); bez(H, f, pt); bez(H, Math.min(1, f + .02), pt2); const s = (H.hero ? .95 : 1.15) * ss(0, .12, t) * (1 - ss(.94, 1.05, t));
        e1.set(-.35 + Math.sin(f * 11 + H.spin) * .4, Math.atan2(cam.position.x - pt.x, cam.position.z - pt.z) + Math.sin(f * 8 + H.spin) * .55, Math.sin(f * 9 + H.spin * 2) * .32); m1.compose(pt, q1.setFromEuler(e1), sc.setScalar(Math.max(s, .0001)));
        for (let j = 0; j < TR; j++) { const u = f - .0055 * (j + 2); if (u <= 0) break; bez(H, u, pt2); trail.set([pt2.x, pt2.y, pt2.z], (i * TR + j) * 3); trailA[i * TR + j] = (1 - j / TR) * (1 - ss(.9, 1.05, t)) * ss(0, .2, t); }
      } else m1.makeScale(0, 0, 0);
      env.setMatrixAt(i, m1);
    });
    env.instanceMatrix.needsUpdate = true; litTex.needsUpdate = true; tg.attributes.position.needsUpdate = true; tg.attributes.aA.needsUpdate = true;
    board.rotation.y = Math.PI * ss(.298, .325, p); uB.value = clamp((p - .5) / .045); uE.value = clamp((p - .872) / .1); drones.visible = p > .87;
    picture();
    // the texts
    let L = 0, Rr = 0;
    steps.forEach((s, i) => { const [a0, a1, b0, b1] = STEPS[i], o = ss(a0, a1, p) * (1 - ss(b0, b1, p)); s.style.opacity = o.toFixed(3); if (vids[i]) play(vids[i], o > .3); s.style.visibility = o > .01 ? 'visible' : 'hidden'; if (!RM) s.style.transform = `translateY(${((1 - ss(a0, a1, p)) * 46 - ss(b0, b1, p) * 46).toFixed(1)}px)`; if (s.classList.contains('st-l')) L = Math.max(L, o); if (s.classList.contains('st-r')) Rr = Math.max(Rr, o); });
    shade.style.setProperty('--l', L.toFixed(3)); shade.style.setProperty('--r', Rr.toFixed(3)); shade.style.setProperty('--top', (1 - ss(.01, .07, p)).toFixed(3));
  }
  let last = 0;
  function loop(now) {
    raf = 0; if (!live) return; size();
    const dt = Math.min(.1, (now - last) / 1000); last = now; const g = target(); cur = cur < 0 || RM ? g : cur + (g - cur) * (1 - Math.exp(-dt * 6.5));
    mx += (tx - mx) * .05; my += (ty - my) * .05; draw(cur, (now - t0) / 1000);
    // a computer that struggles gets fewer pixels, not fewer frames
    if (dt > .034 && dt < .1) slow++; else slow = Math.max(0, slow - .5); if (slow > 40 && dpr > 1) { dpr = Math.max(1, dpr - .5); slow = 0; w = 0; }
    raf = requestAnimationFrame(loop);
  }
  if (!RM && matchMedia('(pointer:fine)').matches) pin.addEventListener('pointermove', e => { tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; });
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); live = false; root.classList.remove('live'); steps.forEach(s => s.removeAttribute('style')); });
  size(); R.shadowMap.needsUpdate = true; draw(target(), 0); root.classList.add('ready');
  new IntersectionObserver(es => { live = es[es.length - 1].isIntersecting; if (!live) vids.forEach(v => v && play(v, false)); if (live && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }, { rootMargin: '10% 0px' }).observe(root);
}
