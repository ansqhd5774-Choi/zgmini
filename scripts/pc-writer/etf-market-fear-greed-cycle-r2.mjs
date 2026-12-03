// Existing Core paid archive, local checkpoint, and authenticated D1 connection.
// Daily model only: never synthesize minute observations or expose raw prices.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {checkApprovedPcRuntime} from './us-breadth-paid-r2-cycle.mjs';
import {paidDates} from './marketparquet-paid-store.mjs';
import {calculateStoredEtfMarketHistory} from './etf-market-fear-greed-stored-r2.mjs';
import {ETF_FG_REVISION,DOW_ETF_FG_REVISION,RUSSELL_ETF_FG_REVISION} from '../../lib/etf-market-fear-greed-r2.mjs';
import {latestCompletedSession} from '../../lib/market-score/breadth-b1-r3-calendar.mjs';
import {NASDAQ_FG_PUBLIC_KEY,DOW_FG_PUBLIC_KEY,RUSSELL_FG_PUBLIC_KEY,projectNasdaqStoredScore,projectDowStoredScore,projectRussellStoredScore} from '../../worker/nasdaq-fg-public-r1.mjs';
import {client,credential} from './d1.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const select="SELECT body,stored_at FROM public_feed_snapshots_v1 WHERE kind='output' AND feed_key=? AND snapshot_key='current'";
const stop=(status,details={})=>({status,d1Writes:0,providerCalls:0,...details});
const NASDAQ_PUBLICATION=Object.freeze({market:'nasdaq',key:NASDAQ_FG_PUBLIC_KEY,schema:'ZGMINI_NASDAQ_ETF_FG_PUBLIC_V2',
 revision:ETF_FG_REVISION,filePrefix:'nasdaq-etf-r2-',project:projectNasdaqStoredScore});
const DOW_PUBLICATION=Object.freeze({market:'dow',key:DOW_FG_PUBLIC_KEY,schema:'ZGMINI_DOW_ETF_FG_PUBLIC_V1',
 revision:DOW_ETF_FG_REVISION,filePrefix:'dow-etf-r1-',project:projectDowStoredScore});
const RUSSELL_PUBLICATION=Object.freeze({market:'russell',key:RUSSELL_FG_PUBLIC_KEY,schema:'ZGMINI_RUSSELL_ETF_FG_PUBLIC_V1',
 revision:RUSSELL_ETF_FG_REVISION,filePrefix:'russell-etf-r1-',project:projectRussellStoredScore});
