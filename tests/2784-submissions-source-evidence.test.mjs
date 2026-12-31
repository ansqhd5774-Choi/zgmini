import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {runSubmissionSourceEvidence,runRetainedSubmissionSourceEvidence} from '../scripts/research/2784-submissions-source-evidence.mjs';

test('466 accession evidence rows preserve bytes, hash, missing and conflicting times',()=>{
 const base=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'submission-evidence-')));
 try{
  const root=path.join(base,'manual-input/e1-r5/incoming/submissions');
  fs.mkdirSync(root,{recursive:true});
  const cik='0000001800',acceptedAt='2024-07-16T02:00:00Z';
  const requests=Array.from({length:466},(_,i)=>({cik,accession:'0000001800-24-'+String(i).padStart(6,'0'),acceptedAt}));
  const accessionNumber=requests.slice(0,465).map(r=>r.accession);
  const acceptanceDateTime=accessionNumber.map((_,i)=>i===1?'2024-07-15T22:00:00Z':i===2?'2024-07-15T22:00:00-04:00':acceptedAt);
  const raw=JSON.stringify({cik:1800,filings:{recent:{accessionNumber,acceptanceDateTime}}});
  const file=path.join(root,'CIK'+cik+'.json');fs.writeFileSync(file,raw);
  const result=runSubmissionSourceEvidence(base,{requests});
  assert.deepEqual(runRetainedSubmissionSourceEvidence(base,{requests,targetSic:'7373',operationalWrites:0,publicationAllowed:false}),result);
  assert.throws(()=>runRetainedSubmissionSourceEvidence(base,{requests,targetSic:'7373',operationalWrites:1,publicationAllowed:false}),/INVALID_RETAINED_RESULT/);
  assert.throws(()=>runRetainedSubmissionSourceEvidence(base,{requests,targetSic:'0000',operationalWrites:0,publicationAllowed:false}),/INVALID_RETAINED_RESULT/);
  assert.equal(result.rows.length,466);assert.equal(result.sourceCount,1);assert.equal(result.matched,464);
  assert.equal(result.rows[0].sha256,createHash('sha256').update(raw).digest('hex'));
  assert.equal(result.rows[0].bytes,Buffer.byteLength(raw));
  assert.equal(result.rows[1].manifestMatch,false);assert.equal(result.rows[2].manifestMatch,true);
  assert.equal(result.rows[465].sourceAcceptedAt,null);
  assert.equal(result.operationalWrites,0);assert.equal(result.publicationAllowed,false);
  assert.equal(fs.readFileSync(file,'utf8'),raw);
  assert.throws(()=>runSubmissionSourceEvidence(base,{requests:requests.slice(1)}),/INVALID_REQUESTS/);
  assert.throws(()=>runSubmissionSourceEvidence(base,{requests:[requests[1],...requests.slice(1)]}),/DUPLICATE_REQUEST/);
  fs.writeFileSync(file,raw.replace('"cik":1800','"cik":1801'));
  assert.throws(()=>runSubmissionSourceEvidence(base,{requests}),/CIK_MISMATCH/);
 }finally{fs.rmSync(base,{recursive:true,force:true});}
});
