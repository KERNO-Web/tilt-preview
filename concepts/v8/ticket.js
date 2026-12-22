/* Билет: один вид в купоне и в «Моих ставках».
   TILT_TICKET.html({ no, when, legs:[{ game, a, b, side:'a'|'b'|'', pick, k, note, st }], stake, k, win, cur, kind, status }) → блоки .tk-b
   TILT_TICKET.print(el) — печатающая головка идёт сверху вниз, строки можно читать по ходу, в конце штамп. Клик допечатывает сразу. */
(function () {
  'use strict';
  const GC = { cs2: '#FF7A2A', dota: '#F0444B', lol: '#9C7FF0' };
  function bars(no) {
    let x = 0, h = ''; const q = (no + [...no].reverse().join('') + no + no).split('').map((d) => +d || 0);
    q.forEach((d, i) => { const w = 1 + (d % 3), g = 1 + ((d + i) % 2); h += `<rect x="${x}" width="${w}" height="30"/>`; x += w + g; });
    return `<svg class="tk-bars" viewBox="0 0 ${x} 30" preserveAspectRatio="none" aria-hidden="true">${h}</svg>`;
  }
  function html(t, X) {
    const g1 = t.legs.every((l) => l.game === t.legs[0].game) ? GC[t.legs[0].game] : '#15120F', dark = g1 === '#15120F';
    const leg = (l) => `<div class="tk-b tk-leg" style="--g:${GC[l.game]}">
        <div class="tk-vs${l.side ? ' tk-vs--' + l.side : ''}">${X.logo(l.a, 40)}${X.logo(l.b, 40)}</div>
        <div class="tk-p"><b>${l.pick}</b><small>${X.tn(l.a)} vs ${X.tn(l.b)}</small><small>${l.note}</small></div>
        <b class="tk-k num">${l.k.toFixed(2)}</b></div>`;
    return `<div class="tk${dark ? ' tk--mix' : ''}" style="--g:${g1}">
      <div class="tk-b tk-top"><b>${t.title}</b><span class="num">№ ${t.no}<br>${t.when}</span></div>
      ${t.legs.map(leg).join('')}
      <div class="tk-b tk-sum"><div class="tk-eq"><span><small>${t.stakeL || 'Ставка'}</small><b class="num">${t.stake}</b></span>${t.k ? `<i>×</i><span><small>${t.legs.length > 1 ? 'Общий коэф.' : 'Коэффициент'}</small><b class="num">${t.k}</b></span>` : ''}</div>
        <div class="tk-win"><small>${t.winL || 'Возможный выигрыш'}</small><b class="num">${t.win} <em>${t.cur}</em></b></div></div>
      <div class="tk-b tk-code">${bars(t.no)}</div>
      ${t.stamp ? `<div class="tk-stamp">${t.stamp}</div>` : ''}</div>`;
  }
  /* печать: каждая строка выходит отдельно и успевает прочитаться */
  async function print(box, { onStamp } = {}) {
    const tk = box.querySelector('.tk'), fx = window.TiltFX, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
    if (!tk) return; const H = tk.offsetHeight, ends = [...tk.querySelectorAll('.tk-b')].map((b) => b.offsetTop + b.offsetHeight), st = tk.querySelector('.tk-stamp');
    const scroll = box.closest('.slip-scroll');
    if (still) {   // анимации в системе выключены: без движения, строки просто проявляются по очереди
      const bl = [...tk.querySelectorAll('.tk-b'), ...(st ? [st] : [])];
      bl.forEach((b, i) => b.animate([{ opacity: 0 }, { opacity: 0, offset: i * 420 / (i * 420 + 260) }, { opacity: 1 }], { duration: i * 420 + 260, fill: 'backwards' }));
      setTimeout(() => { if (fx && fx.snd && box.isConnected) { fx.snd.stamp(); fx.snd.receipt(); } if (onStamp) onStamp(); }, bl.length * 420); return;
    }
    let skip = false, y = 0; const jump = () => { skip = true; }; box.addEventListener('click', jump);
    const feed = (v) => { y = v; box.style.height = v + 'px'; if (scroll) scroll.scrollTop = scroll.scrollHeight; };
    const wait = (ms) => new Promise((r) => { const t0 = performance.now(); (function f(n) { skip || n - t0 >= ms ? r() : requestAnimationFrame(f); })(t0); });
    box.classList.add('is-print'); if (st) st.style.opacity = 0; feed(0); await wait(180);
    for (const to of ends) {
      if (!box.isConnected) return; const from = y, ms = Math.max(280, (to - from) * 5.6); if (fx && fx.snd && !skip) fx.snd.feed(ms);
      await new Promise((r) => { const t0 = performance.now(); (function f(n) { const k = skip ? 1 : Math.min(1, (n - t0) / ms); feed(from + (to - from) * k); k < 1 && box.isConnected ? requestAnimationFrame(f) : r(); })(t0); });
      await wait(150);
    }
    box.classList.remove('is-print'); box.style.height = ''; if (scroll) scroll.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' }); box.removeEventListener('click', jump);
    if (st) { st.style.opacity = ''; if (!still) st.animate([{ transform: 'rotate(-8deg) scale(1.9)', opacity: 0 }, { transform: 'rotate(-8deg) scale(.94)', opacity: 1, offset: .6 }, { transform: 'rotate(-8deg) scale(1)', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.3,.7,.3,1)' }); if (fx && fx.snd) { fx.snd.stamp(); setTimeout(() => fx.snd.receipt(), 140); } }
    if (onStamp) onStamp();
  }
  window.TILT_TICKET = { html, print, GC };
})();
