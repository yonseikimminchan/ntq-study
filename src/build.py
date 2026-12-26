#!/usr/bin/env python3
"""국가기술자격 통합 학습실 빌드.
  python3 src/build.py --note "무엇이 바뀌었는지 한 줄"     → 웹앱 파일(index.html, data/, files.json)을 새로 만든다
  python3 src/build.py --artifact ../artifact.html         → Claude 아티팩트용 단일 HTML도 함께 만든다
내용은 src/content/ 에서, 화면과 기능은 src/app/ 에서 고친다. 문항에 붙은 #번호는 학습 기록과 이어져 있으므로 바꾸지 않는다."""
import json,re,random,sys,os,hashlib,argparse,datetime,importlib.util
from collections import Counter
SRC=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(SRC); C=os.path.join(SRC,'content'); P=os.path.join(SRC,'app')
ap=argparse.ArgumentParser(); ap.add_argument('--note',default=''); ap.add_argument('--artifact',default=''); AR=ap.parse_args()
rd=lambda *p:open(os.path.join(*p),encoding='utf-8').read()
def wr(t,*p):
    f=os.path.join(*p); os.makedirs(os.path.dirname(f),exist_ok=True); open(f,'w',encoding='utf-8').write(t)
CL={'elec':['electronics-tech','embedded-tech','elec-ie','electronics-ie','semicon-ie'],'it':['infodev-tech','webdesign-tech','infoproc-ie','infosec-ie'],'safe':['hazmat-tech','print3d-tech','arch-ie','safety-ie']}
T1=dict(round='기능사 제1회',org='한국산업인력공단(큐넷)',apply=['2027-01-05','2027-01-08'],window=['2027-01-19','2027-01-23'],announce='2027-01-29')
I1=dict(round='산업기사 제1회',org='한국산업인력공단(큐넷)',apply=['2027-01-18','2027-01-21'],window=['2027-02-12','2027-03-02'],announce='2027-03-10')
K1=dict(round='정보보안 제1회',org='한국방송통신전파진흥원(KCA)',apply=['2027-01-25','2027-01-28'],window=['2027-02-10','2027-03-05'],announce='2027-03-12')
S2=dict(round='산업기사 제2회',org='한국산업인력공단(큐넷)',apply=['2027-04-12','2027-04-15'],window=['2027-05-07','2027-05-26'],announce='2027-06-02')
def c(i,name,short,n,t,base,rounds,subs,note=''):
    cl=next(k for k,v in CL.items() if i in v); lv='산업기사' if i.endswith('-ie') else '기능사'
    return dict(id=i,name=name,short=short,level=lv,cluster=cl,examDate=base['window'][0],timeLimitMin=t,passAvg=60,failMinPerSubject=40 if lv=='산업기사' else 0,targetQuestions=n,priorLevel='normal',subjects=subs,**base,rounds=rounds,note=note)
