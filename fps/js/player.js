// First-person player controller: acceleration-based movement, sprint/crouch/jump, head bob, landing dip,
// trauma camera shake, recoil offsets, regenerating health and touch aim-assist.
import * as THREE from '../vendor/three.module.min.js';

const _f = new THREE.Vector3(), _r = new THREE.Vector3(), _w = new THREE.Vector3();

export class Player {
  constructor(game) {
    this.g = game;
    this.body = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), r: 0.32, h: 1.75, step: 0.55, onGround: false };
    this.yaw = 0; this.pitch = 0;
    this.maxHp = 100; this.hp = 100;
    this.eye = 1.62; this.crouching = false;
    this.bob = 0; this.bobAmt = 0; this.land = 0; this.landV = 0;
    this.trauma = 0; this.t = 0;
    this.recoilP = 0; this.recoilY = 0; this.recoilPV = 0; this.recoilYV = 0;
    this.sinceHit = 99; this.alive = true; this.lastStep = 0;
    this.fovBase = 75; this.fov = 75; this.fovPunch = 0;
    this.lean = 0; this.peek = 0; this.slideT = 0; this.slideCd = 0; this.slideDir = new THREE.Vector3();
    this.speedNorm = 0; this.sprinting = false;
    this.prevVy = 0; this.lookDX = 0; this.lookDY = 0;
    this.heartbeatT = 0;
  }

  reset(pos, yaw = 0) {
    this.body.pos.set(pos[0], pos[1] ?? 0, pos[2]); this.body.vel.set(0, 0, 0);
    this.yaw = yaw; this.pitch = 0; this.hp = this.maxHp; this.alive = true; this.trauma = 0; this.sinceHit = 99;
    this.recoilP = this.recoilY = 0; this.crouching = false; this.crouchToggle = false;
    this.peek = 0; this.slideT = 0; this.slideCd = 0;
    this.body.h = 1.75; this.eye = 1.62;
  }

  get eyePos() { return this.g.renderer.camera.position; }
  forward(out = new THREE.Vector3()) { return out.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch)); }

  addShake(x) { this.trauma = Math.min(1, this.trauma + x); }
  kick(p, y) { this.recoilPV += p; this.recoilYV += y; }

  update(dt, input) {
    const g = this.g, b = this.body, w = g.weapons;
    this.t += dt;
    // ---- look ----
    const L = input.consumeLook();
    let sens = g.settings.sens * (w.adsT > 0.5 ? 0.62 : 1);
    if (input.isTouch && g.enemies) {
      const aa = g.enemies.aimAssist(this.eyePos, this.forward(_f), 0.12);
      if (aa) {
        sens *= 0.5 + 0.5 * Math.min(1, aa.angle / 0.12);
        if (input.down('fire') || w.adsT > 0.5) { this.yaw += aa.dYaw * Math.min(1, dt * 3.5); this.pitch += aa.dPitch * Math.min(1, dt * 3.5); }
      }
    }
    const k = 0.0021 * sens;
    this.yaw -= L.x * k; this.pitch -= L.y * k * (g.settings.invertY ? -1 : 1);
    this.pitch = Math.max(-1.52, Math.min(1.52, this.pitch));
    this.lookDX = L.x * k; this.lookDY = L.y * k;

    // ---- move, tactical power-slide & corner peek ----
    const mv = input.moveVec();
    _f.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    _r.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    _w.set(0, 0, 0).addScaledVector(_r, mv.x).addScaledVector(_f, -mv.z);
    const wl = _w.length(); if (wl > 1) _w.divideScalar(wl);

    this.slideCd = Math.max(0, this.slideCd - dt);
    const curHs = Math.hypot(b.vel.x, b.vel.z);
    const canSlide = (this.sprinting || (input.down('sprint') && mv.z < -0.3)) && curHs > 5.4 && b.onGround && this.slideCd <= 0 && this.slideT <= 0;
    if (input.pressed('crouch') && canSlide) {
      this.slideT = 0.72;
      this.slideCd = 1.05;
      this.slideDir.copy(wl > 0.1 ? _w : _f).normalize();
      this.crouchToggle = false;
      this.fovPunch += 3.6;
      g.audio.slide();
    } else if (input.pressed('crouch') && !input.isTouch && this.slideT <= 0) {
      this.crouchToggle = !this.crouchToggle;
    }

    if (this.slideT > 0) {
      this.slideT = Math.max(0, this.slideT - dt);
      this.crouching = true;
    } else {
      const wantCrouch = input.isTouch ? input.down('crouch') : (input.down('crouch') || this.crouchToggle);
      if (input.keys.has('KeyC') || input.keys.has('ControlLeft') || input.keys.has('ControlRight')) this.crouchToggle = false;
      if (wantCrouch) this.crouching = true;
      else if (this.crouching && !g.world.overlaps(b.pos.x, b.pos.y + 0.05, b.pos.z, b.r, 1.75)) this.crouching = false;
    }

    b.h = this.slideT > 0 ? 1.02 : this.crouching ? 1.15 : 1.75;
    // If ADS was toggle-latched (not physically holding RMB) and player pushes W + Shift, smoothly break out of ADS into sprint!
    if (input.adsLatch && !input.mouse.ads && mv.z < -0.5 && input.down('sprint')) {
      input.adsLatch = false;
    }
    const focusHold = w.adsT > 0.72 && input.down('sprint') && mv.z >= -0.45;
    this.focusing = focusHold;
    this.sprinting = this.slideT <= 0 && input.down('sprint') && mv.z < -0.3 && !this.crouching && w.adsT < 0.3 && !w.firingRecently && b.onGround !== false;

    if (this.slideT > 0) {
      const slSpd = 4.0 + 7.4 * (this.slideT / 0.72);
      const tx = this.slideDir.x * slSpd + _r.x * mv.x * 1.8;
      const tz = this.slideDir.z * slSpd + _r.z * mv.x * 1.8;
      const kx = 1 - Math.exp(-16 * dt);
      b.vel.x += (tx - b.vel.x) * kx;
      b.vel.z += (tz - b.vel.z) * kx;
    } else {
      let speed = this.crouching ? 2.85 : this.sprinting ? 8.3 : 5.5;
      if (w.adsT > 0.5) speed *= 0.64;
      const accel = b.onGround ? 15 : 2.8;
      const kx = 1 - Math.exp(-accel * dt);
      b.vel.x += (_w.x * speed - b.vel.x) * kx;
      b.vel.z += (_w.z * speed - b.vel.z) * kx;
    }

    if (input.pressed('jump') && b.onGround) {
      const wasSliding = this.slideT > 0;
      this.slideT = 0;
      b.vel.y = wasSliding ? 6.8 : 6.4;
      if (wasSliding) { b.vel.x *= 1.08; b.vel.z *= 1.08; }
      b.onGround = false; g.audio.footstep('hard', true);
      if (this.crouching && !g.world.overlaps(b.pos.x, b.pos.y + 0.05, b.pos.z, b.r, 1.75)) this.crouching = false;
    }
    b.vel.y -= 19 * dt;
    this.prevVy = b.vel.y;
    const wasGround = b.onGround;
    g.world.moveBody(b, dt);
    if (!wasGround && b.onGround && this.prevVy < -3.5) {
      const h = Math.min(1, -this.prevVy / 12);
      this.landV -= 1.6 * h; g.audio.land(h); this.addShake(0.12 * h);
    }

    // ---- eye / bob / corner peek ----
    const targetEye = this.slideT > 0 ? 0.80 : this.crouching ? 1.05 : 1.62;
    this.eye += (targetEye - this.eye) * Math.min(1, dt * 12);
    const hs = Math.hypot(b.vel.x, b.vel.z);
    this.speedNorm = hs / 8.2;
    const bobK = (b.onGround && this.slideT <= 0) ? Math.min(1, hs / 5.4) : 0;
    this.bobAmt += (bobK - this.bobAmt) * Math.min(1, dt * 8);
    const prevPhase = this.bob;
    this.bob += dt * (this.sprinting ? 13 : 9.5) * Math.max(0.3, bobK);
    if (b.onGround && this.slideT <= 0 && hs > 1 && Math.floor(prevPhase / Math.PI) !== Math.floor(this.bob / Math.PI)) g.audio.footstep(b.surface || g.level?.surface || 'hard', this.sprinting);
    // landing spring
    this.landV += (-this.land * 120 - this.landV * 14) * dt; this.land += this.landV * dt;
    // recoil spring (camera)
    this.recoilP += this.recoilPV * dt; this.recoilY += this.recoilYV * dt;
    this.recoilPV *= Math.exp(-dt * 30); this.recoilYV *= Math.exp(-dt * 30);
    this.recoilP *= Math.exp(-dt * 5.5); this.recoilY *= Math.exp(-dt * 6);
    // strafe lean + Q/E tactical corner peek (collision-safe)
    const side = b.vel.x * _r.x + b.vel.z * _r.z;
    this.lean += (-side * 0.004 - this.lean) * Math.min(1, dt * 6);
    const nearIA = g.step?.type === 'interact' && g.step._ia && Math.hypot(b.pos.x - g.step._ia.pos.x, b.pos.z - g.step._ia.pos.z) < (g.step._ia.r + 0.5);
    const wantPeek = ((input.down('leanR') && !nearIA) ? 1 : 0) - (input.down('leanL') ? 1 : 0);
    this.peek += (wantPeek - this.peek) * Math.min(1, dt * 11);
    let peekDist = 0;
    if (Math.abs(this.peek) > 0.005) {
      const sgn = Math.sign(this.peek);
      const headOrig = new THREE.Vector3(b.pos.x, b.pos.y + this.eye, b.pos.z);
      const pDir = new THREE.Vector3(_r.x * sgn, 0, _r.z * sgn);
      const wh = g.world.raycast(headOrig, pDir, 0.54);
      const maxP = wh ? Math.max(0, wh.t - 0.16) : 0.38;
      peekDist = sgn * Math.min(Math.abs(this.peek) * 0.38, maxP);
    }
    // shake
    this.trauma = Math.max(0, this.trauma - dt * 1.4);
    const sh = this.trauma * this.trauma, t = this.t * 28;
    const sp = sh * 0.05 * (Math.sin(t * 1.1) + Math.sin(t * 2.3 + 1) * 0.5);
    const sy = sh * 0.05 * (Math.sin(t * 1.3 + 2) + Math.sin(t * 2.9 + 3) * 0.5);
    const sr = sh * 0.06 * Math.sin(t * 0.9 + 5);
    // ---- camera ----
    const cam = g.renderer.camera;
    const stab = this.focusing ? 0.25 : 1;
    const bobY = Math.abs(Math.sin(this.bob)) * 0.055 * this.bobAmt * (this.sprinting ? 1.5 : 1) * (1 - w.adsT * 0.88) * stab;
    const bobX = Math.cos(this.bob) * 0.03 * this.bobAmt * (1 - w.adsT * 0.88) * stab;
    const slideTilt = this.slideT > 0 ? -0.105 * Math.min(1, this.slideT / 0.25) : 0;
    cam.position.set(
      b.pos.x + _r.x * (bobX + peekDist),
      b.pos.y + this.eye - bobY + this.land * 0.1 - Math.abs(peekDist) * 0.11,
      b.pos.z + _r.z * (bobX + peekDist),
    );
    cam.rotation.order = 'YXZ';
    cam.rotation.y = this.yaw + this.recoilY + sy;
    cam.rotation.x = this.pitch + this.recoilP + sp;
    cam.rotation.z = sr + this.lean - this.peek * 0.135 + slideTilt + Math.sin(this.bob) * 0.004 * this.bobAmt;
    // fov
    const fovT = this.fovBase * (1 - w.adsT * (1 - w.adsFov)) + (this.sprinting ? 6 : 0) + (this.slideT > 0 ? 4.5 : 0) - (this.focusing ? 2.5 : 0);
    this.fov += (fovT - this.fov) * Math.min(1, dt * 12);
    this.fovPunch *= Math.exp(-dt * 14);
    cam.fov = this.fov + this.fovPunch;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();

    // ---- health regen ----
    this.sinceHit += dt;
    if (this.alive && this.sinceHit > 4 && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + 28 * dt);
    if (this.alive && this.hp < 35) { this.heartbeatT -= dt; if (this.heartbeatT <= 0) { g.audio.heartbeat(); this.heartbeatT = 0.9; } }
    // audio listener
    const AL = g.audio.listener; AL.x = cam.position.x; AL.y = cam.position.y; AL.z = cam.position.z; AL.yaw = this.yaw;
  }

  damage(n, from) {
    if (!this.alive || this.g.godMode) return;
    n *= this.g.settings.diffMul ?? 1;
    this.hp -= n; this.sinceHit = 0;
    this.addShake(Math.min(0.45, 0.12 + n * 0.012));
    this.g.audio.hurt();
    this.g.hurtFlash = Math.min(1, this.g.hurtFlash + 0.35 + n * 0.02);
    if (from) {
      const dx = from.x - this.body.pos.x, dz = from.z - this.body.pos.z;
      const ang = Math.atan2(dx, -dz) + this.yaw; // relative to view, 0 = front
      this.g.hud.damageDir(ang);
    }
    if (this.hp <= 0) { this.hp = 0; this.alive = false; this.g.onPlayerDeath(); }
  }
}
