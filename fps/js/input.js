// Unified anti-conflict web input shield:
// - Desktop Pointer Lock + Hybrid/Toggle/Hold Right-Click ADS + Keyboard ADS (Z / Left Alt) to defeat browser mouse gestures
// - Blocks contextmenu, auxclick (middle auto-scroll & mouse4/5 back-forward), Ctrl+WASD/R/F/G/Wheel zoom, Alt menu-bar focus steal, & trackpad swipe-back
// - Detects Chinese IME (keyCode 229) without dropping physical e.code movement
// - Multi-touch virtual stick / look pad / buttons on mobile with iOS gesture/callout suppression
const GAME_CODES = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyR', 'KeyE', 'KeyQ', 'KeyC', 'KeyF', 'KeyG', 'KeyL', 'KeyV', 'KeyX', 'KeyZ', 'KeyP',
  'Space', 'Tab', 'Digit1', 'Digit2', 'Digit3', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Slash', 'Quote', 'Backspace', 'F1', 'F3', 'F5', 'F6', 'F7', 'F10',
]);

export class Input {
  constructor(canvas, touchRoot) {
    this.canvas = canvas;
    this.keys = new Set();
    this.just = new Set();
    this.lookX = 0; this.lookY = 0;
    this.mouse = { fire: false, ads: false };
    this.adsMode = 'hybrid'; // 'hybrid' (tap toggles, hold aims) | 'toggle' | 'hold'
    this.adsLatch = false;
    this._rmbDownAt = 0;
    this._rmbClosing = false;
    this._wheelAt = 0;
    this._imeWarned = false;
    this.touchState = { fire: false, adsToggle: false, crouchToggle: false, interact: false, sprint: false };
    this.stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
    this.lookTouches = new Map();
    this.enabled = false;
    this.locked = false;
    this.lockFailed = false;
    this.isTouch = matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
    this.sens = 1;
    this.onUnlock = null;
    this.onLockChange = null;
    this.onImeDetected = null;
    this.touchRoot = touchRoot;
    this._bindDesktop();
    if (touchRoot) this._bindTouch(touchRoot);
  }

  clearState() {
    this.keys.clear();
    this.just.clear();
    this.mouse.fire = false;
    this.mouse.ads = false;
    this.adsLatch = false;
    this.lookX = 0;
    this.lookY = 0;
  }

  cancelAds() {
    this.adsLatch = false;
    this.mouse.ads = false;
  }

