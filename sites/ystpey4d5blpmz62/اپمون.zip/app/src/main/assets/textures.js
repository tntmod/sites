'use strict';
/* =========================================================
   Procedural textures (canvas -> WebGL) + procedural audio
   ========================================================= */

const Tex = {
  build(gl) {
    let seed = 20261230;
    const R = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const T = {};

    T.white = this.make(gl, 4, 4, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); });

    /* ---- stone wall ---- */
    T.stone = this.make(gl, 128, 128, (c, w, h) => {
      c.fillStyle = '#221f2b'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 700; i++) {
        const v = Math.floor(22 + R() * 46);
        c.fillStyle = 'rgba(' + v + ',' + (v - 2) + ',' + (v + 9) + ',' + (0.2 + R() * 0.3) + ')';
        c.fillRect(R() * w, R() * h, 1 + R() * 3, 1 + R() * 3);
      }
      for (let row = 0; row < 4; row++) {
        const off = (row % 2) * 22;
        for (let col = -1; col < 4; col++) {
          const x = col * 44 + off, y = row * 32;
          const v = Math.floor(36 + R() * 22);
          c.fillStyle = 'rgb(' + v + ',' + (v - 3) + ',' + (v + 10) + ')';
          c.fillRect(x + 1, y + 1, 42, 30);
          c.fillStyle = 'rgba(255,255,255,.05)'; c.fillRect(x + 2, y + 2, 40, 3);
          c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(x + 2, y + 28, 40, 3);
          c.strokeStyle = 'rgba(7,5,11,.8)'; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, 42, 30);
          if (R() < 0.35) { // moss / stain
            c.fillStyle = 'rgba(40,70,55,.22)';
            c.beginPath(); c.ellipse(x + 8 + R() * 26, y + 8 + R() * 14, 6 + R() * 8, 4 + R() * 5, 0, 0, 7); c.fill();
          }
        }
      }
      c.strokeStyle = 'rgba(5,4,9,.65)'; c.lineWidth = 1;
      for (let i = 0; i < 5; i++) {
        let x = R() * w, y = R() * h; c.beginPath(); c.moveTo(x, y);
        for (let k = 0; k < 5; k++) { x += (R() - 0.5) * 24; y += (R() - 0.5) * 24; c.lineTo(x, y); }
        c.stroke();
      }
    });

    /* ---- floor ---- */
    T.floor = this.make(gl, 128, 128, (c, w, h) => {
      c.fillStyle = '#0f0d15'; c.fillRect(0, 0, w, h);
      for (let gy = 0; gy < 4; gy++) for (let gx = 0; gx < 4; gx++) {
        const v = Math.floor(26 + R() * 20);
        c.fillStyle = 'rgb(' + v + ',' + (v - 2) + ',' + (v + 8) + ')';
        const x = gx * 32 + 2 + (R() - 0.5) * 2, y = gy * 32 + 2 + (R() - 0.5) * 2;
        c.beginPath(); c.roundRect ? c.roundRect(x, y, 28, 28, 6) : c.rect(x, y, 28, 28); c.fill();
        c.fillStyle = 'rgba(255,255,255,.045)'; c.fillRect(x + 3, y + 3, 22, 2);
        c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x + 3, y + 24, 22, 2);
        if (R() < 0.3) { c.strokeStyle = 'rgba(4,3,8,.7)'; c.beginPath(); c.moveTo(x + 4, y + 6 + R() * 16); c.lineTo(x + 24, y + 6 + R() * 16); c.stroke(); }
      }
      for (let i = 0; i < 300; i++) { const v = Math.floor(10 + R() * 40); c.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 8) + ',.25)'; c.fillRect(R() * w, R() * h, 2, 2); }
    });

    /* ---- ceiling ---- */
    T.ceil = this.make(gl, 128, 128, (c, w, h) => {
      c.fillStyle = '#0c0b12'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 500; i++) { const v = Math.floor(8 + R() * 26); c.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 7) + ',.5)'; c.fillRect(R() * w, R() * h, 2 + R() * 4, 2 + R() * 4); }
      c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 2;
      for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(R() * w, 0); c.lineTo(R() * w, h); c.stroke(); }
    });

    /* ---- paper note ---- */
    T.paper = this.make(gl, 128, 128, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#efe3c4'); g.addColorStop(1, '#cdbb95');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 200; i++) { c.fillStyle = 'rgba(90,66,30,' + (0.04 + R() * 0.08) + ')'; c.fillRect(R() * w, R() * h, 2 + R() * 6, 2 + R() * 6); }
      c.strokeStyle = 'rgba(110,80,40,.55)'; c.lineWidth = 2; c.strokeRect(4, 4, w - 8, h - 8);
      c.fillStyle = 'rgba(52,36,20,.8)';
      for (let y = 20; y < h - 16; y += 9) {
        let x = 14;
        while (x < w - 16 - R() * 26) { const len = 4 + R() * 14; c.fillRect(x, y, len, 2); x += len + 4; }
      }
      c.strokeStyle = 'rgba(150,30,30,.8)'; c.lineWidth = 2; c.beginPath(); c.arc(100, 100, 12, 0, 7); c.stroke();
      c.fillStyle = 'rgba(150,30,30,.85)'; c.fillRect(96, 94, 8, 12);
    });

    /* ---- ancient gate / door ---- */
    T.gate = this.make(gl, 128, 128, (c, w, h) => {
      c.fillStyle = '#211d2b'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) { const v = Math.floor(24 + R() * 30); c.fillStyle = 'rgba(' + v + ',' + (v - 2) + ',' + (v + 9) + ',.45)'; c.fillRect(R() * w, R() * h, 2 + R() * 4, 2 + R() * 4); }
      c.strokeStyle = 'rgba(6,4,10,.85)'; c.lineWidth = 3; c.strokeRect(5, 5, w - 10, h - 10);
      // carved rings
      c.strokeStyle = 'rgba(70,205,240,.55)'; c.lineWidth = 3;
      c.beginPath(); c.arc(64, 60, 34, 0, 7); c.stroke();
      c.beginPath(); c.arc(64, 60, 24, 0, 7); c.stroke();
      // skull
      c.fillStyle = 'rgba(215,210,225,.85)';
      c.beginPath(); c.ellipse(64, 54, 15, 16, 0, 0, 7); c.fill();
      c.fillRect(55, 62, 18, 12);
      c.fillStyle = '#0a0812';
      c.beginPath(); c.ellipse(57, 53, 4, 5, 0, 0, 7); c.fill();
      c.beginPath(); c.ellipse(71, 53, 4, 5, 0, 0, 7); c.fill();
      c.fillRect(60, 68, 2, 6); c.fillRect(64, 68, 2, 6); c.fillRect(68, 68, 2, 6);
      // runes around
      c.strokeStyle = 'rgba(120,230,255,.65)'; c.lineWidth = 2;
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * Math.PI * 2, x = 64 + Math.cos(a) * 44, y = 60 + Math.sin(a) * 44;
        c.beginPath(); c.moveTo(x - 3, y - 4); c.lineTo(x + 2, y); c.lineTo(x - 2, y + 4); c.stroke();
      }
      c.fillStyle = 'rgba(60,200,240,.35)'; c.fillRect(60, 96, 8, 22);
    });

    /* ---- glowing rune symbols (transparent) ---- */
    const runeBase = (draw) => this.make(gl, 128, 128, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.strokeStyle = '#ffffff'; c.fillStyle = '#ffffff';
      c.lineWidth = 8; c.lineCap = 'round'; c.lineJoin = 'round';
      c.shadowColor = 'rgba(190,240,255,1)'; c.shadowBlur = 16;
      draw(c);
      c.shadowBlur = 0;
    });
    // moon (crescent)
    T.runeMoon = runeBase((c) => {
      c.beginPath(); c.arc(60, 64, 42, 0, Math.PI * 2); c.fill();
      c.globalCompositeOperation = 'destination-out';
      c.beginPath(); c.arc(82, 60, 36, 0, Math.PI * 2); c.fill();
      c.globalCompositeOperation = 'source-over';
      c.beginPath(); c.arc(60, 64, 46, 0, Math.PI * 2); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3; c.stroke();
    });
    // sun
    T.runeSun = runeBase((c) => {
      c.beginPath(); c.arc(64, 64, 18, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(64, 64, 33, 0, Math.PI * 2); c.lineWidth = 4; c.stroke();
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2;
        c.beginPath(); c.moveTo(64 + Math.cos(a) * 42, 64 + Math.sin(a) * 42);
        c.lineTo(64 + Math.cos(a) * 54, 64 + Math.sin(a) * 54); c.lineWidth = 7; c.stroke();
      }
    });
    // star (5 points)
    T.runeStar = runeBase((c) => {
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 20 : 48;
        const x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r;
        i ? c.lineTo(x, y) : c.moveTo(x, y);
      }
      c.closePath(); c.lineWidth = 6; c.stroke();
      c.fill();
    });

    /* ---- coin ---- */
    T.coin = this.make(gl, 64, 64, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      const g = c.createRadialGradient(26, 22, 4, 32, 32, 30);
      g.addColorStop(0, '#fff6c9'); g.addColorStop(0.45, '#ffd05a'); g.addColorStop(1, '#b8741a');
      c.fillStyle = g; c.shadowColor = 'rgba(255,200,90,.9)'; c.shadowBlur = 10;
      c.beginPath(); c.arc(32, 32, 22, 0, 7); c.fill(); c.shadowBlur = 0;
      c.strokeStyle = 'rgba(120,70,10,.8)'; c.lineWidth = 3; c.beginPath(); c.arc(32, 32, 16, 0, 7); c.stroke();
      c.fillStyle = 'rgba(120,70,10,.85)';
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 5 : 11;
        const x = 32 + Math.cos(a) * r, y = 32 + Math.sin(a) * r;
        i ? c.lineTo(x, y) : c.moveTo(x, y);
      }
      c.closePath(); c.fill();
    });

    /* ---- soft glow ---- */
    T.glow = this.make(gl, 64, 64, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      const g = c.createRadialGradient(32, 32, 1, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    });

    /* ---- phantom (billboard + jumpscare) ---- */
    T.ghost = this.make(gl, 128, 256, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      let g = c.createRadialGradient(64, 130, 8, 64, 130, 100);
      g.addColorStop(0, 'rgba(150,215,255,.42)'); g.addColorStop(0.5, 'rgba(115,85,255,.22)'); g.addColorStop(1, 'rgba(70,35,170,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      // body
      c.beginPath();
      c.moveTo(64, 12);
      c.bezierCurveTo(30, 12, 18, 48, 22, 84);
      c.bezierCurveTo(24, 108, 10, 126, 14, 164);
      c.lineTo(26, 154); c.lineTo(34, 184); c.lineTo(46, 158); c.lineTo(58, 192); c.lineTo(68, 160);
      c.lineTo(82, 186); c.lineTo(92, 156); c.lineTo(106, 174); c.lineTo(114, 138);
      c.bezierCurveTo(110, 112, 104, 104, 106, 84);
      c.bezierCurveTo(110, 48, 98, 12, 64, 12);
      c.closePath();
      g = c.createLinearGradient(0, 10, 0, 196);
      g.addColorStop(0, '#f6faff'); g.addColorStop(0.42, '#d3e4ff'); g.addColorStop(0.78, 'rgba(150,180,250,.8)'); g.addColorStop(1, 'rgba(90,110,220,.12)');
      c.fillStyle = g; c.shadowColor = 'rgba(120,220,255,.95)'; c.shadowBlur = 18; c.fill(); c.shadowBlur = 0;
      // hood shadow
      c.beginPath(); c.ellipse(64, 78, 30, 38, 0, 0, 7); c.fillStyle = 'rgba(18,14,48,.62)'; c.fill();
      // eyes
      for (const ex of [50, 78]) {
        c.beginPath(); c.ellipse(ex, 80, 8, 12, 0, 0, 7); c.fillStyle = '#03040a'; c.fill();
        c.shadowColor = '#3fe6ff'; c.shadowBlur = 10; c.strokeStyle = 'rgba(90,235,255,.95)'; c.lineWidth = 2; c.stroke(); c.shadowBlur = 0;
      }
      // mouth
      c.beginPath(); c.ellipse(64, 112, 7, 15, 0, 0, 7); c.fillStyle = '#03040a'; c.fill();
      // veins / claws
      c.strokeStyle = 'rgba(30,30,90,.35)'; c.lineWidth = 1.5;
      for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(30 + R() * 68, 120 + R() * 50); c.lineTo(30 + R() * 68, 120 + R() * 50); c.stroke(); }
    });

    return T;
  },

  make(gl, w, h, fn) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const c = cv.getContext('2d');
    fn(c, w, h, cv);
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    t.canvas = cv;
    t.url = cv.toDataURL('image/png');
    return t;
  }
};

