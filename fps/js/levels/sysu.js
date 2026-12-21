// 第四章 · 康乐园 —— 2024—2027 中山大学南校园（黄昏）：北门 → 中轴线 → 怀士堂 → 大草坪决战
import * as THREE from '../../vendor/three.module.min.js';
import { emissive, paint } from '../tex.js';

const S = (type, x, y, z, o) => [type, x, y, z, o];

function cantonTower(W, x, z, s = 1) {
  const pts = []; for (let i = 0; i <= 20; i++) { const t = i / 20; const r = (1 - Math.sin(t * Math.PI) * 0.62) * (30 - t * 12) * s; pts.push(new THREE.Vector2(r, t * 450 * s)); }
  const geo = new THREE.LatheGeometry(pts, 24);
  const c = document.createElement('canvas'); c.width = 128; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#100810'; g.fillRect(0, 0, 128, 512);
  for (let y = 0; y < 512; y += 10) { g.fillStyle = `hsla(${36 + Math.sin(y * 0.05) * 16},82%,62%,0.75)`; g.fillRect(0, y, 128, 3); }
  for (let x = 0; x < 128; x += 16) { g.strokeStyle = 'rgba(255,215,155,0.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 512); g.lineTo(x + 64, 0); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(3, 1);
  const m = new THREE.MeshBasicMaterial({ map: t, fog: false, color: new THREE.Color(2.2, 1.8, 2.2), side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, -2, z); W.addMesh(mesh);
  const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.8 * s, 3 * s, 140 * s, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.2, 1.6), fog: false })); sp.position.set(x, 450 * s + 68 * s, z); W.addMesh(sp);
}

function riverCity(W, P) {
  for (let i = 0; i < 26; i++) {
    const x = -420 + i * 34, z = 330 + (i % 4) * 28, h = 30 + ((i * 37) % 90);
    P.building(W, x, z, 24, 20, h, i % 3 ? 'facadeOffice' : 'facadeDorm', { rooftop: false, noParapet: true, rot: Math.PI });
  }
}

