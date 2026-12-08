import {isMarketSession} from '../../lib/market-score/breadth-b1-r3-calendar.mjs';
import {marketParquetSymbolVariants} from '../../lib/market-score/breadth-b1-r3-history-r4.mjs';
import {buildMarketParquetR10QualityRows} from './asset-r10-marketparquet-input.mjs';

const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const session=d=>d!=='2025-01-09'&&isMarketSession(d);
const sha=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const halt=(status,details={})=>({status,productionEligible:false,publicationAllowed:false,providerRequests:0,operationalWrites:0,d1Writes:0,...details});

// Read-only bridge. PIT identity/rights approval is not manufactured here.
export async function loadStoredMarketParquetR10Quality(base,{pit,asOfDate,store=null,quarantinedWindows=[]}={}){
 if(typeof base!=='string'||!base||!day(asOfDate)||!day(pit?.verifiedThrough)||!Array.isArray(pit?.eligibleUniverses))
  return halt('MP_R10_STORED_ARGUMENTS_INVALID');
 const through=asOfDate<pit.verifiedThrough?asOfDate:pit.verifiedThrough;
 const universes=pit.eligibleUniverses.filter(u=>u?.tradeDate<=through&&u.tradeDate!=='2025-01-09');
 if(!universes.length||universes.some((u,i)=>!day(u.tradeDate)||!session(u.tradeDate)||(i&&u.tradeDate<=universes[i-1].tradeDate)||!Array.isArray(u.members)||u.members.length<490||u.members.length>520||new Set(u.members).size!==u.members.length||u.members.some(t=>typeof t!=='string'||!/^[A-Z0-9.\-]+$/.test(t))||(u.memberCount!=null&&u.memberCount!==u.members.length)))
  return halt('MP_R10_PIT_ROWS_INVALID');
 const first=universes[0].tradeDate,last=universes.at(-1).tradeDate;
 const calendar=[first];
 for(let d=new Date(first+'T00:00:00Z');calendar.length<200;){
  d.setUTCDate(d.getUTCDate()-1);const date=d.toISOString().slice(0,10);if(session(date))calendar.unshift(date);
 }
 for(let d=new Date(first+'T00:00:00Z');;){
  d.setUTCDate(d.getUTCDate()+1);const date=d.toISOString().slice(0,10);if(date>last)break;if(session(date))calendar.push(date);
 }
 const expected=new Set(calendar.filter(d=>d>=first));
 for(const u of universes)expected.delete(u.tradeDate);
 if(expected.size)return halt('MP_R10_PIT_SESSION_GAP',{missingPitDates:[...expected]});
 let reader=store,listed;
 try{
  reader??=await import('./marketparquet-paid-store.mjs');
  listed=reader.paidDates(base,'stock_daily');
 }catch{return halt('MP_R10_STORED_INDEX_FAILED');}
 if(!Array.isArray(listed)||listed.some((d,i)=>!day(d)||(i&&d<=listed[i-1])))return halt('MP_R10_STORED_INDEX_INVALID');
 const present=new Set(listed),missingDates=calendar.filter(d=>!present.has(d));
 const tickers=[...new Set(universes.flatMap(u=>u.members))];
 const variants=new Map(tickers.map(t=>[t,marketParquetSymbolVariants(t)]));
 const pricesByTicker=new Map(tickers.map(t=>[t,new Map()]));
 const receipts=[],failedDates=[];let ambiguousPairs=0;
 for(const date of calendar){
  if(!present.has(date))continue;
  try{
   const {receipt}=reader.readPaidDaily(base,'stock_daily',date);
   if(receipt?.schema!=='ZGMINI_MP_PAID_FILE_V1'||receipt.plan!=='full'||receipt.assetType!=='stock_daily'||receipt.date!==date||receipt.priceMode!=='SPLIT_ADJUSTED_DAILY_CLOSE'||!sha(receipt.sha256)||!sha(receipt.projectionSha256))throw Error('MP_R10_RECEIPT_INVALID');
   const rows=reader.readPaidProjection(base,'stock_daily',date);
   const map=new Map();
   for(const row of rows){
    if(row.date!==date||typeof row.symbol!=='string'||!row.symbol||map.has(row.symbol)||!Number.isFinite(row.close)||row.close<=0)throw Error('MP_R10_PRICE_ROWS_INVALID');
    map.set(row.symbol,row.close);
   }
   const assignments=new Map(),owners=new Map();
   for(const [ticker,aliases] of variants){
    const hits=aliases.filter(a=>map.has(a));
    if(hits.length!==1){if(hits.length>1)ambiguousPairs++;continue;}
    const symbol=hits[0];assignments.set(ticker,symbol);owners.set(symbol,(owners.get(symbol)??0)+1);
   }
   for(const [ticker,symbol] of assignments){
    if(owners.get(symbol)!==1){ambiguousPairs++;continue;}
    pricesByTicker.get(ticker).set(date,map.get(symbol));
   }
   receipts.push({date,sha256:receipt.sha256,projectionSha256:receipt.projectionSha256});
  }catch(e){failedDates.push({date,code:/^MP_[A-Z0-9_]+$/.test(e?.message??'')?e.message:'MP_R10_STORED_READ_FAILED'});}
 }
 const rows=buildMarketParquetR10QualityRows({calendar,eligibleUniverses:universes,pricesByTicker,quarantinedWindows});
 return halt('MP_R10_STORED_QUALITY_RESEARCH_ONLY',{
  source:'MARKETPARQUET_PAID',priceMode:'SPLIT_ADJUSTED_DAILY_CLOSE',firstRequiredDate:calendar[0],lastRequiredDate:last,
  pitVerifiedThrough:pit.verifiedThrough,asOfDate,requiredSessions:calendar.length,verifiedSessions:receipts.length,
  missingDates,failedDates,ambiguousPairs,readyObservations:rows.filter(r=>r.participation!==null).length,
  rows,receipts,
 });
}
