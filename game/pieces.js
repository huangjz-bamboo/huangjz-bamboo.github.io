// 《纸上田野：N = 1》 — Custom Biographical Papercraft Pieces & Walkable Built Ground
// Every silhouette and multi-layer collage print is authored specifically for Huang Jingzhu's five life chapters.
// Zero countryside cottage/sheep/river imports. Follows SKILL.md Laws 1-10, structures.md 0-6, procedural-art.md 3.

import * as THREE from './vendor/three.module.min.js';
import * as P2 from './lib/paperkit-2d.js';
import {
  makeCard,
  crossCard,
  layeredCard,
  fanCard,
  boxFold,
  prismFold,
  platform,
  extrudedLayerStack,
} from './lib/paperkit-3d.js';
import { Spring } from './lib/paper-motion.js';
import { C, HEXAGRAMS } from './palette.js';

const D = P2.draw2;
const smooth01 = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const EDGE = 0.14;

// ---- Shared Paper Collage Helpers ----------------------------------------------------------------------------------

export function starPoints(outerR = 1.0, innerR = 0.42, points = 5, cy = 0) {
  const pts = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    // Counter-clockwise winding starting from top point (90 deg)
    const a = Math.PI / 2 + (i * Math.PI) / points;
    pts.push([Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

export function paintPlanks(baseCol, n = 6, vertical = false, accentNail = C.inkSoft) {
  return (P) => {
    const { box, r } = P;
    P.gradient(P2.shade(baseCol, 0.1), P2.shade(baseCol, -0.12), 0.45);
    P.felt(0.55);
    P.layer((g) => {
      for (let i = 0; i < n; i++) {
        const f0 = i / n;
        const f1 = (i + 1) / n;
        g.fillStyle = i % 2 === 0 ? P2.shade(baseCol, 0.06) : P2.shade(baseCol, -0.07);
        if (vertical) {
          const x = box.x0 + box.w * f0 + box.w * 0.01;
          const w = box.w * (f1 - f0) - box.w * 0.02;
          g.fillRect(x, box.y0 - 0.5, w, box.h + 1);
        } else {
          const y = box.y0 + box.h * f0 + box.h * 0.012;
          const h = box.h * (f1 - f0) - box.h * 0.024;
          g.fillRect(box.x0 - 0.5, y, box.w + 1, h);
        }
      }
    }, baseCol, { lip: 0.75, shadow: 0.75, depth: 0.75 });
    P.marks('hatch', { color: P2.shade(baseCol, -0.35), alpha: 0.25, size: 0.07, angle: vertical ? 1.52 : 0.06 });
    P.draw((g) => {
      g.fillStyle = P2.rgba(accentNail, 0.55);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const rad = Math.max(0.03, Math.min(box.w, box.h) * 0.018);
        if (vertical) {
          const x = box.x0 + box.w * t;
          D.ell(g, x, box.y0 + box.h * 0.12, rad, rad);
          D.ell(g, x, box.y1 - box.h * 0.12, rad, rad);
        } else {
          const y = box.y0 + box.h * t + (r() - 0.5) * 0.02;
          D.ell(g, box.x0 + box.w * 0.1, y, rad, rad);
          D.ell(g, box.x1 - box.w * 0.1, y, rad, rad);
        }
      }
    });
    P.innerShade(P2.shade(baseCol, -0.55), { alpha: 0.28, blurPx: 8 });
  };
}

function paintWindowGrid(P, windows, frameCol, paneCol = C.windowGlow, sillCol = C.stone) {
  // windows: [{ x, y, w, h, arched }]
  P.layer((g) => {
    for (const win of windows) {
      g.fillStyle = frameCol;
      if (win.arched) {
        D.rect(g, win.x, win.y, win.w, win.h * 0.72, 0.04);
        D.ell(g, win.x + win.w / 2, win.y + win.h * 0.72, win.w / 2, win.h * 0.28);
      } else {
        D.rect(g, win.x, win.y, win.w, win.h, 0.04);
      }
      g.fillStyle = sillCol;
      D.rect(g, win.x - 0.08, win.y - 0.1, win.w + 0.16, 0.11, 0.02);
    }
  }, frameCol, { lip: 0.85, shadow: 0.9, depth: 0.85 });

  // Warm lit window panes + mullions
  P.layer((g) => {
    for (const win of windows) {
      const pad = 0.09;
      const pw = (win.w - pad * 3) / 2;
      const ph = (win.h * (win.arched ? 0.72 : 1) - pad * 3) / 2;
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 2; c++) {
          const px = win.x + pad + c * (pw + pad);
          const py = win.y + pad + r * (ph + pad);
          g.fillStyle = r === 1 ? P2.shade(paneCol, 0.12) : paneCol;
          D.rect(g, px, py, pw, ph, 0.02);
        }
      }
    }
  }, paneCol, { lip: 0.5, shadow: 0.4, depth: 0.6 });

  P.glow((gc) => {
    for (const win of windows) {
      D.rect(gc, win.x + 0.08, win.y + 0.08, win.w - 0.16, win.h * (win.arched ? 0.78 : 1) - 0.16, 0.03);
    }
  });
}

// ====================================================================================================================
// STATION 1 — 武汉 · 湖北大学 (2015–2019): Campus Hall, Marketing Fan Boards, Notice Board, Platanus Trees
// ====================================================================================================================

export function buildWuhanHall({ paper, seed = 101, print = {} } = {}) {
  const w = 6.4, d = 4.3, wallH = 3.85, roofH = 2.25;
  const paintFront = (P) => {
    const { box } = P;
    P.gradient(P2.shade(C.creamWall, 0.08), P2.shade(C.creamWall, -0.09), 0.45);
    P.felt(0.55);
    P.marks('brick', { color: P2.shade(C.stone, -0.25), alpha: 0.25, size: 0.09 });
    // Stone plinth base & terracotta frieze band
    P.layer((g) => {
      g.fillStyle = C.stone;
      g.fillRect(box.x0 - 0.5, box.y0 - 0.5, box.w + 1, 0.68);
      g.fillStyle = C.terracotta;
      g.fillRect(box.x0 - 0.5, wallH - 0.36, box.w + 1, 0.22);
      // Four vertical pilaster strips
      g.fillStyle = P2.shade(C.creamWall, 0.12);
      for (const px of [-2.75, -1.12, 0.84, 2.47]) {
        g.fillRect(px, 0.64, 0.28, wallH - 1.0);
      }
    }, C.stone, { lip: 0.9, rim: 0.4, depth: 0.9 });

    // Central arched campus portal
    P.layer((g) => {
      g.fillStyle = C.terracottaDeep;
      D.rect(g, -0.72, 0, 1.44, 1.55, 0.05);
      D.ell(g, 0, 1.55, 0.72, 0.46);
      g.fillStyle = C.jadeDeep;
      D.rect(g, -0.52, 0, 1.04, 1.42, 0.03);
      D.ell(g, 0, 1.42, 0.52, 0.34);
      g.fillStyle = C.gold;
      D.rect(g, -0.04, 0, 0.08, 1.72);
    }, C.terracottaDeep, { lip: 0.9, shadow: 1.0, depth: 0.95 });

    paintWindowGrid(P, [
      { x: -2.35, y: 1.95, w: 0.98, h: 1.18, arched: true },
      { x: -2.35, y: 0.82, w: 0.98, h: 0.86, arched: false },
      { x: 1.37, y: 1.95, w: 0.98, h: 1.18, arched: true },
      { x: 1.37, y: 0.82, w: 0.98, h: 0.86, arched: false },
      { x: -0.52, y: 2.32, w: 1.04, h: 0.96, arched: true },
    ], C.terracottaDeep);

    P.innerShade(P2.shade(C.stoneDark, -0.35), { alpha: 0.3, blurPx: 9 });
  };

  const paintGable = (P) => {
    const { box } = P;
    P.gradient(P2.shade(C.creamWall, 0.04), P2.shade(C.creamWall, -0.14), 0.4);
    P.felt(0.55);
    P.layer((g) => {
      g.fillStyle = C.stone;
      g.fillRect(box.x0 - 0.5, 0, box.w + 1, 0.65);
    }, C.stone, { lip: 0.8 });
    paintWindowGrid(P, [
      { x: box.x0 + box.w * 0.34, y: 1.45, w: box.w * 0.32, h: 1.22, arched: true },
    ], C.terracottaDeep);
    // Circular gable vent rosette
    P.layer((g) => {
      g.fillStyle = C.terracotta;
      D.ell(g, box.x0 + box.w * 0.5, wallH + roofH * 0.46, 0.38, 0.38);
      g.fillStyle = C.creamCore;
      D.ell(g, box.x0 + box.w * 0.5, wallH + roofH * 0.46, 0.2, 0.2);
    }, C.terracotta, { lip: 0.8, shadow: 0.8 });
    P.innerShade(P2.shade(C.stoneDark, -0.4), { alpha: 0.32, blurPx: 9 });
  };

  const paintRoof = (P) => {
    P.fill(P2.shade(C.terracotta, -0.1));
    P2.scallopTiles(P, P.box, { color: C.terracotta, rows: 6 });
    P.innerShade(C.terracottaDeep, { alpha: 0.28, blurPx: 8 });
  };

  const g = boxFold({
    w, d, wallH, roofH, overhang: 0.28, paper, seed, print,
    paints: { front: paintFront, gable: paintGable, roof: paintRoof },
  });

  // Campus clock-gable finial riding the roof ridge
  const crestPts = [[-0.85, 0], [0.85, 0], [0.72, 0.78], [0, 1.24], [-0.72, 0.78]];
  const crest = makeCard(crestPts, {
    paper, seed: seed + 19, thickness: 0.08, edgeWidth: 0.06, folds: ['bottom'],
    pxPerUnit: print.pxPerUnit ?? 52, effects: print.effects ?? 1,
    paint: (P) => {
      P.gradient(C.creamCore, C.creamWall, 0.4);
      P.felt(0.5);
      P.layer((gg) => {
        gg.fillStyle = C.terracotta;
        D.poly(gg, [[-0.82, 0.72], [0, 1.20], [0.82, 0.72], [0.68, 0.60], [0, 1.02], [-0.68, 0.60]]);
        gg.fillStyle = C.ink;
        D.ell(gg, 0, 0.48, 0.30, 0.30);
        gg.fillStyle = C.goldBright;
        D.ell(gg, 0, 0.48, 0.22, 0.22);
        gg.fillStyle = C.ink;
        D.rect(gg, -0.02, 0.48, 0.04, 0.14);
        D.rect(gg, 0, 0.46, 0.11, 0.035);
      }, C.terracotta, { lip: 0.85, shadow: 0.85 });
    },
  });
  crest.position.set(0, -0.12, 0);
  g.userData.ridge.add(crest);
  return g;
}

export function buildChartFanBoard({ paper, seed = 115, variant = 0, print = {} } = {}) {
  // Marketing challenge display board (fanCard): wooden easel legs + cream display board + bar chart + 1st-prize gold ribbon
  const pts = P2.fromDrawing((g) => {
    D.rect(g, -1.35, 0.55, 2.7, 2.25, 0.14);
    D.rect(g, -1.05, 0, 0.24, 0.75);
    D.rect(g, 0.81, 0, 0.24, 0.75);
    D.rect(g, -1.15, 0.28, 2.3, 0.16);
    if (variant === 0) D.ell(g, 1.02, 2.52, 0.42, 0.42); // Gold 1st-prize rosette corner
  }, { w: 3.1, h: 3.1, name: 'chartBoard' });

  const paint = (P) => {
    P.fill(C.kraftDark);
    P.felt(0.5);
    // Cream presentation sheet mounted on easel
    P.layer((g) => {
      g.fillStyle = C.creamCore;
      D.rect(g, -1.24, 0.66, 2.48, 2.02, 0.1);
      g.fillStyle = variant === 0 ? C.terracotta : C.jade;
      D.rect(g, -1.12, 2.34, 2.0, 0.22, 0.04);
    }, C.creamCore, { lip: 0.9, rim: 0.5, shadow: 0.95 });

    // Comparative marketing bar chart (4 chunky paper bars)
    const bars = variant === 0
      ? [[-0.95, 0.62, C.slateBlue], [-0.45, 0.96, C.jade], [0.05, 1.24, C.terracotta], [0.55, 1.48, C.gold]]
      : [[-0.95, 0.85, C.jade], [-0.45, 1.32, C.terracotta], [0.05, 1.05, C.gold], [0.55, 1.42, C.slateBlue]];
    P.layer((g) => {
      for (const [bx, bh, col] of bars) {
        g.fillStyle = col;
        D.rect(g, bx, 0.82, 0.36, bh, 0.04);
      }
      // Baseline rule
      g.fillStyle = C.ink;
      D.rect(g, -1.08, 0.76, 2.16, 0.06);
    }, C.terracotta, { lip: 0.9, shadow: 0.85, depth: 0.85 });

    if (variant === 0) {
      // 1st-Prize Gold Rosette Ribbon ("湖北省营销策划挑战赛一等奖")
      P.layer((g) => {
        g.fillStyle = C.terracotta;
        D.poly(g, [[0.86, 2.25], [0.74, 1.78], [0.94, 1.90], [1.02, 2.25]]);
        D.poly(g, [[1.02, 2.25], [1.12, 1.90], [1.30, 1.78], [1.18, 2.25]]);
        g.fillStyle = C.goldBright;
        D.ell(g, 1.02, 2.50, 0.34, 0.34);
        g.fillStyle = C.terracottaDeep;
        D.ell(g, 1.02, 2.50, 0.18, 0.18);
      }, C.goldBright, { lip: 1.0, shadow: 1.0 });
    }
    P.innerShade(C.kraftDark, { alpha: 0.25, blurPx: 7 });
  };

  return fanCard(pts, {
    paper,
    seed,
    paint,
    thickness: 0.08,
    edgeWidth: 0.06,
    pxPerUnit: print.pxPerUnit ?? 52,
    effects: print.effects ?? 1,
    rear: { scale: 1.08, shift: 0.16, dz: -0.34, tone: 0.86 },
  });
}

export function makeClubNoticeBoard() {
  // "爱知行动社" five-star campus society bulletin board
  return P2.drawnPiece((g, ink) => {
    g.fillStyle = ink(C.kraftDark);
    D.rect(g, -1.18, 0, 0.22, 2.45);
    D.rect(g, 0.96, 0, 0.22, 2.45);
    D.rect(g, -1.32, 0.82, 2.64, 1.65, 0.08);
    // Roof eave strip
    g.fillStyle = ink(C.jade);
    D.poly(g, [[-1.46, 2.40], [0, 2.74], [1.46, 2.40], [1.38, 2.26], [-1.38, 2.26]]);
    // Cork inner board
    g.fillStyle = ink(C.kraft);
    D.rect(g, -1.14, 0.96, 2.28, 1.24, 0.05);
    // Pinned paper posters
    g.fillStyle = ink(C.creamCore);
    D.rect(g, -1.02, 1.12, 0.66, 0.92, 0.03);
    D.rect(g, -0.24, 1.22, 0.62, 0.82, 0.03);
    g.fillStyle = ink(C.terracottaLight);
    D.rect(g, 0.48, 1.08, 0.54, 0.94, 0.03);
    // 5-star society gold badge header
    g.fillStyle = ink(C.goldBright);
    for (let i = -2; i <= 2; i++) D.ell(g, i * 0.22, 2.42, 0.075, 0.075);
  }, { w: 3.1, h: 2.9, name: 'noticeBoard' });
}

export function makePlatanusTree(rnd) {
  // Wuhan sycamore / platanus tree: fat mottled bark trunk + wide lobed canopy with big countable almond leaves
  const h = 7.4 + rnd() * 1.9;
  const w = h * (0.76 + rnd() * 0.1);
  const crownCol = rnd() < 0.55 ? C.platanusA : C.platanusB;
  const pts = P2.roughen(
    P2.shape.radial(rnd, {
      cx: 0,
      cy: h * 0.61,
      rx: w * 0.48,
      ry: h * 0.39,
      lobes: 7 + Math.floor(rnd() * 3),
      depth: 0.17,
      stalk: { w: w * 0.16, base: 0 },
    }),
    rnd,
  );
  const paint = (P) => {
    const { box, r } = P;
    P.gradient(P2.shade(crownCol, 0.14), P2.shade(crownCol, -0.14), 0.5);
    P.felt(0.55);
    // Mottled platanus trunk & spreading limbs
    P.layer((g) => {
      g.fillStyle = '#8b7b65';
      P2.fillLimb(g, 0, 0, 0.05, h * 0.25, 0, h * 0.48, w * 0.18, w * 0.09);
      P2.fillLimb(g, 0, h * 0.34, -w * 0.16, h * 0.48, -w * 0.28, h * 0.66, w * 0.08, w * 0.035);
      P2.fillLimb(g, 0, h * 0.36, w * 0.16, h * 0.50, w * 0.28, h * 0.68, w * 0.08, w * 0.035);
      // Pale platanus bark patches
      g.fillStyle = C.creamWall;
      D.ell(g, -0.04, h * 0.16, w * 0.04, h * 0.045);
      D.ell(g, 0.05, h * 0.27, w * 0.035, h * 0.038);
    }, '#8b7b65', { lip: 0.8, shadow: 0.85 });

    // 20 countable fat leaves in contrasting gold, jade-sage & pale olive
    const accents = [C.gold, C.jadeLight, P2.shade(crownCol, -0.22), C.creamWall];
    P.layer((g) => {
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2 + r() * 0.25;
        const rad = (0.28 + 0.62 * Math.sqrt((i * 7) % 19 / 19)) * 0.88;
        const lx = Math.cos(a) * w * 0.42 * rad;
        const ly = h * 0.61 + Math.sin(a) * h * 0.33 * rad;
        if (ly < h * 0.32) continue;
        g.fillStyle = accents[i % accents.length];
        P2.fillLeaf(g, lx, ly, w * 0.14, a + (r() - 0.5) * 0.7, 0.34);
      }
    }, C.gold, { lip: 0.85, shadow: 0.85, depth: 0.9 });

    P.innerShade(P2.shade(crownCol, -0.55), { alpha: 0.34, blurPx: 10 });
  };
  return [pts, paint];
}

// ====================================================================================================================
// STATION 2 — 深圳 · 富士康 (2019–2020): Sawtooth Workshop, Walkable Conveyor Catwalk, Workflow Boards & Kraft Crates
// ====================================================================================================================