export default {
  id: 'sysu', num: 4, name: '第四章 · 康乐园', short: '中山大学', title: '在理论与数据之间', year: '2024.09', place: '广州 · 中山大学南校园', role: '社会学硕士研究生',
  quote: '把在市场、车间与军营里攒下的问题，换成数据与方法去回答。', color: '#7fe0c0',
  blurb: '回到校园读社会学。黄昏的康乐园里，「熵」现出原形——回收田野数据，在大草坪上终结它。',
  outro: '', who: '黄京竺 · 社会学硕士', sleeve: 0x3b4a5c, ambience: 'campus', reverb: [2.2, 2.6, 0.26], music: { root: 50, mode: 'minor' },
  names: { drone: '海鸥噪声机', hound: '失控猎犬体', walker: '伪相关体', turret: '偏差炮塔', heavy: '混杂机甲', pylon: '数据节点' },
  look: { exposure: 1.03, bloom: 0.62, threshold: 1.08, saturation: 1.06, contrast: 1.07, tint: [1.03, 0.99, 0.94], lift: [0.014, 0.014, 0.018], gain: [1.02, 1.0, 0.97], vignette: 0.4, grain: 0.024 },
  sky: { top: 0x264b74, horizon: 0xf2b47c, bottom: 0x58463e, glow: 0x48240c, sunDir: [-0.75, 0.13, 0.3], sunColor: 0xffb272, sunI: 44, sunSize: 1400, sunMul: 1.7, cloud: 0.72, cloudCov: 0.5, cloudColor: 0xf4bea0, curve: 0.45 },
  fog: { color: 0xd4a682, density: 0.0055 },
  light: { sky: 0x96b8e6, ground: 0x624630, hemi: 0.82, sunColor: 0xffb878, sun: 3.2, sunDir: [-0.75, 0.32, 0.3] },
  palette: { body: 0x36424a, accent: 0x4ad4bc, dark: 0x182026, eye: 0x40f0ff, bolt: [0.6, 3.2, 4.2], spark: [0.8, 2.8, 3.6] },
  intel: [
    { pos: [-16, 0.9, 48], text: '中山大学 · 社会学硕士（2024.09—2027.06）：核心课程计算社会学、高级社会学、定量研究方法；使用 Python、Stata 进行数据处理与统计分析。' },
    { pos: [33, 0.9, -40], text: '中山大学国际合作与交流处 · 学生助理：借助 AI 编程独立开发护照领取桌面软件，以金山在线文档为数据库；上线后岗位人力减少 1 人，每周服务 100+ 人次。' },
    { pos: [-30, 0.9, -142], text: '个人主页 jingzhu.youmiao.online：独立搭建并上线，展示性别比动态地图、证件 OCR 自动填报、多智能体协作等 7 个项目——以及这款游戏。' },
  ],

  build({ W, P, mat, anim, g }) {
    const E = emissive;
    P.plane(W, -110, -190, 110, 76, 'grass');
    // river + embankment
    P.plane(W, -700, 78, 700, 700, 'water', -0.8);
    anim((dt) => { const n = mat('water').normalMap; n.offset.x += dt * 0.01; n.offset.y += dt * 0.006; });
    W.addBox(0, -1, 77, 240, 1.0, 2, mat('concrete'));
    W.addBox(0, 0, 76.4, 240, 1.0, 0.25, mat('plaster')); W.addCollider(-120, 0, 76, 120, 2, 79);
    for (let x = -110; x <= 110; x += 3) W.addBox(x, 1.0, 76.4, 0.25, 0.15, 0.3, mat('plaster'), { collide: false });
    P.plane(W, -110, 66, 110, 76, 'paving', 0.01);
    for (let x = -100; x <= 100; x += 20) P.lamp(W, x, 74, { rot: Math.PI, color: 0xffd8a0, h: 6, arm: 0.6, coneI: 0.02 });
    riverCity(W, P);
    cantonTower(W, 230, 560, 1);
    // ---- north gate (中大北门牌坊) ----
    for (const x of [-12.5, -6.5, 6.5, 12.5]) {
      const h = Math.abs(x) < 9 ? 7.4 : 5.8;
      W.addBox(x, 0, 64, 1.9, h, 1.9, mat('plaster'));
      W.addBox(x, h, 64, 2.4, 0.45, 2.4, mat('concrete'), { collide: false });
    }
    W.addBox(0, 6.2, 64, 15, 1.6, 1.4, mat('plaster'), { collide: false });
    W.addBox(-9.5, 4.9, 64, 6.5, 1.1, 1.2, mat('plaster'), { collide: false });
    W.addBox(9.5, 4.9, 64, 6.5, 1.1, 1.2, mat('plaster'), { collide: false });
    W.addGeo(new THREE.ConeGeometry(8.8, 1.9, 4, 1).rotateY(Math.PI / 4).scale(1.45, 1, 0.35).translate(0, 0.95, 0), new THREE.Matrix4().makeTranslation(0, 7.8, 64), mat('roofGreen'), {});
    for (const x of [-9.5, 9.5]) W.addGeo(new THREE.ConeGeometry(4.2, 1.3, 4, 1).rotateY(Math.PI / 4).scale(1.3, 1, 0.45).translate(0, 0.65, 0), new THREE.Matrix4().makeTranslation(x, 6.0, 64), mat('roofGreen'), {});
    P.sign(W, ['国立中山大学'], 0, 7.0, 63.26, 9, 1.15, Math.PI, { bg: '#e8e2d4', fg: '#7a1a14', font: 'bold 120px "KaiTi","STKaiti",serif', backing: false });
    P.sign(W, ['國立中山大學'], 0, 7.0, 64.74, 9, 1.15, 0, { bg: '#e8e2d4', fg: '#7a1a14', font: 'bold 120px "KaiTi","STKaiti",serif', backing: false });
    for (const sx of [-1, 1]) for (let x = 14.5; x < 100; x += 3) W.addBox(sx * x, 0, 64, 0.2, 1.8, 0.2, mat('metalDark'), { collide: false });
    W.addCollider(-110, 0, 63.8, -13.5, 1.8, 64.2); W.addCollider(13.5, 0, 63.8, 110, 1.8, 64.2);
    // ---- central axis ----
    P.plane(W, -4, -170, 4, 66, 'paving', 0.012);
    P.plane(W, -24, 22, 24, 40, 'paving', 0.013);
    P.plane(W, -24, -12, -18, 22, 'paving', 0.013); P.plane(W, 18, -12, 24, 22, 'paving', 0.013);
    P.plane(W, -40, -60, 40, -54, 'paving', 0.013); P.plane(W, -40, -112, 40, -106, 'paving', 0.013);
    for (let z = 58; z > -170; z -= 10) if (z > 40 || z < -14) { P.tree(W, -6.5, z, 'palm', 1); P.tree(W, 6.5, z - 5, 'palm', 1); }
    // ---- 怀士堂 Swasey Hall ----
    P.lingnanHall(W, 0, 6, 30, 16, 11, { porch: { w: 12, n: 4 } });
    W.addBox(0, 11.4, 6, 9, 9, 9, mat('facadeLingnan'), { collide: false });
    W.addBox(0, 20.4, 6, 9.6, 0.5, 9.6, mat('plaster'), { collide: false });
    W.addGeo(new THREE.ConeGeometry(7.4, 5, 4, 1).rotateY(Math.PI / 4).translate(0, 2.5, 0), new THREE.Matrix4().makeTranslation(0, 20.9, 6), mat('roofGreen'), {});
    W.addBox(0, 16, 10.55, 2.2, 2.2, 0.1, mat('whitePaint'), { collide: false }); W.addBox(0, 16, 10.62, 1.8, 1.8, 0.05, E(0xfff0d0, 1.2, 0xe8e0d0), { collide: false });
    P.sign(W, ['怀士堂'], 0, 7.1, 17.34, 4.2, 0.85, 0, { bg: '#f0ebe0', fg: '#7a1a14', font: 'bold 135px "KaiTi","STKaiti",serif', backing: false });
    P.pavilion(W, 28, 24, 1);
    P.sign(W, ['惺亭'], 28, 3.4, 27.25, 1.6, 0.6, 0, { bg: '#7a1a14', fg: '#ffe6a0', font: 'bold 150px "KaiTi",serif', tw: 512, backing: false });
    // ---- big lawn ----
    P.grassField(W, -34, -150, -5, -16, g.input.isTouch ? 1500 : 3500);
    P.grassField(W, 5, -150, 34, -16, g.input.isTouch ? 1500 : 3500);
    P.grassField(W, -60, 26, -8, 62, g.input.isTouch ? 800 : 1800);
    P.grassField(W, 8, 30, 60, 62, g.input.isTouch ? 800 : 1800);
    // red-brick halls framing the lawn
    const halls = [[-52, -32, '马丁堂'], [-52, -82, '格兰堂'], [-52, -132, '陆佑堂'], [52, -32, '哲生堂'], [52, -82, '黑石屋'], [52, -132, '社会学系']];
    halls.forEach(([x, z, name]) => {
      const ry = x < 0 ? Math.PI / 2 : -Math.PI / 2;
      P.lingnanHall(W, x, z, 26, 14, 9, { rot: ry, porch: { w: 8, n: 4 } });
      P.sign(W, [name], x + (x < 0 ? 10.6 : -10.6), 5.1, z, 3.4, 0.9, ry, { bg: '#f0ebe0', fg: '#7a1a14', font: 'bold 140px "KaiTi",serif', tw: 512, backing: false });
    });
    P.lingnanHall(W, -40, 40, 22, 14, 9, {}); P.lingnanHall(W, 42, 46, 18, 12, 8, {});
    // banyans around lawn & paths
    for (const [x, z, s] of [[-30, -10, 1.2], [30, -12, 1.25], [-36, -60, 1.1], [36, -58, 1.15], [-30, -108, 1.2], [30, -110, 1.1], [-34, -150, 1.3], [34, -152, 1.2], [-20, 48, 1.0], [22, 54, 0.95], [-60, 0, 1.2], [62, 6, 1.1]]) P.tree(W, x, z, 'banyan', s);
    for (let z = -20; z > -160; z -= 12) { P.tree(W, -42, z, 'bush', 1.2); P.tree(W, 42, z - 6, 'bush', 1.2); }
    for (const [x, z] of [[-14, -40], [14, -70], [-12, -96], [16, -128], [-18, -130]]) { W.addBox(x, 0, z, 2.2, 0.45, 0.5, mat('wood')); W.addBox(x, 0.45, z - 0.2, 2.2, 0.5, 0.1, mat('wood'), { collide: false }); }
    // monument
    W.addBox(0, 0, -160, 8, 0.6, 8, mat('concrete')); W.addBox(0, 0.6, -160, 3, 3.2, 3, mat('plaster'));
    P.sign(W, ['中山大学 · 1924'], 0, 2.4, -158.45, 2.6, 0.7, 0, { bg: '#e8e2d4', fg: '#2a2a2a', font: 'bold 120px "KaiTi",serif', tw: 512, backing: false });
    P.sign(W, ['博学 审问 慎思 明辨 笃行'], 0, 10.2, 14.3, 10, 0.8, 0, { bg: '#f0ebe0', fg: '#7a1a14', font: 'bold 105px "KaiTi",serif', backing: false });
    for (const [x, y, z] of [[-12, 0, 20], [12, 0, 18], [-18, 0, -58], [18, 0, -58], [-16, 0, -110], [16, 0, -110]]) P.barrel(W, g, x, y, z);
    // lamps along axis
    for (let z = 56; z > -165; z -= 16) if (z > 36 || z < -12) { P.lamp(W, -4.6, z, { rot: -Math.PI / 2, color: 0xffd8a0, h: 4.5, arm: 0.5, i: 4, coneI: 0.015 }); P.lamp(W, 4.6, z - 8, { rot: Math.PI / 2, color: 0xffd8a0, h: 4.5, arm: 0.5, i: 4, coneI: 0.015 }); }
    // perimeter (hedges / walls)
    W.addBox(-75, 0, -60, 1, 2.5, 270, mat('brick')); W.addBox(75, 0, -60, 1, 2.5, 270, mat('brick')); W.addBox(0, 0, -178, 150, 2.5, 1, mat('brick'));
    // floating motes in golden light
    const motes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 1200 }, (_, i) => i % 3 === 1 ? Math.random() * 8 : (i % 3 === 0 ? (Math.random() - 0.5) * 120 : 40 - Math.random() * 200)), 3)),
      new THREE.PointsMaterial({ color: new THREE.Color(2.2, 1.7, 1.1), size: 0.06, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
    W.addMesh(motes); anim((dt, t) => { motes.position.y = Math.sin(t * 0.3) * 0.4; motes.rotation.y = t * 0.005; });

    return {
      spawn: [0, 0, 74], yaw: 0, bounds: { x0: -73, z0: -176, x1: 73, z1: 75.4 },
      cine: [[0, 3, 74, 0, 10, 0], [-14, 4, 40, 0, 12, 6], [20, 6, 30, 28, 4, 24], [10, 8, -40, 0, 6, -120], [-30, 14, -160, 0, 4, -40], [0, 30, 110, 0, 20, 0]],
      steps: [
        { type: 'reach', text: '沿中轴线南行，前往怀士堂', at: [0, 36], r: 6,
          say: [{ who: '我', text: '2024 年 9 月，我回到校园，读社会学。' }, { who: '我', text: '康乐园的黄昏……连这里，也被它改写成了噪声。' }],
          waves: [{ delay: 4, spawns: [S('drone', -10, 5, 30), S('drone', 12, 6, 26)] }] },
        { type: 'clear', text: '清除怀士堂前的数据噪声', say: [{ who: '熵', text: '你的样本量是一。N = 1，能证明什么？' }, { who: '我', text: '能证明我走过的路。' }],
          waves: [
            { spawns: [S('hound', -6, 0, 20, { alert: true }), S('walker', -14, 0, 24, { alert: true }), S('walker', 14, 0, 22, { alert: true }), S('drone', 0, 7, 18, { alert: true }), S('drone', -20, 6, 30, { alert: true })], alarm: true },
            { delay: 1, spawns: [S('hound', 8, 0, -2, { alert: true }), S('walker', -20, 0, -4, { alert: true }), S('walker', 21, 0, -6, { alert: true }), S('turret', 0, 0, -14, { yaw: Math.PI })] },
          ] },
        { type: 'collect', text: '回收散落的三份田野数据', items: [[28, 1.6, 24], [-44, 1.2, -58], [44, 1.2, -108]],
          say: [{ who: '我', text: '它用我的田野数据训练自己——先把数据拿回来。' }],
          waves: [{ delay: 2, spawns: [S('walker', -30, 0, -40, { alert: true }), S('walker', 30, 0, -70, { alert: true }), S('drone', -20, 6, -80, { alert: true }), S('drone', 22, 6, -100, { alert: true })] },
            { delay: 2, spawns: [S('walker', -28, 0, -120, { alert: true }), S('walker', 28, 0, -125, { alert: true }), S('turret', 34, 0, -96, { yaw: -Math.PI / 2 })] }] },
        { type: 'boss', text: '击败「熵」', marker: undefined,
          say: [{ who: '熵', text: '我是你所有未被解释的方差。' }, { who: '我', text: '那就把你，纳入模型。' }],
          boss: [S('boss', 0, 10, -86, { alert: true })],
          pylons: [[-24, -60], [24, -60], [0, -132]],
          adds2: [S('walker', -20, 0, -40, { alert: true }), S('walker', 20, 0, -40, { alert: true }), S('walker', 0, 0, -140, { alert: true })],
          adds3: [S('walker', -26, 0, -100, { alert: true }), S('walker', 26, 0, -100, { alert: true })],
          enter: (gg) => { gg.audio.ui('alarm'); gg.hud.notify('警告：高能数据实体出现', 'warn'); } },
        { type: 'wait', time: 4.5, text: '噪声正在退去……', checkpoint: false,
          enter: (gg) => gg.hud.say([{ who: '我', text: '残差归零。论文的最后一章，可以写了。' }]) },
      ],
    };
  },
};
