// Explicit equity warmup preparation; never opens the operating database.
import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';
import {localDatabase} from './local-db.mjs';import {loadLocalProviders} from './local-env.mjs';
import {publicFeedStore} from '../../worker/public-feed-store.mjs';
import {Rev7FscStore,FSC_HISTORY_KIND} from '../../worker/korea-rev7-fsc-store.mjs';
import {previousRev7Candidate} from '../../worker/korea-rev7-backfill.mjs';
import {fetchFscRows} from '../../worker/korea-rev7-fsc.mjs';
import {stockRows} from '../../worker/korea-rev7-provider.mjs';
async function fetchWarmupDate(date,{fscKey,fetchImpl}){
 const {rows,requests}=await fetchFscRows({FSC_API_KEY:fscKey},'equities',{basDt:date},{fetchImpl});
 const markets={};
 for(const market of ['KOSPI','KOSDAQ','KONEX']){
  const source=rows.filter(r=>r.mrktCtg===market),normalized=stockRows(source,date);
  if(normalized.length!==source.length)throw Error('KOREA_WARMUP_INVALID_PRICE');
  const extra=new Map(source.map(r=>[r.isinCd,r]));
  markets[market]={rows:normalized.map(r=>{
   if(market!=='KONEX')return r;const raw=extra.get(r.securityId);
   if(['trPrc','mrktTotAmt','lstgStCnt'].some(k=>raw[k]==null||!/^\d+$/.test(String(raw[k]))||!Number.isSafeInteger(Number(raw[k]))))throw Error('KOREA_WARMUP_KONEX_FIELDS');
   return {...r,tradeValue:Number(raw.trPrc),marketCap:Number(raw.mrktTotAmt),listedShares:Number(raw.lstgStCnt)};
  }),close:null};
 }
 if(rows.length&&Object.values(markets).some(m=>!m.rows.length))throw Error('KOREA_WARMUP_MARKET_MISSING');
 return {scope:'EQUITIES_WARMUP_ONLY',requestedDate:date,status:rows.length?'SUCCESS':'NO_TRADING_OBSERVATION',complete:true,rows:markets.KOSPI.rows,marketInputs:markets,series:{date,kospiClose:null,vkospi200Close:null,putCallRatio:null,ktbTotalReturn:null},fscRequestCount:requests};
}
export async function collectKoreaHistoryExtension({directory,fscKey,fetchDate=fetchWarmupDate,fetchImpl=fetch,targetDates=75,maxDates=16,maxRequests=40,maxRunMs=180000}={}){
 if(!Number.isSafeInteger(targetDates)||targetDates<1||targetDates>75||!Number.isSafeInteger(maxDates)||maxDates<1||maxDates>16)throw Error('KOREA_EXTENSION_SCOPE');
 const actual=path.resolve(fs.existsSync(directory)?fs.realpathSync(directory):directory).toLowerCase(),operating=path.resolve('E:/ZGmini/data/pc-writer').toLowerCase();
 if(actual===operating||actual.startsWith(operating+path.sep))throw Error('KOREA_EXTENSION_OPERATING_STORE_DENIED');
 const db=localDatabase(path.join(directory,'storage','core.sqlite'));let requests=0,added=0;
 try{
  await publicFeedStore(db).initialize();const store=new Rev7FscStore(db);if(!await store.acquireLease())return {status:'ALREADY_RUNNING',providerRequests:0};
  try{
   const dates=(await db.prepare("SELECT snapshot_key AS date,body FROM public_feed_snapshots_v1 WHERE kind=? AND feed_key='equity-warmup' ORDER BY snapshot_key").bind(FSC_HISTORY_KIND).all()).results;
   let successful=dates.filter(r=>JSON.parse(r.body).status==='SUCCESS').length,date=dates.length?previousRev7Candidate(dates[0].date):'20230125';
   const deadline=Date.now()+maxRunMs;
   const bounded=async(...args)=>{if(requests>=maxRequests||Date.now()>=deadline)throw Error('FSC_REQUEST_BUDGET_EXHAUSTED');requests++;return fetchImpl(...args);};
   for(let examined=0;examined<32&&added<maxDates&&successful<targetDates&&Date.now()<deadline;examined++,date=previousRev7Candidate(date)){
    if([0,6].includes(new Date(date.slice(0,4)+'-'+date.slice(4,6)+'-'+date.slice(6)+'T00:00:00Z').getUTCDay()))continue;
    await store.renewLease();const s=await fetchDate(date,{fscKey,fetchImpl:bounded});
    if(s.scope!=='EQUITIES_WARMUP_ONLY'||s.requestedDate!==date||!s.complete||!['SUCCESS','NO_TRADING_OBSERVATION'].includes(s.status))throw Error('KOREA_EXTENSION_SOURCE_SCOPE');
    await db.batch([store.guard(),store.statement('equity-warmup',date,s)]);
    if(s.status==='SUCCESS'){successful++;added++;}
   }
   return {status:successful>=targetDates?'COMPLETE':'CHUNK_COMPLETE',scope:'EQUITIES_WARMUP_ONLY',successfulTradingDates:successful,additionalSuccessfulDates:added,providerRequests:requests,operationalWrites:0,publicationAllowed:false};
  }finally{await store.releaseLease();}
 }catch(e){const c=e.code??e.message;return {status:'ERROR',code:/^[A-Z][A-Z0-9_]+$/.test(c??'')?c:'KOREA_EXTENSION_FAILED',providerRequests:requests,additionalSuccessfulDates:added,operationalWrites:0,publicationAllowed:false};}
 finally{db.close();}
}
async function main(){
 if(process.argv.slice(2).join(' ')!=='--collect-one-chunk')throw Error('KOREA_EXTENSION_SCOPE');
 const base='E:/ZGmini/data/pc-writer',directory='E:/ZGmini/data/korea-2535-history-extension';
 const result=await collectKoreaHistoryExtension({directory,fscKey:loadLocalProviders(base).FSC_API_KEY});
 fs.writeFileSync(path.join(directory,'last-chunk.json'),JSON.stringify({at:new Date().toISOString(),...result},null,2)+'\n');return result;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)main().then(r=>{console.log(JSON.stringify(r));if(r.status==='ERROR')process.exitCode=1;}).catch(e=>{console.log(JSON.stringify({status:'ERROR',code:/^[A-Z][A-Z0-9_]+$/.test(e.message??'')?e.message:'KOREA_EXTENSION_FAILED'}));process.exitCode=1;});
