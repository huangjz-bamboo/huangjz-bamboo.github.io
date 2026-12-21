// DOM HUD: crosshair, hit markers, damage direction/numbers, objective + waypoint + compass, ammo, health,
// kill feed, medals, boss bar, subtitles, chapter cards and intel popups.
import * as THREE from '../vendor/three.module.min.js';

const $ = (id) => document.getElementById(id);
const _v = new THREE.Vector3();

export class HUD {
  constructor(game) {
    this.g = game;
    this.el = { root: $('hud'), ch: $('ch'), hit: $('hitmark'), dirs: $('dmgdirs'), nums: $('dmgnums'), wp: $('wp'), wpd: $('wp-d'), objCh: $('obj-ch'), objText: $('obj-text'), objProg: $('obj-prog'),
      compass: $('compass'), compassObj: $('compass-obj'), feed: $('feed'), boss: $('boss'), bossFill: $('boss-fill'), bossS: $('boss-s'), hp: $('hp-fill'), hpGhost: $('hp-ghost'), hpN: $('hp-n'),
      who: $('who'), ammoW: $('ammo-w'), ammoMag: $('ammo-mag'), ammoRes: $('ammo-res'), ammoBar: $('ammo-bar'), intel: $('intel'), medal: $('medal'), interact: $('interact'), interactT: $('interact-t'),
      interactRing: $('interact-ring'), subs: $('subs'), card: $('card'), letterbox: $('letterbox'), intelPop: $('intel-pop'), intelT: $('intel-t'), timer: $('timer'), tbUse: $('tb-use'),
      rlHud: $('rl-hud'), rlStage: $('rl-stage'), rlTip: $('rl-tip'), rlZone: $('rl-zone'), rlCur: $('rl-cur'),
      gearG: $('gear-g'), gearL: $('gear-l') };
    this.nums = []; this.waypoint = null; this.last = {}; this.subQ = []; this.subT = 0;
    this._buildCompass();
  }
  show(v) { this.el.root.classList.toggle('hidden', !v); }

  _buildCompass() {
    const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
    let h = '';
    for (let rep = -1; rep <= 1; rep++) for (let d = 0; d < 360; d += 15) {
      const x = (d + rep * 360) * 3;
      if (names[d] !== undefined) h += `<span class="${d % 90 === 0 ? 'c' : ''}" style="left:${x}px">${names[d]}</span>`;
      else h += `<span class="t" style="left:${x}px"></span>`;
    }
    this.el.compass.innerHTML = h;
  }

