// 《纸上田野：N = 1》 v2 — Paper Spec, Biographical Data, Weather Moods, Quests & 60s Felt-Piano Score
/*
PAPER SPEC (SKILL.md Section 3)
BRIEF      Biographical 3D pop-up papercraft exploration game v2 & 60.0s in-engine showcase trailer for Huang Jingzhu (M.A.
           student in Sociology at Sun Yat-sen University; former marketing undergraduate at Hubei University in Wuhan,
           Foxconn business assistant in Shenzhen, and PLA soldier). Warm editorial field-notebook aesthetic; strict factual
           accuracy to content/site.json; ZERO military unit numbers; strict self-hosted CSP (zero external CDN, zero inline
           styles/scripts, zero style="..." HTML attributes).
SUBJECT    Five life chapters built on one continuous pop-up field-notebook survey table ("N = 1"), linked by a twice-bent
           survey coordinate path from Wuhan (-32, 9) -> Shenzhen (-16, -5) -> Camp (0, 8) -> SYSU Guangzhou (16, -5) ->
           Field & Code Making Deck (31, 6), enriched with 5 hands-on pull-tab mechanisms, 12 Field Sample stars, playable
           3D paper survey drone, 4 live weather states, and 6 living paper critter species.
STOCK      300gsm matte warm cream cardstock (#f6efe1) with quiet fibre, unbleached corrugated kraft in Shenzhen factory,
           dressed warm stone card in Camp, Lingnan terracotta & jade glazed card in SYSU.
PALETTE    ground #dcd4c0 / washes #cbc4b0 & #e3dac4; lead family SYSU Lingnan terracotta #b85d43 & jade-slate #2f6d5d;
           industrial blue-slate #4f6b7a; camp olive-ochre #6f7852 & warm stone #beb39e; accents warm gold #dfa855 &
           paper cream #f7f1e3; kraft #b5895a; lotus canal water #498284 / deep #2f5e61; dark ink #26211d;
           shadow leak warm umber #985d34 (clear) / teal-slate #4c6475 (rain) / lilac-blue #5d6b96 (snow) / navy #2c3d8c (night).
LIGHT      Clear day key #fff0d4 (intensity 3.08, ~44 deg elevation) + 5 drifting cloud shadows; Rain/Mist slate-celadon soft
           light + 9 low mist sheets; Winter Snow crisp morning key #eef4ff + lilac-blue snow shadows + warm glowing panes;
           Starlight Night pale moon #c6d6ff + 16 practical H.lamp() warm amber pools + glowing fireflies & embers.
LENS       FOV 27 deg, pitch 47 deg (orbit 38..58 deg, yaw -26..+26 deg, wheel zoom dist 36..92), focusBand 0.31, ramp 0.30,
           maxBlur 15px@1080p, greenDesat 0.14, out-of-focus foreground platanus/kapok crowns & survey corners at bottom.
FORMAT     Interactive Web Game (/game/, responsive desktop 1440x900 & mobile 390x844 with die-cut Paper HUD v2);
           In-engine Showcase Trailer MP4 1920x1080 & 1280x720 @ 30fps, 60.0s (1800 frames), poster JPG 1280x720 at t=55.5s.
GROUND     Matte field-notebook sheet printed with torn regional paper washes, faint survey coordinate ticks & contour arcs,
           twice-bent stepping stone/gravel survey path, and torn-edge SYSU/Pearl-River lotus canal (blocks walk except bridge).
LAYOUT     S-bent survey path connecting 5 biographical clusters + ~265-305 standing cards across 28 custom piece kinds in
           tight clusters of 4-8, nested hill sails behind, open clearings outside the sharp band.
MOTION     Hinge rotations & slot slides only (FlapSpring 10-12% overshoot, ~0.85s settle); 5 hands-on pull-tab mechanisms;
           parabolic Paper Hop jump (1.38u apex); sprint (1.68x); playable 3D quadcopter drone flight; H.cue 60s trailer
           passing checkContinuity().
LIFE       Cloud shadows, multi-emitter smoke/steam puffs (Shenzhen factory roof vents, Wuhan tea kiosk, Camp chimney, Station 5
           Zhouyi spiral curls), slanted paper rain + low mist, 12-point cut-paper snowflakes, night fireflies & embers, 3D
           cut-paper confetti & star bursts, 5-bird crane flock, butterflies, floating canal ducks & paper boat, scattering
           Wuhan pigeons, calico campus cat, shy squirrels, perched magpies.
TYPES      15-card 3D T-constructed hero puppet ("京竺", 0 card clips); boxFold, prismFold, platform + ramps + stairs + bridge,
           fanCard, H.stack, crossCard, extrudedLayerStack, 5 interactive pull-tab pop-up mechanisms, 3D quadcopter drone.
SOUND      Composed 16-bar (60.0s @ 64 bpm) felt-piano, harp & warm bell score leading; multi-surface footsteps & warm paper
           flaps 18 dB below music; muted until first user gesture in game, mixed offline via capture.py --audio into trailer.
BANNED     Zero-thickness planes, specular gloss, grey/black shadows, straight ground lines >15% width, sky/horizon/table edge,
           countryside cottage/sheep clones, military unit numbers, external CDN URLs, inline styles or scripts.
*/

