'use strict';
// 상인 전용 화면: 로그인·가입(직접 신청 또는 초대코드) → 승인되면 가게 소개·메뉴·사진·연락처·음성 소개를 고친다.
(function () {
  const M = window.MStore, esc = M.esc;
  const root = document.getElementById('mRoot');
  const qs = new URLSearchParams(location.search);
  let fb = null, user = null, me = undefined, store = null, products = [], mode = 'login', tab = 'intro', view = { k: 'home' }, unsubs = [], info = '';
  let invitePrefill = { store: (qs.get('store') || '').trim(), code: (qs.get('code') || qs.get('invite') || '').trim() };
  const authGuard = M.makeAuthGuard();
  if (invitePrefill.store || invitePrefill.code) mode = 'invite';
  let rec = null, recChunks = [], recTimer = null, recLeft = M.VOICE_SECS, recBlob = null, recUrl = '', voicePreview = null, storePhotos = {};
  const paint = h => { root.innerHTML = h; };
  const toTop = () => { window.scrollTo(0, 0); root.scrollTop = 0; };
  function clear() { unsubs.forEach(f => { try { f(); } catch (e) {} }); unsubs = []; }
  function msgBox(m) { return m ? '<p class="okmsg" role="status">' + esc(m) + '</p>' : ''; }
  function stopRec() {
    if (recTimer) { clearInterval(recTimer); recTimer = null; }
    if (rec && rec.state !== 'inactive') { try { rec.stop(); } catch (e) {} }
    rec = null;
  }
  function render() {
    if (!fb) return paint('<p>불러오는 중…</p>');
    if (!user) return paint(authView());
    if (me === undefined) return paint('<p>확인 중…</p>');
    if (me === null) return paint(applyView());
    if (me.status === 'pending') return paint(topBar() + '<div class="bigcard"><h2>⏳ 승인을 기다리고 있어요</h2><p>가입 신청이 들어갔어요. 관리자가 <b>' + esc(me.phone) + '</b> 번호로 확인 전화를 드린 뒤 승인해요.</p><p>승인되면 이 화면이 저절로 바뀌어요. 창을 닫았다가 나중에 다시 들어와도 돼요.</p></div>' + infoEdit());
    if (me.status === 'rejected') return paint(topBar() + '<div class="bigcard"><h2>승인되지 않았어요</h2><p>문창시장 상인회(<a class="tel" href="tel:+82422728903">042-272-8903</a>)나 관리자에게 문의해 주세요.</p></div>');
    if (me.status === 'approved') {
      if (!store) return paint(topBar() + '<p>우리 가게 정보를 불러오는 중…</p>');
      if (view.k === 'product') return productView();
      return paint(topBar() + homeView());
    }
    paint(topBar() + '<p>알 수 없는 상태예요. 관리자에게 문의해 주세요.</p>');
  }
  function topBar() {
    return '<div class="acct"><span>' + esc(user.email || '') + ' 로그인 중</span><button type="button" data-logout>로그아웃</button></div>';
  }
  function authView() {
    const login = mode === 'login', invite = mode === 'invite';
    return '<div class="mtabs"><button type="button" data-mode="login" class="' + (login ? 'on' : '') + '">로그인</button>'
      + '<button type="button" data-mode="invite" class="' + (invite ? 'on' : '') + '">초대코드 가입</button>'
      + '<button type="button" data-mode="signup" class="' + (!login && !invite ? 'on' : '') + '">상인 가입</button></div>'
      + msgBox(info)
      + (login
        ? '<form id="mLogin"><h2>상인 로그인</h2>'
          + '<label class="fld">이메일<input id="mEmail" type="email" autocomplete="username" required></label>'
          + '<label class="fld">비밀번호<input id="mPw" type="password" autocomplete="current-password" required></label>'
          + '<p class="err" id="mErr" role="alert"></p><button class="primary big" type="submit">로그인</button>'
          + '<p><button type="button" class="ghost" data-reset>비밀번호를 잊었어요</button></p></form>'
        : invite
          ? '<form id="mInvite"><h2>초대코드로 가입</h2>'
            + '<p class="s">관리자가 드린 종이 카드의 계정 ID와 1회용 초대코드를 적어 주세요. QR을 찍으면 칸이 채워져요.</p>'
            + '<label class="fld">점포 계정 ID *<input id="iStore" maxlength="40" value="' + esc(invitePrefill.store) + '" placeholder="예: mc001" required></label>'
            + '<label class="fld">1회용 초대코드 *<input id="iCode" maxlength="20" value="' + esc(invitePrefill.code) + '" placeholder="예: ABCDE-23456" autocomplete="one-time-code" required></label>'
            + '<label class="fld">이름 *<input id="sName" maxlength="40" autocomplete="name" required></label>'
            + '<label class="fld">휴대폰 번호 *<input id="sPhone" type="tel" inputmode="tel" maxlength="20" autocomplete="tel" placeholder="010-0000-0000" required></label>'
            + '<label class="fld">이메일 * (로그인할 때 써요)<input id="mEmail" type="email" autocomplete="username" required></label>'
            + '<label class="fld">비밀번호 * (8자 이상, 공백 없이)<input id="mPw" type="password" autocomplete="new-password" minlength="8" required></label>'
            + '<label class="fld">비밀번호 다시<input id="mPw2" type="password" autocomplete="new-password" minlength="8" required></label>'
            + '<p class="s">8자 이상, 공백 없이, 너무 쉬운 비밀번호는 쓸 수 없어요. 예전에 6자로 가입한 계정은 그대로 로그인할 수 있어요.</p>'
            + '<div class="privacy"><b>개인정보 안내</b><ul><li>모으는 것: 이름, 휴대폰 번호, 이메일</li><li>쓰는 곳: 상인 본인 확인과 가게 관리에만 써요.</li><li>볼 수 있는 사람: 본인과 관리자만</li></ul></div>'
            + '<label class="check big"><input type="checkbox" id="sAgree" required> 위 내용에 동의해요</label>'
            + '<p class="err" id="mErr" role="alert"></p><button class="primary big" type="submit">초대코드로 가입하기</button></form>'
          : '<form id="mSignup"><h2>상인 가입</h2><p class="s">문창시장에서 가게를 하시는 분만 가입해 주세요. 관리자가 전화로 확인한 뒤 승인해요. 초대 카드가 있으면 ‘초대코드 가입’이 더 빨라요.</p>'
            + '<label class="fld">이름 *<input id="sName" maxlength="40" autocomplete="name" required></label>'
            + '<label class="fld">가게 이름 *<input id="sStore" maxlength="60" required></label>'
            + '<label class="fld">휴대폰 번호 *<input id="sPhone" type="tel" inputmode="tel" maxlength="20" autocomplete="tel" placeholder="010-0000-0000" required></label>'
            + '<label class="fld">이메일 * (로그인할 때 써요)<input id="mEmail" type="email" autocomplete="username" required></label>'
            + '<label class="fld">비밀번호 * (8자 이상, 공백 없이)<input id="mPw" type="password" autocomplete="new-password" minlength="8" required></label>'
            + '<label class="fld">비밀번호 다시<input id="mPw2" type="password" autocomplete="new-password" minlength="8" required></label>'
            + '<p class="s">8자 이상, 공백 없이, 너무 쉬운 비밀번호는 쓸 수 없어요. 예전에 6자로 가입한 계정은 그대로 로그인할 수 있어요.</p>'
            + '<div class="privacy"><b>개인정보 안내</b><ul><li>모으는 것: 이름, 가게 이름, 휴대폰 번호, 이메일</li><li>쓰는 곳: 상인 본인 확인과 승인 연락에만 써요. 손님 화면에는 보이지 않아요.</li><li>볼 수 있는 사람: 본인과 관리자만</li></ul></div>'
            + '<label class="check big"><input type="checkbox" id="sAgree" required> 위 내용에 동의해요</label>'
            + '<p class="err" id="mErr" role="alert"></p><button class="primary big" type="submit">가입 신청</button></form>');
  }
  function applyView() {
    return topBar() + '<form id="mApply"><h2>상인 가입 신청</h2><p>이 계정으로 상인 신청을 해 주세요. 관리자가 전화로 확인한 뒤 승인해요. 초대코드가 있으면 아래에 적어 바로 연결할 수 있어요.</p>'
      + '<label class="fld">이름 *<input id="sName" maxlength="40" required></label>'
      + '<label class="fld">가게 이름 *<input id="sStore" maxlength="60" required></label>'
      + '<label class="fld">휴대폰 번호 *<input id="sPhone" type="tel" inputmode="tel" maxlength="20" required></label>'
      + '<label class="check big"><input type="checkbox" id="sAgree" required> 이름·가게 이름·휴대폰 번호를 본인 확인과 승인 연락에만 쓰는 데 동의해요 (본인과 관리자만 볼 수 있어요)</label>'
      + '<p class="err" id="mErr" role="alert"></p><button class="primary big" type="submit">가입 신청</button></form>'
      + '<form id="mInviteLater" class="bigcard"><h3>초대코드로 바로 연결</h3>'
      + '<label class="fld">점포 계정 ID<input id="iStore" maxlength="40" value="' + esc(invitePrefill.store) + '"></label>'
      + '<label class="fld">1회용 초대코드<input id="iCode" maxlength="20" value="' + esc(invitePrefill.code) + '"></label>'
      + '<label class="fld">이름<input id="lateName" maxlength="40"></label>'
      + '<label class="fld">휴대폰 번호<input id="latePhone" type="tel" maxlength="20"></label>'
      + '<p class="err" id="lateErr" role="alert"></p><button class="primary big" type="submit">초대코드로 연결</button></form>';
  }
  function infoEdit() {
    return '<details class="guidebox"><summary>가입 정보 고치기</summary><form id="mInfo">'
      + '<label class="fld">이름<input id="sName" maxlength="40" value="' + esc(me.name) + '"></label>'
      + '<label class="fld">가게 이름<input id="sStore" maxlength="60" value="' + esc(me.storeName) + '"></label>'
      + '<label class="fld">휴대폰 번호<input id="sPhone" type="tel" maxlength="20" value="' + esc(me.phone) + '"></label>'
      + '<p class="err" id="mErr" role="alert"></p><button class="primary big" type="submit">저장</button></form></details>';
  }
  function tabsHTML() {
    const items = [['intro', '점포소개'], ['menu', '메뉴·가격'], ['photo', '사진'], ['contact', '연락처'], ['voice', '음성 소개']];
    return '<div class="mtabs wrap">' + items.map(([k, label]) => '<button type="button" data-tab="' + k + '" class="' + (tab === k ? 'on' : '') + '">' + label + '</button>').join('') + '</div>';
  }
  function consentBox() {
    return '<label class="check big"><input type="checkbox" id="mConsent"' + (store.consent ? ' checked' : '') + '> 우리 가게 소개·메뉴·사진·연락처·음성 소개를 손님 안내에 싣는 데 동의해요</label>'
      + '<p class="s">' + (store.consent ? (store.published ? '✅ 지금 챗봇 손님 화면에 보이고 있어요.' : '동의는 되어 있어요. 관리자가 공개하면 손님에게 보여요.') : '동의하기 전에는 손님 화면에 가게가 나오지 않아요.') + '</p>';
  }
  function homeView() {
    return msgBox(info) + '<h2>🏪 ' + esc(store.name) + '</h2>' + consentBox() + tabsHTML()
      + (tab === 'intro' ? introTab() : tab === 'menu' ? menuTab() : tab === 'photo' ? photoTab() : tab === 'contact' ? contactTab() : voiceTab());
  }
  function introTab() {
    return '<form id="mIntro" class="bigcard"><h3>점포소개</h3><p class="s">손님이 처음 보는 가게 이야기예요. 큰 칸에 천천히 적어 주세요.</p>'
      + M.introFields(store) + '<p class="err" id="mErr" role="alert"></p>'
      + '<div class="sticky-save"><button class="primary big" type="submit">소개 저장하기</button></div></form>';
  }
  function menuTab() {
    const list = products.length ? products.map(p => M.productCard(store.id, p.id, p,
      '<button type="button" class="bigbtn" data-edit="' + esc(p.id) + '">✏️ 고치기</button>'
      + '<button type="button" class="bigbtn ' + (p.available === false ? 'onbtn' : 'offbtn') + '" data-toggle="' + esc(p.id) + '">' + (p.available === false ? '다시 팔기' : '품절로 바꾸기') + '</button>')).join('')
      : '<p class="bigcard">아직 올린 메뉴가 없어요. 아래 ‘새 메뉴 올리기’를 눌러 주세요.</p>';
    return '<h3>메뉴·가격</h3><button type="button" class="primary big" data-new>＋ 새 메뉴 올리기</button><div id="mList">' + list + '</div>';
  }
  function photoTab() {
    const slots = M.STORE_PHOTO_IDS.map((id, i) => {
      const url = M.safePhoto(storePhotos[id] || '');
      return '<div class="photo-box" data-cover="' + id + '"><p><b>가게 사진 ' + (i + 1) + '</b></p>'
        + '<img class="pprev"' + (url ? ' src="' + url + '"' : ' hidden') + ' alt="가게 사진 미리보기">'
        + '<p class="nophoto"' + (url ? ' hidden' : '') + '>사진 없음</p>'
        + '<label class="bigbtn filebtn">📷 사진 찍기·고르기<input type="file" accept="image/*" data-cover-file="' + id + '" hidden></label>'
        + '<button type="button" class="ghost" data-cover-del="' + id + '"' + (url ? '' : ' hidden') + '>사진 빼기</button></div>';
    }).join('');
    return '<div class="bigcard"><h3>가게 사진</h3><p class="s">가게 앞이나 대표 사진을 올려 주세요. 휴대폰에서 자동으로 작게 줄여요. 메뉴 사진은 ‘메뉴·가격’에서 메뉴마다 올릴 수 있어요.</p>'
      + slots + '<p class="s photo-msg" role="status"></p><p class="err" id="mErr" role="alert"></p></div>';
  }
  function contactTab() {
    return '<form id="mContact" class="bigcard"><h3>연락처</h3><p class="s">손님이 전화하거나 가게를 찾을 때 보여 줄 내용이에요.</p>'
      + M.contactFields(store) + '<p class="err" id="mErr" role="alert"></p>'
      + '<div class="sticky-save"><button class="primary big" type="submit">연락처 저장하기</button></div></form>';
  }
  function voiceTab() {
    const has = !!(voicePreview && voicePreview.data) || store.hasVoice;
    return '<div class="bigcard voicebox"><h3>🎙️ 점포주 음성 가게 소개</h3>'
      + '<p class="s">사장님 목소리로 가게를 소개해 주세요. 최대 ' + M.VOICE_SECS + '초까지 녹음할 수 있어요.</p>'
      + '<p class="countdown" id="voiceCount">' + (rec ? recLeft + '초 남음' : (has ? '저장된 소개가 있어요' : '아직 녹음하지 않았어요')) + '</p>'
      + '<div class="btns voice-btns">'
      + '<button type="button" class="primary big" data-rec-start' + (rec ? ' hidden' : '') + '>녹음 시작</button>'
      + '<button type="button" class="bigbtn offbtn" data-rec-stop' + (rec ? '' : ' hidden') + '>녹음 중지</button>'
      + '<button type="button" class="bigbtn" data-rec-play' + (has ? '' : ' hidden') + '>미리 듣기</button>'
      + '<button type="button" class="bigbtn" data-rec-again>다시 녹음</button>'
      + '<button type="button" class="bigbtn" data-rec-save' + (recBlob || (voicePreview && voicePreview.dirty) ? '' : ' hidden') + '>녹음 저장</button>'
      + '<button type="button" class="ghost" data-rec-del' + (has ? '' : ' hidden') + '>음성 소개 삭제</button></div>'
      + '<audio id="voicePlay" controls hidden></audio>'
      + '<label class="bigbtn filebtn">음성 파일 올리기 (mp3, m4a, wav)<input type="file" accept="audio/*" id="voiceFile" hidden></label>'
      + '<p class="s" id="voiceMsg" role="status">아이폰·안드로이드 모두에서 들리도록 저장할 때 소리를 다듬어요.</p>'
      + '<p class="err" id="mErr" role="alert"></p></div>';
  }
  async function productView() {
    const p = view.isNew ? null : products.find(x => x.id === view.pid);
    paint(topBar() + '<p><button type="button" data-home>← 메뉴 목록</button></p>' + M.productForm(p, '', { pid: view.pid, isNew: view.isNew }));
    const form = root.querySelector('.pform');
    M.bindProductForm(form);
    if (p && p.hasPhoto) {
      const url = await M.loadPhoto(fb, store.id, p.id);
      const img = form.querySelector('.pprev');
      if (url && img && !img.getAttribute('src')) { img.src = url; img.hidden = false; form.querySelector('.nophoto').hidden = true; form.querySelector('[data-photo-del]').hidden = false; }
    }
  }
  function afterPaint() {
    const l = document.getElementById('mList'); if (l) M.fillThumbs(fb, l);
    if (tab === 'photo' && store) loadCovers();
    if (tab === 'voice' && store) loadVoice();
  }
  async function loadCovers() {
    if (!fb || !store) return;
    for (const id of M.STORE_PHOTO_IDS) storePhotos[id] = await M.loadPhoto(fb, store.id, id);
    if (tab !== 'photo' || view.k !== 'home') return;
    M.STORE_PHOTO_IDS.forEach(id => {
      const box = root.querySelector('[data-cover="' + id + '"]');
      if (!box) return;
      const url = M.safePhoto(storePhotos[id] || '');
      const img = box.querySelector('.pprev');
      img.hidden = !url; if (url) img.src = url; else img.removeAttribute('src');
      box.querySelector('.nophoto').hidden = !!url;
      box.querySelector('[data-cover-del]').hidden = !url;
    });
  }
  async function loadVoice() {
    if (!fb || !store) return;
    const v = await M.loadAudio(fb, store.id);
    if (v) voicePreview = { ...v, dirty: false };
    const play = document.getElementById('voicePlay');
    if (play && voicePreview && voicePreview.data) { play.src = voicePreview.data; }
  }
  // ---------- 데이터 ----------
  function watchMe() {
    clear();
    const { fs, db } = fb;
    unsubs.push(fs.onSnapshot(fs.doc(db, 'merchants', user.uid), snap => {
      const prev = me && me.status + '/' + (me.storeId || '');
      me = snap.exists() ? snap.data() : null;
      const now = me && me.status + '/' + (me.storeId || '');
      if (prev !== now) watchStore();
      render(); afterPaint();
    }, () => { me = null; render(); }));
  }
  let storeUnsubs = [];
  function watchStore() {
    storeUnsubs.forEach(f => { try { f(); } catch (e) {} });
    storeUnsubs = []; store = null; products = []; storePhotos = {}; voicePreview = null;
    if (!me || me.status !== 'approved' || !me.storeId) return;
    const { fs, db } = fb, sid = me.storeId;
    storeUnsubs.push(fs.onSnapshot(fs.doc(db, 'stores', sid), snap => {
      store = snap.exists() ? { id: sid, ...snap.data() } : null;
      if (store && me && store.name && me.storeName !== store.name) {
        fs.updateDoc(fs.doc(db, 'merchants', user.uid), { storeName: String(store.name).slice(0, 60), updatedAt: fs.serverTimestamp() }).catch(() => {});
      }
      if (view.k === 'home') { render(); afterPaint(); }
    }, () => {}));
    storeUnsubs.push(fs.onSnapshot(fs.collection(db, 'stores', sid, 'products'), snap => {
      products = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.sort || 0) - (b.sort || 0) || String(a.name).localeCompare(String(b.name), 'ko'));
      if (view.k === 'home' && tab === 'menu') { render(); afterPaint(); }
    }, () => {}));
  }
  function readInfo() {
    const v = id => (document.getElementById(id) || {}).value || '';
    const o = { name: v('sName').trim(), storeName: v('sStore').trim(), phone: v('sPhone').trim() };
    const errs = [];
    if (!o.name) errs.push('이름을 적어 주세요.');
    if (!o.storeName) errs.push('가게 이름을 적어 주세요.');
    if (!/^[0-9+() -]{8,20}$/.test(o.phone)) errs.push('휴대폰 번호를 숫자와 - 로 적어 주세요.');
    return { o, errs };
  }
  const setErr = m => { const e = document.getElementById('mErr'); if (e) e.textContent = m; };
  async function createMerchantDoc(o) {
    const { fs, db } = fb;
    await fs.setDoc(fs.doc(db, 'merchants', user.uid), { ...o, status: 'pending', createdAt: fs.serverTimestamp(), updatedAt: fs.serverTimestamp() });
  }
  async function lookupInvite(storeId, code) {
    const sid = String(storeId || '').trim();
    const norm = M.normalizeInvite(code);
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(sid)) throw new Error('점포 계정 ID를 확인해 주세요.');
    if (norm.length < 8) throw new Error('초대코드를 확인해 주세요.');
    const hash = await M.inviteHash(norm);
    const snap = await fb.fs.getDoc(fb.fs.doc(fb.db, 'inviteCodes', hash));
    if (!snap.exists()) throw new Error('초대코드가 맞지 않아요. 종이에 적힌 코드를 다시 확인해 주세요.');
    const inv = snap.data();
    if (inv.storeId !== sid) throw new Error('계정 ID와 초대코드가 서로 다른 가게예요.');
    if (inv.used) throw new Error('이미 사용한 초대코드예요. 관리자에게 재발급을 요청해 주세요.');
    const exp = inv.expiresAt && inv.expiresAt.toDate ? inv.expiresAt.toDate() : null;
    if (exp && exp.getTime() < Date.now()) throw new Error('초대코드 기한이 지났어요. 관리자에게 재발급을 요청해 주세요.');
    return { sid, hash };
  }
  async function redeemInvite(uidNow, infoJoin, storeId, code) {
    const { sid, hash } = await lookupInvite(storeId, code);
    const { fs, db } = fb;
    await fs.runTransaction(db, async tx => {
      const invRef = fs.doc(db, 'inviteCodes', hash);
      const invSnap = await tx.get(invRef);
      if (!invSnap.exists() || invSnap.data().used || invSnap.data().storeId !== sid) throw new Error('초대코드를 사용할 수 없어요.');
      tx.set(fs.doc(db, 'merchants', uidNow), {
        name: infoJoin.name, storeName: sid, phone: infoJoin.phone, status: 'approved', storeId: sid, inviteHash: hash,
        createdAt: fs.serverTimestamp(), updatedAt: fs.serverTimestamp(), reviewedAt: fs.serverTimestamp()
      });
      tx.update(invRef, { used: true, usedBy: uidNow, usedAt: fs.serverTimestamp() });
    });
  }
  async function saveStorePatch(patch) {
    const consentEl = document.getElementById('mConsent');
    const consent = consentEl ? consentEl.checked : !!store.consent;
    const published = consent ? !!store.published : false;
    await fb.fs.updateDoc(fb.fs.doc(fb.db, 'stores', store.id), {
      ...patch, consent, published, updatedAt: fb.fs.serverTimestamp(), updatedBy: user.uid
    });
  }
  // ---------- 이벤트 ----------
  document.addEventListener('submit', async e => {
    const f = e.target;
    if (!fb) return;
    if (f.id === 'mLogin') {
      e.preventDefault(); setErr('');
      if (authGuard.waitMs() > 0) return setErr('잠시 뒤에 다시 시도해 주세요.');
      try { await fb.au.signInWithEmailAndPassword(fb.auth, document.getElementById('mEmail').value.trim(), document.getElementById('mPw').value); authGuard.ok(); info = ''; }
      catch (err) { authGuard.fail(); setErr(M.errText(err)); }
    } else if (f.id === 'mSignup') {
      e.preventDefault(); setErr('');
      const r = readInfo();
      const pw = document.getElementById('mPw').value, pw2 = document.getElementById('mPw2').value;
      const pwMsg = M.passwordIssueText(pw);
      if (pwMsg) r.errs.push(pwMsg);
      if (pw !== pw2) r.errs.push('두 비밀번호가 달라요.');
      if (!document.getElementById('sAgree').checked) r.errs.push('개인정보 안내에 동의해 주세요.');
      if (r.errs.length) return setErr(r.errs.join(' '));
      const btn = f.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = '가입 중…';
      try {
        pendingInfo = r.o;
        await fb.au.createUserWithEmailAndPassword(fb.auth, document.getElementById('mEmail').value.trim(), pw);
      } catch (err) { pendingInfo = null; setErr(M.errText(err)); btn.disabled = false; btn.textContent = '가입 신청'; }
    } else if (f.id === 'mInvite') {
      e.preventDefault(); setErr('');
      const name = (document.getElementById('sName').value || '').trim();
      const phone = (document.getElementById('sPhone').value || '').trim();
      const storeId = (document.getElementById('iStore').value || '').trim();
      const code = (document.getElementById('iCode').value || '').trim();
      const pw = document.getElementById('mPw').value, pw2 = document.getElementById('mPw2').value;
      const errs = [];
      if (!name) errs.push('이름을 적어 주세요.');
      if (!/^[0-9+() -]{8,20}$/.test(phone)) errs.push('휴대폰 번호를 숫자와 - 로 적어 주세요.');
      const pwMsg = M.passwordIssueText(pw);
      if (pwMsg) errs.push(pwMsg);
      if (pw !== pw2) errs.push('두 비밀번호가 달라요.');
      if (!document.getElementById('sAgree').checked) errs.push('개인정보 안내에 동의해 주세요.');
      if (errs.length) return setErr(errs.join(' '));
      const btn = f.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = '가입 중…';
      try {
        await lookupInvite(storeId, code);
        pendingInvite = { name, phone, storeId, code };
        await fb.au.createUserWithEmailAndPassword(fb.auth, document.getElementById('mEmail').value.trim(), pw);
      } catch (err) {
        pendingInvite = null;
        setErr(err.message && !err.code ? err.message : M.errText(err));
        btn.disabled = false; btn.textContent = '초대코드로 가입하기';
      }
    } else if (f.id === 'mInviteLater') {
      e.preventDefault();
      const err = document.getElementById('lateErr');
      const name = (document.getElementById('lateName').value || '').trim();
      const phone = (document.getElementById('latePhone').value || '').trim();
      if (!name || !/^[0-9+() -]{8,20}$/.test(phone)) { err.textContent = '이름과 휴대폰 번호를 적어 주세요.'; return; }
      try {
        await redeemInvite(user.uid, { name, phone }, document.getElementById('iStore').value, document.getElementById('iCode').value);
        info = '초대코드로 가게에 연결했어요.';
      } catch (ex) { err.textContent = ex.message && !ex.code ? ex.message : M.errText(ex); }
    } else if (f.id === 'mApply' || f.id === 'mInfo') {
      e.preventDefault(); setErr('');
      const r = readInfo();
      if (f.id === 'mApply' && !document.getElementById('sAgree').checked) r.errs.push('동의에 체크해 주세요.');
      if (r.errs.length) return setErr(r.errs.join(' '));
      try {
        if (f.id === 'mApply') await createMerchantDoc(r.o);
        else await fb.fs.updateDoc(fb.fs.doc(fb.db, 'merchants', user.uid), { ...r.o, updatedAt: fb.fs.serverTimestamp() });
      } catch (err) { setErr(M.errText(err)); }
    } else if (f.id === 'mIntro' || f.id === 'mContact') {
      e.preventDefault(); setErr('');
      const r = M.readStoreFields(f);
      if (r.errs.length) return setErr(r.errs.join(' '));
      const patch = {};
      M.readStoreFields(f);
      ['tagline', 'description', 'hours', 'closedDays', 'storePhone', 'location'].forEach(k => {
        if (f.querySelector('[data-s="' + k + '"]')) patch[k] = r.data[k];
      });
      try {
        await saveStorePatch(patch);
        info = f.id === 'mIntro' ? '가게 소개를 저장했어요.' : '연락처를 저장했어요.';
        render(); afterPaint(); toTop();
      } catch (err) { setErr(M.errText(err)); }
    } else if (f.classList.contains('pform')) {
      e.preventDefault();
      const prev = view.isNew ? null : products.find(x => x.id === view.pid);
      const r = M.readProductForm(f, prev);
      const err = f.querySelector('.pform-err');
      if (r.errs.length) { err.textContent = r.errs.join(' '); return; }
      if (view.isNew) r.data.sort = products.length;
      const btn = f.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = '저장 중…';
      try {
        await M.saveProduct(fb, user.uid, store.id, view.pid, r);
        info = '‘' + r.data.name + '’ 저장했어요.'; view = { k: 'home' }; tab = 'menu'; render(); afterPaint(); toTop();
      } catch (x) { err.textContent = M.errText(x); btn.disabled = false; btn.textContent = '저장하기'; }
    }
  });
  let pendingInfo = null, pendingInvite = null;
  document.addEventListener('click', async e => {
    const t = e.target;
    if (!fb) return;
    const md = t.closest('[data-mode]');
    if (md) { mode = md.dataset.mode; info = ''; return render(); }
    const tb = t.closest('[data-tab]');
    if (tb) { tab = tb.dataset.tab; info = ''; render(); afterPaint(); toTop(); return; }
    if (t.closest('[data-logout]')) { stopRec(); clear(); storeUnsubs.forEach(f => f()); storeUnsubs = []; await fb.au.signOut(fb.auth); return; }
    if (t.closest('[data-reset]')) {
      const em = (document.getElementById('mEmail') || {}).value || '';
      if (!em.trim()) return setErr('이메일을 먼저 적어 주세요.');
      try { await fb.au.sendPasswordResetEmail(fb.auth, em.trim()); } catch (err) { /* 가입 여부를 드러내지 않음 */ }
      info = '입력하신 이메일이 가입되어 있다면 비밀번호 재설정 메일이 갑니다. 메일함을 확인해 주세요.';
      render();
      return;
    }
    if (t.closest('[data-home]') || t.closest('[data-pform-cancel]')) { view = { k: 'home' }; tab = 'menu'; info = ''; render(); afterPaint(); return; }
    if (t.closest('[data-new]')) { view = { k: 'product', pid: M.newId(), isNew: true }; info = ''; render(); toTop(); return; }
    const ed = t.closest('[data-edit]');
    if (ed) { view = { k: 'product', pid: ed.dataset.edit }; info = ''; render(); toTop(); return; }
    const tg = t.closest('[data-toggle]');
    if (tg) {
      const p = products.find(x => x.id === tg.dataset.toggle);
      if (!p) return;
      tg.disabled = true;
      try { await fb.fs.updateDoc(fb.fs.doc(fb.db, 'stores', store.id, 'products', p.id), { available: p.available === false, updatedAt: fb.fs.serverTimestamp(), updatedBy: user.uid }); }
      catch (err) { alert(M.errText(err)); tg.disabled = false; }
      return;
    }
    if (t.closest('[data-pform-del]')) {
      const p = products.find(x => x.id === view.pid);
      if (!confirm('‘' + (p ? p.name : '') + '’ 메뉴를 지울까요?')) return;
      try { await M.deleteProduct(fb, store.id, view.pid); info = '메뉴를 지웠어요.'; view = { k: 'home' }; tab = 'menu'; render(); afterPaint(); }
      catch (err) { alert(M.errText(err)); }
      return;
    }
    const delCover = t.closest('[data-cover-del]');
    if (delCover && store) {
      const id = delCover.dataset.coverDel;
      try {
        await fb.fs.deleteDoc(fb.fs.doc(fb.db, 'stores', store.id, 'photos', id));
        storePhotos[id] = '';
        await M.refreshStorePhotoFlag(fb, user.uid, store.id);
        info = '사진을 뺐어요.'; render(); afterPaint();
      } catch (err) { setErr(M.errText(err)); }
      return;
    }
    if (t.closest('[data-rec-start]')) return startRecord();
    if (t.closest('[data-rec-stop]')) return stopRecord();
    if (t.closest('[data-rec-again]')) { stopRec(); recBlob = null; if (recUrl) URL.revokeObjectURL(recUrl); recUrl = ''; recLeft = M.VOICE_SECS; return startRecord(); }
    if (t.closest('[data-rec-play]')) return playVoice();
    if (t.closest('[data-rec-save]')) return saveVoice();
    if (t.closest('[data-rec-del]')) return removeVoice();
  });
  document.addEventListener('change', async e => {
    if (!fb || !store) return;
    if (e.target.id === 'mConsent') {
      try {
        await saveStorePatch({});
        info = e.target.checked ? '공개 동의를 저장했어요.' : '공개 동의를 껐어요. 손님 화면에서 가게가 숨겨져요.';
        render(); afterPaint();
      } catch (err) { alert(M.errText(err)); }
      return;
    }
    if (e.target.matches('[data-cover-file]')) {
      const f = e.target.files && e.target.files[0];
      const id = e.target.dataset.coverFile;
      const msg = root.querySelector('.photo-msg');
      if (!f) return;
      if (msg) msg.textContent = '사진을 줄이는 중…';
      try {
        const url = await M.resizePhoto(f);
        await fb.fs.setDoc(fb.fs.doc(fb.db, 'stores', store.id, 'photos', id), { data: url, updatedAt: fb.fs.serverTimestamp(), updatedBy: user.uid });
        storePhotos[id] = url;
        await M.refreshStorePhotoFlag(fb, user.uid, store.id);
        info = '가게 사진을 저장했어요.'; render(); afterPaint();
      } catch (err) { if (msg) msg.textContent = err.message || M.errText(err); }
      e.target.value = '';
      return;
    }
    if (e.target.id === 'voiceFile') {
      const f = e.target.files && e.target.files[0];
      const msg = document.getElementById('voiceMsg');
      if (!f) return;
      if (msg) msg.textContent = '음성 파일을 다듬는 중…';
      try {
        const v = await M.voiceFromFile(f);
        voicePreview = { ...v, dirty: true };
        recBlob = null;
        if (msg) msg.textContent = '파일 준비 완료. ‘녹음 저장’을 눌러 주세요.';
        render(); afterPaint();
      } catch (err) { if (msg) msg.textContent = err.message || '음성 파일을 처리하지 못했어요.'; }
      e.target.value = '';
    }
  });
  async function startRecord() {
    setErr('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return setErr('이 브라우저는 녹음을 지원하지 않아요. 음성 파일을 올려 주세요.');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = M.pickRecorderMime();
      recChunks = [];
      rec = mime ? new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 24000 }) : new MediaRecorder(stream);
      rec.ondataavailable = ev => { if (ev.data && ev.data.size) recChunks.push(ev.data); };
      rec.onstop = () => {
        stream.getTracks().forEach(tr => tr.stop());
        recBlob = new Blob(recChunks, { type: recChunks[0] && recChunks[0].type || mime || 'audio/webm' });
        if (recUrl) URL.revokeObjectURL(recUrl);
        recUrl = URL.createObjectURL(recBlob);
        rec = null;
        render(); afterPaint();
        const msg = document.getElementById('voiceMsg');
        if (msg) msg.textContent = '녹음이 끝났어요. 미리 듣거나 저장해 주세요.';
      };
      recLeft = M.VOICE_SECS;
      rec.start();
      recTimer = setInterval(() => {
        recLeft--;
        const el = document.getElementById('voiceCount');
        if (el) el.textContent = recLeft + '초 남음';
        if (recLeft <= 0) stopRecord();
      }, 1000);
      render(); afterPaint();
    } catch (err) { setErr('마이크 사용을 허용해 주세요.'); }
  }
  function stopRecord() {
    if (recTimer) { clearInterval(recTimer); recTimer = null; }
    if (rec && rec.state !== 'inactive') rec.stop();
  }
  function playVoice() {
    const play = document.getElementById('voicePlay');
    if (!play) return;
    play.hidden = false;
    if (recUrl) play.src = recUrl;
    else if (voicePreview && voicePreview.data) play.src = voicePreview.data;
    play.play().catch(() => {});
  }
  async function saveVoice() {
    const msg = document.getElementById('voiceMsg');
    if (msg) msg.textContent = '저장하는 중…';
    try {
      let v = voicePreview && voicePreview.dirty ? voicePreview : null;
      if (!v && recBlob) v = await M.compressVoice(recBlob);
      if (!v) throw new Error('저장할 녹음이 없어요.');
      await M.saveAudio(fb, user.uid, store.id, v);
      voicePreview = { ...v, dirty: false };
      recBlob = null;
      info = '음성 소개를 저장했어요.';
      render(); afterPaint();
    } catch (err) { setErr(err.message && !err.code ? err.message : M.errText(err)); if (msg) msg.textContent = ''; }
  }
  async function removeVoice() {
    if (!confirm('음성 소개를 지울까요?')) return;
    try {
      await M.deleteAudio(fb, user.uid, store.id);
      voicePreview = null; recBlob = null;
      info = '음성 소개를 지웠어요.';
      render(); afterPaint();
    } catch (err) { setErr(M.errText(err)); }
  }
  (async () => {
    if (!window.FIREBASE_CONFIG) return paint('<p class="err">설정을 불러오지 못했어요.</p>');
    try { fb = await M.boot(); } catch (e) { return paint('<p class="err">인터넷 연결을 확인하고 새로고침해 주세요.</p>'); }
    fb.au.onAuthStateChanged(fb.auth, async u => {
      user = u; me = undefined; store = null; products = []; view = { k: 'home' };
      clear(); storeUnsubs.forEach(f => { try { f(); } catch (e) {} }); storeUnsubs = [];
      render();
      if (!u) return;
      if (pendingInvite) {
        try { await redeemInvite(u.uid, pendingInvite, pendingInvite.storeId, pendingInvite.code); info = '초대코드로 가입했어요. 우리 가게 정보를 채워 주세요.'; }
        catch (e) { info = ''; }
        pendingInvite = null;
      } else if (pendingInfo) {
        try { await createMerchantDoc(pendingInfo); } catch (e) { /* 실패하면 신청 양식이 다시 보인다 */ }
        pendingInfo = null;
      }
      watchMe();
    });
  })();
})();
