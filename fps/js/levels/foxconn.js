// 第一章 · 龙华 —— 2019 富士康龙华园区（雨后夜）：园区大道 → C08 车间 → 物流出货区
import { cylGeo } from '../world.js';
import * as THREE from '../../vendor/three.module.min.js';
import { emissive, paint } from '../tex.js';

const S = (type, x, y, z, o) => [type, x, y, z, o];
const _tm = new THREE.Matrix4(), _tq = new THREE.Quaternion(), _te = new THREE.Euler(), _ts = new THREE.Vector3(1, 1, 1), _tp = new THREE.Vector3();
function TM(x, y, z, ry = 0) { _te.set(0, ry, 0, 'YXZ'); _tq.setFromEuler(_te); _tp.set(x, y, z); return _tm.compose(_tp, _tq, _ts); }

function truck(W, P, mat, x, z, ry = 0, color = 0xe4e7ea, lit = false) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  let [px, pz] = at(0, 1.5); W.addBox(px, 0.92, pz, 2.5, 2.88, 7, paint(color, 0.42, 0.25), { rot: ry, surface: 'metal', shrink: 1 });
  // Corrugated trailer ribs & rear locking bars
  for (let i = 0; i < 11; i++) { [px, pz] = at(1.26, -1.6 + i * 0.62); W.addBox(px, 1.0, pz, 0.04, 2.7, 0.22, paint(color, 0.42, 0.25), { rot: ry, collide: false }); [px, pz] = at(-1.26, -1.6 + i * 0.62); W.addBox(px, 1.0, pz, 0.04, 2.7, 0.22, paint(color, 0.42, 0.25), { rot: ry, collide: false }); }
  [px, pz] = at(0, 0.72); W.addBox(px, 0.55, pz, 2.2, 0.36, 8.6, mat('metalDark'), { rot: ry, collide: false });
  [px, pz] = at(0, -3.2); W.addBox(px, 0.62, pz, 2.42, 2.38, 2.2, paint(0x264858, 0.28, 0.52), { rot: ry, surface: 'metal', shrink: 1 });
  [px, pz] = at(0, -4.31); W.addBox(px, 1.65, pz, 2.22, 0.96, 0.08, mat('glass'), { rot: ry, collide: false });
  [px, pz] = at(0, -4.32); W.addBox(px, 0.85, pz, 1.6, 0.42, 0.06, mat('metalDark'), { rot: ry, collide: false });
  for (const lz of [-3.2, 2.4, 3.9]) for (const lx of [1.12, -1.12]) {
    [px, pz] = at(lx, lz);
    W.addGeo(cylGeo(0.50, 0.50, 0.34, 18).rotateZ(Math.PI / 2), TM(px, 0.50, pz, ry), mat('rubber'), {});
    W.addGeo(cylGeo(0.28, 0.28, 0.36, 14).rotateZ(Math.PI / 2), TM(px, 0.50, pz, ry), mat('metal'), {});
  }
  [px, pz] = at(0.82, -4.33); W.addBox(px, 0.88, pz, 0.36, 0.18, 0.05, emissive(0xfff4e0, lit ? 10 : 0.6), { rot: ry, collide: false });
  [px, pz] = at(-0.82, -4.33); W.addBox(px, 0.88, pz, 0.36, 0.18, 0.05, emissive(0xfff4e0, lit ? 10 : 0.6), { rot: ry, collide: false });
  [px, pz] = at(0, 5.02); W.addBox(px, 0.96, pz, 2.36, 0.10, 0.05, emissive(0xff2414, 3.5), { rot: ry, collide: false });
}

