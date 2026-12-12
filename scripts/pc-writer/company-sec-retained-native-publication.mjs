// #1883: retained SEC publication only, under the existing Writer/Core lease.
// No provider calls, collection scope changes, new scheduler or DB schema.
import fs from 'node:fs';
import path from 'node:path';
import {inspectRetainedCompanyRegistry} from './company-stored-registry-readonly.mjs';
import {selectRegisteredCompanyWork} from '../../lib/company-registered-work.mjs';
import {companySubmissionsNamespace} from '../../lib/ionq-submissions-public.mjs';
import {createCompanySubmissionsPublicationStore} from './company-submissions-publication-store.mjs';
import {publishCompanySubmissionsEffects} from './company-submissions-publication.mjs';
import {publishStoredCompanyDirectory} from './company-directory-publication-store.mjs';
import {selectFairRpoWork,advanceRpoState,recoveryOnlyRemote} from './company-rpo-fair-work-r2.mjs';
import {createCompanyRpoRuntimeBudget} from './company-rpo-runtime-budget.mjs';

const initial=()=>({cursors:{pending:null,normal:null},nextGroup:'pending'});
const schema='ZGMINI_COMPANY_SUBMISSIONS_PUBLICATION_LEDGER_V1';
const accepted=new Set(['VERIFIED','RECONCILED','UNCHANGED','REMOTE_NEWER_PRESERVED']);
const readPrevious=base=>{
 try{return JSON.parse(fs.readFileSync(path.join(base,'local-writer-last-run.json'),'utf8'));}
 catch(e){if(e.code==='ENOENT')return null;throw e;}
};
export function restoreSecPublicationRotation(report){
 const r=report?.companySecRetained?.rotation;
 if(!r)return initial();
 if(!['pending','normal'].includes(r.nextGroup))throw Error('SEC_ROTATION_INVALID');
 for(const g of ['pending','normal']){
  const c=r.cursors?.[g];
  if(c!==null&&(typeof c!=='string'||!c.length||c.length>512))throw Error('SEC_CURSOR_INVALID');
 }
 return {cursors:{pending:r.cursors.pending,normal:r.cursors.normal},nextGroup:r.nextGroup};
}
export function preserveSecPublicationRotation(base,report){
 if(report.companySecRetained?.rotation)return;
 const previous=readPrevious(base);
 if(previous?.companySecRetained?.rotation)report.companySecRetained={...(report.companySecRetained??{status:'NOT_EXECUTED',d1Writes:0,providerCalls:0}),rotation:restoreSecPublicationRotation(previous)};
}
export async function publishNativeCompanySecRetained({
 base,remote,coreDb,now=Date.now(),enabled=false,
 runtimeBudget=createCompanyRpoRuntimeBudget(),
 directoryBudget=createCompanyRpoRuntimeBudget({maxItems:1})
}={}){
 if(enabled!==true)return {status:'DISABLED',d1Writes:0,providerCalls:0};
 let rotation=restoreSecPublicationRotation(readPrevious(base));
 const {registry,summary}=inspectRetainedCompanyRegistry({base,now});
 const eligible=registry.securities.filter(i=>['NASDAQ','NYSE'].includes(i.exchange));
 const {publication:approved}=selectRegisteredCompanyWork({registry,approvedCollection:[],approvedPublication:eligible});
 const pending=[],normal=[],blocked=[],names=new Set();
 const storeFor=identity=>createCompanySubmissionsPublicationStore({pcHome:base,target:path.join(base,'manual-input','e1-r5','incoming','submissions','CIK'+identity.cik+'.json'),identity,now});
 for(const identity of approved){
  const {key,ledgerName}=companySubmissionsNamespace(identity);
  names.add(ledgerName);
  let ledger;
  try{ledger=storeFor(identity).readLedger();}
  catch{blocked.push({key,reason:'LEDGER_READ_FAILED'});continue;}
  if(ledger&&(ledger.schema!==schema||ledger.key!==key||!['SUBMITTING','VERIFIED','UNCHANGED','REMOTE_NEWER_PRESERVED'].includes(ledger.status))){
   blocked.push({key,reason:'LEDGER_INVALID'});continue;
  }
  (ledger?.status==='SUBMITTING'?pending:normal).push({key,identity});
 }
 const unresolvedLedgerCount=fs.readdirSync(base).filter(n=>/^company-submissions-.*-publication-ledger\.json$/.test(n)&&!names.has(n)).length;
 const {selected}=selectFairRpoWork({pending,normal,...rotation,limit:20});
 const results=[],ready=[];
 let stopped=null,unknown=false,confirmedWrites=0;
 for(const item of selected){
  const denied=runtimeBudget.admit();
  if(denied){stopped=denied;break;}
  const {identity,key,recoveryOnly}=item;
  let publication;
  try{
   const store=storeFor(identity);
   publication=await publishCompanySubmissionsEffects({
    ...store,identity,coreDb,now,remote:recoveryOnly?recoveryOnlyRemote(remote):remote,
    readSource:()=>{
     if(recoveryOnly)throw Error('SEC_RECOVERY_SOURCE_FORBIDDEN');
     const s=store.readSource();
     return s&&s.sha256!==identity.sourceSha256?{doc:null,sha256:s.sha256}:s;
    }
   });
  }catch{publication={status:'SUBMISSIONS_PUBLICATION_UNVERIFIED',d1Writes:null,providerCalls:0};}
  rotation=advanceRpoState(rotation,item);
  results.push({key,securityKey:identity.securityKey,recoveryOnly,publication});
  if(accepted.has(publication.status))ready.push(identity);
  if(publication.d1Writes===null){
   unknown=true;
   if(!recoveryOnly){stopped='PUBLICATION_OUTCOME_UNKNOWN';break;}
  }else confirmedWrites+=publication.d1Writes;
  if(publication.status==='REMOTE_READ_UNVERIFIED'){stopped=publication.status;break;}
 }
 // Directory is additive, and only actual D1 readback of successful items
 // can add identities. Revisit every candidate so incomplete directory
 // reconciliation never loses the registration opportunity.
 let directory={status:'NO_APPROVED_SCOPE',d1Writes:0,providerCalls:0};
 if(ready.length){
  const denied=directoryBudget.admit();
  if(denied)directory={status:'DEFERRED_RUNTIME_BUDGET',reason:denied,d1Writes:0,providerCalls:0};
  else{
   try{directory=await publishStoredCompanyDirectory({pcHome:base,approvedPublication:ready,remote,coreDb,now,incremental:true});}
   catch{directory={status:'DIRECTORY_PUBLICATION_UNVERIFIED',d1Writes:null,providerCalls:0};}
  }
 }
 if(directory.d1Writes===null)unknown=true;else confirmedWrites+=directory.d1Writes;
 const remainingInSweep=pending.length+normal.length-results.length;
 const incomplete=unknown||blocked.length>0||unresolvedLedgerCount>0||
  results.some(x=>!accepted.has(x.publication.status))||
  !['NO_APPROVED_SCOPE','VERIFIED','UNCHANGED','RECONCILED'].includes(directory.status);
 return {status:incomplete?'PARTIAL':remainingInSweep||stopped?'BATCH_COMPLETE':'SWEEP_COMPLETE',
  eligible:approved.length,registryCounts:summary.counts,listingStatusVerified:false,
  selected:selected.length,processed:results.length,remainingInSweep,
  pending:pending.length,blocked,unresolvedLedgerCount,stopped,rotation,
  directory,results,budget:runtimeBudget.snapshot(),directoryBudget:directoryBudget.snapshot(),
  d1Writes:unknown?null:confirmedWrites,confirmedWrites,providerCalls:0};
}
