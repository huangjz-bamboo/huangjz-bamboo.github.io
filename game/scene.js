// 《纸上田野：N = 1》 v2 — Main 3D Pop-up Papercraft World, Dynamic Weather, 5 Mechanisms, 12 Samples, 3D Drone & 60s Trailer
// Dual Mode in One Deterministic Codebase:
//   1. Interactive Game Mode (default /game/): 4 live weather/time states (auto/clear/rain/snow/night), 6 controls
//      (walk/click, Shift sprint, Space paper-hop jump, E pull-tab mechanisms, Q playable 3D quadcopter drone, wheel/drag zoom/orbit),
//      5 hands-on animated pop-up mechanisms, 12 collectible Field Sample stars, 6 living paper critter species, Paper HUD v2.
//   2. Scripted 60.0s Showcase Trailer Mode (?trailer=1): 1800 frames @ 30fps, H.cue choreography across 6 shots visibly
//      showcasing cloud shadows, sprint+jump scattering pigeons, Trophy Arch + 3D confetti, Shenzhen roof steam + crate dispatch,
//      slanted rain + low mist -> 12-point winter snowflakes, Starlight Night + 18 lamps + fireflies + Camp beacon ceremony,
//      golden dawn SYSU canal ducks/boat/calico cat + HLM alignment, and Zhouyi hexagram + 3D Paper Drone ascent to 55.5s panorama!

import * as THREE from './vendor/three.module.min.js';
import * as P2 from './lib/paperkit-2d.js';
import { makeCard, layeredCard, clusterLayout } from './lib/paperkit-3d.js';
import { createLife } from './lib/paper-life.js';
import { smootherstep, polarCameraPos, checkContinuity } from './lib/paper-motion.js';
import { FLAP } from './lib/paper-sound.js';
import { renderScoreOffline } from './lib/paper-music.js';
import { createHarness } from './harness.js';

import { C, WORLD_MOODS, CHAPTERS, SAMPLE_SPOTS, FIELD_SCORE } from './palette.js';
import { createHeroDoll } from './hero.js';
import {
  starPoints,
  buildWuhanHall,
  buildChartFanBoard,
  makeClubNoticeBoard,
  makePlatanusTree,
  buildCampusTeaKiosk,
  buildCampusArchway,
  buildSawtoothFactory,
  buildConveyorCatwalk,
  makeWorkflowStand,
  makeKraftCrateStack,
  buildCampGatehouse,
  buildBarrierCard,
  makePoplarTree,
  buildCampLantern,
  buildSysuArcade,
  buildLingnanBridge,
  makeHlmScreenLayers,
  makeKapokTree,
  makePalmTree,
  buildLookoutDeck,
  buildChinaMapTable,
  buildZhouyiPavilion,
  buildAgentBlackboard,
  buildPaperDrone,
  buildTrophyMechanism,
  buildDispatchMechanism,
  buildCampBeaconMechanism,
  buildHlmAlignMechanism,
  buildHexagramMechanism,
  buildSampleStar,
  makeChapterBanner,
  makeBushLayers,
  makeHillSail,
  PROPS,
} from './pieces.js';
import { initInteractiveHud } from './hud.js';

// ---- 1. Mode Switches & Harness Configuration ----------------------------------------------------------------------
const Q = new URLSearchParams(location.search);
const IS_TRAILER = Q.has('trailer') || Q.has('film') || Q.has('timeline');
const IS_CAPTURE = Q.has('capture');
const IS_STILL = Q.has('still');
const IS_TEST = Q.has('test');
const SHOW_HUD = !IS_TRAILER && !IS_CAPTURE && !IS_STILL && !IS_TEST;
const FORCED_WEATHER = Q.get('weather'); // optional ?weather=clear|rain|snow|night for deterministic weather stills

const HERO_START = IS_TRAILER ? [-30.2, 9.8] : [-24.4, 8.2];
const flapVoicing = { ...FLAP, lpHz: 1520, gain: 0.12 };

const H = createHarness({
  stock: C.stock,
  ground: C.ground,
  bounds: { x0: -78, x1: 78, z0: -60, z1: 46 },
  heroHeight: 3.6,
  view: {
    pitch: 47,
    dist: 65,
    fov: 27,
    target: [-16.5, 1.6, 2.2],
    follow: [-4.2, -6.4],
  },
  testView: { dist: 36, target: [2.5, 1.6, -5.5] },
  focus: IS_TEST ? [2.5, 1.8, -5.2] : [-17.5, 1.8, 2.8],
  subject: HERO_START,
  walkArea: { x0: -38, x1: 38, z0: -14, z1: 16 },
  play: true,
  autoOpen: false,
  roam: true,
  crossTurn: IS_TRAILER ? 36 : 26,
  flapVoicing,
  moods: WORLD_MOODS,
  light: {
    key: '#fff0d4',
    keyIntensity: 3.08,
    keyDir: [-0.82, 0.92, 0.56],
    fill: '#eddcc8',
    fillIntensity: 0.82,
    sky: '#fff2dc',
    ground: '#ad997d',
    skyIntensity: 0.42,
    leak: '#985d34',
    shadowExtent: 56,
    distance: 115,
    softness: 0.25,
    maxPenumbra: 1.25,
  },
  lens: {
    focusBand: 0.31,
    ramp: 0.30,
    maxBlur: 15,
    greenDesat: 0.14,
    exposure: 0.83,
    contrast: 1.17,
    saturation: 0.97,
    haze: '#dac49b',
    hazeStart: 42,
    hazeEnd: 115,
    hazeAmount: 0.25,
    aoTint: '#593418',
    shadowTint: '#3b2210',
    vignette: 0.035,
  },
});

const { walk, flags } = H;
let RES = 1;
const popup = (pts, paint, o = {}) => H.popup(pts, paint, { res: RES, ...o });

// Offline 60.0s score renderer for `capture.py --audio`
H.setMusicRenderer((sec, sr, from) => renderScoreOffline(FIELD_SCORE, sec, { sampleRate: sr, from }));

// ---- 2. Leading Lines & Printed Field-Notebook Ground --------------------------------------------------------------
const SURVEY_WAYPOINTS = [
  [-31.0, 11.2],
  [-25.2, 8.8],
  [-21.8, 0.15],
  [-16.0, 0.15],
  [-9.8, 0.15],
  [-6.8, 10.6],
  [0.0, 10.6],
  [7.4, 9.2],
  [7.3, 2.2],
  [11.45, 1.8], // Lingnan canal bridge crossing
  [15.8, 1.4],
  [21.2, 5.2],
  [26.2, 9.4],
  [30.6, 9.8],  // Foot of Station 5 lookout stairs
  [31.5, 4.0],  // Top of Coordinate Lookout Deck
];

const surveySpine = P2.pathLine([
  [-46, 14.5],
  ...SURVEY_WAYPOINTS.slice(0, -1),
  [35.5, 8.2],
  [46, 11.5],
]);

const factoryPlazaBranch = P2.pathLine([
  [-23.2, 2.4],
  [-16.0, 4.4],
  [-8.6, 3.2],
]);

// SYSU Kangle / Pearl-River Lotus Canal curve (bends twice across the right half of the sheet)
const canalX = (z) => 11.2 + z * 0.11 + Math.sin(z * 0.14 + 0.6) * 2.1 + Math.sin(z * 0.25 + 2.0) * 1.3;
const canalDist = (x, z) => {
  let d = 1e9;
  for (let s = -6; s <= 6; s += 0.3) d = Math.min(d, Math.hypot(x - canalX(z + s), s));
  return d;
};

let inCanalWater = () => false;

H.printGround(({ g, ppu, X, Z, rnd, washes, torn, band, bandOf, line, drifts, water }) => {
  washes([C.washCool, C.washCool, C.washWarm, C.washWarm, C.washTerra, C.washJade]);

  const plazas = [
    { cx: -32.0, cz: 7.5, rx: 9.0, rz: 6.0, rot: -0.15, col: P2.rgba(C.washTerra, 0.62) },
    { cx: -16.0, cz: -3.2, rx: 9.4, rz: 6.2, rot: 0.08, col: P2.rgba('#c3cbd0', 0.66) },
    { cx: 0.0, cz: 7.2, rx: 8.4, rz: 5.6, rot: 0.02, col: P2.rgba('#cfc8b4', 0.68) },
    { cx: 17.5, cz: -3.5, rx: 8.8, rz: 6.0, rot: -0.12, col: P2.rgba(C.washTerra, 0.58) },
    { cx: 31.2, cz: 4.5, rx: 8.8, rz: 6.4, rot: 0.14, col: P2.rgba(C.washJade, 0.64) },
  ];
  for (const pl of plazas) {
    const pts = Array.from({ length: 28 }, (_, i) => {
      const a = (i / 28) * Math.PI * 2;
      const wob = 1 + 0.08 * Math.sin(a * 3 + pl.cx) + 0.05 * Math.cos(a * 5);
      const u = Math.cos(a) * pl.rx * wob;
      const v = Math.sin(a) * pl.rz * wob;
      return [
        pl.cx + u * Math.cos(pl.rot) - v * Math.sin(pl.rot),
        pl.cz + u * Math.sin(pl.rot) + v * Math.cos(pl.rot),
      ];
    });
    torn(pts, pl.col);
  }

  // Editorial survey contour arcs & coordinate graticule ticks
  g.save();
  g.strokeStyle = P2.rgba(C.inkSoft, 0.11);
  g.lineWidth = 0.07 * ppu;
  g.setLineDash([0.55 * ppu, 0.45 * ppu]);
  for (const [cx, cz, r0] of [[-32, 7.5, 11.5], [0, 7.2, 11.2], [31, 4.5, 11.8]]) {
    g.beginPath();
    g.ellipse(X(cx), Z(cz), r0 * ppu, r0 * 0.68 * ppu, 0.12, 0, Math.PI * 2);
    g.stroke();
  }
  g.setLineDash([]);
  g.strokeStyle = P2.rgba(C.inkSoft, 0.14);
  g.lineWidth = 0.05 * ppu;
  for (let gx = -48; gx <= 48; gx += 12) {
    for (let gz = -36; gz <= 24; gz += 12) {
      const px = X(gx), pz = Z(gz), s = 0.35 * ppu;
      g.beginPath();
      g.moveTo(px - s, pz); g.lineTo(px + s, pz);
      g.moveTo(px, pz - s); g.lineTo(px, pz + s);
      g.stroke();
    }
  }
  g.restore();

  // SYSU / Pearl-River Lotus Canal
  const canalPoly = band(canalX, (z) => 2.08 + Math.sin(z * 0.33) * 0.18);
  const canalRimPoly = band(canalX, (z) => 2.52 + Math.sin(z * 0.33 + 0.5) * 0.16);
  const canalDeepPoly = band(canalX, () => 1.08);
  inCanalWater = water(canalPoly, {
    colors: [C.canal, C.canalDeep],
    rim: C.canalRim,
    rimPts: canalRimPoly,
    deepPts: canalDeepPoly,
    edge: 'torn',
    marks: 'ripples',
    markColor: P2.rgba(C.creamCore, 0.72),
    flow: 1.45,
    density: 0.92,
  });

  // Printed lotus pads & pink blossoms clustered along the canal banks
  for (let k = 0; k < 26; k++) {
    const lz = -22 + rnd() * 44;
    if (Math.abs(lz - 1.8) < 3.2) continue;
    const lx = canalX(lz) + (rnd() < 0.5 ? -1 : 1) * (0.65 + rnd() * 0.95);
    const rr = (0.34 + rnd() * 0.22) * ppu;
    const ang = rnd() * Math.PI * 2;
    g.fillStyle = C.lotusLeaf;
    g.beginPath();
    g.moveTo(X(lx), Z(lz));
    g.arc(X(lx), Z(lz), rr, ang, ang + 5.65);
    g.closePath();
    g.fill();
    if (k % 3 === 0) {
      g.fillStyle = C.lotusPink;
      g.beginPath();
      g.arc(X(lx) + rr * 0.32, Z(lz) - rr * 0.18, rr * 0.32, 0, Math.PI * 2);
      g.fill();
    }
  }

  // Twice-bent Survey Coordinate Path
  line(surveySpine.pts, 3.05, P2.rgba(C.pathEdge, 0.34));
  torn(bandOf(surveySpine.pts, (u) => 1.28 + Math.sin(u * 19) * 0.12), C.path);
  line(surveySpine.pts, 0.68, P2.rgba(C.pathCore, 0.52));
  torn(bandOf(factoryPlazaBranch.pts, 0.95), C.path);

  for (let i = 0; i < surveySpine.pts.length; i += 2) {
    const [px, pz] = surveySpine.pts[i];
    if (canalDist(px, pz) < 2.2) continue;
    for (let q = 0; q < 4; q++) {
      const gx = px + (rnd() - 0.5) * 1.9;
      const gz = pz + (rnd() - 0.5) * 1.9;
      const gr = (0.045 + rnd() * 0.055) * ppu;
      g.fillStyle = rnd() < 0.58 ? P2.rgba(C.stoneDark, 0.48) : P2.rgba(C.creamCore, 0.68);
      g.beginPath();
      g.ellipse(X(gx), Z(gz), gr * 1.3, gr, rnd() * 3, 0, Math.PI * 2);
      g.fill();
    }
  }

  drifts((x, y) => {
    if (rnd() < 0.78) {
      g.strokeStyle = P2.rgba(rnd() < 0.5 ? C.platanusA : C.bushB, 0.68);
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (rnd() - 0.5) * 2.8, y - 4.5 - rnd() * 4.5);
      g.stroke();
    } else {
      g.fillStyle = rnd() < 0.55 ? C.creamCore : C.terracottaLight;
      for (let q = 0; q < 5; q++) {
        const t = (q / 5) * Math.PI * 2;
        g.beginPath();
        g.arc(x + Math.cos(t) * 2.0, y + Math.sin(t) * 2.0, 1.4, 0, Math.PI * 2);
        g.fill();
      }
    }
  }, { n: 8800 });
}, { ppu: 20, seed: 37 });

