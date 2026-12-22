// 점포·상품·상인 규칙 테스트 (에뮬레이터). 실행: npm test
import { test, before, after, beforeEach } from 'node:test';
import fs from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, getDocs, collection, query, where, serverTimestamp, Timestamp, deleteField, writeBatch } from 'firebase/firestore';

const ADMIN = '5NXYGD7hoFPBOCUJLFG2YXhzCMt1';
let env;
const db = ctx => ctx.firestore();
const guest = () => db(env.unauthenticatedContext());
const as = uid => db(env.authenticatedContext(uid));

// 테스트용 가짜 점포 (실제 점포 아님)
function store(uid, extra = {}) {
  return { name: '테스트점포', category: '반찬', location: '1동', description: '', storePhone: '', hours: '',
    consent: true, published: true, updatedAt: serverTimestamp(), updatedBy: uid, ...extra };
}
function product(uid, extra = {}) {
  return { name: '테스트상품', type: '반찬', price: 5000, priceNote: '1팩', description: '',
    consumerQA: [{ q: '보관은 어떻게 해요?', a: '냉장 보관해 주세요.' }], available: true, hasPhoto: false, sort: 0,
    updatedAt: serverTimestamp(), updatedBy: uid, ...extra };
}
const JPEG = 'data:image/jpeg;base64,' + 'A'.repeat(1000);
const photo = (uid, data = JPEG) => ({ data, updatedAt: serverTimestamp(), updatedBy: uid });
const merchantNew = (extra = {}) => ({ name: '김상인', storeName: '테스트점포', phone: '010-1111-2222', status: 'pending',
  createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...extra });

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
    const S = (extra) => ({ ...store(ADMIN), updatedAt: now, ...extra });
    await setDoc(doc(f, 'stores', 'pub'), S());
    await setDoc(doc(f, 'stores', 'hidden'), S({ published: false }));
    await setDoc(doc(f, 'stores', 'noconsent'), S({ consent: false, published: false }));
    await setDoc(doc(f, 'stores', 'other'), S());
    for (const s of ['pub', 'hidden', 'other']) {
      await setDoc(doc(f, 'stores', s, 'products', 'p1'), { ...product(ADMIN), updatedAt: now });
      await setDoc(doc(f, 'stores', s, 'photos', 'p1'), { ...photo(ADMIN), updatedAt: now });
    }
    await setDoc(doc(f, 'stores', 'pub', 'private', 'notes'), { interviewNotes: '인터뷰 메모', interviewDate: '', contactName: '', contactPhone: '', updatedAt: now, updatedBy: ADMIN });
    await setDoc(doc(f, 'merchants', 'mHidden'), { ...merchantNew(), createdAt: now, updatedAt: now, status: 'approved', storeId: 'hidden', reviewedAt: now });
    await setDoc(doc(f, 'merchants', 'mPub'), { ...merchantNew(), createdAt: now, updatedAt: now, status: 'approved', storeId: 'pub', reviewedAt: now });
    await setDoc(doc(f, 'merchants', 'mWait'), { ...merchantNew(), createdAt: now, updatedAt: now });
    await setDoc(doc(f, 'merchants', 'mRej'), { ...merchantNew(), createdAt: now, updatedAt: now, status: 'rejected', reviewedAt: now });
  });
});

