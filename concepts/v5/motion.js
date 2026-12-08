/* TILT v5 — подключение hero-постера и отклика на ставку к странице.
   Движки — один источник: ../../lab/v5/hero.js и ../../lab/v5/fx.js. Здесь только конфиг игр и перевод событий страницы.
   Стык с app.js: 'tilt:game' {game}, 'tilt:bet-placed' {amount, odds, legs, mode}, [data-balance][data-value],
   кнопка [data-cta], [data-sound-toggle] + body[data-sound]. После монтирования #scene[data-stage="on"]. */
(function () {
  'use strict';
  if (!window.TiltHero || !window.TiltFX) return;
  const $ = (s) => document.querySelector(s);
  const section = $('#scene'), stage = $('#scene-stage'), motd = $('#motd');

  /* v5: hero-постер (../../lab/v5/hero.js). Карточка «Матч дня» слева поверх сцены, поэтому
     зона с героями ставится в рамку справа от карточки; на телефоне — полоса между вкладками и карточкой. */
  function zone(W, H, narrow) {
    const st = stage.getBoundingClientRect(), m = motd.getBoundingClientRect();
    if (narrow) {
      const tabs = document.querySelector('#gtabs'), t = tabs ? tabs.getBoundingClientRect().bottom - st.top : 0;
      return { l: 0, r: W, t, b: Math.max(t + 220, m.top - st.top + 90) };
    }
    const l = Math.min(m.right - st.left + 16, W * 0.5);
    return { l, r: W, t: 0, b: H, card: m.right - st.left };
  }
  const cv = document.createElement('canvas');
  cv.className = 'scene-canvas'; cv.setAttribute('aria-hidden', 'true');
  stage.appendChild(cv);
  // верхний слой: персонаж заходит на правый край карточки (только компьютер, клики проходят насквозь)
  const over = document.createElement('canvas');
  over.className = 'scene-over'; over.setAttribute('aria-hidden', 'true');
  section.appendChild(over);
  const hero = TiltHero.mount(stage, {
    canvas: cv, overlay: over, buttons: [], zone, pointerTarget: section, gameZ: 0.78, narrowCy: { cs2: 330, dota: 450, lol: 540 },
    game: document.documentElement.dataset.game || section.dataset.game || 'cs2',
  });
  section.dataset.stage = 'on';
  document.addEventListener('tilt:game', (e) => { const g = e.detail && e.detail.game; if (g) hero.setGame(g); });
  window.tiltScene = hero;

  /* прогноз: событие страницы → чек из терминала купона + одометр баланса.
     Если купон не на экране (прогноз из Матча дня), сначала подводим к нему: на десктопе прокрутка, на телефоне — шторка. */
  const money = (n) => Math.round(n).toLocaleString('ru-RU').replace(/\s/g, ' ');
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.dataset.motion === 'off';
  async function showSlip(slip) {
    if (innerWidth <= 1100) {
      if (!document.body.classList.contains('sheet-open')) { document.body.classList.add('sheet-open'); const bg = $('.sheet-bg'); if (bg) bg.hidden = false; await new Promise((r) => setTimeout(r, 320)); }
      return;
    }
    const r = slip.getBoundingClientRect();
    if (r.top >= 70 && r.bottom <= innerHeight) return;
    slip.scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block: 'center' });
    await new Promise((res) => setTimeout(res, still() ? 0 : 520));
  }
  document.addEventListener('tilt:bet-placed', async (e) => {
    const d = e.detail || {};
    if (d.buttonEl || d.slipEl) return;           // полные опции fx.js обработает сам
    const slip = $('#slip'), bal = $('[data-balance]'), to = +bal.dataset.value, amount = +d.amount || 0;
    const legs = (d.legs || []).map((l) => ({ match: l.vs || l.match, pick: 'Победа ' + l.pick, odds: +l.odds, game: l.game, gameName: l.gameName, mark: l.mark, ev: l.ev, stage: l.stage, when: l.when }));
    const single = Array.isArray(d.odds);
    const each = single ? amount / Math.max(1, legs.length) : amount;
    const payout = single ? legs.reduce((a, l) => a + each * l.odds, 0) : amount * (+d.odds || 1);
    await showSlip(slip);
    TiltFX.betPlaced({
      slipEl: slip, buttonEl: $('[data-cta]'), triggerEl: d.source === 'motd' ? $('[data-motd-bet]') : null,
      balanceEl: bal, from: to + amount, to, format: (v) => (window.TILT_CORE && TILT_CORE.fmtAcc ? TILT_CORE.fmtAcc(v) : money(v)), currency: d.currency,
      ticket: { legs, odds: single ? d.odds : +d.odds, amount, payout: Math.round(payout) },
    }).then(() => {
      // вернуть кнопкам актуальное состояние (app.js перерисует купон по input)
      const st = $('#stake'); if (st) st.dispatchEvent(new Event('input', { bubbles: true }));
    });
  });

  /* звук: кнопка в шапке переключает body[data-sound] (app.js), мы синхронизируем движок */
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-sound-toggle]')) TiltFX.sound(document.body.dataset.sound !== 'off');
  });
})();
