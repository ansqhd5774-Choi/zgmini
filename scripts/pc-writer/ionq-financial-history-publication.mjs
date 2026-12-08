// #1883: separate IONQ history key and ledger; reuse the existing Writer cycle.
import fs from 'node:fs';
import path from 'node:path';
import {read,save} from './d1.mjs';
import {fiscalCalendar} from '../../lib/company-fiscal-calendar.mjs';
import {readIonqFinancialHistory,readCompanyFinancialHistory} from '../../lib/ionq-financial-history-source.mjs';
import {companyHistoryNamespace,projectPublishedCompanyHistory,parsePublishedCompanyHistory} from '../../lib/ionq-financial-history-public.mjs';
const IONQ=Object.freeze({status:'RESOLVED',ticker:'IONQ',exchange:'NYSE',cik:'0001824920',securityKey:'NYSE|IONQ',issuerKey:'SEC:0001824920'});
const SELECT='SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=?';
const INSERT='INSERT INTO market_public_snapshots_v1(snapshot_key,body,stored_at) VALUES(?,?,?) ON CONFLICT(snapshot_key) DO NOTHING';
const UPDATE='UPDATE market_public_snapshots_v1 SET body=?,stored_at=? WHERE snapshot_key=? AND body=? AND stored_at=?';
const result=(status,d1Writes=0)=>({status,d1Writes,providerCalls:0});
function fingerprint(file){
 const s=fs.lstatSync(file);
 if(!s.isFile()||s.isSymbolicLink())throw Error('IONQ_HISTORY_ARCHIVE_UNSAFE');
 return JSON.stringify([s.size,s.mtimeMs,s.ctimeMs,s.ino,s.dev]);
}
const groups=['quarterly','annual','cumulative','points'];
const slots=body=>new Map(body.series.flatMap(s=>groups.flatMap(k=>s[k].map(p=>[JSON.stringify([s.id,k,p.start,p.end]),p]))));
function preservesHistory(next,prior,legacy,priorContext){
 // A source archive must not remove already published valid overlapping observations.
 // Rolling out the oldest year is permitted only with a new reporting-period anchor.
 const current=slots(next),firstYear=String(Number(next.asOf.slice(0,4))-3);
 for(const [key,p] of slots(prior)){
  if(p.value===null)continue;
  const q=current.get(key);
  if(!q){
   const [id,k]=JSON.parse(key);
   if(p.end.slice(0,4)<firstYear)continue;
   if(['quarterly','cumulative'].includes(k)){
    const fiscalYear=legacy?Number(p.end.slice(0,4)):priorContext?.reportedPeriods===null?fiscalCalendar(priorContext.fiscalYearEnd)?.period(p.end)?.fiscalYear:priorContext?.reportedPeriods?.find(x=>x.end===p.end)?.fiscalYear;
    if(fiscalYear===Number(firstYear))continue;
   }
   if(!id)return false;
   return false;
  }
  if(q.value===null)return false;
  // A changed value requires a strictly later filing, not a later clock.
  if(q.value!==p.value){
   const last=xs=>xs.map(s=>s.filed).sort().at(-1);
   if(last(q.sources)<=last(p.sources))return false;
  }
 }
 return true;
}
// Caller supplies a resolved identity and verified fiscal metadata. This function
// is not registered for new companies by this change; existing Writer stays single-owner.
export async function publishStoredCompanyHistory({pcHome,remote,coreDb,now=Date.now(),identity,fiscalYearEnd,prepare}={}){
 const ns=companyHistoryNamespace(identity);
 if(!fiscalCalendar(fiscalYearEnd))throw Error('COMPANY_HISTORY_FISCAL_CALENDAR_REQUIRED');
 if(ns.legacy&&fiscalYearEnd!=='1231')throw Error('COMPANY_HISTORY_FISCAL_CALENDAR_REQUIRED');
 const load=prepare??(ns.legacy?readIonqFinancialHistory:(archive,asOf)=>readCompanyFinancialHistory(archive,asOf,identity,{fiscalYearEnd,includePeriodContext:true}));
 if(!path.isAbsolute(pcHome??'')||!remote?.query||!remote?.request||!coreDb||!Number.isSafeInteger(now)||now<1)throw Error('IONQ_HISTORY_ARGUMENTS_INVALID');
 const asOf=new Date(now).toISOString().slice(0,10);
 const ledger=path.join(pcHome,ns.ledgerName);
 const archive=path.join(pcHome,'manual-input','e1-r5','incoming','companyfacts.zip');
 const getRow=async()=>{
  const rows=(await remote.query(coreDb,SELECT,[ns.key])).results;
  if(!Array.isArray(rows)||rows.length>1)throw Error('IONQ_HISTORY_READBACK_INVALID');
  return rows[0]??null;
 };
 const parse=(row,context)=>{
  if(!row||!Number.isSafeInteger(Number(row.stored_at))||Number(row.stored_at)<1||Number(row.stored_at)>now)return null;
  try{
   const body=JSON.parse(row.body),parsed=parsePublishedCompanyHistory(body,asOf,identity);
   if(!parsed||!ns.legacy&&(!context||parsed.fiscalYearEnd!==context.fiscalYearEnd||JSON.stringify(parsed.reportedPeriods)!==JSON.stringify(context.reportedPeriods===null?null:context.reportedPeriods?.map(p=>({fiscalYear:p.fiscalYear,quarter:p.quarter,fyStart:p.fyStart,quarterStart:p.quarterStart,end:p.end})).sort((a,b)=>a.end.localeCompare(b.end)))))return null;
   return parsed;
  }catch{return null;}
 };
 let prior=fs.existsSync(ledger)?read(ledger):null;
 const legacyContext={fiscalYearEnd:'1231'};
 // Preserve the exact historical fiscal context for readback, even if the next
 // extraction changes it. A missing/mismatched context must fail closed.
 const validContext=c=>c&&typeof c.fiscalYearEnd==='string'&&Object.hasOwn(c,'reportedPeriods');
 const priorContext=ns.legacy?legacyContext:prior?.periodContext;
 const stamp=fields=>ns.legacy?fields:{...fields,namespace:ns.key,sourceFiscalYearEnd:fiscalYearEnd,periodContext:fields.periodContext??priorContext??null};
 if(!ns.legacy&&prior&&prior.namespace!==ns.key)return result('LEDGER_NAMESPACE_MISMATCH');
 if(prior?.status==='SUBMITTING'){
  const row=await getRow();
  if(!parse(row,priorContext)||row.body!==prior.body||Number(row.stored_at)!==prior.storedAt)return result('OUTCOME_UNKNOWN_PRESERVED');
  save(ledger,{...prior,status:'VERIFIED'});
  return result('RECONCILED');
 }
 if(!fs.existsSync(archive))return result('SKIPPED_SOURCE_MISSING');
 const archiveFingerprint=fingerprint(archive);
 if(['VERIFIED','UNCHANGED','REMOTE_NEWER_PRESERVED','SKIPPED_NOT_READY','CONFLICT_PRESERVED'].includes(prior?.status)&&prior.archiveFingerprint===archiveFingerprint&&(ns.legacy||prior.sourceFiscalYearEnd===fiscalYearEnd))return result('UNCHANGED_SOURCE');
 const candidate=load(archive,asOf);
 if(fingerprint(archive)!==archiveFingerprint)return result('SKIPPED_SOURCE_CHANGED');
 const context=ns.legacy?legacyContext:candidate?.periodContext;
 const next=candidate?.status==='CANDIDATE'&&(ns.legacy||validContext(context)&&context.fiscalYearEnd===fiscalYearEnd)?projectPublishedCompanyHistory(candidate,asOf,identity,context):null;
 if(!next){save(ledger,stamp({status:'SKIPPED_NOT_READY',archiveFingerprint}));return result('SKIPPED_NOT_READY');}
 const before=await getRow();
 if(before){
  const current=ns.legacy||validContext(priorContext)?parse(before,priorContext):null;
  if(!current)return result('REMOTE_INVALID_PRESERVED');
  const a=next.anchor,b=current.anchor;
  if(a.periodEnd<b.periodEnd||a.filed<b.filed||next.asOf<current.asOf){
   save(ledger,stamp({status:'REMOTE_NEWER_PRESERVED',archiveFingerprint}));return result('REMOTE_NEWER_PRESERVED');
  }
  // Never rewrite on a date-only change, or replace same-period data with weaker history.
  if(JSON.stringify(next.series)===JSON.stringify(current.series)&&(ns.legacy||next.fiscalYearEnd===current.fiscalYearEnd&&JSON.stringify(next.reportedPeriods)===JSON.stringify(current.reportedPeriods))){
   save(ledger,stamp({status:'UNCHANGED',archiveFingerprint}));return result('UNCHANGED');
  }
  const newerAnchor=a.periodEnd>b.periodEnd||a.filed>b.filed;
  if(!newerAnchor||!preservesHistory(next,current,ns.legacy,priorContext)){
   save(ledger,stamp({status:'CONFLICT_PRESERVED',archiveFingerprint}));return result('CONFLICT_PRESERVED');
  }
 }
 const body=JSON.stringify(next);
 const pending=stamp({status:'SUBMITTING',archiveFingerprint,storedAt:now,body,...(!ns.legacy?{periodContext:context}:{})});
 save(ledger,pending);
 const batch=before?[{sql:UPDATE,params:[body,now,ns.key,before.body,Number(before.stored_at)]}]:[{sql:INSERT,params:[ns.key,body,now]}];
 try{await remote.request(coreDb,batch);}catch{/* reconcile only by exact readback */}
 const after=await getRow();
 if(!parse(after,context)||after.body!==body||Number(after.stored_at)!==now)return result('OUTCOME_UNKNOWN_PRESERVED');
 save(ledger,{...pending,status:'VERIFIED'});return result('VERIFIED',1);
}

export async function publishStoredIonqHistory(options={}){
 return publishStoredCompanyHistory({...options,identity:IONQ,fiscalYearEnd:'1231'});
}
