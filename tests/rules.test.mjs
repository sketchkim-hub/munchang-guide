// Firestore 규칙 테스트 (에뮬레이터). 실행: npm test
import { test, before, after, beforeEach } from 'node:test';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, getDocs, collection, query, where, limit, serverTimestamp, Timestamp } from 'firebase/firestore';

const require = createRequire(import.meta.url);
const ADMIN = '5NXYGD7hoFPBOCUJLFG2YXhzCMt1';
let env;
const MParcel = (() => { require('../parcel.js'); return globalThis.MParcel; })();
const data = JSON.parse(fs.readFileSync(new URL('../data.json', import.meta.url)));

function app(id, extra = {}) {
  return {
    id, createdAt: serverTimestamp(), senderName: '홍길동', senderPhone: '010-1234-5678', shopName: '',
    recipientName: '김철수', recipientPhone: '010-9876-5432', address: '서울시 중구 1', itemType: '건어물', qty: 1,
    weightId: '2', weightLabel: '2kg까지', service: 'intercity', estimateText: '4,000원', date: '2026-12-10',
    note: '', consent: true, status: 'received', lang: 'ko', ...extra
  };
}
const db = ctx => ctx.firestore();
const guest = () => db(env.unauthenticatedContext());
const as = uid => db(env.authenticatedContext(uid));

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
    await setDoc(doc(f, 'applications', 'MC-20261201-OWN1'), { ...app('MC-20261201-OWN1'), createdAt: Timestamp.now(), ownerUid: 'alice' });
    await setDoc(doc(f, 'applications', 'MC-20261123-OLD1'), { ...app('MC-20261123-OLD1'), createdAt: '2026-11-23 10:00', service: 'sameday' });
    await setDoc(doc(f, 'admins', 'admin2'), { note: 'console-added' });
    await setDoc(doc(f, 'users', 'alice'), { name: '앨리스', phone: '01011112222', updatedAt: Timestamp.now() });
  });
});

// --- 신청 만들기 ---
test('비회원 신청 생성 허용', () => assertSucceeds(setDoc(doc(guest(), 'applications', 'MC-20261208-ABCD'), app('MC-20261208-ABCD'))));
test('회원 신청 생성(ownerUid=본인) 허용', () => assertSucceeds(setDoc(doc(as('bob'), 'applications', 'MC-20261208-BOB2'), app('MC-20261208-BOB2', { ownerUid: 'bob' }))));
test('비회원이 ownerUid 넣기 거부', () => assertFails(setDoc(doc(guest(), 'applications', 'MC-20261208-ABCE'), app('MC-20261208-ABCE', { ownerUid: 'alice' }))));
test('다른 사람 ownerUid로 생성 거부', () => assertFails(setDoc(doc(as('bob'), 'applications', 'MC-20261208-ABCF'), app('MC-20261208-ABCF', { ownerUid: 'alice' }))));
test('status=shipped 로 생성 거부', () => assertFails(setDoc(doc(guest(), 'applications', 'MC-20261208-ABCG'), app('MC-20261208-ABCG', { status: 'shipped' }))));
test('허용 안 된 필드 거부', () => assertFails(setDoc(doc(guest(), 'applications', 'MC-20261208-ABCH'), app('MC-20261208-ABCH', { isAdmin: true }))));
test('필수 필드 빠짐 거부', () => { const a = app('MC-20261208-ABCJ'); delete a.address; return assertFails(setDoc(doc(guest(), 'applications', a.id), a)); });
test('createdAt 클라이언트 시각 거부', () => assertFails(setDoc(doc(guest(), 'applications', 'MC-20261208-ABCK'), app('MC-20261208-ABCK', { createdAt: Timestamp.fromDate(new Date('2020-01-01')) }))));
test('createdAt 문자열 거부', () => assertFails(setDoc(doc(guest(), 'applications', 'MC-20261208-ABCL'), app('MC-20261208-ABCL', { createdAt: '2026-12-08 10:00' }))));
test('이름 길이 초과 거부', () => assertFails(setDoc(doc(guest(), 'applications', 'MC-20261208-ABCM'), app('MC-20261208-ABCM', { senderName: 'x'.repeat(81) }))));
test('주소 길이 초과 거부', () => assertFails(setDoc(doc(guest(), 'applications', 'MC-20261208-ABCN'), app('MC-20261208-ABCN', { address: 'x'.repeat(301) }))));
test('전화번호 형식 오류 거부', () => assertFails(setDoc(doc(guest(), 'applications', 'MC-20261208-ABCP'), app('MC-20261208-ABCP', { senderPhone: '<script>alert(1)</script>' }))));
test('qty 문자열 거부', () => assertFails(setDoc(doc(guest(), 'applications', 'MC-20261208-ABCQ'), app('MC-20261208-ABCQ', { qty: '1' }))));
test('qty 범위 초과 거부', () => assertFails(setDoc(doc(guest(), 'applications', 'MC-20261208-ABCR'), app('MC-20261208-ABCR', { qty: 1000 }))));
test('당일배송(sameday) 신청 거부', () => assertFails(setDoc(doc(guest(), 'applications', 'MC-20261208-ABCS'), app('MC-20261208-ABCS', { service: 'sameday' }))));
test('consent=false 거부', () => assertFails(setDoc(doc(guest(), 'applications', 'MC-20261208-ABCT'), app('MC-20261208-ABCT', { consent: false }))));
test('문서 id와 id 필드 불일치 거부', () => assertFails(setDoc(doc(guest(), 'applications', 'MC-20261208-ABCU'), app('MC-20261208-ZZZZ'))));
test('id 형식 오류 거부', () => assertFails(setDoc(doc(guest(), 'applications', 'hack'), app('hack'))));
test('기존 접수번호 덮어쓰기(비회원) 거부', () => assertFails(setDoc(doc(guest(), 'applications', 'MC-20261201-OWN1'), app('MC-20261201-OWN1'))));

