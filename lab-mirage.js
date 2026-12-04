/* Точечная карта Mirage по настоящему радару (design/concepts/assets/radar-mirage.png).
   Клетка — пол, если в ней непрозрачный радар. Края пола крупнее и ярче, чтобы читались стены.
   Зоны — геодезическая окрестность точки (BFS по полу), маршруты — кратчайший путь по полу. */
(function () {
  'use strict';
  const D = window.DOTS;
  const CROP = [95, 145, 860, 740]; // x, y, w, h в пикселях радара 1024×1024

  // зоны: точка на радаре (px), радиус в клетках, подпись, вид подписи
  const ZONES = {
    A: { at: [556, 782], r: 7, label: 'A', kind: 'site-a' },
    B: { at: [232, 290], r: 7, label: 'B', kind: 'site-b' },
    mid: { at: [640, 470], r: 6, label: 'Мид' },
    apps: { at: [520, 222], r: 6, label: 'Апартаменты' },
    palace: { at: [770, 780], r: 6, label: 'Палас' },
    ramp: { at: [760, 662], r: 4, label: 'Рампа' },
    con: { at: [512, 560], r: 4, label: 'Коннектор' },
    t: { at: [902, 368], r: 5, label: 'T', kind: 'spawn' },
    ct: { at: [318, 712], r: 5, label: 'CT', kind: 'spawn' },
  };
  // маршруты атаки: через какие зоны идти
  const ROUTES = {
    rampA: { name: 'Выход на A через Рампу', via: ['t', 'ramp', 'A'] },
    palaceA: { name: 'Выход на A через Палас', via: ['t', 'palace', 'A'] },
    appsB: { name: 'Выход на B через Апартаменты', via: ['t', 'apps', 'B'] },
    midA: { name: 'Мид, Коннектор, A', via: ['t', 'mid', 'con', 'A'] },
  };

  function build(img, W, H, P) {
    const [cx, cy, cw, ch] = CROP;
    const cols = Math.floor(W / P), rows = Math.floor(H / P), n = cols * rows;
    const offX = (W - cols * P) / 2 + P / 2, offY = (H - rows * P) / 2 + P / 2;
    // радар в размер сетки, по 3 пикселя на клетку
    const SS = 3, c = document.createElement('canvas'); c.width = cols * SS; c.height = rows * SS;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, cx, cy, cw, ch, 0, 0, c.width, c.height);
    const px = g.getImageData(0, 0, c.width, c.height).data;
    const floor = new Uint8Array(n), xs = new Float32Array(n), ys = new Float32Array(n), warm = new Uint8Array(n);
    for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
      const i = r * cols + q;
      xs[i] = offX + q * P; ys[i] = offY + r * P;
      let a = 0, rr = 0, bb = 0, k = 0;
      for (let y = r * SS; y < r * SS + SS; y++) for (let x = q * SS; x < q * SS + SS; x++) { const j = (y * c.width + x) * 4; a += px[j + 3]; rr += px[j]; bb += px[j + 2]; k++; }
      floor[i] = a / k > 150 ? 1 : 0;
      warm[i] = rr / k > bb / k + 14 ? 1 : 0; // коричневые постройки (Апартаменты, Палас)
    }
    // одиночные клетки пола и дырки
    for (let r = 1; r < rows - 1; r++) for (let q = 1; q < cols - 1; q++) {
      const i = r * cols + q, s = floor[i - 1] + floor[i + 1] + floor[i - cols] + floor[i + cols];
      if (floor[i] && s === 0) floor[i] = 0; else if (!floor[i] && s === 4) floor[i] = 1;
    }
    const edge = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      if (!floor[i]) continue;
      const q = i % cols, r = (i / cols) | 0;
      if (q === 0 || r === 0 || q === cols - 1 || r === rows - 1 || !floor[i - 1] || !floor[i + 1] || !floor[i - cols] || !floor[i + cols]) edge[i] = 1;
    }
    const map = { W, H, P, cols, rows, n, xs, ys, floor, edge, warm };
    map.cellOf = (pxX, pxY) => {
      const x = ((pxX - cx) / cw) * W, y = ((pxY - cy) / ch) * H;
      const q = Math.round((x - offX) / P), r = Math.round((y - offY) / P);
      let best = -1, bd = 1e9;
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const qq = q + dx, rr2 = r + dy; if (qq < 0 || rr2 < 0 || qq >= cols || rr2 >= rows) continue;
        const i = rr2 * cols + qq; if (!floor[i]) continue;
        const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; }
      }
      return best;
    };
    map.toXY = (pxX, pxY) => [((pxX - cx) / cw) * W, ((pxY - cy) / ch) * H];
    map.zones = {};
    Object.entries(ZONES).forEach(([k, z]) => {
      const seed = map.cellOf(z.at[0], z.at[1]);
      const dist = bfs(map, seed, z.r);
      const cells = []; for (let i = 0; i < n; i++) if (dist[i] >= 0) cells.push(i);
      const [x, y] = map.toXY(z.at[0], z.at[1]);
      map.zones[k] = Object.assign({}, z, { seed, cells, dist, x, y });
    });
    return map;
  }

  // BFS по полу (4 соседа); limit — макс. расстояние в клетках
  function bfs(map, from, limit = 1e9) {
    const { n, cols, floor } = map, dist = new Int32Array(n).fill(-1);
    if (from < 0) return dist;
    const qu = new Int32Array(n); let h = 0, t = 0; qu[t++] = from; dist[from] = 0;
    while (h < t) {
      const i = qu[h++], d = dist[i]; if (d >= limit) continue;
      const q = i % cols;
      const nb = [q > 0 ? i - 1 : -1, q < cols - 1 ? i + 1 : -1, i - cols, i + cols];
      for (const k of nb) if (k >= 0 && k < n && floor[k] && dist[k] < 0) { dist[k] = d + 1; qu[t++] = k; }
    }
    return dist;
  }

  // кратчайший путь a -> b по полу: массив клеток
  function path(map, a, b) {
    const dist = bfs(map, b), out = [a]; let i = a;
    const { cols, n } = map;
    if (dist[a] < 0) return out;
    while (i !== b) {
      const q = i % cols; let nx = -1;
      for (const k of [q > 0 ? i - 1 : -1, q < cols - 1 ? i + 1 : -1, i - cols, i + cols]) if (k >= 0 && k < n && dist[k] >= 0 && dist[k] < dist[i]) { nx = k; break; }
      if (nx < 0) break; out.push(nx); i = nx;
    }
    return out;
  }

  // маршрут через зоны -> для каждой клетки «момент» (0..1), когда до неё доходит фронт; -1 — не на маршруте
  function route(map, via, width = 1) {
    let cells = [];
    for (let k = 0; k < via.length - 1; k++) {
      const p = path(map, map.zones[via[k]].seed, map.zones[via[k + 1]].seed);
      cells = cells.concat(k ? p.slice(1) : p);
    }
    const at = new Float32Array(map.n).fill(-1), L = cells.length - 1 || 1;
    const { cols, n } = map;
    cells.forEach((c, idx) => {
      const tt = idx / L, q0 = c % cols, r0 = (c / cols) | 0;
      for (let dy = -width; dy <= width; dy++) for (let dx = -width; dx <= width; dx++) {
        const q = q0 + dx, r = r0 + dy; if (q < 0 || q >= cols || r < 0 || r >= map.rows) continue;
        const i = r * cols + q; if (i >= 0 && i < n && map.floor[i] && (at[i] < 0 || at[i] > tt)) at[i] = tt;
      }
    });
    return { at, cells, target: via[via.length - 1] };
  }

  /* ---------- отрисовка с подписями и анимацией маршрута ----------
     wrap — контейнер position:relative; внутри создаются canvas и слой подписей.
     Возвращает { play(routeKey), hover(zoneKey|null), map }. */
  const css = (k) => getComputedStyle(document.documentElement).getPropertyValue(k).trim();
  function mount(wrap, W, H, P, opts = {}) {
    const canvas = document.createElement('canvas');
    wrap.appendChild(canvas);
    const ctx = D.setup(canvas, W, H);
    const labels = document.createElement('div'); labels.className = 'map-labels'; wrap.appendChild(labels);
    const C = { dot: css('--lab-dot'), floor: css('--map-floor') || '#57554F', wall: css('--map-wall') || '#A5A29B', accent: css('--lab-accent') };
    let map = null, routeState = null, hoverKey = null, hoverT = 0, raf = 0;
    const api = { map: null, ready: null };

    api.ready = D.load('mirage').then((img) => {
      map = api.map = build(img, W, H, P);
      // подписи: зоны — чип с подложкой, A/B — крупная моно-буква в квадрате
      Object.entries(map.zones).forEach(([k, z]) => {
        if (opts.labels === false) return;
        if (opts.only && !opts.only.includes(k)) return;
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'map-label' + (z.kind ? ' map-label--' + z.kind : '');
        el.textContent = z.label;
        el.style.left = z.x + 'px'; el.style.top = z.y + 'px';
        el.addEventListener('pointerenter', () => api.hover(k));
        el.addEventListener('pointerleave', () => api.hover(null));
        el.addEventListener('focus', () => api.hover(k));
        el.addEventListener('blur', () => api.hover(null));
        labels.appendChild(el);
      });
      draw(performance.now());
    });

    // радиусы в долях шага
    const R_FLOOR = 0.24, R_WALL = 0.36, R_LIT = 0.42, R_HEAD = 0.5;
    function draw(now) {
      if (!map) return false;
      const { n, xs, ys, floor, edge } = map;
      ctx.clearRect(0, 0, W, H);
      const rs = new Float32Array(n), lit = new Float32Array(n), white = new Float32Array(n);
      let busy = false;

      // маршрут: фронт идёт по пути, следом заливается цель
      const ROUTE_MS = 1400, FLOOD_MS = 640;
      let front = 2, flood = 1;
      if (routeState) {
        const e = now - routeState.t0;
        front = D.reduced() ? 2 : D.easeMove(Math.min(1, e / ROUTE_MS));
        flood = D.reduced() ? 1 : D.ease(D.clamp((e - ROUTE_MS + 120) / FLOOD_MS));
        if (!D.reduced() && e < ROUTE_MS + FLOOD_MS) busy = true;
      }
      // наведение на подпись: зона светлеет за --dur
      const hk = hoverKey || (hoverT > 0 ? api._lastHover : null);
      const hT = D.reduced() ? (hoverKey ? 1 : 0) : hoverT;

      for (let i = 0; i < n; i++) {
        if (!floor[i]) continue;
        rs[i] = (edge[i] ? R_WALL : R_FLOOR) * P;
      }
      if (routeState) {
        const { at, target } = routeState.r;
        const head = 0.05;
        for (let i = 0; i < n; i++) {
          if (at[i] < 0 || at[i] > front) continue;
          const d = front - at[i];
          lit[i] = 1; rs[i] = (d < head && front < 1 ? R_HEAD : R_LIT) * P;
        }
        const z = map.zones[target], maxD = z.r;
        for (const i of z.cells) if (z.dist[i] <= flood * maxD && flood > 0) { lit[i] = 1; rs[i] = R_LIT * P; }
      }
      if (hk && hT > 0) for (const i of map.zones[hk].cells) { white[i] = hT; rs[i] = (R_FLOOR + (R_LIT - R_FLOOR) * hT) * P; }

      // площадки A и B подкрашены всегда: A — акцент, B — светлая
      const siteA = new Uint8Array(n), siteB = new Uint8Array(n);
      map.zones.A.cells.forEach((i) => { siteA[i] = 1; });
      map.zones.B.cells.forEach((i) => { siteB[i] = 1; });

      const pass = (color, alpha, pick) => {
        const r2 = new Float32Array(n); let any = false;
        for (let i = 0; i < n; i++) if (floor[i] && pick(i)) { r2[i] = rs[i]; any = true; }
        if (!any) return;
        ctx.globalAlpha = alpha; ctx.fillStyle = color; D.dots(ctx, xs, ys, r2, n, 'circle', P); ctx.globalAlpha = 1;
      };
      pass(C.floor, 1, (i) => !edge[i] && !lit[i] && !white[i] && !siteA[i] && !siteB[i]);
      pass(C.wall, 1, (i) => edge[i] && !lit[i] && !white[i] && !siteA[i] && !siteB[i]);
      pass(C.accent, 0.75, (i) => siteA[i] && !lit[i] && !white[i]);
      pass(C.dot, 0.75, (i) => siteB[i] && !lit[i] && !white[i]);
      pass(C.dot, 1, (i) => white[i] > 0 && !lit[i]);
      pass(C.accent, 1, (i) => lit[i] > 0);
      return busy;
    }

    function tick(now) {
      raf = 0;
      if (!D.reduced() && hoverT !== (hoverKey ? 1 : 0)) {
        const step = 16 / D.MOTION.dur.xs; // ~160 мс
        hoverT = hoverKey ? Math.min(1, hoverT + step) : Math.max(0, hoverT - step);
      }
      const busy = draw(now);
      if (busy || (!D.reduced() && hoverT !== (hoverKey ? 1 : 0))) raf = requestAnimationFrame(tick);
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

    api.play = (key) => api.ready.then(() => {
      routeState = { key, t0: performance.now(), r: route(map, ROUTES[key].via) };
      wrap.querySelectorAll('.map-label').forEach((el) => el.classList.toggle('is-target', el.textContent === map.zones[routeState.r.target].label));
      kick();
    });
    api.clear = () => { routeState = null; kick(); };
    api.hover = (k) => { if (k) api._lastHover = k; hoverKey = k; if (D.reduced()) hoverT = k ? 1 : 0; kick(); };
    api.redraw = () => kick();
    return api;
  }

  window.MIRAGE = { CROP, ZONES, ROUTES, build, bfs, path, route, mount };
})();