export function buildSawtoothFactory({ paper, seed = 201, print = {} } = {}) {
  const w = 7.4, d = 4.6, h = 3.65;
  const footprint = [[-w / 2, 0], [w / 2, 0], [w / 2, -d], [-w / 2, -d]];

  const paintWall = (P) => {
    const { box } = P;
    P.gradient(P2.shade(C.slateBlue, 0.12), P2.shade(C.slateBlue, -0.14), 0.45);
    P.felt(0.5);
    P.marks('panel', { color: C.slateDark, alpha: 0.42, size: 0.16, light: P2.rgba(C.creamCore, 0.42) });
    P.marks('rivet', { color: C.slateDark, alpha: 0.45, size: 0.14, light: P2.rgba(C.creamCore, 0.5) });

    // Concrete base + industrial yellow-gold / dark-ink safety stripe band
    P.layer((g) => {
      g.fillStyle = C.stoneDark;
      g.fillRect(box.x0 - 0.5, 0, box.w + 1, 0.52);
      g.fillStyle = C.gold;
      g.fillRect(box.x0 - 0.5, 0.52, box.w + 1, 0.24);
      g.fillStyle = C.ink;
      for (let sx = box.x0 - 0.5; sx < box.x1 + 0.5; sx += 0.52) {
        D.poly(g, [[sx, 0.52], [sx + 0.24, 0.52], [sx + 0.40, 0.76], [sx + 0.16, 0.76]]);
      }
      // Top cornice beam
      g.fillStyle = C.slatePale;
      g.fillRect(box.x0 - 0.5, h - 0.26, box.w + 1, 0.26);
    }, C.gold, { lip: 0.85, shadow: 0.85 });

    // Loading bay & clerestory workshop windows if wide wall
    if (box.w > 5.5) {
      P.layer((g) => {
        g.fillStyle = C.slateDark;
        D.rect(g, box.x0 + 0.65, 0.52, 1.85, 1.72, 0.05);
        g.fillStyle = C.kraft;
        for (let ry = 0.66; ry < 2.12; ry += 0.28) {
          D.rect(g, box.x0 + 0.78, ry, 1.59, 0.20, 0.02);
        }
      }, C.slateDark, { lip: 0.8, shadow: 0.9 });

      paintWindowGrid(P, [
        { x: box.x0 + 3.0, y: 1.95, w: 1.65, h: 1.08, arched: false },
        { x: box.x0 + 5.05, y: 1.95, w: 1.65, h: 1.08, arched: false },
        { x: box.x0 + 3.0, y: 0.96, w: 1.65, h: 0.74, arched: false },
        { x: box.x0 + 5.05, y: 0.96, w: 1.65, h: 0.74, arched: false },
      ], C.slateDark, C.windowGlow, C.slatePale);
    } else {
      paintWindowGrid(P, [
        { x: box.x0 + box.w * 0.22, y: 1.85, w: box.w * 0.56, h: 1.12, arched: false },
      ], C.slateDark, C.windowGlow, C.slatePale);
    }

    P.innerShade(C.slateDark, { alpha: 0.35, blurPx: 9 });
  };

  const paintLid = (P) => {
    P.gradient(C.slatePale, C.slateBlue, 0.4);
    P.felt(0.5);
    P.marks('panel', { color: C.slateDark, alpha: 0.38, size: 0.18 });
    P.innerShade(C.slateDark, { alpha: 0.3, blurPx: 8 });
  };

  const g = prismFold(footprint, {
    h, roof: 'flat', paper, seed, print,
    paints: { wall: paintWall, roof: paintLid },
  });

  // 3 Sawtooth North-Light Skylight Ridges mounted on the flat workshop lid (`userData.top`)
  const top = g.userData.top;
  if (top) {
    const toothW = (w - 0.8) / 3;
    for (let i = 0; i < 3; i++) {
      const tx = -w / 2 + 0.4 + toothW * (i + 0.5);
      const sawPts = [[-toothW * 0.46, 0], [toothW * 0.46, 0], [toothW * 0.36, 1.32], [-toothW * 0.46, 0.72]];
      const saw = makeCard(sawPts, {
        paper, seed: seed + 31 + i, thickness: 0.08, edgeWidth: 0.05, folds: ['bottom'],
        pxPerUnit: print.pxPerUnit ?? 48, effects: print.effects ?? 1,
        paint: (P) => {
          P.gradient(C.slatePale, C.slateBlue, 0.3);
          P.felt(0.45);
          P.layer((gg) => {
            gg.fillStyle = C.windowGlow;
            D.poly(gg, [[-toothW * 0.36, 0.16], [toothW * 0.30, 0.16], [toothW * 0.24, 1.06], [-toothW * 0.36, 0.62]]);
          }, C.windowGlow, { lip: 0.7, shadow: 0.7 });
          P.glow((gc) => {
            D.poly(gc, [[-toothW * 0.34, 0.18], [toothW * 0.28, 0.18], [toothW * 0.22, 1.02], [-toothW * 0.34, 0.60]]);
          });
        },
      });
      saw.position.set(tx, 0.01, (i - 1) * 0.35);
      top.add(saw);
    }
    // Two riveted sheet-metal roof exhaust stacks for industrial white steam puffs (`paper-life` puffs!)
    const exhaustTops = [];
    for (const [ si, sx, sz ] of [[0, -2.05, -0.85], [1, 1.95, 0.55]]) {
      const stackPts = P2.fromDrawing((gg) => {
        D.rect(gg, -0.34, 0, 0.68, 0.22, 0.03);
        D.rect(gg, -0.22, 0.18, 0.44, 0.92);
        D.rect(gg, -0.30, 1.04, 0.60, 0.16, 0.03);
      }, { w: 0.78, h: 1.28, name: `exhaust-${si}` });
      const stMesh = crossCard(stackPts, {
        paper, seed: seed + 61 + si, thickness: 0.07, edgeWidth: 0.04,
        pxPerUnit: print.pxPerUnit ?? 48, effects: print.effects ?? 1,
        paint: (P) => {
          P.gradient(C.slatePale, C.slateDark, 0.4);
          P.felt(0.5);
          P.layer((gg) => {
            gg.fillStyle = C.terracotta;
            D.rect(gg, -0.23, 0.72, 0.46, 0.14);
          }, C.terracotta, { lip: 0.8 });
        },
      });
      stMesh.position.set(sx, 0.02, sz);
      top.add(stMesh);
      exhaustTops.push({ object: stMesh, offset: [0, 1.24, 0] });
    }
    g.userData.exhaustTops = exhaustTops;
  }
  return g;
}

/**
 * Walkable Elevated Conveyor & Inspection Catwalk (Station 2):
 * Open steel-card posts under a 6.0 x 2.8 level catwalk deck (h = 1.12) with left & right access ramps (run = 2.4).
 * Front lane (z in [-0.75, 1.15]) is completely open for the hero to walk up, across, and down!
 * Back lane (z in [-1.35, -0.85]) carries 3 corrugated kraft crates sliding along the conveyor track on H.onStep!
 */
export function buildConveyorCatwalk({ paper, seed = 220, print = {} } = {}) {
  const deckW = 6.0, deckD = 2.6, h = 1.12, run = 2.4;
  const g = new THREE.Group();
  const thickness = 0.08;
  const base = {
    paper, thickness, edgeWidth: 0.06, back: 'kraft',
    pxPerUnit: print.pxPerUnit ?? 54, effects: print.effects ?? 1,
  };

  // Open truss post-comb outline (gaps cut cleanly down to y = 0, Law 9)
  const trussComb = (wSpan, hh) => P2.fromDrawing((gg) => {
    D.rect(gg, -wSpan / 2, hh - 0.22, wSpan, 0.22);
    const nPosts = 5;
    for (let i = 0; i < nPosts; i++) {
      const px = -wSpan / 2 + (i * (wSpan - 0.26)) / (nPosts - 1);
      D.rect(gg, px, 0, 0.26, hh);
    }
  }, { w: wSpan + 0.12, h: hh + 0.06, name: 'catwalkPosts' });

  const paintSteel = (P) => {
    P.gradient(C.slatePale, C.slateBlue, 0.4);
    P.felt(0.5);
    P.marks('rivet', { color: C.slateDark, alpha: 0.5, size: 0.14 });
    P.innerShade(C.slateDark, { alpha: 0.3, blurPx: 6 });
  };

  const paintCatwalkDeck = (P) => {
    const { box } = P;
    P.gradient(P2.shade(C.slatePale, 0.12), C.slateBlue, 0.45);
    P.felt(0.5);
    // Walkable front walkway plates + yellow safety border + back conveyor roller track
    P.layer((gg) => {
      gg.fillStyle = C.creamWall;
      gg.fillRect(box.x0 + 0.12, box.y0 + 0.12, box.w - 0.24, box.h * 0.62);
      gg.fillStyle = C.gold;
      gg.fillRect(box.x0 + 0.12, box.y0 + box.h * 0.72, box.w - 0.24, 0.12);
      // Conveyor belt rollers along back strip
      gg.fillStyle = C.slateDark;
      gg.fillRect(box.x0 + 0.08, box.y0 + box.h * 0.80, box.w - 0.16, box.h * 0.18);
      gg.fillStyle = C.slatePale;
      for (let rx = box.x0 + 0.25; rx < box.x1 - 0.2; rx += 0.36) {
        gg.fillRect(rx, box.y0 + box.h * 0.82, 0.18, box.h * 0.14);
      }
    }, C.creamWall, { lip: 0.75, shadow: 0.75 });
    P.marks('panel', { color: C.slateDark, alpha: 0.3, size: 0.15 });
  };

  // Central parallel-fold platform (spans z from +deckD/2 down to -deckD/2 by shifting z = +deckD/2)
  const plat = platform({
    w: deckW, d: deckD, h, paper, seed, print,
    facePts: trussComb(deckW, h),
    supportPts: trussComb(deckW * 0.94, h).map(([px, py]) => [px, py - h]),
    paints: { face: paintSteel, deck: paintCatwalkDeck, support: paintSteel },
  });
  plat.position.z = deckD / 2;
  g.add(plat);

  // Left (-x) and Right (+x) walkable access ramps hinged from the ground up to the deck ends
  const rampAngle = Math.atan2(h, run);
  const rampLen = Math.hypot(h, run) + thickness * 1.5;
  const rampW = 1.75; // matches the walkable front walkway lane
  const rampZCenter = 0.22; // aligned with walkable front lane
  const rampPivots = [];

  for (const side of [-1, 1]) {
    const baseG = new THREE.Group();
    baseG.position.set(side * (deckW / 2 + run), 0.015, rampZCenter);
    baseG.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2; // local -z points inward toward deck!
    const pv = new THREE.Group();
    baseG.add(pv);
    const rCard = makeCard(P2.shape.rect(rampW, rampLen), {
      ...base,
      seed: seed + (side > 0 ? 11 : 13),
      paint: paintPlanks(C.slatePale, 7, false, C.slateDark),
      folds: ['bottom'],
    });
    pv.add(rCard);
    g.add(baseG);
    rampPivots.push(pv);
  }

  // Sliding corrugated kraft crates on the back conveyor belt (`plat.userData.deck` frame: z goes 0 -> -deckD)
  const crates = [];
  const cratePts = P2.shape.roundedRect(0.76, 0.72, 0.06);
  const paintCrate = (idx) => (P) => {
    P.gradient(P2.shade(C.kraft, 0.1), P2.shade(C.kraft, -0.14), 0.45);
    P.felt(0.6);
    P.layer((gg) => {
      gg.fillStyle = C.creamCore;
      D.rect(gg, -0.26, 0.36, 0.52, 0.22, 0.03);
      gg.fillStyle = idx === 1 ? C.terracotta : C.jade;
      D.rect(gg, -0.22, 0.46, 0.32, 0.07);
      gg.fillStyle = P2.shade(C.kraftDark, -0.1);
      D.rect(gg, -0.38, 0.30, 0.76, 0.05);
    }, C.creamCore, { lip: 0.8, shadow: 0.8 });
    P.marks('hatch', { color: C.kraftDark, alpha: 0.28, size: 0.08, angle: 0.02 });
  };
  for (let i = 0; i < 3; i++) {
    const cGroup = new THREE.Group();
    const frontC = makeCard(cratePts, { ...base, seed: seed + 40 + i, paint: paintCrate(i), folds: ['bottom'] });
    const sideC = makeCard(cratePts, { ...base, seed: seed + 50 + i, paint: paintCrate(i), folds: ['bottom'] });
    sideC.rotation.y = -Math.PI / 2;
    sideC.position.set(0, 0, -0.38);
    cGroup.add(frontC, sideC);
    cGroup.position.set((i - 1) * 1.85, 0.02, -deckD + 0.46);
    plat.userData.deck.add(cGroup);
    crates.push({ node: cGroup, phase: i / 3 });
  }

  let beltOffset = 0;
  let lastT = 0;
  let boostTimer = 0;
  g.userData.crates = crates;
  g.userData.triggerBoost = (dur = 3.8) => { boostTimer = dur; };
  g.userData.resetCrates = () => { beltOffset = 0; lastT = 0; boostTimer = 0; };
  g.userData.updateCrates = (time) => {
    const dt = Math.max(0, Math.min(0.1, time - lastT));
    lastT = time;
    if (boostTimer > 0) boostTimer = Math.max(0, boostTimer - dt);
    const speedMul = boostTimer > 0 ? 1 + 2.8 * Math.min(1, boostTimer / 0.8) : 1;
    beltOffset += dt * 0.115 * speedMul;
    for (const cr of crates) {
      const u = ((beltOffset + cr.phase) % 1 + 1) % 1;
      // Smooth conveyor travel left to right along the back belt, gently flipping flat at ends
      cr.node.position.x = -deckW * 0.42 + u * deckW * 0.84;
      cr.node.position.y = 0.02 + (boostTimer > 0 ? Math.abs(Math.sin(u * Math.PI * 10)) * 0.08 : 0);
      const edgeFade = Math.min(1, Math.min(u, 1 - u) * 9);
      cr.node.rotation.x = -(1 - edgeFade) * 1.35;
    }
  };

  g.userData.follow = (p) => {
    plat.userData.follow(p);
    const kr = smooth01(0.05, 0.75, p);
    for (const pv of rampPivots) {
      pv.rotation.x = -Math.PI / 2 + rampAngle * kr;
    }
  };
  g.userData.follow(1);

  // Unified WalkField surface: front walkway + left/right ramps walkable; back conveyor belt blocked as a low rail!
  const halfW = deckW / 2;
  g.userData.walk = {
    heightAt: (x, z) => {
      // Back conveyor track acts as a guard wall so hero never walks through sliding crates
      if (Math.abs(x) <= halfW && z < -0.68 && z >= -deckD / 2 - 0.25) return 50;
      // Walkable front catwalk lane & ramps: z in [-0.68, +1.28]
      if (z < -0.68 || z > deckD / 2 + EDGE) return null;
      const ax = Math.abs(x);
      if (ax <= halfW + 0.06) return h + thickness;
      if (ax <= halfW + run + EDGE) {
        const u = Math.max(0, 1 - (ax - halfW) / run);
        return h * u + thickness * u;
      }
      return null;
    },
  };
  g.name = 'conveyor-catwalk';
  return g;
}

export function makeWorkflowStand(stage = 0) {
  // 0: Order clipboard, 1: Sample caliper/gear, 2: Mass-production crates ("订单 → 样品 → 量产")
  return P2.drawnPiece((g, ink) => {
    g.fillStyle = ink(C.slateDark);
    D.rect(g, -0.78, 0, 0.16, 0.45);
    D.rect(g, 0.62, 0, 0.16, 0.45);
    g.fillStyle = ink(C.creamWall);
    D.rect(g, -0.95, 0.36, 1.9, 1.95, 0.12);
    const accent = [C.slateBlue, C.gold, C.terracotta][stage % 3];
    g.fillStyle = ink(accent);
    D.rect(g, -0.82, 1.92, 1.64, 0.24, 0.05);
    if (stage === 0) {
      // Order sheet motif
      g.fillStyle = ink(C.kraft);
      D.rect(g, -0.54, 0.62, 1.08, 1.14, 0.06);
      g.fillStyle = ink(C.creamCore);
      D.rect(g, -0.42, 0.72, 0.84, 0.90, 0.03);
      g.fillStyle = ink(C.terracotta, 'print');
      D.rect(g, -0.30, 1.38, 0.60, 0.08);
      D.rect(g, -0.30, 1.18, 0.48, 0.07);
      D.rect(g, -0.30, 0.98, 0.54, 0.07);
    } else if (stage === 1) {
      // Precision sample gear / gauge motif
      g.fillStyle = ink(C.slateBlue);
      D.ell(g, 0, 1.20, 0.50, 0.50);
      g.fillStyle = ink(C.goldBright);
      D.ell(g, 0, 1.20, 0.28, 0.28);
      g.fillStyle = ink(C.creamWall);
      D.ell(g, 0, 1.20, 0.12, 0.12);
    } else {
      // Mass-production stacked cartons motif
      g.fillStyle = ink(C.kraft);
      D.rect(g, -0.58, 0.64, 0.52, 0.50, 0.04);
      D.rect(g, 0.06, 0.64, 0.52, 0.50, 0.04);
      D.rect(g, -0.26, 1.20, 0.52, 0.50, 0.04);
      g.fillStyle = ink(C.terracotta, 'print');
      D.rect(g, -0.44, 0.88, 0.24, 0.08);
      D.rect(g, 0.20, 0.88, 0.24, 0.08);
      D.rect(g, -0.12, 1.44, 0.24, 0.08);
    }
  }, { w: 2.1, h: 2.45, name: `workflow-${stage}` });
}

export function makeKraftCrateStack(rnd) {
  const tall = rnd() > 0.45;
  return P2.drawnPiece((g, ink) => {
    // Wooden pallet base
    g.fillStyle = ink(C.kraftDark);
    D.rect(g, -1.18, 0, 2.36, 0.24, 0.03);
    // Bottom two cartons
    g.fillStyle = ink(C.kraft);
    D.rect(g, -1.08, 0.22, 1.02, 0.94, 0.06);
    g.fillStyle = ink(P2.shade(C.kraft, -0.08));
    D.rect(g, 0.04, 0.22, 1.04, 0.88, 0.06);
    if (tall) {
      g.fillStyle = ink(P2.shade(C.kraft, 0.08));
      D.rect(g, -0.58, 1.12, 1.08, 0.86, 0.06);
      g.fillStyle = ink(C.creamCore);
      D.rect(g, -0.34, 1.54, 0.52, 0.24, 0.03);
    }
    // Shipping labels & tape strips
    g.fillStyle = ink(C.creamCore);
    D.rect(g, -0.86, 0.68, 0.54, 0.26, 0.03);
    g.fillStyle = ink(C.slateBlue, 'print');
    D.rect(g, 0.28, 0.64, 0.52, 0.16, 0.02);
    g.fillStyle = ink(C.terracotta, 'print');
    D.rect(g, -0.78, 0.78, 0.36, 0.07);
  }, { w: 2.55, h: tall ? 2.15 : 1.35, name: 'crateStack' });
}

// ====================================================================================================================
// STATION 3 — 军营 (2020–2022): Symmetrical Stone Gatehouse + 3D Star Emblem (ZERO Unit Numbers!), Barrier, Poplars
// ====================================================================================================================

