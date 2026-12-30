'use strict';
/* =========================================================
   FIRE TO PHANTOM - mini WebGL engine (procedural, offline)
   ========================================================= */

const M4 = {
  perspective(fov, aspect, near, far) {
    const f = 1 / Math.tan(fov / 2), nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0
    ]);
  },
  lookAt(e, t, u) {
    let zx = e[0] - t[0], zy = e[1] - t[1], zz = e[2] - t[2];
    let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
    let xx = u[1] * zz - u[2] * zy, xy = u[2] * zx - u[0] * zz, xz = u[0] * zy - u[1] * zx;
    l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return new Float32Array([
      xx, yx, zx, 0,
      xy, yy, zy, 0,
      xz, yz, zz, 0,
      -(xx * e[0] + xy * e[1] + xz * e[2]),
      -(yx * e[0] + yy * e[1] + yz * e[2]),
      -(zx * e[0] + zy * e[1] + zz * e[2]), 1
    ]);
  },
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      }
    }
    return o;
  },
  model(x, y, z, sx, sy, sz, ry) {
    const c = Math.cos(ry || 0), s = Math.sin(ry || 0);
    return new Float32Array([
      sx * c, 0, -sx * s, 0,
      0, sy, 0, 0,
      sz * s, 0, sz * c, 0,
      x, y, z, 1
    ]);
  },
  billboard(px, py, pz, w, h, r, u, f) {
    return new Float32Array([
      r[0] * w, r[1] * w, r[2] * w, 0,
      u[0] * h, u[1] * h, u[2] * h, 0,
      f[0], f[1], f[2], 0,
      px, py, pz, 1
    ]);
  }
};

const VS = `
attribute vec3 aPos;
attribute vec3 aNormal;
attribute vec2 aUV;
uniform mat4 uVP;
uniform mat4 uModel;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec2 vUV;
void main(){
  vec4 w = uModel * vec4(aPos, 1.0);
  vWorld = w.xyz;
  vNormal = normalize(vec3(uModel * vec4(aNormal, 0.0)));
  vUV = aUV;
  gl_Position = uVP * w;
}`;

const FS = `
precision mediump float;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec2 vUV;
uniform sampler2D uTex;
uniform vec4 uColor;
uniform float uUseTex;
uniform float uEmissive;
uniform vec3 uCam;
uniform vec3 uLightPos;
uniform vec3 uLightDir;
uniform float uLightOn;
uniform vec3 uFogColor;
uniform float uFogFar;
uniform float uTime;
void main(){
  vec4 t = texture2D(uTex, vUV);
  vec3 base = mix(vec3(1.0), t.rgb, uUseTex) * uColor.rgb;
  float alpha = uColor.a * mix(1.0, t.a, uUseTex);
  vec3 N = normalize(vNormal);
  vec3 light = vec3(0.0);
  if(uLightOn > 0.001){
    vec3 L = uLightPos - vWorld;
    float dist = length(L);
    L /= max(dist, 0.0001);
    float spot = dot(-L, normalize(uLightDir));
    float cone = smoothstep(0.30, 0.80, spot);
    float att = 1.0 / (1.0 + 0.20 * dist + 0.05 * dist * dist);
    float diff = max(dot(N, L), 0.0) * 0.85 + 0.15;
    light += vec3(1.0, 0.90, 0.68) * cone * att * diff * 3.5 * uLightOn;
    light += vec3(0.50, 0.58, 0.85) * att * 0.26 * uLightOn;
  }
  light += vec3(0.085, 0.095, 0.14) * (0.55 + 0.45 * max(N.y, 0.0));
  vec3 col = base * light + base * uEmissive;
  float d = length(vWorld - uCam);
  float fog = clamp((d - 2.0) / max(uFogFar - 2.0, 1.0), 0.0, 1.0);
  fog = fog * fog;
  col = mix(col, uFogColor, fog);
  alpha *= (1.0 - fog * 0.92);
  gl_FragColor = vec4(col, alpha);
}`;

