// High-definition 1024px Procedural PBR Texture & Architectural Facade Engine.
// Uses true periodic Quintic Gradient Perlin noise + Worley cellular stone aggregate (zero blocky value-noise squares)
// and realistic interior-room parallax facades with normal & roughness maps.
import * as THREE from '../vendor/three.module.min.js';

const Q = { size: 1024, aniso: 16 };
export function setTexQuality(size, aniso) { Q.size = size; Q.aniso = aniso; }

export function rng(seed) {
  let s = (seed >>> 0) || 0x9e3779b9;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

// ---------- True Periodic Quintic Gradient Perlin + Worley Cellular Fields ----------
const GX = new Float32Array(256 * 256), GY = new Float32Array(256 * 256), HCELL = new Float32Array(256 * 256 * 2);
{
  const r = rng(202612);
  for (let i = 0; i < 65536; i++) {
    const a = r() * Math.PI * 2;
    GX[i] = Math.cos(a); GY[i] = Math.sin(a);
    HCELL[i * 2] = r(); HCELL[i * 2 + 1] = r();
  }
}

function gperlin(x, y, p) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const x0 = ((xi % p) + p) % p, y0 = ((yi % p) + p) % p;
  const x1 = (x0 + 1) % p, y1 = (y0 + 1) % p;
  const i00 = y0 * 256 + x0, i10 = y0 * 256 + x1, i01 = y1 * 256 + x0, i11 = y1 * 256 + x1;
  const d00 = GX[i00] * xf + GY[i00] * yf;
  const d10 = GX[i10] * (xf - 1) + GY[i10] * yf;
  const d01 = GX[i01] * xf + GY[i01] * (yf - 1);
  const d11 = GX[i11] * (xf - 1) + GY[i11] * (yf - 1);
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
  const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  const a = d00 + (d10 - d00) * u, b = d01 + (d11 - d01) * u;
  return 0.5 + 0.5 * (a + (b - a) * v) * 1.35;
}

