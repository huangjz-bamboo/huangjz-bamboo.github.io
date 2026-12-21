'use strict';
document.documentElement.classList.add('js');
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Toast */
let toastTimer;
function toast(message) {
  const el = $('.toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

/* Header state, reading progress, current section */
const header = $('.site-header');
const progress = $('.progress');
const links = $$('.site-header nav a');
const targets = links.map(a => $(a.getAttribute('href')));
let ticking = false;
function onScroll() {
  const max = document.documentElement.scrollHeight - innerHeight;
  progress.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
  header.classList.toggle('compact', scrollY > 40);
  let current = -1;
  targets.forEach((sec, i) => { if (sec && sec.getBoundingClientRect().top < 160) current = i; });
  links.forEach((a, i) => {
    a.classList.toggle('cur', i === current);
    if (i === current) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
  });
  ticking = false;
}
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
addEventListener('resize', onScroll);
onScroll();

/* Scroll reveal with gentle stagger among siblings */
const revealIO = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    const el = entry.target;
    const siblings = $$(':scope > .reveal', el.parentElement);
    const index = Math.max(0, siblings.indexOf(el));
    el.style.setProperty('--d', `${Math.min(index, 6) * 0.08}s`);
    el.classList.add('in');
    revealIO.unobserve(el);
  });
}, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
$$('.reveal').forEach(el => revealIO.observe(el));

/* Count-up stats */
const countIO = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    const el = entry.target;
    const end = Number(el.dataset.count);
    countIO.unobserve(el);
    if (reduceMotion || !Number.isFinite(end)) return;
    const start = performance.now();
    const dur = 1200 + end * 40;
    const step = now => {
      const p = Math.min(1, (now - start) / dur);
      el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    };
    el.textContent = '0';
    requestAnimationFrame(step);
  });
}, { threshold: 0.6 });
$$('[data-count]').forEach(el => countIO.observe(el));

/* Hero: orbit nodes + particle field */
const orbitData = JSON.parse(($('#orbit-data') || {}).textContent || '[]');
let focusGroup = 0;
$$('[data-orbit]').forEach(btn => btn.addEventListener('click', () => {
  focusGroup = Number(btn.dataset.orbit);
  $$('[data-orbit]').forEach(b => { b.classList.toggle('on', b === btn); b.setAttribute('aria-pressed', String(b === btn)); });
  const info = orbitData[focusGroup];
  if (info) { $('#orbit-code').textContent = info.code; $('#orbit-text').textContent = info.text; }
}));

(function field() {
  const canvas = $('.hero-field');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const colors = [[159, 240, 200], [140, 200, 230], [226, 184, 122]];
  let w = 0, h = 0, dpr = 1, nodes = [], running = true, raf = 0;
  function resize() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = rect.width; h = rect.height;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.round(Math.min(110, Math.max(36, w * h / 14000)));
    nodes = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * w, y: Math.random() * h,
      vx: (Math.random() - .5) * .22, vy: (Math.random() - .5) * .22,
      r: Math.random() * 1.6 + .6, g: i % 3,
    }));
  }
  function draw() {
    ctx.clearRect(0, 0, w, h);
    const link = Math.min(150, w / 8);
    for (const n of nodes) {
      if (!reduceMotion) { n.x += n.vx; n.y += n.vy; }
      if (n.x < -20) n.x = w + 20; else if (n.x > w + 20) n.x = -20;
      if (n.y < -20) n.y = h + 20; else if (n.y > h + 20) n.y = -20;
    }
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy);
        if (d > link) continue;
        const same = a.g === focusGroup && b.g === focusGroup;
        const c = colors[same ? focusGroup : 0];
        ctx.strokeStyle = `rgba(${c},${(1 - d / link) * (same ? .42 : .1)})`;
        ctx.lineWidth = same ? 1 : .6;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
    for (const n of nodes) {
      const on = n.g === focusGroup;
      ctx.fillStyle = `rgba(${colors[n.g]},${on ? .95 : .35})`;
      ctx.beginPath(); ctx.arc(n.x, n.y, on ? n.r * 1.5 : n.r, 0, Math.PI * 2); ctx.fill();
    }
    if (running && !reduceMotion) raf = requestAnimationFrame(draw);
  }
  resize(); draw();
  addEventListener('resize', () => { resize(); if (reduceMotion) draw(); });
  new IntersectionObserver(([e]) => {
    running = e.isIntersecting;
    cancelAnimationFrame(raf);
    if (running && !reduceMotion) raf = requestAnimationFrame(draw);
  }).observe(canvas);
  document.addEventListener('visibilitychange', () => {
    running = !document.hidden;
    cancelAnimationFrame(raf);
    if (running && !reduceMotion) raf = requestAnimationFrame(draw);
  });
  $$('[data-orbit]').forEach(b => b.addEventListener('click', () => { if (reduceMotion) draw(); }));
})();

