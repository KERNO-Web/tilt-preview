/* TILT v7a «Линия»: главная и купон. Статичный макет, всё в браузере. Данные ../v6/data.js, страница матча ../v6/match.html.
   Параметры: ?state=empty|two|changed|placed, ?acc=demo|usdt, ?game=cs2|dota|lol, ?sheet=1 (шторка купона на телефоне).
   Связь со сценой (scene.js): событие document 'tilt:game' {game}. */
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
  const TM = window.TILT_TEAMS || {};
  /* логотип одноцветный: маска по PNG, цвет клуба из ../v7/teams.js. dark — вариант для чёрного баннера */
  const logo = (k, s, dark) => { const c = TM[k] || ['#12151A', '#F2F4F7'];
    return `<i class="logo" style="--l:url(../v5/logos/${k}.png);--c:${c[dark ? 1 : 0]};width:${s}px;height:${s}px" aria-hidden="true"></i>`; };
  /* имя команды: полное и короткое для телефона */
  const nm = (k) => (D.T[k][2] ? `<span class="n-l">${tn(k)}</span><span class="n-s">${D.T[k][2]}</span>` : `<span>${tn(k)}</span>`);
  const plural = (n, one, few, many) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; };

  /* ---------- время: день стоит в заголовке группы, «через» только если меньше часа ---------- */
  const mins = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const NOW = mins(D.NOW);
  const DAY = [0, 1, 2].map(D.DAY);
  const Cap = (t) => t[0].toUpperCase() + t.slice(1);
  function when(mt) {
    const d = mt.day * 1440 + mins(mt.time) - NOW;
    if (mt.closed) return 'начинается';
    return mt.day === 0 && d < 60 ? `через ${d}&nbsp;мин` : '';
  }

  /* ---------- индекс матчей ---------- */
  const MATCH = {};
  for (const g in D.GAMES) {
    const G = D.GAMES[g];
    MATCH[G.motd.match.id] = Object.assign({ game: g, tour: G.motd.tour }, G.motd.match);
    G.tours.forEach((t) => t.matches.forEach((mt) => { MATCH[mt.id] = Object.assign({ game: g, tour: t.name }, mt); }));
  }

  /* идущие и сыгранные матчи: ставить нельзя, но страница матча у них есть */
  const PAST = {};
  for (const g in D.GAMES) {
    const G = D.GAMES[g];
    G.live.forEach((l) => { PAST[l.id] = { id: l.id, game: g, tour: l.tour, a: l.a, b: l.b, st: 'live', sc: l.sc.split(':').map(Number), part: l.part, bo: 3 }; });
    G.results.forEach(([d, a, sa, sb, b, me], i) => { const id = g[0] + 'r' + (i + 1); PAST[id] = { id, game: g, tour: G.tours[i % G.tours.length].name, a, b, st: 'done', sc: [sa, sb], when: d, me, bo: sa + sb === 1 ? 1 : 3 }; });
  }
  const mhref = (id) => `../v6/match.html?id=${id}`;

  /* ---------- рынки матча: победа в матче и ещё mt.more, которые раскрываются под строкой ---------- */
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
  const S = {
    game: ['cs2', 'dota', 'lol'].includes(Q.get('game')) ? Q.get('game') : 'cs2',
    acc: C.account(),
    legs: [],           // { id, side: 'a'|'b', mk: 'win'|ключ рынка, k, t, old? }
    tour: '',           // выбранный турнир, '' — все
    open: '',           // матч, у которого раскрыты рынки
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
  /* экспресс дня: все ставят один и тот же билет, поэтому у него надбавка к кэфу, свой потолок ставки и выключатель.
     Настройки приходят из админки (tilt:xday, деньги в центах). Надбавка только на полный состав в режиме «Экспресс» */
  const XD = (() => { const d = { enabled: true, boostPercent: 10, maxStakeUSDT: '5000' }; try { return { ...d, ...JSON.parse(localStorage.getItem('tilt:xday') || '{}') }; } catch (e) { return d; } })();
  const XB = 1 + Math.max(0, +XD.boostPercent || 0) / 100, XCAP = { USDT: (+XD.maxStakeUSDT || 0) / 100 };
  const XP = Math.round((XB - 1) * 100);
  function isXd() {
    if (!XD.enabled || XD.full || S.mode !== 'express' || S.legs.length < 2) return false;   // full: админка насчитала выплату выше потолка
    const P = xpicks();
    return P.length === S.legs.length && P.every((p) => picked(p.id, p.side, 'win'));
  }
  const total = () => (isXd() ? +(mul(S.legs) * XB).toFixed(2) : mul(S.legs));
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
  const POL = 'tilt:odds-policy', POLS = [['ask', 'Спрашивать, если кэф сменился'], ['up', 'Принимать, если кэф вырос'], ['any', 'Принимать любой новый кэф']];
  // по умолчанию рост принимаем молча (так у большинства букмекеров), падение спрашиваем
  const policy = () => { const p = C.read(POL, 'up'); return POLS.some(([k]) => k === p) ? p : 'up'; };
  const takes = (p, nk, base) => p === 'any' || (p === 'up' && nk >= base);

  /* ---------- проверка суммы: пустая строка, если всё в порядке ---------- */
  const xcap = (a) => (isXd() && XCAP[a] && XCAP[a] < C.LIMIT[a][1] ? XCAP[a] : 0);
  const lim = (a) => `От ${money(C.LIMIT[a][0], a)} до ${money(xcap(a) || C.LIMIT[a][1], a)} ${a}${xcap(a) ? ' на экспресс дня' : ''}`;
  function stakeError() {
    const a = S.acc, st = S.stake[a], [lo, hi] = C.LIMIT[a], c = calc();
    if (C.breakUntil()) { const d = new Date(C.breakUntil()); return `Перерыв до ${d.getDate()}.${String(d.getMonth() + 1).padStart(2, '0')}, ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; }
    if (!st) return 'Укажи сумму';
    if (st < lo) return `Минимум ${money(lo, a)} ${a}`;
    if (st > hi) return `Максимум ${money(hi, a)} ${a}`;
    if (xcap(a) && st > xcap(a)) return `На экспресс дня максимум ${money(xcap(a), a)} ${a}`;
    const dl = C.dayLimit(a), left = Math.max(0, dl - C.stakedToday(a));
    if (dl && c.cost > left) return `Твой лимит: осталось ${money(left, a)} ${a}`;
    if (c.cost > bal(a)) return `Не хватает ${money(c.cost - bal(a), a)} ${a}`;
    return '';
  }

  /* ---------- вкладки игр ---------- */
  function count(g) { const G = D.GAMES[g]; return G.tours.reduce((a, t) => a + t.matches.length, 0); }
  function renderTabs() {
    $('#gtabs').innerHTML = ['cs2', 'dota', 'lol'].map((g) => `<button class="gtab" type="button" data-game="${g}" aria-pressed="${g === S.game}" aria-label="${D.GAMES[g].name}, матчей: ${count(g)}">${gmark(g)}<b>${D.GAMES[g].name}</b><small class="num">${count(g)}</small></button>`).join('');
    const G = D.GAMES[S.game], all = G.tours.reduce((a, t) => a + t.matches.length, 0);
    $('#tours').innerHTML = `<p class="side-h">Турниры</p>` + [['', 'Все турниры', all], ...G.tours.map((t) => [t.name, t.name, t.matches.length])]
      .map(([v, n, c], i) => `<button class="tour" type="button" data-tour="${i}" aria-pressed="${v === S.tour}"><span>${n}</span><small class="num">${c}</small></button>`).join('');
  }

  /* ---------- линия ---------- */
  const picked = (id, side, mk) => S.legs.some((l) => l.id === id && l.side === side && l.mk === mk);
  /* кнопка кэфа: одна на всю линию. Строка на компьютере — команды друг под другом, кэф напротив своей команды */
  function odd(mt, side, mk, k, what) {
    const t = tn(side === 'a' ? mt.a : mt.b), p = side === 'a' ? 'П1' : 'П2';
    if (mt.closed) return `<button class="odd" type="button" disabled aria-label="${t}: приём ставок закрыт">${I('lock', 'ic ic--s')}</button>`;
    return `<button class="odd${S.fresh[mt.id + side + mk] ? ' is-new' : ''}" type="button" data-pick="${mt.id}" data-side="${side}" data-mk="${mk}" aria-pressed="${picked(mt.id, side, mk)}" aria-label="${what} ${t}, коэффициент ${k2(k)}"><small>${p}</small><b class="num">${k2(k)}</b></button>`;
  }
  /* второй столбец рынка есть, только если он есть у большинства матчей игры: «Карта 1» или «Игра 1» в сериях */
  const allOf = (g) => D.GAMES[g].tours.flatMap((t) => t.matches);
  const has2 = (g) => { const L = allOf(g); return L.filter((m) => m.bo > 1).length > L.length / 2; };
  const word1 = (g) => (g === 'cs2' ? 'Карта 1' : 'Игра 1');
  const pair = (mt, i) => {
    if (i === 0) return `<div class="mkt">${odd(mt, 'a', 'win', mt.k1, 'Победа')}${odd(mt, 'b', 'win', mt.k2, 'Победа')}</div>`;
    const m = mt.bo > 1 ? markets(mt).find((x) => x.key === 'map1') : null;
    return m ? `<div class="mkt mkt--2">${odd(mt, 'a', 'map1', m.k[0], word1(mt.game))}${odd(mt, 'b', 'map1', m.k[1], word1(mt.game))}</div>` : '<div class="mkt mkt--2 mkt--no"><span>нет рынка</span></div>';
  };
  const teams = (a, b, la, lb) => `<span class="tms"><span class="tm${la ? ' is-lost' : ''}">${logo(a, 22)}${nm(a)}</span><span class="tm${lb ? ' is-lost' : ''}">${logo(b, 22)}${nm(b)}</span></span>`;
  /* «IEM Katowice 2027, плей-ин»: название первой строкой, стадия рядом с форматом */
  const ev = (tour, bo) => { const [n, st] = tour.split(', '); return `<span class="ev"><span>${n}</span><span>BO${bo}${st ? ', ' + st : ''}</span></span>`; };
  function more(mt) {
    const link = (c) => `<a class="more ${c}" href="${mhref(mt.id)}" aria-label="${tn(mt.a)} vs ${tn(mt.b)}, страница матча">${I('chevron-right', 'ic ic--s')}</a>`;
    if (mt.closed) return link('');
    const n = mt.more, d = has2(mt.game) && mt.bo > 1 ? n - 1 : n;      // на широком экране «Карта 1» уже стоит столбцом
    const btn = (k, c) => `<button class="more ${c}" type="button" data-open="${mt.id}" aria-expanded="${S.open === mt.id}" aria-label="${tn(mt.a)} vs ${tn(mt.b)}, ещё рынков: ${k}"><span class="num">+${k}</span>${I('chevron-right', 'ic ic--s chev')}</button>`;
    return d === n ? btn(n, '') : (d ? btn(d, 'only-l') : link('only-l')) + btn(n, 'only-s');
  }
  function panel(mt) {
    return `<div class="mks"><p class="mks-t only-s">${mt.tour}, BO${mt.bo}</p>${markets(mt).map((m) => `<div class="mk${m.key === 'map1' && has2(mt.game) ? ' only-s' : ''}"><span class="mk-n">${m.name}</span><div class="mk-o">${['a', 'b'].map((sd, i) =>
      `<button class="odd odd--mk" type="button" data-pick="${mt.id}" data-side="${sd}" data-mk="${m.key}" aria-pressed="${picked(mt.id, sd, m.key)}"><span>${m.o[i]}</span><b class="num">${k2(m.k[i])}</b></button>`).join('')}</div></div>`).join('')}
      <a class="btn" href="${mhref(mt.id)}">Страница матча</a></div>`;
  }
  function row(mt) {
    const w = when(mt), open = S.open === mt.id;
    return `<div class="row${mt.closed ? ' row--shut' : ''}${open ? ' row--open' : ''}"${mt.closed ? '' : ` data-row="${mt.id}"`}>
      <span class="t"><b class="num">${mt.time}</b>${w ? (mt.closed ? '<small class="only-l">начинается</small><small class="only-s">старт</small>' : `<small>${w}</small>`) : `<small class="only-s">BO${mt.bo}</small>`}</span>
      ${teams(mt.a, mt.b)}
      ${ev(mt.tour, mt.bo)}
      ${pair(mt, 0)}${has2(mt.game) ? pair(mt, 1) : ''}
      ${more(mt)}
    </div>${open ? panel(mt) : ''}`;
  }
  /* идущий и сыгранный матч: та же сетка, вместо кэфов счёт */
  function srow(id, extra) {
    const x = PAST[id], live = x.st === 'live', [sa, sb] = x.sc;
    const [d1, d2] = live ? [Cap(x.part)] : x.when.split(', ');
    return `<a class="row row--s${live ? ' row--live' : ''}" href="${mhref(id)}">
      <span class="t">${live ? `<b>${d1}</b>` : `<small>${Cap(d1)}</small>${d2 ? `<small class="num">${d2}</small>` : ''}`}</span>
      ${teams(x.a, x.b, !live && sa < sb, !live && sb < sa)}
      ${ev(x.tour, x.bo)}
      <span class="sc num"><b class="${!live && sa < sb ? 'is-lost' : ''}">${sa}</b><b class="${!live && sb < sa ? 'is-lost' : ''}">${sb}</b></span>
      ${live ? `<span class="off">закрыты</span><span class="more">${I('chevron-right', 'ic ic--s')}</span>` : `<span class="me">${extra || ''}</span>`}
    </a>`;
  }
  /* ---------- экспресс дня: фаворит матча дня в каждой игре, одной кнопкой в купон ---------- */
  function xpicks() {
    return ['cs2', 'dota', 'lol'].map((g) => { const M = MATCH[D.GAMES[g].motd.match.id]; return M.closed ? null : { id: M.id, side: M.k1 <= M.k2 ? 'a' : 'b' }; }).filter(Boolean);
  }
  const xk = () => k2(+(mul(xpicks().map((p) => makeLeg(p.id, p.side, 'win'))) * XB).toFixed(2));
  const xopen = () => XD.enabled && !XD.full && xpicks().length > 1;      // закрыт — не показываем вовсе
  /* предложение в пустом купоне: состав, общий кэф и одна кнопка */
  function xday() {
    if (!xopen()) return '';
    return `<div class="xd"><h3 class="xd-h">Экспресс дня${XP ? `<span class="num">+${XP}% к выигрышу</span>` : ''}</h3>
      <ul>${xpicks().map((p) => { const mt = MATCH[p.id], t = p.side === 'a' ? mt.a : mt.b;
        return `<li>${logo(t, 24)}<span><b>Победа ${tn(t)}</b><small>${gmark(mt.game)}${D.GAMES[mt.game].name}, ${mt.day ? DAY[mt.day] + ' ' : ''}${mt.time}</small></span><b class="num" data-xl="${p.id}">${k2(p.side === 'a' ? mt.k1 : mt.k2)}</b></li>`; }).join('')}</ul>
      <div class="win win--k"><span>Общий коэффициент</span><b class="num" data-xk>${xk()}</b></div>
      <button class="cta" type="button" data-xd><span>Собрать экспресс</span></button></div>`;
  }
  /* то же на телефоне и планшете: пустой купон там не виден, поэтому одна строка в линии после первого дня */
  const xstrip = () => (xopen() && !S.legs.length && !S.placed ? `<section class="card xs" aria-label="Экспресс дня"><p><b>Экспресс дня</b><small>${xpicks().length} исхода, коэффициент <span class="num" data-xk>${xk()}</span></small></p><button class="btn" type="button" data-xd>Собрать</button></section>` : '');

  function renderLine() {
    const G = D.GAMES[S.game], g = S.game, two = has2(g), M = MATCH[G.motd.match.id];
    $('#line-h').textContent = 'Матчи ' + G.name;
    document.body.classList.toggle('one-mk', !two);
    const own = (x) => !S.tour || x.tour === S.tour;
    const live = G.live.filter(own).map((l) => l.id), list = allOf(g).map((m) => MATCH[m.id]).filter(own);
    const head = (t, a, b, cls) => `<div class="gh${cls || ''}"><h3 class="gh-t">${t}</h3><span class="gh-m">${a}</span>${b ? `<span class="gh-m gh-m--2">${b}</span>` : ''}</div>`;
    let h = '';
    const liveH = live.length ? `<section class="card">${head('<i class="dot" aria-hidden="true"></i>В игре', 'Счёт', 'Ставки', ' gh--live')}${live.map((id) => srow(id)).join('')}</section>` : '';
    let days = 0, put = false, lp = false;   // лайв с закрытым приёмом — после «Сегодня»
    [0, 1, 2].forEach((d) => {
      const L = list.filter((m) => m.day === d).sort((a, b) => mins(a.time) - mins(b.time)); if (d && !lp) { h += liveH; lp = true; } if (!L.length) return;
      h += `<section class="card">${head(Cap(DAY[d]), 'Победа', two ? word1(g) : '')}${L.map(row).join('')}</section>`;
      if (++days === 2) { h += xstrip(); put = true; }
    });
    if (!lp) h += liveH;
    if (!put) h += xstrip();
    $('#line').innerHTML = h;
    const mw = when(M);
    const pk = (sd, t, k) => `<button class="pk" type="button" data-pick="${M.id}" data-side="${sd}" data-mk="win" aria-pressed="${picked(M.id, sd, 'win')}" aria-label="Победа ${tn(t)}, коэффициент ${k2(k)}">${logo(t, 24)}<span>${tn(t)}</span><b class="num">${k2(k)}</b></button>`;
    $('#motd').innerHTML = `<p class="mo-i"><b>Матч дня</b><span class="only-l">${G.motd.tour}, BO${M.bo}</span><span class="only-s num">${M.time}</span></p>
      <h2 class="mo-h"><a href="${mhref(M.id)}"><span>${tn(M.a)}</span> <i>vs</i> <span>${tn(M.b)}</span></a></h2>
      <p class="mo-t num">${Cap(DAY[M.day])} в ${M.time}${mw ? ', ' + mw : ''}</p>
      <div class="mo-b">${pk('a', M.a, M.k1)}${pk('b', M.b, M.k2)}</div>`;
    $('#results').innerHTML = G.results.map(([, , , , , me], i) => srow(S.game[0] + 'r' + (i + 1),
      me && C.isDemo() ? (me.win ? `<span class="pos">Выплата <span class="num">${money(me.win, 'DEMO')}&nbsp;DEMO</span></span>` : 'Ставка не&nbsp;сыграла') : '')).join('');
  }

  /* ---------- купон ---------- */
  function legHtml(l, removable) {
    const mt = MATCH[l.id];
    const day = mt.day ? DAY[mt.day] + ' ' : '';
    const k = l.old != null
      ? `<span class="k k--chg"><s class="num">${k2(l.old)}</s><b class="num">${k2(l.k)}</b></span>`
      : `<b class="k num">${k2(l.k)}</b>`;
    return `<li class="leg${l.old != null ? ' leg--chg' : ''}">
      <div class="leg-t"><b>${l.t}</b><small>${gmark(mt.game)}${tn(mt.a)} vs ${tn(mt.b)}, ${day}${mt.time}</small>${l.old != null ? '<small class="chg">Коэффициент изменился</small>' : ''}</div>
      ${k}
      ${removable ? `<button class="x" type="button" data-rm="${l.id}" aria-label="Убрать из купона">${I('x', 'ic ic--s')}</button>` : ''}
    </li>`;
  }
  /* принтер внизу купона: из прорези выходит билет (lab/v6/fx.js) */
  const MOUTH = '<div class="mouth" data-mouth aria-hidden="true"><i></i><span>Здесь напечатается билет</span></div>';
  function renderSlip() {
    if (S.busy) { S.busy = false; if (window.TiltFX) TiltFX.stop(); C.paintBalance(); }
    const el = $('#slip'), n = S.legs.length, cur = S.acc, A = D.ACC[cur];
    el.classList.toggle('slip--full', !!n || !!S.placed);
    const head = (title, cnt, clear) => `<div class="slip-h">
      <h2 class="slip-tt">${title}${cnt ? ` <span class="cnt num">${cnt}</span>` : ''}</h2>
      ${clear ? '<button class="clear" type="button" data-clear>Очистить</button>' : ''}
      <button class="slip-x" type="button" data-sheet-close aria-label="Закрыть купон">${I('x')}</button>
    </div>`;

    if (S.placed) {
      const P = S.placed, k = P.boost ? +(mul(P.legs) * P.boost).toFixed(2) : mul(P.legs), many = P.nos.length;
      const line = (t, v) => `<div><dt>${t}</dt><dd class="num">${v}</dd></div>`;
      const body = P.mode === 'single'
        ? line(many > 1 ? 'Сумма каждой' : 'Сумма', `${money(P.stake, P.acc)} ${P.acc}`) + (many > 1 ? line('Списано всего', `${money(P.stake * many, P.acc)} ${P.acc}`) : line('Коэффициент', k2(k)))
          + line(many > 1 ? 'Выигрыш, если сыграют все' : 'Возможный выигрыш', `${money(P.legs.reduce((a, l) => a + l.k * P.stake, 0), P.acc)} <small>${P.acc}</small>`)
        : line(P.boost ? 'Экспресс дня' : 'Экспресс', `${P.legs.length} ${plural(P.legs.length, 'исход', 'исхода', 'исходов')}`) + line('Сумма', `${money(P.stake, P.acc)} ${P.acc}`) + line('Коэффициент', k2(k)) + line('Возможный выигрыш', `${money(P.stake * k, P.acc)} <small>${P.acc}</small>`);
      el.innerHTML = head('Купон', 0, false) + `<div class="slip-scroll"><div class="done" role="status">
        <p class="done-h">${I('check', 'ic ok')}<b>${many > 1 ? `Принято: ${many} ${plural(many, 'ставка', 'ставки', 'ставок')}` : 'Ставка принята'}</b></p>
        <p class="done-no">${many > 1 ? 'Билеты' : 'Билет'} <b class="num">№&nbsp;${many > 1 ? P.nos[0] + '–' + P.nos[many - 1].slice(-2) : P.nos[0]}</b></p>
        <dl class="done-d">${body}</dl>
        <ul class="legs legs--done">${P.legs.map((l) => legHtml(l, false)).join('')}</ul>
      </div></div>
      <div class="slip-foot slip-foot--done">
        <a class="btn btn--line" href="../v5/bets.html">В Мои ставки</a>
        <button class="btn btn--ink" type="button" data-new>Новая ставка</button>
      </div>`;
      return;
    }

    if (!n) {
      el.innerHTML = head('Купон', 0, false) + `<div class="slip-scroll"><p class="empty">Нажми на коэффициент, и&nbsp;исход появится здесь</p>${xday()}</div>`;
      return;
    }

    const c = calc();
    const modeHtml = n > 1 ? `<fieldset class="mode"><legend class="sr">Как ставить</legend>
      ${[['express', 'Экспресс'], ['single', 'Одиночные']].map(([v, t]) => `<label class="opt"><input type="radio" name="mode" value="${v}" ${S.mode === v ? 'checked' : ''}><span>${t}</span></label>`).join('')}
      <p class="opt-h">${S.mode === 'express' ? 'Выиграет, если сыграют все исходы' : 'Каждый исход считается своей ставкой'}</p>
    </fieldset>` : '';
    const guest = !C.user();
    const acc = guest ? '' : ['DEMO', 'USDT'].map((a) => `<button type="button" class="acc-o" data-acc="${a}" aria-pressed="${a === cur}" aria-label="Счёт ${a}, на нём ${money(bal(a), a)}">${a}</button>`).join('');
    const stakeL = S.mode === 'single' && n > 1 ? 'Сумма каждой ставки' : 'Сумма';
    const winL = S.mode === 'single' && n > 1 ? 'Если сыграют все' : 'Возможный выигрыш';

    el.innerHTML = head('Купон', n, true) + `<div class="slip-scroll">
      <ul class="legs">${S.legs.map((l) => legHtml(l, true)).join('')}</ul>
      <div class="slip-in">
        ${xdNote()}
        ${modeHtml}
        <div class="fld"><div class="fld-h"><label class="fld-l" for="stake">${stakeL}</label>${guest ? '' : `<div class="acc-s" role="group" aria-label="Счёт">${acc}</div>`}</div>
          <div class="stake"><input id="stake" class="num" inputmode="decimal" value="${S.stake[cur] ? money(S.stake[cur], cur) : ''}" autocomplete="off" aria-describedby="stake-h"><span>${cur}</span></div>
          <p class="stake-h" id="stake-h" role="status">${lim(cur)}</p>
          <div class="quick">${A.quick.map((q) => `<button type="button" data-q="${q}" aria-pressed="${q === S.stake[cur]}" class="num">${money(q, cur)}</button>`).join('')}</div>
        </div>
        <div class="fld"><label class="sr" for="pol">Если коэффициент изменится</label>
          <select id="pol" class="pol">${POLS.map(([k, t]) => `<option value="${k}"${policy() === k ? ' selected' : ''}>${t}</option>`).join('')}</select>
        </div>
      </div>
    </div>
    <div class="slip-foot">
      ${c.k && n > 1 ? `<div class="win win--k"><span>Общий коэффициент${isXd() && XP ? ` <em class="xd-b num">+${XP}%</em>` : ''}</span><b class="num">${k2(c.k)}</b></div>` : ''}
      <div class="win"><span>${winL}</span><b class="num" data-win></b></div>
      <div data-cta></div>
    </div>` + MOUTH;
    paintSum();
  }

  /* плашка над режимом: собран экспресс дня — что даёт и чем ограничен; состав сломали — что пропало и как вернуть */
  function xdNote() {
    if (isXd()) { S.xdWas = true; return `<p class="xd-n"><span><b>${XP ? `Экспресс дня: +${XP}% к&nbsp;выигрышу` : 'Это экспресс дня'}</b>${XP ? 'Состав менять нельзя' : 'Готовый купон'}${XCAP[S.acc] ? `, ставка до&nbsp;${money(XCAP[S.acc], S.acc)} ${S.acc}` : ''}</span></p>`; }
    if (XP && S.xdWas && S.legs.length) return `<p class="xd-n"><span><b>Надбавка +${XP}% пропала</b>${S.mode !== 'express' ? 'Она только для ставки экспрессом' : 'Купон уже не совпадает с экспрессом дня. Чтобы вернуть, собери его заново'}</span></p>`;
    return '';
  }

  /* всё, что зависит от суммы: обновляется при вводе без перерисовки поля */
  function paintSum() {
    const box = $('[data-cta]'); if (!box) return;
    const c = calc(), cur = S.acc, n = S.legs.length, err = stakeError(), hint = $('#stake-h');
    $('[data-win]').innerHTML = err ? `0 <small>${cur}</small>` : `${money(c.win, cur)} <small>${cur}</small>`;
    hint.textContent = err && S.stake[cur] ? err : lim(cur); hint.classList.toggle('is-err', !!err && !!S.stake[cur]);
    $('.stake').classList.toggle('is-err', !!err && !!S.stake[cur]);
    $$('[data-q]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.q === S.stake[cur]));
    const many = S.mode === 'single' && n > 1;
    if (!C.user()) { box.innerHTML ='<a class="cta" href="../v5/login.html"><span>Войти и поставить</span></a>'; return; }
    box.innerHTML = changed() ? '<button class="cta" type="button" data-accept><span>Принять новый коэффициент</span></button>'
      : err ? (/^Не хватает/.test(err) && cur === 'USDT' ? '<a class="cta" href="../v5/wallet.html"><span>Пополнить счёт</span></a>' : `<button class="cta" type="button" disabled><span>${err}</span></button>`)
      : `<button class="cta" type="button" data-place><span>${many ? 'Поставить ' + n + ' ' + plural(n, 'ставку', 'ставки', 'ставок') : 'Поставить'}</span><span class="cta-sum num">${money(c.cost, cur)} ${cur}</span></button>`;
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

  function renderAll() { renderTabs(); renderLine(); renderSlip(); renderBar(); }

  /* ---------- шторка: пока открыта, страница под ней заблокирована ---------- */
  const narrow = matchMedia('(max-width:1100px)');
  const UNDER = ['.top', '.side', '.mid', '.foot', '#mnav', '#mbar'];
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
  const KEYS = ['tour', 'pick', 'side', 'mk', 'open', 'q', 'acc', 'game', 'rm'];
  function keep(fn) {
    const el = document.activeElement, box = el && el.closest('#motd, #line, #slip, #gtabs, #tours');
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
    if (t.closest('[data-xd]')) {
      S.placed = null; S.fresh = {};
      S.legs = xpicks().map((p) => makeLeg(p.id, p.side, 'win'));   // готовый купон: ровно его состав, иначе надбавки не будет
      S.mode = 'express';
      renderLine(); renderSlip(); renderBar();
      if (narrow.matches) sheet(true); else { const sl = $('#slip'); if (sl) sl.focus({ preventScroll: true }); }
      return;
    }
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
    const o = t.closest('[data-open]') || (t.closest('[data-row]') && !t.closest('button,a') ? t.closest('[data-row]') : null);
    if (o) {
      const id = o.dataset.open || o.dataset.row;
      S.open = S.open === id ? '' : id;
      keep(renderLine);
      return;
    }
    const tr = t.closest('[data-tour]');
    if (tr) {
      const T = D.GAMES[S.game].tours[+tr.dataset.tour - 1];
      S.tour = T ? T.name : ''; S.open = '';
      keep(() => { renderTabs(); renderLine(); });
      return;
    }
    const g = t.closest('button.gtab');
    if (g) {
      S.game = g.dataset.game; S.fresh = {}; S.open = ''; S.tour = '';
      document.documentElement.dataset.game = S.game;
      const url = new URL(location.href); url.searchParams.set('game', S.game); history.replaceState(null, '', url);
      keep(() => { renderTabs(); renderLine(); });
      document.dispatchEvent(new CustomEvent('tilt:game', { detail: { game: S.game } }));
      const md = $('#motd'); md.classList.remove('is-swap'); void md.offsetWidth; md.classList.add('is-swap');
      return;
    }
    if (t.closest('[data-rm]')) { const id = t.closest('[data-rm]').dataset.rm; S.legs = S.legs.filter((l) => l.id !== id); renderLine(); renderSlip(); renderBar(); if (!S.legs.length) sheet(false); return; }
    if (t.closest('[data-clear]')) { S.legs = []; S.xdWas = false; renderLine(); renderSlip(); renderBar(); sheet(false); return; }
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
    if (S.busy || !C.user() || !S.legs.length || changed() || stakeError()) { renderSlip(); return; }
    const c = calc(), acc = S.acc, stake = S.stake[acc], mode = S.legs.length > 1 ? S.mode : 'single', boost = isXd() ? XB : 0;
    const groups = mode === 'express' ? [S.legs] : S.legs.map((l) => [l]);
    const nos = groups.map((legs) => {
      const no = C.nextNo ? C.nextNo() : String(482191 + C.bets().length);
      C.addBet({ no, time: D.NOW, cur: acc, amount: stake, ...(boost ? { xd: 1, boost } : {}), legs: legs.map((l) => ({ m: l.id, side: l.side === 'a' ? 0 : 1, mk: l.mk, odds: l.k, t: l.t })) });
      return no;
    });
    const from = bal(acc), to = from - c.cost, legs = S.legs.slice();
    S.placed = { nos, legs, mode, stake, acc, boost };
    S.legs = []; S.xdWas = false;
    renderLine(); renderBar();
    const done = () => { S.busy = false; renderSlip(); const h = $('.slip-foot .btn--ink'); if (h && document.activeElement === document.body) h.focus({ preventScroll: true }); };
    if (!window.TiltFX) { C.setAccBalance(to); done(); return; }
    /* деньги и чек уже записаны; купон стоит на месте, пока из прорези выходит билет, потом покажет итог */
    C.setAccBalance(to, true); S.busy = true;
    const slip = $('#slip'), foot = $('[data-cta] .cta');
    if (!narrow.matches && slip.getBoundingClientRect().bottom > innerHeight) $('.body').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
    TiltFX.betPlaced({
      slipEl: slip, buttonEl: foot, balanceEl: $('[data-balance]'), from, to, currency: acc, format: (v) => C.fmtAcc(v, acc),
      ticket: { no: nos[0], amount: c.cost, payout: c.win, odds: c.k || legs.map((l) => l.k),
        legs: legs.map((l) => { const mt = MATCH[l.id]; return { match: `${tn(mt.a)} vs ${tn(mt.b)}`, pick: l.t, odds: l.k, game: mt.game, gameName: D.GAMES[mt.game].name, mark: gmark(mt.game), ev: mt.tour, when: `${DAY[mt.day]} в ${mt.time}` }; }) },
    }).then(() => { if (S.busy) done(); });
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
    if (S.busy) return;
    const G = D.GAMES[S.game];
    const pool = [G.motd.match, ...G.tours.flatMap((t) => t.matches)].map((m) => MATCH[m.id]).filter((m) => !m.closed);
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
    $$('[data-xk]').forEach((n) => { n.textContent = xk(); });
    $$(`[data-xl="${mt.id}"]`).forEach((n) => { n.textContent = k2(Math.min(mt.k1, mt.k2)); });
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

  /* ../v5/core.js считает своей только папку v6 и пишет ссылки без пути. Правим их здесь, файл общий */
  const fixLinks = () => $$('.top a, #mnav a').forEach((a) => { const h = a.getAttribute('href') || '';
    if (/^(bets|wallet|profile|login|rating)\.html/.test(h)) a.setAttribute('href', '../v5/' + h); else if (h === '../v6/index.html') a.setAttribute('href', 'index.html'); });
  new MutationObserver(fixLinks).observe(document.body, { subtree: true, childList: true });
  fixLinks();

  // иконки из разметки
  $$('[data-ic]').forEach((s) => { s.outerHTML = I(s.dataset.ic); });
  renderAll(); paintSound();
  if (Q.get('sheet') === '1') {
    if (S.legs.length || S.placed) sheet(true);
    const url = new URL(location.href); url.searchParams.delete('sheet'); history.replaceState(null, '', url);   // при обновлении страницы шторка не выскакивает снова
  }
  window.TILT_V6 = S;
})();
