/* TILT v5: вход и регистрация. Запросы идут через TILT_API (api.js + mock в api-auth.js), игрок и баланс пишет core.js.
   Экран простой: слева «10 000 DEMO на старт», справа форма. Под полем текст только при ошибке;
   логин проверяется на лету биркой в поле. После регистрации — «+10 000 DEMO» со счётчиком и кнопка к матчам. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const C = window.TILT_CORE, API = window.TILT_API, I = C.I, esc = C.esc;
  const main = $('.auth'), card = $('.auth-card'), tabs = $$('.auth-tabs [role="tab"]'), done = $('[data-done]');
  const forms = { reg: $('#p-reg'), in: $('#p-in'), reset: $('#p-reset') };
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const q = new URLSearchParams(location.search);
  const NEXT = q.get('next') === 'kyc' ? 'kyc.html' : null;
  /* гость собрал купон на главной и пришёл входить: после входа ведём обратно к купону */
  const SLIP = (() => { try { const s = JSON.parse(sessionStorage.getItem('tilt:slip')); return Array.isArray(s) ? s.length : 0; } catch (e) { return 0; } })();
  const slipWord = (n) => `${n} ${C.plural(n, 'исход', 'исхода', 'исходов')}`;
  const HOME_GO = SLIP
    ? `<a class="auth-go" href="../v6/index.html?sheet=1"><span>К купону: ${slipWord(SLIP)}</span></a>`
    : '<a class="auth-go" href="../v6/index.html"><span>К матчам</span></a>';
  if (SLIP && !NEXT && !C.user()) {
    $('.auth-tabs').insertAdjacentHTML('beforebegin', `<p class="auth-slip">${I('ticket')}<span>В купоне ${slipWord(SLIP)}. Войди или создай аккаунт, и купон будет ждать на главной</span></p>`);
  }
  /* сумма для Doto: группы разрядов через узкий отступ */
  const dot = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '<i class="th"></i>');
  const RE_LOGIN = /^[A-Za-z0-9_]{3,16}$/, RE_MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const TERMS = '2026-12';
  let mode = 'reg';

  /* ---------- вкладки ---------- */
  function show(which, focus) {
    mode = which; main.dataset.mode = which;
    Object.entries(forms).forEach(([k, f]) => (f.hidden = k !== which));
    done.hidden = true;
    $('.auth-tabs').hidden = which === 'reset';
    tabs.forEach((t) => { const on = t.dataset.tab === which; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; });
    const keep = NEXT ? '?next=kyc' : '';
    history.replaceState(null, '', which === 'in' ? '?tab=in' + (NEXT ? '&next=kyc' : '') : which === 'reset' ? '?tab=reset' : location.pathname + keep);
    if (focus) (forms[which].querySelector('input') || forms[which]).focus();
  }
  card.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tab]'); if (t) { show(t.dataset.tab, !t.matches('[role="tab"]')); if (t.matches('[role="tab"]')) t.focus(); return; }
    if (e.target.closest('[data-forgot]')) { const id = val(forms.in, 'login'); $('#f-mail').value = RE_MAIL.test(id) ? id : ''; show('reset', true); return; }
    const sug = e.target.closest('[data-sug]');
    if (sug) { const inp = $('#r-login'); inp.value = sug.dataset.sug; setErr(inp, ''); loginInput(true); inp.focus(); return; }
    const eye = e.target.closest('[data-eye]');
    if (eye) { const inp = eye.previousElementSibling, on = inp.type === 'password'; inp.type = on ? 'text' : 'password'; eye.setAttribute('aria-pressed', on); eye.setAttribute('aria-label', on ? 'Скрыть пароль' : 'Показать пароль'); paintEye(eye); inp.focus(); }
  });
  card.addEventListener('mousedown', (e) => { if (e.target.closest('[data-sug]')) e.preventDefault(); });   // клик по свободному логину не уводит фокус из поля
  $('.auth-tabs').addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    const i = tabs.indexOf(document.activeElement); if (i < 0) return;
    const n = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    show(tabs[n].dataset.tab); tabs[n].focus(); e.preventDefault();
  });
  const paintEye = (b) => (b.innerHTML = I(b.getAttribute('aria-pressed') === 'true' ? 'eye-off' : 'eye'));
  $$('[data-eye]').forEach(paintEye);

  /* ---------- проверка полей ---------- */
  const val = (f, n) => (f.elements[n] ? f.elements[n].value.trim() : '');
  const jolt = (el) => { if (reduced()) return; el.classList.remove('is-jolt'); void el.offsetWidth; el.classList.add('is-jolt'); setTimeout(() => el.classList.remove('is-jolt'), 320); };
  function setErr(inp, msg, html) {
    const h = document.getElementById(inp.getAttribute('aria-describedby').split(' ')[0]);
    const fld = inp.closest('.fld, .chk'), was = inp.getAttribute('aria-invalid') === 'true';
    if (msg) {
      inp.setAttribute('aria-invalid', 'true'); h.innerHTML = esc(msg) + (html || ''); h.classList.add('err');
      if (fld) { fld.classList.add('is-err'); if (!was) jolt(fld); }
    } else {
      inp.removeAttribute('aria-invalid'); h.classList.remove('err'); fld && fld.classList.remove('is-err');
      if (inp.id === 'r-login') paintLogin(); else h.innerHTML = '';
    }
    return !msg;
  }
  const RULES = {
    'reg:login': (v) => !v ? 'Придумай логин' : v.length < 3 ? 'Логин короче 3 знаков' : !RE_LOGIN.test(v) ? 'Только латиница, цифры и подчёркивание' : lc.value === v.toLowerCase() && lc.available === false ? `Логин ${v} занят` : '',
    'reg:mail': (v) => !v ? 'Укажи почту' : !RE_MAIL.test(v) ? 'Похоже на опечатку: нужен адрес вида name@mail.ru' : '',
    'reg:pass': (v) => !v ? 'Придумай пароль' : v.length < 8 ? `Ещё ${8 - v.length} ${C.plural(8 - v.length, 'знак', 'знака', 'знаков')} до 8` : '',
    'in:login': (v) => (!v ? 'Введи логин или почту' : ''),
    'in:pass': (v) => (!v ? 'Введи пароль' : ''),
    'reset:mail': (v) => !v ? 'Укажи почту' : !RE_MAIL.test(v) ? 'Похоже на опечатку: нужен адрес вида name@mail.ru' : '',
  };
  const sugBtn = () => (lc.suggestion ? ` Свободен <button type="button" class="sug" data-sug="${esc(lc.suggestion)}">${esc(lc.suggestion)}</button>` : '');
  function check(form, inp) {
    const r = RULES[form.dataset.form + ':' + inp.name]; if (!r) return true;
    const msg = r(inp.name === 'pass' ? inp.value : inp.value.trim());
    return setErr(inp, msg, inp.id === 'r-login' && lc.available === false && msg.includes('занят') ? sugBtn() : '');
  }
  const checkAge = (quiet) => { const c = forms.reg.elements.age; return setErr(c, c.checked || quiet ? '' : 'Без этой галочки зарегистрировать не можем'); };

  /* ---------- живая проверка логина: /api/auth/check-login с паузой ввода, ответы кешируются ---------- */
  const lc = { value: '', available: null, suggestion: '', pending: null, seq: 0, cache: new Map(), timer: 0, note: '' };
  const chip = $('[data-lchk]'), loginHint = $('#r-login-h');
  function paintLogin() {
    const inp = $('#r-login'), v = inp.value.trim();
    if (inp.getAttribute('aria-invalid') === 'true') return;
    const mine = lc.value === v.toLowerCase() && RE_LOGIN.test(v);
    chip.hidden = !RE_LOGIN.test(v);
    loginHint.innerHTML = '';
    if (!RE_LOGIN.test(v)) return;
    if (!mine || lc.available === null) {
      chip.dataset.s = 'wait'; chip.innerHTML = '<span class="busy" aria-label="Проверяем логин"><i></i><i></i><i></i></span>';
      if (lc.note) loginHint.textContent = lc.note;
      return;
    }
    if (lc.available) { chip.dataset.s = 'free'; chip.innerHTML = '<span>Свободен</span>'; }
    else { chip.dataset.s = 'taken'; chip.innerHTML = '<span>Занят</span>'; loginHint.innerHTML = `Логин ${esc(v)} уже занят.` + sugBtn(); }
  }
  function loginInput(now) {
    const v = $('#r-login').value.trim(), key = v.toLowerCase();
    clearTimeout(lc.timer); lc.note = '';
    if (!RE_LOGIN.test(v)) { lc.value = ''; lc.available = null; paintLogin(); return; }
    if (lc.cache.has(key)) { Object.assign(lc, { value: key }, lc.cache.get(key)); paintLogin(); return; }
    lc.value = key; lc.available = null; paintLogin();
    lc.timer = setTimeout(() => askLogin(v), now ? 0 : 380);
  }
  function askLogin(v) {
    const key = v.toLowerCase(), seq = ++lc.seq;
    lc.pending = API.post('/api/auth/check-login', { login: v }).then((r) => {
      if (seq !== lc.seq) return;
      lc.pending = null;
      if (r.ok) { const res = { available: !!r.data.available, suggestion: r.data.suggestion || '' }; lc.cache.set(key, res); Object.assign(lc, res); }
      else { lc.available = null; lc.note = r.error.code === 'RATE_LIMIT' ? r.error.message : 'Не получилось проверить логин. Проверим при создании аккаунта'; }
      const inp = $('#r-login');
      if (inp.getAttribute('aria-invalid') === 'true' || (r.ok && !r.data.available && inp.value.trim().toLowerCase() === key && document.activeElement !== inp)) check(forms.reg, inp);
      paintLogin();
    });
    return lc.pending;
  }

  Object.values(forms).forEach((f) => {
    // ошибка появляется после ухода с поля и исчезает, как только поле исправлено
    // фокус ушёл на подсказку этого же поля (кнопка свободного логина) — не перерисовываем её под пальцем
    f.addEventListener('focusout', (e) => { const fl = e.target.closest('.fld'); if (e.relatedTarget && fl && fl.contains(e.relatedTarget)) return; if (e.target.matches('input:not([type="checkbox"])') && e.target.value) check(f, e.target); });
    f.addEventListener('input', (e) => {
      const t = e.target;
      hideFormErr(f);
      if (t.getAttribute('aria-invalid') === 'true') check(f, t);
      if (t.id === 'r-login') loginInput();
    });
    f.addEventListener('change', (e) => { if (e.target.name === 'age') checkAge(); });
    f.addEventListener('submit', (e) => { e.preventDefault(); submit(f); });
  });

  /* ---------- отправка ---------- */
  function formErr(f, html) { const el = $('[data-form-err]', f); el.innerHTML = html; el.hidden = false; }
  function hideFormErr(f) { const el = $('[data-form-err]', f); if (el && !el.hidden) el.hidden = true; }
  async function submit(f) {
    if (f.dataset.busy) return;
    hideFormErr(f);
    const kind = f.dataset.form;
    if (kind === 'reg' && lc.pending) await lc.pending;
    if (kind === 'reg' && RE_LOGIN.test(val(f, 'login')) && lc.available === null && !lc.note) await askLogin(val(f, 'login'));
    const inputs = $$('input:not([type="checkbox"])', f);
    let ok = inputs.map((i) => check(f, i)).every(Boolean);
    if (kind === 'reg') ok = checkAge() && ok;
    if (!ok) { const bad = f.querySelector('[aria-invalid="true"]'); bad && bad.focus(); return; }
    const btn = $('.auth-go', f), html = btn.innerHTML;
    f.dataset.busy = '1'; btn.disabled = true; btn.setAttribute('aria-busy', 'true');
    btn.innerHTML = `<span>${{ reg: 'Создаём аккаунт', in: 'Входим', reset: 'Отправляем' }[kind]}</span><span class="busy" aria-hidden="true"><i></i><i></i><i></i></span>`;
    let r;
    if (kind === 'reg') r = await API.post('/api/auth/register', { login: val(f, 'login'), email: val(f, 'mail'), password: f.elements.pass.value, ageConfirmed: true, termsVersion: TERMS });
    else if (kind === 'in') r = await API.post('/api/auth/login', { login: val(f, 'login'), password: f.elements.pass.value });
    else r = await API.post('/api/auth/reset-request', { email: val(f, 'mail') });
    delete f.dataset.busy; btn.disabled = false; btn.removeAttribute('aria-busy'); btn.innerHTML = html;

    if (!r.ok) return fail(f, r.error);
    if (kind === 'reg' || kind === 'in') {
      const u = r.data.user;
      C.setUser({ id: u.id, login: u.login, mail: u.email, since: u.createdAt });
      if (kind === 'reg') C.setBalance(C.START_BALANCE);
      finish(kind, u.login);
    } else finish('reset', val(f, 'mail'));
  }
  function fail(f, err) {
    const field = err.field || '';
    if (f === forms.reg && /^login/.test(field)) {
      const inp = $('#r-login'), v = inp.value.trim();
      lc.cache.delete(v.toLowerCase()); lc.available = false; lc.value = v.toLowerCase();
      askLogin(v).then(() => { check(forms.reg, inp); inp.focus(); });
      return;
    }
    if (f === forms.reg && /^email/.test(field)) {
      const inp = $('#r-mail');
      setErr(inp, field === 'email_taken' ? 'На эту почту уже есть аккаунт' : err.message, field === 'email_taken' ? ' <button type="button" class="sug" data-tab="in">Войти</button>' : '');
      inp.focus(); return;
    }
    if (f === forms.reg && field === 'weak_password') { const inp = $('#r-pass'); setErr(inp, err.message); inp.focus(); return; }
    if (f === forms.in && err.code === 'UNAUTHORIZED') {
      formErr(f, `${esc(err.message)}. Проверь раскладку или <button type="button" data-forgot>восстанови пароль</button>.`);
      $$('.fld', f).forEach(jolt);
      f.elements.pass.select(); f.elements.pass.focus();
      return;
    }
    formErr(f, esc(err.message || 'Не получилось. Попробуй ещё раз'));
  }

  /* ---------- итог ---------- */
  function kycLine() {
    const k = API.store.get('tilt:kyc', null), st = (k && k.status) || 'NONE';
    const T = { NONE: ['не пройдена', 'Пройти'], DRAFT: ['начата', 'Продолжить'], PENDING: ['на проверке', 'Статус'], VERIFIED: ['пройдена', 'Открыть'], REJECTED: ['отклонена', 'Подать заново'], RESUBMIT: ['нужно переснять', 'Переснять'] }[st] || ['не пройдена', 'Пройти'];
    return `<p class="done-kyc"><span>Верификация: <b>${T[0]}</b>. Нужна для вывода</span><a href="kyc.html">${T[1]}</a></p>`;
  }
  function finish(kind, who) {
    Object.values(forms).forEach((f) => (f.hidden = true));
    $('.auth-tabs').hidden = true;
    const slipNote = $('.auth-slip'); if (slipNote) slipNote.remove();
    const go = NEXT ? `<a class="auth-go" href="kyc.html"><span>К верификации</span></a>` : HOME_GO;
    done.innerHTML = kind === 'reg'
      ? `<span class="badge-day">Аккаунт создан</span>
         <p class="done-l">Логин ${esc(who)} твой. На счёт зачислено</p>
         <div class="done-row"><b class="done-sum">+<span data-count>0</span></b><span class="done-cur">DEMO</span></div>
         ${go}
         <p class="auth-alt"><a href="bets.html">Мои ставки</a>&emsp;<a href="kyc.html">Верификация</a></p>`
      : kind === 'in'
      ? `<span class="badge-day">Вход выполнен</span>
         <p class="done-l">Игрок ${esc(who)}, на счёте</p>
         <div class="done-row"><b class="done-sum">${dot(C.balance())}</b><span class="done-cur">DEMO</span></div>
         ${kycLine()}
         ${go}
         <p class="auth-alt"><a href="bets.html">Мои ставки</a></p>`
      : `<span class="badge-day">Письмо отправлено</span>
         <p class="done-txt">Если на <b>${esc(who)}</b> есть аккаунт, ссылка придёт в течение пары минут. Если письма нет, проверь «Спам»</p>
         <button class="auth-go" type="button" data-tab="in"><span>Ко входу</span></button>`;
    done.hidden = false; done.focus({ preventScroll: true });
    if (matchMedia('(max-width: 860px)').matches) done.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' });
    if (kind === 'reg') countUp($('[data-count]', done), C.START_BALANCE);
  }
  document.addEventListener('click', (e) => { if (e.target.closest('[data-demo]')) { C.enterDemo(); finish('in', C.DEMO_LOGIN); } });
  function countUp(el, to) {
    if (reduced()) { el.innerHTML = dot(to); return; }
    const t0 = performance.now(), D = 800;
    const step = (t) => { const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3); el.innerHTML = dot(to * e); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  /* уже вошёл — не показываем пустую форму, предлагаем выйти, идти к матчам или в верификацию */
  function signedIn() {
    const u = C.user(); if (!u) return false;
    Object.values(forms).forEach((f) => (f.hidden = true));
    $('.auth-tabs').hidden = true;
    done.innerHTML = `<span class="badge-day">Ты уже вошёл</span>
      <p class="done-l">Игрок ${esc(u.login)}, на счёте</p>
      <div class="done-row"><b class="done-sum">${dot(C.balance())}</b><span class="done-cur">DEMO</span></div>
      ${kycLine()}
      ${HOME_GO}
      <p class="auth-alt"><button type="button" data-out>Выйти и войти в другой аккаунт</button></p>`;
    done.hidden = false;
    return true;
  }
  done.addEventListener('click', (e) => {
    if (e.target.closest('[data-out]')) { API.post('/api/auth/logout'); C.signOut(); show('in', true); }
  });

  const tab = q.get('tab');
  if (!signedIn()) show(tab === 'in' ? 'in' : tab === 'reset' ? 'reset' : 'reg');
})();
