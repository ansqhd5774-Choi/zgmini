// #5648: existing test-only naming debt. No security or runtime rules are exempt.
// The existing CLI result is authoritative; every error must be individually proven.
import {execFileSync} from 'node:child_process';
import {readFileSync,realpathSync,lstatSync} from 'node:fs';
import {resolve,relative,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {classifyTestDebt,RULE} from './ci-lint-debt-proof.mjs';
import {parseModifiedPaths} from './ci-lint-shadow.mjs';
const SHA=/^[a-f0-9]{40}$/;
const TEST=/^tests\/[A-Za-z0-9._-]+\.test\.mjs$/;
const MAX=1024*1024;
export function candidateScope({base,head,event,paths,git}){
 if(!['pull_request','push'].includes(event)||!SHA.test(base??'')||!SHA.test(head??'')||base===head||!paths.length||paths.length>20||paths.some(p=>!TEST.test(p)))return false;
 const raw=git(['diff','--name-status','--no-renames','-z',base,head]);
 const modified=parseModifiedPaths(raw);
 // No additions/deletions, non-test changes, config changes or unlinted paths.
 return raw===([...modified].map(p=>'M\0'+p+'\0').join(''))&&modified.size===paths.length&&paths.every(p=>modified.has(p));
}
export async function verifyReport({base,head,event,paths,report,git,readHead,lintBase,root}){
 const strict={eligible:0,blocking:true};
 if(!candidateScope({base,head,event,paths,git})||git(['rev-parse','HEAD']).trim()!==head||report?.schema!==1||!Array.isArray(report.files))return strict;
 if(report.files.length!==paths.length)return strict;
 const seen=new Set();let eligible=0;
 for(const file of report.files){
  const path=relative(root,file.filePath).split(sep).join('/');
  if(!paths.includes(path)||seen.has(path)||!Array.isArray(file.messages)||!Number.isInteger(file.errorCount)||file.fatalErrorCount!==0)return strict;
  seen.add(path);
  const errors=file.messages.filter(d=>d.severity===2||d.fatal);
  if(errors.length!==file.errorCount||errors.some(d=>d.fatal||d.ruleId!==RULE))return strict;
  if(!errors.length)continue;
  // Git tree identity and working bytes must both be regular files.
  for(const sha of [base,head]){
   const entry=git(['ls-tree','-z',sha,'--',path]);
   const parts=entry.split('\t');
   if(parts.length!==2||!/^100(?:644|755) blob [a-f0-9]{40}$/.test(parts[0])||parts[1]!==path+'\0')return strict;
  }
  const before=git(['show',base+':'+path]),after=git(['show',head+':'+path]);
  if(Buffer.byteLength(before)>MAX||Buffer.byteLength(after)>MAX||readHead(path)!==after)return strict;
  const diff=git(['diff','--no-ext-diff','--no-textconv','--no-renames','--unified=0',base,head,'--',path]);
  const old=await lintBase(path,before);
  if(!Array.isArray(old))return strict;
  const result=classifyTestDebt({path,baseText:before,headText:after,diff,baseMessages:old,headMessages:errors,inputsVerified:true});
  if(result.blocking||result.eligible!==errors.length)return strict;
  eligible+=result.eligible;
 }
 return {eligible,blocking:eligible===0};
}
async function main(){
 const [base,head,event,reportPath,...paths]=process.argv.slice(2);
 const root=process.cwd();
 const git=args=>execFileSync('git',args,{encoding:'utf8',maxBuffer:2*MAX,timeout:2000,env:{...process.env,GIT_OPTIONAL_LOCKS:'0',GIT_LITERAL_PATHSPECS:'1'}});
 if(!lstatSync(reportPath).isFile()||lstatSync(reportPath).size>MAX)throw Error('REPORT_UNAVAILABLE');
 const report=JSON.parse(readFileSync(reportPath,'utf8'));
 const {ESLint}=await import('eslint');
 const eslint=new ESLint({ignorePatterns:['dist','.next']});
 const lintBase=async(path,text)=>{
  if(await eslint.isPathIgnored(path))throw Error('IGNORED');
  const results=await eslint.lintText(text,{filePath:path});
  if(results.length!==1)throw Error('RESULT_UNAVAILABLE');
  return results[0].messages;
 };
 const readHead=path=>{
  if(realpathSync(path)!==resolve(root,path)||!lstatSync(path).isFile())throw Error('NOT_REGULAR');
  return readFileSync(path,'utf8');
 };
 const result=await verifyReport({base,head,event,paths,report,git,readHead,lintBase,root});
 console.log('CI_LINT_TEST_DEBT '+JSON.stringify({base,head,...result}));
 return result.blocking?1:0;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 main().then(code=>{process.exitCode=code;}).catch(()=>{console.log('CI_LINT_TEST_DEBT unavailable');process.exitCode=1;});
}