function worley(u, v, p) {
  const x = u * p, y = v * p;
  const xi = Math.floor(x), yi = Math.floor(y);
  let d1 = 9, d2 = 9;
  for (let dy = -1; dy <= 1; dy++) {
    const cy = ((yi + dy) % p + p) % p;
    for (let dx = -1; dx <= 1; dx++) {
      const cx = ((xi + dx) % p + p) % p;
      const idx = (cy * 256 + cx) * 2;
      const px = xi + dx + HCELL[idx] - x;
      const py = yi + dy + HCELL[idx + 1] - y;
      const d = px * px + py * py;
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
  }
  return { f1: Math.sqrt(d1), edge: Math.sqrt(d2) - Math.sqrt(d1) };
}

export function fbm(u, v, p, oct = 5, gain = 0.5) {
  let s = 0, amp = 0.5, n = 0;
  for (let o = 0; o < oct; o++) { s += amp * gperlin(u * p, v * p, p); n += amp; amp *= gain; p = Math.min(256, p * 2); }
  return Math.max(0, Math.min(1, s / n));
}

// Pre-baked seamless 512x512 multi-scale noise fields so 1024x1024 PBR synthesis is instant & silky-smooth
const FN = 512, FMask = FN - 1;
const F_BROAD = new Float32Array(FN * FN), F_DETAIL = new Float32Array(FN * FN), F_STONE = new Float32Array(FN * FN), F_GRIT = new Float32Array(FN * FN);
let _fieldsReady = false;
function ensureFields() {
  if (_fieldsReady) return;
  _fieldsReady = true;
  const r = rng(99173);
  for (let y = 0; y < FN; y++) {
    const v = y / FN;
    for (let x = 0; x < FN; x++) {
      const u = x / FN, i = y * FN + x;
      F_BROAD[i] = fbm(u, v, 4, 5, 0.52);
      F_DETAIL[i] = fbm(u + 0.37, v + 0.61, 16, 4, 0.55);
      const w = worley(u, v, 32);
      F_STONE[i] = Math.min(1, w.edge * 1.6) * 0.6 + (1 - Math.min(1, w.f1)) * 0.4;
      F_GRIT[i] = 0.5 * gperlin(u * 128, v * 128, 128) + 0.3 * gperlin(u * 256, v * 256, 256) + 0.2 * r();
    }
  }
}
function sampleF(arr, u, v) {
  const x = u * FN, y = v * FN;
  const x0 = Math.floor(x) & FMask, y0 = Math.floor(y) & FMask;
  const x1 = (x0 + 1) & FMask, y1 = (y0 + 1) & FMask;
  const fx = x - Math.floor(x), fy = y - Math.floor(y);
  const a = arr[y0 * FN + x0], b = arr[y0 * FN + x1], c = arr[y1 * FN + x0], d = arr[y1 * FN + x1];
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp01 = (x) => x < 0 ? 0 : x > 1 ? 1 : x;

function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function finishTex(c, srgb, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = Q.aniso;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

function normalFromHeight(H, W, Hh, strength = 2.0) {
  const nc = canvas(W, Hh), nctx = nc.getContext('2d'), ni = nctx.createImageData(W, Hh);
  const s = strength * W / 512;
  for (let y = 0; y < Hh; y++) {
    const yu = (y - 1 + Hh) % Hh, yd = (y + 1) % Hh;
    for (let x = 0; x < W; x++) {
      const xl = (x - 1 + W) % W, xr = (x + 1) % W;
      // 3x3 Sobel filter for ultra-clean normal maps without staircase artifacts
      const tl = H[yu * W + xl], t = H[yu * W + x], tr = H[yu * W + xr];
      const l = H[y * W + xl], r = H[y * W + xr];
      const bl = H[yd * W + xl], b = H[yd * W + x], br = H[yd * W + xr];
      const nx = ((tl + 2 * l + bl) - (tr + 2 * r + br)) * 0.25 * s;
      const ny = ((bl + 2 * b + br) - (tl + 2 * t + tr)) * 0.25 * s;
      const len = Math.hypot(nx, ny, 1);
      const j = (y * W + x) * 4;
      ni.data[j] = (nx / len * 0.5 + 0.5) * 255;
      ni.data[j + 1] = (ny / len * 0.5 + 0.5) * 255;
      ni.data[j + 2] = (1 / len * 0.5 + 0.5) * 255;
      ni.data[j + 3] = 255;
    }
  }
  nctx.putImageData(ni, 0, 0);
  return finishTex(nc, false);
}

function genSet(fn, normalStrength = 1.8, size = Q.size) {
  ensureFields();
  const N = size;
  const cc = canvas(N), rc = canvas(N);
  const cctx = cc.getContext('2d'), rctx = rc.getContext('2d');
  const ci = cctx.createImageData(N, N), ri = rctx.createImageData(N, N);
  const H = new Float32Array(N * N);
  const o = [0, 0, 0, 0, 0, 0];
  for (let y = 0; y < N; y++) {
    const v = y / N;
    for (let x = 0; x < N; x++) {
      const u = x / N;
      o[5] = 0;
      fn(u, v, o);
      const i = y * N + x, j = i * 4;
      ci.data[j] = clamp01(o[0]) * 255; ci.data[j + 1] = clamp01(o[1]) * 255; ci.data[j + 2] = clamp01(o[2]) * 255; ci.data[j + 3] = 255;
      ri.data[j] = 255; ri.data[j + 1] = clamp01(o[4]) * 255; ri.data[j + 2] = clamp01(o[5]) * 255; ri.data[j + 3] = 255;
      H[i] = o[3];
    }
  }
  cctx.putImageData(ci, 0, 0); rctx.putImageData(ri, 0, 0);
  return { map: finishTex(cc, true), roughnessMap: finishTex(rc, false), normalMap: normalFromHeight(H, N, N, normalStrength) };
}

// ---------- Photorealistic PBR Surface Generators ----------
const GEN = {
  concrete(u, v, o) {
    const b1 = sampleF(F_BROAD, u, v), d1 = sampleF(F_DETAIL, u * 2, v * 2), gr = sampleF(F_GRIT, u * 3, v * 3);
    const st = sampleF(F_BROAD, u * 0.5 + 0.3, v * 0.5 + 0.17);
    const pore = gr < 0.22 ? (0.22 - gr) * 1.4 : 0;
    const base = 0.52 + 0.13 * (b1 - 0.5) + 0.09 * (d1 - 0.5) + 0.05 * (gr - 0.5) - sstep(0.56, 0.82, st) * 0.11 - pore * 0.25;
    o[0] = base * 1.01; o[1] = base * 0.995; o[2] = base * 0.97;
    o[3] = b1 * 0.35 + d1 * 0.35 + gr * 0.3 - pore * 0.7;
    o[4] = 0.84 + 0.11 * (d1 - 0.5) + pore * 0.1;
  },
  slab(u, v, o) {
    GEN.concrete(u, v, o);
    const gu = Math.min(u % 0.5, 0.5 - (u % 0.5)), gv = Math.min(v % 0.5, 0.5 - (v % 0.5));
    const bevel = 1 - sstep(0.002, 0.008, Math.min(gu, gv));
    const id = ((Math.floor(u * 2) * 7 + Math.floor(v * 2) * 13) % 5 - 2) * 0.012;
    o[0] = o[0] * (1 - 0.42 * bevel) + id; o[1] = o[1] * (1 - 0.42 * bevel) + id; o[2] = o[2] * (1 - 0.42 * bevel) + id;
    o[3] -= bevel * 0.55;
    o[4] = Math.min(0.98, o[4] + bevel * 0.15);
  },
  asphalt(u, v, o) {
    const b1 = sampleF(F_BROAD, u, v), st = sampleF(F_STONE, u * 3, v * 3), gr = sampleF(F_GRIT, u * 4, v * 4);
    const spec = gr > 0.76 ? (gr - 0.76) * 0.35 : 0; // crushed granite aggregate flecks
    const tar = sstep(0.62, 0.78, sampleF(F_BROAD, u * 1.5 + 0.4, v * 0.4)); // subtle road wear lane
    const b = 0.125 + 0.038 * (b1 - 0.5) + 0.032 * (st - 0.5) + spec - tar * 0.025;
    o[0] = b; o[1] = b * 1.005; o[2] = b * 1.03;
    o[3] = st * 0.45 + gr * 0.45 + b1 * 0.1 - tar * 0.15;
    o[4] = 0.78 + 0.14 * (gr - 0.5) - tar * 0.14;
  },
  asphaltWet(u, v, o) {
    GEN.asphalt(u, v, o);
    const pN = sampleF(F_BROAD, u + 0.18, v + 0.63) * 0.72 + sampleF(F_DETAIL, u, v) * 0.28;
    const puddle = sstep(0.54, 0.63, pN);
    const damp = sstep(0.40, 0.55, pN);
    const darken = 1 - 0.32 * damp - 0.22 * puddle;
    o[0] *= darken; o[1] *= darken; o[2] *= darken * 1.02;
    o[3] = o[3] * (1 - puddle * 0.94) + 0.18 * puddle; // flat water surface inside puddles!
    o[4] = o[4] * (1 - damp * 0.55) * (1 - puddle) + 0.035 * puddle; // mirror-like specular puddles + damp sheen
  },
  epoxy(u, v, o) {
    const b1 = sampleF(F_BROAD, u, v), d1 = sampleF(F_DETAIL, u * 2, v * 2), gr = sampleF(F_GRIT, u * 3, v * 0.5);
    const scuff = gr > 0.84 ? (gr - 0.84) * 0.4 : 0;
    o[0] = 0.23 + 0.025 * (b1 - 0.5) + scuff;
    o[1] = 0.35 + 0.028 * (b1 - 0.5) + scuff;
    o[2] = 0.31 + 0.025 * (b1 - 0.5) + scuff;
    o[3] = b1 * 0.15 + scuff * 0.25;
    o[4] = 0.22 + 0.12 * d1 + scuff * 0.5;
  },
  tiles(u, v, o) {
    const cu = (u * 8) % 1, cv = (v * 8) % 1;
    const edge = Math.min(cu, 1 - cu, cv, 1 - cv);
    const gr = 1 - sstep(0.014, 0.026, edge);
    const d1 = sampleF(F_DETAIL, u * 2, v * 2);
    const id = (((Math.floor(u * 8) * 17 + Math.floor(v * 8) * 31) % 9) - 4) * 0.006;
    const b = (0.76 + id + 0.04 * (d1 - 0.5)) * (1 - gr * 0.42);
    o[0] = b; o[1] = b * 0.995; o[2] = b * 0.98;
    o[3] = (1 - gr) * 0.85 + d1 * 0.08;
    o[4] = gr * 0.88 + (1 - gr) * (0.22 + 0.1 * d1);
  },
  paving(u, v, o) {
    const rows = 10, row = Math.floor(v * rows), off = (row % 2) * 0.5;
    const cu = (u * 5 + off) % 1, cv = (v * rows) % 1;
    const edge = Math.min(Math.min(cu, 1 - cu) * 1.4, Math.min(cv, 1 - cv));
    const gr = 1 - sstep(0.018, 0.04, edge);
    const st = sampleF(F_STONE, u * 2, v * 2), grt = sampleF(F_GRIT, u * 3, v * 3);
    const id = (((Math.floor(u * 5 + off) * 23 + row * 41) % 11) - 5) * 0.011;
    const b = gr > 0.7 ? 0.24 + 0.05 * grt : 0.48 + id + 0.07 * (st - 0.5) + 0.05 * (grt - 0.5);
    o[0] = b * 1.02; o[1] = b; o[2] = b * 0.975;
    o[3] = (1 - gr) * 0.75 + st * 0.2 + grt * 0.1;
    o[4] = 0.68 + 0.18 * grt + gr * 0.2;
  },
  brick(u, v, o) {
    const rows = 18, row = Math.floor(v * rows), off = (row % 2) * 0.5;
    const cu = (u * 6 + off) % 1, cv = (v * rows) % 1;
    const edge = Math.min(Math.min(cu, 1 - cu) * 1.3, Math.min(cv, 1 - cv));
    const m = 1 - sstep(0.03, 0.065, edge);
    const d1 = sampleF(F_DETAIL, u * 3, v * 3), grt = sampleF(F_GRIT, u * 4, v * 4), b1 = sampleF(F_BROAD, u, v);
    const id = (((Math.floor(u * 6 + off) * 19 + row * 37) % 13) - 6) / 6;
    const mr = 0.58 + 0.08 * (grt - 0.5);
    const k = 0.84 + 0.16 * id + 0.14 * (d1 - 0.5) - 0.1 * sstep(0.58, 0.82, b1);
    o[0] = (0.53 * k) * (1 - m) + mr * m;
    o[1] = (0.21 * k) * (1 - m) + mr * 0.96 * m;
    o[2] = (0.15 * k) * (1 - m) + mr * 0.91 * m;
    o[3] = (1 - m) * (0.78 + 0.22 * grt) + m * 0.12 * grt;
    o[4] = 0.84 + 0.1 * grt;
  },
  corrugated(u, v, o) {
    const r = Math.sin(u * Math.PI * 2 * 24), b1 = sampleF(F_BROAD, u, v), d1 = sampleF(F_DETAIL, u * 2, v * 0.6);
    const rust = sstep(0.66, 0.84, sampleF(F_BROAD, u + 0.52, v + 0.21) * 0.7 + d1 * 0.3);
    const b = 0.76 + 0.08 * r + 0.07 * (b1 - 0.5) - 0.14 * sstep(0.55, 0.8, d1);
    o[0] = b * (1 - rust * 0.28) + rust * 0.14;
    o[1] = b * (1 - rust * 0.48);
    o[2] = b * (1 - rust * 0.62);
    o[3] = r * 0.5 + 0.5;
    o[4] = 0.42 + 0.36 * rust + 0.1 * d1;
    o[5] = 0.72 * (1 - rust);
  },
  metal(u, v, o) {
    // Anisotropic brushed machined steel / aluminum
    const brush = sampleF(F_GRIT, u * 0.35, v * 18);
    const d1 = sampleF(F_DETAIL, u * 2, v * 2), b1 = sampleF(F_BROAD, u, v);
    const b = 0.62 + 0.06 * (b1 - 0.5) + 0.055 * (brush - 0.5) + 0.03 * (d1 - 0.5);
    o[0] = b; o[1] = b * 1.005; o[2] = b * 1.02;
    o[3] = brush * 0.18 + d1 * 0.08;
    o[4] = 0.28 + 0.18 * d1 + 0.08 * (1 - brush);
    o[5] = 1;
  },
  panel(u, v, o) {
    const cu = (u * 4) % 1, cv = (v * 4) % 1;
    const seam = 1 - sstep(0.006, 0.015, Math.min(cu, 1 - cu, cv, 1 - cv));
    const d1 = sampleF(F_DETAIL, u * 2, v * 2), brush = sampleF(F_GRIT, u * 0.5, v * 10);
    const bolt = (Math.hypot(cu - 0.06, cv - 0.06) < 0.018 || Math.hypot(cu - 0.94, cv - 0.94) < 0.018) ? 1 : 0;
    const b = 0.68 + 0.06 * (d1 - 0.5) + 0.03 * (brush - 0.5) - seam * 0.32 + bolt * 0.08;
    o[0] = b; o[1] = b; o[2] = b * 1.01;
    o[3] = 1 - seam * 0.8 + bolt * 0.35 + brush * 0.06;
    o[4] = 0.38 + 0.16 * d1 + seam * 0.35;
    o[5] = 0.45;
  },
  grass(u, v, o) {
    const b1 = sampleF(F_BROAD, u, v), d1 = sampleF(F_DETAIL, u * 4, v * 4), gr = sampleF(F_GRIT, u * 6, v * 6);
    const clover = sstep(0.55, 0.75, sampleF(F_STONE, u * 4, v * 4));
    const dry = sstep(0.64, 0.80, sampleF(F_BROAD, u + 0.22, v + 0.44));
    const t = b1 * 0.45 + d1 * 0.35 + gr * 0.2;
    o[0] = 0.11 + 0.11 * t + dry * 0.12 + clover * 0.02;
    o[1] = 0.22 + 0.16 * t + dry * 0.04 + clover * 0.04;
    o[2] = 0.06 + 0.05 * t + dry * 0.03;
    o[3] = gr * 0.55 + clover * 0.3 + d1 * 0.15;
    o[4] = 0.92;
  },
  dirt(u, v, o) {
    const b1 = sampleF(F_BROAD, u, v), st = sampleF(F_STONE, u * 3, v * 3), gr = sampleF(F_GRIT, u * 4, v * 4);
    const peb = st > 0.74 ? (st - 0.74) * 0.4 : 0;
    o[0] = 0.42 + 0.11 * (b1 - 0.5) + 0.06 * (gr - 0.5) + peb;
    o[1] = 0.34 + 0.09 * (b1 - 0.5) + 0.05 * (gr - 0.5) + peb * 0.9;
    o[2] = 0.25 + 0.07 * (b1 - 0.5) + 0.04 * (gr - 0.5) + peb * 0.8;
    o[3] = b1 * 0.3 + st * 0.4 + gr * 0.3;
    o[4] = 0.94;
  },
  track(u, v, o) {
    const gr = sampleF(F_GRIT, u * 6, v * 6), d1 = sampleF(F_DETAIL, u * 2, v * 2);
    o[0] = 0.52 + 0.07 * (gr - 0.5) + 0.03 * (d1 - 0.5);
    o[1] = 0.17 + 0.03 * (gr - 0.5);
    o[2] = 0.13 + 0.025 * (gr - 0.5);
    o[3] = gr; o[4] = 0.88;
  },
  roofTile(u, v, o) {
    const ch = Math.sin(u * Math.PI * 2 * 10), rowv = (v * 12) % 1, d1 = sampleF(F_DETAIL, u * 2, v * 2);
    const lip = 1 - sstep(0.04, 0.10, rowv);
    const b = 0.70 + 0.16 * ch - lip * 0.28 + 0.05 * (d1 - 0.5);
    o[0] = b; o[1] = b; o[2] = b;
    o[3] = ch * 0.5 + 0.5 - lip * 0.45 + rowv * 0.25;
    o[4] = 0.24 + 0.16 * d1;
  },
  wood(u, v, o) {
    const n = sampleF(F_BROAD, u * 2, v * 0.25), d1 = sampleF(F_DETAIL, u * 4, v * 0.5);
    const ring = Math.sin((u * 34 + n * 7 + d1 * 1.5) * Math.PI) * 0.5 + 0.5;
    const fiber = sampleF(F_GRIT, u * 2, v * 16);
    o[0] = 0.39 + 0.10 * ring + 0.03 * (fiber - 0.5);
    o[1] = 0.23 + 0.065 * ring + 0.02 * (fiber - 0.5);
    o[2] = 0.13 + 0.038 * ring;
    o[3] = ring * 0.22 + fiber * 0.15;
    o[4] = 0.56 + 0.14 * (1 - ring);
  },
  plaster(u, v, o) {
    const b1 = sampleF(F_BROAD, u, v), d1 = sampleF(F_DETAIL, u * 2, v * 2), gr = sampleF(F_GRIT, u * 3, v * 3);
    const weather = sstep(0.58, 0.85, sampleF(F_BROAD, u * 1.2, v * 0.35 + 0.2));
    const b = 0.84 + 0.045 * (b1 - 0.5) + 0.03 * (gr - 0.5) - 0.09 * weather;
    o[0] = b; o[1] = b * 0.995; o[2] = b * 0.985;
    o[3] = d1 * 0.5 + gr * 0.5;
    o[4] = 0.86 + 0.08 * d1;
  },
  waterN(u, v, o) {
    const w1 = sampleF(F_BROAD, u * 3, v * 3), w2 = sampleF(F_DETAIL, u * 4, v * 4);
    o[0] = o[1] = o[2] = 0.5;
    o[3] = w1 * 0.6 + w2 * 0.4;
    o[4] = 0.04;
  },
};

const setCache = new Map();
function texSet(key) {
  if (!setCache.has(key)) {
    const strength = { concrete: 1.3, slab: 1.8, asphalt: 1.2, asphaltWet: 1.1, epoxy: 0.45, tiles: 1.6, paving: 2.2, brick: 2.6, corrugated: 2.8,
      metal: 0.45, panel: 2.0, grass: 1.3, dirt: 1.8, track: 1.0, roofTile: 3.4, wood: 0.9, plaster: 0.95, waterN: 2.4 }[key] ?? 1.6;
    setCache.set(key, genSet(GEN[key], strength));
  }
  return setCache.get(key);
}

// ---------- Realistic Interior-Parallax Architectural Facades (1024x1024 + Normal Map) ----------
function drawInteriorRoom(g, ge, R, x, y, w, h, litProb, warmBias = 0.6) {
  // Always draw subtle dark room depth behind glass even when unlit
  const baseGrd = g.createLinearGradient(x, y, x, y + h);
  baseGrd.addColorStop(0, '#16202b');
  baseGrd.addColorStop(0.5, '#0c131b');
  baseGrd.addColorStop(1, '#070b10');
  g.fillStyle = baseGrd;
  g.fillRect(x, y, w, h);

  // Diagonal exterior sky reflection streak across glass pane
  const refl = g.createLinearGradient(x, y, x + w, y + h);
  refl.addColorStop(0, 'rgba(130,165,205,0.12)');
  refl.addColorStop(0.45, 'rgba(80,110,145,0.03)');
  refl.addColorStop(1, 'rgba(150,185,220,0.09)');
  g.fillStyle = refl;
  g.fillRect(x, y, w, h);

  if (R() > litProb) return;

  // Lit room: realistic Kelvin temperature + ceiling troffer bounce gradient + side-wall perspective + blinds/silhouettes
  const warm = R() < warmBias;
  const br = 0.38 + R() * 0.48;
  const topC = warm
    ? `rgb(${252 * br | 0},${214 * br | 0},${158 * br | 0})`
    : `rgb(${205 * br | 0},${228 * br | 0},${250 * br | 0})`;
  const midC = warm
    ? `rgb(${185 * br | 0},${142 * br | 0},${94 * br | 0})`
    : `rgb(${130 * br | 0},${158 * br | 0},${188 * br | 0})`;
  const botC = warm
    ? `rgb(${78 * br | 0},${56 * br | 0},${38 * br | 0})`
    : `rgb(${54 * br | 0},${68 * br | 0},${86 * br | 0})`;

  for (const ctx of [g, ge]) {
    const grd = ctx.createLinearGradient(x, y, x, y + h);
    grd.addColorStop(0, topC);
    grd.addColorStop(0.42, midC);
    grd.addColorStop(1, botC);
    ctx.fillStyle = grd;
    ctx.fillRect(x, y, w, h);

    // Side-wall perspective shadow (gives true 3D room box illusion!)
    const sideW = w * (0.14 + R() * 0.14);
    const leftSide = R() < 0.5;
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.fillRect(leftSide ? x : x + w - sideW, y, sideW, h);

    // Recessed ceiling linear LED troffers
    ctx.fillStyle = warm ? `rgba(255,244,218,${0.65 * br})` : `rgba(235,248,255,${0.7 * br})`;
    ctx.fillRect(x + w * 0.18, y + h * 0.06, w * 0.64, Math.max(1.5, h * 0.05));

    // Furniture / desk / monitor / partition silhouettes at bottom
    const silN = 1 + ((R() * 3) | 0);
    for (let s = 0; s < silN; s++) {
      const sw = w * (0.18 + R() * 0.28), sh = h * (0.18 + R() * 0.26);
      const sx = x + R() * (w - sw);
      ctx.fillStyle = 'rgba(8,11,16,0.72)';
      ctx.fillRect(sx, y + h - sh, sw, sh);
    }

    // Venetian blinds / roller shade on ~35% of windows
    if (R() < 0.36) {
      const blindH = h * (0.25 + R() * 0.45);
      ctx.fillStyle = 'rgba(18,22,28,0.62)';
      ctx.fillRect(x, y, w, blindH);
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      for (let by = y + 2; by < y + blindH; by += 4) ctx.fillRect(x, by, w, 1);
    }
  }
}

function facade(kind) {
  ensureFields();
  const W = Q.size, Hh = Q.size;
  const c = canvas(W, Hh), e = canvas(W, Hh), r = canvas(W, Hh), hc = canvas(W, Hh);
  const g = c.getContext('2d'), ge = e.getContext('2d'), gr = r.getContext('2d'), gh = hc.getContext('2d');
  ge.fillStyle = '#000'; ge.fillRect(0, 0, W, Hh);
  gr.fillStyle = 'rgb(255,220,30)'; gr.fillRect(0, 0, W, Hh);
  gh.fillStyle = '#b0b0b0'; gh.fillRect(0, 0, W, Hh);
  const R = rng(kind.length * 1973 + 29);

  if (kind === 'office') {
    const bays = 8, floors = 8, bw = W / bays, fh = Hh / floors;
    g.fillStyle = '#141c24'; g.fillRect(0, 0, W, Hh);
    gr.fillStyle = 'rgb(255,95,210)'; gr.fillRect(0, 0, W, Hh); // metallic anodized spandrel/frame

    for (let f = 0; f < floors; f++) {
      const floorBusy = R() < 0.22;
      const y = f * fh;
      // Spandrel slab band between floors
      const spGrd = g.createLinearGradient(0, y + fh * 0.76, 0, y + fh);
      spGrd.addColorStop(0, '#27323d'); spGrd.addColorStop(0.5, '#1b242e'); spGrd.addColorStop(1, '#10161d');
      g.fillStyle = spGrd; g.fillRect(0, y + fh * 0.76, W, fh * 0.24);
      gh.fillStyle = '#d8d8d8'; gh.fillRect(0, y + fh * 0.76, W, fh * 0.24);

      for (let b = 0; b < bays; b++) {
        const x = b * bw;
        const px = x + 6, py = y + 5, pw = bw - 12, ph = fh * 0.76 - 8;
        drawInteriorRoom(g, ge, R, px, py, pw, ph, floorBusy ? 0.78 : 0.34, 0.52);
        // Sub-mullion dividing pane in two vertical Curtain-wall lites
        g.fillStyle = '#26313c'; g.fillRect(x + bw * 0.5 - 1.5, py, 3, ph);
        ge.fillStyle = '#000'; ge.fillRect(x + bw * 0.5 - 1.5, py, 3, ph);
        // Mirror-smooth glass roughness
        gr.fillStyle = 'rgb(255,16,40)'; gr.fillRect(px, py, pw, ph);
        gh.fillStyle = '#555555'; gh.fillRect(px, py, pw, ph);
        gh.fillStyle = '#c8c8c8'; gh.fillRect(x + bw * 0.5 - 1.5, py, 3, ph);
      }
      // Crisp aluminum sill trim
      g.fillStyle = '#4e5d6c'; g.fillRect(0, y + fh * 0.76, W, 3);
      gh.fillStyle = '#ffffff'; gh.fillRect(0, y + fh * 0.76, W, 3);
    }
    // Vertical structural mullions
    for (let b = 0; b <= bays; b++) {
      const major = b % 4 === 0;
      const mw = major ? 10 : 5;
      g.fillStyle = major ? '#364350' : '#2a3542';
      g.fillRect(b * bw - mw / 2, 0, mw, Hh);
      ge.fillStyle = '#000'; ge.fillRect(b * bw - mw / 2, 0, mw, Hh);
      gh.fillStyle = major ? '#f5f5f5' : '#dcdcdc';
      gh.fillRect(b * bw - mw / 2, 0, mw, Hh);
    }
  } else if (kind === 'factory') {
    // Ceramic tile industrial cladding + realistic ribbon windows with interior factory bays (not blown-out neon bars!)
    const floors = 6, bays = 8, fh = Hh / floors, bw = W / bays;
    g.fillStyle = '#cfd5db'; g.fillRect(0, 0, W, Hh);
    // Fine exterior ceramic tile grid
    g.strokeStyle = 'rgba(90,100,112,0.22)'; g.lineWidth = 1;
    for (let tx = 0; tx < W; tx += 16) { g.beginPath(); g.moveTo(tx, 0); g.lineTo(tx, Hh); g.stroke(); }
    for (let ty = 0; ty < Hh; ty += 8) { g.beginPath(); g.moveTo(0, ty); g.lineTo(W, ty); g.stroke(); }
    gr.fillStyle = 'rgb(255,165,10)'; gr.fillRect(0, 0, W, Hh);

    for (let f = 0; f < floors; f++) {
      const y = f * fh;
      // Blue industrial accent band below window sill
      g.fillStyle = '#275388'; g.fillRect(0, y + fh * 0.68, W, fh * 0.08);
      g.fillStyle = '#9aa3ad'; g.fillRect(0, y + fh * 0.94, W, fh * 0.06);
      gh.fillStyle = '#e0e0e0'; gh.fillRect(0, y + fh * 0.68, W, fh * 0.08);

      const wy = y + fh * 0.22, wh = fh * 0.45;
      for (let b = 0; b < bays; b++) {
        const x = b * bw + 5, ww = bw - 10;
        drawInteriorRoom(g, ge, R, x, wy, ww, wh, 0.62, 0.25);
        // Factory window aluminum muntins (3x2 grid)
        g.fillStyle = '#5a6672'; ge.fillStyle = '#000';
        g.fillRect(x, wy + wh * 0.55, ww, 3); ge.fillRect(x, wy + wh * 0.55, ww, 3);
        for (let k = 1; k < 3; k++) {
          g.fillRect(x + (ww * k) / 3 - 1.5, wy, 3, wh);
          ge.fillRect(x + (ww * k) / 3 - 1.5, wy, 3, wh);
        }
        // Top reveal drop shadow
        g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x, wy, ww, 5);
        gr.fillStyle = 'rgb(255,28,30)'; gr.fillRect(x, wy, ww, wh);
        gh.fillStyle = '#505050'; gh.fillRect(x, wy, ww, wh);
      }
    }
  } else if (kind === 'dorm' || kind === 'barracks') {
    const bays = 8, floors = 8, bw = W / bays, fh = Hh / floors;
    g.fillStyle = kind === 'dorm' ? '#cbc7be' : '#d5c9ab';
    g.fillRect(0, 0, W, Hh);
    gr.fillStyle = 'rgb(255,215,0)'; gr.fillRect(0, 0, W, Hh);

    for (let f = 0; f < floors; f++) {
      const y = f * fh;
      g.fillStyle = 'rgba(30,28,24,0.18)'; g.fillRect(0, y + fh - 4, W, 4);
      if (kind === 'barracks' && (f === 0 || f === floors - 1)) {
        g.fillStyle = '#8f3324'; g.fillRect(0, y + fh * 0.84, W, fh * 0.16);
      }
      for (let b = 0; b < bays; b++) {
        const x = b * bw;
        const wx = x + bw * 0.18, wy = y + fh * 0.18, ww = bw * 0.64, wh = fh * 0.54;
        // Concrete window surround + sill
        g.fillStyle = kind === 'dorm' ? '#aeb4ba' : '#ebe6da';
        g.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
        gh.fillStyle = '#eaeaea'; g.fillRect(wx - 6, wy + wh + 2, ww + 12, 5); gh.fillRect(wx - 6, wy + wh + 2, ww + 12, 5);

        drawInteriorRoom(g, ge, R, wx, wy, ww, wh, kind === 'dorm' ? 0.46 : 0.28, 0.82);
        // Casement center bar & transom
        g.fillStyle = '#dfe3e6'; ge.fillStyle = '#000';
        g.fillRect(wx + ww * 0.5 - 2, wy, 4, wh); ge.fillRect(wx + ww * 0.5 - 2, wy, 4, wh);
        g.fillRect(wx, wy + wh * 0.3, ww, 3); ge.fillRect(wx, wy + wh * 0.3, ww, 3);
        g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(wx, wy, ww, 5); // deep top lintel shadow
        gr.fillStyle = 'rgb(255,32,20)'; gr.fillRect(wx, wy, ww, wh);
        gh.fillStyle = '#484848'; gh.fillRect(wx, wy, ww, wh);

        if (kind === 'dorm') {
          // Detailed split-AC outdoor condenser unit with circular fan grille
          if ((b + f) % 2 === 0 || R() < 0.35) {
            const ax = x + 3, ay = y + fh * 0.38, aw = bw * 0.14, ah = fh * 0.24;
            g.fillStyle = '#dad8d2'; g.fillRect(ax, ay, aw, ah);
            g.fillStyle = '#33383d'; g.beginPath(); g.arc(ax + aw * 0.42, ay + ah * 0.5, Math.min(aw, ah) * 0.32, 0, Math.PI * 2); g.fill();
            gh.fillStyle = '#ffffff'; gh.fillRect(ax, ay, aw, ah);
          }
          // Balcony steel guardrail
          g.fillStyle = '#7c848c'; g.fillRect(wx - 2, y + fh * 0.62, ww + 4, 3);
          for (let k = 0; k <= 6; k++) g.fillRect(wx + (ww * k) / 6, y + fh * 0.62, 2, fh * 0.14);
        }
      }
    }
  } else if (kind === 'lingnan') {
    // High-resolution Lingnan red clay brick coursework + granite belt courses + arched multi-pane casements
    const courses = 64, ch = Hh / courses, bwBrick = W / 32;
    for (let row = 0; row < courses; row++) {
      const off = (row % 2) * (bwBrick * 0.5), y = row * ch;
      g.fillStyle = '#b6ada0'; g.fillRect(0, y, W, ch);
      gh.fillStyle = '#707070'; gh.fillRect(0, y, W, ch);
      for (let bx = -off; bx < W; bx += bwBrick) {
        const k = 0.76 + R() * 0.36;
        g.fillStyle = `rgb(${146 * k | 0},${54 * k | 0},${38 * k | 0})`;
        g.fillRect(bx + 1, y + 1, bwBrick - 2, ch - 2.2);
        gh.fillStyle = `rgb(${(175 + R() * 35) | 0},180,180)`;
        gh.fillRect(bx + 1, y + 1, bwBrick - 2, ch - 2.2);
      }
    }
    gr.fillStyle = 'rgb(255,218,0)'; gr.fillRect(0, 0, W, Hh);

    const bays = 6, floors = 4, bw = W / bays, fh = Hh / floors;
    for (let f = 0; f < floors; f++) {
      const y = f * fh;
      // Carved white granite stringcourse between stories
      g.fillStyle = '#e5dfd3'; g.fillRect(0, y + fh - 12, W, 12);
      g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(0, y + fh - 2, W, 2);
      gh.fillStyle = '#f4f4f4'; gh.fillRect(0, y + fh - 12, W, 12);

      for (let b = 0; b < bays; b++) {
        const x = b * bw, ww = bw * 0.52, wh = fh * 0.62, wx = x + (bw - ww) * 0.5, wy = y + fh * 0.16;
        // White stone architrave + keystone
        g.fillStyle = '#ebe5d8'; gh.fillStyle = '#f8f8f8';
        for (const ctx of [g, gh]) {
          ctx.beginPath();
          ctx.moveTo(wx - 7, wy + wh + 6); ctx.lineTo(wx - 7, wy + ww * 0.5);
          ctx.arc(wx + ww * 0.5, wy + ww * 0.5, ww * 0.5 + 7, Math.PI, 0);
          ctx.lineTo(wx + ww + 7, wy + wh + 6); ctx.closePath(); ctx.fill();
        }
        // Recessed arched window interior
        g.save(); ge.save(); gr.save(); gh.save();
        for (const ctx of [g, ge, gr, gh]) {
          ctx.beginPath();
          ctx.moveTo(wx, wy + wh); ctx.lineTo(wx, wy + ww * 0.5);
          ctx.arc(wx + ww * 0.5, wy + ww * 0.5, ww * 0.5, Math.PI, 0);
          ctx.lineTo(wx + ww, wy + wh); ctx.closePath(); ctx.clip();
        }
        drawInteriorRoom(g, ge, R, wx, wy, ww, wh, 0.32, 0.92);
        gr.fillStyle = 'rgb(255,35,10)'; gr.fillRect(wx, wy, ww, wh);
        gh.fillStyle = '#404040'; gh.fillRect(wx, wy, ww, wh);
        // Traditional green/white timber muntin bars
        g.fillStyle = '#e8e2d5'; ge.fillStyle = '#000'; gh.fillStyle = '#d0d0d0';
        for (const ctx of [g, ge, gh]) {
          ctx.fillRect(wx + ww * 0.5 - 2.5, wy, 5, wh);
          ctx.fillRect(wx, wy + ww * 0.5, ww, 4);
          ctx.fillRect(wx, wy + wh * 0.68, ww, 3.5);
        }
        g.restore(); ge.restore(); gr.restore(); gh.restore();
        // Stone windowsill
        g.fillStyle = '#ded7c8'; g.fillRect(wx - 11, wy + wh + 2, ww + 22, 9);
      }
    }
  } else if (kind === 'hangar') {
    g.fillStyle = '#858c88'; g.fillRect(0, 0, W, Hh);
    for (let x = 0; x < W; x += 16) {
      const grd = g.createLinearGradient(x, 0, x + 16, 0);
      grd.addColorStop(0, '#727975'); grd.addColorStop(0.5, '#9ba29e'); grd.addColorStop(1, '#6d7470');
      g.fillStyle = grd; g.fillRect(x, 0, 16, Hh);
      gh.fillStyle = '#e0e0e0'; gh.fillRect(x + 4, 0, 8, Hh);
    }
    gr.fillStyle = 'rgb(255,125,160)'; gr.fillRect(0, 0, W, Hh);
  }

  // Subtle realistic rainwater weathering & fine Perlin surface grain across entire 1024px facade
  const id = g.getImageData(0, 0, W, Hh), hid = gh.getImageData(0, 0, W, Hh);
  const H = new Float32Array(W * Hh);
  for (let y = 0; y < Hh; y++) {
    const v = y / Hh;
    for (let x = 0; x < W; x++) {
      const u = x / W, idx = y * W + x, j = idx * 4;
      const streak = (sampleF(F_BROAD, u * 6, v * 0.7) - 0.5) * 14;
      const micro = (sampleF(F_GRIT, u * 4, v * 4) - 0.5) * 10;
      const delta = streak + micro;
      id.data[j] = Math.max(0, Math.min(255, id.data[j] + delta));
      id.data[j + 1] = Math.max(0, Math.min(255, id.data[j + 1] + delta));
      id.data[j + 2] = Math.max(0, Math.min(255, id.data[j + 2] + delta));
      H[idx] = hid.data[j] / 255 + micro * 0.002;
    }
  }
  g.putImageData(id, 0, 0);
  return {
    map: finishTex(c, true),
    emissiveMap: finishTex(e, true),
    roughnessMap: finishTex(r, false),
    normalMap: normalFromHeight(H, W, Hh, kind === 'lingnan' ? 1.8 : 1.3),
  };
}

// ---------- Shared Live Shader Uniforms & Custom Physical Shaders (Saltline + Three.js Manual) ----------
export const SHADER_U = {
  uTime: { value: 0 },
  uWet: { value: 0 },
};

const RIPPLE_GLSL = /* glsl */`
uniform float uTime;
uniform float uWet;
varying vec3 vSaltWPos;
vec2 saltHash2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return fract(sin(p) * 43758.5453123);
}
vec2 saltRippleLayer(vec2 uv, float t) {
  vec2 cell = floor(uv);
  vec2 f = fract(uv);
  vec2 grad = vec2(0.0);
  for (int dy = -1; dy <= 1; dy++) {
    for (int dx = -1; dx <= 1; dx++) {
      vec2 nb = vec2(float(dx), float(dy));
      vec2 h = saltHash2(cell + nb);
      float life = fract(t * (0.85 + h.x * 0.5) + h.y * 6.13);
      vec2 d = nb + h - f;
      float r = length(d);
      float rad = life * 0.85;
      float env = (1.0 - life) * (1.0 - life) * exp(-abs(r - rad) * 16.0);
      float wave = cos((r - rad) * 44.0) * env;
      grad += (d / max(r, 1e-3)) * wave;
    }
  }
  return grad;
}
`;

export function applyPuddleRippleShader(m, key = 'puddle_v1') {
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = SHADER_U.uTime;
    shader.uniforms.uWet = SHADER_U.uWet;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSaltWPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSaltWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + RIPPLE_GLSL)
      .replace('#include <roughnessmap_fragment>', /* glsl */`
        #include <roughnessmap_fragment>
        float saltPuddle = smoothstep(0.36, 0.11, roughnessFactor) * clamp(0.32 + uWet * 0.78, 0.0, 1.0);
        roughnessFactor = mix(roughnessFactor, 0.035, saltPuddle * 0.88);
      `)
      .replace('#include <normal_fragment_maps>', /* glsl */`
        #include <normal_fragment_maps>
        if (uWet > 0.01 && saltPuddle > 0.02) {
          vec2 rg = saltRippleLayer(vSaltWPos.xz * 1.85, uTime) + saltRippleLayer(vSaltWPos.xz * 3.1 + 11.7, uTime * 1.23) * 0.65;
          vec3 wPerturb = vec3(rg.x, 0.0, rg.y);
          vec3 vPerturb = (viewMatrix * vec4(wPerturb, 0.0)).xyz;
          normal = normalize(normal + vPerturb * (saltPuddle * uWet * 0.20));
        }
      `);
  };
  return m;
}

