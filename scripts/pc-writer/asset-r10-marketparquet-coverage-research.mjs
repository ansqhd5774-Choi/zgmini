import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {loadStoredMarketParquetR10Quality} from './asset-r10-marketparquet-stored.mjs';

// Private research result only, no operational state mutation.
export async function auditStoredR10PaidCoverage(base,{asOfDate}={}){
 const file=path.join(base,'local-asset-bubble-r10-pit-compatible-universe.json');
 const bytes=fs.readFileSync(file);
 const pit=JSON.parse(bytes.toString('utf8'));
 const result=await loadStoredMarketParquetR10Quality(base,{pit,asOfDate});
 const {rows=[],receipts=[],...summary}=result;
 return {...summary,pitSha256:createHash('sha256').update(bytes).digest('hex'),
  firstObservation:rows[0]?.observationDate??null,lastObservation:rows.at(-1)?.observationDate??null,
  observationCount:rows.length,firstReady:rows.find(r=>r.participation!==null)?.observationDate??null,
  lastReady:rows.findLast(r=>r.participation!==null)?.observationDate??null,
  months:[...new Set(rows.map(r=>r.observationDate.slice(0,7)))].map(month=>{
   const m=rows.filter(r=>r.observationDate.startsWith(month));
   return {month,observations:m.length,ready:m.filter(r=>r.participation!==null).length,lastDate:m.at(-1).observationDate,lastCoverage:m.at(-1).coverage};
  }),
  qualityRows:rows.map(({missing,...r})=>r),receipts};
}
