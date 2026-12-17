import fs from 'node:fs';
export function inspectRotationWriterEvidence(filename){
 const s=fs.statSync(filename);
 if(!s.isFile()||s.size>131072)throw Error('WRITER_EVIDENCE_INVALID');
 const w=JSON.parse(fs.readFileSync(filename,'utf8'));
 const r=w.rotationActivity;
 const status=x=>typeof x==='string'&&/^[A-Z0-9_]{1,80}$/.test(x)?x:null;
 const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)?x:null;
 return {checks:[{sourceSha:/^[a-f0-9]{40}$/.test(w.source??'')?w.source:null,writerStatus:status(w.status),rotationStatus:status(r?.status),code:status(r?.code),observationDate:day(r?.observationDate),historyPoints:Number.isSafeInteger(r?.historyPoints)?r.historyPoints:null,failureCode:status(w.failures?.find(x=>x?.id==='rotation-activity-publication')?.reason)}],operationalWrites:0,publicationAllowed:false};
}
