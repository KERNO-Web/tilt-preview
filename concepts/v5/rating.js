/* TILT: рейтинг игроков по чистому выигрышу в DEMO */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s), C = window.TILT_CORE, M = C.money, esc = C.esc;
  let per = 'week';
  const sg = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${M(Math.abs(v))}`;
  function draw() {
    const R = C.rating(per), me = R.me, i = R.inIt ? me.place - 1 : -1, up = i > 0 ? R.rows[i - 1] : null;
    $('#rt-per').innerHTML = C.ratingPeriods.map(([k, t]) => `<button type="button" data-per="${k}" aria-pressed="${k === per}">${t}</button>`).join('');
    const box = (t, v, s) => `<div class="ms"><dt>${t}</dt><dd>${v ? `<b>${v}</b>` : ''}<span>${s}</span></dd></div>`;
    $('#rt-me').innerHTML = !me
      ? box('Твоё место', '', '<a class="rt-in" href="login.html">Войди</a>, чтобы попасть в рейтинг')
      : !R.inIt ? box('Твоё место', '', `Рассчитано ${me.n} из ${R.MIN} ставок, после пятой появится место`)
      : box('Твоё место', me.place, `из ${R.rows.length}`) + box('Твой итог', `${sg(me.net)} DEMO`, `угадано ${me.win} из ${me.n}`)
        + (up ? box('До следующего места', `${M(up.net - me.net)} DEMO`, `впереди ${esc(up.login)}`) : box('До следующего места', '', 'выше никого нет'));
    $('#rt-list').innerHTML = `<table class="rtt"><thead><tr><th scope="col">Место</th><th scope="col">Игрок</th><th scope="col" class="rtt-g">Чаще ставит на</th><th scope="col" class="r rtt-n">Ставок</th><th scope="col" class="r">Угадано</th><th scope="col" class="r">Итог, DEMO</th></tr></thead><tbody>${R.rows.map((r) =>
      `<tr class="${r.place < 4 ? 'is-top' : ''}${r.me ? ' is-me' : ''}"><td><b class="rtt-p">${r.place}</b></td><th scope="row">${esc(r.login)}${r.me ? ' <span class="rtt-me">ты</span>' : ''}</th>
        <td class="rtt-g"><span>${C.gmark(r.g)}${C.GAME[r.g]}</span></td><td class="r rtt-n">${r.n}</td><td class="r">${Math.round(r.win / r.n * 100)}%</td><td class="r"><b class="rtt-s${r.net < 0 ? ' is-minus' : ''}">${sg(r.net)}</b></td></tr>`).join('')}</tbody></table>`;
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-per]'); if (b) { per = b.dataset.per; draw(); const n = $(`[data-per="${per}"]`); if (n) n.focus(); } });
  draw();
})();
