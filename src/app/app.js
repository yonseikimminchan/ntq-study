{
/* ========== 0. 공통 도구 ========== */
const $ = id => document.getElementById(id);
const app = $('app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* 표기 규칙: **굵게** {{공식·빈칸}} ^{위첨자} _{아래첨자} `코드` ```코드블록``` — 모두 이스케이프한 뒤에 변환한다 */
function rich(s, mask){
  const keep = []; const hold = h => `\u0001${keep.push(h) - 1}\u0002`;
  let t = String(s ?? '').replace(/```([\s\S]*?)```/g, (_, c) => hold(`<pre class="code">${esc(c.trim())}</pre>`)).replace(/`([^`\n]+)`/g, (_, c) => hold(`<code>${esc(c)}</code>`));
  t = esc(t).replace(/\u0003/g, '<mark>').replace(/\u0004/g, '</mark>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/\{\{(.+?)\}\}/g, mask ? '<button type="button" class="cz" data-a="cz" aria-label="가린 내용 보기"><span>$1</span></button>' : '<span class="fm">$1</span>')
    .replace(/\^\{(.+?)\}/g, '<sup>$1</sup>').replace(/_\{(.+?)\}/g, '<sub>$1</sub>').replace(/\b([IVRCT])_([A-Z]{1,2}|o|in)\b/g, '$1<sub>$2</sub>')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺ⁿ]+/g, m => `<sup>${[...m].map(c => '0123456789-+n'['⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺ⁿ'.indexOf(c)]).join('')}</sup>`).replace(/[₀₁₂₃₄₅₆₇₈₉]+/g, m => `<sub>${[...m].map(c => '₀₁₂₃₄₅₆₇₈₉'.indexOf(c)).join('')}</sub>`)
    .replace(/\n/g, '<br>');
  return t.replace(/\u0001(\d+)\u0002/g, (_, i) => keep[i]).replace(/(<\/pre>)<br>|<br>(?=<pre)/g, '$1');
}
const plain = s => String(s ?? '').replace(/```/g, '').replace(/\{\{|\}\}|\*\*/g, '').replace(/[\^_]\{(.+?)\}/g, '$1');
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const NUM = ['①','②','③','④','⑤'];
const sid = s => String(s).replace(/[^A-Za-z0-9_.~:@+-]/g, '_');
const clone = o => JSON.parse(JSON.stringify(o));
const shuffle = a => { for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const day0 = (d = new Date()) => { const x = new Date(d); x.setHours(0,0,0,0); return x; };
const pd = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
const dleft = s => Math.round((pd(s) - day0()) / 864e5);
const dtxt = n => n > 0 ? `D-${n}` : n === 0 ? 'D-DAY' : `D+${-n}`;
const md = s => { const d = pd(s); return `${d.getMonth() + 1}.${d.getDate()}.`; };
const fmt = s => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' : '') + String(m).padStart(2, '0') + ':' + String(x).padStart(2, '0'); };
const nowS = (t = new Date()) => `${t.getMonth() + 1}/${t.getDate()} ${String(t.getHours()).padStart(2,'0')}:${String(t.getMinutes()).padStart(2,'0')}`;
const dayNo = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
let toastT = 0;
function toast(t){ const p = $('toast'); p.textContent = t; p.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => p.hidden = true, 3200); }
function ask(t, p, yes = '확인', no = '취소'){ return new Promise(r => { const d = $('dlg'); $('dlgt').textContent = t; $('dlgp').textContent = p; $('dlgy').textContent = yes; $('dlgn').textContent = no; const end = v => { d.onclose = null; if (d.open) d.close(); r(v); }; $('dlgy').onclick = () => end(true); $('dlgn').onclick = () => end(false); d.onclose = () => end(false); d.showModal(); }); }
async function copy(text, b){ const was = b.textContent; try { await navigator.clipboard.writeText(text); b.textContent = '복사했습니다'; } catch(e){ const ta = document.createElement('textarea'); ta.className = 'fld'; ta.rows = 8; ta.value = text; ta.readOnly = true; b.closest('.panel,.acts,.row')?.after(ta); ta.select(); b.textContent = '아래 글을 직접 복사하세요'; } setTimeout(() => b.textContent = was, 2600); }
let DL = null;
async function saveFile(name, text, b){
  if (DL){ try { await DL.save({filename: name, data: text}); toast('파일을 저장했습니다.'); } catch(e){ if (e && e.code !== 'declined') toast('이 화면에서는 저장할 수 없습니다. ‘복사’를 이용하세요.'); } return; }
  if (window.claude && window.claude.use) return copy(text, b);
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type:'application/json'})); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/*#STORE#*/
/* ========== 2. 데이터 ========== */
let OFF = {};
try { OFF = typeof NTQ_DATA === 'object' ? NTQ_DATA : JSON.parse($('off-data').textContent); } catch(e){}
const CERTS = OFF.certs || [], CB = {}; CERTS.forEach(c => CB[c.id] = c);
const CL = {elec:'전기·전자·반도체·임베디드', it:'IT·보안·웹·정보기기', safe:'안전·위험물·건축·3D제조'};
const clv = id => `--cl:var(--cl-${(CB[id] || {}).cluster || 'elec'})`;
let B, Q, SETS, OXL, OXM, IMPORTS;
function rebuild(){
  IMPORTS = Object.keys(St.docs).filter(k => /^bank-[^~]+$/.test(k)).map(k => { const m = St.docs[k]; let s = ''; for (let i = 0; i < m.n; i++) s += (St.docs[`${k}~${i}`] || {}).s || ''; try { return {key:k, ...m, data:JSON.parse(s)}; } catch(e){ return {key:k, ...m, data:null}; } });
  B = {exams:[...(OFF['data/exams.json'] || [])], gichul:[...(OFF['data/gichul.json'] || [])], guides:[...(OFF.guides || [])], ox:[...(OFF.oxExtras || [])], cards:[...(OFF.cards || [])], cmps:[...(OFF.compareTables || [])]};
  IMPORTS.forEach(m => { if (!m.data) return; const d = m.data; B.exams.push(...d.exams); B.gichul.push(...d.gichul); B.guides.push(...d.guides); B.ox.push(...d.oxExtras); B.cards.push(...d.cards); B.cmps.push(...d.compareTables); });
  Q = {}; SETS = {}; OXL = []; OXM = {};
  const add = (set, kind) => { SETS[set.id] = {...set, kind}; set.subjects.forEach(s => s.qs.forEach(q => {
    Q[q.id] = q; q._k = kind; q._set = set.id;
    q.o.forEach((o, i) => { const sent = /다\.?$/.test(o.trim()) && o.length > 11 && q.ej && /^[OX]$/.test(q.ej[i] || ''); OXL.push({id:`${q.id}~${i}`, cert:q.cert, subject:q.subject, ref:(q.refs || [])[0] || '', tp:q.tp, kind:sent ? 's' : 'v', stem:q.q, st:o, a:sent ? q.ej[i] === 'O' : okA(q, i), e:q.e[i], tok:sent ? null : [], trap:q.trapTag, qid:q.id, src:'q'}); }); })); };
  B.exams.forEach(s => add(s, 'exam')); B.gichul.forEach(s => add(s, 'gichul'));
  B.ox.forEach(o => OXL.push({id:o.id, cert:o.cert, subject:o.subject, ref:o.ref, tp:o.ref, kind:'s', stem:'', st:o.statement, a:o.answer === true || o.answer === 'O', e:o.explanation, tok:o.highlightTokens || [], trap:o.trapType, src:'x'}));
  OXL.forEach(x => OXM[x.id] = x);
}
const okA = (q, i) => i !== undefined && (q.aa && q.aa.length ? q.aa.includes(i) : i === q.a);
const TRAP = /(옳지 않은|않는|않은|아닌|반드시|항상|모든|모두|전혀|만으로|최소|최대|이상|이하|미만|초과|없다|높|낮|크|작)/;
const markTok = (s, tok) => { let t = String(s); if (tok && tok.length) tok.forEach(k => { if (k) t = t.replace(k, m => `\u0003${m}\u0004`); }); else if (tok === null || tok === undefined) t = t.replace(TRAP, m => `\u0003${m}\u0004`); return t; };

/* 진도 기록 */
const prog = () => St.get('prog', {r:{}, f:{}, last:null});
const rec = (kind, c) => St.get(`${kind}-${c}`, {});            // kind: ox | q → {id:[맞힘,틀림,최근,상자,다음복습일]}
const STEP = [0, 1, 3, 7, 14, 30];
function mark(kind, cert, id, ok){ const key = `${kind}-${cert}`, d = clone(St.get(key, {})), h = d[id] || [0, 0, 0, 0, 0]; const box = ok ? Math.min(5, (h[3] || 0) + 1) : 0; d[id] = [h[0] + (ok ? 1 : 0), h[1] + (ok ? 0 : 1), ok ? 1 : 0, box, dayNo() + STEP[box]]; St.put(key, d); }
const oxRec = x => rec('ox', x.cert)[x.id];
const qRec = q => rec('q', q.cert)[q.id];
const due = h => h && (h[4] || 0) <= dayNo();
const examDay = c => St.get('dates', {})[c.id] || c.examDate;
const lastRes = cid => St.get('hist', {l:[]}).l.filter(h => h.cert === cid && h.full).slice(-1)[0];
const qsOf = cid => Object.values(Q).filter(q => q.cert === cid);
function certStat(c){
  const g = B.guides.filter(x => x.cert === c.id), P = prog(), rd = g.filter(x => P.r[x.id]).length;
  const qs = qsOf(c.id), R = rec('q', c.id), sv = qs.filter(q => R[q.id]).length;
  return {g:g.length, rd, q:qs.length, sv, p:pct(rd + sv, g.length + qs.length), ox:OXL.filter(x => x.cert === c.id).length};
}
const seal = h => !h ? '' : h.verdict === 'pass' ? '<span class="seal ok" title="최근 모의고사 합격선 통과">안정</span>' : h.verdict === 'cut' ? '<span class="seal ng" title="최근 모의고사 과락 과목 있음">과락</span>' : '<span class="seal wr" title="최근 모의고사 평균 60점 미만">경계</span>';
const stars = n => `<span class="stars" title="출제 중요도 ${n}/5">${'★'.repeat(n || 0)}${'☆'.repeat(5 - (n || 0))}</span>`;

let st = {view:'home', cert:'elec-ie', tab:'guide', subj:'', filter:'all', qry:'', mask:false, clu:'elec', know:'all', drill:null, dcfg:{scope:'all', how:'mix', n:'20', src:'all'}, run:null, res:null, rvf:'wrong', ecert:'', pcert:'', pv:null, pvHide:true, nq:'', nt:'wrong', imp:''};

/* 종목 선택 버튼 묶음 */
const certTabs = (cur, act, all) => `<div class="ctabs" role="group" aria-label="종목 선택">${all ? `<div><button data-a="${act}" data-k="" aria-pressed="${!cur}">전체 종목</button></div>` : ''}${Object.keys(CL).map(k => `<div style="--cl:var(--cl-${k})">${CERTS.filter(c => c.cluster === k).map(c => `<button data-a="${act}" data-k="${c.id}" aria-pressed="${cur === c.id}">${esc(c.name)}</button>`).join('')}</div>`).join('')}</div>`;
const memoBox = (id, label, cert) => { const m = St.docs['n-' + sid(id)]; return `<div class="memo" id="mm-${sid(id)}" ${m ? '' : 'hidden'}><textarea id="ta-${sid(id)}" data-note="${esc(id)}" data-label="${esc(label)}" data-cert="${esc(cert)}" rows="2" aria-label="메모" placeholder="헷갈린 점이나 내 정리를 적어 두세요.">${esc(m ? m.t : '')}</textarea><small>입력하면 자동으로 저장됩니다.</small></div>`; };
const memoBtn = id => `<button data-a="memo" data-k="${sid(id)}">${St.docs['n-' + sid(id)] ? '메모 보기' : '메모'}</button>`;

