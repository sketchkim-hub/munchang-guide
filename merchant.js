'use strict';
// 상인 전용 화면: 가입·로그인 → 관리자 승인 대기 → 승인되면 우리 가게 상품(사진·가격·품절·손님 질문)을 고친다.
(function () {
  const M = window.MStore, esc = M.esc;
  const root = document.getElementById('mRoot');
  let fb = null, user = null, me = undefined, store = null, products = [], mode = 'login', view = { k: 'home' }, unsubs = [], info = '';
  const paint = h => { root.innerHTML = h; };
  const toTop = () => { window.scrollTo(0, 0); root.scrollTop = 0; };
  function clear() { unsubs.forEach(f => { try { f(); } catch (e) {} }); unsubs = []; }
  function msgBox(m) { return m ? '<p class="okmsg" role="status">' + esc(m) + '</p>' : ''; }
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
      if (view.k === 'store') return paint(topBar() + storeView());
      return paint(topBar() + homeView());
    }
    paint(topBar() + '<p>알 수 없는 상태예요. 관리자에게 문의해 주세요.</p>');
  }
  function topBar() {
    return '<div class="acct"><span>' + esc(user.email || '') + ' 로그인 중</span><button type="button" data-logout>로그아웃</button></div>';
  }
  function authView() {
    const login = mode === 'login';
    return '<div class="mtabs"><button type="button" data-mode="login" class="' + (login ? 'on' : '') + '">로그인</button><button type="button" data-mode="signup" class="' + (login ? '' : 'on') + '">상인 가입</button></div>'
      + msgBox(info)
      + (login
        ? '<form id="mLogin"><h2>상인 로그인</h2>'
          + '<label class="fld">이메일<input id="mEmail" type="email" autocomplete="username" required></label>'
          + '<label class="fld">비밀번호<input id="mPw" type="password" autocomplete="current-password" required></label>'
          + '<p class="err" id="mErr" role="alert"></p><button class="primary big" type="submit">로그인</button>'
          + '<p><button type="button" class="ghost" data-reset>비밀번호를 잊었어요</button></p></form>'
        : '<form id="mSignup"><h2>상인 가입</h2><p class="s">문창시장에서 가게를 하시는 분만 가입해 주세요. 관리자가 전화로 확인한 뒤 승인해요.</p>'
          + '<label class="fld">이름 *<input id="sName" maxlength="40" autocomplete="name" required></label>'
          + '<label class="fld">가게 이름 *<input id="sStore" maxlength="60" required></label>'
          + '<label class="fld">휴대폰 번호 *<input id="sPhone" type="tel" inputmode="tel" maxlength="20" autocomplete="tel" placeholder="010-0000-0000" required></label>'
          + '<label class="fld">이메일 * (로그인할 때 써요)<input id="mEmail" type="email" autocomplete="username" required></label>'
          + '<label class="fld">비밀번호 * (6자 이상)<input id="mPw" type="password" autocomplete="new-password" minlength="6" required></label>'
          + '<label class="fld">비밀번호 다시<input id="mPw2" type="password" autocomplete="new-password" minlength="6" required></label>'
          + '<div class="privacy"><b>개인정보 안내</b><ul><li>모으는 것: 이름, 가게 이름, 휴대폰 번호, 이메일</li><li>쓰는 곳: 상인 본인 확인과 승인 연락에만 써요. 손님 화면에는 보이지 않아요.</li><li>볼 수 있는 사람: 본인과 관리자만</li></ul></div>'
          + '<label class="check big"><input type="checkbox" id="sAgree" required> 위 내용에 동의해요</label>'
          + '<p class="err" id="mErr" role="alert"></p><button class="primary big" type="submit">가입 신청</button></form>');
  }
  function applyView() {
    return topBar() + '<form id="mApply"><h2>상인 가입 신청</h2><p>이 계정으로 상인 신청을 해 주세요. 관리자가 전화로 확인한 뒤 승인해요.</p>'
      + '<label class="fld">이름 *<input id="sName" maxlength="40" required></label>'
      + '<label class="fld">가게 이름 *<input id="sStore" maxlength="60" required></label>'
      + '<label class="fld">휴대폰 번호 *<input id="sPhone" type="tel" inputmode="tel" maxlength="20" required></label>'
      + '<label class="check big"><input type="checkbox" id="sAgree" required> 이름·가게 이름·휴대폰 번호를 본인 확인과 승인 연락에만 쓰는 데 동의해요 (본인과 관리자만 볼 수 있어요)</label>'
      + '<p class="err" id="mErr" role="alert"></p><button class="primary big" type="submit">가입 신청</button></form>';
  }
  function infoEdit() {
    return '<details class="guidebox"><summary>가입 정보 고치기</summary><form id="mInfo">'
      + '<label class="fld">이름<input id="sName" maxlength="40" value="' + esc(me.name) + '"></label>'
      + '<label class="fld">가게 이름<input id="sStore" maxlength="60" value="' + esc(me.storeName) + '"></label>'
      + '<label class="fld">휴대폰 번호<input id="sPhone" type="tel" maxlength="20" value="' + esc(me.phone) + '"></label>'
      + '<p class="err" id="mErr" role="alert"></p><button class="primary big" type="submit">저장</button></form></details>';
  }
  function homeView() {
    const list = products.length ? products.map(p => M.productCard(store.id, p.id, p,
      '<button type="button" class="bigbtn" data-edit="' + esc(p.id) + '">✏️ 고치기</button>'
      + '<button type="button" class="bigbtn ' + (p.available === false ? 'onbtn' : 'offbtn') + '" data-toggle="' + esc(p.id) + '">' + (p.available === false ? '다시 팔기' : '품절로 바꾸기') + '</button>')).join('')
      : '<p class="bigcard">아직 올린 상품이 없어요. 아래 ‘새 상품 올리기’를 눌러 주세요.</p>';
    return msgBox(info) + '<h2>🏪 ' + esc(store.name) + '</h2>'
      + '<p class="s">' + (store.published ? '✅ 지금 챗봇 손님 화면에 보이고 있어요.' : '🔒 아직 손님 화면에는 안 보여요. 관리자가 공개하면 보여요.') + '</p>'
      + '<button type="button" class="primary big" data-new>＋ 새 상품 올리기</button>'
      + '<div id="mList">' + list + '</div>'
      + '<p><button type="button" class="bigbtn wide" data-store-edit>가게 정보 고치기 (영업시간·위치·소개)</button></p>';
  }
  function storeView() {
    return '<p><button type="button" data-home>← 상품 목록</button></p><form id="mStore"><h2>가게 정보 고치기</h2>' + M.storeFields(store)
      + '<p class="s">챗봇 공개 여부는 관리자가 정해요.</p><p class="err" id="mErr" role="alert"></p>'
      + '<div class="sticky-save"><button class="primary big" type="submit">저장하기</button></div></form>';
  }
  async function productView() {
    const p = view.isNew ? null : products.find(x => x.id === view.pid);
    paint(topBar() + '<p><button type="button" data-home>← 상품 목록</button></p>' + M.productForm(p, '', { pid: view.pid, isNew: view.isNew }));
    const form = root.querySelector('.pform');
    M.bindProductForm(form);
    if (p && p.hasPhoto) {
      const url = await M.loadPhoto(fb, store.id, p.id);
      const img = form.querySelector('.pprev');
      if (url && img && !img.getAttribute('src')) { img.src = url; img.hidden = false; form.querySelector('.nophoto').hidden = true; form.querySelector('[data-photo-del]').hidden = false; }
    }
  }
  function afterPaint() { const l = document.getElementById('mList'); if (l) M.fillThumbs(fb, l); }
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
    storeUnsubs = []; store = null; products = [];
    if (!me || me.status !== 'approved' || !me.storeId) return;
    const { fs, db } = fb, sid = me.storeId;
    storeUnsubs.push(fs.onSnapshot(fs.doc(db, 'stores', sid), snap => {
      store = snap.exists() ? { id: sid, ...snap.data() } : null;
      if (view.k === 'home') { render(); afterPaint(); }
    }, () => {}));
    storeUnsubs.push(fs.onSnapshot(fs.collection(db, 'stores', sid, 'products'), snap => {
      products = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.sort || 0) - (b.sort || 0) || String(a.name).localeCompare(String(b.name), 'ko'));
      if (view.k === 'home') { render(); afterPaint(); }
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
  // ---------- 이벤트 ----------
  document.addEventListener('submit', async e => {
    const f = e.target;
    if (!fb) return;
    if (f.id === 'mLogin') {
      e.preventDefault(); setErr('');
      try { await fb.au.signInWithEmailAndPassword(fb.auth, document.getElementById('mEmail').value.trim(), document.getElementById('mPw').value); info = ''; }
      catch (err) { setErr(M.errText(err)); }
    } else if (f.id === 'mSignup') {
      e.preventDefault(); setErr('');
      const r = readInfo();
      const pw = document.getElementById('mPw').value, pw2 = document.getElementById('mPw2').value;
      if (pw.length < 6) r.errs.push('비밀번호는 6자 이상이에요.');
      if (pw !== pw2) r.errs.push('두 비밀번호가 달라요.');
      if (!document.getElementById('sAgree').checked) r.errs.push('개인정보 안내에 동의해 주세요.');
      if (r.errs.length) return setErr(r.errs.join(' '));
      const btn = f.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = '가입 중…';
      try {
        pendingInfo = r.o;
        await fb.au.createUserWithEmailAndPassword(fb.auth, document.getElementById('mEmail').value.trim(), pw);
      } catch (err) { pendingInfo = null; setErr(M.errText(err)); btn.disabled = false; btn.textContent = '가입 신청'; }
    } else if (f.id === 'mApply' || f.id === 'mInfo') {
      e.preventDefault(); setErr('');
      const r = readInfo();
      if (f.id === 'mApply' && !document.getElementById('sAgree').checked) r.errs.push('동의에 체크해 주세요.');
      if (r.errs.length) return setErr(r.errs.join(' '));
      try {
        if (f.id === 'mApply') await createMerchantDoc(r.o);
        else await fb.fs.updateDoc(fb.fs.doc(fb.db, 'merchants', user.uid), { ...r.o, updatedAt: fb.fs.serverTimestamp() });
      } catch (err) { setErr(M.errText(err)); }
    } else if (f.id === 'mStore') {
      e.preventDefault(); setErr('');
      const r = M.readStoreFields(f);
      if (r.errs.length) return setErr(r.errs.join(' '));
      try {
        await fb.fs.updateDoc(fb.fs.doc(fb.db, 'stores', store.id), { ...r.data, updatedAt: fb.fs.serverTimestamp(), updatedBy: user.uid });
        info = '가게 정보를 저장했어요.'; view = { k: 'home' }; render(); afterPaint(); toTop();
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
        info = '‘' + r.data.name + '’ 저장했어요.'; view = { k: 'home' }; render(); afterPaint(); toTop();
      } catch (x) { err.textContent = M.errText(x); btn.disabled = false; btn.textContent = '저장하기'; }
    }
  });
  let pendingInfo = null;
  document.addEventListener('click', async e => {
    const t = e.target;
    if (!fb) return;
    const md = t.closest('[data-mode]');
    if (md) { mode = md.dataset.mode; info = ''; return render(); }
    if (t.closest('[data-logout]')) { clear(); storeUnsubs.forEach(f => f()); storeUnsubs = []; await fb.au.signOut(fb.auth); return; }
    if (t.closest('[data-reset]')) {
      const em = (document.getElementById('mEmail') || {}).value || '';
      if (!em.trim()) return setErr('이메일을 먼저 적어 주세요.');
      try { await fb.au.sendPasswordResetEmail(fb.auth, em.trim()); info = '비밀번호를 다시 정하는 메일을 보냈어요. 메일함을 확인해 주세요.'; render(); }
      catch (err) { setErr(M.errText(err)); }
      return;
    }
    if (t.closest('[data-home]') || t.closest('[data-pform-cancel]')) { view = { k: 'home' }; info = ''; render(); afterPaint(); return; }
    if (t.closest('[data-new]')) { view = { k: 'product', pid: M.newId(), isNew: true }; info = ''; render(); toTop(); return; }
    if (t.closest('[data-store-edit]')) { view = { k: 'store' }; info = ''; render(); toTop(); return; }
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
      if (!confirm('‘' + (p ? p.name : '') + '’ 상품을 지울까요?')) return;
      try { await M.deleteProduct(fb, store.id, view.pid); info = '상품을 지웠어요.'; view = { k: 'home' }; render(); afterPaint(); }
      catch (err) { alert(M.errText(err)); }
    }
  });
  (async () => {
    if (!window.FIREBASE_CONFIG) return paint('<p class="err">설정을 불러오지 못했어요.</p>');
    try { fb = await M.boot(); } catch (e) { return paint('<p class="err">인터넷 연결을 확인하고 새로고침해 주세요.</p>'); }
    fb.au.onAuthStateChanged(fb.auth, async u => {
      user = u; me = undefined; store = null; products = []; view = { k: 'home' };
      clear(); storeUnsubs.forEach(f => { try { f(); } catch (e) {} }); storeUnsubs = [];
      render();
      if (!u) return;
      if (pendingInfo) {
        try { await createMerchantDoc(pendingInfo); } catch (e) { /* 실패하면 신청 양식이 다시 보인다 */ }
        pendingInfo = null;
      }
      watchMe();
    });
  })();
})();