import { MOODS } from './harness.js';

export const C = {
  stock: '#f6efe1',
  ground: '#dcd4c0',
  washCool: '#cbc4b0',
  washWarm: '#e3dac4',
  washTerra: '#d8c3b0',
  washJade: '#c2cec6',
  path: '#f1e7d0',
  pathCore: '#faf3e3',
  pathEdge: '#b8ae96',

  // Lead biographical palette
  terracotta: '#b85d43',
  terracottaDeep: '#8f412c',
  terracottaLight: '#d27c61',
  jade: '#2f6d5d',
  jadeDeep: '#204e42',
  jadeLight: '#4c8b79',

  // Station-specific paper stocks
  slateBlue: '#4f6b7a',
  slateDark: '#364c58',
  slatePale: '#8ba3af',
  kraft: '#b5895a',
  kraftDark: '#8c643b',
  olive: '#6f7852',
  oliveDeep: '#505839',
  stone: '#beb39e',
  stoneDark: '#968b76',
  creamWall: '#ede3cc',
  creamCore: '#f7f1e3',

  // Foliage (muted paper greens & botanical accents, zero neon green)
  platanusA: '#7d8c5d',
  platanusB: '#989a5b',
  poplarA: '#5f7450',
  poplarB: '#74865f',
  kapokLeaf: '#4c7055',
  kapokFlower: '#cc5238',
  bushA: '#557963',
  bushB: '#7d8a58',
  hillA: '#8b9987',
  hillB: '#a5b09d',
  hillWarm: '#b8aa92',

  // Water (SYSU Kangle / Pearl River lotus canal, authored a step bluer for warm grade)
  canal: '#498284',
  canalDeep: '#2f5e61',
  canalRim: '#ece3ce',
  lotusLeaf: '#587e5c',
  lotusPink: '#df9b96',

  // Accents, ink & light
  gold: '#dfa855',
  goldBright: '#f3c76e',
  redStar: '#c24132',
  windowGlow: '#ffca68',
  firefly: '#ffe27a',
  rainStreak: '#d2e0ea',
  snowFlake: '#faf7f0',
  ink: '#26211d',
  inkSoft: '#54493f',
  bronze: '#5a6e62',

  // Hero puppet ("京竺")
  heroSweatshirt: '#485866',
  heroSweatshirtSide: '#3c4a57',
  heroTrousers: '#5d574b',
  heroShoe: '#2d2824',
  heroSkin: '#f3dcc0',
  heroHair: '#262220',
  heroPack: '#8f6d49',
};

