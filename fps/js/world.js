// Static world: merged/chunked render batches + AABB collision grid, DDA raycasts and capsule-ish body movement.
import * as THREE from '../vendor/three.module.min.js';

const CELL = 8;
const _m = new THREE.Matrix4(), _nm = new THREE.Matrix3(), _v = new THREE.Vector3(), _n = new THREE.Vector3();

// ---------- geometry helpers (world-scaled UVs) ----------
export function boxGeometry(w, h, d, tile = [4, 4], o = {}) {
  const tx = tile[0], ty = tile[1], tz = tile[2] ?? tile[0];
  const P = [], N = [], U = [];
  const hw = w / 2, hd = d / 2;
  // face(origin, uAxis*len, vAxis*len, normal, tileU, tileV)
  const face = (ox, oy, oz, ux, uy, uz, vx, vy, vz, nx, ny, nz, lu, lv, tu, tv, u0 = 0, v0 = 0) => {
    const a = [ox, oy, oz], b = [ox + ux, oy + uy, oz + uz], c = [ox + ux + vx, oy + uy + vy, oz + uz + vz], e = [ox + vx, oy + vy, oz + vz];
    const ua = u0 / tu, ub = (u0 + lu) / tu, va = v0 / tv, vb = (v0 + lv) / tv;
    P.push(...a, ...b, ...c, ...a, ...c, ...e);
    for (let i = 0; i < 6; i++) N.push(nx, ny, nz);
    U.push(ua, va, ub, va, ub, vb, ua, va, ub, vb, ua, vb);
  };
  const uo = o.uOff || 0, vo = o.vOff || 0;
  face(-hw, 0, hd, w, 0, 0, 0, h, 0, 0, 0, 1, w, h, tx, ty, uo, vo);            // +Z
  face(hw, 0, -hd, -w, 0, 0, 0, h, 0, 0, 0, -1, w, h, tx, ty, uo, vo);          // -Z
  face(hw, 0, hd, 0, 0, -d, 0, h, 0, 1, 0, 0, d, h, tx, ty, uo, vo);            // +X
  face(-hw, 0, -hd, 0, 0, d, 0, h, 0, -1, 0, 0, d, h, tx, ty, uo, vo);          // -X
  if (!o.noTop) face(-hw, h, hd, w, 0, 0, 0, 0, -d, 0, 1, 0, w, d, tx, tz, uo, 0);  // +Y
  if (!o.noBottom) face(-hw, 0, -hd, w, 0, 0, 0, 0, d, 0, -1, 0, w, d, tx, tz);   // -Y
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  return g;
}

export function scaleUV(g, su, sv) {
  const uv = g.attributes.uv; if (!uv) return g;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  return g;
}

