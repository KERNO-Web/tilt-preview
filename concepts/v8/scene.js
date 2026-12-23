/* v8: герои и поле. На странице матча героев нет, там логотипы команд. Слушает 'tilt:scene' {game, id, a, b, share, side, colors}. */
(function () {
  'use strict';
  if (!document.getElementById('poster')) return;
  const A = '../../art/v8/';
  const ACC = { cs2: '#FF7A2A', dota: '#F0444B', lol: '#9C7FF0' };
  const CAST = { cs2: ['phoenix', 'darryl'], dota: ['juggernaut', 'bounty'], lol: ['jinx', 'twisted-fate'] };
  const $ = (s) => document.querySelector(s), ca = $('#fig-a'), cb = $('#fig-b'), poster = $('#poster');
  const field = Field.mount($('#field'), { horizon: .47, ink: TILT_THEME.ink() }); document.addEventListener('tilt:theme', () => field.set({ ink: TILT_THEME.ink(), now: true }));
  const figs = !ca ? [] : [Figure.mount(ca, { dir: 1, auto: true }), Figure.mount(cb, { dir: -1, auto: true })];
  let was = null;
  function edges() { const r = poster.getBoundingClientRect(); return { left: r.left, right: r.right }; }
  function paint(s) {
    const first = !was, turn = !first && was.game !== s.game;
    if (first || turn) {
      figs.forEach((f, i) => {
        const cv = i ? cb : ca, name = CAST[s.game][i];
        const put = () => { cv.dataset.hero = name; return f.load(A + name + '.webp', ACC[s.game]).then(() => cv.classList.add('is-on')); };
        cv.classList.remove('is-on'); if (turn) setTimeout(put, 240); else put();
      });
    }
    // на кого поставил, тот делает шаг вперёд; соперник отходит и теряет цвет
    poster.dataset.side = s.side;
    field.set(Object.assign({ share: s.share, side: s.side, accent: ACC[s.game], now: first }, edges()));
    if (!first && (turn || (s.side && s.side !== was.side))) { const e = edges(); field.pulse(turn ? (e.left + e.right) / 2 : s.side === 'a' ? e.left + 140 : e.right - 140); }
    was = s;
  }
  document.addEventListener('tilt:scene', (e) => paint(e.detail));
  if (window.TILT_SCENE) paint(window.TILT_SCENE);
  addEventListener('resize', () => field.set(edges()));
  if (matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)').matches) {
    let tx = 0, x = 0, raf = 0;
    const go = () => { raf = 0; x += (tx - x) * .09; poster.style.setProperty('--px', x.toFixed(3)); if (Math.abs(tx - x) > .004) raf = requestAnimationFrame(go); };
    addEventListener('pointermove', (e) => { tx = e.clientX / innerWidth * 2 - 1; raf = raf || requestAnimationFrame(go); }, { passive: true });
  }
  const pre = () => ca && Figure.preload(Object.values(CAST).flat().map((c) => A + c + '.webp'));
  (window.requestIdleCallback || setTimeout)(pre);
  window.TILT_STAGE = { field, figs };
})();
