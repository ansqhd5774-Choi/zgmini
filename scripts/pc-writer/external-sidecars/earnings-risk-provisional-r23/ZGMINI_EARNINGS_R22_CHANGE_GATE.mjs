// R22: Change-aware execution gate for the already observed R21 provisional ledger.
// No scheduler/task/PC-source edits, API calls, D1 writes or official score edits.
// Does not retry blocked journal or silently turn research data into public scores.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync,execFileSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';
import {resolveR23SourceIdentity} from './ZGMINI_EARNINGS_R23_SOURCE_IDENTITY.mjs';
const HERE=path.dirname(fileURLToPath(import.meta.url));
const BASE=process.env.ZGMINI_PC_HOME??path.join(os.homedir(),'.zgmini','pc-writer');
const ROOT=process.env.ZGMINI_EARNINGS_R23_ROOT??'';
const NODE=process.execPath;
const DB=path.join(BASE,'storage','core.sqlite');
const INPUT=path.join(BASE,'manual-input','e1-r5','incoming','companyfacts');
const LEDGER=path.join(BASE,'local-earnings-risk-provisional-observations-r21.json');
const R21=path.join(HERE,'ZGMINI_EARNINGS_R21_OBSERVATION_LEDGER.mjs');
const R21_RESULT=path.join(HERE,'ZGMINI_EARNINGS_R21_OBSERVATION_LEDGER_LATEST.json');
const OUTPUT=path.join(HERE,'ZGMINI_EARNINGS_R22_CHANGE_GATE_LATEST.json');
const APPROVED_SOURCE=process.env.ZGMINI_EARNINGS_R23_SOURCE??'';
const LEDGER_VERSION='EARNINGS_RISK_PROVISIONAL_OBSERVATION_R21';
const hex64=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const sha=x=>createHash('sha256').update(x).digest('hex');
const hashRecord=o=>sha(JSON.stringify(o));
const err=e=>String(e?.message??e).replace(/[\r\n]/g,' ').slice(0,180);
const guard=(yes,code)=>{if(!yes)throw Error(code);};
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const fileJson=(p,x)=>{const tmp=`${p}.r22.${process.pid}.${Date.now()}.part`;try{fs.writeFileSync(tmp,JSON.stringify(x,null,2)+'\n',{flag:'wx'});fs.renameSync(tmp,p);}catch(e){try{fs.unlinkSync(tmp);}catch{}throw e;}};
const qend=iso=>{const d=new Date(iso);const m=d.getUTCMonth();return new Date(Date.UTC(d.getUTCFullYear(),Math.floor(m/3)*3,0)).toISOString().slice(0,10);};
function validateLedger(ledger){
 guard(ledger?.version===LEDGER_VERSION&&Array.isArray(ledger.records),'R21_LEDGER_FORMAT_INVALID');
 guard(ledger.records.length<=10000,'LEDGER_SIZE_LIMIT');
 let previous=null,date=null;
 for(let i=0;i<ledger.records.length;i++){
  const r=ledger.records[i];guard(r?.sequence===i+1&&r.previousHash===previous&&hex64(r.hash),'R21_LEDGER_CHAIN_INVALID');
  const {hash,...base}=r;
  guard(hashRecord(base)===hash,'R21_LEDGER_HASH_INVALID');
  guard(Number.isFinite(Date.parse(r.observedAt)),'R21_LEDGER_TIMESTAMP_INVALID');
  guard(date===null||r.observedAt>=date,'R21_LEDGER_NONMONOTONIC');
  date=r.observedAt;previous=hash;
 }
 return ledger.records.at(-1)??null;
}
function manifestForMembers(members,stat,exists){
 const seen=new Set();const hash=createHash('sha256');let count=0,missing=0,latest=0;
 for(const item of members){
  const cik=String(item?.cik??'').replace(/\D/g,'').padStart(10,'0');
  if(!/^\d{10}$/.test(cik)||cik==='0000000000'||seen.has(cik))continue;
  seen.add(cik);
  const name=`CIK${cik}.json`,p=path.join(INPUT,name);
  if(!exists(p)){missing++;continue;}
  const s=stat(p);
  guard(s.isFile()&&s.size>0&&s.size<=16*1024*1024,'FACT_FILE_METADATA_INVALID');
  hash.update(`${cik}|${s.size}|${Math.trunc(s.mtimeMs)}\n`);
  latest=Math.max(latest,s.mtimeMs);
  count++;
 }
 guard(seen.size>=480&&seen.size<=510,'UNIVERSE_COUNT_INVALID');
 return {manifest:hash.digest('hex'),present:count,missing,universeCount:seen.size,latestStoredAt:latest?new Date(latest).toISOString():null};
}
function decide(last,view,quarter){
 if(!last)return {run:true,reason:'FIRST_OBSERVATION'};
 if(last.quarterEnd!==quarter)return {run:true,reason:'NEW_QUARTER'};
 if(last.inputManifestSha256!==view.manifest)return {run:true,reason:'INPUT_MANIFEST_CHANGED'};
 if(view.missing>0)return {run:true,reason:'INPUTS_INCOMPLETE'};
 return {run:false,reason:'UNCHANGED_CURRENT_QUARTER_AND_SOURCE'};
}
function runTests(){
 const s={isFile:()=>true,size:25,mtimeMs:123456};
 const a=manifestForMembers(Array.from({length:500},(_,i)=>({cik:i+1})),()=>s,()=>true);
 guard(a.universeCount===500&&a.present===500&&hex64(a.manifest),'TEST_MANIFEST');
 guard(decide(null,a,'2026-09-30').run,'TEST_FIRST');
 const prior={quarterEnd:'2026-09-30',inputManifestSha256:a.manifest};
 guard(!decide(prior,a,'2026-09-30').run,'TEST_NOOP');
 guard(decide(prior,{...a,manifest:'0'.repeat(64)},'2026-09-30').run,'TEST_CHANGED');
 guard(decide(prior,a,'2026-12-31').run,'TEST_QUARTER');
 const base={sequence:1,previousHash:null,observedAt:'2026-10-20T23:35:51Z',quarterEnd:'2026-09-30',inputManifestSha256:a.manifest};
 const record={...base,hash:hashRecord(base)};
 validateLedger({version:LEDGER_VERSION,records:[record]});
 let tamper=false;try{validateLedger({version:LEDGER_VERSION,records:[{...record,quarterEnd:'2026-12-31'}]});}catch(e){tamper=e.message==='R21_LEDGER_HASH_INVALID';}
 guard(tamper,'TEST_TAMPER');
 guard(qend('2026-10-21T00:00:00Z')==='2026-09-30','TEST_QUARTER_END');
 return {status:'PASS',checks:7};
}
function main(){
 const report={status:'STATE_UNKNOWN',startedAt:new Date().toISOString(),finishedAt:null,scope:'EARNINGS_RISK_R22_CHANGE_GATE_RESEARCH_ONLY',
  safety:{providerCalls:0,networkCalls:0,dbWrites:0,d1Writes:0,officialScoreChanged:false,schedulerChanged:false,githubChanged:false},
  change:null,ledgerCount:null,latest:null,r21Status:null,errors:[]};
 let lockFd=null,locked=false;
 const lock=path.join(BASE,'local-earnings-risk-provisional-r22.lock');
 try{
  guard(process.platform==='win32','WINDOWS_PC_REQUIRED');
  guard(/^[a-f0-9]{40}$/.test(APPROVED_SOURCE)&&fs.existsSync(ROOT)&&fs.existsSync(BASE)&&fs.existsSync(DB)&&fs.existsSync(INPUT),'APPROVED_OPERATING_PATH_MISSING');
  guard(fs.existsSync(NODE)&&fs.existsSync(R21),'APPROVED_NODE_OR_R21_MISSING');
  const config=read(path.join(BASE,'config.json'));
  // R25-proven bounded Git verification: no fsmonitor, no prompt, no optional locks.
  const gitOptions={cwd:ROOT,encoding:'utf8',windowsHide:true,timeout:6000,
   env:{...process.env,GIT_OPTIONAL_LOCKS:'0',GIT_TERMINAL_PROMPT:'0',
    GCM_INTERACTIVE:'Never',GIT_LFS_SKIP_SMUDGE:'1'}};
  const head=execFileSync('git',['rev-parse','HEAD'],gitOptions).trim();
  const dirty=execFileSync('git',['-c','core.fsmonitor=false','-c','core.untrackedCache=false',
   'status','--porcelain','--untracked-files=no'],gitOptions).trim();
  const sourceIdentity=resolveR23SourceIdentity({config,head,dirty,approvedSource:APPROVED_SOURCE,
   identityMode:process.env.ZGMINI_EARNINGS_R23_IDENTITY_MODE,root:ROOT});
  guard(sourceIdentity.ok,sourceIdentity.code??'SOURCE_SHA_OR_DIRTY_GUARD');
  lockFd=fs.openSync(lock,'wx');locked=true;
  fs.writeSync(lockFd,JSON.stringify({pid:process.pid,startedAt:report.startedAt,scope:report.scope}));
  const ledger=fs.existsSync(LEDGER)?read(LEDGER):{version:LEDGER_VERSION,records:[]};
  const last=validateLedger(ledger);
  const db=new DatabaseSync(DB,{readOnly:true,timeout:30000});
  let row;try{db.exec('PRAGMA query_only=ON');row=db.prepare('SELECT body_json FROM market_score_earnings_e1_r3_universe_v1 ORDER BY period_end DESC LIMIT 1').get();}finally{db.close();}
  const members=JSON.parse(row?.body_json??'{}')?.members;
  guard(Array.isArray(members),'STORED_UNIVERSE_NOT_FOUND');
  const source=manifestForMembers(members,p=>fs.statSync(p),p=>fs.existsSync(p));
  const quarter=qend(new Date(Date.now()+9*3600000).toISOString());
  const change=decide(last,source,quarter);
  report.change={...change,quarterEnd:quarter,sourcePresent:source.present,sourceMissing:source.missing,universeCount:source.universeCount,
   identityMode:sourceIdentity.identityMode,approvedSourceSha:sourceIdentity.approvedSourceSha,
   configSourceSha:sourceIdentity.configSourceSha,coreReleaseSourceSha:sourceIdentity.coreReleaseSourceSha,
   sameManifest:last?.inputManifestSha256===source.manifest,sourceStoredAt:source.latestStoredAt};
  if(!change.run){report.status='NOOP_UNCHANGED_INPUTS';report.ledgerCount=ledger.records.length;
   report.latest=last?{observedAt:last.observedAt,filingDate:last.latestFilingDate,score:last.score,quarterEnd:last.quarterEnd,epsCount:last.observed?.epsGrowth}:null;
  }else{
   // Only actual input changes run the 1.9GB R20 scan. The R21 script independently
   // verifies/locks/appends; don't block the approved PC writer on this research sidecar.
   const proc=spawnSync(NODE,[R21],{cwd:HERE,encoding:'utf8',windowsHide:true,timeout:15*60000,maxBuffer:1024*1024});
   guard(!proc.error&&proc.status===0,'R21_CHILD_FAILED:'+err(proc.error??proc.stderr??proc.status));
   const result=read(R21_RESULT);
   guard(result?.status==='OBSERVATION_APPENDED'||result?.status==='NOOP_UNCHANGED_SOURCE','R21_RESULT_INVALID');
   const newer=read(LEDGER),actualLast=validateLedger(newer);
   report.status=result.status==='OBSERVATION_APPENDED'?'OBSERVATION_APPENDED':'NOOP_R21_IDENTICAL_SOURCE';
   report.r21Status=result.status;report.ledgerCount=newer.records.length;
   report.latest=actualLast?{observedAt:actualLast.observedAt,filingDate:actualLast.latestFilingDate,score:actualLast.score,quarterEnd:actualLast.quarterEnd,epsCount:actualLast.observed?.epsGrowth}:null;
  }
 }catch(e){if(e?.code==='EEXIST')report.status='ALREADY_RUNNING';else{report.status='AUTOMATION_BLOCKED';report.errors.push(err(e));}}
 finally{
  if(locked){try{fs.closeSync(lockFd);}catch{}try{fs.unlinkSync(lock);}catch{}}
  report.finishedAt=new Date().toISOString();if(report.status!=='ALREADY_RUNNING')fileJson(OUTPUT,report);
  console.log(JSON.stringify({status:report.status,reason:report.change?.reason,pointCount:report.ledgerCount,latest:report.latest,errors:report.errors,output:OUTPUT}));
  if(report.status==='AUTOMATION_BLOCKED')process.exitCode=2;
 }
}
if(process.argv.includes('--self-test'))console.log(JSON.stringify(runTests()));
else main();
