import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
const source=fs.readFileSync(new URL('../scripts/research/company-v4-targeted.mjs',import.meta.url),'utf8');
test('peer basket uses declared input reads without existence preflight',()=>{
 const body=source.slice(source.indexOf('function loadLocalPeerBasket('),source.indexOf('const PERIOD_FLOW_TAGS'));
 assert.ok(body.startsWith('function loadLocalPeerBasket('));
 assert.doesNotMatch(body,/fs\.existsSync\(/);
 assert.match(body,/fs\.readFileSync\(tickerPath,/);
 assert.doesNotMatch(body,/fs\.readdirSync\(/);
 assert.match(body,/\[\.\.\.tickerByCik\.keys\(\)\]/);
 assert.match(body,/ERR_ACCESS_DENIED/);
 assert.match(body,/withCompanyFactsArchive\(cfArchive,/);
});

test('mapped exact reads preserve sorted existing peer intersection under permission limits',()=>{
 const body=source.slice(source.indexOf('function loadLocalPeerBasket('),source.indexOf('const PERIOD_FLOW_TAGS'));
 const expression=body.match(/const subFiles = (.*);/)[1];
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'peer-access-'));
 try {
  const dir=path.join(root,'submissions');fs.mkdirSync(dir);
  const zip=dir+'.zip';fs.writeFileSync(zip,'fixture');
  const files=['CIK0000000003.json','CIK0000000001.json','CIK0000000009.json','unmapped.txt'];
  for(const f of files)fs.writeFileSync(path.join(dir,f),'{}');
  const ids=['0000000003','0000000002','0000000001'];
  const expected=files.filter(f=>/^CIK\d{10}\.json$/.test(f)&&ids.includes(f.slice(3,13))).sort();
  const script=`const fs=require('node:fs'),path=require('node:path');const dir=process.argv[1];const tickerByCik=new Map(JSON.parse(process.argv[2]).map(x=>[x,x]));const files=${expression};const result=[];for(const f of files){try{fs.readFileSync(path.join(dir,f));result.push(f)}catch(e){if(e.code!=='ENOENT')throw e}}console.log(JSON.stringify(result));`;
  const result=spawnSync(process.execPath,['--permission','--allow-fs-read='+dir,'--allow-fs-read='+zip,'-e',script,dir,JSON.stringify(ids)],{encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);assert.deepEqual(JSON.parse(result.stdout),expected);
 } finally {fs.rmSync(root,{recursive:true,force:true});}
});
