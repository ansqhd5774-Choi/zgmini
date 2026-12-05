// Isolated design prototype, not an installed collector or alert implementation.
// Existing raw receipts remain immutable. Only verified, ordered, identical
// logical-request attempts can prove recovery. No URL/key/body in output.
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const code=s=>typeof s==='string'&&(/^[1-5][0-9]{2}$/.test(s)||['TIMEOUT','NETWORK_ERROR','UNKNOWN'].includes(s));
const outcome=s=>/^2[0-9]{2}$/.test(s)||s==='304'?'OK':/^[45][0-9]{2}$/.test(s)||['TIMEOUT','NETWORK_ERROR'].includes(s)?'FAILED':'UNKNOWN';
const id=s=>typeof s==='string'&&/^[a-zA-Z0-9_.:-]{1,128}$/.test(s);
const time=n=>Number.isSafeInteger(n)&&n>0;
const evidenceKey=r=>JSON.stringify([r.endpoint,r.request,r.run,r.attempt]);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const MAX_ATTEMPTS=16000;
export function reduceRequestAttempts(rows,{now,complete=true}={}){
 if(!time(now)||!Array.isArray(rows)||rows.length>MAX_ATTEMPTS||complete!==true)return {status:'UNVERIFIED',requests:[],raw:null};
 const unique=new Map(),groups=new Map(),conflicts=new Set();
 for(const r of rows){
  if(!plain(r)||!id(r.endpoint)||!id(r.request)||!id(r.run)||!Number.isSafeInteger(r.attempt)||r.attempt<1||!time(r.at)||r.at>now||!code(r.status)||!['FETCH','BODY'].includes(r.phase))return {status:'UNVERIFIED',requests:[],raw:null};
  const k=evidenceKey(r),g=JSON.stringify([r.endpoint,r.request,r.run]);
  // A single final transport result per actual attempt. Body success is not
  // a second request; use a collector-owned terminal receipt, not stream proxy.
  const clean={endpoint:r.endpoint,request:r.request,run:r.run,attempt:r.attempt,at:r.at,status:r.status,phase:r.phase};
  if(unique.has(k)){if(!same(unique.get(k),clean))conflicts.add(g);continue;}
  unique.set(k,clean);const list=groups.get(g)??[];list.push(clean);groups.set(g,list);
 }
 const raw={ok:0,failed:0,unknown:0,total:unique.size};
 for(const r of unique.values()){const o=outcome(r.status);raw[o==='OK'?'ok':o==='FAILED'?'failed':'unknown']++;}
 const requests=[];
 for(const [g,list] of groups){
  list.sort((a,b)=>a.attempt-b.attempt);
  const last=list.at(-1),first=list[0];
  const ordered=!conflicts.has(g)&&list.every((r,i)=>r.attempt===i+1&&(i===0||r.at>=list[i-1].at));
  const definitive=list.filter(r=>outcome(r.status)!=='UNKNOWN').at(-1);
  const terminal=ordered&&definitive?outcome(definitive.status):'UNKNOWN';
  // Unknown later attempt cannot manufacture recovery; preserve previously
  // observed failure if no subsequent definitive OK is present.
  requests.push({endpoint:first.endpoint,request:first.request,run:first.run,at:last.at,verdict:terminal,rawFailure:list.some(r=>outcome(r.status)==='FAILED'),recovered:terminal==='OK'&&list.some(r=>outcome(r.status)==='FAILED'),conflict:!ordered});
 }
 requests.sort((a,b)=>a.endpoint.localeCompare(b.endpoint)||a.request.localeCompare(b.request)||a.run.localeCompare(b.run));
 return {status:conflicts.size||requests.some(r=>r.conflict)?'PARTIAL':'VERIFIED',requests,raw};
}
// Only successful read of prior state is allowed to produce a replacement.
// ENOENT is initial state only if the caller independently knows this is new.
export function nextAlertState(prior,assessment,{readStatus='OK',now,initial=false}={}){
 if(!time(now)||!(readStatus==='OK'&&plain(prior)&&plain(prior.active)&&plain(prior.seen)||readStatus==='MISSING'&&initial===true))return {status:'PRESERVE',state:prior,notify:[]};
 const before=prior??{active:{},seen:{}},active={...before.active},seen={...before.seen};
 if(!assessment||assessment.status!=='VERIFIED')return {status:'PRESERVE',state:prior,notify:[]};
 const notify=new Set(),latest=new Map();
 for(const r of assessment.requests){
  const k=JSON.stringify([r.endpoint,r.request]);const prev=latest.get(k);
  if(!prev||r.at>prev.at)latest.set(k,r);
  else if(r.at===prev.at&&r.verdict!==prev.verdict)latest.set(k,{...r,verdict:'UNKNOWN'});
 }
 for(const [k,r] of latest){
  const p=seen[k];if(p&&r.at<=p.at||r.verdict==='UNKNOWN')continue;
  seen[k]={at:r.at,verdict:r.verdict};
  if(r.verdict==='FAILED'){if(!active[k])notify.add(k);active[k]={since:active[k]?.since??r.at,at:r.at,endpoint:r.endpoint};}
  else delete active[k];
 }
 return {status:'APPLIED',state:{...before,active,seen},notify:[...notify].filter(k=>active[k]).sort()};
}
// Use only an explicitly existing retry policy and verified failing operation.
// Do not infer it from another host, optional resource, or job-level status.
export function retryDecision({eligible,localQuota,attempt,maxAttempts,withinExistingWindow,confirmedTransient}={}){
 return eligible===true&&confirmedTransient===true&&localQuota===false&&withinExistingWindow===true&&Number.isSafeInteger(attempt)&&attempt>=1&&Number.isSafeInteger(maxAttempts)&&maxAttempts>attempt;
}
// Projection freshness is receipt age, not publication age. Callers supply
// existing approved cohort/age policy; no arbitrary TTL or new public schema.
export function projectRequestGroup(rows,{now,maxAgeMs}={}){
 if(!time(now)||!Number.isSafeInteger(maxAgeMs)||maxAgeMs<1||!Array.isArray(rows)||!rows.length)return 'unknown';
 const known=rows.map(r=>!plain(r)||!time(r.at)||r.at>now||now-r.at>maxAgeMs?'UNKNOWN':r.verdict);
 if(known.includes('FAILED'))return 'failed';
 return known.every(x=>x==='OK')?'normal':'unknown';
}
// UI decision: a stale modal is not the live state. Preserve single ownership,
// never terminate an unrelated process by PID. Actual window lifecycle needs
// a verified owner-aware adapter; this pure function issues no OS actions.
export function warningDecision({stateRead,active,previousActive,windowOwner}={}){
 if(stateRead!=='OK'||!Array.isArray(active)||!Array.isArray(previousActive))return 'PRESERVE';
 if(!active.length)return windowOwner==='VERIFIED_OWNED'?'CLOSE_OWNED':'NONE';
 const fresh=active.some(k=>!previousActive.includes(k));
 if(windowOwner==='VERIFIED_OWNED')return 'UPDATE_OWNED';
 if(windowOwner!=='NONE')return 'PRESERVE';
 return fresh?'OPEN_ONCE':'NONE';
}

