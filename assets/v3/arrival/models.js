/* EXUP · Arrival — procedural models (jet, GT, palms, set dressing). Original code. */
import * as THREE from 'three';

const V3 = THREE.Vector3;
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

/* ------------------------------------------------------------------ loft
   rings: array of rings, each an array of Vector3 (same length, closed loop).
   Returns a BufferGeometry with a UV seam (u = along rings, v = around). */
export function loft(rings, { flip = false, groups = null } = {}) {
  const n = rings.length, m = rings[0].length;
  const pos = new Float32Array(n * (m + 1) * 3), uv = new Float32Array(n * (m + 1) * 2);
  let k = 0, q = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j <= m; j++) {
    const p = rings[i][j % m]; pos[k++] = p.x; pos[k++] = p.y; pos[k++] = p.z;
    uv[q++] = i / (n - 1); uv[q++] = j / m;
  }
  const idxA = [], idxB = [];
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) {
    const a = i * (m + 1) + j, b = a + 1, c = a + m + 1, d = c + 1;
    const tgt = groups && groups(i, j) ? idxB : idxA;
    if (flip) tgt.push(a, c, b, b, c, d); else tgt.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex([...idxA, ...idxB]);
  if (groups) { g.addGroup(0, idxA.length, 0); g.addGroup(idxA.length, idxB.length, 1); }
  g.computeVertexNormals();
  return g;
}


