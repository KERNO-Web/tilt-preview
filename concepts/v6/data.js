/* TILT v6: выдуманная, но правдоподобная линия для макета. Сейчас у игрока 18:40.
   Команды с логотипом берут картинку из ../v5/logos, остальные показываются монограммой. */
window.TILT_DATA = (function () {
  'use strict';
  const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const DATE = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getDate() + ' ' + MON[d.getMonth()]; };
  const DAY = (n) => (n === 0 ? 'сегодня' : n === 1 ? 'завтра' : DATE(n));
  const T = {
    navi: ['NAVI', 1], vitality: ['Vitality', 1], spirit: ['Spirit', 1], mouz: ['MOUZ', 1], faze: ['FaZe', 1], g2: ['G2', 1],
    furia: ['FURIA', 1], falcons: ['Falcons', 1], mongolz: ['MongolZ', 1], astralis: ['Astralis', 1], liquid: ['Liquid', 1],
    aurora: ['Aurora', 1], t1: ['T1', 1], geng: ['Gen.G', 1],
  };
  // матч: [id, команда 1, команда 2, время, день (0 сегодня, 1 завтра), BO, кэф П1, кэф П2, ещё рынков, закрыт]
  const m = (id, a, b, time, day, bo, k1, k2, more, closed) => ({ id, a, b, time, day, bo, k1, k2, more, closed: !!closed });
  const GAMES = {
    cs2: {
      name: 'CS2',
      motd: { tour: 'IEM Katowice 2027', match: m('c1', 'spirit', 'faze', '19:30', 0, 3, 2.68, 1.38, 3) },
      tours: [
        { name: 'IEM Katowice 2027, плей-ин', matches: [
          m('c2', 'furia', 'astralis', '21:00', 0, 3, 1.53, 2.46, 3),
          m('c3', 'vitality', 'mouz', '23:30', 0, 3, 1.47, 2.62, 5),
        ] },
        { name: 'BLAST Bounty 2027', matches: [
          m('c4', 'navi', 'mongolz', '18:40', 0, 1, 1.85, 1.92, 2, true),
          m('c5', 'g2', 'falcons', '15:00', 1, 3, 1.96, 1.81, 3),
          m('c6', 'liquid', 'aurora', '17:30', 1, 3, 2.20, 1.62, 3),
        ] },
        { name: 'ESL Pro League S25', matches: [
          m('c7', 'faze', 'aurora', '19:00', 1, 3, 1.74, 2.02, 3),
          m('c8', 'furia', 'mongolz', '21:30', 1, 3, 2.35, 1.55, 3),
          m('c9', 'navi', 'astralis', '23:00', 1, 3, 1.58, 2.34, 3),
          m('c10', 'mouz', 'falcons', '01:00', 2, 3, 2.12, 1.71, 3),
        ] },
      ],
      live: [
        { id: 'cl1', tour: 'ESL Pro League S25', a: 'aurora', b: 'astralis', sc: '1:0', part: 'карта 2' },
        { id: 'cl2', tour: 'ESL Pro League S25', a: 'liquid', b: 'g2', sc: '0:0', part: 'карта 1' },
      ],
      results: [
        ['вчера, 22:30', 'vitality', 2, 0, 'furia', { win: 2840 }],
        ['вчера, 20:00', 'mouz', 1, 2, 'spirit'],
        ['вчера, 17:00', 'faze', 2, 1, 'liquid'],
        [DATE(-2), 'g2', 0, 2, 'navi', { lost: true }],
        [DATE(-2), 'falcons', 2, 1, 'astralis'],
      ],
    },
    dota: {
      name: 'Dota 2',
      motd: { tour: 'DreamLeague S27', match: m('d1', 'spirit', 'falcons', '20:00', 0, 3, 1.94, 1.86, 4) },
      tours: [
        { name: 'DreamLeague S27', matches: [
          m('d2', 'liquid', 'mouz', '22:30', 0, 3, 1.66, 2.18, 4),
          m('d3', 'navi', 'aurora', '14:00', 1, 3, 2.04, 1.74, 4),
        ] },
        { name: 'PGL Wallachia S6', matches: [
          m('d4', 'falcons', 'aurora', '16:00', 1, 3, 1.58, 2.32, 3),
          m('d5', 'spirit', 'navi', '18:30', 1, 3, 1.52, 2.44, 3),
          m('d6', 'mouz', 'liquid', '21:00', 1, 3, 2.28, 1.61, 3),
        ] },
        { name: 'European Pro League S28', matches: [
          m('d7', 'mouz', 'spirit', '19:00', 2, 3, 2.60, 1.47, 2),
          m('d8', 'falcons', 'liquid', '21:30', 2, 3, 1.88, 1.92, 2),
        ] },
      ],
      live: [
        { id: 'dl1', tour: 'DreamLeague S27', a: 'aurora', b: 'navi', sc: '1:0', part: 'игра 2' },
      ],
      results: [
        ['вчера, 21:00', 'falcons', 2, 1, 'liquid'],
        ['вчера, 18:00', 'spirit', 2, 0, 'aurora', { win: 3120 }],
        ['вчера, 15:00', 'navi', 0, 2, 'falcons'],
        [DATE(-2), 'mouz', 2, 1, 'aurora'],
        [DATE(-2), 'navi', 1, 2, 'mouz', { lost: true }],
      ],
    },
    lol: {
      name: 'LoL',
      motd: { tour: 'LEC Winter 2027', match: m('l1', 'g2', 'vitality', '19:00', 0, 1, 1.62, 2.28, 3) },
      tours: [
        { name: 'LEC Winter 2027', matches: [
          m('l2', 'navi', 'vitality', '21:00', 0, 1, 2.05, 1.76, 3),
          m('l3', 'g2', 'navi', '20:00', 1, 1, 1.45, 2.70, 3),
        ] },
        { name: 'LCK Cup 2027', matches: [
          m('l4', 't1', 'geng', '11:00', 1, 3, 2.14, 1.69, 5),
        ] },
        { name: 'CBLOL 2027', matches: [
          m('l7', 'liquid', 'furia', '23:00', 1, 3, 1.83, 1.97, 3),
        ] },
        { name: 'First Stand 2027', matches: [
          m('l5', 't1', 'g2', '13:30', 2, 3, 1.31, 3.35, 5),
          m('l6', 'geng', 'liquid', '16:30', 2, 3, 1.24, 3.90, 4),
        ] },
      ],
      live: [
        { id: 'll1', tour: 'CBLOL 2027', a: 'liquid', b: 'furia', sc: '1:1', part: 'игра 3' },
      ],
      results: [
        ['вчера, 21:00', 'g2', 1, 0, 'navi', { win: 810 }],
        ['вчера, 20:00', 'navi', 0, 1, 'vitality'],
        ['вчера, 13:00', 't1', 2, 1, 'geng'],
        [DATE(-2), 'geng', 2, 0, 't1'],
        [DATE(-2), 'liquid', 0, 2, 'furia', { lost: true }],
      ],
    },
  };
  const ACC = {
    DEMO: { bal: 9500, stake: 500, quick: [100, 250, 500, 1000], dec: 0 },
    USDT: { bal: 42.5, stake: 5, quick: [1, 5, 10, 25], dec: 2 },
  };
  return { T, GAMES, ACC, DAY, DATE, NOW: '18:40' };
})();