const WET_GUN_GLSL = /* glsl */`
uniform float uTime;
uniform float uWet;
varying vec3 vSaltLPos;
varying vec3 vSaltLNorm;
vec2 saltDropHash(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return fract(sin(p) * 43758.5453123);
}
vec3 saltDroplet(vec2 uv, float t, float slide) {
  vec2 uvs = uv + vec2(0.0, t * slide);
  vec2 id = floor(uvs);
  vec2 f = fract(uvs) - 0.5;
  vec2 h = saltDropHash(id);
  if (h.x < 0.42) return vec3(0.0);
  vec2 c = (h - 0.5) * 0.46;
  c.y += sin(t * (1.4 + h.x * 2.0) + h.y * 6.28) * 0.08 * slide;
  vec2 d = f - c;
  float rad = 0.11 + h.y * 0.11;
  float r = length(d) / rad;
  if (r >= 1.0) return vec3(0.0);
  float mask = smoothstep(1.0, 0.25, r);
  return vec3((d / rad) * mask, mask);
}
`;

export function applyWetWeaponShader(m, key = 'wet_gun_v1') {
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = SHADER_U.uTime;
    shader.uniforms.uWet = SHADER_U.uWet;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSaltLPos;\nvarying vec3 vSaltLNorm;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSaltLPos = transformed;\nvSaltLNorm = objectNormal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + WET_GUN_GLSL)
      .replace('#include <roughnessmap_fragment>', /* glsl */`
        #include <roughnessmap_fragment>
        vec3 saltDrop = vec3(0.0);
        if (uWet > 0.01) {
          vec3 an = abs(normalize(vSaltLNorm));
          vec2 duv = an.y > 0.55 ? vSaltLPos.xz * 72.0 : (an.x > an.z ? vSaltLPos.zy * 68.0 : vSaltLPos.xy * 68.0);
          float slide = an.y > 0.55 ? 0.0 : 0.38;
          saltDrop = saltDroplet(duv, uTime, slide) + saltDroplet(duv * 1.85 + 7.1, uTime * 0.8, slide) * 0.6;
          roughnessFactor = mix(roughnessFactor, 0.035, clamp(saltDrop.z * uWet * 0.92, 0.0, 0.92));
          roughnessFactor *= mix(1.0, 0.74, uWet * 0.6);
        }
      `)
      .replace('#include <normal_fragment_maps>', /* glsl */`
        #include <normal_fragment_maps>
        if (uWet > 0.01 && saltDrop.z > 0.01) {
          vec3 saltUp = abs(normal.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
          vec3 saltT = normalize(cross(saltUp, normal));
          vec3 saltB = cross(normal, saltT);
          normal = normalize(normal + (saltT * saltDrop.x + saltB * saltDrop.y) * (saltDrop.z * uWet * 0.25));
        }
      `);
  };
  return m;
}

