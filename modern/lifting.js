/* ===== Modern look for the lifting app =====
   Rebuilds the Today page from the app's own data and buttons. Every button here is one the app already had,
   so the workout, check-in, streaks and rewards run the original code. Remove the "modern/" lines in index.html to undo. */
(function(){
const root=document.documentElement; root.classList.add('mx'); root.dataset.mxteam='lift';
const wm=document.createElement('div'); wm.className='mx-wm'; wm.innerHTML='<img src="modern/cougars.webp" alt="">'; document.body.prepend(wm);
const PLAIN={p5:['Move it fast','You built the strength. Now turn it into speed. Drive up hard on every rep.']};
const say=s=>String(s).replace(/^x/i,'').replace(/ea\.?$/i,' each side').replace(/sec\b/,' seconds').replace(/\s+/g,' ').trim();
const setsIn=(W)=>{ const t=(W.sets||[]).filter(x=>x!=null).map(String); if(!t.length) return ''; const same=t.every(x=>x===t[0]); const f=say(t[0]); return `${t.length} set${t.length>1?'s':''}, ${same?(/second|each|to/.test(f)?f.replace(/^(\d+)-(\d+)/,'$1 to $2'):f.replace(/^(\d+)-(\d+)/,'$1 to $2')+(/^\d/.test(f)?' reps':'')):t.map(say).join(' / ')}`; };
function list(T){
  const Q=PH[T.p], S=steps(T.p,T.w,T.d), r=peek(T.p,T.w,T.d)||{}; let n=0,done=0,h='',next=false;
  const warm=(Q.warm[T.d]||[]).length, wd=warm&&Object.keys(r.u||{}).length>=warm;
  const row=(ok,step,a,b)=>{ n++; if(ok) done++; const nx=!ok&&!next; if(nx) next=true; return `<button type="button" class="mx-li ${ok?'on':''} ${nx?'mx-next':''}" data-mxstep="${step}"><span class="mx-ck">${ok?I.check:''}</span><span><b>${esc(a)}</b><small>${esc(b)}</small></span>${nx?'<span class="mx-st">Go</span>':''}</button>`; };
  if(warm) h+='<p class="mx-sec">Get loose</p>'+row(wd,0,'Warm-up',`${warm} moves, about 8 minutes`);
  S.forEach((s,i)=>{ if(s.k!=='blk') return; const b=Q.prog[T.d][s.bi]; h+=`<p class="mx-sec">${esc(b.title&&!/^block/i.test(b.title)?b.title:'Block '+LET[s.bi])}</p>`; b.ex.forEach((e,ei)=>{ const W=Wk(e,T.w); if(!W) return; h+=row(exDone(T.p,T.w,T.d,s.bi,ei),i,(e.or?'or ':'')+e.name,setsIn(W)); }); });
  return {h,n,done};
}
function nextUp(){ try{ const t=today0(), g=(window.SCHED||[]).filter(e=>/game|trip/.test(e.k||'')||e.opp).map(e=>[pd(e.d),e]).filter(x=>x[0]>=t).sort((a,b)=>a[0]-b[0])[0]; return g; }catch(e){ return null; } }
const old=todayHTML;
todayHTML=function(){
  try{
  const T=curT(), Q=PH[T.p], pct=dayPct(T.p,T.w,T.d)||0, done=isDone(T.p,T.w,T.d), exc=CFG.exc[K(T.p,T.w,T.d)], skip=skipMsg(T.p,T.w,T.d), st=streakInfo(), xp=xpInfo(), caps=unopened(), lab=dayLabel(T.p,T.d), L=skip?{h:'',n:0,done:0}:list(T);
  const need=Q.days.filter(D=>!skipMsg(T.p,T.w,D.k)).length, dn=Q.days.filter(D=>isDone(T.p,T.w,D.k)).length, pl=PLAIN[Q.id], low=s=>/[a-z]/.test(s)?s:s.charAt(0)+s.slice(1).toLowerCase();
  const btn=skip?'':done?'<button class="mx-b" data-start>Done. Look back</button>':exc?`<button class="mx-b g" data-unexc>Excused: ${esc(exc.why)}. Undo</button>`:`<button class="mx-b" data-start>${pct>0?'Keep going':'Start'}</button>`;
  const xpPct=xp.next?(xp.xp-xp.base)/(xp.next-xp.base):1;
  let h=`<div class="mx-page"><div class="mx-top"><span class="mx-brand"><img src="img/cu.png" alt=""><b>CU Lifting</b></span><span class="mx-sp"></span><button class="mx-ib" data-music aria-label="Music">${I.music}</button><button class="mx-ib mx-me" data-nav="me" aria-label="Me">${esc(((CFG.me||{}).fn||'M')[0]+((CFG.me||{}).ln||'E')[0])}</button></div>
  <section class="mx-hero"><img class="mx-lg" src="modern/cougars.webp" alt=""><p class="mx-date">Week ${Q.weeks[T.w].n}, ${esc(Q.short)}</p><h1>${esc(lab)}</h1><p class="mx-sub">${esc(pl?pl[0]:low(Q.name))}</p><div class="mx-act">${btn}${!skip&&!done&&!exc?`<button class="mx-b g" data-excuse>Can't lift today</button>`:''}</div>
  <div class="mx-facts"><div><b>${L.n?L.n+' things':'Rest'}</b><span>${L.n?'to check off':'no lift here'}</span></div><div><b>${dn} of ${need}</b><span>days done this week</span></div><div><b>${st.cur} day${st.cur===1?'':'s'}</b><span>streak, best is ${st.best}</span></div></div></section>`;
  h+=`<div class="mx-pick"><p>Pick your day. Any order is fine.</p>${weekChips(T)}</div>`;
  if(caps.length) h+=`<button class="capcall" data-opencap="${caps[0]}"><div class="mcap"></div><div><b>${caps.length} capsule${caps.length>1?'s':''} ready</b><small>You finished a full week. Tap to open.</small></div>${I.fwd}</button>`;
  if(skip) h+=`<div class="note warn"><b>No workout here</b>${esc(skip)}</div>`;
  if(Q.callout&&T.w===0) h+=`<div class="note"><b>Coach note</b>${esc(Q.callout)}</div>`;
  const g=nextUp();
  h+=`<div class="mx-grid"><div class="mx-main">${L.h?`<section class="mx-card"><div class="mx-h"><h2>Today's lifts</h2><span>${L.done} of ${L.n} done</span></div>${L.h}</section>`:''}</div><aside class="mx-side">
   <section class="mx-card"><div class="mx-h"><h3>Why this phase</h3><span>Phase ${Q.n}</span></div><p class="mx-m">${esc(pl?pl[1]:low(Q.purpose))}</p></section>
   <button class="mx-card mx-xp" data-levels><div class="mx-h"><h3>${esc(xp.name)}</h3><span>${fmt(xp.xp)} XP</span></div><div class="mx-bar"><i style="width:${Math.round(xpPct*100)}%"></i></div><p class="mx-m">${xp.next?`${fmt(xp.next-xp.xp)} more to reach ${esc(xp.nextName)}`:'Top level'}</p></button>
   ${pulseCard(true)}<div class="mx-two">${quickBtns()}</div>
   ${g?`<button class="mx-card mx-game" data-nav="season"><div class="mx-h"><h3>Next game</h3><span>${Math.round((g[0]-today0())/864e5)} days</span></div><p class="mx-m">${esc(g[1].t||g[1].opp||'')}, ${esc(nice(g[0]))}</p></button>`:''}
   ${installCard()}<section class="mx-card"><div class="mx-h"><h3>Team feed</h3><button data-nav="team">See all</button></div>${feedHTML(4)}</section></aside></div></div>`;
  return h;
  }catch(e){ console.warn('modern today',e); return old(); }
};
document.addEventListener('click',e=>{ const b=e.target.closest('[data-mxstep]'); if(!b) return; const T=curT(), i=+b.dataset.mxstep; startWorkout(T.p,T.w,T.d); const go=()=>{ if(WO){ WO.i=i; woRender(); } else if(tries++<240) setTimeout(go,250); }; let tries=0; go(); });
/* the season opens on this week instead of August */
const si=seasonInit; seasonInit=function(){ const r=si.apply(this,arguments); const b=document.querySelector('[data-gotoday]'); if(b) setTimeout(()=>{ const s=document.scrollingElement.style; s.scrollBehavior='auto'; b.click(); },60); return r; };
render();
})();
