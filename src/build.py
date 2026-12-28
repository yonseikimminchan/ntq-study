#!/usr/bin/env python3
"""국가기술자격 통합 학습실 빌드.
  npm install                                              → 처음 한 번(화면을 묶는 도구)
  python3 src/build.py --note "무엇이 바뀌었는지 한 줄"     → 웹앱 파일(index.html, data/, files.json)을 새로 만든다
  python3 src/build.py --artifact ../artifact.html         → Claude 아티팩트용 단일 HTML도 함께 만든다
내용은 src/content/, 화면과 기능은 src/app/App.jsx 에서 고친다.
문항에 붙은 #번호와 src/content/order.json은 학습 기록과 이어져 있으므로 바꾸지 않는다."""
import json,re,random,sys,os,hashlib,argparse,datetime,subprocess,importlib.util
from collections import Counter
SRC=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(SRC); C=os.path.join(SRC,'content'); P=os.path.join(SRC,'app')
ap=argparse.ArgumentParser(); ap.add_argument('--note',default=''); ap.add_argument('--artifact',default=''); ap.add_argument('--data-only',action='store_true'); AR=ap.parse_args()
rd=lambda *p:open(os.path.join(*p),encoding='utf-8').read()
def wr(t,*p):
    f=os.path.join(*p); os.makedirs(os.path.dirname(f),exist_ok=True); open(f,'w',encoding='utf-8').write(t)
CF=json.loads(rd(C,'certs.json')); certs=CF['certs']; CB={x['id']:x for x in certs}; PACK=CF['packs']; SCH=CF['schedule']
SHARE={}
for a,sa,b,sb in CF['share']: SHARE.setdefault((a,sa),[]).append(dict(certId=b,subject=sb))
# 빈출유형 문항의 과목(기존 자료)
GS={'electronics-tech':[0,0,0,0],'embedded-tech':[2,1,2,2],'elec-ie':[0,2,1,4],'electronics-ie':[1,0,1,3],'infodev-tech':[0,0,0,1],'webdesign-tech':[2,2,2,0],'infoproc-ie':[1,2,2,0],'infosec-ie':[3,3,3,3],'hazmat-tech':[1,0,2,2],'print3d-tech':[1,1,0,1],'arch-ie':[2,1,0,0],'safety-ie':[0,2,2,3]}
NOS={};SEEN=set()
KIND=lambda t:'g' if 'g' in t else {'%%':'%','ox':'o','cd':'c'}.get(t,'m')
FILES=sorted(x for x in os.listdir(C) if x.endswith('.txt'))
for f in FILES:
    c=None
    for l in rd(C,f).split('\n'):
        if l.startswith('=== '): c=l[4:].strip()
        m=re.match(r'^(\?!?g?!?|%%|ox|cd)#(\d+) ',l)
        if m: NOS.setdefault(c+KIND(m[1]),set()).add(int(m[2]))
questions=[];guides=[];oxs=[];cards=[];bad=[];POS={0:0,1:0,2:0,3:0}
OF=os.path.join(C,'order.json'); ORDER=json.load(open(OF)) if os.path.exists(OF) else {}
def num(s):
    m=re.fullmatch(r'([+-]?\d+(?:\.\d+)?)\s*(\D*)',s.strip())
    return (float(m[1]),m[2].strip()) if m and '^' not in s else None