/* =========================================================
   Procedural audio (WebAudio) - no external files
   ========================================================= */
const Snd = {
  ctx: null, master: null, ready: false, lastHeart: 0,

  init() {
    if (this.ctx) { this.resume(); return; }
    try {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return;
      const ctx = new A();
      this.ctx = ctx;
      const master = ctx.createGain(); master.gain.value = 0.85; master.connect(ctx.destination);
      this.master = master;

      // low creepy drone
      const dg = ctx.createGain(); dg.gain.value = 0.055; dg.connect(master);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 170; lp.Q.value = 2; lp.connect(dg);
      [41.2, 55.3, 82.4, 110.6].forEach((hz, i) => {
        const o = ctx.createOscillator();
        o.type = i === 3 ? 'triangle' : 'sawtooth';
        o.frequency.value = hz;
        const g = ctx.createGain(); g.gain.value = i === 3 ? 0.18 : 0.4;
        o.connect(g); g.connect(lp); o.start();
        const lfo = ctx.createOscillator(); lfo.frequency.value = 0.05 + i * 0.013;
        const lg = ctx.createGain(); lg.gain.value = 1.2 + i; lfo.connect(lg); lg.connect(o.frequency); lfo.start();
      });

      // dark wind / whispers (filtered noise)
      const len = Math.floor(ctx.sampleRate * 3);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 380; bp.Q.value = 0.8;
      const ng = ctx.createGain(); ng.gain.value = 0.03;
      src.connect(bp); bp.connect(ng); ng.connect(master); src.start();
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.11;
      const lg = ctx.createGain(); lg.gain.value = 200; lfo.connect(lg); lg.connect(bp.frequency); lfo.start();

      this.ready = true;
    } catch (e) { this.ctx = null; }
  },

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') { try { this.ctx.resume(); } catch (e) {} }
  },

  tone(freq, dur, type, gain, slideTo) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain || 0.2, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.05);
  },

  noise(dur, freq, gain, type) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.4);
    const s = ctx.createBufferSource(); s.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = freq || 500; f.Q.value = 1.1;
    const g = ctx.createGain(); g.gain.value = gain || 0.25;
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t);
  },

  sfx(name) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    switch (name) {
      case 'pickup':
        this.tone(880, 0.12, 'sine', 0.18); this.tone(1320, 0.22, 'sine', 0.14); break;
      case 'coin':
        this.tone(1046, 0.1, 'triangle', 0.16); this.tone(1568, 0.25, 'triangle', 0.14); break;
      case 'rune':
        this.tone(330, 0.3, 'triangle', 0.2, 660); this.tone(660, 0.5, 'sine', 0.14, 990); break;
      case 'wrong':
        this.tone(160, 0.5, 'sawtooth', 0.25, 55); this.noise(0.4, 300, 0.25, 'lowpass'); break;
      case 'scream':
        this.noise(0.9, 900, 0.5, 'bandpass');
        this.tone(620, 0.8, 'sawtooth', 0.22, 110);
        this.tone(930, 0.7, 'square', 0.1, 180);
        break;
      case 'hit':
        this.tone(110, 0.35, 'square', 0.3, 45); this.noise(0.25, 200, 0.35, 'lowpass'); break;
      case 'gate':
        this.tone(65, 1.2, 'sawtooth', 0.32, 40); this.tone(440, 0.9, 'sine', 0.14, 880); this.noise(0.8, 600, 0.18); break;
      case 'buy':
        this.tone(784, 0.1, 'triangle', 0.18); this.tone(1174, 0.22, 'triangle', 0.16); break;
      case 'step':
        this.noise(0.09, 140, 0.12, 'lowpass'); break;
      case 'click':
        this.tone(520, 0.06, 'square', 0.08); break;
      case 'charm':
        this.tone(523, 0.3, 'sine', 0.15, 1046); this.tone(784, 0.5, 'triangle', 0.12); break;
      case 'wake':
        this.tone(50, 1.4, 'sawtooth', 0.35, 80); this.noise(1.3, 250, 0.3); break;
    }
  },

  heartbeat(intensity) {
    if (!this.ctx) return;
    const now = performance.now();
    const gap = 900 - Math.floor(intensity * 520);
    if (now - this.lastHeart < gap) return;
    this.lastHeart = now;
    this.tone(58, 0.16, 'sine', 0.25 + intensity * 0.25, 40);
    setTimeout(() => this.tone(50, 0.14, 'sine', 0.18 + intensity * 0.2, 36), 150);
  }
};
