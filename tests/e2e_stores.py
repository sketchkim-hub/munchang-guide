# 점포·상품 화면 E2E 점검 (에뮬레이터 전용, 실제 Firebase에 쓰지 않음)
# 실행: cd tests && cp ../firestore.rules firestore.rules.copy && firebase emulators:exec --only firestore,auth --project demo-munchang "bash e2e_stores.sh"
import asyncio, json, os, urllib.request
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw

BASE = 'http://127.0.0.1:' + os.environ.get('E2E_PORT', '18791')
OUT = os.environ.get('SHOTS', '/workspace/munchang-shots/2026-12-10-stores')
P = 'demo-munchang'
ADMIN_UID = '5NXYGD7hoFPBOCUJLFG2YXhzCMt1'
CFG = "window.FIREBASE_CONFIG={apiKey:'demo-key',authDomain:'demo-munchang.firebaseapp.com',projectId:'demo-munchang',appId:'demo'};"
os.makedirs(OUT, exist_ok=True)
errors, notes = [], []

def auth_create(uid, email, pw):
    req = urllib.request.Request(f'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/{P}/accounts',
        data=json.dumps({'localId': uid, 'email': email, 'password': pw}).encode(),
        headers={'Content-Type': 'application/json', 'Authorization': 'Bearer owner'})
    urllib.request.urlopen(req).read()

def auth_verify(uid):
    req = urllib.request.Request('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:update',
        data=json.dumps({'localId': uid, 'emailVerified': True}).encode(),
        headers={'Content-Type': 'application/json', 'Authorization': 'Bearer owner'})
    urllib.request.urlopen(req).read()

