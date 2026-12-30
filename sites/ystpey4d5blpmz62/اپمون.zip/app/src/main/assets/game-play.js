'use strict';
/* =========================================================
   FIRE TO PHANTOM - gameplay: world, controls, AI, rendering
   ========================================================= */

/* ---------------- collisions ---------------- */
function solidAt(x, z) {
  const cx = Math.floor(x), cz = Math.floor(z);
  if (cz < 0 || cz >= MH || cx < 0 || cx >= MW) return true;
  if (MAP[cz][cx] === '#') return true;
  for (const o of OBST) {
    if (Math.abs(x - o.x) < o.hx + 0.04 && Math.abs(z - o.z) < o.hz + 0.04) return true;
  }
  return false;
}
function blocked(x, z, r) {
  return solidAt(x - r, z - r) || solidAt(x + r, z - r) || solidAt(x - r, z + r) || solidAt(x + r, z + r);
}
function blockedPh(x, z) { return blocked(x, z, 0.27); }

/* ---------------- interactables ---------------- */
const INTERACTS = [
  { kind: 'note', key: 'n1', x: NOTE1.x, z: NOTE1.z, r: 2.1 },
  { kind: 'note', key: 'n2', x: NOTE2.x, z: NOTE2.z, r: 2.1 },
  { kind: 'rune', idx: 0, x: RUNE_POS[0].x, z: RUNE_POS[0].z, r: 2.0 },
  { kind: 'rune', idx: 1, x: RUNE_POS[1].x, z: RUNE_POS[1].z, r: 2.0 },
  { kind: 'rune', idx: 2, x: RUNE_POS[2].x, z: RUNE_POS[2].z, r: 2.0 },
  { kind: 'gate', x: GATE.x, z: GATE.z, r: 2.6 }
];
function findInteract() {
  if (S.mode !== 'play') return null;
  let best = null, bd = 1e9;
  const fx = -Math.sin(S.yaw), fz = -Math.cos(S.yaw);
  for (const it of INTERACTS) {
    const dx = it.x - S.x, dz = it.z - S.z, d = Math.hypot(dx, dz);
    if (d < it.r && d < bd) {
      const dot = (dx * fx + dz * fz) / (d || 1);
      if (dot > -0.25) { best = it; bd = d; }
    }
  }
  return best;
}
function interactLabel(it) {
  if (it.kind === 'rune') return S.runes[it.idx] ? 'نشانِ ' + RUNE_NAMES[it.idx] + ' بیدار است' : 'بیدار کردن نشانِ ' + RUNE_NAMES[it.idx];
  if (it.kind === 'gate') return S.puzzleSolved ? 'گفت‌وگو با شاه خاموش' : 'دروازهٔ قفل‌شده';
  if (it.kind === 'note') return it.key === 'n1' ? 'خواندن یادداشت' : 'خواندن کتیبهٔ سنگی';
  return 'تعامل';
}
let promptCache = '';
function updatePrompt() {
  const p = el('prompt');
  const it = S.mode === 'play' ? findInteract() : null;
  if (!it) { if (promptCache) { promptCache = ''; p.classList.add('hide'); } return; }
  const txt = '✋ ' + interactLabel(it) + ' — دکمهٔ <b>تعامل</b>';
  if (txt !== promptCache) { promptCache = txt; p.innerHTML = txt; p.classList.remove('hide'); }
}
function doInteract() {
  if (S.mode !== 'play') return;
  const it = findInteract();
  if (!it) { toast('چیزی برای تعامل نزدیک نیست.', 1400); return; }
  if (it.kind === 'note') openNote(it.key);
  else if (it.kind === 'rune') interactRune(it.idx);
  else if (it.kind === 'gate') interactGate();
}

function toggleLight() {
  if (S.mode !== 'play') return;
  if (!S.lightOn && S.battery <= 0) { toast('🔋 باتری چراغ‌قوه تمام است! از فروشگاه باتری بخر.'); Snd.sfx('wrong'); return; }
  S.lightOn = !S.lightOn;
  Snd.sfx('click');
  updateHUD();
}

