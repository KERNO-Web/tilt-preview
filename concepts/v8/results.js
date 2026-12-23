/* Итог ставки: выигрыш выезжает билетом на весь экран, проигрыш спокойной строкой. В макете один раз на браузер.
   Посмотреть ещё: ?win=1 (одна), ?win=many (несколько сразу), ?win=lost (проигрыш). */
(function () {
  'use strict';
  const C = window.TILT_CORE, T = window.TILT_TICKET, TC = window.TILT_TEAMS || {}, q = new URLSearchParams(location.search).get('win'), KEY = 'tilt:results-seen';
  let seen = false; try { seen = !!localStorage.getItem(KEY); } catch (e) { seen = true; }
  if (!C || !T || (!q && (seen || !C.isDemo() || ['state', 'sheet'].some((k) => new URLSearchParams(location.search).has(k))))) return;
  const X = { logo: (k, s) => `<i class="logo" style="--l:url(${C.ROOT}logos/${k}.png);--c:${(TC[k] || ['#15120F'])[0]};--z:${s}px" aria-hidden="true"></i>`, tn: C.tshort };
  const G = { cs2: '#FF7A2A', dota: '#F0444B', lol: '#9C7FF0' }, busy = () => document.hidden || document.body.classList.contains('sheet-open') || (document.activeElement && document.activeElement.matches('input,select,textarea'));
  const one = () => T.html({ title: 'Одиночная ставка', no: '482101', when: 'вчера в 20:20', st: 'won', stamp: 'Выиграла', stake: '2\u202F000', k: '1.42', winL: 'Выплата', win: '2\u202F840', cur: 'DEMO',
    legs: [{ game: 'cs2', a: 'vitality', b: 'furia', side: 'a', pick: 'Победа Vitality', k: 1.42, ev: 'IEM Katowice 2027', mid: { big: '2:0', small: 'итог' }, win: 'a', result: 'сыграл', st: 'won' }] }, X);
  const row = (g, t, s, v, st) => `<div class="bt-b bt-row bt-row--${st}" style="--g:${g ? G[g] : 'var(--q-slab)'}"><i>${g ? C.gmark(g) : '<b class="num">3</b>'}</i><span><b>${t}</b><small>${s}</small></span><b class="num">${v}</b></div>`;
  const many = () => `<div class="bt bt--sum bt--won" style="--g:var(--q-slab)"><div class="bt-b bt-top"><div class="bt-t"><b>Рассчитано</b><small>4 ставки</small></div></div>
    ${row('dota', 'Победа Spirit', 'Spirit vs Aurora', '+3\u202F120', 'won')}${row('cs2', 'Победа Vitality', 'Vitality vs FURIA', '+2\u202F840', 'won')}${row('', 'Экспресс из 3', 'FaZe, T1, Falcons', '+2\u202F405', 'won')}${row('cs2', 'Победа G2', 'G2 vs NAVI', 'не сыграла', 'lost')}
    <div class="bt-b bt-sum"><div class="bt-win"><small>Пришло на счёт</small><b class="num">8\u00A0365 <em>DEMO</em></b></div></div><div class="bt-stamp">Выигрыш</div></div>`;
  function win() {
    const d = document.createElement('dialog'), sum = q === 'many' ? 8365 : 2840; d.className = 'win-d'; d.tabIndex = -1; d.style.setProperty('--g', G.cs2); d.setAttribute('aria-labelledby', 'win-h');
    d.innerHTML = `<div class="win-in"><h2 id="win-h">${q === 'many' ? 'Сыграли 3 из 4' : 'Ставка сыграла'}</h2><div class="bt-box">${q === 'many' ? many() : one()}</div><div class="win-go"><a class="btn" href="bets.html">Мои ставки</a><button class="btn" type="button">Закрыть</button></div></div>`;
    document.body.append(d); d.showModal(); d.focus(); T.print(d.querySelector('.bt-box'));
    const done = () => { d.close(); d.remove(); const el = document.querySelector('[data-balance]'), c = document.querySelector('[data-cur]'), fx = window.TiltFX; if (!el || !fx || !c || c.textContent !== 'DEMO') return;
      const to = C.balance('DEMO'); if (!(to >= sum)) return; if (fx.css) fx.css(); fx.odometer(el, to - sum, to, { format: (v) => C.fmtAcc(v, 'DEMO') }); };
    d.querySelector('button.btn').addEventListener('click', done); d.addEventListener('cancel', (e) => { e.preventDefault(); done(); });
  }
  function quiet() {
    const d = document.createElement('div'); d.className = 'quiet'; d.setAttribute('role', 'status');
    d.innerHTML = `<p><span><b>Ставка не сыграла</b> Победа G2, 1\u202F500\u00A0DEMO</span></p><a class="btn" href="bets.html">Мои ставки</a><button class="quiet-x" type="button" aria-label="Закрыть">${C.I('x')}</button>`;
    document.body.append(d); d.querySelector('.quiet-x').addEventListener('click', () => d.remove());
  }
  const t = setInterval(() => { if (busy()) return; clearInterval(t); try { localStorage.setItem(KEY, '1'); } catch (e) { /* нет памяти */ } if (q === 'lost') quiet(); else win(); }, 900);
})();
