// Reusable procedural set-dressing: buildings, towers, Lingnan halls, lamps with volumetric cones, trees, vehicles,
// containers, machines, conveyors, signage, flags, jets, hangars, fences... all merged into world batches.
import * as THREE from '../vendor/three.module.min.js';
import { mat, emissive, paint, misc, textTex, rng } from './tex.js';
import { boxGeometry, hipRoof, cylGeo, scaleUV } from './world.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(1, 1, 1), _p = new THREE.Vector3();
export const R = rng(2027);

function M4(x, y, z, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e); _p.set(x, y, z); _s.set(sx, sy, sz); return _m.compose(_p, _q, _s);
}
// local offset rotated by ry around (x,z)
function rot(x, z, ry, lx, lz) { const c = Math.cos(ry), s = Math.sin(ry); return [x + lx * c + lz * s, z - lx * s + lz * c]; }

export function plane(W, x0, z0, x1, z1, key, y = 0, o = {}) {
  const m = typeof key === 'string' ? mat(key) : key; const t = m.userData.tile || [4, 4];
  const w = x1 - x0, d = z1 - z0;
  const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2);
  const uv = g.attributes.uv; const p = g.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + x0 + w / 2) / t[0], -(p.getZ(i) + z0 + d / 2) / t[0]);
  W.addGeo(g, M4((x0 + x1) / 2, y, (z0 + z1) / 2), m, { cast: false, ...o });
}

// Paint markings (polygon offset to avoid z-fighting)
const markMats = {};
function markMat(color) { if (!markMats[color]) { const m = paint(color, 0.7).clone(); m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; m.userData.shared = true; markMats[color] = m; } return markMats[color]; }
export function mark(W, x, z, w, d, color = 0xeeeeee, ry = 0) {
  const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2);
  W.addGeo(g, M4(x, 0.012, z, ry), markMat(color), { cast: false });
}
export function dashes(W, x0, z0, x1, z1, color = 0xeeeeee, dash = 3, gap = 4, width = 0.15) {
  const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0), n = Math.floor(L / (dash + gap));
  for (let i = 0; i < n; i++) { const t = (i * (dash + gap) + dash / 2) / L; mark(W, x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, width, dash, color, ry); }
}

export function building(W, x, z, w, d, h, facade, o = {}) {
  const ry = o.rot || 0;
  W.addBox(x, 0, z, w, h, d, mat(facade), { rot: ry, uOff: o.uOff ?? Math.floor(R() * 4) * 3, surface: 'hard' });
  W.addBox(x, h, z, w, 0.2, d, mat(o.roof || 'concreteDark'), { rot: ry, collide: false });
  if (!o.noParapet) {
    const pm = mat(o.parapet || 'concreteDark');
    for (const [lx, lz, pw, pd] of [[0, d / 2 - 0.15, w, 0.3], [0, -d / 2 + 0.15, w, 0.3], [w / 2 - 0.15, 0, 0.3, d], [-w / 2 + 0.15, 0, 0.3, d]]) {
      const [px, pz] = rot(x, z, ry, lx, lz); W.addBox(px, h, pz, pw, 0.9, pd, pm, { rot: ry, collide: false });
    }
  }
  if (o.rooftop !== false) {
    const n = Math.floor(w * d / 180) + 1;
    for (let i = 0; i < Math.min(n, 6); i++) {
      const lx = (R() - 0.5) * (w - 4), lz = (R() - 0.5) * (d - 4); const [px, pz] = rot(x, z, ry, lx, lz);
      W.addBox(px, h + 0.2, pz, 1.5 + R() * 3, 1 + R() * 2, 1.5 + R() * 3, mat(R() < 0.5 ? 'metal' : 'panel'), { rot: ry, collide: false });
    }
  }
  if (o.base) { // ground floor band (shops / lobby)
    W.addBox(x, 0, z, w + 0.3, o.base.h || 4.5, d + 0.3, mat(o.base.mat || 'glass'), { rot: ry, collide: false });
    W.addBox(x, o.base.h || 4.5, z, w + 0.8, 0.4, d + 0.8, mat('concreteDark'), { rot: ry, collide: false });
  }
}

export function tower(W, x, z, w, d, h, o = {}) {
  building(W, x, z, w, d, h, o.facade || 'facadeOffice', { ...o, rooftop: false, noParapet: true, roof: 'metalDark' });
  // setbacks + crown
  const c = o.crown ?? 0x66ccff;
  W.addBox(x, h, z, w * 0.8, h * 0.06, d * 0.8, mat(o.facade || 'facadeOffice'), { collide: false });
  W.addBox(x, h + h * 0.06, z, w * 0.82, 0.5, d * 0.82, emissive(c, 4), { collide: false });
  W.addBox(x, h * 0.5, z, w + 0.2, 0.35, d + 0.2, emissive(c, 2.5), { collide: false });
  if (o.spire) { W.addGeo(cylGeo(0.15, 0.6, o.spire, 6), M4(x, h + h * 0.06, z), mat('metal'), {}); W.addBox(x, h + h * 0.06 + o.spire, z, 0.5, 0.5, 0.5, emissive(0xff2020, 8), { collide: false }); }
}

// Lingnan red-brick hall with green glazed hip roof (中大康乐园风格)
export function lingnanHall(W, x, z, w, d, h, o = {}) {
  const ry = o.rot || 0;
  W.addBox(x, 0, z, w + 0.6, 0.6, d + 0.6, mat('concrete'), { rot: ry });
  W.addBox(x, 0.6, z, w, h - 0.6, d, mat('facadeLingnan'), { rot: ry });
  W.addBox(x, h, z, w + 0.5, 0.45, d + 0.5, mat('plaster'), { rot: ry, collide: false });
  const rh = o.roofH ?? Math.min(w, d) * 0.32;
  const g = hipRoof(w + 1.8, d + 1.8, rh, 1.6);
  W.addGeo(g, M4(x, h + 0.45, z, ry), mat('roofGreen'), {});
  if (o.porch) { // white column portico at front (-z local)
    const pw = o.porch.w || w * 0.5, pd = 3;
    const [px, pz] = rot(x, z, ry, 0, d / 2 + pd / 2);
    W.addBox(px, 0, pz, pw + 1, 0.6, pd + 1, mat('concrete'), { rot: ry });
    const n = o.porch.n || 4;
    for (let i = 0; i < n; i++) { const lx = -pw / 2 + 0.4 + i * (pw - 0.8) / (n - 1); const [cx, cz] = rot(x, z, ry, lx, d / 2 + pd - 0.4); W.addGeo(cylGeo(0.28, 0.32, h * 0.62 - 0.6, 14, 2), M4(cx, 0.6, cz), mat('whitePaint'), {}); W.addCollider(cx - 0.3, 0, cz - 0.3, cx + 0.3, h * 0.62, cz + 0.3); }
    W.addBox(px, h * 0.62, pz, pw + 0.6, 0.6, pd + 0.4, mat('plaster'), { rot: ry, collide: false });
    W.addGeo(hipRoof(pw + 1.4, pd + 1.2, 1.6, 1.6), M4(px, h * 0.62 + 0.6, pz, ry), mat('roofGreen'), {});
  }
}

