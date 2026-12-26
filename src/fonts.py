#!/usr/bin/env python3
"""오프라인용 글꼴 만들기(글꼴이나 특수기호를 크게 늘릴 때만 실행).
  pip install fonttools brotli
  npm pack @fontsource/noto-serif-kr @fontsource/ibm-plex-sans-kr   → 압축을 푼 폴더 두 개를 인자로 준다
  python3 src/fonts.py <noto-serif-kr 폴더> <ibm-plex-sans-kr 폴더> [Noto CJK .ttc 폴더]"""
import sys,os,re,glob,io
from fontTools.ttLib import TTFont,TTCollection
from fontTools import subset
from fontTools.merge import Merger
SRC=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(SRC)
used=set()
for d,_,fs in os.walk(SRC):
    for f in fs:
        if f.endswith(('.txt','.json','.js','.html','.py')): used|=set(open(os.path.join(d,f),encoding='utf-8').read())
ks=set()
for a in range(0xB0,0xC9):
    for b in range(0xA1,0xFF):
        try: ks.add(bytes([a,b]).decode('euc-kr'))
        except UnicodeDecodeError: pass
want={ord(c) for c in used|ks|{chr(i) for i in range(32,127)}|set('技法·―…‘’“”→←↔①②③④⑤★☆×÷±≤≥≠√πΩμ℃') if ord(c)>=32}
def rename(t,name,w):
    # 고친 글꼴에는 원래 등록 이름을 쓰지 않는다(OFL의 Reserved Font Name 조건)
    n=t['name']; keep=[r for r in n.names if r.nameID in (0,13,14)]; n.names=keep
    for i,v in ((1,name),(2,'Regular'),(3,f'{name}-{w}'),(4,f'{name} {w}'),(6,f'{name.replace(" ","")}-{w}')): n.setName(v,i,3,1,0x409)
def sub(t,chars,desub=False):
    o=subset.Options(); o.layout_features=[]; o.name_IDs=['*']; o.notdef_outline=True; o.hinting=False; o.desubroutinize=desub; o.drop_tables+=['GSUB','GPOS','GDEF','vhea','vmtx','VORG','BASE']
    s=subset.Subsetter(o); s.populate(unicodes=chars); s.subset(t); t.flavor=None; return t
missing=set()
for folder,name,fam,ws in ((sys.argv[1],'NotoSerifKR','NTQ Serif KR',(500,700,900)),(sys.argv[2],'IBMPlexSansKR','NTQ Sans KR',(400,500,700))):
    for w in ws:
        fs=sorted(glob.glob(os.path.join(folder,'package/files',f'*-{w}-normal.woff2')),key=lambda p:('-korean-' not in p,'-latin-' not in p,p))
        left=set(want); parts=[]
        for f in fs:
            t=TTFont(f); have=left&set(t.getBestCmap())
            if not have: continue
            p=f'/tmp/_{name}{w}_{len(parts)}.ttf'; sub(t,have).save(p); parts.append(p); left-=have
        m=Merger().merge(parts) if len(parts)>1 else TTFont(parts[0]); rename(m,fam,w); m.flavor='woff2'; out=os.path.join(ROOT,'fonts',f'{name}-{w}.woff2'); os.makedirs(os.path.dirname(out),exist_ok=True); m.save(out)
        missing|=left
        print(name,w,'글자',len(TTFont(out).getBestCmap()),round(os.path.getsize(out)/1024),'KB')
# 두 글꼴에 없는 한자·수학 기호는 Noto CJK에서 그 글자만 가져온다
D=sys.argv[3] if len(sys.argv)>3 else '/usr/share/fonts/opentype/noto'; rng=set()
for src,name,fam,w in (('NotoSerifCJK-Bold.ttc','Serif','NTQ Extra Serif',700),('NotoSansCJK-Regular.ttc','Sans','NTQ Extra Sans',400),('NotoSansCJK-Bold.ttc','Sans','NTQ Extra Sans',700)):
    t=next(f for f in TTCollection(os.path.join(D,src)).fonts if (f['name'].getDebugName(1) or '').endswith('KR')); have=missing&set(t.getBestCmap()); rng|=have
    sub(t,have); rename(t,fam,w); t.flavor='woff2'; out=os.path.join(ROOT,'fonts',f'Extra{name}-{w}.woff2'); t.save(out); print(name,w,'보충',len(have),round(os.path.getsize(out)/1024),'KB','어디에도 없는 글자:',''.join(chr(c) for c in sorted(missing-have) if chr(c) in used))
open(os.path.join(SRC,'app','extra-range.txt'),'w').write(','.join(f'U+{c:X}' for c in sorted(rng)))