def subj_ok(c,s): return c in PACK or s in CB[c]['subjects']
def finish(q,cid,sname,qid,src):
    ops=q['ops']; neg=q['neg']; bx=q['bx']
    if len(ops)!=4 or sum(o[0] for o in ops)!=1 or not ops[0][0] or len({o[1] for o in ops})!=4: bad.append((cid,q['q'],'선지'))
    if not q['q'] or not q['x']: bad.append((cid,q['tp'],'문제·해설 없음'))
    if qid in ORDER and len(ORDER[qid])==len(ops): ops=[ops[int(k)] for k in ORDER[qid]]
    else:
        o0=list(ops); ns=[num(o[1]) for o in ops]; rng=random.Random(qid)
        if all(ns) and len({n[1] for n in ns})==1: ops=sorted(ops,key=lambda o:num(o[1])[0])
        else:
            good,rest=ops[0],ops[1:]; rng.shuffle(rest); lo=min(POS.values()); at=rng.choice([k for k,v in POS.items() if v==lo]); rest.insert(at,good); ops=rest
        ORDER[qid]=''.join(str(o0.index(o)) for o in ops)
    a=[o[0] for o in ops].index(True); POS[a]+=1
    r=dict(id=qid,certId=cid,subject=sname,refs=q['refs'],topic=q['tp'],source=src,isSample=True,difficulty=q['d'],frequencyStars=q['s'],type='mcq',stem=q['q'],
      choices=[o[1] for o in ops],choiceExplanations=[o[2] for o in ops],choiceOX=None if bx else [('X' if o[0] else 'O') if neg else ('O' if o[0] else 'X') for o in ops],
      answerIndex=a,acceptedAnswers=None,explanation=q['x'],trapTag=q['trap'])
    if bx: r['boxItems']=[f'{b[0]}. {b[2]}' for b in bx]; r['boxJudgements']=[[b[0],b[1],b[3]] for b in bx]
    if neg: r['neg']=True
    al=SHARE.get((cid,sname))
    if al: r['alsoFor']=al
    return r
