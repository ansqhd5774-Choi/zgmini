// #1883 read-only bounded observation, no credentials or other report content.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseIonqHistory} from '../../lib/ionq-financial-history-public.mjs';
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const groups=['quarterly','annual','cumulative','points'];
export function observeHistoryReport(reportPath,expectedSource,notBefore){
 const r=read(reportPath),at=Date.parse(r?.at??'');
 return {status:Number.isFinite(at)&&at>=Date.parse(notBefore)&&r.source===expectedSource&&r.mode==='PUBLISH'&&r.ionqHistory?'READY':'NOT_YET_VERIFIED',reportAt:r.at??null,reportSource:r.source??null,reportMode:r.mode??null,reportStatus:r.status??null,writerStatus:r.ionqHistory?.status??null,d1Writes:r.ionqHistory?.d1Writes??null,filingStatus:r.ionqFiling?.status??null,providerCalls:0,operationalWrites:0,publicationAllowed:false};
}
export function observeHistoryLedger(ledgerPath,expected,notBefore){
 const l=read(ledgerPath),storedAt=Number(l?.storedAt);
 const validTime=Number.isSafeInteger(storedAt)&&storedAt>=Date.parse(notBefore)&&storedAt<=Date.now();
 let body=null;
 if(validTime&&typeof l?.body==='string')body=parseIonqHistory(JSON.parse(l.body),new Date(storedAt).toISOString().slice(0,10));
 const flatten=b=>b?.series?.flatMap(s=>groups.flatMap(k=>s[k].map(p=>[JSON.stringify([s.id,k,p.start,p.end]),p])))??[];
 const actual=flatten(body),prior=flatten(expected),index=new Map(actual);
 const matched=prior.filter(([k,p])=>JSON.stringify(index.get(k))===JSON.stringify(p)).length;
 const verified=l?.status==='VERIFIED'&&!!body&&actual.length===prior.length&&prior.length===167&&matched===167&&JSON.stringify(body.anchor)===JSON.stringify(expected.anchor)&&JSON.stringify(body.counts)===JSON.stringify(expected.counts);
 return {status:verified?'VERIFIED':'NOT_YET_VERIFIED',ledgerStatus:l?.status??null,storedAt:validTime?storedAt:null,anchor:body?.anchor??null,counts:body?.counts??null,expectedSlots:prior.length,actualSlots:actual.length,matched,bodySha256:body?createHash('sha256').update(l.body).digest('hex'):null,providerCalls:0,operationalWrites:0,publicationAllowed:false};
}
