let D, P, lang = new URLSearchParams(location.search).get('lang') || 'ko', cloudLive = false, cloudP = null;
const $ = s => document.querySelector(s);
const UI = {
  ko: { badge: '비공식', ph: '궁금한 걸 적어 주세요 (예: 주차)', send: '보내기', chat: '안내', parcel: '택배', tl: '연표', home: '홈으로', map: '지도 보기', timeline: '연표', report: '정보가 틀렸어요', reportMsg: '오류 제보 기능은 준비 중이에요. 상인회(042-272-8903)에 알려 주세요.', tlHead: '시대별 연표', disputed: '출처 불일치·확인 필요', src: '출처', brand: '문창가이드', brandSub: '문창전통시장', menu: '전체 메뉴 열기', menuClose: '메뉴 닫기', menuTitle: '전체 기능·안내', chatOpen: 'AI 챗봇 안내 열기', homeBack: '큰 버튼 첫 화면으로', homeBackBtn: '← 큰 버튼 첫 화면', news: '시장 소식', find: '자주 찾는 안내', archive: '디지털 역사관', foreign: '외국인 안내(EN)', merchant: '점포 로그인', promo: '문창전통시장 안내', promoNote: '지도를 눌러 오시는 길을 확인하세요', noticeWait: '문창전통시장 안내를 불러오는 중…', ai: 'AI 챗봇 안내', aiDesc: '주차·먹거리·화장실·시장 이야기를 물어보세요', aiKicker: '바로 물어보기', parcelTile: '택배 접수', parcelDesc: '시장 장보기 택배 신청', parkTile: '주차·오시는 길', gameTile: '시장 게임', gameDesc: '투호·오목·장기·테트리스', parcelApply: '택배 신청', admin: '관리', chatTitle: '안내 챗봇' },
  en: { badge: 'Unofficial', ph: 'Ask a question (e.g. parking)', send: 'Send', chat: 'Guide', parcel: 'Parcels', tl: 'Timeline', home: 'Home', map: 'Map', timeline: 'Timeline', report: 'Report an error', reportMsg: 'Error reporting is coming soon. Please call +82-42-272-8903.', tlHead: 'Timeline', disputed: 'Sources differ — to be confirmed', src: 'Source', brand: 'Munchang Guide', brandSub: 'Munchang Market', menu: 'Open all features', menuClose: 'Close menu', menuTitle: 'All features', chatOpen: 'Open AI guide chat', homeBack: 'Back to the big-button home', homeBackBtn: '← Big-button home', news: 'Market notes', find: 'Quick guides', archive: 'Digital archive', foreign: 'Visitors (EN)', merchant: 'Shop login', promo: 'Munchang Market guide', promoNote: 'Tap to open the map', noticeWait: 'Loading market guide…', ai: 'AI guide chat', aiDesc: 'Ask about parking, food, restrooms, and market stories', aiKicker: 'Ask now', parcelTile: 'Parcel drop-off', parcelDesc: 'Request a parcel after shopping', parkTile: 'Parking & directions', gameTile: 'Market games', gameDesc: 'Tuho, Omok, Janggi, Tetris', parcelApply: 'Request parcel', admin: 'Admin', chatTitle: 'Guide chat' }
};
const L = () => UI[lang] || UI.ko, T = o => o[lang] ?? o.ko;
const esc = s => MParcel.esc(s);
function seoulNow() {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
  const g = t => p.find(x => x.type == t).value;
  return { dow: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(g('weekday')), min: +g('hour') * 60 + +g('minute'), hm: g('hour') + ':' + g('minute'), y: g('year'), m: g('month'), d: g('day') };
}
const toMin = s => MParcel.toMin(s);
function parkingNow() {
  const n = seoulNow(), Pkt = D.parking_lot, h = Pkt.charge_hours[n.dow], en = lang == 'en';
  if ((Pkt.free_days || []).includes(n.dow)) return en ? `Now ${n.hm}: unattended 24 h, open. Free now (Sunday).` : `지금 ${n.hm}: 24시간 무인 운영 중, 지금은 무료(일요일)`;
  const c = h && n.min >= toMin(h[0]) && n.min < toMin(h[1]);
  if (en) return `Now ${n.hm}: unattended 24 h, open. ` + (c ? `Fees apply now (until ${h[1]}).` : `Outside fee hours — free.`) + ` (Free on public holidays)`;
  return `지금 ${n.hm}: 24시간 무인 운영 중, ` + (c ? `지금은 요금 부과 시간(~${h[1]})` : `지금은 요금 부과 시간 외(무료)`) + ` (공휴일은 무료)`;
}
function fmtLine(s) {
  s = s.replace('{{next_departure}}', MParcel.nextDepartureLine(P, lang, seoulNow())).replace('{{parking_now}}', parkingNow());
  let h = esc(s);
  h = h.replace(/(\+82-42-272-8903|042-272-8903)/g, '<a class="tel" href="tel:+82422728903">$1</a>').replace(/(\+82-2-1330|\b1330\b)/, '<a class="tel" href="tel:1330">$1</a>');
  h = h.replace(/(준비 중|coming soon|확인 필요|to be confirmed|관리자 입력 필요|Admin input needed)/gi, '<span class="pending">$1</span>');
  return '<p>' + h + '</p>';
}
function add(html, who = 'bot') {
  const d = document.createElement('div');
  d.className = 'msg ' + who;
  d.innerHTML = html;
  $('#chat').append(d);
  if (who !== 'me') scrollToAnswerTop(d);
  return d;
}
// 새 안내 답변이 추가되면 채팅 영역 안에서 그 답변(바로 위에 내 질문이 있으면 그 질문)의 맨 위가 보이도록 스크롤한다.
// scrollIntoView는 아이폰 사파리에서 바깥 화면까지 함께 움직여 답변 끝부분이 보이는 문제가 있어 #chat의 scrollTop만 직접 옮긴다.
const reduceMotion = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
function scrollToAnswerTop(el) {
  const chat = $('#chat');
  if (!chat || !el || chat.hidden) return;
  const prev = el.previousElementSibling;
  const target = prev && prev.classList.contains('me') ? prev : el;
  const top = target.getBoundingClientRect().top - chat.getBoundingClientRect().top - chat.clientTop + chat.scrollTop - 4;
  chat.scrollTo({ top: Math.max(0, top), behavior: reduceMotion() ? 'auto' : 'smooth' });
}
function btn(id, label) { return `<button type="button" data-go="${id}">${esc(label)}</button>`; }
function item(id) { return D.items.find(i => i.id == id); }
function setTab(name) {
  [['chat', '#tabChat', '#chat'], ['parcel', '#tabParcel', '#parcel'], ['tl', '#tabTl', '#tl']].forEach(([id, b, p]) => {
    $(b).classList.toggle('on', id === name);
    $(p).hidden = id !== name;
  });
  const chat = name === 'chat';
  $('#quick').hidden = !chat;
  $('#ask').hidden = !chat;
}
function onHome() { return document.body.classList.contains('on-home'); }
function setHash(h) {
  const next = h ? '#' + h : '';
  if (location.hash !== next) history.replaceState(null, '', location.pathname + location.search + next);
}
function enterApp() {
  document.body.classList.remove('on-home');
  $('#home').hidden = true;
  $('#homeBack').hidden = false;
  document.querySelector('.tabs').hidden = false;
  $('#disc').hidden = false;
  setTab('chat');
  closeMenu();
  setNavGlyph();
}
function showHome() {
  document.body.classList.add('on-home');
  $('#home').hidden = false;
  $('#homeBack').hidden = true;
  document.querySelector('.tabs').hidden = true;
  $('#chat').hidden = true;
  $('#parcel').hidden = true;
  $('#tl').hidden = true;
  $('#quick').hidden = true;
  $('#ask').hidden = true;
  $('#disc').hidden = true;
  closeMenu();
  setHash('');
  renderHome();
  window.scrollTo(0, 0);
}
function openChat(topic) {
  enterApp();
  setTab('chat');
  if (!$('#chat').children.length) greet();
  if (topic) show(topic);
  setHash(topic || 'chat');
}
function goNav(id) {
  if (id === 'home') return showHome();
  if (!D && id !== 'parcel_apply') return;
  if (id === 'chat') return openChat();
  if (id === 'parcel_apply') { location.href = parcelUrl(); return; }
  if (id === 'foreign_en') {
    lang = 'en';
    const url = new URL(location.href);
    url.searchParams.set('lang', 'en');
    history.replaceState(null, '', url.pathname + url.search + url.hash);
    applyLang();
    $('#chat').innerHTML = '';
    return openChat('foreign');
  }
  if (id === 'games' || id === 'parking' || id === 'archive' || id === 'foreign' || id === 'timeline' || id === 'parcel' || id === 'stores' || item(id)) {
    enterApp();
    if (id === 'timeline') { setTab('tl'); setHash('timeline'); return; }
    if (id === 'parcel') { show('parcel'); setHash('parcel'); return; }
    return openChat(id === 'chat' ? '' : id);
  }
}
function guideNode() { return MParcel.guideHTML(P, lang, seoulNow(), D.meta.phone); }
function refreshGuide() {
  const html = guideNode();
  const g = document.getElementById('parcelGuide');
  if (g) g.innerHTML = html;
  document.querySelectorAll('.parcel-live').forEach(el => { el.innerHTML = html; });
}
function showParcel(focusForm) {
  if (focusForm) { location.href = parcelUrl(); return; }
  enterApp();
  add(`<div class="parcel-live">${guideNode()}</div><div class="btns">${btn('parcel_apply', MParcel.t(lang, 'apply'))}${btn('contact', T(item('contact').label))}${btn('home', L().home)}${btn('report', L().report)}</div>`);
  setTab('parcel');
  const el = document.getElementById('parcel');
  if (el) el.scrollTop = 0;
}
function show(id) {
  if (id == 'home') return showHome();
  if (id == 'chat') return openChat();
  if (onHome() && id != 'map' && id != 'report') enterApp();
  if (id == 'timeline') { setTab('tl'); return; }
  if (id == 'map') { const map = MParcel.safeUrl(D.meta.map_url, ['https:']); if (map) window.open(map, '_blank', 'noopener'); return; }
  if (id == 'report') return add(fmtLine(L().reportMsg));
  if (id == 'parcel' || id == 'parcel_apply') return showParcel(id == 'parcel_apply');
  if (id == 'stores') return showStores();
  if (id.startsWith('store:')) return showStore(id.slice(6));
  const it = item(id); if (!it) return;
  const lines = lang == 'ko' || lang == 'en' ? T(it.answer) : it.answer.ko;
  const pre = (lang == 'zh' || lang == 'ja') ? fmtLine(T(D.greeting)) : '';
  const b = it.buttons.map(x => btn(x, x == 'map' ? L().map : x == 'timeline' ? L().timeline : x == 'stores' ? SL().quick : T(item(x).label))).join('') + btn('home', L().home) + btn('report', L().report);
  add(pre + lines.map(fmtLine).join('') + `<div class="btns">${b}</div>`);
}
function greet() { add(fmtLine(T(D.greeting))); }
function compactKo(s) { return String(s || '').toLowerCase().replace(/[^0-9a-z가-힣]+/g, ''); }
const KO_END = /(으로부터|에서부터|에게서|한테서|이라고요|이라고|라고요|으로요|인가요|일까요|할까요|있나요|있어요|없어요|해주세요|해줘요|알려줘|알려주세요|뭐예요|뭐에요|뭐야|뭐지|뭐죠|나요|까요|해요|이야|예요|에요|인가|부터|까지|에서|에게|한테|으로|처럼|보다|하고|이랑|랑|의|을|를|이|가|은|는|도|만|요|에|로|와|과|게|거|걸)$/;
const QUERY_STOP = new Set(['문창','시장','문창시장','전통시장','여기','거기','저기','좀','요','은','는','이','가','을','를','에','에서','도','의','로','으로','랑','하고','만','뭐','뭐야','뭐가','뭐지','어디','어디야','있어','있어요','있나요','알려','알려줘','추천','해줘','해주세요','파는','팔아','판매','곳','데','거','게','것','수','좀요','please','the','a','an','is','are','where','what']);
function splitTokens(s) {
  return String(s || '').toLowerCase().split(/[^0-9a-z가-힣]+/).filter(Boolean).map(w => {
    let x = w;
    for (let i = 0; i < 3; i++) {
      const n = x.replace(KO_END, '');
      if (n === x || n.length < 2) break;
      x = n;
    }
    return x;
  }).filter(Boolean);
}
function phraseHit(qc, toks, phrase) {
  const pc = compactKo(phrase);
  if (!pc) return 0;
  if (qc.includes(pc)) return pc.length;
  const pt = splitTokens(phrase).filter(t => t.length >= 2 && !QUERY_STOP.has(t));
  if (pt.length && pt.every(t => toks.includes(t) || qc.includes(compactKo(t)))) return Math.max(2, pc.length - 1);
  return 0;
}
const INTENT_SYN = {
  famous: { hi: ['유명한게','유명한거','유명한것','뭐가유명','뭐가유명한','대표먹거리','대표메뉴','명물','하이라이트','뭐이유명'], mid: ['유명','대표','특징','인기'] },
  food: { hi: ['먹거리','맛집추천','맛집','뭐먹지','뭐먹을','뭐사먹','간식','먹을거','먹을것','배고파','대표먹거리','식사메뉴'], mid: ['먹','맛','음식','식사','분식','추천'] },
  shopping: { hi: ['장보기','장 보기','시장보기','반찬가게','선물용','뭐사갈까'], mid: ['반찬','김치','두부','족발','청과','채소','수산','정육','선물','장보'] },
  ballpark: { hi: ['야구장갈때','야구장가는데','야구장가기','경기전에','경기끝나고','뭐사갈까','야구장먹거리'], mid: ['야구장','야구','볼파크','이글스','경기','포장'] },
  parking: { hi: ['주차어디','주차장어디','주차자리','차댈곳','공영주차'], mid: ['주차','주차장','파킹'] },
  facilities: { hi: ['화장실어디','화장실위치'], mid: ['화장실','편의시설','보관함'] },
  atm: { hi: ['atm어디','에이티엠','현금어디','은행어디','출금어디'], mid: ['atm','은행','현금','금융','신협','새마을금고','출금'] },
  nearby: { hi: ['주변볼거리','가볼만한','근처관광'], mid: ['주변','볼거리','관광','보문산','오월드','대전천'] },
  story: { hi: ['언제생겼','언제 생겼','어떻게생겼','시장역사','몇년도에'], mid: ['역사','유래','이야기','생겼','개설','연표'] },
  parcel: { hi: ['택배안내','택배어디','택배접수','택배보내'], mid: ['택배','배달','배송','부치'] },
  parcel_apply: { hi: ['택배신청','택배 신청','택배보내기','택배접수하기'], mid: [] },
  baram: { hi: ['바람떡','공장떡'], mid: ['바람 떡'] },
  tteok: { hi: ['떡도매','떡집골목'], mid: ['떡집','방앗간','도매'] },
  games: { hi: ['게임할래','시장게임'], mid: ['게임'] },
  contact: { hi: ['상인회전화','전화번호'], mid: ['문의','전화','연락','상인회'] },
  archive: { hi: ['디지털역사관','역사관'], mid: ['아카이브','구술'] },
  foreign: { hi: ['외국인안내','english guide'], mid: ['외국','영어','english','foreign'] }
};
const PRODUCT_CUES = /커피|아메리카노|라떼|옛날커피|쌍화|수제차|군고구마|고구마|커피콩빵|콩빵|바람떡|닭강정|꽈배기|냉면|만두|찐빵|반찬|김치|메뉴|점포|가게|상점|상품|파는|팔아|판매|얼마|가격|살\s*수|사려|사고\s*싶|구매|coffee|latte|americano|shop|store|price|buy/;
const PLACE_INTENTS = new Set(['parking', 'facilities', 'atm', 'parcel', 'parcel_apply', 'story', 'archive', 'foreign', 'contact', 'games', 'nearby']);
function scoreItem(q, it) {
  const qc = compactKo(q), toks = splitTokens(q);
  let sc = 0;
  (it.keywords || []).forEach(k => {
    const hit = phraseHit(qc, toks, k);
    if (!hit) return;
    if (hit <= 1 && compactKo(k) !== 'atm') return;
    sc += hit >= 4 ? 14 + hit : hit >= 2 ? 8 + hit : 4;
  });
  const syn = INTENT_SYN[it.id];
  if (syn) {
    (syn.hi || []).forEach(p => { const hit = phraseHit(qc, toks, p); if (hit) sc += 22 + hit; });
    (syn.mid || []).forEach(p => { const hit = phraseHit(qc, toks, p); if (hit) sc += 10 + hit; });
  }
  if (it.id === 'famous' && /유명|대표|명물/.test(qc)) sc += 18;
  if (it.id === 'ballpark' && /야구|볼파크|이글스/.test(qc) && /먹|사먹|사갈|간식|뭐|포장|커피|음료/.test(qc)) sc += 28;
  if (it.id === 'food' && /야구|볼파크/.test(qc)) sc -= 8;
  if (it.id === 'parking' && /수제|커피|옛날커피/.test(qc) && !/주차/.test(qc)) sc = 0;
  if (it.id === 'story' && /어떻게/.test(qc) && !/생겼|역사|유래|이야기/.test(qc)) sc = Math.min(sc, 4);
  return sc;
}
function rankIntents(q) {
  return D.items.map(it => ({ it, sc: scoreItem(q, it) })).filter(x => x.sc > 0).sort((a, b) => b.sc - a.sc);
}
function fallbackButtons() {
  const famous = item('famous'), park = item('parking'), near = item('nearby'), parcel = item('parcel');
  return btn('famous', lang == 'en' ? 'Famous foods' : '대표 먹거리·유명한 것')
    + btn('parking', park ? T(park.label) : (lang == 'en' ? 'Parking' : '주차장 안내'))
    + btn('stores', SL().quick)
    + btn('nearby', near ? T(near.label) : (lang == 'en' ? 'Nearby' : '주변 볼거리'))
    + btn('parcel', lang == 'en' ? 'Parcel guide' : '택배 안내');
}
const FB = () => lang == 'en' ? {
  open: 'Send this question to admin', send: 'Send now', cancel: 'Close', done: 'Sent', qLabel: 'Question',
  note: 'Optional note', notePh: 'Add a short note if you want',
  privacy: 'Please do not include your name, phone number, or email.',
  thanks: 'Sent to the admin. We will add it to the guide soon!',
  dup: 'This question was already sent.', wait: 'Please wait a moment and try again.',
  fail: 'Could not send right now. Please try again later.', sending: 'Sending…'
} : {
  open: '관리자에게 이 질문 전달하기', send: '바로 전달', cancel: '닫기', done: '전달 완료', qLabel: '전달할 질문',
  note: '한 줄 메모 (선택)', notePh: '덧붙일 말이 있으면 적어 주세요',
  privacy: '이름·전화번호·이메일은 적지 말아 주세요.',
  thanks: '관리자에게 전달했어요. 곧 안내에 반영해 둘게요!',
  dup: '이미 전달한 질문이에요.', wait: '잠시 뒤에 다시 보내 주세요.',
  fail: '지금은 전달하지 못했어요. 잠시 뒤 다시 시도해 주세요.', sending: '전달하는 중…'
};
const FB_SENT_KEY = 'munchang.chatFeedback.sent';
const FB_COOLDOWN_MS = 10000;
let fbBusy = false, fbLastAt = 0;
function fbQuestion(q) {
  const s = String(q || '').trim();
  return s.length >= 2 ? s.slice(0, 300) : '';
}
function fbSentSet() {
  try {
    const raw = JSON.parse(sessionStorage.getItem(FB_SENT_KEY) || '[]');
    return new Set(Array.isArray(raw) ? raw.filter(x => typeof x === 'string') : []);
  } catch (e) { return new Set(); }
}
function fbRemember(q) {
  const s = fbSentSet();
  s.add(q);
  try { sessionStorage.setItem(FB_SENT_KEY, JSON.stringify([...s].slice(-40))); } catch (e) { /* 저장 실패해도 전송은 유지 */ }
}
function feedbackBoxHTML() {
  const t = FB();
  return '<div class="fb-box" hidden>'
    + '<p class="s fb-qlabel">' + esc(t.qLabel) + '</p>'
    + '<p class="fb-q"></p>'
    + '<label class="fld">' + esc(t.note) + '<input class="fb-note" type="text" maxlength="300" autocomplete="off" placeholder="' + esc(t.notePh) + '"></label>'
    + '<p class="s">' + esc(t.privacy) + '</p>'
    + '<div class="btns"><button type="button" class="primary" data-fb-send>' + esc(t.send) + '</button>'
    + '<button type="button" data-fb-cancel>' + esc(t.cancel) + '</button></div>'
    + '<p class="fb-msg s" role="status"></p></div>';
}
function showFallback(q) {
  const question = fbQuestion(q);
  const already = question && fbSentSet().has(question);
  const sendBtn = question
    ? '<button type="button" class="fb-open" data-fb-open' + (already ? ' disabled' : '') + '>' + esc(already ? FB().done : FB().open) + '</button>'
    : '';
  const el = add(fmtLine(T(D.fallback)) + '<div class="btns">' + fallbackButtons() + btn('contact', T(item('contact').label)) + sendBtn + '</div>'
    + (question && !already ? feedbackBoxHTML() : ''));
  if (!question || already) return;
  el.dataset.fbQ = question;
  const qEl = el.querySelector('.fb-q');
  if (qEl) qEl.textContent = question;
}
function setFbBusy(msg, busy) {
  if (!msg) return;
  msg.querySelectorAll('[data-fb-send], [data-fb-open], [data-fb-cancel], .fb-note').forEach(el => { el.disabled = !!busy; });
}
function openFeedbackBox(btn) {
  const msg = btn && btn.closest('.msg');
  const box = msg && msg.querySelector('.fb-box');
  if (!box) return;
  box.hidden = false;
  const send = box.querySelector('[data-fb-send]');
  if (send) send.focus();
}
function closeFeedbackBox(btn) {
  const msg = btn && btn.closest('.msg');
  const box = msg && msg.querySelector('.fb-box');
  if (box) box.hidden = true;
}
async function sendChatFeedback(btn) {
  const msg = btn && btn.closest('.msg');
  if (!msg || fbBusy) return;
  const t = FB();
  const say = m => { const el = msg.querySelector('.fb-msg'); if (el) el.textContent = m; };
  const question = fbQuestion(msg.dataset.fbQ);
  const noteEl = msg.querySelector('.fb-note');
  const note = String(noteEl && noteEl.value || '').trim().slice(0, 300);
  if (!question) { say(t.fail); return; }
  if (fbSentSet().has(question)) { say(t.dup); setFbBusy(msg, true); return; }
  if (Date.now() - fbLastAt < FB_COOLDOWN_MS) { say(t.wait); return; }
  fbBusy = true;
  setFbBusy(msg, true);
  say(t.sending);
  try {
    const c = await cloud();
    if (!c || !c.fs || !c.db || typeof c.fs.addDoc !== 'function') throw new Error('offline');
    await Promise.race([
      c.fs.addDoc(c.fs.collection(c.db, 'chatFeedback'), {
        question,
        note,
        lang: lang === 'en' ? 'en' : 'ko',
        status: 'new',
        source: 'chatbot_fallback',
        createdAt: c.fs.serverTimestamp()
      }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 12000))
    ]);
    fbLastAt = Date.now();
    fbRemember(question);
    const box = msg.querySelector('.fb-box');
    if (box) box.hidden = true;
    const open = msg.querySelector('[data-fb-open]');
    if (open) { open.disabled = true; open.textContent = t.done; }
    say('');
    add('<p>' + esc(t.thanks) + '</p>');
  } catch (e) {
    say(t.fail);
    setFbBusy(msg, false);
  } finally {
    fbBusy = false;
  }
}
function wantsCatalog(q, best) {
  const s = String(q || '').toLowerCase();
  if (PRODUCT_CUES.test(s)) return true;
  if (best && PLACE_INTENTS.has(best.it.id) && best.sc >= 16) return false;
  const toks = splitTokens(q).filter(t => t.length >= 2 && !QUERY_STOP.has(t));
  return toks.length > 0 && (!best || best.sc < 16);
}
async function answer(q) {
  add(esc(q), 'me');
  const s = q.toLowerCase();
  if (/연표|timeline/.test(s)) return show('timeline');
  if (/택배\s*신청|택배\s*보내기|parcel request|send a parcel/.test(s)) return show('parcel_apply');
  const ranked = rankIntents(q);
  const best = ranked[0] || null;
  if (wantsCatalog(q, best) || !best || best.sc < 12) return catalogAnswer(q, best && best.it, best ? best.sc : 0);
  return show(best.it.id);
}