// ---------- Material Library ----------
const matCache = new Map();
function std(opts, tile = [4, 4]) {
  const m = new THREE.MeshStandardMaterial(opts);
  m.userData.tile = tile;
  m.userData.shared = true;
  return m;
}
function phys(opts, tile = [4, 4]) {
  const m = new THREE.MeshPhysicalMaterial(opts);
  m.userData.tile = tile;
  m.userData.shared = true;
  return m;
}

const DEF = {
  concrete: () => std({ ...texSet('concrete'), color: 0xd6d2ca }, [4, 4]),
  concreteDark: () => std({ ...texSet('concrete'), color: 0x7c8288 }, [4, 4]),
  slab: () => std({ ...texSet('slab'), color: 0xd8d6ce }, [7, 7]),
  asphalt: () => std({ ...texSet('asphalt') }, [5, 5]),
  asphaltWet: () => applyPuddleRippleShader(phys({ ...texSet('asphaltWet'), clearcoat: 0.92, clearcoatRoughness: 0.07, ior: 1.48, envMapIntensity: 2.1 }, [6, 6])),
  epoxy: () => phys({ ...texSet('epoxy'), clearcoat: 0.65, clearcoatRoughness: 0.14, envMapIntensity: 1.25 }, [5, 5]),
  tiles: () => std({ ...texSet('tiles') }, [3.5, 3.5]),
  paving: () => std({ ...texSet('paving'), color: 0xd5ccc3 }, [3.5, 3.5]),
  pavingRed: () => std({ ...texSet('paving'), color: 0xc58875 }, [3.5, 3.5]),
  brick: () => std({ ...texSet('brick') }, [2.2, 2.2]),
  grass: () => std({ ...texSet('grass') }, [5, 5]),
  dirt: () => std({ ...texSet('dirt') }, [5, 5]),
  track: () => std({ ...texSet('track') }, [4, 4]),
  wood: () => std({ ...texSet('wood') }, [2, 2]),
  plaster: () => std({ ...texSet('plaster'), color: 0xe8e3d9 }, [4, 4]),
  plasterCream: () => std({ ...texSet('plaster'), color: 0xe3d6b6 }, [4, 4]),
  plasterRed: () => std({ ...texSet('plaster'), color: 0x9e3526 }, [4, 4]),
  plasterGrey: () => std({ ...texSet('plaster'), color: 0x979da3 }, [4, 4]),
  metal: () => std({ ...texSet('metal'), color: 0x9aa1a8, metalness: 1, envMapIntensity: 1.4 }, [2, 2]),
  metalDark: () => std({ ...texSet('metal'), color: 0x353940, metalness: 0.95, envMapIntensity: 1.3 }, [2, 2]),
  steelBlue: () => std({ ...texSet('panel'), color: 0x2c64a0, metalness: 0.5 }, [3, 3]),
  panel: () => std({ ...texSet('panel'), color: 0xc4c9cf, metalness: 0.45 }, [3, 3]),
  panelDark: () => std({ ...texSet('panel'), color: 0x343a42, metalness: 0.6 }, [3, 3]),
  machineYellow: () => std({ ...texSet('panel'), color: 0xd69d22, metalness: 0.25 }, [2, 2]),
  machineGreen: () => std({ ...texSet('panel'), color: 0x7fa38c, metalness: 0.25 }, [2, 2]),
  corrBlue: () => std({ ...texSet('corrugated'), color: 0x264450, metalness: 0.35 }, [5, 3]),
  corrRed: () => std({ ...texSet('corrugated'), color: 0x7e3628, metalness: 0.32 }, [5, 3]),
  corrGreen: () => std({ ...texSet('corrugated'), color: 0x3b5542, metalness: 0.32 }, [5, 3]),
  corrOrange: () => std({ ...texSet('corrugated'), color: 0xa26226, metalness: 0.32 }, [5, 3]),
  corrGrey: () => std({ ...texSet('corrugated'), color: 0x8a9298, metalness: 0.38 }, [5, 3]),
  corrWhite: () => std({ ...texSet('corrugated'), color: 0xd0d5d6, metalness: 0.30 }, [5, 3]),
  roofGreen: () => phys({ ...texSet('roofTile'), color: 0x2f7552, clearcoat: 0.85, clearcoatRoughness: 0.12, envMapIntensity: 1.45 }, [1.5, 1.5]),
  roofGrey: () => std({ ...texSet('roofTile'), color: 0x70787a }, [1.5, 1.5]),
  rubber: () => std({ color: 0x161718, roughness: 0.88 }),
  blackPaint: () => std({ color: 0x17191c, roughness: 0.45, metalness: 0.35 }),
  whitePaint: () => std({ color: 0xe6e6e3, roughness: 0.42 }),
  redPaint: () => std({ color: 0x9e261f, roughness: 0.42 }),
  yellowPaint: () => std({ color: 0xe0ae26, roughness: 0.48 }),
  greenPaint: () => std({ color: 0x3a6445, roughness: 0.52 }),
  oliveDrab: () => std({ ...texSet('metal'), color: 0x5c664c, metalness: 0.35 }, [2, 2]),
  jetGrey: () => phys({ ...texSet('panel'), color: 0x868e96, metalness: 0.58, clearcoat: 0.45, clearcoatRoughness: 0.2 }, [4, 4]),
  glass: () => phys({ color: 0x182530, roughness: 0.04, metalness: 0.90, clearcoat: 1.0, clearcoatRoughness: 0.03, ior: 1.52, envMapIntensity: 2.0 }),
  glassClear: () => { const m = phys({ color: 0x9ab4c6, roughness: 0.04, metalness: 0.12, clearcoat: 1.0, clearcoatRoughness: 0.03, transparent: true, opacity: 0.34, envMapIntensity: 2.1 }); m.depthWrite = false; return m; },
  leaf: () => std({ color: 0x2b5222, roughness: 0.78 }),
  leafLight: () => std({ color: 0x456e28, roughness: 0.78 }),
  bark: () => std({ ...texSet('wood'), color: 0x7d6e5d }, [1, 2]),
  barkLight: () => std({ ...texSet('wood'), color: 0xcbc6b9 }, [1, 2]),
  facadeOffice: () => std({ ...facade('office'), metalness: 0.72, emissive: 0xffffff, emissiveIntensity: 1.15, envMapIntensity: 1.75 }, [24, 28]),
  facadeDorm: () => std({ ...facade('dorm'), emissive: 0xffffff, emissiveIntensity: 1.05 }, [24, 24]),
  facadeFactory: () => std({ ...facade('factory'), emissive: 0xffffff, emissiveIntensity: 0.95, metalness: 0.12 }, [24, 30]),
  facadeBarracks: () => std({ ...facade('barracks'), emissive: 0xffffff, emissiveIntensity: 0.9 }, [26, 26]),
  facadeLingnan: () => std({ ...facade('lingnan'), emissive: 0xffffff, emissiveIntensity: 0.95 }, [22, 16]),
  facadeHangar: () => std({ ...facade('hangar'), metalness: 0.55 }, [14, 14]),
  water: () => { const t = texSet('waterN'); const m = applyPuddleRippleShader(phys({ color: 0x10242e, roughness: 0.03, metalness: 0.32, clearcoat: 1.0, clearcoatRoughness: 0.02, ior: 1.333, normalMap: t.normalMap, envMapIntensity: 2.2 }, [10, 10]), 'water_v1'); m.normalScale.set(0.55, 0.55); return m; },
};

