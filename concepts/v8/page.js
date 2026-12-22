/* Верх внутреннего экрана: поле точек и рисунок. Герой у каждого экрана свой и нигде не повторяется,
   там, где героя нет, рисунок собран кодом и напечатан точками: билет, монета, пьедестал, первая буква логина. */
(function () {
  'use strict';
  const A = '../../art/v8/', ACC = { cs2: '#FF7A2A', dota: '#F0444B', lol: '#9C7FF0' };
  const page = document.body.dataset.page, band = document.querySelector('.mb-band,.wl-band,.kyc-band,.auth,.doc-band,.nf-band'); if (!band || !window.Field) return;
  const HERO = { auth: 'gasmask', kyc: 'sas', rules: 'heimerdinger' }, game = document.documentElement.dataset.game || 'cs2';
  function draw(f, w = 600, h = 600) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#000'; f(x, () => { x.globalCompositeOperation = 'destination-out'; }); return c.toDataURL(); }
  const FONT = '900 {}px Unbounded, Onest, sans-serif';
  const MARK = {
    mybets: () => draw((x, cut) => { x.translate(300, 300); x.rotate(-.16); x.fillRect(-170, -250, 340, 480); for (let i = -170; i < 170; i += 34) { x.beginPath(); x.arc(i + 17, 230, 14, 0, 7); x.fill(); } cut(); x.fillRect(-130, -205, 170, 34); x.fillRect(-130, -130, 260, 20); x.fillRect(-130, -80, 210, 20); x.fillRect(-130, 0, 260, 56); for (let i = -130, k = 0; i < 126; i += 22, k++) x.fillRect(i, 110, k % 3 ? 9 : 15, 80); }),
    wallet: () => draw((x, cut) => { x.beginPath(); x.arc(300, 300, 280, 0, 7); x.fill(); cut(); x.lineWidth = 16; x.beginPath(); x.arc(300, 300, 236, 0, 7); x.stroke(); x.fillRect(160, 150, 280, 70); x.fillRect(262, 150, 76, 310); x.globalCompositeOperation = 'source-over'; x.fillRect(255, 246, 90, 22); x.fillRect(255, 324, 90, 22); cut(); x.fillRect(180, 268, 240, 56); }),
    nf: () => draw((x) => { x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = FONT.replace('{}', 470); x.fillText('404', 700, 480); }, 1400, 600),
    rating: () => draw((x, cut) => { x.fillRect(205, 120, 190, 480); x.fillRect(5, 250, 190, 350); x.fillRect(405, 330, 190, 270); cut(); x.textAlign = 'center'; [['1', 300, 270], ['2', 100, 395], ['3', 500, 470]].forEach(([t, a, b]) => { x.font = FONT.replace('{}', 130); x.fillText(t, a, b); }); }),
    profile: () => draw((x) => { const C = window.TiltCore || window.TILT_CORE || window.TILT, u = C && C.user && C.user(); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = FONT.replace('{}', 560); x.fillText(((u && u.login) || '?')[0].toUpperCase(), 300, 540, 590); }),
  };
  const fc = document.createElement('canvas'), gc = document.createElement('canvas'); fc.className = 'pg-field'; gc.className = 'pg-fig'; fc.setAttribute('aria-hidden', 'true'); gc.setAttribute('aria-hidden', 'true'); band.prepend(fc, gc);
  const field = Field.mount(fc, { horizon: page === 'auth' || page === 'nf' ? .56 : .42 }), edges = () => { const r = band.getBoundingClientRect(); return { left: r.left, right: r.right }; };
  field.set(Object.assign({ share: page === 'auth' ? 66 : 72, side: '', accent: ACC[game], now: true }, edges())); addEventListener('resize', () => field.set(edges()));
  const h = HERO[page], fig = Figure.mount(gc, h ? { dir: -1, auto: true } : { dir: -1, awake: false, tint: true, paper: '', fade: page === 'rating' ? 0 : .28, step: innerWidth < 760 ? 5 : 8, repel: 110, ink: '#15120F' });
  const go = () => (h ? fig.load(A + h + '.webp', ACC[game]) : MARK[page] ? fig.load(MARK[page]()) : Promise.reject()).then(() => gc.classList.add('is-on'), () => {});
  h || !document.fonts ? go() : Promise.race([document.fonts.load('900 100px Unbounded'), new Promise((r) => setTimeout(r, 900))]).then(go, go);
  window.TILT_STAGE = { field, fig };
})();
