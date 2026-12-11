/* TILT v6: полоса постера. Движок тот же, что в v5 (../../lab/v5/hero.js), точки расходятся от курсора.
   Компьютер: полоса 300 px, слева столбик вкладок, зона с персонажем справа от него.
   Телефон: полоса 140 px, вкладки по трети ширины внизу, персонаж над ними.
   У Dota и LoL на ПК два плана, как у CS2: крупный план у вкладок (juggface / jinxface) и фигура справа, между ними слово игры.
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
    // кадр каждой игры на компьютере: наезд z, центр кадра по высоте cy и сдвиг dx (единицы мира движка)
    // подбор без правки кода: ?dz= ?dcy= ?ddx= (Dota) и ?lz= ?lcy= ?ldx= (LoL)
    wide: {
      cs2: Q.has('cws') ? { word: { s: num('cws', 1), cx: num('cwx', 10), cy: num('cwy', 215) } } : undefined,
      dota: { z: num('dz', 1.1), cy: num('dcy', 345), dx: num('ddx', 0), figDx: num('dfx', 700), word: { s: num('dws', 1.5), cx: num('dwx', 200), cy: num('dwy', 330) },
        mask: Q.get('dm') === '0' ? undefined : { src: 'juggface', cx: num('dmx', -730), top: num('dmt', -110), h: num('dmh', 900), fade: { b: 0.38, l: 0.16 } } },
      lol: { z: num('lz', 0.85), cy: num('lcy', 480), dx: num('ldx', 0), figDx: num('lfx', 950), word: { s: num('lws', 1.5), cx: num('lwx', 200), cy: num('lwy', 440) },
        mask: Q.get('lm') === '0' ? undefined : { src: 'jinxface', cx: num('lmx', -830), top: num('lmt', -160), h: num('lmh', 1000), fade: { b: 0.38, l: 0.16 } } },
    },
    narrowCy: { cs2: 130 + ncy, dota: num('ndy', 90) + ncy, lol: num('nly', 290) + ncy },
    game: document.documentElement.dataset.game || 'cs2',
  });
  section.dataset.stage = 'on';
  document.addEventListener('tilt:game', (e) => { const g = e.detail && e.detail.game; if (g) hero.setGame(g); });
  window.tiltScene = hero;
})();