const now=200000,base={endpoint:'census-m3',request:'MDM-2026',run:'r1',phase:'FETCH'};
const row=(attempt,status,extra={})=>({...base,attempt,status,at:100000+attempt,...extra});
const assess=(rows,complete=true)=>reduceRequestAttempts(rows,{now,complete});
const verdict=rows=>assess(rows).requests[0]?.verdict;
const empty={active:{},seen:{}};
const state=(old,rows,extra={})=>nextAlertState(old,assess(rows),{now,...extra});
const tests=[
 ['timeout then 200',()=>verdict([row(1,'TIMEOUT'),row(2,'200')])==='OK'],
 ['200 then timeout',()=>verdict([row(1,'200'),row(2,'TIMEOUT')])==='FAILED'],
 ['503 then 200',()=>verdict([row(1,'503'),row(2,'200')])==='OK'],
 ['unknown then 200',()=>verdict([row(1,'UNKNOWN'),row(2,'200')])==='OK'],
 ['timeout then unknown retains failure',()=>verdict([row(1,'TIMEOUT'),row(2,'UNKNOWN')])==='FAILED'],
 ['429 persists',()=>verdict([row(1,'429')])==='FAILED'],
 ['304 normal',()=>verdict([row(1,'304')])==='OK'],
 ['body timeout terminal',()=>verdict([row(1,'TIMEOUT',{phase:'BODY'})])==='FAILED'],
 ['same endpoint different query isolated',()=>{const a=assess([row(1,'TIMEOUT'),row(1,'200',{request:'MTM-2026'})]);return a.requests.length===2&&a.requests.some(r=>r.verdict==='FAILED')&&a.requests.some(r=>r.verdict==='OK')}],
 ['different runs separate',()=>assess([row(1,'TIMEOUT'),row(1,'200',{run:'r2'})]).requests.length===2],
 ['raw failure preserved',()=>{const x=assess([row(1,'TIMEOUT'),row(2,'200')]);return x.raw.failed===1&&x.raw.ok===1&&x.requests[0].recovered}],
 ['order independent input',()=>JSON.stringify(assess([row(1,'TIMEOUT'),row(2,'200')]))===JSON.stringify(assess([row(2,'200'),row(1,'TIMEOUT')]))],
 ['duplicate idempotent',()=>assess([row(1,'TIMEOUT'),row(1,'TIMEOUT')]).raw.total===1],
 ['conflicting duplicate',()=>assess([row(1,'TIMEOUT'),row(1,'200')]).status==='PARTIAL'],
 ['attempt gap',()=>assess([row(2,'200')]).requests[0].verdict==='UNKNOWN'],
 ['time regression',()=>assess([row(1,'TIMEOUT'),row(2,'200',{at:100000})]).status==='PARTIAL'],
 ['incomplete receipt',()=>assess([row(1,'200')],false).status==='UNVERIFIED'],
 ['future receipt',()=>assess([row(1,'200',{at:now+1})]).status==='UNVERIFIED'],
 ['invalid receipt',()=>assess([row(1,'PRIVATE')]).status==='UNVERIFIED'],
 ['no popup recovered same run',()=>state(empty,[row(1,'TIMEOUT'),row(2,'200')]).notify.length===0],
 ['persistent fault one popup',()=>{const a=state(empty,[row(1,'TIMEOUT')]);const b=state(a.state,[row(1,'TIMEOUT',{run:'r2',at:110000})]);return a.notify.length===1&&b.notify.length===0&&Object.keys(b.state.active).length===1}],
 ['no cross-query clearing',()=>{const a=state(empty,[row(1,'TIMEOUT')]);const b=state(a.state,[row(1,'200',{request:'MTM-2026',at:110000})]);return Object.keys(b.state.active).length===1}],
 ['later same logical request recovery',()=>{const a=state(empty,[row(1,'TIMEOUT')]);const b=state(a.state,[row(1,'200',{run:'r2',at:110000})]);return !Object.keys(b.state.active).length}],
 ['read error preserves active',()=>{const a=state(empty,[row(1,'TIMEOUT')]);return state(a.state,[row(1,'200')],{readStatus:'EACCES'}).state===a.state}],
 ['missing not auto reset',()=>nextAlertState(null,assess([]),{readStatus:'MISSING',now}).status==='PRESERVE'],
 ['initial missing explicit',()=>nextAlertState(null,assess([]),{readStatus:'MISSING',initial:true,now}).status==='APPLIED'],
 ['conflict no state change',()=>state(empty,[row(1,'TIMEOUT'),row(1,'200')]).status==='PRESERVE'],
 ['retry scoped no foreign veto',()=>retryDecision({eligible:true,localQuota:false,attempt:1,maxAttempts:2,withinExistingWindow:true,confirmedTransient:true,otherProvider404:true})],
 ['quota no retry',()=>!retryDecision({eligible:true,localQuota:true,attempt:1,maxAttempts:2,withinExistingWindow:true,confirmedTransient:true})],
 ['retry cap',()=>!retryDecision({eligible:true,localQuota:false,attempt:2,maxAttempts:2,withinExistingWindow:true,confirmedTransient:true})],
 ['stale not normal',()=>projectRequestGroup([{at:100,verdict:'OK'}],{now,maxAgeMs:1000})==='unknown'],
 ['unknown mixed not green',()=>projectRequestGroup([{at:now,verdict:'OK'},{at:now,verdict:'UNKNOWN'}],{now,maxAgeMs:1000})==='unknown'],
 ['failure dominates fresh',()=>projectRequestGroup([{at:now,verdict:'OK'},{at:now,verdict:'FAILED'}],{now,maxAgeMs:1000})==='failed'],
 ['owned window closes',()=>warningDecision({stateRead:'OK',active:[],previousActive:['a'],windowOwner:'VERIFIED_OWNED'})==='CLOSE_OWNED'],
 ['unknown PID never closed',()=>warningDecision({stateRead:'OK',active:[],previousActive:['a'],windowOwner:'UNKNOWN'})==='NONE'],
 ['new active opens once',()=>warningDecision({stateRead:'OK',active:['a'],previousActive:[],windowOwner:'NONE'})==='OPEN_ONCE'],
 ['repeat no popup',()=>warningDecision({stateRead:'OK',active:['a'],previousActive:['a'],windowOwner:'NONE'})==='NONE'],
 ['owned window updates',()=>warningDecision({stateRead:'OK',active:['a','b'],previousActive:['a'],windowOwner:'VERIFIED_OWNED'})==='UPDATE_OWNED'],
 ['inputs immutable',()=>{const rows=[row(1,'TIMEOUT'),row(2,'200')],before=JSON.stringify([rows,empty]);state(empty,rows);return before===JSON.stringify([rows,empty])}],
];
export function simulate(){const results=tests.map(([name,fn])=>{try{return {name,pass:fn()===true}}catch(e){return {name,pass:false,error:String(e)}}});return {total:results.length,pass:results.filter(r=>r.pass).length,fail:results.filter(r=>!r.pass)};}
