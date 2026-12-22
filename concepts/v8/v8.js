/* «Поле» (v8): главная и купон. Логика ставок из v6, вид свой. Статичный макет, всё в браузере.
   Параметры: ?state=empty|two|changed|placed, ?acc=demo|usdt, ?game=cs2|dota|lol, ?sheet=1 (шторка купона на телефоне).
   Связь со сценой (scene.js): window.TILT_SCENE и событие document 'tilt:scene' {game, a, b, share, side, id}. */
(function () {
  'use strict';
  const C = window.TILT_CORE, D = window.TILT_DATA, ICONS = window.TILT_ICONS || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const Q = new URLSearchParams(location.search);
  const EXTRA = {
    'volume-2': '<path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.4 5.6a9 9 0 0 1 0 12.8"/>',
    'volume-x': '<path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z"/><path d="m22 9-6 6"/><path d="m16 9 6 6"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    'chevron-up': '<path d="m18 15-6-6-6 6"/>',
  };
  const I = (n, c = 'ic') => `<svg class="${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || EXTRA[n] || ''}</svg>`;
  const NB = ' ';
  const money = (n, cur) => {
    const dec = D.ACC[cur].dec && !Number.isInteger(Math.round(n * 100) / 100) ? 2 : 0;
    return n.toLocaleString('ru-RU', { minimumFractionDigits: dec, maximumFractionDigits: dec }).replace(/\s/g, NB);
  };
  const k2 = (v) => v.toFixed(2);
  const GICON = window.TILT_GICON;
  const gmark = (g) => `<svg class="gmark" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${GICON[g]}"/></svg>`;
  const tn = (k) => D.T[k][0];
  const TC = window.TILT_TEAMS || {};
  const logo = (k, s) => `<i class="logo" style="--l:url(../v5/logos/${k}.png);--c:${(TC[k] || ['#15120F'])[0]};--z:${s}px" aria-hidden="true"></i>`;
  const plural = (n, one, few, many) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; };

  /* ---------- время: «через», только если меньше 3 часов ---------- */
  const mins = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const NOW = mins(D.NOW);
  const DAY = [0, 1, 2].map(D.DAY);
  function when(mt) {
    const d = mt.day * 1440 + mins(mt.time) - NOW;
    if (mt.closed) return 'начинается';
    if (mt.day === 0 && d < 180) { const h = Math.floor(d / 60), mm = d % 60; return 'через ' + (h ? h + '&nbsp;ч ' : '') + mm + '&nbsp;мин'; }
    return mt.day ? DAY[mt.day] : '';
  }

  /* ---------- индекс матчей ---------- */
  const MATCH = {};
  for (const g in D.GAMES) {
    const G = D.GAMES[g];
    MATCH[G.motd.match.id] = Object.assign({ game: g, tour: G.motd.tour }, G.motd.match);
    G.tours.forEach((t) => t.matches.forEach((mt) => { MATCH[mt.id] = Object.assign({ game: g, tour: t.name }, mt); }));
  }

  /* идущие и сыгранные матчи: ставить нельзя, но страница матча у них есть */
  const PAST = {}, TV = 'https://www.twitch.tv/directory';   // ссылку на трансляцию в приложении вписывает админ
  for (const g in D.GAMES) {
    const G = D.GAMES[g];
    G.live.forEach((l) => { PAST[l.id] = { id: l.id, game: g, tour: l.tour, a: l.a, b: l.b, st: 'live', sc: l.sc.split(':').map(Number), part: l.part, bo: 3, tv: TV }; });
    G.results.forEach(([d, a, sa, sb, b, me], i) => { const id = g[0] + 'r' + (i + 1); PAST[id] = { id, game: g, tour: G.tours[i % G.tours.length].name, a, b, st: 'done', sc: [sa, sb], when: d, me, bo: sa + sb === 1 ? 1 : 3 }; });
  }
  /* история команд для страницы матча: демо-данные, каждая команда сыграла с тремя соседями по списку */
  for (const g in D.GAMES) {
    const G = D.GAMES[g], T = [...new Set([G.motd.match, ...G.tours.flatMap((t) => t.matches), ...G.live].flatMap((m) => [m.a, m.b]))];
    for (let r = 1; r <= 2; r++) T.forEach((a, i) => { const b = T[(i + r) % T.length], id = `${g[0]}h${r}${i}`; if (a === b) return;
      PAST[id] = { id, game: g, tour: G.tours[(i + r) % G.tours.length].name, a, b, st: 'done', sc: [[2, 0], [1, 2], [2, 1], [0, 2]][(i * 3 + r) % 4], when: `${20 - r * 3 - (i % 3)} декабря`, bo: 3 }; });
  }
  const FIND = (id) => MATCH[id] || PAST[id];
  const mhref = (id) => `match.html?id=${id}`;

  /* ---------- ставки на матч: победа в матче и ещё mt.more, которые раскрываются под строкой ---------- */
  const r2 = (v) => Math.max(1.05, Math.round(v * 100) / 100);
  function markets(mt) {
    const a = tn(mt.a), b = tn(mt.b), pa = (1 / mt.k1) / (1 / mt.k1 + 1 / mt.k2), pair = (p) => [r2(0.94 / p), r2(0.94 / (1 - p))];
    const word = mt.game === 'cs2' ? 'карта' : 'игра', Word = mt.game === 'cs2' ? 'Карта' : 'Игра', soft = 0.5 + (pa - 0.5) * 0.7;
    const map = (n, d) => ({ key: 'map' + n, name: `${Word} ${n}, победитель`, o: [a, b], k: pair(soft + d), leg: (t) => `${t}: ${word} ${n}` });
    const list = mt.bo === 1
      ? [{ key: 'first', name: mt.game === 'cs2' ? 'Победа в пистолетном раунде' : 'Первая кровь', o: [a, b], k: pair(soft), leg: (t) => `${t}: ${mt.game === 'cs2' ? 'пистолетный раунд' : 'первая кровь'}` },
        { key: 'tot', name: mt.game === 'cs2' ? 'Тотал раундов 21,5' : 'Тотал убийств 25,5', o: ['Больше', 'Меньше'], k: pair(0.49), leg: (t) => `${t} ${mt.game === 'cs2' ? '21,5 раунда' : '25,5 убийства'}` },
        { key: 'hc', name: mt.game === 'cs2' ? 'Фора по раундам' : 'Фора по убийствам', o: [`${a} −3,5`, `${b} +3,5`], k: pair(pa - 0.14), leg: (t) => `Фора ${t}` }]
      : [map(1, 0.02), map(2, -0.02),
        { key: 'tot', name: mt.game === 'cs2' ? 'Тотал карт 2,5' : 'Тотал игр 2,5', o: ['Больше', 'Меньше'], k: pair(0.47), leg: (t) => `${t} 2,5 ${mt.game === 'cs2' ? 'карты' : 'игры'}` },
        { key: 'hc', name: mt.game === 'cs2' ? 'Фора по картам' : 'Фора по играм', o: [`${a} −1,5`, `${b} +1,5`], k: pair(Math.max(0.12, pa - 0.2)), leg: (t) => `Фора ${t}` },
        map(3, 0)];
    return list.slice(0, mt.more);
  }

  /* ---------- состояние ---------- */
  const state0 = Q.get('state') || 'empty';
  const PAGE = document.body.dataset.view || 'home', MID = FIND(Q.get('id')) ? Q.get('id') : 'c1';   // home — линия, match — страница одного матча
  const S = {
    game: PAGE === 'match' ? FIND(MID).game : ['cs2', 'dota', 'lol'].includes(Q.get('game')) ? Q.get('game') : 'cs2',
    only: ['cs2', 'dota', 'lol'].includes(Q.get('game')) ? Q.get('game') : '',   // «Все матчи»: выбранная игра или все
    acc: C.account(),
    legs: [],           // { id, side: 'a'|'b', mk: 'win'|ключ ставки, k, t, old? }
    open: '',           // матч, у которого раскрыты ставки
    mode: 'express',
    stake: { DEMO: D.ACC.DEMO.stake, USDT: D.ACC.USDT.stake },
    placed: null,       // { nos, legs, mode, stake, acc }
    fresh: {},          // кэфы, которые только что сменились: короткая подсветка в линии
  };
  if (Q.get('acc')) { const a = Q.get('acc').toUpperCase(); if (D.ACC[a]) { C.setAccount(a); S.acc = a; } }
  const bal = (a) => C.accBalance(a);
  function makeLeg(id, side, mk) {
    const mt = MATCH[id], i = side === 'a' ? 0 : 1;
    if (mk === 'win') return { id, side, mk, k: i ? mt.k2 : mt.k1, t: 'Победа ' + tn(i ? mt.b : mt.a) };
    const m = markets(mt).find((x) => x.key === mk);
    return { id, side, mk, k: m.k[i], t: m.leg(m.o[i]) };
  }
  if (state0 === 'two' || state0 === 'changed') {
    S.legs = [makeLeg('c1', 'a', 'win'), makeLeg('c2', 'b', 'win')];
  }
  if (state0 === 'changed') {
    MATCH.c1.k1 = 2.50;
    S.legs[0].old = 2.68; S.legs[0].k = 2.50;
    S.fresh.c1awin = 1;
  }
  if (state0 === 'placed') {
    S.placed = { nos: ['482191'], legs: [makeLeg('c1', 'a', 'win'), makeLeg('c2', 'b', 'win')], mode: 'express', stake: 500, acc: 'DEMO' };
  }
  /* гость собрал купон и ушёл входить: после входа купон на месте */
  const KEEP = 'tilt:slip';
  const keepLegs = () => { try {
    sessionStorage.setItem(KEEP, JSON.stringify(S.legs.map((l) => [l.id, l.side, l.mk])));
    sessionStorage.setItem(KEEP + ':opt', JSON.stringify({ mode: S.mode, stake: S.stake }));   // и сумму с режимом: после входа всё как было
  } catch (e) { /* нет памяти */ } };
  try {
    const was = JSON.parse(sessionStorage.getItem(KEEP)), opt = JSON.parse(sessionStorage.getItem(KEEP + ':opt'));
    /* купон живёт всю сессию вкладки: обновил страницу, сходил в кошелёк или вошёл — исходы на месте */
    if (was && !S.legs.length && !S.placed && state0 === 'empty') {
      S.legs = was.filter((l) => MATCH[l[0]] && !MATCH[l[0]].closed).map((l) => makeLeg(...l));
      if (opt) { if (opt.mode === 'single' || opt.mode === 'express') S.mode = opt.mode; ['DEMO', 'USDT'].forEach((a) => { if (opt.stake && +opt.stake[a] > 0) S.stake[a] = +opt.stake[a]; }); }
    }
  } catch (e) { /* нет памяти */ }
  document.documentElement.dataset.game = S.game;

  /* ---------- расчёт ---------- */
  const changed = () => S.legs.some((l) => l.old != null);
  const mul = (legs) => +legs.reduce((a, l) => a * l.k, 1).toFixed(2);   // как в чеке: коэффициент до сотых, потом сумма
  const total = () => mul(S.legs);
  function calc() {
    const n = S.legs.length, st = S.stake[S.acc];
    if (S.mode === 'single' && n > 1) return { cost: st * n, win: S.legs.reduce((a, l) => a + st * l.k, 0), k: null };
    const k = total();
    return { cost: st, win: st * k, k };
  }

  /* ---------- ввод суммы ----------
     DEMO — только целые, USDT — до центов. «1 000», «1.000» и «1,000» с тремя цифрами после знака — это тысяча,
     «12,5» и «12.5» — дробь. Буквы и минус выкидываем. */
  function parseStake(raw, acc) {
    if (/-/.test(raw)) return 0;
    let s =String(raw).replace(/[\s  ]/g, '').replace(/[^\d.,]/g, '');
    if (/^\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, '');
    else { const i = Math.max(s.lastIndexOf('.'), s.lastIndexOf(',')); if (i >= 0) s = s.slice(0, i).replace(/[.,]/g, '') + '.' + s.slice(i + 1).replace(/[.,]/g, ''); }
    const v = parseFloat(s);
    if (!isFinite(v) || v <= 0) return 0;
    return D.ACC[acc].dec ? Math.floor(v * 100 + 1e-6) / 100 : Math.floor(v);
  }

  /* ---------- если коэффициент в купоне изменился: спросить, принять только повышение или принять любой ---------- */
  const POL = 'tilt:odds-policy', POLS = [['ask', 'Спрашивать меня'], ['up', 'Принимать, если вырос'], ['any', 'Принимать любой']];
  // по умолчанию рост принимаем молча (так у большинства букмекеров), падение спрашиваем
  const policy = () => { const p = C.read(POL, 'up'); return POLS.some(([k]) => k === p) ? p : 'up'; };
  const takes = (p, nk, base) => p === 'any' || (p === 'up' && nk >= base);

  /* ---------- проверка суммы: пустая строка, если всё в порядке ---------- */
  const lim = (a) => `От ${money(C.LIMIT[a][0], a)} до ${money(C.LIMIT[a][1], a)} ${a}`;
  function stakeError() {
    const a = S.acc, st = S.stake[a], [lo, hi] = C.LIMIT[a], c = calc();
    if (C.breakUntil()) { const d = new Date(C.breakUntil()); return `Перерыв до ${d.getDate()}.${String(d.getMonth() + 1).padStart(2, '0')}, ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; }
    if (!st) return 'Укажи сумму';
    if (st < lo) return `Минимум ${money(lo, a)} ${a}`;
    if (st > hi) return `Максимум ${money(hi, a)} ${a}`;
    const dl = C.dayLimit(a), left = Math.max(0, dl - C.stakedToday(a));
    if (dl && c.cost > left) return `Твой лимит: осталось ${money(left, a)} ${a}`;
    if (c.cost > bal(a)) return `Не хватает ${money(c.cost - bal(a), a)} ${a}`;
    return '';
  }

  /* ---------- вкладки игр ---------- */
  function count(g) { const G = D.GAMES[g]; return 1 + G.tours.reduce((a, t) => a + t.matches.length, 0); }
  const GAMES = ['cs2', 'dota', 'lol'], ALLP = document.body.hasAttribute('data-list'), ACCENT = { cs2: '#FF7A2A', dota: '#F0444B', lol: '#9C7FF0' }, plural2 = (n) => `${n} ${plural(n, 'матч', 'матча', 'матчей')}`;
  const ALL_L = '<b><span class="l">Все матчи</span><span class="s">Все</span></b>';
  function renderTabs() {
    if (PAGE === 'match') return;
    /* между играми сцена меняется на месте, со «Всех матчей» и обратно — переход */
    if (ALLP && !S.only) { $('#gtabs').innerHTML = `<a class="gtab gtab--all" href="matches.html" aria-current="page" aria-pressed="true">${ALL_L}</a>` + GAMES.map((g) => `<a class="gtab" href="matches.html?game=${g}">${gmark(g)}<b>${D.GAMES[g].name}</b><small class="num">${count(g)}</small></a>`).join(''); return; }
    $('#gtabs').innerHTML = `<a class="gtab gtab--all" href="matches.html">${ALL_L}</a>`
      + GAMES.map((g) => `<button class="gtab" type="button" data-game="${g}" aria-pressed="${g === S.game}" aria-label="${D.GAMES[g].name}, матчей: ${count(g)}">
        ${gmark(g)}<b>${D.GAMES[g].name}</b><small class="num">${count(g)}</small></button>`).join('');
  }

  /* ---------- линия ---------- */
  const picked = (id, side, mk) => S.legs.some((l) => l.id === id && l.side === side && l.mk === mk);
  /* доля шансов первой команды по коэффициентам, без маржи */
  const share = (mt) => (1 / mt.k1) / (1 / mt.k1 + 1 / mt.k2);
  const pct = (mt, side) => { const p = Math.round(share(mt) * 100); return side === 'a' ? p : 100 - p; };
  /* линия шансов под командами: две цепочки точек встречаются там, где их ставят коэффициенты */
  const oline = (mt) => { if (mt.closed) return ''; const on = ['a', 'b'].find((sd) => picked(mt.id, sd, 'win')) || ''; return `<i class="ol${on ? ' ol--' + on : ''}" data-ol="${mt.id}" style="--p:${pct(mt, 'a')}%" aria-hidden="true"></i>`; };
  function odd(mt, side) {
    const k = side === 'a' ? mt.k1 : mt.k2, team = side === 'a' ? mt.a : mt.b;
    if (mt.closed) return `<button class="odd odd--${side}" type="button" disabled aria-label="${tn(team)}: приём ставок закрыт">${I('lock', 'ic ic--s')}</button>`;
    const on = picked(mt.id, side, 'win'), fresh = S.fresh[mt.id + side + 'win'] ? ' is-new' : '';
    return `<button class="odd odd--${side}${fresh}" type="button" data-pick="${mt.id}" data-side="${side}" data-mk="win" aria-pressed="${on}" aria-label="Победа ${tn(team)}, коэффициент ${k2(k)}"><b class="num">${k2(k)}</b></button>`;
  }
  /* на кого уже поставил и ждёт итога: у демо-игрока четыре готовые ставки (bets.js SEED) и всё, что поставлено в этом браузере */
  const mine = () => (!C.user() ? [] : [...(C.isDemo() ? ['cl1:a', 'dl1:a', 'c3:a', 'd2:a'] : []), ...C.bets().flatMap((b) => b.legs.filter((l) => !/^(Больше|Меньше)/.test(l.t || '')).map((l) => `${l.m}:${l.side ? 'b' : 'a'}`))]);
  const mineTag = (id, side) => (id && mine().includes(`${id}:${side}`) ? `<em class="mine">${I('check')}<span>Твоя ставка</span></em>` : '');
  const team = (k, side, z = 28, id = '') => `<span class="tm tm--${side}">${logo(k, z)}<span>${tn(k)}</span>${mineTag(id, side)}</span>`;
  const moreBtn = (mt) => (mt.closed ? '<span class="more"></span>'
    : `<button class="more" type="button" data-open="${mt.id}" aria-expanded="${S.open === mt.id}" aria-label="${tn(mt.a)} vs ${tn(mt.b)}, ещё ставок: ${mt.more}"><span class="num mo-l">Ещё ${mt.more}</span><span class="num mo-s">+${mt.more}</span>${I('chevron-right', 'ic ic--s chev')}</button>`);
  function panel(mt) {
    return `<div class="mks">${markets(mt).map((m) => `<div class="mk"><span class="mk-n">${m.name}</span>${['a', 'b'].map((sd, i) =>
      `<button class="odd odd--mk" type="button" data-pick="${mt.id}" data-side="${sd}" data-mk="${m.key}" aria-pressed="${picked(mt.id, sd, m.key)}"><span>${m.o[i]}</span><b class="num">${k2(m.k[i])}</b></button>`).join('')}</div>`).join('')}
      <a class="btn" href="${mhref(mt.id)}">Страница матча</a></div>`;
  }
  /* строка: время и турнир, команда вплотную к своему коэффициенту, зеркально вторая. Нажатие мимо кнопок раскрывает ставки */
  function row(mt, o = {}) {
    const open = S.open === mt.id, sub = mt.closed ? 'начинается' : [o.bare || mt.day ? DAY[mt.day] : '', 'BO' + mt.bo].filter(Boolean).join(', ');
    return `<div class="card${open ? ' is-open' : ''}" style="--accent:${ACCENT[mt.game]}"><div class="row${mt.closed ? ' row--shut' : ''}"${mt.closed ? '' : ` data-row="${mt.id}"`}>
      <span class="t"><span class="t-1"><b class="num">${mt.time}</b>${o.bare ? '' : `<span>${sub}</span>`}</span><small>${o.bare ? sub : mt.tour}</small></span>
      ${team(mt.a, 'a', 28, mt.id)}${odd(mt, 'a')}${odd(mt, 'b')}${team(mt.b, 'b', 28, mt.id)}${moreBtn(mt)}${oline(mt)}
    </div>${open ? panel(mt) : ''}</div>`;
  }
  const cap = (t) => t[0].toUpperCase() + t.slice(1);
  const ghead = (title, cols, note = '') => `<div class="gh"><h2>${title}${note ? `<small>${note}</small>` : ''}</h2>${cols}</div>`;
  const form = (team, g, n = 3) => Object.values(PAST).filter((x) => x.game === g && x.st === 'done' && (x.a === team || x.b === team)).slice(0, n);
  function mapsOf(x) {   // счёт по картам для идущих и сыгранных: сыграно sc[0] + sc[1] карт
    const word = x.game === 'cs2' ? 'Карта' : 'Игра', [sa, sb] = x.sc, W = sa >= sb ? 'a' : 'b', L = W === 'a' ? 'b' : 'a', lo = Math.min(sa, sb), out = [];
    for (let i = 0; i < Math.max(sa, sb); i++) { out.push(W); if (i < lo) out.push(L); }   // проигравший не может взять последнюю карту серии
    if (x.st === 'live') out.push('');
    let p = 0, q = 0;
    return out.map((w, i) => { if (w === 'a') p++; if (w === 'b') q++; return { n: `${word} ${i + 1}`, w, sc: `${p}:${q}` }; });
  }
  /* ---------- страница матча: сцена с логотипами команд, ставки, прошлые матчи ---------- */
  const PLAY = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" fill="currentColor"/></svg>';
  const bonus = (strip) => C.user() ? '' : `<div class="bonus${strip ? ' bonus--strip' : ''}"><p><b class="num">10\u202F000 DEMO</b><span>на старт после регистрации</span></p><a class="btn" href="login.html">Создать аккаунт</a></div>`;
  function renderMatch() {
    const x = FIND(MID), open = !!MATCH[x.id] && !x.closed, live = x.st === 'live', done = x.st === 'done', w = MATCH[x.id] ? when(x) : '';
    document.title = `${tn(x.a)} vs ${tn(x.b)}, ставки`;
    const mid = done || live ? `<b class="num">${x.sc[0]}<i>:</i>${x.sc[1]}</b><span class="${live ? 'lv' : ''}">${live ? `<i class="dot" aria-hidden="true"></i>${x.part}` : 'Завершён'}</span>` : `<b class="num">${x.time}</b><span>${w && w !== DAY[x.day] ? w : DAY[x.day]}, BO${x.bo}</span>`;
    const nm = (sd, t) => `<div class="mt mt--${sd}${done && x.sc[sd === 'a' ? 0 : 1] < x.sc[sd === 'a' ? 1 : 0] ? ' is-lost' : ''}">${logo(t, 64)}<h2>${tn(t)}</h2>${done ? '' : mineTag(x.id, sd)}</div>`;
    const side = (sd, t, k) => `<button class="pk pk--${sd}" type="button" data-pick="${x.id}" data-side="${sd}" data-mk="win" aria-pressed="${picked(x.id, sd, 'win')}" aria-label="Победа ${tn(t)}, шанс ${pct(x, sd)}%, коэффициент ${k2(k)}"><span class="pk-l">Победа ${tn(t)}</span><b class="num">${k2(k)}</b><small class="num" data-pct="${sd}">${pct(x, sd)}%</small></button>`;
    $('#motd').innerHTML = `<h1 class="sr">${tn(x.a)} vs ${tn(x.b)}, ${x.tour}</h1><p class="mid-t"><b>${x.tour}</b>${done ? `<span>${x.when}</span>` : ''}</p>
      ${nm('a', x.a)}<p class="mid-c">${mid}</p>${nm('b', x.b)}
      ${open ? `<div class="pks">${side('a', x.a, x.k1)}${side('b', x.b, x.k2)}</div>` : `<p class="shut">${done ? (x.me && C.isDemo() ? (x.me.win ? `Твоя ставка сыграла, выплата ${money(x.me.win, 'DEMO')} DEMO` : 'Твоя ставка не сыграла') : 'Ставки рассчитаны') : 'Матч начался, ставки закрыты'}</p>`}
      <div class="hero-go">${x.tv ? `<a class="btn" href="${x.tv}" target="_blank" rel="noopener noreferrer">${PLAY}Смотреть</a>` : ''}<span class="hero-all"><a class="tkb" href="matches.html?game=${x.game}">Матчи ${D.GAMES[x.game].name}<span class="num">${count(x.game)}</span></a></span></div>`;
    let h = '';
    if (open) h = `<section class="grp" aria-label="Другие ставки"><div class="gh"><h2>Другие ставки</h2></div>${markets(x).map((m) => `<div class="mrow"><span class="mk-n">${m.name}</span>${['a', 'b'].map((sd, i) => `<button class="odd odd--${sd} odd--mk" type="button" data-pick="${x.id}" data-side="${sd}" data-mk="${m.key}" aria-pressed="${picked(x.id, sd, m.key)}" aria-label="${m.name}: ${m.o[i]}, коэффициент ${k2(m.k[i])}"><span>${m.o[i]}</span><b class="num">${k2(m.k[i])}</b></button>`).join('')}</div>`).join('')}</section>`;
    else if (live || done) h = `<section class="grp" aria-label="По картам"><div class="gh"><h2>По ${x.game === 'cs2' ? 'картам' : 'играм'}</h2></div>${mapsOf(x).map((m) => `<div class="maprow"><span>${m.n}</span><b class="${m.w === 'a' ? 'w' : ''}">${tn(x.a)}</b><em class="num">${m.w ? m.sc : '<i class="dot" aria-hidden="true"></i>'}</em><b class="${m.w === 'b' ? 'w' : ''}">${tn(x.b)}</b></div>`).join('')}</section>`;
    const past = (t) => form(t, x.game, 6).filter((r) => r.id !== x.id).slice(0, 5);
    const col = (t, L) => { const W = (r) => (r.a === t) === (r.sc[0] > r.sc[1]);
      return L.length ? `<div class="fcol"><h3>${logo(t, 28)}${tn(t)}<span class="fm"><span aria-hidden="true">${[...L].reverse().map((r) => `<i${W(r) ? ' class="w"' : ''}></i>`).join('')}</span>${L.filter(W).length} из ${L.length}</span></h3><ul>${L.map((r) => { const me = r.a === t, o = me ? r.b : r.a;
        return `<li><a href="${mhref(r.id)}"><b class="wl${W(r) ? ' is-w' : ''}">${W(r) ? 'Победа' : 'Поражение'}</b><span>${logo(o, 20)}${tn(o)}</span><b class="num">${r.sc[me ? 0 : 1]}:${r.sc[me ? 1 : 0]}</b></a></li>`; }).join('')}</ul></div>` : ''; };
    const met = Object.values(PAST).filter((r) => r.game === x.game && r.st === 'done' && r.id !== x.id && [r.a, r.b].includes(x.a) && [r.a, r.b].includes(x.b)).slice(0, 3), fa = past(x.a), fb = past(x.b);
    if (met.length) h += `<section class="grp grp--res" aria-label="Личные встречи"><div class="gh"><h2>Личные встречи</h2><span class="gh-s">Счёт</span></div><ul>${met.map((r) => `<li><a class="row row--res" href="${mhref(r.id)}"><span class="t"><small>${r.when}</small></span>
      <span class="${r.sc[0] > r.sc[1] ? 'w' : ''}">${team(r.a, 'a')}</span><b class="sc num"><span>${r.sc[0]}</span><i>:</i><span>${r.sc[1]}</span></b><span class="${r.sc[1] > r.sc[0] ? 'w' : ''}">${team(r.b, 'b')}</span><span class="me"></span></a></li>`).join('')}</ul></section>`;
    if (fa.length || fb.length) h += `<section class="grp" aria-label="Форма команд"><div class="gh"><h2>Форма команд</h2></div><div class="form${fa.length && fb.length ? '' : ' form--one'}">${col(x.a, fa)}${col(x.b, fb)}</div></section>`;
    $('#line').innerHTML = h;
    tellScene(open ? x : Object.assign({}, x, { k1: 1.9, k2: 1.9 }));
  }
  /* сцена узнаёт о матче дня, шансах и выборе игрока */
  function tellScene(M) {
    window.TILT_SCENE = { page: PAGE, game: S.game, id: M.id, a: M.a, b: M.b, share: share(M), side: ['a', 'b'].find((sd) => picked(M.id, sd, 'win')) || '', colors: [(TC[M.a] || ['#15120F'])[0], (TC[M.b] || ['#15120F'])[0]] };
    document.dispatchEvent(new CustomEvent('tilt:scene', { detail: window.TILT_SCENE }));
  }
  const lineOf = (g) => { const G = D.GAMES[g]; return [G.motd.match, ...G.tours.flatMap((t) => t.matches)].map((mt) => MATCH[mt.id]).sort((x, y) => x.day - y.day || mins(x.time) - mins(y.time)); };
  const liveRow = (g, l, tag) => `<div class="card"><a class="row row--live" href="${mhref(l.id)}">
      <span class="t"><span class="t-1"><b class="lv">${cap(l.part)}</b>${tag ? `<span class="tg" style="--accent:${ACCENT[g]}">${gmark(g)}${D.GAMES[g].name}</span>` : ''}</span><small>${l.tour}</small></span>
      ${team(l.a, 'a', 28, l.id)}<b class="sc num">${l.sc.split(':').map((n) => `<span>${n}</span>`).join('<i>:</i>')}</b>${team(l.b, 'b', 28, l.id)}<span class="more">${I('chevron-right', 'ic ic--s')}</span></a><a class="tv" href="${TV}" target="_blank" rel="noopener noreferrer" aria-label="Смотреть ${tn(l.a)} vs ${tn(l.b)}">${PLAY}<span>Смотреть</span></a></div>`;
  const liveBlock = (gs, tag, max = 99) => { const L = gs.flatMap((g) => D.GAMES[g].live.map((l) => liveRow(g, l, tag))).slice(0, max); return L.length ? `<section class="grp grp--live" aria-label="Идут сейчас">${ghead('<i class="dot" aria-hidden="true"></i>Идут сейчас', '<span class="gh-s">Счёт</span>', 'ставки закрыты')}${L.join('')}</section>` : ''; };
  /* «Все матчи»: у каждой игры плашка, под ней турниры, идущие матчи и результаты */
  const h3head = (title, cols, note = '') => ghead(title, cols, note).replace('<h2>', '<h3>').replace('</h2>', '</h3>');
  function gameBlock(g) {
    const only = !!S.only, L = lineOf(g), N = only ? L : L.slice(0, 12), tours = new Map(), R = D.GAMES[g].results.map((r, i) => [r, i]).slice(0, only ? 10 : 3), lv = D.GAMES[g].live;
    N.forEach((x) => tours.set(x.tour, [...(tours.get(x.tour) || []), x]));
    return `<section class="gs" aria-labelledby="gs-${g}" style="--accent:${ACCENT[g]}"><div class="gs-h">${gmark(g)}<h2 id="gs-${g}">${D.GAMES[g].name}</h2><small>${plural2(L.length)}${only ? ', время московское' : ''}</small></div>`
      + [...tours].map(([n, X], i) => `<section class="grp" aria-label="${n}">${h3head(n, i ? '' : '<span class="gh-a">Победа 1</span><span class="gh-b">Победа 2</span>')}${X.map((x) => row(x, { bare: true })).join('')}</section>`).join('')
      + (L.length > N.length ? `<a class="btn gs-more" href="matches.html?game=${g}">Ещё ${plural2(L.length - N.length)} ${D.GAMES[g].name}</a>` : '')
      + (lv.length ? `<section class="grp grp--live" aria-label="Идут сейчас">${h3head('<i class="dot" aria-hidden="true"></i>Идут сейчас', '<span class="gh-s">Счёт</span>', 'ставки закрыты')}${lv.map((l) => liveRow(g, l)).join('')}</section>` : '')
      + (R.length ? `<section class="grp grp--res" aria-label="Результаты">${h3head('Результаты', '<span class="gh-s">Счёт</span><span class="gh-m">Ставка</span>')}<ul>${R.map(([[d, a, sa, sb, b, me], i]) => `<li><a class="row row--res" href="${mhref(g[0] + 'r' + (i + 1))}">
      <span class="t"><small>${d}</small></span>
      <span class="${sa > sb ? 'w' : ''}">${team(a, 'a')}</span><b class="sc num"><span>${sa}</span><i>:</i><span>${sb}</span></b><span class="${sb > sa ? 'w' : ''}">${team(b, 'b')}</span>
      <span class="me">${me && C.isDemo() ? (me.win ? `<span class="pos num">+${money(me.win, 'DEMO')}</span>` : 'не сыграла') : ''}</span></a></li>`).join('')}</ul></section>` : '') + '</section>';
  }
  function renderLine() {
    if (PAGE === 'match') { renderMatch(); return; }
    if (ALLP && !S.only) {
      $('#line').innerHTML = bonus(1) + `<div class="near"><p>${plural2(GAMES.reduce((a, g) => a + count(g), 0))}, время московское</p><p>Точки под командами: у кого шансов больше</p></div>` + GAMES.map(gameBlock).join('');
      return;
    }
    /* главная: ближайшие матчи по играм, выбранная в шапке игра первой */
    const G = D.GAMES[S.game], order = [S.game, ...GAMES.filter((g) => g !== S.game)];
    $('#line').innerHTML = ALLP ? gameBlock(S.game) : bonus(1) + `<div class="near"><h2>Ближайшие матчи</h2><p>время московское</p><p>Точки под командами: у кого шансов больше</p></div>`
      + order.map((g) => { const L = lineOf(g), N = L.filter((x) => x.id !== G.motd.match.id && !x.closed).slice(0, 4);
        return `<section class="gs" aria-labelledby="gs-${g}" style="--accent:${ACCENT[g]}"><div class="gs-h">${gmark(g)}<h3 id="gs-${g}">${D.GAMES[g].name}</h3><small>${plural2(L.length)}</small><a class="btn" href="matches.html?game=${g}" aria-label="Все матчи ${D.GAMES[g].name}">Все${I('chevron-right', 'ic ic--s')}</a></div>${N.map((x) => row(x)).join('')}</section>`; }).join('')
      + liveBlock(GAMES, true, 6);
    const M = MATCH[G.motd.match.id], w = when(M);
    const side = (sd, t, k) => `<button class="pk pk--${sd}" type="button" data-pick="${M.id}" data-side="${sd}" data-mk="win" aria-pressed="${picked(M.id, sd, 'win')}" aria-label="Победа ${tn(t)}, шанс ${pct(M, sd)}%, коэффициент ${k2(k)}"><span class="pk-l">Победа ${tn(t)}</span><b class="num">${k2(k)}</b><small class="num" data-pct="${sd}">${pct(M, sd)}%</small></button>`;
    const nm = (sd, t) => `<div class="mt mt--${sd}">${logo(t, 64)}<h2>${tn(t)}</h2>${mineTag(M.id, sd)}</div>`;
    $('#motd').innerHTML = `<p class="mid-t"><b>Матч дня</b><span>${G.motd.tour}</span></p>
      ${nm('a', M.a)}<p class="mid-c"><b class="num">${M.time}</b><span>${w && !M.day ? w : DAY[M.day]}, BO${M.bo}</span></p>${nm('b', M.b)}
      <div class="pks">${side('a', M.a, M.k1)}${side('b', M.b, M.k2)}</div>
      <div class="hero-go"><a class="btn" href="${mhref(M.id)}">Ещё ${M.more} ${plural(M.more, 'ставка', 'ставки', 'ставок')}</a><span class="hero-all"><a class="tkb" href="matches.html">Все матчи<span class="num">${GAMES.reduce((a, g) => a + count(g), 0)}</span></a></span></div>`;
    tellScene(M);
  }

  /* ---------- купон ---------- */
  function legHtml(l, removable) {
    const mt = MATCH[l.id];
    const day = mt.day ? DAY[mt.day] + ' ' : '';
    const k = l.old != null
      ? `<span class="k k--chg"><s class="num">${k2(l.old)}</s><b class="num">${k2(l.k)}</b></span>`
      : `<b class="k num">${k2(l.k)}</b>`;
    return `<li class="leg${l.old != null ? ' leg--chg' : ''}" style="--accent:${ACCENT[mt.game]}">
      <i class="leg-l">${!/^(Больше|Меньше)/.test(l.t) ? logo(l.side === 'a' ? mt.a : mt.b, 26) : gmark(mt.game)}</i>
      <div class="leg-t"><b>${l.t}</b><small>${/^(Больше|Меньше)/.test(l.t) ? `${tn(mt.a)} vs ${tn(mt.b)}` : 'vs ' + tn(l.side === 'a' ? mt.b : mt.a)}, ${day.replace(' ', '&nbsp;')}${mt.time}</small>${l.old != null ? '<small class="chg">Коэффициент изменился</small>' : ''}</div>
      ${k}
      ${removable ? `<button class="x" type="button" data-rm="${l.id}" aria-label="Убрать из купона: ${l.t}">${I('x')}</button>` : ''}
    </li>`;
  }
  const stampNow = () => new Date().toLocaleString('ru-RU', { timeZone: 'Europe/Moscow', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  function renderSlip() {
    const el = $('#slip'), n = S.legs.length, cur = S.acc, A = D.ACC[cur];
    el.classList.toggle('slip--full', !!n || !!S.placed); el.classList.toggle('has-bt', !!S.placed);
    const head = (title, cnt, clear) => `<div class="slip-h">
      <h2 class="slip-tt">${title}${cnt ? ` <span class="cnt num">${cnt}</span>` : ''}</h2>
      ${clear ? '<button class="clear" type="button" data-clear>Очистить</button>' : ''}
      <button class="slip-x" type="button" data-sheet-close aria-label="Закрыть купон">${I('x')}</button>
    </div>`;

    if (S.placed) {
      const P = S.placed, k = mul(P.legs), many = P.nos.length;
      const single = P.mode === 'single' && many > 1;
      el.innerHTML = head('Купон', 0, false) + `<div class="slip-scroll"><div class="bt-box">${TILT_TICKET.html({
        title: P.legs.length < 2 ? 'Одиночная ставка' : single ? `Ставки по отдельности` : `Экспресс из ${P.legs.length}`,
        no: many > 1 ? P.nos[0] + '–' + P.nos[many - 1].slice(-2) : P.nos[0], when: stampNow(),
        legs: P.legs.map((l) => { const mt = MATCH[l.id]; return { game: mt.game, a: mt.a, b: mt.b, side: l.mk === 'win' ? l.side : '', pick: l.t, k: l.k, ev: mt.tour, mid: { big: mt.time, small: DAY[mt.day] } }; }),
        stake: money(P.stake, P.acc), stakeL: single ? 'Каждая ставка' : 'Ставка', k: single ? '' : k2(k), winL: single ? 'Выигрыш, если сыграют все' : 'Возможный выигрыш',
        win: money(P.mode === 'single' ? P.legs.reduce((a, l) => a + l.k * P.stake, 0) : P.stake * k, P.acc), cur: P.acc, stamp: 'Принята' }, { logo, tn })}</div></div>
      <div class="slip-foot slip-foot--done">
        <a class="btn" href="bets.html">Мои ставки</a>
        <button class="btn btn--light" type="button" data-new>Новая ставка</button>
      </div>`;
      return;
    }

    if (!n) {
      el.innerHTML = head('Купон', 0, false) + `<div class="slip-scroll"><div class="slip-no"><i aria-hidden="true"><b></b><b></b></i><b>Ставок пока нет</b><p>Нажми на&nbsp;коэффициент у&nbsp;команды, и&nbsp;она появится здесь</p></div>${bonus()}</div>`;
      return;
    }

    const c = calc();
    const modeHtml = n > 1 ? `<fieldset class="mode"><legend class="sr">Как ставить</legend>
      ${[['express', 'Экспресс'], ['single', 'По отдельности']].map(([v, t]) => `<label class="opt"><input type="radio" name="mode" value="${v}" ${S.mode === v ? 'checked' : ''}><span>${t}</span></label>`).join('')}
      <p class="opt-h">${S.mode === 'express' ? 'Выиграет, если сыграют все исходы' : 'Каждый исход считается своей ставкой'}</p>
    </fieldset>` : '';
    const guest = !C.user();
    const acc = guest ? '' : ['DEMO', 'USDT'].map((a) => `<button type="button" class="acc-o" data-acc="${a}" aria-pressed="${a === cur}"><span>${a === 'USDT' ? C.coin('USDT', 20) : ''}${a}</span><b class="num">${money(bal(a), a)}</b></button>`).join('');
    const stakeL = S.mode === 'single' && n > 1 ? 'Сумма каждой ставки' : 'Сумма';
    const winL = S.mode === 'single' && n > 1 ? 'Выигрыш, если сыграют все' : 'Возможный выигрыш';

    el.innerHTML = head('Купон', n, true) + `<div class="slip-scroll">
      <ul class="legs">${S.legs.map((l) => legHtml(l, true)).join('')}</ul>
      <div class="slip-in">
        ${modeHtml}
        ${guest ? '' : `<div class="fld"><div class="acc-s" role="group" aria-label="Счёт">${acc}</div></div>`}
        <div class="fld fld--pol"><label class="fld-l" for="pol">Если коэффициент изменится</label>
          <select id="pol" class="pol">${POLS.map(([k, t]) => `<option value="${k}"${policy() === k ? ' selected' : ''}>${t}</option>`).join('')}</select>
        </div>
      </div>
    </div>
    <div class="slip-foot">
      <div class="fld fld--sum"><label class="fld-l" for="stake">${stakeL}</label>
          <div class="stake"><input id="stake" class="num" inputmode="decimal" value="${S.stake[cur] ? money(S.stake[cur], cur) : ''}" autocomplete="off" aria-describedby="stake-h"><span>${C.coin(cur, 20)}${cur}</span></div>
          <p class="stake-h" id="stake-h" role="status">${lim(cur)}</p>
          <div class="quick">${A.quick.map((q) => `<button type="button" data-q="${q}" aria-pressed="${q === S.stake[cur]}" class="num">${money(q, cur)}</button>`).join('')}</div>
        </div>
      ${c.k && n > 1 ? `<div class="win win--k"><span>Общий коэффициент</span><b class="num">${k2(c.k)}</b></div>` : ''}
      <div class="win"><span>${winL}</span><b class="num" data-win></b></div>
      <div data-cta></div>
    </div>`;
    paintSum();
  }

  /* всё, что зависит от суммы: обновляется при вводе без перерисовки поля */
  function paintSum() {
    const box = $('[data-cta]'); if (!box) return;
    const c = calc(), cur = S.acc, n = S.legs.length, err = stakeError(), hint = $('#stake-h');
    $('[data-win]').className = 'num' + (err ? '' : TILT_TICKET.longSum(money(c.win, cur))); $('[data-win]').innerHTML = err ? '—' : `${C.coin(cur, 22).replace('class="coin"', 'class="coin coin--sum"')}${money(c.win, cur)} <small>${cur}</small>`;
    hint.textContent = err && S.stake[cur] ? err : lim(cur); hint.classList.toggle('is-err', !!err && !!S.stake[cur]);
    $('.stake').classList.toggle('is-err', !!err && !!S.stake[cur]);
    $$('[data-q]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.q === S.stake[cur]));
    const many = S.mode === 'single' && n > 1;
    if (!C.user()) { box.innerHTML ='<a class="cta" href="login.html"><span>Войти и поставить</span></a>'; return; }
    box.innerHTML = changed() ? '<button class="cta" type="button" data-accept><span>Принять новый коэффициент</span></button>'
      : err ? (/^Не хватает/.test(err) && cur === 'USDT' ? '<a class="cta" href="wallet.html"><span>Пополнить счёт</span></a>' : `<button class="cta" type="button" disabled><span>${err}</span></button>`)
      : `<button class="cta" type="button" data-place><span>${many ? 'Поставить ' + n + ' ' + plural(n, 'ставку', 'ставки', 'ставок') : n > 1 ? 'Поставить экспресс' : 'Поставить'}</span><span class="cta-sum num">${money(c.cost, cur)} ${cur}</span></button>`;
  }

  /* ---------- плашка купона на телефоне ---------- */
  function renderBar() {
    keepLegs();   // renderBar зовётся после каждой смены купона, суммы и режима
    const b = $('#mbar'), n = S.legs.length;
    b.hidden = !n || !!S.placed;
    document.body.classList.toggle('has-bar', !b.hidden);
    if (b.hidden) return;
    const c = calc(), cur = S.acc;
    b.innerHTML = `<span class="mb-n"><b>Купон</b><span class="cnt num">${n}</span></span>
      ${c.k ? `<span class="mb-k"><span class="mb-kw">коэф. </span><b class="num">${k2(c.k)}</b></span>` : `<span class="mb-k">${n} ${plural(n, 'ставка', 'ставки', 'ставок')}</span>`}
      <span class="mb-w">выигрыш <b class="num">${money(c.win, cur)}</b></span>${I('chevron-up')}`;
  }

  /* на широком экране купон не выше свободного места: итог и главная кнопка всегда на виду */
  function fitSlip() {
    const el = $('#slip'); if (!el) return;
    el.style.maxHeight = narrow.matches ? '' : Math.max(360, innerHeight - $('.rail').getBoundingClientRect().top - 8) + 'px';
  }
  let fitRaf = 0;
  const fitLater = () => { if (!fitRaf) fitRaf = requestAnimationFrame(() => { fitRaf = 0; fitSlip(); }); };
  addEventListener('scroll', fitLater, { passive: true }); addEventListener('resize', fitLater);

  function renderAll() { renderTabs(); renderLine(); renderSlip(); renderBar(); }

  /* ---------- шторка: пока открыта, страница под ней заблокирована ---------- */
  const narrow = matchMedia('(max-width:1100px)');
  const UNDER = ['.top', '.poster', '.line', '.foot', '#mnav', '#mbar'];
  function sheet(open) {
    if (open && !narrow.matches) return;
    const was = document.body.classList.contains('sheet-open'), slip = $('#slip');
    document.body.classList.toggle('sheet-open', open);
    $('.sheet-bg').hidden = !open;
    UNDER.forEach((q) => { const n = $(q); if (n) n.inert = open; });
    if (open) { slip.setAttribute('role', 'dialog'); slip.setAttribute('aria-modal', 'true'); const x = $('.slip-x'); if (x) x.focus({ preventScroll: true }); }
    else if (was) { slip.removeAttribute('role'); slip.removeAttribute('aria-modal'); const b = $('#mbar'); if (!b.hidden) b.focus({ preventScroll: true }); }
  }
  narrow.addEventListener('change', () => sheet(false));

  /* перерисовка не должна терять фокус клавиатуры: запоминаем кнопку по её data-атрибутам и возвращаем */
  const KEYS = ['pick', 'side', 'mk', 'open', 'q', 'acc', 'game', 'rm'];
  function keep(fn) {
    const el = document.activeElement, box = el && el.closest('#motd, #line, #slip, #gtabs');
    let sel = '';
    if (box) { if (el.name === 'mode') sel = `[name="mode"][value="${el.value}"]`; else KEYS.forEach((k) => { if (el.dataset[k]) sel += `[data-${k}="${el.dataset[k]}"]`; }); }
    fn();
    if (sel) { const n = $('#' + box.id + ' ' + sel); if (n) n.focus({ preventScroll: true }); }
  }

  /* ---------- действия ---------- */
  function paintSound() { const b = $('[data-sound-toggle]'), on = localStorage.getItem('tilt:sound') !== 'off'; b.innerHTML = I(on ? 'volume-2' : 'volume-x'); b.setAttribute('aria-pressed', on); b.title = on ? 'Звук включён' : 'Звук выключен'; }
  document.addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('[data-sound-toggle]')) { if (window.TiltFX) TiltFX.sound(localStorage.getItem('tilt:sound') === 'off'); paintSound(); return; }
    const p = t.closest('[data-pick]');
    if (p) {
      const { pick: id, side, mk } = p.dataset;
      S.placed = null;
      const i = S.legs.findIndex((l) => l.id === id);     // из одного матча в купоне только один исход
      if (i >= 0 && S.legs[i].side === side && S.legs[i].mk === mk) S.legs.splice(i, 1);
      else if (i >= 0) S.legs[i] = makeLeg(id, side, mk);
      else S.legs.push(makeLeg(id, side, mk));
      S.fresh = {};
      keep(() => { renderLine(); renderSlip(); renderBar(); });
      return;
    }
    const o = t.closest('[data-open]') || (t.closest('[data-row]') && !t.closest('button, a') ? t.closest('[data-row]') : null);
    if (o) {
      const id = o.dataset.open || o.dataset.row;
      S.open = S.open === id ? '' : id;
      keep(renderLine);
      return;
    }
    const g = t.closest('button.gtab');
    if (g) {
      if (ALLP) S.only = g.dataset.game;
      S.game = g.dataset.game; S.fresh = {}; S.open = '';
      document.documentElement.dataset.game = S.game;
      const url = new URL(location.href); url.searchParams.set('game', S.game); history.replaceState(null, '', url);
      keep(() => { renderTabs(); renderLine(); });
      const md = $('#motd'); md.classList.remove('is-swap'); void md.offsetWidth; md.classList.add('is-swap');
      return;
    }
    if (t.closest('[data-rm]')) { const id = t.closest('[data-rm]').dataset.rm; S.legs = S.legs.filter((l) => l.id !== id); renderLine(); renderSlip(); renderBar(); if (!S.legs.length) sheet(false); return; }
    if (t.closest('[data-clear]')) { S.legs = []; renderLine(); renderSlip(); renderBar(); sheet(false); return; }
    if (t.closest('.acc-o')) { keep(() => C.setAccount(t.closest('.acc-o').dataset.acc)); return; }
    if (t.closest('[data-q]')) { S.stake[S.acc] = +t.closest('[data-q]').dataset.q; $('#stake').value = money(S.stake[S.acc], S.acc); paintSum(); renderBar(); return; }
    if (t.closest('[data-accept]')) { S.legs.forEach((l) => { delete l.old; }); renderSlip(); renderBar(); return; }
    if (t.closest('[data-place]')) { place(); return; }
    if (t.closest('[data-new]')) { S.placed = null; renderSlip(); renderBar(); sheet(false); return; }
    if (t.closest('#mbar')) { sheet(true); return; }
    if (t.closest('[data-sheet-close]')) { sheet(false); }
  });

  /* ставка: сумма проверяется ещё раз, баланс и чек пишутся в общее хранилище (core.js), их видят «Мои ставки» и «Кошелёк» */
  function place() {
    if (!C.user() || !S.legs.length || changed() || stakeError()) { renderSlip(); return; }
    const c = calc(), acc = S.acc, stake = S.stake[acc], mode = S.legs.length > 1 ? S.mode : 'single';
    const groups = mode === 'express' ? [S.legs] : S.legs.map((l) => [l]);
    const nos = groups.map((legs) => {
      const no = C.nextNo ? C.nextNo() : String(482191 + C.bets().length);
      C.addBet({ no, time: D.NOW, cur: acc, amount: stake, legs: legs.map((l) => ({ m: l.id, side: l.side === 'a' ? 0 : 1, mk: l.mk, odds: l.k, t: l.t })) });
      return no;
    });
    const from = bal(acc), to = from - c.cost, legs = S.legs.slice();
    S.placed = { nos, legs, mode, stake, acc };
    S.legs = [];
    renderLine(); renderBar();
    C.setAccBalance(to, true);
    renderSlip();
    const be = $('[data-balance]'), fmt = (v) => C.fmtAcc(v, acc);
    if (window.TiltFX) { TiltFX.css(); TiltFX.odometer(be, from, to, { format: fmt }); } else C.setAccBalance(to);
    $('#slip').setAttribute('aria-live', 'polite');
    TILT_TICKET.print($('#slip .bt-box'));   // печатается по строкам и остаётся в купоне, пока игрок сам его не уберёт
  }

  document.addEventListener('tilt:account', () => { S.acc = C.account(); if (!S.placed) renderSlip(); renderBar(); });
  document.addEventListener('change', (e) => {
    if (e.target.name === 'mode') { S.mode = e.target.value; keep(() => { renderLine(); renderSlip(); renderBar(); }); }
    if (e.target.id === 'pol') {
      C.write(POL, e.target.value);
      // новое правило сразу снимает вопрос с тех исходов, которые оно принимает
      let hit = false;
      S.legs.forEach((l) => { if (l.old != null && takes(e.target.value, l.k, l.old)) { delete l.old; hit = true; } });
      if (hit) paintLegs();
    }
  });

  /* ---------- линия живёт: раз в 5–10 секунд у одного матча сдвигается кэф ----------
     Как у настоящего букмекера после новостей и крупных ставок. В строке короткая подсветка без стрелок (так решено в дизайне),
     в купоне — по правилу игрока. Перерисовываем только цифры, а не всю линию: клик и фокус не теряются. ?drift=0 выключает. */
  function paintLegs(flash) {
    const ul = $('#slip .legs:not(.legs--done)'); if (!ul) return;
    keep(() => { ul.innerHTML = S.legs.map((l) => legHtml(l, true)).join(''); });
    if (flash) $$('#slip .leg').forEach((li, i) => { if (flash.has(i)) li.classList.add('is-new'); });
    const kk = $('#slip .win--k b'); if (kk) kk.textContent = k2(total());
    paintSum(); renderBar();
  }
  function drift() {
    const G = D.GAMES[S.game];
    const pool = PAGE === 'match' ? [MATCH[MID]].filter((m) => m && !m.closed) : GAMES.flatMap(lineOf).filter((m) => !m.closed);
    const mine = pool.filter((m) => S.legs.some((l) => l.id === m.id));   // матчи из купона двигаются чаще
    const mt = mine.length && Math.random() < 0.35 ? mine[Math.floor(Math.random() * mine.length)] : pool[Math.floor(Math.random() * pool.length)];
    if (!mt) return;
    const marg = 1 / mt.k1 + 1 / mt.k2, step = (0.015 + Math.random() * 0.025) * (Math.random() < 0.5 ? -1 : 1);
    const k1 = Math.round(Math.min(8, Math.max(1.08, mt.k1 * (1 + step))) * 100) / 100, k2n = Math.round(100 / (marg - 1 / k1)) / 100;
    if (!isFinite(k2n) || k2n < 1.05 || k2n > 12 || (k1 === mt.k1 && k2n === mt.k2)) return;
    mt.k1 = k1; mt.k2 = k2n;
    $$(`[data-pick="${mt.id}"]`).forEach((b) => {
      const k = makeLeg(mt.id, b.dataset.side, b.dataset.mk).k, n = b.querySelector('b.num');
      if (!n || n.textContent === k2(k)) return;
      n.textContent = k2(k);
      const al = b.getAttribute('aria-label'); if (al) b.setAttribute('aria-label', al.replace(/[\d.]+$/, k2(k)));
      b.classList.remove('is-new'); void b.offsetWidth; b.classList.add('is-new');
    });
    $$(`[data-ol="${mt.id}"]`).forEach((e) => e.style.setProperty('--p', pct(mt, 'a') + '%'));
    if (PAGE === 'match' || ((!ALLP || S.only) && mt.id === D.GAMES[S.game].motd.match.id)) { $$('[data-pct]').forEach((e) => { e.textContent = pct(mt, e.dataset.pct) + '%'; }); tellScene(mt); }
    if (S.placed) return;
    const p = policy(), flash = new Set();
    let hit = false;
    S.legs.forEach((l, i) => {
      if (l.id !== mt.id) return;
      const nk = makeLeg(l.id, l.side, l.mk).k, base = l.old != null ? l.old : l.k;
      if (nk === l.k) return;
      hit = true; l.k = nk;
      if (takes(p, nk, base) || nk === base) { delete l.old; flash.add(i); } else l.old = base;
    });
    if (hit) paintLegs(flash);
  }
  if (Q.get('drift') !== '0' && state0 === 'empty') {
    const tick = () => setTimeout(() => { if (!document.hidden) drift(); tick(); }, 5000 + Math.random() * 5000);
    tick();
  }
  window.TILT_DRIFT = drift;   // для проверок: сдвинуть кэф сразу
  document.addEventListener('input', (e) => {
    if (e.target.id !== 'stake') return;
    S.stake[S.acc] = parseStake(e.target.value, S.acc);
    paintSum(); renderBar();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('sheet-open')) sheet(false); });

  // иконки из разметки
  $$('[data-ic]').forEach((s) => { s.outerHTML = I(s.dataset.ic); });
  renderAll(); paintSound(); fitSlip();
  if (Q.get('sheet') === '1') {
    if (S.legs.length || S.placed) sheet(true);
    const url = new URL(location.href); url.searchParams.delete('sheet'); history.replaceState(null, '', url);   // при обновлении страницы шторка не выскакивает снова
  }
  window.TILT_V8 = S;
})();
