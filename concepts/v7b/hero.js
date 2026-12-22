/* TILT v7b «Зал»: копия lab/v6/hero.js. Отличия: герои стоят по бокам лицом к матчу (duel), пара из Доты разрезана
   на две фигуры, слова нет, фон сцены подкрашен цветом игры и меняется вместе с полётом камеры, за текстом поле точек гаснет.
   TILT v6: копия lab/v5/hero.js, другие пары героев (cs2: Phoenix и спецназ, dota: дуэт одной вырезкой, lol: Твистед Фейт и Джинкс).
   TILT v5 — hero-постер: широкая панорама из слоёв, Canvas 2D, без библиотек.

   Мир: три зоны слева направо (CS2, Dota 2, LoL). Слои каждой зоны от дальнего к ближнему:
   поле точек (0.3) → огромное слово в точку (0.5) → косые полосы (0.7) → лицо в противогазе (0.85) → персонаж (1.0).
   Числа в скобках — скорость слоя при панораме. Камера — точечная (pinhole): слой стоит на глубине d=(1-k)/k,
   поэтому в наезде на зону скорости ровно k, а в общем плане слои почти совпадают.

   Раскладка задаётся «как видно в наезде на зону» в px при высоте hero 760 (центр зоны = 0 по x).
   Персонажи: серые пиксели тени → чёрный, поверх точки цвета зоны на ровной сетке 45°, шаг 6.5 px.
   Эти точки — частицы с отталкиванием от курсора и пружиной возврата. Плоская часть слоя готовится один раз.

   Переход камеры 900 мс easeMove, кадр плавный. Эффекты зависят от скорости камеры s (0..1), поэтому растут
   к середине пути и спадают к концу: разъезд цветной и чёрной формы по ходу движения, шлейф из силуэтов,
   линии скорости из точек, раздувание точек, инерция слоёв. При прибытии формы чуть проскакивают и встают
   в приводку. ?fx=-smear,-lines,-split,-bloom,-impact,-lag выключает отдельные эффекты, ?fx=none — все.
   Высота полосы меняется вместе с карточкой: холст перерисовывается в ResizeObserver до показа кадра.
   prefers-reduced-motion: мгновенная смена с растворением 200 мс, без параллакса и отталкивания. */