// ---- 3. Scene Registries for Choreography, Weather, Mechanisms, Samples, Drone & HUD -------------------------------
const LIFE = {
  factoryExhausts: [],
  morningChimneys: [],
  zhouyiCensers: [],
  flowers: [],
  fireflyAnchors: [],
  creatures: [], // { node, opts }
};
const stationGroups = [[], [], [], [], []];
const stationBanners = [[], [], [], [], []];
const fillHinges = [];
const mechanisms = []; // [{ idx, pos: [x, y, z], node, hinge, repeatable }]
const sampleNodes = []; // [{ spot, root }]

let heroHinge = null;
let hlmLayerHinges = [];
let droneGroup = null;
let catwalkNode = null;
let worldIsOpen = false;

const keepOut = [];
const mark = (x, z, r) => keepOut.push([x, z, r]);
const free = (x, z, m = 0) =>
  canalDist(x, z) > 2.7 + m &&
  surveySpine.dist(x, z) > 1.65 + m &&
  factoryPlazaBranch.dist(x, z) > 1.35 + m &&
  keepOut.every(([hx, hz, r]) => Math.hypot(x - hx, z - hz) > r + m);

function registerPiece(h, stationIdx = -1, isBanner = false) {
  if (!h) return h;
  if (isBanner && stationIdx >= 0) stationBanners[stationIdx].push(h);
  else if (stationIdx >= 0) stationGroups[stationIdx].push(h);
  else fillHinges.push(h);
  return h;
}

function bushPopup(rnd, x, z, { scale = 1, yaw = null, station = -1 } = {}) {
  const b = makeBushLayers(rnd);
  const node = layeredCard(b.layers, H.cardOpts(x, z, scale, null, RES));
  return registerPiece(
    popup(null, null, { node, height: b.h, x, z, yaw, scale, sway: 0.55 }),
    station,
  );
}

function hillStack(rnd, x, z, { w = 9.5, h = 5.4, n = 3, col = C.hillA, yaw = 0 } = {}) {
  const layers = Array.from({ length: n }, (_, i) => {
    const tone = P2.shade(col, -0.14 + i * 0.12);
    const [pts, paint] = makeHillSail(rnd, w * (1 - i * 0.1), h * (1 - i * 0.2), tone);
    return { pts, paint, d: i * 0.72, dx: (i - 1) * 0.45, yaw: (i - 1) * 0.06 };
  });
  const handles = H.stack(x, z, layers, { yaw, solid: w * 0.35, res: RES });
  handles.forEach((hh) => fillHinges.push(hh));
  mark(x, z, w * 0.45);
  return handles;
}

// ---- 4. ?test Branch: Single-View Material, Cut-Edge, Shadow & Hero Zero-Clip Proof --------------------------------
if (flags.TEST) {
  const rndT = P2.rng(77);
  const doll = createHeroDoll(H);
  heroHinge = popup(null, null, { node: doll, height: 3.1, x: 1.5, z: -3.5, sway: 0.15, scale: 1.18 });
  H.setHero(heroHinge, { stride: doll.userData.stride, step: 1.18 });

  const sysuTest = popup(null, null, {
    node: buildSysuArcade({ paper: H.paper, seed: 401, print: H.cardOpts(6.8, -9.5) }),
    height: 6.4,
    x: 6.8,
    z: -9.5,
    yaw: -0.28,
  });
  H.glowing(sysuTest.group);

  popup(...makeKapokTree(rndT), { x: -3.4, z: -7.5, cross: true, sway: 0.7 });
  popup(null, null, {
    node: buildTrophyMechanism({ paper: H.paper, seed: 710, print: H.cardOpts(-1.8, -3.2) }),
    height: 3.2,
    x: -1.8,
    z: -3.2,
    yaw: 0.22,
  });
  bushPopup(rndT, 5.8, -4.0);
  H.cue(0, () => H.setOpen(true));
} else {
  buildBiographicalWorld();
}

