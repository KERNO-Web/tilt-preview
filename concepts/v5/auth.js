/* TILT v5: вход и регистрация. Концепт — проверка в браузере, игрок и баланс в localStorage (core.js).
   В проде форма шлёт логин/почту/пароль на сервер, сессия в cookie (docs/SPEC.md, раздел 5). */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const C = window.TILT_CORE, I = C.I, esc = C.esc;
  const card = $('.auth-card'), tabs = $$('.auth-tabs [role="tab"]'), done = $('[data-done]');
  const forms = { reg: $('#p-reg'), in: $('#p-in'), reset: $('#p-reset') };
  /* сумма для Doto: группы разрядов через узкий отступ */
  const dot = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '<i class="th"></i>');
  const RE_LOGIN = /^[A-Za-z0-9_]{3,16}$/, RE_MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  /* ---------- вкладки ---------- */
  function show(which, focus) {
    Object.entries(forms).forEach(([k, f]) => (f.hidden = k !== which));
    done.hidden = true;
    $('.auth-tabs').hidden = which === 'reset';
    tabs.forEach((t) => { const on = t.dataset.tab === which; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; });
    history.replaceState(null, '', which === 'in' ? '?tab=in' : which === 'reset' ? '?tab=reset' : location.pathname);
    if (focus) (forms[which].querySelector('input') || forms[which]).focus();
  }
  card.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tab]'); if (t) { show(t.dataset.tab, !t.matches('[role="tab"]')); if (t.matches('[role="tab"]')) t.focus(); return; }
    if (e.target.closest('[data-forgot]')) { $('#f-mail').value = RE_MAIL.test($('#i-login').value.trim()) ? $('#i-login').value.trim() : ''; show('reset', true); return; }
    const eye = e.target.closest('[data-eye]');
    if (eye) { const inp = eye.previousElementSibling, on = inp.type === 'password'; inp.type = on ? 'text' : 'password'; eye.setAttribute('aria-pressed', on); eye.setAttribute('aria-label', on ? 'Скрыть пароль' : 'Показать пароль'); paintEye(eye); inp.focus(); }
  });
  $('.auth-tabs').addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    const i = tabs.indexOf(document.activeElement); if (i < 0) return;
    const n = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    show(tabs[n].dataset.tab); tabs[n].focus(); e.preventDefault();
  });
  const paintEye = (b) => (b.innerHTML = I(b.getAttribute('aria-pressed') === 'true' ? 'eye-off' : 'eye'));
  $$('[data-eye]').forEach(paintEye);

  /* ---------- проверка полей ---------- */
  const hints = new Map($$('.fld-h').map((h) => [h, h.textContent]));
  function setErr(inp, msg) {
    const h = document.getElementById(inp.getAttribute('aria-describedby'));
    const fld = inp.closest('.fld, .chk');
    if (msg) { inp.setAttribute('aria-invalid', 'true'); h.textContent = msg; h.classList.add('err'); fld && fld.classList.add('is-err'); }
    else { inp.removeAttribute('aria-invalid'); h.textContent = hints.get(h) || ''; h.classList.remove('err'); fld && fld.classList.remove('is-err'); }
    return !msg;
  }
  const RULES = {
    'reg:login': (v) => !v ? 'Придумай логин' : v.length < 3 ? 'Логин короче 3 знаков' : !RE_LOGIN.test(v) ? 'Только латиница, цифры и подчёркивание' : TAKEN.includes(v.toLowerCase()) ? `Логин ${v} уже занят, попробуй ${v}_${Math.floor(10 + Math.random() * 89)}` : '',
    'reg:mail': (v) => !v ? 'Укажи почту' : !RE_MAIL.test(v) ? 'Похоже на опечатку: нужен адрес вида name@mail.ru' : '',
    'reg:pass': (v) => !v ? 'Придумай пароль' : v.length < 8 ? `Ещё ${8 - v.length} ${C.plural(8 - v.length, 'знак', 'знака', 'знаков')} до 8` : '',
    'in:login': (v) => (!v ? 'Введи логин или почту' : ''),
    'in:pass': (v) => (!v ? 'Введи пароль' : ''),
    'reset:mail': (v) => !v ? 'Укажи почту' : !RE_MAIL.test(v) ? 'Похоже на опечатку: нужен адрес вида name@mail.ru' : '',
  };
  const TAKEN = ['admin', 'tilt', 's1mple', 'donk', 'faker'];   // демо: занятые логины
  const check = (form, inp) => { const r = RULES[form.dataset.form + ':' + inp.name]; return r ? setErr(inp, r(inp.value.trim())) : true; };
  const checkAge = (quiet) => { const c = forms.reg.elements.age; return setErr(c, c.checked || quiet ? '' : 'Без этой галочки зарегистрировать не можем'); };

  Object.values(forms).forEach((f) => {
    // ошибка появляется после ухода с поля и исчезает, как только поле исправлено
    f.addEventListener('focusout', (e) => { if (e.target.matches('input:not([type="checkbox"])') && e.target.value) check(f, e.target); });
    f.addEventListener('input', (e) => { if (e.target.getAttribute('aria-invalid') === 'true') check(f, e.target); if (e.target.name === 'pass' && f === forms.reg) meter(e.target.value); });
    f.addEventListener('change', (e) => { if (e.target.name === 'age') checkAge(); });
    f.addEventListener('submit', (e) => { e.preventDefault(); submit(f); });
  });

  /* сила пароля: 4 деления, краской акцента */
  function meter(v) {
    let s = 0; if (v.length >= 8) s++; if (v.length >= 12) s++; if (/\d/.test(v) && /[a-zа-я]/i.test(v)) s++; if (/[A-ZА-Я]/.test(v) && /[^A-Za-zА-Яа-я0-9]/.test(v)) s++;
    if (v.length < 8) s = Math.min(s, v ? 1 : 0);
    $$('.meter i', forms.reg).forEach((i, k) => i.classList.toggle('on', k < s));
    $('.meter', forms.reg).dataset.s = s;
  }

  /* ---------- отправка ---------- */
  async function submit(f) {
    const inputs = $$('input:not([type="checkbox"])', f);
    let ok = inputs.map((i) => check(f, i)).every(Boolean);
    if (f === forms.reg) ok = checkAge() && ok;
    if (!ok) { const bad = f.querySelector('[aria-invalid="true"]'); bad && bad.focus(); return; }
    const btn = $('.auth-go', f), html = btn.innerHTML;
    btn.disabled = true; btn.setAttribute('aria-busy', 'true');
    btn.innerHTML = `<span>${{ reg: 'Создаём аккаунт', in: 'Входим', reset: 'Отправляем' }[f.dataset.form]}</span><span class="busy" aria-hidden="true"><i></i><i></i><i></i></span>`;
    await new Promise((r) => setTimeout(r, 900));
    btn.disabled = false; btn.removeAttribute('aria-busy'); btn.innerHTML = html;
    const v = (n) => f.elements[n].value.trim();
    if (f.dataset.form === 'reg') {
      C.setUser({ login: v('login'), mail: v('mail'), since: new Date().toISOString() });
      C.setBalance(C.START_BALANCE);
      finish('reg', v('login'));
    } else if (f.dataset.form === 'in') {
      const id = v('login'), login = id.includes('@') ? id.split('@')[0].replace(/[^A-Za-z0-9_]/g, '').slice(0, 16) || 'player' : id;
      C.setUser({ login, since: new Date().toISOString() });
      finish('in', login);
    } else finish('reset', v('mail'));
  }

  function finish(kind, who) {
    Object.values(forms).forEach((f) => (f.hidden = true));
    $('.auth-tabs').hidden = true;
    done.innerHTML = kind === 'reg'
      ? `<span class="badge-day">Аккаунт создан</span>
         <p class="done-l">На счёт ${esc(who)} зачислено</p>
         <div class="done-row"><b class="done-sum" aria-hidden="true">+<span data-count>0</span></b><span class="done-cur" aria-hidden="true">DEMO</span><span class="sr">10 000 DEMO</span></div>
         <a class="auth-go" href="index.html"><span>К матчам</span><small>выбери исход и сделай прогноз</small></a>
         <p class="auth-alt"><a href="bets.html">Мои ставки</a></p>`
      : kind === 'in'
      ? `<span class="badge-day">Вход выполнен</span>
         <p class="done-l">С возвращением, ${esc(who)}. На счёте</p>
         <div class="done-row"><b class="done-sum">${dot(C.balance())}</b><span class="done-cur">DEMO</span></div>
         <a class="auth-go" href="index.html"><span>К матчам</span></a>
         <p class="auth-alt"><a href="bets.html">Мои ставки</a></p>`
      : `<span class="badge-day">Письмо отправлено</span>
         <p class="done-txt">Если на <b>${esc(who)}</b> есть аккаунт, ссылка придёт в течение пары минут. Письма нет — проверь «Спам».</p>
         <button class="auth-go" type="button" data-tab="in"><span>Ко входу</span></button>`;
    done.hidden = false; done.focus();
    const cnt = $('[data-count]', done);
    if (cnt) countUp(cnt, C.START_BALANCE);
  }
  function countUp(el, to) {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still) { el.innerHTML = dot(to); return; }
    const t0 = performance.now(), D = 900;
    const step = (t) => { const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3); el.innerHTML = dot(to * e); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  /* уже вошёл — не показываем пустую форму, предлагаем выйти или идти дальше */
  function signedIn() {
    const u = C.user(); if (!u) return false;
    Object.values(forms).forEach((f) => (f.hidden = true));
    $('.auth-tabs').hidden = true;
    done.innerHTML = `<span class="badge-day">Ты уже вошёл</span>
      <p class="done-l">Игрок ${esc(u.login)}, на счёте</p>
      <div class="done-row"><b class="done-sum">${dot(C.balance())}</b><span class="done-cur">DEMO</span></div>
      <a class="auth-go" href="index.html"><span>К матчам</span></a>
      <p class="auth-alt"><button type="button" data-out>Выйти и войти в другой аккаунт</button></p>`;
    done.hidden = false;
    return true;
  }
  done.addEventListener('click', (e) => { if (e.target.closest('[data-out]')) { C.signOut(); show('reg', true); } });

  const q = new URLSearchParams(location.search).get('tab');
  if (!signedIn()) show(q === 'in' ? 'in' : q === 'reset' ? 'reset' : 'reg');
})();