const Gfx = {
  gl: null, canvas: null, W: 1, H: 1, vp: null, loc: {},
  box: null, quad: null, tex: {},
  camPos: [0, 1.65, 0], fwd: [0, 0, -1], right: [1, 0, 0], up: [0, 1, 0],
  fogFar: 15, time: 0,

  init(canvas) {
    const gl = canvas.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'high-performance' })
      || canvas.getContext('experimental-webgl');
    if (!gl) throw new Error('WebGL در دسترس نیست');
    this.gl = gl; this.canvas = canvas;

    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    this.prog = prog;

    const A = { aPos: gl.getAttribLocation(prog, 'aPos'), aNormal: gl.getAttribLocation(prog, 'aNormal'), aUV: gl.getAttribLocation(prog, 'aUV') };
    this.attrib = A;
    ['uVP', 'uModel', 'uTex', 'uColor', 'uUseTex', 'uEmissive', 'uCam', 'uLightPos', 'uLightDir', 'uLightOn', 'uFogColor', 'uFogFar', 'uTime'].forEach(n => {
      this.loc[n] = gl.getUniformLocation(prog, n);
    });

    // ---- box mesh (24 verts, 36 indices)
    const faces = [
      { n: [0, 0, 1], v: [[-.5, -.5, .5], [.5, -.5, .5], [.5, .5, .5], [-.5, .5, .5]] },
      { n: [0, 0, -1], v: [[.5, -.5, -.5], [-.5, -.5, -.5], [-.5, .5, -.5], [.5, .5, -.5]] },
      { n: [1, 0, 0], v: [[.5, -.5, .5], [.5, -.5, -.5], [.5, .5, -.5], [.5, .5, .5]] },
      { n: [-1, 0, 0], v: [[-.5, -.5, -.5], [-.5, -.5, .5], [-.5, .5, .5], [-.5, .5, -.5]] },
      { n: [0, 1, 0], v: [[-.5, .5, .5], [.5, .5, .5], [.5, .5, -.5], [-.5, .5, -.5]] },
      { n: [0, -1, 0], v: [[-.5, -.5, -.5], [.5, -.5, -.5], [.5, -.5, .5], [-.5, -.5, .5]] }
    ];
    const bv = [], bi = [];
    faces.forEach((f, fi) => {
      const uv = [[0, 1], [1, 1], [1, 0], [0, 0]];
      f.v.forEach((p, i) => {
        bv.push(p[0], p[1], p[2], f.n[0], f.n[1], f.n[2], uv[i][0], uv[i][1]);
      });
      const b = fi * 4;
      bi.push(b, b + 1, b + 2, b, b + 2, b + 3);
    });
    this.box = this.mesh(new Float32Array(bv), new Uint16Array(bi));

    // ---- quad mesh (billboard / wall paper)
    const qv = new Float32Array([
      -.5, -.5, 0, 0, 0, 1, 0, 1,
      .5, -.5, 0, 0, 0, 1, 1, 1,
      .5, .5, 0, 0, 0, 1, 1, 0,
      -.5, .5, 0, 0, 0, 1, 0, 0
    ]);
    this.quad = this.mesh(qv, new Uint16Array([0, 1, 2, 0, 2, 3]));

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);

    this.tex = Tex.build(gl);
    this.resize();
  },

  mesh(verts, idx) {
    const gl = this.gl, A = this.attrib;
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    return { vbo, ibo, count: idx.length, stride: 8 * 4 };
  },

  _bind(m) {
    const gl = this.gl, A = this.attrib;
    gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ibo);
    gl.enableVertexAttribArray(A.aPos); gl.vertexAttribPointer(A.aPos, 3, gl.FLOAT, false, m.stride, 0);
    gl.enableVertexAttribArray(A.aNormal); gl.vertexAttribPointer(A.aNormal, 3, gl.FLOAT, false, m.stride, 12);
    gl.enableVertexAttribArray(A.aUV); gl.vertexAttribPointer(A.aUV, 2, gl.FLOAT, false, m.stride, 24);
  },

  resize() {
    const c = this.canvas;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(c.clientWidth * dpr)), h = Math.max(1, Math.floor(c.clientHeight * dpr));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    this.W = w; this.H = h;
  },

  beginFrame(camX, camY, camZ, yaw, pitch, lightOn, time) {
    const gl = this.gl;
    this.time = time;
    const cp = Math.cos(pitch);
    const fx = -Math.sin(yaw) * cp, fy = Math.sin(pitch), fz = -Math.cos(yaw) * cp;
    const rfx = -Math.sin(yaw), rfz = -Math.cos(yaw);
    const rx = Math.cos(yaw), ry = 0, rz = -Math.sin(yaw);
    this.camPos = [camX, camY, camZ];
    this.fwd = [fx, fy, fz];
    this.right = [rx, ry, rz];
    // up = right x forward
    this.up = [ry * fz - rz * fy, rz * fx - rx * fz, rx * fy - ry * fx];

    gl.viewport(0, 0, this.W, this.H);
    // پاک‌سازی بافر عمق فقط وقتی depthMask روشن است (بعد از رسم کوادهای شفاف خاموش می‌شود)
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.clearColor(0.012, 0.010, 0.022, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const proj = M4.perspective(1.02, this.W / this.H, 0.05, 46);
    const view = M4.lookAt(this.camPos, [camX + fx, camY + fy, camZ + fz], [0, 1, 0]);
    this.vp = M4.mul(proj, view);

    const L = this.loc;
    gl.uniformMatrix4fv(L.uVP, false, this.vp);
    gl.uniform3f(L.uCam, camX, camY, camZ);
    gl.uniform3f(L.uLightDir, fx, fy, fz);
    gl.uniform3f(L.uLightPos, camX + rx * 0.22 - this.up[0] * 0.18, camY - 0.18, camZ + rz * 0.22 - this.up[2] * 0.18);
    gl.uniform1f(L.uLightOn, lightOn);
    gl.uniform3f(L.uFogColor, 0.012, 0.010, 0.022);
    this.fogFar = lightOn > 0.2 ? 15.5 : 8.5;
    gl.uniform1f(L.uFogFar, this.fogFar);
    gl.uniform1f(L.uTime, time);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(L.uTex, 0);

    // world-up vector for billboards (cylindrical billboards look better for ghost)
    this.up = [0, 1, 0];
    void rfx; void rfz;
  },

  drawBox(model, tex, col, emissive, alpha) {
    this._draw(this.box, model, tex, col, emissive === undefined ? 0 : emissive, alpha === undefined ? 1 : alpha, 'box');
  },

  drawQuad(model, tex, col, emissive, alpha, additive) {
    this._draw(this.quad, model, tex, col, emissive === undefined ? 0 : emissive, alpha === undefined ? 1 : alpha, additive ? 'add' : 'quad');
  },

  _draw(mesh, model, tex, col, emissive, alpha, mode) {
    const gl = this.gl, L = this.loc;
    if (mode === 'box') { gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.CULL_FACE); }
    else {
      gl.enable(gl.BLEND); gl.depthMask(false); gl.disable(gl.CULL_FACE);
      gl.blendFunc(gl.SRC_ALPHA, mode === 'add' ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
    }
    this._bind(mesh);
    gl.uniformMatrix4fv(L.uModel, false, model);
    gl.bindTexture(gl.TEXTURE_2D, tex || this.tex.white);
    gl.uniform1f(L.uUseTex, tex ? 1 : 0);
    gl.uniform4f(L.uColor, col[0], col[1], col[2], alpha);
    gl.uniform1f(L.uEmissive, emissive);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  }
};
