/* Liquid Glass UI runtime for 黄京竺 · 个人志
 * Inspired by Apple Liquid Glass & liquidglass.onemorethink.dev (MIT):
 *  1. Analytic damped springs (out-of-phase X/Y liquid wobble, 0% CPU/GPU when settled).
 *  2. Procedural Snell-bevel normal maps powering SVG <feDisplacementMap> live DOM refraction.
 *  3. Shared single WebGL2 SDF shader (roundRect + smooth-min melt() droplet + bevel Fresnel
 *     specular + internal caustic + press glow) copied to 2D <canvas>, with graceful CSS fallback.
 *  4. Traveling GlassLens for segmented controls (nav + project filters) with click & drag-scrub.
 */
(() => {
  'use strict';

  const reduceMotionQuery = matchMedia('(prefers-reduced-motion: reduce)');
  let reduceMotion = reduceMotionQuery.matches;
  reduceMotionQuery.addEventListener('change', e => { reduceMotion = e.matches; });

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- 1. Analytic Damped Spring Scheduler (free at rest) ---------- */
  const HOVER_X = { omega: 17, zeta: 0.42 };
  const HOVER_Y = { omega: 12, zeta: 0.34 };
  const PRESS = { omega: 18, zeta: 0.58 };
  const TRAVEL = { omega: 20, zeta: 0.72 };

  function makeSpring(x = 0) {
    return { x, v: 0, to: x, omega: 17, zeta: 0.6 };
  }

  function stepSpring(s, dt) {
    if (reduceMotion) {
      const moved = s.x !== s.to || s.v !== 0;
      s.x = s.to; s.v = 0;
      return false && moved;
    }
    const target = s.to, omega = s.omega, zeta = s.zeta;
    const d = s.x - target;
    if (zeta > 0.9995) {
      const b = s.v + omega * d;
      const e = Math.exp(-omega * dt);
      s.x = target + (d + b * dt) * e;
      s.v = (s.v - omega * b * dt) * e;
    } else {
      const wd = omega * Math.sqrt(1 - zeta * zeta);
      const b = (s.v + zeta * omega * d) / wd;
      const e = Math.exp(-zeta * omega * dt);
      const c = Math.cos(wd * dt), sn = Math.sin(wd * dt);
      const x = (d * c + b * sn) * e;
      s.x = target + x;
      s.v = e * wd * (b * c - d * sn) - zeta * omega * x;
    }
    const settled = Math.abs(s.x - target) < 4e-4 * Math.max(1, Math.abs(target)) && Math.abs(s.v) < 0.004;
    if (settled) { s.x = target; s.v = 0; }
    return !settled;
  }

  const jobs = new Set();
  let rafId = 0, lastT = 0;
  function tick(now) {
    const dt = Math.min(0.034, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    for (const job of jobs) {
      if (!job(dt)) jobs.delete(job);
    }
    if (jobs.size > 0) rafId = requestAnimationFrame(tick);
    else rafId = 0;
  }
  function wake(job) {
    jobs.add(job);
    if (!rafId) {
      lastT = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  }

  /* ---------- 2. Procedural Bevel Displacement Maps for Live DOM Refraction ---------- */
  function buildBevelMap(w, h, radius, bevelPx) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(w, h);
    const data = img.data;
    const hw = w / 2, hh = h / 2;
    const r = Math.min(radius, hw, hh);
    for (let y = 0; y < h; y++) {
      const py = y + 0.5 - hh;
      for (let x = 0; x < w; x++) {
        const px = x + 0.5 - hw;
        const qx = Math.abs(px) - (hw - r);
        const qy = Math.abs(py) - (hh - r);
        const outX = Math.max(qx, 0), outY = Math.max(qy, 0);
        const dist = Math.hypot(outX, outY) + Math.min(Math.max(qx, qy), 0) - r;
        let nx = 0, ny = 0;
        if (dist < 0 && -dist < bevelPx) {
          // Smooth gradient direction toward exterior rim
          let gx = 0, gy = 0;
          if (outX > 0 || outY > 0) {
            const len = Math.hypot(outX, outY) || 1;
            gx = (px < 0 ? -1 : 1) * (outX / len);
            gy = (py < 0 ? -1 : 1) * (outY / len);
          } else if (qx > qy) {
            gx = px < 0 ? -1 : 1;
          } else {
            gy = py < 0 ? -1 : 1;
          }
          const t = clamp(-dist / bevelPx);
          // Bezel optical pull curve: strongest at rim, zero inside flat face
          const pull = 1 - Math.sqrt((2 - t) * t);
          nx = -gx * pull;
          ny = -gy * pull;
        }
        const idx = (y * w + x) * 4;
        data[idx] = Math.round(clamp((nx * 0.5 + 0.5) * 255, 0, 255));
        data[idx + 1] = Math.round(clamp((ny * 0.5 + 0.5) * 255, 0, 255));
        data[idx + 2] = 128;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c.toDataURL('image/png');
  }

  function installSvgRefractionFilters() {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'lg-svg-defs');
    svg.setAttribute('aria-hidden', 'true');
    const defs = document.createElementNS(NS, 'defs');
    const specs = [
      { id: 'lg-bar-refract', w: 360, h: 64, r: 32, bevel: 18, scale: 18 },
      { id: 'lg-pill-refract', w: 180, h: 52, r: 26, bevel: 15, scale: 15 },
      { id: 'lg-lens-refract', w: 128, h: 128, r: 64, bevel: 28, scale: 22 },
    ];
    for (const sp of specs) {
      const url = buildBevelMap(sp.w, sp.h, sp.r, sp.bevel);
      const f = document.createElementNS(NS, 'filter');
      f.setAttribute('id', sp.id);
      f.setAttribute('x', '0%'); f.setAttribute('y', '0%');
      f.setAttribute('width', '100%'); f.setAttribute('height', '100%');
      f.setAttribute('color-interpolation-filters', 'sRGB');

      const feImg = document.createElementNS(NS, 'feImage');
      feImg.setAttribute('href', url);
      feImg.setAttribute('x', '0'); feImg.setAttribute('y', '0');
      feImg.setAttribute('width', '100%'); feImg.setAttribute('height', '100%');
      feImg.setAttribute('preserveAspectRatio', 'none');
      feImg.setAttribute('result', 'map');

      // Subtle chromatic dispersion: R bends slightly more than B
      const dispR = document.createElementNS(NS, 'feDisplacementMap');
      dispR.setAttribute('in', 'SourceGraphic'); dispR.setAttribute('in2', 'map');
      dispR.setAttribute('scale', String(sp.scale * 1.14));
      dispR.setAttribute('xChannelSelector', 'R'); dispR.setAttribute('yChannelSelector', 'G');
      dispR.setAttribute('result', 'rRaw');

      const matR = document.createElementNS(NS, 'feColorMatrix');
      matR.setAttribute('in', 'rRaw'); matR.setAttribute('type', 'matrix');
      matR.setAttribute('values', '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0');
      matR.setAttribute('result', 'rOnly');

      const dispGB = document.createElementNS(NS, 'feDisplacementMap');
      dispGB.setAttribute('in', 'SourceGraphic'); dispGB.setAttribute('in2', 'map');
      dispGB.setAttribute('scale', String(sp.scale * 0.92));
      dispGB.setAttribute('xChannelSelector', 'R'); dispGB.setAttribute('yChannelSelector', 'G');
      dispGB.setAttribute('result', 'gbRaw');

      const matGB = document.createElementNS(NS, 'feColorMatrix');
      matGB.setAttribute('in', 'gbRaw'); matGB.setAttribute('type', 'matrix');
      matGB.setAttribute('values', '0 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0');
      matGB.setAttribute('result', 'gbOnly');

      const blend = document.createElementNS(NS, 'feBlend');
      blend.setAttribute('in', 'rOnly'); blend.setAttribute('in2', 'gbOnly');
      blend.setAttribute('mode', 'screen');

      f.append(feImg, dispR, matR, dispGB, matGB, blend);
      defs.appendChild(f);
    }
    svg.appendChild(defs);
    document.body.appendChild(svg);
  }

  /* ---------- 3. Shared Single-Context WebGL2 Metaball Glass Renderer ---------- */
  const VERT = `#version 300 es
  in vec2 a;
  void main() { gl_Position = vec4(a, 0.0, 1.0); }`;

  const FRAG = `#version 300 es
  precision highp float;
  uniform vec2 uSize, uBodyCenter, uBodyHalf, uLightDir, uGlowPos;
  uniform vec3 uDrop; // x, radius, bridge softness k
  uniform vec3 uTint, uAccent;
  uniform float uRadius, uBevel, uHover, uPress, uDpr;
  out vec4 outColor;

  float roundRect(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }
  float melt(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (a - b) / max(k, 1e-3), 0.0, 1.0);
    return mix(a, b, h) - k * h * (1.0 - h);
  }
  float sdf(vec2 p) {
    float body = roundRect(p - uBodyCenter, uBodyHalf, uRadius);
    if (uDrop.y <= 0.0) return body;
    float drop = length(p - vec2(uDrop.x, uBodyCenter.y)) - uDrop.y;
    return melt(drop, body, uDrop.z);
  }
  float heightField(vec2 p) {
    float t = pow(clamp(-sdf(p) / max(uBevel, 1.0), 0.0, 1.0), 0.72);
    return sqrt(max(0.0, 1.0 - (1.0 - t) * (1.0 - t)));
  }
  void main() {
    vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
    float d = sdf(px);
    // Soft ambient + tight contact shadow outside the glass
    float shD = sdf(px - vec2(0.0, 7.0 * uDpr));
    float sh = (1.0 - smoothstep(-4.0 * uDpr, 22.0 * uDpr, shD)) * 0.34;
    float aa = max(fwidth(d), 0.75);
    float mask = 1.0 - smoothstep(-aa, aa, d);

    if (mask <= 0.001) {
      outColor = vec4(0.0, 0.0, 0.0, sh);
      return;
    }

    // 3D bevel surface normal
    float e = 1.2 * uDpr;
    float h = heightField(px);
    vec2 grad = vec2(heightField(px + vec2(e, 0.0)) - h, heightField(px + vec2(0.0, e)) - h) / e;
    vec3 normal = normalize(vec3(-grad * 26.0, 1.0));
    float edge = 1.0 - h;

    // Tinted liquid mint glass face with subtle refraction gradient & internal depth
    vec2 uv = (px - uBodyCenter) / max(uBodyHalf, vec2(1.0));
    vec2 bentUv = uv + normal.xy * (0.28 + 0.16 * uHover);
    vec3 base = mix(uTint * 0.94, uTint * 1.08, clamp(0.5 - bentUv.y * 0.45, 0.0, 1.0));
    // Subtle warm gold dispersion on the lower-right caustic side
    float disp = clamp(dot(normal.xy, -uLightDir), 0.0, 1.0) * edge;
    base = mix(base, uAccent, disp * 0.28);

    // Top reflection + pointer-driven Fresnel rim specular + opposite internal caustic
    float topRefl = pow(clamp(-normal.y, 0.0, 1.0), 2.2) * 0.36;
    float dirSpec = pow(clamp(dot(normal.xy, uLightDir), 0.0, 1.0), 2.6) * edge * (0.55 + 0.35 * uHover);
    float caustic = pow(clamp(dot(normal.xy, -uLightDir), 0.0, 1.0), 3.0) * edge * 0.26;
    float rimLine = smoothstep(2.2 * uDpr, 0.0, abs(d + 0.7 * uDpr)) * (0.42 + 0.38 * clamp(dot(normal.xy, uLightDir) * 0.5 + 0.5, 0.0, 1.0));

    // Press radial light wave running across the merged body
    float gd = length(px - uGlowPos) / max(uBodyHalf.x * 1.35, 1.0);
    float pressGlow = uPress * 0.18 * exp(-gd * gd * 2.4);

    vec3 col = base + vec3(1.0) * (topRefl + dirSpec + rimLine * 0.65 + pressGlow) + uAccent * caustic;
    // Inner shading right inside the bevel lip for crisp glass thickness
    col *= 1.0 - edge * (1.0 - edge) * 0.16;

    // Composite glass over external drop shadow
    float outA = mask + sh * (1.0 - mask);
    vec3 outRgb = (col * mask) / max(outA, 1e-4);
    outColor = vec4(clamp(outRgb, 0.0, 1.0), outA);
  }`;

  function createSharedGl() {
    const glCanvas = document.createElement('canvas');
    const gl = glCanvas.getContext('webgl2', { alpha: true, premultipliedAlpha: false, antialias: false });
    if (!gl) return null;
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const locA = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(locA);
    gl.vertexAttribPointer(locA, 2, gl.FLOAT, false, 0, 0);
    const U = {};
    ['uSize', 'uBodyCenter', 'uBodyHalf', 'uLightDir', 'uGlowPos', 'uDrop', 'uTint', 'uAccent',
      'uRadius', 'uBevel', 'uHover', 'uPress', 'uDpr'].forEach(n => { U[n] = gl.getUniformLocation(prog, n); });
    return { glCanvas, gl, U };
  }

  function mountActionButtons() {
    const buttons = document.querySelectorAll('.lg-action');
    if (!buttons.length) return;
    const engine = createSharedGl();
    if (!engine) return;
    const { glCanvas, gl, U } = engine;

    buttons.forEach(btn => {
      const bodyEl = btn.querySelector('.lg-action-body');
      const dropEl = btn.querySelector('.lg-action-drop');
      if (!bodyEl || !dropEl) return;

      const pad = 18;
      btn.setAttribute('data-lg', 'merge');
      btn.style.setProperty('--lg-pad', `-${pad}px`);
      const canvas = document.createElement('canvas');
      canvas.className = 'lg-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      const ctx2d = canvas.getContext('2d');
      btn.prepend(canvas);

      const sHover = makeSpring(0); sHover.omega = 15; sHover.zeta = 0.52;
      const sMerge = makeSpring(0); sMerge.omega = 17; sMerge.zeta = 0.56;
      const sSx = makeSpring(1); sSx.omega = HOVER_X.omega; sSx.zeta = HOVER_X.zeta;
      const sSy = makeSpring(1); sSy.omega = HOVER_Y.omega; sSy.zeta = HOVER_Y.zeta;
      let lightX = -0.5, lightY = -0.8, glowX = 0.5, glowY = 0.5, visible = true;

      function drawSurface() {
        if (!visible || gl.isContextLost()) return;
        const rect = btn.getBoundingClientRect();
        if (rect.width < 4 || rect.height < 4) return;
        const bRect = bodyEl.getBoundingClientRect();
        const dRect = dropEl.getBoundingClientRect();
        const dpr = Math.min(devicePixelRatio || 1, 2);
        const W = Math.round((rect.width + pad * 2) * dpr);
        const H = Math.round((rect.height + pad * 2) * dpr);
        if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
        if (glCanvas.width < W || glCanvas.height < H) {
          glCanvas.width = Math.max(glCanvas.width, W);
          glCanvas.height = Math.max(glCanvas.height, H);
        }

        const merge = clamp(sMerge.x, 0, 1.2);
        const hov = clamp(sHover.x, 0, 1.25);

        // Body & droplet geometry in canvas pixel space
        const bx = ((bRect.left - rect.left) + pad + bRect.width / 2) * dpr;
        const by = ((bRect.top - rect.top) + pad + bRect.height / 2) * dpr;
        const bhx = (bRect.width / 2 + merge * dRect.width * 0.28) * dpr;
        const bhy = (bRect.height / 2) * dpr;

        const restDx = ((dRect.left - rect.left) + pad + dRect.width / 2) * dpr;
        const mergedDx = bx + bhx - bhy;
        const dx = lerp(restDx - hov * 3.5 * dpr, mergedDx, clamp(merge));
        const dr = (dRect.width / 2) * (1 - clamp(merge) * 0.22) * dpr;
        // Bridge softness k: liquid neck on hover, smooth capsule fusion on merge without vertical bulge
        const bridgeK = (2.5 + hov * 11.5 * (1 - clamp(merge) * 0.65) + clamp(merge) * 9.0) * dpr;

        // Move the play icon along with the liquid droplet
        const iconShift = (dx / dpr) - ((dRect.left - rect.left) + pad + dRect.width / 2);
        dropEl.style.transform = `translate3d(${iconShift.toFixed(2)}px,0,0) scale(${(1 - clamp(merge) * 0.06).toFixed(3)})`;

        gl.viewport(0, 0, W, H);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);

        const lLen = Math.hypot(lightX, lightY) || 1;
        gl.uniform2f(U.uSize, W, H);
        gl.uniform2f(U.uBodyCenter, bx + merge * 5 * dpr, by);
        gl.uniform2f(U.uBodyHalf, bhx, bhy);
        gl.uniform2f(U.uLightDir, lightX / lLen, lightY / lLen);
        gl.uniform2f(U.uGlowPos, glowX * W, glowY * H);
        gl.uniform3f(U.uDrop, dx, dr, bridgeK);
        gl.uniform3f(U.uTint, 0.624, 0.941, 0.784);   // --mint #9ff0c8
        gl.uniform3f(U.uAccent, 0.886, 0.722, 0.478); // --gold #e2b87a
        gl.uniform1f(U.uRadius, bhy);
        gl.uniform1f(U.uBevel, Math.min(bhy * 0.72, 18 * dpr));
        gl.uniform1f(U.uHover, hov);
        gl.uniform1f(U.uPress, clamp(merge));
        gl.uniform1f(U.uDpr, dpr);

        gl.drawArrays(gl.TRIANGLES, 0, 3);
        ctx2d.clearRect(0, 0, W, H);
        // WebGL canvas origin is bottom-left when drawn via drawImage if dimensions differ: draw exact top-left slice
        ctx2d.drawImage(glCanvas, 0, glCanvas.height - H, W, H, 0, 0, W, H);
        btn.classList.add('lg-gl-ready');
      }

      const step = dt => {
        let active = false;
        if (stepSpring(sHover, dt)) active = true;
        if (stepSpring(sMerge, dt)) active = true;
        if (stepSpring(sSx, dt)) active = true;
        if (stepSpring(sSy, dt)) active = true;
        btn.style.setProperty('--lg-sx', sSx.x.toFixed(4));
        btn.style.setProperty('--lg-sy', sSy.x.toFixed(4));
        drawSurface();
        return active;
      };

      btn.addEventListener('pointerenter', () => {
        sHover.to = 1;
        sSx.to = 1.03; sSy.to = 1.035;
        wake(step);
      });
      btn.addEventListener('pointermove', e => {
        const r = btn.getBoundingClientRect();
        const nx = (e.clientX - (r.left + r.width / 2)) / Math.max(r.width / 2, 1);
        const ny = (e.clientY - (r.top + r.height / 2)) / Math.max(r.height / 2, 1);
        lightX = clamp(nx, -1, 1);
        lightY = clamp(ny, -1, 1);
        glowX = clamp((e.clientX - r.left + pad) / (r.width + pad * 2));
        glowY = clamp((e.clientY - r.top + pad) / (r.height + pad * 2));
        drawSurface();
      });
      btn.addEventListener('pointerleave', () => {
        sHover.to = 0; sMerge.to = 0;
        sSx.to = 1; sSy.to = 1;
        lightX = -0.5; lightY = -0.8;
        wake(step);
      });
      btn.addEventListener('pointerdown', e => {
        const r = btn.getBoundingClientRect();
        glowX = clamp((e.clientX - r.left + pad) / (r.width + pad * 2));
        glowY = clamp((e.clientY - r.top + pad) / (r.height + pad * 2));
        sMerge.to = 1;
        sSx.to = 0.975; sSy.to = 0.965;
        wake(step);
      });
      btn.addEventListener('pointerup', () => {
        // Keep merged briefly so the droplet fusion is clearly felt, then spring apart
        sSx.to = 1.02; sSy.to = 1.02;
        wake(step);
        setTimeout(() => { sMerge.to = 0; sSx.to = sHover.to ? 1.03 : 1; sSy.to = sHover.to ? 1.03 : 1; wake(step); }, 420);
      });

      new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) drawSurface();
      }).observe(btn);
      new ResizeObserver(() => drawSurface()).observe(btn);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawSurface);
      drawSurface();
    });
  }

  /* ---------- 4. Traveling Liquid Glass Lens for Segmented Controls (GlassTabs) ---------- */
  function mountTravelingTabs(container, itemSelector, activeClass, onSelect, opts = {}) {
    if (!container) return;
    const allowNone = !!opts.allowNone;
    const items = () => [...container.querySelectorAll(itemSelector)];
    if (!items().length) return;

    container.classList.add('lg-tabs');
    const lens = document.createElement('span');
    lens.className = 'lg-lens';
    lens.setAttribute('aria-hidden', 'true');
    container.prepend(lens);

    const sx = makeSpring(0); sx.omega = TRAVEL.omega; sx.zeta = TRAVEL.zeta;
    const sy = makeSpring(0); sy.omega = TRAVEL.omega; sy.zeta = TRAVEL.zeta;
    const sw = makeSpring(60); sw.omega = TRAVEL.omega; sw.zeta = TRAVEL.zeta;
    const sPress = makeSpring(0); sPress.omega = PRESS.omega; sPress.zeta = PRESS.zeta;
    let initialized = false, dragging = false, dragMoved = false, hasActive = false;

    function activeEl() {
      const found = items().find(el => el.classList.contains(activeClass));
      if (found) return found;
      return allowNone ? null : items()[0];
    }

    function measureTarget(el) {
      if (!el) return null;
      return {
        x: el.offsetLeft,
        y: el.offsetTop,
        w: el.offsetWidth,
        h: el.offsetHeight,
      };
    }

    function applyFrame() {
      const el = activeEl();
      const ref = el || items()[0];
      const m = measureTarget(ref);
      if (!m || m.w < 2) return;
      const shown = hasActive || dragging;
      lens.style.opacity = shown ? '1' : '0';
      const vel = Math.hypot(sx.v, sy.v);
      const velStretch = reduceMotion ? 0 : clamp(vel / 1400, 0, 0.22);
      const pressSwell = sPress.x * 0.11;
      const scaleX = (shown ? 1 : 0.86) + velStretch + pressSwell;
      const scaleY = (shown ? 1 : 0.86) - velStretch * 0.28 + pressSwell * 1.15;
      const distLeft = Math.hypot(sx.x - sx.to, sy.x - sy.to);
      const moving = shown && !reduceMotion && (vel > 26 || distLeft > 2.5 || sPress.x > 0.08);
      container.classList.toggle('lg-moving', moving);
      container.classList.toggle('lg-traveling', shown && !reduceMotion && distLeft > 8);
      lens.style.width = `${sw.x.toFixed(2)}px`;
      lens.style.height = `${m.h.toFixed(2)}px`;
      lens.style.transform = `translate3d(${sx.x.toFixed(2)}px,${sy.x.toFixed(2)}px,0) scale(${scaleX.toFixed(4)},${scaleY.toFixed(4)})`;
    }

    const step = dt => {
      let active = false;
      if (stepSpring(sx, dt)) active = true;
      if (stepSpring(sy, dt)) active = true;
      if (stepSpring(sw, dt)) active = true;
      if (stepSpring(sPress, dt)) active = true;
      applyFrame();
      return active;
    };

    function syncTo(el, instant = false) {
      hasActive = !!el;
      const m = measureTarget(el || items()[0]);
      if (!m || m.w < 2) return;
      if (el) {
        sx.to = m.x; sy.to = m.y; sw.to = m.w;
      }
      if (!initialized || instant || reduceMotion || (!el && !dragging)) {
        if (el || !initialized) {
          sx.x = m.x; sx.v = 0;
          sy.x = m.y; sy.v = 0;
          sw.x = m.w; sw.v = 0;
        }
        initialized = true;
        container.classList.add('lg-ready');
        applyFrame();
      } else {
        wake(step);
      }
    }

    function nearestItem(clientX, clientY) {
      const r = container.getBoundingClientRect();
      const relX = clamp(clientX - r.left, 4, r.width - 4);
      const relY = clamp(clientY - r.top, 4, r.height - 4);
      let nearest = null, best = Infinity;
      for (const it of items()) {
        const cx = it.offsetLeft + it.offsetWidth / 2;
        const cy = it.offsetTop + it.offsetHeight / 2;
        const d = Math.hypot(relX - cx, (relY - cy) * 1.4);
        if (d < best) { best = d; nearest = it; }
      }
      return { nearest, relX };
    }

    // Press & drag scrubbing across segments (1D or wrapped 2D rows)
    container.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      const hit = e.target.closest(itemSelector);
      if (!hit) return;
      dragging = true;
      dragMoved = false;
      const m = measureTarget(hit);
      if (m && !hasActive) { sx.x = sx.to = m.x; sy.x = sy.to = m.y; sw.x = sw.to = m.w; }
      sPress.to = 1;
      wake(step);
    });
    addEventListener('pointermove', e => {
      if (!dragging) return;
      const { nearest, relX } = nearestItem(e.clientX, e.clientY);
      if (nearest) {
        dragMoved = true;
        sx.to = clamp(relX - nearest.offsetWidth / 2, 2, Math.max(2, container.clientWidth - nearest.offsetWidth - 2));
        sy.to = nearest.offsetTop;
        sw.to = nearest.offsetWidth;
        wake(step);
      }
    }, { passive: true });
    addEventListener('pointerup', e => {
      if (!dragging) return;
      dragging = false;
      sPress.to = 0;
      if (dragMoved) {
        const { nearest } = nearestItem(e.clientX, e.clientY);
        if (nearest && onSelect) onSelect(nearest);
      }
      syncTo(activeEl(), false);
      wake(step);
    });

    new MutationObserver(mutations => {
      if (dragging) return;
      if (mutations.some(m => m.target !== container && m.target !== lens)) syncTo(activeEl(), false);
    }).observe(container, { subtree: true, attributes: true, attributeFilter: ['class', 'aria-pressed'] });
    new ResizeObserver(() => syncTo(activeEl(), true)).observe(container);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => syncTo(activeEl(), true));
    syncTo(activeEl(), true);
  }

  /* ---------- 5. Pointer Fresnel Rim & Out-of-Phase Liquid Spring Controls ---------- */
  function mountRimAndPress() {
    const pressables = document.querySelectorAll(
      '.button.ghost, .nav-film, .orbit-node, .film-play, .pj-link, .copy, .qr-actions button, .controls .ctl'
    );
    pressables.forEach(el => {
      if (el.classList.contains('lg-action')) return;
      if (el.matches('.button.ghost, .nav-film, .copy, .qr-actions button')) el.classList.add('lg-btn');
      el.classList.add('lg-rim');
      el.setAttribute('data-lg', 'press');

      const sx = makeSpring(1); sx.omega = HOVER_X.omega; sx.zeta = HOVER_X.zeta;
      const sy = makeSpring(1); sy.omega = HOVER_Y.omega; sy.zeta = HOVER_Y.zeta;
      const tx = makeSpring(0); tx.omega = 15; tx.zeta = 0.65;
      const ty = makeSpring(0); ty.omega = 15; ty.zeta = 0.65;
      const isOrbit = el.classList.contains('orbit-node');
      const isOverlay = el.classList.contains('film-play');

      const step = dt => {
        let active = false;
        if (stepSpring(sx, dt)) active = true;
        if (stepSpring(sy, dt)) active = true;
        if (stepSpring(tx, dt)) active = true;
        if (stepSpring(ty, dt)) active = true;
        if (!isOverlay) {
          el.style.setProperty('--lg-sx', sx.x.toFixed(4));
          el.style.setProperty('--lg-sy', sy.x.toFixed(4));
          el.style.setProperty('--lg-tx', `${tx.x.toFixed(2)}px`);
          el.style.setProperty('--lg-ty', `${ty.x.toFixed(2)}px`);
        }
        return active;
      };

      el.addEventListener('pointerenter', () => {
        sx.to = isOrbit ? 1.055 : 1.04;
        sy.to = isOrbit ? 1.06 : 1.045;
        el.style.setProperty('--lg-lit', '0.95');
        wake(step);
      });
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        const px = clamp(((e.clientX - r.left) / Math.max(r.width, 1)) * 100, 0, 100);
        const py = clamp(((e.clientY - r.top) / Math.max(r.height, 1)) * 100, 0, 100);
        const ang = Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI + 90;
        el.style.setProperty('--lg-px', `${px.toFixed(1)}%`);
        el.style.setProperty('--lg-py', `${py.toFixed(1)}%`);
        el.style.setProperty('--lg-ang', `${ang.toFixed(1)}deg`);
        if (!reduceMotion && !isOverlay) {
          tx.to = ((px - 50) / 50) * 2.2;
          ty.to = ((py - 50) / 50) * 1.8;
          wake(step);
        }
      });
      el.addEventListener('pointerdown', () => {
        sx.to = 0.96; sy.to = 0.945;
        wake(step);
      });
      el.addEventListener('pointerup', () => {
        sx.to = 1.045; sy.to = 1.05;
        wake(step);
      });
      el.addEventListener('pointerleave', () => {
        sx.to = 1; sy.to = 1; tx.to = 0; ty.to = 0;
        el.style.setProperty('--lg-lit', '0.55');
        wake(step);
      });
    });

    // Rim specular tracking on floating header capsule, film control bar & frosted Research cards
    document.querySelectorAll('.site-header, .research-item, .orbit-caption, .controls').forEach(card => {
      card.classList.add('lg-rim');
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        const px = clamp(((e.clientX - r.left) / Math.max(r.width, 1)) * 100, 0, 100);
        const py = clamp(((e.clientY - r.top) / Math.max(r.height, 1)) * 100, 0, 100);
        const ang = Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI + 90;
        card.style.setProperty('--lg-px', `${px.toFixed(1)}%`);
        card.style.setProperty('--lg-py', `${py.toFixed(1)}%`);
        card.style.setProperty('--lg-ang', `${ang.toFixed(1)}deg`);
        card.style.setProperty('--lg-lit', '0.9');
      });
      card.addEventListener('pointerleave', () => {
        card.style.setProperty('--lg-lit', '0.5');
      });
    });
  }

  /* ---------- Bootstrap ---------- */
  function init() {
    if (new URLSearchParams(location.search).has('render')) return;
    const header = document.querySelector('.site-header');
    if (header) header.classList.add('lg-bar');

    installSvgRefractionFilters();
    mountActionButtons();

    mountTravelingTabs(
      document.querySelector('.site-header nav'),
      'a',
      'cur',
      a => a.click(),
      { allowNone: true }
    );
    mountTravelingTabs(
      document.querySelector('.filters'),
      'button',
      'on',
      btn => btn.click()
    );

    mountRimAndPress();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
