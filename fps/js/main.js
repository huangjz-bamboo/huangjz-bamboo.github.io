// 来路 · 记忆突围 — game bootstrap, state machine, mission scripting, menus and main loop.
import * as THREE from '../vendor/three.module.min.js';
import { Renderer } from './render.js';
import { setTexQuality, mat, misc, SHADER_U } from './tex.js';
import { World } from './world.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { FX } from './fx.js';
import { Player } from './player.js';
import { Weapons } from './weapons.js';
import { Enemies } from './enemies.js';
import { HUD } from './hud.js';
import * as P from './props.js';
import foxconn from './levels/foxconn.js';
import camp from './levels/camp.js';
import shenzhen from './levels/shenzhen.js';
import sysu from './levels/sysu.js';

const LEVELS = [foxconn, camp, shenzhen, sysu];
const $ = (id) => document.getElementById(id);
const NAMES = { drone: '海鸥无人机', hound: '机械猎犬', walker: '安保机器人', turret: '自动炮塔', heavy: '重装机甲', pylon: '数据节点', boss: '熵', target: '靶标' };
const DIFF = { easy: { diffMul: 0.45, spreadMul: 1.5, cdMul: 1.35, bossMul: 0.65 }, normal: { diffMul: 1, spreadMul: 1, cdMul: 1, bossMul: 1 }, hard: { diffMul: 1.5, spreadMul: 0.7, cdMul: 0.8, bossMul: 1.3 } };
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

class Rain {
  constructor(scene, n = 2800) {
    this.n = n; const g = new THREE.BufferGeometry(); this.p = new Float32Array(n * 6); this.seed = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { this.seed[i * 3] = (Math.random() - 0.5) * 44; this.seed[i * 3 + 1] = Math.random() * 22; this.seed[i * 3 + 2] = (Math.random() - 0.5) * 44; }
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: new THREE.Color(0.62, 0.72, 0.84), transparent: true, opacity: 0.16, depthWrite: false }));
    this.mesh.frustumCulled = false; scene.add(this.mesh); this.t = 0;
  }
  update(dt, cam, fx) {
    this.t += dt; const P = this.p, S = this.seed, cx = cam.position.x, cy = cam.position.y, cz = cam.position.z;
    for (let i = 0; i < this.n; i++) {
      const sx = S[i * 3], sz = S[i * 3 + 2];
      let y = (S[i * 3 + 1] - this.t * 26) % 22; if (y < 0) y += 22;
      const x = cx + (((sx - cx) % 44 + 66) % 44 - 22);
      const z = cz + (((sz - cz) % 44 + 66) % 44 - 22);
      const yy = cy - 6.5 + y;
      P[i * 6] = x; P[i * 6 + 1] = yy; P[i * 6 + 2] = z;
      P[i * 6 + 3] = x + 0.035; P[i * 6 + 4] = yy + 0.52; P[i * 6 + 5] = z + 0.02;
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    // Ground rain splash micro-crown sparks on wet asphalt near player
    if (fx && dt > 0 && Math.random() < Math.min(1, dt * 45)) {
      for (let k = 0; k < 2; k++) {
        const rx = cx + (Math.random() - 0.5) * 18, rz = cz + (Math.random() - 0.5) * 18;
        const gy = fx.world.groundAt(rx, rz, cy + 2);
        if (Math.abs(gy - (cy - 1.6)) < 3.5) {
          fx.sparks(new THREE.Vector3(rx, gy + 0.02, rz), new THREE.Vector3(0, 1, 0), 2, [0.75, 0.9, 1.1], 1.6, { life: 0.14, grav: 0.8, w: 0.009, floor: gy });
        }
      }
    }
  }
}

