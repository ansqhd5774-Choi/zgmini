import fs from 'node:fs';
import path from 'node:path';
export function inspectRotationPublication(base){
 const file=path.join(base,'local-writer-last-run.json');
 const stat=fs.lstatSync(file);
 if(!stat.isFile()||stat.isSymbolicLink()||stat.size>131072)throw Error('WRITER_RECEIPT_INVALID');
 const w=JSON.parse(fs.readFileSync(file,'utf8'));
 const r=w.rotationActivity;
 const statuses=['VERIFIED','UNCHANGED','REMOTE_NEWER_PRESERVED','BLOCKED'];
 const failure=(Array.isArray(w.failures)?w.failures:[]).find(x=>x?.id==='rotation-activity-publication');
 const safe=x=>typeof x==='string'&&/^[A-Z0-9_]{1,80}$/.test(x)?x:null;
 return {evidence:[{source:/^[a-f0-9]{40}$/.test(w.source??'')?w.source:null,writerStatus:safe(w.status),at:typeof w.at==='string'&&Number.isFinite(Date.parse(w.at))?new Date(w.at).toISOString():null,rotationStatus:statuses.includes(r?.status)?r.status:null,observationDate:/^\d{4}-\d{2}-\d{2}$/.test(r?.observationDate??'')?r.observationDate:null,historyPoints:Number.isSafeInteger(r?.historyPoints)?r.historyPoints:null,code:safe(r?.code),failureCode:safe(failure?.reason)}],operationalWrites:0,publicationAllowed:false};
}
