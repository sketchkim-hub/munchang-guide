'use strict';
// 관리자 화면의 '점포·상품'과 '상인 승인' 탭. admin.js가 관리자 확인을 마친 뒤 mount()를 부른다.
(function () {
  const M = window.MStore, esc = M.esc;
  let fb = null, uid = null, stores = [], merchants = [], view = { k: 'list' }, products = {}, notes = {};
  let unsubs = [], prodUnsub = null, prodSid = null, flash = '';
  const $ = s => document.querySelector(s);
  const toTop = () => { window.scrollTo(0, 0); const el = document.getElementById('admin'); if (el) el.scrollTop = 0; };
  const byId = id => stores.find(s => s.id === id);
  const STATUS = { pending: '승인 대기', approved: '승인됨', rejected: '거절됨' };
  function stop() {
    unsubs.forEach(f => { try { f(); } catch (e) {} });
    unsubs = [];
    if (prodUnsub) { try { prodUnsub(); } catch (e) {} }
    prodUnsub = null; prodSid = null; fb = null; uid = null; stores = []; merchants = []; products = {}; notes = {}; view = { k: 'list' };
  }
  function mount(fbIn, user) {
    if (!fbIn || !user) return;
    if (uid !== user.uid) {
      stop();
      fb = fbIn; uid = user.uid;
      const { fs, db } = fb;
      unsubs.push(fs.onSnapshot(fs.collection(db, 'stores'), snap => {
        stores = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => String(a.name).localeCompare(String(b.name), 'ko'));
        if (view.k === 'list') renderStores();
        renderMerchants();
      }, () => setErr('#storeAdmin', '점포 목록을 불러오지 못했어요.')));
      unsubs.push(fs.onSnapshot(fs.collection(db, 'merchants'), snap => {
        merchants = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        renderMerchants();
        if (view.k === 'list') renderStores();
      }, () => setErr('#merchantAdmin', '상인 목록을 불러오지 못했어요.')));
    }
    renderStores();
    renderMerchants();
  }
  function setErr(sel, m) { const el = $(sel); if (el) el.insertAdjacentHTML('afterbegin', '<p class="err">' + esc(m) + '</p>'); }
  const pendingCount = () => merchants.filter(m => m.status === 'pending').length;
  function watchProducts(sid) {
    if (prodSid === sid) return;
    if (prodUnsub) { try { prodUnsub(); } catch (e) {} }
    prodSid = sid;
    const { fs, db } = fb;
    prodUnsub = fs.onSnapshot(fs.collection(db, 'stores', sid, 'products'), snap => {
      products[sid] = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.sort || 0) - (b.sort || 0) || String(a.name).localeCompare(String(b.name), 'ko'));
      if (view.k === 'store' && view.id === sid) renderProductList();
    }, () => {});
  }
  // ---------- 점포 탭 ----------
  function renderStores() {
    const el = $('#storeAdmin');
    if (!el || !fb) return;
    const tabBadge = document.querySelector('[data-atab="merchants"] .cnt');
    if (tabBadge) tabBadge.textContent = pendingCount() ? String(pendingCount()) : '';
    if (view.k === 'store') return renderStoreView(el);
    if (view.k === 'product') return renderProductView(el);
    const cards = stores.map(s => {
      const owners = merchants.filter(m => m.status === 'approved' && m.storeId === s.id).length;
      return '<article class="appcard storecard"><b>' + esc(s.name) + '</b>' + (s.category ? ' <span class="s">' + esc(s.category) + '</span>' : '')
        + '<p><span class="st ' + (s.published ? 'st-done' : 'st-cancelled') + '">' + (s.published ? '챗봇 공개 중' : '비공개') + '</span> '
        + '<span class="st ' + (s.consent ? 'st-shipped' : 'st-received') + '">' + (s.consent ? '점포 동의함' : '동의 전') + '</span> '
        + '<span class="s">연결된 상인 ' + owners + '명</span></p>'
        + '<button type="button" class="primary" data-open-store="' + esc(s.id) + '">열기·고치기</button></article>';
    }).join('');
    el.innerHTML = '<h2>점포·상품 (' + stores.length + ')</h2>'
      + (flash ? '<p class="okmsg" role="status">' + esc(flash) + '</p>' : '')
      + '<p class="banner">상인 인터뷰를 바탕으로 점포와 상품을 넣어 주세요. 점포 이름·사진은 점포가 동의한 뒤에만 공개하고, ‘챗봇에 공개’를 켜야 손님 화면에 보여요.</p>'
      + '<button type="button" class="primary big" data-new-store>＋ 새 점포 추가</button>'
      + (cards || '<p>아직 등록한 점포가 없어요.</p>');
    flash = '';
  }
  function renderStoreView(el) {
    const s = view.isNew ? { consent: false, published: false } : byId(view.id);
    if (!s) { view = { k: 'list' }; return renderStores(); }
    const n = notes[view.id] || {};
    const owners = merchants.filter(m => m.status === 'approved' && m.storeId === view.id);
    el.innerHTML = '<p><button type="button" data-back-list>← 점포 목록</button></p>'
      + '<h2>' + (view.isNew ? '새 점포' : esc(s.name)) + '</h2>'
      + '<form id="storeForm">' + M.storeFields(s)
      + '<fieldset><legend>공개 설정</legend>'
      + '<label class="check big"><input type="checkbox" id="stConsent"' + (s.consent ? ' checked' : '') + '> 점포가 챗봇에 정보·사진을 싣는 데 동의했어요</label>'
      + '<label class="check big"><input type="checkbox" id="stPublished"' + (s.published ? ' checked' : '') + (s.consent ? '' : ' disabled') + '> 챗봇에 공개 (손님에게 보임)</label>'
      + '<p class="s">동의를 끄면 공개도 함께 꺼져요.</p></fieldset>'
      + '<fieldset class="private"><legend>🔒 인터뷰 메모 (관리자만 보여요)</legend>'
      + '<div class="row2"><label class="fld">인터뷰 날짜<input type="date" id="ivDate" value="' + esc(n.interviewDate || '') + '"></label>'
      + '<label class="fld">담당자 이름<input id="ivName" maxlength="40" value="' + esc(n.contactName || '') + '"></label></div>'
      + '<label class="fld">담당자 연락처<input id="ivPhone" type="tel" maxlength="20" value="' + esc(n.contactPhone || '') + '"></label>'
      + '<label class="fld">인터뷰 내용<textarea id="ivNotes" rows="5" maxlength="5000">' + esc(n.interviewNotes || '') + '</textarea></label></fieldset>'
      + '<p class="err" id="storeErr" role="alert"></p><p class="s" id="storeMsg" role="status"></p>'
      + '<div class="sticky-save"><button class="primary big" type="submit">점포 저장</button></div></form>'
      + (view.isNew ? '<p class="s">점포를 저장하면 상품을 올릴 수 있어요.</p>' : (
        '<section><h3>연결된 상인</h3>' + (owners.length ? '<ul>' + owners.map(m => '<li>' + esc(m.name) + ' (' + esc(m.phone) + ')</li>').join('') + '</ul>' : '<p class="s">없음. ‘상인 승인’ 탭에서 연결해요.</p>')
        + '</section><section><h3>상품</h3><button type="button" class="primary big" data-new-product>＋ 상품 추가</button><div id="prodList"><p class="s">불러오는 중…</p></div></section>'
        + '<p><button type="button" class="danger" data-del-store>이 점포 삭제</button></p>'));
    if (!view.isNew) {
      watchProducts(view.id);
      renderProductList();
      if (!notes[view.id]) loadNotes(view.id);
    }
  }
  async function loadNotes(sid) {
    try {
      const snap = await fb.fs.getDoc(fb.fs.doc(fb.db, 'stores', sid, 'private', 'notes'));
      notes[sid] = snap.exists() ? snap.data() : {};
      if (view.k === 'store' && view.id === sid && !document.querySelector('#storeForm[data-dirty]')) {
        const n = notes[sid];
        const set = (id, v) => { const x = document.getElementById(id); if (x && !x.value) x.value = v || ''; };
        set('ivDate', n.interviewDate); set('ivName', n.contactName); set('ivPhone', n.contactPhone); set('ivNotes', n.interviewNotes);
      }
    } catch (e) { notes[sid] = {}; }
  }
  function renderProductList() {
    const box = document.getElementById('prodList');
    if (!box) return;
    const list = products[view.id];
    if (!list) return;
    box.innerHTML = list.length ? list.map(p => M.productCard(view.id, p.id, p, '<button type="button" data-edit-product="' + esc(p.id) + '">고치기</button>')).join('') : '<p class="s">아직 상품이 없어요.</p>';
    M.fillThumbs(fb, box);
  }
  async function renderProductView(el) {
    const p = view.isNew ? null : (products[view.sid] || []).find(x => x.id === view.pid);
    const s = byId(view.sid);
    el.innerHTML = '<p><button type="button" data-back-store>← ' + esc(s ? s.name : '점포') + '</button></p>' + M.productForm(p, '', { pid: view.pid, isNew: view.isNew });
    const form = el.querySelector('.pform');
    M.bindProductForm(form);
    if (p && p.hasPhoto) {
      const url = await M.loadPhoto(fb, view.sid, view.pid);
      const img = form.querySelector('.pprev');
      if (url && img && !img.getAttribute('src')) {
        img.src = url; img.hidden = false;
        form.querySelector('.nophoto').hidden = true;
        form.querySelector('[data-photo-del]').hidden = false;
      }
    }
  }
  async function saveStore(form) {
    const err = document.getElementById('storeErr'), msg = document.getElementById('storeMsg');
    err.textContent = ''; msg.textContent = '';
    const r = M.readStoreFields(form);
    const ivPhone = document.getElementById('ivPhone').value.trim();
    if (ivPhone && !/^[0-9+() -]{8,20}$/.test(ivPhone)) r.errs.push('담당자 연락처는 숫자와 - 로 8~20자로 적어 주세요.');
    if (r.errs.length) { err.textContent = r.errs.join(' '); return; }
    const consent = document.getElementById('stConsent').checked;
    const published = consent && document.getElementById('stPublished').checked;
    const { fs, db } = fb;
    const sid = view.id;
    const stamp = { updatedAt: fs.serverTimestamp(), updatedBy: uid };
    msg.textContent = '저장 중…';
    try {
      await fs.setDoc(fs.doc(db, 'stores', sid), { ...r.data, consent, published, ...stamp });
      const n = { interviewNotes: document.getElementById('ivNotes').value.trim().slice(0, 5000), interviewDate: document.getElementById('ivDate').value || '',
        contactName: document.getElementById('ivName').value.trim().slice(0, 40), contactPhone: ivPhone };
      await fs.setDoc(fs.doc(db, 'stores', sid, 'private', 'notes'), { ...n, ...stamp });
      notes[sid] = n;
      const wasNew = view.isNew;
      view = { k: 'store', id: sid };
      if (wasNew) { renderStores(); }
      const m2 = document.getElementById('storeMsg');
      if (m2) m2.textContent = '저장했어요.' + (published ? ' 챗봇에 공개 중이에요.' : ' 아직 비공개예요.');
    } catch (e) { msg.textContent = ''; err.textContent = M.errText(e); }
  }
  async function deleteStore(sid) {
    const s = byId(sid);
    if (!s || !confirm('‘' + s.name + '’ 점포와 상품·사진·인터뷰 메모를 모두 지울까요? 되돌릴 수 없어요.')) return;
    const { fs, db } = fb;
    try {
      for (const m of merchants.filter(x => x.storeId === sid)) {
        await fs.updateDoc(fs.doc(db, 'merchants', m.id), { status: 'pending', storeId: fs.deleteField(), reviewedAt: fs.serverTimestamp() });
      }
      const ps = await fs.getDocs(fs.collection(db, 'stores', sid, 'products'));
      for (const d of ps.docs) await M.deleteProduct(fb, sid, d.id);
      const ph = await fs.getDocs(fs.collection(db, 'stores', sid, 'photos'));
      for (const d of ph.docs) await fs.deleteDoc(d.ref);
      await fs.deleteDoc(fs.doc(db, 'stores', sid, 'private', 'notes'));
      await fs.deleteDoc(fs.doc(db, 'stores', sid));
      flash = '점포를 삭제했어요.';
      view = { k: 'list' };
      renderStores();
    } catch (e) { alert(M.errText(e)); }
  }
  async function saveProductForm(form) {
    const err = form.querySelector('.pform-err');
    const prev = view.isNew ? null : (products[view.sid] || []).find(x => x.id === view.pid);
    const r = M.readProductForm(form, prev);
    if (r.errs.length) { err.textContent = r.errs.join(' '); return; }
    if (view.isNew) r.data.sort = (products[view.sid] || []).length;
    err.textContent = '';
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = '저장 중…';
    try {
      await M.saveProduct(fb, uid, view.sid, view.pid, r);
      view = { k: 'store', id: view.sid };
      renderStores();
      const m = document.getElementById('storeMsg');
      if (m) m.textContent = '‘' + r.data.name + '’ 상품을 저장했어요.';
    } catch (e) { err.textContent = M.errText(e); btn.disabled = false; btn.textContent = '저장하기'; }
  }
  // ---------- 상인 승인 탭 ----------
  function renderMerchants() {
    const el = $('#merchantAdmin');
    if (!el || !fb) return;
    const tabBadge = document.querySelector('[data-atab="merchants"] .cnt');
    if (tabBadge) tabBadge.textContent = pendingCount() ? String(pendingCount()) : '';
    const order = { pending: 0, approved: 1, rejected: 2 };
    const list = [...merchants].sort((a, b) => (order[a.status] ?? 3) - (order[b.status] ?? 3) || String(a.name).localeCompare(String(b.name), 'ko'));
    const opts = m => '<option value="">점포 고르기…</option>' + stores.map(s => '<option value="' + esc(s.id) + '"' + (m.storeId === s.id ? ' selected' : '') + '>' + esc(s.name) + '</option>').join('')
      + '<option value="__new">＋ ‘' + esc(m.storeName) + '’ 이름으로 새 점포 만들기 (비공개)</option>';
    const card = m => {
      const st = byId(m.storeId);
      const when = m.createdAt && m.createdAt.toDate ? m.createdAt.toDate().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }) : '';
      return '<article class="appcard" data-mid="' + esc(m.id) + '"><b>' + esc(m.name) + '</b> <span class="st st-' + (m.status === 'approved' ? 'done' : m.status === 'pending' ? 'received' : 'cancelled') + '">' + esc(STATUS[m.status] || m.status) + '</span>'
        + '<p>적은 점포 이름: ' + esc(m.storeName) + '<br>전화: <a class="tel" href="tel:' + esc(String(m.phone).replace(/[^0-9+]/g, '')) + '">' + esc(m.phone) + '</a>' + (when ? '<br><span class="s">가입 ' + esc(when) + '</span>' : '') + '</p>'
        + (m.status === 'approved'
          ? '<p>연결된 점포: <b>' + esc(st ? st.name : '(삭제된 점포)') + '</b></p><button type="button" class="danger" data-m-revoke>승인 취소</button>'
          : '<label class="fld">연결할 점포<select data-m-store>' + opts(m) + '</select></label><div class="btns"><button type="button" class="primary" data-m-approve>승인</button>'
            + (m.status === 'rejected' ? '' : '<button type="button" data-m-reject>거절</button>') + '</div>')
        + '<p class="err" role="alert"></p></article>';
    };
    el.innerHTML = '<h2>상인 승인 (' + merchants.length + ')</h2>'
      + '<p class="banner">상인이 <a href="merchant.html">상인 전용 화면</a>에서 가입하면 여기에 ‘승인 대기’로 보여요. 전화로 본인인지 확인한 뒤, 그 상인의 점포를 골라 승인해 주세요. 승인된 상인은 자기 점포 상품만 고칠 수 있어요.</p>'
      + '<p class="s">상인 가입 주소: <code>https://sketchkim-hub.github.io/munchang-guide/merchant.html</code></p>'
      + (list.length ? list.map(card).join('') : '<p>아직 가입한 상인이 없어요.</p>');
  }
  async function review(card, action) {
    const mid = card.dataset.mid, m = merchants.find(x => x.id === mid);
    const err = card.querySelector('.err');
    const { fs, db } = fb;
    try {
      if (action === 'approve') {
        let sid = card.querySelector('[data-m-store]').value;
        if (!sid) { err.textContent = '연결할 점포를 골라 주세요.'; return; }
        if (sid === '__new') {
          sid = M.newId();
          await fs.setDoc(fs.doc(db, 'stores', sid), { name: String(m.storeName).slice(0, 60), category: '', location: '', description: '', storePhone: '', hours: '',
            consent: false, published: false, updatedAt: fs.serverTimestamp(), updatedBy: uid });
        }
        await fs.updateDoc(fs.doc(db, 'merchants', mid), { status: 'approved', storeId: sid, reviewedAt: fs.serverTimestamp() });
      } else {
        if (action === 'revoke' && !confirm(m.name + ' 님의 승인을 취소할까요? 상품을 더 고칠 수 없게 돼요.')) return;
        await fs.updateDoc(fs.doc(db, 'merchants', mid), { status: 'rejected', storeId: fs.deleteField(), reviewedAt: fs.serverTimestamp() });
      }
    } catch (e) { err.textContent = M.errText(e); }
  }
  // ---------- 이벤트 ----------
  document.addEventListener('click', e => {
    if (!fb || !e.target.closest('#storeAdmin, #merchantAdmin')) return;
    const t = e.target;
    if (t.closest('[data-new-store]')) { view = { k: 'store', id: M.newId(), isNew: true }; return renderStores(); }
    const os = t.closest('[data-open-store]');
    if (os) { view = { k: 'store', id: os.dataset.openStore }; renderStores(); toTop(); return; }
    if (t.closest('[data-back-list]')) { view = { k: 'list' }; return renderStores(); }
    if (t.closest('[data-back-store]') || t.closest('[data-pform-cancel]')) { view = { k: 'store', id: view.sid || view.id }; return renderStores(); }
    if (t.closest('[data-del-store]')) return deleteStore(view.id);
    if (t.closest('[data-new-product]')) { view = { k: 'product', sid: view.id, pid: M.newId(), isNew: true }; return renderStores(); }
    const ep = t.closest('[data-edit-product]');
    if (ep) { view = { k: 'product', sid: view.id, pid: ep.dataset.editProduct }; return renderStores(); }
    if (t.closest('[data-pform-del]')) {
      const p = (products[view.sid] || []).find(x => x.id === view.pid);
      if (!confirm('‘' + (p ? p.name : '') + '’ 상품을 지울까요?')) return;
      M.deleteProduct(fb, view.sid, view.pid).then(() => { view = { k: 'store', id: view.sid }; renderStores(); }).catch(err => alert(M.errText(err)));
      return;
    }
    const card = t.closest('[data-mid]');
    if (card) {
      if (t.closest('[data-m-approve]')) return review(card, 'approve');
      if (t.closest('[data-m-reject]')) return review(card, 'reject');
      if (t.closest('[data-m-revoke]')) return review(card, 'revoke');
    }
  });
  document.addEventListener('change', e => {
    if (e.target.id === 'stConsent') {
      const p = document.getElementById('stPublished');
      p.disabled = !e.target.checked;
      if (!e.target.checked) p.checked = false;
    }
    if (e.target.closest && e.target.closest('#storeForm')) e.target.closest('#storeForm').setAttribute('data-dirty', '1');
  });
  document.addEventListener('submit', e => {
    if (!fb) return;
    if (e.target.id === 'storeForm') { e.preventDefault(); saveStore(e.target); }
    else if (e.target.classList.contains('pform') && e.target.closest('#storeAdmin')) { e.preventDefault(); saveProductForm(e.target); }
  });
  window.MStoreAdmin = { mount, stop };
})();
