/* TILT v5: «Мои ставки». Каждая ставка — чек, как из терминала купона: у каждого исхода чип игры, итог в тёмном блоке, штамп только у «Выиграла» и «Возврат».
   Данные-заглушки ниже + прогнозы, сделанные на главной в этом браузере (core.js, localStorage).
   Статусы по docs/SPEC.md: ждёт / выиграла / проиграла / возврат. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const C = window.TILT_CORE, I = C.I, esc = C.esc, money = C.money;

  /* матчи главной берём из ../v6/data.js, сыгранные (r…) ниже: те же, что в «Результатах» главной. st: live | soon | done | void */
  const D = window.TILT_DATA;
  for (const k in D.T) if (!C.TEAMS[k]) C.TEAMS[k] = [D.T[k][0], D.T[k][1], D.T[k][0], D.T[k][2]];
  const MT = {
    r1: { g: 'cs2', ev: 'IEM Katowice 2027', a: 'vitality', b: 'furia', st: 'done', sc: '2:0', win: 0 },
    r2: { g: 'dota', ev: 'DreamLeague S27', a: 'spirit', b: 'aurora', st: 'done', sc: '2:0', win: 0 },
    r3: { g: 'lol', ev: 'LEC Winter 2027', a: 'g2', b: 'navi', st: 'done', sc: '1:0', win: 0 },
    r4: { g: 'cs2', ev: 'IEM Katowice 2027', a: 'faze', b: 'liquid', st: 'done', sc: '2:1', win: 0 },
    r5: { g: 'lol', ev: 'LCK Cup 2027', a: 't1', b: 'geng', st: 'done', sc: '2:1', win: 0 },
    r6: { g: 'dota', ev: 'DreamLeague S27', a: 'falcons', b: 'liquid', st: 'done', sc: '2:1', win: 0 },
    r7: { g: 'cs2', ev: 'BLAST Bounty 2027', a: 'mouz', b: 'falcons', st: 'void', note: 'матч отменён' },
    r8: { g: 'cs2', ev: 'BLAST Bounty 2027', a: 'g2', b: 'navi', st: 'done', sc: '0:2', win: 1 },
    r9: { g: 'dota', ev: 'PGL Wallachia S6', a: 'navi', b: 'mouz', st: 'done', sc: '1:2', win: 1 },
    r10: { g: 'lol', ev: 'LCK Cup 2027', a: 'geng', b: 't1', st: 'done', sc: '2:0', win: 0 },
    r11: { g: 'lol', ev: 'CBLOL 2027', a: 'liquid', b: 'furia', st: 'done', sc: '0:2', win: 1 },
  };
  for (const g in D.GAMES) {
    const G = D.GAMES[g], soon = (mt, ev) => { MT[mt.id] = { g, ev, a: mt.a, b: mt.b, st: 'soon', time: mt.time, day: D.DAY(mt.day) }; };
    soon(G.motd.match, G.motd.tour);
    G.tours.forEach((t) => t.matches.forEach((mt) => soon(mt, t.name)));
    G.live.forEach((l) => { MT[l.id] = { g, ev: l.tour, a: l.a, b: l.b, st: 'live', sc: l.sc, part: l.part }; });
  }

  /* заглушка: d — сколько дней назад; leg [матч, сторона 0|1, кф] */
  const SEED = [
    { no: '482190', d: 0, time: '17:32', amount: 1000, legs: [['cl1', 0, 1.54]] },
    { no: '482177', d: 0, time: '16:05', amount: 500, legs: [['dl1', 0, 1.83], ['c3', 0, 1.47]] },
    { no: '482150', d: 0, time: '11:48', amount: 500, legs: [['d2', 0, 1.66]] },
    { no: '482101', d: 1, time: '20:20', amount: 2000, legs: [['r1', 0, 1.42]] },
    { no: '482088', d: 1, time: '17:40', amount: 2000, legs: [['r2', 0, 1.56]] },
    { no: '482070', d: 1, time: '16:10', amount: 500, legs: [['r3', 0, 1.62]] },
    { no: '481930', d: 1, time: '12:12', amount: 500, legs: [['r4', 0, 1.70], ['r5', 0, 1.45], ['r6', 0, 1.95]] },
    { no: '481877', d: 1, time: '10:03', amount: 1000, legs: [['r7', 1, 1.62]] },
    { no: '481655', d: 2, time: '19:30', amount: 700, legs: [['r10', 0, 1.52], ['r9', 0, 1.78]] },
    { no: '481610', d: 2, time: '15:15', amount: 1500, legs: [['r8', 0, 1.74]] },
    { no: '481598', d: 2, time: '11:20', amount: 475, legs: [['r11', 0, 2.05]] },
    { no: '481544', d: 2, time: '10:05', amount: 7.5, cur: 'USDT', legs: [['r8', 0, 1.74]] },
  ];

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const DAY = 864e5;
  const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

  /* исход события и статус ставки */
  function legState(L) {
    const m = MT[L.m];
    const own = !L.t || /^Победа [^:,]+$/.test(L.t);   // ставка на победу в матче, а не на карту или тотал
    if (!m) return { st: 'wait', mid: { big: 'Ждёт', txt: true, small: 'расчёта' } };
    if (m.st === 'live') return { st: 'live', mid: { big: m.sc, small: m.part, live: true } };
    if (m.st === 'soon') return { st: 'wait', mid: { big: m.time, small: m.day } };
    if (m.st === 'void') return { st: 'void', mid: { big: 'Отменён', txt: true, small: 'матч' }, result: 'возвращён' };
    const ok = m.win === L.side;
    return { st: ok ? 'won' : 'lost', mid: { big: m.sc, small: 'итог' }, win: own ? 'ab'[m.win] : '', result: ok ? 'сыграл' : 'не сыграл' };
  }
  function build(raw, own) {
    const legs = raw.legs.map((l) => (Array.isArray(l) ? { m: l[0], side: l[1], odds: l[2] } : { m: l.m, side: l.side, odds: l.odds, t: l.t }))
      .filter((l) => MT[l.m]).map((l) => ({ ...l, ...legState(l) }));
    if (!legs.length) return null;
    /* надбавка старых ставок, пока в билете нет возвратов */
    const boost = raw.boost && !legs.some((l) => l.st === 'void') ? +raw.boost : 1;
    const base = +legs.reduce((a, l) => a * (l.st === 'void' ? 1 : l.odds), 1).toFixed(2);   // как в купоне: сначала кэф до сотых, потом надбавка
    const odds = boost > 1 ? +(base * boost).toFixed(2) : base;
    let st = 'wait';
    if (legs.some((l) => l.st === 'lost')) st = 'lost';
    else if (legs.every((l) => l.st === 'void')) st = 'void';
    else if (legs.every((l) => l.st === 'won' || l.st === 'void')) st = 'won';
    const at = own && raw.at ? new Date(C.demoTime(raw.at)) : null, day = own ? (at ? new Date(at).setHours(0, 0, 0, 0) : today.getTime()) : today.getTime() - raw.d * DAY;
    const cur = raw.cur === 'USDT' ? 'USDT' : 'DEMO', R = cur === 'USDT' ? (x) => Math.round(x * 100) / 100 : Math.round;
    const time = at ? `${at.getHours()}:${String(at.getMinutes()).padStart(2, '0')}` : raw.time;
    const [hh, mm] = time.split(':');
    return { no: raw.no, day, time, ts: at ? +at : day + (hh * 60 + +mm) * 6e4, fresh: own && (!at || Date.now() - raw.at < 5 * 6e4), amount: raw.amount, cur, legs, odds, st, own: !!own, xd: boost > 1 ? Math.round((boost - 1) * 100) : 0,
      games: [...new Set(legs.map((l) => MT[l.m].g))],
      pay: st === 'won' ? R(raw.amount * odds) : st === 'void' ? raw.amount : st === 'wait' ? R(raw.amount * odds) : 0 };
  }
  /* bets.html?many=1 — посмотреть страницу, когда ставок много */
  if (new URLSearchParams(location.search).get('many')) { const done = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8', 'r9', 'r10', 'r11'];
    for (let i = 0; i < 40; i++) { const n = i % 4 === 3 ? 2 + (i % 6) : 1; SEED.push({ no: String(481540 - i * 7), d: 3 + (i >> 2), time: `${10 + (i * 5) % 12}:${10 + (i * 7) % 49}`, amount: [500, 1000, 250, 2000][i % 4], legs: Array.from({ length: n }, (_, k) => [done[(i * 3 + k) % 11], (i + k) % 3 ? 0 : 1, +(1.3 + ((i * 7 + k * 5) % 15) / 10).toFixed(2)]) }); } }
  const ALL = [...C.bets().map((b) => build(b, true)), ...(C.isDemo() ? SEED.map((b) => build(b)) : [])].filter(Boolean);
  C.betTitle = (b) => { const l = b.legs[0], m = MT[l.m]; return b.legs.length > 1 ? `Экспресс из ${b.legs.length}` : `${C.tshort(m.a)} vs ${C.tshort(m.b)}`; };
  C.myBets = ALL;                          // профиль и рейтинг считают по этим же ставкам
  if (!$('#mb-list')) return;

  /* ---------- шапка полосы: игрок или гость ---------- */
  function acct() {
    const u = C.user(), box = $('[data-acct-box]');
    if (u) {
      box.innerHTML = '';   // логин и вход в профиль уже есть в шапке
    } else {
      box.innerHTML = `<p class="mb-guest">Войди, чтобы видеть свои ставки</p>
        <a class="mb-in" href="login.html">${I('log-in')}<span>Войти</span></a>`;
    }
  }

  /* ---------- сводка ---------- */
  function stats() {
    const cur = C.account(), MINE = ALL.filter((b) => b.cur === cur), M = (v) => C.fmtAcc(v, cur);
    const wait = MINE.filter((b) => b.st === 'wait'), done = MINE.filter((b) => b.st === 'won' || b.st === 'lost');
    const won = done.filter((b) => b.st === 'won');
    const net = done.reduce((a, b) => a + (b.st === 'won' ? b.pay - b.amount : -b.amount), 0);
    const coin = C.coin(cur, 22).replace('class="coin"', 'class="coin coin--sum"');
    const sign = net > 0 ? '+' : net < 0 ? '−' : '';
    const squares = done.map((b) => `<i class="${b.st === 'won' ? 'w' : ''}"></i>`).join('');
    $('#mb-stats').innerHTML = `
      <div class="ms"><dt>В игре</dt><dd><b>${coin}${M(wait.reduce((a, b) => a + b.amount, 0))} ${cur}</b><span>${wait.length ? `${wait.length} ${C.plural(wait.length, 'ставка', 'ставки', 'ставок')}, можно выиграть ${M(wait.reduce((a, b) => a + b.pay, 0))} ${cur}` : 'ставок в игре нет'}</span></dd></div>
      <div class="ms"><dt>Итог</dt><dd>${done.length ? `<b class="${net > 0 ? 'ms-up' : ''}">${coin}${sign}${M(Math.abs(net))} ${cur}</b><span>по ${done.length} рассчитанным</span>` : '<span>появится, когда рассчитаем первую ставку</span>'}</dd></div>
      <div class="ms"><dt>Угадано</dt><dd>${done.length ? `<b>${won.length} из ${done.length}</b><span class="ms-sq" aria-hidden="true">${squares}</span>` : '<span>пока нечего считать</span>'}</dd></div>`;
  }

  /* ---------- фильтры ---------- */
  const F = { st: 'all', g: 'all' };
  const ST = [['all', 'Все'], ['wait', 'В игре'], ['won', 'Выигрыши'], ['lost', 'Проигрыши'], ['void', 'Возвраты']];
  const GM = [['all', 'Все игры'], ['cs2', 'CS2'], ['dota', 'Dota 2'], ['lol', 'LoL']];
  const mine = () => ALL.filter((b) => b.cur === C.account());
  const byGame = (b) => F.g === 'all' || b.games.includes(F.g);
  function bar() {
    $('#f-st').innerHTML = ST.map(([k, t]) => { const n = mine().filter((b) => byGame(b) && (k === 'all' || b.st === k)).length;
      return `<button data-st="${k}" aria-pressed="${F.st === k}">${t} <span class="n">${n}</span></button>`; }).join('');
    $('#f-game').innerHTML = GM.map(([k, t]) => `<button data-g="${k}" aria-pressed="${F.g === k}">${k === 'all' ? '' : C.gmark(k)}${t}</button>`).join('');
  }
  document.addEventListener('click', (e) => {
    const s = e.target.closest('[data-st]'), g = e.target.closest('[data-g]');
    if (s) { F.st = s.dataset.st; bar(); list(); }
    if (g) { F.g = g.dataset.g; bar(); list(); }
  });

  /* ---------- билет ставки: слева на что поставил, справа деньги ----------
     Порядок чтения: матч → мой выбор → когда → сумма, коэффициент, выигрыш. Номер и время ставки мелко внизу корешка. */
  const STAMP = { wait: 'В игре', won: 'Выиграла', lost: 'Не сыграла', void: 'Возврат' };
  /* страница матча есть у открытых, идущих и тех сыгранных, что лежат в «Результатах» главной */
  function matchPage(id) {
    const m = MT[id]; if (!m) return '';
    if (!/^r\d/.test(id)) return `match.html?id=${id}`;
    const i = D.GAMES[m.g].results.findIndex((r) => r[1] === m.a && r[4] === m.b);
    return i < 0 ? '' : `match.html?id=${m.g[0]}r${i + 1}`;
  }
  const TC = window.TILT_TEAMS || {}, mlogo = (k, s) => `<i class="logo" style="--l:url(${C.ROOT}logos/${k}.png);--c:${(TC[k] || ['#15120F'])[0]};--z:${s}px" aria-hidden="true"></i>`;
  function ticket(b) {   // тот же билет, что печатается в купоне (ticket.js)
    const M = (v) => C.fmtAcc(v, b.cur), [rl, rv] = b.st === 'won' ? ['Выплата', b.pay] : b.st === 'lost' ? ['Выплата', 0] : b.st === 'void' ? ['Вернули на счёт', b.pay] : ['Возможный выигрыш', b.pay];
    return `<article class="bt-wrap bt-wrap--${b.st}" aria-label="Ставка № ${b.no}, ${STAMP[b.st].toLowerCase()}">${TILT_TICKET.html({
      title: b.legs.length > 1 ? `Экспресс из ${b.legs.length}` : 'Одиночная ставка', fold: true, no: b.no, when: b.fresh ? 'только что' : `${dayShort(b.day)} в ${b.time}`, st: b.st,
      legs: b.legs.map((l) => { const m = MT[l.m]; return { game: m.g, a: m.a, b: m.b, side: /^(Больше|Меньше)/.test(l.t || '') ? '' : l.side ? 'b' : 'a', pick: l.t ? esc(l.t) : 'Победа ' + esc(C.tshort(l.side ? m.b : m.a)), k: l.odds, ev: esc(m.ev), mid: l.mid, win: l.win, result: l.result, st: l.st, href: matchPage(l.m) }; }),
      stake: M(b.amount), k: b.odds.toFixed(2).replace(/\B(?=(\d{3})+\.)/g, '\u00A0'), kL: b.xd ? `Коэф. с +${b.xd}%` : '', winL: rl, win: M(rv), cur: b.cur, stamp: STAMP[b.st] }, { logo: mlogo, tn: C.tshort })}</article>`;
  }

  /* ---------- список по дням ---------- */
  function dayName(t) {
    const d = new Date(t), diff = Math.round((today.getTime() - t) / DAY);
    const date = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
    return diff === 0 ? `Сегодня, ${date}` : diff === 1 ? `Вчера, ${date}` : date;
  }
  /* в блоке «В игре» дня в заголовке нет, поэтому он стоит в самом чеке */
  function dayShort(t) {
    const n = dayName(t); return /,/.test(n) ? n.split(',')[0].toLowerCase() : n;
  }
  /* сколько билетов показать сразу и сколько добавлять */
  const STEP = 12, LEFT = {}, OPEN = 3;   // на телефоне первые три активные билетом, остальные строкой
  const ROW = { wait: 'выигрыш', won: 'выплата', lost: 'не сыграла', void: 'возврат' }, GC = { cs2: '#FF7A2A', dota: '#F0444B', lol: '#9C7FF0' };
  function cell(b, fold) {
    if (!fold) return `<div class="mb-c"><div>${ticket(b)}</div></div>`;
    const l = b.legs[0], m = MT[l.m], many = b.legs.length > 1, tm = (x) => C.tshort(x.side ? MT[x.m].b : MT[x.m].a);
    return `<div class="mb-c is-fold"><div><button class="mb-r mb-r--${b.st}" type="button" aria-expanded="false"${many ? '' : ` style="--g:${GC[m.g]}"`}><i>${many ? `<b class="num">${b.legs.length}</b>` : C.gmark(m.g)}</i>
      <span><b>${many ? `Экспресс из ${b.legs.length}` : l.t ? esc(l.t) : 'Победа ' + esc(tm(l))}</b><small>${many ? b.legs.map(tm).join(', ') : `${C.tshort(m.a)} vs ${C.tshort(m.b)}${[l.mid.big, l.mid.small].filter(Boolean).map((x) => ', ' + x.toLowerCase()).join('')}`}</small></span>
      <span class="mb-rs"><b class="num">${C.fmtAcc(b.pay, b.cur)}</b><small>${ROW[b.st]}</small></span><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>${ticket(b)}</div></div>`;
  }
  function block(key, title, items, open = 0) {
    LEFT[key] = items.slice(STEP);
    return `<section class="mb-day" aria-label="${title}"><h2 class="mb-day-h">${title}<span>${items.length} ${C.plural(items.length, 'ставка', 'ставки', 'ставок')}</span></h2><div class="mb-grid">${items.slice(0, STEP).map((b, i) => cell(b, i >= open)).join('')}</div>
      ${LEFT[key].length ? `<div class="mb-next"><button type="button" data-next="${key}">Показать ещё ${Math.min(STEP, LEFT[key].length)}</button></div>` : ''}</section>`;
  }
  /* билеты разной высоты встают без дыр и по порядку слева направо: высота билета → сколько строк сетки он занимает */
  const phone = matchMedia('(max-width:700px)');
  function masonry() {
    document.querySelectorAll('.mb-grid').forEach((g) => { const c = [...g.children], h = c.map((x) => x.firstElementChild.offsetHeight + 5); c.forEach((x, i) => { x.style.gridRowEnd = 'span ' + Math.ceil((h[i] + (phone.matches && x.matches('.is-fold:not(.is-open)') ? 4 : 28)) / 4); }); g.classList.add('is-set'); });
  }
  addEventListener('resize', masonry); if (document.fonts) document.fonts.ready.then(masonry);
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-bt-more]')) setTimeout(masonry);
    const f = e.target.closest('.mb-r'); if (f) { f.setAttribute('aria-expanded', f.closest('.mb-c').classList.toggle('is-open')); masonry(); return; }
    const b = e.target.closest('[data-next]'); if (!b) return;
    const k = b.dataset.next, L = LEFT[k]; b.closest('.mb-day').querySelector('.mb-grid').insertAdjacentHTML('beforeend', L.slice(0, STEP).map((x) => cell(x, true)).join('')); LEFT[k] = L.slice(STEP); masonry();
    if (LEFT[k].length) b.textContent = `Показать ещё ${Math.min(STEP, LEFT[k].length)}`; else b.parentElement.remove();
  });
  function list() {
    const rows = mine().filter((b) => byGame(b) && (F.st === 'all' || b.st === F.st));
    if (!rows.length) {
      const t = { wait: 'Сейчас ничего не ждёт расчёта', won: 'Выигрышей пока нет', lost: 'Проигрышей нет', void: 'Возвратов не было', all: `Ставок со счёта ${C.account()} пока нет` }[F.st];
      $('#mb-list').innerHTML = `<div class="mb-empty"><p><b>${t}${F.g !== 'all' ? ` в ${C.GAME[F.g]}` : ''}.</b> Нажми на коэффициент в линии, и билет появится здесь</p><a class="auth-go" href="${C.HOME}"><span>К матчам</span></a></div>`;
      return;
    }
    const live = rows.filter((b) => b.st === 'wait'), done = rows.filter((b) => b.st !== 'wait');
    $('#mb-list').innerHTML = (live.length ? block('w', 'В игре', live, OPEN) : '') + (done.length ? block('d', 'Рассчитаны', done) : '');
    masonry();
  }

  acct(); stats(); bar(); list();
  document.addEventListener('tilt:account', () => { stats(); bar(); list(); });
})();
