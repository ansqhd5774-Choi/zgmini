// Actual stored-vintage replay, no provider or operational writes.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {DatabaseSync} from 'node:sqlite';
import {readPpi,readGasElectric,readSce,readSupply,summarize} from './inflation-causal-public-preview-r1.mjs';
import {projectInflationCandidate7Row} from './inflation-causal-candidates-public-7-preview-r1.mjs';
import {loadStoredInflationSeries} from '../../worker/inflation-history-reader.mjs';
import {INFLATION_CAUSAL_19} from '../../lib/inflation-causal-public-catalog.mjs';
import {INFLATION_CANDIDATES_7} from '../../lib/inflation-causal-candidates-public-7-catalog.mjs';
import {INFLATION30_WEIGHTS} from '../../lib/market-score/inflation30-v1.mjs';
import {normalizeInflation30InputsV2,selectInflation30SnapshotsAsOf} from '../../lib/market-score/inflation30-inputs-v2.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const LEGACY={corePce:'PCEPILFE',coreCpi:'CPILFESL',cpi:'CPIAUCSL',inflationExpectations:'EXPINF5YR',headlinePce:'PCEPI'};
const PIT={'1':'MCOILWTICO','12':'CES0500000003','13':'ECIALLCIV','14':'PRS85006111','19':'IREXFUELS'};
const validTime=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));

const allowedPartial=new Set(['22','23','28']);
const finiteScore=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=100;
function partialCandidate(r){
 if(r?.methodologyVersion!=='CM_INFLATION_30_V2'||!['READY','PARTIAL'].includes(r.status)||!Array.isArray(r.indicators)||r.indicators.length!==30||!Array.isArray(r.missingFactors))return null;
 let total=0,coverage=0;const seen=new Set(),missing=[];
 for(const row of r.indicators){
  if(!row||!Object.hasOwn(INFLATION30_WEIGHTS,row.id)||seen.has(row.id)||row.weight!==INFLATION30_WEIGHTS[row.id]/100)return null;
  seen.add(row.id);
  if(row.score===null){missing.push(row.id);continue;}
  if(!finiteScore(row.score))return null;
  coverage+=INFLATION30_WEIGHTS[row.id];total+=row.score*INFLATION30_WEIGHTS[row.id];
 }
 if(r.missingFactors.length!==missing.length||new Set(r.missingFactors).size!==missing.length||missing.some(id=>!r.missingFactors.includes(id)))return null;
 if(!missing.length)return r.status==='READY'&&finiteScore(r.score)&&Math.abs(r.score-total/100)<1e-9?{value:r.score,coverage,missing}:null;
 if(r.status!=='PARTIAL'||r.score!==null||coverage<90||missing.some(id=>!allowedPartial.has(id)))return null;
 return {value:total/coverage,coverage,missing};
}
const band=s=>s<25?0:s<40?1:s<60?2:s<75?3:4;
function masked(r,ids){
 const indicators=r.indicators.map(x=>ids.includes(x.id)?{...x,score:null}:x);
 return {...r,status:'PARTIAL',score:null,missingFactors:ids,indicators};
}
function summarizeStress(xs){
 if(!xs.length)return {count:0};
 const ds=xs.map(x=>Math.abs(x.delta));
 return {count:xs.length,meanAbs:ds.reduce((a,b)=>a+b,0)/ds.length,maxAbs:Math.max(...ds),bandChanges:xs.filter(x=>x.bandChanged).length};
}

