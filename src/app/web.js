/* ========== 웹앱 전용: 오프라인 저장, 자동 업데이트, 설치, 계정 화면 ========== */
const HOME = new URL('./', location.href.split('#')[0]).href;
const MIME = {json:'application/json', html:'text/html; charset=utf-8', js:'text/javascript', woff2:'font/woff2', png:'image/png', webmanifest:'application/manifest+json'};
const APP = {ok:'serviceWorker' in navigator && 'caches' in window && !!(window.crypto && crypto.subtle), act:null, next:null, busy:false, pc:0, err:'', at:0, okAt:0, x:null};
const inst = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let askInst = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); askInst = e; bar(); meDraw(); });
addEventListener('appinstalled', () => { askInst = null; bar(); });
const mCache = () => caches.open('ntq-meta'), fCache = () => caches.open('ntq-files');
const readM = async n => { const r = await (await mCache()).match(HOME + n); return r ? r.json() : null; };
const writeM = async (n, j) => (await mCache()).put(HOME + n, new Response(JSON.stringify(j)));
const hex = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].slice(0, 8).map(x => x.toString(16).padStart(2, '0')).join('');
const openX = () => !!(St.docs.ui || {}).xk;                  // 잠긴 기출은 여는 코드를 넣은 기기만 미리 받는다
const sizeOf = m => Object.entries(m.f).reduce((a, [p, x]) => a + (openX() || !/\.enc$/.test(p) ? x[1] : 0), 0);
const verT = m => 'V' + (m ? m.ver || '' : OFF.meta.bankVersion);
const mb = n => (n / 1048576).toFixed(1) + 'MB';
/* 기출 묶음이 이 기기에 모두 저장됐는지: null 코드 없음, 0~1 저장된 비율 */
async function checkX(){ const m = APP.next || APP.act; if (!m || !openX()){ APP.x = null; return; } const have = new Set((await (await fCache()).keys()).map(q => q.url)), L = Object.entries(m.f).filter(([p]) => /\.enc$/.test(p)); APP.x = L.length ? L.filter(([p, x]) => have.has(HOME + p + '?h=' + x[0])).length / L.length : null; }
/* 지금 화면에 떠 있는 판(NTQ_CONF.v)을 오프라인에서 쓸 판으로 정한다 */
async function useNow(m){ if (!APP.act || APP.act.v !== m.v){ await writeM('__active', m); APP.act = m; navigator.serviceWorker.controller?.postMessage('fresh'); } if (APP.next){ await (await mCache()).delete(HOME + '__next'); APP.next = null; } }
async function appInit(){
  try { if (sessionStorage.getItem('ntq-res')){ sessionStorage.removeItem('ntq-res'); resumeRun(); } } catch(e){} // 시험을 풀다가 새 판을 적용했으면 바로 이어서 연다
  if (!APP.ok) return;
  navigator.serviceWorker.register('sw.js', {updateViaCache:'none'}).catch(async () => { if (!(await navigator.serviceWorker.getRegistration().catch(() => null))){ APP.ok = false; paintApp(); } });
  APP.act = await readM('__active').catch(() => null); APP.next = await readM('__next').catch(() => null);
  if (APP.next && APP.next.v === NTQ_CONF.v) await useNow(APP.next); await checkX().catch(() => {}); bar(); paintApp();
  const save = navigator.connection && navigator.connection.saveData;
  if (APP.act || inst() || !save) setTimeout(() => getApp(), 1500);
  addEventListener('online', () => getApp());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - APP.at > 6e5) getApp(); });
  setInterval(() => { if (document.visibilityState === 'visible') getApp(); }, 18e5);
}
/* 서버의 files.json과 비교해 바뀐 파일만 받는다. 모두 받아 확인한 뒤에야 새 판으로 바꿀 준비를 끝낸다 */
async function getApp(say){
  if (!APP.ok || APP.busy) return; if (!navigator.onLine){ if (say) toast('인터넷에 연결한 뒤 다시 눌러 주세요.'); return; }
  APP.busy = true; APP.err = ''; APP.pc = 0; APP.at = Date.now(); paintApp();
  try {
    const r = await fetch('files.json?t=' + Date.now(), {cache:'no-store'}); if (!r.ok) throw Error(r.status);
    const m = await r.json(), c = await fCache(), have = new Set((await c.keys()).map(q => q.url)), url = (p, x) => HOME + p + '?h=' + x[0];
    const want = Object.entries(m.f).filter(([p, x]) => !have.has(url(p, x)) && (openX() || !/\.enc$/.test(p))), all = want.reduce((a, [, x]) => a + x[1], 0); let got = 0, i = 0;
    const one = async () => { while (i < want.length){ const [p, x] = want[i++], q = await fetch(url(p, x), {cache:'no-cache'}); if (!q.ok) throw Error(p + ' ' + q.status); const b = await q.arrayBuffer(); if (await hex(b) !== x[0]) throw Error('spread'); await c.put(url(p, x), new Response(b, {headers:{'Content-Type':MIME[p.split('.').pop()] || 'application/octet-stream'}})); got += x[1]; APP.pc = Math.floor(got / all * 100); paintApp(); } };
    await Promise.all(Array.from({length:6}, one));
    if (NTQ_CONF.v === m.v) await useNow(m); else if (!APP.next || APP.next.v !== m.v){ await writeM('__next', m); APP.next = m; }
    const keep = new Set([APP.act, APP.next].filter(Boolean).flatMap(q => Object.entries(q.f).map(([p, x]) => url(p, x)))); for (const q of await c.keys()) if (!keep.has(q.url)) await c.delete(q);
    navigator.storage?.persist?.().catch(() => {}); APP.okAt = Date.now(); await checkX();
    if (say) toast(APP.next ? `새 버전(${verT(APP.next)})을 받았습니다. ‘지금 적용’을 누르세요.` : `최신 버전입니다 (${verT()}).`);
  } catch(e){ console.warn(e); APP.err = e.message === 'spread' ? '새 자료가 아직 퍼지는 중입니다. 몇 분 뒤 다시 받습니다.' : '내려받기가 끊겼습니다. 다음에 이어서 받습니다.'; if (say) toast(APP.err); clearTimeout(APP.rt); APP.rt = setTimeout(() => getApp(), 18e4); }
  APP.busy = false; paintApp(); bar();
}