certs=[
 c('electronics-tech','전자기능사','전자',60,60,T1,'1·3·4회',['전기전자공학','전자계산기일반','전자측정','전자기기 및 음향영상기기'],'2027년 새 출제기준 적용(용어·소폭 변경). 네 영역은 학습용 구분입니다.'),
 c('embedded-tech','임베디드기능사','임베디드',60,60,T1,'1·2·4회',['전자회로 설계','디지털 논리회로','프로그램 구현'],'2026년 전자계산기기능사에서 이름과 과목이 바뀌었습니다.'),
 c('infodev-tech','정보기기운용기능사','정보기기',60,60,T1,'1·2·4회',['네트워크 구성','정보기기 유지보수','정보기기 설치운영'],'2026년 필기 과목이 전면 개편되어 그 전 기출은 범위가 다릅니다.'),
 c('webdesign-tech','웹디자인개발기능사','웹디자인',60,60,T1,'1·2·3·4회',['디자인 일반','웹그래픽·UI 디자인','웹페이지 제작·구현'],'세 영역은 학습용 구분입니다. 공식 과목명은 큐넷 출제기준에서 확인하세요.'),
 c('hazmat-tech','위험물기능사','위험물',60,60,T1,'1·2·3·4회',['화재 및 소화','위험물의 성질·취급','안전관리 법령'],'공식 과목은 ‘위험물의 성질 및 안전관리’ 한 과목이며 세 영역은 학습용 구분입니다.'),
 c('print3d-tech','3D프린터운용기능사','3D프린터',60,60,T1,'1·2·3·4회',['데이터 생성','3D프린터 설정','제품출력 및 안전관리']),
 c('elec-ie','전기산업기사','전기',100,150,I1,'1·2·3회',['전기자기학','전력공학','전기기기','회로이론','전기설비기술기준'],'2027년 새 출제기준 적용(용어·소폭 변경). 산업기사에는 제어공학이 없습니다.'),
 c('electronics-ie','전자산업기사','전자(산기)',80,120,I1,'1·2·3회',['디지털응용회로','전자회로설계','전자회로구현설계','전자회로측정'],'2027년 새 출제기준 적용(일부 변경, 과목 수·문항 수 유지).'),
 c('infoproc-ie','정보처리산업기사','정보처리',60,90,I1,'1·2·3회',['정보시스템 기반 기술','프로그래밍 언어 활용','데이터베이스 활용'],'과목 구성과 문항 수는 공고 원문과 대조하지 못했습니다. 접수 전에 큐넷 출제기준을 확인하세요.'),
 c('infosec-ie','정보보안산업기사','정보보안',80,120,K1,'1·2·4회',['시스템 보안','네트워크 보안','애플리케이션 보안','정보보안 일반'],'큐넷이 아니라 KCA 자격검정(cq.or.kr)에서 접수합니다. 회차는 정보보안 분야 공통 일정입니다. 과목 구성과 문항 수는 공고 원문과 대조하지 못했습니다.'),
 c('arch-ie','건축산업기사','건축',60,90,I1,'1·2·3회',['건축계획 및 설비','건축시공','건축구조'],'2027년부터 5과목에서 3과목으로 바뀌었습니다. 문항 수와 시간은 과목당 20문항·30분으로 계산한 값입니다.'),
 c('safety-ie','산업안전산업기사','산업안전',80,120,I1,'1·2·3회',['산업재해 예방 및 안전보건교육','인간공학 및 위험성 평가·관리','기계·기구 및 건설공사 안전관리','전기 및 화학설비 안전관리'],'2027년부터 5과목에서 4과목으로 바뀌며 기계와 건설 분야가 합쳐졌습니다.'),
 c('semicon-ie','반도체커스텀레이아웃산업기사','반도체',60,90,S2,'2회만',['반도체공학','반도체 회로 설계','집적회로 설계'],'2027년에는 제2회에만 시행합니다. 1~3월에는 필기시험이 없습니다.'),
]
order=CL['elec']+CL['it']+CL['safe']; certs.sort(key=lambda x:order.index(x['id']))
CB={x['id']:x for x in certs}
GS={'electronics-tech':[0,0,0,0],'embedded-tech':[2,1,2,2],'elec-ie':[0,2,1,4],'electronics-ie':[1,0,1,3],'semicon-ie':[0,1,2,2],'infodev-tech':[0,0,0,1],'webdesign-tech':[2,2,2,0],'infoproc-ie':[1,2,2,0],'infosec-ie':[3,3,3,3],'hazmat-tech':[1,0,2,2],'print3d-tech':[1,1,0,1],'arch-ie':[2,1,0,0],'safety-ie':[0,2,2,3]}
NOS={};SEEN=set()
for _f in os.listdir(C):
    if _f.endswith('.txt'):
        _c=None
        for _l in rd(C,_f).split('\n'):
            if _l.startswith('=== '): _c=_l[4:].strip()
            _m=re.match(r'^(\?!?g?!?|%%|ox|cd)#(\d+) ',_l)
            if _m: NOS.setdefault(_c+('g' if 'g' in _m[1] else {'%%':'%','ox':'o','cd':'c'}.get(_m[1],'m')),set()).add(_m[2])
exams=[];gich=[];guides=[];oxs=[];cards=[]
bad=[]
POS={0:0,1:0,2:0,3:0}
OF=os.path.join(C,'order.json'); ORDER=json.load(open(OF)) if os.path.exists(OF) else {}
def num(s):
    m=re.fullmatch(r'([+-]?\d+(?:\.\d+)?)\s*(\D*)',s.strip())
    return (float(m[1]),m[2].strip()) if m and '^' not in s else None