export function buildCampGatehouse({ paper, seed = 301, print = {} } = {}) {
  const w = 6.8, d = 3.6, wallH = 4.05, roofH = 1.05;

  const paintGateFront = (P) => {
    const { box } = P;
    P.gradient(P2.shade(C.stone, 0.1), P2.shade(C.stone, -0.12), 0.45);
    P.felt(0.55);
    P.marks('brick', { color: C.stoneDark, alpha: 0.42, size: 0.11 });

    // Symmetrical flanking stone piers, olive-green cornice band & red-gold trim (ZERO text or unit numbers!)
    P.layer((g) => {
      g.fillStyle = C.stoneDark;
      g.fillRect(box.x0 - 0.5, 0, box.w + 1, 0.55);
      // Left & right symmetrical guard piers
      g.fillStyle = C.creamWall;
      D.rect(g, -3.15, 0.55, 1.55, wallH - 1.05, 0.04);
      D.rect(g, 1.60, 0.55, 1.55, wallH - 1.05, 0.04);
      // Olive-drab & gold formal entablature band
      g.fillStyle = C.olive;
      g.fillRect(box.x0 - 0.5, wallH - 0.68, box.w + 1, 0.44);
      g.fillStyle = C.gold;
      g.fillRect(box.x0 - 0.5, wallH - 0.26, box.w + 1, 0.14);
    }, C.creamWall, { lip: 0.9, rim: 0.35, shadow: 0.9 });

    // Central formal archway portal
    P.layer((g) => {
      g.fillStyle = C.oliveDeep;
      D.rect(g, -1.18, 0, 2.36, 2.25, 0.05);
      g.fillStyle = P2.shade(C.stoneDark, -0.35);
      D.rect(g, -0.96, 0, 1.92, 2.02, 0.04);
      // Crisp red & cream sentry threshold stripes at pier bases
      g.fillStyle = C.redStar;
      D.rect(g, -1.46, 0, 0.28, 0.95);
      D.rect(g, 1.18, 0, 0.28, 0.95);
    }, C.oliveDeep, { lip: 0.85, shadow: 0.95 });

    // Symmetrical guardhouse windows (glow warmly in Shot 4 pre-dawn starlight!)
    paintWindowGrid(P, [
      { x: -2.82, y: 1.55, w: 0.90, h: 1.15, arched: false },
      { x: 1.92, y: 1.55, w: 0.90, h: 1.15, arched: false },
    ], C.oliveDeep, C.windowGlow, C.stone);

    P.innerShade(C.stoneDark, { alpha: 0.34, blurPx: 9 });
  };

  const paintGateSide = (P) => {
    const { box } = P;
    P.gradient(C.stone, P2.shade(C.stone, -0.15), 0.45);
    P.felt(0.55);
    P.marks('brick', { color: C.stoneDark, alpha: 0.4, size: 0.12 });
    P.layer((g) => {
      g.fillStyle = C.olive;
      g.fillRect(box.x0 - 0.5, wallH - 0.65, box.w + 1, 0.42);
    }, C.olive, { lip: 0.8 });
    paintWindowGrid(P, [
      { x: box.x0 + box.w * 0.32, y: 1.55, w: box.w * 0.36, h: 1.10, arched: false },
    ], C.oliveDeep, C.windowGlow, C.stone);
    P.innerShade(C.stoneDark, { alpha: 0.32, blurPx: 8 });
  };

  const paintGateRoof = (P) => {
    P.gradient(P2.shade(C.olive, 0.08), C.oliveDeep, 0.45);
    P.felt(0.5);
    P.marks('panel', { color: C.oliveDeep, alpha: 0.4, size: 0.16 });
    P.innerShade(C.oliveDeep, { alpha: 0.3, blurPx: 7 });
  };

  const g = boxFold({
    w, d, wallH, roofH, overhang: 0.22, paper, seed, print,
    paints: { front: paintGateFront, gable: paintGateSide, roof: paintGateRoof },
  });

  // Stepped 5-Pointed Red & Gold Star Emblem (`extrudedLayerStack`) mounted on a stone parapet pedimental crest
  const parapet = makeCard([[-1.65, 0], [1.65, 0], [1.38, 1.18], [-1.38, 1.18]], {
    paper, seed: seed + 17, thickness: 0.08, edgeWidth: 0.06, folds: ['bottom'],
    pxPerUnit: print.pxPerUnit ?? 54, effects: print.effects ?? 1,
    paint: (P) => {
      P.gradient(C.creamWall, C.stone, 0.4);
      P.felt(0.5);
      P.layer((gg) => {
        gg.fillStyle = C.gold;
        D.rect(gg, -1.45, 0.96, 2.90, 0.14);
        gg.fillStyle = C.olive;
        D.rect(gg, -1.55, 0.08, 3.10, 0.18);
      }, C.gold, { lip: 0.85, shadow: 0.8 });
      // Subtle warm glow behind the star for Shot 4 pre-dawn!
      P.glow((gc) => {
        D.ell(gc, 0, 0.68, 0.62, 0.62);
      });
    },
  });
  parapet.position.set(0, -0.08, 0);
  g.userData.ridge.add(parapet);

  const starPoly = starPoints(0.68, 0.29, 5, 0);
  const starCheck = P2.validateOutline(starPoly);
  if (!starCheck.ok) console.warn('Camp star outline issue:', starCheck.issues);
  const starRelief = extrudedLayerStack(starPoly, {
    paper,
    seed: seed + 23,
    bevel: 0.01,
    layers: [
      { depth: 0.09, color: C.goldBright, scale: 1.14, z: 0.05 },
      { depth: 0.09, color: C.redStar, scale: 0.94, z: 0.16 },
      { depth: 0.08, color: C.gold, scale: 0.44, z: 0.26 },
    ],
  });
  starRelief.position.set(0, 0.72, 0.06);
  parapet.add(starRelief);

  // Folding golden honour wing banners flanking the parapet (unfold during Mechanism 03 beacon ceremony; ZERO unit numbers!)
  const honourWings = [];
  for (const side of [-1, 1]) {
    const wingPiv = new THREE.Group();
    wingPiv.position.set(side * 1.42, 0.18, -0.02);
    const wingPts = side > 0
      ? [[0, 0], [1.28, 0.24], [1.08, 0.92], [0, 0.76]]
      : [[0, 0], [0, 0.76], [-1.08, 0.92], [-1.28, 0.24]];
    const wCard = makeCard(wingPts, {
      paper, seed: seed + 40 + side, thickness: 0.07, edgeWidth: 0.04, folds: [],
      pxPerUnit: print.pxPerUnit ?? 52, effects: print.effects ?? 1,
      paint: (P) => {
        P.gradient(C.redStar, C.terracottaDeep, 0.45);
        P.felt(0.5);
        P.layer((gg) => {
          gg.fillStyle = C.goldBright;
          const sx = side * 0.62;
          D.rect(gg, side > 0 ? 0.12 : -1.04, 0.22, 0.92, 0.11);
          D.ell(gg, sx, 0.56, 0.16, 0.16);
        }, C.goldBright, { lip: 0.9, shadow: 0.85 });
        P.glow((gc) => { D.ell(gc, side * 0.62, 0.56, 0.22, 0.22); });
      },
    });
    wingPiv.add(wCard);
    wingPiv.rotation.y = side * (Math.PI * 0.48); // folded tucked behind parapet initially
    parapet.add(wingPiv);
    honourWings.push({ piv: wingPiv, side });
  }
  g.userData.setHonourOpen = (k) => {
    for (const hw of honourWings) {
      hw.piv.rotation.y = hw.side * (1 - k) * (Math.PI * 0.48);
    }
  };

  // Dressed-stone morning chimney stack on back corner of Camp roof for warm dawn smoke puffs
  const campChimney = crossCard(
    P2.fromDrawing((gg) => {
      D.rect(gg, -0.28, 0, 0.56, 0.96, 0.03);
      D.rect(gg, -0.34, 0.88, 0.68, 0.16, 0.03);
    }, { w: 0.76, h: 1.12, name: 'campChimney' }),
    {
      paper, seed: seed + 51, thickness: 0.07, edgeWidth: 0.04,
      pxPerUnit: 48, effects: 1,
      paint: (P) => {
        P.gradient(C.stone, C.stoneDark, 0.45);
        P.felt(0.5);
        P.marks('brick', { color: C.stoneDark, alpha: 0.4, size: 0.1 });
      },
    },
  );
  campChimney.position.set(-2.35, -0.05, -0.95);
  g.userData.ridge.add(campChimney);
  g.userData.chimneyTop = { object: campChimney, offset: [0, 1.08, 0] };

  return g;
}

export function buildBarrierCard({ paper, seed = 320, print = {} } = {}) {
  const pts = P2.fromDrawing((g) => {
    D.rect(g, -1.55, 0.48, 3.10, 0.48, 0.06);
    D.rect(g, -1.25, 0, 0.26, 0.98);
    D.rect(g, 0.99, 0, 0.26, 0.98);
    D.rect(g, -1.42, 0, 0.60, 0.14);
    D.rect(g, 0.82, 0, 0.60, 0.14);
  }, { w: 3.3, h: 1.15, name: 'barrier' });

  const paint = (P) => {
    P.fill(C.creamCore);
    P.felt(0.5);
    P.layer((g) => {
      g.fillStyle = C.redStar;
      for (let sx = -1.45; sx < 1.45; sx += 0.62) {
        D.poly(g, [[sx, 0.48], [sx + 0.30, 0.48], [sx + 0.46, 0.96], [sx + 0.16, 0.96]]);
      }
      g.fillStyle = C.stoneDark;
      D.rect(g, -1.42, 0, 0.60, 0.16);
      D.rect(g, 0.82, 0, 0.60, 0.16);
    }, C.redStar, { lip: 0.85, shadow: 0.85 });
    P.innerShade(C.stoneDark, { alpha: 0.25, blurPx: 5 });
  };

  return fanCard(pts, {
    paper, seed, paint, thickness: 0.08, edgeWidth: 0.05,
    pxPerUnit: print.pxPerUnit ?? 54, effects: print.effects ?? 1,
    rear: { scale: 1.02, shift: 0.08, dz: -0.26, tone: 0.88 },
  });
}

export function makePoplarTree(rnd) {
  // Upright columnar Lombardy poplar: disciplined tall flame silhouette in olive-sage tiers
  const h = 8.6 + rnd() * 1.8;
  const w = h * (0.33 + rnd() * 0.04);
  const col = rnd() < 0.5 ? C.poplarA : C.poplarB;
  const pts = P2.roughen(
    P2.fromDrawing((g) => {
      D.rect(g, -w * 0.14, 0, w * 0.28, h * 0.26);
      D.ell(g, 0, h * 0.42, w * 0.48, h * 0.26);
      D.ell(g, 0, h * 0.64, w * 0.40, h * 0.24);
      D.ell(g, 0, h * 0.83, w * 0.24, h * 0.16);
    }, { w: w * 1.15, h: h * 1.03, name: 'poplar' }),
    rnd,
  );
  const paint = (P) => {
    const { r } = P;
    P.gradient(P2.shade(col, 0.14), P2.shade(col, -0.16), 0.4);
    P.felt(0.55);
    P.layer((g) => {
      g.fillStyle = '#756854';
      P2.fillLimb(g, 0, 0, 0.02, h * 0.3, 0, h * 0.72, w * 0.24, w * 0.07);
      // Pale bark rings
      g.fillStyle = C.creamWall;
      D.rect(g, -w * 0.09, h * 0.11, w * 0.18, 0.08, 0.03);
      D.rect(g, -w * 0.08, h * 0.19, w * 0.16, 0.07, 0.03);
    }, '#756854', { lip: 0.8, shadow: 0.85 });

    const accents = [P2.shade(col, 0.22), C.gold, P2.shade(col, -0.22)];
    P.layer((g) => {
      for (let i = 0; i < 18; i++) {
        const ty = h * (0.24 + (i / 18) * 0.68);
        const span = w * 0.36 * Math.sin(((ty - h * 0.18) / (h * 0.82)) * Math.PI);
        const lx = ((i % 2 === 0 ? -1 : 1) * (0.35 + r() * 0.55)) * span;
        g.fillStyle = accents[i % accents.length];
        P2.fillLeaf(g, lx, ty, w * 0.28, Math.PI / 2 + (lx > 0 ? -0.35 : 0.35), 0.28);
      }
    }, C.gold, { lip: 0.85, shadow: 0.8, depth: 0.85 });
    P.innerShade(P2.shade(col, -0.55), { alpha: 0.35, blurPx: 9 });
  };
  return [pts, paint];
}

// ====================================================================================================================
// STATION 4 — 广州 · 中山大学 (2024–至今): Lingnan Red-Brick & Jade-Roof Hall, Canal Bridge, 3-Layer HLM Screens, Kapok
// ====================================================================================================================

export function buildSysuArcade({ paper, seed = 401, print = {} } = {}) {
  // SYSU Kangle Campus Lingnan red-brick & deep-jade glazed roof academic arcade hall
  const w = 6.8, d = 4.4, wallH = 4.0, roofH = 2.45;

  const paintFront = (P) => {
    const { box } = P;
    P.gradient(P2.shade(C.terracotta, 0.1), P2.shade(C.terracotta, -0.14), 0.45);
    P.felt(0.55);
    P.marks('brick', { color: C.terracottaDeep, alpha: 0.52, size: 0.09, light: P2.rgba(C.creamWall, 0.35) });

    // Granite plinth + jade-green glazed cornice frieze + stone stringcourse
    P.layer((g) => {
      g.fillStyle = C.stone;
      g.fillRect(box.x0 - 0.5, 0, box.w + 1, 0.58);
      g.fillRect(box.x0 - 0.5, 2.08, box.w + 1, 0.16);
      g.fillStyle = C.jade;
      g.fillRect(box.x0 - 0.5, wallH - 0.38, box.w + 1, 0.26);
      g.fillStyle = C.gold;
      g.fillRect(box.x0 - 0.5, wallH - 0.14, box.w + 1, 0.09);
    }, C.stone, { lip: 0.9, shadow: 0.9 });

    // Triple Lingnan arched ground-floor colonnade
    P.layer((g) => {
      for (const ax of [-2.05, 0, 2.05]) {
        g.fillStyle = C.creamWall;
        D.rect(g, ax - 0.66, 0.52, 1.32, 1.05, 0.04);
        D.ell(g, ax, 1.57, 0.66, 0.42);
        g.fillStyle = P2.shade(C.terracottaDeep, -0.35);
        D.rect(g, ax - 0.50, 0.52, 1.00, 1.0, 0.03);
        D.ell(g, ax, 1.52, 0.50, 0.32);
      }
    }, C.creamWall, { lip: 0.9, shadow: 1.0, depth: 0.95 });

    // Upper seminar & library mullioned windows with jade-green frames
    paintWindowGrid(P, [
      { x: -2.55, y: 2.38, w: 1.05, h: 1.10, arched: true },
      { x: -0.55, y: 2.38, w: 1.10, h: 1.14, arched: true },
      { x: 1.50, y: 2.38, w: 1.05, h: 1.10, arched: true },
    ], C.jadeDeep, C.windowGlow, C.creamWall);

    P.innerShade(C.terracottaDeep, { alpha: 0.35, blurPx: 9 });
  };

  const paintGable = (P) => {
    const { box } = P;
    P.gradient(C.terracotta, C.terracottaDeep, 0.45);
    P.felt(0.55);
    P.marks('brick', { color: P2.shade(C.terracottaDeep, -0.25), alpha: 0.5, size: 0.10 });
    P.layer((g) => {
      g.fillStyle = C.stone;
      g.fillRect(box.x0 - 0.5, 0, box.w + 1, 0.58);
      g.fillStyle = C.jade;
      D.ell(g, box.x0 + box.w * 0.5, wallH + roofH * 0.45, 0.42, 0.42);
      g.fillStyle = C.gold;
      D.rect(g, box.x0 + box.w * 0.5 - 0.26, wallH + roofH * 0.45 - 0.05, 0.52, 0.10);
      D.rect(g, box.x0 + box.w * 0.5 - 0.05, wallH + roofH * 0.45 - 0.26, 0.10, 0.52);
    }, C.jade, { lip: 0.85, shadow: 0.85 });
    paintWindowGrid(P, [
      { x: box.x0 + box.w * 0.32, y: 2.25, w: box.w * 0.36, h: 1.12, arched: true },
    ], C.jadeDeep, C.windowGlow, C.creamWall);
    P.innerShade(C.terracottaDeep, { alpha: 0.35, blurPx: 9 });
  };

  const paintRoof = (P) => {
    P.fill(C.jadeDeep);
    P2.scallopTiles(P, P.box, { color: C.jade, rows: 6 });
    P.innerShade(C.jadeDeep, { alpha: 0.32, blurPx: 8 });
  };

  const g = boxFold({
    w, d, wallH, roofH, overhang: 0.32, paper, seed, print,
    paints: { front: paintFront, gable: paintGable, roof: paintRoof },
  });

  // Traditional Lingnan jade-and-gold ridge finial crest riding `userData.ridge`
  const ridgePts = P2.fromDrawing((gg) => {
    D.rect(gg, -2.3, 0, 4.6, 0.34, 0.06);
    D.ell(gg, 0, 0.56, 0.42, 0.36);
    D.poly(gg, [[-2.45, 0], [-2.05, 0], [-2.25, 0.72], [-2.55, 0.58]]);
    D.poly(gg, [[2.05, 0], [2.45, 0], [2.55, 0.58], [2.25, 0.72]]);
  }, { w: 5.3, h: 1.05, name: 'lingnanRidge' });
  const ridgeCard = makeCard(ridgePts, {
    paper, seed: seed + 29, thickness: 0.08, edgeWidth: 0.05, folds: ['bottom'],
    pxPerUnit: print.pxPerUnit ?? 48, effects: print.effects ?? 1,
    paint: (P) => {
      P.gradient(C.jadeLight, C.jadeDeep, 0.4);
      P.felt(0.5);
      P.layer((gg) => {
        gg.fillStyle = C.goldBright;
        D.ell(gg, 0, 0.56, 0.24, 0.24);
        D.rect(gg, -2.2, 0.12, 4.4, 0.10);
      }, C.goldBright, { lip: 0.85, shadow: 0.8 });
    },
  });
  ridgeCard.position.set(0, -0.08, 0);
  g.userData.ridge.add(ridgeCard);
  return g;
}

/**
 * Open Walkable Lingnan Red-Brick & Teak-Wood Canal Bridge (Station 4):
 * Follows references/mechanisms.md section 14: two bank ramps (23 deg) + crown panels (7 deg), outward-leaning (18 deg)
 * terracotta-brick & jade-coping side parapets with arched cutout over the water, doubled outer card + newel posts.
 */
export function buildLingnanBridge({ span = 9.4, width = 3.2, paper, seed = 430, print = {} } = {}) {
  const g = new THREE.Group();
  const hs = span / 2;
  const hw = width / 2;
  const D2R = Math.PI / 180;
  const A1 = 23 * D2R;
  const A2 = 7 * D2R;
  const L1 = (0.55 * hs) / Math.cos(A1);
  const z1 = hs - L1 * Math.cos(A1);
  const h1 = L1 * Math.sin(A1);
  const thickness = 0.08;
  const L2 = z1 / Math.cos(A2) + thickness;
  const railH = 1.05;
  const lean = 18;

  const deckH = (u) => {
    const au = Math.abs(u);
    if (au >= hs) return 0;
    return au >= z1 ? (hs - au) * Math.tan(A1) : h1 + (z1 - au) * Math.tan(A2);
  };

  const base = {
    paper, thickness, edgeWidth: 0.06,
    pxPerUnit: print.pxPerUnit ?? 58, effects: print.effects ?? 1,
  };

  const ramps = [];
  for (const s of [1, -1]) {
    const F = new THREE.Group();
    F.position.set(0, 0.014, s * hs);
    F.rotation.y = s > 0 ? 0 : Math.PI;
    const rp = new THREE.Group();
    F.add(rp);
    rp.add(makeCard(P2.shape.rect(width, L1), {
      ...base, seed: seed + (s > 0 ? 1 : 2),
      paint: paintPlanks(C.kraft, Math.max(4, Math.round(L1 / 0.55)), false),
      folds: ['bottom', 'top'], back: 'kraft',
    }));
    const cp = new THREE.Group();
    cp.position.set(0, L1, thickness * 0.6);
    rp.add(cp);
    cp.add(makeCard(P2.shape.rect(width, L2), {
      ...base, seed: seed + (s > 0 ? 3 : 4),
      paint: paintPlanks(C.kraft, Math.max(3, Math.round(L2 / 0.55)), false),
      folds: ['bottom'], back: 'kraft',
    }));
    g.add(F);
    ramps.push({ rp, cp });
  }

  const sideOutline = (top) => {
    const ext = hs * 1.06;
    const aw = hs * 0.58;
    const ah = Math.max(0.15, deckH(0) * 0.74);
    const pts = [[-ext, 0], [-aw, 0]];
    for (let i = 1; i < 16; i++) {
      const a = Math.PI - (Math.PI * i) / 16;
      pts.push([Math.cos(a) * aw, Math.sin(a) * ah]);
    }
    pts.push([aw, 0], [ext, 0]);
    for (let i = 0; i <= 24; i++) {
      const x = ext - (2 * ext * i) / 24;
      pts.push([x, deckH(x) + top * (Math.abs(x) > hs ? 0.85 : 1)]);
    }
    return pts;
  };

  const paintBridgeSide = (P) => {
    const { box } = P;
    P.gradient(P2.shade(C.terracotta, 0.08), C.terracottaDeep, 0.45);
    P.felt(0.55);
    P.marks('brick', { color: P2.shade(C.terracottaDeep, -0.3), alpha: 0.48, size: 0.11 });
    // Jade-green glazed coping strip along top parapet edge
    P.layer((gg) => {
      gg.fillStyle = C.jade;
      gg.beginPath();
      for (let i = 0; i <= 32; i++) {
        const x = box.x0 + (box.w * i) / 32;
        const y = deckH(x) + railH * 0.76;
        if (i === 0) gg.moveTo(x, y); else gg.lineTo(x, y);
      }
      gg.lineTo(box.x1 + 0.5, box.y1 + 0.5);
      gg.lineTo(box.x0 - 0.5, box.y1 + 0.5);
      gg.closePath();
      gg.fill();
    }, C.jade, { lip: 0.9, rim: 0.6, shadow: 0.85 });
    P.innerShade(C.terracottaDeep, { alpha: 0.3, blurPx: 7 });
  };

  const sideCards = [];
  for (const sg of [1, -1]) {
    for (const outer of [false, true]) {
      const F = new THREE.Group();
      F.position.set(sg * (hw + 0.1 + (outer ? 0.26 : 0)), 0, 0);
      F.rotation.y = sg > 0 ? -Math.PI / 2 : Math.PI / 2;
      const pv = new THREE.Group();
      F.add(pv);
      const pts = sideOutline(outer ? railH * 0.62 : railH);
      const card = makeCard(pts, {
        ...base,
        seed: seed + 10 + (sg > 0 ? 0 : 5) + (outer ? 2 : 0),
        paint: paintBridgeSide,
        back: 'mirror',
        folds: ['bottom'],
      });
      if (outer) for (const m of card.material) m.color.multiplyScalar(0.82);
      pv.add(card);
      if (!outer) {
        for (const ex of [-hs * 1.05, hs * 1.05]) {
          const post = makeCard(P2.shape.rect(0.48, railH * 1.25), {
            ...base, seed: seed + 30,
            paint: (P) => {
              P.gradient(C.stone, C.stoneDark, 0.4);
              P.felt(0.5);
              P.layer((gg) => { gg.fillStyle = C.jade; gg.fillRect(-0.3, railH * 0.95, 0.6, 0.35); }, C.jade, { lip: 0.8 });
            },
            folds: ['bottom'],
          });
          const pg = new THREE.Group();
          pg.position.set(ex, 0, -0.24);
          pg.rotation.y = ex > 0 ? Math.PI / 2 : -Math.PI / 2;
          pg.add(post);
          pv.add(pg);
        }
      }
      g.add(F);
      sideCards.push({ pv });
    }
  }

  g.userData.follow = (p) => {
    const kr = smooth01(0, 0.6, p);
    const ks = smooth01(0.35, 1, p);
    for (const { rp, cp } of ramps) {
      rp.rotation.x = -Math.PI / 2 + A1 * kr;
      cp.rotation.x = -(A1 - A2) * kr;
    }
    for (const { pv } of sideCards) {
      pv.rotation.x = -Math.PI / 2 + 0.01 + (Math.PI / 2 - 0.01 - lean * D2R) * ks;
    }
  };
  g.userData.follow(1);
  g.userData.walk = {
    heightAt: (x, z) => (Math.abs(x) <= hw - 0.12 && Math.abs(z) <= hs + EDGE ? deckH(z) + thickness : null),
    halfSpan: hs,
    halfWidth: hw,
  };
  g.name = 'lingnan-bridge';
  return g;
}

