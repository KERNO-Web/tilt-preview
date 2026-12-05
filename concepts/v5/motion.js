/* TILT v5 — подключение hero-постера и отклика на ставку к странице.
   Движки — один источник: ../../lab/v4/scene.js и fx.js. Здесь только конфиг игр и перевод событий страницы.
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
  const hero = TiltHero.mount(stage, {
    canvas: cv, buttons: [], zone, pointerTarget: section, gameZ: 0.78, narrowCy: { all: 330, cs2: 330, dota: 450, lol: 540 },
    game: document.documentElement.dataset.game || section.dataset.game || 'all',
  });
  section.dataset.stage = 'on';
  document.addEventListener('tilt:game', (e) => { const g = e.detail && e.detail.game; if (g) hero.setGame(g); });
  window.tiltScene = hero;

  /* ставка: событие страницы → билет в купоне + одометр баланса */
  const money = (n) => Math.round(n).toLocaleString('ru-RU').replace(/\s/g, ' ');
  document.addEventListener('tilt:bet-placed', (e) => {
    const d = e.detail || {};
    if (d.buttonEl || d.slipEl) return;           // полные опции fx.js обработает сам
    const bal = $('[data-balance]'), to = +bal.dataset.value, amount = +d.amount || 0;
    const legs = (d.legs || []).map((l) => ({ match: l.vs || l.match, pick: 'Победа · ' + l.pick, odds: +l.odds }));
    const single = Array.isArray(d.odds);
    const each = single ? amount / Math.max(1, legs.length) : amount;
    const payout = single ? legs.reduce((a, l) => a + each * l.odds, 0) : amount * (+d.odds || 1);
    TiltFX.betPlaced({
      slipEl: $('#slip'), buttonEl: $('[data-cta]'), balanceEl: bal, from: to + amount, to, format: money,
      ticket: { legs, odds: single ? d.odds : +d.odds, amount, payout: Math.round(payout) },
    }).then(() => {
      // вернуть кнопке актуальное состояние купона (app.js перерисует его по input)
      const st = $('#stake'); if (st) st.dispatchEvent(new Event('input', { bubbles: true }));
    });
  });

  /* звук: кнопка в шапке переключает body[data-sound] (app.js), мы синхронизируем движок */
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-sound-toggle]')) TiltFX.sound(document.body.dataset.sound !== 'off');
  });
})();