// Hip roof: base w x d at y=0, ridge height h, ridge along the longer axis.
export function hipRoof(w, d, h, tile = 1.6) {
  const swap = d > w; const L = swap ? d : w, S = swap ? w : d;
  const r = (L - S) / 2, hs = S / 2, hl = L / 2;
  const v = (x, y, z) => swap ? [z, y, x] : [x, y, z];
  const A = v(-hl, 0, -hs), B = v(hl, 0, -hs), C = v(hl, 0, hs), D = v(-hl, 0, hs), R1 = v(-r, h, 0), R2 = v(r, h, 0);
  const tris = [[A, R2, B], [A, R1, R2], [C, R2, R1], [C, R1, D], [B, R2, C], [D, R1, A]];
  const P = [], U = [];
  for (const [a, b, c] of tris) {
    P.push(...a, ...b, ...c);
    // planar UV: u along horizontal edge direction, v by slope distance
    const e = new THREE.Vector3(c[0] - a[0], 0, c[2] - a[2]); if (e.lengthSq() < 1e-6) e.set(b[0] - a[0], 0, b[2] - a[2]); e.normalize();
    for (const p of [a, b, c]) { const pu = (p[0] * e.x + p[2] * e.z) / tile; const pv = (Math.hypot(p[0], p[2]) * 0 + (h - p[1]) * 1.3 + (Math.abs(p[0] * e.z - p[2] * e.x))) / tile; U.push(pu, pv); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.computeVertexNormals();
  return g;
}

export function cylGeo(rt, rb, h, seg = 12, tile = 2, open = false) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
  g.translate(0, h / 2, 0);
  return scaleUV(g, Math.PI * 2 * Math.max(rt, rb) / tile, h / tile);
}

// ---------- world ----------
export class World {
  constructor(scene) {
    this.scene = scene;
    this.colliders = [];
    this.grid = new Map();
    this.batches = new Map();
    this.stamp = 1;
    this.floorY = 0;
    this.chunk = 40;
    this.meshes = [];
    this.bounds = null; // optional soft level bounds {x0,z0,x1,z1}
  }

  _cells(c, fn) {
    const cx0 = Math.floor(c.x0 / CELL), cx1 = Math.floor(c.x1 / CELL), cz0 = Math.floor(c.z0 / CELL), cz1 = Math.floor(c.z1 / CELL);
    for (let cx = cx0; cx <= cx1; cx++) for (let cz = cz0; cz <= cz1; cz++) fn((cx + 2048) * 4096 + (cz + 2048));
  }
  addCollider(x0, y0, z0, x1, y1, z1, o = {}) {
    const c = { x0: Math.min(x0, x1), y0: Math.min(y0, y1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), y1: Math.max(y0, y1), z1: Math.max(z0, z1),
      active: true, surface: o.surface || 'hard', s: 0, tag: o.tag || null };
    this.colliders.push(c);
    this._cells(c, (k) => { let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(c); });
    return c;
  }
  removeCollider(c) {
    c.active = false;
    this._cells(c, (k) => { const a = this.grid.get(k); if (a) { const i = a.indexOf(c); if (i >= 0) a.splice(i, 1); } });
  }
  query(x0, z0, x1, z1, fn) {
    const st = ++this.stamp;
    const cx0 = Math.floor(x0 / CELL), cx1 = Math.floor(x1 / CELL), cz0 = Math.floor(z0 / CELL), cz1 = Math.floor(z1 / CELL);
    for (let cx = cx0; cx <= cx1; cx++) for (let cz = cz0; cz <= cz1; cz++) {
      const a = this.grid.get((cx + 2048) * 4096 + (cz + 2048)); if (!a) continue;
      for (let i = 0; i < a.length; i++) { const c = a[i]; if (c.s === st || !c.active) continue; c.s = st; if (fn(c) === false) return; }
    }
  }

  // ---- render batching ----
  _batch(mat, cx, cz, cast, receive) {
    const k = mat.uuid + '|' + cx + '|' + cz + '|' + (cast ? 1 : 0) + (receive ? 1 : 0);
    let b = this.batches.get(k);
    if (!b) { b = { mat, cast, receive, P: [], N: [], U: [] }; this.batches.set(k, b); }
    return b;
  }
  addGeo(geo, matrix, mat, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
    if (!nor) g.computeVertexNormals();
    const nr = g.attributes.normal;
    _nm.getNormalMatrix(matrix);
    _v.set(0, 0, 0).applyMatrix4(matrix);
    const cx = Math.floor(_v.x / this.chunk), cz = Math.floor(_v.z / this.chunk);
    const b = this._batch(mat, o.chunk === false ? 0 : cx, o.chunk === false ? 0 : cz, o.cast !== false, o.receive !== false);
    for (let i = 0; i < pos.count; i++) {
      _v.fromBufferAttribute(pos, i).applyMatrix4(matrix); b.P.push(_v.x, _v.y, _v.z);
      _n.fromBufferAttribute(nr, i).applyMatrix3(_nm).normalize(); b.N.push(_n.x, _n.y, _n.z);
      if (uv) b.U.push(uv.getX(i), uv.getY(i)); else b.U.push(0, 0);
    }
    if (g !== geo) g.dispose();
    geo.dispose();
  }
  // Box with bottom at y. Returns collider (if any).
  addBox(x, y, z, w, h, d, mat, o = {}) {
    const rot = o.rot || 0;
    const g = boxGeometry(w, h, d, mat.userData.tile || [4, 4], { noBottom: o.noBottom ?? y <= 0.02, noTop: o.noTop, uOff: o.uOff, vOff: o.vOff });
    _m.makeRotationY(rot).setPosition(x, y, z);
    this.addGeo(g, _m, mat, o);
    if (o.collide === false) return null;
    if (!rot) return this.addCollider(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, o);
    const c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot));
    const ew = (w * c + d * s) / 2, ed = (w * s + d * c) / 2;
    const shrink = o.shrink ?? 0.85; // rotated boxes get a slightly tighter AABB
    return this.addCollider(x - ew * shrink, y, z - ed * shrink, x + ew * shrink, y + h, z + ed * shrink, o);
  }
  addMesh(obj) { this.scene.add(obj); this.meshes.push(obj); return obj; }

  build() {
    for (const b of this.batches.values()) {
      if (!b.P.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.N, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.U, 2));
      g.computeBoundingSphere(); g.computeBoundingBox();
      const mesh = new THREE.Mesh(g, b.mat);
      mesh.castShadow = b.cast; mesh.receiveShadow = b.receive;
      mesh.matrixAutoUpdate = false; mesh.updateMatrix();
      this.scene.add(mesh); this.meshes.push(mesh);
    }
    this.batches.clear();
  }

  // ---- queries ----
  // Ray vs world. dir must be normalized. Returns {t, point, normal, collider} or null.
  raycast(o, dir, maxT = 200) {
    const ix = 1 / (dir.x || 1e-9), iy = 1 / (dir.y || 1e-9), iz = 1 / (dir.z || 1e-9);
    let best = maxT, bc = null, bAxis = 0;
    const st = ++this.stamp;
    const test = (c) => {
      let t1 = (c.x0 - o.x) * ix, t2 = (c.x1 - o.x) * ix; let tmin = Math.min(t1, t2), tmax = Math.max(t1, t2), ax = 0;
      t1 = (c.y0 - o.y) * iy; t2 = (c.y1 - o.y) * iy; let a = Math.min(t1, t2), bb = Math.max(t1, t2);
      if (a > tmin) { tmin = a; ax = 1; } if (bb < tmax) tmax = bb;
      t1 = (c.z0 - o.z) * iz; t2 = (c.z1 - o.z) * iz; a = Math.min(t1, t2); bb = Math.max(t1, t2);
      if (a > tmin) { tmin = a; ax = 2; } if (bb < tmax) tmax = bb;
      if (tmax >= Math.max(tmin, 0) && tmin < best) {
        if (tmin < 0) return; // origin inside: ignore (lets bullets leave thin overlaps)
        best = tmin; bc = c; bAxis = ax;
      }
    };
    // 2D DDA over XZ grid
    let cx = Math.floor(o.x / CELL), cz = Math.floor(o.z / CELL);
    const sx = dir.x > 0 ? 1 : -1, sz = dir.z > 0 ? 1 : -1;
    const ddx = Math.abs(CELL * ix), ddz = Math.abs(CELL * iz);
    let tx = dir.x !== 0 ? ((sx > 0 ? (cx + 1) * CELL - o.x : o.x - cx * CELL) * Math.abs(ix)) : Infinity;
    let tz = dir.z !== 0 ? ((sz > 0 ? (cz + 1) * CELL - o.z : o.z - cz * CELL) * Math.abs(iz)) : Infinity;
    let t = 0, guard = 0;
    while (t <= best && guard++ < 400) {
      const a = this.grid.get((cx + 2048) * 4096 + (cz + 2048));
      if (a) for (let i = 0; i < a.length; i++) { const c = a[i]; if (c.s === st || !c.active) continue; c.s = st; test(c); }
      if (tx < tz) { t = tx; tx += ddx; cx += sx; } else { t = tz; tz += ddz; cz += sz; }
    }
    if (o.y + dir.y * best < this.floorY && dir.y < 0) {
      const tf = (this.floorY - o.y) / dir.y;
      if (tf >= 0 && tf < best) { best = tf; bc = { surface: 'ground', floor: true }; bAxis = 1; }
    }
    if (!bc) return null;
    const point = new THREE.Vector3(o.x + dir.x * best, o.y + dir.y * best, o.z + dir.z * best);
    const normal = new THREE.Vector3();
    if (bAxis === 0) normal.x = dir.x > 0 ? -1 : 1; else if (bAxis === 1) normal.y = dir.y > 0 ? -1 : 1; else normal.z = dir.z > 0 ? -1 : 1;
    return { t: best, point, normal, collider: bc };
  }
  segmentClear(a, b) {
    _v.subVectors(b, a); const d = _v.length(); if (d < 1e-4) return true;
    _v.divideScalar(d);
    return !this.raycast(a, _v.clone(), d - 0.05);
  }

  overlaps(x, y, z, r, h) {
    let hit = false;
    this.query(x - r, z - r, x + r, z + r, (c) => {
      if (x - r < c.x1 && x + r > c.x0 && z - r < c.z1 && z + r > c.z0 && y < c.y1 - 1e-4 && y + h > c.y0 + 1e-4) { hit = true; return false; }
    });
    return hit;
  }

  groundAt(x, z, fromY = 100) {
    let best = this.floorY;
    this.query(x, z, x, z, (c) => { if (x >= c.x0 && x <= c.x1 && z >= c.z0 && z <= c.z1 && c.y1 <= fromY + 0.01 && c.y1 > best) best = c.y1; });
    return best;
  }

  // body: {pos (feet), vel, r, h, step, onGround}
  moveBody(b, dt) {
    const sp = Math.max(Math.abs(b.vel.x), Math.abs(b.vel.y), Math.abs(b.vel.z)) * dt;
    const n = Math.min(8, Math.max(1, Math.ceil(sp / (b.r * 0.7))));
    const sdt = dt / n;
    const was = b.onGround;
    b.onGround = false; b.hitWall = false; b.hitCeil = false;
    for (let i = 0; i < n; i++) {
      this._axis(b, 'x', b.vel.x * sdt, was);
      this._axis(b, 'z', b.vel.z * sdt, was);
      this._axisY(b, b.vel.y * sdt);
    }
    if (b.pos.y <= this.floorY) { b.pos.y = this.floorY; if (b.vel.y < 0) b.vel.y = 0; b.onGround = true; }
    if (this.bounds) {
      const B = this.bounds;
      if (b.pos.x < B.x0) { b.pos.x = B.x0; b.hitWall = true; } if (b.pos.x > B.x1) { b.pos.x = B.x1; b.hitWall = true; }
      if (b.pos.z < B.z0) { b.pos.z = B.z0; b.hitWall = true; } if (b.pos.z > B.z1) { b.pos.z = B.z1; b.hitWall = true; }
    }
  }
  _axis(b, ax, d, grounded) {
    if (!d) return;
    const p = b.pos, r = b.r, h = b.h;
    p[ax] += d;
    this.query(p.x - r, p.z - r, p.x + r, p.z + r, (c) => {
      if (!(p.x - r < c.x1 && p.x + r > c.x0 && p.z - r < c.z1 && p.z + r > c.z0 && p.y < c.y1 - 1e-4 && p.y + h > c.y0 + 1e-4)) return;
      const up = c.y1 - p.y;
      if (b.step && (grounded || b.onGround) && up > 0 && up <= b.step && !this.overlaps(p.x, c.y1 + 0.002, p.z, r, h)) { p.y = c.y1 + 0.001; b.onGround = true; b.stepped = up; return; }
      if (ax === 'x') p.x = d > 0 ? c.x0 - r - 1e-4 : c.x1 + r + 1e-4;
      else p.z = d > 0 ? c.z0 - r - 1e-4 : c.z1 + r + 1e-4;
      b.hitWall = true;
    });
  }
  _axisY(b, d) {
    const p = b.pos, r = b.r, h = b.h;
    p.y += d;
    this.query(p.x - r, p.z - r, p.x + r, p.z + r, (c) => {
      if (!(p.x - r < c.x1 && p.x + r > c.x0 && p.z - r < c.z1 && p.z + r > c.z0 && p.y < c.y1 && p.y + h > c.y0)) return;
      if (d <= 0) { p.y = c.y1; b.vel.y = Math.max(0, b.vel.y); b.onGround = true; b.surface = c.surface; }
      else { p.y = c.y0 - h - 1e-4; b.vel.y = Math.min(0, b.vel.y); b.hitCeil = true; }
    });
  }

  dispose() {
    for (const m of this.meshes) { this.scene.remove(m); }
    this.meshes = []; this.colliders = []; this.grid.clear();
  }
}
