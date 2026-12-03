import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {parseInventory,inspectSource,summarizeImpact,observeRepository} from '../scripts/ci-impact-shadow.mjs';
const entries={'app/ui.ts':'a','lib/shared.ts':'b','tests/ui.test.mjs':'c','tests/db.test.mjs':'d','tests/ci-contract.test.mjs':'e','tests/opaque.test.mjs':'f'};
const files=(change={})=>new Map(Object.entries({...entries,...change}).map(([p,s])=>[p,{mode:'100644',sha:s}]));
const nodes=new Map([['app/ui.ts',{deps:['lib/shared.ts'],opaque:false}],['lib/shared.ts',{deps:[],opaque:false}],['tests/ui.test.mjs',{deps:['app/ui.ts'],opaque:false}],['tests/db.test.mjs',{deps:[],opaque:false}],['tests/ci-contract.test.mjs',{deps:[],opaque:false}],['tests/opaque.test.mjs',{deps:[],opaque:true}]]);
const fixture=()=>({baseFiles:files(),headFiles:files({'app/ui.ts':'z'}),baseGraph:nodes,headGraph:nodes});
test('inventory retains exact Git paths and rejects malformed records',()=>{
 assert.equal(parseInventory('100644 blob '+'a'.repeat(40)+'\tapp/a.ts\0').get('app/a.ts').sha,'a'.repeat(40));
 assert.throws(()=>parseInventory('bad\0'));
});
test('static parser handles alias imports, export and literal dynamic imports',()=>{
 const r=inspectSource('tests/ui.test.mjs',"import {x} from '@/app/ui'; export {y} from '../lib/shared'; const z=import('../app/ui.ts');",files());
 assert.deepEqual(r,{deps:['app/ui.ts','lib/shared.ts'],opaque:false});
});
test('nonliteral imports, fs and ambiguous paths remain opaque',()=>{
 for(const source of ["import(name)","import fs from 'node:fs'","import x from '../missing'","new URL(name,import.meta.url)","const x=require(name)"])assert.equal(inspectSource('tests/ui.test.mjs',source,files()).opaque,true);
});
test('candidate union retains direct and opaque and CI tests, actual scope stays full',()=>{
 const r=summarizeImpact(fixture());assert.equal(r.actualMode,'FULL');assert.equal(r.candidateTests,3);assert.equal(r.totalTests,4);
});
test('deleted dependency in head remains relevant through base graph',()=>{
 const f=fixture();f.headGraph=new Map(nodes);f.headGraph.set('tests/ui.test.mjs',{deps:[],opaque:false});assert.equal(summarizeImpact(f).directTests,1);
});
test('common transitive dependency reaches its test',()=>{
 const f=fixture();f.headFiles=files({'lib/shared.ts':'z'});assert.equal(summarizeImpact(f).directTests,1);
});
test('opaque dependencies propagate transitively',()=>{
 const f=fixture();f.headGraph=new Map(nodes);f.headGraph.set('app/ui.ts',{deps:[],opaque:true});assert.equal(summarizeImpact(f).opaqueTests,2);
});
test('new/deleted/global resources force full shadow',()=>{
 for(const mutate of [f=>f.headFiles.set('new.ts',{mode:'100644',sha:'x'}),f=>f.headFiles.delete('app/ui.ts'),f=>{f.baseFiles.set('package.json',{mode:'100644',sha:'a'});f.headFiles.set('package.json',{mode:'100644',sha:'b'});}]){const f=fixture();mutate(f);assert.equal(summarizeImpact(f).shadowMode,'FULL');}
});
test('missing graph fails to full rather than omitting a test',()=>{
 const f=fixture();f.headGraph=new Map(nodes);f.headGraph.delete('tests/db.test.mjs');assert.equal(summarizeImpact(f).shadowMode,'FULL');
});
test('real Git batch reads both commits without checkout changes',()=>{
 const dir=mkdtempSync(join(tmpdir(),'zg-impact-'));
 try{
  const git=(args,options={})=>execFileSync('git',args,{...options,cwd:dir});
  git(['init','-q']);git(['config','user.name','fixture']);git(['config','user.email','fixture@example.invalid']);
  mkdirSync(join(dir,'app'));mkdirSync(join(dir,'tests'));
  writeFileSync(join(dir,'app/ui.ts'),'export const n=1;');
  writeFileSync(join(dir,'tests/ui.test.mjs'),"import '../app/ui.ts';");
  writeFileSync(join(dir,'tests/db.test.mjs'),"import 'node:test';");
  git(['add','app/ui.ts','tests/ui.test.mjs','tests/db.test.mjs']);git(['commit','-qm','base']);
  const base=git(['rev-parse','HEAD']).toString().trim();
  writeFileSync(join(dir,'app/ui.ts'),'export const n=2;');git(['add','app/ui.ts']);git(['commit','-qm','head']);
  const head=git(['rev-parse','HEAD']).toString().trim();
  const r=observeRepository({base,head,git});assert.equal(r.actualMode,'FULL');assert.equal(r.candidateTests,1);assert.equal(r.totalTests,2);
  assert.equal(git(['status','--porcelain']).toString(),'');
 }finally{rmSync(dir,{recursive:true,force:true});}
});
