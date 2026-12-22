/* TILT v6: копия lab/v5/fx.js; номер и деньги приходят со страницы, тексты «Ставка», есть TiltFX.stop().
   TILT v5 — отклик на прогноз: чек из терминала купона (термопринтер), штамп на пружине, баланс-одометр, звук.
   Копия lab/v4/fx.js; отличаются betPlaced (чек вместо матричного билета) и звук печати.
   API:
     TiltFX.betPlaced({ slipEl, buttonEl, balanceEl, from, to, ticket: { legs, odds, amount, payout }, format?, currency? }) -> Promise
        legs: [{ match: 'NAVI — Vitality', pick: 'Победа NAVI', odds: 1.85, gameName, mark, ev, stage, when }], triggerEl — вторая кнопка (Матч дня)
        кнопки → «Печатаем чек»; чек выходит вверх из прорези [data-mouth] внизу купона блок за блоком под гул принтера;
        штамп «Ставка принята» на пружине; баланс прокручивается одометром from → to; звук «штамп + звон», отрыв чека.
     TiltFX.win({ amount, stake, anchorEl, currency?, balanceEl?, from?, to? }) -> Promise   // balanceEl+from+to — прокрутить баланс
        amount > stake — разлёт точек от anchorEl, сыплющиеся монеты, сумма крупно тикером;
        amount ≤ stake — нейтральное сообщение и другой звук, без праздника.
     TiltFX.deposit()                // звук зачисления пополнения (кошелёк)
     TiltFX.sound(on?) -> boolean   // без аргумента — текущее состояние; on=true/false — включить/выключить (запоминается)
   События: document 'tilt:bet-placed' (detail = опции betPlaced), 'tilt:bet-settled' (detail = опции win).
            window 'tilt:sound' { detail: { on } } — при смене тумблера (для кнопки в шапке).
   Выключатели: body[data-celebrate="off"] — без праздника выигрыша (сумма и нейтральный звук остаются);
                prefers-reduced-motion / body[data-motion="off"] — без движения: билет и сумма появляются готовыми.
   Звук: синтез WebAudio, без файлов. До первого клика или клавиши звук молчит (политика автоплея). */
