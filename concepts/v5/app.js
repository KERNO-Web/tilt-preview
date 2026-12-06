/* TILT v4: данные-заглушки (из v3 + живое состояние по docs/research/02-live-and-art.md, таблица A.6), вкладки игр, матч дня, лента, завершённые, купон, чат.
   Сцену и анимации отклика делает моушн (design/lab/v4). Контракт с ним:
   - смена игры: html[data-game], #scene[data-game] и событие document 'tilt:game' {game};
   - ставка: событие document 'tilt:bet-placed' {amount, odds, legs}; баланс — элемент [data-balance] (data-value — число);
   - билет печатается в [data-ticket-dock] внутри купона над кнопкой «Поставить»;
   - canvas сцены встаёт в #scene-stage, после монтирования поставить #scene[data-stage="on"], заглушка спрячется;
   - флаги body: data-motion, data-celebrate, data-sound ("on" | "off").
   Типографика цифр: матричный Doto только у кэфов Матча дня (72 px), всё остальное — Onest 600 с табличными цифрами. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const I = (n, c = 'ic') => `<svg class="${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${window.TILT_ICONS[n]}</svg>`;
  const fmt = new Intl.NumberFormat('ru-RU');
  const money = (n) => fmt.format(Math.round(n)).replace(/\s/g, ' ');
  const odd = (n) => n.toFixed(2);
  /* Doto: точка и двоеточие у него крестики, рисуем их круглыми точками */
  const big = (v) => String(v).replace(/\./g, '<i class="pt"></i>').replace(/:/g, '<i class="cl"></i>');
  const pad = (n) => String(n).padStart(2, '0');
  const clock = (s, long) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h || long ? `${h}:${pad(m)}:${pad(x)}` : `${m}:${pad(x)}`; };
  const inMin = (s) => { const m = Math.max(1, Math.ceil(s / 60)); return m < 60 ? `через ${m} мин` : `через ${Math.floor(m / 60)} ч ${m % 60} мин`; };
  const plural = (n, one, few, many) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; };
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.dataset.motion === 'off';
  const tys = (n) => (Math.abs(n) / 1000).toFixed(1).replace('.', ',') + ' тыс.';

  /* ---------- данные ---------- */
  const T = {
    navi: ['NAVI', 1], vitality: ['Vitality', 1], spirit: ['Team Spirit', 1, 'Spirit'], mouz: ['MOUZ', 1], faze: ['FaZe', 1], g2: ['G2', 1],
    furia: ['FURIA', 1], falcons: ['Falcons', 1], mongolz: ['The MongolZ', 1, 'MongolZ'], astralis: ['Astralis', 1], liquid: ['Team Liquid', 1, 'Liquid'],
    aurora: ['Aurora', 1], t1: ['T1', 1], geng: ['Gen.G', 1], tundra: ['Tundra', 0, 'Tundra', 'TU'], betboom: ['BetBoom', 0, 'BetBoom', 'BB'], hle: ['Hanwha Life', 0, 'HLE', 'HL'], kt: ['KT Rolster', 0, 'KT', 'KT'],
  };
  const G = { cs2: 'CS2', dota: 'Dota 2', lol: 'LoL' };
  /* место в рейтинге HLTV под командой в строке CS2 (как у BetBoom); цифры условные */
  const HLTV = { vitality: 1, spirit: 2, mouz: 3, navi: 4, g2: 5, faze: 6, falcons: 7, furia: 8, mongolz: 9, astralis: 12 };
  const M = [
    { id: 'm1', g: 'cs2', ev: 'IEM Chengdu 2026', stage: 'полуфинал', bo: 3, st: 'live', a: 'spirit', b: 'mouz', o: [1.54, 2.38], sc: [1, 0], part: 'Карта 2', mk: 46,
      live: { k: 'cs', map: 'Mirage', r: [11, 9], side: ['ct', 't'], hist: 'aabbaaabaabaabbabbab', round: 75, bomb: { site: 'A', cd: 34 },
        maps: [{ n: 'Nuke', r: [13, 8], dur: '41:20',
          p: [[['donk', 24, 13, 108], ['sh1ro', 19, 10, 84], ['zont1x', 15, 14, 72], ['magixx', 12, 15, 63], ['chopper', 9, 16, 51]],
              [['torzsi', 18, 15, 81], ['xertioN', 16, 17, 77], ['Jimpphat', 14, 16, 70], ['Brollan', 13, 18, 64], ['Spinx', 10, 17, 55]]] },
          { n: 'Mirage', now: 1 }, { n: 'Карта 3' }] } },
    { id: 'm4', g: 'cs2', ev: 'ESL Challenger Doha', stage: 'группа A', bo: 3, st: 'live', a: 'furia', b: 'falcons', o: [2.65, 1.47], sc: [0, 0], part: 'Карта 1', mk: 38,
      live: { k: 'cs', map: 'Inferno', r: [5, 7], side: ['t', 'ct'], hist: 'babbaabbabab', round: 40, maps: [{ n: 'Inferno', now: 1 }, { n: 'Карта 2' }, { n: 'Карта 3' }] } },
    { id: 'm2', g: 'dota', ev: 'DreamLeague S27', stage: 'группа B', bo: 3, st: 'live', a: 'liquid', b: 'aurora', o: [1.83, 1.97], sc: [1, 0], part: 'Игра 2', mk: 31,
      live: { k: 'moba', t: 1872, kills: [18, 14], gold: 4200, ta: [1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1], tb: [0, 0, 1, 0, 1, 1, 0, 1, 1, 1, 1], ra: [1, 1, 1, 1, 1, 1], rb: [1, 1, 1, 1, 1, 1],
        aegis: { side: 0, t: 192 },
        games: [{ w: 0, k: [31, 19], dur: '38:12',
          p: [[['miCKe', 11, 2, 9], ['Nisha', 9, 3, 12], ['SaberLight', 6, 5, 14], ['Boxi', 3, 4, 19], ['Insania', 2, 5, 22]],
              [['Nightfall', 7, 6, 5], ['kiyotaka', 5, 7, 8], ['TORONTOTOKYO', 4, 6, 9], ['Mira', 2, 6, 11], ['Panto', 1, 6, 12]]] },
          { now: 1 }, {}] } },
    { id: 'm3', g: 'lol', ev: 'KeSPA Cup 2026', stage: 'финал', bo: 5, st: 'live', a: 't1', b: 'geng', o: [2.10, 1.72], sc: [1, 1], part: 'Игра 3', mk: 27,
      live: { k: 'moba', lol: 1, t: 1445, kills: [9, 11], gold: -1800, ta: [1, 1, 1, 0, 0, 1, 0, 1, 1, 1, 1], tb: [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], ra: [1, 1, 1], rb: [1, 1, 1],
        drakes: [['infernal'], ['ocean', 'cloud', 'ocean']], baron: [0, 1], buff: { side: 1, t: 100 },
        games: [{ w: 0, k: [18, 9], dur: '31:40',
          p: [[['Doran', 3, 2, 7], ['Oner', 4, 1, 11], ['Faker', 6, 2, 9], ['Gumayusi', 5, 1, 8], ['Keria', 0, 3, 14]],
              [['Kiin', 2, 4, 3], ['Canyon', 3, 3, 4], ['Chovy', 2, 4, 5], ['Peyz', 2, 3, 4], ['Lehends', 0, 4, 7]]] },
          { w: 1, k: [22, 14], dur: '34:05',
          p: [[['Doran', 2, 5, 6], ['Oner', 3, 4, 7], ['Faker', 5, 4, 6], ['Gumayusi', 4, 4, 5], ['Keria', 0, 5, 10]],
              [['Kiin', 4, 2, 10], ['Canyon', 5, 3, 12], ['Chovy', 7, 2, 9], ['Peyz', 6, 3, 10], ['Lehends', 0, 4, 17]]] },
          { now: 1 }, {}, {}] } },
    { id: 'm6', g: 'dota', ev: 'DreamLeague S27', stage: 'группа B', bo: 3, st: 'soon', day: 0, a: 'spirit', b: 'tundra', o: [1.65, 2.20], time: '20:15', cd: 3435, mk: 24 },
    { id: 'm5', g: 'cs2', ev: 'PGL Masters Bucharest 2026', stage: 'полуфинал', bo: 3, st: 'soon', day: 0, a: 'navi', b: 'vitality', o: [1.86, 1.94], time: '21:00', cd: 6135, mk: 64 },
    { id: 'm7', g: 'dota', ev: 'DreamLeague S27', stage: 'группа A', bo: 3, st: 'soon', day: 0, a: 'betboom', b: 'falcons', o: [2.05, 1.75], time: '22:45', cd: 12435, mk: 22 },
    { id: 'm8', g: 'cs2', ev: 'PGL Masters Bucharest 2026', stage: 'полуфинал', bo: 3, st: 'soon', day: 0, a: 'g2', b: 'faze', o: [1.72, 2.08], time: '23:30', cd: 15135, mk: 58 },
    { id: 'm10', g: 'lol', ev: 'KeSPA Cup 2026', stage: 'матч за 3 место', bo: 5, st: 'soon', day: 1, a: 'hle', b: 'kt', o: [1.48, 2.62], time: '12:00', cd: 60135, mk: 19 },
    { id: 'm9', g: 'cs2', ev: 'IEM Chengdu 2026', stage: 'финал', bo: 5, st: 'soon', day: 1, a: 'astralis', b: 'mongolz', o: [2.30, 1.60], time: '14:00', cd: 67335, mk: 41 },
    { id: 'm11', g: 'cs2', ev: 'IEM Chengdu 2026', stage: 'четвертьфинал', bo: 3, st: 'done', a: 'vitality', b: 'faze', o: [1.38, 3.05], sc: [2, 0], win: 0, when: '16:00', bet: { s: 2000, side: 0 } },
    { id: 'm12', g: 'dota', ev: 'DreamLeague S27', stage: 'группа A', bo: 3, st: 'done', a: 'aurora', b: 'spirit', o: [2.15, 1.70], sc: [2, 1], win: 0, when: '15:30', bet: null },
    { id: 'm13', g: 'lol', ev: 'KeSPA Cup 2026', stage: 'полуфинал', bo: 5, st: 'done', a: 'geng', b: 'hle', o: [1.44, 2.80], sc: [3, 1], win: 0, when: '13:00', bet: { s: 500, side: 1 } },
    { id: 'm14', g: 'cs2', ev: 'ESL Challenger Doha', stage: 'группа A', bo: 3, st: 'done', a: 'mouz', b: 'g2', o: [2.40, 1.58], sc: [1, 2], win: 1, when: '12:00', bet: { s: 500, side: 0 } },
  ];
  const byId = Object.fromEntries(M.map((m) => [m.id, m]));
  const name = (k) => T[k][0];
  const short = (k) => T[k][2] || T[k][0];
  const logo = (k, size) => (T[k][1]
    ? `<img class="logo" src="logos/${k}.png" alt="" width="${size}" height="${size}">`
    : `<span class="mono" style="width:${size}px;height:${size}px" aria-hidden="true">${T[k][3]}</span>`);

  /* знаки игр: одноцветные силуэты 24 px, цвет — currentColor */
  const GICON = {
    cs2: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20zM8.2 10.4a3.8 3.8 0 0 1 7.6 0v.6H8.2zM8.6 12h6.8v1.3c0 1.3-1.5 2.1-3.4 2.1s-3.4-.8-3.4-2.1zM5.6 19.3c.9-2.2 3-3.3 6.4-3.3s5.5 1.1 6.4 3.3a10 10 0 0 1-12.8 0z',
    dota: 'M3 3h18v18H3zM5 15.6 15.6 5H19v3.4L8.4 19H5zM5 5h4.4L5 9.4zM19 19h-4.4l4.4-4.4z',
    lol: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20zM12 4a8 8 0 1 1 0 16a8 8 0 1 1 0-16zM8.6 6h3v9.3h4.9L15 18H8.6z',
  };
  const gmark = (g) => (g === 'all'
    ? '<span class="gmark gmark--all" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span>'
    : `<svg class="gmark" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${GICON[g]}"/></svg>`);

  /* матч дня по вкладке; форма — последние 5 (1 — победа), личные встречи — последние 5 (a/b — кто выиграл), доля ставок игроков */
  const HERO = { all: 'm5', cs2: 'm1', dota: 'm2', lol: 'm3' };
  const FORM = { navi: [1, 1, 0, 1, 1], vitality: [1, 0, 1, 1, 0], spirit: [1, 1, 1, 0, 1], mouz: [0, 1, 1, 0, 1], liquid: [1, 0, 1, 1, 1], aurora: [0, 1, 0, 1, 1], t1: [1, 1, 0, 1, 0], geng: [1, 1, 1, 1, 0] };
  const H2H = { m5: 'abaab', m1: 'aabab', m2: 'babab', m3: 'bbaba' };
  const SHARE = { m5: [51, 49], m1: [64, 36], m2: [58, 42], m3: [47, 53] };
  const ART = '../../art/official/'; /* официальные арты: design/art/official, условия в README */
  const SCENE = {
    cs2: { art: 'cs2-dust2.jpg', ph: 'cs2-ctt.png', word: 'CS2' },
    dota: { art: 'dota-bg.jpg', ph: 'dota-axe.png', word: 'DOTA 2' },
    lol: { art: 'lol-bg.jpg', ph: 'lol-lux-clean.png', word: 'LOL' },
  };

  let game = 'cs2', filter = 'all';   /* «Все игры» сняты 05.12: всегда одна игра (архив: design/_archive/v5-all-poster) */
  const CORE = window.TILT_CORE;   // core.js: баланс, ставки и игрок общие для всех страниц
  /* счёт ставки — выбранный в шапке (core.js: DEMO или USDT); ставка списывается с него */
  const CUR = () => (CORE && CORE.account ? CORE.account() : 'DEMO');
  const accBal = () => (CORE ? (CORE.accBalance ? CORE.accBalance() : CORE.balance()) : 10000);
  const state = { picks: ['m2:0', 'm3:1'], mode: 'express', stake: 500, balance: accBal(), mybets: CORE ? CORE.active() : 3, placed: null };

  /* ---------- вкладки игр ---------- */
  const liveN = (g) => M.filter((m) => m.st === 'live' && (g === 'all' || m.g === g)).length;
  function renderTabs() {
    $('#gtabs').innerHTML = [['cs2', 'CS2'], ['dota', 'Dota 2'], ['lol', 'LoL']].map(([g, t]) => {
      const n = liveN(g);
      return `<button class="gtab" data-game="${g}" aria-pressed="${g === game}">${gmark(g)}<span class="gtab-t"><b>${t}</b><small>${n} ${plural(n, 'идёт', 'идут', 'идут')} сейчас</small></span></button>`;
    }).join('');
  }

  /* ---------- Dota 2 / LoL: как у букмекеров — не карта вышек, а счёт строений по командам.
     ta/tb — какие из 11 вышек команды ещё стоят, ra/rb — бараки (6) или ингибиторы (3).
     «Снесено у команды A» = сколько строений потеряла команда B. Первая команда — Свет / синие ---------- */
  const lost = (arr) => arr.length - arr.filter(Boolean).length;
  /* полоса перевеса по золоту: точки от центра к лидеру. В Матче дня 10 на сторону, в строке ленты 5 */
  function goldbar(lv, side = 10, per = 1000) {
    const n = Math.min(side, Math.max(1, Math.round(Math.abs(lv.gold) / per)));
    const lead = lv.gold > 0 ? 'a' : 'b';
    let h = '';
    for (let i = 0; i < side * 2; i++) {
      if (i === side) h += '<i class="mid"></i>';
      const on = lead === 'a' ? i >= side - n && i < side : i >= side && i < side + n;
      h += `<i class="${on ? 'f' + lead : ''}"></i>`;
    }
    return `<span class="gb${side < 10 ? ' gb--s' : ''}" aria-hidden="true">${h}</span>`;
  }
  const DRAKE = { infernal: 'Адский', ocean: 'Океанский', cloud: 'Облачный', mountain: 'Горный', hextech: 'Хекстековый', chemtech: 'Химтековый' };

  /* ---------- матч дня ----------
     Порядок как у букмекеров: команды со сторонами и счёт серии → вкладки карт (сыгранная открывает итоги) →
     живое состояние (CS2 — история раундов, Dota/LoL — золото и счёт строений) → кэфы → «Сделать прогноз» */
  let heroClock = null, motdPast = null;   /* motdPast — номер сыгранной карты, итоги которой открыты; null — лайв */
  const SIDE = { ct: 'CT', t: 'T', radiant: 'Свет', dire: 'Тьма', blue: 'Синие', red: 'Красные' };
  /* настоящие иконки из игр: icons/README.md */
  const OBJ = { aegis: ['Аегис', 'icons/aegis.png'], baron: ['Бафф Барона', 'icons/baron.png'] };
  const obj = (kind, t, k) => `<span class="obj obj--${kind}" title="${OBJ[kind][0]} у ${short(k)}, ещё ${clock(t)}"><img src="${OBJ[kind][1]}" alt="" width="22" height="22"><span class="sr">${OBJ[kind][0]}, ещё </span><span class="num" data-cd="${t}" data-loop="0">${clock(t)}</span></span>`;
  /* перевес по золоту: от центра к лидеру, полная половина = 10 тыс. */

  function pastBlock(m, x, isCs) {
    const won = x.w ?? (x.r[0] > x.r[1] ? 0 : 1), sc = x.r || x.k, sep = isCs ? ':' : '–';
    /* лучший — в команде-победителе: в CS2 по урону за раунд, в Dota/LoL по (убийства + помощь) / смерти */
    const score = (p) => (isCs ? p[3] : (p[1] + p[3]) / Math.max(1, p[2]));
    const mvp = x.p[won].reduce((b, p) => (score(p) > score(b) ? p : b));
    const table = (k, ps, sd) => `<div class="sbd-c sbd-c--${sd ? 'b' : 'a'}"><div class="sbd-h">${logo(k, 20)}<b>${short(k)}</b>${sd === won ? '<em>победа</em>' : ''}<span>${isCs ? 'У–С · ADR' : 'У / С / П'}</span></div>
      <table class="sbd-t"><caption class="sr">${short(k)}: ${isCs ? 'убийства, смерти и урон за раунд' : 'убийства, смерти и помощь'}</caption><tbody>${ps.map((p) => `<tr${p === mvp ? ' class="mvp"' : ''}><th scope="row">${p[0]}${p === mvp ? '<em>MVP</em>' : ''}</th><td class="num">${isCs ? `${p[1]}–${p[2]}` : `${p[1]}/${p[2]}/${p[3]}`}</td>${isCs ? `<td class="num">${p[3]}</td>` : ''}</tr>`).join('')}</tbody></table></div>`;
    return `<div class="lv lv--past">
      <div class="lv-h"><span><b>${x.n}</b>: победа ${short(won ? m.b : m.a)} <b class="num">${sc[0]}${sep}${sc[1]}</b>, ${x.dur}</span><button class="back" data-past="live">К лайву</button></div>
      <div class="sbd">${table(m.a, x.p[0], 0)}${table(m.b, x.p[1], 1)}</div>
    </div>`;
  }
  function renderMotd() {
    const m = byId[HERO[game]], lv = m.live, live = m.st === 'live';
    const sides = !live ? [] : lv.k === 'cs' ? lv.side : lv.lol ? ['blue', 'red'] : ['radiant', 'dire'];
    const pick = (sd) => {
      const k = sd ? m.b : m.a;
      return `<button class="pk pk--${sd ? 'b' : 'a'}" data-pick="${m.id}:${sd}" aria-pressed="false" aria-label="Выбрать: победа ${name(k)}, коэффициент ${odd(m.o[sd])}">${logo(k, 32)}<span class="pk-l"><small>П${sd + 1}</small>Победа ${short(k)}</span><span class="pk-o">${big(odd(m.o[sd]))}</span><span class="dir" aria-hidden="true"></span></button>`;
    };
    const objs = (sd) => {
      if (!live) return '';
      const k = sd ? m.b : m.a;
      return (lv.aegis && lv.aegis.side === sd ? obj('aegis', lv.aegis.t, k) : '') + (lv.buff && lv.buff.side === sd ? obj('baron', lv.buff.t, k) : '');
    };
    const team = (k, sd) => `<div class="mt mt--${sd ? 'b' : 'a'}">${logo(k, 56)}<div class="mt-n"><h3${short(k).length > 7 ? ' class="long"' : ''}>${short(k)}</h3><div class="mt-tags">${sides[sd] ? `<span class="side side--${sides[sd]}">${SIDE[sides[sd]]}</span>` : ''}${objs(sd)}</div></div></div>`;
    const center = live
      ? `<div class="mt-sc"><b class="num" aria-label="Счёт серии ${m.sc[0]}:${m.sc[1]}">${m.sc[0]}:${m.sc[1]}</b><small>${m.g === 'cs2' ? 'по картам' : 'по играм'}</small></div>`
      : '<span class="mt-vs">против</span>';
    let clk;
    if (!live) clk = { label: 'До начала', v: m.cd, dir: -1, long: true };
    else if (lv.k === 'cs') clk = { label: `Раунд ${lv.hist.length + 1}, осталось`, v: lv.round, dir: -1, loop: 115 };
    else clk = { label: `Время, ${m.part.toLowerCase()}`, v: lv.t, dir: 1 };
    heroClock = clk;

    /* вкладки карт: сыгранные — кнопки с итогами, текущая — живой счёт, будущие — прочерк */
    let maps = '', list = [];
    const isCs = live && lv.k === 'cs';
    if (live) {
      list = isCs ? lv.maps : lv.games.map((x, i) => ({ ...x, n: `Игра ${i + 1}`, r: x.k }));
      if (motdPast != null && !(list[motdPast] && list[motdPast].p)) motdPast = null;
      const now = isCs ? lv.r : lv.kills, sep = isCs ? ':' : '–';
      maps = `<ol class="maps" aria-label="${m.g === 'cs2' ? 'Карты' : 'Игры'} серии">${list.map((x, i) => {
        if (x.now) return `<li><button class="map map--now" data-past="live" aria-pressed="${motdPast == null}"><span>${x.n}<em>идёт</em></span><b class="num">${now[0]}${sep}${now[1]}</b></button></li>`;
        if (x.r) { const w = x.w ?? (x.r[0] > x.r[1] ? 0 : 1); return `<li><button class="map map--done" data-past="${i}" aria-pressed="${motdPast === i}" title="Итоги: ${x.n}"><span>${x.n}</span><b class="num">${logo(w ? m.b : m.a, 18)}${x.r[0]}${sep}${x.r[1]}</b></button></li>`; }
        return `<li><span class="map map--next"><span>${x.n}</span><b class="num">–:–</b></span></li>`;
      }).join('')}</ol>${isCs ? '' : '<p class="maps-cap">на вкладках — убийства, у сыгранных нажми, чтобы увидеть итоги</p>'}`;
    }

    let info = '';
    if (!live) {
      const frow = (k) => { const f = FORM[k] || [], w = f.filter(Boolean).length; return `<div class="frow"><span class="fn">${short(k)}</span><span class="fd" role="img" aria-label="${short(k)}: ${w} ${plural(w, 'победа', 'победы', 'побед')} в 5 матчах">${f.map((x) => `<i class="${x ? '' : 'o'}"></i>`).join('')}</span><em>${w} из 5</em></div>`; };
      info = `<div class="lv lv--soon"><span class="lv-h">Форма, последние 5 матчей</span>${frow(m.a)}${frow(m.b)}</div>`;
    } else if (motdPast != null) {
      info = pastBlock(m, list[motdPast], isCs);
    } else if (isCs) {
      /* история раундов текущей карты: 24 клетки основного времени, после 12-й смена сторон */
      const n = Math.max(24, lv.hist.length + 1);
      const cells = Array.from({ length: n }, (_, i) => {
        const c = i < lv.hist.length ? lv.hist[i] : i === lv.hist.length ? 'now' : 'f';
        return `<i class="${c}${i === 12 ? ' half' : ''}"></i>`;
      }).join('');
      info = `<div class="lv lv--cs">
        <div class="lv-h"><span>Раунды на ${lv.map}</span><span class="key"><i class="a"></i>${short(m.a)} <b class="num">${lv.r[0]}</b><i class="b"></i>${short(m.b)} <b class="num">${lv.r[1]}</b></span></div>
        <div class="rc" role="img" aria-label="${lv.map}, раунды: ${short(m.a)} ${lv.r[0]}, ${short(m.b)} ${lv.r[1]}">${cells}</div>
        <div class="rc-cap"><span>1-я половина</span><span>2-я половина</span></div>
        ${lv.bomb ? `<div class="bomb"><b>Бомба на ${lv.bomb.site}</b><span>взрыв через <span class="num" data-cd="${lv.bomb.cd}" data-loop="40">${clock(lv.bomb.cd)}</span></span></div>` : ''}
      </div>`;
    } else {
      /* золото — первым и крупно, цветом лидера; ниже счёт строений канатом */
      const row = (label, a, b, aria, hideZero) => {
        const s = a + b, pa = s ? Math.round((a / s) * 100) : 50;
        if (!s && hideZero) return '';  /* пока никто ничего не снёс (бараки, ингибиторы) — строку не показываем */
        return `<div class="tp${s ? '' : ' tp--zero'}"${aria ? ` title="${aria}"` : ''}><span class="tp-l">${label}</span><b class="num${a > b ? ' lead' : ''}">${s ? a : '–'}</b><span class="tow" aria-hidden="true"><i style="flex:${pa}"></i><i style="flex:${100 - pa}"></i></span><b class="num${b > a ? ' lead' : ''}">${s ? b : '–'}</b></div>`;
      };
      const dk = (arr) => arr.map((d) => DRAKE[d]).join(', ') || 'нет';
      const leadB = lv.gold < 0;
      info = `<div class="lv lv--moba">
        <div class="tape">
          <div class="tp tp--gold gold--${leadB ? 'b' : 'a'}"><span class="tp-l">Золото</span><b class="gold-v num">+${tys(lv.gold)} <span>у ${short(leadB ? m.b : m.a)}</span></b></div>
          ${row('Убийства', lv.kills[0], lv.kills[1])}
          ${row('Вышки', lost(lv.tb), lost(lv.ta))}
          ${row(lv.lol ? 'Ингибиторы' : 'Бараки', lost(lv.rb), lost(lv.ra), '', true)}
          ${lv.lol ? row('Драконы', lv.drakes[0].length, lv.drakes[1].length, `Драконы: ${short(m.a)} — ${dk(lv.drakes[0])}; ${short(m.b)} — ${dk(lv.drakes[1])}`) + row('Барон', lv.baron[0], lv.baron[1]) : ''}
        </div>
      </div>`;
    }

    $('#motd').innerHTML = `
      <div class="motd-top">
        <span class="badge-day">Матч дня</span>
        <div class="motd-ev"><b>${m.ev}</b>${live ? '' : `сегодня в ${m.time}, `}${m.stage}, BO${m.bo}</div>
        <div class="motd-clock"><span>${clk.label}</span><b class="num" id="hero-clock">${clock(clk.v, clk.long)}</b></div>
      </div>
      <h2 class="sr" id="motd-h">Матч дня: ${name(m.a)} против ${name(m.b)}</h2>
      <div class="motd-teams">${team(m.a, 0)}${center}${team(m.b, 1)}</div>
      ${maps}${info}
      <div class="picks">${pick(0)}${pick(1)}</div>
      <button class="motd-go" data-motd-bet disabled></button>`;
    syncPicks();
  }
  /* кнопка «Сделать прогноз» в Матче дня: одиночный прогноз на выбранный исход, сумма — из купона */
  function syncMotdBet() {
    const b = $('[data-motd-bet]'); if (!b) return;
    const m = byId[HERO[game]], p = state.picks.find((x) => x.startsWith(m.id + ':'));
    if (!p) { b.disabled = true; b.innerHTML = '<span>Выбери П1 или П2</span>'; return; }
    const sd = +p.split(':')[1], k = m.o[sd], lack = state.stake > state.balance || !state.stake;
    b.disabled = lack || b.classList.contains('tfx-btn');
    if (b.classList.contains('tfx-btn')) return;
    b.innerHTML = lack ? `<span>Не хватает ${CUR()}</span>`
      : `<span>Сделать прогноз</span><small><span class="num">${money(state.stake)}</span> ${CUR()} на ${short(sd ? m.b : m.a)}, выигрыш <span class="num">${money(state.stake * k)}</span></small>`;
  }

  /* ---------- лента ---------- */
  const inGame = (m) => game === 'all' || m.g === game;
  function renderFilters() {
    const open = M.filter((m) => m.st !== 'done');
    $('#f-game').innerHTML = [['cs2', 'CS2'], ['dota', 'Dota 2'], ['lol', 'LoL']].map(([g, t]) =>
      `<button data-game="${g}" aria-pressed="${g === game}">${t}<span class="n">${open.filter((m) => g === 'all' || m.g === g).length}</span></button>`).join('');
    const list = open.filter(inGame);
    const live = list.filter((m) => m.st === 'live').length, soon = list.length - live;
    $('#f-st').innerHTML = [['all', 'Все', list.length], ['live', 'Лайв', live], ['soon', 'Скоро', soon]].map(([k, t, n]) =>
      `<button data-f="${k}" aria-pressed="${filter === k}">${t}<span class="n">${n}</span></button>`).join('');
  }
  /* центр строки лайва: счёт по картам; CS2 — «Mirage 11:9», Dota/LoL — стоящие вышки и полоса золота */
  function liveSub(m) {
    const lv = m.live;
    if (lv.k === 'cs') return `<small class="sub">${lv.map} ${lv.r[0]}:${lv.r[1]}</small>`;
    return `<small class="sub" title="Снесено вышек">вышки ${lost(lv.tb)}:${lost(lv.ta)}</small>${goldbar(lv, 5, 1000)}`;
  }
  const tn = (m, k) => `<span class="tn"><b>${short(k)}</b>${m.g === 'cs2' && HLTV[k] ? `<small>HLTV ${HLTV[k]}</small>` : ''}</span>`;
  /* команда целиком — кнопка ставки: [лого · имя · кэф] и зеркально [кэф · имя · лого] */
  const sideBtn = (m, sd) => { const k = sd ? m.b : m.a; return `<button class="sb sb--${sd ? 'b' : 'a'}" data-pick="${m.id}:${sd}" aria-pressed="false" aria-label="В купон: победа ${name(k)}, коэффициент ${odd(m.o[sd])}">${logo(k, 40)}${tn(m, k)}<span class="v num">${odd(m.o[sd])}</span><span class="dir" aria-hidden="true"></span></button>`; };
  function row(m) {
    const live = m.st === 'live';
    const st = live
      ? `<div class="st"><span class="st-live">Лайв</span><span>${m.part}</span></div>`
      : `<div class="st"><span class="st-time num">${m.time}</span><span${m.day ? '' : ` data-cdm="${m.cd}"`}>${m.day ? 'завтра' : inMin(m.cd)}</span></div>`;
    const c = live
      ? `<div class="c"><b class="num" aria-label="Счёт по картам ${m.sc[0]}:${m.sc[1]}">${m.sc[0]}:${m.sc[1]}</b>${liveSub(m)}</div>`
      : `<div class="c"><span class="vs">BO${m.bo}</span><small>${m.stage}</small></div>`;
    return `<article class="row${live ? ' row--live' : ''}" aria-label="${name(m.a)} против ${name(m.b)}">${st}${sideBtn(m, 0)}${c}${sideBtn(m, 1)}<a class="mk" href="#" aria-label="Ещё ${m.mk} рынков">+${m.mk}</a></article>`;
  }
  /* группы по турниру; турнир не повторяется: если в нём есть лайв, его ближайшие матчи идут в той же группе */
  function groups(list) {
    const by = new Map();
    list.forEach((m) => { if (!by.has(m.ev)) by.set(m.ev, []); by.get(m.ev).push(m); });
    return [...by.entries()];
  }
  const grpHtml = ([ev, ms]) => `<div class="grp"><div class="grp-h">${gmark(ms[0].g)}<span>${ev}</span>${ms.length >= 3 ? `<em>${ms.length} ${plural(ms.length, 'матч', 'матча', 'матчей')}</em>` : ''}</div>${ms.map(row).join('')}</div>`;
  function renderLine() {
    renderFilters();
    const open = M.filter((m) => m.st !== 'done' && inGame(m) && (filter === 'all' || m.st === filter))
      .sort((x, y) => (x.st === 'live' ? -1 : 0) - (y.st === 'live' ? -1 : 0) || (x.cd || 0) - (y.cd || 0));
    const all = groups(open);
    const liveG = all.filter(([, ms]) => ms.some((m) => m.st === 'live'));
    const soonG = all.filter(([, ms]) => !ms.some((m) => m.st === 'live'));
    let html = '';
    if (filter !== 'soon') {
      html += `<div class="blk-h"><h3>Идут сейчас</h3></div><div class="dotrule" aria-hidden="true"></div>`;
      html += liveG.length ? liveG.map(grpHtml).join('') : '<div class="empty"><b>Сейчас матчей этой игры нет</b>Ближайшие матчи в блоке «Скоро»</div>';
    }
    if (filter !== 'live' && (soonG.length || filter === 'soon')) {
      html += `<div class="blk-h"><h3>Скоро</h3><span>время московское</span></div><div class="dotrule" aria-hidden="true"></div>`;
      html += soonG.length ? soonG.map(grpHtml).join('') : '<div class="empty"><b>Матчей в линии нет</b>Новые появятся за сутки до начала</div>';
    }
    $('#line').innerHTML = html;
    syncPicks();
  }

  /* ---------- завершённые: победитель жирно с галочкой, проигравший серым; дата — заголовком группы ---------- */
  function renderResults() {
    const list = M.filter((m) => m.st === 'done' && inGame(m));
    const rows = list.map((m) => {
      const t = (k, sd) => { const won = m.win === sd; return `<div class="tm tm--${sd ? 'b' : 'a'} ${won ? 'won' : 'lost'}">${logo(k, 32)}<b>${short(k)}</b>${won ? `<span class="wck" aria-label="победа">${I('check')}</span>` : ''}</div>`; };
      let bet = '<div class="res-bet"></div>';
      if (m.bet) {
        const won = m.bet.side === m.win, net = won ? m.bet.s * m.o[m.bet.side] - m.bet.s : -m.bet.s;
        bet = won && net > 0
          ? `<div class="res-bet res-bet--won"><b class="num">+${money(net)}</b><span>ставка ${money(m.bet.s)} на ${short(m.bet.side ? m.b : m.a)}</span></div>`
          : `<div class="res-bet"><span class="num">−${money(Math.abs(net))}</span><span>ставка ${money(m.bet.s)} на ${short(m.bet.side ? m.b : m.a)}</span></div>`;
      }
      return `<article class="res" aria-label="${name(m.a)} ${m.sc[0]}:${m.sc[1]} ${name(m.b)}, победил ${name(m.win ? m.b : m.a)}">
        <div class="res-w"><span class="num">${m.when}</span>${gmark(m.g)}</div>
        ${t(m.a, 0)}<div class="res-s num">${m.sc[0]}:${m.sc[1]}</div>${t(m.b, 1)}${bet}</article>`;
    }).join('');
    $('#results').innerHTML = rows ? `<div class="grp-h grp-h--day"><span>Сегодня</span></div>${rows}` : '<div class="empty"><b>Сегодня матчей этой игры ещё не было</b></div>';
  }

  /* ---------- купон ---------- */
  function syncPicks() { $$('[data-pick]').forEach((b) => b.setAttribute('aria-pressed', state.picks.includes(b.dataset.pick))); syncMotdBet(); }
  function legsNow() { return state.picks.map((p) => { const [id, s] = p.split(':'); const m = byId[id]; return { p, m, s: +s, k: m.o[+s] }; }); }
  function renderSlip() {
    syncPicks();
    const legs = legsNow();
    const ex = state.mode === 'express' && legs.length > 1, total = legs.reduce((a, l) => a * l.k, 1);
    $('#legs').innerHTML = legs.map((l) => `<li class="leg"><div><b>Победа ${short(l.s ? l.m.b : l.m.a)}</b><small>${short(l.m.a)} — ${short(l.m.b)}, ${l.m.st === 'live' ? '<span class="live">идёт</span>' : (l.m.day ? 'завтра ' : 'сегодня ') + l.m.time}</small></div><span class="k num">${odd(l.k)}</span><button class="x" data-x="${l.p}" aria-label="Убрать из купона: победа ${name(l.s ? l.m.b : l.m.a)}">${I('x')}</button></li>`).join('')
      || '<li class="leg leg--empty"><b>Купон пуст</b>Нажми на коэффициент в любом матче</li>';
    const win = legs.length ? (ex ? state.stake * total : legs.reduce((a, l) => a + state.stake * l.k, 0)) : 0;
    const spend = legs.length ? (ex ? state.stake : state.stake * legs.length) : 0;
    $$('[data-n]').forEach((e) => (e.textContent = legs.length));
    $$('[data-total]').forEach((e) => (e.textContent = legs.length ? (ex || legs.length < 2 ? odd(total) : `${legs.length} ставки`) : '—'));
    $('[data-total-l]').textContent = ex || legs.length < 2 ? 'Общий коэффициент' : 'Одиночных ставок';
    $('[data-stake-l]').textContent = ex || legs.length < 2 ? 'ставки' : 'на каждый исход';
    $$('[data-win]').forEach((e) => (e.textContent = money(win)));
    $('[data-win-big]').textContent = money(win);
    const cta = $('[data-cta]');
    const lack = spend > state.balance;
    cta.disabled = !legs.length || !state.stake || lack;
    if (!cta.classList.contains('tfx-btn')) cta.innerHTML = !legs.length ? 'Выбери коэффициент' : lack ? `Не хватает ${CUR()} на <span class="num">${money(spend)}</span>` : `<span>Сделать прогноз</span><span class="cta-sum"><span class="num">${money(spend)}</span> ${CUR()}</span>`;
    $('.total').hidden = !legs.length;
    const after = $('[data-after-line]');
    if (state.placed && !legs.length) { after.classList.add('ok'); after.textContent = state.placed; }
    else { after.classList.remove('ok'); after.innerHTML = `Баланс после ставки: <span class="num">${CORE && CORE.fmtAcc ? CORE.fmtAcc(state.balance - spend) : money(state.balance - spend)}</span> ${CUR()}`; }
    $$('.tabs [data-mode]').forEach((b) => b.setAttribute('aria-selected', b.dataset.mode === state.mode));
    $('.mbar').classList.toggle('mbar--on', legs.length > 0);
    floatSlip();
    railTop();
  }
  /* плавающий мини-купон на десктопе: виден, пока купон в правой колонке вне экрана */
  let slipSeen = true;
  function floatSlip() {
    const f = $('[data-fslip]');
    f.hidden = !(state.picks.length && !slipSeen && innerWidth > 1100);
  }
  new IntersectionObserver((es) => { slipSeen = es[0].isIntersecting; floatSlip(); }, { threshold: 0 }).observe($('#slip'));

  function setBalance(v) {
    state.balance = v; if (CORE) (CORE.setAccBalance ? CORE.setAccBalance(v, true) : CORE.setBalance(v, true));
    $$('[data-balance]').forEach((e) => { e.dataset.value = v; e.textContent = CORE && CORE.fmtAcc ? CORE.fmtAcc(v) : money(v); });
  }
  /* сменили счёт в шапке (здесь или в другой вкладке) — купон считает от нового баланса */
  document.addEventListener('tilt:account', () => {
    state.balance = accBal(); const cur = $('.stake span'); if (cur) cur.textContent = CUR();
    renderSlip(); syncMotdBet();
  });
  /* прогноз: из купона целиком или (only) один исход из Матча дня; билет печатает терминал купона (motion.js + fx.js) */
  function placeBet(only, source) {
    const legs = only ? legsNow().filter((l) => l.p === only) : legsNow(); if (!legs.length) return;
    const ex = !only && state.mode === 'express' && legs.length > 1;
    const amount = ex ? state.stake : state.stake * legs.length;
    if (!amount || amount > state.balance) return;
    const total = legs.reduce((a, l) => a * l.k, 1);
    const detail = {
      amount, odds: ex || legs.length === 1 ? +total.toFixed(2) : legs.map((l) => l.k), mode: ex ? 'express' : 'single',
      legs: legs.map((l) => ({ match: l.m.id, game: l.m.g, gameName: G[l.m.g], mark: gmark(l.m.g), ev: l.m.ev, stage: l.m.stage,
        when: l.m.st === 'live' ? `идёт, ${l.m.part.toLowerCase()}` : `${l.m.day ? 'завтра' : 'сегодня'} в ${l.m.time}`,
        pick: name(l.s ? l.m.b : l.m.a), vs: `${short(l.m.a)} — ${short(l.m.b)}`, odds: l.k })),
      source: source || 'slip', currency: CUR(),
    };
    setBalance(state.balance - amount);
    if (CORE) {
      const now = new Date(), p2 = (n) => String(n).padStart(2, '0');
      const one = (ls, amt, k) => CORE.addBet({ no: String(Math.floor(100000 + Math.random() * 899999)), at: now.toISOString(), time: `${p2(now.getHours())}:${p2(now.getMinutes())}`,
        mode: ls.length > 1 ? 'express' : 'single', amount: amt, cur: CUR(), odds: +k.toFixed(2), st: 'wait',
        legs: ls.map((l) => ({ m: l.m.id, g: l.m.g, ev: l.m.ev, stage: l.m.stage, a: l.m.a, b: l.m.b, side: l.s, odds: l.k })) });
      if (ex) one(legs, amount, total); else legs.forEach((l) => one([l], state.stake, l.k));
    }
    state.mybets = CORE ? CORE.active() : state.mybets + (ex ? 1 : legs.length); $$('[data-mybets]').forEach((e) => (e.textContent = state.mybets));
    state.placed = `Прогноз принят: ${money(amount)} ${CUR()}${ex || legs.length === 1 ? `, кф ${odd(total)}` : ''}`;
    state.picks = only ? state.picks.filter((p) => p !== only) : [];
    renderSlip();
    document.dispatchEvent(new CustomEvent('tilt:bet-placed', { detail }));
  }
  function railTop() {
    const r = $('.rail'); if (!r || innerWidth <= 1100) return;
    const top = $('.top').offsetHeight + 16;
    r.style.setProperty('--rail-top', Math.min(top, innerHeight - r.offsetHeight - 16) + 'px');
  }
  function sheet(open) {
    document.body.classList.toggle('sheet-open', open);
    $('.sheet-bg').hidden = !open;
    if (open) $('#stake').focus({ preventScroll: true });
  }

  /* ---------- чат и лента ставок ---------- */
  const CHAT = [['frost', 'Спириты на мираже всегда сильные, беру П1'], ['Марина', 'кто на NAVI вечером?'], ['lehamid', 'Liquid тащат лайн, 1.83 норм'], ['ne_tilt', 'экспресс из трёх собрал, держите кулаки'], ['AWP по пятницам', 'MOUZ вытянут второй пистолет'], ['volodya', 'T1 опять в позднюю игру уходят'], ['kot_v_sapogah', 'раздача сегодня во сколько?']];
  const BETS = [['frost', 'поставил', 2000, 'Team Spirit', 1.54], ['Марина', 'выиграла', 3120, 'Vitality'], ['ne_tilt', 'поставил', 500, 'экспресс из 3', 5.12], ['lehamid', 'выиграл', 1440, 'Gen.G'], ['volodya', 'поставил', 1000, 'T1', 2.10]];
  const bet = ([u, v, s, t, k]) => `<li class="bet${k ? '' : ' bet--won'}"><b>${u}</b> ${v} <span class="num">${k ? '' : '+'}${money(s)}</span> на ${t}${k ? `, кф <span class="num">${odd(k)}</span>` : ''}</li>`;
  const msg = ([u, t]) => `<li class="msg"><b>${u}</b>${t}</li>`;
  let ci = 4, bi = 3;
  function chatStep() {
    const ul = $('#msgs'); ul.insertAdjacentHTML('beforeend', msg(CHAT[ci++ % CHAT.length])); while (ul.children.length > 5) ul.firstElementChild.remove();
    const fb = $('#bets'); fb.insertAdjacentHTML('afterbegin', bet(BETS[bi++ % BETS.length])); fb.firstElementChild.classList.add('bet--new'); while (fb.children.length > 3) fb.lastElementChild.remove();
    $('[data-online]').textContent = money(930 + Math.floor(Math.random() * 30));
    railTop();
  }

  /* ---------- движение коэффициентов: число меняется, рядом маленькая стрелка ---------- */
  function wiggle() {
    const live = M.filter((m) => m.st === 'live');
    const hero = byId[HERO[game]];
    const m = hero.st === 'live' && Math.random() < 0.45 ? hero : live[Math.floor(Math.random() * live.length)];
    const s = Math.random() < 0.5 ? 0 : 1, d = (Math.random() < 0.5 ? -1 : 1) * (0.02 + Math.round(Math.random() * 4) * 0.01);
    m.o[s] = Math.max(1.05, +(m.o[s] + d).toFixed(2)); m.o[1 - s] = Math.max(1.05, +(m.o[1 - s] - d * 0.9).toFixed(2));
    [s, 1 - s].forEach((side, k) => $$(`[data-pick="${m.id}:${side}"]`).forEach((b) => {
      const up = k === 0 ? d > 0 : d < 0;
      const v = b.querySelector('.v, .pk-o');
      if (v.classList.contains('pk-o')) v.innerHTML = big(odd(m.o[side])); else v.textContent = odd(m.o[side]);
      b.classList.remove('up', 'down'); b.classList.add(up ? 'up' : 'down');
      b.querySelector('.dir').textContent = up ? '▲' : '▼';
      clearTimeout(b._t); b._t = setTimeout(() => { b.classList.remove('up', 'down'); b.querySelector('.dir').textContent = ''; }, 1800);
    }));
    if (state.picks.some((p) => p.startsWith(m.id + ':'))) renderSlip();
  }

  /* ---------- смена игры ---------- */
  function applyScene() {
    const el = $('#scene');
    el.dataset.game = game;
  }
  function setGame(g) {
    if (g === game || !SCENE[g]) return;
    game = g; filter = 'all'; motdPast = null;
    document.documentElement.dataset.game = g;
    applyScene(); renderTabs(); renderMotd(); renderLine(); renderResults();
    document.dispatchEvent(new CustomEvent('tilt:game', { detail: { game: g } }));
  }

  function sound() {
    const b = $('[data-sound-toggle]'), on = document.body.dataset.sound !== 'off';
    b.setAttribute('aria-pressed', on); b.innerHTML = I(on ? 'volume-2' : 'volume-x');
    b.title = on ? 'Звук включён' : 'Звук выключен';
  }

  /* ---------- старт ---------- */
  const q = new URLSearchParams(location.search);
  if (q.get('motion') === 'off') document.body.dataset.motion = 'off';
  game = SCENE[q.get('game')] ? q.get('game') : 'cs2';
  document.documentElement.dataset.game = game;
  applyScene(); renderTabs(); renderMotd(); renderLine(); renderResults(); sound();
  $('#msgs').innerHTML = CHAT.slice(0, 4).map(msg).join(''); $('#bets').innerHTML = BETS.slice(0, 3).map(bet).join('');
  { const cur = $('.stake span'); if (cur) cur.textContent = CUR(); }
  renderSlip(); railTop();
  addEventListener('resize', () => { railTop(); floatSlip(); });

  document.addEventListener('click', (e) => {
    const gb = e.target.closest('[data-game]:not(html):not(section)'); if (gb) { setGame(gb.dataset.game); return; }
    const o = e.target.closest('[data-pick]:not([disabled])');
    if (o) { const p = o.dataset.pick, id = p.split(':')[0]; const had = state.picks.includes(p); state.picks = state.picks.filter((x) => x.split(':')[0] !== id); if (!had) state.picks.push(p); state.placed = null; renderSlip(); return; }
    const x = e.target.closest('[data-x]'); if (x) { state.picks = state.picks.filter((p) => p !== x.dataset.x); renderSlip(); return; }
    const md = e.target.closest('[data-mode]'); if (md) { state.mode = md.dataset.mode; renderSlip(); return; }
    const qb = e.target.closest('[data-q]'); if (qb) { state.stake = +qb.dataset.q; $('#stake').value = money(state.stake); renderSlip(); return; }
    const fb = e.target.closest('[data-f]'); if (fb) { filter = fb.dataset.f; renderLine(); return; }
    if (e.target.closest('[data-cta]')) { placeBet(); return; }
    const pb = e.target.closest('[data-past]'); if (pb) { motdPast = pb.dataset.past === 'live' ? null : +pb.dataset.past; renderMotd(); const f = $(`#motd [data-past="${pb.dataset.past === 'live' ? 'live' : motdPast}"]`); if (f && pb.classList.contains('map')) f.focus(); return; }
    if (e.target.closest('[data-motd-bet]')) { const m = byId[HERO[game]], p = state.picks.find((x) => x.startsWith(m.id + ':')); if (p) placeBet(p, 'motd'); return; }
    if (e.target.closest('[data-fslip]')) { $('#slip').scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block: 'center' }); return; }
    if (e.target.closest('[data-sound-toggle]')) { document.body.dataset.sound = document.body.dataset.sound === 'off' ? 'on' : 'off'; sound(); return; }
    if (e.target.closest('[data-mbar]')) { sheet(true); return; }
    if (e.target.closest('[data-sheet-close]')) sheet(false);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('sheet-open')) sheet(false); });
  document.addEventListener('input', (e) => { if (e.target.id === 'stake') { state.stake = +e.target.value.replace(/\D/g, '') || 0; renderSlip(); } });

  /* секунды тикают только в таймере Матча дня и у бомбы; в ленте — минуты */
  setInterval(() => {
    $$('[data-cd]').forEach((e) => { let v = +e.dataset.cd - 1; if (v < 0 && e.dataset.loop) v = +e.dataset.loop; e.dataset.cd = v; e.textContent = clock(v, !e.dataset.loop); });
    $$('[data-cdm]').forEach((e) => { const v = +e.dataset.cdm - 1; e.dataset.cdm = v; e.textContent = inMin(v); });
    if (heroClock) {
      heroClock.v += heroClock.dir;
      if (heroClock.loop && heroClock.v < 0) heroClock.v = heroClock.loop;
      const c = $('#hero-clock'); if (c) c.textContent = clock(heroClock.v, heroClock.long);
    }
  }, 1000);
  if (!still()) { setInterval(wiggle, 2300); setInterval(chatStep, 4200); }
})();
