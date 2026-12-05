/* TILT v4 — сцена hero: арт игры в цветокоре + точечный растр + гигантское слово + вырезка.
   API:
     const scene = TiltScene.mount(stageEl, { games: { cs2:{...}, dota:{...}, lol:{...}, all:{...} }, game: 'cs2' });
     scene.setGame('dota');   // ~0.9 с: точки разлетаются, перекрашиваются, собираются; слово скрамблится; скан-линия ЭЛТ
     scene.ready              // Promise: первая картинка на месте
     scene.stats()            // замер последнего перехода { frames, ms, worst, jsPerFrame }
     scene.destroy();
   Слушает document: 'tilt:game' { detail: { game } }. После перехода шлёт window 'tilt:scene-settled'.

   Конфиг игры (картинка меняется одним путём, обработка автоматическая):
     art        путь к арту (jpg/png) или null
     cutout     путь к PNG с прозрачностью или массив [{ src, x, bottom, h, narrow:{x,bottom,h} }] — несколько фигур
     cutoutFit  'art' — вырезка в кадре арта (совпадает сама) | { x, bottom, h } — доли сцены: центр, низ, высота
     focus      [fx, fy] — фокус кадра в долях арта (cover вокруг этой точки); zoom — приближение
     narrow     { focus, zoom, cutoutFit, wordPos } — для узкой сцены (ширина < высоты × 1.1)
     palette    { night, accent, word?, hi?, dots? } — ночь, акцент, цвет слова, цвет бликов фигуры, цвет точек фона
     word       гигантское слово (латиница/цифры), wordPos [x, y] — центр слова в долях сцены
     hiHue      оттенок 0..360 деталей фигуры, которые уйдут в цвет бликов; hiTol — допуск, градусы
     bgDots     сила точек фона 0..1 (0.55); dissolve [от, до] — где вырезка растворяется в точки (доли полуосей фигуры)
     alphaClean [от, до] — чистка альфы вырезки: ниже «от» прозрачно (дымка), выше «до» непрозрачно; по умолчанию [.3, .75]
   Обработка: уровни по перцентилям 1/99 с ограничением чёрной (≤ .18) и белой (≥ .62) точки и усиления (≤ 2.6),
   половинное выравнивание гистограммы, отдельные уровни внутри фигуры, пол и потолок размера точки.
   Выключатели: prefers-reduced-motion и body[data-motion="off"] → кроссфейд без частиц, параллакса и отталкивания. */
