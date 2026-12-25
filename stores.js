'use strict';
// 점포·상품 공용 도구 (관리자 화면 admin.html, 상인 화면 merchant.html에서 함께 씀)
// Spark 요금제라 Firebase Storage를 쓰지 않고, 사진은 휴대폰에서 줄인 JPEG를 Firestore 문서에 글자로 저장한다.
(function () {
  const PHOTO_MAX = 300000; // 규칙 한도는 350,000자. 여유를 두고 30만 자 이하로 줄인다.
  const AUDIO_MAX = 720000; // 규칙 한도는 750,000자. 여유를 두고 72만 자 이하.
  const AUDIO_FILE_MAX = 2 * 1024 * 1024;
  const VOICE_SECS = 60;
  const STORE_PHOTO_IDS = ['cover1', 'cover2', 'cover3'];
  const INVITE_ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const INVITE_DAYS = 14;
  const QA_MAX = 8;
  const TYPES = ['반찬', '떡·한과', '과일', '채소', '수산물', '건어물', '정육', '분식·먹거리', '곡물·잡곡', '양념·장류', '의류·잡화', '생활용품', '기타'];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function safeUrl(u, extra) {
    const raw = String(u || '').trim();
    if (!raw) return '';
    const allow = extra || ['https:', 'http:', 'tel:', 'mailto:'];
    try {
      const parsed = new URL(raw, location.href);
      return allow.indexOf(parsed.protocol) >= 0 ? parsed.href : '';
    } catch (e) { return ''; }
  }
  function passwordIssue(pw) {
    const s = String(pw || '');
    if (s.length < 8) return 'short';
    if (/\s/.test(s)) return 'space';
    if (/^(.)\1+$/.test(s)) return 'weak';
    const low = s.toLowerCase();
    if (['password', 'password1', '12345678', '123456789', 'qwertyui', 'qwerty123', 'abcdefgh', '11111111', '00000000'].indexOf(low) >= 0) return 'weak';
    if (/^[0-9]+$/.test(s)) return 'weak';
    return '';
  }
  function passwordIssueText(pw) {
    const k = passwordIssue(pw);
    if (k === 'short') return '비밀번호는 8자 이상으로 정해 주세요.';
    if (k === 'space') return '비밀번호에 공백을 넣을 수 없어요.';
    if (k) return '더 어려운 비밀번호로 정해 주세요. 숫자만 쓰거나 같은 글자를 반복하지 마세요.';
    return '';
  }
  function makeAuthGuard() {
    let fails = 0, until = 0;
    return {
      waitMs() { return Math.max(0, until - Date.now()); },
      fail() { fails += 1; until = Date.now() + Math.min(30000, 1000 * Math.pow(2, Math.min(fails - 1, 5))); },
      ok() { fails = 0; until = 0; }
    };
  }
  const won = n => (n == null || n === '' ? '' : Number(n).toLocaleString('ko-KR') + '원');
  function priceText(p) {
    if (!p) return '';
    const base = p.price == null ? '가격 문의' : won(p.price);
    return base + (p.priceNote ? ' (' + p.priceNote + ')' : '');
  }
  function newId() {
    const a = new Uint8Array(16);
    crypto.getRandomValues(a);
    const c = 'abcdefghijkmnopqrstuvwxyz23456789';
    return [...a].map(b => c[b % c.length]).join('');
  }
  const EMU = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('emu');
  async function boot() {
    const V = 'https://www.gstatic.com/firebasejs/10.14.1/';
    const appMod = await import(V + 'firebase-app.js');
    const fs = await import(V + 'firebase-firestore.js');
    const au = await import(V + 'firebase-auth.js');
    const app = appMod.initializeApp(window.FIREBASE_CONFIG);
    const fb = { db: fs.getFirestore(app), auth: au.getAuth(app), fs, au };
    if (EMU) { fs.connectFirestoreEmulator(fb.db, '127.0.0.1', 8080); au.connectAuthEmulator(fb.auth, 'http://127.0.0.1:9099', { disableWarnings: true }); }
    return fb;
  }
  function errText(e) {
    const c = (e && e.code) || '';
    if (/permission-denied/.test(c)) return '권한이 없거나 입력 형식이 맞지 않아요. 글자 수와 가격(숫자)을 확인해 주세요.';
    if (/unavailable|network/.test(c)) return '인터넷 연결을 확인하고 다시 해 주세요.';
    if (/email-already-in-use/.test(c)) return '이미 가입된 이메일이에요. 로그인해 주세요.';
    if (/invalid-email/.test(c)) return '이메일 주소 형식을 확인해 주세요.';
    if (/weak-password/.test(c)) return '비밀번호는 8자 이상, 공백 없이 정해 주세요.';
    if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return '이메일 또는 비밀번호가 맞지 않아요.';
    if (/too-many/.test(c)) return '시도가 많았어요. 잠시 뒤 다시 해 주세요.';
    return '저장하지 못했어요. 잠시 뒤 다시 해 주세요.' + (c ? ' (' + c + ')' : '');
  }

  // ---------- 사진 줄이기 ----------
  function loadImage(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); res(img); };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('이 사진은 열 수 없어요. 다른 사진(JPG·PNG)을 골라 주세요.')); };
      img.src = url;
    });
  }
  async function resizePhoto(file) {
    if (!file || !/^image\//.test(file.type || 'image/')) throw new Error('사진 파일을 골라 주세요.');
    const img = await loadImage(file);
    const w0 = img.naturalWidth || img.width, h0 = img.naturalHeight || img.height;
    for (const max of [800, 640, 520]) {
      const r = Math.min(1, max / Math.max(w0, h0));
      const w = Math.max(1, Math.round(w0 * r)), h = Math.max(1, Math.round(h0 * r));
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      const cx = cv.getContext('2d');
      cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h);
      cx.drawImage(img, 0, 0, w, h);
      for (const q of [0.72, 0.6, 0.5, 0.4]) {
        const url = cv.toDataURL('image/jpeg', q);
        if (url.startsWith('data:image/jpeg;base64,') && url.length <= PHOTO_MAX) return url;
      }
    }
    throw new Error('사진이 너무 커요. 다른 사진을 골라 주세요.');
  }
  const safePhoto = s => (typeof s === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s) ? s : '');

  // ---------- 상품 입력 양식 ----------
  function qaRow(q, a) {
    return '<div class="qa-row"><label class="fld">손님 질문<input data-q maxlength="200" value="' + esc(q || '') + '" placeholder="예: 몇 인분이에요? / 보관은 어떻게 해요?"></label>'
      + '<label class="fld">답<textarea data-a maxlength="1000" rows="2" placeholder="예: 2~3인분이에요. / 냉장 보관, 3일 안에 드세요.">' + esc(a || '') + '</textarea></label>'
      + '<button type="button" class="ghost" data-qa-del>이 질문 지우기</button></div>';
  }
  function productForm(p, photoUrl, opts) {
    p = p || {};
    opts = opts || {};
    const qa = Array.isArray(p.consumerQA) ? p.consumerQA : [];
    const ph = safePhoto(photoUrl);
    return '<form class="pform" data-pid="' + esc(opts.pid || '') + '">'
      + '<h3>' + (opts.isNew ? '새 상품 올리기' : '상품 고치기') + '</h3>'
      + '<div class="photo-box"><img class="pprev"' + (ph ? '' : ' hidden') + ' alt="상품 사진 미리보기">'
      + '<p class="nophoto"' + (ph ? ' hidden' : '') + '>사진 없음</p>'
      + '<label class="bigbtn filebtn">📷 사진 찍기·고르기<input type="file" accept="image/*" data-photo hidden></label>'
      + '<button type="button" class="ghost" data-photo-del' + (ph ? '' : ' hidden') + '>사진 빼기</button>'
      + '<p class="s photo-msg" role="status">사진은 휴대폰에서 자동으로 작게 줄여서 올려요 (가로·세로 최대 800픽셀).</p></div>'
      + '<label class="fld">상품 이름 *<input data-f="name" maxlength="60" required value="' + esc(p.name || '') + '"></label>'
      + '<label class="fld">종류<input data-f="type" maxlength="40" list="ptypes" value="' + esc(p.type || '') + '" placeholder="예: 반찬, 과일, 떡"></label>'
      + '<datalist id="ptypes">' + TYPES.map(t => '<option value="' + esc(t) + '">').join('') + '</datalist>'
      + '<div class="row2"><label class="fld">가격 (원, 숫자만)<input data-f="price" type="number" inputmode="numeric" min="0" max="10000000" step="1" value="' + (p.price == null ? '' : esc(p.price)) + '" placeholder="비우면 ‘가격 문의’"></label>'
      + '<label class="fld">단위·가격 설명<input data-f="priceNote" maxlength="60" value="' + esc(p.priceNote || '') + '" placeholder="예: 1근, 1팩, 100g당"></label></div>'
      + '<label class="fld">상품 설명<textarea data-f="description" maxlength="1000" rows="3">' + esc(p.description || '') + '</textarea></label>'
      + '<label class="check big"><input type="checkbox" data-f="available"' + (p.available === false ? '' : ' checked') + '> 지금 팔고 있어요 (끄면 ‘품절’로 보여요)</label>'
      + '<fieldset><legend>손님이 궁금해할 때 (질문과 답, 최대 ' + QA_MAX + '개)</legend>'
      + '<p class="s">손님이 챗봇에 물어볼 만한 상황을 적어 두면, 비슷한 질문에 이 답을 보여 줘요.</p>'
      + '<div class="qa-list">' + qa.map(x => qaRow(x.q, x.a)).join('') + '</div>'
      + '<button type="button" class="ghost" data-qa-add>＋ 질문 추가</button></fieldset>'
      + '<p class="err pform-err" role="alert"></p>'
      + '<div class="sticky-save"><button class="primary big" type="submit">저장하기</button>'
      + '<div class="btns"><button type="button" data-pform-cancel>취소</button>' + (opts.isNew ? '' : '<button type="button" class="danger" data-pform-del>상품 삭제</button>') + '</div></div>'
      + '</form>';
  }
  // 사진 상태: undefined=그대로, null=빼기, 'data:...'=새 사진
  const pending = new WeakMap();
  function bindProductForm(form) {
    form.addEventListener('change', async e => {
      if (!e.target.matches('[data-photo]')) return;
      const f = e.target.files && e.target.files[0];
      const msg = form.querySelector('.photo-msg');
      if (!f) return;
      msg.textContent = '사진을 줄이는 중…';
      try {
        const url = await resizePhoto(f);
        pending.set(form, url);
        const img = form.querySelector('.pprev');
        img.src = url; img.hidden = false;
        form.querySelector('.nophoto').hidden = true;
        form.querySelector('[data-photo-del]').hidden = false;
        msg.textContent = '사진 준비 완료 (' + Math.round(url.length * 0.75 / 1024) + 'KB). 저장하기를 눌러 주세요.';
      } catch (err) { msg.textContent = err.message || '사진을 처리하지 못했어요.'; }
      e.target.value = '';
    });
    form.addEventListener('click', e => {
      if (e.target.closest('[data-qa-add]')) {
        const list = form.querySelector('.qa-list');
        if (list.children.length >= QA_MAX) { form.querySelector('.pform-err').textContent = '질문은 ' + QA_MAX + '개까지 넣을 수 있어요.'; return; }
        list.insertAdjacentHTML('beforeend', qaRow('', ''));
        list.lastElementChild.querySelector('[data-q]').focus();
      } else if (e.target.closest('[data-qa-del]')) {
        e.target.closest('.qa-row').remove();
      } else if (e.target.closest('[data-photo-del]')) {
        pending.set(form, null);
        const img = form.querySelector('.pprev');
        img.removeAttribute('src'); img.hidden = true;
        form.querySelector('.nophoto').hidden = false;
        e.target.closest('[data-photo-del]').hidden = true;
        form.querySelector('.photo-msg').textContent = '저장하면 사진이 빠져요.';
      }
    });
  }
  function readProductForm(form, prev) {
    const v = k => (form.querySelector('[data-f="' + k + '"]') || {}).value || '';
    const priceRaw = v('price').trim();
    const qa = [...form.querySelectorAll('.qa-row')].map(r => ({ q: r.querySelector('[data-q]').value.trim(), a: r.querySelector('[data-a]').value.trim() })).filter(x => x.q || x.a);
    const errs = [];
    const name = v('name').trim();
    if (!name) errs.push('상품 이름을 적어 주세요.');
    let price = null;
    if (priceRaw !== '') {
      price = Number(priceRaw);
      if (!Number.isInteger(price) || price < 0 || price > 10000000) errs.push('가격은 0원부터 1,000만 원까지 숫자로만 적어 주세요.');
    }
    if (qa.some(x => !x.q || !x.a)) errs.push('질문과 답을 둘 다 적어 주세요 (빈 칸이 있어요).');
    if (qa.length > QA_MAX) errs.push('질문은 ' + QA_MAX + '개까지예요.');
    const photo = pending.get(form);
    const hasPhoto = photo === undefined ? !!(prev && prev.hasPhoto) : !!photo;
    return {
      errs, photo,
      data: { name: name.slice(0, 60), type: v('type').trim().slice(0, 40), price, priceNote: v('priceNote').trim().slice(0, 60),
        description: v('description').trim().slice(0, 1000), consumerQA: qa.slice(0, QA_MAX),
        available: !!(form.querySelector('[data-f="available"]') || {}).checked, hasPhoto,
        sort: prev && Number.isInteger(prev.sort) ? prev.sort : 0 }
    };
  }
  async function saveProduct(fb, uid, storeId, pid, read) {
    const { fs, db } = fb;
    const stamp = { updatedAt: fs.serverTimestamp(), updatedBy: uid };
    if (read.photo) await fs.setDoc(fs.doc(db, 'stores', storeId, 'photos', pid), { data: read.photo, ...stamp });
    await fs.setDoc(fs.doc(db, 'stores', storeId, 'products', pid), { ...read.data, ...stamp });
    if (read.photo === null) await fs.deleteDoc(fs.doc(db, 'stores', storeId, 'photos', pid));
  }
  async function deleteProduct(fb, storeId, pid) {
    const { fs, db } = fb;
    await fs.deleteDoc(fs.doc(db, 'stores', storeId, 'photos', pid));
    await fs.deleteDoc(fs.doc(db, 'stores', storeId, 'products', pid));
  }
  async function loadPhoto(fb, storeId, pid) {
    try {
      const s = await fb.fs.getDoc(fb.fs.doc(fb.db, 'stores', storeId, 'photos', pid));
      return s.exists() ? safePhoto(s.data().data) : '';
    } catch (e) { return ''; }
  }
  // 목록의 작은 사진을 차례로 채운다
  function fillThumbs(fb, root) {
    root.querySelectorAll('img[data-thumb]').forEach(async img => {
      const [sid, pid] = img.dataset.thumb.split('/');
      const url = await loadPhoto(fb, sid, pid);
      if (url) { img.src = url; img.hidden = false; }
    });
  }

  // ---------- 점포 기본 정보 ----------
  const STORE_FIELDS = ['name', 'category', 'location', 'description', 'storePhone', 'hours', 'tagline', 'closedDays'];
  function storeFields(s) {
    s = s || {};
    const i = (k, label, max, extra) => '<label class="fld">' + label + '<input data-s="' + k + '" maxlength="' + max + '" value="' + esc(s[k] || '') + '"' + (extra || '') + '></label>';
    return i('name', '점포 이름 *', 60, ' required')
      + i('category', '업종', 40, ' placeholder="예: 반찬가게, 떡집, 과일가게"')
      + i('tagline', '한 줄 소개', 80, ' placeholder="예: 직접 담근 반찬을 팝니다"')
      + i('location', '위치·구역', 120, ' placeholder="예: 시장 입구에서 오른쪽 세 번째"')
      + i('hours', '영업시간', 200, ' placeholder="예: 매일 08:00~19:00"')
      + i('closedDays', '휴무일', 120, ' placeholder="예: 매월 첫째·셋째 일요일"')
      + i('storePhone', '가게 전화 (손님에게 공개, 선택)', 20, ' type="tel" inputmode="tel"')
      + '<label class="fld">점포 소개·이야기<textarea data-s="description" maxlength="1000" rows="4">' + esc(s.description || '') + '</textarea></label>';
  }
  function introFields(s) {
    s = s || {};
    return '<label class="fld">한 줄 소개<input data-s="tagline" maxlength="80" value="' + esc(s.tagline || '') + '" placeholder="예: 직접 담근 반찬을 팝니다"></label>'
      + '<label class="fld">가게 이야기<textarea data-s="description" maxlength="1000" rows="5" placeholder="손님에게 들려주고 싶은 가게 이야기를 적어 주세요.">' + esc(s.description || '') + '</textarea></label>'
      + '<label class="fld">영업시간<input data-s="hours" maxlength="200" value="' + esc(s.hours || '') + '" placeholder="예: 매일 08:00~19:00"></label>'
      + '<label class="fld">휴무일<input data-s="closedDays" maxlength="120" value="' + esc(s.closedDays || '') + '" placeholder="예: 매월 첫째·셋째 일요일"></label>';
  }
  function contactFields(s) {
    s = s || {};
    return '<label class="fld">가게 전화 (손님에게 공개)<input data-s="storePhone" type="tel" inputmode="tel" maxlength="20" value="' + esc(s.storePhone || '') + '" placeholder="042-000-0000"></label>'
      + '<label class="fld">위치·구역 안내<input data-s="location" maxlength="120" value="' + esc(s.location || '') + '" placeholder="예: 동문 입구에서 왼쪽 두 번째 골목"></label>';
  }
  function readStoreFields(root) {
    const o = {};
    STORE_FIELDS.forEach(k => { const el = root.querySelector('[data-s="' + k + '"]'); o[k] = el ? el.value.trim() : ''; });
    const errs = [];
    if (root.querySelector('[data-s="name"]') && !o.name) errs.push('점포 이름을 적어 주세요.');
    if (o.storePhone && !/^[0-9+() -]{8,20}$/.test(o.storePhone)) errs.push('가게 전화는 숫자와 - 로 8~20자로 적어 주세요.');
    return { data: o, errs };
  }
  function storeWrite(base, extra) {
    const s = base || {};
    return {
      name: String(s.name || '').slice(0, 60),
      category: String(s.category || '').slice(0, 40),
      location: String(s.location || '').slice(0, 120),
      description: String(s.description || '').slice(0, 1000),
      storePhone: String(s.storePhone || '').slice(0, 20),
      hours: String(s.hours || '').slice(0, 200),
      tagline: String(s.tagline || '').slice(0, 80),
      closedDays: String(s.closedDays || '').slice(0, 120),
      hasVoice: !!s.hasVoice,
      hasStorePhoto: !!s.hasStorePhoto,
      consent: !!s.consent,
      published: !!(s.consent && s.published),
      ...(extra || {})
    };
  }

  // ---------- 초대코드 (원문은 저장하지 않음) ----------
  function normalizeInvite(code) {
    return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  }
  function formatInvite(code) {
    const n = normalizeInvite(code);
    return n.length === 10 ? n.slice(0, 5) + '-' + n.slice(5) : n;
  }
  function randomInvite() {
    const a = new Uint8Array(10);
    crypto.getRandomValues(a);
    return [...a].map(b => INVITE_ALPH[b % INVITE_ALPH.length]).join('');
  }
  async function sha256hex(text) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  async function inviteHash(code) {
    return sha256hex('munchang-invite:' + normalizeInvite(code));
  }
  function inviteJoinUrl(storeId, code) {
    const u = new URL('merchant.html', location.href);
    u.searchParams.set('store', storeId);
    u.searchParams.set('code', formatInvite(code));
    u.searchParams.delete('emu');
    if (new URLSearchParams(location.search).has('emu')) u.searchParams.set('emu', '1');
    return u.toString();
  }
  function parseCsv(text) {
    const rows = [];
    let row = [], cell = '', q = false;
    const s = String(text || '').replace(/^\uFEFF/, '');
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (q) {
        if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else if (c !== '\r') cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(x => String(x).trim()));
  }
  function rosterFromCsv(text) {
    const rows = parseCsv(text);
    if (!rows.length) return { rows: [], errs: ['CSV 내용이 비어 있어요.'] };
    const head = rows[0].map(x => String(x).trim());
    const idx = (...names) => head.findIndex(h => names.some(n => h.replace(/\s/g, '').includes(n)));
    let idI = idx('점포문서ID', '계정ID', 'storeId', 'id');
    let nameI = idx('점포명', '가게이름', 'name');
    let catI = idx('업종', 'category');
    let start = 1;
    if (idI < 0 || nameI < 0) {
      if (rows[0].length >= 2 && /^[A-Za-z0-9_-]{1,40}$/.test(String(rows[0][0]).trim())) {
        idI = 0; nameI = 1; catI = rows[0].length > 2 ? 2 : -1; start = 0;
      } else return { rows: [], errs: ['첫 줄에 계정ID(또는 점포문서ID)와 점포명이 있어야 해요.'] };
    }
    const out = [], errs = [], seen = new Set();
    for (let i = start; i < rows.length; i++) {
      const id = String(rows[i][idI] || '').trim();
      const name = String(rows[i][nameI] || '').trim();
      const category = catI >= 0 ? String(rows[i][catI] || '').trim() : '';
      if (!id && !name) continue;
      if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) { errs.push((i + 1) + '행: 계정 ID 형식이 맞지 않아요.'); continue; }
      if (!name || name.length > 60) { errs.push((i + 1) + '행: 점포 이름을 1~60자로 적어 주세요.'); continue; }
      if (seen.has(id)) { errs.push((i + 1) + '행: 계정 ID ' + id + ' 가 중복이에요.'); continue; }
      seen.add(id);
      out.push({ id, name, category: category.slice(0, 40) });
    }
    if (!out.length && !errs.length) errs.push('등록할 점포가 없어요.');
    return { rows: out, errs };
  }

  // ---------- 음성 소개 ----------
  const safeAudio = (s, mime) => {
    if (typeof s !== 'string' || s.length < 100 || s.length > AUDIO_MAX) return '';
    if (!/^data:audio\/[A-Za-z0-9.+-]+;base64,[A-Za-z0-9+/=]+$/.test(s)) return '';
    if (mime && !/^audio\//.test(mime)) return '';
    return s;
  };
  function pickRecorderMime() {
    const cands = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'];
    if (!window.MediaRecorder) return '';
    return cands.find(t => { try { return MediaRecorder.isTypeSupported(t); } catch (e) { return false; } }) || '';
  }
  function encodeWav8k(samples) {
    const n = samples.length;
    const buf = new ArrayBuffer(44 + n);
    const v = new DataView(buf);
    const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVE'); w(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
    w(36, 'data'); v.setUint32(40, n, true);
    const out = new Uint8Array(buf, 44);
    for (let i = 0; i < n; i++) {
      const x = Math.max(-1, Math.min(1, samples[i]));
      out[i] = Math.round((x + 1) * 127.5);
    }
    return new Blob([buf], { type: 'audio/wav' });
  }
  function blobToDataUrl(blob) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result || ''));
      r.onerror = () => rej(new Error('음성 파일을 읽지 못했어요.'));
      r.readAsDataURL(blob);
    });
  }
  async function compressVoice(blob) {
    if (!blob) throw new Error('녹음된 소리가 없어요.');
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw new Error('이 브라우저는 음성 처리를 지원하지 않아요. 다른 휴대폰에서 다시 해 주세요.');
    const ctx = new AC();
    try {
      const raw = await blob.arrayBuffer();
      const audio = await ctx.decodeAudioData(raw.slice(0));
      const duration = Math.min(VOICE_SECS, audio.duration || 0);
      if (duration < 0.4) throw new Error('녹음이 너무 짧아요. 1초 이상 말씀해 주세요.');
      const frames = Math.max(1, Math.ceil(duration * 8000));
      const ch0 = audio.getChannelData(0);
      const ch1 = audio.numberOfChannels > 1 ? audio.getChannelData(1) : null;
      const ratio = audio.sampleRate / 8000;
      const samples = new Float32Array(frames);
      for (let i = 0; i < frames; i++) {
        const src = Math.min(ch0.length - 1, Math.floor(i * ratio));
        samples[i] = ch1 ? (ch0[src] + ch1[src]) / 2 : ch0[src];
      }
      const wav = encodeWav8k(samples);
      const data = await blobToDataUrl(wav);
      if (!safeAudio(data, 'audio/wav')) throw new Error('음성 파일이 너무 커요. 조금 더 짧게 녹음해 주세요.');
      return { data, mime: 'audio/wav', duration: Math.max(1, Math.round(duration)) };
    } finally {
      try { await ctx.close(); } catch (e) {}
    }
  }
  async function voiceFromFile(file) {
    if (!file) throw new Error('음성 파일을 골라 주세요.');
    if (file.size > AUDIO_FILE_MAX) throw new Error('음성 파일은 2MB 이하로 올려 주세요.');
    const type = file.type || '';
    if (type && !/^audio\//.test(type) && !/\.(mp3|m4a|wav|ogg|webm|aac|mp4)$/i.test(file.name || '')) {
      throw new Error('음성 파일(mp3, m4a, wav 등)을 골라 주세요.');
    }
    return compressVoice(file);
  }
  async function loadAudio(fb, storeId) {
    try {
      const s = await fb.fs.getDoc(fb.fs.doc(fb.db, 'stores', storeId, 'audio', 'intro'));
      if (!s.exists()) return null;
      const d = s.data();
      const data = safeAudio(d.data, d.mime);
      return data ? { data, mime: d.mime || 'audio/wav', duration: d.duration || 0 } : null;
    } catch (e) { return null; }
  }
  async function saveAudio(fb, uid, storeId, voice) {
    const { fs, db } = fb;
    const stamp = { updatedAt: fs.serverTimestamp(), updatedBy: uid };
    await fs.setDoc(fs.doc(db, 'stores', storeId, 'audio', 'intro'), { data: voice.data, mime: voice.mime, duration: voice.duration | 0, ...stamp });
    await fs.updateDoc(fs.doc(db, 'stores', storeId), { hasVoice: true, ...stamp });
  }
  async function deleteAudio(fb, uid, storeId) {
    const { fs, db } = fb;
    await fs.deleteDoc(fs.doc(db, 'stores', storeId, 'audio', 'intro'));
    await fs.updateDoc(fs.doc(db, 'stores', storeId), { hasVoice: false, updatedAt: fs.serverTimestamp(), updatedBy: uid });
  }
  async function refreshStorePhotoFlag(fb, uid, storeId) {
    let has = false;
    for (const id of STORE_PHOTO_IDS) {
      const url = await loadPhoto(fb, storeId, id);
      if (url) { has = true; break; }
    }
    await fb.fs.updateDoc(fb.fs.doc(fb.db, 'stores', storeId), { hasStorePhoto: has, updatedAt: fb.fs.serverTimestamp(), updatedBy: uid });
    return has;
  }
  function productCard(sid, id, p, actions) {
    return '<article class="pcard' + (p.available === false ? ' soldout' : '') + '" data-pid="' + esc(id) + '">'
      + '<div class="thumb">' + (p.hasPhoto ? '<img data-thumb="' + esc(sid) + '/' + esc(id) + '" hidden alt="">' : '') + '<span>' + (p.hasPhoto ? '📷' : '사진 없음') + '</span></div>'
      + '<div class="pinfo"><b>' + esc(p.name) + '</b>' + (p.available === false ? ' <span class="flag">품절</span>' : '')
      + '<br><span class="price">' + esc(priceText(p)) + '</span>' + (p.type ? '<br><span class="s">' + esc(p.type) + '</span>' : '')
      + '<br><span class="s">질문·답 ' + ((p.consumerQA || []).length) + '개</span></div>'
      + '<div class="pact">' + (actions || '') + '</div></article>';
  }
  window.MStore = { esc, safeUrl, passwordIssue, passwordIssueText, makeAuthGuard, won, priceText, newId, boot, errText, resizePhoto, safePhoto, productForm, bindProductForm, readProductForm,
    saveProduct, deleteProduct, loadPhoto, fillThumbs, storeFields, introFields, contactFields, readStoreFields, storeWrite, productCard,
    normalizeInvite, formatInvite, randomInvite, inviteHash, inviteJoinUrl, parseCsv, rosterFromCsv,
    pickRecorderMime, compressVoice, voiceFromFile, loadAudio, saveAudio, deleteAudio, refreshStorePhotoFlag, safeAudio,
    PHOTO_MAX, AUDIO_MAX, VOICE_SECS, STORE_PHOTO_IDS, INVITE_DAYS, QA_MAX, EMU };
})();