/* ========== 3. 서재 ========== */
function schedHTML(){
  const S = OFF.schedule, s0 = pd(S.start), N = 90, off = d => Math.round((pd(d) - s0) / 864e5), t = -dleft(S.start);
  const seg = (a, b, cls, tt) => { const x = off(a), y = off(b) + 1; return y <= 0 || x >= N ? '' : `<i class="${cls}" title="${tt}" style="left:${Math.max(0, x) / N * 100}%;width:${(Math.min(N, y) - Math.max(0, x)) / N * 100}%"></i>`; };
  const td = t >= 0 && t < N ? `<i class="td" style="left:${(t + .5) / N * 100}%"></i>` : '';
  return `<section class="sched" aria-label="필기 일정표"><h2>기능사 필기는 1월 19일, 산업기사 필기는 2월 12일에 시작합니다</h2>
  <div class="mons" aria-hidden="true"><span>1월</span><span>2월</span><span>3월</span></div>
  ${S.rows.map(r => { const out = off(r.window[0]) >= N; return `<div class="sr" style="--cl:var(--cl-${r.cl})"><div><b>${esc(r.name)}</b><small>${esc(r.org)}</small></div><div class="trk" aria-hidden="true">${seg(r.apply[0], r.apply[1], 'ap', '원서접수')}${seg(r.window[0], r.window[1], '', '필기시험')}${off(r.announce) < N ? `<i class="an" style="left:${off(r.announce) / N * 100}%"></i>` : ''}${td}${out ? '<em>1~3월에는 필기시험이 없습니다 →</em>' : ''}</div><div class="dts">접수 ${md(r.apply[0])}~${md(r.apply[1])} · 필기 ${md(r.window[0])}~${md(r.window[1])} · 발표 ${md(r.announce)}</div></div>`; }).join('')}
  <p class="legend"><span class="l1">원서접수</span><span>필기시험 기간</span><span class="l3">필기 발표</span>${td ? '<span class="l4">오늘</span>' : ''}</p></section>`;
}
function home(){
  const P = prog(), S = OFF.schedule, today = day0();
  const oxA = OXL.map(oxRec), tried = oxA.filter(Boolean), okN = tried.filter(h => h[2]).length, dueN = tried.filter(due).length;
  const gN = B.guides.length, gR = B.guides.filter(g => P.r[g.id]).length;
  const wrongN = Object.values(Q).filter(q => { const h = qRec(q); return h && !h[2]; }).length;
  const passN = CERTS.filter(c => (lastRes(c.id) || {}).verdict === 'pass').length;
  const next = CERTS.map(c => ({c, n:dleft(examDay(c))})).filter(x => x.n >= 0).sort((a, b) => a.n - b.n)[0];
  const ph = S.phases.find(p => pd(p.to) >= today) || S.phases[S.phases.length - 1];
  const run = lp.get('run', null);
  app.innerHTML = `
  <div class="panel mday"><span>2027. 3. 31.<br><small class="mut">최종 목표 기준</small></span><button class="dday" popovertarget="ddpop">${dtxt(dleft(S.goal))}</button></div>
  ${schedHTML()}
  <div class="panel today"><div><h3>지금 할 일: ${esc(ph.t)}</h3><p class="mut">${esc(ph.d)}</p></div>
    <div class="row">${run ? '<button class="btn gold" data-a="resume">풀던 모의고사 이어서</button>' : ''}<button class="btn ${run ? '' : 'pri'}" data-a="duego">OX 오늘 복습 ${dueN}</button>${P.last && CB[P.last.cert] ? `<button class="btn" data-a="gostudy" data-k="${P.last.cert}" data-s="${esc(P.last.subj || '')}">이어서 읽기 · ${esc(CB[P.last.cert].name)}</button>` : next ? `<button class="btn" data-a="gostudy" data-k="${next.c.id}">가장 가까운 시험 · ${esc(next.c.name)}</button>` : ''}</div></div>
  <div class="grid g4" style="margin-top:16px">
    <div class="panel stat"><span>학습지 회독</span><b>${gR} / ${gN}</b><span>핵심 정리 카드 기준</span><div class="bar"><i style="width:${pct(gR, gN)}%"></i></div></div>
    <div class="panel stat"><span>OX 최근 정답률</span><b>${tried.length ? pct(okN, tried.length) + '%' : '—'}</b><span>${tried.length} / ${OXL.length}지문 풀이</span><div class="bar"><i style="width:${pct(tried.length, OXL.length)}%"></i></div></div>
    <div class="panel stat"><span>합격선 통과 종목</span><b>${passN} / ${CERTS.length}</b><span>종목별 최근 모의고사 기준</span><div class="bar"><i style="width:${pct(passN, CERTS.length)}%"></i></div></div>
    <div class="panel stat"><span>다시 풀 오답</span><b>${wrongN}</b><span>맞히면 목록에서 빠집니다</span></div>
  </div>
  <div class="sec-h"><h2>종목별 서가</h2><p>날짜는 내 시험일이 없으면 1회 필기 첫날 기준입니다</p></div>
  ${Object.keys(CL).map(k => `<div style="--cl:var(--cl-${k})"><p class="clh">${CL[k]}</p><div class="grid g3">${CERTS.filter(c => c.cluster === k).map(c => { const s = certStat(c), h = lastRes(c.id); return `<article class="certcard" id="cc-${c.id}"><div class="hd"><small>${c.level} · ${c.subjects.length > 1 && c.failMinPerSubject ? c.subjects.length + '과목 · ' : ''}${c.targetQuestions}문항 ${c.timeLimitMin}분</small><span class="dd">${dtxt(dleft(examDay(c)))}</span></div><h3>${esc(c.name)}</h3>
    <small>학습지 ${s.rd}/${s.g} · 문항 ${s.sv}/${s.q} · OX ${s.ox}지문</small><div class="bar" style="margin-top:2px"><i style="width:${s.p}%;background:var(--cl)"></i></div>
    ${h ? `<small style="display:flex;align-items:center;gap:8px">${seal(h)} 최근 ${h.avg}점 (${esc(h.date)})</small>` : ''}
    <div class="go"><button class="btn" data-a="gostudy" data-k="${c.id}">학습지</button><button class="btn" data-a="godrill" data-k="${c.id}">OX</button><button class="btn" data-a="goexam" data-k="${c.id}">모의고사</button></div></article>`; }).join('')}</div></div>`).join('')}
  <div class="sec-h"><h2>2027년 필기 구성</h2><p>합격 기준과 시행 회차</p></div>
  <table class="t stack"><thead><tr><th>종목</th><th>과목(학습 영역)</th><th>문항·시간</th><th>합격 기준</th><th>시행 회차</th></tr></thead><tbody>${CERTS.map(c => `<tr><th style="${clv(c.id)}"><i class="dot"></i>${esc(c.name)}</th><td data-l="과목">${c.subjects.map(esc).join(', ')}${c.note ? `<br><small class="mut">${esc(c.note)}</small>` : ''}</td><td data-l="문항·시간" class="num">${c.targetQuestions}문항 · ${c.timeLimitMin}분</td><td data-l="합격 기준">${c.failMinPerSubject ? '과목별 40점 이상, 평균 60점 이상' : '60점 이상(과목 과락 없음)'}</td><td data-l="회차">${esc(c.rounds)}</td></tr>`).join('')}</tbody></table>
  <p class="src">일정·회차 근거: ${esc(OFF.meta.source)}. 과목 구성은 2026년 12월 26일에 찾은 공고와 안내 자료를 바탕으로 했습니다. 접수 전에 <a href="https://www.q-net.or.kr">큐넷</a>(정보보안산업기사는 <a href="https://www.cq.or.kr">KCA 자격검정</a>)에서 다시 확인하세요. 산업기사는 필기 합격 후 정해진 기간에 응시자격 서류를 내야 합격이 확정됩니다.</p>`;
}

