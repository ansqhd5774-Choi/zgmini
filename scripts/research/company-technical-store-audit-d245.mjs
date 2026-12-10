// #1883 D245-3: bounded, private, read-only verification of existing paid store.
import fs from 'node:fs';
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
export function inspectCompanyTechnicalStore(base,submissionDir,supplementalFile,request){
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