/**
 * 3-Layer H.stack Multilevel Linear Model (HLM) Scatter & Regression Screens (Station 4):
 * Three parallel offset die-cut screens with window holes so the back city clusters, mid CGSS/CFPS/CLDS scatter dots,
 * and front rising causal regression curve read in true 3D paper depth!
 */
export function makeHlmScreenLayers() {
  // Back layer: City-level multilevel cluster sheet
  const pts0 = P2.shape.roundedRect(4.5, 3.85, 0.22);
  const paint0 = (P) => {
    P.gradient(C.creamCore, C.creamWall, 0.45);
    P.felt(0.5);
    // Header strip & coordinate grid + city cluster ellipses
    P.layer((g) => {
      g.fillStyle = C.jade;
      D.rect(g, -2.05, 3.30, 4.10, 0.34, 0.08);
      g.fillStyle = P2.rgba(C.jadeLight, 0.32);
      D.ell(g, -1.05, 1.35, 0.72, 0.48, 0.35);
      D.ell(g, 0.15, 1.95, 0.82, 0.52, 0.32);
      D.ell(g, 1.18, 2.52, 0.68, 0.46, 0.38);
    }, C.jade, { lip: 0.85, shadow: 0.8 });
    // Grid ticks
    P.draw((g) => {
      g.strokeStyle = P2.rgba(C.inkSoft, 0.35);
      g.lineWidth = 0.045;
      for (let gx = -1.6; gx <= 1.6; gx += 0.8) {
        g.beginPath(); g.moveTo(gx, 0.55); g.lineTo(gx, 3.15); g.stroke();
      }
      for (let gy = 0.75; gy <= 3.05; gy += 0.65) {
        g.beginPath(); g.moveTo(-1.85, gy); g.lineTo(1.85, gy); g.stroke();
      }
    });
    P.innerShade(C.stoneDark, { alpha: 0.25, blurPx: 8 });
  };

  // Middle layer: Survey cohort scatter dots + side legend tabs (CGSS / CFPS / CLDS colour bands)
  const pts1 = P2.fromDrawing((g) => {
    D.rect(g, -2.0, 0, 4.0, 1.05, 0.1);
    D.rect(g, -2.0, 0.9, 0.55, 2.35, 0.1);
    D.rect(g, 1.45, 0.9, 0.55, 2.35, 0.1);
    // Diagonal scatter bridge bar across the middle
    D.poly(g, [[-1.65, 1.05], [1.65, 2.55], [1.65, 2.95], [-1.65, 1.45]]);
  }, { w: 4.2, h: 3.4, name: 'hlmMid' });
  const paint1 = (P) => {
    P.gradient(P2.shade(C.creamWall, -0.03), P2.shade(C.stone, 0.08), 0.45);
    P.felt(0.5);
    const dots = [
      [-1.25, 1.28, C.terracotta], [-0.88, 1.48, C.jade], [-0.52, 1.56, C.gold],
      [-0.18, 1.82, C.terracotta], [0.18, 1.94, C.jade], [0.54, 2.18, C.goldBright],
      [0.92, 2.32, C.terracotta], [1.26, 2.54, C.jade],
    ];
    P.layer((g) => {
      for (const [dx, dy, col] of dots) {
        g.fillStyle = col;
        D.ell(g, dx, dy, 0.13, 0.13);
      }
      // Three dataset colour pills at bottom (CGSS, CFPS, CLDS)
      g.fillStyle = C.terracotta; D.rect(g, -1.55, 0.36, 0.85, 0.28, 0.06);
      g.fillStyle = C.jade;       D.rect(g, -0.44, 0.36, 0.85, 0.28, 0.06);
      g.fillStyle = C.gold;       D.rect(g, 0.68, 0.36, 0.85, 0.28, 0.06);
    }, C.terracotta, { lip: 0.95, shadow: 0.9, depth: 0.9 });
    P.innerShade(C.stoneDark, { alpha: 0.25, blurPx: 6 });
  };

  // Front layer: Low sculpted arch frame + bold rising fitted regression line ribbon!
  const pts2 = P2.fromDrawing((g) => {
    D.rect(g, -1.78, 0, 3.56, 0.58, 0.08);
    D.rect(g, -1.78, 0.5, 0.42, 1.95, 0.08);
    D.rect(g, 1.36, 0.5, 0.42, 1.95, 0.08);
    D.poly(g, [[-1.52, 0.82], [1.52, 2.24], [1.52, 2.48], [-1.52, 1.06]]);
  }, { w: 3.75, h: 2.65, name: 'hlmFront' });
  const paint2 = (P) => {
    P.fill(C.jadeDeep);
    P.felt(0.5);
    P.layer((g) => {
      g.fillStyle = C.goldBright;
      D.poly(g, [[-1.46, 0.88], [1.46, 2.26], [1.46, 2.42], [-1.46, 1.04]]);
      g.fillStyle = C.terracotta;
      D.ell(g, 1.38, 2.32, 0.16, 0.16);
      D.ell(g, -1.36, 0.96, 0.14, 0.14);
    }, C.goldBright, { lip: 1.0, shadow: 1.0 });
  };

  return [
    { pts: pts0, paint: paint0, d: 0.0 },
    { pts: pts1, paint: paint1, d: 0.62, dx: 0.12 },
    { pts: pts2, paint: paint2, d: 1.24, dx: -0.08 },
  ];
}

export function makeKapokTree(rnd) {
  // Lingnan Kapok (木棉树): stout grey-brown trunk, tiered horizontal limbs, deep sage foliage + bold red-orange blossoms!
  const h = 7.8 + rnd() * 1.8;
  const w = h * (0.78 + rnd() * 0.08);
  const pts = P2.roughen(
    P2.shape.radial(rnd, {
      cx: 0,
      cy: h * 0.62,
      rx: w * 0.48,
      ry: h * 0.38,
      lobes: 6 + Math.floor(rnd() * 3),
      depth: 0.19,
      stalk: { w: w * 0.18, base: 0 },
    }),
    rnd,
  );
  const paint = (P) => {
    const { r } = P;
    P.gradient(P2.shade(C.kapokLeaf, 0.14), P2.shade(C.kapokLeaf, -0.15), 0.48);
    P.felt(0.55);
    P.layer((g) => {
      g.fillStyle = '#685647';
      P2.fillLimb(g, 0, 0, -0.04, h * 0.28, 0, h * 0.56, w * 0.21, w * 0.09);
      P2.fillLimb(g, 0, h * 0.38, -w * 0.18, h * 0.46, -w * 0.34, h * 0.60, w * 0.085, w * 0.04);
      P2.fillLimb(g, 0, h * 0.42, w * 0.18, h * 0.50, w * 0.34, h * 0.64, w * 0.085, w * 0.04);
    }, '#685647', { lip: 0.8, shadow: 0.85 });

    // Leaf clusters + signature Lingnan red-terracotta kapok flowers (5-petal bold rosettes!)
    P.layer((g) => {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + 0.2;
        const rad = 0.45 + 0.45 * ((i * 5) % 11 / 11);
        const lx = Math.cos(a) * w * 0.40 * rad;
        const ly = h * 0.62 + Math.sin(a) * h * 0.32 * rad;
        if (ly < h * 0.34) continue;
        g.fillStyle = i % 2 === 0 ? C.jadeLight : P2.shade(C.kapokLeaf, 0.22);
        P2.fillLeaf(g, lx, ly, w * 0.13, a, 0.33);
      }
      // 9 countable bold kapok blossoms
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * Math.PI * 2 + 0.45;
        const rad = 0.35 + 0.5 * ((k * 3 + 1) % 8 / 8);
        const fx = Math.cos(a) * w * 0.38 * rad;
        const fy = h * 0.64 + Math.sin(a) * h * 0.28 * rad;
        P2.motif.flower(g, fx, fy, w * 0.072, C.kapokFlower, C.goldBright);
      }
    }, C.kapokFlower, { lip: 0.95, shadow: 0.9, depth: 0.9 });

    P.innerShade(P2.shade(C.kapokLeaf, -0.55), { alpha: 0.35, blurPx: 10 });
  };
  return [pts, paint];
}

export function makePalmTree(rnd) {
  // Lingnan fan/arch palm by the SYSU canal (single connected cut: trunk overlaps central crown hub + arching fronds)
  const h = 6.8 + rnd() * 1.4;
  const w = h * 0.68;
  const pts = P2.roughen(
    P2.fromDrawing((g) => {
      D.poly(g, [[-0.38, 0], [0.38, 0], [0.24, h * 0.68], [-0.22, h * 0.68]]);
      D.ell(g, 0, h * 0.68, w * 0.22, h * 0.14);
      for (const ang of [-1.18, -0.72, -0.24, 0.24, 0.72, 1.18]) {
        const fx = Math.sin(ang) * w * 0.24;
        const fy = h * 0.68 + Math.cos(ang) * h * 0.12;
        D.ell(g, fx, fy, w * 0.23, h * 0.095, -ang * 0.62);
      }
    }, { w: w * 1.08, h: h * 1.04, name: 'palm' }),
    rnd,
  );
  const paint = (P) => {
    P.gradient(P2.shade(C.jadeLight, 0.08), C.kapokLeaf, 0.45);
    P.felt(0.55);
    P.layer((g) => {
      g.fillStyle = C.kraftDark;
      P2.fillLimb(g, 0, 0, 0.08, h * 0.32, 0.02, h * 0.60, 0.62, 0.34);
      g.fillStyle = C.kraft;
      for (let ry = 0.5; ry < h * 0.56; ry += 0.55) {
        D.rect(g, -0.24, ry, 0.50, 0.14, 0.04);
      }
      // Coconut / palm drupe cluster
      g.fillStyle = C.gold;
      D.ell(g, -0.18, h * 0.58, 0.18, 0.16);
      D.ell(g, 0.18, h * 0.57, 0.17, 0.15);
    }, C.kraftDark, { lip: 0.85, shadow: 0.85 });
    P.innerShade(C.jadeDeep, { alpha: 0.32, blurPx: 8 });
  };
  return [pts, paint];
}

// ====================================================================================================================
// STATION 5 — 田野与代码 (现在): Walkable Coordinate Lookout Deck, China Map Table, Zhouyi Pavilion, Agent Board, Drone
// ====================================================================================================================

/**
 * Walkable Elevated "坐标观景木台" (Station 5):
 * Open timber posts platform (w = 6.8, d = 5.0, h = 1.08) with an integrated 3-tread open stringer stair on the front
 * (+z) edge, cedar planks + inlaid N=1 survey compass rose on the deck, and unified WalkField heightAt(x, z)!
 */
export function buildLookoutDeck({ paper, seed = 501, print = {} } = {}) {
  const w = 6.8, d = 5.0, h = 1.08;
  const stairW = 3.0, steps = 3, rise = h / steps, run = 1.05, stairL = steps * run;
  const thickness = 0.08;

  const postsComb = (ww, hh) => P2.fromDrawing((gg) => {
    D.rect(gg, -ww / 2, hh - 0.22, ww, 0.22);
    const n = 6;
    for (let i = 0; i < n; i++) {
      D.rect(gg, -ww / 2 + (i * (ww - 0.28)) / (n - 1), 0, 0.28, hh);
    }
  }, { w: ww + 0.12, h: hh + 0.06, name: 'deckPosts' });

  const paintCedarDeck = (P) => {
    const { box } = P;
    paintPlanks(C.kraft, 11, false)(P);
    // Inlaid Field Survey Compass Rose & "N = 1" coordinate medallion in centre of deck
    const cx = (box.x0 + box.x1) / 2;
    const cy = (box.y0 + box.y1) / 2;
    P.layer((gg) => {
      gg.fillStyle = C.creamCore;
      D.ell(gg, cx, cy, 1.42, 1.42);
      gg.fillStyle = C.jade;
      D.ell(gg, cx, cy, 1.16, 1.16);
      gg.fillStyle = C.creamWall;
      D.ell(gg, cx, cy, 0.92, 0.92);
      // 4 cardinal compass star points
      gg.fillStyle = C.terracotta;
      D.poly(gg, [[cx, cy + 1.32], [cx - 0.24, cy], [cx + 0.24, cy]]);
      gg.fillStyle = C.ink;
      D.poly(gg, [[cx, cy - 1.32], [cx - 0.22, cy], [cx + 0.22, cy]]);
      D.poly(gg, [[cx + 1.32, cy], [cx, cy - 0.22], [cx, cy + 0.22]]);
      D.poly(gg, [[cx - 1.32, cy], [cx, cy - 0.22], [cx, cy + 0.22]]);
      gg.fillStyle = C.goldBright;
      D.ell(gg, cx, cy, 0.32, 0.32);
    }, C.terracotta, { lip: 0.85, shadow: 0.8 });
  };

  const g = new THREE.Group();
  const plat = platform({
    w, d, h, paper, seed, print,
    facePts: postsComb(w, h),
    supportPts: postsComb(w * 0.94, h).map(([px, py]) => [px, py - h]),
    paints: {
      face: paintPlanks(C.kraftDark, 4, true),
      deck: paintCedarDeck,
      support: paintPlanks(C.kraftDark, 4, true),
    },
  });
  g.add(plat);

  // Open timber plank treads on two stepped stringers climbing from z = +stairL (ground) up to z = 0 (deck front edge)
  const base = {
    paper, thickness: 0.065, edgeWidth: 0.05,
    pxPerUnit: print.pxPerUnit ?? 54, effects: print.effects ?? 1,
  };
  const stairGroup = new THREE.Group();
  stairGroup.position.set(0, 0, stairL); // at z = +stairL, climbing toward -z (z = 0)

  const stringerPts = [[0, 0], [0, rise]];
  for (let k = 0; k < steps; k++) {
    stringerPts.push([(k + 1) * run, (k + 1) * rise]);
    if (k < steps - 1) stringerPts.push([(k + 1) * run, (k + 2) * rise]);
  }
  stringerPts.push([stairL, 0]);

  for (const side of [-1, 1]) {
    const sPts = side > 0 ? stringerPts : stringerPts.map(([x, y]) => [-x, y]).reverse();
    const sm = makeCard(sPts, {
      ...base, seed: seed + (side > 0 ? 21 : 22),
      paint: paintPlanks(C.kraftDark, 2, true), folds: ['bottom'],
    });
    sm.rotation.y = side * (Math.PI / 2);
    sm.position.x = side * (stairW / 2 + 0.04);
    stairGroup.add(sm);
  }
  for (let k = 0; k < steps; k++) {
    const tread = makeCard(P2.shape.rect(stairW + 0.08, run + 0.10), {
      ...base, seed: seed + 30 + k,
      paint: paintPlanks(C.kraft, 5, true), folds: [],
    });
    tread.rotation.x = -Math.PI / 2;
    tread.position.set(0, (k + 1) * rise, -(k + 0.5) * run);
    stairGroup.add(tread);
  }
  g.add(stairGroup);

  // Back & side low timber post railings on `plat.userData.deck` (leaving front stair opening wide clear)
  const railPts = (rw) => P2.fromDrawing((gg) => {
    D.rect(gg, -rw / 2, 0.62, rw, 0.14, 0.03);
    D.rect(gg, -rw / 2, 0.32, rw, 0.10, 0.02);
    const np = Math.max(2, Math.round(rw / 1.4) + 1);
    for (let i = 0; i < np; i++) D.rect(gg, -rw / 2 + (i * (rw - 0.18)) / (np - 1), 0, 0.18, 0.78);
  }, { w: rw + 0.1, h: 0.84, name: 'deckRail' });

  const backRail = makeCard(railPts(w - 0.3), {
    ...base, seed: seed + 45, paint: paintPlanks(C.kraftDark, 2, false), folds: ['bottom'],
  });
  backRail.position.set(0, 0.01, -d + 0.12);
  plat.userData.deck.add(backRail);

  g.userData.deck = plat.userData.deck;
  g.userData.follow = (p) => {
    plat.userData.follow(p);
    const ks = smooth01(0.15, 0.85, p);
    stairGroup.rotation.x = -(1 - ks) * (Math.PI / 2 - 0.02);
  };
  g.userData.follow(1);

  // Unified WalkField surface in group local frame (deck spans z in [-d, 0], stairs span z in [0, +stairL])
  g.userData.walk = {
    heightAt: (x, z) => {
      // Back rail blocker
      if (Math.abs(x) <= w / 2 && z <= -d + 0.28 && z >= -d - 0.25) return 50;
      // Main deck surface
      if (Math.abs(x) <= w / 2 - 0.1 && z <= 0.12 && z >= -d + 0.28) return h + thickness;
      // Front open stairs (x within stairW/2, z in [0, stairL + EDGE])
      if (Math.abs(x) <= stairW / 2 - 0.08 && z > 0.12 && z <= stairL + EDGE) {
        const u = Math.max(0, stairL - z);
        const k = Math.max(0, Math.min(steps - 1, Math.floor(u / run)));
        return (k + 1) * rise + 0.04;
      }
      return null;
    },
  };
  g.name = 'lookout-deck';
  return g;
}

export function buildChinaMapTable({ paper, seed = 520, print = {} } = {}) {
  // China Sex-Ratio Dynamic Map Table (1982–2020 Census choropleth paper collage stand)
  const g = new THREE.Group();
  const standPts = P2.fromDrawing((gg) => {
    D.rect(gg, -1.75, 0.72, 3.50, 2.35, 0.14);
    D.rect(gg, -1.25, 0, 0.28, 0.85);
    D.rect(gg, 0.97, 0, 0.28, 0.85);
    D.rect(gg, -1.40, 0.22, 2.80, 0.16);
  }, { w: 3.7, h: 3.25, name: 'mapTable' });

  const card = makeCard(standPts, {
    paper, seed, thickness: 0.08, edgeWidth: 0.06, folds: ['bottom'],
    pxPerUnit: print.pxPerUnit ?? 58, effects: print.effects ?? 1,
    paint: (P) => {
      P.fill(C.kraftDark);
      P.felt(0.5);
      // Cream atlas sheet
      P.layer((gg) => {
        gg.fillStyle = C.creamCore;
        D.rect(gg, -1.60, 0.86, 3.20, 2.06, 0.1);
        gg.fillStyle = C.jadeDeep;
        D.rect(gg, -1.46, 2.58, 2.92, 0.20, 0.04);
      }, C.creamCore, { lip: 0.9, shadow: 0.9 });

      // Chunky stylized regional choropleth collage of China (West, North/Northeast, Central, East/South + Hainan/Taiwan islands)
      P.layer((gg) => {
        // Northwest & Qinghai-Tibet plateau (warm gold-ochre)
        gg.fillStyle = C.gold;
        D.poly(gg, [[-1.32, 1.62], [-1.18, 2.28], [-0.42, 2.18], [-0.36, 1.42], [-1.12, 1.34]]);
        // Northeast & North China (jade-slate)
        gg.fillStyle = C.jadeLight;
        D.poly(gg, [[-0.42, 2.16], [0.58, 2.30], [1.18, 2.48], [1.28, 2.04], [0.68, 1.84], [-0.28, 1.80]]);
        // Central & Yangtze basin (terracotta)
        gg.fillStyle = C.terracotta;
        D.poly(gg, [[-0.38, 1.44], [-0.24, 1.86], [0.76, 1.88], [0.88, 1.46], [0.18, 1.26]]);
        // Lingnan / South coast (deep terracotta-gold highlight)
        gg.fillStyle = C.terracottaDeep;
        D.poly(gg, [[-0.12, 1.28], [0.82, 1.48], [0.68, 1.12], [0.06, 1.04]]);
        // Islands + choropleth legend scale bar
        D.ell(gg, 0.96, 1.24, 0.09, 0.14);
        D.ell(gg, 0.26, 0.96, 0.10, 0.07);
        gg.fillStyle = C.creamWall; D.rect(gg, -1.38, 0.98, 0.24, 0.12);
        gg.fillStyle = C.gold;      D.rect(gg, -1.14, 0.98, 0.24, 0.12);
        gg.fillStyle = C.jadeLight; D.rect(gg, -0.90, 0.98, 0.24, 0.12);
        gg.fillStyle = C.terracotta; D.rect(gg, -0.66, 0.98, 0.24, 0.12);
      }, C.terracotta, { lip: 0.95, rim: 0.45, shadow: 0.95, depth: 0.9 });
    },
  });
  g.add(card);
  return g;
}

