"""가입·로그인·두 기기 합치기·로그아웃·계정 지우기를 모의 서버로 확인한다. python3 src/test/account_sync.py"""
import subprocess,shutil,os,time,re,sys,json,tempfile
from playwright.sync_api import sync_playwright
T=os.path.dirname(os.path.abspath(__file__)); R=os.path.dirname(os.path.dirname(T)); TMP=tempfile.mkdtemp(); SH=os.environ.get('SHOTS',TMP)
S=TMP+'/site2'; shutil.rmtree(S,ignore_errors=True); shutil.copytree(R,S+'/ntq-study',ignore=shutil.ignore_patterns('.git','node_modules')); os.symlink(R+'/node_modules',S+'/ntq-study/node_modules')
c=json.load(open(S+'/ntq-study/src/config.json')); c['firebase']={'apiKey':'x','projectId':'x'}; json.dump(c,open(S+'/ntq-study/src/config.json','w'),ensure_ascii=False)
shutil.copy(T+'/mock-fb.js',S+'/ntq-study/fb.js'); r=subprocess.run([sys.executable,S+'/ntq-study/src/build.py'],capture_output=True,text=True); assert r.returncode==0,r.stderr
sv=subprocess.Popen([sys.executable,T+'/srv.py',S,'8124']); time.sleep(.7); U='http://127.0.0.1:8124/ntq-study/'
DB={};US={};seq=[0]
def db(route):
    op=route.request.url.split('/__db/')[1]; a=json.loads(route.request.post_data); v=None;err=None
    if op=='up':
        if a[0] in US: err='auth/email-already-in-use'
        else: US[a[0]]=a[1]; v={'uid':'u'+str(len(US)),'email':a[0]}; DB[v['uid']]={}; US[a[0]+'#']=v
    elif op=='in':
        if US.get(a[0])!=a[1]: err='auth/invalid-credential'
        else: v=US[a[0]+'#']
    elif op=='pw':
        if US[a[0]]!=a[1]: err='auth/wrong-password'
        else: US[a[0]]=a[2]
    elif op=='rm':
        if US[a[0]]!=a[1]: err='auth/wrong-password'
        else: DB.pop(US[a[0]+'#']['uid']); US.pop(a[0])
    elif op=='pull': D=DB[a[0]]; cur=a[1] or 0; v={'docs':[{'id':k,'l':x[1]} for k,x in D.items() if x[0]>cur],'cur':seq[0]}
    elif op=='get': v=DB[a[0]].get(a[1],[0,{}])[1]
    elif op=='put': seq[0]+=1; DB[a[0]][a[1]]=[seq[0],a[2]]
    route.fulfill(json={'v':v,'err':err})
