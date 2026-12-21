// 第三章 · 深南大道 —— 2023 深圳福田（雨夜）：深南大道 → 路口 → 客户总部广场
import * as THREE from '../../vendor/three.module.min.js';
import { emissive, paint } from '../tex.js';

const S = (type, x, y, z, o) => [type, x, y, z, o];

function skyline(W, x, z, h, r, spire = 0) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#07090e'; g.fillRect(0, 0, 64, 512);
  for (let i = 0; i < 64; i += 8) { g.fillStyle = `rgba(150,190,255,${0.25 + Math.random() * 0.35})`; g.fillRect(i, 0, 2, 512); }
  for (let y = 0; y < 512; y += 6) if (Math.random() < 0.3) { g.fillStyle = `rgba(255,220,170,${Math.random() * 0.5})`; g.fillRect(0, y, 64, 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(4, 1);
  const m = new THREE.MeshBasicMaterial({ map: t, fog: false, color: new THREE.Color(1.6, 1.6, 1.8) });
  const geo = new THREE.CylinderGeometry(r * 0.62, r, h, 8, 1); geo.rotateY(Math.PI / 8); geo.translate(0, h / 2, 0);
  const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, 0, z); W.addMesh(mesh);
  if (spire) { const s = new THREE.Mesh(new THREE.ConeGeometry(r * 0.25, spire, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.22, 0.3), fog: false })); s.position.set(x, h + spire / 2, z); W.addMesh(s);
    const l = new THREE.Mesh(new THREE.SphereGeometry(r * 0.08, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 0.5, 0.5), fog: false })); l.position.set(x, h + spire, z); W.addMesh(l); }
}

function kiosk(W, P, mat, x, z, ry = 0) {
  W.addBox(x, 0, z, 1.2, 1.1, 0.8, mat('panelDark'), { rot: ry, surface: 'metal' });
  W.addBox(x, 1.1, z, 1.0, 1.4, 0.25, mat('panelDark'), { rot: ry, collide: false });
  const c = Math.cos(ry), s = Math.sin(ry);
  W.addBox(x - s * 0.14, 1.2, z - c * 0.14, 0.85, 1.1, 0.02, emissive(0x58d8ff, 2.2, 0x061018), { rot: ry, collide: false });
}

