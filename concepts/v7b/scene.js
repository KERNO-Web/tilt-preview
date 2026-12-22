/* TILT v7b: сцена во всю ширину. Герои по бокам, матч дня посередине, низ растворяется в фоне страницы (маска в v7.css).
   Точки разлетаются от курсора, смена игры: камера пролетает к следующей паре. Движок hero.js лежит рядом. */
(function () {
  'use strict';
  if (!window.TiltHero) return;
  const section = document.getElementById('poster'), stage = document.getElementById('poster-stage'), motd = document.getElementById('motd');
  const cv = document.createElement('canvas');
  cv.className = 'poster-canvas';
  stage.appendChild(cv);
  const hero = TiltHero.mount(stage, {
    canvas: cv, buttons: [], pointerTarget: section, gameZ: 1,
    half: () => (innerWidth <= 900 ? 70 : motd.getBoundingClientRect().width / 2),
    zone: (W, H) => ({ l: 0, r: W, t: 0, b: H }),
    game: document.documentElement.dataset.game || 'cs2',
  });
  document.addEventListener('tilt:game', (e) => { hero.setGame(e.detail.game); });
  window.tiltScene = hero;
})();