/* merge geometries (position/normal/uv, indexed) after applying each mesh matrix */
export function merge(parts) {
  const P = [], N = [], U = [], I = []; let off = 0;
  const m3 = new THREE.Matrix3(), v = new V3();
  for (const { geo, mat } of parts) {
    const g = geo.index ? geo : geo.toNonIndexed();
    const pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv;
    m3.getNormalMatrix(mat);
    for (let i = 0; i < pa.count; i++) {
      v.fromBufferAttribute(pa, i).applyMatrix4(mat); P.push(v.x, v.y, v.z);
      v.fromBufferAttribute(na, i).applyMatrix3(m3).normalize(); N.push(v.x, v.y, v.z);
      if (ua) U.push(ua.getX(i), ua.getY(i)); else U.push(0, 0);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) I.push(g.index.getX(i) + off); else for (let i = 0; i < pa.count; i++) I.push(i + off);
    off += pa.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  out.setIndex(I);
  return out;
}

/* NACA-like closed airfoil, returns [{x:0..1 (LE→TE), y}] */
function airfoil(m, t = 0.12, camber = 0.02) {
  const out = [];
  for (let i = 0; i < m; i++) {
    const th = i / m * Math.PI * 2;
    const x = (1 + Math.cos(th)) / 2;
    const sgn = th < Math.PI ? 1 : -1;
    const yt = 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
    const yc = camber * 4 * x * (1 - x);
    out.push({ x, y: yc + sgn * yt });
  }
  return out;
}

/* ------------------------------------------------------------------ textures */
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

/* ------------------------------------------------------------------ JET (≈24 m business jet) */
export function buildJet(env, LOGO_D) {
  const G = new THREE.Group();
  const Y0 = 2.05;            // fuselage axis height
  const L = 24, R = 1.28;
  const xAt = t => -L / 2 + t * L;                 // t: 0 tail → 1 nose
  const rAt = t => {
    if (t > 0.76) { const u = (t - 0.76) / 0.24; return R * Math.pow(Math.max(0, 1 - Math.pow(u, 1.75)), 0.58) + 0.004; }
    if (t < 0.32) return R * (0.16 + 0.84 * Math.pow(sstep(0, 0.32, t), 0.75));
    return R;
  };
  const ycAt = t => (t < 0.32 ? Math.pow((0.32 - t) / 0.32, 1.4) * 0.95 : 0) - (t > 0.8 ? Math.pow((t - 0.8) / 0.2, 1.6) * 0.42 : 0);

  // livery texture: u along length (tail→nose), v around (0 top, .25 right(+z), .5 belly, .75 left)
  const livery = canvasTex(4096, 1024, (g, W, H) => {
    g.fillStyle = '#f3efe6'; g.fillRect(0, 0, W, H);
    // belly shading + panel lines
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, 'rgba(0,0,0,0)'); bg.addColorStop(.42, 'rgba(0,0,0,0)'); bg.addColorStop(.5, 'rgba(60,60,70,.16)'); bg.addColorStop(.58, 'rgba(0,0,0,0)');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(40,40,50,.10)'; g.lineWidth = 2;
    for (let t = 0.12; t < 0.95; t += 0.055) { g.beginPath(); g.moveTo(t * W, 0); g.lineTo(t * W, H); g.stroke(); }
    const side = (vMid, dir) => {
      // cheatlines: terra + gold, sweeping up toward the tail
      for (const [off, col, th] of [[0.075, '#c9502f', 26], [0.105, '#c4a576', 10]]) {
        g.fillStyle = col; g.beginPath();
        for (let i = 0; i <= 200; i++) { const t = i / 200; const y = (vMid + dir * (off - 0.06 * Math.pow(1 - Math.min(1, t / 0.35), 2))) * H; i ? g.lineTo(t * W, y) : g.moveTo(t * W, y); }
        for (let i = 200; i >= 0; i--) { const t = i / 200; const y = (vMid + dir * (off - 0.06 * Math.pow(1 - Math.min(1, t / 0.35), 2))) * H + th * dir; g.lineTo(t * W, y); }
        g.closePath(); g.fill();
      }
      // cabin windows
      g.fillStyle = '#141a22';
      for (let i = 0; i < 7; i++) { const t = 0.44 + i * 0.047; const x = t * W, y = (vMid - dir * 0.012) * H; g.beginPath(); g.ellipse(x, y, 30, 38, 0, 0, Math.PI * 2); g.fill(); }
      // windshield + cockpit side windows
      g.beginPath(); const wx = 0.905 * W, wy = (vMid - dir * 0.03) * H;
      g.moveTo(wx - 70, wy - 34 * dir); g.lineTo(wx + 60, wy - 46 * dir); g.lineTo(wx + 95, wy + 18 * dir); g.lineTo(wx - 60, wy + 22 * dir); g.closePath(); g.fill();
    };
    side(0.27, 1); side(0.73, -1);
    // windscreen band over the top
    g.fillStyle = '#141a22'; g.beginPath(); g.moveTo(0.925 * W, H * 0.06); g.lineTo(0.955 * W, 0); g.lineTo(0.955 * W, H * 0.22); g.lineTo(0.93 * W, H * 0.2); g.fill();
    g.beginPath(); g.moveTo(0.925 * W, H * 0.94); g.lineTo(0.955 * W, H); g.lineTo(0.955 * W, H * 0.78); g.lineTo(0.93 * W, H * 0.8); g.fill();
    // open door (right side, +z), dark interior with warm light
    const dx = 0.80 * W, dy = 0.235 * H;
    const dg = g.createLinearGradient(0, dy - 110, 0, dy + 120); dg.addColorStop(0, '#5a3a20'); dg.addColorStop(1, '#1a120c');
    g.fillStyle = dg; g.beginPath(); g.roundRect(dx - 42, dy - 120, 84, 236, 26); g.fill();
    // registration + wordmark
    g.fillStyle = '#1d2a3c'; g.font = '600 46px Josefin, sans-serif'; g.textAlign = 'center';
    g.fillText('EX-001', 0.16 * W, 0.215 * H);
    g.save(); g.translate(0.16 * W, 0.785 * H); g.scale(-1, 1); g.fillText('EX-001', 0, 0); g.restore();
    if (LOGO_D) {
      const p = new Path2D(LOGO_D); const s = 0.052;
      g.fillStyle = '#c9502f';
      g.save(); g.translate(0.53 * W, 0.112 * H); g.scale(s, s); g.fill(p); g.restore();
      g.save(); g.translate(0.53 * W + 5626 * s, 0.815 * H); g.scale(-s, s); g.fill(p); g.restore();
    }
  });

  const paint = new THREE.MeshPhysicalMaterial({ map: livery, color: 0xffffff, roughness: 0.28, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.08, envMap: env, envMapIntensity: 1.0 });
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf1ede4, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1, envMap: env });
  const metal = new THREE.MeshStandardMaterial({ color: 0xb9bcc2, roughness: 0.25, metalness: 1, envMap: env });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.6 });
  const terra = new THREE.MeshPhysicalMaterial({ color: 0xb8462b, roughness: 0.3, clearcoat: 1, envMap: env });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.85 });

  // fuselage
  const NR = 96, NS = 140, rings = [];
  for (let i = 0; i <= NS; i++) {
    const t = i / NS, x = xAt(t), r = rAt(t), yc = ycAt(t), ring = [];
    for (let j = 0; j < NR; j++) {
      const th = j / NR * Math.PI * 2;
      ring.push(new V3(x, Y0 + yc + r * 1.05 * Math.cos(th), r * Math.sin(th)));
    }
    rings.push(ring);
  }
  const fus = new THREE.Mesh(loft(rings, { flip: true }), paint);
  fus.castShadow = fus.receiveShadow = true; G.add(fus);

  // wings
  const af = airfoil(40, 0.12, 0.025);
  const wing = side => {
    const W = [];
    const n = 26;
    for (let i = 0; i <= n; i++) {
      const s = i / n;
      const span = 0.9 + s * 8.1;
      const c = lerp(4.6, 1.25, Math.pow(s, 0.9));
      const xle = 2.4 - s * 4.1 - (s < 0.12 ? (0.12 - s) * 6 : 0);
      const y = Y0 - 0.85 + s * 0.62;
      const th = lerp(0.13, 0.09, s);
      const ring = af.map(p => new V3(xle - p.x * c, y + p.y * c * th / 0.12, side * span));
      W.push(side > 0 ? ring : ring.slice().reverse());
    }
    // winglet: sections rising
    const tip = W[W.length - 1];
    for (let k = 1; k <= 8; k++) {
      const s = k / 8, c = lerp(1.25, 0.55, s), ang = s * Math.PI / 2 * 0.92;
      const xle = 2.4 - 4.1 - 0.35 * s;
      const span = 9.0 + Math.sin(ang) * 0.5 * (1 - s * 0.2);
      const y = Y0 - 0.23 + (1 - Math.cos(ang)) * 0.25 + s * 1.3;
      const ring = af.map(p => { const lx = xle - p.x * c, ly = p.y * c * 0.9; return new V3(lx, y - ly * Math.sin(ang) * 0.2, side * (span + ly * Math.cos(ang) * 0.2)); });
      W.push(side > 0 ? ring : ring.slice().reverse());
    }
    void tip;
    const m = new THREE.Mesh(loft(W, { flip: side < 0 }), white); m.castShadow = m.receiveShadow = true; return m;
  };
  G.add(wing(1), wing(-1));

  // vertical fin (swept), with EXUP logo
  const finTex = canvasTex(1024, 1024, (g, W, H) => {
    g.fillStyle = '#f1ede4'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#c9502f'; g.fillRect(0, H * 0.0, W, H * 0.16);
    g.fillStyle = '#c4a576'; g.fillRect(0, H * 0.16, W, H * 0.025);
    if (LOGO_D) { const p = new Path2D(LOGO_D); const s = 0.105; g.fillStyle = '#1d2a3c'; g.save(); g.translate(W * 0.5 - 5626 * s / 2, H * 0.45); g.scale(s, s); g.fill(p); g.restore(); }
  });
  const finMat = new THREE.MeshPhysicalMaterial({ map: finTex, roughness: 0.3, clearcoat: 1, envMap: env });
  const fin = [], fn = 20;
  for (let i = 0; i <= fn; i++) {
    const s = i / fn, c = lerp(4.3, 2.1, s), xle = -7.8 - s * 2.6, y = Y0 + 0.65 + s * 3.7;
    fin.push(af.map(p => new V3(xle - p.x * c, y, p.y * c * 0.75)).reverse());
  }
  // planar UV for the fin (logo reads on both faces)
  const fg = loft(fin, { flip: false });
  { const pa = fg.attributes.position, ua = fg.attributes.uv; for (let i = 0; i < pa.count; i++) { ua.setXY(i, (pa.getX(i) + 13.2) / 6.2 * (pa.getZ(i) >= 0 ? 1 : -1) + (pa.getZ(i) >= 0 ? 0 : 1), (pa.getY(i) - Y0 - 0.65) / 3.7); } ua.needsUpdate = true; }
  const finM = new THREE.Mesh(fg, finMat); finM.castShadow = true; G.add(finM);
  // T-tail stabilizer
  for (const side of [1, -1]) {
    const S = [];
    for (let i = 0; i <= 12; i++) {
      const s = i / 12, c = lerp(2.2, 0.95, s), xle = -10.0 - s * 1.5, y = Y0 + 4.32 + s * 0.12;
      const r = af.map(p => new V3(xle - p.x * c, y + p.y * c * 0.7, side * (0.15 + s * 3.6)));
      S.push(side > 0 ? r : r.slice().reverse());
    }
    const m = new THREE.Mesh(loft(S, { flip: side < 0 }), white); m.castShadow = true; G.add(m);
  }

  // engines (rear-mounted)
  const nac = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24; const x = -8.6 + t * 3.4;
    const r = 0.58 * (t < 0.15 ? 0.82 + 0.18 * sstep(0, 0.15, t) : t > 0.8 ? 1 - 0.25 * sstep(0.8, 1, t) : 1);
    nac.push(new THREE.Vector2(r, x));
  }
  const nacG = new THREE.LatheGeometry(nac, 48); nacG.rotateZ(-Math.PI / 2); // axis → x
  for (const side of [1, -1]) {
    const e = new THREE.Mesh(nacG, white); e.position.set(0, Y0 + 0.62, side * 1.95); e.castShadow = true; G.add(e);
    const intake = new THREE.Mesh(new THREE.CircleGeometry(0.47, 40), dark); intake.rotation.y = Math.PI / 2; intake.position.set(-5.19, Y0 + 0.62, side * 1.95); G.add(intake);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 10, 48), metal); ring.rotation.y = Math.PI / 2; ring.position.set(-5.2, Y0 + 0.62, side * 1.95); G.add(ring);
    const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.4, 32, 1, true), metal); noz.rotation.z = Math.PI / 2; noz.position.set(-8.75, Y0 + 0.62, side * 1.95); G.add(noz);
    const py = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.18, 0.9), white); py.position.set(-6.9, Y0 + 0.55, side * 1.2); py.rotation.x = side * 0.12; G.add(py);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.585, 0.585, 0.16, 48, 1, true), terra); band.rotation.z = Math.PI / 2; band.position.set(-6.3, Y0 + 0.62, side * 1.95); G.add(band);
  }

  // landing gear
  const gear = (x, z, h, n) => {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, h, 12), metal); s.position.set(x, h / 2 + 0.3, z); s.castShadow = true; G.add(s);
    for (let k = 0; k < n; k++) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 28), rubber); w.rotation.x = Math.PI / 2; w.position.set(x, 0.34, z + (k - (n - 1) / 2) * 0.3); w.castShadow = true; G.add(w);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.25, 20), metal); hub.rotation.x = Math.PI / 2; hub.position.copy(w.position); G.add(hub);
    }
  };
  gear(9.2, 0, 1.2, 2); gear(0.4, 1.7, 0.9, 2); gear(0.4, -1.7, 0.9, 2);

  // airstair from the open door (+z side) down to the tarmac
  const stair = new THREE.Group();
  const doorX = xAt(0.80), sill = Y0 - 0.32, z0 = 1.22, steps = 8, run = 2.55;
  const stepMat = new THREE.MeshStandardMaterial({ color: 0x2a2421, roughness: 0.7 });
  const carpetMat = new THREE.MeshStandardMaterial({ color: 0x8e1418, roughness: 0.95 });
  for (let i = 0; i < steps; i++) {
    const t = (i + 1) / steps;
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, run / steps + 0.02), carpetMat);
    st.position.set(doorX, sill - t * sill + 0.02, z0 + t * run - run / steps / 2); st.castShadow = st.receiveShadow = true; stair.add(st);
  }
  const sideG = new THREE.BoxGeometry(0.06, 0.32, Math.hypot(run, sill) + 0.1);
  for (const dz of [-0.48, 0.48]) {
    const sd = new THREE.Mesh(sideG, white); sd.position.set(doorX + dz, sill / 2 - 0.05, z0 + run / 2); sd.rotation.x = Math.atan2(sill, run); stair.add(sd);
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, Math.hypot(run, sill) + 0.2, 8), metal);
    rail.position.set(doorX + dz, sill / 2 + 0.85, z0 + run / 2); rail.rotation.x = Math.PI / 2 - Math.atan2(sill, run); stair.add(rail);
    for (let k = 0; k <= 4; k++) { const t = k / 4; const p = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.85, 6), metal); p.position.set(doorX + dz, sill - t * sill + 0.42, z0 + t * run); stair.add(p); }
  }
  G.add(stair);
  // warm cabin glow at the door
  const glow = new THREE.PointLight(0xffb070, 6, 6, 2); glow.position.set(doorX, sill + 0.9, 0.7); G.add(glow);

  G.userData = { doorX, stairEnd: new V3(doorX, 0, z0 + run) };
  return G;
}