export default {
  id: 'shenzhen', num: 3, name: '第三章 · 深南大道', short: '深南大道', title: '在客户与方案之间', year: '2023.03', place: '深圳 · 福田 · 深南大道', role: '销售经理',
  quote: '500 通电话，20 次拜访，10 余家深入沟通——每个数字背后都是一扇门。', color: '#5ec8e8',
  blurb: '成为渠道商的销售经理。暴雨夜的深南大道被失控安防系统封锁——切断三座上行中继终端，抵达客户总部。',
  outro: '深业集团总部会议室改造：约 50 万元方案、1 个多月设备试用、三方会议达成初步共识。',
  who: '黄京竺 · 销售经理', sleeve: 0x1d252c, ambience: 'city', reverb: [2.0, 2.6, 0.32], music: { root: 41, mode: 'minor' },
  names: { drone: '海鸥安防机', hound: '巡逻机械犬', walker: '安保机器人', turret: '安防炮塔', heavy: '城市镇暴机甲' },
  rain: true, wet: 1.0, startWeapon: 'rifle',
  look: { exposure: 1.26, bloom: 0.78, threshold: 0.95, saturation: 1.02, contrast: 1.08, tint: [0.97, 1.0, 1.02], lift: [0.008, 0.015, 0.022], gain: [1.0, 1.0, 1.01], vignette: 0.44, grain: 0.032 },
  sky: { top: 0x04090e, horizon: 0x12222c, bottom: 0x070d12, glow: 0x382616, sunDir: [0.3, 0.4, -0.8], sunColor: 0x000000, sunI: 0, sunMul: 0, cloud: 0.88, cloudCov: 0.42, cloudColor: 0x1c2e3a, stars: 0 },
  fog: { color: 0x0c171f, density: 0.0112 },
  light: { sky: 0x5c829c, ground: 0x282018, hemi: 0.58, sunColor: 0x8fb4d0, sun: 0.55, sunDir: [0.3, 0.9, 0.25],
    points: [{ pos: [36, 4, -168], color: 0x62d0f0, i: 65, d: 34 }, { pos: [-4, 8, -80], color: 0xf0a650, i: 58, d: 34 }] },
  envCards: [{ pos: [-30, 10, 0], w: 30, h: 20, color: 0xf0a654, i: 0.95 }, { pos: [30, 10, -10], w: 30, h: 20, color: 0x58b8dc, i: 0.95 }, { pos: [0, 30, 0], w: 40, h: 40, color: 0x243642, i: 0.55 }],
  palette: { body: 0x2c363f, accent: 0xe69d38, dark: 0x151a1f, eye: 0xff3b1c, bolt: [4.5, 1.4, 0.4], spark: [1.2, 2.5, 3.6] },
  intel: [
    { pos: [-20, 0.95, -36], text: '深圳深迈信息科技 · 销售经理（2023.03—2023.08）：腾讯云、亿联网络渠道商，为上市公司与国央企提供会议室软硬件一体化方案。电话外呼约 500 通 → 拜访 20 余家 → 10 余家深入需求沟通。' },
    { pos: [21, 0.95, -112], text: '深圳地产行业年会（腾讯、亿联联合举办）：作为集成商统筹整场活动，为期 2 天，25+ 家地产企业 CTO / 技术负责人到场，含家属 100+ 人。' },
    { pos: [56, 0.95, -160], text: '深业集团总部会议室改造（预估约 50 万元）：“腾讯会议 Rooms + 亿联硬件”改造 3 间会议室，与华为体系分工互补；组织 1 个多月设备试用，牵头三方会议达成初步共识。' },
  ],

  build({ W, P, mat, anim, g }) {
    const E = emissive;
    P.plane(W, -90, -260, 90, 40, 'concreteDark');
    P.plane(W, -16, -260, 16, 40, 'asphaltWet', 0.006);
    P.plane(W, -90, -88, 90, -72, 'asphaltWet', 0.007);
    for (const x of [-10, -6, 6, 10]) P.dashes(W, x, 36, x, -255, 0xdedede, 3, 5);
    P.mark(W, -15, -110, 0.18, 290, 0xdedede); P.mark(W, 15, -110, 0.18, 290, 0xdedede);
    for (let i = 0; i < 12; i++) { P.mark(W, -13.5 + i * 2.45, -69.5, 1.2, 4, 0xe8e8e8); P.mark(W, -13.5 + i * 2.45, -90.5, 1.2, 4, 0xe8e8e8); }
    // median
    W.addBox(0, 0, -30, 3.4, 0.25, 76, mat('concrete')); W.addBox(0, 0.25, -30, 3, 0.05, 75.6, mat('grass'), { collide: false });
    W.addBox(0, 0, -175, 3.4, 0.25, 166, mat('concrete')); W.addBox(0, 0.25, -175, 3, 0.05, 165.6, mat('grass'), { collide: false });
    for (let z = 30; z > -255; z -= 14) if (z < -95 || z > -65) { P.tree(W, 0, z, 'palm', 0.85); P.tree(W, 0, z - 7, 'bush', 0.8); }
    // sidewalks
    for (const sx of [-1, 1]) {
      W.addBox(sx * 20, 0, -16, 8, 0.15, 112, mat('paving')); W.addBox(sx * 20, 0, -175, 8, 0.15, 170, mat('paving'));
      for (let z = 30; z > -255; z -= 20) if (z < -92 || z > -68) P.lamp(W, sx * 16.6, z, { rot: sx > 0 ? -Math.PI / 2 : Math.PI / 2, color: 0xfff0dc, h: 9, arm: 2.4, i: 10, coneI: 0.05 });
      for (let z = 22; z > -255; z -= 16) if (z < -92 || z > -68) P.tree(W, sx * 22.5, z, 'banyan', 0.62);
    }
    // ---- towers & podiums (grounded architectural warm-gold & steel-cyan crowns, zero neon pink) ----
    const towers = [
      [-46, 4, 34, 32, 120, 0x68c8e8], [-46, -40, 30, 30, 90, 0xf0b060], [-46, -122, 34, 34, 160, 0xd8ecff], [-46, -170, 30, 30, 110, 0x68c8e8], [-46, -220, 34, 30, 140, 0xf0b868],
      [46, 10, 32, 34, 100, 0xf0b868], [46, -40, 30, 30, 140, 0x68c8e8], [46, -120, 30, 34, 90, 0xdceeff],
    ];
    towers.forEach(([x, z, w, d, h, c], i) => {
      P.tower(W, x, z, w, d, h, { crown: c, spire: i === 2 ? 30 : 0 });
      const fx = x - Math.sign(x) * (w / 2 + 4.5);
      W.addBox(fx, 0, z, 9, 11, d, mat('glass'), {});
      W.addBox(fx, 11, z, 9.6, 0.6, d + 0.6, mat('concreteDark'), { collide: false });
      W.addBox(fx - Math.sign(x) * 4.55, 3.2, z, 0.08, 0.12, d - 1, E(c, 3.2), { collide: false });
    });
    // client HQ tower (深业集团总部)
    P.tower(W, 46, -210, 36, 32, 200, { crown: 0xffffff, spire: 40 });
    W.addBox(46, 0, -192.5, 24, 9, 3, mat('glass'));
    W.addBox(46, 9, -191, 30, 0.6, 6, mat('concreteDark'), { collide: false });
    W.addBox(46, 8.9, -191, 28, 0.06, 5, E(0xfff4e0, 5), { collide: false });
    P.sign(W, ['深业集团总部'], 46, 11.5, -190.6, 14, 2.2, 0, { bg: '#0a0c10', fg: '#ffffff', glow: true, ei: 3, font: 'bold 140px sans-serif', backing: false });
    // plaza
    W.addBox(41, 0, -170, 50, 0.16, 60, mat('paving'));
    W.addBox(40, 0.15, -172, 10, 0.6, 10, mat('concrete')); W.addBox(40, 0.2, -172, 9.2, 0.5, 9.2, mat('water'), { collide: false });
    P.lightCone(W, 40, 0.75, -172, 0.2, 0.1, 0x60c8ff, 0.1);
    for (const [x, z] of [[24, -150], [58, -150], [24, -196], [58, -196]]) { W.addBox(x, 0.15, z, 3, 0.9, 3, mat('concrete')); P.tree(W, x, z, 'camphor', 0.7); }
    for (const [x, z] of [[30, -160], [52, -182], [30, -184], [52, -160]]) { W.addBox(x, 0.15, z, 0.5, 1.2, 4, mat('concrete')); }
    // Saltline-style 3 Uplink Relay Towers in headquarters plaza!
    P.uplinkRelay(W, 26, -166, Math.PI / 2, { color: 0xf0a444 });
    P.uplinkRelay(W, 54, -168, -Math.PI / 2, { color: 0xf0a444 });
    P.uplinkRelay(W, 40, -186, 0, { color: 0x58d4f0 });
    // ---- signage / neon ----
    P.sign(W, ['来了就是深圳人'], -21.9, 7, -40, 22, 4, Math.PI / 2, { bg: '#8a1c18', fg: '#fff4e4', glow: true, ei: 2.2, font: 'bold 150px sans-serif', backing: false });
    P.sign(W, ['时间就是金钱', '效率就是生命'], 21.9, 7, -40, 20, 6, -Math.PI / 2, { bg: '#0c1f2c', fg: '#f2c464', glow: true, ei: 2.2, font: 'bold 120px sans-serif', backing: false, th: 300 });
    P.sign(W, ['深迈信息 · 会议室软硬件一体化'], -19.9, 7, -122, 26, 3, Math.PI / 2, { bg: '#0a1822', fg: '#6ad8f2', glow: true, ei: 2.2, font: 'bold 110px sans-serif', backing: false });
    P.sign(W, ['让每一场会议更高效'], 21.9, 7, -120, 20, 3, -Math.PI / 2, { bg: '#101d26', fg: '#ffe0a4', glow: true, ei: 2.2, font: 'bold 110px sans-serif', backing: false });
    P.sign(W, ['福田 CBD'], -19.9, 7, 4, 14, 3, Math.PI / 2, { bg: '#0d1a24', fg: '#d6ecfa', glow: true, ei: 2.2, font: 'bold 140px sans-serif', backing: false });
    const verts = [[['茶', '餐', '厅'], -19.85, 16, 1], [['便', '利', '店'], 21.85, 0, -1], [['药', '房'], -21.85, -27, 1], [['咖', '啡'], 21.85, -106, -1]];
    verts.forEach(([v, x, z, s], i) => P.sign(W, v, x, 6, z, 1.6, 4.5, s * Math.PI / 2, { bg: '#120808', fg: ['#ff5040', '#40ff90', '#40c0ff', '#ffc040'][i], glow: true, ei: 4, font: 'bold 200px sans-serif', tw: 256, th: 720, backing: false }));
    // metro entrance
    W.addBox(-21, 0, -60, 4, 0.2, 8, mat('tiles'));
    W.addBox(-21, 2.6, -60, 4.6, 0.15, 8.6, mat('glassClear'), { collide: false });
    for (const [dx, dz] of [[-2.2, -4.2], [2.2, -4.2], [-2.2, 4.2], [2.2, 4.2]]) W.addBox(-21 + dx, 0, -60 + dz, 0.15, 2.6, 0.15, mat('metal'));
    W.addBox(-22.9, 0, -60, 0.2, 1.1, 8, mat('glassClear'), { collide: false }); W.addCollider(-23.1, 0, -64, -22.7, 1.1, -56);
    P.sign(W, ['地铁 · 车公庙站'], -21, 3.3, -55.6, 4, 0.9, 0, { bg: '#1a3a7a', fg: '#fff', glow: true, ei: 2.5, font: 'bold 110px sans-serif' });
    // bus stops
    for (const [x, z] of [[19, -20], [-19, -140]]) {
      W.addBox(x, 0, z, 1.8, 0.1, 7, mat('concrete'), { collide: false });
      W.addBox(x + Math.sign(x) * 0.8, 0, z, 0.1, 2.5, 7, mat('glassClear'), { collide: false }); W.addCollider(x + Math.sign(x) * 0.8 - 0.1, 0, z - 3.5, x + Math.sign(x) * 0.8 + 0.1, 2.5, z + 3.5);
      W.addBox(x, 2.5, z, 2.2, 0.12, 7.4, mat('metalDark'), { collide: false });
      W.addBox(x + Math.sign(x) * 0.74, 0.4, z + 2, 0.05, 1.8, 1.2, E(0xffffff, 2.5, 0x202020), { collide: false });
    }
    // pedestrian bridge
    W.addBox(0, 6.5, -118, 40, 0.5, 4, mat('concrete'));
    W.addBox(0, 7.0, -119.95, 40, 1.2, 0.08, mat('glassClear'), { collide: false }); W.addBox(0, 7.0, -116.05, 40, 1.2, 0.08, mat('glassClear'), { collide: false });
    W.addBox(0, 6.45, -118, 38, 0.05, 0.4, E(0xfff0d6, 4.5), { collide: false });
    for (const x of [-13, 13]) W.addBox(x, 0, -118, 0.8, 6.5, 0.8, mat('concrete'));
    // traffic lights
    for (const [x, z, ry] of [[-15.5, -68, 0], [15.5, -92, Math.PI]]) {
      W.addBox(x, 0, z, 0.25, 6, 0.25, mat('metalDark'), { surface: 'metal' });
      W.addBox(x + (x < 0 ? 4 : -4), 6, z, 8, 0.2, 0.2, mat('metalDark'), { collide: false });
      W.addBox(x + (x < 0 ? 6 : -6), 5.2, z, 0.5, 1.5, 0.4, mat('blackPaint'), { collide: false });
      W.addBox(x + (x < 0 ? 6 : -6), 5.65, z + (ry ? -0.21 : 0.21), 0.3, 0.3, 0.05, E(0xff2010, 8), { collide: false });
      W.addBox(x + (x < 0 ? 6 : -6), 4.75, z + (ry ? -0.21 : 0.21), 0.3, 0.3, 0.05, E(0x103010, 0.5), { collide: false });
    }
    // stalled traffic
    const cols = [0xd02020, 0x1aa060, 0xd02020, 0xf0f0f0, 0x202428, 0x3050a0, 0x1aa060, 0x909aa0];
    [[-12, -30, 0.3], [-7, -45, -0.2], [8, -38, Math.PI + 0.4], [12, -55, Math.PI], [-4, -100, 0.6], [5, -108, Math.PI - 0.5], [-11, -135, 0.1], [11, -150, Math.PI + 0.2], [-6, -160, -0.4], [8, -128, Math.PI + 0.9]]
      .forEach(([x, z, r], i) => P.car(W, x, z, r, cols[i % cols.length], { lights: true, taxi: i % 3 === 0 }));
    P.bus(W, -9, -14, 0.08, 0x2f8f5a); P.bus(W, 9, -170, Math.PI - 0.12, 0x2a6ac0);
    for (const [x, z, r] of [[-3, -75, 0.3], [4, -84, -0.4], [-8, -80, 1.2], [9, -76, 0.2]]) P.barrier(W, x, z, r, 2.4);
    for (const [x, y, z] of [[-5, 0, -46], [7, 0, -82], [28, 0.16, -154], [52, 0.16, -156], [40, 0.16, -148]]) P.barrel(W, g, x, y, z);
    // skyline beyond fog
    skyline(W, 140, -620, 560, 46, 60);
    skyline(W, -160, -560, 380, 34, 0); skyline(W, 260, -500, 300, 30, 0); skyline(W, -300, -420, 260, 30, 0); skyline(W, 40, -700, 330, 36, 0);
    for (let i = 0; i < 10; i++) P.building(W, -80 + i * 18, -275, 16, 14, 60 + (i * 29) % 70, 'facadeOffice', { rooftop: false, noParapet: true });

    return {
      spawn: [19, 0.15, 24], yaw: 0, bounds: { x0: -24, z0: -205, x1: 66, z1: 32 },
      pickups: [['weapon', [19, 0.9, 12], { id: 'shotgun', name: '97式霰弹枪' }], ['ammo', [-21, 0.4, -54]], ['ammo', [20, 0.4, -98]], ['ammo', [33, 0.55, -150]]],
      cine: [[18, 3, 26, 0, 10, -60], [-8, 14, -20, 10, 4, -80], [12, 4, -100, 40, 6, -170], [30, 6, -150, 46, 40, -210], [0, 40, 20, 46, 100, -220]],
      steps: [
        { type: 'custom', text: '拾取前方的霰弹枪', marker: [19, 1.5, 12], update: (g) => g.weapons.owned.includes('shotgun'),
          say: [{ who: '我', text: '2023 年 3 月，我成了一名销售。' }, { who: '我', text: '今晚要去客户总部——三间会议室的改造方案，约 50 万。' }] },
        { type: 'clear', text: '沿深南大道向东：清除安防猎犬与无人机', say: [{ who: '我', text: '整条深南大道的安防中继都被接管了——注意机械猎犬！' }],
          waves: [
            { spawns: [S('hound', -3, 0, -36, { alert: true }), S('walker', -7, 0, -42, { alert: true }), S('walker', 8, 0, -48, { alert: true }), S('drone', 0, 6, -55, { alert: true }), S('drone', -10, 7, -60, { alert: true })], alarm: true },
            { delay: 1, spawns: [S('hound', 4, 0, -78, { alert: true }), S('walker', -10, 0, -84, { alert: true }), S('walker', 10, 0, -86, { alert: true }), S('drone', 6, 7, -90, { alert: true })] },
          ] },
        { type: 'reach', text: '穿过路口与天桥', at: [10, -128], r: 6,
          waves: [{ delay: 1, spawns: [S('turret', -5, 7.0, -118, { yaw: Math.PI }), S('drone', 12, 6, -140, { alert: true }), S('walker', -8, 0, -150, { alert: true })] }] },
        { type: 'interact', text: '恢复会议终端 1 / 3', at: [26, 1, -166], r: 2.6, time: 3, label: '按住 E 恢复终端',
          say: [{ who: '我', text: '三间会议室，三套终端。先恢复它们，再见客户。' }],
          waves: [{ delay: 1.5, spawns: [S('walker', 50, 0.15, -150, { alert: true }), S('drone', 40, 7, -195, { alert: true })] }] },
        { type: 'interact', text: '恢复会议终端 2 / 3', at: [54, 1, -168], r: 2.6, time: 3, label: '按住 E 恢复终端',
          waves: [{ delay: 0.5, spawns: [S('walker', 22, 0.15, -195, { alert: true }), S('walker', 60, 0.15, -195, { alert: true }), S('drone', 30, 8, -150, { alert: true })] }] },
        { type: 'interact', text: '恢复会议终端 3 / 3', at: [40, 1, -184], r: 2.6, time: 3, label: '按住 E 恢复终端',
          waves: [{ delay: 0.5, spawns: [S('drone', 20, 7, -160, { alert: true }), S('drone', 60, 7, -160, { alert: true }), S('turret', 62, 0.15, -186, { yaw: Math.PI / 2 })] }] },
        { type: 'clear', text: '击毁城市镇暴机甲', say: [{ who: '我', text: '最后一道门禁……是它。' }],
          waves: [{ spawns: [S('heavy', 40, 0.15, -150, { alert: true }), S('walker', 20, 0.15, -145, { alert: true }), S('walker', 60, 0.15, -145, { alert: true })], alarm: true },
            { delay: 0.5, when: 1, spawns: [S('drone', 30, 8, -190, { alert: true }), S('drone', 52, 8, -190, { alert: true })] }] },
        { type: 'reach', text: '进入深业集团总部大楼', at: [46, -189], r: 4, marker: [46, 2, -191],
          say: [{ who: '我', text: '“我们承载对外会议，华为承载内部会议——分工互补。”方案讲完了。' }] },
      ],
      update: (gg, dt) => { },
    };
  },
};