export const WORLD_MOODS = {
  ...MOODS,
  clear: {
    key: '#fff0d4',
    ki: 3.08,
    dir: [-0.82, 0.92, 0.56],
    fill: '#eddcc8',
    fi: 0.82,
    sky: '#fff2dc',
    skyG: '#ad997d',
    si: 0.42,
    leak: '#985d34',
    glow: 0.34,
    lamp: 0.0,
    post: {
      exposure: 0.83,
      tint: [1.03, 0.985, 0.98],
      saturation: 0.97,
      haze: '#dac49b',
      hazeStart: 42,
      hazeEnd: 115,
      hazeAmount: 0.25,
      vignette: 0.035,
      vignetteColor: '#261a12',
      shadowTint: '#3b2210',
      shadowLift: 0.0,
    },
  },
  golden: {
    key: '#ffd199',
    ki: 3.35,
    dir: [-0.84, 0.58, 0.52],
    fill: '#bcc2dc',
    fi: 0.85,
    sky: '#ffebd0',
    skyG: '#948372',
    si: 0.44,
    leak: '#945535',
    glow: 0.52,
    lamp: 1.1,
    post: {
      exposure: 0.85,
      tint: [1.02, 0.99, 0.98],
      saturation: 0.98,
      haze: '#dec396',
      hazeStart: 42,
      hazeEnd: 115,
      hazeAmount: 0.26,
      vignette: 0.05,
      vignetteColor: '#261a12',
      shadowTint: '#422714',
      shadowLift: 0.0,
    },
  },
  industrial: {
    key: '#ffe7c8',
    ki: 3.12,
    dir: [-0.76, 0.96, 0.58],
    fill: '#c6d4e6',
    fi: 0.92,
    sky: '#eef2f7',
    skyG: '#8d887e',
    si: 0.46,
    leak: '#785c4a',
    glow: 0.46,
    lamp: 0.65,
    post: {
      exposure: 0.84,
      tint: [1.0, 0.995, 1.01],
      saturation: 0.95,
      haze: '#c9ccd0',
      hazeStart: 42,
      hazeEnd: 115,
      hazeAmount: 0.24,
      vignette: 0.04,
      vignetteColor: '#1d2228',
      shadowTint: '#36353a',
      shadowLift: 0.0,
    },
  },
  rain: {
    key: '#dce7ef',
    ki: 2.22,
    dir: [-0.74, 0.86, 0.58],
    fill: '#9eb3c4',
    fi: 1.16,
    sky: '#cedbe6',
    skyG: '#6e7982',
    si: 0.78,
    leak: '#486273',
    wrap: 0.36,
    glow: 0.92,
    lamp: 2.3,
    post: {
      exposure: 0.89,
      tint: [0.98, 1.0, 1.02],
      saturation: 0.85,
      haze: '#b8c6ca',
      hazeStart: 28,
      hazeEnd: 96,
      hazeAmount: 0.40,
      vignette: 0.075,
      vignetteColor: '#19242b',
      shadowTint: '#233642',
      shadowLift: 0.015,
    },
  },
  snow: {
    key: '#eef4ff',
    ki: 2.78,
    dir: [-0.80, 0.82, 0.54],
    fill: '#bcc9e8',
    fi: 1.08,
    sky: '#e8effc',
    skyG: '#848da2',
    si: 0.70,
    leak: '#5c6b96',
    wrap: 0.35,
    glow: 1.08,
    lamp: 2.9,
    post: {
      exposure: 0.88,
      tint: [0.99, 0.995, 1.03],
      saturation: 0.84,
      haze: '#d5deec',
      hazeStart: 32,
      hazeEnd: 104,
      hazeAmount: 0.33,
      vignette: 0.06,
      vignetteColor: '#1d2336',
      shadowTint: '#2b365a',
      shadowLift: 0.015,
    },
  },
  dusk: {
    key: '#ffb884',
    ki: 2.75,
    dir: [-0.86, 0.46, 0.52],
    fill: '#6d70ad',
    fi: 1.22,
    sky: '#9ba0d4',
    skyG: '#4d4868',
    si: 0.95,
    leak: '#5d4a7e',
    glow: 1.25,
    lamp: 5.4,
    post: {
      exposure: 0.98,
      tint: [1.01, 0.98, 1.02],
      saturation: 0.96,
      haze: '#7c7fa8',
      hazeStart: 30,
      hazeEnd: 96,
      hazeAmount: 0.36,
      vignette: 0.12,
      vignetteColor: '#16162c',
      shadowTint: '#1f234c',
      shadowLift: 0.02,
    },
  },
  night: {
    key: '#ccdafe',
    ki: 1.82,
    dir: [-0.78, 0.76, 0.52],
    fill: '#7c94d6',
    fi: 0.90,
    sky: '#4e68bc',
    skyG: '#2c3150',
    si: 0.92,
    leak: '#2e4294',
    wrap: 0.42,
    glow: 1.46,
    lamp: 5.4,
    post: {
      exposure: 0.98,
      tint: [0.98, 0.985, 1.03],
      saturation: 1.05,
      haze: '#1e2b56',
      hazeStart: 26,
      hazeEnd: 92,
      hazeAmount: 0.50,
      vignette: 0.11,
      vignetteColor: '#0c1128',
      shadowTint: '#192454',
      shadowLift: 0.045,
    },
  },
};

