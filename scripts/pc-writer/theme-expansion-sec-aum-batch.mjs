import fs from 'node:fs';
import path from 'node:path';
import {pipeline} from 'node:stream/promises';
import {Readable,Transform} from 'node:stream';
import {createCompatibleSecQuotaFetch} from './sec-legacy-quota-bridge.mjs';
import {secGuardOptionsFromEnv} from './sec-guard-runtime-config.mjs';
import {readZipIndex,readZipEntryText,parseTsv} from './sec-dera-zip-r1.mjs';
import {normalizeSecDate} from './backfill-sec-fund-flow-raw-r1.mjs';

export function extractAum(targets,mapping,funds,submissions){
 const ids=new Map(), best=new Map();
 for(const row of mapping){
  const ticker=String(row['Class Ticker']??'').trim().toUpperCase(),id=String(row['Series ID']??'').trim();
  if(!targets.includes(ticker)||!/^S\d{9}$/.test(id))continue;
  const set=ids.get(ticker)??new Set();set.add(id);ids.set(ticker,set);
 }
 const subs=new Map(submissions.filter(s=>['NPORT-P','NPORT-P/A'].includes(s.SUB_TYPE)).map(s=>[s.ACCESSION_NUMBER,s]));
 for(const f of funds){
  const s=subs.get(f.ACCESSION_NUMBER),date=normalizeSecDate(s?.REPORT_DATE),filed=normalizeSecDate(s?.FILING_DATE),aum=Number(f.NET_ASSETS),cik=String(f.REGISTRANT_CIK??s?.CIK??'');
  if(!s||!date||!filed||!Number.isFinite(aum)||aum<=0||!/^\d+$/.test(cik)||!/^\d{10}-\d{2}-\d{6}$/.test(f.ACCESSION_NUMBER))continue;
  const item={seriesId:f.SERIES_ID,seriesName:f.SERIES_NAME,aumUsd:aum,aumAsOf:date,filingDate:filed,sourceUrl:'https://www.sec.gov/Archives/edgar/data/'+Number(cik)+'/'+f.ACCESSION_NUMBER.replaceAll('-','')+'/primary_doc.xml'};
  const old=best.get(f.SERIES_ID);if(!old||date>old.aumAsOf||(date===old.aumAsOf&&filed>old.filingDate))best.set(f.SERIES_ID,item);
 }
 const matched=[],missing=[];
 for(const ticker of targets){const set=ids.get(ticker);const item=set?.size===1?best.get([...set][0]):null;if(item)matched.push({ticker,...item});else missing.push({ticker,reason:!set?'NO_SERIES':set.size!==1?'AMBIGUOUS_SERIES':'NO_NPORT'});}
 return {matched,missing};
}
export async function downloadNport({base,output,quarter}){
 if(!/^20\d{2}q[1-4]$/.test(quarter))throw Error('INVALID_QUARTER');
 const guard=secGuardOptionsFromEnv();if(!guard.secSharedGuard)throw Error('SEC_SHARED_GUARD_REQUIRED');
 const quota=createCompatibleSecQuotaFetch({base,originalFetch:globalThis.fetch,mode:'enforce',...guard});
 const url='https://www.sec.gov/files/dera/data/form-n-port-data-sets/'+quarter+'_nport.zip';
 const response=await quota.fetch(url,{headers:{'user-agent':'ZGMINI/1.0 (+https://zgmini.kr)'},redirect:'error',signal:AbortSignal.timeout(1800000)});
 if(!response.ok||!response.body)throw Error('SEC_HTTP_'+response.status);
 let bytes=0;const limit=new Transform({transform(chunk,enc,cb){bytes+=chunk.length;cb(bytes>800000000?Error('SIZE_LIMIT'):null,chunk)}});
 const tmp=output+'.partial';await pipeline(Readable.fromWeb(response.body),limit,fs.createWriteStream(tmp,{flags:'wx'}));readZipIndex(tmp);fs.linkSync(tmp,output);fs.unlinkSync(tmp);return {url,bytes};
}
export function extractFromZip(targets,mapping,zip){
 const index=readZipIndex(zip);
 return extractAum(targets,mapping,parseTsv(readZipEntryText(index,'FUND_REPORTED_INFO.tsv',{maxBytes:140000000})),parseTsv(readZipEntryText(index,'SUBMISSION.tsv',{maxBytes:30000000})));
}
