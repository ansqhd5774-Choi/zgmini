import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,rmSync,mkdtempSync,symlinkSync,linkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {summarizeRedactedReport,main} from '../scripts/ci-secret-scan-summary.mjs';

const exposed='FAKE_PRIVATE_CREDENTIAL_MUST_NOT_PRINT_0987654321';
const finding={RuleID:'generic-api-key',Fingerprint:'secret/source:rule:44',Secret:exposed,Match:exposed,File:'private/secret/path'};
test('returns only sanitized rule and opaque digests, never secrets or paths',()=>{
 const result=summarizeRedactedReport(JSON.stringify([finding]));
 const visible=JSON.stringify(result);
 assert.equal(result.findingCount,1);
 assert.equal(result.groups[0].ruleId,'generic-api-key');
 assert.match(result.groups[0].fingerprintDigests[0],/^[a-f0-9]{64}$/);
 for(const secret of [exposed,'private/secret/path','secret/source:rule:44'])assert.equal(visible.includes(secret),false);
});
test('malformed, oversized or unstructured reports fail closed without echo',()=>{
 for(const item of ['bad',JSON.stringify({findings:[finding]}),JSON.stringify([{...finding,RuleID:'unsafe\n::error'}]),JSON.stringify([{...finding,Fingerprint:null}])]){
  assert.throws(()=>summarizeRedactedReport(item),/^Error: SECRET_DIAGNOSTIC_UNAVAILABLE$/);
 }
 assert.throws(()=>summarizeRedactedReport(' '.repeat(1024*1024+1)),/SECRET_DIAGNOSTIC_UNAVAILABLE/);
});
test('manual-run projection deletes ephemeral report and preserves finding failure',()=>{
 const d=mkdtempSync(join(tmpdir(),'zgmini-secret-2090-'));
 try{
  const path=join(d,'.zgmini-secret-2090-report.json');
  writeFileSync(path,JSON.stringify([finding]));
  const logs=[];
  assert.equal(main({ZGMINI_SECRET_REPORT_PATH:path,ZGMINI_SCAN_OUTCOME:'failure'},s=>logs.push(s)),1);
  assert.throws(()=>readFileSync(path),/ENOENT/);
  for(const secret of [exposed,'private/secret/path'])assert.equal(logs.join('').includes(secret),false);
  writeFileSync(path,'[]');
  assert.equal(main({ZGMINI_SECRET_REPORT_PATH:path,ZGMINI_SCAN_OUTCOME:'success'},s=>logs.push(s)),0);
  writeFileSync(path,'[]');
  assert.throws(()=>main({ZGMINI_SECRET_REPORT_PATH:path,ZGMINI_SCAN_OUTCOME:'failure'}),/SECRET_DIAGNOSTIC_UNAVAILABLE/);
  assert.throws(()=>readFileSync(path),/ENOENT/);
 }finally{rmSync(d,{recursive:true,force:true})}
});
test('report volume is bounded and no implicit truncation is accepted',()=>{
 assert.equal(summarizeRedactedReport(JSON.stringify(Array.from({length:100},()=>finding))).findingCount,100);
 assert.throws(()=>summarizeRedactedReport(JSON.stringify(Array.from({length:101},()=>finding))),/SECRET_DIAGNOSTIC_UNAVAILABLE/);
});
test('symbolic and multiple-link report files fail closed without revealing the target',t=>{
 const d=mkdtempSync(join(tmpdir(),'zgmini-secret-2090-links-'));
 try{
  const original=join(d,'not-a-report.json');
  const report=join(d,'.zgmini-secret-2090-report.json');
  writeFileSync(original,JSON.stringify([finding]));
  try{symlinkSync(original,report)}catch(e){if(['EPERM','EACCES','ENOSYS'].includes(e.code)){t.skip('symlinks unavailable');return}throw e}
  assert.throws(()=>main({ZGMINI_SECRET_REPORT_PATH:report,ZGMINI_SCAN_OUTCOME:'failure'}),/SECRET_DIAGNOSTIC_UNAVAILABLE/);
  assert.equal(readFileSync(original,'utf8').includes(exposed),true);
  linkSync(original,report);
  assert.throws(()=>main({ZGMINI_SECRET_REPORT_PATH:report,ZGMINI_SCAN_OUTCOME:'failure'}),/SECRET_DIAGNOSTIC_UNAVAILABLE/);
 }finally{rmSync(d,{recursive:true,force:true})}
});
test('manual-only workflow holds Gitleaks enforcement and excludes artifact publishing',()=>{
 const s=readFileSync(new URL('../.github/workflows/secret-scan-2090-diagnostic.yml',import.meta.url),'utf8');
 assert.match(s,/workflow_dispatch:/);
 assert.doesNotMatch(s,/\n\s+(?:push|pull_request|schedule):/);
 assert.match(s,/--redact --exit-code=1 --report-format=json/);
 assert.match(s,/continue-on-error: true/);
 assert.match(s,/ZGMINI_SCAN_OUTCOME:/);
 assert.doesNotMatch(s,/upload-artifact|--no-git|--exit-code=0|--first-parent/);
});