for f in FILES:
    lines=rd(C,f).split('\n'); todo=[]; cid=sub=cur=gd=unit=None; adv=False; QS=[]
    def take(k,no,ln):
        '''번호가 있으면 그대로, 없으면 새 번호를 매기고 원본 줄에 적어 둔다'''
        u=NOS.setdefault(k,set())
        if no: n=int(no)
        else: n=max(u|{0})+1; todo.append((ln-1,n)); u.add(n)
        if (k,n) in SEEN: sys.exit(f'{f}:{ln} 번호 {n}이 겹칩니다')
        SEEN.add((k,n)); return n
    for ln,l in enumerate(lines,1):
        if not l.strip(): continue
        def die(m): sys.exit(f'{f}:{ln} {m}: {l[:80]}')
        if l.startswith('=== '):
            cid=l[4:].strip(); cur=gd=unit=None; adv=False; gn=0
            if cid not in CB and cid not in PACK: die('모르는 종목')
            continue
        if l.startswith('## '):
            sub=l[3:].split('|')[1].strip(); cur=None
            if sub!='빈출유형' and not subj_ok(cid,sub): die('모르는 과목')
            continue
        m=re.match(r'^\?(!?g?!?)(?:#(\d+))? (.+)$',l)
        if m:
            p=[x.strip() for x in m[3].split('|')]
            if len(p)!=5: die('문항 머리줄은 5칸이어야 합니다')
            g='g' in m[1]; s=sub
            if g: i=gn; gn+=1; s=CB[cid]['subjects'][GS[cid][i] if i<len(GS.get(cid,[])) else 0]
            cur=dict(cid=cid,sub=s,g=g,tp=p[0],refs=[x.strip() for x in p[1].split(',')],d=int(p[2]),s=int(p[3]),trap=p[4],q='',ops=[],bx=[],x='',neg='!' in m[1],no=take(cid+('g' if g else 'm'),m[2],ln)); gd=None; QS.append(cur); continue
        m=re.match(r'^@(!?) (.+?) \| (.+)$',l)
        if m:
            # 단원 학습지: ‘@ 과목 | 장’ 아래의 학습지는 그 장에 묶인다. ‘@!’는 상위 등급(기사) 심화
            sub=m[2].strip(); unit=m[3].strip(); adv=m[1]=='!'; cur=gd=None
            if not subj_ok(cid,sub): die('모르는 과목')
            continue
        m=re.match(r'^%%(?:#(\d+))? ?(.+)$',l)
        if m:
            p=[x.strip() for x in m[2].split('|')]
            if unit and len(p)==3: p=[sub,p[1],p[2],p[0]]
            if len(p)!=4 or not subj_ok(cid,p[0]): die('학습지 머리줄')
            gd=dict(id=f'gd-{cid}-{take(cid+"%",m[1],ln):02d}',certId=cid,subject=p[0],ref=p[1],stars=int(p[2]),title=p[3],body='',points=[],mnemonic='',isSample=True)
            if unit: gd['unit']=unit
            if adv: gd['adv']=True
            if SHARE.get((cid,p[0])): gd['alsoFor']=SHARE[(cid,p[0])]
            guides.append(gd); cur=None; continue
        m=re.match(r'^ox(?:#(\d+))? (.+)$',l)
        if m:
            p=[x.strip() for x in m[2].split('|')]
            if len(p)!=7 or not subj_ok(cid,p[0]) or p[2] not in 'TF': die('OX 줄은 7칸이어야 합니다')
            for t in p[4].split(','):
                if t.strip() not in p[3]: die('강조어가 지문에 없습니다 '+t)
            o=dict(id=f'ox-{cid}-{take(cid+"o",m[1],ln):03d}',certId=cid,subject=p[0],refs=[p[1]],statement=p[3],answer=p[2]=='T',highlightTokens=[t.strip() for t in p[4].split(',')],explanation=p[5],trapType=p[6],isSample=True)
            if SHARE.get((cid,p[0])): o['alsoFor']=SHARE[(cid,p[0])]
            oxs.append(o); gd=cur=None; continue
        m=re.match(r'^cd(?:#(\d+))? (.+)$',l)
        if m:
            p=[x.strip() for x in m[2].split('|')]
            if len(p)!=4: die('카드 줄은 4칸이어야 합니다')
            k=dict(id=f'card-{cid}-{take(cid+"c",m[1],ln):03d}',certId=cid,category=p[0],front=p[1],back=p[2],mnemonic=p[3],isSample=True)
            if cid in PACK: k['alsoFor']=[dict(certId=c) for c in dict.fromkeys(b for a,sa,b,sb in CF['share'] if a==cid and sa==sb)]
            cards.append(k); gd=cur=None; continue
        if gd:
            if l.startswith('. '): gd['points'].append(l[2:])
            elif l.startswith('~ '): gd['mnemonic']=(gd['mnemonic']+' · ' if gd['mnemonic'] else '')+l[2:]
            elif l.startswith('= '):
                t=l[2:].split(' :: ')
                if len(t)!=2: die('공식은 ‘= 이름 :: 식’이어야 합니다')
                gd.setdefault('formulas',[]).append([t[0].strip(),t[1].strip()])
            elif l.startswith('! '): gd.setdefault('traps',[]).append(l[2:])
            elif re.match(r'^>[cjpsht]( |$)',l):   # 코드: >c C, >j Java, >p Python, >s SQL, >h HTML, >t 그 밖. 예제(Q) 뒤에 오면 그 예제의 코드
                lang={'c':'C','j':'Java','p':'Python','s':'SQL','h':'HTML·CSS·JS','t':''}[l[1]]; ex=gd.get('examples') or []
                k=ex[-1] if ex and not ex[-1][1] else None
                if k is not None:
                    if len(k)==2: k.append([lang,l[3:]])
                    else: k[2][1]+='\n'+l[3:]
                elif gd.get('code'): gd['code'][1]+='\n'+l[3:]
                else: gd['code']=[lang,l[3:]]
            elif l.startswith('| '):               # 표: 첫 줄은 머리글
                row=[x.strip() for x in l[2:].split(' | ')]
                if gd.get('table') and len(gd['table'][0])!=len(row): die('표의 칸 수가 다릅니다')
                gd.setdefault('table',[]).append(row)
            elif l.startswith('Q '): gd.setdefault('examples',[]).append([l[2:],''])
            elif l.startswith('A '):
                if not gd.get('examples') or gd['examples'][-1][1]: die('예제(Q)가 없는 풀이')
                gd['examples'][-1][1]=l[2:]
            else: gd['body']+=('\n' if gd['body'] and unit else '')+l
            continue
        if not cur: die('어디에 속하는 줄인지 모르겠습니다')
        if l[:2] in ('+ ','- '):
            t=l[2:].split(' :: ')
            if len(t)!=2: die('선지는 ‘내용 :: 해설’이어야 합니다')
            cur['ops'].append((l[0]=='+',t[0].strip(),t[1].strip()))
        elif re.match(r'^b [ㄱ-ㅎ] \|',l):
            p=[x.strip() for x in l[2:].split('|')]
            if len(p)!=4 or p[1] not in 'OX': die('보기 줄은 ‘기호 | O/X | 지문 | 해설’')
            cur['bx'].append(p)
        elif l.startswith('* '): cur['x']=l[2:]
        else: cur['q']+=l.replace('\\n','\n')
    if todo:
        for i,n in todo: lines[i]=re.sub(r'^(\?!?g?!?|%%|ox|cd) ?',lambda m:f'{m[1]}#{n:03d} ',lines[i],count=1)
        wr('\n'.join(lines),C,f)
    for q in QS: questions.append(finish(q,q['cid'],q['sub'],f"{'g1' if q['g'] else 'm1'}-{q['cid']}-{q['no']:03d}",'빈출유형 예시' if q['g'] else '예시 문항'))