function attack() {
  if (S.mode !== 'play') return;
  if (S.atkCd > 0) { toast('🗡 خنجر هنوز آماده نیست...', 1100); return; }
  Snd.sfx('click');
  const d = Math.hypot(phantom.x - S.x, phantom.z - S.z);
  if (phantom.awake && d < 2.9) {
    if (S.finalFight) {
      S.finalFight = false; phantom.stun = 999; S.atkCd = 2;
      Snd.sfx('gate'); vib(160);
      ending('banish');
      return;
    }
    phantom.x = 7.5; phantom.z = 13.4; phantom.stun = 5.5; phantom.hitCd = 6;
    phPath = []; S.atkCd = 7;
    Snd.sfx('gate'); Snd.sfx('hit'); vib(120);
    toast('🗡 ضربه نشست! فانتوم عقب رانده شد.', 2200);
  } else {
    S.atkCd = 1.2;
    toast('🗡 ضربه به هوا خورد.', 1000);
  }
  updateHUD();
}

/* ---------------- phantom AI ---------------- */
let phPath = [], phPathT = 0;

function bfsPath(sx, sz, tx, tz) {
  if (sx === tx && sz === tz) return [];
  const prev = new Int16Array(MW * MH).fill(-1);
  const seen = new Uint8Array(MW * MH);
  const q = [tx + tz * MW]; seen[tx + tz * MW] = 1;
  let head = 0, found = false;
  while (head < q.length) {
    const k = q[head++], x = k % MW, z = (k / MW) | 0;
    if (x === sx && z === sz) { found = true; break; }
    for (const nb of NEI) {
      const nx = x + nb[0], nz = z + nb[1];
      if (nx < 0 || nz < 0 || nx >= MW || nz >= MH) continue;
      if (MAP[nz][nx] === '#') continue;
      const nk = nx + nz * MW;
      if (seen[nk]) continue;
      seen[nk] = 1; prev[nk] = k; q.push(nk);
    }
  }
  if (!found) return [];
  const path = [];
  let k = sx + sz * MW, guard = 0;
  while (k !== tx + tz * MW && guard++ < 400) {
    path.push([k % MW, (k / MW) | 0]);
    k = prev[k];
    if (k < 0) break;
  }
  return path;
}

function updatePhantom(dt) {
  const ph = phantom;
  if (!ph.awake) return;
  ph.hitCd = Math.max(0, ph.hitCd - dt);
  if (ph.stun > 0) { ph.stun -= dt; return; }
  let dx = S.x - ph.x, dz = S.z - ph.z, dist = Math.hypot(dx, dz);

  phPathT -= dt;
  if (phPathT <= 0) { phPathT = 0.35; phPath = bfsPath(Math.floor(ph.x), Math.floor(ph.z), Math.floor(S.x), Math.floor(S.z)); }
  while (phPath.length) {
    const wx = phPath[0][0] + 0.5, wz = phPath[0][1] + 0.5;
    if (Math.hypot(wx - ph.x, wz - ph.z) < 0.22) phPath.shift(); else break;
  }
  let tx = S.x, tz = S.z;
  if (phPath.length) { tx = phPath[0][0] + 0.5; tz = phPath[0][1] + 0.5; }
  const vx = tx - ph.x, vz = tz - ph.z, vl = Math.hypot(vx, vz) || 1;
  const sp = 1.68 + (S.puzzleSolved ? 0.14 : 0) + (S.finalFight ? 0.25 : 0);
  const step = Math.min(sp * dt, vl);
  const nx = ph.x + vx / vl * step, nz = ph.z + vz / vl * step;
  if (!blockedPh(nx, ph.z)) ph.x = nx;
  if (!blockedPh(ph.x, nz)) ph.z = nz;

  dx = S.x - ph.x; dz = S.z - ph.z; dist = Math.hypot(dx, dz);

  if (dist < 0.95) {
    if (S.charm > 0) {
      ph.stun = 1.5; ph.hitCd = 2.5;
      ph.x = 7.5; ph.z = 13.4; phPath = [];
      toast('🧿 طلسم تو را حفظ کرد!', 1800);
      Snd.sfx('charm');
    } else if (ph.hitCd <= 0) {
      hitPlayer();
    }
  }
  if (dist < 9) Snd.heartbeat(1 - dist / 9);
  if (!S.sawPhantom && dist < 12) { S.sawPhantom = true; toast('👁 سایه‌ای در تاریکی!', 2000); }
}

