/* TILT v5: mock-обработчики «Аккаунта» по docs/API.md (register, check-login, login, logout, reset-request).
   Аккаунты живут в localStorage tilt:accounts. Пароль открытым текстом не хранится: только соль и PBKDF2-SHA256
   (в старом браузере без crypto.subtle — FNV-1a с солью, для демо этого хватает).
   Игрок и баланс страницы по-прежнему пишет core.js (tilt:user, tilt:balance) — это делает auth.js после ответа. */
(function () {
  'use strict';
  const api = window.TILT_API; if (!api) return;
  const K = 'tilt:accounts';
  const RE_LOGIN = /^[A-Za-z0-9_]{3,16}$/, RE_MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const RESERVED = ['admin', 'tilt', 's1mple', 'donk', 'faker', 'support', 'moderator', 'root'];   // демо: занятые логины
  const START = '1000000';   // 10 000 DEMO в минимальных единицах (как START_BALANCE в core.js)
  const TERMS = '2026-12';

  const accounts = () => api.store.get(K, []);
  const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  async function hash(pass, salt) {
    if (window.crypto && crypto.subtle && window.TextEncoder) {
      const enc = new TextEncoder();
      const key = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveBits']);
      return 'pbkdf2$' + hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 60000, hash: 'SHA-256' }, key, 256));
    }
    let h = 0x811c9dc5; const s = salt + ':' + pass;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return 'fnv$' + h.toString(16);
  }
  const salt = () => hex(crypto.getRandomValues ? crypto.getRandomValues(new Uint8Array(12)) : [Date.now() & 255]);

  const taken = (login) => { const l = login.toLowerCase(); return RESERVED.includes(l) || accounts().some((a) => a.login.toLowerCase() === l); };
  /* свободный вариант рядом с занятым: login_7, login7, login_ru… первый свободный */
  function suggest(login) {
    const base = login.replace(/[^A-Za-z0-9_]/g, '').slice(0, 13) || 'player';
    const tails = ['_' + (2 + Math.floor(Math.random() * 8)), String(10 + Math.floor(Math.random() * 89)), '_gg', '_' + new Date().getFullYear() % 100, '_pro'];
    for (const t of tails) { const v = (base + t).slice(0, 16); if (RE_LOGIN.test(v) && !taken(v)) return v; }
    return (base.slice(0, 10) + '_' + Math.floor(1000 + Math.random() * 8999)).slice(0, 16);
  }
  function me(a) {
    const kyc = api.store.get('tilt:kyc', null);
    return {
      user: { id: a.id, login: a.login, email: a.email, role: 'PLAYER', createdAt: a.createdAt },
      balances: [{ currency: 'DEMO', amount: START }, { currency: 'USDT', amount: String(api.store.get('tilt:balance:USDT', '0')) }],
      kyc: { status: (kyc && kyc.status) || 'NONE', level: (kyc && kyc.level) || 0 },
      limits: { withdrawDailyLeft: { amount: '0', currency: 'USDT' } },
    };
  }

  /* лимит 20 проверок в минуту, как на сервере */
  const hits = [];
  api.route('POST', '/api/auth/check-login', ({ body }) => {
    const now = Date.now(); while (hits.length && now - hits[0] > 60000) hits.shift();
    if (hits.length >= 20) api.fail('RATE_LIMIT', 'Слишком часто. Подожди минуту и проверь снова');
    hits.push(now);
    const login = String((body && body.login) || '').trim();
    if (!RE_LOGIN.test(login)) api.fail('VALIDATION', 'Логин: 3–16 знаков, латиница, цифры и подчёркивание', 'login');
    return taken(login) ? { available: false, suggestion: suggest(login) } : { available: true };
  });

  api.route('POST', '/api/auth/register', async ({ body }) => {
    const b = body || {}, login = String(b.login || '').trim(), email = String(b.email || '').trim().toLowerCase(), pass = String(b.password || '');
    if (!RE_LOGIN.test(login)) api.fail('VALIDATION', 'Логин: 3–16 знаков, латиница, цифры и подчёркивание', 'login');
    if (taken(login)) api.fail('VALIDATION', `Логин ${login} уже занят`, 'login_taken');
    if (!RE_MAIL.test(email)) api.fail('VALIDATION', 'Нужен адрес вида name@mail.ru', 'email');
    if (accounts().some((a) => a.email === email)) api.fail('VALIDATION', 'На эту почту уже есть аккаунт. Войди или восстанови пароль', 'email_taken');
    if (pass.length < 8) api.fail('VALIDATION', 'Пароль от 8 знаков', 'weak_password');
    if (b.ageConfirmed !== true) api.fail('VALIDATION', 'Подтверди, что тебе есть 18', 'ageConfirmed');
    const s = salt();
    const a = { id: api.uuid(), login, email, salt: s, hash: await hash(pass, s), termsVersion: b.termsVersion || TERMS, createdAt: new Date().toISOString() };
    const all = accounts(); all.push(a); api.store.set(K, all);
    return me(a);
  });

  api.route('POST', '/api/auth/login', async ({ body }) => {
    const id = String((body && body.login) || '').trim().toLowerCase(), pass = String((body && body.password) || '');
    const a = accounts().find((x) => x.login.toLowerCase() === id || x.email === id);
    // не выдаём, что именно не так: логин или пароль
    if (!a || (await hash(pass, a.salt)) !== a.hash) api.fail('UNAUTHORIZED', 'Логин или пароль не подходят', 'password');
    return me(a);
  });

  /* смена пароля: у готового игрока kirill_s пароля в макете нет, принимаем любой текущий */
  api.route('POST', '/api/auth/password', async ({ body }) => {
    const u = api.store.get('tilt:user', null), b = body || {}; if (!u) api.fail('UNAUTHORIZED', 'Сначала войди');
    const all = accounts(), a = all.find((x) => x.login === u.login), next = String(b.next || '');
    if (a && (await hash(String(b.current || ''), a.salt)) !== a.hash) api.fail('VALIDATION', 'Текущий пароль не подходит', 'current');
    if (next.length < 8) api.fail('VALIDATION', 'Пароль от 8 знаков', 'next');
    if (next === b.current) api.fail('VALIDATION', 'Новый пароль совпадает с текущим', 'next');
    if (a) { a.salt = salt(); a.hash = await hash(next, a.salt); api.store.set(K, all); }
    return {};
  });

  api.route('POST', '/api/auth/logout', () => ({}));

  api.route('POST', '/api/auth/reset-request', ({ body }) => {
    const email = String((body && body.email) || '').trim();
    if (!RE_MAIL.test(email)) api.fail('VALIDATION', 'Нужен адрес вида name@mail.ru', 'email');
    return {};   // всегда ok: не выдаём, есть ли такой адрес
  });
})();