  _bindDesktop() {
    const map = {
      KeyR: 'reload', Space: 'jump', KeyE: 'interact', Digit1: 'w1', Digit2: 'w2', Digit3: 'w3',
      Tab: 'switch', KeyX: 'switch', KeyC: 'crouch', ControlLeft: 'crouch', ControlRight: 'crouch',
      ShiftLeft: 'sprint', ShiftRight: 'sprint',
      KeyG: 'grenade', KeyF: 'light', KeyL: 'light', Escape: 'pause', KeyP: 'pause', KeyV: 'melee',
    };

    // 1. Unconditional page-wide suppression of browser context menu, middle-scroll, mouse4/5 history back, & drag
    window.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
    }, { capture: true });

    window.addEventListener('auxclick', (e) => {
      if (e.button >= 1) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, { capture: true });

    window.addEventListener('dragstart', (e) => e.preventDefault(), { capture: true });
    window.addEventListener('selectstart', (e) => {
      const tag = e.target?.tagName;
      if (tag !== 'INPUT' && tag !== 'SELECT' && tag !== 'TEXTAREA') e.preventDefault();
    }, { capture: true });

    for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) {
      window.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
    }

    // 2. Keyboard shield (blocks Ctrl+S/D/A/F/G/R, Alt menu-bar focus steal, Tab, Space button re-click, Firefox '/' quickfind)
    window.addEventListener('keydown', (e) => {
      if (this.enabled && (e.isComposing || e.keyCode === 229) && !this._imeWarned) {
        this._imeWarned = true;
        this.onImeDetected?.();
      }
      if (this.enabled) {
        const isEditable = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT');
        if (!isEditable && (GAME_CODES.has(e.code) || e.ctrlKey || e.altKey)) {
          if (e.code !== 'F11' && e.code !== 'F12') e.preventDefault();
        }
      }
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'KeyZ' && this.enabled) {
        this.adsLatch = !this.adsLatch;
      }
      if (map[e.code]) this.just.add(map[e.code]);
    }, { capture: true });

    window.addEventListener('keyup', (e) => {
      if (this.enabled && (e.code === 'AltLeft' || e.code === 'AltRight')) e.preventDefault();
      this.keys.delete(e.code);
    }, { capture: true });

    window.addEventListener('blur', () => this.clearState());

    // 3. Mouse button shield (capture phase so browser gestures & side-buttons are intercepted immediately)
    window.addEventListener('mousedown', (e) => {
      if (!this.enabled || this.isTouch) return;
      // Ignore clicks on visible overlay UI buttons (like #lock-tip or HUD fullscreen button)
      if (e.target && e.target !== this.canvas && e.target.closest?.('button, a, select, input')) return;

      if (e.button === 1 || e.button === 2 || e.button === 3 || e.button === 4) {
        e.preventDefault();
        e.stopPropagation();
      }

      // If pointer lock was lost or rejected by Escape cooldown, re-acquire immediately AND still honor input!
      if (!this.locked) this.lock();

      if (e.button === 0) {
        this.mouse.fire = true;
        this.just.add('fire');
      } else if (e.button === 2) {
        this._onAdsDown();
      } else if (e.button === 1) {
        this.just.add('grenade');
      } else if (e.button === 3) {
        this.just.add('melee');
      } else if (e.button === 4) {
        this.adsLatch = !this.adsLatch;
      }
    }, { capture: true });

    window.addEventListener('mouseup', (e) => {
      if (this.enabled && (e.button === 1 || e.button === 2 || e.button === 3 || e.button === 4)) {
        e.preventDefault();
        e.stopPropagation();
      }
      if (e.button === 0) this.mouse.fire = false;
      if (e.button === 2) this._onAdsUp();
    }, { capture: true });

    addEventListener('mousemove', (e) => {
      if (!this.locked || !this.enabled) return;
      const mx = Math.max(-300, Math.min(300, e.movementX)), my = Math.max(-300, Math.min(300, e.movementY));
      this.lookX += mx; this.lookY += my;
    });

    // Non-passive wheel listener blocks Ctrl+Wheel browser zoom and two-finger trackpad swipe-back!
    window.addEventListener('wheel', (e) => {
      if (!this.enabled && !this.locked) return;
      e.preventDefault();
      if (!this.enabled) return;
      const now = performance.now();
      if (now - this._wheelAt < 65 || Math.abs(e.deltaY) < 1) return;
      this._wheelAt = now;
      this.just.add(e.deltaY > 0 ? 'next' : 'prev');
    }, { passive: false, capture: true });

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
      if (this.locked) this.lockFailed = false;
      this.onLockChange?.(this.locked);
      if (!this.locked) {
        this.clearState();
        if (this.enabled && this.onUnlock) this.onUnlock();
      }
    });

    document.addEventListener('pointerlockerror', () => {
      this.lockFailed = true;
      this.onLockChange?.(false);
    });
  }

  _onAdsDown() {
    if (this.adsMode === 'toggle') {
      this.adsLatch = !this.adsLatch;
      this.mouse.ads = false;
      return;
    }
    if (this.adsMode === 'hold') {
      this.adsLatch = false;
      this.mouse.ads = true;
      return;
    }
    // 'hybrid': quick-tap (< 240ms) toggles ADS so player never has to drag while holding RMB; holding > 240ms releases on mouseup!
    if (this.adsLatch) {
      this.adsLatch = false;
      this.mouse.ads = false;
      this._rmbClosing = true;
    } else {
      this.mouse.ads = true;
      this._rmbDownAt = performance.now();
      this._rmbClosing = false;
    }
  }

  _onAdsUp() {
    const wasDown = this.mouse.ads;
    this.mouse.ads = false;
    if (this.adsMode === 'hybrid' && !this._rmbClosing && wasDown) {
      if (performance.now() - this._rmbDownAt < 240) this.adsLatch = true;
      else this.adsLatch = false;
    }
    this._rmbClosing = false;
  }

  lock() {
    if (this.isTouch || document.pointerLockElement === this.canvas) return;
    document.activeElement?.blur?.();
    this.canvas.focus?.({ preventScroll: true });
    const onFail = () => { this.lockFailed = true; this.onLockChange?.(false); };
    try {
      const p = this.canvas.requestPointerLock({ unadjustedMovement: true });
      if (p && p.catch) p.catch(() => {
        try {
          const p2 = this.canvas.requestPointerLock();
          if (p2 && p2.catch) p2.catch(onFail);
        } catch (e2) { onFail(); }
      });
    } catch (e) {
      try {
        const p2 = this.canvas.requestPointerLock();
        if (p2 && p2.catch) p2.catch(onFail);
      } catch (e2) { onFail(); }
    }
  }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }

  _bindTouch(root) {
    const knob = root.querySelector('#stick-knob'), base = root.querySelector('#stick-base');
    const W = () => window.innerWidth;
    const btnOf = (el) => el && el.closest ? el.closest('[data-act]') : null;
    root.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      const b = btnOf(e.target);
      root.setPointerCapture?.(e.pointerId);
      if (b) {
        const a = b.dataset.act; b.classList.add('on');
        if (a === 'fire') { this.touchState.fire = true; this.just.add('fire'); this.lookTouches.set(e.pointerId, { x: e.clientX, y: e.clientY, btn: b }); return; }
        if (a === 'ads') { this.touchState.adsToggle = !this.touchState.adsToggle; b.classList.toggle('active', this.touchState.adsToggle); }
        else if (a === 'crouch') { this.touchState.crouchToggle = !this.touchState.crouchToggle; b.classList.toggle('active', this.touchState.crouchToggle); this.just.add('crouch'); }
        else if (a === 'interact') { this.touchState.interact = true; this.just.add('interact'); }
        else this.just.add(a);
        this.lookTouches.set(e.pointerId, { x: e.clientX, y: e.clientY, btn: b, noLook: a !== 'ads' && a !== 'jump' });
        return;
      }
      if (e.clientX < W() * 0.42 && this.stick.id === null) {
        this.stick.id = e.pointerId; this.stick.ox = e.clientX; this.stick.oy = e.clientY; this.stick.x = 0; this.stick.y = 0;
        base.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`; base.classList.add('show');
        knob.style.transform = 'translate(0px,0px)';
      } else {
        this.lookTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
    }, { passive: false });
    root.addEventListener('pointermove', (e) => {
      if (!this.enabled) return;
      if (e.pointerId === this.stick.id) {
        const R = 56; let dx = e.clientX - this.stick.ox, dy = e.clientY - this.stick.oy; const l = Math.hypot(dx, dy);
        if (l > R) { dx *= R / l; dy *= R / l; }
        this.stick.x = dx / R; this.stick.y = dy / R;
        this.touchState.sprint = l > R * 1.25 && dy < 0;
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        return;
      }
      const t = this.lookTouches.get(e.pointerId);
      if (t) {
        if (!t.noLook) { this.lookX += (e.clientX - t.x) * 2.4; this.lookY += (e.clientY - t.y) * 2.4; }
        t.x = e.clientX; t.y = e.clientY;
      }
    }, { passive: false });
    const up = (e) => {
      if (e.pointerId === this.stick.id) { this.stick.id = null; this.stick.x = 0; this.stick.y = 0; this.touchState.sprint = false; base.classList.remove('show'); }
      const t = this.lookTouches.get(e.pointerId);
      if (t && t.btn) {
        t.btn.classList.remove('on');
        const a = t.btn.dataset.act;
        if (a === 'fire') this.touchState.fire = false;
        if (a === 'interact') this.touchState.interact = false;
      }
      this.lookTouches.delete(e.pointerId);
    };
    root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
  }

  resetTouchToggles() {
    this.touchState.adsToggle = false; this.touchState.crouchToggle = false;
    this.touchRoot?.querySelectorAll('.active').forEach((b) => b.classList.remove('active'));
  }

  moveVec() {
    let x = 0, z = 0;
    const k = this.keys;
    if (k.has('KeyW') || k.has('ArrowUp')) z -= 1;
    if (k.has('KeyS') || k.has('ArrowDown')) z += 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (this.stick.id !== null) { x += this.stick.x; z += this.stick.y; }
    const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; }
    return { x, z };
  }
  down(a) {
    const k = this.keys, ts = this.touchState;
    switch (a) {
      case 'fire': return this.mouse.fire || ts.fire;
      case 'ads': return this.mouse.ads || this.adsLatch || k.has('AltLeft') || ts.adsToggle;
      case 'sprint': return k.has('ShiftLeft') || k.has('ShiftRight') || ts.sprint;
      case 'crouch': return k.has('KeyC') || k.has('ControlLeft') || k.has('ControlRight') || ts.crouchToggle;
      case 'interact': return k.has('KeyE') || ts.interact;
      case 'leanL': return k.has('KeyQ');
      case 'leanR': return k.has('KeyE');
      case 'jump': return k.has('Space');
      default: return false;
    }
  }
  pressed(a) { return this.just.has(a); }
  consumeLook() { const r = { x: this.lookX, y: this.lookY }; this.lookX = 0; this.lookY = 0; return r; }
  endFrame() { this.just.clear(); }
}