def make_photo(path):
    im = Image.new('RGB', (2400, 1800))
    d = ImageDraw.Draw(im)
    for y in range(1800):
        d.line([(0, y), (2400, y)], fill=(230 - y // 30, 220 - y // 40, 180))
    # 테스트용 무늬(바구니 모양): 국기처럼 보이지 않는 단순 도형
    d.rectangle([500, 900, 1900, 1500], fill=(150, 100, 50))
    for i in range(6):
        d.rectangle([600 + i * 220, 600, 760 + i * 220, 900], fill=(240, 190, 40) if i % 2 else (120, 170, 60))
    d.text((100, 100), 'TEST PHOTO', fill=(255, 255, 255))
    im.save(path, 'JPEG', quality=95)

async def newpage(ctx, name):
    pg = await ctx.new_page()
    pg.on('pageerror', lambda e: errors.append(f'{name} pageerror: {e}'))
    pg.on('console', lambda m: errors.append(f'{name} console.error: {m.text}') if m.type == 'error' else None)
    return pg

async def shot(pg, name, full=False):
    await pg.wait_for_timeout(400)
    await pg.screenshot(path=f'{OUT}/{name}.png', full_page=full)

async def text(pg, t, timeout=15000):
    await pg.get_by_text(t).first.wait_for(timeout=timeout)

async def main():
    auth_create(ADMIN_UID, 'admin@test.invalid', 'test-pass-1234')
    auth_verify(ADMIN_UID)
    photo = '/tmp/mc-e2e-photo.jpg'
    make_photo(photo)
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome', headless=True, args=['--no-sandbox'])
        async def mkctx():
            c = await b.new_context(viewport={'width': 390, 'height': 844}, locale='ko-KR', service_workers='block', device_scale_factor=2)
            await c.route('**/firebase-config.js', lambda r: r.fulfill(body=CFG, content_type='application/javascript'))
            return c
        # 관리자·상인·손님은 서로 다른 브라우저(로그인 공유 안 됨)
        ctx = await mkctx()
        mctx = await mkctx()
        actx = await mkctx()

        # 1. 데이터 없을 때 챗봇
        chat = await newpage(ctx, 'chat-empty')
        await chat.goto(f'{BASE}/index.html?emu')
        await chat.locator('[data-nav="chat"]').click()
        await chat.locator('#quick [data-go="stores"]').click()
        await text(chat, '점포·상품 정보는 준비 중')
        await shot(chat, '01-chat-stores-empty')

        # 2. 상인 가입
        m = await newpage(mctx, 'merchant')
        await m.goto(f'{BASE}/merchant.html?emu')
        await m.locator('[data-mode="signup"]').click()
        await m.fill('#sName', '테스트상인')
        await m.fill('#sStore', '테스트 과일가게(가상)')
        await m.fill('#sPhone', '010-0000-0000')
        await m.fill('#mEmail', 'merchant@test.invalid')
        await m.fill('#mPw', 'test-pass-1234')
        await m.fill('#mPw2', 'test-pass-1234')
        await m.check('#sAgree')
        await shot(m, '02-merchant-signup', True)
        await m.locator('#mSignup button[type=submit]').click()
        await text(m, '승인을 기다리고 있어요')
        await shot(m, '03-merchant-pending')

        # 3. 관리자: 점포·상품 입력
        a = await newpage(actx, 'admin')
        await a.goto(f'{BASE}/admin.html?emu')
        await a.fill('#email', 'admin@test.invalid')
        await a.fill('#pw1', 'test-pass-1234')
        await a.locator('#loginForm button[type=submit]').click()
        await a.locator('[data-atab="stores"]').wait_for(timeout=20000)
        await shot(a, '04-admin-tabs')
        await a.locator('[data-atab="stores"]').click()
        await text(a, '새 점포 추가')
        await shot(a, '05-admin-stores-empty')
        await a.locator('[data-new-store]').click()
        await a.fill('[data-s="name"]', '테스트 과일가게(가상)')
        await a.fill('[data-s="category"]', '과일가게')
        await a.fill('[data-s="location"]', '(테스트) 입구 쪽')
        await a.fill('[data-s="hours"]', '(테스트) 09:00~18:00')
        await a.check('#stConsent')
        await a.check('#stPublished')
        await a.fill('#ivNotes', '(테스트 인터뷰 메모 — 관리자만 봄)')
        await shot(a, '06-admin-store-form', True)
        await a.locator('#storeForm button[type=submit]').click()
        await text(a, '저장했어요')
        await a.locator('[data-new-product]').click()
        await a.set_input_files('[data-photo]', photo)
        await text(a, '사진 준비 완료')
        notes.append('photo: ' + await a.locator('.photo-msg').inner_text())
        await a.fill('[data-f="name"]', '테스트 사과')
        await a.fill('[data-f="type"]', '과일')
        await a.fill('[data-f="price"]', '10000')
        await a.fill('[data-f="priceNote"]', '1봉지')
        await a.locator('[data-qa-add]').click()
        await a.locator('.qa-row [data-q]').last.fill('몇 개 들어 있어요?')
        await a.locator('.qa-row [data-a]').last.fill('(테스트 답) 5개 들어 있어요.')
        await shot(a, '07-admin-product-form', True)
        await a.locator('.pform button[type=submit]').click()
        await text(a, '상품을 저장했어요')
        await a.locator('#prodList img[data-thumb]:visible').first.wait_for(timeout=15000)
        await shot(a, '08-admin-store-products', True)

        # 4. 관리자: 상인 승인
        await a.locator('[data-atab="merchants"]').click()
        await text(a, '승인 대기')
        await shot(a, '09-admin-merchant-pending', True)
        await a.locator('[data-m-store]').first.select_option(label='테스트 과일가게(가상)')
        await a.locator('[data-m-approve]').first.click()
        await text(a, '연결된 점포')
        await shot(a, '10-admin-merchant-approved', True)

        # 5. 상인: 승인 후 자기 상품 고치기
        try:
            await text(m, '새 상품 올리기', 20000)
        except Exception:
            await shot(m, 'zz-fail-merchant', True)
            print('MERCHANT TEXT', await m.locator('body').inner_text())
            print('ERRORS', json.dumps(errors, ensure_ascii=False, indent=1))
            raise
        await m.locator('#mList img[data-thumb]:visible').first.wait_for(timeout=15000)
        await shot(m, '11-merchant-home', True)
        await m.locator('[data-toggle]').first.click()
        await text(m, '다시 팔기')
        await m.locator('[data-edit]').first.click()
        await m.locator('.pprev:visible').wait_for(timeout=15000)
        await m.fill('[data-f="price"]', '12000')
        await m.check('[data-f="available"]')
        await shot(m, '12-merchant-edit-product', True)
        await m.locator('.pform button[type=submit]').click()
        await text(m, '저장했어요')
        await shot(m, '13-merchant-after-save', True)

        # 6. 손님 챗봇
        c2 = await newpage(ctx, 'chat')
        await c2.goto(f'{BASE}/index.html?emu')
        await c2.locator('[data-nav="chat"]').click()
        await c2.locator('#quick [data-go="stores"]').click()
        await c2.locator('#chat [data-go^="store:"]').first.wait_for(timeout=15000)
        await shot(c2, '14-chat-stores-list')
        await c2.locator('#chat [data-go^="store:"]').first.click()
        await c2.locator('#chat img.prodimg:visible').first.wait_for(timeout=15000)
        await shot(c2, '15-chat-store-products')
        await c2.fill('#q', '사과 몇 개 들어 있어요?')
        await c2.locator('#ask button').click()
        await c2.locator('#chat .qa').first.wait_for(timeout=15000)
        await c2.wait_for_timeout(800)
        await shot(c2, '16-chat-product-question')
        body = await c2.locator('#chat').inner_text()
        assert '12,000원' in body, 'price update not shown in chat'
        await c2.fill('#q', '주차')
        await c2.locator('#ask button').click()
        await c2.wait_for_timeout(1200)
        await shot(c2, '17-chat-parking-still-ok')
        last = await c2.locator('#chat .msg.bot').last.inner_text()
        notes.append('parking answer starts: ' + last[:40].replace('\n', ' '))

        # 7. 비공개 전환 후 손님 화면에서 사라지는지
        await a.locator('[data-atab="stores"]').click()
        if not await a.locator('#storeForm').is_visible():
            await a.locator('[data-open-store]').first.click()
        await a.uncheck('#stPublished')
        await a.locator('#storeForm button[type=submit]').click()
        await text(a, '아직 비공개')
        c3 = await newpage(ctx, 'chat-after-unpublish')
        await c3.goto(f'{BASE}/index.html?emu')
        await c3.locator('[data-nav="chat"]').click()
        await c3.locator('#quick [data-go="stores"]').click()
        await text(c3, '점포·상품 정보는 준비 중')
        notes.append('unpublished store hidden from chat: OK')
        await b.close()
    print('NOTES', json.dumps(notes, ensure_ascii=False))
    print('ERRORS', json.dumps(errors, ensure_ascii=False, indent=1))

asyncio.run(main())
