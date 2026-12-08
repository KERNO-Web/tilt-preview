/* TILT v5: mock-обработчики «Верификации» по docs/API.md (GET /api/kyc, POST/DELETE /api/kyc/documents, POST /api/kyc/submit).
   Состояние — localStorage tilt:kyc: объект Kyc + fullName, birthDate (ГГГГ-ММ-ДД), country; у документов dataUrl уменьшенного превью.
   Решение админа (admin-api.js или панель ?debug=1 на kyc.html) пишется в тот же ключ, экран ловит событие storage.
   В mock тело POST /documents — FormData с полями kind, docType, file и dataUrl (превью уже уменьшено на клиенте). */
(function () {
  'use strict';
  const api = window.TILT_API; if (!api) return;
  const K = 'tilt:kyc';
  const KINDS = ['ID_FRONT', 'ID_BACK', 'SELFIE', 'ADDRESS'], TYPES = ['PASSPORT', 'ID_CARD', 'DRIVER'];
  const MAX = 10 * 1024 * 1024, MIMES = ['image/jpeg', 'image/png', 'application/pdf'];
  const LOCKED = ['PENDING', 'VERIFIED'];

  const blank = () => ({ status: 'NONE', level: 0, documents: [] });
  const read = () => { const k = api.store.get(K, null); return k ? { ...blank(), ...k, documents: k.documents || [] } : blank(); };
  function save(k) {
    try { api.store.set(K, k); }
    catch (e) { api.fail('LIMIT', 'В браузере не хватило места под фото. Удали лишнее или попробуй другой браузер.'); }
    return k;
  }
  const needUser = () => { if (!api.store.get('tilt:user', null)) api.fail('UNAUTHORIZED', 'Сначала войди в аккаунт'); };
  /* какие стороны нужны для документа: у паспорта разворот с фото, у карты и прав две стороны */
  const need = (docType) => (docType === 'PASSPORT' ? ['ID_FRONT', 'SELFIE'] : ['ID_FRONT', 'ID_BACK', 'SELFIE']);
  /* игрок начал переснимать после решения «отклонено» / «переснять» — заявка снова черновик, причину помним для подсказки */
  function reopen(k) {
    if (['NONE', 'REJECTED', 'RESUBMIT'].includes(k.status)) {
      if (k.reason) k.prevReason = k.reason;
      if (k.status !== 'NONE') k.prevStatus = k.status;
      k.status = 'DRAFT'; delete k.reason;
    }
  }
  const field = (b, n) => (b && typeof b.get === 'function' ? b.get(n) : b && b[n]);
  const age = (iso) => { const d = new Date(iso + 'T00:00:00'), n = new Date(); let a = n.getFullYear() - d.getFullYear(); const m = n.getMonth() - d.getMonth(); if (m < 0 || (m === 0 && n.getDate() < d.getDate())) a--; return a; };

  /* GET /api/kyc может уже держать api-wallet.js (читает тот же tilt:kyc по API.md): регистрируем один раз по общему флагу */
  if (!api._kycRoutes) { api._kycRoutes = true; api.route('GET', '/api/kyc', () => { needUser(); return read(); }); }

  api.route('POST', '/api/kyc/documents', ({ body }) => {
    needUser();
    const k = read();
    if (LOCKED.includes(k.status)) api.fail('CONFLICT', k.status === 'VERIFIED' ? 'Верификация уже пройдена' : 'Заявка на проверке, менять файлы нельзя');
    const kind = field(body, 'kind'), docType = field(body, 'docType'), file = field(body, 'file');
    if (!KINDS.includes(kind)) api.fail('VALIDATION', 'Неизвестный вид файла', 'kind');
    if (!TYPES.includes(docType)) api.fail('VALIDATION', 'Выбери документ', 'docType');
    if (!file) api.fail('VALIDATION', 'Нет файла', 'file');
    if (file.size > MAX) api.fail('VALIDATION', 'Файл больше 10 МБ', 'file');
    const mime = field(body, 'mime') || file.type;
    if (!MIMES.includes(mime)) api.fail('VALIDATION', 'Нужен JPG, PNG или PDF', 'file');
    // сменился документ — старые стороны другого документа не годятся
    if (k.docType && k.docType !== docType) k.documents = k.documents.filter((d) => d.kind === 'SELFIE');
    k.docType = docType;
    k.documents = k.documents.filter((d) => d.kind !== kind);
    k.documents.push({ id: api.uuid(), kind, name: file.name || kind.toLowerCase() + '.jpg', size: file.size, mime, uploadedAt: new Date().toISOString(), dataUrl: field(body, 'dataUrl') || null, pdf: mime === 'application/pdf' });
    reopen(k);
    // переснял файл, который просил админ — убираем его из списка
    if (Array.isArray(k.retake)) k.retake = k.retake.filter((x) => x !== kind);
    return save(k);
  });

  api.route('DELETE', '/api/kyc/documents/:id', ({ params }) => {
    needUser();
    const k = read();
    if (LOCKED.includes(k.status)) api.fail('CONFLICT', 'Заявка на проверке, менять файлы нельзя');
    const before = k.documents.length;
    k.documents = k.documents.filter((d) => d.id !== params.id);
    if (before === k.documents.length) api.fail('NOT_FOUND', 'Файл уже удалён');
    reopen(k);
    return save(k);
  });

  api.route('POST', '/api/kyc/submit', ({ body }) => {
    needUser();
    const k = read(), b = body || {};
    if (LOCKED.includes(k.status)) api.fail('CONFLICT', k.status === 'VERIFIED' ? 'Верификация уже пройдена' : 'Заявка уже на проверке');
    if (!k.docType) api.fail('VALIDATION', 'Выбери документ', 'docType');
    const miss = need(k.docType).filter((kind) => !k.documents.some((d) => d.kind === kind));
    if (miss.length) api.fail('VALIDATION', 'Не хватает фото: ' + miss.map((m) => ({ ID_FRONT: 'лицевая сторона', ID_BACK: 'оборот', SELFIE: 'селфи с документом' }[m])).join(', '), 'documents');
    const fullName = String(b.fullName || '').trim().replace(/\s+/g, ' '), birthDate = String(b.birthDate || ''), country = String(b.country || '').trim();
    if (fullName.split(' ').length < 2) api.fail('VALIDATION', 'Укажи фамилию и имя как в документе', 'fullName');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || isNaN(new Date(birthDate))) api.fail('VALIDATION', 'Дата рождения в формате ДД.ММ.ГГГГ', 'birthDate');
    if (age(birthDate) < 18) api.fail('VALIDATION', 'Верификация доступна с 18 лет', 'birthDate');
    if (!country) api.fail('VALIDATION', 'Выбери страну', 'country');
    // в заявку идут только нужные файлы выбранного документа
    k.documents = k.documents.filter((d) => need(k.docType).includes(d.kind));
    Object.assign(k, { fullName, birthDate, country, contact: String(b.contact || '').trim(), status: 'PENDING', level: 0, submittedAt: new Date().toISOString() });
    delete k.reason; delete k.reviewedAt; delete k.retake; delete k.prevReason; delete k.prevStatus;
    return save(k);
  });
})();