// --- 공개 읽기 ---
test('비회원: 공개+동의 점포 읽기 허용', () => assertSucceeds(getDoc(doc(guest(), 'stores', 'pub'))));
test('비회원: 비공개 점포 읽기 거부', () => assertFails(getDoc(doc(guest(), 'stores', 'hidden'))));
test('비회원: 동의 없는 점포 읽기 거부', () => assertFails(getDoc(doc(guest(), 'stores', 'noconsent'))));
test('비회원: 공개 점포 목록(필터 있음) 허용', () => assertSucceeds(getDocs(query(collection(guest(), 'stores'), where('published', '==', true), where('consent', '==', true)))));
test('비회원: 점포 전체 목록(필터 없음) 거부', () => assertFails(getDocs(collection(guest(), 'stores'))));
test('비회원: 공개 점포 상품·사진 읽기 허용', async () => {
  await assertSucceeds(getDocs(collection(guest(), 'stores', 'pub', 'products')));
  await assertSucceeds(getDoc(doc(guest(), 'stores', 'pub', 'photos', 'p1')));
});
test('비회원: 비공개 점포 상품·사진 읽기 거부', async () => {
  await assertFails(getDocs(collection(guest(), 'stores', 'hidden', 'products')));
  await assertFails(getDoc(doc(guest(), 'stores', 'hidden', 'photos', 'p1')));
});
test('비회원: 인터뷰 메모 읽기 거부', () => assertFails(getDoc(doc(guest(), 'stores', 'pub', 'private', 'notes'))));
test('상인: 자기 점포 인터뷰 메모도 거부', () => assertFails(getDoc(doc(as('mPub'), 'stores', 'pub', 'private', 'notes'))));
test('비회원: 상인 가입 정보(전화) 읽기 거부', () => assertFails(getDoc(doc(guest(), 'merchants', 'mPub'))));
test('일반 회원: 상인 목록 거부', () => assertFails(getDocs(collection(as('alice'), 'merchants'))));
test('비회원: 점포 쓰기 거부', () => assertFails(setDoc(doc(guest(), 'stores', 'new1'), store('x'))));
test('일반 회원: 점포 만들기 거부', () => assertFails(setDoc(doc(as('alice'), 'stores', 'new1'), store('alice'))));
test('일반 회원: 상품 쓰기 거부', () => assertFails(setDoc(doc(as('alice'), 'stores', 'pub', 'products', 'x1'), product('alice'))));

// --- 상인 가입 ---
test('상인 가입 신청(pending) 허용', () => assertSucceeds(setDoc(doc(as('newbie'), 'merchants', 'newbie'), merchantNew())));
test('상인이 스스로 approved로 가입 거부', () => assertFails(setDoc(doc(as('newbie'), 'merchants', 'newbie'), merchantNew({ status: 'approved' }))));
test('상인이 가입 때 storeId 넣기 거부', () => assertFails(setDoc(doc(as('newbie'), 'merchants', 'newbie'), merchantNew({ storeId: 'pub' }))));
test('남의 uid로 가입 거부', () => assertFails(setDoc(doc(as('newbie'), 'merchants', 'someone'), merchantNew())));
test('비회원 상인 가입 거부', () => assertFails(setDoc(doc(guest(), 'merchants', 'newbie'), merchantNew())));
test('가입 전화번호 형식 오류 거부', () => assertFails(setDoc(doc(as('newbie'), 'merchants', 'newbie'), merchantNew({ phone: '<b>' }))));
test('대기 상인 스스로 승인 거부', () => assertFails(updateDoc(doc(as('mWait'), 'merchants', 'mWait'), { status: 'approved', storeId: 'pub', reviewedAt: serverTimestamp() })));
test('거절된 상인 스스로 승인 거부', () => assertFails(updateDoc(doc(as('mRej'), 'merchants', 'mRej'), { status: 'approved' })));
test('승인 상인이 연결 점포 바꾸기 거부', () => assertFails(updateDoc(doc(as('mPub'), 'merchants', 'mPub'), { storeId: 'other' })));
test('상인 본인 연락처 수정 허용', () => assertSucceeds(updateDoc(doc(as('mWait'), 'merchants', 'mWait'), { phone: '010-3333-4444', updatedAt: serverTimestamp() })));
test('상인 본인 가입 정보 읽기 허용', () => assertSucceeds(getDoc(doc(as('mWait'), 'merchants', 'mWait'))));
test('다른 상인 가입 정보 읽기 거부', () => assertFails(getDoc(doc(as('mWait'), 'merchants', 'mPub'))));
test('관리자 상인 목록 허용', () => assertSucceeds(getDocs(collection(as(ADMIN), 'merchants'))));
test('관리자 승인+점포 연결 허용', () => assertSucceeds(updateDoc(doc(as(ADMIN), 'merchants', 'mWait'), { status: 'approved', storeId: 'other', reviewedAt: serverTimestamp() })));
test('관리자 승인 시 없는 점포 연결 거부', () => assertFails(updateDoc(doc(as(ADMIN), 'merchants', 'mWait'), { status: 'approved', storeId: 'nope', reviewedAt: serverTimestamp() })));
test('관리자 승인 시 점포 없이 거부', () => assertFails(updateDoc(doc(as(ADMIN), 'merchants', 'mWait'), { status: 'approved', reviewedAt: serverTimestamp() })));
test('관리자 승인 취소(rejected, 점포 연결 해제) 허용', () => assertSucceeds(updateDoc(doc(as(ADMIN), 'merchants', 'mPub'), { status: 'rejected', storeId: deleteField(), reviewedAt: serverTimestamp() })));
test('관리자도 상인 이름·전화 수정 거부', () => assertFails(updateDoc(doc(as(ADMIN), 'merchants', 'mWait'), { phone: '010-0000-0000' })));

