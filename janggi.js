// 장기 놀이 (문창가이드)
// - 9×10 장기판, 초(楚) 선공. 상차림 4종, 궁성 대각선 포함 공식 행마.
// - 장군·자살수 금지·외통수, 한 수 쉼, 빅장 안내.
// - 혼자 하기(입문/보통)와 2인 대결. 모바일은 말 선택 후 갈 칸을 눌러 착수.
(function (root) {
  'use strict';

  const ROWS = 10, COLS = 9;
  const CHO = 1, HAN = 2;
  const MUTE_KEY = 'munchang_janggi_muted';
  const VALUE = { K: 0, R: 13, C: 7, H: 5, E: 3, A: 3, P: 2 };
  const LABEL = {
    1: { K: '楚', R: '車', C: '包', H: '馬', E: '象', A: '士', P: '卒' },
    2: { K: '漢', R: '車', C: '包', H: '馬', E: '象', A: '士', P: '兵' }
  };
  const NAME = {
    1: { K: '초', R: '차', C: '포', H: '마', E: '상', A: '사', P: '졸' },
    2: { K: '한', R: '차', C: '포', H: '마', E: '상', A: '사', P: '병' }
  };
  const FORMATIONS = {
    masang: { id: 'masang', name: '마상마상', nick: '오른상', files: ['R', 'H', 'E', 'A', null, 'A', 'E', 'H', 'R'] },
    sangma: { id: 'sangma', name: '상마상마', nick: '왼상', files: ['R', 'E', 'H', 'A', null, 'A', 'H', 'E', 'R'] },
    masangsangma: { id: 'masangsangma', name: '마상상마', nick: '안상', files: ['R', 'H', 'E', 'A', null, 'A', 'H', 'E', 'R'] },
    sangmamasang: { id: 'sangmamasang', name: '상마마상', nick: '바깥상', files: ['R', 'E', 'H', 'A', null, 'A', 'E', 'H', 'R'] }
  };
  const FORM_ORDER = ['masang', 'sangma', 'masangsangma', 'sangmamasang'];

  function emptyBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }
  function cloneBoard(b) {
    return b.map(row => row.map(p => p ? { side: p.side, type: p.type } : null));
  }
  function inb(r, c) { return r >= 0 && r < ROWS && c >= 0 && c < COLS; }
  function other(side) { return side === CHO ? HAN : CHO; }
  function sideName(side) { return side === CHO ? '초' : '한'; }
  function palaceOf(side) { return side === HAN ? { r0: 0, r1: 2 } : { r0: 7, r1: 9 }; }
  function inPalace(r, c, side) {
    const p = palaceOf(side);
    return r >= p.r0 && r <= p.r1 && c >= 3 && c <= 5;
  }
  function inAnyPalace(r, c) { return inPalace(r, c, HAN) || inPalace(r, c, CHO); }
  function palaceCenter(side) { return side === HAN ? { r: 1, c: 4 } : { r: 8, c: 4 }; }

  function palaceLinks(r, c) {
    const links = [];
    if (!inAnyPalace(r, c)) return links;
    const pal = inPalace(r, c, HAN) ? palaceOf(HAN) : palaceOf(CHO);
    const cand = [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]];
    const center = (pal.r0 + pal.r1) / 2;
    const onDiag = (r === pal.r0 || r === pal.r1 || r === center) && (c === 3 || c === 5 || c === 4)
      && !((r === pal.r0 || r === pal.r1) && c === 4) && !(r === center && (c === 3 || c === 5));
    if (onDiag || (r === center && c === 4) || ((r === pal.r0 || r === pal.r1) && (c === 3 || c === 5))) {
      cand.push([r - 1, c - 1], [r - 1, c + 1], [r + 1, c - 1], [r + 1, c + 1]);
    }
    for (const [rr, cc] of cand) {
      if (rr >= pal.r0 && rr <= pal.r1 && cc >= 3 && cc <= 5) links.push([rr, cc]);
    }
    return links;
  }

  function findKing(board, side) {
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const p = board[r][c];
      if (p && p.side === side && p.type === 'K') return { r, c };
    }
    return null;
  }

  function setupBoard(choForm, hanForm) {
    const board = emptyBoard();
    const put = (r, c, side, type) => { board[r][c] = { side, type }; };
    const cho = FORMATIONS[choForm] || FORMATIONS.masang;
    const han = FORMATIONS[hanForm] || FORMATIONS.masang;
    for (let c = 0; c < COLS; c++) {
      if (han.files[c]) put(0, c, HAN, han.files[c]);
      if (cho.files[c]) put(9, c, CHO, cho.files[c]);
    }
    put(1, 4, HAN, 'K');
    put(8, 4, CHO, 'K');
    put(2, 1, HAN, 'C'); put(2, 7, HAN, 'C');
    put(7, 1, CHO, 'C'); put(7, 7, CHO, 'C');
    for (const c of [0, 2, 4, 6, 8]) {
      put(3, c, HAN, 'P');
      put(6, c, CHO, 'P');
    }
    return board;
  }

  function addStep(list, board, side, r, c) {
    if (!inb(r, c)) return;
    const t = board[r][c];
    if (!t) list.push({ r, c, cap: false });
    else if (t.side !== side) list.push({ r, c, cap: true });
  }

  function rayMoves(board, r, c, side, dirs, palaceDiag) {
    const out = [];
    for (const [dr, dc] of dirs) {
      let rr = r + dr, cc = c + dc;
      while (inb(rr, cc)) {
        const t = board[rr][cc];
        if (!t) out.push({ r: rr, c: cc, cap: false });
        else {
          if (t.side !== side) out.push({ r: rr, c: cc, cap: true });
          break;
        }
        rr += dr; cc += dc;
      }
    }
    if (palaceDiag && inAnyPalace(r, c)) {
      const pal = inPalace(r, c, HAN) ? palaceOf(HAN) : palaceOf(CHO);
      const centerR = (pal.r0 + pal.r1) / 2;
      const onCorner = (r === pal.r0 || r === pal.r1) && (c === 3 || c === 5);
      const onCenter = r === centerR && c === 4;
      if (onCorner || onCenter) {
        for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
          let rr = r + dr, cc = c + dc;
          while (rr >= pal.r0 && rr <= pal.r1 && cc >= 3 && cc <= 5) {
            const t = board[rr][cc];
            if (!t) out.push({ r: rr, c: cc, cap: false });
            else {
              if (t.side !== side) out.push({ r: rr, c: cc, cap: true });
              break;
            }
            rr += dr; cc += dc;
          }
        }
      }
    }
    return out;
  }

  function cannonMoves(board, r, c, side) {
    const out = [];
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (const [dr, dc] of dirs) scanCannon(board, r, c, side, dr, dc, out, false);
    if (inAnyPalace(r, c)) {
      const pal = inPalace(r, c, HAN) ? palaceOf(HAN) : palaceOf(CHO);
      const centerR = (pal.r0 + pal.r1) / 2;
      const onCorner = (r === pal.r0 || r === pal.r1) && (c === 3 || c === 5);
      const onCenter = r === centerR && c === 4;
      if (onCorner || onCenter) {
        for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
          scanCannon(board, r, c, side, dr, dc, out, pal);
        }
      }
    }
    return out;
  }

  function scanCannon(board, r, c, side, dr, dc, out, pal) {
    let rr = r + dr, cc = c + dc, jumped = false;
    while (inb(rr, cc)) {
      if (pal && (rr < pal.r0 || rr > pal.r1 || cc < 3 || cc > 5)) break;
      const t = board[rr][cc];
      if (!jumped) {
        if (t) {
          if (t.type === 'C') return;
          jumped = true;
        }
      } else if (!t) {
        out.push({ r: rr, c: cc, cap: false });
      } else {
        if (t.side !== side && t.type !== 'C') out.push({ r: rr, c: cc, cap: true });
        return;
      }
      rr += dr; cc += dc;
    }
  }

  function horseMoves(board, r, c, side) {
    const out = [];
    const steps = [
      [-1, 0, -2, -1], [-1, 0, -2, 1],
      [1, 0, 2, -1], [1, 0, 2, 1],
      [0, -1, -1, -2], [0, -1, 1, -2],
      [0, 1, -1, 2], [0, 1, 1, 2]
    ];
    for (const [br, bc, dr, dc] of steps) {
      const mr = r + br, mc = c + bc, tr = r + dr, tc = c + dc;
      if (!inb(mr, mc) || board[mr][mc] || !inb(tr, tc)) continue;
      addStep(out, board, side, tr, tc);
    }
    return out;
  }

  function elephantMoves(board, r, c, side) {
    const out = [];
    const steps = [
      [-1, 0, -2, -1, -3, -2], [-1, 0, -2, 1, -3, 2],
      [1, 0, 2, -1, 3, -2], [1, 0, 2, 1, 3, 2],
      [0, -1, -1, -2, -2, -3], [0, -1, 1, -2, 2, -3],
      [0, 1, -1, 2, -2, 3], [0, 1, 1, 2, 2, 3]
    ];
    for (const [a, b, d, e, f, g] of steps) {
      const r1 = r + a, c1 = c + b, r2 = r + d, c2 = c + e, tr = r + f, tc = c + g;
      if (!inb(r1, c1) || board[r1][c1]) continue;
      if (!inb(r2, c2) || board[r2][c2]) continue;
      if (!inb(tr, tc)) continue;
      addStep(out, board, side, tr, tc);
    }
    return out;
  }

  function guardMoves(board, r, c, side) {
    const out = [];
    for (const [nr, nc] of palaceLinks(r, c)) addStep(out, board, side, nr, nc);
    return out;
  }

  function soldierMoves(board, r, c, side) {
    const out = [];
    const fwd = side === CHO ? -1 : 1;
    addStep(out, board, side, r + fwd, c);
    addStep(out, board, side, r, c - 1);
    addStep(out, board, side, r, c + 1);
    const enemy = other(side);
    if (inPalace(r, c, enemy)) {
      for (const [nr, nc] of palaceLinks(r, c)) {
        if ((side === CHO && nr < r) || (side === HAN && nr > r)) addStep(out, board, side, nr, nc);
      }
    }
    return out;
  }

  function pseudoMoves(board, r, c) {
    const p = board[r][c];
    if (!p) return [];
    if (p.type === 'R') return rayMoves(board, r, c, p.side, [[-1, 0], [1, 0], [0, -1], [0, 1]], true);
    if (p.type === 'C') return cannonMoves(board, r, c, p.side);
    if (p.type === 'H') return horseMoves(board, r, c, p.side);
    if (p.type === 'E') return elephantMoves(board, r, c, p.side);
    if (p.type === 'A' || p.type === 'K') return guardMoves(board, r, c, p.side);
    if (p.type === 'P') return soldierMoves(board, r, c, p.side);
    return [];
  }

  function applyMove(board, move) {
    const next = cloneBoard(board);
    if (move.pass) return next;
    const piece = next[move.fr][move.fc];
    next[move.tr][move.tc] = piece;
    next[move.fr][move.fc] = null;
    return next;
  }

  function isAttacked(board, r, c, bySide) {
    for (let i = 0; i < ROWS; i++) for (let j = 0; j < COLS; j++) {
      const p = board[i][j];
      if (!p || p.side !== bySide) continue;
      const moves = pseudoMoves(board, i, j);
      if (moves.some(m => m.r === r && m.c === c && m.cap)) return true;
    }
    return false;
  }

  function inCheck(board, side) {
    const k = findKing(board, side);
    if (!k) return true;
    return isAttacked(board, k.r, k.c, other(side));
  }

  function legalMovesFrom(board, r, c) {
    const p = board[r][c];
    if (!p) return [];
    return pseudoMoves(board, r, c).filter(m => {
      const next = applyMove(board, { fr: r, fc: c, tr: m.r, tc: m.c });
      return !inCheck(next, p.side);
    }).map(m => ({ fr: r, fc: c, tr: m.r, tc: m.c, cap: m.cap, pass: false }));
  }

  function allLegalMoves(board, side) {
    const out = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const p = board[r][c];
      if (p && p.side === side) out.push(...legalMovesFrom(board, r, c));
    }
    if (!inCheck(board, side)) out.push({ pass: true, fr: -1, fc: -1, tr: -1, tc: -1, cap: false });
    return out;
  }

  function pieceMovesOnly(board, side) {
    return allLegalMoves(board, side).filter(m => !m.pass);
  }

  function isCheckmate(board, side) {
    return inCheck(board, side) && pieceMovesOnly(board, side).length === 0;
  }

  function isBikjang(board) {
    const a = findKing(board, CHO), b = findKing(board, HAN);
    if (!a || !b || a.c !== b.c) return false;
    const r0 = Math.min(a.r, b.r), r1 = Math.max(a.r, b.r);
    for (let r = r0 + 1; r < r1; r++) if (board[r][a.c]) return false;
    return true;
  }

  function materialScore(board, side) {
    let s = 0;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const p = board[r][c];
      if (p && p.side === side) s += VALUE[p.type];
    }
    return side === HAN ? s + 1.5 : s;
  }

  function capturedBy(board, side) {
    const start = { R: 2, C: 2, H: 2, E: 2, A: 2, P: 5 };
    const left = { R: 0, C: 0, H: 0, E: 0, A: 0, P: 0 };
    const opp = other(side);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const p = board[r][c];
      if (p && p.side === opp && left[p.type] != null) left[p.type]++;
    }
    const out = [];
    for (const t of ['R', 'C', 'H', 'E', 'A', 'P']) {
      for (let i = 0; i < start[t] - left[t]; i++) out.push(t);
    }
    return out;
  }

  const Rules = {
    ROWS, COLS, CHO, HAN, VALUE, LABEL, NAME, FORMATIONS, FORM_ORDER,
    emptyBoard, cloneBoard, setupBoard, inb, other, sideName,
    inPalace, palaceLinks, findKing, pseudoMoves, legalMovesFrom, allLegalMoves,
    pieceMovesOnly, applyMove, inCheck, isCheckmate, isBikjang, materialScore, capturedBy
  };

  if (typeof document === 'undefined' || !document.getElementById('cv')) {
    if (typeof module !== 'undefined' && module.exports) module.exports = Rules;
    root.JanggiRules = Rules;
    return;
  }

  const $ = id => document.getElementById(id);
  const cv = $('cv'), ctx = cv.getContext('2d');

  const S = {
    mode: 'menu',
    vsAI: true,
    level: 'easy',
    board: setupBoard('masang', 'masang'),
    turn: CHO,
    choForm: 'masang',
    hanForm: 'masang',
    setupStep: '',
    selected: null,
    legal: [],
    history: [],
    last: null,
    winner: 0,
    draw: false,
    thinking: false,
    toastTimer: 0
  };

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
    pick: () => tone(300, 0.05, 'sine', 0.06),
    place: () => tone(420, 0.08, 'triangle', 0.1),
    capture: () => tone(220, 0.12, 'triangle', 0.12),
    check: () => { tone(520, 0.1, 'square', 0.08); tone(390, 0.12, 'square', 0.08, 0.1); },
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

  function evaluate(board, side) {
    if (isCheckmate(board, side)) return -99999;
    if (isCheckmate(board, other(side))) return 99999;
    let score = 0;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const p = board[r][c];
      if (!p) continue;
      let v = VALUE[p.type] * 10;
      if (p.type === 'P') v += p.side === CHO ? (6 - r) : (r - 3);
      if (p.type === 'R' || p.type === 'C' || p.type === 'H') v += 2;
      score += p.side === side ? v : -v;
    }
    if (inCheck(board, other(side))) score += 18;
    if (inCheck(board, side)) score -= 22;
    return score;
  }

  function orderMoves(board, moves) {
    return moves.slice().sort((a, b) => moveScore(board, b) - moveScore(board, a));
  }
  function moveScore(board, m) {
    if (m.pass) return -5;
    let s = 0;
    const target = board[m.tr][m.tc];
    if (target) s += VALUE[target.type] * 12;
    const next = applyMove(board, m);
    if (inCheck(next, other(board[m.fr][m.fc].side))) s += 8;
    return s;
  }

  function search(board, side, depth, alpha, beta, me) {
    if (depth === 0) return evaluate(board, me);
    const moves = orderMoves(board, allLegalMoves(board, side));
    if (!moves.length) return evaluate(board, me);
    if (side === me) {
      let best = -Infinity;
      for (const m of moves) {
        const val = search(applyMove(board, m), other(side), depth - 1, alpha, beta, me);
        if (val > best) best = val;
        if (val > alpha) alpha = val;
        if (beta <= alpha) break;
      }
      return best;
    }
    let best = Infinity;
    for (const m of moves) {
      const val = search(applyMove(board, m), other(side), depth - 1, alpha, beta, me);
      if (val < best) best = val;
      if (val < beta) beta = val;
      if (beta <= alpha) break;
    }
    return best;
  }

  function chooseAiMove(board, side, level) {
    const moves = allLegalMoves(board, side);
    if (!moves.length) return { pass: true };
    const mate = moves.find(m => !m.pass && isCheckmate(applyMove(board, m), other(side)));
    if (mate) return mate;
    if (level === 'easy') {
      const caps = moves.filter(m => m.cap);
      if (caps.length && Math.random() < 0.7) return caps[Math.floor(Math.random() * caps.length)];
      const pool = moves.filter(m => !m.pass);
      const bag = pool.length ? pool : moves;
      return bag[Math.floor(Math.random() * bag.length)];
    }
    const ordered = orderMoves(board, moves.filter(m => !m.pass || moves.length === 1));
    let best = -Infinity, pick = ordered[0];
    const bag = [];
    const depth = 2;
    for (const m of ordered) {
      const val = search(applyMove(board, m), other(side), depth - 1, -Infinity, Infinity, side);
      if (val > best + 0.01) { best = val; bag.length = 0; bag.push(m); pick = m; }
      else if (Math.abs(val - best) <= 0.01) bag.push(m);
    }
    return bag[Math.floor(Math.random() * bag.length)] || pick;
  }

  let dpr = 1, cssW = 320, cssH = 360;
  function resize() {
    const stage = cv.parentElement.parentElement.getBoundingClientRect();
    const maxW = Math.max(180, Math.floor(stage.width - 2));
    const maxH = Math.max(200, Math.floor(stage.height - 2));
    let w = maxW;
    let h = Math.round(w * 10 / 9);
    if (h > maxH) { h = maxH; w = Math.round(h * 9 / 10); }
    const board = cv.parentElement;
    board.style.width = w + 'px';
    board.style.height = h + 'px';
    cssW = w; cssH = h;
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    cv.width = Math.round(cssW * dpr);
    cv.height = Math.round(cssH * dpr);
    draw();
  }
  window.addEventListener('resize', resize);

  function geom() {
    const padX = cssW * 0.08, padY = cssH * 0.07;
    const gapX = (cssW - padX * 2) / (COLS - 1);
    const gapY = (cssH - padY * 2) / (ROWS - 1);
    const gap = Math.min(gapX, gapY);
    const ox = (cssW - gap * (COLS - 1)) / 2;
    const oy = (cssH - gap * (ROWS - 1)) / 2;
    return { ox, oy, gap, rad: gap * 0.42 };
  }
  function cellXY(r, c) {
    const g = geom();
    return { x: g.ox + c * g.gap, y: g.oy + r * g.gap };
  }

  function octagon(x, y, rad) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 8 + i * Math.PI / 4;
      const px = x + rad * Math.cos(a), py = y + rad * Math.sin(a);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawPiece(x, y, rad, piece, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    octagon(x, y, rad);
    ctx.fillStyle = '#fff6e8';
    ctx.fill();
    ctx.lineWidth = Math.max(1.6, rad * 0.12);
    ctx.strokeStyle = piece.side === HAN ? '#b42318' : '#1d5f8a';
    ctx.stroke();
    ctx.fillStyle = ctx.strokeStyle;
    ctx.font = '800 ' + Math.round(rad * (piece.type === 'K' ? 1.05 : 0.92)) + 'px "Noto Serif KR", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(LABEL[piece.side][piece.type], x, y + rad * 0.04);
    ctx.restore();
  }

  function drawPalace(pal) {
    const a = cellXY(pal.r0, 3), b = cellXY(pal.r1, 5);
    ctx.strokeStyle = '#5c3a18';
    ctx.lineWidth = Math.max(1.2, cssW / 260);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    const c = cellXY(pal.r0, 5), d = cellXY(pal.r1, 3);
    ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.stroke();
  }

  function draw() {
    const g = geom();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    const wood = ctx.createLinearGradient(0, 0, cssW, cssH);
    wood.addColorStop(0, '#e2b56c'); wood.addColorStop(1, '#c9954c');
    ctx.fillStyle = wood; ctx.fillRect(0, 0, cssW, cssH);
    ctx.strokeStyle = '#5c3a18';
    ctx.lineWidth = Math.max(1.1, cssW / 280);
    for (let r = 0; r < ROWS; r++) {
      const y = g.oy + r * g.gap;
      ctx.beginPath(); ctx.moveTo(g.ox, y); ctx.lineTo(g.ox + (COLS - 1) * g.gap, y); ctx.stroke();
    }
    for (let c = 0; c < COLS; c++) {
      const x = g.ox + c * g.gap;
      ctx.beginPath(); ctx.moveTo(x, g.oy); ctx.lineTo(x, g.oy + (ROWS - 1) * g.gap); ctx.stroke();
    }
    drawPalace(palaceOf(HAN));
    drawPalace(palaceOf(CHO));

    if (S.last && !S.last.pass) {
      const a = cellXY(S.last.fr, S.last.fc), b = cellXY(S.last.tr, S.last.tc);
      ctx.fillStyle = 'rgba(47,107,87,.22)';
      ctx.beginPath(); ctx.arc(a.x, a.y, g.rad * 0.7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(b.x, b.y, g.rad * 0.7, 0, Math.PI * 2); ctx.fill();
    }

    if (S.selected) {
      const p = cellXY(S.selected.r, S.selected.c);
      ctx.strokeStyle = '#2f6b57';
      ctx.lineWidth = Math.max(2.4, g.gap * 0.08);
      octagon(p.x, p.y, g.rad + 3);
      ctx.stroke();
      for (const m of S.legal) {
        const q = cellXY(m.tr, m.tc);
        if (m.cap) {
          ctx.strokeStyle = 'rgba(180,35,24,.9)';
          ctx.lineWidth = Math.max(2.2, g.gap * 0.07);
          ctx.beginPath(); ctx.arc(q.x, q.y, g.rad + 2, 0, Math.PI * 2); ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(47,107,87,.55)';
          ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(4, g.gap * 0.13), 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const p = S.board[r][c];
      if (!p) continue;
      const xy = cellXY(r, c);
      const rad = p.type === 'K' ? g.rad * 1.08 : g.rad;
      drawPiece(xy.x, xy.y, rad, p);
    }

    const checked = S.mode === 'play' && inCheck(S.board, S.turn);
    if (checked) {
      const k = findKing(S.board, S.turn);
      if (k) {
        const xy = cellXY(k.r, k.c);
        ctx.strokeStyle = '#b42318';
        ctx.lineWidth = Math.max(2.5, g.gap * 0.08);
        ctx.beginPath(); ctx.arc(xy.x, xy.y, g.rad + 5, 0, Math.PI * 2); ctx.stroke();
      }
    }
  }

  function pointToCell(clientX, clientY) {
    const rect = cv.getBoundingClientRect();
    const x = (clientX - rect.left) / rect.width * cssW;
    const y = (clientY - rect.top) / rect.height * cssH;
    const g = geom();
    const c = Math.round((x - g.ox) / g.gap);
    const r = Math.round((y - g.oy) / g.gap);
    if (!inb(r, c)) return null;
    const p = cellXY(r, c);
    if (Math.hypot(x - p.x, y - p.y) > g.gap * 0.55) return null;
    return { r, c };
  }

  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(S.toastTimer);
    S.toastTimer = setTimeout(() => el.classList.remove('on'), 1400);
  }

  function humanTurn() {
    if (S.mode !== 'play' || S.thinking) return false;
    if (S.vsAI && S.turn === HAN) return false;
    return true;
  }

  function chips(list, side) {
    if (!list.length) return '<span class="jg-empty">잡은 기물 없음</span>';
    return list.map(t => '<span class="jg-chip ' + (side === HAN ? 'han' : 'cho') + '">' + LABEL[side][t] + '</span>').join('');
  }

  function updateHud() {
    $('hudHan').innerHTML = '한 <b>' + materialScore(S.board, HAN) + '</b>';
    $('hudCho').innerHTML = '초 <b>' + materialScore(S.board, CHO) + '</b>';
    if (S.mode === 'over') $('hudTurn').innerHTML = '끝 <b>' + (S.draw ? '빅장' : sideName(S.winner)) + '</b>';
    else if (S.thinking) $('hudTurn').innerHTML = '차례 <b>생각 중</b>';
    else if (S.mode === 'play') {
      const who = S.vsAI ? (S.turn === CHO ? '나 · 초' : '컴퓨터 · 한') : (sideName(S.turn) + (S.turn === CHO ? ' · 楚' : ' · 漢'));
      $('hudTurn').innerHTML = '차례 <b>' + who + '</b>';
    } else $('hudTurn').innerHTML = '차례 <b>-</b>';

    $('capHan').innerHTML = '<span>한 잡음 </span>' + chips(capturedBy(S.board, HAN), CHO);
    $('capCho').innerHTML = '<span>초 잡음 </span>' + chips(capturedBy(S.board, CHO), HAN);

    const check = S.mode === 'play' && inCheck(S.board, S.turn);
    const bik = S.mode === 'play' && isBikjang(S.board);
    $('checkBanner').hidden = !check;
    $('bikjangBanner').hidden = !bik;
    $('passBtn').disabled = !(humanTurn() && !check);
    $('undoBtn').disabled = !(S.mode === 'play' && S.history.length && !S.thinking);
    $('bikjangBtn').hidden = !(S.mode === 'play' && bik && humanTurn());
    $('restartBtn').disabled = S.mode === 'menu';

    if (S.mode === 'menu') $('hint').textContent = '혼자 하기 또는 2인 대결을 골라 주세요.';
    else if (S.mode === 'setup') $('hint').textContent = '상차림을 고르면 대국이 시작돼요.';
    else if (S.mode === 'over') $('hint').textContent = '새 대국을 누르면 같은 모드로 다시 시작해요.';
    else if (S.thinking) $('hint').textContent = '컴퓨터가 다음 수를 고르고 있어요.';
    else if (check) $('hint').textContent = '장군입니다. 궁을 지키거나 멍군하세요.';
    else if (bik) $('hint').textContent = '빅장입니다. 계속 두거나 빅장 선언으로 비길 수 있어요.';
    else if (S.selected) {
      const piece = S.board[S.selected.r][S.selected.c];
      const who = piece ? NAME[piece.side][piece.type] : '말';
      $('hint').textContent = who + ' · 초록 점이나 빨간 테두리 칸을 눌러 두세요.';
    }
    else if (humanTurn()) $('hint').textContent = '내 말을 누른 뒤 갈 칸을 누르세요. 급하지 않으면 한 수 쉼도 됩니다.';
    else $('hint').textContent = '상대 차례예요.';
  }

  function showResult() {
    const title = $('resultTitle'), big = $('resultBig'), msg = $('resultMsg');
    if (S.draw) {
      title.textContent = '빅장';
      big.textContent = '비겼어요';
      msg.textContent = '궁과 궁이 마주 본 빅장을 선언해 대국을 마쳤어요.';
    } else if (S.vsAI) {
      const playerWon = S.winner === CHO;
      title.textContent = playerWon ? '이겼어요!' : '아쉬워요';
      big.textContent = playerWon ? '초 승리' : '한 승리';
      msg.textContent = playerWon ? '외통수로 상대 궁을 몰아넣었어요. 잘하셨어요!' : '컴퓨터가 외통수를 두었어요. 다시 도전해 보세요.';
    } else {
      title.textContent = sideName(S.winner) + ' 승리';
      big.textContent = (S.winner === CHO ? '초(楚)' : '한(漢)') + '이 이겼어요';
      msg.textContent = '상대 궁이 장군을 피할 수 없는 외통수예요.';
    }
    $('resultScreen').hidden = false;
  }

  function beginSetup(vsAI, level) {
    S.vsAI = !!vsAI;
    S.level = level || 'easy';
    S.mode = 'setup';
    S.board = setupBoard('masang', 'masang');
    S.history = [];
    S.selected = null;
    S.legal = [];
    S.last = null;
    S.winner = 0;
    S.draw = false;
    S.thinking = false;
    $('startScreen').hidden = true;
    $('resultScreen').hidden = true;
    if (S.vsAI) {
      S.hanForm = FORM_ORDER[Math.floor(Math.random() * FORM_ORDER.length)];
      S.board = setupBoard('masang', S.hanForm);
      showSetup('cho');
      toast('컴퓨터(한)는 ' + FORMATIONS[S.hanForm].name + ' 차림이에요');
    } else {
      showSetup('han');
    }
    updateHud(); draw();
  }

  function showSetup(step) {
    S.setupStep = step;
    S.mode = 'setup';
    $('setupScreen').hidden = false;
    $('setupTitle').textContent = step === 'han' ? '한(漢) 상차림' : '초(楚) 상차림';
    $('setupHint').textContent = step === 'han'
      ? '후수인 한이 먼저 마·상 자리를 고릅니다.'
      : '선수인 초가 마·상 자리를 고릅니다.';
    const box = $('setupBtns');
    box.innerHTML = FORM_ORDER.map(id => {
      const f = FORMATIONS[id];
      return '<button type="button" class="jg-btn" data-form="' + id + '"><b>' + f.name + '</b><small>' + f.nick + ' 차림</small></button>';
    }).join('');
    box.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', () => pickFormation(btn.getAttribute('data-form')));
    });
  }

  function pickFormation(id) {
    if (S.setupStep === 'han') {
      S.hanForm = id;
      S.board = setupBoard(S.choForm, S.hanForm);
      showSetup('cho');
      updateHud(); draw();
      return;
    }
    S.choForm = id;
    startGame();
  }

  function startGame() {
    S.mode = 'play';
    S.board = setupBoard(S.choForm, S.hanForm);
    S.turn = CHO;
    S.history = [];
    S.selected = null;
    S.legal = [];
    S.last = null;
    S.winner = 0;
    S.draw = false;
    S.thinking = false;
    $('setupScreen').hidden = true;
    $('startScreen').hidden = true;
    $('resultScreen').hidden = true;
    updateHud(); draw();
  }

  function showMenu() {
    S.mode = 'menu';
    S.thinking = false;
    S.selected = null;
    S.legal = [];
    $('startScreen').hidden = false;
    $('setupScreen').hidden = true;
    $('resultScreen').hidden = true;
    updateHud(); draw();
  }

  function finishIfNeeded() {
    if (isCheckmate(S.board, S.turn)) {
      S.winner = other(S.turn);
      S.mode = 'over';
      S.selected = null;
      S.legal = [];
      S.thinking = false;
      if (!S.vsAI || S.winner === CHO) sfx.win(); else sfx.lose();
      updateHud(); draw(); showResult();
      return true;
    }
    return false;
  }

  function playMove(move) {
    if (S.mode !== 'play' || S.thinking) return false;
    if (S.vsAI && S.turn === HAN) return false;
    return commitMove(move);
  }

  function commitMove(move) {
    const legal = allLegalMoves(S.board, S.turn);
    const ok = legal.find(m => !!m.pass === !!move.pass && (m.pass || (m.fr === move.fr && m.fc === move.fc && m.tr === move.tr && m.tc === move.tc)));
    if (!ok) {
      if (move.pass && inCheck(S.board, S.turn)) toast('장군일 때는 한 수 쉴 수 없어요');
      else toast('그곳으로는 둘 수 없어요');
      return false;
    }
    const captured = ok.pass ? null : S.board[ok.tr][ok.tc];
    const snapshot = {
      board: cloneBoard(S.board),
      turn: S.turn,
      last: S.last,
      captured
    };
    S.board = applyMove(S.board, ok);
    S.last = ok.pass ? { pass: true } : { fr: ok.fr, fc: ok.fc, tr: ok.tr, tc: ok.tc, pass: false };
    S.history.push(snapshot);
    if (ok.pass) toast(sideName(S.turn) + '이 한 수 쉬었어요');
    else if (captured) sfx.capture();
    else sfx.place();
    if (inCheck(S.board, other(S.turn))) sfx.check();
    S.turn = other(S.turn);
    S.selected = null;
    S.legal = [];
    if (finishIfNeeded()) return true;
    updateHud(); draw();
    if (S.vsAI && S.turn === HAN && S.mode === 'play') scheduleAi();
    return true;
  }

  let aiTimer = 0;
  function scheduleAi() {
    S.thinking = true;
    updateHud();
    clearTimeout(aiTimer);
    aiTimer = setTimeout(() => {
      if (S.mode !== 'play' || S.turn !== HAN) { S.thinking = false; updateHud(); return; }
      const t0 = performance.now();
      const move = chooseAiMove(S.board, HAN, S.level);
      const wait = Math.max(0, 280 - (performance.now() - t0));
      setTimeout(() => {
        S.thinking = false;
        if (S.mode !== 'play' || S.turn !== HAN) { updateHud(); return; }
        commitMove(move);
      }, wait);
    }, 40);
  }

  function undo() {
    if (S.mode !== 'play' || S.thinking || !S.history.length) return;
    const steps = (S.vsAI && S.history.length >= 2) ? 2 : 1;
    let snap = null;
    for (let i = 0; i < steps && S.history.length; i++) snap = S.history.pop();
    if (!snap) return;
    S.board = snap.board;
    S.turn = snap.turn;
    S.last = snap.last;
    S.selected = null;
    S.legal = [];
    S.winner = 0;
    S.draw = false;
    S.mode = 'play';
    $('resultScreen').hidden = true;
    updateHud(); draw();
  }

  function declareBikjang() {
    if (S.mode !== 'play' || !humanTurn() || !isBikjang(S.board)) return;
    S.draw = true;
    S.mode = 'over';
    S.selected = null;
    S.legal = [];
    updateHud(); draw(); showResult();
  }

  function selectCell(cell) {
    const piece = S.board[cell.r][cell.c];
    if (S.selected) {
      const hit = S.legal.find(m => m.tr === cell.r && m.tc === cell.c);
      if (hit) { playMove(hit); return; }
    }
    if (piece && piece.side === S.turn) {
      S.selected = cell;
      S.legal = legalMovesFrom(S.board, cell.r, cell.c);
      sfx.pick();
      if (!S.legal.length) toast('이 말은 지금 움직일 수 없어요');
      updateHud(); draw();
      return;
    }
    S.selected = null;
    S.legal = [];
    updateHud(); draw();
  }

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
    selectCell(cell);
  });
  cv.addEventListener('pointercancel', () => { ptr = null; });

  $('passBtn').addEventListener('click', () => { if (humanTurn()) playMove({ pass: true }); });
  $('undoBtn').addEventListener('click', undo);
  $('bikjangBtn').addEventListener('click', declareBikjang);
  $('restartBtn').addEventListener('click', () => {
    if (S.mode === 'menu') return;
    beginSetup(S.vsAI, S.level);
  });
  $('easyBtn').addEventListener('click', () => beginSetup(true, 'easy'));
  $('normalBtn').addEventListener('click', () => beginSetup(true, 'normal'));
  $('duoBtn').addEventListener('click', () => beginSetup(false, 'easy'));
  $('againBtn').addEventListener('click', () => beginSetup(S.vsAI, S.level));
  $('modeBtn').addEventListener('click', showMenu);

  resize();
  updateHud();
  draw();

  if (/[?&]test=1/.test(location.search)) {
    window.__janggi = {
      rules: Rules,
      state: () => ({
        mode: S.mode, vsAI: S.vsAI, level: S.level, turn: S.turn, winner: S.winner, draw: S.draw,
        thinking: S.thinking, selected: S.selected, legal: S.legal.slice(), last: S.last,
        choForm: S.choForm, hanForm: S.hanForm, history: S.history.length,
        check: S.mode === 'play' && inCheck(S.board, S.turn),
        bikjang: isBikjang(S.board),
        board: cloneBoard(S.board)
      }),
      start: (vsAI, level) => beginSetup(vsAI !== false, level || 'easy'),
      pick: id => pickFormation(id),
      select: (r, c) => selectCell({ r, c }),
      move: (fr, fc, tr, tc) => playMove({ fr, fc, tr, tc, pass: false }),
      pass: () => playMove({ pass: true }),
      undo,
      forceBoard: (board, turn) => { S.board = cloneBoard(board); S.turn = turn || CHO; S.mode = 'play'; updateHud(); draw(); },
      chooseAiMove: (level) => chooseAiMove(cloneBoard(S.board), S.turn, level || S.level)
    };
  }

  root.JanggiRules = Rules;
})(typeof window !== 'undefined' ? window : global);
