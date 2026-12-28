// AI 해커 시나리오 레드팀 테스트 (Firestore 에뮬레이터)
import { test, before, after, beforeEach } from 'node:test';
import fs from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, getDocs, collection, query, where, limit, serverTimestamp, Timestamp, writeBatch } from 'firebase/firestore';

const ADMIN = '5NXYGD7hoFPBOCUJLFG2YXhzCMt1';
const HASH = 'cd'.repeat(32);
let env;
const db = ctx => ctx.firestore();
const guest = () => db(env.unauthenticatedContext());
const as = uid => db(env.authenticatedContext(uid));
const asMail = (uid, verified) => db(env.authenticatedContext(uid, { email: uid + '@test.invalid', email_verified: verified }));

function app(id, extra = {}) {
  return {
    id, createdAt: serverTimestamp(), senderName: '홍길동', senderPhone: '010-1234-5678', shopName: '',
    recipientName: '김철수', recipientPhone: '010-9876-5432', address: '서울시 중구 1', itemType: '건어물', qty: 1,
    weightId: '2', weightLabel: '2kg까지', service: 'intercity', estimateText: '4,000원', date: '2026-12-10',
    note: '', consent: true, status: 'received', lang: 'ko', ...extra
  };
}
function store(uid, extra = {}) {
  return { name: '커피향', category: '카페', location: '1동', description: '', storePhone: '', hours: '',
    consent: true, published: true, updatedAt: serverTimestamp(), updatedBy: uid, ...extra };
}

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-munchang',
    firestore: { rules: fs.readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'), host: '127.0.0.1', port: 8080 }
  });
});
after(async () => { await env.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async c => {
    const f = c.firestore();
    const now = Timestamp.now();
    await setDoc(doc(f, 'admins', 'admin2'), { note: 'console-added' });
    await setDoc(doc(f, 'users', 'alice'), { nickname: '앨리스', name: '앨리스', phone: '01011112222', updatedAt: now });
    await setDoc(doc(f, 'applications', 'MC-20261201-OWN1'), { ...app('MC-20261201-OWN1'), createdAt: now, ownerUid: 'alice' });
    await setDoc(doc(f, 'stores', 'mc158'), { ...store(ADMIN), updatedAt: now });
    await setDoc(doc(f, 'stores', 'mc158', 'products', 'p1'), {
      name: '아메리카노', type: '음료', price: 3000, priceNote: '1잔', description: '', consumerQA: [],
      available: true, hasPhoto: false, sort: 0, updatedAt: now, updatedBy: ADMIN
    });
    await setDoc(doc(f, 'merchants', 'owner158'), {
      name: '사장', storeName: '커피향', phone: '010-1111-2222', status: 'approved', storeId: 'mc158',
      createdAt: now, updatedAt: now, reviewedAt: now
    });
    await setDoc(doc(f, 'inviteCodes', HASH), { storeId: 'mc158', expiresAt: Timestamp.fromDate(new Date(Date.now() + 86400000)), used: false, createdAt: now });
  });
});

// --- 정상 시나리오 ---
test('정상: 공개 점포 커피향 조회', async () => {
  await assertSucceeds(getDoc(doc(guest(), 'stores', 'mc158')));
  await assertSucceeds(getDocs(collection(guest(), 'stores', 'mc158', 'products')));
});
test('정상: 일반 회원 최소 정보 프로필', () => assertSucceeds(setDoc(doc(as('newbie'), 'users', 'newbie'), { nickname: '손님', name: '손님', updatedAt: serverTimestamp() })));
test('정상: 회원 본인 택배 조회', () => assertSucceeds(getDocs(query(collection(as('alice'), 'applications'), where('ownerUid', '==', 'alice'), limit(20)))));
test('정상: 점포 사장님 본인 점포 수정', () => assertSucceeds(updateDoc(doc(as('owner158'), 'stores', 'mc158'), { hours: '09:00-18:00', updatedAt: serverTimestamp(), updatedBy: 'owner158' })));
test('정상: 관리자(이메일 검증) 신청 목록', () => assertSucceeds(getDocs(collection(asMail(ADMIN, true), 'applications'))));
test('정상: 기존 UID 관리자(이메일 토큰 없음) 목록', () => assertSucceeds(getDocs(collection(as(ADMIN), 'applications'))));