// --- 상인 권한 ---
test('승인 상인: 자기 비공개 점포 읽기 허용', () => assertSucceeds(getDoc(doc(as('mHidden'), 'stores', 'hidden'))));
test('승인 상인: 남의 비공개 점포 읽기 거부', () => assertFails(getDoc(doc(as('mPub'), 'stores', 'hidden'))));
test('승인 상인: 자기 점포 기본 정보 수정 허용', () => assertSucceeds(updateDoc(doc(as('mHidden'), 'stores', 'hidden'), { hours: '09:00-19:00', updatedAt: serverTimestamp(), updatedBy: 'mHidden' })));
test('승인 상인: published 바꾸기 거부', () => assertFails(updateDoc(doc(as('mHidden'), 'stores', 'hidden'), { published: true, updatedAt: serverTimestamp(), updatedBy: 'mHidden' })));
test('승인 상인: consent 끄기(공개도 끔) 허용', () => assertSucceeds(updateDoc(doc(as('mPub'), 'stores', 'pub'), { consent: false, published: false, updatedAt: serverTimestamp(), updatedBy: 'mPub' })));
test('승인 상인: 동의 없이 published 유지 거부', () => assertFails(updateDoc(doc(as('mPub'), 'stores', 'pub'), { consent: false, updatedAt: serverTimestamp(), updatedBy: 'mPub' })));
test('승인 상인: 남의 점포 수정 거부', () => assertFails(updateDoc(doc(as('mPub'), 'stores', 'other'), { hours: 'x', updatedAt: serverTimestamp(), updatedBy: 'mPub' })));
test('승인 상인: updatedBy 위조 거부', () => assertFails(updateDoc(doc(as('mPub'), 'stores', 'pub'), { hours: 'x', updatedAt: serverTimestamp(), updatedBy: ADMIN })));
test('승인 상인: 점포 만들기 거부', () => assertFails(setDoc(doc(as('mPub'), 'stores', 'mine2'), store('mPub'))));
test('승인 상인: 점포 삭제 거부', () => assertFails(deleteDoc(doc(as('mPub'), 'stores', 'pub'))));
test('승인 상인: 자기 점포 상품 추가·수정·삭제 허용', async () => {
  await assertSucceeds(setDoc(doc(as('mPub'), 'stores', 'pub', 'products', 'n1'), product('mPub')));
  await assertSucceeds(updateDoc(doc(as('mPub'), 'stores', 'pub', 'products', 'n1'), { price: 6000, available: false, updatedAt: serverTimestamp(), updatedBy: 'mPub' }));
  await assertSucceeds(deleteDoc(doc(as('mPub'), 'stores', 'pub', 'products', 'n1')));
});
test('승인 상인: 자기 점포 사진 올리기 허용', () => assertSucceeds(setDoc(doc(as('mPub'), 'stores', 'pub', 'photos', 'p1'), photo('mPub'))));
test('승인 상인: 남의 점포 상품 쓰기 거부', () => assertFails(setDoc(doc(as('mPub'), 'stores', 'other', 'products', 'n1'), product('mPub'))));
test('승인 상인: 남의 점포 상품 삭제 거부', () => assertFails(deleteDoc(doc(as('mPub'), 'stores', 'other', 'products', 'p1'))));
test('승인 상인: 남의 점포 사진 쓰기 거부', () => assertFails(setDoc(doc(as('mPub'), 'stores', 'other', 'photos', 'p1'), photo('mPub'))));
test('대기 상인: 상품 쓰기 거부', () => assertFails(setDoc(doc(as('mWait'), 'stores', 'pub', 'products', 'n1'), product('mWait'))));
test('대기 상인: 비공개 점포 읽기 거부', () => assertFails(getDoc(doc(as('mWait'), 'stores', 'hidden'))));
test('거절 상인: 상품 쓰기 거부', () => assertFails(setDoc(doc(as('mRej'), 'stores', 'pub', 'products', 'n1'), product('mRej'))));

