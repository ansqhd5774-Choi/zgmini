import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {filingCutoffs} from './2784-sec-quarter-backcast.mjs';
export function auditBytes(raw,{from,through}){
 const doc=JSON.parse(raw.toString('utf8').replace(/^\uFEFF/,''));
 if(!doc.tickers?.includes('IONQ')||!doc.exchanges?.includes('NYSE'))throw Error('IDENTITY_INVALID');
 const cutoffs=filingCutoffs(doc,from,through);
 if(!cutoffs.length)throw Error('NO_VALID_ACCEPTANCE');
 return {cik:'0001824920',symbol:'IONQ',bytes:raw.length,sha256:createHash('sha256').update(raw).digest('hex'),filings:cutoffs.map(([accession,v])=>({accession,acceptedAt:v.acceptance_at,filedDate:v.filed})),operationalWrites:0,publicationAllowed:false};
}
export function auditRetained(file,options){
 const before=fs.lstatSync(file);
 if(!before.isFile()||before.isSymbolicLink()||before.size<1||before.size>33554432)throw Error('SOURCE_INVALID');
 const raw=fs.readFileSync(file),after=fs.lstatSync(file);
 if(before.size!==after.size||before.mtimeMs!==after.mtimeMs||before.ino!==after.ino||raw.length!==before.size)throw Error('SOURCE_CHANGED');
 return auditBytes(raw,options);
}