class Game {
  constructor() {
    this.canvas = $('view');
    this.settings = Object.assign({ quality: this._defaultQuality(), diff: 'normal', adsMode: 'hybrid', sens: 1, fov: 78, vol: 0.8, music: 0.5, invertY: false, showFps: false }, JSON.parse(localStorage.getItem('route-n1-settings') || '{}'));
    this.progress = Object.assign({ chapter: 0, best: {} }, JSON.parse(localStorage.getItem('route-n1-progress') || '{}'));
    Object.assign(this.settings, DIFF[this.settings.diff]);
    this.renderer = new Renderer(this.canvas);
    setTexQuality(this.settings.quality === 'low' ? 512 : 1024, this.settings.quality === 'low' ? 4 : this.renderer.maxAniso);
    this.renderer.setQuality(this.settings.quality);
    this.audio = new Audio(); this.audio.vol = this.settings.vol; this.audio.musicVol = this.settings.music;
    this.input = new Input(this.canvas, $('touch'));
    this.input.adsMode = this.settings.adsMode || 'hybrid';
    this.input.onUnlock = () => { if (this.state === 'play') this.pause(); };
    this.input.onLockChange = () => this._syncLockTip();
    this.input.onImeDetected = () => this.hud?.notify('提示：检测到中文输入法开启，建议按 Shift 切至英文以防候选框干扰', 'warn');
    this.hud = new HUD(this);
    this.player = new Player(this);
    this.player.fovBase = this.settings.fov;
    this.state = 'loading'; this.time = 0; this.timeScale = 1; this.hitstop = 0; this.slowmo = 0; this.hurtFlash = 0; this.shotAberr = 0; this.flash = 0; this.fade = 0;
    this.stats = this._freshStats();
    this.levelIdx = -1; this.anims = []; this.pickups = []; this.interactables = [];
    this.frameMs = 16; this.fpsAcc = 0; this.fpsN = 0; this.dynT = 0;
    if (this.input.isTouch) document.body.classList.add('touch-mode'), $('hud').classList.add('touch-mode');
    addEventListener('resize', () => { this.renderer.resize(); this._checkRotate(); });
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (this.state === 'play') this.pause(); });
    this._bindUI();
  }
  _defaultQuality() { const mobile = matchMedia('(pointer: coarse)').matches; return mobile ? 'medium' : 'high'; }
  _freshStats() { return { shots: 0, hits: 0, kills: 0, headshots: 0, damage: 0, deaths: 0, time: 0, intel: 0, targets: 0, targetTotal: 0 }; }
  saveSettings() { const s = { ...this.settings }; for (const k of ['diffMul', 'spreadMul', 'cdMul', 'bossMul']) delete s[k]; localStorage.setItem('route-n1-settings', JSON.stringify(s)); }
  saveProgress() { localStorage.setItem('route-n1-progress', JSON.stringify(this.progress)); }

  // ------------------------------------------------------------------ boot
  async boot() {
    const fill = $('ld-fill'), txt = $('ld-s');
    const keys = ['concrete', 'concreteDark', 'asphalt', 'asphaltWet', 'epoxy', 'tiles', 'paving', 'brick', 'grass', 'dirt', 'slab', 'metal', 'metalDark', 'panel', 'panelDark', 'corrBlue', 'roofGreen', 'wood', 'plaster',
      'facadeOffice', 'facadeDorm', 'facadeFactory', 'facadeBarracks', 'facadeLingnan', 'facadeHangar', 'water', 'track'];
    for (let i = 0; i < keys.length; i++) {
      txt.textContent = `正在生成程序化材质 · ${keys[i]}`; fill.style.width = (i / keys.length * 70) + '%';
      await nextFrame(); mat(keys[i]);
    }
    ['leafCard', 'frond', 'grassCard', 'bulletHole', 'flash', 'smoke'].forEach((k) => misc(k));
    txt.textContent = '正在构建武器与特效…'; fill.style.width = '78%'; await nextFrame();
    this._initSystems();
    txt.textContent = '正在构建场景…'; fill.style.width = '86%'; await nextFrame();
    await this.loadLevel(Math.min(this.progress.chapter || 0, LEVELS.length - 1), true);
    fill.style.width = '100%'; txt.textContent = '就绪'; await nextFrame();
    $('loading').classList.add('hidden');
    this.showMenu();
    this._checkRotate();
    let last = performance.now();
    const loop = (now) => { requestAnimationFrame(loop); const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; this.frame(dt, now); };
    requestAnimationFrame(loop);
  }

  _initSystems() {
    this.world = new World(this.renderer.scene);
    this.fx = new FX(this.renderer.scene, this.world, this.audio);
    this.weapons = new Weapons(this);
    this.enemies = new Enemies(this);
  }

  // ------------------------------------------------------------------ level
  async loadLevel(idx, menuMode = false) {
    const L = LEVELS[idx];
    this.enemies?.clear();
    this.renderer.clearScene();
    const scene = this.renderer.scene;
    this.world = new World(scene);
    this.fx = new FX(scene, this.world, this.audio);
    this.enemies.g = this; this.enemies.list = []; this.enemies.proj = [];
    this.levelIdx = idx; this.level = L; this.anims = []; this.pickups = []; this.interactables = []; this.rain = null;
    // atmosphere
    this.renderer.setLook(L.look);
    this.renderer.setSky(L.sky, L.envCards || []);
    scene.fog = new THREE.FogExp2(new THREE.Color(L.fog.color), L.fog.density);
    const hemi = new THREE.HemisphereLight(L.light.sky, L.light.ground, L.light.hemi); scene.add(hemi);
    const sun = new THREE.DirectionalLight(L.light.sunColor, L.light.sun);
    const sd = new THREE.Vector3(...L.light.sunDir).normalize();
    sun.userData.dir = sd;
    if (this.renderer.shadowSize) {
      sun.castShadow = true; sun.shadow.mapSize.set(this.renderer.shadowSize, this.renderer.shadowSize);
      const c = sun.shadow.camera; c.left = -32; c.right = 32; c.top = 32; c.bottom = -32; c.near = 1; c.far = 190;
      sun.shadow.bias = -0.00035; sun.shadow.normalBias = 0.028; sun.shadow.radius = 2;
    }
    SHADER_U.uWet.value = L.rain ? 1.0 : (L.wet ?? 0.0);
    scene.add(sun); scene.add(sun.target); this.sun = sun;
    (L.light.points || []).forEach((p) => { const l = new THREE.PointLight(p.color, p.i, p.d ?? 30, 2); l.position.set(...p.pos); scene.add(l); });
    this.weapons.setLighting({ sky: L.light.sky, ground: L.light.ground, hemi: L.light.hemi * 1.1 + 0.3, sunColor: L.light.sunColor, sun: L.light.sun * 0.8 + 0.4, sunDir: L.light.sunDir });
    this.weapons.setSleeve(L.sleeve);
    this.weapons.attachWorldLight(scene, !!(L.rain || L.wet));
    this.enemies.setPalette(L.palette);
    document.documentElement.style.setProperty('--acc', L.color);
    // build
    const ctx = this._ctx();
    this.mission = L.build(ctx);
    this.world.build();
    this.world.bounds = this.mission.bounds || null;
    if (L.rain) { this.rain = new Rain(scene, this.input.isTouch ? 1800 : 3500); }
    // intel
    this.intelTotal = (L.intel || []).length; this.intelFound = 0;
    (L.intel || []).forEach((it) => this._addPickup('intel', it.pos, { text: it.text }));
    (this.mission.pickups || []).forEach((p) => this._addPickup(p[0], p[1], p[2] || {}));
    this.hud.setIntel(0, this.intelTotal);
    // compile shaders to avoid hitches
    const cam = this.renderer.camera;
    cam.position.set(...this.mission.spawn); cam.position.y += 1.6; cam.rotation.set(0, this.mission.yaw || 0, 0);
    try { this.renderer.renderer.compile(scene, cam); } catch (e) { /* non-fatal */ }
    this.audio.setAmbience(L.ambience);
    this.audio.setMusicKey(L.music?.root ?? 45, L.music?.mode ?? 'minor');
    if (this.audio.ctx) this.audio.setReverb(L.reverb?.[0] ?? 1.6, L.reverb?.[1] ?? 3, L.reverb?.[2] ?? 0.3);
    this.cineT = 0;
    await nextFrame();
  }

  _ctx() {
    const g = this;
    return {
      W: this.world, P, mat, THREE, g,
      scene: this.renderer.scene,
      anim: (fn) => this.anims.push(fn),
      door: (x, y, z, w, h, d, m, o = {}) => {
        const geo = new THREE.BoxGeometry(w, h, d); const mesh = new THREE.Mesh(geo, typeof m === 'string' ? mat(m) : m);
        mesh.position.set(x, y + h / 2, z); mesh.castShadow = true; mesh.receiveShadow = true; this.renderer.scene.add(mesh);
        const col = this.world.addCollider(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, { surface: 'metal' });
        const door = { mesh, col, open: false, t: 0, to: o.slide || [0, h + 0.1, 0], base: mesh.position.clone(),
          openDoor: () => { if (door.open) return; door.open = true; this.world.removeCollider(col); this.audio.ui('alarm'); } };
        this.anims.push((dt) => { if (door.open && door.t < 1) { door.t = Math.min(1, door.t + dt * 0.6); const e = door.t * door.t * (3 - 2 * door.t); mesh.position.set(door.base.x + door.to[0] * e, door.base.y + door.to[1] * e, door.base.z + door.to[2] * e); } });
        return door;
      },
    };
  }

  _addPickup(type, pos, o = {}) {
    let mesh;
    if (type === 'intel') {
      mesh = new THREE.Group();
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshStandardMaterial({ color: 0x0a1218, emissive: 0x7fe8ff, emissiveIntensity: 4, roughness: 0.2, flatShading: true }));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.015, 6, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 3, 4) }));
      mesh.add(core, ring); mesh.userData.spin = [core, ring];
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.35, 3, 12, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.6, 0.8), transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      beam.position.y = 1.2; mesh.add(beam);
    } else if (type === 'ammo') {
      mesh = new THREE.Group();
      mesh.add(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.36, 0.42), new THREE.MeshStandardMaterial({ color: 0x46553a, roughness: 0.6, metalness: 0.3 })));
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.06, 0.44), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xffc040, emissiveIntensity: 2.5 })); s.position.y = 0.08; mesh.add(s);
      mesh.children.forEach((c) => (c.castShadow = true));
    } else if (type === 'weapon') {
      mesh = new THREE.Group();
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.9), new THREE.MeshStandardMaterial({ color: 0x2a2c30, metalness: 0.8, roughness: 0.35 })); mesh.add(b);
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.3), new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.6 })); w.position.set(0, -0.03, 0.4); mesh.add(w);
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.02, 6, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.5, 0.8) })); r.rotation.x = Math.PI / 2; r.position.y = -0.4; mesh.add(r);
    }
    mesh.position.set(pos[0], pos[1] ?? 0.6, pos[2]);
    this.renderer.scene.add(mesh);
    const p = { type, mesh, pos: mesh.position.clone(), o, taken: false, t: Math.random() * 6 };
    this.pickups.push(p);
    return p;
  }

  // ------------------------------------------------------------------ mission scripting
  startMission(fromStep = 0) {
    const M = this.mission, L = this.level;
    this.player.reset(M.spawn, M.yaw || 0);
    this.player.fovBase = this.settings.fov;
    this.weapons.owned = ['rifle', 'pistol', ...(L.shotgun ? ['shotgun'] : [])];
    this.weapons.refill(); this.weapons.equip(L.startWeapon || 'rifle', true);
    this.stats = this._freshStats(); this.stats.targetTotal = 0;
    this.hud.setChapter(L.name); this.hud.setWho(L.who); this.hud.setBoss(null); this.hud.clearSubs(); this.hud.setTimer(null);
    this.killChain = 0; this.lastKill = -9;
    this.stepIdx = -1; this.step = null; this.bossDead = false;
    this.checkpoint = null;
    this.hud.card(`CHAPTER ${L.num} · ${L.year}`, L.title, `${L.place} · ${L.role}`, L.quote, 6.5);
    this.hud.letterbox(true); setTimeout(() => this.hud.letterbox(false), 3800);
    this.nextStep(fromStep);
  }

  nextStep(force) {
    const M = this.mission;
    if (this.step) this.step._done = true;
    this.stepIdx = force !== undefined ? force : this.stepIdx + 1;
    if (this.stepIdx >= M.steps.length) { this.completeLevel(); return; }
    const s = this.step = M.steps[this.stepIdx];
    this._resetStep(s);
    if (s.checkpoint !== false) this.checkpoint = { idx: this.stepIdx, pos: this.player.body.pos.toArray(), yaw: this.player.yaw, weapons: this.weapons.snapshot() };
    this._enterStep(s, true);
  }
  _resetStep(s) { s._t = 0; s._wave = 0; s._waveT = 0; s._spawned = false; s._done = false; s._count = 0; s._prog = 0; s._items = null; s._timer = s.time || 0; s._hits = 0; s._resolved = 0; }
  _enterStep(s, first) {
    this.hud.setObjective(s.text, '');
    this.hud.setWaypoint(s.marker || (s.at ? [s.at[0], 1.5, s.at[s.at.length - 1]] : null));
    if (first && this.stepIdx > 0) { this.audio.ui('objective'); }
    if (s.say && first) this.hud.say(s.say);
    s.enter?.(this, s);
    if (s.type === 'interact') {
      const at = s.at; s._ia = { pos: new THREE.Vector3(at[0], at[1], at[2]), r: s.r || 2.4, label: s.label || '按住 E 互动', time: s.time || 2.5, prog: 0 };
    }
    if (s.type === 'collect') {
      s._items = s.items.map((p) => this._addPickup('intel', p, { step: true, text: null }));
      s._items.forEach((it) => { it.mesh.children[0].material = it.mesh.children[0].material.clone(); it.mesh.children[0].material.emissive.set(0xffc060); });
    }
    if (s.type === 'boss') { this._spawnList(s.boss, 'boss'); }
    if (s.type === 'targets') { this.stats.targetTotal += s.targets.length; s.targets.forEach((t) => this.enemies.spawn('target', t[0], t[1] || 0, t[2], { tag: 'tg' + this.stepIdx, delay: t[3] ?? 0, upTime: t[4] ?? s.upTime ?? 3.5, yaw: t[5] ?? 0 })); s._count = s.targets.length; }
  }
  _spawnList(list, tag) {
    for (const [type, x, y, z, o] of list) this.enemies.spawn(type, x, y, z, { tag, ...(o || {}) });
  }
  _updateStep(dt) {
    const s = this.step; if (!s || s._done) return;
    s._t += dt;
    const pp = this.player.body.pos, tag = 's' + this.stepIdx;
    let done = false;
    // waves (usable by any step type)
    if (s.waves) {
      if (s._wave < s.waves.length) {
        const wv = s.waves[s._wave]; s._waveT += dt;
        const prevClear = this.enemies.alive(tag) <= (wv.when ?? 0);
        if ((s._wave === 0 && s._waveT >= (wv.delay ?? 0)) || (s._wave > 0 && prevClear && s._waveT >= (wv.delay ?? 0.8))) {
          this._spawnList(wv.spawns, tag); if (wv.say) this.hud.say(wv.say); if (wv.alarm) this.audio.ui('alarm');
          s._wave++; s._waveT = 0;
        }
      }
    }
    switch (s.type) {
      case 'reach': { const d = Math.hypot(pp.x - s.at[0], pp.z - s.at[1]); done = d < (s.r || 4); break; }
      case 'clear': {
        const remaining = this.enemies.alive(tag);
        const total = s.waves.reduce((a, w) => a + w.spawns.length, 0);
        let killed = 0; for (let i = 0; i < s._wave; i++) killed += s.waves[i].spawns.length; killed -= remaining;
        this.hud.setObjective(s.text, `${Math.max(0, killed)} / ${total}`);
        done = s._wave >= s.waves.length && remaining === 0;
        if (s.marker === undefined) { const e = this.enemies.list.find((x) => x.alive && x.tag === tag); this.hud.setWaypoint(e && s._t > 25 ? [e.body.pos.x, e.body.pos.y + 1.5, e.body.pos.z] : null); }
        break;
      }
      case 'interact': {
        const ia = s._ia; const d = pp.distanceTo(_tmp.set(ia.pos.x, pp.y, ia.pos.z));
        const blocked = s.needClear && this.enemies.alive(tag) > 0;
        if (d < ia.r && !blocked) {
          const held = this.input.down('interact');
          ia.prog = held ? Math.min(1, ia.prog + dt / ia.time) : Math.max(0, ia.prog - dt * 0.5);
          if (held && Math.random() < dt * 10) this.audio.ui('hack');
          this.hud.setInteract(this.input.isTouch ? ia.label.replace('按住 E', '按住 E 键') : ia.label, ia.prog);
          if (ia.prog >= 1) { this.hud.setInteract(null); done = true; this.audio.pickup('intel'); }
        } else { this.hud.setInteract(blocked && d < ia.r ? '先清除附近的敌人' : null, 0); }
        break;
      }
      case 'collect': {
        const got = s._items.filter((i) => i.taken).length;
        this.hud.setObjective(s.text, `${got} / ${s._items.length}`);
        const next = s._items.find((i) => !i.taken); this.hud.setWaypoint(next ? [next.pos.x, next.pos.y + 0.5, next.pos.z] : null);
        done = got === s._items.length;
        break;
      }
      case 'survive': {
        s._timer -= dt; this.hud.setTimer(Math.max(0, s._timer), s.timerLabel || '坚守');
        const sp = s.spawner; s._spT = (s._spT ?? 1) - dt;
        if (s._spT <= 0 && this.enemies.alive(tag) < sp.max) {
          s._spT = sp.every * (0.7 + Math.random() * 0.6);
          const pt = sp.points[(Math.random() * sp.points.length) | 0]; const type = sp.types[(Math.random() * sp.types.length) | 0];
          this.enemies.spawn(type, pt[0] + (Math.random() - .5) * 4, type === 'drone' ? 4 + Math.random() * 3 : (pt[1] || 0), pt[2] + (Math.random() - .5) * 4, { tag, alert: true });
        }
        if (s._timer <= 0) {
          done = true; this.hud.setTimer(null);
          for (const e of this.enemies.list) if (e.alive && e.tag === tag) { const c = e.body.pos.clone(); c.y += 1; this.fx.explosion(c, 0.6); e.alive = false; e.state = 'gone'; this.enemies._remove(e); }
        }
        break;
      }
      case 'targets': {
        this.hud.setObjective(s.text, `命中 ${s._hits} / ${s._count}`);
        done = s._resolved >= s._count && s._t > 1;
        if (done) s.result?.(this, s._hits, s._count);
        break;
      }
      case 'wait': done = s._t >= s.time; break;
      case 'boss': done = this.bossDead; break;
      case 'custom': done = s.update(this, dt, s); break;
    }
    if (s.update && s.type !== 'custom') s.update(this, dt, s);
    if (done) { s.done?.(this, s); this.nextStep(); }
  }

  onTargetMissed(e) { if (this.step?.type === 'targets') this.step._resolved++; }
  onEnemyKilled(e, head) {
    if (e.type === 'target') { if (this.step?.type === 'targets') { this.step._hits++; this.step._resolved++; } this.stats.targets++; return; }
    this.stats.kills++;
    const names = this.level.names || {};
    this.killChain = this.time - this.lastKill < 2.6 ? this.killChain + 1 : 1; this.lastKill = this.time;
    this.hud.notify(`击毁 ${names[e.type] || NAMES[e.type]}${head ? ' · 爆头' : ''}`, head ? 'good' : '');
    if (this.killChain >= 2) this.hud.medal(['', '', '双杀', '三杀', '四杀', '暴走'][Math.min(5, this.killChain)], 'MULTI KILL');
    else if (head) this.hud.medal('爆头', 'HEADSHOT');
    this.hitstop = e.type === 'heavy' ? 0.14 : e.type === 'pylon' ? 0.1 : 0.04;
    if (Math.random() < (e.type === 'heavy' ? 1 : 0.22)) { const p = e.body.pos.clone(); this._addPickup('ammo', [p.x, this.world.groundAt(p.x, p.z, p.y + 1) + 0.25, p.z]); }
    const s = this.step, tag = 's' + this.stepIdx;
    if (s && (s.type === 'clear') && s._wave >= (s.waves?.length || 0) && this.enemies.alive(tag) === 0) this.slowmo = 0.7;
    if (e.type === 'heavy') this.slowmo = 0.8;
  }
  onBossPhase(ph, boss) {
    const s = this.step;
    if (ph === 2) {
      this.hud.say(s.sayPhase2 || [{ who: '熵', text: '你以为，来路是可以被证明的吗？' }]);
      this.hud.notify('熵 展开护盾 — 摧毁三个数据节点', 'warn'); this.audio.ui('alarm');
      for (const p of s.pylons) this.enemies.spawn('pylon', p[0], 0, p[1], { tag: 'pylon' });
      boss.pylonsSpawned = true;
      if (s.adds2) this._spawnList(s.adds2, 'boss-adds');
      this.hud.setObjective('摧毁数据节点', '');
    } else if (ph === 2.5) {
      this.hud.notify('护盾瓦解 — 熵 进入宕机状态，集中火力！', 'good'); this.hud.medal('护盾击破', 'SHIELD DOWN');
      this.hud.setObjective(s.text, ''); this.slowmo = 0.6;
    } else if (ph === 3) {
      this.hud.say(s.sayPhase3 || [{ who: '熵', text: '……那就把你，也写成噪声。' }]);
      if (s.adds3) this._spawnList(s.adds3, 'boss-adds');
    }
  }
  onBossDead() { this.bossDead = true; this.slowmo = 2.5; this.hud.setBoss(null); this.hud.medal('熵 已被清除', 'FINAL'); }

  onPlayerDeath() {
    this.stats.deaths++;
    this.state = 'dead'; this.input.enabled = false; this.input.unlock();
    this.timeScale = 0.25;
    const tips = ['利用掩体，等待生命值恢复。', '发光的面罩与「眼睛」是机器的弱点。', '冲刺时无法开火，交火前先停下。', '瞄准射击（右键/「瞄」）大幅提升精度。', '敌方能量弹速度不快，横向移动可以闪避。', '重装机甲的火箭弹有溅射伤害，保持距离。'];
    $('death-tip').textContent = '提示：' + tips[(Math.random() * tips.length) | 0];
    setTimeout(() => { $('death').classList.remove('hidden'); $('touch').classList.add('hidden'); }, 1200);
  }
  retryCheckpoint() {
    $('death').classList.add('hidden');
    const cp = this.checkpoint;
    for (const e of this.enemies.list) if (e.tag !== 'boss' || this.step?.type !== 'boss') { this.enemies._remove(e); }
    this.enemies.list = this.enemies.list.filter((e) => false); this.enemies.proj = [];
    this.player.reset(cp.pos, cp.yaw); this.weapons.restore(cp.weapons);
    this.hud.setBoss(null); this.hud.setTimer(null); this.hud.setInteract(null);
    if (this.step?._items) for (const it of this.step._items) if (!it.taken) { this.renderer.scene.remove(it.mesh); it.taken = true; it.dead = true; }
    this.bossDead = false;
    this.stepIdx = cp.idx; this.step = this.mission.steps[cp.idx]; this._resetStep(this.step); this._enterStep(this.step, false);
    this.timeScale = 1; this.hurtFlash = 0;
    this.play();
  }

  completeLevel() {
    this.state = 'complete'; this.input.enabled = false; this.input.unlock();
    const L = this.level, st = this.stats;
    const acc = st.shots ? st.hits / st.shots : 0;
    const score = Math.min(1, acc * 1.6) * 30 + Math.min(1, st.headshots / Math.max(1, st.kills) * 2.5) * 25 + (st.deaths === 0 ? 25 : Math.max(0, 25 - st.deaths * 8)) + (this.intelFound / Math.max(1, this.intelTotal)) * 20;
    const rank = score >= 85 ? 'S' : score >= 70 ? 'A' : score >= 50 ? 'B' : 'C';
    const prev = this.progress.best[L.id]; if (!prev || 'SABC'.indexOf(rank) < 'SABC'.indexOf(prev)) this.progress.best[L.id] = rank;
    this.progress.chapter = Math.min(LEVELS.length - 1, Math.max(this.progress.chapter || 0, this.levelIdx + 1)); this.saveProgress();
    this.audio.ui('complete');
    if (this.levelIdx === LEVELS.length - 1) { setTimeout(() => this.showEnding(rank), 2500); return; }
    $('cp-k').textContent = `CHAPTER ${L.num} 完成`; $('cp-t').textContent = L.title; $('cp-rank').textContent = rank;
    const m = Math.floor(st.time / 60), s = Math.floor(st.time % 60);
    $('cp-grid').innerHTML = [['用时', `${m}:${String(s).padStart(2, '0')}`], ['击毁', st.kills], ['命中率', Math.round(acc * 100) + '%'], ['爆头', st.headshots], ['阵亡', st.deaths], ['记忆碎片', `${this.intelFound}/${this.intelTotal}`], ...(st.targetTotal ? [['靶标命中', `${st.targets}/${st.targetTotal}`]] : [])]
      .map(([k, v]) => `<div>${k}<b>${v}</b></div>`).join('');
    $('cp-q').textContent = L.outro || '';
    setTimeout(() => { $('complete').classList.remove('hidden'); $('touch').classList.add('hidden'); this.hud.show(false); }, 2200);
  }

  showEnding(rank) {
    this.hud.show(false); $('touch').classList.add('hidden');
    const st = this.stats;
    $('end-inner').innerHTML = `
      <div class="k">EPILOGUE · N = 1</div>
      <h2>来路仍在继续</h2>
      <p>噪声退去，屏幕上的论文光标还在闪。<br>车间、军营、街道、校园——它们没有被改写，只是被重新读懂了一遍。</p>
      <div class="tl">
        <div style="animation-delay:.3s"><b>2015—2019</b><span>湖北大学 · 市场营销 · 营销挑战赛省级一等奖 · 爱知行动社副会长</span></div>
        <div style="animation-delay:.6s"><b>2019—2020</b><span>富士康龙华园区 · 业务助理 · 在订单与产线之间</span></div>
        <div style="animation-delay:.9s"><b>2020—2022</b><span>空军某部 · 服役两年 · 嘉奖一次 · “四有”优秀士兵</span></div>
        <div style="animation-delay:1.2s"><b>2023</b><span>深圳 · 销售经理 · 500 通电话、50 万方案、25+ 位地产 CTO 的年会</span></div>
        <div style="animation-delay:1.5s"><b>2024—2027</b><span>中山大学 · 社会学硕士 · 把在市场、车间与军营里攒下的问题，换成数据与方法去回答</span></div>
        <div style="animation-delay:1.8s"><b>现在</b><span>从一个具体需求出发，把想法做成能用的工具——包括这款游戏</span></div>
      </div>
      <p style="color:var(--dim);font-size:13px">终章评价 ${rank} · 本章击毁 ${st.kills} · 爆头 ${st.headshots} · 记忆碎片 ${this.intelFound}/${this.intelTotal}</p>
      <div><a href="/">返回个人志</a><button id="end-again">再玩一次</button></div>
      <p style="color:rgba(220,228,236,.4);font-size:12px;margin-top:4vh">《来路 · 记忆突围》· 黄京竺 · 以 AI 协作编写的纯代码作品</p>`;
    $('ending').classList.remove('hidden');
    $('end-again').onclick = () => { $('ending').classList.add('hidden'); this.quitToMenu(0); };
  }

  // ------------------------------------------------------------------ UI / states
  _bindUI() {
    document.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => {
      this.audio.init(); this.audio.ui();
      const a = b.dataset.m;
      if (a === 'new') this.newGame();
      if (a === 'continue') this.startChapter(this.progress.chapter || 0);
      if (a === 'chapters') this._openChapters();
      if (a === 'settings') this._openPanel('settings');
      if (a === 'help') this._openPanel('help');
      if (a === 'fullscreen') this.toggleFullscreen(false);
    }));
    document.querySelectorAll('a[href="/"]').forEach((a) => a.addEventListener('click', () => { this._leavingCleanly = true; }));
    addEventListener('beforeunload', (e) => {
      if (this.state === 'play' && this.stats?.time > 8 && !this._leavingCleanly) {
        e.preventDefault();
        e.returnValue = '';
      }
    });
    document.querySelectorAll('[data-fs]').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      this.audio.init(); this.audio.ui();
      this.toggleFullscreen(this.state === 'play');
    }));
    const lockTip = $('lock-tip');
    if (lockTip) {
      lockTip.addEventListener('click', (e) => {
        if (e.target.closest?.('[data-fs]')) return;
        this.input.lock();
      });
    }
    document.addEventListener('fullscreenchange', () => {
      const fs = !!document.fullscreenElement;
      if (fs) {
        navigator.keyboard?.lock?.(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyR', 'KeyQ', 'KeyE', 'KeyF', 'KeyG', 'Tab', 'Space']).catch(() => {});
      } else {
        navigator.keyboard?.unlock?.();
      }
      document.querySelectorAll('[data-fs-label]').forEach((el) => {
        el.textContent = fs ? '退出全屏' : '全屏沉浸模式';
      });
      this.renderer.resize();
    });
    document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => { this.audio.ui(); b.closest('.screen').classList.add('hidden'); if (this._panelFromPause) { this._panelFromPause = false; } }));
    document.querySelectorAll('[data-p]').forEach((b) => b.addEventListener('click', () => {
      this.audio.ui(); const a = b.dataset.p;
      if (a === 'resume') this.resume();
      if (a === 'fullscreen') this.toggleFullscreen(true);
      if (a === 'restart') { $('pause').classList.add('hidden'); this.retryCheckpoint(); }
      if (a === 'settings') { this._panelFromPause = true; this._openPanel('settings'); }
      if (a === 'quit') { $('pause').classList.add('hidden'); this.quitToMenu(); }
    }));
    document.querySelectorAll('[data-d]').forEach((b) => b.addEventListener('click', () => { this.audio.ui(); if (b.dataset.d === 'retry') this.retryCheckpoint(); else { $('death').classList.add('hidden'); this.quitToMenu(); } }));
    document.querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', () => {
      this.audio.ui(); $('complete').classList.add('hidden');
      if (b.dataset.c === 'next') this.startChapter(this.levelIdx + 1); else this.quitToMenu();
    }));
    $('intro-skip').addEventListener('click', () => this._endIntro?.());
    $('rotate-ok').addEventListener('click', () => { $('rotate').classList.add('hidden'); this._rotateDismissed = true; });
    const noteBtn = $('note-btn'), noteCard = $('note-card');
    if (noteBtn && noteCard) {
      noteBtn.addEventListener('click', () => {
        this.audio.init(); this.audio.ui();
        const open = noteCard.classList.toggle('hidden');
        noteBtn.querySelector('b').textContent = open ? '+' : '−';
      });
    }
    // settings
    const S = this.settings;
    const bind = (id, key, fmt, apply) => {
      const el = $(id), out = $(id + '-o');
      if (el.type === 'checkbox') el.checked = !!S[key]; else el.value = S[key];
      if (out) out.textContent = fmt(S[key]);
      el.addEventListener('input', () => { S[key] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? parseFloat(el.value) : el.value; if (out) out.textContent = fmt(S[key]); apply?.(S[key]); this.saveSettings(); });
    };
    bind('s-quality', 'quality', (v) => v, (v) => { this.renderer.setQuality(v); if (this.sun && this.renderer.shadowSize) { this.sun.castShadow = true; this.sun.shadow.mapSize.set(this.renderer.shadowSize, this.renderer.shadowSize); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; } else if (this.sun) this.sun.castShadow = false; });
    bind('s-diff', 'diff', (v) => v, (v) => Object.assign(S, DIFF[v]));
    if ($('s-ads')) bind('s-ads', 'adsMode', (v) => v, (v) => { this.input.adsMode = v; this.input.cancelAds(); });
    bind('s-sens', 'sens', (v) => (+v).toFixed(2));
    bind('s-fov', 'fov', (v) => v + '°', (v) => { this.player.fovBase = v; });
    bind('s-vol', 'vol', (v) => Math.round(v * 100) + '%', (v) => this.audio.setVolume(v));
    bind('s-mus', 'music', (v) => Math.round(v * 100) + '%', (v) => { this.audio.musicVol = v; });
    bind('s-inv', 'invertY', () => '');
    bind('s-fps', 'showFps', () => '', (v) => $('fps').classList.toggle('hidden', !v));
    $('fps').classList.toggle('hidden', !S.showFps);
    // pause on touch button / Escape handled through input
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.input.clearState();
        if (this.state === 'play') this.pause();
      }
    });
  }

  toggleFullscreen(reLock = false) {
    const docEl = document.documentElement;
    if (!document.fullscreenElement && docEl.requestFullscreen) {
      docEl.requestFullscreen({ navigationUI: 'hide' }).then(() => {
        if (this.input.isTouch) screen.orientation?.lock?.('landscape').catch(() => {});
        else if (reLock || this.state === 'play') this.input.lock();
      }).catch(() => {});
    } else if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }

  _syncLockTip() {
    const el = $('lock-tip');
    if (!el) return;
    const needLock = this.state === 'play' && !this.input.isTouch && !this.input.locked;
    el.classList.toggle('hidden', !needLock);
  }
  _openPanel(id) { $(id).classList.remove('hidden'); }
  _openChapters() {
    const box = $('chs');
    box.innerHTML = LEVELS.map((L, i) => `<button class="chc" data-ch="${i}" style="--c:${L.color}"><span class="n">CHAPTER ${L.num} · ${L.year}</span><h3>${L.short}</h3><span class="y">${L.place}</span><p>${L.blurb}</p>${this.progress.best[L.id] ? `<span class="best">最佳评价 ${this.progress.best[L.id]}</span>` : ''}</button>`).join('');
    box.querySelectorAll('[data-ch]').forEach((b) => b.addEventListener('click', () => { this.audio.ui(); $('chapters').classList.add('hidden'); this.startChapter(+b.dataset.ch); }));
    this._openPanel('chapters');
  }
  _checkRotate() {
    const show = this.input.isTouch && innerHeight > innerWidth && !this._rotateDismissed && this.state !== 'loading';
    $('rotate').classList.toggle('hidden', !show);
  }

  showMenu() {
    this.state = 'menu'; this.input.enabled = false; this.input.clearState(); this._syncLockTip();
    $('menu').classList.remove('hidden'); this.hud.show(false); $('touch').classList.add('hidden');
    const c = this.progress.chapter || 0;
    $('m-continue').classList.toggle('hidden', !(c > 0));
    $('m-cont-ch').textContent = LEVELS[c].short;
    this.cineT = 0;
  }

  async newGame() {
    $('menu').classList.add('hidden');
    await this._intro();
    await this.startChapter(0);
  }
  _intro() {
    return new Promise((res) => {
      const el = $('intro'), inner = $('intro-inner');
      const lines = ['2027 年春，毕业论文的最后一夜。', '我训练的模型「熵」在一次越界运行后失控，', '开始改写我的记忆——', '车间、军营、街道、校园，每一段来路都被它写成钢铁与噪声。', '要写完最后一章，我得亲手把它们夺回来。'];
      inner.innerHTML = `<div class="k">PROLOGUE · 2027</div>` + lines.map((l, i) => `<p style="animation-delay:${0.4 + i * 1.5}s">${l}</p>`).join('');
      el.classList.remove('hidden');
      let t;
      this._endIntro = () => { clearTimeout(t); el.classList.add('hidden'); this._endIntro = null; res(); };
      t = setTimeout(() => this._endIntro?.(), (0.4 + lines.length * 1.5 + 2.2) * 1000);
    });
  }

  async startChapter(i) {
    $('menu').classList.add('hidden');
    this.audio.init();
    if (this.input.isTouch && document.documentElement.requestFullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => screen.orientation?.lock?.('landscape').catch(() => { })).catch(() => { });
    }
    if (i !== this.levelIdx || this.state !== 'menu') {
      this.state = 'loading'; this.input.enabled = false;
      $('loading').classList.remove('hidden'); $('ld-s').textContent = `正在载入 · ${LEVELS[i].short}`; $('ld-fill').style.width = '60%';
      await nextFrame(); await nextFrame();
      await this.loadLevel(i);
      $('loading').classList.add('hidden');
    }
    this.audio.setReverb(this.level.reverb?.[0] ?? 1.6, this.level.reverb?.[1] ?? 3, this.level.reverb?.[2] ?? 0.3);
    if (this.audio._pendingAmb) { this.audio.setAmbience(this.audio._pendingAmb); this.audio._pendingAmb = null; }
    else this.audio.setAmbience(this.level.ambience);
    this.startMission(0);
    this.play();
  }

  play() {
    this.state = 'play'; this.input.enabled = true; this.input.resetTouchToggles();
    document.activeElement?.blur?.();
    this.hud.show(true);
    $('touch').classList.toggle('hidden', !this.input.isTouch);
    if (!this.input.isTouch) this.input.lock();
    this._syncLockTip();
    setTimeout(() => this._syncLockTip(), 120);
  }
  pause() {
    if (this.state !== 'play') return;
    this.state = 'pause'; this.input.enabled = false; this.input.clearState(); this._syncLockTip();
    $('pause-ch').textContent = this.level.name; $('pause-obj').textContent = '当前目标：' + (this.step?.text || '');
    $('pause').classList.remove('hidden'); $('touch').classList.add('hidden');
    if (this.audio.ctx) this.audio.ctx.suspend();
  }
  resume() {
    $('pause').classList.add('hidden'); if (this.audio.ctx) this.audio.ctx.resume();
    this.play();
  }
  async quitToMenu(idx) {
    this.input.unlock(); this.hud.show(false); this.hud.clearSubs(); this.hud.setBoss(null);
    if (this.audio.ctx) this.audio.ctx.resume();
    this.enemies.clear();
    if (idx !== undefined && idx !== this.levelIdx) await this.loadLevel(idx);
    else await this.loadLevel(this.levelIdx);
    this.showMenu();
  }

  // ------------------------------------------------------------------ frame
  frame(rdt, now) {
    this.frameMs += (rdt * 1000 - this.frameMs) * 0.05;
    const R = this.renderer;
    if (this.settings.showFps) { this.fpsAcc += rdt; this.fpsN++; if (this.fpsAcc > 0.5) { $('fps').textContent = `${Math.round(this.fpsN / this.fpsAcc)} FPS · ${R.rw}×${R.rh}`; this.fpsAcc = 0; this.fpsN = 0; } }
    if (this.input.pressed('pause') && this.state === 'play') this.pause();
    let dt = rdt;
    if (this.state === 'play' || this.state === 'dead') {
      if (this.hitstop > 0) { this.hitstop -= rdt; dt = rdt * 0.05; }
      else if (this.slowmo > 0) { this.slowmo -= rdt; dt = rdt * 0.35; }
      dt *= this.state === 'dead' ? this.timeScale : 1;
      this.time += dt; this.stats.time += dt;
      if (this.state === 'play') { this.player.update(dt, this.input); this.weapons.update(dt, this.input); }
      else { const c = R.camera; c.position.y += (this.player.body.pos.y + 0.3 - c.position.y) * Math.min(1, rdt * 2); c.rotation.z += (0.5 - c.rotation.z) * rdt * 2; c.updateMatrixWorld(); }
      this.enemies.update(dt);
      if (this.state === 'play') this._updateStep(dt);
      this._updatePickups(dt);
      this.hud.update(rdt);
      this.mission.update?.(this, dt);
      // sun / shadow follow (texel-snapped tight 64m frustum per Three.js Manual)
      if (this.sun) { const p = this.player.body.pos; const s = 64 / (this.renderer.shadowSize || 1024); const x = Math.round(p.x / s) * s, z = Math.round(p.z / s) * s; this.sun.target.position.set(x, 0, z); this.sun.position.set(x + this.sun.userData.dir.x * 95, this.sun.userData.dir.y * 95, z + this.sun.userData.dir.z * 95); }
    } else if (this.state === 'menu' || this.state === 'loading' || this.state === 'complete' || this.state === 'pause') {
      if (this.state === 'menu') this._cinematic(rdt);
      if (this.state !== 'pause') { this.time += rdt; this.enemies.update(rdt * (this.state === 'menu' ? 0 : 1)); }
    }
    SHADER_U.uTime.value = this.time;
    for (const a of this.anims) a(this.state === 'pause' ? 0 : dt, this.time);
    if (this.rain) this.rain.update(this.state === 'pause' ? 0 : dt, R.camera, this.fx);
    if (this.fx) this.fx.update(this.state === 'pause' ? 0 : dt, R.camera, R.rh / (2 * Math.tan(THREE.MathUtils.degToRad(R.camera.fov) / 2)));
    // post fx
    this.hurtFlash = Math.max(0, this.hurtFlash - rdt * 1.6);
    this.shotAberr = Math.max(0, (this.shotAberr || 0) - rdt * 16);
    this.flash = Math.max(0, this.flash - rdt * 0.8);
    const hpF = this.player.hp / this.player.maxHp;
    const lowHp = this.state === 'play' || this.state === 'dead' ? Math.max(0, (0.4 - hpF) / 0.4) : 0;
    R.showVM = this.state === 'play' || this.state === 'dead' || this.state === 'pause';
    const wetLens = this.level?.rain ? 0.72 : (this.level?.wet ? 0.16 : 0);
    R.setFx({ damage: Math.min(1, this.hurtFlash * 0.8 + lowHp * (0.35 + Math.sin(this.time * 6) * 0.1)), aberr: this.hurtFlash * 2 + lowHp * 0.6 + this.shotAberr, desat: lowHp * 0.6 + (this.state === 'dead' ? 0.7 : 0), flash: this.flash * 2.5, heal: 0, fade: this.fade, wetLens });
    R.render(this.time);
    this.input.endFrame();
    // dynamic resolution (keep >= 0.85 crisp floor so frame never turns pixelated)
    this.dynT += rdt;
    if (this.dynT > 2.5 && this.state === 'play') {
      this.dynT = 0;
      if (this.frameMs > 36 && R.renderScale > 0.85) { R.renderScale = Math.max(0.85, R.renderScale - 0.05); R.resize(); }
      else if (this.frameMs < 24 && R.renderScale < 1) { R.renderScale = Math.min(1, R.renderScale + 0.05); R.resize(); }
    }
  }

  _cinematic(dt) {
    const c = this.mission?.cine; if (!c) return;
    this.cineT += dt;
    const cam = this.renderer.camera;
    const T = c.length, seg = 14, t = ((this.cineT / seg) % T + T) % T, i = Math.floor(t), f = t - i;
    const a = c[i], b = c[(i + 1) % T];
    const e = f * f * (3 - 2 * f);
    cam.position.set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f);
    const look = new THREE.Vector3(a[3] + (b[3] - a[3]) * e, a[4] + (b[4] - a[4]) * e, a[5] + (b[5] - a[5]) * e);
    cam.lookAt(look); cam.fov = 60; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const AL = this.audio.listener; AL.x = cam.position.x; AL.z = cam.position.z;
    if (this.sun) { this.sun.target.position.set(cam.position.x, 0, cam.position.z); this.sun.position.copy(this.sun.target.position).addScaledVector(this.sun.userData.dir, 100); }
  }

  _updatePickups(dt) {
    const pp = this.player.body.pos;
    for (const p of this.pickups) {
      if (p.taken) continue;
      p.t += dt;
      p.mesh.position.y = p.pos.y + Math.sin(p.t * 2) * 0.08;
      p.mesh.rotation.y += dt * (p.type === 'intel' ? 1.5 : 0.8);
      if (p.type === 'intel' && p.mesh.userData.spin) p.mesh.userData.spin[1].rotation.x = p.t;
      if (this.state !== 'play') continue;
      const d = Math.hypot(pp.x - p.pos.x, pp.z - p.pos.z), dy = Math.abs(pp.y + 0.8 - p.pos.y);
      if (d < 1.3 && dy < 2) {
        if (p.type === 'ammo') { const full = this.weapons.owned.every((id) => this.weapons.list[id].reserve >= this.weapons.list[id].def.reserve * 1.5) && this.weapons.grenades >= this.weapons.maxGrenades; if (full) continue; this.weapons.addAmmo(0.6); this.audio.pickup('ammo'); this.hud.notify('弹药与战术手雷补给', 'info'); }
        if (p.type === 'weapon') { this.weapons.give(p.o.id); this.weapons.equip(p.o.id); this.audio.pickup('intel'); this.hud.notify(`获得 ${p.o.name || p.o.id}`, 'good'); }
        if (p.type === 'intel') {
          this.audio.pickup('intel');
          if (p.o.text) { this.intelFound++; this.stats.intel++; this.hud.setIntel(this.intelFound, this.intelTotal); this.hud.intelPop(p.o.text); this.hud.notify(`记忆碎片 ${this.intelFound}/${this.intelTotal}`, 'info'); }
          else this.hud.notify('数据已回收', 'info');
          this.fx.sparks(p.pos, null, 20, [0.6, 2.4, 3.5], 4, { grav: -0.3, life: 0.8 });
        }
        p.taken = true; this.renderer.scene.remove(p.mesh);
      }
    }
  }
}
const _tmp = new THREE.Vector3();

// ------------------------------------------------------------------ start
const game = new Game();
window.__game = game;
(async () => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) throw new Error('WebGL2 不可用');
    await game.boot();
  } catch (e) {
    console.error(e);
    $('ld-s').textContent = '启动失败：' + (e.message || e) + '。请使用最新版 Chrome / Edge / Safari 打开。';
  }
})();
