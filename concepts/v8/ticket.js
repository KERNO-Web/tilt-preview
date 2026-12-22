/* Билет: один вид в купоне и в «Моих ставках».
   TILT_TICKET.html({ no, when, legs:[{ game, a, b, side:'a'|'b'|'', pick, k, ev, mid:{big,small,live,txt}, win:'a'|'b', result, st }], stake, k, win, cur, kind, status }) → блоки .bt-b
   TILT_TICKET.print(el) — печатающая головка идёт сверху вниз, строки можно читать по ходу, в конце штамп. Клик допечатывает сразу. */
(function () {
  'use strict';
  const GC = { cs2: '#FF7A2A', dota: '#F0444B', lol: '#9C7FF0' };
  function bars(no) {
    let x = 0, h = ''; const q = (no + [...no].reverse().join('') + no + no).split('').map((d) => +d || 0);
    q.forEach((d, i) => { const w = 1 + (d % 3), g = 1 + ((d + i) % 2); h += `<rect x="${x}" width="${w}" height="30"/>`; x += w + g; });
    return `<svg class="bt-bars" viewBox="0 0 ${x} 30" preserveAspectRatio="none" aria-hidden="true">${h}</svg>`;
  }
  function html(t, X) {
    const nb = (v) => String(v).replace(/\u202F/g, '\u00A0'); t = Object.assign({}, t, { stake: nb(t.stake), win: nb(t.win) });   // узкий пробел в Unbounded почти не виден
    const g1 = t.legs.every((l) => l.game === t.legs[0].game) ? GC[t.legs[0].game] : '#15120F', dark = g1 === '#15120F';
    const GN = { cs2: 'CS2', dota: 'Dota 2', lol: 'LoL' }, games = [...new Set(t.legs.map((l) => l.game))], one = games.length === 1, many = t.legs.length > 1, SHOW = 3;
    const coin = (c) => (window.TILT_COIN ? TILT_COIN(c, 30, '../v5/') : ''), gm = (g) => `<svg class="gmark" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${TILT_GICON[g]}"/></svg>`;
    const cup = `<i class="bt-cup" title="Победитель"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TILT_ICONS.trophy}</svg></i>`;
    /* команды лицом к лицу: полоса краской игры — на кого поставил, кубок — кто победил */
    const tm = (l, sd) => `<span class="bt-tm bt-tm--${sd}${l.side === sd ? ' is-pick' : ''}${l.win && l.win !== sd ? ' is-out' : ''}">${l.win === sd ? cup : ''}${X.logo(l[sd], many ? 34 : 54)}<b>${X.tn(l[sd])}</b>${l.win === sd ? '<span class="sr">, победитель</span>' : ''}</span>`;
    const leg = (l, i) => { const duel = `${tm(l, 'a')}<span class="bt-mid${l.mid.live ? ' is-live' : ''}"><b class="${l.mid.txt ? 'is-txt' : 'num'}">${l.mid.big}</b>${l.mid.small ? `<span>${l.mid.small}</span>` : ''}</span>${tm(l, 'b')}`;
      return `<div class="bt-b bt-leg" style="--g:${GC[l.game]}"${fold && i >= SHOW ? ' hidden' : ''}>
        <p class="bt-g">${one ? '' : `<span class="bt-gm">${gm(l.game)}${GN[l.game]}</span>`}<span>${l.ev || ''}</span></p>
        ${l.href ? `<a class="bt-duel" href="${l.href}">${duel}</a>` : `<div class="bt-duel">${duel}</div>`}
        <div class="bt-pick"><span><small${l.result && l.st ? ` class="is-${l.st}"` : ''}>Твой выбор${l.result ? ' ' + l.result : ''}</small><b>${l.pick}</b></span><b class="bt-k num">${l.k.toFixed(2)}</b></div></div>`; };
    const fold = !!t.fold && t.legs.length > SHOW + 1, rest = t.legs.length - SHOW, w = rest % 10 === 1 && rest % 100 !== 11 ? 'исход' : rest % 10 > 1 && rest % 10 < 5 && (rest % 100 < 10 || rest % 100 > 20) ? 'исхода' : 'исходов';
    return `<div class="bt${dark ? ' bt--mix' : ''}${many ? ' bt--many' : ''}${t.st ? ' bt--' + t.st : ''}" style="--g:${g1}">
      <div class="bt-b bt-top"><div class="bt-t">${one ? `<b>${gm(games[0])}${GN[games[0]]}</b><small>${t.title}</small>` : `<b>${t.title}</b><small>${games.map((g) => GN[g]).join(', ')}</small>`}</div><span class="bt-no num">№ ${t.no}<br>${t.when}</span></div>
      ${t.legs.map(leg).join('')}${fold ? `<button class="bt-more" type="button" data-bt-more>Ещё ${rest} ${w}</button>` : ''}
      <div class="bt-b bt-sum"><div class="bt-eq"><span><small>${t.stakeL || 'Ставка'}</small><b class="num">${t.stake}</b></span>${t.k ? `<i>×</i><span><small>${t.kL ? t.kL : t.legs.length > 1 ? 'Общий коэф.' : 'Коэффициент'}</small><b class="num">${t.k}</b></span>` : ''}</div>
        <div class="bt-win"><small>${t.winL || 'Возможный выигрыш'}</small><b class="num${longSum(t.win)}">${t.st === 'lost' ? '' : coin(t.cur)}${t.win} <em>${t.cur}</em></b></div></div>
      <div class="bt-b bt-code">${bars(t.no)}</div>
      ${t.stamp ? `<div class="bt-stamp">${t.stamp}</div>` : ''}</div>`;
  }
  const longSum = (v) => (String(v).length > 13 ? ' is-xl' : String(v).length > 9 ? ' is-long' : '');   // чем длиннее сумма, тем мельче
  /* печать: каждая строка выходит отдельно и успевает прочитаться */
  async function print(box, { onStamp } = {}) {
    const tk = box.querySelector(".bt"), fx = window.TiltFX, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
    if (!tk) return; const H = tk.offsetHeight, ends = [...tk.querySelectorAll('.bt-b')].map((b) => b.offsetTop + b.offsetHeight), st = tk.querySelector('.bt-stamp');
    const scroll = box.closest('.slip-scroll');
    /* вся печать: один исход выходит спокойно, каждый следующий добавляет чуть-чуть, иначе экспресс из десяти печатался бы 12 секунд */
    const all = 2700 + 80 * Math.max(0, ends.length - 4), slow = ends.map((to, i) => Math.max(280, (to - (ends[i - 1] || 0)) * 5.6)), pace = Math.min(1, all / slow.reduce((n, ms) => n + ms + 150, 0));
    if (still) {   // анимации в системе выключены: без движения, строки просто проявляются по очереди
      const bl = [...tk.querySelectorAll('.bt-b'), ...(st ? [st] : [])];
      const step = Math.min(420, all / bl.length);
      bl.forEach((b, i) => b.animate([{ opacity: 0 }, { opacity: 0, offset: i * step / (i * step + 260) }, { opacity: 1 }], { duration: i * step + 260, fill: 'backwards' }));
      setTimeout(() => { if (fx && fx.snd && box.isConnected) { fx.snd.stamp(); fx.snd.receipt(); } if (onStamp) onStamp(); }, bl.length * step); return;
    }
    let skip = false, y = 0; const jump = () => { skip = true; }; box.addEventListener('click', jump);
    const feed = (v) => { y = v; box.style.height = v + 'px'; if (scroll) scroll.scrollTop = scroll.scrollHeight; };
    const wait = (ms) => new Promise((r) => { const t0 = performance.now(); (function f(n) { skip || n - t0 >= ms ? r() : requestAnimationFrame(f); })(t0); });
    box.classList.add('is-print'); if (st) st.style.opacity = 0; feed(0); await wait(180);
    for (const [i, to] of ends.entries()) {
      if (!box.isConnected) return; const from = y, ms = slow[i] * pace; if (fx && fx.snd && !skip) fx.snd.feed(ms);
      await new Promise((r) => { const t0 = performance.now(); (function f(n) { const k = skip ? 1 : Math.min(1, (n - t0) / ms); feed(from + (to - from) * k); k < 1 && box.isConnected ? requestAnimationFrame(f) : r(); })(t0); });
      await wait(150 * pace);
    }
    box.classList.remove('is-print'); box.style.height = ''; if (scroll) scroll.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' }); box.removeEventListener('click', jump);
    if (st) { st.style.opacity = ''; if (!still) st.animate([{ transform: 'rotate(-8deg) scale(1.9)', opacity: 0 }, { transform: 'rotate(-8deg) scale(.94)', opacity: 1, offset: .6 }, { transform: 'rotate(-8deg) scale(1)', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.3,.7,.3,1)' }); if (fx && fx.snd) { fx.snd.stamp(); setTimeout(() => fx.snd.receipt(), 140); } }
    if (onStamp) onStamp();
  }
  document.addEventListener('click', (e) => { const m = e.target.closest('[data-bt-more]'); if (m) { m.closest('.bt').querySelectorAll('.bt-leg[hidden]').forEach((l) => { l.hidden = false; }); m.remove(); } });
  window.TILT_TICKET = { html, print, GC, longSum };
})();
