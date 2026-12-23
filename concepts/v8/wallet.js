/* TILT v5: кошелёк. Пополнение и вывод в крипте, история платежей.
   Данные только через window.TILT_API (api.js): в mock их отдаёт api-wallet.js, в бою — сервер по docs/API.md. Разметка от режима не зависит.
   Статусы: депозит опрашиваем, пока он не финальный (mock — раз в секунду, бой — раз в 10 с), вывод — через историю.
   Изменения из админки (ключ tilt:payments в другой вкладке) ловим событием storage. ?debug=1 — кнопки отладки mock. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const C = window.TILT_CORE, A = window.TILT_API, esc = C.esc;
  if (!A) return;

  Object.assign(window.TILT_ICONS, {
    'copy': '<rect width="14" height="14" x="8" y="8" rx="2" ry="2" /> <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />',
    'triangle-alert': '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" /> <path d="M12 9v4" /> <path d="M12 17h.01" />',
    'external-link': '<path d="M15 3h6v6" /> <path d="M10 14 21 3" /> <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />',
    'refresh-cw': '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" /> <path d="M21 3v5h-5" /> <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" /> <path d="M8 16H3v5" />',
    'arrow-left': '<path d="m12 19-7-7 7-7" /> <path d="M19 12H5" />',
    'shield-check': '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /> <path d="m9 12 2 2 4-4" />',
    'circle-x': '<circle cx="12" cy="12" r="10" /> <path d="m15 9-6 6" /> <path d="m9 9 6 6" />',
  });
  const I = C.I;

  const q = new URLSearchParams(location.search);
  const DEBUG = q.get('debug') === '1' && A.mode !== 'live' && !!window.TILT_WALLET_MOCK;
  const POLL = A.mode === 'live' ? 10000 : 1000;
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.dataset.motion === 'off';
  const FIN_D = new Set(['CREDITED', 'EXPIRED', 'FAILED']);
  const FIN_W = new Set(['COMPLETED', 'REJECTED', 'CANCELLED', 'FAILED']);
  const HOLD_W = new Set(['REQUESTED', 'APPROVED', 'SENDING', 'CHECKING']);
  const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const SHORT = { TRC20: 'TRC-20', ERC20: 'ERC-20', BEP20: 'BEP-20', TON: 'TON', BTC: 'Bitcoin', LTC: 'Litecoin' };
  const FORMAT = { TRC20: 'начинается с T, 34 знака', ERC20: 'начинается с 0x, 42 знака', BEP20: 'начинается с 0x, 42 знака', TON: 'начинается с UQ или EQ, 48 знаков', BTC: 'начинается с bc1, 1 или 3', LTC: 'начинается с ltc1, L или M' };
  /* на что похож адрес: для ошибки «это похоже на адрес Ethereum, а выбрана сеть TRC-20» */
  const LOOKS = [
    ['Tron', /^T[1-9A-HJ-NP-Za-km-z]{33}$/],
    ['Ethereum', /^0x[0-9a-fA-F]{40}$/],
    ['TON', /^(EQ|UQ)[A-Za-z0-9_-]{46}$/],
    ['Bitcoin', /^(bc1[02-9ac-hj-np-z]{11,71}|[13][1-9A-HJ-NP-Za-km-z]{25,34})$/],
    ['Litecoin', /^(ltc1[02-9ac-hj-np-z]{11,71}|[LM3][1-9A-HJ-NP-Za-km-z]{26,33})$/],
  ];

  /* ---------- деньги ---------- */
  const fmt = (minor, cur = 'USDT') => A.money.fmt(minor, cur);
  const dot = (minor) => {   // крупная сумма Doto: узкий отступ тысяч, копейки мельче
    const [i, f] = (Math.abs(Number(minor)) / 100).toFixed(2).split('.');
    const int = i.replace(/\B(?=(\d{3})+(?!\d))/g, '<i class="th"></i>');
    return f === '00' ? int : `${int}<span class="dt-c">,${f}</span>`;
  };
  const parseAmt = (s) => {
    const t = String(s || '').replace(/[\s  ]/g, '').replace(',', '.');
    if (!t) return null;
    if (!/^\d+(\.\d{0,2})?$/.test(t)) return NaN;
    return Math.round(Number(t) * 100);
  };
  const toInput = (minor) => String(minor / 100).replace('.', ',');
  const groups = (s) => String(s).match(/.{1,4}/g).map((g) => `<span>${esc(g)}</span>`).join('');
  const shortAddr = (s) => (s.length > 16 ? `${s.slice(0, 8)}…${s.slice(-6)}` : s);
  const shortHash = (s) => `${s.slice(0, 10)}…${s.slice(-8)}`;
  const plural = C.plural;

  /* ---------- QR: настоящий кодировщик, режим byte, коррекция M, версии 1–10 (до 213 байт) ---------- */
  const QR = (() => {
    const ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
    const BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
    const rawModules = (v) => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; };
    const dataCw = (v) => Math.floor(rawModules(v) / 8) - ECC[v] * BLOCKS[v];
    const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z; };
    const divisor = (deg) => {
      const r = new Array(deg).fill(0); r[deg - 1] = 1; let root = 1;
      for (let i = 0; i < deg; i++) { for (let j = 0; j < r.length; j++) { r[j] = mul(r[j], root); if (j + 1 < r.length) r[j] ^= r[j + 1]; } root = mul(root, 2); }
      return r;
    };
    const remainder = (data, div) => { const r = div.map(() => 0); data.forEach((b) => { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => (r[i] ^= mul(c, f))); }); return r; };
    const MASK = [
      (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
      (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
      (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
    ];
    function encode(text) {
      const bytes = [...new TextEncoder().encode(text)];
      let v = 1;
      for (; v <= 10; v++) if (4 + (v <= 9 ? 8 : 16) + bytes.length * 8 <= dataCw(v) * 8) break;
      if (v > 10) return null;
      const bits = [], put = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
      put(4, 4); put(bytes.length, v <= 9 ? 8 : 16); bytes.forEach((b) => put(b, 8));
      const cap = dataCw(v) * 8;
      put(0, Math.min(4, cap - bits.length)); put(0, (8 - (bits.length % 8)) % 8);
      for (let p = 0xEC; bits.length < cap; p ^= 0xEC ^ 0x11) put(p, 8);
      const data = []; for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
      const nb = BLOCKS[v], ecl = ECC[v], raw = Math.floor(rawModules(v) / 8), nShort = nb - (raw % nb), shortLen = Math.floor(raw / nb);
      const div = divisor(ecl), blocks = [];
      for (let i = 0, k = 0; i < nb; i++) {
        const dat = data.slice(k, k + shortLen - ecl + (i < nShort ? 0 : 1)); k += dat.length;
        const ec = remainder(dat, div); if (i < nShort) dat.push(0); blocks.push(dat.concat(ec));
      }
      const cw = [];
      for (let i = 0; i < blocks[0].length; i++) blocks.forEach((b, j) => { if (i !== shortLen - ecl || j >= nShort) cw.push(b[i]); });

      const size = v * 4 + 17;
      const mod = Array.from({ length: size }, () => new Array(size).fill(false));
      const fn = Array.from({ length: size }, () => new Array(size).fill(false));
      const set = (x, y, d) => { mod[y][x] = d; fn[y][x] = true; };
      for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
      const finder = (cx, cy) => {
        for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
          const x = cx + dx, y = cy + dy;
          if (x >= 0 && x < size && y >= 0 && y < size) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(x, y, d !== 2 && d !== 4); }
        }
      };
      finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
      const al = [];
      if (v > 1) { const n = Math.floor(v / 7) + 2, step = Math.floor((v * 8 + n * 3 + 5) / (n * 4 - 4)) * 2; al.push(6); for (let p = size - 7; al.length < n; p -= step) al.splice(1, 0, p); }
      al.forEach((ax, i) => al.forEach((ay, j) => {
        if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) return;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }));
      const format = (mask) => {
        const d = (0 << 3) | mask; let r = d;                       // 0 — уровень M
        for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
        const b = ((d << 10) | r) ^ 0x5412, g = (i) => ((b >>> i) & 1) === 1;
        for (let i = 0; i <= 5; i++) set(8, i, g(i));
        set(8, 7, g(6)); set(8, 8, g(7)); set(7, 8, g(8));
        for (let i = 9; i < 15; i++) set(14 - i, 8, g(i));
        for (let i = 0; i < 8; i++) set(size - 1 - i, 8, g(i));
        for (let i = 8; i < 15; i++) set(8, size - 15 + i, g(i));
        set(8, size - 8, true);
      };
      format(0);
      if (v >= 7) {
        let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25);
        const b = (v << 12) | r;
        for (let i = 0; i < 18; i++) { const bit = ((b >>> i) & 1) === 1, a = size - 11 + (i % 3), c = Math.floor(i / 3); set(a, c, bit); set(c, a, bit); }
      }
      let i = 0;
      for (let right = size - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5;
        for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
          const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - vert : vert;
          if (!fn[y][x] && i < cw.length * 8) { mod[y][x] = ((cw[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++; }
        }
      }
      const apply = (m) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fn[y][x] && MASK[m](x, y)) mod[y][x] = !mod[y][x]; };
      const PAT = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
      const penalty = () => {
        let s = 0;
        const lines = (get) => {
          for (let a = 0; a < size; a++) {
            let run = 1;
            for (let b = 1; b < size; b++) { if (get(a, b) === get(a, b - 1)) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else run = 1; }
            for (let b = 0; b + 10 < size; b++) {
              let f1 = true, f2 = true;
              for (let k = 0; k < 11; k++) { const val = get(a, b + k) ? 1 : 0; if (val !== PAT[k]) f1 = false; if (val !== PAT[10 - k]) f2 = false; }
              if (f1) s += 40; if (f2) s += 40;
            }
          }
        };
        lines((a, b) => mod[a][b]); lines((a, b) => mod[b][a]);
        for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++) { const c = mod[y][x]; if (c === mod[y][x + 1] && c === mod[y + 1][x] && c === mod[y + 1][x + 1]) s += 3; }
        let dark = 0; mod.forEach((r) => r.forEach((c) => { if (c) dark++; }));
        const total = size * size; s += Math.max(0, Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1) * 10;
        return s;
      };
      let best = 0, bestScore = Infinity;
      for (let m = 0; m < 8; m++) { apply(m); format(m); const sc = penalty(); if (sc < bestScore) { best = m; bestScore = sc; } apply(m); }
      apply(best); format(best);
      return { size, mod };
    }
    function svg(text, label) {
      const qr = encode(text); if (!qr) return '';
      const n = qr.size + 8; let d = '';
      qr.mod.forEach((row, y) => row.forEach((c, x) => { if (c) d += `M${x + 4} ${y + 4}h1v1h-1z`; }));
      return `<svg class="wl-qr-svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" role="img" aria-label="${esc(label)}"><rect width="${n}" height="${n}" fill="#FFFFFF"/><path d="${d}" fill="#0E0D0C"/></svg>`;
    }
    return { svg, encode };
  })();
  window.TILT_QR = QR;   // для проверки читаемости в тестах

  /* ---------- состояние ---------- */
  const st = {
    cfg: null, cfgErr: null, me: null,
    tab: 'deposit', touchedByUser: false,
    dep: { coin: 'USDT', net: 'TRC20', d: null, busy: false, err: '' },
    wd: { coin: 'USDT', net: 'TRC20', step: 'form', w: null, busy: false, err: '', draft: { address: '', memo: '', amount: '' }, touched: {}, server: null, key: null },
    hist: { type: 'all', items: null, err: null, sig: '' },
  };
  const SENT = 'tilt:wallet-sent';
  const sentIds = () => { try { return JSON.parse(sessionStorage.getItem(SENT)) || []; } catch (e) { return []; } };
  const markSentId = (id) => { try { sessionStorage.setItem(SENT, JSON.stringify([...new Set([id, ...sentIds()])].slice(0, 20))); } catch (e) { /* без памяти */ } };

  const coinCfg = (c) => st.cfg.coins.find((x) => x.code === c);
  const nets = (c) => (coinCfg(c) ? coinCfg(c).networks.filter((n) => n.enabled) : []);
  const netCfg = (c, n) => nets(c).find((x) => x.code === n);
  const rate = (c) => Number((st.cfg.rates || {})[c] || 1);
  const inCoin = (c, minor) => (c === 'USDT' ? '' : `≈ ${(+(minor / 100 / rate(c)).toFixed(c === 'BTC' ? 6 : 4)).toString().replace('.', ',')} ${c}`);
  const bal = (cur) => { const b = st.me && st.me.balances && st.me.balances.find((x) => x.currency === cur); return b ? Number(b.amount) : 0; };
  const left = () => (st.me && st.me.limits && st.me.limits.withdrawDailyLeft ? Number(st.me.limits.withdrawDailyLeft.amount) : Number(st.cfg.withdrawDailyLimit.amount));
  const say = (t) => { const s = $('#wl-say'); s.textContent = ''; requestAnimationFrame(() => (s.textContent = t)); };
  const busyDots = '<span class="busy" aria-hidden="true"><i></i><i></i><i></i></span>';
  const loading = (t) => `<div class="wl-load" role="status">${busyDots}${esc(t)}</div>`;
  const errBox = (msg, retry) => `<div class="wl-errbox" role="alert"><b>Не загрузилось</b><p>${esc(msg)}</p><button type="button" class="wl-ghost" data-retry="${retry}">${I('refresh-cw')}<span>Повторить</span></button></div>`;
  const stepH = (n, t, extra) => `<h3 class="wl-step-h"><i aria-hidden="true">${n}</i><span>${t}</span>${extra || ''}</h3>`;
  const mockNote = () => (st.cfg && st.cfg.mock ? `<p class="wl-mock">${I('triangle-alert')}<span>Демо-режим: адреса и переводы ненастоящие. Настоящие монеты сюда не отправляй</span></p>` : '');
  const loginGate = () => `<div class="wl-gate wl-gate--login"><div><h2 class="wl-gate-h">Войди, чтобы пополнить счёт</h2><p>После входа здесь адрес для пополнения, вывод и&nbsp;история платежей</p></div><a class="wl-go" href="login.html"><span>Войти или создать аккаунт</span></a></div>`;

  /* ---------- загрузка ---------- */
  async function loadCfg() {
    st.cfgErr = null; paneDep(); paneWd();
    const r = await A.get('/api/wallet/config');
    if (!r.ok) { st.cfgErr = r.error.message; paneDep(); paneWd(); return; }
    st.cfg = r.data;
    const first = st.cfg.coins.find((c) => nets(c.code).length);
    [st.dep, st.wd].forEach((s) => { if (!netCfg(s.coin, s.net)) { s.coin = first.code; s.net = nets(first.code)[0].code; } });
    paneDep(); paneWd();
  }
  async function loadMe() {
    const r = await A.get('/api/me');
    if (!r.ok) { if (!st.me) st.me = { user: null, err: r.error.message }; band(); return; }
    const was = st.me; st.me = r.data;
    if (st.me.user) { const u = bal('USDT'); if (u !== C.usdt()) C.setUsdt(u); }
    band();
    if (!was || !was.user !== !st.me.user || (was.kyc && st.me.kyc && was.kyc.status !== st.me.kyc.status)) { paneDep(); paneWd(); }
    else if (st.wd.step === 'form') wdSummary();
  }
  async function loadHist() {
    if (st.me && !st.me.user) { st.hist.items = []; hist(); return; }
    const r = await A.get('/api/wallet/history?type=' + st.hist.type);
    if (!r.ok) { if (r.error.code === 'UNAUTHORIZED') { st.hist.items = []; st.hist.err = null; } else st.hist.err = r.error.message; hist(); return; }
    st.hist.err = null; st.hist.items = r.data.items;
    hist(); syncFromHist(); band();
  }

  /* ---------- полоса: счета и верификация ---------- */
  const KYC = {
    NONE: ['Не пройдена', 'Пройти', ''], DRAFT: ['Не отправлена', 'Продолжить', ''], PENDING: ['На проверке', 'Статус заявки', 'wait'],
    VERIFIED: ['Пройдена', 'Документы', 'ok'], REJECTED: ['Отклонена', 'Отправить заново', 'bad'], RESUBMIT: ['Нужны документы', 'Дослать', 'bad'],
  };
  let bandSig = '';
  function band() {
    const el = $('#wl-stats'), me = st.me;
    if (!me) return;
    if (!me.user) {
      /* гость видит одну панель со входом: сводка, вкладки и история спрятаны в wallet.css */
      document.body.classList.add('is-guest'); bandSig = 'guest'; el.innerHTML = '';
      return;
    }
    document.body.classList.remove('is-guest');
    const acc = C.account(), usdt = bal('USDT'), demo = bal('DEMO');
    const hold = (st.hist.items || []).filter((p) => p.type === 'withdrawal' && HOLD_W.has(p.status));
    const frozen = hold.reduce((a, p) => a + Number(p.amount.amount), 0);
    const k = (me.kyc && me.kyc.status) || 'NONE', [kt, kl, kc] = KYC[k] || KYC.NONE;
    const sig = JSON.stringify([acc, usdt, demo, frozen, hold.length, k]); if (bandSig === sig) return; bandSig = sig;
    const use = (a) => (acc === a ? '<span class="ws-use">Выбран для ставок</span>' : `<button type="button" class="ws-use ws-use--btn" data-use="${a}"><span>Выбрать для ставок</span></button>`);
    const usdtBox = `
      <div class="ws ws--acc"><dt>${C.coin('USDT', 22)}Счёт USDT</dt><dd><b id="ws-usdt">${fmt(usdt, 'USDT')}</b><span>Пополнение и вывод в крипте</span>${use('USDT')}</dd></div>`;
    const demoBox = `
      <div class="ws ws--acc"><dt>Демо-счёт</dt><dd><b>${C.money(demo / 100)} DEMO</b><span>Для игры, не выводится</span>${use('DEMO')}</dd></div>`;
    const rest = `
      <div class="ws"><dt>Заявки на вывод</dt><dd><b>${window.TILT_COIN('USDT', 22, '../v5/').replace('class="coin"', 'class="coin coin--sum"')}${fmt(frozen, 'USDT')}</b><span>${hold.length ? `${hold.length} ${plural(hold.length, 'заявка', 'заявки', 'заявок')}, деньги заморожены до отправки` : 'Заявок нет'}</span></dd></div>
      <div class="ws"><dt>Верификация</dt><dd><b class="ws-kyc ws-kyc--${kc || 'no'}">${k === 'VERIFIED' ? I('shield-check') : ''}${kt}</b><span>Нужна для вывода</span><a class="ws-link" href="kyc.html">${kl}</a></dd></div>`;
    el.innerHTML = usdtBox + demoBox + rest;
    $('#wl-more').innerHTML = rest;
  }

  /* ---------- плитки монет и сетей ---------- */
  function coinTiles(side) {
    const s = st[side];
    return `<div class="wl-tiles wl-tiles--coin" role="group" aria-label="Монета">${st.cfg.coins.filter((c) => nets(c.code).length).map((c) =>
      `<button type="button" class="wl-tile" data-coin="${c.code}" data-side="${side}" aria-pressed="${c.code === s.coin}">${C.coin(c.code, 32)}<b>${c.code}</b><small>${esc(c.name)}</small></button>`).join('')}</div>`;
  }
  function netTiles(side) {
    const s = st[side], list = nets(s.coin);
    return `<div class="wl-tiles wl-tiles--net" role="group" aria-label="Сеть">${list.map((n) => {
      const sub = side === 'dep' ? `от ${fmt(n.minDeposit.amount)}` : `комиссия ${fmt(n.withdrawFee.amount)}`;
      return `<button type="button" class="wl-tile" data-net="${n.code}" data-side="${side}" aria-pressed="${n.code === s.net}">${C.coin(n.code, 28)}<b>${SHORT[n.code] || esc(n.code)}</b><small>${esc(n.name.replace(/\s*\(.*\)/, ''))}, ${sub}</small></button>`;
    }).join('')}</div>`;
  }

  /* ---------- пополнение ---------- */
  /* большая монета наверху (page.js) — та, что выбрана в открытой вкладке */
  function tellCoin() { const c = (st.tab === 'withdraw' ? st.wd : st.dep).coin; if (c === (window.TILT_WCOIN || 'USDT')) return; window.TILT_WCOIN = c; document.dispatchEvent(new CustomEvent('tilt:coin')); }
  function paneDep() { tellCoin();
    const el = $('#wl-dep');
    if (st.cfgErr) { el.innerHTML = errBox(st.cfgErr, 'cfg'); return; }
    if (!st.cfg || !st.me) { el.innerHTML = loading('Загружаем монеты и сети'); return; }
    if (!st.me.user) { el.innerHTML = loginGate(); return; }
    el.innerHTML = `
      <div class="wl-step">${stepH(1, 'Монета')}${coinTiles('dep')}</div>
      <div class="wl-step">${stepH(2, 'Сеть')}${netTiles('dep')}</div>
      <div class="wl-step wl-step--last">${stepH(3, 'Адрес')}<div id="dep-card"></div><div id="dep-track" aria-live="polite"></div>${mockNote()}</div>
      ${DEBUG ? `<div class="wl-debug" role="group" aria-label="Отладка mock"><b>Отладка mock</b>
        <button type="button" data-sim="confirm">+1 подтверждение</button><button type="button" data-sim="credit">Зачислить сразу</button><button type="button" data-sim="expire">Истечь адрес</button></div>` : ''}`;
    depCard(); depTrack();
  }
  const depCat = (d) => (!d ? 'none' : d.status === 'EXPIRED' ? 'expired' : d.status === 'WAITING' ? 'waiting' : 'active');
  function depCard() {
    const el = $('#dep-card'); if (!el) return;
    const D = st.dep, n = netCfg(D.coin, D.net), d = D.d;
    el.dataset.cat = depCat(d) + ':' + (d ? d.id : '');
    const facts = (exp) => `<dl class="wl-facts">
        <div><dt>Минимум</dt><dd>${fmt(n.minDeposit.amount)}${D.coin !== 'USDT' ? `<small>${inCoin(D.coin, Number(n.minDeposit.amount))}</small>` : ''}</dd></div>
        <div><dt>Проверка сети</dt><dd>${n.confirmations} ${plural(n.confirmations, 'блок', 'блока', 'блоков')}</dd></div>
        ${exp ? `<div><dt>Адрес действует</dt><dd class="num" data-exp="${esc(exp)}">${clock(exp)}</dd></div>` : ''}
      </dl>`;
    if (!d) {
      el.innerHTML = `<p class="wl-txt">Адрес выдаём под выбранную монету и сеть</p>${facts()}
        <p class="wl-err" role="alert">${esc(D.err)}</p>
        <button type="button" class="wl-go" data-get-addr ${D.busy ? 'aria-busy="true" disabled' : ''}>${D.busy ? `${busyDots}<span>Выдаём адрес</span>` : `<span>Получить адрес ${D.coin}, ${SHORT[D.net]}</span>`}</button>`;
      return;
    }
    if (d.status === 'EXPIRED') {
      el.innerHTML = `<div class="wl-gate wl-gate--in"><h4 class="wl-gate-h">Срок адреса вышел</h4><p>На этот адрес больше не отправляй. Если уже отправил, напиши в поддержку и приложи хэш перевода</p>
        <p class="wl-err" role="alert">${esc(D.err)}</p>
        <button type="button" class="wl-go" data-get-addr ${D.busy ? 'aria-busy="true" disabled' : ''}>${D.busy ? `${busyDots}<span>Выдаём адрес</span>` : '<span>Получить новый адрес</span>'}</button></div>`;
      return;
    }
    const mock = st.cfg.mock;
    el.innerHTML = `
      <div class="wl-warn">${I('triangle-alert')}<p>Отправляй только <b>${d.coin}</b> в сети <b>${SHORT[d.network]}</b>. Другая монета или сеть сюда не дойдёт, и вернуть её не получится</p></div>
      <div class="wl-addr">
        <div class="wl-addr-main">
          <div class="wl-addr-l">${C.coin(d.coin, 24)}<span>Адрес для ${d.coin}, сеть ${SHORT[d.network]}</span>${mock ? '<b class="wl-tag">Демо-адрес</b>' : ''}</div>
          <p class="wl-addr-v">${groups(d.address)}</p>
          <button type="button" class="wl-copy" data-copy="${esc(d.address)}" data-copy-what="Адрес">${I('copy')}<span>Скопировать адрес</span></button>
        </div>
        <figure class="wl-qr">${QR.svg(d.qr || d.address, `QR-код адреса ${d.coin} в сети ${SHORT[d.network]}`)}<figcaption>Сканируй кошельком</figcaption></figure>
      </div>
      ${d.memo ? `<div class="wl-memo"><p class="wl-memo-h">${I('triangle-alert')}<span>Без memo перевод потеряется</span></p>
        <p class="wl-memo-t">Впиши memo в поле «Комментарий» или «Memo» при отправке. Без него мы не поймём, что перевод твой</p>
        <div class="wl-memo-row"><code class="wl-memo-v">${esc(d.memo)}</code><button type="button" class="wl-copy wl-copy--ink" data-copy="${esc(d.memo)}" data-copy-what="Memo">${I('copy')}<span>Скопировать memo</span></button></div></div>` : ''}
      ${facts(d.status === 'WAITING' ? d.expiresAt : null)}`;
  }
  const sentNow = (d) => d && (d.status !== 'WAITING' || sentIds().includes(d.id));
  let lastTrack = '';
  function depTrack(prev) {
    const el = $('#dep-track'); if (!el) return;
    const d = st.dep.d;
    if (!d || d.status === 'EXPIRED') { el.innerHTML = ''; lastTrack = ''; return; }
    const sig = [d.id, d.status, d.confirmations.have, sentNow(d)].join(':'); if (sig === lastTrack) return; lastTrack = sig;
    if (!sentNow(d)) {
      el.innerHTML = `<button type="button" class="wl-go" data-sent><span>Я отправил</span><small>Покажем, как идёт перевод</small></button>`;
      return;
    }
    const idx = { WAITING: 0, CONFIRMING: 1, CREDITED: 3, FAILED: 1 }[d.status];
    const have = d.confirmations.have, need = d.confirmations.need;
    const steps = ['Ищем платёж', 'Проверяем перевод', 'Зачислено'];
    const track = `<ol class="wl-track" style="--n:3">${steps.map((t, i) => `<li class="${i < idx ? 'is-done' : i === idx ? (d.status === 'FAILED' ? 'is-fail' : 'is-now') : ''}"${i === idx ? ' aria-current="step"' : ''}><span>${t}</span></li>`).join('')}</ol>`;
    /* процент вместо «12/20»: поиск 5%, нашли и сверили сумму 15%, дальше подтверждения сети до 99%, зачисление 100% */
    const pct = d.status === 'CREDITED' ? 100 : d.status === 'WAITING' ? 5 : Math.min(99, Math.round(15 + 84 * Math.min(have, need) / need));
    const prevPct = prev && prev.id === d.id ? (prev.status === 'WAITING' ? 5 : Math.min(99, Math.round(15 + 84 * Math.min(prev.confirmations.have, need) / need))) : pct;
    const bar = `<div class="wl-prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="Проверка перевода"><i style="--from:${prevPct}%;--to:${pct}%"></i></div>`;
    const tx = d.txHash ? `<p class="wl-tx">${d.explorerUrl ? `<a href="${esc(d.explorerUrl)}" target="_blank" rel="noopener">${I('external-link')}<span>Перевод в эксплорере</span></a>` : ''}<code>${esc(shortHash(d.txHash))}</code>${st.cfg.mock ? '<small>демо-хэш, в эксплорере его нет</small>' : ''}</p>` : '';
    let body = '';
    if (d.status === 'WAITING') body = `<div class="wl-now"><b>Ищем платёж в сети ${SHORT[d.network]}</b><div class="wl-pct"><span class="num">${pct}%</span>${bar}</div><p>Как только перевод появится в сети, найдём его и сверим сумму. Страницу можно закрыть: зачислим и без неё</p></div>`;
    else if (d.status === 'CONFIRMING') {
      const sum = d.coinAmount ? ` <b class="num">${esc(String(+d.coinAmount).replace('.', ','))} ${d.coin}</b>` : '';
      const [title, text] = have <= 1
        ? ['Нашли платёж, сверяем сумму', `Перевод${sum} пришёл. Проверяем, что сумма и сеть совпадают с заявкой`]
        : ['Сумма совпала, сеть подтверждает перевод', `Сеть записывает перевод в новые блоки: чем больше блоков, тем надёжнее. На 100% зачислим${sum} на счёт`];
      body = `<div class="wl-now"><b>${title}</b><div class="wl-pct"><span class="num">${pct}%</span>${bar}</div>
      <p>${text}</p><p class="wl-conf">Подтверждений сети: <span class="num">${Math.min(have, need)} из ${need}</span></p>${tx}</div>`;
    }
    else if (d.status === 'FAILED') body = `<div class="wl-now wl-now--bad"><b>Перевод не прошёл</b><p>Напиши в поддержку и приложи хэш перевода, разберёмся</p>${tx}</div>`;
    else if (d.status === 'CREDITED') {
      const cr = Number((d.credited || {}).amount || 0), after = bal('USDT');
      body = `<div class="wl-done">
        <div class="wl-done-top"><div class="wl-done-sum"><span class="wl-done-l">Зачислено на счёт</span><b class="wl-done-n" aria-label="${fmt(cr)}">+${dot(cr)}</b><span class="wl-done-cur">${window.TILT_COIN('USDT', 22, '../v5/').replace('class="coin"', 'class="coin coin--sum"')}USDT</span></div>
        <span class="wl-stamp wl-stamp--ok wl-stamp--big" aria-hidden="true">Зачислено</span></div>
        <p class="wl-done-bal">Счёт USDT теперь <b class="num" data-count-to="${after}" data-count-from="${Math.max(0, after - cr)}">${fmt(after)}</b></p>${tx}
        <div class="wl-acts"><button type="button" class="wl-ghost" data-dep-again>Пополнить ещё</button>${C.account() === 'USDT' ? '<a class="wl-ghost" href="index.html">К матчам</a>' : '<button type="button" class="wl-ghost wl-ghost--hi" data-use="USDT">Ставить с USDT</button>'}</div></div>`;
    }
    el.innerHTML = `<div class="wl-tracker">${track}${body}</div>`;
    if (d.status === 'CREDITED' && prev && prev.id === d.id && prev.status !== 'CREDITED') {
      el.querySelector('.wl-done').classList.add('is-fresh');
      if (window.TiltFX && TiltFX.deposit) setTimeout(() => TiltFX.deposit(), still() ? 0 : 250);   // звон монет вместе со штампом
      const b = el.querySelector('[data-count-to]'); if (b) setTimeout(() => countUp(b, +b.dataset.countFrom, +b.dataset.countTo), still() ? 0 : 650);
    }
  }
  function setDeposit(d) {
    const prev = st.dep.d; st.dep.d = d;
    const card = $('#dep-card');
    if (card && card.dataset.cat !== depCat(d) + ':' + d.id) depCard();
    const credNow = prev && prev.id === d.id && prev.status !== 'CREDITED' && d.status === 'CREDITED';
    /* зачисление: сначала свежий баланс, потом штамп и счётчик от старой суммы к новой */
    if (credNow) loadMe().then(() => depTrack(prev)); else depTrack(prev);
    if (prev && prev.id === d.id && prev.status !== d.status) {
      if (d.status === 'CONFIRMING') say(`Перевод в сети. Подтверждений ${d.confirmations.have} из ${d.confirmations.need}`);
      if (d.status === 'CREDITED') { say(`Зачислено ${fmt((d.credited || {}).amount || 0)}`); loadHist(); }
      if (d.status === 'EXPIRED') say('Срок адреса вышел');
      if (d.status === 'FAILED') say('Перевод не прошёл');
    } else if (prev && prev.id === d.id && prev.confirmations.have !== d.confirmations.have && d.confirmations.have % 5 === 0) {
      say(`Подтверждений ${d.confirmations.have} из ${d.confirmations.need}`);
    }
  }
  async function getAddress() {
    const D = st.dep; if (D.busy) return;
    D.busy = true; D.err = ''; depCard();
    const r = await A.post('/api/wallet/deposits', { coin: D.coin, network: D.net });
    D.busy = false;
    if (!r.ok) { D.err = r.error.message; depCard(); const b = $('[data-get-addr]'); if (b) b.focus(); return; }
    st.dep.d = null; setDeposit(r.data); depCard();
    say(`Адрес для ${r.data.coin} в сети ${SHORT[r.data.network]} готов`);
    const v = $('#dep-card .wl-copy'); if (v) v.focus({ preventScroll: true });
    loadHist();
  }

  /* ---------- вывод ---------- */
  function paneWd() { tellCoin();
    const el = $('#wl-wd');
    if (st.cfgErr) { el.innerHTML = errBox(st.cfgErr, 'cfg'); return; }
    if (!st.cfg || !st.me) { el.innerHTML = loading('Загружаем'); return; }
    if (!st.me.user) { el.innerHTML = loginGate(); return; }
    const k = (st.me.kyc && st.me.kyc.status) || 'NONE';
    const dbg = DEBUG ? `<div class="wl-debug" role="group" aria-label="Отладка mock"><b>Отладка mock</b>
      <button type="button" data-kyc-set="VERIFIED">KYC пройдена</button><button type="button" data-kyc-set="NONE">KYC сбросить</button>
      <button type="button" data-dec="approve">Одобрить вывод</button><button type="button" data-dec="reject">Отклонить вывод</button></div>` : '';
    if (st.wd.step !== 'track' && st.cfg.kycForWithdraw && k !== 'VERIFIED') { el.innerHTML = kycGate(k) + dbg; return; }
    if (st.wd.step === 'confirm') el.innerHTML = wdConfirm() + dbg;
    else if (st.wd.step === 'track') el.innerHTML = `<div id="wd-track" aria-live="polite"></div>${dbg}`;
    else el.innerHTML = wdForm() + dbg;
    if (st.wd.step === 'form') { wdSummary(); showFieldMsgs(); }
    if (st.wd.step === 'track') wdTrack();
  }
  function kycGate(k) {
    const T = {
      NONE: ['Сначала верификация', 'Выводить деньги можно после проверки документов. Так мы знаем, что счёт твой и тебе есть 18, и никто другой не выведет твои USDT', 'Пройти верификацию'],
      DRAFT: ['Верификация не закончена', 'Ты начал, но не отправил заявку. Доделай её, и вывод откроется после проверки', 'Продолжить верификацию'],
      PENDING: ['Документы на проверке', 'Как только проверим, вывод откроется здесь сам. Пополнять и ставить можно уже сейчас', 'Статус заявки'],
      REJECTED: ['Верификация не прошла', 'Посмотри причину и отправь документы заново', 'Отправить заново'],
      RESUBMIT: ['Нужно дослать документы', 'Проверка почти закончена, не хватает документа', 'Дослать документы'],
    }[k] || [];
    const reason = st.me.kyc && st.me.kyc.reason;
    return `<div class="wl-gate">
      <h3 class="wl-gate-h">${T[0]}</h3><p>${T[1]}</p>${reason ? `<p class="wl-gate-why"><b>Причина:</b> ${esc(reason)}</p>` : ''}
      ${k === 'NONE' ? `<ol class="wl-gate-list"><li><b>1</b><span>Документ: паспорт, ID-карта или права</span></li><li><b>2</b><span>Селфи с этим документом</span></li><li><b>3</b><span>Проверка, после неё вывод откроется сам</span></li></ol>` : ''}
      <a class="${k === 'PENDING' ? 'wl-ghost' : 'wl-go'}" href="kyc.html"><span>${T[2]}</span></a>
      ${k !== 'PENDING' ? '<p class="wl-note">Пополнять счёт и ставить можно и без верификации</p>' : ''}</div>`;
  }
  function wdForm() {
    const W = st.wd, n = netCfg(W.coin, W.net), dr = W.draft;
    return `
      <div class="wl-step">${stepH(1, 'Монета')}${coinTiles('wd')}</div>
      <div class="wl-step">${stepH(2, 'Сеть')}${netTiles('wd')}</div>
      <div class="wl-step wl-step--last">${stepH(3, 'Куда и сколько')}
        <div class="wl-fld" id="f-address"><label for="wd-address">Адрес получателя, сеть ${SHORT[W.net]}</label>
          <input id="wd-address" class="wl-in wl-in--mono" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" value="${esc(dr.address)}" aria-describedby="wd-address-h">
          <div class="wl-hint" id="wd-address-h"></div></div>
        ${n.memoRequired ? `<div class="wl-fld" id="f-memo"><label for="wd-memo">Memo получателя</label>
          <input id="wd-memo" class="wl-in wl-in--mono" autocomplete="off" spellcheck="false" value="${esc(dr.memo)}" aria-describedby="wd-memo-h">
          <div class="wl-hint" id="wd-memo-h">Биржи в сети TON просят memo. Без него перевод может не дойти</div></div>` : ''}
        <div class="wl-fld" id="f-amount"><div class="wl-fld-row"><label for="wd-amount">Сумма</label><span>Доступно <b class="num" data-wd-avail>${fmt(bal('USDT'))}</b></span></div>
          <div class="wl-amt"><input id="wd-amount" class="wl-in num" inputmode="decimal" autocomplete="off" value="${esc(dr.amount)}" aria-describedby="wd-amount-h"><span>${window.TILT_COIN('USDT', 22, '../v5/').replace('class="coin"', 'class="coin coin--sum"')}USDT</span></div>
          <div class="wl-quick" role="group" aria-label="Быстрая сумма"><button type="button" data-pct="25">25%</button><button type="button" data-pct="50">50%</button><button type="button" data-pct="100">Всё</button></div>
          <div class="wl-hint" id="wd-amount-h"></div></div>
        <dl class="wl-sum" id="wd-sum"></dl>
        <button type="button" class="wl-go" data-wd-review><span>Проверить вывод</span></button>
      </div>`;
  }
  function addrCheck() {
    const W = st.wd, n = netCfg(W.coin, W.net), a = W.draft.address.trim();
    if (W.server && W.server.field === 'address') return { bad: W.server.message };
    if (!a) return { empty: true };
    if (new RegExp(n.addressRegex).test(a)) return { ok: true };
    const look = LOOKS.find(([, re]) => re.test(a));
    const fits = nets(W.coin).filter((x) => x.code !== W.net && new RegExp(x.addressRegex).test(a));
    if (look) return { bad: `Это похоже на адрес ${look[0]}, а выбрана сеть ${SHORT[W.net]}`, fits };
    return { bad: `Это не похоже на адрес сети ${SHORT[W.net]}: он ${FORMAT[W.net]}. Проверь, что скопировал его целиком` };
  }
  function amtCheck() {
    const W = st.wd, n = netCfg(W.coin, W.net), v = parseAmt(W.draft.amount);
    if (W.server && W.server.field === 'amount') return { bad: W.server.message };
    if (v === null) return { empty: true };
    if (Number.isNaN(v)) return { bad: 'Введи сумму числом, до двух знаков после запятой: 25 или 12,5.' };
    if (v > bal('USDT')) return { bad: bal('USDT') ? `На счёте ${fmt(bal('USDT'))}. Введи меньше или пополни счёт` : 'На счёте пока 0 USDT. Сначала пополни его', live: true, empty0: !bal('USDT') };
    if (v > left()) return { bad: `Сегодня можно вывести ещё ${fmt(left())}. Лимит обновится завтра`, live: true };
    if (v < Number(n.minWithdraw.amount)) return { bad: `Минимум для вывода в сети ${SHORT[W.net]}: ${fmt(n.minWithdraw.amount)}` };
    if (v <= Number(n.withdrawFee.amount)) return { bad: 'Сумма должна быть больше комиссии сети' };
    return { ok: true, v };
  }
  function showFieldMsgs() {
    const W = st.wd, n = netCfg(W.coin, W.net);
    const ah = $('#wd-address-h'), af = $('#f-address');
    if (ah) {
      const c = addrCheck(), show = c.bad && (W.touched.address || (W.server && W.server.field === 'address'));
      af.classList.toggle('is-err', !!show); $('#wd-address').setAttribute('aria-invalid', show ? 'true' : 'false');
      ah.className = 'wl-hint' + (show ? ' wl-hint--err' : c.ok ? ' wl-hint--ok' : '');
      ah.innerHTML = show ? `<span>${esc(c.bad)}</span>${(c.fits || []).map((x) => `<button type="button" class="wl-fix" data-fix-net="${x.code}">Выбрать ${SHORT[x.code]}</button>`).join('')}`
        : c.ok ? `${I('check')}<span>Формат подходит для ${SHORT[W.net]}</span>` : `<span>Скопируй адрес из кошелька или с биржи, куда выводишь. Он ${FORMAT[W.net]}</span>`;
    }
    const mh = $('#wd-memo-h'), mf = $('#f-memo');
    if (mh) {
      const bad = (W.touched.memo || (W.server && W.server.field === 'memo')) && !W.draft.memo.trim();
      mf.classList.toggle('is-err', bad); $('#wd-memo').setAttribute('aria-invalid', bad ? 'true' : 'false');
      mh.className = 'wl-hint' + (bad ? ' wl-hint--err' : '');
      mh.innerHTML = bad ? '<span>Впиши memo получателя. Его дают там же, где адрес</span>' : '<span>Биржи в сети TON просят memo. Без него перевод может не дойти</span>';
    }
    const mm = $('#wd-amount-h'), mf2 = $('#f-amount');
    if (mm) {
      const c = amtCheck(), show = c.bad && (W.touched.amount || c.live || (W.server && W.server.field === 'amount'));
      mf2.classList.toggle('is-err', !!show); $('#wd-amount').setAttribute('aria-invalid', show ? 'true' : 'false');
      mm.className = 'wl-hint' + (show ? ' wl-hint--err' : '');
      mm.innerHTML = show ? `<span>${esc(c.bad)}</span>${c.empty0 ? '<button type="button" class="wl-fix" data-tab-go="deposit">Пополнить</button>' : ''}` : `<span>Минимум ${fmt(n.minWithdraw.amount)}, комиссия сети ${fmt(n.withdrawFee.amount)}</span>`;
    }
  }
  function wdSummary() {
    const box = $('#wd-sum'); if (!box) return;
    const W = st.wd, n = netCfg(W.coin, W.net), v = parseAmt(W.draft.amount), fee = Number(n.withdrawFee.amount);
    const rec = v && !Number.isNaN(v) && v > fee ? v - fee : 0;
    const lim = Number(st.cfg.withdrawDailyLimit.amount);
    box.innerHTML = `<div><dt>Комиссия сети</dt><dd class="num">${fmt(fee)}</dd></div>
      <div class="wl-sum-big"><dt>Получишь</dt><dd><b class="num">${rec ? fmt(rec) : '—'}</b>${rec && W.coin !== 'USDT' ? `<small>${inCoin(W.coin, rec)}</small>` : ''}</dd></div>
      <div><dt>Дневной лимит</dt><dd class="num">осталось ${fmt(left(), '')} из ${fmt(lim)}</dd></div>`;
    const av = $('[data-wd-avail]'); if (av) av.textContent = fmt(bal('USDT'));
  }
  function wdReview() {
    const W = st.wd; W.server = null; W.touched = { address: true, memo: true, amount: true };
    const a = addrCheck(), m = netCfg(W.coin, W.net).memoRequired && !W.draft.memo.trim(), c = amtCheck();
    showFieldMsgs();
    const bad = a.bad || a.empty ? '#wd-address' : m ? '#wd-memo' : c.bad || c.empty ? '#wd-amount' : null;
    if (a.empty) { $('#wd-address-h').className = 'wl-hint wl-hint--err'; $('#wd-address-h').innerHTML = '<span>Вставь адрес получателя</span>'; $('#f-address').classList.add('is-err'); }
    if (c.empty) { $('#wd-amount-h').className = 'wl-hint wl-hint--err'; $('#wd-amount-h').innerHTML = '<span>Введи сумму</span>'; $('#f-amount').classList.add('is-err'); }
    if (bad) { $(bad).focus(); return; }
    W.step = 'confirm'; W.key = A.uuid(); W.err = '';
    paneWd(); const h = $('#rc-h'); if (h) h.focus();
  }
  function wdConfirm() {
    const W = st.wd, n = netCfg(W.coin, W.net), v = parseAmt(W.draft.amount), fee = Number(n.withdrawFee.amount), a = W.draft.address.trim();
    return `<div class="wl-rc">
        <header class="wl-rc-top"><b id="rc-h" tabindex="-1">Проверь вывод</b><span>${C.coin(W.coin, 20)}${W.coin}, сеть ${SHORT[W.net]}</span></header>
        <div class="wl-rc-addr"><span>Адрес получателя</span><p class="wl-addr-v wl-addr-v--rc">${groups(a)}</p></div>
        ${n.memoRequired ? `<div class="wl-rc-row"><span>Memo</span><b class="wl-mono">${esc(W.draft.memo.trim())}</b></div>` : ''}
        <div class="wl-rc-row"><span>Сеть</span><b>${esc(n.name)}</b></div>
        <div class="wl-rc-row"><span>Сумма</span><b class="num">${fmt(v)}</b></div>
        <div class="wl-rc-row"><span>Комиссия сети</span><b class="num">−${fmt(fee)}</b></div>
        <div class="wl-rc-sum"><span>Получишь</span><b class="num">${fmt(v - fee)}</b>${W.coin !== 'USDT' ? `<small>${inCoin(W.coin, v - fee)} по текущему курсу</small>` : ''}</div>
      </div>
      <p class="wl-note">Сверь адрес по первым и последним знакам. Отправленное в сеть вернуть нельзя. Сумму заморозим на счёте, пока заявка не уйдёт; до проверки её можно отменить</p>
      <p class="wl-err" role="alert">${esc(W.err)}</p>
      <div class="wl-acts wl-acts--rc">
        <button type="button" class="wl-go" data-wd-confirm ${W.busy ? 'aria-busy="true" disabled' : ''}>${W.busy ? `${busyDots}<span>Отправляем заявку</span>` : '<span>Подтвердить вывод</span>'}</button>
        <button type="button" class="wl-ghost" data-wd-edit ${W.busy ? 'disabled' : ''}>${I('arrow-left')}<span>Изменить</span></button>
      </div>`;
  }
  async function wdSubmit() {
    const W = st.wd; if (W.busy) return;
    W.busy = true; W.err = ''; paneWd();
    const r = await A.post('/api/wallet/withdrawals', { coin: W.coin, network: W.net, address: W.draft.address.trim(), memo: W.draft.memo.trim() || undefined,
      amount: { amount: String(parseAmt(W.draft.amount)), currency: 'USDT' }, idempotencyKey: W.key });
    W.busy = false;
    if (!r.ok) {
      const e = r.error;
      if (e.code === 'KYC_REQUIRED') { W.step = 'form'; await loadMe(); paneWd(); return; }
      if (e.field && ['address', 'memo', 'amount'].includes(e.field)) {
        W.step = 'form'; W.server = { field: e.field, message: e.message }; paneWd();
        const f = $('#wd-' + e.field); if (f) f.focus(); return;
      }
      W.err = e.message; paneWd(); const b = $('[data-wd-confirm]'); if (b) b.focus(); return;
    }
    W.w = r.data; W.step = 'track'; W.draft = { address: '', memo: '', amount: '' }; W.touched = {};
    paneWd(); say('Заявка на вывод принята. Проверяем её');
    const h = $('#wd-track .wl-now b'); if (h) { h.tabIndex = -1; h.focus(); }
    loadMe(); loadHist();
  }
  const WSTEP = { REQUESTED: 1, APPROVED: 2, SENDING: 2, CHECKING: 2, COMPLETED: 4, REJECTED: 1, CANCELLED: 1, FAILED: 2 };
  let lastWd = '';
  function wdTrack(force) {
    const el = $('#wd-track'); if (!el) return;
    const w = st.wd.w; if (!w) return;
    const sig = [w.id, w.status, w.txHash || ''].join(':'); if (sig === lastWd && !force && el.innerHTML) return; lastWd = sig;
    const idx = WSTEP[w.status], bad = ['REJECTED', 'CANCELLED', 'FAILED'].includes(w.status);
    const steps = ['Заявка', 'Проверка', 'Отправка', 'Готово'];
    if (bad) steps[idx] = { REJECTED: 'Отклонено', CANCELLED: 'Отменено', FAILED: 'Не ушло' }[w.status];
    const track = `<ol class="wl-track" style="--n:4">${steps.map((t, i) => `<li class="${i < idx ? 'is-done' : i === idx ? (bad ? (w.status === 'CANCELLED' ? 'is-off' : 'is-fail') : 'is-now') : ''}"${i === idx ? ' aria-current="step"' : ''}><span>${t}</span></li>`).join('')}</ol>`;
    const tx = w.txHash ? `<p class="wl-tx">${w.explorerUrl ? `<a href="${esc(w.explorerUrl)}" target="_blank" rel="noopener">${I('external-link')}<span>Перевод в эксплорере</span></a>` : ''}<code>${esc(shortHash(w.txHash))}</code>${st.cfg.mock ? '<small>демо-хэш, в эксплорере его нет</small>' : ''}</p>` : '';
    const amt = fmt(w.amount.amount), rec = fmt(w.receive.amount);
    const meta = `<dl class="wl-wmeta"><div><dt>Куда</dt><dd class="wl-mono">${esc(shortAddr(w.address))}</dd></div><div><dt>Сеть</dt><dd>${w.coin}, ${SHORT[w.network]}</dd></div><div><dt>Сумма</dt><dd class="num">${amt}</dd></div><div><dt>Получатель получит</dt><dd class="num">${rec}</dd></div></dl>`;
    const B = {
      REQUESTED: `<div class="wl-now"><b>Заявка на проверке</b><p>Пока заявка здесь, её можно отменить: ${amt} сразу вернутся на счёт</p>
        <div class="wl-acts"><button type="button" class="wl-ghost wl-ghost--bad" data-wd-cancel ${st.wd.busy ? 'disabled aria-busy="true"' : ''}>${I('x')}<span>${st.wd.busy ? 'Отменяем' : 'Отменить вывод'}</span></button></div><p class="wl-err" role="alert">${esc(st.wd.err)}</p></div>`,
      APPROVED: `<div class="wl-now"><b>Заявку одобрили</b><p>Готовим перевод в сети ${SHORT[w.network]}. Отменить уже нельзя</p></div>`,
      SENDING: `<div class="wl-now"><b>Отправляем</b><p>Перевод ушёл в сеть, ждём подтверждения</p>${tx}</div>`,
      CHECKING: `<div class="wl-now"><b>Отправляем</b><p>Сверяем статус перевода с платёжным шлюзом. Деньги заморожены, на счёт они не вернутся, пока не станет ясно, ушёл ли перевод</p>${tx}</div>`,
      COMPLETED: `<div class="wl-done"><div class="wl-done-top"><div class="wl-done-sum"><span class="wl-done-l">Отправлено</span><b class="wl-done-n" aria-label="${rec}">${dot(w.receive.amount)}</b><span class="wl-done-cur">${window.TILT_COIN('USDT', 22, '../v5/').replace('class="coin"', 'class="coin coin--sum"')}USDT</span></div>
        <span class="wl-stamp wl-stamp--ok wl-stamp--big" aria-hidden="true">Отправлено</span></div><p class="wl-done-bal">Со счёта списано ${amt}, из них ${fmt(w.fee.amount)} комиссия сети</p>${tx}
        <div class="wl-acts"><button type="button" class="wl-ghost" data-wd-new>Новый вывод</button></div></div>`,
      REJECTED: `<div class="wl-done wl-done--bad"><div class="wl-done-top"><div class="wl-done-sum"><span class="wl-done-l">Вывод отклонён</span><b class="wl-done-t">${amt} вернули на счёт</b></div><span class="wl-stamp wl-stamp--bad wl-stamp--big" aria-hidden="true">Отклонено</span></div>
        ${w.reason ? `<p class="wl-gate-why"><b>Причина:</b> ${esc(w.reason)}</p>` : '<p class="wl-done-bal">Причину пришлём в поддержку. Можно подать новую заявку</p>'}<div class="wl-acts"><button type="button" class="wl-ghost" data-wd-new>Новый вывод</button></div></div>`,
      CANCELLED: `<div class="wl-done wl-done--bad"><div class="wl-done-top"><div class="wl-done-sum"><span class="wl-done-l">Вывод отменён</span><b class="wl-done-t">${amt} вернули на счёт</b></div><span class="wl-stamp wl-stamp--bad wl-stamp--big" aria-hidden="true">Отменено</span></div>
        <div class="wl-acts"><button type="button" class="wl-ghost" data-wd-new>Новый вывод</button></div></div>`,
      FAILED: `<div class="wl-done wl-done--bad"><div class="wl-done-top"><div class="wl-done-sum"><span class="wl-done-l">Перевод не ушёл</span><b class="wl-done-t">${amt} вернули на счёт</b></div><span class="wl-stamp wl-stamp--bad wl-stamp--big" aria-hidden="true">Не ушло</span></div>
        ${w.reason ? `<p class="wl-gate-why"><b>Причина:</b> ${esc(w.reason)}</p>` : ''}<div class="wl-acts"><button type="button" class="wl-ghost" data-wd-new>Новый вывод</button></div></div>`,
    };
    el.innerHTML = `<div class="wl-tracker">${track}${B[w.status] || ''}${meta}</div>`;
  }
  function setWithdrawal(w) {
    const prev = st.wd.w; st.wd.w = w;
    if (st.tab === 'withdraw' && st.wd.step === 'track') wdTrack();
    if (prev && prev.id === w.id && prev.status !== w.status) {
      const T = { APPROVED: 'Заявку на вывод одобрили', SENDING: 'Вывод отправляем в сеть', CHECKING: 'Вывод отправляется, сверяем статус', COMPLETED: 'Вывод отправлен', REJECTED: 'Вывод отклонён, деньги вернули на счёт', CANCELLED: 'Вывод отменён, деньги вернули на счёт', FAILED: 'Перевод не ушёл, деньги вернули на счёт' };
      if (T[w.status]) say(T[w.status]);
      if (FIN_W.has(w.status)) loadMe();
    }
  }
  async function wdCancel() {
    const W = st.wd; if (!W.w || W.busy) return;
    W.busy = true; W.err = ''; wdTrack(true);
    const r = await A.post(`/api/wallet/withdrawals/${encodeURIComponent(W.w.id)}/cancel`);
    W.busy = false;
    if (!r.ok) { W.err = r.error.message; wdTrack(true); return; }
    setWithdrawal(r.data); wdTrack(true); loadMe(); loadHist();
    const h = $('#wd-track [data-wd-new]'); if (h) h.focus();
  }

  /* ---------- история ---------- */
  const DST = { WAITING: ['Ждём', 'wait'], CONFIRMING: [null, 'wait'], CREDITED: ['Зачислено', 'ok'], EXPIRED: ['Истёк', 'bad'], FAILED: ['Ошибка', 'bad'] };
  const WST = { REQUESTED: ['Заявка', 'wait'], APPROVED: ['Одобрен', 'wait'], SENDING: ['Отправка', 'wait'], CHECKING: ['Отправка', 'wait'], COMPLETED: ['Отправлен', 'ok'], REJECTED: ['Отклонён', 'bad'], CANCELLED: ['Отменён', 'bad'], FAILED: ['Не ушёл', 'bad'] };
  const today0 = () => { const t = new Date(); t.setHours(0, 0, 0, 0); return t.getTime(); };
  function dayName(t) {
    const d = new Date(t), diff = Math.round((today0() - t) / 864e5), date = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
    return diff === 0 ? `Сегодня, ${date}` : diff === 1 ? `Вчера, ${date}` : date;
  }
  function row(p) {
    const t = new Date(p.createdAt), hm = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
    let kind, amount, cls, stamp, sc;
    if (p.type === 'deposit') {
      kind = 'Пополнение';
      const s = DST[p.status] || ['—', 'bad']; stamp = s[0] || `${p.confirmations.have}/${p.confirmations.need}`; sc = s[1];
      if (p.credited) { amount = `+${fmt(p.credited.amount)}`; cls = 'in'; }
      else if (p.coinAmount) { amount = `+${String(+p.coinAmount).replace('.', ',')} ${p.coin}`; cls = 'wait'; }
      else { amount = 'ждём перевод'; cls = 'none'; }
    } else {
      kind = 'Вывод';
      const s = WST[p.status] || ['—', 'bad']; stamp = s[0]; sc = s[1];
      amount = `−${fmt(p.amount.amount)}`; cls = sc === 'bad' ? 'void' : 'out';
    }
    const where = `${p.coin}, ${SHORT[p.network] || p.network}`;
    const open = st.tab === 'deposit' ? st.dep.d && st.dep.d.id === p.id : st.wd.step === 'track' && st.wd.w && st.wd.w.id === p.id;
    return `<li><button type="button" class="wl-row${open ? ' is-open' : ''}" data-open="${esc(p.id)}" aria-label="${kind} ${where}, ${hm}, ${amount.replace('−', 'минус ')}, ${stamp}. Открыть">
      ${C.coin(p.coin, 32)}<span class="wl-row-k"><b>${kind}</b><span>${where}, ${hm}</span></span>
      <b class="wl-row-a wl-row-a--${cls} num">${amount}</b>
      <span class="wl-stamp wl-stamp--${sc}" aria-hidden="true">${stamp}</span></button></li>`;
  }
  function hist() {
    const el = $('#wl-list'), H = st.hist;
    $$('#wl-filter [data-hf]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.hf === H.type)));
    if (H.err) { el.setAttribute('aria-busy', 'false'); el.innerHTML = errBox(H.err, 'hist'); H.sig = ''; return; }
    if (H.items === null) { el.setAttribute('aria-busy', 'true'); el.innerHTML = `<div class="wl-skel" role="status"><span class="sr">Загружаем историю</span><i></i><i></i><i></i></div>`; H.sig = ''; return; }
    el.setAttribute('aria-busy', 'false');
    const sig = JSON.stringify([H.type, H.items.map((p) => [p.id, p.status, p.confirmations && p.confirmations.have, p.credited && p.credited.amount]), st.tab, st.dep.d && st.dep.d.id, st.wd.step, st.wd.w && st.wd.w.id, !!(st.me && st.me.user)]);
    if (sig === H.sig) return; H.sig = sig;
    if (st.me && !st.me.user) { el.innerHTML = `<div class="wl-empty"><p><b>Войди, чтобы видеть платежи.</b> История пополнений и выводов хранится в аккаунте</p></div>`; return; }
    if (!H.items.length) {
      const t = { all: ['Платежей пока нет', 'Пополни счёт USDT, и перевод появится здесь со статусом'], deposit: ['Пополнений пока нет', 'Получи адрес на вкладке «Пополнить», и перевод появится здесь'], withdrawal: ['Выводов пока нет', 'Заявка на вывод появится здесь сразу после подтверждения'] }[H.type];
      el.innerHTML = `<div class="wl-empty"><p><b>${t[0]}.</b> ${t[1]}</p>${H.type !== 'withdrawal' && st.tab !== 'deposit' ? '<button type="button" class="wl-go wl-go--s" data-tab-go="deposit"><span>Пополнить</span></button>' : ''}</div>`;
      return;
    }
    const days = [];
    H.items.forEach((p) => { const d0 = new Date(p.createdAt); d0.setHours(0, 0, 0, 0); let d = days.find((x) => x.t === d0.getTime()); if (!d) days.push((d = { t: d0.getTime(), items: [] })); d.items.push(p); });
    const had = document.activeElement && document.activeElement.closest('#wl-list') && document.activeElement.dataset.open;
    el.innerHTML = days.map((d) => `<section class="wl-day" aria-label="${dayName(d.t)}"><h3 class="wl-day-h">${dayName(d.t)}<span>${d.items.length} ${plural(d.items.length, 'платёж', 'платежа', 'платежей')}</span></h3>
      <ul class="wl-sheet">${d.items.map(row).join('')}</ul></section>`).join('');
    if (had) { const b = el.querySelector(`[data-open="${CSS.escape(had)}"]`); if (b) b.focus({ preventScroll: true }); }
  }
  /* активный платёж из истории: статус вывода, восстановление после перезагрузки */
  let restored = false;
  function syncFromHist() {
    const items = st.hist.items || [];
    if (st.wd.w) { const w = items.find((p) => p.id === st.wd.w.id); if (w) setWithdrawal(w); }
    if (st.dep.d) { const d = items.find((p) => p.id === st.dep.d.id); if (d && d.status !== st.dep.d.status) setDeposit(d); }
    if (restored || st.hist.type !== 'all') return;
    restored = true;
    if (st.touchedByUser) return;
    const d = items.find((p) => p.type === 'deposit' && !FIN_D.has(p.status));
    if (d && !st.dep.d && netCfg(d.coin, d.network)) { st.dep.coin = d.coin; st.dep.net = d.network; st.dep.d = d; paneDep(); }
    const w = items.find((p) => p.type === 'withdrawal' && !FIN_W.has(p.status));
    if (w && !st.wd.w) { st.wd.w = w; st.wd.step = 'track'; paneWd(); }
  }
  function openItem(id) {
    const p = (st.hist.items || []).find((x) => x.id === id); if (!p) return;
    st.touchedByUser = true;
    if (p.type === 'deposit') {
      if (netCfg(p.coin, p.network)) { st.dep.coin = p.coin; st.dep.net = p.network; }
      st.dep.d = p; st.dep.err = ''; lastTrack = ''; setTab('deposit'); paneDep();
    } else {
      st.wd.w = p; st.wd.step = 'track'; st.wd.err = ''; lastWd = ''; setTab('withdraw'); paneWd();
    }
    hist();
    const op = $('#wl-op'); op.scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block: 'start' });
    const tgt = p.type === 'deposit' ? ($('#dep-track .wl-now b') || $('#dep-track .wl-done-l') || $('#dep-card .wl-copy') || $('#wl-dep')) : ($('#wd-track .wl-now b') || $('#wd-track .wl-done-l') || $('#wl-wd'));
    if (tgt) { if (!tgt.matches('button')) tgt.tabIndex = -1; tgt.focus({ preventScroll: true }); }
  }

  /* ---------- вкладки ---------- */
  function setTab(t, focus) {
    st.tab = t; tellCoin();
    $$('.wl-tabs [role="tab"]').forEach((b) => { const on = b.dataset.tab === t; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); });
    $('#wl-dep').hidden = t !== 'deposit'; $('#wl-wd').hidden = t !== 'withdraw';
    if (history.replaceState) history.replaceState(null, '', t === 'withdraw' ? '#withdraw' : '#deposit');
    if (t === 'withdraw' && st.wd.step === 'track') wdTrack(true);
    hist();
  }

  /* ---------- мелочи: копирование, таймер, счётчик ---------- */
  async function copy(btn) {
    const text = btn.dataset.copy, what = btn.dataset.copyWhat || 'Адрес';
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
      try { const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0'; document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); } catch (e2) { ok = false; }
    }
    const label = btn.querySelector('span'); if (!btn.dataset.label) btn.dataset.label = label.textContent;
    btn.classList.remove('is-done', 'is-fail'); void btn.offsetWidth; btn.classList.add(ok ? 'is-done' : 'is-fail');
    btn.querySelector('svg').outerHTML = I(ok ? 'check' : 'x');
    label.textContent = ok ? 'Скопировано' : 'Не вышло, выдели вручную';
    say(ok ? `${what} скопирован` : `Не получилось скопировать. Выдели ${what === 'Адрес' ? 'адрес' : 'memo'} и скопируй вручную`);
    clearTimeout(btn._t);
    btn._t = setTimeout(() => { btn.classList.remove('is-done', 'is-fail'); label.textContent = btn.dataset.label; const s = btn.querySelector('svg'); if (s) s.outerHTML = I('copy'); }, 2400);
  }
  function clock(iso) {
    const s = Math.max(0, Math.floor((Date.parse(iso) - Date.now()) / 1000));
    if (!s) return 'срок вышел';
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), p = (n) => String(n).padStart(2, '0');
    return h ? `${h}:${p(m)}:${p(s % 60)}` : `${m}:${p(s % 60)}`;
  }
  setInterval(() => {
    $$('[data-exp]').forEach((e) => { const t = clock(e.dataset.exp); e.textContent = t; e.classList.toggle('is-low', Date.parse(e.dataset.exp) - Date.now() < 5 * 60e3); });
  }, 1000);
  function countUp(el, from, to) {
    if (still() || from === to) { el.textContent = fmt(to); return; }
    const t0 = performance.now(), dur = 900;
    const f = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(Math.round(from + (to - from) * e)); if (k < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  }

  /* ---------- опрос ---------- */
  let pulsing = false;
  async function pulse() {
    if (pulsing || document.hidden || !st.me || !st.me.user) return;
    pulsing = true;
    try {
      const d = st.dep.d;
      if (d && !FIN_D.has(d.status)) { const r = await A.get('/api/wallet/deposits/' + encodeURIComponent(d.id)); if (r.ok && st.dep.d && st.dep.d.id === r.data.id) setDeposit(r.data); }
      const live = (st.hist.items || []).some((p) => (p.type === 'deposit' ? !FIN_D.has(p.status) : !FIN_W.has(p.status))) || (st.wd.w && !FIN_W.has(st.wd.w.status));
      if (live) await loadHist();
    } finally { pulsing = false; }
  }
  setInterval(pulse, POLL);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pulse(); });

  /* админка или другая вкладка поменяли платежи, баланс, верификацию */
  addEventListener('storage', (e) => {
    if (e.key === 'tilt:payments') { const d = st.dep.d; if (d) A.get('/api/wallet/deposits/' + encodeURIComponent(d.id)).then((r) => { if (r.ok) setDeposit(r.data); }); loadHist(); }
    if (e.key === 'tilt:balance:USDT' || e.key === 'tilt:balance' || e.key === 'tilt:kyc') loadMe();
    if (e.key === 'tilt:user') { loadMe().then(loadHist); }
  });
  document.addEventListener('tilt:account', () => { bandSig = ''; band(); lastTrack = ''; depTrack(); });

  /* ---------- события ---------- */
  document.addEventListener('click', async (e) => {
    const t = e.target;
    const tab = t.closest('[data-tab]'); if (tab) { setTab(tab.dataset.tab); return; }
    const go = t.closest('[data-tab-go]'); if (go) { st.touchedByUser = true; setTab(go.dataset.tabGo, true); $('#wl-op').scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block: 'start' }); return; }
    const coin = t.closest('[data-coin]');
    if (coin) {
      const s = st[coin.dataset.side], side = coin.dataset.side; if (s.coin === coin.dataset.coin) return;
      st.touchedByUser = true; s.coin = coin.dataset.coin; s.net = nets(s.coin)[0].code;
      if (side === 'dep') { s.d = null; s.err = ''; lastTrack = ''; paneDep(); } else { s.server = null; paneWd(); }
      const b = $(`[data-coin="${s.coin}"][data-side="${side}"]`); if (b) b.focus();
      return;
    }
    const net = t.closest('[data-net]');
    if (net) {
      const s = st[net.dataset.side], side = net.dataset.side; if (s.net === net.dataset.net) return;
      st.touchedByUser = true; s.net = net.dataset.net;
      if (side === 'dep') { s.d = null; s.err = ''; lastTrack = ''; paneDep(); } else { s.server = null; paneWd(); }
      const b = $(`[data-net="${s.net}"][data-side="${side}"]`); if (b) b.focus();
      return;
    }
    if (t.closest('[data-get-addr]')) { st.touchedByUser = true; getAddress(); return; }
    const cp = t.closest('[data-copy]'); if (cp) { copy(cp); return; }
    if (t.closest('[data-sent]')) {
      const d = st.dep.d; if (!d) return;
      markSentId(d.id); if (window.TILT_WALLET_MOCK && A.mode !== 'live') window.TILT_WALLET_MOCK.markSent(d.id);
      lastTrack = ''; depTrack(); say('Следим за переводом. Ждём его в сети');
      const h = $('#dep-track .wl-now b'); if (h) { h.tabIndex = -1; h.focus(); }
      loadHist(); return;
    }
    if (t.closest('[data-dep-again]')) { st.dep.d = null; st.dep.err = ''; lastTrack = ''; paneDep(); const b = $('[data-get-addr]'); if (b) b.focus(); return; }
    const use = t.closest('[data-use]'); if (use) { C.setAccount(use.dataset.use); say(`Ставки теперь идут со счёта ${use.dataset.use}`); return; }
    const sim = t.closest('[data-sim]');
    if (sim && st.dep.d) { const r = await A.post(`/api/admin/deposits/${encodeURIComponent(st.dep.d.id)}/simulate`, { step: sim.dataset.sim }); if (r.ok) { if (sim.dataset.sim !== 'expire') markSentId(r.data.id); setDeposit(r.data); } return; }
    const ks = t.closest('[data-kyc-set]'); if (ks) { window.TILT_WALLET_MOCK.setKyc(ks.dataset.kycSet); await loadMe(); paneWd(); return; }
    const dec = t.closest('[data-dec]'); if (dec && st.wd.w) { window.TILT_WALLET_MOCK.decide(st.wd.w.id, dec.dataset.dec, dec.dataset.dec === 'reject' ? 'Адрес получателя в списке рискованных (демо-причина)' : ''); await loadHist(); loadMe(); return; }
    const pct = t.closest('[data-pct]');
    if (pct) {
      const v = Math.floor(bal('USDT') * Number(pct.dataset.pct) / 100);
      st.wd.draft.amount = v ? toInput(v) : ''; st.wd.server = null; st.wd.touched.amount = true;
      $('#wd-amount').value = st.wd.draft.amount; wdSummary(); showFieldMsgs(); return;
    }
    const fx = t.closest('[data-fix-net]'); if (fx) { st.wd.net = fx.dataset.fixNet; st.wd.server = null; paneWd(); $('#wd-address').focus(); return; }
    if (t.closest('[data-wd-review]')) { wdReview(); return; }
    if (t.closest('[data-wd-edit]')) { st.wd.step = 'form'; st.wd.err = ''; paneWd(); $('#wd-address').focus(); return; }
    if (t.closest('[data-wd-confirm]')) { wdSubmit(); return; }
    if (t.closest('[data-wd-cancel]')) { wdCancel(); return; }
    if (t.closest('[data-wd-new]')) { st.wd.w = null; st.wd.step = 'form'; st.wd.err = ''; lastWd = ''; paneWd(); hist(); const a = $('#wd-address'); if (a) a.focus(); return; }
    const hf = t.closest('[data-hf]'); if (hf) { if (st.hist.type === hf.dataset.hf) return; st.hist.type = hf.dataset.hf; st.hist.items = null; hist(); loadHist(); return; }
    const op = t.closest('[data-open]'); if (op) { openItem(op.dataset.open); return; }
    const rt = t.closest('[data-retry]');
    if (rt) { if (rt.dataset.retry === 'cfg') loadCfg(); else { st.hist.err = null; st.hist.items = null; hist(); loadHist(); } }
  });
  document.addEventListener('input', (e) => {
    const id = e.target.id, W = st.wd;
    if (id === 'wd-address') { W.draft.address = e.target.value; if (W.server && W.server.field === 'address') W.server = null; showFieldMsgs(); }
    else if (id === 'wd-memo') { W.draft.memo = e.target.value; if (W.server && W.server.field === 'memo') W.server = null; showFieldMsgs(); }
    else if (id === 'wd-amount') { W.draft.amount = e.target.value; if (W.server && W.server.field === 'amount') W.server = null; wdSummary(); showFieldMsgs(); }
  });
  document.addEventListener('focusout', (e) => {
    const m = { 'wd-address': 'address', 'wd-memo': 'memo', 'wd-amount': 'amount' }[e.target.id];
    if (m && e.target.value.trim()) { st.wd.touched[m] = true; showFieldMsgs(); }
  });
  document.addEventListener('keydown', (e) => {
    const tab = e.target.closest && e.target.closest('.wl-tabs [role="tab"]');
    if (tab && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
      e.preventDefault(); const tabs = $$('.wl-tabs [role="tab"]'), i = tabs.indexOf(tab);
      const n = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      setTab(tabs[n].dataset.tab, true);
    }
    if (e.key === 'Enter' && (e.target.id === 'wd-amount' || e.target.id === 'wd-address' || e.target.id === 'wd-memo')) { e.preventDefault(); wdReview(); }
  });

  /* ---------- старт ---------- */
  document.body.classList.toggle('is-guest', !C.user());
  if (location.hash === '#withdraw') setTab('withdraw');
  hist();
  loadCfg();
  loadMe().then(loadHist);
})();
