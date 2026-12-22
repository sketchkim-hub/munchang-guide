// 테트리스 (문창가이드)
// - 10×20 클래식 보드, 7-bag 랜덤, SRS 회전·월킥, 고스트 피스, Next 미리보기.
// - 1~4줄 점수, 콤보, 레벨 속도 상승. 최고 점수는 localStorage.
// - 모바일: 하단 큰 버튼 + 보드 스와이프/탭. PC: 방향키, Space, P.
(function () {
  'use strict';

  const COLS = 10, ROWS = 20;
  const BEST_KEY = 'munchang_tetris_best';
  const MUTE_KEY = 'munchang_tetris_muted';
  const LOCK_MS = 500;
  const DAS_MS = 160, ARR_MS = 50;
  const LINE_SCORE = [0, 100, 300, 500, 800];
  const TYPES = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
  const COLOR = {
    I: '#00c2e0', O: '#f0c400', T: '#d12ad6', S: '#2fbf4a',
    Z: '#ef3b3b', J: '#2f6fe0', L: '#f08a1a'
  };
  const SHAPES = {
    I: [
      [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
      [[0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0]],
      [[0, 0, 0, 0], [0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0]],
      [[0, 1, 0, 0], [0, 1, 0, 0], [0, 1, 0, 0], [0, 1, 0, 0]]
    ],
    O: [
      [[1, 1], [1, 1]],
      [[1, 1], [1, 1]],
      [[1, 1], [1, 1]],
      [[1, 1], [1, 1]]
    ],
    T: [
      [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
      [[0, 1, 0], [0, 1, 1], [0, 1, 0]],
      [[0, 0, 0], [1, 1, 1], [0, 1, 0]],
      [[0, 1, 0], [1, 1, 0], [0, 1, 0]]
    ],
    S: [
      [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
      [[0, 1, 0], [0, 1, 1], [0, 0, 1]],
      [[0, 0, 0], [0, 1, 1], [1, 1, 0]],
      [[1, 0, 0], [1, 1, 0], [0, 1, 0]]
    ],
    Z: [
      [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
      [[0, 0, 1], [0, 1, 1], [0, 1, 0]],
      [[0, 0, 0], [1, 1, 0], [0, 1, 1]],
      [[0, 1, 0], [1, 1, 0], [1, 0, 0]]
    ],
    J: [
      [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
      [[0, 1, 1], [0, 1, 0], [0, 1, 0]],
      [[0, 0, 0], [1, 1, 1], [0, 0, 1]],
      [[0, 1, 0], [0, 1, 0], [1, 1, 0]]
    ],
    L: [
      [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
      [[0, 1, 0], [0, 1, 0], [0, 1, 1]],
      [[0, 0, 0], [1, 1, 1], [1, 0, 0]],
      [[1, 1, 0], [0, 1, 0], [0, 1, 0]]
    ]
  };
  // SRS 월킥. y는 아래가 + 인 화면 좌표로 변환해 둠.
  const KICK_JLSTZ = {
    '0>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
    '1>0': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
    '1>2': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
    '2>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
    '2>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
    '3>2': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
    '3>0': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
    '0>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]]
  };
  const KICK_I = {
    '0>1': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
    '1>0': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
    '1>2': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
    '2>1': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
    '2>3': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
    '3>2': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
    '3>0': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
    '0>3': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]]
  };

  const $ = id => document.getElementById(id);
  const cv = $('cv'), ctx = cv.getContext('2d');
  const nextCv = $('nextCv'), nextCtx = nextCv.getContext('2d');

  const S = {
    mode: 'start', // start | play | pause | clear | over
    board: emptyBoard(),
    bag: [],
    queue: [],
    piece: null,
    score: 0, lines: 0, level: 1, combo: -1,
    best: readBest(),
    dropMs: 1000, dropAcc: 0,
    lockAcc: 0, locking: false, lockResets: 0,
    clearRows: [], clearAcc: 0,
    soft: false, toastTimer: 0,
    lastTs: 0
  };

  function emptyBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }
  function readBest() { try { return +localStorage.getItem(BEST_KEY) || 0; } catch (e) { return 0; } }
  function saveBest(v) { try { localStorage.setItem(BEST_KEY, String(v)); } catch (e) {} }
  function levelSpeed(lv) { return Math.max(80, Math.round(1000 * Math.pow(0.82, lv - 1))); }

  // ---------- 소리 ----------
  let muted = false; try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (e) {}
  let actx = null;
  function tone(freq, dur, type, vol, delay) {
    if (muted) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      const t = actx.currentTime + (delay || 0);
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.12, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur + 0.02);
    } catch (e) {}
  }
  const sfx = {
    move: () => tone(240, 0.04, 'square', 0.05),
    rot: () => tone(360, 0.06, 'triangle', 0.08),
    drop: () => tone(160, 0.08, 'sine', 0.1),
    lock: () => tone(140, 0.07, 'triangle', 0.08),
    clear: n => { const base = n >= 4 ? 660 : 480; for (let i = 0; i < n; i++) tone(base + i * 80, 0.12, 'triangle', 0.12, i * 0.06); },
    level: () => { tone(523, 0.1, 'sine', 0.12); tone(784, 0.16, 'sine', 0.12, 0.1); },
    over: () => { tone(300, 0.18, 'sine', 0.1); tone(200, 0.28, 'sine', 0.1, 0.16); },
    pause: () => tone(420, 0.08, 'sine', 0.08)
  };
  function renderSound() {
    const b = $('soundBtn');
    b.textContent = muted ? '🔇' : '🔊';
    b.setAttribute('aria-pressed', String(!muted));
    b.setAttribute('aria-label', muted ? '소리 켜기' : '소리 끄기');
  }
  $('soundBtn').addEventListener('click', () => {
    muted = !muted;
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) {}
    renderSound();
    if (!muted) tone(520, 0.1);
  });
  renderSound();

  // ---------- 7-bag ----------
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function refillBag() { S.bag = shuffle(TYPES.slice()); }
  function takeType() {
    if (!S.bag.length) refillBag();
    return S.bag.pop();
  }
  function fillQueue() {
    while (S.queue.length < 2) S.queue.push(takeType());
  }

  function spawnPiece(type) {
    const matrix = SHAPES[type][0];
    const w = matrix[0].length;
    const x = Math.floor((COLS - w) / 2);
    const y = type === 'I' ? -1 : 0;
    return { type, rot: 0, x, y, matrix };
  }
  function cellsOf(p, rot, x, y) {
    const m = SHAPES[p.type][rot];
    const out = [];
    for (let r = 0; r < m.length; r++) for (let c = 0; c < m[r].length; c++) {
      if (m[r][c]) out.push([y + r, x + c]);
    }
    return out;
  }
  function hits(p, rot, x, y) {
    const cells = cellsOf(p, rot, x, y);
    for (const [r, c] of cells) {
      if (c < 0 || c >= COLS || r >= ROWS) return true;
      if (r >= 0 && S.board[r][c]) return true;
    }
    return false;
  }
  function ghostY(p) {
    let y = p.y;
    while (!hits(p, p.rot, p.x, y + 1)) y++;
    return y;
  }

  function tryMove(dx, dy) {
    if (!S.piece) return false;
    if (hits(S.piece, S.piece.rot, S.piece.x + dx, S.piece.y + dy)) return false;
    S.piece.x += dx; S.piece.y += dy;
    if (dx) sfx.move();
    if (S.locking && (dx || dy < 0)) bumpLock();
    if (dy > 0 && S.soft) { S.score += 1; renderHud(); }
    return true;
  }
  function bumpLock() {
    if (S.lockResets < 15) { S.lockAcc = 0; S.lockResets++; }
  }
  function tryRotate(dir) {
    if (!S.piece || S.piece.type === 'O') {
      if (S.piece && S.piece.type === 'O') sfx.rot();
      return true;
    }
    const from = S.piece.rot;
    const to = (from + (dir > 0 ? 1 : 3)) % 4;
    const table = S.piece.type === 'I' ? KICK_I : KICK_JLSTZ;
    const kicks = table[from + '>' + to] || [[0, 0]];
    for (const [kx, ky] of kicks) {
      if (!hits(S.piece, to, S.piece.x + kx, S.piece.y + ky)) {
        S.piece.rot = to;
        S.piece.x += kx;
        S.piece.y += ky;
        S.piece.matrix = SHAPES[S.piece.type][to];
        sfx.rot();
        if (S.locking) bumpLock();
        return true;
      }
    }
    return false;
  }
  function hardDrop() {
    if (!S.piece || S.mode !== 'play') return;
    let dist = 0;
    while (!hits(S.piece, S.piece.rot, S.piece.x, S.piece.y + 1)) { S.piece.y++; dist++; }
    S.score += dist * 2;
    sfx.drop();
    lockPiece();
  }
  function lockPiece() {
    const p = S.piece;
    if (!p) return;
    for (const [r, c] of cellsOf(p, p.rot, p.x, p.y)) {
      if (r < 0) { gameOver(); return; }
      S.board[r][c] = p.type;
    }
    sfx.lock();
    S.piece = null;
    S.locking = false; S.lockAcc = 0; S.lockResets = 0;
    const full = [];
    for (let r = 0; r < ROWS; r++) if (S.board[r].every(Boolean)) full.push(r);
    if (full.length) {
      S.clearRows = full;
      S.clearAcc = 0;
      S.mode = 'clear';
      applyClearScore(full.length);
    } else {
      S.combo = -1;
      spawnNext();
    }
    renderHud();
  }
  function applyClearScore(n) {
    S.combo += 1;
    const add = LINE_SCORE[n] * S.level + (S.combo > 0 ? 50 * S.combo * S.level : 0);
    S.score += add;
    S.lines += n;
    const newLevel = Math.floor(S.lines / 10) + 1;
    if (newLevel > S.level) {
      S.level = newLevel;
      S.dropMs = levelSpeed(S.level);
      sfx.level();
      toast('레벨 ' + S.level);
    } else {
      sfx.clear(n);
      toast(n === 4 ? '테트리스!' : n + '줄 삭제');
    }
    if (S.score > S.best) { S.best = S.score; saveBest(S.best); }
  }
  function finishClear() {
    const rows = S.clearRows.slice().sort((a, b) => a - b);
    for (const r of rows) {
      S.board.splice(r, 1);
      S.board.unshift(Array(COLS).fill(null));
    }
    S.clearRows = [];
    S.mode = 'play';
    spawnNext();
    renderHud();
  }
  function spawnNext() {
    fillQueue();
    const type = S.queue.shift();
    fillQueue();
    S.piece = spawnPiece(type);
    S.dropAcc = 0;
    if (hits(S.piece, S.piece.rot, S.piece.x, S.piece.y)) gameOver();
    drawNext();
  }

  function gameOver() {
    S.mode = 'over';
    S.piece = null;
    if (S.score > S.best) { S.best = S.score; saveBest(S.best); }
    sfx.over();
    $('resultScore').textContent = S.score + '점';
    $('resultMsg').textContent = S.lines + '줄을 지웠어요. 레벨 ' + S.level;
    $('resultBest').textContent = '내 최고 점수 ' + S.best + '점';
    $('resultScreen').hidden = false;
    $('pauseBtn').disabled = true;
    setPadEnabled(false);
    renderHud();
  }

  function newGame() {
    S.mode = 'play';
    S.board = emptyBoard();
    S.bag = []; S.queue = [];
    S.score = 0; S.lines = 0; S.level = 1; S.combo = -1;
    S.dropMs = levelSpeed(1); S.dropAcc = 0;
    S.lockAcc = 0; S.locking = false; S.lockResets = 0;
    S.clearRows = []; S.soft = false;
    S.best = readBest();
    hideOverlays();
    $('pauseBtn').disabled = false;
    $('pauseBtn').textContent = '일시정지';
    setPadEnabled(true);
    fillQueue();
    spawnNext();
    renderHud();
    toast('시작!');
  }
  function pauseGame() {
    if (S.mode !== 'play' && S.mode !== 'clear') return;
    S.mode = 'pause';
    S.soft = false;
    $('pauseScreen').hidden = false;
    $('pauseBtn').textContent = '이어하기';
    setPadEnabled(false);
    sfx.pause();
  }
  function resumeGame() {
    if (S.mode !== 'pause') return;
    S.mode = S.clearRows.length ? 'clear' : 'play';
    $('pauseScreen').hidden = true;
    $('pauseBtn').textContent = '일시정지';
    setPadEnabled(true);
    S.lastTs = 0;
  }
  function hideOverlays() {
    $('startScreen').hidden = true;
    $('pauseScreen').hidden = true;
    $('resultScreen').hidden = true;
  }
  function setPadEnabled(on) {
    ['leftBtn', 'rightBtn', 'rotBtn', 'softBtn', 'hardBtn'].forEach(id => { $(id).disabled = !on; });
  }

  function renderHud() {
    if (S.score > S.best) { S.best = S.score; saveBest(S.best); }
    $('hudScore').textContent = String(S.score);
    $('hudLines').textContent = String(S.lines);
    $('hudLevel').textContent = String(S.level);
    $('hudBest').textContent = String(S.best);
    const comboEl = $('hudCombo');
    if (S.combo > 0) { comboEl.hidden = false; comboEl.innerHTML = '콤보 <b>' + S.combo + '</b>'; }
    else comboEl.hidden = true;
    $('startBest').textContent = S.best ? '내 최고 점수 ' + S.best + '점' : '최고 점수에 도전해 보세요.';
  }
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg; el.classList.add('on');
    clearTimeout(S.toastTimer);
    S.toastTimer = setTimeout(() => el.classList.remove('on'), 900);
  }

  // ---------- 그리기 ----------
  let dpr = 1, cell = 16;
  function resize() {
    dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    const box = cv.parentElement.getBoundingClientRect();
    const w = Math.max(1, Math.floor(box.width));
    const h = Math.max(1, Math.floor(box.height));
    cv.width = Math.floor(w * dpr);
    cv.height = Math.floor(h * dpr);
    cv.style.width = w + 'px';
    cv.style.height = h + 'px';
    cell = Math.floor(Math.min(cv.width / COLS, cv.height / ROWS));
    nextCv.width = Math.floor(72 * dpr);
    nextCv.height = Math.floor(72 * dpr);
    draw();
    drawNext();
  }
  function drawCell(c, r, color, alpha, ox, oy, size, ghost) {
    const x = ox + c * size, y = oy + r * size;
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.fillStyle = color;
    ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
    if (!ghost) {
      ctx.fillStyle = 'rgba(255,255,255,.28)';
      ctx.fillRect(x + 2, y + 2, size - 4, Math.max(2, size * 0.18));
    }
    ctx.strokeStyle = ghost ? 'rgba(255,255,255,.85)' : 'rgba(0,0,0,.35)';
    ctx.lineWidth = Math.max(1, size * (ghost ? 0.08 : 0.06));
    if (ghost) ctx.setLineDash([Math.max(2, size * 0.18), Math.max(2, size * 0.12)]);
    ctx.strokeRect(x + 1.5, y + 1.5, size - 3, size - 3);
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
  function draw() {
    const w = cv.width, h = cv.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#1b2430';
    ctx.fillRect(0, 0, w, h);
    const size = cell;
    const ox = Math.floor((w - size * COLS) / 2);
    const oy = Math.floor((h - size * ROWS) / 2);
    ctx.strokeStyle = 'rgba(255,255,255,.06)';
    ctx.lineWidth = 1;
    for (let c = 0; c <= COLS; c++) {
      ctx.beginPath(); ctx.moveTo(ox + c * size, oy); ctx.lineTo(ox + c * size, oy + ROWS * size); ctx.stroke();
    }
    for (let r = 0; r <= ROWS; r++) {
      ctx.beginPath(); ctx.moveTo(ox, oy + r * size); ctx.lineTo(ox + COLS * size, oy + r * size); ctx.stroke();
    }
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const t = S.board[r][c];
      if (!t) continue;
      const flash = S.mode === 'clear' && S.clearRows.indexOf(r) >= 0;
      drawCell(c, r, flash ? '#fff4c2' : COLOR[t], 1, ox, oy, size);
    }
    if (S.piece && (S.mode === 'play' || S.mode === 'pause' || S.mode === 'clear')) {
      const gy = ghostY(S.piece);
      for (const [r, c] of cellsOf(S.piece, S.piece.rot, S.piece.x, gy)) {
        if (r >= 0) drawCell(c, r, COLOR[S.piece.type], 0.45, ox, oy, size, true);
      }
      for (const [r, c] of cellsOf(S.piece, S.piece.rot, S.piece.x, S.piece.y)) {
        if (r >= 0) drawCell(c, r, COLOR[S.piece.type], 1, ox, oy, size);
      }
    }
  }
  function drawNext() {
    const type = S.queue[0];
    const w = nextCv.width, h = nextCv.height;
    nextCtx.setTransform(1, 0, 0, 1, 0, 0);
    nextCtx.fillStyle = '#1b2430';
    nextCtx.fillRect(0, 0, w, h);
    if (!type) return;
    const m = SHAPES[type][0];
    const size = Math.floor(Math.min(w, h) / 5);
    let minC = 9, maxC = 0, minR = 9, maxR = 0;
    for (let r = 0; r < m.length; r++) for (let c = 0; c < m[r].length; c++) if (m[r][c]) {
      minC = Math.min(minC, c); maxC = Math.max(maxC, c); minR = Math.min(minR, r); maxR = Math.max(maxR, r);
    }
    const pw = (maxC - minC + 1) * size, ph = (maxR - minR + 1) * size;
    const ox = Math.floor((w - pw) / 2) - minC * size;
    const oy = Math.floor((h - ph) / 2) - minR * size;
    for (let r = 0; r < m.length; r++) for (let c = 0; c < m[r].length; c++) if (m[r][c]) {
      const x = ox + c * size, y = oy + r * size;
      nextCtx.fillStyle = COLOR[type];
      nextCtx.fillRect(x + 1, y + 1, size - 2, size - 2);
      nextCtx.fillStyle = 'rgba(255,255,255,.28)';
      nextCtx.fillRect(x + 2, y + 2, size - 4, Math.max(2, size * 0.18));
    }
  }

  // ---------- 루프 ----------
  function tick(ts) {
    if (!S.lastTs) S.lastTs = ts;
    const dt = Math.min(40, ts - S.lastTs);
    S.lastTs = ts;
    if (S.mode === 'play' && S.piece) {
      const grav = S.soft ? Math.min(S.dropMs, 50) : S.dropMs;
      S.dropAcc += dt;
      while (S.dropAcc >= grav) {
        S.dropAcc -= grav;
        if (!tryMove(0, 1)) { S.locking = true; break; }
        else S.locking = false;
      }
      if (S.locking) {
        if (hits(S.piece, S.piece.rot, S.piece.x, S.piece.y + 1)) {
          S.lockAcc += dt;
          if (S.lockAcc >= LOCK_MS) lockPiece();
        } else {
          S.locking = false; S.lockAcc = 0;
        }
      }
    } else if (S.mode === 'clear') {
      S.clearAcc += dt;
      if (S.clearAcc >= 220) finishClear();
    }
    draw();
    requestAnimationFrame(tick);
  }

  // ---------- 입력 ----------
  const hold = { left: 0, right: 0, soft: 0 };
  function playing() { return S.mode === 'play'; }
  function pressDir(dir) {
    if (!playing()) return;
    tryMove(dir, 0);
    hold[dir < 0 ? 'left' : 'right'] = performance.now();
  }
  function releaseDir(dir) { hold[dir < 0 ? 'left' : 'right'] = 0; }
  function bindHold(el, onDown, onUp) {
    const down = e => { e.preventDefault(); el.classList.add('down'); onDown(); };
    const up = e => { e.preventDefault(); el.classList.remove('down'); if (onUp) onUp(); };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', up);
  }
  bindHold($('leftBtn'), () => pressDir(-1), () => releaseDir(-1));
  bindHold($('rightBtn'), () => pressDir(1), () => releaseDir(1));
  bindHold($('rotBtn'), () => { if (playing()) tryRotate(1); });
  bindHold($('softBtn'), () => { if (playing()) { S.soft = true; hold.soft = 1; } }, () => { S.soft = false; hold.soft = 0; });
  bindHold($('hardBtn'), () => { if (playing()) hardDrop(); });

  function dasTick() {
    const now = performance.now();
    if (playing()) {
      if (hold.left && now - hold.left >= DAS_MS) {
        if (!hold._lArr || now - hold._lArr >= ARR_MS) { tryMove(-1, 0); hold._lArr = now; }
      } else hold._lArr = 0;
      if (hold.right && now - hold.right >= DAS_MS) {
        if (!hold._rArr || now - hold._rArr >= ARR_MS) { tryMove(1, 0); hold._rArr = now; }
      } else hold._rArr = 0;
    }
    requestAnimationFrame(dasTick);
  }

  const keys = {};
  window.addEventListener('keydown', e => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' ', 'Spacebar'].includes(e.key) || e.code === 'Space') e.preventDefault();
    if (e.repeat) {
      if (e.key === 'ArrowLeft' && playing()) tryMove(-1, 0);
      if (e.key === 'ArrowRight' && playing()) tryMove(1, 0);
      return;
    }
    if (e.key === 'p' || e.key === 'P' || e.key === 'ㅔ' || e.key === 'ㅖ') {
      if (S.mode === 'play' || S.mode === 'clear') pauseGame();
      else if (S.mode === 'pause') resumeGame();
      return;
    }
    if (S.mode === 'start' && (e.key === 'Enter' || e.code === 'Space')) { newGame(); return; }
    if (S.mode === 'pause' && (e.key === 'Enter' || e.code === 'Space')) { resumeGame(); return; }
    if (!playing()) return;
    if (e.key === 'ArrowLeft') tryMove(-1, 0);
    else if (e.key === 'ArrowRight') tryMove(1, 0);
    else if (e.key === 'ArrowDown') { S.soft = true; tryMove(0, 1); }
    else if (e.key === 'ArrowUp' || e.key === 'x' || e.key === 'X') tryRotate(1);
    else if (e.key === 'z' || e.key === 'Z' || e.key === 'Control') tryRotate(-1);
    else if (e.code === 'Space' || e.key === ' ') hardDrop();
    keys[e.key] = true;
  });
  window.addEventListener('keyup', e => {
    if (e.key === 'ArrowDown') S.soft = false;
    keys[e.key] = false;
  });

  // 보드 스와이프·탭
  let ptr = null;
  cv.addEventListener('pointerdown', e => {
    if (!playing()) return;
    e.preventDefault();
    cv.setPointerCapture(e.pointerId);
    ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, t: Date.now(), moved: false };
  });
  cv.addEventListener('pointermove', e => {
    if (!ptr || ptr.id !== e.pointerId || !playing()) return;
    const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y;
    const step = Math.max(18, cv.clientWidth / COLS);
    if (Math.abs(dx) >= step && Math.abs(dx) > Math.abs(dy)) {
      const n = dx > 0 ? 1 : -1;
      tryMove(n, 0);
      ptr.x += n * step;
      ptr.moved = true;
    } else if (dy >= step * 1.2 && Math.abs(dy) > Math.abs(dx)) {
      S.soft = true;
      tryMove(0, 1);
      ptr.y += step;
      ptr.moved = true;
    }
  });
  function endPtr(e) {
    if (!ptr || (e && ptr.id !== e.pointerId)) return;
    const dt = Date.now() - ptr.t;
    const dx = (e ? e.clientX : ptr.x) - ptr.x;
    const dy = (e ? e.clientY : ptr.y) - ptr.y;
    if (playing() && !ptr.moved) {
      if (dy > 48 && Math.abs(dy) > Math.abs(dx)) hardDrop();
      else if (dt < 280 && Math.abs(dx) < 18 && Math.abs(dy) < 18) tryRotate(1);
    }
    S.soft = false;
    ptr = null;
  }
  cv.addEventListener('pointerup', endPtr);
  cv.addEventListener('pointercancel', endPtr);

  $('startBtn').addEventListener('click', newGame);
  $('againBtn').addEventListener('click', newGame);
  $('newBtn').addEventListener('click', () => { if (S.mode === 'start') { newGame(); return; } newGame(); });
  $('pauseNewBtn').addEventListener('click', newGame);
  $('pauseBtn').addEventListener('click', () => {
    if (S.mode === 'pause') resumeGame();
    else pauseGame();
  });
  $('resumeBtn').addEventListener('click', resumeGame);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (S.mode === 'play' || S.mode === 'clear')) pauseGame();
  });
  // 더블탭 줌 방지
  let lastTap = 0;
  document.addEventListener('touchend', e => {
    const now = Date.now();
    if (now - lastTap < 320) e.preventDefault();
    lastTap = now;
  }, { passive: false });

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 80));

  // 검증용 상태 읽기(화면 표시와 같은 값)
  window.MunchangTetris = {
    getState() {
      return {
        mode: S.mode, score: S.score, lines: S.lines, level: S.level, best: S.best,
        combo: S.combo, next: S.queue[0] || null,
        piece: S.piece ? { type: S.piece.type, rot: S.piece.rot, x: S.piece.x, y: S.piece.y } : null,
        board: S.board.map(row => row.slice())
      };
    }
  };

  setPadEnabled(false);
  renderHud();
  resize();
  requestAnimationFrame(tick);
  requestAnimationFrame(dasTick);
})();
