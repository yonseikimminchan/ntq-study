/* ========== 1. 저장소: 계정 저장소 → 이 브라우저 → 메모리 순 ========== */
const St = {docs:{}, mode:'mem', col:null, q:{}, t:{}, dirty:new Set()};
St.lsGet = () => { try { const d = JSON.parse(localStorage.getItem('ntq-store') || '{}'); JSON.parse(localStorage.getItem('ntq-dirty') || '[]').forEach(x => St.dirty.add(x)); localStorage.setItem('ntq-ok', '1'); St.mode = 'local'; return d; } catch(e){ return {}; } };
St.lsPut = () => { try { localStorage.setItem('ntq-store', JSON.stringify(St.docs)); localStorage.setItem('ntq-dirty', JSON.stringify([...St.dirty])); } catch(e){ if (St.mode === 'local') setSync('로컬 저장 공간 부족', true); } };
St.get = (id, d) => St.docs[id] ?? d;
St.push = id => { clearTimeout(St.t[id]); St.t[id] = setTimeout(() => { const body = St.docs[id]; St.q[id] = (St.q[id] || Promise.resolve()).then(() => body === undefined ? St.col.doc(id).delete() : St.col.doc(id).set(clone(body))).then(() => { if (St.docs[id] === body || body === undefined){ St.dirty.delete(id); St.lsPut(); } }).catch(e => setSync(e && e.code === 'quota_exceeded' ? '저장 공간이 가득 찼습니다' : '저장 재시도 대기', true)); }, 600); };
St.put = (id, obj) => { if (obj === undefined) delete St.docs[id]; else St.docs[id] = obj; St.dirty.add(id); St.lsPut(); if (St.mode === 'db') St.push(id); };
St.del = id => St.put(id, undefined);
const lp = { get(k, d){ try { return JSON.parse(localStorage.getItem('ntq-' + k)) ?? d; } catch(e){ return d; } }, set(k, v){ try { v === null ? localStorage.removeItem('ntq-' + k) : localStorage.setItem('ntq-' + k, JSON.stringify(v)); } catch(e){} } };
function setSync(t, bad){ const el = $('sync'); el.textContent = t; el.style.color = bad ? '#ffb4a8' : ''; }
/* 같은 기록이 양쪽에 있으면 합친다: 진도는 더 많이 한 쪽, 이력은 합집합, 나머지는 이 기기에서 고친 쪽 */
function mergeDoc(k, a, b){
  if (!a || !b) return b || a;
  if (k === 'prog'){ const r = {...a.r}; Object.entries(b.r || {}).forEach(([x, n]) => r[x] = Math.max(n, r[x] || 0)); return {r, f:{...a.f, ...b.f}, last:b.last || a.last}; }
  if (/^(ox|q)-/.test(k)){ const o = {...a}; Object.entries(b).forEach(([x, h]) => { const p = o[x]; if (!p || h[0] + h[1] >= p[0] + p[1]) o[x] = h; }); return o; }
  if (k === 'hist'){ const seen = new Set(), l = [...(a.l || []), ...(b.l || [])].filter(h => { const t = h.id + h.date + h.avg; return !seen.has(t) && seen.add(t); }); return {l:l.slice(-80)}; }
  if (k === 'dates' || k === 'card') return {...a, ...b};
  return b;
}
let pulledAt = 0;
async function pull(first){
  const snap = await St.col.get(); pulledAt = Date.now();
  const remote = {}; snap.docs.forEach(d => { remote[d.id] = clone(d.data()); });
  const cached = snap.metadata && snap.metadata.fromCache, local = St.docs, push = new Set(St.dirty);
  if (first && snap.empty && !cached) Object.keys(local).forEach(k => push.add(k));
  const merged = cached ? {...local, ...remote} : {...remote};
  push.forEach(k => { if (local[k] === undefined) delete merged[k]; else merged[k] = mergeDoc(k, remote[k], local[k]); });
  const same = JSON.stringify(Object.entries(merged).sort()) === JSON.stringify(Object.entries(local).sort());
  St.docs = merged; St.mode = 'db'; St.lsPut(); push.forEach(k => { St.dirty.add(k); St.push(k); });
  if (same) return; rebuild();
  if (!/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) render();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && St.mode === 'db' && Date.now() - pulledAt > 3e4) pull().catch(() => {}); });
async function connect(){
  const fallback = () => { St.ready = true; setSync(St.mode === 'local' ? '로컬 저장' : '임시 메모리'); };
  if (!window.claude || !claude.use) return fallback();
  setSync('저장소 연결 중…');
  claude.use('downloads').then(d => { DL = d; }).catch(() => {});
  try {
    const slow = setTimeout(fallback, 10000);
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    const uid = user ? await user.id() : null;
    if (!db || !uid){ clearTimeout(slow); return fallback(); }
    St.col = db.collection('data/users/' + uid); await pull(true); clearTimeout(slow);
    St.ready = true; setSync('저장소 연결됨'); if (st.view === 'study' && document.activeElement === document.body) study();
  } catch(e){ fallback(); }
}

