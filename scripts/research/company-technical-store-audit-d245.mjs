// #1883 D245-3: bounded, private, read-only verification of existing paid store.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {compareTechnicalCandidates} from '../../lib/company-technical-candidates.mjs';
import path from 'node:path';
import {paidDates,readPaidProjection} from '../pc-writer/marketparquet-paid-store.mjs';
import {readStoredSubmissionIndex} from '../../lib/company-stored-filing-source.mjs';
import {marketParquetSymbolVariants} from '../../lib/market-score/breadth-b1-r3-history-r4.mjs';
import {isMarketSession} from '../../lib/market-score/breadth-b1-r3-calendar.mjs';

const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const need=(ok,code)=>{if(!ok)throw Error(code);};
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const fingerprints=files=>files.map(f=>{
 const s=fs.lstatSync(f);
 need(s.isFile()&&!s.isSymbolicLink()&&s.size>0,'TECH_FILE_INVALID');
 return [s.size,s.mtimeMs,s.ctimeMs,s.ino,s.dev];
});
function sessions(from,through){
 need(day(from)&&day(through)&&from<=through&&Date.parse(through)-Date.parse(from)<=380*86400000,'TECH_DATE_SCOPE_INVALID');
 const out=[];
 for(let t=Date.parse(from);t<=Date.parse(through);t+=86400000){
  const date=new Date(t).toISOString().slice(0,10);
  if(date!=='2025-01-09'&&isMarketSession(date))out.push(date);
 }
 return out;
}
function classifySymbol(rows,identity){
 const exact=new Set(identity.sourceSymbols);
 const candidates=new Set([...exact].flatMap(s=>marketParquetSymbolVariants(s)));
 const matches=rows.filter(r=>candidates.has(r.symbol));
 if(matches.length===0)return 'SYMBOL_MISSING';
 if(matches.length!==1)return 'SYMBOL_AMBIGUOUS';
 if(!exact.has(matches[0].symbol))return 'ALIAS_NOT_AUTHENTICATED';
 return 'VALID';
}
function windows(observations,through){
 let count=0;
 for(let i=observations.length-1;i>=0&&observations[i].status==='VALID';i--)count++;
 const latest=observations.at(-1)?.date;
 return {consecutiveValidSessions:count,windows:[['RSI14_MINIMUM',15],['SMA20',20],['SMA50',50],['SMA200',200],['VOLUME20',20],['RETURN20',21],['RETURN60',61],['RETURN120',121],['RETURN250',251]].map(([id,required])=>({id,required,available:latest===through&&count>=required}))};
}
function fixtures(){
 const id={sourceSymbols:['TEST']};
 const values=[
 ['exact',classifySymbol([{symbol:'TEST'}],id)==='VALID'],
 ['absent',classifySymbol([{symbol:'OTHER'}],id)==='SYMBOL_MISSING'],
 ['delisted only',classifySymbol([{symbol:'TEST-DELISTED'}],id)==='ALIAS_NOT_AUTHENTICATED'],
 ['ambiguous',classifySymbol([{symbol:'TEST'},{symbol:'TEST-DELISTED'}],id)==='SYMBOL_AMBIGUOUS'],
 ['duplicate',classifySymbol([{symbol:'TEST'},{symbol:'TEST'}],id)==='SYMBOL_AMBIGUOUS'],
 ['gap resets suffix',windows([{date:'2026-12-07',status:'VALID'},{date:'2026-12-08',status:'MISSING_RECEIPT'},{date:'2026-12-09',status:'VALID'}],'2026-12-09').consecutiveValidSessions===1],
 ['stale endpoint',windows(Array.from({length:251},()=>({date:'2026-12-08',status:'VALID'})),'2026-12-09').windows.every(w=>!w.available)],
 ['holiday',sessions('2026-11-25','2026-11-27').join(',')==='2026-11-25,2026-11-27']
 ];
 return values.map(([name,ok])=>({name,passed:ok}));
}
function scanCompanyTechnicalStore(base,submissionDir,supplementalFile,request,onValid){
 const result={scope:'CURRENT_IDENTITY_NOT_HISTORICAL_PIT',providerCalls:0,operationalWrites:0,d1Writes:0,publicationAllowed:false,fixtures:fixtures(),observations:[],checks:[]};
 need(result.fixtures.every(x=>x.passed),'TECH_FIXTURE_FAILED');
 need(path.isAbsolute(base)&&path.isAbsolute(submissionDir)&&path.isAbsolute(supplementalFile),'TECH_PATH_INVALID');
 const {ticker,exchange,cik,from,through}=request??{};
 const calendar=sessions(from,through);
 need(calendar.length>0&&calendar.length<=270&&calendar.at(-1)===through,'TECH_SESSION_SCOPE_INVALID');
 const observedDate=new Date().toISOString().slice(0,10);
 need(through<=observedDate,'TECH_FUTURE_DATE');
 const idx=readStoredSubmissionIndex(submissionDir,{observedDate,asOf:observedDate,supplementalFiles:[supplementalFile]});
 const identity=idx.resolve({ticker,exchange}).identity;
 result.observedAt=new Date().toISOString();
 result.identity=identity;
 result.identityIndexCounts=idx.counts;
 result.from=from;result.through=through;result.expectedSessions=calendar.length;
 if(identity.status!=='RESOLVED'||identity.cik!==cik||!identity.sourceSymbols.length){
  result.status='IDENTITY_UNVERIFIED';return result;
 }
 // Current SEC identity is not proof of historical issuer ownership.
 // No automatic DELISTED/alias fallback or synthetic gaps.
 const dir=path.join(base,'marketparquet-paid','stock_daily');
 const st=fs.lstatSync(dir);
 need(st.isDirectory()&&!st.isSymbolicLink(),'TECH_STORE_INVALID');
 const dates=paidDates(base,'stock_daily');
 need(dates.every((d,i)=>day(d)&&(!i||d>dates[i-1])),'TECH_INDEX_INVALID');
 result.receiptIndex={count:dates.length,first:dates[0]??null,latest:dates.at(-1)??null};
 const present=new Set(dates);
 result.extraInScope=dates.filter(d=>d>=from&&d<=through&&!calendar.includes(d));
 for(const date of calendar){
  const row={date,status:'MISSING_RECEIPT',rawProjectionVerified:false};
  if(present.has(date)){
   try{
    const f=path.join(dir,date+'.parquet'),files=[f,f+'.json',f+'.rows.json'];
    const before=JSON.stringify(fingerprints(files));
    const receiptBytes=fs.readFileSync(files[1]);
    need(receiptBytes.length<=32768,'TECH_RECEIPT_SIZE');
    const receipt=JSON.parse(receiptBytes.toString('utf8'));
    need(receipt.schema==='ZGMINI_MP_PAID_FILE_V1'&&receipt.plan==='full'&&receipt.assetType==='stock_daily'&&receipt.date===date&&receipt.priceMode==='SPLIT_ADJUSTED_DAILY_CLOSE'&&receipt.rawPublished===false&&hex(receipt.sha256)&&hex(receipt.projectionSha256)&&Number.isSafeInteger(receipt.rows)&&receipt.rows>0&&Number.isSafeInteger(receipt.bytes)&&receipt.bytes>0,'TECH_RECEIPT_INVALID');
    // Existing shared reader verifies raw SHA/size and projection SHA, row shape and duplicate symbols.
    const rows=readPaidProjection(base,'stock_daily',date);
    need(rows.length===receipt.rows,'TECH_RECEIPT_COUNT_MISMATCH');
    need(fs.readFileSync(files[1]).equals(receiptBytes)&&JSON.stringify(fingerprints(files))===before,'TECH_INPUT_CHANGED');
    row.rawProjectionVerified=true;
    row.status=classifySymbol(rows,identity);
    if(row.status==='VALID'&&onValid){
     const match=rows.find(x=>identity.sourceSymbols.includes(x.symbol));
     onValid({date,close:match.close,volume:match.volume},{date,rawSha256:receipt.sha256,projectionSha256:receipt.projectionSha256});
    }
   }catch(e){row.status=/^(?:MP_PAID_|TECH_)[A-Z0-9_]+$/.test(e?.message??'')?e.message:'STORED_READ_UNVERIFIED';}
  }
  result.observations.push(row);
 }
 result.counts={};
 for(const row of result.observations)result.counts[row.status]=(result.counts[row.status]??0)+1;
 result.rawProjectionVerified=result.observations.filter(x=>x.rawProjectionVerified).length;
 result.validSessions=result.counts.VALID??0;
 result.latestValid=result.observations.filter(x=>x.status==='VALID').at(-1)?.date??null;
 Object.assign(result,windows(result.observations,through));
 const indexUnchanged=JSON.stringify(paidDates(base,'stock_daily'))===JSON.stringify(dates);
 result.indexUnchanged=indexUnchanged;
 const pass=result.validSessions===calendar.length&&result.rawProjectionVerified===calendar.length&&result.extraInScope.length===0&&indexUnchanged&&result.windows.every(w=>w.available);
 result.status=pass?'CANDIDATE':'REVIEW_REQUIRED';
 if(pass)result.checks=[{identityResolved:1,verifiedSessions:result.validSessions,readyWindows:result.windows.length,fixtureCount:result.fixtures.length}];
 return result;
}

