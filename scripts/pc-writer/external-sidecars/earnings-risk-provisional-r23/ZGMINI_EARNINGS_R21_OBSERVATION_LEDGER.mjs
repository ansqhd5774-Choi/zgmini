// ZGMINI R21: retain ACTUALLY OBSERVED current-quarter provisional snapshots.
// Runs the existing R20 read-only scorer on currently stored local SEC Company Facts.
// This does NOT import its retroactive reconstruction as point-in-time history.
// Changes: only a new PC-local research JSON ledger + R21 result JSON.
// No SQLite/D1/API/provider/scheduler/Git writes. Does not replace the official R4 score.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {verifyR23SourceEvidence} from './ZGMINI_EARNINGS_R23_SOURCE_IDENTITY.mjs';

const HERE=path.dirname(fileURLToPath(import.meta.url));
const BASE=process.env.ZGMINI_PC_HOME??path.join(os.homedir(),'.zgmini','pc-writer');
const SCORER=path.join(HERE,'ZGMINI_EARNINGS_R20_PROVISIONAL_SHADOW_READONLY.mjs');
const INPUT=path.join(HERE,'ZGMINI_EARNINGS_R20_PROVISIONAL_SHADOW_LATEST.json');
const LEDGER=path.join(BASE,'local-earnings-risk-provisional-observations-r21.json');
const RESULT=path.join(HERE,'ZGMINI_EARNINGS_R21_OBSERVATION_LEDGER_LATEST.json');
const APPROVED_SOURCE=process.env.ZGMINI_EARNINGS_R23_SOURCE??'';
const VERSION='EARNINGS_RISK_PROVISIONAL_OBSERVATION_R21';
const WEIGHTS={eps:.35,margin:.25,revenue:.20,epsBreadth:.20};
const KEYS=['eps','margin','revenue','epsBreadth'];
const METRICS=['epsGrowth','revenueGrowth','operatingMargin','earningsGrowthBreadth'];
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const isDate=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'));
const hex64=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const safeError=e=>String(e?.message??e).replace(/[\r\n]/g,' ').slice(0,180);
function invariant(condition,code){if(!condition)throw Error(code);}
function readJson(p){return JSON.parse(fs.readFileSync(p,'utf8'));}
function atomicJson(p,data){
 const temp=`${p}.r21.${process.pid}.${Date.now()}.part`;
 try{fs.writeFileSync(temp,JSON.stringify(data,null,2)+'\n',{encoding:'utf8',flag:'wx'});fs.renameSync(temp,p);}
 catch(e){try{fs.unlinkSync(temp);}catch{}throw e;}
}
function verifiedResult(report,observedAt,approvedSource=APPROVED_SOURCE){
 invariant(report?.status==='READONLY_PROVISIONAL_SHADOW_COMPLETE','R20_REPORT_NOT_COMPLETE');
 invariant(report?.mode==='SHADOW_ONLY_CURRENT_VINTAGE_RECONSTRUCTION_NOT_PIT','R20_MODE_MISMATCH');
 invariant(report?.safety?.dbWrites===false&&report?.safety?.d1Writes===false&&report?.safety?.networkCalls===false,'R20_WRITE_OR_NETWORK_GUARD');
 invariant(report?.existingConfirmedScoreUnchanged===true,'OFFICIAL_BASELINE_GUARD');
 invariant(verifyR23SourceEvidence(report?.source,{
  identityMode:process.env.ZGMINI_EARNINGS_R23_IDENTITY_MODE??report?.source?.identityMode,
  approvedSource
 }),'APPROVED_PC_SOURCE_MISMATCH');
 invariant(report?.source?.sourceVersion==='LOCAL_SEC_COMPANYFACTS_CURRENT_VINTAGE','SOURCE_MODE_MISMATCH');
 invariant(hex64(report?.source?.inputManifestSha256),'SOURCE_MANIFEST_INVALID');
 invariant(isDate(report?.evaluationDate)&&isDate(report?.quarterEnd)&&report.quarterEnd<report.evaluationDate,'QUARTER_DATE_INVALID');
 invariant(report?.universeCount>=480&&report.universeCount<=510,'ISSUER_COUNT_INVALID');
 invariant(report?.fileCounts?.parsed>=480&&report.fileCounts.invalid===0,'FACTS_SOURCE_INVALID');
 const now=Date.parse(observedAt),check=Date.parse(report?.checkedAt??''),stored=Date.parse(report?.source?.sourceStoredAt??'');
 invariant(Number.isFinite(now)&&Number.isFinite(check)&&check<=now&&now-check<=20*60*1000,'R20_REPORT_NOT_FRESH');
 invariant(Number.isFinite(stored)&&stored<=now,'SOURCE_STORED_AT_INVALID');
 const recent=report.latest;
 invariant(isDate(recent?.filingDate)&&recent.filingDate<=report.evaluationDate,'FILING_DATE_INVALID');
 invariant(finite(recent?.score)&&recent.score>=0&&recent.score<=100,'SCORE_INVALID');
 invariant(recent.scoreStatus==='RESEARCH_PROVISIONAL_LOW_SAMPLE'&&recent.officialReady===false&&recent.officialGateSatisfied===false,'NOT_PROVISIONAL_RESEARCH');
 invariant(KEYS.every(key=>finite(recent.factorScores?.[key])&&recent.factorScores[key]>=0&&recent.factorScores[key]<=100),'FACTOR_INVALID');
 invariant(METRICS.every(key=>Number.isInteger(recent.observed?.[key])&&recent.observed[key]>=0&&recent.observed[key]<=report.universeCount&&finite(recent.coverage?.[key])&&Math.abs(recent.coverage[key]-recent.observed[key]/report.universeCount)<1e-10),'COVERAGE_INVALID');
 invariant(Math.abs(KEYS.reduce((n,k)=>n+WEIGHTS[k]*recent.factorScores[k],0)-recent.score)<1e-7,'SCORE_FACTOR_PARITY');
 invariant(Math.max(...METRICS.map(key=>recent.observed[key]))>0,'NO_OBSERVED_FILINGS');
 const observed=Object.fromEntries(METRICS.map(key=>[key,recent.observed[key]]));
 const coverage=Object.fromEntries(METRICS.map(key=>[key,recent.coverage[key]]));
 const factorScores=Object.fromEntries(KEYS.map(key=>[key,recent.factorScores[key]]));
 return {
  observedAt,quarterEnd:report.quarterEnd,evaluationDate:report.evaluationDate,
  latestFilingDate:recent.filingDate,sourceStoredAt:report.source.sourceStoredAt,
  sourceVersion:report.source.sourceVersion,sourceWorkSha:report.source.workSha,
  identityMode:report.source.identityMode,approvedSourceSha:report.source.approvedSourceSha,
  configSourceSha:report.source.configSha,coreReleaseSourceSha:report.source.coreReleaseSourceSha??null,
  coreReleaseRequestId:report.source.coreReleaseRequestId??null,
  coreReleaseManifestSha256:report.source.coreReleaseManifestSha256??null,
  coreReleaseRootName:report.source.coreReleaseRootName??null,
  inputManifestSha256:report.source.inputManifestSha256,universeCount:report.universeCount,
  score:recent.score,factorScores,observed,coverage,
  classification:'RESEARCH_PROVISIONAL_LOW_SAMPLE',isOfficial:false,
  historicalMode:'OBSERVED_FROM_CURRENT_VINTAGE_AT_THIS_RUN_NOT_RECONSTRUCTED_PIT',
 };
}
function verifyLedger(ledger){
 invariant(ledger?.version===VERSION&&Array.isArray(ledger.records),'LEDGER_CONTRACT_INVALID');
 invariant(ledger.records.length<=10000,'LEDGER_SIZE_GUARD');
 let prev=null,lastDate=null;
 for(let i=0;i<ledger.records.length;i++){
  const rec=ledger.records[i];
  invariant(rec?.sequence===i+1&&rec.previousHash===prev&&hex64(rec.hash),'LEDGER_CHAIN_INVALID');
  const {hash,...withoutHash}=rec;
  invariant(digest(withoutHash)===hash,'LEDGER_HASH_MISMATCH');
  invariant(Number.isFinite(Date.parse(rec.observedAt)),'LEDGER_DATE_INVALID');
  if(lastDate!==null)invariant(rec.observedAt>=lastDate,'LEDGER_NONMONOTONIC');
  lastDate=rec.observedAt;prev=hash;
 }
 return true;
}
function appendObservation(ledger,observation){
 verifyLedger(ledger);
 const records=ledger.records;
 const last=records.at(-1);
 if(last){
  invariant(observation.observedAt>=last.observedAt,'OBSERVATION_TIME_REGRESSION');
  // Unchanged source inputs: do not grow the graph every five minutes.
  if(last.quarterEnd===observation.quarterEnd&&last.inputManifestSha256===observation.inputManifestSha256){
   return {status:'NOOP_UNCHANGED_SOURCE',ledger,record:last};
  }
 }
 const next={sequence:records.length+1,previousHash:last?.hash??null,...observation};
 const rec={...next,hash:digest(next)};
 return {status:'OBSERVATION_APPENDED',ledger:{version:VERSION,records:[...records,rec]},record:rec};
}
function runTests(){
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'zgmini-r21-test-'));
 const file=path.join(temp,'ledger.json');
 try{
  const example={status:'READONLY_PROVISIONAL_SHADOW_COMPLETE',mode:'SHADOW_ONLY_CURRENT_VINTAGE_RECONSTRUCTION_NOT_PIT',safety:{dbWrites:false,d1Writes:false,networkCalls:false},existingConfirmedScoreUnchanged:true,source:{workSha:APPROVED_SOURCE,configSha:APPROVED_SOURCE,sourceClean:true,sourceVersion:'LOCAL_SEC_COMPANYFACTS_CURRENT_VINTAGE',sourceStoredAt:'2026-10-20T20:00:00Z',inputManifestSha256:'1'.repeat(64)},checkedAt:'2026-10-20T21:01:00Z',evaluationDate:'2026-10-21',quarterEnd:'2026-09-30',universeCount:500,fileCounts:{parsed:500,invalid:0},latest:{filingDate:'2026-10-19',score:77.25,scoreStatus:'RESEARCH_PROVISIONAL_LOW_SAMPLE',officialReady:false,officialGateSatisfied:false,factorScores:{eps:72.5,margin:100,revenue:59.375,epsBreadth:75},observed:{epsGrowth:17,revenueGrowth:18,operatingMargin:15,earningsGrowthBreadth:17},coverage:{epsGrowth:.034,revenueGrowth:.036,operatingMargin:.03,earningsGrowthBreadth:.034}}};
  const testApprovedSource='1'.repeat(40);
  example.source.workSha=testApprovedSource;example.source.configSha=testApprovedSource;
  example.source.identityMode='LEGACY_CONFIG_SOURCE';example.source.approvedSourceSha=testApprovedSource;
  example.source.coreReleaseSourceSha=null;
  const sample=verifiedResult(example,'2026-10-20T21:02:00Z',testApprovedSource);
  const nativeApprovedSource='2'.repeat(40);
  const nativeExample={...example,source:{...example.source,workSha:nativeApprovedSource,configSha:'3'.repeat(40),
   identityMode:'NATIVE_CORE_RELEASE',approvedSourceSha:nativeApprovedSource,coreReleaseSourceSha:nativeApprovedSource,
   coreReleaseRequestId:'11111111-2222-4333-8444-555555555555',coreReleaseManifestSha256:'4'.repeat(64),
   coreReleaseRootName:nativeApprovedSource}};
  const nativeSample=verifiedResult(nativeExample,'2026-10-20T21:02:00Z',nativeApprovedSource);
  invariant(nativeSample.identityMode==='NATIVE_CORE_RELEASE'&&nativeSample.configSourceSha==='3'.repeat(40)&&
   nativeSample.coreReleaseSourceSha===nativeApprovedSource,'SELFTEST_NATIVE_SOURCE_IDENTITY');
  let ledger={version:VERSION,records:[]};
  let x=appendObservation(ledger,sample);invariant(x.status==='OBSERVATION_APPENDED','SELFTEST_APPEND');
  atomicJson(file,x.ledger);ledger=readJson(file);verifyLedger(ledger);
  x=appendObservation(ledger,{...sample,observedAt:'2026-10-20T21:03:00Z'});invariant(x.status==='NOOP_UNCHANGED_SOURCE'&&x.ledger.records.length===1,'SELFTEST_NOOP');
  const changed={...sample,observedAt:'2026-10-20T21:04:00Z',inputManifestSha256:'2'.repeat(64),score:72.09375};
  x=appendObservation(ledger,changed);invariant(x.status==='OBSERVATION_APPENDED'&&x.ledger.records.length===2,'SELFTEST_REAPPEND');
  verifyLedger(x.ledger);
  x.ledger.records[0].score=0;
  let stopped=false;try{verifyLedger(x.ledger);}catch(e){stopped=e.message==='LEDGER_HASH_MISMATCH';}
  invariant(stopped,'SELFTEST_TAMPER_GUARD');
  let wrong=false;try{verifiedResult({...example,latest:{...example.latest,score:84.69}},'2026-10-20T21:02:00Z',testApprovedSource);}catch(e){wrong=e.message==='SCORE_FACTOR_PARITY';}
  invariant(wrong,'SELFTEST_NO_FAKE_SCORE');
  let old=false;try{verifiedResult(example,'2026-10-21T22:02:00Z',testApprovedSource);}catch(e){old=e.message==='R20_REPORT_NOT_FRESH';}
  invariant(old,'SELFTEST_FRESHNESS');
  return {status:'PASS',checks:7};
 }finally{try{fs.unlinkSync(file);}catch{}fs.rmdirSync(temp);}
}
function main(){
 const report={status:'STATE_UNKNOWN',at:new Date().toISOString(),scope:'EARNINGS_RECESSION_PROVISIONAL_LOCAL_RESEARCH_ONLY',
  officialScoreChanged:false,sqliteWrites:false,providerCalls:false,networkCalls:false,d1Writes:false,schedulerChanged:false,githubChanged:false,
  ledgerPath:'E: approved PC writer / local-earnings-risk-provisional-observations-r21.json',
  result:null,errors:[]};
 let lockFd=null,ownsLock=false;
 const lock=`${LEDGER}.lock`;
 try{
  invariant(process.platform==='win32','WINDOWS_PC_REQUIRED');
  invariant(fs.existsSync(BASE),'APPROVED_PC_BASE_MISSING');
  invariant(fs.existsSync(SCORER),'R20_SCORER_MISSING');
  const scan=spawnSync(process.execPath,[SCORER],{cwd:HERE,encoding:'utf8',windowsHide:true,timeout:600000,maxBuffer:1024*1024});
  invariant(!scan.error&&scan.status===0,'R20_SCORER_NOT_READY:'+safeError(scan.error??scan.stderr??scan.status));
  const observedAt=new Date().toISOString();
  const current=verifiedResult(readJson(INPUT),observedAt);
  // Lock only while verifying and atomically appending our own new research file.
  lockFd=fs.openSync(lock,'wx');ownsLock=true;
  fs.writeSync(lockFd,JSON.stringify({pid:process.pid,scope:VERSION,at:observedAt})+'\n');
  const ledger=fs.existsSync(LEDGER)?readJson(LEDGER):{version:VERSION,records:[]};
  const action=appendObservation(ledger,current);
  if(action.status==='OBSERVATION_APPENDED')atomicJson(LEDGER,action.ledger);
  report.status=action.status;
  report.result={observedAt,quarterEnd:current.quarterEnd,filingDate:current.latestFilingDate,
    score:current.score,observed:current.observed,coverage:current.coverage,
    pointCount:action.ledger.records.length,observationId:action.record.hash,
    sourceStoredAt:current.sourceStoredAt,sourceManifest:current.inputManifestSha256,
    stage:'PC_LOCAL_SHADOW_ONLY_NOT_PUBLISHED'};
 }catch(e){report.status='AUDIT_BLOCKED';report.errors.push(safeError(e));}
 finally{
  if(ownsLock){try{fs.closeSync(lockFd);}catch{}try{fs.unlinkSync(lock);}catch{}}
  atomicJson(RESULT,report);
  console.log(JSON.stringify({status:report.status,pointCount:report.result?.pointCount,score:report.result?.score,errors:report.errors,output:RESULT}));
  if(report.status==='AUDIT_BLOCKED')process.exitCode=2;
 }
}
if(process.argv.includes('--self-test')){console.log(JSON.stringify(runTests()));}
else main();