export function pavilion(W, x, z, s = 1, o = {}) {
  W.addBox(x, 0, z, 7 * s, 0.6, 7 * s, mat('concrete'));
  for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const cx = x + dx * 2.6 * s, cz = z + dz * 2.6 * s;
    W.addGeo(cylGeo(0.2 * s, 0.22 * s, 3.2 * s, 12), M4(cx, 0.6, cz), mat('plasterRed'), {}); W.addCollider(cx - 0.22, 0, cz - 0.22, cx + 0.22, 3.8 * s, cz + 0.22);
  }
  W.addBox(x, 3.8 * s, z, 6.4 * s, 0.4 * s, 6.4 * s, mat('plasterRed'), { collide: false });
  W.addGeo(hipRoof(8 * s, 8 * s, 2.6 * s, 1.4), M4(x, 4.2 * s, z), mat('roofGreen'), {});
  W.addGeo(cylGeo(0.05, 0.2, 0.9 * s, 8), M4(x, 4.2 * s + 2.5 * s, z), mat('yellowPaint'), {});
}

// --- light cones (fake volumetrics) ---
const coneMats = {};
function coneMat(color, i) {
  const k = color + ':' + i;
  if (!coneMats[k]) {
    coneMats[k] = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uC: { value: new THREE.Color(color).multiplyScalar(i) } },
      vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position,1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `uniform vec3 uC; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ float e = pow(abs(dot(normalize(vN), normalize(vV))), 2.0); float f = pow(vUv.y, 2.2); gl_FragColor = vec4(uC * e * f, 1.0); }`,
    });
    coneMats[k].userData.shared = true;
  }
  return coneMats[k];
}
export function lightCone(W, x, y, z, r, h, color = 0xffc070, i = 0.08) {
  const g = new THREE.CylinderGeometry(0.15, r, h, 16, 1, true); g.translate(0, -h / 2, 0);
  W.addGeo(g, M4(x, y, z), coneMat(color, i), { cast: false, receive: false });
}

export function lamp(W, x, z, o = {}) {
  const h = o.h ?? 7, ry = o.rot ?? 0, color = o.color ?? 0xffb35c, arm = o.arm ?? 1.6;
  W.addGeo(cylGeo(0.07, 0.11, h, 8, 2), M4(x, 0, z), mat('metalDark'), {});
  W.addCollider(x - 0.12, 0, z - 0.12, x + 0.12, h, z + 0.12, { surface: 'metal' });
  const [hx, hz] = rot(x, z, ry, 0, -arm);
  W.addBox((x + hx) / 2, h - 0.1, (z + hz) / 2, 0.08, 0.08, arm, mat('metalDark'), { rot: ry, collide: false });
  W.addBox(hx, h - 0.25, hz, 0.35, 0.18, 0.7, mat('metalDark'), { rot: ry, collide: false });
  W.addBox(hx, h - 0.3, hz, 0.28, 0.06, 0.6, emissive(color, o.i ?? 8, 0x222222), { rot: ry, collide: false });
  if (o.cone !== false) lightCone(W, hx, h - 0.3, hz, o.coneR ?? 2.6, h - 0.3, color, o.coneI ?? 0.06);
  return [hx, h - 0.4, hz];
}

export function ceilingLight(W, x, y, z, len = 3, color = 0xdfeeff, ry = 0, cone = true) {
  W.addBox(x, y, z, 0.25, 0.08, len, emissive(color, 6, 0x333333), { rot: ry, collide: false, cast: false });
  if (cone) lightCone(W, x, y, z, 2.2, Math.min(y, 6), color, 0.025);
}