/* 위쪽 알림 줄 */
function bar(){
  const e = $('appbar'); if (!e) return; const g = St.uid && !St.relog ? guestN() : 0;
  const v = APP.next ? [`새 버전(${verT(APP.next)})이 준비됐습니다. ${APP.next.note || ''}`, 'appgo', '지금 적용'] : St.relog ? ['로그인이 풀렸습니다. 기록은 이 기기에 남아 있습니다.', 'gome', '다시 로그인'] : g ? [`로그인 전에 쌓은 기록 ${g}개가 이 기기에 있습니다.`, 'guest', '내 계정에 합치기'] : !inst() && !lsJ('ntq-noi', 0) ? ['홈 화면에 추가하면 앱처럼 열리고 인터넷 없이도 볼 수 있습니다.', 'gome', '방법 보기'] : null;
  e.hidden = !v; e.innerHTML = v ? `<div class="wrap"><p>${esc(v[0])}</p><button class="btn gold" data-a="${v[1]}">${v[2]}</button><button class="btn" data-a="barx">닫기</button></div>` : '';
}

/* 계정·앱 화면 */
const FERR = {'auth/invalid-credential':'이메일이나 비밀번호가 맞지 않습니다.', 'auth/wrong-password':'비밀번호가 맞지 않습니다.', 'auth/user-not-found':'가입하지 않은 이메일입니다.', 'auth/email-already-in-use':'이미 가입한 이메일입니다. 로그인해 주세요.', 'auth/weak-password':'비밀번호를 8자 이상으로 정해 주세요.', 'auth/invalid-email':'이메일 주소를 확인해 주세요.', 'auth/too-many-requests':'여러 번 틀려 잠시 막혔습니다. 몇 분 뒤 다시 해 주세요.', 'auth/network-request-failed':'인터넷 연결을 확인해 주세요.', 'auth/admin-restricted-operation':'지금은 새로 가입할 수 없습니다.', 'auth/operation-not-allowed':'이메일 로그인이 아직 켜져 있지 않습니다.', 'auth/password-does-not-meet-requirements':'비밀번호가 정해진 조건에 맞지 않습니다.'};
const ferr = e => { console.warn(e); return FERR[e && e.code] || (navigator.onLine ? '처리하지 못했습니다. 잠시 뒤 다시 해 주세요.' : '인터넷에 연결한 뒤 다시 해 주세요.'); };
const pwF = (id, l, ac, n = 6) => `<label>${l}<input id="${id}" type="password" autocomplete="${ac}" minlength="${n}" required></label>`;
const appH = () => { const m = APP.act; if (!APP.ok) return '<p>이 브라우저에서는 오프라인 저장을 쓸 수 없습니다. Safari나 Chrome에서 열어 주세요.</p>';
  return `<p><b>${APP.busy && !m ? `내려받는 중 ${APP.pc}%` : APP.next ? `새 버전(${verT(APP.next)})이 준비됐습니다` : m ? `${verT()} 최신 버전이 저장되어 있습니다` : '아직 내려받지 않았습니다'}</b></p>${APP.busy && APP.pc && APP.pc < 100 ? `<div class="bar"><i style="width:${APP.pc}%"></i></div>` : ''}
  <p class="mut" style="margin:.4em 0 0">${m ? `지금 판: ${esc(m.b)} (${mb(sizeOf(m))}). 인터넷 없이도 열립니다.` : '잠시 기다리면 자동으로 저장됩니다.'}${APP.next ? `<br>새 판: ${esc(APP.next.b)} ${esc(APP.next.note || '')}` : ''}</p><p style="margin:.6em 0 0">${GX.index && !(GX.index.sets || []).length ? '' : APP.x == null ? '<b>기출이 잠겨 있습니다.</b> 여는 코드를 넣으면 기출까지 저장합니다.' : APP.x < 1 ? '<b>기출을 받는 중입니다.</b> 이 화면을 잠시 열어 두세요.' : '<b>기출까지 모두 저장되어 있습니다.</b>'}</p>${APP.err ? `<p class="mut">${esc(APP.err)}</p>` : ''}
  <div class="row" style="margin-top:14px">${APP.next ? '<button class="btn gold" data-a="appgo">지금 적용</button>' : ''}<button class="btn" data-a="appchk" ${APP.busy ? 'disabled' : ''}>업데이트 확인</button>${APP.x == null ? '<button class="btn" data-a="xkgo">기출 코드 넣기</button>' : ''}</div>`; };