/* Story film */
const video = $('#story-video');
const film = $('.film');
function playStory() {
  if (!video) return;
  $('#story').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  const play = () => video.play().catch(() => {});
  setTimeout(play, reduceMotion ? 0 : 450);
}
$$('[data-play-story]').forEach(b => b.addEventListener('click', playStory));
if (video) {
  video.addEventListener('play', () => film.classList.add('playing'));
  video.addEventListener('ended', () => film.classList.remove('playing'));
}

/* Project filters */
$$('[data-filter]').forEach(btn => btn.addEventListener('click', () => {
  const key = btn.dataset.filter;
  $$('[data-filter]').forEach(b => { b.classList.toggle('on', b === btn); b.setAttribute('aria-pressed', String(b === btn)); });
  $$('[data-category]').forEach(card => {
    card.hidden = key !== 'all' && card.dataset.category !== key;
    if (!card.hidden) card.classList.add('in');
  });
}));

/* Copy buttons */
$$('[data-copy]').forEach(btn => btn.addEventListener('click', async () => {
  const value = btn.dataset.copy;
  try { await navigator.clipboard.writeText(value); toast(`${btn.dataset.copyLabel || '内容'}已复制`); }
  catch { toast(`请手动复制：${value}`); }
}));

/* Support: open the panel when linked directly */
const support = $('#support');
if (support && location.hash === '#support') support.open = true;
addEventListener('hashchange', () => { if (support && location.hash === '#support') support.open = true; });

/* Support registration form */
const supportForm = $('#support-form');
if (supportForm) {
  const nameInput = $('#support-name');
  nameInput.addEventListener('input', () => nameInput.setCustomValidity(nameInput.value.trim() ? '' : '请填写姓名、昵称或“匿名访客”'));
  supportForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (!nameInput.value.trim()) { nameInput.setCustomValidity('请填写姓名、昵称或“匿名访客”'); nameInput.reportValidity(); return; }
    const submit = supportForm.querySelector('[type=submit]');
    if (submit.disabled) return;
    const status = $('#support-status');
    submit.disabled = true; status.classList.remove('error'); status.textContent = '正在提交登记…';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const data = new URLSearchParams(new FormData(supportForm));
      data.set('name', nameInput.value.trim());
      const response = await fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: data.toString(), signal: controller.signal });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      status.textContent = '登记已提交，谢谢你的支持！实际到账以微信记录为准。';
      supportForm.reset();
    } catch {
      status.classList.add('error');
      status.textContent = '暂时无法确认登记是否成功，填写内容已保留。请稍后重试，或通过微信联系我核对。';
    } finally { clearTimeout(timeout); submit.disabled = false; }
  });
}

/* QR enlarge + clean export (crop rectangles match the CSS windows) */
const qrSpecs = {
  contact: { src: '/assets/wechat-contact.jpg', crop: [80, 248, 728, 728], title: '微信联系 · Bamboo', file: '黄京竺-微信好友二维码.png' },
  pay: { src: '/assets/wechat-pay.jpg', crop: [209, 263, 410, 410], title: '随心打赏 · 微信支付', file: '黄京竺-微信收款二维码.png' },
};
const qrDialog = $('#qr-dialog');
let activeQr = 'contact';
function showQr(type) {
  activeQr = type;
  $('#qr-dialog-title').textContent = qrSpecs[type].title;
  const code = $(`[data-qr="${type}"]`).cloneNode(true);
  code.removeAttribute('href'); code.removeAttribute('data-qr'); code.removeAttribute('aria-label');
  $('#qr-dialog-code').replaceChildren(code);
  qrDialog.showModal();
}
async function saveQr(type) {
  const spec = qrSpecs[type];
  try {
    const img = new Image(); img.src = spec.src; await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = spec.crop[2]; canvas.height = spec.crop[3];
    canvas.getContext('2d').drawImage(img, ...spec.crop, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('No image');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = spec.file;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch { toast('图片保存暂不可用，请放大二维码后截图保存。'); }
}
if (qrDialog) {
  $$('[data-qr]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); showQr(a.dataset.qr); }));
  $$('[data-enlarge]').forEach(b => b.addEventListener('click', () => showQr(b.dataset.enlarge)));
  $$('[data-download-qr]').forEach(b => b.addEventListener('click', () => saveQr(b.dataset.downloadQr)));
  $('#qr-close').addEventListener('click', () => qrDialog.close());
  $('#qr-dialog-save').addEventListener('click', () => saveQr(activeQr));
  qrDialog.addEventListener('click', e => {
    if (e.target !== qrDialog) return;
    const r = qrDialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) qrDialog.close();
  });
}
