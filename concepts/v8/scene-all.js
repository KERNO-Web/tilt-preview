/* «Все матчи»: поле точек за заголовком и знаки игр, напечатанные точками. Слушает 'tilt:all' {игра или ''} */
(function () {
  'use strict';
  const ACC = { cs2: '#FF7A2A', dota: '#F0444B', lol: '#9C7FF0' }, $ = (s) => document.querySelector(s), gc = $('#all-fig');
  const field = Field.mount($('#field'), { horizon: .42 }), fig = Figure.mount(gc, { dir: -1, awake: false, tint: true, paper: '', fade: .2, step: innerWidth < 760 ? 4 : 6, repel: 90, ink: '#15120F' });
  function draw(L) { const c = document.createElement('canvas'); c.width = 600 + 750 * (L.length - 1); c.height = 600; const x = c.getContext('2d'); x.scale(25, 25); L.forEach((g) => { x.fill(new Path2D(TILT_GICON[g]), 'evenodd'); x.translate(30, 0); }); return c.toDataURL(); }
  let first = true;
  function paint(g) { field.set({ share: 72, side: '', accent: ACC[g || 'cs2'], now: first, left: 0, right: innerWidth }); first = false; gc.classList.remove('is-on'); fig.load(draw(g ? [g] : ['cs2', 'dota', 'lol']), ACC[g || 'cs2']).then(() => gc.classList.add('is-on')); }
  document.addEventListener('tilt:all', (e) => paint(e.detail)); addEventListener('resize', () => field.set({ left: 0, right: innerWidth }));
  paint(window.TILT_SCENE_G || '');
})();
