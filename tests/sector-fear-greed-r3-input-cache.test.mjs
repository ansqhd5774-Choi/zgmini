import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {cachedSectorSource,sectorInputFingerprint} from '../scripts/pc-writer/sector-fear-greed-r3-input-cache.mjs';

function fixture(t){const base=fs.mkdtempSync(path.join(os.tmpdir(),'sector-cache-'));t.after(()=>fs.rmSync(base,{recursive:true,force:true}));return base;}
test('same inputs reuse output without invoking heavy builder; no date refresh',t=>{
 const base=fixture(t),outputFile=path.join(base,'out.json');let count=0,state;
 const run=()=>cachedSectorSource({base,outputFile,build:()=>({score:++count,generatedAt:'2026-12-03'}),onCache:s=>{state=s;}});
 const first=run(),mtime=fs.statSync(outputFile,{bigint:true}).mtimeNs;
 assert.deepEqual(run(),first);assert.equal(count,1);assert.equal(state,'REUSED_UNCHANGED_INPUT');
 assert.equal(fs.statSync(outputFile,{bigint:true}).mtimeNs,mtime);
});
test('same-size input edit with restored mtime invalidates via ctime',t=>{
 const base=fixture(t),file=path.join(base,'local-sector-fear-greed-r1-pit-gics.csv');fs.writeFileSync(file,'AAA');
 const before=sectorInputFingerprint(base),stat=fs.statSync(file);
 fs.writeFileSync(file,'BBB');fs.utimesSync(file,stat.atime,stat.mtime);
 assert.notEqual(sectorInputFingerprint(base),before);
});
test('new/deleted stock batches and paid raw/projection changes invalidate',t=>{
 const base=fixture(t);let before=sectorInputFingerprint(base);
 for(const name of ['asset-r10-alpaca/group-1.json','asset-r10-alpaca/incremental/new.json','marketparquet-paid/stock_daily/2026-12-03.parquet','marketparquet-paid/etf_daily/2026-12-03.parquet.rows.json']){
  const f=path.join(base,name);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,'{}');
  const after=sectorInputFingerprint(base);assert.notEqual(after,before);fs.unlinkSync(f);assert.notEqual(sectorInputFingerprint(base),after);before=sectorInputFingerprint(base);
 }
});
test('formula dependency content and cutoff invalidate',t=>{
 const base=fixture(t),entry=path.join(base,'entry.mjs'),dep=path.join(base,'dep.mjs');
 fs.writeFileSync(entry,"import './dep.mjs';");fs.writeFileSync(dep,'export const x=1;');
 const options={sourceFiles:[entry]},a=sectorInputFingerprint(base,options);
 fs.writeFileSync(dep,'export const x=2;');assert.notEqual(sectorInputFingerprint(base,options),a);
 assert.notEqual(sectorInputFingerprint(base,options),sectorInputFingerprint(base,{...options,cutoffDate:'2026-12-03'}));
});
test('corrupt cached output never passes through and failed builder does not replace prior result',t=>{
 const base=fixture(t),outputFile=path.join(base,'out.json');let count=0;
 const run=()=>cachedSectorSource({base,outputFile,build:()=>({score:++count})});run();
 fs.writeFileSync(outputFile,'{"score":999}');assert.equal(run().score,2);
 fs.writeFileSync(outputFile+'.cache.json','broken');assert.equal(run().score,3);
 assert.throws(()=>cachedSectorSource({base,outputFile,fingerprint:()=> 'new',build:()=>{throw Error('FAILED');}}),/FAILED/);
 assert.equal(JSON.parse(fs.readFileSync(outputFile)).score,3);
});
test('inputs moving during calculation preserve prior output and cannot certify cache',t=>{
 const base=fixture(t),outputFile=path.join(base,'out.json'),file=path.join(base,'local-sector-fear-greed-r1-pit-gics.csv');
 fs.writeFileSync(outputFile,'{"score":1}');
 assert.throws(()=>cachedSectorSource({base,outputFile,build:()=>{fs.writeFileSync(file,'changed');return {score:2};}}),/INPUT_CHANGED_DURING_CALCULATION/);
 assert.equal(JSON.parse(fs.readFileSync(outputFile)).score,1);assert.equal(fs.existsSync(outputFile+'.cache.json'),false);
});
test('junction/symlink alias reuses the same canonical input identity',t=>{
 const base=fixture(t),alias=base+'-alias';
 fs.symlinkSync(base,alias,process.platform==='win32'?'junction':'dir');t.after(()=>fs.unlinkSync(alias));
 assert.equal(sectorInputFingerprint(base),sectorInputFingerprint(alias));
});

