// ⚫ 오목 놀이 (문창가이드)
// - 15×15, 흑 선. 가로·세로·대각선으로 같은 돌 5개 이상이면 승리(자유 오목).
// - 모바일: 첫 탭은 미리보기, 같은 자리 재탭 또는 「여기에 두기」로 착수.
// - 혼자 하기 AI: 즉시 승리·차단, 열린 4목, 4목·열린 3목 대응 후 휴리스틱.
(function () {
  'use strict';

  const N = 15;
  const EMPTY = 0, BLACK = 1, WHITE = 2;
  const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];
  const MUTE_KEY = 'munchang_omok_muted';
  const $ = id => document.getElementById(id);
  const cv = $('cv'), ctx = cv.getContext('2d');

  const S = {
    mode: 'menu',          // menu | play | over
    vsAI: true,
    board: emptyBoard(),
    turn: BLACK,
    history: [],
    preview: null,
    last: null,
    winLine: null,
    winner: 0,             // 0 none, 1 black, 2 white, 3 draw
    thinking: false,
    toastTimer: 0
  };

  function emptyBoard() {
    return Array.from({ length: N }, () => Array(N).fill(EMPTY));
  }
  function cloneBoard(b) { return b.map(row => row.slice()); }
  function inb(r, c) { return r >= 0 && r < N && c >= 0 && c < N; }
  function other(color) { return color === BLACK ? WHITE : BLACK; }
  function colorName(color) { return color === BLACK ? '흑돌' : '백돌'; }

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
    place: () => tone(420, 0.08, 'triangle', 0.1),
    preview: () => tone(280, 0.05, 'sine', 0.06),
    win: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.13, i * 0.11)); },
    lose: () => { tone(300, 0.18, 'sine', 0.1); tone(220, 0.24, 'sine', 0.1, 0.14); }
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

  // ---------- 판정 ----------
  function collectLine(board, r, c, color, dr, dc) {
    const cells = [[r, c]];
    for (const sign of [1, -1]) {
      let i = 1;
      while (true) {
        const rr = r + dr * i * sign, cc = c + dc * i * sign;
        if (!inb(rr, cc) || board[rr][cc] !== color) break;
        cells.push([rr, cc]);
        i++;
      }
    }
    return cells;
  }
  function winningLine(board, r, c, color) {
    for (const [dr, dc] of DIRS) {
      const cells = collectLine(board, r, c, color, dr, dc);
      if (cells.length >= 5) return cells;
    }
    return null;
  }
  function isWin(board, r, c, color) { return !!winningLine(board, r, c, color); }
  function boardFull(board) {
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (board[r][c] === EMPTY) return false;
    return true;
  }
  function emptyCells(board) {
    const out = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (board[r][c] === EMPTY) out.push([r, c]);
    return out;
  }
  function hasNeighbor(board, r, c, dist) {
    for (let dr = -dist; dr <= dist; dr++) for (let dc = -dist; dc <= dist; dc++) {
      if (!dr && !dc) continue;
      const rr = r + dr, cc = c + dc;
      if (inb(rr, cc) && board[rr][cc] !== EMPTY) return true;
    }
    return false;
  }
  function candidates(board) {
    const all = emptyCells(board);
    if (all.length === N * N) return [[7, 7]];
    const near = all.filter(([r, c]) => hasNeighbor(board, r, c, 2));
    return near.length ? near : all;
  }

  // 한 방향 연속 돌 수와 열린 끝
  function rayInfo(board, r, c, color, dr, dc) {
    let count = 1, open = 0;
    for (const sign of [1, -1]) {
      let i = 1;
      while (inb(r + dr * i * sign, c + dc * i * sign) && board[r + dr * i * sign][c + dc * i * sign] === color) {
        count++; i++;
      }
      const rr = r + dr * i * sign, cc = c + dc * i * sign;
      if (inb(rr, cc) && board[rr][cc] === EMPTY) open++;
    }
    return { count, open };
  }
  function shapeScore(count, open) {
    if (count >= 5) return 1000000;
    if (count === 4 && open === 2) return 80000;
    if (count === 4 && open === 1) return 18000;
    if (count === 3 && open === 2) return 8000;
    if (count === 3 && open === 1) return 700;
    if (count === 2 && open === 2) return 280;
    if (count === 2 && open === 1) return 50;
    if (count === 1 && open === 2) return 12;
    return 0;
  }
  function pointScore(board, r, c, color) {
    let score = 0;
    const opp = other(color);
    for (const [dr, dc] of DIRS) {
      const mine = rayInfo(board, r, c, color, dr, dc);
      const theirs = rayInfo(board, r, c, opp, dr, dc);
      score += shapeScore(mine.count, mine.open);
      score += shapeScore(theirs.count, theirs.open) * 0.92;
    }
    score += Math.max(0, 10 - (Math.abs(r - 7) + Math.abs(c - 7)));
    return score;
  }
  function winningMoves(board, color) {
    const out = [];
    for (const [r, c] of candidates(board)) {
      board[r][c] = color;
      if (isWin(board, r, c, color)) out.push([r, c]);
      board[r][c] = EMPTY;
    }
    return out;
  }
  function threatMoves(board, color) {
    // 두면 바로 이기지는 않지만, 다음 수에 이길 자리가 생기는 수(4목·열린 3목 등)
    const out = [];
    for (const [r, c] of candidates(board)) {
      board[r][c] = color;
      if (!isWin(board, r, c, color) && winningMoves(board, color).length > 0) out.push([r, c]);
      board[r][c] = EMPTY;
    }
    return out;
  }
  function openFourMoves(board, color) {
    const out = [];
    for (const [r, c] of candidates(board)) {
      board[r][c] = color;
      if (!isWin(board, r, c, color) && winningMoves(board, color).length >= 2) out.push([r, c]);
      board[r][c] = EMPTY;
    }
    return out;
  }
  function bestByScore(board, color, cells) {
    let best = -Infinity, pick = cells[0];
    const bag = [];
    for (const [r, c] of cells) {
      board[r][c] = color;
      const s = pointScore(board, r, c, color);
      board[r][c] = EMPTY;
      if (s > best + 0.01) { best = s; bag.length = 0; bag.push([r, c]); pick = [r, c]; }
      else if (Math.abs(s - best) <= 0.01) bag.push([r, c]);
    }
    return bag[Math.floor(Math.random() * bag.length)] || pick;
  }
  function chooseAiMove(board, color) {
    const mineWin = winningMoves(board, color);
    if (mineWin.length) return mineWin[0];
    const opp = other(color);
    const oppWin = winningMoves(board, opp);
    if (oppWin.length) return oppWin.length === 1 ? oppWin[0] : bestByScore(board, color, oppWin);

    const myOpen4 = openFourMoves(board, color);
    if (myOpen4.length) return bestByScore(board, color, myOpen4);

    const oppOpen4 = openFourMoves(board, opp);
    if (oppOpen4.length) return bestByScore(board, color, oppOpen4);

    const myThreat = threatMoves(board, color);
    if (myThreat.length) return bestByScore(board, color, myThreat);

    const oppThreat = threatMoves(board, opp);
    if (oppThreat.length) return bestByScore(board, color, oppThreat);

    const cells = candidates(board);
    return bestByScore(board, color, cells);
  }

  // ---------- 그리기 ----------
  let dpr = 1, css = 320;
  function resize() {
    const stage = cv.parentElement.parentElement.getBoundingClientRect();
    const size = Math.max(160, Math.floor(Math.min(stage.width, stage.height) - 2));
    const board = cv.parentElement;
    board.style.width = size + 'px';
    board.style.height = size + 'px';
    css = size;
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    cv.width = Math.round(css * dpr);
    cv.height = Math.round(css * dpr);
    draw();
  }
  window.addEventListener('resize', resize);

  function geom() {
    const pad = css * 0.07;
    const gap = (css - pad * 2) / (N - 1);
    return { pad, gap, stone: gap * 0.42 };
  }
  function cellXY(r, c) {
    const g = geom();
    return { x: g.pad + c * g.gap, y: g.pad + r * g.gap };
  }
  function drawStone(x, y, rad, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    const grd = ctx.createRadialGradient(x - rad * 0.35, y - rad * 0.35, rad * 0.15, x, y, rad);
    if (color === BLACK) { grd.addColorStop(0, '#5a5a5a'); grd.addColorStop(1, '#141414'); }
    else { grd.addColorStop(0, '#ffffff'); grd.addColorStop(1, '#d9d3c7'); }
    ctx.fillStyle = grd;
    ctx.fill();
    ctx.lineWidth = Math.max(1, rad * 0.08);
    ctx.strokeStyle = color === BLACK ? '#000' : '#9a9388';
    ctx.stroke();
    ctx.restore();
  }
  function draw() {
    const g = geom();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, css, css);
    const wood = ctx.createLinearGradient(0, 0, css, css);
    wood.addColorStop(0, '#e2b56c'); wood.addColorStop(1, '#c9954c');
    ctx.fillStyle = wood; ctx.fillRect(0, 0, css, css);
    ctx.strokeStyle = '#5c3a18'; ctx.lineWidth = Math.max(1, css / 280);
    for (let i = 0; i < N; i++) {
      const p = g.pad + i * g.gap;
      ctx.beginPath(); ctx.moveTo(g.pad, p); ctx.lineTo(css - g.pad, p); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(p, g.pad); ctx.lineTo(p, css - g.pad); ctx.stroke();
    }
    ctx.fillStyle = '#5c3a18';
    for (const [r, c] of [[3, 3], [3, 11], [7, 7], [11, 3], [11, 11]]) {
      const p = cellXY(r, c);
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2.2, g.gap * 0.08), 0, Math.PI * 2); ctx.fill();
    }
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      if (!S.board[r][c]) continue;
      const p = cellXY(r, c);
      drawStone(p.x, p.y, g.stone, S.board[r][c]);
    }
    if (S.last) {
      const p = cellXY(S.last.r, S.last.c);
      ctx.fillStyle = S.board[S.last.r][S.last.c] === BLACK ? '#f3e6cf' : '#b3400a';
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(2.4, g.stone * 0.28), 0, Math.PI * 2);
      ctx.fill();
    }
    if (S.preview && S.mode === 'play' && !S.board[S.preview.r][S.preview.c]) {
      const p = cellXY(S.preview.r, S.preview.c);
      drawStone(p.x, p.y, g.stone, S.turn, 0.45);
      ctx.strokeStyle = '#2f6b57';
      ctx.lineWidth = Math.max(2, g.gap * 0.07);
      ctx.beginPath(); ctx.arc(p.x, p.y, g.stone + 3, 0, Math.PI * 2); ctx.stroke();
    }
    if (S.winLine && S.winLine.length) {
      ctx.strokeStyle = 'rgba(179,64,10,.85)';
      ctx.lineWidth = Math.max(3, g.gap * 0.12);
      ctx.lineCap = 'round';
      const sorted = S.winLine.slice().sort((p, q) => p[0] - q[0] || p[1] - q[1]);
      const s0 = cellXY(sorted[0][0], sorted[0][1]);
      const s1 = cellXY(sorted[sorted.length - 1][0], sorted[sorted.length - 1][1]);
      ctx.beginPath(); ctx.moveTo(s0.x, s0.y); ctx.lineTo(s1.x, s1.y); ctx.stroke();
    }
  }

  function pointToCell(clientX, clientY) {
    const rect = cv.getBoundingClientRect();
    const x = (clientX - rect.left) / rect.width * css;
    const y = (clientY - rect.top) / rect.height * css;
    const g = geom();
    const c = Math.round((x - g.pad) / g.gap);
    const r = Math.round((y - g.pad) / g.gap);
    if (!inb(r, c)) return null;
    const p = cellXY(r, c);
    if (Math.hypot(x - p.x, y - p.y) > g.gap * 0.62) return null;
    return { r, c };
  }

  // ---------- UI ----------
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(S.toastTimer);
    S.toastTimer = setTimeout(() => el.classList.remove('on'), 1400);
  }
  function humanTurn() {
    if (S.mode !== 'play' || S.thinking) return false;
    if (S.vsAI && S.turn === WHITE) return false;
    return true;
  }
  function updateHud() {
    $('hudMode').textContent = S.mode === 'menu' ? '모드 선택' : (S.vsAI ? '혼자 하기' : '2인 대결');
    if (S.mode === 'over') $('hudTurn').innerHTML = '끝 <b>' + (S.winner === 3 ? '무승부' : colorName(S.winner)) + '</b>';
    else if (S.thinking) $('hudTurn').innerHTML = '차례 <b>생각 중</b>';
    else if (S.mode === 'play') {
      const who = S.vsAI ? (S.turn === BLACK ? '나 · 흑' : '컴퓨터 · 백') : colorName(S.turn);
      $('hudTurn').innerHTML = '차례 <b>' + who + '</b>';
    } else $('hudTurn').innerHTML = '차례 <b>-</b>';
    $('hudCount').innerHTML = '둔 수 <b>' + S.history.length + '</b>';

    const canPlace = humanTurn() && S.preview && !S.board[S.preview.r][S.preview.c];
    $('placeBtn').disabled = !canPlace;
    $('undoBtn').disabled = !(S.mode === 'play' && S.history.length && !S.thinking);
    if (S.mode === 'menu') $('hint').textContent = '혼자 하기 또는 2인 대결을 골라 주세요.';
    else if (S.mode === 'over') $('hint').textContent = '다시 하기를 누르면 같은 모드로 새로 시작해요.';
    else if (S.thinking) $('hint').textContent = '컴퓨터가 둘 자리를 고르고 있어요.';
    else if (S.preview) $('hint').textContent = (S.preview.r + 1) + '줄 ' + (S.preview.c + 1) + '칸 미리보기 · 확인하거나 같은 자리를 다시 누르세요.';
    else if (humanTurn()) $('hint').textContent = '둘 자리를 한 번 눌러 미리 본 뒤, 여기에 두기를 누르세요.';
    else $('hint').textContent = '상대 차례예요.';
  }
  function showResult() {
    const title = $('resultTitle'), big = $('resultBig'), msg = $('resultMsg');
    if (S.winner === 3) {
      title.textContent = '무승부';
      big.textContent = '판이 가득 찼어요';
      msg.textContent = '흑돌과 백돌 모두 다섯을 잇지 못했어요.';
    } else if (S.vsAI) {
      const playerWon = S.winner === BLACK;
      title.textContent = playerWon ? '이겼어요!' : '아쉬워요';
      big.textContent = playerWon ? '흑돌 승리' : '백돌 승리';
      msg.textContent = playerWon ? '다섯 줄을 먼저 이었어요. 잘하셨어요!' : '컴퓨터가 다섯 줄을 먼저 이었어요. 다시 도전해 보세요.';
    } else {
      title.textContent = colorName(S.winner) + ' 승리';
      big.textContent = colorName(S.winner) + '이 이겼어요';
      msg.textContent = '가로·세로·대각선 중 한 줄로 다섯 개를 이었어요.';
    }
    $('resultScreen').hidden = false;
  }

  function startGame(vsAI) {
    S.mode = 'play';
    S.vsAI = !!vsAI;
    S.board = emptyBoard();
    S.turn = BLACK;
    S.history = [];
    S.preview = null;
    S.last = null;
    S.winLine = null;
    S.winner = 0;
    S.thinking = false;
    $('startScreen').hidden = true;
    $('resultScreen').hidden = true;
    updateHud();
    draw();
  }
  function showMenu() {
    S.mode = 'menu';
    S.thinking = false;
    S.preview = null;
    $('startScreen').hidden = false;
    $('resultScreen').hidden = true;
    updateHud();
    draw();
  }

  function finishIfNeeded(r, c, color) {
    const line = winningLine(S.board, r, c, color);
    if (line) {
      S.winLine = line;
      S.winner = color;
      S.mode = 'over';
      S.preview = null;
      S.thinking = false;
      if (!S.vsAI || color === BLACK) sfx.win(); else sfx.lose();
      updateHud(); draw(); showResult();
      return true;
    }
    if (boardFull(S.board)) {
      S.winner = 3;
      S.mode = 'over';
      S.preview = null;
      S.thinking = false;
      updateHud(); draw(); showResult();
      return true;
    }
    return false;
  }

  function placeAt(r, c) {
    if (S.mode !== 'play' || S.thinking) return false;
    if (!inb(r, c) || S.board[r][c] !== EMPTY) { toast('이미 돌이 있는 자리예요'); return false; }
    if (S.vsAI && S.turn === WHITE) return false;
    const color = S.turn;
    S.board[r][c] = color;
    S.history.push({ r, c, color });
    S.last = { r, c };
    S.preview = null;
    sfx.place();
    if (finishIfNeeded(r, c, color)) return true;
    S.turn = other(color);
    updateHud(); draw();
    if (S.vsAI && S.turn === WHITE && S.mode === 'play') scheduleAi();
    return true;
  }

  let aiTimer = 0;
  function scheduleAi() {
    S.thinking = true;
    updateHud();
    clearTimeout(aiTimer);
    aiTimer = setTimeout(() => {
      if (S.mode !== 'play' || S.turn !== WHITE) { S.thinking = false; updateHud(); return; }
      const move = chooseAiMove(S.board, WHITE);
      S.thinking = false;
      if (!move) return;
      const [r, c] = move;
      S.board[r][c] = WHITE;
      S.history.push({ r, c, color: WHITE });
      S.last = { r, c };
      sfx.place();
      if (finishIfNeeded(r, c, WHITE)) return;
      S.turn = BLACK;
      updateHud(); draw();
    }, 420);
  }

  function undo() {
    if (S.mode !== 'play' || S.thinking || !S.history.length) return;
    const steps = (S.vsAI && S.history.length >= 2 && S.history[S.history.length - 1].color === WHITE) ? 2 : 1;
    for (let i = 0; i < steps && S.history.length; i++) {
      const m = S.history.pop();
      S.board[m.r][m.c] = EMPTY;
    }
    const last = S.history[S.history.length - 1];
    S.last = last ? { r: last.r, c: last.c } : null;
    S.turn = last ? other(last.color) : BLACK;
    S.preview = null;
    S.winLine = null;
    S.winner = 0;
    updateHud(); draw();
  }

  // ---------- 입력: 미리보기 후 확인 ----------
  let ptr = null;
  cv.addEventListener('pointerdown', e => {
    if (!humanTurn()) return;
    cv.setPointerCapture(e.pointerId);
    ptr = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  cv.addEventListener('pointerup', e => {
    if (!ptr || ptr.id !== e.pointerId) return;
    const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y;
    ptr = null;
    if (!humanTurn()) return;
    if (Math.hypot(dx, dy) > 16) return;
    const cell = pointToCell(e.clientX, e.clientY);
    if (!cell) return;
    if (S.board[cell.r][cell.c] !== EMPTY) { toast('이미 돌이 있는 자리예요'); return; }
    if (S.preview && S.preview.r === cell.r && S.preview.c === cell.c) {
      placeAt(cell.r, cell.c);
      return;
    }
    S.preview = cell;
    sfx.preview();
    updateHud(); draw();
  });
  cv.addEventListener('pointercancel', () => { ptr = null; });

  $('placeBtn').addEventListener('click', () => {
    if (!humanTurn() || !S.preview) return;
    placeAt(S.preview.r, S.preview.c);
  });
  $('undoBtn').addEventListener('click', undo);
  $('restartBtn').addEventListener('click', () => {
    if (S.mode === 'menu') return;
    startGame(S.vsAI);
  });
  $('soloBtn').addEventListener('click', () => startGame(true));
  $('duoBtn').addEventListener('click', () => startGame(false));
  $('againBtn').addEventListener('click', () => startGame(S.vsAI));
  $('modeBtn').addEventListener('click', showMenu);

  window.addEventListener('keydown', e => {
    if (S.mode !== 'play' || !humanTurn()) return;
    if (!S.preview) S.preview = { r: 7, c: 7 };
    if (e.key === 'ArrowUp') S.preview.r = Math.max(0, S.preview.r - 1);
    else if (e.key === 'ArrowDown') S.preview.r = Math.min(N - 1, S.preview.r + 1);
    else if (e.key === 'ArrowLeft') S.preview.c = Math.max(0, S.preview.c - 1);
    else if (e.key === 'ArrowRight') S.preview.c = Math.min(N - 1, S.preview.c + 1);
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (S.preview) placeAt(S.preview.r, S.preview.c); return; }
    else return;
    e.preventDefault();
    updateHud(); draw();
  });

  resize();
  updateHud();
  draw();

  if (/[?&]test=1/.test(location.search)) {
    window.__omok = {
      state: () => ({
        mode: S.mode, vsAI: S.vsAI, turn: S.turn, winner: S.winner, thinking: S.thinking,
        preview: S.preview, last: S.last, history: S.history.slice(), winLine: S.winLine,
        board: cloneBoard(S.board)
      }),
      start: vsAI => startGame(vsAI !== false),
      preview: (r, c) => { S.preview = { r, c }; updateHud(); draw(); },
      place: (r, c) => placeAt(r, c),
      undo,
      chooseAiMove: (color) => chooseAiMove(cloneBoard(S.board), color || S.turn),
      forcePlace: (r, c, color) => { S.board[r][c] = color; draw(); }
    };
  }
})();