const paintApp = () => { const e = $('appst'); if (e) e.innerHTML = appH(); if ($('verbar')) bump(); };
const instH = () => inst() ? '<p><b>설치되어 있습니다.</b> 홈 화면의 아이콘으로 열면 됩니다.</p>' : askInst ? '<p>설치하면 주소창 없이 전체 화면으로 열립니다.</p><button class="btn pri" data-a="insgo">앱 설치</button>' : isIOS ? '<ol class="stp"><li>브라우저의 <b>공유 버튼</b>(네모에서 화살표가 올라가는 모양)을 누릅니다.</li><li>목록을 내려 <b>홈 화면에 추가</b>를 누르고 <b>추가</b>를 누릅니다.</li><li>홈 화면의 아이콘으로 다시 열어 로그인합니다.</li></ol><p class="mut">아이폰은 브라우저와 홈 화면 앱의 저장 공간이 다릅니다. 로그인은 홈 화면 앱에서 하세요.</p>' : '<ol class="stp"><li>브라우저 메뉴(⋮)를 엽니다.</li><li><b>앱 설치</b> 또는 <b>홈 화면에 추가</b>를 누릅니다.</li></ol>';
function acctH(){
  if (!FBC) return '<p><b>계정 기능을 준비하고 있습니다.</b></p><p class="mut">지금은 기록이 이 기기에만 저장됩니다. 계정이 열리면 그대로 옮길 수 있습니다.</p>';
  if (St.uid && !St.relog) return `<p><b>${esc(St.email)}</b></p><p class="mut" id="mesync"></p><div class="row"><button class="btn pri" data-a="syncgo">지금 저장</button><button class="btn" data-a="outgo">로그아웃</button></div>
  <details class="more"><summary>비밀번호 바꾸기</summary><form id="pwform" class="gform">${pwF('pw0', '지금 비밀번호', 'current-password')}${pwF('pw1', '새 비밀번호 (8자 이상)', 'new-password', 8)}<button class="btn" type="submit">바꾸기</button></form></details>
  <details class="more"><summary>계정 지우기</summary><form id="delform" class="gform"><p>계정과 저장된 학습 기록을 모두 지웁니다. 되돌릴 수 없습니다.</p>${pwF('pwd', '비밀번호', 'current-password')}<button class="btn" type="submit">계정과 기록 지우기</button></form></details>`;
  const up = st.am === 'up' && !St.relog;
  return `${St.relog ? '<p>다시 로그인하면 이 기기의 기록이 이어서 저장됩니다.</p>' : `<div class="segb" role="group" aria-label="계정">${[['in', '로그인'], ['up', '새 계정 만들기']].map(([k, n]) => `<button data-a="amode" data-k="${k}" aria-pressed="${(up ? 'up' : 'in') === k}">${n}</button>`).join('')}</div>`}
  <form id="acform" class="gform" style="margin-top:14px"><label>이메일<input id="acem" type="email" autocomplete="username" required value="${esc(St.email)}"></label>${pwF('acpw', up ? '비밀번호 (8자 이상)' : '비밀번호', up ? 'new-password' : 'current-password', up ? 8 : 6)}
  ${up ? '<label class="ck1"><input type="checkbox" required><span>만 14세 이상입니다.</span></label><label class="ck1"><input type="checkbox" required><span>개인정보 안내를 읽었고, 개인정보 수집·이용과 국외 이전에 동의합니다.</span></label><p style="margin:0"><button type="button" class="btn" data-a="pvgo">개인정보 안내 보기</button></p>' : ''}<p class="ermsg" id="acmsg" role="alert"></p>
  <div class="row"><button class="btn pri" type="submit">${up ? '계정 만들기' : '로그인'}</button>${up ? '' : '<button type="button" class="btn" data-a="pwreset">비밀번호를 잊었습니다</button>'}${St.relog ? '<button type="button" class="btn" data-a="outgo">이 계정 쓰지 않기</button>' : ''}</div></form>
  ${St.relog ? '' : '<p class="mut" style="font-size:14px">가입하지 않아도 모든 자료를 볼 수 있습니다. 그때는 기록이 이 기기에만 남습니다.</p>'}`;
}
function me(){
  const C = NTQ_CONF.contact, el = $('meroot'); if (!el) return;
  el.innerHTML = `<h2 class="text-2xl">계정·앱</h2><p class="mut mb-4">로그인하면 어느 기기에서든 이어서 공부할 수 있습니다</p>
  <div class="grid gap-4 md:grid-cols-2 items-start"><div class="panel"><h3 class="ph">계정</h3>${acctH()}</div><div class="panel"><h3 class="ph">업데이트와 오프라인</h3><div id="appst">${appH()}</div></div>
  <div class="panel"><h3 class="ph">앱 설치</h3>${instH()}</div>
  <div class="panel"><h3 class="ph">Claude 아티팩트의 기록 가져오기</h3><p class="mut">아티팩트의 문제은행 허브 → 백업과 기록에서 <b>전체 백업 복사</b>를 누른 뒤 여기에 붙여 넣으세요. 지금 기록과 합쳐집니다.</p><textarea class="fld" id="recin" rows="4" aria-label="학습 기록 붙여넣기" placeholder='{"ntqBackup": … }'></textarea><div class="row" style="margin-top:10px"><button class="btn pri" data-a="recget">기록 합치기</button></div></div></div>
  <details class="more pv" id="pv"><summary>개인정보 안내</summary><p>시행일 ${esc(C.since)}</p>
  <h4>무엇을 왜 저장하나요</h4><ul><li>이메일, 비밀번호: 로그인과 비밀번호 재설정</li><li>문제 풀이 결과, 회독·즐겨찾기 표시, 메모, 시험일, 직접 넣은 문제: 기기 사이에서 기록 이어 쓰기</li><li>접속 IP와 브라우저 정보: Google이 로그인 보안을 위해 자동으로 기록</li></ul>
  <h4>언제까지 보관하나요</h4><p>계정을 지울 때까지 보관합니다. ‘계정 지우기’를 누르면 바로 지워지고, Google의 백업에서는 180일 안에 지워집니다. 접속 IP 기록은 몇 주 동안 남습니다.</p>
  <h4>누가 처리하나요</h4><p>저장과 로그인은 Google의 Firebase에 맡깁니다. 로그인 정보는 가입하고 로그인할 때 인터넷으로 <b>미국</b>에 있는 Google 서버에 보내져 위 기간 동안 보관됩니다. 그 밖의 곳에는 주지 않습니다. 비밀번호는 암호화된 형태로만 저장되어 운영자도 알 수 없고, 메모와 학습 기록은 다른 이용자가 볼 수 없습니다.</p>
  <h4>동의하지 않으면</h4><p>동의하지 않아도 됩니다. 가입하지 않고 이 기기에서만 쓸 수 있습니다.</p>
  <h4>내 권리</h4><p>문제은행 허브의 ‘백업과 기록’에서 기록을 받아 보고, 앱에서 고치거나 지울 수 있습니다. 만 14세 미만은 가입할 수 없습니다. 메모에는 주민등록번호 같은 민감한 정보를 적지 마세요.</p>
  <h4>운영자와 문의</h4><p>${esc(C.name)}, <a href="mailto:${esc(C.email)}">${esc(C.email)}</a></p></details>`;
  sync();
}
const A = {
  xkgo: () => goPast(),
  gome: () => { location.hash = 'me'; }, guest: () => takeGuest(), appgo: () => { flush(); try { if (st.run) sessionStorage.setItem('ntq-res', '1'); } catch(e){} location.reload(); }, appchk: () => getApp(true), barx: () => { $('appbar').hidden = true; if (!APP.next && !St.relog) lsS('ntq-noi', 1); },
  insgo: async () => { if (!askInst) return; askInst.prompt(); await askInst.userChoice; askInst = null; meDraw(); }, pvgo: () => { const e = $('pv'); e.open = true; e.scrollIntoView({block:'start'}); },
  amode: (b, d) => { const em = $('acem').value; st.am = d.k; me(); $('acem').value = em; }, syncgo: () => syncNow(true),
  pwreset: async () => { const e = $('acem').value.trim(), m = $('acmsg'); if (!e) return void (m.textContent = '이메일을 먼저 적어 주세요.'); try { await fbLoad(); await fb.reset(e); m.textContent = '가입한 이메일이면 비밀번호를 바꾸는 메일이 갑니다. 스팸함도 확인해 주세요.'; } catch(x){ m.textContent = ferr(x); } },
  outgo: async b => { if (!St.relog) await syncNow(); if (Object.keys(St.dirty).length && !sure(b, '저장 안 된 기록이 있습니다. 그래도 로그아웃')) return; leave(); try { if (fb) await fb.signOut(); } catch(e){} },
  recget: () => { let d; try { d = JSON.parse($('recin').value.trim()).ntqBackup; } catch(e){} if (!d || typeof d !== 'object') return toast('기록 내용이 맞지 않습니다. 처음부터 끝까지 복사했는지 확인해 주세요.'); const n = joinAll(d); afterLoad(); syncNow(); toast(`기록 ${n}개를 합쳤습니다.`); }
};
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-a]'); if (b && A[b.dataset.a]) A[b.dataset.a](b, b.dataset); });
/* 첫 화면의 버전 줄 */
const verS = () => ({t:APP.next ? `새 버전(${verT(APP.next)})이 준비됐습니다` : APP.busy ? (APP.pc && APP.pc < 100 ? `내려받는 중 ${APP.pc}%` : '새 버전을 확인하는 중') : !navigator.onLine ? '오프라인으로 보는 중' : APP.err ? '새 버전을 확인하지 못했습니다' : APP.okAt ? `최신 버전입니다 · ${nowS(new Date(APP.okAt))} 확인` : '새 버전을 확인하는 중',
  next:!!APP.next, busy:APP.busy, x:APP.x, ok:APP.ok, saved:!!APP.act});
