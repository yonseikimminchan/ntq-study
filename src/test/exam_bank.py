"""잠긴 기출: 코드 없이 → 틀린 코드 → 맞는 코드 → 회차 풀기 → 새로고침 → 오프라인. 여는 코드는 bank/code.txt에서 읽는다"""
import subprocess,shutil,os,time,sys,tempfile
from playwright.sync_api import sync_playwright
T=os.path.dirname(os.path.abspath(__file__)); R=os.path.dirname(os.path.dirname(T)); TMP=tempfile.mkdtemp(); SH=os.environ.get('SHOTS',TMP); CODE=open(R+'/bank/code.txt').read().strip()
S=TMP+'/site'; os.makedirs(S); shutil.copytree(R,S+'/ntq-study',ignore=shutil.ignore_patterns('.git','node_modules','bank'))
sv=subprocess.Popen([sys.executable,T+'/srv.py',S,'8127']); time.sleep(.7); U='http://127.0.0.1:8127/ntq-study/'; errs=[]; bad=0
def ok(c,m,x=''):
    global bad; bad+=not c; print('OK  ' if c else 'FAIL',m,x)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox']); c=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=2,service_workers='allow'); g=c.new_page()
    g.on('pageerror',lambda e:errs.append(str(e)[:300])); B=lambda t,e=False:g.get_by_role('button',name=t,exact=e); nav=lambda v:(g.evaluate(f"location.hash='{v}'"),g.wait_for_timeout(350)); T_=lambda:g.locator('main').inner_text()
    g.goto(U); g.locator('#shell').wait_for(); g.wait_for_timeout(900); g.evaluate("localStorage.setItem('ntq-cur',JSON.stringify('elec-ie'))"); nav('exam'); B('회차별 기출').click(); g.wait_for_timeout(300)
    ok('기출 묶음이 잠겨 있습니다' in T_(),'코드 없이는 잠겨 있다'); n0=g.evaluate("(async()=>{const c=await caches.open('ntq-files');return (await c.keys()).filter(q=>/\\.enc/.test(q.url)).length})()"); ok(n0==0,'잠긴 파일을 미리 받지 않는다',n0); g.screenshot(path=SH+'/x1.png')
    g.get_by_label('기출 여는 코드').fill('ABCD-EFGH-JKMN-PQRS'); B('열기',True).click(); g.wait_for_timeout(900); ok('코드가 맞지 않습니다' in T_(),'틀린 코드는 열리지 않는다')
    g.get_by_label('기출 여는 코드').fill(CODE.lower().replace('-',' ')); t=time.time(); B('열기',True).click(); g.get_by_text('2027년판 모의 1회',exact=True).first.wait_for(timeout=20000); ok(True,'맞는 코드로 열린다',f'{time.time()-t:.1f}초'); g.screenshot(path=SH+'/x2.png')
    B('학습 모드').click(); B('풀기',True).nth(1).click(); g.wait_for_timeout(500); g.locator('main article ol button').first.click(); g.wait_for_timeout(300); ok('해설' in T_(),'해설이 보인다'); g.screenshot(path=SH+'/x3.png',full_page=True)
    g.evaluate("document.querySelector('[aria-label^=\"답안표 열기\"]').click()"); g.wait_for_timeout(200); g.get_by_label('16번 문제로',exact=True).last.click(); g.wait_for_timeout(1500); im=g.locator('img.pic'); ok(im.count()>0 and im.first.evaluate('e=>e.naturalWidth')>50,'문제 그림이 보인다',im.count()); g.screenshot(path=SH+'/x4.png',full_page=True)
    g.wait_for_timeout(2500); g.reload(); g.locator('#shell').wait_for(); g.wait_for_timeout(2500); ok('2/100' in g.locator('body').inner_text() or '1/100' in g.locator('body').inner_text(),'새로고침해도 풀던 회차가 이어진다')
    for _ in range(40):
        n=g.evaluate("(async()=>{const c=await caches.open('ntq-files');return (await c.keys()).filter(q=>/\\.enc/.test(q.url)).length})()")
        if n>=8: break
        g.wait_for_timeout(500)
    ok(n>=8,'연 뒤에는 잠긴 파일도 기기에 저장한다',n); c.set_offline(True); g.reload(); g.locator('#shell').wait_for(); g.wait_for_timeout(2500); nav('study'); ok('기출' in T_(),'오프라인에서도 기출이 열린다'); c.set_offline(False)
    d=g.evaluate("JSON.parse(localStorage.getItem('ntq-g')).docs"); ks=[k for k in d if k.startswith('q-elec-ie-x')]; ok(len(ks)>0,'기출 기록이 나뉘어 저장된다',ks); ok(d['ui'].get('xk')==CODE.replace('-',''),'코드가 기록과 함께 저장된다'); b.close()
finally: sv.terminate(); shutil.rmtree(TMP,ignore_errors=True)
print('화면 오류',errs[:5]); sys.exit(bad>0 or bool(errs))