function hitPlayer() {
  if (S.mode !== 'play') return;
  S.hearts--;
  Snd.sfx('scream'); Snd.sfx('hit'); vib(320);
  jumpscare();
  S.shake = 0.7;
  phantom.x = 7.5; phantom.z = 13.4; phantom.stun = 3.4; phantom.hitCd = 3.6; phPath = [];
  updateHUD();
  if (S.hearts <= 0) { gameOver(); return; }
  toast('💔 سایه به تو رسید! ' + toFa(S.hearts) + ' جان باقی مانده.', 2400);
}

/* ---------------- rooms / objective ---------------- */
function onEnterRoom(room) {
  if (room === 1) {
    if (!S.puzzleSolved) {
      setObjective('🔮 سه نشان را به <b>ترتیب درست</b> در تالار میانی بیدار کن');
      if (!S.room1Seen) { S.room1Seen = true; toast('🏛 تالار میانی: سه نشانِ سنگی در تاریکی می‌درخشند...', 3200); }
    } else {
      setObjective('🚪 به دروازهٔ <b>شمالی</b> برو و مهرِ شاه را بشکن');
    }
  } else if (room === 2) {
    if (S.puzzleSolved) setObjective('🚪 به دروازه برو و با <b>شاه خاموش</b> حرف بزن');
    else setObjective('🔒 دروازه قفل است؛ سه نشانِ تالار میانی را بیدار کن');
  } else {
    if (!S.notes.n1) setObjective('🔎 در اتاق جنوبی بگرد و <b>یادداشت</b> را پیدا کن');
  }
}

/* ---------------- update ---------------- */
let saveT = 0, hudT = 0;

function update(dt) {
  S.bobT += dt;
  if (S.mode !== 'play') return;

  let jx = input.jx, jy = input.jy, mag = input.mag;
  if (keys.size) {
    let kx = 0, ky = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) ky += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) ky -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) kx += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) kx -= 1;
    const kl = Math.hypot(kx, ky);
    if (kl > 0) { jx = kx / kl; jy = ky / kl; mag = 1; }
  }
  const running = (S.run || keys.has('ShiftLeft') || keys.has('ShiftRight')) && S.stamina > 2 && mag > 0.1;
  const speed = running ? 4.9 : 3.05;
  S.moving = mag > 0.1;

  if (S.moving) {
    const fx = -Math.sin(S.yaw), fz = -Math.cos(S.yaw);
    const rx = Math.cos(S.yaw), rz = -Math.sin(S.yaw);
    const mvx = (fx * jy + rx * jx) * speed * dt;
    const mvz = (fz * jy + rz * jx) * speed * dt;
    if (!blocked(S.x + mvx, S.z, 0.27)) S.x += mvx;
    if (!blocked(S.x, S.z + mvz, 0.27)) S.z += mvz;
    S.stepAcc += Math.hypot(mvx, mvz);
    if (S.stepAcc > (running ? 0.95 : 0.72)) { S.stepAcc = 0; Snd.sfx('step'); }
    const room = S.z > 12.6 ? 0 : (S.z > 6.5 ? 1 : 2);
    if (room !== S.visRoom) { S.visRoom = room; onEnterRoom(room); }
  }
  if (running) S.stamina = Math.max(0, S.stamina - 24 * dt);
  else S.stamina = Math.min(100, S.stamina + 13 * dt);

  if (S.lightOn) {
    S.battery -= 1.05 * dt;
    if (S.battery <= 0) {
      S.battery = 0; S.lightOn = false;
      Snd.sfx('wrong');
      toast('🔋 باتری چراغ‌قوه تمام شد! از فروشگاه باتری بخر.', 3000);
    }
  }
  S.atkCd = Math.max(0, S.atkCd - dt);
  if (S.charm > 0) S.charm = Math.max(0, S.charm - dt);
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt);

  for (const c of COINS) {
    if (!c.taken && Math.abs(c.x - S.x) < 0.75 && Math.abs(c.z - S.z) < 0.75) {
      c.taken = true; addCoins(10, false); Snd.sfx('pickup');
      toast('🪙 +۱۰ سکهٔ باستانی', 1700);
    }
  }

  updatePhantom(dt);

  saveT += dt; if (saveT > 2.5) { saveT = 0; saveRun(); }
  hudT += dt; if (hudT > 0.12) { hudT = 0; updateHUD(); updatePrompt(); }
}

/* ---------------- render ---------------- */
const WHITE = [1, 1, 1];