// --- 읽기 ---
test('본인 신청 읽기 허용', () => assertSucceeds(getDoc(doc(as('alice'), 'applications', 'MC-20261201-OWN1'))));
test('본인 신청 목록(ownerUid 필터) 허용', () => assertSucceeds(getDocs(query(collection(as('alice'), 'applications'), where('ownerUid', '==', 'alice'), limit(50)))));
test('남의 신청 읽기 거부', () => assertFails(getDoc(doc(as('mallory'), 'applications', 'MC-20261201-OWN1'))));
test('옛 신청(ownerUid 없음) 일반 회원 읽기 거부', () => assertFails(getDoc(doc(as('mallory'), 'applications', 'MC-20261123-OLD1'))));
test('비회원 읽기 거부', () => assertFails(getDoc(doc(guest(), 'applications', 'MC-20261201-OWN1'))));
test('비회원 목록 거부', () => assertFails(getDocs(collection(guest(), 'applications'))));
test('회원 전체 목록 거부', () => assertFails(getDocs(collection(as('alice'), 'applications'))));
test('남의 uid로 목록 필터 거부', () => assertFails(getDocs(query(collection(as('mallory'), 'applications'), where('ownerUid', '==', 'alice')))));

// --- 관리자 ---
test('관리자(UID 목록) 전체 목록 허용', () => assertSucceeds(getDocs(collection(as(ADMIN), 'applications'))));
test('관리자 옛 신청 읽기 허용', () => assertSucceeds(getDoc(doc(as(ADMIN), 'applications', 'MC-20261123-OLD1'))));
test('관리자(admins 문서) 목록 허용', () => assertSucceeds(getDocs(collection(as('admin2'), 'applications'))));
test('관리자 상태 변경 허용', () => assertSucceeds(updateDoc(doc(as(ADMIN), 'applications', 'MC-20261201-OWN1'), { status: 'shipped' })));
test('관리자 옛 신청 상태 변경 허용', () => assertSucceeds(updateDoc(doc(as(ADMIN), 'applications', 'MC-20261123-OLD1'), { status: 'done' })));
test('관리자 이상한 상태값 거부', () => assertFails(updateDoc(doc(as(ADMIN), 'applications', 'MC-20261201-OWN1'), { status: 'hacked' })));
test('관리자 다른 필드 수정 거부', () => assertFails(updateDoc(doc(as(ADMIN), 'applications', 'MC-20261201-OWN1'), { address: 'x' })));
test('관리자 삭제 허용', () => assertSucceeds(deleteDoc(doc(as(ADMIN), 'applications', 'MC-20261201-OWN1'))));
test('본인도 상태 변경 거부', () => assertFails(updateDoc(doc(as('alice'), 'applications', 'MC-20261201-OWN1'), { status: 'done' })));
test('일반 회원 상태 변경 거부', () => assertFails(updateDoc(doc(as('mallory'), 'applications', 'MC-20261201-OWN1'), { status: 'done' })));
test('비회원 상태 변경 거부', () => assertFails(updateDoc(doc(guest(), 'applications', 'MC-20261201-OWN1'), { status: 'done' })));
test('일반 회원 삭제 거부', () => assertFails(deleteDoc(doc(as('alice'), 'applications', 'MC-20261201-OWN1'))));
test('스스로 관리자 등록 거부', () => assertFails(setDoc(doc(as('mallory'), 'admins', 'mallory'), { x: 1 })));
test('관리자 문서 목록 거부', () => assertFails(getDocs(collection(as('mallory'), 'admins'))));
test('내 관리자 문서 확인 허용', () => assertSucceeds(getDoc(doc(as('mallory'), 'admins', 'mallory'))));