// --- trees ---
const leafCardMat = () => { const m = new THREE.MeshStandardMaterial({ map: misc('leafCard'), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.82, color: 0xb6cca4 }); m.userData.shared = true; return m; };
let _leafCard, _frondMat, _grassMat;
function blob(r, detail = 2, k = 0.22, sy = 0.8) {
  const g = new THREE.IcosahedronGeometry(r, detail); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const h = Math.sin(x * 2.4 + z * 1.7) * Math.cos(y * 2.1 + x * 0.8) * 0.55 + Math.sin(z * 3.1 - y * 1.9) * 0.25;
    const n = 1 + (h + (R() - 0.5) * 0.2) * k;
    p.setXYZ(i, x * n, y * n * sy, z * n);
  }
  g.computeVertexNormals(); return g;
}
export function tree(W, x, z, type = 'banyan', s = 1) {
  _leafCard ||= leafCardMat();
  if (type === 'palm') {
    const h = (9 + R() * 4) * s;
    W.addGeo(cylGeo(0.24 * s, 0.35 * s, h, 14, 1.5), M4(x, 0, z), mat('barkLight'), {});
    W.addGeo(cylGeo(0.36 * s, 0.3 * s, 1.6 * s, 12, 1.5), M4(x, h - 0.4, z), paint(0x526e34, 0.82), {});
    W.addCollider(x - 0.3, 0, z - 0.3, x + 0.3, h, z + 0.3, { surface: 'wood' });
    _frondMat ||= (() => { const m = new THREE.MeshStandardMaterial({ map: misc('frond'), alphaTest: 0.38, side: THREE.DoubleSide, roughness: 0.78 }); m.userData.shared = true; return m; })();
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2 + R() * 0.28, droop = 0.38 + R() * 0.68;
      const g = new THREE.PlaneGeometry(2.2 * s, 4.3 * s, 2, 6); g.translate(0, 2.15 * s, 0);
      const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const yy = p.getY(k) / (4.3 * s); p.setZ(k, -yy * yy * 2.25 * s * droop); }
      g.computeVertexNormals();
      W.addGeo(g, M4(x, h + 1, z, a, -Math.PI / 2 + 0.92 - droop * 0.38), _frondMat, {});
    }
    return;
  }
  if (type === 'poplar' || type === 'camphor') {
    const h = (type === 'poplar' ? 7 : 4.2) * s;
    const barkMat = mat(type === 'poplar' ? 'barkLight' : 'bark');
    W.addGeo(cylGeo(0.16 * s, 0.26 * s, h, 12, 1.5), M4(x, 0, z), barkMat, {});
    W.addCollider(x - 0.25, 0, z - 0.25, x + 0.25, h, z + 0.25, { surface: 'wood' });
    if (type === 'camphor') {
      for (let b = 0; b < 3; b++) {
        const ba = b * 2.1 + R() * 0.5;
        W.addGeo(cylGeo(0.08 * s, 0.14 * s, 2.1 * s, 8, 1.5), M4(x, h * 0.72, z, ba, 0, 0.72), barkMat, {});
      }
    }
    const n = type === 'poplar' ? 5 : 6;
    for (let i = 0; i < n; i++) {
      const r = (type === 'poplar' ? 1.35 : 2.15) * s * (0.82 + R() * 0.36);
      const yy = type === 'poplar' ? h * 0.52 + i * 1.45 * s : h + (R() - 0.25) * 1.5 * s;
      const ox = type === 'poplar' ? (R() - .5) * 0.55 : (R() - .5) * 2.9 * s, oz = type === 'poplar' ? (R() - .5) * 0.55 : (R() - .5) * 2.9 * s;
      W.addGeo(blob(r, 2, 0.2, type === 'poplar' ? 1.28 : 0.74), M4(x + ox, yy, z + oz), mat(R() < 0.5 ? 'leaf' : 'leafLight'), {});
      for (let k = 0; k < 4; k++) { const g = new THREE.PlaneGeometry(r * 2.15, r * 2.05); W.addGeo(g, M4(x + ox, yy, z + oz, R() * 3.14, (R() - .5) * 1.05), _leafCard, {}); }
    }
    return;
  }
  if (type === 'bush') {
    W.addGeo(blob(0.95 * s, 2, 0.22, 0.58), M4(x, 0.42 * s, z), mat('leaf'), {});
    W.addGeo(blob(0.72 * s, 2, 0.22, 0.62), M4(x + (R() - 0.5) * 0.5 * s, 0.38 * s, z + (R() - 0.5) * 0.5 * s), mat('leafLight'), {});
    for (let k = 0; k < 3; k++) { const g = new THREE.PlaneGeometry(1.8 * s, 1.35 * s); W.addGeo(g, M4(x, 0.5 * s, z, k * 1.05 + R() * 0.4, (R() - 0.5) * 0.5), _leafCard, { cast: false }); }
    return;
  }
  // banyan: thick trunk, multiple canopy masses, aerial roots
  const h = 3.5 * s;
  W.addGeo(cylGeo(0.46 * s, 0.74 * s, h, 14, 2), M4(x, 0, z), mat('bark'), {});
  W.addCollider(x - 0.6 * s, 0, z - 0.6 * s, x + 0.6 * s, h, z + 0.6 * s, { surface: 'wood' });
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + R(); W.addGeo(cylGeo(0.13 * s, 0.26 * s, 3.1 * s, 10, 2), M4(x, h * 0.75, z, a, 0, 0.88), mat('bark'), {}); }
  for (let i = 0; i < 10; i++) { const a = R() * 6.28, rr = (1.5 + R() * 3) * s; W.addGeo(cylGeo(0.025, 0.045, h + 1.25 * s, 6, 2), M4(x + Math.cos(a) * rr, 0, z + Math.sin(a) * rr), mat('bark'), { cast: false }); }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.28 + R() * 0.45, rr = i === 0 ? 0 : (1.9 + R() * 2.2) * s;
    const r = (1.95 + R() * 1.15) * s, cx = x + Math.cos(a) * rr, cz = z + Math.sin(a) * rr, cy = h + 1.55 * s + R() * 1.55 * s;
    W.addGeo(blob(r, 2, 0.2, 0.62), M4(cx, cy, cz), mat(R() < 0.6 ? 'leaf' : 'leafLight'), {});
    for (let k = 0; k < 4; k++) { const g = new THREE.PlaneGeometry(r * 2.25, r * 1.65); W.addGeo(g, M4(cx, cy, cz, R() * 3.14, (R() - .5) * 0.75), _leafCard, {}); }
  }
}

export function grassField(W, x0, z0, x1, z1, n = 2000) {
  _grassMat ||= (() => { const m = new THREE.MeshStandardMaterial({ map: misc('grassCard'), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.95, color: 0xb8c890 }); m.userData.shared = true; return m; })();
  const g = new THREE.PlaneGeometry(0.6, 0.45); g.translate(0, 0.22, 0);
  const g2 = g.clone(); g2.rotateY(Math.PI / 2);
  const merged = new THREE.BufferGeometry();
  const P = [...g.attributes.position.array, ...g2.attributes.position.array], N = [...g.attributes.normal.array, ...g2.attributes.normal.array], U = [...g.attributes.uv.array, ...g2.attributes.uv.array];
  const I = [...g.index.array, ...g2.index.array.map((v) => v + 4)];
  merged.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); merged.setAttribute('normal', new THREE.Float32BufferAttribute(N.map((v, i) => (i % 3 === 1 ? 1 : 0)), 3)); merged.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); merged.setIndex(I);
  const im = new THREE.InstancedMesh(merged, _grassMat, n);
  for (let i = 0; i < n; i++) { const s = 0.7 + R() * 0.8; im.setMatrixAt(i, M4(x0 + R() * (x1 - x0), 0, z0 + R() * (z1 - z0), R() * 3, 0, 0, s, s * (0.8 + R() * 0.6), s)); }
  im.receiveShadow = true; W.addMesh(im);
}