def finish(q,neg,cid,sname,qid):
    ops=q.pop('ops')
    if len(ops)!=4 or sum(o[0] for o in ops)!=1 or not ops[0][0]: bad.append((cid,q['q'],'options'))
    if qid in ORDER and len(ORDER[qid])==len(ops): ops=[ops[int(k)] for k in ORDER[qid]]
    else:
        src=list(ops); ns=[num(o[1]) for o in ops]; rng=random.Random(qid)
        if all(ns) and len({n[1] for n in ns})==1: ops.sort(key=lambda o:num(o[1])[0])
        else:
            good,rest=ops[0],ops[1:]; rng.shuffle(rest); lo=min(POS.values()); at=rng.choice([k for k,v in POS.items() if v==lo]); rest.insert(at,good); ops=rest
        ORDER[qid]=''.join(str(src.index(o)) for o in ops)
    POS[[o[0] for o in ops].index(True)]+=1
    r=dict(id=qid,cert=cid,subject=sname,refs=q['refs'],tp=q['tp'],q=q['q'],b=[],o=[o[1] for o in ops],e=[o[2] for o in ops],
      ej=[('X' if o[0] else 'O') if neg else ('O' if o[0] else 'X') for o in ops],bx=[],a=[o[0] for o in ops].index(True),aa=None,
      difficulty=q['d'],stars=q['s'],trapTag=q['trap'],x=q['x'],isSample=True)
    if neg: r['neg']=True
    return r
for f in sorted(x for x in os.listdir(C) if x.endswith('.txt')):
    cid=None;sub=None;cur=None;gd=None
    def take(k,no,ln):
        '''번호가 있으면 그대로, 없으면 새 번호를 매기고 원본 줄에 적어 둔다'''
        u=used.setdefault(k,{int(x) for x in NOS.get(k,())})
        if no: n=int(no)
        else: n=max(u|{0})+1; todo.append((ln-1,n)); u.add(n)
        if (k,n) in SEEN: sys.exit(f'{f}:{ln} 번호 {n}이 겹칩니다')
        SEEN.add((k,n)); return n
    lines=rd(C,f).split('\n'); used={}; todo=[]
    store={}
    for ln,l in enumerate(lines,1):
        if not l.strip(): continue
        if l.startswith('=== '): cid=l[4:].strip(); store[cid]=dict(subs=[],g=[]); cur=gd=None; continue
        S=store[cid]
        if l.startswith('## '):
            k,n,s=[x.strip() for x in l[3:].split('|')]; sub=dict(key=k,name=n,session=s,qs=[]); 
            if n!='빈출유형': S['subs'].append(sub); assert n in CB[cid]['subjects'],(cid,n)
            cur=None; continue
        m=re.match(r'^\?(!?g?!?)(?:#(\d+))? (.+)$',l)
        if m:
            p=[x.strip() for x in m[3].split('|')]; assert len(p)==5,(f,ln,l)
            cur=dict(tp=p[0],refs=[x.strip() for x in p[1].split(',')],d=int(p[2]),s=int(p[3]),trap=p[4],q='',ops=[],x='',neg='!' in m[1],no=take(cid+('g' if 'g' in m[1] else 'm'),m[2],ln)); gd=None
            (S['g'] if 'g' in m[1] else sub['qs']).append(cur); continue
        m=re.match(r'^%%(?:#(\d+))? (.+)$',l)
        if m:
            p=[x.strip() for x in m[2].split('|')]; assert len(p)==4,(f,ln,l); assert p[0] in CB[cid]['subjects'],(cid,p[0])
            gd=dict(id=f'gd-{cid}-{take(cid+"%",m[1],ln):02d}',cert=cid,subject=p[0],ref=p[1],stars=int(p[2]),title=p[3],body='',points=[],mnemonic='',isSample=True); guides.append(gd); cur=None; continue
        m=re.match(r'^ox(?:#(\d+))? (.+)$',l)
        if m:
            p=[x.strip() for x in m[2].split('|')]; 
            if len(p)!=7: print('OX fields',f,ln,len(p),l); continue
            assert p[0] in CB[cid]['subjects'],(cid,p[0])
            for t in p[4].split(','): 
                if t.strip() not in p[3]: print('token miss',cid,t,'|',p[3])
            oxs.append(dict(id=f'ox-{cid}-{take(cid+"o",m[1],ln):03d}',cert=cid,subject=p[0],ref=p[1],statement=p[3],answer=p[2]=='T',highlightTokens=[t.strip() for t in p[4].split(',')],explanation=p[5],trapType=p[6],isSample=True)); gd=cur=None; continue
        m=re.match(r'^cd(?:#(\d+))? (.+)$',l)
        if m:
            p=[x.strip() for x in m[2].split('|')]; 
            if len(p)!=4: print('CD fields',f,ln,l); continue
            cards.append(dict(id=f'card-{cid}-{take(cid+"c",m[1],ln):03d}',cert=cid,category=p[0],front=p[1],back=p[2],mnemonic=p[3],isSample=True)); gd=cur=None; continue
        if gd:
            if l.startswith('. '): gd['points'].append(l[2:])
            elif l.startswith('~ '): gd['mnemonic']=l[2:]
            else: gd['body']+=l
            continue
        assert cur,(f,ln,l)
        if l[:2] in ('+ ','- '):
            t=l[2:].split(' :: '); assert len(t)==2,(f,ln,l); cur['ops'].append((l[0]=='+',t[0].strip(),t[1].strip()))
        elif l.startswith('* '): cur['x']=l[2:]
        else: cur['q']+=l.replace('\\n','\n')
    if todo:
        for i,n in todo: lines[i]=re.sub(r'^(\?!?g?!?|%%|ox|cd) ',lambda m:f'{m[1]}#{n:03d} ',lines[i],count=1)
        wr('\n'.join(lines),C,f)
    for cid,S in store.items():
        ce=CB[cid]; subs=[]
        for s in S['subs']:
            qs=[]
            for q in s['qs']: qs.append(finish(q,q['neg'],cid,s['name'],f'm1-{cid}-{q["no"]:03d}'))
            subs.append(dict(key=s['key'],name=s['name'],session=s['session'],min=round(len(qs)*ce['timeLimitMin']/ce['targetQuestions'],1),qs=qs))
        exams.append(dict(id=f'm1-{cid}',cert=cid,title='제1회 예시 모의고사',isSample=True,subjects=subs))
        qs=[]
        for i,q in enumerate(S['g']):
            r=finish(q,q['neg'],cid,ce['subjects'][GS[cid][i] if i<len(GS[cid]) else 0],f'g1-{cid}-{q["no"]:03d}'); r=dict(n=i+1,**r); r['img']=None; qs.append(r)
        gich.append(dict(id=f'g1-{cid}',cert=cid,g=2027,title='빈출유형 정리 (예시)',note='자주 나오는 유형을 바탕으로 새로 만든 예시 문항입니다. 실제 기출 원문이 아닙니다.',isSample=True,subjects=[dict(key='s1',session='유형',name='빈출유형',min=round(len(qs)*ce['timeLimitMin']/ce['targetQuestions'],1),qs=qs)]))