(function () {
  'use strict';

  /* ---------- движение: одна кривая и одна шкала на проект (как lab/assets/dots.js, + шаг сцены) ---------- */
  const MOTION = {
    ease: [0.2, 0.7, 0.2, 1],        // --ease проекта: входы, появления
    easeMove: [0.77, 0, 0.175, 1],   // перемещение по экрану
    dur: { xs: 160, s: 320, m: 640, scene: 900, l: 1100 },
  };
  const CSS_EASE = 'cubic-bezier(' + MOTION.ease.join(',') + ')';

  function bezier(x1, y1, x2, y2) {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const N = 256, tab = new Float32Array(N + 1);   // таблица: в кадре без итераций и аллокаций
    for (let i = 0; i <= N; i++) {
      const x = i / N; let t = x;
      for (let k = 0; k < 8; k++) {
        const e = ((ax * t + bx) * t + cx) * t - x, d = (3 * ax * t + 2 * bx) * t + cx;
        if (Math.abs(e) < 1e-6 || Math.abs(d) < 1e-6) break;
        t -= e / d;
      }
      tab[i] = ((ay * t + by) * t + cy) * t;
    }
    return function (x) {
      if (x <= 0) return 0; if (x >= 1) return 1;
      const f = x * N, i = f | 0; return tab[i] + (tab[i + 1] - tab[i]) * (f - i);
    };
  }
  const ease = bezier(...MOTION.ease), easeMove = bezier(...MOTION.easeMove);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (a, b, x) => { const t = clamp((x - a) / ((b - a) || 1e-6), 0, 1); return t * t * (3 - 2 * t); };
  const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const reducedMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const isReduced = () => reducedMQ.matches || document.body.dataset.motion === 'off';

  /* ---------- цвет ---------- */
  function hex(h) { const v = parseInt(String(h).replace('#', ''), 16); return [v >> 16, (v >> 8) & 255, v & 255]; }
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const rgb = (c) => 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')';
  const PAPER = hex('#F1EEE8');
  // три цвета точек: 0 — фон, 1 — фигура, 2 — блики фигуры
  function dotColors(p) {
    const night = hex(p.night), acc = hex(p.accent);
    return [p.dots ? hex(p.dots) : mix(night, acc, 0.66), mix(PAPER, acc, 0.05), hex(p.hi || p.accent)];
  }
  // градиентная карта ночь → акцент → бумага
  function gradMap(night, acc, t, top) {
    const mid = mix(night, acc, 0.55), hi = mix(acc, PAPER, top);
    return t < 0.6 ? mix(night, mid, t / 0.6) : mix(mid, hi, (t - 0.6) / 0.4);
  }

  /* ---------- картинки ---------- */
  const imgCache = new Map();
  function loadImg(src) {
    if (!imgCache.has(src)) imgCache.set(src, new Promise((res, rej) => {
      const im = new Image(); im.decoding = 'async';
      im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => res(im)); im.onerror = () => rej(new Error('TiltScene: не загрузилась ' + src)); im.src = src;
    }));
    return imgCache.get(src);
  }
  // рамка непрозрачной части PNG (альфа > 12%): вписываем фигуру, а не пустые поля
  const bboxCache = new WeakMap();
  function alphaBox(im) {
    if (bboxCache.has(im)) return bboxCache.get(im);
    const s = Math.min(1, 400 / Math.max(im.naturalWidth, im.naturalHeight));
    const w = Math.max(1, Math.round(im.naturalWidth * s)), h = Math.max(1, Math.round(im.naturalHeight * s));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 30) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const b = x1 < x0 ? { x: 0, y: 0, w: im.naturalWidth, h: im.naturalHeight }
      : { x: x0 / s, y: y0 / s, w: (x1 - x0 + 1) / s, h: (y1 - y0 + 1) / s };
    bboxCache.set(im, b); return b;
  }

  /* ---------- кадр: cover вокруг фокуса ---------- */
  function coverRect(iw, ih, W, H, fx, fy, zoom) {
    const ar = W / H; let sw = iw, sh = iw / ar;
    if (sh > ih) { sh = ih; sw = ih * ar; }
    sw /= zoom; sh /= zoom;
    let sx = fx * iw - sw / 2, sy = fy * ih - sh / 2;
    if (sw <= iw) sx = clamp(sx, 0, iw - sw); if (sh <= ih) sy = clamp(sy, 0, ih - sh);
    return { sx, sy, sw, sh };
  }
  const pick = (cfg, narrow, key, def) => (narrow && cfg.narrow && cfg.narrow[key] != null ? cfg.narrow[key] : cfg[key] != null ? cfg[key] : def);
  // куда рисовать фигуры: [{ im, sx, sy, sw, sh, dx, dy, dw, dh }] в координатах холста W×H
  // Z — зона фигур в координатах холста { l, r, t, b }: x и bottom — доли её ширины и высоты, h — доля высоты
  function placeFigures(cfg, art, cuts, W, H, narrow, Z) {
    const fit = pick(cfg, narrow, 'cutoutFit', 'art');
    const focus = pick(cfg, narrow, 'focus', [0.5, 0.5]), zoom = pick(cfg, narrow, 'zoom', 1);
    const z = Z || { l: 0, r: W, t: 0, b: H }, zw = z.r - z.l, zh = z.b - z.t;
    return cuts.filter((c) => !(narrow && c.spec && c.spec.narrow && c.spec.narrow.hide)).map((c) => {
      const im = c.im;
      const spec = c.spec ? (narrow && c.spec.narrow ? Object.assign({}, c.spec, c.spec.narrow) : c.spec) : null;
      if (!spec && fit === 'art' && art) {
        const r = coverRect(art.naturalWidth, art.naturalHeight, W, H, focus[0], focus[1], zoom);
        const kx = im.naturalWidth / art.naturalWidth, ky = im.naturalHeight / art.naturalHeight;
        return { im, sx: r.sx * kx, sy: r.sy * ky, sw: r.sw * kx, sh: r.sh * ky, dx: 0, dy: 0, dw: W, dh: H };
      }
      const f = spec || (typeof fit === 'object' ? fit : { x: 0.68, bottom: 1, h: 0.95 });
      const b = alphaBox(im), dh = f.h * zh, dw = dh * (b.w / b.h);
      return { im, sx: b.x, sy: b.y, sw: b.w, sh: b.h, dx: z.l + f.x * zw - dw / 2, dy: z.t + (f.bottom == null ? 1 : f.bottom) * zh - dh, dw, dh };
    });
  }

  /* ---------- стили сцены (один раз) ---------- */
  function injectCSS() {
    if (document.getElementById('tilt-scene-css')) return;
    if (!document.querySelector('link[href*="family=Doto"]')) {
      const l = document.createElement('link'); l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=Doto:wght,ROND@100..900,0..100&display=swap'; document.head.appendChild(l);
    }
    const s = document.createElement('style'); s.id = 'tilt-scene-css';
    s.textContent = `
.ts-stage{overflow:hidden;isolation:isolate;background-color:var(--ts-night,#1C1E22);transition:background-color ${MOTION.dur.m}ms ${CSS_EASE};contain:layout paint;}
.ts-l{position:absolute;left:0;top:0;pointer-events:none;will-change:transform;}
.ts-bg canvas{position:absolute;inset:0;width:100%;height:100%;}
.ts-dl canvas{display:block;}
.ts-word{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;will-change:transform;}
.ts-word span{position:absolute;left:var(--ts-word-x,50%);top:var(--ts-word-y,44%);transform:translate(-50%,-50%);white-space:pre;
  font-family:Doto,'IBM Plex Mono',monospace;font-weight:800;font-variation-settings:'ROND' 100;line-height:.8;letter-spacing:.02em;
  color:var(--ts-word,#D2401B);transition:color ${MOTION.dur.m}ms ${CSS_EASE};user-select:none;}
.ts-cl canvas{position:absolute;opacity:0;transform:scale(1.035);transform-origin:50% 100%;
  transition:opacity ${MOTION.dur.xs}ms ${CSS_EASE},transform ${MOTION.dur.s}ms ${CSS_EASE};}
.ts-cl canvas.is-on{opacity:1;transform:none;transition:opacity ${MOTION.dur.s + 80}ms ${CSS_EASE} ${MOTION.dur.s + 140}ms,transform ${MOTION.dur.m}ms ${CSS_EASE} ${MOTION.dur.s + 80}ms;}
.ts-cl canvas.has-hole{
  -webkit-mask-image:radial-gradient(circle var(--ts-hole,0px) at var(--hx,-999px) var(--hy,-999px),transparent 0,transparent 30%,#000 100%);
          mask-image:radial-gradient(circle var(--ts-hole,0px) at var(--hx,-999px) var(--hy,-999px),transparent 0,transparent 30%,#000 100%);}
.ts-band{position:absolute;left:0;right:0;top:0;height:26%;pointer-events:none;opacity:0;transform:translate3d(0,-110%,0);
  background:linear-gradient(180deg,transparent 0,rgba(241,238,232,.04) 50%,rgba(241,238,232,.3) 91%,rgba(255,255,255,.8) 95%,transparent 100%),
    repeating-linear-gradient(0deg,rgba(241,238,232,.09) 0 1px,transparent 1px 3px);}
.ts-stage.is-reduced .ts-cl canvas,.ts-stage.is-reduced .ts-cl canvas.is-on{transform:none;transition:opacity ${MOTION.dur.s}ms ${CSS_EASE};}
`;
    document.head.appendChild(s);
  }

  /* ========================================================================== */
  function mount(stage, options) {
    injectCSS();
    const games = options.games;
    const ids = Object.keys(games);
    let gameId = options.game && games[options.game] ? options.game : ids[0];

    stage.classList.add('ts-stage');
    if (getComputedStyle(stage).position === 'static') stage.style.position = 'relative';   // не перебивать absolute страницы
    const el = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; (parent || stage).appendChild(e); return e; };
    const lBg = el('div', 'ts-l ts-bg');
    const cvBg = el('canvas', '', lBg), bgCtx = cvBg.getContext('2d');
    const lDots = el('div', 'ts-l ts-dl');
    const cvDots = el('canvas', '', lDots);
    const lWord = el('div', 'ts-word');
    const word = el('span', '', lWord); word.setAttribute('aria-hidden', 'true');
    const lCut = el('div', 'ts-l ts-cl');
    const band = el('div', 'ts-band');
    const ctx = cvDots.getContext('2d');

    /* ----- размеры и буфер точек ----- */
    let W = 0, H = 0, HB = 0, PAD = 0, CW = 0, CH = 0, DPR = 1, P = 7, narrow = false, ZS = null, ZC = null;
    let BS = 1, BW = 0, BH = 0, img = null, u32 = null;
    let stamps = [], stampLV = 0;
    function measure() {
      W = stage.clientWidth; H = stage.clientHeight;
      // холст с запасом по высоте (canvasH): секция может расти под карточку без пересборки сцены
      const ch = typeof options.canvasH === 'function' ? options.canvasH(W, H) : (options.canvasH || 0);
      HB = Math.max(H, ch || 0);
      PAD = Math.round(Math.max(28, Math.min(W, HB) * 0.05));
      CW = W + PAD * 2; CH = HB + PAD * 2; DPR = Math.min(window.devicePixelRatio || 1, 2);
      narrow = W < H * 1.1;
      // зона фигур и слова (в координатах сцены), по умолчанию — вся сцена
      ZS = options.zone ? options.zone(W, H, narrow) : null;
      ZC = ZS ? { l: ZS.l + PAD, r: ZS.r + PAD, t: ZS.t + PAD, b: ZS.b + PAD } : null;
      // шаг сетки: ~21 тыс. клеток на холст, от 5 до 9 px
      P = clamp(Math.sqrt((CW * CH) / 21000), 5, 9);
      // буфер точек: плотность экрана ≤ 2, но не больше 2.6 млн пикселей (60 fps на 1440 при DPR 2)
      BS = DPR; if (CW * CH * BS * BS > 2.6e6) BS = Math.sqrt(2.6e6 / (CW * CH));
      const bw = Math.round(CW * BS), bh = Math.round(CH * BS);
      if (bw === BW && bh === BH && img) return;     // размер холстов тот же: не трогаем (переназначение очищает canvas)
      BW = bw; BH = bh;
      cvBg.width = Math.max(2, Math.round(CW * 0.5)); cvBg.height = Math.max(2, Math.round(CH * 0.5));
      [lBg, lDots, lCut].forEach((l) => { l.style.width = CW + 'px'; l.style.height = CH + 'px'; l.style.left = -PAD + 'px'; l.style.top = -PAD + 'px'; });
      cvDots.width = BW; cvDots.height = BH; cvDots.style.width = CW + 'px'; cvDots.style.height = CH + 'px';
      img = ctx.createImageData(BW, BH); u32 = new Uint32Array(img.data.buffer);
      buildStamps((P / 2) * BS + 1);
    }
    /* Штампы сглаженных кругов: радиус шагом 1/8 px × 4 субпиксельные фазы. Пары (смещение в буфере, альфа). */
    function buildStamps(maxR) {
      stampLV = Math.ceil((maxR - 0.25) * 8) + 1; stamps = new Array(stampLV * 4);
      for (let k = 0; k < stampLV; k++) {
        const r = 0.25 + k / 8, m = Math.ceil(r + 1), small = Math.min(1, Math.PI * r * r);
        for (let ph = 0; ph < 4; ph++) {
          const fx = ph & 1 ? 0.75 : 0.25, fy = ph & 2 ? 0.75 : 0.25, list = [];
          for (let dy = -m; dy <= m; dy++) for (let dx = -m; dx <= m; dx++) {
            const d = Math.hypot(dx + 0.5 - fx, dy + 0.5 - fy), a = clamp(r + 0.5 - d, 0, 1) * small;
            if (a > 0.02) list.push(dy * BW + dx, Math.round(a * 255));
          }
          stamps[k * 4 + ph] = Int32Array.from(list);
        }
      }
    }

    /* ----- подготовка игры: фон, вырезка, цели точек ----- */
    const built = {};      // id -> { key, bg, cut, n, tx, ty, tr, tb, cx, cy, colors, ... }
    const loading = {};
    async function build(id) {
      const key = W + 'x' + HB + (ZS ? ':' + Math.round(ZS.l) + ',' + Math.round(ZS.b) : '');
      if (built[id] && built[id].key === key) return built[id];
      if (loading[id] && loading[id].key === key) return loading[id].p;
      const p = (async () => {
        const cfg = games[id];
        const art = cfg.art ? await loadImg(cfg.art) : null;
        const list = Array.isArray(cfg.cutout) ? cfg.cutout : cfg.cutout ? [cfg.cutout] : [];
        const cuts = await Promise.all(list.map(async (c) => (typeof c === 'string'
          ? { im: await loadImg(c), spec: null } : { im: await loadImg(c.src), spec: c })));
        const pal = cfg.palette;
        const figs = placeFigures(cfg, art, cuts, CW, CH, narrow, ZC);
        const wp = pick(cfg, narrow, 'wordPos', narrow ? [0.5, 0.26] : [0.5, 0.44]);
        const out = {
          key, colors: dotColors(pal), night: pal.night, wordColor: pal.word || pal.accent,
          word: cfg.word || id.toUpperCase(), wordPos: wp,
          bg: makeBg(cfg, art), cut: makeCut(cfg, figs),
        };
        Object.assign(out, makeTargets(cfg, art, figs));
        const old = built[id];
        built[id] = out; delete loading[id];
        if (old && old.cut) old.cut.remove();
        return out;
      })();
      loading[id] = { key, p };
      return p;
    }

    /* Уровни по перцентилям 1/99 с ограничением: чёрная точка ≤ 0.18, белая ≥ 0.62, усиление ≤ 2.6;
       плюс половинное выравнивание гистограммы. map(L 0..1) -> 0..1 */
    function levelsFromHist(hist, cnt) {
      const cdf = new Float32Array(256); let acc = 0;
      for (let i = 0; i < 256; i++) { acc += hist[i]; cdf[i] = cnt ? acc / cnt : i / 255; }
      let lo = 0, hi = 255; while (lo < 255 && cdf[lo] < 0.01) lo++; while (hi > 0 && cdf[hi] > 0.99) hi--;
      let l = Math.min(lo / 255, 0.18), h = Math.max(hi / 255, 0.62);
      if (h - l < 1 / 2.6) { const m = (h + l) / 2; l = m - 0.5 / 2.6; h = m + 0.5 / 2.6; }
      return { map(L) { const ln = clamp((L - l) / (h - l), 0, 1); return 0.5 * ln + 0.5 * cdf[clamp((L * 255) | 0, 0, 255)]; } };
    }
    function levelsOf(d, step, alphaMin) {
      const hist = new Uint32Array(256); let cnt = 0;
      for (let j = 0; j < d.length; j += 4 * step) {
        if (alphaMin != null && d[j + 3] < alphaMin) continue;
        hist[(0.2126 * d[j] + 0.7152 * d[j + 1] + 0.0722 * d[j + 2]) | 0]++; cnt++;
      }
      return levelsFromHist(hist, cnt);
    }

    // фон: арт cover + размытие, уровни, градиентная карта в палитру
    function makeBg(cfg, art) {
      const c = document.createElement('canvas');
      const s = 0.5; c.width = Math.max(2, Math.round(CW * s)); c.height = Math.max(2, Math.round(CH * s));
      const g = c.getContext('2d', { willReadFrequently: true });
      const night = hex(cfg.palette.night), acc = hex(cfg.palette.accent);
      if (art) {
        const focus = pick(cfg, narrow, 'focus', [0.5, 0.5]), zoom = pick(cfg, narrow, 'zoom', 1);
        const r = coverRect(art.naturalWidth, art.naturalHeight, c.width, c.height, focus[0], focus[1], zoom * 1.04);
        g.filter = 'blur(1.4px)';
        g.drawImage(art, r.sx, r.sy, r.sw, r.sh, -3, -3, c.width + 6, c.height + 6);
        g.filter = 'none';
        const id = g.getImageData(0, 0, c.width, c.height), d = id.data;
        const lv = levelsOf(d, 3, null);
        const lut = new Uint8ClampedArray(256 * 3);
        for (let i = 0; i < 256; i++) { const c3 = gradMap(night, acc, lv.map(i / 255), 0.28); lut[i * 3] = c3[0]; lut[i * 3 + 1] = c3[1]; lut[i * 3 + 2] = c3[2]; }
        for (let i = 0; i < d.length; i += 4) {
          const k = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) | 0;
          d[i] = lut[k * 3]; d[i + 1] = lut[k * 3 + 1]; d[i + 2] = lut[k * 3 + 2];
        }
        g.putImageData(id, 0, 0);
      } else {
        const gr = g.createRadialGradient(c.width * 0.55, c.height * 0.38, 0, c.width * 0.55, c.height * 0.38, c.width * 0.6);
        gr.addColorStop(0, rgb(mix(night, PAPER, 0.09))); gr.addColorStop(1, rgb(night));
        g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
      }
      // запекаем в фон: прозрачность .66 над ночью, виньетку и 3 кадра зерна (один слой вместо трёх)
      const base = g.getImageData(0, 0, c.width, c.height), bd = base.data, w = c.width, h = c.height;
      const vx = w * 0.58, vy = h * 0.42, vr = Math.hypot(w, h) * 0.56;
      for (let i = 0, p = 0; i < bd.length; i += 4, p++) {
        const x = p % w, y = (p / w) | 0, v = smooth(0.38, 1.0, Math.hypot((x - vx) / 1.15, y - vy) / vr) * 0.94;
        const o = 0.66 * (1 - v);
        bd[i] = night[0] + (bd[i] - night[0]) * o; bd[i + 1] = night[1] + (bd[i + 1] - night[1]) * o; bd[i + 2] = night[2] + (bd[i + 2] - night[2]) * o;
      }
      c.frames = [0, 1, 2].map(() => {
        const f = document.createElement('canvas'); f.width = w; f.height = h;
        const fd = new ImageData(new Uint8ClampedArray(bd), w, h), dd = fd.data;
        for (let i = 0; i < dd.length; i += 4) { const nz = (Math.random() - 0.5) * 22; dd[i] += nz; dd[i + 1] += nz; dd[i + 2] += nz; }
        f.getContext('2d').putImageData(fd, 0, 0); return f;
      });
      return c;   // в DOM не идёт: кадры рисуются в общий холст фона
    }

    // вырезка: чистка дымки по альфе, коридор тона без провалов в чёрное и засвета, лёгкий сплит-тон,
    // растворение в точки у краёв каждой фигуры и к низу сцены. Гистограмму вырезки не выравниваем:
    // на стилизованном тёмном арте (силуэты CS2) это даёт плакатные пятна.
    function makeCut(cfg, figs) {
      if (!figs.length) return null;
      const boxes = figs.map((f) => {
        const b = alphaBox(f.im), kx = f.dw / f.sw, ky = f.dh / f.sh;
        return { x0: f.dx + Math.max(0, b.x - f.sx) * kx, y0: f.dy + Math.max(0, b.y - f.sy) * ky,
          x1: f.dx + Math.min(f.sw, b.x + b.w - f.sx) * kx, y1: f.dy + Math.min(f.sh, b.y + b.h - f.sy) * ky };
      });
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      boxes.forEach((b) => { x0 = Math.min(x0, b.x0); y0 = Math.min(y0, b.y0); x1 = Math.max(x1, b.x1); y1 = Math.max(y1, b.y1); });
      x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(CW, Math.ceil(x1)); y1 = Math.min(CH, Math.ceil(y1));
      const bw = Math.max(2, x1 - x0), bh = Math.max(2, y1 - y0);
      const c = document.createElement('canvas'); c.width = Math.round(bw * DPR); c.height = Math.round(bh * DPR);
      c.style.left = x0 + 'px'; c.style.top = y0 + 'px'; c.style.width = bw + 'px'; c.style.height = bh + 'px';
      c.dataset.x = x0; c.dataset.y = y0;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.imageSmoothingQuality = 'high';
      g.setTransform(DPR, 0, 0, DPR, -x0 * DPR, -y0 * DPR);
      figs.forEach((f) => g.drawImage(f.im, f.sx, f.sy, f.sw, f.sh, f.dx, f.dy, f.dw, f.dh));
      g.setTransform(1, 0, 0, 1, 0, 0);
      const id = g.getImageData(0, 0, c.width, c.height), d = id.data;
      const night = hex(cfg.palette.night), acc = hex(cfg.palette.accent);
      const amt = cfg.tint == null ? 0.14 : cfg.tint;
      const gam = cfg.cutGamma || 1, kMax = gam < 1 ? 4.5 : 1.6;
      const dis = cfg.dissolve || [0.78, 1.22], ac = cfg.alphaClean || [0.3, 0.75];
      // эллипсы растворения по фигурам, в пикселях холста вырезки
      const ell = boxes.map((b) => { const fw = b.x1 - b.x0, fh = b.y1 - b.y0;
        return [((b.x0 + b.x1) / 2 - x0) * DPR, (b.y0 + fh * 0.42 - y0) * DPR, (fw / 2) * DPR, (fh * 0.62) * DPR]; });
      const zb = ZC ? ZC.b : H + PAD, zh = ZC ? ZC.b - ZC.t : H;
      const bottomA = (zb - zh * 0.26 - y0) * DPR, bottomB = (zb - zh * 0.01 - y0) * DPR;
      const tintLut = new Uint8ClampedArray(256 * 3);
      for (let i = 0; i < 256; i++) { const c3 = gradMap(night, acc, i / 255, 0.35); tintLut[i * 3] = c3[0]; tintLut[i * 3 + 1] = c3[1]; tintLut[i * 3 + 2] = c3[2]; }
      const w = c.width;
      for (let i = 0, p = 0; i < d.length; i += 4, p++) {
        let a = d[i + 3] / 255;
        if (a <= 0.02) { d[i + 3] = 0; continue; }
        a = smooth(ac[0], ac[1], a);                                 // дымка и ореол вырезки — в ноль (alphaClean)
        const x = p % w, y = (p / w) | 0;
        let keep = 0;
        for (let e = 0; e < ell.length; e++) {
          const E = ell[e], ex = (x - E[0]) / E[2], ey = (y - E[1]) / E[3];
          const v = 1 - smooth(dis[0], dis[1], Math.sqrt(ex * ex + ey * ey)); if (v > keep) keep = v;
        }
        a *= keep * (1 - smooth(bottomA, bottomB, y));
        if (a <= 0.004) { d[i + 3] = 0; continue; }
        const r0 = d[i], g0 = d[i + 1], b0 = d[i + 2];
        const L = (0.2126 * r0 + 0.7152 * g0 + 0.0722 * b0) / 255;
        // пол .03, лёгкий подъём середины, потолок .92; cutGamma < 1 поднимает тени тёмных фигур (силуэты CS2)
        const Lg = gam === 1 ? L : Math.pow(L, gam);
        const Lt = Math.min(0.92, 0.03 + 0.9 * Lg + 0.1 * Lg * (1 - Lg));
        const k = L > 0.01 ? Math.min(kMax, Lt / L) : 1;
        let r = r0 * k, gg = g0 * k, b = b0 * k;
        if (L <= 0.01) { r += 6; gg += 6; b += 6; }
        if (k > 1.3) {                               // сильный подъём теней: цвет не раздуваем, чуть уводим к серому того же тона
          const sat = clamp(1 - (k - 1.3) * 0.16, 0.5, 1), Y = Lt * 255;
          r = Y + (r - Y) * sat; gg = Y + (gg - Y) * sat; b = Y + (b - Y) * sat;
        }
        const ti = ((Lt * 255) | 0) * 3;
        d[i] = r + (tintLut[ti] - r) * amt; d[i + 1] = gg + (tintLut[ti + 1] - gg) * amt; d[i + 2] = b + (tintLut[ti + 2] - b) * amt;
        d[i + 3] = a * 255;
      }
      g.putImageData(id, 0, 0);
      lCut.appendChild(c);
      return c;
    }

    /* Цели точек: композит арт + фигуры на сетке P, тон по яркости.
       Фигура: свои уровни, пол 0.2 (без чёрных дыр), потолок 0.9 (точки не сливаются), контур по маске.
       Фон: слабее. К краям точки мельчают и редеют по матрице Байера — ровный узор, а не шум. */
    function makeTargets(cfg, art, figs) {
      const SS = 3, cols = Math.ceil(CW / P), rows = Math.ceil(CH / P), n = cols * rows;
      const sw = cols * SS, sh = rows * SS, k = SS / P;
      const c = document.createElement('canvas'); c.width = sw; c.height = sh;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.imageSmoothingQuality = 'high';
      const focus = pick(cfg, narrow, 'focus', [0.5, 0.5]), zoom = pick(cfg, narrow, 'zoom', 1);
      const drawFigs = () => figs.forEach((f) => g.drawImage(f.im, f.sx, f.sy, f.sw, f.sh, f.dx * k, f.dy * k, f.dw * k, f.dh * k));
      if (art) { const r = coverRect(art.naturalWidth, art.naturalHeight, CW, CH, focus[0], focus[1], zoom); g.drawImage(art, r.sx, r.sy, r.sw, r.sh, 0, 0, CW * k, CH * k); }
      drawFigs();
      const rgbData = g.getImageData(0, 0, sw, sh).data;
      g.clearRect(0, 0, sw, sh); drawFigs();
      const aData = g.getImageData(0, 0, sw, sh).data;

      const A0 = new Float32Array(n), L = new Float32Array(n), M = new Float32Array(n), S = new Float32Array(n), Hh = new Float32Array(n);
      for (let r = 0, i = 0; r < rows; r++) for (let q = 0; q < cols; q++, i++) {
        let rr = 0, gg = 0, bb = 0, aa = 0;
        for (let yy = r * SS; yy < r * SS + SS; yy++) for (let xx = q * SS; xx < q * SS + SS; xx++) {
          const j = (yy * sw + xx) * 4; rr += rgbData[j]; gg += rgbData[j + 1]; bb += rgbData[j + 2]; aa += aData[j + 3];
        }
        const m = SS * SS; rr /= m; gg /= m; bb /= m;
        L[i] = (0.2126 * rr + 0.7152 * gg + 0.0722 * bb) / 255;
        A0[i] = aa / m / 255; M[i] = smooth(0.35, 0.75, A0[i]);
        const mx = Math.max(rr, gg, bb), mn = Math.min(rr, gg, bb), dl = mx - mn;
        S[i] = mx > 0 ? dl / mx : 0;
        let h = 0;
        if (dl > 0) { if (mx === rr) h = ((gg - bb) / dl) % 6; else if (mx === gg) h = (bb - rr) / dl + 2; else h = (rr - gg) / dl + 4; h *= 60; if (h < 0) h += 360; }
        Hh[i] = h;
      }
      const hBg = new Uint32Array(256), hFig = new Uint32Array(256); let nBg = 0, nFig = 0;
      for (let i = 0; i < n; i++) { const b = (L[i] * 255) | 0; if (M[i] < 0.5) { hBg[b]++; nBg++; } else { hFig[b]++; nFig++; } }
      const lvBg = levelsFromHist(hBg, nBg), lvFig = levelsFromHist(hFig, nFig);
      const T = new Float32Array(n);
      for (let i = 0; i < n; i++) T[i] = M[i] >= 0.5 ? lvFig.map(L[i]) : lvBg.map(L[i]);
      const Tb = boxBlur(T, cols, rows, 3);                          // локальный контраст: детали экипировки
      for (let i = 0; i < n; i++) T[i] = clamp(T[i] + 0.75 * (T[i] - Tb[i]), 0, 1);
      const R = new Float32Array(n);                                 // контур фигуры
      for (let r = 1; r < rows - 1; r++) for (let q = 1; q < cols - 1; q++) {
        const i = r * cols + q, gx = M[i + 1] - M[i - 1], gy = M[i + cols] - M[i - cols];
        R[i] = M[i] >= 0.5 ? clamp(Math.sqrt(gx * gx + gy * gy) * 1.4, 0, 1) : 0;   // контур только внутри силуэта
      }
      let fx = 0, fy = 0, fw = 0;
      for (let i = 0; i < n; i++) if (M[i] > 0.5) { fx += i % cols; fy += (i / cols) | 0; fw++; }
      const cx = fw ? (fx / fw + 0.5) * P : CW * 0.5, cy = fw ? (fy / fw + 0.5) * P : CH * 0.5;
      const spread = Math.max(CW, CH) * (cfg.spread || 0.6);
      const bgGain = cfg.bgDots == null ? 0.55 : cfg.bgDots;
      const hiHue = cfg.hiHue, hiTol = cfg.hiTol || 28;
      const rMax = (P / 2) * 0.94;
      const zl = ZC && ZS && ZS.l > 8 ? ZC.l : 0;

      const tx = new Float32Array(n), ty = new Float32Array(n), tr = new Float32Array(n), tb = new Uint8Array(n);
      let m = 0;
      for (let r = 0, i = 0; r < rows; r++) for (let q = 0; q < cols; q++, i++) {
        const x = (q + 0.5) * P, y = (r + 0.5) * P, fig = M[i];
        const tf = 0.2 + 0.7 * T[i] + 0.3 * R[i];
        let tg = T[i] * bgGain * (1 - 0.6 * smooth(0.02, 0.35, A0[i])); if (tg < 0.12) tg = 0;   // полупрозрачная дымка фигуры приглушена
        let t = fig >= 0.5 ? tf : tg;                                 // граница жёсткая: без ореола точек вокруг фигуры
        const dx = (x - cx) / spread, dy = (y - cy) / (spread * 0.7);
        const edge = Math.min(x, CW - x, y, CH - y) / (Math.min(CW, CH) * 0.2);
        let dens = clamp((1 - smooth(0.18, 1.0, Math.sqrt(dx * dx + dy * dy))) * smooth(0, 1, edge) + fig * 0.5, 0, 1);
        if (zl > 0) dens *= smooth(zl - P * 3, zl + P * 7, x);       // слева от зоны (под карточкой) точек нет
        if (dens < (BAYER[(r & 3) * 4 + (q & 3)] + 0.5) / 16 * 0.9) continue;   // упорядоченное прореживание
        t *= 0.3 + 0.7 * dens;
        if (t < 0.05) continue;
        const rad = Math.sqrt(clamp(t, 0, 0.9)) * rMax;
        if (rad < 0.4) continue;
        let b = fig >= 0.5 ? 1 : 0;
        if (b === 1 && hiHue != null && S[i] > 0.42 && L[i] > 0.12) {
          let dh = Math.abs(Hh[i] - hiHue); if (dh > 180) dh = 360 - dh;
          if (dh < hiTol) b = 2;
        }
        tx[m] = x; ty[m] = y; tr[m] = rad; tb[m] = b; m++;
      }
      // случайный порядок: при смене игры частица i летит в случайную точку новой картинки
      const perm = new Uint32Array(m); for (let i = 0; i < m; i++) perm[i] = i;
      for (let i = m - 1; i > 0; i--) { const j = Math.floor(hash(i * 7.31 + m) * (i + 1)); const t2 = perm[i]; perm[i] = perm[j]; perm[j] = t2; }
      const ox = new Float32Array(m), oy = new Float32Array(m), or = new Float32Array(m), ob = new Uint8Array(m);
      for (let i = 0; i < m; i++) { const j = perm[i]; ox[i] = tx[j]; oy[i] = ty[j]; or[i] = tr[j]; ob[i] = tb[j]; }
      return { n: m, tx: ox, ty: oy, tr: or, tb: ob, cx, cy };
    }

    function boxBlur(src, cols, rows, rad) {
      const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
      for (let r = 0; r < rows; r++) { let s = 0, c = 0; const o = r * cols;
        for (let q = -rad; q < cols; q++) {
          const a = q + rad, b2 = q - rad - 1;
          if (a < cols) { s += src[o + a]; c++; } if (b2 >= 0) { s -= src[o + b2]; c--; }
          if (q >= 0) tmp[o + q] = s / c;
        } }
      for (let q = 0; q < cols; q++) { let s = 0, c = 0;
        for (let r = -rad; r < rows; r++) {
          const a = r + rad, b2 = r - rad - 1;
          if (a < rows) { s += tmp[a * cols + q]; c++; } if (b2 >= 0) { s -= tmp[b2 * cols + q]; c--; }
          if (r >= 0) out[r * cols + q] = s / c;
        } }
      return out;
    }

    /* ----- пул частиц (растёт только при подготовке игры, в кадре не аллоцирует) ----- */
    let N = 0;
    let bx, by, br, fx0, fy0, fr0, tx, ty, tr, sx, sy, dl, ox, oy, vx, vy, fb, tbn, cb;
    function ensurePool(need) {
      if (need <= N) return;
      const grow = (a, T2) => { const b = new T2(need); if (a) b.set(a); return b; };
      bx = grow(bx, Float32Array); by = grow(by, Float32Array); br = grow(br, Float32Array);
      fx0 = grow(fx0, Float32Array); fy0 = grow(fy0, Float32Array); fr0 = grow(fr0, Float32Array);
      tx = grow(tx, Float32Array); ty = grow(ty, Float32Array); tr = grow(tr, Float32Array);
      sx = grow(sx, Float32Array); sy = grow(sy, Float32Array); dl = grow(dl, Float32Array);
      ox = grow(ox, Float32Array); oy = grow(oy, Float32Array); vx = grow(vx, Float32Array); vy = grow(vy, Float32Array);
      fb = grow(fb, Uint8Array); tbn = grow(tbn, Uint8Array); cb = grow(cb, Uint8Array);
      for (let i = N; i < need; i++) { bx[i] = CW * hash(i * 3.1); by[i] = CH * hash(i * 5.7); }
      N = need;
    }
    // цвета: 3 полосы × 33 ступени, упакованы для Uint32 (ABGR), готовятся при старте перехода
    const colPack = [new Uint32Array(33), new Uint32Array(33), new Uint32Array(33)];
    const colNow = new Uint32Array(3);
    const colStr = [new Array(33), new Array(33), new Array(33)];
    let palFrom = null, palTo = null, palNow = null;
    function prepColors(from, to) {
      palFrom = from; palTo = to;
      for (let b = 0; b < 3; b++) for (let s = 0; s <= 32; s++) {
        const c = mix(from[b], to[b], s / 32);
        colPack[b][s] = ((c[2] & 255) << 16) | ((c[1] & 255) << 8) | (c[0] & 255);
        colStr[b][s] = rgb(c);
      }
    }

    /* ----- фон: смешивание ----- */
    let bgMix = null, bgSnap = null;
    function snapBg() {                    // прерывание: текущий смешанный кадр становится «откуда»
      if (!bgSnap || bgSnap.width !== cvBg.width || bgSnap.height !== cvBg.height) { bgSnap = document.createElement('canvas'); bgSnap.width = cvBg.width; bgSnap.height = cvBg.height; }
      bgSnap.getContext('2d').drawImage(cvBg, 0, 0); return bgSnap;
    }
    function drawBgMix(now) {
      const k = ease(clamp((now - bgMix.t0) / MOTION.dur.m, 0, 1));
      bgCtx.globalAlpha = 1; bgCtx.drawImage(bgMix.snap || bgMix.from.frames[grainK], 0, 0);
      bgCtx.globalAlpha = k; bgCtx.drawImage(bgMix.to.frames[grainK], 0, 0); bgCtx.globalAlpha = 1;
      if (k >= 1) bgMix = null;
    }

    /* ----- состояние ----- */
    let active = null, trans = null, scr = null;
    const pointer = { x: -1e4, y: -1e4, in: false, px: 0, py: 0 };
    const par = { mx: 0, my: 0, cmx: 0, cmy: 0, sy: 0, csy: 0 };
    let visible = true, inView = true, raf = 0, last = 0, settled = true, alive = true;
    const stats = { frames: 0, worst: 0, js: 0, colorStep: 32, last: null };

    function setStageColors(b) {
      stage.style.setProperty('--ts-night', b.night);
      stage.style.setProperty('--ts-night-a', 'rgba(' + hex(b.night).join(',') + ',.94)');
      stage.style.setProperty('--ts-word', b.wordColor);
    }
    function fitWord(b) {
      word.textContent = b.word;
      word.style.fontSize = '100px';
      const w = word.offsetWidth || 1;
      const z = ZS || { l: 0, r: W, t: 0, b: H }, zw = z.r - z.l, zh = z.b - z.t;
      const cx = b.wordPos[0], side = 2 * Math.min(cx, 1 - cx);        // слово по центру в wordPos: не шире, чем влезает до краёв
      const maxW = zw * side * (ZS ? 0.94 : narrow ? 0.94 : 0.62), maxH = zh * (narrow ? 0.3 : 0.46);
      word.style.fontSize = Math.min((100 * maxW) / w, (100 * maxH) / 80).toFixed(1) + 'px';
      stage.style.setProperty('--ts-word-x', (z.l + b.wordPos[0] * zw).toFixed(1) + 'px');
      stage.style.setProperty('--ts-word-y', (z.t + b.wordPos[1] * zh).toFixed(1) + 'px');
    }

    const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=<>/';
    function scrambleFrame(t) {
      // 0..0.36 — старое слово рассыпается; на 0.36 — длина, кегль и место нового; к 0.86 — новое собрано
      const s = scr; if (!s) return;
      const k = t / MOTION.dur.scene;
      if (k >= 0.36 && !s.swapped) { s.swapped = true; fitWord(s.b); }
      if (k >= 1) { word.textContent = s.b.word; scr = null; return; }
      if (t - s.lastTick < 42) return; s.lastTick = t;
      const src = s.swapped ? s.b.word : s.from;
      let out = '';
      for (let i = 0; i < src.length; i++) {
        const ch = src[i];
        if (ch === ' ') { out += ' '; continue; }
        const keep = !s.swapped ? hash(i + 0.3) > k / 0.36 : k > 0.4 + 0.42 * ((i + hash(i * 9.1)) / src.length);
        out += keep ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      }
      word.textContent = out;
    }

    /* ----- переход ----- */
    function startTransition(b, instant) {
      const prev = active; active = b;
      ensurePool(Math.max(b.n, N));
      // прерывание посреди перехода: старт с текущих позиций и текущего смешанного цвета
      const from = trans && palFrom ? palFrom.map((c, k) => mix(c, palTo[k], stats.colorStep / 32)) : (palNow || b.colors);
      const ccx = prev ? prev.cx : CW / 2, ccy = prev ? prev.cy : CH / 2;
      for (let i = 0; i < N; i++) {
        fx0[i] = bx[i]; fy0[i] = by[i]; fr0[i] = br[i]; fb[i] = cb[i];
        if (i < b.n) { tx[i] = b.tx[i]; ty[i] = b.ty[i]; tr[i] = b.tr[i]; tbn[i] = b.tb[i]; }
        else { tr[i] = 0; tbn[i] = cb[i]; tx[i] = bx[i]; ty[i] = by[i]; }
        if (fr0[i] < 0.3 && tr[i] > 0) {           // спящая частица влетает к цели из-за края облака
          const a = hash(i * 1.9) * 6.2832, d = 120 + 220 * hash(i * 2.3);
          fx0[i] = tx[i] + Math.cos(a) * d; fy0[i] = ty[i] + Math.sin(a) * d; fr0[i] = 0;
        }
        // точка разлёта: от центра старой картинки наружу + дрейф к новой
        const ddx = fx0[i] - ccx, ddy = fy0[i] - ccy;
        const ang = Math.atan2(ddy, ddx) + (hash(i * 4.7) - 0.5) * 1.6, dist = 50 + 190 * hash(i * 6.1);
        sx[i] = fx0[i] + (tx[i] - fx0[i]) * 0.22 + Math.cos(ang) * dist;
        sy[i] = fy0[i] + (ty[i] - fy0[i]) * 0.22 + Math.sin(ang) * dist;
        const tdx = (tx[i] - b.cx) / CW, tdy = (ty[i] - b.cy) / CH;
        dl[i] = 0.1 * hash(i * 8.3) + 0.1 * clamp(Math.sqrt(tdx * tdx + tdy * tdy) * 1.6, 0, 1);
      }
      prepColors(from, b.colors);
      setStageColors(b);
      // фон: смешивание кадров в одном холсте (один слой вместо двух на время перехода)
      if (prev && prev.bg !== b.bg && (!instant || isReduced())) bgMix = { from: bgMix ? null : prev.bg, to: b.bg, t0: performance.now(), snap: bgMix ? snapBg() : null };
      else { bgMix = null; bgCtx.drawImage(b.bg.frames[0], 0, 0); }
      Object.keys(built).forEach((id) => {          // фон и вырезка — CSS-переходы, ретаргетятся при прерывании
        const x = built[id];
        if (x.cut) { x.cut.classList.toggle('is-on', x === b); if (x !== b) x.cut.classList.remove('has-hole'); }
      });
      if (instant) {
        for (let i = 0; i < N; i++) { bx[i] = tx[i]; by[i] = ty[i]; br[i] = tr[i]; cb[i] = tbn[i]; }
        palNow = b.colors; prepColors(b.colors, b.colors); trans = null; scr = null; stats.colorStep = 32;
        fitWord(b); drawDots(32);
        if (bgMix) kick();
        return;
      }
      trans = { t0: performance.now(), dur: MOTION.dur.scene }; stats.colorStep = 0;
      scr = { from: word.textContent || b.word, b, swapped: false, lastTick: -1e9 };
      crt();
      stats.frames = 0; stats.worst = 0; stats.js = 0;
      kick();
    }

    // скан-линия ЭЛТ: полоса сверху вниз (линейно, постоянное движение) + вспышка строк
    let scanAnims = [];
    function crt() {
      scanAnims.forEach((a) => a.cancel());
      scanAnims = [
        band.animate([{ transform: 'translate3d(0,-110%,0)', opacity: 0.9 }, { transform: 'translate3d(0,420%,0)', opacity: 0.9 }],
          { duration: MOTION.dur.s, delay: 230, easing: 'linear' }),
      ];
    }

    // reduced motion: без частиц и движения — точки гаснут и проявляются, фон и вырезка — opacity
    let fadeAnim = null;
    function crossfade(b) {
      if (fadeAnim) fadeAnim.cancel();
      fadeAnim = cvDots.animate([{ opacity: 1 }, { opacity: 0 }], { duration: MOTION.dur.xs, easing: CSS_EASE, fill: 'forwards' });
      fadeAnim.onfinish = () => {
        startTransition(b, true);
        fadeAnim.cancel(); fadeAnim = null;
        cvDots.animate([{ opacity: 0 }, { opacity: 1 }], { duration: MOTION.dur.s, easing: CSS_EASE });
      };
    }

    // новые цели для тех же частиц (размер сцены сменился посреди перехода): полёт продолжается к новым точкам
    function retarget(b) {
      const oldN = N; ensurePool(b.n);
      for (let i = 0; i < N; i++) {
        if (i < b.n) { tx[i] = b.tx[i]; ty[i] = b.ty[i]; tr[i] = b.tr[i]; tbn[i] = b.tb[i]; }
        else { tr[i] = 0; tx[i] = bx[i]; ty[i] = by[i]; }
        if (i >= oldN) { fx0[i] = sx[i] = tx[i]; fy0[i] = sy[i] = ty[i] + 40; fr0[i] = 0; dl[i] = 0.2; fb[i] = tbn[i]; }
      }
      active = b; bgMix = null; bgCtx.drawImage(b.bg.frames[0], 0, 0);
      Object.keys(built).forEach((id) => { const x = built[id]; if (x.cut) x.cut.classList.toggle('is-on', x === b); });
      if (scr && scr.swapped) fitWord(b);
    }
    // размеры сцены без пересборки (холст уже с запасом)
    function measureFast() { if (active && !scr) fitWord(active); }

    let reqId = 0;
    async function setGame(id) {
      if (!games[id]) return;
      gameId = id;
      const my = ++reqId;
      const b = await build(id);
      if (my !== reqId || !alive) return;          // пока готовилось, выбрали другую игру
      if (b === active && !trans) return;
      if (!active) startTransition(b, true);
      else if (isReduced()) crossfade(b);
      else startTransition(b, false);
      prebuild();
    }
    let prebuilt = false;
    function prebuild() {                          // остальные игры — заранее, в простое и не во время перехода
      if (prebuilt) return; prebuilt = true;
      const idle = window.requestIdleCallback || ((f) => setTimeout(f, 120));
      const next = (k) => {
        if (k >= ids.length || !alive) return;
        idle(() => {
          if (trans) { prebuilt = false; setTimeout(() => { prebuilt = true; next(k); }, MOTION.dur.scene); return; }
          build(ids[k]).then(() => next(k + 1));
        }, { timeout: 2000 });
      };
      next(0);
    }

    /* ----- кадр ----- */
    function kick() { if (!raf && visible && alive) { last = performance.now(); raf = requestAnimationFrame(frame); } }

    function frame(now) {
      raf = 0;
      if (!visible || !alive) return;
      const t0 = performance.now();
      const dtMs = Math.min(50, now - last); last = now;
      const dt = dtMs / 16.667;
      if (trans) { stats.frames++; if (dtMs > stats.worst) stats.worst = dtMs; }
      let busy = false;
      const red = isReduced();

      // параллакс: мышь + скролл
      if (!red) {
        const rect = stage.getBoundingClientRect();
        par.sy = clamp(-rect.top, 0, H);   // в покое слои совпадают; параллакс — когда сцена уходит вверх
        const kk = 1 - Math.pow(1 - 0.085, dt);
        par.cmx += (par.mx - par.cmx) * kk; par.cmy += (par.my - par.cmy) * kk; par.csy += (par.sy - par.csy) * Math.min(1, kk * 2.4);
        if (Math.abs(par.mx - par.cmx) > 0.0005 || Math.abs(par.my - par.cmy) > 0.0005 || Math.abs(par.sy - par.csy) > 0.3) busy = true;
      } else { par.cmx = par.cmy = par.csy = 0; }
      applyParallax();
      if (bgMix) { drawBgMix(now); busy = true; }

      // переход
      let dirty = false;
      if (trans) {
        const t = now - trans.t0, gt = t / trans.dur;
        scrambleFrame(t);
        dirty = true;
        if (gt >= 1) {
          for (let i = 0; i < N; i++) { bx[i] = tx[i]; by[i] = ty[i]; br[i] = tr[i]; cb[i] = tbn[i]; }
          palNow = palTo; trans = null; stats.colorStep = 32;
          if (scr) { word.textContent = scr.b.word; scr = null; }
          stats.last = { frames: stats.frames, ms: t, worst: stats.worst, jsPerFrame: stats.js / Math.max(1, stats.frames), N };
          stats.last.mode = mode; chooseMode(stats.frames / (t / 1000));
          window.dispatchEvent(new CustomEvent('tilt:scene-settled', { detail: Object.assign({ game: gameId }, stats.last) }));
        } else {
          busy = true;
          for (let i = 0; i < N; i++) {
            const p = clamp((gt - dl[i]) / 0.8, 0, 1);
            if (p < 0.4) {
              const q = ease(p / 0.4);
              bx[i] = fx0[i] + (sx[i] - fx0[i]) * q; by[i] = fy0[i] + (sy[i] - fy0[i]) * q;
              br[i] = fr0[i] * (1 - 0.4 * q); cb[i] = fb[i];
            } else {
              const q = easeMove((p - 0.4) / 0.6);
              bx[i] = sx[i] + (tx[i] - sx[i]) * q; by[i] = sy[i] + (ty[i] - sy[i]) * q;
              br[i] = fr0[i] * 0.6 + (tr[i] - fr0[i] * 0.6) * q; cb[i] = p < 0.46 ? fb[i] : tbn[i];
            }
          }
          stats.colorStep = Math.round(easeMove(clamp((gt - 0.28) / 0.34, 0, 1)) * 32);   // перекраска в момент зависания облака
        }
      }

      // отталкивание от курсора + пружина возврата
      const pushOn = pointer.in && !red;
      if (pushOn || !settled) {
        const R = Math.max(70, Math.min(150, W * 0.085)), R2 = R * R, px = pointer.x, py = pointer.y;
        const stiff = 0.07, damp = Math.pow(0.8, dt), force = 2.4;
        let energy = 0;
        for (let i = 0; i < N; i++) {
          let ax = -ox[i] * stiff, ay = -oy[i] * stiff;
          if (pushOn) {
            const dx = bx[i] + ox[i] - px, dy = by[i] + oy[i] - py, d2 = dx * dx + dy * dy;
            if (d2 < R2 && d2 > 0.01) { const d = Math.sqrt(d2), f = 1 - d / R, ff = f * f * force; ax += (dx / d) * ff; ay += (dy / d) * ff; }
          }
          vx[i] = (vx[i] + ax * dt) * damp; vy[i] = (vy[i] + ay * dt) * damp;
          ox[i] += vx[i] * dt; oy[i] += vy[i] * dt;
          energy += Math.abs(vx[i]) + Math.abs(vy[i]) + (Math.abs(ox[i]) + Math.abs(oy[i])) * 0.02;
        }
        settled = !pushOn && energy < N * 0.002;
        if (settled) for (let i = 0; i < N; i++) { ox[i] = oy[i] = vx[i] = vy[i] = 0; }
        busy = busy || !settled || pushOn;
        dirty = true;
      }

      if (dirty) drawDots(stats.colorStep);
      if (trans) stats.js += performance.now() - t0;
      if (busy) raf = requestAnimationFrame(frame);
    }

    /* Два отрисовщика: буфер (штампы + putImageData) — в 3 раза быстрее на машинах без GPU;
       пути (arc) — дешевле там, где canvas ускорен GPU и загрузка буфера дорогая.
       Первый переход идёт буфером, второй путями, дальше остаётся тот, у кого выше fps. */
    let mode = 'buf';
    const trial = { buf: 0, path: 0 };
    function chooseMode(fps) {
      if (trial[mode] || !fps) return;
      trial[mode] = fps;
      if (!trial.path) mode = 'path'; else mode = trial.buf >= trial.path ? 'buf' : 'path';
      if (mode === 'path') ctx.setTransform(BS, 0, 0, BS, 0, 0);
    }
    function drawDots(step) { if (mode === 'path') drawPath(step); else drawBuf(step); }
    function drawPath(step) {
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, BW, BH); ctx.setTransform(BS, 0, 0, BS, 0, 0);
      for (let b = 0; b < 3; b++) {
        ctx.fillStyle = colStr[b][step]; ctx.beginPath();
        for (let i = 0; i < N; i++) {
          if (cb[i] !== b) continue; const r = br[i]; if (r < 0.3) continue;
          const x = bx[i] + ox[i], y = by[i] + oy[i]; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 6.2832);
        }
        ctx.fill();
      }
    }
    function drawBuf(step) {
      const u = u32, bw = BW, bh = BH, s = BS, LV = stampLV;
      colNow[0] = colPack[0][step]; colNow[1] = colPack[1][step]; colNow[2] = colPack[2][step];
      u.fill(0);
      for (let i = 0; i < N; i++) {
        const rr = br[i] * s; if (rr < 0.25) continue;
        const x = (bx[i] + ox[i]) * s, y = (by[i] + oy[i]) * s;
        const xi = Math.floor(x), yi = Math.floor(y);
        let k = ((rr - 0.25) * 8 + 0.5) | 0; if (k >= LV) k = LV - 1;
        const m = (0.25 + k / 8 + 2) | 0;
        if (xi + m < 0 || yi + m < 0 || xi - m >= bw || yi - m >= bh) continue;
        const st = stamps[k * 4 + ((x - xi >= 0.5 ? 1 : 0) | (y - yi >= 0.5 ? 2 : 0))];
        const col = colNow[cb[i]], base = yi * bw + xi;
        if (xi - m >= 0 && yi - m >= 0 && xi + m < bw && yi + m < bh) {
          for (let j = 0; j < st.length; j += 2) { const o = base + st[j], a = st[j + 1]; if ((u[o] >>> 24) < a) u[o] = (a << 24) | col; }
        } else {
          const lim = bw * bh;
          for (let j = 0; j < st.length; j += 2) {
            const o = base + st[j]; if (o < 0 || o >= lim) continue;
            const ccol = o % bw; if (Math.abs(ccol - xi) > m + 1) continue;     // не переносить через край строки
            const a = st[j + 1]; if ((u[o] >>> 24) < a) u[o] = (a << 24) | col;
          }
        }
      }
      ctx.putImageData(img, 0, 0);
    }

    // глубина слоёв: [px на единицу мыши, доля прокрутки]. Фон дальше всех, вырезка ближе всех.
    const DEPTH = { bg: [10, 0.42], dots: [20, 0.26], word: [30, 0.12], cut: [44, -0.06] };
    function layerXY(d, out) {
      const m = finePointer.matches ? 1 : 0;
      out[0] = -par.cmx * d[0] * m; out[1] = -par.cmy * d[0] * 0.6 * m + par.csy * d[1];
      return out;
    }
    const tmpXY = [0, 0];
    function setT(node, d) { layerXY(d, tmpXY); node.style.transform = 'translate3d(' + tmpXY[0].toFixed(2) + 'px,' + tmpXY[1].toFixed(2) + 'px,0)'; }
    function applyParallax() {
      setT(lBg, DEPTH.bg); setT(lDots, DEPTH.dots); setT(lWord, DEPTH.word); setT(lCut, DEPTH.cut);
      if (active && active.cut && pointer.in && !isReduced()) {
        // дыра в вырезке под курсором: картинка растворяется в точки
        layerXY(DEPTH.cut, tmpXY);
        const c = active.cut;
        c.style.setProperty('--hx', (pointer.px + PAD - tmpXY[0] - c.dataset.x).toFixed(1) + 'px');
        c.style.setProperty('--hy', (pointer.py + PAD - tmpXY[1] - c.dataset.y).toFixed(1) + 'px');
      }
    }

    /* ----- ввод ----- */
    function onMove(e) {
      if (e.pointerType === 'touch' || isReduced()) return;
      const r = stage.getBoundingClientRect();
      const lx = e.clientX - r.left, ly = e.clientY - r.top;
      par.mx = (lx / r.width) * 2 - 1; par.my = (ly / r.height) * 2 - 1;
      pointer.px = lx; pointer.py = ly;
      layerXY(DEPTH.dots, tmpXY);
      pointer.x = lx + PAD - tmpXY[0]; pointer.y = ly + PAD - tmpXY[1];   // в координатах холста точек
      if (!pointer.in && active && active.cut) {
        active.cut.style.setProperty('--ts-hole', Math.round(Math.max(70, Math.min(150, W * 0.085)) * 1.1) + 'px');
        active.cut.classList.add('has-hole');
      }
      pointer.in = true; settled = false; kick();
    }
    function onLeave() {
      pointer.in = false; par.mx = 0; par.my = 0;
      Object.keys(built).forEach((id) => built[id].cut && built[id].cut.classList.remove('has-hole'));
      kick();
    }
    function onScroll() { if (visible) kick(); }
    function onGame(e) { if (e.detail && e.detail.game) setGame(e.detail.game); }
    function onVis() { visible = !document.hidden && inView; stage.classList.toggle('is-paused', !visible); if (visible) kick(); }
    function onMotionPref() {
      const red = isReduced();
      stage.classList.toggle('is-reduced', red);
      if (red) { onLeave(); if (trans && active) startTransition(active, true); }
      kick();
    }
    // зерно: кадры шума в активном фоне, 8 раз в секунду, только пока сцена видна и движение разрешено
    let grainK = 0;
    const grainT = setInterval(() => {
      if (!visible || isReduced() || !active || bgMix) return;
      grainK = (grainK + 1) % 3; bgCtx.drawImage(active.bg.frames[grainK], 0, 0);
    }, 125);
    const io = new IntersectionObserver(([e]) => { inView = e.isIntersecting; onVis(); }, { threshold: 0 });
    io.observe(stage);
    let rsT = 0;
    const ro = new ResizeObserver(() => {
      clearTimeout(rsT);
      rsT = setTimeout(async () => {
        const w = stage.clientWidth, h = stage.clientHeight;
        if (Math.abs(w - W) < 2 && Math.abs(h - H) < 2) return;
        const oldKey = W + 'x' + HB + (ZS ? ':' + Math.round(ZS.l) + ',' + Math.round(ZS.b) : '');
        const oldCW = CW, oldCH = CH;
        measure();
        const newKey = W + 'x' + HB + (ZS ? ':' + Math.round(ZS.l) + ',' + Math.round(ZS.b) : '');
        if (newKey === oldKey && CW === oldCW && CH === oldCH) { measureFast(); return; }   // секция подросла в пределах запаса холста
        const b = await build(gameId);
        if (trans) retarget(b);                    // посреди перехода: меняем цели на лету, без рывка
        else { active = null; palNow = null; startTransition(b, true); }
        prebuilt = false; prebuild();
      }, 160);
    });
    const mo = new MutationObserver(onMotionPref);
    mo.observe(document.body, { attributes: true, attributeFilter: ['data-motion'] });
    reducedMQ.addEventListener('change', onMotionPref);
    const pt = options.pointerTarget || stage;   // курсор можно ловить на всей секции, а не только на холсте
    pt.addEventListener('pointermove', onMove);
    pt.addEventListener('pointerleave', onLeave);
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVis);
    document.addEventListener('tilt:game', onGame);

    /* ----- старт ----- */
    measure();
    onMotionPref();
    const fontReady = document.fonts && document.fonts.load
      ? Promise.race([document.fonts.load('800 100px Doto'), new Promise((r) => setTimeout(r, 1500))]).catch(() => {}) : Promise.resolve();
    const ready = fontReady.then(() => setGame(gameId)).then(() => { ro.observe(stage); });

    return {
      ready,
      setGame,
      get game() { return gameId; },
      stats: () => stats.last,
      destroy() {
        alive = false; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); mo.disconnect();
        reducedMQ.removeEventListener('change', onMotionPref);
        pt.removeEventListener('pointermove', onMove); pt.removeEventListener('pointerleave', onLeave);
        window.removeEventListener('scroll', onScroll); document.removeEventListener('visibilitychange', onVis);
        document.removeEventListener('tilt:game', onGame);
        scanAnims.forEach((a) => a.cancel());
        clearInterval(grainT);
        [lBg, lDots, lWord, lCut, band].forEach((n) => n.remove());
        stage.classList.remove('ts-stage', 'is-paused', 'is-reduced');
      },
    };
  }

  window.TiltScene = { mount, MOTION };
})();
