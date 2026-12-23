/* Верх внутреннего экрана: поле точек и рисунок. Герой у каждого экрана свой и нигде не повторяется,
   там, где героя нет, рисунок собран кодом и напечатан точками: билет, монета, пьедестал, первая буква логина. */
(function () {
  'use strict';
  const A = '../../art/v8/', ACC = { cs2: '#FF7A2A', dota: '#F0444B', lol: '#9C7FF0' };
  const page = document.body.dataset.page, band = document.querySelector('.mb-band,.wl-band,.kyc-band,.auth,.doc-band,.nf-band'); if (!band || !window.Field) return;
  const HERO = { auth: 'gasmask', kyc: 'sas', rules: 'heimerdinger' }, game = document.documentElement.dataset.game || 'cs2';
  function draw(f, w = 600, h = 600) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#000'; f(x, () => { x.globalCompositeOperation = 'destination-out'; }); return c.toDataURL(); }
  const FONT = '900 {}px Unbounded, Onest, sans-serif';
  /* знаки монет: d вырезаем из диска, back возвращаем, line — грани */
  const SIGN = {
    BTC: { d: 'M23.189 14.02c.314-2.096-1.283-3.223-3.465-3.975l.708-2.84-1.728-.43-.69 2.765c-.454-.114-.92-.22-1.385-.326l.695-2.783L15.596 6l-.708 2.839c-.376-.086-.746-.17-1.104-.26l.002-.009-2.384-.595-.46 1.846s1.283.294 1.256.312c.7.175.826.638.805 1.006l-.806 3.235c.048.012.11.03.18.057l-.183-.045-1.13 4.532c-.086.212-.303.531-.793.41.018.025-1.256-.313-1.256-.313l-.858 1.978 2.25.561c.418.105.828.215 1.231.318l-.715 2.872 1.727.43.708-2.84c.472.127.93.245 1.378.357l-.706 2.828 1.728.43.715-2.866c2.948.558 5.164.333 6.097-2.333.752-2.146-.037-3.385-1.588-4.192 1.13-.26 1.98-1.003 2.207-2.538zm-3.95 5.538c-.533 2.147-4.148.986-5.32.695l.95-3.805c1.172.293 4.929.872 4.37 3.11zm.535-5.569c-.487 1.953-3.495.96-4.47.717l.86-3.45c.975.243 4.118.696 3.61 2.733z', at: [16, 16], k: 19 },
    ETH: { d: 'M16.5 3.2L9 15.4l7.5 4.35L24 15.4zM9 17.9l7.5 10.4L24 17.9l-7.5 4.35z', at: [16.5, 15.75], k: 16, line: 'M9 15.4l7.5-3.35L24 15.4M16.5 3.2v16.5M16.5 22v6.3' },
    TON: { d: 'M7.902 6.697h8.196c1.505 0 2.462 1.628 1.705 2.94l-5.059 8.765a.86.86 0 0 1-1.488 0L6.199 9.637c-.758-1.314.197-2.94 1.703-2.94z', at: [12, 11.9], k: 32, back: 'M12.746 8.193v7.58l1.102-2.128 2.656-4.756a.465.465 0 0 0-.408-.696zM7.9 8.195a.464.464 0 0 0-.408.694l2.658 4.754 1.102 2.13V8.195z' },
    LTC: { d: 'M10.427 19.214L9 19.768l.688-2.759 1.444-.58L13.213 8h5.129l-1.519 6.196 1.41-.571-.68 2.75-1.427.571-.848 3.483H23L22.127 24H9.252z', at: [16, 16], k: 21 },
  };
  const MARK = {
    mybets: () => draw((x, cut) => { x.translate(300, 300); x.rotate(-.16); x.fillRect(-170, -250, 340, 480); for (let i = -170; i < 170; i += 34) { x.beginPath(); x.arc(i + 17, 230, 14, 0, 7); x.fill(); } cut(); x.fillRect(-130, -205, 170, 34); x.fillRect(-130, -130, 260, 20); x.fillRect(-130, -80, 210, 20); x.fillRect(-130, 0, 260, 56); for (let i = -130, k = 0; i < 126; i += 22, k++) x.fillRect(i, 110, k % 3 ? 9 : 15, 80); }),
    wallet: () => draw((x, cut) => { x.beginPath(); x.arc(300, 300, 280, 0, 7); x.fill(); cut(); x.lineWidth = 16; x.beginPath(); x.arc(300, 300, 236, 0, 7); x.stroke(); const s = SIGN[window.TILT_WCOIN];
      if (s) { x.translate(300, 300); x.scale(s.k, s.k); x.translate(-s.at[0], -s.at[1]); x.fill(new Path2D(s.d)); x.globalCompositeOperation = 'source-over'; if (s.back) x.fill(new Path2D(s.back)); if (s.line) { x.lineWidth = .9; x.stroke(new Path2D(s.line)); } return; }
      x.fillRect(160, 150, 280, 70); x.fillRect(262, 150, 76, 310); x.globalCompositeOperation = 'source-over'; x.fillRect(255, 246, 90, 22); x.fillRect(255, 324, 90, 22); cut(); x.fillRect(180, 268, 240, 56); }),
    nf: () => draw((x) => { x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = FONT.replace('{}', 470); x.fillText('404', 700, 480); }, 1400, 600),
    rating: () => draw((x, cut) => { x.fillRect(205, 120, 190, 480); x.fillRect(5, 250, 190, 350); x.fillRect(405, 330, 190, 270); cut(); x.textAlign = 'center'; [['1', 300, 270], ['2', 100, 395], ['3', 500, 470]].forEach(([t, a, b]) => { x.font = FONT.replace('{}', 130); x.fillText(t, a, b); }); }),
    profile: () => draw((x) => { const C = window.TiltCore || window.TILT_CORE || window.TILT, u = C && C.user && C.user(); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = FONT.replace('{}', 560); x.fillText(((u && u.login) || '?')[0].toUpperCase(), 300, 540, 590); }),
  };
  const fc = document.createElement('canvas'), gc = document.createElement('canvas'); fc.className = 'pg-field'; gc.className = 'pg-fig'; fc.setAttribute('aria-hidden', 'true'); gc.setAttribute('aria-hidden', 'true'); band.prepend(fc, gc);
  const field = Field.mount(fc, { horizon: page === 'auth' || page === 'nf' ? .56 : .42 }), edges = () => { const r = band.getBoundingClientRect(); return { left: r.left, right: r.right }; };
  field.set(Object.assign({ share: page === 'auth' ? 66 : 72, side: '', accent: ACC[game], ink: TILT_THEME.ink(), now: true }, edges())); addEventListener('resize', () => field.set(edges()));
  const h = HERO[page], fig = Figure.mount(gc, h ? { dir: -1, auto: true } : { dir: -1, awake: false, tint: true, paper: '', fade: page === 'rating' ? 0 : .28, step: innerWidth < 760 ? 5 : 8, repel: 110, ink: TILT_THEME.ink() });
  const go = () => (h ? fig.load(A + h + '.webp', ACC[game]) : MARK[page] ? fig.load(MARK[page]()) : Promise.reject()).then(() => gc.classList.add('is-on'), () => {});
  h || !document.fonts ? go() : Promise.race([document.fonts.load('900 100px Unbounded'), new Promise((r) => setTimeout(r, 900))]).then(go, go);
  /* кошелёк: выбрали другую монету — старая уходит, новая печатается на её месте */
  document.addEventListener('tilt:coin', () => { const c = window.TILT_WCOIN; gc.classList.remove('is-on'); setTimeout(() => { if (c === window.TILT_WCOIN) go(); }, 180); });
  document.addEventListener('tilt:theme', () => { field.set({ ink: TILT_THEME.ink(), now: true }); if (!h) fig.ink(TILT_THEME.ink()); });
  window.TILT_STAGE = { field, fig };
})();