exams.sort(key=lambda x:order.index(x['cert'])); gich.sort(key=lambda x:order.index(x['cert']))
cmps=json.loads(rd(C,'compare.json'))
sched=dict(start='2027-01-01',end='2027-03-31',goal='2027-03-31',
 rows=[dict(name='기능사 6종',org='큐넷 제1회',cl='safe',certs=[x['id'] for x in certs if x['level']=='기능사'],**{k:T1[k] for k in('apply','window','announce')}),
  dict(name='산업기사 5종',org='큐넷 제1회',cl='elec',certs=['elec-ie','electronics-ie','infoproc-ie','arch-ie','safety-ie'],**{k:I1[k] for k in('apply','window','announce')}),
  dict(name='정보보안산업기사',org='KCA 제1회',cl='it',certs=['infosec-ie'],**{k:K1[k] for k in('apply','window','announce')}),
  dict(name='반도체커스텀레이아웃산업기사',org='큐넷 제2회만 시행',cl='elec',certs=['semicon-ie'],**{k:S2[k] for k in('apply','window','announce')})],
 phases=[dict(to='2027-01-08',t='기능사 원서접수와 학습지 1회독',d='1월 5~8일에 기능사 필기를 접수합니다. 접수 전까지는 숫자와 공식이 많은 위험물·전자부터 학습지를 읽으세요.'),
  dict(to='2027-01-23',t='기능사 필기 집중',d='매일 OX 오늘 복습을 비우고 종목별 모의고사를 돌리세요. 1월 18~21일은 산업기사 접수 기간입니다.'),
  dict(to='2027-02-09',t='산업기사 과락 과목 보강',d='1월 25~28일에 정보보안산업기사를 KCA에서 접수합니다. 40점이 위태로운 과목부터 학습지를 다시 읽으세요.'),
  dict(to='2027-03-05',t='산업기사 필기 기간',d='시험 3일 전부터는 새 문항보다 오답노트와 최근 틀린 OX를 반복하세요.'),
  dict(to='2027-03-31',t='실기 준비와 반도체 2회차 대비',d='필기에 합격한 종목은 실기를 접수하고, 5월에 필기가 있는 반도체커스텀레이아웃산업기사를 이어서 공부하세요.')])