  setSpread(s, ads, reload) {
    const px = Math.max(4, s * window.innerHeight * 0.9) | 0;
    if (px !== this.last.sp) {
      this.last.sp = px; const c = this.el.ch.children;
      c[0].style.right = px + 'px'; c[1].style.left = px + 'px'; c[2].style.bottom = px + 'px'; c[3].style.top = px + 'px';
    }
    this.el.ch.classList.toggle('ads', ads > 0.6); this.el.ch.classList.toggle('reload', reload);
  }
  fireKick(strong = false) {
    const c = this.el.ch;
    c.classList.remove('kick', 'kick-big');
    void c.offsetWidth;
    c.classList.add(strong ? 'kick-big' : 'kick');
  }
  hitMarker(kind) {
    const h = this.el.hit; h.className = 'hitmark ' + (kind === 'hit' ? '' : kind); void h.offsetWidth; h.classList.add('show');
  }
  damageDir(ang) {
    const d = document.createElement('div'); d.className = 'dmgdir'; d.style.transform = `rotate(${ang}rad)`;
    this.el.dirs.appendChild(d); setTimeout(() => d.remove(), 1150);
  }
  damageNumber(p, n, head) {
    if (this.nums.length > 14) { const o = this.nums.shift(); o.el.remove(); }
    const el = document.createElement('span'); el.textContent = n; if (head) el.className = 'h';
    this.el.nums.appendChild(el);
    this.nums.push({ el, p: p.clone().add(new THREE.Vector3((Math.random() - .5) * 0.3, 0.2, (Math.random() - .5) * 0.3)), t: 0 });
  }
  setAmmo(mag, res, name, short) {
    if (this.last.mag !== mag || this.last.res !== res || this.last.name !== name) {
      this.el.ammoMag.textContent = mag; this.el.ammoRes.textContent = res; this.el.ammoW.textContent = name;
      const max = this.g.weapons?.cur?.def.mag || 30;
      if (this.last.name !== name || this.last.max !== max) {
        let h = ''; for (let i = 0; i < max; i++) h += '<i></i>'; this.el.ammoBar.innerHTML = h; this.last.max = max;
      }
      const bars = this.el.ammoBar.children; for (let i = 0; i < bars.length; i++) bars[i].className = i < mag ? '' : 'e';
      this.el.ammoMag.parentElement.classList.toggle('low', mag <= Math.ceil(max * 0.25));
      this.last.mag = mag; this.last.res = res; this.last.name = name;
    }
  }
  setGear(grenades, lightOn) {
    if (this.el.gearG) {
      this.el.gearG.textContent = `G 手雷 ×${grenades}`;
      this.el.gearG.classList.toggle('on', grenades > 0);
    }
    if (this.el.gearL) {
      this.el.gearL.textContent = `F 枪灯 ${lightOn ? 'ON' : 'OFF'}`;
      this.el.gearL.classList.toggle('on', !!lightOn);
    }
  }
  setHealth(hp, max) {
    const f = Math.max(0, hp / max), v = Math.ceil(hp);
    if (v !== this.last.hp) { this.el.hp.style.width = f * 100 + '%'; this.el.hpGhost.style.width = f * 100 + '%'; this.el.hpN.textContent = v; this.el.hp.parentElement.classList.toggle('low', f < 0.35); this.last.hp = v; }
  }
  setWho(t) { this.el.who.textContent = t; }
  setChapter(t) { this.el.objCh.textContent = t; }
  setObjective(text, prog = '') {
    if (text !== this.last.obj) { this.el.objText.textContent = text; this.last.obj = text; const o = this.el.objText.closest('.obj'); o.classList.remove('flash'); void o.offsetWidth; o.classList.add('flash'); }
    if (prog !== this.last.prog) { this.el.objProg.textContent = prog; this.last.prog = prog; }
  }
  setWaypoint(p) { this.waypoint = p ? new THREE.Vector3(p[0], p[1] ?? 1.5, p[2]) : null; }
  setIntel(n, total) { this.el.intel.textContent = `记忆碎片 ${n}/${total}`; }
  notify(text, kind = '') {
    const d = document.createElement('div'); d.textContent = text; if (kind) d.className = kind;
    this.el.feed.prepend(d); while (this.el.feed.children.length > 5) this.el.feed.lastChild.remove();
    setTimeout(() => d.remove(), 4000);
  }
  medal(text, sub = '') {
    const d = document.createElement('div'); d.innerHTML = `${sub ? `<small>${sub}</small>` : ''}${text}`;
    this.el.medal.innerHTML = ''; this.el.medal.appendChild(d); this.g.audio.ui('medal');
  }
  setBoss(frac, shield) {
    if (frac === null) { this.el.boss.classList.add('hidden'); return; }
    this.el.boss.classList.remove('hidden'); this.el.bossFill.style.width = Math.max(0, frac * 100) + '%';
    this.el.boss.classList.toggle('shield', !!shield); this.el.bossS.textContent = shield ? '· 护盾激活' : '';
  }
  setReloadHud(active, progress = 0, stage = '', tip = '', zone = null, mode = '') {
    const el = this.el.rlHud;
    if (!active) { el.classList.add('hidden'); el.classList.remove('fast', 'perfect'); return; }
    el.classList.remove('hidden');
    el.classList.toggle('fast', mode === 'fast');
    el.classList.toggle('perfect', mode === 'perfect');
    this.el.rlStage.textContent = stage;
    this.el.rlTip.textContent = tip;
    this.el.rlCur.style.left = `calc(${Math.min(100, Math.max(0, progress * 100))}% - 1.5px)`;
    if (zone) {
      this.el.rlZone.style.display = '';
      this.el.rlZone.style.left = zone[0] * 100 + '%';
      this.el.rlZone.style.width = (zone[1] - zone[0]) * 100 + '%';
    } else {
      this.el.rlZone.style.display = 'none';
    }
  }
  setInteract(text, prog) {
    if (text === null) { this.el.interact.classList.add('hidden'); this.el.tbUse.classList.add('hidden'); return; }
    this.el.interact.classList.remove('hidden'); if (this.g.input.isTouch) this.el.tbUse.classList.remove('hidden');
    this.el.interactT.textContent = text; this.el.interactRing.style.strokeDashoffset = 106.8 * (1 - prog);
  }
  setTimer(t, label) {
    if (t === null) { this.el.timer.classList.add('hidden'); return; }
    this.el.timer.classList.remove('hidden'); this.el.timer.innerHTML = `<small>${label}</small>${t.toFixed(1)}`;
  }
  // dialogue queue: [{who, text, dur}]
  say(lines) { for (const l of (Array.isArray(lines) ? lines : [lines])) this.subQ.push(typeof l === 'string' ? { text: l } : l); }
  clearSubs() { this.subQ = []; this.subT = 0; this.el.subs.innerHTML = ''; }
  letterbox(on) { this.el.letterbox.classList.toggle('on', on); this.el.root.classList.toggle('cine', on); }
  card(k, title, meta, quote, dur = 5.5) {
    const c = this.el.card; $('card-k').textContent = k; $('card-t').textContent = title; $('card-m').textContent = meta; $('card-q').textContent = quote;
    c.classList.remove('hidden', 'out'); void c.offsetWidth;
    clearTimeout(this._cardT); clearTimeout(this._cardT2);
    this._cardT = setTimeout(() => c.classList.add('out'), dur * 1000);
    this._cardT2 = setTimeout(() => c.classList.add('hidden'), dur * 1000 + 1000);
  }
  intelPop(text) {
    const p = this.el.intelPop; this.el.intelT.textContent = text; p.classList.remove('hidden'); void p.offsetWidth;
    clearTimeout(this._ipT); this._ipT = setTimeout(() => p.classList.add('hidden'), 7000);
  }