// --- sculpted vehicles & clutter ---
function profileGeo(pts, width, bevel = 0.045, bevelSegs = 3) {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  const depth = Math.max(0.02, width - bevel * 2);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: bevelSegs, curveSegments: 8 });
  g.translate(0, 0, -depth / 2);
  // Map 2D (sx, sy) -> 3D (X = width, Y = sy, Z = -sx) so +sx faces -Z (vehicle front)
  g.rotateY(Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

let _carGeos, _busGeos;
function getCarGeos() {
  if (_carGeos) return _carGeos;
  _carGeos = {
    lower: profileGeo([
      [2.12, 0.21], [2.23, 0.34], [2.22, 0.56], [2.14, 0.72], [1.22, 0.88],
      [-1.36, 0.94], [-2.12, 0.92], [-2.23, 0.70], [-2.18, 0.28], [-1.72, 0.22], [1.65, 0.21],
    ], 1.84, 0.055, 3),
    cabin: profileGeo([
      [1.14, 0.86], [0.42, 1.40], [-0.18, 1.45], [-0.82, 1.41], [-1.62, 0.93], [-1.25, 0.86],
    ], 1.52, 0.05, 3),
    sideGlass: profileGeo([
      [0.92, 0.91], [0.35, 1.35], [-0.76, 1.36], [-1.42, 0.94],
    ], 1.55, 0.02, 2),
    windGlass: profileGeo([
      [1.17, 0.88], [0.45, 1.39], [-0.84, 1.40], [-1.65, 0.94], [-1.25, 0.88],
    ], 1.34, 0.02, 2),
    bumper: profileGeo([
      [2.15, 0.19], [2.26, 0.26], [2.25, 0.40], [1.92, 0.38], [1.90, 0.19],
    ], 1.80, 0.025, 2),
    rearBumper: profileGeo([
      [-1.85, 0.20], [-2.21, 0.23], [-2.25, 0.42], [-1.85, 0.42],
    ], 1.80, 0.025, 2),
  };
  return _carGeos;
}

function getBusGeos() {
  if (_busGeos) return _busGeos;
  _busGeos = {
    lower: profileGeo([
      [5.55, 0.30], [5.74, 0.42], [5.76, 1.48], [-5.74, 1.48], [-5.75, 0.42], [-5.52, 0.30],
    ], 2.50, 0.055, 3),
    roof: profileGeo([
      [5.48, 2.58], [5.70, 2.48], [-5.70, 2.48], [-5.54, 2.92], [5.32, 2.95],
    ], 2.48, 0.06, 3),
    glass: profileGeo([
      [5.64, 1.44], [5.52, 2.54], [-5.66, 2.54], [-5.68, 1.44],
    ], 2.47, 0.02, 2),
  };
  return _busGeos;
}

export function car(W, x, z, ry = 0, color = 0xb02020, o = {}) {
  const body = paint(color, 0.22, 0.62);
  const trim = mat('metalDark'), chrome = mat('metal'), glass = mat('glass');
  const L = o.L ?? 4.5, Wd = 1.85, sz = L / 4.5;
  const cg = getCarGeos();
  W.addGeo(cg.lower.clone(), M4(x, 0, z, ry, 0, 0, 1, 1, sz), body, {});
  W.addGeo(cg.cabin.clone(), M4(x, 0, z, ry, 0, 0, 1, 1, sz), body, {});
  W.addGeo(cg.sideGlass.clone(), M4(x, 0, z, ry, 0, 0, 1, 1, sz), glass, {});
  W.addGeo(cg.windGlass.clone(), M4(x, 0, z, ry, 0, 0, 1, 1, sz), glass, {});
  W.addGeo(cg.bumper.clone(), M4(x, 0, z, ry, 0, 0, 1, 1, sz), trim, {});
  W.addGeo(cg.rearBumper.clone(), M4(x, 0, z, ry, 0, 0, 1, 1, sz), trim, {});

  const add = (lx, ly, lz, w, h, d, m) => { const [px, pz] = rot(x, z, ry, lx, lz * sz); W.addBox(px, ly, pz, w, h, d * sz, m, { rot: ry, collide: false }); };
  // B-pillar, front radiator grille, side mirrors, door handles
  add(0, 0.94, 0.14, 1.57, 0.42, 0.10, trim);
  add(0, 0.44, -2.23, 1.02, 0.20, 0.05, trim);
  add(0, 0.54, -2.235, 0.98, 0.025, 0.05, chrome);
  add(0.96, 0.93, -0.74, 0.16, 0.10, 0.20, body);
  add(-0.96, 0.93, -0.74, 0.16, 0.10, 0.20, body);
  // Wheels: 18-seg rubber tire + recessed dark well + metallic 5-spoke alloy rim
  for (const [lx, lz] of [[0.82, 1.38], [-0.82, 1.38], [0.82, -1.38], [-0.82, -1.38]]) {
    const sgn = Math.sign(lx);
    const [px, pz] = rot(x, z, ry, lx, lz * sz);
    W.addGeo(cylGeo(0.34, 0.34, 0.24, 18).rotateZ(Math.PI / 2).translate(0.08 * sgn, 0, 0), M4(px, 0.34, pz, ry), mat('rubber'), {});
    W.addGeo(cylGeo(0.22, 0.22, 0.252, 14).rotateZ(Math.PI / 2).translate(0.082 * sgn, 0, 0), M4(px, 0.34, pz, ry), chrome, {});
    W.addGeo(cylGeo(0.08, 0.08, 0.26, 10).rotateZ(Math.PI / 2).translate(0.085 * sgn, 0, 0), M4(px, 0.34, pz, ry), trim, {});
  }
  // Headlights & full-width LED tail light bar
  const hlMat = emissive(0xf2f7ff, o.lights ? 9 : 0.7);
  const tlMat = emissive(0xff1418, o.lights ? 6.5 : 1.1);
  add(0.66, 0.58, -2.21, 0.36, 0.10, 0.05, hlMat);
  add(-0.66, 0.58, -2.21, 0.36, 0.10, 0.05, hlMat);
  add(0.64, 0.68, 2.21, 0.42, 0.10, 0.05, tlMat);
  add(-0.64, 0.68, 2.21, 0.42, 0.10, 0.05, tlMat);
  add(0, 0.71, 2.21, 0.92, 0.035, 0.04, tlMat);
  if (o.taxi) add(0, 1.46, 0.18, 0.54, 0.15, 0.22, emissive(0xffdf78, 3.2));
  const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)); const ew = (Wd * c + L * s) / 2, ed = (Wd * s + L * c) / 2;
  W.addCollider(x - ew, 0, z - ed, x + ew, 1.45, z + ed, { surface: 'metal' });
}
export function bus(W, x, z, ry = 0, color = 0x2a8a5a) {
  const bg = getBusGeos();
  const body = paint(color, 0.26, 0.45), topPaint = paint(0xe8edf2, 0.34, 0.25), trim = mat('metalDark'), chrome = mat('metal');
  W.addGeo(bg.lower.clone(), M4(x, 0, z, ry), body, {});
  W.addGeo(bg.glass.clone(), M4(x, 0, z, ry), mat('glass'), {});
  W.addGeo(bg.roof.clone(), M4(x, 0, z, ry), topPaint, {});
  const add = (lx, ly, lz, w, h, d, m) => { const [px, pz] = rot(x, z, ry, lx, lz); W.addBox(px, ly, pz, w, h, d, m, { rot: ry, collide: false }); };
  // Window mullions, AC pod on roof, LED route display, lights
  for (const lz of [-4.2, -2.1, 0, 2.1, 4.2]) add(0, 1.46, lz, 2.50, 1.06, 0.10, trim);
  add(0, 2.95, -0.4, 1.75, 0.22, 3.4, topPaint);
  add(0, 2.38, -5.68, 1.55, 0.22, 0.05, emissive(0xffa424, 3.8));
  add(0.92, 0.72, -5.75, 0.36, 0.16, 0.05, emissive(0xf4f8ff, 5));
  add(-0.92, 0.72, -5.75, 0.36, 0.16, 0.05, emissive(0xf4f8ff, 5));
  add(0.96, 0.85, 5.75, 0.30, 0.28, 0.05, emissive(0xff1818, 4));
  add(-0.96, 0.85, 5.75, 0.30, 0.28, 0.05, emissive(0xff1818, 4));
  for (const lz of [-3.8, 3.6]) for (const lx of [1.14, -1.14]) {
    const [px, pz] = rot(x, z, ry, lx, lz);
    W.addGeo(cylGeo(0.5, 0.5, 0.32, 18).rotateZ(Math.PI / 2), M4(px, 0.5, pz, ry), mat('rubber'), {});
    W.addGeo(cylGeo(0.3, 0.3, 0.34, 14).rotateZ(Math.PI / 2), M4(px, 0.5, pz, ry), chrome, {});
  }
  const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)); const ew = (2.5 * c + 11.5 * s) / 2, ed = (2.5 * s + 11.5 * c) / 2;
  W.addCollider(x - ew, 0, z - ed, x + ew, 3, z + ed, { surface: 'metal' });
}
export function container(W, x, z, ry = 0, key = 'corrBlue', y = 0) {
  const mainM = mat(key), frameM = mat('metalDark'), rodM = mat('metal'), sealM = mat('rubber');
  const add = (lx, ly, lz, w, h, d, m) => {
    const [px, pz] = rot(x, z, ry, lx, lz);
    W.addBox(px, y + ly, pz, w, h, d, m, { rot: ry, collide: false });
  };
  // Recessed core shell
  add(0, 0.08, 0, 2.30, 2.44, 5.90, mainM);
  // Real 3D vertical corrugated steel ribs along both 6m side walls (Saltline signature!)
  for (let i = 0; i < 17; i++) {
    const lz = -2.64 + i * 0.33;
    add(1.185, 0.12, lz, 0.065, 2.34, 0.17, mainM);
    add(-1.185, 0.12, lz, 0.065, 2.34, 0.17, mainM);
  }
  // Roof transverse corrugation ribs & front bulkhead ribs
  for (let i = 0; i < 13; i++) add(0, 2.52, -2.52 + i * 0.42, 2.26, 0.045, 0.22, mainM);
  for (let i = 0; i < 6; i++) add(-0.88 + i * 0.35, 0.14, -2.97, 0.18, 2.32, 0.05, mainM);
  // Heavy ISO steel perimeter frame rails & 8 corner twist-lock castings
  for (const sx of [-1.15, 1.15]) {
    add(sx, 0.0, 0, 0.14, 0.13, 5.96, frameM);
    add(sx, 2.47, 0, 0.14, 0.13, 5.96, frameM);
    for (const sz of [-2.95, 2.95]) {
      add(sx, 0.12, sz, 0.15, 2.36, 0.15, frameM);
      add(sx, 0.0, sz, 0.20, 0.20, 0.20, frameM);
      add(sx, 2.42, sz, 0.20, 0.20, 0.20, frameM);
    }
  }
  for (const sz of [-2.95, 2.95]) {
    add(0, 0.0, sz, 2.22, 0.13, 0.14, frameM);
    add(0, 2.47, sz, 2.22, 0.13, 0.14, frameM);
  }
  // Rear cargo double doors (+Z face): rubber seal, 4 chrome cam-lock bars, handles & stencil ID plate
  add(0, 0.14, 2.96, 0.05, 2.32, 0.04, sealM);
  add(0, 1.30, 2.955, 2.18, 0.04, 0.03, sealM);
  for (const lx of [-0.74, -0.32, 0.32, 0.74]) {
    const [px, pz] = rot(x, z, ry, lx, 3.01);
    W.addGeo(cylGeo(0.022, 0.022, 2.34, 8), M4(px, y + 0.13, pz, ry), rodM, {});
    add(lx + 0.06 * Math.sign(lx), 1.05, 3.03, 0.13, 0.04, 0.05, rodM);
  }
  add(0.68, 1.92, 2.98, 0.56, 0.26, 0.02, paint(0xd8dce0, 0.55));
  add(1.225, 1.88, -1.9, 0.02, 0.32, 0.85, paint(0xd8a038, 0.55));
  const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry));
  const ew = (2.44 * c + 6.06 * s) / 2, ed = (2.44 * s + 6.06 * c) / 2;
  W.addCollider(x - ew, y, z - ed, x + ew, y + 2.6, z + ed, { surface: 'metal' });
}

