/* TILT v6: живая сцена в баннере. Движок ../../lab/v6/hero.js: персонажи из точек, точки разлетаются от курсора,
   смена игры — камера пролетает по общей панораме. Здесь только рамка, куда сцена ставится.
   ПК: справа от карточки «Матч дня». Планшет и телефон: вся ширина над вкладками. */
(function () {
  'use strict';
  if (!window.TiltHero) return;
  const section = document.getElementById('poster'), stage = document.getElementById('poster-stage'), motd = document.getElementById('motd'), tabs = document.getElementById('gtabs'), mh = document.getElementById('mh');
  function zone(W, H) {
    const st = stage.getBoundingClientRect();
    if (mh) { const r = mh.getBoundingClientRect(); return W > 1100 ? { l: r.right - st.left, r: W, t: 0, b: H } : { l: 0, r: W, t: 0, b: H }; }   // страница матча
    const m = motd.getBoundingClientRect();
    if (m.width) return { l: m.right - st.left, r: W, t: 0, b: H };
    return { l: 0, r: W, t: 0, b: Math.max(60, tabs.getBoundingClientRect().top - st.top) };
  }
  const cv = document.createElement('canvas');
  cv.className = 'poster-canvas';
  stage.appendChild(cv);
  const hero = TiltHero.mount(stage, {
    canvas: cv, buttons: [], zone, pointerTarget: section, gameZ: 1, narrowZ: 0.6,
    narrowCy: { cs2: 330, dota: 330, lol: 370 },
    game: document.documentElement.dataset.game || 'cs2',
  });
  document.addEventListener('tilt:game', (e) => { hero.setGame(e.detail.game); });
  window.tiltScene = hero;
})();