// Authentic 6-line Zhouyi hexagrams (bottom yao -> top yao: 1 = Yang unbroken, 0 = Yin broken) for Mechanism 05 ("易象观")
export const HEXAGRAMS = [
  { name: '地天泰', motto: '天地交泰 · 上下同心', lines: [1, 1, 1, 0, 0, 0] },
  { name: '乾为天', motto: '天行健 · 君子以自强不息', lines: [1, 1, 1, 1, 1, 1] },
  { name: '地山谦', motto: '裒多益寡 · 称物平施', lines: [0, 0, 1, 0, 0, 0] },
  { name: '水火既济', motto: '刚柔正而位当 · 思患豫防', lines: [1, 0, 1, 0, 1, 0] },
  { name: '风雷益', motto: '风雷益 · 见善则迁有过则改', lines: [1, 0, 0, 0, 1, 1] },
  { name: '火水未济', motto: '君子以慎辨物居方 · 持续求索', lines: [0, 1, 0, 1, 0, 1] },
];

// Strictly derived from content/site.json — zero invented facts or unit numbers
export const CHAPTERS = [
  {
    index: 1,
    code: '01',
    shortLabel: '01 武汉',
    key: 'market',
    years: '2015 — 2019',
    place: '武汉 · 湖北大学',
    role: '市场营销 · 本科',
    title: '在课堂与市场之间',
    quote: '“第一次追问：人为什么会这样选择？”',
    facts: [
      '2017 年获“飞 Young 甜橙杯”湖北省大学生营销策划挑战赛一等奖',
      '任爱知行动社副会长（社团获评年度校级五星社团）',
    ],
    pos: [-32, 9],
    walkTarget: [-27.6, 8.8],
    approachPos: [-25.2, 8.8],
    bannerPos: [-28.8, 11.6],
    mechPos: [-26.6, 7.2],
    mechPrompt: '策划夺冠折页台',
    mechToast: '机关 01 激活：消费选择柱状图与一等奖立体金杯拱门展开！',
    chime: [65, 69, 72, 77],
  },
  {
    index: 2,
    code: '02',
    shortLabel: '02 深圳',
    key: 'factory',
    years: '2019 — 2020',
    place: '深圳 · 富士康',
    role: '业务助理 · 鸿富锦精密仪器',
    title: '在订单与产线之间',
    quote: '“后来才意识到，那是一次未带笔记本的组织社会学田野。”',
    facts: [
      '客户管理与跨部门沟通',
      '样品与量产订单交付协调',
    ],
    pos: [-16, -5],
    walkTarget: [-15.8, -0.15],
    approachPos: [-21.8, -0.15],
    bannerPos: [-10.4, 2.6],
    mechPos: [-15.6, -0.35],
    mechPrompt: '产线发运调度杆',
    mechToast: '机关 02 激活：订单 → 样品 → 量产专线加速发运，交付达成！',
    chime: [62, 65, 69, 74],
  },
  {
    index: 3,
    code: '03',
    shortLabel: '03 军营',
    key: 'service',
    years: '2020 — 2022',
    place: '军营',
    role: '中国人民解放军 · 战士',
    title: '在纪律与协作之间',
    quote: '“学会了纪律、协作，以及在凌晨保持清醒。”',
    facts: [
      '服役两年',
      '获嘉奖一次 · “四有”优秀士兵一次',
    ],
    pos: [0, 8],
    walkTarget: [0.0, 10.2],
    approachPos: [-3.4, 10.6],
    bannerPos: [4.6, 10.6],
    mechPos: [0.0, 9.2],
    mechPrompt: '凌晨哨岗点亮仪式',
    mechToast: '机关 03 激活：四盏营区哨灯与门楣五角星依次点亮！',
    chime: [60, 64, 67, 72],
  },
  {
    index: 4,
    code: '04',
    shortLabel: '04 中大',
    key: 'research',
    years: '2024 — 至今',
    place: '广州 · 中山大学',
    role: '社会学系 · 硕士研究生',
    title: '在理论与数据之间',
    quote: '“把在市场、车间与军营里攒下的问题，换成数据与方法去回答。”',
    facts: [
      '方向：健康社会学 · 社会分层与流动 · 因果推断 · HLM 多层线性模型',
      '数据与工具：CGSS · CFPS · CLDS / Stata · Python',
    ],
    pos: [16, -5],
    walkTarget: [20.4, 0.4],
    approachPos: [14.2, 1.6],
    bannerPos: [20.8, 2.4],
    mechPos: [22.6, -2.0],
    mechPrompt: 'HLM 多层回归对齐屏',
    mechToast: '机关 04 激活：个体 · 社区 · 城市三层散点对齐，拟合因果回归线！',
    chime: [65, 69, 74, 77],
  },
  {
    index: 5,
    code: '05',
    shortLabel: '05 实践',
    key: 'making',
    years: '现在',
    place: '田野与代码',
    role: '持续动手的探索者 · N = 1',
    title: '在想法与工具之间',
    quote: '“从一个具体需求出发，把想法做成能用的工具。”',
    facts: [
      '性别比动态地图（1982—2020 人口普查省市县交互查询）',
      '易象观 · 人类图 / 证件 OCR 自动填报 / 多智能体协作架构',
    ],
    links: [
      { href: '/sex-ratio/', label: '打开性别比动态地图 →' },
      { href: '/zhouyi/', label: '进入易象观 →' },
    ],
    pos: [31, 6],
    walkTarget: [31.5, 4.0],
    approachPos: [30.6, 9.8],
    bannerPos: [26.4, 8.6],
    mechPos: [33.2, 1.2],
    mechRepeatable: true,
    mechPrompt: '易象起卦青铜炉',
    mechToast: '机关 05 激活：易象观青铜炉香烟升腾，展开立体六爻卦旗！',
    chime: [65, 72, 77, 81],
  },
];