// --- 안내 설정 ---
test('안내 설정 공개 읽기 허용', () => assertSucceeds(getDoc(doc(guest(), 'settings', 'parcel'))));
test('일반 회원 안내 설정 쓰기 거부', () => assertFails(setDoc(doc(as('mallory'), 'settings', 'parcel'), { notice: { ko: 'x' } })));
test('비회원 안내 설정 쓰기 거부', () => assertFails(setDoc(doc(guest(), 'settings', 'parcel'), { notice: { ko: 'x' } })));
test('관리자 안내 설정 쓰기 허용(실제 저장 형태)', () => {
  const P = MParcel.merge(data.parcel_info, { updatedAt: new Date().toISOString() });
  return assertSucceeds(setDoc(doc(as(ADMIN), 'settings', 'parcel'), P));
});
test('관리자도 다른 settings 문서는 거부', () => assertFails(setDoc(doc(as(ADMIN), 'settings', 'other'), { a: 1 })));

// --- 회원 프로필 ---
test('본인 프로필 읽기 허용', () => assertSucceeds(getDoc(doc(as('alice'), 'users', 'alice'))));
test('본인 프로필 쓰기 허용', () => assertSucceeds(setDoc(doc(as('bob'), 'users', 'bob'), { name: '밥', phone: '010-2222-3333', updatedAt: serverTimestamp() })));
test('닉네임만 있는 최소 프로필 쓰기 허용', () => assertSucceeds(setDoc(doc(as('bob'), 'users', 'bob'), { nickname: '밥', name: '밥', updatedAt: serverTimestamp() })));
test('기존 이름·전화 프로필 읽기 허용(하위 호환)', () => assertSucceeds(getDoc(doc(as('alice'), 'users', 'alice'))));
test('프로필 이상한 필드 거부', () => assertFails(setDoc(doc(as('bob'), 'users', 'bob'), { name: '밥', role: 'admin', updatedAt: serverTimestamp() })));
test('남의 프로필 읽기 거부', () => assertFails(getDoc(doc(as('mallory'), 'users', 'alice'))));
test('남의 프로필 쓰기 거부', () => assertFails(setDoc(doc(as('mallory'), 'users', 'alice'), { name: 'x', updatedAt: serverTimestamp() })));
test('비회원 프로필 읽기 거부', () => assertFails(getDoc(doc(guest(), 'users', 'alice'))));
test('관리자 프로필 읽기 허용', () => assertSucceeds(getDoc(doc(as(ADMIN), 'users', 'alice'))));
test('회원 프로필 목록 거부', () => assertFails(getDocs(collection(as('alice'), 'users'))));
test('그 밖의 컬렉션 거부', () => assertFails(setDoc(doc(as('alice'), 'misc', 'x'), { a: 1 })));