errs=[]
def ok(c,m): print('OK  ' if c else 'FAIL',m)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox'])
    def dev(w=1280):
        cx=b.new_context(viewport={'width':w,'height':900},service_workers='block'); cx.route('**/__db/**',db); g=cx.new_page(); g.on('pageerror',lambda e:errs.append(str(e))); g.goto(U); g.wait_for_selector('#shell'); return cx,g
    def go(g,v): g.evaluate(f"location.hash='{v}'"); g.wait_for_timeout(200)
    def ox(g,n,k='O'):
        go(g,'drill'); g.get_by_role('button',name='지문 시작하기').click(); g.wait_for_timeout(150)
        for i in range(n): g.keyboard.press('ArrowRight' if k=='O' else 'ArrowLeft'); g.wait_for_timeout(80); g.keyboard.press(' '); g.wait_for_timeout(80)
    docs=lambda g,k:g.evaluate(f"JSON.parse(localStorage.getItem('{k}')||'{{}}').docs||{{}}")
    nx=lambda D:sum(len(v) for k,v in D.items() if k.startswith('ox-'))
    cA,A=dev(); ox(A,4); A.wait_for_timeout(200); g0=docs(A,'ntq-g'); ok(nx(g0)==4,f'로그인 전 OX 4개 기기에 저장 ({nx(g0)})')
    go(A,'me'); A.click('[data-a=amode][data-k=up]'); A.screenshot(path=SH+'/signup.png',full_page=True)
    A.fill('#acem','t@example.com'); A.fill('#acpw','testpass1'); 
    for i in range(2): A.locator('#acform input[type=checkbox]').nth(i).check()
    A.click('#acform [type=submit]'); A.wait_for_timeout(1500); print('sync A:',A.inner_text('#sync'),'|',A.inner_text('#mesync')); ok(nx({k:x[1] for k,x in DB['u1'].items()})==4,'가입하면 기존 기록이 계정으로 올라감'); A.screenshot(path=SH+'/account.png',full_page=True)
    cB,B=dev(375); go(B,'me'); B.fill('#acem','t@example.com'); B.fill('#acpw','wrongpass'); B.click('#acform [type=submit]'); B.wait_for_timeout(300); print('틀린 비번:',B.inner_text('#acmsg'))
    B.fill('#acpw','testpass1'); B.click('#acform [type=submit]'); B.wait_for_timeout(900); ok(nx(docs(B,'ntq-u-u1'))==4,'다른 기기에서 로그인하면 기록이 보임')
    # 동시에 따로 공부
    cB.set_offline(True); ox(B,3,'X'); print('sync B 오프라인:',B.inner_text('#sync')); go(A,'study'); A.locator('main [aria-label$="넣기"]').first.click(); A.wait_for_timeout(150); go(A,'me'); A.click('[data-a=syncgo]'); A.wait_for_timeout(500)
    cB.set_offline(False); B.wait_for_timeout(300); go(B,'me'); B.click('[data-a=syncgo]'); B.wait_for_timeout(700); A.click('[data-a=syncgo]'); A.wait_for_timeout(700)
    a,bb=docs(A,'ntq-u-u1'),docs(B,'ntq-u-u1'); ok(nx(a)==nx(bb) and nx(a)>=5,f'따로 푼 기록이 양쪽에 합쳐짐 A{nx(a)} B{nx(bb)}'); ok(a['prog']['f']==bb['prog']['f'] and len(bb['prog']['f'])==1,'즐겨찾기도 전달'); ok(json.dumps({k:v for k,v in a.items() if k!='prog'},sort_keys=True)==json.dumps({k:v for k,v in bb.items() if k!='prog'},sort_keys=True),'두 기기 기록이 같음')
    A.reload(); A.wait_for_selector('#acform, #mesync'); A.wait_for_timeout(500); ok(A.locator('#mesync').count()==1,'새로고침해도 로그인 유지')
    A.click('summary:has-text("비밀번호 바꾸기")'); A.fill('#pw0','testpass1'); A.fill('#pw1','testpass2'); A.click('#pwform [type=submit]'); A.wait_for_timeout(300); ok(US['t@example.com']=='testpass2','비밀번호 바꾸기')
    A.click('[data-a=outgo]'); A.wait_for_timeout(500); ok(A.evaluate("localStorage.getItem('ntq-u-u1')")is None and A.locator('#acform').count()==1,'로그아웃하면 이 기기에서 계정 기록 제거'); print('로그아웃 뒤 localStorage:',A.evaluate("Object.keys(localStorage).join()"))
    B.click('summary:has-text("계정 지우기")'); B.fill('#pwd','testpass2'); B.click('#delform [type=submit]'); B.wait_for_timeout(200); print('확인 문구:',B.inner_text('#delform [type=submit]')); B.click('#delform [type=submit]'); B.wait_for_timeout(500); ok('u1' not in DB,'계정과 기록 지우기')
    # 아티팩트 기록 가져오기
    bk=json.dumps({'ntqBackup':{'prog':{'r':{'gd-electronics-tech-01':3},'f':{},'last':None},'card':{'card-electronics-tech-001':1},'n-gd-electronics-tech-01':{'t':'메모','ts':5}}}); go(A,'home'); go(A,'me'); A.fill('#recin',bk); A.click('[data-a=recget]'); A.wait_for_timeout(300); d=docs(A,'ntq-g'); print('가져온 기록',list(d)); ok(d['prog']['r'].get('gd-electronics-tech-01')==3 and 'card' in d,'아티팩트 기록 가져오기')
    b.close()
finally: sv.terminate()
print('오류',errs[:10])
