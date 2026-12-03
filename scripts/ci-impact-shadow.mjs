// #5648: read-only dependency observation. Never chooses the actual CI test command.
// The full regression remains authoritative, even for a small candidate set.
import {execFileSync} from 'node:child_process';
import {posix,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
const SHA=/^[a-f0-9]{40}$/;
const SOURCE=/\.(?:[cm]?[jt]s|[jt]sx)$/i;
const TEST=/^tests\/[^/]+\.test\.mjs$/;
const GLOBAL=/^(?:\.github\/|scripts\/|[^/]+$)/;
const SAFE_BUILTIN=/^node:(?:test|assert(?:\/strict)?|path(?:\/posix|\/win32)?|url|crypto|util|buffer)$/;
const MAX_BYTES=48*1024*1024;
export function parseInventory(raw){
 const files=new Map();
 const rows=raw.split('\0');if(rows.pop()!=='')throw Error('INVALID_TREE');
 for(const row of rows){
  const m=/^(\d{6}) blob ([a-f0-9]{40})\t([^\0]+)$/.exec(row);
  if(!m||files.has(m[3]))throw Error('INVALID_TREE');
  files.set(m[3],{mode:m[1],sha:m[2]});
 }
 return files;
}
function localTarget(from,spec,files){
 const rel=spec.startsWith('@/')?spec.slice(2):spec.startsWith('.')?posix.join(posix.dirname(from),spec):null;
 if(rel===null)return null;
 if(rel==='..'||rel.startsWith('../')||posix.isAbsolute(rel))return null;
 const candidates=[rel,...['.ts','.tsx','.mts','.cts','.js','.jsx','.mjs','.cjs','.json'].map(x=>rel+x),...['.ts','.tsx','.js','.mjs'].map(x=>rel+'/index'+x)];
 const matches=[...new Set(candidates.filter(p=>files.has(p)))];
 return matches.length===1?matches[0]:null;
}
export function inspectSource(from,source,files){
 const ast=ts.createSourceFile(from,source,ts.ScriptTarget.Latest,true);
 const deps=new Set();let opaque=ast.parseDiagnostics.length>0;
 const add=spec=>{
  if(typeof spec!=='string'){opaque=true;return;}
  if(SAFE_BUILTIN.test(spec))return;
  const target=localTarget(from,spec,files);
  if(target===null){opaque=true;return;}
  deps.add(target);
 };
 function visit(node){
  if(ts.isImportDeclaration(node)||ts.isExportDeclaration(node)){
   if(node.moduleSpecifier)add(ts.isStringLiteralLike(node.moduleSpecifier)?node.moduleSpecifier.text:null);
  }else if(ts.isImportEqualsDeclaration(node)&&ts.isExternalModuleReference(node.moduleReference)){
   const x=node.moduleReference.expression;add(x&&ts.isStringLiteralLike(x)?x.text:null);
  }else if(ts.isImportTypeNode(node)){
   const x=node.argument;add(ts.isLiteralTypeNode(x)&&ts.isStringLiteralLike(x.literal)?x.literal.text:null);
  }else if(ts.isCallExpression(node)){
   const expr=node.expression;
   if(expr.kind===ts.SyntaxKind.ImportKeyword||(ts.isIdentifier(expr)&&expr.text==='require')){
    const x=node.arguments[0];add(x&&ts.isStringLiteralLike(x)?x.text:null);
   }else if(ts.isIdentifier(expr)&&['eval','Function','createRequire'].includes(expr.text))opaque=true;
   else if(ts.isPropertyAccessExpression(expr)&&['glob','readFile','readFileSync','readdir','readdirSync','exec','execSync','execFile','execFileSync','spawn','spawnSync','resolve'].includes(expr.name.text))opaque=true;
  }else if(ts.isNewExpression(node)&&ts.isIdentifier(node.expression)&&['URL','Function','Worker'].includes(node.expression.text)){
   // Filesystem/worker/URL resolution can involve resources not in the static graph.
   opaque=true;
  }
  ts.forEachChild(node,visit);
 }
 visit(ast);
 return {deps:[...deps],opaque};
}
function closure(graph,seeds){
 const reverse=new Map();
 for(const [file,entry] of graph)for(const dep of entry.deps){
  if(!reverse.has(dep))reverse.set(dep,new Set());reverse.get(dep).add(file);
 }
 const found=new Set(seeds),queue=[...found];
 for(let i=0;i<queue.length;i++)for(const parent of reverse.get(queue[i])??[])if(!found.has(parent)){found.add(parent);queue.push(parent);}
 return found;
}
export function summarizeImpact({baseFiles,headFiles,baseGraph,headGraph}){
 const tests=[...headFiles.keys()].filter(p=>TEST.test(p)).sort();
 const full=reason=>({actualMode:'FULL',shadowMode:'FULL',reason,totalTests:tests.length,candidateTests:tests.length});
 const paths=new Set([...baseFiles.keys(),...headFiles.keys()]);
 const changed=[...paths].filter(p=>{const a=baseFiles.get(p),b=headFiles.get(p);return !a||!b||a.sha!==b.sha||a.mode!==b.mode;});
 if(!tests.length)return full('NO_TEST_INVENTORY');
 if(changed.some(p=>!baseFiles.has(p)||!headFiles.has(p)||baseFiles.get(p).mode!==headFiles.get(p).mode||GLOBAL.test(p)||!SOURCE.test(p)))return full('GLOBAL_OR_UNCERTAIN_CHANGE');
 if([...paths].some(p=>SOURCE.test(p)&&(!baseGraph.has(p)||!headGraph.has(p))))return full('INCOMPLETE_GRAPH');
 const union=new Map();
 for(const [p,a] of baseGraph){const b=headGraph.get(p);union.set(p,{deps:[...new Set([...a.deps,...(b?.deps??[])])],opaque:a.opaque||b?.opaque});}
 const opaqueSeeds=[...union].filter(([,v])=>v.opaque).map(([p])=>p);
 const direct=closure(union,changed),uncertain=closure(union,opaqueSeeds);
 const directTests=tests.filter(t=>direct.has(t)).length;
 const opaqueTests=tests.filter(t=>uncertain.has(t)).length;
 const candidateTests=tests.filter(t=>direct.has(t)||uncertain.has(t)||t.startsWith('tests/ci-')).length;
 return {actualMode:'FULL',shadowMode:'STATIC_CANDIDATES',totalTests:tests.length,changedFiles:changed.length,directTests,opaqueTests,candidateTests};
}
function batchRead(git,hashes){
 const out=git(['cat-file','--batch'],{input:hashes.join('\n')+'\n'});
 const blobs=new Map();let offset=0;
 for(const sha of hashes){
  const end=out.indexOf(10,offset);if(end<0)throw Error('INVALID_BLOB');
  const m=/^([a-f0-9]{40}) blob (\d+)$/.exec(out.subarray(offset,end).toString('ascii'));
  if(!m||m[1]!==sha)throw Error('INVALID_BLOB');
  const size=Number(m[2]);offset=end+1;
  if(!Number.isSafeInteger(size)||size>2*1024*1024||out[offset+size]!==10)throw Error('INVALID_BLOB');
  blobs.set(sha,out.subarray(offset,offset+size).toString('utf8'));offset+=size+1;
 }
 if(offset!==out.length)throw Error('INVALID_BLOB');
 return blobs;
}
export function observeRepository({base,head,git}){
 if(!SHA.test(base??'')||!SHA.test(head??'')||base===head)throw Error('INVALID_SHA');
 const inventory=sha=>parseInventory(git(['ls-tree','-r','-z',sha]).toString('utf8'));
 const baseFiles=inventory(base),headFiles=inventory(head);
 const sources=[...baseFiles,...headFiles].filter(([p])=>SOURCE.test(p));
 if(sources.length>8000||sources.some(([,e])=>!/^100(?:644|755)$/.test(e.mode)))throw Error('SOURCE_SCOPE_UNAVAILABLE');
 const hashes=[...new Set(sources.map(([,e])=>e.sha))];
 if(hashes.length===0)throw Error('NO_SOURCE');
 const blobs=batchRead(git,hashes);
 const graph=files=>new Map([...files].filter(([p])=>SOURCE.test(p)).map(([p,e])=>[p,inspectSource(p,blobs.get(e.sha),files)]));
 return summarizeImpact({baseFiles,headFiles,baseGraph:graph(baseFiles),headGraph:graph(headFiles)});
}
function main(){
 const git=(args,options={})=>execFileSync('git',args,{...options,maxBuffer:MAX_BYTES,timeout:4000,env:{...process.env,GIT_OPTIONAL_LOCKS:'0'}});
 const head=git(['rev-parse','HEAD']).toString().trim();
 const event=process.env.GITHUB_EVENT_NAME;
 const base=event==='push'?process.env.GITHUB_EVENT_BEFORE:event==='pull_request'||event==='workflow_dispatch'?git(['rev-parse','HEAD^1']).toString().trim():null;
 const report=observeRepository({base,head,git});
 console.log('CI_IMPACT_SHADOW '+JSON.stringify({base,head,...report}));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{main();}catch{console.log('CI_IMPACT_SHADOW '+JSON.stringify({actualMode:'FULL',shadowMode:'FULL',reason:'UNAVAILABLE'}));}
}
