/* TILT v5: вход и регистрация. Запросы идут через TILT_API (api.js + mock в api-auth.js), игрок и баланс пишет core.js.
   Идея экрана: «регистрация» в печати — совмещение красочных форм. Слева пропуск игрока в три краски, формы сдвинуты.
   Каждое верное поле ставит свою форму на место; всё верно — лист садится в приводку со стуком, вокруг меток ✛ кольца.
   После создания аккаунта бьёт штамп, пропуск отрывается по перфорации, терминал справа печатает чек «+10 000 DEMO».
   Анимация не держит ввод: формы двигаются CSS-переходом, отправка ждёт только ответа API.
   prefers-reduced-motion: состояния те же, без движения (переходы гасит v4.css, WAAPI здесь не запускается). */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const C = window.TILT_CORE, API = window.TILT_API, I = C.I, esc = C.esc;
  const main = $('.auth'), card = $('.auth-card'), tabs = $$('.auth-tabs [role="tab"]'), done = $('[data-done]');
  const forms = { reg: $('#p-reg'), in: $('#p-in'), reset: $('#p-reset') };
  const press = $('[data-press]'), sheet = $('[data-sheet]');
  const plates = { key: $('[data-plate="key"]', sheet), acc: $('[data-plate="acc"]', sheet), ht: $('[data-plate="ht"]', sheet) };
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const q = new URLSearchParams(location.search);
  const NEXT = q.get('next') === 'kyc' ? 'kyc.html' : null;
  /* сумма для Doto: группы разрядов через узкий отступ */
  const dot = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '<i class="th"></i>');
  const RE_LOGIN = /^[A-Za-z0-9_]{3,16}$/, RE_MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const TERMS = '2026-12';
  const p2 = (n) => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return `${p2(d.getDate())}.${p2(d.getMonth() + 1)}.${d.getFullYear()}`; };
  const passNo = () => '№ ' + String(128 + API.store.get('tilt:accounts', []).length).padStart(6, '0');

  /* ---------- звук: стук приводки, штамп, отрыв, протяжка чека. WebAudio, без файлов; молчит до первого жеста ---------- */
  const snd = (() => {
    let ctx = null, noise = null, armed = false;
    const on = () => { try { return localStorage.getItem('tilt:sound') !== 'off'; } catch (e) { return true; } };
    const arm = () => { armed = true; };
    addEventListener('pointerdown', arm, { once: true, capture: true }); addEventListener('keydown', arm, { once: true, capture: true });
    function ac() {
      if (!armed || !on()) return null;
      if (!ctx) {
        const A = window.AudioContext || window.webkitAudioContext; if (!A) return null;
        ctx = new A(); const len = ctx.sampleRate * 0.4, b = ctx.createBuffer(1, len, ctx.sampleRate), ch = b.getChannelData(0);
        for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1; noise = b;
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    function hit(c, t, f, qv, g, d) {
      const s = c.createBufferSource(), bp = c.createBiquadFilter(), gg = c.createGain();
      s.buffer = noise; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = qv;
      gg.gain.setValueAtTime(g, t); gg.gain.exponentialRampToValueAtTime(0.0001, t + d);
      s.connect(bp); bp.connect(gg); gg.connect(c.destination); s.start(t, Math.random() * 0.2); s.stop(t + d + 0.02);
    }
    function thud(c, t, f0, f1, g, d) {
      const o = c.createOscillator(), gg = c.createGain();
      o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d * 0.7);
      gg.gain.setValueAtTime(0, t); gg.gain.linearRampToValueAtTime(g, t + 0.004); gg.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(gg); gg.connect(c.destination); o.start(t); o.stop(t + d + 0.02);
    }
    return {
      plate() { const c = ac(); if (!c) return; hit(c, c.currentTime, 2400, 3, 0.05, 0.03); },                                   // форма щёлкнула в упор
      lock() { const c = ac(); if (!c) return; const t = c.currentTime; thud(c, t, 120, 60, 0.22, 0.16); hit(c, t, 1800, 2, 0.12, 0.04); hit(c, t + 0.05, 2600, 3, 0.07, 0.03); },
      stamp() { const c = ac(); if (!c) return; const t = c.currentTime; thud(c, t, 150, 52, 0.3, 0.2); hit(c, t, 700, 0.8, 0.18, 0.06); },
      tear() { const c = ac(); if (!c) return; const t = c.currentTime; for (let i = 0; i < 7; i++) hit(c, t + i * 0.028, 2600 + Math.random() * 2400, 3, 0.06, 0.018); },
      feed() { const c = ac(); if (!c) return; const t = c.currentTime, o = c.createOscillator(), bp = c.createBiquadFilter(), g = c.createGain();
        o.type = 'square'; o.frequency.setValueAtTime(250, t); o.frequency.linearRampToValueAtTime(285, t + 0.11);
        bp.type = 'bandpass'; bp.frequency.value = 1350; bp.Q.value = 1.4; g.gain.setValueAtTime(0.035, t); g.gain.linearRampToValueAtTime(0, t + 0.12);
        o.connect(bp); bp.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.13); },
      smear() { const c = ac(); if (!c) return; thud(c, c.currentTime, 210, 140, 0.08, 0.12); },
    };
  })();

  /* ---------- лист: тексты и штрихкод ---------- */
  function barcode(seed) {
    let x = 0, bars = ''; const s = (seed + seed.split('').reverse().join('')).replace(/\D/g, '') || '1280';
    s.split('').map(Number).forEach((d, i) => { const w = 1 + (d % 2) + (i % 4 === 0 ? 1 : 0); bars += `<rect x="${x}" y="0" width="${w}" height="30"/>`; x += w + 1 + ((d + i) % 2); });
    return `<svg viewBox="0 0 ${x} 30" preserveAspectRatio="none" aria-hidden="true">${bars}</svg>`;
  }
  const S = { kind: $('[data-sheet-kind]'), no: $('[data-sheet-no]'), lab: $('[data-sheet-lab]'), lab2: $('[data-sheet-lab2]'), login: $('[data-sheet-login]'), sum: $('[data-sheet-sum]'), bars: $('[data-sheet-bars]'), stampT: $('[data-stamp-t]'), stampD: $('[data-stamp-d]') };
  /* ник на пропуске: крупно, ужимается под ширину */
  function sheetLogin(v, empty) {
    const el = S.login;
    el.textContent = v || empty || 'Твой ник';
    el.classList.toggle('is-empty', !v);
    el.style.setProperty('--lsz', '9cqw');
    if (el.scrollWidth > el.clientWidth + 1) el.style.setProperty('--lsz', (9 * el.clientWidth / el.scrollWidth * 0.97).toFixed(2) + 'cqw');
  }
  function sheetTexts(mode) {
    main.dataset.mode = mode;
    S.no.textContent = passNo();
    S.bars.innerHTML = barcode(S.no.textContent + mode);
    if (mode === 'reg') { S.kind.textContent = 'Пропуск игрока'; S.lab.textContent = 'Логин'; S.lab2.textContent = 'Стартовый счёт'; S.sum.innerHTML = dot(C.START_BALANCE); }
    if (mode === 'in') { S.kind.textContent = 'Вход в аккаунт'; S.lab.textContent = 'Логин или почта'; S.lab2.textContent = 'На счёте'; S.sum.innerHTML = dot(C.balance()); }
    if (mode === 'reset') { S.kind.textContent = 'Новый пароль'; S.lab.textContent = 'Почта для ссылки'; S.lab2.textContent = 'Ссылка придёт на эту почту'; }
  }

  /* ---------- совмещение форм ---------- */
  const INKS = {
    reg: { key: 'Логин', acc: 'Почта', ht: 'Пароль' },
    in: { key: 'Логин', acc: 'Пароль' },
    reset: { acc: 'Почта' },
  };
  let mode = 'reg', locked = false, final = false, badPass = null;   // badPass: пароль, который сервер не принял — краска не встаёт, пока его не поменяют
  function setPlate(name, on) {
    const p = plates[name], was = p.hasAttribute('data-on');
    if (on === was) return;
    p.toggleAttribute('data-on', on);
    if (on && !final) snd.plate();
  }
  function smear(names) {
    names.forEach((n) => { const p = plates[n]; p.removeAttribute('data-on'); p.classList.remove('is-smear'); void p.offsetWidth; p.classList.add('is-smear'); });
    snd.smear();
  }
  plates.key.parentNode.addEventListener('animationend', (e) => e.target.classList && e.target.classList.remove('is-smear'));

  const val = (f, n) => (f.elements[n] ? f.elements[n].value.trim() : '');
  /* что совмещено сейчас — по значениям полей текущей формы */
  function state() {
    const f = forms[mode];
    if (mode === 'reg') {
      const l = val(f, 'login');
      return { key: RE_LOGIN.test(l) && lc.value === l.toLowerCase() && lc.available === true, acc: RE_MAIL.test(val(f, 'mail')), ht: f.elements.pass.value.length >= 8, extra: f.elements.age.checked };
    }
    if (mode === 'in') { const pv = f.elements.pass.value, p = pv.length > 0 && pv !== badPass; return { key: val(f, 'login').length >= 3, acc: p, ht: p, extra: true }; }
    const m = RE_MAIL.test(val(f, 'mail')); return { key: m, acc: m, ht: m, extra: true };
  }
  function refresh() {
    if (final) return;
    const s = state();
    ['key', 'acc', 'ht'].forEach((n) => setPlate(n, s[n]));
    const f = forms[mode];
    $$('[data-ink-fld]', f).forEach((fl) => fl.classList.toggle('is-on', !!s[fl.dataset.inkFld]));
    const names = Object.keys(INKS[mode]);
    $$('[data-ink]').forEach((li) => { const n = li.dataset.ink; li.hidden = !INKS[mode][n]; if (INKS[mode][n]) $('[data-ink-t]', li).textContent = INKS[mode][n]; li.classList.toggle('is-on', !!s[n]); });
    const n = names.filter((k) => s[k]).length, all = s.key && s.acc && s.ht;
    const cap = $('[data-inks-cap]');
    const txt = all && s.extra ? (mode === 'reg' ? 'Всё совмещено. Осталось нажать «Создать аккаунт»' : mode === 'in' ? 'Всё совмещено. Жми «Войти»' : 'Почта верная. Жми «Прислать ссылку»')
      : all ? 'Краски совмещены. Отметь галочку 18+'
      : mode === 'reg' ? (n ? `Совмещено ${n} из 3. Каждое верное поле ставит на место одну краску` : 'Каждое верное поле совмещает одну краску пропуска')
      : mode === 'in' ? 'Введи логин и пароль, краски встанут на место' : 'Введи почту, на которую регистрировался';
    if (cap.textContent !== txt) cap.textContent = txt;
    lock(all && s.extra);
  }
  function lock(on) {
    if (on === locked) return;
    locked = on; sheet.classList.toggle('is-locked', on);
    if (on && !reduced()) {
      press.animate([{ transform: 'rotate(-2deg) scale(1.03)' }, { transform: 'rotate(-2deg) scale(.985)', offset: 0.45 }, { transform: 'rotate(-2deg) scale(1)' }], { duration: 320, easing: 'cubic-bezier(.2,.7,.2,1)', delay: 260 });
    }
    if (on) setTimeout(() => snd.lock(), reduced() ? 0 : 260);
  }

  /* ---------- вкладки ---------- */
  function show(which, focus) {
    unfinal();
    mode = which;
    Object.entries(forms).forEach(([k, f]) => (f.hidden = k !== which));
    done.hidden = true;
    $('.auth-tabs').hidden = which === 'reset';
    tabs.forEach((t) => { const on = t.dataset.tab === which; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; });
    const keep = NEXT ? '?next=kyc' : '';
    history.replaceState(null, '', which === 'in' ? '?tab=in' + (NEXT ? '&next=kyc' : '') : which === 'reset' ? '?tab=reset' : location.pathname + keep);
    sheetTexts(which);
    syncSheetLogin();
    refresh();
    if (focus) (forms[which].querySelector('input') || forms[which]).focus();
  }
  function syncSheetLogin() {
    if (mode === 'reg') sheetLogin(val(forms.reg, 'login'));
    else if (mode === 'in') sheetLogin(val(forms.in, 'login'), 'Твой логин');
    else sheetLogin(val(forms.reset, 'mail').toLowerCase(), 'name@mail.ru');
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
  const hints = new Map($$('.fld-h').map((h) => [h, h.innerHTML]));
  const PLATE_OF = { 'reg:login': 'key', 'reg:mail': 'acc', 'reg:pass': 'ht', 'in:login': 'key', 'in:pass': 'acc', 'reset:mail': 'acc' };
  function setErr(inp, msg, html) {
    const h = document.getElementById(inp.getAttribute('aria-describedby').split(' ')[0]);
    const fld = inp.closest('.fld, .chk'), was = inp.getAttribute('aria-invalid') === 'true';
    if (msg) {
      inp.setAttribute('aria-invalid', 'true'); h.innerHTML = esc(msg) + (html || ''); h.classList.add('err'); h.classList.remove('ok');
      if (fld) {
        fld.classList.add('is-err');
        if (!was && !reduced()) { fld.classList.remove('is-jolt'); void fld.offsetWidth; fld.classList.add('is-jolt'); setTimeout(() => fld.classList.remove('is-jolt'), 320); }
      }
      const pl = PLATE_OF[inp.form.dataset.form + ':' + inp.name];
      if (pl && !was) smear(mode === 'reset' ? ['key', 'acc', 'ht'] : mode === 'in' && pl === 'acc' ? ['acc', 'ht'] : [pl]);
    } else {
      inp.removeAttribute('aria-invalid'); h.classList.remove('err'); fld && fld.classList.remove('is-err');
      if (inp.id === 'r-login') paintLogin(); else h.innerHTML = hints.get(h) || '';
    }
    return !msg;
  }
  const RULES = {
    'reg:login': (v) => !v ? 'Придумай логин' : v.length < 3 ? 'Логин короче 3 знаков' : !RE_LOGIN.test(v) ? 'Только латиница, цифры и подчёркивание' : lc.value === v.toLowerCase() && lc.available === false ? `Логин ${v} занят.` : '',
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
    if (!RE_LOGIN.test(v)) { loginHint.classList.remove('ok'); loginHint.innerHTML = hints.get(loginHint); return; }
    if (!mine || lc.available === null) {
      chip.dataset.s = 'wait'; chip.innerHTML = '<span class="busy" aria-hidden="true"><i></i><i></i><i></i></span>';
      loginHint.classList.remove('ok'); loginHint.innerHTML = lc.note ? esc(lc.note) : 'Проверяем, свободен ли логин';
      return;
    }
    if (lc.available) { chip.dataset.s = 'free'; chip.innerHTML = '<span>Свободен</span>'; loginHint.classList.add('ok'); loginHint.textContent = `Логин ${v} свободен`; }
    else { chip.dataset.s = 'taken'; chip.innerHTML = '<span>Занят</span>'; loginHint.classList.remove('ok'); loginHint.innerHTML = `Логин ${esc(v)} уже занят.` + sugBtn(); }
  }
  function loginInput(now) {
    const v = $('#r-login').value.trim(), key = v.toLowerCase();
    clearTimeout(lc.timer); lc.note = '';
    sheetLogin(v);
    if (!RE_LOGIN.test(v)) { lc.value = ''; lc.available = null; paintLogin(); refresh(); return; }
    if (lc.cache.has(key)) { Object.assign(lc, { value: key }, lc.cache.get(key)); paintLogin(); refresh(); return; }
    lc.value = key; lc.available = null; paintLogin(); refresh();
    lc.timer = setTimeout(() => askLogin(v), now ? 0 : 380);
  }
  function askLogin(v) {
    const key = v.toLowerCase(), seq = ++lc.seq;
    lc.pending = API.post('/api/auth/check-login', { login: v }).then((r) => {
      if (seq !== lc.seq) return;
      lc.pending = null;
      if (r.ok) { const res = { available: !!r.data.available, suggestion: r.data.suggestion || '' }; lc.cache.set(key, res); Object.assign(lc, res); }
      else { lc.available = null; lc.note = r.error.code === 'RATE_LIMIT' ? r.error.message : 'Не получилось проверить логин. Проверим при создании аккаунта.'; }
      const inp = $('#r-login');
      if (inp.getAttribute('aria-invalid') === 'true' || (r.ok && !r.data.available && inp.value.trim().toLowerCase() === key && document.activeElement !== inp)) check(forms.reg, inp);
      paintLogin(); refresh();
    });
    return lc.pending;
  }

  /* надёжность пароля: 0–4, плотность полутона на листе и под полем */
  const STRENGTH = ['', 'Слабый', 'Средний', 'Хороший', 'Надёжный'];
  function strength(v) {
    let s = 0; if (v.length >= 8) s++; if (v.length >= 12) s++; if (/\d/.test(v) && /[a-zа-я]/i.test(v)) s++; if (/[A-ZА-Я]/.test(v) && /[^A-Za-zА-Яа-я0-9]/.test(v)) s++;
    if (v.length < 8) s = Math.min(s, v ? 1 : 0);
    const m = $('[data-meter]'); m.dataset.s = s; $('.meter-t', m).textContent = v ? STRENGTH[s] || 'Слабый' : '';
    plates.ht.style.setProperty('--htr', [0.3, 0.36, 0.46, 0.56, 0.68][s] + 'cqw');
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
      else if (t.id === 'i-login') sheetLogin(t.value.trim(), 'Твой логин');
      else if (t.id === 'f-mail') sheetLogin(t.value.trim().toLowerCase(), 'name@mail.ru');
      if (t.id === 'r-pass') strength(t.value);
      refresh();
    });
    f.addEventListener('change', (e) => { if (e.target.name === 'age') { checkAge(); refresh(); } });
    f.addEventListener('submit', (e) => { e.preventDefault(); submit(f); });
  });
  addEventListener('resize', () => { if (!final) syncSheetLogin(); });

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
    btn.innerHTML = `<span>${{ reg: 'Печатаем пропуск', in: 'Входим', reset: 'Отправляем' }[kind]}</span><span class="busy" aria-hidden="true"><i></i><i></i><i></i></span>`;
    let r;
    if (kind === 'reg') r = await API.post('/api/auth/register', { login: val(f, 'login'), email: val(f, 'mail'), password: f.elements.pass.value, ageConfirmed: true, termsVersion: TERMS });
    else if (kind === 'in') r = await API.post('/api/auth/login', { login: val(f, 'login'), password: f.elements.pass.value });
    else r = await API.post('/api/auth/reset-request', { email: val(f, 'mail') });
    delete f.dataset.busy; btn.disabled = false; btn.removeAttribute('aria-busy'); btn.innerHTML = html;

    if (!r.ok) return fail(f, r.error);
    if (kind === 'reg') {
      const u = r.data.user;
      C.setUser({ id: u.id, login: u.login, mail: u.email, since: u.createdAt });
      C.setBalance(C.START_BALANCE);
      finish('reg', u.login);
    } else if (kind === 'in') {
      const u = r.data.user;
      C.setUser({ id: u.id, login: u.login, mail: u.email, since: u.createdAt });
      finish('in', u.login);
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
      setErr(inp, field === 'email_taken' ? 'На эту почту уже есть аккаунт.' : err.message, field === 'email_taken' ? ' <button type="button" class="sug" data-tab="in">Войти</button>' : '');
      inp.focus(); return;
    }
    if (f === forms.reg && field === 'weak_password') { const inp = $('#r-pass'); setErr(inp, err.message); inp.focus(); return; }
    if (f === forms.in && err.code === 'UNAUTHORIZED') {
      formErr(f, `${esc(err.message)}. Проверь раскладку или <button type="button" data-forgot>восстанови пароль</button>.`);
      smear(['key', 'acc', 'ht']);
      $$('.fld', f).forEach((fl) => { if (reduced()) return; fl.classList.remove('is-jolt'); void fl.offsetWidth; fl.classList.add('is-jolt'); setTimeout(() => fl.classList.remove('is-jolt'), 320); });
      badPass = f.elements.pass.value;
      f.elements.pass.select(); f.elements.pass.focus();
      refresh();
      return;
    }
    formErr(f, esc(err.message || 'Не получилось. Попробуй ещё раз.'));
  }

  /* ---------- итог: штамп, отрыв пропуска, чек из терминала ---------- */
  const STAMP = { reg: 'Зарегистрирован', in: 'Вход выполнен', reset: 'Ссылка отправлена', signed: 'Пропуск действует' };
  function stampIt(kind, quiet) {
    S.stampT.textContent = STAMP[kind]; S.stampD.textContent = today();
    sheet.classList.add('is-stamped');
    if (quiet || reduced()) return;
    $('[data-stamp]', sheet).animate([
      { transform: 'rotate(-4deg) scale(2.4)', opacity: 0 },
      { transform: 'rotate(-12deg) scale(.94)', opacity: 0.95, offset: 0.62 },
      { transform: 'rotate(-11deg) scale(1)', opacity: 0.92 },
    ], { duration: 380, easing: 'cubic-bezier(.5,0,.75,0)' });
    setTimeout(() => {
      snd.stamp();
      press.animate([{ transform: 'rotate(-2deg) translateY(0)' }, { transform: 'rotate(-2.4deg) translateY(4px)' }, { transform: 'rotate(-2deg) translateY(0)' }], { duration: 220, easing: 'ease-out' });
    }, 240);
  }
  /* отрыв по перфорации: две копии листа, рваный край по линии k-perf (83cqw от верха, лист 110cqw) */
  function tearOff() {
    if (reduced()) return;
    const y = 83 / 110 * 100, n = 28, pts = [];
    for (let i = 0; i <= n; i++) pts.push([(i / n * 100).toFixed(2), (y + (i % 2 ? 0.7 : -0.7) + (Math.random() - 0.5) * 0.5).toFixed(2)]);
    const top = `polygon(0 0, 100% 0, ${pts.slice().reverse().map(([x, yy]) => `${x}% ${yy}%`).join(', ')})`;
    const bot = `polygon(${pts.map(([x, yy]) => `${x}% ${yy}%`).join(', ')}, 100% 100%, 0 100%)`;
    const mk = (clip) => { const c = sheet.cloneNode(true); c.removeAttribute('data-sheet'); c.classList.add('sheet-part'); c.style.clipPath = clip; press.appendChild(c); return c; };
    const a = mk(top), b = mk(bot);
    sheet.style.visibility = 'hidden'; press.classList.add('is-torn');
    snd.tear();
    a.animate([{ transform: 'none' }, { transform: 'translate(-1%, -2.5%) rotate(-1.6deg)' }], { duration: 520, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'forwards' });
    b.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(2%, 3%) rotate(2deg)', opacity: 1, offset: 0.3 }, { transform: 'translate(6%, 26%) rotate(9deg)', opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.55,0,.8,.3)', fill: 'forwards' });
  }
  function unfinal() {
    if (!final) return;
    final = false; locked = false;
    $$('.sheet-part', press).forEach((p) => p.remove());
    sheet.style.visibility = ''; press.classList.remove('is-torn');
    sheet.classList.remove('is-stamped', 'is-locked');
  }
  function allOn() { final = true; ['key', 'acc', 'ht'].forEach((n) => plates[n].setAttribute('data-on', '')); sheet.classList.add('is-locked'); locked = true; }

  function kycLine() {
    const k = API.store.get('tilt:kyc', null), st = (k && k.status) || 'NONE';
    const T = { NONE: ['не пройдена', 'Пройти'], DRAFT: ['начата', 'Продолжить'], PENDING: ['на проверке', 'Статус'], VERIFIED: ['пройдена', 'Открыть'], REJECTED: ['отклонена', 'Подать заново'], RESUBMIT: ['нужно переснять', 'Переснять'] }[st] || ['не пройдена', 'Пройти'];
    return `<p class="done-kyc"><span>Верификация: <b>${T[0]}</b>. Нужна для вывода</span><a href="kyc.html">${T[1]}</a></p>`;
  }
  function receipt(login) {
    const d = new Date();
    return `<div class="term" aria-hidden="true"><div class="term-mouth"></div><div class="term-paper"><div class="rcp" data-rcp>
      <div class="rcp-top"><b>TILT</b><span>Пропуск ${esc(S.no.textContent)}<br>${today()}, ${p2(d.getHours())}:${p2(d.getMinutes())}</span></div>
      <div class="rcp-band"></div>
      <div class="rcp-row"><span>Игрок</span><b>${esc(login)}</b></div>
      <div class="rcp-sum"><span>Зачислено на демо-счёт</span><b>+<span data-count>0</span><small>DEMO</small></b></div>
      <div class="rcp-bars">${barcode(S.no.textContent + login)}</div>
    </div></div></div>`;
  }
  /* чек выходит из прорези вниз рывками, как из термопринтера; место под него занято сразу, кнопки не прыгают */
  function printReceipt() {
    const r = $('[data-rcp]', done); if (!r) return;
    const cnt = $('[data-count]', done);
    if (reduced()) { cnt.innerHTML = dot(C.START_BALANCE); return; }
    const H = r.offsetHeight, ends = [...r.children].map((b) => b.offsetTop + b.offsetHeight + 6);
    const kf = [{ transform: `translateY(${-H}px)`, offset: 0 }];
    const STEP = 150, PAUSE = 50, total = ends.length * (STEP + PAUSE);
    ends.forEach((e, i) => {
      const t0 = i * (STEP + PAUSE) / total, t1 = (i * (STEP + PAUSE) + STEP) / total, t2 = ((i + 1) * (STEP + PAUSE)) / total;
      const y = `translateY(${Math.min(0, e - H)}px)`;
      kf.push({ transform: kf[kf.length - 1].transform, offset: t0 }, { transform: y, offset: t1 }, { transform: y, offset: Math.min(1, t2) });
      setTimeout(() => snd.feed(), 120 + i * (STEP + PAUSE));
    });
    const clean = kf.filter((k, i) => i === 0 || k.offset > kf[i - 1].offset || (k.offset === 1 && i === kf.length - 1));
    r.animate(clean, { duration: total, delay: 120, easing: 'linear', fill: 'backwards' });
    setTimeout(() => countUp(cnt, C.START_BALANCE), 120 + 3 * (STEP + PAUSE));
  }

  function finish(kind, who) {
    Object.values(forms).forEach((f) => (f.hidden = true));
    $('.auth-tabs').hidden = true;
    allOn();
    if (kind === 'reg' || kind === 'in') sheetLogin(who);
    if (kind === 'in') S.sum.innerHTML = dot(C.balance());
    const go = NEXT ? `<a class="auth-go" href="kyc.html"><span>К верификации</span></a>` : `<a class="auth-go" href="index.html"><span>К матчам</span>${kind === 'reg' ? '<small>выбери исход и сделай прогноз</small>' : ''}</a>`;
    done.innerHTML = kind === 'reg'
      ? `<span class="badge-day">Аккаунт создан</span>
         <p class="done-l">Логин ${esc(who)} закреплён за тобой. Бонус уже на счёте</p>
         ${receipt(who)}
         ${go}
         <p class="auth-alt"><a href="bets.html">Мои ставки</a>&emsp;<a href="kyc.html">Верификация</a></p>`
      : kind === 'in'
      ? `<span class="badge-day">Вход выполнен</span>
         <p class="done-l">С возвращением, ${esc(who)}. На счёте</p>
         <div class="done-row"><b class="done-sum">${dot(C.balance())}</b><span class="done-cur">DEMO</span></div>
         ${kycLine()}
         ${go}
         <p class="auth-alt"><a href="bets.html">Мои ставки</a></p>`
      : `<span class="badge-day">Письмо отправлено</span>
         <p class="done-txt">Если на <b>${esc(who)}</b> есть аккаунт, ссылка придёт в течение пары минут. Письма нет — проверь «Спам».</p>
         <button class="auth-go" type="button" data-tab="in"><span>Ко входу</span></button>`;
    done.hidden = false; done.focus({ preventScroll: true });
    if (matchMedia('(max-width: 860px)').matches) done.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' });
    $('[data-inks-cap]').textContent = { reg: 'Аккаунт создан. Пропуск твой', in: 'Вход выполнен', reset: 'Письмо со ссылкой отправлено' }[kind];
    stampIt(kind);
    if (kind === 'reg') { setTimeout(tearOff, 620); printReceipt(); }
  }
  function countUp(el, to) {
    if (reduced()) { el.innerHTML = dot(to); return; }
    const t0 = performance.now(), D = 700;
    const step = (t) => { const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3); el.innerHTML = dot(to * e); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  /* уже вошёл — не показываем пустую форму, предлагаем выйти, идти к матчам или в верификацию */
  function signedIn() {
    const u = C.user(); if (!u) return false;
    Object.values(forms).forEach((f) => (f.hidden = true));
    $('.auth-tabs').hidden = true;
    sheetTexts('in'); allOn(); sheetLogin(u.login); stampIt('signed', true);
    S.kind.textContent = 'Пропуск игрока'; S.lab.textContent = 'Логин';
    $('[data-inks]').hidden = true; $('[data-inks-cap]').textContent = '';
    done.innerHTML = `<span class="badge-day">Ты уже вошёл</span>
      <p class="done-l">Игрок ${esc(u.login)}, на счёте</p>
      <div class="done-row"><b class="done-sum">${dot(C.balance())}</b><span class="done-cur">DEMO</span></div>
      ${kycLine()}
      <a class="auth-go" href="index.html"><span>К матчам</span></a>
      <p class="auth-alt"><button type="button" data-out>Выйти и войти в другой аккаунт</button></p>`;
    done.hidden = false;
    return true;
  }
  done.addEventListener('click', (e) => {
    if (e.target.closest('[data-out]')) { API.post('/api/auth/logout'); C.signOut(); $('[data-inks]').hidden = false; show('in', true); }
  });

  const tab = q.get('tab');
  if (!signedIn()) show(tab === 'in' ? 'in' : tab === 'reset' ? 'reset' : 'reg');
  strength('');
})();
