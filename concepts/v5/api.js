/* TILT v5: клиент API по docs/API.md.
   mode 'mock' — ответы собирают обработчики из api-*.js и хранят состояние в localStorage;
   mode 'live' — те же вызовы идут fetch'ем на сервер (Next.js, src/app/api). Переключение: ?api=live или localStorage tilt:api-mode.
   Каждый вызов возвращает конверт { ok, data } | { ok:false, error:{ code, message, field? } }. */
(function () {
  'use strict';
  const routes = [];
  const q = new URLSearchParams(location.search);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  const api = {
    mode: q.get('api') || localStorage.getItem('tilt:api-mode') || 'mock',
    base: '',                     // в live-режиме префикс сервера, если фронт не на том же домене
    latency: [220, 650],          // mock: задержка «сети», чтобы состояния загрузки были видны

    /** mock-обработчик: api.route('POST', '/api/kyc/submit', ({ params, query, body }) => data) */
    route(method, pattern, handler) {
      const keys = [];
      const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
      routes.push({ method, re, keys, handler });
    },

    async request(method, path, body) {
      if (api.mode === 'live') return live(method, path, body);
      const url = new URL(path, location.origin);
      const r = routes.find((x) => x.method === method && x.re.test(url.pathname));
      const [a, b] = api.latency;
      await wait(a + Math.random() * (b - a));
      if (!r) return { ok: false, error: { code: 'NOT_FOUND', message: `Нет mock-обработчика ${method} ${url.pathname}` } };
      const m = url.pathname.match(r.re), params = {};
      r.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));
      try { return { ok: true, data: await r.handler({ params, query: Object.fromEntries(url.searchParams), body }) }; }
      catch (e) { if (e && e.code) return { ok: false, error: e }; console.error(e); return { ok: false, error: { code: 'INTERNAL', message: 'Что-то сломалось на нашей стороне. Попробуй ещё раз.' } }; }
    },
    get: (p) => api.request('GET', p),
    post: (p, b) => api.request('POST', p, b),
    patch: (p, b) => api.request('PATCH', p, b),
    del: (p) => api.request('DELETE', p),

    /** в обработчике: api.fail('KYC_REQUIRED', 'Сначала пройди верификацию') */
    fail(code, message, field) { const e = { code, message }; if (field) e.field = field; throw e; },

    store: {
      get(k, def) { try { const v = localStorage.getItem(k); return v == null ? def : JSON.parse(v); } catch { return def; } },
      set(k, v) { localStorage.setItem(k, JSON.stringify(v)); },
    },

    uuid: () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2)),

    /** деньги: строки в минимальных единицах (2 знака у DEMO и USDT) */
    money: {
      toMinor: (n) => String(Math.round(Number(String(n).replace(',', '.').replace(/\s/g, '')) * 100)),
      toNum: (minor) => Number(minor) / 100,
      fmt(minor, cur) {
        const n = Number(minor) / 100, whole = Number.isInteger(n);
        const s = n.toLocaleString('ru-RU', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }).replace(/ /g, ' ');
        return cur ? `${s} ${cur}` : s;
      },
    },
  };

  /** Случайный id этого браузера: сервер запоминает его при входе, ставке и платеже, чтобы админ видел связанные аккаунты.
   *  Ничего о человеке не содержит. Очистил хранилище — получит новый. */
  function deviceId() {
    try {
      let id = localStorage.getItem('tilt:device');
      if (!id || !/^[A-Za-z0-9_-]{16,64}$/.test(id)) { id = 'd' + api.uuid().replace(/[^A-Za-z0-9]/g, ''); localStorage.setItem('tilt:device', id); }
      return id;
    } catch { return null; }
  }

  async function live(method, path, body) {
    const init = { method, credentials: 'include', headers: {} };
    const dev = deviceId(); if (dev) init.headers['X-Device-Id'] = dev;
    if (body instanceof FormData) init.body = body;
    else if (body !== undefined) { init.body = JSON.stringify(body); init.headers['Content-Type'] = 'application/json'; }
    try {
      const res = await fetch(api.base + path, init);
      const j = await res.json().catch(() => null);
      return j && typeof j.ok === 'boolean' ? j : { ok: false, error: { code: 'INTERNAL', message: `Сервер ответил ${res.status}` } };
    } catch { return { ok: false, error: { code: 'NETWORK', message: 'Нет связи с сервером. Проверь интернет.' } }; }
  }

  window.TILT_API = api;
})();
