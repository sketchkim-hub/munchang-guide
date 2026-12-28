/* 손님용 택배 신청 페이지 (parcel.html).
   - 비회원: 신청만 가능, 접수번호를 화면에 보여 줌 (개인정보 보호를 위해 다시 조회 불가)
   - 회원(이메일 로그인): 신청 + 내 신청 내역·상태 보기
   - 개인정보(이름·전화·주소)는 콘솔 로그나 localStorage에 남기지 않습니다. */
'use strict';
(function () {
  const qs = new URLSearchParams(location.search);
  let lang = qs.get('lang') === 'en' ? 'en' : 'ko';
  const EMU = ['localhost', '127.0.0.1'].includes(location.hostname) && qs.has('emu');
  let D = null, P = null, fb = null, fbFailed = false, user = null, authKnown = false, profile = null;
  let view = 'form', done = null, failText = '', myApps = null, myErr = '', formStart = Date.now(), busy = false, notice = '';
  const authGuard = MParcel.makeAuthGuard();
  const $ = s => document.querySelector(s);
  const esc = s => MParcel.esc(s);
  const M = k => MParcel.t(lang, k);
  const U = {
    ko: {
      title: '문창시장 택배 신청', back: '← 큰 버튼 첫 화면', guestNote: '로그인 없이도 바로 신청할 수 있어요.',
      memberWhy: '회원으로 신청하면 내 신청 내역과 처리 상태를 언제든 볼 수 있어요.',
      login: '로그인', signup: '회원가입', logout: '로그아웃', my: '내 신청 내역', form: '택배 신청',
      signedAs: '로그인됨', email: '이메일', pw: '비밀번호 (8자 이상, 공백 없이)', pwLogin: '비밀번호', pw2: '비밀번호 다시',
      nick: '닉네임 (선택)', profileNote: '닉네임만 받아요. 전화번호·주소는 택배 신청할 때만 적고, 회원 정보에는 저장하지 않아요.',
      pwHint: '8자 이상, 공백 없이, 너무 쉬운 비밀번호(숫자만·같은 글자 반복 등)는 쓸 수 없어요.',
      doLogin: '로그인', doSignup: '가입하기', reset: '비밀번호를 잊었어요', resetSent: '입력하신 이메일이 가입되어 있다면 비밀번호 재설정 메일이 갑니다. 메일함을 확인해 주세요.',
      toSignup: '처음이신가요? 회원가입', toLogin: '이미 계정이 있어요 · 로그인', asGuest: '로그인 없이 신청하기',
      noMy: '아직 신청 내역이 없어요.', myNote: '로그인한 상태에서 신청한 건만 보여요. 비회원으로 신청한 건은 보이지 않아요.',
      loadFail: '불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.', refresh: '새로고침',
      submit: '택배 신청하기', sending: '보내는 중…',
      doneTitle: '택배 신청이 접수됐어요', code: '접수번호',
      guestKeep: '접수번호를 캡처하거나 적어 두세요. 개인정보 보호를 위해 비회원 신청은 온라인으로 다시 조회할 수 없어요. 문의하실 때 접수번호를 알려 주세요.',
      memberKeep: '처리 상태는 ‘내 신청 내역’에서 확인할 수 있어요.',
      again: '새 신청 쓰기', copyBox: '시장에 카카오톡·문자로도 알리고 싶으면 아래 내용을 보내세요.',
      saveFail: '접수하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요. 급하시면 아래 내용을 복사해 카카오톡이나 문자로 보내 주세요.',
      offline: '지금은 온라인 접수 서버에 연결할 수 없어요.',
      privacyTitle: '개인정보 수집·이용 안내',
      privacyItems: '수집 항목: 보내는 분·받는 분의 이름, 연락처, 주소, 점포명, 물품 정보, 요청사항 (회원은 이메일 포함)',
      privacyPurpose: '이용 목적: 택배 접수와 배송 관련 연락',
      privacyKeep: '보관 기간: [관리자 확인 필요]',
      privacyWho: '신청 내용은 관리자와, 회원인 경우 본인만 볼 수 있어요.',
      privacyRefuse: '동의하지 않으실 수 있지만, 동의하지 않으면 택배 신청을 할 수 없어요.',
      errEmail: '이메일 형식을 확인해 주세요.', errPw: '비밀번호는 8자 이상으로 정해 주세요.', errPw2: '두 비밀번호가 달라요.',
      errPwSpace: '비밀번호에 공백을 넣을 수 없어요.', errNick: '닉네임은 40자 이하로 적어 주세요.',
      errAuth: '이메일 또는 비밀번호가 맞지 않아요.', errInUse: '이미 가입된 이메일이에요. 로그인해 주세요.',
      errMany: '시도가 많았어요. 잠시 뒤 다시 해 주세요.', errNet: '인터넷 연결을 확인해 주세요.', errGeneric: '처리하지 못했어요. 다시 시도해 주세요.',
      errWeak: '더 어려운 비밀번호로 정해 주세요.', tooFast: '조금만 천천히 확인한 뒤 다시 눌러 주세요.',
      waitLogin: '잠시 뒤에 다시 시도해 주세요.',
      recv: '받는 분', item: '물품', dateW: '희망일', guide: '택배 요금·마감 안내 보기', share: '이 신청 페이지 주소',
      deskTitle: '택배 접수 문의', deskHint: '번호를 누르면 바로 전화할 수 있어요.',
      welcome: '가입됐어요. 이제 신청하면 내 신청 내역에 남아요.', loggedIn: '로그인됐어요.'
    },
    en: {
      title: 'Munchang Market parcel request', back: '← Big-button home', guestNote: 'You can apply without signing in.',
      memberWhy: 'Sign in to see your past requests and their status.',
      login: 'Sign in', signup: 'Sign up', logout: 'Sign out', my: 'My requests', form: 'New request',
      signedAs: 'Signed in', email: 'Email', pw: 'Password (8+ characters, no spaces)', pwLogin: 'Password', pw2: 'Repeat password',
      nick: 'Nickname (optional)', profileNote: 'We only ask for a nickname. Phone and address are entered on the parcel form and are not stored on the member profile.',
      pwHint: 'Use 8+ characters, no spaces, and avoid easy passwords (digits only, repeated characters, and similar).',
      doLogin: 'Sign in', doSignup: 'Create account', reset: 'Forgot password', resetSent: 'If this email has an account, a reset email is on its way.',
      toSignup: 'New here? Sign up', toLogin: 'I have an account · Sign in', asGuest: 'Apply without signing in',
      noMy: 'No requests yet.', myNote: 'Only requests sent while signed in are shown.',
      loadFail: 'Could not load. Please try again later.', refresh: 'Refresh',
      submit: 'Send request', sending: 'Sending…',
      doneTitle: 'Your parcel request was received', code: 'Receipt no.',
      guestKeep: 'Please save this receipt number. To protect personal data, guest requests cannot be looked up online. Quote this number when you contact us.',
      memberKeep: 'You can check the status in “My requests”.',
      again: 'New request', copyBox: 'You can also send the text below to the market by KakaoTalk or SMS.',
      saveFail: 'Could not send. Check your connection and try again, or copy the text below and send it by KakaoTalk or SMS.',
      offline: 'The online request server is not reachable right now.',
      privacyTitle: 'Personal information notice',
      privacyItems: 'We collect: sender and recipient name, phone, address, shop name, item details, notes (email for members)',
      privacyPurpose: 'Purpose: receiving the parcel and contacting you about delivery',
      privacyKeep: 'Kept for: [to be confirmed by the admin]',
      privacyWho: 'Only the admin, and you if signed in, can see the request.',
      privacyRefuse: 'You may refuse, but then we cannot take the request.',
      errEmail: 'Check the email address.', errPw: 'Use at least 8 characters.', errPw2: 'The passwords do not match.',
      errPwSpace: 'Password cannot contain spaces.', errNick: 'Nickname must be 40 characters or fewer.',
      errAuth: 'Wrong email or password.', errInUse: 'This email already has an account. Please sign in.',
      errMany: 'Too many tries. Please wait a moment.', errNet: 'Check your internet connection.', errGeneric: 'Something went wrong. Please try again.',
      errWeak: 'Please choose a stronger password.', tooFast: 'Please check the form, then press again.',
      waitLogin: 'Please wait a moment and try again.',
      recv: 'Recipient', item: 'Item', dateW: 'Date wanted', guide: 'Rates and cut-off', share: 'Link to this page',
      deskTitle: 'Parcel desk', deskHint: 'Tap the number to call.',
      welcome: 'Account created. Your requests will now be listed.', loggedIn: 'Signed in.'
    }
  };
  const u = k => (U[lang] || U.ko)[k];

  function seoulNow() {
    const p = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
    const g = t => p.find(x => x.type == t).value;
    return { dow: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(g('weekday')), min: +g('hour') * 60 + +g('minute'), hm: g('hour') + ':' + g('minute'), y: g('year'), m: g('month'), d: g('day') };
  }
  function authErr(e) {
    const c = (e && e.code) || '';
    if (/invalid-email/.test(c)) return u('errEmail');
    if (/email-already-in-use/.test(c)) return u('errInUse');
    if (/weak-password|password-does-not-meet/.test(c)) return u('errWeak');
    if (/too-many-requests/.test(c)) return u('errMany');
    if (/network/.test(c)) return u('errNet');
    if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return u('errAuth');
    return u('errGeneric');
  }
  function pageUrl() { return location.origin + location.pathname; }
  function guideUrl() { return 'index.html' + (lang === 'en' ? '?lang=en' : ''); }
  function deskPhone() {
    const phone = ((P && P.contact_phone) || (D && D.parcel_info && D.parcel_info.contact_phone) || '010-4231-0633').trim() || '010-4231-0633';
    return phone;
  }
  function deskPhoneHTML() {
    const phone = deskPhone();
    const tel = phone === '010-4231-0633' ? '010-4231-0633' : phone.replace(/[^\d+]/g, '');
    return `<p class="deskphone" id="deskPhone"><span class="desk-label">${esc(u('deskTitle'))}</span>`
      + `<a class="tel" href="tel:${esc(tel)}">${esc(phone)}</a>`
      + `<span class="s">${esc(u('deskHint'))}</span></p>`;
  }

  // ---------- 화면 ----------
  function acctBar() {
    if (!fb) return '';
    if (!authKnown) return '<p class="s">…</p>';
    if (user) {
      return `<div class="acct"><span>👤 ${esc(user.email || '')} · ${esc(u('signedAs'))}</span>
        <button type="button" data-v="${view === 'my' ? 'form' : 'my'}">${esc(view === 'my' ? u('form') : u('my'))}</button>
        <button type="button" data-act="logout">${esc(u('logout'))}</button></div>`;
    }
    return `<div class="acct"><span>${esc(u('guestNote'))}</span>
      <button type="button" data-v="login">${esc(u('login'))}</button>
      <button type="button" data-v="signup">${esc(u('signup'))}</button></div>`;
  }
  function privacyBox() {
    return `<div class="privacy"><b>${esc(u('privacyTitle'))}</b><ul>
      <li>${esc(u('privacyItems'))}</li><li>${esc(u('privacyPurpose'))}</li>
      <li class="pending">${esc(u('privacyKeep'))}</li><li>${esc(u('privacyWho'))}</li><li>${esc(u('privacyRefuse'))}</li></ul></div>`;
  }
  function formHTML() {
    const shops = (P.shops || []).map(s => `<option value="${esc(s)}">${esc(s)}</option>`).join('');
    const weights = P.rates.map(r => `<option value="${r.max_kg}">${esc(MParcel.weightLabel(P, r.max_kg, lang))}</option>`).join('')
      + `<option value="over">${esc(MParcel.weightLabel(P, 'over', lang))}</option>`;
    const today = MParcel.todayKey(seoulNow());
    const pf = profile || {};
    const senderName = pf.nickname || pf.name || '';
    return `${deskPhoneHTML()}<form id="parcelForm" novalidate autocomplete="on">
      <h2 id="apply">${esc(M('apply'))}</h2>
      ${user ? '' : `<p class="s">${esc(u('memberWhy'))}</p>`}
      <p class="boxnote">${esc(M('boxFeeNote'))}</p>
      <fieldset><legend>${esc(M('from'))}</legend>
        <div class="row2">
          <label class="fld">${esc(M('senderName'))}<input name="senderName" maxlength="80" autocomplete="name" value="${esc(senderName)}"></label>
          <label class="fld">${esc(M('senderPhone'))}<input name="senderPhone" maxlength="20" inputmode="tel" autocomplete="tel" value="${esc(pf.phone || '')}"></label>
        </div>
        <label class="fld">${esc(M('shop'))}<select name="shop"><option value="">${esc(M('shopNone'))}</option>${shops}<option value="__other">${esc(M('shopOther'))}</option></select></label>
        <label class="fld" id="shopCustomWrap" hidden>${esc(M('shopCustom'))}<input name="shopCustom" maxlength="80"></label>
      </fieldset>
      <fieldset><legend>${esc(M('to'))}</legend>
        <div class="row2">
          <label class="fld">${esc(M('recvName'))}<input name="recipientName" maxlength="80" autocomplete="off"></label>
          <label class="fld">${esc(M('recvPhone'))}<input name="recipientPhone" maxlength="20" inputmode="tel" autocomplete="off"></label>
        </div>
        <label class="fld">${esc(M('address'))}<textarea name="address" maxlength="300" rows="2" autocomplete="off"></textarea></label>
      </fieldset>
      <label class="fld">${esc(M('itemType'))}<input name="itemType" maxlength="120"></label>
      <div class="row2">
        <label class="fld">${esc(M('qty'))}<input name="qty" type="number" min="1" max="999" inputmode="numeric" value="1"></label>
        <label class="fld">${esc(M('weight'))}<select name="weight"><option value="">${lang === 'en' ? 'Select' : '선택'}</option>${weights}</select></label>
      </div>
      <input type="hidden" name="service" value="intercity">
      <label class="fld">${esc(M('date'))}<input name="date" type="date" min="${today}"></label>
      <label class="fld">${esc(M('note'))}<textarea name="note" maxlength="500" rows="2" placeholder="${esc(M('notePh'))}"></textarea></label>
      <div class="hp" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></div>
      <p id="estimate" class="est">${esc(M('estimate'))}: —</p>
      <p id="cutoffWarn" class="warn"></p>
      ${privacyBox()}
      <label class="check"><input type="checkbox" name="consent"> ${esc(M('consent'))}</label>
      <p id="formErr" class="err" role="alert"></p>
      <button class="primary big" type="submit">${esc(u('submit'))}</button>
    </form>
    <details class="guidebox"><summary>${esc(u('guide'))}</summary>${MParcel.guideHTML(P, lang, seoulNow(), D.meta.phone)}</details>`;
  }
  function doneHTML() {
    const a = done;
    const guest = !a.ownerUid;
    let h = `<section class="done"><h2>✅ ${esc(u('doneTitle'))}</h2>
      <p class="s">${esc(u('code'))}</p><p class="code" id="receiptCode">${esc(a.id)}</p>
      <p class="${guest ? 'banner' : 's'}">${esc(guest ? u('guestKeep') : u('memberKeep'))}</p>
      ${deskPhoneHTML()}
      <p class="s">${esc(u('copyBox'))}</p>
      <textarea id="reqText" readonly></textarea>
      <div class="btns"><button type="button" data-act="copy">${esc(M('copy'))}</button>
        <button type="button" data-act="share">${esc(M('share'))}</button></div>
      <p id="copyMsg" class="s"></p>
      <div class="btns"><button type="button" class="primary" data-v="form">${esc(u('again'))}</button>
      ${guest ? '' : `<button type="button" data-v="my">${esc(u('my'))}</button>`}</div></section>`;
    return h;
  }
  function loginHTML() {
    return `<form id="loginForm" novalidate><h2>${esc(u('login'))}</h2>
      <p class="s">${esc(u('memberWhy'))}</p>
      <label class="fld">${esc(u('email'))}<input id="lgEmail" type="email" autocomplete="username" maxlength="120"></label>
      <label class="fld">${esc(u('pwLogin'))}<input id="lgPw" type="password" autocomplete="current-password" maxlength="128"></label>
      <p id="authErr" class="err" role="alert"></p><p id="authMsg" class="s" role="status"></p>
      <button class="primary big" type="submit">${esc(u('doLogin'))}</button>
      <div class="btns"><button type="button" data-act="reset">${esc(u('reset'))}</button>
      <button type="button" data-v="signup">${esc(u('toSignup'))}</button>
      <button type="button" data-v="form">${esc(u('asGuest'))}</button></div></form>`;
  }
  function signupHTML() {
    return `<form id="signupForm" novalidate><h2>${esc(u('signup'))}</h2>
      <p class="s">${esc(u('memberWhy'))}</p>
      <label class="fld">${esc(u('email'))}<input id="suEmail" type="email" autocomplete="username" maxlength="120"></label>
      <label class="fld">${esc(u('pw'))}<input id="suPw" type="password" autocomplete="new-password" maxlength="128"></label>
      <label class="fld">${esc(u('pw2'))}<input id="suPw2" type="password" autocomplete="new-password" maxlength="128"></label>
      <p class="s">${esc(u('pwHint'))}</p>
      <label class="fld">${esc(u('nick'))}<input id="suNick" maxlength="40" autocomplete="nickname"></label>
      <p class="s">${esc(u('profileNote'))}</p>
      <p id="authErr" class="err" role="alert"></p>
      <button class="primary big" type="submit">${esc(u('doSignup'))}</button>
      <div class="btns"><button type="button" data-v="login">${esc(u('toLogin'))}</button>
      <button type="button" data-v="form">${esc(u('asGuest'))}</button></div></form>`;
  }
  function myHTML() {
    let body;
    if (myErr) body = `<p class="err">${esc(myErr)}</p>`;
    else if (!myApps) body = '<p class="s">…</p>';
    else if (!myApps.length) body = `<p>${esc(u('noMy'))}</p>`;
    else body = myApps.map(a => `<article class="appcard mine"><header><b>${esc(a.id)}</b>
        <span class="st st-${esc(a.status)}">${esc(MParcel.statusLabel(a.status, lang))}</span></header>
        <p class="s">${esc(MParcel.createdText(a))}</p>
        <p>${esc(u('recv'))}: ${esc(a.recipientName)}<br>${esc(u('item'))}: ${esc(a.itemType)} · ${esc(a.qty)} · ${esc(a.weightLabel)}<br>
        ${esc(u('dateW'))}: ${esc(a.date)} · ${esc(a.estimateText)}</p></article>`).join('');
    return `<section><h2>${esc(u('my'))}</h2><p class="s">${esc(u('myNote'))}</p>
      <div class="btns"><button type="button" data-act="reloadMy">${esc(u('refresh'))}</button>
      <button type="button" class="primary" data-v="form">${esc(u('form'))}</button></div>${body}</section>`;
  }
  function render() {
    if (!P) return;
    document.documentElement.lang = lang;
    document.title = u('title');
    $('#appName').textContent = u('title');
    document.querySelectorAll('.langs button').forEach(b => b.classList.toggle('on', b.dataset.lang === lang));
    if ((view === 'my') && authKnown && !user) view = 'login';
    if ((view === 'login' || view === 'signup') && user) view = 'form';
    if (view === 'done' && !done) view = 'form';
    let body = '';
    if (view === 'login') body = loginHTML();
    else if (view === 'signup') body = signupHTML();
    else if (view === 'my') body = myHTML();
    else if (view === 'done') body = doneHTML();
    else body = formHTML();
    const off = fbFailed ? `<p class="banner">${esc(u('offline'))}</p>` : '';
    const note = notice ? `<p class="okmsg" role="status">${esc(notice)}</p>` : '';
    notice = '';
    $('#applyRoot').innerHTML = `<p class="backlink"><a href="${guideUrl()}">${esc(u('back'))}</a></p>${acctBar()}${note}${off}${body}`;
    if (view === 'done') document.getElementById('reqText').value = MParcel.requestText(done, P, lang);
    if (view === 'form') { formStart = Date.now(); updateEstimate(); if (failText) showFail(); }
    const share = MParcel.safeUrl(pageUrl(), ['https:', 'http:']) || pageUrl();
    $('#disc').innerHTML = `${esc(u('share'))}: <a class="adminlink" href="${esc(share)}">${esc(pageUrl())}</a>`;
  }
  function go(v) {
    view = v;
    const h = v === 'form' ? '' : '#' + v;
    if (location.hash !== h && v !== 'done') history.replaceState(null, '', location.pathname + location.search + h);
    render();
    if (v === 'my') loadMy();
    const root = document.getElementById('applyRoot'); if (root) root.scrollTop = 0;
    window.scrollTo(0, 0);
  }
  function updateEstimate() {
    const form = document.getElementById('parcelForm');
    if (!form) return;
    const fd = new FormData(form);
    const weightId = String(fd.get('weight') || '');
    const est = document.getElementById('estimate');
    const warn = document.getElementById('cutoffWarn');
    if (est) est.textContent = M('estimate') + ': ' + (weightId ? MParcel.estimate(P, 'intercity', weightId, lang).text : '—');
    if (warn) warn.textContent = MParcel.cutoffWarning(P, lang, seoulNow(), 'intercity', String(fd.get('date') || ''));
  }
  function showFail() {
    const form = document.getElementById('parcelForm');
    if (!form || !failText) return;
    form.insertAdjacentHTML('beforeend', `<div id="failBox"><p class="err">${esc(u('saveFail'))}</p><textarea id="reqText" readonly></textarea>
      <div class="btns"><button type="button" data-act="copy">${esc(M('copy'))}</button><button type="button" data-act="share">${esc(M('share'))}</button></div><p id="copyMsg" class="s"></p></div>`);
    document.getElementById('reqText').value = failText;
  }

  // ---------- 신청 ----------
  async function submitParcel(form) {
    if (busy) return;
    const errEl = document.getElementById('formErr');
    const fd = new FormData(form);
    const shopSel = String(fd.get('shop') || '');
    const input = {
      senderName: String(fd.get('senderName') || '').trim(),
      senderPhone: String(fd.get('senderPhone') || '').trim(),
      shopName: shopSel === '__other' ? String(fd.get('shopCustom') || '').trim() : shopSel,
      recipientName: String(fd.get('recipientName') || '').trim(),
      recipientPhone: String(fd.get('recipientPhone') || '').trim(),
      address: String(fd.get('address') || '').trim(),
      itemType: String(fd.get('itemType') || '').trim(),
      qty: Number(fd.get('qty')),
      weightId: String(fd.get('weight') || ''),
      service: 'intercity',
      date: String(fd.get('date') || ''),
      note: String(fd.get('note') || '').trim(),
      consent: !!(form.consent && form.consent.checked)
    };
    const errors = MParcel.validate(input);
    if (errors.length) {
      const rest = errors.filter(e => e !== 'consent');
      errEl.textContent = !rest.length ? M('errConsent')
        : rest.every(e => /Phone/.test(e)) ? M('errPhone')
        : rest.length === 1 && rest[0] === 'qty' ? M('errQty') : M('errRequired');
      const name = errors[0] === 'weightId' ? 'weight' : errors[0];
      const el = form.querySelector('[name="' + name + '"]');
      if (el && el.focus) el.focus();
      return;
    }
    const app = MParcel.pickApp({
      id: MParcel.newId(), ...input,
      weightLabel: MParcel.weightLabel(P, input.weightId, lang),
      estimateText: MParcel.estimate(P, 'intercity', input.weightId, lang).text,
      status: 'received', lang, consent: true
    });
    // 스팸 방지: 숨은 칸이 채워졌으면 저장하지 않고 끝낸 것처럼 보입니다.
    if (String(fd.get('website') || '')) { done = { ...app, createdAt: MParcel.seoulStamp(new Date()) }; go('done'); return; }
    if (Date.now() - formStart < 3000) { errEl.textContent = u('tooFast'); return; }
    if (!MParcel.allowSubmit()) { errEl.textContent = M('errLimit'); return; }
    const button = form.querySelector('[type="submit"]');
    busy = true; if (button) { button.disabled = true; button.textContent = u('sending'); }
    failText = '';
    const old = document.getElementById('failBox'); if (old) old.remove();
    try {
      const c = await cloud();
      if (!c) throw new Error('offline');
      let saved = null;
      for (let i = 0; i < 2 && !saved; i++) {
        const id = i === 0 ? app.id : MParcel.newId();
        const docData = { ...app, id, createdAt: c.fs.serverTimestamp() };
        if (user) docData.ownerUid = user.uid;
        try {
          await c.fs.setDoc(c.fs.doc(c.db, 'applications', id), docData);
          saved = { ...docData, createdAt: MParcel.seoulStamp(new Date()) };
        } catch (e) {
          // 같은 번호가 이미 있으면(드묾) 새 번호로 한 번 더 시도
          if (!(e && e.code === 'permission-denied') || i === 1) throw e;
        }
      }
      done = saved; myApps = null;
      go('done');
    } catch (e) {
      failText = MParcel.requestText({ ...app, createdAt: MParcel.seoulStamp(new Date()) }, P, lang);
      showFail();
    } finally {
      busy = false;
      if (button && button.isConnected) { button.disabled = false; button.textContent = u('submit'); }
    }
  }

  // ---------- 회원 ----------
  async function doLogin() {
    const err = document.getElementById('authErr');
    const email = document.getElementById('lgEmail').value.trim();
    const pw = document.getElementById('lgPw').value;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = u('errEmail'); return; }
    if (authGuard.waitMs() > 0) { err.textContent = u('waitLogin'); return; }
    try { await fb.au.signInWithEmailAndPassword(fb.auth, email, pw); authGuard.ok(); notice = u('loggedIn'); }
    catch (e) { authGuard.fail(); err.textContent = authErr(e); }
  }
  async function doSignup() {
    const err = document.getElementById('authErr');
    const email = document.getElementById('suEmail').value.trim();
    const pw = document.getElementById('suPw').value, pw2 = document.getElementById('suPw2').value;
    const nick = (document.getElementById('suNick') || {}).value ? document.getElementById('suNick').value.trim() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = u('errEmail'); return; }
    const pwIssue = MParcel.passwordIssue(pw);
    if (pwIssue === 'short') { err.textContent = u('errPw'); return; }
    if (pwIssue === 'space') { err.textContent = u('errPwSpace'); return; }
    if (pwIssue) { err.textContent = u('errWeak'); return; }
    if (pw !== pw2) { err.textContent = u('errPw2'); return; }
    if (nick.length > 40) { err.textContent = u('errNick'); return; }
    if (authGuard.waitMs() > 0) { err.textContent = u('waitLogin'); return; }
    try {
      const cred = await fb.au.createUserWithEmailAndPassword(fb.auth, email, pw);
      authGuard.ok();
      if (nick) {
        profile = { nickname: nick, name: nick, phone: '' };
        try { await fb.fs.setDoc(fb.fs.doc(fb.db, 'users', cred.user.uid), { nickname: nick, name: nick, updatedAt: fb.fs.serverTimestamp() }); } catch (e) { /* 프로필은 선택 사항 */ }
      }
      notice = u('welcome');
      go('form');
    } catch (e) { authGuard.fail(); err.textContent = authErr(e); }
  }
  async function doReset() {
    const err = document.getElementById('authErr'), msg = document.getElementById('authMsg');
    const email = (document.getElementById('lgEmail') || {}).value || '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { err.textContent = u('errEmail'); return; }
    if (authGuard.waitMs() > 0) { err.textContent = u('waitLogin'); return; }
    try { await fb.au.sendPasswordResetEmail(fb.auth, email.trim()); } catch (e) { /* 가입 여부를 드러내지 않음 */ }
    authGuard.fail();
    err.textContent = ''; msg.textContent = u('resetSent');
  }
  async function loadMy() {
    if (!fb || !user) return;
    myErr = '';
    try {
      const { fs, db } = fb;
      const snap = await fs.getDocs(fs.query(fs.collection(db, 'applications'), fs.where('ownerUid', '==', user.uid), fs.limit(100)));
      myApps = snap.docs.map(d => d.data()).sort((a, b) => MParcel.createdKey(b) - MParcel.createdKey(a));
    } catch (e) { myErr = u('loadFail'); }
    if (view === 'my') render();
  }
  async function loadProfile() {
    profile = null;
    if (!fb || !user) return;
    try {
      const s = await fb.fs.getDoc(fb.fs.doc(fb.db, 'users', user.uid));
      if (s.exists()) profile = { nickname: s.data().nickname || '', name: s.data().name || '', phone: s.data().phone || '' };
    } catch (e) { /* 없음 */ }
    const f = document.getElementById('parcelForm');
    if (f && profile) {
      if (!f.senderName.value) f.senderName.value = profile.nickname || profile.name;
      if (!f.senderPhone.value && profile.phone) f.senderPhone.value = profile.phone;
    }
  }

  // ---------- Firebase ----------
  let cloudP = null;
  function cloud() {
    if (cloudP) return cloudP;
    cloudP = (async () => {
      if (!MParcel.firebaseReady()) return null;
      try {
        const V = 'https://www.gstatic.com/firebasejs/10.14.1/';
        const appMod = await import(V + 'firebase-app.js');
        const fs = await import(V + 'firebase-firestore.js');
        const au = await import(V + 'firebase-auth.js');
        const app = appMod.initializeApp(window.FIREBASE_CONFIG);
        const db = fs.getFirestore(app), auth = au.getAuth(app);
        if (EMU) { fs.connectFirestoreEmulator(db, '127.0.0.1', 8080); au.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); }
        fb = { db, auth, fs, au };
        return fb;
      } catch (e) { fbFailed = true; return null; }
    })();
    return cloudP;
  }
  async function boot() {
    try { localStorage.removeItem(MParcel.KEYS.apps); } catch (e) { /* 예전 버전이 이 기기에 남긴 신청서 삭제 */ }
    const d = await fetch('data.json').then(r => r.json());
    D = d;
    P = MParcel.merge(d.parcel_info, null);
    const h = location.hash.slice(1);
    if (['login', 'signup', 'my'].includes(h)) view = h;
    render();
    const c = await cloud();
    if (!c) { authKnown = true; render(); return; }
    c.fs.onSnapshot(c.fs.doc(c.db, 'settings', 'parcel'), snap => {
      if (!snap.exists()) return;
      P = MParcel.merge(D.parcel_info, snap.data());
      if (!document.getElementById('parcelForm')) return;
      const g = document.querySelector('.guidebox');
      if (g) g.innerHTML = `<summary>${esc(u('guide'))}</summary>` + MParcel.guideHTML(P, lang, seoulNow(), D.meta.phone);
      const desk = document.getElementById('deskPhone');
      if (desk) desk.outerHTML = deskPhoneHTML();
      updateEstimate();
    }, () => {});
    c.au.onAuthStateChanged(c.auth, async usr => {
      const was = user && user.uid;
      user = usr; authKnown = true;
      if ((usr && usr.uid) !== was) { myApps = null; profile = null; }
      const editing = document.getElementById('parcelForm') && document.activeElement && document.activeElement.closest && document.activeElement.closest('#parcelForm');
      if (!editing) render(); else { const bar = document.querySelector('.acct'); if (bar) bar.outerHTML = acctBar(); }
      if (usr) { loadProfile(); if (view === 'my') loadMy(); }
    });
  }

  // ---------- 이벤트 ----------
  document.addEventListener('click', async e => {
    const lb = e.target.closest('.langs [data-lang]');
    if (lb) {
      lang = lb.dataset.lang === 'en' ? 'en' : 'ko';
      const url = new URL(location.href);
      if (lang === 'en') url.searchParams.set('lang', 'en'); else url.searchParams.delete('lang');
      history.replaceState(null, '', url);
      if (view === 'form') failText = '';
      render(); return;
    }
    const v = e.target.closest('[data-v]');
    if (v) { if (v.dataset.v === 'form') { done = null; failText = ''; } go(v.dataset.v); return; }
    const a = e.target.closest('[data-act]');
    if (!a) return;
    const act = a.dataset.act;
    if (act === 'logout') { try { await fb.au.signOut(fb.auth); } catch (err) {} myApps = null; profile = null; go('form'); return; }
    if (act === 'reset') return doReset();
    if (act === 'reloadMy') { myApps = null; render(); return loadMy(); }
    const ta = document.getElementById('reqText');
    const text = ta ? ta.value : '';
    const say = m => { const n = document.getElementById('copyMsg'); if (n) n.textContent = m; };
    if (act === 'copy' || (act === 'share' && !navigator.share)) {
      let ok = false;
      try { await navigator.clipboard.writeText(text); ok = true; } catch (err) {
        if (ta) { ta.focus(); ta.select(); try { ok = document.execCommand('copy'); } catch (x) { ok = false; } }
      }
      say(ok ? M('copied') : M('copyFail'));
    } else if (act === 'share') {
      try { await navigator.share({ text }); } catch (err) { /* 닫음 */ }
    }
  });
  document.addEventListener('change', e => {
    const f = e.target.closest && e.target.closest('#parcelForm');
    if (!f) return;
    if (e.target.name === 'shop') { const w = document.getElementById('shopCustomWrap'); if (w) w.hidden = f.shop.value !== '__other'; }
    updateEstimate();
  });
  document.addEventListener('submit', e => {
    e.preventDefault();
    if (e.target.id === 'parcelForm') submitParcel(e.target);
    if (e.target.id === 'loginForm') doLogin();
    if (e.target.id === 'signupForm') doSignup();
  });
  window.addEventListener('hashchange', () => {
    const h = location.hash.slice(1);
    const nv = ['login', 'signup', 'my'].includes(h) ? h : 'form';
    if (nv !== view) go(nv);
  });
  boot();
  if ('serviceWorker' in navigator && !EMU) navigator.serviceWorker.register('sw.js');
})();
