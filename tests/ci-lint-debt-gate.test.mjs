import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync,symlinkSync,copyFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {candidateScope} from '../scripts/ci-lint-debt-gate.mjs';
const root=fileURLToPath(new URL('..',import.meta.url));
const path='tests/example.test.mjs',base='a'.repeat(40),head='b'.repeat(40);
test('test debt gate accepts only exact modified top-level test scope',()=>{
 const check=(raw,paths=[path],event='pull_request')=>candidateScope({base,head,event,paths,git:()=>raw});
 assert.equal(check('M\0'+path+'\0'),true);
 for(const raw of ['A\0'+path+'\0','M\0'+path+'\0M\0package.json\0','M\0'+path+'\0D\0other.mjs\0','M\0'+path+'\0M\0app/menu.tsx\0'])assert.equal(check(raw),false);
 assert.equal(check('M\0'+path+'\0',[path],'workflow_dispatch'),false);
});
test('real changed-source CLI separates unchanged test debt and new errors; other scopes remain strict',()=>{
 const dir=mkdtempSync(join(tmpdir(),'zg-debt-gate-'));
 try{
  const git=args=>execFileSync('git',args,{cwd:dir,encoding:'utf8'}).trim();
  git(['init','-q']);git(['config','user.name','fixture']);git(['config','user.email','fixture@example.invalid']);
  mkdirSync(join(dir,'scripts'));mkdirSync(join(dir,'tests'));
  for(const f of ['scripts/lint-changed-ci.mjs','scripts/ci-lint-debt-gate.mjs','scripts/ci-lint-debt-proof.mjs','scripts/ci-lint-shadow.mjs','scripts/ci-lint-report-format.mjs','scripts/sites-env.sh','eslint.config.mjs','package.json','package-lock.json'])copyFileSync(join(root,f),join(dir,f));
  symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');
  const original="function load(){\n const module={exports:1};\n return module.exports;\n}\nexport const value=load();\n";
  writeFileSync(join(dir,path),original);
  git(['add','scripts','tests','eslint.config.mjs','package.json','package-lock.json']);git(['commit','-qm','base']);
  const start=git(['rev-parse','HEAD']);
  function run(before){
   const out=spawnSync(process.execPath,['scripts/lint-changed-ci.mjs'],{cwd:dir,encoding:'utf8',timeout:40000,env:{...process.env,GITHUB_EVENT_NAME:'push',GITHUB_EVENT_BEFORE:before,SITES_RUNTIME_ROOT:join(dir,'.sites-runtime')}});
   assert.ifError(out.error);return {status:out.status,log:out.stdout+'\n'+out.stderr};
  }
  writeFileSync(join(dir,path),'// comment\n'+original);git(['add',path]);git(['commit','-qm','existing']);
  const existing=run(start);assert.equal(existing.status,0,existing.log);assert.match(existing.log,/CI_LINT_TEST_DEBT .*"eligible":1,"blocking":false/);
  const middle=git(['rev-parse','HEAD']);
  writeFileSync(join(dir,path),readFileSync(join(dir,path),'utf8')+'\nfunction second(){ const module={exports:2}; return module.exports; }\nexport const next=second();\n');
  git(['add',path]);git(['commit','-qm','new']);
  const fresh=run(middle);assert.equal(fresh.status,1,fresh.log);
  const prev=git(['rev-parse','HEAD']);
  writeFileSync(join(dir,path),'// later\n'+readFileSync(join(dir,path),'utf8'));
  writeFileSync(join(dir,'package.json'),readFileSync(join(dir,'package.json'),'utf8')+'\n');
  git(['add',path,'package.json']);git(['commit','-qm','config changed']);
  const changed=run(prev);assert.equal(changed.status,1,changed.log);assert.doesNotMatch(changed.log,/CI_LINT_TEST_DEBT .*"blocking":false/);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
