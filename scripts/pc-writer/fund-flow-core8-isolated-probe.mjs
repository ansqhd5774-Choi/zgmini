import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {localDatabase} from './local-db.mjs';
import {marketOperationalStore} from '../../worker/market-operational-store.mjs';
import {createQuotaFetch} from './quota-fetch.mjs';
import {collectCore8Funding,assertCore8Url,OFR_IDS,OFR_SPLIT_IDS} from './fund-flow-core8-provider.mjs';
import {openCore8SavedReader} from './fund-flow-core8-saved-reader.mjs';
import {evaluateCore8Stress} from './fund-flow-core8-backtest.mjs';
import {FUNDING_BATCH,FUNDING_IDS} from './fund-flow-core8-funding-storage.mjs';

export async function probeCore8Funding({now=Date.now(),fetchImpl=globalThis.fetch,savedReader=null}={}){
 if(savedReader!==null&&typeof savedReader.readInput!=='function')throw Error('CORE8_BACKTEST_READER');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'core8-probe-'));
 const file=path.join(dir,'core.sqlite');
 let db;
 const receipts=[];
 let stage='CORE8_QUOTA_INIT_FAILED';
 try{
  const {fetch:quotaFetch}=createQuotaFetch({base:dir,mode:'observe',originalFetch:async(url,init)=>{
   const target=new URL(assertCore8Url(url));
   if(!['markets.newyorkfed.org','data.financialresearch.gov'].includes(target.hostname)||init?.redirect!=='error'||(init?.method??'GET')!=='GET'||init?.body!=null)throw Error('CORE8_PROBE_SCOPE');
   const response=await fetchImpl(target.href,init);
   receipts.push({url:target.href,status:response.status});
   return response;
  }});
  stage='CORE8_SQLITE_INIT_FAILED';
  db=localDatabase(file);
  stage='CORE8_COLLECTION_FAILED';
  const collectionStart=performance.now();
  const result=await collectCore8Funding({store:marketOperationalStore(db),quotaFetch,now});
  const metrics={collectionMs:performance.now()-collectionStart};
  if(result.status!=='STORED'||receipts.length!==2+OFR_IDS.length+OFR_SPLIT_IDS.length)throw Error('CORE8_PROBE_INCOMPLETE');
  stage='CORE8_SQLITE_READ_FAILED';
  const before=await marketOperationalStore(db).readInput(FUNDING_BATCH);
  stage='CORE8_SQLITE_REOPEN_FAILED';
  db.close();db=null;
  db=localDatabase(file);
  const after=await marketOperationalStore(db).readInput(FUNDING_BATCH);
  if(JSON.stringify(before)!==JSON.stringify(after))throw Error('CORE8_PROBE_READBACK');
  stage='CORE8_SERIES_VALIDATION_FAILED';
  const series=Object.fromEntries([...FUNDING_IDS,...OFR_SPLIT_IDS].map(id=>{
   const rows=after.body.series[id];
   if(!rows.length||rows.some(r=>!Number.isFinite(r.value)))throw Error('CORE8_PROBE_INVALID_SERIES');
   return [id,{count:rows.length,first:rows[0].observationDate,last:rows.at(-1).observationDate}];
  }));
  const splitDates=OFR_SPLIT_IDS.map(id=>new Set(after.body.series[id].map(r=>r.observationDate)));
  const union=[...new Set(splitDates.flatMap(d=>[...d]))].sort();
  const splitCoverage=Object.fromEntries(OFR_SPLIT_IDS.map((id,i)=>[id,{...series[id],missingPeerDates:union.filter(d=>!splitDates[i].has(d))}]));
  stage='CORE8_BACKTEST_FAILED';
  const reader={
   readInput:async key=>{
    if(key===FUNDING_BATCH)return structuredClone(after);
    if(!['macro','fundFlowCore8','fundFlows','fundFlowCore8SecUsd','fundFlowCore8Tic'].includes(key))throw Error('CORE8_BACKTEST_KEY');
    return structuredClone(await savedReader.readInput(key));
   }
  };
  const backtest=savedReader===null?null:await evaluateCore8Stress(reader,{metrics});
  const coreBacktest=savedReader===null?null:await evaluateCore8Stress(reader,{mode:'core'});
  return {status:'PASS',operationalWrites:0,publicationAllowed:false,result:{publicationAllowed:false,sqliteReopened:true,series,splitCoverage,receipts,...(backtest===null?{}:{backtest,coreBacktest,metrics}),batchSha256:createHash('sha256').update(JSON.stringify(after.body)).digest('hex')}};
 }catch(e){const code=stage==='CORE8_COLLECTION_FAILED'&&/^CORE8_PROVIDER_HTTP_[45][0-9]{2}$/.test(e?.message??'')?e.message:stage;throw Object.assign(new Error(code),{code,...(/^CORE8_PROVIDER_HTTP_[45][0-9]{2}$/.test(code)?{provider:e.provider,seriesId:e.seriesId,httpStatus:e.httpStatus,providerCalls:receipts.length}:{})});}finally{if(db)db.close();fs.rmSync(dir,{recursive:true,force:true});}
}

export async function researchCore8Funding(file){
 const savedReader=openCore8SavedReader(file);
 try{return await probeCore8Funding({savedReader});}finally{savedReader.close();}
}
