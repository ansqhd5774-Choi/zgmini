// ZGMINI R20: current-quarter provisional EARNINGS RECESSION research ONLY.
// Reads approved PC Company Facts + read-only SQLite, emits aggregate dated observations.
// Does not alter E1-R4 scorer, 80% official gates, writer, scheduler, D1 or public API.
// Reconstructed history from a CURRENT-VINTAGE SEC archive is NOT point-in-time evidence.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import os from 'node:os';
import {DatabaseSync} from 'node:sqlite';
import {resolveR23SourceIdentity} from './ZGMINI_EARNINGS_R23_SOURCE_IDENTITY.mjs';

const ROOT=process.env.ZGMINI_EARNINGS_R23_ROOT??'';
const BASE=process.env.ZGMINI_PC_HOME??path.join(os.homedir(),'.zgmini','pc-writer');
const DB=path.join(BASE,'storage','core.sqlite');
const FACTS=path.join(BASE,'manual-input','e1-r5','incoming','companyfacts');
const OUTPUT=path.join(path.dirname(fileURLToPath(import.meta.url)),'ZGMINI_EARNINGS_R20_PROVISIONAL_SHADOW_LATEST.json');
const APPROVED_SOURCE=process.env.ZGMINI_EARNINGS_R23_SOURCE??'';
const WEIGHTS=Object.freeze({eps:0.35,margin:0.25,revenue:0.20,epsBreadth:0.20});
const IDS=['eps','margin','revenue','epsBreadth'];
const METRICS=['epsGrowth','revenueGrowth','operatingMargin'];
const TAGS={eps:['EarningsPerShareDiluted'],revenue:['RevenueFromContractWithCustomerExcludingAssessedTax','Revenues','SalesRevenueNet'],op:['OperatingIncomeLoss']};
const UNITS={eps:['USD/shares','USD-per-shares'],revenue:['USD'],op:['USD']};
const FORMS=new Set(['10-Q','10-K','10-Q/A','10-K/A']);
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const validDate=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&!Number.isNaN(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const day=x=>validDate(x)?Math.floor(Date.parse(x+'T00:00:00Z')/86400000):null;
const daysBetween=(a,b)=>day(a)!==null&&day(b)!==null?day(a)-day(b):null;
const dist=(a,b,n)=>daysBetween(a,b)!==null&&Math.abs(daysBetween(a,b))<=n;
const pad=x=>String(x??'').replace(/\D/g,'').padStart(10,'0');
const median=v=>{const s=v.filter(finite).sort((a,b)=>a-b);const m=Math.floor(s.length/2);return s.length?(s.length%2?s[m]:(s[m-1]+s[m])/2):null;};
const signedChange=(a,b)=>{if(!finite(a)||!finite(b))return null;const d=Math.abs(a)+Math.abs(b);return d?(a-b)/d:0;};
const KST=9*3600000;
const todayKst=()=>new Date(Date.now()+KST).toISOString().slice(0,10);
function cutoffQuarterEnd(date){const x=new Date(date+'T00:00:00Z'),month=x.getUTCMonth();return new Date(Date.UTC(x.getUTCFullYear(),Math.floor(month/3)*3,0)).toISOString().slice(0,10);}
function yearPrior(date){const d=new Date(date+'T00:00:00Z');d.setUTCFullYear(d.getUTCFullYear()-1);return d.toISOString().slice(0,10);}
function failMessage(e){return String(e?.message??e).replace(/[\r\n]/g,' ').slice(0,160);}

function relevantFacts(doc,metric,target,prior,asOf){
 const res=[];
 for(const tag of TAGS[metric])for(const unit of UNITS[metric]){
  const raw=doc?.facts?.['us-gaap']?.[tag]?.units?.[unit];
  if(!Array.isArray(raw))continue;
  for(const f of raw){
   if(!FORMS.has(f?.form)||!finite(f?.val)||!validDate(f.start)||!validDate(f.end)||!validDate(f.filed)||f.filed>asOf)continue;
   const duration=daysBetween(f.end,f.start)+1;
   if(duration<55||duration>120)continue;
   if(!dist(f.end,target,45)&&!dist(f.end,prior,45))continue;
   if(f.filed<f.end)continue;
   res.push({tag,unit,start:f.start,end:f.end,duration,filed:f.filed,accession:String(f.accn??''),value:f.val});
  }
 }
 return res;
}
function distinctAt(facts,anchor,at){
 const byPeriod=new Map();
 for(const f of facts){if(f.filed>at||!dist(f.end,anchor,45))continue;
  const key=[f.tag,f.unit,f.start,f.end].join('|');
  if(!byPeriod.has(key))byPeriod.set(key,[]);
  byPeriod.get(key).push(f);
 }
 const result=[];
 for(const group of byPeriod.values()){
  group.sort((a,b)=>b.filed.localeCompare(a.filed)||b.accession.localeCompare(a.accession));
  const newestFiled=group[0].filed;
  const newest=group.filter(x=>x.filed===newestFiled);
  if(new Set(newest.map(x=>x.value)).size!==1)continue;
  result.push(newest[0]);
 }
 return result.sort((a,b)=>Math.abs(daysBetween(a.end,anchor))-Math.abs(daysBetween(b.end,anchor))||b.filed.localeCompare(a.filed));
}
function pairAt(facts,target,prior,at){
 const currents=distinctAt(facts,target,at),priors=distinctAt(facts,prior,at),candidates=[];
 for(const a of currents)for(const b of priors){
  if(a.tag!==b.tag||a.unit!==b.unit)continue;
  const gap=daysBetween(a.end,b.end);
  if(gap<320||gap>410||Math.abs(a.duration-b.duration)>45)continue;
  candidates.push({a,b});
 }
 candidates.sort((x,y)=>Math.abs(daysBetween(x.a.end,target))-Math.abs(daysBetween(y.a.end,target)) || y.a.filed.localeCompare(x.a.filed));
 return candidates[0]??null;
}
function valuesAt(entry,target,prior,at){
 const e=pairAt(entry.eps,target,prior,at),r=pairAt(entry.revenue,target,prior,at);
 const op=distinctAt(entry.op,target,at),revs=distinctAt(entry.revenue,target,at);
 let margin=null;
 outer:for(const revenue of revs){
  if(!finite(revenue.value)||revenue.value===0)continue;
  for(const operating of op){
   if(!dist(operating.end,revenue.end,15)||Math.abs(operating.duration-revenue.duration)>15)continue;
   margin=operating.value/revenue.value;break outer;
  }
 }
 return {epsGrowth:e?signedChange(e.a.value,e.b.value):null,revenueGrowth:r?signedChange(r.a.value,r.b.value):null,operatingMargin:finite(margin)?margin:null};
}
function percentile(value,history,minPoints=8){
 if(!finite(value)||history.length<minPoints)return null;
 let less=0,equal=0;
 for(const x of history){if(x<value)less++;else if(x===value)equal++;}
 return 100*(less+0.5*equal)/history.length;
}
// This reproduces ONLY the existing factor normalization/weights on the observed cohort.
// It DOES NOT reclassify the approved E1-R4 scorer's <80% result as READY.
export function provisionalFromIssuerValues(values,calibration,target,universeCount=500){
 const size=values.length;
 const eps=values.map(x=>x.epsGrowth).filter(finite);
 const revenue=values.map(x=>x.revenueGrowth).filter(finite);
 const margin=values.map(x=>x.operatingMargin).filter(finite);
 const raw={eps:median(eps),margin:median(margin),revenue:median(revenue),epsBreadth:eps.length?eps.filter(x=>x>0).length/eps.length:null};
 const factorScores={},historyCounts={};
 for(const key of IDS){const hist=calibration.filter(row=>validDate(row?.asOf)&&row.asOf<target).map(row=>row[key]).filter(finite);
  historyCounts[key]=hist.length;factorScores[key]=percentile(raw[key],hist);
 }
 const available=IDS.every(x=>finite(factorScores[x]));
 const value=available?IDS.reduce((total,key)=>total+WEIGHTS[key]*factorScores[key],0):null;
 const n={epsGrowth:eps.length,revenueGrowth:revenue.length,operatingMargin:margin.length,earningsGrowthBreadth:eps.length};
 return {score:value,factorScores,rawAggregate:raw,observed:n,
  coverage:Object.fromEntries(Object.entries(n).map(([k,v])=>[k,v/universeCount])),
  calibrationPoints:historyCounts,
  scoreStatus:available?'RESEARCH_PROVISIONAL_LOW_SAMPLE':'INSUFFICIENT_FACTOR_VALUES',
  officialReady:false,officialGateSatisfied:eps.length>=universeCount*.8&&revenue.length>=universeCount*.8&&size>=480};
}
function syntheticFact(start,end,value,filed,tag){return {tag,unit:tag==='EarningsPerShareDiluted'?'USD/shares':'USD',start,end,value,filed,duration:daysBetween(end,start)+1,accession:'fixture'};}
function selfTest(){
 if(cutoffQuarterEnd('2026-10-21')!=='2026-09-30'||yearPrior('2026-09-30')!=='2025-09-30')throw Error('QUARTER_DATE_SELF_TEST_FAILED');
 const eps=[syntheticFact('2026-07-01','2026-09-30',2,'2026-10-15',TAGS.eps[0]),syntheticFact('2025-07-01','2025-09-30',1,'2025-10-20',TAGS.eps[0])];
 const revenue=[syntheticFact('2026-07-01','2026-09-30',100,'2026-10-16',TAGS.revenue[0]),syntheticFact('2025-07-01','2025-09-30',80,'2025-10-20',TAGS.revenue[0])];
 const op=[syntheticFact('2026-07-01','2026-09-30',20,'2026-10-17',TAGS.op[0])];
 const v={eps,revenue,op};
 const before=valuesAt(v,'2026-09-30','2025-09-30','2026-10-14');
 if(Object.values(before).some(x=>x!==null))throw Error('LOOKAHEAD_SELF_TEST_FAILED');
 const after=valuesAt(v,'2026-09-30','2025-09-30','2026-10-19');
 if(after.epsGrowth!==1/3||Math.abs(after.revenueGrowth-1/9)>1e-10||Math.abs(after.operatingMargin-0.2)>1e-10)throw Error('QUARTER_VALUES_SELF_TEST_FAILED');
 const calib=Array.from({length:12},(_,i)=>({asOf:`202${i%4}-03-31`,eps:i/25,margin:i/50,revenue:i/60,epsBreadth:i/12}));
 const input=[{...after},{epsGrowth:null,revenueGrowth:null,operatingMargin:null}];
 const score=provisionalFromIssuerValues(input,calib,'2026-09-30',500);
 if(!finite(score.score)||score.officialReady||score.officialGateSatisfied||score.observed.epsGrowth!==1||score.coverage.epsGrowth!==.002)throw Error('PROVISIONAL_GATES_SELF_TEST_FAILED');
 if(score.score!==Object.keys(WEIGHTS).reduce((s,k)=>s+WEIGHTS[k]*score.factorScores[k],0))throw Error('WEIGHT_PARITY_SELF_TEST_FAILED');
 return true;
}
async function main(){
 const report={status:'STATE_UNKNOWN',checkedAt:new Date().toISOString(),scope:'EARNINGS_RECESSION_2026Q3_PROVISIONAL_RESEARCH_ONLY',
  mode:'SHADOW_ONLY_CURRENT_VINTAGE_RECONSTRUCTION_NOT_PIT',
  safety:{sqliteReadOnly:true,companyFactsReadOnly:true,networkCalls:false,providerCalls:false,dbWrites:false,d1Writes:false,writerInvoked:false,gitChanged:false,schedulerChanged:false,productionChanged:false,formulaOrWeightChanged:false},
  existingConfirmedScoreUnchanged:true,source:{},method:{weights:WEIGHTS,calibration:'E1_R2_FROZEN_PIT_RESEARCH',finalCoverageGate:0.8,finalMinIssuerCount:480,provisionalIsNotApprovedOfficialScore:true},
  evaluationDate:null,quarterEnd:null,universeCount:null,fileCounts:{},history:[],latest:null,errors:[],warnings:[
   'Reconstructed from a CURRENT-VINTAGE SEC Companyfacts archive; these backdated scores are NOT genuine point-in-time snapshots.',
   'A cohort of early filers is not representative of the S&P 500; never present provisional scores as a finalized market-wide diagnostic.',
   'Do not publish this output, use it for official D1 score or overwrite confirmed R4 scores.',
   'Later amended filings can change reconstructed historical scores. Immutable future snapshots require separate approved storage integration.'
  ]};
 let db;
 try{
  selfTest();if(process.platform!=='win32')throw Error('WINDOWS_PC_REQUIRED');
  if(!/^[a-f0-9]{40}$/.test(APPROVED_SOURCE)||!fs.existsSync(DB)||!fs.existsSync(FACTS)||!fs.existsSync(ROOT))throw Error('APPROVED_PC_SOURCE_MISSING');
  const config=JSON.parse(fs.readFileSync(path.join(BASE,'config.json'),'utf8'));
  // R25-proven bounded Git verification: no fsmonitor, no prompt, no optional locks.
  const gitOptions={cwd:ROOT,encoding:'utf8',timeout:6000,windowsHide:true,
   env:{...process.env,GIT_OPTIONAL_LOCKS:'0',GIT_TERMINAL_PROMPT:'0',
    GCM_INTERACTIVE:'Never',GIT_LFS_SKIP_SMUDGE:'1'}};
  const head=execFileSync('git',['rev-parse','HEAD'],gitOptions).trim();
  const dirty=execFileSync('git',['-c','core.fsmonitor=false','-c','core.untrackedCache=false',
   'status','--porcelain','--untracked-files=no'],gitOptions).trim();
  const sourceIdentity=resolveR23SourceIdentity({config,head,dirty,approvedSource:APPROVED_SOURCE,
   identityMode:process.env.ZGMINI_EARNINGS_R23_IDENTITY_MODE,root:ROOT});
  if(!sourceIdentity.ok)throw Error(sourceIdentity.code);
  report.source={workSha:head,configSha:config?.source??null,sourceClean:!dirty,collectionTarget:config?.collectionTarget??null,
   identityMode:sourceIdentity.identityMode,approvedSourceSha:sourceIdentity.approvedSourceSha,
   coreReleaseSourceSha:sourceIdentity.coreReleaseSourceSha,
   coreReleaseRequestId:config?.coreRelease?.requestId??null,
   coreReleaseManifestSha256:config?.coreRelease?.manifestSha256??null,
   coreReleaseRootName:sourceIdentity.identityMode==='NATIVE_CORE_RELEASE'?path.basename(path.resolve(ROOT)):null};
  const mod=await import(pathToFileURL(path.join(ROOT,'lib','market-score','earnings-e1-r2-calibration.mjs')).href);
  const calibration=mod?.E1_R2_CALIBRATION;
  if(!Array.isArray(calibration)||calibration.length<8)throw Error('APPROVED_CALIBRATION_MISSING');
  report.source.calibrationVersion=mod?.E1_R2_CALIBRATION_META??null;
  db=new DatabaseSync(DB,{readOnly:true,timeout:30000});db.exec('PRAGMA query_only=ON');
  const u=db.prepare('SELECT period_end,body_json FROM market_score_earnings_e1_r3_universe_v1 ORDER BY period_end DESC LIMIT 1').get();
  const members=JSON.parse(u?.body_json??'{}')?.members;
  if(!Array.isArray(members)||members.length<480)throw Error('APPROVED_UNIVERSE_MISSING');
  const ciks=[...new Set(members.map(m=>pad(m?.cik)).filter(c=>/^\d{10}$/.test(c)&&c!=='0000000000'))];
  if(ciks.length<480||ciks.length>510)throw Error('APPROVED_UNIVERSE_COUNT_UNEXPECTED');
  report.source.universePeriodEnd=u.period_end;
  // Default to local Korean date; actual availability remains controlled by each SEC filed date.
  const asOf=todayKst(),target=cutoffQuarterEnd(asOf),prior=yearPrior(target);
  if(target>=asOf)throw Error('CURRENT_FISCAL_QUARTER_NOT_FINISHED');
  report.evaluationDate=asOf;report.quarterEnd=target;report.universeCount=ciks.length;
  const entries=[],filingDates=new Set(),fingerprint=createHash('sha256');let present=0,parsed=0,invalid=0,bytes=0,latestSourceMtime=0;
  for(const cik of ciks){
   const p=path.join(FACTS,`CIK${cik}.json`);
   if(!fs.existsSync(p)){entries.push(null);continue;}
   present++;
   try{
    const st=fs.statSync(p);
    if(!st.isFile()||st.size>16*1024*1024)throw Error('BAD_FILE');
    const doc=JSON.parse(fs.readFileSync(p,'utf8'));
    fingerprint.update(`${cik}|${st.size}|${Math.trunc(st.mtimeMs)}\n`);
    latestSourceMtime=Math.max(latestSourceMtime,st.mtimeMs);
    if(pad(doc?.cik)!==cik)throw Error('CIK_MISMATCH');
    const entry={};
    for(const key of ['eps','revenue','op']){
     entry[key]=relevantFacts(doc,key,target,prior,asOf);
     for(const f of entry[key])if(f.end>=prior&&dist(f.end,target,45)&&f.filed<=asOf)filingDates.add(f.filed);
    }
    entries.push(entry);parsed++;bytes+=st.size;
   }catch{entries.push(null);invalid++;}
  }
  report.fileCounts={present,missing:ciks.length-present,parsed,invalid,bytesScanned:bytes};
  report.source.sourceStoredAt=latestSourceMtime?new Date(latestSourceMtime).toISOString():null;
  report.source.sourceVersion='LOCAL_SEC_COMPANYFACTS_CURRENT_VINTAGE';
  report.source.inputManifestSha256=fingerprint.digest('hex');
  const eventDates=[...filingDates].filter(x=>x>=target.slice(0,4)+'-01-01'&&x<=asOf).sort();
  if(eventDates.length>250)throw Error('TOO_MANY_EVENTS');
  for(const date of eventDates){
   const values=entries.map(entry=>entry?valuesAt(entry,target,prior,date):{epsGrowth:null,revenueGrowth:null,operatingMargin:null});
   const result=provisionalFromIssuerValues(values,calibration,target,ciks.length);
   report.history.push({filingDate:date,...result});
  }
  report.latest=report.history.at(-1)??null;
  report.status='READONLY_PROVISIONAL_SHADOW_COMPLETE';
 }catch(e){report.status='AUDIT_BLOCKED';report.errors.push(failMessage(e));}
 finally{
  try{db?.close();}catch{}
  fs.writeFileSync(OUTPUT,JSON.stringify(report,null,2)+'\n','utf8');
  console.log(JSON.stringify({status:report.status,period:report.quarterEnd,historyPoints:report.history.length,latest:report.latest?.score,coverage:report.latest?.coverage,errors:report.errors,report:OUTPUT}));
  if(report.status!=='READONLY_PROVISIONAL_SHADOW_COMPLETE')process.exitCode=2;
 }
}
if(process.argv.includes('--self-test')){selfTest();console.log('SELF_TEST_PASS');}
else await main();
