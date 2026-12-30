'use strict';
/* =========================================================
   FIRE TO PHANTOM - core: state, story, UI, shop, ads, save
   ========================================================= */

const MAP = [
  '###############',
  '#.............#',
  '#.............#',
  '#.............#',
  '#.............#',
  '#.............#',
  '#####D#####D###',
  '#.............#',
  '#.............#',
  '#.............#',
  '#.............#',
  '#.............#',
  '####D#####D####',
  '#.............#',
  '#.............#',
  '#.............#',
  '#.............#',
  '#.............#',
  '###############'
];
const MW = MAP[0].length, MH = MAP.length;
const NEI = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// obstacles (solid boxes) : sarcophagi + corner pillars
const OBST = [
  { x: 4.2, z: 17.3, w: 2.0, h: 0.85, d: 0.9, hx: 1.0, hz: 0.45 },
  { x: 10.2, z: 17.3, w: 2.0, h: 0.85, d: 0.9, hx: 1.0, hz: 0.45 },
  { x: 4.5, z: 3.5, w: 2.0, h: 0.85, d: 0.9, hx: 1.0, hz: 0.45 },
  { x: 10.5, z: 3.5, w: 2.0, h: 0.85, d: 0.9, hx: 1.0, hz: 0.45 },
  { x: 1.5, z: 7.5, w: 0.5, h: 3.0, d: 0.5, hx: 0.25, hz: 0.25, pillar: true },
  { x: 13.5, z: 7.5, w: 0.5, h: 3.0, d: 0.5, hx: 0.25, hz: 0.25, pillar: true },
  { x: 1.5, z: 11.5, w: 0.5, h: 3.0, d: 0.5, hx: 0.25, hz: 0.25, pillar: true },
  { x: 13.5, z: 11.5, w: 0.5, h: 3.0, d: 0.5, hx: 0.25, hz: 0.25, pillar: true }
];

const RUNE_NAMES = ['ماه', 'خورشید', 'ستاره'];
const RUNE_POS = [{ x: 3.6, z: 8.4 }, { x: 7.5, z: 10.5 }, { x: 11.4, z: 8.4 }];
const RUNE_WHERE = ['غربِ تالار میانی', 'جنوبِ تالار میانی (نزدیک درِ ورودی)', 'شرقِ تالار میانی'];
const COINS_POS = [[2.5, 17.3], [12.5, 17.3], [2.5, 7.8], [12.5, 11.3], [7.5, 7.8], [4.5, 2.5], [10.5, 2.5]];
const NOTE1 = { x: 11.2, z: 16.4 }, NOTE2 = { x: 12.4, z: 10.8 };
const GATE = { x: 7.5, z: 1.25 };
const START = { x: 5.8, z: 16.3, yaw: 0.32 };

const NOTES_DATA = {
  n1: {
    title: 'یادداشتِ نگهبان',
    body: 'سه نشان در تالار میانی خفته‌اند: ماه، خورشید، ستاره.\nنخست ماه را بیدار کن، آن‌گاه خورشید را، و در پایان ستاره را.\nاگر ترتیب را بشکنی، نگهبانِ خاموش بیدار می‌شود و سایه‌اش تا دروازه تعقیبت می‌کند.\nهر بار که نشانِ اشتباه بیدار شود، همه خاموش می‌شوند و باید از نو آغاز کنی.'
  },
  n2: {
    title: 'کتیبهٔ سنگی',
    body: 'این‌جا آرامگاهِ آرتین است، شاهِ خاموش.\nنام او را از روی سنگ‌ها پاک کردند تا هرگز آرام نگیرد.\nهر که نامش را به یاد آورد و بر زبان راند، مهرِ او را می‌شکند.\n«آرتین» — تنها واژه‌ای که سایه از آن می‌گریزد.'
  }
};

const S = {
  mode: 'menu', inRun: false,
  coins: 0, hearts: 3, maxHearts: 3, battery: 100, lightOn: true,
  x: START.x, z: START.z, yaw: START.yaw, pitch: 0, run: false, stamina: 100,
  puzzleStep: 0, runes: [false, false, false], puzzleSolved: false,
  phantomAwake: false, charm: 0, atkCd: 0, finalFight: false,
  notes: { n1: false, n2: false }, room1Seen: false,
  visRoom: 0, sawPhantom: false, bobT: 0, stepAcc: 0, moving: false, shake: 0
};
const phantom = { x: 7.5, z: 16.5, awake: false, stun: 0, hitCd: 0 };
const COINS = COINS_POS.map(p => ({ x: p[0], z: p[1], taken: false }));
const input = { jx: 0, jy: 0, mag: 0, run: false };
const keys = new Set();