export function crate(W, x, z, s = 1, key = 'wood', y = 0, ry = 0) {
  const coreM = mat(key), bracketM = mat('metal'), darkM = mat('metalDark');
  const strapM = paint(0xa43e22, 0.72, 0.05), stencilM = paint(0xd8c89e, 0.65);
  const add = (lx, ly, lz, w, h, d, m) => {
    const [px, pz] = rot(x, z, ry, lx, lz);
    W.addBox(px, y + ly, pz, w, h, d, m, { rot: ry, collide: false });
  };
  let baseH = 0;
  // Ground crates sit on a real 3D Euro-pallet with runner blocks & deck slats (Saltline style!)
  if (y === 0 && s >= 0.85) {
    baseH = 0.12;
    const pw = s * 1.08;
    for (const lx of [-pw * 0.38, 0, pw * 0.38]) add(lx, 0, 0, 0.11, 0.085, pw, mat('wood'));
    for (let i = 0; i < 5; i++) add(0, 0.085, (-0.42 + i * 0.21) * pw, pw, 0.035, pw * 0.15, mat('wood'));
  }
  const ch = s - baseH * 0.45;
  // Recessed inner plank body + outer perimeter frame battens
  add(0, baseH + 0.03, 0, s * 0.92, ch - 0.06, s * 0.92, coreM);
  for (const sy of [baseH, baseH + ch - 0.08 * s]) add(0, sy, 0, s, 0.08 * s, s, coreM);
  for (const sx of [-s * 0.45, s * 0.45]) for (const sz of [-s * 0.45, s * 0.45]) {
    add(sx, baseH + 0.07 * s, sz, 0.10 * s, ch - 0.14 * s, 0.10 * s, coreM);
    // 8 brushed-steel corner reinforcement brackets (exact visual match to Saltline!)
    add(sx * 1.02, baseH, sz * 1.02, 0.14 * s, 0.13 * s, 0.14 * s, bracketM);
    add(sx * 1.02, baseH + ch - 0.13 * s, sz * 1.02, 0.14 * s, 0.13 * s, 0.14 * s, bracketM);
  }
  // Ratchet tie-down nylon cargo strap & industrial stencil plate
  add(0, baseH, 0, 0.075 * s, ch + 0.018, s * 1.03, strapM);
  add(s * 0.515, baseH + ch * 0.45, 0, 0.035, 0.12 * s, 0.09 * s, darkM);
  add(0, baseH + ch * 0.56, -s * 0.47, 0.36 * s, 0.14 * s, 0.02, stencilM);
  const c = Math.abs(Math.cos(ry)), sn = Math.abs(Math.sin(ry));
  const ew = (s * c + s * sn) / 2, ed = (s * sn + s * c) / 2;
  W.addCollider(x - ew, y, z - ed, x + ew, y + baseH + ch, z + ed, { surface: key === 'wood' ? 'wood' : 'metal' });
}

