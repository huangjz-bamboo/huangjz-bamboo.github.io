// 《纸上田野：N = 1》 — 3D Multi-Card Paper Hero Puppet ("京竺")
// Follows references/mechanisms.md section 12 & motion.md section 8:
// - 15 named die-cut cards in T-construction (frontal card + trimmed profile card behind it, no line cutting the face)
// - Reads from front, side, and back; yaws smoothly to face walking direction
// - Slate-grey sweatshirt with cream collar & terracotta "N=1" field pocket badge, dark glasses frame, short black hair,
//   olive-taupe field trousers, swinging arms + kraft field-notebook in right hand, canvas field-pack on back
// - Strictly layered with air gaps so __papercraft.clips() returns ZERO card-into-card intersections standing or walking!

import * as P2 from './lib/paperkit-2d.js';
import { makeCard } from './lib/paperkit-3d.js';
import { C } from './palette.js';

const D = P2.draw2;

export function createHeroDoll(H) {
  const g = new H.THREE.Group();
  const body = new H.THREE.Group();
  g.add(body);

  const PROFILE = -Math.PI / 2; // profile card: local +x points forward (+z)
  const T = 0.048;              // card stock thickness
  const GAP = 0.034;            // air clearance between parallel layers
  const SIDE = 0.018;           // lateral clearance between swinging limbs and torso

  const card = ([pts, paint], seed, { x = 0, y = 0, z = 0, ry = 0, parent = body, back = 'mirror', name = '', cut = null } = {}) => {
    const m = makeCard(pts, {
      paint,
      paper: H.paper,
      thickness: T,
      edgeWidth: 0.038,
      pxPerUnit: 68,
      seed,
      back,
      folds: [],
      geomPts: cut,
    });
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.name = name;
    parent.add(m);
    return m;
  };

  const ext = ([pts]) => pts.reduce(
    (e, [x, y]) => ({
      x0: Math.min(e.x0, x),
      x1: Math.max(e.x1, x),
      y0: Math.min(e.y0, y),
      y1: Math.max(e.y1, y),
    }),
    { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity },
  );

  // Place a profile card so its frontmost edge (+x in local outline) stays GAP behind a frontal card at z0
  const behind = (piece, z0) => z0 - T / 2 - GAP - ext(piece).x1;

  // Clip polygon `pts` along axis k (1 = y, 0 = x) to [lo, hi]
  const band = (pts, lo, hi, k = 1) => [[lo, 1], [hi, -1]].reduce((poly, [v, s]) => {
    const out = [];
    const ok = (p) => s * (p[k] - v) >= 0;
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length];
      if (ok(a)) out.push(a);
      if (ok(a) !== ok(b)) {
        const t = (v - a[k]) / (b[k] - a[k]);
        out.push(k ? [a[0] + (b[0] - a[0]) * t, v] : [v, a[1] + (b[1] - a[1]) * t]);
      }
    });
    return out;
  }, pts);

  const plainBack = (col) => (P) => {
    P.gradient(P2.shade(col, 0.08), P2.shade(col, -0.1), 0.5);
    P.felt(0.5);
    P.innerShade(P2.shade(col, -0.5), { alpha: 0.25, blurPx: 8 });
  };

  // Z planes (front to back): hairCrown (0.17), face (0.09), torso/arms (0.0), legs (-0.17)
  const Z = { hair: 0.17, face: 0.09, torso: 0, legs: -0.17 };

  // 1. Torso: Slate-grey crewneck sweatshirt with cream collar V-insert, chest badge & ribbed hem
  const torsoFront = P2.drawnPiece((gg, ink) => {
    gg.fillStyle = ink(C.heroSweatshirt);
    D.rect(gg, -0.37, 0, 0.74, 1.24, 0.2);
    // Ribbed hem band
    gg.fillStyle = ink(P2.shade(C.heroSweatshirt, -0.16));
    D.rect(gg, -0.36, 0, 0.72, 0.14, 0.05);
    // Cream shirt collar & V-stitch
    gg.fillStyle = ink(C.creamCore);
    D.poly(gg, [[-0.22, 1.24], [0.22, 1.24], [0.09, 1.06], [-0.09, 1.06]]);
    // Field pocket & terracotta N=1 tag
    gg.fillStyle = ink(P2.shade(C.heroSweatshirt, -0.2), 'print');
    D.rect(gg, 0.08, 0.72, 0.19, 0.21, 0.04);
    gg.fillStyle = ink(C.terracotta);
    D.rect(gg, 0.1, 0.86, 0.15, 0.07, 0.02);
    gg.fillStyle = ink(C.gold, 'print');
    D.ell(gg, -0.16, 0.88, 0.032, 0.032);
  }, { w: 0.84, h: 1.28, name: 'sweatshirt' });

  const torsoY = 0.80;
  const tx = ext(torsoFront);
  const torsoTop = torsoY + tx.y1;
  card(torsoFront, 401, {
    y: torsoY,
    z: Z.torso,
    back: plainBack(P2.shade(C.heroSweatshirt, -0.08)),
    name: 'sweatshirt',
  });

  const torsoSidePiece = P2.drawnPiece((gg, ink) => {
    gg.fillStyle = ink(C.heroSweatshirtSide);
    D.rect(gg, -0.22, 0, 0.44, 1.20, 0.16);
    gg.fillStyle = ink(P2.shade(C.heroSweatshirtSide, -0.2), 'print');
    D.rect(gg, -0.02, 0.08, 0.04, 1.04);
    D.rect(gg, -0.21, 0, 0.42, 0.13, 0.04);
  }, { w: 0.52, h: 1.24, name: 'sweatshirt side' });

  const TORSO_DEPTH = 0.30;
  const torsoSideZ = behind(torsoSidePiece, Z.torso);
  const torsoBackZ = Z.torso - T / 2 - GAP - TORSO_DEPTH;
  card(torsoSidePiece, 402, {
    y: torsoY + 0.01,
    z: torsoSideZ,
    ry: PROFILE,
    name: 'sweatshirt side',
    cut: band(torsoSidePiece[0], torsoBackZ - torsoSideZ, 9, 0),
  });

  // 2. Legs: Olive-taupe field trousers + dark shoes with cream soles, on hip pivots spaced clear of torso side card
  const legFront = (i) => P2.drawnPiece((gg, ink) => {
    gg.fillStyle = ink(C.heroTrousers);
    D.rect(gg, -0.105, 0.19, 0.21, 0.77, 0.05);
    gg.fillStyle = ink(C.heroShoe);
    D.rect(gg, -0.12, 0.04, 0.24, 0.18, 0.06);
    gg.fillStyle = ink(C.creamCore);
    D.rect(gg, -0.12, 0, 0.24, 0.055, 0.02);
  }, { w: 0.3, h: 1.0, name: `leg ${i}` });

  const legSide = (i) => P2.drawnPiece((gg, ink) => {
    gg.fillStyle = ink(P2.shade(C.heroTrousers, -0.08));
    D.rect(gg, -0.1, 0.19, 0.2, 0.77, 0.05);
    gg.fillStyle = ink(C.heroShoe);
    D.rect(gg, -0.1, 0.04, 0.29, 0.18, 0.07);
    gg.fillStyle = ink(C.creamCore);
    D.rect(gg, -0.1, 0, 0.29, 0.055, 0.02);
  }, { w: 0.46, h: 1.0, name: `leg ${i} side` });

  const hipX = ext(legFront(0)).x1 + T / 2 + SIDE;
  const legs = [-hipX, hipX].map((x, i) => {
    const hip = new H.THREE.Group();
    hip.position.set(x, 0.96, Z.legs);
    body.add(hip);
    const side = legSide(i);
    card(legFront(i), 410 + i, { y: -0.96, parent: hip, name: `leg ${i}` });
    card(side, 420 + i, { y: -0.96, z: behind(side, 0), ry: PROFILE, parent: hip, name: `leg ${i} side` });
    return hip;
  });

  // 3. Head: Readable warm-light face with glasses frame & friendly expression, hair printed on back
  const facePiece = P2.drawnPiece((gg, ink) => {
    // Face silhouette + ears
    gg.fillStyle = ink(C.heroSkin);
    D.ell(gg, 0, 0.40, 0.36, 0.39);
    D.ell(gg, -0.35, 0.38, 0.06, 0.08);
    D.ell(gg, 0.35, 0.38, 0.06, 0.08);
    // Hairline fringe at top of face card
    gg.fillStyle = ink(C.heroHair);
    D.poly(gg, [[-0.34, 0.56], [-0.24, 0.74], [0, 0.79], [0.24, 0.74], [0.34, 0.56], [0.16, 0.60], [-0.08, 0.58]]);
    // Warm cheek dabs
    gg.fillStyle = ink('#df9c7e', 'print');
    D.ell(gg, -0.20, 0.29, 0.045, 0.028);
    D.ell(gg, 0.20, 0.29, 0.045, 0.028);
    // Rectangular glasses frame (signature sociologist / researcher detail!)
    gg.fillStyle = ink(C.ink, 'print');
    D.rect(gg, -0.26, 0.33, 0.20, 0.14, 0.03);
    D.rect(gg, 0.06, 0.33, 0.20, 0.14, 0.03);
    D.rect(gg, -0.07, 0.39, 0.14, 0.03);
    // Pale paper lens interior + dark pupils
    gg.fillStyle = ink('#f9eedb', 'print');
    D.rect(gg, -0.235, 0.355, 0.15, 0.09, 0.02);
    D.rect(gg, 0.085, 0.355, 0.15, 0.09, 0.02);
    gg.fillStyle = ink(C.ink, 'print');
    D.ell(gg, -0.15, 0.40, 0.034, 0.04);
    D.ell(gg, 0.15, 0.40, 0.034, 0.04);
    // Eyebrows & calm smile
    D.rect(gg, -0.22, 0.50, 0.13, 0.026, 0.01);
    D.rect(gg, 0.09, 0.50, 0.13, 0.026, 0.01);
    gg.fillStyle = ink('#984c36', 'print');
    D.rect(gg, -0.075, 0.19, 0.15, 0.032, 0.015);
  }, { w: 0.88, h: 0.84, name: 'face' });

  const faceY = 1.92;
  const hairCapY = 2.48;
  card(facePiece, 404, { y: faceY, z: Z.face, back: plainBack(C.heroHair), name: 'face' });

  const headSide = P2.drawnPiece((gg, ink) => {
    gg.fillStyle = ink(P2.shade(C.heroSkin, -0.04));
    D.ell(gg, 0.04, 0.32, 0.23, 0.28);
    // Clean short hair back & sideburn (compact depth & height so back edge never projects above hair front at 47 deg!)
    gg.fillStyle = ink(C.heroHair);
    D.ell(gg, -0.04, 0.36, 0.17, 0.18);
    D.rect(gg, 0.0, 0.28, 0.06, 0.14, 0.02);
    // Glasses temple arm & eye in profile
    gg.fillStyle = ink(C.ink, 'print');
    D.rect(gg, 0.04, 0.34, 0.20, 0.03);
    D.ell(gg, 0.19, 0.33, 0.028, 0.038);
  }, { w: 0.54, h: 0.58, name: 'head side' });

  const headSideY = 1.90;
  const headSideZ = behind(headSide, Z.face);
  const headBackZ = headSideZ + ext(headSide).x0;
  card(headSide, 405, {
    y: headSideY,
    z: headSideZ,
    ry: PROFILE,
    name: 'head side',
    cut: band(headSide[0], torsoTop + GAP - headSideY, 0.48),
  });

  // 4. Short Neat Black Hair Crown (frontal crown card with hair back; completely covers headSide from 47 deg front view!)
  const hairCrownFront = P2.drawnPiece((gg, ink) => {
    gg.fillStyle = ink(C.heroHair);
    D.rect(gg, -0.35, 0, 0.70, 0.28, 0.12);
    D.ell(gg, -0.02, 0.27, 0.33, 0.18);
    gg.fillStyle = ink(P2.shade(C.heroHair, 0.16), 'print');
    D.rect(gg, -0.20, 0.19, 0.28, 0.035, 0.015);
  }, { w: 0.78, h: 0.50, name: 'hair front' });

  card(hairCrownFront, 406, { y: hairCapY, z: Z.hair, back: plainBack(C.heroHair), name: 'hair front' });

  // 5. Arms on shoulder pivots right beside the sweatshirt edge + kraft field-notebook in right hand
  const armPiece = (col, nm) => P2.drawnPiece((gg, ink) => {
    gg.fillStyle = ink(col);
    D.rect(gg, -0.095, 0.14, 0.19, 0.66, 0.085);
    gg.fillStyle = ink(C.creamCore);
    D.rect(gg, -0.095, 0.12, 0.19, 0.07, 0.03);
    gg.fillStyle = ink(C.heroSkin);
    D.ell(gg, 0, 0.075, 0.082, 0.075);
  }, { w: 0.28, h: 0.84, name: nm });

  const shoulderX = tx.x1 + ext(armPiece(C.heroSweatshirt, 'arm')).x1 + SIDE;
  const arms = [-shoulderX, shoulderX].map((x, i) => {
    const sh = new H.THREE.Group();
    sh.position.set(x, 1.96, Z.torso);
    body.add(sh);
    const side = armPiece(C.heroSweatshirtSide, `arm ${i} side`);
    card(armPiece(C.heroSweatshirt, `arm ${i}`), 430 + i, { y: -0.78, parent: sh, name: `arm ${i}` });
    card(side, 440 + i, { y: -0.78, z: behind(side, 0), ry: PROFILE, parent: sh, name: `arm ${i} side` });
    return sh;
  });

  // Kraft field-notebook / survey clipboard hanging below right hand (never crosses arm or leg!)
  const notebook = P2.drawnPiece((gg, ink) => {
    gg.fillStyle = ink(C.kraft);
    D.rect(gg, -0.18, 0, 0.36, 0.42, 0.04);
    gg.fillStyle = ink(C.creamCore);
    D.rect(gg, -0.13, 0.05, 0.26, 0.30, 0.02);
    gg.fillStyle = ink(C.terracotta, 'print');
    D.rect(gg, -0.09, 0.25, 0.18, 0.045);
    gg.fillStyle = ink(C.inkSoft, 'print');
    D.rect(gg, -0.09, 0.18, 0.16, 0.025);
    D.rect(gg, -0.09, 0.12, 0.13, 0.025);
  }, { w: 0.46, h: 0.48, name: 'field notebook' });

  card(notebook, 450, {
    y: -0.78 - GAP - ext(notebook).y1,
    ry: PROFILE,
    parent: arms[1],
    name: 'field notebook',
  });

  // 6. Field Survey Backpack on the back (trimmed & offset clear of torsoSide and headSide)
  const packArt = (isSide) => P2.drawnPiece((gg, ink) => {
    // Rolled survey map tube poking out top
    gg.fillStyle = ink(C.creamWall);
    D.rect(gg, isSide ? -0.08 : -0.22, 0.72, isSide ? 0.16 : 0.44, 0.16, 0.06);
    gg.fillStyle = ink(C.heroPack);
    D.rect(gg, isSide ? -0.19 : -0.28, 0, isSide ? 0.38 : 0.56, 0.76, 0.09);
    gg.fillStyle = ink(P2.shade(C.heroPack, -0.22));
    D.rect(gg, isSide ? -0.18 : -0.26, 0.44, isSide ? 0.36 : 0.52, 0.26, 0.06);
    gg.fillStyle = ink(C.gold, 'print');
    D.rect(gg, -0.05, 0.38, 0.10, 0.08, 0.02);
  }, { w: 0.66, h: 0.96, name: isSide ? 'pack side' : 'pack' });

  const packSide = packArt(true);
  const ps = ext(packSide);
  const packY = 1.00;
  const PACK_DEPTH = 0.22;
  const packSideZ = torsoBackZ - GAP - ps.x1;
  const packBackZ = Math.min(packSideZ + ps.x1 - PACK_DEPTH - GAP - T / 2, headBackZ - T / 2 - GAP);
  card(packSide, 461, {
    x: T + SIDE,
    y: packY,
    z: packSideZ,
    ry: PROFILE,
    name: 'pack side',
    cut: band(packSide[0], ps.x1 - PACK_DEPTH, 9, 0),
  });
  card(packArt(false), 460, {
    y: packY,
    z: packBackZ,
    name: 'pack',
  });

  // Distance-driven linear-stance / smooth-swing gait (motion.md section 8: zero foot skating, subtle hop)
  const legLen = 0.96 * 1.18;
  const stepLen = 1.18;
  const R = stepLen / (2 * legLen);
  const legAngle = (ph, gait) => {
    const u = (ph / Math.PI) % 2;
    const A = gait * R;
    if (u >= 1) return A * (3 - 2 * u);
    const e = u * u * (3 - 2 * u);
    return A * (2 * e - 1);
  };

  g.userData.stride = (walked, gait, jumpOffset = 0) => {
    const ph = (walked / stepLen) * Math.PI;
    if (jumpOffset > 0.08) {
      // Crisp mid-air stride tuck during Paper Hop (bounded safely so 0 card-into-card clips!)
      const air = Math.min(1, jumpOffset / 0.9);
      legs[0].rotation.x = -0.36 * air;
      legs[1].rotation.x = 0.28 * air;
      arms[0].rotation.x = -0.34 * air;
      arms[1].rotation.x = 0.16 * air;
      body.position.y = 0;
      return;
    }
    const gClamped = Math.min(1.12, gait);
    const l0 = legAngle(ph, gClamped);
    const l1 = legAngle(ph + Math.PI, gClamped);
    legs[0].rotation.x = -l0;
    legs[1].rotation.x = -l1;
    arms[0].rotation.x = l0 * 0.65;
    arms[1].rotation.x = l1 * 0.65 * 0.32; // notebook hand swings calmly
    body.position.y = Math.abs(Math.sin(ph)) * 0.045 * gClamped;
  };

  return g;
}