if bad: sys.exit('문항 오류: '+str(bad))
cmps=json.loads(rd(C,'compare.json'))
wr(json.dumps(ORDER,ensure_ascii=False,indent=0),OF)
HAN=re.compile(r'[\u3400-\u9fff\uf900-\ufaff]')
for k in (questions,guides,oxs,cards,cmps,certs):
    for x in k:
        if HAN.search(json.dumps(x,ensure_ascii=False)): sys.exit('한자가 들어 있습니다: '+json.dumps(x,ensure_ascii=False)[:160])
def braces(o,w):
    if isinstance(o,str):
        d=0
        for ch in o:
            d+=(ch=='{')-(ch=='}')
            if d<0: break
        if d: sys.exit('괄호가 맞지 않습니다: '+w+' | '+o[:120])
        for m in re.finditer(r'\\(.)',o):
            if m[1] not in 'fr': sys.exit('모르는 수식 기호: '+w+' | '+o[:120])
        if re.search(r'\\f(?!\{)|\\r(?!\{)',o): sys.exit('수식 꼴이 틀렸습니다: '+w+' | '+o[:120])
    elif isinstance(o,(list,tuple)): [braces(x,w) for x in o]
for g in guides: [braces(g.get(k),g['id']+' '+g['title']) for k in ('title','body','points','formulas','traps','table','mnemonic')]
for g in guides:
    [braces(e[:2],g['id']+' '+g['title']) for e in g.get('examples',())]
    if any(not e[1] for e in g.get('examples',())): sys.exit('풀이가 없는 예제: '+g['title'])
inc=lambda x,c:x['certId']==c or any(a['certId']==c for a in x.get('alsoFor',()))
for c in certs:
    n=sum(inc(q,c['id']) for q in questions)
    if n<2 or not any(inc(g,c['id']) for g in guides): sys.exit('자료가 비어 있는 종목 '+c['name'])
print('종목',len(certs),'문항',len(questions),'학습지',len(guides),'OX 지문',len(oxs)+sum(4 if q['choiceOX'] else len(q['boxJudgements']) for q in questions),'카드',len(cards),'비교표',len(cmps),'| 정답 위치',dict(Counter(q['answerIndex'] for q in questions)))
print('종목별(공통 단원 포함)',' '.join(f"{c['short']}{sum(inc(q,c['id']) for q in questions)}" for c in certs))
meta=dict(appName='국가기술자격 통합 학습실',bankVersion=rd(C,'VERSION').strip(),changes=json.loads(rd(C,'changes.json')),updatedAt=datetime.date.today().isoformat(),
  source='고용노동부 공고 제2026-518호(2027년도 국가기술자격 검정시행계획), 한국방송통신전파진흥원 2027년 시험일정, 한국정보통신자격협회 검정 안내')
data=dict(meta=meta,certs=certs,packs=PACK,schedule=SCH,guides=guides,questions=questions,oxItems=oxs,cards=cards,compareTables=cmps)
sp=importlib.util.spec_from_file_location('verify',os.path.join(SRC,'verify.py')); vm=importlib.util.module_from_spec(sp); sp.loader.exec_module(vm)
if vm.check(questions): sys.exit('계산 정답 검산에서 어긋난 문항이 있어 만들지 않았습니다.')
if AR.data_only: wr(json.dumps(data,ensure_ascii=False),'/tmp/ntq-data.json'); sys.exit(0)

