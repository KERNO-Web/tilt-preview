/* Тема: html[data-theme] до первой отрисовки, кнопка в шапке, событие tilt:theme для рисунков на холсте.
   Выбор хранится в localStorage, без выбора — настройка устройства. ?theme=dark|light в адресе включает тему без запоминания */
(function () {
  'use strict';
  const KEY = 'tilt:theme', D = document.documentElement, mq = matchMedia('(prefers-color-scheme: dark)'), INK = { light: '#15120F', dark: '#EFE8DC' }, BAR = { light: '#F1EDE5', dark: '#14110E' };
  const IC = { sun: '<circle cx="12" cy="12" r="4" /> <path d="M12 2v2" /> <path d="M12 20v2" /> <path d="m4.93 4.93 1.41 1.41" /> <path d="m17.66 17.66 1.41 1.41" /> <path d="M2 12h2" /> <path d="M20 12h2" /> <path d="m6.34 17.66-1.41 1.41" /> <path d="m19.07 4.93-1.41 1.41" />', moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />' };
  const saved = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } }, ok = (t) => t === 'dark' || t === 'light';
  const pick = () => { const q = new URLSearchParams(location.search).get('theme'), s = saved(); return ok(q) ? q : ok(s) ? s : mq.matches ? 'dark' : 'light'; };
  const meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.appendChild(meta);
  const btns = [];
  function apply(t) {
    const was = D.dataset.theme; D.dataset.theme = t; meta.content = BAR[t];
    btns.forEach((b) => { const d = t === 'dark'; b.setAttribute('aria-pressed', d); b.title = d ? 'Включить светлую тему' : 'Включить тёмную тему'; b.innerHTML = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[d ? 'sun' : 'moon'] + '</svg>'; });
    if (was && was !== t) document.dispatchEvent(new Event('tilt:theme'));
  }
  window.TILT_THEME = { ink: () => INK[D.dataset.theme] || INK.light };
  apply(pick()); mq.addEventListener('change', () => apply(pick())); addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) apply(pick()); });
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.top-r,.adm-top-r').forEach((r) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'snd thm'; b.setAttribute('data-theme-toggle', ''); b.setAttribute('aria-label', 'Тёмная тема');
      b.onclick = () => { const t = D.dataset.theme === 'dark' ? 'light' : 'dark'; try { localStorage.setItem(KEY, t); } catch (e) {} apply(t); };
      r.insertBefore(b, r.querySelector('[data-acct],.adm-who')); btns.push(b);
    });
    apply(D.dataset.theme);
  });
})();
