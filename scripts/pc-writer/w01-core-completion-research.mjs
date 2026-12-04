// Research-only bounded checkpoint summary; no runtime import or operational write.
import fs from 'node:fs';
import path from 'node:path';
const time=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T/.test(x)&&Number.isFinite(Date.parse(x))?new Date(x).toISOString():null;
export function inspectStoredCoreCompletion(file){
 if(path.basename(file)!=='local-cycle-last-run.json')throw Error('CORE_CHECKPOINT_SCOPE');
 const st=fs.statSync(file);if(!st.isFile()||st.size<1||st.size>4*1024*1024)throw Error('CORE_CHECKPOINT_INVALID');
 const report=JSON.parse(fs.readFileSync(file,'utf8'));
 const start=time(report.coreCycleStartedAt),end=time(report.at);
 const status=['COMPLETE','COMPLETE_WITH_COLLECTION_GAPS','PUBLICATION_NOT_VERIFIED'].includes(report.status)?report.status:'UNVERIFIED';
 const verified=report.lane==='core'&&start!==null&&end!==null&&Date.parse(end)>=Date.parse(start)&&status!=='UNVERIFIED';
 return {checkpoint:{status:verified?'VERIFIED_COMPLETED_CHECKPOINT':'UNVERIFIED',cycleStatus:status,startedAt:start,finishedAt:end,modifiedAt:st.mtime.toISOString(),durationSeconds:verified?(Date.parse(end)-Date.parse(start))/1000:null,publicationExit:Number.isInteger(report.publicationExit)?report.publicationExit:null},currentIdleVerified:false};
}
