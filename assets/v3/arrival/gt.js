/* EXUP · Arrival — loads the GT model (Ferrari 288 GTO by "Randomness", CC-BY-4.0, badges removed),
   bakes it into car space (nose → +x, metres), splits the four wheels off so they can turn,
   and upgrades its materials (clear-coated rosso, real glass, chrome). */
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/jsm/libs/meshopt_decoder.module.js';

const LENGTH = 4.29;          // metres
// wheel centres in the model's glTF space (after its root node rotation): x side, y up, z = -length axis
const WHEELS_RAW = [{ z: -28.62 }, { z: -19.78 }];
const WY = 1.08, WR = 1.135, XL = 17.65, XR = 21.3;

function toFloat(geo) {
  for (const k of ['position', 'normal', 'uv']) {
    const a = geo.attributes[k]; if (!a) continue;
    if (a.array instanceof Float32Array && !a.normalized && !a.isInterleavedBufferAttribute) continue;
    const n = a.count, s = a.itemSize, out = new Float32Array(n * s);
    for (let i = 0; i < n; i++) { out[i * s] = a.getX(i); if (s > 1) out[i * s + 1] = a.getY(i); if (s > 2) out[i * s + 2] = a.getZ(i); }
    geo.setAttribute(k, new THREE.BufferAttribute(out, s));
  }
  return geo;
}

