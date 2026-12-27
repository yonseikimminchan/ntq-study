import pdfplumber,re,json,sys,os,glob,subprocess
from multiprocessing import Pool
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); S=ROOT+'/bank/pdf/'; O=ROOT+'/bank/raw/'; os.makedirs(O+'img',exist_ok=True)
OPEN='①②③④⑤'; FILL='❶❷❸❹❺'; MK=set(OPEN+FILL)
def ink(c):
    k=c.get('non_stroking_color'); 
    if not k: return False
    k=list(k) if isinstance(k,(list,tuple)) else [k]
    return len(k)==3 and k[2]>.6 and k[0]<.6
def lines(chars):
    base=sorted([c for c in chars if c['size']>7.4],key=lambda c:(c['top'],c['x0'])); small=[c for c in chars if c['size']<=7.4]
    L=[]
    for c in base:
        m=(c['top']+c['bottom'])/2
        for l in reversed(L[-3:]):
            if abs(l['m']-m)<4: l['c'].append(c); break
        else: L.append(dict(m=m,c=[c],top=c['top'],bottom=c['bottom']))
    for c in small:
        m=(c['top']+c['bottom'])/2; b=min(L,key=lambda l:abs(l['m']-m) + (0 if any(abs(x['x1']-c['x0'])<14 for x in l['c']) else 6),default=None)
        if b is None or abs(b['m']-m)>9: L.append(dict(m=m,c=[c],top=c['top'],bottom=c['bottom'])); continue
        b.setdefault('s',[]).append((c,'^' if m<b['m']-.6 else '_'))
    for l in L:
        a=[(c,'') for c in l['c']]+l.get('s',[]); a.sort(key=lambda t:(t[0]['x0'],t[0]['x1'])); out=[]; px=None; mode=''
        for c,k in a:
            t=c['text']
            if px is not None and c['x0']-px>c['size']*.28 and t!=' ' and (not out or out[-1][0]!=' '): out.append((' ',c['x0'],'',c))
            out.append((t,c['x0'],k,c)); px=c['x1']
        l['o']=out; l['blue']=sum(ink(c) for c in l['c'])>len(l['c'])/2; l['x0']=min(c['x0'] for c in l['c'])
    L.sort(key=lambda l:l['m']); return L
def text(o):
    r='';mode=''
    for t,x,k,c in o:
        if k!=mode:
            if mode: r+='}'
            if k: r+=k+'{'
            mode=k
        r+=t
    if mode: r+='}'
    return re.sub(r'\s+',' ',r.replace('\u00a0',' ')).strip()
def J(t): return re.sub(r'\s+',' ',t.replace('\x01 ','').replace('\x01','')).strip()
def boxes(pg,x0,x1):
    B=[]
    for q in pg.rects+pg.lines+pg.curves:
        a,b,c,d=q['x0'],q['top'],q['x1'],q['bottom']
        if c<x0-2 or a>x1+2 or b<48 or d>812 or (d-b>560) or (c-a>300): continue
        if any(i['x0']-1<=a and c<=i['x1']+1 and i['top']-1<=b and d<=i['bottom']+1 for i in pg.images): continue
        B.append([a,b,c,d])
    ch=True
    while ch:
        ch=False
        for i in range(len(B)):
            for j in range(i+1,len(B)):
                p,q=B[i],B[j]
                if p[0]<=q[2]+3 and q[0]<=p[2]+3 and p[1]<=q[3]+3 and q[1]<=p[3]+3:
                    B[i]=[min(p[0],q[0]),min(p[1],q[1]),max(p[2],q[2]),max(p[3],q[3])]; B.pop(j); ch=True; break
            if ch: break
    return [b for b in B if b[2]-b[0]>25 and b[3]-b[1]>9]
