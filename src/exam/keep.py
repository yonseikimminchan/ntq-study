"""기출 작업 자료(bank/)를 잠가 keep/에 두고, 다른 곳에서 되살린다.
  python3 src/exam/keep.py pack              bank/ → keep/*.enc (바뀐 묶음만 다시 만든다)
  python3 src/exam/keep.py restore 여는코드    keep/*.enc → bank/
앱은 keep/을 내려받지 않는다."""
import os,sys,io,glob,gzip,tarfile,hashlib
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from families import FAM
ROOT=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..')); BK=os.path.join(ROOT,'bank'); KP=os.path.join(ROOT,'keep')
key=lambda c:AESGCM(hashlib.pbkdf2_hmac('sha256',c.strip().replace('-','').upper().encode(),b'ntq-study',150000,32))
def tar(fs):
    b=io.BytesIO()
    with tarfile.open(fileobj=b,mode='w') as t:
        for p in sorted(fs):
            i=tarfile.TarInfo(os.path.relpath(p,BK).replace(os.sep,'/')); i.size=os.path.getsize(p); t.addfile(i,open(p,'rb'))
    return b.getvalue()
def pack():
    code=open(os.path.join(BK,'code.txt')).read(); g=key(code); os.makedirs(KP,exist_ok=True); G={}
    for f,F in FAM.items(): G[f]=glob.glob(os.path.join(BK,'raw',F['file']+'2*.json'))+glob.glob(os.path.join(BK,'raw','img',F['file']+'2*'))+glob.glob(os.path.join(BK,'exp',f+'.json'))+glob.glob(os.path.join(BK,'exp','src',f+'-*'))
    G['common']=[p for p in(os.path.join(BK,x) for x in('state.json','fix.json','answers.json')) if os.path.exists(p)]
    for n,fs in G.items():
        if not fs: continue
        z=gzip.compress(tar(fs),9,mtime=0); nonce=hashlib.sha256(code.encode()+n.encode()+z).digest()[:12]; b=nonce+g.encrypt(nonce,z,n.encode()); p=os.path.join(KP,n+'.enc')
        same=os.path.exists(p) and open(p,'rb').read()==b
        if not same: open(p,'wb').write(b)
        print(n,len(fs),'파일',len(b)//1024,'KB','그대로' if same else '새로')
def restore(code):
    g=key(code); os.makedirs(BK,exist_ok=True)
    for p in sorted(glob.glob(os.path.join(KP,'*.enc'))):
        n=os.path.basename(p)[:-4]; b=open(p,'rb').read(); z=gzip.decompress(g.decrypt(b[:12],b[12:],n.encode()))
        with tarfile.open(fileobj=io.BytesIO(z)) as t: t.extractall(BK,filter='data'); print(n,len(t.getnames()),'파일')
    open(os.path.join(BK,'code.txt'),'w').write(code.strip().upper())
if __name__=='__main__':
    if sys.argv[1:2]==['pack']: pack()
    elif sys.argv[1:2]==['restore'] and len(sys.argv)==3: restore(sys.argv[2])
    else: print(__doc__)
