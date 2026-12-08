/* TILT v5: админка — «Матчи» (таблица, правка кэфа в ячейке, расчёт, отмена, «Добавить матч» с превью карточки) и «Источники». */
(function () {
  'use strict';
  const A = window.ADM, api = window.TILT_API;
  const { $, $$, esc, I, call, qs, toast, fail, busy, dialog, fieldErr, clearErrs, fld, loading, errorBox, empty, done, amt, M, num, odds, when, ago, plural, gmark, gchip, logo, side, chip, ST, GN, GK, NB } = A;
  const tf = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' });
  const SRC = { oddspapi: 'OddsPapi', manual: 'Вручную' };
  const mkName = (mk) => (mk.type === 'MATCH_WINNER' ? 'Победа в матче' : `Карта ${mk.map}`);
  const editable = (m) => m.status === 'SCHEDULED' || m.status === 'LIVE';

  /* ---------- ячейка коэффициента ---------- */
  function oddCell(o, m, t) {
    if (!editable(m)) return `<span class="oddc"><span class="mute n">${odds(o.odds)}</span></span>`;
    return `<span class="oddc"><button type="button" class="odd${o.manual ? ' odd--man' : ''}" data-odd="${o.id}" aria-label="${esc(side(o.side) + ', ' + t.short)}: ${odds(o.odds)}${o.manual ? ', выставлен вручную' : ''}. Изменить">${odds(o.odds)}</button>${o.manual ? `<span class="man">вручную · <button type="button" data-reset="${o.id}" aria-label="Вернуть коэффициент из API: ${odds(o.apiOdds)}">к API ${odds(o.apiOdds)}</button></span>` : ''}</span>`;
  }
  function riskCell(m) {
    const [o1, o2] = m.markets[0].outcomes;
    const r1 = Number(o1.risk.USDT), r2 = Number(o2.risk.USDT), mx = Math.max(r1, r2);
    if (!mx) return `<span class="mute">${m.pendingBets ? 'только DEMO' : '—'}</span>`;
    const tot = r1 + r2;
    return `<div class="risk${mx >= 50000 ? ' risk--hot' : ''}"><span class="sr">Под риском, USDT: П1 ${amt(r1, { whole: true })}, П2 ${amt(r2, { whole: true })}</span>
      <div class="risk-n" aria-hidden="true">${r1 >= r2 && mx >= 50000 ? `<b>${amt(r1, { whole: true })}</b>` : `<span>${amt(r1, { whole: true })}</span>`}${r2 > r1 && mx >= 50000 ? `<b>${amt(r2, { whole: true })}</b>` : `<span>${amt(r2, { whole: true })}</span>`}</div>
      <div class="risk-bar" aria-hidden="true"><i style="width:${(r1 / tot) * 100}%"></i><i style="width:${(r2 / tot) * 100}%"></i></div></div>`;
  }
  const team2 = (m) => `<div class="tm">${logo(m.team1)}<b>${esc(m.team1.short)}</b><span class="vs">—</span>${logo(m.team2)}<b>${esc(m.team2.short)}</b></div>`;

  function row(m, open) {
    const [o1, o2] = m.markets[0].outcomes, d = new Date(m.startTime);
    const cls = [open ? 'is-open' : '', !m.visible ? 'is-off' : ''].filter(Boolean).join(' ');
    return `<tr data-id="${m.id}"${cls ? ` class="${cls}"` : ''}>
      <td class="min"><b class="n">${tf.format(d)}</b><span class="sub">${when(m.startTime, 'day')}</span></td>
      <td><div class="tm">${gmark(m.game)}${team2(m).replace('<div class="tm">', '').replace(/<\/div>$/, '')}</div><span class="sub">${esc(m.tournament.name)}${m.stage ? ', ' + esc(m.stage) : ''} · BO${m.bestOf}</span></td>
      <td class="min">${m.settleIncomplete ? chip(`${I('triangle-alert')}Расчёт не завершён`, 'alarm') : ST.match(m)}${m.score ? ` <b class="n">${m.score.team1}:${m.score.team2}</b>` : ''}${m.resultAlarm ? `<span class="sub">${chip(`${I('triangle-alert')}Итог оспорен`, 'alarm')}</span>` : ''}<span class="sub">${m.top ? 'в топе' : ''}${m.top && !m.visible ? ', ' : ''}${!m.visible ? 'скрыт' : ''}</span></td>
      <td class="min">${SRC[m.source] || esc(m.source)}</td>
      <td class="r">${oddCell(o1, m, m.team1)}</td><td class="r">${oddCell(o2, m, m.team2)}</td>
      <td class="r n">${m.betsCount}</td>
      <td>${riskCell(m)}</td>
      <td class="act">
        <button class="ib" type="button" data-vis aria-pressed="${!m.visible}" aria-label="Скрыть из ленты" title="Скрыть из ленты">${I(m.visible ? 'eye' : 'eye-off')}</button>
        <button class="ib" type="button" data-top aria-pressed="${m.top}" aria-label="В топ" title="В топ">${I('star')}</button>
        <button class="ib" type="button" data-stream aria-label="${m.streamUrl ? 'Трансляция: ' + esc(m.streamUrl) : 'Добавить трансляцию'}" title="${m.streamUrl ? esc(m.streamUrl) : 'Нет трансляции'}"${m.streamUrl ? ' aria-pressed="true"' : ''}>${I('link')}</button>
        <button class="ib" type="button" data-x aria-expanded="${!!open}" aria-label="Рынки и действия: ${esc(m.team1.short + ' — ' + m.team2.short)}">${I(open ? 'chevron-up' : 'chevron-down')}</button>
      </td></tr>${open ? `<tr class="xrow"><td colspan="9">${expand(m)}</td></tr>` : ''}`;
  }
  function expand(m) {
    const can = editable(m);
    const riskT = (cur) => m.markets[0].outcomes.map((o) => `${side(o.side)} ${amt(o.risk[cur], { whole: true })}`).join(', ');
    const alarm = m.settleIncomplete || m.resultAlarm ? `<div class="warn warn--bad xp-al" role="note">${m.settleIncomplete ? `<b>Ручной расчёт начат и не завершён.</b><span>Часть ставок могла остаться без выплаты. Повтор тем же результатом безопасен: уже рассчитанные ставки не изменятся.</span>` : ''}${m.resultAlarm ? `<b>Провайдер статистики спорит с итогом.</b><span>${esc(m.resultAlarm)}. Карты не изменены. Сверь с официальным источником: ручной расчёт или перерасчёт снимет тревогу.</span>` : ''}</div>` : '';
    return `<div class="xp">${alarm}
      <div class="xp-b"><b>Рынки и коэффициенты</b>
        <table class="mk-t"><thead><tr><th scope="col">Рынок</th><th scope="col" class="r">П1 ${esc(m.team1.short)}</th><th scope="col" class="r">П2 ${esc(m.team2.short)}</th><th scope="col" class="r">Ставок</th></tr></thead><tbody>
        ${m.markets.map((mk) => `<tr><td>${mkName(mk)}${!mk.open && can ? ' <span class="chip chip--mute">закрыт</span>' : ''}</td><td class="r">${oddCell(mk.outcomes[0], m, m.team1)}</td><td class="r">${oddCell(mk.outcomes[1], m, m.team2)}</td><td class="r n">${mk.outcomes[0].bets + mk.outcomes[1].bets}</td></tr>`).join('')}
        </tbody></table>
        <p>${can ? 'Кэф правится кликом по числу. Ручной кэф воркер не перезаписывает, пока не вернёшь его к API.' : 'Матч не принимает ставки, коэффициенты только для истории.'}</p></div>
      <div class="xp-b"><b>Ставки и риск</b><dl class="kv">
        <dt>Ставок</dt><dd><b>${m.betsCount}</b>, ждут расчёта ${m.pendingBets} · <a class="lnk" href="#bets?match=${m.id}">все ставки</a></dd>
        <dt>Риск USDT</dt><dd>${riskT('USDT')}</dd><dt>Риск DEMO</dt><dd>${riskT('DEMO')}</dd>
        <dt>Источник</dt><dd>${SRC[m.source] || esc(m.source)} · <span class="hash">${esc(m.apiId)}</span></dd>
        <dt>Начало</dt><dd>${when(m.startTime)}${m.actualStartTime ? ` · фактически ${when(m.actualStartTime)}` : ''}</dd>
        ${m.settled ? `<dt>Итог</dt><dd>победа ${side(m.settled.winnerSide)} ${esc(m.settled.winnerSide === 'TEAM1' ? m.team1.short : m.team2.short)}${m.settled.n > 1 ? `, перерасчёт №${m.settled.n - 1}` : ''} · ${when(m.settled.at)}${m.settled.comment ? ` · «${esc(m.settled.comment)}»` : ''}</dd>` : ''}
        ${m.cancelled ? `<dt>Отмена</dt><dd>${esc(m.cancelled.reason)} · ${when(m.cancelled.at)}</dd>` : ''}
        <dt>Трансляция</dt><dd>${m.streamUrl ? `<a class="lnk" href="${esc(m.streamUrl)}" target="_blank" rel="noopener">${esc(m.streamUrl.replace(/^https:\/\//, ''))}</a>` : '<span class="mute">нет</span>'}</dd></dl></div>
      <div class="xp-b"><b>Действия</b><div class="xp-acts">
        <button class="b" type="button" data-stream>${I('link')}${m.streamUrl ? 'Сменить трансляцию' : 'Добавить трансляцию'}</button>
        ${m.status === 'SCHEDULED' ? `<button class="b" type="button" data-live>${I('radio')}Перевести в лайв</button>` : ''}
        ${(m.status === 'SCHEDULED' || m.status === 'LIVE') && !m.settled ? `<button class="b" type="button" data-early>${I('clock')}${m.actualStartTime ? 'Сдвинуть фактический старт' : 'Начался раньше линии'}</button>` : ''}
        ${m.settleIncomplete ? `<button class="b b--ink" type="button" data-retry>${I('refresh-cw')}Повторить расчёт</button>` : ''}
        ${m.status === 'LIVE' || m.status === 'FINISHED' ? `<button class="b ${m.settled ? (m.resultAlarm ? 'b--ink' : '') : 'b--ink'}" type="button" data-settle>${I('gavel')}${m.settled ? 'Перерасчёт' : 'Рассчитать вручную'}</button>` : ''}
        ${m.status !== 'CANCELLED' && !m.settled ? `<button class="b b--bad" type="button" data-cancel>${I('ban')}Отменить с возвратом</button>` : ''}
      </div></div></div>`;
  }

  /* ================= МАТЧИ ================= */
  A.view('matches', {
    title: 'Матчи',
    render(main, args, q) {
      const f = { game: q.game || '', status: q.status || '', source: q.source || '', q: q.q || '' };
      main.innerHTML = A.head('Матчи', 'Линия из провайдера и ручные матчи', `<button class="b b--acc" type="button" data-add>${I('plus')}Добавить матч</button>`) + `
        <div class="fbar" role="search">
          <div class="srch">${I('search')}<label class="sr" for="m-q">Поиск матча</label><input class="in" id="m-q" type="search" placeholder="Команда, турнир или id" value="${esc(f.q)}" autocomplete="off"></div>
          <div class="seg" role="group" aria-label="Игра"><button type="button" data-g="" aria-pressed="${!f.game}">Все</button>${Object.entries(GN).map(([k, v]) => `<button type="button" data-g="${k}" aria-pressed="${f.game === k}">${gmark(k)}${v}</button>`).join('')}</div>
          <label class="sr" for="m-s">Статус</label><select class="sel" id="m-s"></select>
          <label class="sr" for="m-src">Источник</label><select class="sel" id="m-src"><option value="">Все источники</option><option value="oddspapi"${f.source === 'oddspapi' ? ' selected' : ''}>OddsPapi</option><option value="manual"${f.source === 'manual' ? ' selected' : ''}>Вручную</option></select>
          <span class="fbar-r" data-total aria-live="polite"></span>
        </div><div id="m-list"></div>`;
      const box = $('#m-list', main);
      let items = [], open = new Set(), tmr;
      const statusOpts = (fc) => [['', 'Все статусы', fc && fc.all], ['NEED_SETTLE', 'Ждут расчёта', fc && fc.NEED_SETTLE], ['ALARM', 'С тревогой', fc && fc.ALARM], ['LIVE', 'Лайв', fc && fc.LIVE], ['SCHEDULED', 'Скоро', fc && fc.SCHEDULED], ['FINISHED', 'Завершены', fc && fc.FINISHED], ['CANCELLED', 'Отменены', fc && fc.CANCELLED], ['HIDDEN', 'Скрытые', fc && fc.HIDDEN]]
        .map(([v, t, n]) => `<option value="${v}"${f.status === v ? ' selected' : ''}>${t}${n != null ? ` · ${n}` : ''}</option>`).join('');
      $('#m-s', main).innerHTML = statusOpts();
      $('#m-q', main).addEventListener('input', (e) => { clearTimeout(tmr); tmr = setTimeout(() => { f.q = e.target.value.trim(); load(); }, 260); });
      $('#m-s', main).addEventListener('change', (e) => { f.status = e.target.value; load(); });
      $('#m-src', main).addEventListener('change', (e) => { f.source = e.target.value; load(); });
      $$('[data-g]', main).forEach((b) => b.addEventListener('click', () => { f.game = b.dataset.g; $$('[data-g]', main).forEach((x) => x.setAttribute('aria-pressed', x === b)); load(); }));
      $('[data-add]', main).addEventListener('click', () => addMatch(() => load()));

      async function load(quiet) {
        const t = A.tok(box); if (!quiet) loading(box, 'table', 8);
        try {
          const d = await call('GET', '/api/admin/matches' + qs(f));
          if (A.stale(t)) return;
          items = d.items;
          $('#m-s', main).innerHTML = statusOpts(d.facets);
          $('[data-total]', main).textContent = `${items.length} ${plural(items.length, 'матч', 'матча', 'матчей')}`;
          draw();
        } catch (e) { if (!A.stale(t)) errorBox(box, e, () => load()); }
      }
      function draw(focusSel) {
        done(box);
        if (!items.length) {
          box.innerHTML = empty({ n: 0, title: f.q ? `Нет матчей по запросу «${esc(f.q)}»` : 'Матчей нет', text: 'Поменяй фильтры или добавь матч вручную.', action: `<button class="b" type="button" data-clear>Сбросить фильтры</button>` });
          $('[data-clear]', box).addEventListener('click', () => A.go('matches'));
          return;
        }
        if (!$('tbody', box)) {
          box.innerHTML = `<div class="tw"><table class="t"><thead><tr><th scope="col">Начало</th><th scope="col">Матч</th><th scope="col">Статус</th><th scope="col">Источник</th><th scope="col" class="r">П1</th><th scope="col" class="r">П2</th><th scope="col" class="r">Ставок</th><th scope="col">Риск USDT, П1 / П2</th><th scope="col"><span class="sr">Действия</span></th></tr></thead><tbody></tbody></table></div>`;
          bind($('tbody', box));
        }
        $('tbody', box).innerHTML = items.map((m) => row(m, open.has(m.id))).join('');
        if (focusSel) { const el = $(focusSel, box); if (el) el.focus(); }
      }
      const byId = (id) => items.find((m) => m.id === id);
      const replace = (m) => { const i = items.findIndex((x) => x.id === m.id); if (i >= 0) items[i] = m; };
      async function patch(m, body, msg, undo) {
        try {
          const r = await call('PATCH', '/api/admin/matches/' + m.id, body);
          replace(r); draw(`tr[data-id="${m.id}"] [data-${Object.keys(body)[0] === 'visible' ? 'vis' : Object.keys(body)[0] === 'top' ? 'top' : 'stream'}]`);
          toast(msg, undo ? { action: { label: 'Вернуть', fn: () => patch(r, undo, 'Вернули как было') } } : {});
        } catch (e) { fail(e); }
      }
      function bind(tb) {
        tb.addEventListener('click', async (e) => {
          const tr = e.target.closest('tr[data-id]') || e.target.closest('tr.xrow') && e.target.closest('tr.xrow').previousElementSibling;
          if (!tr) return;
          const m = byId(tr.dataset.id); if (!m) return;
          const b = e.target.closest('button'); if (!b) return;
          if (b.matches('[data-x]')) { open.has(m.id) ? open.delete(m.id) : open.add(m.id); draw(`tr[data-id="${m.id}"] [data-x]`); return; }
          if (b.matches('[data-vis]')) { b.disabled = true; patch(m, { visible: !m.visible }, m.visible ? 'Матч скрыт из ленты' : 'Матч снова в ленте', { visible: m.visible }); return; }
          if (b.matches('[data-top]')) { b.disabled = true; patch(m, { top: !m.top }, m.top ? 'Убрали из топа' : 'Матч в топе', { top: m.top }); return; }
          if (b.matches('[data-stream]')) return streamDialog(m, (r) => { replace(r); draw(); });
          if (b.matches('[data-live]')) { await busy(b, () => patch(m, { status: 'LIVE' }, 'Матч в лайве')); return; }
          if (b.matches('[data-settle]')) return settleDialog(m, () => { A.badges(); load(true); });
          if (b.matches('[data-retry]')) return retrySettle(m, () => { A.badges(); load(true); });
          if (b.matches('[data-cancel]')) return cancelDialog(m, () => { A.badges(); load(true); });
          if (b.matches('[data-early]')) return earlyDialog(m, () => { A.badges(); load(true); });
          if (b.matches('[data-reset]')) {
            await busy(b, async () => { try { await call('PATCH', '/api/admin/outcomes/' + b.dataset.reset, { manual: false }); toast('Коэффициент снова из API'); await load(true); } catch (err) { fail(err); } });
            const nb = $(`[data-odd="${b.dataset.reset}"]`, box); if (nb) nb.focus();
            return;
          }
          if (b.matches('[data-odd]')) editOdd(b, m);
        });
      }
      function editOdd(btn, m) {
        const id = btn.dataset.odd, cell = btn.closest('.oddc');
        let o; m.markets.some((mk) => (o = mk.outcomes.find((x) => x.id === id)));
        const old = cell.innerHTML;
        cell.innerHTML = `<label class="sr" for="oi-${id}">Новый коэффициент, сейчас ${odds(o.odds)}</label><input class="odd-in" id="oi-${id}" inputmode="decimal" value="${odds(o.odds)}" autocomplete="off">`;
        const inp = cell.querySelector('input'); inp.focus(); inp.select();
        let finished = false;
        const restore = () => { if (finished) return; finished = true; cell.innerHTML = old; const nb = cell.querySelector('[data-odd]'); if (nb) nb.focus(); };
        const save = async () => {
          if (finished) return;
          const v = Number(inp.value.replace(',', '.'));
          if (Math.round(v * 1000) === o.odds) return restore();
          if (!(v >= 1.01 && v <= 100)) { inp.setAttribute('aria-invalid', 'true'); toast('Коэффициент от 1.01 до 100', { kind: 'err' }); inp.focus(); return; }
          finished = true; inp.disabled = true;
          try {
            await call('PATCH', '/api/admin/outcomes/' + id, { odds: Math.round(v * 1000) });
            toast(`Кэф ${odds(o.odds)} → ${v.toFixed(2)}`, { text: m.source === 'manual' ? 'Ручной матч: значение сохранено' : 'Помечен «вручную», воркер его не тронет' });
            await load(true);
            const nb = $(`[data-odd="${id}"]`, box); if (nb) nb.focus();
          } catch (e) { fail(e); finished = false; inp.disabled = false; inp.focus(); }
        };
        inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); restore(); } });
        inp.addEventListener('blur', () => setTimeout(() => { if (!finished && document.activeElement !== inp) save(); }, 0));
      }
      load();
    },
  });

  /* ---------- трансляция ---------- */
  async function streamDialog(m, cb) {
    const r = await dialog({
      title: 'Трансляция матча',
      body: `<p><b>${esc(m.team1.name)} — ${esc(m.team2.name)}</b>, ${when(m.startTime)}</p>${fld('streamUrl', 'Ссылка на трансляцию', `<input class="in" type="url" name="url" value="${esc(m.streamUrl)}" placeholder="https://twitch.tv/eslcs" autocomplete="off">`, 'Twitch, YouTube или Kick. Игрок увидит кнопку «Смотреть»')}`,
      actions: [
        ...(m.streamUrl ? [{ label: 'Убрать ссылку', kind: 'ghost', onClick: async () => { try { return await call('PATCH', '/api/admin/matches/' + m.id, { streamUrl: '' }); } catch (e) { fail(e); return false; } } }] : []),
        { label: 'Отмена', value: null },
        { label: 'Сохранить', kind: 'ink', submit: true, onClick: async (root) => {
          clearErrs(root);
          const v = root.querySelector('[name=url]').value.trim();
          if (v && !/^https:\/\/\S+\.\S+/.test(v)) { fieldErr(root, 'streamUrl', 'Ссылка должна начинаться с https://'); return false; }
          try { return await call('PATCH', '/api/admin/matches/' + m.id, { streamUrl: v }); } catch (e) { if (!fieldErr(root, e.field, e.message)) fail(e); return false; }
        } },
      ],
    });
    if (r && r.id) { toast(r.streamUrl ? 'Трансляция сохранена' : 'Ссылка убрана'); cb(r); }
  }

  /* ---------- ручной расчёт ---------- */
  async function settleDialog(m, cb) {
    const re = !!m.settled;
    const st = { winner: re ? null : null, maps: {} };
    if (m.settled) { (m.settled.maps || []).forEach((x) => (st.maps[x.map] = x.winner)); }
    const mapRows = m.bestOf > 1 ? Array.from({ length: m.bestOf }, (_, i) => i + 1) : [];
    const body = `
      ${re ? `<div class="warn warn--bad" role="note"><b>Матч уже рассчитан: победа ${side(m.settled.winnerSide)} ${esc(m.settled.winnerSide === 'TEAM1' ? m.team1.short : m.team2.short)}, ${when(m.settled.at)}.</b><span>Перерасчёт меняет выплаты. По каждой затронутой ставке будет компенсирующая корректировка баланса. Если игрок уже вывел выигрыш, баланс может уйти в ноль.</span></div>` : ''}
      <p><b>${esc(m.team1.name)} — ${esc(m.team2.name)}</b>, ${esc(m.tournament.name)}, BO${m.bestOf}. Ставок на матч: ${m.betsCount}, ждут расчёта: ${m.pendingBets}.</p>
      <div class="fld" data-f="winnerSide"><span class="lbl" id="sw-l">Победитель матча</span>
        <div class="win-p" role="group" aria-labelledby="sw-l">${['TEAM1', 'TEAM2'].map((s) => { const t = s === 'TEAM1' ? m.team1 : m.team2; return `<button type="button" data-w="${s}" aria-pressed="false">${logo(t, 32)}<span>${esc(t.name)}<small>${side(s)}</small></span></button>`; }).join('')}</div>
        <span class="fld-e" aria-live="polite"></span></div>
      ${mapRows.length ? `<div class="fld" data-f="maps"><span class="lbl">Карты: от них зависят ставки на карты</span><div class="maps-p">${mapRows.map((k) => `<div><span>Карта ${k}</span><div class="seg" role="group" aria-label="Карта ${k}">${[['TEAM1', m.team1.short], ['TEAM2', m.team2.short], ['', 'Не играли']].map(([v, t]) => `<button type="button" data-map="${k}" data-v="${v}" aria-pressed="${(st.maps[k] || '') === v}">${esc(t)}</button>`).join('')}</div></div>`).join('')}</div><span class="fld-e" aria-live="polite"></span></div>` : ''}
      ${fld('comment', re ? 'Причина перерасчёта' : 'Комментарий для журнала', `<textarea class="ta" name="comment" rows="2" placeholder="${re ? 'Например: провайдер прислал неверный итог второй карты' : 'Например: итога нет у провайдера, сверил с HLTV'}"></textarea>`, re ? 'Обязательно: попадёт в журнал' : '')}
      <div class="fld" data-f="ok"><label class="ck"><input type="checkbox" name="ok"><i></i><span>Сверил итог с официальным источником</span></label><span class="fld-e" aria-live="polite"></span></div>`;
    const res = await dialog({
      title: re ? 'Перерасчёт матча' : 'Ручной расчёт',
      body,
      onOpen(root) {
        const sync = () => {
          $$('[data-w]', root).forEach((b) => b.setAttribute('aria-pressed', b.dataset.w === st.winner));
          $$('[data-map]', root).forEach((b) => b.setAttribute('aria-pressed', (st.maps[b.dataset.map] || '') === b.dataset.v));
        };
        $$('[data-w]', root).forEach((b) => b.addEventListener('click', () => { st.winner = b.dataset.w; sync(); fieldErr(root, 'winnerSide', ''); }));
        $$('[data-map]', root).forEach((b) => b.addEventListener('click', () => {
          st.maps[b.dataset.map] = b.dataset.v;
          const w1 = Object.values(st.maps).filter((x) => x === 'TEAM1').length, w2 = Object.values(st.maps).filter((x) => x === 'TEAM2').length;
          if (w1 !== w2 && (w1 >= Math.ceil(m.bestOf / 2) || w2 >= Math.ceil(m.bestOf / 2))) st.winner = w1 > w2 ? 'TEAM1' : 'TEAM2';
          sync();
        }));
        sync();
      },
      actions: [{ label: 'Отмена', value: null }, { label: re ? 'Пересчитать' : 'Рассчитать', kind: re ? 'bad-fill' : 'ink', onClick: async (root) => {
        clearErrs(root);
        if (!st.winner) { fieldErr(root, 'winnerSide', 'Выбери победителя'); root.querySelector('[data-w]').focus(); return false; }
        const maps = Object.entries(st.maps).filter(([, v]) => v).map(([k, v]) => ({ map: +k, winner: v }));
        const w1 = maps.filter((x) => x.winner === 'TEAM1').length, w2 = maps.filter((x) => x.winner === 'TEAM2').length;
        if (maps.length && ((st.winner === 'TEAM1' && w1 <= w2) || (st.winner === 'TEAM2' && w2 <= w1))) { fieldErr(root, 'maps', 'По картам выиграла другая команда'); root.querySelector('[data-map]').focus(); return false; }
        const comment = root.querySelector('[name=comment]').value.trim();
        if (re && comment.length < 5) { fieldErr(root, 'comment', 'Напиши причину перерасчёта'); return false; }
        if (!root.querySelector('[name=ok]').checked) { fieldErr(root, 'ok', 'Отметь, что итог сверен'); return false; }
        try { return await call('POST', `/api/admin/matches/${m.id}/settle`, { winnerSide: st.winner, maps, comment }); }
        catch (e) { if (!fieldErr(root, e.field, e.message)) fail(e); return false; }
      } }],
    });
    if (!res) return;
    toast(res.resettle ? 'Перерасчёт готов' : 'Матч рассчитан', { text: `${res.settled} ${plural(res.settled, 'ставка сменила', 'ставки сменили', 'ставок сменили')} статус${res.adjustments ? `, корректировок баланса: ${res.adjustments}` : ''}. ${res.resettle ? 'Разница выплат' : 'Выплачено'}: ${amt(res.paid.USDT)} USDT и ${amt(res.paid.DEMO, { whole: true })} DEMO` });
    cb(res);
  }

  /* ---------- повтор незавершённого расчёта: тот же результат, бэкенд досчитывает остаток ---------- */
  async function retrySettle(m, cb) {
    const s = m.settled, wn = s.winnerSide === 'TEAM1' ? m.team1 : m.team2;
    const res = await dialog({
      title: 'Повторить расчёт?',
      body: `<p><b>${esc(m.team1.name)} — ${esc(m.team2.name)}</b>, ${esc(m.tournament.name)}</p>
        <div class="sum-l"><div><span>Результат</span><b>победа ${side(s.winnerSide)} ${esc(wn.short)}${(s.maps || []).length ? `, по картам ${s.maps.filter((x) => x.winner === 'TEAM1').length}:${s.maps.filter((x) => x.winner === 'TEAM2').length}` : ''}</b></div><div><span>Начат</span><b>${when(s.at)}, ${esc(s.by)}</b></div>${s.comment ? `<div><span>Комментарий</span><b>${esc(s.comment)}</b></div>` : ''}</div>
        <p>Результат не меняется. Ставки, которые уже рассчитаны, не пересчитываются.</p>`,
      actions: [{ label: 'Отмена', value: null }, { label: 'Повторить расчёт', kind: 'ink', onClick: async () => {
        try { return await call('POST', `/api/admin/matches/${m.id}/settle`, { winnerSide: s.winnerSide, maps: s.maps || [], comment: 'Повтор незавершённого расчёта' + (s.comment ? ': ' + s.comment : '') }); }
        catch (e) { fail(e, 'Расчёт не завершён'); return false; }
      } }],
    });
    if (!res) return;
    toast('Расчёт завершён', { text: `Ставок сменили статус: ${res.settled}. Тревога снята` });
    cb(res);
  }

  /* ---------- матч начался раньше линии: ставки после фактического старта — возврат ---------- */
  async function earlyDialog(m, cb) {
    const pad = (n) => String(n).padStart(2, '0');
    const local = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    const now = new Date(), line = new Date(m.startTime);
    const def = new Date(Math.min(now.getTime(), line.getTime()) - 5 * 6e4);
    const res = await dialog({
      title: 'Матч начался раньше линии?',
      body: `<p><b>${esc(m.team1.name)} — ${esc(m.team2.name)}</b>, по линии ${when(m.startTime)}</p>
        <div class="warn" role="note"><b>Ставки, сделанные в этот момент и позже, вернутся игрокам.</b><span>Одиночные целиком, в экспрессах событие засчитается с кэфом 1.00. Ставки до старта остаются в силе. Новые ставки на матч закроются.</span></div>
        ${fld('at', 'Фактический старт', `<input class="in" type="datetime-local" name="at" value="${local(def)}" max="${local(now < line ? now : line)}">`, 'По трансляции или официальному источнику. Не позже времени в линии и не в будущем')}
        ${fld('rule', 'Пункт правил', '<input class="in" name="rule" maxlength="32" autocomplete="off" placeholder="например 5.4">')}
        ${fld('text', 'Откуда время', '<textarea class="ta" name="text" rows="2" placeholder="Например: старт по трансляции HLTV в 18:42"></textarea>')}`,
      actions: [{ label: 'Отмена', value: null }, { label: 'Вернуть поздние ставки', kind: 'bad-fill', onClick: async (root) => {
        clearErrs(root);
        const at = root.querySelector('[name=at]').value, rule = root.querySelector('[name=rule]').value.trim(), txt = root.querySelector('[name=text]').value.trim();
        const t = at ? new Date(at) : null;
        if (!t || isNaN(t)) { fieldErr(root, 'at', 'Укажи время старта'); return false; }
        if (t > new Date()) { fieldErr(root, 'at', 'Это время ещё не наступило'); return false; }
        if (t > line) { fieldErr(root, 'at', 'Старт позже линии: ставки после линии и так не принимались'); return false; }
        if (!rule) { fieldErr(root, 'rule', 'Укажи пункт правил'); return false; }
        if (txt.length < 5) { fieldErr(root, 'text', 'Напиши, откуда взято время'); return false; }
        try { return await call('POST', `/api/admin/matches/${m.id}/actual-start`, { startedAt: t.toISOString(), rule, reason: 'Матч начался раньше линии. ' + txt }); } catch (e) { if (!fieldErr(root, e.field, e.message)) fail(e); return false; }
      } }],
    });
    if (!res) return;
    toast('Фактический старт записан', { text: res.voided ? `Вернули ${res.voided} ${plural(res.voided, 'ставку', 'ставки', 'ставок')}, сделанных после старта` : 'Ставок после старта не было' });
    cb(res);
  }

  /* ---------- отмена с возвратом ---------- */
  async function cancelDialog(m, cb) {
    const R = ['Команда снялась с турнира', 'Матч перенесён без даты', 'Технический сбой, итог не засчитан', 'Ошибка в линии'];
    const res = await dialog({
      title: 'Отменить матч?',
      body: `<p><b>${esc(m.team1.name)} — ${esc(m.team2.name)}</b>, ${when(m.startTime)}</p>
        <div class="warn warn--bad" role="note"><b>Ставки вернутся игрокам: ${m.pendingBets} из ${m.betsCount}.</b><span>Одиночные возвращаются целиком, в экспрессах событие засчитывается с кэфом 1.00. Отменить отмену нельзя.</span></div>
        <div class="fld" data-f="reason"><span class="lbl" id="cr-l">Причина</span><div class="rd" role="radiogroup" aria-labelledby="cr-l">${R.map((r, i) => `<label><input type="radio" name="r" value="${esc(r)}"${i === 0 ? '' : ''}>${esc(r)}</label>`).join('')}<label><input type="radio" name="r" value="other">Другое</label></div><span class="fld-e" aria-live="polite"></span></div>
        ${fld('text', 'Подробности', '<textarea class="ta" name="text" rows="2" placeholder="Что случилось. Видно в журнале"></textarea>')}`,
      actions: [{ label: 'Не отменять', value: null }, { label: 'Отменить и вернуть ставки', kind: 'bad-fill', onClick: async (root) => {
        clearErrs(root);
        const r = root.querySelector('[name=r]:checked'), txt = root.querySelector('[name=text]').value.trim();
        if (!r) { fieldErr(root, 'reason', 'Выбери причину'); root.querySelector('[name=r]').focus(); return false; }
        if (r.value === 'other' && txt.length < 5) { fieldErr(root, 'text', 'Опиши причину своими словами'); return false; }
        const reason = r.value === 'other' ? txt : r.value + (txt ? ': ' + txt : '');
        try { return await call('POST', `/api/admin/matches/${m.id}/cancel`, { reason }); } catch (e) { fail(e); return false; }
      } }],
    });
    if (!res) return;
    toast('Матч отменён', { text: `Вернули ${res.refunded} ${plural(res.refunded, 'ставку', 'ставки', 'ставок')}: ${amt(res.refundedSum.USDT)} USDT и ${amt(res.refundedSum.DEMO)} DEMO` });
    cb(res);
  }

  /* ================= ДОБАВИТЬ МАТЧ ================= */
  async function addMatch(cb) {
    const now = new Date(Date.now() + 3 * 36e5); now.setMinutes(Math.ceil(now.getMinutes() / 15) * 15, 0, 0);
    const pad = (n) => String(n).padStart(2, '0');
    const local = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    const S = { game: 'CS2', tours: [], teams: [], tour: '', newTour: '', stage: '', t: [null, null], start: local(now), bo: 3, o: ['1.85', '1.95'], maps: false, mo: {}, stream: '', top: false };
    let teamsAll = [];
    const body = document.createElement('div');
    body.className = 'am';
    body.innerHTML = `
      <div class="am-f">
        <div class="am-step"><i>1</i><div><h3 id="am-g">Игра</h3><div class="seg" role="group" aria-labelledby="am-g">${Object.entries(GN).map(([k, v]) => `<button type="button" data-game="${k}" aria-pressed="${k === S.game}">${gmark(k)}${v}</button>`).join('')}</div></div></div>
        <div class="am-step"><i>2</i><div><h3>Турнир</h3><div class="am-2">
          ${fld('tournament', 'Турнир', '<select class="sel" name="tour"><option value="">Загружаем…</option></select>')}
          ${fld('stage', 'Стадия', '<input class="in" name="stage" placeholder="полуфинал" autocomplete="off">', 'Необязательно')}</div>
          <div data-newtour hidden>${fld('tournamentName', 'Название нового турнира', '<input class="in" name="newTour" placeholder="CCT Season 3 Europe" autocomplete="off">')}</div></div></div>
        <div class="am-step"><i>3</i><div><h3>Команды</h3><div class="am-2"><div data-team="0"></div><div data-team="1"></div></div>
          <div><button type="button" class="b b--ghost b--s" data-swap>${I('refresh-cw')}Поменять местами</button></div></div></div>
        <div class="am-step"><i>4</i><div><h3>Время и формат</h3><div class="am-2">
          ${fld('startTime', 'Начало, ваше время', `<input class="in" type="datetime-local" name="start" value="${S.start}">`)}
          <div class="fld" data-f="bestOf"><span class="lbl" id="am-bo">Формат серии</span><div class="seg" role="group" aria-labelledby="am-bo">${[1, 3, 5].map((n) => `<button type="button" data-bo="${n}" aria-pressed="${n === S.bo}">BO${n}</button>`).join('')}</div><span class="fld-e"></span></div></div>
          ${fld('streamUrl', 'Трансляция', '<input class="in" type="url" name="stream" placeholder="https://twitch.tv/…" autocomplete="off">', 'Необязательно')}
          <label class="ck"><input type="checkbox" name="top"><i></i><span>Показать в топе<small>Матч станет кандидатом в «Матч дня»</small></span></label></div></div>
        <div class="am-step"><i>5</i><div><h3>Рынки и коэффициенты</h3>
          <div class="fld" data-f="markets"><div class="am-mk" data-mk></div><span class="fld-e" aria-live="polite"></span></div>
          <label class="ck" data-maps-ck><input type="checkbox" name="maps"><i></i><span>Добавить рынки на карты<small>Победа на каждой карте серии</small></span></label>
          <div class="am-mk" data-mk-maps hidden></div></div></div>
      </div>
      <aside class="am-pv" aria-labelledby="am-pv-h"><b id="am-pv-h">Так матч будет в ленте</b><div class="pv" data-pv></div><p data-pv-note></p></aside>`;

    const tShort = (t) => (t ? t.short || t.name : '');
    const margin = (a, b) => { const x = Number(String(a).replace(',', '.')), y = Number(String(b).replace(',', '.')); return x > 1 && y > 1 ? ((1 / x + 1 / y - 1) * 100) : null; };
    function mkRows() {
      const mg = margin(S.o[0], S.o[1]);
      $('[data-mk]', body).innerHTML = `<span></span><small>${esc(tShort(S.t[0]) || 'П1')}</small><small>${esc(tShort(S.t[1]) || 'П2')}</small>
        <span>Победа в матче${mg != null ? `<br><small class="mute" style="font-weight:500">маржа ${mg.toFixed(1).replace('.', ',')}%</small>` : ''}</span>
        <label class="sr" for="am-o1">Кэф П1</label><input class="in" id="am-o1" data-o="0" inputmode="decimal" value="${esc(S.o[0])}" autocomplete="off">
        <label class="sr" for="am-o2">Кэф П2</label><input class="in" id="am-o2" data-o="1" inputmode="decimal" value="${esc(S.o[1])}" autocomplete="off">`;
      const n = S.bo;
      $('[data-maps-ck]', body).hidden = n === 1;
      const mm = $('[data-mk-maps]', body); mm.hidden = !S.maps || n === 1;
      mm.innerHTML = Array.from({ length: n }, (_, i) => i + 1).map((k) => { const v = S.mo[k] || [S.o[0], S.o[1]]; S.mo[k] = v; return `<span>Карта ${k}</span><label class="sr" for="am-m${k}a">Карта ${k}, кэф П1</label><input class="in" id="am-m${k}a" data-m="${k}" data-i="0" inputmode="decimal" value="${esc(v[0])}" autocomplete="off"><label class="sr" for="am-m${k}b">Карта ${k}, кэф П2</label><input class="in" id="am-m${k}b" data-m="${k}" data-i="1" inputmode="decimal" value="${esc(v[1])}" autocomplete="off">`; }).join('');
    }
    function preview() {
      const d = new Date(S.start), ok = !isNaN(d);
      const tn = $('[name=tour]', body), tourName = S.tour === '__new' ? S.newTour || 'Новый турнир' : (S.tours.find((x) => x.id === S.tour) || {}).name || 'Турнир';
      const tb = (i) => { const t = S.t[i]; const name = t ? t.name : i ? 'Команда 2' : 'Команда 1'; const o = String(S.o[i]).replace(',', '.'); const v = Number(o) > 1 ? Number(o).toFixed(2) : '—';
        return `<div class="sb sb--${i ? 'b' : 'a'}">${t ? logo(t, 28) : `<span class="mono" style="width:28px;height:28px">${i + 1}</span>`}<span class="tn"><b>${esc(name)}</b><small>${i ? 'П2' : 'П1'}</small></span><span class="v">${v}</span></div>`; };
      $('[data-pv]', body).dataset.g = GK[S.game];
      $('[data-pv]', body).innerHTML = `${S.top ? '<span class="pv-top">Топ</span>' : ''}<div class="grp-h">${gmark(S.game)}<span>${esc(tourName)}${S.stage ? ', ' + esc(S.stage) : ''}</span><em>BO${S.bo}</em></div>
        <div class="row" aria-hidden="true"><div class="st"><span class="st-time">${ok ? tf.format(d) : '--:--'}</span><span>${ok ? when(d.toISOString(), 'day') : 'время?'}</span></div>${tb(0)}<div class="c"><b>vs</b><small>BO${S.bo}</small></div>${tb(1)}</div>
        ${S.maps && S.bo > 1 ? `<div class="pv-maps" aria-hidden="true">${Object.entries(S.mo).filter(([k]) => +k <= S.bo).map(([k, v]) => `<span>К${k}: ${esc(v[0])} / ${esc(v[1])}</span>`).join('')}</div>` : ''}`;
      $('[data-pv-note]', body).textContent = `${GN[S.game]}, ${tourName}. ${S.t[0] ? S.t[0].name : 'Команда 1'} против ${S.t[1] ? S.t[1].name : 'команды 2'}${ok ? ', ' + when(d.toISOString()) : ''}. Источник «Вручную».`;
      void tn;
    }
    /* выбор команды: поиск по справочнику и псевдонимам, или новая */
    function teamBox(i) {
      const box = $(`[data-team="${i}"]`, body);
      const t = S.t[i];
      const label = i ? 'Команда 2' : 'Команда 1';
      if (t) {
        box.innerHTML = `<div class="fld" data-f="team${i + 1}"><span class="lbl">${label}</span><div class="picked">${logo(t)}<span>${esc(t.name)}</span>${t.isNew ? chip('новая', 'ht') : ''}<button type="button" class="b b--ghost b--s" data-change>Сменить</button></div>
          ${t.isNew ? `<label class="sr" for="am-sh${i}">Короткое имя</label><input class="in" id="am-sh${i}" data-short value="${esc(t.short)}" maxlength="12" placeholder="Короткое имя" style="margin-top:6px">` : ''}<span class="fld-e" aria-live="polite"></span></div>`;
        $('[data-change]', box).addEventListener('click', () => { S.t[i] = null; teamBox(i); mkRows(); preview(); $('input', box).focus(); });
        const sh = $('[data-short]', box); if (sh) sh.addEventListener('input', () => { t.short = sh.value.trim() || t.name; t.mono = t.short.replace(/[^A-Za-zА-Яа-я0-9]/g, '').slice(0, 2).toUpperCase(); mkRows(); preview(); });
        return;
      }
      const id = 'am-t' + i, lid = id + '-l';
      box.innerHTML = `<div class="fld" data-f="team${i + 1}"><label for="${id}">${label}</label><div class="combo"><input class="in" id="${id}" role="combobox" aria-expanded="false" aria-controls="${lid}" aria-autocomplete="list" placeholder="Начни вводить: NAVI, Spirit…" autocomplete="off"><div class="combo-l" id="${lid}" role="listbox" aria-label="${label}" hidden></div></div><span class="fld-e" aria-live="polite"></span></div>`;
      const inp = $('input', box), lst = $('.combo-l', box);
      let opts = [], act = -1;
      const low = (s) => String(s || '').toLowerCase();
      const fill = () => {
        const q = low(inp.value.trim());
        const other = S.t[1 - i];
        opts = teamsAll.filter((x) => (!other || x.id !== other.id) && (!q || [x.name, x.short, ...(x.aliases || [])].some((n) => low(n).includes(q))))
          .sort((a, b) => (b.games.includes(S.game) - a.games.includes(S.game)) || a.name.localeCompare(b.name)).slice(0, 8);
        const items = opts.map((x, k) => `<div role="option" id="${id}-o${k}" data-k="${k}" aria-selected="${k === act}">${logo(x)}<span>${esc(x.name)}</span><small>${x.games.includes(S.game) ? esc((x.aliases || []).slice(0, 2).join(', ')) : 'другая игра'}</small></div>`);
        if (q) items.push(`<div role="option" class="new" id="${id}-o${opts.length}" data-k="new" aria-selected="${act === opts.length}">${I('plus', 'ic ic--s')}<span>Новая команда «${esc(inp.value.trim())}»</span></div>`);
        lst.innerHTML = items.join('') || '<div role="option" aria-disabled="true"><span class="mute">Начни вводить название</span></div>';
        lst.hidden = false; inp.setAttribute('aria-expanded', 'true');
        inp.setAttribute('aria-activedescendant', act >= 0 ? `${id}-o${act}` : '');
      };
      const close = () => { lst.hidden = true; inp.setAttribute('aria-expanded', 'false'); act = -1; };
      const choose = (k) => {
        if (k === 'new' || k === opts.length) { const name = inp.value.trim(); if (!name) return; S.t[i] = { name, short: name.slice(0, 12), isNew: true, mono: name.replace(/[^A-Za-zА-Яа-я0-9]/g, '').slice(0, 2).toUpperCase() }; }
        else S.t[i] = opts[k];
        teamBox(i); mkRows(); preview();
        const f = $(`[data-team="${i}"] [data-change]`, body); if (f) f.focus();
      };
      inp.addEventListener('input', () => { act = -1; fill(); });
      inp.addEventListener('focus', fill);
      inp.addEventListener('keydown', (e) => {
        const n = opts.length + (inp.value.trim() ? 1 : 0);
        if (e.key === 'ArrowDown') { e.preventDefault(); act = (act + 1) % Math.max(1, n); fill(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); act = (act - 1 + n) % Math.max(1, n); fill(); }
        else if (e.key === 'Enter') { e.preventDefault(); if (act >= 0) choose(act); else if (opts.length === 1) choose(0); }
        else if (e.key === 'Escape') { if (!lst.hidden) { e.preventDefault(); e.stopPropagation(); close(); } }
      });
      inp.addEventListener('blur', () => setTimeout(close, 150));
      lst.addEventListener('mousedown', (e) => { const o = e.target.closest('[data-k]'); if (!o) return; e.preventDefault(); choose(o.dataset.k === 'new' ? 'new' : +o.dataset.k); });
    }
    async function loadTours() {
      const sel = $('[name=tour]', body);
      sel.innerHTML = '<option value="">Загружаем…</option>'; sel.disabled = true;
      try {
        const d = await call('GET', '/api/admin/tournaments' + qs({ game: S.game }));
        S.tours = d.items; S.tour = d.items[0] ? d.items[0].id : '__new';
        sel.innerHTML = d.items.map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join('') + '<option value="__new">+ Новый турнир</option>';
        sel.value = S.tour; $('[data-newtour]', body).hidden = S.tour !== '__new';
      } catch (e) { sel.innerHTML = '<option value="__new">Не загрузилось, впиши новый</option>'; S.tour = '__new'; $('[data-newtour]', body).hidden = false; }
      sel.disabled = false; preview();
    }

    const res = await dialog({
      title: 'Добавить матч', wide: true, body,
      onOpen(root) {
        teamBox(0); teamBox(1); mkRows(); preview(); loadTours();
        call('GET', '/api/admin/teams').then((d) => (teamsAll = d.items)).catch(() => toast('Справочник команд не загрузился', { kind: 'err', text: 'Можно вписать новые команды вручную' }));
        $$('[data-game]', root).forEach((b) => b.addEventListener('click', () => { S.game = b.dataset.game; $$('[data-game]', root).forEach((x) => x.setAttribute('aria-pressed', x === b)); loadTours(); preview(); }));
        $$('[data-bo]', root).forEach((b) => b.addEventListener('click', () => { S.bo = +b.dataset.bo; $$('[data-bo]', root).forEach((x) => x.setAttribute('aria-pressed', x === b)); mkRows(); preview(); }));
        $('[data-swap]', root).addEventListener('click', () => { S.t.reverse(); S.o.reverse(); Object.values(S.mo).forEach((v) => v.reverse()); teamBox(0); teamBox(1); mkRows(); preview(); });
        root.addEventListener('input', (e) => {
          const el = e.target;
          if (el.name === 'tour') return;
          if (el.name === 'stage') S.stage = el.value.trim();
          if (el.name === 'newTour') S.newTour = el.value.trim();
          if (el.name === 'start') S.start = el.value;
          if (el.name === 'stream') S.stream = el.value.trim();
          if (el.dataset.o != null) { S.o[+el.dataset.o] = el.value; const mg = margin(S.o[0], S.o[1]); const sp = $('[data-mk] > span:nth-of-type(2)', root); if (sp) sp.innerHTML = `Победа в матче${mg != null ? `<br><small class="mute" style="font-weight:500">маржа ${mg.toFixed(1).replace('.', ',')}%</small>` : ''}`; }
          if (el.dataset.m != null) S.mo[el.dataset.m][+el.dataset.i] = el.value;
          preview();
        });
        root.addEventListener('change', (e) => {
          const el = e.target;
          if (el.name === 'tour') { S.tour = el.value; $('[data-newtour]', root).hidden = S.tour !== '__new'; if (S.tour === '__new') $('[name=newTour]', root).focus(); preview(); }
          if (el.name === 'top') { S.top = el.checked; preview(); }
          if (el.name === 'maps') { S.maps = el.checked; mkRows(); preview(); }
        });
      },
      actions: [{ label: 'Отмена', value: null }, { label: 'Добавить матч', kind: 'acc', onClick: async (root) => {
        clearErrs(root);
        const num = (s) => Number(String(s).replace(',', '.'));
        const bad = [];
        if (S.tour === '__new' && !S.newTour) bad.push(['tournamentName', 'Впиши название турнира']);
        if (!S.t[0]) bad.push(['team1', 'Выбери команду или создай новую']);
        if (!S.t[1]) bad.push(['team2', 'Выбери команду или создай новую']);
        if (S.t[0] && S.t[1] && S.t[0].name === S.t[1].name) bad.push(['team2', 'Команды должны быть разными']);
        const d = new Date(S.start);
        if (isNaN(d)) bad.push(['startTime', 'Укажи дату и время']); else if (d < Date.now()) bad.push(['startTime', 'Это время уже прошло']);
        if (S.stream && !/^https:\/\/\S+\.\S+/.test(S.stream)) bad.push(['streamUrl', 'Ссылка должна начинаться с https://']);
        const oddsOk = (a, b) => num(a) >= 1.01 && num(b) >= 1.01 && num(a) <= 100 && num(b) <= 100;
        if (!oddsOk(S.o[0], S.o[1])) bad.push(['markets', 'Коэффициенты от 1.01 до 100']);
        if (S.maps && S.bo > 1) for (let k = 1; k <= S.bo; k++) if (!oddsOk(S.mo[k][0], S.mo[k][1])) { bad.push(['markets', `Карта ${k}: коэффициенты от 1.01 до 100`]); break; }
        if (bad.length) { bad.slice().reverse().forEach(([f, m]) => fieldErr(root, f, m)); return false; }
        const team = (t) => (t.isNew ? { name: t.name, short: t.short } : { id: t.id });
        const markets = [{ type: 'MATCH_WINNER', map: null, odds1: Math.round(num(S.o[0]) * 1000), odds2: Math.round(num(S.o[1]) * 1000) }];
        if (S.maps && S.bo > 1) for (let k = 1; k <= S.bo; k++) markets.push({ type: 'MAP_WINNER', map: k, odds1: Math.round(num(S.mo[k][0]) * 1000), odds2: Math.round(num(S.mo[k][1]) * 1000) });
        const req = { game: S.game, ...(S.tour === '__new' ? { tournamentName: S.newTour } : { tournamentId: S.tour }), stage: S.stage, team1: team(S.t[0]), team2: team(S.t[1]), startTime: d.toISOString(), bestOf: S.bo, markets, streamUrl: S.stream || undefined, top: S.top };
        try { return await call('POST', '/api/admin/matches', req); }
        catch (e) { if (!fieldErr(root, e.field === 'tournament' ? 'tournamentName' : e.field, e.message)) fail(e, 'Матч не добавлен'); return false; }
      } }],
    });
    if (!res) return;
    toast('Матч добавлен', { text: `${res.team1.name} — ${res.team2.name}, ${when(res.startTime)}` });
    cb(res);
  }

  /* ================= ИСТОЧНИКИ ================= */
  const KINDS = [['odds', 'Коэффициенты', 'Линия и итоги матчей. Без них нет ставок'], ['stats', 'Статистика', 'Live-состояние и результаты по картам'], ['payments', 'Платежи', 'Адреса депозитов и выплаты'], ['kyc', 'Верификация', 'Проверка документов игроков']];
  function provCard(p) {
    if (!p.configured) return `<article class="pc pc--off" data-p="${p.name}"><div class="pc-h"><h3>${esc(p.title)}</h3>${chip('Не подключён', 'mute')}</div><p>${esc(p.gives)}</p>
      <div class="env"><span class="fld-h">Чтобы подключить, добавь в .env на сервере:</span>${p.env.map((k) => `<code>${esc(k)}=…</code>`).join('')}</div>
      <p class="pc-how">${p.how ? esc(p.how) + '. ' : ''}Потом перезапусти воркер: провайдер появится здесь выключенным, включишь сам.</p></article>`;
    const r = p.monthBudget ? p.monthUsed / p.monthBudget : 0;
    return `<article class="pc${p.enabled ? '' : ' pc--dis'}" data-p="${p.name}">
      <div class="pc-h"><h3 id="pc-${p.name}">${esc(p.title)}</h3>${p.builtin ? chip('Встроенный', 'mute') : `<span class="sw"><button type="button" role="switch" aria-checked="${p.enabled}" aria-labelledby="pc-${p.name}" data-toggle></button></span>`}</div>
      <p>${esc(p.gives)}</p>
      <dl class="kv">
        ${p.builtin ? '' : `<dt>Ключ</dt><dd>${p.env.map((k) => `<span class="hash">${esc(k)}</span>`).join(', ')} подключён</dd>`}
        ${p.every ? `<dt>Опрос</dt><dd>${esc(p.every)}</dd>` : ''}
        <dt>Последний</dt><dd>${p.lastRunAt ? `${ago(p.lastRunAt)}` : '<span class="mute">не опрашивается</span>'}</dd>
        ${p.monthBudget ? `<dt>За месяц</dt><dd>${num(p.monthUsed)} из ${num(p.monthBudget)} ${esc(p.unit || '')}</dd>` : ''}
      </dl>
      ${p.monthBudget ? `<div class="bar${r >= 0.95 ? ' full' : r >= 0.8 ? ' warn' : ''}" role="meter" aria-valuemin="0" aria-valuemax="${p.monthBudget}" aria-valuenow="${p.monthUsed}" aria-label="Бюджет ${esc(p.title)}: ${Math.round(r * 100)}%"><i style="width:${Math.min(100, r * 100)}%"></i></div>` : ''}
      ${p.lastError ? `<div class="pc-err" role="status"><b>${esc(p.lastError.code)}</b> · ${ago(p.lastError.at)}<br>${esc(p.lastError.message)}</div>` : ''}
      ${p.builtin ? '' : `<div class="pc-f"><small>${p.enabled ? (r >= 0.95 ? 'Бюджет почти исчерпан' : '') : 'Выключен: воркер его не опрашивает'}</small>${p.enabled ? `<button class="b b--ink b--s" type="button" data-run>${I('refresh-cw')}Опросить сейчас</button>` : ''}</div>`}
    </article>`;
  }

  A.view('sources', {
    title: 'Источники',
    render(main) {
      main.innerHTML = A.head('Источники', 'Откуда берутся линия, live-данные, платежи и проверка документов') + '<div id="p-box"></div><section class="sec" aria-labelledby="um-h"><div class="sec-h"><h2 class="h3" id="um-h">Несопоставленные матчи</h2><span>провайдер статистики прислал матч, а пары с коэффициентами не нашлось</span></div><div id="um-box"></div></section>';
      const box = $('#p-box', main), ub = $('#um-box', main);
      let items = [];
      async function load() {
        const t = A.tok(); loading(box, 'panel');
        try { const d = await call('GET', '/api/admin/providers'); if (A.stale(t)) return; items = d.items; draw(); }
        catch (e) { if (!A.stale(t)) errorBox(box, e, load); }
      }
      function draw(focus) {
        done(box);
        box.innerHTML = KINDS.map(([k, t, p]) => { const list = items.filter((x) => x.kind === k); const on = list.filter((x) => x.configured).length;
          return `<section class="sec" aria-labelledby="k-${k}"><div class="sec-h"><h2 class="h3" id="k-${k}">${t}</h2><span>${p}. Подключено ${on} из ${list.length}</span></div><div class="pv-grid">${list.map(provCard).join('')}</div></section>`; }).join('');
        if (focus) { const el = $(focus, box); if (el) el.focus(); }
      }
      box.addEventListener('click', async (e) => {
        const card = e.target.closest('[data-p]'); if (!card) return;
        const p = items.find((x) => x.name === card.dataset.p);
        const set = (np) => { const i = items.findIndex((x) => x.name === np.name); items[i] = np; };
        if (e.target.closest('[data-run]')) {
          const b = e.target.closest('[data-run]');
          await busy(b, async () => {
            try { const r = await call('POST', `/api/admin/providers/${p.name}/run`); set(r.provider); toast(`${p.title}: опрошен`, { text: `Матчей в ответе: ${r.fetched}, обновлено: ${r.updated}. Потрачено запросов: ${r.cost}` }); }
            catch (err) { fail(err, `${p.title}: опрос не прошёл`); try { const d = await call('GET', '/api/admin/providers'); items = d.items; } catch (x) { /* оставим как было */ } }
          });
          draw(`[data-p="${p.name}"] [data-run]`);
          return;
        }
        if (e.target.closest('[data-toggle]')) {
          const b = e.target.closest('[data-toggle]'), on = !p.enabled;
          if (!on && (p.kind === 'odds' || p.kind === 'payments')) {
            const ok = await dialog({ title: `Выключить ${esc(p.title)}?`, body: `<p>${p.kind === 'odds' ? 'Коэффициенты перестанут обновляться. Рынки матчей из этого источника закроются при следующем проходе воркера.' : 'Игроки не смогут получить адрес для депозита через этот провайдер.'}</p>`,
              actions: [{ label: 'Оставить включённым', value: null }, { label: 'Выключить', kind: 'bad-fill', value: true }] });
            if (!ok) return;
          }
          b.disabled = true;
          try { const r = await call('PATCH', `/api/admin/providers/${p.name}`, { enabled: on }); set(r); toast(`${p.title} ${on ? 'включён' : 'выключен'}`); }
          catch (err) { fail(err); }
          draw(`[data-p="${p.name}"] [data-toggle]`);
        }
      });
      async function loadUm() {
        const t = A.tok(ub); loading(ub, 'table', 3);
        try { const d = await call('GET', '/api/admin/unmatched'); if (A.stale(t)) return; drawUm(d.items); }
        catch (e) { if (!A.stale(t)) errorBox(ub, e, loadUm); }
      }
      function drawUm(list) {
        done(ub);
        if (!list.length) { ub.innerHTML = empty({ sm: true, title: 'Всё сопоставлено', text: 'Каждый матч статистики привязан к матчу с коэффициентами.' }); return; }
        ub.innerHTML = `<div class="tw"><table class="t"><thead><tr><th scope="col">Провайдер</th><th scope="col">Как пришло</th><th scope="col">Начало</th><th scope="col">Привязать к матчу</th><th scope="col"><span class="sr">Действие</span></th></tr></thead><tbody>
          ${list.map((u) => `<tr data-u="${u.id}"><td class="min"><b>${esc(u.provider)}</b><span class="sub hash">${esc(u.externalId)}</span></td>
            <td><div class="tm">${gmark(u.game)}<b>${esc(u.team1)}</b><span class="vs">—</span><b>${esc(u.team2)}</b></div><span class="sub">${esc(u.tournament)}</span></td>
            <td class="min">${when(u.startTime)}</td>
            <td><label class="sr" for="um-${u.id}">Матч для ${esc(u.team1 + ' — ' + u.team2)}</label><select class="sel" id="um-${u.id}" style="min-width:260px"><option value="">${u.candidates.length ? 'Выбери матч' : 'Похожих матчей нет'}</option>${u.candidates.map((c, i) => `<option value="${c.matchId}"${i === 0 && c.score >= 80 ? ' selected' : ''}>${esc(c.title)} · ${when(c.startTime)} (±${c.timeDiffMin} мин)</option>`).join('')}</select></td>
            <td class="act"><button class="b b--s b--ink" type="button" data-link>${I('link')}Привязать</button></td></tr>`).join('')}
          </tbody></table></div><p class="fld-h" style="margin-top:8px">Первым в списке стоит самый похожий матч: те же команды и время ±3 часа. После привязки название команды из провайдера попадёт в её псевдонимы, и следующий матч сопоставится сам.</p>`;
        ub.querySelectorAll('[data-link]').forEach((b) => b.addEventListener('click', async () => {
          const tr = b.closest('tr'), sel = $('select', tr);
          if (!sel.value) { toast('Сначала выбери матч', { kind: 'err' }); sel.focus(); return; }
          await busy(b, async () => {
            try { const r = await call('POST', `/api/admin/unmatched/${tr.dataset.u}/link`, { matchId: sel.value }); toast('Матч привязан', { text: `${r.match.team1.name} — ${r.match.team2.name}. Псевдонимы команд обновлены` }); A.badges(); await loadUm(); const nb = $('[data-link]', ub) || $('#um-h', main); nb.focus && nb.focus(); }
            catch (err) { fail(err); }
          });
        }));
      }
      load(); loadUm();
    },
  });
})();
