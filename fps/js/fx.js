// Particle & effect systems: camera-facing streaks (tracers, sparks, lasers), additive glow points (fire, flashes),
// alpha smoke points, bullet-hole decals, shell casings and physical debris, plus a fixed pool of dynamic lights.
import * as THREE from '../vendor/three.module.min.js';
import { misc } from './tex.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _e = new THREE.Euler();
const Z = new THREE.Vector3(0, 0, 1);

class Streaks {
  constructor(scene, cap = 900) {
    this.cap = cap; this.list = []; this.once = [];
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(cap * 4 * 3); this.col = new Float32Array(cap * 4 * 4); const uv = new Float32Array(cap * 4 * 2); const idx = new Uint32Array(cap * 6);
    for (let i = 0; i < cap; i++) {
      uv.set([0, -1, 0, 1, 1, 1, 1, -1], i * 8);
      idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: `attribute vec4 color; varying vec4 vC; varying vec2 vUv; void main(){ vC = color; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `varying vec4 vC; varying vec2 vUv; void main(){ float a = pow(max(1.0 - vUv.y*vUv.y, 0.0), 1.5) * mix(0.15, 1.0, vUv.x); gl_FragColor = vec4(vC.rgb * vC.a * a, 1.0); }`,
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
    scene.add(this.mesh);
  }
  add(s) { if (this.list.length < this.cap) this.list.push(s); return s; }
  draw(a, b, w, r, g, bl, al) { this.once.push({ a: a.clone(), b: b.clone(), w, r, g, bl, al }); }
  update(dt, cam) {
    let n = 0;
    const P = this.pos, C = this.col;
    const write = (a, b, w, r, g, bl, al) => {
      if (n >= this.cap) return;
      _c.subVectors(b, a); _d.subVectors(cam, a);
      _s.crossVectors(_c, _d); const l = _s.length(); if (l < 1e-6) return; _s.multiplyScalar(w * 0.5 / l);
      const o = n * 12;
      P[o] = a.x - _s.x; P[o + 1] = a.y - _s.y; P[o + 2] = a.z - _s.z;
      P[o + 3] = a.x + _s.x; P[o + 4] = a.y + _s.y; P[o + 5] = a.z + _s.z;
      P[o + 6] = b.x + _s.x; P[o + 7] = b.y + _s.y; P[o + 8] = b.z + _s.z;
      P[o + 9] = b.x - _s.x; P[o + 10] = b.y - _s.y; P[o + 11] = b.z - _s.z;
      const k = n * 16; for (let i = 0; i < 4; i++) { C[k + i * 4] = r; C[k + i * 4 + 1] = g; C[k + i * 4 + 2] = bl; C[k + i * 4 + 3] = al; }
      n++;
    };
    for (let i = this.list.length - 1; i >= 0; i--) {
      const s = this.list[i];
      s.life -= dt;
      if (s.life <= 0) { this.list[i] = this.list[this.list.length - 1]; this.list.pop(); continue; }
      const f = s.life / s.max;
      if (s.type === 'tracer') {
        s.head += s.speed * dt;
        const h = Math.min(s.head, s.len), t = Math.max(0, s.head - s.tl);
        if (t >= s.len) { s.life = 0; continue; }
        _a.copy(s.dir).multiplyScalar(t).add(s.from); _b.copy(s.dir).multiplyScalar(h).add(s.from);
        write(_a, _b, s.w, s.r, s.g, s.bl, s.al);
      } else if (s.type === 'spark') {
        s.vel.y -= 9.8 * s.grav * dt; s.vel.multiplyScalar(1 - s.drag * dt);
        s.p.addScaledVector(s.vel, dt);
        if (s.p.y < s.floor && s.vel.y < 0) { s.p.y = s.floor; s.vel.y *= -0.35; s.vel.x *= 0.6; s.vel.z *= 0.6; }
        _a.copy(s.p).addScaledVector(s.vel, -s.k); 
        const heat = f;
        write(_a, s.p, s.w, s.r, s.g * (0.4 + 0.6 * heat), s.bl * heat, s.al * Math.min(1, f * 2));
      } else { // beam
        write(s.a, s.b, s.w * (0.4 + 0.6 * f), s.r, s.g, s.bl, s.al * f);
      }
    }
    for (const o of this.once) write(o.a, o.b, o.w, o.r, o.g, o.bl, o.al);
    this.once.length = 0;
    this.mesh.geometry.setDrawRange(0, n * 6);
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.color.needsUpdate = true;
  }
}

class Points {
  constructor(scene, additive, cap = 1500) {
    this.cap = cap; this.list = []; this.additive = additive;
    const g = new THREE.BufferGeometry();
    this.p = new Float32Array(cap * 3); this.c = new Float32Array(cap * 4); this.sz = new Float32Array(cap); this.rt = new Float32Array(cap);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.c, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.sz, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('rot', new THREE.BufferAttribute(this.rt, 1).setUsage(THREE.DynamicDrawUsage));
    this.uniforms = { uScale: { value: 500 }, tMap: { value: additive ? null : misc('smoke') } };
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: this.uniforms,
      vertexShader: `attribute vec4 color; attribute float size; attribute float rot; uniform float uScale; varying vec4 vC; varying float vR;
        void main(){ vC = color; vR = rot; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv; gl_PointSize = min(size * uScale / max(-mv.z, 0.05), 700.0); }`,
      fragmentShader: additive
        ? `varying vec4 vC; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; float a = pow(max(1.0 - r, 0.0), 2.2); gl_FragColor = vec4(vC.rgb * vC.a * a, 1.0); }`
        : `uniform sampler2D tMap; varying vec4 vC; varying float vR; void main(){ vec2 d = gl_PointCoord - 0.5; float c = cos(vR), s = sin(vR); d = mat2(c,-s,s,c) * d; vec4 t = texture2D(tMap, d + 0.5); gl_FragColor = vec4(vC.rgb, vC.a * t.a); }`,
    });
    this.mesh = new THREE.Points(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 6 : 4;
    scene.add(this.mesh);
  }
  add(o) { if (this.list.length < this.cap) this.list.push(o); else { this.list[(Math.random() * this.cap) | 0] = o; } }
  update(dt, scale) {
    this.uniforms.uScale.value = scale;
    let n = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const o = this.list[i];
      o.life -= dt;
      if (o.life <= 0) { this.list[i] = this.list[this.list.length - 1]; this.list.pop(); continue; }
      const f = 1 - o.life / o.max;
      o.vel.y += (o.lift ?? 0) * dt - (o.grav ?? 0) * 9.8 * dt;
      o.vel.multiplyScalar(1 - (o.drag ?? 1) * dt);
      o.p.addScaledVector(o.vel, dt);
      o.rot += (o.rv ?? 0) * dt;
      const j = n * 3, k = n * 4;
      this.p[j] = o.p.x; this.p[j + 1] = o.p.y; this.p[j + 2] = o.p.z;
      const fade = o.fadeIn ? Math.min(1, f / o.fadeIn) * (1 - f) : (1 - f);
      const cf = o.c2 ? f : 0;
      this.c[k] = o.c[0] + (o.c2 ? (o.c2[0] - o.c[0]) * cf : 0);
      this.c[k + 1] = o.c[1] + (o.c2 ? (o.c2[1] - o.c[1]) * cf : 0);
      this.c[k + 2] = o.c[2] + (o.c2 ? (o.c2[2] - o.c[2]) * cf : 0);
      this.c[k + 3] = o.a * fade;
      this.sz[n] = o.s0 + (o.s1 - o.s0) * Math.sqrt(f);
      this.rt[n] = o.rot;
      n++;
    }
    const g = this.mesh.geometry; g.setDrawRange(0, n);
    g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; g.attributes.size.needsUpdate = true; g.attributes.rot.needsUpdate = true;
  }
}

export class FX {
  constructor(scene, world, audio) {
    this.scene = scene; this.world = world; this.audio = audio;
    this.streaks = new Streaks(scene);
    this.glow = new Points(scene, true, 1400);
    this.smokeP = new Points(scene, false, 700);
    // decals
    const dm = new THREE.MeshStandardMaterial({ map: misc('bulletHole'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, roughness: 0.9 });
    this.decals = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), dm, 180); this.decals.count = 0; this.decalI = 0; this.decals.frustumCulled = false;
    this.decals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.decals);
    // casings
    const cg = new THREE.CylinderGeometry(0.0075, 0.0075, 0.04, 6); cg.rotateZ(Math.PI / 2);
    this.casingMesh = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ color: 0xc8a050, metalness: 1, roughness: 0.3 }), 48);
    this.casingMesh.frustumCulled = false; this.casingMesh.count = 0; this.casings = []; this.casingMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.casingMesh);
    // debris
    this.debrisMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.6, roughness: 0.5 }), 220);
    this.debrisMesh.frustumCulled = false; this.debrisMesh.count = 0; this.debris = []; this.debrisMesh.castShadow = true;
    this.debrisMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.debrisMesh.setColorAt(0, new THREE.Color(1, 1, 1));
    scene.add(this.debrisMesh);
    // light pool (fixed count -> no shader recompiles)
    this.lights = [];
    for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffaa55, 0, 18, 2); l.userData = { t: 0, max: 1, i0: 0 }; scene.add(l); this.lights.push(l); }
    this.li = 0;
    this.shakeAdd = 0;
    this.droppedMags = [];
    this.grenades = [];
  }

  light(pos, color, intensity, dur, dist = 18) {
    let l = this.lights.find((x) => x.userData.t <= 0);
    if (!l) { l = this.lights[this.li]; this.li = (this.li + 1) % this.lights.length; }
    l.position.copy(pos); l.color.set(color); l.distance = dist; l.userData.t = dur; l.userData.max = dur; l.userData.i0 = intensity; l.intensity = intensity;
  }

  tracer(from, to, color = [1, 0.75, 0.4], w = 0.035, speed = 420) {
    const dir = _a.subVectors(to, from); const len = dir.length(); if (len < 0.5) return;
    dir.divideScalar(len);
    this.streaks.add({ type: 'tracer', from: from.clone(), dir: dir.clone(), len, head: 0.6, tl: Math.min(6, len * 0.4), speed, w, r: color[0] * 3, g: color[1] * 3, bl: color[2] * 3, al: 1, life: 1, max: 1 });
  }
  beam(a, b, color, w, dur) { this.streaks.add({ type: 'beam', a: a.clone(), b: b.clone(), w, r: color[0], g: color[1], bl: color[2], al: 1, life: dur, max: dur }); }
  line(a, b, color, w, al = 1) { this.streaks.draw(a, b, w, color[0], color[1], color[2], al); }

  sparks(pos, normal, n = 10, color = [3, 1.6, 0.6], speed = 7, opt = {}) {
    const floor = opt.floor ?? this.world.floorY;
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(1.4).add(normal || _c.set(0, 1, 0)).normalize().multiplyScalar(speed * (0.3 + Math.random()));
      const life = (opt.life ?? 0.35) * (0.5 + Math.random());
      this.streaks.add({ type: 'spark', p: pos.clone(), vel: v, grav: opt.grav ?? 1, drag: 2, k: 0.025, w: opt.w ?? 0.018, floor, r: color[0], g: color[1], bl: color[2], al: 1, life, max: life });
    }
  }
  glowPuff(pos, color, size, life, n = 1, spread = 0, vel = 0) {
    for (let i = 0; i < n; i++) {
      this.glow.add({ p: pos.clone().add(new THREE.Vector3((Math.random() - .5) * spread, (Math.random() - .5) * spread, (Math.random() - .5) * spread)),
        vel: new THREE.Vector3((Math.random() - .5), (Math.random() - .5), (Math.random() - .5)).multiplyScalar(vel), c: color, a: 1, s0: size * 0.6, s1: size, life, max: life, drag: 3, rot: 0 });
    }
  }
  smoke(pos, n = 4, color = [0.5, 0.5, 0.5], size = 1, life = 2, a = 0.5, vel = 0.6, lift = 0.4) {
    for (let i = 0; i < n; i++) {
      const L = life * (0.6 + Math.random() * 0.6);
      this.smokeP.add({ p: pos.clone().add(new THREE.Vector3((Math.random() - .5) * size * 0.4, (Math.random() - .5) * size * 0.3, (Math.random() - .5) * size * 0.4)),
        vel: new THREE.Vector3((Math.random() - .5) * vel, Math.random() * vel * 0.5, (Math.random() - .5) * vel), lift, drag: 1.2,
        c: color, a, s0: size * 0.4, s1: size * (1.4 + Math.random()), life: L, max: L, rot: Math.random() * 6, rv: (Math.random() - .5) * 1.2, fadeIn: 0.12 });
    }
  }
  decal(point, normal) {
    _a.copy(point).addScaledVector(normal, 0.012);
    _q.setFromUnitVectors(Z, normal);
    const roll = new THREE.Quaternion().setFromAxisAngle(Z, Math.random() * 6.28); _q.multiply(roll);
    const s = 0.1 + Math.random() * 0.07;
    _m.compose(_a, _q, _s.set(s, s, s));
    this.decals.setMatrixAt(this.decalI, _m);
    this.decalI = (this.decalI + 1) % 180; this.decals.count = Math.max(this.decals.count, this.decalI === 0 ? 180 : this.decalI);
    this.decals.instanceMatrix.needsUpdate = true;
  }
  impact(point, normal, surface = 'hard') {
    this.decal(point, normal);
    const metal = surface === 'metal';
    this.sparks(point, normal, metal ? 12 : 6, [3.2, 1.8, 0.7], metal ? 8 : 5, { floor: point.y - 0.02 });
    this.glowPuff(point.clone().addScaledVector(normal, 0.05), [2.5, 1.6, 0.8], 0.25, 0.06);
    const dust = surface === 'grass' ? [0.35, 0.33, 0.22] : surface === 'ground' ? [0.45, 0.4, 0.33] : [0.6, 0.58, 0.55];
    this.smoke(point.clone().addScaledVector(normal, 0.15), metal ? 1 : 3, dust, 0.45, 0.9, 0.55, 1.2, 0.2);
    this.audio.impact(point, surface);
  }
  hitEnemy(point, normal, color = [0.6, 1.8, 3.2]) {
    this.sparks(point, normal, 14, color, 9, { floor: point.y - 3, life: 0.4 });
    this.sparks(point, normal, 6, [3.5, 2, 0.8], 6, { floor: point.y - 3 });
    this.glowPuff(point, [color[0] * 0.8, color[1] * 0.8, color[2] * 0.8], 0.5, 0.08);
  }
  casing(pos, vel) {
    const c = this.casings.length >= 48 ? this.casings.shift() : {};
    c.p = pos.clone(); c.v = vel.clone(); c.r = new THREE.Euler(Math.random() * 6, Math.random() * 6, 0); c.av = new THREE.Vector3((Math.random() - .5) * 30, (Math.random() - .5) * 30, (Math.random() - .5) * 30);
    c.life = 2.5; c.floor = this.world.groundAt(pos.x, pos.z, pos.y) + 0.008; c.bounced = 0;
    this.casings.push(c);
  }
  dropMag(pos, vel, isPistol = false) {
    if (this.droppedMags.length >= 10) {
      const old = this.droppedMags.shift();
      this.scene.remove(old.mesh); old.mesh.geometry.dispose();
    }
    const g = isPistol ? new THREE.BoxGeometry(0.024, 0.11, 0.04) : new THREE.BoxGeometry(0.03, 0.18, 0.075);
    if (!this._magMat) this._magMat = new THREE.MeshStandardMaterial({ color: 0x262a30, roughness: 0.55, metalness: 0.35 });
    const mesh = new THREE.Mesh(g, this._magMat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.position.copy(pos);
    this.scene.add(mesh);
    this.droppedMags.push({
      mesh, p: pos.clone(), v: vel.clone(),
      r: new THREE.Euler(Math.random() * 2, Math.random() * 6, Math.random() * 2),
      av: new THREE.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 14),
      floor: this.world.groundAt(pos.x, pos.z, pos.y) + 0.018,
      life: 14, bounced: 0,
    });
  }

  throwGrenade(pos, vel, onDetonate) {
    const grp = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.11, 14),
      new THREE.MeshStandardMaterial({ color: 0x2b3632, roughness: 0.42, metalness: 0.65 }),
    );
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.038, 0.022, 14),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(4.0, 1.4, 0.3) }),
    );
    body.castShadow = true;
    grp.add(body, band);
    grp.position.copy(pos);
    this.scene.add(grp);
    this.grenades.push({
      mesh: grp, band, p: pos.clone(), v: vel.clone(),
      r: new THREE.Euler(Math.random(), Math.random(), 0),
      av: new THREE.Vector3((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 16),
      fuse: 1.38, blinkT: 0, onDetonate,
    });
  }
  debrisBurst(pos, color, n = 10, speed = 6, size = 0.12) {
    const col = new THREE.Color(...color);
    for (let i = 0; i < n; i++) {
      const d = this.debris.length >= 220 ? this.debris.shift() : {};
      d.p = pos.clone().add(new THREE.Vector3((Math.random() - .5) * 0.4, (Math.random() - .5) * 0.4, (Math.random() - .5) * 0.4));
      d.v = new THREE.Vector3((Math.random() - .5) * 2, Math.random() * 1.2 + 0.3, (Math.random() - .5) * 2).normalize().multiplyScalar(speed * (0.4 + Math.random()));
      d.r = new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6); d.av = new THREE.Vector3((Math.random() - .5) * 14, (Math.random() - .5) * 14, (Math.random() - .5) * 14);
      d.s = new THREE.Vector3(size * (0.5 + Math.random()), size * (0.3 + Math.random() * 0.6), size * (0.5 + Math.random()));
      d.life = 3 + Math.random() * 2; d.floor = this.world.groundAt(d.p.x, d.p.z, d.p.y); d.col = col.clone().multiplyScalar(0.6 + Math.random() * 0.5); d.smoke = Math.random() < 0.3;
      this.debris.push(d);
    }
  }
  explosion(pos, scale = 1, color = [3, 1.4, 0.4]) {
    this.light(pos, 0xff8a3a, 900 * scale, 0.45, 24 * scale);
    for (let i = 0; i < 18; i++) {
      const L = 0.35 + Math.random() * 0.35;
      this.glow.add({ p: pos.clone().add(new THREE.Vector3((Math.random() - .5), (Math.random() - .5), (Math.random() - .5)).multiplyScalar(0.8 * scale)),
        vel: new THREE.Vector3((Math.random() - .5), Math.random() * 0.8, (Math.random() - .5)).multiplyScalar(6 * scale), drag: 4, lift: 2,
        c: [color[0] * 1.5, color[1] * 1.5, color[2] * 1.5], c2: [1.2, 0.25, 0.05], a: 1, s0: 1.2 * scale, s1: 3.2 * scale, life: L, max: L, rot: 0 });
    }
    this.glowPuff(pos, [6, 4, 2.2], 5 * scale, 0.12);
    this.sparks(pos, new THREE.Vector3(0, 1, 0), 40, [3.5, 1.8, 0.6], 16 * scale, { life: 0.8, grav: 1, w: 0.03 });
    this.smoke(pos, 10, [0.18, 0.17, 0.16], 2.6 * scale, 3.5, 0.7, 2.5 * scale, 0.8);
    this.smoke(pos, 6, [0.35, 0.32, 0.3], 1.8 * scale, 2.2, 0.5, 4 * scale, 0.5);
    for (let i = 0; i < 12; i++) {
      const L = 1 + Math.random(); this.glow.add({ p: pos.clone(), vel: new THREE.Vector3((Math.random() - .5), Math.random(), (Math.random() - .5)).normalize().multiplyScalar(8 + Math.random() * 8), grav: 0.6, drag: 0.8, c: [3, 1.2, 0.3], a: 1, s0: 0.12, s1: 0.05, life: L, max: L, rot: 0 });
    }
    this.audio.explosion(pos, scale);
  }

  update(dt, camera, pxScale) {
    const cam = camera.position;
    this.streaks.update(dt, cam);
    this.glow.update(dt, pxScale);
    this.smokeP.update(dt, pxScale);
    for (const l of this.lights) {
      const u = l.userData; if (u.t > 0) { u.t -= dt; const f = Math.max(0, u.t / u.max); l.intensity = u.i0 * f * f; } else l.intensity = 0;
    }
    // casings
    let n = 0;
    for (let i = this.casings.length - 1; i >= 0; i--) {
      const c = this.casings[i]; c.life -= dt;
      if (c.life <= 0) { this.casings.splice(i, 1); continue; }
      c.v.y -= 9.8 * dt; c.p.addScaledVector(c.v, dt);
      c.r.x += c.av.x * dt; c.r.y += c.av.y * dt; c.r.z += c.av.z * dt;
      if (c.p.y < c.floor) { c.p.y = c.floor; if (c.v.y < -0.5) { if (c.bounced++ < 2 && this.audio.ctx && Math.random() < 0.6) this.audio._tone(this.audio.sfx, this.audio.t, 0.06, 'sine', 4000 + Math.random() * 1500, 3500, 0.04); } c.v.y *= -0.35; c.v.x *= 0.5; c.v.z *= 0.5; c.av.multiplyScalar(0.5); }
    }
    for (const c of this.casings) { _q.setFromEuler(c.r); _m.compose(c.p, _q, _s.set(1.6, 1.6, 1.6)); this.casingMesh.setMatrixAt(n++, _m); }
    this.casingMesh.count = n; this.casingMesh.instanceMatrix.needsUpdate = true;
    // debris
    n = 0;
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i]; d.life -= dt;
      if (d.life <= 0) { this.debris.splice(i, 1); continue; }
      d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt);
      d.r.x += d.av.x * dt; d.r.y += d.av.y * dt; d.r.z += d.av.z * dt;
      const hs = d.s.y * 0.5;
      if (d.p.y < d.floor + hs) { d.p.y = d.floor + hs; d.v.y *= -0.3; d.v.x *= 0.6; d.v.z *= 0.6; d.av.multiplyScalar(0.6); }
      if (d.smoke && Math.random() < dt * 8 && d.life > 2) this.smoke(d.p, 1, [0.15, 0.15, 0.15], 0.5, 1, 0.4, 0.2, 0.6);
    }
    for (const d of this.debris) {
      const k = Math.min(1, d.life * 2);
      _q.setFromEuler(d.r); _m.compose(d.p, _q, _s.copy(d.s).multiplyScalar(k));
      this.debrisMesh.setMatrixAt(n, _m); this.debrisMesh.setColorAt(n, d.col); n++;
    }
    this.debrisMesh.count = n; this.debrisMesh.instanceMatrix.needsUpdate = true; if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;
    // dropped magazines
    for (let i = this.droppedMags.length - 1; i >= 0; i--) {
      const m = this.droppedMags[i]; m.life -= dt;
      if (m.life <= 0) { this.scene.remove(m.mesh); m.mesh.geometry.dispose(); this.droppedMags.splice(i, 1); continue; }
      m.v.y -= 9.8 * dt; m.p.addScaledVector(m.v, dt);
      m.r.x += m.av.x * dt; m.r.y += m.av.y * dt; m.r.z += m.av.z * dt;
      if (m.p.y <= m.floor) {
        m.p.y = m.floor;
        if (Math.abs(m.v.y) > 0.6 && m.bounced++ < 2) this.audio.mech('magDrop');
        m.v.y *= -0.25; m.v.x *= 0.45; m.v.z *= 0.45; m.av.multiplyScalar(0.35);
        m.r.x += (Math.PI / 2 - m.r.x) * Math.min(1, dt * 8);
      }
      m.mesh.position.copy(m.p); m.mesh.rotation.copy(m.r);
    }
    // live bouncing tactical EMP-Frag grenades
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const gr = this.grenades[i];
      gr.fuse -= dt;
      gr.blinkT += dt * (gr.fuse < 0.45 ? 26 : 12);
      gr.band.visible = Math.sin(gr.blinkT) > -0.2;
      if (gr.fuse <= 0) {
        const at = gr.p.clone();
        this.scene.remove(gr.mesh);
        gr.mesh.children.forEach((c) => { c.geometry.dispose(); c.material.dispose(); });
        this.grenades.splice(i, 1);
        this.explosion(at, 1.35, [3.6, 1.8, 0.6]);
        this.glowPuff(at, [1.2, 3.2, 4.5], 6.5, 0.16);
        this.sparks(at, new THREE.Vector3(0, 1, 0), 32, [1.0, 2.8, 4.2], 18, { life: 0.65, grav: 0.6, w: 0.025 });
        gr.onDetonate?.(at);
        continue;
      }
      gr.v.y -= 16.5 * dt;
      const step = gr.v.length() * dt;
      if (step > 1e-4) {
        const dir = gr.v.clone().divideScalar(step / dt);
        const wh = this.world.raycast(gr.p, dir, step + 0.05);
        if (wh) {
          gr.p.copy(wh.point).addScaledVector(wh.normal, 0.045);
          const vn = gr.v.dot(wh.normal);
          if (vn < 0) gr.v.addScaledVector(wh.normal, -1.48 * vn);
          gr.v.multiplyScalar(0.68);
          gr.av.multiplyScalar(0.65);
          if (Math.abs(vn) > 1.2) this.audio.grenadeBounce(gr.p);
        } else {
          gr.p.addScaledVector(gr.v, dt);
        }
      }
      const fy = this.world.groundAt(gr.p.x, gr.p.z, gr.p.y + 0.3) + 0.045;
      if (gr.p.y < fy) {
        gr.p.y = fy;
        if (gr.v.y < -1.1) this.audio.grenadeBounce(gr.p);
        gr.v.y *= -0.42; gr.v.x *= 0.72; gr.v.z *= 0.72; gr.av.multiplyScalar(0.6);
      }
      gr.r.x += gr.av.x * dt; gr.r.y += gr.av.y * dt; gr.r.z += gr.av.z * dt;
      gr.mesh.position.copy(gr.p); gr.mesh.rotation.copy(gr.r);
    }
  }
}