const _barrierCache = new Map();
function getBarrierGeo(len) {
  const k = len.toFixed(2);
  if (_barrierCache.has(k)) return _barrierCache.get(k);
  const s = new THREE.Shape();
  s.moveTo(-0.31, 0); s.lineTo(0.31, 0); s.lineTo(0.31, 0.13); s.lineTo(0.18, 0.32);
  s.lineTo(0.095, 0.88); s.lineTo(-0.095, 0.88); s.lineTo(-0.18, 0.32); s.lineTo(-0.31, 0.13);
  s.closePath();
  const depth = Math.max(0.2, len - 0.05);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.02, bevelSegments: 2 });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  _barrierCache.set(k, g);
  return g;
}

export function barrier(W, x, z, ry = 0, len = 2) {
  W.addGeo(getBarrierGeo(len).clone(), M4(x, 0, z, ry), mat('concrete'), {});
  // Steel lifting loops & amber hazard reflectors on sloped Jersey barrier crest
  for (const lz of [-len * 0.32, len * 0.32]) {
    const [px, pz] = rot(x, z, ry, 0, lz);
    W.addBox(px, 0.88, pz, 0.05, 0.06, 0.12, mat('metalDark'), { rot: ry, collide: false });
    W.addBox(px, 0.74, pz, 0.21, 0.07, 0.18, emissive(0xffaa28, 2.2, 0x332205), { rot: ry, collide: false });
  }
  const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)); const ew = (0.62 * c + len * s) / 2, ed = (0.62 * s + len * c) / 2;
  W.addCollider(x - ew, 0, z - ed, x + ew, 0.9, z + ed);
}
export function fence(W, x0, z0, x1, z1, h = 2.2, key = 'metalDark', o = {}) {
  const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0);
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  W.addBox(cx, 0, cz, 0.06, h, L, o.panel ? mat(o.panel) : paint(0x3a4048, 0.6, 0.6), { rot: ry, collide: false });
  const n = Math.max(1, Math.floor(L / 2.5));
  for (let i = 0; i <= n; i++) { const t = i / n; W.addBox(x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t, 0.1, h + 0.1, 0.1, mat(key), { collide: false }); }
  W.addCollider(Math.min(x0, x1) - 0.15, 0, Math.min(z0, z1) - 0.15, Math.max(x0, x1) + 0.15, h, Math.max(z0, z1) + 0.15, { surface: 'metal' });
}
export function stairs(W, x, z, w, steps, rise, run, dir = 0, key = 'concrete') {
  for (let i = 0; i < steps; i++) { const [px, pz] = rot(x, z, dir, 0, -i * run); W.addBox(px, 0, pz, w, rise * (i + 1), run, mat(key), { rot: dir, shrink: 1 }); }
}

// --- signage ---
export function sign(W, lines, x, y, z, w, h, ry = 0, o = {}) {
  const { map, emissiveMap } = textTex(lines, { w: o.tw ?? 1024, h: o.th ?? Math.round((o.tw ?? 1024) * h / w), ...o });
  const m = new THREE.MeshStandardMaterial({ map, emissiveMap, emissive: emissiveMap ? 0xffffff : 0x000000, emissiveIntensity: o.ei ?? 3, roughness: 0.5, metalness: 0.1, side: o.double ? THREE.DoubleSide : THREE.FrontSide });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  mesh.position.set(x, y, z); mesh.rotation.y = ry; mesh.receiveShadow = true;
  W.addMesh(mesh);
  if (o.backing !== false) W.addBox(x - Math.sin(ry) * 0.06, y - h / 2 - 0.05, z - Math.cos(ry) * 0.06, w + 0.12, h + 0.1, 0.1, mat(o.backingMat || 'metalDark'), { rot: ry, collide: false });
  return mesh;
}

export function flag(W, x, z, h = 12) {
  W.addGeo(cylGeo(0.06, 0.1, h, 10, 2), M4(x, 0, z), mat('metal'), {});
  W.addBox(x, 0, z, 2.4, 0.5, 2.4, mat('concrete')); W.addBox(x, 0.5, z, 1.6, 0.4, 1.6, mat('concrete'));
  W.addGeo(new THREE.SphereGeometry(0.12, 8, 6), M4(x, h, z), mat('yellowPaint'), {});
  // five-star red flag
  const c = document.createElement('canvas'); c.width = 300; c.height = 200; const g = c.getContext('2d');
  g.fillStyle = '#de2910'; g.fillRect(0, 0, 300, 200);
  const star = (cx, cy, r, ang) => { g.save(); g.translate(cx, cy); g.rotate(ang); g.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * 4 * Math.PI / 5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fillStyle = '#ffde00'; g.fill(); g.restore(); };
  star(50, 50, 30, 0);
  for (const [sx, sy] of [[100, 20], [120, 40], [120, 70], [100, 90]]) star(sx, sy, 10, Math.atan2(50 - sy, 50 - sx) + Math.PI / 2 + Math.PI / 5 * 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(2.88, 1.92, 18, 8); geo.translate(1.44, 0, 0);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.8 }));
  mesh.position.set(x + 0.08, h - 1.1, z); mesh.castShadow = true; W.addMesh(mesh);
  const base = geo.attributes.position.array.slice();
  return (time) => {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const bx = base[i * 3], by = base[i * 3 + 1]; const k = bx / 2.88; p.setZ(i, Math.sin(bx * 2.2 - time * 5 + by * 0.5) * 0.18 * k + Math.sin(bx * 4 - time * 7) * 0.05 * k); }
    p.needsUpdate = true; geo.computeVertexNormals();
  };
}

// --- industrial & Saltline uplink relays ---
export function uplinkRelay(W, x, z, ry = 0, o = {}) {
  const darkM = mat('metalDark'), steelM = mat('metal'), panelM = mat('panelDark');
  const col = o.color ?? 0xf0a444;
  const add = (lx, ly, lz, w, h, d, m) => { const [px, pz] = rot(x, z, ry, lx, lz); W.addBox(px, ly, pz, w, h, d, m, { rot: ry, collide: false }); };
  // Heavy hazard base pad + armored field relay cabinet + angled glowing tactical terminal
  add(0, 0, 0, 1.55, 0.12, 1.35, mat('yellowPaint'));
  add(0, 0.02, 0, 1.44, 0.13, 1.24, darkM);
  add(0, 0.15, 0.08, 1.05, 1.38, 0.74, panelM);
  add(0, 0.92, -0.34, 0.86, 0.38, 0.32, darkM);
  add(0, 1.12, -0.36, 0.74, 0.42, 0.05, emissive(0x56d8f0, 2.4, 0x06141c));
  // Coiled armoured power conduits & status LEDs
  for (let i = 0; i < 3; i++) add(-0.34 + i * 0.16, 0.42, -0.30, 0.08, 0.28, 0.04, emissive(i === 0 ? 0xff4824 : col, 3.5));
  // 3.8m Lattice Antenna Mast + Microwave Dish + Pulsing Beacon
  const [mx, mz] = rot(x, z, ry, 0.36, 0.24);
  W.addGeo(cylGeo(0.055, 0.08, 3.8, 10), M4(mx, 0.15, mz), darkM, {});
  W.addGeo(cylGeo(0.32, 0.08, 0.22, 16).rotateX(Math.PI / 2), M4(mx, 3.15, mz, ry), steelM, {});
  W.addGeo(new THREE.SphereGeometry(0.11, 12, 10), M4(mx, 4.0, mz), emissive(col, 7), {});
  lightCone(W, mx, 3.95, mz, 2.4, 3.9, col, 0.045);
  W.addCollider(x - 0.75, 0, z - 0.68, x + 0.75, 2.2, z + 0.68, { surface: 'metal' });
}