def run(path):
    name=os.path.basename(path)[:-4]; pdf=pdfplumber.open(path); Q=[]; cur=None; sub=''; exp=1; notes=[]; tail=[]
    def crop(pn,b,tag):
        f=f'{name}-{tag}.png'; k=[round(v,1) for v in b]; jobs.append((pn,k,f)); return f
    jobs=[]
    for pn,pg in enumerate(pdf.pages):
        pg=pg.dedupe_chars(tolerance=1.2,extra_attrs=())
        mid=pg.width/2+1
        for side in (0,1):
            X0,X1=(0,mid) if side==0 else (mid,pg.width)
            ch=[c for c in pg.chars if X0<=c['x0']<X1 and 50<c['top']<808]
            bx=[b for b in boxes(pg,X0,X1) if X0-3<=b[0]<X1]
            hd=[b for b in bx if re.search(r'과목\s*:',''.join(c['text'] for c in ch if b[0]-1<=c['x0']<=b[2]+1 and b[1]-1<=c['top']<=b[3]+1))]
            bx=[b for b in bx if b not in hd]
            inb=lambda c:any(b[0]-1<=(c['x0']+c['x1'])/2<=b[2]+1 and b[1]-1<=(c['top']+c['bottom'])/2<=b[3]+1 for b in bx)
            L=lines([c for c in ch if not inb(c)])
            im=[('i',i['x0'],i['top'],i['x1'],i['bottom']) for i in pg.images if X0-3<=i['x0']<X1 and i['top']>45 and i['bottom']<812 and i['x1']-i['x0']>8 and i['bottom']-i['top']>6]
            im+=[('b',*b) for b in bx]
            marks=[(x,l['m']) for l in L if not l['blue'] for t,x,k,c in l['o'] if t in MK]
            # 그림마다 어느 선지의 것인지 찾는다
            ci={}; rest=[]; at={}
            QL=[l['m'] for l in L if not l['blue'] and l['x0']-X0<45 and re.match(r'^\s*\d{1,3}\.',''.join(t for t,*_ in l['o']))]
            for g in im:
                # 문항 첫 줄에 끼어 있는 키 큰 수식은 앞 문항이 아니라 그 문항의 것이다
                l0=[m for m in QL if g[2]<m<g[4]]
                if l0: at[g]=l0[-1]+.01; rest.append(g); continue
                _,a,b,c,d=g; near=[(x,m) for x,m in marks if b-3<=m<=d+5 and x<a+3 and a-x<150]
                near=[max(near,key=lambda t:t[0])] if near else []
                # 같은 줄에 있어도 문제 그림이 크면 제외
                if near and d-b<150: ci.setdefault(near[0],[]).append(g)
                else: rest.append(g)
            ev=[('l',l['m'],l) for l in L]+[('g',at.get(g) or ((g[2]+g[4])/2 if g[4]-g[2]<30 else g[2]+4),g) for g in rest]
            ev.sort(key=lambda t:t[1])
            edge=max([max(c['x1'] for c in l['c']) for l in L] or [0])
            for k,m,v in ev:
                if k=='g':
                    if cur is None: continue
                    if cur['mode']=='x': continue
                    tag=f"{cur['no']}-{'s' if not cur['ch'] else 'z'}{len(cur['img'])}"
                    cur['img'].append(crop(pn,v[1:],tag)); 
                    if cur['ch']: cur['late']=1
                    continue
                s=text(v['o'])
                if not s: continue
                G='\x01' if v['o'][-1][0] not in ' \u00a0' and max(c['x1'] for c in v['c'])>edge-12 else ''
                h=re.match(r'^\s*(\d)\s*과목\s*[:：]\s*(.+)$',s)
                if h: sub=h[2].strip(); continue
                q=re.match(r'^(\d{1,3})\.(?:\s+|(?=[^\d\s]))(.*)$',s)
                if q and int(q[1])==exp and not v['blue'] and v['x0']-X0<45:
                    cur=dict(no=exp,sub=sub,stem=[q[2]+G],ch=[],img=[],ans=[],mode='s',exp=[]); Q.append(cur); exp+=1; continue
                if cur is None: notes.append(s); continue
                if '<문제 해설>' in s or v['blue'] or cur['mode']=='x':
                    if '<문제 해설>' in s: cur['mode']='x'; continue
                    if v['blue']: cur['mode']='x'; cur['exp'].append(s+G); continue
                    if cur['mode']=='x': tail.append(s); continue
                if any(t in MK for t,*_ in v['o']):
                    seg=[]; 
                    for o in v['o']:
                        if o[0] in MK: seg.append([o,[]])
                        elif seg: seg[-1][1].append(o)
                        elif cur['ch']: cur['ch'][-1]['t']+=o[0]
                        else: cur['stem'][-1]+=o[0]
                    for o,r in seg:
                        n=(OPEN+FILL).index(o[0])%5
                        if o[0] in FILL: cur['ans'].append(n)
                        c=dict(n=n,t=text(r)+('\x01' if r and r[-1][0] not in ' \u00a0' else '')); gs=ci.get((o[1],v['m']),[])
                        if gs: c['img']=[crop(pn,g[1:],f"{cur['no']}-c{n}{i}") for i,g in enumerate(gs)]
                        cur['ch'].append(c)
                    cur['mode']='c'; cur['cx']=[(o[1],len(cur['ch'])-len(seg)+i) for i,(o,r) in enumerate(seg)]; continue
                if cur['mode']=='s': cur['stem'].append(s+G)
                elif cur['ch']:
                    # 이어지는 줄: 가로 위치로 어느 선지인지 정한다
                    cx=cur['cx']; parts={}
                    for o in v['o']:
                        j=[i for x,i in cx if x<=o[1]+2]; j=j[-1] if j else cx[0][1]; parts.setdefault(j,[]).append(o)
                    if len(cx)>1 and len(parts)>1:
                        for j,r in parts.items(): cur['ch'][j]['t']+=' '+text(r)+('\x01' if r and r[-1][0] not in ' \u00a0' else '')
                    else: cur['ch'][list(parts)[-1] if len(parts)==1 else cx[-1][1]]['t']+=' '+s+G
    # 그림 자르기
    by={}
    for pn,b,f in jobs: by.setdefault(pn,[]).append((b,f))
    from PIL import Image
    for pn,js in by.items():
        r=subprocess.run(['pdftoppm','-r','144','-png','-f',str(pn+1),'-l',str(pn+1),path],capture_output=True).stdout
        import io; im=Image.open(io.BytesIO(r)).convert('L')
        for b,f in js:
            c=im.crop([int(max(0,b[0]-1.5)*2),int(max(0,b[1]-1.5)*2),int((b[2]+1.5)*2),int((b[3]+1.5)*2)]); c.save(O+'img/'+f)
    for q in Q:
        q['stem']=J(' '.join(q['stem'])); q['exp']=J(' '.join(q['exp'])); q.pop('mode'); q.pop('cx',None)
        for c in q['ch']: c['t']=J(c['t'])
    json.dump(dict(name=name,n=len(Q),q=Q,tail=tail),open(O+name+'.json','w'),ensure_ascii=False)
    bad=[q['no'] for q in Q if len(q['ch'])!=4 or [c['n'] for c in q['ch']]!=[0,1,2,3]]
    na=[q['no'] for q in Q if len(q['ans'])!=1]; em=[q['no'] for q in Q if any(not c['t'] and not c.get('img') for c in q['ch'])]
    return name,len(Q),len({q['sub'] for q in Q}),'선지이상',bad[:12],len(bad),'정답이상',len(na),na[:8],'빈선지',em[:8],len(em),'그림',len(jobs)
if __name__=='__main__':
    F=sorted(glob.glob(S+(sys.argv[1] if len(sys.argv)>1 else '*')+'.pdf'))
    with Pool(2) as p:
        for r in p.imap(run,F): print(*r)
