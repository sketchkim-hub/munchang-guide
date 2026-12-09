let D, P, lang = new URLSearchParams(location.search).get('lang') || 'ko', cloudLive = false, cloudP = null;
const $ = s => document.querySelector(s);
const UI = {
  ko: { badge: '비공식', ph: '궁금한 걸 적어 주세요 (예: 주차)', send: '보내기', chat: '안내', parcel: '택배', tl: '연표', home: '처음으로', map: '지도 보기', timeline: '연표', report: '정보가 틀렸어요', reportMsg: '오류 제보 기능은 준비 중이에요. 상인회(042-272-8903)에 알려 주세요.', tlHead: '시대별 연표', disputed: '출처 불일치·확인 필요', src: '출처' },
  en: { badge: 'Unofficial', ph: 'Ask a question (e.g. parking)', send: 'Send', chat: 'Guide', parcel: 'Parcels', tl: 'Timeline', home: 'Main menu', map: 'Map', timeline: 'Timeline', report: 'Report an error', reportMsg: 'Error reporting is coming soon. Please call +82-42-272-8903.', tlHead: 'Timeline', disputed: 'Sources differ — to be confirmed', src: 'Source' }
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
function guideNode() { return MParcel.guideHTML(P, lang, seoulNow(), D.meta.phone); }
function refreshGuide() {
  const html = guideNode();
  const g = document.getElementById('parcelGuide');
  if (g) g.innerHTML = html;
  document.querySelectorAll('.parcel-live').forEach(el => { el.innerHTML = html; });
}
function showParcel(focusForm) {
  if (focusForm) { location.href = parcelUrl(); return; }
  add(`<div class="parcel-live">${guideNode()}</div><div class="btns">${btn('parcel_apply', MParcel.t(lang, 'apply'))}${btn('contact', T(item('contact').label))}${btn('home', L().home)}${btn('report', L().report)}</div>`);
  setTab('parcel');
  const el = document.getElementById('parcel');
  if (el) el.scrollTop = 0;
}
function show(id) {
  if (id == 'home') return greet();
  if (id == 'timeline') return setTab('tl');
  if (id == 'map') { window.open(D.meta.map_url, '_blank'); return; }
  if (id == 'report') return add(fmtLine(L().reportMsg));
  if (id == 'parcel' || id == 'parcel_apply') return showParcel(id == 'parcel_apply');
  const it = item(id); if (!it) return;
  const lines = lang == 'ko' || lang == 'en' ? T(it.answer) : it.answer.ko;
  const pre = (lang == 'zh' || lang == 'ja') ? fmtLine(T(D.greeting)) : '';
  const b = it.buttons.map(x => btn(x, x == 'map' ? L().map : x == 'timeline' ? L().timeline : T(item(x).label))).join('') + btn('home', L().home) + btn('report', L().report);
  add(pre + lines.map(fmtLine).join('') + `<div class="btns">${b}</div>`);
}
function greet() { add(fmtLine(T(D.greeting))); }
function answer(q) {
  add(esc(q), 'me');
  const s = q.toLowerCase();
  let best = null, sc = 0;
  for (const it of D.items) {
    const n = it.keywords.filter(k => s.includes(k.toLowerCase())).reduce((a, k) => a + k.length, 0);
    if (n > sc) { sc = n; best = it; }
  }
  if (/연표|timeline/.test(s)) return show('timeline');
  best ? show(best.id) : add(fmtLine(T(D.fallback)) + `<div class="btns">${btn('contact', T(item('contact').label))}</div>`);
}
function renderQuick() { $('#quick').innerHTML = D.items.filter(i => i.quick).map(i => `<button type="button" data-go="${i.id}">${i.icon}<br>${esc(T(i.label))}</button>`).join(''); }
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
function applyLang() {
  document.documentElement.lang = lang;
  document.querySelectorAll('.langs button').forEach(b => b.classList.toggle('on', b.dataset.lang == lang));
  $('#badge').textContent = L().badge;
  $('#appName').textContent = lang == 'en' ? 'Munchang Market Helper' : D.meta.name;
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
}
function cloud() {
  if (cloudP) return cloudP;
  cloudP = (async () => {
    if (!MParcel.firebaseReady()) return null;
    try {
      const { initializeApp } = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js');
      const fs = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
      const app = initializeApp(window.FIREBASE_CONFIG);
      return { db: fs.getFirestore(app), fs };
    } catch (e) { return null; }
  })();
  return cloudP;
}
document.addEventListener('click', e => {
  const act = e.target.closest('[data-act]');
  if (act && act.dataset.act !== 'sms') { e.preventDefault(); handleAct(act); return; }
  const g = e.target.closest('[data-go]');
  if (g) { if (!g.closest('.me')) add(esc(g.textContent), 'me'); show(g.dataset.go); }
  const l = e.target.closest('[data-lang]');
  if (l) { lang = l.dataset.lang; applyLang(); $('#chat').innerHTML = ''; greet(); }
});
$('#tabChat').onclick = () => setTab('chat');
$('#tabParcel').onclick = () => setTab('parcel');
$('#tabTl').onclick = () => setTab('tl');
$('#ask').onsubmit = e => { e.preventDefault(); const v = $('#q').value.trim(); if (v) { answer(v); $('#q').value = ''; } };
window.addEventListener('storage', e => {
  if (e.key === MParcel.KEYS.settings && !cloudLive) {
    P = MParcel.merge(D.parcel_info, MParcel.loadJSON(MParcel.KEYS.settings, null));
    refreshGuide();
  }
});
try { localStorage.removeItem(MParcel.KEYS.apps); } catch (e) { /* 예전 버전이 이 기기에 남긴 신청서(개인정보) 삭제 */ }
fetch('data.json').then(r => r.json()).then(async d => {
  D = d;
  P = MParcel.merge(d.parcel_info, MParcel.loadJSON(MParcel.KEYS.settings, null));
  applyLang();
  greet();
  const h = location.hash.slice(1);
  if (h) show(h);
  const c = await cloud();
  if (!c) return;
  c.fs.onSnapshot(c.fs.doc(c.db, 'settings', 'parcel'), snap => {
    if (!snap.exists()) return;
    cloudLive = true;
    P = MParcel.merge(D.parcel_info, snap.data());
    refreshGuide();
  }, () => {});
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