function drawWorld(t) {
  const T = Gfx.tex, R = Gfx.right, U = Gfx.up, F = Gfx.fwd;
  const cx = S.x, cz = S.z;

  // floor, ceiling, walls
  for (let z = 0; z < MH; z++) {
    for (let x = 0; x < MW; x++) {
      const dx = x + 0.5 - cx, dz = z + 0.5 - cz, d2 = dx * dx + dz * dz;
      if (d2 > 17.5 * 17.5) continue;
      const ch = MAP[z][x];
      if (ch !== '#') {
        Gfx.drawBox(M4.model(x + 0.5, -0.06, z + 0.5, 1, 0.12, 1, 0), T.floor, WHITE, 0);
        Gfx.drawBox(M4.model(x + 0.5, 3.08, z + 0.5, 1, 0.16, 1, 0), T.ceil, WHITE, 0);
      } else {
        let near = false;
        for (let k = 0; k < 4; k++) {
          const nx = x + NEI[k][0], nz = z + NEI[k][1];
          if (nx >= 0 && nz >= 0 && nx < MW && nz < MH && MAP[nz][nx] !== '#') { near = true; break; }
        }
        if (near && d2 < 19 * 19) Gfx.drawBox(M4.model(x + 0.5, 1.5, z + 0.5, 1, 3, 1, 0), T.stone, [0.96, 0.93, 1.04], 0);
      }
    }
  }

  // props: sarcophagi & pillars
  for (const o of OBST) {
    const dd = (o.x - cx) * (o.x - cx) + (o.z - cz) * (o.z - cz);
    if (dd > 18 * 18) continue;
    if (o.pillar) {
      Gfx.drawBox(M4.model(o.x, 1.5, o.z, o.w, o.h, o.d, 0), T.stone, [0.85, 0.83, 0.95], 0);
      Gfx.drawBox(M4.model(o.x, 0.14, o.z, o.w + 0.18, 0.28, o.d + 0.18, 0), T.stone, [0.8, 0.8, 0.92], 0);
      Gfx.drawBox(M4.model(o.x, 2.9, o.z, o.w + 0.18, 0.22, o.d + 0.18, 0), T.stone, [0.8, 0.8, 0.92], 0);
    } else {
      Gfx.drawBox(M4.model(o.x, o.h / 2 + 0.1, o.z, o.w, o.h, o.d, 0), T.stone, [0.86, 0.84, 0.96], 0);
      Gfx.drawBox(M4.model(o.x, o.h + 0.16, o.z, o.w + 0.14, 0.12, o.d + 0.14, 0), T.stone, [0.74, 0.72, 0.86], 0);
    }
  }

  // rune pedestals
  for (let i = 0; i < 3; i++) {
    const rp = RUNE_POS[i];
    const dd = (rp.x - cx) * (rp.x - cx) + (rp.z - cz) * (rp.z - cz);
    if (dd > 17 * 17) continue;
    Gfx.drawBox(M4.model(rp.x, 0.45, rp.z, 0.95, 0.9, 0.95, 0), T.stone, [0.9, 0.88, 1.0], S.runes[i] ? 0.12 : 0);
    Gfx.drawBox(M4.model(rp.x, 0.94, rp.z, 1.12, 0.12, 1.12, 0), T.stone, [0.8, 0.78, 0.94], S.runes[i] ? 0.15 : 0);
  }

  // gate slab
  {
    const dd = (GATE.x - cx) * (GATE.x - cx) + (1 - cz) * (1 - cz);
    if (dd < 18 * 18) {
      Gfx.drawBox(M4.model(GATE.x, 1.5, 0.95, 2.75, 3.0, 0.24, 0), T.gate, WHITE, S.puzzleSolved ? 0.28 : 0.06);
    }
  }

  /* ---------- transparent / glowing billboards ---------- */
  const glow = (x, y, z, size, col, alpha) =>
    Gfx.drawQuad(M4.billboard(x, y, z, size, size, R, U, F), T.glow, col, 1, alpha, true);

  // notes
  const drawNote = (np, key) => {
    const dd = (np.x - cx) * (np.x - cx) + (np.z - cz) * (np.z - cz);
    if (dd > 15 * 15) return;
    const y = 1.38 + Math.sin(t * 1.8 + np.x) * 0.05;
    glow(np.x, y, np.z, 1.15, [1.0, 0.8, 0.45], 0.3);
    Gfx.drawQuad(M4.billboard(np.x, y, np.z, 0.56, 0.74, R, U, F), T.paper, [1, 1, 1], 0.85, 1, false);
  };
  drawNote(NOTE1, 'n1'); drawNote(NOTE2, 'n2');

  // runes
  const runeTex = [T.runeMoon, T.runeSun, T.runeStar];
  for (let i = 0; i < 3; i++) {
    const rp = RUNE_POS[i];
    const dd = (rp.x - cx) * (rp.x - cx) + (rp.z - cz) * (rp.z - cz);
    if (dd > 16 * 16) continue;
    const y = 1.86 + Math.sin(t * 2 + i * 1.3) * 0.05;
    const lit = S.runes[i];
    if (lit) glow(rp.x, y, rp.z, 1.8, [0.25, 0.8, 1.0], 0.42);
    Gfx.drawQuad(M4.billboard(rp.x, y, rp.z, 0.72, 0.72, R, U, F), runeTex[i],
      lit ? [0.55, 0.97, 1.0] : [0.62, 0.64, 0.78], lit ? 1.0 : 0.45, lit ? 1 : 0.85, false);
  }

  // gate glow when open (puzzle solved)
  if (S.puzzleSolved) {
    const dd = (GATE.x - cx) * (GATE.x - cx) + (1 - cz) * (1 - cz);
    if (dd < 18 * 18) glow(GATE.x, 1.5, 1.08, 3.6, [0.3, 0.85, 1.0], 0.42);
  }

  // coins
  for (let i = 0; i < COINS.length; i++) {
    const c = COINS[i];
    if (c.taken) continue;
    const dd = (c.x - cx) * (c.x - cx) + (c.z - cz) * (c.z - cz);
    if (dd > 14 * 14) continue;
    const y = 1.0 + Math.sin(t * 3 + i) * 0.1;
    const w = 0.44 * Math.abs(Math.cos(t * 3.2 + i)) + 0.08;
    glow(c.x, y, c.z, 1.0, [1.0, 0.75, 0.3], 0.35);
    Gfx.drawQuad(M4.billboard(c.x, y, c.z, w, 0.44, R, U, F), T.coin, [1, 1, 1], 1.0, 1, false);
  }

  // phantom
  if (phantom.awake) {
    const dd = (phantom.x - cx) * (phantom.x - cx) + (phantom.z - cz) * (phantom.z - cz);
    if (dd < 18 * 18) {
      const sway = Math.sin(t * 1.9) * 0.06;
      const bobY = Math.sin(t * 2.3) * 0.07;
      const a = phantom.stun > 0 ? 0.55 : 1.0;
      glow(phantom.x, 1.35 + bobY, phantom.z, 3.0, [0.42, 0.3, 1.0], 0.4 * a);
      Gfx.drawQuad(M4.billboard(phantom.x + sway, 1.2 + bobY, phantom.z, 1.3, 2.6, R, U, F), T.ghost,
        [0.9, 0.96, 1.12], 0.9, a, false);
    }
  }

  // charm aura
  if (S.charm > 0) {
    const px = cx + F[0] * 1.1, py = 0.9 + F[1] * 1.1, pz = cz + F[2] * 1.1;
    glow(px, py, pz, 2.2, [0.25, 0.75, 1.0], 0.16 + 0.06 * Math.sin(t * 6));
  }
}

