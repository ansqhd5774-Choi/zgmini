import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {RULE,sameLintInputs,classifyTestDebt} from '../scripts/ci-lint-debt-proof.mjs';
const path='tests/example.test.mjs',base='a'.repeat(40),head='b'.repeat(40);
const old='function load(){\n const module={exports:1};\n return module.exports;\n}\n';
const current='// menu\n'+old;
const diag=(line,extra={})=>({ruleId:RULE,severity:2,message:'Do not assign to the variable module',line,column:2,endLine:line,endColumn:32,...extra});
const fixture=()=>({path,baseText:old,headText:current,diff:'@@ -0,0 +1 @@\n+// menu\n',baseMessages:[diag(2)],headMessages:[diag(3)],inputsVerified:true});
const cases=[
 ['unchanged test helper shifted',x=>x,1,0],
 ['new diagnostic',x=>({...x,baseMessages:[]}),0,1],
 ['duplicate',x=>({...x,headMessages:[...x.headMessages,...x.headMessages]}),1,1],
 ['fatal',x=>({...x,headMessages:[diag(3,{fatal:true})]}),0,1],
 ['React effect not eligible',x=>({...x,headMessages:[diag(3,{ruleId:'react-hooks/set-state-in-effect'})]}),0,1],
 ['security rule not eligible',x=>({...x,headMessages:[diag(3,{ruleId:'security/example'})]}),0,1],
 ['production file not eligible',x=>({...x,path:'app/a.mjs'}),0,1],
 ['configuration unknown',x=>({...x,inputsVerified:false}),0,1],
 ['changed function body',x=>({...x,headText:current.replace('return module.exports','return 2'),diff:'@@ -0,0 +1 @@\n+// menu\n@@ -3 +4 @@\n- return module.exports;\n+ return 2\n'}),0,1],
 ['changed error message',x=>({...x,headMessages:[diag(3,{message:'new'})]}),0,1],
 ['forged diff',x=>({...x,diff:''}),0,1],
 ['global naming error not eligible',x=>({...x,baseText:'const module={exports:1};\n',headText:'const module={exports:1};\n',diff:'',baseMessages:[diag(1)],headMessages:[diag(1)]}),0,1]
];
for(const [name,mut,eligible,blocking] of cases)test('debt proof: '+name,()=>assert.deepEqual(classifyTestDebt(mut(fixture())),{eligible,blocking}));
test('only narrow source changes qualify for same lint input candidate',()=>{
 const check=names=>sameLintInputs({base,head,git:()=>names.join('\0')+'\0'});
 assert.equal(check([path,'components/menu.tsx']),true);
 for(const p of ['package-lock.json','eslint.config.mjs','scripts/sites-env.sh','.github/workflows/node.js.yml','app/package.json','tests/helpers/a.mjs','app/tsconfig.json'])assert.equal(check([path,p]),false,p);
});
test('actual locked Next ESLint rule identifies old helper and a newly added helper separately',async()=>{
 const {ESLint}=await import('eslint');
 const eslint=new ESLint({ignorePatterns:['dist','.next']});
 const after=current+'function second(){ const module={exports:2}; return module.exports; }\n';
 const dir=mkdtempSync(join(tmpdir(),'zg-debt-proof-'));
 try{
  writeFileSync(join(dir,'a'),old);writeFileSync(join(dir,'b'),after);
  let diff;
  try{execFileSync('git',['diff','--no-index','--unified=0','--','a','b'],{cwd:dir,encoding:'utf8',stdio:['ignore','pipe','pipe']});}catch(e){assert.equal(e.status,1);diff=e.stdout;}
  const lint=async text=>(await eslint.lintText(text,{filePath:path}))[0].messages;
  const a=await lint(old),b=await lint(after);
  assert.equal(a.filter(d=>d.ruleId===RULE).length,1);
  assert.equal(b.filter(d=>d.ruleId===RULE).length,2);
  const res=classifyTestDebt({path,baseText:old,headText:after,diff,baseMessages:a,headMessages:b,inputsVerified:true});
  assert.equal(res.eligible,1);assert.ok(res.blocking>=1);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
