/* EXUP — How it works: the three riders leave the photo.
   As soon as the page scrolls, the photo loses its riders and three modelled ones take their place, turn, gallop down the hill,
   cross the dice and jump into the play button of Yanis' video. Scroll back up and they ride home into the photo.
   The scroll says how far they should be; they get there at a horse's pace, never faster (a hard scroll does not teleport them).
   The model (assets/v3/rider.bin) is sculpted by tools/riders/model.py; the gallop is computed here, bone by bone.
   Nothing happens without WebGL or with reduced motion: the photo simply keeps its riders. */
const hero = document.querySelector('.how-da .da-photo'), img = hero && hero.querySelector('.da-img'), btn = document.querySelector('.fv-play'), vid = document.querySelector('.foot-vid');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const TAU = Math.PI * 2;
/* where each rider stands in the two photos: hooves (x, y) and height from hoof to hat, in the photo's own pixels */
const PHOTO = {
  wide: { w: 1344, h: 756, px: .5, py: .7, r: [[170, 602, 164], [278, 598, 155], [435, 594, 151]] },
  tall: { w: 756, h: 1344, px: .5, py: 1, r: [[252, 1050, 238], [402, 1045, 225], [634, 1034, 216]] },
};
const phone = () => innerWidth <= 860, stops = [...document.querySelectorAll('.wk-s')];

if (img && btn && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
  const go = () => {
    const pre = new Image(); pre.src = `assets/img/da/riders${phone() ? '-m' : ''}-clean.jpg`;
    Promise.all([import('three'), fetch('assets/v3/rider.bin?v=3').then(r => { if (!r.ok) throw new Error('rider.bin ' + r.status); return r.arrayBuffer(); }), pre.decode()]).then(([T, b]) => build(T, b)).catch(e => console.warn('riders:', e));
  };
  document.readyState === 'complete' ? setTimeout(go, 300) : addEventListener('load', () => setTimeout(go, 300));
}