export function mat(key) {
  if (!matCache.has(key)) {
    if (!DEF[key]) throw new Error('unknown material ' + key);
    matCache.set(key, DEF[key]());
  }
  return matCache.get(key);
}

const emCache = new Map();
export function emissive(color, intensity = 2.5, base = 0x111111) {
  const k = color + ':' + intensity + ':' + base;
  if (!emCache.has(k)) {
    const m = std({ color: base, emissive: color, emissiveIntensity: intensity, roughness: 0.38 });
    emCache.set(k, m);
  }
  return emCache.get(k);
}
const paintCache = new Map();
export function paint(color, rough = 0.5, metal = 0) {
  const k = color + ':' + rough + ':' + metal;
  if (!paintCache.has(k)) {
    const m = rough <= 0.34
      ? phys({ color, roughness: rough, metalness: metal, clearcoat: 0.9, clearcoatRoughness: 0.08, ior: 1.5, envMapIntensity: 1.65 })
      : std({ color, roughness: rough, metalness: metal, envMapIntensity: 1.3 });
    paintCache.set(k, m);
  }
  return paintCache.get(k);
}

// ---------- High-detail Sprites ----------
const miscCache = new Map();
export function misc(key) {
  if (miscCache.has(key)) return miscCache.get(key);
  ensureFields();
  let t;
  if (key === 'leafCard') {
    const c = canvas(512), g = c.getContext('2d'); const R = rng(77);
    for (let i = 0; i < 520; i++) {
      const rad = Math.sqrt(R()) * 228, ang = R() * Math.PI * 2;
      const x = 256 + Math.cos(ang) * rad, y = 256 + Math.sin(ang) * rad;
      g.save(); g.translate(x, y); g.rotate(R() * Math.PI * 2);
      const k = 0.55 + R() * 0.55;
      g.fillStyle = `rgb(${62 * k | 0},${112 * k | 0},${40 * k | 0})`;
      g.beginPath(); g.ellipse(0, 0, 14 + R() * 10, 6 + R() * 4, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = `rgba(140,185,95,${0.25 * k})`; g.lineWidth = 1;
      g.beginPath(); g.moveTo(-10, 0); g.lineTo(10, 0); g.stroke();
      g.restore();
    }
    t = finishTex(c, true, false);
  } else if (key === 'frond') {
    const c = canvas(512), g = c.getContext('2d');
    g.strokeStyle = '#5e6e32'; g.lineWidth = 7; g.beginPath(); g.moveTo(256, 512); g.lineTo(256, 4); g.stroke();
    for (let i = 0; i < 64; i++) {
      const y = 500 - i * 7.6, len = 220 * Math.sin((i / 64) * Math.PI) + 14;
      const k = 0.72 + (i % 3) * 0.1; g.strokeStyle = `rgb(${74 * k | 0},${118 * k | 0},${42 * k | 0})`; g.lineWidth = 5;
      g.beginPath(); g.moveTo(256, y); g.quadraticCurveTo(256 - len * 0.6, y - 16, 256 - len, y - 48); g.stroke();
      g.beginPath(); g.moveTo(256, y); g.quadraticCurveTo(256 + len * 0.6, y - 16, 256 + len, y - 48); g.stroke();
    }
    t = finishTex(c, true, false);
  } else if (key === 'grassCard') {
    const c = canvas(256), g = c.getContext('2d'); const R = rng(5);
    for (let i = 0; i < 120; i++) {
      const x = 16 + R() * 224, h = 95 + R() * 145, k = 0.65 + R() * 0.5;
      const grd = g.createLinearGradient(x, 256, x, 256 - h);
      grd.addColorStop(0, `rgb(${42 * k | 0},${78 * k | 0},${24 * k | 0})`);
      grd.addColorStop(1, `rgb(${95 * k | 0},${148 * k | 0},${52 * k | 0})`);
      g.strokeStyle = grd; g.lineWidth = 2.4 + R() * 2.5;
      g.beginPath(); g.moveTo(x, 256); g.quadraticCurveTo(x + (R() - 0.5) * 26, 256 - h * 0.6, x + (R() - 0.5) * 56, 256 - h); g.stroke();
    }
    t = finishTex(c, true, false);
  } else if (key === 'bulletHole') {
    const c = canvas(128), g = c.getContext('2d'), R = rng(91);
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 58);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.2, 'rgba(12,10,8,0.96)');
    gr.addColorStop(0.38, 'rgba(48,42,36,0.75)'); gr.addColorStop(0.7, 'rgba(35,30,25,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(15,12,10,0.65)'; g.lineWidth = 1.5;
    for (let i = 0; i < 9; i++) {
      const a = R() * Math.PI * 2, l = 22 + R() * 32;
      g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + Math.cos(a) * l, 64 + Math.sin(a) * l); g.stroke();
    }
    t = finishTex(c, true, false);
  } else if (key === 'flash') {
    const c = canvas(256), g = c.getContext('2d');
    g.translate(128, 128);
    for (let i = 0; i < 9; i++) {
      g.rotate(Math.PI * 2 / 9 + Math.random() * 0.25);
      const gr = g.createLinearGradient(0, 0, 0, -122);
      gr.addColorStop(0, 'rgba(255,248,225,1)'); gr.addColorStop(0.45, 'rgba(255,175,68,0.82)'); gr.addColorStop(1, 'rgba(255,85,18,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(-11, 0); g.lineTo(0, -78 - Math.random() * 44); g.lineTo(11, 0); g.fill();
    }
    const rg = g.createRadialGradient(0, 0, 0, 0, 0, 58);
    rg.addColorStop(0, 'rgba(255,255,245,1)'); rg.addColorStop(0.5, 'rgba(255,195,95,0.6)'); rg.addColorStop(1, 'rgba(255,140,40,0)');
    g.fillStyle = rg; g.beginPath(); g.arc(0, 0, 58, 0, Math.PI * 2); g.fill();
    t = finishTex(c, true, false);
  } else if (key === 'smoke') {
    const c = canvas(256), g = c.getContext('2d'); const id = g.createImageData(256, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const dx = (x - 128) / 128, dy = (y - 128) / 128, r = Math.hypot(dx, dy);
      const n = sampleF(F_BROAD, x / 256, y / 256) * 0.65 + sampleF(F_DETAIL, x / 256, y / 256) * 0.35;
      const a = clamp01((1 - r) * 1.55) * clamp01(n * 1.75 - 0.28);
      const j = (y * 256 + x) * 4; id.data[j] = id.data[j + 1] = id.data[j + 2] = 255; id.data[j + 3] = a * 255;
    }
    g.putImageData(id, 0, 0); t = finishTex(c, true, false);
  }
  miscCache.set(key, t);
  return t;
}

