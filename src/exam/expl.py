"""직접 쓴 해설 모으기: bank/exp/src/<묶음>-<날짜6자리>.txt → bank/exp/<묶음>.json
  한 줄 형식  번호|단원번호|해설|!안내     (단원번호와 안내는 비워도 된다. 단원번호는 원래 과목 안에서의 차례)
  python3 src/exam/expl.py 묶음          모으고 빠진 문항을 알려 준다
  python3 src/exam/expl.py 묶음 날짜      그 회차 문항을 화면에 적는다(해설을 쓸 때 본다)"""
import json,re,os,sys,glob
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); BK=os.path.join(ROOT,'bank')
def main(f,day=None,lo=1,hi=999):
    d=json.load(open(os.path.join(BK,'plain',f+'.json'))); U=d['units']; Q={q['i']:q for q in d['q']}
    if day:
        for i,q in Q.items():
            if i.startswith(f'x-{f}-{day}-') and lo<=int(i[-3:])<=hi: print(int(i[-3:]),f"[{U[q['s']].index(q['u'])+1 if q['u'] in U[q['s']] else 0}]",q['q']+' ▣'*len(q.get('g',[])),'|',' / '.join(('*' if k==q['a'] else '')+(o or '▢') for k,o in enumerate(q['o'])))
        return
    p=os.path.join(BK,'exp',f+'.json'); E=json.load(open(p)) if os.path.exists(p) else {}; bad=[]; n=0
    for s in sorted(glob.glob(os.path.join(BK,'exp','src',f+'-*.txt'))):
        day=os.path.basename(s)[len(f)+1:-4]
        for ln in open(s,encoding='utf-8'):
            ln=ln.rstrip('\n')
            if not ln.strip() or ln[0]=='#': continue
            c=ln.split('|'); i=f'x-{f}-{day}-{int(c[0]):03d}'
            if i not in Q: bad.append(('없는 문항',i)); continue
            if len(c)<3 or len(c)>4 or (len(c)==4 and not c[3].startswith('!')): bad.append(('형식',i,ln[:60])); continue
            e=dict(x=c[2].strip()); n+=1
            if c[1].strip():
                u=U[Q[i]['s']]; k=int(c[1])
                if not 1<=k<=len(u): bad.append(('단원',i,k)); continue
                e['u']=u[k-1]
            if len(c)==4: e['w']=c[3][1:].strip()
            E[i]=e
    json.dump(E,open(p,'w'),ensure_ascii=False); miss=[i for i,q in Q.items() if not q.get('x') and i not in E]
    print(f,'해설',n,'| 빠진 문항',len(miss),miss[:8],'| 확인할 줄',bad[:12])
if __name__=='__main__':
    a=sys.argv[1:]; main(a[0],a[1] if len(a)>1 else None,*(int(x) for x in a[2:4]))
