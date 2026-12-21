// Call-of-Duty Grade Sculpted 3D Firearms, Articulated Hands, & Multi-Stage Tactical Reload System.
// Features:
// - Smooth bevelled CAD extrusions & lathe-turned barrels/cartridges (zero blocky Minecraft boxes)
// - Visible 5.8mm / 9mm / 12ga brass-and-copper cartridges inside magazine feed lips & shotgun loading gate
// - Articulated support hand + dynamic 3D forearm tracking magazine grab, rock-and-lock slap, bolt rack, and shell thumb-loading
// - Tactical Reload vs Empty Hold-Open Reload, Double-Tap R Emergency Speed Reload (3D dropped magazine), & Active Bolt-Slap Sweet Spot
import * as THREE from '../vendor/three.module.min.js';
import { mat as sharedMat, misc, applyWetWeaponShader } from './tex.js';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _d = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);

export const DEFS = {
  rifle: { name: '95式自动步枪', short: 'QBZ-95', auto: true, rpm: 690, dmg: 25, head: 2.25, mag: 30, reserve: 180, range: 220, falloff: [42, 125, 0.62],
    hip: 0.025, ads: 0.0028, bloomPer: 0.0052, bloomMax: 0.046, kickP: 0.64, kickY: 0.21, vmKick: 1.05, reload: 1.95, reloadEmpty: 2.55, adsFov: 0.68, sound: 'rifle', pellets: 1, tracerEvery: 1, shake: 0.065 },
  pistol: { name: '92式手枪', short: 'QSZ-92', auto: false, rpm: 440, dmg: 36, head: 2.45, mag: 15, reserve: 90, range: 120, falloff: [22, 65, 0.6],
    hip: 0.018, ads: 0.0032, bloomPer: 0.010, bloomMax: 0.045, kickP: 0.92, kickY: 0.23, vmKick: 1.32, reload: 1.38, reloadEmpty: 1.78, adsFov: 0.8, sound: 'pistol', pellets: 1, tracerEvery: 1, shake: 0.075 },
  shotgun: { name: '97式霰弹枪', short: 'S-97', auto: false, rpm: 78, dmg: 14, head: 1.65, mag: 7, reserve: 42, range: 72, falloff: [9, 32, 0.36],
    hip: 0.070, ads: 0.050, bloomPer: 0, bloomMax: 0, kickP: 2.45, kickY: 0.5, vmKick: 2.25, reload: 0.50, reloadEmpty: 0.50, adsFov: 0.82, sound: 'shotgun', pellets: 10, tracerEvery: 2, shake: 0.22, pump: 0.56 },
};

function spring(k = 160, c = 18) { return { x: 0, v: 0, k, c, step(dt) { this.v += (-this.k * this.x - this.c * this.v) * dt; this.x += this.v * dt; } }; }
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (t) => { const c = clamp01(t); return c * c * (3 - 2 * c); };
const lerp = (a, b, t) => a + (b - a) * t;

// ---------- Smooth Bevelled CAD Geometry Builders ----------
function roundedRectShape(w, h, r) {
  const hw = Math.max(0.0005, w * 0.5), hh = Math.max(0.0005, h * 0.5);
  const cr = Math.min(r, hw * 0.9, hh * 0.9);
  const s = new THREE.Shape();
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

function bevelBox(w, h, d, r, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const b = Math.min(r, w * 0.28, h * 0.28, d * 0.28);
  const iw = Math.max(0.001, w - 2 * b), ih = Math.max(0.001, h - 2 * b), id = Math.max(0.001, d - 2 * b);
  const g = new THREE.ExtrudeGeometry(roundedRectShape(iw, ih, b * 0.85), {
    depth: id, bevelEnabled: b > 0.0004, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 5,
  });
  g.translate(0, 0, -id * 0.5);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  return mesh;
}

// Extrudes a 2D side silhouette [[z, y], ...] across X width with machined bevels
function sideProfile(pts, width, r, m, x = 0, y = 0, z = 0) {
  const b = Math.min(r, width * 0.3);
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  const id = Math.max(0.001, width - 2 * b);
  const g = new THREE.ExtrudeGeometry(s, { depth: id, bevelEnabled: b > 0.0004, bevelThickness: b, bevelSize: b, bevelSegments: 3 });
  g.translate(0, 0, -id * 0.5);
  g.rotateY(-Math.PI / 2); // shape X -> +Z_world, shape Y -> +Y_world, extrusion Z -> X_world
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(x, y, z);
  return mesh;
}

function cyl(r, len, m, x = 0, y = 0, z = 0, seg = 20, axis = 'z', r2 = r) {
  const g = new THREE.CylinderGeometry(r, r2, len, seg);
  if (axis === 'z') g.rotateX(Math.PI / 2);
  else if (axis === 'x') g.rotateZ(Math.PI / 2);
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(x, y, z);
  return mesh;
}

function tubeBarrel(profile, m, x = 0, y = 0, z = 0, seg = 22) {
  // profile: [[radius, zPos], ...] spun around Z axis
  const pts = profile.map(([rad, zp]) => new THREE.Vector2(rad, zp));
  const g = new THREE.LatheGeometry(pts, seg);
  g.rotateX(Math.PI / 2);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(x, y, z);
  return mesh;
}

function cartridgeRifle(mBrass, mCopper) {
  const g = new THREE.Group();
  // Bottleneck 5.8x42mm brass case + spire-point copper FMJ bullet facing -Z
  g.add(tubeBarrel([[0.0046, 0.020], [0.0048, 0.018], [0.0044, -0.006], [0.0031, -0.011], [0.0031, -0.016]], mBrass));
  g.add(tubeBarrel([[0.0030, -0.016], [0.0027, -0.025], [0.0012, -0.032], [0.0002, -0.035]], mCopper, 0, 0, 0, 14));
  return g;
}

function cartridgePistol(mBrass, mCopper) {
  const g = new THREE.Group();
  g.add(cyl(0.0048, 0.019, mBrass, 0, 0, 0.002, 14, 'z'));
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.0046, 12, 8), mCopper);
  tip.scale.set(1, 1, 1.45); tip.position.set(0, 0, -0.009);
  g.add(tip);
  return g;
}

function shell12Ga(mRed, mBrass, scale = 1) {
  const g = new THREE.Group();
  g.add(cyl(0.0098 * scale, 0.048 * scale, mRed, 0, 0, -0.008 * scale, 16, 'z'));
  g.add(cyl(0.0102 * scale, 0.015 * scale, mBrass, 0, 0, 0.022 * scale, 16, 'z'));
  g.add(cyl(0.0109 * scale, 0.0022 * scale, mBrass, 0, 0, 0.0295 * scale, 16, 'z'));
  return g;
}

// Curved 30-round polymer banana magazine with waffle ribs + steel feed lips + gleaming brass rounds
function buildCurvedRifleMag(m) {
  const grp = new THREE.Group();
  const segs = 6;
  for (let i = 0; i < segs; i++) {
    const t = i / (segs - 1);
    const ang = -0.10 - t * 0.34;
    const yy = -0.018 - i * 0.0285;
    const zz = 0.002 - t * t * 0.038;
    grp.add(bevelBox(0.029, 0.034, 0.071, 0.0045, m.poly2, 0, yy, zz, ang, 0, 0));
    if (i > 0 && i < segs - 1) {
      grp.add(bevelBox(0.0315, 0.007, 0.064, 0.002, m.darkMetal, 0, yy, zz, ang, 0, 0));
    }
  }
  // Flared polymer ranger baseplate
  grp.add(bevelBox(0.033, 0.016, 0.078, 0.004, m.metal, 0, -0.168, -0.042, -0.44, 0, 0));
  // Steel feed lips & follower at top
  grp.add(bevelBox(0.026, 0.016, 0.066, 0.0025, m.darkMetal, 0, 0.002, 0.002, -0.08, 0, 0));
  const rounds = new THREE.Group();
  const r1 = cartridgeRifle(m.brass, m.copper); r1.position.set(0.0045, 0.010, -0.002); r1.rotation.x = -0.06;
  const r2 = cartridgeRifle(m.brass, m.copper); r2.position.set(-0.0045, 0.006, 0.001); r2.rotation.x = -0.06;
  rounds.add(r1, r2);
  grp.add(rounds);
  grp.userData.topRounds = rounds;
  return grp;
}

// Dynamic unit-length forearm cylinder stretched between hand & elbow every frame
function makeDynamicArm(rHand, rElbow, mat) {
  const g = new THREE.CylinderGeometry(rElbow, rHand, 1, 16);
  g.translate(0, 0.5, 0);
  const mesh = new THREE.Mesh(g, mat);
  return mesh;
}
function poseArm(mesh, handPos, elbowPos) {
  const len = Math.max(0.01, handPos.distanceTo(elbowPos));
  mesh.position.copy(handPos);
  _d.subVectors(elbowPos, handPos).divideScalar(len);
  mesh.quaternion.setFromUnitVectors(_up, _d);
  mesh.scale.set(1, len, 1);
}