// --- 상품·사진 형식 ---
test('가격 문자열 거부', () => assertFails(setDoc(doc(as('mPub'), 'stores', 'pub', 'products', 'n2'), product('mPub', { price: '5000' }))));
test('가격 비움(null=가격 문의) 허용', () => assertSucceeds(setDoc(doc(as('mPub'), 'stores', 'pub', 'products', 'n2'), product('mPub', { price: null }))));
test('음수 가격 거부', () => assertFails(setDoc(doc(as('mPub'), 'stores', 'pub', 'products', 'n2'), product('mPub', { price: -1 }))));
test('허용 안 된 상품 필드 거부', () => assertFails(setDoc(doc(as('mPub'), 'stores', 'pub', 'products', 'n2'), product('mPub', { published: true }))));
test('질문·답 9개 거부', () => assertFails(setDoc(doc(as('mPub'), 'stores', 'pub', 'products', 'n2'), product('mPub', { consumerQA: Array(9).fill({ q: 'q', a: 'a' }) }))));
test('질문·답 8개 허용', () => assertSucceeds(setDoc(doc(as('mPub'), 'stores', 'pub', 'products', 'n2'), product('mPub', { consumerQA: Array(8).fill({ q: 'q', a: 'a' }) }))));
test('질문·답 이상한 형태 거부', () => assertFails(setDoc(doc(as('mPub'), 'stores', 'pub', 'products', 'n2'), product('mPub', { consumerQA: [{ q: 'q', a: 'a', x: 1 }] }))));
test('질문·답 마지막 항목 형식 오류 거부', () => assertFails(setDoc(doc(as('mPub'), 'stores', 'pub', 'products', 'n2'), product('mPub', { consumerQA: [...Array(7).fill({ q: 'q', a: 'a' }), { q: 'q', a: 'x'.repeat(1001) }] }))));
test('상품명 길이 초과 거부', () => assertFails(setDoc(doc(as('mPub'), 'stores', 'pub', 'products', 'n2'), product('mPub', { name: 'x'.repeat(61) }))));
test('없는 점포에 상품 거부(관리자도)', () => assertFails(setDoc(doc(as(ADMIN), 'stores', 'ghost', 'products', 'n2'), product(ADMIN))));
test('사진 크기 초과(35만 자) 거부', () => assertFails(setDoc(doc(as('mPub'), 'stores', 'pub', 'photos', 'p1'), photo('mPub', 'data:image/jpeg;base64,' + 'A'.repeat(350000)))));
test('사진 최대 근처(34만 자) 허용', () => assertSucceeds(setDoc(doc(as('mPub'), 'stores', 'pub', 'photos', 'p1'), photo('mPub', 'data:image/jpeg;base64,' + 'A'.repeat(340000)))));
test('사진 형식(jpeg base64 아님) 거부', () => assertFails(setDoc(doc(as('mPub'), 'stores', 'pub', 'photos', 'p1'), photo('mPub', '<svg onload=alert(1)>' + 'A'.repeat(200)))));
test('사진 svg data URL 거부', () => assertFails(setDoc(doc(as('mPub'), 'stores', 'pub', 'photos', 'p1'), photo('mPub', 'data:image/svg+xml;base64,' + 'A'.repeat(200)))));

