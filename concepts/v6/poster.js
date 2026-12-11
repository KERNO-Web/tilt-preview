/* TILT v6: полоса постера. Движок тот же, что в v5 (../../lab/v5/hero.js), точки расходятся от курсора.
   Компьютер: полоса 300 px, слева столбик вкладок, зона с персонажем справа от него.
   Телефон: полоса 140 px, вкладки по трети ширины внизу, персонаж над ними.
   Подбор кадра без правки кода: ?gz= (наезд на ПК), ?nz= и ?ncy= (наезд и сдвиг по высоте на телефоне). */
(function () {
  'use strict';
  if (!window.TiltHero) return;
  const Q = new URLSearchParams(location.search);
  const section = document.getElementById('poster'), stage = document.getElementById('poster-stage');
  const tabs = document.getElementById('gtabs');
  const num = (k, d) => { const v = parseFloat(Q.get(k)); return isFinite(v) ? v : d; };
  const ncy = num('ncy', 0);

  function zone(W, H, narrow) {
    const st = stage.getBoundingClientRect(), tb = tabs.getBoundingClientRect();
    if (narrow) return { l: 0, r: W, t: 0, b: Math.max(60, tb.top - st.top) };
    const l = tb.right - st.left + 24;
    return { l, r: W, t: 0, b: H, card: tb.right - st.left };
  }
  const cv = document.createElement('canvas');
  cv.className = 'poster-canvas'; cv.setAttribute('aria-hidden', 'true');
  stage.appendChild(cv);
  const hero = TiltHero.mount(stage, {
    canvas: cv, buttons: [], zone, pointerTarget: section,
    gameZ: num('gz', 1.5), narrowZ: num('nz', 0.8),
    narrowCy: { cs2: 130 + ncy, dota: 160 + ncy, lol: 250 + ncy },
    game: document.documentElement.dataset.game || 'cs2',
  });
  section.dataset.stage = 'on';
  document.addEventListener('tilt:game', (e) => { const g = e.detail && e.detail.game; if (g) hero.setGame(g); });
  window.tiltScene = hero;
})();