  update(dt) {
    const g = this.g, cam = g.renderer.camera, W = window.innerWidth, H = window.innerHeight;
    this.setHealth(g.player.hp, g.player.maxHp);
    // compass
    const deg = ((-g.player.yaw * 180 / Math.PI) % 360 + 360) % 360;
    this.el.compass.style.transform = `translateX(${-deg * 3}px)`;
    // waypoint
    if (this.waypoint) {
      _v.copy(this.waypoint).project(cam);
      const behind = _v.z > 1;
      let x = (_v.x * 0.5 + 0.5) * W, y = (-_v.y * 0.5 + 0.5) * H;
      if (behind) { x = W - x; y = H - y; }
      const m = 50, edge = behind || x < m || x > W - m || y < m || y > H - m;
      if (edge) { const cx = W / 2, cy = H / 2; let dx = x - cx, dy = y - cy; if (behind && Math.abs(dy) < 1) dy = 1; const k = Math.min((W / 2 - m) / Math.abs(dx || 1e-6), (H / 2 - m) / Math.abs(dy || 1e-6)); x = cx + dx * Math.min(1, k); y = cy + dy * Math.min(1, k); if (behind) { x = cx + dx * k; y = cy + dy * k; } }
      this.el.wp.style.display = '';
      this.el.wp.style.transform = `translate(${x}px, ${y}px) translate(-50%,-100%)`;
      this.el.wp.classList.toggle('edge', edge);
      const d = Math.round(g.player.body.pos.distanceTo(this.waypoint));
      if (d !== this.last.wpd) { this.el.wpd.textContent = d + 'm'; this.last.wpd = d; }
      // compass marker
      const dx = this.waypoint.x - g.player.body.pos.x, dz = this.waypoint.z - g.player.body.pos.z;
      let rel = Math.atan2(dx, -dz) + g.player.yaw; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
      const cw = this.el.compass.parentElement.clientWidth;
      const px = cw / 2 + rel * 180 / Math.PI * 3;
      this.el.compassObj.style.display = px > 0 && px < cw ? '' : 'none';
      this.el.compassObj.style.left = px + 'px';
    } else { this.el.wp.style.display = 'none'; this.el.compassObj.style.display = 'none'; }
    // damage numbers
    for (let i = this.nums.length - 1; i >= 0; i--) {
      const n = this.nums[i]; n.t += dt; n.p.y += dt * 0.8;
      if (n.t > 0.8) { n.el.remove(); this.nums.splice(i, 1); continue; }
      _v.copy(n.p).project(cam);
      if (_v.z > 1) { n.el.style.opacity = 0; continue; }
      n.el.style.transform = `translate(${(_v.x * 0.5 + 0.5) * W}px, ${(-_v.y * 0.5 + 0.5) * H}px) translate(-50%,-50%) scale(${1 + Math.max(0, 0.15 - n.t) * 3})`;
      n.el.style.opacity = Math.min(1, (0.8 - n.t) * 3);
    }
    // subtitles
    if (this.subT > 0) { this.subT -= dt; if (this.subT <= 0) this.el.subs.innerHTML = ''; }
    if (this.subT <= 0 && this.subQ.length) {
      const s = this.subQ.shift();
      this.el.subs.innerHTML = `<div>${s.who ? `<b>${s.who}</b>` : ''}${s.text}</div>`;
      this.subT = s.dur ?? Math.max(2.6, s.text.length * 0.16);
    }
  }
}