/* ========== 4. 출제기준 학습지 ========== */
function guideCard(g, one){
  const P = prog(), r = P.r[g.id] || 0, fav = P.f[g.id], qs = qsOf(g.cert).filter(q => q.subject === g.subject);
  return `<article class="art${(g.stars || 0) >= 5 ? ' key' : ''}" id="a-${sid(g.id)}"><header><h3>${esc(g.title)}</h3>${(g.stars || 0) >= 5 ? '<span class="seal must" title="반드시 외울 내용">필수</span>' : ''}${g.stars ? stars(g.stars) : ''}<span class="chip">${esc(g.ref)}</span>${one ? `<span class="chip">${esc((CB[g.cert] || {}).short)}</span>` : ''}</header>
  <p class="txt">${rich(g.body, st.mask)}</p>
  ${(g.points || []).length ? `<div class="pt"><p class="pth">출제 포인트</p><ul>${g.points.map(p => `<li>${rich(p, st.mask)}</li>`).join('')}</ul></div>` : ''}
  ${g.mnemonic ? `<p class="mn"><b>암기 코드</b>${esc(g.mnemonic)}</p>` : ''}
  <div class="acts"><button class="rd" data-a="read" data-k="${esc(g.id)}" aria-label="회독 표시">${rdots(r)}</button><button data-a="fav" data-k="${esc(g.id)}" aria-pressed="${!!fav}">${fav ? '★ 즐겨찾기' : '☆ 즐겨찾기'}</button>${qs.length ? `<button data-a="subq" data-c="${g.cert}" data-s="${esc(g.subject)}">이 과목 문항 ${qs.length}개 풀기</button>` : ''}${memoBtn(g.id)}</div>${memoBox(g.id, `${(CB[g.cert] || {}).name} · ${g.title}`, g.cert)}</article>`;
}
const rdots = r => `${[1,2,3].map(i => `<i class="${r >= i ? 'on' : ''}"></i>`).join('')}<span>${r ? r + '회독' : '회독 체크'}</span>`;
function study(){
  const c = CB[st.cert] || CERTS[0], P = prog(), q = st.qry.trim();
  const G = B.guides.filter(g => g.cert === c.id), CK = St.get('card', {});
  const tabs = `${certTabs(c.id, 'scert')}<div class="sub2 filters">${[['guide',`핵심 정리 ${G.length}`],['card',`암기카드 ${B.cards.filter(x => x.cert === c.id).length}`],['cmp',`비교표 ${B.cmps.length}`]].map(([k, t]) => `<button data-a="stab" data-k="${k}" aria-pressed="${st.tab === k}">${t}</button>`).join('')}<button data-a="mask" aria-pressed="${st.mask}">${st.mask ? '빈칸 가리는 중' : '공식·빈칸 가리기'}</button></div>`;
  if (st.tab === 'card'){
    const all = B.cards.filter(x => x.cert === c.id), L = all.filter(x => st.know === 'all' || (st.know === 'known') === !!CK[x.id]);
    app.innerHTML = `${tabs}<div class="studyhead"><div><p class="ver">${esc(c.name)}</p><h2>암기카드</h2></div><div class="filters" style="margin:0">${[['all','전체'],['un','모르는 카드'],['known','외운 카드']].map(([k, t]) => `<button data-a="know" data-k="${k}" aria-pressed="${st.know === k}">${t}</button>`).join('')}</div></div>
    <p class="mut" style="margin:0 0 14px">밑줄 친 칸을 누르면 가린 내용이 보입니다.</p>
    <div class="cards">${L.map(x => `<article class="fc${CK[x.id] ? ' known' : ''}"><span><span class="chip">${esc(x.category)}</span></span><h3>${rich(x.front)}</h3><p class="bk">${rich(x.back, true)}</p><div>${x.mnemonic ? `<small class="mut">암기 · ${esc(x.mnemonic)}</small>` : ''}<div class="acts"><button data-a="knowit" data-k="${esc(x.id)}" aria-pressed="${!!CK[x.id]}">${CK[x.id] ? '외웠음' : '외웠으면 누르기'}</button></div></div></article>`).join('') || '<p class="lead">해당하는 카드가 없습니다.</p>'}</div>`;
    return;
  }
  if (st.tab === 'cmp'){
    const L = [...B.cmps].sort((a, b) => (b.cluster === c.cluster) - (a.cluster === c.cluster));
    app.innerHTML = `${tabs}<div class="studyhead"><div><p class="ver">${esc(CL[c.cluster])} 분야를 먼저 보여 줍니다</p><h2>헷갈리는 것끼리 비교</h2></div></div><div class="grid g2">${L.map(t => `<div class="panel tblwrap" style="border-top:4px solid var(--cl-${esc(CL[t.cluster] ? t.cluster : 'elec')})"><table class="t"><caption>${esc(t.title)}</caption><thead><tr>${t.headers.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r => `<tr>${r.map((x, i) => i ? `<td>${rich(st.mask ? `{{${x}}}` : x, st.mask)}</td>` : `<th scope="row">${esc(x)}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`).join('')}</div>`;
    return;
  }
  let L, title;
  if (q){ L = B.guides.filter(g => (g.title + g.ref + g.body + (g.points || []).join(' ') + (g.mnemonic || '')).includes(q)); title = `‘${q}’ 검색 결과 ${L.length}건 (전체 종목)`; }
  else if (st.filter === 'fav'){ L = B.guides.filter(g => P.f[g.id]); title = `즐겨찾기 ${L.length}개 (전체 종목)`; }
  else if (st.filter === 'new'){ L = G.filter(g => !P.r[g.id]); title = `아직 읽지 않은 카드 ${L.length}개`; }
  else if (st.filter === 'must'){ L = G.filter(g => (g.stars || 0) >= 5); title = `필수 카드 ${L.length}개`; }
  else { L = st.subj ? G.filter(g => g.subject === st.subj) : G; title = st.subj || '전체 과목'; }
  app.innerHTML = `${tabs}<div class="studywrap"><aside class="toc" aria-label="목차"><label class="srch"><span>학습지 검색</span><input id="q" type="search" placeholder="예: 지정수량, 공진" value="${esc(st.qry)}"></label>
    <div class="filters">${[['all','차례대로'],['must','필수'],['new','미회독'],['fav','즐겨찾기']].map(([k, t]) => `<button data-a="sfil" data-k="${k}" aria-pressed="${st.filter === k && !q}">${t}</button>`).join('')}</div>
    <ol><li class="s"><button data-a="ssub" data-k="" aria-current="${!st.subj && st.filter === 'all' && !q}">전체 과목 <small>${G.filter(g => P.r[g.id]).length}/${G.length}</small></button></li>${c.subjects.map(s => { const x = G.filter(g => g.subject === s); return `<li><button data-a="ssub" data-k="${esc(s)}" aria-current="${st.subj === s && st.filter === 'all' && !q}">${esc(s)} <small>${x.filter(g => P.r[g.id]).length}/${x.length}</small></button></li>`; }).join('')}</ol></aside>
    <section><div class="studyhead"><div><p class="ver">${esc(c.name)} · ${esc(c.round)} 필기 ${md(c.window[0])}~${md(c.window[1])}</p><h2>${esc(title)}</h2></div><button class="btn" data-a="godrill" data-k="${c.id}">이 종목 OX 풀기</button></div>
    <div class="arts">${L.map(g => guideCard(g, q || st.filter === 'fav')).join('') || '<p class="lead">해당하는 카드가 없습니다. 문제은행 허브에서 학습지를 추가할 수 있습니다.</p>'}</div>
    <p class="src">법령·기준값은 개정될 수 있습니다. 위험물안전관리법, 산업안전보건기준에 관한 규칙, 한국전기설비규정(KEC)의 숫자는 시험 전에 현행 조문과 대조하세요.</p></section></div>`;
  if (!q && st.filter === 'all' && St.ready){ const p2 = clone(P), w = p2.last || {}; if (w.cert !== c.id || w.subj !== st.subj){ p2.last = {cert:c.id, subj:st.subj}; St.put('prog', p2); } }
}

/* ========== 5. OX 반복 ========== */
const inScope = (x, s) => s === 'all' || x.cert === s || (CB[x.cert] || {}).cluster === s;
function drillPool(d){
  let p = OXL.filter(x => inScope(x, d.scope) && (d.src === 'all' || x.src === d.src || (d.src === 's' && x.kind === 's')));
  if (d.how === 'wrong') p = p.filter(x => { const h = oxRec(x); return h && !h[2]; });
  else if (d.how === 'new') p = p.filter(x => !oxRec(x));
  else if (d.how === 'due') p = p.filter(x => due(oxRec(x)));
  return shuffle(p);
}
function startDrill(cfg){ Object.assign(st.dcfg, cfg); const p = drillPool(st.dcfg).slice(0, +st.dcfg.n); if (!p.length){ st.drill = null; toast(st.dcfg.how === 'due' ? '오늘 복습할 지문이 없습니다. 새 지문을 풀면 복습 날짜가 정해집니다.' : '조건에 맞는 지문이 없습니다.'); return false; } st.drill = {ids:p.map(x => x.id), i:0, ok:0, wrong:[], shown:false}; return true; }
function drill(){
  const d = st.drill;
  if (!d || d.i >= d.ids.length){
    const D = st.dcfg, pool = OXL.filter(x => inScope(x, D.scope)), H = pool.map(oxRec);
    const n = {mix:pool.length, due:H.filter(h => h && due(h)).length, new:H.filter(h => !h).length, wrong:H.filter(h => h && !h[2]).length};
    const box = [0,1,2,3,4,5].map(b => H.filter(h => h && (h[3] || 0) === b).length);
    const radio = (name, L) => L.map(([k, t]) => `<label><input type="radio" name="${name}" value="${k}" ${D[name] === k ? 'checked' : ''}> ${t}</label>`).join('');
    app.innerHTML = `<div class="sec-h"><h2>OX 반복</h2><p>문항의 선지 하나하나와 함정 지문 ${OXL.length}개를 O·X로 판정합니다</p></div>
    ${d ? `<div class="panel" style="margin-bottom:16px;display:flex;flex-wrap:wrap;gap:14px;align-items:center"><div style="flex:1 1 300px"><h3 style="font-size:20px">${d.ids.length}지문 중 ${d.ok}지문을 맞혔습니다 (${pct(d.ok, d.ids.length)}%)</h3><p class="mut" style="margin:.3em 0 0">틀린 지문은 오늘 다시 나오고, 맞힌 지문은 1·3·7·14·30일 간격으로 복습에 올라옵니다.</p></div>${d.wrong.length ? `<button class="btn pri" data-a="dagain">틀린 ${d.wrong.length}지문 바로 다시</button>` : ''}</div>` : ''}
    <form class="drillform panel" id="drillform"><fieldset><legend>범위</legend>${radio('scope', [['all','전체'], ...Object.keys(CL).map(k => [k, CL[k]])])}<label style="flex:1 1 260px">종목 하나 <select class="fld" id="dscope" name="cert" style="width:auto"><option value="">선택 안 함</option>${CERTS.map(c => `<option value="${c.id}" ${D.scope === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label></fieldset>
    <fieldset><legend>고르는 방법</legend>${radio('how', [['mix',`무작위 (${n.mix})`],['due',`오늘 복습 (${n.due})`],['new',`안 풀어본 것 (${n.new})`],['wrong',`최근에 틀린 것 (${n.wrong})`]])}</fieldset>
    <fieldset><legend>지문 종류</legend>${radio('src', [['all','전부'],['s','문장형만'],['x','함정 지문만']])}</fieldset>
    <fieldset><legend>문항 수</legend>${radio('n', [['10','10'],['20','20'],['40','40'],['9999','전부']])}</fieldset>
    <button class="btn pri" type="submit">시작하기</button></form>
    <div class="sec-h"><h2>기억 단계</h2><p>맞힐 때마다 한 단계씩 올라가고 틀리면 처음으로 돌아갑니다</p></div>
    <div>${box.map((v, i) => `<div class="gap" style="--cl:var(--gold)"><span>${['다시 볼 것','1일 뒤','3일 뒤','7일 뒤','14일 뒤','30일 뒤'][i]}</span><span class="track"><i style="width:${pct(v, Math.max(1, H.filter(Boolean).length))}%"></i></span><span class="num">${v}지문</span></div>`).join('')}</div>`;
    return;
  }
  const x = OXM[d.ids[d.i]]; if (!x){ d.i++; return drill(); }
  const h = oxRec(x), c = CB[x.cert] || {};
  app.innerHTML = `<div class="drill"><div class="bar" style="margin:0"><i style="width:${pct(d.i, d.ids.length)}%"></i></div><p class="dmeta"><b class="num">${d.i + 1} / ${d.ids.length}</b><span style="${clv(x.cert)}"><i class="dot"></i>${esc(c.name)}</span><span>${esc(x.subject)} · ${esc(x.tp)}</span>${h ? `<span>지난 기록 ${h[0]}승 ${h[1]}패</span>` : ''}</p>
    ${x.kind === 'v' ? `<div class="dstem">${rich(x.stem)}</div><div class="dq"><small>아래 답이 맞으면 O, 틀리면 X</small>${rich(x.st)}</div>` : `<div class="dq"><small>${x.src === 'x' ? '함정 지문' : '선지 판정'}</small>${rich(d.shown ? markTok(x.st, x.tok) : x.st)}</div>`}
    <div class="dbtn">${['O','X'].map(k => `<button class="btn big${d.shown && d.pick === k ? ' pick' : ''}" data-a="dans" data-k="${k}" ${d.shown ? 'disabled' : ''}>${k}</button>`).join('')}</div>
    ${d.shown ? `<div class="dres ${d.last ? 'ok' : 'ng'}" role="status"><b>${d.last ? '맞혔습니다' : '틀렸습니다'}. 답은 ${x.a ? 'O' : 'X'}</b><p style="margin:.4em 0">${rich(x.e)}</p>${x.trap ? `<span class="chip warn">함정 · ${esc(x.trap)}</span>` : ''}<div class="row" style="margin-top:14px"><button class="btn pri" id="dnext" data-a="dnext">${d.i + 1 < d.ids.length ? '다음 지문 →' : '결과 보기'}</button>${x.qid ? `<button class="btn" data-a="openq" data-k="${esc(x.qid)}">원래 문항 보기</button>` : ''}</div></div>` : ''}
    <p class="mut" style="margin-top:22px;font-size:14px">키보드: O·X 키로 답하고 Enter로 다음 <button class="btn" data-a="dquit" style="float:right">그만하기</button></p></div>`;
}

/* ========== 6. 실전 모의고사 ========== */
const deckOf = e => e.subs.flatMap((s, si) => s.ids.map(id => ({id, si})));
function newRun(o){ st.run = {mode:'exam', idx:0, ans:{}, mk:{}, all:false, t0:Date.now(), used:0, ...o}; st.run.total = st.run.subs.reduce((a, s) => a + s.ids.length, 0); st.run.left = o.left ?? 0; st.res = null; st.view = 'exam'; saveRun(); if (location.hash !== '#exam') history.replaceState(null, '', '#exam'); render(); window.scrollTo(0, 0); }
const saveRun = () => lp.set('run', st.run);
const limitOf = (c, n) => Math.max(180, Math.round(n * c.timeLimitMin / c.targetQuestions) * 60);
function runSet(id, subKey, mode){ const s = SETS[id], c = CB[s.cert], subs = s.subjects.filter(x => !subKey || x.key === subKey); const n = subs.reduce((a, x) => a + x.qs.length, 0); newRun({id, cert:s.cert, title:s.title, mode, full:!subKey && s.kind === 'exam', kind:s.kind, left:limitOf(c, n), subs:subs.map(x => ({key:x.key, name:x.name, ses:x.session, ids:x.qs.map(q => q.id)}))}); }
function examHome(){
  const hist = St.get('hist', {l:[]}).l, run = lp.get('run', null), f = st.ecert;
  const list = B.exams.filter(s => CB[s.cert] && (!f || s.cert === f));
  app.innerHTML = `<div class="sec-h"><h2>실전 모의고사</h2><p>4지선다 · 제한 시간은 실제 시험의 문항당 시간에 맞춰 줄였습니다</p></div>
  ${run ? `<div class="panel today" style="margin:0 0 18px"><div><h3>풀던 시험이 있습니다</h3><p class="mut">${esc((CB[run.cert] || {}).name || '맞춤 시험')} ${esc(run.title)} · ${Object.keys(run.ans).length}/${run.total}문항 표기 · 남은 시간 ${fmt(run.left)}</p></div><div class="row"><button class="btn gold" data-a="resume">이어서 풀기</button><button class="btn" data-a="dropin">지우기</button></div></div>` : ''}
  ${certTabs(f, 'ecert', true)}
  <div class="grid g3">${list.map(s => { const c = CB[s.cert], n = s.subjects.reduce((a, x) => a + x.qs.length, 0), h = hist.filter(x => x.id === s.id && x.full), best = h.length ? Math.max(...h.map(x => x.avg)) : null, last = h[h.length - 1]; return `<div class="panel exset" style="${clv(s.cert)};border-top:4px solid var(--cl)"><h3>${esc(c.name)}</h3><p class="mut" style="margin:.3em 0 .4em">${esc(s.title)} · ${n}문항 · ${Math.round(limitOf(c, n) / 60)}분</p>
    <p style="margin:.2em 0;display:flex;align-items:center;gap:8px;min-height:36px">${last ? `${seal(last)}<span>최고 <b>${best}점</b> · 최근 ${last.avg}점 (${esc(last.date)})</span>` : '<span class="mut">아직 풀지 않았습니다</span>'}</p>
    <label class="srch"><span>범위</span><select class="fld" id="rg-${sid(s.id)}"><option value="">전 과목</option>${s.subjects.length > 1 ? s.subjects.map(x => `<option value="${esc(x.key)}">${esc(x.session)} ${esc(x.name)} (${x.qs.length})</option>`).join('') : ''}</select></label>
    <div class="row" style="margin-top:10px;display:grid;grid-template-columns:1fr 1fr"><button class="btn pri" data-a="start" data-k="${esc(s.id)}" data-m="exam">실전 모드</button><button class="btn" data-a="start" data-k="${esc(s.id)}" data-m="study">바로 해설</button></div></div>`; }).join('') || '<p class="lead">이 종목의 모의고사가 없습니다.</p>'}</div>
  <div class="sec-h"><h2>맞춤 시험 만들기</h2><p>가진 문항을 섞어 원하는 분량으로 풉니다</p></div>
  <form class="panel drillform" id="mixform"><fieldset><legend>종목</legend>${CERTS.map(c => `<label style="${clv(c.id)}"><input type="checkbox" name="c" value="${c.id}" ${!f || f === c.id ? 'checked' : ''}><span><i class="dot"></i>${esc(c.short)}</span></label>`).join('')}</fieldset>
  <fieldset><legend>문항</legend>${[['all','전부'],['wrong','틀린 문항'],['new','안 푼 문항'],['star','중요도 별 5개'],['due','오늘 복습']].map(([k, t], i) => `<label><input type="radio" name="how" value="${k}" ${i ? '' : 'checked'}> ${t}</label>`).join('')}</fieldset>
  <fieldset><legend>분량</legend>${[10,20,40,60].map((n, i) => `<label><input type="radio" name="n" value="${n}" ${i === 1 ? 'checked' : ''}> ${n}문항</label>`).join('')}</fieldset>
  <fieldset><legend>방식</legend><label><input type="radio" name="mode" value="exam" checked> 실전 모드</label><label><input type="radio" name="mode" value="study"> 바로 해설</label></fieldset><button class="btn pri" type="submit">시험 시작</button></form>
  ${hist.length ? `<div class="sec-h"><h2>응시 이력</h2><p>점선은 평균 60점</p></div><div>${hist.slice(-12).reverse().map(h => `<div class="gap" style="${clv(h.cert)}"><span>${esc((CB[h.cert] || {name:'맞춤 시험'}).name)}<br><small class="mut">${esc(h.title)} · ${esc(h.date)}</small></span><span class="track" style="--cut:60%"><i style="width:${h.avg}%"></i></span><span class="num"><b>${h.avg}점</b>${h.full ? '' : ' <small class="mut">부분</small>'}</span></div>`).join('')}</div>` : ''}`;
}
const oeH = (q, i) => q.e[i] ? `<div class="oe">${q.ej && q.ej[i] ? `<b class="jd ${q.ej[i] === 'O' ? 'o' : q.ej[i] === 'X' ? 'x' : 'm'}">${esc(q.ej[i])}</b> ` : ''}${rich(q.e[i])}</div>` : '';
const bxH = q => (q.bx || []).length ? `<div class="bxe">${q.bx.map(([k, j, t]) => `<p><b class="jd ${j === 'O' ? 'o' : 'x'}">${esc(k)} ${esc(j)}</b> ${rich(t)}</p>`).join('')}</div>` : '';
const qBody = q => `<div class="qs">${rich(q.q)}</div>${/^data:image\/(png|jpe?g|gif|webp);/.test(q.img || '') ? `<figure class="qimg"><img src="${esc(q.img)}" alt="문항 그림"></figure>` : ''}${(q.b || []).length ? `<div class="qbox">${q.b.map(b => `<p>${rich(b)}</p>`).join('')}</div>` : ''}`;
const tip = q => `${q.x ? `<p class="trap"><b>핵심</b>${rich(q.x)}</p>` : ''}${q.trapTag ? `<p style="margin:10px 0 0"><span class="chip warn">함정 · ${esc(q.trapTag)}</span></p>` : ''}${q.aa && q.aa.length > 1 ? `<p class="trap"><b>복수정답</b>${q.aa.map(i => NUM[i]).join('·')} 모두 정답 처리</p>` : ''}`;
function qCard(e, D, n){
  const q = Q[D[n].id], pick = e.ans[q.id], shown = e.mode === 'study' && pick !== undefined;
  return `<section class="qcard" id="qc-${n}"><p class="qno">${n + 1}. <small>${e.subs.length > 1 || e.kind === 'mix' ? esc(e.kind === 'mix' ? CB[q.cert].name : e.subs[D[n].si].name) : esc(q.subject)}${shown ? ' · ' + esc(q.tp) : ''}</small>${shown ? stars(q.stars) : ''}${e.mk[q.id] ? '<span class="chip warn">다시 볼 문제</span>' : ''}</p>${qBody(q)}
  <ol class="opts">${q.o.map((o, i) => `<li><button class="opt${pick === i ? ' sel' : ''}${shown && okA(q, i) ? ' right' : ''}${shown && pick === i && !okA(q, i) ? ' wrong' : ''}" data-a="opt" data-n="${n}" data-k="${i}" aria-pressed="${pick === i}" ${shown ? 'disabled' : ''}><span>${NUM[i]}</span><span>${rich(o)}</span></button>${shown ? oeH(q, i) : ''}</li>`).join('')}</ol>${shown ? bxH(q) + tip(q) + `<div class="acts">${memoBtn('q-' + q.id)}</div>${memoBox('q-' + q.id, qLabel(q), q.cert)}` : ''}</section>`;
}
const qLabel = q => `${CB[q.cert].name} · ${q.tp}`;
function omrH(e, D){
  let h = '', last = -1; D.forEach((x, n) => { if (x.si !== last){ last = x.si; if (e.subs.length > 1) h += `<h4>${esc(e.subs[x.si].ses || '')} ${esc(e.subs[x.si].name)}</h4>`; } const q = Q[x.id]; h += `<div class="omrr${n === e.idx ? ' cur' : ''}${e.mk[x.id] ? ' mk' : ''}" id="om-${n}" style="--n:${q.o.length}"><button data-a="go" data-k="${n}" aria-label="${n + 1}번으로 이동">${n + 1}</button>${q.o.map((_, i) => `<button class="${e.ans[x.id] === i ? 'on' : ''}" data-a="opt" data-n="${n}" data-k="${i}" aria-label="${n + 1}번 ${i + 1}">${NUM[i]}</button>`).join('')}</div>`; });
  return h;
}
function exam(){
  const e = st.run; if (!e) return st.res ? examResult() : examHome();
  e.subs.forEach(s => s.ids = s.ids.filter(id => Q[id])); const D = deckOf(e); if (!D.length){ st.run = null; saveRun(); return examHome(); }
  if (e.idx >= D.length) e.idx = D.length - 1;
  const c = CB[e.cert], si = D[e.idx].si, done = D.filter(x => e.ans[x.id] !== undefined).length, timed = e.mode === 'exam' && e.left > 0;
  const show = e.all ? D.map((x, n) => n).filter(n => D[n].si === si) : [e.idx];
  app.innerHTML = `<div class="exbar"><div class="exi"><b>${esc(c ? c.name : e.title)}</b>${timed ? `<span class="clock" id="clock" role="timer">${fmt(e.left)}</span>` : '<span>바로 해설</span>'}<span class="num" id="cnt">${done} / ${D.length} 풀이</span></div><button class="btn sp" data-a="calc">계산기</button><button class="btn" data-a="exall" aria-pressed="${e.all}">전체 보기</button><button class="btn" data-a="exun">안 푼 문제</button><button class="btn" data-a="exquit">나가기</button></div>
  ${e.subs.length > 1 ? `<div class="filters" style="margin:0 0 14px">${e.subs.map((s, i) => `<button data-a="go" data-k="${D.findIndex(x => x.si === i)}" aria-pressed="${i === si}">${esc(s.ses || '')} ${esc(s.name)} ${s.ids.length}</button>`).join('')}</div>` : ''}
  <div class="exgrid"><div><div class="qlist" id="qlist" style="--zoom:${pf.zoom}">${show.map(n => qCard(e, D, n)).join('')}</div>
    <div class="qnav">${e.all ? `<button class="btn" data-a="go" data-k="${D.findIndex(x => x.si === si - 1)}" ${si ? '' : 'disabled'}>← 이전 과목</button>` : `<button class="btn" id="qprev" data-a="go" data-k="${e.idx - 1}" ${e.idx ? '' : 'disabled'}>← 이전</button><button class="btn" id="qmk" data-a="mk" aria-pressed="${!!e.mk[D[e.idx].id]}">다시 볼 문제</button>`}${(e.all ? si < e.subs.length - 1 : e.idx < D.length - 1) ? `<button class="btn pri" id="qnext" data-a="go" data-k="${e.all ? D.findIndex(x => x.si === si + 1) : e.idx + 1}">다음${e.all ? ' 과목' : ''} →</button>` : `<button class="btn gold" data-a="submit">${e.mode === 'exam' ? '답안 제출' : '결과 보기'}</button>`}</div></div>
  <aside class="omr" aria-label="답안 표기란"><p>답안 표기란</p>${omrH(e, D)}<button class="btn gold" data-a="submit" style="width:100%;margin-top:12px">${e.mode === 'exam' ? '답안 제출' : '결과 보기'}</button></aside></div>
  <p class="mut" style="font-size:14px">키보드: 1~4 답 선택, ← → 이동, M 표시</p>`;
}
function answer(n, k){
  const e = st.run, D = deckOf(e), id = D[n].id; if (e.mode === 'study' && e.ans[id] !== undefined) return;
  if (e.ans[id] === k) delete e.ans[id]; else e.ans[id] = k;
  if (e.mode === 'study') mark('q', Q[id].cert, id, okA(Q[id], k));
  if (!e.all && n !== e.idx){ e.idx = n; saveRun(); return render(); }
  saveRun(); const c = $('qc-' + n); if (c) c.outerHTML = qCard(e, D, n);
  const o = $('om-' + n); if (o) o.querySelectorAll('button').forEach((b, i) => { if (i) b.classList.toggle('on', e.ans[id] === i - 1); });
  $('cnt').textContent = `${D.filter(x => e.ans[x.id] !== undefined).length} / ${D.length} 풀이`;
}
function submitRun(){
  const e = st.run, c = CB[e.cert], D = deckOf(e);
  const sc = e.subs.map(s => { const ok = s.ids.filter(id => okA(Q[id], e.ans[id])).length; return {key:s.key, name:s.name, ses:s.ses, c:ok, t:s.ids.length, pt:Math.round(ok / s.ids.length * 1000) / 10}; });
  const ok = sc.reduce((a, s) => a + s.c, 0), craft = !c || !c.failMinPerSubject;
  const avg = craft ? Math.round(ok / D.length * 1000) / 10 : Math.round(sc.reduce((a, s) => a + s.pt, 0) / sc.length * 10) / 10;
  const cut = !craft && sc.some(s => s.pt < c.failMinPerSubject), verdict = cut ? 'cut' : avg >= (c ? c.passAvg : 60) ? 'pass' : 'low';
  if (e.mode === 'exam') D.forEach(x => mark('q', Q[x.id].cert, x.id, okA(Q[x.id], e.ans[x.id])));
  const res = {id:e.id, cert:e.cert, title:e.title, kind:e.kind, mode:e.mode, full:!!e.full, subs:e.subs, ans:e.ans, sc, avg, ok, n:D.length, verdict, craft, used:e.used};
  if (e.mode === 'exam' && e.kind !== 'retry'){ const h = clone(St.get('hist', {l:[]})); h.l.push({id:e.id, cert:e.cert, title:e.title, full:!!e.full, avg, verdict, date:nowS(), ts:Date.now(), used:e.used}); h.l = h.l.slice(-80); St.put('hist', h); }
  st.res = res; st.run = null; st.rvf = 'wrong'; saveRun(); render(); window.scrollTo(0, 0);
}
function rvCard(q, n, pick, res){
  const ok = okA(q, pick);
  return `<article class="rv${res && !ok ? ' bad' : ''}" id="rv-${sid(q.id)}"><p class="qno">${n}. <small>${res ? (pick === undefined ? '안 풂' : ok ? '맞힘' : '틀림') + ' · ' : ''}${esc(q.subject)} · ${esc(q.tp)}</small>${stars(q.stars)}</p>${qBody(q)}<ol class="opts">${q.o.map((o, i) => `<li><div class="opt${okA(q, i) ? ' right' : ''}${i === pick && !okA(q, i) ? ' wrong' : ''}"><span>${NUM[i]}</span><span>${rich(o)}${okA(q, i) ? ' <em class="tag">정답</em>' : i === pick ? ' <em class="tag">내 답</em>' : ''}</span></div>${oeH(q, i)}</li>`).join('')}</ol>${bxH(q)}${tip(q)}<div class="acts">${!res && st.pvHide ? '<button data-a="open">정답·해설 보기</button>' : ''}${memoBtn('q-' + q.id)}<button data-a="refgo" data-c="${q.cert}" data-s="${esc(q.subject)}">학습지에서 보기</button></div>${memoBox('q-' + q.id, qLabel(q), q.cert)}</article>`;
}
function examResult(){
  const r = st.res, c = CB[r.cert], items = r.subs.flatMap(s => s.ids.filter(id => Q[id]).map(id => ({q:Q[id], k:s.key, a:r.ans[id]}))), wrong = items.filter(x => !okA(x.q, x.a));
  const judge = r.full && r.kind === 'exam', L = r.rvf === undefined ? (st.rvf === 'all' ? items : st.rvf === 'wrong' ? wrong : items.filter(x => x.k === st.rvf)) : items;
  const tr = {}; wrong.forEach(x => { if (x.q.trapTag) tr[x.q.trapTag] = (tr[x.q.trapTag] || 0) + 1; });
  const label = !judge ? ['part', '부분', '합격 판정 없음'] : r.verdict === 'pass' ? ['pass', '합격', '합격선 통과'] : r.verdict === 'cut' ? ['', '과락', '40점 미만 과목'] : ['', '불합격', '평균 60점 미만'];
  app.innerHTML = `<div class="verdict"><div class="stamp ${label[0]}">${label[1]}<small>${label[2]}</small></div><div><p class="avg">${r.avg}<small>점${r.craft ? '' : ' 평균'}</small></p><p class="mut" style="margin:.4em 0 0">${esc(c ? c.name : '맞춤 시험')} ${esc(r.title)} · ${r.n}문항 중 ${r.ok}문항 정답${r.mode === 'exam' ? ` · ${Math.floor(r.used / 60)}분 ${r.used % 60}초 사용` : ''}</p>${judge ? `<p class="mut" style="margin:.2em 0 0">${r.craft ? '기능사는 과목별 과락 없이 총점 60점 이상이면 합격입니다.' : '과목별 40점 이상이면서 전 과목 평균 60점 이상이면 합격입니다.'} 문항 수가 실제보다 적어 점수 변동이 큽니다.</p>` : ''}</div></div>
  <div class="sbars">${r.sc.map(s => `<div class="sb"><span>${esc(s.name)}${!r.craft && s.pt < 40 ? ' <span class="seal ng">과락</span>' : ''}</span><span class="track" style="--cut:${r.craft ? 60 : 40}%"><i class="${!r.craft && s.pt < 40 ? 'low' : ''}" style="width:${s.pt}%"></i></span><span class="num"><b>${s.pt}</b>점 · ${s.c}/${s.t}</span></div>`).join('')}</div>
  <p class="mut" style="margin:-12px 0 18px;font-size:14px">점선은 ${r.craft ? '합격선 60점' : '과락 기준 40점'}입니다.</p>
  ${Object.keys(tr).length ? `<p style="margin:0 0 18px">이번에 걸린 함정: ${Object.entries(tr).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `<span class="chip warn">${esc(k)}${v > 1 ? ' ×' + v : ''}</span>`).join(' ')}</p>` : ''}
  <div class="row"><button class="btn pri" data-a="retry" ${wrong.length ? '' : 'disabled'}>오답 ${wrong.length}문항 다시 풀기</button>${wrong.length ? '<button class="btn" data-a="oxwrong">오답 선지를 OX로 풀기</button>' : ''}<button class="btn" data-a="exback">목록으로</button></div>
  <div class="filters" style="margin-top:22px">${[['wrong',`오답 ${wrong.length}`],['all',`전체 ${items.length}`], ...(r.subs.length > 1 ? r.subs.map(s => [s.key, s.name]) : [])].map(([k, t]) => `<button data-a="rvf" data-k="${esc(k)}" aria-pressed="${st.rvf === k}">${esc(t)}</button>`).join('')}</div>
  <div class="rvlist" style="--zoom:${pf.zoom}">${L.map(x => rvCard(x.q, items.indexOf(x) + 1, x.a, true)).join('') || '<p class="lead">틀린 문항이 없습니다.</p>'}</div>`;
}

/* ========== 7. 기출 정리 ========== */
function past(){
  if (st.pv && SETS[st.pv]) return pastView();
  const f = st.pcert, L = B.gichul.filter(s => CB[s.cert] && (!f || s.cert === f)), hist = St.get('hist', {l:[]}).l;
  const all = Object.values(Q).filter(q => !f || q.cert === f), tp = {}; all.forEach(q => { if (q.trapTag) tp[q.trapTag] = (tp[q.trapTag] || 0) + 1; });
  const ents = Object.entries(St.docs).filter(([k]) => k.startsWith('g-')).map(([k, v]) => ({id:k, ...v})).filter(x => !f || x.cert === f).sort((a, b) => b.ts - a.ts);
  const by = f ? CB[f].subjects.map(s => [s, all.filter(q => q.subject === s)]) : CERTS.map(c => [c.name, all.filter(q => q.cert === c.id), c.id]);
  app.innerHTML = `<div class="sec-h"><h2>기출 정리</h2><p>빈출유형 해설과 내 기출 오답 기록</p></div>
  <div class="panel" style="margin-bottom:18px;border-left:5px solid var(--gold)"><b style="font-family:var(--serif)">실제 기출 원문은 들어 있지 않습니다</b><p class="mut" style="margin:.3em 0 0">필기 CBT 문제는 시행처가 공개하지 않습니다. 여기 있는 문항은 자주 나오는 유형을 새로 쓴 예시입니다. 가지고 있는 기출 자료는 <a href="#hub">문제은행 허브</a>에서 JSON으로 넣으면 이 탭에 회차별로 나타납니다.</p></div>
  ${certTabs(f, 'pcert', true)}
  <div class="grid g3">${L.map(s => { const n = s.subjects.reduce((a, x) => a + x.qs.length, 0), h = hist.filter(x => x.id === s.id).slice(-1)[0]; return `<div class="panel exset" style="${clv(s.cert)};border-top:4px solid var(--cl)"><h3>${esc(CB[s.cert].name)}</h3><p class="mut" style="margin:.3em 0 .6em">${esc(s.title)} · ${n}문항${h ? ` · 최근 ${h.avg}점` : ''}</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn pri" data-a="pstart" data-k="${esc(s.id)}">CBT로 풀기</button><button class="btn" data-a="pv" data-k="${esc(s.id)}">해설 보기</button></div></div>`; }).join('') || '<p class="lead">이 종목의 기출 자료가 없습니다.</p>'}</div>
  <div class="sec-h"><h2>문항 분석</h2><p>이 학습실에 들어 있는 ${all.length}문항 기준</p></div>
  <div class="grid g2"><div class="panel tblwrap"><table class="t"><caption>${f ? '과목별' : '종목별'} 문항 수와 정답률</caption><thead><tr><th>${f ? '과목' : '종목'}</th><th>문항</th><th>푼 문항</th><th>최근 정답률</th></tr></thead><tbody>${by.map(([t, qs]) => { const h = qs.map(qRec).filter(Boolean); return `<tr><th scope="row">${esc(t)}</th><td class="num">${qs.length}</td><td class="num">${h.length}</td><td class="num">${h.length ? pct(h.filter(x => x[2]).length, h.length) + '%' : '—'}</td></tr>`; }).join('')}</tbody></table></div>
  <div class="panel"><h3 style="font-size:17px">자주 쓰이는 함정</h3><p class="mut" style="margin:.2em 0 .8em">누르면 그 함정이 들어간 문항만 모아 풉니다.</p><div class="filters">${Object.entries(tp).sort((a, b) => b[1] - a[1]).slice(0, 26).map(([k, v]) => `<button data-a="trapgo" data-k="${esc(k)}">${esc(k)} ${v}</button>`).join('')}</div></div></div>
  <div class="sec-h"><h2>내 기출 오답 기록장</h2><p>책이나 다른 CBT에서 틀린 문제를 적어 둡니다</p></div>
  <form class="panel gform" id="gform"><div class="gf"><label>종목<select id="g-c">${CERTS.map(c => `<option value="${c.id}" ${f === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label><label>출처·회차<input id="g-r" placeholder="예: 2024년 2회 복원"></label><label>문항 번호<input id="g-n" inputmode="numeric" placeholder="번호"></label><label>개념<input id="g-k" placeholder="예: 지정수량"></label></div><label>틀린 이유<textarea id="g-t" rows="3" placeholder="예: 황린과 적린의 지정수량을 바꿔 기억함"></textarea></label><button class="btn pri" type="submit">기록 추가</button></form>
  <div class="glist">${ents.map(x => `<div class="gi"><b>${esc((CB[x.cert] || {}).name)} ${esc(x.r)} ${x.n ? esc(x.n) + '번' : ''}</b> ${x.k ? `<span class="chip">${esc(x.k)}</span>` : ''}<p>${esc(x.t)}</p><div class="acts"><button data-a="gdel" data-k="${esc(x.id)}">삭제</button></div></div>`).join('') || '<p class="mut">아직 기록이 없습니다.</p>'}</div>`;
}
function pastView(){
  const s = SETS[st.pv], c = CB[s.cert]; let n = 0;
  app.innerHTML = `<div class="pvhead"><button class="btn" data-a="pv" data-k="">← 목록</button><div><p class="ver">${esc(c.name)}</p><h2>${esc(s.title)}</h2></div><button class="btn pri" data-a="${s.kind === 'gichul' ? 'pstart' : 'start'}" data-k="${esc(s.id)}" data-m="exam" style="margin-left:auto">CBT로 풀기</button></div>${s.note ? `<p class="src">${esc(s.note)}</p>` : ''}
  <div class="filters"><button data-a="pvh" aria-pressed="${st.pvHide}">${st.pvHide ? '정답·해설 가리는 중' : '정답·해설 가리기'}</button></div>
  <div class="rvlist${st.pvHide ? ' hide' : ''}" style="--zoom:${pf.zoom}">${s.subjects.map(x => `${s.subjects.length > 1 ? `<h3 style="font-size:20px;margin-top:8px">${esc(x.session)} ${esc(x.name)}</h3>` : ''}${x.qs.map(q => rvCard(q, ++n)).join('')}`).join('')}</div>`;
  if (st.pvf){ const el = $('rv-' + sid(st.pvf)); st.pvf = ''; if (el){ el.classList.add('open', 'flash'); el.scrollIntoView({block:'start'}); } }
}

/* ========== 8. 내 노트 ========== */
function notes(){
  const q = st.nq.trim(), P = prog(), memo = Object.entries(St.docs).filter(([k]) => k.startsWith('n-')).map(([k, v]) => ({id:k, ...v})).filter(x => !q || (x.t + x.label).includes(q)).sort((a, b) => (b.ts || 0) - (a.ts || 0));
  const W = Object.values(Q).map(x => ({q:x, h:qRec(x)})).filter(x => x.h && !x.h[2]).sort((a, b) => b.h[1] - a.h[1]), WX = OXL.map(x => ({x, h:oxRec(x)})).filter(x => x.h && !x.h[2]), F = B.guides.filter(g => P.f[g.id]);
  const tabs = [['wrong',`오답 문항 ${W.length}`],['ox',`틀린 OX ${WX.length}`],['memo',`메모 ${memo.length}`],['fav',`즐겨찾기 ${F.length}`]];
  const body = {
    wrong: () => `<div class="row" style="margin-bottom:14px"><button class="btn pri" data-a="wrongrun" ${W.length ? '' : 'disabled'}>오답 전부 다시 풀기</button><p class="mut" style="margin:0">다시 풀어 맞히면 목록에서 빠집니다.</p></div><div class="glist">${W.slice(0, 80).map(({q, h}) => `<div class="gi" style="${clv(q.cert)}"><b><i class="dot"></i>${esc(CB[q.cert].name)} · ${esc(q.tp)}</b> <span class="chip warn">${h[1]}번 틀림</span><p>${rich(q.q)}</p><p class="mut">정답 ${rich(q.o[q.a])}</p><div class="acts"><button data-a="openq" data-k="${esc(q.id)}">해설 보기</button></div></div>`).join('') || '<p class="lead">틀린 문항이 없습니다. 모의고사를 풀면 자동으로 모입니다.</p>'}</div>`,
    ox: () => `<div class="glist">${WX.slice(0, 100).map(({x}) => `<div class="gi" style="${clv(x.cert)}"><b><i class="dot"></i>${esc(CB[x.cert].name)} · ${esc(x.tp)}</b><p>${x.kind === 'v' ? `<span class="mut">${rich(x.stem)}</span><br>답: ` : ''}${rich(markTok(x.st, x.tok))} <b>→ ${x.a ? 'O' : 'X'}</b></p><p class="mut">${rich(x.e)}</p></div>`).join('') || '<p class="lead">최근에 틀린 지문이 없습니다.</p>'}</div>`,
    memo: () => `<div class="row"><label class="srch" style="flex:1 1 240px"><span>메모 검색</span><input id="nq" type="search" value="${esc(st.nq)}" placeholder="메모 내용이나 제목"></label><button class="btn" data-a="mdcopy">Markdown으로 복사</button><button class="btn" data-a="mdsave">파일로 저장</button></div><div class="glist">${memo.map(x => `<div class="gi"><b>${esc(x.label || x.id)}</b><p>${esc(x.t)}</p><div class="acts">${/^q-/.test(x.k || '') && Q[x.k.slice(2)] ? `<button data-a="openq" data-k="${esc(x.k.slice(2))}">문항 보기</button>` : B.guides.some(g => g.id === x.k) ? `<button data-a="guidego" data-k="${esc(x.k)}">학습지로</button>` : ''}<button data-a="ndel" data-k="${esc(x.id)}">삭제</button></div></div>`).join('') || '<p class="lead">학습지나 해설에서 ‘메모’를 누르면 여기에 모입니다.</p>'}</div>`,
    fav: () => `<div class="arts">${F.map(g => guideCard(g, true)).join('') || '<p class="lead">학습지 카드의 ☆을 누르면 모입니다.</p>'}</div>`
  }[st.nt];
  app.innerHTML = `<div class="sec-h"><h2>내 노트</h2><p>오답·메모·즐겨찾기를 한곳에서 봅니다</p></div><div class="sub2 filters">${tabs.map(([k, t]) => `<button data-a="nt" data-k="${k}" aria-pressed="${st.nt === k}">${t}</button>`).join('')}</div>${body()}`;
}
const mdAll = () => Object.entries(St.docs).filter(([k]) => k.startsWith('n-')).map(([, v]) => `## ${v.label}\n\n${v.t}\n`).join('\n') || '(메모 없음)';

/* ========== 9. 문제은행 허브 ========== */
const S = (v, n = 4000) => v === null || v === undefined ? '' : String(v).slice(0, n);
const arr = v => Array.isArray(v) ? v : [];
const BASE = new Set([...(OFF['data/exams.json'] || []), ...(OFF['data/gichul.json'] || []), ...(OFF.guides || []), ...(OFF.oxExtras || []), ...(OFF.cards || []), ...(OFF.compareTables || [])].map(x => x.id));
function normalize(raw){
  let skip = 0; const own = L => arr(L).filter(x => !(x && BASE.has(x.id) && ++skip));
  const out = {exams:[], gichul:[], guides:[], oxExtras:[], cards:[], compareTables:[]}, err = [], tag = 'i' + Date.now().toString(36);
  let d = raw;
  if (Array.isArray(d)) d = d.length && d[0] && d[0].subjects ? {'data/exams.json': d.filter(x => !x.g), 'data/gichul.json': d.filter(x => x.g)} : {questions: d};
  if (d && d.subjects && !d.certs) d = d.g ? {'data/gichul.json': [d]} : {'data/exams.json': [d]};
  if (!d || typeof d !== 'object') return {out, err:['JSON의 최상위가 객체나 배열이 아닙니다.'], n:0};
  const cid = v => { const s = S(v).trim(); return CB[s] ? s : (CERTS.find(c => c.name === s) || {}).id; };
  const fixQ = (q, where, cert, subject, id) => {
    const c = cid(q && q.cert) || cert; if (!q || typeof q !== 'object') return void err.push(`${where}: 문항이 객체가 아닙니다.`);
    if (!c) return void err.push(`${where}: cert 값 ‘${S(q.cert, 40)}’은 등록된 종목이 아닙니다.`);
    const o = arr(q.o).map(x => S(x, 1500)); if (!S(q.q).trim()) return void err.push(`${where}: q(문제 본문)가 비어 있습니다.`);
    if (o.length < 2 || o.length > 5 || o.some(x => !x.trim())) return void err.push(`${where}: o(선지)는 빈 값 없이 2~5개여야 합니다.`);
    const a = Number(q.a), aa = Array.isArray(q.aa) ? q.aa.map(Number).filter(i => i >= 0 && i < o.length) : null;
    if (q.a === null || q.a === '' || !Number.isInteger(a) || a < 0 || a >= o.length) return void err.push(`${where}: a(정답)는 0부터 ${o.length - 1}까지의 번호여야 합니다. ①번이 0입니다.`);
    const sb = S(q.subject, 80) || subject; return {id, n:q.n, cert:c, subject:CB[c].subjects.includes(sb) ? sb : sb || CB[c].subjects[0], refs:arr(q.refs).map(x => S(x, 80)), tp:S(q.tp, 80) || arr(q.refs)[0] || '일반', q:S(q.q), b:arr(q.b).map(x => S(x, 1500)), o, e:o.map((_, i) => S(arr(q.e)[i], 1500)), ej:o.map((_, i) => /^[OX]$/.test(arr(q.ej)[i]) ? q.ej[i] : ''), bx:arr(q.bx).filter(Array.isArray).map(x => [S(x[0], 10), S(x[1], 4), S(x[2], 1000)]), a, aa:aa && aa.length ? aa : null, img:/^data:image\//.test(q.img || '') ? q.img : null, difficulty:Math.min(5, Math.max(1, +q.difficulty || 3)), stars:Math.min(5, Math.max(1, Math.round(+q.stars) || 3)), trapTag:S(q.trapTag, 60), x:S(q.x, 1500)};
  };
  const sets = (L, key) => arr(L).forEach((s, si) => { const c0 = cid(s.cert), subs = []; let k = 0; const id = sid(`${tag}-${key[0]}${si}`);
    arr(s.subjects).forEach((x, xi) => { const qs = arr(x.qs).map((q, i) => fixQ(q, `${S(s.title, 30) || key} ${S(x.name, 20)} ${i + 1}번`, c0, S(x.name, 80), `${id}-${++k}`)).filter(Boolean); if (qs.length) subs.push({key:sid(x.key || 's' + (xi + 1)), name:S(x.name, 80) || `${xi + 1}과목`, session:S(x.session, 20) || `${xi + 1}과목`, qs}); });
    if (subs.length) out[key].push({id, cert:c0 || subs[0].qs[0].cert, title:S(s.title, 80) || '가져온 문제', g:s.g || undefined, note:S(s.note, 400), subjects:subs}); else err.push(`${S(s.title, 30) || key}: 쓸 수 있는 문항이 없습니다.`); });
  sets(own(d['data/exams.json'] || d.exams), 'exams'); sets(own(d['data/gichul.json'] || d.gichul), 'gichul');
  if (Array.isArray(d.questions)){ const by = {}; d.questions.forEach((q, i) => { const r = fixQ(q, `${i + 1}번째 문항`, null, '', `${tag}-q-${i + 1}`); if (r) ((by[r.cert] ||= {})[r.subject] ||= []).push(r); }); Object.entries(by).forEach(([c, m]) => out.exams.push({id:`${tag}-q-${c}`, cert:c, title:S(d.title, 80) || '가져온 문제', subjects:Object.entries(m).map(([n, qs], i) => ({key:'s' + (i + 1), name:n, session:CB[c].failMinPerSubject ? `${CB[c].subjects.indexOf(n) + 1 || i + 1}과목` : `영역 ${i + 1}`, qs}))})); }
  own(d.guides).forEach((g, i) => { const c = cid(g.cert); if (!c || !S(g.title)) return err.push(`학습지 ${i + 1}: cert와 title이 필요합니다.`); out.guides.push({id:`${tag}-gd-${i}`, cert:c, subject:CB[c].subjects.includes(g.subject) ? g.subject : CB[c].subjects[0], ref:S(g.ref, 80), stars:Math.min(5, +g.stars || 3), title:S(g.title, 200), body:S(g.body), points:arr(g.points).map(x => S(x, 600)), mnemonic:S(g.mnemonic, 300)}); });
  own(d.oxExtras).forEach((o, i) => { const c = cid(o.cert); if (!c || !S(o.statement) || ![true, false, 'O', 'X'].includes(o.answer)) return err.push(`OX ${i + 1}: cert, statement, answer(true/false)가 필요합니다.`); out.oxExtras.push({id:`${tag}-ox-${i}`, cert:c, subject:S(o.subject, 80), ref:S(o.ref, 80), statement:S(o.statement, 800), answer:o.answer === true || o.answer === 'O', highlightTokens:arr(o.highlightTokens).map(x => S(x, 40)), explanation:S(o.explanation, 1500), trapType:S(o.trapType, 60)}); });
  own(d.cards).forEach((x, i) => { const c = cid(x.cert); if (!c || !S(x.front)) return err.push(`카드 ${i + 1}: cert와 front가 필요합니다.`); out.cards.push({id:`${tag}-cd-${i}`, cert:c, category:S(x.category, 40), front:S(x.front, 400), back:S(x.back, 800), mnemonic:S(x.mnemonic, 200)}); });
  own(d.compareTables).forEach((t, i) => { if (!arr(t.headers).length || !arr(t.rows).length) return err.push(`비교표 ${i + 1}: headers와 rows가 필요합니다.`); out.compareTables.push({id:`${tag}-cmp-${i}`, title:S(t.title, 120), cluster:CL[t.cluster] ? t.cluster : 'elec', headers:t.headers.map(x => S(x, 80)), rows:t.rows.filter(Array.isArray).map(r => r.map(x => S(x, 400)))}); });
  if (skip) err.unshift(`이미 기본으로 들어 있는 항목 ${skip}개는 건너뜁니다. 고친 내용을 넣으려면 id를 바꾸세요.`);
  const cnt = {q:[...out.exams, ...out.gichul].reduce((a, s) => a + s.subjects.reduce((b, x) => b + x.qs.length, 0), 0), guides:out.guides.length, ox:out.oxExtras.length, cards:out.cards.length, cmps:out.compareTables.length};
  return {out, err, cnt, n:Object.values(cnt).reduce((a, b) => a + b, 0)};
}
const cntT = c => [['문항', c.q],['학습지', c.guides],['OX', c.ox],['카드', c.cards],['비교표', c.cmps]].filter(x => x[1]).map(([t, n]) => `${t} ${n}`).join(' · ') || '없음';
let PEND = null;
function checkImport(){
  const t = $('imp').value.trim(), box = $('imprep'); st.imp = ''; PEND = null; if (!t) return void (box.innerHTML = '<div class="rep bad">붙여 넣은 내용이 없습니다.</div>');
  let raw; try { raw = JSON.parse(t.replace(/^```(?:json)?\s*|\s*```$/g, '')); } catch(e){ return void (box.innerHTML = `<div class="rep bad"><b>JSON 형식이 올바르지 않습니다.</b> ${esc(e.message)}</div>`); }
  if (raw && raw.ntqBackup){ PEND = {backup:raw.ntqBackup}; return void (box.innerHTML = `<div class="rep"><b>학습 기록 백업 파일입니다.</b> 기록 ${Object.keys(raw.ntqBackup).length}개, ${esc(raw.date || '')} 저장<div class="row" style="margin-top:10px"><button class="btn pri" data-a="restore">이 기록으로 되돌리기</button></div></div>`); }
  const r = normalize(raw); PEND = r.n ? r : null;
  box.innerHTML = `<div class="rep${r.n ? '' : ' bad'}"><b>${r.n ? `가져올 수 있습니다: ${cntT(r.cnt)}` : '가져올 수 있는 항목이 없습니다.'}</b>${r.err.length ? `<p style="margin:.4em 0 0">건너뛰는 항목 ${r.err.length}개</p><ul>${r.err.slice(0, 40).map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${r.n ? '<div class="row" style="margin-top:12px"><label class="srch" style="flex:1 1 220px"><span>이름</span><input id="impname" value="가져온 자료"></label><button class="btn pri" data-a="impadd">문제은행에 추가</button></div>' : ''}</div>`;
}
const sampleQ = () => { const c = CB['elec-ie']; return {id:'my-001', cert:'elec-ie', subject:c.subjects[0], refs:['가우스법칙'], tp:'정전계 기본법칙', q:'문제 본문. 첨자는 10^{-3}, V_{GS}처럼 쓴다.', b:[], o:['선지1','선지2','선지3','선지4'], e:['선지1 해설','선지2 해설','선지3 해설','선지4 해설'], ej:['X','O','X','X'], bx:[], a:1, aa:null, difficulty:3, stars:5, trapTag:'단위 환산 함정', x:'핵심 한 줄'}; };
const TPL = {
  exam: () => ({'data/exams.json':[{id:'my-m2-elec-ie', cert:'elec-ie', title:'제2회 모의고사', subjects:[{key:'s1', name:'전기자기학', session:'1과목', qs:[sampleQ()]}]}]}),
  gichul: () => ({'data/gichul.json':[{id:'my-g2024', cert:'hazmat-tech', g:2024, title:'2024년 2회 복원', note:'출처를 적습니다', subjects:[{key:'s1', name:'위험물의 성질·취급', session:'1과목', qs:[{...sampleQ(), n:1, cert:'hazmat-tech', subject:'위험물의 성질·취급'}]}]}]}),
  etc: () => ({guides:[{cert:'elec-ie', subject:'전기자기학', ref:'가우스법칙', stars:5, title:'가우스 법칙 정리', body:'닫힌 곡면을 지나는 전속은 {{내부 전하량}}과 같다.', points:['출제 포인트'], mnemonic:'암기 코드'}], oxExtras:[{cert:'hazmat-tech', subject:'안전관리 법령', ref:'방유제', statement:'함정 지문 문장', answer:false, highlightTokens:['함정'], explanation:'올바른 기준', trapType:'수치 바꿔치기'}], cards:[{cert:'elec-ie', category:'공식', front:'질문', back:'{{답}}', mnemonic:'암기 코드'}], compareTables:[{title:'비교표', cluster:'safe', headers:['구분','A','B'], rows:[['항목','값','값']]}]})
};
function aiPrompt(cid, subj, n){ const c = CB[cid]; return `너는 국가기술자격 ${c.name} 필기 출제위원이다. 2027년 출제기준에 맞춰 ‘${subj}’ 과목의 4지선다 문항 ${n}개를 새로 만들어라.\n\n조건\n1. 정답은 하나이고, 계산 문항은 풀이를 두 번 검산한다.\n2. 오답 선지는 실제로 자주 하는 실수(단위 환산, 계수 누락, 용어 바꿔치기)로 만든다.\n3. 해설 e는 선지마다 왜 맞고 틀린지 한두 문장으로 쓴다. ej는 선지 문장 자체가 참이면 "O", 거짓이면 "X"이다.\n4. a는 정답 번호이며 ①번이 0이다. 정답 위치를 고르게 섞는다.\n5. 법령·규정의 숫자는 현행 기준으로 쓰고, 확실하지 않으면 그 문항을 만들지 않는다.\n6. 첨자는 10^{-3}, V_{GS}처럼 쓰고, 코드는 \`\`\`로 감싼다.\n7. 설명 없이 아래 형식의 JSON만 출력한다.\n\n${JSON.stringify({'data/exams.json':[{id:'my-set', cert:cid, title:`${subj} 추가 문항`, subjects:[{key:'s1', name:subj, session:c.failMinPerSubject ? `${c.subjects.indexOf(subj) + 1}과목` : '1과목', qs:[{...sampleQ(), cert:cid, subject:subj, refs:['개념'], tp:'세부 주제', q:'문제 본문'}]}]}]}, null, 1)}`; }
function hub(){
  const max = c => c.targetQuestions;
  app.innerHTML = `<div class="sec-h"><h2>문제은행 허브</h2><p>문항·학습지·OX·암기카드를 JSON으로 늘립니다</p></div>
  <div class="grid g2"><div class="panel"><h3 style="font-size:20px">가져오기</h3><p class="mut" style="margin:.3em 0 12px">JSON을 붙여 넣거나 파일을 끌어다 놓으세요. 형식을 검사한 뒤 추가합니다. 가져온 자료는 모의고사, 기출 정리, OX, 학습지에 바로 나타납니다.</p>
    <div class="drop" id="drop"><label class="srch"><span>JSON 내용</span><textarea class="fld" id="imp" rows="8" wrap="off" spellcheck="false" placeholder='{"data/exams.json":[ … ]} 또는 문항 배열 [ … ]'>${esc(st.imp)}</textarea></label><div class="row"><button class="btn pri" data-a="impcheck">형식 검사</button><label class="btn">파일 고르기<input type="file" id="impfile" accept=".json,.txt,application/json" hidden></label></div></div><div id="imprep"></div></div>
  <div class="panel"><h3 style="font-size:20px">AI로 문항 만들기</h3><p class="mut" style="margin:.3em 0 12px">부족한 과목의 출제 요청문을 복사해 Claude에게 보내고, 받은 JSON을 왼쪽에 붙여 넣으세요. 만들어진 문항은 틀릴 수 있으니 풀면서 정답을 확인하세요.</p>
    <div class="gform"><div class="gf"><label>종목<select id="ai-c">${CERTS.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label><label>과목<select id="ai-s"></select></label><label>문항 수<select id="ai-n"><option>10</option><option selected>20</option><option>30</option></select></label></div><div class="row"><button class="btn pri" data-a="aicopy">출제 요청문 복사</button></div></div>
    <h3 style="font-size:18px;margin-top:22px">JSON 형식 예시</h3><div class="acts" style="margin-top:8px"><button data-a="tpl" data-k="exam">모의고사 복사</button><button data-a="tpl" data-k="gichul">기출 복사</button><button data-a="tpl" data-k="etc">학습지·OX·카드·비교표 복사</button></div>
    <details style="margin-top:14px"><summary style="cursor:pointer;min-height:36px">종목 코드 보기</summary><p style="font-size:14.5px;line-height:2">${CERTS.map(c => `<code>${c.id}</code> ${esc(c.name)}`).join('<br>')}</p></details></div></div>
  <div class="sec-h"><h2>종목별 보유 문항</h2><p>실제 한 회분의 문항 수와 비교합니다</p></div>
  <div>${CERTS.map(c => { const n = qsOf(c.id).length; return `<div class="gap" style="${clv(c.id)}"><span><i class="dot"></i>${esc(c.name)}</span><span class="track"><i style="width:${Math.min(100, pct(n, max(c)))}%"></i></span><span class="num">${n} / ${max(c)}문항</span></div>`; }).join('')}</div>
  <div class="sec-h"><h2>가져온 자료</h2><p>${IMPORTS.length}개</p></div>
  <div class="glist">${IMPORTS.map(m => `<div class="gi"><b>${esc(m.name)}</b> <span class="mut">${esc(m.date || '')} · ${cntT(m.cnt || {})}</span>${m.data ? '' : ' <span class="chip warn">일부가 저장되지 않아 읽을 수 없음</span>'}<div class="acts">${m.data ? `<button data-a="impexp" data-k="${esc(m.key)}">JSON 내보내기</button>` : ''}<button data-a="impdel" data-k="${esc(m.key)}">삭제</button></div></div>`).join('') || '<p class="mut">아직 가져온 자료가 없습니다.</p>'}</div>
  <div class="sec-h"><h2>내보내기와 백업</h2></div>
  <div class="grid g3"><div class="panel"><b style="font-family:var(--serif)">전체 문제은행</b><p class="mut">기본 문항과 가져온 자료를 하나의 JSON으로 저장합니다.</p><div class="row"><button class="btn" data-a="bankfile">파일로 저장</button><button class="btn" data-a="bankcopy">복사</button></div></div>
  <div class="panel"><b style="font-family:var(--serif)">내 학습 기록</b><p class="mut">회독·오답·메모·응시 이력을 저장합니다. 되돌릴 때는 위 가져오기 칸에 넣으세요.</p><div class="row"><button class="btn" data-a="bakfile">파일로 저장</button><button class="btn" data-a="bakcopy">복사</button></div></div>
  <div class="panel"><b style="font-family:var(--serif)">기록 지우기</b><p class="mut">회독·정답 기록·응시 이력을 지웁니다. 메모와 가져온 자료는 남습니다.</p><button class="btn" data-a="wipe">학습 기록 지우기</button></div></div>`;
  aiSubs();
}
function aiSubs(){ const c = CB[$('ai-c').value]; $('ai-s').innerHTML = c.subjects.map(s => `<option>${esc(s)}</option>`).join(''); }
const bankJSON = () => JSON.stringify({certs:CERTS, 'data/exams.json':B.exams, 'data/gichul.json':B.gichul, guides:B.guides, oxExtras:B.ox, cards:B.cards, compareTables:B.cmps}, (k, v) => k[0] === '_' ? undefined : v, 1);
const bakJSON = () => JSON.stringify({ntqBackup:St.docs, date:new Date().toLocaleDateString('ko-KR')});

/* ========== 10. 공학용 계산기 ========== */
const Calc = {deg:true, ans:0, eng:false};
Calc.run = src => {
  const s = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/\s+/g, ''); let p = 0;
  const F = {sin:x => Math.sin(Calc.r(x)), cos:x => Math.cos(Calc.r(x)), tan:x => Math.tan(Calc.r(x)), asin:x => Calc.d(Math.asin(x)), acos:x => Calc.d(Math.acos(x)), atan:x => Calc.d(Math.atan(x)), log:Math.log10, ln:Math.log, sqrt:Math.sqrt, exp:Math.exp, abs:Math.abs};
  const eat = c => s.startsWith(c, p) ? (p += c.length, true) : false, bad = () => { throw Error('식을 확인하세요'); };
  const expr = () => { let v = term(); for (;;){ if (eat('+')) v += term(); else if (eat('-')) v -= term(); else return v; } };
  const term = () => { let v = un(); for (;;){ if (eat('*')) v *= un(); else if (eat('/')) v /= un(); else if (p < s.length && /[\d.(πe√a-zA-Z]/.test(s[p])) v *= pow(); else return v; } };
  const un = () => eat('-') ? -un() : eat('+') ? un() : pow();
  const pow = () => { const b = post(); return eat('^') ? Math.pow(b, un()) : b; };
  const post = () => { let v = prim(); for (;;){ if (eat('!')){ if (v < 0 || v > 170 || v % 1) bad(); let f = 1; for (let i = 2; i <= v; i++) f *= i; v = f; } else if (eat('²')) v *= v; else if (eat('⁻¹')) v = 1 / v; else if (eat('%')) v /= 100; else return v; } };
  const prim = () => { const m = /^(\d+\.?\d*|\.\d+)(E[+-]?\d+)?/.exec(s.slice(p)); if (m){ p += m[0].length; return parseFloat(m[0]); }
    if (eat('(')){ const v = expr(); eat(')'); return v; } if (eat('√')) return Math.sqrt(pow()); if (eat('π') || eat('pi')) return Math.PI; if (eat('Ans')) return Calc.ans;
    for (const k of Object.keys(F).sort((a, b) => b.length - a.length)) if (eat(k)) return F[k](eat('(') ? (() => { const v = expr(); eat(')'); return v; })() : pow());
    if (eat('e')) return Math.E; return bad(); };
  if (!s) return 0; const v = expr(); if (p < s.length) bad(); return v;
};
Calc.r = x => Calc.deg ? x * Math.PI / 180 : x; Calc.d = x => Calc.deg ? x * 180 / Math.PI : x;
Calc.fmt = v => { if (!isFinite(v)) return isNaN(v) ? '정의되지 않음' : '무한대'; if (Math.abs(v) < 1e-14) return '0'; if (Calc.eng){ const e = Math.floor(Math.log10(Math.abs(v)) / 3) * 3; return `${+(v / 10 ** e).toPrecision(9)}${e ? ` ×10^${e}` : ''}`; } const a = Math.abs(v); return a >= 1e10 || a < 1e-6 ? v.toExponential(8).replace(/\.?0+e/, 'e').replace('e+', ' ×10^').replace('e', ' ×10^') : String(+v.toPrecision(10)); };
Calc.show = () => { try { $('cr').textContent = Calc.fmt(Calc.run($('cx').value)); } catch(e){ $('cr').textContent = '…'; } };
const KEYS = [['sin','sin('],['cos','cos('],['tan','tan('],['√','√('],['x²','²'],['sin⁻¹','asin('],['cos⁻¹','acos('],['tan⁻¹','atan('],['xʸ','^'],['x⁻¹','⁻¹'],['log','log('],['ln','ln('],['10ˣ','10^'],['eˣ','e^'],['π','π'],['7'],['8'],['9'],['⌫','DEL'],['AC','AC'],['4'],['5'],['6'],['×'],['÷'],['1'],['2'],['3'],['+'],['−'],['0'],['.'],['×10ˣ','E'],['Ans'],['=','='],['('],[')'],['%'],['n!','!'],['ENG','ENG']];
$('ck').innerHTML = KEYS.map(([t, v]) => `<button data-v="${v || t}" class="${/^[\d.]$/.test(t) ? 'n' : t === '=' ? 'o' : ''}">${t}</button>`).join('');
$('ck').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; const v = b.dataset.v, i = $('cx'); if (v === 'AC') i.value = ''; else if (v === 'DEL') i.value = i.value.replace(/(asin\(|acos\(|atan\(|sin\(|cos\(|tan\(|log\(|ln\(|Ans|⁻¹|.)$/, ''); else if (v === '=') return Calc.eq(); else if (v === 'ENG') Calc.eng = !Calc.eng; else i.value += v; Calc.show(); });
Calc.eq = () => { try { Calc.ans = Calc.run($('cx').value); $('cr').textContent = Calc.fmt(Calc.ans); } catch(e){ $('cr').textContent = e.message; } };
$('cx').addEventListener('input', Calc.show); $('cx').addEventListener('keydown', e => { if (e.key === 'Enter'){ e.preventDefault(); Calc.eq(); } });
$('cdeg').onclick = e => { Calc.deg = !Calc.deg; e.target.textContent = Calc.deg ? 'DEG' : 'RAD'; Calc.show(); }; $('cclose').onclick = () => $('calc').hidden = true;
{ const c = $('calc'), h = $('cdrag'); let o = null; h.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; const r = c.getBoundingClientRect(); o = [e.clientX - r.left, e.clientY - r.top]; h.setPointerCapture(e.pointerId); }); h.addEventListener('pointermove', e => { if (!o) return; c.style.left = Math.max(0, Math.min(innerWidth - c.offsetWidth, e.clientX - o[0])) + 'px'; c.style.top = Math.max(0, Math.min(innerHeight - 60, e.clientY - o[1])) + 'px'; c.style.right = c.style.bottom = 'auto'; }); h.addEventListener('pointerup', () => o = null); }

/* ========== 11. 화면 설정 · D-Day ========== */
const pf = {theme:'auto', skin:'eng', zoom:'1', ...lp.get('pref', {})};
const host = document.documentElement, hostTheme = host.dataset.theme;
function applyPref(){
  if (pf.theme === 'auto'){ if (hostTheme) host.dataset.theme = hostTheme; else if (host.dataset.theme) delete host.dataset.theme; } else if (host.dataset.theme !== pf.theme) host.dataset.theme = pf.theme;
  host.dataset.skin = pf.skin; $('glyph').textContent = pf.skin === 'law' ? '法' : '技';
  document.querySelectorAll('.segb').forEach(g => g.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', pf[g.dataset.set] === b.dataset.k)));
  document.querySelectorAll('.qlist,.rvlist').forEach(x => x.style.setProperty('--zoom', pf.zoom));
}
const themeWatch = new MutationObserver(() => { if (pf.theme !== 'auto' && host.dataset.theme !== pf.theme) host.dataset.theme = pf.theme; }); themeWatch.observe(host, {attributes:true, attributeFilter:['data-theme']});
document.querySelectorAll('.segb').forEach(g => g.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; pf[g.dataset.set] = b.dataset.k; lp.set('pref', pf); applyPref(); }));
function drawDD(){ const own = St.get('dates', {}); $('ddl').innerHTML = [...CERTS].sort((a, b) => examDay(a).localeCompare(examDay(b))).map(c => `<label style="${clv(c.id)}"><span><i class="dot"></i>${esc(c.name)}<br><small class="mut">${own[c.id] ? '내 시험일' : esc(c.round) + ' 필기 첫날'}</small></span><b>${dtxt(dleft(examDay(c)))}</b><input type="date" id="dd-${c.id}" data-dd="${c.id}" value="${examDay(c)}" aria-label="${esc(c.name)} 시험일"></label>`).join(''); }
$('ddpop').addEventListener('beforetoggle', e => { if (e.newState === 'open') drawDD(); });
$('ddl').addEventListener('change', e => { const k = e.target.dataset.dd; if (!k) return; const d = {...St.get('dates', {})}; if (e.target.value && e.target.value !== CB[k].examDate) d[k] = e.target.value; else delete d[k]; St.put('dates', d); drawDD(); if (st.view === 'home') home(); });

/* ========== 12. 그리기와 이동 ========== */
const VIEWS = {home, study, drill, exam, past, notes, hub};
let clockT = 0, clockE = null, clockAt = 0;
function render(){
  document.querySelectorAll('nav.tabs a').forEach(a => { const on = a.dataset.v === st.view; a.setAttribute('aria-current', on ? 'page' : 'false'); if (on){ const w = a.parentElement; if (w.scrollWidth > w.clientWidth) w.scrollLeft = a.offsetLeft - 60; } });
  $('dday').textContent = dtxt(dleft(OFF.schedule.goal));
  try { VIEWS[st.view](); } catch(err){ console.error(err); app.innerHTML = '<p class="lead">화면을 그리지 못했습니다. 새로고침해 주세요.</p>'; }
  const e = st.run, on = st.view === 'exam' && e && e.mode === 'exam' && e.left > 0;
  if (!on){ clearInterval(clockT); clockT = 0; } else if (!clockT || clockE !== e){ clearInterval(clockT); clockE = e; clockAt = Date.now(); clockT = setInterval(tick, 250); }
}
function tick(){
  const e = st.run; if (!e || e !== clockE || st.view !== 'exam'){ clearInterval(clockT); clockT = 0; return; }
  const d = Math.floor((Date.now() - clockAt) / 1000); if (d < 1) return;
  clockAt += d * 1000; e.left = Math.max(0, e.left - d); e.used += d;
  const c = $('clock'); if (c){ c.textContent = fmt(e.left); c.classList.toggle('low', e.left < 180); }
  if (e.used % 10 < d) saveRun();
  if (!e.left){ clearInterval(clockT); clockT = 0; if ($('dlg').open) $('dlg').close(); toast('시험 시간이 끝나 답안을 제출했습니다.'); submitRun(); }
}
function route(){ const v = (location.hash || '#home').slice(1); st.view = VIEWS[v] ? v : 'home'; if (['home', 'notes', 'hub'].includes(st.view)) st.res = null; render(); window.scrollTo(0, 0); }
addEventListener('hashchange', route);
document.querySelector('nav.tabs').addEventListener('click', e => { const v = e.target.dataset && e.target.dataset.v; if (!v || v !== st.view) return; e.preventDefault(); if (v === 'exam') st.res = null; if (v === 'past') st.pv = null; if (v === 'drill' && st.drill && st.drill.i >= st.drill.ids.length) st.drill = null; render(); window.scrollTo(0, 0); });
const goto = v => { if (location.hash === '#' + v){ st.view = v; render(); window.scrollTo(0, 0); } else location.hash = '#' + v; };

/* ========== 13. 동작 ========== */
const sure = (b, t) => { if (b.dataset.sure) return true; b.dataset.sure = '1'; b.textContent = t; return false; };
const A = {
  cz: b => b.classList.toggle('on'), calc: () => { $('calc').hidden = !$('calc').hidden; if (!$('calc').hidden && matchMedia('(hover:hover)').matches) $('cx').focus(); },
  gostudy: (b, d) => { st.cert = d.k; st.subj = d.s || ''; st.tab = 'guide'; st.filter = 'all'; st.qry = ''; goto('study'); }, godrill: (b, d) => { st.drill = null; st.dcfg.scope = d.k; st.dcfg.how = 'mix'; goto('drill'); }, goexam: (b, d) => { st.ecert = d.k; st.res = null; st.run = null; goto('exam'); },
  duego: () => { if (startDrill({scope:'all', how:'due', n:'40', src:'all'})) goto('drill'); else { st.dcfg.how = 'new'; } },
  scert: (b, d) => { st.cert = d.k; st.subj = ''; st.filter = 'all'; st.qry = ''; render(); }, stab: (b, d) => { st.tab = d.k; render(); }, mask: () => { st.mask = !st.mask; render(); }, sfil: (b, d) => { st.filter = d.k; st.qry = ''; render(); },
  ssub: (b, d) => { st.subj = d.k; st.filter = 'all'; st.qry = ''; render(); if (innerWidth < 900) document.querySelector('.studyhead').scrollIntoView({block:'start'}); }, know: (b, d) => { st.know = d.k; render(); },
  knowit: (b, d) => { const c = {...St.get('card', {})}; if (c[d.k]) delete c[d.k]; else c[d.k] = 1; St.put('card', c); render(); },
  read: (b, d) => { const P = clone(prog()); P.r[d.k] = ((P.r[d.k] || 0) + 1) % 4; if (!P.r[d.k]) delete P.r[d.k]; St.put('prog', P); b.innerHTML = rdots(P.r[d.k] || 0); },
  fav: (b, d) => { const P = clone(prog()); if (P.f[d.k]) delete P.f[d.k]; else P.f[d.k] = 1; St.put('prog', P); b.setAttribute('aria-pressed', !!P.f[d.k]); b.textContent = P.f[d.k] ? '★ 즐겨찾기' : '☆ 즐겨찾기'; },
  memo: (b, d) => { const x = $('mm-' + d.k); x.hidden = !x.hidden; if (!x.hidden) x.querySelector('textarea').focus(); },
  subq: (b, d) => { const ids = qsOf(d.c).filter(q => q.subject === d.s).map(q => q.id); newRun({id:'sub', cert:d.c, title:d.s, mode:'study', kind:'part', subs:[{key:'s1', name:d.s, ses:'', ids}]}); },
  refgo: (b, d) => { st.cert = d.c; st.subj = CB[d.c].subjects.includes(d.s) ? d.s : ''; st.tab = 'guide'; st.filter = 'all'; st.qry = ''; goto('study'); }, guidego: (b, d) => { const g = B.guides.find(x => x.id === d.k); st.cert = g.cert; st.subj = g.subject; st.tab = 'guide'; st.filter = 'all'; st.qry = ''; goto('study'); },
  dans: (b, d) => { const D = st.drill, x = OXM[D.ids[D.i]], ok = x.a === (d.k === 'O'); mark('ox', x.cert, x.id, ok); D.shown = true; D.pick = d.k; D.last = ok; if (ok) D.ok++; else D.wrong.push(x.id); render(); $('dnext').focus({preventScroll:true}); },
  dnext: () => { const D = st.drill; D.i++; D.shown = false; render(); window.scrollTo(0, 0); }, dquit: () => { const D = st.drill, n = D.i + (D.shown ? 1 : 0); if (n){ D.ids = D.ids.slice(0, n); D.i = n; } else st.drill = null; render(); }, dagain: () => { const D = st.drill; st.drill = {ids:shuffle([...D.wrong]), i:0, ok:0, wrong:[], shown:false}; render(); },
  openq: (b, d) => { const q = Q[d.k]; if (!q) return; st.pv = q._set; st.pvf = q.id; goto('past'); },
  ecert: (b, d) => { st.ecert = d.k; render(); }, start: (b, d) => { const r = $('rg-' + sid(d.k)); runSet(d.k, r ? r.value : '', d.m); }, pstart: (b, d) => runSet(d.k, '', 'exam'),
  resume: () => { const r = lp.get('run', null); if (r){ st.run = r; st.res = null; goto('exam'); } }, dropin: () => { lp.set('run', null); render(); },
  opt: (b, d) => answer(+d.n, +d.k), go: (b, d) => { st.run.idx = +d.k; saveRun(); render(); document.querySelector('.exbar').scrollIntoView({block:'nearest'}); }, mk: () => { const e = st.run, id = deckOf(e)[e.idx].id; if (e.mk[id]) delete e.mk[id]; else e.mk[id] = 1; saveRun(); render(); },
  exall: () => { st.run.all = !st.run.all; saveRun(); render(); }, exun: () => { const e = st.run, D = deckOf(e), n = D.findIndex((x, i) => i > e.idx && e.ans[x.id] === undefined), m = n < 0 ? D.findIndex(x => e.ans[x.id] === undefined) : n; if (m < 0) return toast('모든 문항에 답했습니다.'); e.idx = m; saveRun(); render(); if (e.all) $('qc-' + m)?.scrollIntoView({block:'center'}); },
  exquit: async () => { if (await ask('시험에서 나갈까요?', '푼 답과 남은 시간은 이 기기에 남아 있어 나중에 이어서 풀 수 있습니다.', '나가기', '계속 풀기')){ saveRun(); st.run = null; render(); } },
  submit: async () => { const e = st.run, D = deckOf(e), n = D.filter(x => e.ans[x.id] === undefined).length, m = Object.keys(e.mk).length; if (e.mode === 'exam' && !await ask('답안을 제출할까요?', `${n ? `안 푼 문제가 ${n}문항 있습니다. ` : '모든 문항에 답했습니다. '}${m ? `다시 볼 문제로 표시한 문항이 ${m}개 있습니다. ` : ''}제출하면 답을 바꿀 수 없습니다.`, '제출', '더 풀기')) return; if (st.run) submitRun(); },
  rvf: (b, d) => { st.rvf = d.k; render(); }, exback: () => { const g = st.res && st.res.kind === 'gichul'; st.res = null; if (g) goto('past'); else render(); },
  retry: () => { const r = st.res, subs = r.subs.map(s => ({...s, ids:s.ids.filter(id => Q[id] && !okA(Q[id], r.ans[id]))})).filter(s => s.ids.length); newRun({id:r.id, cert:r.cert, title:'오답 다시 풀기', mode:'study', kind:'retry', subs}); },
  oxwrong: () => { const r = st.res, w = r.subs.flatMap(s => s.ids).filter(id => Q[id] && !okA(Q[id], r.ans[id])); st.drill = {ids:shuffle(w.flatMap(id => Q[id].o.map((_, i) => `${id}~${i}`))), i:0, ok:0, wrong:[], shown:false}; goto('drill'); },
  wrongrun: () => { const by = {}; Object.values(Q).forEach(q => { const h = qRec(q); if (h && !h[2]) (by[q.cert] ||= []).push(q.id); }); newRun({id:'wrong', cert:'', title:'오답 모음', mode:'study', kind:'mix', subs:Object.entries(by).map(([c, ids]) => ({key:c, name:CB[c].short, ses:'', ids}))}); },
  pcert: (b, d) => { st.pcert = d.k; render(); }, pv: (b, d) => { st.pv = d.k || null; render(); window.scrollTo(0, 0); }, pvh: () => { st.pvHide = !st.pvHide; render(); }, open: b => { const a = b.closest('article'); a.classList.toggle('open'); b.textContent = a.classList.contains('open') ? '다시 가리기' : '정답·해설 보기'; },
  trapgo: (b, d) => { const ids = shuffle(Object.values(Q).filter(q => q.trapTag === d.k && (!st.pcert || q.cert === st.pcert)).map(q => q.id)); newRun({id:'trap', cert:'', title:`함정 모음 · ${d.k}`, mode:'study', kind:'mix', subs:[{key:'s1', name:d.k, ses:'', ids}]}); },
  gdel: (b, d) => { if (sure(b, '한 번 더 누르면 삭제')){ St.del(d.k); render(); } }, ndel: (b, d) => { if (sure(b, '한 번 더 누르면 삭제')){ St.del(d.k); render(); } }, nt: (b, d) => { st.nt = d.k; render(); }, mdcopy: b => copy(mdAll(), b), mdsave: b => saveFile('ntq-notes.md', mdAll(), b),
  impcheck: () => checkImport(), tpl: (b, d) => copy(JSON.stringify(TPL[d.k](), null, 2), b), aicopy: b => copy(aiPrompt($('ai-c').value, $('ai-s').value, $('ai-n').value), b),
  impadd: () => { if (!PEND) return; const key = 'bank-' + Date.now().toString(36), s = JSON.stringify(PEND.out), N = 30000, n = Math.ceil(s.length / N); for (let i = 0; i < n; i++) St.put(`${key}~${i}`, {s:s.slice(i * N, (i + 1) * N)}); St.put(key, {name:$('impname').value.trim() || '가져온 자료', date:nowS(), n, cnt:PEND.cnt}); PEND = null; rebuild(); render(); toast('문제은행에 추가했습니다.'); },
  impexp: (b, d) => { const m = IMPORTS.find(x => x.key === d.k), x = m.data; saveFile('ntq-import.json', JSON.stringify({'data/exams.json':x.exams, 'data/gichul.json':x.gichul, guides:x.guides, oxExtras:x.oxExtras, cards:x.cards, compareTables:x.compareTables}, (k, v) => k[0] === '_' ? undefined : v, 1), b); },
  impdel: (b, d) => { if (!sure(b, '한 번 더 누르면 삭제')) return; const m = St.docs[d.k]; for (let i = 0; i < (m.n || 0); i++) St.del(`${d.k}~${i}`); St.del(d.k); rebuild(); render(); },
  bankfile: b => saveFile('ntq-bank.json', bankJSON(), b), bankcopy: b => copy(bankJSON(), b), bakfile: b => saveFile('ntq-backup.json', bakJSON(), b), bakcopy: b => copy(bakJSON(), b),
  restore: async () => { const p = PEND && PEND.backup; if (!p || !await ask('기록을 되돌릴까요?', '지금 기록 가운데 백업에 있는 항목은 백업 내용으로 바뀝니다.', '되돌리기')) return; Object.entries(p).forEach(([k, v]) => { if (sid(k) === k && v && typeof v === 'object') St.put(k, v); }); PEND = null; rebuild(); render(); toast('기록을 되돌렸습니다.'); },
  wipe: async () => { if (!await ask('학습 기록을 지울까요?', '회독, 문항·OX 정답 기록, 응시 이력, 외운 카드 표시가 지워집니다. 되돌릴 수 없으니 먼저 백업해 두세요.', '지우기')) return; Object.keys(St.docs).filter(k => /^(prog|hist|card|ox-.*|q-.*)$/.test(k)).forEach(k => St.del(k)); render(); toast('학습 기록을 지웠습니다.'); }
};
document.addEventListener('click', ev => { const b = ev.target.closest('[data-a]'); if (b && A[b.dataset.a]) A[b.dataset.a](b, b.dataset); });
const T = {};
const later = (k, f, ms) => { clearTimeout(T[k]); T[k] = setTimeout(f, ms); };
const refocus = id => { const n = $(id); if (n){ n.focus(); n.setSelectionRange(n.value.length, n.value.length); } };
app.addEventListener('input', ev => {
  const el = ev.target;
  if (el.dataset.note) later(el.id, () => { const id = 'n-' + sid(el.dataset.note); if (el.value.trim()) St.put(id, {t:el.value, k:el.dataset.note, label:el.dataset.label, cert:el.dataset.cert, ts:Date.now()}); else if (St.docs[id]) St.del(id); }, 500);
  if (el.id === 'q') later('q', () => { st.qry = el.value; render(); refocus('q'); }, 350);
  if (el.id === 'nq') later('nq', () => { st.nq = el.value; render(); refocus('nq'); }, 350);
  if (el.id === 'imp') st.imp = el.value.length < 2e5 ? el.value : '';
});
app.addEventListener('change', ev => {
  const el = ev.target;
  if (el.id === 'ai-c') aiSubs();
  if (el.id === 'impfile' && el.files[0]) readFile(el.files[0]);
  if (el.closest('#drillform')){ if (el.id === 'dscope'){ if (el.value){ st.dcfg.scope = el.value; } else st.dcfg.scope = 'all'; render(); } else if (el.name === 'scope'){ st.dcfg.scope = el.value; render(); } else st.dcfg[el.name] = el.value; }
});
function readFile(f){ const r = new FileReader(); r.onload = () => { $('imp').value = r.result; checkImport(); }; r.readAsText(f); }
app.addEventListener('dragover', e => { const d = e.target.closest('#drop'); if (d){ e.preventDefault(); d.classList.add('over'); } });
app.addEventListener('dragleave', e => e.target.closest('#drop')?.classList.remove('over'));
app.addEventListener('drop', e => { const d = e.target.closest('#drop'); if (!d) return; e.preventDefault(); d.classList.remove('over'); if (e.dataTransfer.files[0]) readFile(e.dataTransfer.files[0]); });
app.addEventListener('submit', ev => {
  ev.preventDefault(); const fd = new FormData(ev.target);
  if (ev.target.id === 'drillform'){ if (startDrill({})) { render(); window.scrollTo(0, 0); } }
  if (ev.target.id === 'mixform'){
    const cs = fd.getAll('c'), how = fd.get('how'), n = +fd.get('n'); let p = Object.values(Q).filter(q => cs.includes(q.cert)).filter(q => { const h = qRec(q); return how === 'all' ? true : how === 'new' ? !h : how === 'wrong' ? h && !h[2] : how === 'due' ? due(h) : q.stars >= 5; });
    p = shuffle(p).slice(0, n); if (!p.length) return toast('조건에 맞는 문항이 없습니다.');
    const by = {}; p.forEach(q => (by[q.cert] ||= []).push(q.id)); const one = Object.keys(by).length === 1 ? Object.keys(by)[0] : '';
    newRun({id:'mix', cert:one, title:`맞춤 ${p.length}문항`, mode:fd.get('mode'), kind:'mix', left:p.reduce((a, q) => a + CB[q.cert].timeLimitMin / CB[q.cert].targetQuestions * 60, 0) | 0, subs:Object.entries(by).map(([c, ids]) => ({key:c, name:CB[c].short, ses:'', ids}))});
  }
  if (ev.target.id === 'gform'){ const v = id => $(id).value.trim(); if (!v('g-t')) return $('g-t').focus(); St.put('g-' + Date.now().toString(36), {cert:v('g-c'), r:v('g-r'), n:v('g-n'), k:v('g-k'), t:v('g-t'), ts:Date.now()}); render(); }
});
document.addEventListener('keydown', ev => {
  if (/INPUT|TEXTAREA|SELECT/.test(ev.target.tagName) || ev.ctrlKey || ev.metaKey || ev.altKey || $('dlg').open) return;
  if (st.view === 'drill' && st.drill && st.drill.i < st.drill.ids.length){ const k = ev.code === 'KeyO' ? 'O' : ev.code === 'KeyX' ? 'X' : ''; if (!st.drill.shown && k) document.querySelector(`[data-a=dans][data-k=${k}]`)?.click(); else if (st.drill.shown && ev.key === 'Enter' && ev.target.id !== 'dnext'){ ev.preventDefault(); A.dnext(); } }
  if (st.view === 'exam' && st.run){ if (/^[1-5]$/.test(ev.key)){ const n = +ev.key - 1; if (!st.run.all && Q[deckOf(st.run)[st.run.idx].id].o[n] !== undefined) answer(st.run.idx, n); } else if (ev.key === 'ArrowRight') $('qnext')?.click(); else if (ev.key === 'ArrowLeft') $('qprev')?.click(); else if (ev.code === 'KeyM') $('qmk')?.click(); }
});

/*#PLATFORM#*/
/* ========== 14. 시작 ========== */
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({st: clone(st)}));
function boot(data){
  if (!CERTS.length){ app.innerHTML = '<p class="lead">학습 자료를 읽지 못했습니다. 파일을 다시 받아 열어 주세요.</p>'; return; }
  if (data && data.st) st = Object.assign(st, data.st);
  St.docs = St.lsGet(); rebuild(); applyPref();
  if (!location.hash && data && data.st && VIEWS[st.view]) render(); else route();
  connect();
}
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data ? hot.data : {});
}
