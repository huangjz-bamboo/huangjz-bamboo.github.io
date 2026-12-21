/* /story/ — deterministic ~60 s "life story" film.
 * Every visual state is a pure function of time t (seconds): render(t).
 * All text comes from /story/story.json (generated from content/site.json).
 * window.storyFilm = {duration, markers, posterTime, seek(t), play(), pause(), ready}
 */
(() => {
  'use strict';

  const W = 1920, H = 1080, X = 0.6;           // stage size, scene cross-fade (s)
  const qs = new URLSearchParams(location.search);
  const RENDER = qs.has('render');
  const GRAIN = qs.get('grain') !== '0';
  const REDUCED = !RENDER && !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const NS = 'http://www.w3.org/2000/svg';
  const MUTED = [163, 184, 180], MINT = [159, 240, 200];
  const Y = 968, X0 = 160, X1 = 1760;           // timeline thread
  const C = { x: 960, y: 372 };                 // finale orbit centre

  /* ---------- math ---------- */
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const prog = (t, a, d) => clamp((t - a) / d);
  const E = {
    out: k => 1 - Math.pow(1 - k, 3),
    quint: k => 1 - Math.pow(1 - k, 5),
    inOut: k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
    sine: k => 0.5 - Math.cos(Math.PI * k) / 2,
    back: k => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); },
  };
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const gauss = r => Math.sqrt(-2 * Math.log(1 - r() * 0.999)) * Math.cos(2 * Math.PI * r());
  const mixRGB = (a, b, k) => `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], k))).join(',')})`;
  function cubic(p0, p1, p2, p3, k) {
    const u = 1 - k;
    return {
      x: u * u * u * p0.x + 3 * u * u * k * p1.x + 3 * u * k * k * p2.x + k * k * k * p3.x,
      y: u * u * u * p0.y + 3 * u * u * k * p1.y + 3 * u * k * k * p2.y + k * k * k * p3.y,
    };
  }

  /* ---------- DOM helpers ---------- */
  const $ = id => document.getElementById(id);
  function h(tag, cls, parent, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function s(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function attr(e, attrs) { for (const k in attrs) e.setAttribute(k, attrs[k]); }
  function op(e, v) {
    const val = v <= 0.002 ? '0' : v >= 0.998 ? '1' : v.toFixed(3);
    if (e._op !== val) { e.style.opacity = val; e._op = val; }
  }
  function tf(e, v) { if (e._tf !== v) { e.style.transform = v; e._tf = v; } }
  /* reveal an SVG stroke from 0..1 (uses normalised pathLength) */
  function draw(e, k) {
    if (!e._pl) { e.setAttribute('pathLength', '1'); e.setAttribute('stroke-dasharray', '1 2'); e._pl = 1; }
    k = clamp(k);
    e.setAttribute('stroke-dashoffset', (1 - k).toFixed(4));
    op(e, k > 0.001 ? 1 : 0);
  }
  function splitChars(parent, text, cls = 'ch') {
    return Array.from(text || '').map(c => h('span', cls, parent, c));
  }
  function rise(spans, t, start, step, dur, dy = 0.42) {
    spans.forEach((sp, i) => {
      const k = E.quint(prog(t, start + i * step, dur));
      op(sp, k);
      tf(sp, k >= 1 ? 'none' : `translateY(${((1 - k) * dy).toFixed(3)}em)`);
    });
    return start + Math.max(0, spans.length - 1) * step + dur;
  }
  function fadeChars(spans, t, start, step, dur) {
    spans.forEach((sp, i) => op(sp, E.out(prog(t, start + i * step, dur))));
    return start + Math.max(0, spans.length - 1) * step + dur;
  }
  function parseMarked(line) {
    const out = [], re = /\[([^\]]*)\]/g;
    let last = 0, m;
    while ((m = re.exec(line))) {
      if (m.index > last) out.push({ t: line.slice(last, m.index) });
      out.push({ t: m[1], acc: true });
      last = re.lastIndex;
    }
    if (last < line.length) out.push({ t: line.slice(last) });
    return out;
  }
  const stripMarks = l => String(l).replace(/[[\]]/g, '');

  /* images: <base>.webp with .jpg fallback; collected so `ready` can await decode */
  const imgJobs = [];
  function photo(parent, base, cls) {
    const img = h('img', cls || '', parent);
    img.alt = '';
    img.decoding = 'sync';
    const explicit = /\.(webp|jpe?g|png|avif|gif)$/i.test(base);
    imgJobs.push(new Promise(resolve => {
      img.onload = () => { (img.decode ? img.decode() : Promise.resolve()).catch(() => {}).then(resolve); };
      img.onerror = () => {
        if (!explicit && !img._fb) { img._fb = 1; img.src = base + '.jpg'; } else resolve();
      };
    }));
    img.src = explicit ? base : base + '.webp';
    return img;
  }

  /* corner brackets around a rect */
  function brackets(g, x, y, w, hh, L = 22, cls = 'ln faint') {
    const ps = [
      `M${x},${y + L} V${y} H${x + L}`, `M${x + w - L},${y} H${x + w} V${y + L}`,
      `M${x + w},${y + hh - L} V${y + hh} H${x + w - L}`, `M${x + L},${y + hh} H${x} V${y + hh - L}`,
    ].map(d => s('path', { d, class: cls }, g));
    return k => ps.forEach(p => draw(p, k));
  }
  function cubeD(x, y, sz) {           // outline cube centred near (x,y)
    const d = sz * 0.36, x0 = x - sz / 2 - d / 2, y0 = y - sz / 2 + d / 2;
    return `M${x0},${y0} h${sz} v${sz} h${-sz} z M${x0},${y0} l${d},${-d} h${sz} l${-d},${d} M${x0 + sz + d},${y0 - d} v${sz} l${-d},${d}`;
  }

  /* ======================================================================
   * Chapter visuals — factory(box, chapter, data, len) → update(c)
   * box is a 740×680 area; c is chapter content time (s).
   * ==================================================================== */
  const VISUALS = {};

  VISUALS.market = (box) => {
    const g = s('svg', { class: 'vis-svg', viewBox: '0 0 740 680' }, box);
    const br = brackets(g, 0, 0, 740, 680, 18, 'ln ghost');
    const grids = [1, 2, 3].map(j => s('line', { x1: 60, x2: 700, y1: 610 - j * 70, y2: 610 - j * 70, class: 'ln ghost' }, g));
    const axX = s('line', { x1: 60, y1: 610, x2: 700, y2: 610, class: 'ln faint' }, g);
    const axY = s('line', { x1: 60, y1: 610, x2: 60, y2: 350, class: 'ln faint' }, g);
    const hs = [0.34, 0.52, 0.44, 0.68, 0.6, 0.94, 0.8].map(v => v * 228);
    const HI = 5;
    const bars = hs.map((_, j) => s('rect', { x: 96 + j * 86, width: 40, y: 610, height: 0, class: 'bar' }, g));
    const goldBar = s('rect', { x: 96 + HI * 86, width: 40, y: 610 - hs[HI], height: hs[HI], class: 'bar-gold' }, g);
    const pts = hs.map((v, j) => [116 + j * 86, 610 - v - 22]);
    const trend = s('polyline', { points: pts.map(p => p.join(',')).join(' '), class: 'ln thin' }, g);
    const tdots = pts.map(p => s('circle', { cx: p[0], cy: p[1], r: 4, class: 'dm' }, g));
    // consumer choice: origin → three options → chosen → outcome
    const O = { x: 96, y: 180 }, opts = [{ x: 372, y: 96 }, { x: 372, y: 180 }, { x: 372, y: 264 }], F = { x: 640, y: 150 };
    const curve = (a, b) => `M${a.x},${a.y} C${a.x + 130},${a.y} ${b.x - 130},${b.y} ${b.x},${b.y}`;
    const branches = opts.map(p => s('path', { d: curve(O, p), class: 'ln thin faint' }, g));
    const chosen = s('path', { d: curve(O, opts[0]), class: 'ln gold' }, g);
    const outcome = s('path', { d: curve(opts[0], F), class: 'ln gold' }, g);
    const oDot = s('circle', { cx: O.x, cy: O.y, r: 0, class: 'dm' }, g);
    const oRing = s('circle', { cx: O.x, cy: O.y, r: 18, class: 'ln faint' }, g);
    const optRings = opts.map(p => s('circle', { cx: p.x, cy: p.y, r: 0, class: 'ln solid' }, g));
    const optFill = s('circle', { cx: opts[0].x, cy: opts[0].y, r: 6, class: 'dg' }, g);
    const fRing = s('circle', { cx: F.x, cy: F.y, r: 0, class: 'ln gold solid' }, g);
    const fDot = s('circle', { cx: F.x, cy: F.y, r: 7, class: 'dg' }, g);
    const pulse = s('circle', { cx: 0, cy: 0, r: 5, class: 'dg' }, g);
    let L1 = 0, L2 = 0;
    return c => {
      br(E.out(prog(c, 0, 1)));
      grids.forEach((l, j) => op(l, prog(c, 0.3 + j * 0.1, 0.6)));
      draw(axX, E.inOut(prog(c, 0.2, 0.9)));
      draw(axY, E.inOut(prog(c, 0.3, 0.7)));
      bars.forEach((b, j) => {
        const k = E.quint(prog(c, 0.6 + j * 0.1, 1.0));
        attr(b, { y: 610 - hs[j] * k, height: Math.max(0, hs[j] * k) });
        op(b, k > 0 ? 1 : 0);
      });
      const kt = E.inOut(prog(c, 1.7, 1.2));
      draw(trend, kt);
      tdots.forEach((d, j) => op(d, prog(kt, j / 6 - 0.02, 0.06)));
      op(goldBar, E.out(prog(c, 3.0, 0.8)));
      // choice tree
      const ko = E.back(prog(c, 0.9, 0.5));
      attr(oDot, { r: 8 * ko });
      const pr = (c * 0.8) % 1;
      attr(oRing, { r: 12 + 22 * pr });
      op(oRing, c > 1.2 ? 0.7 * (1 - pr) : 0);
      branches.forEach((b, j) => draw(b, E.inOut(prog(c, 1.1 + j * 0.12, 0.8))));
      optRings.forEach((r, j) => attr(r, { r: 14 * E.back(prog(c, 1.75 + j * 0.1, 0.45)) }));
      const kc = E.inOut(prog(c, 2.9, 0.7));
      draw(chosen, kc);
      op(optFill, E.out(prog(c, 3.4, 0.4)));
      draw(outcome, E.inOut(prog(c, 3.5, 0.8)));
      attr(fRing, { r: 18 * E.back(prog(c, 4.1, 0.5)) });
      op(fDot, E.out(prog(c, 4.3, 0.4)));
      // pulse travelling the chosen path (loops, deterministic)
      if (c > 4.6) {
        if (!L1) { L1 = chosen.getTotalLength(); L2 = outcome.getTotalLength(); }
        const ph = ((c - 4.6) / 2.4) % 1, d = ph * (L1 + L2);
        const p = d < L1 ? chosen.getPointAtLength(d) : outcome.getPointAtLength(d - L1);
        attr(pulse, { cx: p.x.toFixed(1), cy: p.y.toFixed(1) });
        op(pulse, Math.sin(Math.PI * ph) * prog(c, 4.6, 0.4));
      } else op(pulse, 0);
    };
  };

  VISUALS.factory = (box, ch, data, idx) => {
    const g = s('svg', { class: 'vis-svg', viewBox: '0 0 740 680' }, box);
    const br = brackets(g, 0, 0, 740, 680, 18, 'ln ghost');
    const SX = [140, 370, 600], SY = 236;
    const flows = [0, 1].map(j => s('line', { x1: SX[j] + 78, y1: SY, x2: SX[j] + 78, y2: SY, class: 'ln faint', 'stroke-dasharray': '6 9' }, g));
    const heads = [0, 1].map(j => s('path', { d: `M${SX[j + 1] - 86},${SY - 7} l9,7 l-9,7`, class: 'ln' }, g));
    const drops = SX.map(x => s('line', { x1: x, y1: SY + 78, x2: x, y2: SY + 78, class: 'ln ghost', 'stroke-dasharray': '3 7' }, g));
    const stations = SX.map((x, j) => {
      const sg = s('g', {}, g);
      const ring = s('circle', { cx: 0, cy: 0, r: 64, class: 'ln faint', transform: 'rotate(-90)' }, sg);
      const ic = s('g', {}, sg);
      if (j === 0) {
        s('path', { d: 'M-22,-30 h30 l14,14 v46 h-44 z M8,-30 v14 h14', class: 'ln solid' }, ic);
        s('path', { d: 'M-12,-4 h24 M-12,6 h24 M-12,16 h15', class: 'ln thin' }, ic);
      } else if (j === 1) {
        s('path', { d: cubeD(0, 2, 40), class: 'ln solid' }, ic);
      } else {
        s('path', { d: cubeD(-17, 14, 28), class: 'ln solid' }, ic);
        s('path', { d: cubeD(17, 14, 28), class: 'ln solid' }, ic);
        s('path', { d: cubeD(0, -14, 28), class: 'ln gold solid' }, ic);
      }
      return { sg, ring, ic, x };
    });
    // conveyor loop
    const BY = 516, BH = 52, BL = 64, BR = 676, R = BH / 2;
    const loopD = `M${BL},${BY} H${BR} A${R},${R} 0 0 1 ${BR},${BY + BH} H${BL} A${R},${R} 0 0 1 ${BL},${BY} Z`;
    const belt = s('path', { d: loopD, class: 'ln' }, g);
    const tex = s('path', { d: loopD, class: 'ln faint', 'stroke-dasharray': '2 22' }, g);
    const rollers = [BL, BR].map(x => {
      const rg = s('g', {}, g);
      s('circle', { cx: x, cy: BY + R, r: R - 8, class: 'ln faint' }, rg);
      s('path', { d: `M${x - (R - 8)},${BY + R} H${x + R - 8} M${x},${BY + 8} V${BY + BH - 8}`, class: 'ln thin faint' }, rg);
      return rg;
    });
    const idlers = [];
    for (let x = BL + 76; x < BR - 40; x += 76) idlers.push(s('circle', { cx: x, cy: BY + R, r: 6, class: 'ln thin faint' }, g));
    const clipId = 'fclip' + idx;
    const cp = s('clipPath', { id: clipId }, s('defs', {}, g));
    s('rect', { x: BL - 4, y: BY - 90, width: BR - BL + 8, height: 92 }, cp);
    const boxG = s('g', { 'clip-path': `url(#${clipId})` }, g);
    const SPAN = 728, NB = 7;
    const boxes = Array.from({ length: NB }, (_, j) => {
      const bg = s('g', {}, boxG);
      s('path', { d: cubeD(0, -27.2, 40), class: j % 3 === 1 ? 'ln gold solid' : 'ln solid' }, bg);
      return bg;
    });
    return c => {
      br(E.out(prog(c, 0, 1)));
      stations.forEach((st, j) => {
        const k = E.back(prog(c, 0.4 + j * 0.28, 0.6));
        attr(st.sg, { transform: `translate(${st.x},${SY}) scale(${(0.6 + 0.4 * k).toFixed(3)})` });
        op(st.sg, clamp(k));
        draw(st.ring, E.inOut(prog(c, 0.5 + j * 0.28, 1.0)));
      });
      flows.forEach((f, j) => {
        const k = E.inOut(prog(c, 1.4 + j * 0.35, 0.7));
        attr(f, { x2: lerp(SX[j] + 78, SX[j + 1] - 80, k), 'stroke-dashoffset': (-c * 32).toFixed(1) });
        op(f, k > 0 ? 1 : 0);
        op(heads[j], prog(c, 1.9 + j * 0.35, 0.3));
      });
      drops.forEach((d, j) => {
        const k = E.inOut(prog(c, 1.9 + j * 0.2, 0.7));
        attr(d, { y2: lerp(SY + 78, BY - 56, k), 'stroke-dashoffset': (-c * 20).toFixed(1) });
        op(d, k > 0 ? 1 : 0);
      });
      draw(belt, E.inOut(prog(c, 0.7, 1.3)));
      attr(tex, { 'stroke-dashoffset': (-c * 80).toFixed(1) });
      op(tex, prog(c, 1.8, 0.6));
      const rot = (c * 80 / (R - 8)) * 180 / Math.PI;
      rollers.forEach((rg, j) => { attr(rg, { transform: `rotate(${rot.toFixed(1)} ${[BL, BR][j]} ${BY + R})` }); op(rg, prog(c, 1.2, 0.6)); });
      idlers.forEach((d, j) => op(d, prog(c, 1.3 + j * 0.05, 0.4)));
      op(boxG, prog(c, 1.8, 0.7));
      boxes.forEach((b, j) => {
        const x = BL - 30 + ((c * 80 + j * (SPAN / NB)) % SPAN);
        attr(b, { transform: `translate(${x.toFixed(1)},${BY})` });
        op(b, clamp((x - BL - 18) / 46) * clamp((BR - 34 - x) / 46));
      });
    };
  };

  VISUALS.service = (box, ch) => {
    const FX = 10, FY = 92, FW = 720, FH = 480;
    const frame = h('div', 'pframe duo-gold', box);
    Object.assign(frame.style, { left: FX + 'px', top: FY + 'px', width: FW + 'px', height: FH + 'px' });
    const img = ch.photo ? photo(frame, ch.photo) : null;
    if (img) img.style.transformOrigin = '53% 64%';
    h('div', 'tint', frame); h('div', 'shade', frame);
    const sweep = h('div', 'sweep', frame);
    const g = s('svg', { class: 'vis-svg', viewBox: '0 0 740 680' }, box);
    const br = brackets(g, FX - 14, FY - 14, FW + 28, FH + 28, 30, 'ln gold');
    let rd = `M${FX},620 H${FX + FW}`;
    for (let i = 0; i <= 24; i++) rd += ` M${FX + i * FW / 24},620 v${i % 6 === 0 ? -14 : -6}`;
    const ruler = s('path', { d: rd, class: 'ln thin gold-faint' }, g);
    const mark = s('path', { d: 'M0,0 l-6,-10 h12 z', class: 'dg' }, g);
    return c => {
      const kr = E.inOut(prog(c, 0.1, 1.3));
      frame.style.clipPath = `inset(0 0 ${((1 - kr) * 100).toFixed(2)}% 0)`;
      op(frame, kr > 0 ? 1 : 0);
      if (img) {
        const k = E.sine(prog(c, 0, 8.4));
        tf(img, `scale(${lerp(1.05, 1.17, k).toFixed(4)}) translate(${lerp(0.8, -1.2, k).toFixed(3)}%,${lerp(0.6, -1.4, k).toFixed(3)}%)`);
      }
      const ks = prog(c, 2.2, 2.8);
      tf(sweep, `translateX(${lerp(-110, 110, E.inOut(ks)).toFixed(2)}%)`);
      op(sweep, ks > 0 && ks < 1 ? 1 : 0);
      br(E.out(prog(c, 0.8, 1.0)));
      draw(ruler, E.inOut(prog(c, 1.2, 1.4)));
      const km = E.inOut(prog(c, 1.8, 5.6));
      attr(mark, { transform: `translate(${(FX + km * FW).toFixed(1)},604)` });
      op(mark, prog(c, 1.8, 0.4));
    };
  };

  VISUALS.data = (box) => {
    const g = s('svg', { class: 'vis-svg', viewBox: '0 0 740 680' }, box);
    const br = brackets(g, 0, 0, 740, 680, 18, 'ln ghost');
    const axX = s('line', { x1: 40, y1: 660, x2: 710, y2: 660, class: 'ln faint' }, g);
    const axY = s('line', { x1: 40, y1: 660, x2: 40, y2: 300, class: 'ln faint' }, g);
    const line = x => 628 - 0.39 * (x - 40);
    const band = s('path', { d: `M50,${line(50) - 34} L700,${line(700) - 22} L700,${line(700) + 22} L50,${line(50) + 34} Z`, class: 'band' }, g);
    const r = rng(1984), N = 46;
    const P = Array.from({ length: N }, () => {
      const tx = 60 + r() * 630, ty = line(tx) + gauss(r) * 24;
      return { sx: 20 + r() * 700, sy: 20 + r() * 640, tx, ty, d: r() * 0.7, ph: r() * 6.28 };
    });
    const resid = P.map(p => s('line', { x1: p.tx, y1: p.ty, x2: p.tx, y2: line(p.tx), class: 'ln thin ghost' }, g));
    const reg = s('line', { x1: 50, y1: line(50), x2: 700, y2: line(700), class: 'ln bold' }, g);
    const dots = P.map((p, i) => s('circle', { cx: p.sx, cy: p.sy, r: 4.2, class: i % 9 === 4 ? 'dg' : 'dm' }, g));
    // multilevel: nested contexts (individual ⊂ group ⊂ context)
    const NC = { x: 574, y: 152 };
    const rings = [124, 80, 38].map((rr, j) => s('circle', { cx: NC.x, cy: NC.y, r: rr, class: j === 2 ? 'ln' : j === 1 ? 'ln faint' : 'ln ghost', transform: `rotate(-90 ${NC.x} ${NC.y})` }, g));
    const core = s('circle', { cx: NC.x, cy: NC.y, r: 5, class: 'dg' }, g);
    const orbiters = [[124, 7, 0.12], [80, 5, -0.22], [38, 3, 0.4]].map(([rr, n, sp], j) =>
      Array.from({ length: n }, (_, i) => ({ e: s('circle', { r: j === 2 ? 3.4 : 3, class: j === 0 ? 'dm' : j === 1 ? 'dm' : 'dg' }, g), rr, sp, a0: (i / n) * Math.PI * 2 + j, j })));
    const link = s('path', { d: `M700,${line(700)} C712,300 690,${NC.y + 150} ${NC.x + 40},${NC.y + 118}`, class: 'ln thin faint', 'stroke-dasharray': '3 6' }, g);
    return c => {
      br(E.out(prog(c, 0, 1)));
      draw(axX, E.inOut(prog(c, 0.3, 0.9)));
      draw(axY, E.inOut(prog(c, 0.4, 0.7)));
      P.forEach((p, i) => {
        const k = E.inOut(prog(c, 1.0 + p.d, 1.5));
        const wob = (1 - k) * 6;
        attr(dots[i], {
          cx: (lerp(p.sx, p.tx, k) + Math.sin(c * 1.3 + p.ph) * wob).toFixed(1),
          cy: (lerp(p.sy, p.ty, k) + Math.cos(c * 1.1 + p.ph) * wob).toFixed(1),
        });
        op(dots[i], E.out(prog(c, 0.15 + p.d * 0.5, 0.6)) * (0.55 + 0.45 * k));
        op(resid[i], prog(c, 3.5 + p.d * 0.4, 0.5) * (1 - 0.5 * prog(c, 5.5, 1)));
      });
      const kr = E.inOut(prog(c, 2.7, 1.0));
      attr(reg, { x2: lerp(50, 700, kr).toFixed(1), y2: line(lerp(50, 700, kr)).toFixed(1) });
      op(reg, kr > 0 ? 1 : 0);
      op(band, E.out(prog(c, 3.2, 0.9)));
      rings.forEach((rg, j) => draw(rg, E.inOut(prog(c, 3.6 + j * 0.3, 1.1))));
      op(core, E.out(prog(c, 4.5, 0.4)));
      orbiters.forEach(level => level.forEach(o => {
        const a = o.a0 + c * o.sp;
        attr(o.e, { cx: (NC.x + Math.cos(a) * o.rr).toFixed(1), cy: (NC.y + Math.sin(a) * o.rr).toFixed(1) });
        op(o.e, E.out(prog(c, 4.0 + o.j * 0.3, 0.6)));
      }));
      draw(link, 0); op(link, prog(c, 4.6, 0.8));
    };
  };

  function projectChips(ch, data) {
    const norm = t => String(t).replace(/[\s·×\-—/]/g, '');
    const lcs = (a, b) => {
      let best = 0;
      for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) {
        let k = 0;
        while (a[i + k] && a[i + k] === b[j + k]) k++;
        if (k > best) best = k;
      }
      return best;
    };
    const all = (data.projects || []).filter(Boolean);
    let list = all.filter(t => !(ch.facts || []).some(f => lcs(norm(t), norm(f)) >= 3));
    if (list.length < 3) list = all;
    return list.slice(0, 5);
  }

  VISUALS.making = (box, ch, data) => {
    const FX = 412, FY = 40, FW = 300, FH = 568;
    const frame = h('div', 'pframe duo-mint', box);
    Object.assign(frame.style, { left: FX + 'px', top: FY + 'px', width: FW + 'px', height: FH + 'px' });
    const img = ch.photo ? photo(frame, ch.photo) : null;
    if (img) img.style.transformOrigin = '62% 26%';
    h('div', 'tint', frame); h('div', 'shade', frame);
    const scan = h('div', 'scan', frame);
    const g = s('svg', { class: 'vis-svg', viewBox: '0 0 740 680' }, box);
    const br = brackets(g, FX - 12, FY - 12, FW + 24, FH + 24, 26, 'ln');
    const titles = projectChips(ch, data);
    const m = titles.length;
    const gap = m > 1 ? Math.min(132, 470 / (m - 1)) : 0;
    const items = titles.map((t, i) => {
      const y = 112 + i * gap + (m < 4 ? 60 : 0);
      const xr = 352 - (i % 2) * 46;
      const chip = h('div', 'fchip', box);
      h('i', '', chip, String(i + 1).padStart(2, '0'));
      chip.appendChild(document.createTextNode(t));
      Object.assign(chip.style, { right: (740 - xr) + 'px', top: (y - 23) + 'px' });
      const ln = s('line', { x1: FX, y1: y, x2: xr + 8, y2: y, class: 'ln thin faint' }, g);
      const nd = s('circle', { cx: FX, cy: y, r: 3.5, class: 'dm' }, g);
      return { chip, ln, nd, y, xr, ph: i * 1.7 };
    });
    const path = s('path', { d: `M${FX + 30},${FY - 30} C${FX + 90},${FY - 120} ${FX + FW + 40},${FY - 90} ${FX + FW + 26},${FY + 70}`, class: 'ln thin faint', 'stroke-dasharray': '3 7' }, g);
    const drone = s('circle', { r: 4, class: 'dm' }, g);
    let PL = 0;
    return c => {
      const kr = E.inOut(prog(c, 0.1, 1.2));
      frame.style.clipPath = `inset(${((1 - kr) * 50).toFixed(2)}% 0 ${((1 - kr) * 50).toFixed(2)}% 0)`;
      op(frame, kr > 0 ? 1 : 0);
      if (img) tf(img, `scale(${lerp(1.04, 1.13, E.sine(prog(c, 0, 8.4))).toFixed(4)})`);
      br(E.out(prog(c, 0.7, 1.0)));
      const ks = prog(c, 1.6, 3.2);
      tf(scan, `translateY(${(ks * FH).toFixed(1)}px)`);
      op(scan, Math.sin(Math.PI * ks) * 0.9);
      items.forEach((it, i) => {
        const st = 1.3 + i * 0.32;
        const kl = E.inOut(prog(c, st, 0.6));
        const dy = Math.sin(c * 0.9 + it.ph) * 4 * prog(c, st + 0.6, 1);
        attr(it.ln, { x2: lerp(FX, it.xr + 8, kl).toFixed(1), y1: (it.y + dy * 0.3).toFixed(1), y2: (it.y + dy).toFixed(1) });
        op(it.ln, kl > 0 ? 1 : 0);
        attr(it.nd, { cy: (it.y + dy * 0.3).toFixed(1) });
        op(it.nd, prog(c, st - 0.1, 0.3));
        const kc = E.quint(prog(c, st + 0.35, 0.8));
        op(it.chip, kc);
        tf(it.chip, `translate(${((1 - kc) * -28).toFixed(1)}px,${dy.toFixed(2)}px)`);
      });
      if (!PL && c > 0) PL = path.getTotalLength();
      op(path, prog(c, 2.4, 0.8) * 0.9);
      if (PL) {
        const kd = E.inOut(prog(c, 2.6, 4.6));
        const p = path.getPointAtLength(kd * PL);
        attr(drone, { cx: p.x.toFixed(1), cy: p.y.toFixed(1) });
      }
      op(drone, prog(c, 2.6, 0.4));
    };
  };

  VISUALS.generic = (box, ch) => {
    const g = s('svg', { class: 'vis-svg', viewBox: '0 0 740 680' }, box);
    const br = brackets(g, 0, 0, 740, 680, 18, 'ln ghost');
    const O = { x: 370, y: 330 };
    const rings = [110, 190, 270].map((rr, j) => s('circle', { cx: O.x, cy: O.y, r: rr, class: j ? 'ln faint' : 'ln', transform: `rotate(-90 ${O.x} ${O.y})` }, g));
    const r = rng(7);
    const nodes = Array.from({ length: 14 }, (_, i) => ({ rr: [110, 190, 270][i % 3], a0: r() * 6.28, sp: (r() - 0.5) * 0.12, e: s('circle', { r: 3.5, class: i % 5 === 0 ? 'dg' : 'dm' }, g) }));
    const spokes = s('g', {}, g);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      s('line', { x1: O.x + Math.cos(a) * 120, y1: O.y + Math.sin(a) * 120, x2: O.x + Math.cos(a) * 280, y2: O.y + Math.sin(a) * 280, class: 'ln ghost' }, spokes);
    }
    let pf = null, img = null;
    if (ch.photo) {
      pf = h('div', 'pframe duo-soft round', box);
      Object.assign(pf.style, { left: O.x - 96 + 'px', top: O.y - 96 + 'px', width: '192px', height: '192px' });
      img = photo(pf, ch.photo);
    }
    return c => {
      br(E.out(prog(c, 0, 1)));
      rings.forEach((rg, j) => draw(rg, E.inOut(prog(c, 0.3 + j * 0.25, 1.2))));
      attr(spokes, { transform: `rotate(${(c * 3).toFixed(2)} ${O.x} ${O.y})` });
      op(spokes, prog(c, 1.0, 1));
      nodes.forEach((n, i) => {
        const a = n.a0 + c * n.sp;
        attr(n.e, { cx: (O.x + Math.cos(a) * n.rr).toFixed(1), cy: (O.y + Math.sin(a) * n.rr).toFixed(1) });
        op(n.e, prog(c, 1.2 + i * 0.08, 0.4));
      });
      if (pf) {
        const k = E.out(prog(c, 0.6, 1));
        op(pf, k);
        tf(img, `scale(${lerp(1.12, 1.02, k).toFixed(3)})`);
      }
    };
  };

  /* ======================================================================
   * Film assembly
   * ==================================================================== */
  const film = { duration: 60, markers: [], posterTime: 0, scenes: [], updaters: [], t: 0 };

  function build(data) {
    const story = data.story || {};
    const fm = story.film || {};
    const person = data.person || {};
    const chapters = (story.chapters || []).filter(Boolean);
    const n = chapters.length;
    const opening = fm.opening || {};
    const finale = fm.finale || {};
    const endc = fm.end || {};
    const OPEN = 5.0, CH = clamp(42 / Math.max(n, 1), 7, 10), FIN = 9.0, END = 4.6;

    document.title = [opening.title || story.title, person.name].filter(Boolean).join(' · ') || document.title;
    const scenesEl = $('scenes');
    let cursor = 0;
    const add = (name, len, make, opts = {}) => {
      const root = h('section', 'scene scene-' + name, scenesEl);
      const sc = { name, a: cursor, len, root, shown: false, first: cursor === 0, last: !!opts.last };
      sc.update = make(root, sc);
      film.scenes.push(sc);
      film.markers.push({ name, start: +cursor.toFixed(3), end: +(cursor + len).toFixed(3) });
      cursor += len;
      return sc;
    };

    /* ---- opening ---- */
    add('opening', OPEN, root => {
      const kick = h('p', 'op-kicker', root, opening.kicker || '');
      const title = h('h1', 'op-title', root);
      const tsp = splitChars(title, opening.title || story.title || '');
      const sub = h('p', 'op-sub', root, opening.sub || person.name || '');
      return lt => {
        const out = E.inOut(prog(lt, 3.95, 0.8));
        op(kick, E.out(prog(lt, 1.25, 0.8)) * (1 - out));
        tf(kick, `translateY(${(lerp(10, 0, E.out(prog(lt, 1.25, 0.8))) - out * 14).toFixed(2)}px)`);
        rise(tsp, lt, 1.65, 0.075, 1.0);
        op(title, 1 - out);
        tf(title, `translateY(${(-out * 18).toFixed(2)}px)`);
        const ks = E.out(prog(lt, 2.75, 1.0));
        op(sub, ks * (1 - out));
        tf(sub, `translateY(${((1 - ks) * 12 - out * 14).toFixed(2)}px)`);
      };
    });

    /* ---- chapters ---- */
    const S = [];
    chapters.forEach((ch, i) => {
      const sc = add('chapter-' + (i + 1), CH, root => {
        const bgNum = h('div', 'ch-num-bg', root, String(i + 1).padStart(2, '0'));
        const left = h('div', 'ch-left', root);
        const idx = h('div', 'ch-index', left);
        const num = h('span', 'ch-num', idx, String(i + 1).padStart(2, '0'));
        const rule = h('span', 'ch-rule', idx);
        const years = h('span', 'ch-years', idx, ch.years || '');
        const meta = h('div', 'ch-meta', left, [ch.place, ch.role].filter(Boolean).join('　/　'));
        const title = h('h2', 'ch-title', left);
        const tsp = splitChars(title, ch.title || '');
        const quote = h('p', 'ch-quote', left);
        const bar = h('span', 'q-bar', quote);
        const qsp = splitChars(quote, ch.quote || '', 'qc');
        const facts = h('ul', 'ch-facts', left);
        const gold = ch.visual === 'service';
        const chips = (ch.facts || []).map(f => h('li', 'chip' + (gold ? ' gold' : ''), facts, f));
        if (!ch.quote) quote.style.display = 'none';
        const vis = h('div', 'ch-visual', root);
        const vupd = (VISUALS[ch.visual] || VISUALS.generic)(vis, ch, data, i);
        const qStart = 1.55, qStep = Math.min(0.05, 1.6 / Math.max(qsp.length, 1));
        return lt => {
          const c = lt - 0.3;
          const exit = E.inOut(prog(lt, CH, X));
          const ki = E.out(prog(c, 0, 0.8));
          op(idx, ki);
          tf(idx, `translateX(${((1 - ki) * -16).toFixed(2)}px)`);
          tf(rule, `scaleX(${E.inOut(prog(c, 0.15, 0.9)).toFixed(3)})`);
          const km = E.out(prog(c, 0.3, 0.8));
          op(meta, km);
          tf(meta, `translateY(${((1 - km) * 10).toFixed(2)}px)`);
          rise(tsp, c, 0.45, 0.05, 0.9);
          tf(bar, `scaleY(${E.inOut(prog(c, qStart - 0.25, 0.7)).toFixed(3)})`);
          const qEnd = fadeChars(qsp, c, qStart, qStep, 0.45);
          chips.forEach((chip, j) => {
            const k = E.quint(prog(c, qEnd + 0.05 + j * 0.16, 0.8));
            op(chip, k);
            tf(chip, `translateY(${((1 - k) * 14).toFixed(2)}px)`);
          });
          tf(left, `translate(${(-lt * 1.6 - exit * 30).toFixed(2)}px,0)`);
          const kn = E.out(prog(c, 0, 2.2));
          op(bgNum, kn);
          tf(bgNum, `translate(${(lerp(-40, 0, kn) - lt * 3).toFixed(2)}px,0)`);
          tf(vis, `translate(${(lerp(24, 0, E.out(prog(c, 0, 1.2))) - lt * 1.2 + exit * 20).toFixed(2)}px,0)`);
          vupd(c);
        };
      });
      S.push(sc.a);
    });

    /* ---- finale ---- */
    const tickX = i => (n <= 1 ? 960 : 260 + i * (1400 / (n - 1)));
    const R = 214;
    let headline = (finale.headline && finale.headline.length ? finale.headline : (data.hero && data.hero.headline) || []).slice();
    if (!headline.some(l => /\[/.test(l))) {
      const hh = (data.hero && data.hero.headline) || [];
      if (hh.length && hh.map(stripMarks).join('|') === headline.join('|')) headline = hh.slice();
    }
    const finSc = add('finale', FIN, root => {
      const g = s('svg', { class: 'vis-svg', viewBox: `0 0 ${W} ${H}`, width: W, height: H }, root);
      g.style.width = W + 'px'; g.style.height = H + 'px';
      const outer = s('circle', { cx: C.x, cy: C.y, r: 300, class: 'ln ghost', transform: `rotate(-90 ${C.x} ${C.y})` }, g);
      let td = '';
      for (let i = 0; i < 72; i++) {
        const a = (i / 72) * Math.PI * 2, r1 = 300, r2 = i % 6 === 0 ? 312 : 306;
        td += `M${(C.x + Math.cos(a) * r1).toFixed(1)},${(C.y + Math.sin(a) * r1).toFixed(1)} L${(C.x + Math.cos(a) * r2).toFixed(1)},${(C.y + Math.sin(a) * r2).toFixed(1)} `;
      }
      const ticks = s('path', { d: td, class: 'ln thin faint' }, g);
      const orbit = s('circle', { cx: C.x, cy: C.y, r: R, class: 'ln faint', 'stroke-dasharray': '2 9' }, g);
      const ring = s('circle', { cx: C.x, cy: C.y, r: 146, class: 'ln', transform: `rotate(-90 ${C.x} ${C.y})` }, g);
      const threads = chapters.map(() => s('path', { d: '', class: 'ln thin' }, g));
      const nodes = chapters.map(() => s('circle', { r: 5.5, class: 'dm' }, g));
      const labels = chapters.map(ch => s('text', { class: 'yr yr-halo', 'text-anchor': 'middle', 'dominant-baseline': 'middle' }, g));
      labels.forEach((l, i) => { l.textContent = chapters[i].years || ''; });
      const av = h('div', 'avatar', root);
      const avImg = person.avatar ? photo(av, person.avatar) : null;
      const q = h('p', 'fin-q', root);
      const qsp = splitChars(q, finale.question || '');
      const st = h('p', 'fin-s', root);
      const ssp = splitChars(st, finale.statement || '');
      const hl = h('div', 'fin-h', root);
      const lines = headline.map(line => {
        const el = h('span', 'fin-line', hl);
        const spans = [], accs = [];
        parseMarked(line).forEach(seg => {
          const host = seg.acc ? h('span', 'acc', el) : el;
          if (seg.acc) accs.push(host);
          spans.push(...splitChars(host, seg.t));
        });
        return { el, spans, accs };
      });
      const angle = (i, lt) => (-90 + (i * 360) / Math.max(n, 1) + lt * 3.2) * Math.PI / 180;
      return lt => {
        draw(outer, E.inOut(prog(lt, 0.8, 2.0)));
        op(ticks, E.out(prog(lt, 1.6, 1.2)) * 0.9);
        attr(orbit, { transform: `rotate(${(lt * 6).toFixed(2)} ${C.x} ${C.y})` });
        op(orbit, E.out(prog(lt, 1.2, 1.0)));
        draw(ring, E.inOut(prog(lt, 1.3, 1.3)));
        chapters.forEach((ch, i) => {
          const a = angle(i, lt);
          const tx = C.x + Math.cos(a) * R, ty = C.y + Math.sin(a) * R;
          const sx = tickX(i), sy = Y;
          threads[i].setAttribute('d', `M${sx},${sy} C${sx},${(sy - 260).toFixed(1)} ${(tx + (sx - C.x) * 0.35).toFixed(1)},${(ty + 120).toFixed(1)} ${tx.toFixed(1)},${ty.toFixed(1)}`);
          const k = E.inOut(prog(lt, 0.2 + i * 0.08, 1.5));
          draw(threads[i], k);
          op(threads[i], k > 0 ? 1 - 0.88 * E.inOut(prog(lt, 1.5 + i * 0.08, 0.9)) : 0);
          const len = threads[i].getTotalLength();
          const p = threads[i].getPointAtLength(k * len);
          attr(nodes[i], { cx: p.x.toFixed(1), cy: p.y.toFixed(1) });
          op(nodes[i], prog(lt, 0.2, 0.3));
          const rl = R + 40 + 52 * Math.abs(Math.cos(a));
          attr(labels[i], { x: (C.x + Math.cos(a) * rl).toFixed(1), y: (C.y + Math.sin(a) * rl).toFixed(1) });
          op(labels[i], E.out(prog(lt, 2.2 + i * 0.1, 0.7)) * 0.9);
        });
        const ka = E.quint(prog(lt, 1.1, 1.2));
        av.style.clipPath = `circle(${(ka * 50).toFixed(2)}% at 50% 50%)`;
        op(av, ka > 0 ? 1 : 0);
        if (avImg) tf(avImg, `scale(${lerp(1.18, 1.0, E.out(prog(lt, 1.1, 3))).toFixed(4)})`);
        // texts
        const qsOut = E.inOut(prog(lt, 5.9, 0.6));
        rise(qsp, lt, 2.4, 0.03, 0.8, 0.3);
        op(q, 1 - qsOut);
        const sEnd = rise(ssp, lt, 2.95, 0.045, 0.9, 0.3);
        op(st, 1 - qsOut);
        tf(q, `translateY(${(-qsOut * 16).toFixed(2)}px)`);
        tf(st, `translateY(${(-qsOut * 16).toFixed(2)}px)`);
        let t0 = 6.25;
        lines.forEach((ln, li) => {
          const end = rise(ln.spans, lt, t0, 0.06, 1.0, 0.36);
          ln.accs.forEach(a => { a.style.backgroundSize = `${(E.inOut(prog(lt, end - 0.2, 0.7)) * 100).toFixed(1)}% 3px`; });
          t0 += 0.42;
        });
        void sEnd;
      };
    });
    const F = finSc.a;

    /* ---- end card ---- */
    const endSc = add('end', END, root => {
      const name = h('p', 'end-name', root);
      const nsp = splitChars(name, endc.name || person.name || '');
      const rule = h('div', 'end-rule', root);
      const line = h('p', 'end-line', root, endc.line || '');
      const url = h('p', 'end-url', root, endc.url || '');
      return lt => {
        rise(nsp, lt, 0.35, 0.09, 1.1, 0.3);
        tf(rule, `scaleX(${E.inOut(prog(lt, 0.9, 1.0)).toFixed(3)})`);
        const k1 = E.out(prog(lt, 1.25, 0.9)), k2 = E.out(prog(lt, 1.55, 0.9));
        op(line, k1); tf(line, `translateY(${((1 - k1) * 10).toFixed(2)}px)`);
        op(url, k2); tf(url, `translateY(${((1 - k2) * 10).toFixed(2)}px)`);
      };
    }, { last: true });
    const EN = endSc.a;

    film.duration = +cursor.toFixed(3);
    film.posterTime = +(F + 8.4).toFixed(2);

    /* ---- timeline thread (persistent) ---- */
    const th = $('thread');
    const base = s('line', { x1: X0, y1: Y, x2: X1, y2: Y, class: 'th-base' }, th);
    const progLn = s('line', { x1: X0, y1: Y, x2: X0, y2: Y, class: 'th-prog' }, th);
    const ends = [X0, X1].map(x => s('line', { x1: x, y1: Y - 6, x2: x, y2: Y + 6, class: 'th-base' }, th));
    const tks = chapters.map((ch, i) => {
      const x = tickX(i);
      const gq = s('g', {}, th);
      const c = s('circle', { cx: x, cy: Y, r: 5, class: 'th-tick' }, gq);
      const lb = s('text', { x, y: Y + 38, class: 'yr', 'text-anchor': 'middle' }, gq);
      lb.textContent = ch.years || '';
      return { gq, c, lb, x };
    });
    const pulses = [0, 1].map(() => s('circle', { cx: 960, cy: 330, r: 0, class: 'th-ring' }, th));
    const halo = s('circle', { cx: 0, cy: 0, r: 16, class: 'th-halo' }, th);
    const dot = s('circle', { cx: 0, cy: 0, r: 7, class: 'th-dot' }, th);
    const P0 = { x: 960, y: 330 }, P1 = { x: 900, y: 760 }, P2 = { x: 420, y: Y }, P3 = { x: X0, y: Y };
    const lastS = n ? S[n - 1] : OPEN;
    function dotState(t) {
      if (t < 3.9) return { x: P0.x, y: P0.y, r: 7 * clamp(E.back(prog(t, 0.6, 0.55)), 0, 1.3), a: prog(t, 0.6, 0.2) };
      if (t < OPEN || !n) {
        if (!n && t >= OPEN) return { x: X0, y: Y, r: 7, a: 1 - prog(t, F, 0.5) };
        const p = cubic(P0, P1, P2, P3, E.inOut(prog(t, 3.9, 1.1)));
        return { x: p.x, y: p.y, r: 7, a: 1 };
      }
      if (t < F) {
        let k = 0;
        while (k + 1 < n && t >= S[k + 1]) k++;
        const from = k === 0 ? X0 : tickX(k - 1);
        const x = lerp(from, tickX(k), E.inOut(prog(t, S[k] + 0.3, 1.2)));
        return { x, y: Y, r: 7, a: 1 };
      }
      if (t < EN) {
        const sx = tickX(n - 1);
        const p = cubic({ x: sx, y: Y }, { x: sx, y: Y - 300 }, { x: C.x + 80, y: C.y + 260 }, C, E.inOut(prog(t, F + 0.35, 1.5)));
        return { x: p.x, y: p.y, r: 7 * (1 - prog(t, F + 1.6, 0.4)), a: 1 - prog(t, F + 1.6, 0.4) };
      }
      return { x: 960, y: 334, r: 6 * E.back(prog(t, EN + 0.25, 0.5)), a: prog(t, EN + 0.25, 0.3) };
    }
    film.updaters.push(t => {
      const kb = E.inOut(prog(t, 4.3, 1.5));
      const fb = 1 - E.inOut(prog(t, F + 0.5, 1.3));
      draw(base, kb);
      op(base, kb > 0 ? fb : 0);
      ends.forEach((e, i) => op(e, prog(kb, i ? 0.97 : 0, 0.03) * fb));
      const d = dotState(t);
      attr(dot, { cx: d.x.toFixed(2), cy: d.y.toFixed(2), r: Math.max(0, d.r).toFixed(2) });
      op(dot, d.a);
      attr(halo, { cx: d.x.toFixed(2), cy: d.y.toFixed(2), r: (15 + 4 * Math.sin(t * 2.6)).toFixed(2) });
      op(halo, d.a * 0.16 * clamp(d.r / 7));
      const onThread = n && t >= OPEN && t < EN;
      attr(progLn, { x2: (onThread ? (t < F ? d.x : tickX(n - 1)) : X0).toFixed(2) });
      op(progLn, onThread ? fb : 0);
      pulses.forEach((p, j) => {
        const k = prog(t, 0.95 + j * 0.75, 2.0);
        attr(p, { r: (8 + 150 * E.out(k)).toFixed(2) });
        op(p, k > 0 && k < 1 ? 0.5 * (1 - k) : 0);
      });
      tks.forEach((tk, i) => {
        const pass = 4.3 + 1.5 * ((tk.x - X0) / (X1 - X0));
        const vis = E.out(prog(t, pass, 0.45)) * (1 - E.inOut(prog(t, F + 0.15, 0.7)));
        op(tk.gq, vis);
        const lit = n ? prog(t, S[i] + 1.25, 0.35) : 0;
        const nextLit = i + 1 < n ? prog(t, S[i + 1] + 1.25, 0.35) : 0;
        const cur = clamp(lit - nextLit);
        tk.c.setAttribute('class', 'th-tick');
        attr(tk.c, { r: (5 + 2.5 * cur).toFixed(2) });
        tk.c.style.fill = mixRGB([10, 17, 19], MINT, lit);
        tk.lb.style.fill = mixRGB(MUTED, MINT, cur);
        op(tk.lb, 0.55 + 0.45 * Math.max(cur, lit * 0.4));
      });
    });

    /* ---- chrome ---- */
    const chrome = $('chrome');
    const brand = h('div', 'chrome-brand', chrome, person.brand_note || person.name || '');
    const counts = chapters.map((ch, i) => {
      const e = h('div', 'chrome-count', chrome);
      const b = h('b', '', e, String(i + 1).padStart(2, '0'));
      e.appendChild(document.createTextNode(` / ${String(n).padStart(2, '0')}　${String(ch.key || ch.visual || '').toUpperCase()}`));
      void b;
      return e;
    });
    film.updaters.push(t => {
      op(brand, E.out(prog(t, 1.0, 1.2)) * (1 - 0.6 * prog(t, F, 1)));
      counts.forEach((e, i) => {
        const a = S[i], b = i + 1 < n ? S[i + 1] : F;
        op(e, E.out(prog(t, a + 0.4, 0.6)) * (1 - prog(t, b, 0.4)));
      });
    });

    /* ---- grid + grain ---- */
    const grid = $('grid'), grain = $('grain');
    if (GRAIN) grain.style.backgroundImage = `url(${makeGrain()})`; else grain.style.display = 'none';
    film.updaters.push(t => {
      op(grid, E.out(prog(t, 0, 1.8)) * (1 - 0.35 * E.inOut(prog(t, F + 0.5, 2))));
      grid.style.backgroundPosition = `${(20 - t * 2.2).toFixed(2)}px ${(20 - t * 0.8).toFixed(2)}px`;
      if (GRAIN) {
        const f = Math.floor(t * 12), r = rng(f * 7919 + 13);
        grain.style.backgroundPosition = `${Math.floor(r() * 256)}px ${Math.floor(r() * 256)}px`;
      }
    });

    buildTranscript(data, chapters, opening, finale, endc, headline);
  }

  function makeGrain() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d');
    const id = x.createImageData(256, 256), r = rng(4242);
    for (let i = 0; i < id.data.length; i += 4) {
      const v = r() < 0.5 ? 0 : 255;
      id.data[i] = id.data[i + 1] = id.data[i + 2] = v;
      id.data[i + 3] = Math.floor(r() * r() * 34);
    }
    x.putImageData(id, 0, 0);
    return c.toDataURL('image/png');
  }

  function buildTranscript(data, chapters, opening, finale, endc, headline) {
    const tr = $('transcript');
    h('h1', '', tr, opening.title || (data.story && data.story.title) || '');
    if (opening.sub) h('p', 't-sub', tr, opening.sub);
    const ol = h('ol', '', tr);
    chapters.forEach(ch => {
      const li = h('li', '', ol);
      h('p', 't-meta', li, [ch.years, ch.place, ch.role].filter(Boolean).join(' · '));
      h('h2', '', li, ch.title || '');
      if (ch.quote) h('blockquote', '', li, ch.quote);
      if (ch.facts && ch.facts.length) h('p', 't-facts', li, ch.facts.join(' ／ '));
    });
    const fin = [finale.question, finale.statement].filter(Boolean).join('');
    if (fin) h('p', 't-final', tr, fin);
    if (headline.length) h('p', 't-final', tr, headline.map(stripMarks).join(''));
    if (endc.name || endc.line) h('p', 't-meta', tr, [endc.name, endc.line, endc.url].filter(Boolean).join(' · '));
    const act = h('div', 't-actions', tr);
    const playBtn = h('button', '', act, '仍然播放影片');
    playBtn.type = 'button';
    playBtn.addEventListener('click', () => { document.documentElement.classList.remove('rm'); play(); });
    const back = h('a', '', act, '返回个人志');
    back.href = '/';
  }

  /* ---------- render(t) ---------- */
  function render(t) {
    t = clamp(t, 0, film.duration);
    film.t = t;
    for (const sc of film.scenes) {
      const a = sc.a, b = sc.last ? a + sc.len : a + sc.len + X;
      const on = t >= a && t <= b;
      if (!on) {
        if (sc.shown) { sc.root.style.display = 'none'; sc.shown = false; }
        continue;
      }
      if (!sc.shown) { sc.root.style.display = 'block'; sc.shown = true; }
      const fin = sc.first ? 1 : E.sine(prog(t, a, X));
      const fout = sc.last ? 1 : 1 - E.sine(prog(t, a + sc.len, X));
      op(sc.root, fin * fout);
      sc.update(t - a, t);
    }
    for (const u of film.updaters) u(t);
  }

  /* ---------- playback ---------- */
  let playing = false, raf = 0, wallBase = 0;
  const html = document.documentElement;
  function frame(now) {
    if (!playing) return;
    let t = (now - wallBase) / 1000;
    if (t >= film.duration) { t = film.duration; render(t); pause(); updateUI(); return; }
    render(t);
    updateUI();
    raf = requestAnimationFrame(frame);
  }
  function play() {
    if (playing) return;
    if (film.t >= film.duration - 0.05) film.t = 0;
    playing = true;
    wallBase = performance.now() - film.t * 1000;
    html.classList.add('is-playing');
    raf = requestAnimationFrame(frame);
    updateUI();
  }
  function pause() {
    playing = false;
    cancelAnimationFrame(raf);
    html.classList.remove('is-playing');
    updateUI();
  }
  function seek(t) {
    render(+t || 0);
    if (playing) wallBase = performance.now() - film.t * 1000;
    updateUI();
    return film.t;
  }
  const fmt = v => `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}`;
  let lastUI = '';
  function updateUI() {
    if (RENDER) return;
    const scrub = $('scrub'), time = $('time'), btn = $('btn-play');
    const key = `${Math.round(film.t * 10)}|${playing}`;
    if (key === lastUI) return;
    lastUI = key;
    scrub.value = String(Math.round((film.t / film.duration) * 1000));
    time.textContent = `${fmt(film.t)} / ${fmt(film.duration)}`;
    btn.setAttribute('aria-label', playing ? '暂停' : '播放');
  }

  function setupControls() {
    const scrub = $('scrub');
    $('btn-play').addEventListener('click', () => (playing ? pause() : play()));
    $('btn-replay').addEventListener('click', () => { seek(0); play(); });
    let resume = false;
    scrub.addEventListener('pointerdown', () => { resume = playing; pause(); });
    scrub.addEventListener('input', () => seek((scrub.value / 1000) * film.duration));
    scrub.addEventListener('change', () => { if (resume) play(); resume = false; });
    $('stage').addEventListener('click', () => (playing ? pause() : play()));
    addEventListener('keydown', e => {
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'BUTTON' || tag === 'A') return;          // native activation
      if (tag === 'INPUT' && e.key !== ' ') return;         // range handles arrows itself
      if (e.key === ' ' || e.key === 'k') { e.preventDefault(); playing ? pause() : play(); }
      else if (e.key === 'ArrowRight') { seek(film.t + 5); }
      else if (e.key === 'ArrowLeft') { seek(film.t - 5); }
      else if (e.key === 'Home') { seek(0); }
    });
    let idleTimer = 0;
    const wake = () => {
      html.classList.remove('idle');
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => { if (playing) html.classList.add('idle'); }, 2600);
    };
    ['pointermove', 'pointerdown', 'keydown', 'focusin'].forEach(ev => addEventListener(ev, wake, { passive: true }));
    wake();
  }

  function fit() {
    const sc = Math.min(innerWidth / W, innerHeight / H);
    $('stage').style.transform = `translate(-50%,-50%) scale(${sc})`;
  }

  async function fontsReady(text) {
    if (!document.fonts) return;
    try {
      await Promise.all([
        document.fonts.load(`600 94px "JZ Serif"`, text),
        document.fonts.load(`400 38px "JZ Serif"`, text),
      ]);
    } catch (e) { /* fall back to system serif */ }
    try { await document.fonts.ready; } catch (e) { /* ignore */ }
  }

  async function init() {
    if (RENDER) html.classList.add('render');
    fit();
    addEventListener('resize', fit);
    const res = await fetch('/story/story.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('story.json ' + res.status);
    const data = await res.json();
    build(data);
    const allText = JSON.stringify(data.story || {}) + JSON.stringify(data.hero || {}) + (data.person && data.person.name || '');
    await Promise.all([fontsReady(allText.slice(0, 20000)), Promise.all(imgJobs)]);
    window.storyFilm.duration = film.duration;
    window.storyFilm.markers = film.markers;
    window.storyFilm.posterTime = film.posterTime;
    html.classList.add('is-ready');
    if (RENDER) { render(0); return; }
    setupControls();
    if (REDUCED) {
      html.classList.add('rm');
      render(Math.min(3.6, film.duration));
      updateUI();
      return;
    }
    render(0);
    updateUI();
    play();
  }

  const ready = init().catch(err => {
    const l = $('loading');
    if (l) l.textContent = '影片载入失败';
    console.error(err);
    throw err;
  });
  window.storyFilm = {
    duration: film.duration, markers: film.markers, posterTime: 0,
    seek, play, pause, ready,
    get time() { return film.t; },
  };
})();