/* ------------------------------------------------------------------ GT (vintage Italian GT, no badge). Model faces +x. */
export function buildCar(env) {
  const G = new THREE.Group();
  const rosso = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0.62, 0.03, 0.025), roughness: 0.32, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.04, envMap: env, envMapIntensity: 1.35 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0a0d12, roughness: 0.02, metalness: 0.1, envMap: env, envMapIntensity: 1.6, clearcoat: 1, transparent: true, opacity: 0.88 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.06, metalness: 1, envMap: env, envMapIntensity: 1.4 });
  const black = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.5 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x0d0d0d, roughness: 0.9 });
  const tan = new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.7 });

  const XF = 1.28, XR = -1.24, WR = 0.33;
  const htAt = x => {
    // beltline / hood / deck profile
    let h = 0.86;
    if (x > 0.4) h = lerp(0.9, 0.56, Math.pow(sstep(0.4, 2.22, x), 1.35));
    else h = lerp(0.9, 0.95, sstep(0.4, -0.9, x));
    if (x < -1.5) h -= (x + 1.5) * -0.1;
    return h;
  };
  const hbAt = x => {
    let b = 0.2 + (x > 1.9 ? (x - 1.9) * 0.35 : 0) + (x < -1.95 ? (-1.95 - x) * 0.5 : 0);
    for (const xw of [XF, XR]) { const d = Math.abs(x - xw); if (d < 0.43) b = Math.max(b, WR + Math.sqrt(0.43 * 0.43 - d * d) * 0.92 - 0.02); }
    return b;
  };
  const wAt = x => {
    let w = 0.8;
    w += 0.06 * Math.exp(-((x - XF) ** 2) / 0.18) + 0.1 * Math.exp(-((x - XR) ** 2) / 0.22);
    if (x > 1.75) w *= Math.sqrt(Math.max(0.02, 1 - Math.pow((x - 1.75) / 0.5, 2)));
    if (x < -1.85) w *= Math.sqrt(Math.max(0.02, 1 - Math.pow((x + 1.85) / 0.42, 2)));
    return w;
  };
  const bulge = x => 0.06 * Math.exp(-((x - XF) ** 2) / 0.25) + 0.07 * Math.exp(-((x - XR) ** 2) / 0.3);
  const se = (c, n) => Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
  const rings = [], NS = 120, NR = 72;
  for (let i = 0; i <= NS; i++) {
    const x = lerp(-2.27, 2.27, i / NS);
    const ht = htAt(x), hb = hbAt(x), w = wAt(x), mid = (ht + hb) / 2, half = Math.max(0.01, (ht - hb) / 2);
    const ring = [];
    for (let j = 0; j < NR; j++) {
      const a = j / NR * Math.PI * 2;           // 0 = +z side, π/2 = top
      const s = Math.sin(a), c = Math.cos(a);
      const up = s > 0;
      let z = w * se(c, up ? 2.6 : 4.2) * (up ? 1 - 0.1 * s : 1);
      let y = mid + half * se(s, up ? 2.4 : 6);
      if (up) y += bulge(x) * Math.pow(Math.abs(se(c, 2.6)), 3) - bulge(x) * 0.4;
      ring.push(new V3(x, y, z));
    }
    rings.push(ring);
  }
  const body = new THREE.Mesh(loft(rings, { flip: true }), rosso); body.castShadow = body.receiveShadow = true; G.add(body);

  // greenhouse (glass) + painted roof via geometry groups
  const cab = [], CN = 50, CR = 48;
  const roof = x => {
    if (x > 0.52) return 0.9;
    if (x > -0.05) return lerp(0.9, 1.21, sstep(0.52, -0.05, x));
    if (x > -0.55) return 1.21 - (x + 0.05) * -0.02;
    return lerp(1.2, htAt(x) + 0.005, sstep(-0.55, -1.9, x) ** 0.85);
  };
  for (let i = 0; i <= CN; i++) {
    const x = lerp(0.56, -1.92, i / CN), base = htAt(x) - 0.02, top = roof(x);
    const wb = wAt(x) * 0.92, wt = lerp(wb, 0.55, sstep(0.5, 0, x) * sstep(-1.9, -0.5, x) + 0.0);
    const ring = [];
    for (let j = 0; j < CR; j++) {
      const a = j / CR * Math.PI; // half ring (top), base→top→base
      const k = (1 - Math.cos(a)) / 2;   // 0 → 1 across
      const s = Math.sin(a);
      const z = lerp(wb, -wb, k) * (1 - 0.0) + 0;
      const zz = z * lerp(1, wt / wb, Math.pow(s, 1.5));
      ring.push(new V3(x, base + (top - base) * Math.pow(s, 0.55), zz));
    }
    ring.push(new V3(x, base - 0.01, -wb)); ring.push(new V3(x, base - 0.01, wb));
    cab.push(ring);
  }
  const cg = loft(cab, { flip: true, groups: (i, j) => { const x = lerp(0.56, -1.92, i / CN); const a = j / CR; return (x < -0.07 && x > -0.6 && a > 0.28 && a < 0.72) || (x < -0.6 && (a > 0.3 && a < 0.7)) || (a > 0.98); } });
  const cabin = new THREE.Mesh(cg, [glass, rosso]); cabin.castShadow = true; G.add(cabin);
  // interior silhouette (seats) — empty
  for (const z of [0.33, -0.33]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.44), tan); seat.position.set(-0.55, 0.7, z); seat.rotation.z = 0.25; G.add(seat);
  }
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.018, 8, 32), black); wheelRim.position.set(0.15, 0.95, 0.33); wheelRim.rotation.y = Math.PI / 2; wheelRim.rotation.x = 0.4; G.add(wheelRim);

  // wire wheels
  const wheels = [];
  const spokeG = new THREE.CylinderGeometry(0.0045, 0.0045, 0.26, 4);
  const mkWheel = () => {
    const w = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.078, 16, 48), rubber); tire.scale.z = 1.25; w.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.16, 40, 1, true), chrome); rim.rotation.x = Math.PI / 2; w.add(rim);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.012, 8, 40), chrome); lip.position.z = 0.08; w.add(lip);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.16, 16), chrome); hub.rotation.x = Math.PI / 2; hub.position.z = 0.03; w.add(hub);
    for (let k = 0; k < 3; k++) { const ear = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.022, 0.02), chrome); ear.position.z = 0.115; ear.rotation.z = k * Math.PI / 3 * 2 / 2 * 2; w.add(ear); }
    const parts = [], o3 = new THREE.Object3D();
    for (let k = 0; k < 48; k++) {
      const a = k / 48 * Math.PI * 2;
      const zoff = (k % 2 ? 0.05 : -0.04);
      o3.position.set(Math.cos(a) * 0.11, Math.sin(a) * 0.11, zoff * 0.5);
      o3.rotation.set((k % 2 ? 0.35 : -0.35), 0, a - Math.PI / 2 + (k % 3 - 1) * 0.18);
      o3.updateMatrix(); parts.push({ geo: spokeG, mat: o3.matrix.clone() });
    }
    w.add(new THREE.Mesh(merge(parts), chrome));
    w.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return w;
  };
  for (const [x, z] of [[XF, 0.73], [XF, -0.73], [XR, 0.76], [XR, -0.76]]) {
    const w = mkWheel(); w.position.set(x, WR, z); if (z < 0) w.rotation.y = Math.PI; G.add(w); wheels.push(w);
  }
  // nose: oval grille + covered headlamps + bumperettes
  const grille = new THREE.Mesh(new THREE.CircleGeometry(0.2, 40), black); grille.scale.set(1, 0.55, 1); grille.position.set(2.255, 0.42, 0); grille.rotation.y = Math.PI / 2; G.add(grille);
  const gr = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.012, 8, 48), chrome); gr.scale.set(1, 0.55, 1); gr.position.set(2.258, 0.42, 0); gr.rotation.y = Math.PI / 2; G.add(gr);
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfff3d8, emissive: 0xffe2a8, emissiveIntensity: 3.2, roughness: 0.2 });
  const heads = [];
  for (const z of [0.47, -0.47]) {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.09, 24, 16, 0, Math.PI), headMat); hl.position.set(2.0, 0.6, z); hl.rotation.y = Math.PI / 2; G.add(hl); heads.push(hl);
    const cover = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 16, 0, Math.PI), glass); cover.scale.set(1.6, 1, 1); cover.position.set(2.02, 0.6, z); cover.rotation.y = Math.PI / 2; G.add(cover);
    const bump = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.32, 6, 12), chrome); bump.rotation.x = Math.PI / 2; bump.position.set(2.2, 0.3, z * 0.95); G.add(bump);
    const tl = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 20), new THREE.MeshStandardMaterial({ color: 0x550000, emissive: 0xff2010, emissiveIntensity: 2.2 })); tl.rotation.z = Math.PI / 2; tl.position.set(-2.27, 0.62, z * 0.9); G.add(tl);
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 12), chrome); ex.rotation.z = Math.PI / 2; ex.position.set(-2.25, 0.2, z * 0.6); G.add(ex);
  }
  // side vents
  for (const z of [0.86, -0.86]) for (let k = 0; k < 3; k++) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, 0.01), black); v.position.set(0.72 - k * 0.0, 0.62 - k * 0.05, z * (z > 0 ? 1.0 : 1.0)); G.add(v); }
  // mirror
  const mir = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), chrome); mir.scale.set(1.4, 0.8, 1); mir.position.set(0.7, 0.98, 0.72); G.add(mir);
  // headlight beams (additive cones, cheap volumetric)
  const beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uI: { value: 1 } },
    vertexShader: 'varying float vY; varying vec3 vN, vV; void main(){ vY = uv.y; vec4 w = modelViewMatrix*vec4(position,1.); vV = normalize(-w.xyz); vN = normalize(normalMatrix*normal); gl_Position = projectionMatrix*w; }',
    fragmentShader: 'uniform float uI; varying float vY; varying vec3 vN, vV; void main(){ float f = pow(abs(dot(vN, vV)), 1.6); float a = (1.-vY)*(1.-vY) * f * .06 * uI; gl_FragColor = vec4(vec3(1.,.86,.62)*a, 1.); }' });
  const beams = [];
  for (const z of [0.47, -0.47]) {
    const cg2 = new THREE.ConeGeometry(1.6, 9, 32, 1, true); cg2.translate(0, -4.5, 0); cg2.rotateZ(Math.PI / 2 + 0.05);
    const b = new THREE.Mesh(cg2, beamMat); b.position.set(2.05, 0.6, z); G.add(b); beams.push(b);
  }
  G.userData = { wheels, heads, beamMat, R: 0.333 };
  return G;
}