# ---- 화면 묶기: App.jsx + 저장소(store-*.js) → 스크립트, Tailwind → 스타일 ----
BIN=os.path.join(ROOT,'node_modules','.bin'); TMP=os.path.join(ROOT,'node_modules','.ntq'); os.makedirs(TMP,exist_ok=True)
def run(*a):
    r=subprocess.run(a,cwd=ROOT,capture_output=True,text=True)
    if r.returncode: sys.exit(r.stderr[-3000:])
def bundle(kind):
    # 저장소 절만 갈아 끼운다
    j=rd(P,'App.jsx'); assert j.count('/*#STORE#*/')==1
    wr(j.replace('/*#STORE#*/',rd(P,f'store-{kind}.js')+(rd(P,'web.js') if kind=='web' else '')),P,f'.{kind}.jsx'); out=os.path.join(TMP,kind+'.js')
    try: run(os.path.join(BIN,'esbuild'),os.path.join(P,f'.{kind}.jsx'),'--bundle','--minify','--format=iife','--target=es2020,safari15','--jsx=automatic','--external:./fb.js','--define:process.env.NODE_ENV="production"','--charset=utf8','--outfile='+out)
    finally: os.remove(os.path.join(P,f'.{kind}.jsx'))
    return rd(out).replace('</script','<\\/script')
def styles(kind):
    out=os.path.join(TMP,kind+'.css'); run(os.path.join(BIN,'tailwindcss'),'-c',os.path.join(P,'tailwind.config.cjs'),'-i',os.path.join(P,'app.css'),'-o',out,'--minify'); return rd(out)
css=styles('all'); page=rd(P,'page.html').replace('<!--VER-->','V'+meta['bankVersion']); mini=lambda o:json.dumps(o,ensure_ascii=False,separators=(',',':'))
def fill(**k):
    h=page
    for a,b in k.items(): assert h.count(f'<!--{a}-->')==1,a; h=h.replace(f'<!--{a}-->',b)
    return h
DESC='기능사·기능사급·산업기사 필기를 준비하는 통합 CBT 학습실. 개념 학습지, OX 퀴즈, 실전 모의고사, 회독과 오답노트, 문제은행 확장을 한곳에서 제공합니다.'
if AR.artifact:
    js=json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
    wr(fill(HEAD='<meta name="claude:search" content="기능사 20종, 기능사급 2종, 산업기사 13종의 필기를 공부하는 통합 CBT 학습실. 장별 개념 학습지와 공식, 회차별 기출, OX 퀴즈, 큐넷형 모의고사, 회독과 오답노트, 암기카드, 문제은행 가져오기를 남색과 황동색 화면에서 쓸 수 있다.">\n<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+KR:wght@400;500;600;700&display=swap">',
      CSS='<style>'+css+'</style>',BODY='<script id="off-data" type="application/json">'+js+'</script>\n<script>'+bundle('artifact')+'</script>'),os.path.abspath(AR.artifact)); print('아티팩트용',AR.artifact,round(os.path.getsize(AR.artifact)/1024),'KB')
    # 아티팩트는 본인만 열 수 있으므로 기출 묶음을 평문으로 곁에 둔다(bank/가 없으면 이미 올라가 있는 파일을 그대로 쓴다)
    pl=os.path.join(ROOT,'bank','plain'); bd=os.path.join(os.path.dirname(os.path.abspath(AR.artifact)),'bank')
    if os.path.isdir(pl):
        os.makedirs(bd,exist_ok=True)
        for x in os.listdir(pl): wr(rd(pl,x),bd,x)

