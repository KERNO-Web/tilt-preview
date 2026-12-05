/* TILT v4 — подключение сцены hero и отклика на ставку к странице.
   Движки — один источник: ../../lab/v4/scene.js и fx.js. Здесь только конфиг игр и перевод событий страницы.
   Стык с app.js: 'tilt:game' {game}, 'tilt:bet-placed' {amount, odds, legs, mode}, [data-balance][data-value],
   кнопка [data-cta], [data-sound-toggle] + body[data-sound]. После монтирования #scene[data-stage="on"]. */
(function () {
  'use strict';
  if (!window.TiltScene || !window.TiltFX) return;
  const $ = (s) => document.querySelector(s);
  const A = '../../art/official/';
  const section = $('#scene'), stage = $('#scene-stage'), motd = $('#motd');
  const SCENE_H = 760;   // --scene-h в v4.css

  /* Композиция: слева поверх сцены карточка «Матч дня», поэтому фигуры и слово живут в правой зоне.
     x, bottom, h у фигур и wordPos у слова — доли этой зоны. На телефоне зона — полоса над карточкой. */
  const GAMES = {
    cs2: {
      word: 'CS2', art: A + 'cs2-dust2.jpg', focus: [0.62, 0.5],
      // CT+T обрезаны ниже бедра: ставим ниже кадра, срез уходит за нижний край; тени подняты, очки остаются самым ярким
      cutout: A + 'cs2-ctt.png', cutoutFit: { x: 0.53, bottom: 1.14, h: 0.8 }, cutGamma: 0.62,
      hiHue: 18, hiTol: 24, wordPos: [0.5, 0.27],
      narrow: { cutoutFit: { x: 0.7, bottom: 1.12, h: 1.05 }, wordPos: [0.3, 0.4] },
      palette: { night: '#1F1711', accent: '#EE6A1F' },
    },
    dota: {
      word: 'DOTA 2', art: A + 'dota-bg.jpg', focus: [0.6, 0.45],
      // слово над плечами: голова и топор Акса закрывают его низ, буквы читаются
      cutout: A + 'dota-axe.png', cutoutFit: { x: 0.56, bottom: 1.04, h: 0.86 },
      hiHue: 4, hiTol: 14, wordPos: [0.5, 0.15],
      narrow: { cutoutFit: { x: 0.7, bottom: 1.04, h: 0.98 }, wordPos: [0.3, 0.4] },
      palette: { night: '#1E0F11', accent: '#C8232B' },
    },
    lol: {
      word: 'LOL', art: A + 'lol-bg.jpg', focus: [0.62, 0.45],
      // вихрь Люкс полупрозрачный: в вырезке мягко, в растре низкая альфа приглушена
      cutout: A + 'lol-lux-clean.png', cutoutFit: { x: 0.52, bottom: 1.0, h: 0.98 }, alphaClean: [0.1, 0.6],
      hiHue: 45, hiTol: 16, wordPos: [0.5, 0.38],
      narrow: { cutoutFit: { x: 0.7, bottom: 1.08, h: 1.12 }, wordPos: [0.3, 0.4] },
      palette: { night: '#18112C', accent: '#6B3FD9', word: '#D9B15A', hi: '#D9B15A' },
    },
    all: {
      // три игры равноправны: по герою от каждой, Акс впереди по центру; на телефоне места нет — один Акс
      word: 'TILT', art: null,
      cutout: [
        { src: A + 'cs2-ctt.png', x: 0.16, bottom: 1.12, h: 0.66, narrow: { hide: true } },
        { src: A + 'lol-lux-clean.png', x: 0.88, bottom: 1.0, h: 0.74, narrow: { hide: true } },
        { src: A + 'dota-axe.png', x: 0.47, bottom: 1.03, h: 0.76, narrow: { x: 0.7, bottom: 1.04, h: 0.98 } },
      ],
      alphaClean: [0.1, 0.6], cutGamma: 0.75, hiHue: 14, hiTol: 18, spread: 0.7, wordPos: [0.5, 0.26],
      narrow: { wordPos: [0.3, 0.4] },
      palette: { night: '#1B1D21', accent: '#D2401B', dots: '#4A4D55' },
    },
  };

  // зона фигур: справа от карточки (десктоп) или полоса над карточкой (телефон), в координатах сцены
  function zone(W, H, narrow) {
    const st = stage.getBoundingClientRect(), m = motd.getBoundingClientRect();
    if (narrow || W < 761) {
      const tabs = document.querySelector('#gtabs'), t = tabs ? tabs.getBoundingClientRect().bottom - st.top + 4 : 0;
      return { l: 0, r: W, t, b: Math.max(t + 200, m.top - st.top + 70) };
    }
    const l = Math.min(m.right - st.left + 16, W * 0.62);
    return { l, r: W, t: 0, b: Math.min(H, SCENE_H) };
  }

  const scene = TiltScene.mount(stage, {
    games: GAMES,
    game: document.documentElement.dataset.game || section.dataset.game || 'all',
    zone,
    pointerTarget: section,                       // расталкивание работает и вокруг карточки
    canvasH: (W) => (W < 761 ? 1300 : 1040),      // запас по высоте: карточка Dota/LoL растягивает секцию без пересборки
  });
  scene.ready.then(() => { section.dataset.stage = 'on'; });
  window.tiltScene = scene;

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