/* ------------------------------------------------------------------ palm tree */
export function buildPalm(seed = 1) {
  let s = seed * 9301 + 49297; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const G = new THREE.Group();
  const H = 7 + rnd() * 5, lean = (rnd() - 0.5) * 1.6;
  const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new V3(Math.sin(t * 1.4) * lean, t * H, Math.cos(t * 2) * lean * 0.3)); }
  const curve = new THREE.CatmullRomCurve3(pts);
  const trunkTex = canvasTex(64, 512, (g, W, Hh) => { g.fillStyle = '#4a3a2b'; g.fillRect(0, 0, W, Hh); for (let y = 0; y < Hh; y += 14) { g.fillStyle = 'rgba(20,14,8,.55)'; g.fillRect(0, y, W, 4); g.fillStyle = 'rgba(160,130,95,.25)'; g.fillRect(0, y + 5, W, 3); } });
  trunkTex.wrapS = trunkTex.wrapT = THREE.RepeatWrapping; trunkTex.repeat.set(1, 3);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.2, 10), new THREE.MeshStandardMaterial({ map: trunkTex, roughness: 0.95 }));
  trunk.castShadow = true; G.add(trunk);
  const top = curve.getPoint(1);
  const fpos = [], fidx = [];
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f4a1c, roughness: 0.8, side: THREE.DoubleSide });
  const NF = 14;
  for (let f = 0; f < NF; f++) {
    const az = f / NF * Math.PI * 2 + rnd() * 0.3, len = 3.2 + rnd() * 1.4, droop = 0.6 + rnd() * 0.6;
    const dir = new V3(Math.cos(az), 0, Math.sin(az)), side = new V3(-dir.z, 0, dir.x);
    const base = fpos.length / 3;
    const segs = 16;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = top.clone().addScaledVector(dir, t * len); p.y += Math.sin(t * Math.PI * 0.55) * 0.9 - t * t * droop * len * 0.55;
      const w = Math.sin(t * Math.PI) * 0.75 * (1 - t * 0.3);
      const sag = w * 0.35;
      const a = p.clone().addScaledVector(side, w); a.y -= sag; const b = p.clone().addScaledVector(side, -w); b.y -= sag;
      fpos.push(a.x, a.y, a.z, p.x, p.y, p.z, b.x, b.y, b.z);
      if (i < segs) { const k = base + i * 3; fidx.push(k, k + 1, k + 3, k + 1, k + 4, k + 3, k + 1, k + 2, k + 4, k + 2, k + 5, k + 4); }
    }
  }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fpos, 3)); fg.setIndex(fidx); fg.computeVertexNormals();
  const fronds = new THREE.Mesh(fg, leafMat); fronds.castShadow = true; G.add(fronds);
  G.userData.fronds = fronds;
  return G;
}

export { canvasTex, sstep, lerp };