(function () {
  'use strict';

  /* ---------- движение: кривые и шкала проекта (tokens.css --ease, v4 easeMove) ---------- */
  const MOTION = {
    ease: [0.2, 0.7, 0.2, 1],        // --ease: появления, схождение слоёв
    easeMove: [0.77, 0, 0.175, 1],   // перемещение камеры
    dur: { dissolve: 200, scene: 900, impact: 300 },
    // сила эффектов s(p) по ходу перехода: растёт с первых кадров, пик на 60% пути, ровно 0 в момент остановки
    sPeakAt: 0.6,
    misregPx: 12,        // разъезд цветной и чёрной формы при s = 1
    lagPx: 26,           // инерция слоёв при s = 1: ближние отстают, дальние забегают
    // курсор: слои расходятся по глубине, цветная форма чуть съезжает с чёрной
    parPx: 24, mouseMisPx: 10,   // курсор у края полосы: цвет и чёрный разъезжаются на 10 px, как на пике перехода
  };
  // ?fx=-lines,-smear — выключить отдельные эффекты для сравнения
  const FX = { split: 1, smear: 1, lines: 1, bloom: 1, impact: 0, lag: 1, mouse: 0 };   // mouse — разъезд цветов от курсора, выключен по просьбе Сергея (параллакс остаётся)
  (new URLSearchParams(location.search).get('fx') || '').split(',').forEach((t) => {
    t = t.trim(); if (!t) return;
    const off = t[0] === '-', k = off ? t.slice(1) : t;
    if (k === 'none') { for (const n in FX) FX[n] = 0; return; }
    if (k in FX) FX[k] = off ? 0 : 1;
  });
  function bezier(x1, y1, x2, y2) {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const N = 256, tab = new Float32Array(N + 1);
    for (let i = 0; i <= N; i++) {
      const x = i / N; let t = x;
      for (let k = 0; k < 8; k++) {
        const e = ((ax * t + bx) * t + cx) * t - x, d = (3 * ax * t + 2 * bx) * t + cx;
        if (Math.abs(e) < 1e-6 || Math.abs(d) < 1e-6) break;
        t -= e / d;
      }
      tab[i] = ((ay * t + by) * t + cy) * t;
    }
    return (x) => { if (x <= 0) return 0; if (x >= 1) return 1; const f = x * N, i = f | 0; return tab[i] + (tab[i + 1] - tab[i]) * (f - i); };
  }
  const ease = bezier(...MOTION.ease), easeMove = bezier(...MOTION.easeMove);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (a, b, x) => { const t = clamp((x - a) / ((b - a) || 1e-6), 0, 1); return t * t * (3 - 2 * t); };
  const reducedMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  const isReduced = () => reducedMQ.matches;

  function hex(h) { const v = parseInt(h.slice(1), 16); return [v >> 16, (v >> 8) & 255, v & 255]; }
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  const rgb = (c) => 'rgb(' + c.map((v) => v | 0).join(',') + ')';

  /* ---------- мир ---------- */
  const REF_H = 760;           // высота hero, в которой задана раскладка
  let ZS = 3400;             // шаг между центрами зон (мир = px наезда); сосед не заходит в кадр 1440
  const PANW = 2 * ZS + 1050;  // ширина панорамы для общего плана
  const K = { field: 0.3, word: 0.5, stripe: 0.7, mask: 0.85, fig: 1 };
  const D = {}; for (const n in K) D[n] = (1 - K[n]) / K[n];
  const BG = '#1C1F26', INK = [12, 11, 10];
  const ART = '../../art/v5-layers/';
  const DOT_STEP = 6.5, REPEL_R = 90, PAR_PX = MOTION.parPx;
  const FADE_G = 13;          // шаг полутонового затухания срезанных краёв (px картинки, по диагонали)
  const GOLD = '#D9B15A';

  // полоса: [x1, y1, x2, y2, толщина, стиль] — от острия к острию, в px наезда
  // d: место фигуры в px сцены 1440x304: h — высота всей фигуры, top — верх, x — сдвиг от общего места; m — то же для телефона
  const CUT = [[1090, 0], [1170, 92], [1050, 148], [930, 216], [824, 342], [890, 396], [904, 440], [926, 482], [902, 540], [906, 690], [960, 770], [960, 1000]];
  const ZONES = [
    { id: 'cs2', x: -ZS, accent: '#FF7A2A', tint: '#3B2318', stripes: [],
      mask: { src: 'gasmask', fade: {}, d: { h: 452, top: 6, x: 6 }, m: { h: 184, top: 8, x: -12 } },
      fig: { src: 'phoenix', fade: {}, d: { h: 690, top: 14, x: 0 }, m: { h: 312, top: 6, x: 6 } } },
    { id: 'dota', x: 0, accent: '#F0444B', tint: '#3A1A20', stripes: [],
      mask: { src: 'dota-duo', cut: 'l', box: [0, 1090], fade: {}, d: { h: 540, top: -8, x: -14 }, m: { h: 224, top: 0, x: -23 },
        keep: { clean: [[410, 20, 800, 400]], cov: 0.8, size: 0.8 } },
      fig: { src: 'dota-duo', cut: 'r', box: [824, 1676], fade: {}, d: { h: 540, top: -18, x: 8 }, m: { h: 212, top: -2, x: 14 },
        keep: { clean: [[306, 50, 556, 360]], cov: 0.8, size: 0.8 } } },
    { id: 'lol', x: ZS, accent: '#9C7FF0', gold: GOLD, tint: '#2A2347', stripes: [],
      mask: { src: 'twisted-fate', fade: {}, d: { h: 590, top: 6, x: 0 }, m: { h: 240, top: 6, x: -14 } },
      fig: { src: 'jinx', fade: {}, d: { h: 690, top: 8, x: 0 }, m: { h: 276, top: 6, x: 18 } } },
  ];
  // косые полосы за героями, px от центра сцены: [x1, y1, x2, y2, толщина, стиль]
  const STRIPES = [[-900, 330, -300, -70, 170, 'slab'], [-800, 330, -330, 10, 40, 'dots'], [300, 330, 900, -70, 170, 'slab'], [330, 300, 800, -30, 40, 'dots']];
  // вырезка из общей картинки: своя половина по ломаной CUT
  function cutImg(im, sp) {
    if (!sp.box) return im;
    const [x0, x1] = sp.box, h = im.naturalHeight, c = canvas(x1 - x0, h), x = c.getContext('2d');
    x.translate(-x0, 0); x.beginPath();
    CUT.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py)));
    if (sp.cut === 'l') { x.lineTo(0, h); x.lineTo(0, 0); } else { x.lineTo(im.naturalWidth, h); x.lineTo(im.naturalWidth, 0); }
    x.closePath(); x.clip(); x.drawImage(im, 0, 0);
    c.naturalWidth = c.width; c.naturalHeight = c.height; return c;
  }
  const ZONE_BY_ID = { cs2: 0, dota: 1, lol: 2 };
  const STATES = ['cs2', 'dota', 'lol'];   // «Все игры» с постером сняты 05.12, архив: design/_archive/v5-all-poster

  /* ---------- картинки → печатные формы ---------- */
  function loadImg(src) {
    return new Promise((res, rej) => {
      const im = new Image(); im.decoding = 'async';
      im.onload = () => res(im); im.onerror = () => rej(new Error('hero v5: не загрузилась ' + src)); im.src = src;
    });
  }
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }

  /* Делит слой на две формы: «чёрная» (белое + чёрное, тени и цвет под ней залиты чёрным) и «цветная» (цвет зоны).
     Серые пиксели тени запоминаются в карте тона для полутона. */
  function makePlates(img, accentHex, goldHex, fade, keepColor) {
    const w = img.naturalWidth, h = img.naturalHeight;
    const src = canvas(w, h), sx = src.getContext('2d', { willReadFrequently: true });
    sx.drawImage(img, 0, 0);
    const d = sx.getImageData(0, 0, w, h).data;
    // три формы: «ложе» — тени (чёрное, на нём точки), цельная часть (контур, белое, чёрное) и цвет поверх.
    // Порядок рисования ложе → точки → цельная → цвет: точки видны только в тенях и уходят под цельные части.
    const keyC = canvas(w, h), colC = canvas(w, h), bedC = canvas(w, h);
    const kx = keyC.getContext('2d'), cx = colC.getContext('2d'), bx = bedC.getContext('2d');
    const kd = kx.createImageData(w, h), cd = cx.createImageData(w, h), bd = bx.createImageData(w, h);
    const K8 = kd.data, C8 = cd.data, B8 = bd.data;
    const gray = new Uint8Array(w * h);      // 0 — не тень; иначе 1 + тон*254
    const alpha = new Uint8Array(w * h);     // альфа с учётом затуханий срезанных краёв
    const acc = hex(accentHex), Lref = Math.min(0.5, (0.2126 * acc[0] + 0.7152 * acc[1] + 0.0722 * acc[2]) / 255), gold = goldHex ? hex(goldHex) : null;
    const fb = fade.b || 0, fl = fade.l || 0, ft = fade.t || 0, fr = fade.r || 0;
    for (let y = 0; y < h; y++) {
      const fy = (fb ? smooth(1, 1 - fb, y / h) : 1) * (ft ? smooth(0, ft, y / h) : 1);
      for (let x = 0; x < w; x++) {
        const p = y * w + x, i = p * 4;
        let a = d[i + 3]; if (a < 6) continue;
        const f = fy * (fl ? smooth(0, fl, x / w) : 1) * (fr ? smooth(1, 1 - fr, x / w) : 1);
        if (f < 0.999) {
          // срезанный край уходит не в прозрачность, а полутоном: точки сетки 45° мельчают к краю
          const gx = (x + y) / FADE_G, gy = (x - y) / FADE_G;
          const dx = gx - Math.round(gx), dy = gy - Math.round(gy), dd = (dx * dx + dy * dy) * 2;
          a = Math.round(a * clamp((f - dd) * 6 + 0.5, 0, 1));
        }
        if (a < 4) continue;
        alpha[p] = a;
        const r = d[i], g = d[i + 1], b = d[i + 2];
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = (mx - mn) / 255;
        const L = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        if (sat < 0.11) {
          if (L > 0.25 && L < 0.72) {                 // тень → чёрное ложе (или родной серый) + тон для точек
            B8[i] = keepColor ? r : INK[0]; B8[i + 1] = keepColor ? g : INK[1]; B8[i + 2] = keepColor ? b : INK[2]; B8[i + 3] = a;
            gray[p] = 1 + Math.round(L * 254);
          } else {                                    // чёрное и белое — плоско, как есть
            K8[i] = r; K8[i + 1] = g; K8[i + 2] = b; K8[i + 3] = a;
          }
        } else if (keepColor) {                       // постер «Все игры»: цвет как нарисован
          K8[i] = r; K8[i + 1] = g; K8[i + 2] = b; K8[i + 3] = a;
        } else {                                      // цвет зоны: под ним чёрный, сверху ровный цвет зоны с тоном
          K8[i] = INK[0]; K8[i + 1] = INK[1]; K8[i + 2] = INK[2]; K8[i + 3] = a;
          let base = acc;
          if (gold) {                                  // у LoL жёлтые мелочи (глаза) — в золото
            const hue = rgbHue(r, g, b);
            if (hue > 30 && hue < 70) base = gold;
          }
          const t = clamp(L / Lref, 0.55, 1.35);
          const c = t < 1 ? [base[0] * t, base[1] * t, base[2] * t] : mix(base, [255, 255, 255], (t - 1) * 0.5);
          C8[i] = c[0]; C8[i + 1] = c[1]; C8[i + 2] = c[2]; C8[i + 3] = a;
        }
      }
    }
    kx.putImageData(kd, 0, 0); cx.putImageData(cd, 0, 0); bx.putImageData(bd, 0, 0);
    // силуэт цвета зоны в половину размера: из него «шлейф» персонажа на скорости
    const silC = canvas(w / 2, h / 2), sl = silC.getContext('2d');
    sl.drawImage(bedC, 0, 0, silC.width, silC.height);
    sl.drawImage(keyC, 0, 0, silC.width, silC.height);
    sl.globalCompositeOperation = 'source-in'; sl.fillStyle = accentHex; sl.fillRect(0, 0, silC.width, silC.height);
    return { w, h, key: mips(keyC), col: mips(colC), bed: mips(bedC), sil: mips(silC), gray, alpha };
  }
  // уменьшенные копии форм: общий план не пережимает картинку 1500 px в каждом кадре
  function mips(c0) {
    const out = [c0];
    let c = c0;
    while (c.width > 260) {
      const n = canvas(c.width / 2, c.height / 2), x = n.getContext('2d');
      x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, n.width, n.height);
      out.push(n); c = n;
    }
    return out;
  }
  function rgbHue(r, g, b) {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), c = mx - mn; if (!c) return 0;
    let hh = mx === r ? ((g - b) / c) % 6 : mx === g ? (b - r) / c + 2 : (r - g) / c + 4;
    hh *= 60; return hh < 0 ? hh + 360 : hh;
  }

  /* Полутон тени: ровная сетка под 45°, ближайший сосед на расстоянии step (px картинки).
     Радиус — от доли тени в окрестности (точки мельчают к краю тени) и от тона. */
  function buildDots(pl, step, keep) {
    const { w, h, gray, alpha } = pl;
    const s = step / Math.SQRT2;
    const xs = [], ys = [], rs = [];
    const inner = step * 0.22, outer = step * 0.85;
    for (let j = 0, y = s * 0.5; y < h; j++, y += s) {
      for (let x = (j & 1) ? s : 0; x < w; x += 2 * s) {
        // ворота: центр клетки должен быть тенью
        let gIn = 0;
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          const px = (x + ox * inner) | 0, py = (y + oy * inner) | 0;
          if (px >= 0 && py >= 0 && px < w && py < h && gray[py * w + px]) gIn++;
        }
        if (gIn < 5) continue;
        let cov = 0, tone = 0, nt = 0;
        for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) {
          const px = (x + ox * outer * 0.5) | 0, py = (y + oy * outer * 0.5) | 0;
          if (px < 0 || py < 0 || px >= w || py >= h) continue;
          const q = py * w + px, g = gray[q];
          if (g) { cov += alpha[q] / 255; tone += (g - 1) / 254; nt++; }
        }
        cov /= 25; if (!nt) continue;
        if (keep && (cov < keep.cov || keep.clean.some((c) => x > c[0] && x < c[2] && y > c[1] && y < c[3]))) continue;
        const L = tone / nt;
        const r = (keep ? keep.size : 1) * 0.5 * step * 0.96 * Math.sqrt(cov) * (0.78 + 0.22 * clamp((L - 0.3) / 0.3, 0, 1));
        if (r < step * 0.1) continue;
        xs.push(x); ys.push(y); rs.push(r);
      }
    }
    const n = xs.length;
    return {
      step, n, x: Float32Array.from(xs), y: Float32Array.from(ys), r: Float32Array.from(rs),
      ox: new Float32Array(n), oy: new Float32Array(n), vx: new Float32Array(n), vy: new Float32Array(n), settled: true,
    };
  }

  /* Огромное слово: жирный шрифт во внеэкранный холст наискось → сэмплирование в точки на ровной сетке. */
  function buildWord(zone, family) {
    const W = zone.word.w, rot = zone.word.rot * Math.PI / 180;
    const m = canvas(10, 10).getContext('2d');
    m.font = '900 400px ' + family;
    const met = m.measureText(zone.word.text);
    const fs = 400 * W / met.width;
    const asc = met.actualBoundingBoxAscent * fs / 400, desc = met.actualBoundingBoxDescent * fs / 400;
    const H = asc + desc;
    const cs = Math.abs(Math.cos(rot)), sn = Math.abs(Math.sin(rot));
    const bw = Math.ceil(W * cs + H * sn + 40), bh = Math.ceil(W * sn + H * cs + 40);
    const mc = canvas(bw, bh), mx = mc.getContext('2d', { willReadFrequently: true });
    mx.translate(bw / 2, bh / 2); mx.rotate(rot);
    mx.font = '900 ' + fs.toFixed(1) + 'px ' + family; mx.textAlign = 'center'; mx.textBaseline = 'alphabetic';
    mx.fillStyle = '#fff'; mx.fillText(zone.word.text, 0, (asc - desc) / 2);
    const md = mx.getImageData(0, 0, bw, bh).data;
    const SPR = 2, step = 7, s = step / Math.SQRT2;
    const spr = canvas(bw * SPR, bh * SPR), sx = spr.getContext('2d');
    sx.scale(SPR, SPR); sx.fillStyle = zone.accent; sx.beginPath();
    const dirx = Math.cos(rot), diry = Math.sin(rot);
    let n = 0;
    for (let j = 0, y = s * 0.5; y < bh; j++, y += s) {
      for (let x = (j & 1) ? s : 0; x < bw; x += 2 * s) {
        let cov = 0;
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          const px = (x + ox * 2) | 0, py = (y + oy * 2) | 0;
          if (px >= 0 && py >= 0 && px < bw && py < bh) cov += md[(py * bw + px) * 4 + 3];
        }
        cov /= 9 * 255; if (cov < 0.05) continue;
        // тон вдоль слова: к концу точки мельче, как растяжка в печати
        const along = ((x - bw / 2) * dirx + (y - bh / 2) * diry) / W + 0.5;
        const r = 0.5 * step * 0.92 * Math.sqrt(cov) * (1 - 0.42 * smooth(0.15, 1, along));
        if (r < 0.5) continue;
        sx.moveTo(x + r, y); sx.arc(x, y, r, 0, 6.2832); n++;
      }
    }
    sx.fill();
    return { spr: mips(spr), bw, bh, n };
  }

  /* ---------- сцена ---------- */
  function mount(root, opts) {
    opts = opts || {};
    const cv = opts.canvas || root.querySelector('canvas');
    const ctx0 = cv.getContext('2d', { alpha: false });
    let ctx = ctx0;
    // слой поверх карточки «Матч дня» (компьютер): персонаж заходит на её правый край, клики проходят насквозь
    const ov = opts.overlay || null, octx = ov ? ov.getContext('2d') : null;
    const btns = opts.buttons || Array.from(root.querySelectorAll('[data-game]'));
    const ptrEl = opts.pointerTarget || root;
    let Vw = 0, Vh = 0, dpr = 1, u = 1, narrow = false;
    let OX = 0, OY = 0, RW = 1;          // центр и ширина рамки, куда ставится зона (справа от карточки на сайте)
    let BLOCK = 320, CARD = -1;                       // правый край карточки «Матч дня» в px сцены (если страница его дала)
    let state = 'cs2';
    const cam = { cx: 0, cy: 380, z: 1 };
    let tr = null;                    // переход камеры
    let impactT0 = -1, impactDir = 1;   // «удар» при прибытии: формы отскакивают и встают в приводку
    const fxs = { v: 0, s: 0, dir: 1, lineOff: 0 };   // скорость камеры на экране (px/мс), её доля s и направление
    let lines = [];                      // линии скорости из точек, новый набор на каждый переход
    let dissolve = null;              // reduced motion: снимок прошлого кадра
    const snap = canvas(1, 1);
    const pointer = { x: -1e4, y: -1e4, sx: -1e4, sy: -1e4, in: false, str: 0, mx: 0, my: 0, cmx: 0, cmy: 0 };
    let raf = 0, last = 0, lastRender = 0, ready = false, visible = true;
    const stats = { renders: 0, dots: 0, ms: [], trans: [] };
    const figs = [];                  // { zone, layer:'mask'|'fig', spec, pl, levels:Map, lv }
    let fieldCols = null;             // цвета поля по зонам
    const words = [];

    /* --- раскладка --- */
    function measure() {
      const r = root.getBoundingClientRect();
      Vw = Math.max(1, Math.round(r.width)); Vh = Math.max(1, Math.round(r.height));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      narrow = false;                       // камера одна на всех ширинах: меняется только раскладка фигур
      u = Vh / REF_H; ZS = Vw * 0.95 / u; ZONES.forEach((z, n) => { z.x = (n - 1) * ZS; });
      frameFor(state);
      layoutPoster();
      cv.width = Math.round(Vw * dpr); cv.height = Math.round(Vh * dpr);
      if (ov) { ov.width = cv.width; ov.height = cv.height; }
      snap.width = cv.width; snap.height = cv.height;
    }
    function frameFor(st) {
      const z = opts.zone ? opts.zone(Vw, Vh, narrow, st) : null;
      const l = z ? z.l : 0, r = z ? z.r : Vw, t = z ? z.t : 0, b = z ? z.b : Vh;
      OX = (l + r) / 2; OY = (t + b) / 2; RW = Math.max(1, r - l);
      CARD = z && z.card != null ? z.card : -1;
    }
    /* Постер «Все игры» на компьютере: ровно во всю высоту полосы. Влезает справа от карточки — стоит
       посередине свободного места; не влезает — прижат к правому краю (6% уходят за край, там пасть
       ракетницы), а лишнее слева прячется под карточку. */
    function layoutPoster() {
      const small = Vw <= 900, half = opts.half ? opts.half() : 320;     // half — половина ширины текста в центре
      BLOCK = half;
      const X = small ? Math.max(137, Math.min(Vw / 2 - 50, 250)) : Math.min(540, Math.max(Vw / 2 - 206, half + 215)), kz = small ? 1 : Vh / 304;
      figs.forEach((g) => {
        const p = small ? g.spec0.m : g.spec0.d, s = g.layer === 'mask' ? -1 : 1;
        g.spec.cx = (s * X + p.x) / u; g.spec.top = p.top * kz / u; g.spec.h = p.h * kz / u;
      });
      const q = small ? 0.5 : 1, sh = small ? half - 20 : 0;
      ZONES.forEach((z) => { z.stripes = STRIPES.map((a) => [a[0] * q, a[1] * q, a[2] * q, a[3] * q, a[4] * q].map((v, n) => (v + (n % 2 === 0 && n < 4 && small ? Math.sign(v) * sh * 0.2 : 0)) / u).concat(a[5])); });
    }
    function zAll() { return narrow ? 0.62 : clamp(RW / (u * PANW), 0.25, 0.85); }
    // общий план: сверху полоса под слова, низ персонажей уходит в затухание
    function allTop() {
      const hv = Vh / (u * zAll());
      return -clamp((hv - 1000) * 0.85, 200, 560);
    }
    function target(st) {
      const zn = ZONES[ZONE_BY_ID[st]];
      if (narrow && opts.zone) return { cx: zn.x + zn.fig.cx + (zn.narrow.dx || 0), cy: zn.fig.top + ((opts.narrowCy && opts.narrowCy[zn.id]) || 300), z: opts.narrowZ || 0.55 };
      if (narrow) return { cx: zn.x + zn.narrow.focus, cy: Vh / (2 * u) - 70, z: 1 };
      // opts.wide[id] = { z, cy, dx }: свой кадр игры на компьютере (полоса v6), иначе общий наезд gameZ
      const w = (opts.wide && opts.wide[zn.id]) || {};
      const gz = w.z || opts.gameZ || 1;
      return { cx: zn.x + (w.dx || 0), cy: w.cy != null ? w.cy : Vh / (2 * u * gz), z: gz };
    }
    // масштаб слоя глубины d при текущей камере (экранные px на единицу мира)
    const scaleOf = (d) => u * cam.z / (1 + cam.z * d);
    // элемент зоны из «px наезда» в мир слоя k
    const wx = (zn, k, sx) => zn.x + sx / k;
    const wy = (k, sy) => REF_H / 2 + (sy - REF_H / 2) / k;
    function projX(X, S, r) { return OX + (X - cam.cx) * S - pointer.cmx * PAR_PX * r; }
    function projY(Y, S, r) { return OY + (Y - cam.cy) * S - pointer.cmy * PAR_PX * 0.5 * r; }

    /* --- уровни детализации точек персонажа: под наезд и под общий план --- */
    function figA(f, z) {   // px экрана на px картинки при зуме камеры z
      const k = K[f.layer], d = D[f.layer], S = u * z / (1 + z * d);
      return S * (f.spec.h / k) / f.pl.h;
    }
    function ensureLevels() {
      const wz = Object.values(opts.wide || {}).map((w) => w && w.z).filter(Boolean);
      const zs = Array.from(new Set([1, opts.gameZ || 1, opts.narrowZ || 0.55, 0.62, ...wz]));
      for (const f of figs) {
        f.lvA = zs.map((z) => figA(f, z));
        f.lvs = f.lvA.map((a) => {
          const step = Math.round((DOT_STEP / a) * 4) / 4;
          if (!f.levels.has(step)) f.levels.set(step, buildDots(f.pl, step, f.spec.keep));
          return f.levels.get(step);
        });
      }
    }

    /* --- поле точек --- */
    function buildFieldColors() {
      const BINS = 48, out = [];
      const cols = ZONES.map((z) => hex(z.accent));
      for (let b = 0; b <= BINS; b++) {
        const NZ = cols.length - 1, t = (b / BINS) * NZ, i = Math.min(NZ - 1, Math.floor(t)), f = smooth(0.25, 0.75, t - i);
        const c = mix(cols[i], cols[i + 1], f);
        out.push('rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',0.3)');
      }
      fieldCols = { BINS, out };
    }
    function drawField(shift, rMul) {
      const d = D.field, S = scaleOf(d), r = S / (u * cam.z);
      const gw = 16 / (u * K.field);                  // шаг сетки в мире поля: 16 px в наезде
      const sxS = S, X0 = cam.cx + (0 - OX + pointer.cmx * PAR_PX * r) / sxS, X1 = cam.cx + (Vw - OX + pointer.cmx * PAR_PX * r) / sxS;
      const Y0 = cam.cy + (0 - OY + pointer.cmy * PAR_PX * 0.5 * r) / sxS, Y1 = cam.cy + (Vh - OY + pointer.cmy * PAR_PX * 0.5 * r) / sxS;
      const i0 = Math.floor(X0 / gw) - 2, i1 = Math.ceil(X1 / gw) + 2, j0 = Math.floor(Y0 / gw) - 2, j1 = Math.ceil(Y1 / gw) + 2;
      const amp = gw * 0.62, rBase = 1.25 * S / (u * K.field) * u;
      const dent = pointer.str > 0.002, R = 150, R2 = R * R, px = pointer.sx, py = pointer.sy, str = pointer.str;
      const { BINS, out } = fieldCols, fgK = 1 / (u * cam.z);
      let bin = -1, n = 0;
      for (let i = i0; i <= i1; i++) {
        const baseX = i * gw;
        // цвет по положению в мире переднего плана — зоны перетекают
        const sxc = projX(baseX, S, r), fgX = cam.cx + (sxc - OX) * fgK;
        const b = clamp(Math.round(((fgX - ZONES[0].x) / (ZS * (ZONES.length - 1))) * BINS), 0, BINS);
        if (b !== bin) { if (bin >= 0) ctx.fill(); ctx.fillStyle = out[b]; ctx.beginPath(); bin = b; }
        for (let j = j0; j <= j1; j++) {
          const ux = i, vy = j;
          const w1 = Math.sin(vy * 0.16 + 2.4 * Math.sin(ux * 0.045 + vy * 0.02));
          const w2 = Math.sin(ux * 0.11 + 1.9 * Math.sin(vy * 0.07 + ux * 0.01));
          const X = baseX + amp * w1, Y = j * gw + amp * 0.7 * w2;
          let x = projX(X, S, r) + shift, y = projY(Y, S, r);
          if (x < -4 || y < -4 || x > Vw + 4 || y > Vh + 4) continue;
          const crest = 0.5 + 0.5 * Math.sin(ux * 0.07 + vy * 0.13 + 2.2 * w1);
          let rr = rBase * (0.35 + 0.95 * crest * crest) * rMul;
          if (dent) {
            const dx = x - px, dy = y - py, d2 = dx * dx + dy * dy;
            if (d2 < R2) { const dd = Math.sqrt(d2) || 1, f = 1 - dd / R; x += (dx / dd) * f * f * 22 * str; y += (dy / dd) * f * f * 22 * str; rr *= 1 - 0.65 * f * str; }
          }
          rr *= smooth(BLOCK - 60, BLOCK + 180, Math.abs(x - OX));
          if (rr < 0.35) continue;
          if (rr < 1.15 || tr) { const q = rr * 1.77; ctx.rect(x - q * 0.5, y - q * 0.5, q, q); }   // точка меньше пикселя: квадрат той же площади, растр в разы дешевле
          else { ctx.moveTo(x + rr, y); ctx.arc(x, y, rr, 0, 6.2832); }
          n++;
        }
      }
      if (bin >= 0) ctx.fill();
      return n;
    }

    /* --- полосы --- */
    const patCache = new Map();
    function dotPattern(col) {
      if (patCache.has(col)) return patCache.get(col);
      const T = 16, c = canvas(T, T), x = c.getContext('2d');      // плитка 8×8 css px при 2x
      x.fillStyle = col;
      x.beginPath(); x.arc(4, 4, 3.1, 0, 6.2832); x.arc(12, 12, 3.1, 0, 6.2832); x.fill();
      const p = ctx.createPattern(c, 'repeat'); patCache.set(col, p); return p;
    }
    function drawStripes(zn, off) {
      const vis = zoneVis(zn); if (vis < 0.01) return;
      ctx.globalAlpha = vis;
      const k = K.stripe, S = scaleOf(D.stripe), r = S / (u * cam.z);
      for (const st of zn.stripes) {
        const [x1, y1, x2, y2, t, style] = st;
        const ax = projX(wx(zn, k, x1), S, r) + off[0], ay = projY(wy(k, y1), S, r) + off[1];
        const bx = projX(wx(zn, k, x2), S, r) + off[0], by = projY(wy(k, y2), S, r) + off[1];
        const L = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / L, ny = (bx - ax) / L, hw = (t / k) * S * 0.5;
        if (Math.max(ax, bx) + hw < 0 || Math.min(ax, bx) - hw > Vw) continue;
        // осколок: острия на концах, широкая часть смещена — как рваные полосы у VCT
        const p1x = ax + (bx - ax) * 0.72 + nx * hw, p1y = ay + (by - ay) * 0.72 + ny * hw;
        const p2x = ax + (bx - ax) * 0.28 - nx * hw, p2y = ay + (by - ay) * 0.28 - ny * hw;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(p2x, p2y); ctx.lineTo(bx, by); ctx.lineTo(p1x, p1y); ctx.closePath();
        if (style === 'dots') {
          const p = dotPattern(zn.accent); const sc = Math.max(0.35, S / (u * K.stripe)) * u * 0.5;
          p.setTransform(new DOMMatrix([sc, 0, 0, sc, ax, ay]));
          ctx.fillStyle = p;
        } else ctx.fillStyle = style === 'slab' ? rgb(mix(hex(zn.tint), hex(zn.accent), 0.3)) : zn.accent;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Уходящая гаснет к 78% шага (в покое у соседней игры 0 — не просвечивает за карточкой), новая проявляется
    // ещё за правым краем: на середине пути в кадре обе, смазанные, а не пустое место.
    function zoneVis(zn) {
      const fx = narrow && opts.zone ? zn.fig.cx + (zn.narrow.dx || 0) : 0, d = Math.abs(cam.cx - (zn.x + fx)) / ZS;
      return zn.id === state ? smooth(0.85, 0.4, d) : smooth(0.78, 0.3, d);
    }
    /* --- слово --- */
    function wordAlpha(i) {
      const prox = Math.abs(cam.cx - (ZONES[i].x + (narrow ? ZONES[i].narrow.focus : 0))) / ZS;
      return 1 + (smooth(0.95, 0.42, prox) - 1) * zoneness();
    }
    /* В наезде слово стоит на своей глубине (скорость 0.5). В общем плане при такой глубине три слова
       наползли бы друг на друга, поэтому к общему плану слово уходит в полосу над головами своей зоны. */
    function zoneness() { return 1; }
    function drawWord(i, off) {
      const wd = words[i]; if (!wd) return;
      const a = wordAlpha(i) * zoneVis(ZONES[i]); if (a < 0.01) return;
      const zn = ZONES[i], k = K.word, S = scaleOf(D.word), r = S / (u * cam.z);
      // полоса v6: слово игры можно увеличить и переставить, чтобы оно заняло пустое место рядом с персонажем
      const ww = !narrow && opts.wide && opts.wide[zn.id] && opts.wide[zn.id].word;
      const wp = narrow && zn.narrow.word ? zn.narrow.word : ww ? Object.assign({}, zn.word, ww) : zn.word;
      let cx0 = projX(wx(zn, k, wp.cx), S, r), cy0 = projY(wy(k, wp.cy), S, r);
      let w = wd.bw / k * S * ((ww && ww.s) || 1), h = wd.bh / k * S * ((ww && ww.s) || 1);
      const t = 1 - smooth(0, 1, zoneness());
      if (t > 0.001) {
        const top = allTop(), band = -top, Sf = u * cam.z, rf = 1;
        const s = Math.min((0.9 * ZS) / wd.bw, (0.95 * band) / wd.bh);
        const ax = projX(zn.x + (narrow ? zn.narrow.focus : zn.word.allDx || 0), Sf, rf), ay = projY(top + band * 0.5 + 50, Sf, rf);
        const aw = wd.bw * s * Sf, ah = wd.bh * s * Sf;
        cx0 += (ax - cx0) * t; cy0 += (ay - cy0) * t;
        w = Math.exp(Math.log(w) + (Math.log(aw) - Math.log(w)) * t); h = w * wd.bh / wd.bw;
      }
      cx0 += off[0]; cy0 += off[1];
      if (cx0 + w / 2 < 0 || cx0 - w / 2 > Vw) return;
      let m = 0; const need = w * dpr;
      while (m + 1 < wd.spr.length && wd.spr[m + 1].width >= need) m++;
      ctx.globalAlpha = a; ctx.drawImage(wd.spr[m], cx0 - w / 2, cy0 - h / 2, w, h); ctx.globalAlpha = 1;
    }

    /* --- фигура: чёрная форма, цветная форма, точки-частицы --- */
    function figGeom(f) {
      const k = K[f.layer], S = scaleOf(D[f.layer]), r = S / (u * cam.z), sp = f.spec;
      const wWorld = sp.h / k * f.pl.w / f.pl.h;
      let fcx = sp.cx;
      if (!narrow && opts.zone && CARD >= 0) {
        if (ov && sp.over != null) {
          // режим с верхним слоем: левый край фигуры заходит на карточку на over px (в px высоты 760)
          const Sd = u * (opts.gameZ || 1);
          fcx = (CARD - sp.over * u - OX) / Sd + wWorld / 2;
        } else if (sp.mid != null) fcx = sp.mid;   // центр масс фигуры в центре свободной зоны
      }
      const X0 = wx(f.zone, k, fcx) - wWorld / 2, Y0 = wy(k, sp.top);
      const a = S * (sp.h / k) / f.pl.h;
      return { a, bx: projX(X0, S, r), by: projY(Y0, S, r) };
    }
    function pickLevel(f, a) {
      let best = 0, bd = 1e9;
      for (let i = 0; i < f.lvA.length; i++) { const dd = Math.abs(Math.log(a / f.lvA[i])); if (dd < bd) { bd = dd; best = i; } }
      const lv = f.lvs[best];
      if (f.lv !== lv) { if (f.lv) resetSim(f.lv); f.lv = lv; }
      return lv;
    }
    function resetSim(lv) { lv.ox.fill(0); lv.oy.fill(0); lv.vx.fill(0); lv.vy.fill(0); lv.settled = true; }
    function simFig(f, g, steps, pushOn) {
      const lv = f.lv; if (!lv || (lv.settled && !pushOn)) return false;
      const n = lv.n, X = lv.x, Y = lv.y, ox = lv.ox, oy = lv.oy, vx = lv.vx, vy = lv.vy, a = g.a, bx = g.bx, by = g.by;
      const R = REPEL_R, R2 = R * R, px = pointer.x, py = pointer.y;
      const stiff = 0.07, damp = 0.8, force = 2.4;
      let energy = 0;
      for (let s = 0; s < steps; s++) {
        energy = 0;
        for (let i = 0; i < n; i++) {
          let ax = -ox[i] * stiff, ay = -oy[i] * stiff;
          if (pushOn) {
            const dx = X[i] * a + bx + ox[i] - px, dy = Y[i] * a + by + oy[i] - py, d2 = dx * dx + dy * dy;
            if (d2 < R2 && d2 > 0.01) { const d = Math.sqrt(d2), q = 1 - d / R, ff = q * q * force; ax += (dx / d) * ff; ay += (dy / d) * ff; }
          }
          vx[i] = (vx[i] + ax) * damp; vy[i] = (vy[i] + ay) * damp;
          ox[i] += vx[i]; oy[i] += vy[i];
          energy += Math.abs(vx[i]) + Math.abs(vy[i]) + (Math.abs(ox[i]) + Math.abs(oy[i])) * 0.02;
        }
      }
      lv.settled = !pushOn && energy < n * 0.002;
      if (lv.settled) resetSim(lv);
      return !lv.settled;
    }
    function drawFig(f, g, offKey, offCol, F) {
      const w = f.pl.w * g.a, h = f.pl.h * g.a;
      const trail = FX.smear ? F.s * (12 + 30 * F.s) : 0;
      if (g.bx + w + trail * 3 < 0 || g.bx - trail * 3 > Vw || g.by + h < 0 || g.by > Vh) return 0;
      const vis = zoneVis(f.zone); if (vis < 0.01) return 0;
      // постер «Все игры» на компьютере не вылезает из-под карточки: обрезан по её правому краю, край мягкий
      const clipL = f.zone.id === 'all' && CARD >= 0 && !narrow ? CARD : -1;
      if (clipL >= 0) {
        if (g.bx + w + trail * 3 < clipL) { ctx.globalAlpha = 1; return 0; }
        ctx.save(); ctx.beginPath(); ctx.rect(clipL, 0, Vw - clipL, Vh); ctx.clip();
      }
      // шлейф: три силуэта цвета зоны тянутся за персонажем против движения, как смаз в мультфильме
      if (trail > 0.5) {
        let ms = 0; const needS = w * dpr * 0.5;
        while (ms + 1 < f.pl.sil.length && f.pl.sil[ms + 1].width >= needS) ms++;
        const A = [0.42, 0.24, 0.11];
        for (let j = 3; j >= 1; j--) {
          ctx.globalAlpha = vis * F.s * A[j - 1];
          ctx.drawImage(f.pl.sil[ms], g.bx + offKey[0] + F.dir * j * trail, g.by + offKey[1], w, h);
        }
      }
      const c = drawFigBody(f, g, w, h, vis, offKey, offCol, F);
      if (clipL >= 0) {
        if (g.bx < clipL + 72) {
          const gr = ctx.createLinearGradient(clipL, 0, clipL + 72, 0);
          gr.addColorStop(0, BG); gr.addColorStop(1, 'rgba(14,13,12,0)');
          ctx.globalAlpha = 1; ctx.fillStyle = gr; ctx.fillRect(clipL, 0, 72, Vh);
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      return c;
    }
    function drawFigBody(f, g, w, h, vis, offKey, offCol, F) {
      ctx.globalAlpha = vis;
      let m = 0; const need = w * dpr;
      while (m + 1 < f.pl.key.length && f.pl.key[m + 1].width >= need) m++;
      ctx.drawImage(f.pl.bed[m], g.bx + offKey[0], g.by + offKey[1], w, h);
      const lv = f.lv;
      if (!lv) {
        ctx.drawImage(f.pl.key[m], g.bx + offKey[0], g.by + offKey[1], w, h);
        ctx.drawImage(f.pl.col[m], g.bx + offCol[0], g.by + offCol[1], w, h);
        ctx.globalAlpha = 1; return 0;
      }
      const n = lv.n, X = lv.x, Y = lv.y, Rr = lv.r, ox = lv.ox, oy = lv.oy, a = g.a * F.dotMul;
      const bx = g.bx + offCol[0], by = g.by + offCol[1];
      ctx.fillStyle = f.zone.accent; ctx.beginPath();
      let c = 0;
      for (let i = 0; i < n; i++) {
        const rr = Rr[i] * a; if (rr < 0.3) continue;
        const x = X[i] * g.a + bx + ox[i], y = Y[i] * g.a + by + oy[i];
        if (x < -rr || y < -rr || x > Vw + rr || y > Vh + rr) continue;
        if (tr) { const q = rr * 1.77; ctx.rect(x - q * 0.5, y - q * 0.5, q, q); } else { ctx.moveTo(x + rr, y); ctx.arc(x, y, rr, 0, 6.2832); }
        c++;
      }
      ctx.fill();
      ctx.drawImage(f.pl.key[m], g.bx + offKey[0], g.by + offKey[1], w, h);
      ctx.drawImage(f.pl.col[m], g.bx + offCol[0], g.by + offCol[1], w, h);
      ctx.globalAlpha = 1;
      return c;
    }

    /* --- кадр --- */
    // F: { mis, s, dir, v, imp, dotMul } — состояние эффектов кадра
    const lagOf = (layer, F) => (FX.lag ? F.dir * F.s * MOTION.lagPx * (K[layer] - 0.72) / 0.28 : 0);
    function render(F) {
      const t0 = performance.now();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const zt = clamp((cam.cx - ZONES[0].x) / ZS, 0, 1.9999), zi = zt | 0;
      ctx.fillStyle = rgb(mix(hex(ZONES[zi].tint), hex(ZONES[zi + 1].tint), smooth(0.2, 0.8, zt - zi))); ctx.fillRect(0, 0, Vw, Vh);
      const hc = F.mis * 0.5, vc = F.misY * 0.5;
      let n = drawField(lagOf('field', F), 1 + (FX.bloom ? 0.55 * F.s : 0) + (FX.impact ? 0.35 * F.imp : 0));
      for (let i = 0; i < ZONES.length; i++) drawStripes(ZONES[i], [hc + lagOf('stripe', F), vc]);
      for (const f of figs) {
        const g = f.g || figGeom(f), L = lagOf(f.layer, F);
        n += drawFig(f, g, [-hc + L, -vc], [hc + L, vc], F);
      }
      if (FX.lines && F.s > 0.03) drawLines(F);
      renderOver(F, hc, vc);
      if (dissolve) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = dissolve.a; ctx.drawImage(snap, 0, 0); ctx.globalAlpha = 1;
      }
      stats.renders++; stats.dots = n;
      const ms = performance.now() - t0; stats.ms.push(ms); if (stats.ms.length > 240) stats.ms.shift();
    }

    /* Слой над карточкой: те же фигуры, но только полоса у правого края карточки, левый край полосы
       растворяется. Справа от карточки их уже нарисовал основной слой, поэтому шва нет. */
    let ovOn = false;
    function renderOver(F, hc, vc) {
      if (!octx) return;
      const on = !narrow && CARD >= 0 && !dissolve;
      if (!on) { if (ovOn) { octx.setTransform(1, 0, 0, 1, 0, 0); octx.clearRect(0, 0, ov.width, ov.height); ovOn = false; } return; }
      ovOn = true;
      octx.setTransform(1, 0, 0, 1, 0, 0); octx.clearRect(0, 0, ov.width, ov.height);
      octx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const band = 130 * u, x0 = CARD - band, x1 = CARD + 3;
      ctx = octx;
      octx.save(); octx.beginPath(); octx.rect(x0, 0, x1 - x0, Vh); octx.clip();
      for (const f of figs) {
        if (f.layer !== 'fig') continue;
        const g = f.g || figGeom(f); if (g.bx > x1) continue;
        const L = lagOf(f.layer, F);
        drawFig(f, g, [-hc + L, -vc], [hc + L, vc], F);
      }
      octx.restore();
      ctx = ctx0;
      // мягкий край: стираем к левой границе полосы
      octx.globalCompositeOperation = 'destination-out';
      const gr = octx.createLinearGradient(x0, 0, x0 + 36 * u, 0);
      gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      octx.fillStyle = gr; octx.fillRect(x0 - 2, 0, 36 * u + 2, Vh);
      octx.globalCompositeOperation = 'source-over';
    }

    /* линии скорости: ряды точек вдоль движения, длина и яркость растут со скоростью */
    function makeLines(accent) {
      const ZL = Math.max(0, OX - RW / 2), out = [];
      let seed = (Math.random() * 1e9) | 0;
      const rnd = () => ((seed = (seed * 1664525 + 1013904223) | 0) >>> 0) / 4294967296;
      for (let i = 0; i < 18; i++) {
        out.push({ x: rnd(), y: 0.06 + rnd() * 0.88, len: 40 + rnd() * 150, w: 2 + rnd() * 2.4, c: rnd() < 0.72 ? accent : '#F3F0EA', a: 0.4 + rnd() * 0.5, sp: 1.2 + rnd() * 1.4 });
      }
      return { ZL, out };
    }
    function drawLines(F) {
      if (!lines.out) return;
      const ZL = lines.ZL, span = Vw - ZL + 600;
      ctx.lineCap = 'round';
      for (const l of lines.out) {
        const L = l.len * (0.25 + 1.25 * F.s);
        let x = ZL - 300 + ((((l.x * span + fxs.lineOff * l.sp) % span) + span) % span);
        const y = l.y * Vh;
        ctx.globalAlpha = l.a * smooth(0.03, 0.35, F.s);
        ctx.strokeStyle = l.c; ctx.lineWidth = l.w;
        ctx.setLineDash([0.01, l.w * 2.4]);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + F.dir * L, y); ctx.stroke();
      }
      ctx.setLineDash([]); ctx.globalAlpha = 1;
    }

    function camAt(p) {
      const f = tr.from, t = tr.to, e = easeMove(p);
      cam.cx = f.cx + (t.cx - f.cx) * e; cam.cy = f.cy + (t.cy - f.cy) * e;
      cam.z = Math.exp(Math.log(f.z) + (Math.log(t.z) - Math.log(f.z)) * e);
    }

    function kick() { if (!raf && ready && visible) { last = performance.now(); raf = requestAnimationFrame(frame); } }

    // скорость камеры по экрану (px/мс) прямо из кривой: не зависит от частоты кадров и от стоп-кадра для скриншотов
    function trVel(p) {
      const a = Math.max(0, p - 0.01), b = Math.min(1, p + 0.01);
      const de = (easeMove(b) - easeMove(a)) / ((b - a) || 1e-6);
      return (tr.to.cx - tr.from.cx) * u * cam.z * de / MOTION.dur.scene;
    }

    function frame(now) {
      raf = 0;
      if (!visible) return;
      const red = isReduced();
      let busy = false, steps = 1;
      const dt = Math.min(64, Math.max(1, now - (lastRender || now - 16.667)));
      steps = Math.max(1, Math.min(6, Math.round(dt / 16.667)));

      if (tr) {
        busy = true;
        // window.__heroFreezeAt — крючок для скриншотов: остановить переход на заданной миллисекунде
        const t = window.__heroFreezeAt != null ? window.__heroFreezeAt : now - tr.t0;
        if (t >= MOTION.dur.scene) {
          camAt(1); tr.stat.end = now; stats.trans.push(tr.stat);
          impactDir = fxs.dir; tr = null; impactT0 = now;
        } else {
          tr.stat.frames++;
          const p = t / MOTION.dur.scene;
          camAt(p);
          fxs.v = trVel(p);
          // огибающая от прогресса, а не от скорости: у easeMove пик скорости приходится на момент, когда
          // старая игра уже погасла, а новая ещё за краем, — эффекты были бы видны только на пустом месте
          const q = Math.pow(p, Math.log(0.5) / Math.log(MOTION.sPeakAt));
          fxs.s = Math.sin(Math.PI * q) * tr.amp;
          fxs.dir = tr.to.cx >= tr.from.cx ? 1 : -1;
        }
      }
      if (!tr) { fxs.v = 0; fxs.s = 0; }
      fxs.lineOff -= fxs.v * 1.6 * dt;
      let imp = 0, ip = 1;
      if (impactT0 >= 0) {
        ip = (now - impactT0) / MOTION.dur.impact;
        if (ip >= 1) impactT0 = -1; else { imp = (1 - ip) * (1 - ip); busy = true; }
      }
      // разъезд форм: ведёт цвет, отстаёт чёрный; при прибытии формы чуть проскакивают и встают в приводку
      let mis = FX.split ? -fxs.dir * MOTION.misregPx * fxs.s : 0;
      if (FX.impact && imp) mis += impactDir * 5 * Math.sin(ip * Math.PI * 2.2) * imp;
      const misY = FX.mouse && !red ? pointer.cmy * MOTION.mouseMisPx * 0.5 : 0;
      if (FX.mouse && !red) mis += pointer.cmx * MOTION.mouseMisPx;
      last = now;

      // параллакс от мыши и вмятина поля — сглаженно
      const kk = 1 - Math.pow(1 - 0.12, steps);
      if (!red) {
        pointer.cmx += (pointer.mx - pointer.cmx) * kk; pointer.cmy += (pointer.my - pointer.cmy) * kk;
        const sTarget = pointer.in ? 1 : 0;
        pointer.str += (sTarget - pointer.str) * kk;
        pointer.sx += (pointer.x - pointer.sx) * Math.min(1, kk * 2.5); pointer.sy += (pointer.y - pointer.sy) * Math.min(1, kk * 2.5);
        if (Math.abs(pointer.mx - pointer.cmx) > 0.002 || Math.abs(pointer.my - pointer.cmy) > 0.002 || Math.abs(sTarget - pointer.str) > 0.003) busy = true;
        if (pointer.in && (Math.abs(pointer.x - pointer.sx) > 0.5 || Math.abs(pointer.y - pointer.sy) > 0.5)) busy = true;
      } else { pointer.cmx = pointer.cmy = 0; pointer.str = 0; }

      const pushOn = pointer.in && !red;
      for (const f of figs) {
        f.g = figGeom(f);
        pickLevel(f, f.g.a);
        const w = f.pl.w * f.g.a, h = f.pl.h * f.g.a;
        const near = pushOn && pointer.x > f.g.bx - REPEL_R && pointer.x < f.g.bx + w + REPEL_R && pointer.y > f.g.by - REPEL_R && pointer.y < f.g.by + h + REPEL_R;
        if (simFig(f, f.g, steps, near)) busy = true;
      }
      if (dissolve) {
        const p = (now - dissolve.t0) / MOTION.dur.dissolve;
        if (p >= 1) dissolve = null; else { dissolve.a = 1 - ease(p); busy = true; }
      }
      render({ mis, misY, s: fxs.s, dir: fxs.dir, v: fxs.v, imp: FX.impact ? imp : 0, dotMul: 1 + (FX.bloom ? 0.32 * fxs.s : 0) + (FX.impact ? 0.22 * imp : 0) });
      lastRender = now;
      if (busy) raf = requestAnimationFrame(frame);
    }

    /* --- смена игры --- */
    function mark(st) { btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.game === st))); }
    function setGame(st, opts) {
      if (!STATES.includes(st)) return;
      const instant = opts && opts.instant;
      mark(st);
      if (st === state && !tr && !instant) return;
      state = st;
      const to = target(st);
      if (!ready || instant) { tr = null; Object.assign(cam, to); kick(); return; }
      if (isReduced()) {
        // без движения камеры: снимок старого кадра растворяется поверх нового
        snap.getContext('2d').drawImage(cv, 0, 0);
        tr = null; impactT0 = -1; fxs.v = 0; Object.assign(cam, to);
        dissolve = { t0: performance.now(), a: 1 };
        kick(); return;
      }
      lines = makeLines(ZONES[ZONE_BY_ID[st]].accent);
      const amp = clamp(Math.abs(to.cx - cam.cx) / ZS, 0.35, 1);
      tr = { from: { cx: cam.cx, cy: cam.cy, z: cam.z }, to, amp, t0: performance.now(), q: -1, stat: { from: state, to: st, frames: 0, t0: performance.now() } };
      impactT0 = -1;
      kick();
    }

    /* --- ввод --- */
    function onMove(e) {
      if (e.pointerType === 'touch' || isReduced()) return;
      const r = root.getBoundingClientRect();
      pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top;
      if (!pointer.in) { pointer.sx = pointer.x; pointer.sy = pointer.y; }
      pointer.in = true;
      pointer.mx = clamp((pointer.x / Vw) * 2 - 1, -1, 1); pointer.my = clamp((pointer.y / Vh) * 2 - 1, -1, 1);
      kick();
    }
    function onLeave() { pointer.in = false; pointer.mx = 0; pointer.my = 0; kick(); }

    /* Высота полосы меняется вместе с карточкой (у живого матча больше строк). Перерисовываем сразу,
       до показа кадра: иначе браузер растягивает старую картинку на новую высоту — персонажи «тянутся». */
    let rzLevelsT = 0;
    function onResize() {
      const oldW = Vw, oldH = Vh;
      const oldT = ready ? target(state) : null;
      measure();
      if (Vw === oldW && Vh === oldH && cv.width) return;
      if (!ready) return;
      const nt = target(state);
      tr = null; impactT0 = -1; fxs.v = 0; Object.assign(cam, nt);
      // уровни точек: постер зависит от высоты; дорогую часть — после того, как высота успокоится
      clearTimeout(rzLevelsT);
      rzLevelsT = setTimeout(() => { ensureLevels(); kick(); }, 150);
      if (raf) cancelAnimationFrame(raf);
      raf = 0; frame(performance.now());
    }

    /* --- сборка --- */
    async function build() {
      measure();
      buildFieldColors();
      const fontOk = document.fonts && document.fonts.load
        ? Promise.race([document.fonts.load('900 200px "Unbounded"', 'CS2DOTALOL'), new Promise((r) => setTimeout(r, 2500))]).catch(() => {})
        : Promise.resolve();
      const jobs = [];
      ZONES.forEach((zn) => {
        // второй план: свой у зоны или из opts.wide (крупный план для широкой полосы v6)
        const wm = zn.mask || (opts.wide && opts.wide[zn.id] && opts.wide[zn.id].mask);
        if (wm) jobs.push({ zone: zn, layer: 'mask', spec: wm });
        jobs.push({ zone: zn, layer: 'fig', spec: zn.fig });
      });
      const imgs = await Promise.all(jobs.map((j) => loadImg(ART + j.spec.src + '.webp?v=20261216a')));
      jobs.forEach((j, i) => {
        figs.push({ zone: j.zone, layer: j.layer, spec: j.spec, spec0: Object.assign({}, j.spec), pl: makePlates(cutImg(imgs[i], j.spec), j.zone.accent, j.zone.gold, j.spec.fade || {}, j.zone.keepColor || !!j.spec.keep), levels: new Map(), lv: null, g: null });
      });
      // порядок рисования: дальний план всех зон (лицо), затем персонажи
      figs.sort((a, b) => (a.layer === b.layer ? 0 : a.layer === 'mask' ? -1 : 1));
      layoutPoster();
      ensureLevels();
      await fontOk;
      const fam = document.fonts && document.fonts.check('900 200px "Unbounded"') ? '"Unbounded"' : '"Arial Black", Impact, sans-serif';
      ZONES.forEach((zn, i) => { words[i] = zn.word ? buildWord(zn, fam) : null; });
      ready = true;
      Object.assign(cam, target(state));
      raf = 0; frame(performance.now());
      requestAnimationFrame(() => root.classList.add('is-ready'));
    }

    // старт
    const q = opts.game || new URLSearchParams(location.search).get('game');
    state = STATES.includes(q) ? q : 'cs2';
    frameFor(state);
    mark(state);
    btns.forEach((b) => b.addEventListener('click', () => {
      const st = b.dataset.game;
      setGame(st);
      const url = new URL(location.href); url.searchParams.set('game', st); history.replaceState(null, '', url);
    }));
    ptrEl.addEventListener('pointermove', onMove);
    ptrEl.addEventListener('pointerleave', onLeave);
    if ('ResizeObserver' in window) new ResizeObserver(onResize).observe(root);
    else window.addEventListener('resize', onResize);
    reducedMQ.addEventListener('change', () => { tr = null; impactT0 = -1; fxs.v = 0; Object.assign(cam, target(state)); kick(); });
    document.addEventListener('visibilitychange', () => { visible = !document.hidden && inView; if (visible) kick(); });
    let inView = true;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((es) => { inView = es[0].isIntersecting; visible = inView && !document.hidden; if (visible) kick(); }).observe(root);
    }
    build().catch((e) => { console.error(e); });

    return {
      setGame, stats, get state() { return state; }, get cam() { return Object.assign({}, cam); },
      get busy() { return !!tr || impactT0 >= 0 || !!fxs.v || !!dissolve; },
      fx: FX,
      counts() { return figs.map((f) => ({ src: f.spec.src, levels: f.lvs.map((l) => l.n) })).concat(words.map((w) => ({ word: w.n }))); },
    };
  }

  window.TiltHero = { mount };
  const root = document.getElementById('hero');
  if (root) window.__hero = mount(root);
})();
