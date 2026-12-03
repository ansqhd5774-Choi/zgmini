import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {compareDiagnostics,parseModifiedPaths,observe} from '../scripts/ci-lint-shadow.mjs';
const base='a'.repeat(40),head='b'.repeat(40),path='src/a.mjs';
const before='const x = 1;\nconst bad = 2;\n',after='// menu\n'+before;
const diff='@@ -0,0 +1 @@\n+// menu\n';
const diag=(line,extra={})=>({severity:2,ruleId:'example/rule',message:'old error',line,column:7,endLine:line,endColumn:10,...extra});
const compare=(a,b)=>compareDiagnostics({baseText:before,headText:after,diff,base:a,head:b});
test('shadow matches identical diagnostics shifted by an unrelated line',()=>assert.deepEqual(compare([diag(2)],[diag(3)]),{matched:1,unmatched:0}));
test('shadow uses a multiset and never matches duplicate new errors',()=>assert.deepEqual(compare([diag(2)],[diag(3),diag(3)]),{matched:1,unmatched:1}));
test('new diagnostic and fatal are unmatched',()=>assert.deepEqual(compare([diag(2)],[diag(3,{message:'new'}),diag(3,{fatal:true})]),{matched:0,unmatched:2}));
test('line context mismatch is rejected',()=>assert.throws(()=>compareDiagnostics({baseText:before,headText:after,diff:'',base:[diag(2)],head:[diag(3)]})));
test('only modified exact paths enter comparison',()=>assert.deepEqual([...parseModifiedPaths('M\0src/a.mjs\0A\0new.mjs\0D\0old.mjs\0')],[path]));
test('invalid diff paths fail comparison',()=>assert.throws(()=>parseModifiedPaths('M\0../a\0')));
const fixture=()=>({base,head,paths:[path,'new.mjs'],git:args=>args[0]==='rev-parse'?head:args[0]==='show'?(args[1].startsWith(base)?before:after):args.includes('--name-status')?'M\0'+path+'\0A\0new.mjs\0':diff,readHead:()=>after,lint:async()=>[[diag(2)],[diag(3)]]});
test('advisory records exact matches and added files as uncompared',async()=>assert.deepEqual(await observe(fixture()),{matched:1,unmatched:0,uncomparedFiles:1,comparedFiles:1}));
test('dirty file and tool failure never match',async()=>{const f=fixture();f.readHead=()=>before;assert.equal((await observe(f)).comparedFiles,0);const g=fixture();g.lint=async()=>{throw Error('failure')};assert.equal((await observe(g)).comparedFiles,0);});
test('wrong HEAD rejects comparison',async()=>{const f=fixture(),git=f.git;f.git=a=>a[0]==='rev-parse'?base:git(a);await assert.rejects(observe(f),/HEAD_CHANGED/);});
test('real Git and existing ESLint exercise the adapter without changing checkout',async()=>{
 const {ESLint}=await import('eslint');
 const dir=mkdtempSync(join(tmpdir(),'zg-lint-shadow-'));
 try{
  const git=args=>execFileSync('git',args,{cwd:dir,encoding:'utf8'});
  git(['init','-q']);git(['config','user.name','fixture']);git(['config','user.email','fixture@example.invalid']);
  const file='fixture.mjs',old='const a = 1;\n',current='// menu\n'+old+'const b = 2;\n';
  writeFileSync(join(dir,file),old);git(['add',file]);git(['commit','-qm','base']);const a=git(['rev-parse','HEAD']).trim();
  writeFileSync(join(dir,file),current);git(['add',file]);git(['commit','-qm','head']);const b=git(['rev-parse','HEAD']).trim();
  const eslint=new ESLint({cwd:dir,overrideConfigFile:true,overrideConfig:{rules:{'no-unused-vars':'error'}}});
  const lint=async(p,x,y)=>{const run=async s=>(await eslint.lintText(s,{filePath:p}))[0].messages;return [await run(x),await run(y)];};
  const result=await observe({base:a,head:b,paths:[file],git,readHead:()=>current,lint});
  assert.deepEqual(result,{matched:1,unmatched:1,uncomparedFiles:0,comparedFiles:1});
  assert.equal(git(['status','--porcelain']),'');
 }finally{rmSync(dir,{recursive:true,force:true});}
});
