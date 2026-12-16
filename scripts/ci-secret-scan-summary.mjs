// Manual diagnostic for the fixed #2090 Gitleaks range. Never log report contents.
import {createHash} from 'node:crypto';
import {readFileSync,lstatSync,unlinkSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const RULE=/^[a-z0-9][a-z0-9_.-]{0,79}$/i;
function fail(){throw Error('SECRET_DIAGNOSTIC_UNAVAILABLE');}
export function summarizeRedactedReport(json){
 if(typeof json!=='string'||Buffer.byteLength(json)>1024*1024)fail();
 let items;try{items=JSON.parse(json)}catch{fail()}
 if(!Array.isArray(items)||items.length>100)fail();
 const byRule=new Map();
 for(const item of items){
  if(!item||typeof item!=='object'||Array.isArray(item))fail();
  const rule=item.RuleID,fp=item.Fingerprint;
  if(typeof rule!=='string'||!RULE.test(rule)||typeof fp!=='string'||fp.length<3||fp.length>2048)fail();
  const id=createHash('sha256').update('zgmini-2090-v1\0').update(rule).update('\0').update(fp).digest('hex');
  const group=byRule.get(rule)??{ruleId:rule,count:0,fingerprintDigests:[]};
  group.count++;
  group.fingerprintDigests.push(id);
  byRule.set(rule,group);
 }
 return {schema:'ZGMINI_SECRET_DIAG_2090_V1',findingCount:items.length,groups:[...byRule.values()].sort((a,b)=>a.ruleId.localeCompare(b.ruleId)).map(g=>({...g,fingerprintDigests:g.fingerprintDigests.sort()}))};
}
export function main(env=process.env,output=console.log){
 const name=env.ZGMINI_SECRET_REPORT_PATH;
 if(!name||!name.endsWith('/.zgmini-secret-2090-report.json'))fail();
 try{
  const file=lstatSync(name);
  if(!file.isFile()||file.isSymbolicLink()||file.nlink!==1||file.size>1024*1024)fail();
  const summary=summarizeRedactedReport(readFileSync(name,'utf8'));
  const outcome=env.ZGMINI_SCAN_OUTCOME;
  if(!['success','failure'].includes(outcome))fail();
  if((outcome==='success')!==(summary.findingCount===0))fail();
  output('SECRET_DIAGNOSTIC_REDACTED '+JSON.stringify(summary));
  return summary.findingCount>0?1:0;
 }finally{try{unlinkSync(name)}catch{/* ephemeral runner cleanup */}}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{process.exitCode=main()}catch{console.error('SECRET_DIAGNOSTIC_UNAVAILABLE');process.exitCode=2}
}
