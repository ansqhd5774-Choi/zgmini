import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

const fields={clpr:'close',hipr:'high',lopr:'low',vs:'changeAmount',trqu:'shareVolume',trPrc:'tradeValue',mrktTotAmt:'marketCap',lstgStCnt:'listedShares'};
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');

export function validateKonexBackfill(directory,dates,{expectedRows=114651,expectedDates=955}={}){
 if(!Array.isArray(dates)||dates.length!==expectedDates||new Set(dates).size!==dates.length||dates.some(d=>typeof d!=='string'||!/^\d{8}$/.test(d)))throw Error('KONEX_EXPECTED_DATES');
 const ordered=[...dates].sort(),inputs=new Map(),manifest=[],securities=new Set();
 const files=fs.readdirSync(directory).filter(n=>/^\d{8}\.json$/.test(n)).sort();
 if(JSON.stringify(files)!==JSON.stringify(ordered.map(d=>d+'.json')))throw Error('KONEX_FILE_COVERAGE');
 let totalRows=0;
 for(const date of ordered){
  const name=date+'.json',file=path.join(directory,name);
  if(!fs.lstatSync(file).isFile())throw Error('KONEX_NOT_REGULAR_FILE:'+date);
  const bytes=fs.readFileSync(file),p=JSON.parse(bytes.toString('utf8'));
  if(p.date!==date||p.market!=='KONEX'||p.source!=='FSC'||p.publicationAllowed!==false||!Array.isArray(p.rows)||!p.rows.length||p.rowCount!==p.rows.length||!Number.isFinite(Date.parse(p.collectedAt)))throw Error('KONEX_ENVELOPE:'+date);
  const seen=new Set();
  const rows=p.rows.map(r=>{
   if(!r||r.basDt!==date||r.mrktCtg!=='KONEX'||typeof r.isinCd!=='string'||!r.isinCd.trim()||seen.has(r.isinCd))throw Error('KONEX_ROW_ID:'+date);
   seen.add(r.isinCd);securities.add(r.isinCd);
   const out={date,securityId:r.isinCd};
   for(const [source,target] of Object.entries(fields)){
    const v=r[source];
    if(v==null||!/^[-+]?\d+$/.test(String(v))||!Number.isSafeInteger(Number(v))||(source!=='vs'&&Number(v)<0))throw Error('KONEX_FIELD:'+date+':'+source);
    out[target]=Number(v);
   }
   return out;
  });
  inputs.set(date,{rows});
  totalRows+=rows.length;
  manifest.push({file:name,date,sha256:sha(bytes),bytes:bytes.length,rowCount:rows.length,collectedAt:p.collectedAt,source:'FSC'});
 }
 if(totalRows!==expectedRows)throw Error('KONEX_ROW_COUNT');
 return {inputs,manifest,manifestSha256:sha(JSON.stringify(manifest)),tradingDates:ordered.length,totalRows,uniqueSecurities:securities.size,publicationAllowed:false};
}
