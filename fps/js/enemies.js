// Enemies: procedurally modelled machines corrupted by "熵" — drones, bipedal walkers, turrets, heavy mechs,
// training targets, shield pylons and the final boss — with simple tactical AI, projectiles, hit reactions and deaths.
import * as THREE from '../vendor/three.module.min.js';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _q = new THREE.Quaternion();

const STATS = {
  drone: { hp: 48, speed: 6.8, r: 0.45, burst: 3, cd: [1.6, 2.5], dmg: 6, bolt: 35, score: 110 },
  hound: { hp: 80, speed: 6.1, r: 0.44, burst: 2, cd: [1.3, 2.1], dmg: 7, bolt: 34, score: 175 },
  walker: { hp: 95, speed: 3.5, r: 0.38, burst: 3, cd: [1.5, 2.4], dmg: 7, bolt: 30, score: 150 },
  turret: { hp: 160, speed: 0, r: 0.6, burst: 6, cd: [2.4, 3.2], dmg: 6, bolt: 42, score: 200 },
  heavy: { hp: 900, speed: 1.9, r: 0.9, burst: 8, cd: [2.2, 3.0], dmg: 7, bolt: 34, score: 1000 },
  target: { hp: 1, speed: 0, r: 0.3, score: 50 },
  pylon: { hp: 380, speed: 0, r: 0.8, score: 300 },
  boss: { hp: 5200, speed: 3, r: 1.6, score: 5000 },
};

function hardPlate(pts, width, bevel = 0.018) {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  const d = Math.max(0.01, width - bevel * 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2 });
  g.translate(0, 0, -d / 2);
  g.rotateY(Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

function M(c, r = 0.5, m = 0.5, e = 0x000000, ei = 0) { return new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: e, emissiveIntensity: ei }); }
function mesh(geo, mat, x = 0, y = 0, z = 0, sh = true) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = sh; return m; }
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

function targetTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#d9d2b4'; g.fillRect(0, 0, 128, 256);
  g.fillStyle = '#20231f'; g.beginPath(); g.arc(64, 52, 26, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(14, 256); g.quadraticCurveTo(10, 100, 64, 92); g.quadraticCurveTo(118, 100, 114, 256); g.fill();
  g.strokeStyle = '#e8e2c8'; g.lineWidth = 2;
  for (let r = 10; r < 70; r += 12) { g.beginPath(); g.arc(64, 150, r, 0, Math.PI * 2); g.stroke(); }
  g.fillStyle = '#e8e2c8'; g.font = 'bold 18px sans-serif'; g.textAlign = 'center'; g.fillText('10', 64, 156);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Enemies {
  constructor(game) {
    this.g = game; this.list = []; this.proj = [];
    this.pal = { body: 0xd8d8d0, accent: 0xe0a624, dark: 0x2a2d31, eye: 0xff5020, bolt: [4, 1.6, 0.4], spark: [3, 1.4, 0.5] };
    this.tTex = null;
    this.geo = {
      droneBody: (() => { const g = new THREE.SphereGeometry(0.36, 24, 16); g.scale(1, 0.46, 1.28); return g; })(),
      droneTop: (() => { const g = new THREE.SphereGeometry(0.26, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 0.58, 1.32); return g; })(),
      rotor: new THREE.CylinderGeometry(0.21, 0.21, 0.008, 24),
      duct: new THREE.TorusGeometry(0.225, 0.022, 10, 24),
      hub: new THREE.CylinderGeometry(0.04, 0.05, 0.08, 14),
      eye: new THREE.SphereGeometry(0.10, 16, 12),
      ring: new THREE.TorusGeometry(0.13, 0.024, 10, 24),
      thigh: new THREE.CapsuleGeometry(0.082, 0.34, 6, 14),
      calf: new THREE.CapsuleGeometry(0.068, 0.34, 6, 14),
      uArm: new THREE.CapsuleGeometry(0.060, 0.24, 6, 12),
      fArm: new THREE.CapsuleGeometry(0.052, 0.24, 6, 12),
      helmet: new THREE.SphereGeometry(0.155, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.65),
      headCore: new THREE.SphereGeometry(0.132, 16, 12),
      pauldron: new THREE.SphereGeometry(0.105, 14, 10),
      nvgTube: new THREE.CylinderGeometry(0.024, 0.028, 0.085, 12),
      gullHull: hardPlate([[0.46, 0.0], [0.22, 0.11], [-0.32, 0.13], [-0.48, 0.03], [-0.36, -0.09], [0.26, -0.08]], 0.36, 0.02),
      houndTorso: hardPlate([[0.46, 0.04], [0.34, 0.16], [-0.34, 0.17], [-0.46, 0.07], [-0.36, -0.07], [0.32, -0.08]], 0.32, 0.022),
      houndHead: hardPlate([[0.22, 0.02], [0.06, 0.11], [-0.14, 0.10], [-0.16, -0.04], [0.14, -0.05]], 0.21, 0.016),
      chestArmor: hardPlate([[0.18, 0.04], [0.21, 0.36], [0.08, 0.48], [-0.14, 0.46], [-0.17, 0.06]], 0.46, 0.024),
      shArmor: hardPlate([[0.11, -0.08], [0.13, 0.08], [0.0, 0.14], [-0.12, 0.06], [-0.10, -0.08]], 0.18, 0.016),
      ico: new THREE.IcosahedronGeometry(1.3, 2), ico2: new THREE.IcosahedronGeometry(2.4, 1), torus: new THREE.TorusGeometry(2.6, 0.12, 12, 56),
      shard: new THREE.OctahedronGeometry(0.32, 0), crystal: new THREE.OctahedronGeometry(0.7, 0),
    };
    this.geo.ico.userData.keep = true;
  }

  setPalette(p) { Object.assign(this.pal, p); }

  _mats() {
    const p = this.pal;
    return { body: M(p.body, 0.42, 0.45), accent: M(p.accent, 0.45, 0.35), dark: M(p.dark, 0.5, 0.7), eye: M(0x110000, 0.3, 0, p.eye, 6), glow: M(0x000000, 0.3, 0, p.eye, 3) };
  }

  // ---------- models ----------
  // 1. Saltline "Gull": Angular Hunter-Seeker Quad-Tiltrotor Drone with Searchlight Cone
  _buildDrone(m) {
    const g = new THREE.Group(), G = this.geo;
    const root = new THREE.Group(); g.add(root);
    root.add(mesh(G.gullHull, m.body));
    root.add(mesh(B(0.24, 0.05, 0.42), m.accent, 0, 0.125, -0.02));
    // Canted twin stealth V-tail stabilizers
    for (const sx of [-1, 1]) {
      const fin = mesh(B(0.025, 0.18, 0.22), m.dark, sx * 0.14, 0.14, 0.36);
      fin.rotation.z = -sx * 0.38; root.add(fin);
    }
    const rotors = [];
    for (const [x, z] of [[0.56, 0.40], [-0.56, 0.40], [0.58, -0.42], [-0.58, -0.42]]) {
      const arm = mesh(B(0.045, 0.032, 0.60), m.dark, x * 0.52, 0.03, z * 0.52);
      arm.rotation.y = Math.atan2(x, z); root.add(arm);
      root.add(mesh(G.hub, m.dark, x, 0.045, z));
      const r = mesh(G.rotor, new THREE.MeshBasicMaterial({ color: 0x1a2228, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide }), x, 0.088, z, false);
      root.add(r); rotors.push(r);
      const duct = mesh(G.duct, z < 0 ? m.accent : m.body, x, 0.082, z); duct.rotation.x = Math.PI / 2; root.add(duct);
      // Navigation strobe LEDs on forward ducts
      if (z < 0) root.add(mesh(B(0.04, 0.025, 0.04), m.eye, x * 1.16, 0.08, z, false));
    }
    // Gimballed electro-optical crimson eye + soft-fading volumetric searchlight cone + twin micro-carbines
    const eye = mesh(G.eye, m.eye, 0, -0.05, -0.44, false); root.add(eye);
    root.add(mesh(G.ring, m.dark, 0, -0.05, -0.44));
    const coneMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uC: { value: new THREE.Color(this.pal.eye).multiplyScalar(0.16) } },
      vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position,1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `uniform vec3 uC; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ float e = pow(abs(dot(normalize(vN), normalize(vV))), 1.8); float f = pow(vUv.y, 2.4); gl_FragColor = vec4(uC * e * f, 1.0); }`,
    });
    const cone = mesh(new THREE.CylinderGeometry(0.06, 1.45, 5.2, 16, 1, true), coneMat, 0, -2.1, -1.9, false);
    cone.rotation.x = 0.62; root.add(cone);
    for (const sx of [-0.14, 0.14]) {
      root.add(mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.34, 10).rotateX(Math.PI / 2), m.dark, sx, -0.13, -0.22));
    }
    const muzzle = new THREE.Object3D(); muzzle.position.set(0, -0.13, -0.40); root.add(muzzle);
    return { g, root, rotors, muzzle, eye };
  }

  // 2. Saltline "Hound": Quadrupedal Reverse-Knee Robotic Attack Dog
  _buildHound(m) {
    const g = new THREE.Group(), G = this.geo;
    const root = new THREE.Group(); g.add(root);
    const bodyG = new THREE.Group(); bodyG.position.y = 0.64; root.add(bodyG);
    bodyG.add(mesh(G.houndTorso, m.body));
    // Hazard-amber side saddle cowls & spine散热 grille
    for (const sx of [-1, 1]) bodyG.add(mesh(B(0.035, 0.11, 0.56), m.accent, sx * 0.17, 0.05, 0.02));
    for (let i = 0; i < 5; i++) bodyG.add(mesh(B(0.20, 0.022, 0.05), m.dark, 0, 0.175, -0.20 + i * 0.11));

    // Articulated forward sensor head + spinning LiDAR puck + glowing crimson scanner
    const head = new THREE.Group(); head.position.set(0, 0.08, -0.48); bodyG.add(head);
    head.add(mesh(G.houndHead, m.dark));
    head.add(mesh(B(0.16, 0.038, 0.025), m.eye, 0, 0.03, -0.22, false));
    const lidar = mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.045, 12), m.accent, 0, 0.125, -0.04);
    head.add(lidar);

    // Dorsal remote weapon station (micro-rifle + muzzle)
    const turret = new THREE.Group(); turret.position.set(0, 0.21, -0.12); bodyG.add(turret);
    turret.add(mesh(B(0.11, 0.08, 0.24), m.dark, 0, 0, 0));
    turret.add(mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.34, 10).rotateX(Math.PI / 2), m.dark, 0, 0.015, -0.24));
    const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.015, -0.42); turret.add(muzzle);

    // 4 Articulated Reverse-Knee Mechanical Legs (FL, FR, RL, RR)
    const legs = [];
    for (const [sx, sz, front] of [[-1, -0.33, true], [1, -0.33, true], [-1, 0.33, false], [1, 0.33, false]]) {
      const hip = new THREE.Group(); hip.position.set(sx * 0.195, -0.02, sz); bodyG.add(hip);
      // Servo drum
      hip.add(mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.075, 12).rotateZ(Math.PI / 2), m.dark, sx * 0.02, 0, 0));
      // Angled upper femur + hydraulic piston
      const upper = mesh(B(0.048, 0.32, 0.068), m.body, sx * 0.025, -0.15, 0.04);
      upper.rotation.x = -0.32; hip.add(upper);
      hip.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 8), m.accent, sx * 0.025, -0.14, -0.02));
      const knee = new THREE.Group(); knee.position.set(sx * 0.025, -0.30, 0.09); hip.add(knee);
      knee.add(mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.065, 10).rotateZ(Math.PI / 2), m.accent, 0, 0, 0));
      // Reverse-angled lower tibia + rubberized shock paw
      const lower = mesh(B(0.036, 0.34, 0.046), m.dark, 0, -0.16, -0.055);
      lower.rotation.x = 0.34; knee.add(lower);
      knee.add(mesh(new THREE.SphereGeometry(0.046, 10, 8), m.dark, 0, -0.32, -0.11));
      legs.push({ hip, knee, sx, front, phase: (sx > 0) !== front ? 0 : Math.PI });
    }
    return { g, root, bodyG, head, lidar, legs, muzzle };
  }

  // 3. Hard-Surface Angular Tactical Combat Android / Heavy Juggernaut
  _buildWalker(m, s = 1) {
    const g = new THREE.Group(), G = this.geo, root = new THREE.Group(); root.scale.setScalar(s); g.add(root);
    const pelvis = mesh(B(0.34, 0.16, 0.24), m.dark, 0, 1.0, 0); root.add(pelvis);

    const legs = [];
    for (const side of [-1, 1]) {
      const hip = new THREE.Group(); hip.position.set(side * 0.155, 0.98, 0); root.add(hip);
      hip.add(mesh(G.thigh, m.dark, 0, -0.24, 0));
      // Hard-surface angular thigh armor plate
      hip.add(mesh(B(0.13, 0.26, 0.17), m.body, side * 0.015, -0.21, -0.01));
      hip.add(mesh(B(0.035, 0.16, 0.13), m.accent, side * 0.08, -0.20, 0));
      const knee = new THREE.Group(); knee.position.set(0, -0.48, 0); hip.add(knee);
      knee.add(mesh(B(0.12, 0.11, 0.12), m.accent, 0, -0.01, -0.04));
      knee.add(mesh(G.calf, m.dark, 0, -0.24, 0.015));
      knee.add(mesh(B(0.115, 0.26, 0.14), m.body, 0, -0.24, -0.015));
      const boot = mesh(B(0.13, 0.10, 0.24), m.dark, 0, -0.45, -0.04);
      knee.add(boot);
      legs.push({ hip, knee, side });
    }

    // Chiseled hard-surface chest rig & armored torso (matte slate/gunmetal with hazard-amber accent strips)
    const torso = new THREE.Group(); torso.position.set(0, 1.06, 0); root.add(torso);
    torso.add(mesh(G.chestArmor, m.body, 0, 0.02, 0));
    torso.add(mesh(B(0.35, 0.24, 0.06), m.dark, 0, 0.28, -0.18));
    torso.add(mesh(B(0.36, 0.032, 0.065), m.accent, 0, 0.37, -0.18));
    for (let i = -1; i <= 1; i++) torso.add(mesh(B(0.08, 0.13, 0.05), m.body, i * 0.10, 0.20, -0.22));
    torso.add(mesh(B(0.16, 0.032, 0.02), m.glow, 0, 0.41, -0.215, false));
    // Angular dorsal power-cell backpack with status bar
    torso.add(mesh(B(0.32, 0.36, 0.15), m.dark, 0, 0.28, 0.21));
    torso.add(mesh(B(0.04, 0.18, 0.02), m.accent, 0.11, 0.28, 0.29));

    // Faceted Tactical Combat Helmet + Armored Jaw + Dual Glowing NVG Optics
    const head = new THREE.Group(); head.position.set(0, 0.54, 0); torso.add(head);
    head.add(mesh(new THREE.CylinderGeometry(0.065, 0.08, 0.10, 10), m.dark, 0, 0.03, 0));
    head.add(mesh(B(0.21, 0.21, 0.23), m.dark, 0, 0.13, 0));
    const helm = mesh(G.helmet, m.dark, 0, 0.15, 0.01); helm.rotation.x = -0.14; head.add(helm);
    head.add(mesh(B(0.22, 0.08, 0.14), m.body, 0, 0.075, -0.06));
    for (const sx of [-0.052, 0.052]) {
      const tube = mesh(G.nvgTube, m.dark, sx, 0.155, -0.14); tube.rotation.x = Math.PI / 2; head.add(tube);
      const lens = mesh(new THREE.CircleGeometry(0.022, 12), m.eye, sx, 0.155, -0.184, false);
      lens.rotation.y = Math.PI; head.add(lens);
    }
    head.add(mesh(B(0.17, 0.03, 0.02), m.eye, 0, 0.12, -0.122, false));

    // Faceted shoulder armor shields & articulated arms
    const arms = [];
    for (const side of [-1, 1]) {
      const sh = new THREE.Group(); sh.position.set(side * 0.31, 0.44, 0); torso.add(sh);
      const pld = mesh(G.shArmor, m.dark, side * 0.03, 0.02, 0);
      pld.rotation.z = -side * 0.18; sh.add(pld);
      sh.add(mesh(B(0.04, 0.028, 0.19), m.accent, side * 0.08, 0.05, 0));
      sh.add(mesh(G.uArm, m.dark, 0, -0.18, 0));
      sh.add(mesh(B(0.10, 0.18, 0.11), m.body, 0, -0.17, 0));
      const el = new THREE.Group(); el.position.set(0, -0.35, 0); sh.add(el);
      const fa = mesh(G.fArm, m.dark, 0, 0, -0.14); fa.rotation.x = Math.PI / 2; el.add(fa);
      arms.push({ sh, el, side });
    }
    const gun = new THREE.Group(); gun.position.set(0, -0.02, -0.28); arms[1].el.add(gun);
    gun.add(mesh(B(0.055, 0.085, 0.38), m.dark, 0, 0, -0.08));
    gun.add(mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.30, 12).rotateX(Math.PI / 2), m.dark, 0, 0.022, -0.38));
    gun.add(mesh(B(0.032, 0.13, 0.06), m.accent, 0, -0.09, -0.06));
    const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.022, -0.54); gun.add(muzzle);
    arms[0].sh.rotation.x = -1.2; arms[0].el.rotation.x = -0.3; arms[1].sh.rotation.x = -1.35; arms[1].el.rotation.x = -0.2;
    arms[1].sh.rotation.y = 0.1;

    if (s > 1.3) {
      torso.add(mesh(B(0.48, 0.12, 0.36), m.dark, 0, 0.50, 0.02));
      for (let b = 0; b < 4; b++) {
        const a = (b / 4) * Math.PI * 2;
        gun.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.36, 10).rotateX(Math.PI / 2), m.body, Math.cos(a) * 0.03, 0.022 + Math.sin(a) * 0.03, -0.38));
      }
      const pod = new THREE.Group(); pod.position.set(-0.30, 0.66, 0.04); torso.add(pod);
      pod.add(mesh(B(0.28, 0.28, 0.38), m.accent, 0, 0, 0));
      for (let i = 0; i < 4; i++) pod.add(mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.03, 12).rotateX(Math.PI / 2), m.glow, -0.06 + (i % 2) * 0.12, -0.06 + Math.floor(i / 2) * 0.12, -0.195, false));
      const pm = new THREE.Object3D(); pm.position.set(0, 0, -0.24); pod.add(pm); g.userData.pod = pm;
    }
    return { g, root, legs, torso, head, arms, muzzle };
  }
  _buildTurret(m) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.50, 0.72, 0.42, 18), m.dark, 0, 0.21, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.26, 0.36, 0.65, 16), m.body, 0, 0.74, 0));
    const yawG = new THREE.Group(); yawG.position.y = 1.18; g.add(yawG);
    const housing = mesh(new THREE.SphereGeometry(0.42, 20, 14), m.body, 0, 0.10, 0);
    housing.scale.set(1.0, 0.68, 1.15); yawG.add(housing);
    yawG.add(mesh(new THREE.CylinderGeometry(0.36, 0.40, 0.12, 16), m.accent, 0, 0.26, 0));
    const pitchG = new THREE.Group(); pitchG.position.set(0, 0.10, -0.22); yawG.add(pitchG);
    for (const sx of [-0.17, 0.17]) {
      pitchG.add(mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.42, 14).rotateX(Math.PI / 2), m.accent, sx, 0, -0.22));
      pitchG.add(mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.78, 12).rotateX(Math.PI / 2), m.dark, sx, 0, -0.44));
    }
    const eye = mesh(this.geo.eye, m.eye, 0, 0.08, -0.42, false); yawG.add(eye);
    yawG.add(mesh(this.geo.ring, m.dark, 0, 0.08, -0.42));
    const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, -0.86); pitchG.add(muzzle);
    return { g, yawG, pitchG, muzzle, eye };
  }
  _buildTarget() {
    if (!this.tTex) this.tTex = targetTexture();
    const g = new THREE.Group();
    g.add(mesh(B(0.06, 0.25, 0.06), M(0x4a4030, 0.8, 0), 0, 0.12, 0));
    const pivot = new THREE.Group(); pivot.position.y = 0.25; g.add(pivot);
    const board = mesh(new THREE.PlaneGeometry(0.6, 1.2), new THREE.MeshStandardMaterial({ map: this.tTex, roughness: 0.9, side: THREE.DoubleSide }), 0, 0.6, 0);
    pivot.add(board); pivot.add(mesh(B(0.62, 0.04, 0.04), M(0x3a3a3a, 0.7, 0.5), 0, 0.02, 0));
    pivot.rotation.x = -Math.PI / 2;
    return { g, pivot, board };
  }
  _buildPylon(m) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.6, 8), m.dark, 0, 0.3, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.2, 0.5, 2.2, 8), m.body, 0, 1.6, 0));
    const cr = mesh(this.geo.crystal, m.eye, 0, 3.3, 0, false); g.add(cr);
    for (let i = 0; i < 3; i++) { const fin = mesh(B(0.1, 1.8, 0.5), m.accent, Math.cos(i * 2.09) * 0.55, 1.2, Math.sin(i * 2.09) * 0.55); fin.rotation.y = -i * 2.09; g.add(fin); }
    return { g, crystal: cr };
  }
  _buildBoss(m) {
    const g = new THREE.Group(), G = this.geo;
    const core = mesh(G.ico, new THREE.MeshStandardMaterial({ color: 0x0a0f14, emissive: this.pal.eye, emissiveIntensity: 5, roughness: 0.2, metalness: 0.5, flatShading: true }), 0, 0, 0, false);
    g.add(core);
    const shell = mesh(G.ico2, new THREE.MeshBasicMaterial({ color: new THREE.Color(this.pal.eye).multiplyScalar(2.5), wireframe: true, transparent: true, opacity: 0.35 }), 0, 0, 0, false); g.add(shell);
    const rings = [];
    for (let i = 0; i < 3; i++) { const r = mesh(G.torus, m.dark, 0, 0, 0, true); r.scale.setScalar(1 + i * 0.28); rings.push(r); g.add(r);
      for (let k = 0; k < 6; k++) { const n = mesh(B(0.3, 0.3, 0.3), m.glow, Math.cos(k * 1.047) * 2.6, Math.sin(k * 1.047) * 2.6, 0, false); r.add(n); } }
    const shards = [];
    for (let i = 0; i < 14; i++) { const s = mesh(G.shard, m.body, 0, 0, 0); s.userData = { a: Math.random() * 6.28, r: 4 + Math.random() * 2.5, sp: 0.3 + Math.random() * 0.6, y: (Math.random() - 0.5) * 3 }; shards.push(s); g.add(s); }
    const shield = mesh(new THREE.SphereGeometry(3.4, 32, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 0.9, 2.2), transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), 0, 0, 0, false);
    g.add(shield);
    return { g, core, shell, rings, shards, shield };
  }

  // ---------- spawning ----------
  spawn(type, x, y, z, o = {}) {
    const st = STATS[type], m = this._mats();
    const e = { type, st, hp: st.hp * (o.hpMul || 1) * (type === 'boss' || type === 'heavy' ? (this.g.settings.bossMul ?? 1) : 1), alive: true, tag: o.tag ?? null, t: 0, fireT: 1 + Math.random() * 1.5, burst: 0, burstT: 0,
      losT: Math.random() * 0.3, hasLOS: false, flashT: 0, mats: m, yaw: o.yaw ?? 0, spawnT: 0.5, state: 'idle', strafe: Math.random() < 0.5 ? 1 : -1, strafeT: 0, o, alerted: !!o.alert };
    e.maxHp = e.hp;
    let model;
    if (type === 'drone') { model = this._buildDrone(m); e.hover = y || (3 + Math.random() * 2.5); e.body = { pos: new THREE.Vector3(x, e.hover, z), vel: new THREE.Vector3(), r: 0.5, h: 0.5, step: 0 }; e.hit = [{ off: [0, 0.12, 0], r: 0.5, part: 'body' }, { off: [0, 0.05, -0.44], r: 0.18, part: 'head', rot: true }]; }
    else if (type === 'hound') {
      model = this._buildHound(m);
      e.body = { pos: new THREE.Vector3(x, y || 0, z), vel: new THREE.Vector3(), r: 0.42, h: 0.95, step: 0.55 };
      e.hit = [{ off: [0, 0.72, -0.52], r: 0.20, part: 'head', rot: true }, { off: [0, 0.64, 0], r: 0.36, part: 'body' }, { off: [0, 0.35, 0.25], r: 0.28, part: 'body', mult: 0.85 }];
      e.walk = Math.random() * 6.28; e.scale = 1;
    }
    else if (type === 'walker' || type === 'heavy') {
      const s = type === 'heavy' ? 1.65 : 1; model = this._buildWalker(m, s);
      e.body = { pos: new THREE.Vector3(x, y || 0, z), vel: new THREE.Vector3(), r: 0.36 * s, h: 1.9 * s, step: 0.5 };
      e.hit = [{ off: [0, 1.82 * s, 0], r: 0.17 * s, part: 'head' }, { off: [0, 1.4 * s, 0], r: 0.34 * s, part: 'body' }, { off: [0, 0.95 * s, 0], r: 0.3 * s, part: 'body' }, { off: [0, 0.45 * s, 0], r: 0.28 * s, part: 'body', mult: 0.75 }];
      e.walk = 0; e.scale = s;
    }
    else if (type === 'turret') { model = this._buildTurret(m); e.body = { pos: new THREE.Vector3(x, y || 0, z) }; e.hit = [{ off: [0, 1.3, 0], r: 0.5, part: 'body' }, { off: [0, 1.35, -0.38], r: 0.13, part: 'head', rot: true }, { off: [0, 0.6, 0], r: 0.5, part: 'body', mult: 0.6 }]; e.aim = 0; }
    else if (type === 'target') { model = this._buildTarget(); e.body = { pos: new THREE.Vector3(x, y || 0, z) }; e.hit = [{ off: [0, 1.15, 0], r: 0.13, part: 'head' }, { off: [0, 0.75, 0], r: 0.26, part: 'body' }, { off: [0, 0.45, 0], r: 0.26, part: 'body' }]; e.up = 0; e.upTime = o.upTime ?? 4; e.raised = false; e.delay = o.delay ?? 0; }
    else if (type === 'pylon') { model = this._buildPylon(m); e.body = { pos: new THREE.Vector3(x, y || 0, z) }; e.hit = [{ off: [0, 3.3, 0], r: 0.75, part: 'head' }, { off: [0, 1.6, 0], r: 0.6, part: 'body', mult: 0.5 }]; }
    else if (type === 'boss') { model = this._buildBoss(m); e.body = { pos: new THREE.Vector3(x, y || 9, z) }; e.hit = [{ off: [0, 0, 0], r: 1.5, part: 'body' }]; e.phase = 1; e.home = new THREE.Vector3(x, y || 9, z); e.shield = false; e.atkT = 3; e.summonT = 10; e.laser = null; e.stun = 0; }
    e.model = model; e.g = model.g;
    e.g.position.copy(e.body.pos); e.g.rotation.y = e.yaw;
    if (type !== 'target') e.g.scale.setScalar(0.01);
    this.g.renderer.scene.add(e.g);
    if (type !== 'target') {
      const c = e.body.pos.clone(); c.y += type === 'drone' || type === 'boss' ? 0 : 1;
      this.g.fx.sparks(c, null, 18, [0.6, 2.2, 3.5], 6, { life: 0.5, grav: 0.2 });
      this.g.fx.glowPuff(c, [0.6, 1.8, 3], type === 'boss' ? 10 : 2.2, 0.35);
      this.g.audio.ui('hack');
    }
    this.list.push(e);
    return e;
  }

  alive(tag) { let n = 0; for (const e of this.list) if (e.alive && (tag === undefined || e.tag === tag)) n++; return n; }
  clear() {
    for (const e of this.list) this._remove(e);
    this.list = []; this.proj = [];
  }
  _remove(e) {
    this.g.renderer.scene.remove(e.g);
    const shared = new Set(Object.values(this.geo));
    e.g.traverse((o) => {
      if (o.geometry && !shared.has(o.geometry)) o.geometry.dispose();
      if (o.material && !Array.isArray(o.material)) { if (o.material.map && o.material.map === this.tTex) return; o.material.dispose(); }
    });
  }

  _hitCenter(e, h, out) {
    const o = h.off;
    if (h.rot) { const c = Math.cos(e.yaw), s = Math.sin(e.yaw); out.set(e.body.pos.x + o[0] * c + o[2] * s, e.body.pos.y + o[1], e.body.pos.z - o[0] * s + o[2] * c); }
    else out.set(e.body.pos.x + o[0], e.body.pos.y + o[1], e.body.pos.z + o[2]);
    return out;
  }

  raycast(o, d, maxT) {
    let best = maxT, res = null;
    for (const e of this.list) {
      if (!e.alive || e.spawnT > 0.35) continue;
      if (e.type === 'target' && e.up < 0.7) continue;
      const bp = e.body.pos; _v.subVectors(bp, o); const along = _v.dot(d);
      if (along < -3 || along > best + 4) continue;
      for (const h of e.hit) {
        this._hitCenter(e, h, _v2);
        const r = e.type === 'boss' && e.shield ? 3.4 : h.r;
        _v.subVectors(o, _v2); const b = _v.dot(d), c = _v.lengthSq() - r * r; const disc = b * b - c;
        if (disc < 0) continue;
        const t = -b - Math.sqrt(disc);
        if (t > 0 && t < best) { best = t; res = { enemy: e, t, part: e.type === 'boss' && e.shield ? 'shield' : h.part, mult: h.mult, point: o.clone().addScaledVector(d, t), normal: o.clone().addScaledVector(d, t).sub(_v2).normalize() }; }
      }
    }
    return res;
  }

  aimAssist(camPos, fwd, maxA) {
    let best = null, ba = maxA;
    const p = this.g.player;
    for (const e of this.list) {
      if (!e.alive || !e.hasLOS || e.type === 'pylon') continue;
      if (e.type === 'target' && e.up < 0.9) continue;
      const h = e.hit[e.type === 'walker' || e.type === 'heavy' ? 1 : 0]; this._hitCenter(e, h, _v);
      _v.sub(camPos); const dist = _v.length(); if (dist > 60) continue; _v.divideScalar(dist);
      const a = Math.acos(Math.max(-1, Math.min(1, _v.dot(fwd))));
      if (a < ba) { ba = a; best = { angle: a, dYaw: wrap(Math.atan2(-_v.x, -_v.z) - p.yaw), dPitch: Math.asin(_v.y) - p.pitch }; }
    }
    return best;
  }

  damage(e, dmg, dir, point, head, info) {
    if (!e.alive) return;
    const g = this.g;
    if (e.type === 'boss' && (e.shield || info?.part === 'shield')) {
      g.fx.hitEnemy(point, info.normal, [0.5, 1.5, 3.5]); g.audio.metalImpact(point);
      e.model.shield.material.opacity = 0.5; g.hud.hitMarker('shield');
      return;
    }
    if (e.type === 'boss' && e.stun > 0) dmg *= 1.5;
    e.hp -= dmg; e.flashT = 0.09; e.alerted = true;
    g.stats.damage += dmg;
    if (head) g.stats.headshots++;
    const kill = e.hp <= 0;
    g.fx.hitEnemy(point, info?.normal || dir.clone().negate(), e.type === 'target' ? [2, 1.6, 1] : this.pal.spark);
    if (e.type !== 'target') g.fx.debrisBurst(point, [0.4, 0.4, 0.42], 2, 3, 0.04);
    g.hud.hitMarker(kill ? 'kill' : head ? 'head' : 'hit');
    g.hud.damageNumber(point, Math.round(dmg), head);
    g.audio.hit(head, kill);
    // reactions
    if (e.type === 'drone') { e.body.vel.addScaledVector(dir, 3 + dmg * 0.05); }
    if (e.type === 'walker') { e.flinch = 1; e.body.vel.addScaledVector(dir, 1.2); }
    if (kill) this._kill(e, dir, head);
  }

  _kill(e, dir, head) {
    const g = this.g;
    e.alive = false; e.hp = 0;
    g.onEnemyKilled(e, head);
    const c = e.body.pos.clone();
    if (e.type === 'target') { e.state = 'down'; e.deadT = 0; g.audio.mech('magIn'); return; }
    if (e.type === 'drone') { e.state = 'falling'; e.deadT = 0; e.body.vel.addScaledVector(dir, 4); e.spin = (Math.random() - 0.5) * 14; g.fx.sparks(c, null, 20, this.pal.spark, 8); g.fx.light(c, 0x88ccff, 60, 0.15, 8); return; }
    if (e.type === 'hound') { e.state = 'collapse'; e.deadT = 0; e.fallDir = dir.clone(); c.y += 0.65; g.fx.explosion(c, 0.52, [2.8, 1.5, 0.5]); g.fx.debrisBurst(c, [0.45, 0.5, 0.55], 12, 7, 0.09); g.player.addShake(0.10); return; }
    if (e.type === 'walker') { e.state = 'collapse'; e.deadT = 0; e.fallDir = dir.clone(); c.y += 1.2; g.fx.explosion(c, 0.55, [2.5, 1.5, 0.6]); g.fx.debrisBurst(c, [0.6, 0.6, 0.6], 10, 6, 0.1); g.player.addShake(0.08); return; }
    if (e.type === 'heavy') { e.state = 'collapse'; e.deadT = 0; e.fallDir = dir.clone(); c.y += 2; g.fx.explosion(c, 1.5); g.fx.debrisBurst(c, [0.5, 0.5, 0.5], 30, 10, 0.2); g.player.addShake(0.4); return; }
    if (e.type === 'turret') { c.y += 1.2; g.fx.explosion(c, 0.9); g.fx.debrisBurst(c, [0.5, 0.5, 0.5], 14, 7, 0.12); e.state = 'gone'; this._remove(e); g.player.addShake(0.15); return; }
    if (e.type === 'pylon') { c.y += 3; g.fx.explosion(c, 1.2, [0.6, 1.6, 3.5]); g.fx.debrisBurst(c, [0.4, 0.8, 1], 18, 9, 0.15); e.state = 'gone'; this._remove(e); g.player.addShake(0.2); return; }
    if (e.type === 'boss') { e.state = 'dying'; e.deadT = 0; return; }
  }

  // ---------- projectiles ----------
  fire(from, target, o = {}) {
    const p = this.g.player;
    const speed = o.speed ?? 32;
    const dist = from.distanceTo(target);
    const lead = (o.lead ?? 0.55) * dist / speed;
    const aim = target.clone().addScaledVector(p.body.vel, lead);
    const dir = aim.sub(from).normalize();
    const sp = (o.spread ?? 0.035) * (this.g.settings.spreadMul ?? 1);
    dir.x += (Math.random() - 0.5) * sp * 2; dir.y += (Math.random() - 0.5) * sp * 1.4; dir.z += (Math.random() - 0.5) * sp * 2; dir.normalize();
    this.proj.push({ p: from.clone(), v: dir.multiplyScalar(speed), dmg: o.dmg ?? 7, life: o.life ?? 4, color: o.color || this.pal.bolt, kind: o.kind || 'bolt', splash: o.splash || 0, whiz: false, w: o.w ?? 0.13, len: o.len ?? 1.6 });
  }
  _updateProj(dt) {
    const g = this.g, P = g.player, pc = _v3.copy(P.body.pos); pc.y += P.crouching ? 0.7 : 1.1;
    for (let i = this.proj.length - 1; i >= 0; i--) {
      const b = this.proj[i];
      b.life -= dt;
      const step = b.v.length() * dt; const dir = _v.copy(b.v).normalize();
      const wh = g.world.raycast(b.p, dir, step);
      // player test: closest point on segment
      _v2.subVectors(pc, b.p); const t = Math.max(0, Math.min(step, _v2.dot(dir))); const cp = b.p.clone().addScaledVector(dir, t); const dd = cp.distanceTo(pc);
      const hitPlayer = dd < (b.kind === 'rocket' ? 0.7 : 0.45) && (!wh || t < wh.t) && P.alive;
      if (!b.whiz && dd < 2.2 && !hitPlayer && t > 0 && t < step) { b.whiz = true; g.audio.whiz(); }
      if (hitPlayer || wh || b.life <= 0) {
        const at = hitPlayer ? cp : wh ? wh.point : b.p;
        if (hitPlayer && !b.splash) P.damage(b.dmg, b.p);
        if (b.splash) {
          g.fx.explosion(at, 0.8);
          const d = at.distanceTo(pc); if (d < b.splash) P.damage(b.dmg * (1 - d / b.splash * 0.7), at);
          P.addShake(Math.max(0, 0.5 - d * 0.04));
        } else if (wh) { g.fx.sparks(wh.point, wh.normal, 6, [b.color[0], b.color[1], b.color[2]], 4); g.fx.glowPuff(wh.point, b.color, 0.5, 0.1); g.fx.decal(wh.point, wh.normal); }
        this.proj.splice(i, 1); continue;
      }
      b.p.addScaledVector(b.v, dt);
      const tail = b.p.clone().addScaledVector(dir, -b.len);
      g.fx.line(tail, b.p, b.color, b.w, 1);
      if (b.kind === 'rocket') { if (Math.random() < 0.6) g.fx.smoke(tail, 1, [0.35, 0.35, 0.35], 0.6, 1.5, 0.5, 0.3, 0.3); g.fx.glowPuff(b.p, [3, 1.5, 0.5], 0.6, 0.05); }
    }
  }

  // ---------- update ----------
  update(dt) {
    const g = this.g, P = g.player, pp = P.body.pos;
    const chest = _v3.set(pp.x, pp.y + (P.crouching ? 0.8 : 1.3), pp.z).clone();
    let combat = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const e = this.list[i];
      e.t += dt;
      if (e.spawnT > 0) { e.spawnT -= dt; const s = 1 - Math.max(0, e.spawnT) / 0.5; e.g.scale.setScalar(Math.max(0.01, s * s * (3 - 2 * s))); if (e.spawnT <= 0) e.g.scale.setScalar(1); }
      // hit flash
      if (e.flashT > 0) { e.flashT -= dt; const k = Math.max(0, e.flashT / 0.09) * 1.2; e.mats.body.emissive.setRGB(k, k, k); e.mats.accent.emissive.setRGB(k, k, k); e.mats.body.emissiveIntensity = 1; e.mats.accent.emissiveIntensity = 1; }
      if (!e.alive) { this._updateDead(e, dt, i); continue; }
      if (e.type === 'target') { this._target(e, dt); continue; }
      if (e.type === 'pylon') { this._pylon(e, dt); combat = 1; continue; }
      // LOS (throttled)
      e.losT -= dt;
      const eyeY = e.type === 'drone' ? 0 : e.type === 'hound' ? 0.76 : e.type === 'turret' ? 1.35 : e.type === 'boss' ? 0 : 1.7 * (e.scale || 1);
      const eyeP = _v2.set(e.body.pos.x, e.body.pos.y + eyeY, e.body.pos.z).clone();
      const dist = eyeP.distanceTo(chest);
      if (e.losT <= 0) { e.losT = 0.2 + Math.random() * 0.15; e.hasLOS = dist < 90 && g.world.segmentClear(eyeP, chest); if (e.hasLOS && dist < 60) e.alerted = true; }
      if (e.alerted) combat = 1;
      if (e.spawnT > 0) continue;
      if (e.stunT > 0) {
        e.stunT -= dt;
        if (Math.random() < dt * 14) g.fx.sparks(eyeP, null, 3, [0.7, 2.4, 3.8], 4);
        continue;
      }
      if (e.type === 'drone') this._drone(e, dt, chest, dist);
      else if (e.type === 'hound') this._hound(e, dt, chest, dist);
      else if (e.type === 'walker' || e.type === 'heavy') this._walker(e, dt, chest, dist);
      else if (e.type === 'turret') this._turret(e, dt, chest, dist);
      else if (e.type === 'boss') this._boss(e, dt, chest, dist);
    }
    this._updateProj(dt);
    g.audio.combat = combat;
  }

  _shootFrom(e, muzzleObj, chest, o = {}) {
    muzzleObj.getWorldPosition(_v);
    const from = _v.clone();
    this.fire(from, chest, { dmg: e.st.dmg, speed: e.st.bolt, ...o });
    this.g.fx.glowPuff(from, this.pal.bolt, 0.6, 0.06);
    this.g.fx.light(from, new THREE.Color(this.pal.bolt[0] / 4, this.pal.bolt[1] / 4, this.pal.bolt[2] / 4).getHex(), 15, 0.06, 6);
    this.g.audio.enemyShot(from, o.kind);
  }

  _tryFire(e, dt, chest, muzzle, o = {}) {
    if (e.burst > 0) {
      e.burstT -= dt;
      if (e.burstT <= 0) { e.burst--; e.burstT = o.gap ?? 0.12; this._shootFrom(e, muzzle, chest, o); }
      return;
    }
    e.fireT -= dt;
    if (e.fireT <= 0 && e.hasLOS) { e.burst = e.st.burst; e.burstT = 0; const cd = e.st.cd; e.fireT = (cd[0] + Math.random() * (cd[1] - cd[0])) * (this.g.settings.cdMul ?? 1); }
  }

  _face(e, target, dt, rate = 6) {
    const want = Math.atan2(-(target.x - e.body.pos.x), -(target.z - e.body.pos.z));
    e.yaw += wrap(want - e.yaw) * Math.min(1, dt * rate);
    e.g.rotation.y = e.yaw;
    return want;
  }

  _drone(e, dt, chest, dist) {
    const b = e.body, m = e.model;
    for (const r of m.rotors) r.rotation.y += dt * 40;
    if (!e.alerted) { b.pos.y = e.hover + Math.sin(e.t * 1.5) * 0.2; m.root.rotation.z = Math.sin(e.t) * 0.05; e.g.position.copy(b.pos); e.yaw += dt * 0.3; e.g.rotation.y = e.yaw; return; }
    this._face(e, chest, dt, 5);
    _v.subVectors(chest, b.pos); _v.y = 0; const hd = _v.length(); _v.normalize();
    const want = new THREE.Vector3();
    const pref = e.o.range || 13;
    if (hd > pref + 4 || !e.hasLOS) want.addScaledVector(_v, 1);
    else if (hd < pref - 5) want.addScaledVector(_v, -1);
    e.strafeT -= dt; if (e.strafeT <= 0 || b.hitWall) { e.strafe = Math.random() < 0.5 ? 1 : -1; e.strafeT = 1.5 + Math.random() * 2; }
    want.x += -_v.z * e.strafe * 0.8; want.z += _v.x * e.strafe * 0.8;
    if (want.lengthSq() > 1) want.normalize();
    const alt = e.hover + Math.sin(e.t * 2.1) * 0.5 + (this.g.player.body.pos.y);
    const k = 1 - Math.exp(-2.5 * dt);
    b.vel.x += (want.x * e.st.speed - b.vel.x) * k; b.vel.z += (want.z * e.st.speed - b.vel.z) * k; b.vel.y += ((alt - b.pos.y) * 2 - b.vel.y) * k;
    this.g.world.moveBody(b, dt);
    if (b.pos.y < 1.2) b.pos.y = 1.2;
    e.g.position.copy(b.pos);
    m.root.rotation.z = -b.vel.x * Math.cos(e.yaw) * 0.04 + b.vel.z * Math.sin(e.yaw) * 0.04;
    m.root.rotation.x = -0.12 + (b.vel.x * Math.sin(e.yaw) + b.vel.z * Math.cos(e.yaw)) * 0.03;
    if (dist < 70) {
      if (e.hasLOS && e.fireT < 0.45 && e.burst === 0) {
        m.eye.getWorldPosition(_v);
        this.g.fx.line(_v, chest, [3.2, 0.45, 0.35], 0.014, 0.55);
      }
      this._tryFire(e, dt, chest, m.muzzle);
    }
  }

  _hound(e, dt, chest, dist) {
    const b = e.body, m = e.model;
    m.lidar.rotation.y += dt * 14;
    const want = new THREE.Vector3();
    if (e.alerted) {
      this._face(e, chest, dt, 7.5);
      _v.subVectors(chest, b.pos); _v.y = 0; const hd = _v.length(); _v.normalize();
      const pref = e.o.range || 7.5;
      if (!e.hasLOS || hd > pref + 3) want.copy(_v);
      else if (hd < pref - 3.5) want.copy(_v).multiplyScalar(-0.55);
      e.strafeT -= dt;
      if (e.strafeT <= 0 || b.hitWall) { e.strafe = Math.random() < 0.5 ? 1 : -1; e.strafeT = 0.8 + Math.random() * 1.4; }
      want.x += -_v.z * e.strafe * 0.88; want.z += _v.x * e.strafe * 0.88;
      if (want.lengthSq() > 1) want.normalize();
    }
    const k = 1 - Math.exp(-8.5 * dt);
    b.vel.x += (want.x * e.st.speed - b.vel.x) * k;
    b.vel.z += (want.z * e.st.speed - b.vel.z) * k;
    b.vel.y -= 20 * dt;
    this.g.world.moveBody(b, dt);
    e.g.position.copy(b.pos);
    // Diagonal quadrupedal gallop gait animation
    const sp = Math.hypot(b.vel.x, b.vel.z);
    e.walk += dt * (1.2 + sp * 3.1);
    const sw = Math.min(1, sp / 2.2);
    for (const L of m.legs) {
      const ph = e.walk + L.phase;
      L.hip.rotation.x = Math.sin(ph) * 0.62 * sw;
      L.knee.rotation.x = -Math.max(0, Math.cos(ph)) * 0.78 * sw;
    }
    e.flinch = Math.max(0, (e.flinch || 0) - dt * 6);
    m.bodyG.position.y = 0.64 + Math.abs(Math.sin(e.walk)) * 0.048 * sw;
    m.bodyG.rotation.x = Math.cos(e.walk * 2) * 0.045 * sw - e.flinch * 0.25;
    m.bodyG.rotation.z = (-b.vel.x * Math.cos(e.yaw) + b.vel.z * Math.sin(e.yaw)) * 0.025;
    if (e.alerted && dist < 60) {
      if (e.hasLOS && e.fireT < 0.4 && e.burst === 0) {
        m.muzzle.getWorldPosition(_v);
        this.g.fx.line(_v, chest, [3.5, 0.5, 0.3], 0.015, 0.6);
      }
      this._tryFire(e, dt, chest, m.muzzle, { gap: 0.09, spread: 0.032 });
    }
  }

  _walker(e, dt, chest, dist) {
    const b = e.body, m = e.model, heavy = e.type === 'heavy';
    const want = new THREE.Vector3();
    if (e.alerted) {
      this._face(e, chest, dt, heavy ? 2.5 : 5);
      _v.subVectors(chest, b.pos); _v.y = 0; const hd = _v.length(); _v.normalize();
      const pref = e.o.range || (heavy ? 16 : 12);
      if (!e.hasLOS || hd > pref + 6) want.copy(_v);
      else if (hd < pref - 6) want.copy(_v).multiplyScalar(-0.7);
      e.strafeT -= dt; if (e.strafeT <= 0 || b.hitWall) { e.strafe = Math.random() < 0.4 ? 0 : Math.random() < 0.5 ? 1 : -1; e.strafeT = 1 + Math.random() * 2; }
      want.x += -_v.z * e.strafe * 0.7; want.z += _v.x * e.strafe * 0.7;
      if (b.hitWall && !e.hasLOS) { want.x += -_v.z * 1.5 * (e.strafe || 1); want.z += _v.x * 1.5 * (e.strafe || 1); }
      if (want.lengthSq() > 1) want.normalize();
      if (e.o.hold) want.set(0, 0, 0);
    } else if (e.o.patrol) {
      const pt = e.o.patrol[e.pi || 0]; _v.set(pt[0] - b.pos.x, 0, pt[1] - b.pos.z);
      if (_v.length() < 1) e.pi = ((e.pi || 0) + 1) % e.o.patrol.length; else { want.copy(_v.normalize()).multiplyScalar(0.45); this._face(e, _v2.set(pt[0], 0, pt[1]), dt, 3); }
    }
    const k = 1 - Math.exp(-6 * dt);
    b.vel.x += (want.x * e.st.speed - b.vel.x) * k; b.vel.z += (want.z * e.st.speed - b.vel.z) * k;
    b.vel.y -= 20 * dt;
    this.g.world.moveBody(b, dt);
    e.g.position.copy(b.pos);
    // animation
    const sp = Math.hypot(b.vel.x, b.vel.z);
    e.walk += dt * sp * (heavy ? 2.2 : 3.4);
    const sw = Math.min(1, sp / 2);
    for (const L of m.legs) {
      const ph = e.walk + (L.side > 0 ? 0 : Math.PI);
      L.hip.rotation.x = Math.sin(ph) * 0.55 * sw;
      L.knee.rotation.x = Math.max(0, Math.cos(ph)) * 0.8 * sw;
    }
    m.torso.position.y = 1.08 + Math.abs(Math.sin(e.walk)) * 0.04 * sw;
    e.flinch = Math.max(0, (e.flinch || 0) - dt * 5);
    m.torso.rotation.x = -e.flinch * 0.3;
    m.torso.rotation.z = Math.sin(e.walk) * 0.04 * sw;
    // aim torso pitch at player
    _v.subVectors(chest, b.pos); const pitch = Math.atan2(_v.y - 1.4 * e.scale, Math.hypot(_v.x, _v.z));
    m.arms[1].sh.rotation.x = -1.57 + -pitch * 0.9 + 0.2; m.arms[0].sh.rotation.x = -1.4 - pitch * 0.9 + 0.2;
    if (e.alerted && dist < 75) {
      this._tryFire(e, dt, chest, m.muzzle, heavy ? { gap: 0.08, spread: 0.05 } : {});
      if (heavy) {
        e.rocketT = (e.rocketT ?? 4) - dt;
        if (e.rocketT <= 0 && e.hasLOS) { e.rocketT = 5 + Math.random() * 2; this._shootFrom(e, m.g.userData.pod, chest, { kind: 'rocket', speed: 17, dmg: 28, splash: 5, spread: 0.02, w: 0.25, len: 1.2, color: [4, 2, 0.6] }); }
      }
    }
  }

  _turret(e, dt, chest, dist) {
    const m = e.model;
    if (!e.alerted) { m.yawG.rotation.y = Math.sin(e.t * 0.5) * 0.8; return; }
    const want = Math.atan2(-(chest.x - e.body.pos.x), -(chest.z - e.body.pos.z)) - e.g.rotation.y;
    m.yawG.rotation.y += wrap(want - m.yawG.rotation.y) * Math.min(1, dt * 3);
    e.yaw = m.yawG.rotation.y + e.g.rotation.y;
    m.muzzle.getWorldPosition(_v);
    const dy = chest.y - (e.body.pos.y + 1.3), dh = Math.hypot(chest.x - e.body.pos.x, chest.z - e.body.pos.z);
    m.pitchG.rotation.x = Math.atan2(dy, dh);
    // telegraph laser while charging
    if (e.hasLOS && e.fireT < 0.9 && e.burst === 0) {
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(m.pitchG.getWorldQuaternion(_q));
      const hit = this.g.world.raycast(_v, dir, 80); const end = hit ? hit.point : _v.clone().addScaledVector(dir, 80);
      this.g.fx.line(_v, end, [this.pal.bolt[0] * 0.8, this.pal.bolt[1] * 0.3, this.pal.bolt[2] * 0.3], 0.02, 0.8);
    }
    this._tryFire(e, dt, chest, m.muzzle, { gap: 0.09, spread: 0.03 });
  }

  _target(e, dt) {
    if (e.delay > 0) { e.delay -= dt; return; }
    if (!e.raised) { e.raised = true; this.g.audio.mech('bolt'); }
    e.up = Math.min(1, e.up + dt * 5);
    e.upTime -= dt;
    e.model.pivot.rotation.x = -Math.PI / 2 * (1 - e.up);
    if (e.upTime <= 0) { e.alive = false; e.state = 'down'; e.deadT = 0; e.missed = true; this.g.onTargetMissed?.(e); }
  }

  _pylon(e, dt) {
    const m = e.model; m.crystal.rotation.y += dt * 1.5; m.crystal.position.y = 3.3 + Math.sin(e.t * 2) * 0.15;
    const boss = this.list.find((x) => x.type === 'boss' && x.alive);
    if (boss) { m.crystal.getWorldPosition(_v); this.g.fx.line(_v, boss.body.pos, [0.4, 1.4, 3], 0.12 + Math.sin(e.t * 20) * 0.03, 0.8); }
    e.hasLOS = true;
  }

  _boss(e, dt, chest, dist) {
    const m = e.model, g = this.g;
    m.core.rotation.y += dt * 0.6; m.core.rotation.x += dt * 0.3;
    m.shell.rotation.y -= dt * 0.25; m.shell.rotation.z += dt * 0.15;
    m.rings.forEach((r, i) => { r.rotation.x += dt * (0.5 + i * 0.3); r.rotation.y += dt * (0.3 - i * 0.2); });
    m.shards.forEach((s) => { const u = s.userData; u.a += dt * u.sp; s.position.set(Math.cos(u.a) * u.r, u.y + Math.sin(u.a * 2) * 0.5, Math.sin(u.a) * u.r); s.rotation.x += dt * 2; s.rotation.y += dt; });
    const glitch = Math.random() < 0.04; m.shell.scale.setScalar(glitch ? 1.15 : 1); m.core.position.x = glitch ? (Math.random() - 0.5) * 0.4 : 0;
    m.shield.material.opacity += ((e.shield ? 0.22 + Math.sin(e.t * 6) * 0.05 : 0) - m.shield.material.opacity) * Math.min(1, dt * 5);
    m.core.material.emissiveIntensity = e.stun > 0 ? 1.5 + Math.random() * 2 : 5 + Math.sin(e.t * 4);
    const frac = e.hp / e.maxHp;
    g.hud.setBoss(frac, e.shield);
    // phase logic
    if (e.phase === 1 && frac < 0.66) { e.phase = 2; e.shield = true; g.onBossPhase?.(2, e); }
    if (e.phase === 2 && e.shield && this.alive('pylon') === 0 && e.pylonsSpawned) { e.shield = false; e.stun = 5; g.onBossPhase?.(2.5, e); }
    if (e.phase === 2 && !e.shield && frac < 0.36) { e.phase = 3; g.onBossPhase?.(3, e); }
    if (e.stun > 0) { e.stun -= dt; e.body.pos.y += (e.home.y - 3 - e.body.pos.y) * dt; e.g.position.copy(e.body.pos); return; }
    // movement: slow figure-eight around home
    const tt = e.t * 0.25;
    _v.set(e.home.x + Math.sin(tt) * 9, e.home.y + Math.sin(tt * 2) * 1.5, e.home.z + Math.sin(tt * 2) * 4);
    e.body.pos.lerp(_v, Math.min(1, dt * 1.5)); e.g.position.copy(e.body.pos);
    // attacks
    e.atkT -= dt;
    const rate = e.phase === 3 ? 0.65 : 1;
    if (e.atkT <= 0 && !e.laser) {
      const r = Math.random();
      if (e.phase === 3 && r < 0.35) { e.laser = { t: 0, aim: chest.clone().add(new THREE.Vector3(6, 0, 0)) }; g.audio.enemyShot(e.body.pos, 'laser'); g.hud.notify('⚠ 熵 正在充能光束 — 移动！', 'warn'); }
      else if (r < 0.6) { // fan
        const n = e.phase === 3 ? 11 : 7; const base = _v2.subVectors(chest, e.body.pos).normalize();
        const right = new THREE.Vector3(-base.z, 0, base.x).normalize();
        for (let i = 0; i < n; i++) { const off = (i - (n - 1) / 2) * 0.09; const tgt = e.body.pos.clone().add(base.clone().addScaledVector(right, off).multiplyScalar(30)); this.fire(e.body.pos.clone().addScaledVector(base, 2), tgt, { dmg: 9, speed: 24, spread: 0, lead: 0, w: 0.22, len: 2 }); }
        g.audio.enemyShot(e.body.pos);
      } else { // aimed burst
        e.bossBurst = e.phase === 3 ? 8 : 5; e.bossBurstT = 0;
      }
      e.atkT = (2.2 + Math.random()) * rate;
    }
    if (e.bossBurst > 0) { e.bossBurstT -= dt; if (e.bossBurstT <= 0) { e.bossBurst--; e.bossBurstT = 0.13; const f = e.body.pos.clone().add(new THREE.Vector3((Math.random() - .5) * 3, (Math.random() - .5) * 2, 0)); this.fire(f, chest, { dmg: 8, speed: 34, spread: 0.03, w: 0.18 }); g.audio.enemyShot(f); } }
    if (e.laser) {
      const L = e.laser; L.t += dt;
      L.aim.lerp(chest, Math.min(1, dt * (L.t < 1.3 ? 2.5 : 1.15)));
      const dir = _v2.subVectors(L.aim, e.body.pos).normalize();
      const hit = g.world.raycast(e.body.pos, dir, 120); const end = hit ? hit.point : e.body.pos.clone().addScaledVector(dir, 120);
      if (L.t < 1.3) g.fx.line(e.body.pos, end, [3, 0.4, 0.4], 0.05, 0.7);
      else {
        g.fx.line(e.body.pos, end, [4, 1.2, 1.2], 0.6, 1); g.fx.line(e.body.pos, end, [6, 5, 5], 0.18, 1);
        if (Math.random() < 0.5) { g.fx.sparks(end, hit ? hit.normal : null, 4, [4, 1.5, 0.6], 6); g.fx.smoke(end, 1, [0.2, 0.2, 0.2], 0.8, 1); }
        // damage if player near the beam segment
        _v.subVectors(chest, e.body.pos); const t = Math.max(0, Math.min(e.body.pos.distanceTo(end), _v.dot(dir)));
        const cp = e.body.pos.clone().addScaledVector(dir, t);
        if (cp.distanceTo(chest) < 0.9) { g.player.damage(45 * dt, e.body.pos); }
        g.player.addShake(0.02);
      }
      if (L.t > 4) e.laser = null;
    }
    e.summonT -= dt;
    if (e.summonT <= 0 && this.alive() < 9) {
      e.summonT = e.phase === 1 ? 16 : 13;
      for (let i = 0; i < 2; i++) this.spawn('drone', e.body.pos.x + (i ? 4 : -4), e.home.y - 2, e.body.pos.z + 2, { tag: 'boss-adds', alert: true });
    }
  }

  _updateDead(e, dt, i) {
    const g = this.g;
    if (e.state === 'gone') { this.list.splice(i, 1); return; }
    e.deadT += dt;
    if (e.type === 'target') {
      e.up = Math.max(0, e.up - dt * 6); e.model.pivot.rotation.x = -Math.PI / 2 * (1 - e.up);
      if (e.deadT > 0.6 && !e.o.keep) { this._remove(e); this.list.splice(i, 1); }
      return;
    }
    if (e.type === 'drone') {
      const b = e.body; b.vel.y -= 14 * dt; b.pos.addScaledVector(b.vel, dt);
      e.g.rotation.y += e.spin * dt; e.model.root.rotation.z += e.spin * 0.3 * dt; e.g.position.copy(b.pos);
      if (Math.random() < 0.5) g.fx.smoke(b.pos, 1, [0.12, 0.12, 0.12], 0.6, 1.2, 0.6, 0.3, 0.5);
      if (Math.random() < 0.3) g.fx.sparks(b.pos, null, 2, this.pal.spark, 3);
      const gy = g.world.groundAt(b.pos.x, b.pos.z, b.pos.y + 0.5);
      if (b.pos.y <= gy + 0.2 || e.deadT > 2.2 || g.world.overlaps(b.pos.x, b.pos.y - 0.2, b.pos.z, 0.2, 0.4)) {
        g.fx.explosion(b.pos, 0.7); g.fx.debrisBurst(b.pos, [0.55, 0.55, 0.55], 10, 7, 0.08); g.player.addShake(Math.max(0, 0.25 - b.pos.distanceTo(g.player.body.pos) * 0.01));
        this._remove(e); this.list.splice(i, 1);
      }
      return;
    }
    if (e.type === 'walker' || e.type === 'heavy' || e.type === 'hound') {
      const m = e.model; const f = Math.min(1, e.deadT / 0.65);
      if (e.type === 'hound') {
        m.root.rotation.z = f * f * 1.38 * (e.strafe || 1);
        m.bodyG.position.y = 0.64 - f * 0.36;
      } else {
        m.root.rotation.x = f * f * 1.45 * (e.fallDir ? Math.sign(e.fallDir.dot(new THREE.Vector3(-Math.sin(e.yaw), 0, -Math.cos(e.yaw))) || 1) * -1 : 1);
        m.root.position.y = -f * 0.15 * (e.scale || 1);
      }
      for (const L of m.legs) L.knee.rotation.x = f * (e.type === 'hound' ? -1.1 : 1.2);
      if (e.deadT < 2 && Math.random() < 0.3) g.fx.sparks(e.body.pos.clone().setY(e.body.pos.y + 1), null, 2, this.pal.spark, 3);
      if (Math.random() < dt * 6) g.fx.smoke(e.body.pos.clone().setY(e.body.pos.y + 0.6), 1, [0.1, 0.1, 0.1], 0.8, 2, 0.5, 0.2, 0.7);
      if (e.deadT > 0.7 && !e.boomed && e.type === 'heavy') { e.boomed = true; g.fx.explosion(e.body.pos.clone().setY(e.body.pos.y + 1), 1.2); }
      if (e.deadT > 6) { e.g.position.y -= dt * 0.5; }
      if (e.deadT > 8) { this._remove(e); this.list.splice(i, 1); }
      return;
    }
    if (e.type === 'boss') {
      const p = e.body.pos;
      if (Math.random() < dt * 8) { const q = p.clone().add(new THREE.Vector3((Math.random() - .5) * 6, (Math.random() - .5) * 5, (Math.random() - .5) * 6)); g.fx.explosion(q, 0.8 + Math.random() * 0.6, [0.8, 2, 3.5]); }
      e.g.rotation.y += dt * (1 + e.deadT); e.model.core.material.emissiveIntensity = 5 + e.deadT * 6;
      g.player.addShake(0.05);
      if (e.deadT > 3.2 && !e.final) { e.final = true; g.fx.explosion(p, 3.5, [1.5, 2.5, 4]); g.fx.debrisBurst(p, [0.3, 0.6, 0.8], 50, 14, 0.25); g.player.addShake(1); g.flash = 1.2; this._remove(e); this.list.splice(i, 1); g.onBossDead?.(e); }
      return;
    }
  }
}
