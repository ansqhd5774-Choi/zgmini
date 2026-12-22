import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {localDatabase} from './local-db.mjs';
import {marketOperationalStore} from '../../worker/market-operational-store.mjs';
import {createQuotaFetch} from './quota-fetch.mjs';
import {collectCore8Funding,assertCore8Url} from './fund-flow-core8-provider.mjs';
import {FUNDING_BATCH,FUNDING_IDS} from './fund-flow-core8-funding-storage.mjs';

export async function probeCore8Funding({now=Date.now(),fetchImpl=globalThis.fetch}={}){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'core8-probe-'));
 const file=path.join(dir,'core.sqlite');
 let db;
 const receipts=[];
 try{
  const {fetch:quotaFetch}=createQuotaFetch({base:dir,mode:'observe',originalFetch:async(url,init)=>{
   const target=new URL(assertCore8Url(url));
   if(!['markets.newyorkfed.org','data.financialresearch.gov'].includes(target.hostname)||init?.redirect!=='error'||(init?.method??'GET')!=='GET'||init?.body!=null)throw Error('CORE8_PROBE_SCOPE');
   const response=await fetchImpl(target.href,init);
   receipts.push({url:target.href,status:response.status});
   return response;
  }});
  db=localDatabase(file);
  const result=await collectCore8Funding({store:marketOperationalStore(db),quotaFetch,now});
  if(result.status!=='STORED'||receipts.length!==4)throw Error('CORE8_PROBE_INCOMPLETE');
  const before=await marketOperationalStore(db).readInput(FUNDING_BATCH);
  db.close();db=null;
  db=localDatabase(file);
  const after=await marketOperationalStore(db).readInput(FUNDING_BATCH);
  if(JSON.stringify(before)!==JSON.stringify(after))throw Error('CORE8_PROBE_READBACK');
  const series=Object.fromEntries(FUNDING_IDS.map(id=>{
   const rows=after.body.series[id];
   if(!rows.length||rows.some(r=>!Number.isFinite(r.value)))throw Error('CORE8_PROBE_INVALID_SERIES');
   return [id,{count:rows.length,first:rows[0].observationDate,last:rows.at(-1).observationDate}];
  }));
  return {status:'PASS',operationalWrites:0,publicationAllowed:false,result:{publicationAllowed:false,sqliteReopened:true,series,receipts,batchSha256:createHash('sha256').update(JSON.stringify(after.body)).digest('hex')}};
 }finally{if(db)db.close();fs.rmSync(dir,{recursive:true,force:true});}
}
