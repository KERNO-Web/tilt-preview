/* TILT v5: mock кошелька по docs/API.md, разделы «Кошелёк» и «Mock-режим».
   Состояние в localStorage, общие ключи с админкой:
     tilt:payments        — массив Deposit | Withdrawal текущего игрока (поля с «_» — служебные поля mock, наружу не отдаются);
     tilt:balance:USDT    — баланс USDT строкой в минимальных единицах; tilt:balance — DEMO (целое, как в core.js);
     tilt:kyc             — объект Kyc; tilt:user — игрок.
   Кто двигает деньги в mock: только этот модуль (функция tick).
     депозит CREDITED  → +credited на USDT один раз (флаг _applied);
     вывод создан      → −amount сразу (заморозка, как wd:<id>:hold);
     вывод REJECTED / CANCELLED / FAILED → +amount один раз (флаг _released).
   Админка в mock меняет только status (и reason / txHash), деньги не трогает, иначе будет двойное движение.
   Таймеры mock, чтобы трекер было видно без админки: депозит после «Я отправил» идёт сам; вывод до 1 000 USDT одобряется сам,
   выше — ждёт решения админки (ручная проверка).
   ?mockfail=config|deposit|withdraw|history — один раз вернуть ошибку провайдера, чтобы посмотреть экран ошибки. */
