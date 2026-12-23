/* v8: поле из точек в настоящей перспективе, WebGL без библиотек.
   Плоскость уходит к горизонту и дышит волной. Её делят две команды: левая часть одного цвета, правая другого,
   граница стоит там, где её ставят шансы, и вдоль неё поднимается гребень. Выбор стороны пускает кольцо по полю, курсор продавливает.
   API: const f = Field.mount(canvas, { accent, ink, horizon:.5 });
        f.set({ share:0..1, side:'a'|'b'|'', accent, left:px, right:px, three:[цвет,цвет,цвет] }) — left/right: границы сцены, внутри них считается доля
        f.pulse(xPx) ; f.destroy()
   prefers-reduced-motion: один неподвижный кадр. За экраном и в скрытой вкладке не рисует. */
(function () {
  'use strict';
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const hex = (h) => { const v = parseInt(h.slice(1), 16); return [(v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]; };
  const VS = `
  attribute vec2 a; uniform vec2 uR; uniform float uD,uT,uHor,uCam,uF,uB,uB2,uSl,uMk; uniform vec2 uM; uniform vec3 uP; uniform float uStep;
  varying float vS; varying float vS2; varying float vA;
  float wave(vec2 p){
    float y = sin(p.x*.0060+uT*.55)*9. + sin(p.y*.0072-uT*.7+p.x*.0021)*13. + sin((p.x+p.y)*.0034+uT*.32)*10.;
    return y;
  }
  void main(){
    float X=a.x, Z=a.y, s=uF/Z;
    float sy0 = uHor + uCam*s;
    float bx = uB + (uR.y*.72 - sy0)*uSl;                 // граница: косая на экране
    float sx = uR.x*.5 + X*s;
    float y = wave(vec2(X,Z));
    float d = (sx-bx), d2 = d + uB - uB2;                   // d2: вторая граница, когда цветов три
    y += 40.*exp(-d*d/(2.*46.*46.)) + 40.*exp(-d2*d2/(2.*46.*46.));                        // гребень вдоль границы
    vec2 md = vec2(sx,sy0)-uM; y -= uMk*46.*exp(-dot(md,md)/(2.*70.*70.));
    float pr = length(vec2((sx-uP.x), (sy0-uR.y*.8)*2.2)) - uP.y*760.;
    y += uP.z*34.*exp(-pr*pr/(2.*54.*54.));
    float sy = sy0 - y*s;
    float far = smoothstep(uHor, uHor+uR.y*.17, sy0), near = 1.-smoothstep(uR.y*.80, uR.y*1.0, sy0);
    float r = uStep*s*(.22 + .0085*y + .10*smoothstep(0.,260.,min(abs(d),abs(d2))));
    r = clamp(r, 0., uStep*s*.47) * far * near;
    vS = step(0., d); vS2 = step(0., d2); vA = 1.;
    gl_Position = vec4(sx/uR.x*2.-1., 1.-sy/uR.y*2., 0., 1.);
    gl_PointSize = max(0., r*2.*uD) + 1.;
    if (r < .22) gl_Position = vec4(2.,2.,2.,1.);
  }`;
  const FS = `precision mediump float; uniform vec3 uA,uK,uC; varying float vS; varying float vS2; varying float vA;
  void main(){ float l=length(gl_PointCoord-.5); float w=fwidthish(); float k=1.-smoothstep(.5-w,.5,l); if(k<=0.) discard; vec3 c=mix(mix(uA,uK,vS),uC,vS2); gl_FragColor=vec4(c*k,k); }`;

  function mount(cv, o) {
    o = Object.assign({ accent: '#FF7A2A', ink: '#15120F', horizon: 0.5, step: 13 }, o);
    const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return { set() {}, pulse() {}, destroy() {}, ok: false };
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); return x; };
    const P = gl.createProgram();
    gl.attachShader(P, sh(gl.VERTEX_SHADER, VS.replace('varying float vA;', 'varying float vA; varying float vW;').replace('gl_PointSize = max(0., r*2.*uD) + 1.;', 'gl_PointSize = max(0., r*2.*uD) + 1.; vW = 1.2/gl_PointSize;')));
    gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS.replace('varying float vA;', 'varying float vA; varying float vW;').replace('fwidthish()', 'min(vW,.5)')));
    gl.linkProgram(P); gl.useProgram(P);
    const U = {}; ['uR', 'uD', 'uT', 'uHor', 'uCam', 'uF', 'uB', 'uSl', 'uM', 'uMk', 'uP', 'uStep', 'uA', 'uK', 'uB2', 'uC'].forEach((n) => { U[n] = gl.getUniformLocation(P, n); });
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); const la = gl.getAttribLocation(P, 'a'); gl.enableVertexAttribArray(la); gl.vertexAttribPointer(la, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    let W = 0, H = 0, R = 1, n = 0, hor = 0, cam = 0, raf = 0, dead = false, seen = true, last = 0, T = 3.2;
    const F = 520;
    const st = { share: .5, left: 0, right: 0, bx: null, flip: 0, side: '', col: [hex(o.accent), hex(o.ink)], to: [hex(o.accent), hex(o.ink)], acc: hex(o.accent), ink: hex(o.ink) };
    const m = { x: -999, y: -999, tx: 0, ty: 0, k: 0, on: false }, p = { x: 0, t: 2 };
    function size() {
      const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
      W = w; H = h; R = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(W * R); cv.height = Math.round(H * R);
      hor = H * o.horizon; cam = H - hor;            // у нижнего края холста масштаб 1
      const pts = [], step = o.step; let j = 0;
      for (let z = F * .94; z < F * 5.2; z += step * 1.55, j++) {
        const s = F / z, half = W * .54 / s, off = j % 2 ? step / 2 : 0, c = Math.ceil(half / step);
        for (let i = -c; i <= c; i++) pts.push(i * step + off, z);
      }
      n = pts.length / 2; gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW); gl.viewport(0, 0, cv.width, cv.height); target(true); kick();
    }
    const goal = () => { const l = st.left, r = st.right || W; return l + (r - l) * st.share; };
    function target(now) { if (now || st.bx == null) st.bx = goal(); }
    function draw() {
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(U.uR, W, H); gl.uniform1f(U.uD, R); gl.uniform1f(U.uT, T); gl.uniform1f(U.uHor, hor); gl.uniform1f(U.uCam, cam); gl.uniform1f(U.uF, F);
      gl.uniform1f(U.uB, st.bx); gl.uniform1f(U.uSl, .32); gl.uniform2f(U.uM, m.x, m.y); gl.uniform1f(U.uMk, m.k); gl.uniform3f(U.uP, p.x, p.t, p.t < 1.4 ? Math.max(0, 1 - p.t / 1.4) : 0); gl.uniform1f(U.uStep, o.step);
      gl.uniform3fv(U.uA, st.col[0]); gl.uniform3fv(U.uK, st.col[1]); gl.uniform1f(U.uB2, st.three ? st.left + ((st.right || W) - st.left) * 2 / 3 : 1e5); gl.uniform3fv(U.uC, st.three ? st.three[2] : st.ink); gl.drawArrays(gl.POINTS, 0, n);
    }
    function frame(now) {
      raf = 0; if (dead || !seen || document.hidden) { last = 0; return; }
      const dt = last ? Math.min(.05, (now - last) / 1000) : .016; last = now;
      const still = RM.matches;
      if (!still) T += dt;
      const q = still ? 1 : 1 - Math.exp(-dt * 5);
      st.bx += (goal() - st.bx) * q;
      for (let i = 0; i < 2; i++) for (let c = 0; c < 3; c++) st.col[i][c] += (st.to[i][c] - st.col[i][c]) * q;
      m.k += ((m.on && !still ? 1 : 0) - m.k) * q; m.x += (m.tx - m.x) * (1 - Math.exp(-dt * 11)); m.y += (m.ty - m.y) * (1 - Math.exp(-dt * 11));
      if (p.t < 2) p.t += dt * .95;
      draw(); if (!still) kick();
    }
    const kick = () => { if (!raf && !dead) raf = requestAnimationFrame(frame); };
    const move = (e) => { if (e.pointerType === 'touch') return; const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, on = y > hor - 30 && y < H; if (on && !m.on) { m.x = x; m.y = y; } m.on = on; if (on) { m.tx = x; m.ty = y; } };
    addEventListener('pointermove', move, { passive: true });
    const ro = new ResizeObserver(size); ro.observe(cv);
    const io = new IntersectionObserver((e) => { seen = e[0].isIntersecting; if (seen) kick(); }); io.observe(cv);
    const vis = () => { if (!document.hidden) kick(); }; document.addEventListener('visibilitychange', vis);
    return {
      ok: true,
      set(v) {
        ['share', 'left', 'right', 'side'].forEach((k) => { if (v[k] != null) st[k] = v[k]; });
        if (v.accent) st.acc = hex(v.accent);
        if (v.ink) st.ink = hex(v.ink);
        if (v.three) { st.three = v.three.map(hex); st.share = 1 / 3; }   // три цвета поровну слева направо
        st.to = st.side === 'b' ? [st.ink, st.acc] : [st.acc, st.ink]; if (st.three) st.to = st.three.slice(0, 2); st.to = st.to.map((c) => c.slice());
        if (v.now) { st.col = st.to.map((c) => c.slice()); target(true); }
        kick();
      },
      pulse(x) { if (RM.matches) return; p.x = x; p.t = 0; kick(); },
      get boundary() { return goal(); },
      destroy() { dead = true; ro.disconnect(); io.disconnect(); removeEventListener('pointermove', move); document.removeEventListener('visibilitychange', vis); },
    };
  }
  window.Field = { mount };
})();