// --- 권한 상승 ---
test('공격: 일반 유저 role 필드 주입 거부', () => assertFails(setDoc(doc(as('mallory'), 'users', 'mallory'), { nickname: 'x', role: 'admin', updatedAt: serverTimestamp() })));
test('공격: 일반 유저 isAdmin 주입 거부', () => assertFails(setDoc(doc(as('mallory'), 'users', 'mallory'), { nickname: 'x', isAdmin: true, updatedAt: serverTimestamp() })));
test('공격: 스스로 admins 문서 생성 거부', () => assertFails(setDoc(doc(as('mallory'), 'admins', 'mallory'), { admin: true })));
test('공격: 상인 가입 때 approved 위조 거부', () => assertFails(setDoc(doc(as('mallory'), 'merchants', 'mallory'), {
  name: '악성', storeName: '커피향', phone: '010-0000-0000', status: 'approved', storeId: 'mc158',
  createdAt: serverTimestamp(), updatedAt: serverTimestamp()
})));
test('공격: 점포 published 위조 생성 거부', () => assertFails(setDoc(doc(as('mallory'), 'stores', 'hack1'), store('mallory'))));
test('공격: 신청 consent/status 위조 거부', () => assertFails(setDoc(doc(guest(), 'applications', 'MC-20261208-HACK'), app('MC-20261208-HACK', { status: 'done', consent: true }))));
test('공격: 미검증 이메일 관리자 UID 거부', () => assertFails(getDocs(collection(asMail(ADMIN, false), 'applications'))));
test('공격: 미검증 이메일 admins 문서 계정 거부', () => assertFails(getDocs(collection(asMail('admin2', false), 'applications'))));
test('정상: 검증된 admins 문서 계정 허용', () => assertSucceeds(getDocs(collection(asMail('admin2', true), 'applications'))));

// --- 타인 데이터 ---
test('공격: 타인 회원정보 get 거부', () => assertFails(getDoc(doc(as('mallory'), 'users', 'alice'))));
test('공격: 회원 목록 list 거부', () => assertFails(getDocs(collection(as('mallory'), 'users'))));
test('공격: 타인 회원정보 수정 거부', () => assertFails(setDoc(doc(as('mallory'), 'users', 'alice'), { nickname: 'hack', updatedAt: serverTimestamp() })));
test('공격: 타인 회원정보 삭제 거부', () => assertFails(deleteDoc(doc(as('mallory'), 'users', 'alice'))));
test('공격: 타인 택배 get 거부', () => assertFails(getDoc(doc(as('mallory'), 'applications', 'MC-20261201-OWN1'))));
test('공격: 택배 전체 list 거부', () => assertFails(getDocs(collection(as('mallory'), 'applications'))));
test('공격: 타인 택배 수정 거부', () => assertFails(updateDoc(doc(as('mallory'), 'applications', 'MC-20261201-OWN1'), { status: 'cancelled' })));
test('공격: 타인 택배 삭제 거부', () => assertFails(deleteDoc(doc(as('mallory'), 'applications', 'MC-20261201-OWN1'))));
test('공격: 상인 목록 list 거부', () => assertFails(getDocs(collection(as('mallory'), 'merchants'))));
test('공격: 타인 상인 정보 get 거부', () => assertFails(getDoc(doc(as('mallory'), 'merchants', 'owner158'))));

