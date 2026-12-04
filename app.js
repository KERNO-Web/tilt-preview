/* TILT v3: данные-заглушки, точечные сцены, табло, смена игры, лента, купон, чат.
   Точки рисует движок лаборатории (lab-dots.js, копия design/lab/assets/dots.js): вырезка фона, силуэт, деталь в акцент.
   Флаги: <body data-motion="off"> — без анимации сцены; data-celebrate="off" — без праздника выигрыша; prefers-reduced-motion = off. */
(function () {
  'use strict';
  const D = window.DOTS;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const css = (k, el = document.documentElement) => getComputedStyle(el).getPropertyValue(k).trim();
  const I = (n) => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${window.TILT_ICONS[n]}</svg>`;
  const fmt = new Intl.NumberFormat('ru-RU');
  const money = (n) => fmt.format(Math.round(n)).replace(/\s/g, ' ');
  const odd = (n) => n.toFixed(2);
  const pad = (n) => String(n).padStart(2, '0');
  const clock = (s, long) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h || long ? `${h}:${pad(m)}:${pad(x)}` : `${m}:${pad(x)}`; };
  const still = () => D.reduced();

  /* ---------- данные-заглушки ---------- */
  const T = {
    navi: ['NAVI', 1], vitality: ['Vitality', 1], spirit: ['Team Spirit', 1], mouz: ['MOUZ', 1], faze: ['FaZe', 1], g2: ['G2', 1],
    furia: ['FURIA', 1], falcons: ['Falcons', 1], mongolz: ['The MongolZ', 1], astralis: ['Astralis', 1], liquid: ['Team Liquid', 1],
    aurora: ['Aurora', 1], t1: ['T1', 1], geng: ['Gen.G', 1], tundra: ['Tundra', 0], betboom: ['BetBoom', 0], hle: ['Hanwha Life', 0], kt: ['KT Rolster', 0],
  };
  const G = { cs2: 'CS2', dota: 'Dota 2', lol: 'LoL' };
  const M = [
    { id: 'm1', g: 'cs2', ev: 'IEM Chengdu 2026', stage: 'полуфинал', bo: 3, st: 'live', a: 'spirit', b: 'mouz', o: [1.54, 2.38], sc: [1, 0], part: 'Карта 2, Mirage' },
    { id: 'm4', g: 'cs2', ev: 'ESL Challenger Doha', stage: 'группа A', bo: 3, st: 'live', a: 'furia', b: 'falcons', o: [2.65, 1.47], sc: [0, 0], part: 'Карта 1, Inferno' },
    { id: 'm2', g: 'dota', ev: 'DreamLeague S27', stage: 'группа B', bo: 3, st: 'live', a: 'liquid', b: 'aurora', o: [1.83, 1.97], sc: [1, 0], part: 'Игра 2' },
    { id: 'm3', g: 'lol', ev: 'KeSPA Cup 2026', stage: 'финал', bo: 5, st: 'live', a: 't1', b: 'geng', o: [2.10, 1.72], sc: [1, 1], part: 'Игра 3' },
    { id: 'm6', g: 'dota', ev: 'DreamLeague S27', stage: 'группа B', bo: 3, st: 'soon', day: 0, a: 'spirit', b: 'tundra', o: [1.65, 2.20], time: '20:15', cd: 3435 },
    { id: 'm5', g: 'cs2', ev: 'PGL Masters Bucharest 2026', stage: 'полуфинал', bo: 3, st: 'soon', day: 0, a: 'navi', b: 'vitality', o: [1.86, 1.94], time: '21:00', cd: 6135 },
    { id: 'm7', g: 'dota', ev: 'DreamLeague S27', stage: 'группа A', bo: 3, st: 'soon', day: 0, a: 'betboom', b: 'falcons', o: [2.05, 1.75], time: '22:45', cd: 12435 },
    { id: 'm8', g: 'cs2', ev: 'PGL Masters Bucharest 2026', stage: 'полуфинал', bo: 3, st: 'soon', day: 0, a: 'g2', b: 'faze', o: [1.72, 2.08], time: '23:30', cd: 15135 },
    { id: 'm10', g: 'lol', ev: 'KeSPA Cup 2026', stage: 'матч за 3 место', bo: 5, st: 'soon', day: 1, a: 'hle', b: 'kt', o: [1.48, 2.62], time: '12:00', cd: 60135 },
    { id: 'm9', g: 'cs2', ev: 'IEM Chengdu 2026', stage: 'финал', bo: 5, st: 'soon', day: 1, a: 'astralis', b: 'mongolz', o: [2.30, 1.60], time: '14:00', cd: 67335 },
    { id: 'm11', g: 'cs2', ev: 'IEM Chengdu 2026', stage: 'четвертьфинал', bo: 3, st: 'done', a: 'vitality', b: 'faze', o: [1.38, 3.05], sc: [2, 0], win: 0, when: 'Сегодня, 16:00', bet: { s: 2000, side: 0 } },
    { id: 'm12', g: 'dota', ev: 'DreamLeague S27', stage: 'группа A', bo: 3, st: 'done', a: 'aurora', b: 'spirit', o: [2.15, 1.70], sc: [2, 1], win: 0, when: 'Сегодня, 15:30', bet: null },
    { id: 'm13', g: 'lol', ev: 'KeSPA Cup 2026', stage: 'полуфинал', bo: 5, st: 'done', a: 'geng', b: 'hle', o: [1.44, 2.80], sc: [3, 1], win: 0, when: 'Сегодня, 13:00', bet: { s: 500, side: 1 } },
    { id: 'm14', g: 'cs2', ev: 'ESL Challenger Doha', stage: 'группа A', bo: 3, st: 'done', a: 'mouz', b: 'g2', o: [2.40, 1.58], sc: [2, 1], win: 0, when: 'Сегодня, 12:00', bet: { s: 500, side: 0 } },
  ];
  const byId = Object.fromEntries(M.map((m) => [m.id, m]));
  const name = (k) => T[k][0];
  const logo = (k, size) => (T[k][1] ? `<img class="logo" src="logos/${k}.png" alt="" width="${size}" height="${size}">` : `<span aria-hidden="true"></span>`);

  /* главный объект для каждой игры */
  const HERO = {
    all: { id: 'm5', kick: ['Матч дня', 'Самый крупный пул ставок на сегодня'], art: { map: true, still: true },
      facts: [['Турнир', 'PGL Masters Bucharest 2026'], ['Стадия', 'Полуфинал'], ['Формат', 'BO3'], ['Начало', 'Сегодня, <span class="num">21:00</span>']],
      tablo: { label: 'До начала', cd: 6135 }, split: [51, 49], cap: ['Counter-Strike 2', 'Карта Mirage'] },
    cs2: { id: 'm1', live: true, kick: ['Идёт сейчас', 'Главный матч CS2'], art: { map: true },
      facts: [['Турнир', 'IEM Chengdu 2026'], ['Стадия', 'Полуфинал'], ['Формат', 'BO3'], ['Карта', '2 из 3, Mirage']],
      tablo: { label: 'Раунды на карте', text: '11:9' }, event: 'Бомба заложена на A', split: [64, 36], cap: ['Mirage, раунд 21', '<b>Атака вышла на A через Рампу</b>'] },
    dota: { id: 'm2', live: true, kick: ['Идёт сейчас', 'Главный матч Dota 2'], art: { fig: 'jugg' },
      facts: [['Турнир', 'DreamLeague S27'], ['Стадия', 'Группа B'], ['Формат', 'BO3'], ['Убийства', '<span class="num">18:14</span>']],
      tablo: { label: 'Игра 2 идёт', up: 1872 }, event: 'Team Liquid забрали Рошана', split: [58, 42], cap: ['Dota 2', 'Джаггернаут'], fit: { fx: 0.5, fy: 0.5, zoom: 1 } },
    lol: { id: 'm3', live: true, kick: ['Идёт сейчас', 'Главный матч League of Legends'], art: { fig: 'jinx' },
      facts: [['Турнир', 'KeSPA Cup 2026'], ['Стадия', 'Финал'], ['Формат', 'BO5'], ['Убийства', '<span class="num">9:11</span>']],
      tablo: { label: 'Игра 3 идёт', up: 1445 }, event: 'Бой у Барона', split: [47, 53], cap: ['League of Legends', 'Джинкс'] },
  };

  /* ---------- точечная сцена: сборка, рассыпание, рябь от курсора ---------- */
  function Scene(canvas, preset, W, H, o) {
    const ctx = D.setup(canvas, W, H);
    let f = null, base = null, bgr = null, seed = null, t0 = 0, outT0 = 0, out = false, raf = 0, ripples = [], col = null, lastRip = 0;
    const api = {};
    const P = o.pitch;
    function colors() {
      const night = o.night ? o.night() : false;
      col = { main: css(night ? '--dot-night' : '--dot-ink'), acc: css('--dot-acc'), bg: night ? css('--dot-bg') : 'rgba(18,18,17,.13)' };
    }
    api.ready = D.load(preset.src).then((img) => {
      f = D.field(img, W, H, Object.assign({}, preset, { pitch: P }));
      base = D.radii(f);
      bgr = new Float32Array(f.n);
      const k = (f.P / 2) * f.size;
      for (let i = 0; i < f.n; i++) bgr[i] = f.bgv && f.bgv[i] > 0 ? Math.sqrt(f.bgv[i]) * k : 0;
      seed = new Float32Array(f.n);
      for (let i = 0; i < f.n; i++) seed[i] = D.hash(i) * 0.45 + (f.xs[i] / W) * 0.35 + (f.ys[i] / H) * 0.2;
      colors(); t0 = performance.now(); kick();
    });
    function frame(now) {
      raf = 0;
      if (!f) return;
      const s = still();
      ctx.clearRect(0, 0, W, H);
      let busy = false;
      const n = f.n, xs = new Float32Array(n), ys = new Float32Array(n), rm = new Float32Array(n), ra = new Float32Array(n), rb = new Float32Array(n);
      ripples = ripples.filter((r) => now - r.t < 1100);
      if (ripples.length && !s) busy = true;
      for (let i = 0; i < n; i++) {
        let k = s ? 1 : D.ease(D.clamp((now - t0 - seed[i] * 700) / 420));
        if (k < 1) busy = true;
        let ko = 0;
        if (out) { ko = s ? 1 : D.ease(D.clamp((now - outT0 - seed[i] * 260) / 300)); if (ko < 1) busy = true; }
        let m = k * (1 - ko);
        if (!s) for (const r of ripples) {
          const age = now - r.t, d = Math.hypot(f.xs[i] - r.x, f.ys[i] - r.y), front = age * 0.38;
          const w = Math.exp(-((d - front) * (d - front)) / (2 * 16 * 16)) * (1 - age / 1100);
          m *= 1 + 0.8 * w;
        }
        xs[i] = f.xs[i] + (D.hash(i + 3) - 0.5) * P * 5 * ko;
        ys[i] = f.ys[i] + (D.hash(i + 9) - 0.5) * P * 5 * ko + ko * P * 3;
        const r = base[i] * m;
        if (f.acc && f.acc[i]) ra[i] = r; else rm[i] = r;
        rb[i] = bgr[i] * k * (1 - ko);
      }
      ctx.fillStyle = col.bg; D.dots(ctx, xs, ys, rb, n, f.shape, P);
      ctx.fillStyle = col.main; D.dots(ctx, xs, ys, rm, n, f.shape, P);
      ctx.fillStyle = col.acc; D.dots(ctx, xs, ys, ra, n, f.shape, P);
      if (busy) kick();
    }
    function kick() { if (!raf) raf = requestAnimationFrame(frame); }
    if (o.ripple) canvas.addEventListener('pointermove', (e) => {
      const now = performance.now();
      if (still() || now - lastRip < 140) return;
      lastRip = now; const r = canvas.getBoundingClientRect();
      ripples.push({ x: e.clientX - r.left, y: e.clientY - r.top, t: now }); kick();
    });
    api.recolor = () => { colors(); kick(); };
    api.replay = () => { t0 = performance.now(); kick(); };
    api.out = () => new Promise((res) => { out = true; outT0 = performance.now(); kick(); setTimeout(res, still() ? 0 : 520); });
    document.addEventListener('tilt:theme', api.recolor);
    return api;
  }

  /* ---------- табло из точек: цифры шрифтом 5×7, сменившийся знак собирается заново ---------- */
  Object.assign(D.GLYPH, {
    x: ['00000', '10001', '01010', '00100', '01010', '10001', '00000'],
    '?': ['01110', '10001', '00001', '00110', '00100', '00000', '00100'],
    K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
    A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  });
  function Tablo(canvas, o) {
    let txt = '', prev = '', t0 = 0, raf = 0, ctx = null, cols = [], W = 0;
    const P = o.pitch;
    function frame(now) {
      raf = 0;
      const k = still() ? 1 : D.ease(D.clamp((now - t0) / 260));
      ctx.clearRect(0, 0, W, 7 * P);
      const on = css(o.on || '--on-night', o.el), off = o.off ? css(o.off, o.el) : null;
      cols.forEach((c, x) => c.bits.forEach((b, y) => {
        const changed = prev[c.ch] !== txt[c.ch];
        const cx = x * P + P / 2, cy = y * P + P / 2;
        if (b) { ctx.fillStyle = on; const r = P * 0.42 * (changed ? k : 1); if (r > 0.3) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill(); } }
        else if (off && !c.gap) { ctx.fillStyle = off; ctx.beginPath(); ctx.arc(cx, cy, P * 0.16, 0, 7); ctx.fill(); }
      }));
      if (k < 1) raf = requestAnimationFrame(frame);
      else prev = txt;
    }
    return {
      set(s) {
        if (s === txt) return;
        prev = txt.length === s.length ? txt : ''; txt = s;
        cols = D.glyphCols(s); W = cols.length * P;
        ctx = D.setup(canvas, W, 7 * P);
        t0 = performance.now(); if (!raf) raf = requestAnimationFrame(frame);
      },
      redraw() { prev = txt; t0 = 0; if (!raf) raf = requestAnimationFrame(frame); },
    };
  }

  /* ---------- плитки игр ---------- */
  /* растр плиток — мелкий, как в A3: готовые полутоновые картинки, перекрашиваются под палитру */
  const TILE = { cs2: 'tiles/t-cs2.png', dota: 'tiles/t-dota.png', lol: 'tiles/t-lol.png' };
  let game = 'all';
  function drawTile(c, g) {
    const W = 136, H = 96, ctx = D.setup(c, W, H), img = new Image();
    let t0 = 0;
    const paint = (now) => {
      const k = still() || !t0 ? 1 : D.ease(D.clamp((now - t0) / 360));
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.clearRect(0, 0, W, H);
      const s = Math.max(W / img.width, H / img.height), w = img.width * s, h = img.height * s;
      ctx.globalAlpha = k; ctx.drawImage(img, (W - w) / 2, (H - h) / 2 - (h > H + 20 ? (h - H) * 0.2 : 0) + (1 - k) * 6, w, h);
      ctx.globalCompositeOperation = 'source-in'; ctx.globalAlpha = 1;
      ctx.fillStyle = css(game === g ? '--dot-night' : '--dot-ink'); ctx.fillRect(0, 0, W, H);
      if (k < 1) requestAnimationFrame(paint);
    };
    img.onload = () => paint(0);
    img.src = TILE[g];
    c._replay = () => { if (!img.complete) return; t0 = performance.now(); requestAnimationFrame(paint); };
  }
  function renderTiles() {
    const live = (g) => M.filter((m) => m.st === 'live' && (g === 'all' || m.g === g)).length;
    const cnt = (g) => M.filter((m) => m.st !== 'done' && (g === 'all' || m.g === g)).length;
    $('#games').innerHTML = [['all', 'Все игры'], ['cs2', 'CS2'], ['dota', 'Dota 2'], ['lol', 'LoL']].map(([g, t]) =>
      `<button class="game${g === 'all' ? ' game--all' : ''}" data-game="${g}" aria-pressed="${g === game}">
        <span class="game-txt"><span class="game-name">${t}</span><span class="game-facts"><span class="live"><i></i><b>${live(g)}</b>${live(g) === 1 ? 'идёт' : 'идут'}<span class="long"> сейчас</span></span><span><b>${cnt(g)}</b>в линии</span></span></span>
        ${g === 'all' ? '' : `<canvas class="game-art" aria-hidden="true"></canvas>`}</button>`).join('');
    if (innerWidth < 760) return;
    $$('#games .game[data-game]').forEach((b) => { if (b.dataset.game !== 'all') drawTile($('canvas', b), b.dataset.game); });
  }

  /* ---------- хиро ---------- */
  let heroScene = null, heroTablo = null, heroMap = null;
  function renderHero(first) {
    const h = HERO[game], m = byId[h.id];
    const el = $('#hero');
    const scoreA = m.sc ? m.sc[0] : null, scoreB = m.sc ? m.sc[1] : null;
    const pick = (sd) => `<button class="pick" data-pick="${m.id}:${sd}" aria-pressed="false" aria-label="Добавить в купон: победа ${name(sd ? m.b : m.a)}, коэффициент ${odd(m.o[sd])}"><span class="pick-label"><small>П${sd + 1}</small>Победа ${name(sd ? m.b : m.a)}</span><span class="pick-odds">${odd(m.o[sd])}</span><span class="dir" aria-hidden="true"></span></button>`;
    el.innerHTML = `<div class="wrap">
      <div class="hero-main">
        <div class="hero-kicker">${h.live ? `<span class="badge badge--live"><i></i>${h.kick[0]}</span>` : `<span>${h.kick[0]}</span>`}<span class="kick-d">${h.kick[1]}</span><span class="kick-m">${h.facts[0][1]}, ${h.facts[2][1]}</span></div>
        <div class="hero-top">
          <dl class="facts">${h.facts.map(([a, b]) => `<div style="display:contents"><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
          <div class="tablo"><span>${h.tablo.label}</span><canvas id="hero-tablo" role="img"></canvas></div>
        </div>
        <h2 class="sr" id="hero-h">${name(m.a)} против ${name(m.b)}</h2>
        <div class="side">${logo(m.a, 72)}<span class="team-xl">${name(m.a)}</span>${scoreA !== null ? `<span class="score${scoreA >= scoreB ? ' lead' : ''}">${scoreA}</span>` : ''}</div>
        <div class="side">${logo(m.b, 72)}<span class="team-xl">${name(m.b)}</span>${scoreB !== null ? `<span class="score${scoreB >= scoreA ? ' lead' : ''}">${scoreB}</span>` : ''}</div>
        ${h.event ? `<p class="event"><i></i>${h.event}${game === 'cs2' ? ', взрыв через <span class="num" data-cd="34">0:34</span>' : ''}</p>` : ''}
        <div class="split"><div class="dotbar" aria-hidden="true"><i style="flex:${h.split[0]}"></i><i style="flex:${h.split[1]}"></i></div>
          <div class="split-legend"><span>Ставки игроков: <b>${h.split[0]}%</b> на ${name(m.a)}</span><span><b>${h.split[1]}%</b> на ${name(m.b)}</span></div></div>
        <div class="picks">${pick(0)}${pick(1)}</div>
      </div>
      <figure class="hero-art${h.art.map ? ' hero-art--map' : ''}"><div class="stage" id="stage"></div><figcaption${h.art.map ? '' : ' class="sr"'}><span>${h.cap[0]}</span><span>${h.cap[1]}</span></figcaption></figure>
    </div>`;
    // табло: таймер до начала, счёт раундов или время игры
    const tc = $('#hero-tablo');
    heroTablo = Tablo(tc, { pitch: innerWidth < 760 ? 5 : 6, on: '--on-night', off: '--night-rule', el: tc });
    const tick = () => {
      if (h.tablo.cd) { heroTablo.set(clock(h.tablo.cd, true)); tc.setAttribute('aria-label', 'До начала ' + clock(h.tablo.cd, true)); }
      else if (h.tablo.up) { heroTablo.set(clock(h.tablo.up)); tc.setAttribute('aria-label', 'Время игры ' + clock(h.tablo.up)); }
      else { heroTablo.set(h.tablo.text); tc.setAttribute('aria-label', 'Счёт ' + h.tablo.text); }
    };
    heroTablo.tick = () => { if (h.tablo.cd) h.tablo.cd--; if (h.tablo.up) h.tablo.up++; tick(); };
    tick();
    // точки справа
    const stage = $('#stage');
    const sr = stage.getBoundingClientRect(), W = Math.round(sr.width), H = Math.round(sr.height);
    const P = W < 420 ? 6 : h.art.map ? 9 : 7;
    heroScene = null; heroMap = null;
    if (h.art.map) {
      const wrap = document.createElement('div'); wrap.className = 'map-wrap' + (W < 420 ? ' map-wrap--s' : ''); stage.appendChild(wrap);
      heroMap = MIRAGE.mount(wrap, W, H, P, W < 420 ? { only: ['A', 'B', 'mid', 'ramp', 'palace'] } : {});
      heroMap.ready.then(() => { wrap.querySelector('canvas').setAttribute('role', 'img'); wrap.querySelector('canvas').setAttribute('aria-label', 'Карта Mirage точками: атака вышла на A через Рампу'); if (!h.art.still) heroMap.play('rampA'); });
    } else {
      const c = document.createElement('canvas'); c.setAttribute('role', 'img'); c.setAttribute('aria-label', h.cap[1] + ', нарисовано точками'); stage.appendChild(c);
      const p = PRESETS[h.art.fig];
      heroScene = Scene(c, Object.assign({}, p, p.hero, { fadeL: 0 }, h.fit || {}), W, H, { pitch: P, ripple: true, night: () => true });
    }
    syncPicks();
  }

  /* ---------- лента ---------- */
  let filter = 'all';
  function oddCell(m, sd) {
    const done = m.st === 'done';
    return `<button class="odd${done && m.win === sd ? ' odd--won' : ''}" data-pick="${m.id}:${sd}" aria-pressed="false"${done ? ' disabled' : ''} aria-label="${done ? 'Рынок закрыт: ' : 'Добавить в купон: '}победа ${name(sd ? m.b : m.a)}, коэффициент ${odd(m.o[sd])}"><small>П${sd + 1}</small><span class="dir" aria-hidden="true"></span><b>${odd(m.o[sd])}</b></button>`;
  }
  function row(m) {
    const st = m.st === 'live'
      ? `<div class="st"><span class="badge badge--live"><i></i>Идёт</span><small>${m.part}</small></div>`
      : `<div class="st"><span class="st-time">${m.time}</span><small>через <span class="num" data-cd="${m.cd}">${clock(m.cd, true)}</span></small></div>`;
    const t = (k, s) => `<div class="t">${logo(k, 24)}<b>${name(k)}</b>${m.sc ? `<span class="sc">${s}</span>` : '<span></span>'}</div>`;
    return `<article class="row${m.st === 'live' ? ' row--live' : ''}" data-g="${m.g}">${st}
      <div class="row-teams">${t(m.a, m.sc && m.sc[0])}${t(m.b, m.sc && m.sc[1])}</div>
      <div class="odds">${oddCell(m, 0)}${oddCell(m, 1)}</div>
      <p class="row-event"><span class="g">${G[m.g]}</span>${m.ev}, ${m.stage}, BO${m.bo}</p></article>`;
  }
  function renderLine() {
    const inGame = (m) => game === 'all' || m.g === game;
    const heroId = HERO[game].id;
    const live = M.filter((m) => m.st === 'live' && inGame(m) && m.id !== heroId);
    const soon = M.filter((m) => m.st === 'soon' && inGame(m) && m.id !== heroId);
    $('#line-kicker').textContent = game === 'all' ? 'Линия по трём играм' : 'Линия ' + G[game];
    $('#filters').innerHTML = [['all', 'Все', live.length + soon.length], ['live', 'Идут', live.length], ['soon', 'Скоро', soon.length]]
      .map(([k, t, n]) => `<button data-f="${k}" aria-pressed="${filter === k}">${t}<span class="n">${n}</span></button>`).join('');
    const empty = (txt) => `<div class="empty"><canvas class="empty-dots" aria-hidden="true"></canvas><b>${txt}</b><span>Главный матч ${G[game] || ''} в эфире выше. Новые матчи появятся здесь, как только начнутся</span></div>`;
    let html = '';
    if (filter !== 'soon') {
      html += `<div class="day"><span class="live-h"><i></i>Идут сейчас</span><span>коэффициенты меняются по ходу игры</span></div>`;
      html += live.length ? live.map(row).join('') : empty('Других матчей сейчас нет');
    }
    if (filter !== 'live') {
      [[0, '5', 'декабря, сегодня'], [1, '6', 'декабря, завтра']].forEach(([d, n, t]) => {
        const list = soon.filter((m) => m.day === d);
        if (list.length) html += `<div class="day"><b>${n}</b><span>${t}</span></div>` + list.map(row).join('');
      });
    }
    $('#line').innerHTML = html;
    $$('.empty-dots').forEach((c) => { const tb = Tablo(c, { pitch: 6, on: '--rule-2', off: '--rule', el: c }); tb.set('0'); });
    syncPicks();
  }

  /* ---------- завершённые: праздник только у чистого плюса ---------- */
  function renderResults() {
    const list = M.filter((m) => m.st === 'done' && (game === 'all' || m.g === game));
    $('#results').innerHTML = list.map((m) => {
      let bet = '<span>Ставки не было</span>';
      if (m.bet) {
        const won = m.bet.side === m.win, net = won ? m.bet.s * m.o[m.bet.side] - m.bet.s : -m.bet.s;
        bet = `<b class="amt">${net > 0 ? '+' : '−'}${money(Math.abs(net))}</b><span>ставка ${money(m.bet.s)} на ${name(m.bet.side ? m.b : m.a)}</span>`;
        bet = `<div class="res-bet${won && net > 0 ? ' res-bet--won' : ''}">${bet}</div>`;
      } else bet = `<div class="res-bet">${bet}</div>`;
      return `<div class="res"><div class="res-when"><b>${m.when}</b>${G[m.g]}, ${m.ev}</div>
        <div class="res-t res-t--a${m.win === 0 ? '' : ' lost'}">${name(m.a)}${logo(m.a, 24)}</div>
        <div class="res-score">${m.bet && m.bet.side === m.win && m.o[m.win] > 1 ? '<canvas class="burst" aria-hidden="true"></canvas>' : ''}<span>${m.sc[0]}:${m.sc[1]}</span></div>
        <div class="res-t res-t--b${m.win === 1 ? '' : ' lost'}">${logo(m.b, 24)}${name(m.b)}</div>${bet}</div>`;
    }).join('') || '<div class="empty"><b>Сегодня матчей этой игры ещё не было</b></div>';
    $$('.burst').forEach(burst);
  }
  function burst(c) {
    const W = Math.round(c.parentElement.getBoundingClientRect().width), H = 56, ctx = D.setup(c, W, H), P = 6;
    const run = (t0) => {
      const draw = (now) => {
        const t = D.reduced() || document.body.dataset.celebrate === 'off' ? 2000 : now - t0;
        ctx.clearRect(0, 0, W, H); ctx.fillStyle = css('--win');
        const front = Math.min(t, 900) * 0.09;
        for (let y = P / 2; y < H; y += P) for (let x = P / 2; x < W; x += P) {
          const d = Math.hypot(x - W / 2, (y - H / 2) * 1.6);
          const ring = t < 900 ? Math.max(0, 1 - Math.abs(d - front) / 14) : 0;
          const rest = d > 30 ? Math.max(0, 1 - (d - 30) / 12) * 0.5 : 0;
          const r = Math.sqrt(Math.max(ring * (1 - t / 900), rest * Math.min(1, t / 600))) * P * 0.42;
          if (r > 0.4) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
        }
        if (t < 1000) requestAnimationFrame(draw);
      };
      requestAnimationFrame(draw);
    };
    new IntersectionObserver((es, ob) => { if (es[0].isIntersecting) { ob.disconnect(); run(performance.now()); } }, { threshold: 0.8 }).observe(c);
  }

  /* ---------- мини-игры: обложки из точек, как в A3 (узоры #d-* в tilt.html, цвета из палитры игры) ---------- */
  const card = (id, ch) => `<mask id="${id}"><rect width="20" height="30" rx="2" fill="#fff"/><text x="10" y="20" text-anchor="middle" font-family="Inter Tight" font-weight="600" font-size="14" fill="#000">${ch}</text></mask>`;
  const MINI_ART = {
    double: `<svg viewBox="0 0 100 60" aria-hidden="true">${['acc', 'dim', 'acc', 'dim', 'on', 'acc', 'dim', 'acc', 'dim'].map((c, i) => `<rect x="${2 + i * 11.5}" y="22" width="10" height="16" fill="url(#d-${c})"/>`).join('')}<rect class="svg-on" x="52.6" y="14" width=".8" height="32"/></svg>`,
    defuse: `<svg viewBox="0 0 100 60" aria-hidden="true"><defs><mask id="m-bomb"><rect x="18" y="16" width="44" height="28" fill="#fff"/><rect x="24" y="21" width="22" height="9" fill="#000"/><g fill="#000"><rect x="24" y="33" width="4" height="3"/><rect x="30" y="33" width="4" height="3"/><rect x="36" y="33" width="4" height="3"/><rect x="24" y="38" width="4" height="3"/><rect x="30" y="38" width="4" height="3"/><rect x="36" y="38" width="4" height="3"/></g></mask></defs>
      <rect width="100" height="60" fill="url(#d-dim)" mask="url(#m-bomb)"/><text class="svg-acc" x="35" y="28.6" text-anchor="middle" font-family="IBM Plex Mono" font-size="6.4">0:40</text>
      <g fill="none" stroke-linecap="round" stroke-width="1.2" stroke-dasharray=".1 1.6"><path class="svg-stroke-dim" d="M62 22 C 74 22, 76 12, 90 12"/><path class="svg-stroke-on" d="M62 30 C 74 30, 78 30, 90 30"/><path class="svg-stroke-dim" d="M62 38 C 74 38, 76 48, 90 48"/></g></svg>`,
    hilo: `<svg viewBox="0 0 100 60" aria-hidden="true"><defs><mask id="m-k"><rect x="28" y="10" width="24" height="38" rx="2" fill="#fff"/><text x="40" y="36" text-anchor="middle" font-family="Inter Tight" font-weight="600" font-size="20" fill="#000">K</text></mask></defs>
      <rect width="100" height="60" fill="url(#d-on)" mask="url(#m-k)"/><rect x="56" y="12" width="24" height="38" rx="2" fill="url(#d-dim)"/><text class="svg-on" x="68" y="35.5" text-anchor="middle" font-family="Inter Tight" font-weight="500" font-size="11">?</text></svg>`,
    bj: `<svg viewBox="0 0 100 60" aria-hidden="true"><defs>${card('m-a', 'A')}${card('m-q', 'K')}${card('m-9', '9')}${card('m-8', '8')}</defs>
      <g transform="translate(10 16) rotate(-8)"><rect width="20" height="30" fill="url(#d-on)" mask="url(#m-a)"/></g><g transform="translate(30 14) rotate(6)"><rect width="20" height="30" fill="url(#d-on)" mask="url(#m-q)"/></g>
      <g transform="translate(56 16) rotate(-6)"><rect width="20" height="30" fill="url(#d-dim)" mask="url(#m-9)"/></g><g transform="translate(76 14) rotate(8)"><rect width="20" height="30" fill="url(#d-dim)" mask="url(#m-8)"/></g></svg>`,
  };
  function renderMini() {
    const G4 = [
      ['Double', '×2, ×14', 'Ставка на цвет следующей клетки: красное, чёрное или белое', 'double'],
      ['Defuse', 'до ×24', 'Режь провода по одному, каждый верный поднимает множитель', 'defuse'],
      ['HiLo', 'до ×12', 'Угадай, старше или младше будет следующая карта', 'hilo'],
      ['Blackjack Duels', '×2', 'Блэкджек один на один с другим игроком, без дилера', 'bj'],
    ];
    $('#mini').innerHTML = G4.map(([n, x, p, k]) => `<a class="mg" href="#"><span class="mg-art">${MINI_ART[k]}</span><span class="mg-txt"><b>${n}<span>${x}</span></b><p>${p}</p></span></a>`).join('');
  }

  /* ---------- матчи дня в Dota 2 и LoL: только во вкладке «Все игры» ---------- */
  const MAP_DOTA = `<svg viewBox="0 0 100 100" aria-hidden="true"><defs>
      <mask id="dota-lanes"><g fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12.5 84 V22 Q12.5 13.5 21 13.5 H70"/><path d="M30 87.5 H80 Q87.5 87.5 87.5 80 V33"/><path d="M29 72 L70 30"/></g>
        <path d="M0 0 H30 Q34 0 34 4 V30 Q34 34 30 34 H4 Q0 34 0 30 Z" transform="translate(0 66)" fill="#fff"/><path d="M0 0 H30 Q34 0 34 4 V30 Q34 34 30 34 H4 Q0 34 0 30 Z" transform="translate(66 0)" fill="#fff"/></mask>
      <mask id="dota-river"><path d="M0 32 C 18 31, 30 40, 42 48 S 64 66, 78 70 S 94 69, 100 68" fill="none" stroke="#fff" stroke-width="6"/></mask></defs>
    <rect width="100" height="100" fill="url(#d-river)" mask="url(#dota-river)"/><rect width="100" height="100" fill="url(#d-map)" mask="url(#dota-lanes)"/>
    <g fill="none" class="svg-stroke-dim" stroke-width=".5"><circle cx="32.7" cy="36.5" r="2.4"/><circle cx="68.3" cy="66.3" r="2.4"/></g>
    <text x="36" y="35">Рошан</text><text x="16" y="52">Топ</text><text x="50" y="47">Мид</text><text x="55" y="84">Бот</text><text x="52" y="64">Река</text></svg>`;
  const MAP_LOL = `<svg viewBox="0 0 100 100" aria-hidden="true"><image href="tiles/dots-lol.png" width="100" height="100"/><text x="36" y="27">Барон</text><text x="70" y="73">Дракон</text></svg>`;
  function renderOthers() {
    const el = $('#others'); el.hidden = game !== 'all';
    if (game !== 'all') return;
    const card = (m, map, cap) => {
      const odds = [0, 1].map((sd) => `<button class="pick" data-pick="${m.id}:${sd}" aria-pressed="false" aria-label="Добавить в купон: победа ${name(sd ? m.b : m.a)}, коэффициент ${odd(m.o[sd])}"><small>П${sd + 1}</small><span class="pick-odds">${odd(m.o[sd])}</span><span class="dir" aria-hidden="true"></span></button>`).join('');
      const tm = (k, sc) => `<div class="other-team">${logo(k, 28)}${name(k)}${m.sc ? `<span class="sc">${sc}</span>` : ''}</div>`;
      return `<article class="other night"><div><p class="other-meta">${m.st === 'live' ? `<span class="badge badge--live"><i></i>Идёт, ${m.part.toLowerCase()}</span>` : ''}<span>${m.ev}, ${m.stage}, BO${m.bo}</span></p>
        ${tm(m.a, m.sc && m.sc[0])}${tm(m.b, m.sc && m.sc[1])}<div class="other-odds">${odds}</div></div>
        <figure class="mini-map">${map}<figcaption>${cap}</figcaption></figure></article>`;
    };
    $('#others-grid').innerHTML = card(byId.m2, MAP_DOTA, 'Миникарта Dota&nbsp;2') + card(byId.m3, MAP_LOL, 'Ущелье призывателей');
    syncPicks();
  }

  /* купон и чат липнут под шапкой; если колонка выше экрана — липнет нижним краем, без пустоты справа */
  function railTop() {
    const r = $('.rail'); if (!r) return;
    const top = $('.top').offsetHeight + 16;
    r.style.setProperty('--rail-top', Math.min(top, innerHeight - r.offsetHeight - 16) + 'px');
  }

  /* ---------- скин дня ---------- */
  let skin = null;
  function renderSkin() {
    const c = $('#skin-art'), r = c.parentElement.getBoundingClientRect();
    const W = Math.round(r.width - 48), H = Math.round(r.height - 48);
    skin = Scene(c, { src: 'ak', mode: 'alpha', tone: 'dark', th: 0.5, shade: 0.35, inner: 'same', levels: 0, minDot: 0.12, accentKey: 'd93a14', accentTol: 0.3, fx: 0.5, fy: 0.5, zoom: 0.92, edge: 0.15, local: 0.3, blur: 0.4, cut: 0.08, fade: 0, size: 1 },
      W, H, { pitch: W < 400 ? 6 : 8, ripple: true });
  }

  /* ---------- купон ---------- */
  const state = { picks: ['m5:0', 'm2:0', 'm3:0'], mode: 'express', stake: 500 };
  let winTablo = null;
  function syncPicks() { $$('[data-pick]').forEach((b) => b.setAttribute('aria-pressed', state.picks.includes(b.dataset.pick))); }
  function renderSlip() {
    syncPicks();
    const legs = state.picks.map((p) => { const [id, s] = p.split(':'); const m = byId[id]; return { p, m, s: +s, k: m.o[+s] }; });
    const ex = state.mode === 'express', total = legs.reduce((a, l) => a * l.k, 1);
    $('#legs').innerHTML = legs.map((l) => `<li class="leg"><div><b>Победа ${name(l.s ? l.m.b : l.m.a)}</b><small>${name(l.m.a)} — ${name(l.m.b)}, ${l.m.st === 'live' ? '<span class="live">идёт</span>' : 'сегодня ' + l.m.time}</small></div><span class="k">${odd(l.k)}</span><button class="x" data-x="${l.p}" aria-label="Убрать из купона: победа ${name(l.s ? l.m.b : l.m.a)}">${I('x')}</button></li>`).join('')
      || '<li class="leg"><div><b>Купон пуст</b><small>Нажми на коэффициент в любом матче</small></div></li>';
    const win = legs.length ? (ex ? state.stake * total : legs.reduce((a, l) => a + state.stake * l.k, 0)) : 0;
    const spend = ex ? state.stake : state.stake * legs.length;
    $$('[data-n]').forEach((e) => (e.textContent = legs.length));
    $$('[data-total]').forEach((e) => (e.textContent = legs.length ? (ex ? odd(total) : legs.length + ' ставки') : '—'));
    $('[data-total-l]').textContent = ex ? 'Общий коэффициент' : 'Ставок';
    $('[data-stake-l]').textContent = ex ? 'ставки' : 'на каждый исход';
    $$('[data-win]').forEach((e) => (e.textContent = money(win)));
    $('[data-cta-sum]').textContent = money(spend);
    $('[data-after]').textContent = money(10000 - spend);
    $('[data-cta]').disabled = !legs.length;
    $$('.tabs [data-mode]').forEach((b) => b.setAttribute('aria-selected', b.dataset.mode === state.mode));
    $('.mbar').classList.toggle('mbar--on', legs.length > 0);
    if (!winTablo) { const c = $('#win-tablo'); winTablo = Tablo(c, { pitch: 5, on: '--ink', off: '--rule', el: c }); }
    winTablo.set(String(Math.round(win)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '));
    $('#win-tablo').setAttribute('aria-label', 'Возможный выигрыш ' + money(win) + ' DEMO');
    railTop();
  }

  /* ---------- чат и лента ставок ---------- */
  const CHAT = [['frost', 'Спириты на мираже всегда сильные, беру П1'], ['Марина', 'кто на NAVI вечером?'], ['lehamid', 'Liquid тащат лайн, 1.83 норм'], ['ne_tilt', 'экспресс из трёх собрал, держите кулаки'], ['AWP по пятницам', 'MOUZ вытянут второй пистолет'], ['volodya', 'T1 опять в позднюю игру уходят'], ['kot_v_sapogah', 'раздача сегодня во сколько?']];
  const BETS = [['frost', 'поставил', 2000, 'Team Spirit', 1.54], ['Марина', 'выиграла', 3120, 'Vitality'], ['ne_tilt', 'поставил', 500, 'экспресс из 3', 5.12], ['lehamid', 'выиграл', 1440, 'Gen.G'], ['volodya', 'поставил', 1000, 'T1', 2.10]];
  const bet = ([u, v, s, t, k]) => `<li class="bet${k ? '' : ' bet--won'}"><b>${u}</b> ${v} <span class="amt">${k ? '' : '+'}${money(s)}</span> на ${t}${k ? `, кф <span class="num">${odd(k)}</span>` : ''}</li>`;
  const msg = ([u, t]) => `<li class="msg"><b>${u}</b>${t}</li>`;
  let ci = 4, bi = 3;
  function chatStep() {
    const ul = $('#msgs'); ul.insertAdjacentHTML('beforeend', msg(CHAT[ci++ % CHAT.length])); while (ul.children.length > 5) ul.firstElementChild.remove();
    const fb = $('#bets'); fb.insertAdjacentHTML('afterbegin', bet(BETS[bi++ % BETS.length])); fb.firstElementChild.classList.add('bet--new'); while (fb.children.length > 3) fb.lastElementChild.remove();
    $('[data-online]').textContent = money(930 + Math.floor(Math.random() * 30));
    railTop();
  }

  /* ---------- движение коэффициентов ---------- */
  function wiggle() {
    const live = M.filter((m) => m.st === 'live');
    const hero = byId[HERO[game].id];
    const m = Math.random() < 0.45 ? hero : live[Math.floor(Math.random() * live.length)];
    const s = Math.random() < 0.5 ? 0 : 1, d = (Math.random() < 0.5 ? -1 : 1) * (0.02 + Math.round(Math.random() * 4) * 0.01);
    m.o[s] = Math.max(1.05, +(m.o[s] + d).toFixed(2)); m.o[1 - s] = Math.max(1.05, +(m.o[1 - s] - d * 0.9).toFixed(2));
    [s, 1 - s].forEach((side, k) => $$(`[data-pick="${m.id}:${side}"]`).forEach((b) => {
      const up = k === 0 ? d > 0 : d < 0;
      const v = b.querySelector('b, .pick-odds'); v.textContent = odd(m.o[side]);
      b.classList.remove('odd--up', 'odd--down'); void b.offsetWidth; b.classList.add(up ? 'odd--up' : 'odd--down');
      b.querySelector('.dir').textContent = up ? '▲' : '▼';
      clearTimeout(b._t); b._t = setTimeout(() => { b.classList.remove('odd--up', 'odd--down'); b.querySelector('.dir').textContent = ''; }, 1800);
    }));
    if (state.picks.some((p) => p.startsWith(m.id + ':'))) renderSlip();
  }

  /* ---------- смена игры: точки рассыпаются и собираются в новую картинку, палитра перекрашивается ---------- */
  async function setGame(g) {
    if (g === game) return;
    game = g; filter = 'all';
    document.documentElement.dataset.game = g;
    $$('#games .game').forEach((b) => b.setAttribute('aria-pressed', b.dataset.game === g));
    document.dispatchEvent(new Event('tilt:theme'));
    $$('#games canvas').forEach((c) => c._replay && c._replay());
    renderLine(); renderResults(); renderOthers();
    const stage = $('#stage');
    if (heroScene) await heroScene.out();
    else if (stage && !still()) { stage.style.transition = 'opacity 240ms'; stage.style.opacity = 0; await new Promise((r) => setTimeout(r, 240)); }
    renderHero();
    if (winTablo) winTablo.redraw();
  }

  function mnav() {
    $('#mnav').innerHTML = [['Ставки', 'ticket'], ['Мини-игры', 'gamepad-2'], ['Маркет', 'store'], ['Раздача', 'gift'], ['Мои ставки', 'receipt-text']]
      .map(([t, ic], i) => `<a href="#"${i === 0 ? ' aria-current="page"' : ''}>${I(ic)}<span>${t}</span>${i === 4 ? '<span class="n">3</span>' : ''}</a>`).join('');
  }

  /* ---------- старт ---------- */
  const q = new URLSearchParams(location.search);
  if (q.get('motion') === 'off') document.body.dataset.motion = 'off';
  const startGame = ['cs2', 'dota', 'lol'].includes(q.get('game')) ? q.get('game') : 'all';
  game = startGame; document.documentElement.dataset.game = game;
  renderTiles(); renderHero(true); renderLine(); renderOthers(); renderResults(); renderMini(); renderSkin(); mnav();
  $('#msgs').innerHTML = CHAT.slice(0, 4).map(msg).join(''); $('#bets').innerHTML = BETS.slice(0, 3).map(bet).join('');
  renderSlip(); railTop();
  addEventListener('resize', railTop);

  document.addEventListener('click', (e) => {
    const gb = e.target.closest('.game[data-game]'); if (gb) { setGame(gb.dataset.game); return; }
    const o = e.target.closest('[data-pick]:not([disabled])');
    if (o) { const p = o.dataset.pick, id = p.split(':')[0]; const had = state.picks.includes(p); state.picks = state.picks.filter((x) => x.split(':')[0] !== id); if (!had) state.picks.push(p); renderSlip(); return; }
    const x = e.target.closest('[data-x]'); if (x) { state.picks = state.picks.filter((p) => p !== x.dataset.x); renderSlip(); return; }
    const md = e.target.closest('[data-mode]'); if (md) { state.mode = md.dataset.mode; renderSlip(); return; }
    const qb = e.target.closest('[data-q]'); if (qb) { state.stake = +qb.dataset.q; $('#stake').value = money(state.stake); renderSlip(); return; }
    const fb = e.target.closest('[data-f]'); if (fb) { filter = fb.dataset.f; renderLine(); return; }
    if (e.target.closest('[data-mbar]')) $('.slip').scrollIntoView({ behavior: still() ? 'auto' : 'smooth' });
  });
  document.addEventListener('input', (e) => { if (e.target.id === 'stake') { state.stake = +e.target.value.replace(/\D/g, '') || 0; renderSlip(); } });

  setInterval(() => {
    $$('[data-cd]').forEach((e) => { const v = +e.dataset.cd - 1; e.dataset.cd = v; e.textContent = clock(v, e.textContent.split(':').length > 2); });
    $$('[data-up]').forEach((e) => { const v = +e.dataset.up + 1; e.dataset.up = v; e.textContent = clock(v); });
    if (heroTablo && heroTablo.tick) heroTablo.tick();
  }, 1000);
  if (!still()) { setInterval(wiggle, 2300); setInterval(chatStep, 4200); }
  let lw = innerWidth;
  addEventListener('resize', () => { if (Math.abs(innerWidth - lw) < 60) return; lw = innerWidth; clearTimeout(window._rz); window._rz = setTimeout(() => { renderTiles(); renderHero(); }, 300); });
})();
