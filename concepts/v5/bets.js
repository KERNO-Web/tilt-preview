/* TILT v5: «Мои ставки». Каждая ставка — чек, как из терминала купона: события своей краской игры, итог в тёмном блоке, штамп статуса.
   Данные-заглушки ниже + прогнозы, сделанные на главной в этом браузере (core.js, localStorage).
   Статусы по docs/SPEC.md: ждёт / выиграла / проиграла / возврат. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const C = window.TILT_CORE, I = C.I, esc = C.esc, money = C.money;

  /* матчи: id главной (m1…m14 — те же, что в app.js) и прошлые (x…). st: live | soon | done | void */
  const MT = {
    m1: { g: 'cs2', ev: 'IEM Chengdu 2026', stage: 'полуфинал', a: 'spirit', b: 'mouz', st: 'live', sc: '1:0', part: 'карта 2' },
    m4: { g: 'cs2', ev: 'ESL Challenger Doha', stage: 'группа A', a: 'furia', b: 'falcons', st: 'live', sc: '0:0', part: 'карта 1' },
    m2: { g: 'dota', ev: 'DreamLeague S27', stage: 'группа B', a: 'liquid', b: 'aurora', st: 'live', sc: '1:0', part: 'игра 2' },
    m3: { g: 'lol', ev: 'KeSPA Cup 2026', stage: 'финал', a: 't1', b: 'geng', st: 'live', sc: '1:1', part: 'игра 3' },
    m6: { g: 'dota', ev: 'DreamLeague S27', stage: 'группа B', a: 'spirit', b: 'tundra', st: 'soon', when: 'сегодня в 20:15' },
    m5: { g: 'cs2', ev: 'PGL Masters Bucharest 2026', stage: 'полуфинал', a: 'navi', b: 'vitality', st: 'soon', when: 'сегодня в 21:00' },
    m7: { g: 'dota', ev: 'DreamLeague S27', stage: 'группа A', a: 'betboom', b: 'falcons', st: 'soon', when: 'сегодня в 22:45' },
    m8: { g: 'cs2', ev: 'PGL Masters Bucharest 2026', stage: 'полуфинал', a: 'g2', b: 'faze', st: 'soon', when: 'сегодня в 23:30' },
    m10: { g: 'lol', ev: 'KeSPA Cup 2026', stage: 'матч за 3 место', a: 'hle', b: 'kt', st: 'soon', when: 'завтра в 12:00' },
    m9: { g: 'cs2', ev: 'IEM Chengdu 2026', stage: 'финал', a: 'astralis', b: 'mongolz', st: 'soon', when: 'завтра в 14:00' },
    m11: { g: 'cs2', ev: 'IEM Chengdu 2026', stage: 'четвертьфинал', a: 'vitality', b: 'faze', st: 'done', sc: '2:0', win: 0 },
    m12: { g: 'dota', ev: 'DreamLeague S27', stage: 'группа A', a: 'aurora', b: 'spirit', st: 'done', sc: '2:1', win: 0 },
    m13: { g: 'lol', ev: 'KeSPA Cup 2026', stage: 'полуфинал', a: 'geng', b: 'hle', st: 'done', sc: '3:1', win: 0 },
    m14: { g: 'cs2', ev: 'ESL Challenger Doha', stage: 'группа A', a: 'mouz', b: 'g2', st: 'done', sc: '1:2', win: 1 },
    x1: { g: 'cs2', ev: 'BLAST Premier Fall', stage: 'плей-офф', a: 'navi', b: 'g2', st: 'done', sc: '2:1', win: 0 },
    x2: { g: 'lol', ev: 'KeSPA Cup 2026', stage: 'четвертьфинал', a: 't1', b: 'hle', st: 'done', sc: '3:0', win: 0 },
    x3: { g: 'cs2', ev: 'IEM Chengdu 2026', stage: 'группа B', a: 'vitality', b: 'mouz', st: 'done', sc: '2:0', win: 0 },
    x4: { g: 'dota', ev: 'DreamLeague S27', stage: 'группа A', a: 'tundra', b: 'betboom', st: 'done', sc: '0:2', win: 1 },
    x5: { g: 'cs2', ev: 'ESL Challenger Doha', stage: 'группа B', a: 'furia', b: 'falcons', st: 'void', note: 'матч отменён' },
    x6: { g: 'lol', ev: 'KeSPA Cup 2026', stage: 'группа', a: 'geng', b: 'kt', st: 'done', sc: '2:0', win: 0 },
    x7: { g: 'dota', ev: 'DreamLeague S27', stage: 'группа B', a: 'spirit', b: 'liquid', st: 'done', sc: '0:2', win: 1 },
    x8: { g: 'cs2', ev: 'BLAST Premier Fall', stage: 'группа', a: 'faze', b: 'astralis', st: 'done', sc: '2:1', win: 0 },
  };

  /* заглушка: d — сколько дней назад; leg [матч, сторона 0|1, кф] */
  const SEED = [
    { no: '482190', d: 0, time: '14:32', amount: 1000, legs: [['m1', 0, 1.54]] },
    { no: '482177', d: 0, time: '13:05', amount: 500, legs: [['m2', 0, 1.83], ['m5', 0, 1.86]] },
    { no: '482150', d: 0, time: '11:48', amount: 500, legs: [['m6', 0, 1.65]] },
    { no: '482101', d: 0, time: '10:20', amount: 2000, legs: [['m11', 0, 1.38]] },
    { no: '482088', d: 0, time: '09:55', amount: 500, legs: [['m13', 1, 2.80]] },
    { no: '482070', d: 0, time: '09:40', amount: 500, legs: [['m14', 0, 2.40]] },
    { no: '481930', d: 1, time: '18:12', amount: 500, legs: [['x1', 0, 1.70], ['x2', 0, 1.45], ['x3', 0, 1.95]] },
    { no: '481902', d: 1, time: '16:40', amount: 500, legs: [['x4', 0, 1.90]] },
    { no: '481877', d: 1, time: '12:03', amount: 1000, legs: [['x5', 1, 1.62]] },
    { no: '481655', d: 2, time: '19:30', amount: 700, legs: [['x6', 0, 1.52], ['x7', 0, 1.78]] },
    { no: '481610', d: 2, time: '15:15', amount: 1500, legs: [['x8', 0, 1.74]] },
  ];

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const DAY = 864e5;
  const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

  /* исход события и статус ставки */
  function legState(L) {
    const m = MT[L.m];
    if (!m) return { st: 'wait', txt: '' };
    if (m.st === 'live') return { st: 'live', txt: `идёт, ${m.part}, ${m.sc}` };
    if (m.st === 'soon') return { st: 'wait', txt: m.when };
    if (m.st === 'void') return { st: 'void', txt: m.note };
    return { st: m.win === L.side ? 'won' : 'lost', txt: `итог ${m.sc}` };
  }
  function build(raw, own) {
    const legs = raw.legs.map((l) => (Array.isArray(l) ? { m: l[0], side: l[1], odds: l[2] } : { m: l.m, side: l.side, odds: l.odds }))
      .filter((l) => MT[l.m]).map((l) => ({ ...l, ...legState(l) }));
    if (!legs.length) return null;
    const odds = +legs.reduce((a, l) => a * (l.st === 'void' ? 1 : l.odds), 1).toFixed(2);
    let st = 'wait';
    if (legs.some((l) => l.st === 'lost')) st = 'lost';
    else if (legs.every((l) => l.st === 'void')) st = 'void';
    else if (legs.every((l) => l.st === 'won' || l.st === 'void')) st = 'won';
    const day = own ? today.getTime() : today.getTime() - raw.d * DAY;
    const cur = raw.cur === 'USDT' ? 'USDT' : 'DEMO', R = cur === 'USDT' ? (x) => Math.round(x * 100) / 100 : Math.round;
    return { no: raw.no, day, time: raw.time, amount: raw.amount, cur, legs, odds, st, own: !!own,
      games: [...new Set(legs.map((l) => MT[l.m].g))],
      pay: st === 'won' ? R(raw.amount * odds) : st === 'void' ? raw.amount : st === 'wait' ? R(raw.amount * odds) : 0 };
  }
  const ALL = [...C.bets().map((b) => build(b, true)), ...SEED.map((b) => build(b))].filter(Boolean);

  /* ---------- шапка полосы: игрок или гость ---------- */
  function acct() {
    const u = C.user(), box = $('[data-acct-box]');
    if (u) {
      const since = u.since ? new Date(u.since) : null;
      box.innerHTML = `<div class="mb-who">${I('user')}<span><b>${esc(u.login)}</b>${since ? `на TILT с ${since.getDate()} ${MONTHS[since.getMonth()]}` : 'игрок TILT'}</span></div>
        <button class="mb-out" type="button" data-out>${I('log-out')}<span>Выйти</span></button>`;
    } else {
      box.innerHTML = `<p class="mb-guest">Ты не вошёл: ниже демо-ставки этого браузера. Войди, чтобы они сохранились за тобой.</p>
        <a class="mb-in" href="login.html">${I('log-in')}<span>Войти или зарегистрироваться</span></a>`;
    }
  }
  document.addEventListener('click', (e) => { if (e.target.closest('[data-out]')) { C.signOut(); acct(); } });

  /* ---------- сводка ---------- */
  function stats() {
    const cur = C.account(), MINE = ALL.filter((b) => b.cur === cur), M = (v) => C.fmtAcc(v, cur);
    const wait = MINE.filter((b) => b.st === 'wait'), done = MINE.filter((b) => b.st === 'won' || b.st === 'lost');
    const won = done.filter((b) => b.st === 'won');
    const net = done.reduce((a, b) => a + (b.st === 'won' ? b.pay - b.amount : -b.amount), 0);
    const best = won.reduce((a, b) => (b.pay - b.amount > (a ? a.pay - a.amount : -1) ? b : a), null);
    const sign = net > 0 ? '+' : net < 0 ? '−' : '';
    const dotNum = (n) => M(n).replace(/[\s  ]/g, '<i class="th"></i>');
    const squares = done.map((b) => `<i class="${b.st === 'won' ? 'w' : ''}"></i>`).join('');
    $('#mb-stats').innerHTML = `
      <div class="ms ms--net"><dt>Итог за всё время</dt><dd><b class="ms-big" aria-label="${sign}${M(Math.abs(net))} ${cur}">${sign}${dotNum(Math.abs(net))}</b><span>${cur}</span></dd></div>
      <div class="ms"><dt>В игре</dt><dd><b>${M(wait.reduce((a, b) => a + b.amount, 0))}</b><span>${wait.length} ${C.plural(wait.length, 'ставка', 'ставки', 'ставок')}, возможный выигрыш ${M(wait.reduce((a, b) => a + b.pay, 0))}</span></dd></div>
      <div class="ms"><dt>Угадано</dt><dd><b>${won.length} из ${done.length}</b><span class="ms-sq" aria-hidden="true">${squares}</span></dd></div>
      <div class="ms"><dt>Лучший выигрыш</dt><dd>${best ? `<b>+${M(best.pay - best.amount)}</b><span>${best.legs.length > 1 ? `экспресс, кф ${best.odds.toFixed(2)}` : `${C.tshort(best.legs[0].side ? MT[best.legs[0].m].b : MT[best.legs[0].m].a)}, кф ${best.odds.toFixed(2)}`}</span>` : '<b>—</b><span>пока без выигрышей</span>'}</dd></div>`;
  }

  /* ---------- фильтры ---------- */
  const F = { st: 'all', g: 'all' };
  const ST = [['all', 'Все'], ['wait', 'В игре'], ['won', 'Выигрыши'], ['lost', 'Проигрыши'], ['void', 'Возвраты']];
  const GM = [['all', 'Все игры'], ['cs2', 'CS2'], ['dota', 'Dota 2'], ['lol', 'LoL']];
  const byGame = (b) => F.g === 'all' || b.games.includes(F.g);
  function bar() {
    $('#f-st').innerHTML = ST.map(([k, t]) => { const n = ALL.filter((b) => byGame(b) && (k === 'all' || b.st === k)).length;
      return `<button data-st="${k}" aria-pressed="${F.st === k}">${t} <span class="n">${n}</span></button>`; }).join('');
    $('#f-game').innerHTML = GM.map(([k, t]) => `<button data-g="${k}" aria-pressed="${F.g === k}">${k === 'all' ? '' : C.gmark(k)}${t}</button>`).join('');
  }
  document.addEventListener('click', (e) => {
    const s = e.target.closest('[data-st]'), g = e.target.closest('[data-g]');
    if (s) { F.st = s.dataset.st; bar(); list(); }
    if (g) { F.g = g.dataset.g; bar(); list(); }
  });

  /* ---------- чек ставки ---------- */
  const STAMP = { wait: 'Ждёт', won: 'Выиграла', lost: 'Проиграла', void: 'Возврат' };
  const LEGMARK = { won: ['check', 'событие сыграло'], lost: ['x', 'событие не сыграло'], void: ['rotate-ccw', 'возврат по событию'], live: ['radio', 'матч идёт'], wait: ['clock', 'матч не начался'] };
  function ticket(b) {
    const legs = b.legs.map((l, k) => {
      const m = MT[l.m], col = C.GCOL[m.g], pick = C.tname(l.side ? m.b : m.a);
      const [ic, lab] = LEGMARK[l.st];
      return `<li class="tk-leg tk-leg--${l.st}" style="--g:${col}">
        <div class="tk-g"><i class="tk-n">${k + 1}</i><b class="tk-chip">${C.gmark(m.g)}${C.GAME[m.g]}</b><span>${esc(m.ev)}, ${esc(m.stage)}</span></div>
        <div class="tk-m"><b>${C.tshort(m.a)} — ${C.tshort(m.b)}</b><span class="tk-when tk-when--${l.st}">${esc(l.txt)}</span></div>
        <div class="tk-p"><span>Победа ${esc(pick)}</span><b class="num">${l.odds.toFixed(2)}</b><i class="tk-mk" title="${lab}">${I(ic)}<span class="sr">${lab}</span></i></div>
      </li>`;
    }).join('');
    const kind = b.legs.length > 1 ? `Экспресс, ${b.legs.length} ${C.plural(b.legs.length, 'событие', 'события', 'событий')}` : 'Одиночная';
    const res = b.st === 'won' ? `<span>Выигрыш</span><b class="tk-win">+${C.fmtAcc(b.pay, b.cur)} ${b.cur}</b>`
      : b.st === 'lost' ? `<span>Выигрыш</span><b class="tk-win tk-win--lost">0 ${b.cur}</b>`
      : b.st === 'void' ? `<span>Вернули на счёт</span><b class="tk-win tk-win--void">${C.fmtAcc(b.pay, b.cur)} ${b.cur}</b>`
      : `<span>Возможный выигрыш</span><b class="tk-win tk-win--wait">${C.fmtAcc(b.pay, b.cur)} ${b.cur}</b>`;
    return `<article class="tk tk--${b.st}" aria-label="Ставка № ${b.no}, ${STAMP[b.st].toLowerCase()}">
      <header class="tk-top"><b>№ ${b.no}</b><span>${kind}<br>${b.time}${b.own ? ' · только что' : ''}</span></header>
      <ol class="tk-legs">${legs}</ol>
      <div class="tk-sum">
        <div class="tk-row"><span>Сумма</span><b class="num">${C.fmtAcc(b.amount, b.cur)} ${b.cur}</b></div>
        <div class="tk-row"><span>Коэффициент</span><b class="num">${b.odds.toFixed(2)}</b></div>
        <div class="tk-res">${res}<span class="tk-stamp tk-stamp--${b.st}" aria-hidden="true">${STAMP[b.st]}</span></div>
      </div>
    </article>`;
  }

  /* ---------- список по дням ---------- */
  function dayName(t) {
    const d = new Date(t), diff = Math.round((today.getTime() - t) / DAY);
    const date = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
    return diff === 0 ? `Сегодня, ${date}` : diff === 1 ? `Вчера, ${date}` : date;
  }
  function list() {
    const rows = ALL.filter((b) => byGame(b) && (F.st === 'all' || b.st === F.st));
    if (!rows.length) {
      const t = { wait: 'Сейчас ничего не ждёт расчёта', won: 'Выигрышей пока нет', lost: 'Проигрышей нет', void: 'Возвратов не было', all: 'Ставок пока нет' }[F.st];
      $('#mb-list').innerHTML = `<div class="mb-empty"><b class="mb-empty-n" aria-hidden="true">0</b><p><b>${t}${F.g !== 'all' ? ` в ${C.GAME[F.g]}` : ''}.</b> Выбери исход в матче дня или в ленте — чек прогноза появится здесь.</p><a class="auth-go" href="index.html"><span>К матчам</span></a></div>`;
      return;
    }
    const days = [];
    rows.forEach((b) => { let d = days.find((x) => x.t === b.day); if (!d) days.push((d = { t: b.day, items: [] })); d.items.push(b); });
    $('#mb-list').innerHTML = days.map((d) => `<section class="mb-day" aria-label="${dayName(d.t)}"><h2 class="mb-day-h">${dayName(d.t)}<span>${d.items.length} ${C.plural(d.items.length, 'ставка', 'ставки', 'ставок')}</span></h2><div class="mb-grid">${d.items.map(ticket).join('')}</div></section>`).join('');
  }

  acct(); stats(); bar(); list();
  document.addEventListener('tilt:account', () => { stats(); list(); });
})();