export function machine(W, x, z, w, d, h, key = 'machineGreen', ry = 0) {
  const add = (lx, ly, lz, bw, bh, bd, m) => { const [px, pz] = rot(x, z, ry, lx, lz); W.addBox(px, ly, pz, bw, bh, bd, m, { rot: ry, collide: false }); };
  W.addBox(x, 0.12, z, w, h - 0.12, d, mat(key), { rot: ry, surface: 'metal' });
  add(0, 0, 0, w + 0.12, 0.12, d + 0.12, mat('yellowPaint'));
  add(0, 0.02, 0, w + 0.04, 0.11, d + 0.04, mat('metalDark'));
  // Recessed inspection window + glowing SMT workbay + HMI touch screen + exhaust duct + Andon tower
  add(-w * 0.14, h * 0.42, -d / 2 - 0.02, w * 0.46, h * 0.34, 0.05, mat('metalDark'));
  add(-w * 0.14, h * 0.45, -d / 2 - 0.03, w * 0.40, h * 0.28, 0.04, emissive(0xcfeaff, 1.6, 0x162430));
  add(w * 0.28, h * 0.52, -d / 2 - 0.03, Math.min(0.62, w * 0.32), 0.40, 0.05, emissive(0x48d2f0, 2.2, 0x08161e));
  const [dx, dz] = rot(x, z, ry, w * 0.25, 0.15);
  W.addGeo(cylGeo(0.14, 0.16, 0.65, 12), M4(dx, h, dz), mat('metal'), {});
  const [lx, lz] = rot(x, z, ry, -w / 2 + 0.2, -d / 2 + 0.2);
  W.addGeo(cylGeo(0.03, 0.03, 0.42, 8), M4(lx, h, lz), mat('metalDark'), {});
  W.addGeo(cylGeo(0.055, 0.055, 0.10, 10), M4(lx, h + 0.42, lz), emissive(0xff3020, 5), {});
  W.addGeo(cylGeo(0.055, 0.055, 0.10, 10), M4(lx, h + 0.53, lz), emissive(0xffb020, 3.2), {});
  W.addGeo(cylGeo(0.055, 0.055, 0.10, 10), M4(lx, h + 0.64, lz), emissive(0x30ff60, 4.5), {});
}
export function conveyor(W, x, z, len, ry = 0) {
  const add = (lx, ly, lz, w, h, d, m, col = false) => { const [px, pz] = rot(x, z, ry, lx, lz); W.addBox(px, ly, pz, w, h, d, m, { rot: ry, collide: col }); };
  add(0, 0.8, 0, 1.2, 0.12, len, mat('metal'));
  add(0.62, 0.8, 0, 0.06, 0.3, len, mat('steelBlue')); add(-0.62, 0.8, 0, 0.06, 0.3, len, mat('steelBlue'));
  for (let i = 0; i < len / 2; i++) { add(0.5, 0, -len / 2 + 1 + i * 2, 0.08, 0.8, 0.08, mat('metalDark')); add(-0.5, 0, -len / 2 + 1 + i * 2, 0.08, 0.8, 0.08, mat('metalDark')); }
  for (let i = 0; i < len / 1.2; i++) { if (R() < 0.6) add((R() - .5) * 0.5, 0.92, -len / 2 + 0.6 + i * 1.2, 0.35, 0.06, 0.5, R() < 0.5 ? paint(0x1a1a1e, 0.2, 0.6) : paint(0xd0d4d8, 0.3, 0.5)); }
  const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)); const ew = (1.3 * c + len * s) / 2, ed = (1.3 * s + len * c) / 2;
  W.addCollider(x - ew, 0, z - ed, x + ew, 1.1, z + ed, { surface: 'metal' });
  // belt with scrolling texture
  const bc = document.createElement('canvas'); bc.width = 64; bc.height = 64; const g = bc.getContext('2d'); g.fillStyle = '#1b1c1e'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#2c2d30'; for (let i = 0; i < 64; i += 8) g.fillRect(0, i, 64, 3);
  const t = new THREE.CanvasTexture(bc); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, len); t.colorSpace = THREE.SRGBColorSpace;
  const belt = new THREE.Mesh(new THREE.PlaneGeometry(1.1, len), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }));
  belt.rotation.set(-Math.PI / 2, 0, ry, 'YXZ'); belt.rotation.set(-Math.PI / 2, 0, 0); belt.position.set(x, 0.925, z);
  const holder = new THREE.Group(); holder.rotation.y = ry; holder.position.set(x, 0, z); belt.position.set(0, 0.925, 0); holder.add(belt); belt.receiveShadow = true;
  W.addMesh(holder);
  return (dt) => { t.offset.y -= dt * 0.5; };
}

