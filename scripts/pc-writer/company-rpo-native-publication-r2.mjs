import fs from 'node:fs';
import path from 'node:path';
import {selectRpoApprovedWork} from '../../lib/company-rpo-approved-work.mjs';
import {RPO_LEDGER_SCHEMA} from './company-rpo-publication.mjs';

import {
 prepareCommonCompanyRpoWork
} from './company-rpo-common-work.mjs';

import {
 createCompanyRpoLedger,
 publishStoredCompanyRpo
} from './company-rpo-publication-store.mjs';

import {
 companyRpoNamespace
} from '../../lib/company-rpo-public.mjs';

import {
 selectFairRpoWork,
 advanceRpoState,
 recoveryOnlyRemote
} from './company-rpo-fair-work-r2.mjs';

import {
 createCompanyRpoRuntimeBudget
} from './company-rpo-runtime-budget.mjs';

import {
 inspectRetainedCompanyRegistry
} from '../research/company-stored-registry-readonly.mjs';

const stamp=s=>JSON.stringify([
 s.size,s.mtimeMs,s.ctimeMs,
 s.dev,s.ino,s.nlink
]);

export function initialRpoState(){
 return {
  cursors:{pending:null,normal:null},
  nextGroup:'pending'
 };
}

export function restoreRpoState(report){
 const state=report?.companyRpo?.rotation;

 if(!state)return initialRpoState();

 if(!['pending','normal'].includes(
  state.nextGroup
 ))throw Error('RPO_ROTATION_INVALID');

 for(const group of ['pending','normal']){
  const cursor=state.cursors?.[group];

  if(cursor!==null&&
     (typeof cursor!=='string'||
      !cursor.length||
      cursor.length>512))
   throw Error('RPO_CURSOR_INVALID');
 }

 return {
  cursors:{
   pending:state.cursors.pending,
   normal:state.cursors.normal
  },
  nextGroup:state.nextGroup
 };
}