// --- 챗봇 미답변 질문(chatFeedback) ---
function chatFb(extra = {}) {
  return { question: '오늘 로또 번호 알려줘', note: '', lang: 'ko', status: 'new', source: 'chatbot_fallback', createdAt: serverTimestamp(), ...extra };
}
test('chatFeedback 비회원 정상 생성 허용', () => assertSucceeds(setDoc(doc(guest(), 'chatFeedback', 'fbOk1'), chatFb())));
test('chatFeedback 회원 정상 생성 허용', () => assertSucceeds(setDoc(doc(as('alice'), 'chatFeedback', 'fbOk2'), chatFb({ lang: 'en', note: '메뉴에 넣어 주세요' }))));
test('chatFeedback 임의 필드 거부', () => assertFails(setDoc(doc(guest(), 'chatFeedback', 'fbBad1'), chatFb({ email: 'a@b.c' }))));
test('chatFeedback 질문 1자 거부', () => assertFails(setDoc(doc(guest(), 'chatFeedback', 'fbBad2'), chatFb({ question: 'x' }))));
test('chatFeedback 질문 301자 거부', () => assertFails(setDoc(doc(guest(), 'chatFeedback', 'fbBad3'), chatFb({ question: 'x'.repeat(301) }))));
test('chatFeedback 메모 301자 거부', () => assertFails(setDoc(doc(guest(), 'chatFeedback', 'fbBad4'), chatFb({ note: 'n'.repeat(301) }))));
test('chatFeedback 위조 status 거부', () => assertFails(setDoc(doc(guest(), 'chatFeedback', 'fbBad5'), chatFb({ status: 'reviewed' }))));
test('chatFeedback 잘못된 source 거부', () => assertFails(setDoc(doc(guest(), 'chatFeedback', 'fbBad6'), chatFb({ source: 'web' }))));
test('chatFeedback 잘못된 lang 거부', () => assertFails(setDoc(doc(guest(), 'chatFeedback', 'fbBad7'), chatFb({ lang: 'zh' }))));
test('chatFeedback createdAt 클라이언트 시각 거부', () => assertFails(setDoc(doc(guest(), 'chatFeedback', 'fbBad8'), chatFb({ createdAt: Timestamp.fromDate(new Date('2020-01-01')) }))));
test('chatFeedback 질문 숫자 타입 거부', () => assertFails(setDoc(doc(guest(), 'chatFeedback', 'fbBad9'), chatFb({ question: 12 }))));
test('chatFeedback 비회원 읽기 거부', async () => {
  await env.withSecurityRulesDisabled(async c => {
    await setDoc(doc(c.firestore(), 'chatFeedback', 'fbSeed'), { ...chatFb(), createdAt: Timestamp.now() });
  });
  await assertFails(getDoc(doc(guest(), 'chatFeedback', 'fbSeed')));
});
test('chatFeedback 비회원 목록 거부', () => assertFails(getDocs(collection(guest(), 'chatFeedback'))));
test('chatFeedback 일반 회원 읽기 거부', async () => {
  await env.withSecurityRulesDisabled(async c => {
    await setDoc(doc(c.firestore(), 'chatFeedback', 'fbSeed2'), { ...chatFb(), createdAt: Timestamp.now() });
  });
  await assertFails(getDoc(doc(as('alice'), 'chatFeedback', 'fbSeed2')));
});
test('chatFeedback 일반 회원 목록 거부', () => assertFails(getDocs(collection(as('alice'), 'chatFeedback'))));
test('chatFeedback 일반 회원 수정 거부', async () => {
  await env.withSecurityRulesDisabled(async c => {
    await setDoc(doc(c.firestore(), 'chatFeedback', 'fbSeed3'), { ...chatFb(), createdAt: Timestamp.now() });
  });
  await assertFails(updateDoc(doc(as('mallory'), 'chatFeedback', 'fbSeed3'), { status: 'reviewed' }));
});
test('chatFeedback 일반 회원 삭제 거부', async () => {
  await env.withSecurityRulesDisabled(async c => {
    await setDoc(doc(c.firestore(), 'chatFeedback', 'fbSeed4'), { ...chatFb(), createdAt: Timestamp.now() });
  });
  await assertFails(deleteDoc(doc(as('alice'), 'chatFeedback', 'fbSeed4')));
});
test('chatFeedback 비회원 삭제 거부', async () => {
  await env.withSecurityRulesDisabled(async c => {
    await setDoc(doc(c.firestore(), 'chatFeedback', 'fbSeed5'), { ...chatFb(), createdAt: Timestamp.now() });
  });
  await assertFails(deleteDoc(doc(guest(), 'chatFeedback', 'fbSeed5')));
});
test('chatFeedback 관리자 읽기·목록 허용', async () => {
  await env.withSecurityRulesDisabled(async c => {
    await setDoc(doc(c.firestore(), 'chatFeedback', 'fbAdm1'), { ...chatFb(), createdAt: Timestamp.now() });
  });
  await assertSucceeds(getDoc(doc(as(ADMIN), 'chatFeedback', 'fbAdm1')));
  await assertSucceeds(getDocs(collection(as(ADMIN), 'chatFeedback')));
});
test('chatFeedback 관리자 상태·메모 수정 허용', async () => {
  await env.withSecurityRulesDisabled(async c => {
    await setDoc(doc(c.firestore(), 'chatFeedback', 'fbAdm2'), { ...chatFb(), createdAt: Timestamp.now() });
  });
  await assertSucceeds(updateDoc(doc(as(ADMIN), 'chatFeedback', 'fbAdm2'), { status: 'reviewed' }));
  await assertSucceeds(updateDoc(doc(as(ADMIN), 'chatFeedback', 'fbAdm2'), { status: 'added', adminNote: '안내에 반영함' }));
});
test('chatFeedback 관리자 질문 원문 수정 거부', async () => {
  await env.withSecurityRulesDisabled(async c => {
    await setDoc(doc(c.firestore(), 'chatFeedback', 'fbAdm3'), { ...chatFb(), createdAt: Timestamp.now() });
  });
  await assertFails(updateDoc(doc(as(ADMIN), 'chatFeedback', 'fbAdm3'), { question: '바꿔치기 질문' }));
});
test('chatFeedback 관리자 이상한 상태값 거부', async () => {
  await env.withSecurityRulesDisabled(async c => {
    await setDoc(doc(c.firestore(), 'chatFeedback', 'fbAdm4'), { ...chatFb(), createdAt: Timestamp.now() });
  });
  await assertFails(updateDoc(doc(as(ADMIN), 'chatFeedback', 'fbAdm4'), { status: 'hacked' }));
});
test('chatFeedback 관리자 메모 501자 거부', async () => {
  await env.withSecurityRulesDisabled(async c => {
    await setDoc(doc(c.firestore(), 'chatFeedback', 'fbAdm5'), { ...chatFb(), createdAt: Timestamp.now() });
  });
  await assertFails(updateDoc(doc(as(ADMIN), 'chatFeedback', 'fbAdm5'), { adminNote: 'x'.repeat(501) }));
});
test('chatFeedback 관리자 삭제 허용', async () => {
  await env.withSecurityRulesDisabled(async c => {
    await setDoc(doc(c.firestore(), 'chatFeedback', 'fbAdm6'), { ...chatFb(), createdAt: Timestamp.now() });
  });
  await assertSucceeds(deleteDoc(doc(as(ADMIN), 'chatFeedback', 'fbAdm6')));
});