// 12 Collectible Folded-Paper Field Sample Stars ("田野样本 0/12") across landmarks, bridges, catwalk & aerial heights
export const SAMPLE_SPOTS = [
  { id: 1, x: -30.2, z: 9.4, h: 0.65, label: '武汉教学楼前坪样本' },
  { id: 2, x: -35.0, z: 7.4, h: 0.65, label: '钟塔西侧梧桐林样本' },
  { id: 3, x: -25.2, z: 8.8, h: 1.72, label: '营销广场高空样本（跳跃/航拍）' },
  { id: 4, x: -20.6, z: 0.15, h: 0.65, label: '产线栈桥西坡起点样本' },
  { id: 5, x: -16.8, z: -0.05, h: 0.68, label: '架空传送带栈桥样本' },
  { id: 6, x: -11.4, z: 3.4, h: 0.65, label: '车间仓储托盘区样本' },
  { id: 7, x: -3.2, z: 10.6, h: 0.65, label: '营门白杨林道西样本' },
  { id: 8, x: 3.2, z: 10.6, h: 0.65, label: '营门白杨林道东样本' },
  { id: 9, x: 11.45, z: 1.8, h: 1.68, label: '康乐河拱桥凌空样本（跳跃/航拍）' },
  { id: 10, x: 9.0, z: 6.2, h: 0.62, label: '荷塘踏脚石样本' },
  { id: 11, x: 19.4, z: 1.2, h: 0.65, label: '中大红砖拱廊样本' },
  { id: 12, x: 31.2, z: 4.0, h: 2.65, label: '观景台苍穹样本（冲刺跳/无人机）' },
];

// Composed 16-bar (60.0s @ 64 bpm -> 3.75 s/bar) warm felt-piano, harp & celesta-bell score in F major / D minor
// Follows sound.md section 8: broken left-hand chords, calm low-register melody (MIDI 57-74), warm wooden hall,
// plus trailer-timed harp flourishes and resonant arrival bells aligned to the 6 storyboard shots of v2.
const broken = (b0, t1, t2, t3) => [
  [0.0, b0, 0.28],
  [0.5, t1, 0.15],
  [1.0, t2, 0.16],
  [1.5, t3, 0.15],
  [2.5, t2, 0.14],
  [3.5, t1, 0.13],
];