function extract(geo, tris) {
  // build a compact geometry from a list of triangle indices
  const idx = geo.index ? geo.index.array : null;
  const map = new Map(), P = [], N = [], U = [], I = [];
  const pa = geo.attributes.position.array, na = geo.attributes.normal ? geo.attributes.normal.array : null, ua = geo.attributes.uv ? geo.attributes.uv.array : null;
  for (const t of tris) for (let c = 0; c < 3; c++) {
    const v = idx ? idx[t * 3 + c] : t * 3 + c;
    let m = map.get(v);
    if (m === undefined) {
      m = P.length / 3; map.set(v, m);
      P.push(pa[v * 3], pa[v * 3 + 1], pa[v * 3 + 2]);
      if (na) N.push(na[v * 3], na[v * 3 + 1], na[v * 3 + 2]);
      if (ua) U.push(ua[v * 2], ua[v * 2 + 1]);
    }
    I.push(m);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  if (na) g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  if (ua) g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  if (!na) g.computeVertexNormals();
  return g;
}

export async function loadGT(url, env) {
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(url);
  const src = gltf.scene; src.updateMatrixWorld(true);

  // materials
  const rosso = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0.6, 0.018, 0.012), roughness: 0.3, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.03, envMap: env, envMapIntensity: 1.4 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x07090c, roughness: 0.02, metalness: 0.2, envMap: env, envMapIntensity: 1.7, transparent: true, opacity: 0.86, clearcoat: 1, depthWrite: false });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xd8dadd, roughness: 0.14, metalness: 1, envMap: env, envMapIntensity: 1.3 });
  const upgrade = m => {
    const n = (m.name || '').toLowerCase();
    if (/windshield|doorglass/.test(n)) return glass;
    const c = m.color;
    if (c && c.r > 0.3 && c.g < 0.05 && c.b < 0.05 && !m.map) return rosso;           // body paint
    if (/fender/.test(n)) return chrome;                                               // wheels / rims
    const out = m.clone();
    out.envMap = env; out.envMapIntensity = 1;
    if (/body0121|steer008|steer011/.test(n)) { out.roughness = 0.55; out.metalness = 0; }     // black trims / tyres
    if (/headlightframer0011/.test(n)) { out.metalness = 1; out.roughness = 0.25; }
    if (out.map && out.transparent) { out.depthWrite = false; out.polygonOffset = true; out.polygonOffsetFactor = -1; }
    return out;
  };

  // bake everything into glTF-root space, then classify triangles
  const parts = []; // {geo, mat}
  const wheelTris = [[], [], [], []].map(() => []);
  src.traverse(o => {
    if (!o.isMesh) return;
    const geo = toFloat(o.geometry.clone());
    geo.applyMatrix4(o.matrixWorld);
    const srcMat = Array.isArray(o.material) ? o.material[0] : o.material;
    const isDecal = /doorr0041/i.test(srcMat.name || '');   // badge decals live here: drop the nose & tail ones
    const mat = upgrade(srcMat);
    const pa = geo.attributes.position.array, idx = geo.index ? geo.index.array : null;
    const triCount = idx ? idx.length / 3 : pa.length / 9;
    const body = [], wh = [[], [], [], []];
    for (let t = 0; t < triCount; t++) {
      let cx = 0, cy = 0, cz = 0;
      for (let c = 0; c < 3; c++) { const v = idx ? idx[t * 3 + c] : t * 3 + c; cx += pa[v * 3]; cy += pa[v * 3 + 1]; cz += pa[v * 3 + 2]; }
      cx /= 3; cy /= 3; cz /= 3;
      if (isDecal && (cz < -31.0 || cz > -17.7)) continue;
      // nose emblem (small chrome triangles centred on the grille panel): drop it
      if (cz < -31.4 && Math.abs(cx - 19.47) < 0.55 && cy > 0.8 && cy < 2.3) {
        const v0 = idx ? idx[t * 3] : t * 3, v1 = idx ? idx[t * 3 + 1] : t * 3 + 1, v2 = idx ? idx[t * 3 + 2] : t * 3 + 2;
        const ax = pa[v1 * 3] - pa[v0 * 3], ay = pa[v1 * 3 + 1] - pa[v0 * 3 + 1], az = pa[v1 * 3 + 2] - pa[v0 * 3 + 2];
        const bx = pa[v2 * 3] - pa[v0 * 3], by = pa[v2 * 3 + 1] - pa[v0 * 3 + 1], bz = pa[v2 * 3 + 2] - pa[v0 * 3 + 2];
        const area = Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) / 2;
        if (area < 0.006) continue;
      }
      let w = -1;
      if (cx < XL || cx > XR) for (let k = 0; k < 2; k++) {
        const dz = cz - WHEELS_RAW[k].z, dy = cy - WY;
        if (dz * dz + dy * dy < WR * WR) { w = k * 2 + (cx < XL ? 0 : 1); break; }
      }
      (w < 0 ? body : wh[w]).push(t);
    }
    if (body.length) parts.push({ geo: extract(geo, body), mat, wheel: -1 });
    wh.forEach((l, k) => { if (l.length) parts.push({ geo: extract(geo, l), mat, wheel: k }); });
    void wheelTris;
  });

  // normalise: centre, scale to real length, nose → +x
  const box = new THREE.Box3();
  parts.forEach(p => { p.geo.computeBoundingBox(); box.union(p.geo.boundingBox); });
  const size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  const s = LENGTH / size.z;
  const T = new THREE.Matrix4().makeRotationY(-Math.PI / 2)
    .multiply(new THREE.Matrix4().makeScale(s, s, s))
    .multiply(new THREE.Matrix4().makeTranslation(-ctr.x, -box.min.y, -ctr.z));

  const car = new THREE.Group();
  const wheelCentres = [];
  for (let k = 0; k < 4; k++) {
    const raw = new THREE.Vector3(k % 2 ? (XR + 22.76) / 2 : (XL + 16.2) / 2, WY, WHEELS_RAW[k >> 1].z);
    wheelCentres.push(raw.applyMatrix4(T));
  }
  const wheels = wheelCentres.map(c => { const g = new THREE.Group(); g.position.copy(c); car.add(g); return g; });
  for (const p of parts) {
    p.geo.applyMatrix4(T);
    let parent = car;
    if (p.wheel >= 0) { const c = wheelCentres[p.wheel]; p.geo.translate(-c.x, -c.y, -c.z); parent = wheels[p.wheel]; }
    const m = new THREE.Mesh(p.geo, p.mat);
    m.castShadow = !p.mat.transparent; m.receiveShadow = true;
    parent.add(m);
  }

  // headlight beams (cheap volumetric cones)
  const beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uI: { value: 1 } },
    vertexShader: 'varying float vY; varying vec3 vN, vV; void main(){ vY = uv.y; vec4 w = modelViewMatrix*vec4(position,1.); vV = normalize(-w.xyz); vN = normalize(normalMatrix*normal); gl_Position = projectionMatrix*w; }',
    fragmentShader: 'uniform float uI; varying float vY; varying vec3 vN, vV; void main(){ float f = pow(abs(dot(vN, vV)), 1.6); float a = (1.-vY)*(1.-vY) * f * .05 * uI; gl_FragColor = vec4(vec3(1.,.86,.62)*a, 1.); }' });
  const half = size.x * s / 2;
  for (const z of [half * 0.62, -half * 0.62]) {
    const cg = new THREE.ConeGeometry(1.5, 9, 32, 1, true); cg.translate(0, -4.5, 0); cg.rotateZ(Math.PI / 2 + 0.05);
    const b = new THREE.Mesh(cg, beamMat); b.position.set(LENGTH / 2 - 0.15, 0.52, z); car.add(b);
    const lamp = new THREE.PointLight(0xffd9a0, 4, 12, 2); lamp.position.set(LENGTH / 2 + 0.3, 0.55, z); car.add(lamp);
  }
  car.userData = { wheels, beamMat, R: wheelCentres[0].y, model: true };
  return car;
}