// --- 관리자 ---
test('관리자 점포 만들기 허용', () => assertSucceeds(setDoc(doc(as(ADMIN), 'stores', 'new1'), store(ADMIN, { published: false, consent: false }))));
test('관리자도 동의 없이 공개 거부', () => assertFails(setDoc(doc(as(ADMIN), 'stores', 'new1'), store(ADMIN, { published: true, consent: false }))));
test('관리자 공개 전환 허용', () => assertSucceeds(updateDoc(doc(as(ADMIN), 'stores', 'hidden'), { published: true, updatedAt: serverTimestamp(), updatedBy: ADMIN })));
test('관리자 동의 철회 시 공개도 꺼야 함', () => assertFails(updateDoc(doc(as(ADMIN), 'stores', 'pub'), { consent: false, updatedAt: serverTimestamp(), updatedBy: ADMIN })));
test('관리자 점포 전체 목록 허용', () => assertSucceeds(getDocs(collection(as(ADMIN), 'stores'))));
test('관리자 인터뷰 메모 읽기·쓰기 허용', async () => {
  await assertSucceeds(getDoc(doc(as(ADMIN), 'stores', 'pub', 'private', 'notes')));
  await assertSucceeds(setDoc(doc(as(ADMIN), 'stores', 'hidden', 'private', 'notes'), { interviewNotes: '메모', interviewDate: '2026-12-10', contactName: '담당', contactPhone: '010-1234-5678', updatedAt: serverTimestamp(), updatedBy: ADMIN }));
});
test('관리자 다른 private 문서 거부', () => assertFails(setDoc(doc(as(ADMIN), 'stores', 'pub', 'private', 'x'), { interviewNotes: '', interviewDate: '', contactName: '', contactPhone: '', updatedAt: serverTimestamp(), updatedBy: ADMIN })));
test('관리자 비공개 점포 상품 읽기 허용', () => assertSucceeds(getDocs(collection(as(ADMIN), 'stores', 'hidden', 'products'))));
test('관리자 상품·사진·점포 삭제 허용', async () => {
  await assertSucceeds(deleteDoc(doc(as(ADMIN), 'stores', 'other', 'photos', 'p1')));
  await assertSucceeds(deleteDoc(doc(as(ADMIN), 'stores', 'other', 'products', 'p1')));
  await assertSucceeds(deleteDoc(doc(as(ADMIN), 'stores', 'other')));
});
test('점포 id 형식 오류 거부', () => assertFails(setDoc(doc(as(ADMIN), 'stores', '점포 1'), store(ADMIN))));