(function () {
  'use strict';

  // одна кривая и одна шкала на проект (те же значения, что в scene.js и lab/assets/dots.js)
  const MOTION = (window.TiltScene && window.TiltScene.MOTION) || {
    ease: [0.2, 0.7, 0.2, 1], easeMove: [0.77, 0, 0.175, 1], dur: { xs: 160, s: 320, m: 640, scene: 900, l: 1100 },
  };
  const D = MOTION.dur;
  const CSS_EASE = 'cubic-bezier(' + MOTION.ease.join(',') + ')';
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.dataset.motion === 'off';
  const celebrate = () => document.body.dataset.celebrate !== 'off';
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const DPR = () => Math.min(window.devicePixelRatio || 1, 2);
  const fmtNum = (n) => Math.round(n).toLocaleString('ru-RU');
  const cssVar = (name, fb) => (getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fb);

  /* ---------- пружина: ключевые кадры для WAAPI (затухающий осциллятор) ---------- */
  function springFrames(build, { stiffness = 260, damping = 16, mass = 1, steps = 40 } = {}) {
    const w0 = Math.sqrt(stiffness / mass), zeta = damping / (2 * Math.sqrt(stiffness * mass));
    const wd = w0 * Math.sqrt(Math.max(1e-6, 1 - zeta * zeta));
    let T = 0; // время успокоения
    for (let t = 0; t < 3; t += 0.01) { if (Math.exp(-zeta * w0 * t) < 0.002) { T = t; break; } T = t; }
    const frames = [];
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * T;
      const x = zeta < 1 ? 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + (zeta * w0 / wd) * Math.sin(wd * t)) : 1 - Math.exp(-w0 * t) * (1 + w0 * t);
      const f = build(i === steps ? 1 : x); f.offset = i / steps; frames.push(f);
    }
    return { frames, duration: Math.round(T * 1000) };
  }

  /* ---------- стили ---------- */
  function injectCSS() {
    if (document.getElementById('tilt-fx-css')) return;
    const s = document.createElement('style'); s.id = 'tilt-fx-css';
    s.textContent = `
.tfx-btn{position:relative;}
.tfx-btn .tfx-busy{display:inline-flex;align-items:center;gap:10px;}
.tfx-dots{display:inline-flex;gap:4px;}
.tfx-dots i{width:5px;height:5px;border-radius:50%;background:currentColor;opacity:.28;transform:scale(.7);transition:opacity ${D.xs}ms ${CSS_EASE},transform ${D.xs}ms ${CSS_EASE};}
.tfx-dots i.on{opacity:1;transform:none;}
.rcpt-wrap{position:absolute;left:14px;right:14px;z-index:30;overflow:hidden;cursor:pointer;filter:drop-shadow(0 10px 14px rgba(14,13,12,.22));}
.rcpt-wrap.over{-webkit-mask-image:linear-gradient(180deg,transparent 0,#000 26px);mask-image:linear-gradient(180deg,transparent 0,#000 26px);}
.rcpt{position:relative;background:#FFFFFF;color:#0E0D0C;padding:20px 18px 18px;font:500 15px/1.35 Onest,system-ui,sans-serif;will-change:transform;
  -webkit-mask:radial-gradient(circle 4px at 6px 0,transparent 98%,#000) 0 0/12px 100% repeat-x;mask:radial-gradient(circle 4px at 6px 0,transparent 98%,#000) 0 0/12px 100% repeat-x;}
.rc-b + .rc-b{margin-top:12px;}
.rc-top{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;}
.rc-logo{font:900 26px/1 Unbounded,system-ui,sans-serif;letter-spacing:-.02em;}
.rc-top span{font-size:14px;font-weight:600;text-align:right;color:#4A4741;font-variant-numeric:tabular-nums;}
.rc-band{height:8px;margin-top:10px;background:radial-gradient(circle,var(--accent,#FF7A2A) 1.6px,transparent 2px) 0 0/5px 5px;}
.rc-leg{--g:#0E0D0C;padding:12px 0 0;border-top:1.5px dashed rgba(14,13,12,.35);}
.rc-g{display:flex;align-items:center;gap:6px;font-size:14px;color:#4A4741;}
.rc-n{flex:none;display:grid;place-items:center;width:22px;height:22px;background:#0E0D0C;color:#FFFFFF;font:900 12px/1 Unbounded,system-ui,sans-serif;}
.rc-chip{flex:none;display:inline-flex;align-items:center;gap:4px;height:22px;padding:0 7px;background:var(--g);color:#0E0D0C;font:900 11px/1 Unbounded,system-ui,sans-serif;text-transform:uppercase;}
.rc-chip .gmark{width:13px;height:13px;color:#0E0D0C;}
.rc-g span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.rc-m{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-top:7px;}
.rc-m b{font:700 17px/1.25 Onest,system-ui,sans-serif;}
.rc-m span{font-size:14px;color:#4A4741;white-space:nowrap;}
.rc-p{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:6px;padding:7px 10px 7px 9px;border-left:5px solid var(--g);background:color-mix(in srgb,var(--g) 18%,#FFFFFF);}
.rc-p span{font-weight:700;}
.rc-p b{font:900 19px/1 Unbounded,system-ui,sans-serif;font-variant-numeric:tabular-nums;}
.rc-sum{display:grid;gap:2px;padding:12px 12px 14px;background:#0E0D0C;color:#F3F0EA;}
.rc-row{display:flex;justify-content:space-between;gap:10px;padding:2px 0;font-weight:600;font-variant-numeric:tabular-nums;color:rgba(243,240,234,.75);}
.rc-row b{font-weight:700;color:#F3F0EA;}
.rc-win{display:grid;gap:4px;margin-top:8px;padding-top:10px;border-top:1.5px dashed rgba(243,240,234,.35);}
.rc-win span{font-size:14px;font-weight:600;color:rgba(243,240,234,.75);}
.rc-win b{font:900 30px/1 Unbounded,system-ui,sans-serif;font-variant-numeric:tabular-nums;white-space:nowrap;color:var(--accent,#FF7A2A);}
.rc-code{display:grid;gap:4px;justify-items:center;}
.rc-bars{width:100%;height:34px;fill:#0E0D0C;}
.rc-code span{font-size:13px;font-weight:600;color:#4A4741;letter-spacing:.04em;}
.rc-stamp{position:absolute;right:18px;bottom:16px;background:#FFFFFF;padding:6px 12px;border:3px solid var(--accent,#FF7A2A);color:var(--accent,#FF7A2A);
  font:900 15px/1.05 Unbounded,system-ui,sans-serif;text-transform:uppercase;text-align:center;opacity:0;transform:rotate(-8deg);}
.rc-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);}
.tfx-odo{display:inline-flex;font-variant-numeric:tabular-nums;white-space:pre;vertical-align:baseline;}
.tfx-odo .c{display:inline-block;height:1.15em;line-height:1.15em;overflow:hidden;vertical-align:bottom;}
.tfx-odo .s{display:block;transition:transform ${D.m}ms ${CSS_EASE};}
.tfx-odo .s b{display:block;height:1.15em;font:inherit;}
.tfx-fx{position:fixed;inset:0;pointer-events:none;z-index:60;}
.tfx-win{position:fixed;z-index:61;pointer-events:none;transform:translate(-50%,-100%);text-align:center;color:#121211;
  background:#FBFAF7;border:2px solid #121211;padding:10px 18px 12px;min-width:200px;}
.tfx-win small{display:block;font:500 13px/1.3 'IBM Plex Mono',ui-monospace,monospace;letter-spacing:.04em;text-transform:uppercase;color:#55534D;}
.tfx-win b{display:block;font:900 48px/1 Unbounded,system-ui,sans-serif;color:var(--accent,#D2401B);font-variant-numeric:tabular-nums;white-space:nowrap;}
.tfx-win.neutral{border-width:1px;}
.tfx-win.neutral b{font:500 20px/1.2 'IBM Plex Mono',monospace;color:#121211;margin-top:2px;}
`;
    document.head.appendChild(s);
  }

  /* ---------- звук: синтез WebAudio ---------- */
  const audio = { ctx: null, master: null, unlocked: false, noise: null };
  let soundOn = (() => { try { return localStorage.getItem('tilt:sound') !== 'off'; } catch (e) { return true; } })();
  function unlock() {
    if (audio.unlocked) return;
    audio.unlocked = true;
    setTimeout(() => window.dispatchEvent(new CustomEvent('tilt:sound', { detail: { on: soundOn } })), 0);
    if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
    window.removeEventListener('pointerdown', unlock, true); window.removeEventListener('keydown', unlock, true);
  }
  window.addEventListener('pointerdown', unlock, true); window.addEventListener('keydown', unlock, true);
  function ac() {
    if (!soundOn || !audio.unlocked || document.body.dataset.sound === 'off') return null;   // body[data-sound="off"] — флаг страницы
    if (!audio.ctx) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
      audio.ctx = new C(); audio.master = audio.ctx.createGain(); audio.master.gain.value = 0.55;
      const comp = audio.ctx.createDynamicsCompressor(); audio.master.connect(comp); comp.connect(audio.ctx.destination);
      const len = audio.ctx.sampleRate * 0.5, buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate), ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      audio.noise = buf;
    }
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return audio.ctx;
  }
  // металлический «динь»: несколько негармоничных синусов с быстрым спадом
  function ding(c, t, f, gain, decay) {
    const ratios = [1, 2.76, 5.4, 8.93], amps = [1, 0.5, 0.25, 0.12];
    ratios.forEach((r, k) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f * r, t);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain * amps[k], t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay / (1 + k * 0.6));
      o.connect(g); g.connect(audio.master); o.start(t); o.stop(t + decay + 0.05);
    });
  }
  function noiseHit(c, t, freq, q, gain, dur) {
    const src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
    src.buffer = audio.noise; bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = q;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp); bp.connect(g); g.connect(audio.master); src.start(t, Math.random() * 0.4); src.stop(t + dur + 0.02);
  }
  const SND = {
    // термопринтер на один блок: гул шагового мотора (квадрат через полосовой фильтр, тон чуть растёт)
    // и шорох бумаги/головки (шум, прерываемый с частотой шагов)
    feed(ms) {
      const c = ac(); if (!c) return; const t = c.currentTime + 0.005, d = ms / 1000;
      const o = c.createOscillator(), bp = c.createBiquadFilter(), g = c.createGain();
      o.type = 'square'; o.frequency.setValueAtTime(248, t); o.frequency.linearRampToValueAtTime(284, t + d);
      bp.type = 'bandpass'; bp.frequency.value = 1350; bp.Q.value = 1.4;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.045, t + 0.008); g.gain.setValueAtTime(0.045, t + Math.max(0.01, d - 0.014)); g.gain.linearRampToValueAtTime(0, t + d);
      o.connect(bp); bp.connect(g); g.connect(audio.master); o.start(t); o.stop(t + d + 0.02);
      const src = c.createBufferSource(), nb = c.createBiquadFilter(), ng = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
      src.buffer = audio.noise; src.loop = true; nb.type = 'bandpass'; nb.frequency.value = 4600; nb.Q.value = 0.8;
      lfo.type = 'square'; lfo.frequency.value = 96; lg.gain.value = 0.028; lfo.connect(lg); lg.connect(ng.gain);
      ng.gain.setValueAtTime(0.03, t); ng.gain.setValueAtTime(0.03, t + Math.max(0.01, d - 0.012)); ng.gain.linearRampToValueAtTime(0, t + d);
      src.connect(nb); nb.connect(ng); ng.connect(audio.master);
      src.start(t, Math.random() * 0.3); src.stop(t + d + 0.02); lfo.start(t); lfo.stop(t + d);
      noiseHit(c, t + d, 2600, 3, 0.05, 0.012);           // щелчок остановки мотора
    },
    // штамп: глухой низкий удар и короткий шлепок
    stamp() {
      const c = ac(); if (!c) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.13);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.32, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(g); g.connect(audio.master); o.start(t); o.stop(t + 0.22);
      noiseHit(c, t, 700, 0.8, 0.2, 0.06);
    },
    // отрыв чека о зубцы: шум с полосой, уходящей вверх, и пара щелчков
    tear() {
      const c = ac(); if (!c) return; const t = c.currentTime, src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
      src.buffer = audio.noise; bp.type = 'bandpass'; bp.Q.value = 0.9; bp.frequency.setValueAtTime(1300, t); bp.frequency.exponentialRampToValueAtTime(5600, t + 0.2);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.13, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      src.connect(bp); bp.connect(g); g.connect(audio.master); src.start(t, Math.random() * 0.2); src.stop(t + 0.26);
      for (let i = 0; i < 4; i++) noiseHit(c, t + 0.02 + i * 0.045, 3200 + Math.random() * 1500, 4, 0.04, 0.01);
    },
    // «чек + монета»: щелчок ножа и один звонкий динь
    receipt() { const c = ac(); if (!c) return; const t = c.currentTime; noiseHit(c, t, 3800, 2, 0.16, 0.03); ding(c, t + 0.05, 1975, 0.16, 0.5); ding(c, t + 0.13, 2637, 0.09, 0.4); },
    // сыплющиеся монеты: серия коротких динь с разным питчем, плотно в начале и реже к концу
    coins(n = 16) {
      const c = ac(); if (!c) return; let t = c.currentTime + 0.02;
      for (let i = 0; i < n; i++) {
        const f = 1500 + Math.random() * 1500, g = 0.05 + Math.random() * 0.08 * (1 - i / n * 0.6);
        ding(c, t, f, g, 0.16 + Math.random() * 0.12);
        if (Math.random() < 0.35) noiseHit(c, t + 0.004, 5200, 3, 0.04, 0.02);
        t += 0.035 + Math.random() * 0.05 + (i / n) * 0.06;
      }
    },
    // пополнение зачислено: горсть монет в копилку и светлый аккорд «касса» в конце
    deposit() {
      const c = ac(); if (!c) return; let t = c.currentTime + 0.02;
      for (let i = 0; i < 9; i++) {
        ding(c, t, 1700 + Math.random() * 1300, 0.05 + Math.random() * 0.06, 0.14 + Math.random() * 0.1);
        if (Math.random() < 0.4) noiseHit(c, t + 0.003, 5600, 3, 0.035, 0.018);
        t += 0.04 + Math.random() * 0.035;
      }
      t += 0.06;
      ding(c, t, 1568, 0.13, 0.7); ding(c, t + 0.07, 2093, 0.11, 0.8); ding(c, t + 0.14, 2637, 0.08, 0.9);
    },
    // нейтральный расчёт: мягкий низкий «тук», без звона
    neutral() {
      const c = ac(); if (!c) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(330, t); o.frequency.exponentialRampToValueAtTime(240, t + 0.12);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(g); g.connect(audio.master); o.start(t); o.stop(t + 0.25);
    },
  };
  function sound(on) {
    if (on === undefined) return soundOn && audio.unlocked;   // фактическое состояние: до первого жеста — выкл
    soundOn = !!on;
    try { localStorage.setItem('tilt:sound', soundOn ? 'on' : 'off'); } catch (e) { /* приватный режим */ }
    const was = audio.unlocked;
    if (soundOn) unlock();       // вызов из клика по тумблеру — это и есть жест пользователя
    if (was || !soundOn) window.dispatchEvent(new CustomEvent('tilt:sound', { detail: { on: soundOn } }));
    return soundOn;
  }

  /* ---------- одометр ---------- */
  function odometer(el, from, to, { format = fmtNum, instant = false } = {}) {
    const fs = format(from), ts = format(to);
    el.setAttribute('aria-label', ts);
    if (instant || reduced()) {
      el.textContent = ts;
      el.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: D.s, easing: CSS_EASE });
      return Promise.resolve();
    }
    const len = Math.max(fs.length, ts.length);
    const a = fs.padStart(len, ' '), b = ts.padStart(len, ' ');
    const sgn = to >= from ? 1 : -1, delta = Math.abs(to - from);
    const wrap = document.createElement('span'); wrap.className = 'tfx-odo'; wrap.setAttribute('aria-hidden', 'true');
    const strips = [];
    let p = 0; // разряд справа
    for (let i = len - 1; i >= 0; i--) {
      const ca = a[i], cb = b[i];
      const isD = (ch) => ch >= '0' && ch <= '9';
      if (!isD(cb) && !isD(ca)) { const s = document.createElement('span'); s.textContent = cb === ' ' && ca !== ' ' ? '' : cb; wrap.prepend(s); continue; }
      const fd = isD(ca) ? +ca : 0, td = isD(cb) ? +cb : 0;
      const cell = document.createElement('span'); cell.className = 'c';
      const strip = document.createElement('span'); strip.className = 's';
      for (let k = 0; k < 30; k++) { const bEl = document.createElement('b'); bEl.textContent = (!isD(ca) && k === (sgn > 0 ? 0 : 20)) ? ' ' : String(k % 10); strip.appendChild(bEl); }
      // разряд проходит столько позиций, сколько прошёл бы настоящий счётчик (не больше 19)
      const base = ((sgn > 0 ? td - fd : fd - td) + 10) % 10;
      const steps = base + (delta >= Math.pow(10, p + 1) ? 10 : 0);
      const start = sgn > 0 ? fd : fd + 20, end = start + sgn * steps;
      strip.style.transform = 'translateY(' + (-start * 1.15) + 'em)';
      strip.style.transitionDelay = (p * 40) + 'ms';
      cell.appendChild(strip); wrap.prepend(cell);
      strips.push([strip, end]); p++;
    }
    el.textContent = ''; el.appendChild(wrap);
    wrap.getBoundingClientRect();   // зафиксировать старт перед переходом
    strips.forEach(([s, end]) => { s.style.transform = 'translateY(' + (-end * 1.15) + 'em)'; });
    return new Promise((res) => setTimeout(() => { el.textContent = ts; res(); }, D.m + strips.length * 40 + 40));
  }

  /* ---------- прогноз принят: чек из терминала купона ----------
     Внизу купона прорезь принтера [data-mouth]. Чек выходит из неё вверх, шапкой вперёд, по строке за раз,
     под гул термопринтера; в конце штамп «Ставка принята», звон и одометр баланса. Держится ~3 с (клик — сразу),
     потом отрывается и улетает. Без движения — чек сразу целиком. */
  let current = null;   // активный чек: новый прогноз заканчивает прежний сразу
  function finishCurrent() { if (current) { current.abort(); current = null; } }
  const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function barcode(no) {
    let x = 0, bars = '';
    const seq = (no + no.split('').reverse().join('') + no).split('').map(Number);
    seq.forEach((d, i) => { const w = 1 + (d % 2) + (i % 5 === 0 ? 1 : 0), g = 1 + ((d + i) % 2); bars += `<rect x="${x}" y="0" width="${w}" height="34"/>`; x += w + g; });
    return `<svg class="rc-bars" viewBox="0 0 ${x} 34" preserveAspectRatio="none" aria-hidden="true">${bars}</svg>`;
  }

  // цвет и короткое имя игры на чеке: каждое событие экспресса своей краской
  const GCOL = { cs2: '#FF7A2A', dota: '#F0444B', lol: '#9C7FF0' }, GSHORT = { cs2: 'CS2', dota: 'Dota 2', lol: 'LoL' };
  async function betPlaced(o) {
    injectCSS();
    finishCurrent();
    const btn = o.buttonEl, trig = o.triggerEl, slip = o.slipEl || (btn && btn.closest('.slip')), cur = o.currency || 'DEMO';
    const mouth = slip.querySelector('[data-mouth]') || btn;
    const t = o.ticket || {}, legs = t.legs || [];
    const red = reduced();
    let aborted = false;
    const timers = [];
    const wait = (ms) => new Promise((r) => timers.push(setTimeout(r, ms)));

    // 1. кнопки → «Печатаем чек» с прогрессом из точек
    const busy = [btn, trig].filter(Boolean).map((b) => ({ b, html: b.innerHTML, dis: b.disabled }));
    let dots = [];
    busy.forEach(({ b }) => {
      b.classList.add('tfx-btn'); b.disabled = true; b.setAttribute('aria-busy', 'true');
      b.innerHTML = '<span class="tfx-busy"><span>Печатаем билет</span><span class="tfx-dots" aria-hidden="true">' + '<i></i>'.repeat(8) + '</span></span>';
      dots = dots.concat([...b.querySelectorAll('.tfx-dots i')]);
    });
    const progress = (k) => busy.forEach(({ b }) => b.querySelectorAll('.tfx-dots i').forEach((d, i, all) => d.classList.toggle('on', i < Math.round(k * all.length))));
    const restore = () => busy.forEach(({ b, html, dis }) => { b.innerHTML = html; b.disabled = dis; b.removeAttribute('aria-busy'); b.classList.remove('tfx-btn'); });
    slip.classList.add('is-printing');

    // 2. чек
    const no = String(t.no || ''), money = o.format || fmtNum;
    // время на сайте везде московское, на билете тоже
    const stamp = new Date().toLocaleString('ru-RU', { timeZone: 'Europe/Moscow', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const single = Array.isArray(t.odds);
    const kind = single ? `Ставок: ${legs.length}` : legs.length > 1 ? `Экспресс из ${legs.length}` : 'Одиночная';
    const wrap = document.createElement('div'); wrap.className = 'rcpt-wrap';
    wrap.setAttribute('role', 'status'); wrap.setAttribute('aria-live', 'polite'); wrap.title = 'Нажми, чтобы оторвать билет';
    const blocks = [
      `<div class="rc-top"><b class="rc-logo">TILT</b><span>Билет № ${no}<br>${stamp}</span></div><div class="rc-band"></div>`,
      ...legs.map((g, k) => `<div class="rc-leg" style="--g:${GCOL[g.game] || 'var(--accent,#FF7A2A)'}"><div class="rc-g"><i class="rc-n">${k + 1}</i><b class="rc-chip">${g.mark || ''}${esc(GSHORT[g.game] || g.gameName || '')}</b><span>${esc(g.ev || '')}${g.stage ? ', ' + esc(g.stage) : ''}</span></div>
        <div class="rc-m"><b>${esc(g.match)}</b><span>${esc(g.when || '')}</span></div>
        <div class="rc-p"><span>${esc(g.pick)}</span><b>${(+g.odds).toFixed(2)}</b></div></div>`),
      `<div class="rc-sum"><div class="rc-row"><span>${kind}</span><b>${single ? '' : (+t.odds).toFixed(2)}</b></div><div class="rc-row"><span>${single ? 'Списано' : 'Сумма'}</span><b>${money(t.amount)} ${cur}</b></div>
        <div class="rc-win"><span>Возможный выигрыш</span><b>${money(t.payout)} ${cur}</b></div></div>`,
      `<div class="rc-code">${barcode(no)}<span>${no}</span></div>`,
    ];
    const inner = document.createElement('div'); inner.className = 'rcpt';
    inner.innerHTML = blocks.map((h) => `<div class="rc-b">${h}</div>`).join('') + '<div class="rc-stamp" aria-hidden="true">Ставка<br>принята</div>';
    const sr0 = document.createElement('span'); sr0.className = 'rc-sr';
    sr0.textContent = 'Ставка принята. ' + legs.map((g) => `${g.gameName}, ${g.match}, ${g.pick}, коэффициент ${g.odds}`).join('; ') + `. Сумма ${money(t.amount)} ${cur}, возможный выигрыш ${money(t.payout)} ${cur}.`;
    wrap.append(inner, sr0);
    const slitY = mouth.offsetTop + 6;                         // прорезь — верхний край полосы принтера
    wrap.style.bottom = (slip.clientHeight - slitY) + 'px';
    wrap.style.height = '0px';
    slip.appendChild(wrap);
    const H = inner.offsetHeight;
    const head = slip.querySelector('.slip-h'), top0 = head ? head.offsetTop + head.offsetHeight + 4 : 6;   // выше шапки купона чек уходит под край
    const room = Math.max(120, slitY - top0);                  // чек выше купона уходит под шапку, как бумага из принтера
    const ends = [...inner.querySelectorAll('.rc-b')].map((b) => b.offsetTop + b.offsetHeight);
    const stampEl = inner.querySelector('.rc-stamp');
    let y = 0;
    const feed = (v) => {
      y = v; const vis = Math.min(v, room);
      wrap.style.height = vis + 'px';
      inner.style.transform = 'translate3d(0,' + (-(v - vis)).toFixed(1) + 'px,0)';
      wrap.classList.toggle('over', v > room);
    };

    const state = {
      abort() {
        aborted = true; timers.forEach(clearTimeout); wrap.remove(); restore(); slip.classList.remove('is-printing');
        if (o.balanceEl && o.to != null) o.balanceEl.textContent = (o.format || fmtNum)(o.to);
      },
    };
    current = state;

    if (red) {
      feed(H); progress(1);
      stampEl.style.opacity = 1;
      wrap.animate([{ opacity: 0 }, { opacity: 1 }], { duration: D.s, easing: CSS_EASE });
      SND.receipt();
      if (o.balanceEl) await odometer(o.balanceEl, o.from, o.to, { format: o.format, instant: true });
    } else {
      // 3. подача бумаги блоками: скорость ~260 px/с, гул принтера на каждый блок, короткая пауза между строками
      await wait(120);
      for (let i = 0; i < ends.length && !aborted; i++) {
        const from = y, to = ends[i], ms = clamp((to - from) * 3.8, 90, 420);
        SND.feed(ms);
        const t0 = performance.now();
        await new Promise((res) => {
          const step = (nowT) => {
            if (aborted) return res();
            const k = clamp((nowT - t0) / ms, 0, 1);
            feed(from + (to - from) * k);                    // термопринтер тянет бумагу ровно, без easing
            if (k < 1) requestAnimationFrame(step); else res();
          };
          requestAnimationFrame(step);
        });
        progress((i + 1) / (ends.length + 1));
        await wait(55);
      }
      if (aborted) return;
      // хвост бумаги под штамп и отрез
      feed(H); progress(1);
      await wait(D.xs);
      // 4. штамп: падает сверху с пружиной, глухой удар; затем звон и одометр
      const sp = springFrames((x) => ({ transform: `rotate(-8deg) scale(${(1.7 - 0.7 * x).toFixed(4)})`, opacity: Math.min(0.94, x * 2.4).toFixed(3) }), { stiffness: 420, damping: 22 });
      stampEl.animate(sp.frames, { duration: sp.duration, fill: 'forwards' });
      SND.stamp();
      await wait(140);
      SND.receipt();
      if (o.balanceEl) odometer(o.balanceEl, o.from, o.to, { format: o.format });
      await wait(Math.max(sp.duration, D.m));
    }
    if (aborted) return;
    busy.forEach(({ b }) => { b.innerHTML = '<span class="tfx-busy">Ставка принята</span>'; });

    // 5. держим чек, потом отрываем: короткий треск и чек улетает вверх; клик — сразу
    await Promise.race([wait(3200), new Promise((r) => wrap.addEventListener('click', r, { once: true }))]);
    if (aborted) return;
    SND.tear();
    if (red) await wrap.animate([{ opacity: 1 }, { opacity: 0 }], { duration: D.xs, easing: CSS_EASE, fill: 'forwards' }).finished;
    else await wrap.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate3d(14px,-36px,0) rotate(4deg)', opacity: 0 }], { duration: D.s + 60, easing: 'cubic-bezier(.4,0,.8,.4)', fill: 'forwards' }).finished;
    if (aborted) return;
    wrap.remove(); restore(); slip.classList.remove('is-printing');
    if (current === state) current = null;
  }

  /* ---------- расчёт ставки ---------- */
  async function win(o) {
    injectCSS();
    const amount = +o.amount || 0, stake = +o.stake || 0, cur = o.currency || 'DEMO';
    const anchor = o.anchorEl ? o.anchorEl.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
    const ax = anchor.left + anchor.width / 2, ay = anchor.top + anchor.height / 2;
    const red = reduced();
    const isWin = amount > stake;               // только чистый выигрыш; возврат ≤ ставки — нейтрально
    const party = isWin && celebrate() && !red;

    const card = document.createElement('div');
    card.className = 'tfx-win' + (isWin ? '' : ' neutral');
    card.setAttribute('role', 'status'); card.setAttribute('aria-live', 'polite');
    const label = document.createElement('small'), big = document.createElement('b');
    if (isWin) { label.textContent = 'Выигрыш'; big.textContent = '+' + fmtNum(red || !celebrate() ? amount : 0); }
    else {
      label.textContent = 'Ставка рассчитана';
      big.textContent = amount === stake ? 'Возврат ' + fmtNum(amount) + ' ' + cur : amount > 0 ? 'Выплата ' + fmtNum(amount) + ' ' + cur : 'Не сыграла';
    }
    card.append(label, big);
    card.setAttribute('aria-label', label.textContent + ': ' + (isWin ? fmtNum(amount) + ' ' + cur : big.textContent));
    document.body.appendChild(card);
    const top = ay - anchor.height / 2 - 14;
    card.style.left = clamp(ax, 130, innerWidth - 130) + 'px';
    card.style.top = (top < card.offsetHeight + 20 ? ay + anchor.height / 2 + card.offsetHeight + 14 : top) + 'px';
    card.animate(red ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translate(-50%,-100%) translateY(6px) scale(.97)' }, { opacity: 1, transform: 'translate(-50%,-100%)' }],
      { duration: D.s, easing: CSS_EASE });

    if (o.balanceEl && o.to != null) odometer(o.balanceEl, o.from != null ? o.from : o.to - amount, o.to, { format: o.format });
    if (!isWin) SND.neutral();
    else if (!party) SND.receipt();             // праздник выключен: сумма и короткий чек, без монет и точек
    else {
      SND.coins(16);
      burst(ax, ay);
      // сумма крупно тикером: 0 → amount, сильный ease-out
      const t0 = performance.now(), dur = D.l;
      await new Promise((res) => {
        const tick = (now) => {
          const k = clamp((now - t0) / dur, 0, 1), e = 1 - Math.pow(1 - k, 4);
          big.textContent = '+' + fmtNum(amount * e);
          if (k < 1) requestAnimationFrame(tick); else res();
        };
        requestAnimationFrame(tick);
      });
    }
    await new Promise((r) => setTimeout(r, isWin ? 2000 : 1800));
    await card.animate([{ opacity: 1 }, { opacity: 0 }], { duration: D.s, easing: CSS_EASE, fill: 'forwards' }).finished;
    card.remove();
  }

  // разлёт точек от якоря: один холст на экран, ~150 точек, гравитация и сопротивление, 1.2 с
  function burst(x0, y0) {
    const cv = document.createElement('canvas'); cv.className = 'tfx-fx';
    const dpr = DPR(), W = innerWidth, H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px';
    document.body.appendChild(cv);
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    const n = 150, X = new Float32Array(n), Y = new Float32Array(n), VX = new Float32Array(n), VY = new Float32Array(n), R = new Float32Array(n), C = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.5, s = 3 + Math.random() * 9;
      X[i] = x0; Y[i] = y0; VX[i] = Math.cos(a) * s; VY[i] = Math.sin(a) * s - 2; R[i] = 1.6 + Math.random() * 3.2; C[i] = Math.random() < 0.6 ? 0 : 1;
    }
    const cols = [cssVar('--accent', '#D2401B'), cssVar('--ink', '#121211')];
    const t0 = performance.now(); let last = t0;
    const frame = (now) => {
      const dt = Math.min(2.5, (now - last) / 16.667); last = now;
      const k = (now - t0) / D.l, alpha = 1 - clamp((k - 0.6) / 0.4, 0, 1);
      g.clearRect(0, 0, W, H); g.globalAlpha = alpha;
      for (let c = 0; c < 2; c++) {
        g.fillStyle = cols[c]; g.beginPath();
        for (let i = 0; i < n; i++) {
          if (C[i] !== c) continue;
          X[i] += VX[i] * dt; Y[i] += VY[i] * dt; VY[i] += 0.32 * dt; VX[i] *= Math.pow(0.985, dt); VY[i] *= Math.pow(0.985, dt);
          g.moveTo(X[i] + R[i], Y[i]); g.arc(X[i], Y[i], R[i], 0, 6.2832);
        }
        g.fill();
      }
      if (k < 1) requestAnimationFrame(frame); else cv.remove();
    };
    requestAnimationFrame(frame);
  }

  // события с готовыми опциями; «короткие» события страницы ({amount, odds, legs}) переводит её клей (concepts/v4/motion.js)
  document.addEventListener('tilt:bet-placed', (e) => { const d = e.detail || {}; if (d.buttonEl || d.slipEl) betPlaced(d); });
  document.addEventListener('tilt:bet-settled', (e) => { const d = e.detail || {}; if (d.anchorEl || d.amount != null) win(d); });
  window.TiltFX = { snd: SND, odometer, css: injectCSS, spring: springFrames, reduced, betPlaced, stop: finishCurrent, win, sound, deposit: () => SND.deposit(), MOTION, _springFrames: springFrames };
})();
