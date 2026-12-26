let u=null,cb=()=>{};const E=c=>Object.assign(Error(c),{code:c});
const call=async(op,a)=>{const r=await fetch('/__db/'+op,{method:'POST',body:JSON.stringify(a)});const j=await r.json();if(j.err)throw E(j.err);return j.v;};
const set=x=>{u=x;x?localStorage.setItem('mock-u',JSON.stringify(x)):localStorage.removeItem('mock-u');cb(x);};
export function start(){u=JSON.parse(localStorage.getItem('mock-u')||'null');setTimeout(()=>cb(u),20);return{onUser:f=>{cb=f},ready:async()=>!!u,uid:()=>u&&u.uid,
signUp:async(e,p)=>set(await call('up',[e,p])),signIn:async(e,p)=>set(await call('in',[e,p])),signOut:async()=>set(null),reset:async()=>{},changePw:async(a,b)=>call('pw',[u.email,a,b]),remove:async p=>{await call('rm',[u.email,p]);set(null)},
pull:async(uid,cur)=>call('pull',[uid,cur]),push:async(uid,id,m)=>{const R=await call('get',[uid,id]),M=m(R||{});await call('put',[uid,id,M]);return M;}}}
