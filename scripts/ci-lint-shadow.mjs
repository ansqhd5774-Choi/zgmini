// Advisory comparison only. Never authorizes a lint waiver or changes its exit code.
// Base source is read as text from Git; only the already-installed HEAD ESLint
// and configuration execute. Results are candidates, not historical CI proof.
import {execFileSync} from 'node:child_process';
import {readFileSync,lstatSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const SHA=/^[0-9a-f]{40}$/;
const MAX_BYTES=256*1024;
const pathOk=p=>typeof p==='string'&&p.length>0&&!p.startsWith('/')&&!p.includes('\\')&&!p.includes('\0')&&!p.split('/').some(x=>!x||x==='.'||x==='..');
export function unchangedLines(baseText, headText, diff) {
 const a=baseText.split('\n'), b=headText.split('\n');
 const map=new Map(); let i=1,j=1;
 const pairUntil=(ei,ej)=>{if(ei-i!==ej-j||ei<i||ej<j)throw Error('DIFF_UNVERIFIED');while(i<ei){if(a[i-1]!==b[j-1])throw Error('DIFF_UNVERIFIED');map.set(j++,i++);}};
 for(const line of diff.split('\n')){
  if(!line.startsWith('@@'))continue;
  const m=/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(line);
  if(!m)throw Error('DIFF_UNVERIFIED');
  const [x,n,y,k]=[+m[1],m[2]===undefined?1:+m[2],+m[3],m[4]===undefined?1:+m[4]];
  pairUntil(x+(n===0?1:0),y+(k===0?1:0));i+=n;j+=k;
  if(i>a.length+1||j>b.length+1)throw Error('DIFF_UNVERIFIED');
 }
 pairUntil(a.length+1,b.length+1);return map;
}

const valid=d=>d&&d.severity===2&&!d.fatal&&typeof d.ruleId==='string'&&typeof d.message==='string'&&Number.isInteger(d.line)&&d.line>0&&Number.isInteger(d.column)&&d.column>0&&Number.isInteger(d.endLine??d.line)&&(d.endLine??d.line)>=d.line;
function same(a,b){return a.ruleId===b.ruleId&&a.message===b.message&&a.messageId===b.messageId&&a.nodeType===b.nodeType&&a.column===b.column&&a.endColumn===b.endColumn;}
export function compareDiagnostics({baseText,headText,diff,base=[],head=[]}){
 const map=unchangedLines(baseText,headText,diff),used=new Set();
 let matched=0,unmatched=0;
 for(const d of head){
  if(d.severity!==2&&!d.fatal)continue;
  if(!valid(d)){unmatched++;continue;}
  const end=d.endLine??d.line;
  const first=map.get(d.line);
  let exact=Number.isInteger(first);
  for(let i=d.line;exact&&i<=end;i++)exact=map.get(i)===first+i-d.line;
  const idx=exact?base.findIndex((b,i)=>!used.has(i)&&valid(b)&&same(b,d)&&b.line===first&&(b.endLine??b.line)===map.get(end)):-1;
  if(idx<0){unmatched++;continue;}
  used.add(idx);matched++;
 }
 return {matched,unmatched};
}
export function parseModifiedPaths(raw){
 const items=raw.split('\0');if(items.pop()!=='')throw Error('INVALID_DIFF');
 if(items.length%2!==0)throw Error('INVALID_DIFF');
 const result=new Set();
 for(let i=0;i<items.length;i+=2){const [status,path]=items.slice(i,i+2);if(!/^[AMDTUXB]$/.test(status)||!pathOk(path))throw Error('INVALID_DIFF');if(status==='M')result.add(path);}
 return result;
}
export async function observe({base,head,paths,git,readHead,lint}){
 if(!SHA.test(base??'')||!SHA.test(head??'')||base===head||!Array.isArray(paths)||paths.length>40||paths.some(p=>!pathOk(p)))throw Error('SHADOW_SCOPE_UNAVAILABLE');
 if(git(['rev-parse','HEAD']).trim()!==head)throw Error('HEAD_CHANGED');
 // --no-renames treats a rename as delete/add, never as an old diagnostic match.
 const modified=parseModifiedPaths(git(['diff','--name-status','--no-renames','-z',base,head]));
 const totals={matched:0,unmatched:0,uncomparedFiles:0,comparedFiles:0};
 for(const path of paths){
  if(!modified.has(path)){totals.uncomparedFiles++;continue;}
  try{
   const old=git(['show',base+':'+path]),current=git(['show',head+':'+path]);
   if(Buffer.byteLength(old)>MAX_BYTES||Buffer.byteLength(current)>MAX_BYTES||readHead(path)!==current)throw Error('SOURCE_UNVERIFIED');
   const diff=git(['diff','--no-ext-diff','--no-textconv','--no-renames','--unified=0',base,head,'--',path]);
   const [before,after]=await lint(path,old,current);
   if(!Array.isArray(before)||!Array.isArray(after))throw Error('DIAGNOSTICS_UNAVAILABLE');
   const result=compareDiagnostics({baseText:old,headText:current,diff,base:before,head:after});
   totals.matched+=result.matched;totals.unmatched+=result.unmatched;totals.comparedFiles++;
  }catch{totals.uncomparedFiles++;}
 }
 return totals;
}
async function main(){
 const [base,head,...paths]=process.argv.slice(2);
 const git=args=>execFileSync('git',args,{encoding:'utf8',maxBuffer:2*1024*1024,timeout:2000,env:{...process.env,GIT_OPTIONAL_LOCKS:'0',GIT_LITERAL_PATHSPECS:'1'}});
 const {ESLint}=await import('eslint');
 const eslint=new ESLint({ignorePatterns:['dist','.next']});
 const lint=async(path,before,after)=>{
  if(await eslint.isPathIgnored(path))throw Error('IGNORED');
  const messages=async source=>{const result=await eslint.lintText(source,{filePath:path});if(result.length!==1)throw Error('RESULT_UNAVAILABLE');return result[0].messages;};
  return [await messages(before),await messages(after)];
 };
 const readHead=path=>{if(!lstatSync(path).isFile())throw Error('NOT_REGULAR');return readFileSync(path,'utf8');};
 const totals=await observe({base,head,paths,git,readHead,lint});
 console.log('CI_LINT_SHADOW '+JSON.stringify({mode:'advisory-head-config',base,head,...totals}));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 main().catch(()=>{console.log('CI_LINT_SHADOW unavailable');process.exitCode=1;});
}