# ---- 웹앱 ----
conf=json.loads(rd(SRC,'config.json'))
ur=rd(P,'extra-range.txt')
face=''.join(f"@font-face{{font-family:'IBM Plex Sans KR';font-weight:{w};font-display:swap;src:url(fonts/IBMPlexSansKR-{fw}.woff2) format('woff2')}}\n" for w,fw in(('400','400'),('500','500'),('600 700','700')))+f"@font-face{{font-family:'IBM Plex Sans KR';font-weight:400 500;font-display:swap;src:url(fonts/ExtraSans-400.woff2) format('woff2');unicode-range:{ur}}}\n@font-face{{font-family:'IBM Plex Sans KR';font-weight:600 700;font-display:swap;src:url(fonts/ExtraSans-700.woff2) format('woff2');unicode-range:{ur}}}\n"
head=f"""<meta name="description" content="{DESC}">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' https://*.googleapis.com; object-src 'none'; base-uri 'self'; form-action 'self'">
<link rel="manifest" href="app.webmanifest">
<link rel="icon" href="icons/note-192.png" type="image/png">
<link rel="apple-touch-icon" href="icons/note-180.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="기술자격 학습실">
<meta name="theme-color" content="#2467bc">"""
parts=[c['id'] for c in certs]+list(PACK)
out={'data/core.json':mini(dict(meta=meta,certs=certs,packs=PACK,schedule=SCH,compareTables=cmps,parts=parts))}
for i in parts: out[f'data/{i}.json']=mini({k:[x for x in v if x['certId']==i] for k,v in(('guides',guides),('questions',questions),('oxItems',oxs),('cards',cards))})
for k,t in out.items(): wr(t,ROOT,k)
for fn in os.listdir(os.path.join(ROOT,'data')):
    if f'data/{fn}' not in out: os.remove(os.path.join(ROOT,'data',fn))
# 상태바 띠(iPhone·iPad 홈 화면 앱에서만 보인다. app.css의 #sb)
SB='<div id="sb" aria-hidden="true"></div><script>(()=>{const r=document.documentElement;if(!r.classList.contains("ios"))return;let b=document.getElementById("sb"),c=getComputedStyle(b).backgroundColor;const f=()=>{const n=getComputedStyle(b).backgroundColor;if(n!==c){c=n;const x=b.cloneNode();b.replaceWith(x);b=x}};new MutationObserver(f).observe(r,{attributes:true});matchMedia("(prefers-color-scheme:dark)").addEventListener("change",()=>setTimeout(f,60))})()</script>\n'
W=fill(HEAD=head+'\n<script>if(navigator.standalone)document.documentElement.classList.add("ios")</script>\n',CSS='<style>'+face+css+'</style>',BODY='<script>window.NTQ_CONF='+mini({**conf,'v':'__V__'}).replace('<','\\u003c')+'</script>\n<script>'+bundle('web')+'</script>').replace('<body>\n','<body>\n'+SB,1)
h16=lambda b:hashlib.sha256(b).hexdigest()[:16]
PV=os.path.join(ROOT,'priv')
files=['app.webmanifest','fb.js']+sorted(out)+(['priv/'+x for x in sorted(os.listdir(PV))] if os.path.isdir(PV) else [])+['fonts/'+x for x in('ExtraSans-400.woff2','ExtraSans-700.woff2','IBMPlexSansKR-400.woff2','IBMPlexSansKR-500.woff2','IBMPlexSansKR-700.woff2')]+sorted('icons/'+x for x in os.listdir(os.path.join(ROOT,'icons')))
F={}
for p in files:
    b=open(os.path.join(ROOT,p),'rb').read(); F[p]=[h16(b),len(b)]
v=hashlib.sha256((W+json.dumps(F,sort_keys=True)).encode()).hexdigest()[:10]; W=W.replace('__V__',v); wr(W,ROOT,'index.html'); b=W.encode(); F['index.html']=[h16(b),len(b)]
old=json.loads(rd(ROOT,'files.json')) if os.path.exists(os.path.join(ROOT,'files.json')) else {}
now=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9)))
if old.get('v')==v: print('바뀐 내용이 없습니다. 판',v)
else:
    wr(json.dumps({'v':v,'ver':meta['bankVersion'],'b':f'{now.year}. {now.month}. {now.day}. {now:%H:%M}','note':AR.note,'f':F},ensure_ascii=False,separators=(',',':')),ROOT,'files.json')
    ch=[p for p in F if old.get('f',{}).get(p)!=F[p]]; print('새 판',v,'| 바뀐 파일',len(ch),'개',round(sum(F[p][1] for p in ch)/1024),'KB |',', '.join(ch[:8])+(' …' if len(ch)>8 else ''))