// ---- 5. Full 5-Station Biographical Pop-up World v2 ----------------------------------------------------------------
function buildBiographicalWorld() {
  let rnd = P2.rng(108);

  // ==== Hero Puppet ("京竺") + Airborne Paper Contact-Shadow Disc ====
  const doll = createHeroDoll(H);
  heroHinge = popup(null, null, {
    node: doll,
    height: 3.1,
    x: HERO_START[0],
    z: HERO_START[1],
    sway: 0.15,
    scale: 1.18,
  });
  heroHinge.group.rotation.y = 1.15;
  H.setHero(heroHinge, {
    stride: doll.userData.stride,
    step: 1.18,
    surface: (x, z, s) => {
      if (s && s.y > 0.15) return 'wood';
      if (canalDist(x, z) < 3.2) return 'water';
      return surveySpine.dist(x, z) < 1.55 ? 'path' : 'grass';
    },
  });

  // Die-cut paper contact shadow disc beneath hero during Paper Hop jumps
  const jumpShadowPts = P2.shape.ngon(12, 0.62).map(([x, y]) => [x, y + 0.62]);
  const jumpShadowMesh = makeCard(jumpShadowPts, {
    paper: H.paper,
    seed: 499,
    thickness: 0.025,
    edgeWidth: 0.02,
    pxPerUnit: 48,
    effects: 0,
    folds: [],
    paint: (P) => { P.fill('#6e4e35'); P.felt(0.35); },
  });
  jumpShadowMesh.rotation.x = -Math.PI / 2;
  jumpShadowMesh.visible = false;
  jumpShadowMesh.name = 'life';
  H.scene.add(jumpShadowMesh);

  let campBeatCallback = null;

  // ==== STATION 1 — 武汉 · 湖北大学 (-32, 9) ====
  {
    const hx = -32.6, hz = 5.6;
    const hallNode = buildWuhanHall({ paper: H.paper, seed: 101, print: H.cardOpts(hx, hz) });
    const hall = registerPiece(
      popup(null, null, { node: hallNode, height: 6.1, x: hx, z: hz, yaw: 0.24, solid: 3.4 }),
      0,
    );
    H.glowing(hall.group);
    H.lamp(hx + 0.8, 2.5, hz + 2.6, 0.95, 11);
    mark(hx, hz, 4.5);
    H.spots.wuhan = [hx + 2.6, hz + 3.2];

    // Wuhan Campus Tea & Book Kiosk with warm glowing service window & smoking morning chimney!
    const kx = -36.6, kz = 8.4;
    const kioskNode = buildCampusTeaKiosk({ paper: H.paper, seed: 140, print: H.cardOpts(kx, kz) });
    const kiosk = registerPiece(
      popup(null, null, { node: kioskNode, height: 3.2, x: kx, z: kz, yaw: 0.32, solid: 1.5 }),
      0,
    );
    H.glowing(kiosk.group);
    H.lamp(kx + 0.6, 1.9, kz + 1.4, 0.85, 9);
    if (kioskNode.userData.chimneyTop) LIFE.morningChimneys.push(kioskNode.userData.chimneyTop);
    mark(kx, kz, 2.3);

    // Wuhan Stone & Jade Campus Gateway Archway
    const ax = -22.2, az = 12.2;
    registerPiece(popup(null, null, {
      node: buildCampusArchway({ paper: H.paper, seed: 155, print: H.cardOpts(ax, az) }),
      height: 3.9, x: ax, z: az, yaw: -0.26, solid: 1.6,
    }), 0);
    mark(ax, az, 2.4);

    // Hands-On Mechanism 01: Marketing Challenge Pull-Tab Podium -> 3 Rising Bars + Golden 1st-Prize Trophy Arch!
    const m1x = CHAPTERS[0].mechPos[0], m1z = CHAPTERS[0].mechPos[1];
    const m1Node = buildTrophyMechanism({ paper: H.paper, seed: 710, print: H.cardOpts(m1x, m1z) });
    const m1Hinge = registerPiece(
      popup(null, null, { node: m1Node, height: 3.6, x: m1x, z: m1z, yaw: -0.14, solid: 1.15 }),
      0,
    );
    H.glowing(m1Hinge.group);
    mechanisms.push({ idx: 0, pos: [m1x, 1.8, m1z], node: m1Node, hinge: m1Hinge, repeatable: false });
    mark(m1x, m1z, 2.1);

    // Flanking marketing challenge fanCard display boards
    registerPiece(popup(null, null, {
      node: buildChartFanBoard({ paper: H.paper, seed: 115, variant: 0, print: H.cardOpts(-29.4, 7.2) }),
      height: 3.0, x: -29.4, z: 7.2, yaw: 0.12, scale: 0.92, solid: 1.1,
    }), 0);
    registerPiece(popup(null, null, {
      node: buildChartFanBoard({ paper: H.paper, seed: 119, variant: 1, print: H.cardOpts(-23.6, 5.8) }),
      height: 2.8, x: -23.6, z: 5.8, yaw: -0.28, scale: 0.9, solid: 1.0,
    }), 0);
    mark(-29.4, 7.2, 1.8);
    mark(-23.6, 5.8, 1.8);

    // "爱知行动社" five-star campus bulletin board
    registerPiece(popup(...makeClubNoticeBoard(), {
      x: -35.8, z: 11.8, yaw: 0.34, cross: 'half-front', second: { ymax: 1.0 }, solid: 1.1,
    }), 0);
    mark(-35.8, 11.8, 1.9);

    // Campus benches, bicycles & streetlamp
    registerPiece(popup(...PROPS.bench(), { x: -30.6, z: 13.4, yaw: 0.12, solid: 0.9 }), 0);
    registerPiece(popup(...PROPS.bicycle(), { x: -33.6, z: 13.0, yaw: 0.28, solid: 0.8 }), 0);
    registerPiece(popup(...PROPS.bicycle(), { x: -26.2, z: 13.2, yaw: -0.22, scale: 0.92, solid: 0.75 }), 0);
    registerPiece(popup(...PROPS.lamp(), { x: -24.4, z: 11.4, scale: 1.1, cross: true, solid: 0.35 }), 0);
    H.lamp(-24.4, 3.1, 11.4, 0.8, 10);
    mark(-30.6, 13.4, 1.6);
    mark(-33.6, 13.0, 1.5);
    mark(-26.2, 13.2, 1.4);
    mark(-24.4, 11.4, 1.0);

    // 4 Pecking Campus White Pigeons in Wuhan plaza (scatter when Jingzhu sprints & jumps past!)
    for (const [px, pz] of [[-28.4, 9.4], [-27.2, 10.1], [-26.1, 9.1], [-27.8, 10.9]]) {
      const [pts, paint] = PROPS.pigeon();
      const ph = popup(pts, paint, { x: px, z: pz, scale: 0.94 });
      stationGroups[0].push(ph);
      LIFE.creatures.push({
        node: ph.group,
        opts: { behaviour: 'peck', roam: 0.95, speed: 0.85, run: 5.2, scatter: 1.55 },
      });
    }

    // Platanus sycamore avenue
    for (const [tx, tz, sc] of [[-38.2, 4.8, 1.04], [-27.6, 3.8, 0.96], [-37.2, 14.6, 0.92], [-28.2, 14.8, 0.96]]) {
      registerPiece(popup(...makePlatanusTree(rnd), { x: tx, z: tz, scale: sc, cross: true, sway: 0.75, solid: 0.9 }), 0);
      mark(tx, tz, 2.3);
    }
    LIFE.fireflyAnchors.push([-30.0, 11.5], [-26.0, 10.0]);

    registerPiece(popup(...makeChapterBanner(0), {
      x: CHAPTERS[0].bannerPos[0], z: CHAPTERS[0].bannerPos[1], yaw: -0.12,
    }), 0, true);
    mark(CHAPTERS[0].bannerPos[0], CHAPTERS[0].bannerPos[1], 1.2);
  }

  // ==== STATION 2 — 深圳 · 富士康 (-16, -5) ====
  {
    const fx = -16.0, fz = -5.8;
    const facNode = buildSawtoothFactory({ paper: H.paper, seed: 201, print: H.cardOpts(fx, fz) });
    const fac = registerPiece(
      popup(null, null, { node: facNode, height: 5.0, x: fx, z: fz, yaw: 0.04, solid: 3.7 }),
      1,
    );
    H.glowing(fac.group);
    H.lamp(fx, 3.2, fz + 2.8, 0.95, 12);
    if (facNode.userData.exhaustTops) {
      LIFE.factoryExhausts.push(...facNode.userData.exhaustTops);
    }
    mark(fx, fz, 4.8);
    H.spots.shenzhen = [fx, -1.6];

    // Walkable Elevated Conveyor & Inspection Catwalk
    const cx = -16.0, cz = -0.35;
    catwalkNode = buildConveyorCatwalk({ paper: H.paper, seed: 220, print: H.cardOpts(cx, cz) });
    registerPiece(
      popup(null, null, { node: catwalkNode, height: 1.4, x: cx, z: cz, yaw: 0, level: true, self: true }),
      1,
    );
    walk.add(catwalkNode);
    H.spots.catwalk = [cx, cz];
    mark(cx, cz, 3.6);
    mark(cx - 4.6, cz, 2.6);
    mark(cx + 4.6, cz, 2.6);

    // Hands-On Mechanism 02: Conveyor Dispatch Console & Lever right behind the catwalk belt!
    const m2x = -15.6, m2z = -2.05;
    const m2Node = buildDispatchMechanism({ paper: H.paper, seed: 730, print: H.cardOpts(m2x, m2z) });
    const m2Hinge = registerPiece(
      popup(null, null, { node: m2Node, height: 3.4, x: m2x, z: m2z, yaw: 0.02, solid: 0.8 }),
      1,
    );
    // Elevate slightly so console stands proudly behind the elevated conveyor rollers
    m2Hinge.group.position.y = 0.72;
    H.glowing(m2Hinge.group);
    H.lamp(m2x, 2.7, m2z + 0.8, 0.85, 10);
    mechanisms.push({ idx: 1, pos: [m2x, 2.2, m2z], node: m2Node, hinge: m2Hinge, repeatable: false });
    mark(m2x, m2z, 1.5);

    // Order -> Sample -> Mass-production ("订单 → 样品 → 量产") three-card display
    for (let i = 0; i < 3; i++) {
      const wx = -19.2 + i * 3.1;
      const wz = 2.6 + (i % 2) * 0.45;
      registerPiece(popup(...makeWorkflowStand(i), {
        x: wx, z: wz, yaw: (i - 1) * -0.16, scale: 0.94, solid: 0.8,
      }), 1);
      mark(wx, wz, 1.5);
    }

    // Hydraulic Pallet Jack & Stacked Corrugated Kraft Cartons
    registerPiece(popup(...PROPS.palletJack(), { x: -21.4, z: 3.2, yaw: 0.24, solid: 0.9 }), 1);
    mark(-21.4, 3.2, 1.6);
    for (const [px, pz, yw] of [[-22.4, -4.4, 0.22], [-9.4, -4.2, -0.25], [-11.8, 5.4, -0.18]]) {
      registerPiece(popup(...makeKraftCrateStack(rnd), { x: px, z: pz, yaw: yw, solid: 1.1 }), 1);
      mark(px, pz, 1.8);
    }

    registerPiece(popup(...makeChapterBanner(1), {
      x: CHAPTERS[1].bannerPos[0], z: CHAPTERS[1].bannerPos[1], yaw: -0.18,
    }), 1, true);
    mark(CHAPTERS[1].bannerPos[0], CHAPTERS[1].bannerPos[1], 1.2);
  }

  // ==== STATION 3 — 军营 (0, 8) — ZERO unit numbers anywhere! ====
  {
    const gx = 0.0, gz = 5.2;
    const gateNode = buildCampGatehouse({ paper: H.paper, seed: 301, print: H.cardOpts(gx, gz) });
    const gate = registerPiece(
      popup(null, null, { node: gateNode, height: 6.2, x: gx, z: gz, yaw: 0.0, solid: 2.5 }),
      2,
    );
    H.glowing(gate.group);
    H.lamp(gx, 4.5, gz + 1.8, 1.45, 15);
    H.lamp(gx - 2.4, 2.2, gz + 2.4, 0.95, 10);
    H.lamp(gx + 2.4, 2.2, gz + 2.4, 0.95, 10);
    if (gateNode.userData.chimneyTop) LIFE.morningChimneys.push(gateNode.userData.chimneyTop);
    mark(gx, gz, 4.2);
    H.spots.camp = [gx, gz + 3.4];

    // 4 Symmetrical Perimeter Ceremonial Camp Paper Lanterns (unfold & ignite sequentially in Mechanism 03!)
    const campLanternNodes = [];
    for (const [li, lx, lz] of [[0, -3.7, 7.3], [1, 3.7, 7.3], [2, -3.7, 9.9], [3, 3.7, 9.9]]) {
      const lNode = buildCampLantern({ paper: H.paper, seed: 745 + li * 7, print: H.cardOpts(lx, lz) });
      const lHinge = registerPiece(
        popup(null, null, { node: lNode, height: 3.7, x: lx, z: lz, yaw: 0, solid: 0.42 }),
        2,
      );
      H.glowing(lHinge.group);
      H.lamp(lx, 3.1, lz, 1.05, 11);
      campLanternNodes.push(lNode);
      mark(lx, lz, 1.15);
    }

    // Hands-On Mechanism 03: Sentinel Beacon Ceremony Pedestal
    const m3x = 1.75, m3z = 8.4;
    const m3Node = buildCampBeaconMechanism({
      paper: H.paper,
      seed: 760,
      print: H.cardOpts(m3x, m3z),
      lanterns: campLanternNodes,
      gateNode,
      onBeat: (beatIdx) => {
        campBeatCallback?.(beatIdx);
      },
    });
    const m3Hinge = registerPiece(
      popup(null, null, { node: m3Node, height: 2.0, x: m3x, z: m3z, yaw: -0.1, solid: 0.65 }),
      2,
    );
    H.glowing(m3Hinge.group);
    mechanisms.push({ idx: 2, pos: [m3x, 1.6, m3z], node: m3Node, hinge: m3Hinge, repeatable: false });
    mark(m3x, m3z, 1.35);

    // Symmetrical red-and-cream barrier stands
    for (const [bx, bz, yw] of [[-5.0, 8.4, 0.18], [5.0, 8.4, -0.18]]) {
      registerPiece(popup(null, null, {
        node: buildBarrierCard({ paper: H.paper, seed: 320 + Math.round(bx), print: H.cardOpts(bx, bz) }),
        height: 1.2, x: bx, z: bz, yaw: yw, solid: 0.75,
      }), 2);
      mark(bx, bz, 1.6);
    }

    // Disciplined symmetrical rows of upright Lombardy poplars
    for (const [px, pz, sc] of [
      [-5.6, 3.8, 1.04], [-5.8, 6.8, 0.98], [-5.8, 14.2, 0.94],
      [5.6, 3.8, 1.04], [5.8, 6.8, 0.98], [5.8, 14.2, 0.94],
    ]) {
      registerPiece(popup(...makePoplarTree(rnd), { x: px, z: pz, scale: sc, cross: true, sway: 0.42, solid: 0.75 }), 2);
      mark(px, pz, 1.9);
    }
    LIFE.fireflyAnchors.push([-3.2, 11.8], [3.2, 11.8], [0, 12.6]);

    registerPiece(popup(...makeChapterBanner(2), {
      x: CHAPTERS[2].bannerPos[0], z: CHAPTERS[2].bannerPos[1], yaw: -0.14,
    }), 2, true);
    mark(CHAPTERS[2].bannerPos[0], CHAPTERS[2].bannerPos[1], 1.2);
  }

  // ==== STATION 4 — 广州 · 中山大学 (16, -5) & Open Walkable Lingnan Canal Bridge ====
  {
    const bz = 1.8;
    const bx = canalX(bz);
    const yawB = 1.44;
    const bridgeNode = buildLingnanBridge({
      span: 8.6,
      width: 3.2,
      paper: H.paper,
      seed: 430,
      print: H.cardOpts(bx, bz),
    });
    registerPiece(
      popup(null, null, { node: bridgeNode, height: 3.4, x: bx, z: bz, yaw: yawB, self: true, level: true }),
      3,
    );
    walk.add(bridgeNode);
    mark(bx, bz, 5.2);
    H.spots.bridge = [bx, bz];

    // Bridge entrance lanterns on both banks
    for (const [lx, lz] of [[7.6, 3.8], [15.1, -0.2]]) {
      registerPiece(popup(...PROPS.lamp(), { x: lx, z: lz, scale: 1.08, cross: true, solid: 0.35 }), 3);
      H.lamp(lx, 3.1, lz, 0.95, 11);
      mark(lx, lz, 1.1);
    }

    // Water blocks walking everywhere except on the built bridge deck!
    walk.block((x, z) => inCanalWater(x, z) || canalDist(x, z) < 1.92);

    // Floating Paper White Ducks (3) + Folded Origami Paper Boat (1) gliding on the Kangle Lotus Canal!
    const canalFloats = [
      { z: -5.4, dx: -0.15, maker: PROPS.paperDuck, roam: 0.28, speed: 0.20, scale: 0.96 },
      { z: -3.2, dx: 0.20, maker: PROPS.paperDuck, roam: 0.26, speed: 0.22, scale: 0.88 },
      { z: 6.2, dx: -0.10, maker: PROPS.paperDuck, roam: 0.28, speed: 0.19, scale: 0.94 },
      { z: 8.8, dx: 0.12, maker: PROPS.paperBoat, roam: 0.32, speed: 0.16, scale: 0.95 },
    ];
    for (const cf of canalFloats) {
      const fx = canalX(cf.z) + cf.dx;
      const [pts, paint] = cf.maker();
      const fh = popup(pts, paint, { x: fx, z: cf.z, scale: cf.scale });
      stationGroups[3].push(fh);
      LIFE.creatures.push({
        node: fh.group,
        opts: { behaviour: 'float', home: [fx, cf.z], roam: cf.roam, speed: cf.speed },
      });
    }

    // Canal bank stepping stones & standing 3D cut-paper lotus clusters
    registerPiece(popup(...PROPS.steppingStones(), { x: 8.8, z: 6.2, yaw: 0.15 }), 3);
    mark(8.8, 6.2, 1.2);
    for (const [lz, side] of [[-7.2, -1], [-2.2, 1], [5.2, -1], [8.4, 1]]) {
      const lx = canalX(lz) + side * 2.55;
      registerPiece(popup(...PROPS.lotusStand(), { x: lx, z: lz, scale: 0.92, sway: 0.65 }), 3);
      mark(lx, lz, 1.1);
    }
    LIFE.fireflyAnchors.push(
      [canalX(-6.0), -6.0],
      [canalX(-2.5), -2.5],
      [canalX(5.5), 5.5],
      [canalX(9.0), 9.0],
      [canalX(12.0), 12.0],
    );

    // SYSU Kangle Red-Brick & Jade-Roof Arcade Hall
    const sx = 17.8, sz = -5.8;
    const sysuNode = buildSysuArcade({ paper: H.paper, seed: 401, print: H.cardOpts(sx, sz) });
    const sysu = registerPiece(
      popup(null, null, { node: sysuNode, height: 6.45, x: sx, z: sz, yaw: -0.18, solid: 3.5 }),
      3,
    );
    H.glowing(sysu.group);
    H.lamp(sx - 0.8, 2.5, sz + 2.8, 1.0, 12);
    mark(sx, sz, 4.7);
    H.spots.sysu = [17.2, -2.0];

    // Three-Colour Calico Campus Cat ("三花校猫") wandering/napping near SYSU Red-Brick Arcade!
    {
      const [pts, paint] = PROPS.calicoCat();
      const catH = popup(pts, paint, { x: 17.0, z: -0.9 });
      stationGroups[3].push(catH);
      LIFE.creatures.push({
        node: catH.group,
        opts: { behaviour: 'pet', roam: 1.05, speed: 0.45 },
      });
    }

    // 3-Layer H.stack HLM Multilevel Scatter & Regression Screens (initially offset; aligned by Mechanism 04!)
    hlmLayerHinges = H.stack(23.6, -2.8, makeHlmScreenLayers(), { yaw: -0.24, solid: 1.5 });
    hlmLayerHinges.forEach((hh) => registerPiece(hh, 3));
    mark(23.6, -2.8, 2.8);

    // Hands-On Mechanism 04: HLM Multilevel Regression Slide-Aligner
    const m4x = 21.4, m4z = -0.85;
    const m4Node = buildHlmAlignMechanism({
      paper: H.paper,
      seed: 775,
      print: H.cardOpts(m4x, m4z),
      hlmHinges: hlmLayerHinges,
    });
    const m4Hinge = registerPiece(
      popup(null, null, { node: m4Node, height: 3.5, x: m4x, z: m4z, yaw: -0.24, solid: 0.75 }),
      3,
    );
    H.glowing(m4Hinge.group);
    mechanisms.push({ idx: 3, pos: [22.6, 2.1, -2.0], node: m4Node, hinge: m4Hinge, repeatable: false });
    mark(m4x, m4z, 1.5);

    // Survey questionnaire desk, book cart & garden stone stools
    registerPiece(popup(...PROPS.surveyDesk(), { x: 15.8, z: 4.2, yaw: 0.16, solid: 1.2 }), 3);
    registerPiece(popup(...PROPS.bookCart(), { x: 15.2, z: -1.8, yaw: 0.28, solid: 0.85 }), 3);
    registerPiece(popup(...PROPS.stoneStool(), { x: 18.6, z: 4.6, yaw: -0.2, solid: 0.55 }), 3);
    mark(15.8, 4.2, 2.0);
    mark(15.2, -1.8, 1.6);
    mark(18.6, 4.6, 1.3);

    // Lingnan Red-Flowered Kapok Trees & Canal Palms
    for (const [kx, kz, sc] of [[13.4, -6.8, 1.05], [22.8, -8.2, 0.98], [19.4, 8.2, 0.95]]) {
      registerPiece(popup(...makeKapokTree(rnd), { x: kx, z: kz, scale: sc, cross: true, sway: 0.72, solid: 0.9 }), 3);
      mark(kx, kz, 2.3);
    }
    for (const [px, pz, sc] of [[8.2, -3.6, 0.96], [15.0, 7.6, 0.92]]) {
      registerPiece(popup(...makePalmTree(rnd), { x: px, z: pz, scale: sc, cross: true, sway: 0.8, solid: 0.7 }), 3);
      mark(px, pz, 1.9);
    }
    for (const [rz, side] of [[-9.5, -1], [-4.8, 1], [6.8, -1], [11.2, 1]]) {
      const rx = canalX(rz) + side * 2.95;
      registerPiece(popup(...PROPS.reeds(rnd), { x: rx, z: rz, sway: 0.75 }), 3);
      mark(rx, rz, 1.3);
    }

    registerPiece(popup(...makeChapterBanner(3), {
      x: CHAPTERS[3].bannerPos[0], z: CHAPTERS[3].bannerPos[1], yaw: -0.2,
    }), 3, true);
    mark(CHAPTERS[3].bannerPos[0], CHAPTERS[3].bannerPos[1], 1.2);
  }

  // ==== STATION 5 — 田野与代码 (31, 6): Walkable Lookout Deck, China Map, Zhouyi Pavilion, Hexagram Mechanism & Drone ====
  {
    const dx = 31.2, dz = 6.2;
    const deckNode = buildLookoutDeck({ paper: H.paper, seed: 501, print: H.cardOpts(dx, dz) });
    registerPiece(
      popup(null, null, { node: deckNode, height: 1.8, x: dx, z: dz, yaw: -0.16, level: true }),
      4,
    );
    walk.add(deckNode);
    H.lamp(dx, 2.5, dz - 2.4, 0.9, 11);
    H.spots.making = [dx, dz - 1.5];
    H.spots.deck = [dx, dz - 2.0];
    mark(dx, dz - 2.0, 4.4);
    mark(dx - 0.5, dz + 2.6, 2.6);

    // China Sex-Ratio Dynamic Map Table
    registerPiece(popup(null, null, {
      node: buildChinaMapTable({ paper: H.paper, seed: 520, print: H.cardOpts(25.6, 4.4) }),
      height: 3.2, x: 25.6, z: 4.4, yaw: 0.24, solid: 1.4,
    }), 4);
    mark(25.6, 4.4, 2.3);

    // Octagonal Bronze-Jade Zhouyi Pavilion ("易象观") + curling spiral paper incense smoke!
    const px = 35.0, pz = -2.4;
    const pavNode = buildZhouyiPavilion({ paper: H.paper, seed: 540, print: H.cardOpts(px, pz) });
    const pav = registerPiece(
      popup(null, null, { node: pavNode, height: 4.9, x: px, z: pz, yaw: -0.22, solid: 2.2 }),
      4,
    );
    H.glowing(pav.group);
    H.lamp(px, 2.4, pz + 1.4, 1.05, 12);
    if (pavNode.userData.chimneyTop) LIFE.zhouyiCensers.push(pavNode.userData.chimneyTop);
    mark(px, pz, 3.2);

    // Hands-On Mechanism 05: Bronze Censer Pull-Ring & 3D Revolving 6-Line Hexagram Banner ("立体六爻卦旗")!
    const m5x = 33.8, m5z = 0.6;
    const m5Node = buildHexagramMechanism({ paper: H.paper, seed: 790, print: H.cardOpts(m5x, m5z) });
    const m5Hinge = registerPiece(
      popup(null, null, { node: m5Node, height: 3.8, x: m5x, z: m5z, yaw: -0.22, solid: 0.85 }),
      4,
    );
    H.glowing(m5Hinge.group);
    mechanisms.push({ idx: 4, pos: [m5x, 2.2, m5z], node: m5Node, hinge: m5Hinge, repeatable: true });
    mark(m5x, m5z, 1.7);

    // 3-Tier Multi-Agent Shared Blackboard & OCR Pipeline Stand
    registerPiece(popup(null, null, {
      node: buildAgentBlackboard({ paper: H.paper, seed: 560, print: H.cardOpts(28.0, -2.8) }),
      height: 3.0, x: 28.0, z: -2.8, yaw: 0.14, solid: 1.4,
    }), 4);
    mark(28.0, -2.8, 2.3);

    // Field Survey Theodolite Tripods
    registerPiece(popup(...PROPS.surveyTripod(), { x: 27.2, z: 7.4, yaw: 0.22, solid: 0.6 }), 4);
    registerPiece(popup(...PROPS.surveyTripod(), { x: 35.4, z: 5.0, yaw: -0.28, solid: 0.6 }), 4);
    mark(27.2, 7.4, 1.3);
    mark(35.4, 5.0, 1.3);

    // 3D Multi-Card Paper Quadcopter Drone (autonomous orbit + playable Q flight + Shot 6 dramatic launch!)
    droneGroup = buildPaperDrone(H, 580);
    droneGroup.position.set(dx + 0.5, 5.8, dz - 1.5);
    H.scene.add(droneGroup);

    registerPiece(popup(...makeChapterBanner(4), {
      x: CHAPTERS[4].bannerPos[0], z: CHAPTERS[4].bannerPos[1], yaw: 0.18,
    }), 4, true);
    mark(CHAPTERS[4].bannerPos[0], CHAPTERS[4].bannerPos[1], 1.2);
  }

  // ==== 12 Collectible 3D Slotted Folded-Paper Field Sample Stars ("田野样本 0/12") ====
  for (const spot of SAMPLE_SPOTS) {
    const surf = walk.surface(spot.x, spot.z);
    const baseY = surf && surf.y < 10 ? surf.y : 0;
    const starRoot = buildSampleStar({
      paper: H.paper,
      seed: 820 + spot.id * 13,
      baseY,
      hoverH: spot.h,
    });
    starRoot.position.set(spot.x, 0, spot.z);
    H.scene.add(starRoot);
    sampleNodes.push({ spot, root: starRoot });
  }

  // ==== Mid-ground & Far Backdrop Nested Hill Sail Stacks ====
  const hills = [
    [-35, -14, { w: 12.5, h: 6.2, n: 3, col: C.hillA, yaw: 0.14 }],
    [-16, -16.5, { w: 13.0, h: 6.6, n: 4, col: C.hillB, yaw: -0.06 }],
    [1, -14.5, { w: 12.0, h: 6.0, n: 3, col: C.hillWarm, yaw: 0.08 }],
    [18, -16.5, { w: 13.5, h: 6.8, n: 4, col: C.hillA, yaw: -0.12 }],
    [35, -13.5, { w: 12.0, h: 6.0, n: 3, col: C.hillB, yaw: -0.18 }],
    [-25, -26, { w: 16.5, h: 8.2, n: 3, col: C.hillB, yaw: 0.06 }],
    [4, -27, { w: 17.5, h: 8.6, n: 3, col: C.hillA, yaw: -0.04 }],
    [28, -25, { w: 16.0, h: 8.0, n: 3, col: C.hillB, yaw: -0.1 }],
  ];
  for (const [hx, hz, opts] of hills) {
    hillStack(rnd, hx, hz, opts);
  }

  // ==== Survey Coordinate Milestones + Perched Magpies (`perch`) + Shy Woodland Squirrels (`shy`) ====
  for (const [mi, mx, mz, yw] of [[0, -23.2, 4.6, -0.15], [1, -6.8, 5.2, 0.18], [2, 7.2, 5.2, -0.14], [3, 24.2, 6.8, 0.12]]) {
    if (free(mx, mz, 0.3)) {
      fillHinges.push(popup(...PROPS.milestone(rnd), { x: mx, z: mz, yaw: yw, solid: 0.45 }));
      mark(mx, mz, 1.1);
      // Perched auspicious paper magpie turning atop milestones 0 & 2!
      if (mi === 0 || mi === 2) {
        const [mPts, mPaint] = PROPS.magpie();
        const mh = popup(mPts, mPaint, { x: mx, z: mz + 0.06, scale: 0.78 });
        mh.group.position.y = 1.56;
        fillHinges.push(mh);
        LIFE.creatures.push({
          node: mh.group,
          opts: { behaviour: 'perch' },
        });
      }
    }
  }

  // 2 Shy Woodland Paper Squirrels (`shy`: freeze, bound away & peek back!) + Wuhan Ginger Cat (`pet`)
  for (const [sx, sz] of [[-9.6, 8.8], [25.0, -6.2]]) {
    const [pts, paint] = PROPS.squirrel();
    const sh = popup(pts, paint, { x: sx, z: sz, scale: 0.92 });
    fillHinges.push(sh);
    LIFE.creatures.push({
      node: sh.group,
      opts: { behaviour: 'shy', roam: 1.6, speed: 1.1, run: 4.8, notice: 2.3 },
    });
    mark(sx, sz, 1.0);
  }
  {
    const [pts, paint] = PROPS.campusCat(rnd);
    const ch = popup(pts, paint, { x: -33.2, z: 10.6 });
    fillHinges.push(ch);
    LIFE.creatures.push({ node: ch.group, opts: { behaviour: 'pet', roam: 1.0, speed: 0.45 } });
    mark(-33.2, 10.6, 1.0);
  }

  // ==== Clustered Diorama Fill (~265-305 standing cards across the table, zero stamped clones) ====
  rnd = P2.rng(612);
  const tuftVariants = Array.from({ length: 4 }, () => {
    const [pts, paint] = PROPS.tuft(rnd);
    return { pts, mats: H.printed(pts, paint, { res: 0.85 }) };
  });
  const flowerVariants = Array.from({ length: 4 }, () => {
    const [pts, paint] = PROPS.flowers(rnd);
    return { pts, mats: H.printed(pts, paint, { res: 0.85 }) };
  });
  const rockVariants = Array.from({ length: 4 }, () => {
    const [pts, paint] = PROPS.rock(rnd);
    return { pts, mats: H.printed(pts, paint, { res: 0.85 }) };
  });

  const spawnFiller = (kind, x, z, scale = 1, yaw = null) => {
    if (kind === 'bush') return bushPopup(rnd, x, z, { scale, yaw });
    if (kind === 'tuft') {
      const v = tuftVariants[Math.floor(rnd() * tuftVariants.length)];
      return registerPiece(popup(v.pts, null, { materials: v.mats, x, z, yaw, scale, sway: 0.6 }));
    }
    if (kind === 'flowers') {
      const v = flowerVariants[Math.floor(rnd() * flowerVariants.length)];
      LIFE.flowers.push([x, z]);
      return registerPiece(popup(v.pts, null, { materials: v.mats, x, z, yaw, scale, sway: 0.55 }));
    }
    if (kind === 'rock') {
      const v = rockVariants[Math.floor(rnd() * rockVariants.length)];
      return registerPiece(popup(v.pts, null, { materials: v.mats, x, z, yaw, scale, solid: 0.65 }));
    }
    if (kind === 'stool') {
      return registerPiece(popup(...PROPS.stoneStool(), { x, z, yaw, scale, solid: 0.45 }));
    }
    if (kind === 'lamp') {
      H.lamp(x, 3.0, z, 0.72, 9.5);
      return registerPiece(popup(...PROPS.lamp(), { x, z, scale, cross: true, solid: 0.35 }));
    }
    return null;
  };

  const clusterAnchors = [
    [-41.0, 9.5, ['bush', 'rock', 'flowers', 'tuft', 'flowers']],
    [-39.0, -3.5, ['bush', 'tuft', 'flowers', 'rock', 'tuft']],
    [-25.5, -6.8, ['bush', 'rock', 'tuft', 'flowers', 'bush']],
    [-24.2, 15.2, ['bush', 'flowers', 'tuft', 'stool', 'flowers']],
    [-14.5, 10.8, ['bush', 'rock', 'flowers', 'tuft', 'lamp']],
    [-8.4, 9.2, ['lamp', 'flowers', 'tuft']],
    [-8.2, -8.4, ['bush', 'rock', 'tuft', 'flowers', 'bush']],
    [-7.8, 14.5, ['bush', 'flowers', 'tuft', 'rock', 'flowers']],
    [0.5, -5.2, ['bush', 'rock', 'flowers', 'tuft', 'stool']],
    [7.2, -9.2, ['bush', 'tuft', 'flowers', 'rock', 'bush']],
    [6.8, 14.4, ['bush', 'flowers', 'rock', 'tuft', 'flowers']],
    [16.2, 12.8, ['bush', 'flowers', 'stool', 'tuft', 'bush']],
    [25.2, 13.4, ['bush', 'rock', 'flowers', 'tuft', 'flowers']],
    [37.6, 8.8, ['bush', 'flowers', 'rock', 'tuft', 'bush']],
    [38.2, -5.5, ['bush', 'rock', 'tuft', 'flowers', 'tuft']],
  ];

  for (const [ax, az, kinds] of clusterAnchors) {
    clusterLayout(ax, az, { n: kinds.length, size: 5.4, seed: Math.abs(Math.round(ax * 17 + az * 11)) + 3 }).forEach((c, i) => {
      if (!free(c.x, c.z, 0.35)) return;
      spawnFiller(kinds[i], c.x, c.z, c.scale, c.yaw);
      mark(c.x, c.z, 1.3);
    });
  }

  const extraTrees = [
    [-42.5, 1.5, 'platanus'], [-29.0, -9.8, 'platanus'], [-20.5, -10.2, 'platanus'],
    [-4.5, -9.5, 'poplar'], [4.8, -8.8, 'poplar'], [10.5, -10.5, 'kapok'],
    [28.0, -9.8, 'kapok'], [39.5, 2.2, 'kapok'],
  ];
  RES = 0.8;
  for (const [tx, tz, tKind] of extraTrees) {
    if (!free(tx, tz, 1.2)) continue;
    const maker = tKind === 'platanus' ? makePlatanusTree : tKind === 'poplar' ? makePoplarTree : makeKapokTree;
    fillHinges.push(popup(...maker(rnd), { x: tx, z: tz, cross: true, sway: 0.65, solid: 0.85 }));
    mark(tx, tz, 2.2);
  }

  for (let gz = -11; gz <= 15; gz += 3.3) {
    for (let gx = -39; gx <= 39; gx += 3.7) {
      const x = gx + (rnd() - 0.5) * 2.0;
      const z = gz + (rnd() - 0.5) * 1.9;
      if (!free(x, z, 0.5) || rnd() < 0.32) continue;
      spawnFiller(rnd() < 0.56 ? 'tuft' : rnd() < 0.72 ? 'flowers' : 'rock', x, z, 0.74 + rnd() * 0.26);
      mark(x, z, 1.05);
    }
  }

  // ==== Big Out-of-Focus Foreground Pieces Overlapping the Bottom Edge ====
  RES = 0.65;
  const fgPlacements = [
    [-38.0, 22.8, 1.85, 'platanus'],
    [-28.2, 22.4, 1.65, 'bush'],
    [-12.5, 23.4, 1.55, 'compass'],
    [3.5, 22.5, 1.75, 'bush'],
    [19.5, 23.0, 1.85, 'kapok'],
    [34.5, 22.2, 1.55, 'compass'],
  ];
  for (const [fx, fz, sc, kind] of fgPlacements) {
    if (kind === 'bush') bushPopup(rnd, fx, fz, { scale: sc });
    else if (kind === 'compass') fillHinges.push(popup(...PROPS.compassCorner(), { x: fx, z: fz, scale: sc, yaw: fx < 0 ? 0.18 : -0.18 }));
    else if (kind === 'platanus') fillHinges.push(popup(...makePlatanusTree(rnd), { x: fx, z: fz, scale: sc, cross: true, sway: 0.5 }));
    else fillHinges.push(popup(...makeKapokTree(rnd), { x: fx, z: fz, scale: sc, cross: true, sway: 0.5 }));
  }
  RES = 1;

  // ==== 6. Full Environmental & Weather Systems (`paper-life.js`) ====
  const life = createLife({
    scene: H.scene,
    camera: H.camera,
    heroHeight: H.heroHeight,
    seed: 53,
    wind: [0.92, 0.38],
    box: { w: 38, d: 30, h: 7.8 },
  });

  // 1) Cloud Shadows (6 large warm-umber cloud shadows sliding visibly over the printed sheet in clear/day modes)
  const cloudsHandle = life.cloudShadows({
    count: 6,
    size: [11, 18],
    alpha: 0.22,
    speed: 0.65,
    color: '#28170b',
    day: 1,
    night: 0,
  });

  // 2) Clear/Golden Day Leaves, Kapok Petals, Sunbeam Dust Motes, Butterflies & 5-Bird Crane Flock
  const leavesHandle = life.fallers({
    count: 40,
    cut: 'leaf',
    colors: [C.gold, C.platanusB, C.creamWall],
    size: [0.17, 0.26],
    land: 8,
    day: 1,
    night: 0.2,
  });
  const petalsHandle = life.fallers({
    count: 24,
    cut: 'petal',
    colors: [C.kapokFlower, C.lotusPink, C.goldBright],
    size: [0.14, 0.22],
    land: 7,
    day: 1,
    night: 0.15,
  });
  const sunMotesHandle = life.motes({
    count: 46,
    cut: 'disc',
    colors: ['#ffe9ba', C.creamCore, C.goldBright],
    size: [0.036, 0.06],
    speed: [0.18, 0.42],
    height: [0.3, 2.6],
    day: 1,
    night: 0,
  });
  const flockHandle = life.flock({
    size: 5,
    every: 18,
    cross: 12,
    height: 3.15,
    span: 46,
    colors: [C.creamCore, '#ebe1d0'],
    day: 1,
    night: 0.25,
  });
  const butterfliesHandle = life.flyers({
    count: 12,
    colors: [C.goldBright, C.creamCore, C.terracottaLight],
    anchors: [[-28, 9.5], [16.5, 4.5], [24, 6.2], ...LIFE.flowers.slice(0, 6)],
    roam: 1.5,
    day: 1,
    night: 0,
  });

  // 3) Slanted Paper Rain Streaks + 14 Rolling Low Xuan-Paper Mist Sheets
  const rainHandle = life.fallers({
    count: 380,
    cut: 'streak',
    streak: true,
    colors: ['#f5f9fc', C.rainStreak, '#9eb6ca'],
    size: [0.36, 0.58],
    fall: [5.4, 7.6],
    wind: 1.5,
    day: 0,
    night: 0,
  });
  const mistHandle = life.mist({
    count: 14,
    size: [5.8, 8.8],
    y: 0.72,
    alpha: 0.22,
    drift: 0.32,
    color: '#e1eae8',
    day: 0,
    night: 0,
  });

  // 4) Winter Snow (340 Tumbling 12-Point Cut-Paper Snowflakes landing & lingering visibly on the page!)
  const snowHandle = life.fallers({
    count: 340,
    cut: 'flake',
    colors: ['#fcfaf4', '#eef4fc', '#e2ebf8'],
    size: [0.19, 0.31],
    fall: [0.72, 1.22],
    sway: 0.70,
    tumble: 1.65,
    land: 10.5,
    wind: 0.68,
    day: 0,
    night: 0,
  });

  // 5) Starlight Night Glowing Fireflies & Rising Golden Embers
  const firefliesHandle = life.flyers({
    count: 24,
    glow: 1.85,
    size: 0.088,
    roam: 1.55,
    height: [0.28, 1.2],
    colors: [C.firefly, '#c5f58e', '#ffc85c'],
    anchors: LIFE.fireflyAnchors,
    day: 0,
    night: 1,
  });
  const embersHandle = life.motes({
    count: 34,
    cut: 'disc',
    glow: 1.55,
    rise: 0.22,
    size: [0.035, 0.056],
    speed: [0.12, 0.30],
    height: [0.22, 2.4],
    colors: ['#ffd278', '#ff9e4a'],
    day: 0,
    night: 1,
  });

  // 6) Multi-Emitter Smoke & Steam Puffs (Shenzhen factory steam, Wuhan tea kiosk & Camp morning smoke, Zhouyi spiral curls!)
  if (LIFE.factoryExhausts.length) {
    life.puffs({
      at: LIFE.factoryExhausts,
      perEmitter: 4,
      life: 4.0,
      rise: 0.54,
      size: [0.22, 0.52],
      drift: 0.38,
      colors: ['#fbf7ee', '#e7edf0'],
      cut: 'puff',
      day: 1,
      night: 0.85,
    });
  }
  if (LIFE.morningChimneys.length) {
    life.puffs({
      at: LIFE.morningChimneys,
      perEmitter: 4,
      life: 4.8,
      rise: 0.42,
      size: [0.18, 0.40],
      drift: 0.30,
      colors: [C.creamCore, '#eadfcd'],
      cut: 'puff',
      day: 1,
      night: 0.8,
    });
  }
  if (LIFE.zhouyiCensers.length) {
    life.puffs({
      at: LIFE.zhouyiCensers,
      perEmitter: 4,
      life: 5.0,
      rise: 0.40,
      size: [0.18, 0.42],
      spin: 0.9,
      colors: ['#f4e8d1', '#dfd2ba'],
      cut: 'curl',
      day: 1,
      night: 1,
    });
    life.puffs({
      at: LIFE.zhouyiCensers,
      perEmitter: 3,
      life: 4.4,
      rise: 0.46,
      size: [0.16, 0.36],
      colors: [C.creamCore, '#ebe0cc'],
      cut: 'puff',
      day: 0.85,
      night: 0.9,
    });
  }

  // 7) Pooled 3D Cut-Paper Celebration Confetti & Star Bursts
  const confettiBursts = life.bursts({
    capacity: 160,
    cut: 'confetti',
    colors: [C.goldBright, C.terracotta, C.jadeLight, C.creamCore, C.kapokFlower],
    size: [0.11, 0.19],
    gravity: 1.55,
  });
  const starBursts = life.bursts({
    capacity: 140,
    cut: starPoints(0.5, 0.22, 5),
    colors: [C.goldBright, '#ffe688', C.terracottaLight, C.creamCore],
    size: [0.13, 0.22],
    gravity: 1.35,
  });

  // 8) Wire all 6 Living Paper Critter Behaviours
  for (const cr of LIFE.creatures) {
    life.critter(cr.node, {
      hero: heroHinge.group.position,
      walk: cr.opts.behaviour === 'float' || cr.opts.behaviour === 'perch' ? null : H.walk,
      ...cr.opts,
    });
  }

  // ---- 7. Deterministic Live & Scripted Weather Weight Controller ---------------------------------------------------
  const setHandleWeight = (handle, w) => {
    handle.day = w;
    handle.night = w;
  };

  function applyWeatherWeights({ clear = 1, rain = 0, snow = 0, night = 0, mist = 0 }) {
    setHandleWeight(cloudsHandle, clear * (1 - night * 0.9));
    setHandleWeight(leavesHandle, Math.max(0.08, clear * 0.95));
    setHandleWeight(petalsHandle, Math.max(0.06, clear * 0.95));
    setHandleWeight(sunMotesHandle, clear * (1 - night));
    setHandleWeight(butterfliesHandle, clear * (1 - night));
    setHandleWeight(flockHandle, Math.max(0.2, clear * 1.0 + (1 - rain - snow) * 0.35));
    setHandleWeight(rainHandle, rain);
    setHandleWeight(mistHandle, mist);
    setHandleWeight(snowHandle, snow);
    setHandleWeight(firefliesHandle, night);
    setHandleWeight(embersHandle, night * 0.9);
    life.setNight(night);
  }

  const WEATHER_PRESETS = {
    clear: { mood: 'clear', weights: { clear: 1, rain: 0, snow: 0, night: 0, mist: 0 } },
    rain:  { mood: 'rain',  weights: { clear: 0.05, rain: 1, snow: 0, night: 0.1, mist: 1 } },
    snow:  { mood: 'snow',  weights: { clear: 0.1, rain: 0, snow: 1, night: 0.15, mist: 0.35 } },
    night: { mood: 'night', weights: { clear: 0, rain: 0, snow: 0, night: 1, mist: 0.25 } },
  };

  let weatherMode = FORCED_WEATHER && WEATHER_PRESETS[FORCED_WEATHER] ? FORCED_WEATHER : 'auto';
  let curWeights = { ...(WEATHER_PRESETS[weatherMode]?.weights || WEATHER_PRESETS.clear.weights) };
  let blendFromMood = WEATHER_PRESETS[weatherMode]?.mood || 'clear';
  let blendToMood = blendFromMood;
  let blendK = 1;

  function setWeatherMode(nextMode) {
    weatherMode = nextMode;
    if (WEATHER_PRESETS[nextMode]) {
      blendFromMood = blendK < 0.5 ? blendFromMood : blendToMood;
      blendToMood = WEATHER_PRESETS[nextMode].mood;
      blendK = 0;
    }
  }

  function updateLiveWeather(time, dt) {
    if (IS_TRAILER) return;
    if (weatherMode === 'auto') {
      // Hold pure clear daylight for opening 26s (so overview/midrise captures are 100% storybook day!),
      // then glide smoothly across clear -> rain -> snow -> night -> golden -> clear (96s cycle)
      if (time < 26) {
        applyWeatherWeights(WEATHER_PRESETS.clear.weights);
        if (blendToMood !== 'clear') { H.mixMood('clear'); blendToMood = 'clear'; }
        return;
      }
      const cyc = ((time - 26) % 96) / 96; // 0..1
      const stages = [
        { mood: 'clear',  w: WEATHER_PRESETS.clear.weights },
        { mood: 'rain',   w: WEATHER_PRESETS.rain.weights },
        { mood: 'snow',   w: WEATHER_PRESETS.snow.weights },
        { mood: 'night',  w: WEATHER_PRESETS.night.weights },
        { mood: 'golden', w: { clear: 1, rain: 0, snow: 0, night: 0.05, mist: 0.22 } },
      ];
      const seg = cyc * stages.length;
      const idxA = Math.floor(seg) % stages.length;
      const idxB = (idxA + 1) % stages.length;
      const localU = smootherstep(0.58, 0.98, seg - Math.floor(seg));
      const A = stages[idxA], B = stages[idxB];
      H.mixMood(A.mood, B.mood, localU);
      applyWeatherWeights({
        clear: THREE.MathUtils.lerp(A.w.clear, B.w.clear, localU),
        rain:  THREE.MathUtils.lerp(A.w.rain,  B.w.rain,  localU),
        snow:  THREE.MathUtils.lerp(A.w.snow,  B.w.snow,  localU),
        night: THREE.MathUtils.lerp(A.w.night, B.w.night, localU),
        mist:  THREE.MathUtils.lerp(A.w.mist,  B.w.mist,  localU),
      });
      blendToMood = localU > 0.5 ? B.mood : A.mood;
      return;
    }

    const targetPreset = WEATHER_PRESETS[weatherMode] || WEATHER_PRESETS.clear;
    const rate = 1 - Math.exp(-dt * 2.8);
    for (const k of ['clear', 'rain', 'snow', 'night', 'mist']) {
      curWeights[k] += (targetPreset.weights[k] - curWeights[k]) * rate;
    }
    applyWeatherWeights(curWeights);
    if (blendK < 1) {
      blendK = Math.min(1, blendK + dt / 0.95);
      H.mixMood(blendFromMood, blendToMood, smootherstep(0, 1, blendK));
    }
  }

  // ---- 8. Deterministic Gameplay Systems: Jump, Sprint, 5 Mechanisms, 12 Sample Stars & 3D Drone --------------------
  const JUMP_DUR = 0.48;
  const JUMP_APEX = 1.38;
  let jumpT = -1;
  let sprinting = false;
  let sprintDustTimer = 0;

  function triggerJump() {
    if (jumpT >= 0) return false;
    jumpT = 0;
    H.recordFlap({ size: 0.22, up: true, pan: 0, distance: 1.5 });
    return true;
  }

  function setSprinting(on) {
    sprinting = !!on;
    H.speedMul = sprinting ? 1.68 : 1.0;
  }

  const activatedMechs = new Set();
  const mechListeners = [];
  const sampleListeners = [];
  let collectedSamplesCount = 0;

  campBeatCallback = (beatIdx) => {
    const campPos = [0, 3.6, 7.6];
    starBursts.spawn(campPos, {
      count: beatIdx >= 4 ? 32 : 12,
      speed: beatIdx >= 4 ? [1.3, 2.5] : [0.8, 1.5],
      upBoost: 1.25,
    });
  };

  function triggerMechanism(idx) {
    const m = mechanisms[idx];
    if (!m) return null;
    const mechApi = m.node.userData.mech;
    if (!mechApi) return null;
    if (mechApi.isActivated() && !m.repeatable) return null;

    const firstTime = !activatedMechs.has(idx);
    activatedMechs.add(idx);
    const res = mechApi.activate();

    H.recordFlap({ size: 0.68, up: true, key: `mech-${idx}-${Math.round(H.hero?.group.position.x || 0)}` });
    const banners = stationBanners[idx] || [];
    banners.forEach((bh, k) => H.fold(bh, true, k * 0.08));

    // Station-specific physical secondary reaction + 3D cut-paper burst!
    if (idx === 1 && catwalkNode?.userData.triggerBoost) {
      catwalkNode.userData.triggerBoost(4.2);
      confettiBursts.spawn([-16.0, 5.2, -5.6], {
        count: 24,
        colors: ['#fbf7ee', '#e6edf0', C.goldBright],
        speed: [0.9, 1.8],
        upBoost: 1.35,
      });
    }
    confettiBursts.spawn(m.pos, { count: 28, speed: [1.2, 2.3], upBoost: 1.15 });
    starBursts.spawn([m.pos[0], m.pos[1] + 0.6, m.pos[2]], { count: 22, speed: [1.1, 2.1], upBoost: 1.25 });

    const payload = { idx, hex: idx === 4 ? res : null, firstTime, count: activatedMechs.size };
    for (const fn of mechListeners) fn(payload);
    return payload;
  }

  function collectSampleNode(entry) {
    if (!entry || !entry.root.userData.sample.collect()) return false;
    collectedSamplesCount++;
    const sy = entry.root.userData.sample.worldY();
    starBursts.spawn([entry.spot.x, sy, entry.spot.z], {
      count: 20,
      speed: [0.95, 1.85],
      upBoost: 1.15,
    });
    H.recordFlap({ size: 0.18, up: true });
    for (const fn of sampleListeners) {
      fn({ spot: entry.spot, count: collectedSamplesCount, total: sampleNodes.length });
    }
    return true;
  }

  // Playable 3D Paper Survey Drone State
  const droneState = {
    active: false,
    pos: new THREE.Vector3(31.7, 5.8, 4.7),
    vel: new THREE.Vector3(),
    yaw: 0,
    input: { x: 0, z: 0, y: 0, boost: false },
  };

  function setDroneActive(enable) {
    const next = !!enable;
    if (droneState.active === next) return next;
    droneState.active = next;
    H.walkPaused = next;
    droneState.vel.set(0, 0, 0);
    droneState.input = { x: 0, z: 0, y: 0, boost: false };
    if (next) {
      const hp = window.__papercraft?.heroPos || { x: 0, y: 0, z: 4 };
      droneState.pos.set(hp.x + 1.2, Math.max(5.4, hp.y + 5.0), hp.z + 1.0);
      droneGroup.position.copy(droneState.pos);
      droneGroup.rotation.set(0, 0, 0);
      H.recordFlap({ size: 0.45, up: true });
      starBursts.spawn([droneState.pos.x, droneState.pos.y - 0.4, droneState.pos.z], { count: 14, speed: [0.8, 1.4] });
    } else {
      H.recordFlap({ size: 0.35, up: false });
    }
    return next;
  }

  function snapDronePhoto() {
    const p = droneGroup.position;
    H.recordFlap({ size: 0.42, up: true });
    starBursts.spawn([p.x, p.y - 0.4, p.z], { count: 26, speed: [1.1, 2.1], upBoost: 0.8 });
    confettiBursts.spawn([p.x, p.y - 0.5, p.z], { count: 20, speed: [1.0, 1.9], upBoost: 0.7 });

    // Collect any nearby aerial/ground Sample Stars within camera capture cone!
    for (const entry of sampleNodes) {
      if (!entry.root.userData.sample.isCollected()) {
        const d2 = Math.hypot(p.x - entry.spot.x, p.z - entry.spot.z);
        if (d2 < 4.2) collectSampleNode(entry);
      }
    }

    let stationIdx = -1;
    let bestD = 9.5;
    CHAPTERS.forEach((ch, idx) => {
      const d = Math.hypot(p.x - ch.pos[0], p.z - ch.pos[1]);
      if (d < bestD) { bestD = d; stationIdx = idx; }
    });
    // Remotely trigger station mechanism if snapping photo directly over it!
    for (const m of mechanisms) {
      if (Math.hypot(p.x - m.pos[0], p.z - m.pos[2]) < 5.2 && (!m.node.userData.mech.isActivated() || m.repeatable)) {
        triggerMechanism(m.idx);
      }
    }
    return { x: p.x, y: p.y, z: p.z, stationIdx };
  }

  // ---- 9. Master Deterministic Step & Restart Hooks -----------------------------------------------------------------
  let trailerDroneFlight = null; // optional (t) => { x, y, z, yaw, pitch, roll } set by wireTrailerFilm

  H.onStep((t, dt) => {
    updateLiveWeather(t, dt);
    life.update(dt, H.target);

    // 1) Hero Parabolic Paper Hop Jump & Sprint Heel Dust
    const hp = window.__papercraft?.heroPos;
    if (jumpT >= 0) {
      jumpT += dt;
      if (jumpT >= JUMP_DUR) {
        jumpT = -1;
        H.jumpOffset = 0;
        jumpShadowMesh.visible = false;
        if (hp) {
          const s = walk.surface(hp.x, hp.z);
          const surfName = s && s.y > 0.15 ? 'wood' : surveySpine.dist(hp.x, hp.z) < 1.55 ? 'path' : 'grass';
          if (H.heroSteps) H.recordStep({ surface: surfName, foot: 1, pan: 0 });
          confettiBursts.spawn([hp.x, (hp.y || 0) + 0.12, hp.z], {
            count: 5,
            colors: [C.creamWall, C.path, C.gold],
            speed: [0.38, 0.75],
            upBoost: 0.55,
            scale: 0.58,
            life: [0.32, 0.55],
          });
        }
      } else {
        const u = jumpT / JUMP_DUR;
        const yOff = 4 * JUMP_APEX * u * (1 - u);
        H.jumpOffset = yOff;
        if (hp) {
          jumpShadowMesh.visible = true;
          const sc = Math.max(0.45, 1 - 0.34 * (yOff / JUMP_APEX));
          jumpShadowMesh.scale.set(sc, sc, 1);
          jumpShadowMesh.position.set(hp.x, (hp.y || 0) + 0.045, hp.z + 0.62 * sc);
        }
      }
    } else if (sprinting && hp && dt > 0) {
      sprintDustTimer += dt;
      if (sprintDustTimer >= 0.34) {
        sprintDustTimer = 0;
        confettiBursts.spawn([hp.x, (hp.y || 0) + 0.1, hp.z], {
          count: 3,
          colors: [C.creamWall, C.path],
          speed: [0.3, 0.6],
          upBoost: 0.45,
          scale: 0.5,
          life: [0.28, 0.48],
        });
      }
    }

    // 2) Update all 5 Station Mechanisms & Conveyor Crates
    for (const m of mechanisms) {
      m.node.userData.mech?.update(dt);
    }
    if (catwalkNode?.userData.updateCrates) {
      catwalkNode.userData.updateCrates(t);
    }

    // 3) Update 12 Field Sample Stars & Check Hero / Drone Pickups
    const worldOpenP = heroHinge ? Math.min(1, Math.max(0, heroHinge.p)) : 1;
    for (const entry of sampleNodes) {
      const api = entry.root.userData.sample;
      api.update(t, dt, worldOpenP);
      if (!api.isCollected() && worldOpenP > 0.7) {
        const starY = api.worldY();
        if (hp && !droneState.active) {
          const dXZ = Math.hypot(hp.x - entry.spot.x, hp.z - entry.spot.z);
          const heroMidY = (hp.y || 0) + (H.jumpOffset || 0) + 1.35;
          if (dXZ < 1.68 && Math.abs(heroMidY - starY) < 1.48) {
            collectSampleNode(entry);
            continue;
          }
        }
        if (droneGroup && (droneState.active || IS_TRAILER)) {
          const dp = droneGroup.position;
          if (Math.hypot(dp.x - entry.spot.x, dp.y - starY, dp.z - entry.spot.z) < 2.2) {
            collectSampleNode(entry);
          }
        }
      }
    }

    // 4) Update 3D Paper Quadcopter Drone (Playable Flight vs Trailer Ascent vs Station 5 Patrol)
    if (droneGroup) {
      if (droneState.active) {
        const inp = droneState.input;
        const maxSpd = inp.boost ? 20.5 : 13.8;
        const il = Math.hypot(inp.x, inp.z);
        const wx = il > 1e-4 ? (inp.x / il) * maxSpd : 0;
        const wz = il > 1e-4 ? (inp.z / il) * maxSpd : 0;
        const wy = inp.y * 7.8;
        const kAcc = 1 - Math.exp(-dt * 6.5);
        droneState.vel.x += (wx - droneState.vel.x) * kAcc;
        droneState.vel.z += (wz - droneState.vel.z) * kAcc;
        droneState.vel.y += (wy - droneState.vel.y) * kAcc;

        droneState.pos.x = THREE.MathUtils.clamp(droneState.pos.x + droneState.vel.x * dt, -41, 41);
        droneState.pos.z = THREE.MathUtils.clamp(droneState.pos.z + droneState.vel.z * dt, -17, 17);
        const groundSurf = walk.surface(droneState.pos.x, droneState.pos.z);
        const minAlt = (groundSurf && groundSurf.y < 10 ? groundSurf.y : 0) + 3.5;
        droneState.pos.y = THREE.MathUtils.clamp(droneState.pos.y + droneState.vel.y * dt, minAlt, 14.0);

        const hSpd = Math.hypot(droneState.vel.x, droneState.vel.z);
        if (hSpd > 0.35) {
          const wantYaw = Math.atan2(droneState.vel.x, droneState.vel.z);
          const dy = Math.atan2(Math.sin(wantYaw - droneState.yaw), Math.cos(wantYaw - droneState.yaw));
          droneState.yaw += dy * (1 - Math.exp(-dt * 8));
        }
        droneGroup.position.set(
          droneState.pos.x,
          droneState.pos.y + Math.sin(t * 2.6) * 0.10,
          droneState.pos.z,
        );
        droneGroup.rotation.y = droneState.yaw;
        droneGroup.rotation.x = THREE.MathUtils.clamp((hSpd / maxSpd) * 0.22, -0.24, 0.24);
        droneGroup.rotation.z = Math.sin(t * 2.1) * 0.04;
        for (const rot of droneGroup.userData.rotors || []) rot.rotation.y += dt * 26;
      } else if (IS_TRAILER && trailerDroneFlight) {
        const df = trailerDroneFlight(t);
        droneGroup.position.set(df.x, df.y, df.z);
        droneGroup.rotation.set(df.pitch || 0, df.yaw || 0, df.roll || 0);
        for (const rot of droneGroup.userData.rotors || []) rot.rotation.y = t * df.rotorSpeed;
      } else {
        const foldP = stationGroups[4][0] ? Math.min(1, Math.max(0, stationGroups[4][0].p)) : 1;
        const orbitA = t * 0.65;
        droneGroup.position.set(
          31.2 + Math.cos(orbitA) * 2.8,
          0.3 + foldP * (5.6 + Math.sin(t * 1.6) * 0.22),
          4.6 + Math.sin(orbitA) * 2.1,
        );
        droneGroup.rotation.y = -orbitA + Math.PI / 2;
        droneGroup.rotation.z = Math.sin(t * 1.3) * 0.06 * foldP;
        droneGroup.rotation.x = -(1 - foldP) * (Math.PI / 2 - 0.05);
        for (const rot of droneGroup.userData.rotors || []) rot.rotation.y = t * 12.5;
      }
    }
  });

  // Apply initial weather weights immediately before first render
  if (FORCED_WEATHER && WEATHER_PRESETS[FORCED_WEATHER]) {
    applyWeatherWeights(WEATHER_PRESETS[FORCED_WEATHER].weights);
  } else {
    applyWeatherWeights(WEATHER_PRESETS.clear.weights);
  }
  life.reset(H.target);

  H.onRestart(() => {
    jumpT = -1;
    sprinting = false;
    sprintDustTimer = 0;
    jumpShadowMesh.visible = false;
    droneState.active = false;
    droneState.vel.set(0, 0, 0);

    activatedMechs.clear();
    for (const m of mechanisms) m.node.userData.mech?.reset();
    catwalkNode?.userData.resetCrates?.();

    collectedSamplesCount = 0;
    for (const entry of sampleNodes) entry.root.userData.sample?.reset();

    if (FORCED_WEATHER && WEATHER_PRESETS[FORCED_WEATHER]) {
      curWeights = { ...WEATHER_PRESETS[FORCED_WEATHER].weights };
      applyWeatherWeights(curWeights);
      H.mixMood(WEATHER_PRESETS[FORCED_WEATHER].mood);
    } else {
      curWeights = { ...WEATHER_PRESETS.clear.weights };
      applyWeatherWeights(curWeights);
    }
    life.reset(H.target);
  });

  // ==== 10. Wire Interactive Game Mode vs 60.0s Scripted Showcase Trailer Mode ====
  const mainWorldHinges = [
    heroHinge,
    ...stationGroups.flat(),
    ...fillHinges,
  ];

  function setWorldOpen(open) {
    worldIsOpen = open;
    const list = open ? mainWorldHinges : [...mainWorldHinges, ...stationBanners.flat()];
    const maxOrder = list.length ? Math.max(...list.map((h) => h.order)) : 0;
    for (const h of list) {
      if (!open && h.p <= 0.001 && !h.pending) continue;
      const k = open ? h.order : maxOrder - h.order;
      H.fold(h, open, 0.08 + k * (open ? 0.075 : 0.04) + h.jit);
    }
  }

  if (IS_TRAILER) {
    wireTrailerFilm({
      applyWeatherWeights,
      triggerJump,
      setSprinting,
      triggerMechanism,
      confettiBursts,
      starBursts,
      setTrailerDroneFlight: (fn) => { trailerDroneFlight = fn; },
    });
  } else {
    H.cue(0, () => {
      setWorldOpen(true);
      if (FORCED_WEATHER && WEATHER_PRESETS[FORCED_WEATHER]) {
        H.mixMood(WEATHER_PRESETS[FORCED_WEATHER].mood);
      }
    });
  }

  const actionsApi = {
    triggerJump,
    setSprinting,
    triggerMechanism,
    getMechanismCount: () => activatedMechs.size,
    getSampleCount: () => collectedSamplesCount,
    getSampleTotal: () => sampleNodes.length,
    findNearestMechanism(maxDist = 6.6) {
      const hp = window.__papercraft?.heroPos;
      if (!hp) return null;
      let best = null;
      let bestD = maxDist;
      for (const m of mechanisms) {
        const d = Math.hypot(hp.x - m.pos[0], hp.z - m.pos[2]);
        if (d < bestD) {
          bestD = d;
          best = {
            idx: m.idx,
            dist: d,
            pos: [m.pos[0], m.pos[2]],
            activated: !!m.node.userData.mech?.isActivated(),
            repeatable: m.repeatable,
          };
        }
      }
      return best;
    },
    findMechanismNearPoint(x, z, maxDist = 2.4) {
      let best = null;
      let bestD = maxDist;
      for (const m of mechanisms) {
        const d = Math.hypot(x - m.pos[0], z - m.pos[2]);
        if (d < bestD) {
          bestD = d;
          best = { idx: m.idx, pos: [m.pos[0], m.pos[2]] };
        }
      }
      return best;
    },
    isDroneActive: () => droneState.active,
    setDroneActive,
    getDronePos: () => droneGroup?.position || droneState.pos,
    steerDrone: (x, z, y, boost = false) => {
      droneState.input = { x, z, y, boost };
    },
    snapDronePhoto,
    celebrateAllQuests() {
      for (const ch of CHAPTERS) {
        confettiBursts.spawn([ch.pos[0], 3.2, ch.pos[1]], { count: 24, speed: [1.3, 2.5], upBoost: 1.3 });
        starBursts.spawn([ch.pos[0], 3.8, ch.pos[1]], { count: 18, speed: [1.2, 2.3], upBoost: 1.4 });
      }
    },
    onMechanism: (fn) => mechListeners.push(fn),
    onSample: (fn) => sampleListeners.push(fn),
    onCampBeat: (fn) => {
      const prev = campBeatCallback;
      campBeatCallback = (b) => { prev?.(b); fn(b); };
    },
  };

  const weatherApi = {
    getMode: () => weatherMode,
    setMode: setWeatherMode,
    reapplyCurrent: () => {
      if (WEATHER_PRESETS[weatherMode]) H.mixMood(WEATHER_PRESETS[weatherMode].mood);
      else H.mixMood('clear');
    },
  };

  if (SHOW_HUD) {
    initInteractiveHud({
      H,
      flapVoicing,
      stationBanners,
      surveyWaypoints: SURVEY_WAYPOINTS,
      setWorldOpen,
      isWorldOpen: () => worldIsOpen,
      weather: weatherApi,
      actions: actionsApi,
    });
  }

  // Expose v2 diagnostics on H for automated Playwright testing after H.start()
  H.v2 = {
    weather: weatherApi,
    actions: actionsApi,
    mechanismsCount: () => activatedMechs.size,
    samplesCount: () => collectedSamplesCount,
  };
}

