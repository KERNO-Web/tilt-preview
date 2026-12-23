/* TILT v5: админка — «Игроки» (список и карточка, корректировка баланса), «Верификация» (очередь, просмотр документов, A / R / →), «Платежи». */
(function () {
  'use strict';
  const A = window.ADM, api = window.TILT_API;
  const { $, $$, esc, I, call, qs, toast, fail, busy, dialog, fieldErr, clearErrs, fld, loading, errorBox, empty, done, amt, M, num, signed, bigNum, when, ago, waited, dateLong, plural, chip, ST, NB } = A;
  const DOC = { ID_FRONT: 'Лицевая сторона', ID_BACK: 'Оборот', SELFIE: 'Селфи с документом', ADDRESS: 'Адрес' };
  const DOCT = { PASSPORT: 'Паспорт', ID_CARD: 'ID-карта', DRIVER: 'Водительское' };
  /* в чек-листе галочки — тоже input, но буквы там не печатаются: A и R должны работать сразу после отметки */
  const typing = (e) => { const t = e.target; if (!t) return false; if (t.tagName === 'INPUT') return !/^(checkbox|radio|button|submit|range)$/.test(t.type); return t.isContentEditable || /^(TEXTAREA|SELECT)$/.test(t.tagName); };
  const balOf = (u, cur) => (u.balances.find((b) => b.currency === cur) || { amount: '0' }).amount;
  const tabs = (key, label, list, cur) => `<div class="stabs" role="tablist" aria-label="${label}">${list.map(([k, t, n, hot]) => `<button type="button" role="tab" id="tab-${k}" aria-controls="tp-${key}" aria-selected="${k === cur}" tabindex="${k === cur ? 0 : -1}" data-tab="${k}">${t}${n != null ? ` <span class="n${hot && n ? ' hot' : ''}">${n}</span>` : ''}</button>`).join('')}</div>`;
  /** стрелки влево/вправо по вкладкам */
  function tabKeys(root, onPick) {
    root.addEventListener('keydown', (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      const t = e.target.closest('[role=tab]'); if (!t) return;
      e.preventDefault(); e.stopPropagation();
      const all = $$('[role=tab]', root), i = all.indexOf(t);
      const n = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length;
      all[n].focus(); onPick(all[n].dataset.tab);
    });
    root.addEventListener('click', (e) => { const t = e.target.closest('[role=tab]'); if (t) onPick(t.dataset.tab); });
  }

  /* ================= ИГРОКИ ================= */
  A.view('players', {
    title: 'Игроки',
    render(main, args, q) {
      if (args[0]) return player(main, args[0]);
      const f = { q: q.q || '', flag: q.flag || '', kyc: q.kyc || '' };
      main.innerHTML = A.head('Игроки', 'Счета, верификация и отметки риска') + `
        <div class="fbar" role="search">
          <div class="srch">${I('search')}<label class="sr" for="u-q">Поиск игрока</label><input class="in" id="u-q" type="search" placeholder="Логин, почта, ФИО" value="${esc(f.q)}" autocomplete="off"></div>
          <div class="seg" role="group" aria-label="Отметки">${[['', 'Все'], ['risk', 'Флаг риска'], ['blocked', 'Заблокированы']].map(([v, t]) => `<button type="button" data-fl="${v}" aria-pressed="${f.flag === v}">${t}</button>`).join('')}</div>
          <label class="sr" for="u-k">Верификация</label><select class="sel" id="u-k"><option value="">Любая верификация</option>${[['VERIFIED', 'Подтверждена'], ['PENDING', 'Ждёт проверки'], ['REJECTED', 'Отклонена'], ['RESUBMIT', 'Повтор'], ['NONE', 'Нет']].map(([v, t]) => `<option value="${v}"${f.kyc === v ? ' selected' : ''}>${t}</option>`).join('')}</select>
          <span class="fbar-r" data-total aria-live="polite"></span></div><div id="u-list"></div>`;
      const box = $('#u-list', main);
      let items = [], cursor = null, tmr;
      $('#u-q', main).addEventListener('input', (e) => { clearTimeout(tmr); tmr = setTimeout(() => { f.q = e.target.value.trim(); load(); }, 260); });
      $('#u-k', main).addEventListener('change', (e) => { f.kyc = e.target.value; load(); });
      $$('[data-fl]', main).forEach((b) => b.addEventListener('click', () => { f.flag = b.dataset.fl; $$('[data-fl]', main).forEach((x) => x.setAttribute('aria-pressed', x === b)); load(); }));
      async function load(more) {
        const t = A.tok(box); if (!more) loading(box);
        try {
          const d = await call('GET', '/api/admin/users' + qs({ ...f, cursor: more ? cursor : '', limit: 50 }));
          if (A.stale(t)) return;
          items = more ? items.concat(d.items) : d.items; cursor = d.nextCursor;
          $('[data-total]', main).textContent = `${num(d.total)} ${plural(d.total, 'игрок', 'игрока', 'игроков')}`;
          done(box);
          if (!items.length) { box.innerHTML = empty({ n: 0, title: 'Игроков не нашлось', text: f.q ? `По запросу «${esc(f.q)}» никого нет` : 'Под эти фильтры никто не подходит' }); return; }
          box.innerHTML = `<div class="tw"><table class="t"><thead><tr><th scope="col">Игрок</th><th scope="col">С нами</th><th scope="col">Верификация</th><th scope="col" class="r">DEMO</th><th scope="col" class="r">USDT</th><th scope="col" class="r">Ставок</th><th scope="col" class="r">Оборот USDT</th><th scope="col">Отметки</th><th scope="col">Был</th></tr></thead><tbody>
            ${items.map((u) => `<tr${u.blocked ? ' class="is-off"' : ''}><td><a class="lnk" href="#players/${esc(u.id)}">${esc(u.login)}</a>${u.isCurrent ? ' ' + chip('этот браузер', 'ink') : ''}<span class="sub">${esc(u.email)}</span></td>
              <td class="min">${dateLong(u.createdAt)}</td><td class="min">${ST.kyc(u.kyc.status)}</td>
              <td class="r">${amt(balOf(u, 'DEMO'), { whole: true })}</td><td class="r"><b>${amt(balOf(u, 'USDT'))}</b></td><td class="r">${u.betsCount}</td><td class="r">${amt(u.turnoverUSDT, { whole: true })}</td>
              <td class="min">${u.riskFlag ? chip(I('flag') + 'риск', 'acc') : ''} ${u.blocked ? chip(I('lock') + 'блок', 'bad') : ''}</td><td class="min mute">${ago(u.lastSeenAt)}</td></tr>`).join('')}
            </tbody></table></div>${cursor ? '<div class="more-row"><button class="b" type="button" data-more>Показать ещё</button></div>' : ''}`;
          const mb = $('[data-more]', box); if (mb) mb.addEventListener('click', (e) => busy(e.currentTarget, () => load(true)));
        } catch (e) { if (!A.stale(t)) errorBox(box, e, () => load(more)); }
      }
      load();
    },
  });

  function player(main, id) {
    main.innerHTML = `<a class="back-l" href="#players">${I('arrow-left')}Все игроки</a><div id="pl-box"></div>`;
    const box = $('#pl-box', main);
    let u = null, tab = 'bets';
    async function load() {
      const t = A.tok(); if (!u) loading(box, 'panel');
      try { u = await call('GET', '/api/admin/users/' + encodeURIComponent(id)); if (A.stale(t)) return; draw(); }
      catch (e) { if (!A.stale(t)) { if (e.code === 'NOT_FOUND') { done(box); box.innerHTML = empty({ title: 'Игрок не найден', text: `Нет игрока с id ${esc(id)}`, action: '<a class="b" href="#players">К списку игроков</a>' }); } else errorBox(box, e, load); } }
    }
    function tabBody() {
      if (tab === 'bets') return u.bets.length ? `<div class="tw"><table class="t">${A.betHead(true)}<tbody data-bets>${u.bets.map((b) => A.betRow(b, { noUser: true })).join('')}</tbody></table></div>` : empty({ sm: true, title: 'Ставок нет' });
      if (tab === 'pay') return u.payments.length ? `<div class="tw"><table class="t"><thead><tr><th scope="col">Когда</th><th scope="col">Тип</th><th scope="col" class="r">Сумма</th><th scope="col">Сеть</th><th scope="col">Статус</th><th scope="col">ID</th></tr></thead><tbody>
          ${u.payments.map((p) => `<tr><td class="min">${when(p.createdAt)}</td><td class="min">${p.type === 'deposit' ? 'Депозит' : 'Вывод'}</td><td class="r"><b>${p.type === 'deposit' ? (p.credited ? M(p.credited) : '<span class="mute">—</span>') : M(p.amount)}</b></td><td class="min">${esc(p.coin)} ${esc(p.network)}</td><td class="min">${ST.pay(p)}${p.reason ? `<span class="sub">${esc(p.reason)}</span>` : ''}</td><td class="min"><a class="lnk hash" href="#payments/${p.type === 'deposit' ? 'deposits' : 'all'}?q=${esc(p.id)}">${esc(p.id)}</a></td></tr>`).join('')}</tbody></table></div>` : empty({ sm: true, title: 'Платежей нет' });
      if (tab === 'kyc') {
        const k = u.kyc;
        if (k.status === 'NONE') return empty({ sm: true, title: 'Документы не отправлял', text: 'Без верификации игрок может ставить DEMO и пополнять, но не выводить' });
        return `<div class="box" style="max-width:860px"><div class="box-row"><span>${DOCT[k.docType] || 'Документ'}<small>отправлена ${when(k.submittedAt)}${k.reviewedAt ? `, проверена ${when(k.reviewedAt)}` : ''}</small></span>${ST.kyc(k.status)}</div>
          <dl class="kv"><dt>ФИО</dt><dd>${esc(k.fullName || '—')}</dd><dt>Дата рождения</dt><dd>${k.birthDate ? dateLong(k.birthDate) : '—'}</dd><dt>Страна</dt><dd>${esc(k.country || '—')}</dd>${k.contact ? `<dt>Связь</dt><dd>${esc(k.contact)}</dd>` : ''}${k.reason ? `<dt>Причина</dt><dd>${esc(k.reason)}</dd>` : ''}</dl>
          <div class="thumbs">${k.documents.map((d) => `<img src="${esc(d.previewUrl)}" alt="${esc(DOC[d.kind] || d.kind)}">`).join('')}</div>
          ${k.status === 'PENDING' ? `<div><a class="b b--ink" href="#kyc/${esc(u.id)}">${I('shield-check')}Открыть заявку на проверку</a></div>` : `<div><a class="lnk" href="#kyc/${esc(u.id)}?status=${k.status}">Документы крупно</a></div>`}</div>`;
      }
      const adj = u.adjustments.map((a) => ({ at: a.at, admin: a.by, action: 'user.adjust', entity: 'user', entityId: u.id, label: u.login, before: null, after: `${signed(a.amount, a.currency)}: ${a.reason}`, ip: '' }));
      const rows = [...adj, ...u.audit.filter((a) => a.action !== 'user.adjust' || !adj.length)].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
      return rows.length ? `<div class="tw"><table class="t"><thead><tr><th scope="col">Когда</th><th scope="col">Кто</th><th scope="col">Действие</th><th scope="col">Объект</th><th scope="col">Было → стало</th></tr></thead><tbody>${A.auditRows(rows, true)}</tbody></table></div>` : empty({ sm: true, title: 'Админы этого игрока не трогали' });
    }
    function draw() {
      done(box);
      const s = u.stats, net = Number(s.playerNetUSDT);
      box.innerHTML = `<div class="pl"><div>
        <section class="cp pl-head" aria-labelledby="pl-h">
          <div class="pl-who"><h1 id="pl-h" tabindex="-1" data-h>${esc(u.login)}</h1>${ST.kyc(u.kyc.status).replace('chip--ht', 'chip--acc')}${u.riskFlag ? chip(I('flag') + 'флаг риска', 'acc') : ''}${u.blocked ? chip(I('lock') + 'заблокирован', 'bad') : ''}${u.isCurrent ? chip('игрок этого браузера') : ''}</div>
          <p class="pl-meta">${esc(u.email)}, ${esc(u.id)}, с нами с ${dateLong(u.createdAt)}${u.country ? ', ' + esc(u.country) : ''}, был ${ago(u.lastSeenAt)}</p>
          <dl class="pl-bal"><div><dt>Баланс USDT</dt><dd><span class="big">${bigNum(balOf(u, 'USDT'))}</span></dd></div>
            <div><dt>Баланс DEMO</dt><dd class="mid">${amt(balOf(u, 'DEMO'), { whole: true })}</dd></div>
            <div><button class="b" type="button" data-adjust>${I('pencil')}Корректировка</button></div></dl>
        </section>
        <dl class="pl-stats"><div><dt>Ставок</dt><dd>${num(s.betsCount)}</dd></div><div><dt>Оборот USDT</dt><dd>${amt(s.turnoverUSDT, { whole: true })}</dd></div>
          <div><dt>Депозиты / выводы</dt><dd>${amt(s.depositsUSDT, { whole: true })} / ${amt(s.withdrawalsUSDT, { whole: true })}</dd></div><div><dt>Результат игрока</dt><dd>${signed(Math.round(net / 100) * 100).replace(/,00$/, '')}</dd></div></dl>
        <div class="ptabs">${tabs('pl', 'Разделы игрока', [['bets', 'Ставки', u.bets.length], ['pay', 'Платежи', u.payments.length], ['kyc', 'Верификация'], ['log', 'Журнал']], tab)}<div id="tp-pl" role="tabpanel" aria-labelledby="tab-${tab}" data-tp style="margin-top:16px">${tabBody()}</div></div>
      </div>
      <aside class="pl-side" aria-label="Управление игроком">
        <div class="box"><b>Риск и доступ</b>
          <div class="box-row"><span id="sw-risk">Флаг риска<small>выводы только вручную</small></span><span class="sw"><button type="button" role="switch" aria-checked="${u.riskFlag}" aria-labelledby="sw-risk" data-risk></button></span></div>
          <div class="box-row"><span id="sw-blk">Блок<small>нет входа, ставок и выводов</small></span><span class="sw"><button type="button" role="switch" aria-checked="${u.blocked}" aria-labelledby="sw-blk" data-block></button></span></div></div>
        ${u.links ? `<div class="box"><b>Связи и следы</b><div class="rv">${A.linksRow(u.links)}${A.wageringRow(u.wagering)}</div>
          ${u.signals && u.signals.length ? `<dl class="kv">${u.signals.map((x) => `<dt>${x.kind === 'DEVICE' ? 'Устройство' : 'IP'}</dt><dd><span class="hash">${esc(x.value)}</span>, ${x.count} ${plural(x.count, 'раз', 'раза', 'раз')}</dd>`).join('')}</dl>` : '<p>Устройств и IP пока нет: запишутся при следующем входе или ставке</p>'}</div>` : ''}
        <div class="box"><b>Заметка</b><p>Видят только админы</p>${fld('note', 'Текст заметки', `<textarea class="ta" name="note" rows="4" placeholder="Например: просил вывод на чужой адрес">${esc(u.note || '')}</textarea>`)}<div><button class="b b--ink" type="button" data-note>Сохранить заметку</button></div></div>
      </aside></div>`;
      const tp = $('[data-tp]', box);
      tabKeys($('.ptabs', box), (k) => { tab = k; $$('[role=tab]', box).forEach((x) => { x.setAttribute('aria-selected', x.dataset.tab === k); x.tabIndex = x.dataset.tab === k ? 0 : -1; }); tp.setAttribute('aria-labelledby', 'tab-' + k); tp.innerHTML = tabBody(); bindTab(); });
      const bindTab = () => { const tb = $('[data-bets]', tp); if (tb) A.bindBetRows(tb, () => u.bets, true); };
      bindTab();
      $('[data-adjust]', box).addEventListener('click', () => adjust(u, load));
      $('[data-note]', box).addEventListener('click', (e) => busy(e.currentTarget, async () => { try { await call('PATCH', '/api/admin/users/' + u.id, { note: $('[name=note]', box).value.trim() }); toast('Заметка сохранена'); } catch (err) { fail(err); } }));
      $('[data-risk]', box).addEventListener('click', async (e) => {
        const b = e.currentTarget, on = !u.riskFlag; b.disabled = true;
        try { await call('PATCH', '/api/admin/users/' + u.id, { riskFlag: on }); toast(on ? 'Флаг риска поставлен' : 'Флаг риска снят', { text: on ? 'Все выводы игрока пойдут на ручную проверку' : '' }); await load(); $('[data-risk]', box).focus(); }
        catch (err) { fail(err); b.disabled = false; }
      });
      $('[data-block]', box).addEventListener('click', async (e) => {
        const on = !u.blocked;
        if (on) {
          const ok = await dialog({ title: `Заблокировать ${esc(u.login)}?`, body: '<p>Игрок не сможет войти, ставить и выводить. Ставки, которые уже приняты, рассчитаются как обычно. Блок можно снять</p>' + fld('why', 'Почему', '<textarea class="ta" name="why" rows="2" placeholder="Например: мультиаккаунт"></textarea>', 'Попадёт в заметку'),
            actions: [{ label: 'Отмена', value: null }, { label: 'Заблокировать', kind: 'bad-fill', onClick: async (root) => {
              clearErrs(root); const why = root.querySelector('[name=why]').value.trim();
              if (why.length < 3) { fieldErr(root, 'why', 'Напиши причину'); return false; }
              try { await call('PATCH', '/api/admin/users/' + u.id, { blocked: true, note: (u.note ? u.note + '\n' : '') + 'Блок: ' + why }); return true; } catch (err) { fail(err); return false; }
            } }] });
          if (!ok) return;
          toast(`${u.login} заблокирован`);
        } else {
          try { await call('PATCH', '/api/admin/users/' + u.id, { blocked: false }); toast('Блок снят'); } catch (err) { return fail(err); }
        }
        await load(); $('[data-block]', box).focus();
      });
    }
    load();
  }

  /* ---------- корректировка баланса ---------- */
  async function adjust(u, cb) {
    const key = api.uuid();
    const st = { cur: 'USDT', dir: 1, step: 1 };
    const REASONS = ['Компенсация за сбой', 'Ошибка расчёта ставки', 'Возврат по обращению в поддержку', 'Ручной бонус'];
    const res = await dialog({
      title: `Корректировка: ${esc(u.login)}`,
      body: `<div data-form>
        <div class="am-2" style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <div class="fld"><span class="lbl" id="aj-c">Счёт</span><div class="seg" role="group" aria-labelledby="aj-c"><button type="button" data-cur="USDT" aria-pressed="true">USDT</button><button type="button" data-cur="DEMO" aria-pressed="false">DEMO</button></div></div>
          <div class="fld"><span class="lbl" id="aj-d">Что сделать</span><div class="seg" role="group" aria-labelledby="aj-d"><button type="button" data-dir="1" aria-pressed="true">${I('plus', 'ic ic--s')}Начислить</button><button type="button" data-dir="-1" aria-pressed="false">${I('minus', 'ic ic--s')}Списать</button></div></div></div>
        ${fld('amount', 'Сумма', '<div class="unit"><input class="in num" name="amount" inputmode="decimal" placeholder="50" autocomplete="off"><span data-cu>USDT</span></div>')}
        <p class="fld-h" data-prev aria-live="polite"></p>
        <div class="fld" data-f="reasonPick"><span class="lbl" id="aj-r">Причина</span><div class="rd" role="radiogroup" aria-labelledby="aj-r">${REASONS.map((r) => `<label><input type="radio" name="rp" value="${esc(r)}">${esc(r)}</label>`).join('')}<label><input type="radio" name="rp" value="">Другое</label></div><span class="fld-e" aria-live="polite"></span></div>
        ${fld('reason', 'Подробности', '<textarea class="ta" name="reason" rows="2" placeholder="Номер обращения, ставка, что случилось"></textarea>', 'Обязательно. Видно в журнале и в истории игрока')}
      </div><div data-confirm hidden></div>`,
      onOpen(root) {
        const prev = () => {
          const v = Number(String(root.querySelector('[name=amount]').value).replace(',', '.').replace(/\s/g, ''));
          const cur = Number(balOf(u, st.cur));
          $('[data-cu]', root).textContent = st.cur;
          $('[data-prev]', root).innerHTML = v > 0 ? `Баланс ${st.cur}: ${amt(cur)} → <b>${amt(cur + st.dir * Math.round(v * 100))}</b>` : `Сейчас на счёте ${amt(cur)} ${st.cur}`;
        };
        $$('[data-cur]', root).forEach((b) => b.addEventListener('click', () => { st.cur = b.dataset.cur; $$('[data-cur]', root).forEach((x) => x.setAttribute('aria-pressed', x === b)); prev(); }));
        $$('[data-dir]', root).forEach((b) => b.addEventListener('click', () => { st.dir = +b.dataset.dir; $$('[data-dir]', root).forEach((x) => x.setAttribute('aria-pressed', x === b)); prev(); }));
        root.querySelector('[name=amount]').addEventListener('input', prev);
        prev();
      },
      actions: [{ label: 'Отмена', value: null }, { label: 'Дальше', kind: 'ink', submit: true, busy: false, onClick: async (root, btn) => {
        const form = $('[data-form]', root), conf = $('[data-confirm]', root);
        const v = Number(String(root.querySelector('[name=amount]').value).replace(',', '.').replace(/\s/g, ''));
        const pickEl = root.querySelector('[name=rp]:checked'), pick = pickEl ? pickEl.value : null;
        const txt = root.querySelector('[name=reason]').value.trim();
        if (st.step === 1) {
          clearErrs(root);
          const bad = [];
          if (!(v > 0)) bad.push(['amount', 'Впиши сумму больше нуля']);
          else if (st.dir < 0 && Math.round(v * 100) > Number(balOf(u, st.cur))) bad.push(['amount', `На счёте только ${amt(balOf(u, st.cur))} ${st.cur}`]);
          if (pick == null) bad.push(['reasonPick', 'Выбери причину']);
          if (txt.length < 5) bad.push(['reason', 'Опиши подробнее: от 5 символов']);
          if (bad.length) { bad.reverse().forEach(([f, m]) => fieldErr(root, f, m)); return false; }
          const cur = Number(balOf(u, st.cur)), delta = st.dir * Math.round(v * 100);
          form.hidden = true; conf.hidden = false;
          conf.innerHTML = `<div class="warn" role="note"><b>${st.dir > 0 ? 'Начислить' : 'Списать'} ${amt(Math.round(v * 100))} ${st.cur} игроку ${esc(u.login)}?</b><span>Деньги двигаются сразу. Отменить можно только обратной корректировкой</span></div>
            <div class="sum-l"><div><span>Было</span><b>${amt(cur)} ${st.cur}</b></div><div><span>${st.dir > 0 ? 'Начисление' : 'Списание'}</span><b>${signed(delta, st.cur)}</b></div><div><span>Станет</span><b>${amt(cur + delta)} ${st.cur}</b></div><div><span>Причина</span><b>${esc((pick ? pick + ': ' : '') + txt)}</b></div></div>
            <button type="button" class="b b--ghost b--s" data-back>${I('arrow-left')}Назад к форме</button>`;
          $('[data-back]', conf).addEventListener('click', () => { st.step = 1; form.hidden = false; conf.hidden = true; btn.textContent = 'Дальше'; btn.className = 'b b--ink'; root.querySelector('[name=amount]').focus(); });
          st.step = 2;
          btn.textContent = `${st.dir > 0 ? 'Начислить' : 'Списать'} ${amt(Math.round(v * 100))} ${st.cur}`; btn.className = 'b ' + (st.dir > 0 ? 'b--acc' : 'b--bad-fill'); btn.focus();
          return false;
        }
        return busy(btn, async () => {
          try { return await call('POST', `/api/admin/users/${u.id}/adjust`, { currency: st.cur, amount: String(st.dir * Math.round(v * 100)), reason: (pick ? pick + ': ' : '') + txt, idempotencyKey: key }); }
          catch (e) { fail(e, 'Корректировка не прошла'); return false; }
        });
      } }],
    });
    if (!res) return;
    toast('Баланс изменён', { text: `${signed(res.adjustment.amount, res.adjustment.currency)}, теперь ${amt(res.balance.amount)} ${res.balance.currency}` });
    cb();
  }

  /* ================= ВЕРИФИКАЦИЯ ================= */
  const CHECKS = ['Фото чёткое, документ виден целиком', 'ФИО и дата рождения совпадают с заявкой', 'Игроку есть 18 лет', 'Лицо на селфи совпадает с фото в документе', 'Документ не просрочен, нет следов правки'];
  const REJ = ['Фото нечёткое или документ обрезан', 'Данные в заявке не совпадают с документом', 'Документ просрочен', 'Селфи не совпадает с фото в документе', 'Игроку нет 18 лет', 'Такой документ не принимаем'];
  A.view('kyc', {
    title: 'Верификация',
    render(main, args, q) {
      const status = ['PENDING', 'VERIFIED', 'REJECTED', 'RESUBMIT'].includes(q.status) ? q.status : 'PENDING';
      let list = [], counts = {}, cur = args[0] || null, app = null, checks = new Set();
      const view = { z: 1, rot: 0, x: 0, y: 0, lens: false, doc: 0 };
      main.innerHTML = A.head('Верификация', 'Документы игроков. Горячие клавиши: <kbd>A</kbd> одобрить, <kbd>R</kbd> отклонить, <kbd>→</kbd> следующая') + '<div data-tabs></div><div id="tp-kyc" role="tabpanel" aria-label="Заявки" style="margin-top:16px"></div>';
      const box = $('#tp-kyc', main), tabsBox = $('[data-tabs]', main);
      const drawTabs = () => {
        tabsBox.innerHTML = tabs('kyc', 'Статус заявок', [['PENDING', 'Ждут', counts.PENDING || 0, true], ['VERIFIED', 'Одобрены', counts.VERIFIED || 0], ['REJECTED', 'Отклонены', counts.REJECTED || 0], ['RESUBMIT', 'Запрошены заново', counts.RESUBMIT || 0]], status);
      };
      drawTabs();
      tabKeys(tabsBox, (k) => { if (k !== status) A.go('kyc?status=' + k); });
      A.refresh = () => loadList(true);
      A.onLeave(() => { A.refresh = null; });

      async function loadList(keep) {
        const t = A.tok(); if (!keep) loading(box, 'panel');
        try {
          const d = await call('GET', '/api/admin/kyc' + qs({ status }));
          if (A.stale(t)) return;
          list = d.items; counts = d.counts || {}; drawTabs(); $(`[data-tab="${status}"]`, tabsBox).tabIndex = 0;
          if (!list.length) { done(box); app = null; box.innerHTML = status === 'PENDING' ? empty({ n: 0, title: 'Очередь пуста', text: 'Новые заявки появятся здесь. Счётчик в меню обновляется раз в минуту', action: '<a class="b" href="#kyc?status=VERIFIED">Одобренные заявки</a>' }) : empty({ n: 0, title: 'Здесь пусто', text: 'Заявок с таким статусом нет' }); return; }
          if (!cur || !list.some((x) => x.userId === cur)) cur = list[0].userId;
          await open(cur, keep);
        } catch (e) { if (!A.stale(t)) errorBox(box, e, () => loadList()); }
      }
      async function open(id, keep) {
        const t = A.tok();
        cur = id; checks = new Set(); Object.assign(view, { z: 1, rot: 0, x: 0, y: 0, doc: 0 });
        history.replaceState(null, '', `#kyc/${id}${status !== 'PENDING' ? '?status=' + status : ''}`);
        if (!keep && app) { const v = $('[data-viewer]', box); if (v) v.setAttribute('aria-busy', 'true'); }
        try { app = await call('GET', '/api/admin/kyc/' + encodeURIComponent(id)); if (A.stale(t)) return; draw(); }
        catch (e) { if (!A.stale(t)) errorBox(box, e, () => open(id)); }
      }
      const next = () => { const i = list.findIndex((x) => x.userId === cur); if (list.length < 2) { toast('Это последняя заявка в очереди'); return; } open(list[(i + 1) % list.length].userId); };
      function draw() {
        done(box);
        const docs = app.documents, d = docs[view.doc] || docs[0];
        const pend = app.status === 'PENDING';
        const young = app.age != null && app.age < 18;
        box.innerHTML = `<div class="kyc">
          <nav class="kq" aria-label="Очередь заявок">${list.map((x) => `<button type="button" data-u="${esc(x.userId)}" aria-current="${x.userId === cur}"><b>${esc(x.login)}${x.isCurrent ? ' ' + chip('этот браузер', 'acc') : ''}${x.riskFlag ? ' ' + chip('риск', 'acc') : ''}</b><span>${esc(x.fullName || '—')}</span><span class="${status === 'PENDING' && Date.now() - Date.parse(x.submittedAt) > 864e5 ? 'kq-hot' : 'kq-age'}">${status === 'PENDING' ? `ждёт ${waited(x.submittedAt)}` : `проверена ${when(x.reviewedAt)}`}, ${esc(x.country || '')}</span></button>`).join('')}</nav>
          <section class="kv-doc" data-viewer aria-label="Документы ${esc(app.user.login)}">
            ${docs.length ? `<div class="doc-tabs" role="tablist" aria-label="Документы">${docs.map((x, i) => `<button type="button" role="tab" aria-selected="${i === view.doc}" tabindex="${i === view.doc ? 0 : -1}" data-doc="${i}"><img src="${esc(x.previewUrl)}" alt="">${DOC[x.kind] || x.kind}</button>`).join('')}</div>
            <div class="stage" data-stage tabindex="0" role="img" aria-label="${esc(DOC[d.kind] || d.kind)}, ${esc(app.fullName)}. Колесо мыши меняет масштаб, перетаскивание сдвигает"><img data-img src="${esc(d.previewUrl)}" alt=""><div class="lens" data-lens><div data-lens-in style="position:absolute"><img src="${esc(d.previewUrl)}" alt=""></div></div></div>
            <div class="tools" role="toolbar" aria-label="Просмотр документа">
              <button class="ib" type="button" data-z="-1" aria-label="Уменьшить" title="Уменьшить (−)">${I('zoom-out')}</button><span class="zv" data-zv aria-live="polite">100%</span><button class="ib" type="button" data-z="1" aria-label="Увеличить" title="Увеличить (+)">${I('zoom-in')}</button>
              <button class="ib" type="button" data-fit aria-label="По размеру окна" title="По размеру (0)">${I('maximize')}</button>
              <button class="ib" type="button" data-rot="-90" aria-label="Повернуть влево" title="Повернуть влево">${I('rotate-ccw')}</button><button class="ib" type="button" data-rot="90" aria-label="Повернуть вправо" title="Повернуть вправо">${I('rotate-cw')}</button>
              <button class="ib" type="button" data-lens-t aria-pressed="false" aria-label="Лупа" title="Лупа (L)">${I('search')}</button>
              <span class="sp"></span><small>${esc(d.name || '')}${d.size ? `, ${Math.round(d.size / 1024)} КБ` : ''}</small></div>` : empty({ title: 'Документов нет', text: 'Заявка пришла без файлов' })}
          </section>
          <div class="kd">
            <div class="box"><b>Заявка</b><dl class="kv">
              <dt>ФИО</dt><dd><b>${esc(app.fullName || '—')}</b></dd>
              <dt>Дата рождения</dt><dd>${app.birthDate ? dateLong(app.birthDate) : '—'}${app.age != null ? `, ${app.age} ${plural(app.age, 'год', 'года', 'лет')}` : ''}${young ? ' ' + chip('младше 18', 'bad') : ''}</dd>
              <dt>Страна</dt><dd>${esc(app.country || '—')}</dd>${app.contact ? `<dt>Связь</dt><dd>${esc(app.contact)}</dd>` : ''}<dt>Документ</dt><dd>${DOCT[app.docType] || '—'}</dd>
              <dt>Отправлена</dt><dd>${when(app.submittedAt)}</dd>${app.reviewedAt ? `<dt>Проверена</dt><dd>${when(app.reviewedAt)}</dd>` : ''}${app.reason ? `<dt>Причина</dt><dd>${esc(app.reason)}</dd>` : ''}</dl></div>
            <div class="box"><b>Игрок</b><dl class="kv"><dt>Логин</dt><dd><a class="lnk" href="#players/${esc(app.user.id)}">${esc(app.user.login)}</a>${app.user.isCurrent ? ' ' + chip('этот браузер', 'ink') : ''}</dd><dt>С нами</dt><dd>${dateLong(app.user.createdAt)}</dd><dt>Ставок</dt><dd>${app.user.betsCount}</dd><dt>Депозиты</dt><dd>${amt(app.user.depositsUSDT)} USDT</dd>${app.user.riskFlag ? `<dt>Отметка</dt><dd>${chip(I('flag') + 'флаг риска', 'acc')}</dd>` : ''}</dl></div>
            ${pend ? `<div class="box"><b>Проверка</b><div class="chk-l">${CHECKS.map((c, i) => `<label class="ck"><input type="checkbox" data-ck="${i}"${checks.has(i) ? ' checked' : ''}><i></i><span>${c}</span></label>`).join('')}</div></div>
              <div class="dec"><button class="b b--acc" type="button" data-dec="approve"><span>Одобрить</span><kbd>A</kbd></button>
                <div class="dec-row"><button class="b b--bad" type="button" data-dec="reject">Отклонить<kbd>R</kbd></button><button class="b" type="button" data-dec="resubmit">Запросить заново</button></div>
                <button class="b b--ghost" type="button" data-next>Следующая заявка<kbd>→</kbd></button></div>`
            : `<div class="box"><b>Решение</b><div class="box-row"><span>${ST.kyc(app.status)}</span><span class="mute" style="font-size:.8125rem">${when(app.reviewedAt)}</span></div>${app.reason ? `<p>${esc(app.reason)}</p>` : ''}</div>`}
          </div></div>`;
        bindViewer();
        $$('[data-u]', box).forEach((b) => b.addEventListener('click', () => { open(b.dataset.u); }));
        $$('[data-ck]', box).forEach((c) => c.addEventListener('change', () => { c.checked ? checks.add(+c.dataset.ck) : checks.delete(+c.dataset.ck); }));
        $$('[data-dec]', box).forEach((b) => b.addEventListener('click', () => decide(b.dataset.dec, b)));
        const nb = $('[data-next]', box); if (nb) nb.addEventListener('click', next);
        const curBtn = $('[aria-current="true"]', box); if (curBtn && curBtn.scrollIntoView) curBtn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
      /* ---------- просмотр: масштаб, поворот, сдвиг, лупа ---------- */
      function bindViewer() {
        const stage = $('[data-stage]', box); if (!stage) return;
        const img = $('[data-img]', stage), lens = $('[data-lens]', stage), lin = $('[data-lens-in]', stage), limg = $('img', lin);
        const L = 2.5;
        const fit = () => { const w = img.naturalWidth || 680, h = img.naturalHeight || 460; const r = view.rot % 180 !== 0; const sw = stage.clientWidth - 24, sh = stage.clientHeight - 24; return Math.min(sw / (r ? h : w), sh / (r ? w : h)); };
        const apply = () => {
          const tr = `translate(-50%,-50%) translate(${view.x}px,${view.y}px) rotate(${view.rot}deg) scale(${fit() * view.z})`;
          img.style.transform = tr; limg.style.cssText = `position:absolute;left:50%;top:50%;max-width:none;transform:${tr}`;
          lin.style.width = stage.clientWidth + 'px'; lin.style.height = stage.clientHeight + 'px';
          $('[data-zv]', box).textContent = Math.round(view.z * 100) + '%';
        };
        const zoom = (k) => { view.z = Math.min(6, Math.max(0.5, view.z * k)); apply(); };
        if (img.complete) apply(); else img.addEventListener('load', apply);
        const ro = new ResizeObserver(apply); ro.observe(stage); A.onLeave(() => ro.disconnect());
        stage.addEventListener('wheel', (e) => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15); }, { passive: false });
        let drag = null;
        stage.addEventListener('pointerdown', (e) => { if (view.lens) return; drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y }; stage.setPointerCapture(e.pointerId); stage.classList.add('dragging'); });
        stage.addEventListener('pointermove', (e) => {
          if (view.lens) {
            const r = stage.getBoundingClientRect(), cx = e.clientX - r.left, cy = e.clientY - r.top;
            lens.classList.add('on'); lens.style.left = cx - 100 + 'px'; lens.style.top = cy - 100 + 'px';
            lin.style.left = 100 - cx + 'px'; lin.style.top = 100 - cy + 'px'; lin.style.transformOrigin = `${cx}px ${cy}px`; lin.style.transform = `scale(${L})`;
            return;
          }
          if (!drag) return; view.x = drag.vx + e.clientX - drag.x; view.y = drag.vy + e.clientY - drag.y; apply();
        });
        const end = () => { drag = null; stage.classList.remove('dragging'); };
        stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
        stage.addEventListener('pointerleave', () => lens.classList.remove('on'));
        $$('[data-z]', box).forEach((b) => b.addEventListener('click', () => zoom(+b.dataset.z > 0 ? 1.25 : 0.8)));
        $('[data-fit]', box).addEventListener('click', () => { Object.assign(view, { z: 1, x: 0, y: 0 }); apply(); });
        $$('[data-rot]', box).forEach((b) => b.addEventListener('click', () => { view.rot = (view.rot + +b.dataset.rot + 360) % 360; apply(); }));
        const lt = $('[data-lens-t]', box);
        lt.addEventListener('click', () => { view.lens = !view.lens; lt.setAttribute('aria-pressed', view.lens); stage.classList.toggle('lens-on', view.lens); if (!view.lens) lens.classList.remove('on'); });
        const dt = $('.doc-tabs', box);
        tabKeys(dt, (k) => { view.doc = +k; Object.assign(view, { z: 1, rot: 0, x: 0, y: 0 }); const lensOn = view.lens; draw(); if (lensOn) $('[data-lens-t]', box).click(); const t = $(`[data-doc="${k}"]`, box); if (t) t.focus(); });
        A.kycZoom = { zoom, fit: () => { Object.assign(view, { z: 1, x: 0, y: 0 }); apply(); }, lens: () => lt.click() };
      }
      /* ---------- решения ---------- */
      async function decide(kind, btn) {
        if (!app || app.status !== 'PENDING' || A.dialogOpen()) return;
        const who = app.user.login;
        let body = { decision: kind };
        if (kind === 'approve') {
          const miss = CHECKS.length - checks.size, young = app.age != null && app.age < 18;
          if (miss || young) {
            const ok = await dialog({ title: `Одобрить ${esc(who)}?`, body: `${young ? `<div class="warn warn--bad" role="note"><b>По дате рождения игроку ${app.age} ${plural(app.age, 'год', 'года', 'лет')}.</b><span>Несовершеннолетним ставки запрещены. Проверь дату в документе</span></div>` : ''}${miss ? `<p>Отмечено ${checks.size} из ${CHECKS.length} пунктов проверки. Не отмечены:</p><ul class="fld-h" style="list-style:disc;padding-left:20px">${CHECKS.filter((_, i) => !checks.has(i)).map((c) => `<li>${c}</li>`).join('')}</ul>` : ''}`,
              actions: [{ label: 'Вернуться к проверке', value: null }, { label: 'Одобрить всё равно', kind: young ? 'bad-fill' : 'ink', value: true }] });
            if (!ok) return;
          }
        } else {
          const rej = kind === 'reject';
          const r = await dialog({
            title: rej ? `Отклонить заявку ${esc(who)}?` : `Запросить документы заново у ${esc(who)}?`,
            body: rej
              ? `<div class="fld" data-f="pick"><span class="lbl" id="rj-l">Причина</span><div class="rd" role="radiogroup" aria-labelledby="rj-l">${REJ.map((x) => `<label><input type="radio" name="p" value="${esc(x)}">${esc(x)}</label>`).join('')}</div><span class="fld-e" aria-live="polite"></span></div>${fld('text', 'Свой текст', '<textarea class="ta" name="text" rows="2" placeholder="Что именно не так. Игрок увидит этот текст"></textarea>', 'Необязательно, если выбрана причина')}`
              : `<p>Игрок увидит, что именно переснять, и отправит заявку снова</p><div class="fld" data-f="pick"><span class="lbl">Что переснять</span><div class="chk-l">${app.documents.map((x) => `<label class="ck"><input type="checkbox" name="d" value="${esc(DOC[x.kind] || x.kind)}"><i></i><span>${DOC[x.kind] || x.kind}</span></label>`).join('')}</div><span class="fld-e" aria-live="polite"></span></div>${fld('text', 'Комментарий игроку', '<textarea class="ta" name="text" rows="2" placeholder="Например: на селфи не видно документ"></textarea>')}`,
            actions: [{ label: 'Отмена', value: null }, { label: rej ? 'Отклонить' : 'Запросить заново', kind: rej ? 'bad-fill' : 'ink', busy: false, onClick: (root) => {
              clearErrs(root);
              const txt = root.querySelector('[name=text]').value.trim();
              if (rej) { const p = root.querySelector('[name=p]:checked'); if (!p && txt.length < 5) { fieldErr(root, 'pick', 'Выбери причину или напиши свою'); root.querySelector('[name=p]').focus(); return false; } return [p ? p.value : '', txt].filter(Boolean).join('. '); }
              const ds = $$('[name=d]:checked', root).map((x) => x.value);
              if (!ds.length && txt.length < 5) { fieldErr(root, 'pick', 'Отметь, что переснять, или напиши комментарий'); return false; }
              return [ds.length ? 'Переснимите: ' + ds.join(', ').toLowerCase() : '', txt].filter(Boolean).join('. ');
            } }],
          });
          if (!r) return;
          body.reason = r;
        }
        const run = async () => {
          try {
            await call('POST', `/api/admin/kyc/${encodeURIComponent(app.userId)}/decision`, body);
            toast({ approve: `${who}: верификация подтверждена`, reject: `${who}: заявка отклонена`, resubmit: `${who}: документы запрошены заново` }[kind], { text: app.user.isCurrent ? 'Экран игрока в этом браузере уже показывает новый статус' : body.reason || 'Игрок может выводить USDT' });
            const i = list.findIndex((x) => x.userId === cur);
            const nx = list[i + 1] || list[i - 1];
            cur = nx ? nx.userId : null;
            A.badges();
            await loadList(true);
            const f = $('[data-dec="approve"]', box) || $('[data-h]', main); if (f) f.focus();
          } catch (e) { fail(e, 'Решение не сохранилось'); }
        };
        const b = btn || $(`[data-dec="${kind}"]`, box);
        if (b) await busy(b, run); else await run();
      }
      const onKey = (e) => {
        if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || typing(e) || A.dialogOpen()) return;
        if (!app) return;
        if (e.code === 'KeyA' && app.status === 'PENDING') { e.preventDefault(); decide('approve'); }
        else if (e.code === 'KeyR' && app.status === 'PENDING') { e.preventDefault(); decide('reject'); }
        else if (e.key === 'ArrowRight' && !e.target.closest('[role=tablist]')) { e.preventDefault(); next(); }
        else if ((e.key === '+' || e.key === '=') && A.kycZoom) A.kycZoom.zoom(1.25);
        else if (e.key === '-' && A.kycZoom) A.kycZoom.zoom(0.8);
        else if (e.key === '0' && A.kycZoom) A.kycZoom.fit();
        else if (e.code === 'KeyL' && A.kycZoom) A.kycZoom.lens();
      };
      document.addEventListener('keydown', onKey);
      A.onLeave(() => { document.removeEventListener('keydown', onKey); A.kycZoom = null; });
      loadList();
    },
  });

  /* ================= ПЛАТЕЖИ ================= */
  const WREJ = ['Адрес не прошёл проверку', 'Подозрение на мультиаккаунт', 'Депозит не отыгран ставками', 'Игрок попросил отменить'];
  const short = (s, n = 6) => (s && s.length > n * 2 + 1 ? s.slice(0, n) + '…' + s.slice(-n) : s || '—');
  A.view('payments', {
    title: 'Платежи',
    render(main, args, q) {
      const sub = ['all', 'deposits'].includes(args[0]) ? args[0] : 'queue';
      main.innerHTML = A.head('Платежи', 'Депозиты и выводы USDT, BTC, ETH, TON, LTC') + '<div data-tabs></div><div id="tp-pay" role="tabpanel" aria-label="Список платежей" style="margin-top:16px"></div>';
      const tb = $('[data-tabs]', main), box = $('#tp-pay', main);
      let qn = null;
      const drawTabs = () => { tb.innerHTML = tabs('pay', 'Платежи', [['queue', 'Выводы на проверку', qn, true], ['all', 'Все выводы'], ['deposits', 'Депозиты']], sub); };
      drawTabs();
      tabKeys(tb, (k) => { if (k !== sub) A.go(k === 'queue' ? 'payments' : 'payments/' + k); });
      A.onLeave(() => { A.refresh = null; });
      if (sub === 'queue') queue(); else table(sub === 'deposits' ? 'deposit' : 'withdrawal', q);

      /* ---------- очередь выводов ---------- */
      function queue() {
        let list = [], cur = q.id || null;
        const reviews = new Map(); // id вывода → ответ /withdrawals/:id/review
        A.refresh = () => load(true);
        async function load(keep) {
          const t = A.tok(); if (!keep) loading(box, 'panel');
          try {
            const d = await call('GET', '/api/admin/payments' + qs({ type: 'withdrawal', status: 'REQUESTED', limit: 100 }));
            if (A.stale(t)) return;
            list = d.items; qn = list.length; drawTabs();
            done(box);
            if (!list.length) { box.innerHTML = empty({ n: 0, title: 'Выводов на проверку нет', text: 'Новые заявки на вывод появятся здесь', action: '<a class="b" href="#payments/all">Все выводы</a>' }); return; }
            if (!cur || !list.some((x) => x.id === cur)) cur = list[0].id;
            draw();
          } catch (e) { if (!A.stale(t)) errorBox(box, e, () => load()); }
        }
        function draw() {
          const w = list.find((x) => x.id === cur), p = w.player || {}, fl = w.flags || {};
          const flags = [fl.firstWithdrawal && ['Первый вывод', 'flag'], fl.aboveThreshold && ['Выше порога ручной проверки', 'triangle-alert'], fl.riskFlag && ['Флаг риска у игрока', 'flag'], w.user.isCurrent && ['Игрок этого браузера', 'user']].filter(Boolean);
          const net = Number(p.playerNetUSDT || 0);
          box.innerHTML = `<div class="wq">
            <nav class="wq-list" aria-label="Очередь выводов">${list.map((x) => `<button type="button" data-w="${x.id}" aria-current="${x.id === cur}"><b>${esc(x.user.login)}</b><strong>${amt(x.amount.amount)}</strong><span>${window.TILT_COIN(x.coin, 16, '../v5/')}${esc(x.coin)}${x.network === x.coin ? '' : ' ' + esc(x.network)}, ждёт ${waited(x.createdAt)}${x.flags.firstWithdrawal ? ' ' + chip('первый', 'acc') : ''}${x.flags.riskFlag ? ' ' + chip('риск', 'acc') : ''}${x.user.isCurrent ? ' ' + chip('этот браузер') : ''}</span></button>`).join('')}</nav>
            <div class="wd"><div class="wd-col">
              <section class="cp wd-main" aria-labelledby="wd-h">
                <dl><dt id="wd-h">К отправке игроку ${esc(w.user.login)}</dt><dd class="wd-amt"><span class="big">${bigNum(w.receive.amount)}</span><span class="big-c">${esc(w.coin === 'USDT' ? 'USDT' : 'USDT')}</span></dd></dl>
                ${flags.length ? `<div class="wd-flags">${flags.map(([t, ic]) => `<span class="flag">${I(ic)}${t}</span>`).join('')}</div>` : ''}
                <dl class="wd-kv">
                  <dt>Сеть</dt><dd>${window.TILT_COIN(w.coin, 20, '../v5/')}${esc(w.coin)}${w.network === w.coin ? '' : ', ' + esc(w.network)}${w.coinAmount ? `, ${esc(w.coinAmount)} ${esc(w.coin)}` : ''}</dd>
                  <dt>Адрес</dt><dd><div class="adr"><code>${esc(w.address)}</code><button class="ib" type="button" data-copy aria-label="Скопировать адрес">${I('copy')}</button></div></dd>
                  <dt>Списано с баланса</dt><dd>${M(w.amount)}, комиссия ${M(w.fee)}</dd>
                  <dt>Заявка</dt><dd>${when(w.createdAt)}, <span class="hash" style="color:inherit">${esc(w.id)}</span></dd>
                </dl>
                <div class="wd-acts"><button class="b b--acc" type="button" data-ok>Одобрить и отправить</button><button class="b b--bad" type="button" data-no>Отклонить</button></div>
              </section>
              <section class="box" aria-labelledby="rv-h" data-rv${reviews.has(w.id) ? '' : ' aria-busy="true"'}><b id="rv-h">Проверка перед выплатой</b><div data-rv-b>${reviews.has(w.id) ? A.reviewRows(reviews.get(w.id)).html : '<span class="sk" style="display:block;height:140px"></span><span class="sr">Загружаем проверку</span>'}</div></section></div>
              <aside class="box" aria-labelledby="ph-h"><b id="ph-h">История игрока</b>
                <dl class="kv"><dt>Игрок</dt><dd><a class="lnk" href="#players/${esc(w.user.id)}">${esc(w.user.login)}</a></dd><dt>Верификация</dt><dd>${ST.kyc(p.kyc)}</dd><dt>С нами</dt><dd>${dateLong(p.createdAt)}</dd>
                  <dt>Депозиты</dt><dd>${amt(p.depositsUSDT || 0)} USDT</dd><dt>Выведено</dt><dd>${amt(p.withdrawalsUSDT || 0)} USDT, ${p.completedWithdrawals || 0} раз</dd>
                  <dt>Оборот ставок</dt><dd>${amt(p.turnoverUSDT || 0, { whole: true })} USDT</dd><dt>Результат</dt><dd><b>${signed(net, 'USDT')}</b></dd><dt>Баланс</dt><dd>${amt(p.balanceUSDT || 0)} USDT</dd></dl>
                ${p.recent && p.recent.length ? `<div class="mini" aria-label="Последние платежи">${p.recent.map((x) => `<div class="mini-r"><b>${x.type === 'deposit' && x.status !== 'CREDITED' ? 'депозит не зачислен' : (x.type === 'deposit' ? '+' : '−') + amt(x.amount.amount) + ' USDT'}</b><span>${ST.pay({ ...x, confirmations: null })}</span><span>${x.type === 'deposit' ? 'депозит' : 'вывод'}, ${esc(x.network)}</span><span>${when(x.createdAt, 'day')}</span></div>`).join('')}</div>` : '<p>Других платежей нет</p>'}
              </aside></div></div>`;
          $$('[data-w]', box).forEach((b) => b.addEventListener('click', () => { cur = b.dataset.w; draw(); const nb = $(`[data-w="${cur}"]`, box); if (nb) nb.focus(); }));
          $('[data-copy]', box).addEventListener('click', () => A.copy(w.address, 'Адрес'));
          $('[data-ok]', box).addEventListener('click', () => decideW(w, 'approve'));
          $('[data-no]', box).addEventListener('click', () => decideW(w, 'reject'));
          loadReview(w);
        }
        /* чек-лист ручной проверки: KYC, x1, кошелёк, связи, поздние ставки */
        async function loadReview(w) {
          if (!reviews.has(w.id)) {
            try { reviews.set(w.id, await call('GET', `/api/admin/withdrawals/${w.id}/review`)); }
            catch (e) { const sec = $('[data-rv]', box); if (cur === w.id && sec) { sec.removeAttribute('aria-busy'); $('[data-rv-b]', sec).innerHTML = `<p>Проверка не загрузилась: ${esc(e.message)}</p>`; } return; }
          } else return; // уже нарисовано в draw()
          const sec = $('[data-rv]', box);
          if (cur !== w.id || !sec) return;
          sec.removeAttribute('aria-busy');
          $('[data-rv-b]', sec).innerHTML = A.reviewRows(reviews.get(w.id)).html;
        }
        async function decideW(w, kind) {
          const fl = w.flags || {};
          const res = await dialog(kind === 'approve' ? {
            title: `Отправить ${amt(w.receive.amount)} USDT?`,
            body: `<p>Игрок <b>${esc(w.user.login)}</b>, сеть <b>${esc(w.coin)} ${esc(w.network)}</b>. Адрес:</p><p class="hash" style="font-size:.875rem;overflow-wrap:anywhere;color:var(--ink)">${esc(w.address)}</p>
              ${(() => {
                const why = [fl.firstWithdrawal && 'это первый вывод игрока', fl.aboveThreshold && 'сумма выше порога', fl.riskFlag && 'у игрока флаг риска', ...(reviews.has(w.id) ? A.reviewRows(reviews.get(w.id)).bad : ['проверка ещё не загрузилась'])].filter(Boolean);
                return why.length ? `<div class="warn" role="note"><b>Проверь ещё раз:</b><span>${why.join(', ')}</span></div>` : '';
              })()}
              <p>Выплата уходит через платёжного провайдера, вернуть её нельзя</p>`,
            actions: [{ label: 'Отмена', value: null }, { label: `Отправить ${amt(w.receive.amount)} USDT`, kind: 'acc', onClick: async () => { try { return await call('POST', `/api/admin/withdrawals/${w.id}/decision`, { decision: 'approve' }); } catch (e) { fail(e, 'Вывод не отправлен'); return false; } } }],
          } : rejectW(w));
          if (!res) return;
          if (kind === 'approve') toast(res.status === 'APPROVED' ? 'Вывод одобрен' : `Отправляем ${amt(w.receive.amount)} USDT`, { text: res.status === 'APPROVED' ? 'Отправку дальше ведёт кошелёк игрока в этом браузере' : `Провайдер принял выплату, ${short(res.txHash, 8)}` });
          else rejToast(w);
          const i = list.findIndex((x) => x.id === w.id); const nx = list[i + 1] || list[i - 1]; cur = nx ? nx.id : null;
          A.badges(); await load(true);
          const f = $('[data-ok]', box) || $('[data-h]', main); if (f) f.focus();
        }
        load();
      }

      /* отказ: только из REQUESTED и APPROVED. SENDING и CHECKING уже у провайдера, там бэкенд ответит 409 */
      function rejectW(w) {
        return {
          title: `Отклонить вывод ${esc(w.user.login)}?`,
          body: `<p>${M(w.amount)} вернутся на баланс игрока</p><div class="fld" data-f="pick"><span class="lbl" id="wr-l">Причина</span><div class="rd" role="radiogroup" aria-labelledby="wr-l">${WREJ.map((x) => `<label><input type="radio" name="p" value="${esc(x)}">${esc(x)}</label>`).join('')}<label><input type="radio" name="p" value="">Другое</label></div><span class="fld-e" aria-live="polite"></span></div>${fld('text', 'Текст для игрока', '<textarea class="ta" name="text" rows="2" placeholder="Что сделать, чтобы вывод прошёл"></textarea>')}`,
          actions: [{ label: 'Отмена', value: null }, { label: 'Отклонить вывод', kind: 'bad-fill', onClick: async (root) => {
            clearErrs(root); const p = root.querySelector('[name=p]:checked'), txt = root.querySelector('[name=text]').value.trim();
            if (!p) { fieldErr(root, 'pick', 'Выбери причину'); root.querySelector('[name=p]').focus(); return false; }
            if (!p.value && txt.length < 5) { fieldErr(root, 'text', 'Напиши причину своими словами'); return false; }
            try { return await call('POST', `/api/admin/withdrawals/${w.id}/decision`, { decision: 'reject', reason: [p.value, txt].filter(Boolean).join('. ') }); } catch (e) { fail(e); return false; }
          } }],
        };
      }
      const rejToast = (w) => toast('Вывод отклонён', { text: w.user.isCurrent ? 'Статус записан, деньги вернёт кошелёк игрока в этом браузере' : `${M(w.amount)} вернулись игроку ${w.user.login}` });

      /* ---------- таблицы: все выводы, депозиты ---------- */
      function table(type, q0) {
        const dep = type === 'deposit';
        const f = { q: q0.q || '', status: q0.status || '' };
        const SS = dep ? [['WAITING', 'Ждут оплаты'], ['CONFIRMING', 'Подтверждения'], ['CREDITED', 'Зачислены'], ['EXPIRED', 'Истекли']] : [['ALARM', 'С тревогой'], ['REQUESTED', 'На проверке'], ['APPROVED', 'Одобрены'], ['SENDING', 'Отправляются'], ['CHECKING', 'Выясняем у провайдера'], ['COMPLETED', 'Отправлены'], ['REJECTED', 'Отклонены'], ['FAILED', 'Ошибка'], ['CANCELLED', 'Отменены игроком']];
        box.innerHTML = `<div class="fbar" role="search"><div class="srch">${I('search')}<label class="sr" for="py-q">Поиск платежа</label><input class="in" id="py-q" type="search" placeholder="Логин, адрес, хеш или id" value="${esc(f.q)}" autocomplete="off"></div>
          <label class="sr" for="py-s">Статус</label><select class="sel" id="py-s"><option value="">Все статусы</option>${SS.map(([v, t]) => `<option value="${v}"${f.status === v ? ' selected' : ''}>${t}</option>`).join('')}</select>
          ${dep && api.mode === 'mock' ? '<span class="fbar-r">Mock-провайдер: депозит можно провести вручную кнопкой «Симулировать»</span>' : '<span class="fbar-r" data-total aria-live="polite"></span>'}</div><div data-list></div>`;
        A.refresh = () => load(true);
        const lb = $('[data-list]', box);
        let items = [], cursor = null, tmr;
        $('#py-q', box).addEventListener('input', (e) => { clearTimeout(tmr); tmr = setTimeout(() => { f.q = e.target.value.trim(); load(); }, 260); });
        $('#py-s', box).addEventListener('change', (e) => { f.status = e.target.value; load(); });
        async function load(keep, more) {
          const t = A.tok(lb); if (!keep && !more) loading(lb);
          try {
            const d = await call('GET', '/api/admin/payments' + qs({ type, ...f, cursor: more ? cursor : '', limit: 40 }));
            if (A.stale(t)) return;
            items = more ? items.concat(d.items) : d.items; cursor = d.nextCursor;
            const tot = $('[data-total]', box); if (tot) tot.textContent = `${num(d.total)} ${plural(d.total, 'платёж', 'платежа', 'платежей')}`;
            draw();
          } catch (e) { if (!A.stale(t)) errorBox(lb, e, () => load()); }
        }
        function draw() {
          done(lb);
          if (!items.length) { lb.innerHTML = empty({ n: 0, title: dep ? 'Депозитов не нашлось' : 'Выводов не нашлось', text: 'Под эти фильтры ничего не подходит' }); return; }
          lb.innerHTML = `<div class="tw"><table class="t"><thead><tr><th scope="col">Когда</th><th scope="col">Игрок</th><th scope="col" class="r">${dep ? 'Сумма' : 'Сумма / к отправке'}</th><th scope="col">Сеть</th><th scope="col">Адрес</th><th scope="col">Статус</th><th scope="col">Транзакция</th>${!dep || api.mode === 'mock' ? '<th scope="col"><span class="sr">Действие</span></th>' : ''}</tr></thead><tbody>
            ${items.map((p) => `<tr data-id="${p.id}"><td class="min">${when(p.createdAt)}<span class="sub hash">${esc(p.id)}</span></td><td class="min"><a class="lnk" href="#players/${esc(p.user.id)}">${esc(p.user.login)}</a>${p.user.isCurrent ? ' ' + chip('этот браузер', 'ink') : ''}</td>
              <td class="r">${dep ? (p.credited ? `<b>${M(p.credited)}</b>` : p.expected ? `<span class="mute">ждём ${M(p.expected)}</span>` : `<span class="mute">от ${M(p.minAmount)}</span>`) : `<b>${M(p.amount)}</b><span class="sub">${M(p.receive)}</span>`}${p.coinAmount ? `<span class="sub">${esc(p.coinAmount)} ${esc(p.coin)}</span>` : ''}</td>
              <td class="min">${esc(p.coin)} ${esc(p.network)}</td><td class="min"><span class="hash" title="${esc(p.address)}">${esc(short(p.address))}</span> <button class="ib ib--s" type="button" data-copy="${esc(p.address)}" aria-label="Скопировать адрес">${I('copy')}</button></td>
              <td class="min">${ST.pay(p)}${p.alarm ? `<span class="sub sub--bad">${esc(p.alarm)}</span>` : ''}${p.reason ? `<span class="sub" title="${esc(p.reason)}">${esc(p.reason)}</span>` : ''}${p.status === 'CHECKING' && p.lastError ? `<span class="sub">${esc(p.lastError)}</span>` : ''}</td>
              <td class="min">${p.txHash ? `<a class="lnk hash" href="${esc(p.explorerUrl || '#')}" target="_blank" rel="noopener">${esc(short(p.txHash))}</a>` : '<span class="mute">—</span>'}</td>
              ${dep && api.mode === 'mock' ? `<td class="act">${['WAITING', 'CONFIRMING'].includes(p.status) ? `<button class="b b--s" type="button" data-sim>${I('play')}Симулировать</button>` : ''}</td>` : ''}
              ${!dep ? `<td class="act">${p.status === 'REQUESTED' ? `<a class="b b--s" href="#payments?id=${esc(p.id)}">К проверке</a>` : p.status === 'APPROVED' ? `<button class="b b--s b--bad" type="button" data-rej>Отклонить</button>` : ''}</td>` : ''}</tr>`).join('')}
            </tbody></table></div>${cursor ? '<div class="more-row"><button class="b" type="button" data-more>Показать ещё</button></div>' : ''}`;
          $$('[data-copy]', lb).forEach((b) => b.addEventListener('click', () => A.copy(b.dataset.copy, 'Адрес')));
          $$('[data-sim]', lb).forEach((b) => b.addEventListener('click', () => simulate(items.find((x) => x.id === b.closest('tr').dataset.id))));
          $$('[data-rej]', lb).forEach((b) => b.addEventListener('click', async () => { const w = items.find((x) => x.id === b.closest('tr').dataset.id); if (!(await dialog(rejectW(w)))) return; rejToast(w); A.badges(); load(true); }));
          const mb = $('[data-more]', lb); if (mb) mb.addEventListener('click', (e) => busy(e.currentTarget, () => load(false, true)));
        }
        async function simulate(p) {
          const go = (step) => async () => { try { return await call('POST', `/api/admin/deposits/${p.id}/simulate`, { step }); } catch (e) { fail(e); return false; } };
          const r = await dialog({
            title: 'Симулировать депозит',
            body: `<p>Mock-провайдер: так придёт вебхук от настоящего. Игрок <b>${esc(p.user.login)}</b>, ${esc(p.coin)} ${esc(p.network)}, ${p.expected ? 'ждём ' + M(p.expected) : 'сумма от ' + M(p.minAmount)}</p>
              <div class="sum-l"><div><span>Подтверждения</span><b>сеть видит перевод, ${p.confirmations ? p.confirmations.need : '?'} подтверждений</b></div><div><span>Зачислить</span><b>деньги на баланс игрока</b></div><div><span>Просрочить</span><b>адрес истёк, денег нет</b></div></div>`,
            actions: [{ label: 'Просрочить', kind: 'bad', onClick: go('expire') }, ...(p.status === 'WAITING' ? [{ label: 'Подтверждения', onClick: go('confirm') }] : []), { label: 'Зачислить', kind: 'ink', onClick: go('credit') }],
          });
          if (!r) return;
          toast({ CONFIRMING: 'Депозит в подтверждениях', CREDITED: 'Депозит зачислен', EXPIRED: 'Депозит просрочен' }[r.status] || 'Готово', { text: r.user.isCurrent ? (r.status === 'CREDITED' ? 'Статус записан, баланс обновит кошелёк игрока в этом браузере' : 'Экран игрока в этом браузере видит новый статус') : r.status === 'CREDITED' ? `${M(r.credited)} на балансе ${r.user.login}` : '' });
          load(true);
        }
        load();
      }
    },
  });
})();
