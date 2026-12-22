import {createHash} from 'node:crypto';
import {CREDIT_MACRO_GROUPS,CREDIT_MACRO_SERIES,CREDIT_MACRO_FRED_IDS,CREDIT_MACRO_METHOD} from '../../lib/credit-macro-registry.mjs';
import {parseOfrFsi,parseEbp,parseTreasuryCmt,parseCreditMacroFred} from '../../lib/credit-macro-parsers.mjs';
import {parseCreditMacroHqm} from './credit-macro-hqm.mjs';
import {creditMacroStore} from './credit-macro-store.mjs';
import {buildCreditMacroSnapshot} from '../../lib/credit-macro-derived.mjs';

const ROOT='https://home.treasury.gov';
export const CREDIT_MACRO_ENDPOINTS=Object.freeze({ofr:'https://www.financialresearch.gov/financial-stress-index/data/fsi.csv',ebp:'https://www.federalreserve.gov/econres/notes/feds-notes/ebp_csv.csv',hqmAverage:ROOT+'/system/files/226/hqm_qh_pars.xls',hqmEndMonth:ROOT+'/system/files/226/hqmeom_qh_pars.xls'});
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export function creditMacroCmtUrl(year){if(!Number.isInteger(year)||year<1990||year>2100)throw Error('CREDIT_MACRO_YEAR_INVALID');return ROOT+'/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value='+year;}
async function responseBytes(url,fetchImpl){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);let reader;
 try{
  const r=await Reflect.apply(fetchImpl,globalThis,[url,{signal:controller.signal,redirect:'manual'}]);
  if(r.status!==200)throw Error('CREDIT_MACRO_HTTP_'+r.status);
  if(Number(r.headers.get('content-length'))>4_000_000)throw Error('CREDIT_MACRO_BODY_LIMIT');
  reader=r.body?.getReader();if(!reader)throw Error('CREDIT_MACRO_BODY_MISSING');const chunks=[];let size=0;
  for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>4_000_000)throw Error('CREDIT_MACRO_BODY_LIMIT');chunks.push(value);}
  return Buffer.concat(chunks);
 }catch(e){if(controller.signal.aborted)throw Error('CREDIT_MACRO_TIMEOUT');throw e;}
 finally{clearTimeout(timer);try{await reader?.cancel();}catch{}}
}
export function creditMacroSlot(schedule,groups,now){
 const kst=new Date(now+9*3600000),date=kst.toISOString().slice(0,10),hour=kst.getUTCHours();
 if(!schedule)return {date,slot:hour>=7?'PRIMARY':'BOOTSTRAP'};
 if(hour>=7&&schedule.primaryDate!==date)return {date,slot:'PRIMARY'};
 const retry=Object.values(groups).some(g=>['SOURCE_FAILED','STALE','PARTIAL'].includes(g?.status));
 if(hour>=9&&schedule.primaryDate===date&&schedule.retryDate!==date&&retry)return {date,slot:'RETRY'};
 return null;
}
async function fredRows(id,{key,asOf,fetchImpl}){
 if(!CREDIT_MACRO_FRED_IDS.includes(id)||typeof key!=='string'||!key.trim())throw Error('CREDIT_MACRO_FRED_CONFIGURATION_MISSING');
 const all=[];let count=null;
 for(let offset=0;offset<40000;offset+=10000){
  const u=new URL('https://api.stlouisfed.org/fred/series/observations');
  u.search=new URLSearchParams({series_id:id,api_key:key,file_type:'json',units:'lin',sort_order:'asc',observation_end:asOf,limit:'10000',offset:String(offset)});
  const p=JSON.parse((await responseBytes(u,fetchImpl)).toString('utf8'));
  if(!Number.isSafeInteger(p.count)||p.count<1||p.count>40000||p.offset!==offset||p.limit!==10000||(count!==null&&p.count!==count)||!Array.isArray(p.observations)||p.observations.length!==Math.min(10000,p.count-offset))throw Error('CREDIT_MACRO_FRED_PAGE_INVALID');
  count=p.count;all.push(...parseCreditMacroFred(p,id,asOf));if(offset+10000>=count)return all;
 }
 throw Error('CREDIT_MACRO_FRED_PAGE_LIMIT');
}

