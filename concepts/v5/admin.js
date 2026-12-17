/* TILT v5: админка — каркас (роутер по hash, диалоги, тосты, состояния загрузки/пусто/ошибка) и разделы
   «Обзор», «Ставки», «Настройки», «Журнал». Матчи и источники — admin-matches.js; игроки, верификация, платежи — admin-people.js.
   Все данные идут через window.TILT_API (mock или live), разметка от режима не зависит. */
(function () {
  'use strict';
  const api = window.TILT_API;
  Object.assign(window.TILT_ICONS, {
    'layout-dashboard': '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
    swords: '<polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5"/><line x1="13" x2="19" y1="19" y2="13"/><line x1="16" x2="20" y1="16" y2="20"/><line x1="19" x2="21" y1="21" y2="19"/><polyline points="14.5 6.5 18 3 21 3 21 6 17.5 9.5"/><line x1="5" x2="9" y1="14" y2="18"/><line x1="7" x2="4" y1="17" y2="20"/><line x1="3" x2="5" y1="19" y2="21"/>',
    plug: '<path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/>',
    'shield-check': '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
    settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    'scroll-text': '<path d="M15 12h-5"/><path d="M15 8h-5"/><path d="M19 17V5a2 2 0 0 0-2-2H4"/><path d="M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    'chevron-up': '<path d="m18 15-6-6-6 6"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    'rotate-cw': '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>',
    'zoom-in': '<circle cx="11" cy="11" r="8"/><line x1="21" x2="16.65" y1="21" y2="16.65"/><line x1="11" x2="11" y1="8" y2="14"/><line x1="8" x2="14" y1="11" y2="11"/>',
    'zoom-out': '<circle cx="11" cy="11" r="8"/><line x1="21" x2="16.65" y1="21" y2="16.65"/><line x1="8" x2="14" y1="11" y2="11"/>',
    maximize: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
    'triangle-alert': '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    'refresh-cw': '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    'arrow-right': '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    'arrow-left': '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/>',
    ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
    'external-link': '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    'circle-check': '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    'circle-alert': '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
    'circle-help': '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
    gavel: '<path d="m14.5 12.5-8 8a2.119 2.119 0 1 1-3-3l8-8"/><path d="m16 16 6-6"/><path d="m8 8 6-6"/><path d="m9 7 8 8"/><path d="m21 11-8-8"/>',
    'undo-2': '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"/>',
    play: '<polygon points="6 3 20 12 6 21 6 3"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    pencil: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
  });

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const I = (n, c = 'ic') => `<svg class="${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${window.TILT_ICONS[n] || ''}</svg>`;
  const plural = (n, one, few, many) => { const a = Math.abs(n) % 10, b = Math.abs(n) % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; };
  const NB = ' ';

  /* ---------- числа, деньги, время ---------- */
  const nf = new Intl.NumberFormat('ru-RU'), nf2 = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const num = (n) => nf.format(n).replace(/\s/g, NB);
  const minus = (s) => s.replace(/^-/, '−');
  /** деньги из минимальных единиц: '1250050' → '12 500,50' */
  const amt = (minor, opt) => { const n = Number(minor) / 100; const s = (opt && opt.whole) || Number.isInteger(n) ? nf.format(Math.round(n)) : nf2.format(n); return minus(s.replace(/\s/g, NB)); };
  const M = (m, opt) => (m ? `${amt(m.amount, opt)}${NB}${m.currency}` : '—');
  const signed = (minor, cur) => { const v = Number(minor); return (v > 0 ? '+' : '') + amt(v) + (cur ? NB + cur : ''); };
  /** крупная сумма для Doto: разряды через узкий отступ */
  const bigNum = (minor) => { const n = Math.round(Number(minor) / 100); const s = nf.format(Math.abs(n)).split(/\s/).join('<i class="th"></i>'); return (n < 0 ? '−' : '') + s; };
  const odds = (v) => (Number(v) / 1000).toFixed(2);
  const dtf = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' }), tf = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' });
  const dfl = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
  const dayKey = (d) => d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate();
  function when(iso, opt) {
    if (!iso) return '—';
    const d = new Date(iso), n = new Date(), k = dayKey(d), t = dayKey(n);
    const y = new Date(n); y.setDate(n.getDate() - 1); const tm = new Date(n); tm.setDate(n.getDate() + 1);
    const day = k === t ? 'сегодня' : k === dayKey(y) ? 'вчера' : k === dayKey(tm) ? 'завтра' : dtf.format(d).replace('.', '');
    return opt === 'day' ? day : `${day}, ${tf.format(d)}`;
  }
  function ago(iso) {
    if (!iso) return '—';
    const s = (Date.now() - Date.parse(iso)) / 1000;
    if (s < 0) { const m = Math.round(-s / 60); return m < 60 ? `через ${m} мин` : m < 1440 ? `через ${Math.round(m / 60)} ч` : `через ${Math.round(m / 1440)} дн`; }
    if (s < 60) return 'только что';
    const m = Math.round(s / 60); if (m < 60) return `${m} мин назад`;
    const h = Math.round(m / 60); if (h < 24) return `${h} ч назад`;
    const d = Math.round(h / 24); return `${d} ${plural(d, 'день', 'дня', 'дней')} назад`;
  }
  const waited = (iso) => { const m = Math.round((Date.now() - Date.parse(iso)) / 6e4); return m < 60 ? `${m} мин` : m < 1440 ? `${Math.round(m / 60)} ч` : `${Math.round(m / 1440)} дн`; };
  const dateLong = (iso) => (iso ? dfl.format(new Date(iso)).replace(' г.', '') : '—');

  /* ---------- игры и команды ---------- */
  const GK = { CS2: 'cs2', DOTA2: 'dota', LOL: 'lol' }, GN = { CS2: 'CS2', DOTA2: 'Dota 2', LOL: 'LoL' };
  const GICON = window.TILT_GICON;
  const gmark = (g) => `<svg class="gmark" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${GICON[GK[g] || g]}"/></svg>`;
  const gchip = (g) => `<span class="gchip gchip--${GK[g]}">${gmark(g)}${GN[g]}</span>`;
  const logo = (t, s = 20) => (t && t.logo ? `<img class="logo" src="logos/${esc(t.logo)}.png" alt="" width="${s}" height="${s}" loading="lazy">` : `<span class="mono" style="width:${s}px;height:${s}px" aria-hidden="true">${esc((t && (t.mono || (t.short || t.name || '?').slice(0, 2).toUpperCase())) || '?')}</span>`);
  const side = (s) => (s === 'TEAM1' ? 'П1' : 'П2');

  /* ---------- метки статусов ---------- */
  const chip = (t, k) => `<span class="chip${k ? ' chip--' + k : ''}">${t}</span>`;
  const ST = {
    match: (m) => (m.status === 'LIVE' ? chip('Лайв', 'acc') : m.status === 'SCHEDULED' ? chip('Скоро') : m.status === 'CANCELLED' ? chip('Отменён', 'mute') : m.settled ? chip('Рассчитан', 'ok') : chip('Ждёт расчёта', 'ht')),
    bet: (s) => ({ PENDING: chip('Ждёт'), WON: chip('Выиграла', 'ok'), LOST: chip('Проиграла', 'mute'), REFUNDED: chip('Возврат', 'ink') }[s] || chip(s)),
    leg: (s) => ({ PENDING: 'ждёт', WON: 'выиграл', LOST: 'проиграл', VOID: 'возврат' }[s] || s),
    kyc: (s) => ({ NONE: chip('Нет', 'mute'), DRAFT: chip('Черновик', 'mute'), PENDING: chip('Ждёт проверки', 'ht'), VERIFIED: chip('Подтверждена', 'ok'), REJECTED: chip('Отклонена', 'bad'), RESUBMIT: chip('Повтор') }[s] || chip(s)),
    pay: (p) => (p.type === 'deposit'
      ? ({ WAITING: chip('Ждёт оплаты'), CONFIRMING: chip(`Подтверждения ${p.confirmations ? p.confirmations.have + '/' + p.confirmations.need : ''}`, 'ink'), CREDITED: chip('Зачислен', 'ok'), EXPIRED: chip('Истёк', 'mute'), FAILED: chip('Ошибка', 'bad') }[p.status] || chip(p.status))
      : ({ REQUESTED: chip('На проверке', 'ht'), APPROVED: chip('Одобрен'), SENDING: chip('Отправляется', 'ink'), CHECKING: chip('Выясняем у провайдера', 'ink'), COMPLETED: chip('Отправлен', 'ok'), REJECTED: chip('Отклонён', 'bad'), FAILED: chip('Ошибка', 'bad'), CANCELLED: chip('Отменён игроком', 'mute') }[p.status] || chip(p.status)))
      + (p.alarm ? ' ' + chip(`${I('triangle-alert')}Тревога, проверь вручную`, 'alarm') : ''),
  };

  /* ---------- запросы ---------- */
  async function call(method, path, body) {
    const r = await api.request(method, path, body);
    if (r.ok) return r.data;
    const e = new Error(r.error.message || 'Ошибка'); e.code = r.error.code; e.field = r.error.field; throw e;
  }
  const qs = (o) => { const p = Object.entries(o).filter(([, v]) => v !== '' && v != null && v !== false); return p.length ? '?' + p.map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&') : ''; };

  /* ---------- тосты ---------- */
  function toast(title, opt = {}) {
    const box = $('#toasts');
    const el = document.createElement('div');
    el.className = 'toast' + (opt.kind === 'err' ? ' toast--err' : '');
    el.innerHTML = `${I(opt.kind === 'err' ? 'circle-alert' : 'circle-check')}<div><b>${esc(title)}</b>${opt.text ? `<span>${esc(opt.text)}</span>` : ''}${opt.action ? `<button class="t-act" type="button">${esc(opt.action.label)}</button>` : ''}</div><button class="ib" type="button" aria-label="Закрыть уведомление">${I('x')}</button>`;
    const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 200); };
    el.querySelector('.ib').addEventListener('click', close);
    if (opt.action) el.querySelector('.t-act').addEventListener('click', () => { close(); opt.action.fn(); });
    box.appendChild(el);
    while (box.children.length > 4) box.firstElementChild.remove();
    setTimeout(close, opt.kind === 'err' ? 8000 : opt.action ? 8000 : 4500);
  }
  const fail = (e, title) => toast(title || 'Не получилось', { kind: 'err', text: e && e.message });

  /* ---------- кнопка в работе ---------- */
  async function busy(btn, fn) {
    if (!btn || btn.getAttribute('aria-busy') === 'true') return;
    const html = btn.innerHTML, w = btn.offsetWidth;
    btn.setAttribute('aria-busy', 'true'); btn.disabled = true; btn.style.minWidth = w + 'px';
    btn.innerHTML = '<span class="busy" aria-hidden="true"><i></i><i></i><i></i></span><span class="sr">Подожди</span>';
    try { return await fn(); }
    finally { if (btn.isConnected) { btn.innerHTML = html; btn.disabled = false; btn.removeAttribute('aria-busy'); btn.style.minWidth = ''; } }
  }

  /* ---------- диалог: один <dialog>, фокус и Esc даёт браузер ---------- */
  const dlg = $('#dlg');
  let dlgDone = null;
  /**
   * dialog({ title, body, wide, actions:[{ label, kind, value, submit, onClick(root) → false чтобы не закрывать }], onOpen(root) })
   * → Promise со значением нажатой кнопки или null при отмене
   */
  function dialog(o) {
    if (dlgDone) dlgDone(null);
    dlg.className = 'dlg' + (o.wide ? ' dlg--wide' : '');
    const acts = (o.actions || [{ label: 'Закрыть', value: null }]);
    dlg.innerHTML = `<form class="dlg-in" method="dialog" novalidate>
      <div class="dlg-h"><h2 id="dlg-h">${o.title}</h2><button class="ib" type="button" data-x aria-label="Закрыть окно">${I('x')}</button></div>
      <div class="dlg-b">${typeof o.body === 'string' ? o.body : ''}</div>
      <div class="dlg-f">${acts.map((a, i) => `<button type="${a.submit ? 'submit' : 'button'}" class="b ${a.kind ? 'b--' + a.kind : ''}" data-a="${i}">${a.label}</button>`).join('')}</div></form>`;
    const root = dlg.querySelector('.dlg-in'), body = root.querySelector('.dlg-b');
    if (o.body instanceof Node) body.appendChild(o.body);
    return new Promise((resolve) => {
      let settled = false;
      /* событие close приходит асинхронно: от прошлого окна его надо пропустить, пока открыто новое */
      const onClose = () => { if (!dlg.open) done(null); };
      const done = (v) => { if (settled) return; settled = true; if (dlgDone === done) dlgDone = null; dlg.removeEventListener('close', onClose); if (dlg.open) dlg.close(); resolve(v); };
      dlgDone = done;
      root.querySelector('[data-x]').addEventListener('click', () => done(null));
      /* Enter в поле браузер сам превращает в клик по кнопке submit, поэтому submit только гасим */
      root.addEventListener('submit', (e) => e.preventDefault());
      $$('[data-a]', root).forEach((b) => b.addEventListener('click', async (e) => {
        e.preventDefault();
        if (b.disabled || b.getAttribute('aria-busy') === 'true') return;
        const a = acts[+b.dataset.a];
        if (a.onClick) {
          let r;
          if (a.busy === false) r = await a.onClick(root, b); else r = await busy(b, () => a.onClick(root, b));
          if (r === false) return;
          done(r === undefined ? (a.value ?? true) : r);
        } else done(a.value ?? null);
      }));
      dlg.addEventListener('close', onClose);
      dlg.showModal();
      if (o.onOpen) o.onOpen(root);
      const f = root.querySelector('[autofocus]') || root.querySelector('.dlg-b input:not([type=hidden]), .dlg-b select, .dlg-b textarea, .dlg-b button');
      if (f) f.focus();
    });
  }
  /** ошибка поля в диалоге/форме */
  function fieldErr(root, name, msg) {
    const f = root.querySelector(`[data-f="${name}"]`);
    if (!f) return false;
    f.classList.toggle('is-err', !!msg);
    const e = f.querySelector('.fld-e'); if (e) e.textContent = msg || '';
    const inp = f.querySelector('input, select, textarea');
    if (inp) { inp.setAttribute('aria-invalid', msg ? 'true' : 'false'); if (msg) inp.focus(); }
    return true;
  }
  const clearErrs = (root) => $$('.fld.is-err', root).forEach((f) => { f.classList.remove('is-err'); const e = f.querySelector('.fld-e'); if (e) e.textContent = ''; });
  let uid = 0;
  const fid = (p) => `${p}-${++uid}`;
  /** поле формы с подписью, подсказкой и местом под ошибку */
  function fld(name, label, control, hint) {
    const id = fid('f');
    const ctl = control.replace(/<(input|select|textarea)/, `<$1 id="${id}" aria-describedby="${id}-e${hint ? ` ${id}-h` : ''}"`);
    return `<div class="fld" data-f="${name}"><label for="${id}">${label}</label>${ctl}${hint ? `<span class="fld-h" id="${id}-h">${hint}</span>` : ''}<span class="fld-e" id="${id}-e" aria-live="polite"></span></div>`;
  }

  /* ---------- состояния ---------- */
  function loading(el, kind = 'table', n = 6) {
    if (!el) return;
    el.setAttribute('aria-busy', 'true');
    if (kind === 'panel') el.innerHTML = `<div class="sk-rows" aria-hidden="true">${'<span class="sk" style="height:120px"></span>'}<div class="sk-row">${'<span class="sk"></span>'.repeat(5)}</div><div class="sk-row">${'<span class="sk"></span>'.repeat(5)}</div></div><span class="sr">Загружаем</span>`;
    else el.innerHTML = `<div class="sk-rows" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<div class="sk-row">${Array.from({ length: 5 }, (_, j) => `<span class="sk" style="width:${60 + ((i * 7 + j * 13) % 40)}%"></span>`).join('')}</div>`).join('')}</div><span class="sr">Загружаем</span>`;
  }
  function errorBox(el, e, retry) {
    if (!el) return;
    el.removeAttribute('aria-busy');
    el.innerHTML = `<div class="st-box st-box--err" role="alert"><h2>Не загрузилось</h2><p>${esc(e && e.message || 'Сервер не ответил')}</p>${e && e.code ? `<code>${esc(e.code)}</code>` : ''}<button class="b b--ink" type="button" data-retry>${I('refresh-cw')}Повторить</button></div>`;
    el.querySelector('[data-retry]').addEventListener('click', retry);
  }
  const empty = (o) => `<div class="st-box${o.sm ? ' st-box--sm' : ''}">${o.n != null ? `<span class="st-n" aria-hidden="true">${o.n}</span>` : ''}<h2>${o.title}</h2>${o.text ? `<p>${o.text}</p>` : ''}${o.action || ''}</div>`;
  const done = (el) => el && el.removeAttribute('aria-busy');

  /* ---------- роутер ---------- */
  const NAV = [
    ['overview', 'Обзор', 'layout-dashboard'], ['matches', 'Матчи', 'swords'], ['sources', 'Источники', 'plug'], ['bets', 'Ставки', 'ticket'],
    ['players', 'Игроки', 'users'], ['kyc', 'Верификация', 'shield-check'], ['payments', 'Платежи', 'wallet'], ['settings', 'Настройки', 'settings'], ['audit', 'Журнал', 'scroll-text'],
  ];
  const views = {};
  let nav = 0, leave = [];
  const A = {
    $, $$, esc, I, plural, num, amt, M, signed, bigNum, odds, when, ago, waited, dateLong, GK, GN, gmark, gchip, logo, side, chip, ST,
    call, qs, toast, fail, busy, dialog, fieldErr, clearErrs, fld, fid, loading, errorBox, empty, done, NB,
    view(name, def) { views[name] = def; },
    /** токен перехода: ответ пришёл после ухода со страницы — не рисуем */
    tok: (el) => (el ? { nav, el, n: (el._req = (el._req || 0) + 1) } : nav),
    /** устарел: ушли со страницы или по этому блоку уже ушёл более новый запрос (ответы mock приходят не по порядку) */
    stale: (t) => (typeof t === 'object' ? t.nav !== nav || t.el._req !== t.n : t !== nav),
    onLeave(fn) { leave.push(fn); },
    go(h) { if (location.hash === '#' + h) route(); else location.hash = h; },
    route: () => route(),
    head(title, sub, actions) { return `<div class="ph"><div class="ph-t"><h1 tabindex="-1" data-h>${title}</h1>${sub ? `<p data-sub>${sub}</p>` : ''}</div>${actions ? `<div class="ph-a">${actions}</div>` : ''}</div>`; },
    dialogOpen: () => dlg.open,
    copy: async (text, what) => { try { await navigator.clipboard.writeText(text); toast((what || 'Текст') + ' скопирован'); } catch (e) { toast('Не скопировалось', { kind: 'err', text: 'Браузер не дал доступ к буферу. Выдели и скопируй вручную' }); } },
    badges,
  };
  window.ADM = A;

  function parseHash() {
    const raw = decodeURIComponent(location.hash.slice(1)) || 'overview';
    const [path, query] = raw.split('?');
    const parts = path.split('/').filter(Boolean);
    return { name: parts[0] || 'overview', args: parts.slice(1), q: Object.fromEntries(new URLSearchParams(query || '')) };
  }
  let first = true;
  function route() {
    const { name, args, q } = parseHash();
    const v = views[name] ? name : 'overview';
    nav++;
    leave.forEach((f) => { try { f(); } catch (e) { /* уход со страницы */ } }); leave = [];
    if (dlg.open && dlgDone) dlgDone(null);
    const main = $('#main');
    main.innerHTML = '';
    $$('#adm-nav a').forEach((a) => (a.dataset.v === v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    const cur = $(`#adm-nav a[data-v="${v}"]`); if (cur && cur.scrollIntoView && innerWidth <= 1180) cur.scrollIntoView({ block: 'nearest', inline: 'center' });
    document.title = (views[v].title || 'Админка') + ' — админка TILT';
    views[v].render(main, args, q);
    if (!first) { const h = main.querySelector('[data-h]'); (h || main).focus({ preventScroll: true }); window.scrollTo(0, 0); }
    first = false;
  }

  function renderNav() {
    $('#adm-nav').innerHTML = `<ul>${NAV.map(([id, t, ic]) => `<li><a href="#${id}" data-v="${id}">${I(ic)}<span>${t}</span><span class="q" data-q="${id}" hidden></span></a></li>`).join('')}</ul>
      <div class="adm-nav-foot">${api.mode === 'mock' ? `Данные: <b>mock</b>, хранятся в этом браузере. Ответы приходят с задержкой ${api.latency[0]}–${api.latency[1]} мс` : 'Данные: <b>сервер</b>'}</div>`;
    $('#api-mode').innerHTML = api.mode === 'mock' ? '<b>mock</b>' : '<b>live</b>';
  }
  async function badges() {
    try {
      const d = await call('GET', '/api/admin/overview?period=day');
      const set = (id, n, label) => { const el = $(`[data-q="${id}"]`); if (!el) return; el.hidden = !n; el.textContent = n; el.setAttribute('aria-label', label); };
      set('kyc', d.queues.kyc.count, `${d.queues.kyc.count} ждут проверки`);
      set('payments', d.queues.withdrawals.count, `${d.queues.withdrawals.count} ждут вывода`);
      set('matches', d.matchesNeedSettle, `${d.matchesNeedSettle} ждут расчёта`);
    } catch (e) { /* счётчики не критичны */ }
  }

  /* ================= ОБЗОР ================= */
  A.view('overview', {
    title: 'Обзор',
    render(main, args, q) {
      let period = ['day', 'week', 'month'].includes(q.period) ? q.period : 'day';
      main.innerHTML = A.head('Обзор', 'Деньги считаем в USDT. DEMO-ставки в GGR не входят', `<button class="b" type="button" data-refresh>${I('refresh-cw')}Обновить</button>`) + '<div id="ov"></div>';
      const box = $('#ov', main);
      $('[data-refresh]', main).addEventListener('click', (e) => busy(e.currentTarget, load));
      async function load() {
        const t = A.tok(box);
        if (!box.firstChild) loading(box, 'panel');
        try { const d = await call('GET', '/api/admin/overview' + qs({ period })); if (A.stale(t)) return; draw(d); }
        catch (e) { if (!A.stale(t)) errorBox(box, e, load); }
      }
      function delta(cur, prev) {
        if (!prev) return '<span class="dl">прошлый период пуст</span>';
        const p = Math.round(((cur - prev) / Math.abs(prev)) * 100);
        return `<span class="dl ${p > 0 ? 'up' : p < 0 ? 'down' : ''}">${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(p)}% к прошлому</span>`;
      }
      /* экспресс дня: все ставят один билет, поэтому отдельный счётчик «сколько отдадим, если зайдёт» и выключатель */
      function xdBlock(x) {
        const r = Number(x.payout.amount) / Math.max(1, Number(x.maxPayout.amount));
        return `<section aria-labelledby="ov-x"><div class="sec-h"><h2 class="h3" id="ov-x">Экспресс дня</h2><span>${!x.enabled ? 'снят с главной, новые ставки не принимаем' : x.full ? 'потолок выплаты достигнут, новые ставки не принимаем' : `на главной, +${x.boostPercent}% к коэффициенту`}</span>
            <div class="ph-a"><a class="lnk" href="#settings">Настройки</a></div></div>
          <div class="xdr">
            <p class="xdr-l">${x.legs.map(esc).join(' + ')}<b class="num">коэф. ${esc(x.odds)}</b></p>
            <dl class="xdr-s"><div><dt>Ставок</dt><dd class="num">${num(x.bets)}</dd></div><div><dt>Поставили</dt><dd class="num">${M(x.stake, { whole: true })}</dd></div><div><dt>Если зайдёт, выплатим</dt><dd class="num">${M(x.payout, { whole: true })}</dd></div></dl>
            <div class="bar${r >= 0.95 ? ' full' : r >= 0.8 ? ' warn' : ''}" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(r * 100)}" aria-label="Выплата экспресса дня от потолка: ${Math.round(r * 100)}%"><i style="width:${Math.min(100, r * 100)}%"></i></div>
            <p class="xdr-c">${Math.round(r * 100)}% от потолка выплаты ${M(x.maxPayout, { whole: true })}. Ставка игрока до ${M(x.maxStake)}</p>
            <button class="b${x.enabled ? '' : ' b--ink'}" type="button" data-xd-sw="${x.enabled ? 0 : 1}">${x.enabled ? 'Снять с главной' : 'Вернуть на главную'}</button>
          </div></section>`;
      }
      box.addEventListener('click', (e) => {
        const sw = e.target.closest('[data-xd-sw]'); if (!sw) return;
        busy(sw, async () => { try { await call('POST', '/api/admin/xday', { enabled: sw.dataset.xdSw === '1' }); await load(); } catch (er) { fail(er); } });
      });
      function draw(d) {
        done(box);
        const P = { day: ['День', 'за 24 часа'], week: ['Неделя', 'за 7 дней'], month: ['Месяц', 'за 30 дней'] };
        const max = Math.max(1, ...d.series.map((s) => Number(s.turnover)));
        const cap = { day: ['24 ч назад', 'сейчас'], week: ['7 дней назад', 'сегодня'], month: ['30 дней назад', 'сегодня'] }[period];
        const ggr = Number(d.ggr.amount);
        const q = d.queues;
        const desc = d.series.map((s) => amt(s.turnover, { whole: true })).join(', ');
        const iw = d.invalidWebhooks || { count: 0 };
        const al = [
          d.withdrawalAlarms && [d.withdrawalAlarms, `${plural(d.withdrawalAlarms, 'вывод', 'вывода', 'выводов')} с тревогой: провайдер прислал статус, который спорит с нашим`, '#payments/all?status=ALARM', 'Проверить'],
          d.resultAlarms && [d.resultAlarms, `${plural(d.resultAlarms, 'матч', 'матча', 'матчей')}: провайдер статистики спорит с записанным итогом карты`, '#matches?status=ALARM', 'Сверить итог'],
          d.settleIncomplete && [d.settleIncomplete, `${plural(d.settleIncomplete, 'ручной расчёт начат', 'ручных расчёта начаты', 'ручных расчётов начаты')} и не ${d.settleIncomplete === 1 ? 'завершён' : 'завершены'}`, '#matches?status=ALARM', 'Повторить расчёт'],
          iw.count && [iw.count, `${plural(iw.count, 'вебхук', 'вебхука', 'вебхуков')} с неверной подписью, последний ${ago(iw.lastAt)}. Тело не сохранено`, '#sources', 'К платёжным провайдерам'],
          d.matchesNeedSettle && [d.matchesNeedSettle, `${plural(d.matchesNeedSettle, 'матч закончился', 'матча закончились', 'матчей закончились')}, итога от провайдера нет`, '#matches?status=NEED_SETTLE', 'Рассчитать'],
          d.xday && d.xday.enabled && Number(d.xday.payout.amount) >= 0.8 * Number(d.xday.maxPayout.amount) && ['!', `Экспресс дня: если зайдёт, выплатим ${M(d.xday.payout)} при потолке ${M(d.xday.maxPayout)}`, '#settings', 'Изменить потолок'],
          d.unmatched && [d.unmatched, plural(d.unmatched, 'матч статистики не сопоставлен', 'матча статистики не сопоставлены', 'матчей статистики не сопоставлены'), '#sources', 'Привязать'],
        ].filter(Boolean);
        box.innerHTML = `
          <div class="ov">
            <section class="cp ov-top" aria-labelledby="ov-h">
              <div class="ov-h"><div><b id="ov-h">Деньги ${P[period][1]}</b></div>
                <div class="seg" role="group" aria-label="Период">${Object.entries(P).map(([k, [t]]) => `<button type="button" data-p="${k}" aria-pressed="${k === period}">${t}</button>`).join('')}</div></div>
              <div class="ov-grid">
                <dl class="ov-ggr"><dt>GGR: ставки минус выплаты</dt>
                  <dd><span class="big${ggr < 0 ? ' big--neg' : ''}">${bigNum(d.ggr.amount)}</span><span class="big-c">USDT</span></dd>
                  <small>${[d.marginActual != null ? `Фактическая маржа ${String(d.marginActual).replace('.', ',')}%` : '', Number(d.prev.ggr.amount) ? delta(ggr, Number(d.prev.ggr.amount)).replace(/<[^>]+>/g, '') : '', `DEMO-оборот ${M(d.demoTurnover, { whole: true })}`].filter(Boolean).join(', ')}</small></dl>
                <div><div class="dots" role="img" aria-label="Оборот USDT по отрезкам: ${esc(desc)}">${d.series.map((s, i) => `<i${i === d.series.length - 1 ? ' class="last"' : ''} style="height:${Math.max(3, (Number(s.turnover) / max) * 100)}%"></i>`).join('')}</div>
                  <div class="dots-cap"><span>${cap[0]}</span><span>оборот по ${period === 'day' ? 'часам' : 'дням'}</span><span>${cap[1]}</span></div></div>
              </div>
              <dl class="ov-stats">
                <div class="ov-st"><dt>Оборот ставок</dt><dd>${amt(d.turnover.amount, { whole: true })}<small>USDT</small></dd>${delta(Number(d.turnover.amount), Number(d.prev.turnover.amount))}</div>
                <div class="ov-st"><dt>Активные игроки</dt><dd>${num(d.activePlayers)}</dd>${delta(d.activePlayers, d.prev.activePlayers)}</div>
                <div class="ov-st"><dt>Депозиты, ${d.deposits.count}</dt><dd>${amt(d.deposits.amount, { whole: true })}<small>USDT</small></dd>${delta(Number(d.deposits.amount), Number(d.prev.deposits.amount))}</div>
                <div class="ov-st"><dt>Выводы, ${d.withdrawals.count}</dt><dd>${amt(d.withdrawals.amount, { whole: true })}<small>USDT</small></dd>${delta(Number(d.withdrawals.amount), Number(d.prev.withdrawals.amount))}</div>
              </dl>
            </section>
            <section aria-labelledby="ov-a"><div class="sec-h"><h2 class="h3" id="ov-a">Тревоги</h2>${al.length ? `<span>${al.length} ${plural(al.length, 'пункт', 'пункта', 'пунктов')}, сверху самое срочное</span>` : ''}</div>
              ${al.length ? `<div class="als">${al.map(([n, t, href, cta]) => `<a class="al" href="${href}"><b>${n}</b><span>${t}</span><em>${cta}${I('arrow-right')}</em></a>`).join('')}</div>` : empty({ sm: true, title: 'Тревог нет', text: 'Расчёты, выплаты и вебхуки сходятся' })}</section>
            ${d.xday ? xdBlock(d.xday) : ''}
            <div class="ov-row">
              <section aria-labelledby="ov-q"><div class="sec-h"><h2 class="h3" id="ov-q">Очереди</h2><span>то, что ждёт человека</span></div>
                <div class="qs">
                  <a class="qcard" href="#kyc"><span>Ждут проверки KYC</span><b class="qcard-n${q.kyc.count ? ' hot' : ''}">${q.kyc.count}</b>
                    <small>${q.kyc.count ? `Самая старая ждёт ${waited(q.kyc.oldestAt)}` : 'Все заявки проверены'}</small><em>Открыть очередь ${I('arrow-right')}</em></a>
                  <a class="qcard" href="#payments"><span>Ждут вывода</span><b class="qcard-n${q.withdrawals.count ? ' hot' : ''}">${q.withdrawals.count}</b>
                    <small>${q.withdrawals.count ? `На ${M(q.withdrawals.amount)}, самый старый ждёт ${waited(q.withdrawals.oldestAt)}` : 'Очередь пуста'}</small><em>Открыть выводы ${I('arrow-right')}</em></a>
                </div></section>
              <section aria-labelledby="ov-b"><div class="sec-h"><h2 class="h3" id="ov-b">Расход API</h2><span>за месяц, по бюджету провайдера</span><div class="ph-a"><a class="lnk" href="#sources">Источники</a></div></div>
                <div class="bud">${d.providers.length ? d.providers.map((p) => { const r = p.monthUsed / p.monthBudget; return `<div class="bud-r"><b>${esc(p.title)}</b>
                  <div class="bar${r >= 0.95 ? ' full' : r >= 0.8 ? ' warn' : ''}" role="meter" aria-valuemin="0" aria-valuemax="${p.monthBudget}" aria-valuenow="${p.monthUsed}" aria-label="${esc(p.title)}: израсходовано ${Math.round(r * 100)}%"><i style="width:${Math.min(100, r * 100)}%"></i></div>
                  <span class="bud-n">${num(p.monthUsed)} из ${num(p.monthBudget)}</span>
                  ${p.lastError ? `<small class="err">${esc(p.lastError.message)}</small>` : r >= 0.8 ? `<small>Осталось ${num(p.monthBudget - p.monthUsed)} ${esc(p.unit || '')}</small>` : ''}</div>`; }).join('') : empty({ sm: true, title: 'Нет провайдеров с бюджетом' })}</div></section>
            </div>
            <section aria-labelledby="ov-e"><div class="sec-h"><h2 class="h3" id="ov-e">Последние ошибки воркера</h2><span>${d.workerErrors.length ? 'новые сверху' : ''}</span></div>
              ${d.workerErrors.length ? `<div class="errs">${d.workerErrors.map((e) => `<div class="err-r"><time datetime="${e.at}">${when(e.at)}</time><b>${esc(e.provider)}</b><span><code>${esc(e.code)}</code>${esc(e.message)}</span></div>`).join('')}</div>` : empty({ sm: true, title: 'Ошибок нет', text: 'Воркер отработал без сбоев' })}</section>
          </div>`;
        $$('[data-p]', box).forEach((b) => b.addEventListener('click', () => { period = b.dataset.p; history.replaceState(null, '', '#overview?period=' + period); load(); }));
      }
      load();
    },
  });

  /* ================= СТАВКИ ================= */
  A.betLegs = (b) => `<div class="legs-x">${b.selections.map((s, i) => `<div class="leg-x${s.status === 'LOST' ? ' lost' : ''}" style="--g:${{ CS2: '#FF7A2A', DOTA2: '#F0444B', LOL: '#9C7FF0' }[s.game] || '#0E0D0C'}">
      <span class="n">${i + 1}</span><span class="m"><b>${esc(s.team1)} — ${esc(s.team2)}</b><small>${s.game ? gchip(s.game) : ''}${esc(s.tournament || '')}</small></span>
      <span class="p">${s.market === 'MAP_WINNER' ? `Карта ${s.map}: ` : ''}победа ${side(s.side)}, ${ST.leg(s.status)}</span><span class="k">${odds(s.odds)}</span>
      ${s.voidReason || s.late ? `<span class="leg-why">${s.late ? chip('после старта', s.voidReason ? 'mute' : 'bad') + ' ' : ''}${s.voidReason ? esc(s.voidReason.replace(/^admin: /, 'Аннулировано, ')) : 'Ставка сделана после фактического старта матча, ещё не возвращена'}</span>` : ''}</div>`).join('')}
    ${b.selections.some((s) => !s.voidReason) ? `<div class="legs-act"><button class="b" type="button" data-void="${esc(b.id)}">${I('ban')}Аннулировать${b.kind === 'EXPRESS' ? ' ставку или событие' : ' ставку'}</button></div>` : ''}</div>`;
  /* аннулировать ставку целиком или одно событие экспресса: коэффициент 1.00, обязательны пункт правил и причина */
  const VOIDR = ['Явная ошибка в коэффициенте', 'Ставка после фактического старта матча', 'Мультиаккаунт, связанные ставки', 'Договорной матч по решению организатора'];
  A.voidDialog = async (b) => {
    const legs = b.selections.map((s, i) => ({ s, i })).filter((x) => !x.s.voidReason);
    const scope = b.kind === 'EXPRESS' && legs.length > 1 ? `<div class="fld" data-f="scope"><span class="lbl" id="vs-l">Что аннулировать</span><div class="rd" role="radiogroup" aria-labelledby="vs-l"><label><input type="radio" name="sc" value="" checked>Всю ставку</label>${legs.map(({ s, i }) => `<label><input type="radio" name="sc" value="${esc(s.selectionId)}">Событие ${i + 1}: ${esc(s.team1)} — ${esc(s.team2)}</label>`).join('')}</div><span class="fld-e" aria-live="polite"></span></div>` : '';
    const paid = b.status === 'WON' || b.status === 'LOST';
    return dialog({
      title: `Аннулировать ставку №${esc(b.id.replace(/^b/, ''))}?`,
      body: `<p>${M(b.stake)}, кэф ${odds(b.odds)}, ${ST.bet(b.status)}</p>
        <div class="warn" role="note"><b>Событие считается с кэфом 1.00.</b><span>${paid ? 'Ставка уже рассчитана: разницу с тем, что начислено, проведём одной корректировкой. Баланс игрока может уйти в минус' : scope ? 'Вся ставка — сумма вернётся игроку. Одно событие — экспресс доиграет на остальных' : 'Сумма вернётся игроку целиком'} Отменить аннулирование нельзя</span></div>
        ${scope}
        <div class="fld" data-f="pick"><span class="lbl" id="vr-l">Причина</span><div class="rd" role="radiogroup" aria-labelledby="vr-l">${VOIDR.map((x) => `<label><input type="radio" name="p" value="${esc(x)}">${esc(x)}</label>`).join('')}<label><input type="radio" name="p" value="">Другое</label></div><span class="fld-e" aria-live="polite"></span></div>
        ${fld('rule', 'Пункт правил', '<input class="in" name="rule" maxlength="32" autocomplete="off" placeholder="например 5.3">', 'Без пункта правил решение не сохранится: игрок должен видеть, на что ссылаемся')}
        ${fld('text', 'Текст для игрока и журнала', '<textarea class="ta" name="text" rows="2" placeholder="Что случилось"></textarea>')}`,
      actions: [{ label: 'Не трогать', value: null }, { label: 'Аннулировать', kind: 'bad-fill', onClick: async (root) => {
        clearErrs(root);
        const p = root.querySelector('[name=p]:checked'), rule = root.querySelector('[name=rule]').value.trim(), txt = root.querySelector('[name=text]').value.trim();
        const sc = root.querySelector('[name=sc]:checked');
        if (!p) { fieldErr(root, 'pick', 'Выбери причину'); root.querySelector('[name=p]').focus(); return false; }
        if (!rule) { fieldErr(root, 'rule', 'Укажи пункт правил'); return false; }
        if (!p.value && txt.length < 5) { fieldErr(root, 'text', 'Напиши причину своими словами'); return false; }
        try { return await call('POST', `/api/admin/bets/${b.id}/void`, { rule, reason: [p.value, txt].filter(Boolean).join('. '), ...(sc && sc.value ? { selectionId: sc.value } : {}) }); } catch (e) { if (!fieldErr(root, e.field, e.message)) fail(e); return false; }
      } }],
    });
  };
  /* ---------- ручная проверка: связи и чек-лист вывода (docs/RULES-RESEARCH.md, 9.1) ---------- */
  const RK = { DEVICE: 'устройство', WALLET: 'кошелёк', IP: 'IP' };
  const rvRow = (kind, title, text, extra) => `<div class="rv-r rv-r--${kind}">${I({ ok: 'circle-check', bad: 'triangle-alert', unk: 'circle-help', inf: 'circle-alert' }[kind])}<b>${title}</b>${text ? `<p>${text}</p>` : ''}${extra || ''}</div>`;
  /** связанные аккаунты: сильные (устройство, кошелёк) и слабые (только IP) */
  A.linksList = (links) => `<div class="rv-l">${links.map((l) => `<div><a class="lnk" href="#players/${esc(l.userId)}">${esc(l.login)}</a>${l.reasons.map((r) => chip(r.weak ? `${RK[r.kind]}, слабый` : RK[r.kind], r.weak ? 'mute' : 'bad')).join(' ')}${l.blocked ? chip(I('lock') + 'заблокирован', 'bad') : ''}${l.riskFlag ? chip(I('flag') + 'риск', 'acc') : ''}${l.opposingBets ? `<span>встречных ставок: <b>${l.opposingBets}</b></span>` : l.sharedMatches ? `<span>общих матчей: ${l.sharedMatches}</span>` : ''}</div>`).join('')}</div>`;
  A.linksRow = (links) => {
    if (!links || !links.length) return rvRow('ok', 'Связанных аккаунтов нет', 'Устройство, IP и кошельки ни с кем не совпадают');
    const strong = links.filter((l) => l.strong);
    if (!strong.length) return rvRow('unk', `Общий IP с ${links.length} ${plural(links.length, 'аккаунтом', 'аккаунтами', 'аккаунтами')}`, 'Сам по себе общий IP не нарушение: семья, общежитие, кафе. Смотри, нет ли встречных ставок', A.linksList(links));
    const opp = strong.reduce((a, l) => a + l.opposingBets, 0);
    return rvRow('bad', `Связан с ${strong.length} ${plural(strong.length, 'аккаунтом', 'аккаунтами', 'аккаунтами')} по устройству или кошельку`, opp ? `Есть встречные ставки на одни матчи (${opp}). Это признак мультиаккаунта: по правилам такие ставки аннулируются, депозиты возвращаются` : 'Встречных ставок нет. Разбирать как мультиаккаунт, только если есть ещё признаки', A.linksList(links));
  };
  A.wageringRow = (wg) => {
    if (Number(wg.deposited.amount) === 0) return rvRow('unk', 'Депозитов нет', 'Деньги на балансе не из пополнений: проверь корректировки и бонусы');
    const pct = Math.min(100, Math.round((Number(wg.wagered.amount) / Number(wg.deposited.amount)) * 100));
    const bar = `<span class="rv-bar" role="img" aria-label="Проставлено ${pct}%"><i style="width:${pct}%"></i></span>`;
    const pend = Number(wg.pending.amount) ? ` Ещё ${M(wg.pending)} стоит в ставках без результата` : '';
    return wg.done
      ? rvRow('ok', 'Депозит проставлен x1', `Поставлено ${M(wg.wagered)} при депозитах ${M(wg.deposited)}.${pend}`, bar)
      : rvRow('bad', `Депозит не проставлен: осталось ${M(wg.left)}`, `Поставлено ${M(wg.wagered)} из ${M(wg.deposited)}. Не конфисковать: предложить доиграть или вывести с удержанием, как написано в правилах.${pend}`, bar);
  };
  /** чек-лист карточки вывода; возвращает и список того, что не в порядке, для окна подтверждения */
  A.reviewRows = (r) => {
    const bad = [];
    const rows = [];
    rows.push(r.kyc.status === 'VERIFIED' ? rvRow('ok', 'Верификация пройдена', r.kyc.fullName ? `${esc(r.kyc.fullName)}${r.kyc.birthDate ? ', ' + esc(r.kyc.birthDate) : ''}${r.kyc.country ? ', ' + esc(r.kyc.country) : ''}` : '') : (bad.push('верификация не пройдена'), rvRow('bad', 'Верификация не пройдена', 'Без KYC вывод не одобряем')));
    rows.push(A.wageringRow(r.wagering)); if (!r.wagering.done) bad.push('депозит не проставлен x1');
    const a = r.address;
    if (a.sameAsDeposit === true) rows.push(rvRow('ok', 'Вывод на тот же кошелёк, с которого был депозит', a.usedBefore ? 'На этот адрес уже выводили раньше' : ''));
    else if (a.sameAsDeposit === false) { bad.push('адрес вывода не совпадает с кошельком депозита'); rows.push(rvRow('bad', 'Адрес вывода не совпадает с кошельком депозита', `Депозиты шли с ${a.depositFrom.map((x) => `<code class="hash">${esc(x)}</code>`).join(', ')}. Спроси игрока и подтверди, что адрес его${a.usedBefore ? '. На этот адрес уже выводили раньше' : ''}`)); }
    else rows.push(rvRow('unk', 'Кошелёк депозита неизвестен', 'Провайдер не сообщил адрес отправителя: сравнить не с чем'));
    rows.push(A.linksRow(r.links)); if (r.links.some((l) => l.strong)) bad.push('есть связанные аккаунты');
    if (r.lateBets.length) { bad.push(`ставки после старта матча: ${r.lateBets.length}`); rows.push(rvRow('bad', `Ставки после фактического старта: ${r.lateBets.length}`, 'Аннулируй их по правилам, остальные ставки и вывод — как обычно', `<div class="rv-l"><div><a class="lnk" href="#bets?user=${esc(r.user.id)}">Открыть ставки игрока</a></div></div>`)); }
    else rows.push(rvRow('ok', 'Поздних ставок нет', 'Все ставки приняты до старта матча'));
    if (r.bigWins.length) { const w = r.bigWins[0]; rows.push(rvRow('inf', `Крупнейший выигрыш: +${M(w.profit)}`, `Ставка №${esc(w.betId.replace(/^b/, ''))}, кэф ${odds(w.odds)}. Сверь итог матча с официальным источником`)); }
    if (r.winLimit && r.winLimit.enabled) rows.push(rvRow(Number(r.winLimit.used24h.amount) > Number(r.winLimit.limit.amount) ? 'bad' : 'inf', `Выигрыш за сутки: ${M(r.winLimit.used24h)} из ${M(r.winLimit.limit)}`, 'Лимит проверяется при приёме ставки'));
    if (r.openWithdrawals && r.openWithdrawals.length) rows.push(rvRow('unk', `Ещё открытых заявок: ${r.openWithdrawals.length}`, 'Сумма за сутки считается вместе с ними'));
    return { html: `<div class="rv">${rows.join('')}</div>`, bad };
  };

  A.betRow = (b, opt = {}) => {
    const s = b.selections[0];
    const pay = b.payout ? M(b.payout) : b.status === 'PENDING' ? `<span class="mute">до ${M(b.potentialPayout)}</span>` : '—';
    return `<tr data-id="${b.id}"${opt.open ? ' class="is-open"' : ''}>
      <td class="min"><b class="n">№${esc(b.id.replace(/^b/, ''))}</b><span class="sub">${when(b.createdAt)}</span></td>
      ${opt.noUser ? '' : `<td><a class="lnk" href="#players/${esc(b.user.id)}">${esc(b.user.login)}</a></td>`}
      <td><div class="ev"><b>${esc(s.team1)} — ${esc(s.team2)}</b><small>${gmark(s.game)}${s.market === 'MAP_WINNER' ? `карта ${s.map}, ` : ''}победа ${side(s.side)}${b.kind === 'EXPRESS' ? `, ещё ${b.selections.length - 1}` : ''}</small></div></td>
      <td class="min">${b.kind === 'EXPRESS' ? `Экспресс ×${b.selections.length}` : 'Одиночная'}</td>
      <td class="r">${M(b.stake)}</td><td class="r">${odds(b.odds)}</td><td class="r">${pay}</td><td class="min">${ST.bet(b.status)}</td>
      <td class="act"><button class="ib" type="button" data-x aria-expanded="${!!opt.open}" aria-label="События ставки №${esc(b.id.replace(/^b/, ''))}">${I(opt.open ? 'chevron-up' : 'chevron-down')}</button></td></tr>
      ${opt.open ? `<tr class="xrow"><td colspan="${opt.noUser ? 8 : 9}">${A.betLegs(b)}</td></tr>` : ''}`;
  };
  A.betHead = (noUser) => `<thead><tr><th scope="col">Ставка</th>${noUser ? '' : '<th scope="col">Игрок</th>'}<th scope="col">Событие</th><th scope="col">Тип</th><th scope="col" class="r">Сумма</th><th scope="col" class="r">Кэф</th><th scope="col" class="r">Выплата</th><th scope="col">Статус</th><th scope="col"><span class="sr">Раскрыть</span></th></tr></thead>`;
  A.bindBetRows = (tbody, items, noUser) => {
    const open = new Set();
    tbody.addEventListener('click', async (e) => {
      const v = e.target.closest('[data-void]');
      if (v) {
        const bet = items().find((x) => x.id === v.dataset.void); if (!bet) return;
        const r = await A.voidDialog(bet);
        if (!r) return;
        toast(r.changed ? 'Ставка аннулирована' : 'Уже было аннулировано', { text: r.changed ? `Статус: ${{ PENDING: 'ждёт остальные события', REFUNDED: 'возврат', WON: 'выигрыш', LOST: 'проигрыш' }[r.status] || r.status}` : '' });
        A.route();
        return;
      }
      const b = e.target.closest('[data-x]'); if (!b) return;
      const id = b.closest('tr').dataset.id;
      open.has(id) ? open.delete(id) : open.add(id);
      tbody.innerHTML = items().map((x) => A.betRow(x, { open: open.has(x.id), noUser })).join('');
      const nb = tbody.querySelector(`tr[data-id="${id}"] [data-x]`); if (nb) nb.focus();
    });
  };

  A.view('bets', {
    title: 'Ставки',
    render(main, args, q) {
      const f = { q: q.q || '', status: q.status || '', game: q.game || '', currency: q.currency || '', kind: '', minStake: '', user: q.user || '', match: q.match || '' };
      main.innerHTML = A.head('Ставки', 'Все ставки игроков, новые сверху') + `
        <div class="fbar" role="search">
          <div class="srch">${I('search')}<label class="sr" for="b-q">Поиск ставки</label><input class="in" id="b-q" type="search" placeholder="№ ставки или логин" value="${esc(f.q)}" autocomplete="off"></div>
          <div class="seg" role="group" aria-label="Статус">${[['', 'Все'], ['PENDING', 'Ждут'], ['WON', 'Выигрыш'], ['LOST', 'Проигрыш'], ['REFUNDED', 'Возврат']].map(([v, t]) => `<button type="button" data-st="${v}" aria-pressed="${f.status === v}">${t}</button>`).join('')}</div>
          <label class="sr" for="b-g">Игра</label><select class="sel" id="b-g"><option value="">Все игры</option>${Object.entries(GN).map(([k, v]) => `<option value="${k}"${f.game === k ? ' selected' : ''}>${v}</option>`).join('')}</select>
          <label class="sr" for="b-c">Счёт</label><select class="sel" id="b-c"><option value="">USDT и DEMO</option><option value="USDT"${f.currency === 'USDT' ? ' selected' : ''}>Только USDT</option><option value="DEMO"${f.currency === 'DEMO' ? ' selected' : ''}>Только DEMO</option></select>
          <label class="sr" for="b-k">Тип</label><select class="sel" id="b-k"><option value="">Любой тип</option><option value="SINGLE">Одиночные</option><option value="EXPRESS">Экспрессы</option></select>
          <div class="unit" style="width:150px"><label class="sr" for="b-m">Сумма от</label><input class="in num" id="b-m" inputmode="decimal" placeholder="Сумма от" autocomplete="off"><span>от</span></div>
          <span class="fbar-r" data-total aria-live="polite"></span>
        </div>
        ${f.user || f.match ? `<p class="fld-h" style="margin:-8px 0 12px">Отбор: ${f.user ? `игрок ${esc(f.user)}` : ''}${f.match ? ` матч ${esc(f.match)}` : ''}, <a class="lnk" href="#bets">снять</a></p>` : ''}
        <div id="b-list"></div>`;
      const box = $('#b-list', main);
      let items = [], cursor = null, total = 0;
      let tmr;
      $('#b-q', main).addEventListener('input', (e) => { clearTimeout(tmr); tmr = setTimeout(() => { f.q = e.target.value.trim(); load(); }, 280); });
      $('#b-m', main).addEventListener('input', (e) => { clearTimeout(tmr); tmr = setTimeout(() => { f.minStake = e.target.value.replace(',', '.').trim(); load(); }, 400); });
      $('#b-g', main).addEventListener('change', (e) => { f.game = e.target.value; load(); });
      $('#b-c', main).addEventListener('change', (e) => { f.currency = e.target.value; load(); });
      $('#b-k', main).addEventListener('change', (e) => { f.kind = e.target.value; load(); });
      $$('[data-st]', main).forEach((b) => b.addEventListener('click', () => { f.status = b.dataset.st; $$('[data-st]', main).forEach((x) => x.setAttribute('aria-pressed', x === b)); load(); }));
      async function load(more) {
        const t = A.tok(box);
        if (!more) loading(box);
        try {
          const d = await call('GET', '/api/admin/bets' + qs({ ...f, cursor: more ? cursor : '', limit: 40 }));
          if (A.stale(t)) return;
          items = more ? items.concat(d.items) : d.items; cursor = d.nextCursor; total = d.total;
          $('[data-total]', main).textContent = `${num(total)} ${plural(total, 'ставка', 'ставки', 'ставок')}, ${amt(d.stakeSum.USDT, { whole: true })} USDT, ${amt(d.stakeSum.DEMO, { whole: true })} DEMO`;
          draw();
        } catch (e) { if (!A.stale(t)) errorBox(box, e, () => load(more)); }
      }
      function draw() {
        done(box);
        if (!items.length) { box.innerHTML = empty({ n: 0, title: 'Ставок не нашлось', text: 'Под эти фильтры ничего не подходит', action: '<a class="b" href="#bets" data-reset>Сбросить фильтры</a>' }); const r = $('[data-reset]', box); r.addEventListener('click', (e) => { e.preventDefault(); A.route(); }); return; }
        box.innerHTML = `<div class="tw"><table class="t">${A.betHead()}<tbody></tbody></table></div>${cursor ? `<div class="more-row"><button class="b" type="button" data-more>Показать ещё 40</button></div>` : ''}`;
        const tb = $('tbody', box);
        tb.innerHTML = items.map((b) => A.betRow(b)).join('');
        A.bindBetRows(tb, () => items);
        const mb = $('[data-more]', box); if (mb) mb.addEventListener('click', (e) => busy(e.currentTarget, () => load(true)));
      }
      load();
    },
  });

  /* ================= НАСТРОЙКИ ================= */
  const SF = [
    { id: 'margin', t: 'Маржа', p: 'Закладывается в коэффициенты от провайдера. Уже выставленные кэфы не меняются', f: [['margin.CS2', 'CS2', '%', 'pct'], ['margin.DOTA2', 'Dota 2', '%', 'pct'], ['margin.LOL', 'LoL', '%', 'pct']] },
    { id: 'limits', t: 'Лимиты ставок', f: [['betLimits.minDEMO', 'Ставка DEMO от', 'DEMO', 'money'], ['betLimits.maxDEMO', 'Ставка DEMO до', 'DEMO', 'money'], ['betLimits.minUSDT', 'Ставка USDT от', 'USDT', 'money'], ['betLimits.maxUSDT', 'Ставка USDT до', 'USDT', 'money'], ['betLimits.maxPayoutUSDT', 'Выплата по ставке до', 'USDT', 'money'], ['betLimits.maxLegs', 'Событий в экспрессе', 'шт', 'int'], ['betLimits.dailyWinUSDT', 'Выигрыш игрока за сутки до (0 — без лимита)', 'USDT', 'money']] },
    { id: 'bonus', t: 'Бонусы', f: [['bonuses.registrationDEMO', 'DEMO при регистрации', 'DEMO', 'money'], ['bonuses.firstDepositPercent', 'На первый депозит', '%', 'pct'], ['bonuses.firstDepositMaxUSDT', 'Бонус на депозит до', 'USDT', 'money']] },
    { id: 'xday', t: 'Экспресс дня', p: 'Готовый экспресс из фаворитов матчей дня. Его ставят все сразу, поэтому у него свой потолок ставки и выплаты', f: [['xday.enabled', 'Показывать на главной', '', 'bool'], ['xday.boostPercent', 'Надбавка к коэффициенту', '%', 'pct'], ['xday.maxStakeUSDT', 'Ставка игрока до', 'USDT', 'money'], ['xday.maxPayoutUSDT', 'Общая выплата до', 'USDT', 'money']] },
    { id: 'wd', t: 'Вывод', p: 'Выводы выше порога, первые и от игроков с флагом риска идут в очередь «Платежи»', f: [['withdraw.manualAboveUSDT', 'Ручная проверка от', 'USDT', 'money'], ['withdraw.dailyLimitUSDT', 'Дневной лимит игрока', 'USDT', 'money'], ['withdraw.firstAlwaysManual', 'Первый вывод игрока проверять вручную', '', 'bool'], ['withdraw.riskAlwaysManual', 'Выводы игроков с флагом риска проверять вручную', '', 'bool']] },
  ];
  const LABEL = {};
  SF.forEach((s) => s.f.forEach(([p, l]) => (LABEL[p] = `${s.t}: ${l}`)));
  const getP = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
  const setP = (o, p, v) => { const ks = p.split('.'); const last = ks.pop(); ks.reduce((a, k) => a[k], o)[last] = v; };
  const show = (v, kind) => (kind === 'money' ? String(Number(v) / 100).replace('.', ',') : String(v).replace('.', ','));
  const parse = (s, kind) => { const n = Number(String(s).replace(',', '.').replace(/\s/g, '')); if (!isFinite(n) || String(s).trim() === '') return null; return kind === 'money' ? String(Math.round(n * 100)) : kind === 'int' ? Math.round(n) : n; };
  const pretty = (path, v) => {
    if (typeof v === 'boolean') return v ? 'да' : 'нет';
    const f = SF.flatMap((s) => s.f).find((x) => x[0] === path);
    if (f && f[3] === 'money') return amt(v) + NB + f[2];
    if (f && f[3] === 'pct') return String(v).replace('.', ',') + '%';
    if (/^networks\.\d+\.(min|withdrawFee)/.test(path)) return amt(v) + NB + 'USDT';
    return String(v);
  };
  const netLabel = (s, path) => { const m = path.match(/^networks\.(\d+)\.(\w+)/); if (!m) return LABEL[path] || path; const n = s.networks[+m[1]]; return `${n.coin} ${n.name}: ${{ enabled: 'включена', minDeposit: 'депозит от', minWithdraw: 'вывод от', withdrawFee: 'комиссия вывода', confirmations: 'подтверждений' }[m[2]] || m[2]}`; };

  A.view('settings', {
    title: 'Настройки',
    render(main) {
      main.innerHTML = A.head('Настройки', 'Изменения применяются после сохранения и пишутся в журнал') + '<div id="s-box"></div>';
      const box = $('#s-box', main);
      let orig = null, draft = null;
      async function load() {
        const t = A.tok(); loading(box, 'panel');
        try { const d = await call('GET', '/api/admin/settings'); if (A.stale(t)) return; orig = d; draft = JSON.parse(JSON.stringify(d)); draw(); }
        catch (e) { if (!A.stale(t)) errorBox(box, e, load); }
      }
      const changes = () => { const out = []; const walk = (a, b, p) => { if (a && typeof a === 'object') Object.keys(a).forEach((k) => walk(a[k], b[k], p ? p + '.' + k : k)); else if (String(a) !== String(b)) out.push({ path: p, before: a, after: b }); }; walk(orig, draft, ''); return out; };
      function draw() {
        done(box);
        const control = ([p, l, u, kind]) => {
          const v = getP(draft, p);
          if (kind === 'bool') return `<div class="fld" data-p="${p}" style="grid-column:1 / -1"><label class="ck"><input type="checkbox" data-in="${p}" data-k="bool"${v ? ' checked' : ''}><i></i><span>${l}</span></label></div>`;
          return fld(p, l, `<div class="unit"><input class="in num" data-in="${p}" data-k="${kind}" inputmode="decimal" value="${esc(show(v, kind))}" autocomplete="off"><span>${u}</span></div>`).replace('class="fld"', `class="fld" data-p="${p}"`);
        };
        box.innerHTML = `<form id="s-form" novalidate><div class="set">
          ${SF.map((s) => `<fieldset class="fs"><legend>${s.t}</legend>${s.p ? `<p>${s.p}</p>` : ''}<div class="fs-g">${s.f.map(control).join('')}</div></fieldset>`).join('')}
          <fieldset class="fs fs--wide"><legend>Монеты и сети</legend><p>Выключенная сеть пропадает из кошелька игрока. Суммы в USDT</p>
            <div class="tw"><table class="t nt"><thead><tr><th scope="col">Сеть</th><th scope="col">Вкл</th><th scope="col">Депозит от</th><th scope="col">Вывод от</th><th scope="col">Комиссия вывода</th><th scope="col">Подтверждений</th></tr></thead><tbody>
            ${draft.networks.map((n, i) => `<tr data-row="${i}"><td>${window.TILT_COIN(n.coin, 20)}<b>${esc(n.coin)}</b> <span class="mute">${esc(n.name)}</span></td>
              <td><button type="button" class="sw-b" role="switch" aria-checked="${n.enabled}" data-sw="networks.${i}.enabled" aria-label="${esc(n.coin + ' ' + n.name)}: сеть включена"></button></td>
              ${['minDeposit', 'minWithdraw', 'withdrawFee'].map((k) => `<td><label class="sr" for="n${i}${k}">${esc(n.coin + ' ' + n.name)}, ${{ minDeposit: 'депозит от', minWithdraw: 'вывод от', withdrawFee: 'комиссия' }[k]}</label><input class="in num" id="n${i}${k}" data-in="networks.${i}.${k}" data-k="money" inputmode="decimal" value="${esc(show(n[k], 'money'))}" autocomplete="off"></td>`).join('')}
              <td><label class="sr" for="n${i}c">${esc(n.coin + ' ' + n.name)}, подтверждений</label><input class="in num" id="n${i}c" data-in="networks.${i}.confirmations" data-k="int" inputmode="numeric" value="${n.confirmations}" autocomplete="off"></td></tr>`).join('')}
            </tbody></table></div><span class="fld-e" data-net-err aria-live="polite"></span></fieldset>
          ${api.mode === 'mock' ? `<fieldset class="fs fs--wide"><legend>Демо-данные</legend><p>Только в mock-режиме: засеять матчи, игроков и платежи заново. Данные игрока этого браузера не трогаются</p><div><button type="button" class="b b--bad" data-reset>${I('rotate-ccw')}Засеять заново</button></div></fieldset>` : ''}
        </div>
        <div class="savebar" data-bar hidden role="region" aria-label="Несохранённые изменения"><b data-cnt></b><span data-what></span><span class="sp"></span><button type="button" class="b" data-undo>Отменить</button><button type="submit" class="b b--acc">Сохранить</button></div></form>`;
        const form = $('#s-form', box);
        const sync = () => {
          const ch = changes();
          $$('[data-p]', form).forEach((el) => el.classList.toggle('is-chg', ch.some((c) => c.path === el.dataset.p)));
          $$('[data-row]', form).forEach((el) => el.classList.toggle('is-chg', ch.some((c) => c.path.startsWith('networks.' + el.dataset.row + '.'))));
          const bar = $('[data-bar]', form); bar.hidden = !ch.length;
          $('[data-cnt]', form).textContent = `${ch.length} ${plural(ch.length, 'изменение', 'изменения', 'изменений')}`;
          $('[data-what]', form).textContent = ch.slice(0, 2).map((c) => netLabel(draft, c.path)).join(', ') + (ch.length > 2 ? ` и ещё ${ch.length - 2}` : '');
        };
        form.addEventListener('input', (e) => {
          const el = e.target.closest('[data-in]'); if (!el) return;
          const k = el.dataset.k;
          if (k === 'bool') setP(draft, el.dataset.in, el.checked);
          else { const v = parse(el.value, k); const f = el.closest('.fld'); if (v == null) { if (f) fieldErr(form, el.dataset.in, 'Нужно число'); return; } if (f) { f.classList.remove('is-err'); const er = f.querySelector('.fld-e'); if (er) er.textContent = ''; } setP(draft, el.dataset.in, v); }
          sync();
        });
        form.addEventListener('change', (e) => { if (e.target.dataset.k === 'bool') { setP(draft, e.target.dataset.in, e.target.checked); sync(); } });
        $$('[data-sw]', form).forEach((b) => b.addEventListener('click', () => { const v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', v); setP(draft, b.dataset.sw, v); sync(); }));
        $('[data-undo]', form).addEventListener('click', () => { draft = JSON.parse(JSON.stringify(orig)); draw(); toast('Изменения отменены'); });
        const rs = $('[data-reset]', form);
        if (rs) rs.addEventListener('click', async () => {
          const ok = await dialog({ title: 'Засеять демо-данные заново?', body: '<p>Матчи, игроки, ставки, платежи и журнал вернутся к исходным. Всё, что ты сделал в админке, пропадёт. Заявка и платежи игрока этого браузера останутся</p>',
            actions: [{ label: 'Отмена', value: null }, { label: 'Засеять заново', kind: 'bad-fill', onClick: async () => { try { await call('POST', '/api/admin/reset'); return true; } catch (e) { fail(e); return false; } } }] });
          if (ok) { toast('Демо-данные засеяны заново'); badges(); load(); }
        });
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          if ($('.fld.is-err', form)) { toast('Исправь поля с ошибкой', { kind: 'err' }); $('.fld.is-err input', form).focus(); return; }
          const ch = changes(); if (!ch.length) return;
          const ok = await dialog({
            title: `Сохранить ${ch.length} ${plural(ch.length, 'изменение', 'изменения', 'изменений')}?`,
            body: `<p>Проверь, что меняется. Новые значения начнут работать сразу</p><div class="diff">${ch.map((c) => `<div class="diff-r"><span>${esc(netLabel(draft, c.path))}</span><s>${esc(pretty(c.path, c.before))}</s><b>${esc(pretty(c.path, c.after))}</b></div>`).join('')}</div>`,
            actions: [{ label: 'Вернуться', value: null }, { label: 'Сохранить', kind: 'acc', onClick: async () => {
              try { const r = await call('PATCH', '/api/admin/settings', draft); orig = r.settings; draft = JSON.parse(JSON.stringify(r.settings)); return r; }
              catch (err) { fail(err, 'Не сохранилось'); if (err.field) { const p = err.field; if (!fieldErr(form, p, err.message) && p === 'networks') $('[data-net-err]', form).textContent = err.message; } return false; }
            } }],
          });
          if (ok) { toast(`Сохранено: ${ok.changed.length} ${plural(ok.changed.length, 'изменение', 'изменения', 'изменений')}`, { text: 'Записано в журнал' }); draw(); }
        });
      }
      A.onLeave(() => {});
      load();
    },
  });

  /* ================= ЖУРНАЛ ================= */
  const ACT = {
    'match.create': 'Добавил матч', 'match.hide': 'Видимость матча', 'match.top': 'Топ матча', 'match.stream': 'Трансляция', 'match.time': 'Время матча', 'match.live': 'Матч в лайв',
    'match.actualStart': 'Ранний старт матча', 'bet.void': 'Аннулировал ставку', 'match.settle': 'Рассчитал матч', 'match.resettle': 'Перерасчёт матча', 'match.cancel': 'Отменил матч', 'outcome.odds': 'Кэф вручную', 'outcome.reset': 'Кэф из API',
    'tournament.create': 'Новый турнир', 'team.create': 'Новая команда', 'provider.toggle': 'Вкл/выкл провайдера', 'provider.run': 'Опрос провайдера', 'unmatched.link': 'Привязал матч статистики',
    'user.block': 'Блок игрока', 'user.riskFlag': 'Флаг риска', 'user.note': 'Заметка', 'user.adjust': 'Корректировка баланса',
    'kyc.approve': 'Одобрил KYC', 'kyc.reject': 'Отклонил KYC', 'kyc.resubmit': 'KYC заново', 'withdrawal.approve': 'Одобрил вывод', 'withdrawal.reject': 'Отклонил вывод',
    'deposit.simulate': 'Симуляция депозита', 'settings.update': 'Настройки',
  };
  A.ACT = ACT;
  const ENT = { match: 'Матч', outcome: 'Коэффициент', user: 'Игрок', kyc: 'Верификация', withdrawal: 'Вывод', deposit: 'Депозит', settings: 'Настройки', provider: 'Провайдер', tournament: 'Турнир', team: 'Команда' };
  A.entLink = (a) => {
    const id = esc(a.entityId), lbl = esc(a.label || a.entityId);
    if (a.entity === 'user' || a.entity === 'kyc') return `<a class="lnk" href="#players/${id}">${lbl}</a>`;
    if (a.entity === 'match') return `<a class="lnk" href="#matches?q=${id}">${id}</a>`;
    if (a.entity === 'outcome' && a.matchId) return `<a class="lnk" href="#matches?q=${esc(a.matchId)}">${id}</a>`;
    if (a.entity === 'withdrawal' || a.entity === 'deposit') return `<a class="lnk" href="#payments/${a.entity === 'deposit' ? 'deposits' : 'all'}?q=${id}">${id}</a>`;
    if (a.entity === 'provider') return `<a class="lnk" href="#sources">${id}</a>`;
    return id;
  };
  A.auditRows = (items, noIp) => items.map((a) => `<tr><td class="min"><time datetime="${a.at}">${when(a.at)}</time></td><td class="min">${esc(a.admin)}</td><td class="min"><span class="au-act">${esc(ACT[a.action] || a.action)}</span></td>
    <td class="min">${A.entLink(a)}</td><td><span class="au-ba">${a.before != null && a.before !== '' ? `<s>${esc(a.before)}</s>${I('arrow-right')}` : ''}<span>${esc(a.after ?? '—')}</span></span></td>${noIp ? '' : `<td class="min mute">${esc(a.ip)}</td>`}</tr>`).join('');

  A.view('audit', {
    title: 'Журнал',
    render(main, args, q) {
      const f = { admin: q.admin || '', entity: q.entity || '', q: q.q || '' };
      main.innerHTML = A.head('Журнал действий', 'Кто, что и когда менял. Записи не удаляются') + `
        <div class="fbar" role="search">
          <div class="srch">${I('search')}<label class="sr" for="a-q">Поиск в журнале</label><input class="in" id="a-q" type="search" placeholder="Логин, матч, значение" value="${esc(f.q)}" autocomplete="off"></div>
          <label class="sr" for="a-a">Админ</label><select class="sel" id="a-a"><option value="">Все админы</option></select>
          <label class="sr" for="a-e">Объект</label><select class="sel" id="a-e"><option value="">Все объекты</option>${Object.entries(ENT).map(([k, v]) => `<option value="${k}"${f.entity === k ? ' selected' : ''}>${v}</option>`).join('')}</select>
          <span class="fbar-r" data-total aria-live="polite"></span>
        </div><div id="a-list"></div>`;
      const box = $('#a-list', main);
      let items = [], cursor = null, tmr, admins = false;
      $('#a-q', main).addEventListener('input', (e) => { clearTimeout(tmr); tmr = setTimeout(() => { f.q = e.target.value.trim(); load(); }, 280); });
      $('#a-a', main).addEventListener('change', (e) => { f.admin = e.target.value; load(); });
      $('#a-e', main).addEventListener('change', (e) => { f.entity = e.target.value; load(); });
      async function load(more) {
        const t = A.tok(box); if (!more) loading(box);
        try {
          const d = await call('GET', '/api/admin/audit' + qs({ ...f, cursor: more ? cursor : '', limit: 50 }));
          if (A.stale(t)) return;
          if (!admins) { admins = true; $('#a-a', main).insertAdjacentHTML('beforeend', d.admins.map((a) => `<option${f.admin === a ? ' selected' : ''}>${esc(a)}</option>`).join('')); }
          items = more ? items.concat(d.items) : d.items; cursor = d.nextCursor;
          $('[data-total]', main).textContent = `${num(d.total)} ${plural(d.total, 'запись', 'записи', 'записей')}`;
          done(box);
          if (!items.length) { box.innerHTML = empty({ n: 0, title: 'Записей нет', text: 'Под эти фильтры ничего не подходит' }); return; }
          box.innerHTML = `<div class="tw"><table class="t"><thead><tr><th scope="col">Когда</th><th scope="col">Кто</th><th scope="col">Действие</th><th scope="col">Объект</th><th scope="col">Было → стало</th><th scope="col">IP</th></tr></thead><tbody>${A.auditRows(items)}</tbody></table></div>${cursor ? '<div class="more-row"><button class="b" type="button" data-more>Показать ещё 50</button></div>' : ''}`;
          const mb = $('[data-more]', box); if (mb) mb.addEventListener('click', (e) => busy(e.currentTarget, () => load(true)));
        } catch (e) { if (!A.stale(t)) errorBox(box, e, () => load(more)); }
      }
      load();
    },
  });

  /* ---------- запуск ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    renderNav();
    addEventListener('hashchange', route);
    route();
    badges();
    setInterval(badges, 60000);
    /* игрок в другой вкладке отправил заявку или вывод — обновить счётчики */
    addEventListener('storage', (e) => { if (e.key === 'tilt:kyc' || e.key === 'tilt:payments') { badges(); const v = parseHash().name; if ((v === 'kyc' || v === 'payments') && !dlg.open && A.refresh) A.refresh(); } });
  });
})();
