import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

export function runSubmissionSourceEvidence(base,options){
 const requests=options?.requests;
 if(!Array.isArray(requests)||requests.length!==466)throw Error('INVALID_REQUESTS');
 const root=path.resolve(base,'manual-input/e1-r5/incoming/submissions');
 if(fs.realpathSync(root)!==root)throw Error('UNSAFE_ROOT');
 const cache=new Map(),keys=new Set(),rows=[];
 for(const row of requests){
  const {cik,accession,acceptedAt}=row;
  if(!/^\d{10}$/.test(cik)||!/^\d{10}-\d{2}-\d{6}$/.test(accession))throw Error('INVALID_IDENTITY');
  const key=cik+'_'+accession;
  if(keys.has(key))throw Error('DUPLICATE_REQUEST');keys.add(key);
  if(!cache.has(cik)){
   const file=path.join(root,'CIK'+cik+'.json');
   if(fs.realpathSync(file)!==file)throw Error('UNSAFE_PATH');
   const before=fs.lstatSync(file);
   if(!before.isFile()||before.isSymbolicLink()||before.nlink!==1||before.size>33554432)throw Error('UNSAFE_FILE');
   const raw=fs.readFileSync(file),after=fs.lstatSync(file);
   if(['dev','ino','size','mtimeMs','ctimeMs'].some(k=>before[k]!==after[k])||raw.length!==before.size)throw Error('SOURCE_CHANGED');
   const doc=JSON.parse(raw.toString('utf8').replace(/^\uFEFF/,''));
   if(String(doc.cik).padStart(10,'0')!==cik)throw Error('CIK_MISMATCH');
   const recent=doc.filings?.recent;
   if(!Array.isArray(recent?.accessionNumber)||!Array.isArray(recent.acceptanceDateTime)||recent.accessionNumber.length!==recent.acceptanceDateTime.length)throw Error('INVALID_STRUCTURE');
   cache.set(cik,{recent,sha256:createHash('sha256').update(raw).digest('hex'),bytes:raw.length});
  }
  const {recent,sha256,bytes}=cache.get(cik);
  const matches=recent.accessionNumber.flatMap((a,i)=>a===accession?[recent.acceptanceDateTime[i]]:[]);
  const sourceAcceptedAt=matches.length===1&&typeof matches[0]==='string'&&/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(matches[0])&&Number.isFinite(Date.parse(matches[0]))?matches[0]:null;
  rows.push({cik,accession,sha256,bytes,sourceAcceptedAt,manifestAcceptedAt:acceptedAt,manifestMatch:sourceAcceptedAt!==null&&Date.parse(sourceAcceptedAt)===Date.parse(acceptedAt)});
 }
 return {rows,sourceCount:cache.size,matched:rows.filter(r=>r.manifestMatch).length,operationalWrites:0,publicationAllowed:false,replayEligible:false};
}

// The controller authenticates the retained wrapper and passes only its value.
export function runRetainedSubmissionSourceEvidence(base,retained){
 if(!retained||retained.operationalWrites!==0||retained.publicationAllowed!==false||retained.targetSic!=='7373')throw Error('INVALID_RETAINED_RESULT');
 return runSubmissionSourceEvidence(base,{requests:retained.requests});
}