export function buildZhouyiPavilion({ paper, seed = 540, print = {} } = {}) {
  // Octagonal Bronze-Jade & Timber Pavilion ("易象观"): prismFold with trigram motifs + bronze censer finial for paper smoke!
  const footprint = P2.shape.ngon(8, 1.85);
  const h = 2.95, roofH = 1.85;

  // Four classic trigram bar patterns [top, mid, bot] (1 = unbroken yang bar, 0 = broken yin bar)
  const TRIGRAMS = [[1, 1, 1], [0, 0, 0], [1, 0, 1], [0, 1, 0]];

  const paintPavilionWall = (idx) => (P) => {
    const { box } = P;
    P.gradient(P2.shade(C.creamWall, 0.06), P2.shade(C.stone, -0.08), 0.45);
    P.felt(0.55);
    // Corner timber columns, bronze plinth & trigram frieze
    P.layer((gg) => {
      gg.fillStyle = C.bronze;
      gg.fillRect(box.x0 - 0.2, 0, box.w + 0.4, 0.45);
      gg.fillStyle = C.terracottaDeep;
      gg.fillRect(box.x0, 0.45, 0.18, h - 0.45);
      gg.fillRect(box.x1 - 0.18, 0.45, 0.18, h - 0.45);
      gg.fillStyle = C.jadeDeep;
      gg.fillRect(box.x0 - 0.2, h - 0.62, box.w + 0.4, 0.52);

      // Cut-paper Zhouyi Trigram bars in gold on the jade frieze
      const tri = TRIGRAMS[idx % TRIGRAMS.length];
      const cx = (box.x0 + box.x1) / 2;
      gg.fillStyle = C.goldBright;
      tri.forEach((yang, row) => {
        const y = h - 0.24 - row * 0.13;
        if (yang) {
          D.rect(gg, cx - 0.30, y, 0.60, 0.075, 0.015);
        } else {
          D.rect(gg, cx - 0.30, y, 0.24, 0.075, 0.015);
          D.rect(gg, cx + 0.06, y, 0.24, 0.075, 0.015);
        }
      });
    }, C.jadeDeep, { lip: 0.85, shadow: 0.85 });

    // Glowing lattice screen window on alternating faces
    if (idx % 2 === 0) {
      paintWindowGrid(P, [
        { x: box.x0 + box.w * 0.24, y: 0.78, w: box.w * 0.52, h: 1.32, arched: true },
      ], C.terracottaDeep, C.windowGlow, C.bronze);
    }
    P.innerShade(C.stoneDark, { alpha: 0.3, blurPx: 7 });
  };

  const paintPavilionRoof = (P) => {
    P.fill(C.bronze);
    P2.scallopTiles(P, P.box, { color: C.jade, rows: 5 });
    P.innerShade(C.jadeDeep, { alpha: 0.3, blurPx: 6 });
  };

  const g = prismFold(footprint, {
    h,
    roof: 'pyramid',
    roofH,
    center: true,
    paper,
    seed,
    print,
    paints: {
      wall: Array.from({ length: 8 }, (_, i) => paintPavilionWall(i)),
      roof: paintPavilionRoof,
    },
  });

  // Bronze censer finial card at apex for curling paper incense smoke (`paper-life` puffs)
  const censer = makeCard(
    P2.fromDrawing((gg) => {
      D.rect(gg, -0.22, 0, 0.44, 0.24);
      D.ell(gg, 0, 0.38, 0.34, 0.22);
      D.rect(gg, -0.14, 0.52, 0.28, 0.22, 0.05);
    }, { w: 0.8, h: 0.82, name: 'censer' }),
    {
      paper, seed: seed + 77, thickness: 0.08, edgeWidth: 0.04, folds: ['bottom'],
      pxPerUnit: 56, effects: 1,
      paint: (P) => {
        P.gradient(C.goldBright, C.bronze, 0.45);
        P.felt(0.5);
        P.innerShade(C.jadeDeep, { alpha: 0.3, blurPx: 5 });
      },
    },
  );
  censer.position.set(0, h + roofH - 0.12, 0);
  g.add(censer);
  g.userData.chimneyTop = { object: censer, offset: [0, 0.82, 0] };
  return g;
}

export function buildAgentBlackboard({ paper, seed = 560, print = {} } = {}) {
  // 3-Tier Multi-Agent Shared Blackboard & OCR Pipeline Stand (layeredCard)
  const backPts = P2.fromDrawing((gg) => {
    D.rect(gg, -1.65, 0.58, 3.30, 2.35, 0.12);
    D.rect(gg, -1.25, 0, 0.24, 0.72);
    D.rect(gg, 1.01, 0, 0.24, 0.72);
  }, { w: 3.5, h: 3.1, name: 'agentBoardBack' });

  const paintBack = (P) => {
    P.fill(C.slateDark);
    P.felt(0.5);
    P.layer((gg) => {
      gg.fillStyle = C.kraft;
      D.rect(gg, -1.65, 0.58, 3.30, 0.14);
      D.rect(gg, -1.65, 2.79, 3.30, 0.14);
      // Slate blackboard interior
      gg.fillStyle = '#28363d';
      D.rect(gg, -1.52, 0.72, 3.04, 2.07, 0.06);
      // Routing lines between Coordinator -> Planner -> Workers
      gg.fillStyle = C.gold;
      D.rect(gg, -0.04, 1.88, 0.08, 0.38);
      D.rect(gg, -0.92, 1.84, 1.84, 0.07);
      D.rect(gg, -0.92, 1.48, 0.08, 0.40);
      D.rect(gg, 0.84, 1.48, 0.08, 0.40);
    }, C.kraft, { lip: 0.85, shadow: 0.85 });
  };

  const frontPts = P2.fromDrawing((gg) => {
    // Top Coordinator node + two bottom Worker/OCR nodes bridged by paper tabs
    D.rect(gg, -0.68, 2.12, 1.36, 0.52, 0.08);
    D.rect(gg, -0.22, 1.42, 0.44, 0.78);
    D.rect(gg, -1.42, 0.92, 2.84, 0.62, 0.08);
    D.rect(gg, -1.10, 0, 0.20, 0.98);
    D.rect(gg, 0.90, 0, 0.20, 0.98);
  }, { w: 3.1, h: 2.8, name: 'agentNodes' });

  const paintFront = (P) => {
    P.fill(C.kraftDark);
    P.felt(0.5);
    P.layer((gg) => {
      // Top Coordinator card
      gg.fillStyle = C.terracotta;
      D.rect(gg, -0.62, 2.16, 1.24, 0.44, 0.06);
      // Bottom 3 sub-agent & OCR cards
      gg.fillStyle = C.jade;
      D.rect(gg, -1.34, 0.98, 0.80, 0.50, 0.05);
      gg.fillStyle = C.gold;
      D.rect(gg, -0.40, 0.98, 0.80, 0.50, 0.05);
      gg.fillStyle = C.creamCore;
      D.rect(gg, 0.54, 0.98, 0.80, 0.50, 0.05);
    }, C.terracotta, { lip: 0.95, shadow: 0.95 });
  };

  return layeredCard([
    { pts: backPts, paint: paintBack, z: 0 },
    { pts: frontPts, paint: paintFront, z: 0.28 },
  ], {
    paper, seed, thickness: 0.08, edgeWidth: 0.05,
    pxPerUnit: print.pxPerUnit ?? 54, effects: print.effects ?? 1,
  });
}

export function buildPaperDrone(H, seed = 580) {
  // 3D Multi-Card Paper Quadcopter Drone circling gently above Station 5 (field survey photography motif!)
  const g = new H.THREE.Group();
  const bodyPts = P2.fromDrawing((gg) => {
    D.rect(gg, -0.95, 0.18, 1.90, 0.26, 0.08);
    D.ell(gg, 0, 0.34, 0.48, 0.24);
    D.rect(gg, -0.58, 0, 0.12, 0.22);
    D.rect(gg, 0.46, 0, 0.12, 0.22);
  }, { w: 2.05, h: 0.66, name: 'droneBody' });

  const paintBody = (P) => {
    P.gradient(C.creamCore, C.creamWall, 0.4);
    P.felt(0.5);
    P.layer((gg) => {
      gg.fillStyle = C.terracotta;
      D.rect(gg, -0.44, 0.24, 0.88, 0.20, 0.06);
      gg.fillStyle = C.jade;
      D.rect(gg, -0.88, 0.22, 0.28, 0.12, 0.03);
      D.rect(gg, 0.60, 0.22, 0.28, 0.12, 0.03);
      gg.fillStyle = C.ink;
      D.ell(gg, 0, 0.20, 0.13, 0.13);
    }, C.terracotta, { lip: 0.9, shadow: 0.8 });
  };

  const armA = makeCard(bodyPts, { paper: H.paper, seed, thickness: 0.065, edgeWidth: 0.045, pxPerUnit: 64, back: 'mirror', folds: [], paint: paintBody });
  const armB = makeCard(bodyPts, { paper: H.paper, seed: seed + 1, thickness: 0.065, edgeWidth: 0.045, pxPerUnit: 64, back: 'mirror', folds: [], paint: paintBody });
  armB.rotation.y = Math.PI / 2;
  g.add(armA, armB);

  const rotorPts = P2.fromDrawing((gg) => {
    D.ell(gg, -0.27, 0.26, 0.27, 0.085);
    D.ell(gg, 0.27, 0.26, 0.27, 0.085);
    D.ell(gg, 0, 0.26, 0.09, 0.09);
  }, { w: 1.18, h: 0.54, name: 'rotor' }).map(([x, y]) => [x, y - 0.26]);

  const rotors = [];
  for (const [rx, rz] of [[-0.86, 0], [0.86, 0], [0, -0.86], [0, 0.86]]) {
    const rMesh = makeCard(rotorPts, {
      paper: H.paper, seed: seed + 10, thickness: 0.045, edgeWidth: 0.03, pxPerUnit: 56, back: 'mirror', folds: [],
      paint: (P) => {
        P.fill(C.goldBright);
        P.felt(0.4);
        P.layer((gg) => {
          gg.fillStyle = C.terracotta;
          D.ell(gg, 0, 0, 0.08, 0.08);
        }, C.terracotta, { lip: 0.7 });
      },
    });
    rMesh.rotation.x = -Math.PI / 2;
    const piv = new H.THREE.Group();
    piv.position.set(rx, 0.48, rz);
    piv.add(rMesh);
    g.add(piv);
    rotors.push(piv);
  }
  g.scale.setScalar(1.36);
  g.userData.rotors = rotors;
  return g;
}

// ====================================================================================================================
// SECONDARY CELEBRATORY CHAPTER TOTEMS & SHARED WORLD DRESSING (~14 Varied Prop Kinds)
// ====================================================================================================================

export function makeChapterBanner(chapterIdx) {
  // Celebratory pop-up milestone banner totem unlocked when visiting each station!
  const colors = [C.terracotta, C.slateBlue, C.olive, C.jade, C.gold][chapterIdx % 5];
  return P2.drawnPiece((g, ink) => {
    // Post & stone plinth
    g.fillStyle = ink(C.stoneDark);
    D.rect(g, -0.52, 0, 1.04, 0.26, 0.05);
    g.fillStyle = ink(C.kraftDark);
    D.rect(g, -0.11, 0.22, 0.22, 3.15);
    // Pennant flag & stamp medallion
    g.fillStyle = ink(colors);
    D.poly(g, [[0.06, 1.55], [1.46, 1.78], [1.22, 2.28], [1.46, 2.78], [0.06, 3.02]]);
    g.fillStyle = ink(C.creamCore);
    D.ell(g, 0.64, 2.28, 0.40, 0.40);
    g.fillStyle = ink(C.goldBright);
    D.ell(g, 0, 3.44, 0.20, 0.20);
    // Chapter Roman/bar ticks (1..5 bars, clean cut-paper graphic without tiny unreadable text)
    g.fillStyle = ink(colors, 'print');
    const nTicks = chapterIdx + 1;
    for (let i = 0; i < nTicks; i++) {
      const tx = 0.64 + (i - (nTicks - 1) / 2) * 0.11;
      D.rect(g, tx - 0.035, 2.12, 0.07, 0.32, 0.02);
    }
  }, { w: 3.1, h: 3.75, name: `banner-${chapterIdx}` });
}

export function makeBushLayers(rnd, col = null) {
  const w = 4.6 + rnd() * 2.2;
  const base = col || (rnd() < 0.55 ? C.bushA : C.bushB);
  const inner = P2.mix(base, C.creamWall, 0.42);
  const paintBody = (c, flowers) => (P) => {
    const { box, r } = P;
    P.gradient(P2.shade(c, 0.12), P2.shade(c, -0.16), 0.5);
    P.felt(0.55);
    if (flowers) {
      P.layer((gg) => {
        for (let i = 0; i < 6; i++) {
          const fx = box.x0 + box.w * (0.18 + 0.64 * (i / 5)) + (r() - 0.5) * 0.25;
          const fy = box.h * (0.36 + r() * 0.42);
          P2.motif.flower(gg, fx, fy, 0.22, i % 2 ? C.creamCore : C.terracottaLight, C.goldBright);
        }
      }, C.creamCore, { lip: 0.9, shadow: 0.85 });
    }
    P.innerShade(P2.shade(c, -0.55), { alpha: 0.34, blurPx: 8 });
  };
  return {
    w,
    h: w * 0.44,
    layers: [
      { pts: P2.roughen(P2.shape.mound(rnd, { w, h: w * 0.44, lobes: 7, depth: 0.18 }), rnd), paint: paintBody(P2.shade(base, -0.08), false), z: 0 },
      { pts: P2.roughen(P2.shape.mound(rnd, { w: w * 0.74, h: w * 0.31, lobes: 5, depth: 0.15 }), rnd), paint: paintBody(inner, rnd() < 0.65), z: 0.34 },
    ],
  };
}

export function makeHillSail(rnd, w, h, col) {
  const pts = P2.roughen(P2.shape.hill(rnd, { w, h, bumps: 3 }), rnd);
  const paint = (P) => {
    const { box } = P;
    P.gradient(P2.shade(col, 0.14), P2.shade(col, -0.14), 0.5);
    P.felt(0.55);
    // Pale paper crest band along the upper hill silhouette
    P.layer((gg) => {
      gg.fillStyle = P2.mix(col, C.creamCore, 0.38);
      gg.fillRect(box.x0 - 0.5, box.h * 0.68, box.w + 1, box.h * 0.4);
    }, P2.mix(col, C.creamCore, 0.38), { lip: 0.75, rim: 0.4, shadow: 0.5 });
    P.marks('tick', { color: P2.shade(col, -0.35), alpha: 0.25, size: 0.05 });
    P.innerShade(P2.shade(col, -0.5), { alpha: 0.28, blurPx: 10 });
  };
  return [pts, paint];
}