export function inspectCompanyTechnicalStore(base,submissionDir,supplementalFile,request){
 return scanCompanyTechnicalStore(base,submissionDir,supplementalFile,request);
}
function calculationFixtures(){
 const expected=sessions('2025-11-28','2026-12-09');
 const make=fn=>expected.map((date,i)=>({date,close:fn(i),volume:100+i}));
 const up=make(i=>100+i),down=make(i=>500-i),flat=make(()=>100),mixed=make(i=>100+i%5+i/10);
 const verify=rows=>compareTechnicalCandidates(rows,expected);
 const metric=(r,id)=>r.result.metrics.find(m=>m.id===id)?.value;
 const u=verify(up),d=verify(down),f=verify(flat),m=verify(mixed);
 const close=(a,b)=>Math.abs(a-b)<=1e-10*Math.max(1,Math.abs(a),Math.abs(b));
 const invalid=rows=>{const x=verify(rows);return x.result.status==='INVALID'&&x.matched===0&&x.result.metrics.every(v=>v.value===null);};
 const scaled=verify(mixed.map(r=>({...r,close:r.close*7,volume:r.volume*3})));
 return [
 ['rising RSI',u.matched===9&&metric(u,'RSI14')===100],
 ['falling RSI',d.matched===9&&metric(d,'RSI14')===0],
 ['flat RSI',f.matched===9&&metric(f,'RSI14')===50],
 ['mixed arithmetic',m.matched===9],
 ['known SMA20',close(metric(u,'SMA20'),up.at(-1).close-9.5)],
 ['known SMA50',close(metric(u,'SMA50'),up.at(-1).close-24.5)],
 ['known SMA200',close(metric(u,'SMA200'),up.at(-1).close-99.5)],
 ['known volume20',close(metric(u,'VOLUME20'),up.at(-1).volume-9.5)],
 ['known returns',[20,60,120,250].every(n=>close(metric(u,'RETURN'+n),100*n/up.at(-n-1).close))],
 ['missing date',invalid(up.filter((_,i)=>i!==20))],
 ['duplicate date',invalid(up.map((v,i)=>i===20?up[19]:v))],
 ['zero close',invalid(up.map((v,i)=>i===20?{...v,close:0}:v))],
 ['negative volume',invalid(up.map((v,i)=>i===20?{...v,volume:-1}:v))],
 ['nonfinite close',invalid(up.map((v,i)=>i===20?{...v,close:Infinity}:v))],
 ['scale invariance',scaled.matched===9&&['RSI14','RETURN20','RETURN60','RETURN120','RETURN250'].every(id=>close(metric(scaled,id),metric(m,id)))&&['SMA20','SMA50','SMA200'].every(id=>close(metric(scaled,id),7*metric(m,id)))&&close(metric(scaled,'VOLUME20'),3*metric(m,'VOLUME20'))]
 ].map(([name,passed])=>({name,passed}));
}
export function calculateCompanyTechnicalCandidates(base,submissionDir,supplementalFile,request,prior){
 const rows=[],proofs=[],fixtures=calculationFixtures();
 const out={publicationAllowed:false,providerCalls:0,operationalWrites:0,d1Writes:0,formulaCandidate:'WILDER_RSI14_SMA_VOLUME_MEAN_SIMPLE_RETURN_V1',fixtures,checks:[]};
 need(fixtures.every(x=>x.passed),'TECH_CALC_FIXTURE_FAILED');
 const scan=scanCompanyTechnicalStore(base,submissionDir,supplementalFile,request,(row,proof)=>{rows.push(row);proofs.push(proof);});
 const {observations,...audit}=scan;
 out.audit=audit;
 // Previous audit is authenticated by the existing protected-result transport.
 // It is not a substitute for same-run source integrity.
 const priorOk=prior?.status==='CANDIDATE'&&prior.publicationAllowed===false&&prior.identity?.securityKey===scan.identity?.securityKey&&prior.identity?.issuerKey===scan.identity?.issuerKey&&prior.from===scan.from&&prior.through===scan.through&&prior.expectedSessions===scan.expectedSessions&&prior.validSessions===prior.expectedSessions&&prior.rawProjectionVerified===prior.expectedSessions&&prior.indexUnchanged===true;
 out.priorScopeMatched=priorOk;
 if(!priorOk||scan.status!=='CANDIDATE'||rows.length!==scan.expectedSessions||proofs.length!==rows.length){
  out.status='REVIEW_REQUIRED';return out;
 }
 const expected=sessions(scan.from,scan.through);
 const compared=compareTechnicalCandidates(rows,expected);
 out.sourceProofSha256=createHash('sha256').update(JSON.stringify(proofs)).digest('hex');
 out.metrics=compared.result.metrics;
 out.comparisons=compared.comparisons;
 out.matched=compared.matched;
 out.status=compared.result.status==='CANDIDATE'&&compared.matched===9?'CANDIDATE':'INVALID';
 if(out.status==='CANDIDATE')out.checks=[{verifiedSessions:scan.validSessions,matchedMetrics:compared.matched,fixtureCount:fixtures.length}];
 return out;
}
