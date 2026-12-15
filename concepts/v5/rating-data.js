/* Рейтинг: игроки макета. Строка: логин, ставок, угадано, итог в DEMO, любимая игра. Свой игрок считается по его ставкам (bets.js). */
(function () {
  'use strict';
  const C = window.TILT_CORE, MIN = 5;
  const P = {
    week: { name: 'Неделя', rows: [
      ['gleb.k', 31, 21, 18420, 'cs2'], ['lera.mid', 18, 13, 12960, 'lol'], ['big_daddy', 24, 15, 9315, 'dota'], ['anton.tsky', 12, 9, 7740, 'cs2'], ['shadowfox', 27, 16, 6180, 'cs2'],
      ['tilted_again', 9, 6, 4455, 'lol'], ['sanya_ohota', 15, 9, 3890, 'dota'], ['nikita_entry', 11, 7, 2975, 'cs2'], ['polina_sup', 8, 5, 2240, 'lol'], ['retro_gamer', 14, 8, 1860, 'dota'],
      ['dasha.supp', 10, 5, 1410, 'lol'], ['alex.stone', 6, 4, 1225, 'cs2'], ['viper', 13, 7, 980, 'dota'], ['ivan.roam', 7, 4, 640, 'dota'], ['kotik_carry', 5, 3, 315, 'lol'],
    ] },
    month: { name: 'Месяц', rows: [
      ['lera.mid', 74, 49, 41280, 'lol'], ['gleb.k', 96, 58, 37950, 'cs2'], ['sanya_ohota', 61, 38, 22405, 'dota'], ['shadowfox', 88, 49, 17630, 'cs2'], ['big_daddy', 70, 39, 14120, 'dota'],
      ['alex.stone', 42, 25, 11875, 'cs2'], ['polina_sup', 37, 22, 8460, 'lol'], ['anton.tsky', 33, 20, 7290, 'cs2'], ['viper', 51, 28, 5915, 'dota'], ['tilted_again', 46, 24, 4380, 'lol'],
      ['nikita_entry', 29, 16, 3105, 'cs2'], ['retro_gamer', 40, 21, 2480, 'dota'], ['kotik_carry', 22, 12, 1930, 'lol'], ['dasha.supp', 26, 13, 1150, 'lol'], ['ivan.roam', 19, 10, 720, 'dota'],
    ] },
  };
  P.all = { name: 'Всё время', rows: [
    ['gleb.k', 412, 241, 128640, 'cs2'], ['lera.mid', 305, 186, 117200, 'lol'], ['sanya_ohota', 288, 167, 74510, 'dota'], ['big_daddy', 340, 188, 61980, 'dota'], ['shadowfox', 367, 199, 55325, 'cs2'],
    ['polina_sup', 190, 112, 40870, 'lol'], ['alex.stone', 174, 101, 33640, 'cs2'], ['anton.tsky', 151, 88, 29415, 'cs2'], ['viper', 226, 121, 21760, 'dota'], ['tilted_again', 203, 107, 16090, 'lol'],
    ['nikita_entry', 138, 74, 11520, 'cs2'], ['retro_gamer', 165, 86, 8245, 'dota'], ['dasha.supp', 97, 51, 5370, 'lol'], ['kotik_carry', 84, 44, 3160, 'lol'], ['ivan.roam', 71, 36, 1280, 'dota'],
  ] };

  /* свой результат: рассчитанные ставки со счёта DEMO */
  function mine() {
    const u = C.user(); if (!u) return null;
    const done = (C.myBets || []).filter((b) => b.cur === 'DEMO' && (b.st === 'won' || b.st === 'lost'));
    const cnt = {}; done.forEach((b) => b.games.forEach((g) => (cnt[g] = (cnt[g] || 0) + 1)));
    return { login: u.login, n: done.length, win: done.filter((b) => b.st === 'won').length, net: done.reduce((a, b) => a + (b.st === 'won' ? b.pay : 0) - b.amount, 0),
      g: Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0] || 'cs2', me: true };
  }
  C.rating = (per) => {
    const me = mine(), rows = P[per].rows.map(([login, n, win, net, g]) => ({ login, n, win, net, g }));
    const inIt = !!me && me.n >= MIN; if (inIt) rows.push(me);
    rows.sort((a, b) => b.net - a.net).forEach((r, i) => (r.place = i + 1));
    return { rows, me, inIt, MIN };
  };
  C.ratingPeriods = Object.entries(P).map(([k, v]) => [k, v.name]);
})();