// ---------- 점포·상품 (Firestore stores 컬렉션, 공개+동의한 점포만 읽힘) ----------
const SL = () => lang == 'en' ? {
  quick: 'Shops', loading: 'Loading shops…', none: 'Shop and product information is being prepared (coming soon). Please ask the merchants association (042-272-8903).',
  head: 'Shops in the guide', pick: 'Tap a shop to see its products.', noProducts: 'No products listed yet.', sold: 'Sold out', ask: 'Ask for price',
  more: 'Other products here', all: 'All shops', note: 'Information comes from each shop. Prices can change.', notFound: 'I could not find a matching product.', fail: 'Could not load shop information. Please try again later.', hours: 'Hours', closed: 'Closed', where: 'Location', tel: 'Phone', voice: 'Listen to the owner', photos: 'Shop photos'
} : {
  quick: '점포·상품', loading: '점포 정보를 불러오는 중…', none: '점포·상품 정보는 준비 중이에요. 궁금한 점은 상인회(042-272-8903)에 물어봐 주세요.',
  head: '안내 중인 점포', pick: '점포를 누르면 상품을 볼 수 있어요.', noProducts: '아직 올라온 상품이 없어요.', sold: '품절', ask: '가격 문의',
  more: '이 점포 다른 상품', all: '점포 전체 보기', note: '정보는 각 점포가 알려 준 내용이에요. 가격은 바뀔 수 있어요.', notFound: '찾는 상품을 못 찾았어요.', fail: '점포 정보를 불러오지 못했어요. 잠시 뒤 다시 해 주세요.', hours: '영업시간', closed: '휴무일', where: '위치', tel: '전화', voice: '사장님 음성 소개 듣기', photos: '가게 사진'
};
let catalogP = null, catalogAt = 0;
function loadCatalog() {
  if (catalogP && Date.now() - catalogAt < 10 * 60 * 1000) return catalogP;
  catalogAt = Date.now();
  catalogP = (async () => {
    const c = await cloud();
    if (!c) return { stores: [], products: [] };
    const { fs, db } = c;
    const ss = await fs.getDocs(fs.query(fs.collection(db, 'stores'), fs.where('published', '==', true), fs.where('consent', '==', true)));
    const stores = ss.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => String(a.name).localeCompare(String(b.name), 'ko'));
    const lists = await Promise.all(stores.map(s => fs.getDocs(fs.collection(db, 'stores', s.id, 'products')).then(r => r.docs.map(d => ({ id: d.id, storeId: s.id, storeName: s.name, ...d.data() }))).catch(() => [])));
    const products = lists.flat().sort((a, b) => (a.sort || 0) - (b.sort || 0));
    return { stores, products };
  })();
  catalogP.catch(() => { catalogP = null; });
  return catalogP;
}
const won = n => Number(n).toLocaleString('ko-KR') + (lang == 'en' ? ' won' : '원');
function priceLine(p) { return (p.price == null ? SL().ask : won(p.price)) + (p.priceNote ? ' (' + p.priceNote + ')' : ''); }
function productHTML(p, qa) {
  return '<div class="prod">' + (p.hasPhoto ? '<img class="prodimg" data-photo="' + esc(p.storeId) + '/' + esc(p.id) + '" alt="' + esc(p.name) + '" hidden>' : '')
    + '<p><b>' + esc(p.name) + '</b>' + (p.available === false ? ' <span class="flag">' + SL().sold + '</span>' : '') + '<br>'
    + '<span class="price">' + esc(priceLine(p)) + '</span> · ' + esc(p.storeName) + (p.type ? ' · ' + esc(p.type) : '') + '</p>'
    + (p.description ? '<p class="s">' + esc(p.description) + '</p>' : '')
    + (qa ? '<p class="qa"><b>Q. ' + esc(qa.q) + '</b><br>A. ' + esc(qa.a) + '</p>' : '') + '</div>';
}
async function fillPhotos(el) {
  const c = await cloud();
  if (!c || !el) return;
  el.querySelectorAll('img[data-photo]').forEach(async img => {
    const [sid, pid] = img.dataset.photo.split('/');
    try {
      const s = await c.fs.getDoc(c.fs.doc(c.db, 'stores', sid, 'photos', pid));
      const u = s.exists() ? s.data().data : '';
      if (typeof u == 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(u)) { img.src = u; img.hidden = false; }
    } catch (e) { /* 사진 없이 보여 준다 */ }
  });
}
function storeBtn(s) { return '<button type="button" data-go="store:' + esc(s.id) + '">' + esc(s.name) + '</button>'; }
async function withCatalog(fn) {
  const wait = add('<p class="s">' + esc(SL().loading) + '</p>');
  let cat;
  try { cat = await loadCatalog(); } catch (e) { wait.remove(); return add(fmtLine(SL().fail) + '<div class="btns">' + btn('home', L().home) + '</div>'); }
  wait.remove();
  if (!cat.stores.length) return add(fmtLine(SL().none) + '<div class="btns">' + btn('contact', T(item('contact').label)) + btn('home', L().home) + '</div>');
  return fn(cat);
}
function showStores() {
  return withCatalog(cat => {
    const groups = {};
    cat.stores.forEach(s => { (groups[s.category || ''] = groups[s.category || ''] || []).push(s); });
    const body = Object.entries(groups).map(([g, list]) => (g ? '<p><b>' + esc(g) + '</b></p>' : '') + '<div class="btns">' + list.map(storeBtn).join('') + '</div>').join('');
    add('<p><b>🏪 ' + esc(SL().head) + ' (' + cat.stores.length + ')</b></p><p class="s">' + esc(SL().pick) + '</p>' + body + '<p class="s">' + esc(SL().note) + '</p><div class="btns">' + btn('home', L().home) + '</div>');
  });
}
function showStore(id) {
  return withCatalog(cat => {
    const s = cat.stores.find(x => x.id == id);
    if (!s) return showStores();
    const ps = cat.products.filter(p => p.storeId == id);
    const info = [s.location && SL().where + ': ' + s.location, s.hours && SL().hours + ': ' + s.hours, s.closedDays && SL().closed + ': ' + s.closedDays].filter(Boolean).map(x => '<p class="s">' + esc(x) + '</p>').join('')
      + (s.storePhone ? '<p class="s">' + SL().tel + ': <a class="tel" href="tel:' + esc(s.storePhone.replace(/[^0-9+]/g, '')) + '">' + esc(s.storePhone) + '</a></p>' : '');
    const covers = s.hasStorePhoto ? '<div class="storephotos" data-covers="' + esc(s.id) + '"><p class="s">' + esc(SL().photos) + '</p></div>' : '';
    const voice = s.hasVoice ? '<div class="voiceplay"><p><b>🔊 ' + esc(SL().voice) + '</b></p><audio controls preload="none" data-voice="' + esc(s.id) + '"></audio></div>' : '';
    const d = add('<p><b>🏪 ' + esc(s.name) + '</b>' + (s.category ? ' <span class="s">' + esc(s.category) + '</span>' : '') + '</p>'
      + (s.tagline ? '<p><b>' + esc(s.tagline) + '</b></p>' : '')
      + (s.description ? '<p>' + esc(s.description) + '</p>' : '') + info + covers + voice
      + (ps.length ? ps.map(p => productHTML(p)).join('') : '<p class="s">' + esc(SL().noProducts) + '</p>')
      + '<p class="s">' + esc(SL().note) + '</p><div class="btns">' + btn('stores', SL().all) + btn('home', L().home) + '</div>');
    fillPhotos(d);
    fillStoreMedia(d);
  });
}
async function fillStoreMedia(el) {
  const c = await cloud();
  if (!c || !el) return;
  const box = el.querySelector('[data-covers]');
  if (box) {
    for (const pid of ['cover1', 'cover2', 'cover3']) {
      try {
        const s = await c.fs.getDoc(c.fs.doc(c.db, 'stores', box.dataset.covers, 'photos', pid));
        const u = s.exists() ? s.data().data : '';
        if (typeof u == 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(u)) {
          const img = document.createElement('img');
          img.className = 'prodimg'; img.alt = SL().photos; img.src = u;
          box.appendChild(img);
        }
      } catch (e) { /* 사진 없이 보여 준다 */ }
    }
  }
  const au = el.querySelector('audio[data-voice]');
  if (au) {
    try {
      const s = await c.fs.getDoc(c.fs.doc(c.db, 'stores', au.dataset.voice, 'audio', 'intro'));
      const u = s.exists() ? s.data().data : '';
      if (typeof u == 'string' && /^data:audio\/[A-Za-z0-9.+-]+;base64,[A-Za-z0-9+/=]+$/.test(u)) au.src = u;
    } catch (e) { /* 음성 없이 보여 준다 */ }
  }
}
// 질문 글자를 낱말로 나누고 흔한 조사·어미를 떼어 낸다
function words(s) {
  return splitTokens(s).filter(w => w.length >= 2 && !QUERY_STOP.has(w));
}
const CAT_SYN = {
  coffee: ['커피', '아메리카노', '라떼', '옛날커피', '카페', 'coffee', 'latte', 'americano'],
  tea: ['쌍화', '쌍화차', '수제차', '생강차', '대추차', '유자차'],
  sweetpotato: ['군고구마', '고구마'],
  bakery: ['커피콩빵', '콩빵', '바게트', '쿠키']
};
function catNeedles(q) {
  const qc = compactKo(q), ws = words(q), extra = [];
  if (/커피|coffee/.test(qc) && !/옛날커피|아메리카노|라떼|디카페인/.test(qc)) extra.push(...CAT_SYN.coffee);
  if (/수제차/.test(qc) && !/쌍화|생강|대추|자몽|레몬/.test(qc)) extra.push(...CAT_SYN.tea);
  if (/군고구마/.test(qc)) extra.push('군고구마');
  else if (/고구마/.test(qc)) extra.push(...CAT_SYN.sweetpotato);
  if (/커피콩빵|콩빵/.test(qc)) extra.push(...CAT_SYN.bakery);
  return [...new Set([...ws, ...extra.map(compactKo).filter(x => x.length >= 2)])];
}
function matchCatalog(q, cat) {
  const s = compactKo(q), ws = catNeedles(q);
  const hits = cat.products.map(p => {
    let sc = 0, qa = null, qaSc = 0;
    const name = compactKo(p.name), type = compactKo(p.type), store = compactKo(p.storeName), desc = compactKo(p.description);
    if (name && s.includes(name)) sc += 20 + name.length;
    else if (name && s.length >= 2 && name.includes(s)) sc += 16 + s.length;
    else ws.forEach(w => { if (w.length >= 2 && name.includes(w)) sc += 8 + Math.min(w.length, 6); });
    if (type && (s.includes(type) || ws.some(w => type.includes(w) || w.includes(type)))) sc += 4;
    if (store && (s.includes(store) || store.includes(s) && s.length >= 2)) sc += 8;
    else ws.forEach(w => { if (w.length >= 2 && store.includes(w)) sc += 4; });
    if (desc) ws.forEach(w => { if (w.length >= 3 && desc.includes(w)) sc += 2; });
    if ((s === '커피' || s === 'coffee') && !/디카페인/.test(s) && /디카페인/.test(name + type)) sc -= 10;
    if ((s === '커피' || s === 'coffee') && /아메리카노|옛날커피|카페라떼/.test(name)) sc += 8;
    (p.consumerQA || []).forEach(x => {
      const qw = words(x.q);
      const n = ws.filter(w => qw.some(v => v.includes(w) || w.includes(v))).length;
      if (n > qaSc) { qaSc = n; qa = x; }
    });
    if (qaSc >= 1 && sc > 0) sc += qaSc * 3; else if (qaSc >= 2) sc += qaSc * 2; else qa = sc > 0 && qaSc ? qa : null;
    return { p, sc, qa: qaSc >= 1 ? qa : null };
  }).filter(h => h.sc >= 5).sort((a, b) => b.sc - a.sc);
  const storeHits = cat.stores.map(st => {
    const name = compactKo(st.name), catg = compactKo(st.category), tag = compactKo(st.tagline), desc = compactKo(st.description);
    let sc = 0;
    if (name && (s.includes(name) || (s.length >= 2 && name.includes(s)))) sc += 16 + name.length;
    else ws.forEach(w => { if (w.length >= 2 && name.includes(w)) sc += 8; });
    if (catg && ws.some(w => catg.includes(w))) sc += 5;
    if (tag) ws.forEach(w => { if (w.length >= 2 && tag.includes(w)) sc += 3; });
    if (desc) ws.forEach(w => { if (w.length >= 3 && desc.includes(w)) sc += 2; });
    return { st, sc };
  }).filter(x => x.sc >= 8).sort((a, b) => b.sc - a.sc);
  const storeHit = storeHits[0] ? storeHits[0].st : cat.stores.find(st => st.name && compactKo(q).includes(compactKo(st.name)));
  return { hits, storeHit, storeHits };
}
function catalogLead(q, m) {
  const names = [...new Set((m.hits.slice(0, 5).map(h => h.p.storeName)).concat(m.storeHit ? [m.storeHit.name] : []))];
  if (lang == 'en') return '<p>Published shops matching “' + esc(q) + '”' + (names.length ? ': ' + names.map(esc).join(', ') : '') + '</p>';
  const last = [...String(q)].reverse().find(ch => /[가-힣]/.test(ch)) || '';
  const josa = last && ((last.charCodeAt(0) - 0xac00) % 28) ? '과' : '와';
  return '<p>「' + esc(q) + '」' + josa + ' 맞는 공개 점포·메뉴예요' + (names.length ? ' · ' + names.map(esc).join(', ') : '') + '</p>';
}
async function catalogAnswer(q, best, sc) {
  let cat = null;
  const needWait = wantsCatalog(q, best ? { it: best, sc } : null);
  const wait = needWait ? add('<p class="s">' + esc(SL().loading) + '</p>') : null;
  try { cat = await loadCatalog(); } catch (e) { cat = null; }
  if (wait) wait.remove();
  const m = cat && cat.stores.length ? matchCatalog(q, cat) : { hits: [], storeHit: null, storeHits: [] };
  const top = m.hits[0];
  const catalogStrong = !!(top && top.sc >= 8) || !!(m.storeHit && compactKo(q).includes(compactKo(m.storeHit.name)));
  // 주차·ATM·택배처럼 장소 안내가 더 분명하면 기존 안내를 보여 준다
  if (best && PLACE_INTENTS.has(best.id) && sc >= 16 && !catalogStrong) return show(best.id);
  if (best && (!top || top.sc < 10) && (!top || sc >= top.sc + 6) && !PRODUCT_CUES.test(String(q).toLowerCase())) return show(best.id);
  if (m.storeHit && compactKo(q) === compactKo(m.storeHit.name)) return showStore(m.storeHit.id);
  if (top) {
    const list = m.hits.slice(0, 5);
    const storeIds = [...new Set(list.map(h => h.p.storeId))];
    const storeBtns = storeIds.slice(0, 3).map(id => {
      const st = cat.stores.find(x => x.id == id);
      return st ? btn('store:' + st.id, st.name + ' · ' + (lang == 'en' ? 'Shop details' : '점포 상세 보기')) : '';
    }).join('');
    const d = add(catalogLead(q, m) + list.map(h => productHTML(h.p, h.qa)).join('') + '<p class="s">' + esc(SL().note) + '</p><div class="btns">' + storeBtns + btn('stores', SL().all) + btn('home', L().home) + '</div>');
    return fillPhotos(d);
  }
  if (m.storeHit) return showStore(m.storeHit.id);
  if (best && sc >= 12) return show(best.id);
  if (cat && cat.stores.length && /점포|가게|상점|상품|shop|store/.test(q.toLowerCase())) return showStores();
  if (best && sc >= 8) return show(best.id);
  showFallback(q);
}
function renderQuick() {
  const q = D.items.filter(i => i.quick).map(i => `<button type="button" data-go="${i.id}">${i.icon}<br>${esc(T(i.label))}</button>`);
  const at = Math.max(0, D.items.filter(i => i.quick).findIndex(i => i.id == 'food') + 1);
  q.splice(at, 0, `<button type="button" data-go="stores">🏪<br>${esc(SL().quick)}</button>`);
  $('#quick').innerHTML = q.join('');
}
function renderTl() {
  $('#tl').innerHTML = `<h2>${L().tlHead}</h2>` + D.timeline.map(e => `<div class="ev${e.disputed ? ' dis' : ''}"><div class="y">${esc(e.year)}</div><div>${esc(lang == 'en' ? e.text.en : e.text.ko)}</div><div class="s">${L().src}: ${esc(e.source)} ${e.disputed ? `<span class="flag">${L().disputed}</span>` : ''}</div></div>`).join('') + `<p class="s">${Object.entries(D.sources).map(([k, v]) => esc(k + ': ' + v)).join('<br>')}</p>`;
}
function parcelUrl() { return 'parcel.html' + (lang === 'en' ? '?lang=en' : ''); }
function renderParcel() {
  $('#parcel').innerHTML = `<div id="parcelGuide">${guideNode()}</div>
    <div class="btns"><a class="primary btnlink" id="apply" href="${parcelUrl()}">📦 ${esc(MParcel.t(lang, 'apply'))}</a></div>
    <p class="s">${lang === 'en' ? 'Opens the request page. You can apply without signing in.' : '신청 페이지가 열려요. 로그인 없이도 신청할 수 있어요.'}</p>`;
}
async function handleAct(el) {
  if (el.dataset.act === 'goto-form') { location.href = parcelUrl(); return; }
  const ta = document.getElementById('reqText');
  const text = ta ? ta.value : '';
  const say = m => { const n = document.getElementById('copyMsg'); if (n) n.textContent = m; };
  if (el.dataset.act === 'copy' || (el.dataset.act === 'share' && !navigator.share)) {
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
      if (ta) { ta.focus(); ta.select(); try { ok = document.execCommand('copy'); } catch (err) { ok = false; } }
    }
    say(ok ? MParcel.t(lang, 'copied') : MParcel.t(lang, 'copyFail'));
  } else if (el.dataset.act === 'share') {
    try { await navigator.share({ text }); } catch (e) { /* 사용자가 공유를 닫은 경우 */ }
  }
}
function weekdayKo(dow) { return ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'][dow]; }
function weekdayEn(dow) { return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][dow]; }
function todayLabel() {
  const n = seoulNow();
  return lang == 'en' ? `${+n.m}.${+n.d} ${weekdayEn(n.dow)}` : `${+n.m}.${+n.d} ${weekdayKo(n.dow)}`;
}
function noticeLine() {
  const list = currentNotices();
  if (list.length) return list[0].title;
  if (!D) return L().noticeWait;
  const cut = (P && P.cutoff && P.cutoff.time) || (D.parcel_info.cutoff && D.parcel_info.cutoff.time) || '';
  const checked = String(D.meta.last_checked || '').replace(/\s*\(.*\)\s*$/, '');
  if (lang == 'en') return 'Parcel cut-off ' + cut + (checked ? ' · Parking info ' + checked : '');
  return '시외 택배 마감 ' + cut + (checked ? ' · 주차 확인 ' + checked : '');
}
let noticesRaw = null, noticeOpenId = '', noticeExpanded = false;
function pickText(v) {
  if (v == null) return '';
  if (typeof v === 'string') return v.trim();
  if (typeof v === 'object') return String((lang == 'en' ? (v.en || v.ko) : (v.ko || v.en)) || '').trim();
  return '';
}
function noticeDateValue(v) {
  if (!v) return '';
  let d = null;
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
  if (typeof v.toDate === 'function') d = v.toDate();
  else if (typeof v.seconds === 'number') d = new Date(v.seconds * 1000);
  else if (v instanceof Date) d = v;
  if (!d || isNaN(d.getTime())) return typeof v === 'string' ? v.trim() : '';
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}
function normalizeNotice(id, data) {
  if (!data || data.published === false || data.public === false || data.hidden === true) return null;
  const title = pickText(data.title) || pickText(data.subject) || pickText(data.headline);
  const body = pickText(data.body) || pickText(data.content) || pickText(data.text) || pickText(data.message);
  if (!title && !body) return null;
  const date = noticeDateValue(data.date || data.publishedAt || data.createdAt || data.updatedAt);
  return {
    id: String(id),
    title: title || body.slice(0, 42),
    body: body || title,
    date,
    badge: pickText(data.badge) || pickText(data.category) || (lang == 'en' ? 'Notice' : '공지'),
    isNew: data.isNew === true || data.new === true
  };
}
function fallbackNotices() {
  if (!D) return [];
  const en = lang == 'en';
  const cut = (P && P.cutoff && P.cutoff.time) || (D.parcel_info.cutoff && D.parcel_info.cutoff.time) || '';
  const list = [];
  const adminNotice = P && P.notice ? pickText(P.notice) : '';
  if (adminNotice) list.push({ id: 'parcel-admin', title: en ? 'Parcel notice' : '택배 공지', summary: adminNotice, body: adminNotice, date: '', badge: en ? 'Parcel' : '택배', isNew: false, clamp: true });
  list.push({
    id: 'parcel-cutoff',
    title: en ? 'Out-of-town parcel cut-off' : '시외 택배 접수 마감',
    summary: en ? 'Drop-off closes at the time below.' : '시외 택배는 아래 시각에 접수가 마감됩니다.',
    facts: [
      { k: en ? 'Cut-off' : '마감', v: cut, em: true },
      { k: en ? 'Fee basis' : '요금', v: en ? 'Items packed in a box. Over 15 kg: ask us.' : '박스(상자) 포장 기준. 15kg 초과는 상인회 문의' },
      { k: en ? 'Phone' : '문의', v: en ? '+82-42-272-8903' : '042-272-8903', em: true, tel: true }
    ],
    date: '',
    badge: en ? 'Parcel' : '택배',
    isNew: false
  });
  const park = item('parking');
  const checked = String(D.meta.last_checked || '').replace(/\s*\(.*\)\s*$/, '');
  if (park) list.push({
    id: 'parking',
    title: en ? 'Public parking guide' : '공영주차장 이용 안내',
    summary: en ? 'Lots 1 and 2 are unattended and open 24 hours.' : '제1·제2공영주차장은 24시간 무인으로 운영합니다.',
    facts: [
      { k: en ? 'Lots 1 & 2' : '제1·제2공영주차장', v: en ? 'Unattended, open 24 h. 1 hour free with a shop voucher.' : '24시간 무인 운영 (점포 이용 시 1시간 무료 할인권)' },
      { k: en ? 'Free hours' : '무료 시간', v: en ? 'Sundays and public holidays. Also free after 20:00 on weekdays and after 14:00 on Saturday.' : '일요일·공휴일 무료 / 평일 20시·토 14시 이후 무료' },
      { k: en ? 'Roadside & riverside' : '노상·천변주차장', v: en ? 'Free to use.' : '무료 이용 가능' }
    ],
    more: 'parking',
    moreLabel: en ? 'See full parking guide' : '전체 주차 안내 보기',
    date: checked,
    badge: en ? 'Parking' : '주차',
    isNew: false
  });
  list.push({
    id: 'contact',
    title: en ? 'Merchants association' : '상인회 안내',
    summary: en ? 'This guide is unofficial. Confirm important details with the association or the shop.' : '이 안내는 상인회 공식 서비스가 아닙니다. 중요한 내용은 상인회나 점포에 확인해 주세요.',
    facts: [
      { k: en ? 'Phone' : '전화', v: en ? '+82-42-272-8903' : '042-272-8903', em: true, tel: true },
      { k: en ? 'Address' : '주소', v: en ? D.meta.address_en : D.meta.address },
      { k: en ? 'Operator' : '운영', v: en ? 'Unofficial guide by Jsquare' : 'Jsquare가 운영하는 비공식 안내' }
    ],
    date: '',
    badge: en ? 'Guide' : '안내',
    isNew: false
  });
  return list;
}
function currentNotices() {
  if (noticesRaw && noticesRaw.length) {
    const rows = noticesRaw.map(([id, data]) => normalizeNotice(id, data)).filter(Boolean)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
    if (rows.length) return rows;
  }
  return fallbackNotices();
}
function noticeBadgeText(n) {
  if (!n) return lang == 'en' ? 'Notice' : '공지';
  if (n.isNew) return 'NEW';
  return n.badge || (lang == 'en' ? 'Notice' : '공지');
}
function noticeItemHTML(n, on) {
  return `<button type="button" class="notice-item${on ? ' on' : ''}" data-notice="${esc(n.id)}"><span class="notice-meta"><span class="n-badge">${esc(noticeBadgeText(n))}</span>${n.date ? `<time datetime="${esc(n.date)}">${esc(n.date)}</time>` : ''}</span><strong>${esc(n.title)}</strong></button>`;
}
function renderNotices() {
  const list = currentNotices();
  const latest = list[0];
  if ($('#noticeText')) $('#noticeText').textContent = latest ? latest.title : noticeLine();
  if ($('#noticeBadge')) $('#noticeBadge').textContent = latest ? noticeBadgeText(latest) : (lang == 'en' ? 'Notice' : '공지');
  if ($('#noticeCardTitle')) $('#noticeCardTitle').textContent = lang == 'en' ? 'Latest notices' : '최신 공지 알림';
  const all = document.querySelector('.notice-all');
  if (all) all.textContent = lang == 'en' ? 'All' : '전체';
  if ($('#noticeList')) $('#noticeList').innerHTML = list.slice(0, 3).map(n => noticeItemHTML(n, false)).join('');
  if ($('#noticeSheet') && !$('#noticeSheet').hidden) renderNoticeSheet();
}
function factValueHTML(f) {
  const text = f.em ? '<b>' + esc(f.v) + '</b>' : esc(f.v);
  if (!f.tel) return text;
  const href = String(f.v).indexOf('+82') === 0 ? 'tel:+82422728903' : 'tel:+82422728903';
  return '<a class="tel" href="' + href + '">' + text + '</a>';
}
function noticeIsLong(n) {
  const body = String(n.body || n.summary || '');
  return n.clamp || body.length > 90 || body.split('\n').length > 3;
}
function noticeDetailHTML(cur) {
  const meta = `<span class="notice-meta"><span class="n-badge">${esc(noticeBadgeText(cur))}</span>${cur.date ? `<time datetime="${esc(cur.date)}">${esc(cur.date)}</time>` : ''}</span>`;
  if (cur.facts && cur.facts.length) {
    return `<article class="notice-detail">${meta}<h3>${esc(cur.title)}</h3><p class="notice-lead">${esc(cur.summary || '')}</p><dl class="notice-facts">${cur.facts.map(f => `<div><dt>${esc(f.k)}</dt><dd>${factValueHTML(f)}</dd></div>`).join('')}</dl>${cur.more ? `<button type="button" class="notice-more" data-notice-go="${esc(cur.more)}">${esc(cur.moreLabel)}</button>` : ''}</article>`;
  }
  const body = cur.body || cur.summary || '';
  const long = noticeIsLong(cur);
  const open = !long || noticeExpanded;
  return `<article class="notice-detail">${meta}<h3>${esc(cur.title)}</h3>${cur.summary && cur.summary !== body ? `<p class="notice-lead">${esc(cur.summary)}</p>` : ''}<p class="notice-body${open ? '' : ' clamp'}">${esc(body)}</p>${long ? `<button type="button" class="notice-more" data-notice-expand>${esc(noticeExpanded ? (lang == 'en' ? 'Show less' : '접기') : (lang == 'en' ? 'Read more' : '더 보기'))}</button>` : ''}</article>`;
}
function renderNoticeSheet() {
  const list = currentNotices();
  const cur = list.find(n => n.id === noticeOpenId) || list[0];
  if (!cur) return;
  noticeOpenId = cur.id;
  $('#noticeSheetTitle').textContent = lang == 'en' ? 'Notices' : '공지';
  $('#noticeClose').setAttribute('aria-label', lang == 'en' ? 'Close notices' : '공지 닫기');
  $('#noticeSheetBody').innerHTML = noticeDetailHTML(cur) + list.map(n => noticeItemHTML(n, n.id === cur.id)).join('');
}
function openNotice(id) {
  const list = currentNotices();
  if (!list.length) return;
  const next = (!id || id === 'latest' || id === 'all') ? list[0].id : id;
  if (next !== noticeOpenId) noticeExpanded = false;
  noticeOpenId = next;
  renderNoticeSheet();
  $('#noticeSheet').hidden = false;
  $('#noticeClose').focus();
}
function closeNotice() {
  const sheet = $('#noticeSheet');
  if (sheet) sheet.hidden = true;
}
async function listenNotices() {
  const c = await cloud();
  if (!c) return;
  c.fs.onSnapshot(c.fs.collection(c.db, 'notices'), snap => {
    noticesRaw = snap.docs.map(d => [d.id, d.data()]);
    if (!noticesRaw.length) noticesRaw = null;
    renderNotices();
  }, () => { noticesRaw = null; renderNotices(); });
}
const SVG = {
  chat: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 16.2V7.8A2.8 2.8 0 0 1 7.8 5h8.4A2.8 2.8 0 0 1 19 7.8v5.1a2.8 2.8 0 0 1-2.8 2.8H9.2L5 18.4z"/></svg>',
  home: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11.2 12 4l8 7.2"/><path d="M7 10.2V20h10v-9.8"/></svg>',
  box: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 7.5 12 3.5l8.5 4v9L12 20.5l-8.5-4v-9z"/><path d="M12 12 3.5 7.5M12 12l8.5-4.5M12 12v8.5"/></svg>',
  pin: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s6-5.1 6-10a6 6 0 1 0-12 0c0 4.9 6 10 6 10z"/><circle cx="12" cy="11" r="2.1"/></svg>',
  game: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7.2" height="7.2" rx="2"/><rect x="13.8" y="3" width="7.2" height="7.2" rx="2"/><rect x="3" y="13.8" width="7.2" height="7.2" rx="2"/><rect x="13.8" y="13.8" width="7.2" height="7.2" rx="2"/></svg>'
};
function badge(kind) { return `<span class="tile-badge ${kind}" aria-hidden="true">${SVG[kind === 'ai' ? 'chat' : kind === 'parcel' ? 'box' : kind === 'park' ? 'pin' : 'game']}</span>`; }
function setNavGlyph() {
  const b = $('#navHome');
  if (!b) return;
  b.innerHTML = onHome() ? SVG.chat : SVG.home;
  b.setAttribute('aria-label', onHome() ? L().chatOpen : L().homeBack);
}
function closeMenu() {
  const p = $('#menuPanel');
  if (!p) return;
  p.hidden = true;
  const b = $('#menuBtn');
  if (b) b.setAttribute('aria-expanded', 'false');
}
function openMenu() {
  renderMenu();
  $('#menuPanel').hidden = false;
  $('#menuBtn').setAttribute('aria-expanded', 'true');
  $('#menuClose').focus();
}
function renderMenu() {
  if (!D) return;
  const extras = [
    ['chat', '💬 ' + L().chatTitle],
    ['parcel_apply', '📦 ' + L().parcelApply],
    ['parcel', '📦 ' + T(item('parcel').label)],
    ['timeline', '📜 ' + L().timeline],
    ['stores', '🏪 ' + SL().quick],
    ['games', '🎮 ' + T(item('games').label)]
  ];
  const seen = new Set(extras.map(x => x[0]));
  const rest = D.items.filter(i => !seen.has(i.id) && i.id !== 'parcel_apply').map(i => [i.id, i.icon + ' ' + T(i.label)]);
  $('#menuList').innerHTML = extras.concat(rest).map(([id, label]) => `<button type="button" data-nav="${esc(id)}">${esc(label)}</button>`).join('')
    + `<a href="merchant.html">${esc(L().merchant)}</a>`
    + `<a href="admin.html?lang=${lang === 'en' ? 'en' : 'ko'}">${esc(L().admin)}</a>`;
}
function renderHome() {
  const n = seoulNow();
  const dateEl = $('#todayDate');
  if (dateEl) {
    dateEl.dateTime = n.y + '-' + n.m + '-' + n.d;
    dateEl.textContent = todayLabel();
  }
  renderNotices();
  if ($('#brandTitle')) $('#brandTitle').textContent = L().brand;
  if ($('#brandSub')) $('#brandSub').textContent = L().brandSub;
  const ai = document.querySelector('.tile-ai');
  if (ai) ai.innerHTML = `${badge('ai')}<span class="tile-kicker">${esc(L().aiKicker)}</span><strong>${esc(L().ai)}</strong><span class="tile-desc">${esc(L().aiDesc)}</span>`;
  const pc = document.querySelector('.tile-parcel');
  if (pc) pc.innerHTML = `<span class="tile-copy"><strong>${esc(L().parcelTile)}</strong><span class="tile-desc">${esc(L().parcelDesc)}</span></span>${badge('parcel')}`;
  const pk = document.querySelector('.tile-park');
  if (pk) pk.innerHTML = `${badge('park')}<strong>${esc(L().parkTile)}</strong>`;
  const gm = document.querySelector('.tile-game');
  if (gm) gm.innerHTML = `${badge('game')}<strong>${esc(L().gameTile)}</strong><span class="tile-desc">${esc(L().gameDesc)}</span>`;
  const strip = document.querySelectorAll('.strip [data-nav], .strip a');
  if (strip[0]) strip[0].textContent = L().archive;
  if (strip[1]) strip[1].textContent = L().foreign;
  if (strip[2]) strip[2].textContent = L().merchant;
  document.querySelectorAll('.home-tabs [data-htab]').forEach(b => {
    b.textContent = b.dataset.htab === 'news' ? L().news : L().find;
  });
  if ($('#homeBackBtn')) $('#homeBackBtn').textContent = L().homeBackBtn;
  if ($('#menuTitle')) $('#menuTitle').textContent = L().menuTitle;
  if ($('#menuBtn')) $('#menuBtn').setAttribute('aria-label', L().menu);
  if ($('#menuClose')) $('#menuClose').setAttribute('aria-label', L().menuClose);
  setNavGlyph();
  renderHomeNews();
  renderHomeFind();
  renderPromo();
}
function renderHomeNews() {
  const box = $('#homeNews');
  if (!box || !D) return;
  const opened = D.timeline.find(e => e.year === '1967');
  const modern = D.timeline.find(e => e.year === '2005');
  const lines = [];
  if (opened) lines.push((lang == 'en' ? opened.text.en : opened.text.ko) + ' (' + opened.year + ')');
  if (modern) lines.push((lang == 'en' ? modern.text.en : modern.text.ko) + ' (' + modern.year + ')');
  lines.push(lang == 'en' ? 'Address: ' + D.meta.address_en : '주소: ' + D.meta.address);
  lines.push(lang == 'en' ? 'Merchants association: +82-42-272-8903' : '상인회: ' + D.meta.phone);
  if (D.meta.last_checked) lines.push(lang == 'en' ? 'Parking last checked: ' + D.meta.last_checked : '주차 안내 최종 확인: ' + D.meta.last_checked);
  const cut = (P && P.cutoff && P.cutoff.time) || D.parcel_info.cutoff.time;
  lines.push(lang == 'en' ? 'Out-of-town parcel cut-off: ' + cut : '시외 택배 접수 마감: ' + cut);
  box.innerHTML = '<h2>' + esc(L().news) + '</h2>' + lines.map(s => '<p>' + esc(s) + '</p>').join('')
    + '<p class="s">' + esc(lang == 'en' ? D.disclaimer.en : D.disclaimer.ko) + '</p>';
}
function renderHomeFind() {
  const box = $('#homeFind');
  if (!box || !D) return;
  const ids = D.items.filter(i => i.quick && i.id !== 'parcel_apply').map(i => i.id);
  const btns = ids.map(id => {
    const it = item(id);
    return `<button type="button" data-nav="${esc(id)}"><span class="find-ico" aria-hidden="true">${it.icon}</span><span>${esc(T(it.label))}</span></button>`;
  }).join('') + `<button type="button" data-nav="stores"><span class="find-ico" aria-hidden="true">🏪</span><span>${esc(SL().quick)}</span></button>`;
  box.innerHTML = '<h2>' + esc(L().find) + '</h2><div class="home-find">' + btns + '</div>';
}
function renderPromo() {
  const a = $('#promoBanner');
  if (!a || !D) return;
  a.href = MParcel.safeUrl(D.meta.map_url, ['https:']) || '#';
  $('#promoAddr').textContent = lang == 'en' ? D.meta.address_en : D.meta.address;
  $('#promoNote').textContent = L().promoNote;
  a.querySelector('b').textContent = L().promo;
}
function applyLang() {
  document.documentElement.lang = lang;
  document.querySelectorAll('.langs button').forEach(b => b.classList.toggle('on', b.dataset.lang == lang));
  if ($('#badge')) $('#badge').textContent = L().badge;
  if ($('#appName')) $('#appName').textContent = lang == 'en' ? 'Munchang Market Helper' : D.meta.name;
  $('#q').placeholder = L().ph;
  $('#ask button').textContent = L().send;
  $('#tabChat span').textContent = L().chat;
  $('#tabParcel span').textContent = L().parcel;
  $('#tabTl span').textContent = L().tl;
  $('#disc').innerHTML = fmtLine('ⓘ ' + (lang == 'en' ? D.disclaimer.en : D.disclaimer.ko) + (lang == 'en' ? ' Operator: Jsquare.' : ' 운영: ' + D.meta.operator))
    + '<a class="adminlink" href="admin.html?lang=' + (lang === 'en' ? 'en' : 'ko') + '">' + (lang === 'en' ? 'Admin' : '관리') + '</a>';
  renderQuick();
  renderTl();
  renderParcel();
  renderHome();
  if (!$('#menuPanel').hidden) renderMenu();
}
function cloud() {
  if (cloudP) return cloudP;
  cloudP = (async () => {
    if (!MParcel.firebaseReady()) return null;
    try {
      const { initializeApp } = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js');
      const fs = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
      const app = initializeApp(window.FIREBASE_CONFIG);
      const db = fs.getFirestore(app);
      if (['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('emu')) fs.connectFirestoreEmulator(db, '127.0.0.1', 8080);
      return { db, fs };
    } catch (e) { return null; }
  })();
  return cloudP;
}
document.addEventListener('click', e => {
  const act = e.target.closest('[data-act]');
  if (act && act.dataset.act !== 'sms') { e.preventDefault(); handleAct(act); return; }
  if (e.target.closest('#noticeClose') || e.target.id === 'noticeSheet') { closeNotice(); return; }
  if (e.target.closest('[data-notice-expand]')) { noticeExpanded = !noticeExpanded; renderNoticeSheet(); return; }
  const noticeGo = e.target.closest('[data-notice-go]');
  if (noticeGo) { closeNotice(); goNav(noticeGo.dataset.noticeGo); return; }
  const noticeBtn = e.target.closest('[data-notice]');
  if (noticeBtn) { e.preventDefault(); openNotice(noticeBtn.dataset.notice); return; }
  const nav = e.target.closest('[data-nav]');
  if (nav) { e.preventDefault(); goNav(nav.dataset.nav); return; }
  const htab = e.target.closest('[data-htab]');
  if (htab) {
    document.querySelectorAll('[data-htab]').forEach(b => { const on = b === htab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    $('#homeNews').hidden = htab.dataset.htab !== 'news';
    $('#homeFind').hidden = htab.dataset.htab !== 'find';
    return;
  }
  if (e.target.closest('#menuBtn')) { openMenu(); return; }
  if (e.target.closest('#menuClose') || e.target.id === 'menuPanel') { closeMenu(); return; }
  if (e.target.closest('#navHome') || e.target.closest('#homeBackBtn')) {
    if (onHome()) goNav('chat'); else showHome();
    return;
  }
  const fbOpen = e.target.closest('[data-fb-open]');
  if (fbOpen) { e.preventDefault(); if (!fbOpen.disabled) openFeedbackBox(fbOpen); return; }
  const fbSend = e.target.closest('[data-fb-send]');
  if (fbSend) { e.preventDefault(); sendChatFeedback(fbSend); return; }
  const fbCancel = e.target.closest('[data-fb-cancel]');
  if (fbCancel) { e.preventDefault(); closeFeedbackBox(fbCancel); return; }
  const g = e.target.closest('[data-go]');
  if (g) { if (!g.closest('.me')) add(esc(g.textContent), 'me'); show(g.dataset.go); }
  const l = e.target.closest('[data-lang]');
  if (l) {
    lang = l.dataset.lang;
    applyLang();
    if (onHome()) return;
    $('#chat').innerHTML = '';
    greet();
  }
});
$('#tabChat').onclick = () => setTab('chat');
$('#tabParcel').onclick = () => setTab('parcel');
$('#tabTl').onclick = () => setTab('tl');
$('#ask').onsubmit = e => { e.preventDefault(); const v = $('#q').value.trim(); if (v) { answer(v); $('#q').value = ''; } };
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  const note = e.target.closest && e.target.closest('.fb-note');
  if (!note) return;
  e.preventDefault();
  const send = note.closest('.fb-box') && note.closest('.fb-box').querySelector('[data-fb-send]');
  if (send) sendChatFeedback(send);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeNotice(); closeMenu(); } });
window.addEventListener('hashchange', () => {
  if (!D) return;
  const h = location.hash.slice(1);
  if (!h || h === 'home') { if (!onHome()) showHome(); return; }
  enterApp();
  if (!$('#chat').children.length) greet();
  show(h);
});
window.addEventListener('storage', e => {
  if (e.key === MParcel.KEYS.settings && !cloudLive) {
    P = MParcel.merge(D.parcel_info, MParcel.loadJSON(MParcel.KEYS.settings, null));
    refreshGuide();
  }
});
try { localStorage.removeItem(MParcel.KEYS.apps); } catch (e) { /* 예전 버전이 이 기기에 남긴 신청서(개인정보) 삭제 */ }
renderHome();
fetch('data.json').then(r => r.json()).then(async d => {
  D = d;
  P = MParcel.merge(d.parcel_info, MParcel.loadJSON(MParcel.KEYS.settings, null));
  applyLang();
  const h = location.hash.slice(1);
  if (h && h !== 'home') {
    enterApp();
    greet();
    show(h);
  } else showHome();
  const c = await cloud();
  if (!c) return;
  c.fs.onSnapshot(c.fs.doc(c.db, 'settings', 'parcel'), snap => {
    if (!snap.exists()) return;
    cloudLive = true;
    P = MParcel.merge(D.parcel_info, snap.data());
    refreshGuide();
    if (onHome()) renderHome();
  }, () => {});
  listenNotices();
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
