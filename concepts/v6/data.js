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
    monte: ['Monte', 0, 'MN'], big: ['BIG', 0, 'BG'], sashi: ['Sashi', 0, 'SA'], nemiga: ['Nemiga', 0, 'NM'],
    tundra: ['Tundra', 0, 'TU'], betboom: ['BetBoom', 0, 'BB'], gg: ['Gladiators', 0, 'GG'], xg: ['Xtreme', 0, 'XG'],
    pari: ['PARIVISION', 0, 'PV'], og: ['OG', 0, 'OG'], secret: ['Secret', 0, 'TS'], nigma: ['Nigma', 0, 'NG'],
    fnc: ['Fnatic', 0, 'FN'], kc: ['Karmine', 0, 'KC'], mkoi: ['MKOI', 0, 'MK'], th: ['Heretics', 0, 'TH'],
    hle: ['HLE', 0, 'HL'], c9: ['Cloud9', 0, 'C9'], fly: ['FlyQuest', 0, 'FQ'], dig: ['Dignitas', 0, 'DG'], kt: ['KT', 0, 'KT'], dk: ['Dplus KIA', 0, 'DK'], bfx: ['BNK FearX', 0, 'BF'],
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
        { name: 'ESL Challenger League S50', matches: [
          m('c7', 'monte', 'big', '19:00', 1, 3, 1.74, 2.02, 1),
          m('c8', 'sashi', 'nemiga', '21:30', 1, 3, 2.35, 1.55, 1),
          m('c9', 'navi', 'astralis', '23:00', 1, 3, 1.58, 2.34, 3),
          m('c10', 'mouz', 'falcons', '01:00', 2, 3, 2.12, 1.71, 3),
        ] },
      ],
      live: [
        { id: 'cl1', tour: 'ESL Challenger League S50', a: 'aurora', b: 'monte', sc: '1:0', part: 'карта 2' },
        { id: 'cl2', tour: 'ESL Challenger League S50', a: 'big', b: 'nemiga', sc: '0:0', part: 'карта 1' },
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
          m('d2', 'liquid', 'tundra', '22:30', 0, 3, 1.66, 2.18, 4),
          m('d3', 'betboom', 'aurora', '14:00', 1, 3, 2.04, 1.74, 4),
        ] },
        { name: 'PGL Wallachia S6', matches: [
          m('d4', 'gg', 'xg', '19:15', 0, 3, 1.58, 2.32, 3),
          m('d5', 'pari', 'navi', '21:45', 0, 3, 1.88, 1.92, 3),
          m('d6', 'og', 'liquid', '16:00', 1, 3, 2.60, 1.47, 3),
        ] },
        { name: 'European Pro League S28', matches: [
          m('d7', 'nigma', 'secret', '20:30', 0, 3, 2.10, 1.70, 2),
          m('d8', 'tundra', 'og', '18:00', 1, 3, 1.52, 2.44, 2),
          m('d9', 'secret', 'gg', '20:30', 1, 3, 2.28, 1.61, 2),
        ] },
      ],
      live: [
        { id: 'dl1', tour: 'DreamLeague S27', a: 'aurora', b: 'og', sc: '1:0', part: 'игра 2' },
      ],
      results: [
        ['вчера, 21:00', 'falcons', 2, 1, 'tundra'],
        ['вчера, 18:00', 'spirit', 2, 0, 'betboom', { win: 3120 }],
        ['вчера, 15:00', 'liquid', 0, 2, 'aurora'],
        [DATE(-2), 'xg', 2, 1, 'gg'],
        [DATE(-2), 'navi', 1, 2, 'pari', { lost: true }],
      ],
    },
    lol: {
      name: 'LoL',
      motd: { tour: 'LEC Winter 2027', match: m('l1', 'g2', 'fnc', '19:00', 0, 1, 1.62, 2.28, 3) },
      tours: [
        { name: 'LEC Winter 2027', matches: [
          m('l2', 'vitality', 'kc', '20:00', 0, 1, 2.05, 1.76, 3),
          m('l3', 'mkoi', 'th', '21:00', 0, 1, 1.90, 1.90, 3),
        ] },
        { name: 'LCK Cup 2027', matches: [
          m('l4', 't1', 'geng', '11:00', 1, 3, 2.14, 1.69, 5),
          m('l5', 'hle', 'kt', '13:30', 1, 3, 1.44, 2.74, 5),
          m('l6', 'dk', 'bfx', '16:00', 1, 3, 1.31, 3.35, 4),
        ] },
        { name: 'LTA North 2027', matches: [
          m('l7', 'liquid', 'c9', '23:00', 1, 3, 1.83, 1.97, 3),
          m('l8', 'fly', 'dig', '01:30', 2, 3, 1.36, 3.05, 2),
        ] },
      ],
      live: [
        { id: 'll1', tour: 'LTA North 2027', a: 'fly', b: 'c9', sc: '1:1', part: 'игра 3' },
        { id: 'll2', tour: 'LTA North 2027', a: 'dig', b: 'liquid', sc: '0:0', part: 'игра 1' },
      ],
      results: [
        ['вчера, 21:00', 'g2', 1, 0, 'mkoi', { win: 810 }],
        ['вчера, 20:00', 'fnc', 0, 1, 'vitality'],
        ['вчера, 13:00', 't1', 2, 1, 'hle'],
        [DATE(-2), 'geng', 2, 0, 'dk'],
        [DATE(-2), 'kt', 0, 2, 'bfx', { lost: true }],
      ],
    },
  };
  const ACC = {
    DEMO: { bal: 9500, stake: 500, quick: [100, 250, 500, 1000], dec: 0 },
    USDT: { bal: 42.5, stake: 5, quick: [1, 5, 10, 25], dec: 2 },
  };
  return { T, GAMES, ACC, DAY, DATE, NOW: '18:40' };
})();
