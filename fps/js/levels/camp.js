// 第二章 · 军营 —— 2020—2022 空军某部（黎明）：营区操场 → 靶场考核 → 机库保卫战
import { emissive, paint } from '../tex.js';

const S = (type, x, y, z, o) => [type, x, y, z, o];

function tower(W, P, mat, x, z) { // control tower
  W.addBox(x, 0, z, 6, 14, 6, mat('plasterCream'));
  W.addBox(x, 14, z, 9, 0.5, 9, mat('concreteDark'));
  W.addBox(x, 14.5, z, 8.6, 3, 8.6, mat('glass'), { collide: false });
  W.addBox(x, 17.5, z, 9.4, 0.5, 9.4, mat('concreteDark'), { collide: false });
  W.addBox(x, 18, z, 0.3, 4, 0.3, mat('metal'), { collide: false });
  W.addBox(x, 22, z, 0.5, 0.5, 0.5, emissive(0xff2020, 8), { collide: false });
}

export default {
  id: 'camp', num: 2, name: '第二章 · 军营', short: '空军营区', title: '在纪律与协作之间', year: '2020.09', place: '空军某部 · 营区与机场', role: '列兵 → 上等兵',
  quote: '学会了纪律、协作，以及在凌晨保持清醒。', color: '#e8c35a',
  blurb: '两年服役。黎明的靶场上完成实弹考核，然后在机库前迎击来袭的无人机群。',
  outro: '两年服役：嘉奖一次，“四有”优秀士兵一次。——纪律不是束缚，是在混乱中保持节奏的能力。',
  who: '黄京竺 · 上等兵', sleeve: 0x4e5d42, ambience: 'camp', reverb: [2.4, 2.5, 0.28], music: { root: 43, mode: 'minor' },
  names: { drone: '海鸥侦察机', hound: '军用机械犬', walker: '机械步兵', turret: '自动炮塔', heavy: '重型突击机甲' },
  look: { exposure: 1.02, bloom: 0.58, threshold: 1.12, saturation: 1.04, contrast: 1.07, tint: [1.02, 1.0, 0.96], lift: [0.014, 0.016, 0.018], gain: [1.02, 1.0, 0.98], vignette: 0.38, grain: 0.022 },
  sky: { top: 0x1e3852, horizon: 0xe6ac76, bottom: 0x564c46, glow: 0x3c2210, sunDir: [0.8, 0.13, -0.35], sunColor: 0xffca92, sunI: 42, sunSize: 1500, sunMul: 1.55, cloud: 0.68, cloudCov: 0.54, cloudColor: 0xf2ccb0, curve: 0.5 },
  fog: { color: 0xbda288, density: 0.0068 },
  light: { sky: 0x8fb0d8, ground: 0x5c4836, hemi: 0.86, sunColor: 0xffc890, sun: 3.1, sunDir: [0.8, 0.28, -0.35] },
  palette: { body: 0x4c564a, accent: 0xd0922e, dark: 0x202420, eye: 0xff381c, bolt: [4.5, 1.1, 0.45], spark: [3.5, 1.6, 0.6] },
  intel: [
    { pos: [-28, 0.9, -36], text: '中国人民解放军空军某部 · 服役（2020.09—2022.09）：完成两年服役，养成纪律意识、团队协作与陌生环境适应能力。' },
    { pos: [-60, 0.9, -84], text: '获嘉奖一次。——凌晨五点半的起床号，十公里武装越野，每一次实弹考核。' },
    { pos: [108, 0.9, -112], text: '“四有”优秀士兵一次：有灵魂、有本事、有血性、有品德。' },
  ],

  build({ W, P, mat, anim, g }) {
    const E = emissive;
    P.plane(W, -150, -230, 160, 60, 'dirt');
    // ---- parade ground ----
    W.addBox(0, 0, -30, 52, 0.06, 64, mat('track'), { collide: false });
    W.addBox(0, 0, -30, 44, 0.1, 56, mat('slab'), { collide: false });
    for (let i = -2; i <= 2; i++) P.mark(W, i * 6, -30, 0.12, 50, 0xf0f0f0);
    P.mark(W, 0, -30, 40, 0.12, 0xf0f0f0);
    const flagAnim = P.flag(W, 0, -4, 13); anim((dt, t) => flagAnim(t));
    // reviewing stand
    W.addBox(0, 0, 8, 18, 1.2, 6, mat('concrete')); W.addBox(0, 1.2, 10, 18, 4, 0.4, mat('plasterRed'), { collide: false });
    P.sign(W, ['听党指挥  能打胜仗  作风优良'], 0, 3.6, 9.75, 16, 1.6, Math.PI, { bg: '#a3281c', fg: '#ffe7a0', font: 'bold 110px "KaiTi","STKaiti",serif', backing: false });
    P.stairs(W, -10, 6, 3, 4, 0.3, 0.45, Math.PI / 2);
    // ---- barracks ----
    for (const [x, z, ry] of [[-38, -18, Math.PI / 2], [-38, -52, Math.PI / 2], [38, -18, -Math.PI / 2], [38, -52, -Math.PI / 2]]) {
      P.building(W, x, z, 26, 14, 14, 'facadeBarracks', { rot: ry, parapet: 'plasterRed', roof: 'concreteDark' });
    }
    P.sign(W, ['团结  紧张  严肃  活泼'], -30.9, 11, -35, 14, 1.4, Math.PI / 2, { bg: '#a3281c', fg: '#ffe7a0', font: 'bold 110px "KaiTi",serif', backing: false });
    P.sign(W, ['强军目标  铭记于心'], 30.9, 11, -35, 14, 1.4, -Math.PI / 2, { bg: '#a3281c', fg: '#ffe7a0', font: 'bold 110px "KaiTi",serif', backing: false });
    for (let z = 4; z > -70; z -= 10) { P.tree(W, -27, z, 'poplar', 0.9 + (z % 3) * 0.05); P.tree(W, 27, z - 5, 'poplar', 1); }
    // obstacle course
    for (let i = 0; i < 4; i++) W.addBox(-16 + i * 4, 0, -72, 2.6, 1.1, 0.5, mat('brick'));
    for (const x of [6, 9, 12]) { W.addBox(x, 0, -72, 0.12, 2.6, 0.12, mat('metal'), { collide: false }); W.addBox(x + 1.5, 0, -72, 0.12, 2.6, 0.12, mat('metal'), { collide: false }); W.addBox(x + 0.75, 2.5, -72, 1.6, 0.06, 0.06, mat('metal'), { collide: false }); }
    // ---- road to range (west) ----
    P.plane(W, -140, -66, -26, -54, 'asphalt', 0.008);
    P.plane(W, -6, -230, 6, -60, 'asphalt', 0.008);
    // ---- shooting range ----
    const rx0 = -44;
    W.addBox(-90, 0, -79, 100, 0.04, 30, mat('grass'), { collide: false });
    W.addBox(rx0 + 1.5, 0, -79, 5, 0.3, 30, mat('concrete'));
    for (let i = 0; i < 6; i++) { const z = -68 - i * 4.5; W.addBox(rx0 - 0.4, 0.3, z, 0.8, 0.8, 2.6, paint(0x8a7a58, 0.95), { surface: 'ground' }); }
    W.addBox(rx0 + 6, 0, -79, 0.5, 3.4, 30, mat('concrete'));
    W.addBox(rx0 + 2, 3.4, -79, 8.6, 0.2, 31, mat('corrGreen'), { collide: false });
    for (let z = -65; z >= -93; z -= 7) W.addBox(rx0 - 1.8, 0, z, 0.2, 3.4, 0.2, mat('metal'));
    W.addBox(-145, 0, -79, 14, 7, 46, mat('dirt'), { surface: 'ground' });
    W.addBox(-139, 7, -79, 4, 3, 46, mat('dirt'), { collide: false, surface: 'ground' });
    for (let i = 0; i < 4; i++) { const x = -68 - i * 22; W.addBox(x, 0, -79, 1.2, 0.5, 30, mat('dirt'), { collide: false }); P.sign(W, [`${25 * (i + 1)}m`], x + 0.7, 1.2, -92.5, 1.6, 0.8, Math.PI / 2, { bg: '#f0e8d0', fg: '#222', font: 'bold 150px sans-serif', tw: 256 }); }
    P.fence(W, -46, -64, -140, -64, 2.2); P.fence(W, -46, -94, -140, -94, 2.2);
    P.sign(W, ['靶场 · 实弹射击考核'], rx0 + 1.5, 2.6, -63.8, 6, 0.9, 0, { bg: '#a3281c', fg: '#fff', font: 'bold 110px sans-serif' });
    W.addBox(rx0 + 9, 0, -60, 3, 1, 1.2, mat('wood'));
    // ---- airfield ----
    P.plane(W, -40, -230, 160, -86, 'slab', 0.01);
    P.mark(W, 60, -200, 200, 0.4, 0xf0f0f0); for (let x = -30; x < 160; x += 14) P.mark(W, x, -196, 6, 0.3, 0xf0f0f0);
    P.mark(W, 60, -150, 200, 0.25, 0xe8c030);
    for (const [x, num] of [[20, '07'], [56, '08'], [92, '09']]) P.hangar(W, x, -112, 26, 30, 13, { number: num });
    P.jet(W, 56, -112, Math.PI); P.jet(W, 30, -160, Math.PI / 2 + 0.3); P.jet(W, 80, -168, Math.PI / 2 - 0.2);
    tower(W, P, mat, 128, -112);
    P.sign(W, ['塔台'], 128, 9, -108.95, 3, 1.2, 0, { bg: '#e8e2d0', fg: '#a3281c', font: 'bold 150px sans-serif', tw: 512 });
    P.sign(W, ['塔台'], 124.94, 9, -112, 3, 1.2, -Math.PI / 2, { bg: '#e8e2d0', fg: '#a3281c', font: 'bold 150px sans-serif', tw: 512, backing: false });
    P.sign(W, ['塔台'], 128, 9, -115.06, 3, 1.2, Math.PI, { bg: '#e8e2d0', fg: '#a3281c', font: 'bold 150px sans-serif', tw: 512, backing: false });
    for (const [x, y, z] of [[38, 0, -158], [66, 0, -168], [94, 0, -156], [18, 0, -154]]) P.barrel(W, g, x, y, z);
    for (const [x, z] of [[2, -140], [112, -140], [6, -178], [-20, -120]]) { W.addBox(x, 0, z, 2.4, 2.2, 5.5, mat('oliveDrab'), { surface: 'metal' }); W.addBox(x, 2.2, z - 0.8, 2.2, 1.0, 3, mat('oliveDrab'), { collide: false }); }
    for (const [x, z] of [[40, -138], [42, -139], [72, -138], [74, -139.5], [104, -140], [-10, -100]]) P.crate(W, x, z, 1.2, 'wood');
    P.container(W, 4, -154, 0.15, 'corrGreen');
    P.container(W, 110, -154, -0.2, 'corrGreen');
    P.uplinkRelay(W, 122, -105, -0.4, { color: 0x5ad4ec });
    for (let i = 0; i < 6; i++) { W.addBox(-12 + i * 1.7, 0, -92, 1.6, 0.9, 0.9, paint(0x8a7a58, 0.95), { surface: 'ground' }); }
    for (let i = 0; i < 5; i++) { W.addBox(108 + (i % 2) * 0.8, 0, -128 - i * 1.0, 1.6, 0.9, 0.9, paint(0x8a7a58, 0.95), { surface: 'ground' }); }
    for (let x = -30; x <= 150; x += 30) { W.addBox(x, 0, -88, 0.3, 10, 0.3, mat('metalDark'), { surface: 'metal' }); W.addBox(x, 10, -88, 1.6, 0.4, 0.5, mat('metalDark'), { collide: false }); W.addBox(x, 9.8, -88, 1.4, 0.08, 0.4, E(0xfff4e0, 4), { collide: false }); }
    // perimeter
    P.fence(W, -150, 40, 158, 40, 3); P.fence(W, 158, 40, 158, -228, 3); P.fence(W, -150, -228, 158, -228, 3); P.fence(W, -150, 40, -150, -228, 3);
    for (let x = -140; x < 150; x += 9) { P.tree(W, x, 36, 'poplar', 1.1); P.tree(W, x + 4, -224, 'poplar', 1.2); }
    for (let z = 30; z > -220; z -= 12) P.tree(W, 154, z, 'poplar', 1.1);
    // distant hills
    for (let i = 0; i < 9; i++) { W.addBox(-220 + i * 60, 0, -330 - (i % 3) * 30, 70, 30 + (i * 17) % 40, 40, mat('grass'), { collide: false, cast: false }); }

    return {
      spawn: [0, 0.1, -6], yaw: 0, bounds: { x0: -138, z0: -226, x1: 156, z1: 38 },
      cine: [[-10, 3, 8, 0, 8, -10], [-30, 5, -50, -90, 1, -79], [-50, 2.5, -70, -110, 1, -80], [30, 4, -90, 56, 3, -112], [80, 10, -140, 30, 2, -180], [10, 20, 20, 0, 4, -40]],
      steps: [
        { type: 'reach', text: '前往靶场报到', at: [-41, -70], r: 4.5,
          say: [{ who: '我', text: '2020 年 9 月，我穿上了军装。' }, { who: '班长', text: '六点整靶场集合！动作要快！' }] },
        { type: 'targets', text: '实弹射击考核：击倒靶标', marker: [-80, 1.5, -79], upTime: 3.6,
          say: [{ who: '班长', text: '胸环靶，25 到 100 米。靶标升起后限时击倒——别慌，呼吸。' }],
          targets: [
            [-68, 0, -72, 1.5], [-68, 0, -86, 2.6], [-68, 0, -79, 3.6],
            [-90, 0, -70, 5.5], [-90, 0, -82, 6.3], [-90, 0, -88, 7.0],
            [-112, 0, -75, 9.2], [-112, 0, -84, 9.9], [-112, 0, -68, 10.6],
            [-134, 0, -79, 13, 4.5], [-134, 0, -72, 13.6, 4.5], [-134, 0, -88, 14.2, 4.5],
            [-68, 0, -90, 16.5, 2.4], [-90, 0, -76, 17.0, 2.6], [-112, 0, -80, 17.5, 2.8],
          ].map((t) => [t[0], t[1], t[2], t[3], t[4], Math.PI / 2]),
          result: (g, hits, n) => {
            const r = hits / n; const grade = r >= 0.9 ? '优秀' : r >= 0.7 ? '良好' : r >= 0.5 ? '及格' : '不及格（再练练）';
            g.hud.medal(`考核 ${grade}`, `${hits} / ${n}`); g.hud.say([{ who: '班长', text: `${hits} 发命中，成绩${grade}。` }]);
          } },
        { type: 'wait', time: 3.5, text: '待命', checkpoint: false,
          enter: (g) => { g.audio.ui('alarm'); g.hud.notify('防空警报：不明无人机群接近机场', 'warn'); g.hud.say([{ who: '广播', text: '全体注意！机场方向发现不明飞行器！各班迅速前往机库区！' }, { who: '我', text: '……又是「熵」。连这段记忆也不放过。' }]); } },
        { type: 'reach', text: '赶往机库区', at: [20, -100], r: 8, marker: [20, 2, -100],
          waves: [{ delay: 2, spawns: [S('drone', -10, 6, -95, { alert: true }), S('drone', 0, 7, -100, { alert: true }), S('drone', 10, 6, -92, { alert: true })] }] },
        { type: 'clear', text: '保卫机库：击退入侵者', say: [{ who: '战友', text: '机库里还有战机！别让它们靠近！' }],
          waves: [
            { spawns: [S('drone', 40, 7, -150, { alert: true }), S('drone', 60, 8, -160, { alert: true }), S('hound', 48, 0, -162, { alert: true }), S('walker', 36, 0, -170, { alert: true }), S('walker', 70, 0, -175, { alert: true })], alarm: true },
            { delay: 1.5, spawns: [S('hound', 82, 0, -156, { alert: true }), S('walker', 100, 0, -160, { alert: true }), S('walker', 15, 0, -165, { alert: true }), S('drone', 56, 9, -175, { alert: true }), S('turret', 92, 0, -186, { yaw: 0 })] },
          ] },
        { type: 'survive', text: '坚守机库，等待支援', time: 55, timerLabel: '支援抵达', marker: [56, 2, -106],
          say: [{ who: '广播', text: '支援分队五十秒后抵达，坚守阵地！' }],
          spawner: { every: 3.6, max: 7, types: ['drone', 'hound', 'walker'], points: [[20, 0, -180], [60, 0, -190], [100, 0, -180], [130, 0, -150], [-20, 0, -160]] } },
        { type: 'clear', text: '击毁重型突击机甲', say: [{ who: '我', text: '那个大家伙……瞄准它的头部！' }],
          waves: [{ spawns: [S('heavy', 60, 0, -180, { alert: true }), S('drone', 40, 7, -170, { alert: true }), S('drone', 80, 7, -170, { alert: true })], alarm: true }] },
        { type: 'reach', text: '前往塔台报告', at: [128, -106], r: 5, say: [{ who: '指导员', text: '干得好。这次行动，给你记嘉奖一次。' }] },
      ],
    };
  },
};
