/* v8: герои и поле. Слушает 'tilt:scene' {game, id, a, b, share, side, colors}. */
(function () {
  'use strict';
  const A = '../../art/v8/', L = (k) => `../v5/logos/${k}.png`;
  const ACC = { cs2: '#FF7A2A', dota: '#F0444B', lol: '#9C7FF0' };
  // у каждого героя своё место под логотип команды: жилет, карточка, доска, карта. Координаты в пикселях рисунка
  const CAST = {
    cs2: [
      { src: 'phoenix', sign: { x: 556, y: 632, size: 168, paper: '#EDE9E3', cover: [[450, 577], [470, 556], [512, 526], [532, 533], [592, 536], [628, 560], [664, 605], [664, 676], [628, 716], [596, 727], [568, 727], [538, 716], [474, 684], [450, 648]] } },
      { src: 'sas', sign: { x: 502, y: 268, size: 76, cover: [[434, 228], [570, 228], [570, 308], [434, 308]] } }],
    dota: [
      { src: 'juggernaut' },
      { src: 'pudge', sign: { x: 246, y: 806, size: 132, rot: -2 } }],
    lol: [
      { src: 'jinx' },
      { src: 'twisted-fate', sign: { x: 126, y: 172, size: 92, rot: -20, cover: [[60, 140], [144, 102], [184, 212], [150, 226], [132, 246], [104, 252]] } }],
  };
  const $ = (s) => document.querySelector(s), ca = $('#fig-a'), cb = $('#fig-b'), poster = $('#poster');
  const field = Field.mount($('#field'), { horizon: .47 });
  const figs = [Figure.mount(ca, { dir: 1, auto: true, awake: true }), Figure.mount(cb, { dir: -1, auto: true, awake: true })];
  let was = null;
  function edges() { const r = poster.getBoundingClientRect(); return { left: r.left, right: r.right }; }
  function paint(s) {
    const first = !was, turn = !first && was.game !== s.game;
    if (first || turn || was.id !== s.id) {
      figs.forEach((f, i) => {
        const c = CAST[s.game][i], cv = i ? cb : ca, sign = c.sign ? Object.assign({ src: L(i ? s.b : s.a), color: s.colors[i] }, c.sign) : null;
        const put = () => { cv.dataset.hero = c.src; return f.load(A + c.src + '.webp', ACC[s.game], sign).then(() => { cv.classList.add('is-on'); f.wake(!s.side || (s.side === 'a') === !i); }); };
        if (turn) { f.wake(false); setTimeout(() => { put(); }, 220); } else put();
      });
    } else figs.forEach((f, i) => f.wake(!s.side || (s.side === 'a') === !i));   // выбранный проснулся, соперник рассыпался в точки
    field.set(Object.assign({ share: s.share, side: s.side, accent: ACC[s.game], now: first }, edges()));
    if (!first && (turn || (s.side && s.side !== was.side))) { const e = edges(); field.pulse(turn ? (e.left + e.right) / 2 : s.side === 'a' ? e.left + 140 : e.right - 140); }
    was = s;
  }
  document.addEventListener('tilt:scene', (e) => paint(e.detail));
  if (window.TILT_SCENE) paint(window.TILT_SCENE);
  addEventListener('resize', () => field.set(edges()));
  const pre = () => Figure.preload(Object.values(CAST).flat().map((c) => A + c.src + '.webp'));
  (window.requestIdleCallback || setTimeout)(pre);
  window.TILT_STAGE = { field, figs };
})();
