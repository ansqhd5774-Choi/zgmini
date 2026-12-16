// Manual diagnostic for the fixed #2090 Gitleaks range. Never log report contents.
import {readFileSync,lstatSync,unlinkSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const RULE=/^[a-z0-9][a-z0-9_.-]{0,79}$/i;
function fail(){throw Error('SECRET_DIAGNOSTIC_UNAVAILABLE');}
export function summarizeRedactedReport(json){
 if(typeof json!=='string'||Buffer.byteLength(json)>1024*1024)fail();
 let items;try{items=JSON.parse(json)}catch{fail()}
 if(!Array.isArray(items)||items.length>100)fail();

 for(const item of items){
  if(!item||typeof item!=='object'||Array.isArray(item))fail();
  const rule=item.RuleID,fp=item.Fingerprint;
  if(typeof rule!=='string'||!RULE.test(rule)||typeof fp!=='string'||fp.length<3||fp.length>2048)fail();
 }
 return {hasFinding:items.length!==0};
}
export function main(env=process.env,output=console.log){
 const name=env.ZGMINI_SECRET_REPORT_PATH;
 if(!name||!name.endsWith('/.zgmini-secret-2090-report.json'))fail();
 let hasFinding;
 try{
  const file=lstatSync(name);
  if(!file.isFile()||file.isSymbolicLink()||file.nlink!==1||file.size>1024*1024)fail();
  const summary=summarizeRedactedReport(readFileSync(name,'utf8'));
  const outcome=env.ZGMINI_SCAN_OUTCOME;
  if(!['success','failure'].includes(outcome))fail();
  if((outcome==='success')===summary.hasFinding)fail();
  hasFinding=summary.hasFinding;
 }finally{
  // A surviving report may contain sensitive metadata; cleanup failure must fail closed.
  try{unlinkSync(name)}catch{fail()}
 }
 output(hasFinding?'SECRET_DIAGNOSTIC_FINDING_PRESENT':'SECRET_DIAGNOSTIC_NO_FINDING');
 return hasFinding?1:0;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{process.exitCode=main()}catch{console.error('SECRET_DIAGNOSTIC_UNAVAILABLE');process.exitCode=2}
}