(function () {
  'use strict';
  const api = window.TILT_API; if (!api) return;
  const S = api.store;
  const K = { pay: 'tilt:payments', usdt: 'tilt:balance:USDT', demo: 'tilt:balance', kyc: 'tilt:kyc', user: 'tilt:user', idem: 'tilt:wallet-idem', addr: 'tilt:wallet-addr' };
  const q = new URLSearchParams(location.search);
  const failOnce = new Set((q.get('mockfail') || '').split(',').filter(Boolean));
  const maybeFail = (what) => { if (failOnce.has(what)) { failOnce.delete(what); api.fail('PROVIDER_ERROR', 'Платёжный провайдер не ответил. Попробуй ещё раз через минуту.'); } };

  const M = (usdt) => ({ amount: String(Math.round(usdt * 100)), currency: 'USDT' });
  const RX = {
    TRC20: '^T[1-9A-HJ-NP-Za-km-z]{33}$',
    EVM: '^0x[0-9a-fA-F]{40}$',
    TON: '^(EQ|UQ)[A-Za-z0-9_-]{46}$',
    BTC: '^(bc1[02-9ac-hj-np-z]{11,71}|[13][1-9A-HJ-NP-Za-km-z]{25,34})$',
    LTC: '^(ltc1[02-9ac-hj-np-z]{11,71}|[LM3][1-9A-HJ-NP-Za-km-z]{26,33})$',
  };
  const net = (code, name, o) => ({ code, name, minDeposit: M(o.min), minWithdraw: M(o.minW || o.min), withdrawFee: M(o.fee), confirmations: o.conf, addressRegex: o.rx, memoRequired: !!o.memo, enabled: true });
  /* суммы и комиссии — демо-настройки mock, в бою их отдаёт сервер из настроек админки */
  const CONFIG = {
    currency: 'USDT',
    coins: [
      { code: 'USDT', name: 'Tether', networks: [
        net('TRC20', 'Tron (TRC-20)', { min: 10, fee: 1, conf: 20, rx: RX.TRC20 }),
        net('ERC20', 'Ethereum (ERC-20)', { min: 20, fee: 5, conf: 12, rx: RX.EVM }),
        net('TON', 'TON', { min: 5, fee: 0.5, conf: 1, rx: RX.TON, memo: 1 }),
        net('BEP20', 'BNB Chain (BEP-20)', { min: 10, fee: 0.8, conf: 15, rx: RX.EVM }),
      ] },
      { code: 'BTC', name: 'Bitcoin', networks: [net('BTC', 'Bitcoin', { min: 20, fee: 6, conf: 2, rx: RX.BTC })] },
      { code: 'ETH', name: 'Ethereum', networks: [net('ERC20', 'Ethereum (ERC-20)', { min: 20, fee: 5, conf: 12, rx: RX.EVM })] },
      { code: 'TON', name: 'Toncoin', networks: [net('TON', 'TON', { min: 5, fee: 0.5, conf: 1, rx: RX.TON, memo: 1 })] },
      { code: 'LTC', name: 'Litecoin', networks: [net('LTC', 'Litecoin', { min: 10, fee: 0.3, conf: 6, rx: RX.LTC })] },
    ],
    rates: { USDT: '1.00', BTC: '97000.00', ETH: '3600.00', TON: '5.50', LTC: '105.00' },
    kycForWithdraw: true,
    withdrawDailyLimit: M(5000),
    mock: true,                       // только mock: экран показывает, что адреса демо
  };
  const MANUAL_OVER = 100000;         // вывод больше 1 000 USDT (в минимальных единицах) ждёт админку
  const DEP_TTL = 60 * 60e3;          // адрес живёт час
  const T = { wait: 3500, conf: 1100, approve: 7000, send: 3500, done: 6000 };
  const DEMO_DEPOSIT = 10000;         // демо-перевод: 100 USDT в монете сети

  const EXPLORER = {
    TRC20: (h) => `https://tronscan.org/#/transaction/${h}`, ERC20: (h) => `https://etherscan.io/tx/${h}`, BEP20: (h) => `https://bscscan.com/tx/${h}`,
    TON: (h) => `https://tonviewer.com/transaction/${h}`, BTC: (h) => `https://mempool.space/tx/${h}`, LTC: (h) => `https://litecoinspace.org/tx/${h}`,
  };
  const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz', HEX = '0123456789abcdef', B32 = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l', B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const rnd = (abc, n) => Array.from({ length: n }, () => abc[Math.floor(Math.random() * abc.length)]).join('');
  /* демо-адреса проходят формат сети, но видно, что они ненастоящие: Demo / dem в начале */
  function demoAddress(network) {
    switch (network) {
      case 'TRC20': return 'TDemo' + rnd(B58, 29);
      case 'ERC20': case 'BEP20': return '0xde30' + rnd(HEX, 36);
      case 'TON': return 'UQDemo' + rnd(B64, 42);
      case 'BTC': return 'bc1qdem' + rnd(B32, 35);
      case 'LTC': return 'ltc1qdem' + rnd(B32, 35);
      default: return 'demo-' + rnd(HEX, 16);
    }
  }
  const demoHash = (network) => (network === 'ERC20' || network === 'BEP20' ? '0x' : '') + rnd(HEX, 64);
  function qrUri(network, address, memo) {
    switch (network) {
      case 'TRC20': return `tron:${address}`;
      case 'ERC20': return `ethereum:${address}`;
      case 'BEP20': return `ethereum:${address}@56`;
      case 'TON': return `ton://transfer/${address}${memo ? `?text=${memo}` : ''}`;
      case 'BTC': return `bitcoin:${address}`;
      case 'LTC': return `litecoin:${address}`;
      default: return address;
    }
  }

  const find = (coin, network) => {
    const c = CONFIG.coins.find((x) => x.code === coin); const n = c && c.networks.find((x) => x.code === network && x.enabled);
    return c && n ? { c, n } : null;
  };
  const list = () => { const v = S.get(K.pay, []); return Array.isArray(v) ? v : []; };
  const save = (v) => S.set(K.pay, v);
  const usdt = () => { const v = Number(S.get(K.usdt, '0')); return Number.isFinite(v) ? v : 0; };
  const addUsdt = (minor) => S.set(K.usdt, String(Math.max(0, usdt() + Math.round(minor))));
  const pub = (p) => Object.fromEntries(Object.entries(p).filter(([k]) => k[0] !== '_'));
  const now = () => Date.now(), iso = (t) => new Date(t == null ? now() : t).toISOString();
  const user = () => S.get(K.user, null);
  const needUser = () => { if (!user()) api.fail('UNAUTHORIZED', 'Войди, чтобы пользоваться кошельком.'); };
  const kyc = () => S.get(K.kyc, null) || { status: 'NONE', level: 0, documents: [] };
  const coinAmount = (coin, minor) => { const r = Number(CONFIG.rates[coin] || 1); const v = minor / 100 / r; return coin === 'USDT' ? v.toFixed(2) : String(+v.toFixed(coin === 'BTC' ? 8 : 6)); };
  const dayKey = (t) => new Date(t).toDateString();
  const isHold = (w) => !['REJECTED', 'CANCELLED', 'FAILED'].includes(w.status);
  const dailyUsed = () => list().filter((p) => p.type === 'withdrawal' && isHold(p) && dayKey(p.createdAt) === dayKey(now())).reduce((a, p) => a + Number(p.amount.amount), 0);
  const dailyLeft = () => Math.max(0, Number(CONFIG.withdrawDailyLimit.amount) - dailyUsed());

  /* шаг «сети»: продвинуть статусы по таймеру и применить деньги ровно один раз */
  function tick() {
    const all = list(), t = now(); let dirty = false;
    all.forEach((p) => {
      if (p.type === 'deposit') {
        const need = (p.confirmations && p.confirmations.need) || 1;
        p.confirmations = p.confirmations || { have: 0, need };
        if (p.status === 'WAITING' && !p._sentAt && t > Date.parse(p.expiresAt)) { p.status = 'EXPIRED'; dirty = true; }
        if (p._sentAt && (p.status === 'WAITING' || p.status === 'CONFIRMING') && t - p._sentAt > T.wait) {
          const have = Math.min(need, Math.floor((t - p._sentAt - T.wait) / T.conf) + 1);
          if (p.status === 'WAITING') { p.status = 'CONFIRMING'; dirty = true; }
          if (have > p.confirmations.have) { p.confirmations.have = have; dirty = true; }
        }
        if (p.status === 'CONFIRMING' || p.status === 'CREDITED') {
          if (!p.txHash) { p.txHash = demoHash(p.network); p.explorerUrl = EXPLORER[p.network] ? EXPLORER[p.network](p.txHash) : null; dirty = true; }
          if (!p.coinAmount) { p.coinAmount = coinAmount(p.coin, DEMO_DEPOSIT); dirty = true; }
        }
        if (p.status === 'CONFIRMING' && p.confirmations.have >= need) { p.status = 'CREDITED'; dirty = true; }
        if (p.status === 'CREDITED') {
          if (!p.credited) { p.credited = M(DEMO_DEPOSIT / 100); p.confirmations.have = need; dirty = true; }
          if (!p._applied) { addUsdt(Number(p.credited.amount)); p._applied = true; p._creditedAt = t; dirty = true; }
        }
      } else if (p.type === 'withdrawal') {
        const upd = Date.parse(p.updatedAt || p.createdAt);
        const move = (st, extra) => { p.status = st; p.updatedAt = iso(t); Object.assign(p, extra || {}); dirty = true; };
        if (p.status === 'REQUESTED' && !p._manual && t - Date.parse(p.createdAt) > T.approve) move('APPROVED');
        else if (p.status === 'APPROVED' && t - upd > T.send) { const h = demoHash(p.network); move('SENDING', { txHash: h, explorerUrl: EXPLORER[p.network] ? EXPLORER[p.network](h) : null }); }
        else if (p.status === 'SENDING' && t - upd > T.done) move('COMPLETED');
        if ((p.status === 'SENDING' || p.status === 'COMPLETED') && !p.txHash) { p.txHash = demoHash(p.network); p.explorerUrl = EXPLORER[p.network] ? EXPLORER[p.network](p.txHash) : null; dirty = true; }
        if (!isHold(p) && !p._released) { addUsdt(Number(p.amount.amount)); p._released = true; dirty = true; }
      }
    });
    if (dirty) save(all);
    return all;
  }

  function guessNetwork(addr) {
    const a = String(addr || '').trim();
    if (new RegExp(RX.TRC20).test(a)) return 'Tron (TRC-20)';
    if (new RegExp(RX.EVM).test(a)) return 'Ethereum или BNB Chain';
    if (new RegExp(RX.TON).test(a)) return 'TON';
    if (new RegExp(RX.BTC).test(a)) return 'Bitcoin';
    if (new RegExp(RX.LTC).test(a)) return 'Litecoin';
    return '';
  }
  const minorOf = (v) => {
    if (v && typeof v === 'object') return Math.round(Number(v.amount));
    const n = Number(String(v == null ? '' : v).replace(',', '.').replace(/\s/g, ''));
    return Number.isFinite(n) ? Math.round(n * 100) : NaN;
  };

  /* ---------- маршруты ---------- */
  api.route('GET', '/api/wallet/config', () => { maybeFail('config'); return JSON.parse(JSON.stringify(CONFIG)); });

  api.route('GET', '/api/me', () => {
    const u = user(); if (!u) return { user: null };
    tick();
    const k = kyc();
    return {
      user: { id: u.id || 'u_demo', login: u.login, email: u.email || '', role: u.role || 'PLAYER', createdAt: u.since || u.createdAt || iso() },
      balances: [{ currency: 'DEMO', amount: String(Math.round(Number(S.get(K.demo, 10000)) * 100)) }, { currency: 'USDT', amount: String(usdt()) }],
      kyc: { status: k.status || 'NONE', level: k.level || 0 },
      limits: { withdrawDailyLeft: { amount: String(dailyLeft()), currency: 'USDT' } },
    };
  });

  /* GET /api/kyc — тот же объект, что пишет экран верификации; здесь только чтение, чтобы кошелёк жил без kyc-модуля */
  api.route('GET', '/api/kyc', () => { needUser(); const k = kyc(); return { documents: [], level: 0, ...k, status: k.status || 'NONE' }; });

  api.route('POST', '/api/wallet/deposits', ({ body }) => {
    needUser(); maybeFail('deposit');
    const f = find(body && body.coin, body && body.network);
    if (!f) api.fail('VALIDATION', 'Эта монета или сеть сейчас не принимается.', 'network');
    const all = tick();
    const active = all.find((p) => p.type === 'deposit' && p.coin === f.c.code && p.network === f.n.code && p.status === 'WAITING');
    if (active) return pub(active);
    const addrs = S.get(K.addr, {}), key = f.c.code + ':' + f.n.code;
    if (!addrs[key]) { addrs[key] = { address: demoAddress(f.n.code), memo: f.n.memoRequired ? String(Math.floor(100000000 + Math.random() * 899999999)) : undefined }; S.set(K.addr, addrs); }
    const { address, memo } = addrs[key], t = now();
    const d = { id: 'dep_' + t.toString(36) + rnd(HEX, 4), type: 'deposit', coin: f.c.code, network: f.n.code, address, qr: qrUri(f.n.code, address, memo),
      minAmount: f.n.minDeposit, status: 'WAITING', confirmations: { have: 0, need: f.n.confirmations }, expiresAt: iso(t + DEP_TTL), createdAt: iso(t) };
    if (memo) d.memo = memo;
    all.unshift(d); save(all.slice(0, 200));
    return pub(d);
  });

  api.route('GET', '/api/wallet/deposits/:id', ({ params }) => {
    needUser();
    const d = tick().find((p) => p.type === 'deposit' && p.id === params.id);
    if (!d) api.fail('NOT_FOUND', 'Такого пополнения нет.');
    return pub(d);
  });

  api.route('POST', '/api/wallet/withdrawals', ({ body }) => {
    needUser(); maybeFail('withdraw');
    const b = body || {};
    const cfgKyc = CONFIG.kycForWithdraw && kyc().status !== 'VERIFIED';
    if (cfgKyc) api.fail('KYC_REQUIRED', 'Сначала пройди верификацию: без неё вывод закрыт.');
    const f = find(b.coin, b.network);
    if (!f) api.fail('VALIDATION', 'Выбери монету и сеть.', 'network');
    const address = String(b.address || '').trim();
    if (!new RegExp(f.n.addressRegex).test(address)) {
      const g = guessNetwork(address);
      api.fail('VALIDATION', g ? `Это похоже на адрес ${g}, а выбрана сеть ${f.n.name}.` : `Это не адрес сети ${f.n.name}. Проверь, что скопировал его целиком.`, 'address');
    }
    if (f.n.memoRequired && !String(b.memo || '').trim()) api.fail('VALIDATION', 'Для этой сети нужен memo. Возьми его там же, где адрес.', 'memo');
    const amount = minorOf(b.amount);
    if (!Number.isFinite(amount) || amount <= 0) api.fail('VALIDATION', 'Введи сумму.', 'amount');
    if (amount < Number(f.n.minWithdraw.amount)) api.fail('VALIDATION', `Минимум для вывода ${api.money.fmt(f.n.minWithdraw.amount, 'USDT')}.`, 'amount');
    if (amount <= Number(f.n.withdrawFee.amount)) api.fail('VALIDATION', 'Сумма меньше комиссии сети.', 'amount');

    /* повтор: тот же ключ и то же тело — та же заявка */
    const sig = JSON.stringify([f.c.code, f.n.code, address, b.memo || '', amount]);
    const idem = S.get(K.idem, {});
    if (b.idempotencyKey && idem[b.idempotencyKey]) {
      if (idem[b.idempotencyKey].sig !== sig) api.fail('IDEMPOTENCY_MISMATCH', 'Эта заявка уже отправлена с другими данными. Обнови страницу.');
      const was = tick().find((p) => p.id === idem[b.idempotencyKey].id); if (was) return pub(was);
    }
    tick();
    if (amount > usdt()) api.fail('INSUFFICIENT_FUNDS', `На счёте ${api.money.fmt(usdt(), 'USDT')}. Это меньше суммы вывода.`, 'amount');
    if (amount > dailyLeft()) api.fail('LIMIT', `Сегодня можно вывести ещё ${api.money.fmt(dailyLeft(), 'USDT')}. Лимит обновится завтра.`, 'amount');

    const fee = Number(f.n.withdrawFee.amount), t = now();
    const w = { id: 'wd_' + t.toString(36) + rnd(HEX, 4), type: 'withdrawal', coin: f.c.code, network: f.n.code, address,
      amount: { amount: String(amount), currency: 'USDT' }, fee: { amount: String(fee), currency: 'USDT' }, receive: { amount: String(amount - fee), currency: 'USDT' },
      coinAmount: coinAmount(f.c.code, amount - fee), status: 'REQUESTED', createdAt: iso(t), updatedAt: iso(t), _manual: amount > MANUAL_OVER };
    if (f.n.memoRequired) w.memo = String(b.memo).trim();
    addUsdt(-amount);                                   // заморозка: wd:<id>:hold
    const all = list(); all.unshift(w); save(all.slice(0, 200));
    if (b.idempotencyKey) { idem[b.idempotencyKey] = { sig, id: w.id }; S.set(K.idem, idem); }
    return pub(w);
  });

  api.route('POST', '/api/wallet/withdrawals/:id/cancel', ({ params }) => {
    needUser();
    const all = tick(), w = all.find((p) => p.type === 'withdrawal' && p.id === params.id);
    if (!w) api.fail('NOT_FOUND', 'Такой заявки нет.');
    if (w.status !== 'REQUESTED') api.fail('CONFLICT', 'Заявку уже проверили, отменить её нельзя.');
    w.status = 'CANCELLED'; w.updatedAt = iso(); save(all);
    return pub(tick().find((p) => p.id === w.id));
  });

  api.route('GET', '/api/wallet/history', ({ query }) => {
    needUser(); maybeFail('history');
    const type = query.type || 'all';
    /* адреса, на которые ничего не пришло и срок которых вышел, в историю не попадают: это не платёж */
    const items = tick().filter((p) => (type === 'all' || p.type === type) && !(p.type === 'deposit' && p.status === 'EXPIRED' && !p._sentAt))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).map(pub);
    return { items, nextCursor: null };
  });

  /* только при mock-провайдере (как в контракте админки) */
  api.route('POST', '/api/admin/deposits/:id/simulate', ({ params, body }) => {
    const all = tick(), d = all.find((p) => p.type === 'deposit' && p.id === params.id);
    if (!d) api.fail('NOT_FOUND', 'Такого пополнения нет.');
    const step = body && body.step;
    if (step === 'confirm' && (d.status === 'WAITING' || d.status === 'CONFIRMING')) { d.status = 'CONFIRMING'; d.confirmations.have = Math.min(d.confirmations.need, d.confirmations.have + 1); d._sentAt = d._sentAt || now(); }
    else if (step === 'credit' && d.status !== 'CREDITED') { d.status = 'CREDITED'; d._sentAt = d._sentAt || now(); }
    else if (step === 'expire' && d.status === 'WAITING') { d.status = 'EXPIRED'; d.expiresAt = iso(); d._sentAt = null; }
    save(all);
    return pub(tick().find((p) => p.id === d.id));
  });

  /* помощники только для экрана в mock-режиме (их нет в бою) */
  window.TILT_WALLET_MOCK = {
    /* игрок нажал «Я отправил»: в mock это и есть «перевод в сети» */
    markSent(id) { const all = list(), d = all.find((p) => p.id === id); if (d && !d._sentAt && d.status === 'WAITING') { d._sentAt = now(); save(all); } },
    setKyc(status) { const k = kyc(); S.set(K.kyc, { ...k, status, level: status === 'VERIFIED' ? 1 : 0, reviewedAt: status === 'VERIFIED' ? iso() : k.reviewedAt }); },
    decide(id, decision, reason) {
      const all = list(), w = all.find((p) => p.id === id); if (!w || w.status !== 'REQUESTED') return;
      w.status = decision === 'approve' ? 'APPROVED' : 'REJECTED'; w.updatedAt = iso(); if (reason) w.reason = reason; save(all); tick();
    },
    guessNetwork,
  };
})();
