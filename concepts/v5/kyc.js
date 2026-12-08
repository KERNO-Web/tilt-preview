/* TILT v5: верификация документов (KYC). Запросы через TILT_API (mock в api-kyc.js), состояние в localStorage tilt:kyc.
   Шаги: 1 документ, 2 лицевая сторона и оборот (у паспорта оборота нет), 3 селфи с документом, 4 данные, 5 проверка и отправка.
   После отправки — статус: на проверке, проверен, отклонено, переснять. Решение админа приходит через tilt:kyc (событие storage).
   Документы показаны оттисками: метки обреза и приводки ✛ по углам, загруженное фото «проявляется» полутоном в две краски,
   краски сходятся в приводку, как на странице регистрации. ?debug=1 — панель «симулировать решение админа». */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const C = window.TILT_CORE, API = window.TILT_API, I = C.I, esc = C.esc;
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(pointer: coarse)').matches;

  /* срок проверки — один плейсхолдер на весь экран, заменить, когда будет известно [уточнить] */
  const REVIEW_ETA = 'обычно до суток';

  const MAX = 10 * 1024 * 1024, LIMIT = 270000;   // исходник до 10 МБ; превью в tilt:kyc до ~200 КБ (длина dataUrl)
  const KEY = 'tilt:kyc', FORM = 'tilt:kyc-form';
  const DOCS = {
    PASSPORT: { name: 'Паспорт', sub: 'Разворот с фото', sides: ['ID_FRONT'] },
    ID_CARD: { name: 'ID-карта', sub: 'Две стороны', sides: ['ID_FRONT', 'ID_BACK'] },
    DRIVER: { name: 'Права', sub: 'Две стороны', sides: ['ID_FRONT', 'ID_BACK'] },
  };
  const KIND = {
    ID_FRONT: { PASSPORT: 'Разворот с фото', ID_CARD: 'Лицевая сторона', DRIVER: 'Лицевая сторона', def: 'Лицевая сторона' },
    ID_BACK: { def: 'Оборот' },
    SELFIE: { def: 'Селфи с документом' },
  };
  const kindName = (k, t) => KIND[k][t] || KIND[k].def;
  const STEPS = ['Документ', 'Данные', 'Фото документа', 'Селфи', 'Отправка'];
  const COUNTRIES = ['Россия', 'Беларусь', 'Казахстан', 'Узбекистан', 'Кыргызстан', 'Таджикистан', 'Армения', 'Азербайджан', 'Грузия', 'Молдова', 'Другая страна'];
  const main = $('[data-main]'), proof = $('[data-proof]'), stepsEl = $('[data-steps]'), body = $('[data-body]');
  const p2 = (n) => String(n).padStart(2, '0');
  const dmy = (iso) => { if (!iso) return ''; const d = new Date(iso); return `${p2(d.getDate())}.${p2(d.getMonth() + 1)}.${d.getFullYear()}`; };
  const hm = (iso) => { const d = new Date(iso); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; };
  const mb = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' МБ' : Math.max(1, Math.round(n / 1024)) + ' КБ');

  let K = null;                                            // Kyc с сервера (mock)
  const ui = { step: 1, side: 'ID_FRONT', docType: null, form: { fullName: '', birth: '', country: '', contact: '' }, errs: {}, uploading: null, fresh: null };
  try { Object.assign(ui.form, JSON.parse(sessionStorage.getItem(FORM)) || {}); } catch (e) { /* нет памяти */ }
  const saveForm = () => { try { sessionStorage.setItem(FORM, JSON.stringify(ui.form)); } catch (e) { /* нет памяти */ } };

  /* ---------- схемы: документы и подсказки, линиями одной краски ---------- */
  const SV = (vb, inner, cls = '') => `<svg class="art ${cls}" viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
  const face = (x, y, s = 1) => `<circle cx="${x}" cy="${y}" r="${9 * s}"/><path d="M${x - 15 * s} ${y + 26 * s}c0-9 7-14 ${15 * s}-14s${15 * s} 5 ${15 * s} 14"/>`;
  const lines = (x, y, w, n, gap = 9) => Array.from({ length: n }, (_, i) => `<path d="M${x} ${y + i * gap}h${i === n - 1 ? w * 0.6 : w}"/>`).join('');
  function docArt(type, kind) {
    if (kind === 'SELFIE') return SV('0 0 160 104', `${face(62, 36, 1.5)}<rect x="92" y="46" width="48" height="32" rx="3" class="fill-acc"/><rect x="92" y="46" width="48" height="32" rx="3"/><path d="M98 54h10v12H98z"/>${lines(113, 56, 20, 2, 8)}<path d="M84 98c2-12 6-18 12-22"/>`);
    if (type === 'PASSPORT') return SV('0 0 160 104', `<rect x="10" y="8" width="140" height="88" rx="4"/><path d="M80 8v88"/><rect x="88" y="44" width="22" height="28" class="fill-acc"/><rect x="88" y="44" width="22" height="28"/>${lines(118, 48, 24, 3)}${lines(20, 24, 48, 4, 11)}<path d="M88 84h54" stroke-dasharray="3 4"/>`);
    if (kind === 'ID_BACK') return SV('0 0 160 104', `<rect x="10" y="14" width="140" height="78" rx="8"/><rect x="22" y="26" width="40" height="14" class="fill-acc"/><rect x="22" y="26" width="40" height="14"/>${lines(22, 52, 116, 2, 10)}<path d="M22 76h116M22 84h116" stroke-dasharray="4 3"/>`);
    if (type === 'DRIVER') return SV('0 0 160 104', `<rect x="10" y="14" width="140" height="78" rx="8"/><path d="M10 30h140" class="acc-line"/><rect x="22" y="40" width="30" height="38" class="fill-acc"/><rect x="22" y="40" width="30" height="38"/>${lines(64, 46, 70, 4)}`);
    return SV('0 0 160 104', `<rect x="10" y="14" width="140" height="78" rx="8"/><rect x="22" y="28" width="32" height="40" class="fill-acc"/><rect x="22" y="28" width="32" height="40"/>${lines(66, 34, 70, 4)}<path d="M22 80h116" stroke-dasharray="4 3"/>`);
  }
  /* подсказки «как снять»: рамка видоискателя и документ в ней */
  const frame = '<path d="M8 22V8h14M98 8h14v14M112 74v14H98M22 88H8V74" class="frame"/>';
  const card = (x, y, w = 72, h = 46) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4"/><rect x="${x + 8}" y="${y + 9}" width="16" height="20" class="fill-acc"/>${lines(x + 32, y + 13, w - 42, 3, 8)}`;
  const TIPS = {
    ok: ['Все углы в кадре', true, SV('0 0 120 96', `${frame}${card(24, 25)}`)],
    crop: ['Обрезан угол', false, SV('0 0 120 96', `${frame}${card(54, 40, 80, 50)}`)],
    glare: ['Блик на фото', false, SV('0 0 120 96', `${frame}${card(24, 25)}<ellipse cx="66" cy="44" rx="17" ry="11" class="glare"/><path d="M66 24v6M66 58v6M42 44h6M84 44h6M50 30l4 4M82 30l-4 4M50 58l4-4M82 58l-4-4" stroke-width="2.5"/>`)],
    blur: ['Размыто', false, SV('0 0 120 96', `${frame}<g opacity=".45" transform="translate(4 3)">${card(24, 25)}</g>${card(24, 25)}`)],
    sOk: ['Лицо и документ целиком', true, SV('0 0 120 96', `${frame}${face(44, 38)}<rect x="64" y="44" width="36" height="24" rx="3" class="fill-acc"/><rect x="64" y="44" width="36" height="24" rx="3"/>`)],
    sCover: ['Документ закрывает лицо', false, SV('0 0 120 96', `${frame}${face(56, 38)}<rect x="40" y="26" width="38" height="26" rx="3" class="fill-acc"/><rect x="40" y="26" width="38" height="26" rx="3"/>`)],
    sDark: ['Темно, данные не читаются', false, SV('0 0 120 96', `${frame}<rect x="14" y="14" width="92" height="68" class="dark"/>${face(44, 38)}<rect x="64" y="44" width="36" height="24" rx="3"/>`)],
  };
  const tips = (keys) => `<ul class="tips" aria-label="Как снять">${keys.map((k) => { const [t, ok, art] = TIPS[k]; return `<li class="tip ${ok ? 'tip--ok' : 'tip--no'}">${art}<span class="tip-m" aria-hidden="true">${I(ok ? 'check' : 'x')}</span><span class="tip-t"><span class="sr">${ok ? 'Так хорошо: ' : 'Так нельзя: '}</span>${t}</span></li>`; }).join('')}</ul>`;

  /* ---------- оттиск: превью с метками обреза и приводки ---------- */
  const marks = '<i class="pm pm--tl"></i><i class="pm pm--tr"></i><i class="pm pm--bl"></i><i class="pm pm--br"></i>';
  function print(kind, doc, opts = {}) {
    const t = (K && K.docType) || ui.docType, name = kindName(kind, t);
    const img = doc ? (doc.dataUrl ? `<img src="${doc.dataUrl}" alt="${esc(name)}: превью загруженного файла">` : `<div class="print-pdf">${docArt(t, kind)}<b>PDF</b></div>`) : `<div class="print-ph">${docArt(t, kind)}</div>`;
    return `<figure class="print${doc ? '' : ' is-empty'}${opts.retake ? ' is-retake' : ''}" data-kind="${kind}">
      <div class="print-sheet">${marks}<div class="print-img">${img}</div>${opts.retake ? '<span class="print-x">Переснять</span>' : ''}</div>
      <figcaption><b>${esc(name)}</b><span>${doc ? esc(doc.name) + ', ' + mb(doc.size) : opts.wait || 'Ждёт фото'}</span>${opts.action || ''}</figcaption>
    </figure>`;
  }
  const docOf = (kind) => (K && K.documents ? K.documents.find((d) => d.kind === kind) : null);
  const docType = () => ui.docType || (K && K.docType) || null;
  const needKinds = (t = docType()) => (t ? [...DOCS[t].sides, 'SELFIE'] : ['ID_FRONT', 'ID_BACK', 'SELFIE']);

  /* ---------- проявка: фото выходит из полутона, две краски сходятся в приводку ---------- */
  function develop(box, src) {
    const img = box.querySelector('img'); if (!img || reduced()) return;
    const cv = document.createElement('canvas'); cv.className = 'dev'; cv.setAttribute('aria-hidden', 'true');
    box.appendChild(cv);
    const sc = document.createElement('canvas'), sx = sc.getContext('2d', { willReadFrequently: true });
    const css = getComputedStyle(document.documentElement), ink = css.getPropertyValue('--ink').trim() || '#0E0D0C', acc = css.getPropertyValue('--accent').trim() || '#FF7A2A', paper = css.getPropertyValue('--paper').trim() || '#F3F0EA';
    const go = () => {
      const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      cv.width = w * dpr; cv.height = h * dpr;
      const g = cv.getContext('2d'); g.scale(dpr, dpr);
      img.style.opacity = '0';
      const t0 = performance.now(), D = 1200;
      const frame = (t) => {
        const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3);
        const cell = 20 - 16.5 * e, cols = Math.ceil(w / cell), rows = Math.ceil(h / cell);
        sc.width = cols; sc.height = rows; sx.drawImage(img, 0, 0, cols, rows);
        const px = sx.getImageData(0, 0, cols, rows).data;
        g.globalCompositeOperation = 'source-over'; g.fillStyle = paper; g.fillRect(0, 0, w, h);
        g.globalCompositeOperation = 'multiply';
        const off = 7 * (1 - e);
        [[acc, off, -off * 0.6, 0.62], [ink, 0, 0, 0.56]].forEach(([col, dx, dy, m]) => {
          g.fillStyle = col; g.beginPath();
          for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
            const i = (y * cols + x) * 4, lum = (px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114) / 255;
            const r = (1 - lum) * cell * m; if (r < 0.35) continue;
            const cx = x * cell + cell / 2 + dx, cy = y * cell + cell / 2 + dy;
            g.moveTo(cx + r, cy); g.arc(cx, cy, r, 0, 6.2832);
          }
          g.fill();
        });
        const show = k < 0.72 ? 0 : (k - 0.72) / 0.28;
        img.style.opacity = String(show); cv.style.opacity = String(1 - show);
        if (k < 1) requestAnimationFrame(frame); else { cv.remove(); img.style.opacity = ''; }
      };
      requestAnimationFrame(frame);
    };
    img.complete && img.naturalWidth ? go() : img.addEventListener('load', go, { once: true });
  }

  /* ---------- файл: тип по сигнатуре, размер, уменьшение через canvas ---------- */
  async function processFile(file) {
    if (!file) throw new Error('Файл не выбран');
    const h = new Uint8Array(await file.slice(0, 5).arrayBuffer());
    const jpg = h[0] === 0xFF && h[1] === 0xD8 && h[2] === 0xFF, png = h[0] === 0x89 && h[1] === 0x50 && h[2] === 0x4E && h[3] === 0x47, pdf = h[0] === 0x25 && h[1] === 0x50 && h[2] === 0x44 && h[3] === 0x46;
    if (!jpg && !png && !pdf) {
      if (/hei[cf]/i.test(file.type + file.name)) throw new Error('Формат HEIC не подойдёт. Нужен JPG, PNG или PDF. На iPhone: Настройки, Камера, Форматы, «Наиболее совместимый»');
      throw new Error('Этот файл не подойдёт. Нужно фото JPG или PNG либо PDF');
    }
    if (file.size > MAX) throw new Error(`Файл весит ${mb(file.size)}, а можно до 10 МБ. Сними заново или сожми фото`);
    if (pdf) return { mime: 'application/pdf', dataUrl: null, pdf: true };
    const url = URL.createObjectURL(file), img = new Image();
    img.src = url;
    try { await img.decode(); } catch (e) { URL.revokeObjectURL(url); throw new Error('Фото не открылось. Попробуй другой файл'); }
    const W = img.naturalWidth, H = img.naturalHeight;
    if (Math.min(W, H) < 480) { URL.revokeObjectURL(url); throw new Error(`Фото слишком маленькое: ${W}×${H}. Нужно хотя бы 480 точек по короткой стороне`); }
    const cv = document.createElement('canvas'), g = cv.getContext('2d');
    let side = 1280, q = 0.82, out = '';
    for (let i = 0; i < 12; i++) {
      const s = Math.min(1, side / Math.max(W, H));
      cv.width = Math.round(W * s); cv.height = Math.round(H * s);
      g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, cv.width, cv.height);   // прозрачный PNG в JPEG — на белом
      g.drawImage(img, 0, 0, cv.width, cv.height);
      out = cv.toDataURL('image/jpeg', q);
      if (out.length <= LIMIT) break;
      if (q > 0.6) q -= 0.1; else side = Math.round(side * 0.8);
    }
    URL.revokeObjectURL(url);
    return { mime: jpg ? 'image/jpeg' : 'image/png', dataUrl: out, pdf: false };
  }

  async function upload(kind, file, zone) {
    const err = $('[data-drop-err]', zone);
    err.hidden = true;
    ui.uploading = kind; paintDrop(zone, kind, null, true);
    let p;
    try { p = await processFile(file); }
    catch (e) { ui.uploading = null; paintDrop(zone, kind); showDropErr(zone, e.message); return; }
    const fd = new FormData();
    fd.append('kind', kind); fd.append('docType', docType()); fd.append('file', file, file.name || kind.toLowerCase() + '.jpg');
    fd.append('mime', p.mime); if (p.dataUrl) fd.append('dataUrl', p.dataUrl);
    const r = await API.post('/api/kyc/documents', fd);
    ui.uploading = null;
    if (!r.ok) { paintDrop(zone, kind); showDropErr(zone, r.error.message); return; }
    K = r.data; ui.fresh = kind;
    paintDrop(zone, kind);
    renderProof(); renderSteps();
    ui.fresh = null;
    const nx = $('[data-next]'); nx && nx.focus({ preventScroll: true });
  }
  function showDropErr(zone, msg) {
    const err = $('[data-drop-err]', zone); err.textContent = msg; err.hidden = false;
    if (!reduced()) zone.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }], { duration: 260 });
  }

  /* ---------- шаги-панели в полосе ---------- */
  const done = (n) => {
    const t = docType();
    if (n === 1) return !!t;
    if (n === 2) return validForm(true);
    if (n === 3) return !!t && DOCS[t].sides.every((s) => docOf(s));
    if (n === 4) return !!docOf('SELFIE');
    return false;
  };
  const reach = (n) => { for (let i = 1; i < n; i++) if (!done(i)) return false; return true; };
  const ST_LABEL = { PENDING: 'На проверке', VERIFIED: 'Проверен', REJECTED: 'Отклонено', RESUBMIT: 'Переснять' };
  function renderSteps(statusView) {
    $('#kyc-h').textContent = statusView && K && K.status === 'VERIFIED' ? 'Личность подтверждена, вывод USDT открыт' : 'Подтверди личность, чтобы выводить USDT';
    stepsEl.innerHTML = STEPS.map((t, i) => {
      if (statusView && i === 4 && K && ST_LABEL[K.status]) t = ST_LABEL[K.status];
      const n = i + 1, st = statusView ? 'done' : n === ui.step ? 'now' : done(n) && reach(n) ? 'done' : 'todo';
      const can = !statusView && n !== ui.step && reach(n);
      const inner = `<b class="ks-n">${st === 'done' ? I('check') : n}</b><span class="ks-t">${t}</span>`;
      return `<li class="ks ks--${st}"${st === 'now' ? ' aria-current="step"' : ''}>${can ? `<button type="button" data-go="${n}">${inner}<span class="sr">, перейти к шагу</span></button>` : `<span class="ks-in">${inner}</span>`}</li>`;
    }).join('');
  }

  /* ---------- лист оттисков справа ---------- */
  function renderProof(opts = {}) {
    const t = docType();
    const kinds = needKinds(t);
    const retake = opts.retake || [];
    const f = ui.form;
    const rows = [['Документ', t ? DOCS[t].name : ''], ['ФИО', (K && K.fullName) || f.fullName], ['Дата рождения', K && K.birthDate ? dmy(K.birthDate) : f.birth], ['Страна', (K && K.country) || f.country], ['Связь', (K && K.contact) || f.contact]].filter(([, v]) => v);
    proof.innerHTML = `<h2 class="proof-h">Твоя заявка</h2>
      <div class="proof-grid">${kinds.map((k) => print(k, docOf(k), { retake: retake.includes(k) })).join('')}</div>
      ${rows.length ? `<dl class="proof-dl">${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>` : ''}
      ${opts.stamp ? `<div class="proof-stamp proof-stamp--${opts.stamp[0]}" data-pstamp aria-hidden="true"><b>${opts.stamp[1]}</b><span>${opts.stamp[2] || ''}</span></div>` : ''}`;
    if (ui.fresh) { const fig = $(`.print[data-kind="${ui.fresh}"] .print-img`, proof); fig && develop(fig); }
  }

  /* ---------- шаг: заголовок и навигация ---------- */
  const head = (n, title, sub) => `<div class="stp-h"><span class="stp-n" aria-hidden="true">${n}</span><div><p class="stp-k">Шаг ${n} из 5</p><h2 class="stp-title" tabindex="-1" data-focus>${title}</h2>${sub ? `<p class="stp-sub">${sub}</p>` : ''}</div></div>`;
  const nav = (back, nextLabel = 'Дальше') => `<div class="stp-nav">${back ? `<button type="button" class="kbtn kbtn--ghost" data-back>${I('chevron-left')}<span>Назад</span></button>` : '<span></span>'}<button type="${nextLabel === 'submit' ? 'submit' : 'button'}" class="kbtn" data-next><span>${nextLabel === 'submit' ? 'Отправить на проверку' : nextLabel}</span>${I('chevron-right')}</button></div>`;
  const banner = () => (K && K.prevReason && K.status === 'DRAFT' ? `<div class="kyc-note"><b>Проверяющий написал</b><p>${esc(K.prevReason)}</p></div>` : '');

  function renderStep(focus) {
    body.classList.toggle('is-wide', ui.step === 5);
    let html = '';
    if (ui.step === 1) {
      const t = docType();
      html = `${head(1, 'Какой документ покажешь', 'Подойдёт любой действующий документ с фото.')}
        <fieldset class="docs"><legend class="sr">Документ</legend>
          ${Object.entries(DOCS).map(([k, d]) => `<label class="doc${t === k ? ' is-on' : ''}"><input type="radio" name="doc" value="${k}"${t === k ? ' checked' : ''}><span class="doc-art">${docArt(k, 'ID_FRONT')}</span><b>${d.name}</b><span class="doc-sub">${d.sub}</span></label>`).join('')}
        </fieldset>
        <p class="stp-err" data-err hidden role="alert"></p>
        ${nav(false)}`;
    } else if (ui.step === 3 || ui.step === 4) {
      const kind = ui.step === 4 ? 'SELFIE' : ui.side, t = docType();
      const n = DOCS[t].sides.length, idx = DOCS[t].sides.indexOf(kind);
      const title = ui.step === 4 ? 'Селфи с документом' : kindName(kind, t);
      const sub = ui.step === 4 ? 'Держи документ рядом с лицом, фото на документе должно быть видно.'
        : t === 'PASSPORT' ? 'Разверни паспорт на странице с фото. В кадре обе страницы целиком.'
        : kind === 'ID_FRONT' ? `Сторона с фото. ${n > 1 ? 'Потом снимем оборот.' : ''}` : 'Сторона без фото, с кодом или таблицей.';
      html = `${head(ui.step, title, sub)}
        ${ui.step === 3 && n > 1 ? `<p class="side-k">${DOCS[t].name}: сторона ${idx + 1} из ${n}</p>` : ''}
        ${banner()}
        <div class="drop" data-drop data-kind="${kind}"></div>
        ${tips(ui.step === 4 ? ['sOk', 'sCover', 'sDark'] : ['ok', 'crop', 'glare', 'blur'])}
        ${nav(true)}`;
    } else if (ui.step === 2) {
      const f = ui.form, e = ui.errs;
      html = `${head(2, 'Данные как в документе', 'Проверяющий сверит их с фото документа. Ошибка в букве — повод вернуть заявку.')}
        <form class="kform" data-kform novalidate>
          <div class="kfld${e.fullName ? ' is-err' : ''}"><label for="k-name">Фамилия, имя и отчество</label>
            <input id="k-name" name="fullName" autocomplete="name" value="${esc(f.fullName)}" aria-describedby="k-name-h"${e.fullName ? ' aria-invalid="true"' : ''}>
            <p class="kfld-h${e.fullName ? ' err' : ''}" id="k-name-h">${esc(e.fullName || HINT.fullName)}</p></div>
          <div class="kfld-row">
            <div class="kfld${e.birth ? ' is-err' : ''}"><label for="k-birth">Дата рождения</label>
              <input id="k-birth" name="birth" inputmode="numeric" autocomplete="bday" placeholder="ДД.ММ.ГГГГ" maxlength="10" value="${esc(f.birth)}" aria-describedby="k-birth-h"${e.birth ? ' aria-invalid="true"' : ''}>
              <p class="kfld-h${e.birth ? ' err' : ''}" id="k-birth-h">${esc(e.birth || HINT.birth)}</p></div>
            <div class="kfld${e.country ? ' is-err' : ''}"><label for="k-country">Страна документа</label>
              <span class="ksel"><select id="k-country" name="country" autocomplete="country-name" aria-describedby="k-country-h"${e.country ? ' aria-invalid="true"' : ''}><option value="">Выбери</option>${COUNTRIES.map((c) => `<option${c === f.country ? ' selected' : ''}>${c}</option>`).join('')}</select>${I('chevron-right')}</span>
              <p class="kfld-h${e.country ? ' err' : ''}" id="k-country-h">${esc(e.country || HINT.country)}</p></div>
          </div>
          <div class="kfld${e.contact ? ' is-err' : ''}"><label for="k-contact">Telegram или телефон для связи</label>
            <input id="k-contact" name="contact" autocomplete="tel" value="${esc(f.contact)}" aria-describedby="k-contact-h"${e.contact ? ' aria-invalid="true"' : ''}>
            <p class="kfld-h${e.contact ? ' err' : ''}" id="k-contact-h">${esc(e.contact || HINT.contact)}</p></div>
          ${nav(true)}
        </form>`;
    } else {
      const t = docType(), kinds = needKinds(t), f = ui.form;
      html = `${head(5, 'Проверь и отправь', 'Всё читается и данные совпадают с документом — отправляй.')}
        ${banner()}
        <form class="review" data-review novalidate>
          <div class="review-prints">${kinds.map((k) => print(k, docOf(k), { action: `<button type="button" class="klink" data-redo="${k}">Переснять</button>` })).join('')}</div>
          <dl class="review-dl">
            <div><dt>Документ</dt><dd>${DOCS[t].name}</dd><dd><button type="button" class="klink" data-go="1">Изменить</button></dd></div>
            <div><dt>ФИО</dt><dd>${esc(f.fullName)}</dd><dd><button type="button" class="klink" data-go="2">Изменить</button></dd></div>
            <div><dt>Дата рождения</dt><dd>${esc(f.birth)}</dd><dd><button type="button" class="klink" data-go="2">Изменить</button></dd></div>
            <div><dt>Страна</dt><dd>${esc(f.country)}</dd><dd><button type="button" class="klink" data-go="2">Изменить</button></dd></div>
            <div><dt>Связь</dt><dd>${esc(f.contact)}</dd><dd><button type="button" class="klink" data-go="2">Изменить</button></dd></div>
          </dl>
          <p class="review-legal">Отправляя заявку, ты соглашаешься на обработку персональных данных для проверки. Файлы видит только проверяющий.</p>
          <p class="stp-err" data-err hidden role="alert"></p>
          ${nav(true, 'submit')}
        </form>`;
    }
    main.innerHTML = `<div class="stp" data-stp>${html}</div>`;
    if (ui.step === 3 || ui.step === 4) { const z = $('[data-drop]', main); paintDrop(z, z.dataset.kind); }
    renderSteps(); renderProof();
    ui.fresh = null;
    if (focus) {
      const h = $('[data-focus]', main); h && h.focus({ preventScroll: true });
      const top = main.getBoundingClientRect().top;
      if (top < 64 || top > innerHeight * 0.6) main.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' });
    }
  }

  /* зона загрузки: пусто / проявка / готово */
  function paintDrop(zone, kind, _x, busy) {
    const doc = docOf(kind), t = docType();
    const camAccept = 'image/*', pickAccept = '.jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf';
    const cap = kind === 'SELFIE' ? 'user' : 'environment';
    const err = $('[data-drop-err]', zone), errTxt = err && !err.hidden ? err.textContent : '';
    if (busy) {
      zone.className = 'drop is-busy';
      zone.innerHTML = `<div class="drop-busy"><span class="busy" aria-hidden="true"><i></i><i></i><i></i></span><span>Готовим фото</span></div><p class="drop-err" data-drop-err hidden role="alert"></p>`;
      return;
    }
    zone.className = 'drop' + (doc ? ' has-file' : '');
    zone.innerHTML = doc
      ? `<div class="drop-file">${print(kind, doc)}<div class="drop-acts"><p class="drop-ok">${I('check')}<span>Загружено. Проверь, что всё читается</span></p>
          <button type="button" class="kbtn kbtn--ghost" data-pick>${I('rotate-ccw')}<span>Заменить файл</span></button>
          ${touch ? `<button type="button" class="kbtn kbtn--ghost" data-cam>${I('rotate-ccw')}<span>Переснять</span></button>` : ''}</div></div>
          <input type="file" data-in-pick accept="${pickAccept}" hidden><input type="file" data-in-cam accept="${camAccept}" capture="${cap}" hidden>
          <p class="drop-err" data-drop-err hidden role="alert"></p>`
      : `<div class="drop-empty"><span class="drop-art">${docArt(t, kind)}<i class="vf" aria-hidden="true"></i></span>
          <div class="drop-txt"><p class="drop-h">${touch ? 'Сними на камеру или выбери файл' : 'Перетащи фото сюда'}</p>
          <div class="drop-btns">${touch ? `<button type="button" class="kbtn" data-cam>${kind === 'SELFIE' ? 'Снять селфи' : 'Снять на камеру'}</button>` : ''}
          <button type="button" class="kbtn${touch ? ' kbtn--ghost' : ''}" data-pick>Выбрать файл</button></div>
          <p class="drop-f">JPG, PNG или PDF, до 10 МБ</p></div></div>
          <input type="file" data-in-pick accept="${pickAccept}" hidden><input type="file" data-in-cam accept="${camAccept}" capture="${cap}" hidden>
          <p class="drop-err" data-drop-err hidden role="alert"></p>`;
    if (errTxt) showDropErr(zone, errTxt);
    if (doc && ui.fresh === kind) { const b = $('.print-img', zone); b && develop(b); }
  }

  /* ---------- данные: проверка ---------- */
  function parseBirth(s) {
    const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(s || ''); if (!m) return null;
    const d = new Date(+m[3], +m[2] - 1, +m[1]);
    if (d.getFullYear() !== +m[3] || d.getMonth() !== +m[2] - 1 || d.getDate() !== +m[1]) return null;
    return d;
  }
  const ageOf = (d) => { const n = new Date(); let a = n.getFullYear() - d.getFullYear(); const m = n.getMonth() - d.getMonth(); if (m < 0 || (m === 0 && n.getDate() < d.getDate())) a--; return a; };
  function validForm(quiet) {
    const f = ui.form, e = {};
    const name = f.fullName.trim().replace(/\s+/g, ' ');
    if (!name) e.fullName = 'Укажи фамилию и имя';
    else if (name.split(' ').length < 2) e.fullName = 'Нужны хотя бы фамилия и имя';
    else if (!/^[A-Za-zА-Яа-яЁё' -]+$/.test(name)) e.fullName = 'Только буквы, пробел, дефис и апостроф';
    const d = parseBirth(f.birth);
    if (!f.birth) e.birth = 'Укажи дату рождения';
    else if (!d) e.birth = 'Дата в формате ДД.ММ.ГГГГ, например 07.03.1999';
    else if (d > new Date() || d.getFullYear() < 1900) e.birth = 'Проверь год рождения';
    else if (ageOf(d) < 18) e.birth = 'Верификация доступна с 18 лет';
    if (!f.country) e.country = 'Выбери страну';
    const c = (f.contact || '').trim();
    if (!c) e.contact = 'Оставь Telegram или телефон';
    else if (!/^@?[A-Za-z0-9_]{5,32}$/.test(c) && !/^\+?[\d\s()-]{10,18}$/.test(c)) e.contact = 'Ник в Telegram вида @nick или номер телефона с кодом страны';
    if (!quiet) ui.errs = e;
    return !Object.keys(e).length;
  }
  const isoBirth = (s) => { const d = parseBirth(s); return d ? `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}` : ''; };

  /* ---------- переходы ---------- */
  function go(n, side) {
    if (n > 1 && !reach(n)) { for (let i = 1; i < n; i++) if (!done(i)) { n = i; break; } }
    ui.step = n;
    if (n === 3) ui.side = side || DOCS[docType()].sides.find((s) => !docOf(s)) || DOCS[docType()].sides[0];
    renderStep(true);
  }
  function next() {
    const err = $('[data-err]', main);
    if (ui.step === 1) {
      if (!docType()) { err.textContent = 'Выбери документ'; err.hidden = false; return; }
      return go(2);
    }
    if (ui.step === 2) {
      readForm();
      if (!validForm()) { renderStep(); const bad = $('[aria-invalid="true"]', main); bad && bad.focus(); return; }
      ui.errs = {}; return go(3);
    }
    if (ui.step === 3) {
      if (!docOf(ui.side)) return showDropErr($('[data-drop]', main), 'Сначала загрузи фото');
      const sides = DOCS[docType()].sides, i = sides.indexOf(ui.side);
      if (i < sides.length - 1) return go(3, sides[i + 1]);
      return go(4);
    }
    if (ui.step === 4) { if (!docOf('SELFIE')) return showDropErr($('[data-drop]', main), 'Сначала загрузи селфи с документом'); return go(5); }
  }
  function back() {
    if (ui.step === 2) { readForm(); return go(1); }
    if (ui.step === 3) { const sides = DOCS[docType()].sides, i = sides.indexOf(ui.side); if (i > 0) return go(3, sides[i - 1]); return go(2); }
    if (ui.step === 4) return go(3, DOCS[docType()].sides[DOCS[docType()].sides.length - 1]);
    if (ui.step === 5) return go(4);
  }
  function readForm() {
    const fm = $('[data-kform]', main); if (!fm) return;
    ui.form.fullName = fm.elements.fullName.value; ui.form.birth = fm.elements.birth.value; ui.form.country = fm.elements.country.value; ui.form.contact = fm.elements.contact.value; saveForm();
  }
  async function submit() {
    const btn = $('[data-next]', main), err = $('[data-err]', main);
    if (btn.getAttribute('aria-busy')) return;
    err.hidden = true;
    btn.setAttribute('aria-busy', 'true'); btn.disabled = true;
    btn.innerHTML = '<span>Отправляем</span><span class="busy" aria-hidden="true"><i></i><i></i><i></i></span>';
    const r = await API.post('/api/kyc/submit', { fullName: ui.form.fullName.trim().replace(/\s+/g, ' '), birthDate: isoBirth(ui.form.birth), country: ui.form.country, contact: ui.form.contact.trim() });
    if (!r.ok) {
      btn.removeAttribute('aria-busy'); btn.disabled = false; btn.innerHTML = `<span>Отправить на проверку</span>${I('chevron-right')}`;
      err.textContent = r.error.message; err.hidden = false; return;
    }
    K = r.data;
    try { sessionStorage.removeItem(FORM); } catch (e) { /* нет памяти */ }
    renderStatus(true);
  }

  /* ---------- статус заявки ---------- */
  /* какие файлы переснять: из поля retake (если админка его пишет) или по тексту причины */
  function retakeKinds() {
    if (!K) return [];
    if (Array.isArray(K.retake) && K.retake.length) return K.retake;
    const r = (K.reason || '').toLowerCase(), out = [];
    if (/селфи|лиц[оа]\b|лицо/.test(r)) out.push('SELFIE');
    if (/оборот|обратн/.test(r)) out.push('ID_BACK');
    if (/лицев|разворот|номер|документ(?!ом)|паспорт|карт|прав|просроч|нечётк|нечетк/.test(r) && !/данные в заявке/.test(r)) out.push('ID_FRONT');
    const kinds = needKinds(K.docType);
    const res = out.filter((k) => kinds.includes(k));
    return res.length ? res : /данн|фио|дат/.test(r) ? [] : kinds;
  }
  const dataIssue = () => K && /данн|фио|дат|не совпада/i.test(K.reason || '');

  function renderStatus(anim) {
    body.classList.remove('is-wide');
    renderSteps(true);
    const st = K.status, when = K.submittedAt ? `${dmy(K.submittedAt)}, ${hm(K.submittedAt)}` : '';
    let html = '', stamp = null, retake = [];
    if (st === 'PENDING') {
      stamp = ['wait', 'На проверке', dmy(K.submittedAt)];
      html = `<div class="kst kst--wait">
        <p class="kst-k">Заявка отправлена ${when}</p>
        <h2 class="kst-h" tabindex="-1" data-focus>На проверке</h2>
        <p class="kst-eta">Ответ ${REVIEW_ETA}. Статус обновится на этой странице сам.</p>
        <ol class="kst-next">
          <li><b>1</b><span>Проверяющий сверит фото с данными</span></li>
          <li><b>2</b><span>Всё сходится — откроется вывод USDT</span></li>
          <li><b>3</b><span>Что-то не так — напишем причину и что переснять</span></li>
        </ol>
        <div class="kst-acts"><a class="kbtn" href="index.html"><span>К матчам</span></a><a class="kbtn kbtn--ghost" href="wallet.html"><span>Кошелёк</span></a></div>
      </div>`;
    } else if (st === 'VERIFIED') {
      stamp = ['ok', 'Проверен', dmy(K.reviewedAt || K.submittedAt)];
      html = `<div class="kst kst--ok">
        <p class="kst-k">${K.reviewedAt ? 'Проверено ' + dmy(K.reviewedAt) : 'Верификация пройдена'}</p>
        <h2 class="kst-h" tabindex="-1" data-focus>Ты проверен</h2>
        <p class="kst-eta">Документы больше не понадобятся.</p>
        <ul class="kst-open"><li>${I('check')}<span>Вывод USDT на свой кошелёк</span></li><li>${I('check')}<span>Лимиты вывода по уровню ${K.level || 2}</span></li></ul>
        <div class="kst-acts"><a class="kbtn" href="wallet.html"><span>Открыть кошелёк</span>${I('chevron-right')}</a><a class="kbtn kbtn--ghost" href="index.html"><span>К матчам</span></a></div>
      </div>`;
    } else if (st === 'REJECTED' || st === 'RESUBMIT') {
      retake = retakeKinds();
      const t = K.docType, names = retake.map((k) => kindName(k, t).toLowerCase());
      const data = dataIssue();
      const what = [...names, ...(data ? ['данные заявки'] : [])];
      const first = retake[0];
      const label = st === 'RESUBMIT' && retake.length === 1 ? `Переснять ${kindName(first, t).toLowerCase()}` : st === 'RESUBMIT' ? 'Переснять фото' : 'Подать заново';
      html = `<div class="kst kst--no">
        <p class="kst-k">${K.reviewedAt ? 'Проверено ' + dmy(K.reviewedAt) : 'Заявка проверена'}</p>
        <h2 class="kst-h" tabindex="-1" data-focus>${st === 'REJECTED' ? 'Заявка отклонена' : 'Нужно переснять'}</h2>
        <div class="kyc-note kyc-note--big"><b>Причина от проверяющего</b><p>${esc(K.reason || 'Причина не указана. Напиши в поддержку.')}</p></div>
        ${what.length ? `<p class="kst-eta">${st === 'REJECTED' ? `Исправь и подай заявку заново: ${what.join(', ')}.` : `Переснять: ${what.join(', ')}. Остальное уже принято.`}</p>` : ''}
        <div class="kst-acts"><button type="button" class="kbtn" data-again><span>${label}</span>${I('chevron-right')}</button><a class="kbtn kbtn--ghost" href="#"><span>Поддержка в Telegram</span></a></div>
      </div>`;
    }
    main.innerHTML = html;
    renderProof({ stamp, retake });
    if (anim) {
      const h = $('[data-focus]', main); h && h.focus({ preventScroll: true });
      const top = main.getBoundingClientRect().top;
      if (top < 64 || top > innerHeight * 0.6) main.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' });
      const ps = $('[data-pstamp]', proof);
      if (ps && !reduced()) {
        ps.animate([{ transform: 'rotate(-4deg) scale(2.2)', opacity: 0 }, { transform: 'rotate(-10deg) scale(.95)', opacity: 1, offset: 0.65 }, { transform: 'rotate(-9deg) scale(1)', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.5,0,.75,0)' });
        setTimeout(() => proof.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(4px)' }, { transform: 'translateY(0)' }], { duration: 200, easing: 'ease-out' }), 270);
      }
    }
  }

  async function again() {
    const btn = $('[data-again]', main); btn.disabled = true; btn.setAttribute('aria-busy', 'true');
    const kinds = retakeKinds(), data = dataIssue();
    if (K.fullName) Object.assign(ui.form, { fullName: K.fullName, birth: dmy(K.birthDate + 'T00:00:00'), country: K.country || '', contact: K.contact || '' }), saveForm();
    for (const k of kinds) { const d = docOf(k); if (d) { const r = await API.del('/api/kyc/documents/' + encodeURIComponent(d.id)); if (r.ok) K = r.data; } }
    if (!kinds.length) { const r = await API.get('/api/kyc'); if (r.ok) K = r.data; if (K.status !== 'DRAFT') { K.prevReason = K.reason; K.status = 'DRAFT'; } }
    ui.docType = K.docType;
    const first = kinds[0];
    if (first === 'SELFIE') go(4); else if (first) go(3, first); else go(data ? 2 : 1);
  }

  /* ---------- события ---------- */
  main.addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('[data-next]') && ui.step !== 5) return next();
    if (t.closest('[data-back]')) return back();
    const g = t.closest('[data-go]'); if (g) { if (ui.step === 2) readForm(); return go(+g.dataset.go); }
    const redo = t.closest('[data-redo]'); if (redo) { const k = redo.dataset.redo; return k === 'SELFIE' ? go(4) : go(3, k); }
    if (t.closest('[data-again]')) return again();
    const zone = t.closest('[data-drop]');
    if (zone && t.closest('[data-pick]')) return $('[data-in-pick]', zone).click();
    if (zone && t.closest('[data-cam]')) return $('[data-in-cam]', zone).click();
  });
  stepsEl.addEventListener('click', (e) => { const g = e.target.closest('[data-go]'); if (g) { if (ui.step === 2) readForm(); go(+g.dataset.go); } });
  main.addEventListener('change', (e) => {
    const t = e.target;
    if (t.name === 'doc') {
      ui.docType = t.value;
      try { sessionStorage.setItem('tilt:kyc-doc', t.value); } catch (er) { /* нет памяти */ }
      $$('.doc', main).forEach((l) => l.classList.toggle('is-on', l.contains(t)));
      const err = $('[data-err]', main); err.hidden = true;
      renderSteps(); renderProof();
      return;
    }
    if (t.matches('[data-in-pick], [data-in-cam]') && t.files && t.files[0]) { const zone = t.closest('[data-drop]'); upload(zone.dataset.kind, t.files[0], zone); t.value = ''; }
    if (t.name === 'country') { readForm(); clearErr(t); }
  });
  main.addEventListener('submit', (e) => { e.preventDefault(); if (e.target.matches('[data-review]')) submit(); else next(); });
  /* дата: точки ставятся сами */
  main.addEventListener('input', (e) => {
    const t = e.target;
    if (t.name === 'birth') {
      const d = t.value.replace(/\D/g, '').slice(0, 8);
      const v = d.length > 4 ? `${d.slice(0, 2)}.${d.slice(2, 4)}.${d.slice(4)}` : d.length > 2 ? `${d.slice(0, 2)}.${d.slice(2)}` : d;
      if (v !== t.value && (e.inputType || '').startsWith('insert')) t.value = v;
    }
    if (t.closest('[data-kform]')) { readForm(); if (t.getAttribute('aria-invalid')) clearErr(t); }
  });
  const HINT = { fullName: 'Например: Кузнецов Олег Андреевич. Отчества нет — пропусти', birth: 'Верификация с 18 лет', country: 'Кто выдал документ', contact: 'Напишем сюда, если с заявкой что-то не так' };
  /* поле исправили — ошибка уходит сразу, подсказка возвращается */
  function clearErr(t) {
    delete ui.errs[t.name];
    const fld = t.closest('.kfld'), h = $('.kfld-h', fld);
    t.removeAttribute('aria-invalid'); fld.classList.remove('is-err'); h.classList.remove('err');
    h.textContent = HINT[t.name];
  }
  /* перетаскивание файла на зону */
  main.addEventListener('dragover', (e) => { const z = e.target.closest('[data-drop]'); if (!z || ui.uploading) return; e.preventDefault(); z.classList.add('is-over'); });
  main.addEventListener('dragleave', (e) => { const z = e.target.closest('[data-drop]'); if (z && !z.contains(e.relatedTarget)) z.classList.remove('is-over'); });
  main.addEventListener('drop', (e) => {
    const z = e.target.closest('[data-drop]'); if (!z) return; e.preventDefault(); z.classList.remove('is-over');
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) upload(z.dataset.kind, f, z);
  });
  /* файл, брошенный мимо зоны, не открывается в браузере вместо страницы */
  addEventListener('dragover', (e) => e.preventDefault()); addEventListener('drop', (e) => e.preventDefault());

  /* решение админа из другой вкладки: статус меняется на лету */
  addEventListener('storage', (e) => {
    if (e.key === KEY) refreshFromStore(true);
    if (e.key === 'tilt:user') boot();
  });
  function refreshFromStore(anim) {
    const prev = K && K.status;
    const k = API.store.get(KEY, null);
    K = k ? { status: 'NONE', level: 0, documents: [], ...k } : { status: 'NONE', level: 0, documents: [] };
    if (['PENDING', 'VERIFIED', 'REJECTED', 'RESUBMIT'].includes(K.status)) renderStatus(anim && prev !== K.status);
    else if (prev && prev !== K.status) { ui.docType = K.docType || ui.docType; go(1); }
  }

  /* ---------- вход: без аккаунта верификации нет ---------- */
  async function boot() {
    if (!C.user()) {
      body.classList.add('is-wide');
      stepsEl.innerHTML = '';
      main.innerHTML = `<div class="kst kst--gate"><h2 class="kst-h" tabindex="-1">Сначала войди</h2><p class="kst-eta">Верификация привязана к аккаунту. Войди или зарегистрируйся, потом вернёшься сюда.</p>
        <div class="kst-acts"><a class="kbtn" href="login.html?tab=in&amp;next=kyc"><span>Войти</span>${I('chevron-right')}</a><a class="kbtn kbtn--ghost" href="login.html?next=kyc"><span>Регистрация</span></a></div></div>`;
      proof.innerHTML = '';
      return;
    }
    body.classList.remove('is-wide');
    const r = await API.get('/api/kyc');
    K = r.ok ? r.data : { status: 'NONE', level: 0, documents: [] };
    if (['PENDING', 'VERIFIED', 'REJECTED', 'RESUBMIT'].includes(K.status)) { renderStatus(false); return; }
    let saved = null; try { saved = sessionStorage.getItem('tilt:kyc-doc'); } catch (e) { /* нет памяти */ }
    ui.docType = K.docType || (DOCS[saved] ? saved : null);
    if (K.fullName && !ui.form.fullName) Object.assign(ui.form, { fullName: K.fullName, birth: dmy(K.birthDate + 'T00:00:00'), country: K.country || '', contact: K.contact || '' });
    let n = 1; while (n < 5 && done(n)) n++;
    ui.step = Math.min(n, 5);
    if (ui.step === 3) ui.side = DOCS[docType()].sides.find((s) => !docOf(s)) || 'ID_FRONT';
    renderStep(false);
  }

  /* ---------- ?debug=1: панель «решение админа» для проверки статусов ---------- */
  function debugPanel() {
    if (new URLSearchParams(location.search).get('debug') !== '1') return;
    const el = document.createElement('details'); el.className = 'kdbg'; el.open = innerWidth > 760;
    el.innerHTML = `<summary>Симулировать решение админа</summary>
      <label class="sr" for="kdbg-r">Причина</label><input id="kdbg-r" value="Переснимите селфи: лицо должно быть видно целиком">
      <div><button type="button" data-d="VERIFIED">Одобрить</button><button type="button" data-d="RESUBMIT">Переснять</button><button type="button" data-d="REJECTED">Отклонить</button><button type="button" data-d="PENDING">На проверку</button><button type="button" data-d="RESET">Сбросить</button></div>`;
    document.body.appendChild(el);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-d]'); if (!b) return;
      const d = b.dataset.d, k = API.store.get(KEY, null) || { status: 'NONE', level: 0, documents: [] };
      if (d === 'RESET') { localStorage.removeItem(KEY); try { sessionStorage.removeItem(FORM); sessionStorage.removeItem('tilt:kyc-doc'); } catch (er) { /* нет памяти */ } ui.docType = null; ui.form = { fullName: '', birth: '', country: '', contact: '' }; K = null; boot(); return; }
      const next = { ...k, status: d, reviewedAt: d === 'PENDING' ? undefined : new Date().toISOString(), level: d === 'VERIFIED' ? 2 : 0 };
      if (d === 'PENDING') next.submittedAt = next.submittedAt || new Date().toISOString();
      if (d === 'REJECTED' || d === 'RESUBMIT') next.reason = $('#kdbg-r', el).value.trim() || 'Фото документа нечёткое, не читается номер'; else delete next.reason;
      API.store.set(KEY, next);
      refreshFromStore(true);
    });
  }

  debugPanel();
  boot();
})();