export const PROPS = {
  lamp: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink(C.stoneDark);
    D.rect(g, -0.32, 0, 0.64, 0.22, 0.04);
    g.fillStyle = ink(C.ink);
    D.rect(g, -0.08, 0.18, 0.16, 2.45);
    g.fillStyle = ink(C.windowGlow);
    D.rect(g, -0.26, 2.48, 0.52, 0.54, 0.08);
    g.fillStyle = ink(C.jadeDeep);
    D.poly(g, [[-0.38, 2.98], [0, 3.28], [0.38, 2.98]]);
  }, { w: 0.9, h: 3.4, name: 'lamp' }),

  bench: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink(C.inkSoft);
    D.rect(g, -0.95, 0, 0.18, 0.95);
    D.rect(g, 0.77, 0, 0.18, 0.95);
    g.fillStyle = ink(C.kraft);
    D.rect(g, -1.15, 0.46, 2.30, 0.18, 0.04);
    D.rect(g, -1.12, 0.74, 2.24, 0.28, 0.05);
  }, { w: 2.5, h: 1.15, name: 'bench' }),

  bicycle: () => P2.drawnPiece((g, ink) => {
    // Chunky campus bicycle card (fat wheel discs + frame triangle + saddle + basket)
    g.fillStyle = ink(C.ink);
    D.ell(g, -0.64, 0.42, 0.42, 0.42);
    D.ell(g, 0.64, 0.42, 0.42, 0.42);
    g.fillStyle = ink(C.creamWall);
    D.ell(g, -0.64, 0.42, 0.24, 0.24);
    D.ell(g, 0.64, 0.42, 0.24, 0.24);
    g.fillStyle = ink(C.jade);
    D.poly(g, [[-0.64, 0.42], [-0.08, 0.96], [0.54, 0.96], [0.02, 0.42]]);
    D.rect(g, 0.44, 0.42, 0.14, 0.78);
    g.fillStyle = ink(C.kraft);
    D.rect(g, -0.24, 0.96, 0.34, 0.14, 0.05);
    D.rect(g, 0.54, 0.88, 0.34, 0.30, 0.04);
  }, { w: 2.35, h: 1.35, name: 'bicycle' }),

  milestone: (rnd) => P2.drawnPiece((g, ink) => {
    // Survey coordinate milestone marker ("N=1" compass stone)
    g.fillStyle = ink(C.stoneDark);
    D.rect(g, -0.54, 0, 1.08, 0.24, 0.04);
    g.fillStyle = ink(C.creamWall);
    D.rect(g, -0.42, 0.20, 0.84, 1.32, 0.12);
    g.fillStyle = ink(rnd() < 0.5 ? C.terracotta : C.jade);
    D.rect(g, -0.32, 1.12, 0.64, 0.24, 0.04);
    g.fillStyle = ink(C.goldBright);
    D.ell(g, 0, 0.78, 0.16, 0.16);
  }, { w: 1.25, h: 1.65, name: 'milestone' }),

  rock: (rnd) => {
    const w = 2.8 + rnd() * 1.6;
    const h = w * (0.54 + rnd() * 0.12);
    const pts = P2.roughen(P2.shape.mound(rnd, { w, h, lobes: 4, depth: 0.12 }), rnd);
    const paint = (P) => {
      P.gradient(P2.shade(C.stone, 0.12), P2.shade(C.stoneDark, -0.08), 0.45);
      P.felt(0.55);
      P.layer((gg) => {
        gg.fillStyle = P2.shade(C.stoneDark, -0.15);
        D.poly(gg, [[0.08 * w, 0], [0.52 * w, 0], [0.35 * w, h * 0.85], [-0.05 * w, h * 0.55]]);
      }, C.stoneDark, { lip: 0.75 });
      P.innerShade(P2.shade(C.stoneDark, -0.45), { alpha: 0.35, blurPx: 7 });
    };
    return [pts, paint];
  },

  tuft: (rnd) => {
    const w = 2.4 + rnd() * 1.1;
    const h = 1.5 + rnd() * 0.7;
    const col = rnd() < 0.5 ? C.platanusA : C.bushB;
    const pts = P2.roughen(P2.shape.mound(rnd, { w, h, lobes: 6, depth: 0.36 }), rnd);
    const paint = (P) => {
      P.gradient(P2.shade(col, 0.14), P2.shade(col, -0.18), 0.5);
      P.felt(0.5);
      P.innerShade(P2.shade(col, -0.5), { alpha: 0.3, blurPx: 6 });
    };
    return [pts, paint];
  },

  flowers: (rnd) => {
    const w = 3.2 + rnd() * 1.4;
    const pts = P2.roughen(P2.shape.mound(rnd, { w, h: 1.45, lobes: 8, depth: 0.24 }), rnd);
    const paint = (P) => {
      const { box, r } = P;
      P.gradient(P2.shade(C.bushA, 0.08), P2.shade(C.bushA, -0.18), 0.5);
      P.felt(0.5);
      P.layer((gg) => {
        for (let i = 0; i < 6; i++) {
          const fx = box.x0 + box.w * (0.14 + 0.72 * (i / 5));
          const fy = 0.45 + r() * 0.65;
          P2.motif.flower(gg, fx, fy, 0.22, i % 2 === 0 ? C.creamCore : C.lotusPink, C.goldBright);
        }
      }, C.creamCore, { lip: 0.9, shadow: 0.85 });
      P.innerShade(C.jadeDeep, { alpha: 0.3, blurPx: 6 });
    };
    return [pts, paint];
  },

  reeds: (rnd) => {
    const pts = P2.roughen(P2.shape.mound(rnd, { w: 2.6, h: 2.8, lobes: 7, depth: 0.38 }), rnd);
    const paint = (P) => {
      P.gradient(C.lotusLeaf, P2.shade(C.lotusLeaf, -0.22), 0.45);
      P.felt(0.5);
      P.layer((gg) => {
        gg.fillStyle = C.kraftDark;
        D.ell(gg, -0.45, 2.05, 0.12, 0.32);
        D.ell(gg, 0.38, 2.18, 0.12, 0.32);
      }, C.kraftDark, { lip: 0.8 });
      P.innerShade(C.jadeDeep, { alpha: 0.32, blurPx: 6 });
    };
    return [pts, paint];
  },

  stoneStool: () => P2.drawnPiece((g, ink) => {
    // Campus / Lingnan garden drum stone stool + books stack
    g.fillStyle = ink(C.stoneDark);
    D.rect(g, -0.36, 0, 0.72, 0.16, 0.04);
    g.fillStyle = ink(C.stone);
    D.ell(g, 0, 0.48, 0.48, 0.38);
    g.fillStyle = ink(C.creamWall);
    D.rect(g, -0.50, 0.74, 1.00, 0.16, 0.05);
    g.fillStyle = ink(C.terracotta);
    D.rect(g, -0.28, 0.88, 0.56, 0.14, 0.03);
    g.fillStyle = ink(C.jade);
    D.rect(g, -0.24, 1.01, 0.48, 0.12, 0.03);
  }, { w: 1.2, h: 1.25, name: 'stoneStool' }),

  surveyDesk: () => P2.drawnPiece((g, ink) => {
    // Field questionnaire & Stata/Python laptop desk card (Station 4)
    g.fillStyle = ink(C.kraftDark);
    D.rect(g, -1.25, 0, 0.20, 1.08);
    D.rect(g, 1.05, 0, 0.20, 1.08);
    g.fillStyle = ink(C.kraft);
    D.rect(g, -1.42, 0.98, 2.84, 0.22, 0.05);
    // Laptop screen + stacked questionnaires
    g.fillStyle = ink(C.slateDark);
    D.rect(g, -0.95, 1.18, 1.05, 0.74, 0.06);
    g.fillStyle = ink(C.creamCore);
    D.rect(g, -0.85, 1.28, 0.85, 0.54, 0.03);
    D.rect(g, 0.26, 1.18, 0.82, 0.46, 0.04);
    g.fillStyle = ink(C.terracotta, 'print');
    D.rect(g, -0.75, 1.54, 0.62, 0.08);
    D.rect(g, 0.36, 1.44, 0.58, 0.08);
  }, { w: 3.05, h: 2.1, name: 'surveyDesk' }),

  birdCritter: () => P2.drawnPiece((g, ink) => {
    // Small folded-paper campus wagtail / magpie critter that pecks & hops
    g.fillStyle = ink(C.ink);
    D.poly(g, [[-0.58, 0.46], [-0.18, 0.36], [-0.24, 0.22]]);
    g.fillStyle = ink(C.creamCore);
    D.ell(g, 0.02, 0.40, 0.36, 0.26);
    g.fillStyle = ink(C.slateDark);
    D.ell(g, 0.02, 0.46, 0.26, 0.16, -0.2);
    D.ell(g, 0.32, 0.62, 0.18, 0.18);
    g.fillStyle = ink(C.gold);
    D.poly(g, [[0.46, 0.64], [0.64, 0.58], [0.46, 0.54]]);
    g.fillStyle = ink(C.kraftDark);
    D.rect(g, -0.08, 0, 0.09, 0.24);
    D.rect(g, 0.08, 0, 0.09, 0.24);
  }, { w: 1.4, h: 0.92, name: 'paperBird' }),

  campusCat: (rnd) => P2.drawnPiece((g, ink) => {
    // SYSU / Wuhan campus ginger-or-calico paper cat
    const coat = rnd() < 0.55 ? '#d68a48' : C.creamWall;
    g.fillStyle = ink(coat);
    D.poly(g, [[-0.64, 0.38], [-0.46, 0.84], [-0.30, 0.42]]);
    D.ell(g, -0.04, 0.42, 0.44, 0.28);
    D.rect(g, -0.34, 0, 0.16, 0.32, 0.04);
    D.rect(g, 0.16, 0, 0.16, 0.32, 0.04);
    D.ell(g, 0.36, 0.66, 0.24, 0.22);
    D.poly(g, [[0.18, 0.80], [0.24, 1.02], [0.36, 0.84]]);
    D.poly(g, [[0.36, 0.84], [0.48, 1.02], [0.54, 0.80]]);
    g.fillStyle = ink(C.terracotta, 'print');
    D.ell(g, -0.06, 0.52, 0.16, 0.10);
    g.fillStyle = ink(C.ink, 'print');
    D.ell(g, 0.44, 0.68, 0.035, 0.04);
  }, { w: 1.45, h: 1.15, name: 'campusCat' }),

  compassCorner: () => P2.drawnPiece((g, ink) => {
    // Foreground macro framing card: die-cut field-notebook drafting set-square & compass corner
    g.fillStyle = ink(C.kraft);
    D.poly(g, [[-2.2, 0], [2.2, 0], [2.2, 0.65], [-1.2, 2.45], [-2.2, 2.45]]);
    g.fillStyle = ink(C.creamWall);
    D.poly(g, [[-1.75, 0.32], [1.25, 0.32], [-1.75, 1.88]]);
    g.fillStyle = ink(C.terracotta);
    D.ell(g, -1.65, 2.05, 0.26, 0.26);
  }, { w: 4.6, h: 2.6, name: 'compassCorner' }),

  // ---- v2 Extra Architectural & Field Props ----
  surveyTripod: () => P2.drawnPiece((g, ink) => {
    // Field survey total-station / theodolite on yellow timber tripod legs
    g.fillStyle = ink(C.gold);
    D.poly(g, [[-0.64, 0], [-0.48, 0], [-0.08, 1.38], [-0.22, 1.38]]);
    D.poly(g, [[0.48, 0], [0.64, 0], [0.22, 1.38], [0.08, 1.38]]);
    D.rect(g, -0.07, 0, 0.14, 1.38);
    g.fillStyle = ink(C.slateDark);
    D.rect(g, -0.28, 1.32, 0.56, 0.16, 0.04);
    g.fillStyle = ink(C.terracotta);
    D.rect(g, -0.22, 1.46, 0.44, 0.42, 0.06);
    g.fillStyle = ink(C.creamCore, 'print');
    D.ell(g, 0, 1.67, 0.14, 0.14);
    g.fillStyle = ink(C.ink, 'print');
    D.ell(g, 0, 1.67, 0.07, 0.07);
  }, { w: 1.5, h: 2.0, name: 'surveyTripod' }),

  bookCart: () => P2.drawnPiece((g, ink) => {
    // SYSU seminar wooden book cart loaded with colourful sociology volumes
    g.fillStyle = ink(C.ink);
    D.ell(g, -0.62, 0.18, 0.18, 0.18);
    D.ell(g, 0.62, 0.18, 0.18, 0.18);
    g.fillStyle = ink(C.kraftDark);
    D.rect(g, -0.82, 0.28, 1.64, 1.24, 0.07);
    g.fillStyle = ink(C.creamWall);
    D.rect(g, -0.70, 0.42, 1.40, 0.42, 0.03);
    D.rect(g, -0.70, 0.96, 1.40, 0.44, 0.03);
    const cols = [C.terracotta, C.jade, C.gold, C.slateBlue, C.terracottaDeep];
    for (let i = 0; i < 5; i++) {
      g.fillStyle = ink(cols[i], 'print');
      D.rect(g, -0.64 + i * 0.26, 0.98, 0.21, 0.38, 0.02);
      g.fillStyle = ink(cols[(i + 2) % 5], 'print');
      D.rect(g, -0.64 + i * 0.26, 0.44, 0.21, 0.36, 0.02);
    }
  }, { w: 1.85, h: 1.65, name: 'bookCart' }),

  palletJack: () => P2.drawnPiece((g, ink) => {
    // Shenzhen Foxconn workshop yellow hydraulic pallet jack + kraft shipping box
    g.fillStyle = ink(C.ink);
    D.ell(g, -0.72, 0.16, 0.16, 0.16);
    D.ell(g, 0.56, 0.14, 0.14, 0.14);
    g.fillStyle = ink(C.gold);
    D.rect(g, -0.86, 0.18, 1.58, 0.18, 0.04);
    D.rect(g, -0.78, 0.32, 0.20, 0.98, 0.04);
    g.fillStyle = ink(C.ink);
    D.rect(g, -0.88, 1.24, 0.36, 0.12, 0.04);
    g.fillStyle = ink(C.kraft);
    D.rect(g, -0.38, 0.36, 0.96, 0.82, 0.05);
    g.fillStyle = ink(C.creamCore, 'print');
    D.rect(g, -0.14, 0.76, 0.48, 0.24, 0.02);
    g.fillStyle = ink(C.terracotta, 'print');
    D.rect(g, -0.08, 0.85, 0.32, 0.07);
  }, { w: 1.95, h: 1.5, name: 'palletJack' }),

  steppingStones: () => P2.drawnPiece((g, ink) => {
    // Connected low cut-granite garden stepping stone cluster by the lotus canal bank (single connected cut)
    g.fillStyle = ink(C.stoneDark);
    D.rect(g, -0.56, 0, 1.12, 0.14, 0.04);
    D.ell(g, -0.38, 0.22, 0.48, 0.20);
    D.ell(g, 0.36, 0.20, 0.44, 0.18);
    g.fillStyle = ink(C.stone);
    D.ell(g, -0.38, 0.26, 0.44, 0.16);
    D.ell(g, 0.36, 0.24, 0.38, 0.14);
    g.fillStyle = ink(C.creamWall, 'print');
    D.ell(g, -0.42, 0.29, 0.24, 0.07);
  }, { w: 1.95, h: 0.56, name: 'steppingStones' }),

  lotusStand: () => P2.drawnPiece((g, ink) => {
    // Standing 3D cut-paper lotus leaves & pink Lingnan lotus bud on canal bank
    g.fillStyle = ink(C.jadeDeep);
    D.rect(g, -0.44, 0, 0.10, 0.85);
    D.rect(g, 0.18, 0, 0.10, 1.05);
    D.rect(g, -0.08, 0, 0.09, 1.25);
    g.fillStyle = ink(C.lotusLeaf);
    D.ell(g, -0.44, 0.88, 0.48, 0.24, -0.12);
    D.ell(g, 0.24, 1.06, 0.52, 0.26, 0.14);
    g.fillStyle = ink(C.lotusPink);
    D.ell(g, -0.04, 1.34, 0.24, 0.30);
    g.fillStyle = ink(C.creamCore, 'print');
    D.ell(g, -0.04, 1.40, 0.11, 0.16);
  }, { w: 1.9, h: 1.75, name: 'lotusStand' }),

  // ---- v2 6 Living Paper Critter Species (float, peck, pet, shy, perch) ----
  paperDuck: () => P2.drawnPiece((g, ink) => {
    // Folded white origami/cut-paper duck gliding on the Kangle lotus canal (faces +x)
    g.fillStyle = ink(C.creamCore);
    D.poly(g, [[-0.56, 0.18], [-0.32, 0.52], [0.22, 0.46], [0.34, 0.12], [-0.42, 0.06]]);
    D.ell(g, -0.04, 0.26, 0.42, 0.22);
    D.ell(g, 0.28, 0.54, 0.18, 0.22);
    // Folded paper wing crease
    g.fillStyle = ink(C.creamWall);
    D.poly(g, [[-0.32, 0.26], [0.10, 0.42], [0.04, 0.18]]);
    // Gold bill & dark ink eye
    g.fillStyle = ink(C.goldBright);
    D.poly(g, [[0.42, 0.58], [0.62, 0.52], [0.42, 0.46]]);
    g.fillStyle = ink(C.ink, 'print');
    D.ell(g, 0.33, 0.58, 0.032, 0.035);
  }, { w: 1.35, h: 0.85, name: 'paperDuck' }),

  paperBoat: () => P2.drawnPiece((g, ink) => {
    // Classic origami folded paper boat with terracotta waterline stripe
    g.fillStyle = ink(C.creamCore);
    D.poly(g, [[-0.86, 0.44], [0.86, 0.44], [0.56, 0.04], [-0.56, 0.04]]);
    // Central folded paper peak sail
    g.fillStyle = ink(C.creamWall);
    D.poly(g, [[-0.38, 0.42], [0, 0.86], [0.38, 0.42]]);
    g.fillStyle = ink(C.terracotta);
    D.poly(g, [[-0.68, 0.18], [0.68, 0.18], [0.58, 0.06], [-0.58, 0.06]]);
  }, { w: 1.85, h: 0.96, name: 'paperBoat' }),

  pigeon: () => P2.drawnPiece((g, ink) => {
    // Plump campus white-and-slate pigeon that pecks & scatters when hero runs/jumps by!
    g.fillStyle = ink(C.terracotta);
    D.rect(g, -0.08, 0, 0.08, 0.20);
    D.rect(g, 0.06, 0, 0.08, 0.20);
    g.fillStyle = ink(C.creamCore);
    D.poly(g, [[-0.54, 0.38], [-0.16, 0.44], [-0.20, 0.20]]);
    D.ell(g, 0.02, 0.38, 0.34, 0.25);
    D.ell(g, 0.28, 0.60, 0.18, 0.18);
    // Slate wing bars &jade iridescent neck band
    g.fillStyle = ink(C.slatePale);
    D.ell(g, -0.04, 0.40, 0.24, 0.15, -0.18);
    g.fillStyle = ink(C.jadeLight, 'print');
    D.rect(g, 0.16, 0.46, 0.18, 0.07, 0.03);
    g.fillStyle = ink(C.gold);
    D.poly(g, [[0.43, 0.62], [0.58, 0.57], [0.43, 0.53]]);
    g.fillStyle = ink(C.ink, 'print');
    D.ell(g, 0.34, 0.63, 0.03, 0.034);
  }, { w: 1.3, h: 0.88, name: 'pigeon' }),

  calicoCat: () => P2.drawnPiece((g, ink) => {
    // SYSU red-brick arcade Three-Colour Calico Cat ("三花校猫": cream, ginger & dark ink patches)
    g.fillStyle = ink(C.creamCore);
    D.poly(g, [[-0.66, 0.40], [-0.48, 0.88], [-0.30, 0.44]]);
    D.ell(g, -0.02, 0.42, 0.45, 0.28);
    D.rect(g, -0.34, 0, 0.16, 0.32, 0.04);
    D.rect(g, 0.16, 0, 0.16, 0.32, 0.04);
    D.ell(g, 0.36, 0.66, 0.24, 0.22);
    // Pointed ears (one ginger, one ink!)
    g.fillStyle = ink('#d68a48');
    D.poly(g, [[0.17, 0.80], [0.24, 1.04], [0.36, 0.84]]);
    g.fillStyle = ink(C.ink);
    D.poly(g, [[0.36, 0.84], [0.48, 1.04], [0.55, 0.80]]);
    // Calico saddle patches
    g.fillStyle = ink('#d68a48', 'print');
    D.ell(g, -0.12, 0.52, 0.18, 0.12);
    g.fillStyle = ink(C.ink, 'print');
    D.ell(g, 0.08, 0.46, 0.13, 0.10);
    D.ell(g, -0.52, 0.68, 0.09, 0.16);
    D.ell(g, 0.44, 0.68, 0.035, 0.04);
  }, { w: 1.48, h: 1.16, name: 'calicoCat' }),

  squirrel: () => P2.drawnPiece((g, ink) => {
    // Woodland paper squirrel with oversized curled bushy kraft-terracotta tail (`shy` behaviour)
    g.fillStyle = ink(C.terracotta);
    D.ell(g, -0.36, 0.58, 0.28, 0.42, 0.28);
    D.ell(g, -0.44, 0.84, 0.22, 0.22);
    g.fillStyle = ink(C.kraft);
    D.ell(g, 0.06, 0.36, 0.26, 0.28);
    D.rect(g, -0.08, 0, 0.28, 0.18, 0.05);
    D.ell(g, 0.24, 0.64, 0.18, 0.17);
    D.poly(g, [[0.14, 0.76], [0.20, 0.95], [0.28, 0.78]]);
    g.fillStyle = ink(C.creamCore, 'print');
    D.ell(g, 0.14, 0.34, 0.12, 0.18);
    g.fillStyle = ink(C.goldBright, 'print');
    D.ell(g, 0.36, 0.44, 0.09, 0.09); // holding a tiny golden acorn!
    g.fillStyle = ink(C.ink, 'print');
    D.ell(g, 0.30, 0.66, 0.03, 0.034);
  }, { w: 1.28, h: 1.12, name: 'squirrel' }),

  magpie: () => P2.drawnPiece((g, ink) => {
    // Perched auspicious paper magpie ("报晓喜鹊": deep slate-ink tail, crisp cream belly, jade wing gleam)
    g.fillStyle = ink(C.ink);
    D.rect(g, -0.07, 0, 0.08, 0.22);
    D.rect(g, 0.05, 0, 0.08, 0.22);
    D.poly(g, [[-0.74, 0.54], [-0.16, 0.42], [-0.22, 0.24]]);
    D.ell(g, 0.04, 0.42, 0.32, 0.24);
    D.ell(g, 0.30, 0.64, 0.18, 0.18);
    g.fillStyle = ink(C.creamCore);
    D.ell(g, 0.08, 0.34, 0.22, 0.15);
    g.fillStyle = ink(C.jadeLight, 'print');
    D.ell(g, -0.04, 0.46, 0.20, 0.11, -0.2);
    g.fillStyle = ink(C.gold);
    D.poly(g, [[0.45, 0.66], [0.64, 0.60], [0.45, 0.55]]);
    g.fillStyle = ink(C.creamCore, 'print');
    D.ell(g, 0.34, 0.66, 0.03, 0.03);
  }, { w: 1.5, h: 0.94, name: 'magpie' }),
};

// ====================================================================================================================
// v2 ARCHITECTURAL ADDITIONS: Wuhan Campus Tea/Book Kiosk (with Smoke Chimney) & Stone Campus Archway
// ====================================================================================================================