export function textTex(lines, opts = {}) {
  const { w = 1536, h = 384, bg = '#0f1a2a', fg = '#ffffff', font = 'bold 120px "PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif',
    glow = false, align = 'center', border = null, sub = null, subFont = '48px sans-serif', subColor = null } = opts;
  const scale = w / 1024;
  const scaledFont = font.replace(/(\d+)px/, (_, n) => `${Math.round(+n * scale)}px`);
  const scaledSubFont = subFont.replace(/(\d+)px/, (_, n) => `${Math.round(+n * scale)}px`);
  const c = canvas(w, h), g = c.getContext('2d');
  const e = canvas(w, h), ge = e.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  ge.fillStyle = '#000'; ge.fillRect(0, 0, w, h);
  if (border) { g.strokeStyle = border; g.lineWidth = h * 0.04; g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1); ge.strokeStyle = glow ? border : '#000'; ge.lineWidth = h * 0.04; ge.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1); }
  const arr = Array.isArray(lines) ? lines : [lines];
  for (const ctx of [g, ge]) {
    ctx.font = scaledFont; ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.fillStyle = (ctx === ge && !glow) ? '#000' : fg;
    const x = align === 'center' ? w / 2 : align === 'left' ? h * 0.2 : w - h * 0.2;
    const total = arr.length + (sub ? 0.6 : 0);
    arr.forEach((ln, i) => ctx.fillText(ln, x, h * (i + 0.5) / total + (sub ? -h * 0.02 : 0)));
    if (sub) { ctx.font = scaledSubFont; ctx.fillStyle = (ctx === ge && !glow) ? '#000' : (subColor || fg); ctx.fillText(sub, x, h * (arr.length + 0.3) / total); }
  }
  return { map: finishTex(c, true, false), emissiveMap: glow ? finishTex(e, true, false) : null };
}

export function disposeLevelTextures() { }
