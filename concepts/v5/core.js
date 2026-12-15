/* TILT v5: общее для всех страниц концепта — хранилище демо (баланс, ставки, игрок) в localStorage,
   таймер сессии в шапке, кнопка входа или имя игрока в шапке, нижнее меню телефона.
   Грузится до app.js / auth.js / bets.js / wallet.js. Страница называет себя в body[data-page] = bets | mybets | auth | wallet.
   Два счёта: DEMO (tilt:balance, целое) и USDT (tilt:balance:USDT, строка в минимальных единицах, 2 знака).
   Выбранный счёт для ставок — tilt:account; переключатель в шапке (кнопка баланса), событие document 'tilt:account'.
   Это концепт: настоящая регистрация и ставки будут на сервере (docs/SPEC.md), здесь только браузер. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const K = { bal: 'tilt:balance', usdt: 'tilt:balance:USDT', acc: 'tilt:account', bets: 'tilt:bets', user: 'tilt:user', start: 'tilt:session-start' };
  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* приватный режим: живём без памяти */ } };
  const fmt = new Intl.NumberFormat('ru-RU');
  const money = (n) => fmt.format(Math.round(n)).replace(/\s/g, '\u00A0');
  const I = (n, c = 'ic') => `<svg class="${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(window.TILT_ICONS || {})[n] || ''}</svg>`;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* экраны лежат в двух папках: главная в v6, остальные в v5 */
  const V6 = /\/v6\//.test(location.pathname), ROOT = V6 ? '../v5/' : '', HOME = V6 ? 'index.html' : '../v6/index.html';

  /* первый заход в макет: вошедший игрок с одним и тем же балансом на всех экранах (выйти можно в «Моих ставках») */
  if (!read('tilt:seed6', 0)) {
    write('tilt:seed6', 1);
    if (!read(K.user, null)) write(K.user, { login: 'kirill_s', since: '2026-11-20' });
    if (read(K.bal, null) == null) write(K.bal, 9500);
    if (read(K.usdt, null) == null) write(K.usdt, '4250');
  }

  /* команды, игры и их краски — для страниц без app.js (на главной свои данные в app.js) */
  const TEAMS = {
    navi: ['NAVI', 1], vitality: ['Vitality', 1], spirit: ['Team Spirit', 1, 'Spirit'], mouz: ['MOUZ', 1], faze: ['FaZe', 1], g2: ['G2', 1],
    furia: ['FURIA', 1], falcons: ['Falcons', 1], mongolz: ['The MongolZ', 1, 'MongolZ'], astralis: ['Astralis', 1], liquid: ['Team Liquid', 1, 'Liquid'],
    aurora: ['Aurora', 1], t1: ['T1', 1], geng: ['Gen.G', 1],
    monte: ['Monte', 1], big: ['BIG', 1], sashi: ['Sashi', 1], nemiga: ['Nemiga', 1],
    tundra: ['Tundra', 1], betboom: ['BetBoom', 1], gg: ['Gaimin Gladiators', 1, 'Gladiators'], xg: ['Xtreme Gaming', 1, 'Xtreme'],
    pari: ['PARIVISION', 1], og: ['OG', 1], secret: ['Team Secret', 1, 'Secret'], nigma: ['Nigma Galaxy', 1, 'Nigma'],
    fnc: ['Fnatic', 1], kc: ['Karmine Corp', 1, 'Karmine'], mkoi: ['Movistar KOI', 1, 'MKOI'], th: ['Team Heretics', 1, 'Heretics'],
    hle: ['Hanwha Life', 1, 'HLE'], c9: ['Cloud9', 1], fly: ['FlyQuest', 1], dig: ['Dignitas', 1], kt: ['KT Rolster', 1, 'KT'], dk: ['Dplus KIA', 1], bfx: ['BNK FearX', 1],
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
    ? `<img class="logo" src="${ROOT}logos/${k}.png" alt="" width="${size}" height="${size}">`
    : `<span class="mono" style="width:${size}px;height:${size}px" aria-hidden="true">${TEAMS[k][3]}</span>`);
  const plural = (n, one, few, many) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; };

  const START_BALANCE = 10000;   // демо-бонус при регистрации (в проде — из настроек админки)
  const SEED_ACTIVE = 3;         // активные ставки из заглушки «Мои ставки» (bets.js)

  /* USDT: копейки показываем, только если они есть */
  const fmtUsdt = (n) => n.toLocaleString('ru-RU', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 }).replace(/\s/g, '\u202F');
  const ACC = ['DEMO', 'USDT'];

  const core = {
    ROOT, HOME, SEED_ACTIVE,
    LIMIT: { DEMO: [10, 5000], USDT: [1, 500] },   // от и до на одну ставку, для макета
    money, I, esc, START_BALANCE, TEAMS, GAME, GCOL, gmark, tname, tshort, logo, plural, fmtUsdt,
    balance: () => read(K.bal, START_BALANCE),
    setBalance(v, quiet) { write(K.bal, Math.max(0, Math.round(v))); if (!quiet) paintBalance(); },   // quiet: цифру в шапке крутит fx.js
    /* счёт USDT в минимальных единицах (1250050 = 12 500,50) */
    usdt() { const v = Number(read(K.usdt, '0')); return Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0; },
    setUsdt(minor, quiet) { write(K.usdt, String(Math.max(0, Math.round(minor)))); if (!quiet) paintBalance(); },
    /* выбранный счёт для ставок и его баланс в обычных единицах */
    account: () => (read(K.acc, 'DEMO') === 'USDT' ? 'USDT' : 'DEMO'),
    setAccount(a) {
      if (!ACC.includes(a)) return;
      write(K.acc, a); paintBalance();
      document.dispatchEvent(new CustomEvent('tilt:account', { detail: { account: a } }));
    },
    accBalance: (a) => ((a || core.account()) === 'USDT' ? core.usdt() / 100 : core.balance()),
    setAccBalance(v, quiet) { if (core.account() === 'USDT') core.setUsdt(v * 100, quiet); else core.setBalance(v, quiet); },
    fmtAcc: (v, a) => ((a || core.account()) === 'USDT' ? fmtUsdt(v) : money(v)),
    paintBalance: () => paintBalance(),
    bets: () => read(K.bets, []),
    addBet(b) { const all = read(K.bets, []); all.unshift(b); write(K.bets, all.slice(0, 50)); paintCount(); },
    active: () => SEED_ACTIVE + read(K.bets, []).length,
    user: () => read(K.user, null),
    setUser(u) { write(K.user, u); paintAcct(); renderMnav(); },
    signOut() { try { localStorage.removeItem(K.user); } catch (e) { /* нет памяти */ } paintAcct(); renderMnav(); },
  };
  window.TILT_CORE = core;

  function paintBalance() {
    const a = core.account(), v = core.accBalance(a);
    $$('[data-balance]').forEach((e) => { e.dataset.value = v; e.textContent = core.fmtAcc(v, a); });
    $$('[data-cur]').forEach((e) => (e.textContent = a));
    $$('[data-acc-btn]').forEach((b) => b.setAttribute('aria-label', `Счёт для ставок: ${a}, ${core.fmtAcc(v, a)}. Сменить счёт`));
    $$('[data-acc-opt]').forEach((o) => {
      const k = o.dataset.accOpt; o.setAttribute('aria-checked', String(k === a));
      const n = o.querySelector('[data-acc-v]'); if (n) n.textContent = core.fmtAcc(core.accBalance(k), k);
    });
  }

  /* переключатель счёта: кнопка баланса открывает меню с DEMO и USDT. Старая разметка (div.balance) достраивается сама */
  const CHEV = '<path d="m6 9 6 6 6-6" />';
  function accSwitch() {
    if (!V6 && !document.querySelector('link[href*="wallet.css"]')) {   // стили переключателя и меню телефона живут в wallet.css
      const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'wallet.css?v=20261206a'; document.head.appendChild(l);
    }
    $$('.top .balance').forEach((old) => {
      if (old.closest('[data-acc]')) return;
      const box = document.createElement('div'); box.className = 'acc'; box.dataset.acc = '';
      box.innerHTML = '<button class="balance" type="button" data-acc-btn aria-haspopup="menu" aria-expanded="false"><b class="num" data-balance></b><span data-cur></span></button>';
      old.replaceWith(box);
    });
    $$('[data-acc]').forEach((box, i) => {
      const btn = box.querySelector('[data-acc-btn]'); if (!btn || box.querySelector('.acc-menu')) return;
      if (!btn.querySelector('.ic--chev')) btn.insertAdjacentHTML('beforeend', `<svg class="ic ic--chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${CHEV}</svg>`);
      const id = 'acc-menu' + (i || '');
      btn.setAttribute('aria-controls', id);
      const opt = (k, t) => `<button type="button" class="acc-opt" role="menuitemradio" aria-checked="false" data-acc-opt="${k}" tabindex="-1">
        <b>${k}</b><span class="acc-v num" data-acc-v></span><small>${t}</small>${I('check', 'ic acc-ok')}</button>`;
      box.insertAdjacentHTML('beforeend', `<div class="acc-menu" id="${id}" role="menu" aria-label="Счёт для ставок" hidden>
        <p class="acc-h" aria-hidden="true">Ставки идут со счёта</p>
        ${opt('DEMO', 'демо-баланс, без вывода')}${opt('USDT', 'крипта, можно вывести')}
        <a class="acc-go" role="menuitem" tabindex="-1" href="${ROOT}wallet.html">${I('wallet')}<span>Кошелёк: пополнить и вывести</span></a>
      </div>`);
    });
  }
  function menuOf(el) { const box = el && el.closest('[data-acc]'); return box ? { box, btn: box.querySelector('[data-acc-btn]'), menu: box.querySelector('.acc-menu') } : null; }
  function openAcc(m, focusFirst) {
    m.menu.hidden = false; m.btn.setAttribute('aria-expanded', 'true');
    const items = $$('[role^="menuitem"]', m.menu), cur = items.find((x) => x.getAttribute('aria-checked') === 'true') || items[0];
    if (focusFirst) cur.focus();
  }
  function closeAcc(m, refocus) { if (!m || m.menu.hidden) return; m.menu.hidden = true; m.btn.setAttribute('aria-expanded', 'false'); if (refocus) m.btn.focus(); }
  function closeAll(except) { $$('[data-acc]').forEach((box) => { const m = menuOf(box); if (m && m.menu && box !== except) closeAcc(m); }); }
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-acc-btn]');
    if (btn) { const m = menuOf(btn); closeAll(m.box); if (m.menu.hidden) openAcc(m, e.detail === 0); else closeAcc(m); return; }
    const o = e.target.closest('[data-acc-opt]');
    if (o) { const m = menuOf(o); core.setAccount(o.dataset.accOpt); closeAcc(m, true); return; }
    if (!e.target.closest('.acc-menu')) closeAll();
  });
  document.addEventListener('keydown', (e) => {
    const m = menuOf(document.activeElement); if (!m || !m.menu) return;
    const inMenu = m.menu.contains(document.activeElement);
    if (e.key === 'Escape' && !m.menu.hidden) { e.preventDefault(); closeAcc(m, true); return; }
    if (!inMenu && (e.key === 'ArrowDown' || e.key === 'ArrowUp') && document.activeElement === m.btn) { e.preventDefault(); openAcc(m, true); return; }
    if (!inMenu) return;
    const items = $$('[role^="menuitem"]', m.menu), i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
    else if (e.key === 'Home') { e.preventDefault(); items[0].focus(); }
    else if (e.key === 'End') { e.preventDefault(); items[items.length - 1].focus(); }
    else if (e.key === 'Tab') closeAcc(m);
  });
  function paintCount() { const n = core.active(); $$('[data-mybets]').forEach((e) => (e.textContent = n)); }

  /* шапка: гость — «Войти», игрок — его логин (ведёт в «Мои ставки», там же выход) */
  function paintAcct() {
    const u = core.user();
    $$('[data-acct]').forEach((a) => {
      if (u) { a.href = ROOT + 'bets.html#acct'; a.className = 'acct acct--in'; a.innerHTML = `${I('user')}<span>${esc(u.login)}</span>`; a.setAttribute('aria-label', `Игрок ${u.login}, мои ставки`); }
      else { a.href = ROOT + 'login.html'; a.className = 'acct'; a.innerHTML = `${I('log-in')}<span>Войти</span>`; a.removeAttribute('aria-label'); }
    });
  }

  /* нижнее меню телефона: одно на все страницы */
  function renderMnav() {
    const nav = $('#mnav'); if (!nav) return;
    const page = document.body.dataset.page, u = core.user();
    const items = [
      ['bets', HOME, 'Ставки', 'ticket'],
      ['mybets', ROOT + 'bets.html', 'Мои ставки', 'receipt-text', `<span class="n" data-mybets>${core.active()}</span>`],
      ['wallet', ROOT + 'wallet.html', 'Кошелёк', 'wallet'],
      u ? ['auth', ROOT + 'bets.html#acct', 'Профиль', 'user'] : ['auth', ROOT + 'login.html', 'Войти', 'log-in'],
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

  accSwitch(); paintBalance(); paintCount(); paintAcct(); renderMnav(); session();
  /* другая вкладка поставила или вошла — подтянуть */
  addEventListener('storage', (e) => { if (e.key === K.bal || e.key === K.usdt || e.key === K.acc) paintBalance();
    if (e.key === K.acc) document.dispatchEvent(new CustomEvent('tilt:account', { detail: { account: core.account() } })); if (e.key === K.bets) paintCount(); if (e.key === K.user) { paintAcct(); renderMnav(); } });
})();