export default {
  id: 'foxconn', num: 1, name: '第一章 · 龙华', short: '龙华园区', title: '在订单与产线之间', year: '2019.07', place: '深圳 · 富士康龙华园区', role: '业务助理',
  quote: '后来才意识到，那是一次未带笔记本的组织社会学田野。', color: '#e8a44a',
  blurb: '毕业后的第一份工作。雨后夜班的龙华园区里产线机器集体失控——取回客户样品，把它送上出货卡车。',
  outro: '“对接客户需求与内部资源，联动生产、品质部门推进交付。”——那时我还不知道，这叫组织社会学。',
  who: '黄京竺 · 业务助理', sleeve: 0x24333f, ambience: 'factory', reverb: [1.8, 3, 0.3], music: { root: 45, mode: 'minor' },
  wet: 0.78,
  names: { drone: '海鸥巡检机', hound: '安防机械犬', walker: '产线机器人', turret: '自动炮塔', heavy: '失控码垛机甲' },
  look: { exposure: 1.24, bloom: 0.75, threshold: 0.92, saturation: 1.02, contrast: 1.07, tint: [0.98, 0.99, 1.0], lift: [0.010, 0.016, 0.022], gain: [1.01, 1.0, 0.98], vignette: 0.42, grain: 0.028 },
  sky: { top: 0x050b10, horizon: 0x13232d, bottom: 0x070c10, glow: 0x462b14, sunDir: [-0.4, 0.45, -0.8], sunColor: 0x86a4bc, sunI: 0, sunMul: 0.12, stars: 0.35, moon: 1, cloud: 0.68, cloudCov: 0.58, cloudColor: 0x1d2d36 },
  fog: { color: 0x0d1820, density: 0.0102 },
  light: { sky: 0x62849c, ground: 0x2a2118, hemi: 0.58, sunColor: 0x9ab8d0, sun: 0.65, sunDir: [-0.45, 0.8, -0.4],
    points: [{ pos: [24, 7, -84], color: 0xd8ecff, i: 72, d: 28 }, { pos: [42, 7, -104], color: 0xd8ecff, i: 72, d: 28 }, { pos: [30, 7, -122], color: 0xd8ecff, i: 64, d: 26 }] },
  envCards: [{ pos: [20, 8, 10], w: 22, h: 7, color: 0xf0a652, i: 1.35 }, { pos: [-20, 8, -10], w: 22, h: 7, color: 0x6ca8c8, i: 0.95 }],
  palette: { body: 0x3a444d, accent: 0xdc9630, dark: 0x1a1f24, eye: 0xff4c1e, bolt: [4.5, 1.6, 0.35], spark: [3.5, 1.7, 0.5] },
  intel: [
    { pos: [-19, 0.9, -40], text: '湖北大学 · 市场营销（2015—2019）：湖北省电信营销挑战赛一等奖（团队负责人之一）；爱知行动社副会长，策划艾滋病预防公益话剧，观众 300+ 人。' },
    { pos: [17, 1.1, -127], text: '富士康科技集团 · 业务助理（2019.07—2020.01）：对接客户需求与内部资源，联动生产、品质等部门推进样品及量产订单交付，跟进节点并推动问题闭环。' },
    { pos: [107, 0.9, -103], text: '“在订单与产线之间”——第一次站在全球制造链条的一个节点上，看见组织如何把人、机器与时间编排在一起。' },
  ],

  build({ W, P, mat, door, anim, g }) {
    const E = emissive;
    // ---- ground & boulevard ----
    P.plane(W, -60, -185, 135, 50, 'concreteDark');
    P.plane(W, -7, -175, 7, 48, 'asphaltWet', 0.006);
    P.dashes(W, 0, 44, 0, -170, 0xd8d8d0, 3, 5);
    P.mark(W, -6.5, -65, 0.15, 222, 0xe0b830); P.mark(W, 6.5, -65, 0.15, 222, 0xe0b830);
    for (let i = 0; i < 8; i++) { P.mark(W, -5.5 + i * 1.57, -85, 0.8, 4.5, 0xe8e8e8); P.mark(W, -5.5 + i * 1.57, 8, 0.8, 4.5, 0xe8e8e8); }
    W.addBox(-10, 0, -62, 6, 0.15, 224, mat('paving'), { collide: true });
    W.addBox(10, 0, -62, 6, 0.15, 224, mat('paving'), { collide: true });
    // ---- south gate (ahead of spawn!) ----
    for (const x of [-12, 12]) { W.addBox(x, 0, 30, 2.4, 8, 2.4, mat('plasterGrey')); }
    W.addBox(0, 8, 30, 28, 1.6, 4, mat('panelDark'), { collide: false });
    P.sign(W, ['富士康科技集团 · 龙华园区'], 0, 8.8, 32.06, 18, 1.3, 0, { bg: '#0a1a33', fg: '#d6eaff', glow: true, ei: 1.45, font: 'bold 110px sans-serif', backing: false });
    P.sign(W, ['龍華園區 · 南大門'], 0, 8.8, 27.94, 16, 1.3, Math.PI, { bg: '#0a1a33', fg: '#ffd9a0', glow: true, ei: 1.5, font: 'bold 110px sans-serif', backing: false });
    W.addBox(0, 7.95, 30, 22, 0.05, 0.45, E(0xfff0d8, 2.0), { collide: false });
    for (let i = 0; i < 6; i++) W.addBox(-5 + i * 2, 0, 29.5, 0.22, 1.0, 1.4, mat('metal'), { surface: 'metal' });
    W.addBox(-17, 0, 28, 4, 3, 3, mat('plaster')); W.addBox(-17, 3, 28, 4.4, 0.3, 3.4, mat('panelDark'), { collide: false });
    W.addBox(-15.05, 1.2, 28, 0.05, 1.2, 2.4, E(0xfff0c0, 2.2), { collide: false });
    P.fence(W, -45, 30, -13.3, 30, 2.6); P.fence(W, 13.3, 30, 60, 30, 2.6);
    W.addCollider(-60, 0, 46, 135, 10, 48);
    // ---- dorms (left) ----
    const dz = [8, -24, -56, -88, -120, -152];
    dz.forEach((z, i) => {
      const h = 24 + (i % 3) * 3;
      P.building(W, -27, z, 22, 18, h, 'facadeDorm', { rooftop: true });
      P.sign(W, [`宿舍 ${['A1', 'A2', 'B3', 'B4', 'C5', 'C6'][i]} 栋`], -15.9, 4.5, z + 5, 4.4, 1.2, Math.PI / 2, { bg: '#7a1a14', fg: '#fff', font: 'bold 120px sans-serif', backing: false });
    });
    // alley clutter between dorms
    for (const z of [-8, -40, -72, -104, -136]) {
      for (let k = 0; k < 6; k++) W.addBox(-20 - k * 1.1, 0, z + (k % 2) * 0.6, 0.5, 1.0, 1.6, paint([0xc03030, 0x3060c0, 0xe0e0e0, 0x30a050][k % 4], 0.4, 0.4), { collide: false });
      W.addCollider(-26.5, 0, z - 0.9, -19.5, 1.0, z + 1.5);
    }
    // ---- right side factories ----
    P.building(W, 34, -35, 40, 50, 22, 'facadeFactory', { rooftop: true });
    P.sign(W, ['C09 · 组装车间'], 13.9, 16, -35, 12, 2.4, -Math.PI / 2, { bg: '#123a6a', fg: '#ffffff', glow: true, ei: 2, font: 'bold 130px sans-serif', backing: false });
    P.sign(W, ['品质第一 · 交期至上'], 13.9, 11.5, -35, 18, 1.6, -Math.PI / 2, { bg: '#b0201a', fg: '#ffe9b0', glow: true, ei: 1.5, font: 'bold 120px sans-serif', backing: false });
    P.building(W, 34, -158, 40, 34, 20, 'facadeFactory', { rooftop: true });
    P.sign(W, ['D10'], 13.9, 15, -158, 6, 2.4, -Math.PI / 2, { bg: '#123a6a', fg: '#ffffff', glow: true, ei: 2, font: 'bold 160px sans-serif', backing: false });
    // ---- pedestrian bridge ----
    W.addBox(0, 6, -46, 30, 0.5, 3.6, mat('concrete'));
    W.addBox(0, 6.5, -47.75, 30, 1.2, 0.08, mat('glassClear'), { collide: false }); W.addBox(0, 6.5, -44.25, 30, 1.2, 0.08, mat('glassClear'), { collide: false });
    W.addBox(0, 7.7, -46, 30, 0.12, 4, mat('panelDark'), { collide: false });
    W.addBox(0, 5.95, -46, 28, 0.05, 0.3, E(0xfff0d0, 5), { collide: false });
    for (const x of [-11, 11]) W.addBox(x, 0, -46, 0.7, 6, 0.7, mat('concrete'));
    // ---- street furniture ----
    for (let z = 22; z > -170; z -= 18) {
      P.lamp(W, -7.6, z, { rot: Math.PI / 2, color: 0xffa64a, h: 8, arm: 2 });
      P.lamp(W, 7.6, z - 9, { rot: -Math.PI / 2, color: 0xffa64a, h: 8, arm: 2 });
    }
    for (let z = 14; z > -170; z -= 12) { P.tree(W, -11.5, z, 'camphor', 0.9 + (Math.abs(z) % 3) * 0.1); }
    P.bus(W, 3.5, -30, 0, 0x2c7ab8);
    P.car(W, -3.5, -62, 0.15, 0xdedede); P.car(W, 4, -76, -0.3, 0x303438); P.car(W, -4, -110, Math.PI + 0.2, 0x8a1c1c);
    for (const [x, z] of [[-2, -50], [2.5, -55], [-1, -92]]) P.barrier(W, x, z, Math.PI / 2 + (x > 0 ? 0.2 : -0.2), 2.4);
    // Saltline-style roadside cargo staging area near factory gate (3D corrugated containers & strapped pallets!)
    P.container(W, 10.6, 16, 0.04, 'corrBlue');
    P.crate(W, 8.2, 20.2, 1.05, 'wood', 0, 0.18);
    P.crate(W, 8.3, 18.8, 0.95, 'wood', 0, -0.1);
    P.crate(W, 8.25, 19.5, 0.82, 'wood', 1.06, 0.25);
    P.uplinkRelay(W, -8.4, 18, 0.4, { color: 0xf0a444 });
    for (const [x, z, k] of [[5, -66, 'wood'], [6.2, -66.3, 'wood'], [-5, -100, 'wood'], [-5, -101.4, 'wood']]) P.crate(W, x, z, 1.1, k, 0);
    P.crate(W, 5.5, -66.1, 0.95, 'wood', 1.12, 0.3);
    // ---- C08 workshop (enterable) ----
    const x0 = 14, x1 = 54, z0 = -70, z1 = -130, H = 24, t = 0.6;
    const fac = mat('facadeFactory');
    W.addBox(x0 + t / 2, 0, -82.5, t, H, 25, fac); W.addBox(x0 + t / 2, 0, -115.5, t, H, 29, fac); W.addBox(x0 + t / 2, 5.5, -98, t, H - 5.5, 6, fac);
    W.addBox(x1 - t / 2, 0, -97.5, t, H, 55, fac); W.addBox(x1 - t / 2, 5.5, -128.5, t, H - 5.5, 3, fac);
    W.addBox(34, 0, z0 - t / 2, 40, H, t, fac); W.addBox(34, 0, z1 + t / 2, 40, H, t, fac);
    W.addBox(34, H, -100, 40, 0.3, 60, mat('concreteDark'), { collide: false });
    W.addBox(34, 9, -100, 39, 0.6, 59, mat('panelDark'));
    P.sign(W, ['C08 · SMT 车间'], 13.6, 14, -98, 14, 2.6, -Math.PI / 2, { bg: '#123a6a', fg: '#ffffff', glow: true, ei: 2.2, font: 'bold 130px sans-serif', backing: false });
    W.addBox(13.5, 5.2, -98, 1.2, 0.2, 7, mat('panelDark'), { collide: false });
    W.addBox(13.0, 5.1, -98, 0.4, 0.05, 6.4, E(0xe8f0ff, 6), { collide: false });
    // interior lining + floor
    const lin = mat('panel');
    W.addBox(x0 + 0.65, 0, -82.5, 0.1, 9, 24.4, lin, { collide: false }); W.addBox(x0 + 0.65, 0, -115.5, 0.1, 9, 28.4, lin, { collide: false });
    W.addBox(x1 - 0.65, 0, -97.5, 0.1, 9, 54.4, lin, { collide: false });
    W.addBox(34, 0, z0 - 0.65, 38.6, 9, 0.1, lin, { collide: false }); W.addBox(34, 0, z1 + 0.65, 38.6, 9, 0.1, lin, { collide: false });
    P.plane(W, x0 + 0.6, z1 + 0.6, x1 - 0.6, z0 - 0.6, 'epoxy', 0.012);
    for (const x of [18, 34, 50]) P.mark(W, x === 18 ? 19.5 : x === 50 ? 48.5 : 34, -100, 0.12, 58, 0xe8c030);
    for (let x = 19; x <= 49; x += 7.5) for (let z = -76; z >= -124; z -= 12) P.ceilingLight(W, x, 8.95, z, 6, 0xe4eeff, 0, (x + z) % 2 === 0);
    for (const x of [18.5, 34, 49.5]) for (const z of [-82, -100, -118]) { W.addBox(x, 0, z, 0.7, 9, 0.7, mat('concrete')); W.addBox(x, 0, z, 0.74, 1.2, 0.74, mat('yellowPaint'), { collide: false }); }
    const belts = [22, 30, 38].map((x) => P.conveyor(W, x, -98, 40));
    belts.forEach((f) => anim(f));
    for (const [x, z] of [[26, -84], [26, -96], [26, -110], [34, -90], [34, -106], [42, -84], [42, -100], [42, -114]]) P.machine(W, x, z, 1.8, 2.6, 1.9, (x + z) % 3 === 0 ? 'machineYellow' : 'machineGreen');
    for (let z = -76; z > -126; z -= 5) { W.addBox(51.6, 0, z, 1.6, 4, 4.2, mat('metalDark'), { surface: 'metal' }); for (let y = 1; y < 4; y += 1.2) for (let k = 0; k < 3; k++) W.addBox(51.6, y, z - 1.4 + k * 1.4, 1.2, 0.7, 1.1, paint(0x8a6a40, 0.8), { collide: false }); }
    // QC station
    W.addBox(44, 0, -124, 6, 0.95, 1.6, mat('whitePaint'), { surface: 'metal' });
    W.addBox(42.4, 0.95, -124.3, 0.9, 0.6, 0.06, E(0x60e0ff, 2.2, 0x081018), { collide: false });
    W.addBox(45.6, 0.95, -124.3, 0.9, 0.6, 0.06, E(0x60e0ff, 2.2, 0x081018), { collide: false });
    W.addBox(46, 0.95, -123.9, 0.6, 0.35, 0.45, E(0xffc060, 1.6, 0x303030), { collide: false });
    P.sign(W, ['品质检验站 QC'], 44, 3.2, -129.35, 5, 0.9, 0, { bg: '#123a6a', fg: '#fff', glow: true, ei: 1.5, font: 'bold 110px sans-serif', backing: false });
    // office corner (intel)
    W.addBox(17.5, 0, -127, 3, 0.8, 1.4, mat('wood')); W.addBox(17, 0.8, -127.4, 0.7, 0.5, 0.05, E(0x9ad0ff, 1.5, 0x101010), { collide: false });
    const eastDoor = door(x1 - t / 2, 0, -128.5, 0.5, 5.5, 3, 'steelBlue');
    this._eastDoor = eastDoor;
    // ---- logistics yard ----
    P.plane(W, 54, -168, 113, -98, 'slab', 0.01);
    P.fence(W, 54, -98, 112, -98, 3); P.fence(W, 112, -98, 112, -168, 3); P.fence(W, 54, -168, 112, -168, 3);
    const cont = ['corrBlue', 'corrRed', 'corrGreen', 'corrOrange', 'corrGrey', 'corrWhite'];
    [[66, -108, 0], [66, -116, 0], [74, -140, Math.PI / 2], [82, -112, 0.1], [92, -125, Math.PI / 2], [100, -110, 0], [100, -138, 0], [70, -158, Math.PI / 2], [86, -160, Math.PI / 2]].forEach(([x, z, r], i) => {
      P.container(W, x, z, r, cont[i % 6]); if (i % 3 === 0) P.container(W, x, z, r, cont[(i + 2) % 6], 2.6);
    });
    truck(W, P, mat, 98, -152, Math.PI, 0xf0f0f0, true);
    truck(W, P, mat, 80, -128, Math.PI / 2 + 0.1, 0xd8d8d0);
    for (const [x, z] of [[60, -100], [110, -100], [60, -166], [110, -166], [85, -100]]) {
      W.addBox(x, 0, z, 0.4, 12, 0.4, mat('metalDark'), { surface: 'metal' });
      W.addBox(x, 12, z, 2, 0.6, 0.6, mat('metalDark'), { collide: false }); W.addBox(x, 11.85, z, 1.8, 0.1, 0.5, E(0xfff2dd, 9), { collide: false });
      P.lightCone(W, x, 11.8, z, 6, 11.8, 0xfff0d8, 0.045);
    }
    for (const [x, z] of [[62, -130], [63, -131.5], [62.5, -133], [96, -120], [97, -121.5]]) P.crate(W, x, z, 1.2, 'wood');
    for (const [x, y, z] of [[2.8, 0, -70], [-3.2, 0, -96], [28, 0, -86], [44, 0, -94], [84, 0, -142], [99, 0, -133]]) P.barrel(W, g, x, y, z);
    P.sign(W, ['物流出货区 · SHIPPING'], 83, 5, -167.6, 10, 1.4, 0, { bg: '#1a1a1a', fg: '#ffcc40', glow: true, ei: 2, font: 'bold 110px sans-serif', backing: false });
    // distant skyline glow beyond the walls
    for (let i = 0; i < 14; i++) { const x = -80 + i * 16, z = -230 - (i % 3) * 20; P.building(W, x, z, 14, 14, 40 + (i * 13) % 50, 'facadeOffice', { rooftop: false, noParapet: true }); }

    return {
      spawn: [1, 0.15, 42], yaw: 0, bounds: { x0: -40, z0: -167, x1: 111, z1: 45 },
      cine: [[4, 3.5, 44, 0, 6, 20], [-4, 6, -10, 4, 4, -60], [3, 3, -60, 20, 3, -98], [30, 2.5, -88, 40, 1.5, -120], [80, 6, -110, 98, 2, -150], [16, 11, 42, 0, 6, 10]],
      steps: [
        { type: 'reach', text: '穿过南大门，沿园区大道前往 C08 车间', at: [0, -28], r: 7,
          say: [{ who: '我', text: '2019 年 7 月，毕业后的第一份工作——富士康，龙华园区。' }, { who: '我', text: '今晚要把一批客户样品送上出货车。可园区里……太安静了。' }] },
        { type: 'clear', text: '清除失控的巡检机器',
          say: [{ who: '我', text: '巡检无人机在开火？！——这段记忆，被「熵」改写了。' }],
          waves: [
            { spawns: [S('drone', -4, 5, -56), S('drone', 5, 6, -64), S('hound', -2.5, 0.15, -66, { alert: true }), S('walker', 4, 0.15, -76, { alert: true })], alarm: true },
            { delay: 1.2, spawns: [S('hound', 2.2, 0.15, -96, { alert: true }), S('walker', -2.5, 0.15, -100, { alert: true }), S('walker', 3.5, 0.15, -104, { alert: true }), S('drone', 0, 7, -95, { alert: true })], say: [{ who: '我', text: '机械猎犬和无人机……从车间方向冲出来了！' }] },
          ] },
        { type: 'reach', text: '进入 C08 车间', at: [17, -98], r: 4, say: [{ who: '我', text: '样品在车间尽头的品质检验站。' }] },
        { type: 'reach', text: '前往品质检验站', at: [44, -121], r: 4, marker: [44, 1.5, -124],
          waves: [{ delay: 1.5, spawns: [S('walker', 30, 0, -112, { alert: true }), S('walker', 46, 0, -92), S('turret', 47, 0, -110, { yaw: Math.PI / 2 })] }] },
        { type: 'interact', text: '取回客户样品', at: [46, 1, -122.6], r: 2.6, time: 2.4, label: '按住 E 取回样品',
          done: (g) => { eastDoor.openDoor(); g.hud.notify('东侧卷帘门已开启', 'info'); } },
        { type: 'clear', text: '突围：击退车间内的增援', say: [{ who: '我', text: '拿到了。整条产线都在追着这只箱子……' }],
          waves: [{ spawns: [S('walker', 17, 0, -90, { alert: true }), S('walker', 17, 0, -106, { alert: true }), S('drone', 30, 6, -80, { alert: true }), S('drone', 40, 6, -78, { alert: true })], alarm: true },
            { delay: 1, spawns: [S('walker', 26, 0, -76, { alert: true }), S('walker', 38, 0, -76, { alert: true }), S('walker', 46, 0, -78, { alert: true })] }] },
        { type: 'reach', text: '经东侧卷帘门前往物流出货区', at: [62, -128], r: 5 },
        { type: 'clear', text: '击毁失控码垛机甲与护卫猎犬', marker: undefined, say: [{ who: '我', text: '码垛机……被改造成了这种重装怪物。' }],
          waves: [{ spawns: [S('heavy', 92, 0, -145, { alert: true }), S('hound', 84, 0, -136, { alert: true }), S('drone', 80, 6, -150, { alert: true }), S('drone', 104, 6, -130, { alert: true })], alarm: true },
            { delay: 0.5, when: 2, spawns: [S('hound', 98, 0, -120, { alert: true }), S('walker', 106, 0, -115, { alert: true }), S('walker', 72, 0, -162, { alert: true })] }] },
        { type: 'reach', text: '把样品装上出货卡车', at: [98, -146], r: 4.5, marker: [98, 2, -146],
          say: [{ who: '我', text: '节点闭环。订单不会等人，产线也不会。' }] },
      ],
    };
  },
};