function render() {
  if (!Gfx.gl) return;
  const t = performance.now() / 1000;
  Gfx.resize();
  const bob = S.moving ? Math.sin(S.bobT * 9.5) * 0.04 : 0;
  const sh = S.shake > 0 ? (Math.random() - 0.5) * 0.05 * S.shake : 0;
  Gfx.beginFrame(S.x, 1.62 + bob, S.z, S.yaw + sh, S.pitch, S.lightOn ? 1 : 0, t);
  drawWorld(t);
}

/* ---------------- input ---------------- */
function resetJoyVisual() { const st = el('stick'); if (st) st.style.transform = ''; }

function setupInput() {
  const joy = el('joy'), stick = el('stick');
  let joyId = null;
  const updateJoy = (e) => {
    const r = joy.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const max = r.width * 0.34, len = Math.hypot(dx, dy);
    if (len > max) { dx = dx / len * max; dy = dy / len * max; }
    stick.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
    const m = Math.min(1, Math.hypot(dx, dy) / max);
    input.jx = dx / max; input.jy = -dy / max; input.mag = m;
    if (m < 0.14) { input.jx = 0; input.jy = 0; input.mag = 0; }
  };
  const endJoy = () => { joyId = null; stick.style.transform = ''; input.jx = 0; input.jy = 0; input.mag = 0; };
  joy.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (joyId !== null) return;
    joyId = e.pointerId;
    try { joy.setPointerCapture(e.pointerId); } catch (err) {}
    updateJoy(e);
  });
  joy.addEventListener('pointermove', e => { if (e.pointerId === joyId) { e.preventDefault(); updateJoy(e); } });
  joy.addEventListener('pointerup', e => { if (e.pointerId === joyId) endJoy(); });
  joy.addEventListener('pointercancel', e => { if (e.pointerId === joyId) endJoy(); });
  window.addEventListener('blur', endJoy);

  // camera look: drag anywhere on the 3D view
  const cv = el('gl');
  let lookId = null, lx = 0, ly = 0;
  cv.addEventListener('pointerdown', e => {
    if (S.mode !== 'play' || lookId !== null) return;
    lookId = e.pointerId; lx = e.clientX; ly = e.clientY;
  });
  window.addEventListener('pointermove', e => {
    if (e.pointerId !== lookId) return;
    const dx = e.clientX - lx, dy = e.clientY - ly;
    lx = e.clientX; ly = e.clientY;
    S.yaw -= dx * 0.0044;
    S.pitch -= dy * 0.0033;
    S.pitch = Math.max(-1.0, Math.min(1.0, S.pitch));
  });
  const endLook = e => { if (e.pointerId === lookId) lookId = null; };
  window.addEventListener('pointerup', endLook);
  window.addEventListener('pointercancel', endLook);

  // HUD buttons
  const hold = (id, down, up) => {
    const b = el(id);
    b.addEventListener('pointerdown', e => {
      e.preventDefault();
      try { b.setPointerCapture(e.pointerId); } catch (err) {}
      down();
    });
    ['pointerup', 'pointercancel'].forEach(ev => b.addEventListener(ev, () => { if (up) up(); }));
  };
  hold('btnAct', () => { Snd.init(); Snd.resume(); doInteract(); });
  hold('btnLight', () => { Snd.init(); Snd.resume(); toggleLight(); });
  hold('btnAtk', () => { Snd.init(); Snd.resume(); attack(); });
  hold('btnRun', () => { S.run = true; }, () => { S.run = false; });

  // keyboard (for desktop testing)
  window.addEventListener('keydown', e => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) >= 0) e.preventDefault();
    keys.add(e.code);
    if (e.repeat) return;
    if (S.mode === 'play') {
      if (e.code === 'KeyE') doInteract();
      if (e.code === 'KeyF') toggleLight();
      if (e.code === 'Space') { Snd.init(); attack(); }
      if (e.code === 'Escape') pauseGame();
    } else if (S.mode === 'dialog') {
      if (e.code === 'Enter' || e.code === 'Space') Dlg.advance();
    } else if (S.mode === 'pause' && e.code === 'Escape') {
      resumeGame();
    }
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
}

/* ---------------- main loop / boot ---------------- */
let lastT = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
  lastT = now;
  if (!Gfx.gl) return;
  if (S.inRun && (S.mode === 'play' || S.mode === 'dialog' || S.mode === 'note' || S.mode === 'pause' || S.mode === 'shop')) render();
  if (S.mode === 'play') update(dt);
}

function boot() {
  loadCoins();
  let ok = true;
  try {
    Gfx.init(el('gl'));
    bindCoreUI();
    setupInput();
  } catch (err) {
    ok = false;
    el('start').innerHTML = '<div style="font-size:44px">👻</div><h1 class="title">فیر تو فانتوم</h1><p class="tagline">متأسفانه WebGL روی این دستگاه در دسترس نیست. مرورگر یا Android System WebView دستگاه را به‌روزرسانی کن و برنامه را دوباره باز کن.</p><div style="font-size:11px;color:#6f7ea3;direction:ltr">' + String(err && err.message || err) + '</div>';
  }
  if (ok) {
    renderStartState();
    updateHUD();
    window.addEventListener('resize', () => { if (Gfx.gl) Gfx.resize(); });
  }
  lastT = performance.now();
  requestAnimationFrame(loop);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
