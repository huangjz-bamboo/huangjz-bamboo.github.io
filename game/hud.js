// 《纸上田野：N = 1》 v2 — Interactive Die-Cut Paper HUD, 6 Controls, Weather Switcher, 3D Drone Pilot & Quests
// Strict CSP: zero inline HTML style="..." attributes; all state toggles use CSS classes in game.css.

import * as THREE from './vendor/three.module.min.js';
import { scheduleWarmBell, FeltPianoPlayer } from './lib/paper-music.js';
import { C, CHAPTERS, FIELD_SCORE } from './palette.js';

const PENTATONIC_BELLS = [65, 69, 72, 74, 77, 81, 84];

export function initInteractiveHud({
  H,
  flapVoicing,
  stationBanners,
  surveyWaypoints,
  setWorldOpen,
  isWorldOpen,
  weather,
  actions,
}) {
  const root = document.getElementById('hud-root');
  if (!root) return;
  root.classList.remove('is-hidden');

  const shutterFlash = document.getElementById('shutter-flash');
  const chipStamps = document.getElementById('chip-stamps');
  const textStamps = document.getElementById('text-stamps');
  const chipMechs = document.getElementById('chip-mechs');
  const textMechs = document.getElementById('text-mechs');
  const chipSamples = document.getElementById('chip-samples');
  const textSamples = document.getElementById('text-samples');

  const weatherBtns = Array.from(document.querySelectorAll('.weather-btn'));
  const btnDrone = document.getElementById('btn-drone');
  const btnSound = document.getElementById('btn-sound');
  const btnFold = document.getElementById('btn-fold');
  const btnTour = document.getElementById('btn-tour');
  const hintEl = document.getElementById('hud-hint');
  const toastEl = document.getElementById('hud-toast');

  const btnMechPrompt = document.getElementById('btn-mech-prompt');
  const mechPromptText = document.getElementById('mech-prompt-text');

  const footActions = document.getElementById('foot-actions');
  const droneActions = document.getElementById('drone-actions');
  const btnJump = document.getElementById('btn-jump');
  const btnSprint = document.getElementById('btn-sprint');
  const btnInteract = document.getElementById('btn-interact');
  const btnAscend = document.getElementById('btn-ascend');
  const btnDescend = document.getElementById('btn-descend');
  const btnShutter = document.getElementById('btn-shutter');

  const fieldCard = document.getElementById('field-card');
  const btnCloseCard = document.getElementById('btn-close-card');
  const cardStamp = document.getElementById('card-stamp');
  const cardYears = document.getElementById('card-years');
  const cardPlace = document.getElementById('card-place');
  const cardRole = document.getElementById('card-role');
  const cardTitle = document.getElementById('card-title');
  const cardQuote = document.getElementById('card-quote');
  const cardFacts = document.getElementById('card-facts');
  const cardLinks = document.getElementById('card-links');
  const chapterTabs = Array.from(document.querySelectorAll('.chapter-tab'));
  const padBtns = Array.from(document.querySelectorAll('.pad-btn'));

  // ---- 1. Toast Banner Helper ----
  let toastTimer = null;
  function showToast(msg, durationMs = 3100) {
    if (!toastEl || !msg) return;
    toastEl.textContent = msg;
    toastEl.classList.remove('is-closed');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.add('is-closed');
    }, durationMs);
  }

  // ---- 2. Procedural Felt Piano + Paper Foley Audio State (muted until first user gesture) ----
  const piano = new FeltPianoPlayer(FIELD_SCORE);
  const baseFlapGain = flapVoicing.gain;
  let audioStarted = false;
  let audioMuted = true;

  function applyAudioState() {
    H.heroSteps = !audioMuted;
    flapVoicing.gain = audioMuted ? 0 : baseFlapGain;
    if (audioStarted) piano.setMuted(audioMuted);
    if (btnSound) {
      btnSound.textContent = audioMuted ? '开启纸音' : '静音';
      btnSound.classList.toggle('is-active', !audioMuted);
    }
  }

  function unlockAndEnableAudio() {
    if (!audioStarted) {
      audioStarted = true;
      audioMuted = false;
      piano.unlock();
      piano.start();
      applyAudioState();
    }
  }

  function playBell(midi = 77, vel = 0.10, pan = 0) {
    if (audioMuted || !audioStarted || !piano.ctx || !piano.chain) return;
    scheduleWarmBell(piano.ctx, piano.chain.bus, midi, piano.ctx.currentTime + 0.015, { vel, pan, dur: 2.3 });
  }

  applyAudioState();

  btnSound?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!audioStarted) {
      unlockAndEnableAudio();
    } else {
      audioMuted = !audioMuted;
      applyAudioState();
    }
  });

  const firstGesture = (e) => {
    if (e.target && (e.target === btnSound || btnSound?.contains(e.target))) return;
    unlockAndEnableAudio();
    window.removeEventListener('keydown', firstGesture);
    H.renderer.domElement.removeEventListener('pointerdown', firstGesture);
  };
  window.addEventListener('keydown', firstGesture);
  H.renderer.domElement.addEventListener('pointerdown', firstGesture);

  // ---- 3. Weather Switcher Pill Bindings ----
  const WEATHER_NAMES = {
    auto: '自动流转气候',
    clear: '晴云 · 暖阳云影与落叶',
    rain: '烟雨 · 斜风纸雨与宣纸低雾',
    snow: '瑞雪 · 十二角剪纸雪花与暖窗',
    night: '星夜 · 十六盏实用暖灯与河畔萤火',
  };

  function syncWeatherButtons(mode) {
    for (const b of weatherBtns) {
      b.classList.toggle('is-active', b.dataset.weather === mode);
    }
  }
  syncWeatherButtons(weather.getMode());

  for (const b of weatherBtns) {
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      unlockAndEnableAudio();
      const m = b.dataset.weather || 'auto';
      weather.setMode(m);
      syncWeatherButtons(m);
      showToast(`气候切换：${WEATHER_NAMES[m] || m}`, 2400);
    });
  }

  // ---- 4. Diegetic Hand-Inked Ground Click Target Ring ----
  const ringCanvas = document.createElement('canvas');
  ringCanvas.width = 128;
  ringCanvas.height = 128;
  {
    const rg = ringCanvas.getContext('2d');
    rg.strokeStyle = C.terracottaDeep;
    rg.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const a0 = (i / 9) * Math.PI * 2 + 0.05;
      const a1 = a0 + ((Math.PI * 2) / 9) * 0.58;
      rg.lineWidth = 5.5 + (i % 2) * 1.5;
      rg.beginPath();
      rg.arc(64, 64, 48 + (i % 3 - 1) * 1.4, a0, a1);
      rg.stroke();
    }
    rg.lineWidth = 5;
    rg.beginPath();
    rg.moveTo(52, 64); rg.lineTo(76, 64);
    rg.moveTo(64, 52); rg.lineTo(64, 76);
    rg.stroke();
  }
  const ringTex = new THREE.CanvasTexture(ringCanvas);
  ringTex.colorSpace = THREE.SRGBColorSpace;
  const ringMat = new THREE.MeshBasicMaterial({
    map: ringTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const ringMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), ringMat);
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.06;
  ringMesh.name = 'life';
  H.scene.add(ringMesh);
  let ringAlpha = 0;

  // ---- 5. Quest Trackers: Field Note Stamps (0/5), Mechanisms (0/5), Field Samples (0/12) ----
  const unlocked = new Set();
  let activeChapterIdx = -1;
  let dismissedChapterIdx = -1;
  let targetChapterIdx = -1;
  let playerActed = false;
  let allCompleteCelebrated = false;

  function hideHint() {
    if (!playerActed) {
      playerActed = true;
      hintEl?.classList.add('is-faded');
    }
  }

  function checkGrandCompletion() {
    if (allCompleteCelebrated) return;
    if (
      unlocked.size >= CHAPTERS.length &&
      actions.getMechanismCount() >= CHAPTERS.length &&
      actions.getSampleCount() >= actions.getSampleTotal()
    ) {
      allCompleteCelebrated = true;
      actions.celebrateAllQuests();
      if (!audioMuted && audioStarted) {
        piano.chime([60, 65, 69, 72, 77, 81], { vel: 0.14, step: 0.075 });
      }
      showToast('全样本圆满达成（札记 5/5 · 机关 5/5 · 样本 12/12）！', 4600);
    }
  }

  function updateQuestChips() {
    if (textStamps) textStamps.textContent = `札记 ${unlocked.size}/${CHAPTERS.length}`;
    chipStamps?.classList.toggle('is-complete', unlocked.size >= CHAPTERS.length);

    const mDone = actions.getMechanismCount();
    if (textMechs) textMechs.textContent = `机关 ${mDone}/${CHAPTERS.length}`;
    chipMechs?.classList.toggle('is-complete', mDone >= CHAPTERS.length);

    const sDone = actions.getSampleCount();
    const sTot = actions.getSampleTotal();
    if (textSamples) textSamples.textContent = `样本 ${sDone}/${sTot}`;
    chipSamples?.classList.toggle('is-complete', sDone >= sTot);

    checkGrandCompletion();
  }

  // Subscribe to world callbacks for mechanisms & sample star pickups
  actions.onMechanism(({ idx, hex, firstTime, count }) => {
    updateQuestChips();
    const ch = CHAPTERS[idx];
    if (!audioMuted && audioStarted && ch) {
      piano.chime(ch.chime, { vel: 0.13, step: 0.07 });
    }
    if (idx === 4 && hex) {
      showToast(`易象起卦：${hex.name} — “${hex.motto}”`, 3600);
    } else if (ch) {
      showToast(firstTime ? `${ch.mechToast} (${count}/5)` : `${ch.mechPrompt}已再次触发`, 3200);
    }
  });

  actions.onSample(({ spot, count, total }) => {
    updateQuestChips();
    const note = PENTATONIC_BELLS[(count - 1) % PENTATONIC_BELLS.length];
    playBell(note, 0.105, ((spot.x || 0) / 42) * 0.45);
    if (count === total) {
      if (!audioMuted && audioStarted) piano.chime([65, 69, 72, 77, 81], { vel: 0.13, step: 0.07 });
      showToast(`12 枚田野样本星全部集齐 (${count}/${total})！`, 3800);
    } else {
      showToast(`拾取田野样本：${spot.label} (${count}/${total})`, 2400);
    }
  });

  actions.onCampBeat((beatIdx) => {
    const notes = [72, 76, 79, 84, 88];
    playBell(notes[beatIdx % notes.length], 0.095, (beatIdx % 2 ? 0.22 : -0.22));
  });

  function showFieldCard(idx) {
    const ch = CHAPTERS[idx];
    if (!ch || !fieldCard) return;
    activeChapterIdx = idx;
    cardStamp.textContent = `印章 ${ch.code} · N = 1`;
    cardYears.textContent = ch.years;
    cardPlace.textContent = ch.place;
    cardRole.textContent = ch.role;
    cardTitle.textContent = ch.title;
    cardQuote.textContent = ch.quote;

    while (cardFacts.firstChild) cardFacts.removeChild(cardFacts.firstChild);
    for (const f of ch.facts) {
      const li = document.createElement('li');
      li.textContent = f;
      cardFacts.appendChild(li);
    }

    while (cardLinks.firstChild) cardLinks.removeChild(cardLinks.firstChild);
    if (ch.links && ch.links.length) {
      cardLinks.classList.remove('is-empty');
      for (const lnk of ch.links) {
        const a = document.createElement('a');
        a.className = 'card-action-link';
        a.href = lnk.href;
        a.textContent = lnk.label;
        cardLinks.appendChild(a);
      }
    } else {
      cardLinks.classList.add('is-empty');
    }

    fieldCard.classList.remove('is-closed');
    chapterTabs.forEach((tab, i) => tab.classList.toggle('is-current', i === idx));
  }

  function unlockStation(idx, openCard = true) {
    const ch = CHAPTERS[idx];
    if (!ch) return;
    if (!unlocked.has(idx)) {
      unlocked.add(idx);
      chapterTabs[idx]?.classList.add('is-stamped');
      const banners = stationBanners[idx] || [];
      banners.forEach((bh, k) => H.fold(bh, true, k * 0.08));
      if (!audioMuted && audioStarted) {
        piano.chime(ch.chime, { vel: 0.12, step: 0.075 });
      }
      updateQuestChips();
    }
    if (openCard && dismissedChapterIdx !== idx) {
      showFieldCard(idx);
    }
  }

  btnCloseCard?.addEventListener('click', (e) => {
    e.stopPropagation();
    dismissedChapterIdx = activeChapterIdx;
    fieldCard?.classList.add('is-closed');
  });

  // ---- 6. Six Tactile Controls: Walk/Click, Sprint (Shift), Jump (Space), Mechanism (E), Drone (Q), Orbit/Zoom ----
  let walkQueue = [];
  let stuckTimer = 0;
  let lastDist = Infinity;
  let droneTargetXZ = null;
  const heldPadDirs = new Set();
  const heldKeys = new Set();
  let touchSprintLatched = false;
  let touchAscendHeld = false;
  let touchDescendHeld = false;
  const DIR_VEC = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

  function cancelAutoWalk() {
    targetChapterIdx = -1;
    droneTargetXZ = null;
    if (walkQueue.length) {
      walkQueue = [];
      window.__papercraft?.steer(null);
    }
  }

  function buildWaypointsTo(tx, tz) {
    const P = window.__papercraft;
    if (!P || !P.heroPos) return [[tx, tz]];
    const hx = P.heroPos.x;
    const hy = P.heroPos.y || 0;
    const crossingCanal = (hx < 13.8) !== (tx < 13.8);
    const climbingLookout = tx > 27.6 && tz < 8.6 && hy < 0.45;
    if ((Math.abs(tx - hx) > 9 || crossingCanal) && Array.isArray(surveyWaypoints) && surveyWaypoints.length) {
      const dir = Math.sign(tx - hx) || 1;
      const mid = surveyWaypoints
        .filter(([wx]) => (dir > 0 ? wx > hx + 1.8 && wx < tx - 1.2 : wx < hx - 1.8 && wx > tx + 1.2))
        .sort((a, b) => dir * (a[0] - b[0]))
        .map(([wx, wz]) => [wx, wz]);
      if (climbingLookout && (!mid.length || Math.hypot(mid[mid.length - 1][0] - 30.6, mid[mid.length - 1][1] - 9.8) > 1.2)) {
        mid.push([30.6, 9.8]);
      }
      return [...mid, [tx, tz]];
    }
    if (climbingLookout) {
      return [[30.6, 9.8], [tx, tz]];
    }
    return [[tx, tz]];
  }

  // Playable 3D Paper Survey Drone Toggle & Aerial Camera Controller
  function setDroneMode(enable) {
    if (tourActive) stopTour();
    cancelAutoWalk();
    if (!isWorldOpen()) setWorldOpen(true);
    const on = actions.setDroneActive(enable);
    btnDrone?.classList.toggle('is-active', on);
    if (btnDrone) btnDrone.textContent = on ? '降落 Q' : '无人机 Q';
    footActions?.classList.toggle('is-hidden', on);
    droneActions?.classList.toggle('is-hidden', !on);

    if (on) {
      fieldCard?.classList.add('is-closed');
      btnMechPrompt?.classList.add('is-hidden');
      showToast('无人机航拍模式开启：WASD 飞行 · Space/C 升降 · E 快门航拍 · Q 返回纸偶', 3500);
      H.setCameraController((_time, dt, ctx) => {
        const dp = actions.getDronePos();
        // Smoothly follow drone from an aerial macro angle while honoring user wheel zoom & drag orbit!
        ctx.view.yaw += (ctx.view.tyaw - ctx.view.yaw) * (1 - Math.exp(-dt * 6));
        ctx.view.pitch += (ctx.view.tpitch - ctx.view.pitch) * (1 - Math.exp(-dt * 6));
        ctx.view.dist += (ctx.view.tdist - ctx.view.dist) * (1 - Math.exp(-dt * 7));

        const tx = THREE.MathUtils.lerp(ctx.target.x, dp.x * 0.92, 1 - Math.exp(-dt * 7.5));
        const ty = THREE.MathUtils.lerp(ctx.target.y, 1.6 + dp.y * 0.48, 1 - Math.exp(-dt * 7.5));
        const tz = THREE.MathUtils.lerp(ctx.target.z, dp.z - 1.2, 1 - Math.exp(-dt * 7.5));
        ctx.target.set(tx, ty, tz);

        const dist = THREE.MathUtils.clamp(ctx.view.dist * 0.84 + (dp.y - 4) * 1.65, 36, 94);
        const yawRad = THREE.MathUtils.degToRad(ctx.view.yaw);
        const pitRad = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(ctx.view.pitch + 2, 40, 58));
        ctx.camera.position.set(
          tx + Math.sin(yawRad) * Math.cos(pitRad) * dist,
          ty + Math.sin(pitRad) * dist,
          tz + Math.cos(yawRad) * Math.cos(pitRad) * dist,
        );
        ctx.camera.lookAt(ctx.target);
        ctx.setFocus(dp.x, dp.y * 0.55 + 1.4, dp.z);
        if (ctx.target.distanceTo(ctx.shadowAt) > 2.0) {
          ctx.shadowAt.copy(ctx.target);
          ctx.fitShadow(ctx.lights, ctx.shadowAt);
        }
      });
    } else {
      H.setCameraController(null);
      showToast('无人机已返航，视角回到纸偶京竺', 2200);
    }
  }

  function triggerShutterOrInteract() {
    unlockAndEnableAudio();
    hideHint();
    if (!isWorldOpen()) setWorldOpen(true);

    if (actions.isDroneActive()) {
      const snap = actions.snapDronePhoto();
      if (shutterFlash) {
        shutterFlash.classList.add('is-flashing');
        requestAnimationFrame(() => {
          requestAnimationFrame(() => shutterFlash.classList.remove('is-flashing'));
        });
      }
      playBell(81, 0.11, 0);
      if (snap.stationIdx >= 0 && !unlocked.has(snap.stationIdx)) {
        unlockStation(snap.stationIdx, false);
      }
      const stLabel = snap.stationIdx >= 0 ? ` · ${CHAPTERS[snap.stationIdx].place}` : '';
      showToast(`咔嚓！航拍测绘记录 (${snap.x.toFixed(1)}, ${snap.z.toFixed(1)}, H=${snap.y.toFixed(1)}m)${stLabel}`, 3000);
      return;
    }

    const near = actions.findNearestMechanism(7.0);
    if (near) {
      actions.triggerMechanism(near.idx);
      unlockStation(near.idx, false);
    } else {
      showToast('走近五站折纸拉条台即可按 E 触发机关！', 2100);
    }
  }

  btnDrone?.addEventListener('click', (e) => {
    e.stopPropagation();
    unlockAndEnableAudio();
    hideHint();
    setDroneMode(!actions.isDroneActive());
  });

  btnMechPrompt?.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerShutterOrInteract();
  });

  btnInteract?.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerShutterOrInteract();
  });

  btnShutter?.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerShutterOrInteract();
  });

  btnJump?.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    unlockAndEnableAudio();
    hideHint();
    if (!actions.isDroneActive()) actions.triggerJump();
  });

  // Mobile/Desktop Sprint button (supports both hold & tap-toggle!)
  let sprintPressAt = 0;
  btnSprint?.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    unlockAndEnableAudio();
    hideHint();
    sprintPressAt = performance.now();
    touchSprintLatched = !touchSprintLatched;
    btnSprint.classList.toggle('is-pressed', touchSprintLatched);
  });
  btnSprint?.addEventListener('pointerup', (e) => {
    e.preventDefault();
    if (performance.now() - sprintPressAt > 260) {
      touchSprintLatched = false;
      btnSprint.classList.remove('is-pressed');
    }
  });

  const bindHold = (btn, setFn) => {
    if (!btn) return;
    const down = (e) => { e.preventDefault(); e.stopPropagation(); unlockAndEnableAudio(); setFn(true); btn.classList.add('is-pressed'); };
    const up = (e) => { e.preventDefault(); setFn(false); btn.classList.remove('is-pressed'); };
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('pointerleave', up);
  };
  bindHold(btnAscend, (v) => { touchAscendHeld = v; });
  bindHold(btnDescend, (v) => { touchDescendHeld = v; });

  // Canvas pointer click-to-walk (or click-to-fly in Drone mode!)
  const raycaster = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  let pointerStart = null;

  H.renderer.domElement.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointerStart = { x: e.clientX, y: e.clientY, moved: 0 };
  });
  window.addEventListener('pointermove', (e) => {
    if (!pointerStart) return;
    pointerStart.moved = Math.hypot(e.clientX - pointerStart.x, e.clientY - pointerStart.y);
  });
  window.addEventListener('pointerup', (e) => {
    if (!pointerStart) return;
    const tap = pointerStart.moved < 7;
    pointerStart = null;
    if (!tap || tourActive || e.target !== H.renderer.domElement) return;

    const rect = H.renderer.domElement.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const sy = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera({ x: sx, y: sy }, H.camera);
    const hit = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(groundPlane, hit)) return;

    const wa = H.walkArea || { x0: -38, x1: 38, z0: -14, z1: 16 };
    const tx = THREE.MathUtils.clamp(hit.x, wa.x0 + 0.8, wa.x1 - 0.8);
    const tz = THREE.MathUtils.clamp(hit.z, wa.z0 + 0.8, wa.z1 - 0.8);
    const surf = H.walk.surface(tx, tz);
    const wy = surf && surf.y < 10 ? surf.y : 0;

    hideHint();
    dismissedChapterIdx = -1;
    targetChapterIdx = -1;
    ringMesh.position.set(tx, wy + 0.06, tz);
    ringMesh.rotation.z = ((tx * 7 + tz * 13) % 6.28);
    ringAlpha = 0.78;

    if (actions.isDroneActive()) {
      droneTargetXZ = [tx, tz];
      return;
    }

    // If user clicked directly on a nearby station mechanism, walk to it (or trigger if already beside it!)
    const P = window.__papercraft;
    const clickedMech = actions.findMechanismNearPoint(tx, tz, 2.4);
    if (clickedMech && P?.heroPos && Math.hypot(P.heroPos.x - clickedMech.pos[0], P.heroPos.z - clickedMech.pos[1]) < 6.4) {
      actions.triggerMechanism(clickedMech.idx);
      unlockStation(clickedMech.idx, false);
      return;
    }

    walkQueue = buildWaypointsTo(tx, tz);
    stuckTimer = 0;
    lastDist = Infinity;
  });

  // Keyboard Controls
  const MOVE_CODES = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    heldKeys.add(e.code);

    if (MOVE_CODES.has(e.code)) {
      hideHint();
      dismissedChapterIdx = -1;
      if (tourActive) stopTour();
      cancelAutoWalk();
    } else if (e.code === 'Space') {
      e.preventDefault();
      hideHint();
      if (!actions.isDroneActive()) {
        if (tourActive) stopTour();
        actions.triggerJump();
      }
    } else if (e.code === 'KeyE' || e.code === 'KeyF') {
      e.preventDefault();
      if (!e.repeat) triggerShutterOrInteract();
    } else if (e.code === 'KeyQ') {
      e.preventDefault();
      if (!e.repeat) {
        unlockAndEnableAudio();
        hideHint();
        setDroneMode(!actions.isDroneActive());
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    heldKeys.delete(e.code);
  });
  window.addEventListener('blur', () => {
    heldKeys.clear();
    touchAscendHeld = false;
    touchDescendHeld = false;
  });

  // Mobile Touch D-Pad bindings
  for (const btn of padBtns) {
    const dir = btn.dataset.dir;
    if (!DIR_VEC[dir]) continue;
    const press = (e) => {
      e.preventDefault();
      e.stopPropagation();
      unlockAndEnableAudio();
      hideHint();
      dismissedChapterIdx = -1;
      targetChapterIdx = -1;
      if (tourActive) stopTour();
      walkQueue = [];
      droneTargetXZ = null;
      heldPadDirs.add(dir);
      btn.classList.add('is-pressed');
    };
    const release = (e) => {
      e.preventDefault();
      heldPadDirs.delete(dir);
      btn.classList.remove('is-pressed');
      if (!heldPadDirs.size && !actions.isDroneActive()) window.__papercraft?.steer(null);
    };
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('pointerleave', release);
  }

  // Bottom Chapter Strip buttons
  chapterTabs.forEach((tab) => {
    tab.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = Number(tab.dataset.chapter);
      const ch = CHAPTERS[idx];
      if (!ch) return;
      unlockAndEnableAudio();
      hideHint();
      if (tourActive) stopTour();
      if (!isWorldOpen()) setWorldOpen(true);

      dismissedChapterIdx = -1;
      targetChapterIdx = idx;
      const [tx, tz] = ch.walkTarget;

      if (actions.isDroneActive()) {
        droneTargetXZ = [ch.pos[0], ch.pos[1] + 2.0];
        unlockStation(idx, true);
        return;
      }

      const P = window.__papercraft;
      if (P && P.heroPos && Math.hypot(tx - P.heroPos.x, tz - P.heroPos.z) > 24) {
        const [ax, az] = ch.approachPos || [tx, tz];
        const placed = P.place(ax, az);
        if (placed === null) P.place(tx, tz);
        walkQueue = [[tx, tz]];
      } else {
        walkQueue = buildWaypointsTo(tx, tz);
      }
      const surf = H.walk.surface(tx, tz);
      ringMesh.position.set(tx, (surf && surf.y < 10 ? surf.y : 0) + 0.06, tz);
      ringAlpha = 0.75;
      stuckTimer = 0;
      lastDist = Infinity;
      unlockStation(idx, true);
    });
  });

  // ---- 7. Fold / Unfold Toggle & Live Guided Camera Tour ("巡礼") ----
  btnFold?.addEventListener('click', (e) => {
    e.stopPropagation();
    unlockAndEnableAudio();
    const next = !isWorldOpen();
    setWorldOpen(next);
    btnFold.classList.toggle('is-active', !next);
    btnFold.textContent = next ? '折叠' : '展开';
  });

  let tourActive = false;
  let tourT = 0;
  const TOUR_DURATION = 36.0;

  function stopTour() {
    if (!tourActive) return;
    tourActive = false;
    H.setCameraController(null);
    weather.reapplyCurrent();
    window.__papercraft?.steer(null);
    btnTour?.classList.remove('is-active');
    if (btnTour) btnTour.textContent = '巡礼';
  }

  function startTour() {
    unlockAndEnableAudio();
    hideHint();
    if (actions.isDroneActive()) setDroneMode(false);
    cancelAutoWalk();
    if (!isWorldOpen()) setWorldOpen(true);
    tourActive = true;
    tourT = 0;
    btnTour?.classList.add('is-active');
    if (btnTour) btnTour.textContent = '停止';

    window.__papercraft?.place(-29.5, 11.2);
    walkQueue = [...surveyWaypoints.slice(1), [31.2, 4.2]];
    stuckTimer = 0;
    lastDist = Infinity;

    H.setCameraController((_time, dt, ctx) => {
      tourT += dt;
      const u = Math.min(1, tourT / TOUR_DURATION);
      const e = u * u * (3 - 2 * u);
      const hp = window.__papercraft?.heroPos || { x: 0, y: 0, z: 2 };
      const overviewW = THREE.MathUtils.smoothstep(tourT, TOUR_DURATION - 6.8, TOUR_DURATION - 1.2);
      const tx = THREE.MathUtils.lerp(hp.x, 0, overviewW);
      const ty = THREE.MathUtils.lerp(1.7 + hp.y * 0.6, 1.6, overviewW);
      const tz = THREE.MathUtils.lerp(hp.z - 2.5, 1.5, overviewW);
      const dist = THREE.MathUtils.lerp(45, 90, overviewW);
      const pitch = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(45, 48, overviewW));
      const azim = Math.sin(e * Math.PI * 2) * 0.14 * (1 - overviewW);

      ctx.target.set(tx, ty, tz);
      ctx.camera.position.set(
        tx + Math.sin(azim) * Math.cos(pitch) * dist,
        ty + Math.sin(pitch) * dist,
        tz + Math.cos(azim) * Math.cos(pitch) * dist,
      );
      ctx.camera.lookAt(ctx.target);
      ctx.setFocus(
        THREE.MathUtils.lerp(hp.x, 0, overviewW),
        1.8 + hp.y * (1 - overviewW),
        THREE.MathUtils.lerp(hp.z, 2.0, overviewW),
      );
      ctx.fitShadow(ctx.lights, ctx.target);

      if (tourT >= TOUR_DURATION) stopTour();
    });
  }

  btnTour?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (tourActive) stopTour();
    else startTour();
  });

  // ---- 8. Per-Step Live Loop: Sprint, Drone Flight Steering, Mechanism Proximity Prompt & Station Stamps ----
  H.onStep((_time, dt) => {
    const P = window.__papercraft;
    if (!P || !P.heroPos) return;

    // Fade ground click ring
    if (ringAlpha > 0) {
      ringAlpha = Math.max(0, ringAlpha - dt * ((walkQueue.length || droneTargetXZ) ? 0.18 : 1.1));
      ringMat.opacity = Math.min(0.62, ringAlpha);
    }

    const shiftHeld = heldKeys.has('ShiftLeft') || heldKeys.has('ShiftRight') || touchSprintLatched;
    actions.setSprinting(!actions.isDroneActive() && shiftHeld);
    if (btnSprint && !touchSprintLatched) {
      btnSprint.classList.toggle('is-pressed', shiftHeld);
    }

    // ---- A. Drone Mode Steering ----
    if (actions.isDroneActive()) {
      let ix = 0, iz = 0, iy = 0;
      if (heldKeys.has('KeyW') || heldKeys.has('ArrowUp')) iz -= 1;
      if (heldKeys.has('KeyS') || heldKeys.has('ArrowDown')) iz += 1;
      if (heldKeys.has('KeyA') || heldKeys.has('ArrowLeft')) ix -= 1;
      if (heldKeys.has('KeyD') || heldKeys.has('ArrowRight')) ix += 1;
      for (const d of heldPadDirs) {
        ix += DIR_VEC[d][0];
        iz += DIR_VEC[d][1];
      }
      if (heldKeys.has('Space') || touchAscendHeld) iy += 1;
      if (heldKeys.has('KeyC') || touchDescendHeld) iy -= 1;

      if (ix === 0 && iz === 0 && droneTargetXZ) {
        const dp = actions.getDronePos();
        const dx = droneTargetXZ[0] - dp.x;
        const dz = droneTargetXZ[1] - dp.z;
        if (Math.hypot(dx, dz) < 0.85) {
          droneTargetXZ = null;
        } else {
          ix = dx;
          iz = dz;
        }
      }
      actions.steerDrone(ix, iz, iy, shiftHeld);
      return;
    }

    // ---- B. Hero Foot Mode Steering ----
    if (heldPadDirs.size > 0) {
      let sx = 0, sz = 0;
      for (const d of heldPadDirs) {
        sx += DIR_VEC[d][0];
        sz += DIR_VEC[d][1];
      }
      P.steer(sx, sz);
    } else if (walkQueue.length > 0) {
      const [wx, wz] = walkQueue[0];
      const dx = wx - P.heroPos.x;
      const dz = wz - P.heroPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.65) {
        walkQueue.shift();
        stuckTimer = 0;
        lastDist = Infinity;
        if (!walkQueue.length) {
          targetChapterIdx = -1;
          P.steer(null);
        }
      } else {
        if (dist < lastDist - 0.015) {
          lastDist = dist;
          stuckTimer = 0;
        } else {
          stuckTimer += dt;
        }
        if (stuckTimer > 0.95) {
          walkQueue.shift();
          stuckTimer = 0;
          lastDist = Infinity;
          if (!walkQueue.length) {
            targetChapterIdx = -1;
            P.steer(null);
          }
        } else {
          P.steer(dx, dz);
        }
      }
    }

    // ---- C. Nearby Pull-Tab Mechanism Prompt ----
    const nearMech = isWorldOpen() ? actions.findNearestMechanism(6.6) : null;
    if (nearMech && (!nearMech.activated || nearMech.repeatable)) {
      const ch = CHAPTERS[nearMech.idx];
      if (mechPromptText && ch) {
        mechPromptText.textContent = nearMech.activated && nearMech.repeatable
          ? `再次起卦 · ${ch.mechPrompt}`
          : `拉动机关 · ${ch.mechPrompt}`;
      }
      btnMechPrompt?.classList.remove('is-hidden');
      btnInteract?.classList.add('is-ready');
    } else {
      btnMechPrompt?.classList.add('is-hidden');
      btnInteract?.classList.remove('is-ready');
    }

    // ---- D. Station Proximity Stamp Unlock ----
    let nearestIdx = -1;
    let nearestD = Infinity;
    CHAPTERS.forEach((ch, idx) => {
      const dStation = Math.min(
        Math.hypot(P.heroPos.x - ch.pos[0], P.heroPos.z - ch.pos[1]),
        Math.hypot(P.heroPos.x - ch.walkTarget[0], P.heroPos.z - ch.walkTarget[1]),
      );
      if (dStation < nearestD) {
        nearestD = dStation;
        nearestIdx = idx;
      }
    });

    const walkingToChosenChapter = targetChapterIdx >= 0 && walkQueue.length > 0;
    if (nearestIdx >= 0 && nearestD < 6.8 && isWorldOpen()) {
      if (walkingToChosenChapter && nearestIdx !== targetChapterIdx) {
        if (nearestD < 4.5 && !unlocked.has(nearestIdx)) {
          unlockStation(nearestIdx, false);
        }
      } else {
        if (nearestIdx === targetChapterIdx) targetChapterIdx = -1;
        const isNewStation = activeChapterIdx !== nearestIdx;
        if (isNewStation && dismissedChapterIdx === nearestIdx && nearestD > 4.5) {
          // stay dismissed until player visits another station
        } else {
          if (activeChapterIdx !== nearestIdx && dismissedChapterIdx !== nearestIdx) {
            unlockStation(nearestIdx, playerActed || tourActive);
          } else if (!unlocked.has(nearestIdx) && (playerActed || tourActive)) {
            unlockStation(nearestIdx, true);
          }
        }
      }
    } else if (!walkingToChosenChapter && nearestD > 9.5 && activeChapterIdx >= 0) {
      activeChapterIdx = -1;
      dismissedChapterIdx = -1;
      fieldCard?.classList.add('is-closed');
      chapterTabs.forEach((tab) => tab.classList.remove('is-current'));
    }
  });
}