export const FIELD_SCORE = {
  bpm: 64,
  gain: 0.56,
  dry: 0.84,
  wet: 0.36,
  reverbDuration: 2.6,
  seed: 29,
  startOffset: 0.18,
  fadeIn: 0.3,
  fadeOut: 1.6,
  bars: [
    // Bars 1-3 (0.0 - 11.25s, Shot 1): Clear Cloud Shadows, Wuhan Campus Sprint/Jump & Trophy Arch Mechanism (Fmaj7 -> C/E -> Dm7)
    { beats: 4, chord: [53, 57, 60], chordVel: 0.14, bass: broken(41, 48, 53, 57), melody: [[0.5, 65, 0.24], [2.0, 67, 0.21], [3.0, 69, 0.23]] },
    { beats: 4, chord: [52, 55, 60], chordVel: 0.13, bass: broken(40, 48, 52, 55), melody: [[0.0, 67, 0.22], [1.5, 69, 0.23], [2.75, 72, 0.24]] },
    { beats: 4, chord: [50, 53, 57], chordVel: 0.14, bass: broken(38, 45, 50, 53), melody: [[0.0, 69, 0.24], [1.5, 65, 0.22], [3.0, 67, 0.21]] },

    // Bars 4-5 (11.25 - 18.75s, Shot 2): Shenzhen Roof Steam, Elevated Catwalk & Crate Dispatch Lever (Bbmaj7 -> F/C)
    { beats: 4, chord: [46, 53, 58], chordVel: 0.14, bass: broken(34, 41, 46, 50), melody: [[0.5, 62, 0.22], [2.0, 65, 0.23], [3.25, 69, 0.22]] },
    { beats: 4, chord: [48, 53, 57], chordVel: 0.14, bass: broken(36, 43, 50, 53), melody: [[0.0, 69, 0.24], [1.5, 67, 0.21], [2.5, 65, 0.22], [3.5, 62, 0.19]] },

    // Bars 6-8 (18.75 - 30.0s, Shot 3): Slanted Rain & Rolling Mist -> Crystalline 12-Point Winter Snowflakes (Gm7 -> Am7 -> Bbmaj7)
    { beats: 4, chord: [43, 50, 55], chordVel: 0.13, bass: broken(31, 38, 46, 50), melody: [[0.0, 64, 0.21], [2.0, 62, 0.20], [3.0, 60, 0.19]] },
    { beats: 4, chord: [45, 52, 57], chordVel: 0.13, bass: broken(33, 40, 48, 52), melody: [[0.5, 64, 0.22], [2.0, 67, 0.22], [3.25, 69, 0.21]] },
    { beats: 4, chord: [46, 53, 58], chordVel: 0.13, bass: broken(34, 41, 46, 53), melody: [[0.0, 72, 0.23], [1.5, 69, 0.21], [3.0, 65, 0.20]] },

    // Bars 9-11 (30.0 - 41.25s, Shot 4): Starlight Night, 16 Lamps, Fireflies & Camp Sentinel Lantern Ceremony (Dm -> Am7 -> Gm9)
    { beats: 4, chord: [50, 53, 57], chordVel: 0.12, bass: broken(38, 45, 50, 53), melody: [[0.0, 57, 0.21], [2.0, 60, 0.20], [3.0, 62, 0.21]] },
    { beats: 4, chord: [45, 52, 57], chordVel: 0.12, bass: broken(33, 40, 48, 52), melody: [[0.5, 64, 0.21], [2.0, 67, 0.22], [3.25, 64, 0.19]] },
    { beats: 4, chord: [43, 50, 57], chordVel: 0.13, bass: broken(31, 38, 46, 53), melody: [[0.0, 62, 0.21], [2.0, 65, 0.22], [3.25, 67, 0.21]] },

    // Bars 12-13 (41.25 - 48.75s, Shot 5): Golden Dawn SYSU Canal Ducks, Bridge Hop & HLM Regression Alignment (Bbmaj7 -> C6)
    { beats: 4, chord: [46, 53, 57], chordVel: 0.15, bass: broken(34, 41, 46, 53), melody: [[0.0, 65, 0.25], [1.5, 69, 0.25], [3.0, 72, 0.24]] },
    { beats: 4, chord: [48, 55, 57], chordVel: 0.15, bass: broken(36, 43, 52, 55), melody: [[0.0, 69, 0.24], [1.5, 67, 0.22], [2.5, 69, 0.23], [3.5, 72, 0.24]] },

    // Bars 14-16 (48.75 - 60.0s, Shot 6): Zhouyi Hexagram Banner, 3D Drone Ascent & 55.5s Full Panorama Finale (Dm9 -> Bbmaj7 -> Fmaj9)
    { beats: 4, chord: [50, 57, 60], chordVel: 0.15, bass: broken(38, 45, 52, 57), melody: [[0.0, 69, 0.25], [1.5, 72, 0.26], [3.0, 74, 0.25]] },
    { beats: 4, chord: [46, 53, 58, 60], chordVel: 0.16, bass: broken(34, 41, 48, 53), melody: [[0.0, 72, 0.26], [1.5, 69, 0.24], [2.75, 67, 0.23]] },
    { beats: 4, chord: [53, 57, 60, 64], chordVel: 0.16, bass: [[0.0, 29, 0.29], [0.75, 41, 0.18], [1.5, 48, 0.17], [2.25, 53, 0.16]], melody: [[0.0, 65, 0.26], [1.5, 69, 0.22], [2.5, 65, 0.24]] },
  ],
  flourishes: [
    { t: 0.65, notes: [60, 65, 69, 72], step: 0.085, vel: 0.11, pan: -0.18 },
    { t: 7.15, notes: [65, 69, 72, 77, 81], step: 0.075, vel: 0.13, pan: -0.15 },   // Shot 1 Trophy Arch pop-up
    { t: 15.65, notes: [62, 65, 69, 74], step: 0.08, vel: 0.12, pan: -0.05 },       // Shot 2 Conveyor Dispatch lever
    { t: 25.0, notes: [69, 72, 76, 79], step: 0.095, vel: 0.10, pan: 0.12 },        // Shot 3 Rain -> Snow transition
    { t: 40.4, notes: [62, 65, 69, 74, 77], step: 0.08, vel: 0.12, pan: 0.16 },     // Shot 5 Golden Dawn break
    { t: 46.8, notes: [65, 69, 74, 77, 81], step: 0.075, vel: 0.13, pan: 0.20 },    // Shot 5 HLM Regression alignment
    { t: 52.1, notes: [65, 72, 77, 81], step: 0.08, vel: 0.12, pan: 0.22 },         // Shot 6 Zhouyi Hexagram & Drone takeoff
    { t: 55.3, notes: [60, 65, 69, 72, 77, 81], step: 0.09, vel: 0.13, pan: 0.02 }, // Shot 6 Grand Panorama Finale
  ],
  bells: [
    { t: 5.05, midi: 77, vel: 0.085, pan: -0.15, dur: 2.2 },  // Shot 1 Mid-air Jump Sample Star
    { t: 14.3, midi: 74, vel: 0.08, pan: -0.08, dur: 2.2 },   // Shot 2 Catwalk Sample Star
    { t: 33.85, midi: 72, vel: 0.08, pan: -0.22, dur: 2.4 },  // Shot 4 Camp Lantern 1
    { t: 34.15, midi: 76, vel: 0.085, pan: 0.22, dur: 2.4 },  // Shot 4 Camp Lantern 2
    { t: 34.45, midi: 79, vel: 0.09, pan: -0.18, dur: 2.5 },  // Shot 4 Camp Lantern 3
    { t: 34.75, midi: 84, vel: 0.095, pan: 0.18, dur: 2.8 },  // Shot 4 Camp Lantern 4 + Star Crest
    { t: 43.3, midi: 77, vel: 0.085, pan: 0.10, dur: 2.2 },   // Shot 5 Bridge Crest Sample Star
    { t: 55.5, midi: 81, vel: 0.095, pan: 0.0, dur: 3.4 },    // Shot 6 Poster Panorama Bell
  ],
};