const el = id => document.getElementById(id);
const toFa = n => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[+d]);
const show = id => el(id).classList.remove('hide');
const hide = id => el(id).classList.add('hide');
function vib(ms) { try { if (window.AndroidBridge && window.AndroidBridge.vibrate) window.AndroidBridge.vibrate(ms); else if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }

let toastTimer = 0;
function toast(msg, dur) {
  const t = el('toast');
  t.textContent = msg; t.classList.remove('hide');
  t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hide'), dur || 2800);
}
function dmgFlash() {
  const d = el('dmg'); d.style.opacity = '1';
  setTimeout(() => { d.style.opacity = '0'; }, 260);
}
function jumpscare() {
  const j = el('jumpscare');
  j.classList.add('on');
  setTimeout(() => j.classList.remove('on'), 1150);
  dmgFlash();
  setTimeout(dmgFlash, 350);
}
function setObjective(txt) { el('objective').innerHTML = txt; }

/* ---------------- Save / Load ---------------- */
const K_COINS = 'f2p_coins_v1', K_RUN = 'f2p_run_v1';
function loadCoins() { try { S.coins = Math.max(0, parseInt(localStorage.getItem(K_COINS) || '0', 10) || 0); } catch (e) { S.coins = 0; } }
function saveCoins() { try { localStorage.setItem(K_COINS, String(S.coins)); } catch (e) {} }
function hasRun() { try { return !!localStorage.getItem(K_RUN); } catch (e) { return false; } }
function saveRun() {
  if (!S.inRun) return;
  try {
    localStorage.setItem(K_RUN, JSON.stringify({
      x: S.x, z: S.z, yaw: S.yaw, hearts: S.hearts, maxHearts: S.maxHearts, battery: S.battery,
      lightOn: S.lightOn, puzzleStep: S.puzzleStep, runes: S.runes, notes: S.notes,
      puzzleSolved: S.puzzleSolved, phantomAwake: S.phantomAwake, sawPhantom: S.sawPhantom
    }));
  } catch (e) {}
}
function clearRun() { try { localStorage.removeItem(K_RUN); } catch (e) {} S.inRun = false; }
function loadRun() {
  try {
    const r = JSON.parse(localStorage.getItem(K_RUN) || 'null');
    if (!r) return false;
    S.x = r.x; S.z = r.z; S.yaw = r.yaw || 0; S.pitch = 0;
    S.hearts = r.hearts; S.maxHearts = r.maxHearts || 3; S.battery = r.battery;
    S.lightOn = !!r.lightOn; S.puzzleStep = r.puzzleStep || 0;
    S.runes = (r.runes || [false, false, false]).slice(0, 3);
    S.notes = { n1: !!(r.notes && r.notes.n1), n2: !!(r.notes && r.notes.n2) };
    S.puzzleSolved = !!r.puzzleSolved; S.phantomAwake = !!r.phantomAwake; S.sawPhantom = !!r.sawPhantom;
    return true;
  } catch (e) { return false; }
}

function resetRun() {
  S.x = START.x; S.z = START.z; S.yaw = START.yaw; S.pitch = 0;
  S.hearts = 3; S.maxHearts = 3; S.battery = 100; S.lightOn = true;
  S.puzzleStep = 0; S.runes = [false, false, false]; S.puzzleSolved = false;
  S.phantomAwake = false; S.charm = 0; S.atkCd = 0; S.finalFight = false;
  S.notes = { n1: false, n2: false }; S.room1Seen = false; S.visRoom = 0; S.sawPhantom = false;
  S.stamina = 100; S.run = false; S.moving = false; S.shake = 0;
  phantom.awake = false; phantom.stun = 0; phantom.hitCd = 0; phantom.x = 7.5; phantom.z = 16.5;
  COINS.forEach(c => { c.taken = false; });
}

function updateHUD() {
  el('hearts').textContent = '❤'.repeat(Math.max(0, S.hearts)) + '🖤'.repeat(Math.max(0, S.maxHearts - S.hearts));
  el('hudCoins').textContent = toFa(S.coins);
  el('startCoins').textContent = toFa(S.coins);
  el('shopCoins').textContent = toFa(S.coins);
  el('endCoins').textContent = toFa(S.coins);
  const bf = el('batFill');
  bf.style.width = Math.round(46 * Math.max(0, Math.min(100, S.battery)) / 100) + 'px';
  bf.style.background = S.battery < 25 ? '#ff5d6e' : '#3fe6ff';
  el('btnLight').classList.toggle('on', S.lightOn);
  el('btnRun').classList.toggle('on', S.run);
  el('btnAtk').classList.toggle('cool', S.atkCd > 0);
  el('btnAct').classList.toggle('cool', !findInteract());
}

function addCoins(n, announce) {
  S.coins += n; saveCoins(); updateHUD();
  if (el('shop').classList.contains('hide') === false) renderShop();
  if (announce) { Snd.sfx('coin'); toast('🎉 ' + toFa(n) + ' سکه اضافه شد!'); vib(40); }
}

/* ---------------- Dialogue ---------------- */
const Dlg = {
  queue: [], onDone: null, typing: false, timer: 0, cur: null,
  open(lines, onDone) {
    this.queue = lines.slice(); this.onDone = onDone || null;
    S.mode = 'dialog';
    show('dialog');
    this.next();
  },
  next() {
    if (!this.queue.length) return this.finish();
    const line = this.queue.shift();
    this.cur = line;
    const who = el('dlgWho');
    who.textContent = line.who || 'راوی';
    who.className = 'who' + (line.evil ? ' evil' : line.me ? ' me' : '');
    el('dlgChoices').innerHTML = '';
    clearInterval(this.timer);
    const txt = line.text || '';
    let i = 0; const box = el('dlgTxt'); box.textContent = '';
    this.typing = true;
    this.timer = setInterval(() => {
      i++; box.textContent = txt.slice(0, i);
      if (i >= txt.length) { clearInterval(this.timer); this.typing = false; this.showChoices(line); }
    }, 20);
  },
  showChoices(line) {
    const c = el('dlgChoices'); c.innerHTML = '';
    if (line.choices) {
      line.choices.forEach(ch => {
        const b = document.createElement('button'); b.className = 'choice'; b.textContent = ch.text;
        b.addEventListener('click', (e) => {
          e.stopPropagation(); Snd.sfx('click');
          clearInterval(this.timer); this.queue = []; this.onDone = null;
          hide('dialog'); if (S.mode === 'dialog') S.mode = 'play';
          if (ch.act) actChoice(ch.act, ch); else if (ch.next) this.open(ch.next, ch.then || null);
        });
        c.appendChild(b);
      });
    } else {
      const b = document.createElement('button'); b.className = 'choice next'; b.textContent = 'ادامه ▸';
      b.addEventListener('click', (e) => { e.stopPropagation(); Snd.sfx('click'); this.next(); });
      c.appendChild(b);
    }
  },
  advance() {
    if (!this.cur) return;
    if (this.typing) {
      clearInterval(this.timer); this.typing = false;
      el('dlgTxt').textContent = this.cur.text || '';
      this.showChoices(this.cur);
    } else if (!this.cur.choices) this.next();
  },
  finish() {
    clearInterval(this.timer);
    hide('dialog');
    const cb = this.onDone; this.onDone = null; this.cur = null;
    if (S.mode === 'dialog') S.mode = 'play';
    if (cb) cb();
  }
};

function introSequence() {
  Dlg.open([{
    who: 'راوی', text: 'سرد است... خاکِ سردِ مقبره هنوز بوی مرگ می‌دهد. چرا برگشتی، آرش؟',
    choices: [
      { text: 'برای پیدا کردن پدرم آمدم.', act: 'introA' },
      { text: 'فقط می‌خواهم زودتر از این‌جا خارج شوم.', act: 'introB' }
    ]
  }]);
}

function actChoice(act) {
  switch (act) {
    case 'introA':
      Dlg.open([
        { who: 'راوی', text: 'پدرت هم برای همین آمد... و دیگر بازنگشت. اما تو با او فرق داری؛ تو چراغ داری.' },
        { who: 'راوی', text: 'چراغ‌قوه‌ات را روشن نگه دار. تاریکی این‌جا فقط تاریکی نیست؛ گوش می‌دهد.' },
        { who: 'راوی', text: 'در همین اتاق جنوبی بگرد. یادداشتی روی سنگ‌هاست که راه را نشان می‌دهد.' }
      ]);
      break;
    case 'introB':
      Dlg.open([
        { who: 'راوی', text: 'خروج؟ هیچ‌کس بدون شکستنِ مهرِ شاه از این‌جا بیرون نرفته است.' },
        { who: 'راوی', text: 'چراغ‌قوه‌ات را روشن کن. تاریکی این‌جا گوش می‌دهد.' },
        { who: 'راوی', text: 'در همین اتاق بگرد؛ یادداشتی هست که راه را نشان می‌دهد.' }
      ]);
      break;
    case 'sayName':
      if (S.notes.n2) {
        Dlg.open([
          { who: 'شاه خاموش', evil: true, text: '...نامم را گفتی. قرن‌ها بود کسی نامم را نگفته بود.' },
          { who: 'شاه خاموش', evil: true, text: 'مهرم می‌شکند... برو، آرش. و دیگر برنگرد.' }
        ], () => ending('good'));
      } else {
        Dlg.open([
          { who: 'شاه خاموش', evil: true, text: 'نام مرا می‌دانی؟ دروغ می‌گویی! هیچ‌کس نامم را به یاد ندارد...' },
          { who: 'شاه خاموش', evil: true, text: 'پس با من بمان. برای همیشه.' }
        ], () => ending('bad'));
      }
      break;
    case 'promise':
      Dlg.open([
        { who: 'شاه خاموش', evil: true, text: 'قسمِ انسان‌ها... چقدر آشناست.' },
        { who: 'راوی', text: 'دروازه لرزید و باز شد. تو بیرون دویدی، اما باری روی دوشت سنگینی می‌کند.' }
      ], () => ending('promise'));
      break;
    case 'defy':
      Dlg.open([
        { who: 'شاه خاموش', evil: true, text: 'جسارت؟ پس بچش!' },
        { who: 'راوی', text: 'سایه به سوی تو خیز برداشت! با دکمهٔ «ضربه» خنجر را در قلبش فرو کن!' }
      ], () => {
        S.finalFight = true;
        phantom.awake = true; phantom.stun = 0.5; phantom.hitCd = 2.4;
        phantom.x = S.x - Math.sin(S.yaw) * 2.2; phantom.z = S.z - Math.cos(S.yaw) * 2.2;
        if (blockedPh(phantom.x, phantom.z)) { phantom.x = 7.5; phantom.z = 6.5; }
        Snd.sfx('wake'); dmgFlash(); vib(150);
        setObjective('🗡 فانتوم را با «ضربه» عقب بران!');
      });
      break;
  }
}

/* ---------------- Notes ---------------- */
function openNote(key) {
  const d = NOTES_DATA[key];
  S.notes[key] = true;
  S.mode = 'note';
  el('noteTitle').textContent = d.title;
  el('noteBody').innerHTML = d.body.split('\n').map(p => '<p>' + p + '</p>').join('');
  show('note');
  Snd.sfx('pickup');
  if (key === 'n1' && !S.puzzleSolved) setObjective('🔮 سه نشان را به <b>ترتیب درست</b> در تالار میانی بیدار کن');
  if (key === 'n2') toast('📜 نام شاه را یافتی: آرتین');
}
function closeNote() {
  hide('note');
  if (S.mode === 'note') S.mode = 'play';
  saveRun();
}

/* ---------------- Rune puzzle ---------------- */
function wakePhantom(silent) {
  if (phantom.awake) { phantom.stun = 0; return; }
  phantom.awake = true; S.phantomAwake = true; phantom.stun = 0; phantom.hitCd = 1.5;
  phantom.x = 7.5; phantom.z = 16.5;
  Snd.sfx('wake'); vib(140);
  if (!silent) toast('👁 چیزی در تاریکی بیدار شد! فرار کن!', 3400);
}
function interactRune(i) {
  if (S.mode !== 'play') return;
  if (S.puzzleSolved) { toast('✨ همهٔ نشان‌ها بیدارند. به دروازهٔ شمالی برو.'); return; }
  if (S.runes[i]) { toast('این نشان از قبل بیدار است.'); return; }
  if (i === S.puzzleStep) {
    S.runes[i] = true; S.puzzleStep++;
    Snd.sfx('rune'); vib(60);
    if (S.puzzleStep >= 3) solvePuzzle(); else toast('✨ نشانِ ' + RUNE_NAMES[i] + ' بیدار شد...');
    updateHUD();
  } else {
    S.runes = [false, false, false]; S.puzzleStep = 0;
    Snd.sfx('wrong'); vib(220); dmgFlash(); S.shake = 0.6;
    wakePhantom(true);
    updateHUD();
    Dlg.open([{ who: 'راوی', text: 'اشتباه بود! تاریکی تکان خورد... نگهبانِ خاموش بیدار شد! فرار کن و نشان‌ها را از نو، درست بیدار کن!' }]);
  }
}
function solvePuzzle() {
  S.puzzleSolved = true; S.phantomAwake = true;
  Snd.sfx('gate'); vib(180);
  setObjective('🚪 به دروازهٔ <b>شمالی</b> برو و مهرِ شاه را بشکن');
  wakePhantom(true);
  Dlg.open([
    { who: 'راوی', text: 'سه نشان بیدار شدند و مهرِ دروازه ترک برداشت...' },
    { who: 'راوی', text: 'اما صدای نفس‌های سردی از پشت سرت می‌آید. نگهبان بیدار شده! به سمت شمال بدو!' }
  ]);
}
function hint() {
  if (!S.inRun) { toast('این آیتم در بازی قابل استفاده است.'); return; }
  if (!S.puzzleSolved) {
    const i = S.puzzleStep;
    toast('🧭 راوی: نشانِ بعدی «' + RUNE_NAMES[i] + '» است؛ ' + RUNE_WHERE[i] + '.', 4200);
  } else {
    toast('🧭 راوی: به دروازهٔ شمالی برو و با شاه خاموش حرف بزن.', 3800);
  }
  Snd.sfx('click');
}

/* ---------------- Gate / endings ---------------- */
function interactGate() {
  if (S.mode !== 'play') return;
  if (!S.puzzleSolved) {
    Dlg.open([{ who: 'راوی', text: 'دروازه با مهرِ شاه بسته است. سه نشانِ تالار میانی را به ترتیبِ درست بیدار کن.' }]);
    return;
  }
  phantom.stun = 999; // freeze the phantom during the final talk
  Dlg.open([
    { who: 'شاه خاموش', evil: true, text: 'پس تو هم آمدی... مثل بقیه. مثل پدرت.' },
    { who: 'شاه خاموش', evil: true, text: 'قرن‌هاست کسی با من حرف نزده. چرا باید بگذارم بروی؟' },
    {
      who: 'شاه خاموش', evil: true, text: 'جوابت را بشنوم، ای مسافرِ زنده.',
      choices: [
        { text: 'نامت را می‌دانم، آرتین.', act: 'sayName' },
        { text: 'بگذار بروم؛ قسم می‌خورم چیزی نگویم.', act: 'promise' },
        { text: 'هرچه هستی، از سرِ راهم کنار برو!', act: 'defy' }
      ]
    }
  ], () => { if (phantom.awake) phantom.stun = 0; });
}

const ENDINGS = {
  good: {
    title: 'رهایی', bad: false, bonus: 30,
    text: 'نامش را گفتی؛ نامی که قرن‌ها خاک خورده بود. مهرِ شاه ترک برداشت و سایه‌اش آرام گرفت. دروازه باز شد و صبح، برای نخستین بار، به داخل مقبره خزید.\nآرتین آزاد شد و تو زنده بیرون آمدی. (+۳۰ سکه پاداش)'
  },
  bad: {
    title: 'اسیر مقبره', bad: true, bonus: 0,
    text: 'سایه دستش را روی چشمانت گذاشت. فردا مسافر تازه‌ای وارد مقبره می‌شود و تو از تاریکی به او خیره می‌شوی...\nنامِ شاه را نمی‌دانستی؛ کتیبهٔ سنگی تالار میانی را می‌خواندی و سرنوشتت عوض می‌شد.'
  },
  promise: {
    title: 'فرار تلخ', bad: true, bonus: 0,
    text: 'دروازه باز شد و تو بیرون دویدی. اما هر شب، در آینه، شاه خاموش پشت سرت ایستاده است.\nقسمت را شکستی؛ او هرگز فراموش نمی‌کند.'
  },
  banish: {
    title: 'شکستن مهر', bad: false, bonus: 20,
    text: 'خنجر آیینی در قلبِ سایه نشست. فریادی کشید که سنگ‌ها لرزید؛ سپس همه‌چیز خاموش شد. مهرِ شاه شکست و مقبره برای همیشه ساکت ماند.\nبا زور بازو و خنجر، خودت را آزاد کردی. (+۲۰ سکه پاداش)'
  }
};

function ending(kind) {
  const E = ENDINGS[kind] || ENDINGS.bad;
  S.mode = 'ending';
  hide('hud');
  el('endTitle').textContent = E.title;
  el('endTitle').className = 'ending-title' + (E.bad ? ' bad' : '');
  el('endText').textContent = E.text;
  if (E.bonus > 0) { addCoins(E.bonus, false); }
  updateHUD();
  clearRun();
  show('ending');
  Snd.sfx(E.bad ? 'wake' : 'charm');
}

function gameOver() {
  S.mode = 'dead';
  hide('hud');
  el('btnRevive').disabled = S.coins < 40;
  el('goText').textContent = 'سایهٔ شاه خاموش تو را به تاریکی کشید. اما هنوز راهی برای بازگشت هست...';
  show('gameover');
  Snd.sfx('scream');
}

function revive() {
  if (S.coins < 40) { toast('سکه کافی نیست! از فروشگاه تبلیغ ببین یا سکه تست بگیر.'); return; }
  S.coins -= 40; saveCoins();
  S.hearts = Math.max(1, 1); S.battery = Math.max(S.battery, 45); S.lightOn = true;
  S.x = START.x; S.z = START.z; S.yaw = START.yaw; S.pitch = 0; S.charm = 6; S.atkCd = 0;
  phantom.x = 7.5; phantom.z = 5.5; phantom.stun = 2.5; phantom.hitCd = 3;
  phantom.awake = S.puzzleSolved || S.phantomAwake; S.phantomAwake = phantom.awake;
  S.finalFight = false;
  hide('gameover'); show('hud');
  S.mode = 'play'; S.inRun = true;
  updateHUD(); saveRun();
  toast('❤ با ۴۰ سکه جانت را خریدی! طلسم محافظ ۶ ثانیه فعال شد.', 3200);
  Dlg.open([{ who: 'راوی', text: 'نفس کشیدی... هنوز زنده‌ای. اما دوباره بلند شو؛ مقبره منتظر است.' }]);
}

/* ---------------- Shop ---------------- */
const SHOP = [
  {
    id: 'heart', ic: '❤️', name: 'جان اضافه', desc: 'یک قلب به سلامتت اضافه می‌کند (تا ۵ قلب).', price: 40,
    can: () => S.hearts < 5, why: 'قلب‌هایت پُر است.',
    buy() { S.maxHearts = Math.max(S.maxHearts, Math.min(5, S.hearts + 1)); S.hearts = Math.min(5, S.hearts + 1); }
  },
  {
    id: 'battery', ic: '🔋', name: 'باتری چراغ‌قوه', desc: '۶۰٪ شارژ به باتری چراغ‌قوه‌ات اضافه می‌کند.', price: 20,
    can: () => S.battery < 99, why: 'باتری پر است.',
    buy() { S.battery = Math.min(100, S.battery + 60); S.lightOn = true; }
  },
  {
    id: 'hint', ic: '🧭', name: 'راهنمای معما', desc: 'راوی نشانِ بعدی و جای آن را نشانت می‌دهد.', price: 15,
    can: () => S.inRun, why: 'اول بازی را شروع کن.',
    buy() { hint(); }
  },
  {
    id: 'charm', ic: '🧿', name: 'طلسم محافظ', desc: '۱۵ ثانیه فانتوم نمی‌تواند به تو آسیب بزند.', price: 25,
    can: () => S.inRun, why: 'اول بازی را شروع کن.',
    buy() { S.charm = 15; Snd.sfx('charm'); toast('🧿 طلسم محافظ فعال شد: ۱۵ ثانیه امنیت!', 3000); }
  }
];

function renderShop() {
  const list = el('shopList'); list.innerHTML = '';
  SHOP.forEach(it => {
    const ok = it.can();
    const div = document.createElement('div');
    div.className = 'item';
    div.innerHTML = '<div class="ic">' + it.ic + '</div><div class="tx"><b>' + it.name + '</b><span>' + (ok ? it.desc : it.why) + '</span></div>';
    const b = document.createElement('button');
    b.className = 'btn gold small';
    b.textContent = '🪙 ' + toFa(it.price);
    b.disabled = !ok || S.coins < it.price;
    b.addEventListener('click', () => buyItem(it.id));
    div.appendChild(b);
    list.appendChild(div);
  });
  el('shopCoins').textContent = toFa(S.coins);
  el('startCoins').textContent = toFa(S.coins);
  el('hudCoins').textContent = toFa(S.coins);
  el('btnRevive').disabled = S.coins < 40;
}

function buyItem(id) {
  const it = SHOP.find(x => x.id === id); if (!it) return;
  if (!it.can()) { toast(it.why); return; }
  if (S.coins < it.price) { toast('🪙 سکه کافی نیست! یک تبلیغ ببین و ۲۰ سکه بگیر.'); return; }
  S.coins -= it.price; saveCoins();
  it.buy();
  Snd.sfx('buy'); vib(30);
  if (id === 'heart' || id === 'battery') toast('✅ ' + it.name + ' خریده شد!');
  hide('adStatus'); el('adStatus').textContent = '';
  updateHUD(); renderShop();
  if (S.mode === 'dead') { el('btnRevive').disabled = S.coins < 40; }
}

function openShop() { renderShop(); el('adStatus').textContent = ''; show('shop'); }
function closeShop() { hide('shop'); updateHUD(); if (S.mode === 'menu' || S.mode === 'pause') renderStartState(); }
function renderStartState() {
  el('startCoins').textContent = toFa(S.coins);
  if (hasRun()) show('btnContinue'); else hide('btnContinue');
}

/* ---------------- Adivery (rewarded) ---------------- */
const AD = { busy: false, timer: 0 };
function setAdStatus(t) { el('adStatus').textContent = t || ''; }
function showAdBox(t) { el('adText').textContent = t; show('adbox'); }
function hideAdBox() { hide('adbox'); }

function watchAd() {
  if (AD.busy) return;
  AD.busy = true;
  setAdStatus('⏳ در حال بارگذاری تبلیغ...');
  showAdBox('در حال بارگذاری تبلیغ...');
  clearTimeout(AD.timer);
  if (window.AndroidBridge && window.AndroidBridge.watchAd) {
    AD.timer = setTimeout(() => { if (AD.busy) window.onAdError('زمان بارگذاری تبلیغ تمام شد. اتصال اینترنت را بررسی کن.'); }, 20000);
    try { window.AndroidBridge.watchAd(); }
    catch (e) { window.onAdError('خطا در اجرای تبلیغ.'); }
  } else {
    // حالت مرورگر (تست): شبیه‌سازی تبلیغ
    AD.timer = setTimeout(() => {
      if (!AD.busy) return;
      window.onAdShown();
      setTimeout(() => { if (AD.busy) window.onAdRewarded(20); }, 1800);
    }, 1100);
  }
}

window.onAdShown = function () {
  if (!AD.busy) return;
  clearTimeout(AD.timer);
  showAdBox('در حال پخش تبلیغ...');
  setAdStatus('▶ در حال پخش تبلیغ...');
};

window.onAdRewarded = function (n) {
  const amount = Math.max(1, parseInt(n, 10) || 20);
  AD.busy = false; clearTimeout(AD.timer);
  hideAdBox();
  addCoins(amount, true);
  setAdStatus('✅ جایزه دریافت شد: +' + toFa(amount) + ' سکه');
  updateHUD();
};

window.onAdError = function (msg) {
  AD.busy = false; clearTimeout(AD.timer);
  hideAdBox();
  const m = msg || 'خطا در نمایش تبلیغ. دوباره تلاش کن.';
  setAdStatus('⚠ ' + m);
  toast('⚠ ' + m, 3600);
};

function testAdCallback() {
  Snd.sfx('buy');
  addCoins(20, true);
  setAdStatus('🧪 تست کال‌باک: +۲۰ سکه (بدون تبلیغ)');
}

/* ---------------- Game flow ---------------- */
function startNewGame() {
  resetRun();
  S.inRun = true;
  hide('start'); show('hud');
  S.pitch = 0; S.mode = 'play';
  setObjective('🔎 در اتاق جنوبی بگرد و <b>یادداشت</b> را پیدا کن');
  el('toast').classList.add('hide');
  updateHUD();
  Snd.init(); Snd.resume();
  fadeIn();
  introSequence();
}

function continueGame() {
  if (!loadRun()) { startNewGame(); return; }
  S.inRun = true; S.charm = 0; S.atkCd = 0; S.finalFight = false; S.stamina = 100; S.run = false;
  phantom.x = 7.5; phantom.z = 16.5; phantom.stun = 0; phantom.hitCd = 2;
  phantom.awake = S.phantomAwake; phantom.stun = 0;
  hide('start'); show('hud');
  S.mode = 'play';
  setObjective(S.puzzleSolved ? '🚪 به دروازهٔ <b>شمالی</b> برو و مهرِ شاه را بشکن'
    : (S.notes.n1 ? '🔮 سه نشان را به <b>ترتیب درست</b> در تالار میانی بیدار کن' : '🔎 در اتاق جنوبی بگرد و <b>یادداشت</b> را پیدا کن'));
  updateHUD();
  Snd.init(); Snd.resume();
  fadeIn();
  toast('⏩ بازی ادامه یافت', 1800);
}

function pauseGame() {
  if (S.mode !== 'play') return;
  S.mode = 'pause'; S.run = false; input.jx = input.jy = input.mag = 0;
  resetJoyVisual();
  show('pause'); saveRun();
}
function resumeGame() {
  hide('pause');
  if (S.mode === 'pause') S.mode = 'play';
  Snd.resume();
}
function restartAll() {
  hide('pause'); hide('gameover'); hide('ending'); hide('shop');
  startNewGame();
}
function goMenu() {
  hide('pause'); hide('gameover'); hide('ending'); hide('shop'); hide('hud'); hide('note'); hide('dialog');
  Dlg.queue = []; clearInterval(Dlg.timer); Dlg.cur = null;
  if (S.inRun) saveRun();
  S.mode = 'menu'; S.run = false;
  renderStartState();
  show('start');
}
function fadeIn() {
  const f = el('fade'); f.style.opacity = '1';
  requestAnimationFrame(() => { f.style.opacity = '0'; });
}

window.onAndroidBack = function () {
  if (!el('shop').classList.contains('hide')) { closeShop(); return; }
  if (!el('help').classList.contains('hide')) { hide('help'); return; }
  if (!el('note').classList.contains('hide')) { closeNote(); return; }
  if (!el('adbox').classList.contains('hide')) return;
  if (S.mode === 'play') { pauseGame(); return; }
  if (S.mode === 'pause') { resumeGame(); return; }
  if (S.mode === 'dialog') { Dlg.advance(); return; }
  if (window.AndroidBridge && window.AndroidBridge.exitApp) window.AndroidBridge.exitApp();
};
window.onAppPause = function () { if (S.mode === 'play') pauseGame(); };

/* ---------------- UI bindings ---------------- */
function bindCoreUI() {
  const click = (id, fn) => { el(id).addEventListener('click', (e) => { e.preventDefault(); Snd.init(); Snd.resume(); Snd.sfx('click'); fn(e); }); };
  click('btnStart', startNewGame);
  click('btnContinue', continueGame);
  click('btnShopStart', openShop);
  click('btnHelpStart', () => show('help'));
  click('btnHelpClose', () => hide('help'));
  click('btnShopClose', closeShop);
  click('btnWatchAd', watchAd);
  click('btnTestAd', testAdCallback);
  click('btnResume', resumeGame);
  click('btnShopPause', openShop);
  click('btnRestart', restartAll);
  click('btnQuit', goMenu);
  click('btnRevive', revive);
  click('btnGoShop', openShop);
  click('btnGoRestart', restartAll);
  click('btnGoMenu', goMenu);
  click('btnEndAgain', restartAll);
  click('btnEndShop', openShop);
  click('btnEndMenu', goMenu);
  click('btnPause', pauseGame);
  click('noteClose', closeNote);
  el('dialog').addEventListener('click', (e) => { if (e.target.closest('.choice')) return; Dlg.advance(); });
  el('note').addEventListener('click', (e) => { if (e.target.id === 'note') closeNote(); });
  el('jsImg').src = Gfx.tex.ghost.url;
}
