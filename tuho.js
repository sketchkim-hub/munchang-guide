// 🏹 투호 놀이 (문창가이드 안의 전통놀이 게임)
// - 버튼을 누르고 있으면 조준이 좌우로 흔들리고(진자), 손을 뗀 순간의 각도로 화살이 날아간다.
// - 결과는 손을 뗀 각도로만 정해진다(무작위 없음) → 실력으로 맞히는 게임.
// - 점수: 골인 10점 / 통 맞힘 3점 / 벗어남 0점. 4단계, 단계마다 화살 5개, 통과 20점.
(function () {
  'use strict';

  // ---------- 규칙 ----------
  const W = 400, H = 560;            // 캔버스 논리 크기
  const THROWS_PER_STAGE = 5;
  const AD_BONUS = 2;
  const PASS_SCORE = 20;
  const MAX_ANGLE = 30 * Math.PI / 180;  // 조준이 흔들리는 최대 각도(좌우 ±30°)
  const OFFSET_K = 180;              // 착지 위치 = OFFSET_K × tan(각도). 30°면 약 104px 옆
  // 통: mouth = 입구 반지름(골인 판정), body = 통 몸통 반지름(맞힘 판정), jarY = 통이 놓인 바닥 위치(작을수록 멀리)
  const STAGES = [
    { name: '1단계', jar: '큰 통',     mouth: 38, body: 78, jarY: 318, period: 3.0 },
    { name: '2단계', jar: '중간 통',   mouth: 27, body: 66, jarY: 310, period: 2.4 },
    { name: '3단계', jar: '작은 통',   mouth: 18, body: 54, jarY: 302, period: 1.9 },
    { name: '4단계', jar: '아주 작은 통', mouth: 12, body: 44, jarY: 294, period: 1.7 }
  ];
  const JAR_H_RATIO = 1.9;           // 통 높이 = 몸통 반지름 × 1.9
  const START_PHASE = -Math.PI / 2;  // 누를 때는 왼쪽 끝에서 시작(바로 떼면 빗나감)
  const FLIGHT_MS = 900;
  const BEST_KEY = 'munchang_tuho_best';
  const MUTE_KEY = 'munchang_tuho_muted';

  const $ = id => document.getElementById(id);
  const cv = $('cv'), ctx = cv.getContext('2d');

  // ---------- 상태 ----------
  const S = {
    mode: 'start',        // start | play | flying | result | ad
    stage: 0, score: 0, total: 0, throwsLeft: THROWS_PER_STAGE, adUsed: false,
    holding: false, holdStart: 0, phase: START_PHASE, angle: -MAX_ANGLE,
    flight: null, landed: [], lastOutcome: null, history: [], toastTimer: 0,
    best: readBest()
  };

  function readBest() { try { return +localStorage.getItem(BEST_KEY) || 0; } catch (e) { return 0; } }
  function saveBest(v) { try { localStorage.setItem(BEST_KEY, String(v)); } catch (e) {} }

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
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.15, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur + 0.02);
    } catch (e) {}
  }
  const sfx = {
    throw: () => tone(320, 0.12, 'triangle', 0.12),
    goal: () => { tone(660, 0.18, 'sine', 0.18); tone(990, 0.28, 'sine', 0.16, 0.12); },
    hit: () => tone(180, 0.16, 'square', 0.08),
    miss: () => tone(120, 0.2, 'sine', 0.08),
    clear: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.14, i * 0.13)); }
  };
  function renderSound() { const b = $('soundBtn'); b.textContent = muted ? '🔇' : '🔊'; b.setAttribute('aria-pressed', String(!muted)); b.setAttribute('aria-label', muted ? '소리 켜기' : '소리 끄기'); }
  $('soundBtn').addEventListener('click', () => { muted = !muted; try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) {} renderSound(); if (!muted) tone(520, 0.1); });
  renderSound();

  // ---------- 판정 (결정적) ----------
  function judge(angle, st) {
    const off = OFFSET_K * Math.tan(angle);
    const a = Math.abs(off);
    if (a <= st.mouth) return { kind: 'goal', points: 10, off };
    if (a <= st.body) return { kind: 'hit', points: 3, off };
    return { kind: 'miss', points: 0, off };
  }

  // ---------- 그리기 ----------
  let dpr = 1;
  function resize() {
    const r = cv.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  }
  window.addEventListener('resize', resize);

  function drawBackground(st) {
    // 한지 벽
    const wall = ctx.createLinearGradient(0, 0, 0, 250);
    wall.addColorStop(0, '#f6ead3'); wall.addColorStop(1, '#ecd9b8');
    ctx.fillStyle = wall; ctx.fillRect(0, 0, W, 250);
    // 단청 띠 (가로 줄무늬, 원·방사형 없음)
    const band = ['#2f6b57', '#d9a441', '#8a3b12', '#f3e6cf', '#2b4c6f'];
    band.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, 8 + i * 5, W, i === 3 ? 2 : 4); });
    // 창호 느낌의 격자 (장식)
    ctx.strokeStyle = 'rgba(138,90,40,.18)'; ctx.lineWidth = 2;
    for (const x0 of [22, 300]) {
      ctx.strokeRect(x0, 52, 78, 120);
      for (let i = 1; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x0 + i * 26, 52); ctx.lineTo(x0 + i * 26, 172); ctx.stroke(); }
      for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(x0, 52 + i * 24); ctx.lineTo(x0 + 78, 52 + i * 24); ctx.stroke(); }
    }
    // 나무 마루 (원근)
    const floor = ctx.createLinearGradient(0, 240, 0, H);
    floor.addColorStop(0, '#c99a63'); floor.addColorStop(1, '#a8743f');
    ctx.fillStyle = floor; ctx.fillRect(0, 240, W, H - 240);
    ctx.fillStyle = '#7a4a22'; ctx.fillRect(0, 238, W, 4);
    ctx.strokeStyle = 'rgba(90,50,20,.28)'; ctx.lineWidth = 1.5;
    for (let i = -6; i <= 6; i++) { ctx.beginPath(); ctx.moveTo(W / 2 + i * 22, 240); ctx.lineTo(W / 2 + i * 95, H); ctx.stroke(); }
    [262, 292, 332, 384, 450, 530].forEach(y => { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); });
    // 통 아래 자리(돗자리)
    ctx.fillStyle = 'rgba(47,107,87,.28)';
    ctx.beginPath(); ctx.ellipse(W / 2, st.jarY + 4, st.body * 1.7, st.body * 0.5, 0, 0, Math.PI * 2); ctx.fill();
  }

  // 청동 투호 병: 둥근 몸통 + 좁은 목 + 입구
  function jarGeom(st) {
    const b = st.body, m = st.mouth, h = b * JAR_H_RATIO;
    const base = st.jarY, top = base - h;
    return { b, m, h, base, top, neckW: Math.max(m * 1.15, b * 0.42), neckTop: top + h * 0.06 };
  }
  function drawJarBack(st) { // 입구 안쪽(화살이 들어가기 전 보이는 구멍)
    const g = jarGeom(st);
    ctx.fillStyle = '#3b2412';
    ctx.beginPath(); ctx.ellipse(W / 2, g.top, g.m, g.m * 0.32, 0, 0, Math.PI * 2); ctx.fill();
  }
  function drawJar(st) {
    const g = jarGeom(st), cx = W / 2;
    ctx.save();
    // 그림자
    ctx.fillStyle = 'rgba(40,20,5,.28)';
    ctx.beginPath(); ctx.ellipse(cx + 6, g.base + 3, g.b * 1.15, g.b * 0.26, 0, 0, Math.PI * 2); ctx.fill();
    const grad = ctx.createLinearGradient(cx - g.b, 0, cx + g.b, 0);
    grad.addColorStop(0, '#5e4320'); grad.addColorStop(0.28, '#b08a45'); grad.addColorStop(0.45, '#e2c27a');
    grad.addColorStop(0.62, '#a37f3c'); grad.addColorStop(1, '#4f3819');
    ctx.fillStyle = grad; ctx.strokeStyle = '#4a3316'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - g.neckW, g.top);
    ctx.bezierCurveTo(cx - g.neckW, g.top + g.h * 0.22, cx - g.b, g.top + g.h * 0.25, cx - g.b, g.top + g.h * 0.58);
    ctx.bezierCurveTo(cx - g.b, g.base - g.h * 0.12, cx - g.b * 0.8, g.base, cx - g.b * 0.62, g.base);
    ctx.lineTo(cx + g.b * 0.62, g.base);
    ctx.bezierCurveTo(cx + g.b * 0.8, g.base, cx + g.b, g.base - g.h * 0.12, cx + g.b, g.top + g.h * 0.58);
    ctx.bezierCurveTo(cx + g.b, g.top + g.h * 0.25, cx + g.neckW, g.top + g.h * 0.22, cx + g.neckW, g.top);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // 몸통 띠 무늬
    ctx.strokeStyle = 'rgba(60,40,15,.45)'; ctx.lineWidth = 2;
    [0.45, 0.72].forEach(k => { const y = g.top + g.h * k; ctx.beginPath(); ctx.ellipse(cx, y, g.b * 0.97, g.b * 0.2, 0, 0.08 * Math.PI, 0.92 * Math.PI); ctx.stroke(); });
    // 입구 테두리 (앞쪽 절반)
    ctx.fillStyle = '#caa75c';
    ctx.beginPath(); ctx.ellipse(cx, g.top, g.neckW, g.neckW * 0.34, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2e1c0d';
    ctx.beginPath(); ctx.ellipse(cx, g.top, g.m, g.m * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 화살: 대나무 대 + 깃. (x, y)는 화살 끝(촉) 위치, rot은 회전, s는 크기
  function drawArrow(x, y, rot, s, opts) {
    opts = opts || {};
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
    if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
    const L = 120;
    // 대
    ctx.strokeStyle = '#c9a25a'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, L); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,200,.55)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-1.2, 4); ctx.lineTo(-1.2, L - 4); ctx.stroke();
    // 촉
    ctx.fillStyle = '#5b4632'; ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(-4.5, 3); ctx.lineTo(4.5, 3); ctx.closePath(); ctx.fill();
    // 깃 (양쪽)
    const cols = ['#2f6b57', '#b3400a', '#2b4c6f'];
    [-1, 1].forEach((side, i) => {
      ctx.fillStyle = cols[(i + (opts.feather || 0)) % cols.length];
      ctx.beginPath(); ctx.moveTo(0, L - 34); ctx.quadraticCurveTo(side * 16, L - 26, side * 13, L - 4);
      ctx.quadraticCurveTo(side * 6, L - 2, 0, L - 8); ctx.closePath(); ctx.fill();
    });
    ctx.fillStyle = '#8a3b12'; ctx.fillRect(-3.5, L - 8, 7, 8);
    ctx.restore();
  }

  function drawAim(st) {
    const g = jarGeom(st);
    const px = W / 2, py = H - 34;
    // 조준 안내선: 각도 방향으로 바닥 위에 점선
    const len = 300;
    const ex = px + Math.sin(S.angle) * len, ey = py - Math.cos(S.angle) * len * 0.62;
    ctx.save();
    ctx.setLineDash([8, 8]); ctx.strokeStyle = S.holding ? 'rgba(179,64,10,.85)' : 'rgba(90,45,12,.45)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(px, py - 30); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.restore();
    // 각도 눈금
    ctx.save(); ctx.translate(px, py - 20);
    ctx.strokeStyle = 'rgba(90,45,12,.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 120, -Math.PI / 2 - MAX_ANGLE, -Math.PI / 2 + MAX_ANGLE); ctx.stroke();
    // 통 방향(가운데) 표시
    ctx.strokeStyle = '#2f6b57'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -112); ctx.lineTo(0, -128); ctx.stroke();
    ctx.restore();
    // 손에 든 화살
    const bob = S.holding ? Math.sin(performance.now() / 90) * 1.5 : 0;
    drawArrow(px, py - 150 + bob, S.angle, 1.15, { feather: S.stage });
    if (!S.holding && S.mode === 'play') {
      ctx.fillStyle = 'rgba(58,36,20,.8)'; ctx.font = 'bold 20px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('아래 「꾹 누르기」를 누르세요', W / 2, H - 8);
    }
  }

  function drawLanded(st) {
    const g = jarGeom(st);
    S.landed.forEach((a, i) => {
      if (a.kind === 'goal') {
        // 통 안에 서서 꽂힌 화살 (입구 위로 솟음)
        drawArrow(W / 2 + a.off * 0.6, g.top - 2, Math.PI + (i % 2 ? 0.06 : -0.06), 0.6, { feather: i });
      }
    });
  }

  function flightPos(f, t) {
    // t: 0→1. 가까움(아래, 큼) → 멀리(위, 작음). 포물선 높이.
    const st = STAGES[S.stage], g = jarGeom(st);
    const sx = W / 2, sy = H - 60, ss = 1.1;
    let ex, ey, es = 0.5;
    if (f.kind === 'goal') { ex = W / 2 + f.off * 0.6; ey = g.top - 10; }
    else if (f.kind === 'hit') { ex = W / 2 + f.off; ey = g.top + g.h * 0.5; es = 0.5; }
    else { ex = W / 2 + Math.max(-190, Math.min(190, f.off)); ey = st.jarY + 30; es = 0.5; }
    const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    const x = sx + (ex - sx) * e, y = sy + (ey - sy) * e - Math.sin(Math.PI * t) * 150;
    const s = ss + (es - ss) * e;
    return { x, y, s, ex, ey };
  }

  function drawFlight(st) {
    const f = S.flight; if (!f) return;
    const now = performance.now();
    const t = Math.min(1, (now - f.t0) / FLIGHT_MS);
    if (f.phase === 'fly') {
      const p = flightPos(f, t);
      const p2 = flightPos(f, Math.min(1, t + 0.02));
      const rot = Math.atan2(p2.x - p.x, -(p2.y - p.y)) * 0.6 + f.angle * 0.4;
      drawArrow(p.x, p.y, rot, p.s, { feather: S.stage });
      if (t >= 1) { f.phase = 'after'; f.t1 = now; onLand(f); }
    } else {
      const u = Math.min(1, (now - f.t1) / 650);
      if (f.kind === 'goal') {
        const g = jarGeom(st);
        drawArrow(W / 2 + f.off * 0.6, g.top - 2 - (1 - u) * 40, Math.PI + f.off / 300, 0.6, { feather: S.stage });
      } else if (f.kind === 'hit') {
        // 통에 맞고 튕겨 옆으로 떨어짐
        const side = f.off >= 0 ? 1 : -1;
        const x = W / 2 + f.off + side * 70 * u, y = f.hitY + (-60 * Math.sin(Math.PI * u)) + 90 * u * u;
        drawArrow(x, y, side * (0.6 + 2.2 * u), 0.5, { feather: S.stage });
      } else {
        const x = W / 2 + Math.max(-190, Math.min(190, f.off)), side = f.off >= 0 ? 1 : -1;
        const y = st.jarY + 30 + 20 * u;
        drawArrow(x + side * 30 * u, y, side * (1.3 + 0.2 * u), 0.5, { feather: S.stage });
      }
      if (u >= 1) finishThrow(f);
    }
  }

  function draw() {
    const st = STAGES[S.stage];
    ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    drawBackground(st);
    drawJarBack(st);
    drawLanded(st);
    drawJar(st);
    // 단계 표시 (캔버스 안)
    ctx.fillStyle = 'rgba(58,36,20,.75)'; ctx.font = 'bold 17px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(st.name + ' · ' + st.jar, 12, 58);
    if (S.mode === 'flying') drawFlight(st);
    else if (S.mode === 'play') drawAim(st);
    else drawAim(st);
  }

  // ---------- 진행 ----------
  function updateHud() {
    $('hudStage').textContent = STAGES[S.stage].name + ' / 4단계';
    $('hudThrows').innerHTML = '남은 화살 <b>' + S.throwsLeft + '</b>';
    $('hudScore').innerHTML = '점수 <b>' + S.score + '</b>';
    const adBtn = $('adBtn');
    adBtn.hidden = !(S.mode === 'play' && !S.adUsed && S.throwsLeft <= 1);
    $('holdBtn').disabled = S.mode !== 'play' || S.throwsLeft <= 0;
  }
  function toast(text, cls) {
    const t = $('toast'); t.textContent = text; t.className = 'th-toast on ' + (cls || '');
    clearTimeout(S.toastTimer); S.toastTimer = setTimeout(() => { t.className = 'th-toast'; }, 1100);
  }

  function startStage(i) {
    S.stage = i; S.score = 0; S.throwsLeft = THROWS_PER_STAGE; S.adUsed = false; S.landed = []; S.flight = null;
    S.mode = 'play'; S.holding = false; S.angle = -MAX_ANGLE;
    $('resultScreen').hidden = true; $('startScreen').hidden = true;
    updateHud();
  }
  function startGame() { S.total = 0; S.history = []; startStage(0); }

  function beginHold() {
    if (S.mode !== 'play' || S.holding || S.throwsLeft <= 0) return;
    S.holding = true; S.holdStart = performance.now(); S.phase = START_PHASE;
    $('holdBtn').classList.add('down');
    tone(440, 0.05, 'sine', 0.06);
  }
  function endHold() {
    if (!S.holding) return;
    S.holding = false; $('holdBtn').classList.remove('down');
    if (S.mode !== 'play') return;
    throwArrow(S.angle);
  }
  function throwArrow(angle) {
    const st = STAGES[S.stage];
    const r = judge(angle, st);
    S.throwsLeft--;
    S.mode = 'flying';
    const g = jarGeom(st);
    S.flight = { t0: performance.now(), phase: 'fly', angle, kind: r.kind, off: r.off, points: r.points, hitY: g.top + g.h * 0.5 };
    sfx.throw(); updateHud();
  }
  function onLand(f) {
    S.score += f.points;
    S.lastOutcome = { kind: f.kind, points: f.points, angle: f.angle, off: f.off, stage: S.stage };
    S.history.push(S.lastOutcome);
    if (f.kind === 'goal') { S.landed.push({ kind: 'goal', off: f.off }); toast('골인! +10점', 'goal'); sfx.goal(); }
    else if (f.kind === 'hit') { toast('통 맞힘 +3점', 'hit'); sfx.hit(); }
    else { toast('아쉬워요 0점', 'miss'); sfx.miss(); }
    updateHud();
  }
  function finishThrow(f) {
    if (f.kind === 'goal' && S.landed.length > 4) S.landed.shift();
    S.flight = null; S.mode = 'play'; S.angle = -MAX_ANGLE;
    if (S.throwsLeft <= 0) showStageResult();
    updateHud();
  }

  function recordBest(total) { if (total > S.best) { S.best = total; saveBest(total); } }

  function actionBtn(label, cls, fn) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'th-btn ' + (cls || ''); b.textContent = label; b.addEventListener('click', fn); return b;
  }
  function linkBtn(label, href) { const a = document.createElement('a'); a.className = 'th-btn'; a.href = href; a.textContent = label; return a; }

  function showStageResult() {
    S.mode = 'result';
    const st = STAGES[S.stage];
    const passed = S.score >= PASS_SCORE;
    const totalNow = S.total + S.score;
    const title = $('resultTitle'), msg = $('resultMsg'), acts = $('resultActions');
    $('resultScore').textContent = S.score + '점';
    acts.innerHTML = '';
    if (passed && S.stage === STAGES.length - 1) {
      recordBest(totalNow);
      title.textContent = '🎉 4단계 모두 통과!';
      msg.textContent = '투호 명인이세요! 총점 ' + totalNow + '점';
      sfx.clear();
      acts.append(actionBtn('처음부터 다시하기', 'primary', startGame), linkBtn('← 문창가이드로 돌아가기', './#games'));
    } else if (passed) {
      recordBest(totalNow);
      title.textContent = '✅ ' + st.name + ' 통과!';
      msg.textContent = '총점 ' + totalNow + '점 · 다음은 ' + STAGES[S.stage + 1].name + '(' + STAGES[S.stage + 1].jar + ')';
      sfx.clear();
      acts.append(actionBtn('다음 단계 ▶', 'primary', () => { S.total += S.score; startStage(S.stage + 1); }),
        actionBtn('이 단계 다시하기', '', () => startStage(S.stage)));
    } else {
      recordBest(totalNow);
      title.textContent = st.name + ' 결과';
      msg.textContent = '통과하려면 ' + PASS_SCORE + '점이 필요해요. 총점 ' + totalNow + '점';
      if (!S.adUsed) acts.append(actionBtn('📺 광고 보고 +2번', 'ad', () => offerAd()));
      acts.append(actionBtn('이 단계 다시하기', 'primary', () => startStage(S.stage)),
        actionBtn('처음부터 다시하기', '', startGame), linkBtn('← 문창가이드로 돌아가기', './#games'));
    }
    $('resultBest').textContent = '최고 총점 ' + S.best + '점';
    $('resultScreen').hidden = false;
    updateHud();
  }

  function offerAd() {
    if (S.adUsed || S.mode === 'ad') return;
    const prev = S.mode;
    S.mode = 'ad'; S.holding = false; $('holdBtn').classList.remove('down');
    showRewardedAd(() => {
      S.adUsed = true; S.throwsLeft += AD_BONUS; S.mode = 'play';
      $('resultScreen').hidden = true;
      toast('화살 +' + AD_BONUS + '개!', 'goal');
      updateHud();
    }, () => { S.mode = prev; updateHud(); });
    updateHud();
  }

  // ---------- 광고 ----------
  // 보상형 광고 자리. 지금은 광고 네트워크 계정이 없어 자체 안내 카드(5초)를 보여 준다.
  // 나중에 AdSense(H5 Games Ads: adBreak)나 AdMob 보상형 광고를 붙일 때는 이 함수 안만 바꾸면 된다.
  //   onReward: 광고를 끝까지 봤을 때 호출(보상 지급) / onCancel: 중간에 그만뒀을 때 호출
  const AD_SECONDS = 5;
  const ADS = [
    { type: 'market' },
    { type: 'games' }
  ];
  let adIndex = 0;
  function showRewardedAd(onReward, onCancel) {
    const ov = $('adOverlay'), body = $('adBody'), close = $('adClose'), count = $('adCount');
    const ad = ADS[adIndex++ % ADS.length];
    if (ad.type === 'market') {
      body.innerHTML = '<div class="th-adbody market"><div class="th-ademoji" aria-hidden="true">🏮</div>'
        + '<h3>대전 문창전통시장에<br>놀러 오세요</h3><p>📍 대전 중구 보문로20번길 22</p></div>';
    } else {
      body.innerHTML = '<p style="margin:0 0 6px;font-weight:800;color:#1D4ED8">문창가이드 제작자의 다른 게임도 해 보세요</p>'
        + '<div class="th-adgames">'
        + '<div class="th-adgame"><img src="icons/games/yacht.webp" alt=""><div><b>TJCAR야찌</b><span>주사위 5개로 즐기는 야찌 게임</span></div></div>'
        + '<div class="th-adgame"><img src="icons/games/oildrop.webp" alt=""><div><b>길동이의 기름받이</b><span>기름방울을 받는 레트로 게임</span></div></div>'
        + '<div class="th-adgame"><img src="icons/games/flowerfarm.webp" alt=""><div><b>꽃길농장</b><span>꽃을 키워 파는 농장 게임</span></div></div>'
        + '</div>';
    }
    let left = AD_SECONDS;
    close.disabled = true; close.textContent = left + '초 뒤에 닫을 수 있어요'; count.textContent = left;
    ov.hidden = false;
    const timer = setInterval(() => {
      left--; count.textContent = Math.max(0, left);
      if (left <= 0) { clearInterval(timer); close.disabled = false; close.textContent = '닫고 화살 +' + AD_BONUS + '개 받기'; close.classList.add('primary'); }
      else close.textContent = left + '초 뒤에 닫을 수 있어요';
    }, 1000);
    close.onclick = () => {
      if (close.disabled) return;
      clearInterval(timer); ov.hidden = true; close.classList.remove('primary');
      onReward && onReward();
    };
    ov.dataset.cancel = '';
    void onCancel;
  }

  // ---------- 입력 ----------
  const holdBtn = $('holdBtn');
  function bindHold(el) {
    el.addEventListener('pointerdown', e => {
      if (e.button != null && e.button !== 0) return;
      e.preventDefault();
      try { el.setPointerCapture(e.pointerId); } catch (x) {}
      beginHold();
    });
    const up = e => { if (S.holding) { e.preventDefault(); endHold(); } };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', () => { S.holding = false; holdBtn.classList.remove('down'); });
    el.addEventListener('lostpointercapture', () => { if (S.holding) endHold(); });
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  bindHold(holdBtn);
  bindHold(cv);
  window.addEventListener('keydown', e => {
    if (e.code !== 'Space' && e.key !== ' ') return;
    if (S.mode === 'start') { e.preventDefault(); startGame(); return; }
    if (e.target && /^(BUTTON|A)$/.test(e.target.tagName) && e.target !== holdBtn) return;
    e.preventDefault();
    if (!e.repeat) beginHold();
  });
  window.addEventListener('keyup', e => {
    if (e.code !== 'Space' && e.key !== ' ') return;
    e.preventDefault(); endHold();
  });
  window.addEventListener('blur', () => { S.holding = false; holdBtn.classList.remove('down'); });
  $('startBtn').addEventListener('click', startGame);
  $('adBtn').addEventListener('click', offerAd);

  // ---------- 루프 ----------
  function tick(now) {
    if (S.holding && S.mode === 'play') {
      const st = STAGES[S.stage];
      S.phase = START_PHASE + (now - S.holdStart) / 1000 * (2 * Math.PI / st.period);
      S.angle = MAX_ANGLE * Math.sin(S.phase);
    }
    draw();
    requestAnimationFrame(tick);
  }

  function showStart() {
    $('startScreen').hidden = false;
    $('passNote').textContent = PASS_SCORE + '점';
    $('startBest').textContent = S.best ? '최고 총점 ' + S.best + '점' : '';
    updateHud();
  }

  resize(); showStart(); requestAnimationFrame(tick);

  // 테스트용: ?test=1 일 때만 상태를 읽을 수 있게 한다(게임 동작에는 영향 없음).
  if (/[?&]test=1/.test(location.search)) {
    window.__tuho = {
      state: () => ({ mode: S.mode, stage: S.stage, score: S.score, total: S.total, throwsLeft: S.throwsLeft, adUsed: S.adUsed, holding: S.holding, angle: S.angle, last: S.lastOutcome, best: S.best }),
      stages: STAGES, judge: (a, i) => judge(a, STAGES[i || 0]), maxAngle: MAX_ANGLE, k: OFFSET_K
    };
  }
})();
