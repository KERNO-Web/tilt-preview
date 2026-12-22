/* «Все матчи»: герои всех игр перед заголовком, поле трёх цветов. Состав и места — в разметке (matches.html). */
(function () {
  'use strict';
  const box = document.getElementById('crew'); if (!box) return;
  const ACC = { cs2: '#FF7A2A', dota: '#F0444B', lol: '#9C7FF0' }, field = Field.mount(document.getElementById('field'), { horizon: .5 });
  const edges = () => { const r = box.getBoundingClientRect(); return { left: r.left, right: r.right }; };
  field.set(Object.assign({ side: '', accent: ACC.cs2, three: [ACC.dota, ACC.cs2, ACC.lol], now: true }, edges())); addEventListener('resize', () => field.set(edges()));
  box.querySelectorAll('.man').forEach((c) => { const f = Figure.mount(c, { dir: 1, auto: true }); f.load('../../art/v8/' + c.dataset.hero + '.webp', ACC[c.dataset.g]).then(() => c.classList.add('is-on')); });
  if (!matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)').matches) return;
  let to = 0, x = 0, raf = 0;
  const go = () => { raf = 0; x += (to - x) * .09; box.style.setProperty('--px', x.toFixed(3)); if (Math.abs(to - x) > .004) raf = requestAnimationFrame(go); };
  addEventListener('pointermove', (e) => { to = e.clientX / innerWidth * 2 - 1; raf = raf || requestAnimationFrame(go); }, { passive: true });
})();
