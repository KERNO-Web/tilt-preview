/* v8: герой из точек без рамки. Один canvas = одна вырезанная фигура на прозрачном фоне.
   Два состояния: «спит» — фигура напечатана точками; «проснулся» — полный рисунок. Переход: точки растут и смыкаются (полутоновая шторка).
   Курсор: рядом с ним рисунок рассыпается на точки, и они расходятся.
   Низ фигуры растворяется в точки (fade), чтобы срез рисунка не был виден. sign: место под логотип команды (жилет, табличка, карта).
   API: const f = Figure.mount(canvas, { src, accent:'#FF7A2A', ink:'#0E0D0C', awake:true, step:7, dir:1 });
        f.wake(true|false) ; f.load(src, accent) ; f.destroy()
   Размер берётся из CSS canvas, фигура вписана по высоте и прижата к низу; opts.align: 'center'|'left'|'right'.
   Точки спящей фигуры: ink и accent по цвету рисунка. prefers-reduced-motion: без шторки и курсора. */
(function () {
  'use strict';
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const hex = (h) => { const v = parseInt(h.slice(1), 16); return [v >> 16, (v >> 8) & 255, v & 255]; };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const cache = new Map();
  const load = (src) => { if (!cache.has(src)) cache.set(src, new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); let n = 0; i.onerror = () => { if (n++ < 2) setTimeout(() => { i.src = src + '?r=' + n; }, 400 * n); else { cache.delete(src); no(new Error(src)); } }; i.src = src; })); return cache.get(src); };

  function mount(cv, o) {
    o = Object.assign({ accent: '#FF7A2A', ink: '#15120F', paper: '#F6F2EA', awake: true, step: 7, dir: 1, align: 'center', repel: 90, ms: 700, fade: .2, pad: 0 }, o);
    const cx = cv.getContext('2d'), art = document.createElement('canvas'), dotsCv = document.createElement('canvas'), mask = document.createElement('canvas'), back = document.createElement('canvas');
    let raw = null, img = null, W = 0, H = 0, R = 1, box = null, dots = [], t = o.awake ? 1 : 0, goal = t, from = t, t0 = 0, raf = 0, dead = false, token = 0;
    const cur = { x: -999, y: -999, tx: -999, ty: -999, k: 0, on: false };

    /* логотип команды печатается на предмете в руках героя: закрываем старый знак бумагой и ставим свой */
    function compose() {
      const g = o.sign; img = raw;
      if (raw && o.tint) { const t = document.createElement('canvas'); t.width = raw.width; t.height = raw.height; const q = t.getContext('2d'); q.drawImage(raw, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#000'; q.fillRect(0, 0, t.width, t.height); img = t; return; }   // знак команды: одна краска, только точки
      if (!raw || !g || !g.logo) return;
      const c = document.createElement('canvas'); c.width = raw.width; c.height = raw.height; const x = c.getContext('2d'); x.drawImage(raw, 0, 0);
      if (g.cover) { x.fillStyle = g.paper || '#F6EEE4'; x.beginPath(); g.cover.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.closePath(); x.fill(); }
      const l = document.createElement('canvas'), k = 2, z = g.size * k; l.width = l.height = z; const y = l.getContext('2d'), a = Math.min(z / g.logo.width, z / g.logo.height);
      y.imageSmoothingQuality = 'high'; y.drawImage(g.logo, (z - g.logo.width * a) / 2, (z - g.logo.height * a) / 2, g.logo.width * a, g.logo.height * a); y.globalCompositeOperation = 'source-in'; y.fillStyle = g.color || o.ink; y.fillRect(0, 0, z, z);
      x.translate(g.x, g.y); x.rotate((g.rot || 0) * Math.PI / 180); x.imageSmoothingQuality = 'high'; x.drawImage(l, -g.size / 2, -g.size / 2, g.size, g.size); img = c;
    }
    const keepK = (y) => { if (!o.fade || !box) return 1; const u = (y - (box.y + box.h * (1 - o.fade))) / (box.h * o.fade); return clamp(1 - u, 0, 1); };
    function build() {
      if (!img || dead) return;
      const r = cv.getBoundingClientRect(); W = cv.clientWidth || r.width; H = cv.clientHeight || r.height; if (!W || !H) return;
      if (o.auto) o.step = clamp(H / 84, 3.2, 6);   // на маленьком холсте точки мельче, иначе лицо не читается
      R = Math.min(devicePixelRatio || 1, 2);
      [cv, art, dotsCv, mask].forEach((c) => { c.width = Math.round(W * R); c.height = Math.round(H * R); });
      const s = Math.min((H - o.pad) / img.height, W / img.width * (o.bleed || 1)), w = img.width * s, h = img.height * s;
      box = { x: o.align === 'left' ? 0 : o.align === 'right' ? W - w : (W - w) / 2, y: H - h, w, h };
      const a = art.getContext('2d'); a.setTransform(R, 0, 0, R, 0, 0); a.imageSmoothingQuality = 'high'; a.drawImage(img, box.x, box.y, w, h);
      if (o.fade) {   // низ: оставляем только то, что под точками, а точки мельчают
        const y0 = box.y + h * (1 - o.fade), hs = o.step / 2; a.globalCompositeOperation = 'destination-in'; a.beginPath(); a.rect(0, 0, W, y0 + .5);
        for (let y = Math.floor(y0 / hs) * hs - o.step, j = Math.round(y / hs); y < H + hs; y += hs, j++) { const r = Math.pow(keepK(y), .8) * o.step * .74; if (r < .3) continue; for (let x = (j % 2 ? 0 : hs); x < W + hs; x += o.step) { a.moveTo(x + r, y); a.arc(x, y, r, 0, 6.2832); } }
        a.fill(); a.globalCompositeOperation = 'source-over';
      }
      // точки: сетка 45°, радиус по темноте, цвет по насыщенности
      const sw = Math.ceil(W), sh = Math.ceil(H), sm = document.createElement('canvas'); sm.width = sw; sm.height = sh;
      const sc = sm.getContext('2d', { willReadFrequently: true }); sc.drawImage(img, box.x, box.y, w, h);
      const px = sc.getImageData(0, 0, sw, sh).data, st = o.step, half = st / 2; dots = [];
      for (let j = 0, y = half; y < H; y += half, j++) for (let x = half + (j % 2 ? half : 0); x < W; x += st) {
        const i = ((y | 0) * sw + (x | 0)) * 4; if (px[i + 3] < 110) continue;
        const r0 = px[i], g0 = px[i + 1], b0 = px[i + 2], mx = Math.max(r0, g0, b0), mn = Math.min(r0, g0, b0), L = (r0 * .3 + g0 * .59 + b0 * .11) / 255, sat = mx - mn > 70;
        const rad = (sat ? half * .82 : half * (.12 + .78 * (1 - L))) * Math.pow(keepK(y), .7); dots.push({ x, y, r: rad, c: sat ? 1 : 0, q: ((o.dir > 0 ? x : W - x) / W) * .55 + (1 - y / H) * .45 });
      }
      const dg = dotsCv.getContext('2d'); paintDots(dg, dots, null);
      if (o.paper) { back.width = cv.width; back.height = cv.height; const b = back.getContext('2d'); b.drawImage(art, 0, 0); b.globalCompositeOperation = 'source-in'; b.fillStyle = o.paper; b.fillRect(0, 0, back.width, back.height); dg.setTransform(1, 0, 0, 1, 0, 0); dg.globalCompositeOperation = 'destination-over'; dg.drawImage(back, 0, 0); dg.globalCompositeOperation = 'source-over'; }
      draw();
    }
    function paintDots(g, list, move) {
      g.setTransform(R, 0, 0, R, 0, 0); if (!move) g.clearRect(0, 0, W, H);
      [o.ink, o.accent].forEach((col, c) => { g.fillStyle = col; g.beginPath(); for (const d of list) if (d.c === c) { const p = move ? move(d) : d; g.moveTo(p.x + d.r, p.y); g.arc(p.x, p.y, d.r, 0, 6.2832); } g.fill(); });
    }
    function draw() {
      cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalCompositeOperation = 'source-over'; cx.clearRect(0, 0, cv.width, cv.height);
      if (t <= 0) cx.drawImage(dotsCv, 0, 0);
      else if (t >= 1) cx.drawImage(art, 0, 0);
      else {
        cx.drawImage(dotsCv, 0, 0);
        // пройденная часть закрывается одной фигурой, точки рисуются только на кромке готовыми кружками: так переход не тормозит
        const m = mask.getContext('2d'), full = o.step * .78, k = t * 1.45, qd = k - .45; m.setTransform(R, 0, 0, R, 0, 0); m.globalCompositeOperation = 'source-over'; m.clearRect(0, 0, W, H); m.fillStyle = '#000';
        const X = (y) => { const x = (qd - (1 - y / H) * .45) / .55 * W; return o.dir > 0 ? x : W - x; }, far = o.dir > 0 ? -4 * W : 5 * W;
        m.beginPath(); m.moveTo(far, 0); m.lineTo(X(0), 0); m.lineTo(X(H), H); m.lineTo(far, H); m.fill();
        for (const d of dots) { if (d.q >= k || d.q < qd - .02) continue; const r = clamp((k - d.q) / .45, 0, 1) * full; if (r > .3) { const c = disc(r); m.drawImage(c, d.x - c.h, d.y - c.h, c.h * 2, c.h * 2); } }
        m.setTransform(1, 0, 0, 1, 0, 0); m.globalCompositeOperation = 'source-in'; m.drawImage(art, 0, 0); cx.drawImage(mask, 0, 0);
      }
      if (cur.k > .02) {
        const Q = o.repel * cur.k, near = []; for (const d of dots) { const dx = d.x - cur.x, dy = d.y - cur.y, q = dx * dx + dy * dy; if (q < Q * Q) near.push(d); }
        cx.setTransform(R, 0, 0, R, 0, 0); cx.globalCompositeOperation = 'destination-out'; cx.beginPath();
        for (const d of near) { const f = 1 - Math.hypot(d.x - cur.x, d.y - cur.y) / Q, r = Math.min(1, f * 2.2) * o.step * .8; cx.moveTo(d.x + r, d.y); cx.arc(d.x, d.y, r, 0, 6.2832); } cx.fill();
        cx.globalCompositeOperation = 'source-over';
        paintDots(cx, near, (d) => { const dx = d.x - cur.x, dy = d.y - cur.y, l = Math.hypot(dx, dy) || 1, f = 1 - l / Q, p = f * f * 46; return { x: d.x + dx / l * p, y: d.y + dy / l * p }; });
      }
    }
    const discs = new Map();
    function disc(r) { const q = Math.max(1, Math.round(r * 4)), key = q + '/' + R; let c = discs.get(key); if (!c) { const h = q / 4 + 1; c = document.createElement('canvas'); c.width = c.height = Math.ceil(h * 2 * R); const g = c.getContext('2d'); g.scale(R, R); g.arc(h, h, q / 4, 0, 6.2832); g.fill(); c.h = c.width / R / 2; discs.set(key, c); } return c; }
    const ease = (p) => 1 - Math.pow(1 - p, 3);
    function frame(now) {
      raf = 0; if (dead) return; let more = false;
      if (t !== goal) { const p = clamp((now - t0) / o.ms, 0, 1); t = p >= 1 ? goal : from + (goal - from) * ease(p); more = t !== goal; }
      const kg = cur.on ? 1 : 0; cur.k += (kg - cur.k) * .14; cur.x += (cur.tx - cur.x) * .22; cur.y += (cur.ty - cur.y) * .22;
      if (Math.abs(kg - cur.k) > .01 || (cur.on && Math.hypot(cur.tx - cur.x, cur.ty - cur.y) > .4)) more = true; else if (!cur.on) cur.k = 0;
      draw(); if (more) kick();
    }
    const kick = () => { if (!raf && !dead) raf = requestAnimationFrame(frame); };
    const move = (e) => { if (RM.matches || e.pointerType === 'touch') return; const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height, on = x > -20 && y > -20 && x < W + 20 && y < H + 20; if (!on && !cur.on) return; if (on && !cur.on) { cur.x = x; cur.y = y; } cur.on = on; cur.tx = x; cur.ty = y; kick(); };
    addEventListener('pointermove', move, { passive: true });
    const ro = new ResizeObserver(() => build()); ro.observe(cv);
    const api = {
      wake(v) { v = v ? 1 : 0; if (goal === v) return; goal = v; if (RM.matches) { t = v; draw(); return; } from = t; t0 = performance.now(); kick(); },
      ink(c) { o.ink = c; build(); }, async load(src, accent, sign) { const k = ++token; const i = await load(src), lg = sign ? await load(sign.src).catch(() => null) : null; if (dead || k !== token) return; raw = i; o.sign = lg ? Object.assign({}, sign, { logo: lg }) : null; if (accent) o.accent = accent; compose(); build(); if (o.onload) o.onload(api); },
      get awake() { return goal === 1; }, get box() { return box; }, redraw: build,
      destroy() { dead = true; ro.disconnect(); removeEventListener('pointermove', move); cancelAnimationFrame(raf); },
    };
    if (o.src) api.ready = api.load(o.src, o.accent, o.sign);
    return api;
  }
  window.Figure = { mount, preload: (l) => l.forEach(load) };
})();