export function buildCampusTeaKiosk({ paper, seed = 140, print = {} } = {}) {
  // Compact 3D boxFold Wuhan campus tea & book kiosk with warm glowing service window & smoking terracotta chimney!
  const w = 2.8, d = 2.2, wallH = 2.15, roofH = 0.95;
  const paintFront = (P) => {
    const { box } = P;
    P.gradient(C.creamCore, C.creamWall, 0.45);
    P.felt(0.5);
    P.layer((gg) => {
      gg.fillStyle = C.kraftDark;
      gg.fillRect(box.x0 - 0.3, 0, box.w + 0.6, 0.82);
      gg.fillStyle = C.jade;
      gg.fillRect(box.x0 - 0.3, wallH - 0.28, box.w + 0.6, 0.22);
      // Striped awning above service counter
      gg.fillStyle = C.terracotta;
      for (let sx = -1.15; sx < 1.1; sx += 0.46) {
        D.rect(gg, sx, 1.62, 0.24, 0.26, 0.03);
      }
    }, C.kraftDark, { lip: 0.85, shadow: 0.85 });
    paintWindowGrid(P, [{ x: -0.92, y: 0.84, w: 1.84, h: 0.78, arched: false }], C.kraftDark, C.windowGlow, C.kraft);
    P.innerShade(C.stoneDark, { alpha: 0.28, blurPx: 6 });
  };
  const paintSide = (P) => {
    P.gradient(C.creamWall, C.stone, 0.45);
    P.felt(0.5);
    paintWindowGrid(P, [{ x: P.box.x0 + P.box.w * 0.28, y: 0.88, w: P.box.w * 0.44, h: 0.74, arched: false }], C.kraftDark);
    P.innerShade(C.stoneDark, { alpha: 0.28, blurPx: 6 });
  };
  const paintRoof = (P) => {
    P.fill(C.terracottaDeep);
    P2.scallopTiles(P, P.box, { color: C.terracotta, rows: 4 });
  };
  const g = boxFold({
    w, d, wallH, roofH, overhang: 0.22, paper, seed, print,
    paints: { front: paintFront, gable: paintSide, roof: paintRoof },
  });

  // Little terracotta tea-kettle chimney stack on ridge for warm morning smoke (`life.puffs`)
  const chim = crossCard(
    P2.fromDrawing((gg) => {
      D.rect(gg, -0.20, 0, 0.40, 0.76, 0.03);
      D.rect(gg, -0.26, 0.68, 0.52, 0.14, 0.03);
    }, { w: 0.62, h: 0.92, name: 'kioskChimney' }),
    {
      paper, seed: seed + 12, thickness: 0.06, edgeWidth: 0.035, pxPerUnit: 52, effects: 1,
      paint: (P) => { P.gradient(C.terracotta, C.terracottaDeep, 0.45); P.felt(0.5); },
    },
  );
  chim.position.set(0.68, -0.06, 0);
  g.userData.ridge.add(chim);
  g.userData.chimneyTop = { object: chim, offset: [0, 0.88, 0] };
  return g;
}

export function buildCampusArchway({ paper, seed = 155, print = {} } = {}) {
  // Traditional-modern university stone & jade-eave gateway archway ("校门石坊", layeredCard with open portal cutout)
  const hole = [[-0.95, 0], [0.95, 0], [0.95, 2.15], [-0.95, 2.15]];
  const backPts = P2.fromDrawing((gg) => {
    D.rect(gg, -2.15, 0, 4.30, 3.25, 0.08);
    D.poly(gg, [[-2.48, 3.15], [0, 3.85], [2.48, 3.15]]);
  }, { w: 5.1, h: 4.0, name: 'archBack' });
  const frontPts = P2.fromDrawing((gg) => {
    D.rect(gg, -2.05, 0, 0.92, 3.10, 0.04);
    D.rect(gg, 1.13, 0, 0.92, 3.10, 0.04);
    D.rect(gg, -2.25, 2.42, 4.50, 0.68, 0.06);
  }, { w: 4.7, h: 3.3, name: 'archFront' });

  const g = new THREE.Group();
  const base = { paper, thickness: 0.08, edgeWidth: 0.06, pxPerUnit: print.pxPerUnit ?? 50, effects: print.effects ?? 1 };
  const c0 = makeCard(backPts, {
    ...base, seed, holes: [hole], folds: ['bottom'],
    paint: (P) => {
      P.gradient(C.creamCore, C.stone, 0.45);
      P.felt(0.55);
      P.marks('brick', { color: C.stoneDark, alpha: 0.35, size: 0.1 });
      P.layer((gg) => {
        gg.fillStyle = C.jade;
        D.poly(gg, [[-2.42, 3.15], [0, 3.80], [2.42, 3.15], [2.15, 3.00], [-2.15, 3.00]]);
        gg.fillStyle = C.terracotta;
        D.rect(gg, -1.25, 2.52, 2.50, 0.36, 0.05);
        gg.fillStyle = C.goldBright;
        D.ell(gg, 0, 2.70, 0.15, 0.15);
      }, C.jade, { lip: 0.9, shadow: 0.85 });
    },
  });
  const c1 = makeCard(frontPts, {
    ...base, seed: seed + 3, folds: ['bottom'],
    paint: (P) => {
      P.gradient(C.stone, C.stoneDark, 0.45);
      P.felt(0.5);
      P.layer((gg) => {
        gg.fillStyle = C.gold;
        D.rect(gg, -1.38, 2.58, 2.76, 0.34, 0.04);
        gg.fillStyle = C.terracottaDeep;
        D.rect(gg, -1.26, 2.65, 2.52, 0.20, 0.03);
      }, C.gold, { lip: 0.9, shadow: 0.9 });
    },
  });
  c1.position.z = 0.24;
  g.add(c0, c1);
  return g;
}

// ====================================================================================================================
// v2 FIVE HANDS-ON ANIMATED PULL-TAB MECHANISMS (`机关 0/5`) + 12 COLLECTIBLE FIELD SAMPLE STARS (`样本 0/12`)
// ====================================================================================================================

function makePullTabCard(paper, seed = 700, col = C.terracotta) {
  // Signature die-cut paper pull-tab strip with notched arrow grip sticking out from a mechanism base
  const pts = P2.fromDrawing((gg) => {
    D.rect(gg, -0.12, 0.10, 0.92, 0.32, 0.05);
    D.poly(gg, [[0.72, 0.03], [1.18, 0.26], [0.72, 0.49]]);
  }, { w: 2.55, h: 0.62, name: 'pullTab' });
  return makeCard(pts, {
    paper, seed, thickness: 0.06, edgeWidth: 0.035, pxPerUnit: 58, effects: 1, back: 'mirror', folds: [],
    paint: (P) => {
      P.fill(col);
      P.felt(0.45);
      P.layer((gg) => {
        gg.fillStyle = C.goldBright;
        D.poly(gg, [[0.75, 0.11], [1.06, 0.26], [0.75, 0.41]]);
        gg.fillStyle = C.creamCore;
        D.rect(gg, 0.06, 0.22, 0.54, 0.08, 0.02);
      }, C.goldBright, { lip: 0.9, shadow: 0.8 });
    },
  });
}

/**
 * Mechanism 01 (武汉校园): Marketing Challenge Pull-Tab Podium ->
 * Unfolds 3 rising comparative bar-chart columns + Golden 1st-Prize Pop-up Trophy Arch!
 */
export function buildTrophyMechanism({ paper, seed = 710, print = {} } = {}) {
  const g = new THREE.Group();
  const base = { paper, thickness: 0.075, edgeWidth: 0.05, pxPerUnit: print.pxPerUnit ?? 56, effects: 1 };

  // Podium desk card
  const podiumPts = P2.fromDrawing((gg) => {
    D.rect(gg, -1.45, 0, 2.90, 1.15, 0.08);
    D.rect(gg, -1.58, 1.04, 3.16, 0.22, 0.05);
  }, { w: 3.3, h: 1.35, name: 'trophyPodium' });
  const podium = makeCard(podiumPts, {
    ...base, seed, folds: ['bottom'],
    paint: (P) => {
      P.gradient(C.creamCore, C.creamWall, 0.45);
      P.felt(0.5);
      P.layer((gg) => {
        gg.fillStyle = C.terracotta;
        D.rect(gg, -1.55, 1.06, 3.10, 0.18, 0.04);
        gg.fillStyle = C.jade;
        D.rect(gg, -1.18, 0.24, 2.36, 0.62, 0.06);
        gg.fillStyle = C.goldBright;
        D.ell(gg, 0, 0.55, 0.22, 0.22);
      }, C.terracotta, { lip: 0.9, shadow: 0.85 });
    },
  });
  g.add(podium);

  // Side sliding pull-tab arrow
  const pullTab = makePullTabCard(paper, seed + 1, C.terracotta);
  pullTab.position.set(1.25, 0.48, 0.08);
  g.add(pullTab);

  // 3 Hinged Rising Bar-Chart Flaps tucked behind the podium until pulled!
  const barSpecs = [
    [-0.92, 2.05, C.slateBlue],
    [0.0, 2.52, C.jade],
    [0.92, 2.98, C.terracotta],
  ];
  const barPivots = barSpecs.map(([bx, bh, col], i) => {
    const piv = new THREE.Group();
    piv.position.set(bx, 0.16, -0.16);
    const bCard = makeCard(P2.shape.roundedRect(0.62, bh, 0.06), {
      ...base, seed: seed + 10 + i, back: 'kraft', folds: ['bottom'],
      paint: (P) => {
        P.gradient(P2.shade(col, 0.12), P2.shade(col, -0.14), 0.45);
        P.felt(0.5);
        P.layer((gg) => {
          gg.fillStyle = C.goldBright;
          D.rect(gg, -0.22, bh - 0.28, 0.44, 0.14, 0.03);
        }, C.goldBright, { lip: 0.85, shadow: 0.8 });
      },
    });
    piv.add(bCard);
    piv.rotation.x = -Math.PI * 0.48; // tucked low showing quiet kraft backing until pulled!
    g.add(piv);
    return { piv, spring: new Spring({ value: 0, hz: 2.35, zeta: 0.50 }), delay: i * 0.09 };
  });

  // Single-piece connected Golden 1st-Prize Pop-up Trophy & Laurel Arch behind the bars!
  const archPiv = new THREE.Group();
  archPiv.position.set(0, 0.14, -0.34);
  const archPts = P2.fromDrawing((gg) => {
    D.rect(gg, -1.48, 0, 2.96, 0.26, 0.04);
    D.rect(gg, -1.48, 0.20, 0.36, 2.55, 0.06);
    D.rect(gg, 1.12, 0.20, 0.36, 2.55, 0.06);
    D.poly(gg, [[-1.56, 2.62], [0, 3.68], [1.56, 2.62], [1.24, 2.36], [0, 3.22], [-1.24, 2.36]]);
    // Connected central trophy pedestal stem + cup + crown medallion
    D.rect(gg, -0.28, 0.18, 0.56, 1.38);
    D.ell(gg, 0, 2.02, 0.58, 0.64);
    D.ell(gg, 0, 3.42, 0.42, 0.42);
  }, { w: 3.35, h: 3.95, name: 'trophyArch' });

  const archCard = makeCard(archPts, {
    ...base, seed: seed + 25, back: 'kraft', folds: ['bottom'],
    paint: (P) => {
      P.gradient(C.goldBright, C.gold, 0.4);
      P.felt(0.45);
      P.layer((gg) => {
        gg.fillStyle = C.terracotta;
        D.poly(gg, [[-1.44, 2.64], [0, 3.58], [1.44, 2.64], [1.24, 2.48], [0, 3.30], [-1.24, 2.48]]);
        gg.fillStyle = C.creamCore;
        D.ell(gg, 0, 2.06, 0.40, 0.46);
        gg.fillStyle = C.goldBright;
        D.ell(gg, 0, 3.42, 0.28, 0.28);
        gg.fillStyle = C.redStar;
        D.ell(gg, 0, 2.06, 0.20, 0.20);
      }, C.terracotta, { lip: 1.0, shadow: 0.95 });
      P.glow((gc) => {
        D.ell(gc, 0, 2.06, 0.36, 0.36);
        D.ell(gc, 0, 3.42, 0.26, 0.26);
      });
    },
  });
  archPiv.add(archCard);
  archPiv.rotation.x = -Math.PI * 0.49;
  g.add(archPiv);

  const archSpring = new Spring({ value: 0, hz: 2.05, zeta: 0.48 });
  const tabSpring = new Spring({ value: 0, hz: 3.2, zeta: 0.62 });
  let active = false;
  let elapsed = 0;

  g.userData.mech = {
    isActivated: () => active,
    activate() {
      active = true;
      elapsed = 0;
      tabSpring.target = 1;
    },
    reset() {
      active = false;
      elapsed = 0;
      tabSpring.x = tabSpring.v = tabSpring.target = 0;
      archSpring.x = archSpring.v = archSpring.target = 0;
      pullTab.position.x = 1.25;
      archPiv.rotation.x = -Math.PI * 0.48;
      for (const b of barPivots) {
        b.spring.x = b.spring.v = b.spring.target = 0;
        b.piv.rotation.x = -Math.PI * 0.47;
      }
    },
    update(dt) {
      if (active) elapsed += dt;
      const tb = tabSpring.step(dt);
      pullTab.position.x = 1.25 + tb * 0.44;
      for (const b of barPivots) {
        if (active && elapsed >= b.delay) b.spring.target = 1;
        const v = b.spring.step(dt);
        b.piv.rotation.x = -Math.PI * 0.47 * (1 - v);
      }
      if (active && elapsed >= 0.22) archSpring.target = 1;
      const av = archSpring.step(dt);
      archPiv.rotation.x = -Math.PI * 0.48 * (1 - av);
    },
  };
  return g;
}

/**
 * Mechanism 02 (深圳车间): Conveyor Catwalk Dispatch Lever Console ->
 * Swings dispatch lever, surges conveyor crates, and pops up Golden Delivery Badge Flag ("交付达成")!
 */
export function buildDispatchMechanism({ paper, seed = 730, print = {} } = {}) {
  const g = new THREE.Group();
  const base = { paper, thickness: 0.075, edgeWidth: 0.05, pxPerUnit: print.pxPerUnit ?? 56, effects: 1 };

  const consolePts = P2.fromDrawing((gg) => {
    D.rect(gg, -0.78, 0, 1.56, 1.22, 0.08);
    D.poly(gg, [[-0.84, 1.15], [0.84, 1.15], [0.68, 1.52], [-0.68, 1.52]]);
  }, { w: 1.8, h: 1.62, name: 'dispatchConsole' });
  const consoleCard = makeCard(consolePts, {
    ...base, seed, folds: ['bottom'],
    paint: (P) => {
      P.gradient(C.slatePale, C.slateBlue, 0.45);
      P.felt(0.5);
      P.marks('rivet', { color: C.slateDark, alpha: 0.5, size: 0.14 });
      P.layer((gg) => {
        gg.fillStyle = C.gold;
        D.rect(gg, -0.76, 0.18, 1.52, 0.18);
        gg.fillStyle = C.creamCore;
        D.rect(gg, -0.54, 0.62, 1.08, 0.56, 0.05);
        gg.fillStyle = C.jade;
        D.ell(gg, -0.24, 0.90, 0.13, 0.13);
        gg.fillStyle = C.terracotta;
        D.ell(gg, 0.24, 0.90, 0.13, 0.13);
      }, C.creamCore, { lip: 0.85, shadow: 0.85 });
      P.glow((gc) => { D.ell(gc, -0.24, 0.90, 0.12, 0.12); D.ell(gc, 0.24, 0.90, 0.12, 0.12); });
    },
  });
  g.add(consoleCard);

  // Hinged Red-Handle Dispatch Lever arm
  const leverPiv = new THREE.Group();
  leverPiv.position.set(0.62, 0.88, 0.10);
  const leverCard = makeCard(
    P2.fromDrawing((gg) => {
      D.rect(gg, -0.09, 0, 0.18, 0.96, 0.04);
      D.ell(gg, 0, 1.02, 0.22, 0.22);
    }, { w: 0.52, h: 1.32, name: 'dispatchLever' }),
    {
      ...base, seed: seed + 3, back: 'mirror', folds: [],
      paint: (P) => {
        P.fill(C.slateDark);
        P.felt(0.45);
        P.layer((gg) => { gg.fillStyle = C.redStar; D.ell(gg, 0, 1.02, 0.20, 0.20); }, C.redStar, { lip: 0.9 });
      },
    },
  );
  leverPiv.add(leverCard);
  leverPiv.rotation.z = -0.42;
  g.add(leverPiv);

  // Pop-up "订单 → 样品 → 量产 · 交付达成" Golden Gear & Carton Crest behind console (kraft back when folded down!)
  const badgePiv = new THREE.Group();
  badgePiv.position.set(0, 0.20, -0.18);
  const badgePts = P2.fromDrawing((gg) => {
    D.rect(gg, -0.16, 0, 0.32, 1.65);
    D.rect(gg, -1.18, 1.55, 2.36, 1.15, 0.14);
    D.ell(gg, 0, 2.82, 0.44, 0.44);
  }, { w: 2.55, h: 3.35, name: 'deliveryBadge' });
  const badgeCard = makeCard(badgePts, {
    ...base, seed: seed + 8, back: 'kraft', folds: ['bottom'],
    paint: (P) => {
      P.gradient(C.goldBright, C.kraft, 0.45);
      P.felt(0.5);
      P.layer((gg) => {
        gg.fillStyle = C.creamCore;
        D.rect(gg, -1.04, 1.68, 2.08, 0.88, 0.08);
        gg.fillStyle = C.slateBlue; D.rect(gg, -0.84, 1.86, 0.42, 0.52, 0.04);
        gg.fillStyle = C.jade;      D.ell(gg, 0, 2.12, 0.26, 0.26);
        gg.fillStyle = C.terracotta; D.rect(gg, 0.42, 1.86, 0.44, 0.50, 0.04);
        gg.fillStyle = C.redStar;   D.ell(gg, 0, 2.82, 0.26, 0.26);
      }, C.creamCore, { lip: 0.95, shadow: 0.9 });
      P.glow((gc) => { D.ell(gc, 0, 2.82, 0.24, 0.24); });
    },
  });
  badgePiv.add(badgeCard);
  badgePiv.rotation.x = -Math.PI * 0.48;
  g.add(badgePiv);

  const leverSpring = new Spring({ value: 0, hz: 2.8, zeta: 0.52 });
  const badgeSpring = new Spring({ value: 0, hz: 2.15, zeta: 0.48 });
  let active = false;

  g.userData.mech = {
    isActivated: () => active,
    activate() {
      active = true;
      leverSpring.target = 1;
      badgeSpring.target = 1;
    },
    reset() {
      active = false;
      leverSpring.x = leverSpring.v = leverSpring.target = 0;
      badgeSpring.x = badgeSpring.v = badgeSpring.target = 0;
      leverPiv.rotation.z = -0.42;
      badgePiv.rotation.x = -Math.PI * 0.48;
    },
    update(dt) {
      const lv = leverSpring.step(dt);
      const bv = badgeSpring.step(dt);
      leverPiv.rotation.z = -0.42 + lv * 0.94;
      badgePiv.rotation.x = -Math.PI * 0.48 * (1 - bv);
    },
  };
  return g;
}

/**
 * Camp Perimeter Ceremonial Lantern Post (4 placed symmetrically around Station 3 forecourt; ZERO unit numbers!)
 */
export function buildCampLantern({ paper, seed = 745, print = {} } = {}) {
  const g = new THREE.Group();
  const base = { paper, thickness: 0.07, edgeWidth: 0.045, pxPerUnit: print.pxPerUnit ?? 54, effects: 1 };

  const postPts = P2.fromDrawing((gg) => {
    D.rect(gg, -0.38, 0, 0.76, 0.24, 0.04);
    D.rect(gg, -0.10, 0.20, 0.20, 2.35);
    D.rect(gg, -0.34, 2.48, 0.68, 0.14, 0.03);
  }, { w: 0.9, h: 2.7, name: 'campLanternPost' });
  const post = crossCard(postPts, {
    ...base, seed,
    paint: (P) => {
      P.gradient(C.stone, C.oliveDeep, 0.45);
      P.felt(0.5);
      P.layer((gg) => { gg.fillStyle = C.gold; D.rect(gg, -0.12, 1.6, 0.24, 0.16); }, C.gold, { lip: 0.8 });
    },
  });
  g.add(post);

  // Unfolding paper lantern shade crown at top of post
  const shadePiv = new THREE.Group();
  shadePiv.position.set(0, 2.58, 0);
  const shadePts = P2.fromDrawing((gg) => {
    D.rect(gg, -0.42, 0, 0.84, 0.78, 0.10);
    D.poly(gg, [[-0.56, 0.72], [0, 1.12], [0.56, 0.72]]);
  }, { w: 1.22, h: 1.20, name: 'campLanternShade' });
  const shade = crossCard(shadePts, {
    ...base, seed: seed + 4,
    paint: (P) => {
      P.gradient(C.windowGlow, C.gold, 0.4);
      P.felt(0.45);
      P.layer((gg) => {
        gg.fillStyle = C.redStar;
        D.poly(gg, [[-0.54, 0.72], [0, 1.10], [0.54, 0.72]]);
        D.rect(gg, -0.40, 0.02, 0.80, 0.10);
      }, C.redStar, { lip: 0.9, shadow: 0.8 });
      P.glow((gc) => { D.rect(gc, -0.34, 0.14, 0.68, 0.54, 0.06); });
    },
  });
  shadePiv.add(shade);
  shadePiv.rotation.x = -Math.PI * 0.46; // folded down until lit!
  g.add(shadePiv);

  const spring = new Spring({ value: 0, hz: 2.4, zeta: 0.50 });
  g.userData.setLit = (open) => { spring.target = open ? 1 : 0; };
  g.userData.resetLit = () => { spring.x = spring.v = spring.target = 0; shadePiv.rotation.x = -Math.PI * 0.46; };
  g.userData.updateLit = (dt) => {
    const v = spring.step(dt);
    shadePiv.rotation.x = -Math.PI * 0.46 * (1 - v);
    return v;
  };
  return g;
}