export async function replayW01History(root,asOf,{observationPeriodResearch=false}={}){
 const now=Math.min(Date.now(),Date.parse(asOf+'T23:59:59.999Z')),start=new Date(asOf+'T00:00:00Z');
 start.setUTCFullYear(start.getUTCFullYear()-1);
 const first=start.toISOString().slice(0,10);
 const native=new DatabaseSync(path.join(root,'storage','core.sqlite'),{readOnly:true});
 let stage='BEGIN';
 const histories={},current={},warnings={},remember=row=>{
  if(!row||!validTime(row.sourceStoredAt)||!Array.isArray(row.observations))return;
  const list=histories[row.id]??=[];
  if(!list.some(x=>JSON.stringify(x)===JSON.stringify(row)))list.push(row);
 };
 const capture=row=>{current[row.id]=row;remember(row);};
 const db={prepare:sql=>({bind:(...args)=>({first:async()=>native.prepare(sql).get(...args)??null})})};
 try{
  native.exec('BEGIN');
  // The research runner authorizes exact child paths, not the entire pc-writer
  // root. Reuse the existing validated source parsers without the whole-home
  // preview wrapper's root realpath/stat, or expanding the permission grant.
  const attempt=(id,fn)=>{try{fn();}catch(e){warnings[id]=(warnings[id]??0)+1;}};
  stage='CURRENT_SOURCE_PARSERS';
  attempt('ppi',()=>readPpi(root,{captureHistory:capture,onSeriesError:id=>{warnings[id]=(warnings[id]??0)+1;}}));
  for(const id of ['3','4'])attempt(id,()=>readGasElectric(root,id,capture));
  attempt('31',()=>readSce(root,capture));
  for(const id of ['21','26'])attempt(id,()=>readSupply(root,id,capture));
  // #2576 actual 2026-11-21 original+parsed fingerprint receipt.
  // Exact byte equality establishes only the earlier verified availability,
  // not an earlier release timestamp. Never override any observation metadata.
  const priorSupplyProof={
   '21':{base:'gscpi',extension:'xlsx',parsed:'d356450a3fe5bcede8250d5fb0f1db4f7620d2cf7a8052cfb2149cc116114aad',raw:'b3f8104551277c1fdbef99187d650cb1739d8d4d6d4dcd8279457e36b9e1e3a1'},
   '26':{base:'DPCERA3M086SBEA',extension:'csv',parsed:'a28ae8937ab4c8c86d0be64abff0a1a795425695ca9d46ec5068766ae06def44',raw:'815fd56d81e0a1f6bfad3c043754f929821b4302021abbf296e0fc76e46298d9'}
  };
  const priorProof={};
  for(const [id,p] of Object.entries(priorSupplyProof))attempt('prior'+id,()=>{
   const check=()=>{
    const read=ext=>{const file=path.join(root,'supply-r10',p.base+'.'+ext),st=fs.lstatSync(file);
     if(!st.isFile()||st.isSymbolicLink()||st.size<1||st.size>8000000)throw Error('FILE');
     return sha(fs.readFileSync(file));
    };
    return {parsed:read('json')===p.parsed,raw:read(p.extension)===p.raw};
   };
   const first=check(),second=check();
   priorProof[id]={...first,stable:first.parsed===second.parsed&&first.raw===second.raw};
   if(first.parsed&&first.raw&&second.parsed&&second.raw&&current[id]){
    // End of the verified receipt day, deliberately conservative.
    const verifiedAt='2026-11-21T23:59:59.999Z';
    if(Date.parse(current[id].sourceStoredAt)>Date.parse(verifiedAt))remember({...current[id],sourceStoredAt:verifiedAt});
   }
  });
  const files={'2':'eia-us-regular-gasoline-weekly.json','16':'treasury-mts-customs-duties.json','22':'bls-cpi-ppi3.json','23':'bls-cpi-ppi3.json','24':'bls-cpi-ppi3.json','28':'census-m3-manufacturing-inventories.json','29':'fed-g17-manufacturing-ip.json'};
  for(const meta of INFLATION_CANDIDATES_7)attempt(meta.id,()=>{
   const file=path.join(root,'inflation-causal-candidates-r1',files[meta.id]),st=fs.lstatSync(file);
   if(!st.isFile()||st.isSymbolicLink()||st.size<1||st.size>8000000)throw Error('FILE');
   projectInflationCandidate7Row(meta,JSON.parse(fs.readFileSync(file,'utf8')),{now,captureHistory:capture});
  });
  stage='PIT_SNAPSHOTS';
  for(const [id,dataset] of Object.entries(PIT)){
   const meta=INFLATION_CAUSAL_19.find(m=>m.id===id);
   const snapshots=native.prepare("SELECT snapshot_sha256,retrieved_at,history_mode,row_count,chunk_hashes_json,provenance_json FROM api_history_snapshots_v1 WHERE provider='FRED' AND dataset=? AND history_mode='INITIAL_RELEASE_ONLY' AND retrieved_at<=? ORDER BY retrieved_at LIMIT 100").all(dataset,new Date(now).toISOString());
   for(const s of snapshots)try{
    const chunks=JSON.parse(s.chunk_hashes_json),provenance=JSON.parse(s.provenance_json);
    if(!Array.isArray(chunks)||!chunks.length||chunks.length>100||sha(JSON.stringify({schemaVersion:1,provider:'FRED',dataset,provenance,chunks}))!==s.snapshot_sha256)throw Error('MANIFEST');
    const rows=[];for(const h of chunks){
     const c=native.prepare("SELECT payload_json,row_count FROM api_history_chunks_v1 WHERE provider='FRED' AND dataset=? AND chunk_sha256=?").get(dataset,h);
     if(!c||sha(c.payload_json)!==h)throw Error('CHUNK');
     const p=JSON.parse(c.payload_json);if(!Array.isArray(p)||p.length!==c.row_count)throw Error('COUNT');rows.push(...p);
    }
    if(rows.length!==s.row_count)throw Error('TOTAL');
    summarize(meta,rows.filter(r=>validTime(r.availableAt)&&Date.parse(r.availableAt)<=Date.parse(s.retrieved_at)),s.retrieved_at,{captureHistory:remember});
   }catch{warnings[id]=(warnings[id]??0)+1;}
  }
  stage='MACRO_BATCHES';
  // Existing macro batches retain original stored_at; never use observation date as vintage.
  for(const s of native.prepare("SELECT body,stored_at FROM market_input_batches_v1 WHERE batch_key LIKE 'macro:%' AND stored_at<=? ORDER BY stored_at LIMIT 370").all(now))try{
   const doc=JSON.parse(s.body.startsWith('gzip:')?gunzipSync(Buffer.from(s.body.slice(5),'base64'),{maxOutputLength:30000000}).toString('utf8'):s.body);
   for(const [id,dataset] of [['18','DTWEXBGS']]){
    const meta=INFLATION_CAUSAL_19.find(m=>m.id===id);
    summarize(meta,doc.series?.[dataset],Number(s.stored_at),{captureHistory:remember});
   }
  }catch{warnings.macro=(warnings.macro??0)+1;}
  stage='CANDIDATE_BACKUPS';
  // Candidate parsed backups are content-addressed and retain original stored timestamp.
  const dir=path.join(root,'inflation-causal-candidates-r1','backups');
  for(const name of fs.readdirSync(dir).slice(0,2000)){
   const match=name.match(/^bls-cpi-ppi3-([a-f0-9]{64})\.json$/);if(!match)continue;
   try{const file=path.join(dir,name),st=fs.lstatSync(file);if(!st.isFile()||st.isSymbolicLink()||st.size>8000000)throw Error('FILE');
    const bytes=fs.readFileSync(file);if(sha(bytes)!==match[1])throw Error('HASH');
    const doc=JSON.parse(bytes.toString('utf8'));
    for(const meta of INFLATION_CANDIDATES_7.filter(m=>['22','23','24'].includes(m.id)))projectInflationCandidate7Row(meta,doc,{now,captureHistory:remember});
   }catch{warnings.backup=(warnings.backup??0)+1;}
  }
  stage='AS_OF_CALCULATION';
  const allIds=[...Object.keys(INFLATION30_WEIGHTS),'headlinePce'];
  if(observationPeriodResearch){
   // Separate, non-PIT feasibility only. Keep true sourceStoredAt and actual
   // evaluation clock; restrict observations to each historical period.
   // Missing release dates are NOT invented. No score is a historical live score.
   const latest=selectInflation30SnapshotsAsOf(histories,now);
   const legacy=await loadStoredInflationSeries(db,{asOf});
   for(const [id,dataset] of Object.entries(LEGACY))if(legacy.snapshots[dataset]?.historyMode==='CURRENT_VINTAGE_ONLY')
    latest[id]={id,series:dataset,sourceStoredAt:legacy.snapshots[dataset].retrievedAt,observations:legacy.series[dataset]};
   const nativeIds=new Set(['2','3','18']),quarterIds=new Set(['13','14']);
   const dateOf=r=>r.date??r.observationDate??r.month;
   const monthEnd=(y,m)=>new Date(Date.UTC(y,m,0)).toISOString().slice(0,10);
   const clip=(row,id,day)=>{
    const end=Date.parse(day+'T23:59:59.999Z');
    const observations=row.observations.filter(r=>{
     const d=dateOf(r);if(typeof d!=='string'||!/^\d{4}-\d{2}(?:-\d{2})?$/.test(d))return false;
     const full=d.length===7?d+'-01':d;
     if(r.availableAt!=null&&(!validTime(r.availableAt)||Date.parse(r.availableAt)>end))return false;
     if(nativeIds.has(id))return full<=day;
     if(full.slice(0,7)>=day.slice(0,7))return false;
     if(quarterIds.has(id)){
      const y=Number(full.slice(0,4)),m=Number(full.slice(5,7));
      return (m-1)%3===0&&monthEnd(y,m+2)<=day;
     }
     return true;
    });
    return {...row,observations};
   };
   const days=[],missingCounts={},failedDays=[],candidateDays=[],reasonCounts={},coverageDays={},stress1=[],stress9=[];
   let normalizeMs=0,resolverMs=0,completeMismatch=0,exceptions=0,rejected=0;
   const original=normalizeInflation30InputsV2({sources:latest,asOf,now}).result;
   const startLoop=performance.now();
   for(let t=Date.parse(first+'T00:00:00Z');t<=Date.parse(asOf+'T00:00:00Z');t+=86400000){
    const date=new Date(t).toISOString().slice(0,10);
    const clipped=Object.fromEntries(allIds.filter(id=>latest[id]).map(id=>[id,clip(latest[id],id,date)]));
    try{
     const n0=performance.now(),c=normalizeInflation30InputsV2({sources:clipped,asOf,now});
     normalizeMs+=performance.now()-n0;
     const r=c.result,r0=performance.now(),p=partialCandidate(r);
     resolverMs+=performance.now()-r0;
     if(r.status==='READY'){
      days.push({date,score:r.score});
      if(!p||p.value!==r.score)completeMismatch++;
      for(const [ids,xs] of [[['28'],stress1],[['22','23','28'],stress9]]){
       const m=partialCandidate(masked(r,ids));
       if(m)xs.push({delta:m.value-r.score,bandChanged:band(m.value)!==band(r.score)});
      }
     }else{
      failedDays.push({date,missing:r.missingFactors,reasons:c.reasons});
      for(const id of r.missingFactors){
       missingCounts[id]=(missingCounts[id]??0)+1;
       const reason=id+':'+(c.reasons[id]??'UNSPECIFIED');
       reasonCounts[reason]=(reasonCounts[reason]??0)+1;
      }
     }
     if(p){
      coverageDays[p.coverage]=(coverageDays[p.coverage]??0)+1;
      candidateDays.push({date,score:p.value,coverage:p.coverage,missing:p.missing});
     }else{rejected++;candidateDays.push({date,score:null,coverage:null});}
    }catch{exceptions++;failedDays.push({date,missing:['CALCULATION_ERROR']});candidateDays.push({date,score:null,coverage:null});}
   }
   const loopMs=performance.now()-startLoop,valid=candidateDays.filter(p=>finiteScore(p.score));
   const periods={week:[7,7],month:[30,14],threeMonth:[90,21],sixMonth:[180,30],year:[365,45]};
   const comparisons={};
   for(const [key,[lag,tolerance]] of Object.entries(periods)){
    const target=new Date(Date.parse(asOf+'T00:00:00Z')-lag*86400000).toISOString().slice(0,10);
    const previous=valid.filter(p=>p.date<=target).at(-1);
    comparisons[key]=previous&&Date.parse(target)-Date.parse(previous.date)<=tolerance*86400000&&finiteScore(original.score)?{date:previous.date,delta:Math.round((original.score-previous.score)*10)/10,coverage:previous.coverage}:null;
   }
   return {contract:'RESEARCH_ONLY_PARTIAL_BACKCAST_NOT_PIT',publicationAllowed:false,asOf,sourceCount:Object.keys(latest).length,originalCurrentStatus:original.status,originalCurrentScore:original.score,slots:candidateDays.length,baselineValid:days.length,candidateValid:valid.length,coverageDays,missingCounts,reasonCounts,completeMismatch,exceptions,rejected,first:valid[0]?.date??null,last:valid.at(-1)?.date??null,current:candidateDays.at(-1),comparisons,stress:{missing1:summarizeStress(stress1),missing9:summarizeStress(stress9)},timing:{loopMs,normalizeMs,resolverMs},candidateDays,failedDays,warnings,checks:[1],operationalWrites:0};
  }

  const nonLegacy=allIds.filter(id=>!Object.hasOwn(LEGACY,id));
  const coverage=Object.fromEntries(nonLegacy.map(id=>[id,{count:histories[id]?.length??0,earliest:histories[id]?.map(r=>r.sourceStoredAt).sort()[0]??null,latest:histories[id]?.map(r=>r.sourceStoredAt).sort().at(-1)??null}]));
  const result=[],missingCounts={},unavailableByDay=[];
  for(let t=Date.parse(first+'T00:00:00Z');t<=Date.parse(asOf+'T00:00:00Z');t+=86400000){
   const day=new Date(t).toISOString().slice(0,10),cutoff=t+86400000-1;
   const selected=selectInflation30SnapshotsAsOf(histories,cutoff);
   const missing=nonLegacy.filter(id=>!selected[id]);
   if(missing.length){for(const id of missing)missingCounts[id]=(missingCounts[id]??0)+1;result.push({date:day,score:null});continue;}
   const legacy=await loadStoredInflationSeries(db,{asOf:day});
   for(const [id,dataset] of Object.entries(LEGACY))if(legacy.snapshots[dataset]?.historyMode==='CURRENT_VINTAGE_ONLY')selected[id]={id,series:dataset,sourceStoredAt:legacy.snapshots[dataset].retrievedAt,observations:legacy.series[dataset]};
   const calc=normalizeInflation30InputsV2({sources:selected,asOf:day,now:cutoff});
   result.push({date:day,score:calc.result.status==='READY'?calc.result.score:null});
   if(calc.result.status!=='READY')unavailableByDay.push({date:day,missing:calc.result.missingFactors,reasons:calc.reasons});
  }
  const valid=result.filter(x=>x.score!==null);
  return {asOf,priorProof,coverage,warnings,missingCounts,unavailableByDay,slots:result.length,validCount:valid.length,valid,checks:[1],operationalWrites:0};
 }catch(e){return {status:'REPLAY_INCOMPLETE',failedStage:stage,diagnostic:['ERR_ACCESS_DENIED','ERR_SQLITE_ERROR','ENOENT'].includes(e?.code)?e.code:e?.name==='TypeError'?'TypeError':'Error',warnings,checks:[],operationalWrites:0};}finally{native.close();}
}

export function simulateW01PartialBackcast(root){return replayW01History(root,new Date().toISOString().slice(0,10),{observationPeriodResearch:true});}