export async function publishNativeCompanyRpo({
 base,remote,coreDb,now=Date.now(),
 enabled=false,
 runtimeBudget=createCompanyRpoRuntimeBudget()
}={}){
 if(enabled!==true)return {
  status:'DISABLED',
  d1Writes:0,providerCalls:0
 };

 const reportPath=path.join(
  base,'local-writer-last-run.json'
 );

 let previous=null;

 try{
  previous=JSON.parse(
   fs.readFileSync(reportPath,'utf8')
  );
 }catch(e){
  if(e.code!=='ENOENT')throw e;
 }

 let rotation=restoreRpoState(previous);

 const {registry}=await inspectRetainedCompanyRegistry({
  base,now
 });

 const eligible=registry.securities.filter(
  i=>['NASDAQ','NYSE'].includes(i.exchange)
 );

 const approved=selectRpoApprovedWork({
  registry,approvedPublication:eligible
 }).publication;

 let work=null;
 let sourceUnavailable=false;

 try{
  work=prepareCommonCompanyRpoWork({
   base,registry,now
  });
 }catch{
  sourceUnavailable=true;
 }

 const archive=path.join(
  base,'manual-input/e1-r5/incoming/companyfacts.zip'
 );

 const sourceMatches=()=>{
  try{
   const s=fs.lstatSync(archive);

   return s.isFile()&&
    !s.isSymbolicLink()&&
    stamp(s)===work.archiveFingerprint;
  }catch{return false;}
 };

 const pending=[];
 const normal=[];
 const blocked=[];
 const expectedNames=new Set();

 for(const identity of approved){
  const {key,ledgerName}=
   companyRpoNamespace(identity);

  if(expectedNames.has(ledgerName))
   throw Error('RPO_DUPLICATE_NAMESPACE');

  expectedNames.add(ledgerName);

  let ledger;

  try{
   ledger=createCompanyRpoLedger({
    pcHome:base,identity
   }).readLedger();
  }catch{
   blocked.push({
    key,reason:'LEDGER_READ_FAILED'
   });
   continue;
  }

  if(ledger&&(
   ledger.schema!==RPO_LEDGER_SCHEMA||
   ledger.key!==key||
   !['SUBMITTING','VERIFIED'].includes(
    ledger.status
   )
  )){
   blocked.push({
    key,reason:'LEDGER_INVALID'
   });
   continue;
  }

  if(ledger?.status==='SUBMITTING'){
   pending.push({key,identity});
  }else if(work?.prepared.has(key)){
   normal.push({key,identity});
  }
 }

 const unresolved=fs.readdirSync(base).filter(
  name=>
   /^company-rpo-.*-publication-ledger\.json$/
    .test(name)&&
   !expectedNames.has(name)
 );

 const selection=selectFairRpoWork({
  pending,normal,...rotation,limit:20
 });

 const results=[];

 let stopped=null;
 let uncertain=false;
 let confirmedWrites=0;

 for(const item of selection.selected){
  if(!item.recoveryOnly&&!sourceMatches()){
   sourceUnavailable=true;
   continue;
  }

  const denied=runtimeBudget.admit();

  if(denied){
   stopped=denied;
   break;
  }

  const {identity,key,recoveryOnly}=item;

  let publication;

  try{
   publication=await publishStoredCompanyRpo({
    pcHome:base,
    identity,
    approvedPublication:[identity],
    remote:recoveryOnly?
     recoveryOnlyRemote(remote):remote,
    coreDb,now,
    prepare:(_archive,asOf,selected)=>{
     if(recoveryOnly)
      throw Error('RECOVERY_PREPARE_FORBIDDEN');

     if(!sourceMatches()||
        asOf!==work.asOf||
        companyRpoNamespace(selected).key!==key)
      throw Error('RPO_SOURCE_CHANGED');

     const candidate=work.prepared.get(key);

     if(!candidate)
      throw Error('RPO_CANDIDATE_MISSING');

     return candidate;
    }
   });
  }catch{
   publication={
    status:'RPO_PUBLICATION_UNVERIFIED',
    d1Writes:null,
    providerCalls:0
   };
  }

  rotation=advanceRpoState(rotation,item);

  results.push({
   key,
   securityKey:identity.securityKey,
   recoveryOnly,
   publication
  });

  if(publication.d1Writes===null){
   uncertain=true;

   if(!recoveryOnly){
    stopped='PUBLICATION_OUTCOME_UNKNOWN';
    break;
   }
  }else{
   confirmedWrites+=publication.d1Writes;
  }

  if([
   'REMOTE_READ_UNVERIFIED',
   'SKIPPED_SOURCE_CHANGED'
  ].includes(publication.status)){
   stopped=publication.status;
   break;
  }
 }

 const accepted=new Set([
  'VERIFIED','UNCHANGED_SOURCE',
  'RECONCILED','UNCHANGED'
 ]);

 const incomplete=
  uncertain||
  Boolean(stopped)||
  blocked.length>0||
  unresolved.length>0||
  sourceUnavailable||
  (work?.counts.errors??0)>0||
  results.some(
   x=>!accepted.has(x.publication.status)
  );

 const remaining=
  pending.length+normal.length-results.length;

 return {
  status:incomplete?'PARTIAL':
   remaining?'BATCH_COMPLETE':'COMPLETE',
  counts:work?.counts??null,
  sourceUnavailable,
  selected:selection.selected.length,
  processed:results.length,
  remaining,
  pending:pending.length,
  blocked,
  unresolvedLedgerCount:unresolved.length,
  stopped,
  rotation,
  d1Writes:uncertain?null:confirmedWrites,
  confirmedWrites,
  providerCalls:0,
  budget:runtimeBudget.snapshot(),
  results
 };
}

export function preserveRpoRotation(base,report){
 if(report.companyRpo?.rotation)return;

 let previous;

 try{
  previous=JSON.parse(fs.readFileSync(
   path.join(base,'local-writer-last-run.json'),
   'utf8'
  ));
 }catch(e){
  if(e.code==='ENOENT')return;
  throw e;
 }

 if(!previous?.companyRpo?.rotation)return;

 report.companyRpo={
  ...(report.companyRpo??{
   status:'NOT_EXECUTED',
   d1Writes:0,
   providerCalls:0
  }),
  rotation:restoreRpoState(previous)
 };
}