/**
 * Mechanism 03 (军营): Sentinel Beacon Pull-Switch Pedestal ->
 * Triggers rhythmic 4-lantern lighting ceremony + unfolds gatehouse Honour Wings (ZERO unit numbers!)
 */
export function buildCampBeaconMechanism({ paper, seed = 760, print = {}, lanterns = [], gateNode = null, onBeat = null } = {}) {
  const g = new THREE.Group();
  const base = { paper, thickness: 0.075, edgeWidth: 0.05, pxPerUnit: print.pxPerUnit ?? 56, effects: 1 };

  const pedPts = P2.fromDrawing((gg) => {
    D.rect(gg, -0.68, 0, 1.36, 0.28, 0.04);
    D.rect(gg, -0.48, 0.24, 0.96, 1.18, 0.06);
    D.ell(gg, 0, 1.54, 0.36, 0.36);
  }, { w: 1.55, h: 1.98, name: 'campPedestal' });
  const ped = makeCard(pedPts, {
    ...base, seed, folds: ['bottom'],
    paint: (P) => {
      P.gradient(C.stone, C.stoneDark, 0.45);
      P.felt(0.5);
      P.layer((gg) => {
        gg.fillStyle = C.olive;
        D.rect(gg, -0.44, 0.34, 0.88, 0.92, 0.04);
        gg.fillStyle = C.goldBright;
        D.ell(gg, 0, 1.54, 0.28, 0.28);
        gg.fillStyle = C.redStar;
        D.ell(gg, 0, 0.82, 0.16, 0.16);
      }, C.olive, { lip: 0.9, shadow: 0.85 });
      P.glow((gc) => { D.ell(gc, 0, 1.54, 0.24, 0.24); });
    },
  });
  g.add(ped);

  const pullTab = makePullTabCard(paper, seed + 2, C.olive);
  pullTab.position.set(0.42, 0.68, 0.08);
  g.add(pullTab);

  const tabSpring = new Spring({ value: 0, hz: 3.0, zeta: 0.6 });
  const wingSpring = new Spring({ value: 0, hz: 2.0, zeta: 0.5 });
  let active = false;
  let elapsed = 0;
  let beatFired = 0;

  g.userData.mech = {
    isActivated: () => active,
    activate() {
      active = true;
      elapsed = 0;
      beatFired = 0;
      tabSpring.target = 1;
    },
    reset() {
      active = false;
      elapsed = 0;
      beatFired = 0;
      tabSpring.x = tabSpring.v = tabSpring.target = 0;
      wingSpring.x = wingSpring.v = wingSpring.target = 0;
      pullTab.position.x = 0.42;
      for (const ln of lanterns) ln.userData.resetLit?.();
      gateNode?.userData.setHonourOpen?.(0);
    },
    update(dt) {
      if (active) {
        elapsed += dt;
        for (let i = 0; i < lanterns.length; i++) {
          if (elapsed >= i * 0.24 && beatFired <= i) {
            beatFired = i + 1;
            lanterns[i].userData.setLit?.(true);
            onBeat?.(i, lanterns[i]);
          }
        }
        if (elapsed >= lanterns.length * 0.24 && beatFired <= lanterns.length) {
          beatFired = lanterns.length + 1;
          wingSpring.target = 1;
          onBeat?.(lanterns.length, gateNode);
        }
      }
      pullTab.position.x = 0.42 + tabSpring.step(dt) * 0.38;
      for (const ln of lanterns) ln.userData.updateLit?.(dt);
      const wv = wingSpring.step(dt);
      gateNode?.userData.setHonourOpen?.(wv);
    },
  };
  return g;
}

/**
 * Mechanism 04 (中大康乐园): HLM Multilevel Regression Slide-Aligner ->
 * Slides the 3 offset HLM scatter screens into phase alignment & pops up the CGSS · CFPS · CLDS Golden Regression Crest!
 */
export function buildHlmAlignMechanism({ paper, seed = 775, print = {}, hlmHinges = [] } = {}) {
  const g = new THREE.Group();
  const base = { paper, thickness: 0.075, edgeWidth: 0.05, pxPerUnit: print.pxPerUnit ?? 56, effects: 1 };

  const standPts = P2.fromDrawing((gg) => {
    D.rect(gg, -0.75, 0, 1.50, 1.05, 0.08);
    D.rect(gg, -0.88, 0.96, 1.76, 0.20, 0.05);
  }, { w: 1.9, h: 1.25, name: 'hlmControlStand' });
  const stand = makeCard(standPts, {
    ...base, seed, folds: ['bottom'],
    paint: (P) => {
      P.gradient(C.terracotta, C.terracottaDeep, 0.45);
      P.felt(0.5);
      P.layer((gg) => {
        gg.fillStyle = C.jade;
        D.rect(gg, -0.84, 0.98, 1.68, 0.16, 0.03);
        gg.fillStyle = C.creamCore;
        D.rect(gg, -0.56, 0.24, 1.12, 0.56, 0.05);
        gg.fillStyle = C.goldBright;
        D.poly(gg, [[-0.44, 0.36], [0.44, 0.68], [0.44, 0.74], [-0.44, 0.42]]);
      }, C.creamCore, { lip: 0.9, shadow: 0.85 });
    },
  });
  g.add(stand);

  const pullTab = makePullTabCard(paper, seed + 2, C.jade);
  pullTab.position.set(0.62, 0.52, 0.08);
  g.add(pullTab);

  // Pop-up Fitted Causal Regression Crest ("CGSS · CFPS · CLDS") rising tall behind the HLM screens!
  const crestPiv = new THREE.Group();
  crestPiv.position.set(-1.35, 1.05, -0.45);
  const crestPts = P2.fromDrawing((gg) => {
    D.rect(gg, -0.15, 0, 0.30, 1.95);
    D.rect(gg, -1.55, 1.85, 3.10, 1.05, 0.14);
    D.ell(gg, 0, 3.05, 0.42, 0.42);
  }, { w: 3.3, h: 3.55, name: 'hlmCrest' });
  const crestCard = makeCard(crestPts, {
    ...base, seed: seed + 6, back: 'kraft', folds: ['bottom'],
    paint: (P) => {
      P.gradient(C.jade, C.jadeDeep, 0.45);
      P.felt(0.5);
      P.layer((gg) => {
        gg.fillStyle = C.creamCore;
        D.rect(gg, -1.40, 1.98, 2.80, 0.78, 0.08);
        // Rising gold causal regression line & 3 dataset medallions
        gg.fillStyle = C.terracotta; D.ell(gg, -0.92, 2.36, 0.20, 0.20);
        gg.fillStyle = C.jadeLight;  D.ell(gg, 0, 2.36, 0.20, 0.20);
        gg.fillStyle = C.gold;       D.ell(gg, 0.92, 2.36, 0.20, 0.20);
        gg.fillStyle = C.goldBright;
        D.poly(gg, [[-1.18, 2.12], [1.18, 2.58], [1.18, 2.68], [-1.18, 2.22]]);
        D.ell(gg, 0, 3.05, 0.28, 0.28);
      }, C.creamCore, { lip: 0.95, shadow: 0.9 });
      P.glow((gc) => {
        D.poly(gc, [[-1.16, 2.13], [1.16, 2.59], [1.16, 2.67], [-1.16, 2.21]]);
        D.ell(gc, 0, 3.05, 0.25, 0.25);
      });
    },
  });
  crestPiv.add(crestCard);
  crestPiv.rotation.x = -Math.PI * 0.48;
  g.add(crestPiv);

  // Capture base positions of the 3 HLM screen hinges so we can offset them when unaligned and slide into phase!
  const basePos = hlmHinges.map((hh) => ({ x: hh.group.position.x, z: hh.group.position.z, yaw: hh.group.rotation.y }));
  const misOffsets = [-0.92, 0.86, -0.58]; // lateral slide offsets before alignment
  const alignSpring = new Spring({ value: 0, hz: 2.1, zeta: 0.56 });
  const crestSpring = new Spring({ value: 0, hz: 2.0, zeta: 0.48 });
  let active = false;

  const applySlide = (k) => {
    const rem = 1 - k;
    hlmHinges.forEach((hh, i) => {
      const bp = basePos[i];
      if (!bp) return;
      const cosY = Math.cos(bp.yaw), sinY = Math.sin(bp.yaw);
      const shift = (misOffsets[i] || 0) * rem;
      hh.group.position.x = bp.x + cosY * shift;
      hh.group.position.z = bp.z - sinY * shift;
    });
  };
  applySlide(0);

  g.userData.mech = {
    isActivated: () => active,
    activate() {
      active = true;
      alignSpring.target = 1;
      crestSpring.target = 1;
    },
    reset() {
      active = false;
      alignSpring.x = alignSpring.v = alignSpring.target = 0;
      crestSpring.x = crestSpring.v = crestSpring.target = 0;
      pullTab.position.x = 0.62;
      crestPiv.rotation.x = -Math.PI * 0.48;
      applySlide(0);
    },
    update(dt) {
      const av = alignSpring.step(dt);
      const cv = crestSpring.step(dt);
      pullTab.position.x = 0.62 + av * 0.42;
      crestPiv.rotation.x = -Math.PI * 0.48 * (1 - cv);
      applySlide(av);
    },
  };
  return g;
}

/**
 * Mechanism 05 (田野与代码 · 易象观): Bronze Censer Pull-Ring & 3D Revolving 6-Line Hexagram Banner ("立体六爻卦旗")!
 * Each of the 6爻 bars has a hinged center paper bridge that folds 90 deg to switch physically between Yang & Yin!
 */
export function buildHexagramMechanism({ paper, seed = 790, print = {} } = {}) {
  const g = new THREE.Group();
  const base = { paper, thickness: 0.075, edgeWidth: 0.045, pxPerUnit: print.pxPerUnit ?? 56, effects: 1 };

  // Bronze tripod altar pedestal with pull-ring
  const pedPts = P2.fromDrawing((gg) => {
    D.rect(gg, -0.72, 0, 0.24, 0.46);
    D.rect(gg, 0.48, 0, 0.24, 0.46);
    D.ell(gg, 0, 0.72, 0.78, 0.48);
    D.rect(gg, -0.52, 1.05, 1.04, 0.22, 0.06);
  }, { w: 1.75, h: 1.38, name: 'bronzeCenserAltar' });
  const ped = makeCard(pedPts, {
    ...base, seed, folds: ['bottom'],
    paint: (P) => {
      P.gradient(C.bronze, C.jadeDeep, 0.45);
      P.felt(0.5);
      P.layer((gg) => {
        gg.fillStyle = C.goldBright;
        D.rect(gg, -0.48, 1.06, 0.96, 0.16, 0.04);
        D.ell(gg, 0, 0.72, 0.34, 0.22);
      }, C.goldBright, { lip: 0.9, shadow: 0.85 });
      P.glow((gc) => { D.ell(gc, 0, 0.72, 0.26, 0.16); });
    },
  });
  g.add(ped);

  const pullTab = makePullTabCard(paper, seed + 1, C.bronze);
  pullTab.position.set(0.58, 0.68, 0.10);
  g.add(pullTab);

  // Unfolding & Revolving 3D 6-Line Hexagram Banner behind the censer
  const bannerRisePiv = new THREE.Group();
  bannerRisePiv.position.set(0, 1.15, -0.22);
  const bannerSpinPiv = new THREE.Group();
  bannerRisePiv.add(bannerSpinPiv);

  const framePts = P2.fromDrawing((gg) => {
    D.rect(gg, -0.14, 0, 0.28, 0.55);
    D.rect(gg, -1.25, 0.48, 2.50, 2.55, 0.14);
    D.poly(gg, [[-1.38, 2.95], [0, 3.45], [1.38, 2.95]]);
  }, { w: 2.85, h: 3.55, name: 'hexagramFrame' });
  const frameCard = makeCard(framePts, {
    ...base, seed: seed + 4, back: 'mirror', folds: ['bottom'],
    paint: (P) => {
      P.gradient(C.creamCore, C.creamWall, 0.45);
      P.felt(0.5);
      P.layer((gg) => {
        gg.fillStyle = C.jadeDeep;
        D.poly(gg, [[-1.34, 2.95], [0, 3.42], [1.34, 2.95]]);
        D.rect(gg, -1.16, 0.56, 2.32, 0.14, 0.03);
        // Left & right permanent segments of the 6 yao bars (center gap 0.36 wide bridged by hinged shutters!)
        gg.fillStyle = C.terracottaDeep;
        for (let row = 0; row < 6; row++) {
          const y = 0.82 + row * 0.35;
          D.rect(gg, -0.92, y, 0.74, 0.17, 0.03);
          D.rect(gg, 0.18, y, 0.74, 0.17, 0.03);
        }
      }, C.jadeDeep, { lip: 0.9, shadow: 0.85 });
    },
  });
  bannerSpinPiv.add(frameCard);

  // 6 individually hinged center Yang-bridge tabs (when open = unbroken Yang line; folded 90 deg = broken Yin gap!)
  const yaoBridges = Array.from({ length: 6 }, (_, row) => {
    const piv = new THREE.Group();
    piv.position.set(0, 0.82 + row * 0.35, 0.06);
    const tab = makeCard(P2.shape.roundedRect(0.42, 0.17, 0.03), {
      ...base, seed: seed + 20 + row, back: 'mirror', folds: [],
      paint: (P) => { P.fill(C.goldBright); P.felt(0.4); },
    });
    piv.add(tab);
    bannerSpinPiv.add(piv);
    return { piv, spring: new Spring({ value: 1, hz: 3.4, zeta: 0.58 }) };
  });

  bannerRisePiv.rotation.x = -Math.PI * 0.48; // starts folded down
  g.add(bannerRisePiv);

  const riseSpring = new Spring({ value: 0, hz: 2.1, zeta: 0.48 });
  const spinSpring = new Spring({ value: 0, hz: 1.9, zeta: 0.58 });
  const tabSpring = new Spring({ value: 0, hz: 3.2, zeta: 0.6 });
  let active = false;
  let hexIdx = -1;

  const applyHex = (idx) => {
    const hex = HEXAGRAMS[idx % HEXAGRAMS.length];
    yaoBridges.forEach((yb, row) => {
      yb.spring.target = hex.lines[row] ? 1 : 0;
    });
    return hex;
  };

  g.userData.mech = {
    isActivated: () => active,
    currentHexagram: () => (hexIdx >= 0 ? HEXAGRAMS[hexIdx % HEXAGRAMS.length] : HEXAGRAMS[0]),
    activate() {
      active = true;
      hexIdx = (hexIdx + 1) % HEXAGRAMS.length;
      riseSpring.target = 1;
      spinSpring.target += Math.PI * 2; // crisp 360-deg ceremonial spin on each cast!
      tabSpring.target = 1;
      return applyHex(hexIdx);
    },
    reset() {
      active = false;
      hexIdx = -1;
      riseSpring.x = riseSpring.v = riseSpring.target = 0;
      spinSpring.x = spinSpring.v = spinSpring.target = 0;
      tabSpring.x = tabSpring.v = tabSpring.target = 0;
      pullTab.position.x = 0.58;
      bannerRisePiv.rotation.x = -Math.PI * 0.48;
      bannerSpinPiv.rotation.y = 0;
      for (const yb of yaoBridges) {
        yb.spring.x = yb.spring.target = 1;
        yb.spring.v = 0;
        yb.piv.scale.x = 1;
      }
    },
    update(dt) {
      const rv = riseSpring.step(dt);
      const sv = spinSpring.step(dt);
      const tv = tabSpring.step(dt);
      if (tv > 0.96 && tabSpring.target === 1) tabSpring.target = 0.35;
      pullTab.position.x = 0.58 + tv * 0.40;
      bannerRisePiv.rotation.x = -Math.PI * 0.48 * (1 - rv);
      bannerSpinPiv.rotation.y = sv;
      for (const yb of yaoBridges) {
        const yv = Math.max(0, Math.min(1.15, yb.spring.step(dt)));
        yb.piv.visible = yv > 0.08;
        yb.piv.rotation.x = (1 - Math.min(1, yv)) * (Math.PI * 0.5);
      }
    },
  };
  return g;
}

/**
 * 3D Slotted Folded-Paper Field Sample Star ("田野样本"):
 * Two crossed 5-pointed gold-and-terracotta cardstock planes hovering above a pale round die-cut paper base tab!
 */
export function buildSampleStar({ paper, seed = 820, baseY = 0, hoverH = 0.65 } = {}) {
  const root = new THREE.Group();
  root.name = 'life'; // excluded from static standing building card count

  // Pale cream die-cut octagonal glue/shadow tab resting on the surface directly underneath
  const tabPts = P2.shape.ngon(8, 0.52).map(([x, y]) => [x, y + 0.52]);
  const tabMesh = makeCard(tabPts, {
    paper, seed, thickness: 0.04, edgeWidth: 0.03, pxPerUnit: 52, effects: 1, folds: [],
    paint: (P) => {
      P.fill(C.creamWall);
      P.felt(0.45);
      P.layer((gg) => {
        gg.fillStyle = P2.rgba(C.terracotta, 0.35);
        D.ell(gg, 0, 0.52, 0.28, 0.28);
      }, C.terracotta, { lip: 0.5 });
    },
  });
  tabMesh.rotation.x = -Math.PI / 2;
  tabMesh.position.set(0, baseY + 0.035, 0.52);
  root.add(tabMesh);

  // Slotted 3D 5-pointed star suspended at `baseY + hoverH`
  const sPts = starPoints(0.56, 0.25, 5, 0.58);
  const starHolder = new THREE.Group();
  starHolder.position.set(0, baseY + hoverH, 0);
  const starMesh = crossCard(sPts, {
    paper, seed: seed + 5, thickness: 0.065, edgeWidth: 0.04, pxPerUnit: 64, effects: 1,
    paint: (P) => {
      P.gradient(C.goldBright, C.gold, 0.4);
      P.felt(0.45);
      P.layer((gg) => {
        gg.fillStyle = C.terracotta;
        D.ell(gg, 0, 0.58, 0.19, 0.19);
        gg.fillStyle = C.creamCore;
        D.ell(gg, 0, 0.58, 0.09, 0.09);
      }, C.terracotta, { lip: 0.95, shadow: 0.85 });
      P.glow((gc) => { D.ell(gc, 0, 0.58, 0.26, 0.26); });
    },
  });
  starMesh.position.y = -0.58; // center star around starHolder origin
  starHolder.add(starMesh);
  root.add(starHolder);

  let collected = false;
  let collectAnim = -1; // 0..1 during 0.52s pickup flight/shrink

  root.userData.sample = {
    isCollected: () => collected,
    worldY: () => baseY + hoverH,
    collect() {
      if (collected) return false;
      collected = true;
      collectAnim = 0;
      return true;
    },
    reset() {
      collected = false;
      collectAnim = -1;
      root.visible = true;
      starHolder.position.set(0, baseY + hoverH, 0);
      starHolder.scale.setScalar(1);
      tabMesh.visible = true;
    },
    update(time, dt, openP = 1) {
      if (collected && collectAnim < 0) {
        root.visible = false;
        return;
      }
      if (collectAnim >= 0) {
        collectAnim += dt / 0.52;
        if (collectAnim >= 1) {
          collectAnim = -1;
          root.visible = false;
          return;
        }
        // Pop-up hop + brisk spin + shrink-away verb (paper-ui.md section 2)
        const u = collectAnim;
        starHolder.position.y = baseY + hoverH + Math.sin(u * Math.PI * 0.75) * 1.35;
        starHolder.rotation.y += dt * (4 + u * 18);
        const sc = u < 0.22 ? 1 + u * 0.8 : Math.max(0.01, (1 - (u - 0.22) / 0.78) * 1.18);
        starHolder.scale.setScalar(sc);
        tabMesh.visible = false;
        return;
      }
      root.visible = openP > 0.15;
      const bob = Math.sin(time * 2.1 + seed) * 0.09;
      starHolder.position.y = baseY + hoverH * openP + bob * openP;
      starHolder.rotation.y = time * 1.35 + seed * 0.4;
      starHolder.rotation.z = Math.sin(time * 1.6 + seed) * 0.11;
      starHolder.scale.setScalar(Math.max(0.01, openP));
    },
  };
  return root;
}
