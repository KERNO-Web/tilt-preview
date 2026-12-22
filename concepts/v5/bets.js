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
    const G = D.GAMES[g], soon = (mt, ev) => { MT[mt.id] = { g, ev, a: mt.a, b: mt.b, st: 'soon', when: `${D.DAY(mt.day)} в ${mt.time}` }; };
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
    if (!m) return { st: 'wait', txt: '' };
    if (m.st === 'live') return { st: 'live', txt: `идёт, ${m.part}, ${m.sc}` };
    if (m.st === 'soon') return { st: 'wait', txt: m.when };
    if (m.st === 'void') return { st: 'void', txt: m.note };
    return { st: m.win === L.side ? 'won' : 'lost', txt: `итог ${m.sc}` };
  }
  function build(raw, own) {
    const legs = raw.legs.map((l) => (Array.isArray(l) ? { m: l[0], side: l[1], odds: l[2] } : { m: l.m, side: l.side, odds: l.odds, t: l.t }))
      .filter((l) => MT[l.m]).map((l) => ({ ...l, ...legState(l) }));
    if (!legs.length) return null;
    /* надбавка экспресса дня: только пока в билете нет возвратов, иначе это уже другой экспресс */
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
  const ALL = [...C.bets().map((b) => build(b, true)), ...(C.isDemo() ? SEED.map((b) => build(b)) : [])].filter(Boolean);
  C.betTitle = (b) => { const l = b.legs[0], m = MT[l.m]; return b.xd ? 'Экспресс дня' : b.legs.length > 1 ? `Экспресс из ${b.legs.length}` : `${C.tshort(m.a)} vs ${C.tshort(m.b)}`; };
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
    const sign = net > 0 ? '+' : net < 0 ? '−' : '';
    const squares = done.map((b) => `<i class="${b.st === 'won' ? 'w' : ''}"></i>`).join('');
    $('#mb-stats').innerHTML = `
      <div class="ms"><dt>В игре</dt><dd><b>${M(wait.reduce((a, b) => a + b.amount, 0))} ${cur}</b><span>${wait.length ? `${wait.length} ${C.plural(wait.length, 'ставка', 'ставки', 'ставок')}, можно выиграть ${M(wait.reduce((a, b) => a + b.pay, 0))} ${cur}` : 'ставок в игре нет'}</span></dd></div>
      <div class="ms"><dt>Итог</dt><dd>${done.length ? `<b class="${net > 0 ? 'ms-up' : ''}">${sign}${M(Math.abs(net))} ${cur}</b><span>по ${done.length} рассчитанным</span>` : '<span>появится, когда рассчитаем первую ставку</span>'}</dd></div>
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
  const LEGMARK = { won: ['check', 'сыграл'], lost: ['x', 'не сыграл'], void: ['rotate-ccw', 'возврат'], live: ['radio', ''], wait: ['clock', ''] };
  /* страница матча есть у открытых, идущих и тех сыгранных, что лежат в «Результатах» главной */
  function matchPage(id) {
    const m = MT[id]; if (!m) return '';
    if (!/^r\d/.test(id)) return `../v6/match.html?id=${id}`;
    const i = D.GAMES[m.g].results.findIndex((r) => r[1] === m.a && r[4] === m.b);
    return i < 0 ? '' : `../v6/match.html?id=${m.g[0]}r${i + 1}`;
  }
  function ticket(b) {
    const A = (v) => `${C.fmtAcc(v, b.cur)} <small>${b.cur}</small>`;
    const legs = b.legs.map((l) => {
      const m = MT[l.m], [ic, lab] = LEGMARK[l.st], href = matchPage(l.m), side = (k, i) => `<span class="tk-t${l.t || l.side === i ? '' : ' tk-t--o'}">${C.logo(k, 32)}${C.tshort(k)}</span>`;
      return `<li class="tk-leg tk-leg--${l.st}" style="--g:${C.GCOL[m.g]}">
        <div class="tk-match">${href ? `<a class="tk-m" href="${href}">` : '<p class="tk-m">'}${side(m.a, 0)}<i>vs</i>${side(m.b, 1)}${href ? '</a>' : '</p>'}
          <p class="tk-g"><b class="tk-chip">${C.gmark(m.g)}${C.GAME[m.g]}</b>${esc(m.ev)}</p></div>
        <div class="tk-pick"><p class="tk-p"><b>${l.t ? esc(l.t) : 'Победа ' + esc(C.tshort(l.side ? m.b : m.a))}</b>${b.legs.length > 1 ? `<span class="num">${l.odds.toFixed(2)}</span>` : ''}</p>
          <p class="tk-when">${I(ic)}${esc(l.txt)}${lab ? ', ' + lab : ''}</p></div>
      </li>`;
    }).join('');
    const kind = b.xd ? `Экспресс дня, +${b.xd}%` : b.legs.length > 1 ? `Экспресс из ${b.legs.length}` : 'Одиночная';
    const [rl, rv] = b.st === 'won' ? ['Выплата', b.pay] : b.st === 'lost' ? ['Выплата', 0] : b.st === 'void' ? ['Вернули на счёт', b.pay] : ['Можно выиграть', b.pay];
    return `<article class="tk tk--${b.st}" aria-label="Ставка № ${b.no}, ${STAMP[b.st].toLowerCase()}">
      <ol class="tk-legs">${legs}</ol>
      <div class="tk-sum">
        <p class="tk-st"><b>${STAMP[b.st]}</b><span>${kind}</span></p>
        <dl class="tk-money">
          <div><dt>Поставил</dt><dd>${A(b.amount)}</dd></div>
          <div><dt>Коэф.</dt><dd>${b.odds.toFixed(2)}</dd></div>
          <div class="tk-win"><dt>${rl}</dt><dd>${A(rv)}</dd></div>
        </dl>
        <p class="tk-no">№ ${b.no}, ${b.fresh ? 'только что' : `${b.st === 'wait' ? dayShort(b.day) + ' ' : ''}в ${b.time}`}</p>
      </div>
    </article>`;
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
  function block(title, items) {
    return `<section class="mb-day" aria-label="${title}"><h2 class="mb-day-h">${title}<span>${items.length} ${C.plural(items.length, 'ставка', 'ставки', 'ставок')}</span></h2><div class="mb-grid">${items.map(ticket).join('')}</div></section>`;
  }
  function list() {
    const rows = mine().filter((b) => byGame(b) && (F.st === 'all' || b.st === F.st));
    if (!rows.length) {
      const t = { wait: 'Сейчас ничего не ждёт расчёта', won: 'Выигрышей пока нет', lost: 'Проигрышей нет', void: 'Возвратов не было', all: `Ставок со счёта ${C.account()} пока нет` }[F.st];
      $('#mb-list').innerHTML = `<div class="mb-empty"><p><b>${t}${F.g !== 'all' ? ` в ${C.GAME[F.g]}` : ''}.</b> Нажми на коэффициент в линии, и чек появится здесь</p><a class="auth-go" href="${C.HOME}"><span>К матчам</span></a></div>`;
      return;
    }
    const live = rows.filter((b) => b.st === 'wait'), days = [];
    rows.filter((b) => b.st !== 'wait').forEach((b) => { let d = days.find((x) => x.t === b.day); if (!d) days.push((d = { t: b.day, items: [] })); d.items.push(b); });
    $('#mb-list').innerHTML = (live.length ? block('В игре', live) : '') + days.map((d) => block(dayName(d.t), d.items)).join('');
  }

  acct(); stats(); bar(); list();
  document.addEventListener('tilt:account', () => { stats(); bar(); list(); });
})();
