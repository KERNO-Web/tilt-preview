/* TILT v4 — отклик на ставку: билет с матричного принтера, галочка на пружине, баланс-одометр, звук.
   API:
     TiltFX.betPlaced({ slipEl, buttonEl, balanceEl, from, to, ticket: { legs, odds, amount, payout }, format?, currency? }) -> Promise
        legs: [{ match: 'NAVI — Vitality', pick: 'П1 · NAVI', odds: 1.85 }]
        кнопка → «Печатаем билет» с прогрессом из точек; билет выезжает из купона над кнопкой и печатается построчно;
        галочка рисуется с пружиной; баланс прокручивается одометром from → to; звук «чек + монета».
     TiltFX.win({ amount, stake, anchorEl, currency?, balanceEl?, from?, to? }) -> Promise   // balanceEl+from+to — прокрутить баланс
        amount > stake — разлёт точек от anchorEl, сыплющиеся монеты, сумма крупно тикером;
        amount ≤ stake — нейтральное сообщение и другой звук, без праздника.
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
.tfx-slot{position:absolute;z-index:30;overflow:hidden;pointer-events:none;}
.tfx-ticket{position:relative;background:#FBFAF7;color:#121211;padding:14px 14px 12px;pointer-events:auto;cursor:pointer;
  box-shadow:0 1px 0 rgba(18,18,17,.12);transform:translate3d(0,100%,0);transition:transform ${D.xs}ms ${CSS_EASE};
  -webkit-mask:radial-gradient(circle 3px at 6px 0,transparent 98%,#000) 0 0/12px 100% repeat-x;
          mask:radial-gradient(circle 3px at 6px 0,transparent 98%,#000) 0 0/12px 100% repeat-x;}
.tfx-line{position:relative;display:block;}
.tfx-line+.tfx-line{margin-top:3px;}
.tfx-line canvas{display:block;clip-path:inset(0 100% 0 0);}
.tfx-line.done canvas{clip-path:none;}
.tfx-head{position:absolute;left:0;top:-1px;bottom:-1px;width:6px;background:#121211;opacity:0;}
.tfx-rule{height:0;border-top:1px dashed rgba(18,18,17,.35);margin:7px 0 6px;}
.tfx-foot{display:flex;align-items:center;gap:10px;margin-top:9px;}
.tfx-check{width:30px;height:30px;flex:none;transform:scale(.6);opacity:0;}
.tfx-check circle{fill:var(--accent,#D2401B);}
.tfx-check path{fill:none;stroke:#fff;stroke-width:3.2;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:24;stroke-dashoffset:24;}
.tfx-odo{display:inline-flex;font-variant-numeric:tabular-nums;white-space:pre;vertical-align:baseline;}
.tfx-odo .c{display:inline-block;height:1.15em;line-height:1.15em;overflow:hidden;vertical-align:bottom;}
.tfx-odo .s{display:block;transition:transform ${D.m}ms ${CSS_EASE};}
.tfx-odo .s b{display:block;height:1.15em;font:inherit;}
.tfx-fx{position:fixed;inset:0;pointer-events:none;z-index:60;}
.tfx-win{position:fixed;z-index:61;pointer-events:none;transform:translate(-50%,-100%);text-align:center;color:#121211;
  background:#FBFAF7;border:2px solid #121211;padding:10px 18px 12px;min-width:200px;}
.tfx-win small{display:block;font:500 13px/1.3 'IBM Plex Mono',ui-monospace,monospace;letter-spacing:.04em;text-transform:uppercase;color:#55534D;}
.tfx-win b{display:block;font:800 56px/1 Doto,'IBM Plex Mono',monospace;font-variation-settings:'ROND' 100;color:var(--accent,#D2401B);font-variant-numeric:tabular-nums;white-space:nowrap;}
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
    // треск печатающей головки на одну строку
    print(n, ms) { const c = ac(); if (!c) return; const t0 = c.currentTime; for (let i = 0; i < n; i++) noiseHit(c, t0 + (i * ms) / n / 1000, 2400 + Math.random() * 600, 6, 0.05, 0.012); },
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

  /* ---------- строка «матричного принтера»: текст → точки 9-игольчатой головки ---------- */
  function dotLine(left, right, width, { rows = 11, pitch = 1.6, weight = 500, color = '#121211' } = {}) {
    const cols = Math.floor(width / pitch);
    const sc = document.createElement('canvas'); sc.width = cols; sc.height = rows;
    const g = sc.getContext('2d', { willReadFrequently: true });
    g.font = weight + ' ' + (rows - 2) + "px 'IBM Plex Mono', ui-monospace, monospace";
    g.textBaseline = 'alphabetic'; g.fillStyle = '#000';
    const y = rows - 2.4;
    if (left) { g.textAlign = 'left'; g.fillText(left, 0, y, right ? cols * 0.64 : cols); }
    if (right) { g.textAlign = 'right'; g.fillText(right, cols, y, cols * 0.5); }
    const d = g.getImageData(0, 0, cols, rows).data;
    const dpr = DPR(), c = document.createElement('canvas');
    c.width = Math.round(cols * pitch * dpr); c.height = Math.round(rows * pitch * dpr);
    c.style.width = cols * pitch + 'px'; c.style.height = rows * pitch + 'px';
    const o = c.getContext('2d'); o.scale(dpr, dpr); o.fillStyle = color; o.beginPath();
    const r = pitch * 0.42;
    for (let yy = 0; yy < rows; yy++) for (let xx = 0; xx < cols; xx++) {
      const a = d[(yy * cols + xx) * 4 + 3];
      if (a > 96) { const cx = xx * pitch + pitch / 2, cy = yy * pitch + pitch / 2; o.moveTo(cx + r, cy); o.arc(cx, cy, r * (a > 190 ? 1 : 0.8), 0, 6.2832); }
    }
    o.fill();
    return c;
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

  /* ---------- ставка принята ---------- */
  let current = null;   // активный билет: прерывание заканчивает его сразу
  function finishCurrent() { if (current) { current.abort(); current = null; } }

  async function betPlaced(o) {
    injectCSS();
    finishCurrent();
    const btn = o.buttonEl, slip = o.slipEl || (btn && btn.parentElement), cur = o.currency || 'DEMO';
    const t = o.ticket || {}, legs = t.legs || [];
    const red = reduced();
    let aborted = false;
    const timers = [];
    const wait = (ms) => new Promise((r) => timers.push(setTimeout(r, ms)));

    // 1. кнопка → «Печатаем билет» с прогрессом из точек
    const btnHTML = btn ? btn.innerHTML : '', btnDisabled = btn ? btn.disabled : false;
    let dots = [];
    if (btn) {
      btn.classList.add('tfx-btn'); btn.disabled = true; btn.setAttribute('aria-busy', 'true');
      btn.innerHTML = '<span class="tfx-busy"><span>Печатаем билет</span><span class="tfx-dots" aria-hidden="true">' + '<i></i>'.repeat(8) + '</span></span>';
      dots = [...btn.querySelectorAll('.tfx-dots i')];
    }
    const progress = (k) => dots.forEach((d, i) => d.classList.toggle('on', i < Math.round(k * dots.length)));

    // 2. билет: слот над кнопкой внутри купона, бумага подаётся снизу вверх
    if (getComputedStyle(slip).position === 'static') slip.style.position = 'relative';
    const sr = slip.getBoundingClientRect(), br = (btn || slip).getBoundingClientRect();
    const inset = 10, W = Math.max(220, sr.width - inset * 2 - 4);
    const slot = document.createElement('div'); slot.className = 'tfx-slot';
    slot.style.left = (sr.width - W) / 2 - parseFloat(getComputedStyle(slip).borderLeftWidth || 0) + 'px'; slot.style.width = W + 'px';
    slot.style.bottom = (sr.bottom - br.top + 8 - parseFloat(getComputedStyle(slip).borderBottomWidth || 0)) + 'px';
    const ticket = document.createElement('div'); ticket.className = 'tfx-ticket';
    ticket.setAttribute('role', 'status'); ticket.setAttribute('aria-live', 'polite');
    const inner = W - 28;
    const no = String(Math.floor(100000 + Math.random() * 899999));
    const now = new Date(), hh = String(now.getHours()).padStart(2, '0'), mm = String(now.getMinutes()).padStart(2, '0');
    const spec = [
      { l: 'TILT · БИЛЕТ ' + no, r: hh + ':' + mm, o: { rows: 13, pitch: 1.7, weight: 600 } },
      { rule: true },
    ];
    legs.forEach((g) => { spec.push({ l: g.match, r: '' }); spec.push({ l: g.pick, r: (+g.odds).toFixed(2) }); });
    spec.push({ rule: true });
    if (Array.isArray(t.odds)) spec.push({ l: 'ОДИНОЧНЫЕ', r: legs.length + ' ШТ.' });
    else if (legs.length > 1) spec.push({ l: 'ЭКСПРЕСС · КФ', r: (+t.odds).toFixed(2) });
    else spec.push({ l: 'КОЭФФИЦИЕНТ', r: (+t.odds).toFixed(2) });
    spec.push({ l: 'СТАВКА', r: fmtNum(t.amount) + ' ' + cur });
    spec.push({ l: 'ВОЗМОЖНЫЙ ВЫИГРЫШ', r: fmtNum(t.payout) + ' ' + cur, o: { rows: 13, pitch: 1.7, weight: 600 } });
    const lines = [];
    spec.forEach((s) => {
      if (s.rule) { const r = document.createElement('div'); r.className = 'tfx-rule'; ticket.appendChild(r); lines.push({ el: r, rule: true }); return; }
      const ln = document.createElement('div'); ln.className = 'tfx-line';
      const cv = dotLine(s.l, s.r, inner, s.o); ln.appendChild(cv);
      const head = document.createElement('i'); head.className = 'tfx-head'; ln.appendChild(head);
      ticket.appendChild(ln); lines.push({ el: ln, cv, head, w: parseFloat(cv.style.width) });
    });
    const foot = document.createElement('div'); foot.className = 'tfx-foot';
    foot.innerHTML = '<svg class="tfx-check" viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="15"/><path d="M8.5 15.5l4.2 4.2 8.8-9.2"/></svg>';
    const okLine = dotLine('СТАВКА ПРИНЯТА', '', inner - 40, { rows: 13, pitch: 1.7, weight: 600 });
    const okWrap = document.createElement('div'); okWrap.className = 'tfx-line'; okWrap.appendChild(okLine);
    const okHead = document.createElement('i'); okHead.className = 'tfx-head'; okWrap.appendChild(okHead);
    foot.appendChild(okWrap); ticket.appendChild(foot);
    // текст для скринридера целиком
    const sr0 = document.createElement('span');
    sr0.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)';
    sr0.textContent = 'Ставка принята. ' + legs.map((g) => g.match + ', ' + g.pick + ', ' + g.odds).join('; ') + '. Сумма ' + fmtNum(t.amount) + ' ' + cur + ', возможный выигрыш ' + fmtNum(t.payout) + ' ' + cur + '.';
    ticket.appendChild(sr0);
    slot.appendChild(ticket); slip.appendChild(slot);
    const H = ticket.offsetHeight;
    // окно слота не выше купона: на коротком купоне ранние строки уходят вверх, как бумага из принтера
    const gap = br.top - sr.top, room = Math.max(8, Math.min(gap, Math.max(48, gap - 10)));   // строго внутри купона
    const SH = Math.min(H, room); slot.style.height = SH + 'px';
    if (SH < H) slot.style.webkitMaskImage = slot.style.maskImage = 'linear-gradient(180deg, transparent 0, #000 22px)';
    // где кончается каждая строка от верха билета: по ней подаём бумагу
    const ends = lines.map((l) => l.el.offsetTop + l.el.offsetHeight + 4);
    const feed = (y) => { ticket.style.transform = 'translate3d(0,' + (SH - y).toFixed(1) + 'px,0)'; };

    const state = {
      abort() {
        aborted = true; timers.forEach(clearTimeout); slot.remove();
        if (btn) { btn.innerHTML = btnHTML; btn.disabled = btnDisabled; btn.removeAttribute('aria-busy'); btn.classList.remove('tfx-btn'); }
        if (o.balanceEl && o.to != null) o.balanceEl.textContent = (o.format || fmtNum)(o.to);
      },
    };
    current = state;
    const check = foot.querySelector('.tfx-check'), checkPath = check.querySelector('path');

    if (red) {
      // без движения: билет появляется готовым, баланс меняется сразу
      ticket.style.transition = 'none'; feed(H);
      lines.forEach((l) => l.el.classList.add('done')); okWrap.classList.add('done');
      check.style.opacity = 1; check.style.transform = 'none'; checkPath.style.strokeDashoffset = 0;
      ticket.animate([{ opacity: 0 }, { opacity: 1 }], { duration: D.s, easing: CSS_EASE });
      progress(1); SND.receipt();
      if (o.balanceEl) await odometer(o.balanceEl, o.from, o.to, { format: o.format, instant: true });
    } else {
      // 3. печать построчно: подача бумаги на строку, затем головка проходит строку слева направо
      ticket.getBoundingClientRect(); feed(14);
      await wait(D.xs);
      for (let i = 0; i < lines.length && !aborted; i++) {
        const l = lines[i];
        feed(ends[i]);
        progress((i + 1) / (lines.length + 1));
        if (l.rule) { await wait(70); continue; }
        await wait(70);
        const ms = clamp(l.w * 0.55, 110, 170), steps = Math.max(8, Math.round(l.w / 9));
        l.cv.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: ms, easing: 'steps(' + steps + ', end)', fill: 'forwards' });
        l.head.animate([{ transform: 'translateX(0)', opacity: 1 }, { transform: 'translateX(' + l.w + 'px)', opacity: 1 }, { opacity: 0 }],
          { duration: ms + 60, easing: 'steps(' + steps + ', end)' });
        SND.print(steps, ms);
        await wait(ms);
        l.el.classList.add('done');
      }
      if (aborted) return;
      // 4. галочка: кружок на пружине, линия рисуется сама; звук чека; баланс-одометр
      feed(H); progress(1);
      await wait(D.xs);
      const sp = springFrames((x) => ({ transform: 'scale(' + (0.6 + 0.4 * x).toFixed(4) + ')', opacity: Math.min(1, x * 3).toFixed(3) }), { stiffness: 320, damping: 14 });
      check.animate(sp.frames, { duration: sp.duration, fill: 'forwards' });
      checkPath.animate([{ strokeDashoffset: 24 }, { strokeDashoffset: 0 }], { duration: D.s, delay: 90, easing: CSS_EASE, fill: 'forwards' });
      SND.receipt();
      okLine.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 170, delay: 120, easing: 'steps(16, end)', fill: 'forwards' });
      okHead.animate([{ transform: 'translateX(0)', opacity: 1 }, { transform: 'translateX(' + parseFloat(okLine.style.width) + 'px)', opacity: 1 }, { opacity: 0 }], { duration: 230, delay: 120, easing: 'steps(16, end)' });
      if (o.balanceEl) odometer(o.balanceEl, o.from, o.to, { format: o.format });
      await wait(Math.max(sp.duration, D.m) + 120);
    }
    if (aborted) return;
    if (btn) { btn.innerHTML = '<span class="tfx-busy">Ставка принята</span>'; }

    // 5. держим билет, потом он уходит обратно в слот (так же, как вышел); клик убирает раньше
    await Promise.race([wait(2600), new Promise((r) => ticket.addEventListener('click', r, { once: true }))]);
    if (aborted) return;
    if (red) { await ticket.animate([{ opacity: 1 }, { opacity: 0 }], { duration: D.xs, easing: CSS_EASE, fill: 'forwards' }).finished; }
    else { ticket.style.transition = 'transform ' + D.s + 'ms ' + CSS_EASE; feed(0); await wait(D.s); }
    if (aborted) return;
    slot.remove();
    if (btn) { btn.innerHTML = btnHTML; btn.disabled = btnDisabled; btn.removeAttribute('aria-busy'); btn.classList.remove('tfx-btn'); }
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
  window.TiltFX = { betPlaced, win, sound, MOTION, _springFrames: springFrames };
})();
