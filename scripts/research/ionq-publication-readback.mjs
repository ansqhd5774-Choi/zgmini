// #1883 read-only observation of the existing Writer report and its own ledger.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseIonqPublic} from '../../lib/ionq-filing-public.mjs';
const read=file=>fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):null;
export function observeIonqPublication(reportPath,ledgerPath,expected,notBefore){
 const report=read(reportPath),ledger=read(ledgerPath);
 const raw=ledger?.body;
 const storedAt=Number(ledger?.storedAt);
 const validTime=Number.isSafeInteger(storedAt)&&storedAt>=Date.parse(notBefore)&&storedAt<=Date.now();
 const body=typeof raw==='string'&&validTime?parseIonqPublic(JSON.parse(raw),new Date(storedAt).toISOString().slice(0,10)):null;
 const parity=body?.fields.map(f=>({id:f.id,match:Number(expected?.fields?.some(x=>x.id===f.id&&x.value===f.value&&x.start===f.start&&x.end===f.end&&x.unit===f.unit)??false)}))??[];
 const verified=ledger?.status==='VERIFIED'&&!!body&&parity.length===12&&parity.every(p=>p.match===1)&&body.accession===expected?.accession;
 const reportAt=Date.parse(report?.at??'');
 return {status:verified?'VERIFIED':'NOT_YET_VERIFIED',reportAt:report?.at??null,reportAfterInstall:Number.isFinite(reportAt)&&reportAt>=Date.parse(notBefore),reportSource:report?.source??null,reportMode:report?.mode??null,writerStatus:report?.ionqFiling?.status??null,ledgerStatus:ledger?.status??null,storedAt:validTime?storedAt:null,accession:body?.accession??null,bodySha256:body?createHash('sha256').update(raw).digest('hex'):null,parity,matched:parity.filter(p=>p.match===1).length,providerCalls:0,operationalWrites:0,publicationAllowed:false};
}

export function observeIonqWriterReport(reportPath,notBefore){
 const report=read(reportPath),at=Date.parse(report?.at??'');
 return {status:report?'READY':'UNAVAILABLE',reportAt:report?.at??null,reportAfterInstall:Number.isFinite(at)&&at>=Date.parse(notBefore),reportSource:report?.source??null,reportMode:report?.mode??null,reportStatus:report?.status??null,writerStatus:report?.ionqFiling?.status??null,d1Writes:report?.ionqFiling?.d1Writes??null,providerCalls:0,operationalWrites:0,publicationAllowed:false};
}