export function jet(W, x, z, ry = 0) {
  const m = mat('jetGrey');
  const add = (geo, lx, ly, lz, rx = 0, rz = 0, mm = m) => { const [px, pz] = rot(x, z, ry, lx, lz); W.addGeo(geo, M4(px, ly, pz, ry, rx, rz), mm, {}); };
  add(new THREE.CylinderGeometry(0.75, 0.9, 11, 14).rotateX(Math.PI / 2), 0, 1.9, 0);
  add(new THREE.ConeGeometry(0.75, 3.6, 14).rotateX(-Math.PI / 2), 0, 1.9, -7.3);
  add(new THREE.SphereGeometry(0.6, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.8, 2.6), 0, 2.5, -4.2, 0, 0, mat('glass'));
  const wing = new THREE.Shape(); wing.moveTo(0, -2); wing.lineTo(5.2, 1.6); wing.lineTo(5.2, 2.6); wing.lineTo(0, 3.4); wing.lineTo(0, -2);
  const wg = new THREE.ExtrudeGeometry(wing, { depth: 0.12, bevelEnabled: false }); wg.rotateX(Math.PI / 2); scaleUV(wg, 0.25, 0.25);
  add(wg.clone(), 0.6, 1.8, 0); const wg2 = wg.clone(); wg2.scale(-1, 1, 1); add(wg2, -0.6, 1.8, 0);
  const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(2.4, 0); fin.lineTo(3.2, 2.6); fin.lineTo(2.2, 2.6); fin.lineTo(0, 0);
  const fg = new THREE.ExtrudeGeometry(fin, { depth: 0.1, bevelEnabled: false }); fg.rotateY(-Math.PI / 2); scaleUV(fg, 0.25, 0.25);
  add(fg.clone(), 0.5, 2.3, 2.6, 0, -0.35); add(fg.clone(), -0.5, 2.3, 2.6, 0, 0.35);
  add(new THREE.CylinderGeometry(0.55, 0.5, 1, 12, 1, true).rotateX(Math.PI / 2), 0.5, 1.8, 5.8, 0, 0, mat('metalDark'));
  add(new THREE.CylinderGeometry(0.55, 0.5, 1, 12, 1, true).rotateX(Math.PI / 2), -0.5, 1.8, 5.8, 0, 0, mat('metalDark'));
  for (const [lx, lz] of [[0, -5], [1.6, 0.5], [-1.6, 0.5]]) { add(cylGeo(0.06, 0.06, 1.3, 6), lx, 0.3, lz, 0, 0, mat('metal')); add(cylGeo(0.3, 0.3, 0.2, 10).rotateZ(Math.PI / 2), lx, 0.3, lz, 0, 0, mat('rubber')); }
  add(boxGeometry(0.8, 0.02, 0.8), 0, 2.71, -0.5, 0, 0, emissive(0xff2020, 3));
  const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)); const ew = (2 * c + 12 * s) / 2, ed = (2 * s + 12 * c) / 2;
  W.addCollider(x - ew, 0, z - ed, x + ew, 2.8, z + ed, { surface: 'metal' });
}

export function hangar(W, x, z, w, d, h, o = {}) {
  // arched roof along z, open front (+z side), back wall at -z
  const r = w / 2;
  const g = new THREE.CylinderGeometry(r, r, d, 28, 1, true, -Math.PI / 2, Math.PI); g.rotateX(Math.PI / 2); g.rotateZ(0);
  scaleUV(g, Math.PI * r / 8, d / 8);
  const sy = (h - 3) / r;
  W.addGeo(g, M4(x, 3, z, 0, 0, 0, 1, sy, 1), mat('corrGrey'), {});
  const gi = g.clone(); gi.scale(0.985, 0.985, 1); const idx = gi.index; if (idx) { const a = idx.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 2]; a[i + 2] = t; } }
  W.addGeo(gi, M4(x, 3, z, 0, 0, 0, 1, sy, 1), mat('metalDark'), { cast: false });
  W.addBox(x - w / 2 + 0.25, 0, z, 0.5, 3, d, mat('concrete'));
  W.addBox(x + w / 2 - 0.25, 0, z, 0.5, 3, d, mat('concrete'));
  W.addBox(x, 0, z - d / 2 + 0.25, w, h, 0.5, mat('facadeHangar'));
  // front door frames (open)
  W.addBox(x - w / 2 + 1.5, 0, z + d / 2 - 0.3, 3, h * 0.9, 0.5, mat('facadeHangar'));
  W.addBox(x + w / 2 - 1.5, 0, z + d / 2 - 0.3, 3, h * 0.9, 0.5, mat('facadeHangar'));
  for (let i = 0; i < 3; i++) ceilingLight(W, x + (i - 1) * w * 0.25, h - 1.5, z, d * 0.6, 0xe8f0ff, 0, true);
  plane(W, x - w / 2, z - d / 2, x + w / 2, z + d / 2, 'epoxy', 0.01);
  if (o.number) sign(W, o.number, x, h * 0.75, z + d / 2 + 0.05, 4, 2, 0, { bg: '#e8e2d0', fg: '#1a1a1a', font: 'bold 200px sans-serif', tw: 512, backing: false });
}

export function barrel(W, g, x, y, z) {
  const grp = new THREE.Group();
  const bodyM = new THREE.MeshStandardMaterial({ color: 0xb8221a, roughness: 0.38, metalness: 0.55 });
  const bandM = new THREE.MeshStandardMaterial({ color: 0xe8b528, roughness: 0.45, metalness: 0.3 });
  const ledM = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff5020, emissiveIntensity: 4 });
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.96, 16), bodyM); cyl.position.y = 0.48; cyl.castShadow = true; cyl.receiveShadow = true; grp.add(cyl);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.336, 0.336, 0.16, 16), bandM); band.position.y = 0.52; grp.add(band);
  for (const ry of [0.06, 0.9]) { const rim = new THREE.Mesh(new THREE.TorusGeometry(0.332, 0.018, 6, 16), mat('metalDark')); rim.rotation.x = Math.PI / 2; rim.position.y = ry; grp.add(rim); }
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 10), ledM); cap.position.set(0.12, 0.98, 0); grp.add(cap);
  grp.position.set(x, y, z);
  W.addMesh(grp);
  let hp = 42, blown = false;
  const col = W.addCollider(x - 0.35, y, z - 0.35, x + 0.35, y + 0.98, z + 0.35, { surface: 'metal', tag: 'barrel' });
  const detonate = () => {
    if (blown) return;
    blown = true;
    W.removeCollider(col);
    W.scene.remove(grp);
    bodyM.dispose(); bandM.dispose(); ledM.dispose();
    const center = new THREE.Vector3(x, y + 0.6, z);
    g.fx.explosion(center, 1.35);
    g.fx.debrisBurst(center, [0.72, 0.15, 0.12], 18, 10, 0.13);
    const pd = center.distanceTo(g.player.body.pos);
    g.player.addShake(Math.max(0.1, 0.65 - pd * 0.03));
    if (pd < 5.5) g.player.damage((1 - pd / 5.5) * 32, center);
    for (const e of [...g.enemies.list]) {
      if (!e.alive || e.type === 'target') continue;
      const ed = e.body.pos.distanceTo(center);
      if (ed < 8.5) {
        const dmg = (1 - ed / 8.5 * 0.65) * 240;
        const dir = e.body.pos.clone().sub(center).normalize();
        g.enemies.damage(e, dmg, dir, e.body.pos.clone().setY(e.body.pos.y + 0.9), false, { normal: dir });
      }
    }
    W.query(x - 5, z - 5, x + 5, z + 5, (c) => {
      if (c !== col && c.active && c.tag === 'barrel' && c._detonate) setTimeout(() => c._detonate(), 90);
    });
  };
  col._detonate = detonate;
  col.onHit = (wh, def) => {
    if (blown) return;
    hp -= def.dmg;
    ledM.emissiveIntensity = 10;
    g.fx.sparks(wh.point, wh.normal, 8, [3.8, 1.8, 0.4], 7);
    if (hp <= 0) detonate();
  };
}