export async function runPaidEtfRussellCycle(base,options={}){
 return runPaidEtfCycle(base,RUSSELL_PUBLICATION,options);
}
export async function runPaidEtfNasdaqCycle(base,options={}){
 return runPaidEtfCycle(base,NASDAQ_PUBLICATION,options);
}
// Dow entrypoint uses the same approved runtime and existing shared Core archive.
export async function runPaidEtfDowCycle(base,options={}){
 return runPaidEtfCycle(base,DOW_PUBLICATION,options);
}
async function runPaidEtfCycle(base,contract,{now=Date.now()}={}){
 const installed=checkApprovedPcRuntime(base);
 if(!installed.ok)return stop(installed.status);
 const throughDate=paidDates(base,'etf_daily').filter(d=>d<=latestCompletedSession(new Date(now))).at(-1);
 if(!throughDate)return stop('ETF_ARCHIVE_NOT_CONNECTED');
 const remote=client(installed.config,()=>credential(installed.root)),dbId=installed.config.core;
 let preimage,previous=null;
 try{
  preimage=(await remote.query(dbId,select,[contract.key])).results?.[0]??null;
  if(preimage){
   previous=JSON.parse(preimage.body);
   if(contract.project({body:previous,storedAt:Number(preimage.stored_at)},{now:Number(preimage.stored_at)}).status!=='READY')
    return stop('ETF_FG_PREIMAGE_INVALID_PRESERVED');
   if(previous.observationDate>=throughDate)return stop('ETF_FG_EXISTING_DATE_PRESERVED',{observationDate:previous.observationDate});
  }
 }catch{return stop('ETF_FG_PREIMAGE_UNKNOWN_NO_RETRY');}
 const result=await calculateStoredEtfMarketHistory(base,{now,throughDate,market:contract.market});
 if(result.status!=='CANDIDATE'||result.ready!==250)return stop('ETF_FG_INPUTS_INCOMPLETE',{reason:result.status,missingDates:result.missingDates?.length??null,missingSymbols:result.missingSymbols??null,ready:result.ready??0});
 // The candidate is produced by the authenticated paid receipt reader in this
 // process, not from an arbitrary supplied publication flag or JSON document.
 if(contract.market!=='nasdaq'&&(result.market!==contract.market||result.revision!==contract.revision))return stop('ETF_FG_PUBLIC_RECORD_NOT_READY');
 const bytes=Buffer.from(JSON.stringify(result)+'\n'),fingerprint=sha(bytes);
 const dir=path.join(base,'marketparquet-paid','derived'),file=path.join(dir,contract.filePrefix+fingerprint+'.json');
 fs.mkdirSync(dir,{recursive:true});
 try{fs.writeFileSync(file,bytes,{flag:'wx'});}catch(e){if(e.code!=='EEXIST')throw e;}
 if(!fs.readFileSync(file).equals(bytes))return stop('ETF_FG_PRIVATE_READBACK_FAILED');
 // Preserve verified previously published points. A later split-adjusted
 // vintage may not silently rewrite the historical public curve.
 const old=new Map((previous?.history??[]).filter(p=>p.score!==null).map(p=>[p.date,p.score]));
 const history=result.points.map(p=>({date:p.date,score:old.has(p.date)?old.get(p.date):p.score}));
 const stamp=new Date(now).toISOString(),record={
  schema:contract.schema,revision:contract.revision,market:contract.market,status:'READY',
  source:'MARKETPARQUET_PAID',priceMode:'SPLIT_ADJUSTED_DAILY_CLOSE',publicationAllowed:true,
  sourceFileSha256:fingerprint,observationDate:throughDate,score:history.at(-1).score,
  sourceStoredAt:stamp,updatedAt:stamp,history,
 };
 if(contract.project({body:record,storedAt:now},{now}).status!=='READY')return stop('ETF_FG_PUBLIC_RECORD_NOT_READY');
 if(now<=Number(preimage?.stored_at??0))return stop('ETF_FG_CAS_TIME_CONFLICT');
 const body=JSON.stringify(record);
 const sql=preimage?"UPDATE public_feed_snapshots_v1 SET body=?,stored_at=? WHERE kind='output' AND feed_key=? AND snapshot_key='current' AND body=? AND stored_at=?":
 "INSERT INTO public_feed_snapshots_v1(kind,feed_key,snapshot_key,body,stored_at) VALUES('output',?,'current',?,?) ON CONFLICT(kind,feed_key,snapshot_key) DO NOTHING";
 const params=preimage?[body,now,contract.key,preimage.body,preimage.stored_at]:[contract.key,body,now];
 let applied,after;
 try{
  applied=await remote.request(dbId,[{sql,params}]);
  after=(await remote.query(dbId,select,[contract.key])).results?.[0];
 }catch{return {status:'ETF_FG_D1_OUTCOME_UNKNOWN_NO_RETRY',d1Writes:null,providerCalls:0};}
 if(after?.body!==body||Number(after.stored_at)!==now||applied?.[0]?.meta?.changes!==1)
  return {status:'ETF_FG_D1_CAS_READBACK_UNVERIFIED',d1Writes:null,providerCalls:0};
 return {status:'ETF_FG_D1_CAS_READBACK_VERIFIED',d1Writes:1,providerCalls:0,observationDate:throughDate,score:record.score,points:history.length,sourceFileSha256:fingerprint};
}