const WEB = {me, bar, fetchAll:() => getApp(), ver:verS, check:() => getApp(true), apply:() => A.appgo()};
function leave(){ const u = St.uid; St.uid = null; St.relog = false; clearTimeout(svT); svT = 0; clearTimeout(pT); if (u) lsS(skey(u), null); dropRun(); St.load(null); afterLoad(); bar(); meDraw(); }
document.addEventListener('submit', async ev => {
  const f = ev.target; if (!/^(acform|pwform|delform)$/.test(f.id)) return; ev.preventDefault(); const b = f.querySelector('[type=submit]'); b.disabled = true;
  try {
    if (f.id === 'acform'){
      const e = $('acem').value.trim(), p = $('acpw').value, up = st.am === 'up' && !St.relog; $('acmsg').textContent = '';
      if (St.relog && e.toLowerCase() !== St.email.toLowerCase()){ $('acmsg').textContent = '다른 계정으로 들어가려면 먼저 ‘이 계정 쓰지 않기’를 눌러 주세요.'; return; }
      await fbLoad(); await (up ? fb.signUp(e, p) : fb.signIn(e, p)); lsS('ntq-had', 1); st.am = 'in'; if (up) setTimeout(() => { if (St.uid && guestN()) takeGuest(); bar(); }, 400); toast(up ? '계정을 만들었습니다.' : '로그인했습니다.');
    }
    if (f.id === 'pwform'){ await fbLoad(); await fb.changePw($('pw0').value, $('pw1').value); f.reset(); toast('비밀번호를 바꿨습니다.'); }
    if (f.id === 'delform'){ if (!sure(b, '정말 모두 지우기')) return; await fbLoad(); St.busy = true; await fb.remove($('pwd').value); St.busy = false; leave(); toast('계정과 기록을 지웠습니다.'); }
  } catch(e){ St.busy = false; const m = f.id === 'acform' && $('acmsg'); m ? m.textContent = ferr(e) : toast(ferr(e)); }
  finally { b.disabled = false; }
});
addEventListener('unhandledrejection', () => { if (!navigator.onLine) toast('인터넷에 연결한 뒤 다시 해 주세요.'); });

