#!/usr/bin/env python3
"""기출 묶음 만들기: bank/raw/*.json(extract.py가 PDF에서 뽑은 것) → bank/plain/(아티팩트용 평문) → priv/*.enc(웹앱용 잠금 파일)
  python3 src/exam/extract.py '전기산업기사*'   PDF 폴더(bank/pdf)에서 문항·정답·그림 추출
  python3 src/exam/bank.py                      정리·중복 묶기·단원 분류·잠그기
bank/ 폴더는 저장소에 올리지 않는다(.gitignore). 저장소에는 잠긴 priv/ 파일만 올라간다."""
import json,re,os,sys,glob,hashlib,base64,io,gzip,collections
from PIL import Image
from rapidfuzz import fuzz
import hanja
from families import FAM,UFIX
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); BK=os.path.join(ROOT,'bank'); RAW=os.path.join(BK,'raw'); PL=os.path.join(BK,'plain'); os.makedirs(PL,exist_ok=True)
jl=lambda p,d:json.load(open(p,encoding='utf-8')) if os.path.exists(p) else d
def jw(p,o): json.dump(o,open(p,'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
SUP=dict(zip('⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿⁱˣ','0123456789+−=()nix')); SUB=dict(zip('₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓᵦ','0123456789+−=()aehijklmnoprstuvxβ'))
UNIT={'㎏':'kg','㎝':'cm','㎜':'mm','㎫':'MPa','㎉':'kcal','㏖':'mol','㎧':'m/s','㎾':'kW','㎖':'mL','㎪':'kPa','㎞':'km','㎌':'μF','㎡':'m^{2}','㎥':'m^{3}','㎠':'cm^{2}','㎤':'cm^{3}','㎟':'mm^{2}','㎣':'mm^{3}'}
HAN=re.compile(r'[\u3400-\u9fff\uf900-\ufaff]')
FOOT=re.compile(r'\s*([a-z.]*cbt\.com|w*\.?comcbt|전자문제집 CBT 홈페이지|본 해설집의 저작권|기출문제 및 해설집 다운로드).*',re.S)
def tidy(t):
    t=FOOT.sub('',t); t=re.sub(r'\s*<chal>\s*',' / ',t); t=re.sub(r'<(/?)su([pb])>',lambda m:'}' if m[1] else '^{' if m[2]=='p' else '_{',t)
    t=t.replace('\u200b','').replace('￿','').replace('{{','{ {').replace('\\','₩').replace('│','|')
    for a,b in UNIT.items(): t=t.replace(a,b)
    t=re.sub('['+''.join(SUP)+']+',lambda m:'^{'+''.join(SUP[c] for c in m[0])+'}',t); t=re.sub('['+''.join(SUB)+']+',lambda m:'_{'+''.join(SUB[c] for c in m[0])+'}',t)
    for k in '^_':
        p=re.compile(r'\%s\{([^{}]*)\}\s?\%s\{([^{}]*)\}'%(k,k))
        while p.search(t): t=p.sub(lambda m:k+'{'+m[1]+m[2]+'}',t)
    if HAN.search(t):
        t=re.sub(r'\s?[\(\[（][\s·,]*[\u3400-\u9fff\uf900-\ufaff][^가-힣A-Za-z\)）]*[\)\]）]','',t)
        t=hanja.translate(t,'substitution') if HAN.search(t) else t
    t=t.replace('＝','=').replace('＋','+').replace('－','−').replace('＞','>').replace('＜','<').replace('，',',').replace('：',':').replace('％','%').replace('ㆍ','·').replace('・','·').replace('‧','·')
    return re.sub(r'\s+',' ',t).strip()
def expl(t):
    t=FOOT.sub('',t)
    t=re.sub(r'아래와 같은 오류 ?신고가 있었습니다.*','',t,flags=re.S)
    t=re.sub(r'\[\s*해설\s*작성자\s*[:：]?[^\]]*\]?','\x02',t); t=re.sub(r'\[(추가|관리자|오류)[^\]]{0,60}\]','\x02',t)
    return '\n'.join(x for x in (tidy(p) for p in t.split('\x02')) if x)[:1200]
key=lambda s:re.sub(r'[\W_]','',re.sub(r'[\^_]\{([^}]*)\}',r'\1',s)).lower()
digs=lambda s:re.findall(r'\d+(?:\.\d+)?',s)
def classify(units,stem,ch,ans,cur=None):
    best=(0,len(units)); 
    for i,(n,p) in enumerate(units):
        a=len(set(re.findall(p,stem))) if '(' not in p else len({m[0] for m in re.finditer(p,stem)}); b=len({m[0] for m in re.finditer(p,' '.join(ch))}); c=len({m[0] for m in re.finditer(p,ans)})
        s=a*3+min(b,3)+c
        if s>best[0]: best=(s,i)
    return units[best[1]][0] if best[0] else ''
def imgs(names,store):
    r=[]
    for n in names:
        p=os.path.join(RAW,'img',n)
        if not os.path.exists(p): continue
        im=Image.open(p).convert('L'); w,h=im.size
        # 흰 여백을 자르고 16단계 회색으로 줄인다
        bb=im.point(lambda v:255 if v<246 else 0).getbbox()
        if not bb: continue
        im=im.crop((max(0,bb[0]-6),max(0,bb[1]-6),min(w,bb[2]+6),min(h,bb[3]+6))).point(lambda v:min(255,round(v/17)*17)); b=io.BytesIO(); im.save(b,'WEBP',lossless=True,quality=70,method=4); d=b.getvalue(); k=hashlib.sha256(d).hexdigest()[:10]
        store[k]=[im.width,im.height,base64.b64encode(d).decode()]; r.append(k)
    return r
state=jl(os.path.join(BK,'state.json'),{'order':{}}); FIX=jl(os.path.join(BK,'fix.json'),{}); LOG=[]
def rname(d):
    y,m,a=int(d[:4]),int(d[4:6]),int(d[6:])
    if m>12: return (f'{y}년판 모의 12회(다른 판)','mock')
    return (f'{y}년판 모의 {m}회','mock') if y>=2027 else (f'{y}년 {m}월 {a}일 기출','past')
# 문제집 관리자가 문항 끝에 붙인 오류 신고 안내(정답이 적혀 있기도 하다)는 문제에서 뺀다
NOTE=re.compile(r'\((?=[^()]*(?:오류\s?신고|복원 오류|문제 오류))[^()]*\)')
def build(fid):
    F=FAM[fid]; files={}
    for p in sorted(glob.glob(os.path.join(RAW,F['file']+'2*.json'))):
        m=re.match(re.escape(F['file'])+r'(\d{8})(교사용|해설집)(.*)\.json',os.path.basename(p)); 
        if m and not m[3]: files.setdefault(m[1],{})[m[2]]=p
    order=state['order'].setdefault(fid,[]); order+=[d for d in sorted(files,key=lambda d:(-int(d) if d<'2027' else int(d)-30000000)) if d not in order]
    keys=jl(os.path.join(BK,'answers.json'),{}); store={}; Q=[]; idx=collections.defaultdict(list); rounds=[]; exps=jl(os.path.join(BK,'exp',fid+'.json'),{})
    for d in order:
        if d not in files: continue
        A=json.load(open(files[d]['교사용'])) if '교사용' in files[d] else None; H=json.load(open(files[d]['해설집'])) if '해설집' in files[d] else None; base=A or H; ids=[]
        for n,q in enumerate(base['q']):
            fx=FIX.get(f"{base['name']}-{q['no']}",{}); q={**q,**fx}
            if fx.get('drop'): LOG.append((fid,d,q['no'],'복원되지 않아 뺀 문항')); continue
            ch=[tidy(c['t']) for c in q['ch']]; ans=q['ans'][0] if q['ans'] else keys.get(d,[None]*200)[q['no']-1]
            if len(ch)!=4 or ans is None: LOG.append((fid,d,q['no'],'선지·정답 이상')); continue
            x=''
            if H:
                h=H['q'][n]
                if fuzz.ratio(key(h['stem']),key(q['stem']))<55: LOG.append((fid,d,q['no'],'해설집과 문제가 다름'))
                else: x=expl(h['exp'])
            full=tidy(q['stem']); stem=tidy(NOTE.sub('',q['stem'])); gi=imgs(q['img'],store); ci=[(imgs(c.get('img') or [],store) or [None])[0] for c in q['ch']]
            k=key(full); kc=''.join(sorted(key(c) for c in ch)); at=key(ch[ans]) or str(ci[ans]); raw=q['sub']; hit=None
            for o in idx[raw]:
                if o['_d']==digs(full+' '+' '.join(sorted(ch))) and o['_g']==len(gi) and fuzz.ratio(o['_k'],k)>=92 and fuzz.ratio(o['_c'],kc)>=88 and (not gi and not any(ci) or o['g']==gi): hit=o; break
            if hit:
                if fuzz.ratio(hit['_a'],at)<85: LOG.append((fid,d,q['no'],f"같은 문제인데 정답이 다름: {hit['i']} [{hit['o'][hit['a']]}] / [{ch[ans]}]"))
                hit['r'].append(d); ids.append(hit['i'])
                if x and len(x)>len(hit['x'])*1.3: hit['x']=x
                continue
            o=dict(i=f"x-{fid}-{d[2:]}-{q['no']:03d}",s=raw,q=stem,o=ch,a=ans,x=x,g=gi,r=[d],_k=k,_c=kc,_a=at,_d=digs(full+' '+' '.join(sorted(ch))),_g=len(gi))
            if any(ci): o['h']=ci
            Q.append(o); idx[raw].append(o); ids.append(o['i'])
        nm,kd=rname(d); rounds.append(dict(id=f'{fid}-{d}',d=d,name=nm,kind=kd,q=ids))
    un=F.get('units') or F['raw']; miss=0; UC=collections.Counter()
    for o in Q: o['u']=exps.get(o['i'],{}).get('u') or UFIX.get(o['i']) or classify(un[o['s']],o['q'],o['o'],o['o'][o['a']])
    # 규칙에 걸리지 않은 문항은 같은 과목에서 글이 가장 닮은 문항들의 단원을 따른다
    bg=lambda o:collections.Counter(z for w in re.findall(r'[가-힣A-Za-z0-9]+',o['q']+' '+' '.join(o['o'])) for z in (w[i:i+2] for i in range(len(w)-1)))
    left=[o for o in Q if not o['u']]
    if left:
        G=collections.defaultdict(list); DF=collections.Counter()
        for o in Q:
            v=bg(o); DF.update(v.keys())
            if o['u']: G[o['s']].append((v,o['u']))
        import math
        W=lambda v:{k:math.log(1+len(Q)/DF[k]) for k in v}
        for o in left:
            a=W(bg(o)); R=[]
            for v,u in G[o['s']]:
                k=sum(a[z] for z in a if z in v)
                if k: R.append((k/math.sqrt(sum(a.values())*sum(W(v).values()) or 1),u))
            R.sort(reverse=True); C=collections.Counter()
            for k,u in R[:7]: C[u]+=k
            if R and R[0][0]>.12: o['u']=C.most_common(1)[0][0]
    for o in Q:
        e=exps.get(o['i'],{})
        if not o['u']: miss+=1; o['u']='그 밖의 문제'
        UC[(o['s'],o['u'])]+=1
        if e.get('x'): o['x']=e['x']
        if 'a' in e: o['a']=e['a']; o['fix']=1
        if e.get('w'): o['w']=e['w']
        if e.get('q'): o['q']=e['q']
        if o['s'] in F.get('adv',()) or o['u'] in F.get('advu',()): o['v']=1
        # 법령 숫자를 묻는 지난 기출에는 지금 기준과 다를 수 있다는 안내를 붙인다
        if 'w' not in o and all(d<'2027' for d in o['r']) and re.search(F.get('law','(?!)'),o['s']+'|'+o['q']) and digs(' '.join(o['o'])): o['w']='시행 당시 기준으로 낸 문제입니다. 법령과 고시의 숫자는 그 뒤 바뀌었을 수 있으니 학습지의 지금 기준과 견주어 보세요.'
        for z in ('_k','_c','_a','_d','_g'): o.pop(z)
        if not o['g']: o.pop('g')
        if not o['x']: o.pop('x')
    P=dict(fam=fid,name=F['name'],cert=F['cert'],lv=F['lv'],sub=F.get('sub',{}),usub=F.get('usub',{}),also=F.get('also',{}),home=F.get('home',{}),units={s:[n for n,_ in u] for s,u in un.items()},rounds=sorted(rounds,key=lambda r:(r['kind']!='mock',r['d'] if r['kind']=='mock' else -int(r['d']))),q=Q)
    used={k for o in Q for k in o.get('g',[])+[z for z in o.get('h',[]) if z]}; store={k:v for k,v in store.items() if k in used}
    jw(os.path.join(PL,fid+'.json'),P); jw(os.path.join(PL,fid+'-img.json'),store)
    print(fid,'회차',len(rounds),'문항',sum(len(r['q']) for r in rounds),'→ 중복 묶음 뒤',len(Q),'| 2번 이상',sum(len(o['r'])>1 for o in Q),'| 해설',sum('x' in o for o in Q),'| 단원 미분류',miss,'| 그림',len(store),round(os.path.getsize(os.path.join(PL,fid+'-img.json'))/1024),'KB | 글',round(os.path.getsize(os.path.join(PL,fid+'.json'))/1024),'KB')
    return UC
# ---- 잠그기 ----
AB='ABCDEFGHJKMNPQRSTUVWXYZ23456789'
def lock():
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    kp=os.path.join(BK,'code.txt')
    if not os.path.exists(kp):
        import secrets; open(kp,'w').write('-'.join(''.join(secrets.choice(AB) for _ in range(4)) for _ in range(4)))
    code=open(kp).read().strip(); k=hashlib.pbkdf2_hmac('sha256',code.replace('-','').encode(),b'ntq-study',150000,32); g=AESGCM(k)
    out=os.path.join(ROOT,'priv'); os.makedirs(out,exist_ok=True); L=[]; keep=set()
    for fid in FAM:
        P=os.path.join(PL,fid+'.json')
        if not os.path.exists(P): continue
        d=json.load(open(P)); e=dict(id=fid,name=d['name'],cert=d['cert'],n=len(d['q']),r=len(d['rounds']))
        for tag,fn in (('t',fid+'.json'),('g',fid+'-img.json')):
            raw=open(os.path.join(PL,fn),'rb').read(); z=gzip.compress(raw,9,mtime=0); nonce=hashlib.sha256(k+raw).digest()[:12]; b=nonce+g.encrypt(nonce,z,b'')
            f=fn.replace('.json','.enc'); open(os.path.join(out,f),'wb').write(b); keep.add(f); e[tag]=[hashlib.sha256(b).hexdigest()[:16],len(b)]
        L.append(e)
    for f in os.listdir(out):
        if f not in keep and f!='index.json': os.remove(os.path.join(out,f))
    nonce=hashlib.sha256(k+b'ok').digest()[:12]; ix=dict(check=base64.b64encode(nonce+g.encrypt(nonce,b'ntq',b'')).decode(),sets=L); jw(os.path.join(out,'index.json'),ix); jw(os.path.join(PL,'index.json'),{**ix,'code':code}); print('잠금 파일',sum(e['t'][1]+e['g'][1] for e in L)//1024,'KB',[(e['id'],e['t'][1]//1024,e['g'][1]//1024) for e in L])
if __name__=='__main__':
    want=[a for a in sys.argv[1:] if a in FAM] or [f for f in FAM if glob.glob(os.path.join(RAW,FAM[f]['file']+'2*.json'))]
    for f in want:
        u=build(f)
        if '-v' in sys.argv: print(' ',dict(u))
    jw(os.path.join(BK,'state.json'),state); open(os.path.join(BK,'log.txt'),'w').write('\n'.join(map(str,LOG))); print('살펴볼 문항',len(LOG),'→ bank/log.txt'); lock()
