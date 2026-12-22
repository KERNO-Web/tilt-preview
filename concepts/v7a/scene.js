/* TILT v7a: живая сцена в баннере 200 px. Движок ../../lab/v6/hero.js (не менять): герои из точек, точки
   расходятся от курсора, смена игры — пролёт камеры по панораме.
   Сцена всегда не уже 720 px (.poster-stage), чтобы движок оставался в «широком» кадре и на телефоне:
   герои крупно, по грудь. Лишнее справа прячет баннер. */
(function () {
  'use strict';
  if (!window.TiltHero) return;
  const section = document.getElementById('poster'), stage = document.getElementById('poster-stage');
  /* центр кадра: на компьютере оба героя правее текста, в узком баннере один герой у правого края */
  const PHONE = { cs2: 0.93, dota: 0.92, lol: 1.0 };
  function zone(W, H, narrow, st) {
    const w = section.clientWidth;
    if (w < 620) { const c = w * (PHONE[st] || 0.95); return { l: c - 60, r: c + 60, t: 0, b: H }; }
    return { l: Math.max(410, w * 0.515), r: w, t: 0, b: H };
  }
  const AWAY = { cx: 9000 };   // огромное слово с названием игры за кадром: в полосе 200 px оно обрезано и мешает героям
  const cv = document.createElement('canvas');
  cv.className = 'poster-canvas';
  stage.appendChild(cv);
  const hero = TiltHero.mount(stage, {
    canvas: cv, buttons: [], zone, pointerTarget: section, gameZ: 1.5,
    wide: {
      cs2: { word: AWAY, z: 1.5, cy: 275, dx: 40, maskDx: -20, figDx: 10 },
      dota: { word: AWAY, z: 1.5, cy: 262, dx: 30 },
      lol: { word: AWAY, z: 1.62, cy: 250, dx: 30, maskDx: -10, figDx: -10 },
    },
    game: document.documentElement.dataset.game || 'cs2',
  });
  document.addEventListener('tilt:game', (e) => { hero.setGame(e.detail.game); });
  window.tiltScene = hero;
})();
