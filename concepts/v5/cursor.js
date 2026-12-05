/* TILT v5 — свой курсор: точка и кольцо из точек, тем же растром, что весь сайт.
   Точка идёт за мышью без задержки, кольцо догоняет мягко. Белые, с инверсией того, что под ними (difference): видны на любом фоне, светлом и тёмном.
   Над кнопками и ссылками кольцо раскрывается, при нажатии сжимается. Над картинкой hero кольцо
   становится большим и бледным: показывает, докуда курсор раздвигает точки персонажа.
   В полях ввода остаётся обычная текстовая каретка. Только для мыши; на тач-экранах не включается. */
(function () {
  'use strict';
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  const css = `
html.tc, html.tc *{ cursor:none !important; }
html.tc input[type="text"], html.tc input[type="number"], html.tc input:not([type]), html.tc textarea{ cursor:text !important; }
.tc-dot, .tc-ring{ position:fixed; left:0; top:0; pointer-events:none; z-index:2147483000; will-change:transform; opacity:0; transition:opacity .18s cubic-bezier(.22,1,.36,1); }
.tc-on .tc-dot, .tc-on .tc-ring{ opacity:1; }
.tc-dot{ width:8px; height:8px; margin:-4px 0 0 -4px; border-radius:50%; background:#fff; mix-blend-mode:difference; }
.tc-ring{ width:0; height:0; color:#fff; mix-blend-mode:difference; }
.tc-ring::before{ content:""; position:absolute; left:0; top:0; width:var(--d, 36px); height:var(--d, 36px); transform:translate(-50%,-50%); border:3.5px dotted currentColor; border-radius:50%; box-sizing:border-box; opacity:var(--o, 1);
  transition:width .24s cubic-bezier(.22,1,.36,1), height .24s cubic-bezier(.22,1,.36,1), opacity .24s cubic-bezier(.22,1,.36,1); }
.tc-ring.is-link{ --d:52px; }
.tc-ring.is-hero{ --d:176px; --o:.8; }
.tc-ring.is-down{ --d:22px; }
.tc-ring.is-link.is-down{ --d:40px; }
.tc-ring.is-text, .tc-dot.is-text{ opacity:0 !important; }
@media (prefers-reduced-motion: no-preference){ .tc-ring::before{ animation:tc-spin 10s linear infinite; } }
@keyframes tc-spin{ to{ transform:translate(-50%,-50%) rotate(360deg); } }
`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  const dot = document.createElement('div'); dot.className = 'tc-dot';
  const ring = document.createElement('div'); ring.className = 'tc-ring';
  document.body.append(ring, dot);
  document.documentElement.classList.add('tc');

  const LINK = 'a, button, [role="button"], label, select, summary, .gtab, .pk';
  const TEXT = 'input[type="text"], input[type="number"], input:not([type]), textarea, [contenteditable="true"]';
  const scene = document.getElementById('scene');
  let x = -100, y = -100, rx = -100, ry = -100, raf = 0, shown = false;

  function setMode(t) {
    const isText = !!(t && t.closest && t.closest(TEXT));
    const isLink = !isText && !!(t && t.closest && t.closest(LINK));
    // над hero: внутри сцены, но не над карточкой, вкладками или другим интерфейсом
    // пустое место сцены: сам холст или прозрачный слой интерфейса над ним (не карточка, не вкладки)
    const isHero = !isText && !isLink && scene && scene.contains(t) && !t.closest('#motd, #gtabs')
      && (t === scene || t.classList.contains('scene-ui') || !!t.closest('.scene-stage'));
    ring.classList.toggle('is-link', isLink);
    ring.classList.toggle('is-hero', !!isHero);
    ring.classList.toggle('is-text', isText);
    dot.classList.toggle('is-text', isText);
  }
  function tick() {
    raf = 0;
    const k = reduced.matches ? 1 : 0.2;
    rx += (x - rx) * k; ry += (y - ry) * k;
    dot.style.transform = `translate3d(${x}px,${y}px,0)`;
    ring.style.transform = `translate3d(${rx}px,${ry}px,0)`;
    if (Math.abs(x - rx) > 0.1 || Math.abs(y - ry) > 0.1) raf = requestAnimationFrame(tick);
  }
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    x = e.clientX; y = e.clientY;
    if (!shown) { rx = x; ry = y; shown = true; document.documentElement.classList.add('tc-on'); }
    setMode(e.target);
    if (!raf) raf = requestAnimationFrame(tick);
  }, { passive: true });
  window.addEventListener('pointerdown', () => { ring.classList.add('is-down'); });
  window.addEventListener('pointerup', () => { ring.classList.remove('is-down'); });
  document.addEventListener('mouseleave', () => { shown = false; document.documentElement.classList.remove('tc-on'); });
  document.addEventListener('mouseenter', () => { if (x > -100) { shown = true; document.documentElement.classList.add('tc-on'); } });
})();