// ---- 11. Scripted 60.0s Showcase Trailer Film Mode (?trailer=1, 1800 frames @ 30fps) -------------------------------
// Follows papercraft-script.md Section 四 (6 dynamic shots showcasing every v2 system on camera):
//   Shot 1 (0.0 - 10.5s): Clear day + cloud shadows + birds; Wuhan unfolds; hero sprints & jumps (scattering 4 pigeons &
//                         catching elevated Sample Star!), triggers Station 1 Trophy Arch mechanism + 3D confetti burst!
//   Shot 2 (10.5 - 20.0s): Shenzhen factory unfolds with billowing roof steam puffs; hero runs up ramp onto catwalk,
//                          collects Sample Star & pulls conveyor crate-dispatch lever (crates surge + steam burst)!
//   Shot 3 (20.0 - 30.0s): Live weather showcase: slanted paper rain streaks & rolling low mist sweep across the diorama,
//                          then transition smoothly in-shot into tumbling 12-point cut-paper snowflakes settling on page!
//   Shot 4 (30.0 - 40.0s): Starlight Night (18 warm practical lamps + pulsing fireflies + embers) on Camp gatehouse &
//                          5-pointed star (zero unit numbers) as the 4-lantern sentinel ceremony & gold star burst fire!
//   Shot 5 (40.0 - 50.5s): Golden dawn breaks through mist over SYSU red-brick arcade & lotus canal (floating paper ducks
//                          & boat, calico cat, kapok petals); hero hops across bridge & aligns 3-layer HLM screens!
//   Shot 6 (50.5 - 60.0s): Hero leaps up Station 5 stairs, activates Zhouyi 6-line hexagram banner & spiral incense smoke,
//                          and launches the 3D Paper Quadcopter Drone — camera rises with spinning-rotor drone into the
//                          full-world panorama (t = 55.5s poster frame) with cloud shadows, crane flock & finale bursts!
function wireTrailerFilm({
  applyWeatherWeights,
  triggerJump,
  setSprinting,
  triggerMechanism,
  confettiBursts,
  starBursts,
  setTrailerDroneFlight,
}) {
  const CUTS = [10.5, 20.0, 30.0, 40.0, 50.5];
  const lerp = (a, b, k) => a + (b - a) * k;
  const lerp3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

  // Deterministic 60.0s camera evaluator (single smooth C2 curve per shot, verified by checkContinuity!)
  const evalTrailerCam = (t) => {
    let tgt, azim, pitchDeg, dist, focusPt = null, focusBand = 0.31, maxBlur = 15;
    if (t < 10.5) {
      // Shot 1 (0.0 - 10.5s): Wuhan campus unfold -> sprint/jump scattering pigeons -> Trophy Arch pop-up
      const u = smootherstep(0.2, 10.5, t);
      tgt = lerp3([-30.0, 1.8, 8.6], [-25.8, 2.1, 7.2], u);
      azim = lerp(0.16, -0.10, u);
      pitchDeg = lerp(47.5, 44.5, u);
      dist = lerp(36, 41, u);
      focusPt = lerp3([-29.8, 1.8, 9.4], [-26.2, 2.2, 7.6], u);
    } else if (t < 20.0) {
      // Shot 2 (10.5 - 20.0s): Shenzhen roof steam puffs, elevated catwalk & crate-dispatch mechanism
      const u = smootherstep(10.5, 20.0, t);
      tgt = lerp3([-18.8, 2.2, -2.2], [-14.2, 2.3, -2.0], u);
      azim = lerp(-0.17, 0.13, u);
      pitchDeg = lerp(46, 44, u);
      dist = lerp(42.5, 38.5, u);
      focusPt = lerp3([-19.2, 2.2, -0.3], [-14.8, 2.3, -1.2], u);
    } else if (t < 30.0) {
      // Shot 3 (20.0 - 30.0s): Sweeping Weather Showcase (Slanted Paper Rain + Mist -> 12-Point Snowflakes!)
      const u = smootherstep(20.0, 30.0, t);
      tgt = lerp3([-11.2, 2.0, 5.4], [-3.2, 2.1, 7.4], u);
      azim = lerp(-0.14, 0.12, u);
      pitchDeg = lerp(45.5, 44, u);
      dist = lerp(46, 43, u);
      focusPt = lerp3([-10.5, 1.9, 7.2], [-3.4, 2.0, 8.8], u);
    } else if (t < 40.0) {
      // Shot 4 (30.0 - 40.0s): Starlight Night, 18 Lamps, Fireflies & Camp 4-Lantern Sentinel Ceremony
      const u = smootherstep(30.0, 40.0, t);
      tgt = lerp3([-1.4, 2.3, 7.6], [1.4, 2.4, 7.4], u);
      azim = lerp(-0.19, 0.18, u);
      pitchDeg = lerp(45, 42.5, u);
      dist = lerp(42, 38.5, u);
      focusPt = lerp3([-0.5, 2.3, 8.8], [0.5, 2.4, 8.2], u);
    } else if (t < 50.5) {
      // Shot 5 (40.0 - 50.5s): Golden Dawn SYSU Canal Ducks/Boat, Bridge Hop & 3-Layer HLM Regression Alignment
      const u = smootherstep(40.0, 50.5, t);
      tgt = lerp3([11.0, 1.9, 1.4], [20.8, 2.2, -1.8], u);
      azim = lerp(-0.16, 0.14, u);
      pitchDeg = lerp(46, 44, u);
      dist = lerp(44.5, 40, u);
      focusPt = lerp3([11.2, 2.0, 1.8], [21.6, 2.2, -1.8], u);
    } else {
      // Shot 6 (50.5 - 60.0s): Station 5 Zhouyi Hexagram + 3D Drone Ascent -> 55.5s Full-World Panorama Poster!
      const uBoom = smootherstep(51.3, 56.3, t);
      const uHold = smootherstep(56.3, 60.0, t);
      const startTgt = [25.6, 2.2, 3.0];
      const wideTgt = [0.0 + uHold * 0.25, 1.7, 1.5];
      tgt = lerp3(startTgt, wideTgt, uBoom);
      azim = lerp(0.12, 0.012 - uHold * 0.02, uBoom);
      pitchDeg = lerp(45, 48.2, uBoom);
      dist = lerp(46, 90.5 - uHold * 1.0, uBoom);
      focusPt = lerp3([30.8, 2.4, 3.4], [0.0, 1.9, 2.0], uBoom);
      focusBand = lerp(0.31, 0.36, uBoom);
      maxBlur = lerp(15, 13.5, uBoom);
    }
    const pos = polarCameraPos({ target: tgt, azim, pitchDeg, dist, time: t, drift: 0.07 });
    return { tgt, azim, yaw: azim, pitchDeg, dist, pos, focusPt, focusBand, maxBlur };
  };

  const check = checkContinuity(evalTrailerCam, { duration: 60.0, fps: 30, cuts: CUTS });
  if (!check.ok) {
    console.warn('papercraft v2 trailer camera continuity issues:', check.issues);
  }
  H.trailerContinuity = check;

  // Scripted 3D Paper Quadcopter Drone flight path for Shot 6 launch & 55.5s poster panorama!
  setTrailerDroneFlight((t) => {
    if (t < 50.5) {
      const foldP = stationGroups[4][0] ? Math.min(1, Math.max(0, stationGroups[4][0].p)) : 0;
      const a = t * 0.65;
      return {
        x: 31.2 + Math.cos(a) * 2.4,
        y: 0.3 + foldP * 4.8,
        z: 4.6 + Math.sin(a) * 1.8,
        yaw: -a + Math.PI / 2,
        pitch: 0,
        roll: 0,
        rotorSpeed: 12,
      };
    }
    if (t < 52.4) {
      // Poised hovering low over Lookout Deck ready for dramatic launch!
      return {
        x: 30.8,
        y: 2.6 + Math.sin(t * 3.2) * 0.08,
        z: 4.8,
        yaw: -1.35,
        pitch: 0.04,
        roll: 0,
        rotorSpeed: 18,
      };
    }
    // 52.4s -> 56.5s: Dramatic Quadcopter Ascent & Sweep toward center-right aerial panorama foreground!
    const u = smootherstep(52.4, 56.5, t);
    const drift = smootherstep(56.5, 60.0, t);
    const x = lerp(30.8, 9.5, u) - drift * 3.2;
    const y = lerp(2.6, 10.2, u) + Math.sin(t * 2.2) * 0.16;
    const z = lerp(4.8, 9.4, u) + Math.sin(t * 1.4) * 0.35;
    return {
      x,
      y,
      z,
      yaw: lerp(-1.35, -1.62, u) + Math.sin(t * 0.9) * 0.08,
      pitch: (1 - u) * 0.22 + 0.06,
      roll: Math.sin(t * 1.8) * 0.07,
      rotorSpeed: 28,
    };
  });

  const foldList = (list, baseDelay = 0, stepDelay = 0.06) => {
    const sorted = list.slice().sort((a, b) => a.order - b.order);
    sorted.forEach((h, i) => {
      if (h && h.p < 0.5 && !h.pending) H.fold(h, true, baseDelay + i * stepDelay);
    });
  };

  // ---- Scripted Shot Cues (`H.cue`, re-armed on every `restart()`) ----
  // Shot 1 (0.0 - 10.5s): Hero pops up -> Wuhan campus unfolds -> Sprint & Jump scattering pigeons -> Trophy Arch + Confetti!
  H.cue(0.35, () => H.fold(heroHinge, true, 0));
  H.cue(0.95, () => {
    foldList(stationGroups[0], 0, 0.065);
    foldList(fillHinges.filter((h) => h.x < -19), 0.12, 0.035);
  });
  H.cue(3.4, () => setSprinting(true));
  H.cue(4.85, () => triggerJump()); // Leaps past pigeons & snags elevated Wuhan Sample Star #3!
  H.cue(6.6, () => setSprinting(false));
  H.cue(7.05, () => triggerMechanism(0)); // Unfolds 3 rising bars + Golden 1st-Prize Trophy Arch + 3D Confetti!

  // Shot 2 (10.5 - 20.0s): Shenzhen factory + roof steam + walkable catwalk -> crate dispatch mechanism!
  H.cue(10.52, () => {
    window.__papercraft?.place(-20.8, 0.15);
    setSprinting(true);
    foldList(stationGroups[1], 0.04, 0.065);
    foldList(fillHinges.filter((h) => h.x >= -19 && h.x < -7), 0.08, 0.035);
  });
  H.cue(15.2, () => setSprinting(false));
  H.cue(15.55, () => triggerMechanism(1)); // Swings dispatch lever, surges conveyor crates + steam burst!

  // Shot 3 (20.0 - 30.0s): Mid-scroll journey through Rain + Low Mist -> 12-Point Winter Snowflakes!
  H.cue(20.02, () => {
    window.__papercraft?.place(-12.2, 6.2);
    setSprinting(false);
    foldList(fillHinges.filter((h) => h.x >= -13 && h.x < 8), 0.04, 0.03);
    foldList(stationGroups[2], 0.25, 0.055);
  });

  // Shot 4 (30.0 - 40.0s): Starlight Night at Camp -> 4-Lantern Sentinel Ceremony & Golden Star Burst!
  H.cue(30.02, () => {
    window.__papercraft?.place(-3.4, 10.6);
    foldList(stationGroups[2], 0.02, 0.045);
  });
  H.cue(33.75, () => triggerMechanism(2)); // Rhythmic 4-beacon lighting sequence + Honour Wings + golden star burst!

  // Shot 5 (40.0 - 50.5s): Golden Dawn SYSU Canal Ducks/Boat -> Bridge Hop -> 3-Layer HLM Regression Alignment!
  H.cue(40.02, () => {
    window.__papercraft?.place(7.8, 2.0);
    setSprinting(true);
    foldList(stationGroups[3], 0.04, 0.055);
    foldList(fillHinges.filter((h) => h.x >= 8 && h.x < 25), 0.12, 0.035);
  });
  H.cue(43.05, () => triggerJump()); // Hops atop Lingnan Canal Bridge arch to snag Aerial Bridge Sample Star #9!
  H.cue(45.8, () => setSprinting(false));
  H.cue(46.65, () => triggerMechanism(3)); // Slides 3 HLM scatter screens into phase + pops up Golden Regression Crest!

  // Shot 6 (50.5 - 60.0s): Station 5 Stair Leap -> Zhouyi Hexagram Banner -> 3D Drone Launch -> 55.5s Panorama Finale!
  H.cue(50.52, () => {
    window.__papercraft?.place(30.6, 9.6);
    setSprinting(true);
    foldList(stationGroups[4], 0.03, 0.06);
    foldList([...stationGroups.flat(), ...stationBanners.flat(), ...fillHinges], 0.15, 0.012);
  });
  H.cue(51.15, () => triggerJump());
  H.cue(51.95, () => {
    setSprinting(false);
    triggerMechanism(4); // Casts "地天泰" 3D 6-Line Hexagram Banner + spiral incense smoke + confetti!
  });
  H.cue(52.45, () => {
    // Drone takeoff celebration burst!
    H.recordFlap({ size: 0.5, up: true });
    starBursts.spawn([30.8, 2.6, 4.8], { count: 22, speed: [1.0, 2.0], upBoost: 1.2 });
  });
  H.cue(55.0, () => {
    // Grand Finale synchronized bursts across the full 5-chapter panorama (visible right in the 55.5s poster frame!)
    for (const [bx, bz] of [[-26.6, 7.2], [-15.6, -1.8], [0.0, 8.2], [21.4, -1.2], [31.2, 4.2]]) {
      confettiBursts.spawn([bx, 3.6, bz], { count: 16, speed: [1.2, 2.4], upBoost: 1.35, life: [1.3, 2.1] });
      starBursts.spawn([bx, 4.0, bz], { count: 12, speed: [1.1, 2.2], upBoost: 1.4, life: [1.3, 2.1] });
    }
  });

  // Per-shot hero physical walking goals through WalkField
  const trailerHeroGoal = (t) => {
    if (t >= 3.4 && t < 6.8) return [-25.0, 8.6];       // Shot 1: sprint & jump across Wuhan plaza past pigeons
    if (t >= 11.2 && t < 15.3) return [-15.6, -0.15];   // Shot 2: climb west ramp onto elevated Conveyor Catwalk
    if (t >= 20.4 && t < 29.4) return [-3.6, 10.6];     // Shot 3: trek through Rain/Mist & Winter Snow toward Camp
    if (t >= 30.4 && t < 33.4) return [0.0, 10.2];      // Shot 4: step to attention before Camp gatehouse
    if (t >= 40.5 && t < 46.2) return [19.8, 0.2];      // Shot 5: sprint & hop over Lingnan Canal Bridge to HLM terrace
    if (t >= 50.6 && t < 52.2) return [31.4, 3.8];      // Shot 6: climb open timber stairs onto Coordinate Lookout Deck
    return null;
  };

  H.setCameraController((t, _dt, ctx) => {
    const c = evalTrailerCam(t);
    ctx.target.set(c.tgt[0], c.tgt[1], c.tgt[2]);
    ctx.camera.position.set(c.pos[0], c.pos[1], c.pos[2]);
    ctx.camera.lookAt(ctx.target);
    if (c.focusPt) ctx.setFocus(c.focusPt[0], c.focusPt[1], c.focusPt[2]);
    ctx.post.o.focusBand = c.focusBand;
    ctx.post.o.maxBlur = c.maxBlur;
    if (ctx.target.distanceTo(ctx.shadowAt) > 1.5) {
      ctx.shadowAt.copy(ctx.target);
      ctx.fitShadow(ctx.lights, ctx.shadowAt);
    }

    // ---- Dynamic 6-Shot Weather & Mood Arc ----
    if (t < 10.5) {
      // Shot 1: Crisp Clear Day + 5 Cloud Shadows + Leaves + Birds
      H.mixMood('clear');
      applyWeatherWeights({ clear: 1, rain: 0, snow: 0, night: 0, mist: 0 });
    } else if (t < 20.0) {
      // Shot 2: Industrial Afternoon -> Gathering Clouds
      const k = smootherstep(10.5, 12.2, t);
      H.mixMood('clear', 'industrial', k);
      applyWeatherWeights({ clear: 0.75, rain: 0, snow: 0, night: 0, mist: 0.15 * k });
    } else if (t < 25.0) {
      // Shot 3a (20.0 - 25.0s): Slanted Paper Rain Streaks + Rolling Low Mist!
      const k = smootherstep(20.0, 21.4, t);
      H.mixMood('industrial', 'rain', k);
      applyWeatherWeights({ clear: 0.1 * (1 - k), rain: k, snow: 0, night: 0.08 * k, mist: 0.15 + 0.85 * k });
    } else if (t < 30.0) {
      // Shot 3b (25.0 - 30.0s): Rain smoothly transforms into Tumbling 12-Point Cut-Paper Snowflakes!
      const k = smootherstep(25.0, 26.8, t);
      H.mixMood('rain', 'snow', k);
      applyWeatherWeights({ clear: 0.08 * k, rain: 1 - k, snow: k, night: 0.12, mist: lerp(1.0, 0.35, k) });
    } else if (t < 40.0) {
      // Shot 4 (30.0 - 40.0s): Starlight Night + 18 Practical Lamps + Glowing Fireflies + Lingering Snow!
      const k = smootherstep(30.0, 31.6, t);
      H.mixMood('snow', 'night', k);
      applyWeatherWeights({ clear: 0, rain: 0, snow: 0.25 * (1 - k), night: lerp(0.15, 1.0, k), mist: 0.25 });
    } else if (t < 50.5) {
      // Shot 5 (40.0 - 50.5s): Golden Lingnan Dawn Breaks Through Morning Mist + Kapok Petals!
      const k = smootherstep(40.0, 42.2, t);
      H.mixMood('night', 'golden', k);
      applyWeatherWeights({ clear: k, rain: 0, snow: 0, night: 1 - k, mist: lerp(0.55, 0.12, smootherstep(40.0, 45.0, t)) });
    } else {
      // Shot 6 (50.5 - 60.0s): Full Golden Daylight + Cloud Shadows + Crane Flock Panorama!
      const k = smootherstep(50.5, 53.5, t);
      H.mixMood('golden', 'clear', k * 0.55);
      applyWeatherWeights({ clear: 1, rain: 0, snow: 0, night: 0, mist: 0 });
    }

    // Drive hero walking through WalkField
    const P = window.__papercraft;
    const goal = trailerHeroGoal(t);
    if (P && P.heroPos && goal) {
      const dx = goal[0] - P.heroPos.x;
      const dz = goal[1] - P.heroPos.z;
      if (Math.hypot(dx, dz) > 0.42) P.steer(dx, dz);
      else P.steer(null);
    } else if (P) {
      P.steer(null);
    }
  });
}

H.start();
if (H.v2 && window.__papercraft) {
  window.__papercraft.v2 = H.v2;
  window.__papercraft.trailerContinuity = H.trailerContinuity || null;
}