// --- 초대코드·음성·가게 사진 ---
const HASH = 'ab'.repeat(32);
const future = () => Timestamp.fromDate(new Date(Date.now() + 14 * 86400000));
const wav = 'data:audio/wav;base64,' + 'A'.repeat(200);
async function seedInvite(storeId = 'hidden', hash = HASH) {
  await env.withSecurityRulesDisabled(async c => {
    const f = c.firestore();
    await setDoc(doc(f, 'inviteCodes', hash), { storeId, expiresAt: future(), used: false, createdAt: Timestamp.now() });
    await setDoc(doc(f, 'storeInvites', storeId), { inviteCodeHash: hash, inviteExpiresAt: future(), inviteUsed: false, updatedAt: Timestamp.now(), updatedBy: ADMIN });
  });
}
test('관리자: 초대 해시 문서 만들기 허용', async () => {
  await assertSucceeds(setDoc(doc(as(ADMIN), 'inviteCodes', HASH), { storeId: 'hidden', expiresAt: future(), used: false, createdAt: serverTimestamp() }));
  await assertSucceeds(setDoc(doc(as(ADMIN), 'storeInvites', 'hidden'), { inviteCodeHash: HASH, inviteExpiresAt: future(), inviteUsed: false, updatedAt: serverTimestamp(), updatedBy: ADMIN }));
});
test('비회원: 초대코드 해시 get 허용, 목록 거부', async () => {
  await seedInvite();
  await assertSucceeds(getDoc(doc(guest(), 'inviteCodes', HASH)));
  await assertFails(getDocs(collection(guest(), 'inviteCodes')));
  await assertFails(getDoc(doc(guest(), 'storeInvites', 'hidden')));
});
test('상인: 초대코드로 승인 가입 허용', async () => {
  await seedInvite('hidden');
  const db = as('inv1');
  const batch = writeBatch(db);
  batch.set(doc(db, 'merchants', 'inv1'), { name: '박상인', storeName: 'hidden', phone: '010-2222-3333', status: 'approved', storeId: 'hidden', inviteHash: HASH,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(), reviewedAt: serverTimestamp() });
  batch.update(doc(db, 'inviteCodes', HASH), { used: true, usedBy: 'inv1', usedAt: serverTimestamp() });
  await assertSucceeds(batch.commit());
});
test('상인: 초대코드 없이 스스로 승인 가입 거부', () => assertFails(setDoc(doc(as('inv2'), 'merchants', 'inv2'), { name: '박상인', storeName: 'hidden', phone: '010-2222-3333', status: 'approved', storeId: 'hidden', inviteHash: HASH,
  createdAt: serverTimestamp(), updatedAt: serverTimestamp(), reviewedAt: serverTimestamp() })));
test('상인: 다른 점포 초대코드로 가입 거부', async () => {
  await seedInvite('hidden');
  const db = as('inv3');
  const batch = writeBatch(db);
  batch.set(doc(db, 'merchants', 'inv3'), { name: '박상인', storeName: 'other', phone: '010-2222-3333', status: 'approved', storeId: 'other', inviteHash: HASH,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(), reviewedAt: serverTimestamp() });
  batch.update(doc(db, 'inviteCodes', HASH), { used: true, usedBy: 'inv3', usedAt: serverTimestamp() });
  await assertFails(batch.commit());
});
test('승인 상인: 자기 점포 음성 저장 허용', () => assertSucceeds(setDoc(doc(as('mPub'), 'stores', 'pub', 'audio', 'intro'), { data: wav, mime: 'audio/wav', duration: 12, updatedAt: serverTimestamp(), updatedBy: 'mPub' })));
test('비회원: 공개 점포 음성 읽기 허용', async () => {
  await env.withSecurityRulesDisabled(async c => {
    await setDoc(doc(c.firestore(), 'stores', 'pub', 'audio', 'intro'), { data: wav, mime: 'audio/wav', duration: 8, updatedAt: Timestamp.now(), updatedBy: ADMIN });
  });
  await assertSucceeds(getDoc(doc(guest(), 'stores', 'pub', 'audio', 'intro')));
});
test('비회원: 비공개 점포 음성 읽기 거부', async () => {
  await env.withSecurityRulesDisabled(async c => {
    await setDoc(doc(c.firestore(), 'stores', 'hidden', 'audio', 'intro'), { data: wav, mime: 'audio/wav', duration: 8, updatedAt: Timestamp.now(), updatedBy: ADMIN });
  });
  await assertFails(getDoc(doc(guest(), 'stores', 'hidden', 'audio', 'intro')));
});
test('승인 상인: 가게 사진 cover1 저장 허용', () => assertSucceeds(setDoc(doc(as('mPub'), 'stores', 'pub', 'photos', 'cover1'), photo('mPub'))));
test('승인 상인: 한 줄 소개·휴무일 수정 허용', () => assertSucceeds(updateDoc(doc(as('mHidden'), 'stores', 'hidden'), { tagline: '직접 담근 반찬', closedDays: '일요일', updatedAt: serverTimestamp(), updatedBy: 'mHidden' })));
