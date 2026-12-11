/* TILT v6: главная и купон. Статичный макет, всё в браузере.
   Параметры: ?state=empty|two|changed|placed, ?acc=demo|usdt, ?game=cs2|dota|lol, ?sheet=1 (шторка купона на телефоне).
   Связь с постером (poster.js): событие document 'tilt:game' {game}. */
(function () {
  'use strict';
  const D = window.TILT_DATA, ICONS = window.TILT_ICONS || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const Q = new URLSearchParams(location.search);
  const EXTRA = {
    lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    'chevron-up': '<path d="m18 15-6-6-6 6"/>',
  };
  const I = (n, c = 'ic') => `<svg class="${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || EXTRA[n] || ''}</svg>`;
  const NB = ' ';
  const money = (n, cur) => {
    const dec = D.ACC[cur].dec && !Number.isInteger(Math.round(n * 100) / 100) ? 2 : 0;
    return n.toLocaleString('ru-RU', { minimumFractionDigits: dec, maximumFractionDigits: dec }).replace(/\s/g, NB);
  };
  const k2 = (v) => v.toFixed(2);
  const GICON = {
    cs2: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20zM8.2 10.4a3.8 3.8 0 0 1 7.6 0v.6H8.2zM8.6 12h6.8v1.3c0 1.3-1.5 2.1-3.4 2.1s-3.4-.8-3.4-2.1zM5.6 19.3c.9-2.2 3-3.3 6.4-3.3s5.5 1.1 6.4 3.3a10 10 0 0 1-12.8 0z',
    dota: 'M3 3h18v18H3zM5 15.6 15.6 5H19v3.4L8.4 19H5zM5 5h4.4L5 9.4zM19 19h-4.4l4.4-4.4z',
    lol: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20zM12 4a8 8 0 1 1 0 16a8 8 0 1 1 0-16zM8.6 6h3v9.3h4.9L15 18H8.6z',
  };
  const gmark = (g) => `<svg class="gmark" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${GICON[g]}"/></svg>`;
  const tn = (k) => D.T[k][0];
  const logo = (k, s) => (D.T[k][1]
    ? `<img class="logo${D.T[k][1] === 2 ? ' logo--g' : ''}" src="../v5/logos/${k}.png" alt="" width="${s}" height="${s}">`
    : `<span class="mono" style="width:${s}px;height:${s}px" aria-hidden="true">${D.T[k][2]}</span>`);
  const plural = (n, one, few, many) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; };

  /* ---------- время: «через», только если меньше 3 часов ---------- */
  const mins = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const NOW = mins(D.NOW);
  const DAY = ['сегодня', 'завтра', '13 декабря'];
  function when(mt) {
    const d = mt.day * 1440 + mins(mt.time) - NOW;
    if (mt.closed) return 'начинается';
    if (mt.day === 0 && d < 180) { const h = Math.floor(d / 60), mm = d % 60; return 'через ' + (h ? h + '&nbsp;ч ' : '') + mm + '&nbsp;мин'; }
    return mt.day ? DAY[mt.day] : '';
  }

  /* ---------- индекс матчей ---------- */
  const MATCH = {};
  for (const g in D.GAMES) {
    const G = D.GAMES[g];
    MATCH[G.motd.match.id] = Object.assign({ game: g, tour: G.motd.tour }, G.motd.match);
    G.tours.forEach((t) => t.matches.forEach((mt) => { MATCH[mt.id] = Object.assign({ game: g, tour: t.name }, mt); }));
  }

  /* ---------- состояние ---------- */
  const state0 = Q.get('state') || 'two';
  const S = {
    game: ['cs2', 'dota', 'lol'].includes(Q.get('game')) ? Q.get('game') : 'cs2',
    acc: (Q.get('acc') || 'demo').toUpperCase() === 'USDT' ? 'USDT' : 'DEMO',
    legs: [],           // { id, side: 'a'|'b', k, old? }
    mode: 'express',
    stake: { DEMO: D.ACC.DEMO.stake, USDT: D.ACC.USDT.stake },
    bal: { DEMO: D.ACC.DEMO.bal, USDT: D.ACC.USDT.bal },
    agree: true,
    placed: null,       // { no, legs, mode, stake, acc, k, win }
    fresh: {},          // кэфы, которые только что сменились: короткая подсветка в линии
  };
  const kOf = (id, side) => { const mt = MATCH[id]; return side === 'a' ? mt.k1 : mt.k2; };
  if (state0 === 'two' || state0 === 'changed') {
    S.legs = [{ id: 'c1', side: 'a', k: 2.68 }, { id: 'c2', side: 'b', k: 2.46 }];
  }
  if (state0 === 'changed') {
    MATCH.c1.k1 = 2.50;
    S.legs[0].old = 2.68; S.legs[0].k = 2.50;
    S.fresh['c1a'] = 1;
  }
  if (state0 === 'placed') {
    S.legs = [];
    S.bal.DEMO -= 500;
    S.placed = { no: 'AYUZNP', legs: [{ id: 'c1', side: 'a', k: 2.68 }, { id: 'c2', side: 'b', k: 2.46 }], mode: 'express', stake: 500, acc: 'DEMO' };
  }
  document.documentElement.dataset.game = S.game;

  /* ---------- расчёт ---------- */
  const changed = () => S.legs.some((l) => l.old != null);
  const total = () => S.legs.reduce((a, l) => a * l.k, 1);
  function calc() {
    const n = S.legs.length, st = S.stake[S.acc];
    if (S.mode === 'single' && n > 1) return { cost: st * n, win: S.legs.reduce((a, l) => a + st * l.k, 0), k: null };
    const k = total();
    return { cost: st, win: st * k, k };
  }

  /* ---------- шапка: баланс выбранного счёта ---------- */
  function renderHead() {
    $('[data-head-bal]').textContent = money(S.bal[S.acc], S.acc);
    $('[data-head-cur]').textContent = S.acc;
  }

  /* ---------- вкладки игр ---------- */
  function count(g) { const G = D.GAMES[g]; return 1 + G.tours.reduce((a, t) => a + t.matches.length, 0); }
  function renderTabs() {
    $('#gtabs').innerHTML = ['cs2', 'dota', 'lol'].map((g) => {
      const n = count(g);
      return `<button class="gtab" type="button" data-game="${g}" aria-pressed="${g === S.game}">
        ${gmark(g)}<b>${D.GAMES[g].name}</b><small class="num">${n}<span class="gtab-w"> ${plural(n, 'матч', 'матча', 'матчей')}</span></small></button>`;
    }).join('');
  }

  /* ---------- линия ---------- */
  const picked = (id, side) => S.legs.some((l) => l.id === id && l.side === side);
  function odd(mt, side) {
    const k = side === 'a' ? mt.k1 : mt.k2, team = side === 'a' ? mt.a : mt.b;
    const nm = `<span class="nm">${logo(team, 20)}<span>${tn(team)}</span></span>`;
    if (mt.closed) return `<button class="odd odd--${side}" type="button" disabled aria-label="${tn(team)}: приём ставок закрыт">${nm}<span class="shut">${I('lock', 'ic ic--s')}закрыто</span></button>`;
    const on = picked(mt.id, side), fresh = S.fresh[mt.id + side] ? ' is-new' : '';
    return `<button class="odd odd--${side}${fresh}" type="button" data-pick="${mt.id}" data-side="${side}" aria-pressed="${on}" aria-label="Победа ${tn(team)}, коэффициент ${k2(k)}">${nm}<b class="num">${k2(k)}</b></button>`;
  }
  function row(mt) {
    const w = when(mt);
    return `<div class="row${mt.closed ? ' row--shut' : ''}">
      <a class="t" href="#"><b class="num">${mt.time}</b><span class="t-bo">BO${mt.bo}</span>${w ? `<small>${w}</small>` : ''}</a>
      <a class="team team--a" href="#">${logo(mt.a, 28)}<span>${tn(mt.a)}</span></a>
      ${odd(mt, 'a')}
      <span class="bo">BO${mt.bo}</span>
      ${odd(mt, 'b')}
      <a class="team team--b" href="#"><span>${tn(mt.b)}</span>${logo(mt.b, 28)}</a>
      <a class="more" href="#">+${mt.more}&nbsp;${plural(mt.more, 'рынок', 'рынка', 'рынков')}</a>
    </div>`;
  }
  const cols = '<span class="cl cl--a" aria-hidden="true">П1</span><span class="cl cl--b" aria-hidden="true">П2</span>';
  function renderLine() {
    const G = D.GAMES[S.game];
    $('#line-h').textContent = 'Матчи ' + G.name;
    let h = `<div class="grp grp--day"><div class="grp-h"><span class="grp-n"><span class="tag">Матч дня</span>${G.motd.tour}</span>${cols}</div>${row(MATCH[G.motd.match.id])}</div>`;
    G.tours.forEach((t) => {
      h += `<div class="grp"><div class="grp-h"><span class="grp-n">${t.name}</span>${cols}</div>${t.matches.map((mt) => row(MATCH[mt.id])).join('')}</div>`;
    });
    $('#line').innerHTML = h;
    $('#live-line').innerHTML = `<span>Сейчас ${plural(G.live, 'идёт', 'идут', 'идут')} ${G.live} ${plural(G.live, 'матч', 'матча', 'матчей')}, ставки на&nbsp;них закрыты</span>${I('chevron-right')}`;
    $('#results').innerHTML = G.results.map(([d, a, sa, sb, b, me]) => `<li class="rrow">
      <span class="rd">${d}</span>
      <span class="rm"><span class="ra${sa > sb ? ' w' : ''}">${tn(a)}</span><b class="rs num">${sa}&nbsp;:&nbsp;${sb}</b><span class="rb${sb > sa ? ' w' : ''}">${tn(b)}</span></span>
      <span class="rme">${me ? (me.win ? `<span class="pos">Твоя ставка сыграла, +${money(me.win, 'DEMO')}</span>` : 'Твоя ставка не&nbsp;сыграла') : ''}</span>
    </li>`).join('');
  }

  /* ---------- купон ---------- */
  function legHtml(l, removable) {
    const mt = MATCH[l.id], team = l.side === 'a' ? mt.a : mt.b;
    const day = mt.day ? DAY[mt.day] + ' ' : '';
    const k = l.old != null
      ? `<span class="k k--chg"><s class="num">${k2(l.old)}</s><span aria-hidden="true">→</span><b class="num">${k2(l.k)}</b></span>`
      : `<b class="k num">${k2(l.k)}</b>`;
    return `<li class="leg${l.old != null ? ' leg--chg' : ''}">
      <div class="leg-t"><b>Победа ${tn(team)}</b><small>${gmark(mt.game)}${tn(mt.a)} vs ${tn(mt.b)}, ${day}${mt.time}</small>${l.old != null ? '<small class="chg">Коэффициент изменился</small>' : ''}</div>
      ${k}
      ${removable ? `<button class="x" type="button" data-rm="${l.id}" aria-label="Убрать из купона">${I('x')}</button>` : ''}
    </li>`;
  }
  function renderSlip() {
    const el = $('#slip'), n = S.legs.length, cur = S.acc, A = D.ACC[cur];
    const head = (title, cnt, clear) => `<div class="slip-h">
      <h2 class="slip-tt">${title}${cnt ? ` <span class="cnt num">${cnt}</span>` : ''}</h2>
      ${clear ? '<button class="clear" type="button" data-clear>Очистить</button>' : ''}
      <button class="slip-x" type="button" data-sheet-close aria-label="Закрыть купон">${I('x')}</button>
    </div>`;

    if (S.placed) {
      const P = S.placed, k = P.legs.reduce((a, l) => a * l.k, 1);
      el.innerHTML = head('Купон', 0, false) + `<div class="slip-scroll"><div class="done">
        <p class="done-h">${I('check', 'ic ok')}<b>Ставка принята</b></p>
        <p class="done-no">Номер чека <b class="num">№&nbsp;${P.no}</b></p>
        <dl class="done-d">
          <div><dt>Экспресс</dt><dd>${P.legs.length} ${plural(P.legs.length, 'исход', 'исхода', 'исходов')}</dd></div>
          <div><dt>Сумма</dt><dd class="num">${money(P.stake, P.acc)} ${P.acc}</dd></div>
          <div><dt>Коэффициент</dt><dd class="num">${k2(k)}</dd></div>
          <div><dt>Возможный выигрыш</dt><dd class="num">${money(P.stake * k, P.acc)} ${P.acc}</dd></div>
        </dl>
        <ul class="legs legs--done">${P.legs.map((l) => legHtml(l, false)).join('')}</ul>
      </div></div>
      <div class="slip-foot slip-foot--done">
        <a class="btn btn--line" href="../v5/bets.html">В Мои ставки</a>
        <button class="btn btn--ink" type="button" data-new>Новая ставка</button>
      </div>`;
      return;
    }

    if (!n) {
      el.innerHTML = head('Купон', 0, false) + `<div class="slip-scroll"><div class="empty">
        <b>Купон пуст</b>
        <p>Нажми на коэффициент в&nbsp;строке матча, и&nbsp;исход появится здесь.</p>
      </div></div>`;
      return;
    }

    const c = calc(), chg = changed(), short = c.cost - S.bal[cur];
    const modeHtml = n > 1 ? `<fieldset class="mode"><legend class="sr">Как ставить</legend>
      <label class="opt"><input type="radio" name="mode" value="express" ${S.mode === 'express' ? 'checked' : ''}>
        <span class="opt-t"><b>Экспресс</b><small>Выигрыш, если сыграют все исходы</small></span><span class="opt-v num">кф ${k2(total())}</span></label>
      <label class="opt"><input type="radio" name="mode" value="single" ${S.mode === 'single' ? 'checked' : ''}>
        <span class="opt-t"><b>По отдельности</b><small>Каждый исход считается своей ставкой</small></span><span class="opt-v num">${n} ${plural(n, 'ставка', 'ставки', 'ставок')}</span></label>
    </fieldset>` : '';
    const acc = ['DEMO', 'USDT'].map((a) => `<button type="button" class="acc-o" data-acc="${a}" aria-pressed="${a === cur}"><span>${a}</span><b class="num">${money(S.bal[a], a)}</b></button>`).join('');
    const stakeL = S.mode === 'single' && n > 1 ? 'Сумма каждой ставки' : 'Сумма';
    let cta;
    if (chg) cta = '<button class="cta" type="button" data-accept><span>Принять новые кэфы</span></button>';
    else if (short > 0) cta = `<button class="cta" type="button" disabled><span>Не хватает ${money(short, cur)} ${cur}</span></button>`;
    else cta = `<button class="cta" type="button" data-place><span>${S.mode === 'single' && n > 1 ? 'Поставить ' + n + ' ' + plural(n, 'ставку', 'ставки', 'ставок') : n > 1 ? 'Поставить экспресс' : 'Поставить'}</span><span class="cta-sum num">${money(c.cost, cur)} ${cur}</span></button>`;
    const winL = S.mode === 'single' && n > 1 ? 'Выигрыш, если сыграют все' : 'Возможный выигрыш';

    el.innerHTML = head('Купон', n, true) + `<div class="slip-scroll">
      <ul class="legs">${S.legs.map((l) => legHtml(l, true)).join('')}</ul>
      <div class="slip-in">
        ${modeHtml}
        <div class="fld"><span class="fld-l">Счёт</span><div class="acc-s" role="group" aria-label="Счёт">${acc}</div></div>
        <div class="fld"><label class="fld-l" for="stake">${stakeL}</label>
          <div class="stake"><input id="stake" class="num" inputmode="decimal" value="${money(S.stake[cur], cur)}" autocomplete="off"><span>${cur}</span></div>
          <div class="quick">${A.quick.map((q) => `<button type="button" data-q="${q}" aria-pressed="${q === S.stake[cur]}" class="num">${money(q, cur)}</button>`).join('')}</div>
        </div>
      </div>
    </div>
    <div class="slip-foot">
      <div class="win"><span>${winL}</span><b class="num">${money(c.win, cur)} <small>${cur}</small></b></div>
      ${cta}
      <label class="agree"><input type="checkbox" data-agree ${S.agree ? 'checked' : ''}><span>Соглашаться на&nbsp;повышение кэфа</span></label>
    </div>`;
  }

  /* ---------- плашка купона на телефоне ---------- */
  function renderBar() {
    const b = $('#mbar'), n = S.legs.length;
    b.hidden = !n || !!S.placed;
    document.body.classList.toggle('has-bar', !b.hidden);
    if (b.hidden) return;
    const c = calc(), cur = S.acc;
    b.innerHTML = `<span class="mb-n"><b>Купон</b><span class="cnt num">${n}</span></span>
      ${c.k ? `<span class="mb-k">кф <b class="num">${k2(c.k)}</b></span>` : `<span class="mb-k">${n} ${plural(n, 'ставка', 'ставки', 'ставок')}</span>`}
      <span class="mb-w">выигрыш <b class="num">${money(c.win, cur)}</b></span>${I('chevron-up')}`;
  }

  function renderAll() { renderHead(); renderTabs(); renderLine(); renderSlip(); renderBar(); }

  /* ---------- шторка ---------- */
  function sheet(open) {
    document.body.classList.toggle('sheet-open', open);
    $('.sheet-bg').hidden = !open;
  }

  /* ---------- действия ---------- */
  document.addEventListener('click', (e) => {
    const t = e.target;
    const p = t.closest('[data-pick]');
    if (p) {
      const id = p.dataset.pick, side = p.dataset.side;
      if (S.placed) S.placed = null;
      const i = S.legs.findIndex((l) => l.id === id);
      if (i >= 0 && S.legs[i].side === side) S.legs.splice(i, 1);
      else if (i >= 0) S.legs[i] = { id, side, k: kOf(id, side) };
      else S.legs.push({ id, side, k: kOf(id, side) });
      S.fresh = {};
      renderLine(); renderSlip(); renderBar();
      return;
    }
    const g = t.closest('[data-game]');
    if (g && g.classList.contains('gtab')) {
      S.game = g.dataset.game; S.fresh = {};
      document.documentElement.dataset.game = S.game;
      const url = new URL(location.href); url.searchParams.set('game', S.game); history.replaceState(null, '', url);
      renderTabs(); renderLine();
      document.dispatchEvent(new CustomEvent('tilt:game', { detail: { game: S.game } }));
      return;
    }
    if (t.closest('[data-rm]')) { const id = t.closest('[data-rm]').dataset.rm; S.legs = S.legs.filter((l) => l.id !== id); renderLine(); renderSlip(); renderBar(); if (!S.legs.length) sheet(false); return; }
    if (t.closest('[data-clear]')) { S.legs = []; renderLine(); renderSlip(); renderBar(); sheet(false); return; }
    if (t.closest('[data-acc]')) { S.acc = t.closest('[data-acc]').dataset.acc; renderHead(); renderSlip(); renderBar(); return; }
    if (t.closest('[data-acc-cycle]')) { S.acc = S.acc === 'DEMO' ? 'USDT' : 'DEMO'; renderHead(); if (!S.placed) renderSlip(); renderBar(); return; }
    if (t.closest('[data-q]')) { S.stake[S.acc] = +t.closest('[data-q]').dataset.q; renderSlip(); renderBar(); return; }
    if (t.closest('[data-accept]')) { S.legs.forEach((l) => { delete l.old; }); renderSlip(); renderBar(); return; }
    if (t.closest('[data-place]')) {
      const c = calc();
      S.bal[S.acc] -= c.cost;
      const no = S.placed ? null : (Math.random().toString(36).slice(2, 8).toUpperCase().replace(/[^A-Z]/g, 'X'));
      S.placed = { no, legs: S.legs.slice(), mode: S.mode, stake: S.stake[S.acc], acc: S.acc };
      S.legs = [];
      renderHead(); renderLine(); renderSlip(); renderBar();
      return;
    }
    if (t.closest('[data-new]')) { S.placed = null; renderSlip(); renderBar(); sheet(false); return; }
    if (t.closest('#mbar')) { sheet(true); return; }
    if (t.closest('[data-sheet-close]')) { sheet(false); return; }
  });
  document.addEventListener('change', (e) => {
    if (e.target.name === 'mode') { S.mode = e.target.value; renderSlip(); renderBar(); }
    if (e.target.matches('[data-agree]')) S.agree = e.target.checked;
  });
  document.addEventListener('input', (e) => {
    if (e.target.id !== 'stake') return;
    const v = parseFloat(e.target.value.replace(/\s| /g, '').replace(',', '.'));
    S.stake[S.acc] = isFinite(v) ? v : 0;
    const c = calc(), w = $('.win b');
    if (w) w.innerHTML = `${money(c.win, S.acc)} <small>${S.acc}</small>`;
    $$('[data-q]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.q === S.stake[S.acc]));
    const cs = $('.cta-sum'); if (cs) cs.textContent = `${money(c.cost, S.acc)} ${S.acc}`;
    renderBar();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') sheet(false); });

  // иконки из разметки
  $$('[data-ic]').forEach((s) => { s.outerHTML = I(s.dataset.ic); });
  renderAll();
  if (Q.get('sheet') === '1' && (S.legs.length || S.placed)) sheet(true);
  window.TILT_V6 = S;
})();
