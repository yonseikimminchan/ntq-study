"""첫 방문 → 오프라인 → 새 판 배포 → 지금 적용까지 확인한다. python3 src/test/offline_update.py"""
import subprocess,shutil,os,time,re,sys,json,tempfile
from playwright.sync_api import sync_playwright
T=os.path.dirname(os.path.abspath(__file__)); R=os.path.dirname(os.path.dirname(T)); TMP=tempfile.mkdtemp(); SH=os.environ.get('SHOTS',TMP)
S=TMP+'/site'; shutil.rmtree(S,ignore_errors=True); os.makedirs(S+'/ntq-study')
def deploy(src=R): (shutil.rmtree(S+'/ntq-study',ignore_errors=True),shutil.copytree(src,S+'/ntq-study',ignore=shutil.ignore_patterns('.git','node_modules')))
deploy(); sv=subprocess.Popen([sys.executable,T+'/srv.py',S,'8123']); time.sleep(.7); U='http://127.0.0.1:8123/ntq-study/'
errs=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox'])
    cx=b.new_context(viewport={'width':1280,'height':900}); pg=cx.new_page()
    pg.on('pageerror',lambda e:errs.append('E '+str(e))); pg.on('console',lambda m:errs.append(m.type+' '+m.text) if m.type in('error','warning') else None)
    pg.goto(U); pg.wait_for_selector('#shell'); ok(pg.locator('main').inner_text().count('기초 패스')>=33,'종목 33장'); pg.screenshot(path=SH+'/home.png')
    pg.evaluate("location.hash='me'"); pg.wait_for_selector('#appst:has-text("최신 내용이 저장")',timeout=20000); print(pg.inner_text('#appst')); pg.screenshot(path=SH+'/me.png',full_page=True)
    ok(pg.evaluate("[...document.fonts].filter(f=>f.status==='loaded').length")>0,'글꼴 로드'); print(pg.evaluate("[...document.fonts].filter(f=>f.status==='loaded'||f.status==='error').map(f=>f.family+' '+f.weight+' '+f.status).join(' | ')"))
    for v in('home','study','drill','exam','notes','hub','settings','me'):
      for w in(1280,375):
        pg.set_viewport_size({'width':w,'height':800}); pg.evaluate(f"location.hash='{v}'"); pg.wait_for_timeout(120)
        o=pg.evaluate("document.documentElement.scrollWidth-innerWidth"); 
        if o>0: print('FAIL 넘침',v,w,o)
        if w==375: pg.screenshot(path=SH+f'/m-{v}.png')
    pg.set_viewport_size({'width':1280,'height':900})
    cx.set_offline(True); sv.terminate(); sv.wait(); pg.goto(U+'#exam'); pg.wait_for_selector('text=문항 시작하기'); ok(True,'서버를 끄고도 열림'); print('sync:',pg.inner_text('#sync'))
    pg.get_by_role('button',name='문항 시작하기').click(); pg.wait_for_timeout(200)
    pg.keyboard.press('2'); pg.wait_for_timeout(300); pg.screenshot(path=SH+'/exam.png')
    before=pg.evaluate("JSON.stringify(localStorage.getItem('ntq-run2')||'').length"); print('run 저장',before)
    # 새 판
    shutil.rmtree(TMP+'/v2',ignore_errors=True); shutil.copytree(R,TMP+'/v2',ignore=shutil.ignore_patterns('.git','node_modules'))
    f=TMP+'/v2/src/content/1-elec.txt'; t=open(f).read(); m=re.search(r'^cd#001 (.*)$',t,re.M); t=t.replace(m[0],'cd#001 '+m[1].split('|')[0]+'| 새로 고친 카드 문장 ZZ',1) if m[1].count('|')==1 else t.replace(m[0],m[0]+' ZZ수정',1); open(f,'w').write(t)
    os.symlink(R+'/node_modules',TMP+'/v2/node_modules'); w=TMP+'/v2/src/app/web.js'; x=open(w).read(); open(w,'w').write(x.replace('계정·앱</h2>','계정·앱 (기능 추가됨)</h2>'))
    r=subprocess.run([sys.executable,TMP+'/v2/src/build.py','--note','전자기능사 카드를 고치고 계정 화면을 바꿨습니다.'],capture_output=True,text=True); print(r.stdout[-250:],r.stderr[-300:])
    deploy(TMP+'/v2'); sv=subprocess.Popen([sys.executable,T+'/srv.py',S,'8123']); time.sleep(.6)
    reqs=[]; pg.on('request',lambda q:reqs.append(q.url)); cx.set_offline(False)
    pg.wait_for_selector('[data-a=appgo]',timeout=20000); print('알림:',pg.inner_text('#appbar')); print('받은 파일:',[u.split('ntq-study/')[1] for u in reqs if '?h=' in u]); pg.screenshot(path=SH+'/update.png')
    ok(pg.evaluate("Object.keys(JSON.parse(localStorage.getItem('ntq-run2')).ans).length")==1 and pg.locator('[role=timer]').count()==1,'알림이 떠도 풀던 시험 유지')
    pg.click('[data-a=appgo]'); pg.wait_for_timeout(800); pg.wait_for_selector('[role=timer]'); ok(pg.evaluate("Object.keys(JSON.parse(localStorage.getItem('ntq-run2')).ans).length")==1 and pg.locator('[role=timer]').count()==1,'적용 뒤에도 고른 답 유지')
    pg.evaluate("location.hash='me'"); pg.wait_for_timeout(300); None
    ok('기능 추가됨' in pg.inner_text('main'),'새 기능 표시'); ok(pg.evaluate("fetch('data/electronics-tech.json').then(r=>r.text()).then(t=>/ZZ/.test(t))"),'새 내용 표시'); pg.wait_for_timeout(2500); print(pg.inner_text('#appst').split('\n')[0],'| appbar next 버튼',pg.locator('[data-a=appgo]').count())
    cx.set_offline(True); pg.reload(); pg.wait_for_selector('#appst'); ok('기능 추가됨' in pg.inner_text('main'),'새 판도 오프라인으로 열림')
    print('캐시:',pg.evaluate("caches.open('ntq-files').then(c=>c.keys()).then(k=>k.length)"))
    b.close()
finally: sv.terminate()
print('오류',[e for e in errs if 'ERR_INTERNET' not in e][:10])
