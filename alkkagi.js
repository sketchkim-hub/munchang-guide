// 🪨 알까기 놀이 (문창가이드)
// - 내 돌을 뒤로 당겼다가 손을 떼면 반대 방향으로 튕긴다(슬링샷).
// - 같은 크기 원형 돌의 탄성 충돌 + 마찰. 판 밖으로 중심이 나가면 탈락.
// - 상대 돌이 모두 떨어지면 승리. 혼자 하기 AI는 상대 돌을 겨냥해 튕긴다.
(function () {
  'use strict';

  const W = 400, H = 560;
  const PLAY = { x: 18, y: 18, w: W - 36, h: H - 36 };
  const R = 17;
  const COUNT = 6;
  const FRICTION = 1.55;
  const STOP = 10;
  const REST = 0.82;
  const MAX_SPEED = 900;
  const MIN_PULL = 16;
  const MAX_PULL = 120;
  const MUTE_KEY = 'munchang_alkkagi_muted';

  const $ = id => document.getElementById(id);
  const cv = $('cv'), ctx = cv.getContext('2d');

  const S = {
    mode: 'menu',       // menu | play | over
    vsAI: true,
    turn: 'black',      // black | white
    stones: [],
    moving: false,
    winner: '',         // black | white | draw | ''
    thinking: false,
    drag: null,         // { id, px, py }
    aim: null,          // AI/미리보기 { id, nx, ny, power }
    toastTimer: 0,
    nextId: 1
  };

  function lineup() {
    S.stones = [];
    S.nextId = 1;
    const xs = [];
    const left = PLAY.x + 28, right = PLAY.x + PLAY.w - 28;
    for (let i = 0; i < COUNT; i++) xs.push(left + (right - left) * (i / (COUNT - 1)));
    xs.forEach(x => S.stones.push(makeStone(x, PLAY.y + 52, 'white')));
    xs.forEach(x => S.stones.push(makeStone(x, PLAY.y + PLAY.h - 52, 'black')));
  }
  function makeStone(x, y, owner) {
    return { id: S.nextId++, x, y, vx: 0, vy: 0, r: R, owner, alive: true };
  }
  function aliveOf(owner) { return S.stones.filter(s => s.alive && s.owner === owner); }
  function count(owner) { return aliveOf(owner).length; }
  function stoneById(id) { return S.stones.find(s => s.id === id); }
  function other(owner) { return owner === 'black' ? 'white' : 'black'; }
  function ownerName(owner) { return owner === 'black' ? '흑' : '백'; }

  // ---------- 소리 ----------
  let muted = false; try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (e) {}
  let actx = null, lastHit = 0;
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
    flick: () => tone(240, 0.1, 'triangle', 0.1),
    hit: () => {
      const now = performance.now();
      if (now - lastHit < 45) return;
      lastHit = now;
      tone(160 + Math.random() * 40, 0.06, 'square', 0.05);
    },
    out: () => tone(140, 0.16, 'sine', 0.08),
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

  // ---------- 물리 ----------
  function offBoard(s) {
    return s.x < PLAY.x || s.y < PLAY.y || s.x > PLAY.x + PLAY.w || s.y > PLAY.y + PLAY.h;
  }
  function resolveCollisions() {
    const live = S.stones.filter(s => s.alive);
    for (let i = 0; i < live.length; i++) {
      for (let j = i + 1; j < live.length; j++) {
        const a = live[i], b = live[j];
        let dx = b.x - a.x, dy = b.y - a.y;
        let dist = Math.hypot(dx, dy);
        const min = a.r + b.r;
        if (dist >= min) continue;
        if (dist < 0.001) { dx = 1; dy = 0; dist = 0.001; }
        const nx = dx / dist, ny = dy / dist;
        const overlap = min - dist;
        a.x -= nx * overlap * 0.5; a.y -= ny * overlap * 0.5;
        b.x += nx * overlap * 0.5; b.y += ny * overlap * 0.5;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel > 0) continue;
        const jimp = -(1 + REST) * rel / 2;
        a.vx -= jimp * nx; a.vy -= jimp * ny;
        b.vx += jimp * nx; b.vy += jimp * ny;
        if (-rel > 35) sfx.hit();
      }
    }
  }
  function clampSpeed(s) {
    const sp = Math.hypot(s.vx, s.vy);
    if (sp > MAX_SPEED * 1.15) {
      s.vx *= (MAX_SPEED * 1.15) / sp;
      s.vy *= (MAX_SPEED * 1.15) / sp;
    }
  }
  function step(dt) {
    const subs = 4;
    const h = dt / subs;
    const damp = Math.exp(-FRICTION * h);
    for (let n = 0; n < subs; n++) {
      for (const s of S.stones) {
        if (!s.alive) continue;
        s.x += s.vx * h;
        s.y += s.vy * h;
        s.vx *= damp; s.vy *= damp;
        if (Math.hypot(s.vx, s.vy) < STOP) { s.vx = 0; s.vy = 0; }
        clampSpeed(s);
      }
      for (let k = 0; k < 3; k++) resolveCollisions();
    }
  }
  function allStopped() {
    return S.stones.every(s => !s.alive || (s.vx === 0 && s.vy === 0));
  }
  function cullFallen() {
    let n = 0;
    for (const s of S.stones) {
      if (s.alive && offBoard(s)) {
        s.alive = false; s.vx = 0; s.vy = 0; n++;
      }
    }
    if (n) sfx.out();
    return n;
  }

  // ---------- AI ----------
  function distToEdge(x, y, nx, ny) {
    const left = PLAY.x, right = PLAY.x + PLAY.w, top = PLAY.y, bot = PLAY.y + PLAY.h;
    let t = Infinity;
    if (nx > 0.001) t = Math.min(t, (right - x) / nx);
    if (nx < -0.001) t = Math.min(t, (left - x) / nx);
    if (ny > 0.001) t = Math.min(t, (bot - y) / ny);
    if (ny < -0.001) t = Math.min(t, (top - y) / ny);
    return Number.isFinite(t) ? t : 999;
  }
  function pathBlocked(from, target, nx, ny, dist) {
    for (const s of S.stones) {
      if (!s.alive || s.id === from.id || s.id === target.id) continue;
      const vx = s.x - from.x, vy = s.y - from.y;
      const proj = vx * nx + vy * ny;
      if (proj < from.r || proj > dist - target.r) continue;
      const px = from.x + nx * proj, py = from.y + ny * proj;
      if (Math.hypot(s.x - px, s.y - py) < s.r + from.r - 1.5) return true;
    }
    return false;
  }
  function chooseAiShot(owner) {
    const mine = aliveOf(owner);
    const opp = aliveOf(other(owner));
    if (!mine.length || !opp.length) return null;
    const cx = W / 2, cy = H / 2;
    let best = null;
    for (const me of mine) {
      for (const o of opp) {
        const dx = o.x - me.x, dy = o.y - me.y;
        const dist = Math.hypot(dx, dy);
        if (dist < me.r + o.r + 6) continue;
        const nx = dx / dist, ny = dy / dist;
        if (pathBlocked(me, o, nx, ny, dist)) continue;
        let ox = o.x - cx, oy = o.y - cy;
        const ol = Math.hypot(ox, oy) || 1;
        ox /= ol; oy /= ol;
        const outward = nx * ox + ny * oy;
        const exit = distToEdge(o.x, o.y, nx, ny);
        const gap = dist - me.r - o.r;
        const score = outward * 90 + 520 / (exit + 28) + 140 / (gap + 16) + (gap < 220 ? 20 : 0);
        if (!best || score > best.score) best = { me, nx, ny, gap, exit, score };
      }
    }
    if (!best) {
      // 길이 막혀도 가장 가까운 상대를 향해 튕긴다
      let nearest = null;
      for (const me of mine) for (const o of opp) {
        const dist = Math.hypot(o.x - me.x, o.y - me.y);
        if (!nearest || dist < nearest.dist) nearest = { me, o, dist };
      }
      if (!nearest) return null;
      const dx = nearest.o.x - nearest.me.x, dy = nearest.o.y - nearest.me.y;
      const dist = Math.hypot(dx, dy) || 1;
      best = { me: nearest.me, nx: dx / dist, ny: dy / dist, gap: dist, exit: 80, score: 0 };
    }
    const jitter = (Math.random() - 0.5) * 0.08;
    const ang = Math.atan2(best.ny, best.nx) + jitter;
    const nx = Math.cos(ang), ny = Math.sin(ang);
    const need = best.gap + best.me.r + Math.min(best.exit, 90) * 0.35 + 70;
    const speed = Math.max(260, Math.min(MAX_SPEED, need * FRICTION + STOP + 80));
    const power = Math.max(0.25, Math.min(1, (speed - 180) / 720));
    return { id: best.me.id, nx, ny, speed, power };
  }

  // ---------- 그리기 ----------
  let dpr = 1, scale = 1;
  function fit() {
    const stage = $('stageBox').getBoundingClientRect();
    if (stage.width < 20 || stage.height < 20) return;
    let bw = stage.width;
    let bh = bw * H / W;
    if (bh > stage.height) { bh = stage.height; bw = bh * W / H; }
    bw = Math.max(160, bw);
    bh = bw * H / W;
    const board = cv.parentElement;
    board.style.width = Math.floor(bw) + 'px';
    board.style.height = Math.floor(bh) + 'px';
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    cv.width = Math.round(bw * dpr);
    cv.height = Math.round(bh * dpr);
    scale = bw / W;
  }
  window.addEventListener('resize', fit);

  function canvasPoint(clientX, clientY) {
    const rect = cv.getBoundingClientRect();
    return {
      x: (clientX - rect.left) / rect.width * W,
      y: (clientY - rect.top) / rect.height * H
    };
  }
  function drawStone(s, ox, oy, alpha) {
    const x = s.x + (ox || 0), y = s.y + (oy || 0);
    ctx.save();
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.beginPath();
    ctx.ellipse(x, y + 3, s.r * 0.92, s.r * 0.38, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(60,30,10,.18)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, s.r, 0, Math.PI * 2);
    const grd = ctx.createRadialGradient(x - 5, y - 5, 2, x, y, s.r);
    if (s.owner === 'black') { grd.addColorStop(0, '#5c5c5c'); grd.addColorStop(1, '#121212'); }
    else { grd.addColorStop(0, '#ffffff'); grd.addColorStop(1, '#d8d2c6'); }
    ctx.fillStyle = grd;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = s.owner === 'black' ? '#000' : '#9a9388';
    ctx.stroke();
    ctx.restore();
  }
  function drawAim(stone, nx, ny, power, pullX, pullY) {
    const len = 36 + power * 150;
    ctx.save();
    ctx.strokeStyle = '#b3400a';
    ctx.fillStyle = '#b3400a';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(stone.x, stone.y);
    ctx.lineTo(stone.x + nx * len, stone.y + ny * len);
    ctx.stroke();
    ctx.setLineDash([]);
    const ax = stone.x + nx * len, ay = stone.y + ny * len;
    const ang = Math.atan2(ny, nx);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(ax - Math.cos(ang - 0.4) * 12, ay - Math.sin(ang - 0.4) * 12);
    ctx.lineTo(ax - Math.cos(ang + 0.4) * 12, ay - Math.sin(ang + 0.4) * 12);
    ctx.closePath();
    ctx.fill();
    if (pullX != null) {
      ctx.strokeStyle = 'rgba(47,107,87,.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(stone.x, stone.y);
      ctx.lineTo(stone.x + pullX, stone.y + pullY);
      ctx.stroke();
    }
    ctx.restore();
  }
  function draw() {
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const wood = ctx.createLinearGradient(0, 0, 0, H);
    wood.addColorStop(0, '#e0b56a'); wood.addColorStop(1, '#c48d45');
    ctx.fillStyle = wood; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#8a5a28';
    ctx.fillRect(0, 0, W, 8); ctx.fillRect(0, H - 8, W, 8);
    ctx.fillRect(0, 0, 8, H); ctx.fillRect(W - 8, 0, 8, H);
    ctx.strokeStyle = 'rgba(90,50,20,.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(PLAY.x, PLAY.y, PLAY.w, PLAY.h);
    ctx.fillStyle = '#6b4420';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('백', PLAY.x + 8, PLAY.y + 18);
    ctx.textAlign = 'right';
    ctx.fillText('흑', PLAY.x + PLAY.w - 8, PLAY.y + PLAY.h - 8);

    for (const s of S.stones) {
      if (!s.alive) continue;
      let ox = 0, oy = 0;
      if (S.drag && S.drag.id === s.id) {
        const pull = pullVector();
        ox = pull.x * 0.18; oy = pull.y * 0.18;
        const mag = Math.hypot(ox, oy);
        if (mag > 20) { ox *= 20 / mag; oy *= 20 / mag; }
      }
      drawStone(s, ox, oy);
    }

    if (S.drag) {
      const stone = stoneById(S.drag.id);
      const pull = pullVector();
      const len = Math.hypot(pull.x, pull.y);
      if (stone && len > 4) {
        const power = Math.max(0, Math.min(1, (len - MIN_PULL) / (MAX_PULL - MIN_PULL)));
        drawAim(stone, -pull.x / len, -pull.y / len, power, pull.x, pull.y);
        ctx.beginPath();
        ctx.arc(stone.x, stone.y, stone.r + 4, 0, Math.PI * 2);
        ctx.strokeStyle = '#2f6b57';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    } else if (S.aim) {
      const stone = stoneById(S.aim.id);
      if (stone) drawAim(stone, S.aim.nx, S.aim.ny, S.aim.power);
    }
  }

  function pullVector() {
    if (!S.drag) return { x: 0, y: 0 };
    const stone = stoneById(S.drag.id);
    if (!stone) return { x: 0, y: 0 };
    return { x: S.drag.px - stone.x, y: S.drag.py - stone.y };
  }
  function currentPower() {
    if (S.aim) return S.aim.power;
    if (!S.drag) return 0;
    const pull = pullVector();
    const len = Math.hypot(pull.x, pull.y);
    return Math.max(0, Math.min(1, (len - MIN_PULL) / (MAX_PULL - MIN_PULL)));
  }

  // ---------- 진행 ----------
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(S.toastTimer);
    S.toastTimer = setTimeout(() => el.classList.remove('on'), 1400);
  }
  function humanTurn() {
    if (S.mode !== 'play' || S.moving || S.thinking) return false;
    if (S.vsAI && S.turn === 'white') return false;
    return true;
  }
  function updateHud() {
    const b = count('black'), w = count('white');
    $('hudBlack').innerHTML = (S.vsAI ? '나 ' : '흑 ') + '<b>' + b + '</b>';
    $('hudWhite').innerHTML = (S.vsAI ? '컴퓨터 ' : '백 ') + '<b>' + w + '</b>';
    if (S.mode === 'over') $('hudTurn').innerHTML = '끝 <b>' + (S.winner === 'draw' ? '무승부' : ownerName(S.winner)) + '</b>';
    else if (S.thinking) $('hudTurn').innerHTML = '차례 <b>생각 중</b>';
    else if (S.moving) $('hudTurn').innerHTML = '차례 <b>굴러가는 중</b>';
    else if (S.mode === 'play') {
      const who = S.vsAI ? (S.turn === 'black' ? '나 · 흑' : '컴퓨터 · 백') : ownerName(S.turn);
      $('hudTurn').innerHTML = '차례 <b>' + who + '</b>';
    } else $('hudTurn').innerHTML = '차례 <b>-</b>';
    $('gauge').style.width = Math.round(currentPower() * 100) + '%';
    if (S.mode === 'menu') $('hint').textContent = '혼자 하기 또는 2인 대결을 골라 주세요.';
    else if (S.mode === 'over') $('hint').textContent = '다시 하기를 누르면 같은 모드로 새로 시작해요.';
    else if (S.thinking) $('hint').textContent = '컴퓨터가 튕길 돌과 방향을 고르고 있어요.';
    else if (S.moving) $('hint').textContent = '돌이 멈출 때까지 기다려 주세요.';
    else if (S.drag) $('hint').textContent = '뒤로 당길수록 세게 나가요. 손을 떼면 튕겨요.';
    else if (humanTurn()) $('hint').textContent = '내 돌을 누른 채 뒤로 당겼다가 손을 떼세요.';
    else $('hint').textContent = '상대 차례예요.';
  }
  function showResult() {
    const title = $('resultTitle'), big = $('resultBig'), msg = $('resultMsg');
    if (S.winner === 'draw') {
      title.textContent = '무승부';
      big.textContent = '돌이 모두 떨어졌어요';
      msg.textContent = '흑과 백의 돌이 한꺼번에 판 밖으로 나갔어요.';
    } else if (S.vsAI) {
      const won = S.winner === 'black';
      title.textContent = won ? '이겼어요!' : '아쉬워요';
      big.textContent = won ? '흑 승리' : '백 승리';
      msg.textContent = won ? '상대 돌을 모두 판 밖으로 밀어냈어요!' : '컴퓨터가 내 돌을 모두 떨어뜨렸어요. 다시 도전해 보세요.';
    } else {
      title.textContent = ownerName(S.winner) + ' 승리';
      big.textContent = ownerName(S.winner) + '이 이겼어요';
      msg.textContent = '상대 돌을 모두 판 밖으로 밀어냈어요.';
    }
    $('resultScreen').hidden = false;
  }
  function endGame(winner) {
    S.winner = winner;
    S.mode = 'over';
    S.moving = false;
    S.thinking = false;
    S.drag = null;
    S.aim = null;
    document.body.classList.remove('dragging');
    if (winner === 'draw') sfx.out();
    else if (!S.vsAI || winner === 'black') sfx.win();
    else sfx.lose();
    updateHud();
    showResult();
  }
  function afterSettle() {
    cullFallen();
    const b = count('black'), w = count('white');
    if (b === 0 && w === 0) return endGame('draw');
    if (w === 0) return endGame('black');
    if (b === 0) return endGame('white');
    S.turn = other(S.turn);
    updateHud();
    if (S.vsAI && S.turn === 'white' && S.mode === 'play') scheduleAi();
  }
  function launch(stone, nx, ny, speed) {
    const sp = Math.max(120, Math.min(MAX_SPEED, speed));
    stone.vx = nx * sp;
    stone.vy = ny * sp;
    S.moving = true;
    S.drag = null;
    S.aim = null;
    document.body.classList.remove('dragging');
    sfx.flick();
    updateHud();
  }
  let aiTimer = 0;
  function scheduleAi() {
    S.thinking = true;
    updateHud();
    clearTimeout(aiTimer);
    aiTimer = setTimeout(() => {
      if (S.mode !== 'play' || S.turn !== 'white') { S.thinking = false; updateHud(); return; }
      const shot = chooseAiShot('white');
      if (!shot) { S.thinking = false; updateHud(); return; }
      S.aim = { id: shot.id, nx: shot.nx, ny: shot.ny, power: shot.power };
      updateHud();
      aiTimer = setTimeout(() => {
        S.thinking = false;
        if (S.mode !== 'play' || S.turn !== 'white') { S.aim = null; updateHud(); return; }
        const stone = stoneById(shot.id);
        if (!stone || !stone.alive) { S.aim = null; updateHud(); return; }
        launch(stone, shot.nx, shot.ny, shot.speed);
      }, 560);
    }, 380);
  }
  function startGame(vsAI) {
    clearTimeout(aiTimer);
    S.mode = 'play';
    S.vsAI = !!vsAI;
    S.turn = 'black';
    S.moving = false;
    S.winner = '';
    S.thinking = false;
    S.drag = null;
    S.aim = null;
    lineup();
    $('startScreen').hidden = true;
    $('resultScreen').hidden = true;
    document.body.classList.remove('dragging');
    updateHud();
  }
  function showMenu() {
    clearTimeout(aiTimer);
    S.mode = 'menu';
    S.thinking = false;
    S.moving = false;
    S.drag = null;
    S.aim = null;
    lineup();
    $('startScreen').hidden = false;
    $('resultScreen').hidden = true;
    updateHud();
  }

  function hitStone(x, y) {
    let best = null, bestD = Infinity;
    for (const s of S.stones) {
      if (!s.alive || s.owner !== S.turn) continue;
      const d = Math.hypot(s.x - x, s.y - y);
      if (d <= s.r + 14 && d < bestD) { best = s; bestD = d; }
    }
    return best;
  }

  function onDown(e) {
    if (!humanTurn()) return;
    e.preventDefault();
    const p = canvasPoint(e.clientX, e.clientY);
    const stone = hitStone(p.x, p.y);
    if (!stone) { toast('내 돌을 눌러 주세요'); return; }
    cv.setPointerCapture(e.pointerId);
    S.drag = { id: stone.id, px: p.x, py: p.y, pointer: e.pointerId };
    document.body.classList.add('dragging');
    updateHud();
  }
  function onMove(e) {
    if (!S.drag || S.drag.pointer !== e.pointerId) return;
    e.preventDefault();
    const p = canvasPoint(e.clientX, e.clientY);
    S.drag.px = p.x; S.drag.py = p.y;
    updateHud();
  }
  function onUp(e) {
    if (!S.drag || S.drag.pointer !== e.pointerId) return;
    e.preventDefault();
    const stone = stoneById(S.drag.id);
    const pull = pullVector();
    const len = Math.hypot(pull.x, pull.y);
    S.drag = null;
    document.body.classList.remove('dragging');
    if (!stone || !humanTurn()) { updateHud(); return; }
    if (len < MIN_PULL) { toast('조금 더 뒤로 당겨 주세요'); updateHud(); return; }
    const power = Math.min(1, (len - MIN_PULL) / (MAX_PULL - MIN_PULL));
    const speed = 170 + power * 730;
    launch(stone, -pull.x / len, -pull.y / len, speed);
  }
  function onCancel(e) {
    if (S.drag && (!e || S.drag.pointer === e.pointerId)) {
      S.drag = null;
      document.body.classList.remove('dragging');
      updateHud();
    }
  }

  cv.addEventListener('pointerdown', onDown, { passive: false });
  cv.addEventListener('pointermove', onMove, { passive: false });
  cv.addEventListener('pointerup', onUp, { passive: false });
  cv.addEventListener('pointercancel', onCancel, { passive: false });
  cv.addEventListener('touchstart', e => { if (humanTurn() || S.drag) e.preventDefault(); }, { passive: false });
  cv.addEventListener('touchmove', e => { e.preventDefault(); }, { passive: false });

  $('soloBtn').addEventListener('click', () => startGame(true));
  $('duoBtn').addEventListener('click', () => startGame(false));
  $('againBtn').addEventListener('click', () => startGame(S.vsAI));
  $('modeBtn').addEventListener('click', showMenu);
  $('restartBtn').addEventListener('click', () => { if (S.mode !== 'menu') startGame(S.vsAI); });

  let last = 0;
  function tick(now) {
    const dt = Math.min(0.034, last ? (now - last) / 1000 : 0.016);
    last = now;
    if (S.moving) {
      step(dt);
      if (allStopped()) {
        S.moving = false;
        afterSettle();
      }
    }
    draw();
    requestAnimationFrame(tick);
  }

  lineup();
  fit();
  updateHud();
  requestAnimationFrame(tick);

  if (/[?&]test=1/.test(location.search)) {
    window.__alkkagi = {
      state: () => ({
        mode: S.mode, vsAI: S.vsAI, turn: S.turn, winner: S.winner, moving: S.moving, thinking: S.thinking,
        black: count('black'), white: count('white'),
        stones: S.stones.map(s => ({ id: s.id, x: s.x, y: s.y, vx: s.vx, vy: s.vy, owner: s.owner, alive: s.alive }))
      }),
      start: vsAI => startGame(vsAI !== false),
      flick: (id, vx, vy) => {
        const s = stoneById(id);
        if (!s || !s.alive) return false;
        s.vx = vx; s.vy = vy; S.moving = true; S.turn = s.owner;
        return true;
      },
      step: dt => step(dt || 1 / 60),
      settle: () => {
        let guard = 0;
        while (S.moving && guard++ < 2000) {
          step(1 / 60);
          if (allStopped()) { S.moving = false; afterSettle(); break; }
        }
        return window.__alkkagi.state();
      },
      chooseAiShot: () => chooseAiShot(S.turn),
      play: PLAY, R, W, H
    };
  }
})();