// Runs inside the existing single Core lifecycle. No new Task/Runner/cron.
// 07:00/09:00 KST are persisted eligibility slots: the next existing Core cycle
// executes them, allowing an active Core to finish without overlap or restart.
export async function collectCreditMacro({db,env={},fetchImpl=globalThis.fetch,now=Date.now(),historyBudgetMs=45000}={}){
 const originalFetch=fetchImpl,deadline=Date.now()+90000;
 fetchImpl=async(u,init={})=>{
  const remaining=deadline-Date.now();if(remaining<=0)throw Error('CREDIT_MACRO_CYCLE_BUDGET_EXHAUSTED');
  const timeout=AbortSignal.timeout(Math.min(20000,remaining)),signal=init.signal?AbortSignal.any([init.signal,timeout]):timeout;
  return Reflect.apply(originalFetch,globalThis,[u,{...init,signal}]);
 };
 const store=await creditMacroStore(db),asOf=new Date(now).toISOString().slice(0,10),year=Number(asOf.slice(0,4));
 const groups=Object.fromEntries(await Promise.all(Object.keys(CREDIT_MACRO_GROUPS).map(async id=>{
  const meta=await store.meta(id);
  if(meta?.status==='READY'&&meta.observationDate&&(Date.parse(asOf)-Date.parse(meta.observationDate))/86400000>CREDIT_MACRO_GROUPS[id].maxAgeDays)meta.status='STALE';
  return [id,meta];
 })));
 const schedule=await store.meta('__schedule__'),slot=creditMacroSlot(schedule,groups,now);
 let calls=0;const request=async u=>{calls++;return responseBytes(u,fetchImpl);};
 if(slot){
  // The Core lease supplies single execution ownership. Persist the slot before I/O.
  const next={...schedule,lastRunAt:new Date(now).toISOString(),...(slot.slot==='PRIMARY'?{primaryDate:slot.date}:{}),...(slot.slot==='RETRY'?{retryDate:slot.date}:{})};
  await store.setMeta('__schedule__',next,now);
  for(const group of Object.keys(CREDIT_MACRO_GROUPS)){
   if(slot.slot==='RETRY'&&!['SOURCE_FAILED','STALE','PARTIAL'].includes(groups[group]?.status))continue;
   try{
    let rows;const digests=[];
    const get=async url=>{const b=await request(url);digests.push(sha(b));return b;};
    if(group==='ofr')rows=parseOfrFsi((await get(CREDIT_MACRO_ENDPOINTS.ofr)).toString('utf8'),asOf);
    if(group==='ebp')rows=parseEbp((await get(CREDIT_MACRO_ENDPOINTS.ebp)).toString('utf8'),asOf);
    if(group==='cmt')rows=parseTreasuryCmt((await get(creditMacroCmtUrl(year))).toString('utf8'),asOf);
    if(group==='hqm'){
     rows=[...parseCreditMacroHqm(await get(CREDIT_MACRO_ENDPOINTS.hqmAverage),'AVG',asOf),...parseCreditMacroHqm(await get(CREDIT_MACRO_ENDPOINTS.hqmEndMonth),'EOM',asOf)];
     const start=1984+Math.floor((year-1984)/5)*5,end=start+4;
     const suffix=n=>String(n%100).padStart(2,'0');
     rows.push(...parseCreditMacroHqm(await get(ROOT+'/system/files/226/hqm_'+suffix(start)+'_'+suffix(end)+'.xls'),'SPOT',asOf));
    }
    if(['cp','iorb','h8','sloos'].includes(group)){
     rows=[];for(const id of CREDIT_MACRO_FRED_IDS.filter(id=>CREDIT_MACRO_SERIES[id].group===group)){
      const part=await fredRows(id,{key:env.FRED_API_KEY,asOf,fetchImpl:async(u,init)=>{calls++;return Reflect.apply(fetchImpl,globalThis,[u,init]);}});rows.push(...part);digests.push(sha(JSON.stringify(part)));
     }
    }
    groups[group]=await store.saveGroup(group,rows,{sourceAsOfDate:asOf,responseSha256:sha(digests.join(':')),historyMode:'CURRENT_VINTAGE_ONLY'},now);
   }catch(error){
    const code=/^CREDIT_MACRO_[A-Z0-9_]{1,75}$/.test(error?.message??'')?error.message:'CREDIT_MACRO_SOURCE_FAILED';
    groups[group]={...groups[group],status:'SOURCE_FAILED',lastAttemptAt:new Date(now).toISOString(),code};
    await store.setMeta(group,groups[group],now);
   }
  }
 }
 // Bounded, resumable official CMT history. Checkpoint only after a committed year.
 let history=await store.meta('__cmt_history__')??{nextYear:1990,status:'BACKLOG'};
 const historyPending=history.nextYear<year;
 if(history.nextYear<year){
  const deadline=Date.now()+historyBudgetMs;
  for(let n=0;n<40&&history.nextYear<year&&Date.now()<deadline;n++){
   try{
    const bytes=await request(creditMacroCmtUrl(history.nextYear)),rows=parseTreasuryCmt(bytes.toString('utf8'),asOf);
    // History inserts must not replace current source freshness metadata.
    await store.saveGroup('cmt',rows,{sourceAsOfDate:asOf,responseSha256:sha(bytes),historyMode:'CURRENT_VINTAGE_ONLY'},now,{updateMetadata:false});
    history={nextYear:history.nextYear+1,status:'BACKLOG'};await store.setMeta('__cmt_history__',history,now);
   }catch{history={...history,status:'BACKLOG',code:'CREDIT_MACRO_CMT_HISTORY_INCOMPLETE'};await store.setMeta('__cmt_history__',history,now);break;}
  }
 }
 if(history.nextYear>=year){history={...history,status:'COMPLETE'};await store.setMeta('__cmt_history__',history,now);}
 if(!slot&&!historyPending)return {status:'NOT_DUE',providerRequests:calls};
 const snapshot=buildCreditMacroSnapshot({rows:await store.rows(),groups,now,history});
 const kstDate=new Date(now+9*3600000).toISOString().slice(0,10);
 const oldQuality=await store.meta('__quality__');
 const days=oldQuality?.methodologyVersion===CREDIT_MACRO_METHOD?oldQuality.days:[];
 const today=days.find(d=>d.date===kstDate)??{date:kstDate,primaryObserved:false,errorObserved:false};
 today.primaryObserved ||=slot?.slot==='PRIMARY';
 today.errorObserved ||=snapshot.datasets.some(d=>d.status==='SOURCE_FAILED');
 today.ready=snapshot.status==='READY'&&history.status==='COMPLETE';
 const updated=[...days.filter(d=>d.date!==kstDate),today].sort((a,b)=>a.date.localeCompare(b.date)).slice(-14);
 let consecutive=0,previousDate=null;
 for(const d of updated.filter(d=>d.primaryObserved).reverse()){
  if(!d.ready||d.errorObserved||(previousDate&&(Date.parse(previousDate)-Date.parse(d.date))/86400000!==1))break;
  consecutive++;previousDate=d.date;
 }
 const lastPrimary=updated.findLast(d=>d.primaryObserved);
 if(!lastPrimary||(Date.parse(kstDate)-Date.parse(lastPrimary.date))/86400000>1)consecutive=0;
 const quality={methodologyVersion:CREDIT_MACRO_METHOD,days:updated,consecutiveSuccessfulDays:consecutive,requiredDays:3,verified:consecutive>=3};
 await store.setMeta('__quality__',quality,now);
 snapshot.operationalValidation={consecutiveSuccessfulDays:consecutive,requiredDays:3,verified:quality.verified};
 await store.saveDerived(snapshot.derived,snapshot.methodologyVersion,now);
 await store.setMeta('__projection__',{body:snapshot,storedAt:now},now);
 return {status:snapshot.status,providerRequests:calls,datasets:snapshot.datasets.filter(d=>d.status==='READY').length,totalDatasets:8,historyStatus:history.status,slot:slot?.slot??'HISTORY_RESUME'};
}