data={'certs':certs,'data/exams.json':exams,'data/gichul.json':gich,'guides':guides,'oxExtras':oxs,'cards':cards,'compareTables':cmps,'schedule':sched,
 'meta':dict(version='1.0',basis='2026-12-26',source='한국산업인력공단 공고 제2026-195호(2027년도 국가기술자격검정 시행공고), KCA 2027년도 연간시험일정')}
ids=[q['id'] for e in exams+gich for s in e['subjects'] for q in s['qs']]; assert len(ids)==len(set(ids))
if bad: sys.exit('선지 오류: '+str(bad))
wr(json.dumps(ORDER,ensure_ascii=False,indent=0),OF)
print('종목',len(certs),'문항',len(ids),'학습지',len(guides),'OX',len(oxs),'카드',len(cards),'비교표',len(cmps),'정답 분포',sorted(Counter(q['a'] for e in exams+gich for s in e['subjects'] for q in s['qs']).items()))
sp=importlib.util.spec_from_file_location('verify',os.path.join(SRC,'verify.py')); vm=importlib.util.module_from_spec(sp); sp.loader.exec_module(vm)
if vm.check(data): sys.exit('계산 정답 검산에서 어긋난 문항이 있어 만들지 않았습니다.')

page=rd(P,'page.html'); appjs=rd(P,'app.js')
def assemble(store,plat): 
    for k in ('/*#STORE#*/','/*#PLATFORM#*/'): assert appjs.count(k)==1
    return appjs.replace('/*#STORE#*/',store).replace('/*#PLATFORM#*/',plat)
if AR.artifact:
    js=json.dumps(data,ensure_ascii=False,indent=0).replace('<','\\u003c')
    wr(page+'\n<script id="off-data" type="application/json">\n'+js+'\n</script>\n<script>\n'+assemble(rd(P,'store-artifact.js'),'')+'\n</script>\n</body>\n</html>\n',os.path.abspath(AR.artifact)); print('아티팩트용',AR.artifact)

# ---- 웹앱 ----
conf=json.loads(rd(SRC,'config.json')); W=page
def sw(a,b,n=1):
    global W
    assert W.count(a)==n,(W.count(a),a[:80]); W=W.replace(a,b)
desc='2027년 기능사 6종·산업기사 7종 필기를 준비하는 학습 앱. 출제기준 학습지, OX 반복, 큐넷형 모의고사, 기출유형 정리를 인터넷 없이도 볼 수 있습니다.'
sw('<title>국가기술자격 技 통합 학습실</title>',f"""<title>국가기술자격 技 통합 학습실</title>
<meta name="description" content="{desc}">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://*.googleapis.com; object-src 'none'; base-uri 'self'; form-action 'self'">
<link rel="manifest" href="app.webmanifest">
<link rel="icon" href="icons/192.png" type="image/png">
<link rel="apple-touch-icon" href="icons/180.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="기술자격 학습실">
<meta name="theme-color" content="#102a43">""")
W=re.sub(r'<meta name="claude:search"[^>]*>\n','',W); W,n=re.subn(r'<link [^>]*fonts\.g[^>]*>\n','',W); assert n==3
face=''.join(f"@font-face{{font-family:'{fam}';font-weight:{w};font-display:swap;src:url(fonts/{fn}-{w}.woff2) format('woff2')}}\n" for fam,fn,ws in(('Noto Serif KR','NotoSerifKR',(500,700,900)),('IBM Plex Sans KR','IBMPlexSansKR',(400,500,700))) for w in ws)
ur=rd(P,'extra-range.txt'); face+=''.join(f"@font-face{{font-family:'{fam}';font-weight:{w};font-display:swap;src:url(fonts/{fn}.woff2) format('woff2');unicode-range:{ur}}}\n" for fam,w,fn in(('Noto Serif KR','500 900','ExtraSerif-700'),('IBM Plex Sans KR','400 500','ExtraSans-400'),('IBM Plex Sans KR','700','ExtraSans-700')))
sw('<style>\n/* 토큰','<style>\n'+face+'/* 토큰'); sw('</head>','<style>\n'+rd(P,'web.css')+'</style>\n</head>')
sw('<span class="sync" id="sync" role="status">저장소 연결 중…</span>','<a href="#me" data-v="me">계정·앱</a>\n  <button class="sync" id="sync" data-a="gome">로컬 저장</button>')
sw('<div id="ddpop" popover>','<div class="appbar" id="appbar" role="status" hidden></div>\n<div id="ddpop" popover>')
mini=lambda o:json.dumps(o,ensure_ascii=False,separators=(',',':'))
core={k:data[k] for k in('certs','compareTables','schedule','meta')}; core['parts']=[x['id'] for x in certs]
out={'data/core.json':mini(core)}
for x in certs:
    i=x['id']; out[f'data/{i}.json']=json.dumps({'exams':[e for e in exams if e['cert']==i],'gichul':[e for e in gich if e['cert']==i],'guides':[g for g in guides if g['cert']==i],'ox':[g for g in oxs if g['cert']==i],'cards':[g for g in cards if g['cert']==i]},ensure_ascii=False,separators=(',',':'))
