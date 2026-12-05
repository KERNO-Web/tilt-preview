/* TILT v5: общее для всех страниц концепта — хранилище демо (баланс, ставки, игрок) в localStorage,
   таймер сессии в шапке, кнопка входа или имя игрока в шапке, нижнее меню телефона.
   Грузится до app.js / auth.js / bets.js. Страница называет себя в body[data-page] = bets | mybets | auth.
   Это концепт: настоящая регистрация и ставки будут на сервере (docs/SPEC.md), здесь только браузер. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const K = { bal: 'tilt:balance', bets: 'tilt:bets', user: 'tilt:user', start: 'tilt:session-start' };
  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* приватный режим: живём без памяти */ } };
  const fmt = new Intl.NumberFormat('ru-RU');
  const money = (n) => fmt.format(Math.round(n)).replace(/\s/g, ' ');
  const I = (n, c = 'ic') => `<svg class="${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(window.TILT_ICONS || {})[n] || ''}</svg>`;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* команды, игры и их краски — для страниц без app.js (на главной свои данные в app.js) */
  const TEAMS = {
    navi: ['NAVI', 1], vitality: ['Vitality', 1], spirit: ['Team Spirit', 1, 'Spirit'], mouz: ['MOUZ', 1], faze: ['FaZe', 1], g2: ['G2', 1],
    furia: ['FURIA', 1], falcons: ['Falcons', 1], mongolz: ['The MongolZ', 1, 'MongolZ'], astralis: ['Astralis', 1], liquid: ['Team Liquid', 1, 'Liquid'],
    aurora: ['Aurora', 1], t1: ['T1', 1], geng: ['Gen.G', 1], tundra: ['Tundra', 0, 'Tundra', 'TU'], betboom: ['BetBoom', 0, 'BetBoom', 'BB'], hle: ['Hanwha Life', 0, 'HLE', 'HL'], kt: ['KT Rolster', 0, 'KT', 'KT'],
  };
  const GAME = { cs2: 'CS2', dota: 'Dota 2', lol: 'LoL' };
  const GCOL = { cs2: '#FF7A2A', dota: '#F0444B', lol: '#9C7FF0' };
  const GICON = {
    cs2: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20zM8.2 10.4a3.8 3.8 0 0 1 7.6 0v.6H8.2zM8.6 12h6.8v1.3c0 1.3-1.5 2.1-3.4 2.1s-3.4-.8-3.4-2.1zM5.6 19.3c.9-2.2 3-3.3 6.4-3.3s5.5 1.1 6.4 3.3a10 10 0 0 1-12.8 0z',
    dota: 'M3 3h18v18H3zM5 15.6 15.6 5H19v3.4L8.4 19H5zM5 5h4.4L5 9.4zM19 19h-4.4l4.4-4.4z',
    lol: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20zM12 4a8 8 0 1 1 0 16a8 8 0 1 1 0-16zM8.6 6h3v9.3h4.9L15 18H8.6z',
  };
  const gmark = (g) => (g === 'all'
    ? '<span class="gmark gmark--all" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span>'
    : `<svg class="gmark" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${GICON[g]}"/></svg>`);
  const tname = (k) => TEAMS[k][0], tshort = (k) => TEAMS[k][2] || TEAMS[k][0];
  const logo = (k, size) => (TEAMS[k][1]
    ? `<img class="logo" src="logos/${k}.png" alt="" width="${size}" height="${size}">`
    : `<span class="mono" style="width:${size}px;height:${size}px" aria-hidden="true">${TEAMS[k][3]}</span>`);
  const plural = (n, one, few, many) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; };

  const START_BALANCE = 10000;   // демо-бонус при регистрации (в проде — из настроек админки)
  const SEED_ACTIVE = 3;         // активные ставки из заглушки «Мои ставки» (bets.js)

  const core = {
    money, I, esc, START_BALANCE, TEAMS, GAME, GCOL, gmark, tname, tshort, logo, plural,
    balance: () => read(K.bal, START_BALANCE),
    setBalance(v, quiet) { write(K.bal, Math.max(0, Math.round(v))); if (!quiet) paintBalance(); },   // quiet: цифру в шапке крутит fx.js
    bets: () => read(K.bets, []),
    addBet(b) { const all = read(K.bets, []); all.unshift(b); write(K.bets, all.slice(0, 50)); paintCount(); },
    active: () => SEED_ACTIVE + read(K.bets, []).length,
    user: () => read(K.user, null),
    setUser(u) { write(K.user, u); paintAcct(); renderMnav(); },
    signOut() { try { localStorage.removeItem(K.user); } catch (e) { /* нет памяти */ } paintAcct(); renderMnav(); },
  };
  window.TILT_CORE = core;

  function paintBalance() {
    const v = core.balance();
    $$('[data-balance]').forEach((e) => { e.dataset.value = v; e.textContent = money(v); });
  }
  function paintCount() { const n = core.active(); $$('[data-mybets]').forEach((e) => (e.textContent = n)); }

  /* шапка: гость — «Войти», игрок — его логин (ведёт в «Мои ставки», там же выход) */
  function paintAcct() {
    const u = core.user();
    $$('[data-acct]').forEach((a) => {
      if (u) { a.href = 'bets.html'; a.className = 'acct acct--in'; a.innerHTML = `${I('user')}<span>${esc(u.login)}</span>`; a.setAttribute('aria-label', `Игрок ${u.login}, мои ставки`); }
      else { a.href = 'login.html'; a.className = 'acct'; a.innerHTML = `${I('log-in')}<span>Войти</span>`; a.removeAttribute('aria-label'); }
    });
  }

  /* нижнее меню телефона: одно на все страницы */
  function renderMnav() {
    const nav = $('#mnav'); if (!nav) return;
    const page = document.body.dataset.page, u = core.user();
    const items = [
      ['bets', 'index.html', 'Ставки', 'ticket'],
      ['mybets', 'bets.html', 'Мои ставки', 'receipt-text', `<span class="n" data-mybets>${core.active()}</span>`],
      u ? ['auth', 'bets.html#acct', esc(u.login), 'user'] : ['auth', 'login.html', 'Войти', 'log-in'],
    ];
    nav.innerHTML = items.map(([id, href, t, ic, extra]) => `<a href="${href}"${id === page ? ' aria-current="page"' : ''}>${I(ic)}<span>${t}</span>${extra || ''}</a>`).join('');
  }

  /* таймер сессии: идёт с первого захода в этой вкладке, общий для всех страниц */
  function session() {
    const el = $$('[data-up]'); if (!el.length) return;
    let start = 0;
    try { start = +sessionStorage.getItem(K.start); if (!start) { start = Date.now() - 1450 * 1000; sessionStorage.setItem(K.start, start); } } catch (e) { start = Date.now() - 1450 * 1000; }
    const pad = (n) => String(n).padStart(2, '0');
    const tick = () => { const s = Math.floor((Date.now() - start) / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
      el.forEach((e) => { e.dataset.up = s; e.textContent = h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`; }); };
    tick(); setInterval(tick, 1000);
  }

  paintBalance(); paintCount(); paintAcct(); renderMnav(); session();
  /* другая вкладка поставила или вошла — подтянуть */
  addEventListener('storage', (e) => { if (e.key === K.bal) paintBalance(); if (e.key === K.bets) paintCount(); if (e.key === K.user) { paintAcct(); renderMnav(); } });
})();
