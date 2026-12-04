/* TILT — лаборатория точек: общий движок растра.
   Картинка -> поле точек (центры + «тон» 0..1) -> отрисовка на canvas 2D.
   Используют render.html, motion.html, map.html. Без зависимостей. */
(function () {
  'use strict';

  /* ---------- движение: одна кривая и одна шкала на проект ----------
     ease      = --ease проекта (tokens.css), входы и появления
     easeMove  = перемещение по экрану (морфинг, переходы)
     dur       = шкала длительностей сцены, мс */
  const MOTION = {
    ease: [0.2, 0.7, 0.2, 1],
    easeMove: [0.77, 0, 0.175, 1],
    dur: { xs: 160, s: 320, m: 640, l: 1100 },
  };

  function bezier(x1, y1, x2, y2) {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const sx = (t) => ((ax * t + bx) * t + cx) * t;
    const sy = (t) => ((ay * t + by) * t + cy) * t;
    const dx = (t) => (3 * ax * t + 2 * bx) * t + cx;
    return function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let t = x;
      for (let i = 0; i < 6; i++) {
        const e = sx(t) - x, d = dx(t);
        if (Math.abs(e) < 1e-5) return sy(t);
        if (Math.abs(d) < 1e-6) break;
        t -= e / d;
      }
      let lo = 0, hi = 1; t = x;
      for (let i = 0; i < 20; i++) { const v = sx(t); if (Math.abs(v - x) < 1e-5) break; if (v < x) lo = t; else hi = t; t = (lo + hi) / 2; }
      return sy(t);
    };
  }
  const ease = bezier(...MOTION.ease);
  const easeMove = bezier(...MOTION.easeMove);

  /* Выключатели без переделки (под требования лицензии):
     <body data-motion="off">     — вся анимация сцены выключена, показываются финальные кадры;
     <body data-celebrate="off">  — выключен только праздник выигрыша и ускорения.
     prefers-reduced-motion действует как data-motion="off". */
  const reduced = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.dataset.motion === 'off';
  const celebrate = () => !reduced() && document.body.dataset.celebrate !== 'off';
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const smooth = (a, b, x) => { const t = clamp((x - a) / ((b - a) || 1e-6)); return t * t * (3 - 2 * t); };

  /* ---------- картинки ---------- */
  const cache = {};
  function load(key) {
    if (!cache[key]) {
      cache[key] = new Promise((res, rej) => {
        const im = new Image();
        im.onload = () => res(im);
        im.onerror = rej;
        im.src = (window.SRC && window.SRC[key]) || key;
      });
    }
    return cache[key];
  }

  /* ---------- canvas с учётом плотности экрана ---------- */
  function setup(canvas, W, H) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  /* ---------- настройки по умолчанию ---------- */
  const DEFAULTS = {
    pitch: 9,        // шаг сетки, px (CSS)
    size: 1.0,       // максимальный диаметр точки в долях шага (1 = точки касаются)
    minDot: 0.28,    // самая мелкая видимая точка (доля от максимума по площади) — убирает «пыль»
    cut: 0.12,       // всё, что слабее, не рисуется
    mode: 'dark',    // dark | light | silhouette | cutout | alpha (силуэт по прозрачности PNG)
    tone: 'dark',    // для силуэта и выреза: фигура тёмная (dark) или светлая (light)
    th: 0.5,         // порог силуэта / допуск ключа выреза
    soft: 0.08,      // мягкость порога
    shade: 0.5,      // сколько тона остаётся внутри силуэта (0 = плоская заливка)
    contrast: 0.4,
    gamma: 1,
    blur: 0.6,       // размытие перед растром, в шагах сетки
    local: 0.6,      // локальный контраст (unsharp по сетке)
    edge: 0.4,       // подмешать контуры (Собель)
    levels: 4,       // сколько размеров точек (0 = плавно)
    shape: 'circle', // circle | square | diamond | dash
    grid: 'square',  // square | hex
    fade: 0.06,      // растушёвка краёв, доля стороны
    fadeL: 0,        // растушёвка слева (под текст хиро), доля ширины
    key: 'auto',     // цвет фона для выреза
    inner: 'same',   // тон внутри силуэта: same — как маска, invert — наоборот (крупные точки на бликах)
    bg: 0,           // точки фона вторым планом (0 = нет), только силуэт и вырез
    accentKey: '',   // цвет детали, которая уйдёт в акцент (например, очки CS2), '' = нет
    accentTol: 0.2,
    holeMax: 14,     // самая крупная дыра силуэта (в клетках), которая ещё может стать акцентом
    fx: 0.5, fy: 0.5, zoom: 1, // кадр: центр (доли исходника) и приближение
  };

  /* ---------- картинка -> поле ---------- */
  function field(img, W, H, opt) {
    const o = Object.assign({}, DEFAULTS, opt);
    const P = o.pitch, SS = 3;
    const hex = o.grid === 'hex';
    const rowStep = hex ? P * 0.8660254 : P;
    const cols = Math.ceil(W / P) + (hex ? 1 : 0);
    const rows = Math.ceil(H / rowStep);
    const n = cols * rows;

    // кадр: cover под W×H, приближение zoom, центр fx/fy
    const ar = W / H, iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    let sw = iw, sh = iw / ar;
    if (sh > ih) { sh = ih; sw = ih * ar; }
    sw /= o.zoom; sh /= o.zoom;
    let sx = o.fx * iw - sw / 2, sy = o.fy * ih - sh / 2;
    // zoom < 1 — кадр шире исходника (для PNG с прозрачностью: герой целиком, вокруг пусто)
    if (sw <= iw) sx = clamp(sx, 0, iw - sw);
    if (sh <= ih) sy = clamp(sy, 0, ih - sh);

    // уменьшенная копия: SS пикселей на шаг
    const cw = Math.max(4, Math.round((W / P) * SS)), ch = Math.max(4, Math.round((H / P) * SS));
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    const k = cw / sw; // пикселей уменьшенной копии на пиксель исходника
    const blurPx = o.blur * SS;
    g.filter = blurPx > 0.05 ? `blur(${blurPx.toFixed(2)}px)` : 'none';
    // рисуем с запасом за краями, чтобы размытие не темнило рамку
    const m = Math.ceil(blurPx * 3) / k;
    const ex0 = Math.max(0, sx - m), ey0 = Math.max(0, sy - m);
    const ex1 = Math.min(iw, sx + sw + m), ey1 = Math.min(ih, sy + sh + m);
    g.drawImage(img, ex0, ey0, ex1 - ex0, ey1 - ey0, (ex0 - sx) * k, (ey0 - sy) * k, (ex1 - ex0) * k, (ey1 - ey0) * k);
    g.filter = 'none';
    const px = g.getImageData(0, 0, cw, ch).data;

    const xs = new Float32Array(n), ys = new Float32Array(n);
    const AF = new Float32Array(n); // доля пикселей клетки цвета акцентной детали
    let akr = -999, akg = 0, akb = 0;
    if (o.accentKey && o.accentTol > 0) { const h = parseInt(o.accentKey.replace('#', ''), 16); akr = h >> 16; akg = (h >> 8) & 255; akb = h & 255; }
    const akTol = o.accentTol * 441.7;
    const L = new Float32Array(n), R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n), A = new Float32Array(n);
    let i = 0;
    for (let r = 0; r < rows; r++) {
      const y = rowStep / 2 + r * rowStep;
      const off = hex && r % 2 ? P / 2 : 0;
      for (let q = 0; q < cols; q++, i++) {
        const x = P / 2 + q * P + off - (hex ? P / 4 : 0);
        xs[i] = x; ys[i] = y;
        const cx = (x / P) * SS, cy = (y / P) * SS;
        let rr = 0, gg = 0, bb = 0, aa = 0, cnt = 0;
        const x0 = Math.max(0, Math.floor(cx - SS / 2)), x1 = Math.min(cw, Math.ceil(cx + SS / 2));
        const y0 = Math.max(0, Math.floor(cy - SS / 2)), y1 = Math.min(ch, Math.ceil(cy + SS / 2));
        for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
          const j = (yy * cw + xx) * 4; rr += px[j]; gg += px[j + 1]; bb += px[j + 2]; aa += px[j + 3]; cnt++;
          if (akr > -999 && Math.hypot(px[j] - akr, px[j + 1] - akg, px[j + 2] - akb) < akTol) AF[i]++;
        }
        AF[i] /= cnt || 1;
        cnt = cnt || 1;
        R[i] = rr / cnt; G[i] = gg / cnt; B[i] = bb / cnt; A[i] = aa / cnt / 255;
        L[i] = (0.2126 * R[i] + 0.7152 * G[i] + 0.0722 * B[i]) / 255;
      }
    }

    const L0 = Float32Array.from(L); // сырая яркость — для тона внутри фигуры
    // авто-уровни по перцентилям 2/98
    const sorted = Array.from(L).sort((a, b) => a - b);
    const lo = sorted[Math.floor(n * 0.02)], hi = sorted[Math.floor(n * 0.98)];
    for (let j = 0; j < n; j++) L[j] = clamp((L[j] - lo) / ((hi - lo) || 1));

    // локальный контраст: L += k * (L - среднее по окрестности 7×7)
    if (o.local > 0) {
      const Lb = boxBlur(L, cols, rows, 3);
      for (let j = 0; j < n; j++) L[j] = clamp(L[j] + o.local * (L[j] - Lb[j]));
    }
    // контраст и гамма
    for (let j = 0; j < n; j++) {
      let v = (L[j] - 0.5) * (1 + o.contrast) + 0.5;
      L[j] = Math.pow(clamp(v), o.gamma);
    }

    // контуры по Собелю
    const E = new Float32Array(n);
    if (o.edge > 0) {
      for (let r = 1; r < rows - 1; r++) for (let q = 1; q < cols - 1; q++) {
        const j = r * cols + q;
        const gx = L[j - cols + 1] + 2 * L[j + 1] + L[j + cols + 1] - L[j - cols - 1] - 2 * L[j - 1] - L[j + cols - 1];
        const gy = L[j + cols - 1] + 2 * L[j + cols] + L[j + cols + 1] - L[j - cols - 1] - 2 * L[j - cols] - L[j - cols + 1];
        E[j] = Math.hypot(gx, gy);
      }
      const es = Array.from(E).sort((a, b) => a - b)[Math.floor(n * 0.97)] || 1;
      for (let j = 0; j < n; j++) E[j] = clamp(E[j] / es);
    }

    // маска фигуры
    const M = new Float32Array(n).fill(1);
    const toneOf = (j) => (o.tone === 'dark' ? 1 - L[j] : L[j]);
    if (o.mode === 'silhouette') {
      for (let j = 0; j < n; j++) M[j] = smooth(o.th - o.soft, o.th + o.soft, toneOf(j));
      cleanMask(M, cols, rows);
    } else if (o.mode === 'alpha') {
      for (let j = 0; j < n; j++) M[j] = smooth(o.th - o.soft, o.th + o.soft, A[j]);
    } else if (o.mode === 'cutout') {
      let kr, kg, kb;
      if (o.key && o.key !== 'auto') { const h = parseInt(o.key.replace('#', ''), 16); kr = h >> 16; kg = (h >> 8) & 255; kb = h & 255; }
      else { // медиана цвета по рамке кадра
        const br = [], bgc = [], bbl = [];
        for (let j = 0; j < n; j++) { const q = j % cols, r = (j / cols) | 0; if (q < 2 || r < 2 || q >= cols - 2 || r >= rows - 2) { br.push(R[j]); bgc.push(G[j]); bbl.push(B[j]); } }
        const med = (a) => a.sort((x, y) => x - y)[a.length >> 1];
        kr = med(br); kg = med(bgc); kb = med(bbl);
      }
      for (let j = 0; j < n; j++) {
        const d = Math.hypot(R[j] - kr, G[j] - kg, B[j] - kb) / 441.7;
        M[j] = smooth(o.th - o.soft, o.th + o.soft, d);
      }
      cleanMask(M, cols, rows);
    }

    // тон внутри фигуры: свои уровни по клеткам маски, иначе фигура плоская
    const T = new Float32Array(n);
    const masked = o.mode === 'silhouette' || o.mode === 'cutout' || o.mode === 'alpha';
    if (masked) {
      const inside = [];
      const dk = (o.tone === 'dark') !== (o.inner === 'invert');
      const raw = (j) => (dk ? 1 - L0[j] : L0[j]);
      for (let j = 0; j < n; j++) if (M[j] > 0.5) inside.push(raw(j));
      inside.sort((a, b) => a - b);
      const tl = inside[Math.floor(inside.length * 0.05)] || 0, thi = inside[Math.floor(inside.length * 0.95)] || 1;
      for (let j = 0; j < n; j++) T[j] = Math.pow(clamp((raw(j) - tl) / ((thi - tl) || 1)), o.gamma);
    }

    // тон точки
    const V = new Float32Array(n);
    for (let j = 0; j < n; j++) {
      let v;
      if (o.mode === 'dark') v = 1 - L[j];
      else if (o.mode === 'light') v = L[j];
      else v = M[j] * (1 - o.shade + o.shade * T[j]);
      v = clamp(v + o.edge * E[j] * (masked ? M[j] : 1));
      // растушёвка краёв
      const x = xs[j], y = ys[j];
      if (o.fade > 0) v *= smooth(0, o.fade, Math.min(x / W, (W - x) / W, y / H, (H - y) / H));
      if (o.fadeL > 0) v *= smooth(0, o.fadeL, x / W);
      // отсечка и пол размера
      if (v < o.cut) v = 0;
      else {
        v = o.minDot + (1 - o.minDot) * (v - o.cut) / ((1 - o.cut) || 1);
        if (o.levels > 1) v = Math.max(1 / o.levels, Math.round(v * o.levels) / o.levels);
      }
      V[j] = v;
    }
    // фон вторым планом и акцентная деталь
    const BG = new Float32Array(n), AC = new Uint8Array(n);
    if (masked && o.bg > 0) for (let j = 0; j < n; j++) {
      if (V[j] > 0) continue;
      let b = (1 - M[j]) * o.bg * (o.tone === 'dark' ? L[j] : 1 - L[j]);
      if (o.fade > 0) b *= smooth(0, o.fade, Math.min(xs[j] / W, (W - xs[j]) / W, ys[j] / H, (H - ys[j]) / H));
      if (o.fadeL > 0) b *= smooth(0, o.fadeL, xs[j] / W);
      BG[j] = b < 0.1 ? 0 : Math.round(b * 3) / 3 * 0.55; // три ступени, не крупнее половины площади
    }
    // акцент только внутри фигуры: у клетки и четырёх соседей маска > 0.5 (край силуэта на цветном фоне не считается)
    const inner = (j) => { const q = j % cols; return M[j] > 0.5 && q > 0 && q < cols - 1 && j >= cols && j < n - cols && M[j - 1] > 0.5 && M[j + 1] > 0.5 && M[j - cols] > 0.5 && M[j + cols] > 0.5; };
    // дыры силуэта (очки, просветы): клетки вне маски, до которых нельзя дойти от рамки
    let hole = null;
    if (masked && o.accentKey && o.accentTol > 0) {
      hole = new Uint8Array(n).fill(1);
      const st = [];
      for (let j = 0; j < n; j++) { const q = j % cols, r = (j / cols) | 0; if ((q === 0 || r === 0 || q === cols - 1 || r === rows - 1) && M[j] <= 0.5) { hole[j] = 0; st.push(j); } }
      for (let j = 0; j < n; j++) if (M[j] > 0.5) hole[j] = 0;
      while (st.length) {
        const j = st.pop(), q = j % cols;
        const nb = [q > 0 ? j - 1 : -1, q < cols - 1 ? j + 1 : -1, j - cols, j + cols];
        for (const k of nb) if (k >= 0 && k < n && hole[k] && M[k] <= 0.5) { hole[k] = 0; st.push(k); }
      }
    }
    // крупные дыры — это просветы фона, а не деталь: оставляем только мелкие (до holeMax клеток)
    if (hole) {
      const seen = new Uint8Array(n);
      for (let j = 0; j < n; j++) if (hole[j] && !seen[j]) {
        const comp = [j], st = [j]; seen[j] = 1;
        while (st.length) { const a = st.pop(), q = a % cols; for (const k of [q > 0 ? a - 1 : -1, q < cols - 1 ? a + 1 : -1, a - cols, a + cols]) if (k >= 0 && k < n && hole[k] && !seen[k]) { seen[k] = 1; st.push(k); comp.push(k); } }
        if (comp.length > o.holeMax) comp.forEach((k) => { hole[k] = 0; });
      }
    }
    if (o.accentKey && o.accentTol > 0) for (let j = 0; j < n; j++) if (AF[j] > 0.2 && (!masked || inner(j) || hole[j])) { AC[j] = 1; V[j] = Math.max(V[j], 0.75); }
    return { W, H, P, cols, rows, n, xs, ys, v: V, bgv: BG, acc: AC, L, M, E, size: o.size, shape: o.shape, opt: o };
  }

  function boxBlur(src, cols, rows, rad) {
    const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
    for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
      let s = 0, c = 0;
      for (let d = -rad; d <= rad; d++) { const qq = q + d; if (qq >= 0 && qq < cols) { s += src[r * cols + qq]; c++; } }
      tmp[r * cols + q] = s / c;
    }
    for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
      let s = 0, c = 0;
      for (let d = -rad; d <= rad; d++) { const rr = r + d; if (rr >= 0 && rr < rows) { s += tmp[rr * cols + q]; c++; } }
      out[r * cols + q] = s / c;
    }
    return out;
  }

  // убрать одиночные клетки маски и залатать одиночные дыры
  function cleanMask(M, cols, rows) {
    const b = Uint8Array.from(M, (v) => (v > 0.5 ? 1 : 0));
    for (let r = 1; r < rows - 1; r++) for (let q = 1; q < cols - 1; q++) {
      const j = r * cols + q;
      let s = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) s += b[j + dy * cols + dx];
      if (b[j] && s <= 1) M[j] = 0;
      else if (!b[j] && s >= 7) M[j] = Math.max(M[j], 0.8);
    }
  }

  /* ---------- отрисовка ---------- */
  const SQRT_PI = Math.sqrt(Math.PI), D_K = Math.sqrt(Math.PI / 2);
  // рисует n точек одним путём; r — радиус «круга равной площади»
  function dots(ctx, xs, ys, rs, n, shape, P) {
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const r = rs[i];
      if (r < 0.35) continue;
      const x = xs[i], y = ys[i];
      if (shape === 'square') { const s = r * SQRT_PI; ctx.rect(x - s / 2, y - s / 2, s, s); }
      else if (shape === 'diamond') { const d = r * D_K; ctx.moveTo(x, y - d); ctx.lineTo(x + d, y); ctx.lineTo(x, y + d); ctx.lineTo(x - d, y); ctx.closePath(); }
      else if (shape === 'dash') { const w = P * 0.86, h = Math.min(P * 0.9, (Math.PI * r * r) / w); ctx.rect(x - w / 2, y - h / 2, w, h); }
      else { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 6.2832); }
    }
    ctx.fill();
  }

  // радиусы поля по тону: площадь точки пропорциональна тону
  function radii(f, mul = 1) {
    const out = new Float32Array(f.n), k = (f.P / 2) * f.size * mul;
    for (let i = 0; i < f.n; i++) out[i] = f.v[i] > 0 ? Math.sqrt(f.v[i]) * k : 0;
    return out;
  }

  // color — основной цвет; opts.bg — цвет фона второго плана; opts.accent — цвет акцентной детали
  function draw(ctx, f, color, opts = {}) {
    const shape = opts.shape || f.shape, rs = opts.rs || radii(f);
    if (opts.bg && f.bgv) {
      const k = (f.P / 2) * f.size, rb = new Float32Array(f.n);
      for (let i = 0; i < f.n; i++) rb[i] = f.bgv[i] > 0 ? Math.sqrt(f.bgv[i]) * k : 0;
      ctx.fillStyle = opts.bg; dots(ctx, f.xs, f.ys, rb, f.n, shape, f.P);
    }
    if (opts.accent && f.acc) {
      const ra = new Float32Array(f.n), rm = new Float32Array(f.n);
      for (let i = 0; i < f.n; i++) { if (f.acc[i]) ra[i] = rs[i]; else rm[i] = rs[i]; }
      ctx.fillStyle = color; dots(ctx, f.xs, f.ys, rm, f.n, shape, f.P);
      ctx.fillStyle = opts.accent; dots(ctx, f.xs, f.ys, ra, f.n, shape, f.P);
      return;
    }
    ctx.fillStyle = color;
    dots(ctx, f.xs, f.ys, rs, f.n, shape, f.P);
  }

  // только видимые точки — для частиц
  function points(f) {
    const rs = radii(f), idx = [];
    for (let i = 0; i < f.n; i++) if (rs[i] >= 0.35) idx.push(i);
    const m = idx.length, x = new Float32Array(m), y = new Float32Array(m), r = new Float32Array(m), v = new Float32Array(m);
    idx.forEach((j, k) => { x[k] = f.xs[j]; y[k] = f.ys[j]; r[k] = rs[j]; v[k] = f.v[j]; });
    return { n: m, x, y, r, v, P: f.P, shape: f.shape };
  }

  /* ---------- шрифт табло 5×7 ---------- */
  const GLYPH = {
    '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
    '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
    '3': ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
    '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
    '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
    '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
    '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
    '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
    '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
    ':': ['0', '0', '1', '0', '1', '0', '0'],
    '.': ['0', '0', '0', '0', '0', '0', '1'],
    '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
    '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
    ' ': ['00', '00', '00', '00', '00', '00', '00'],
    '▲': ['00000', '00100', '01110', '11111', '00000', '00000', '00000'],
    '▼': ['00000', '00000', '11111', '01110', '00100', '00000', '00000'],
  };
  // строка -> массив столбцов {on[7]}; между символами 1 пустой столбец
  function glyphCols(str) {
    const out = [];
    [...str].forEach((ch, ci) => {
      const g = GLYPH[ch] || GLYPH[' '];
      for (let c = 0; c < g[0].length; c++) out.push({ ch: ci, bits: g.map((row) => row[c] === '1') });
      out.push({ ch: ci, bits: [0, 0, 0, 0, 0, 0, 0].map(() => false), gap: true });
    });
    out.pop();
    return out;
  }

  /* ---------- шум для рассыпания ---------- */
  function hash(i) { let x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  /* ---------- петля: живёт, только пока карточка видна ---------- */
  function loop(el, tick) {
    let raf = 0, on = false, t0 = 0;
    const frame = (t) => { if (!on) return; if (!t0) t0 = t; tick(t - t0, t); raf = requestAnimationFrame(frame); };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !on) { on = true; raf = requestAnimationFrame(frame); }
      else if (!e.isIntersecting && on) { on = false; cancelAnimationFrame(raf); }
    }, { threshold: 0.05 });
    io.observe(el);
    return { stop() { on = false; cancelAnimationFrame(raf); io.disconnect(); } };
  }

  window.DOTS = { MOTION, bezier, ease, easeMove, reduced, celebrate, clamp, smooth, load, setup, DEFAULTS, field, draw, dots, radii, points, glyphCols, GLYPH, hash, loop };
})();