function build(THREE, buf) {
  const cv = document.createElement('canvas'); cv.className = 'riders'; cv.setAttribute('aria-hidden', 'true');
  let R; try { R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch (e) { return; }
  const clean = document.createElement('div'); clean.className = 'da-img da-clean'; clean.setAttribute('aria-hidden', 'true'); img.after(clean); document.body.appendChild(cv);
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.1; R.setClearColor(0, 0);
  const V3 = THREE.Vector3, scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 10, 20000);

  /* ---- the model ---- */
  const hl = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))); let o = 4 + hl;
  const take = (C, n) => { const a = new C(buf.slice(o, o + n * C.BYTES_PER_ELEMENT)); o += n * C.BYTES_PER_ELEMENT; return a; };
  const P = Float32Array.from(take(Int16Array, H.v * 3), x => x / H.s), I = take(Uint16Array, H.t * 3), SI = take(Uint8Array, H.v * 4), SW = take(Uint8Array, H.v * 4), CO = take(Uint8Array, H.v * 3), PA = take(Uint8Array, H.v);
  const part = n => H.parts.indexOf(n), c = new THREE.Color();
  function geo(look) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4, true));
    const col = new Float32Array(H.v * 3); for (let i = 0; i < H.v; i++) { c.setRGB(CO[i * 3] / 255, CO[i * 3 + 1] / 255, CO[i * 3 + 2] / 255, THREE.SRGBColorSpace); const p = PA[i], k = p === part('h') ? look.horse : p === part('p') && P[i * 3 + 1] > 1.6 ? look.shirt : p === part('hat') ? look.hat : null; if (k) { c.r *= k[0]; c.g *= k[1]; c.b *= k[2]; } col.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
  }
  const LOOK = [{ horse: [.42, .42, .46], shirt: [.16, .16, .18], hat: [.4, .4, .4] }, { horse: [.8, .72, .68], shirt: [.8, .74, .62], hat: [1.7, 1.6, 1.4] }, { horse: [2.1, 1.5, 1.15], shirt: [1, .98, .92], hat: [.5, .45, .45] }];
  const uLight = { value: 0 };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72 });
  mat.onBeforeCompile = s => {            // a silhouette in the photo's evening light, then the light opens as they come closer; always an orange edge
    s.uniforms.uLight = uLight;
    s.fragmentShader = 'uniform float uLight;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `float rim = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.6);
      outgoingLight = outgoingLight * mix(.10, 1., uLight) + vec3(1., .42, .12) * rim * mix(.05, .5, uLight) * (.45 + .55 * smoothstep(-.4, .8, normal.y));\n#include <opaque_fragment>`);
  };
  const riders = LOOK.map((look, i) => {
    const bones = H.bones.map(([n, p, x, y, z]) => { const b = new THREE.Bone(); b.name = n; return b; }), by = {}, pit = H.bones.map(b => new V3(b[2], b[3], b[4]));
    H.bones.forEach(([n, p], k) => { by[n] = bones[k]; bones[k].position.copy(pit[k]); if (p >= 0) { bones[k].position.sub(pit[p]); bones[p].add(bones[k]); } bones[k].home = bones[k].position.clone(); });
    const m = new THREE.SkinnedMesh(geo(look), mat); m.add(bones[0]); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(bones)); m.frustumCulled = false;
    const turn = new THREE.Group(), tilt = new THREE.Group(); turn.rotation.order = 'YXZ'; turn.add(m); tilt.add(turn); scene.add(tilt);
    // reins, from the hands to the bit
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12 * 3), 3)); const rein = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: '#1a0f0a' })); rein.frustumCulled = false; turn.add(rein);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { a: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; uniform float a; void main(){float d=1.-smoothstep(.1,1.,length(u)); gl_FragColor=vec4(.02,.012,.008,d*a);}' })); sh.renderOrder = -2; scene.add(sh);
    return { i, m, by, turn, tilt, rein, sh, ph: i * .37, gait: 0, yaw: -Math.PI / 2, seed: i * 1.7, delay: [.13, .065, 0][i], hoof: 0 };
  });

  /* ---- the light: the sun behind them on the left, the sky, a soft front light ---- */
  const sun = new THREE.DirectionalLight('#ffa863', 3.2); sun.position.set(-.8, .9, -1); const front = new THREE.DirectionalLight('#ffe0c0', 2.3); front.position.set(.5, .8, 1); scene.add(sun, front, new THREE.HemisphereLight('#ffb27a', '#3a241a', 1.3));

  /* ---- the gallop: g from 0 (standing, breathing) to 1 (full gallop), ph = place in the stride ---- */
  const bump = (u, a, b) => { u = (u - a) / (b - a); return u <= 0 || u >= 1 ? 0 : Math.pow(Math.sin(Math.PI * u), 1.25); };
  const swing = u => { u = u < .36 ? u / .72 : .5 + (u - .36) / 1.28; return Math.cos(TAU * u); };       // +1 leg reaching forward, -1 behind; quicker on the ground
  function pose(r, g, time) {
    const b = r.by, w = TAU * r.ph, br = Math.sin(time * 1.6 + r.seed) * (1 - g), set = (n, z) => { b[n].rotation.z = z; };
    const lift = Math.max(0, Math.sin(w - .9)); b.body.position.y = b.body.home.y + g * (.10 * lift - .05) + br * .004; b.body.rotation.z = g * .105 * Math.sin(w + .5);
    set('neck', -g * (.20 + .15 * Math.sin(w + .9)) + br * .02 + (1 - g) * .02); set('head', g * (.18 + .10 * Math.sin(w + 1.5)) - br * .03 + (1 - g) * Math.sin(time * .7 + r.seed) * .03);
    set('tail1', -g * (.85 + .16 * Math.sin(w - .6))); set('tail2', -g * (.25 + .28 * Math.sin(w - 1.5))); b.tail1.rotation.x = (1 - g) * Math.sin(time * 1.1 + r.seed) * .16;
    set('torso', -g * (.26 + .09 * Math.sin(w + 2.3)) + br * .01); set('rhead', g * (.20 + .06 * Math.sin(w + 2.8)));
    for (const [s, f, h] of [['+1', .50, 0], ['-1', .62, .12]]) {
      let u = (r.ph + f) % 1, k = bump(u, .34, .96); set('fu' + s, g * (.10 + .66 * swing(u) + .22 * k)); set('fl' + s, -g * 1.65 * k); set('ff' + s, g * (.30 * bump(u, 0, .36) - 1.0 * k));
      u = (r.ph + h) % 1; k = bump(u, .36, .98); set('ht' + s, g * (.06 + .56 * swing(u) + .24 * k)); set('hs' + s, -g * (.92 * k + .10)); set('hc' + s, g * (.98 * k + .06)); set('hf' + s, g * (.28 * bump(u, 0, .36) - .9 * k));
    }
    r.m.updateMatrixWorld(true);
  }
  const inv = new THREE.Matrix4(), v = new V3(), HAND = new V3(.36, 1.67, .09), BIT = new V3(1.47, 1.44, .06), tb = H.bones.findIndex(b => b[0] === 'torso'), hb = H.bones.findIndex(b => b[0] === 'head');
  function reins(r) {
    const a = r.rein.geometry.attributes.position; inv.copy(r.turn.matrixWorld).invert(); let k = 0; const at = (P0, s, bi) => { v.copy(P0); v.z *= s; return v.applyMatrix4(r.m.skeleton.boneInverses[bi]).applyMatrix4(r.m.skeleton.bones[bi].matrixWorld).applyMatrix4(inv).clone(); };
    for (const s of [1, -1]) { const h = at(HAND, s, tb), t = at(BIT, s, hb); let q = h; for (let j = 1; j <= 3; j++) { const e = h.clone().lerp(t, j / 3); e.y -= Math.sin(Math.PI * j / 3) * .09; a.setXYZ(k++, q.x, q.y, q.z); a.setXYZ(k++, e.x, e.y, e.z); q = e; } } a.needsUpdate = true;
  }

  /* ---- the dust ---- */
  const ND = 150, dp = new Float32Array(ND * 3), da = new Float32Array(ND * 2), dust = Array.from({ length: ND }, () => ({ l: 1 })); let dn = 0;
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('aS', new THREE.BufferAttribute(da, 2));
  const uD = { value: 1 }, dm = new THREE.Points(dg, new THREE.ShaderMaterial({ uniforms: { uD }, transparent: true, depthWrite: false, vertexShader: 'attribute vec2 aS; varying float a; uniform float uD; void main(){a=aS.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize=aS.x*uD;}', fragmentShader: 'varying float a; void main(){float d=1.-smoothstep(.0,.5,length(gl_PointCoord-.5)); gl_FragColor=vec4(.62,.36,.2,d*d*a);}' })); dm.frustumCulled = false; dm.renderOrder = 5; scene.add(dm);

  /* ---- the road, in page pixels: from the photo, along the ridge, down the hill, between the letter and the video, into the button ---- */
  let W, top, height, dpr, start, road, END, sEnd, q = 1, key = '';      // q: how long the old, direct road was compared with this one
  function layout() {
    const ph = phone(), r = img.getBoundingClientRect(), y0 = r.top + scrollY, B = btn.getBoundingClientRect(), Vr = vid.getBoundingClientRect(), k = [innerWidth, r.width | 0, r.height | 0, (B.top + scrollY) | 0, ...stops.map(s => s.offsetHeight)].join(); if (k === key) return; key = k;
    clean.style.backgroundImage = `url(assets/img/da/riders${ph ? '-m' : ''}-clean.jpg)`;
    W = document.documentElement.clientWidth; const F = ph ? PHOTO.tall : PHOTO.wide, s = Math.max(r.width / F.w, r.height / F.h), ox = (r.width - F.w * s) * F.px, oy = y0 + (r.height - F.h * s) * F.py;
    start = F.r.map(([x, y, h]) => ({ x: ox + x * s, y: oy + y * s, k: h * s / 2.53 }));
    END = { x: B.left + B.width / 2, y: B.top + scrollY + B.height / 2, r: B.width / 2 }; const fh = y0 + r.height, wk = document.querySelector('.wk'), fy = wk ? wk.getBoundingClientRect().bottom + scrollY : fh, big = start[1].k * (ph ? 1.45 : 1.75);
    // the three steps: down the middle on a computer, along the right edge beside the texts on a phone, always behind the cards
    const mid = stops.flatMap((s, n) => { const b = s.getBoundingClientRect(), y = b.top + scrollY; return ph ? [[W * .91, y - 10, 0], [W * .91, y + b.height * .34, 0], [W * .6, y + b.height * .78, 0]] : [[W * (n % 2 ? .46 : .5), y + b.height * .5, 0], ...(n < stops.length - 1 ? [[W * (n % 2 ? .44 : .55), y + b.height + 40, 0]] : [])]; });
    road = start.map((p, i) => {
      const e = i - 1, L = ph
        ? [[p.x, p.y, p.k], [mix(p.x, W * .62, .55), p.y + 12, p.k * 1.02], [W * .74 + e * 20, mix(p.y, fh, .5), p.k * 1.2], ...mid.map(m => [m[0] + e * 7, m[1] + e * 24, big * .9]), [W * .5 + e * 84, fy + 30, big], [W * .3 + e * 30, mix(fy, END.y, .45), big * 1.08], [W * .22 + e * 14, END.y - 40 + e * 18, big], [END.x - 62, END.y + 46, big * .8], [END.x, END.y + 20, big * .3]]
        : [[p.x, p.y, p.k], [p.x + W * .07, p.y + 3, p.k * 1.02], [mix(p.x, W * .47, .8) + e * 26, mix(p.y, fh, .22), p.k * 1.15], [W * .47 + e * 70, mix(p.y, fh, .85), big * .86], ...mid.map(m => [m[0] + e * 46, m[1], big * .98]), [W * .43 + e * 88, fy + (END.y - fy) * .42 + e * 10, big * 1.05], [mix(W * .43, END.x, .3) + e * 34, END.y + 62 + e * 26, big * 1.08], [END.x - 135, END.y + 78, big * .86], [END.x, END.y + 20, big * .26]];
      const c = new THREE.CatmullRomCurve3(L.map(q => new V3(q[0], q[1], q[2])), false, 'centripetal'); c.arcLengthDivisions = 400; return c;
    });
    q = clamp((fh + END.y - fy - start[1].y) * 1.25 / road[1].getLength(), .2, 1);
    top = Math.max(0, Math.floor(Math.min(...start.map(p => p.y - p.k * 2.9)) - 30)); height = Math.ceil(END.y + 170 - top); dpr = Math.min(devicePixelRatio || 1, 2, 8000 / height, 4000 / W, Math.sqrt(12e6 / (W * height)));
    cv.style.top = top + 'px'; cv.style.height = height + 'px'; R.setPixelRatio(dpr); R.setSize(W, height, false); uD.value = dpr;
    cam.aspect = W / height; const d = height / 2 / Math.tan(cam.fov * Math.PI / 360); cam.position.set(0, 0, d); cam.near = d * .4; cam.far = d * 2; cam.updateProjectionMatrix();
    const max = document.documentElement.scrollHeight - innerHeight; sEnd = Math.max(120, Math.min(max * .93, END.y - innerHeight * .56));
  }
  const X = x => x - W / 2, Y = y => height / 2 - (y - top);

  const p0 = new V3(), p1 = new V3(); let t = 0, sp = 0, last = 0, raf = 0, hit = false, t0 = performance.now();
  function frame(now) {
    raf = 0; const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; layout();
    // the scroll gives the goal; the horses have a top speed and need a moment to get going
    const far = 1 + .13 * q, goal = scrollY < 8 ? 0 : far * clamp((scrollY - 4) / (sEnd - 4)), VM = (phone() ? .33 : .31) * q * (q < 1 ? 1.35 : 1), want = clamp((goal - t) * 3.2, -VM * 1.35, VM); sp += (want - sp) * (1 - Math.exp(-dt * 10)); t = clamp(t + sp * dt, 0, far); if (Math.abs(goal - t) < .0008) { t = goal; sp *= .8; }
    const time = (now - t0) / 1000, out = ss(0, .012 * q, t); clean.style.opacity = out; cv.style.opacity = out;
    let inn = 0, moving = false;
    if (out > 0) {
      uLight.value = ss(.12 * q, .5 * q, t);
      for (const r of riders) {
        const u = clamp(t - r.delay * q), c = road[r.i], e = u, D = .006 * q, u0 = Math.min(1, u / q), u1 = clamp(1 - (1 - u) / q); /* u0, u1: the place counted from the photo, and from the button */ c.getPointAt(clamp(e), p0); c.getPointAt(clamp(e + D), p1); const q0 = c.getPointAt(clamp(e - D));
        const dx = p1.x - q0.x, dy = (p1.y - q0.y) * 1.9, dist = Math.hypot(p0.x - (r.px ?? p0.x), (p0.y - (r.py ?? p0.y)) * 1.9); r.px = p0.x; r.py = p0.y;
        const ms = dist / p0.z / dt, back = sp < -.004 * q && goal < t - .012 * q && u > 0 && u < 1, run = u > 0 && u < 1 ? clamp(ms / 2.4) : 0; r.gait += (run - r.gait) * (1 - Math.exp(-dt * 7)); if (r.gait > .01) moving = true;
        r.ph = (r.ph + Math.min(dist / p0.z / 2.35, dt * 2.5)) % 1;
        // facing the viewer in the photo, then along the road
        const a = ss(0, .05, u0); let yaw = Math.atan2(-dy, dx) + (back ? Math.PI : 0); if (u <= .001) yaw = -Math.PI / 2 + [.10, 0, -.06][r.i]; else yaw = mix(-Math.PI / 2, yaw, back ? 1 : a);
        let dy2 = ((yaw - r.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI; r.yaw += dy2 * (1 - Math.exp(-dt * 7));
        // the last jump, up and into the button
        const j = ss(.90, 1, u1), hop = Math.sin(Math.PI * clamp((u1 - .87) / .13)) * END.r * 1.05; const gone = u >= .998; r.tilt.visible = r.sh.visible = !gone; if (gone) inn++;
        const S = p0.z * (1 - ss(.985, 1, u1) * .6); r.tilt.position.set(X(p0.x), Y(p0.y) + hop, r.i * 60 - 60 + e * 40); r.tilt.scale.setScalar(S); r.tilt.rotation.x = ss(.05, .35, u0) * .24; r.turn.rotation.set(0, r.yaw, j * (1 - j) * 1.1);
        pose(r, r.gait, time); reins(r);
        r.sh.position.set(X(p0.x), Y(p0.y) - S * .02, -300); r.sh.scale.set(S * mix(1.1, 2.9, Math.abs(Math.cos(r.yaw)) * .7 + .3), S * .52, 1); r.sh.material.uniforms.a.value = .62 * a * (1 - ss(.86, .95, u1));
        if (r.gait > .35 && u1 < .93 && (r.hoof += dt * 26 * r.gait) > 1) { r.hoof = 0; const n = dust[dn++ % ND]; Object.assign(n, { l: 0, x: p0.x - Math.sign(dx || 1) * (back ? -1 : 1) * S * (Math.random() * .9) * Math.abs(Math.cos(r.yaw)), y: p0.y - S * .04, s: S * (.35 + Math.random() * .4), vx: -dx * .8 + (Math.random() - .5) * 16, vy: -10 - Math.random() * 16 }); }
      }
      dust.forEach((n, i) => { n.l = Math.min(1, n.l + dt * 1.15); if (n.l < 1) { n.x += n.vx * dt; n.y += n.vy * dt; moving = true; } dp.set([X(n.x || 0), Y(n.y || 0), 90], i * 3); da.set([n.l < 1 ? n.s * (.6 + n.l * 1.9) : 0, n.l < 1 ? .30 * (1 - n.l) * Math.min(1, n.l * 8) : 0], i * 2); }); dg.attributes.position.needsUpdate = dg.attributes.aS.needsUpdate = true;
      R.render(scene, cam);
    }
    const all = inn === riders.length; if (inn !== hit) { if (inn > hit) { btn.classList.remove('rode'); void btn.offsetWidth; btn.classList.add('rode'); } hit = inn; }
    // nothing left to draw: in the photo, or all three inside the button
    const r = cv.getBoundingClientRect(), seen = r.bottom > 0 && r.top < innerHeight;
    if (moving || t !== goal || Math.abs(sp) > .001 || (seen && out > 0 && !all)) raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  addEventListener('scroll', wake, { passive: true }); addEventListener('resize', wake); btn.addEventListener('animationend', () => btn.classList.remove('rode'));
  cv.addEventListener('webglcontextlost', () => { cv.remove(); clean.remove(); removeEventListener('scroll', wake); });
  layout(); R.compile(scene, cam); wake();
}