for k,t in out.items(): wr(t,ROOT,k)
for fn in os.listdir(os.path.join(ROOT,'data')):
    if f'data/{fn}' not in out: os.remove(os.path.join(ROOT,'data',fn))
loader="""<script>
{
const CONF = %s;
(async () => {
  const get = async p => { const r = await fetch('data/' + p + '.json'); if (!r.ok) throw Error(p + ' ' + r.status); return r.json(); };
  try {
    const core = await get('core'), parts = await Promise.all(core.parts.map(get)), all = k => parts.flatMap(p => p[k]);
    startApp({certs:core.certs, 'data/exams.json':all('exams'), 'data/gichul.json':all('gichul'), guides:all('guides'), oxExtras:all('ox'), cards:all('cards'), compareTables:core.compareTables, schedule:core.schedule, meta:core.meta}, CONF);
  } catch(e){ console.error(e); document.getElementById('app').innerHTML = '<p class="lead">학습 자료를 불러오지 못했습니다. 인터넷 연결을 확인한 뒤 새로고침해 주세요.</p>'; }
})();
}
</script>"""%mini({**conf,'v':'__V__'})
W+='\n<script>\nfunction startApp(NTQ_DATA, NTQ_CONF)\n'+assemble(rd(P,'store-web.js'),rd(P,'web.js'))+'\n</script>\n'+loader+'\n</body>\n</html>\n'
h16=lambda b:hashlib.sha256(b).hexdigest()[:16]
files=['app.webmanifest','fb.js']+sorted(out)+sorted('fonts/'+x for x in os.listdir(os.path.join(ROOT,'fonts')) if x.endswith('.woff2'))+sorted('icons/'+x for x in os.listdir(os.path.join(ROOT,'icons')))
F={}
for p in files:
    b=open(os.path.join(ROOT,p),'rb').read(); F[p]=[h16(b),len(b)]
v=hashlib.sha256((W+json.dumps(F,sort_keys=True)).encode()).hexdigest()[:10]; W=W.replace('__V__',v); wr(W,ROOT,'index.html'); b=W.encode(); F['index.html']=[h16(b),len(b)]
old=json.loads(rd(ROOT,'files.json')) if os.path.exists(os.path.join(ROOT,'files.json')) else {}
now=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9)))
if old.get('v')==v: print('바뀐 내용이 없습니다. 판',v)
else:
    wr(json.dumps({'v':v,'b':f'{now.year}. {now.month}. {now.day}. {now:%H:%M}','note':AR.note,'f':F},ensure_ascii=False,separators=(',',':')),ROOT,'files.json')
    ch=[p for p in F if old.get('f',{}).get(p)!=F[p]]; print('새 판',v,'| 바뀐 파일',len(ch),'개',round(sum(F[p][1] for p in ch)/1024),'KB |',', '.join(ch[:8])+(' …' if len(ch)>8 else ''))