// Sculpted Tactical Mechanix-Style Gloved Hand with Capsule Fingers & Field Watch
function buildHand(m, x, y, z, rx, ry, rz, s = 1, isLeft = false) {
  const g = new THREE.Group();
  const mir = isLeft ? -1 : 1;
  // Sculpted rounded palm + molded rubber knuckle armor
  g.add(bevelBox(0.054 * s, 0.029 * s, 0.084 * s, 0.011 * s, m.glove, 0, 0, 0));
  g.add(bevelBox(0.048 * s, 0.010 * s, 0.048 * s, 0.004 * s, m.glovePlate, 0, 0.016 * s, -0.004 * s));
  for (let i = 0; i < 4; i++) {
    const fx = (-0.019 + i * 0.0127) * s;
    const lenMul = [0.94, 1.04, 1.0, 0.86][i];
    // Proximal & distal capsule phalanges curled naturally around grip
    const f1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0062 * s, 0.024 * s * lenMul, 6, 10), m.glove);
    f1.rotation.x = 1.15; f1.position.set(fx, -0.006 * s, -0.046 * s);
    g.add(f1);
    const f2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0056 * s, 0.020 * s * lenMul, 6, 10), m.glove);
    f2.rotation.x = 2.05; f2.position.set(fx, -0.022 * s, -0.056 * s);
    g.add(f2);
    g.add(bevelBox(0.009 * s, 0.005 * s, 0.015 * s, 0.002 * s, m.glovePlate, fx, 0.005 * s, -0.040 * s, 0.35, 0, 0));
  }
  // Articulated thumb
  const th1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0072 * s, 0.026 * s, 6, 10), m.glove);
  th1.position.set(mir * 0.028 * s, 0.003 * s, -0.018 * s);
  th1.rotation.set(1.1, mir * -0.45, mir * -0.3);
  g.add(th1);
  const th2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0064 * s, 0.020 * s, 6, 10), m.glove);
  th2.position.set(mir * 0.032 * s, 0.004 * s, -0.040 * s);
  th2.rotation.set(1.45, mir * -0.2, 0);
  g.add(th2);

  // Neoprene wrist cuff
  g.add(cyl(0.030 * s, 0.038 * s, m.glovePlate, 0, -0.002 * s, 0.052 * s, 16, 'z', 0.028 * s));
  if (isLeft) {
    // Detailed round military tactical field watch
    const wGrp = new THREE.Group();
    wGrp.position.set(0.004 * s, 0.026 * s, 0.054 * s);
    wGrp.add(cyl(0.017 * s, 0.009 * s, m.darkMetal, 0, 0, 0, 20, 'y'));
    wGrp.add(cyl(0.0155 * s, 0.010 * s, m.steel, 0, 0.001 * s, 0, 20, 'y'));
    const dial = new THREE.Mesh(new THREE.CircleGeometry(0.0135 * s, 20), m.watch);
    dial.rotation.x = -Math.PI / 2; dial.position.y = 0.0062 * s;
    wGrp.add(dial);
    g.add(wGrp);
  }
  g.position.set(x, y, z);
  g.rotation.set(rx, ry, rz);
  return g;
}

function reticleTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
  g.strokeStyle = '#ff3828'; g.lineWidth = 5;
  g.beginPath(); g.arc(128, 128, 66, 0, Math.PI * 2); g.stroke();
  for (const [x0, y0, x1, y1] of [[128, 36, 128, 64], [128, 192, 128, 220], [36, 128, 64, 128], [192, 128, 220, 128]]) {
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  }
  g.fillStyle = '#ff5838'; g.beginPath(); g.arc(128, 128, 9, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Weapons {
  constructor(game) {
    this.g = game;
    const R = game.renderer;
    this.root = new THREE.Group();
    R.vmScene.add(R.vmCamera);
    R.vmCamera.add(this.root);

    this.hemi = new THREE.HemisphereLight(0xd4e4ff, 0x383028, 1.3); R.vmScene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.1); R.vmScene.add(this.sun); R.vmScene.add(this.sun.target);
    this.camKey = new THREE.PointLight(0xfff5e8, 2.25, 4.2, 1.4); this.camKey.position.set(-0.46, 0.46, 0.20); R.vmCamera.add(this.camKey);
    this.camRim = new THREE.PointLight(0xa8d6ff, 1.85, 4.2, 1.4); this.camRim.position.set(0.52, 0.42, -0.76); R.vmCamera.add(this.camRim);
    this.camFill = new THREE.PointLight(0xdce6ff, 1.15, 3.2, 1.4); this.camFill.position.set(0.28, -0.32, 0.16); R.vmCamera.add(this.camFill);
    this.flashLight = new THREE.PointLight(0xffb060, 0, 3.8, 2); this.root.add(this.flashLight);

    const mt = misc('flash');
    this.flashMat = new THREE.MeshBasicMaterial({ map: mt, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: new THREE.Color(3.6, 2.5, 1.5), side: THREE.DoubleSide, fog: false });

    const baseMetal = sharedMat('metal');
    const baseWood = sharedMat('wood');
    const nm = baseMetal.normalMap, rm = baseMetal.roughnessMap;
    const gunM = (color, rough, metal, ns = 0.3, extra = {}) => {
      const m = new THREE.MeshPhysicalMaterial({
        color, roughness: rough, metalness: metal, normalMap: nm, roughnessMap: rm,
        clearcoat: 0.48, clearcoatRoughness: 0.16, ior: 1.5, envMapIntensity: 1.65, ...extra,
      });
      m.normalScale.set(ns, ns);
      return applyWetWeaponShader(m, 'wet_gun_' + color + '_' + rough);
    };
    this.mats = {
      metal: gunM(0x555e69, 0.30, 0.88, 0.28),
      steel: gunM(0xa2acb8, 0.20, 0.95, 0.20),
      darkMetal: gunM(0x2f353e, 0.36, 0.82, 0.30),
      poly: gunM(0x2a2f37, 0.55, 0.12, 0.42),
      poly2: gunM(0x3a414c, 0.48, 0.18, 0.38),
      accent: gunM(0x626d7a, 0.36, 0.72, 0.25),
      glove: new THREE.MeshStandardMaterial({ color: 0x30353c, roughness: 0.74, metalness: 0.06, normalMap: nm }),
      glovePlate: gunM(0x434a54, 0.40, 0.42, 0.25),
      sleeve: new THREE.MeshStandardMaterial({ color: 0x3d4a35, roughness: 0.86, metalness: 0.02 }),
      wood: new THREE.MeshStandardMaterial({ map: baseWood.map, normalMap: baseWood.normalMap, roughnessMap: baseWood.roughnessMap, color: 0x8c5a38, roughness: 0.46, metalness: 0.04 }),
      brass: gunM(0xdcb45c, 0.22, 0.96, 0.12),
      copper: gunM(0xc97648, 0.26, 0.92, 0.12),
      shellRed: new THREE.MeshStandardMaterial({ color: 0xb8221c, roughness: 0.36, metalness: 0.08 }),
      reticle: new THREE.MeshBasicMaterial({ map: reticleTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: new THREE.Color(3.5, 1.1, 0.9) }),
      lens: new THREE.MeshStandardMaterial({ color: 0x183244, roughness: 0.03, metalness: 0.75, transparent: true, opacity: 0.20 }),
      tritium: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 3.8, 1.0) }),
      fiberRed: new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 0.65, 0.35) }),
      watch: new THREE.MeshStandardMaterial({ color: 0x09161e, emissive: 0x2ad4e8, emissiveIntensity: 1.8, roughness: 0.15, metalness: 0.6 }),
    };

    this.list = {};
    this.list.rifle = this._rifle();
    this.list.pistol = this._pistol();
    this.list.shotgun = this._shotgun();
    for (const k in this.list) { this.list[k].group.visible = false; this.root.add(this.list[k].group); }

    this.owned = ['rifle', 'pistol'];
    this.cur = null; this.curId = null; this.lastId = 'pistol';
    this.state = 'idle'; this.stateT = 0; this.fireT = 0; this.bloom = 0; this.adsT = 0; this.sinceFire = 9; this.shotCount = 0;
    this.pos = new THREE.Vector3(); this.rot = new THREE.Euler();
    this.sp = { kz: spring(240, 22), kx: spring(210, 16), kr: spring(160, 14), ky: spring(180, 18), swayX: spring(90, 13), swayY: spring(90, 13) };
    this.sprintT = 0; this.switchT = 0; this.flashT = 0; this.pumpT = 0; this.needPump = false; this.meleeT = 0;
    this.rlFast = false; this.rlPerfect = false; this.rlDropDone = false; this.lastReloadPress = -9;
    this.adsFov = 0.68; this.firingRecently = false;
    this.grenades = 3; this.maxGrenades = 3; this.grenadeCd = 0; this.grenadeThrowT = 0;
    this.lightOn = true;
    this.tacLight = new THREE.SpotLight(0xfff3de, 0, 36, 0.46, 0.58, 1.35);
    this.tacTarget = new THREE.Object3D();
    this.equip('rifle', true);
  }

  attachWorldLight(scene, defaultOn = false) {
    this.lightOn = defaultOn;
    this.tacLight.intensity = defaultOn ? 46 : 0;
    scene.add(this.tacLight);
    scene.add(this.tacTarget);
    this.tacLight.target = this.tacTarget;
    this.g.hud.setGear?.(this.grenades, this.lightOn);
  }

  toggleLight() {
    this.lightOn = !this.lightOn;
    this.tacLight.intensity = this.lightOn ? 46 : 0;
    this.g.audio.flashlight(this.lightOn);
    this.g.hud.setGear?.(this.grenades, this.lightOn);
    this.g.hud.notify(this.lightOn ? '战术枪灯 · 开启' : '战术枪灯 · 关闭', 'info');
  }

  throwGrenade() {
    if (this.grenades <= 0 || this.grenadeCd > 0 || this.state === 'lower') {
      if (this.grenades <= 0) this.g.hud.notify('战术手雷已耗尽', 'warn');
      return;
    }
    this.grenades--;
    this.grenadeCd = 0.85;
    this.grenadeThrowT = 0.28;
    this.g.audio.grenadePin();
    this.sp.kx.v -= 4.5; this.sp.kr.v += 5.5;
    this.g.player.kick(-0.18, 0.10);
    this.g.hud.setGear?.(this.grenades, this.lightOn);
    const cam = this.g.renderer.camera;
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
    const origin = cam.position.clone().addScaledVector(fwd, 0.45).addScaledVector(right, -0.14).addScaledVector(up, -0.10);
    const vel = fwd.clone().multiplyScalar(17.5).add(new THREE.Vector3(0, 3.6, 0)).addScaledVector(this.g.player.body.vel, 0.55);
    this.g.fx.throwGrenade(origin, vel, (at) => this._onGrenadeBlast(at));
  }

  _onGrenadeBlast(at) {
    const g = this.g, p = g.player;
    const pd = at.distanceTo(p.body.pos);
    p.addShake(Math.max(0.12, 0.72 - pd * 0.035));
    if (pd < 4.5) p.damage((1 - pd / 4.5) * 24, at);
    for (const e of [...g.enemies.list]) {
      if (!e.alive || e.type === 'target') continue;
      const ed = e.body.pos.distanceTo(at);
      if (ed < 8.5) {
        const fall = 1 - (ed / 8.5) * 0.65;
        const dmg = 290 * fall;
        const dir = e.body.pos.clone().sub(at).normalize();
        e.stunT = Math.max(e.stunT || 0, 1.9 * fall);
        g.enemies.damage(e, dmg, dir, e.body.pos.clone().setY(e.body.pos.y + 0.8), false, { normal: dir });
      }
    }
    g.world.query(at.x - 6, at.z - 6, at.x + 6, at.z + 6, (c) => {
      if (c.active && c.tag === 'barrel' && c._detonate) setTimeout(() => c._detonate(), 60);
    });
  }

  setSleeve(color) { this.mats.sleeve.color.set(color); }
  setLighting(L) {
    this.hemi.color.set(L.sky ?? 0xbcd0ff); this.hemi.groundColor.set(L.ground ?? 0x383c44).lerp(new THREE.Color(0x505866), 0.35); this.hemi.intensity = Math.max(1.35, L.hemi ?? 1.35);
    this.sun.color.set(L.sunColor ?? 0xffffff); this.sun.intensity = Math.max(1.45, L.sun ?? 2); this.sunDir = new THREE.Vector3(...(L.sunDir || [0.3, 0.8, 0.2])).normalize();
  }

  // ---------- 1. QBZ-95 Bullpup Assault Rifle (Sculpted) ----------
  _rifle() {
    const m = this.mats, g = new THREE.Group();
    // Ergonomic sculpted bullpup lower receiver & stock silhouette
    g.add(sideProfile([
      [0.29, 0.065], [0.29, -0.078], [0.22, -0.072], [0.14, -0.052], [-0.10, -0.050],
      [-0.14, -0.026], [-0.37, -0.022], [-0.38, 0.036], [-0.12, 0.052], [0.27, 0.068],
    ], 0.056, 0.0065, m.poly));
    // Chamfered upper receiver & cheekpiece
    g.add(bevelBox(0.060, 0.044, 0.39, 0.008, m.poly2, 0, 0.066, 0.08));
    g.add(bevelBox(0.048, 0.016, 0.37, 0.004, m.metal, 0, 0.091, 0.07));
    // Ribbed rubber buttpad
    g.add(bevelBox(0.063, 0.146, 0.026, 0.006, m.darkMetal, 0, -0.005, 0.296));
    // Stamped steel side receiver cover + takedown pins + fire selector
    g.add(bevelBox(0.062, 0.040, 0.165, 0.004, m.darkMetal, 0, 0.028, 0.025));
    for (const z of [-0.045, 0.08, 0.195]) g.add(cyl(0.0042, 0.065, m.steel, 0, 0.018, z, 12, 'x'));
    g.add(bevelBox(0.007, 0.012, 0.028, 0.002, m.accent, -0.032, 0.010, 0.145, 0.25, 0, 0));

    // Recessed ejection port + reciprocating brushed-steel bolt carrier & knurled charging handle
    g.add(bevelBox(0.008, 0.021, 0.076, 0.002, m.darkMetal, 0.027, 0.054, 0.045));
    const bolt = new THREE.Group(); bolt.position.set(0, 0.054, 0.045);
    bolt.add(bevelBox(0.018, 0.019, 0.070, 0.003, m.steel, 0.021, 0, 0));
    bolt.add(cyl(0.0045, 0.026, m.steel, 0.032, 0.022, -0.022, 14, 'x'));
    bolt.add(cyl(0.0068, 0.012, m.darkMetal, 0.043, 0.022, -0.022, 14, 'x'));
    g.add(bolt);

    // Contoured polymer handguard with oval cooling ports
    g.add(bevelBox(0.054, 0.072, 0.265, 0.011, m.poly, 0, 0.016, -0.245));
    g.add(bevelBox(0.057, 0.026, 0.245, 0.006, m.poly2, 0, 0.043, -0.24));
    for (let i = 0; i < 5; i++) {
      const zz = -0.155 - i * 0.038;
      g.add(bevelBox(0.060, 0.009, 0.020, 0.003, m.darkMetal, 0, 0.043, zz));
      g.add(bevelBox(0.058, 0.009, 0.018, 0.003, m.poly2, 0, -0.016, zz));
    }

    // Swept QBZ-95 carry handle + machined Picatinny top rail
    g.add(sideProfile([[0.09, 0.09], [0.065, 0.132], [0.04, 0.132], [0.055, 0.09]], 0.022, 0.003, m.darkMetal));
    g.add(sideProfile([[-0.13, 0.09], [-0.15, 0.132], [-0.18, 0.132], [-0.165, 0.09]], 0.022, 0.003, m.darkMetal));
    g.add(bevelBox(0.028, 0.016, 0.285, 0.0035, m.metal, 0, 0.131, -0.042));
    for (let i = 0; i < 13; i++) g.add(bevelBox(0.031, 0.0055, 0.0105, 0.0015, m.steel, 0, 0.141, 0.08 - i * 0.02));
    // Hooded front sight post + glowing green tritium insert
    g.add(sideProfile([[-0.32, 0.085], [-0.335, 0.125], [-0.355, 0.125], [-0.365, 0.085]], 0.018, 0.003, m.darkMetal));
    g.add(cyl(0.0014, 0.003, m.tritium, 0, 0.120, -0.342, 8, 'z'));

    // Sculpted Rounded Holographic Reflex Sight (EOTech/Holosun style curved shroud)
    const sight = new THREE.Group(); sight.position.set(0, 0.144, -0.045);
    sight.add(bevelBox(0.037, 0.014, 0.080, 0.0035, m.darkMetal, 0, 0.005, 0));
    sight.add(cyl(0.0055, 0.008, m.steel, 0.021, 0.014, 0.010, 14, 'x')); // knurled windage knob
    sight.add(cyl(0.0045, 0.006, m.steel, 0.0, 0.049, 0.012, 14, 'y')); // elevation dial
    sight.add(bevelBox(0.005, 0.036, 0.064, 0.002, m.metal, -0.018, 0.027, -0.004));
    sight.add(bevelBox(0.005, 0.036, 0.064, 0.002, m.metal, 0.018, 0.027, -0.004));
    sight.add(bevelBox(0.041, 0.006, 0.064, 0.0025, m.metal, 0, 0.045, -0.004));
    const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.031, 0.031), m.lens); lens.position.set(0, 0.026, -0.018); sight.add(lens);
    const ret = new THREE.Mesh(new THREE.PlaneGeometry(0.0135, 0.0135), m.reticle); ret.position.set(0, 0.026, -0.017); sight.add(ret);
    g.add(sight);

    // Turned steel barrel, gas block, tactical PEQ/light module & ported birdcage flash hider
    g.add(tubeBarrel([
      [0.0125, -0.36], [0.0108, -0.38], [0.0108, -0.56], [0.0155, -0.57],
      [0.0165, -0.575], [0.0165, -0.635], [0.012, -0.638], [0.008, -0.638],
    ], m.steel, 0, 0.020, 0, 22));
    g.add(cyl(0.0068, 0.13, m.metal, 0, 0.052, -0.43, 14));
    g.add(bevelBox(0.022, 0.048, 0.030, 0.004, m.darkMetal, 0, 0.036, -0.48));
    // Flash hider machined ports
    for (let i = 0; i < 3; i++) g.add(bevelBox(0.035, 0.005, 0.012, 0.001, m.poly, 0, 0.022, -0.59 - i * 0.014));
    // Tactical laser/illuminator pod
    g.add(bevelBox(0.022, 0.026, 0.078, 0.005, m.darkMetal, 0.035, 0.022, -0.305));
    g.add(cyl(0.0075, 0.015, m.steel, 0.035, 0.022, -0.350, 14));

    // Ergonomic angled pistol grip, integral bullpup fore-guard & curved trigger
    g.add(bevelBox(0.033, 0.114, 0.048, 0.009, m.poly2, 0, -0.096, -0.12, 0.28));
    g.add(sideProfile([[-0.06, -0.05], [-0.14, -0.05], [-0.175, -0.11], [-0.155, -0.12], [-0.07, -0.07]], 0.014, 0.003, m.darkMetal));
    g.add(cyl(0.003, 0.024, m.steel, 0, -0.052, -0.102, 8, 'y'));

    // Detachable curved 30-round polymer magazine with gleaming 5.8mm brass rounds!
    const magHome = new THREE.Vector3(0, -0.052, 0.074);
    const mag = buildCurvedRifleMag(m);
    mag.position.copy(magHome);
    g.add(mag);

    // Right hand (stays on pistol grip) + Independent Articulated Left Hand & Dynamic Forearm!
    const lHomePos = new THREE.Vector3(-0.012, -0.030, -0.285);
    const lHomeRot = new THREE.Euler(-0.1, 0.12, 1.12);
    const rH = buildHand(m, 0.012, -0.085, -0.115, 0.3, 0, -1.2, 1, false);
    const lH = buildHand(m, lHomePos.x, lHomePos.y, lHomePos.z, lHomeRot.x, lHomeRot.y, lHomeRot.z, 1, true);
    g.add(rH, lH);
    const rElbow = new THREE.Vector3(0.16, -0.32, 0.18), lElbow = new THREE.Vector3(-0.22, -0.33, 0.02);
    const rArm = makeDynamicArm(0.031, 0.045, m.sleeve), lArm = makeDynamicArm(0.031, 0.045, m.sleeve);
    poseArm(rArm, new THREE.Vector3(0.025, -0.105, -0.085), rElbow);
    poseArm(lArm, lHomePos, lElbow);
    g.add(rArm, lArm);

    const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.02, -0.642); g.add(muzzle);
    const eject = new THREE.Object3D(); eject.position.set(0.042, 0.054, 0.045); g.add(eject);
    const flash = this._flash(1.05); flash.position.copy(muzzle.position); g.add(flash);
    return {
      id: 'rifle', def: DEFS.rifle, group: g, mag: DEFS.rifle.mag, reserve: DEFS.rifle.reserve,
      parts: { mag, bolt, lH, lArm, reticle: ret }, magHome, lHomePos, lHomeRot, lElbow, muzzle, eject, flash,
      hip: new THREE.Vector3(0.145, -0.162, -0.335), ads: new THREE.Vector3(0, -0.170, -0.23), hipRot: new THREE.Euler(0.0, 0.045, 0),
    };
  }

  // ---------- 2. QSZ-92 Service Pistol (Sculpted) ----------
  _pistol() {
    const m = this.mats, g = new THREE.Group();
    const slide = new THREE.Group();
    // Rounded bevelled machined slide + top anti-glare rib
    slide.add(bevelBox(0.0295, 0.033, 0.194, 0.0055, m.metal, 0, 0.002, -0.05));
    slide.add(bevelBox(0.020, 0.005, 0.186, 0.0015, m.steel, 0, 0.019, -0.05));
    // Cut ejection port window + angled serrations
    slide.add(bevelBox(0.012, 0.015, 0.044, 0.001, m.poly, 0.010, 0.010, -0.034));
    for (let i = 0; i < 7; i++) {
      slide.add(bevelBox(0.0315, 0.023, 0.0032, 0.0008, m.darkMetal, 0, 0.0, 0.032 - i * 0.0075, 0.18));
      if (i < 4) slide.add(bevelBox(0.0315, 0.019, 0.0032, 0.0008, m.darkMetal, 0, 0.0, -0.105 - i * 0.0075, 0.18));
    }
    // Glowing 3-dot tritium night sights
    slide.add(bevelBox(0.005, 0.008, 0.011, 0.0012, m.darkMetal, 0, 0.023, -0.136));
    slide.add(cyl(0.0014, 0.002, m.tritium, 0, 0.0245, -0.130, 8, 'z'));
    slide.add(bevelBox(0.020, 0.009, 0.011, 0.0015, m.darkMetal, 0, 0.023, 0.034));
    slide.add(cyl(0.0013, 0.002, m.tritium, -0.006, 0.0245, 0.040, 8, 'z'));
    slide.add(cyl(0.0013, 0.002, m.tritium, 0.006, 0.0245, 0.040, 8, 'z'));
    g.add(slide);

    // Exposed brass/titanium barrel hood & crown
    g.add(bevelBox(0.017, 0.016, 0.046, 0.003, m.brass, 0.003, 0.009, -0.034));
    g.add(tubeBarrel([[0.0074, -0.135], [0.0074, -0.153], [0.0048, -0.153]], m.steel, 0, 0.002, 0, 18));

    // Ergonomic polymer frame + beavertail + underbarrel SureFire-style tactical light
    g.add(bevelBox(0.0285, 0.024, 0.176, 0.0045, m.poly, 0, -0.025, -0.046));
    g.add(bevelBox(0.025, 0.021, 0.062, 0.005, m.darkMetal, 0, -0.041, -0.105));
    g.add(tubeBarrel([[0.0095, -0.132], [0.0102, -0.143], [0.008, -0.144]], m.steel, 0, -0.041, 0, 16));
    // Sculpted grip with stippled side panels & trigger guard
    g.add(bevelBox(0.030, 0.108, 0.048, 0.0085, m.poly2, 0, -0.083, 0.020, 0.22));
    g.add(bevelBox(0.0325, 0.076, 0.035, 0.005, m.poly, 0, -0.083, 0.020, 0.22));
    g.add(bevelBox(0.009, 0.009, 0.054, 0.0025, m.darkMetal, 0, -0.052, -0.040));
    g.add(cyl(0.0025, 0.018, m.steel, 0, -0.039, -0.028, 8, 'y'));
    const hammer = bevelBox(0.006, 0.015, 0.012, 0.002, m.steel, 0, 0.009, 0.050, -0.42);
    g.add(hammer);

    // Detachable steel magazine with 9mm brass round visible at top!
    const magHome = new THREE.Vector3(0, -0.088, 0.020);
    const mag = new THREE.Group(); mag.position.copy(magHome);
    mag.add(bevelBox(0.0235, 0.098, 0.039, 0.0035, m.metal, 0, -0.045, 0.008, 0.22));
    mag.add(bevelBox(0.0285, 0.011, 0.046, 0.0025, m.darkMetal, 0, -0.095, 0.019, 0.22));
    const topRound = cartridgePistol(m.brass, m.copper);
    topRound.position.set(0, 0.006, -0.003); topRound.rotation.x = 0.05;
    mag.add(topRound);
    mag.userData.topRounds = topRound;
    g.add(mag);

    const lHomePos = new THREE.Vector3(-0.020, -0.088, 0.014);
    const lHomeRot = new THREE.Euler(0.3, 0.05, 1.32);
    const rH = buildHand(m, 0.011, -0.080, 0.020, 0.3, 0, -1.3, 0.95, false);
    const lH = buildHand(m, lHomePos.x, lHomePos.y, lHomePos.z, lHomeRot.x, lHomeRot.y, lHomeRot.z, 0.95, true);
    g.add(rH, lH);
    const rElbow = new THREE.Vector3(0.15, -0.30, 0.30), lElbow = new THREE.Vector3(-0.18, -0.31, 0.28);
    const rArm = makeDynamicArm(0.030, 0.043, m.sleeve), lArm = makeDynamicArm(0.030, 0.043, m.sleeve);
    poseArm(rArm, new THREE.Vector3(0.025, -0.095, 0.045), rElbow);
    poseArm(lArm, lHomePos, lElbow);
    g.add(rArm, lArm);

    const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.002, -0.165); g.add(muzzle);
    const eject = new THREE.Object3D(); eject.position.set(0.020, 0.016, -0.034); g.add(eject);
    const flash = this._flash(0.75); flash.position.copy(muzzle.position); g.add(flash);
    return {
      id: 'pistol', def: DEFS.pistol, group: g, mag: DEFS.pistol.mag, reserve: DEFS.pistol.reserve,
      parts: { mag, slide, hammer, lH, lArm }, magHome, lHomePos, lHomeRot, lElbow, muzzle, eject, flash,
      hip: new THREE.Vector3(0.112, -0.142, -0.345), ads: new THREE.Vector3(0, -0.025, -0.29), hipRot: new THREE.Euler(0.02, 0.05, 0),
    };
  }

  // ---------- 3. S-97 Tactical Pump Shotgun (Sculpted + Shell Thumb-Loading Rig) ----------
  _shotgun() {
    const m = this.mats, g = new THREE.Group();
    // Rounded machined steel receiver + chrome bolt + bottom chrome shell carrier lifter
    g.add(bevelBox(0.048, 0.074, 0.215, 0.009, m.metal, 0, 0, 0.0));
    g.add(bevelBox(0.036, 0.010, 0.195, 0.0025, m.darkMetal, 0, 0.040, 0.0));
    const bolt = bevelBox(0.012, 0.022, 0.074, 0.0025, m.steel, 0.019, 0.010, -0.012);
    g.add(bolt);
    // Chrome bottom loading gate / carrier lifter (visible when flipped to reload!)
    const lifter = bevelBox(0.024, 0.005, 0.085, 0.0015, m.steel, 0, -0.035, -0.01);
    g.add(lifter);

    // Tactical 4-shell side-saddle carrier with detailed 12-gauge brass-head shells
    g.add(bevelBox(0.007, 0.038, 0.116, 0.002, m.darkMetal, -0.026, 0.004, 0.010));
    for (let i = 0; i < 4; i++) {
      const sh = shell12Ga(m.shellRed, m.brass, 0.86);
      sh.rotation.x = Math.PI / 2;
      sh.position.set(-0.033, 0.012, -0.032 + i * 0.026);
      g.add(sh);
    }

    // Heavy barrel + tubular magazine + barrel clamp + ventilated rib + glowing fiber-optic bead
    g.add(tubeBarrel([[0.0155, -0.10], [0.0142, -0.25], [0.0142, -0.612], [0.0110, -0.614]], m.metal, 0, 0.023, 0, 22));
    g.add(cyl(0.0128, 0.455, m.darkMetal, 0, -0.012, -0.328, 18));
    g.add(cyl(0.0138, 0.022, m.steel, 0, -0.012, -0.560, 18)); // knurled mag tube endcap
    g.add(bevelBox(0.030, 0.054, 0.022, 0.004, m.darkMetal, 0, 0.006, -0.485));
    g.add(bevelBox(0.009, 0.006, 0.505, 0.0015, m.darkMetal, 0, 0.041, -0.352));
    for (let i = 0; i < 10; i++) g.add(bevelBox(0.008, 0.006, 0.014, 0.001, m.metal, 0, 0.035, -0.14 - i * 0.045));
    g.add(cyl(0.0022, 0.012, m.fiberRed, 0, 0.045, -0.596, 10));

    // Ribbed walnut pump forend + dual steel action bars
    const pump = new THREE.Group(); pump.position.set(0, -0.013, -0.25);
    pump.add(cyl(0.0245, 0.165, m.wood, 0, 0, 0, 20));
    for (let i = 0; i < 7; i++) pump.add(cyl(0.0256, 0.0055, m.darkMetal, 0, 0, -0.070 + i * 0.023, 20));
    pump.add(bevelBox(0.005, 0.007, 0.16, 0.001, m.steel, 0.018, 0.006, 0.14));
    pump.add(bevelBox(0.005, 0.007, 0.16, 0.001, m.steel, -0.018, 0.006, 0.14));
    g.add(pump);

    // Sculpted walnut stock & recoil pad
    g.add(sideProfile([
      [0.08, 0.028], [0.16, -0.015], [0.39, -0.005], [0.39, -0.095], [0.17, -0.075], [0.11, -0.095], [0.07, -0.038],
    ], 0.043, 0.008, m.wood));
    g.add(bevelBox(0.045, 0.094, 0.022, 0.006, m.poly, 0, -0.048, 0.398));
    g.add(bevelBox(0.011, 0.011, 0.062, 0.0025, m.darkMetal, 0, -0.050, 0.05));

    // 3D shell held by left hand during shell-by-shell thumb loading!
    const loadShell = shell12Ga(m.shellRed, m.brass, 0.95);
    loadShell.visible = false;
    g.add(loadShell);

    const lHomePos = new THREE.Vector3(-0.008, -0.042, -0.25);
    const lHomeRot = new THREE.Euler(-0.1, 0.08, 1.18);
    const rH = buildHand(m, 0.012, -0.072, 0.105, 0.35, 0, -1.2, 1, false);
    const lH = buildHand(m, lHomePos.x, lHomePos.y, lHomePos.z, lHomeRot.x, lHomeRot.y, lHomeRot.z, 1, true);
    g.add(rH, lH);
    const rElbow = new THREE.Vector3(0.16, -0.32, 0.36), lElbow = new THREE.Vector3(-0.22, -0.32, -0.02);
    const rArm = makeDynamicArm(0.031, 0.045, m.sleeve), lArm = makeDynamicArm(0.031, 0.045, m.sleeve);
    poseArm(rArm, new THREE.Vector3(0.026, -0.094, 0.125), rElbow);
    poseArm(lArm, lHomePos, lElbow);
    g.add(rArm, lArm);

    const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.023, -0.62); g.add(muzzle);
    const eject = new THREE.Object3D(); eject.position.set(0.035, 0.018, -0.012); g.add(eject);
    const flash = this._flash(1.55); flash.position.copy(muzzle.position); g.add(flash);
    return {
      id: 'shotgun', def: DEFS.shotgun, group: g, mag: DEFS.shotgun.mag, reserve: DEFS.shotgun.reserve,
      parts: { pump, bolt, lifter, loadShell, lH, lArm }, lHomePos, lHomeRot, lElbow, muzzle, eject, flash,
      hip: new THREE.Vector3(0.145, -0.156, -0.315), ads: new THREE.Vector3(0, -0.047, -0.24), hipRot: new THREE.Euler(0, 0.04, 0),
    };
  }

  _flash(s = 1) {
    const f = new THREE.Group();
    const a = new THREE.Mesh(new THREE.PlaneGeometry(0.18 * s, 0.18 * s), this.flashMat); f.add(a);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(0.08 * s, 0.34 * s), this.flashMat); b.rotation.x = Math.PI / 2; b.position.z = -0.13 * s; f.add(b);
    const c = b.clone(); c.rotation.set(0, Math.PI / 2, Math.PI / 2); f.add(c);
    f.visible = false; return f;
  }

  _syncVM() {
    const R = this.g.renderer;
    R.vmCamera.position.copy(R.camera.position);
    R.vmCamera.quaternion.copy(R.camera.quaternion);
    R.vmCamera.updateMatrixWorld(true);
  }

  give(id) { if (!this.owned.includes(id)) this.owned.push(id); const w = this.list[id]; w.reserve = Math.max(w.reserve, w.def.reserve); }
  refill() {
    for (const id of this.owned) { const w = this.list[id]; w.mag = w.def.mag; w.reserve = w.def.reserve; }
    this.grenades = this.maxGrenades;
    this._hud();
  }
  addAmmo(frac = 0.5) {
    for (const id of this.owned) { const w = this.list[id]; w.reserve = Math.min(w.def.reserve * 1.5, w.reserve + Math.ceil(w.def.mag * frac * (id === 'shotgun' ? 1.5 : 2))); }
    this.grenades = Math.min(this.maxGrenades, this.grenades + 1);
    this._hud();
  }
  snapshot() { const s = {}; for (const id of this.owned) s[id] = [this.list[id].mag, this.list[id].reserve]; return { owned: [...this.owned], s, cur: this.curId }; }
  restore(sn) { this.owned = [...sn.owned]; for (const id in sn.s) { this.list[id].mag = sn.s[id][0]; this.list[id].reserve = sn.s[id][1]; } this.equip(sn.cur || 'rifle', true); }

  _resetRig(w) {
    if (!w) return;
    if (w.parts.mag && w.magHome) {
      w.parts.mag.position.copy(w.magHome);
      w.parts.mag.rotation.set(0, 0, 0);
      if (w.parts.mag.userData.topRounds) w.parts.mag.userData.topRounds.visible = w.mag > 0;
    }
    if (w.parts.loadShell) w.parts.loadShell.visible = false;
    if (w.parts.lifter) w.parts.lifter.rotation.x = 0;
    if (w.parts.lH && w.lHomePos) {
      w.parts.lH.position.copy(w.lHomePos);
      w.parts.lH.rotation.copy(w.lHomeRot);
      poseArm(w.parts.lArm, w.parts.lH.position, w.lElbow);
    }
    this.g.hud.setReloadHud(false);
  }

  equip(id, instant = false) {
    if (!this.owned.includes(id) || (id === this.curId && !instant)) return;
    this.g.input?.cancelAds?.();
    this._resetRig(this.cur);
    if (instant) {
      for (const k in this.list) this.list[k].group.visible = false;
      this.cur = this.list[id]; this.curId = id; this.cur.group.visible = true;
      this.cur.group.position.copy(this.cur.hip); this.cur.group.rotation.copy(this.cur.hipRot);
      this._resetRig(this.cur);
      this.state = 'idle'; this.switchT = 0; this._hud(); return;
    }
    this.pendingId = id; this.state = 'lower'; this.stateT = 0.17; this.g.audio.mech('switch');
  }

  _hud() {
    if (this.cur) this.g.hud.setAmmo(this.cur.mag, this.cur.reserve, this.cur.def.name, this.cur.def.short);
    this.g.hud.setGear?.(this.grenades, this.lightOn);
  }

  // Spawn a tumbling 3D spent magazine into the world
  _dropSpentMag(w) {
    if (!w.parts.mag) return;
    this._syncVM();
    w.group.updateMatrixWorld(true);
    w.parts.mag.getWorldPosition(_v);
    const cam = this.g.renderer.camera;
    _v2.set((Math.random() - 0.5) * 0.6, -1.2, -0.5).applyQuaternion(cam.quaternion);
    _v2.add(this.g.player.body.vel.clone().multiplyScalar(0.6));
    this.g.fx.dropMag(_v, _v2, w.id === 'pistol');
  }

  startReload(fast = false) {
    const w = this.cur;
    if (!w || this.state === 'lower' || this.state === 'raise' || w.mag >= w.def.mag || w.reserve <= 0) return;

    // If already reloading: check Double-Tap R Emergency Speed Reload OR Active Bolt-Slap Sweet Spot!
    if (this.state === 'reload' && w.id !== 'shotgun') {
      const f = this.stateT / this.reloadDur;
      // 1) Double-Tap R in first 32%: switch to Emergency Speed Reload (tumbles partial mag to floor, +32% speed!)
      if (!this.rlFast && f < 0.34) {
        this.rlFast = true;
        this.reloadDur *= 0.68;
        this.stateT *= 0.68;
        if (!this.rlDropDone) { this.rlDropDone = true; this._dropSpentMag(w); }
        this.g.audio.mech('magOut');
        this.g.player.kick(0.28, 0.14);
        this.g.hud.notify('⚡ 战术弃匣快换！', 'info');
        return;
      }
      // 2) Active Reload Sweet-Spot (56% - 76%): slap mag/bolt home immediately!
      if (!this.rlPerfect && f >= 0.56 && f <= 0.78) {
        this.rlPerfect = true;
        this.g.audio.mech('perfect');
        this.sp.kx.v += 7.5; this.sp.kz.v -= 4.0;
        this.g.player.kick(0.45, -0.18);
        this.g.player.addShake(0.14);
        // Jump right to final 0.14s settle and fill magazine
        this.stateT = this.reloadDur * 0.89;
        this.reloadEvents = [];
        if (w.parts.mag?.userData.topRounds) w.parts.mag.userData.topRounds.visible = true;
        this.g.hud.notify('⚡ 完美卡点上膛！', 'good');
        return;
      }
      return;
    }
    if (this.state !== 'idle') return;

    this.g.input?.cancelAds?.();
    this.state = 'reload';
    this.reloadEmpty = w.mag === 0;
    this.rlFast = fast;
    this.rlPerfect = false;
    this.rlDropDone = false;
    this.stateT = 0;

    if (w.id === 'shotgun') {
      this.reloadDur = w.def.reload;
      this.needPump = this.reloadEmpty;
      this.reloadEvents = [];
      this.g.audio.mech('switch');
    } else {
      const base = this.reloadEmpty ? w.def.reloadEmpty : w.def.reload;
      this.reloadDur = fast ? base * 0.68 : base;
      this.reloadEvents = [
        [0.14, 'magRelease', () => { this.sp.kr.v += 4.5; this.g.player.kick(0.14, 0.08); }],
        [0.24, 'magOut', () => {
          this.sp.kx.v -= 3.8; this.g.player.kick(-0.26, 0.12);
          if (w.parts.mag?.userData.topRounds && this.reloadEmpty) w.parts.mag.userData.topRounds.visible = false;
          if ((this.reloadEmpty || this.rlFast) && !this.rlDropDone) { this.rlDropDone = true; this._dropSpentMag(w); }
        }],
        [0.42, 'pouch', () => { if (w.parts.mag?.userData.topRounds) w.parts.mag.userData.topRounds.visible = true; }],
        [0.62, 'magIn', () => { this.sp.kx.v += 6.5; this.sp.kz.v -= 2.5; this.g.player.kick(0.42, -0.14); this.g.player.addShake(0.09); }],
        ...(this.reloadEmpty ? [
          [0.78, 'boltBack', () => {
            this.sp.kz.v += 4.2; this.g.player.kick(0.32, 0.20);
            if (w.id === 'rifle' && w.parts.bolt) w.parts.bolt.position.z = 0.112;
          }],
          [0.88, 'boltSlam', () => {
            this.sp.kz.v -= 4.5; this.sp.kx.v -= 2.2; this.g.player.kick(-0.25, -0.12); this.g.player.addShake(0.08);
            if (w.id === 'pistol' && w.parts.slide) w.parts.slide.position.z = 0;
          }],
        ] : []),
      ];
    }
  }

  // Computes CoD MW19 multi-stage weapon & left-hand choreography offsets during reload
  _poseReload(w, f, gunPosOff, gunRotOff) {
    const lH = w.parts.lH;
    if (w.id === 'shotgun') {
      // Flip shotgun 55 deg & lift forward into frame to expose bottom chrome loading gate + thumb each 12ga shell in!
      const sf = f; // 0..1 per shell
      gunPosOff.set(-0.065, 0.11, -0.12);
      gunRotOff.set(0.24, 0.36, -0.96);

      const sh = w.parts.loadShell;
      sh.visible = true;
      if (sf < 0.45) {
        // Left hand brings fresh red/brass 12ga shell up from belt toward loading gate
        const k = smooth(sf / 0.45);
        lH.position.set(lerp(-0.11, -0.022, k), lerp(-0.22, -0.072, k), lerp(0.05, 0.035, k));
        lH.rotation.set(lerp(0.6, 0.35, k), 0.3, 1.45);
        sh.position.set(lH.position.x + 0.020, lH.position.y + 0.024, lH.position.z - 0.028);
        sh.rotation.set(-0.25 + 0.22 * k, 0.15 * (1 - k), 0);
        w.parts.lifter.rotation.x = 0;
      } else if (sf < 0.80) {
        // Thumb pushes 12ga shell forward past the chrome carrier lifter into magazine tube!
        const k = smooth((sf - 0.45) / 0.35);
        lH.position.set(-0.016, lerp(-0.072, -0.048, k), lerp(0.035, -0.028, k));
        lH.rotation.set(0.22, 0.2, 1.38);
        sh.position.set(0, lerp(-0.042, -0.015, k), lerp(0.01, -0.085, k));
        sh.rotation.set(-0.04, 0, 0);
        w.parts.lifter.rotation.x = Math.sin(k * Math.PI) * 0.32;
        if (k > 0.82) sh.visible = false;
      } else {
        sh.visible = false;
        const k = smooth((sf - 0.80) / 0.20);
        lH.position.set(lerp(-0.016, -0.08, k), lerp(-0.048, -0.16, k), lerp(-0.028, 0.02, k));
        w.parts.lifter.rotation.x = 0;
      }
      poseArm(w.parts.lArm, lH.position, w.lElbow);
      this.g.hud.setReloadHud(true, w.mag / w.def.mag, `装填霰弹 ${w.mag}/${w.def.mag}`, '左键随时开火打断', null);
      return;
    }

    const empty = this.reloadEmpty;
    const endMag = empty ? 0.70 : 0.86;
    const mag = w.parts.mag, mh = w.magHome;

    if (w.id === 'rifle') {
      // Lift & push bullpup forward-left into camera frustum so rear magwell, brass rounds & left hand are centerpiece!
      if (f < 0.15) {
        const k = smooth(f / 0.15);
        gunPosOff.set(-0.08 * k, 0.165 * k, -0.22 * k);
        gunRotOff.set(0.18 * k, 0.40 * k, 0.52 * k);
      } else if (f < endMag) {
        const k = smooth((f - 0.15) / (endMag - 0.15));
        const slap = f > 0.62 ? Math.sin(Math.min(1, ((f - 0.62) / (endMag - 0.62)) * 1.7) * Math.PI) : 0;
        gunPosOff.set(-0.08, 0.165 - Math.sin(k * Math.PI) * 0.01 + slap * 0.024, -0.22);
        gunRotOff.set(0.18 + slap * 0.07, 0.40, 0.52);
      } else if (empty && f < 0.92) {
        // Level & tilt slightly left so top-right reciprocating steel charging handle & left hand rack are front-and-center!
        const k = smooth((f - endMag) / (0.92 - endMag));
        gunPosOff.set(lerp(-0.08, -0.055, k), lerp(0.165, 0.105, k), lerp(-0.22, -0.17, k));
        gunRotOff.set(0.12, lerp(0.40, 0.22, k), lerp(0.52, -0.26, Math.sin(k * Math.PI)));
      } else {
        const st = empty ? 0.92 : endMag;
        const k = 1 - smooth((f - st) / Math.max(0.05, 1 - st));
        gunPosOff.set(-0.08 * k, 0.165 * k, -0.22 * k);
        gunRotOff.set(0.18 * k, 0.40 * k, 0.52 * k);
      }

      // Articulated Left Hand + Curved Magazine Rock-and-Lock Trajectory
      if (f < 0.15) {
        // Support hand moves from forend back to grasp curved magazine
        const k = smooth(f / 0.15);
        lH.position.lerpVectors(w.lHomePos, _v.set(-0.018, -0.145, 0.062), k);
        lH.rotation.set(lerp(w.lHomeRot.x, 0.35, k), lerp(w.lHomeRot.y, 0.25, k), lerp(w.lHomeRot.z, 1.38, k));
        mag.position.copy(mh); mag.rotation.set(0, 0, 0);
      } else if (f < 0.38) {
        // Rock forward & pull curved magazine down out of bullpup magwell toward pouch
        const k = smooth((f - 0.15) / 0.23);
        mag.position.set(mh.x - 0.015 * k, mh.y - 0.26 * k, mh.z - 0.065 * k);
        mag.rotation.set(-0.52 * k, 0, 0.18 * k);
        lH.position.set(mag.position.x - 0.016, mag.position.y - 0.088, mag.position.z - 0.01);
        lH.rotation.set(0.45, 0.25, 1.42);
      } else if (f < 0.62) {
        // Bring fresh brass-topped magazine up from chest rig, hook front lug at angle
        const k = smooth((f - 0.38) / 0.24);
        mag.position.set(lerp(-0.03, mh.x, k), lerp(mh.y - 0.28, mh.y - 0.022, k), lerp(mh.z - 0.05, mh.z - 0.018, k));
        mag.rotation.set(lerp(-0.48, -0.24, k), 0, lerp(0.22, 0.04, k));
        lH.position.set(mag.position.x - 0.016, mag.position.y - 0.095, mag.position.z - 0.012);
        lH.rotation.set(0.38, 0.22, 1.38);
      } else if (f < endMag) {
        // Rock rear lug up and PALM-SLAP baseplate home!
        const k = smooth((f - 0.62) / (endMag - 0.62));
        mag.position.set(mh.x, lerp(mh.y - 0.022, mh.y, Math.min(1, k * 2.2)), lerp(mh.z - 0.018, mh.z, Math.min(1, k * 2.2)));
        mag.rotation.set(lerp(-0.24, 0, Math.min(1, k * 2.2)), 0, 0);
        const slap = Math.sin(Math.min(1, k * 1.6) * Math.PI);
        lH.position.set(-0.016, mh.y - 0.135 + slap * 0.032, mh.z - 0.018);
        lH.rotation.set(0.55, 0.2, 1.52);
      } else if (empty && f < 0.92) {
        // Left hand arcs over top of receiver to grab charging handle and RACK IT BACK!
        mag.position.copy(mh); mag.rotation.set(0, 0, 0);
        const sub = (f - endMag) / (0.92 - endMag);
        if (sub < 0.42) {
          const k = smooth(sub / 0.42);
          lH.position.set(lerp(-0.016, 0.028, k), lerp(mh.y - 0.12, 0.078, k), lerp(mh.z - 0.01, 0.025, k));
          lH.rotation.set(0.15, -0.25, 0.85);
        } else if (sub < 0.76) {
          const k = smooth((sub - 0.42) / 0.34);
          w.parts.bolt.position.z = lerp(0.045, 0.112, k);
          lH.position.set(0.032, 0.078, lerp(0.025, 0.092, k));
          lH.rotation.set(0.2, -0.3, 0.82);
        } else {
          const k = smooth((sub - 0.76) / 0.24);
          w.parts.bolt.position.z = lerp(0.112, 0.045, Math.min(1, k * 2.5));
          lH.position.lerpVectors(_v.set(0.032, 0.078, 0.092), w.lHomePos, k);
          lH.rotation.set(lerp(0.2, w.lHomeRot.x, k), lerp(-0.3, w.lHomeRot.y, k), lerp(0.82, w.lHomeRot.z, k));
        }
      } else {
        mag.position.copy(mh); mag.rotation.set(0, 0, 0);
        const st = empty ? 0.92 : endMag;
        const k = smooth((f - st) / Math.max(0.05, 1 - st));
        lH.position.lerpVectors(_v.set(-0.016, mh.y - 0.12, mh.z - 0.01), w.lHomePos, k);
        lH.rotation.set(lerp(0.45, w.lHomeRot.x, k), lerp(0.2, w.lHomeRot.y, k), lerp(1.4, w.lHomeRot.z, k));
      }
    } else {
      // QSZ-92 Pistol Tactical / Empty Slide-Lock Reload (lifted forward into view)
      const gripDirY = -0.97, gripDirZ = 0.22;
      if (f < 0.18) {
        const k = smooth(f / 0.18);
        gunPosOff.set(-0.055 * k, 0.095 * k, -0.09 * k);
        gunRotOff.set(0.24 * k, 0.34 * k, 0.60 * k);
        lH.position.lerpVectors(w.lHomePos, _v.set(-0.08, -0.22, 0.08), k);
      } else if (f < 0.36) {
        // Spent mag shoots straight out along 22-deg grip angle
        const k = smooth((f - 0.18) / 0.18);
        gunPosOff.set(-0.055, 0.095, -0.09); gunRotOff.set(0.24, 0.34, 0.60);
        mag.position.set(mh.x, mh.y + gripDirY * 0.24 * k, mh.z + gripDirZ * 0.24 * k);
        lH.position.set(-0.09, -0.26, 0.08);
      } else if (f < 0.62) {
        // Left hand brings fresh 9mm magazine up to grip baseplate
        const k = smooth((f - 0.36) / 0.26);
        gunPosOff.set(-0.055, 0.095, -0.09); gunRotOff.set(0.24, 0.34, 0.60);
        mag.position.set(mh.x, mh.y + gripDirY * 0.22 * (1 - k), mh.z + gripDirZ * 0.22 * (1 - k));
        lH.position.set(-0.014, mag.position.y - 0.088, mag.position.z + 0.02);
        lH.rotation.set(0.45, 0.15, 1.48);
      } else if (f < endMag) {
        // Palm heel SLAPS baseplate home!
        const k = smooth((f - 0.62) / (endMag - 0.62));
        mag.position.copy(mh);
        const slap = Math.sin(Math.min(1, k * 1.8) * Math.PI);
        gunPosOff.set(-0.055, 0.095 + slap * 0.02, -0.09);
        gunRotOff.set(0.24 + slap * 0.09, 0.34, 0.60);
        lH.position.set(-0.014, mh.y - 0.09 + slap * 0.024, mh.z + 0.02);
      } else if (empty && f < 0.92) {
        // Overhand slide rack / slide-stop release slamming locked slide forward into battery!
        mag.position.copy(mh);
        const sub = (f - endMag) / (0.92 - endMag);
        gunPosOff.set(-0.045, 0.075, -0.08);
        gunRotOff.set(0.14, 0.24, 0.25);
        if (sub < 0.55) {
          const k = smooth(sub / 0.55);
          lH.position.set(-0.012, lerp(mh.y - 0.08, 0.028, k), lerp(mh.z + 0.02, 0.01, k));
          lH.rotation.set(0.1, -0.2, 0.72);
          w.parts.slide.position.z = lerp(0.036, 0.045, k);
        } else {
          const k = smooth((sub - 0.55) / 0.45);
          w.parts.slide.position.z = lerp(0.045, 0, Math.min(1, k * 2.6));
          lH.position.lerpVectors(_v.set(-0.012, 0.028, 0.01), w.lHomePos, k);
          lH.rotation.set(lerp(0.1, w.lHomeRot.x, k), lerp(-0.2, w.lHomeRot.y, k), lerp(0.72, w.lHomeRot.z, k));
        }
      } else {
        mag.position.copy(mh);
        const st = empty ? 0.92 : endMag;
        const k = smooth((f - st) / Math.max(0.05, 1 - st));
        gunPosOff.set(-0.055 * (1 - k), 0.095 * (1 - k), -0.09 * (1 - k));
        gunRotOff.set(0.24 * (1 - k), 0.34 * (1 - k), 0.60 * (1 - k));
        lH.position.lerpVectors(_v.set(-0.014, mh.y - 0.085, mh.z + 0.02), w.lHomePos, k);
        lH.rotation.set(lerp(0.45, w.lHomeRot.x, k), lerp(0.15, w.lHomeRot.y, k), lerp(1.48, w.lHomeRot.z, k));
      }
    }

    poseArm(w.parts.lArm, lH.position, w.lElbow);

    // Update interactive CoD Tactical Reload HUD Bar
    const stage = this.rlPerfect
      ? '⚡ 完美上膛'
      : f < 0.36 ? (this.rlFast ? '⚡ 弃匣快退' : '退出弹匣') : f < endMag ? '推入新匣' : '拉栓上膛';
    const tip = this.rlPerfect
      ? '快换完成'
      : (!this.rlFast && f < 0.32) ? '再按 R 弃匣快换' : (f >= 0.52 && f <= 0.78) ? '⚡ 立即按 R 拍栓！' : (empty ? '空仓挂机' : '战术换弹');
    const mode = this.rlPerfect ? 'perfect' : this.rlFast ? 'fast' : '';
    this.g.hud.setReloadHud(true, f, stage, tip, [0.56, 0.78], mode);
  }

  _melee() {
    if (this.meleeT > 0 || this.state === 'lower') return;
    this.meleeT = 0.36; this.meleeHit = false;
    this.g.audio.mech('pump');
    this.g.player.addShake(0.12);
  }

  update(dt, input) {
    const g = this.g, w = this.cur, p = g.player;
    if (!w) return;
    this._syncVM();
    this.sinceFire += dt; this.fireT -= dt;
    this.grenadeCd = Math.max(0, this.grenadeCd - dt);
    this.grenadeThrowT = Math.max(0, this.grenadeThrowT - dt);
    this.bloom = Math.max(0, this.bloom - dt * (w.def.bloomMax * 3 + 0.02));
    if (input.pressed('melee')) this._melee();
    if (input.pressed('grenade')) this.throwGrenade();
    if (input.pressed('light')) this.toggleLight();

    if (this.state === 'idle' || this.state === 'reload') {
      let want = null;
      if (input.pressed('w1')) want = 'rifle'; if (input.pressed('w2')) want = 'pistol'; if (input.pressed('w3')) want = 'shotgun';
      if (input.pressed('switch') || input.pressed('next') || input.pressed('prev')) {
        const i = this.owned.indexOf(this.curId); const d = input.pressed('prev') ? -1 : 1;
        want = this.owned[(i + d + this.owned.length) % this.owned.length];
      }
      if (want && want !== this.curId && this.owned.includes(want)) { this.lastId = this.curId; this.equip(want); }
    }
    const wantAds = input.down('ads') && this.state !== 'lower' && this.state !== 'raise' && !p.sprinting && this.meleeT <= 0;
    this.adsT += ((wantAds && this.state !== 'reload' ? 1 : 0) - this.adsT) * Math.min(1, dt * (wantAds ? 13 : 10));
    this.adsFov = w.def.adsFov;
    this.firingRecently = input.down('fire') || this.sinceFire < 0.3;

    if (input.pressed('reload')) {
      const now = g.time;
      const doubleTap = now - this.lastReloadPress < 0.32;
      this.lastReloadPress = now;
      this.startReload(doubleTap && this.state === 'idle');
    }

    const rlPos = new THREE.Vector3(), rlRot = new THREE.Euler();

    if (this.state === 'lower') {
      this.stateT -= dt; this.switchT = Math.min(1, this.switchT + dt / 0.17);
      if (this.stateT <= 0) {
        this.cur.group.visible = false; this.cur = this.list[this.pendingId]; this.curId = this.pendingId;
        this.cur.group.visible = true; this._resetRig(this.cur);
        this.state = 'raise'; this.stateT = 0.25; this._hud();
      }
    } else if (this.state === 'raise') {
      this.stateT -= dt; this.switchT = Math.max(0, this.stateT / 0.25);
      if (this.stateT <= 0) { this.state = 'idle'; this.switchT = 0; }
    } else if (this.state === 'reload') {
      this.stateT += dt;
      if (w.id === 'shotgun') {
        const sf = Math.min(1, this.stateT / this.reloadDur);
        if (this.stateT >= this.reloadDur * 0.56 && !this._shellInserted) {
          this._shellInserted = true;
          w.mag++; w.reserve--;
          this.g.audio.mech('shell');
          this.sp.kx.v += 3.8; this.sp.kz.v -= 1.8;
          p.kick(0.20, 0.07);
          this._hud();
        }
        this._poseReload(w, sf, rlPos, rlRot);
        if (this.stateT >= this.reloadDur) {
          this._shellInserted = false;
          this.stateT = 0;
          if (w.mag >= w.def.mag || w.reserve <= 0) {
            this.state = 'idle'; this._resetRig(w);
            if (this.needPump) { this.pumpT = 0.001; this.pumpSnd = false; this.needPump = false; }
          }
        }
        if (input.pressed('fire') && w.mag > 0) { this._shellInserted = false; this.state = 'idle'; this._resetRig(w); }
      } else {
        const f = Math.min(1, this.stateT / this.reloadDur);
        while (this.reloadEvents.length && f >= this.reloadEvents[0][0]) {
          const ev = this.reloadEvents.shift();
          this.g.audio.mech(ev[1]);
          ev[2]?.();
        }
        this._poseReload(w, f, rlPos, rlRot);
        if (this.stateT >= this.reloadDur) {
          const need = w.def.mag - w.mag;
          const take = Math.min(need, w.reserve);
          w.mag += take; w.reserve -= take;
          this.state = 'idle';
          this._resetRig(w);
          this._hud();
        }
      }
    }

    // Pump action & support hand tracking pump forend!
    if (this.pumpT > 0) {
      this.pumpT += dt; const f = this.pumpT / w.def.pump;
      const cyc = Math.sin(Math.min(1, f) * Math.PI);
      if (w.parts.pump) w.parts.pump.position.z = -0.25 + cyc * 0.095;
      if (w.parts.bolt) w.parts.bolt.position.z = -0.012 + cyc * 0.058;
      if (w.id === 'shotgun' && this.state === 'idle') {
        w.parts.lH.position.set(w.lHomePos.x, w.lHomePos.y, -0.25 + cyc * 0.095);
        poseArm(w.parts.lArm, w.parts.lH.position, w.lElbow);
      }
      if (f > 0.24 && !this.pumpSnd) {
        this.g.audio.mech('pump'); this.pumpSnd = true;
        p.kick(0.22, -0.08);
        if (!this._pumpDry) this._eject(this.cur);
        this._pumpDry = false;
      }
      if (f >= 1) { this.pumpT = 0; this.pumpSnd = false; if (w.id === 'shotgun') this._resetRig(w); }
    }

    // Bolt & pistol slide hold-open on empty mag, snappy return otherwise
    if (w.id === 'rifle' && w.parts.bolt && !(this.state === 'reload' && this.reloadEmpty && this.stateT / this.reloadDur > 0.70)) {
      const targetZ = w.mag === 0 && this.state === 'idle' ? 0.095 : 0.045;
      w.parts.bolt.position.z += (targetZ - w.parts.bolt.position.z) * Math.min(1, dt * 34);
    }
    if (w.id === 'pistol' && w.parts.slide && !(this.state === 'reload' && this.reloadEmpty && this.stateT / this.reloadDur > 0.70)) {
      const targetZ = (w.mag === 0 && (this.state === 'idle' || (this.state === 'reload' && this.stateT / this.reloadDur <= 0.70))) ? 0.036 : 0;
      w.parts.slide.position.z += (targetZ - w.parts.slide.position.z) * Math.min(1, dt * 30);
    }

    let meleeZ = 0, meleeX = 0, meleeRot = 0;
    if (this.meleeT > 0) {
      this.meleeT -= dt;
      const f = 1 - Math.max(0, this.meleeT) / 0.36;
      const swing = Math.sin(f * Math.PI);
      meleeZ = -swing * 0.18; meleeX = -swing * 0.08; meleeRot = swing * 0.55;
      if (f > 0.35 && !this.meleeHit) {
        this.meleeHit = true;
        const cam = g.renderer.camera;
        const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
        const eh = g.enemies.raycast(cam.position.clone(), fwd, 2.5);
        const wh = g.world.raycast(cam.position.clone(), fwd, 2.2);
        if (eh && (!wh || eh.t < wh.t)) { g.enemies.damage(eh.enemy, 90, fwd, eh.point, eh.part === 'head', eh); p.addShake(0.22); }
        else if (wh) { g.fx.impact(wh.point, wh.normal, wh.collider.surface || 'hard'); p.addShake(0.12); }
      }
    }

    const S = this.sp; for (const k in S) S[k].step(dt);
    const swayStab = p.focusing ? 0.25 : 1;
    S.swayX.v += -p.lookDX * 18 * swayStab; S.swayY.v += -p.lookDY * 18 * swayStab;
    this.sprintT += ((p.sprinting && this.state !== 'reload' ? 1 : 0) - this.sprintT) * Math.min(1, dt * 9);
    const a = this.adsT, ia = 1 - a;
    const slideK = p.slideT > 0 ? Math.min(1, p.slideT / 0.22) * ia : 0;
    const throwK = this.grenadeThrowT > 0 ? Math.sin((this.grenadeThrowT / 0.28) * Math.PI) : 0;
    const bob = p.bob, bk = p.bobAmt * (p.sprinting ? 1.8 : 1) * (1 - a * 0.92) * swayStab;
    const wCur = this.cur;
    this.pos.lerpVectors(wCur.hip, wCur.ads, a);
    this.pos.add(rlPos);
    this.pos.x += Math.cos(bob) * 0.012 * bk + S.swayX.x * 0.02 * (1 - a * 0.78) + meleeX - this.sprintT * 0.05 - slideK * 0.035;
    this.pos.y += -Math.abs(Math.sin(bob)) * 0.014 * bk + S.swayY.x * 0.02 * (1 - a * 0.78) - p.land * 0.04 - (p.body.onGround ? 0 : 0.01) - this.switchT * 0.3 - this.sprintT * 0.04 - slideK * 0.025 - throwK * 0.06 + Math.sin(p.t * 1.6) * 0.0026 * ia * swayStab;
    this.pos.z += S.kz.x * 0.06 * (1 - a * 0.45) + meleeZ + this.sprintT * 0.04;

    wCur.group.position.copy(this.pos);
    wCur.group.rotation.set(
      wCur.hipRot.x * ia + rlRot.x + S.kx.x * 0.12 + S.swayY.x * 0.24 * (1 - a * 0.65) - this.switchT * 0.9 - this.sprintT * 0.35 + slideK * 0.10 - throwK * 0.25 + Math.sin(bob * 2) * 0.01 * bk - meleeRot * 0.4,
      wCur.hipRot.y * ia + rlRot.y + S.swayX.x * 0.28 * (1 - a * 0.65) + this.sprintT * 0.75 + S.ky.x * 0.05 + meleeRot,
      rlRot.z + S.kr.x * 0.06 + this.sprintT * 0.35 - slideK * 0.36 - (p.peek || 0) * 0.18 * ia + S.swayX.x * 0.2 * (1 - a * 0.65) + p.lean * 2 - meleeRot * 0.5,
    );
    wCur.group.updateMatrixWorld(true);

    // True Collimator Holographic Red-Dot Parallax (reticle stays projected toward infinity inside optic glass!)
    if (wCur.parts.reticle) {
      wCur.parts.reticle.position.x = THREE.MathUtils.clamp(-S.swayX.x * 0.11 - S.ky.x * 0.008, -0.011, 0.011);
      wCur.parts.reticle.position.y = THREE.MathUtils.clamp(0.026 - S.swayY.x * 0.11 + S.kx.x * 0.009, 0.015, 0.037);
      const rs = 1.0 + a * 0.18;
      wCur.parts.reticle.scale.set(rs, rs, 1);
    }

    // Update Weapon-Mounted Tactical Spotlight in World Space
    if (this.tacLight) {
      this.tacLight.intensity = (this.lightOn && g.state === 'play') ? 46 : 0;
      if (this.tacLight.intensity > 0) {
        wCur.muzzle.getWorldPosition(_v);
        this.tacLight.position.copy(_v);
        const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(g.renderer.camera.quaternion);
        this.tacTarget.position.copy(_v).addScaledVector(fwd, 16);
      }
    }

    const canFire = this.state === 'idle' && this.fireT <= 0 && this.pumpT === 0 && this.sprintT < 0.35 && this.meleeT <= 0;
    const trig = wCur.def.auto ? input.down('fire') : input.pressed('fire');
    if (trig && canFire) {
      if (wCur.mag > 0) this._fire(wCur, p);
      else { this.g.audio.mech('empty'); this.fireT = 0.25; if (wCur.reserve > 0) this.startReload(false); else this.g.hud.notify('弹药耗尽 · 按 1/2/3 切换武器', 'warn'); }
    }
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) { wCur.flash.visible = false; this.flashLight.intensity = 0; } }

    this.flashLight.position.copy(this.pos).add(_v.set(0, 0.05, -0.45));
    const vc = g.renderer.vmCamera; const vf = 56 - a * 8; if (Math.abs(vc.fov - vf) > 0.05) { vc.fov = vf; vc.updateProjectionMatrix(); }
    if (this.sunDir) { this.sun.position.copy(vc.position).addScaledVector(this.sunDir, 10); this.sun.target.position.copy(vc.position); }
    g.hud.setSpread(this._spread(wCur, p), a, this.state === 'reload');
  }

  _spread(w, p) {
    const d = w.def; const a = this.adsT;
    return Math.max(0.001, (d.hip * (1 - a) + d.ads * a) * (1 + p.speedNorm * 1.5 * (1 - a * 0.6) + (p.body.onGround ? 0 : 2.3) - (p.crouching ? 0.3 : 0)) + this.bloom);
  }

  _eject(w) {
    this._syncVM();
    w.group.updateMatrixWorld(true);
    w.eject.getWorldPosition(_v);
    const cam = this.g.renderer.camera;
    _v2.set(1.7 + Math.random() * 0.9, 1.5 + Math.random() * 0.8, 0.25).applyQuaternion(cam.quaternion);
    _v2.add(this.g.player.body.vel.clone().multiplyScalar(0.8));
    this.g.fx.casing(_v, _v2);
  }

  _fire(w, p) {
    const g = this.g, d = w.def, cam = g.renderer.camera;
    w.mag--; this.fireT = 60 / d.rpm; this.sinceFire = 0; this.shotCount++;
    g.stats.shots += 1;
    const spread = this._spread(w, p);
    this.bloom = Math.min(d.bloomMax, this.bloom + d.bloomPer);
    const origin = cam.position.clone();
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    w.muzzle.getWorldPosition(_v); const muzzleW = _v.clone();
    let anyHit = false;
    for (let i = 0; i < d.pellets; i++) {
      const r = Math.sqrt(Math.random()) * spread, th = Math.random() * Math.PI * 2;
      const dir = fwd.clone().addScaledVector(right, Math.cos(th) * r).addScaledVector(up, Math.sin(th) * r).normalize();
      const res = this._ray(origin, dir, d);
      if (res.enemy) anyHit = true;
      if (i % d.tracerEvery === 0 && (this.shotCount % d.tracerEvery === 0 || d.pellets > 1)) {
        const from = muzzleW.clone().addScaledVector(dir, 0.18);
        g.fx.tracer(from, res.point, [1, 0.76, 0.4], d.pellets > 1 ? 0.016 : 0.025, 480);
      }
    }
    if (anyHit) g.stats.hits++;

    g.audio.shot(d.sound);
    w.flash.visible = true; w.flash.rotation.z = Math.random() * Math.PI; const fs = 0.85 + Math.random() * 0.55; w.flash.scale.set(fs, fs, fs);
    this.flashT = 0.046; this.flashLight.intensity = 7.5;
    g.fx.light(muzzleW, 0xffb060, d.pellets > 1 ? 75 : 38, 0.065, 11);
    g.fx.sparks(muzzleW.clone().addScaledVector(fwd, 0.12), fwd, d.pellets > 1 ? 12 : 4, [3.6, 2.1, 0.8], d.pellets > 1 ? 14 : 10, { life: 0.11, grav: 0.3, w: 0.011 });
    const S = this.sp, k = d.vmKick * (1 - this.adsT * 0.45);
    S.kz.v += 5.8 * k; S.kx.v += 9.5 * k; S.kr.v += (Math.random() - 0.5) * 14 * k; S.ky.v += (Math.random() - 0.5) * 6 * k;
    const ak = 1 - this.adsT * 0.35;
    p.kick(d.kickP * ak * (0.82 + Math.random() * 0.36), (Math.random() - 0.42) * d.kickY * ak);
    p.addShake(d.shake * (1 - this.adsT * 0.45));
    p.fovPunch += d.pellets > 1 ? 2.6 : 0.8;
    g.shotAberr = Math.max(g.shotAberr || 0, d.pellets > 1 ? 0.95 : 0.32);

    if (w.id === 'shotgun') {
      if (w.mag > 0) { this.pumpT = 0.001; this.pumpSnd = false; this._pumpDry = false; }
      else { this._eject(w); this._pumpDry = true; }
    } else this._eject(w);
    if (w.id === 'rifle' && w.parts.bolt) w.parts.bolt.position.z = 0.108;
    if (w.id === 'pistol' && w.parts.slide) w.parts.slide.position.z = 0.038;
    if (w.mag === 0 && w.parts.mag?.userData.topRounds) w.parts.mag.userData.topRounds.visible = false;
    g.fx.smoke(muzzleW.clone().addScaledVector(fwd, 0.28), d.pellets > 1 ? 2 : 1, [0.62, 0.62, 0.64], 0.22, 0.55, 0.15, 0.45, 0.3);
    g.hud.fireKick(d.pellets > 1);
    this._hud();
    if (w.mag === 0 && w.reserve > 0) setTimeout(() => { if (this.cur === w && this.state === 'idle') this.startReload(false); }, 260);
  }

  _ray(origin, dir, d) {
    const g = this.g;
    const eh = g.enemies.raycast(origin, dir, d.range);
    const wh = g.world.raycast(origin, dir, d.range);
    if (eh && (!wh || eh.t < wh.t)) {
      const t = eh.t; const fo = d.falloff; const fall = t <= fo[0] ? 1 : t >= fo[1] ? fo[2] : 1 - (1 - fo[2]) * (t - fo[0]) / (fo[1] - fo[0]);
      const head = eh.part === 'head';
      const dmg = d.dmg * fall * (head ? d.head : 1) * (eh.mult || 1);
      g.enemies.damage(eh.enemy, dmg, dir, eh.point, head, eh);
      return { point: eh.point, enemy: eh.enemy };
    }
    if (wh) {
      const surf = wh.collider.surface || 'hard';
      g.fx.impact(wh.point, wh.normal, surf);
      if (surf === 'metal') g.audio.metalImpact(wh.point);
      if (wh.collider.onHit) wh.collider.onHit(wh, d);
      return { point: wh.point };
    }
    return { point: origin.clone().addScaledVector(dir, d.range) };
  }
}