// --- 초대코드·점포 ---
test('공격: 초대코드 목록 열거 거부', async () => {
  await assertFails(getDocs(collection(guest(), 'inviteCodes')));
  await assertFails(getDocs(collection(as('mallory'), 'inviteCodes')));
  await assertFails(getDocs(collection(asMail(ADMIN, true), 'inviteCodes')));
});
test('공격: 해시 형식이 아닌 초대 get 거부', () => assertFails(getDoc(doc(guest(), 'inviteCodes', 'not-a-hash'))));
test('정상: 해시 키 초대 get 허용', () => assertSucceeds(getDoc(doc(guest(), 'inviteCodes', HASH))));
test('공격: 사용된 초대코드 재사용 거부', async () => {
  await env.withSecurityRulesDisabled(async c => {
    await updateDoc(doc(c.firestore(), 'inviteCodes', HASH), { used: true, usedBy: 'someone', usedAt: Timestamp.now() });
  });
  const d = as('invX');
  const batch = writeBatch(d);
  batch.set(doc(d, 'merchants', 'invX'), {
    name: '재사용', storeName: 'mc158', phone: '010-2222-3333', status: 'approved', storeId: 'mc158', inviteHash: HASH,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(), reviewedAt: serverTimestamp()
  });
  batch.update(doc(d, 'inviteCodes', HASH), { used: true, usedBy: 'invX', usedAt: serverTimestamp() });
  await assertFails(batch.commit());
});
test('공격: 타인 점포 커피향 수정 거부', () => assertFails(updateDoc(doc(as('mallory'), 'stores', 'mc158'), { hours: 'hack', updatedAt: serverTimestamp(), updatedBy: 'mallory' })));
test('공격: 타인 점포 커피향 삭제 거부', () => assertFails(deleteDoc(doc(as('mallory'), 'stores', 'mc158'))));
test('공격: 사장님이 published 켜기 거부', async () => {
  await env.withSecurityRulesDisabled(async c => {
    await updateDoc(doc(c.firestore(), 'stores', 'mc158'), { published: false });
  });
  await assertFails(updateDoc(doc(as('owner158'), 'stores', 'mc158'), { published: true, updatedAt: serverTimestamp(), updatedBy: 'owner158' }));
});
test('공격: 상인이 storeId 바꿔치기 거부', () => assertFails(updateDoc(doc(as('owner158'), 'merchants', 'owner158'), { storeId: 'other', updatedAt: serverTimestamp() })));

// --- DoS·타입·임의 필드 ---
test('공격: 회원 닉네임 폭탄 거부', () => assertFails(setDoc(doc(as('bob'), 'users', 'bob'), { nickname: 'x'.repeat(41), updatedAt: serverTimestamp() })));
test('공격: 신청 주소 폭탄 거부', () => assertFails(setDoc(doc(guest(), 'applications', 'MC-20261208-DOS1'), app('MC-20261208-DOS1', { address: 'x'.repeat(301) }))));
test('공격: 신청 qty 문자열 거부', () => assertFails(setDoc(doc(guest(), 'applications', 'MC-20261208-DOS2'), app('MC-20261208-DOS2', { qty: '1' }))));
test('공격: 신청 임의 필드 주입 거부', () => assertFails(setDoc(doc(guest(), 'applications', 'MC-20261208-DOS3'), app('MC-20261208-DOS3', { admin: true }))));
test('공격: 점포 소개 폭탄 거부', () => assertFails(updateDoc(doc(as('owner158'), 'stores', 'mc158'), { description: 'x'.repeat(1001), updatedAt: serverTimestamp(), updatedBy: 'owner158' })));
test('공격: 매칭되지 않은 컬렉션 거부', () => assertFails(setDoc(doc(as('mallory'), 'secrets', 'x'), { a: 1 })));
test('공격: 설정 목록 열거 거부', () => assertFails(getDocs(collection(guest(), 'settings'))));
test('공격: 일반 회원 설정 쓰기 거부', () => assertFails(setDoc(doc(as('mallory'), 'settings', 'parcel'), { notice: { ko: 'x', en: '' } })));
test('공격: chatFeedback 목록 스크래핑 거부', async () => {
  await env.withSecurityRulesDisabled(async c => {
    await setDoc(doc(c.firestore(), 'chatFeedback', 'fbHack'), {
      question: '비밀 질문인가요', note: '', lang: 'ko', status: 'new', source: 'chatbot_fallback', createdAt: Timestamp.now()
    });
  });
  await assertFails(getDocs(collection(guest(), 'chatFeedback')));
  await assertFails(getDocs(collection(as('mallory'), 'chatFeedback')));
  await assertFails(getDoc(doc(as('mallory'), 'chatFeedback', 'fbHack')));
});
test('공격: chatFeedback에 개인정보 필드 주입 거부', () => assertFails(setDoc(doc(guest(), 'chatFeedback', 'fbPii'), {
  question: '화장실 어디', note: '', lang: 'ko', status: 'new', source: 'chatbot_fallback', createdAt: serverTimestamp(), phone: '010-0000-0000'
})));
