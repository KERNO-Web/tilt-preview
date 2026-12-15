/* TILT: профиль. Счета, журнал операций, пополнение демо-счёта раз в сутки, данные, пароль, свои ограничения.
   Журнал собирается из ставок и платежей, остаток после операции считается назад от текущего баланса. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), C = window.TILT_CORE, A = window.TILT_API, I = C.I, esc = C.esc;
  const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const two = (n) => String(n).padStart(2, '0'), hm = (t) => { const d = new Date(t); return `${d.getHours()}:${two(d.getMinutes())}`; };
  const dm = (t) => { const d = new Date(t); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
  const dayName = (t) => { const a = new Date(); a.setHours(0, 0, 0, 0); const n = Math.round((a - new Date(t).setHours(0, 0, 0, 0)) / 864e5); return n === 0 ? 'сегодня' : n === 1 ? 'вчера' : dm(t); };
  const S = { cur: C.account(), all: false };
  const F = (v) => C.fmtAcc(v, S.cur);

  function guest() {
    $('#pf-acct').innerHTML = ''; $('#pf-stats').innerHTML = '';
    $('#pf').className = 'wrap pf pf--guest';
    $('#pf').innerHTML = '<div class="mb-empty"><p><b>Войди, чтобы открыть профиль</b><br>Здесь счета, история операций и ограничения</p><a class="auth-go" href="login.html"><span>Войти</span></a></div>';
  }

  /* ---------- полоса ---------- */
  function band() {
    const u = C.user(), since = u.since ? new Date(u.since) : null, R = C.rating('week');
    $('#pf-acct').innerHTML = `<div class="mb-who">${I('user')}<span><b>${esc(u.login)}</b>${since ? `на TILT с ${dm(since)}` : 'игрок TILT'}</span></div><button class="mb-out" type="button" data-out>${I('log-out')}<span>Выйти</span></button>`;
    const k = (C.read('tilt:kyc', null) || {}).status || 'NONE';
    const K = { NONE: ['Не пройдена', 'Пройти'], DRAFT: ['Не отправлена', 'Продолжить'], PENDING: ['На проверке', 'Статус заявки'], VERIFIED: ['Пройдена', 'Документы'], REJECTED: ['Отклонена', 'Отправить заново'], RESUBMIT: ['Нужны документы', 'Дослать'] }[k] || ['Не пройдена', 'Пройти'];
    const box = (t, v, s) => `<div class="ms"><dt>${t}</dt><dd><b>${v}</b><span>${s}</span></dd></div>`;
    $('#pf-stats').innerHTML = box('Демо-счёт', `${C.money(C.balance())} DEMO`, 'для игры, не выводится')
      + box(`${C.coin('USDT', 20)}Счёт USDT`, `${C.fmtUsdt(C.usdt() / 100)} USDT`, '<a href="wallet.html">Пополнить или вывести</a>')
      + box('Верификация', K[0], `<a href="kyc.html">${K[1]}</a>`)
      + box('Рейтинг за неделю', R.inIt ? `${R.me.place} место` : 'Пока нет', '<a href="rating.html">Вся таблица</a>');
  }

  /* ---------- журнал ---------- */
  function ops() {
    const out = [], cur = S.cur;
    (C.myBets || []).filter((b) => b.cur === cur).forEach((b) => {
      const g = b.games.length === 1 ? b.games[0] : '', t = `${C.betTitle(b)}, № ${b.no}`;
      out.push({ ts: b.ts, k: 'Ставка', t, v: -b.amount, g });
      if (b.st === 'won' || b.st === 'void') out.push({ ts: b.ts + 130 * 6e4, k: b.st === 'won' ? 'Выигрыш' : 'Возврат', t, v: b.pay, g });
    });
    if (cur === 'USDT') (C.read('tilt:payments', []) || []).forEach((p) => {
      const net = { TRC20: 'TRC-20', ERC20: 'ERC-20', BEP20: 'BEP-20' }[p.network] || p.network, ts = Date.parse(p.createdAt);
      if (p.type === 'deposit' && p.credited) out.push({ ts, k: 'Пополнение', t: `${p.coin}, ${net}`, v: Number(p.credited.amount) / 100, coin: p.coin });
      if (p.type === 'withdrawal' && !p._released) out.push({ ts, k: 'Вывод', t: `${p.coin}, ${net}`, v: -Number(p.amount.amount) / 100, coin: p.coin });
    });
    else {
      C.refills().forEach((ts) => out.push({ ts: C.demoTime(ts), k: 'Пополнение демо-счёта', t: 'раз в сутки', v: C.REFILL.sum, ic: 'gift' }));
      out.push({ ts: Date.parse(C.user().since) || 0, k: 'Бонус за регистрацию', t: 'на старт', v: C.START_BALANCE, ic: 'gift' });
    }
    out.sort((a, b) => b.ts - a.ts);
    let bal = C.accBalance(cur);
    out.forEach((o) => { o.bal = bal; bal = Math.round((bal - o.v) * 100) / 100; });
    return out;
  }
  function journal() {
    const all = ops(), rows = S.all ? all : all.slice(0, 10);
    $('#pf-seg').innerHTML = ['DEMO', 'USDT'].map((a) => `<button type="button" data-cur-j="${a}" aria-pressed="${a === S.cur}">${a === 'USDT' ? C.coin('USDT', 18) : ''}${a}</button>`).join('');
    $('#pf-ops').innerHTML = rows.length ? `<ul class="op">${rows.map((o) => `<li><span class="op-i">${o.coin ? C.coin(o.coin, 32) : o.ic ? I(o.ic) : o.g ? C.gmark(o.g) : I('ticket')}</span>
      <p class="op-k"><b>${o.k}</b><span>${esc(o.t)}</span></p><p class="op-d">${dayName(o.ts)}, ${hm(o.ts)}</p>
      <p class="op-v${o.v > 0 ? ' is-plus' : ''}"><b>${o.v > 0 ? '+' : '−'}${F(Math.abs(o.v))}</b><span>на счёте ${F(o.bal)}</span></p></li>`).join('')}</ul>
      ${all.length > rows.length ? `<button type="button" class="pf-more" data-more>Показать ещё ${all.length - rows.length}</button>` : ''}`
      : `<p class="pf-none">Операций со счёта ${S.cur} пока нет</p>`;
  }

  /* ---------- правая панель ---------- */
  function refill() {
    const R = C.REFILL, last = C.refills()[0], wait = last && Date.now() - last < 864e5;
    const txt = C.canRefill() ? `На счёте меньше ${R.below} DEMO, можно взять ${C.money(R.sum)}` : wait ? `Следующее пополнение ${dayName(last + 864e5) === 'сегодня' ? 'сегодня' : 'завтра'} в ${hm(last + 864e5)}` : `Откроется, когда на счёте останется меньше ${R.below} DEMO. Раз в сутки`;
    $('#pf-refill').innerHTML = `<h2>Пополнить демо-счёт</h2><p>${txt}</p><button type="button" class="wl-go" data-refill ${C.canRefill() ? '' : 'disabled'}><span>Взять ${C.money(R.sum)} DEMO</span></button>`;
  }
  function limits() {
    const br = C.breakUntil(), o = [[0, 'Нет'], [500, '500'], [1000, '1 000'], [5000, '5 000']], u = [[0, 'Нет'], [10, '10'], [50, '50'], [100, '100']];
    const row = (a, list) => `<div class="pf-lim" role="group" aria-label="Лимит ${a}"><span>${a}</span><div>${list.map(([v, t]) => `<button type="button" data-lim="${a}:${v}" aria-pressed="${C.dayLimit(a) === v}">${t}</button>`).join('')}</div></div>`;
    $('#pf-limits').innerHTML = `<h2>Ограничения</h2><p>Сколько можно поставить за сутки</p>${row('DEMO', o)}${row('USDT', u)}
      <p class="pf-br-t">${br ? `Перерыв до ${dm(br)}, ${hm(br)}. Ставки закрыты, счета и вывод работают` : 'Перерыв от ставок. Отменить его раньше срока нельзя'}</p>
      ${br ? '' : `<div class="pf-br">${S.ask ? `<button type="button" class="wl-ghost wl-ghost--hi" data-break-ok>Да, закрыть ставки ${S.ask === 1 ? 'на сутки' : 'на неделю'}</button><button type="button" class="wl-ghost" data-break="0">Отмена</button>` : '<button type="button" class="wl-ghost" data-break="1">На сутки</button><button type="button" class="wl-ghost" data-break="7">На неделю</button>'}</div>`}`;
  }
  function page() {
    const u = C.user();
    $('#pf').innerHTML = `<section class="pf-main" aria-labelledby="pf-ops-h"><div class="pf-h"><h2 class="h2" id="pf-ops-h">Операции</h2><div class="seg" id="pf-seg" role="group" aria-label="Счёт"></div></div><div id="pf-ops" aria-live="polite"></div></section>
      <aside class="pf-side" aria-label="Настройки">
        <section id="pf-refill" aria-live="polite"></section>
        <section id="pf-limits" aria-live="polite"></section>
        <section><h2>Вход</h2><dl class="pf-data"><div><dt>Логин</dt><dd>${esc(u.login)}</dd></div><div><dt>Почта</dt><dd>${esc(u.mail || 'не указана')}</dd></div></dl>
          <button type="button" class="wl-ghost" data-pass aria-expanded="false" aria-controls="pf-pass">Сменить пароль</button>
          <form id="pf-pass" novalidate hidden>
            <div class="fld"><label for="p-cur">Текущий пароль</label><input id="p-cur" type="password" autocomplete="current-password" aria-describedby="p-cur-h"><p class="fld-h err" id="p-cur-h"></p></div>
            <div class="fld"><label for="p-new">Новый пароль</label><input id="p-new" type="password" autocomplete="new-password" placeholder="от 8 знаков" aria-describedby="p-new-h"><p class="fld-h err" id="p-new-h"></p></div>
            <button class="wl-go" type="submit"><span>Сохранить пароль</span></button></form>
          <p class="pf-ok" id="pf-ok" role="status"></p></section>
      </aside>`;
    journal(); refill(); limits();
  }
  function draw() { if (!C.user()) { guest(); return; } $('#pf').className = 'wrap pf'; band(); page(); }

  document.addEventListener('click', (e) => {
    const t = e.target, q = (s) => t.closest(s);
    if (q('[data-out]')) { A.post('/api/auth/logout'); C.signOut(); draw(); scrollTo(0, 0); return; }
    if (q('[data-cur-j]')) { S.cur = q('[data-cur-j]').dataset.curJ; S.all = false; journal(); $(`[data-cur-j="${S.cur}"]`).focus(); return; }
    if (q('[data-more]')) { S.all = true; journal(); return; }
    if (q('[data-refill]')) { if (C.refill()) { band(); journal(); refill(); } return; }
    if (q('[data-lim]')) { const [a, v] = q('[data-lim]').dataset.lim.split(':'); C.setDayLimit(a, +v); limits(); $(`[data-lim="${a}:${v}"]`).focus(); return; }
    if (q('[data-break-ok]')) { C.setBreak(S.ask * 864e5); S.ask = 0; limits(); return; }
    if (q('[data-break]')) { S.ask = +q('[data-break]').dataset.break; limits(); const b = $('[data-break-ok]') || $('[data-break]'); if (b) b.focus(); return; }
    if (q('[data-pass]')) { const f = $('#pf-pass'); f.hidden = !f.hidden; q('[data-pass]').setAttribute('aria-expanded', String(!f.hidden)); $('#pf-ok').textContent = ''; if (!f.hidden) $('#p-cur').focus(); }
  });
  document.addEventListener('submit', async (e) => {
    if (e.target.id !== 'pf-pass') return; e.preventDefault();
    const f = e.target, cur = $('#p-cur'), nx = $('#p-new'), err = (i, m) => { $('#' + i.id + '-h').textContent = m; i.closest('.fld').classList.toggle('is-err', !!m); i.setAttribute('aria-invalid', String(!!m)); };
    err(cur, cur.value ? '' : 'Введи текущий пароль'); err(nx, nx.value.length >= 8 ? '' : 'Пароль от 8 знаков');
    const bad = f.querySelector('[aria-invalid="true"]'); if (bad) { bad.focus(); return; }
    const b = $('.wl-go', f); b.disabled = true;
    const r = await A.post('/api/auth/password', { current: cur.value, next: nx.value }); b.disabled = false;
    if (!r.ok) { const i = r.error.field === 'current' ? cur : nx; err(i, r.error.message); i.focus(); return; }
    f.reset(); f.hidden = true; $('[data-pass]').setAttribute('aria-expanded', 'false'); $('#pf-ok').textContent = 'Пароль изменён'; $('[data-pass]').focus();
  });
  document.addEventListener('tilt:account', () => { if (!C.user()) return; S.cur = C.account(); S.all = false; journal(); });
  addEventListener('storage', (e) => { if (/^tilt:(user|balance|bets|payments|kyc|limit|break)/.test(e.key || '')) location.reload(); });
  draw();
})();
